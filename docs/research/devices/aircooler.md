# Air coolers (Symphony, Bajaj, Crompton, Havells)

Researched 2026-12-21 for One Remote's design mock (`s-aircooler`). No app code yet.

## What it is

An air cooler (desert or personal cooler) is a fan that blows through wet pads. A pump keeps the pads wet.
In India the big brands are Symphony, Bajaj, Crompton, Havells, Orient and Kenstar.
Mid and top models ship with a small IR remote. The usual keys are Power, Speed, Cool (pump), Swing, Mode, Timer and sometimes Light or Ion.

A few models have Wi-Fi and a phone app: Bajaj COOL.iNXT ([Bajaj Electricals](https://cool.inxt.bajajelectricals.com/), [Business Standard, 2018](https://www.business-standard.com/article/pti-stories/bajaj-electricals-launches-iot-enabled-air-cooler-118030801046_1.html)), Crompton Optimus IoT, Havells Tuono IoT and Symphony's "i" models such as Storm 70i ([Bajaj Finserv round-up](https://bajajfinserv.in/smart-air-cooler), [Symphony smart coolers](https://shop.symphonylimited.com/pages/llms)).
Bajaj says COOL.iNXT works "from anywhere as long as you are connected to the internet", which means a vendor cloud. We found no documented local API for any of these Wi-Fi models.
The Wi-Fi models also take the IR remote, so IR is the path for every cooler.

## Transports

| Transport  | Local? | Notes                                                                                         |
| ---------- | ------ | --------------------------------------------------------------------------------------------- |
| IR, 38 kHz | Yes    | Every remote-equipped cooler. Keys are toggles and steps, not absolute state. No read-back.   |
| Wi-Fi app  | No     | Vendor cloud only (Bajaj, Crompton, Havells, Symphony "i"). Not offered, by the privacy rule. |
| Bluetooth  | -      | No BLE cooler from these brands found.                                                        |

## Candidate sources

GitHub's API was not reachable from the research session, so stars could not be read. Last commits come from shallow clones on 2026-12-21.

| Source                                                                                                                            | License                                                                             | Stars                      | Last commit | Language | What it covers                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------- | ----------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [crankyoldgit/IRremoteESP8266 `ir_Symphony.cpp`](https://github.com/crankyoldgit/IRremoteESP8266/blob/master/src/ir_Symphony.cpp) | [LGPL-2.1](https://github.com/crankyoldgit/IRremoteESP8266/blob/master/LICENSE.txt) | n/a (about 3k, well known) | maintained  | C++      | The "Symphony" protocol: 12-bit pulse-distance, 38 kHz. Lists **Symphony Air Cooler 3Di** and the SamHop SM5021 encoder chip used in many cooler and fan remotes. Real 3Di captures decode to `0xD90` and `0xD82` ([tests](https://github.com/crankyoldgit/IRremoteESP8266/blob/master/test/ir_Symphony_test.cpp), from [issue 1057](https://github.com/crankyoldgit/IRremoteESP8266/issues/1057)).              |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB)                                                                 | CC0-1.0                                                                             | n/a                        | 2026-12-08  | IR files | Two cooler files: [`ACs/Moretti/Moretti_Air_Cooler.ir`](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/ACs/Moretti/Moretti_Air_Cooler.ir) and [`ACs/Aldi/Easy_Home_Portable_Air_Cooler.ir`](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/ACs/Aldi/Easy_Home_Portable_Air_Cooler.ir). Raw captures; they decode to the same 12-bit Symphony format (address `0xD8x`, one bit per key). No Indian brand. |
| [probonopd/irdb](https://github.com/probonopd/irdb)                                                                               | public domain style                                                                 | n/a                        | -           | CSV      | No air cooler brand from India found.                                                                                                                                                                                                                                                                                                                                                                            |
| [arendst/Tasmota](https://github.com/arendst/Tasmota) IR                                                                          | GPL-3.0                                                                             | n/a                        | -           | C        | Sends `SYMPHONY` through IRremoteESP8266. Reference only.                                                                                                                                                                                                                                                                                                                                                        |

Decoded Flipper-IRDB keys (our decode of the raw timings, 12 bits, MSB first):

| Key          | Moretti | Easy Home (Aldi) |
| ------------ | ------- | ---------------- |
| Power        | `0xD81` | `0xD81`          |
| Speed        | `0xD82` | `0xD90`          |
| Swing        | `0xD90` | `0xD82`          |
| Cool (pump)  | `0xDA0` | `0xDA0`          |
| Timer        | `0xD88` | `0xD84`          |
| Cancel timer | `0xD84` | -                |
| Mode         | -       | `0xD88`          |
| Light        | -       | `0xDC3`          |

The same key is a different code on different remotes. So codes must be tested per model, as the app already does for fans.

## Recommended source

Use the **Symphony protocol from IRremoteESP8266** for the encoder (timings are a handful of constants; port them under `src/ir/lgpl/` with the LGPL notice, as with the AC encoders).
Use **Flipper-IRDB** (CC0) for the first code sets, then grow a catalogue of Indian remotes (Symphony, Bajaj, Crompton, Havells) from user captures.
Why: it is the only open, maintained source that names a Symphony cooler, and its timing matches the CC0 captures.

## Protocol sketch

- Discovery: none. IR has no discovery. The user picks a brand and tests codes.
- Pairing: none. A test step: send Power, ask "did it turn on or off?", then Speed.
- Frame: 38 kHz, 12 bits, MSB first. Bit 1 = 1250 us mark + 400 us space; bit 0 = 400 us mark + 1250 us space. No header. Gap about 6.6 ms. Send 3 or more repeats; real remotes repeat while held ([ir_Symphony.cpp](https://github.com/crankyoldgit/IRremoteESP8266/blob/master/src/ir_Symphony.cpp)).
- Commands: Power (toggle), Speed (cycles low/med/high), Cool or pump (toggle), Swing (toggle), Mode (cycles normal/natural/sleep), Timer (steps 1 h at a time), Light (toggle). Some remotes have Cancel timer.
- State read-back: none. Every key is a toggle or a step. The app can't know the speed, the mode or whether the cooler is on, and can't see the water level. The screen must show keys, not state.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'cooler';

// Link: no new kind. A cooler uses the existing { kind: 'ir'; remoteId: 'symphony-cooler/3di' }.

export type CoolerKey =
  'power' | 'speed' | 'cool' | 'swing' | 'mode' | 'timer' | 'timerOff' | 'light' | 'ion';

export type Command =
  // ...existing
  { kind: 'cooler.key'; key: CoolerKey };

// No CoolerState: nothing is read back and nothing is absolute.
// The IR driver's `supports()` returns true only for keys the chosen remote has.
// The catalogue gets a new Remote variant:
//   { id; kind: 'cooler'; brandId; label; keys: Partial<Record<CoolerKey, number>> } // 12-bit codes
```

The IR `LinkDriver` (`src/ir/driver.ts`) sends one frame per command. No `observe`. `capabilities()` can list the keys the remote has, so the screen hides missing ones.

## Risks and open questions

- No open code sets for Bajaj, Crompton, Havells or Indian Symphony models were found. The first release needs captures (a phone with an IR receiver, or users with a Flipper).
- Some Indian remotes may use NEC rather than the SM5021 format. The app's NEC encoder (`src/ir/nec.ts`) would cover them.
- Toggle keys drift: if someone uses the cooler's own panel, the app's idea of "on" is wrong. So the app shows no on/off state for a cooler.
- Wi-Fi coolers are cloud only; if one turns out to be a Tuya module with a local key, that would need the Tuya cloud to get the key, which the privacy rule rules out.
- Water level and "tank empty" alerts exist only on Wi-Fi models, over the cloud. Not offered.
