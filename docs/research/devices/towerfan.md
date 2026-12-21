# Tower and pedestal fans with oscillation and modes (research)

Slug: `towerfan`. Transport: IR. Checked 2026-12-21.

## What it is

A floor fan, either a tall tower or a pedestal fan on a stand, sold with a small IR remote.
The remote has a handful of keys: Power, Speed, Oscillate (also called Swing, Rotate or Turn), Mode (Normal, Natural, Sleep), Timer, and sometimes Ion, Light or Cool (on air coolers).

Brands that matter in India: Havells, Usha, Bajaj, Crompton, Orient, Polar and V-Guard for pedestal and tower fans; Honeywell, Lifelong and Atomberg for remote-controlled BLDC pedestal fans; Symphony for air coolers with the same kind of remote.
Xiaomi, Smartmi and Dreame sell Wi-Fi tower fans in India too, but those are reached through the Mi Home cloud (see Transports).

## Transports

- **IR (main).** Every remote-controlled tower or pedestal fan in this class has an IR receiver at 38 kHz. In the Flipper-IRDB `Fans` folder, 163 fan files hold 241 parsed signals (156 NEC, 85 NECext) and 750 raw ones ([Flipper-IRDB/Fans](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Fans); counted from a clone).
- **Symphony / SM5021 (12-bit) IR.** Many cheap fan remotes use the SamHop SM5021 encoder. IRremoteESP8266 decodes and sends it as `SYMPHONY` and lists Symphony air coolers and SilverCrest tower fans ([ir_Symphony.cpp](https://github.com/crankyoldgit/IRremoteESP8266/blob/master/src/ir_Symphony.cpp)). The Honeywell HO-5500RE file in Flipper-IRDB has the same 1270/410 µs timing ([file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Fans/Honeywell/Honeywell_HO-5500RE.ir)).
- **Wi-Fi (not offered).** Xiaomi and Dreame fans speak miIO on the LAN, which python-miio supports, but every call needs a 32-character token that only the Mi Home cloud hands out ([python-miio](https://github.com/rytilahti/python-miio)). So the local path depends on a cloud step. Not in scope.
- **Bluetooth:** none found for this class.

## Candidate repos

| Repo                                                                            | License            | Stars       | Last commit | Language      | What it covers                                                                                                                                                               |
| ------------------------------------------------------------------------------- | ------------------ | ----------- | ----------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB)               | CC0-1.0            | not checked | 2026-12-08  | `.ir` text    | 163 fan remotes: Honeywell (9), Lasko (8), Dreo (4), KDK (2), Atomberg (1), Seville Classics, SilverCrest, Co-Tech tower fans and more. Power, Speed, Osc, Mode, Timer keys. |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266) | LGPL-2.1           | not checked | not checked | C++           | `SYMPHONY` 12-bit encoder and known fan codes (0x581 power, 0x582 speed, 0x588 timer, 0x590 osc). NEC encoder.                                                               |
| [smartHomeHub/SmartIR](https://github.com/smartHomeHub/SmartIR)                 | MIT                | not checked | not checked | Python + JSON | `codes/fan/*.json`: Broadlink base64 codes for fans with `speed`, `oscillate` and `off` keys (e.g. Argo `1180.json`, Mitsubishi `1220.json`). Few Indian brands.             |
| [probonopd/irdb](https://github.com/probonopd/irdb)                             | public domain data | not checked | not checked | CSV           | NEC device/subdevice/function tables; some generic fans.                                                                                                                     |
| [rytilahti/python-miio](https://github.com/rytilahti/python-miio)               | GPL-3.0            | not checked | not checked | Python        | Xiaomi/Dreame tower fans over miIO. Reference only (GPL, and the token needs the cloud).                                                                                     |

The GitHub API was not enabled for these repos in this session, so stars and last commits are not checked, except Flipper-IRDB (last commit read from a clone). Licenses were read from each repo's LICENSE file, except probonopd/irdb.

## Recommended source

Flipper-IRDB for the code sets. It is CC0, so the app can copy codes into its catalogue with no attribution problem, and it has more real tower-fan remotes than any other source.
Use its parsed NEC/NECext entries as they are, and convert raw entries to pulse arrays as the existing IR catalogue does.
For SM5021 remotes, the 12-bit timing is documented in IRremoteESP8266; if the encoder is ported, it goes under `src/ir/lgpl/` (LGPL-2.1).
SmartIR (MIT) is a second source for a few brands.

Gap: no Havells, Usha, Bajaj, Crompton or Orient tower fan file was found in any of these. Phone IR blasters only send, so the app cannot learn a remote. These brands stay "No codes yet" until someone captures them (Flipper, Broadlink or an IR receiver).

## Protocol sketch

- **Discovery:** none. The user picks the brand, then tests remotes one by one, as for the existing fan.
- **Pairing/auth:** none. Point the phone at the fan.
- **Commands:** almost all tower fan remotes send _keys_, not state:
  - `Power` toggles on and off (a few remotes have separate On and Off).
  - `Speed` steps 1 → 2 → 3 → 1 (some have `Speed up` / `Speed down`, a few have direct 1, 2, 3 keys).
  - `Osc` toggles oscillation.
  - `Mode` cycles Normal → Natural → Sleep.
  - `Timer` steps 0.5 h or 1 h at a time, up to 7.5 h or 8 h.
  - Extras on some models: Ion, Light/Display, Cool (air coolers).
    Example, Co-Tech tower fan, NEC address 0x30: Power 0x97, Mode 0x87, Speed 0x86, Timer 0x9C, Osc 0x95 ([file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Fans/Co_Tech/CO_TECH_towerfan.ir)).
- **State read-back:** none. IR is one way, and because the keys toggle or cycle, the app cannot even keep a reliable guess: a press from the fan's own remote, or a missed press, puts it out of step. The screen must show keys and what was last sent, and leave state to the fan's own panel lights.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'towerfan';
// Link: reuse { kind: 'ir'; remoteId: string }, e.g. 'honeywell-towerfan/ho5500'.

/** A key on a tower or pedestal fan remote. Most toggle or cycle on the fan. */
export type TowerFanKey =
  | 'power'
  | 'on'
  | 'off'
  | 'speed'
  | 'speedUp'
  | 'speedDown'
  | 'speed1'
  | 'speed2'
  | 'speed3'
  | 'osc'
  | 'mode'
  | 'timer'
  | 'ion'
  | 'light';

export type Command =
  /* ...existing... */
  { kind: 'towerfan.key'; key: TowerFanKey };

/** No read-back: only what this phone last sent, for the status line. */
export interface TowerFanLastSent {
  key: TowerFanKey;
  at: number; // ms since epoch
}

export interface Capabilities {
  /* ...existing... */
  /** The keys this remote has, in the order to show them. */
  towerFanKeys?: TowerFanKey[];
}
```

`isIdempotent` stays false for `towerfan.key` (except `on`, `off` and `speedN`), so the hub never repeats a toggle on a timeout.
The IR `LinkDriver` already fits: `supports()` checks the key is in the remote's code set, `send()` fires it, no `observe()`.

## Risks and open questions

- No codes for the biggest Indian brands (Havells, Usha, Bajaj, Crompton, Orient). Needs captures before launch.
- Toggle keys: if the user presses Power while the fan is off and out of sight, they cannot tell what happened. The screen says so.
- Many Flipper-IRDB files are raw captures with a few repeats; a raw-to-pulse import must keep one frame and drop noise.
- The Speed key cycles 1-2-3 on some fans and 1-2-3-4-5-6-7-8 on others; the app does not need to know, since it shows no level.
- Should the existing `fan` kind (Atomberg, discrete keys) and `towerfan` share one screen? Kept apart here because the fan screen shows a speed level and this one cannot.
