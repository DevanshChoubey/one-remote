# Motorised curtains and blinds

Status: research for a proposed device kind. No app code yet. Mock: `s-curtains` (part in the design mock work folder).

## What it is

A motor on a curtain rail, or a motor inside a roller blind tube. The user wants Open, Close, Stop and "go to N %".
Most motors also report where they are.

Brands that matter in India:

- **Somfy** (RTS 433.42 MHz remotes, io-homecontrol, TaHoma hub). Common in premium homes.
- **Dooya / Dooya-based OEMs** sold under many local names, almost always with a 433 MHz remote.
- **Tuya / Smart Life Wi-Fi motors** (Zemismart, Moes and many unbranded rail kits on Amazon India).
- **SwitchBot Curtain 3 and Roller Shade**: retrofit, battery, Bluetooth.
- **Matter blinds**: IKEA (through Dirigera), Aqara, Eve, SwitchBot through a Hub 2/3. Fewer in India today, but growing.

## Transports

| Transport                                | Local?             | Phone can do it alone?                 | Notes                                                                                                                                                                                                                                                                                |
| ---------------------------------------- | ------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Matter Window Covering cluster           | Yes (Wi-Fi/Thread) | Yes, the app already has a Matter link | Best path. Standard commands and live position. [connectedhomeip window-covering.xml](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/window-covering.xml)                                                                     |
| SwitchBot BLE                            | Yes                | Yes                                    | Open GATT protocol, documented by the vendor. Position, motion and battery in the advertisement. [SwitchBotAPI-BLE curtain.md](https://github.com/OpenWonderLabs/SwitchBotAPI-BLE/blob/latest/devicetypes/curtain.md)                                                                |
| Tuya LAN (TCP 6668, protocol 3.1 to 3.5) | Yes, after setup   | Only with a `localKey`                 | The key comes from Tuya's cloud (IoT platform or app account). That breaks the no-cloud rule. [tinytuya README](https://github.com/jasonacox/tinytuya#setup-wizard---getting-local-keys)                                                                                             |
| Somfy RTS / Dooya 433 MHz                | Yes (radio)        | No                                     | Phones have no sub-GHz radio. Needs a hub: an ESP32 + CC1101 running [ESPSomfy-RTS](https://github.com/rstrouse/ESPSomfy-RTS) (LAN API), or a TaHoma box in [Developer Mode](https://github.com/Somfy-Developer/Somfy-TaHoma-Developer-Mode). RTS is one-way: no position read-back. |
| IR                                       | Rare               | n/a                                    | Few curtain motors take IR. Not worth a code set.                                                                                                                                                                                                                                    |

## Candidate repos

Stars and last-commit dates could not be read: the GitHub API was not reachable from this session. Licences were read from each repo's LICENSE file.

| Repo                                                                                  | Licence                       | Language      | What it covers                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------- | ----------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [project-chip/connectedhomeip](https://github.com/project-chip/connectedhomeip)       | Apache-2.0                    | C++           | Matter SDK; Window Covering cluster (0x0102) definition.                                                                                                                                                         |
| [OpenWonderLabs/SwitchBotAPI-BLE](https://github.com/OpenWonderLabs/SwitchBotAPI-BLE) | no LICENSE file (vendor docs) | Markdown      | Vendor's own BLE spec: service `cba20d00-…`, command 0x45, advertisement layout.                                                                                                                                 |
| [sblibs/pySwitchbot](https://github.com/sblibs/pySwitchbot)                           | MIT                           | Python        | Home Assistant's SwitchBot library. Curtain open/close/stop/position, speed, advertisement parser.                                                                                                               |
| [OpenWonderLabs/node-switchbot](https://github.com/OpenWonderLabs/node-switchbot)     | ISC                           | TypeScript    | Vendor Node library for BLE (and cloud).                                                                                                                                                                         |
| [make-all/tuya-local](https://github.com/make-all/tuya-local)                         | MIT                           | Python / YAML | Large set of Tuya device configs, e.g. [simple_blinds.yaml](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/simple_blinds.yaml): DP1 control, DP2 target %, DP3 current %. |
| [jasonacox/tinytuya](https://github.com/jasonacox/tinytuya)                           | MIT                           | Python        | Tuya LAN protocol 3.1 to 3.5, UDP discovery.                                                                                                                                                                     |
| [codetheweb/tuyapi](https://github.com/codetheweb/tuyapi)                             | MIT                           | JavaScript    | Tuya LAN in JS.                                                                                                                                                                                                  |
| [rospogrigio/localtuya](https://github.com/rospogrigio/localtuya)                     | GPL-3.0                       | Python        | Reference only, never copy.                                                                                                                                                                                      |
| [Legion2/Somfy_Remote_Lib](https://github.com/Legion2/Somfy_Remote_Lib)               | Apache-2.0                    | C++           | RTS frame encoding for an RF transmitter.                                                                                                                                                                        |
| [rstrouse/ESPSomfy-RTS](https://github.com/rstrouse/ESPSomfy-RTS)                     | Unlicense                     | C++           | ESP32 + CC1101 RTS hub with a LAN web/socket API.                                                                                                                                                                |
| [iMicknl/python-overkiz-api](https://github.com/iMicknl/python-overkiz-api)           | MIT                           | Python        | Somfy TaHoma / Overkiz, including the local developer API.                                                                                                                                                       |

## Recommendation

1. **Matter first.** The app already pairs Matter devices. Window Covering adds four commands and one attribute. No new transport. ([cluster XML](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/window-covering.xml))
2. **SwitchBot over BLE second.** Fully local, no account, vendor-documented protocol, and the app already has a BLE stack (air freshener). Port the command bytes from pySwitchbot (MIT) and the vendor spec. ([curtain.py](https://github.com/sblibs/pySwitchbot/blob/main/switchbot/devices/curtain.py), [adv parser](https://github.com/sblibs/pySwitchbot/blob/main/switchbot/adv_parsers/curtain.py))
3. **Tuya: not now.** The LAN protocol is open (tinytuya, tuyapi, MIT), but every device needs a `localKey` that only Tuya's cloud hands out. Revisit if the user may paste a key they got elsewhere.
4. **Somfy RTS / Dooya RF: not now.** Needs extra hardware. A later "LAN hub" link to ESPSomfy-RTS or TaHoma Developer Mode is possible (TaHoma needs a Somfy account once to switch Developer Mode on).

## Protocol sketch

### Matter (Window Covering, cluster 0x0102)

- Discovery and pairing: the existing Matter commissioning flow (QR or 11-digit code).
- Commands: `UpOrOpen` (0x00), `DownOrClose` (0x01), `StopMotion` (0x02), `GoToLiftPercentage` (0x05), `GoToTiltPercentage` (0x08, venetian only). [source](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/window-covering.xml)
- Read-back: subscribe to `CurrentPositionLiftPercent100ths` (0 = fully open, 10000 = closed) and `OperationalStatus` (moving up/down). Feature map tells lift vs tilt.

### SwitchBot Curtain / Roller Shade (BLE)

- Discovery: passive scan. Service data / manufacturer data (company 0x0969) carry position (bits 6:0), in-motion (bit 7), battery, light level and the calibration flag. [adv parser](https://github.com/sblibs/pySwitchbot/blob/main/switchbot/adv_parsers/curtain.py), [vendor spec](https://github.com/OpenWonderLabs/SwitchBotAPI-BLE/blob/latest/devicetypes/curtain.md)
- Pairing: none. The curtain must be calibrated once in the SwitchBot app (still over BLE, no cloud needed).
- Connect: GATT service `cba20d00-224d-11e6-9fb8-0002a5d5c51b`, write to `cba20002-…`, notify on `cba20003-…`. [vendor spec](https://github.com/OpenWonderLabs/SwitchBotAPI-BLE/blob/latest/devicetypes/curtain.md)
- Commands (hex, header `57`, command `450105`/`450101`): open `57 0f 45 01 05 ff 00`, close `… ff 64`, go to N % `… ff NN`, stop `57 0f 45 01 00 ff`. On Curtain 3 the `ff` byte is speed (`01` = quiet). Device position 0 = open, 100 = closed. [curtain.py](https://github.com/sblibs/pySwitchbot/blob/main/switchbot/devices/curtain.py), [base_cover.py](https://github.com/sblibs/pySwitchbot/blob/main/switchbot/devices/base_cover.py)
- Read-back: advertisements while idle and moving; `57 0f 46 04 01` for extended info.

### Tuya (for later)

- Discovery: UDP broadcasts on 6666/6667 (and 7000 for 3.5). Control: TCP 6668, AES with `localKey`.
- Curtain DPs: 1 control (`open`/`stop`/`close`), 2 target %, 3 current %, 5 reverse. [simple_blinds.yaml](https://github.com/make-all/tuya-local/blob/main/custom_components/tuya_local/devices/simple_blinds.yaml)

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'cover';
export type LinkKind = /* existing */ | 'switchbot';

// in Link:
| { kind: 'switchbot'; bleId: string; model: 'curtain' | 'curtain3' | 'rollerShade' }
// Matter covers reuse { kind: 'matter'; nodeId }.

export type CoverType = 'curtain' | 'blind';

export interface CoverState {
  /** 0 closed .. 100 fully open (the app's convention; drivers invert as needed). */
  position: number;
  moving?: 'opening' | 'closing';
  /** Venetian tilt, 0..100, Matter only. */
  tilt?: number;
  battery?: number; // SwitchBot only
}

// in Command:
| { kind: 'cover.open' }
| { kind: 'cover.close' }
| { kind: 'cover.stop' }
| { kind: 'cover.position'; position: number; quiet?: boolean }

// in Reported:
| { kind: 'cover'; state: CoverState }

// in Capabilities:
cover?: { position: boolean; tilt: boolean; quiet: boolean; battery: boolean };
```

`cover.position`, `cover.open` and `cover.close` set absolute targets, so `isIdempotent` can return true for them. `cover.stop` is also safe to repeat.
The slug in the mock is `curtains`; in code `cover` matches Matter and Home Assistant naming.

## Risks and open questions

- Many Indian installs are Somfy RTS or Dooya RF with no app. The app cannot reach them without a hub. The add flow says so plainly.
- Tuya rail kits are the cheapest Wi-Fi option on Amazon India, but need a cloud-issued key. Should the app accept a key the user pastes in?
- SwitchBot BLE range is a room. A Hub would bridge it to Matter, which the app already supports.
- SwitchBot curtains that are not calibrated ignore position commands. The add flow shows them as not set up.
- Some newer SwitchBot firmwares may add encryption for some models (lock, relay); the curtain spec does not show it today. Check before shipping.
- Stars and last-commit data are missing above (GitHub API not reachable here). Fill them in before a decision.
