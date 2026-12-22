# Air purifier (Xiaomi, Philips, Coway, Honeywell)

Research for a `purifier` device kind. Written 2026-12-21. No app code yet.

## What it is, and which brands matter in India

A box with a HEPA filter and a fan. You set power, a mode (auto, sleep, manual speed), and sometimes child lock, display light and beep. Wi-Fi models also report PM2.5 and filter life.

Brands that sell well in India, and how each can be reached:

| Brand               | Typical models                               | Local path                                     | Notes                                                                                                                             |
| ------------------- | -------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Xiaomi              | Smart Air Purifier 4 / 4 Lite / 4 Pro, 3, 2C | miIO over the LAN (UDP 54321)                  | Needs a 32-hex token; see "pairing".                                                                                              |
| Philips             | AC1215, AC2887, AC3256, 2000i/3000i series   | CoAP over the LAN (UDP 5683), older units HTTP | Some new firmware turns local CoAP off ([ha-philips-airpurifier README](https://github.com/tinkerologie/ha-philips-airpurifier)). |
| Coway               | Airmega 150/250, Storm                       | None found                                     | Only cloud libraries exist ([cowayaio](https://github.com/RobertD502/cowayaio) talks to Coway's IoCare cloud).                    |
| Honeywell           | Air Touch V2/V3/V5, i8                       | None found                                     | Most Indian units have a touch panel only; no open IR set found.                                                                  |
| Others with remotes | Winix, Blueair, Dyson, Shark, 3M             | IR                                             | Real code sets in [Flipper-IRDB `Air_Purifiers/`](https://github.com/logickworkshop/Flipper-IRDB/tree/main/Air_Purifiers) (CC0).  |

## Transports

- **miIO (Xiaomi)**: UDP 54321 on the LAN. 32-byte header plus AES-128-CBC JSON. Key = MD5(token), IV = MD5(key + token). Discovery is a "hello" packet (0x2131 then 0xFF bytes) sent to broadcast; each device answers with its device id and a timestamp. ([python-miio protocol docs](https://github.com/rytilahti/python-miio), [OpenMiHome/mihome-binary-protocol](https://github.com/OpenMiHome/mihome-binary-protocol)).
- **Philips CoAP**: UDP 5683. The client POSTs a random 8-hex counter to `/sys/dev/sync`, the unit returns its own counter. Commands go to `/sys/dev/control`, state is observed on `/sys/dev/status`. Payload is AES-128-CBC; key and IV come from MD5 of a fixed string plus the counter ([aioairctrl encryption.py](https://github.com/betaboon/aioairctrl/blob/master/aioairctrl/coap/encryption.py), [client.py](https://github.com/betaboon/aioairctrl/blob/master/aioairctrl/coap/client.py)). No account, no pairing.
- **IR**: NEC-style codes, one-way. Example: Winix C535/C555 is NEC address 0x12, power 0x13, fan up 0x11 ([Winix_Air_Purifiers.ir](https://github.com/logickworkshop/Flipper-IRDB/blob/main/Air_Purifiers/Winix/Winix_Air_Purifiers.ir)).
- **Cloud only (Coway)**: not offered. The privacy rule allows only local, IR or Bluetooth.

## Candidate repos

| Repo                                                                                                            | License    | Stars | Last push  | Language    | Covers                                                                                            |
| --------------------------------------------------------------------------------------------------------------- | ---------- | ----- | ---------- | ----------- | ------------------------------------------------------------------------------------------------- |
| [rytilahti/python-miio](https://github.com/rytilahti/python-miio)                                               | GPL-3.0    | 4351  | 2026-07-25 | Python      | miIO protocol, legacy and MIoT Xiaomi purifiers, property maps. Reference only.                   |
| [al-one/hass-xiaomi-miot](https://github.com/al-one/hass-xiaomi-miot)                                           | Apache-2.0 | 6317  | 2026-12-19 | Python      | Generic MIoT over local miIO, driven by miot-spec. Very active.                                   |
| [aholstenson/miio](https://github.com/aholstenson/miio)                                                         | MIT        | 1909  | 2021-09-02 | JavaScript  | miIO packet and crypto in JS, old purifier models. Unmaintained but MIT and JS.                   |
| [OpenMiHome/mihome-binary-protocol](https://github.com/OpenMiHome/mihome-binary-protocol)                       | GPL-3.0    | 744   | 2022-02-19 | Python/docs | Packet format write-up. Reference only.                                                           |
| [PiotrMachowski/Xiaomi-cloud-tokens-extractor](https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor) | MIT        | 5096  | 2025-11-08 | Python      | Gets tokens from the Xiaomi cloud. We would only point users to it, never run it in-app.          |
| [tinkerologie/ha-philips-airpurifier](https://github.com/tinkerologie/ha-philips-airpurifier)                   | Apache-2.0 | 90    | 2026-12-21 | Python      | Philips CoAP, model list, keys per model. Maintained.                                             |
| [betaboon/aioairctrl](https://github.com/betaboon/aioairctrl)                                                   | MIT        | 9     | 2022-03-04 | Python      | Small, clear Philips CoAP client (sync, encryption, observe).                                     |
| [rgerganov/py-air-control](https://github.com/rgerganov/py-air-control)                                         | MIT        | 288   | 2022-01-24 | Python      | Philips HTTP (older units) and CoAP.                                                              |
| [RobertD502/cowayaio](https://github.com/RobertD502/cowayaio)                                                   | MIT        | 4     | 2026-10-02 | Python      | Coway IoCare cloud only. Not usable under our rule.                                               |
| [Flipper-IRDB](https://github.com/logickworkshop/Flipper-IRDB)                                                  | CC0-1.0    | n/a   | n/a        | IR files    | IR sets for Winix, Blueair, Dyson, Shark, 3M, IQAir. No Xiaomi, Philips, Coway or Honeywell sets. |

## Recommended source

- **Xiaomi**: write the miIO packet and crypto in TypeScript from the MIT [aholstenson/miio](https://github.com/aholstenson/miio) code. Take per-model property ids from the public miot-spec (as [hass-xiaomi-miot](https://github.com/al-one/hass-xiaomi-miot) does, Apache-2.0). Use python-miio (GPL) only to check behaviour.
- **Philips**: port [aioairctrl](https://github.com/betaboon/aioairctrl) (MIT): small and complete. Use [ha-philips-airpurifier](https://github.com/tinkerologie/ha-philips-airpurifier) (Apache-2.0) for the key names per model.
- **IR**: reuse the app's IR catalogue with Flipper-IRDB (CC0) sets.
- **Coway, Honeywell**: no local path. Show the brand, say why it is not offered.

## Protocol sketch

### Xiaomi (miIO, MIoT models such as Purifier 4 / `zhimi.airpurifier.mb4`)

1. Discover: broadcast hello to UDP 54321, collect device id, IP and model hint.
2. Pair: the user pastes the 32-hex token. Most new firmware sends zeroes in the hello reply, so the token cannot be read locally ([python-miio README](https://github.com/rytilahti/python-miio#getting-started)).
3. Commands: `set_properties` with `{siid, piid, value}`. For mb4: power 2/1, mode 2/4 (0 auto, 1 sleep, 2 favourite), favourite speed 9/3 (rpm), child lock 8/1, beep 6/1, display 7/2 ([airpurifier_miot.py `_MAPPING_MB4`](https://github.com/rytilahti/python-miio/blob/master/miio/integrations/zhimi/airpurifier/airpurifier_miot.py)). Other models use other ids.
4. Read back: `get_properties` for power, mode, PM2.5 (3/4), filter life % (4/1). Poll every few seconds while the screen is open.

### Philips (CoAP)

1. Discover: none built in; the user types the IP or we probe port 5683 on the subnet.
2. Pair: none. Sync the counter on `/sys/dev/sync`.
3. Commands: JSON `{"state":{"desired":{...}}}` to `/sys/dev/control`. Keys vary by firmware: older `pwr`, `mode`, `om`, `cl`, `aqil`; newer numeric `D03...` keys ([ha-philips-airpurifier](https://github.com/tinkerologie/ha-philips-airpurifier)).
4. Read back: observe `/sys/dev/status` for power, mode, PM2.5, filter hours.

### IR

Send only. Keys: power, speed up/down or speed cycle, mode, timer, sometimes light. No state.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'purifier';
export type LinkKind = /* ... */ 'miio' | 'philipsCoap';

export type Link =
  /* ... */
  // Xiaomi on the LAN. The token is a secret, so it lives in secure storage.
  | { kind: 'miio'; host: string; did: number; model: string; tokenRef: string }
  // Philips on the LAN. No secret.
  | { kind: 'philipsCoap'; host: string; model?: string };
// IR uses the existing { kind: 'ir'; remoteId } link.

export type PurifierMode = 'auto' | 'sleep' | 'manual';

export interface PurifierState {
  power: boolean;
  mode: PurifierMode;
  /** Manual speed, 1..5. The driver maps it onto the model's range (rpm or level). */
  speed: 1 | 2 | 3 | 4 | 5;
  childLock?: boolean;
  display?: boolean;
  beep?: boolean;
}

export type Command = /* ... */ { kind: 'purifier.set'; state: PurifierState };

export type Reported =
  /* ... */
  { kind: 'purifier'; state: PurifierState; pm25?: number; filterLeft?: number };

// Capabilities additions
//   purifierModes?: PurifierMode[];  childLock?: boolean;  display?: boolean;  beep?: boolean;
//   purifierReadBack?: boolean (false for IR)
```

`purifier.set` is idempotent on Wi-Fi links. Over IR the driver sends key presses, so like the fan it cannot know the real state.

## Risks and open questions

- **Xiaomi token**: getting it usually needs the Xiaomi cloud (one time, outside the app). Can we get it in AP-setup mode instead? Not confirmed for current Indian firmware.
- **Philips local CoAP off**: some new firmware disables it ([ha-philips-airpurifier](https://github.com/tinkerologie/ha-philips-airpurifier)). Newer "Air+" units may be cloud only. Needs a real device test.
- **Model spread**: miot ids differ per model. We need a small table of the Indian models (4, 4 Lite, 4 Pro, 3).
- **UDP from Expo**: needs a native UDP module (`react-native-udp`) and a CoAP layer; both are new dependencies.
- **Coway and Honeywell**: no local or IR path found. Ask users with these units if their remote (if any) can be learned.
