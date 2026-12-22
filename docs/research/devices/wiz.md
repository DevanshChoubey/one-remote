# WiZ bulbs (Philips Smart Wi-Fi LED and other WiZ-based lights)

Status: research only. No app code yet.

## What it is

WiZ is a Wi-Fi lighting platform owned by Signify (Philips). The bulbs talk to the WiZ app over the
home Wi-Fi, with no hub ([Home Assistant WiZ docs](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/wiz.markdown)).
In India the main WiZ brand is Philips Smart Wi-Fi LED (bulbs, batten, strips), set up in the WiZ app.
Home Assistant lists more than 20 other brands on the same platform (Trio, Lutec, Spex, Wofi, AEG ...);
see the same page.

Wipro and Syska: we found no source that says their smart bulbs are WiZ. Neither is on the Home
Assistant list above. Most Wipro Next and Syska smart bulbs are set up in their own apps and are
not WiZ. Treat them as **not WiZ unless the box says "WiZ" or the bulb is set up in the WiZ app**
(open question below).

Device types on the platform (from the module name, [bulblibrary.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/bulblibrary.py)):
`RGB` (colour + tunable white), `TW` (tunable white), `DW` (dimmable only), `SOCKET` (smart plug),
`FANDIM` / `DDTW` (ceiling fan with a light).

## Transports

| Transport                      | Local?                | Notes                                                                                                                                                             |
| ------------------------------ | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UDP JSON on port 38899         | Yes                   | The local API. No account, no pairing on most firmware. [bulb.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/bulb.py)                             |
| UDP push to phone port 38900   | Yes                   | After a `registration`, the bulb sends `syncPilot` on every change. [push_manager.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/push_manager.py) |
| WiZ cloud (app, Alexa, Google) | No                    | Not used. Not needed.                                                                                                                                             |
| Matter                         | Some newer WiZ lights | Not checked here; out of scope for this note.                                                                                                                     |

The local API can be turned off in the WiZ app: Settings, Security, "Allow local" and "Allow all
controls" (older apps: "Allow local communication"). It is on by default
([HA docs, Enable local connectivity](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/wiz.markdown)).

## Candidate repos

Checked 2026-12-21.

