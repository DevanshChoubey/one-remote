# Water heater / geyser (slug `geyser`)

## What it is

An electric storage water heater ("geyser"), 10 to 25 L, on the bathroom wall. In India the big brands are A. O. Smith, Racold (Ariston group), Havells, Crompton, Bajaj and V-Guard. A few models have Wi-Fi: A. O. Smith HeatBot, Racold Omnis Wi-Fi, Havells Adonia i ([Digit, best Wi-Fi geysers in India](https://www.digit.in/features/geyser/5-best-wi-fi-geysers-in-india-smart-water-heaters-you-can-control-using-your-phone.html)). Most geysers sold have no remote at all, and none we found take IR.

## Transports, by brand

| Brand / model                                                                     | Transport                                         | Local path?                                           | Source                                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. O. Smith HeatBot 15L                                                           | Tuya Wi-Fi module (product id `edqofyucyuo4zk8a`) | Yes, Tuya LAN protocol, after a one-time local key    | [tuya-local `heatbot_15l_water_heater.yaml`](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/heatbot_15l_water_heater.yaml)                                                                              |
| Racold Omnis Wi-Fi                                                                | Racold NET app = Ariston NET cloud                | No. Only cloud clients exist                          | [Digit](https://www.digit.in/features/geyser/5-best-wi-fi-geysers-in-india-smart-water-heaters-you-can-control-using-your-phone.html), [ariston-remotethermo v3](https://github.com/fustom/ariston-remotethermo-home-assistant-v3) (cloud API) |
| Havells Adonia i                                                                  | Havells app (Havells One / Sync), own cloud       | Not found. No open code                               | [TechEnclave thread](https://techenclave.com/posts/2566585)                                                                                                                                                                                    |
| Crompton, Bajaj, V-Guard Wi-Fi models                                             | Unknown                                           | Not found. Some may be Tuya OEM; check with discovery | none found                                                                                                                                                                                                                                     |
| Any Tuya / Smart Life geyser or geyser switch (Geyserwise, generic 20 A switches) | Tuya Wi-Fi                                        | Yes, as above                                         | [tuya-local `geyserwise_water_heater.yaml`](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/geyserwise_water_heater.yaml)                                                                                |

## Candidate repos

Checked 2026-12-21 through the GitHub search API.

| Repo                                                                                                                                | License | Stars | Last push | Lang       | Covers                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------- | ----- | --------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| [jasonacox/tinytuya](https://github.com/jasonacox/tinytuya)                                                                         | MIT     | 1847  | 2026-12   | Python     | Tuya LAN protocol 3.1 to 3.5: UDP discovery, session key, set DPs, status, push. Best protocol reference |
| [codetheweb/tuyapi](https://github.com/codetheweb/tuyapi)                                                                           | MIT     | 2351  | 2026-12   | JavaScript | Same protocol in JS (Node `net`/`dgram`); closest to our stack                                           |
| [make-all/tuya-local](https://github.com/make-all/tuya-local)                                                                       | MIT     | 3915  | 2026-12   | Python     | 1800+ device files that map DP numbers to meaning, incl. A. O. Smith HeatBot and many water heaters      |
| [rospogrigio/localtuya](https://github.com/rospogrigio/localtuya) / [fork](https://github.com/homeassistant-projects/ha-localtuya)  | GPL-3.0 | –     | –         | Python     | Same idea; GPL, reference only                                                                           |
| [fustom/ariston-remotethermo-home-assistant-v3](https://github.com/fustom/ariston-remotethermo-home-assistant-v3)                   | MIT     | 307   | 2026-12   | Python     | Ariston NET (Racold) cloud API only                                                                      |
| [chomupashchuk/ariston-aqua-remotethermo-home-assistant](https://github.com/chomupashchuk/ariston-aqua-remotethermo-home-assistant) | MIT     | 75    | 2022-07   | Python     | Ariston water heaters, cloud only, unmaintained                                                          |
| [yash-srivastava/HavellsSmartGeyser-IOS](https://github.com/yash-srivastava/HavellsSmartGeyser-IOS)                                 | none    | 0     | 2016-10   | Obj-C      | Old Havells app shell; no protocol, no license                                                           |

## Recommendation

Use the Tuya LAN protocol, with [tinytuya](https://github.com/jasonacox/tinytuya) as the protocol reference and [tuyapi](https://github.com/codetheweb/tuyapi) as the JS port to read (both MIT, so code can be adapted). Take DP maps per product id from [tuya-local](https://github.com/make-all/tuya-local) (MIT). Do not copy from localtuya (GPL-3.0). Racold and Havells are cloud only today: do not offer them.

## Protocol sketch (Tuya LAN)

All from the [tinytuya README and core](https://github.com/jasonacox/tinytuya).

- **Discovery:** the device broadcasts on UDP 6666 (v3.1, plain) and 6667 (v3.3+, AES-ECB with a fixed, published key); v3.5 uses 7000. The packet has `gwId` (device id), `ip`, `productKey` and `version`. Nothing leaves the LAN.
- **Pairing/auth:** every message is AES encrypted with the device's 16-byte **local key**. The key is set by the vendor cloud when the device joins Wi-Fi in the vendor app. Getting it needs one cloud call (Tuya IoT platform, or the Smart Life app login that tuya-local uses). There is no LAN-only way to read it on current firmware. v3.4 and 3.5 also do a session-key handshake over TCP 6668.
- **Commands:** TCP 6668, command `CONTROL` (7) or `CONTROL_NEW` (13) with `{"dps": {"1": true, "9": 55}}`.
- **State read-back:** `DP_QUERY` (10) returns all DPs; the device also pushes `STATUS` (8) on change while a socket is open. So real read-back works.
- **A. O. Smith HeatBot DPs** ([tuya-local](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/heatbot_15l_water_heater.yaml)): 1 power (bool), 9 setpoint °C (25 to 75), 10 water temperature °C (read only), 12 energy kWh (total, read only). Other models use other DP numbers (Geyserwise: 103 setpoint, 13 element on/off, 20 fault bits), so the map is per product id.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'geyser';
export type LinkKind = /* ... */ | 'tuya';

// A Tuya Wi-Fi device on the home LAN. `keyRef` points at the local key in secure storage.
| { kind: 'tuya'; devId: string; host: string; version: '3.1' | '3.3' | '3.4' | '3.5';
    keyRef: string; productId?: string }

export interface GeyserState {
  power: boolean;
  setpoint: number;        // °C, clamped to caps.setpoint (25..75 on HeatBot)
}
// Command
| { kind: 'geyser.set'; state: GeyserState }   // idempotent: add to isIdempotent()

// Reported
| { kind: 'geyser'; state: GeyserState; waterTemp?: number; heating?: boolean; energyKWh?: number; fault?: string }
```

A `TuyaDriver` maps `geyser.set` to a DP write using a per-product DP table (data from tuya-local), and implements `observe` from DP_QUERY plus pushed status. `capabilities()` returns `setpoint: { min, max }` from the table.

## Risks and open questions

- **The local key needs one cloud call.** This breaks the "no cloud" rule unless the user brings the key (from tinytuya's wizard on a computer) or a second opt-in cloud link like MirAIe is approved. The mock shows a paste-the-key step with a Banner saying why.
- Which Crompton, Havells, Bajaj and V-Guard Wi-Fi geysers are Tuya inside is not known; discovery on UDP 6667 would tell, but we have no device to test.
- The key changes if the user re-pairs the geyser in the vendor app; the driver must report "key rejected" clearly.
- React Native needs a TCP/UDP socket module (e.g. react-native-tcp-socket, react-native-udp) for tuyapi-style code.
- Safety: never draw a setpoint above what the product allows (75 °C on HeatBot); the geyser's own thermostat and cut-out stay in charge.
