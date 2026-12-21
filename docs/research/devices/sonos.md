# Sonos speakers

Status: research only. No app code yet.

## What it is

Sonos makes Wi-Fi speakers and soundbars (Era, One, Move, Roam, Five, Beam, Arc, Ray, Sub).
Every player runs the same firmware and is controlled on the home network.
Sonos is a premium brand in India, sold through its own resellers and large stores; it is not a
mass-market brand there, so it is a small but vocal group of users. No other brand matters here:
the protocol below is Sonos only. (Some IKEA Symfonisk speakers are Sonos inside and work the same
way, per [SoCo's docs](https://github.com/SoCo/SoCo).)

## Transports

| Transport                                            | Local? | Notes                                                                                                                                                                                              |
| ---------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UPnP SOAP over HTTP, port 1400                       | Yes    | The classic local API. No account, no pairing. Used by SoCo and Home Assistant. [services.py](https://github.com/SoCo/SoCo/blob/master/soco/services.py)                                           |
| UPnP events (GENA SUBSCRIBE), port 1400              | Yes    | The player pushes state changes to a callback URL on the phone. [soco/events.py](https://github.com/SoCo/SoCo/blob/master/soco/events.py)                                                          |
| SSDP discovery                                       | Yes    | M-SEARCH to 239.255.255.250:1900, ST `urn:schemas-upnp-org:device:ZonePlayer:1`. [discovery.py](https://github.com/SoCo/SoCo/blob/master/soco/discovery.py)                                        |
| mDNS `_sonos._tcp`                                   | Yes    | Home Assistant listens for it. [manifest.json](https://github.com/home-assistant/core/blob/dev/homeassistant/components/sonos/manifest.json)                                                       |
| Local WebSocket API, `wss://<ip>:1443/websocket/api` | Yes    | Newer JSON API (groups, audio clips). Needs an `X-Sonos-Api-Key` header and a self-signed cert. [websocket.py](https://github.com/jjlawren/sonos-websocket/blob/main/sonos_websocket/websocket.py) |
| Sonos Control API (cloud)                            | No     | Needs a Sonos account and OAuth. Not used. [jjlawren/sonos_cloud](https://github.com/jjlawren/sonos_cloud)                                                                                         |

Home Assistant marks Sonos `local_push` and depends on `ssdp` and `zeroconf`, with `soco` and
`sonos-websocket` as its libraries ([manifest.json](https://github.com/home-assistant/core/blob/dev/homeassistant/components/sonos/manifest.json)).
So the whole job can stay on the home network. **No cloud is needed.**

## Candidate repos

Checked 2026-12-21 (GitHub repository search).

| Repo                                                                        | License     | Stars | Last push  | Language   | Covers                                                                                                                                         |
| --------------------------------------------------------------------------- | ----------- | ----- | ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| [SoCo/SoCo](https://github.com/SoCo/SoCo)                                   | MIT         | 1621  | 2026-12-20 | Python     | Discovery, every UPnP service, events, groups, alarms, EQ. Library behind Home Assistant.                                                      |
| [svrooij/node-sonos-ts](https://github.com/svrooij/node-sonos-ts)           | MIT         | 110   | 2026-11-18 | TypeScript | Generated typed clients for every service, groups, events, discovery. ([README](https://github.com/svrooij/node-sonos-ts/blob/main/README.md)) |
| [svrooij/sonos-api-docs](https://github.com/svrooij/sonos-api-docs)         | MIT         | 61    | 2026-07-05 | TypeScript | Machine-readable docs of every action, source of the TS generator.                                                                             |
| [bencevans/node-sonos](https://github.com/bencevans/node-sonos)             | MIT         | 720   | 2026-12-05 | JavaScript | Older Node client: play, pause, volume, queue, discovery.                                                                                      |
| [jishi/node-sonos-http-api](https://github.com/jishi/node-sonos-http-api)   | MIT         | 1963  | 2025-03-22 | JavaScript | HTTP bridge on a server; useful as a reference only.                                                                                           |
| [jishi/node-sonos-discovery](https://github.com/jishi/node-sonos-discovery) | MIT         | 152   | 2026-10-21 | JavaScript | Discovery and topology for the above.                                                                                                          |
| [jjlawren/sonos-websocket](https://github.com/jjlawren/sonos-websocket)     | none listed | 8     | 2026-10-16 | Python     | Local WebSocket API (audio clips, groups). No license: read only.                                                                              |
| [sonos-web/sonos-web](https://github.com/sonos-web/sonos-web)               | GPL-3.0     | 278   | 2023-03-02 | Vue        | GPL: reference only, never copy.                                                                                                               |

## Recommended source

**svrooij/node-sonos-ts** (MIT, TypeScript), with **SoCo** (MIT) as the behaviour reference.
node-sonos-ts is already TypeScript, has typed requests for every action, and is maintained. It
depends on Node's `http`, `dgram` and an XML parser, so we port the few SOAP envelopes we need
rather than import it into React Native. SoCo is the most used library (Home Assistant), so when
the two disagree, SoCo wins. Both are MIT, so code can be ported with attribution.

## Protocol sketch

**Discovery.** SSDP M-SEARCH with ST `urn:schemas-upnp-org:device:ZonePlayer:1`; each reply gives
`LOCATION: http://<ip>:1400/xml/device_description.xml` ([discovery.py](https://github.com/SoCo/SoCo/blob/master/soco/discovery.py)).
Then `ZoneGroupTopology.GetZoneGroupState` on any one player lists every room, its players and which
player coordinates each group ([services.py ZoneGroupTopology](https://github.com/SoCo/SoCo/blob/master/soco/services.py)).
If SSDP is blocked, mDNS `_sonos._tcp` or a typed IP works.

**Pairing.** None. Any device on the LAN can send UPnP commands. Nothing to store but the player's
UUID (`RINCON_...`) and last IP.

**Commands** (SOAP POST to `http://<ip>:1400/MediaRenderer/<Service>/Control`):

- Transport, sent to the **group coordinator**: `AVTransport.Play`, `Pause`, `Next`, `Previous`.
- Volume and mute per player: `RenderingControl.SetVolume` (0 to 100), `SetRelativeVolume`, `SetMute`.
  Whole group: `GroupRenderingControl.SetGroupVolume`.
- Soundbars: `RenderingControl.SetEQ` with `NightMode` and `DialogLevel` (speech enhancement);
  `SwitchToTV` sets the source to the TV input ([sonos-device.ts](https://github.com/svrooij/node-sonos-ts/blob/main/src/sonos-device.ts)).

**State read-back.** Yes, real state. Poll `AVTransport.GetTransportInfo` (PLAYING, PAUSED_PLAYBACK,
STOPPED, TRANSITIONING), `GetPositionInfo` (title, artist, art URL in DIDL-Lite) and
`RenderingControl.GetVolume` / `GetMute`; or subscribe to `/MediaRenderer/AVTransport/Event` and
`/MediaRenderer/RenderingControl/Event` and get pushes ([events.py](https://github.com/SoCo/SoCo/blob/master/soco/events.py)).
Events need an HTTP listener on the phone; polling every 2 to 3 s while the screen is open is the
simple first step.

**Power.** Sonos players have no off. The remote shows play, pause and volume, not a power key.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'speaker';
export type LinkKind = /* ... */ | 'sonos';

// A Sonos player on the home network. `uuid` is the RINCON_ id, stable across IP changes.
| { kind: 'sonos'; uuid: string; host: string; householdId?: string }

export type SpeakerPlayback = 'playing' | 'paused' | 'stopped' | 'transitioning';

export interface SpeakerState {
  playback: SpeakerPlayback;
  volume: number; // 0..100, this player
  muted: boolean;
  track?: { title: string; artist?: string; album?: string; artUrl?: string };
  /** What it plays: the queue or a stream, the TV input (soundbars), or line-in. */
  source?: 'music' | 'tv' | 'lineIn';
  nightMode?: boolean;   // soundbars only
  speech?: boolean;      // DialogLevel, soundbars only
  /** Other rooms in the same group; commands go to the coordinator. */
  groupWith?: string[];
}

export type Command =
  /* ... */
  | { kind: 'speaker.transport'; action: 'play' | 'pause' | 'next' | 'previous' }
  | { kind: 'speaker.volume'; volume: number }
  | { kind: 'speaker.mute'; muted: boolean }
  | { kind: 'speaker.eq'; nightMode?: boolean; speech?: boolean };

export type Reported = /* ... */ | { kind: 'speaker'; state: SpeakerState };
```

`speaker.volume`, `speaker.mute` and `speaker.eq` are absolute, so `isIdempotent` can return true for
them; `next` / `previous` are not. A `sonos` LinkDriver implements `send` (SOAP), `capabilities`
(night mode and speech only when the player is a soundbar, read from `GetZoneGroupState` /
device description) and `observe` (polling first, events later).

## Risks and open questions

- React Native needs UDP multicast for SSDP (a native module such as `react-native-udp`) and the
  iOS multicast entitlement. mDNS may be the easier path on iOS.
- The newer WebSocket API needs an API key the public libraries copy from Sonos's own app; we do not
  depend on it. UPnP on port 1400 is enough for everything drawn.
- Sonos has changed its software before (S1 vs S2, the 2024 app). Port 1400 UPnP is still what
  Home Assistant uses today ([manifest.json](https://github.com/home-assistant/core/blob/dev/homeassistant/components/sonos/manifest.json)), but it is not a public, promised API.
- Starting music (picking a playlist from Spotify etc.) goes through music-service accounts. Out of
  scope: the remote controls what is already playing or queued, as the mock shows.
- Grouping rooms is possible (`JoinGroup`, [sonos-device.ts](https://github.com/svrooij/node-sonos-ts/blob/main/src/sonos-device.ts)) but not drawn yet.
