# Computer (Windows, Mac, Linux) via KDE Connect

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

A laptop or desktop at home: a Windows laptop (HP, Lenovo, Dell, Asus, Acer sell most in India), a
Mac, or a Linux PC. There is no remote port on a computer, so we need a small app on it.
**KDE Connect** is the open, free, no-account choice. It runs on Linux (KDE, and GNOME through
GSConnect or Valent), on Windows from the Microsoft Store, and on macOS as a less finished build
([kdeconnect-kde README](https://github.com/KDE/kdeconnect-kde/blob/master/README.md), lines 22-37).
The official KDE Connect phone app already does this; One Remote would talk the same protocol, so a
computer with KDE Connect installed shows up next to the TV and AC.

## Transports

| Transport                               | Local?                | Notes                                                                                                                                                           |
| --------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UDP identity broadcast, port 1716       | Yes                   | Discovery. [lanlinkprovider.h](https://github.com/KDE/kdeconnect-kde/blob/master/core/backends/lan/lanlinkprovider.h) `UDP_PORT = 1716`                         |
| mDNS `_kdeconnect._udp`                 | Yes                   | Newer discovery, works where broadcast is blocked. [avahidiscovery.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/core/backends/lan/avahidiscovery.cpp) |
| TCP 1716-1764 + TLS (self-signed certs) | Yes                   | All packets after discovery. Same file, `MIN_TCP_PORT`, `MAX_TCP_PORT`                                                                                          |
| Bluetooth backend                       | Yes, but experimental | Not proposed.                                                                                                                                                   |
| Cloud                                   | None                  | KDE Connect has no cloud. Fits the privacy rule.                                                                                                                |

No path turns the computer on. KDE Connect has no Wake-on-LAN; a sleeping or shut-down computer
can't be reached.

## Candidate repos

| Repo                                                                          | License                    | Stars | Last commit | Language | Covers                                                                                                                                                                 |
| ----------------------------------------------------------------------------- | -------------------------- | ----- | ----------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [KDE/kdeconnect-kde](https://github.com/KDE/kdeconnect-kde)                   | GPL-2.0/3.0 (KDE accepted) | 4280  | 2026-12-21  | C++      | The desktop side. Reference for every packet: mousepad, mpris, systemvolume, lockdevice, runcommand, presenter                                                         |
| [KDE/kdeconnect-android](https://github.com/KDE/kdeconnect-android)           | GPL-2.0                    | 1569  | 2026-12-21  | Kotlin   | The phone side we would mirror: pairing UI, remote input, media, run command                                                                                           |
| [KDE/kdeconnect-ios](https://github.com/KDE/kdeconnect-ios)                   | GPL (NOASSERTION in API)   | 433   | 2026-12-21  | Swift    | Phone side on iOS                                                                                                                                                      |
| [andyholmes/valent](https://github.com/andyholmes/valent)                     | GPL-3.0-or-later           | n/a   | 2026-03-14  | C        | GNOME client. Its [doc/schemas](https://github.com/andyholmes/valent/tree/main/doc/schemas) are JSON Schemas for every packet (GPL-3.0 per REUSE.toml: reference only) |
| [freundTech/pykdeconnect](https://github.com/freundTech/pykdeconnect)         | MIT                        | 11    | 2026-07-19  | Python   | Client: discovery, TLS, pairing, ping, battery. Small, but MIT                                                                                                         |
| [cosmic-ext-orbit/kdeconnect](https://github.com/cosmic-ext-orbit/kdeconnect) | GPL-3.0                    | 77    | 2026-12-11  | Rust     | Another client; reference only                                                                                                                                         |
| [subhashhhhhh/Tether](https://github.com/subhashhhhhh/Tether)                 | GPL-2.0                    | 295   | 2026-11-01  | Swift    | macOS client; reference only                                                                                                                                           |
| [bboozzoo/mconnect](https://github.com/bboozzoo/mconnect)                     | GPL-2.0                    | 271   | 2022-04-28  | Vala     | Old; reference only                                                                                                                                                    |
| [jplochocki/pykdeconn](https://github.com/jplochocki/pykdeconn)               | MIT                        | 3     | 2023-05-22  | Python   | Tiny, old                                                                                                                                                              |

Stars and dates are from the GitHub search API on 2026-12-21.

## Recommended source

Write our own TypeScript client. Use **kdeconnect-kde** as the protocol reference (read, never copy:
it is GPL) and **freundTech/pykdeconnect** (MIT) as the one source we may port, for discovery, TLS
and pairing. Every useful client is GPL, and none is in JS. The packets are plain JSON, so a
clean-room client is small.

## Protocol sketch

Packets are one JSON object per line: `{ id, type, body }`
([kdeconnect.identity.json](https://github.com/andyholmes/valent/blob/main/doc/schemas/kdeconnect.identity.json)).
Current protocol version is 8 ([networkpacket.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/core/networkpacket.cpp) `s_protocolVersion = 8`).

1. **Discovery.** Each side broadcasts `kdeconnect.identity` over UDP 1716 with `deviceId`,
   `deviceName`, `deviceType`, `tcpPort`, `protocolVersion`, and lists of incoming and outgoing
   capabilities. mDNS `_kdeconnect._udp` is also used.
2. **Connect.** The side that _received_ the broadcast opens TCP to `tcpPort`, sends its identity,
   then the roles flip: the TCP client starts **TLS as server**, the TCP server starts TLS as client
   ([lanlinkprovider.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/core/backends/lan/lanlinkprovider.cpp)
   `startServerEncryption` "I'm the client TCP socket", `startClientEncryption`). Each side uses a
   self-signed cert. In v8 the identity is sent again inside TLS.
3. **Pairing.** `kdeconnect.pair` `{ pair: true, timestamp }`. Both screens show an 8-character
   code: SHA-256 over both public keys (larger first) and the timestamp, first 8 hex digits, upper
   case ([pairinghandler.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/core/backends/pairinghandler.cpp) `verificationKey`).
   The user accepts on the computer. Timeout is 30 s ([pairinghandler.h](https://github.com/KDE/kdeconnect-kde/blob/master/core/backends/pairinghandler.h)).
   After that, the peer cert is pinned.
4. **Commands** (each is a capability the computer must list):
   - `kdeconnect.mousepad.request`: `dx`, `dy`, `singleclick`, `doubleclick`, `rightclick`,
     `middleclick`, `scroll`, `key` (text), `specialKey` (1 Backspace, 4-7 arrows, 12 Enter, 14 Esc,
     21-32 F1-F12) ([x11remoteinput.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/plugins/mousepad/x11remoteinput.cpp)).
   - `kdeconnect.mpris.request`: `player`, `action` (`PlayPause`, `Next`, `Previous`...), `setVolume`
     0-100, `SetPosition` ([mpriscontrol README](https://github.com/KDE/kdeconnect-kde/blob/master/plugins/mpriscontrol/README)).
   - `kdeconnect.systemvolume.request`: `name`, `volume`, `muted`
     ([systemvolumeplugin-pulse.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/plugins/systemvolume/systemvolumeplugin-pulse.cpp)).
   - `kdeconnect.lock.request`: `setLocked`, `requestLocked`. Linux can lock and unlock and reports
     `isLocked` ([lockdeviceplugin.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/plugins/lockdevice/lockdeviceplugin.cpp)).
     Windows can only lock, answers `lockResult`, and never reports the lock state
     ([lockdeviceplugin-win.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/plugins/lockdevice/lockdeviceplugin-win.cpp), line 29). So the mock draws Lock as a button.
   - `kdeconnect.runcommand.request`: `requestCommandList`, `key`. Commands (Sleep, Shut down...)
     are set up on the computer, not on the phone
     ([runcommandplugin.cpp](https://github.com/KDE/kdeconnect-kde/blob/master/plugins/runcommand/runcommandplugin.cpp)).
5. **State read-back.** Real, pushed over the open socket: `kdeconnect.mpris` (`playerList`,
   `title`, `artist`, `isPlaying`, `pos`, `length`, `volume`), `kdeconnect.systemvolume`
   (`sinkList` with `volume`, `muted`, `enabled`), `kdeconnect.lock` (`isLocked`, Linux only),
   `kdeconnect.runcommand` (`commandList`), `kdeconnect.battery` for laptops.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'pc';
export type LinkKind = /* ... */ | 'kdeconnect';

// Link: the peer's id and pinned cert. Our own cert and key live in secure storage.
| { kind: 'kdeconnect'; deviceId: string; host: string; tcpPort: number;
    certSha256: string; protocolVersion: number; identityRef: string }

export type PcSpecialKey = 'backspace' | 'tab' | 'left' | 'up' | 'right' | 'down'
  | 'enter' | 'escape' | 'f5' | 'f11';

export type Command =
  /* ... */
  | { kind: 'pc.pointer'; dx: number; dy: number }
  | { kind: 'pc.click'; button: 'left' | 'right' | 'middle' | 'double' }
  | { kind: 'pc.scroll'; dy: number }
  | { kind: 'pc.key'; key: PcSpecialKey }
  | { kind: 'pc.text'; text: string }
  | { kind: 'pc.media'; player: string; action: 'PlayPause' | 'Next' | 'Previous' | 'Stop' }
  | { kind: 'pc.volume'; sink: string; volume?: number; muted?: boolean }
  | { kind: 'pc.lock'; locked: boolean }
  | { kind: 'pc.run'; key: string };

export interface PcPlayer { name: string; title?: string; artist?: string;
  isPlaying: boolean; pos?: number; length?: number; volume?: number }
export interface PcState {
  players: PcPlayer[]; sink?: { name: string; volume: number; muted: boolean };
  locked?: boolean; battery?: number; commands: { key: string; name: string }[] }

export type Reported = /* ... */ | { kind: 'pc'; state: PcState };
```

`isIdempotent`: true for `pc.volume` and `pc.lock`. Not for `pc.run`: a command such as Shut down
must never be sent twice. The driver implements `observe` because state is pushed. `capabilities`
comes from the peer's `incomingCapabilities` (e.g. no `kdeconnect.lock.request` on a Mac build:
hide Lock).

## Risks and open questions

- **TLS role flip in React Native.** We need TCP + TLS as both client and server with our own
  self-signed cert. `react-native-tcp-socket` TLS server support must be checked; a small native
  module may be needed.
- UDP broadcast and mDNS need the Android multicast lock and, on iOS, the local network permission.
- Windows Firewall must allow KDE Connect on private networks; a common reason it is not found.
- No power on. A computer that sleeps drops off the list. Wake-on-LAN could be a later, separate
  feature.
- The macOS build is not official and may lack some plugins (README line 37). Draw only what the
  computer reports in its capabilities.
- GPL: every full client is GPL. Port only from pykdeconnect (MIT) and write the rest from the
  packet shapes.
- Two phones: KDE Connect allows many paired phones, so no conflict with the user's KDE Connect app.
