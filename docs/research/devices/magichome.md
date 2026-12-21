# Magic Home / Flux LED Wi-Fi controllers (Zengge "LEDnet" platform)

Status: research only. No app code yet.

## What it is

Magic Home is the app for a family of cheap Wi-Fi LED controllers, bulbs and strips made on the
Zengge platform (module firmware "LEDnet" / "HF-A11"). The same hardware is sold under many names.
Home Assistant lists Magic Home, Surp Life, Zengge, HaoDeng and dozens more, and says a device "will
work ... if you can control the device with the Magic Home app or the Surp Life app"
([HA flux_led docs](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/flux_led.markdown)).

In India these are mostly unbranded or white-label "Wi-Fi RGB LED strip controller" boxes (RGB,
RGBW, RGBCW and addressable WS2811/WS2812B) sold online, set up in Magic Home or Surp Life. We found
no Indian brand that names the platform on the box, so the rule is: **if it is set up in Magic Home
or Surp Life, it is this device** (open question below).

Device types come from the model byte (`0x25` RGB/WW/CW controller, `0x33` RGB controller, `0x06`
RGBW, `0x44` RGBW bulb, `0x35` RGB/CCT bulb, `0xA1`..`0xA7` addressable, `0x97` socket ...), listed in
[models_db.py](https://github.com/lightinglibs/flux_led/blob/master/flux_led/models_db.py) and the
[HA supported-models table](https://github.com/home-assistant/home-assistant.io/blob/current/source/_integrations/flux_led.markdown).
Some are confirmed unsupported (grow light `0x18`, aroma lamp `0x1B`, switches `0x94`..`0x96`), same page.

## Transports

| Transport                                              | Local?                        | Notes                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UDP 48899 discovery and AT commands                    | Yes                           | Broadcast `HF-A11ASSISTHREAD`; reply `ip,MAC,model`. `AT+LVER\r` gives model and firmware. [scanner.py](https://github.com/lightinglibs/flux_led/blob/master/flux_led/scanner.py)                                                                                      |
| TCP 5577 binary protocol                               | Yes                           | Power, colour, white, effects, state query. No account, no pairing, no key. [protocol.py](https://github.com/lightinglibs/flux_led/blob/master/flux_led/protocol.py), [node-magichome Control.js](https://github.com/jangxx/node-magichome/blob/master/lib/Control.js) |
| Magic Home cloud ("remote access")                     | No                            | The module opens a TCP link to a vendor server set by `AT+SOCKB`. Not used. flux_led can read and turn it off (`AT+SOCKB=NONE`). [scanner.py](https://github.com/lightinglibs/flux_led/blob/master/flux_led/scanner.py)                                                |
| Bluetooth LE (newer Zengge "LEDnetWF" BLE-only strips) | Yes, but a different protocol | Out of scope here; see [8none1/lednetwf_ble](https://github.com/8none1/lednetwf_ble).                                                                                                                                                                                  |

## Candidate repos

Checked 2026-12-21.

| Repo                                                                                                                | License    | Stars     | Last commit | Language   | Covers                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------- | ---------- | --------- | ----------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [lightinglibs/flux_led](https://github.com/lightinglibs/flux_led)                                                   | LGPL-3.0   | 171       | 2026-12-14  | Python     | The reference. All protocol variants (original, 8-byte, 9-byte, addressable A1..A7, CCT, socket, extended), discovery, model DB, effects, remote-access toggle. Library behind HA `flux_led` |
| [home-assistant/core `flux_led`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/flux_led) | Apache-2.0 | (HA core) | active      | Python     | Integration glue on top of flux_led; config flow, DHCP discovery                                                                                                                             |
| [jangxx/node-magichome](https://github.com/jangxx/node-magichome)                                                   | ISC        | 125       | 2022-06-04  | JavaScript | Discovery, power, RGB/W, patterns, custom patterns, state query. Old protocols only (no addressable)                                                                                         |
| [Zacknetic/HomebridgeMagicHome-DynamicPlatform](https://github.com/Zacknetic/HomebridgeMagicHome-DynamicPlatform)   | Apache-2.0 | 61        | 2025-03-31  | TypeScript | Homebridge plugin; discovery, power, colour, CCT, state                                                                                                                                      |
| [adamkempenich/magichome-python](https://github.com/adamkempenich/magichome-python)                                 | MIT        | 60        | 2024-05-11  | Python     | Small client; older devices                                                                                                                                                                  |
| [namacha/python-magichue](https://github.com/namacha/python-magichue)                                               | MIT        | 63        | 2022-09-29  | Python     | Small client; unmaintained                                                                                                                                                                   |
| [MoonLiightz/magic-home](https://github.com/MoonLiightz/magic-home)                                                 | MIT        | 55        | 2022-06-22  | Go         | Small client                                                                                                                                                                                 |
| [nathanielxd/magic-home](https://github.com/nathanielxd/magic-home)                                                 | GPL-3.0    | 28        | 2024-07-30  | C#         | GPL: reference only, never copy                                                                                                                                                              |
| [8none1/lednetwf_ble](https://github.com/8none1/lednetwf_ble)                                                       | MIT        | 72        | 2026-12-19  | Python     | BLE-only Zengge strips (other protocol)                                                                                                                                                      |

## Recommended source

**lightinglibs/flux_led** as the protocol reference: it is the only maintained one (commit
2026-12-14), it is what Home Assistant ships, and it knows every model byte and protocol variant.
It is **LGPL-3.0**, so do not copy its code into `src/` (MIT). Either keep a straight port under an
LGPL folder (like `src/ir/lgpl/`), or write our own driver from the byte layouts, which are facts.
For code we may port directly, use **jangxx/node-magichome** (ISC, JS, close to TS) for the
basic RGB/W protocol, and **Zacknetic/HomebridgeMagicHome-DynamicPlatform** (Apache-2.0, TypeScript)
for a TS shape. Check both against flux_led's model table.

## Protocol sketch

All from [flux_led protocol.py](https://github.com/lightinglibs/flux_led/blob/master/flux_led/protocol.py)
and [node-magichome Control.js](https://github.com/jangxx/node-magichome/blob/master/lib/Control.js).

- **Discovery.** UDP broadcast `HF-A11ASSISTHREAD` to port 48899. Each controller answers
  `192.168.1.60,B4E842E10588,AK001-ZJ2145` (IP, MAC, module). Then `AT+LVER\r` to the same port gives
  `+ok=<model>_<version>_<date>_<info>`, e.g. `+ok=07_06_20210106_ZG-BL`
  ([scanner.py](https://github.com/lightinglibs/flux_led/blob/master/flux_led/scanner.py)). Manual IP entry works too.
- **Pairing / auth.** None. Anyone on the LAN can connect to TCP 5577. Nothing to store but host and MAC.
- **Framing.** Most models: bytes then one checksum byte, the low 8 bits of the sum. Very old
  "original" controllers use `0xCC ... 0x33` without a checksum (`ProtocolLEDENETOriginal`).
- **Power.** `71 23 0F` on, `71 24 0F` off (+ checksum). Reply `0F 71 23|24 ..`.
- **Colour / white.** 8-byte (most): `31 RR GG BB WW 00|F0|0F 0F`; 9-byte (RGBCW): `31 RR GG BB WW CW mode 0F`.
  `31` saves the level across power loss, `41` does not. `mode` `F0` = colour, `0F` = whites, `00` = both.
- **Built-in effects.** `61 <pattern 0x25..0x38> <delay> 0F`: 20 fixed effects (seven-colour cross
  fade, red gradual change, strobe ...), speed as delay. Addressable models use other commands (A1..A7).
- **State read-back.** `81 8A 8B` (+ checksum `96`). 14-byte reply: `81 <model> <23 on/24 off>
<pattern> <mode> <speed> R G B WW <version> CW <colour mode> <checksum>`. So power, colour, white
  level, effect and speed are all readable. Poll it; there is no push over TCP 5577.
- **Cloud off.** `AT+SOCKB\r` on UDP 48899 shows the vendor relay; `AT+SOCKB=NONE\r` turns it off.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
export type LinkKind = /* ... */ | 'magichome';

// A Magic Home (Zengge LEDnet) controller on the home network. No key: TCP 5577 is open on the LAN.
// `model` is the model byte from AT+LVER or the state reply; it picks the protocol variant.
| { kind: 'magichome'; host: string; mac: string; model: number; protocol?: 'original' | '8byte' | '9byte' | 'addressable' }

export type LightChannels = 'dim' | 'cct' | 'rgb' | 'rgbw' | 'rgbcw';

export interface LightState {
  power: boolean;
  /** 0..100 */
  brightness: number;
  /** Set when the light shows a colour. */
  rgb?: [number, number, number];
  /** Kelvin, when it shows white (CCT or WW/CW). */
  kelvin?: number;
  /** A built-in effect id (0x25..0x38 for most), when one is running. */
  effect?: number;
  /** 1..100, for effects. */
  effectSpeed?: number;
}

// Command
| { kind: 'light.set'; state: LightState }

// Reported (polled via 81 8A 8B)
| { kind: 'light'; state: LightState }

// Capabilities
lightChannels?: LightChannels;
lightEffects?: number[];
```

A generic `light` kind (not `magichome`) lets WiZ, Tasmota and others share one screen; the link
kind carries the vendor.

## Risks and open questions

- **Which brands in India?** Most sold units carry no platform name. Open question: a list of
  Amazon.in / Flipkart listings that say "Magic Home" or "Surp Life" app.
- **Protocol variants.** At least a dozen; a wrong guess sends wrong bytes. Use the model byte and
  flux_led's table. Addressable (A1..A7) effects are a larger job; ship RGB/W/CCT first.
- **LGPL.** flux_led cannot be copied into MIT `src/`. Keep any port in an LGPL folder or write from the spec.
- **Wi-Fi setup.** A new controller starts as an access point (`LEDnet...`). Joining it to the home
  Wi-Fi is done in the Magic Home app today. We have not checked a local, documented way; for now the
  add flow asks the user to set it up in Magic Home first, then finds it on the LAN.
- **Firmware updates** pushed by the Magic Home app may change behaviour; HA lists some models as
  unsupported. No auth today, but that could change.
- **No push.** State has to be polled; keep the interval long (for example every 10 s on screen only).
- **BLE-only strips** (LEDnetWF) look the same in shops but are a different protocol.
