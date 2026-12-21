# IP camera with pan/tilt (slug `ipcam`)

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

A small indoor Wi-Fi camera on a motor base that can turn left/right (pan) and up/down (tilt).
In India the common ones are CP Plus (EzyKam and Dahua-made models), TP-Link Tapo (C200, C210, C220, C500),
Imou (Ranger 2, Ranger SE, Cruiser; Imou is a Dahua brand), and Hikvision / EZVIZ.
People use the vendor app to look at the picture and to turn the camera towards a door, a cot or a shop counter.

For One Remote the useful part is the remote: move the camera, jump to a saved spot (preset), go home,
and see a live picture or a still while doing it. Recording, cloud clips, alerts and two-way talk are out of scope.

## Transports

| Transport                                                         | Cloud?                                                                              | What it does                                                                  | Who has it                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ONVIF (SOAP over HTTP on the LAN, WS-Discovery on UDP 3702)       | No                                                                                  | Find, read profiles, PTZ moves, presets, PTZ status, stream and snapshot URIs | Tapo (port 2020, camera account), Hikvision (after an ONVIF user is made), most Dahua / CP Plus / Imou (some firmware needs it turned on). [ONVIF PTZ spec](https://www.onvif.org/specs/srv/ptz/ONVIF-PTZ-Service-Spec.pdf), [agsh/onvif discovery.ts](https://github.com/agsh/onvif/blob/master/src/discovery.ts) |
| RTSP (TCP 554)                                                    | No                                                                                  | Live video                                                                    | Same cameras; URI comes from ONVIF `GetStreamUri`. [HomeAssistant-Tapo-Control ports](https://github.com/JurajNyiri/HomeAssistant-Tapo-Control#readme)                                                                                                                                                             |
| Tapo local HTTPS API (port 443)                                   | No for the calls, but newer firmware wants the TP-Link cloud password as the secret | Motor moves, presets, privacy mode, LED, day/night                            | Tapo only. [pytapo README](https://github.com/JurajNyiri/pytapo#authentication)                                                                                                                                                                                                                                    |
| Hikvision ISAPI (HTTP)                                            | No                                                                                  | PTZ, events                                                                   | Hikvision. [mezz64/pyHik](https://github.com/mezz64/pyHik)                                                                                                                                                                                                                                                         |
| Dahua HTTP CGI (`ptz.cgi`)                                        | No                                                                                  | PTZ, presets                                                                  | Dahua, CP Plus, Imou, Amcrest. [python-amcrest ptz.py](https://github.com/tchellomello/python-amcrest/blob/master/src/amcrest/ptz.py)                                                                                                                                                                              |
| Vendor cloud (Tapo, Imou Life, gCMOB/EzyKam, Hik-Connect / EZVIZ) | Yes                                                                                 | Everything                                                                    | Not allowed by the privacy rule.                                                                                                                                                                                                                                                                                   |

ONVIF is the one standard that covers all four brands on the LAN, with no account. It is the recommended path.

## Candidate repos

Stars could not be read (the GitHub API was not reachable from this session); last commit is from a shallow clone on 2026-12-21.

| Repo                                                                                              | License                                                                                   | Stars | Last commit | Language   | Covers                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----- | ----------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [agsh/onvif](https://github.com/agsh/onvif)                                                       | MIT                                                                                       | n/a   | 2026-12-15  | TypeScript | WS-Discovery, Device, Media/Media2 (stream and snapshot URI), PTZ: continuous/relative/absolute move, stop, presets, home, `GetStatus`. [ptz.ts](https://github.com/agsh/onvif/blob/master/src/services/ptz.ts) |
| [futomi/node-onvif](https://github.com/futomi/node-onvif)                                         | MIT                                                                                       | n/a   | 2018-08-14  | JavaScript | Discovery, PTZ move/stop, snapshot. Unmaintained.                                                                                                                                                               |
| [hunterjm/python-onvif-zeep-async](https://github.com/hunterjm/python-onvif-zeep-async)           | MIT                                                                                       | n/a   | 2026-09-28  | Python     | The ONVIF client Home Assistant uses. Good reference for quirks.                                                                                                                                                |
| [JurajNyiri/pytapo](https://github.com/JurajNyiri/pytapo)                                         | MIT                                                                                       | n/a   | 2026-12-21  | Python     | Tapo local API: `moveMotor`, `moveMotorStep`, presets, privacy mode, calibrate. [\_\_init\_\_.py](https://github.com/JurajNyiri/pytapo/blob/master/pytapo/__init__.py)                                          |
| [JurajNyiri/HomeAssistant-Tapo-Control](https://github.com/JurajNyiri/HomeAssistant-Tapo-Control) | see repo                                                                                  | n/a   | 2026-12     | Python     | Tapo in Home Assistant: ports 443/554/2020, RTSP, ONVIF events.                                                                                                                                                 |
| [mezz64/pyHik](https://github.com/mezz64/pyHik)                                                   | MIT                                                                                       | n/a   | 2026-12-07  | Python     | Hikvision ISAPI events. Little PTZ.                                                                                                                                                                             |
| [tchellomello/python-amcrest](https://github.com/tchellomello/python-amcrest)                     | GPL-2.0 ([setup.py](https://github.com/tchellomello/python-amcrest/blob/master/setup.py)) | n/a   | 2025-08-17  | Python     | Dahua CGI PTZ and presets. Reference only, never copy.                                                                                                                                                          |
| [AlexxIT/go2rtc](https://github.com/AlexxIT/go2rtc)                                               | MIT                                                                                       | n/a   | active      | Go         | RTSP/ONVIF/Tapo streaming. Shows stream handling, not a phone library.                                                                                                                                          |

## Recommended source

[agsh/onvif](https://github.com/agsh/onvif): MIT, TypeScript, maintained, and it has exactly the PTZ and discovery calls needed.
It is written for Node (`dgram`, `http`), so the driver should port the few SOAP requests it needs
(GetCapabilities/GetServices, GetProfiles, ContinuousMove, Stop, RelativeMove, GotoPreset, SetPreset, GetPresets,
GotoHomePosition, GetStatus, GetSnapshotUri, GetStreamUri) onto `fetch`, plus WS-Discovery over a UDP module.
Use pytapo (MIT) only as a reference for Tapo-only extras later.

## Protocol sketch

1. **Discovery.** Send a WS-Discovery `Probe` to 239.255.255.250:3702 for `dn:NetworkVideoTransmitter`; cameras answer with `XAddrs` (the device service URL, e.g. `http://192.168.1.60:2020/onvif/device_service` on Tapo). Manual IP entry as fallback. ([discovery.ts](https://github.com/agsh/onvif/blob/master/src/discovery.ts))
2. **Pairing / auth.** No pairing. The user types the camera's local username and password: Tapo "Camera account" (Advanced settings), Hikvision ONVIF user, Dahua/CP Plus/Imou device admin (Imou: the safety code on the label). Requests use WS-Security UsernameToken (password digest), some cameras want HTTP digest. Clock skew breaks the digest; read `GetSystemDateAndTime` first and use the camera's time. ([ONVIF Core spec, 5.12](https://www.onvif.org/specs/core/ONVIF-Core-Specification.pdf), [pytapo README](https://github.com/JurajNyiri/pytapo#usage-examples))
3. **Setup reads.** `GetCapabilities` → PTZ and Media URLs; `GetProfiles` → first profile with a `PTZConfiguration`; `GetConfigurationOptions` → whether zoom exists and the speed ranges; `GetPresets`.
4. **Commands.** Hold an arrow: `ContinuousMove` with velocity x/y in -1..1 and a short `Timeout` (e.g. PT1S), then `Stop` on release. Tap an arrow: `RelativeMove` by a small step (if the PTZ node supports relative space; Tapo does a fixed step). `GotoPreset` / `SetPreset` / `RemovePreset`, `GotoHomePosition`. ([ptz.ts](https://github.com/agsh/onvif/blob/master/src/services/ptz.ts))
5. **State read-back.** `GetStatus` returns pan/tilt (and zoom) position in -1..1 and `MoveStatus` (IDLE/MOVING) on most cameras; Tapo reports position, some cheap firmwares return zeros. Preset list is real read-back. Picture: `GetSnapshotUri` (JPEG over HTTP) for a still; `GetStreamUri` (RTSP) for live video.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'ipcam';
export type LinkKind = /* ... */ | 'onvif';

// A camera on the home network reached over ONVIF. The password lives in secure storage.
| { kind: 'onvif'; host: string; port: number; xaddr: string; profileToken: string;
    user: string; passwordRef: string; mac?: string }

export interface IpcamPreset { token: string; name: string }
export interface IpcamState {
  /** -1..1 each; missing when the camera does not report its position. */
  pan?: number; tilt?: number; zoom?: number;
  moving?: boolean;
  presets: IpcamPreset[];
}

export type Command =
  /* ... */
  | { kind: 'ipcam.move'; pan: number; tilt: number; zoom?: number } // velocity -1..1, sent as ContinuousMove
  | { kind: 'ipcam.stop' }
  | { kind: 'ipcam.step'; dir: 'up' | 'down' | 'left' | 'right' } // RelativeMove
  | { kind: 'ipcam.preset'; token: string }
  | { kind: 'ipcam.savePreset'; name: string }
  | { kind: 'ipcam.home' };

export type Reported = /* ... */ | { kind: 'ipcam'; state: IpcamState };

export interface IpcamCaps { zoom: boolean; presets: boolean; home: boolean; status: boolean; snapshot: boolean; rtsp: boolean }
// Capabilities gains `ipcam?: IpcamCaps`.
```

`isIdempotent` should treat `ipcam.preset`, `ipcam.home` and `ipcam.stop` as idempotent; `move` and `step` are not.
The driver fits `LinkDriver` as is: `send` for commands, `observe` polling `GetStatus` while the screen is open, `forget` deletes the password.

## Risks and open questions

- **Live video in Expo.** RTSP needs a native player (libVLC or ExoPlayer RTSP); `expo-video` does not play RTSP. libVLC is LGPL. A first cut can show snapshots (`GetSnapshotUri`, a JPEG every second or so) and add live video later.
- **ONVIF off by default.** Hikvision needs an ONVIF user made in the web UI; some Imou and CP Plus EzyKam firmwares hide or drop ONVIF. Unverified per model; needs a test list.
- **Tapo login.** ONVIF on Tapo uses the camera account (port 2020). The local HTTPS API on newer firmware needs the TP-Link cloud password ([pytapo README](https://github.com/JurajNyiri/pytapo#authentication)), so we keep to ONVIF.
- **No privacy mode over ONVIF.** Lens cover / privacy is a Tapo or vendor feature, so it is not drawn.
- **Position read-back varies.** Some cameras report no real position; the UI only shows it when `GetStatus` returns non-zero values that change.
- **Wi-Fi only.** No IR, no Bluetooth. When the camera is off the network there is nothing the app can do.
- **Credentials.** The password must live in secure storage, like the other `*Ref` fields.
