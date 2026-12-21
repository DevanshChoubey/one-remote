# Robot vacuum (Roborock, Xiaomi, Dreame, Eureka Forbes, Valetudo)

Status: research only. No app code yet.

## What it is

A robot vacuum cleans the floor on its own and goes back to its dock to charge. The app would show
its state and send a few commands: start, pause, go to the dock, find it, suction power, and clean
one room.

Brands that matter in India: Xiaomi (Mi Robot Vacuum-Mop), Roborock, Dreame, Eufy, ILIFE, Milagrow
and Eureka Forbes (Forbes LVAC robots). Xiaomi, Roborock and Dreame robots run Xiaomi's miIO / MiOT
firmware ([python-miio supported devices](https://github.com/rytilahti/python-miio#supported-devices),
[hass-xiaomi-miot](https://github.com/al-one/hass-xiaomi-miot)). Many cheaper robots (some ILIFE,
Eureka Forbes Wi-Fi models) are Tuya devices; this is an inference from their Tuya-style apps and
was not confirmed (open question below).

## Transports

| Transport                                                  | Local?            | Key or token from where                                     | Notes                                                                                                                                                                                                                          |
| ---------------------------------------------------------- | ----------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Valetudo REST over HTTP (rooted robot)                     | Yes               | None (optional basic auth)                                  | Replaces the cloud firmware. Announces itself over mDNS and SSDP. [NetworkAdvertisementManager.js](https://github.com/Hypfer/Valetudo/blob/master/backend/lib/NetworkAdvertisementManager.js)                                  |
| miIO, UDP 54321 (stock Xiaomi, older Roborock, Dreame)     | Yes, on the LAN   | 32-hex-char token, today only from the Xiaomi cloud account | AES-128-CBC, key = md5(token), iv = md5(key + token). [protocol.py](https://github.com/rytilahti/python-miio/blob/master/miio/protocol.py)                                                                                     |
| Roborock "L01/1.0" local, TCP 58867 (newer stock Roborock) | Yes, on the LAN   | `local_key`, only from the Roborock cloud account           | [local_channel.py](https://github.com/Python-roborock/python-roborock/blob/main/roborock/devices/transport/local_channel.py), [protocol.py](https://github.com/Python-roborock/python-roborock/blob/main/roborock/protocol.py) |
| Tuya local, TCP 6668 (Tuya-based robots)                   | Yes, on the LAN   | `local_key`, only from the Tuya cloud                       | [tinytuya](https://github.com/jasonacox/tinytuya)                                                                                                                                                                              |
| Vendor cloud (Mi Home, Roborock app, Tuya)                 | No                | Account                                                     | Not used. Against the app's privacy rule.                                                                                                                                                                                      |
| IR remote                                                  | Some cheap robots | None                                                        | Few robots sold in India ship one; no shared code sets were found. Not pursued.                                                                                                                                                |

The plain fact: on stock firmware every robot above is controlled on the LAN, but the key that
opens the LAN protocol is handed out only by the vendor cloud. Getting it means signing in to the
vendor account, as the [Xiaomi cloud tokens extractor](https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor)
does. One Remote must not do that sign-in. Only Valetudo needs no cloud at any step.

## Candidate repos

Checked 2026-12-21. Last commit and licence read from shallow clones. Star counts could not be read
(the GitHub API was rate-limited for this session) and are left out.

| Repo                                                                                                            | License    | Last commit | Language   | Covers                                                                                              |
| --------------------------------------------------------------------------------------------------------------- | ---------- | ----------- | ---------- | --------------------------------------------------------------------------------------------------- |
| [Hypfer/Valetudo](https://github.com/Hypfer/Valetudo)                                                           | Apache-2.0 | 2026-12-15  | JavaScript | Cloud-free firmware for rooted Roborock and Dreame robots. REST API with capabilities, mDNS / SSDP. |
| [rytilahti/python-miio](https://github.com/rytilahti/python-miio)                                               | GPL-3.0    | 2026-07-25  | Python     | miIO protocol and the Roborock / Xiaomi vacuum command set. Reference only.                         |
| [Python-roborock/python-roborock](https://github.com/Python-roborock/python-roborock)                           | Apache-2.0 | 2026-12-13  | Python     | Roborock cloud login, local TCP 58867 protocol, command enum. Used by Home Assistant.               |
| [al-one/hass-xiaomi-miot](https://github.com/al-one/hass-xiaomi-miot)                                           | Apache-2.0 | 2026-12-19  | Python     | MiOT spec (siid / piid) devices, incl. newer Xiaomi and Dreame robots.                              |
| [jasonacox/tinytuya](https://github.com/jasonacox/tinytuya)                                                     | MIT        | 2026-12-14  | Python     | Tuya local protocol 3.1 to 3.5. Needs the Tuya local key.                                           |
| [marcelrv/XiaomiRobotVacuumProtocol](https://github.com/marcelrv/XiaomiRobotVacuumProtocol)                     | GPL-3.0    | 2024-02-26  | Markdown   | Written list of Roborock miIO commands. Reference only.                                             |
| [PiotrMachowski/Xiaomi-cloud-tokens-extractor](https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor) | MIT        | 2025-10-26  | Python     | Gets miIO tokens from the Xiaomi cloud. Shows why stock needs the cloud. Not for the app.           |

## Recommended source

**Valetudo's REST API**, read from [Hypfer/Valetudo](https://github.com/Hypfer/Valetudo) (Apache-2.0,
compatible with MIT, active). Reasons:

- It is the only path with no cloud at any step: discovery, pairing and control all stay on the LAN.
- The API is plain HTTP + JSON, easy to call from React Native `fetch` with no crypto.
- It states its features as capabilities, which maps well to the app's `Capabilities`.
- It covers the robots most sold in India that can be rooted (many Roborock and Dreame models;
  see [Valetudo supported robots](https://valetudo.cloud/pages/general/supported-robots.html)).

Second, optional: **miIO with a token the person pastes in** (like the Gree key, but typed). The app
never fetches it. The command set can be written from the GPL python-miio as a reference only
(the protocol is a fact; no code copied), or from the Apache-2.0 python-roborock.

Stock Roborock on new firmware (TCP 58867) and Tuya robots: not offered. Their key can only come
from the vendor cloud.

## Protocol sketch (Valetudo)

- **Discovery**: mDNS service type `_valetudo._tcp` (and `_http._tcp`), TXT record carries `name`
  ([NetworkAdvertisementManager.js](https://github.com/Hypfer/Valetudo/blob/master/backend/lib/NetworkAdvertisementManager.js)).
  SSDP is also announced. Fallback: type the robot's IP.
- **Pairing**: none. If the owner turned on basic auth, ask for user and password
  ([WebServer.js](https://github.com/Hypfer/Valetudo/blob/master/backend/lib/webserver/WebServer.js)).
- **Capabilities**: `GET /api/v2/robot/capabilities` lists what this robot can do
  ([capabilityRouters](https://github.com/Hypfer/Valetudo/tree/master/backend/lib/webserver/capabilityRouters)).
- **Key commands**
  - `PUT /api/v2/robot/capabilities/BasicControlCapability` `{ "action": "start" | "pause" | "stop" | "home" }`
    ([BasicControlCapabilityRouter.js](https://github.com/Hypfer/Valetudo/blob/master/backend/lib/webserver/capabilityRouters/BasicControlCapabilityRouter.js))
  - `PUT .../LocateCapability` `{ "action": "locate" }` (robot says "I'm here")
  - `GET .../FanSpeedControlCapability/presets`, `PUT .../FanSpeedControlCapability/preset` `{ "name": "low" }`;
    preset names `off min low medium high max turbo custom`
    ([PresetSelectionStateAttribute.js](https://github.com/Hypfer/Valetudo/blob/master/backend/lib/entities/state/attributes/PresetSelectionStateAttribute.js))
  - `GET .../MapSegmentationCapability` (rooms), `PUT` `{ "action": "start_segment_action", "segment_ids": ["16"], "iterations": 1 }`
  - `.../ConsumableMonitoringCapability`, `.../AutoEmptyDockManualTriggerCapability` where present.
- **State read-back**: `GET /api/v2/robot/state/attributes`, or the SSE stream
  `/api/v2/robot/state/attributes/sse`. Status values `error docked idle returning cleaning paused
manual_control moving`, flags `none zone segment spot target resumable mapping`
  ([StatusStateAttribute.js](https://github.com/Hypfer/Valetudo/blob/master/backend/lib/entities/state/attributes/StatusStateAttribute.js));
  battery level and charging from `BatteryStateAttribute`.

miIO (stock, pasted token): `app_start`, `app_pause`, `app_stop`, `app_charge`, `find_me`,
`set_custom_mode` (suction), `app_segment_clean`, `get_status`, `get_consumable`
([vacuum.py](https://github.com/rytilahti/python-miio/blob/master/miio/integrations/roborock/vacuum/vacuum.py)).
State is read back with `get_status` polling; there is no push.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'vacuum';
export type LinkKind = /* ... */ | 'valetudo' | 'miio';

// in Link
| { kind: 'valetudo'; host: string; mac?: string; authRef?: string } // authRef: basic auth in secure storage
| { kind: 'miio'; host: string; did?: number; tokenRef: string }     // token typed by the person, secure storage

export type VacuumStatus =
  'docked' | 'idle' | 'cleaning' | 'paused' | 'returning' | 'moving' | 'manual' | 'error';
export type VacuumSuction = 'off' | 'min' | 'low' | 'medium' | 'high' | 'max' | 'turbo';
export type VacuumAction = 'start' | 'pause' | 'stop' | 'home' | 'locate';

export interface VacuumState {
  status: VacuumStatus;
  battery: number;            // 0..100
  charging: boolean;
  suction?: VacuumSuction;
  /** What the clean is for: whole home, some rooms, a zone, a spot. */
  target?: 'home' | 'rooms' | 'zone' | 'spot';
  areaM2?: number;            // this clean so far
  minutes?: number;           // this clean so far
  error?: string;             // the robot's own words, e.g. "Wheel stuck"
}

export interface VacuumRoom { id: string; name: string }

// in Command
| { kind: 'vacuum.do'; action: VacuumAction }
| { kind: 'vacuum.suction'; suction: VacuumSuction }
| { kind: 'vacuum.rooms'; roomIds: string[]; passes: 1 | 2 | 3 }

// in Reported
| { kind: 'vacuum'; state: VacuumState; rooms?: VacuumRoom[] }

// in Capabilities
vacuum?: { suction: VacuumSuction[]; rooms: boolean; locate: boolean; dockEmpty: boolean };
```

`vacuum.suction` is idempotent; `vacuum.do` is not (start after start can resume or restart).
`observe` fits Valetudo's SSE stream; the miIO driver would poll `get_status`.

## Risks and open questions

- **Rooting**: Valetudo needs the robot rooted, which most owners will not do. Most stock robots will
  show "Not offered yet". Be clear about this in the add flow.
- **Token paste (miIO)**: is a typed-in token acceptable under the privacy rule? The app stays local,
  but the person must get the token from the cloud with another tool. Needs a product decision.
- **Newer Roborock firmware** drops miIO for the cloud-keyed TCP 58867 protocol; a pasted miIO token
  will not work there.
- **Eureka Forbes, ILIFE, Milagrow**: which ones are Tuya and which run their own cloud was not
  confirmed. Either way, there is no cloud-free key.
- **Maps**: Valetudo serves the map; drawing it is out of scope here. Rooms are shown by name only.
- **Basic auth over plain HTTP** on the LAN: the password is sent in clear. Same trust level as the
  webOS and Gree links, but worth a note.
