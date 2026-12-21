# Sonoff / eWeLink devices

Researched 2026-12-21 for One Remote's design mock (`s-sonoff`). No app code yet.

## What it is

Sonoff is ITEAD's brand of Wi-Fi relays, plugs, wall switches and dimmers (ESP8266/ESP32 inside).
Out of the box they are set up in the eWeLink app and talk to eWeLink's cloud ([SonoffLAN README](https://github.com/AlexxIT/SonoffLAN#readme)).
Many other brands sell eWeLink-based devices too (white-label "works with eWeLink" switches).

In India, Sonoff BASIC R2/R3/R4, MINI R2/R3/R4, 4CH, POW and TH relays are sold on Amazon.in and by electronics shops, mostly as in-wall relays behind existing switchboards.
We found no Indian brand that ships eWeLink firmware under its own name; that is an open question (see below).

## Transports

| Transport                                                        | Local?                     | Notes                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DIY mode: mDNS `_ewelink._tcp` + HTTP POST `:8081/zeroconf/*`    | Yes, no key                | Plain JSON. The device announces its state in mDNS TXT records. Official spec: [SONOFF DIY MODE API PROTOCOL v2.0](https://github.com/itead/Sonoff_Devices_DIY_Tools) (PDF in the repo).                                                                                                                                                                                               |
| eWeLink LAN mode (non-DIY): same mDNS + HTTP, but `encrypt=true` | Yes, but needs `devicekey` | Payload is AES-128-CBC with key `MD5(devicekey)` and a random IV ([SonoffLAN local.py](https://github.com/AlexxIT/SonoffLAN/blob/master/custom_components/sonoff/core/ewelink/local.py)). The key normally comes from the eWeLink cloud account.                                                                                                                                       |
| eWeLink cloud (WebSocket / REST)                                 | No                         | Breaks the privacy rule. Not offered.                                                                                                                                                                                                                                                                                                                                                  |
| Setup Wi-Fi `ITEAD-xxxxxxxx` at `10.10.7.1`                      | Yes                        | Pairing (AP) mode. Used to put a unit into DIY mode and give it the home Wi-Fi ([DIY protocol v2.0](https://github.com/itead/Sonoff_Devices_DIY_Tools), "eWeLink Mode and DIY Mode"). `GET /device` in this mode also shows `deviceid` and `apikey` (= devicekey) ([SonoffLAN README, "Getting devicekey manually"](https://github.com/AlexxIT/SonoffLAN#getting-devicekey-manually)). |

## Candidate repos

Checked with the GitHub API and shallow clones on 2026-12-21.

| Repo                                                                                | License      | Stars                           | Last push             | Language     | What it covers                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------- | ------------ | ------------------------------- | --------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [AlexxIT/SonoffLAN](https://github.com/AlexxIT/SonoffLAN)                           | MIT          | 3,377                           | 2026-11-17            | Python       | The reference: mDNS browse, TXT parsing (`data1..data4`, `seq`), AES encrypt/decrypt, `POST /zeroconf/<cmd>`, the DIY type table (`diy_plug`, `strip`, `enhanced_plug`, `fan_light`, ...) and per-uiid capabilities. Maintained. |
| [itead/Sonoff_Devices_DIY_Tools](https://github.com/itead/Sonoff_Devices_DIY_Tools) | BSD-3-Clause | n/a (API refused for this repo) | 2020-04-02            | Python / PDF | ITEAD's own DIY protocol docs v1.4 and v2.0 and a test tool. The spec to code against.                                                                                                                                           |
| [peterbuga/HASS-sonoff-ewelink](https://github.com/peterbuga/HASS-sonoff-ewelink)   | MIT          | 789                             | 2021-01-17 (archived) | Python       | Cloud only. Not useful.                                                                                                                                                                                                          |
| [mirko/SonOTA](https://github.com/mirko/SonOTA)                                     | GPL-2.0      | 714                             | 2020-05-31            | Python       | Replaces the firmware over the old pairing protocol. Out of scope; reference only.                                                                                                                                               |
| [arendst/Tasmota](https://github.com/arendst/Tasmota)                               | GPL-3.0      | 25,101                          | 2026-12-20            | C            | Alternative firmware for the same hardware. Covered by `tasmota.md`.                                                                                                                                                             |
| [sundev126/ewelink-lan-ctl](https://github.com/sundev126/ewelink-lan-ctl)           | none         | 0                               | 2026-12-11            | Go           | Tiny LAN client. No license, do not use.                                                                                                                                                                                         |

## Recommended source

Write a small TypeScript client from ITEAD's DIY protocol v2.0 (BSD-3) and use [SonoffLAN](https://github.com/AlexxIT/SonoffLAN) (MIT) as the guide for device types, multi-channel `switches`, and the encrypted LAN variant.
Both licenses fit MIT. SonoffLAN is the most used and best maintained open implementation, and it is MIT, so its type table may be ported with attribution.

Support **DIY mode only** at first. eWeLink-mode units need the devicekey, which comes from the cloud account, so they would break the privacy rule. The add flow lists them and explains how to move them to DIY mode.

## Protocol sketch (DIY mode)

- **Discovery.** Browse mDNS `_ewelink._tcp`. Hostname `eWeLink_<deviceid>`; SRV gives the port (default 8081); TXT has `txtvers`, `id`, `type` (e.g. `diy_plug`, `strip`), `apivers`, `seq`, `encrypt`, `data1..data4` (JSON split in 249-byte chunks) ([DIY v2.0](https://github.com/itead/Sonoff_Devices_DIY_Tools); [local.py `_handler3`](https://github.com/AlexxIT/SonoffLAN/blob/master/custom_components/sonoff/core/ewelink/local.py)). `encrypt=true` means eWeLink mode: list it, do not offer it. Expo needs a native mDNS module (e.g. `react-native-zeroconf`) and Android multicast lock.
- **Pairing.** None in DIY mode. Putting a unit in DIY mode: hold the button 5 s (reset), then 5 s again (pairing AP), join `ITEAD-xxxxxxxx` (password `12345678`), open `http://10.10.7.1/`, enter the home 2.4 GHz Wi-Fi. LED fast double blink = on the Wi-Fi in DIY mode. Switching modes clears the device's settings ([DIY v2.0](https://github.com/itead/Sonoff_Devices_DIY_Tools)).
- **Commands.** `POST http://<ip>:8081/zeroconf/<cmd>` with `{"deviceid":"<id>","data":{...}}`, at least 200 ms apart ([DIY v2.0](https://github.com/itead/Sonoff_Devices_DIY_Tools)).
  - `switch` `{"switch":"on"|"off"}`; multi-channel units take `{"switches":[{"outlet":0,"switch":"off"}]}` ([SonoffLAN README, raw commands](https://github.com/AlexxIT/SonoffLAN#raw-commands)).
  - `startup` `{"startup":"on"|"off"|"stay"}` (state after a power cut).
  - `pulse` `{"pulse":"on"|"off","pulseWidth":ms}` (auto off), multiples of 500 ms, 500 to 36,000,000.
  - `signal_strength`, `info`, `wifi`, `ota_unlock`, `ota_flash` exist; do not offer OTA.
  - Replies: `error` 0 ok, 400 bad JSON, 401 auth, 404 no device, 422 bad params.
- **State read-back.** Real. Every change (including the physical button) re-announces the TXT record with a higher `seq`; `POST /zeroconf/info` returns `switch`, `startup`, `pulse`, `pulseWidth`, `fwVersion`, `ssid` on demand ([DIY v2.0](https://github.com/itead/Sonoff_Devices_DIY_Tools), section 8).

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'sonoff';
export type LinkKind = /* ... */ 'sonoff';

// A Sonoff in DIY mode on the home Wi-Fi. `deviceId` is stable; `host` is refreshed from mDNS.
// `devicekey` stays unset in v1 (eWeLink-mode units are not offered).
export type Link =
  /* ... */
  {
    kind: 'sonoff';
    deviceId: string;
    host: string;
    port: number;
    diyType: string;
    channels: number;
  };

export type SonoffStartup = 'on' | 'off' | 'stay';

export interface SonoffState {
  /** One entry per channel; single relays have one. */
  on: boolean[];
  startup?: SonoffStartup;
  /** Auto off in ms (multiple of 500); missing means off. */
  pulseMs?: number;
  fw?: string;
}

export type Command =
  /* ... */
  | { kind: 'sonoff.power'; channel: number; on: boolean } // idempotent
  | { kind: 'sonoff.powerAll'; on: boolean } // idempotent
  | { kind: 'sonoff.startup'; value: SonoffStartup }
  | { kind: 'sonoff.pulse'; ms: number | null };

export type Reported = /* ... */ { kind: 'sonoff'; state: SonoffState };
```

The driver implements `observe()` from the mDNS TXT stream (`seq` ordering) and `send()` as one HTTP POST. Channel names and icons live on the phone (the relay only knows outlets 0..3). `isIdempotent` should accept all four commands.

## Risks and open questions

- eWeLink-mode units are the majority. Moving them to DIY mode takes them out of the eWeLink app and clears their settings ([DIY v2.0](https://github.com/itead/Sonoff_Devices_DIY_Tools)). Some people will not want that.
- The AP-mode `GET /device` shows the devicekey without the cloud ([SonoffLAN README](https://github.com/AlexxIT/SonoffLAN#getting-devicekey-manually)). That could allow encrypted LAN control with no cloud, but the device must then be re-paired with eWeLink, which uses the cloud. Worth testing later.
- The DIY spec only lists BASIC R3, RF R3 and MINI. Newer R4 units and other eWeLink brands may differ. SonoffLAN's author advises cloud+LAN because local is "not always stable", and some POW/TH sensors only update via cloud ([README](https://github.com/AlexxIT/SonoffLAN#readme)).
- mDNS needs a native module and fails on routers that block multicast; a manual IP entry is the fallback.
- Can the app post the Wi-Fi form to `10.10.7.1` itself, or must it open the page in a web view? Needs a device to test.
- Indian white-label eWeLink brands: not researched.
