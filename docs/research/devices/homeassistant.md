# Home Assistant (as a bridge to everything it controls)

Status: research only. No app code yet.

## What it is

Home Assistant (HA) is free, open-source home automation software that runs on a box in the home
(a Raspberry Pi, a mini PC, or HA's own Green and Yellow boxes) ([home-assistant/core](https://github.com/home-assistant/core)).
It already talks to thousands of devices through its integrations: lights, plugs, ACs, fans,
locks, curtains, sensors. For One Remote it is a **bridge**: one link that reaches every
"entity" a person has in HA, without One Remote learning each brand.

Who uses it in India: people who already self-host. It is not a retail product with an Indian
brand list. Typical setups here bridge Tuya-based plugs (Wipro, Syska, Havells), Xiaomi, Broadlink IR
hubs, ESPHome and Tasmota devices. Those brand mixes are our assumption, not from a source.

## Transports

| Transport                                       | Local? | Notes                                                                                                                                                                 |
| ----------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WebSocket API, `ws://<host>:8123/api/websocket` | Yes    | Live state, service calls, registries. The one we want. [websocket.md](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/api/websocket.md) |
| REST API, `http://<host>:8123/api/`             | Yes    | Same token. No push; would need polling. [rest.md](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/api/rest.md)                          |
| mDNS / zeroconf `_home-assistant._tcp.local.`   | Yes    | Discovery only. [zeroconf/const.py](https://github.com/home-assistant/core/blob/dev/homeassistant/components/zeroconf/const.py)                                       |
| Home Assistant Cloud (Nabu Casa) remote URL     | No     | Paid cloud relay. Not used. The app stays on the LAN.                                                                                                                 |

The privacy rule holds: everything is on the home network. HA itself may use clouds for some
integrations; that is the user's choice inside HA, not something One Remote adds.

## Candidate repos

GitHub's API was not reachable from this session, so stars were not fetched. Last commit is from a
shallow clone where noted.

| Repo                                                                                                        | License                                                                                                         | Stars       | Last commit                 | Language   | Covers                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [home-assistant/home-assistant-js-websocket](https://github.com/home-assistant/home-assistant-js-websocket) | Apache-2.0 ([LICENSE.md](https://github.com/home-assistant/home-assistant-js-websocket/blob/master/LICENSE.md)) | not fetched | 2026-12-17 (clone), v9.11.0 | TypeScript | Connect, auth, reconnect, `subscribe_entities`, `call_service`, config and services collections. Used by HA's own frontend.                                                                                                           |
| [home-assistant/core](https://github.com/home-assistant/core)                                               | Apache-2.0                                                                                                      | not fetched | active                      | Python     | The server: WebSocket commands, zeroconf advert, auth. Reference only.                                                                                                                                                                |
| [home-assistant/developers.home-assistant](https://github.com/home-assistant/developers.home-assistant)     | see repo                                                                                                        | not fetched | active                      | Markdown   | The API docs: [websocket.md](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/api/websocket.md), [auth_api.md](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/auth_api.md). |
| [home-assistant/android](https://github.com/home-assistant/android)                                         | Apache-2.0                                                                                                      | not fetched | active                      | Kotlin     | Companion app: zeroconf search during onboarding, the sign-in flow for a native app. Reference.                                                                                                                                       |
| [home-assistant/iOS](https://github.com/home-assistant/iOS)                                                 | Apache-2.0                                                                                                      | not fetched | active                      | Swift      | Same for iOS. Reference.                                                                                                                                                                                                              |

## Recommended source

**home-assistant-js-websocket.** It is HA's own client, TypeScript, Apache-2.0 (fine to depend on
from an MIT app; keep its NOTICE/licence text). It only needs a global `WebSocket`, which React Native
has. It handles auth, reconnect, and the compact `subscribe_entities` state stream
([lib/states.ts](https://github.com/home-assistant/home-assistant-js-websocket/blob/master/lib/states.ts),
[lib/messages.ts](https://github.com/home-assistant/home-assistant-js-websocket/blob/master/lib/messages.ts)).
Its built-in `getAuth()` redirect flow is browser-only, so the app would do the sign-in itself
and pass tokens in with `createLongLivedTokenAuth` or a custom `Auth`.

## Protocol sketch

**Discovery.** HA advertises `_home-assistant._tcp.local.` with TXT keys `location_name`, `uuid`,
`version`, `internal_url`, `external_url`, `base_url`
([zeroconf/**init**.py](https://github.com/home-assistant/core/blob/dev/homeassistant/components/zeroconf/__init__.py)).
`uuid` is the stable id for "already added". Fallback: the user types `homeassistant.local:8123` or an IP.

**Pairing / auth.** Two ways ([auth_api.md](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/auth_api.md)):

1. Sign in on HA's own page (OAuth2 with IndieAuth): open `/auth/authorize?client_id=…&redirect_uri=…`
   in an in-app browser, get a code, swap it at `/auth/token` for an access token (30 min) and a
   refresh token. The `client_id` is a web URL; for a native `redirect_uri` HA fetches that page to find
   a `<link rel='redirect_uri'>` tag. So **HA (not the phone) must reach that web page once**.
2. Long-lived access token: the user makes one in HA (Profile › Security) and pastes it. Fully local.
   Lasts 10 years.

Over plain `http://` on the LAN the token travels unencrypted. HA can serve HTTPS; most home installs don't.

**Session.** Server sends `auth_required`; client sends `{type:'auth', access_token}`; server
answers `auth_ok` or `auth_invalid`. Then numbered commands ([websocket.md](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/api/websocket.md)).

**Key commands.**

- `get_states`, `subscribe_entities` (compact live state of every entity) or `subscribe_events` with `state_changed`.
- `call_service` `{domain, service, service_data, target:{entity_id}}`, for example `light.turn_on`
  with `brightness_pct`, `switch.toggle`, `climate.set_temperature`, `scene.turn_on`, `script.turn_on`, `lock.unlock`.
- `config/area_registry/list`, `config/entity_registry/list_for_display`, `config/device_registry/list` to group by room.
- `get_services` to know what each domain accepts; `ping` for keep-alive.

**State read-back.** Yes, real and live: every entity's `state` and `attributes` stream over
`subscribe_entities`. Note that HA's state for IR-only devices it controls is still a guess.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'homeassistant';
export type LinkKind = /* … */ | 'homeassistant';

// One HA server. The token lives in secure storage; the link keeps a ref, like webOS's clientKeyRef.
| { kind: 'homeassistant'; uuid: string; url: string; tokenRef: string; auth: 'oauth' | 'longLived';
    /** The entities the user chose to show. Missing means all in `areas`. */
    entityIds?: string[]; areas?: string[] }

export type HaDomain = 'light' | 'switch' | 'fan' | 'climate' | 'cover' | 'lock' | 'scene' | 'script'
  | 'media_player' | 'sensor' | 'binary_sensor';

export interface HaEntity {
  id: string;            // 'light.hall'
  name: string;
  areaId?: string;
  state: string;         // 'on' | 'off' | 'unavailable' | '29.4' …
  attrs?: { brightness?: number; unit?: string; temperature?: number; current_position?: number };
}
export interface HaState { connected: boolean; entities: HaEntity[] }

// Command:
| { kind: 'ha.call'; domain: string; service: string; entityId: string; data?: Record<string, unknown> }
// Reported:
| { kind: 'homeassistant'; state: HaState }
```

A `HomeAssistantDriver` would implement `LinkDriver` with `observe()` (it has live state) and
`forget()` (revoke the refresh token at `/auth/token` with `action=revoke`). `isIdempotent` should treat
`turn_on`, `turn_off`, `set_*` and `scene.turn_on` as safe and `toggle` as not.

The bigger design choice: is HA **one device** (a "hub" screen listing its entities) or does each HA
entity become its own One Remote device (a light card, a plug card)? The mock draws one hub device
per room-filtered view, plus scenes, which fits the current `Device` with one link.

## Risks and open questions

- Plain HTTP on the LAN: the token is sent in the clear. Show it in "How it's connected"; prefer HTTPS when the TXT `internal_url` is https.
- The sign-in path needs HA to fetch our `client_id` page once (internet on the HA box). The long-lived token path does not. Which do we lead with?
- Locks, garage doors and alarms: ask before acting, or leave them out of v1.
- HA has thousands of entity types. v1 should draw only on/off, brightness, climate setpoint, cover open/close, scenes and read-only sensors.
- `subscribe_entities` on a big install is a lot of data on a phone; filter by area or chosen entities.
- Users with only Nabu Casa remote access and no LAN route are out of scope (cloud).
- Stars and exact last-commit dates for the repos were not fetched (GitHub API blocked here).
