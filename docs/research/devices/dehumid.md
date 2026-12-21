# Dehumidifiers

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

A dehumidifier pulls water out of room air into a tank (or a drain hose). The controls are the same
across brands: power, a target humidity (usually 30 to 80 %, in 5 % steps), a mode (normal, eco,
boost, laundry), a fan speed (often low and high), a child lock, an off timer, and a "tank full" light.
Most units also measure the room humidity, and Wi-Fi units report it
([tuya-local Goldair config](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/goldair_dehumidifier.yaml),
[tuya-local Honeywell config](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/honeywell_dehumidifier.yaml),
[midea_ac_lan A1 doc](https://github.com/wuwentao/midea_ac_lan/blob/master/doc/A1.md)).

Brands in India: we could not find a source we trust for market share. Brands seen on Indian shop
listings include Honeywell, Kent, Usha, Midea, LG and many white-label Chinese units. Treat this list as
unverified (open question below). What matters for us is the module inside, not the badge:

- **Tuya Wi-Fi module** (set up in Tuya Smart / Smart Life or a rebadged app). By far the most common in
  open-source configs: tuya-local ships 84 dehumidifier configs, including a Honeywell "TP series"
  ([device list](https://github.com/make-all/tuya-local/tree/main/custom_components/tuya_local/devices)).
- **Midea Wi-Fi module** (Midea, Comfee, Inventor; device type `0xA1`), set up in the Midea / SmartHome app
  ([midea_ac_lan A1 doc](https://github.com/wuwentao/midea_ac_lan/blob/master/doc/A1.md),
  [midea-beautiful-air](https://github.com/nbogojevic/midea-beautiful-air)).
- **No module**: a button panel only. Some have a small IR remote.

## Transports

| Transport                                       | Local?             | Notes                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tuya LAN protocol, TCP 6668, AES (v3.1 to v3.5) | Yes, after a key   | Needs the device's **local key**. Tuya hands the key only to its cloud API; it changes every time the unit is re-paired ([tuya-local README, local_key](https://github.com/make-all/tuya-local/blob/main/README.md)).                                                                                           |
| Tuya UDP broadcast, 6666 / 6667                 | Yes                | The unit announces its id, IP and protocol version on the LAN ([tinytuya](https://github.com/jasonacox/tinytuya)). Enough to find it, not to control it.                                                                                                                                                        |
| Midea LAN protocol, TCP 6444 (V2 / V3)          | Yes, after a token | V3 units need a token and key that are fetched once from the Midea cloud with the user's account ([midea-beautiful-air README](https://github.com/nbogojevic/midea-beautiful-air)).                                                                                                                             |
| IR                                              | Yes                | Rare for dehumidifiers. Flipper-IRDB has no real dehumidifier file: its only match, `Humidifiers/ProBreeze/ProBreese_PB_F13B_US_Dehumid.ir`, holds fan keys ([Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Humidifiers)). IRremoteESP8266 has no dehumidifier protocol. No state read-back. |
| Vendor cloud (Tuya, Midea, LG ThinQ)            | No                 | Not used. LG ThinQ units are cloud-only.                                                                                                                                                                                                                                                                        |

## Candidate repos

| Repo                                                                                                                      | License    | Stars                  | Last commit | Language              | Covers                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------- | ----------- | --------------------- | --------------------------------------------------------------------------------------------------- |
| [make-all/tuya-local](https://github.com/make-all/tuya-local)                                                             | MIT        | 3915                   | 2026-12-21  | Python (YAML configs) | 84 dehumidifier DP maps: power, target, mode, fan, lock, timer, tank, room humidity and temperature |
| [jasonacox/tinytuya](https://github.com/jasonacox/tinytuya)                                                               | MIT        | (not read, rate limit) | active      | Python                | Tuya LAN protocol 3.1 to 3.5, UDP discovery, the cloud "wizard" that fetches local keys             |
| [wuwentao/midea_ac_lan](https://github.com/wuwentao/midea_ac_lan)                                                         | MIT        | 1984                   | 2026-12-21  | Python                | Midea `A1` dehumidifier: modes, speeds, target, tank full, room humidity                            |
| [nbogojevic/midea-beautiful-air](https://github.com/nbogojevic/midea-beautiful-air)                                       | MIT        | 163                    | 2026-11-19  | Python                | Midea dehumidifiers and ACs over LAN; V3 token and key from the cloud once                          |
| [nbogojevic/homeassistant-midea-air-appliances-lan](https://github.com/nbogojevic/homeassistant-midea-air-appliances-lan) | MIT        | 493                    | 2026-11-19  | Python                | HA wrapper of the above                                                                             |
| [rytilahti/python-miio](https://github.com/rytilahti/python-miio)                                                         | GPL-3.0    | 4351                   | 2026-07-25  | Python                | Xiaomi / Deerma dehumidifiers (miIO). GPL: reference only. Token from the Xiaomi cloud.             |
| [al-one/hass-xiaomi-miot](https://github.com/al-one/hass-xiaomi-miot)                                                     | Apache-2.0 | 6317                   | 2026-12-19  | Python                | MIoT spec devices incl. dehumidifiers; mostly cloud                                                 |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB)                                                         | CC0-1.0    | 4576                   | 2026-12-08  | IR files              | No usable dehumidifier codes (see above)                                                            |

## Recommended source

**make-all/tuya-local** (MIT) for the command set, with **jasonacox/tinytuya** (MIT) as the reference for
the Tuya LAN wire protocol. Reasons: Tuya is the module most dehumidifiers ship with; tuya-local's YAML
configs are a ready table of data points (DPs) per model, maintained daily, and MIT lets us port the
tables. The configs show that DP numbers differ per model (Goldair: mode is DP 2, target DP 4; Honeywell:
target DP 6, mode DP 8), so the app needs a per-model map, not one fixed list
([Goldair](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/goldair_dehumidifier.yaml),
[Honeywell](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/honeywell_dehumidifier.yaml)).

Midea (`A1`, midea_ac_lan, MIT) is the second driver if Midea units turn out to matter in India.

## Protocol sketch (Tuya)

1. **Discovery.** Listen on UDP 6666 (v3.1, plain) and 6667 (v3.3+, AES with a fixed, public key). Each
   packet gives `gwId` (device id), `ip`, `version`, `productKey` ([tinytuya](https://github.com/jasonacox/tinytuya)).
   `productKey` picks the tuya-local config (the `products: id` field).
2. **Pairing / auth.** None on the LAN. Every frame is AES-encrypted with the 16-character local key; v3.4
   and v3.5 add a session-key handshake. The key comes only from Tuya's cloud
   ([tuya-local README](https://github.com/make-all/tuya-local/blob/main/README.md)). **One Remote cannot
   fetch it without breaking the no-cloud rule.** The only local option: the person types a key they already
   have.
3. **Commands.** `CONTROL` (cmd 7) with `{"dps": {"<id>": value}}`, e.g. Goldair: `1` power (bool),
   `4` target % (30..80, step 5), `2` mode (`0` normal, `1` eco, `2` boost, `3` laundry), `6` fan (50 / 100),
   `7` child lock, `12` timer hours (0..24).
4. **State read-back.** `DP_QUERY` (cmd 10) returns all DPs; the unit also pushes `STATUS` (cmd 8) on every
   change over the open socket. Room humidity (Goldair DP 104, Honeywell DP 18) and the fault bitfield
   (tank full, Goldair DP 11; Honeywell DP 15) are read-only. So the app can show real state.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'dehumid';
export type LinkKind = /* ... */ | 'tuya';

// A Tuya Wi-Fi unit on the LAN. `keyRef` points at the local key in secure storage.
// `dps` is the per-model map ported from tuya-local (data, not code).
| { kind: 'tuya'; devId: string; host: string; version: '3.1' | '3.3' | '3.4' | '3.5';
    keyRef: string; productKey?: string }

export type DehumidMode = 'normal' | 'eco' | 'boost' | 'laundry';

export interface DehumidState {
  power: boolean;
  /** Target relative humidity, %, in the model's steps (usually 30..80 by 5). */
  target: number;
  mode: DehumidMode;
  fan: 'low' | 'high';
  childLock?: boolean;
  /** Off timer, whole hours; 0 is off. */
  timerHours?: number;
}

// Command
| { kind: 'dehumid.set'; state: DehumidState }   // idempotent, like ac.set

// Reported
| { kind: 'dehumid'; state: DehumidState; roomHumidity?: number; roomTemp?: number; tankFull?: boolean }

// Capabilities
dehumid?: { modes: DehumidMode[]; target: { min: number; max: number; step: number };
            fan: boolean; childLock: boolean; timer: boolean };
```

A `TuyaLinkDriver` would implement `send` (CONTROL with the mapped DPs) and `observe` (STATUS pushes), and
`forget` would delete the key from secure storage.

## Risks and open questions

- **The local key.** Without the Tuya cloud there is no way to get it. Unless the product allows a pasted
  key (from a tool the person runs themselves, such as the tinytuya wizard), Tuya dehumidifiers cannot be
  offered. The key also changes on every re-pair in the Tuya app.
- Midea V3 has the same problem (token and key from the Midea cloud once).
- DP numbers differ per model; an unknown `productKey` needs a fallback or a "not supported yet" message.
- Which brands and modules are actually sold in India is unverified. Check Honeywell, Kent and Usha boxes
  for "Smart Life / Tuya" or "Midea" app names.
- No IR code sets exist in the open databases we checked, so an IR path would need codes recorded by us.
- Protocol 3.4 / 3.5 session handshake must be ported carefully (tinytuya is MIT, so it can be).
