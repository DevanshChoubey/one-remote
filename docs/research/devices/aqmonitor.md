# Air quality monitor (read-only: PM2.5, CO2, temperature, humidity)

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

A small box with sensors and, usually, a screen. It measures PM2.5 (and often PM10), CO2,
temperature and humidity. It has nothing to control: the app only shows readings.

Brands that matter in India, and how they can be read:

| Brand / model                                                                                         | Sold in India                 | Local path                                                     | Notes                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Qingping Air Monitor Lite (CGDN1), Qingping CO2 Temp RH (CGP22C), Indoor Environment Monitor (CGR1PC) | Amazon.in imports             | **BLE advertisements**, no pairing                             | Parsed by [qingping-ble](https://github.com/Bluetooth-Devices/qingping-ble/blob/main/src/qingping_ble/parser.py); used by Home Assistant's [qingping](https://github.com/home-assistant/core/blob/dev/homeassistant/components/qingping/manifest.json) integration |
| SwitchBot Meter Pro CO2                                                                               | Amazon.in imports             | **BLE advertisements** (CO2, temp, RH; no PM)                  | Parsed by [pySwitchbot `meter.py`](https://github.com/Danielhiversen/pySwitchbot/blob/master/switchbot/adv_parsers/meter.py); vendor doc [SwitchBotAPI-BLE](https://github.com/OpenWonderLabs/SwitchBotAPI-BLE)                                                    |
| AirGradient ONE / Open Air                                                                            | Ships to India; open hardware | **LAN HTTP** `GET /measures/current`, mDNS `_airgradient._tcp` | [python-airgradient](https://github.com/airgradienthq/python-airgradient), HA [manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/airgradient/manifest.json) (`local_polling`)                                                     |
| Xiaomi / Mi PM2.5 monitor, Qingping Air Monitor (Wi-Fi, miio)                                         | Yes (Mi stores)               | LAN miio, but needs a device token                             | Token usually comes from the Xiaomi cloud once. [python-miio](https://github.com/rytilahti/python-miio) is GPL: reference only                                                                                                                                     |
| Prana Air, Airveda, Qubo (Hero) AQI monitors                                                          | Yes, the main Indian brands   | **None found**                                                 | Their apps read from the vendor cloud. We found no open-source local client. Not offered (see Risks)                                                                                                                                                               |

## Transports

| Transport                                                                  | Local? | Notes                                                                                                                                                                                             |
| -------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BLE advertisements (Qingping service data UUID `0xFDCD`)                   | Yes    | Passive scan. No connection, no pairing, no key. HA marks it `"connectable": false` ([manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/qingping/manifest.json)) |
| BLE advertisements (SwitchBot manufacturer id 2409, service data `0xFD3D`) | Yes    | Passive scan ([HA switchbot manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/switchbot/manifest.json))                                                          |
| HTTP on the home Wi-Fi (AirGradient)                                       | Yes    | JSON over plain HTTP, no auth ([airgradient.py](https://github.com/airgradienthq/python-airgradient/blob/main/src/airgradient/airgradient.py))                                                    |
| Vendor cloud (Prana Air, Airveda, Qubo, Qingping+ app, Mi Home)            | No     | Not used. Against the privacy rule                                                                                                                                                                |

## Candidate repos

Last commit from a shallow clone on 2026-12-21. Stars not shown: the GitHub API was rate-limited for this run.

| Repo                                                                                    | License         | Last commit | Language | Covers                                                                                     |
| --------------------------------------------------------------------------------------- | --------------- | ----------- | -------- | ------------------------------------------------------------------------------------------ |
| [Bluetooth-Devices/qingping-ble](https://github.com/Bluetooth-Devices/qingping-ble)     | MIT             | 2026-10-23  | Python   | Qingping advert parser: temp, RH, battery, PM2.5, PM10, CO2, VOC index, noise; model table |
| [Danielhiversen/pySwitchbot](https://github.com/Danielhiversen/pySwitchbot)             | MIT             | 2026-12-07  | Python   | SwitchBot adverts incl. Meter Pro CO2 (`process_wosensorth_c`)                             |
| [OpenWonderLabs/SwitchBotAPI-BLE](https://github.com/OpenWonderLabs/SwitchBotAPI-BLE)   | No license file | 2026-11-20  | Docs     | Vendor's own BLE byte layouts. Read, do not copy text                                      |
| [airgradienthq/python-airgradient](https://github.com/airgradienthq/python-airgradient) | MIT             | 2026-10-15  | Python   | Local HTTP client: measures, config, two API generations                                   |
| [airgradienthq/arduino](https://github.com/airgradienthq/arduino)                       | CC BY-SA 4.0    | 2026-12-02  | C++      | Monitor firmware; defines the local API. Share-alike: reference only                       |
| [Bluetooth-Devices/bthome-ble](https://github.com/Bluetooth-Devices/bthome-ble)         | MIT             | 2026-12-21  | Python   | BTHome v2 adverts (DIY ESPHome / custom-firmware sensors that broadcast PM2.5, CO2)        |
| [Bluetooth-Devices/xiaomi-ble](https://github.com/Bluetooth-Devices/xiaomi-ble)         | Apache-2.0      | 2026-12-11  | Python   | MiBeacon; newer Xiaomi sensors are encrypted and need a bindkey from the cloud             |
| [Bluetooth-Devices/govee-ble](https://github.com/Bluetooth-Devices/govee-ble)           | Apache-2.0      | 2026-10-19  | Python   | Govee adverts (thermo-hygrometers; little AQ)                                              |
| [Bluetooth-Devices/inkbird-ble](https://github.com/Bluetooth-Devices/inkbird-ble)       | MIT             | 2026-08-30  | Python   | Inkbird adverts (IAM-T1 CO2 monitor among others)                                          |
| [theengs/decoder](https://github.com/theengs/decoder)                                   | GPL-3.0         | 2026-12-12  | C++      | Many BLE sensors. GPL: reference only                                                      |
| [rytilahti/python-miio](https://github.com/rytilahti/python-miio)                       | GPL-3.0         | 2026-07-25  | Python   | Xiaomi miio air monitors. GPL: reference only                                              |

## Recommended source

**qingping-ble (MIT)** first, then **pySwitchbot `meter.py` (MIT)** and **python-airgradient (MIT)**.

- Qingping monitors are the most common local-friendly AQ monitors on Amazon.in that report PM2.5
  and CO2 together, and they broadcast in the clear: no pairing, no key, no cloud
  ([parser.py](https://github.com/Bluetooth-Devices/qingping-ble/blob/main/src/qingping_ble/parser.py)).
- The parser is about 200 lines of TLV decoding. MIT matches the app, so it can be ported to
  TypeScript with attribution.
- SwitchBot Meter Pro CO2 and AirGradient add a second BLE brand and a Wi-Fi path with the same
  state shape.

## Protocol sketch

### Qingping, BLE advertisement (recommended)

From [parser.py](https://github.com/Bluetooth-Devices/qingping-ble/blob/main/src/qingping_ble/parser.py):

- **Discovery:** passive BLE scan; keep adverts with service data UUID
  `0000fdcd-0000-1000-8000-00805f9b34fb` or a local name starting `Qingping`.
- **Identify:** byte 1 of the service data is the model id (`0x0E`/`0x24` = CGDN1 Air Monitor Lite,
  `0x33`/`0x5D` = CGP22C CO2 Temp RH, `0x52`/`0x62` = CGR1PC). Bytes 2..7 are the MAC.
- **Pairing/auth:** none. The user confirms the right unit by matching the numbers to its screen
  (there is no blink command we can send).
- **State read-back:** TLV list from byte 8: id, length, value (little endian).
  `0x01` temp/10 °C + RH/10 % · `0x02` battery % (`0xFF` = on USB) · `0x12` PM2.5 + PM10 µg/m³ ·
  `0x13` CO2 ppm · `0x15` VOC index · `0x19` noise dB. Ignore `0x18` (a capability bitmap, not CO2).
- **Commands:** none. Read-only.

### SwitchBot Meter Pro CO2, BLE advertisement

From [meter.py](https://github.com/Danielhiversen/pySwitchbot/blob/master/switchbot/adv_parsers/meter.py):
manufacturer data id 2409; temp/RH in bytes 8..10, CO2 big endian in bytes 13..14 (valid 400..9999).
Model byte `0x35` / `0x15` ([SwitchBotAPI-BLE](https://github.com/OpenWonderLabs/SwitchBotAPI-BLE)). No PM2.5.

### AirGradient, LAN HTTP

From [airgradient.py](https://github.com/airgradienthq/python-airgradient/blob/main/src/airgradient/airgradient.py)
and [models.py](https://github.com/airgradienthq/python-airgradient/blob/main/src/airgradient/models.py):
discover `_airgradient._tcp` over mDNS; `GET http://<host>/measures/current` (newer firmware:
`/api/v1/measures`); JSON fields `pm02` (or `pm02Compensated`), `rco2`, `atmp`, `rhum`, `tvocIndex`,
`serialno`, `wifi` (RSSI). No auth. Poll every 30..60 s while the screen is open.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'aqmonitor';
export type LinkKind = /* ... */ | 'qingping' | 'switchbotMeter' | 'airgradient';

// Link union additions
| { kind: 'qingping'; bleId: string; model: string }        // bleId = MAC from the advert
| { kind: 'switchbotMeter'; bleId: string }
| { kind: 'airgradient'; host: string; serial: string };    // re-found by serial over mDNS

export interface AqState {
  pm25?: number;        // µg/m³
  pm10?: number;        // µg/m³
  co2?: number;         // ppm
  tempC?: number;
  humidity?: number;    // %
  vocIndex?: number;
  battery?: number;     // %, missing when on USB
  readAt: number;       // epoch ms of the advert / poll
}

// No Command: the device takes none. Reported gains:
| { kind: 'aqmonitor'; state: AqState }
```

Driver fit ([driver.ts](../../../src/core/driver.ts)): `supports()` returns false for every
command; `capabilities()` says which fields the model has; `observe()` starts a passive BLE scan
(or an HTTP poll) and calls back with `Reported` `{ kind: 'aqmonitor' }`. `available()` is false when
the phone has no Bluetooth (BLE links) or no Wi-Fi (AirGradient). `send()` throws `notSent`.

## Risks and open questions

- **Indian brands are cloud-only.** Prana Air, Airveda and Qubo monitors are the ones most people own
  in India. We found no open-source local client for any of them
  ([GitHub search](https://github.com/search?q=prana+air&type=repositories)). They can't be offered
  under the privacy rule. The mock shows them with a note, not as an option.
- **Phone must be near.** BLE adverts reach about one room. Readings are only as fresh as the last
  advert the phone heard while the app was open. The screen must say when it was last read.
- **Android scan limits.** Passive scans need the Nearby devices permission (Android 12+) and are
  throttled in the background; read only while the screen is open.
- **Some Qingping units may stop broadcasting readings once bound to Mi Home / Apple Home.**
  Not confirmed; test with a CGDN1 bought in India.
- **Xiaomi encrypted adverts** need a bindkey from the Xiaomi cloud ([xiaomi-ble](https://github.com/Bluetooth-Devices/xiaomi-ble)). Leave them out.
- **AQI bands.** The app should use India's National AQI breakpoints for PM2.5 (CPCB: 0-30 Good,
  31-60 Satisfactory, 61-90 Moderate, 91-120 Poor, 121-250 Very poor, 250+ Severe;
  [CPCB NAQI](https://cpcb.nic.in/National-Air-Quality-Index/)). These are 24-hour bands; a live
  reading is only an indication. Say so in the copy.
- **No history.** Qingping keeps history on the device but reading it needs a GATT connection whose
  protocol is not public. The mock shows no history chart.
