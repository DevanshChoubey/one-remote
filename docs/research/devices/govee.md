# Govee lights (research)

Slug: `govee`. Status: proposed. No app code yet.

## What it is

Govee sells Wi-Fi and Bluetooth LED strips, bulbs, floor lamps, light bars and TV backlights. In India they are sold on Amazon.in and govee.in; the common ones are the RGBIC strips (H6199, H619A-E, H61A0-A3), the floor lamp H6076 and the bulbs H6008/H6009. Only Govee itself matters here: the LAN API below is Govee's own and no other brand speaks it.

## Transports

| Transport                                              | Local?    | Covers                                                                                                         | Source                                                                                                                                                                             |
| ------------------------------------------------------ | --------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Govee LAN API (JSON over UDP 4001/4002/4003)           | Yes       | Wi-Fi models on Govee's LAN list: power, brightness, RGB, colour temperature, state read-back, firmware scenes | [Govee WLAN guide](https://app-h5.govee.com/user-manual/wlan-guide), [govee-local-api](https://github.com/Galorhallen/govee-local-api/blob/main/src/govee_local_api/controller.py) |
| Bluetooth LE (20-byte `0x33` frames on GATT `...2b11`) | Yes       | Most strips, including BLE-only ones: power, brightness, colour                                                | [govee_ble_lights light.py](https://github.com/Beshelmek/govee_ble_lights/blob/master/custom_components/govee-ble-lights/light.py)                                                 |
| Govee Developer API (HTTPS)                            | No, cloud | Everything, needs an API key                                                                                   | [govee2mqtt README](https://github.com/wez/govee2mqtt)                                                                                                                             |
| AWS IoT MQTT (undocumented)                            | No, cloud | Everything, needs account login                                                                                | [govee2mqtt README](https://github.com/wez/govee2mqtt)                                                                                                                             |

The two cloud paths are out: they break the app's local-only rule.

## Candidate repos

Checked on 2026-12-21 with the GitHub search API.

| Repo                                                                                                                                  | License    | Stars | Last push  | Language   | Covers                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----- | ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Galorhallen/govee-local-api](https://github.com/Galorhallen/govee-local-api)                                                         | Apache-2.0 | 79    | 2026-12-21 | Python     | LAN API: scan, turn, brightness, colorwc, devStatus, ptReal scenes and segments, per-model capability and firmware scene table. The library behind Home Assistant's `govee_light_local`.  |
| [home-assistant/core `govee_light_local`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/govee_light_local) | Apache-2.0 | n/a   | active     | Python     | HA integration on top of govee-local-api; [docs and supported SKU list](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/govee_light_local.markdown) |
| [wez/govee2mqtt](https://github.com/wez/govee2mqtt)                                                                                   | MIT        | 1537  | 2026-06-15 | Rust       | LAN first, falls back to cloud. Best notes on LAN quirks ([docs/LAN.md](https://github.com/wez/govee2mqtt/blob/main/docs/LAN.md)).                                                        |
| [wez/govee-lan-hass](https://github.com/wez/govee-lan-hass)                                                                           | MIT        | 228   | 2024-07-22 | Python     | Older LAN-only HA integration, superseded by govee2mqtt.                                                                                                                                  |
| [Beshelmek/govee_ble_lights](https://github.com/Beshelmek/govee_ble_lights)                                                           | MIT        | 139   | 2025-07-09 | Python     | BLE power, brightness, colour; scenes only via the cloud API.                                                                                                                             |
| [Joery-M/Govee-LAN-Control](https://github.com/Joery-M/Govee-LAN-Control)                                                             | MIT        | 26    | 2023-11-19 | TypeScript | Node LAN client; stale.                                                                                                                                                                   |
| [Fefedu973/govee-control-center](https://github.com/Fefedu973/govee-control-center)                                                   | MIT        | 6     | 2026-07-23 | TypeScript | LAN, BLE and cloud hub; small.                                                                                                                                                            |

No GPL code is needed. Apache-2.0 is compatible with MIT if the notice is kept.

## Recommended source

Port the LAN client from **govee-local-api** (Apache-2.0). It is maintained, it is what Home Assistant ships, and it has the per-SKU capability table (colour temperature range, segments, scenes) the UI needs. Use wez/govee2mqtt's LAN.md for the network caveats. Leave BLE for later; it is write-only (no read-back in the open code) and the frame set differs by model.

## Protocol sketch (LAN API)

All messages are JSON `{"msg":{"cmd":..., "data":{...}}}` over UDP ([message.py](https://github.com/Galorhallen/govee-local-api/blob/main/src/govee_local_api/message.py)).

- **Before anything**: the owner turns on "LAN Control" for each light in the Govee Home app, once. The app needs the Govee account for that one step; One Remote never does ([LAN.md](https://github.com/wez/govee2mqtt/blob/main/docs/LAN.md)).
- **Discovery**: send `scan` with `{"account_topic":"reserve"}` to multicast `239.255.255.250:4001`. Each light answers to the sender's IP on port **4002** with `ip`, `device` (a MAC-like id) and `sku` ([controller.py](https://github.com/Galorhallen/govee-local-api/blob/main/src/govee_local_api/controller.py)). Multicast is unreliable on some routers; unicast `scan` to a typed IP is the fallback ([LAN.md](https://github.com/wez/govee2mqtt/blob/main/docs/LAN.md)).
- **Pairing/auth**: none. No key, no token. Anyone on the LAN can control a light with LAN Control on.
- **Commands** (to the light's IP, port 4003):
  - `turn` `{"value":0|1}`
  - `brightness` `{"value":1..100}`
  - `colorwc` `{"color":{"r","g","b"},"colorTemInKelvin":0}` or `{"color":{0,0,0},"colorTemInKelvin":2000..9000}` (range per SKU)
  - `ptReal` `{"command":[base64 frames]}`: raw BLE-style `0x33` frames with an XOR checksum, used for firmware scenes and segment colours.
- **State read-back**: `devStatus` returns `onOff`, `brightness`, `color`, `colorTemInKelvin` on port 4002. It does not report the active scene, so after a scene the app can only say "Scene: Sunrise (set from this phone)".

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
export type LinkKind = /* existing */ | 'govee';

// A Govee light with LAN Control on. `device` is the id from the scan reply; `host` is refreshed by scan.
| { kind: 'govee'; device: string; sku: string; host: string }

export interface LightState {
  power: boolean;
  brightness: number;            // 1..100
  color?: { r: number; g: number; b: number }; // set: RGB mode
  kelvin?: number;               // set: white mode (color unset)
}

export type Command = /* existing */
  | { kind: 'light.set'; state: LightState }      // idempotent
  | { kind: 'light.scene'; sceneId: string };     // ptReal firmware scene, not idempotent-safe to report

export type Reported = /* existing */ | { kind: 'light'; state: LightState };

// Capabilities
lightColor?: boolean;
lightKelvin?: { min: number; max: number };
lightScenes?: string[]; // names from the bundled per-SKU table
```

The driver: `available()` true when on Wi-Fi; `send` maps `light.set` to `turn` + `brightness` + `colorwc`; `observe` polls `devStatus` every few seconds while the screen is open, like the existing Gree driver's UDP pattern.

## Risks and open questions

- LAN Control must be turned on in the Govee app first. A user without the Govee app (or a BLE-only model) cannot use this path. The add flow must say so.
- Not every SKU has LAN; the supported list is in the HA docs above. BLE-only models would need the BLE driver.
- Port 4002 is fixed: on iOS the app needs the multicast entitlement and must bind 4002; only one app on the phone can hold it.
- Firmware scene codes come from Govee's scene library (fetched once by the library's maintainer, shipped as `model_scenes.json`). Check the data's terms before bundling.
- No auth means any device on the Wi-Fi can control the light. Not our problem to solve, but worth a line in the help.
