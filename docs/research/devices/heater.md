# Room heater

Researched 2026-12-21. Proposed only: nothing here is in `src/` yet.

## What it is, and which brands matter in India

A plug-in electric room heater: oil-filled radiators (OFR), fan heaters, PTC/ceramic heaters, halogen and quartz heaters.
The big brands sold in India are Havells, Bajaj, Orient, Usha, Morphy Richards and Philips.

- Most Indian heaters have knobs only. Bajaj Majesty RH11F lists "Remote Control: No" ([Reliance Digital](https://www.reliancedigital.in/product/bajaj-majesty-rh11f-pl-oil-filled-heater-radiator)); Bajaj Vienna 9 fin does not mention a remote ([Reliance Digital](https://www.reliancedigital.in/bajaj-vienna-9-fins-oil-filled-radiator-2400-w/p/494227217)).
- The "Digi" OFRs have an IR remote. Havells OFR 11 and 13 Wave Fins 2500 W ship with "1N Remote" ([OFR 11](https://www.reliancedigital.in/product/havells-ofr-11-wave-fins-2500-w-digi-radiators-black-lkcqtr), [OFR 13](https://www.reliancedigital.in/product/havells-ofr-13-wave-fins-2500-w-digi-radiators-black-lkh5i2)). Other Havells models have no remote.
- A few are Wi-Fi. Havells Vlamo-i 10 fin runs from the Havells Digi Tap app, Alexa or Google Assistant ([Havells](https://havells.com/ghrofcwk250.html)). That is a vendor cloud app.
- Imported and online-only Wi-Fi heaters are very often Tuya modules ("Smart Life" app). tuya-local lists 133 heater configs ([tuya-local devices](https://github.com/make-all/tuya-local/tree/main/custom_components/tuya_local/devices)).

## Transports

| Transport                             | Who                                                                                    | Local?                                           | State read-back |
| ------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------- |
| IR, 38 kHz                            | Remote-equipped heaters (Havells Digi OFR, most fan and ceramic heaters with a remote) | Yes, phone IR blaster                            | No              |
| Wi-Fi, Tuya local protocol (TCP 6668) | Tuya-based heaters                                                                     | Yes, but needs the device's local key            | Yes             |
| Wi-Fi, Havells Digi Tap               | Havells Vlamo-i                                                                        | No: vendor cloud only, no public local API found | Cloud only      |

## Candidate repos

Stars and last commit could not be read through the GitHub API from this session (access refused). Last commit dates below are from shallow clones on 2026-12-21.

| Repo                                                                            | License             | Stars                        | Last commit | Language            | What it covers                                                                                                                               |
| ------------------------------------------------------------------------------- | ------------------- | ---------------------------- | ----------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB)               | CC0-1.0             | not read (well known, large) | 2026-12-08  | Flipper `.ir` files | `Heaters/`: 37 heater remotes (Lasko, Honeywell, DeLonghi, Dreo, Vornado and more). No Indian brand.                                         |
| [make-all/tuya-local](https://github.com/make-all/tuya-local)                   | MIT                 | not read                     | 2026-12-21  | Python + YAML       | Local Tuya control for Home Assistant; 133 heater device files mapping data points (DPs) to power, setpoint, room temp, preset, lock, timer. |
| [jasonacox/tinytuya](https://github.com/jasonacox/tinytuya)                     | MIT                 | not read                     | not read    | Python              | Tuya local protocol 3.1 to 3.5: discovery, session keys, get/set DPs.                                                                        |
| [rospogrigio/localtuya](https://github.com/rospogrigio/localtuya)               | GPL-3.0             | not read                     | not read    | Python              | Same idea as tuya-local. GPL: reference only.                                                                                                |
| [probonopd/irdb](https://github.com/probonopd/irdb)                             | see repo LICENSE.md | not read                     | 2026-12-20  | CSV                 | No heater files (only "Theater" matches for "heat").                                                                                         |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266) | LGPL-2.1            | not read                     | not read    | C++                 | AC and TV protocols. No room-heater protocol.                                                                                                |

## Recommended source

- **IR: Flipper-IRDB `Heaters/`** (CC0, so codes can be copied). It has real captures and the button set heaters share. Example: Dreo has POWER, Heat_up, Heat_down, Mode, MUTE, Rotate, Timer ([file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Heaters/Dreo/Dreo_Heater.ir)); DeLonghi has Power, Mode, Temp_up, Temp_dn, Rotation, Eco_mode ([file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Heaters/DeLonghi/Delonghi_heater.ir)); an oil-filled heater has POWER, TEMP+, TEMP-, TIMER, MODE ([file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Heaters/KopBeauAireplus/Digital_Oil_Filled_Heater.ir)). Indian brands (Havells, Orient, Usha) are missing, so their codes would have to be captured from real remotes and contributed.
- **Wi-Fi: tuya-local** (MIT) for the DP maps, with **tinytuya** (MIT) as the protocol reference. Both are maintained and permissive.

## Protocol sketch

### IR

- Carrier 38 kHz, stored as raw timings. The Dreo file is a 12-bit pulse-distance frame (about 1300/400 µs and 430/1240 µs marks and spaces) repeated with about 7-9 ms gaps, the usual cheap remote-encoder pattern ([Dreo file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Heaters/Dreo/Dreo_Heater.ir)).
- Discovery and pairing: none. The user picks a brand, then the existing IR test walks code sets.
- Commands are **keys, not states**: Power toggles, Temp+/- step, Mode and Timer cycle. The app cannot know whether the heater is on, which level it is at, or the set temperature. So the UI is a key pad, like the TV keys, never a dial.
- Read-back: none.

### Wi-Fi (Tuya)

- Discovery: the device broadcasts on UDP 6666 (3.1) or 6667 (3.3+, encrypted with a fixed, public key) with its id, IP and version ([tinytuya](https://github.com/jasonacox/tinytuya)).
- Pairing: every device has a 16-byte **local key**. It is set when the vendor app adds the device to the cloud, and the usual way to read it is the Tuya IoT cloud API (`tinytuya wizard`) ([tinytuya README](https://github.com/jasonacox/tinytuya#setup-wizard---getting-local-keys)). That breaks the app's no-cloud rule. A user-pasted key is the only local route.
- Control: TCP 6668, AES-128 with the local key (3.4/3.5 add a session-key handshake). Set and get DPs as JSON.
- Typical heater DPs (Kogan panel heater): 7 power (bool), 2 setpoint 15-35 °C, 3 room temperature, 4 preset Low/High, 6 child lock, 8 timer minutes 0-1440 ([kogan_kahtp_heater.yaml](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/kogan_kahtp_heater.yaml)). DP numbers differ per model, so a per-model map is needed.
- Read-back: yes, the device pushes status on change.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'heater';
export type LinkKind = /* existing */ | 'tuya';

// IR reuses { kind: 'ir'; remoteId: 'flipper/heaters/delonghi' }.
// Tuya local; localKeyRef points into secure storage, like clientKeyRef.
| { kind: 'tuya'; devId: string; host: string; version: '3.3' | '3.4' | '3.5'; localKeyRef: string; dpMap: string }

/** IR heaters take keys: the app never knows their state. */
export type HeaterKey = 'power' | 'tempUp' | 'tempDown' | 'mode' | 'oscillate' | 'timer' | 'eco';

export interface HeaterState {   // Wi-Fi only
  power: boolean;
  setpoint?: number;             // °C
  level?: 'low' | 'high' | 'eco';
  childLock?: boolean;
  timerMin?: number;             // 0 = off
}

| { kind: 'heater.key'; key: HeaterKey }      // IR
| { kind: 'heater.set'; state: HeaterState }  // Tuya

// Reported:
| { kind: 'heater'; state: HeaterState; roomTemp?: number }

// Capabilities: heaterKeys?: HeaterKey[]  (which keys this remote has)
```

The IR driver's `supports()` returns true only for `heater.key` with a key in the code set. `capabilities()` lists the keys the remote has, so the screen hides keys the heater lacks. A Tuya driver would add `observe()`.

## Risks and open questions

- **No Indian code sets.** Havells, Orient, Usha and Morphy Richards remotes are not in Flipper-IRDB or probonopd/irdb. Phones cannot learn IR, so codes need a capture with a Flipper or an IR receiver before launch.
- **Toggle power.** Power is one key; sending it twice turns the heater off again. The IR test must tell the user to press Test once more to undo.
- **Safety.** A heater is a fire risk. The app should never offer a "turn on" schedule over IR, and timers should use the heater's own Timer key.
- **Tuya local key needs the cloud** once. Not offered until there is a way that stays local (user-pasted key is possible but hard to explain).
- **Havells Digi Tap** is cloud only, so it is not offered.
- Stars and recent activity of tinytuya, localtuya and IRremoteESP8266 were not verified this session.
