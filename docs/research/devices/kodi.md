# Kodi media centre

## What it is

Kodi is a free, open-source media centre app ([xbmc/xbmc](https://github.com/xbmc/xbmc), GPL-2.0). People in India run it on Android TV boxes and Fire TV sticks, on a Raspberry Pi (LibreELEC, OSMC) or on a PC by the TV. There is no "Kodi brand" box to pick: what matters is the Kodi version (19 Matrix, 20 Nexus, 21 Omega, 22) and that it is running.

## Transports

- **JSON-RPC over HTTP**, `POST http://<host>:8080/jsonrpc`. Off by default; turned on with _Settings › Services › Control › Allow remote control via HTTP_ (`services.webserver`, default `false`, port `8080`) ([settings.xml](https://github.com/xbmc/xbmc/blob/master/system/settings/settings.xml)).
- HTTP Basic auth is on by default (`services.webserverauthentication` = `true`, user `kodi`), and Kodi will not start the web server with auth on and an empty password ([NetworkServices.cpp](https://github.com/xbmc/xbmc/blob/master/xbmc/network/NetworkServices.cpp)). So the user always types a password once.
- **JSON-RPC over raw TCP / WebSocket on port 9090** (`m_jsonTcpPort = 9090`, [AdvancedSettings.cpp](https://github.com/xbmc/xbmc/blob/master/xbmc/settings/AdvancedSettings.cpp)). It carries push notifications (`Player.OnPlay`, `Player.OnPause`, `Application.OnVolumeChanged`...). It listens only on localhost unless _Allow remote control from applications on other systems_ (`services.esallinterfaces`, default `false`) is on. It has **no auth**. Home Assistant uses HTTP for commands and 9090 for push ([pykodi `get_kodi_connection`](https://github.com/xbmc/PyKodi/blob/master/pykodi/kodi.py)).
- No IR, no Bluetooth, no cloud. Fully local, so it fits the privacy rule.

## Candidate repos

| Repo                                                                                                      | License                   | Stars | Last push | Lang   | Covers                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------- | ------------------------- | ----- | --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [xbmc/xbmc](https://github.com/xbmc/xbmc)                                                                 | GPL-2.0                   | 21.7k | 2026-12   | C++    | The server: [methods.json](https://github.com/xbmc/xbmc/blob/master/xbmc/interfaces/json-rpc/schema/methods.json) is the API (v14.2.0). Reference only.                              |
| [xbmc/Kore](https://github.com/xbmc/Kore)                                                                 | Apache-2.0                | 735   | 2025-11   | Java   | Official Android remote: HTTP + TCP 9090, discovery, now playing, volume, keyboard. Best UX reference.                                                                               |
| [xbmc/Official-Kodi-Remote-iOS](https://github.com/xbmc/Official-Kodi-Remote-iOS)                         | NOASSERTION (GPL in repo) | 264   | 2026-12   | Obj-C  | Official iOS remote. Reference only.                                                                                                                                                 |
| [xbmc/PyKodi](https://github.com/xbmc/PyKodi)                                                             | MIT                       | 8     | 2026-12   | Python | Client used by Home Assistant: HTTP + WS, 401 handling, player/volume read-back. Copyable.                                                                                           |
| [home-assistant/core kodi](https://github.com/home-assistant/core/tree/dev/homeassistant/components/kodi) | Apache-2.0                | 93k   | 2026-12   | Python | Zeroconf `_xbmc-jsonrpc-h._tcp` discovery, config flow with password step ([manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/kodi/manifest.json)). |
| [UhhhWaitWhat/kodi-ws](https://github.com/UhhhWaitWhat/kodi-ws)                                           | BSD-3-Clause              | 37    | 2016-11   | JS     | Small WebSocket JSON-RPC client. Old but tiny.                                                                                                                                       |
| [jcsaaddupuy/python-kodijson](https://github.com/jcsaaddupuy/python-kodijson)                             | WTFPL                     | 41    | 2020-06   | Python | Thin HTTP JSON-RPC wrapper.                                                                                                                                                          |
| [pdf/kodirpc](https://github.com/pdf/kodirpc)                                                             | MIT                       | 12    | 2021-08   | Go     | TCP client with notifications.                                                                                                                                                       |

## Recommendation

Write our own small TypeScript client (`fetch` + `WebSocket`, both built into React Native). The protocol is plain JSON-RPC 2.0, so no library is needed. Follow **xbmc/PyKodi** (MIT) for the request shapes and 401 handling, and **Kore** (Apache-2.0) for the remote's behaviour. Treat xbmc/xbmc as the spec only (GPL).

## Protocol sketch

- **Discovery:** mDNS `_xbmc-jsonrpc-h._tcp` (HTTP port in the SRV record), published when the web server is on and `services.zeroconf` is on (default `true`) ([NetworkServices.cpp](https://github.com/xbmc/xbmc/blob/master/xbmc/network/NetworkServices.cpp)). `_xbmc-jsonrpc._tcp` advertises 9090 when other systems are allowed. Fallback: type the IP.
- **Pairing:** none. Ask for username (default `kodi`) and password; check with `JSONRPC.Ping`; HTTP 401 means wrong password. Store the password in secure storage, like `clientKeyRef`.
- **Keys:** `Input.Up/Down/Left/Right/Select/Back/Home/ContextMenu/Info/ShowOSD`, `Input.SendText {text, done}`.
- **Playback:** `Player.GetActivePlayers` → `playerid`; `Player.PlayPause`, `Player.Stop`, `Player.Seek {value: "smallbackward"|"smallforward"}`.
- **Volume:** `Application.SetVolume {volume: 0-100 | "increment"}`, `Application.SetMute {mute: "toggle"}`.
- **Power:** `System.GetProperties [canshutdown, cansuspend, canreboot]`, then `System.Shutdown/Suspend/Reboot`, or `Application.Quit`. Kodi cannot be started from the phone; only Wake-on-LAN for PCs that support it.
- **State read-back:** `Application.GetProperties [volume, muted]`, `Player.GetItem` (title), `Player.GetProperties [time, totaltime, speed]`; live through 9090 notifications, else poll every 1-2 s while the screen is open.
- All methods: [methods.json](https://github.com/xbmc/xbmc/blob/master/xbmc/interfaces/json-rpc/schema/methods.json).

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'kodi';
// in Link:
| { kind: 'kodi'; host: string; port: number; user: string; passwordRef: string; wsPort?: number; mac?: string }

export type KodiKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'home' | 'menu' | 'info' | 'osd';
// in Command:
| { kind: 'kodi.key'; key: KodiKey }
| { kind: 'kodi.text'; text: string }
| { kind: 'kodi.player'; action: 'playPause' | 'stop' | 'back' | 'forward' }
| { kind: 'kodi.volume'; volume?: number; step?: 1 | -1; mute?: boolean }
| { kind: 'kodi.power'; action: 'quit' | 'suspend' | 'shutdown' | 'reboot' }

export interface KodiState {
  reachable: boolean;
  volume: number; muted: boolean;
  playing?: { title: string; kind: 'movie' | 'episode' | 'song' | 'other'; paused: boolean; timeS: number; totalS: number };
  power: { suspend: boolean; shutdown: boolean; reboot: boolean };
}
// in Reported: | { kind: 'kodi'; state: KodiState }
```

A `kodi` `LinkDriver` implements `send` over HTTP and `observe` over the 9090 WebSocket (polling when 9090 is closed). `forget` deletes `passwordRef`.

## Risks and open questions

- Two settings must be turned on inside Kodi by hand; the add flow must show the exact path.
- Port 9090 has no auth: anyone on the LAN can control Kodi once it is on. Our app should not ask users to turn it on just for us; polling HTTP works without it.
- Password is sent with Basic auth over plain HTTP (HTTPS is optional in Kodi and uses a self-signed cert).
- Android boxes kill Kodi in the background; "can't reach it" will be common. No way to start Kodi from the phone.
- iOS needs the local-network prompt and a Bonjour entry for `_xbmc-jsonrpc-h._tcp`.
