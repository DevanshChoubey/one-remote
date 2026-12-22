# ESPHome devices

## What it is

ESPHome is open firmware for ESP32, ESP8266, RP2040 and BK72xx (via LibreTiny) chips. A user writes a YAML file, and ESPHome builds firmware that exposes "entities": switches, lights, fans, sensors, buttons, climate, covers, selects, numbers and more ([esphome/esphome](https://github.com/esphome/esphome), [docs](https://esphome.io/)).

So "an ESPHome device" is not one product. It is any node that runs this firmware: a relay board, a smart plug, a bulb, a ceiling-fan controller, a sensor box.

Who has them in India:

- DIY users with NodeMCU / ESP32 boards and Sonoff relays, flashed over serial ([esphome.io getting started](https://esphome.io/guides/getting_started_command_line/)).
- Tuya-based plugs and bulbs sold under Indian brands (Wipro, Syska, Halonix and others use Tuya modules) re-flashed with [tuya-cloudcutter](https://github.com/tuya-cloudcutter/tuya-cloudcutter) or serial, running ESPHome on [LibreTiny](https://github.com/libretiny-eu/libretiny). Brand lists are community-maintained; firmware varies by batch.
- Devices sold with ESPHome pre-installed ("Made for ESPHome", e.g. Athom plugs and relays) ([esphome.io/guides/made_for_esphome](https://esphome.io/guides/made_for_esphome/)).

This is a power-user device kind. Most owners also run Home Assistant.

## Transports

| Transport                                                 | Local?            | Notes                                                                                                                                                               |
| --------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native API, TCP 6053, protobuf frames                     | Yes               | The main path. Default port 6053 ([api/**init**.py](https://github.com/esphome/esphome/blob/dev/esphome/components/api/__init__.py)). Plaintext or Noise-encrypted. |
| web_server REST + SSE (`/switch/<id>/turn_on`, `/events`) | Yes               | Only if the YAML has `web_server:`. Not every node has it ([web API docs](https://esphome.io/web-api/)).                                                            |
| MQTT                                                      | Local broker only | Needs a broker the user runs. Out of scope.                                                                                                                         |
| BLE / IR                                                  | No                | ESPHome can act as an IR or BLE proxy, but the node itself is controlled over Wi-Fi.                                                                                |

No cloud is involved anywhere. Fits the privacy rule.

## Candidate repos

GitHub's API was not reachable from this session, so stars and last-commit dates were not fetched. Licenses were read from each repo's LICENSE file over raw.githubusercontent.com.

| Repo                                                                                                              | License                                                                                             | Language          | What it covers                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [esphome/esphome](https://github.com/esphome/esphome)                                                             | MIT (Python) + GPLv3 (C++ runtime) ([LICENSE](https://github.com/esphome/esphome/blob/dev/LICENSE)) | C++, Python       | The firmware. Holds [`api.proto`](https://github.com/esphome/esphome/blob/dev/esphome/components/api/api.proto), the wire contract. The `.proto` is not C++, so it is under the MIT part. |
| [esphome/aioesphomeapi](https://github.com/esphome/aioesphomeapi)                                                 | MIT ([LICENSE](https://github.com/esphome/aioesphomeapi/blob/main/LICENSE))                         | Python            | The reference client used by Home Assistant: plaintext and Noise framing, discovery helpers, all entity commands.                                                                         |
| [twocolors/esphome-native-api](https://github.com/twocolors/esphome-native-api)                                   | MIT ([LICENSE](https://github.com/twocolors/esphome-native-api/blob/master/LICENSE))                | JavaScript (Node) | Node client with entity classes and Noise. Uses Node `net`/`crypto`, so it needs a port for React Native.                                                                                 |
| [home-assistant/core `esphome`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/esphome) | Apache-2.0                                                                                          | Python            | Shows how a real UI maps entities and handles reconnects and key prompts. Reference only.                                                                                                 |
| [libretiny-eu/libretiny](https://github.com/libretiny-eu/libretiny)                                               | MIT                                                                                                 | C                 | ESPHome on BK7231/RTL chips, which is what re-flashed Indian Tuya plugs use. Context only.                                                                                                |

## Recommended source

Port the client from **aioesphomeapi** (MIT) to TypeScript, using `api.proto` (MIT) to generate message types. Use twocolors/esphome-native-api (MIT) as a second reading for JavaScript framing. Both licenses allow copying into the MIT app. Do not copy the C++ runtime (GPLv3).

Why: aioesphomeapi is maintained by the ESPHome team and is what Home Assistant ships, so it tracks protocol changes first (for example, password auth was removed in ESPHome 2026.1.0, see the comment in [api.proto](https://github.com/esphome/esphome/blob/dev/esphome/components/api/api.proto)).

## Protocol sketch

**Discovery.** mDNS service `_esphomelib._tcp`, port from the record (default 6053). TXT records include `friendly_name`, `version`, `mac`, `platform`, `board`, `network`, and `api_encryption` or `api_encryption_supported` ([mdns_component.cpp](https://github.com/esphome/esphome/blob/dev/esphome/components/mdns/mdns_component.cpp)). So the app knows before connecting whether a key is needed.

**Framing.** Plaintext: `0x00`, varint length, varint message type, protobuf body. Encrypted: `0x01`, 2-byte length, Noise payload ([aioesphomeapi `_frame_helper`](https://github.com/esphome/aioesphomeapi/tree/main/aioesphomeapi/_frame_helper)).

**Pairing / auth.** No pairing on the device. If encrypted, the user gives the 32-byte base64 key from the node's YAML (`api: encryption: key:`). Handshake is `Noise_NNpsk0_25519_ChaChaPoly_SHA256` with prologue `NoiseAPIInit\0\0` ([noise.py](https://github.com/esphome/aioesphomeapi/blob/main/aioesphomeapi/_frame_helper/noise.py)). A wrong key fails the handshake, so the app can say "That key doesn't match". Password auth (`AuthenticationRequest`) is deprecated and no longer supported since 2026.1.0 ([api.proto](https://github.com/esphome/esphome/blob/dev/esphome/components/api/api.proto)).

**Session.** `HelloRequest` (id 1) → `HelloResponse`; `DeviceInfoRequest` → name, model, MAC, version; `ListEntitiesRequest` → one `ListEntities*Response` per entity, then `ListEntitiesDoneResponse`; `SubscribeStatesRequest` → a `*StateResponse` now and on every change. `PingRequest` keeps the socket alive.

**Key commands** (all in [api.proto](https://github.com/esphome/esphome/blob/dev/esphome/components/api/api.proto)): `SwitchCommandRequest {key, state}`, `LightCommandRequest {key, state, brightness, rgb, color_temperature, effect}`, `FanCommandRequest {key, state, speed_level, oscillating, direction, preset_mode}`, `ButtonCommandRequest {key}`, `ClimateCommandRequest`, `CoverCommandRequest`, `NumberCommandRequest`, `SelectCommandRequest`.

**State read-back.** Real and pushed. Every entity reports its state on subscribe and on change, including changes from a wall switch or Home Assistant. Sensors (temperature, humidity, Wi-Fi signal) are read-only values with a unit.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'esphome';
export type LinkKind = /* existing */ | 'esphome';

// Link: the node on the LAN. The Noise key is a secret, so it lives in secure storage.
| { kind: 'esphome'; host: string; port: number; mac: string; name: string; keyRef?: string }

export type EsphomeEntityKind =
  'switch' | 'light' | 'fan' | 'button' | 'sensor' | 'binary_sensor' | 'text_sensor' | 'select' | 'number';

export interface EsphomeEntity {
  key: number;             // fixed32 from ListEntities*Response
  objectId: string;
  name: string;
  kind: EsphomeEntityKind;
  unit?: string;           // sensors
  speedCount?: number;     // fans
  dimmable?: boolean;      // lights
  options?: string[];      // selects
  hidden?: boolean;        // disabled_by_default, or the user hid it
}

export type EsphomeValue = boolean | number | string | null;

export interface EsphomeState {
  online: boolean;
  entities: Record<number, { on?: boolean; value?: EsphomeValue; brightness?: number; speed?: number }>;
}

// Command
| { kind: 'esphome.switch'; key: number; on: boolean }
| { kind: 'esphome.light'; key: number; on: boolean; brightness?: number }
| { kind: 'esphome.fan'; key: number; on: boolean; speed?: number }
| { kind: 'esphome.button'; key: number }
| { kind: 'esphome.select'; key: number; option: string }

// Reported
| { kind: 'esphome'; state: EsphomeState }
```

A driver fits `driver.ts` like the TV drivers: one long-lived socket per node, `send(Command)`, and a `Reported` stream fed by state responses. Entity list is cached so the screen draws before the socket is up.

## Risks and open questions

- React Native has no raw TCP or mDNS built in. Needs `react-native-tcp-socket` and `react-native-zeroconf` (or similar), plus X25519 and ChaCha20-Poly1305 (e.g. `@noble/curves`, `@noble/ciphers`).
- ESPHome allows a limited number of API clients at once. Home Assistant already holds one. Need to test what happens with HA plus the app.
- The screen must be generic: every node is different. We show only switch, light, fan, button, select and sensors at first; climate, cover and others say "Open in ESPHome's web page" or are hidden.
- Nodes that sleep (deep sleep sensors) will look offline most of the time.
- Reflash tooling (cloudcutter) is out of scope; the app only talks to nodes that already run ESPHome.
- Stars and last-commit dates were not collected (GitHub API blocked from this session).
