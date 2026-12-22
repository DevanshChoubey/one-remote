# Smart ceiling fan over Wi-Fi or Bluetooth (`smartfan`)

## What it is

A BLDC ceiling fan with a Wi-Fi (and often Bluetooth) module, sold in India by Atomberg, Havells, Orient and Crompton. All of them also ship an IR or RF handheld remote. The app already covers the IR path (`fan` kind, `ir` link). This note is about the network path.

- **Atomberg** is the one that matters. Its smart fans (Renesa+, Renesa Smart+, Renesa Elite, Studio+, Aris, Efficio, Gorilla) talk plain JSON over UDP on the home LAN and over Bluetooth LE. No account is needed once the fan is on Wi-Fi ([atomberg-local README](https://github.com/allusv/atomberg-local#how-it-works)).
- **Havells, Orient, Crompton**: no open-source local driver was found. The only GitHub code for Havells drives its RF handheld remote through an ESPHome radio, not the fan's Wi-Fi ([amankrokx/esphome-havells-bldc-fan](https://github.com/amankrokx/esphome-havells-bldc-fan)). Search for Crompton and Orient found nothing usable. If any of their modules is Tuya-based, the Tuya LAN protocol needs a per-device `local_key` that is only handed out by the Tuya cloud ([tuya-local](https://github.com/make-all/tuya-local), [localtuya](https://github.com/rospogrigio/localtuya)). So for these three brands the honest answer today is: cloud only on Wi-Fi, use IR/RF instead.

## Transports

| Transport        | Atomberg                                                                                                                                                                          | Havells / Orient / Crompton                                                                                                      |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Wi-Fi, local UDP | Yes. Commands to UDP 5600, state broadcast on UDP 5625 ([const.py](https://github.com/allusv/atomberg-local/blob/main/custom_components/atomberg_local/api/const.py))             | Not known. Vendor cloud apps only                                                                                                |
| Bluetooth LE     | Yes. Same JSON on a GATT characteristic; works even before Wi-Fi setup ([ble.py](https://github.com/allusv/atomberg-local/blob/main/custom_components/atomberg_local/api/ble.py)) | Not known                                                                                                                        |
| IR               | Yes, NEC codes ([Atomberg-BLDC-IR-Remote](https://github.com/Mobasheera/Atomberg-BLDC-IR-Remote)); already in the app                                                             | Orient: IR ([ha-bldc-fan-ir](https://github.com/selvakk2k/ha-bldc-fan-ir)). Havells: mostly RF 433 MHz, which a phone can't send |
| Vendor cloud     | Atomberg developer API ([atomberg-integration README](https://github.com/dasshubham762/atomberg-integration#configuration)). Not allowed by the privacy rule                      | Vendor apps. Not allowed                                                                                                         |

## Candidate repos

| Repo                                                                                                | License    | Stars | Last commit | Language   | Covers                                                                                         |
| --------------------------------------------------------------------------------------------------- | ---------- | ----- | ----------- | ---------- | ---------------------------------------------------------------------------------------------- |
| [allusv/atomberg-local](https://github.com/allusv/atomberg-local)                                   | MIT        | 4     | 2026-08-29  | Python     | Atomberg local UDP + BLE: discovery, commands, state decode, model table. No cloud             |
| [dasshubham762/atomberg-integration](https://github.com/dasshubham762/atomberg-integration)         | MIT        | 89    | 2026-11-23  | Python     | Atomberg cloud API for setup, UDP 5625 for local state, also a local UDP mode and IR codes     |
| [shadow5688/homebridge-atomberg-fan](https://github.com/shadow5688/homebridge-atomberg-fan)         | Apache-2.0 | 4     | 2025-03-17  | TypeScript | Atomberg for Homebridge (cloud API based)                                                      |
| [sisodiakaran/node-red-contrib-atomberg](https://github.com/sisodiakaran/node-red-contrib-atomberg) | none       | 5     | 2024-08-23  | JavaScript | Node-RED nodes; no license, reference only                                                     |
| [ivishaltejwani/atomberg-matter-fan](https://github.com/ivishaltejwani/atomberg-matter-fan)         | none       | 9     | 2026-11-23  | C++        | Replacement Matter firmware (ESP32-C3) for a Renesa Prime. Needs reflashing; not for end users |
| [Mobasheera/Atomberg-BLDC-IR-Remote](https://github.com/Mobasheera/Atomberg-BLDC-IR-Remote)         | MIT        | 5     | 2026-06-04  | Java       | Atomberg NEC IR codes                                                                          |
| [selvakk2k/ha-bldc-fan-ir](https://github.com/selvakk2k/ha-bldc-fan-ir)                             | MIT        | 4     | 2026-11-27  | Python     | IR codes for Atomberg, Orient, Superfan and others                                             |
| [amankrokx/esphome-havells-bldc-fan](https://github.com/amankrokx/esphome-havells-bldc-fan)         | MIT        | 2     | 2026-06-06  | Python     | Havells RF remote via an ESPHome radio. Not usable from a phone                                |
| [make-all/tuya-local](https://github.com/make-all/tuya-local)                                       | MIT        | -     | active      | Python     | Tuya LAN protocol, needs the cloud-issued local key                                            |
| [rospogrigio/localtuya](https://github.com/rospogrigio/localtuya)                                   | GPL-3.0    | -     | active      | Python     | Same; GPL, reference only                                                                      |

Stars and dates are from the GitHub search API on 2026-12-21.

## Recommended source

**allusv/atomberg-local** (MIT). It is the only code that is fully local, covers both Wi-Fi and Bluetooth, decodes state, and lists per-model capabilities ([models.py](https://github.com/allusv/atomberg-local/blob/main/custom_components/atomberg_local/api/models.py)). It is young and only the Renesa Elite is hardware-verified ([README, Supported models](https://github.com/allusv/atomberg-local#supported-models)). Cross-check the UDP state decode against `dasshubham762/atomberg-integration` (MIT, 89 stars), which listens on the same port 5625 ([udp_listener.py](https://github.com/dasshubham762/atomberg-integration/blob/main/custom_components/atomberg/udp_listener.py)).

## Protocol sketch (Atomberg)

Source: [const.py](https://github.com/allusv/atomberg-local/blob/main/custom_components/atomberg_local/api/const.py), [udp.py](https://github.com/allusv/atomberg-local/blob/main/custom_components/atomberg_local/api/udp.py), [state.py](https://github.com/allusv/atomberg-local/blob/main/custom_components/atomberg_local/api/state.py), [ble.py](https://github.com/allusv/atomberg-local/blob/main/custom_components/atomberg_local/api/ble.py).

- **Discovery, Wi-Fi**: listen on UDP 5625. The fan broadcasts a beacon `<device_id>_<series>` and, after changes, hex-encoded JSON `{device_id, state_string}`. `device_id` is the Wi-Fi MAC. Series (e.g. `S2`) gives the model.
- **Discovery, BLE**: advertised name starts with `atomberg_`; service `9256cc8a-85b3-46a6-a4a4-9b6a2e1248be`.
- **Pairing/auth**: none on the LAN or over BLE for control. Putting a new fan on Wi-Fi uses an encrypted characteristic that is not reverse-engineered, so first Wi-Fi setup stays in the Atomberg app ([README, Limitations](https://github.com/allusv/atomberg-local#limitations)). A fan that is not on Wi-Fi can still be run over BLE.
- **Commands**: one JSON object to UDP `<ip>:5600`, or written to BLE characteristic `e29ee02c-af3d-11ec-b909-0242ac120002`. Keys: `power` (bool), `speed` (1-6), `sleep` (bool), `led` (bool), `brightness` (int, dimmable models), `timer` (index 0-4 = off/1/2/3/6 h), `light_mode` (`cool`/`warm`/`daylight`, Aris only). `{"read":1}` asks for state.
- **State read-back**: yes. Field 0 of `state_string` is a bitfield: speed `&0x07`, power `&0x10`, LED `&0x20`, sleep `&0x80`, brightness `(&0x7F00)>>8`, timer hours `(&0x0F0000)>>16`, light colour bits `0x08`/`0x8000`. Over Wi-Fi it is pushed; over BLE it is read from `9fa1610e-e6fc-11ec-8fea-0242ac120002`. A beacon older than ~12 s means Wi-Fi is down.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'smartfan';
export type LinkKind = /* existing */ 'atomberg';

// Wi-Fi and BLE reach the same fan; device_id (the Wi-Fi MAC) ties them together.
type AtombergLink = {
  kind: 'atomberg';
  deviceId: string; // e.g. 'a1b2c3d4e5f6'
  series?: string; // e.g. 'S2', picks the capability profile
  host?: string; // last IP seen on :5625; missing = not on Wi-Fi yet, BLE only
  bleId?: string; // platform BLE id, once seen
};

export type SmartFanSpeed = 1 | 2 | 3 | 4 | 5 | 6;
export interface SmartFanState {
  power: boolean;
  speed: SmartFanSpeed;
  sleep: boolean;
  timerHours: 0 | 1 | 2 | 3 | 6;
  light?: boolean;
  brightness?: number; // dimmable models only
  lightMode?: 'cool' | 'warm' | 'daylight'; // Aris only
}

// Command: | { kind: 'smartfan.set'; state: Partial<SmartFanState> }   (idempotent)
// Reported: | { kind: 'smartfan'; state: SmartFanState; via: 'wifi' | 'ble' }
// Capabilities: smartFanLight?: 'none' | 'onoff' | 'dim' | 'colour'
```

The `atomberg` LinkDriver sends over UDP when a beacon is fresh, else over BLE, and implements `observe` (UDP 5625 push, BLE read). A device can also keep its existing `ir` link as a fallback. Note `timerHours` differs from `FanState` (3 and 6 h, not 4 and 8 h), so a separate state type is cleaner than widening `FanState`.

## Risks and open questions

- Only one model is hardware-verified in the recommended repo; the model table is best-effort.
- Expo needs native modules for UDP broadcast listen (e.g. `react-native-udp`) and BLE (the app already uses BLE for the air freshener). Android multicast/broadcast may need a `WifiManager.MulticastLock`.
- Atomberg firmware updates could change the local protocol; there is no public spec.
- Wi-Fi onboarding is not local. The app must send users to the Atomberg app once, or run the fan over BLE only.
- Havells, Orient, Crompton: no local Wi-Fi path found. Open question whether any of their modules are Tuya; even then the key comes from a cloud. Offer IR where codes exist.
