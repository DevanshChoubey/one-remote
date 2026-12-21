# Google Cast speakers and Nest audio (media control)

Slug: `castaudio`. Status: research only, no app code yet.

## What it is

Speakers that take Google Cast: Google Nest Mini, Nest Audio, Google Home, Nest Hub (as a speaker), and third-party "Chromecast built-in" speakers and soundbars (JBL, Sony, LG, Marshall, Bose via some models). In India the common ones are Nest Mini and Nest Audio, sold through Flipkart and Google Store, plus JBL and Sony soundbars with Chromecast built-in.

A Cast speaker has no "remote" of its own. Music starts from a phone app (Spotify, YouTube Music, JioSaavn) that casts to it. What another app on the LAN can do is the same as the Android "media output" notification: see what is playing, play, pause, skip, seek, change volume, mute and stop casting. It cannot be switched off and cannot start a song by name without a receiver app (see Risks).

## Transports

- **Cast v2 over the LAN (local, no account).** TLS socket to TCP 8009, protobuf `CastMessage` frames with JSON payloads. This is what every open-source sender uses ([pychromecast socket_client.py](https://github.com/home-assistant-libs/pychromecast/blob/master/pychromecast/socket_client.py), [node-castv2](https://github.com/thibauts/node-castv2)).
- **Discovery: mDNS** `_googlecast._tcp.local`. TXT keys include `fn` (friendly name), `md` (model), `id` (UUID), `rs` (status text) ([pychromecast discovery.py](https://github.com/home-assistant-libs/pychromecast/blob/master/pychromecast/discovery.py)).
- **Speaker groups** are separate mDNS entries with a port other than 8009 ([pychromecast socket_client.py](https://github.com/home-assistant-libs/pychromecast/blob/master/pychromecast/socket_client.py) notes "Cast Groups" use another port; [multizone.py](https://github.com/home-assistant-libs/pychromecast/blob/master/pychromecast/controllers/multizone.py)).
- **Google's Cast SDK** (via [react-native-google-cast](https://github.com/react-native-google-cast/react-native-google-cast)) is also local once a session exists, but it needs Google Play Services on Android, a registered receiver app id, and it is built for starting media, not for controlling someone else's session.
- Voice ("Hey Google") and the Google Home app go through Google's cloud. Not used.

No IR. No Bluetooth control (some speakers take Bluetooth audio, but there is no control profile beyond AVRCP from the paired phone).

## Candidate repos

Stars and last push from the GitHub search API on 2026-12-21.

| Repo                                                                                                                      | License      | Stars | Last push | Language     | Covers                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------- | ------------ | ----- | --------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| [home-assistant-libs/pychromecast](https://github.com/home-assistant-libs/pychromecast)                                   | MIT          | 2718  | 2026-12   | Python       | Discovery, connection, heartbeat, receiver (volume, launch, stop), media, multizone groups. The reference. |
| [thibauts/node-castv2](https://github.com/thibauts/node-castv2)                                                           | MIT          | 791   | 2022-07   | JavaScript   | Framing, protobuf, TLS client and channels. Small, readable.                                               |
| [thibauts/node-castv2-client](https://github.com/thibauts/node-castv2-client)                                             | MIT          | 656   | 2021-04   | JavaScript   | Receiver and media controllers on top of node-castv2.                                                      |
| [vishen/go-chromecast](https://github.com/vishen/go-chromecast)                                                           | Apache-2.0   | 986   | 2026-11   | Go           | CLI: status, play, pause, seek, volume, next/prev.                                                         |
| [azasypkin/rust-cast](https://github.com/azasypkin/rust-cast)                                                             | MIT          | 162   | 2025-12   | Rust         | Same channel set, clean types.                                                                             |
| [skorokithakis/catt](https://github.com/skorokithakis/catt)                                                               | BSD-2-Clause | 3735  | 2026-09   | Python       | CLI on pychromecast; good list of what works in practice.                                                  |
| [react-native-google-cast/react-native-google-cast](https://github.com/react-native-google-cast/react-native-google-cast) | MIT          | 710   | 2026-09   | Java/ObjC/TS | Wraps Google's sender SDK. Has an Expo plugin.                                                             |
| [abdelaziz-mahdy/dart_cast](https://github.com/abdelaziz-mahdy/dart_cast)                                                 | MIT          | 9     | 2026-11   | Dart         | Recent small port, useful to cross-check.                                                                  |

## Recommendation

Write a small Cast v2 client in TypeScript, modelled on **pychromecast** (most maintained, MIT, used by Home Assistant) for behaviour and on **node-castv2** (MIT) for framing. Both are MIT, so code can be ported with notice. Do not use react-native-google-cast for this: it needs Play Services and a receiver app id, and it controls only sessions it started.

The socket needs TLS on React Native. Expo has no `tls` module; [react-native-tcp-socket](https://github.com/Rapsssito/react-native-tcp-socket) has TLS client support. The speaker's certificate is self-signed, so pin it on first connect (store the SHA-256, like the Samsung and Android TV links).

## Protocol sketch

All from [pychromecast](https://github.com/home-assistant-libs/pychromecast) controllers.

1. **Discover.** mDNS browse `_googlecast._tcp`. Read `fn`, `md`, `id`, host, port.
2. **Connect.** TLS to `host:8009`. Each frame is a 4-byte big-endian length plus a protobuf `CastMessage` (source id, destination id, namespace, JSON payload).
3. **No pairing.** Send `CONNECT` on `urn:x-cast:com.google.cast.tp.connection` to `receiver-0`. Answer `PING` with `PONG` on `urn:x-cast:com.google.cast.tp.heartbeat` (every ~5 s). The device-auth challenge is optional for a sender.
4. **Receiver status.** `GET_STATUS` on `urn:x-cast:com.google.cast.receiver` returns `volume {level 0..1, muted, stepInterval}` and `applications[]` (app name, `transportId`, `statusText`).
5. **Volume.** `SET_VOLUME {volume:{level}}` or `{volume:{muted}}` on the receiver namespace.
6. **Stop casting.** `STOP {sessionId}` on the receiver namespace.
7. **Media.** `CONNECT` to the app's `transportId`, then on `urn:x-cast:com.google.cast.media`: `GET_STATUS`, `PLAY`, `PAUSE`, `SEEK {currentTime}`, `QUEUE_NEXT`, `QUEUE_PREV`, `STOP` ([media.py](https://github.com/home-assistant-libs/pychromecast/blob/master/pychromecast/controllers/media.py)).
8. **State read-back.** `MEDIA_STATUS` is pushed on every change: `playerState` (PLAYING, PAUSED, BUFFERING, IDLE), `currentTime`, `media.duration`, `media.metadata` (title, artist, album, images), `supportedMediaCommands` bitmask (pause, seek, queue next/prev). Draw only the keys the bitmask allows.
9. **Groups.** `urn:x-cast:com.google.cast.multizone` gives `MULTIZONE_STATUS` with group members ([multizone.py](https://github.com/home-assistant-libs/pychromecast/blob/master/pychromecast/controllers/multizone.py)).

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'castaudio';
export type LinkKind = /* ... */ | 'cast';

// Link: the speaker on the LAN. `uuid` is the mDNS `id`, so a new address is found again by id.
| { kind: 'cast'; uuid: string; host: string; port: number; certSha256: string };

export type CastPlayer = 'playing' | 'paused' | 'buffering' | 'idle';

export interface CastAudioState {
  volume: number;          // 0..1
  muted: boolean;
  app?: string;            // e.g. 'Spotify'; missing: nothing is casting
  player?: CastPlayer;
  title?: string;
  artist?: string;
  positionSec?: number;
  durationSec?: number;    // missing for live streams
  canPause?: boolean;      // from supportedMediaCommands
  canSeek?: boolean;
  canSkip?: boolean;       // QUEUE_NEXT / QUEUE_PREV
}

export type Command =
  /* ... */
  | { kind: 'cast.volume'; level: number }
  | { kind: 'cast.mute'; muted: boolean }
  | { kind: 'cast.media'; action: 'play' | 'pause' | 'next' | 'prev' | 'stop' }
  | { kind: 'cast.seek'; positionSec: number }
  | { kind: 'cast.stopApp' };

export type Reported = /* ... */ | { kind: 'castaudio'; state: CastAudioState };
```

`cast.volume`, `cast.mute` and `cast.seek` are idempotent; `next`/`prev` are not. The driver implements `observe()` from `RECEIVER_STATUS` and `MEDIA_STATUS`, which fits the existing `LinkDriver` contract in `src/core/driver.ts`. `available()` is always true (Wi-Fi only).

## Risks and open questions

- **TLS in Expo.** Needs a native module (react-native-tcp-socket) and a dev build. Check self-signed TLS works on both platforms.
- **iOS local network.** Needs `NSLocalNetworkUsageDescription` and `_googlecast._tcp` in `NSBonjourServices`, as for the TVs.
- **Starting music.** Loading a URL needs the Default Media Receiver (`CC1AD845`) and a playable URL; Spotify and YouTube Music cannot be started this way. So the design offers control of what is already playing, not a music picker.
- **No power.** Cast speakers have no off command. The screen has no power key.
- **Groups.** A group has its own volume and media session; members' volumes are separate. Drawn as a later step.
- **Firmware changes.** Google has changed Cast auth before (device auth for senders is still optional, per pychromecast). Watch pychromecast issues.
