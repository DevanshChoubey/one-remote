# Kitchen chimney / hood (slug `chimney`)

## What it is

A kitchen chimney is the hood over the hob. It has a suction fan (usually 3 speeds, some add a 4th or "boost"), one or two lamps, often an auto-clean cycle (it heats the motor chamber to melt oil) and a delay-off timer.
In India the brands that matter are Elica, Faber, Hindware and Glen (plus Kaff and Sunflame).
Most models are run from touch or gesture buttons on the hood. Some ship a handheld remote, for example the Elica iSmart Glace (1 x remote in the box, [Croma](https://www.croma.com/elica-ismart-glace-fl-hac-60-ltw-nero-60cm-1425m3-hr-ducted-auto-clean-wall-mounted-chimney-with-motion-sensor-control-black-/p/302323)) and the Faber Ellora 3D ([Croma](https://croma.com/faber-ellora-3d-75cm-1400m3-hr-ducted-auto-clean-wall-mounted-chimney-with-baffle-filter-black-/p/306387)). Other models of the same range have no remote ([Flipkart, Elica iSmart 90](https://www.flipkart.com/elica-ismart-5-star-performance-90-cm-chimney-inverter-technology-spot-h4-eds-wall-mounted/p/itm7dbcd44c4dcef)).
Hindware sells an IoT range run from the Hindware Appliances app over Wi-Fi, with Alexa and Google links ([Hindware IoT chimneys](https://hindware.com/c/kitchen-appliances/iot-chimneys)).

## Transports

| Transport                   | Who                                                                                                                                                            | Local?                       | Notes                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------- |
| IR (38 kHz) handheld remote | Elica, Faber, Glen, Hindware models "with remote"                                                                                                              | Yes                          | The only local path. No state comes back.      |
| RF 433 MHz remote           | Some Faber/Franke ceiling hoods ([Bond forum](https://forum.bondhome.io/t/control-franke-faber-ceiling-cooker-hood-case-use-and-remote-control-hex-code/4224)) | No phone can send it         | Out of scope.                                  |
| Hob-to-hood IR (Hob2Hood)   | AEG / Electrolux hobs and hoods                                                                                                                                | Yes                          | Rare in India. Documented and in code (below). |
| Wi-Fi + vendor app          | Hindware IoT (Optimus iPro and others)                                                                                                                         | No: through Hindware's cloud | No public local API found. Not offered.        |
| BLE                         | None found                                                                                                                                                     | -                            | No Indian chimney with a BLE app found.        |

## Candidate sources

GitHub API search was rate-limited during this research (shared account), so stars are not given; the last commit dates come from shallow clones.

| Source                                                                                                     | License  | Last commit        | Language      | What it covers                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------- | -------- | ------------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB) `Miscellaneous/`                         | CC0 1.0  | 2026-12-08         | Flipper `.ir` | Raw captures of 4 hoods: AEG hood, AEG/Electrolux Hob2Hood (light on/off, fan off, speed 1-4), GE range hood (power, light, plus, minus, hi, clock), Berbel Skyline (speeds 0-4, light, timer). No Indian brand. |
| [Arduino-IRremote](https://github.com/Arduino-IRremote/Arduino-IRremote) `examples/ReceiveAndSendHob2Hood` | MIT      | 2026-11-20         | C++           | Hob2Hood timing (725 us unit, raw at 38 kHz), 7 commands: fan 1-4, fan off, light on, light off.                                                                                                                 |
| [alexbelgium/Hob2hood_to_Novy](https://github.com/alexbelgium/Hob2hood_to_Novy)                            | see repo | not checked        | C++           | AEG Hob2Hood hex codes bridged to a Novy hood ([found via search](https://forum.arduino.cc/t/hob2hood-sending-codes/1227714)).                                                                                   |
| [tuxedo0801/Arduino-Hob2Hood](https://github.com/tuxedo0801/Arduino-Hob2Hood)                              | see repo | about 10 years old | C++           | Early Hob2Hood receiver. Stale.                                                                                                                                                                                  |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266)                            | LGPL-2.1 | -                  | C++           | Generic NEC/RC5 send; no hood-specific protocol.                                                                                                                                                                 |
| [probonopd/irdb](https://github.com/probonopd/irdb)                                                        | see repo | -                  | CSV           | No Elica, Faber, Hindware or Glen hood set found.                                                                                                                                                                |

No public IR code set was found for Elica, Faber, Hindware or Glen chimneys ([search summary](https://forum.flipper.net/t/convert-kitchen-extractor-codes-hob2hood-to-use-with-flipper/3918), [LIRC remotes](https://sourceforge.net/p/lirc-remotes/wiki)).

## Recommendation

- Use the app's existing IR catalogue path (`Link { kind: 'ir' }`), with a new `chimney` entry per brand.
- Codes for Indian brands must be captured from real remotes (an IR receiver on an ESP32 or a Flipper, saved as CC0 raw like Flipper-IRDB). Until a brand has codes, the add flow ends at "No codes yet", as the fan flow does today.
- Seed the catalogue format with the CC0 Flipper-IRDB hood files and the MIT Hob2Hood timings, so the driver and test flow can be built before Indian codes arrive.
- Do not add Hindware IoT: it only works through Hindware's cloud. Draw it as "not offered" with the reason.

## Protocol sketch (IR)

- Discovery: none. The user picks the brand, then a test sends one key ("Light") and asks if it changed, like `addIrTest` for fans.
- Pairing: none.
- Commands: almost all chimney remotes send toggles or steps, not absolute state: Power, Speed 1/2/3 (some 4 or Boost), Light, Auto-clean, Timer (delay-off). Hob2Hood is the exception with separate light on / light off and fan off.
- State read-back: none. The app keeps an optimistic "last sent" state and says so ("Sent over IR").
- Carrier 38 kHz; Hob2Hood frames are raw with a 725 us unit ([Arduino-IRremote example](https://github.com/Arduino-IRremote/Arduino-IRremote/tree/master/examples/ReceiveAndSendHob2Hood)).

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'chimney';
// Link: no new kind. Uses { kind: 'ir'; remoteId: 'elica-chimney/glace' }.

export type ChimneySpeed = 0 | 1 | 2 | 3 | 4; // 0 = suction off

/** What this phone last sent. Never read back: IR has no return path. */
export interface ChimneyState {
  power: boolean;
  speed: ChimneySpeed;
  light: boolean;
  /** Delay-off timer in minutes; 0 means off. */
  timerMin: 0 | 1 | 3 | 5 | 10;
}

export type ChimneyKey =
  'power' | 'speed1' | 'speed2' | 'speed3' | 'speed4' | 'boost' | 'light' | 'autoClean' | 'timer';

// Command: key presses, because most remotes only toggle.
//   | { kind: 'chimney.key'; key: ChimneyKey }
// isIdempotent() stays false for it (a repeated Light press undoes itself).

// Capabilities:
//   chimneySpeeds?: 3 | 4;   chimneyAutoClean?: boolean;   chimneyTimer?: boolean;
```

The IR driver's `supports()` returns true for `chimney.key` when the catalogue entry has that key. No `observe()`.

## Risks and open questions

- No Indian brand codes exist in any open database found. Someone has to capture Elica, Faber, Hindware and Glen remotes. Without that, the feature only works for AEG/Electrolux, GE and Berbel hoods.
- Toggle keys (Light, Power) can drift from what the app shows. The UI must not claim to know the hood's state.
- Some remotes may be RF 433 MHz (Faber/Franke ceiling hoods), which phones cannot send.
- Auto-clean heats the hood; sending it by accident is unsafe while cooking. Ask to confirm.
- Hindware IoT is cloud-only as far as public info shows ([Hindware](https://hindware.com/c/kitchen-appliances/iot-chimneys)); whether it uses Tuya under the hood is not confirmed.
