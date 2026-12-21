# Amazon Fire TV stick

Research for a possible One Remote driver. No app code yet.

## What it is

The Fire TV Stick (Lite, HD, 4K, 4K Max) is Amazon's HDMI streaming stick. It runs Fire OS, a fork of Android without Google services. In India it is one of the most common ways to make a non-smart TV smart, and it sits next to Airtel Xstream, Tata Play Binge and Jio boxes. There is one brand: Amazon. Fire TV Edition TVs (Xiaomi Redmi Fire TV, Onida, AmazonBasics) run the same Fire OS and should behave the same, but this is not checked.

The stick's own remote talks to it over Bluetooth LE; it only sends IR to the TV (for TV power and volume through the TV). So **IR cannot control the stick itself**. Volume on the stick goes to the TV over HDMI-CEC.

## Transports

| Transport                                                     | Port                          | Auth                                             | State read-back                                                | Notes                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------- | ----------------------------- | ------------------------------------------------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fire TV local REST API (what Amazon's Fire TV phone app uses) | HTTPS 8080, wake on HTTP 8009 | 4-digit PIN shown on the TV, then a client token | None                                                           | No developer mode needed. Reverse-engineered, not documented by Amazon. Source: [uc-intg-firetv client.py](https://github.com/mase1981/uc-intg-firetv/blob/main/intg_firetv/client.py), [README "No State Feedback"](https://github.com/mase1981/uc-intg-firetv#limitations) |
| ADB over network                                              | TCP 5555                      | RSA key, user taps "Allow" on the TV             | Yes: screen on, awake, current app, volume (through `dumpsys`) | Needs Settings › My Fire TV › Developer options › ADB debugging. Source: [python-androidtv](https://github.com/JeffLIrion/python-androidtv)                                                                                                                                  |
| DIAL                                                          | HTTP 8009                     | None                                             | App running or not                                             | Only launches DIAL apps (Netflix, YouTube) and wakes the REST service. Source: [client.py `wake_up`](https://github.com/mase1981/uc-intg-firetv/blob/main/intg_firetv/client.py)                                                                                             |
| Bluetooth HID                                                 | BLE                           | Bonding                                          | None                                                           | A phone would have to act as a BLE keyboard. Not practical from an Expo app.                                                                                                                                                                                                 |
| Cloud (Alexa)                                                 | –                             | Amazon account                                   | –                                                              | Not allowed by the app's privacy rule. Not needed.                                                                                                                                                                                                                           |

## Candidate repos

| Repo                                                                            | License    | Stars | Last push  | Language | Covers                                                                                                                                  |
| ------------------------------------------------------------------------------- | ---------- | ----- | ---------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| [mase1981/uc-intg-firetv](https://github.com/mase1981/uc-intg-firetv)           | MPL-2.0    | 13    | 2026-12-03 | Python   | Local REST API: PIN pairing, D-pad, home, back, menu, play/pause, scan, app launch by package, text, sleep, DIAL wake. Has a simulator. |
| [JeffLIrion/python-androidtv](https://github.com/JeffLIrion/python-androidtv)   | MIT        | 200   | 2024-11-10 | Python   | ADB: keys, apps, state read-back (the library behind Home Assistant's Android TV / Fire TV integration).                                |
| [JeffLIrion/adb_shell](https://github.com/JeffLIrion/adb_shell)                 | Apache-2.0 | –     | –          | Python   | Pure-Python ADB transport and RSA auth used by python-androidtv.                                                                        |
| [Avithegod2010/TV-Tools](https://github.com/Avithegod2010/TV-Tools)             | MIT        | 91    | 2026-12-19 | Kotlin   | Android app: ADB over Wi-Fi remote for Android TV and Fire TV.                                                                          |
| [ZaneH/firetv-remote](https://github.com/ZaneH/firetv-remote)                   | MIT        | 114   | 2023-07-27 | C / Node | Web remote over ADB. Old.                                                                                                               |
| [happyleavesaoc/python-firetv](https://github.com/happyleavesaoc/python-firetv) | MIT        | –     | archived   | Python   | ADB, superseded by python-androidtv.                                                                                                    |

Star counts and dates are from the GitHub repository search on 2026-12-21. Lines marked – could not be read (API limit).

## Recommendation

Use the **local REST API** as described in uc-intg-firetv, because it needs no developer mode, pairs with a PIN on the TV (the same feel as the existing Android TV pairing), and answers in about 50 ms ([README](https://github.com/mase1981/uc-intg-firetv#features)). The repo is MPL-2.0: file-level copyleft, so do not copy its files into the MIT app; reimplement the protocol from the description below. Offer ADB later as an "advanced" path only if state read-back is wanted, following python-androidtv (MIT).

## Protocol sketch (REST)

All from [client.py](https://github.com/mase1981/uc-intg-firetv/blob/main/intg_firetv/client.py).

- **Discovery.** The repo asks for an IP. Fire TV devices answer DIAL on port 8009 (SSDP). mDNS `_amzn-wplay._tcp` is likely but not checked. Open question.
- **Wake the service.** `POST http://<host>:8009/apps/FireTVRemote` (empty body). A freshly powered stick may have port 8080 stopped until this is sent ([device.py `_probe`](https://github.com/mase1981/uc-intg-firetv/blob/main/intg_firetv/device.py)).
- **Headers.** `X-Api-Key: 0987654321` (a fixed key from Amazon's app), `Content-Type: application/json`; after pairing also `X-Client-Token: <token>`. HTTPS with a self-signed certificate.
- **Pair.** `POST https://<host>:8080/v1/FireTV/pin/display {"friendlyName": "One Remote"}` shows a 4-digit PIN on the TV. `POST /v1/FireTV/pin/verify {"pin": "1234"}` returns `{"description": "<token>"}`. Keep the token.
- **Keys.** `POST /v1/FireTV?action=<a>` with `{"keyActionType": "keyDownUp"}` (or keyDown/keyUp for long press). Actions: `dpad_up`, `dpad_down`, `dpad_left`, `dpad_right`, `select`, `home`, `back`, `backspace`, `menu`, `epg`, `volume_up`, `volume_down`, `mute`, `power`, `sleep` ([device.py](https://github.com/mase1981/uc-intg-firetv/blob/main/intg_firetv/device.py)). Holding Home opens the quick settings.
- **Media.** `POST /v1/media?action=play|pause|scan` (`scan` with `{"direction": "forward"|"back"}`).
- **Apps.** `POST /v1/FireTV/app/<package>` e.g. `com.amazon.avod` (Prime Video), `com.netflix.ninja`.
- **Text.** `POST /v1/FireTV/text {"text": "..."}`.
- **State.** None. HTTP reachability only tells "awake". Some older sticks answer 500 to a key that worked.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'firetv';
export type LinkKind = /* existing */ | 'firetv';

// Link: the token is a secret, kept in secure storage like webOS client keys.
| { kind: 'firetv'; host: string; port: 8080; tokenRef: string; name?: string }

export type FireTvKey = TvKey | 'menu' | 'rewind' | 'forward' | 'backspace' | 'sleep';

// Commands: reuse tv.key and tv.text for the shared keys, add:
| { kind: 'firetv.key'; key: FireTvKey; hold?: boolean }
| { kind: 'firetv.app'; pkg: string }
| { kind: 'firetv.wake' }

// No Reported state from the REST link; `observe` stays undefined.
// Reachability only: the UI shows "Asleep" when 8080 does not answer after a wake.
```

An alternative is to keep `kind: 'tv'` with a `firetv` link, since the screen is a TV remote. A separate kind lets Home show the stick's icon and hide Input, volume read-out and voice, which it does not have. Capabilities: `tv: { inputList: false, text: true, powerOn: true, voice: false }`.

## Risks and open questions

- The REST API is undocumented. Amazon can change the fixed API key or the endpoints in a Fire OS update.
- Which sticks have it. The README names the 4K Max Gen 2; reports for the Lite and older sticks are unknown. ADB is the fallback for those.
- A VPN app on the stick blocks the local API ([README troubleshooting](https://github.com/mase1981/uc-intg-firetv#fire-tv-not-found)).
- Self-signed HTTPS: React Native's fetch will refuse it; the driver needs a native module that pins the certificate on first pair (like the Android TV link's `pinSha256`).
- Discovery: SSDP or mDNS service name needs checking on a real stick.
- Volume and mute only work when the TV honours HDMI-CEC.
