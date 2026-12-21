# Roku player / Roku TV (`roku`)

Status: research for a proposed device kind. No app code yet.

## What it is

- Roku sells streaming players (Express, Streaming Stick, Ultra) and licenses Roku OS to TV makers ("Roku TV": TCL, Hisense, Sharp and others in the US).
- Roku is **not sold through official channels in India**. Roku's regional sites and developer store list do not include India ([roku.com/intl](https://roku.com/intl), [Roku app localization](https://developer.roku.com/dev/docs/channel-localization), [community thread](https://community.roku.com/discussions/apps-and-viewing/unavailablity-of-channels-in-india/776113/replies/776131)). Users here have imported players. The player still works; some apps may not ([community thread](https://community.roku.com/t5/Roku-setup/Roku-Ultra-Streaming-Player-outside-USA-Sri-Lanka/td-p/774313)).
- So this kind is low priority for the Indian market, but cheap to add: the protocol is local, documented and has no pairing.

## Transports

| Transport                       | Local? | Notes                                                                                                                                                                                          |
| ------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ECP: HTTP on port 8060, LAN     | Yes    | Roku's own documented API. Keys, app launch, text, state queries. [ECP docs](https://developer.roku.com/dev/docs/external-control-api)                                                         |
| SSDP discovery, `ST: roku:ecp`  | Yes    | Finds every Roku on the Wi-Fi. [ECP docs](https://developer.roku.com/dev/docs/external-control-api)                                                                                            |
| Wake-on-LAN / Wake-on-WLAN      | Yes    | Roku TVs report `supports-wake-on-wlan` in device-info; players never fully turn off. [python-rokuecp models](https://github.com/ctalkington/python-rokuecp/blob/master/src/rokuecp/models.py) |
| IR                              | Yes    | Roku TVs take IR; many players use Wi-Fi Direct / RF remotes, so IR is not reliable for players. Not needed when ECP works.                                                                    |
| Roku cloud / mobile app account | No     | Not used.                                                                                                                                                                                      |

## Candidate repos

Numbers from the GitHub API on 2026-12-21.

| Repo                                                                                    | License      | Stars | Last push  | Lang        | Covers                                                                                                                                                                     |
| --------------------------------------------------------------------------------------- | ------------ | ----- | ---------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ctalkington/python-rokuecp](https://github.com/ctalkington/python-rokuecp)             | MIT          | 9     | 2026-12-21 | Python      | Full ECP client used by Home Assistant's Roku integration: keys, launch, literal text, search, tune, device-info, active-app, media-player, TV channels, standby detection |
| [jcarbaugh/python-roku](https://github.com/jcarbaugh/python-roku)                       | BSD-3-Clause | 349   | 2026-10-30 | Python      | ECP client plus SSDP discovery                                                                                                                                             |
| [wseemann/RoMote](https://github.com/wseemann/RoMote)                                   | Apache-2.0   | 184   | 2026-09-09 | Kotlin      | Android Roku remote app (UI reference)                                                                                                                                     |
| [wseemann/Roku-ECP-Wrapper-Kotlin](https://github.com/wseemann/Roku-ECP-Wrapper-Kotlin) | Apache-2.0   | 11    | 2026-09-01 | Java/Kotlin | ECP wrapper behind RoMote                                                                                                                                                  |
| [Nerwyn/universal-remote-card](https://github.com/Nerwyn/universal-remote-card)         | Apache-2.0   | 652   | 2026-11-17 | TypeScript  | Home Assistant remote card with a Roku key map                                                                                                                             |
| [Hermitter/roku-ecp-rs](https://github.com/Hermitter/roku-ecp-rs)                       | MIT          | 10    | 2021-05-29 | Rust        | Small ECP client (stale)                                                                                                                                                   |
| [PRProd/HA-Firemote](https://github.com/PRProd/HA-Firemote)                             | GPL-3.0      | 1130  | 2026-12-15 | JS          | Remote card incl. Roku. **GPL: reference only**                                                                                                                            |
| [RoseSecurity/Abusing-Roku-APIs](https://github.com/RoseSecurity/Abusing-Roku-APIs)     | none         | 296   | 2025-10-28 | -           | Security notes on ECP exposure. Reading only                                                                                                                               |

## Recommendation

Write a small TypeScript ECP driver from **Roku's own ECP documentation**, using **python-rokuecp (MIT)** as the reference for key names, the state queries and standby detection. It is maintained, MIT, and is what Home Assistant ships ([const.py key map](https://github.com/ctalkington/python-rokuecp/blob/master/src/rokuecp/const.py), [rokuecp.py](https://github.com/ctalkington/python-rokuecp/blob/master/src/rokuecp/rokuecp.py)). ECP is plain HTTP + XML, so no library is needed in the app.

## Protocol sketch

- **Discovery:** SSDP `M-SEARCH` to 239.255.255.250:1900 with `ST: roku:ecp`; the reply's `LOCATION` is `http://<ip>:8060/` ([ECP docs](https://developer.roku.com/dev/docs/external-control-api)). Manual IP as backup, like the TV flow.
- **Pairing:** none. Instead Roku has a setting: Settings › System › Advanced system settings › Control by mobile apps › Network access. "Enabled"/"Default" accepts commands from the private LAN; "Limited" allows only text input and app launch and rejects keypresses with 403; "Disabled" blocks all; "Permissive" also allows non-local addresses ([Roku support](https://support.roku.com/en-gb/article/can-my-roku-streaming-device-be-controlled-using-an-app), [forum: "not allowed in Limited mode"](https://community.roku.com/t5/Wi-Fi-connectivity/No-more-ECP-or-how-to-loses-customers-in-a-single-update/td-p/1033350), [403 thread](https://forum.developer.roku.com/t/ecp-returning-403-forbidden-from-aws-requests/10853)). The app must detect a 403 and show the steps. Never ask for Permissive.
- **Keys:** `POST /keypress/<Key>` (and `/keydown`, `/keyup` for hold). Keys: Home, Back, Select, Up/Down/Left/Right, Play (toggles play/pause), Rev, Fwd, InstantReplay, Info, Backspace, Search, Enter; Roku TV only: VolumeUp/Down/Mute, ChannelUp/Down, InputHDMI1..4, InputTuner, InputAV1, PowerOn/PowerOff ([const.py](https://github.com/ctalkington/python-rokuecp/blob/master/src/rokuecp/const.py)).
- **Text:** `POST /keypress/Lit_<char>` per character ([rokuecp.py literal()](https://github.com/ctalkington/python-rokuecp/blob/master/src/rokuecp/rokuecp.py)).
- **Apps:** `GET /query/apps` lists installed apps with ids; `POST /launch/<id>` opens one; `GET /query/icon/<id>` gives its icon.
- **State read-back:** `GET /query/device-info` (name, model, `is-tv`, `power-mode`: `PowerOn` vs standby), `GET /query/active-app`, `GET /query/media-player` (play/pause state, position), `GET /query/tv-active-channel` on the tuner ([rokuecp.py update()](https://github.com/ctalkington/python-rokuecp/blob/master/src/rokuecp/rokuecp.py)). Volume level is **not** readable; only up/down/mute keys.
- **Power:** players stay on the network in standby, so `PowerOn` works. Roku TVs answer while "Fast TV start" is on; otherwise Wake-on-WLAN if supported.

## Proposed model additions

```ts
export type DeviceKind = /* existing */ 'tv' | 'ac' | 'fan' | 'aer' | 'roku';
export type LinkKind = /* existing */ ... | 'roku';
// in Link:
| { kind: 'roku'; host: string; serial: string; mac?: string; isTv: boolean }

export type RokuKey =
  | 'Home' | 'Back' | 'Select' | 'Up' | 'Down' | 'Left' | 'Right'
  | 'Play' | 'Rev' | 'Fwd' | 'InstantReplay' | 'Info' | 'Backspace' | 'Search' | 'Enter'
  | 'VolumeUp' | 'VolumeDown' | 'VolumeMute' | 'ChannelUp' | 'ChannelDown'
  | 'PowerOn' | 'PowerOff';

// in Command:
| { kind: 'roku.key'; key: RokuKey }
| { kind: 'roku.text'; text: string }
| { kind: 'roku.launch'; appId: string }

export interface RokuState {
  power: 'on' | 'standby';
  app?: { id: string; name: string };       // /query/active-app
  media?: 'play' | 'pause' | 'buffer' | 'stop' | 'none'; // /query/media-player
  apps?: { id: string; name: string }[];     // /query/apps
}
```

A `roku` LinkDriver would implement `send` with one HTTP POST, `capabilities` from `is-tv` (volume, inputs, power only on Roku TVs), and `observe` by polling the three queries every few seconds while the screen is open (ECP has no push events).

The serial (`serial-number` in device-info) is the stable id; re-find by SSDP when the IP changes.

## Risks and open questions

- **Limited mode.** Roku is tightening ECP; some builds ship with or move users to Limited, and Roku's docs say ECP is not meant for third-party mobile apps ([ECP docs](https://developer.roku.com/dev/docs/external-control-api), [forum](https://community.roku.com/t5/Roku-Developer-Program/Is-the-ECP-being-discontinued-completely/m-p/934159)). A future update could close it.
- **Not sold in India.** Small user base; test hardware has to be imported.
- **Volume on players** goes through HDMI-CEC from the Roku remote, not ECP; the app should not draw volume for players.
- **No auth at all.** Anyone on the Wi-Fi can control it ([RoseSecurity notes](https://github.com/RoseSecurity/Abusing-Roku-APIs)). Fine for the app, but nothing to store.
- Open: does `/query/media-player` report reliably for every app (many apps return `none`)? Show "Playing" only when it says so.
