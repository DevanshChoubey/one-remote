# PlayStation 4 and PlayStation 5

Status: research only. No app code yet.

## What it is

Sony's game consoles. In India the PS4 (Slim, Pro) is still in many homes and the PS5 (disc,
digital, Slim, Pro) is the one sold now. There is only one brand: Sony.

Neither console has an IR receiver, so there is no IR remote code set to use. A phone on the same
Wi-Fi can reach them with the protocols Sony's own phone apps use: the PS4 "Second Screen" protocol
and the Remote Play protocol (PS4 and PS5). All of it runs on the home network once the phone is
linked.

## Transports

| Transport                                                        | Local?                                                                                                                           | What it does                                                                                         | Source                                                                                                                                                                                                                         |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| DDP over UDP (PS4 port 987, PS5 port 9302)                       | Yes                                                                                                                              | `SRCH` finds consoles, says on or rest mode (`620` = standby); `WAKEUP` turns one on                 | [waker/udp.ts](https://github.com/dhleong/playactor/blob/main/src/waker/udp.ts), [discovery/messages.ts](https://github.com/dhleong/playactor/blob/main/src/discovery/messages.ts)                                             |
| Second Screen over TCP (PS4, port from `host-request-port`, 997) | Yes                                                                                                                              | PS4 only: keys, standby, start a game, the on-screen keyboard; DDP answer also names the running app | [connection/secondscreen.ts](https://github.com/dhleong/playactor/blob/main/src/connection/secondscreen.ts), [HA ps4 docs](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/ps4.markdown) |
| Remote Play over TCP/UDP 9295                                    | Yes                                                                                                                              | Link (registration) with an 8-digit code; standby on PS5; full video streaming                       | [remoteplay/registration.ts](https://github.com/dhleong/playactor/blob/main/src/remoteplay/registration.ts), [remoteplay/session.ts](https://github.com/dhleong/playactor/blob/main/src/remoteplay/session.ts)                 |
| PSN sign-in (OAuth)                                              | No (Sony cloud)                                                                                                                  | Only to get the PSN account ID that Remote Play linking needs                                        | [credentials/oauth/requester.ts](https://github.com/dhleong/playactor/blob/main/src/credentials/oauth/requester.ts)                                                                                                            |
| IR                                                               | No IR receiver on PS4 or PS5                                                                                                     | none                                                                                                 | -                                                                                                                                                                                                                              |
| Bluetooth                                                        | Consoles pair Bluetooth controllers and media remotes; a phone acting as a Bluetooth HID remote is not covered by any repo found | not proposed                                                                                         | -                                                                                                                                                                                                                              |

What each console takes, from playactor's README ([README](https://github.com/dhleong/playactor/blob/main/README.md)):

|                                     | PS4 | PS5 |
| ----------------------------------- | --- | --- |
| Wake                                | yes | yes |
| Standby                             | yes | yes |
| Keys (D-pad, OK, Back, Options, PS) | yes | no  |
| Keyboard                            | yes | no  |
| Start a game or app                 | yes | no  |

## Candidate repos

Checked 2026-12-21 (GitHub repository search; per-repo API was not reachable, so last commit is the last push).

| Repo                                                                  | License                                                                                                            | Stars | Last push             | Language   | Covers                                                                                                                                                              |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----- | --------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [dhleong/playactor](https://github.com/dhleong/playactor)             | ISC (in [package.json](https://github.com/dhleong/playactor/blob/main/package.json); GitHub shows no LICENSE file) | 158   | 2026-12-19            | TypeScript | PS4 and PS5: DDP discovery, wake, standby, Remote Play registration and crypto; PS4 keys, keyboard, start title                                                     |
| [dhleong/ps4-waker](https://github.com/dhleong/ps4-waker)             | MIT                                                                                                                | 465   | 2023-01-06            | JavaScript | PS4 only, the older project playactor replaces                                                                                                                      |
| [ktnrg45/pyps4-2ndscreen](https://github.com/ktnrg45/pyps4-2ndscreen) | GitHub: GPL-3.0; [setup.py](https://github.com/ktnrg45/pyps4-2ndscreen/blob/master/setup.py): LGPLv2+              | 21    | 2021-12-15 (archived) | Python     | PS4 Second Screen; used by the [Home Assistant ps4 integration](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/ps4.markdown) |
| [ktnrg45/pyremoteplay](https://github.com/ktnrg45/pyremoteplay)       | GPL-3.0                                                                                                            | 59    | 2022-10-27 (archived) | Python     | PS4/PS5 Remote Play, registration, standby                                                                                                                          |
| [chiaki-ng/chiaki-ng](https://github.com/chiaki-ng/chiaki-ng)         | AGPL-3.0                                                                                                           | 3592  | 2026-12-21            | C          | Full Remote Play client (video, controller), wake, registration; reference only                                                                                     |
| [thestr4ng3r/chiaki](https://github.com/thestr4ng3r/chiaki)           | AGPL-3.0 (archived)                                                                                                | 2220  | 2021-03-19            | C          | The original Chiaki                                                                                                                                                 |

## Recommended source

**dhleong/playactor.** It is TypeScript (the app's language), maintained (pushed two days ago),
covers both consoles, and its license (ISC) is permissive and compatible with MIT. Confirm the license
before copying code, because the repo has no LICENSE file (open question 1). chiaki-ng, pyremoteplay
and pyps4-2ndscreen are GPL or AGPL: read them for reference only, never copy.

The Remote Play crypto (key tables in `src/remoteplay/crypto/keys.ts`) is large and console-specific.
A driver needs it only for linking and for PS5 standby.

## Protocol sketch

1. **Discovery.** Broadcast `SRCH * HTTP/1.1` with `device-discovery-protocol-version:00020020` (PS4)
   to UDP 987, and `00030010` (PS5) to UDP 9302. Each console answers `HTTP/1.1 200 Ok` (on) or
   `620 Server Standby`, with `host-id`, `host-name`, `host-type`, `host-request-port`, and on a PS4
   `running-app-name` and `running-app-titleid`.
   ([discovery/model.ts](https://github.com/dhleong/playactor/blob/main/src/discovery/model.ts), [messages.ts](https://github.com/dhleong/playactor/blob/main/src/discovery/messages.ts), [secondscreen.ts](https://github.com/dhleong/playactor/blob/main/src/connection/secondscreen.ts))
2. **Linking (once).** On the console: PS5 Settings › System › Remote Play › Link Device; PS4
   Settings › Mobile App Connection Settings › Add Device (Second Screen) or Remote Play Connection
   Settings › Add Device. It shows an 8-digit code. The phone sends a registration to TCP 9295 with
   the code and the **PSN account ID**, and gets back `PS5-RegistKey` / `PS4-RegistKey`. The key
   becomes the `user-credential` for wake.
   ([oauth/requester.ts](https://github.com/dhleong/playactor/blob/main/src/credentials/oauth/requester.ts), [registration.ts](https://github.com/dhleong/playactor/blob/main/src/remoteplay/registration.ts))
3. **Wake.** `WAKEUP * HTTP/1.1` with `user-credential` to UDP 987 or 9302. Only works if the console
   is set to stay connected to the internet in rest mode and to allow turning on from the network.
4. **Keys (PS4).** Open a Second Screen TCP session (handshake, login with the credential), then send
   `RemoteControl` packets: Up 1, Down 2, Right 4, Left 8, Enter 16, Back 32, Option 64, PS 128,
   Cancel 512, with a hold time. ([socket/remote.ts](https://github.com/dhleong/playactor/blob/main/src/socket/remote.ts))
5. **Standby.** PS4: a Second Screen standby packet. PS5: a Remote Play session that asks for
   standby (no login needed). ([remoteplay/session.ts](https://github.com/dhleong/playactor/blob/main/src/remoteplay/session.ts))
6. **State read-back.** Poll `SRCH` (playactor pings every 5 s): on or rest mode, and on a PS4 the
   running app. No volume, no input, no more.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'playstation';
export type LinkKind = /* existing */ | 'playstation';

// In Link:
| {
    kind: 'playstation';
    model: 'ps4' | 'ps5';
    host: string;
    hostId: string;          // from the DDP answer, to find it again after a new address
    credentialRef: string;   // secure-store key of the RegistKey / user-credential
    accountIdRef: string;    // secure-store key of the PSN account ID (needed again to re-link)
  }

export type PlaystationKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'options' | 'ps';

// In Command:
| { kind: 'playstation.wake' }
| { kind: 'playstation.standby' }
| { kind: 'playstation.key'; key: PlaystationKey }   // PS4 only

export interface PlaystationState {
  power: 'on' | 'standby';
  app?: string;      // PS4: running-app-name
  titleId?: string;  // PS4: running-app-titleid
}
// In Reported:
| { kind: 'playstation'; state: PlaystationState }

// In Capabilities:
playstation?: { keys: boolean }; // false on PS5
```

`playstation.wake` and `playstation.standby` are idempotent; `playstation.key` is not. The driver
would implement `observe()` by polling `SRCH` every few seconds while the remote is open.

## Risks and open questions

1. **License of playactor.** `package.json` says ISC but there is no LICENSE file. Ask the author or
   write the driver from the protocol notes rather than copying.
2. **PSN account ID without the cloud.** Linking needs the account ID of a user on the console.
   playactor gets it by signing in to Sony (cloud), which this app must not do. The mock asks the
   user to type it once. How a user finds it without our app going online is not settled; it may
   need a help page. If that is too hard, the PS4 Second Screen path in playactor's
   [mim-requester.ts](https://github.com/dhleong/playactor/blob/main/src/credentials/mim-requester.ts)
   takes the credential from Sony's own PS App on the LAN, but that needs the PS App installed.
3. **Privileged ports.** The PS4 talks from UDP 987 and expects to reach the phone; Home Assistant
   notes port access issues ([HA docs](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/ps4.markdown)).
   Check on Android and iOS that a phone app can send and receive these.
4. **Crypto size.** Remote Play registration needs the AES key tables. Port with care and test on
   real consoles.
5. **PS5 keys.** No open project sends D-pad keys to a PS5 without a full Remote Play stream. The
   mock shows only on and rest mode for a PS5.
6. **Firmware changes.** Sony can change Remote Play at any update. chiaki-ng tracks this and is the
   place to look when something breaks.
