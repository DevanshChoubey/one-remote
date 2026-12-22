# Matter lights (bulbs, battens, strips that carry the Matter logo)

Status: research only. No app code yet.

## What it is

A Matter light is any bulb, strip or panel certified for Matter. Matter is an open, local smart
home standard from the Connectivity Standards Alliance. The light talks over the home Wi-Fi or over
Thread, and any certified controller can drive it with no vendor cloud
([connectedhomeip README](https://github.com/project-chip/connectedhomeip)).

The app already ships a Matter controller for the Panasonic AC (matter.js 0.18, see
`package.json` and `src/matter/`). A light is the same stack with three different clusters.

Device types a light can be (Matter Device Library; also listed in matter.js
`@matter/node` device types):

| Device type             | Id     | Clusters that matter here                                                     |
| ----------------------- | ------ | ----------------------------------------------------------------------------- |
| On/Off Light            | 0x0100 | On/Off                                                                        |
| Dimmable Light          | 0x0101 | On/Off, Level Control                                                         |
| Color Temperature Light | 0x010C | On/Off, Level Control, Color Control (colour temperature only)                |
| Extended Color Light    | 0x010D | On/Off, Level Control, Color Control (hue/saturation, xy, colour temperature) |

Brands that matter in India:

- **TP-Link Tapo** sells Matter bulbs (for example the L535B, "Matter-Certified", set up through the
  Tapo app over Bluetooth or through any Matter app that scans the code)
  ([tapo.com L535B](https://tapo.com/au/product/tapo-l535b-smart-light-bulb),
  [TP-Link community](https://community.tp-link.com/en/smart-home/forum/topic/644942)).
  We found the listings on the global and AU sites; India availability is not confirmed.
- **Philips WiZ** and **Wipro**: the bulbs sold in India today are plain Wi-Fi bulbs with no Matter
  mention in the listings we found
  ([Philips launch](https://www.digit.in/press-release/general/philips-smart-wi-fi-led-bulb-launched-in-india-50519.html),
  [Wipro NS9400 listing](https://www.reliancedigital.in/product/wipro-9-watts-b22-wi-fi-smart-led-bulb-with-16-million-colours-music-sync-amazon-alexa-and-google-assistant-ns9400-kudxbs)).
  WiZ has its own local API; see `docs/research/devices/wiz.md`.
- **Philips Hue Bridge**, **Nanoleaf**, **Aqara**, **Eve** sell Matter lights or bridges abroad;
  they reach India mostly as imports. Home Assistant's Matter light code carries quirks for many of
  them ([HA matter/light.py](https://github.com/home-assistant/core/blob/dev/homeassistant/components/matter/light.py)).

Plain answer: Matter lights are still rare on Indian shelves. The value of this kind is that **one
driver covers every brand** once they ship.

## Transports

| Transport                          | Local?                              | Notes                                                                                                                                                                                                                   |
| ---------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Matter over Wi-Fi (IPv6, UDP 5540) | Yes                                 | What the app already uses for the AC.                                                                                                                                                                                   |
| Matter over Thread                 | Yes, through a Thread border router | The phone talks IPv6 to the light via a border router (Google Nest Hub, Apple TV, HomePod mini, some routers). Without one, a Thread light is out of reach.                                                             |
| Bluetooth LE                       | Setup only                          | Used to commission a brand-new light and give it Wi-Fi or Thread credentials. The app's matter.js setup today only commissions devices already on the IP network (`onIpNetwork: true` in `src/matter/native/stack.ts`). |
| Vendor cloud (Tapo, Hue, WiZ apps) | No                                  | Not used. Not needed.                                                                                                                                                                                                   |

## Candidate repos

Checked 2026-12-21. Licences read from each repo's LICENSE file. Stars and last commit could not be
read: the shared GitHub API quota was exhausted (HTTP 403 rate limit) during this run, so they are
marked "n/c" (not checked).

| Repo                                                                                                                              | License    | Stars     | Last commit            | Language   | Covers                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------- | ---------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| [project-chip/matter.js](https://github.com/project-chip/matter.js)                                                               | Apache-2.0 | n/c       | active (0.18.0 in app) | TypeScript | Controller, commissioning, OnOff / LevelControl / ColorControl client, subscriptions. Already a dependency.               |
| [project-chip/connectedhomeip](https://github.com/project-chip/connectedhomeip)                                                   | Apache-2.0 | n/c       | active                 | C++        | Reference SDK, cluster XML, `chip-tool`, lighting-app example. The spec in code.                                          |
| [home-assistant/core `matter/light.py`](https://github.com/home-assistant/core/blob/dev/homeassistant/components/matter/light.py) | Apache-2.0 | (HA core) | active                 | Python     | How a mature controller maps Matter lights: level range, colour modes, mireds, a transition blocklist for buggy firmware. |
| [home-assistant-libs/python-matter-server](https://github.com/home-assistant-libs/python-matter-server)                           | Apache-2.0 | n/c       | active                 | Python     | The controller server HA uses (on the CHIP SDK).                                                                          |
| [Luligu/matterbridge](https://github.com/Luligu/matterbridge)                                                                     | Apache-2.0 | n/c       | active                 | TypeScript | Bridges other lights into Matter; good matter.js examples for light device types.                                         |
| [espressif/esp-matter](https://github.com/espressif/esp-matter)                                                                   | Apache-2.0 | n/c       | active                 | C          | Firmware many Matter bulbs run; explains real-world quirks.                                                               |
| [PcFerreira/ESP32-NeoPixel-Matter-Light](https://github.com/PcFerreira/ESP32-NeoPixel-Matter-Light)                               | MIT        | 4         | 2025-07-15             | C++        | Hobby light; useful only as a test device.                                                                                |

No GPL code is needed.

## Recommended source

**matter.js** (Apache-2.0). It is already in the app, it is the official TypeScript implementation
from the Matter project, and its controller exposes typed clients for `OnOff`, `LevelControl` and
`ColorControl` (see `node_modules/@matter/types/dist/esm/clusters/on-off.d.ts`,
`level-control.d.ts`, `color-control.d.ts`). Use **Home Assistant's `matter/light.py`** (Apache-2.0)
as the behaviour reference for capability detection and quirks.

## Protocol sketch

1. **Discovery.** Commissionable lights advertise `_matterc._udp` over DNS-SD; commissioned ones
   advertise `_matter._tcp`. Same as the AC path in `src/matter/native/stack.ts`.
2. **Pairing.** The user scans the Matter QR code (`MT:...`) or types the 11-digit code. Two cases:
   - Light already in another app (Tapo, Google Home, Apple Home, Hue): open its pairing window there
     ("Share with other apps" / "Turn on pairing mode"), which gives a fresh code. The app
     commissions over IP. This is what the app supports today (multi-admin).
   - Brand-new light: needs Bluetooth LE commissioning plus Wi-Fi or Thread credentials. Not in the
     app yet; the mock tells the user to set it up in its own app first.
3. **Commands** (all in [connectedhomeip cluster XML](https://github.com/project-chip/connectedhomeip/tree/master/src/app/zap-templates/zcl/data-model/chip)):
   - On/Off 0x0006: `On`, `Off`, `Toggle`.
   - Level Control 0x0008: `MoveToLevelWithOnOff(level 1..254, transitionTime in 0.1 s)`.
     Respect `MinLevel`/`MaxLevel` ([HA `_level_range`](https://github.com/home-assistant/core/blob/dev/homeassistant/components/matter/light.py)).
   - Color Control 0x0300: `MoveToColorTemperature(mireds)`, `MoveToHueAndSaturation`,
     `MoveToColor(x, y)`. `ColorCapabilities` says which ones the light takes;
     `ColorTempPhysicalMinMireds`/`MaxMireds` give the white range.
4. **State read-back.** Subscribe to `OnOff.OnOff`, `LevelControl.CurrentLevel`,
   `ColorControl.ColorMode`, `ColorTemperatureMireds`, `CurrentHue`, `CurrentSaturation`,
   `CurrentX/Y`. Real state, pushed on every change, the same way the AC driver observes.
5. **Removal.** `RemoveFabric`, as `forget()` already does for the AC.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
// Link: reuse { kind: 'matter'; nodeId: string } - no new link kind needed.

export interface LightState {
  power: boolean;
  /** 1..100 percent, mapped to the light's MinLevel..MaxLevel. Missing on on/off-only lights. */
  level?: number;
  /** Colour temperature in kelvin, when the light is in white mode. */
  kelvin?: number;
  /** Hue 0..360 and saturation 0..100, when the light is in colour mode. */
  hue?: number;
  sat?: number;
  mode?: 'white' | 'color';
}

export type Command =
  /* ...existing... */
  { kind: 'light.set'; state: LightState }; // idempotent: add to isIdempotent()

export type Reported = /* ...existing... */ { kind: 'light'; state: LightState };

export interface LightCaps {
  dim: boolean; // has Level Control
  white?: { minKelvin: number; maxKelvin: number }; // ColorControl CT feature
  color: boolean; // ColorControl HS or XY feature
}
// Capabilities gains `light?: LightCaps`.
```

The driver lives beside the AC one in `src/matter/`: `info()` reads the device type and the three
clusters' feature maps, `toWrites()` turns a `LightState` into commands, `observe()` subscribes.

## Risks and open questions

- **Bluetooth commissioning.** Out-of-the-box lights need BLE. Until the app adds it, users must
  set the light up in another app first. Is that acceptable for v1?
- **Thread.** Thread lights need a border router; many Indian homes have none.
- **India availability.** We found no India listing that confirms a Matter bulb (search above). This
  kind may serve few users at first.
- **Firmware quirks.** HA keeps a transition blocklist for Matter 1.0 lights that mishandle
  `transitionTime` ([light.py](https://github.com/home-assistant/core/blob/dev/homeassistant/components/matter/light.py)); send transition 0 by default.
- **Groups and scenes.** Matter has Groups and Scenes clusters; out of scope for v1.
- Stars and last-commit dates in the table were not read (API rate limit).
