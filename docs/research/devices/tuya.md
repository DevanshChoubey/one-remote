# Tuya-based smart plugs and switches

Researched 2026-12-21 for One Remote's design mock (`s-tuya`). No app code yet.

## What it is

Tuya is a Chinese IoT platform. Many brands sell Wi-Fi plugs, switch boards and bulbs built on Tuya modules and run by Tuya's cloud under their own app name.
The same devices answer a documented-by-reverse-engineering local protocol on TCP 6668, once you hold the device's 16-character "local key" ([tinytuya README](https://github.com/jasonacox/tinytuya#readme)).

Brands that matter in India:

- **Wipro (Wipro Next app).** Home Assistant users run Wipro plugs locally with LocalTuya after pairing them in Smart Life ([HA forum: smart plug on Amazon India](https://community.home-assistant.io/t/any-smart-plug-16a-on-amazon-india/197205), [HA forum: Wipro Garnet](https://community.home-assistant.io/t/wipro-garnet-smart-light/127027?page=3)). The chip is not an ESP8266, so Tasmota is not an option (same threads).
- **Syska.** Syska announced a Tuya partnership in 2018 ([bisinfotech](https://www.bisinfotech.com/?p=30580)). Current plugs (for example the 16 A MWP-003 with a power meter, [Flipkart](https://www.flipkart.com/syska-mwp-003-smart-wi-fi-plug-power-meter-16amp/p/itmf917fe1fcb10c)) use the Syska Smart Home app. Not tested locally by anyone we found.
- **Havells, Polycab and others.** A secondary source says Tuya builds smart products for them ([fgtechstore](https://fgtechstore.com/newsletter/how-smart-home-devices-work-india/)). Unverified; check per model.
- **Philips Smart Wi-Fi.** Not Tuya: Signify sells these in India as WiZ, which has its own local UDP API. See `wiz.md`, not this file.

## Transports

| Transport                        | Local? | Notes                                                                                                                                                                                                                                                            |
| -------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tuya LAN protocol, TCP 6668      | Yes    | AES with the local key. 3.3 is AES-ECB; 3.4 adds a session-key handshake and HMAC; 3.5 is AES-GCM ([tinytuya](https://github.com/jasonacox/tinytuya#readme), [command types](https://github.com/jasonacox/tinytuya/blob/master/tinytuya/core/command_types.py)). |
| UDP broadcast 6666 / 6667 / 7000 | Yes    | The device announces its IP, id and version every few seconds. 6667 is encrypted with a key that is public; 7000 is used by 3.5 ([tinytuya scanner notes](https://github.com/jasonacox/tinytuya#network-scanner)).                                               |
| Tuya cloud / brand app           | No     | Needed once, at first setup, to create the device and its local key. Not allowed in One Remote.                                                                                                                                                                  |

## Candidate repos

Checked on 2026-12-21 (GitHub repository search; licences read from the repos' LICENSE files).

| Repo                                                                                      | License     | Stars       | Last push   | Language   | What it covers                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------- | ----------- | ----------- | ----------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [jasonacox/tinytuya](https://github.com/jasonacox/tinytuya)                               | MIT         | 1,847       | 2026-12-21  | Python     | Full LAN protocol 3.1 to 3.5, UDP scanner, key wizard, DP helpers. The clearest reference.                                                                                                                                                |
| [codetheweb/tuyapi](https://github.com/codetheweb/tuyapi)                                 | MIT         | 2,351       | 2026-12-21  | JavaScript | LAN protocol in Node (3.1, 3.3; 3.4 partial). Closest to our TypeScript, but needs `net`/`dgram`, so a native module in Expo.                                                                                                             |
| [make-all/tuya-local](https://github.com/make-all/tuya-local)                             | MIT         | 3,915       | 2026-12-21  | Python     | Home Assistant integration with hundreds of YAML device profiles mapping DPs to meanings (e.g. [smartplugv2_energy.yaml](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/smartplugv2_energy.yaml)). |
| [rospogrigio/localtuya](https://github.com/rospogrigio/localtuya)                         | GPL-3.0     | not checked | not checked | Python     | Older HA integration. Reference only.                                                                                                                                                                                                     |
| [xZetsubou/hass-localtuya](https://github.com/xZetsubou/hass-localtuya)                   | GPL-3.0     | not checked | not checked | Python     | Maintained LocalTuya fork. Reference only.                                                                                                                                                                                                |
| [tuya-cloudcutter/tuya-cloudcutter](https://github.com/tuya-cloudcutter/tuya-cloudcutter) | MIT         | 2,025       | 2026-12-03  | Python     | Frees some Beken-based devices from the cloud or flashes OpenBeken. Out of scope for the app, but a way out for users.                                                                                                                    |
| [openshwprojects/OpenBK7231T_App](https://github.com/openshwprojects/OpenBK7231T_App)     | none in API | 2,400       | 2026-12-21  | C          | Open firmware for Beken/Realtek Tuya modules. Out of scope (flashing).                                                                                                                                                                    |

## Recommended source

Write a small TypeScript client from **tinytuya** (MIT) as the protocol reference, and port **tuya-local**'s plug and switch YAML profiles (MIT) for the DP meanings.
tuyapi (MIT) is a good cross-check for byte layouts. Keep LocalTuya (GPL) as reference only.
The transport needs raw TCP and UDP sockets, which Expo does not give; plan a small native module (or `react-native-tcp-socket` and `react-native-udp`).

## Protocol sketch

- **Discovery.** Listen on UDP 6666, 6667 and 7000. Each packet carries `gwId` (device id), `ip`, `version` and `productKey` ([tinytuya](https://github.com/jasonacox/tinytuya#network-scanner)). On 3.5 the app can broadcast `REQ_DEVINFO` (0x25) to port 7000 to make devices answer ([command_types.py](https://github.com/jasonacox/tinytuya/blob/master/tinytuya/core/command_types.py)).
- **Pairing/auth.** There is no local pairing. The 16-character local key is made by the Tuya cloud when the device is first added in the brand's app, and changes every time it is re-added ([tinytuya, "Setup Wizard"](https://github.com/jasonacox/tinytuya#setup-wizard---getting-local-keys)). Users get it with the TinyTuya wizard or `tuya-cli wizard` and a free Tuya IoT developer account. One Remote can only accept a pasted key. This is the main limitation.
- **Session (3.4/3.5).** `SESS_KEY_NEG_START` (3), `RESP` (4), `FINISH` (5) derive a session key from two nonces and the local key ([command_types.py](https://github.com/jasonacox/tinytuya/blob/master/tinytuya/core/command_types.py)). 3.3 has no handshake.
- **Commands.** `CONTROL` (7, or `CONTROL_NEW` 13 on 3.4+) with `{"dps": {"1": true}}`. Plug DPs: 1 switch, 9 countdown in seconds (0 to 86400), 38 power-on behaviour (`off`/`on`/`memory`, other firmware uses other strings). Switch boards use 1 to 4 for each switch ([smartplugv2_energy.yaml](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/smartplugv2_energy.yaml)).
- **State read-back.** Real. `DP_QUERY` (10, or 16 on 3.4+) returns all DPs. The device also pushes `STATUS` (8) on every change while the TCP socket is open; send `HEART_BEAT` (9) about every 10 s to keep it. Meter DPs: 18 current mA, 19 power W x10, 20 voltage V x10 (same YAML).
- **Limits.** Most devices accept only one or two LAN connections at once, so a hub like Home Assistant and the phone may fight (reported widely in LocalTuya issues; verify per model).

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'tuya';
export type LinkKind = /* ... */ | 'tuya';

// in Link:
| { kind: 'tuya'; devId: string; host: string; version: '3.3' | '3.4' | '3.5';
    keyRef: string;            // local key in secure storage
    gangs?: number;            // 1 for a plug, 2..4 for a switch board
    meter?: boolean }          // DP 18/19/20 seen at add time

export type TuyaPowerOn = 'off' | 'on' | 'last';
export interface TuyaState {
  switches: boolean[];         // DP 1..n
  countdownS?: number;         // DP 9 (plug) or the per-switch countdown DPs
  powerOn?: TuyaPowerOn;       // DP 38, mapped from the firmware's own strings
  watts?: number; volts?: number; amps?: number;
}

// in Command:
| { kind: 'tuya.set'; index: number; on: boolean }
| { kind: 'tuya.allOff' }
| { kind: 'tuya.countdown'; index: number; seconds: number }
| { kind: 'tuya.powerOn'; value: TuyaPowerOn }

// in Reported:
| { kind: 'tuya'; state: TuyaState }
```

The driver implements `observe` (the pushed `STATUS` frames), and `tuya.set`, `tuya.countdown` and `tuya.powerOn` are idempotent. `forget` only deletes the key; nothing is unbound on the device.

## Risks and open questions

- The key comes from the cloud. One Remote never fetches it, so setup needs a computer and a Tuya developer account. That is hard for most users; say so plainly in the add flow.
- Re-pairing in the brand app silently breaks the key. The app should spot decrypt failures and ask for a new key.
- Some Indian OEM apps (Wipro Next, Syska Smart Home) may sit on their own Tuya OEM project; whether the TinyTuya wizard sees those devices without moving them to Smart Life is not confirmed ([HA forum](https://community.home-assistant.io/t/any-smart-plug-16a-on-amazon-india/197205)).
- DP meanings vary by product; the 38 values differ between firmware ([smartplugv2_energy.yaml](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/smartplugv2_energy.yaml)). Read DPs at add time and show only what exists.
- Raw TCP/UDP needs a native module in Expo.
- Some newer Tuya firmware may lock down the LAN protocol; not seen in sources, keep an eye on tinytuya issues.