| Repo                                                                                                      | License    | Stars     | Last commit | Language   | Covers                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------- | ---------- | --------- | ----------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [sbidy/pywizlight](https://github.com/sbidy/pywizlight)                                                   | MIT        | 565       | 2026-11-04  | Python     | Discovery, get/setPilot, scenes, push, bulb types, signed requests, fans, sockets                                                                                                                          |
| [home-assistant/core `wiz`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/wiz) | Apache-2.0 | (HA core) | active      | Python     | Uses pywizlight 0.6.7; DHCP MAC prefixes `A8BB50`, `D8A011`, `444F8E`, `6C2990`, hostname `wiz_*` ([manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/wiz/manifest.json)) |
| [frejos/openhab-wizlighting](https://github.com/frejos/openhab-wizlighting)                               | EPL-2.0    | 7         | 2024-08-18  | Java       | Older openHAB binding; reference only                                                                                                                                                                      |
| [Chri6s/WizJS](https://github.com/Chri6s/WizJS)                                                           | Apache-2.0 | 1         | 2024-04-17  | JavaScript | Small JS client; unmaintained                                                                                                                                                                              |
| [bharat-1809/wizctl](https://github.com/bharat-1809/wizctl)                                               | MIT        | 2         | 2026-09-12  | Dart       | Small CLI                                                                                                                                                                                                  |
| [superglazkov/WiZ-Control](https://github.com/superglazkov/WiZ-Control)                                   | GPL-3.0    | 2         | 2026-10-21  | TypeScript | GPL: reference only, never copy                                                                                                                                                                            |
| [kek353/philipswizlightcontroller](https://github.com/kek353/philipswizlightcontroller)                   | GPL-3.0    | 18        | 2026-01-26  | Python     | GPL: reference only                                                                                                                                                                                        |

Signify also publishes the WiZ Pro local API docs, linked from the pywizlight README:
<https://docs.pro.wizconnected.com/#introduction>.

## Recommended source

**sbidy/pywizlight** (MIT). It is the library behind Home Assistant's WiZ integration, it is
maintained (commit 2026-11-04), and it covers every part we need: discovery, the command set, the
scene table, bulb types, push state and the new signed requests. MIT matches the app, so the scene
table and parameter ranges can be ported to TypeScript with attribution.

## Protocol sketch

All messages are one JSON object per UDP datagram to the bulb's port 38899; the bulb answers to
the sender ([bulb.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/bulb.py)).

**Discovery.** Broadcast to `255.255.255.255:38899`:
`{"method":"registration","params":{"phoneMac":"AAAAAAAAAAAA","register":false,"phoneIp":"1.2.3.4","id":"1"}}`.
Each bulb answers with its MAC ([discovery.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/discovery.py)).
Then `getSystemConfig` gives `moduleName` (e.g. `ESP01_SHRGB1C_31`), which tells colour/white/dim
([bulblibrary.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/bulblibrary.py)).
`getModelConfig` gives the Kelvin range and minimum dimming on newer firmware.

**Pairing.** None on most firmware. Newer firmware answers with `"env":"pro"` and refuses unsigned
`setPilot` (`-32602`). Those bulbs need the home's `udp_signing_key` (32 hex chars), exported from
the WiZ app as a JSON file; each request then carries `sigTs` and a base64 HMAC-SHA256 of the
`params` JSON. A timestamp older than about a minute is rejected
([README, Signed requests](https://github.com/sbidy/pywizlight/blob/master/README.md#signed-requests-newer-firmware)).

**Commands** (`setPilot` params, [README, Bulb parameters](https://github.com/sbidy/pywizlight/blob/master/README.md#bulb-paramters-udp-raw)):

- `state`: true / false
- `dimming`: 10..100 percent (the library clamps to the bulb's minimum)
- `temp`: Kelvin, typically 2200..6500 (range from `getModelConfig`)
- `r`, `g`, `b` 0..255 plus `c`, `w` (cold / warm white) 0..255
- `sceneId`: 1..36, 40, 1000 (Rhythm) and custom 256..265, named in
  [scenes.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/scenes.py)
  (Ocean, Romance, Sunset, Party, Fireplace, Cozy, Forest, Wake-up, Bedtime, Warm white, Daylight,
  Cool white, Night light, Focus, Relax, TV time, Diwali ...). Tunable-white bulbs only take
  `TW_SCENES`, dimmable-only bulbs only `DW_SCENES`.
- `speed`: 10..200 for dynamic scenes

**State read-back.** `getPilot` returns the same keys plus `rssi`. With `registration`
`register:true` the bulb pushes `syncPilot` to the phone's UDP port 38900, so the app can show the
real state live ([push_manager.py](https://github.com/sbidy/pywizlight/blob/master/pywizlight/push_manager.py)).
A bulb switched off at the wall is simply silent.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
export type LinkKind = /* ... */ | 'wiz';

// A WiZ light on the home network. `signingKeyRef` points at the home's udp_signing_key in secure
// storage; missing for firmware that takes unsigned requests.
| { kind: 'wiz'; mac: string; host: string; module: string; signingKeyRef?: string }

export type LightMode = 'white' | 'colour' | 'scene';
export interface LightState {
  power: boolean;
  /** 10..100 */
  brightness: number;
  mode: LightMode;
  /** Kelvin, when mode is white */
  kelvin?: number;
  /** 0..255 each, when mode is colour */
  rgb?: { r: number; g: number; b: number };
  /** WiZ scene id, when mode is scene */
  sceneId?: number;
  /** 10..200, dynamic scenes only */
  speed?: number;
}

// Command
| { kind: 'light.set'; state: LightState }   // idempotent: add to isIdempotent()

// Reported
| { kind: 'light'; state: LightState; rssi?: number }

// Capabilities
light?: { colour: boolean; kelvin?: { min: number; max: number }; minBrightness: number; scenes: number[] };
```

The driver implements `send` (one `setPilot`), `capabilities` from `moduleName` + `getModelConfig`,
and `observe` from `syncPilot` push with a `getPilot` poll as fallback. It needs a UDP socket
(e.g. `react-native-udp`) and the iOS Local Network permission, like the TV drivers.

## Risks and open questions

- Wipro / Syska: confirm per model whether any of their bulbs are WiZ. If they are Tuya-based they
  need a different (Tuya local) driver, not this one.
- Signed firmware: how common is it in India, and does exporting the key need a WiZ account? The
  export is a one-time step in the WiZ app; the key itself stays on the phone.
- "Allow local" off in the WiZ app makes the bulb ignore us; the app can only say so after a timeout.
- Port 38900 for push may be taken on some phones; then poll `getPilot`.
- Bulbs off at the wall switch drop off Wi-Fi; tell people to leave the switch on.
- DHCP can change the IP; re-find by MAC with a broadcast.
