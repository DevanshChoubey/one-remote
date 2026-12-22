# Xiaomi Mi smart plugs and devices (miIO)

Status: research only. No app code yet.

## What it is

Xiaomi sells Wi-Fi smart plugs (Mi Smart Plug, Mi Smart Plug 2) and many other Wi-Fi devices (air purifiers, bulbs, fans) under the Mi and Xiaomi brands. In India the Mi Smart Plug (Wi-Fi) is the common one; air purifiers are the other popular Mi Home Wi-Fi device. All of them speak the same local protocol, miIO, on UDP port 54321 ([protocol doc](https://github.com/OpenMiHome/mihome-binary-protocol/blob/master/doc/PROTOCOL.md)). This note covers the plug; the same link can later carry other Mi devices.

Plug models known to python-miio: `chuangmi.plug.v1/v2/v3/m1/m3/hmi205/hmi206/hmi208` ([chuangmi_plug.py](https://github.com/rytilahti/python-miio/blob/master/miio/integrations/chuangmi/plug/chuangmi_plug.py)). Newer plugs (e.g. `cuco.plug.*`) use the MIoT spec (siid/piid properties) over the same miIO transport ([miot_device.py](https://github.com/rytilahti/python-miio/blob/master/miio/miot_device.py)).

## Transports

| Transport                                                        | Local?                         | Notes                                                                                                                         |
| ---------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| miIO over UDP 54321, AES-128-CBC with a per-device 16-byte token | Yes                            | The only local path. Needs the token. [doc](https://github.com/OpenMiHome/mihome-binary-protocol/blob/master/doc/PROTOCOL.md) |
| Xiaomi cloud (Mi Home app)                                       | No                             | Not allowed by the app's privacy rule.                                                                                        |
| Bluetooth                                                        | Some newer Xiaomi devices only | Not in scope for the Wi-Fi plug.                                                                                              |

## Candidate repos

GitHub's API was rate limited during this research; star counts marked "~" are approximate, the rest come from GitHub search on 2026-12-21.

| Repo                                                                                      | License                                                                           | Stars | Last push         | Lang       | Covers                                                                      |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----- | ----------------- | ---------- | --------------------------------------------------------------------------- |
| [rytilahti/python-miio](https://github.com/rytilahti/python-miio)                         | GPL-3.0 ([LICENSE](https://github.com/rytilahti/python-miio/blob/master/LICENSE)) | ~4k   | active            | Python     | Reference: protocol, mDNS discovery, plug models, MIoT, Wi-Fi provisioning. |
| [aholstenson/miio](https://github.com/aholstenson/miio)                                   | MIT ([LICENSE](https://github.com/aholstenson/miio/blob/master/LICENSE.md))       | ~1k   | old, unmaintained | JavaScript | Packet + AES code in JS, handshake, plugs. Closest fit for a TS port.       |
| [OpenMiHome/mihome-binary-protocol](https://github.com/OpenMiHome/mihome-binary-protocol) | doc                                                                               | small | old               | Markdown   | The clearest packet spec.                                                   |
| [al-one/hass-xiaomi-miot](https://github.com/al-one/hass-xiaomi-miot)                     | Apache-2.0                                                                        | ~5k   | active            | Python     | MIoT spec mapping for many devices (mostly via cloud, some local).          |
| [shaarkys/com.xiaomi-miio](https://github.com/shaarkys/com.xiaomi-miio)                   | GPL-3.0                                                                           | 475   | 2026-12-13        | JavaScript | Homey app, many devices incl. plugs. Reference only.                        |
| [iPocket-APP/MijiaLAN](https://github.com/iPocket-APP/MijiaLAN)                           | MIT                                                                               | 198   | 2026-12-19        | Swift      | LAN bridge for Mijia devices, recent and maintained.                        |
| [nickw444/miio-go](https://github.com/nickw444/miio-go)                                   | MIT                                                                               | 37    | 2019 (archived)   | Go         | Small, readable client.                                                     |
| [vkorn/go-miio](https://github.com/vkorn/go-miio)                                         | MIT                                                                               | 22    | 2023              | Go         | Client with plug support.                                                   |

## Recommendation

Write our own small TypeScript driver from the packet spec and the MIT code in [aholstenson/miio](https://github.com/aholstenson/miio). Use [python-miio](https://github.com/rytilahti/python-miio) (GPL-3.0) only as a reference for model quirks and property names; do not copy from it. The protocol is small: one UDP packet format, MD5 and AES-128-CBC.

## Protocol sketch

- **Discovery.** Devices announce `_miio._udp.local.` over mDNS, with names like `chuangmi-plug-m1_miioXXXX` ([discovery.py](https://github.com/rytilahti/python-miio/blob/master/miio/discovery.py)). A broadcast "hello" packet (all 0xff header, length 0x20) to UDP 54321 also gets an answer with the device id and stamp ([PROTOCOL.md](https://github.com/OpenMiHome/mihome-binary-protocol/blob/master/doc/PROTOCOL.md)).
- **Token.** Key = MD5(token), IV = MD5(key + token). Devices set up with Mi Home answer hello with a token of all 0s or all fs, so the token is hidden ([discovery.rst](https://github.com/rytilahti/python-miio/blob/master/docs/discovery.rst)). Two local ways to get it:
  1. **Set it up without Mi Home.** A reset plug opens its own hotspot and answers hello with the real token. The phone joins it and sends `miIO.config_router {ssid, passwd, uid}` ([device.py configure_wifi](https://github.com/rytilahti/python-miio/blob/master/miio/device.py)). The plug joins home Wi-Fi and the app keeps the token. The plug is then not in Mi Home.
  2. **Bring your own token.** The user pastes a 32-hex token they got elsewhere (for example the [cloud token extractor](https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor), which logs into the Xiaomi cloud). The app itself never calls the cloud.
- **Commands (classic plugs).** JSON-RPC inside the encrypted payload: `{"id":n,"method":"set_power","params":["on"]}`; `get_prop ["power","temperature"]` for read-back; `set_wifi_led`, `set_usb_on/off` on models that have them ([chuangmi_plug.py](https://github.com/rytilahti/python-miio/blob/master/miio/integrations/chuangmi/plug/chuangmi_plug.py)).
- **Commands (MIoT plugs).** `set_properties [{siid:2,piid:1,value:true}]` and `get_properties [...]` ([miot_device.py](https://github.com/rytilahti/python-miio/blob/master/miio/miot_device.py)). The siid/piid of each model come from its MIoT spec.
- **State read-back.** Yes: power, and on some models load power (W), temperature, USB and LED. No push; poll every few seconds while the screen is open.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'plug';
export type LinkKind = /* ... */ | 'miio';

// A Xiaomi device on the home network, reached over miIO (UDP 54321). The token is a secret.
| { kind: 'miio'; host: string; did: number; model: string; tokenRef: string; miot?: boolean }

export interface PlugState {
  power: boolean;
  usb?: boolean;
  led?: boolean;
}

export type Command = /* ... */ | { kind: 'plug.set'; state: PlugState };

export type Reported = /* ... */
  | { kind: 'plug'; state: PlugState; watts?: number; tempC?: number };
```

`plug.set` sets absolute state, so `isIdempotent` should return true for it. The driver implements `observe` by polling `get_prop`/`get_properties`.

## Risks and open questions

- Which exact model ids ship in India today, and do they still answer hello with the token in setup mode? Needs a real plug.
- Some newer Xiaomi firmwares are reported to limit local miIO; not verified here.
- A plug set up without Mi Home loses Mi Home features (schedules, cloud). Users must choose.
- Timers and schedules live on the plug only through cloud-side scenes on most models; not drawn.
- UDP on React Native needs a native module (e.g. react-native-udp); mDNS needs another.
