# Home theatre / AV receiver (`avr`)

## What it is

An AV receiver (AVR) or "home theatre" sits between the sources (TV, set-top box, console, Blu-ray) and the speakers. The user mostly wants three things: volume and mute, the input, and the sound mode (movie, music, stereo).

In India the market splits in two:

- **Networked AV receivers** (Denon, Marantz, Yamaha, Onkyo, Pioneer, Integra). Sold through Indian dealers and Amazon India; most models from about 2012 have Ethernet or Wi-Fi.
- **IR-only home theatres and soundbars** (Sony HT/MHC series, Philips, Zebronics, boAt, JBL Cinema, LG and Samsung soundbars). This is most of the volume in India. They have no open LAN protocol; the IR remote is the only local path.

## Transports

| Transport                                                                                | Brands                                                     | Read-back                                         | Source                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Telnet, TCP 23, plain text lines (`MV42`, `SITV`, `MSMOVIE`)                             | Denon, Marantz                                             | Yes: the receiver pushes every change as an event | [denonavr const.py](https://github.com/ol-iver/denonavr/blob/main/denonavr/const.py) (`DENONAVR_TELNET_COMMANDS`), [api.py](https://github.com/ol-iver/denonavr/blob/main/denonavr/api.py) (telnet connection, events)               |
| HTTP, port 80 or 8080 (`/goform/AppCommand.xml`)                                         | Denon, Marantz                                             | Yes (poll)                                        | [denonavr const.py](https://github.com/ol-iver/denonavr/blob/main/denonavr/const.py) (`port=8080`, `/description.xml`)                                                                                                               |
| HTTP JSON, Yamaha Extended Control (`/YamahaExtendedControl/v1/main/setVolume?volume=…`) | Yamaha MusicCast (2017+)                                   | Yes: `getStatus`, plus UDP event push             | [aiomusiccast pyamaha.py](https://github.com/vigonotion/aiomusiccast/blob/main/aiomusiccast/pyamaha.py) (`GET_STATUS`, `SET_POWER`, `SET_VOLUME`, `SET_INPUT`)                                                                       |
| YNCA, TCP 50000, text lines                                                              | Older Yamaha RX-V                                          | Yes                                               | [mvdwetering/ynca](https://github.com/mvdwetering/ynca)                                                                                                                                                                              |
| eISCP, TCP 60128 (`!1PWR01`, `!1MVL28`, `!1SLI12`)                                       | Onkyo, Pioneer (2016+), Integra                            | Yes: the receiver echoes every change             | [onkyo-eiscp core.py](https://github.com/miracle2k/onkyo-eiscp/blob/master/eiscp/core.py) (`ONKYO_PORT = 60128`), [commands.py](https://github.com/miracle2k/onkyo-eiscp/blob/master/eiscp/commands.py) (`PWR`, `MVL`, `AMT`, `SLI`) |
| IR (NEC, Kaseikyo, Sony SIRC)                                                            | All of the above, plus Sony, Philips, Zebronics, soundbars | No                                                | [Flipper-IRDB Audio_and_Video_Receivers](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Audio_and_Video_Receivers), [Flipper-IRDB SoundBars](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/SoundBars)                       |

No cloud is needed for any of these. Sony's newer STR/HT models also have a local "Audio Control API" (JSON over HTTP, [python-songpal](https://github.com/rytilahti/python-songpal)), but the Sony home theatres sold in India in volume are IR only.

## Candidate repos

Stars are from GitHub search where the rate limit allowed; last commit is from a shallow clone on 2026-12-21.

| Repo                                                                            | License                                          | Stars | Last commit | Language   | Covers                                                                                                                                  |
| ------------------------------------------------------------------------------- | ------------------------------------------------ | ----- | ----------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| [ol-iver/denonavr](https://github.com/ol-iver/denonavr)                         | MIT                                              | 202   | 2026-11-14  | Python     | Denon/Marantz: SSDP discovery, HTTP + telnet, power, volume, mute, input, sound mode, events. Used by Home Assistant.                   |
| [vigonotion/aiomusiccast](https://github.com/vigonotion/aiomusiccast)           | MIT                                              | 14    | 2026-12-07  | Python     | Yamaha YXC: discovery (`X_yxcControlURL` in the UPnP description), status, power, volume, input, sound program. Used by Home Assistant. |
| [mvdwetering/ynca](https://github.com/mvdwetering/ynca)                         | MIT                                              | n/a   | 2026-12-08  | Python     | Older Yamaha YNCA text protocol.                                                                                                        |
| [miracle2k/onkyo-eiscp](https://github.com/miracle2k/onkyo-eiscp)               | MIT                                              | 508   | 2023-02-14  | Python     | Onkyo/Pioneer eISCP: UDP broadcast discovery, full command table in YAML/py. Not very active, but the protocol is stable.               |
| [tillbaks/node-eiscp](https://github.com/tillbaks/node-eiscp)                   | MIT                                              | 31    | 2018-02-15  | JavaScript | eISCP in JS; old but small and readable.                                                                                                |
| [wuub/rxv](https://github.com/wuub/rxv)                                         | BSD-3                                            | n/a   | 2021-01-25  | Python     | Old Yamaha RX-V XML API (pre-MusicCast).                                                                                                |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB)               | CC0                                              | n/a   | 2026-12-08  | data       | IR codes: Denon, Marantz, Onkyo, Yamaha, Sony STR-DH550/590/DN1080, Philips receivers; Sony, Philips, Samsung, LG soundbars.            |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266) | LGPL-2.1                                         | n/a   | 2026-08-23  | C++        | IR protocol encoders (NEC, Sony, Kaseikyo/Panasonic, Denon). Code goes under `src/ir/lgpl/` only.                                       |
| [probonopd/irdb](https://github.com/probonopd/irdb)                             | custom (notice + inform + free units on request) | n/a   | 2026-12-20  | data       | IR codes incl. Denon, Onkyo, Philips, Sony, Yamaha. License has extra duties; prefer Flipper-IRDB.                                      |

## Recommendation

1. **IR first**, from [Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB) (CC0, can be copied). It covers the brands most Indian homes have (Sony, Philips) and the AVR brands. Encoders for NEC, Kaseikyo and SIRC follow the existing IR catalogue path. Example: the Denon file encodes Power, Vol_up and Mute as Kaseikyo address `41 54 32 00` ([Denon files](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Audio_and_Video_Receivers/Denon)).
2. **LAN for Denon/Marantz** with the telnet protocol, ported from [denonavr](https://github.com/ol-iver/denonavr) (MIT). Simplest wire format, push events, the most-sold networked AVR in India.
3. **LAN for Yamaha (YXC)** from [aiomusiccast](https://github.com/vigonotion/aiomusiccast) (MIT): plain HTTP GETs, easy from React Native `fetch`.
4. **LAN for Onkyo/Pioneer (eISCP)** from [onkyo-eiscp](https://github.com/miracle2k/onkyo-eiscp) (MIT): one TCP socket, 16-byte header plus `!1CMDxx`.

All three LAN protocols need a raw TCP or UDP socket (telnet, eISCP, SSDP), which the app already needs for Gree and TV discovery.

## Protocol sketch

**Discovery**

- Denon/Marantz and Yamaha: SSDP M-SEARCH for `urn:schemas-upnp-org:device:MediaRenderer:1`, then read the description XML; Yamaha has `X_yxcControlURL` ([denonavr ssdp.py](https://github.com/ol-iver/denonavr/blob/main/denonavr/ssdp.py), [aiomusiccast](https://github.com/vigonotion/aiomusiccast/blob/main/aiomusiccast/musiccast_device.py)).
- Onkyo/Pioneer: UDP broadcast `!xECNQSTN` to port 60128; the reply carries model and port ([onkyo-eiscp core.py](https://github.com/miracle2k/onkyo-eiscp/blob/master/eiscp/core.py)).

**Pairing / auth**: none. Any client on the LAN can send commands. Turn-on from standby only works when the receiver's "Network control" / "Network standby" setting is on.

**Key commands**

| Action     | Denon telnet                                 | Yamaha YXC                       | Onkyo eISCP                |
| ---------- | -------------------------------------------- | -------------------------------- | -------------------------- |
| Power      | `ZMON` / `ZMOFF`                             | `main/setPower?power=on`         | `PWR01` / `PWR00`          |
| Volume     | `MVUP`, `MVDOWN`, `MV42`                     | `main/setVolume?volume=n`        | `MVLUP`, `MVL28` (hex)     |
| Mute       | `MUON` / `MUOFF`                             | `main/setMute?enable=true`       | `AMT01` / `AMT00`          |
| Input      | `SITV`, `SIBD`, `SIGAME`, `SIBT`             | `main/setInput?input=hdmi1`      | `SLI12` (TV), `SLI10` (BD) |
| Sound mode | `MSMOVIE`, `MSMUSIC`, `MSSTEREO`, `MSDIRECT` | `main/setSoundProgram?program=…` | `LMD00` (stereo), …        |

**State read-back**: Denon pushes `MV425`, `SITV`, `MSSTEREO` lines; Yamaha `main/getStatus` returns `power`, `volume`, `mute`, `input`, `sound_program`; Onkyo echoes `!1MVL28` etc. after every change, and answers `QSTN` queries. Denon volume `MV` runs 0–98 with a half step (`MV425` = 42.5); dB = value − 80.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'avr';
export type LinkKind = /* … */ | 'denon' | 'yxc' | 'eiscp';

// Link additions
| { kind: 'denon'; host: string; mac?: string }            // telnet 23 (+ HTTP 8080 for names)
| { kind: 'yxc'; host: string; mac?: string; zone: 'main' | 'zone2' }
| { kind: 'eiscp'; host: string; port: number; mac?: string }
// IR stays { kind: 'ir'; remoteId: 'denon-avr/rc1253' } etc.

export type AvrSoundMode = 'movie' | 'music' | 'stereo' | 'direct';
export interface AvrInput { id: string; label: string }   // id is the receiver's own (SITV, hdmi1, 12)
export interface AvrState {
  power: boolean;
  volume?: number;   // 0..98 receiver units; missing over IR
  muted?: boolean;
  inputId?: string;
  soundMode?: AvrSoundMode;
}

// Command additions
| { kind: 'avr.power'; on: boolean }
| { kind: 'avr.volume'; step: 1 | -1 }      // key press, not idempotent; the only volume command over IR
| { kind: 'avr.setVolume'; volume: number } // LAN only
| { kind: 'avr.mute'; on?: boolean }        // IR: toggle
| { kind: 'avr.input'; inputId: string }
| { kind: 'avr.soundMode'; mode: AvrSoundMode }

// Reported addition
| { kind: 'avr'; state: AvrState }

// Capabilities addition
avr?: { readBack: boolean; inputs: AvrInput[]; soundModes: AvrSoundMode[]; setVolume: boolean };
```

`isIdempotent` would count `avr.power` (with `on`), `avr.setVolume`, `avr.input` and `avr.soundMode`, not `avr.volume` or a toggle mute. LAN drivers implement `observe`. IR drivers do not, so the screen shows no number and no selected input.

## Risks and open questions

- Denon telnet takes **one client at a time** on many models; the Denon app or Home Assistant may hold it. Fall back to HTTP `AppCommand.xml` polling ([denonavr api.py](https://github.com/ol-iver/denonavr/blob/main/denonavr/api.py)).
- Turn-on from standby needs the receiver's network standby setting; otherwise only IR can wake it.
- Input names and IDs differ per model. Read them from the receiver over LAN; over IR, use the key names in the code file.
- IR discrete codes: many soundbars only have an "Input" cycle key, not one key per input. The IR screen should then show one Input key.
- Most Indian home theatres (Zebronics, boAt) are not in Flipper-IRDB; codes would have to be learned or added. Open question: is learning in scope?
- probonopd/irdb's license asks for notice and free units; avoid copying from it.
- Android local network permission and iOS Local Network prompt apply, as for TVs.
