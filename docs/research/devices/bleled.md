# Bluetooth LED strips (ELK-BLEDOM, Triones, Happy Lighting)

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

Cheap RGB LED strips, bulbs and light bars with a small Bluetooth LE controller box. They have no
brand of their own: the same few controller chips are sold under many names. The box usually comes
with a 24- or 44-key IR remote too. The phone app named on the box tells you the family:

| Family                              | Advertised name starts with                                                       | Vendor app                                                                                                                                                                                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ELK / MELK ("ELK-BLEDOM")           | `ELK-BLEDOM`, `ELK-BLEDOB`, `ELK-BLEDDM`, `ELK-BTC`, `MELK-`, `LEDBLE`, `XROCKER` | duoCo Strip, Lotus Lantern, Lotus Lamp X ([elkbledom README](https://github.com/dave-code-ruiz/elkbledom/blob/main/README.md), [models.json](https://github.com/dave-code-ruiz/elkbledom/blob/main/custom_components/elkbledom/models.json)) |
| Triones / Zengge ("Happy Lighting") | `Triones`, `LEDBlue`, `QHM`, `Dream~`, `LEDnet` (not `LEDnetWF`), `BLE-LED`, `AP` | Happy Lighting ([HA led_ble docs](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/led_ble.markdown), [led-ble README](https://github.com/Bluetooth-Devices/led-ble/blob/main/README.md))               |

India: these strips sell in large numbers on Amazon.in and Flipkart under many unbranded or
store-brand names. We found no source that names the market leaders in India, so we key on the
advertised name and the app on the box, not the brand (open question below). Home Assistant lists
brands on the Triones side such as SUPERNIGHT, Magic Blue, Happy Lighting, Zengge and Triones
([HA led_ble docs](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/led_ble.markdown)).

Not in scope here: Govee (own protocol, see [govee.md](govee.md)) and `LEDnetWF` Wi-Fi/BLE combos
([8none1/lednetwf_ble](https://github.com/8none1/lednetwf_ble)).

## Transports

| Transport                                                      | Local? | Notes                                                                                                                                                   |
| -------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BLE GATT write (ELK: service `fff0`, write `fff3`)             | Yes    | No pairing, no PIN. One phone at a time. ([models.json](https://github.com/dave-code-ruiz/elkbledom/blob/main/custom_components/elkbledom/models.json)) |
| BLE GATT write + notify (Triones: write `ffd9`, notify `ffd4`) | Yes    | Answers a state query. ([led-ble const.py](https://github.com/Bluetooth-Devices/led-ble/blob/main/src/led_ble/const.py))                                |
| IR remote in the box                                           | Yes    | Out of scope: no code set checked here.                                                                                                                 |
| Cloud                                                          | No     | These controllers have no cloud. Nothing to avoid.                                                                                                      |

## Candidate repos

| Repo                                                                                                                        | License    | Stars | Last push  | Language | Covers                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------- | ---------- | ----- | ---------- | -------- | --------------------------------------------------------------------------------------------------------------------- |
| [dave-code-ruiz/elkbledom](https://github.com/dave-code-ruiz/elkbledom)                                                     | MIT        | 233   | 2026-12-13 | Python   | ELK, MELK, LEDBLE, XROCKER: per-model UUIDs and byte frames in `models.json`, handshakes, effects, speed, colour temp |
| [Bluetooth-Devices/led-ble](https://github.com/Bluetooth-Devices/led-ble)                                                   | Apache-2.0 | 17    | 2026-12-21 | Python   | Triones, LEDBlue, QHM, Dream: model table, state query and parser; used by HA core `led_ble`                          |
| [sysofwan/ha-triones](https://github.com/sysofwan/ha-triones)                                                               | MIT        | 51    | 2024-11-28 | Python   | Triones / Happy Lighting HA integration; older                                                                        |
| [Aritzherrero4/python-trionesControl](https://github.com/Aritzherrero4/python-trionesControl)                               | MIT        | 10    | 2022-01-02 | Python   | Small, clear Triones frames (on, off, RGB, white, built-in modes)                                                     |
| [FergusInLondon/ELK-BLEDOM](https://github.com/FergusInLondon/ELK-BLEDOM)                                                   | none       | 46    | 2022-01-18 | Go       | ELK protocol notes; no license, read only                                                                             |
| [TheSylex/ELK-BLEDOM-bluetooth-led-strip-controller](https://github.com/TheSylex/ELK-BLEDOM-bluetooth-led-strip-controller) | none       | 63    | 2020-11-07 | Rust     | ELK; no license, read only                                                                                            |
| [arduino12/ble_rgb_led_strip_controller](https://github.com/arduino12/ble_rgb_led_strip_controller)                         | GPL-3.0    | 111   | 2020-03-31 | -        | GPL: reference only, never copy                                                                                       |
| [MikeCoder96/HappyLighting-py](https://github.com/MikeCoder96/HappyLighting-py)                                             | AGPL-3.0   | 26    | 2024-10-19 | Python   | QHM: reference only, never copy                                                                                       |

## Recommended source

Two sources, one per family, both licences fit an MIT app (keep attribution; Apache-2.0 needs its
NOTICE kept):

- **ELK / MELK: dave-code-ruiz/elkbledom (MIT).** Most stars, pushed this month, and its
  [models.json](https://github.com/dave-code-ruiz/elkbledom/blob/main/custom_components/elkbledom/models.json)
  is plain data (name prefix, UUIDs, byte frames) we can port as a JSON table.
- **Triones: Bluetooth-Devices/led-ble (Apache-2.0).** It is the library behind Home Assistant's
  core `led_ble` integration and is maintained (pushed 2026-12-21). It has the model table and the
  state parser ([led_ble.py](https://github.com/Bluetooth-Devices/led-ble/blob/main/src/led_ble/led_ble.py),
  [model_db.py](https://github.com/Bluetooth-Devices/led-ble/blob/main/src/led_ble/model_db.py)).

## Protocol sketch

**Discovery.** BLE scan; match the advertised local name against the prefix tables above. No
bonding. The strip accepts only one central, so the vendor app must be closed
([elkbledom README, troubleshooting](https://github.com/dave-code-ruiz/elkbledom/blob/main/README.md)).

**Pairing / auth.** None for most models. Some MELK models need a "handshake" write right after
connect, defined per model in `models.json`; the classic MELK handshake turns the strip off
([elkbledom.py](https://github.com/dave-code-ruiz/elkbledom/blob/main/custom_components/elkbledom/elkbledom.py)).

**ELK commands** (9 bytes, `7E .. EF`, write to `fff3`; `ELK-BLEDOM` row of
[models.json](https://github.com/dave-code-ruiz/elkbledom/blob/main/custom_components/elkbledom/models.json)):

| Command          | Bytes                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------- |
| On / off         | `7E 04 04 F0 00 01 FF 00 EF` / `7E 04 04 00 00 00 FF 00 EF` (other row: `7E 00 04 ...`) |
| Colour           | `7E 07 05 03 RR GG BB 0A EF`                                                            |
| Brightness 0-100 | `7E 04 01 ii 01 FF 02 01 EF`                                                            |
| Effect           | `7E 07 03 vv 03 FF FF 00 EF`                                                            |
| Effect speed     | `7E 07 02 vv 00 00 00 00 EF`                                                            |
| Colour temp      | `7E 07 05 02 ww cc 00 00 EF`                                                            |

`models.json` has two `ELK-BLEDOM` rows (the `7E 07`/`7E 04` one above and an older `7E 00` one);
how the integration picks between them was not checked (open question). Other ELK models differ in byte 1 or 2 and in the trailing bytes. Writes need a gap:
0.1 s on BLEDOB, 0.3 s on BLEDDM, or the strip drops the second one (same file, `*_SETTLE_TIME`).

**Triones commands** (write to `ffd9`; [trionesControl.py](https://github.com/Aritzherrero4/python-trionesControl/blob/master/trionesControl/trionesControl.py)):
on `CC 23 33`, off `CC 24 33`, colour `56 RR GG BB 00 F0 AA`, white `56 00 00 00 WW 0F AA`,
built-in mode `BB mm ss 44`.

**State read-back.**

- Triones: write `EF 01 77`; the strip notifies on `ffd4` with power (`0x23` = on), mode, pattern,
  speed, R, G, B, W and firmware version ([led_ble.py `_notification_handler`](https://github.com/Bluetooth-Devices/led-ble/blob/main/src/led_ble/led_ble.py)). Real read-back.
- ELK: a query frame exists, but the integration says changes from the IR remote or vendor app are
  not reflected, and BLEDOB notifications are ignored as unreliable. Treat ELK as **write-only**: show
  what this phone last set, never claim it is the strip's state ([README](https://github.com/dave-code-ruiz/elkbledom/blob/main/README.md), [elkbledom.py](https://github.com/dave-code-ruiz/elkbledom/blob/main/custom_components/elkbledom/elkbledom.py)).

## How it fits the model

New kind, new link, one absolute-state command (idempotent, like `fan.set`). It follows the `aer`
pattern: connect per action, let go within seconds.

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'bleled';
export type LinkKind = /* ... */ | 'bleled';

export type BleLedFamily = 'elk' | 'triones';

// in Link:
| { kind: 'bleled'; bleId: string; family: BleLedFamily;
    /** Row in the ported model table, from the advertised name, e.g. 'ELK-BLEDOM'. */
    model: string }

export type BleLedEffect = 'fade' | 'jump' | 'flash';

export interface BleLedState {
  power: boolean;
  /** 0..255 each. */
  rgb: [number, number, number];
  /** 0..100. */
  brightness: number;
  /** Missing: a plain colour. */
  effect?: BleLedEffect;
  /** 1 slow .. 3 fast. */
  effectSpeed?: 1 | 2 | 3;
}

// in Command:
| { kind: 'bleled.set'; state: BleLedState }

// in Reported (Triones only; ELK has no observe()):
| { kind: 'bleled'; state: BleLedState }

// in Capabilities:
/** The strip reports its state (Triones). False: show what this phone last set. */
bleledReadBack?: boolean;
bleledEffects?: BleLedEffect[];
```

`isIdempotent` should include `bleled.set`. The driver maps `effect` to each family's own mode
numbers, from the source tables.

## Risks and open questions

- Which names actually sell in India? Needs a look at Amazon.in listings and boxes.
- ELK has many sub-models with different frames; we must port the whole table and keep it current.
- ELK state is write-only; the IR remote in the box makes the shown state wrong. The UI must say so.
- One connection at a time: the vendor app or another phone blocks us.
- MELK handshakes can switch the strip off on connect.
- Effect numbers differ per family and per model; the three named effects are a safe subset, not
  verified on hardware.
- Apache-2.0 (led-ble) needs its NOTICE and attribution if we port its tables.
