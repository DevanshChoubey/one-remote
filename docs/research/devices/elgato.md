# Elgato Key Light (Key Light, Key Light Air, Key Light Mini, Key Light Neo)

Status: research only. No app code yet.

## What it is

The Elgato Key Light family are LED panel lights for video calls and streaming. They have one
white channel: power, brightness and colour temperature. No colour (hue) except the Elgato Light
Strip, which shares the same API and adds hue and saturation
([python-elgato `light()`](https://github.com/frenck/python-elgato/blob/main/src/elgato/elgato.py)).
The Key Light Mini has a battery and reports it over the same API
([models.py](https://github.com/frenck/python-elgato/blob/main/src/elgato/models.py)).

India: Elgato (Corsair) is sold through Amazon India and computer stores. It is a niche,
creator-desk product, not a mass household light. There is no Indian brand on this API.
People who own one usually also own a Stream Deck or use Elgato Control Center.

## Transports

| Transport                         | Local?     | Notes                                                                                                                                     |
| --------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP JSON on port 9123            | Yes        | The only control path. No auth, no pairing, no token ([adamesch API notes](https://github.com/adamesch/elgato-key-light-api)).            |
| mDNS / Bonjour `_elg._tcp.local.` | Yes        | Discovery ([Home Assistant manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/elgato/manifest.json)).     |
| Bluetooth                         | Setup only | Newer lights (Neo, Mini) use Bluetooth only to hand over Wi-Fi in Control Center; not a control path we can rely on. Open question below. |
| Elgato cloud                      | None       | There is no cloud control. Home Assistant classes the integration `local_polling` (same manifest).                                        |
| IR                                | None       | No IR receiver.                                                                                                                           |

So: **local only, fits the privacy rule fully.**

## Candidate repos

Checked 2026-12-21 (GitHub repository search).

| Repo                                                                                                            | License     | Stars  | Last push | Language   | Covers                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------- | ----------- | ------ | --------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| [frenck/python-elgato](https://github.com/frenck/python-elgato)                                                 | MIT         | 38     | 2026-11   | Python     | Full client: lights, settings, accessory-info, identify, restart, battery, power-on behaviour. Used by Home Assistant. |
| [home-assistant/core `elgato`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/elgato) | Apache-2.0  | (core) | 2026-12   | Python     | Discovery via zeroconf `_elg._tcp`, polling, entity model.                                                             |
| [adamesch/elgato-key-light-api](https://github.com/adamesch/elgato-key-light-api)                               | MIT         | 80     | 2024-03   | Docs       | Wireshark-derived API reference: endpoints, fields, ranges.                                                            |
| [jnmau/homebridge-keylights](https://github.com/jnmau/homebridge-keylights)                                     | MIT         | 58     | 2026-09   | TypeScript | HomeKit bridge, Bonjour discovery, TS client. Closest to our stack.                                                    |
| [NickParks/elgato-light-api](https://github.com/NickParks/elgato-light-api)                                     | none stated | 71     | 2024-10   | TypeScript | Node client with Bonjour. No licence, so reference only.                                                               |
| [mdlayher/keylight](https://github.com/mdlayher/keylight)                                                       | MIT         | 33     | 2022-11   | Go         | Small, clean client.                                                                                                   |
| [monadplus/elgato-keylight](https://github.com/monadplus/elgato-keylight)                                       | MIT         | 13     | 2026-07   | Rust       | CLI client.                                                                                                            |

## Recommended source

**frenck/python-elgato** (MIT) for the protocol and ranges: it is maintained, it is what Home
Assistant ships, and it validates every field. Use **jnmau/homebridge-keylights** (MIT) as a
TypeScript reference for discovery and polling. The API is small enough that we write our own
driver (about 100 lines of `fetch`), so nothing needs copying.

## Protocol sketch

Base URL `http://<host>:9123/elgato/`, JSON, no auth
([adamesch](https://github.com/adamesch/elgato-key-light-api)).

- **Discovery**: mDNS `_elg._tcp.local.`; TXT and `GET /elgato/accessory-info` give
  `productName`, `serialNumber`, `displayName`, `firmwareVersion`, `macAddress`, `wifi-info`
  ([models.py](https://github.com/frenck/python-elgato/blob/main/src/elgato/models.py)).
  Fallback: type the IP.
- **Pairing**: none. Anyone on the LAN can control it. The first Wi-Fi setup stays in Elgato
  Control Center.
- **Read state**: `GET /elgato/lights` returns
  `{"numberOfLights":1,"lights":[{"on":1,"brightness":40,"temperature":213}]}`.
- **Set state**: `PUT /elgato/lights` with the same shape and only the fields to change.
  `brightness` 0..100, `temperature` in mireds 143..344 (7000 K .. 2900 K)
  ([python-elgato `light()`](https://github.com/frenck/python-elgato/blob/main/src/elgato/elgato.py)).
  The reply is the new state, so the app reads back after every change.
- **Identify**: `POST /elgato/identify` makes the light blink (same file).
- **Settings**: `GET/PUT /elgato/lights/settings` (power-on behaviour, transition durations).
  Rename: `PUT /elgato/accessory-info` with `displayName`.
- **Battery (Mini)**: `GET /elgato/battery-info`.
- **Live updates**: none pushed; poll `GET /elgato/lights` (Home Assistant polls; `local_polling`).
  Changes made on a Stream Deck or in Control Center show up at the next poll.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'elgato';
export type LinkKind = /* existing */ | 'elgato';

// Link: no secret. `serial` keeps the light when DHCP moves it to a new IP.
| { kind: 'elgato'; host: string; port: number; serial: string; mac?: string }

export interface KeyLightState {
  power: boolean;
  /** 0..100 */
  brightness: number;
  /** Kelvin, 2900..7000. The driver converts to mireds: round(1e6 / kelvin). */
  kelvin: number;
  /** Key Light Mini only. */
  battery?: number;
}

// Command
| { kind: 'elgato.set'; state: Partial<KeyLightState> } // idempotent
| { kind: 'elgato.identify' }                           // not idempotent

// Reported
| { kind: 'elgato'; state: KeyLightState }
```

The driver implements `observe()` by polling `GET /elgato/lights` (every 5 s while the screen is
open), and `capabilities()` sets a kelvin range from `accessory-info.productName`.

## Risks and open questions

- No auth means any LAN client can change it; that is the device's design, not ours to fix.
- Some firmware drops off Wi-Fi in power saving (Mini on battery: `disableWifi` in
  energy-saving settings, [models.py](https://github.com/frenck/python-elgato/blob/main/src/elgato/models.py)).
  The app must show "Can't reach the light" calmly.
- Key Light Neo and newer firmware: not checked whether the kelvin range differs. Read it from
  the device rather than hard-coding.
- iOS needs the local network permission and a Bonjour entry for `_elg._tcp` in Info.plist.
- Small Indian market; worth adding only because the driver is tiny.
