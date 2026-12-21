# Shelly relays and plugs

Researched 2026-12-21 for One Remote's design mock (`s-shelly`). No app code yet.

## What it is

Shelly is a range of Wi-Fi relays, plugs and dimmers made by Shelly Group (formerly Allterco), Bulgaria.
The relays (Shelly 1, 1PM, 2PM, Pro 1PM/2PM/4PM, the Plus and Gen3/Gen4 versions) fit behind a wall switch or on a DIN rail.
The plugs (Plug S, Plus Plug S) go in a socket. "PM" models measure power.
Every Shelly has a documented local HTTP API that works with no account and no cloud ([Shelly API docs](https://shelly-api-docs.shelly.cloud/)).

India: Shelly is imported, not an Indian brand. It is sold on Amazon India and by smart-home resellers, mainly to DIY and installer buyers.
It is less common than Tuya-based plugs (Wipro, Syska, Havells), but it is the cleanest local-only option, which fits this app.
Typical Indian uses: geyser, water pump, lights and fan behind a modular switch.

There are two API families ([Gen1](https://shelly-api-docs.shelly.cloud/gen1/), [Gen2+](https://shelly-api-docs.shelly.cloud/gen2/)):

- **Gen1** (Shelly 1, 1PM, 2.5, Plug S): REST-style `GET /relay/0?turn=on`, `GET /status`.
- **Gen2, Gen3, Gen4** (Plus, Pro, Gen3, Gen4): JSON-RPC 2.0 over HTTP (`/rpc/Switch.Set?id=0&on=true`) and over WebSocket (`ws://<ip>/rpc`), with push notifications.

## Transports

| Transport              | Local?         | Notes                                                                                                                                                                                                      |
| ---------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP, Gen1 REST        | Yes            | `/relay/<id>`, `/status`, `/settings`. Optional HTTP Basic auth ([Gen1 common HTTP API](https://shelly-api-docs.shelly.cloud/gen1/#common-http-api)).                                                      |
| HTTP RPC, Gen2+        | Yes            | `GET /rpc/<Method>?...` or `POST /rpc` with a JSON-RPC frame. Optional SHA-256 Digest auth, user always `admin` ([Gen2 authentication](https://shelly-api-docs.shelly.cloud/gen2/General/Authentication)). |
| WebSocket RPC, Gen2+   | Yes            | `ws://<ip>/rpc`. The device pushes `NotifyStatus` when a relay changes, including from the wall switch ([Gen2 notifications](https://shelly-api-docs.shelly.cloud/gen2/General/Notifications)).            |
| mDNS                   | Yes            | Gen2+ announce `_shelly._tcp` and `_http._tcp`; Gen1 announce `_http._tcp` with a `shelly<model>-<mac>` host name.                                                                                         |
| CoIoT (CoAP multicast) | Yes            | Gen1 status push on UDP 5683. Optional; polling `/status` is enough for a phone.                                                                                                                           |
| BLE                    | Yes, Gen2+     | RPC over BLE, mainly for first setup ([ALLTERCO/shelly-ble-rpc](https://github.com/ALLTERCO/shelly-ble-rpc)). Not needed for control.                                                                      |
| MQTT                   | Needs a broker | Off by default. Not a fit for a phone-only app.                                                                                                                                                            |
| Shelly Cloud           | Cloud          | Opt-in on the device. Not used; the privacy rule rules it out and it is not needed.                                                                                                                        |

## Candidate repos

Stars and last push from GitHub search on 2026-12-21 where the API answered; the rest was rate-limited, so licenses were read from each repo's LICENSE file instead.

| Repo                                                                                  | License                                                                                                | Stars                 | Last push                                                                                                            | Language   | What it covers                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [home-assistant-libs/aioshelly](https://github.com/home-assistant-libs/aioshelly)     | Apache-2.0 ([LICENSE](https://raw.githubusercontent.com/home-assistant-libs/aioshelly/main/LICENSE))   | not read (rate limit) | active (Gen4 constants in [const.py](https://github.com/home-assistant-libs/aioshelly/blob/main/aioshelly/const.py)) | Python     | Home Assistant's library. Gen1 and Gen2+ (HTTP, WebSocket RPC), SHA-256 digest auth ([wsrpc.py](https://github.com/home-assistant-libs/aioshelly/blob/main/aioshelly/rpc_device/wsrpc.py)), model table, min firmware. The reference to follow. |
| [alexryd/node-shellies](https://github.com/alexryd/node-shellies)                     | MIT ([LICENSE](https://raw.githubusercontent.com/alexryd/node-shellies/master/LICENSE))                | 37                    | 2023-01-24                                                                                                           | JavaScript | Gen1 only: CoIoT discovery and REST. Unmaintained; no Gen2+.                                                                                                                                                                                    |
| [taulfsime/shelly-rpc-ts](https://github.com/taulfsime/shelly-rpc-ts)                 | MIT ([LICENSE](https://raw.githubusercontent.com/taulfsime/shelly-rpc-ts/main/LICENSE))                | 1                     | 2026-12-15                                                                                                           | TypeScript | Gen2+ RPC client in TypeScript. Small and new; worth reading, too young to depend on.                                                                                                                                                           |
| [ALLTERCO/shelly-cli-tools](https://github.com/ALLTERCO/shelly-cli-tools)             | Apache-2.0                                                                                             | 35                    | 2023-01-29                                                                                                           | JavaScript | Vendor's Node tools for Gen2 RPC (HTTP, WebSocket, mDNS). Old, but shows the frames.                                                                                                                                                            |
| [ALLTERCO/shelly-script-examples](https://github.com/ALLTERCO/shelly-script-examples) | Apache-2.0 ([LICENSE](https://raw.githubusercontent.com/ALLTERCO/shelly-script-examples/main/LICENSE)) | not read              | active                                                                                                               | JavaScript | On-device scripts. Shows `Switch.Set`, `Switch.GetStatus` in use. Out of scope for control.                                                                                                                                                     |
| [ALLTERCO/shelly-ble-rpc](https://github.com/ALLTERCO/shelly-ble-rpc)                 | NOASSERTION                                                                                            | 4                     | 2022-10-26                                                                                                           | C          | RPC over BLE. Reference only, for a later BLE setup flow.                                                                                                                                                                                       |
| [Shelly API docs](https://shelly-api-docs.shelly.cloud/)                              | vendor docs                                                                                            | n/a                   | maintained                                                                                                           | Markdown   | The spec for both generations.                                                                                                                                                                                                                  |

## Recommended source

Write a small TypeScript client from the official [Shelly API docs](https://shelly-api-docs.shelly.cloud/). The protocol is plain HTTP and JSON-RPC, so nothing has to be copied.
Use [aioshelly](https://github.com/home-assistant-libs/aioshelly) (Apache-2.0, compatible with MIT if the NOTICE is kept when code is ported) as the guide for edge cases: the digest auth, Gen detection, which models have power metering, minimum firmware.
[shelly-rpc-ts](https://github.com/taulfsime/shelly-rpc-ts) (MIT) is a useful TypeScript cross-check. Support Gen2+ first (all current models); Gen1 second (still in many homes).

## Protocol sketch

- **Discovery.** Browse mDNS `_shelly._tcp` (Gen2+) and `_http._tcp` filtered by host name prefix `shelly` (Gen1). Then `GET /shelly` on each: Gen2+ answer `{ id, mac, model, gen, fw_id, ver, app, auth_en }`; Gen1 answer `{ type, mac, auth, fw }` ([Gen2 /shelly](https://shelly-api-docs.shelly.cloud/gen2/ComponentsAndServices/Shelly#http-endpoint-shelly), [Gen1 /shelly](https://shelly-api-docs.shelly.cloud/gen1/#shelly)). `/shelly` never needs auth, so the add list can show a lock before asking for the password. Allow typing the IP too, as for TVs.
- **First Wi-Fi setup.** A new Shelly opens its own access point (`192.168.33.1`). Joining the home Wi-Fi is `WiFi.SetConfig` (Gen2+) or `/settings/sta` (Gen1). The mock leaves this to the Shelly's own page for now; see open questions.
- **Pairing/auth.** None by default. With a password: Gen2+ answers 401 with a `WWW-Authenticate` challenge, and the client sends SHA-256 Digest with user `admin` ([Authentication](https://shelly-api-docs.shelly.cloud/gen2/General/Authentication)); Gen1 uses HTTP Basic. Keep the password in secure storage (`authRef`).
- **Capabilities.** Gen2+: `Shelly.GetConfig` / `Shelly.GetStatus` list components `switch:0..n`; a `switch` status with `apower` means it meters power ([Switch](https://shelly-api-docs.shelly.cloud/gen2/ComponentsAndServices/Switch)). Gen1: `/settings` has `relays[]`, `/status` has `meters[]`.
- **Commands.** Gen2+: `Switch.Set { id, on, toggle_after? }` (absolute, idempotent; `toggle_after` in seconds is the auto-off timer the device keeps), `Switch.SetConfig { id, config: { initial_state: 'off' | 'on' | 'restore_last' | 'match_input', name } }` for the power-cut behaviour and channel names. Gen1: `/relay/<id>?turn=on|off&timer=<s>`, `/settings/relay/<id>?default_state=off|on|last|switch`.
- **State read-back.** Real. Gen2+ `Switch.GetStatus { id }` returns `output`, `apower` (W), `voltage`, `current`, `aenergy.total` (Wh), `temperature.tC`, and `timer_started_at` / `timer_duration` when an auto-off runs. Over WebSocket, `NotifyStatus` pushes changes, so a press on the wall shows at once. Gen1 `/status` returns `relays[].ison`, `has_timer`, `timer_remaining`, `meters[].power`, `meters[].total` (watt-minutes), `temperature`.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'shelly';
export type LinkKind = /* ... */ | 'shelly';

// A Shelly relay or plug on the home network, over its own HTTP / RPC API. No cloud.
| { kind: 'shelly'; host: string; mac: string; gen: 1 | 2 | 3 | 4; model: string; authRef?: string }

export type ShellyPowerOn = 'off' | 'on' | 'restore';
export interface ShellyChannel {
  id: number;
  name?: string;            // from the device config
  on: boolean;
  watts?: number;           // only on metering models
  energyWh?: number;        // lifetime total
  offAt?: number;           // epoch ms when an auto-off runs, else missing
}
export interface ShellyState {
  channels: ShellyChannel[];
  voltage?: number;
  tempC?: number;
}

export type Command = /* ... */
  | { kind: 'shelly.set'; channel: number; on: boolean; offAfterSec?: number } // idempotent
  | { kind: 'shelly.powerOn'; channel: number; mode: ShellyPowerOn };            // idempotent

export type Reported = /* ... */ | { kind: 'shelly'; state: ShellyState };

// Capabilities, read from the device when added
shelly?: { channels: number; metering: boolean; names: string[] };
```

The driver implements `send` (HTTP RPC) and `observe` (WebSocket `NotifyStatus` on Gen2+, a 5 s `/status` poll on Gen1). `forget` deletes the stored password.

## Risks and open questions

- Gen1 and Gen2+ are two APIs. Two code paths in one driver; Gen1 has had no new models since 2021.
- Digest auth with SHA-256 is not in `fetch`; it must be done by hand (as aioshelly does). Test against a real device.
- Plain HTTP on the LAN: iOS needs the local network permission and an ATS exception for local addresses; Android needs cleartext allowed for local hosts.
- First Wi-Fi setup of a brand-new Shelly (its own access point, or BLE on Gen2+) is not in the mock. The Shelly app or its web page does it today.
- Dimmers, RGBW and covers (Shelly Dimmer, RGBW2, 2PM in cover mode) are out of scope for this kind; a 2PM in cover mode must be detected and refused or given its own screen.
- India availability and price could not be checked against a vendor page from here; confirm with a reseller before promoting the brand.
