# Apple TV (Apple TV 4K and Apple TV HD)

Status: research only. No app code yet.

## What it is

Apple TV is Apple's streaming box. It plugs into a TV over HDMI and runs tvOS. In India Apple sells
the Apple TV 4K (3rd generation, 2022) through its own stores and resellers. Older boxes in use are
the Apple TV 4K (1st and 2nd generation) and the Apple TV HD (4th generation). There is only one
brand. The Apple TV 3 and older use an old protocol (DMAP) and are out of scope
([pyatv: protocols per device](https://github.com/postlund/pyatv/blob/master/docs/documentation/supported_features.md#protocols-per-device)).

Apple's own iPhone remote (Control Center) uses the same local protocols as below. Nothing goes
through iCloud for remote control.

## Transports

| Transport                                         | Local?   | What it does                                                                                               | Source                                                                                                                                                                    |
| ------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Companion link (TCP, mDNS `_companion-link._tcp`) | Yes      | Keys (HID), touchpad, power on and off, app list and app launch, text input, power state events            | [pyatv protocols.md, Companion Link](https://github.com/postlund/pyatv/blob/master/docs/documentation/protocols.md#companion-link)                                        |
| MRP over AirPlay 2 (mDNS `_airplay._tcp`)         | Yes      | Now playing (title, app, position, play state), absolute volume                                            | [pyatv supported features](https://github.com/postlund/pyatv/blob/master/docs/documentation/supported_features.md) ("Tunneling of MRP over AirPlay 2 to support tvOS 15") |
| MRP stand-alone (`_mediaremotetv._tcp`)           | Yes      | Same as above, tvOS 14 and older only                                                                      | same page: "In tvOS 15, it was demoted ... moved to a special stream type in AirPlay 2"                                                                                   |
| HDMI-CEC / IR learned by the Apple TV             | n/a      | The Apple TV turns the TV on and changes its volume. The phone only sends Volume up / down to the Apple TV | [pyatv protocols.md, `_hidC` 8 and 9](https://github.com/postlund/pyatv/blob/master/docs/documentation/protocols.md#buttonscommands-_hidc)                                |
| IR (Apple Remote)                                 | Yes, but | Old Apple IR remote codes exist; the Siri Remote is Bluetooth. Not needed: Wi-Fi does more                 | not pursued                                                                                                                                                               |
| Cloud                                             | No       | Not used and not needed                                                                                    |                                                                                                                                                                           |

So the local path is complete. No cloud is needed.

## Candidate repos

Stars and last push from the GitHub search API on 2026-12-21.

| Repo                                                                                            | License     | Stars | Last push  | Language   | Covers                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------- | ----------- | ----- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [postlund/pyatv](https://github.com/postlund/pyatv)                                             | MIT         | 1223  | 2026-08-14 | Python     | The reference. Discovery, Companion pairing (PIN), keys, touch, power, apps, keyboard, MRP over AirPlay, now playing, volume. Used by Home Assistant. 0.18.0 (2026-06-19) has the tvOS 26 fixes ([CHANGES.md](https://github.com/postlund/pyatv/blob/master/CHANGES.md)) |
| [camschroedes/raycast-apple-tv-remote](https://github.com/camschroedes/raycast-apple-tv-remote) | MIT         | 1     | 2026-08-28 | TypeScript | Pure TypeScript Companion client: pairing with the 4-digit PIN, keys, hold select, apps, typing, sleep and wake ([README](https://github.com/camschroedes/raycast-apple-tv-remote/blob/main/README.md)). Closest to our stack, but young                                 |
| [cyberhandyman/CyberRemote](https://github.com/cyberhandyman/CyberRemote)                       | MIT         | 16    | 2026-07-11 | Kotlin     | Native Android Companion remote                                                                                                                                                                                                                                          |
| [msthind04/AppleTV-Remote](https://github.com/msthind04/AppleTV-Remote)                         | Apache-2.0  | 22    | 2026-09-13 | Kotlin     | Native Android Companion remote                                                                                                                                                                                                                                          |
| [sebbo2002/node-pyatv](https://github.com/sebbo2002/node-pyatv)                                 | MIT         | 33    | 2026-12-18 | TypeScript | Node wrapper that shells out to pyatv. Not usable on a phone                                                                                                                                                                                                             |
| [nickustinov/itsytv-core](https://github.com/nickustinov/itsytv-core)                           | none stated | 12    | 2026-12-21 | Swift      | Companion + MRP + AirPlay in Swift. No license: read only                                                                                                                                                                                                                |
| [gavinsan33/tvremote](https://github.com/gavinsan33/tvremote)                                   | LGPL-3.0    | 1     | 2026-10-20 | Kotlin     | Companion remote. LGPL: reference only                                                                                                                                                                                                                                   |
| [pszypowicz/ha-pyatv-tvos26-companion](https://github.com/pszypowicz/ha-pyatv-tvos26-companion) | MIT         | 16    | 2026-07-14 | Python     | Now obsolete patch; its README explains the tvOS 26 change                                                                                                                                                                                                               |

## Recommendation

Port the Companion protocol to TypeScript, following pyatv's protocol notes and code (MIT, the
most used and best documented), and use camschroedes/raycast-apple-tv-remote (MIT, TypeScript) as
a second reading of the same protocol. Both are MIT, so code can be adapted with the notice kept.
Start with Companion only: it gives the whole remote. Add MRP over AirPlay later for now playing.

## Protocol sketch

All from [pyatv protocols.md](https://github.com/postlund/pyatv/blob/master/docs/documentation/protocols.md).

- **Discovery.** mDNS `_companion-link._tcp.local.` The TXT record has `rpMd` (model, e.g.
  `AppleTV6,2`), `rpVr` and `rpFl`. Other values rotate. Fall back to a typed IP and port.
- **Frames.** 1 byte frame type, 3 byte length, payload. Messages are OPACK (Apple's binary
  plist-like format) dictionaries with `_i` (id), `_t` (type), `_x` (transaction), `_c` (content).
- **Pairing.** HAP pair-setup (SRP-6a, TLV8 in `_pd`) with `_pwTy: 1`. The TV shows a 4-digit PIN
  after M1; the phone sends the proof in M3. The result is a long-term Ed25519 key pair and the TV's
  id, kept in secure storage. Each later connect runs pair-verify (X25519) and then encrypts frames
  with ChaCha20-Poly1305.
- **Session.** `_systemInfo` (with a non-null `_i`, or power events are not pushed), `_sessionStart`,
  then `TVRCSessionStart`. tvOS 26 ignores power and app launch commands without
  `TVRCSessionStart` ([ha-pyatv-tvos26-companion README](https://github.com/pszypowicz/ha-pyatv-tvos26-companion/blob/main/README.md)).
- **Keys.** `_hidC` with `_hBtS` 1 (down) then 2 (up). Codes: 1 Up, 2 Down, 3 Left, 4 Right,
  5 Menu (Back), 6 Select, 7 Home, 8 Volume up, 9 Volume down, 10 Siri, 12 Sleep, 13 Wake,
  14 Play/Pause. Hold Select = long press (context menu).
- **Touchpad.** `_touchStart` with a 1000 x 1000 area, then `_hidT` events with `_cx`, `_cy`
  and a phase.
- **Apps.** `FetchLaunchableApplicationsEvent` lists them; `_launchApp` with `_bundleID`.
- **Text.** pyatv's Keyboard interface (`text_focus_state`, `text_get`, `text_set`) over Companion
  ([keyboard.md](https://github.com/postlund/pyatv/blob/master/docs/development/keyboard.md)).
- **State read-back.** `_interest` registers for `SystemStatus` / `TVSystemStatus` (awake or
  asleep) and `_iMC` (which media controls are available). Title, app, position and volume level
  need MRP over AirPlay 2, which needs its own AirPlay pairing (a second PIN).
- **Volume.** Volume up and down go to the Apple TV, which passes them to the TV over HDMI-CEC or
  learned IR. There is no volume level unless the audio goes to AirPlay speakers (then MRP has it).

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'appletv';
export type LinkKind = /* existing */ | 'companion';

// Link: the box on the LAN. The pairing keys live in secure storage under credRef.
| { kind: 'companion'; host: string; port: number; deviceId: string; credRef: string;
    /** Set once the optional AirPlay pairing for now playing is done. */
    airplayCredRef?: string }

export type AppleTvKey = TvKey | 'menu' | 'selectHold' | 'skipBack' | 'skipForward';

// Command
| { kind: 'appletv.key'; key: AppleTvKey }
| { kind: 'appletv.touch'; phase: 'start' | 'move' | 'end'; x: number; y: number } // 0..1000
| { kind: 'appletv.text'; text: string }
| { kind: 'appletv.launch'; bundleId: string }
| { kind: 'appletv.power'; on: boolean }

export interface AppleTvState {
  /** From TVSystemStatus. */
  awake: boolean;
  /** Only with the AirPlay pairing (MRP). */
  nowPlaying?: { app?: string; title?: string; playing: boolean; positionS?: number; durationS?: number };
  /** The keyboard on the TV is focused (text can be typed). */
  textFocus?: boolean;
}
// Reported: | { kind: 'appletv'; state: AppleTvState }
```

The driver fits `LinkDriver`: `send` maps commands to `_hidC`, `_hidT`, `_launchApp` and the
keyboard calls; `observe` turns `TVSystemStatus` (and MRP when paired) into `Reported`;
`forget` deletes the keys. Only `appletv.power` and `appletv.launch` are idempotent. The existing
TV remote screen could serve this kind with `TvCaps` (`text: true`, `powerOn: true`, `voice: false`).

## Risks and open questions

- **Native crypto.** SRP-6a (3072-bit), Ed25519, X25519, ChaCha20-Poly1305 and HKDF are needed in
  React Native, plus a raw TCP socket and mDNS. Speed of SRP in JS on low-end Android is unknown.
- **Apple changes things.** tvOS 15 moved MRP into AirPlay; tvOS 26 needed `TVRCSessionStart`.
  Expect more breaks. pyatv is the place they get fixed first.
- **Siri / voice.** Not supported by pyatv. Do not offer the mic.
- **Wake.** Companion turn on works while the box is in network standby. If it fell into deep sleep
  or was unplugged, nothing on the LAN answers (pyatv has "deep sleep detection" from mDNS).
- **Now playing needs a second PIN** (AirPlay pairing). Offer it as an optional step.
- **"Allow access" setting.** Settings > AirPlay and HomeKit > Allow Access must let the phone in
  (Everyone on the same network, or Anyone on the same network). If set to "Only people sharing this
  home", pairing fails. Needs a test on a real box.
- Volume keys only work if the Apple TV is set to control the TV or receiver.
