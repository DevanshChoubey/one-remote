# Jellyfin / Plex player control

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

Jellyfin and Plex are home media servers. A server holds your films and shows; a player app
(on a TV, an Android TV box, a Fire TV stick, a phone or a browser) plays them. "Control" here means
the thing One Remote would do: pick a player that is open right now and send it play, pause, seek,
volume, next, and arrow keys, the way a TV remote does.

In India the players that matter are the apps on Android TV / Google TV (Sony, TCL, Xiaomi,
OnePlus, Airtel Xstream box), Fire TV sticks, LG webOS and Samsung Tizen TVs. The server is usually
a PC, a NAS (Synology, a Raspberry Pi) or an old laptop on the home Wi-Fi.

There are two ecosystems with very different privacy stories:

- **Jellyfin** is fully local. The server is the remote-control hub. Any client that signs in to
  the server can list the open players ("sessions") and send them commands
  ([SessionController.cs](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/SessionController.cs)).
  No account outside your home.
- **Plex** needs a plex.tv account token for almost everything. Players and servers take an
  `X-Plex-Token` on every call ([python-plexapi client.py](https://github.com/pushingkarmaorg/python-plexapi/blob/master/plexapi/client.py)),
  and that token comes from signing in at plex.tv (Home Assistant needs `plexauth` for it,
  [manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/plex/manifest.json)).
  The commands then go over the LAN, but sign-in is cloud. **So Plex is not offered**, by the app's
  "no cloud" rule. See open questions for the "allowed without auth" network setting.

## Transports

| Transport                                            | Local?                      | Notes                                                                                                                                                                                           |
| ---------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jellyfin HTTP REST, port 8096 (8920 HTTPS)           | Yes                         | Sessions, playstate and general commands. [SessionController.cs](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/SessionController.cs)                                |
| Jellyfin WebSocket `/socket`                         | Yes                         | Push of all sessions after `SessionsStart`. [SessionInfoWebSocketListener.cs](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/WebSocketListeners/SessionInfoWebSocketListener.cs) |
| Jellyfin UDP discovery, port 7359                    | Yes                         | Broadcast `who is JellyfinServer?`; reply is JSON with address, id, name. [AutoDiscoveryHost.cs](https://github.com/jellyfin/jellyfin/blob/master/src/Jellyfin.Networking/AutoDiscoveryHost.cs) |
| Plex Companion (player port 32500, `/player/...`)    | LAN, but token from plex.tv | [client.py](https://github.com/pushingkarmaorg/python-plexapi/blob/master/plexapi/client.py), [Remote-control API](https://github.com/plexinc/plex-media-player/wiki/Remote-control-API)        |
| Plex GDM discovery, UDP 32414 / 32412 to 239.0.0.250 | Yes                         | `M-SEARCH * HTTP/1.0`. [gdm.py](https://github.com/pushingkarmaorg/python-plexapi/blob/master/plexapi/gdm.py)                                                                                   |
| plex.tv sign-in / PIN link                           | No                          | Cloud. Not used.                                                                                                                                                                                |

## Candidate repos

GitHub's repository API was not reachable from this session (and search was rate-limited), so star
counts are not given. Licences were read from each repo's LICENSE file.

| Repo                                                                                                                | License      | Stars            | Last commit                  | Language   | Covers                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------- | ---------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [jellyfin/jellyfin](https://github.com/jellyfin/jellyfin)                                                           | GPL-2.0      | n/a (very large) | active (master)              | C#         | The server: the API itself, discovery, Quick Connect. Reference only.                                                                                   |
| [jellyfin/jellyfin-sdk-typescript](https://github.com/jellyfin/jellyfin-sdk-typescript)                             | MPL-2.0      | n/a              | active                       | TypeScript | Generated typed client for the whole API, incl. `SessionApi`, `QuickConnectApi`.                                                                        |
| [jellyfin/jellyfin-apiclient-javascript](https://github.com/jellyfin/jellyfin-apiclient-javascript)                 | MIT          | n/a              | legacy (replaced by the SDK) | JavaScript | Old web client, sessions + websocket. Copyable, but unmaintained.                                                                                       |
| [jellyfin/jellyfin-apiclient-python](https://github.com/jellyfin/jellyfin-apiclient-python)                         | GPL-3.0      | n/a              | active                       | Python     | What Home Assistant uses ([manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/jellyfin/manifest.json)). Reference only. |
| [home-assistant/core `jellyfin`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/jellyfin) | Apache-2.0   | (HA core)        | active                       | Python     | A media player per session; play/pause/seek/volume. `iot_class: local_polling`.                                                                         |
| [pushingkarmaorg/python-plexapi](https://github.com/pushingkarmaorg/python-plexapi)                                 | BSD-3-Clause | n/a              | active                       | Python     | Plex client commands, GDM discovery, timeline. Token needed.                                                                                            |
| [jellyfin/jellyfin-web](https://github.com/jellyfin/jellyfin-web)                                                   | GPL-2.0      | n/a              | active                       | TS/JS      | The web player; its "Play on" remote is the UX reference. Reference only.                                                                               |

## Recommended source

**Use [jellyfin-sdk-typescript](https://github.com/jellyfin/jellyfin-sdk-typescript) as a
dependency, or write the ~10 HTTP calls by hand.** It is maintained by the Jellyfin team and is
TypeScript like the app. MPL-2.0 is file-level copyleft: using it unmodified as an npm package is
fine in an MIT app; do not copy its files into `src/`. The calls are few and documented by the
server source, so a small hand-written client (fetch + one WebSocket) is the simplest path and
keeps the bundle small. Use jellyfin-apiclient-javascript (MIT) only as a reading aid.

## Protocol sketch (Jellyfin)

1. **Discovery.** Send UDP broadcast `who is JellyfinServer?` to port 7359. Each server replies with
   JSON `{ Address, Id, Name }` ([AutoDiscoveryHost.cs](https://github.com/jellyfin/jellyfin/blob/master/src/Jellyfin.Networking/AutoDiscoveryHost.cs)).
   Fallback: type `http://<ip>:8096`.
2. **Sign-in (pairing).** Every call carries
   `Authorization: MediaBrowser Client="One Remote", Device="<phone>", DeviceId="<uuid>", Version="<v>", Token="<token>"`
   ([AuthorizationContext.cs](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Server.Implementations/Security/AuthorizationContext.cs)).
   Get the token one of two ways ([QuickConnectController.cs](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/QuickConnectController.cs), [UserController.cs](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/UserController.cs)):
   - Quick Connect (preferred, no password typed): `GET /QuickConnect/Enabled`,
     `POST /QuickConnect/Initiate` gives a 6-digit `Code` and a `Secret`. The user approves the code
     in a signed-in Jellyfin app (Settings, Quick Connect). Poll `GET /QuickConnect/Connect?secret=`
     until `Authenticated`, then `POST /Users/AuthenticateWithQuickConnect { Secret }` returns `AccessToken`.
   - User name + password: `POST /Users/AuthenticateByName`.
3. **Pick a player.** `GET /Sessions?controllableByUserId=<user>` lists open players. Keep those with
   `SupportsRemoteControl`. Store the session's `DeviceId` + `Client`, not the session id: the id
   changes every time the app is opened.
4. **Commands** ([SessionController.cs](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/SessionController.cs)):
   - `POST /Sessions/{id}/Playing/{cmd}`: `PlayPause`, `Pause`, `Unpause`, `Stop`, `NextTrack`,
     `PreviousTrack`, `Seek?seekPositionTicks=`, `Rewind`, `FastForward`
     ([PlaystateCommand.cs](https://github.com/jellyfin/jellyfin/blob/master/MediaBrowser.Model/Session/PlaystateCommand.cs)).
   - `POST /Sessions/{id}/Command/{cmd}`: `MoveUp/Down/Left/Right`, `Select`, `Back`, `GoHome`,
     `VolumeUp`, `VolumeDown`, `ToggleMute`; and `POST /Sessions/{id}/Command` with JSON for
     `SetVolume`, `SetAudioStreamIndex`, `SetSubtitleStreamIndex`, `SendString`
     ([GeneralCommandType.cs](https://github.com/jellyfin/jellyfin/blob/master/MediaBrowser.Model/Session/GeneralCommandType.cs)).
     Each session lists the ones it takes in `SupportedCommands`.
5. **State read-back.** Open `ws://host:8096/socket?api_key=<token>` and send
   `{"MessageType":"SessionsStart","Data":"0,1500"}`; the server pushes `Sessions` with
   `NowPlayingItem` (name, series, runtime), `PlayState` (`PositionTicks`, `IsPaused`,
   `VolumeLevel`, `IsMuted`, audio/subtitle index). Or poll `GET /Sessions` every 1-2 s.

No power: a player only exists while its app is open. The TV itself stays a `tv` device.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'media';
export type LinkKind = /* ... */ | 'jellyfin';

// Link: the server and the player we follow. tokenRef points at SecureStore, like webOS clientKeyRef.
| { kind: 'jellyfin'; host: string; serverId: string; userId: string; tokenRef: string;
    deviceId: string; client: string }

export type MediaKey =
  'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'home' |
  'playPause' | 'stop' | 'next' | 'previous' | 'rewind' | 'fastForward' |
  'volumeUp' | 'volumeDown' | 'mute';

export type Command =
  /* ... */
  | { kind: 'media.key'; key: MediaKey }
  | { kind: 'media.seek'; positionMs: number }
  | { kind: 'media.volume'; level: number }          // 0..100
  | { kind: 'media.stream'; audio?: number; subtitle?: number }; // -1 = subtitles off

export interface MediaState {
  /** false: the player's app is closed (no session). */
  open: boolean;
  title?: string;
  subtitle?: string;       // "S1 · E4" or the year
  durationMs?: number;
  positionMs?: number;
  paused?: boolean;
  volume?: number;
  muted?: boolean;
  audio?: { index: number; label: string }[];
  subtitles?: { index: number; label: string }[];
  audioIndex?: number;
  subtitleIndex?: number;  // -1 = off
}
export type Reported = /* ... */ | { kind: 'media'; state: MediaState };
```

`isIdempotent`: `media.seek`, `media.volume`, `media.stream` yes; `media.key` no. Capabilities: map
the session's `SupportedCommands` to flags (volume, streams, navigation). The driver implements
`observe` over the WebSocket.

## Risks and open questions

- **Plex.** Sign-in is through plex.tv. Plex Server has "List of IP addresses and networks that are
  allowed without auth"; with it a phone may call the server without a token, but players still
  check tokens on Companion calls. Not tested. Newer Plex apps have also dropped "advertise as
  player" on some platforms. Plex stays out until a fully local path is proven.
- Self-signed HTTPS (8920) needs pinning like the TV links; most homes use plain HTTP on 8096.
- Quick Connect can be turned off by the server admin. Then the password form is the fallback.
- Session ids change on every app start; match by `DeviceId` + `Client`.
- Some clients (Jellyfin for Kodi, some TV apps) report a subset of `SupportedCommands` or no volume.
  The UI must hide what the session doesn't list.
- iOS Local Network permission is needed for the UDP broadcast, as for TV discovery.
