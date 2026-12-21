# LIFX bulbs

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

LIFX makes Wi-Fi colour and white bulbs, strips (Z, Lightstrip, Beam, Neon), tiles and
candles, plus switches. They join the home Wi-Fi directly, with no hub. The official product
list has 194 product ids, from the original LIFX bulb to the 2025 "Ultra Colour 800lm"
([LIFX/products products.json](https://github.com/LIFX/products/blob/master/products.json)).

India: LIFX is a niche, imported brand. We found no LIFX India store or Amazon India listing in
search; the only Indian result was one reseller page ([The Engineer Store](https://www.theengineerstore.in/zh-hant/products/lifx-the-wifi-led-bulb.oembed)).
Expect few users. The brands that matter more in India (Philips WiZ, Wipro, Syska) are in their
own notes (see `wiz.md`).

## Transports

| Transport                         | Local? | Notes                                                                                                                                                                                                                                                                                                         |
| --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LIFX LAN protocol, UDP port 56700 | Yes    | Binary, little-endian. No account, no pairing, no key. Every LIFX Wi-Fi product. ([lifx-protocol-docs README](https://github.com/LIFX/lifx-protocol-docs/blob/master/README.md), [header.md](https://github.com/LIFX/lifx-protocol-docs/blob/master/header.md))                                               |
| Matter                            | Yes    | Only the newer Matter products; existing bulbs will not get Matter by update ([LIFX support](https://support.lifx.com/hc/en-us/articles/34857864915095-Matter-Firmware-Updates-for-LIFX-Devices), [Matter devices](https://www.lifx.com/pages/matter-compatible-devices)). The app already has a Matter link. |
| LIFX cloud HTTP API               | No     | Needs a token. Not used. Not needed.                                                                                                                                                                                                                                                                          |

## Candidate repos

Stars and last push from the GitHub search API on 2026-12-21.

| Repo                                                                                          | License              | Stars         | Last push  | Language   | Covers                                                                                       |
| --------------------------------------------------------------------------------------------- | -------------------- | ------------- | ---------- | ---------- | -------------------------------------------------------------------------------------------- |
| [LIFX/public-protocol](https://github.com/LIFX/public-protocol)                               | none stated          | 18            | 2026-09-10 | YAML       | The official, generated message list (`protocol.yml`): every packet id and field.            |
| [LIFX/lifx-protocol-docs](https://github.com/LIFX/lifx-protocol-docs)                         | LIFX developer terms | 118           | 2016-01-04 | Markdown   | Header, discovery workflow, limits (20 msg/s). Old but still right.                          |
| [LIFX/products](https://github.com/LIFX/products)                                             | none stated          | (not checked) | active     | JSON       | Product id to features: colour, kelvin range, multizone, matrix, HEV, relays.                |
| [mclarkk/lifxlan](https://github.com/mclarkk/lifxlan)                                         | MIT                  | 538           | 2026-09-11 | Python     | Discovery, power, colour, waveforms, multizone, tiles, groups.                               |
| [aiolifx/aiolifx](https://github.com/aiolifx/aiolifx)                                         | MIT                  | 26            | 2026-05-26 | Python     | Async client used by Home Assistant's `lifx` integration.                                    |
| [node-lifx/lifx-lan-client](https://github.com/node-lifx/lifx-lan-client)                     | MIT                  | 42            | 2026-12-14 | JavaScript | Maintained Node client: discovery, packet codec, power, colour, state. Closest to our stack. |
| [MariusRumpf/node-lifx](https://github.com/MariusRumpf/node-lifx)                             | MIT                  | 145           | 2023-01-25 | JavaScript | The original of lifx-lan-client; unmaintained.                                               |
| [futomi/node-lifx-lan](https://github.com/futomi/node-lifx-lan)                               | MIT                  | 68            | 2024-06-27 | JavaScript | Promise-based Node client.                                                                   |
| [eminence/lifx](https://github.com/eminence/lifx)                                             | Apache-2.0           | 23            | 2025-09-13 | Rust       | Codec only.                                                                                  |
| [mab5vot9us9a/WiresharkLIFXDissector](https://github.com/mab5vot9us9a/WiresharkLIFXDissector) | GPL-3.0              | 18            | 2018-02-24 | Lua        | GPL: reference only, never copy.                                                             |

## Recommended source

Write the codec from **LIFX/public-protocol `protocol.yml`** (the vendor's own source of truth),
and port behaviour (retries, source/sequence matching, discovery timing) from
**node-lifx/lifx-lan-client** (MIT, JavaScript, pushed 2026-12-14). MIT matches the app.
Use **LIFX/products** for capabilities by product id (kelvin range, colour or white only).
Check its licence before copying the JSON in; at worst, read it at build time and keep only the
fields we need.

## Protocol sketch

Sources: [header.md](https://github.com/LIFX/lifx-protocol-docs/blob/master/header.md),
[protocol.yml](https://github.com/LIFX/public-protocol/blob/main/protocol.yml).

- **Header (36 bytes)**: size, protocol 1024, `addressable=1`, `tagged`, a 32-bit `source` we pick,
  8-byte `target` (the bulb MAC, or zeros), `ack_required`, `res_required`, `sequence`, packet type.
- **Discovery**: broadcast `DeviceGetService` (2) with `tagged=1`, target zeros, to UDP 56700.
  Each device answers `DeviceStateService` (3) with its MAC in `target` and its UDP port.
  Then unicast with `tagged=0`, `target=MAC`.
- **Identify**: `DeviceGetVersion` (32) gives `product` id -> features in products.json.
  `DeviceGetLabel` (23) gives the name the user set in the LIFX app; `DeviceGetGroup` (51)
  gives its LIFX group (a room hint).
- **Pairing / auth**: none. Any phone on the LAN can control the bulb. The bulb must first be put
  on Wi-Fi with the LIFX app (or Matter commissioning for Matter models).
- **Commands**:
  - `LightSetPower` (117): level 0 or 65535, plus a fade duration in ms.
  - `LightSetColor` (102): HSBK (hue, saturation, brightness 0..65535, kelvin) and duration.
    White = saturation 0 + kelvin; colour = hue + saturation.
  - `LightSetWaveformOptional` (119): breathe/pulse effects. Not needed at first.
  - Strips: `MultiZoneExtendedSetColorZones` (510); tiles: `TileSet64` (715). Out of scope for v1.
- **State read-back**: `LightGet` (101) -> `LightState` (107): HSBK, power, label. Real state, so
  the app can show what the bulb is doing, even if someone changed it from the wall or another app.
  There is no push; poll while the screen is open (for example every 5 s), and after each set.
- **Limits**: at most 20 messages a second to one device
  ([README, Limits](https://github.com/LIFX/lifx-protocol-docs/blob/master/README.md#limits)).
  UDP: use `ack_required` / `res_required` and retry.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
export type LinkKind = /* ... */ | 'lifx';

// A LIFX Wi-Fi light on the home network. No secret: the LAN protocol has no auth.
// `product` is the LIFX product id from DeviceGetVersion, used for capabilities.
| { kind: 'lifx'; mac: string; host: string; port: number; product: number }

/** One shape for every light (LIFX, WiZ ...). Colour and white are exclusive. */
export interface LightState {
  power: boolean;
  /** 1..100 % */
  brightness: number;
  /** Set for white light; kelvin within caps.kelvin. */
  kelvin?: number;
  /** Set for colour: hue 0..359, saturation 0..100. */
  color?: { hue: number; sat: number };
}

export type Command = /* ... */ | { kind: 'light.set'; state: LightState; fadeMs?: number };
export type Reported = /* ... */ | { kind: 'light'; state: LightState };

export interface Capabilities {
  /* ... */
  light?: { color: boolean; kelvin: { min: number; max: number } };
}
```

`light.set` is idempotent (absolute state), so `isIdempotent` should include it. The driver
implements `observe` by polling `LightGet`. The `lifx` driver maps HSBK 0..65535 to the
percent and degree values above.

## Risks and open questions

- India availability is thin; this may be a low-value device for the app's users.
- Matter-only models: do they still answer the LAN protocol? LIFX says its app keeps working
  locally ([LIFX May 2025 update](https://www.lifx.com/blogs/learn/lifx-update-may-2025)) but
  we did not confirm port 56700 on a Matter bulb. If not, they go through the Matter link.
- UDP broadcast on iOS needs the multicast networking entitlement; Android needs a multicast lock
  for reliable discovery. Manual IP entry is the fallback.
- No push: polling costs battery and can race with a user's tap. Poll only while open.
- The vendor's online docs (lan.developer.lifx.com) could not be reached from this session; the
  GitHub copies above were used instead.
- Licence of `LIFX/products` and `LIFX/public-protocol` is not stated in the repos.
