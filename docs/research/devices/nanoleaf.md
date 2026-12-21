# Nanoleaf panels

Research for adding Nanoleaf light panels to One Remote. Status: proposal. No app code yet.

## What it is

Nanoleaf makes modular wall lights: Light Panels (triangles, also called Aurora), Canvas (squares), Shapes (hexagons, triangles, mini triangles), Elements, Lines, 4D, and Skylight. Each kit has one controller on the home Wi-Fi. It runs a local HTTP API that Nanoleaf calls the OpenAPI ([Nanoleaf OpenAPI docs](https://forum.nanoleaf.me/docs/openapi), [Home Assistant integration](https://www.home-assistant.io/integrations/nanoleaf/)).

Nanoleaf also sells "Essentials" bulbs and strips. Those are Thread / Matter devices. Newer Essentials firmware answers part of the OpenAPI, but with no event stream, no panel layout and no `identify` ([aionanoleaf2 `nanoleaf.py`, Essentials notes](https://github.com/loebi-ch/aionanoleaf2/blob/main/aionanoleaf2/nanoleaf.py), [smoke_control.py](https://github.com/loebi-ch/aionanoleaf2/blob/main/scripts/smoke_control.py)). This document is about the panels; Essentials would fit the app's existing Matter link better.

India: Nanoleaf has no Indian brand office. Shapes, Lines and Canvas kits are sold through Amazon India and importers. There is no local brand with the same API. So the target is the Nanoleaf panel controllers themselves.

## Transports

| Transport                                  | Local?        | Notes                                                                                                                                                                  |
| ------------------------------------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenAPI over HTTP, port 16021              | Yes, LAN only | Plain HTTP. Token from a button press on the controller. The one we want. ([nanoleafapi](https://github.com/MylesMor/nanoleafapi/blob/master/nanoleafapi/nanoleaf.py)) |
| Server-sent events (`/events`)             | Yes           | Live state, effect and touch events ([aionanoleaf2 events.py](https://github.com/loebi-ch/aionanoleaf2/blob/main/aionanoleaf2/events.py))                              |
| HomeKit / Matter (newer Shapes, Lines, 4D) | Yes           | Matter gives on/off, level, colour only. No effects. The app already has a Matter link.                                                                                |
| UDP "extControl" streaming                 | Yes           | Per-panel frames for screen sync. Not needed for a remote.                                                                                                             |
| Nanoleaf cloud / app                       | No            | Not used.                                                                                                                                                              |

So the panels are fully reachable with no cloud.

## Candidate repos

Stars and last push from the GitHub API, 21 Dec 2026.

| Repo                                                                                                              | License    | Stars | Last push | Lang   | Covers                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------- | ---------- | ----- | --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MylesMor/nanoleafapi](https://github.com/MylesMor/nanoleafapi)                                                   | MIT        | 74    | 2024-02   | Python | Pairing (`/new`), power, brightness, hue, sat, ct, effects list and select, identify, events, discovery. Small and readable.                                                                            |
| [loebi-ch/aionanoleaf2](https://github.com/loebi-ch/aionanoleaf2)                                                 | GPL-3.0    | 7     | 2026-10   | Python | What Home Assistant uses now ([manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/nanoleaf/manifest.json)). Async, typed, SSE, Essentials quirks. Reference only (GPL). |
| [milanmeu/aionanoleaf](https://github.com/milanmeu/aionanoleaf)                                                   | LGPL-3.0   | 2     | 2024-03   | Python | The older HA library aionanoleaf2 replaced.                                                                                                                                                             |
| [home-assistant/core nanoleaf](https://github.com/home-assistant/core/tree/dev/homeassistant/components/nanoleaf) | Apache-2.0 | -     | 2026      | Python | Discovery: zeroconf `_nanoleafapi._tcp`, `_nanoleafms._tcp`, SSDP `nanoleaf:nl29` etc. Pairing flow and copy.                                                                                           |
| [amybytes/nanoleaf-api](https://github.com/amybytes/nanoleaf-api)                                                 | MIT        | 14    | 2022-05   | Java   | Full OpenAPI incl. layout, touch, streaming.                                                                                                                                                            |
| [patrick-dmxc/NanoleafAPI](https://github.com/patrick-dmxc/NanoleafAPI)                                           | MIT        | 5     | 2026-01   | C#     | Recent, covers all panel models and extControl.                                                                                                                                                         |
| [reddavis/Nanoleaf](https://github.com/reddavis/Nanoleaf)                                                         | MIT        | 8     | 2022-08   | Swift  | Small client.                                                                                                                                                                                           |
| [darrent/nanoleaf-aurora-api](https://github.com/darrent/nanoleaf-aurora-api)                                     | none       | 60    | 2021-11   | JS     | Old Aurora client. No license, so do not copy.                                                                                                                                                          |
| [ceejbot/nanoleaves](https://github.com/ceejbot/nanoleaves)                                                       | ISC        | 27    | 2018-11   | JS     | Old CLI.                                                                                                                                                                                                |

## Recommended source

Write a small TypeScript driver from the protocol, with [MylesMor/nanoleafapi](https://github.com/MylesMor/nanoleafapi/blob/master/nanoleafapi/nanoleaf.py) (MIT) as the main reference. It is MIT, so short snippets can be ported. Read [aionanoleaf2](https://github.com/loebi-ch/aionanoleaf2) and the Home Assistant integration for edge cases (Essentials, event ids, timeouts), but do not copy them (GPL-3.0). The API is only a handful of HTTP calls, so no library is needed: `fetch` is enough.

## Protocol sketch

Base URL: `http://<host>:16021/api/v1/<token>`.

**Discovery.** mDNS service `_nanoleafapi._tcp` (newer firmware also `_nanoleafms._tcp`), or SSDP `ST: nanoleaf_aurora:light` / `nanoleaf:nl29` / `nanoleaf:nl42` / `nanoleaf:nl52` ([HA manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/nanoleaf/manifest.json)). The TXT record carries the device id (`id`) and model (`md`). Manual IP entry as a fallback.

**Pairing.** The user holds the controller's power button for 5 to 7 seconds until the lights flash. For the next 30 seconds, `POST /api/v1/new` returns `{"auth_token": "..."}`. Before that it returns 403 ([nanoleafapi `create_auth_token`](https://github.com/MylesMor/nanoleafapi/blob/master/nanoleafapi/nanoleaf.py), [HA config flow](https://github.com/home-assistant/core/blob/dev/homeassistant/components/nanoleaf/config_flow.py)). No account. The token is a secret for the app's secure store. `DELETE /api/v1/<token>` removes it.

**Commands.**

| What              | Call                                                                         |
| ----------------- | ---------------------------------------------------------------------------- |
| Power             | `PUT /state {"on":{"value":true}}`                                           |
| Brightness 0..100 | `PUT /state {"brightness":{"value":60,"duration":1}}`                        |
| Colour            | `PUT /state {"hue":{"value":0..360}}`, `{"sat":{"value":0..100}}`            |
| White temperature | `PUT /state {"ct":{"value":1200..6500}}`                                     |
| Pick a scene      | `GET /effects/effectsList`, then `PUT /effects {"select":"Northern Lights"}` |
| Find it           | `PUT /identify` (panels flash; not on Essentials)                            |

**State read-back.** `GET /api/v1/<token>` returns name, model, firmware, `state` (on, brightness, hue, sat, ct, colorMode), `effects` (select, effectsList) and `panelLayout`. Live updates: `GET /events?id=1,3` is a server-sent-events stream; id 1 is state, 2 layout, 3 effects, 4 touch ([aionanoleaf2 events.py](https://github.com/loebi-ch/aionanoleaf2/blob/main/aionanoleaf2/events.py)). So the app can show true state, unlike IR.

## Proposed model additions

```ts
// model.ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
export type LinkKind = /* ... */ | 'nanoleaf';

// Link
| { kind: 'nanoleaf'; host: string; deviceId: string; model: string; tokenRef: string }

export interface LightState {
  power: boolean;
  /** 0..100 */
  brightness: number;
  /** The colour mode the light is in now. */
  mode: 'effect' | 'hs' | 'ct';
  hue?: number;        // 0..360
  sat?: number;        // 0..100
  ct?: number;         // kelvin, 1200..6500
  /** The selected scene name; '*Solid*' or '*Dynamic*' when none. */
  effect?: string;
}

// Command
| { kind: 'light.set'; state: Partial<LightState> }
| { kind: 'light.effect'; name: string }
| { kind: 'light.identify' }

// Reported
| { kind: 'light'; state: LightState; effects: string[] }

// Capabilities
light?: { color: boolean; ct?: { min: number; max: number }; effects: boolean; identify: boolean };
```

`light.set` and `light.effect` are idempotent; `light.identify` is not. The driver implements `observe` with the SSE stream (ids 1 and 3) and falls back to polling `GET /` when the stream drops. A generic `light` kind lets Matter lights reuse the same screen later.

## Risks and open questions

- Plain HTTP on the LAN. The token travels unencrypted. Same risk as every Nanoleaf client; keep it on the home network only.
- Android needs `usesCleartextTraffic` (or a network security config) for `http://` to a LAN host; iOS needs the local network permission and `NSBonjourServices` with `_nanoleafapi._tcp`.
- The 30-second pairing window is short. The screen must start trying `POST /new` before the user finishes holding the button, and keep retrying.
- DHCP can change the IP. Re-find by `deviceId` over mDNS.
- Essentials: which firmware answers the OpenAPI is not documented. Use the Matter path for them.
- The official docs moved behind a forum login at times. Keep a copy of the endpoints in the driver tests.
- Sales in India are small; this is a nice-to-have, not a core device.
