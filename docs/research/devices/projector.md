# Projectors (PJLink over Wi-Fi or LAN, and IR)

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

A projector shows a picture on a wall or screen. Two kinds matter for One Remote:

- **Business and home-cinema projectors** (Epson EB and EH, BenQ, ViewSonic, Optoma, Sony, NEC,
  Panasonic, Hitachi/Maxell, Acer). Most models with a LAN port, and many with Wi-Fi, speak
  **PJLink**, a vendor-neutral control protocol from JBMIA
  ([PJLink site](https://pjlink.jbmia.or.jp/english/)). All of them also ship an IR remote.
- **Budget LED projectors** sold online in India (Egate, WZATCO, Portronics, XElectron and
  similar). They usually run Android or a closed OS and ship only an IR remote. We found no
  source that says they speak PJLink (open question below).

Which brands sell most in India is not backed by a source here; the list above is the brands that
have code sets in [Flipper-IRDB `Projectors/`](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Projectors)
(Epson, BenQ, ViewSonic, Optoma, Sony, LG, Acer, NEC, Panasonic, Hitachi, Vivitek and about 50 more).

## Transports

| Transport                                                                      | Local? | Notes                                                                                                                                                                                    |
| ------------------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PJLink Class 1, TCP 4352                                                       | Yes    | Power, input, picture/sound mute, errors, lamp hours, name. ASCII lines ending in CR. [Class 1 spec](https://pjlink.jbmia.or.jp/english/data/5-1_PJLink_eng_20131210.pdf)                |
| PJLink Class 2, TCP + UDP 4352                                                 | Yes    | Adds search by UDP broadcast, pushed status notifications, input names, freeze, volume up/down, filter hours. [Class 2 spec](https://pjlink.jbmia.or.jp/english/data_cl2/PJLink_5-1.pdf) |
| IR (NEC / NECext, some raw)                                                    | Yes    | Every projector. One-way: no state read-back. [Flipper-IRDB BenQ_W1070.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Projectors/BenQ/BenQ_W1070.ir)                             |
| Vendor serial/LAN protocols (Epson ESC/VP21, Panasonic NTCONTROL, BenQ RS-232) | Yes    | Richer, but one per brand. Not needed for a first version. [peschuster/ntcontrol-connection](https://github.com/peschuster/ntcontrol-connection)                                         |
| Vendor apps (Epson iProjection etc.)                                           | LAN    | Screen mirroring, not control. Out of scope.                                                                                                                                             |

No cloud is needed for any of these.

## Candidate repos

| Repo                                                                                                    | License                                                                              | Stars                  | Last push         | Language    | Covers                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------- | ----------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [jtjart/aiopjlink](https://github.com/jtjart/aiopjlink) (PyPI `aiopjlink2` 2.1.0)                       | MIT ([LICENSE](https://raw.githubusercontent.com/jtjart/aiopjlink/main/LICENSE))     | n/a (API rate-limited) | 2026 (used by HA) | Python      | Class 1 + 2, MD5 and SHA-256 auth, UDP search, notifications, typed. Used by [Home Assistant `pjlink`](https://github.com/home-assistant/core/blob/dev/homeassistant/components/pjlink/manifest.json) (`aiopjlink2==2.0.0`, `local_polling`) |
| [benoitlouy/pypjlink](https://github.com/benoitlouy/pypjlink) (`pypjlink2`)                             | Apache-2.0 ([setup.py](https://github.com/benoitlouy/pypjlink/blob/master/setup.py)) | n/a                    | older             | Python      | Class 1, MD5 auth; clear state tables ([projector.py](https://github.com/benoitlouy/pypjlink/blob/master/pypjlink/projector.py))                                                                                                             |
| [AlanSRU/ioBroker.pjlink-class2](https://github.com/AlanSRU/ioBroker.pjlink-class2)                     | MIT                                                                                  | 0                      | 2026-09-25        | TypeScript  | Class 1 + 2 without a library, notifications, search ([README](https://github.com/AlanSRU/ioBroker.pjlink-class2/blob/main/README.md))                                                                                                       |
| [bitfocus/companion-module-generic-pjlink](https://github.com/bitfocus/companion-module-generic-pjlink) | MIT                                                                                  | 7                      | 2026-12-20        | JavaScript  | Class 1 + 2, Stream Deck control, maintained                                                                                                                                                                                                 |
| [sy1vain/node-pjlink](https://github.com/sy1vain/node-pjlink)                                           | none                                                                                 | 20                     | 2021-05-27        | JavaScript  | Class 1. No license: read only                                                                                                                                                                                                               |
| [multiOTP/pjlink](https://github.com/multiOTP/pjlink)                                                   | LGPL-3.0                                                                             | 14                     | 2022-10-21        | PHP         | Class 1 + 2. Reference only                                                                                                                                                                                                                  |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB) `Projectors/`                         | CC0-1.0 ([LICENSE](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/LICENSE))      | large                  | active            | `.ir` files | 128 projector files, 2,255 buttons (counted from a sparse clone)                                                                                                                                                                             |
| [probonopd/irdb](https://github.com/probonopd/irdb)                                                     | NOASSERTION                                                                          | 1389                   | 2026-12-20        | CSV         | Projector code sets for 3M, Acer, BenQ, Epson, Dell and more ([index](https://raw.githubusercontent.com/probonopd/irdb/master/codes/index)). License unclear: check before use                                                               |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266)                         | LGPL-2.1                                                                             | 3689                   | 2026-08-23        | C++         | NEC encoder only; projectors need no special protocol. Code would live under `src/ir/lgpl/` if used                                                                                                                                          |

GPL repos ([DaveThw/PJLink](https://github.com/DaveThw/PJLink), [ccook5/open-av-controller](https://github.com/ccook5/open-av-controller))
were skipped: reference only.

## Recommendation

- **LAN: write a small TypeScript PJLink client from the spec**, checked against
  [aiopjlink](https://github.com/jtjart/aiopjlink) (MIT, typed, used by Home Assistant, covers
  Class 2 and SHA-256 auth). The protocol is a few ASCII lines over one TCP socket, so a port
  is small. MIT means we may copy ideas and tables with a notice.
- **IR: Flipper-IRDB `Projectors/`** (CC0). Most files are parsed NEC/NECext, which the app's
  IR layer can already send (e.g. BenQ W1070 Power `NECext 00 30 / 4F B0`, discrete Off
  `4E B1`, HDMI 1 `58 A7`, in [BenQ_W1070.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Projectors/BenQ/BenQ_W1070.ir)).
  Some Epson buttons are raw captures ([Epson-EB-X49.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Projectors/Epson/Epson-EB-X49.ir)).

## Protocol sketch (PJLink)

From the [Class 1](https://pjlink.jbmia.or.jp/english/data/5-1_PJLink_eng_20131210.pdf) and
[Class 2](https://pjlink.jbmia.or.jp/english/data_cl2/PJLink_5-1.pdf) specs and
[pypjlink projector.py](https://github.com/benoitlouy/pypjlink/blob/master/pypjlink/projector.py):

- **Discovery:** Class 2 only: broadcast `%2SRCH\r` to UDP 4352; each projector answers
  `%2ACKN=<MAC>`. Class 1 projectors are added by IP address.
- **Connect:** TCP 4352. The projector greets with `PJLINK 0` (no password) or
  `PJLINK 1 <random>` (password). With a password, the first command is prefixed with
  `md5(random + password)` as 32 hex digits (Class 2 adds SHA-256, see aiopjlink README).
  A wrong password gives `PJLINK ERRA`.
- **Commands** (`%1` = Class 1, `%2` = Class 2):
  - `%1POWR 1` / `%1POWR 0`; `%1POWR ?` returns `0` off, `1` on, `2` cooling, `3` warming up.
  - `%1INPT 31` picks an input (`1x` RGB, `2x` video, `3x` digital/HDMI, `4x` storage, `5x` network);
    `%1INST ?` lists the inputs it has; `%2INNM ?31` gives an input's name.
  - `%1AVMT 31` blanks picture and sound, `30` restores; `%1AVMT ?` reads it.
  - `%2FREZ 1/0` freeze; `%2SVOL 1/0` speaker volume up/down (no absolute level).
  - `%1ERST ?` returns six digits: fan, lamp, temperature, cover, filter, other (0 ok, 1 warning, 2 error).
  - `%1LAMP ?` returns lamp hours and on/off; `%2FILT ?` filter hours.
  - `%1NAME ?`, `%1INF1 ?` (maker), `%1INF2 ?` (model), `%1CLSS ?` (class).
- **Errors:** `ERR1` unknown command, `ERR2` bad parameter, `ERR3` not now (e.g. during warm-up),
  `ERR4` projector failure.
- **State read-back:** poll `POWR`, `INPT`, `AVMT`, `ERST` (HA polls). Class 2 projectors also push
  `%2POWR=`, `%2INPT=`, `%2ERST=`, `%2LKUP=` to UDP 4352 (aiopjlink README, "status notifications").

IR has none of this: no read-back, no input list. Many projectors ask for a second Power press
to turn off; codes with a discrete Off (BenQ above) avoid that.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'projector';
export type LinkKind = /* existing */ | 'pjlink';

// in Link:
| { kind: 'pjlink'; host: string; mac?: string; class: 1 | 2; passwordRef?: string }
// IR projectors reuse { kind: 'ir'; remoteId: 'benq-projector/w1070' }

export type ProjectorPower = 'off' | 'on' | 'warming' | 'cooling';
export type ProjectorKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'menu' | 'back' | 'source'
  | 'volumeUp' | 'volumeDown';

export interface ProjectorState {
  power: ProjectorPower;
  inputId?: string;            // PJLink code, e.g. '31'
  inputs?: { id: string; label: string }[];
  blank?: boolean;             // AVMT 31
  freeze?: boolean;            // Class 2
  lampHours?: number;
  /** From ERST: only the parts that are not ok. */
  warnings?: ('fan' | 'lamp' | 'temp' | 'cover' | 'filter' | 'other')[];
}

// in Command:
| { kind: 'projector.power'; on: boolean }
| { kind: 'projector.input'; inputId: string }
| { kind: 'projector.blank'; on: boolean }
| { kind: 'projector.freeze'; on: boolean }
| { kind: 'projector.key'; key: ProjectorKey }

// in Reported:
| { kind: 'projector'; state: ProjectorState }
```

`projector.power`, `.input`, `.blank` and `.freeze` are idempotent over PJLink (add them to
`isIdempotent`). Over IR only discrete codes are; a toggle Power is not. A `pjlink` driver would
implement `observe` by polling every few seconds while the screen is open, or by listening for
Class 2 notifications. `capabilities` would expose `freeze` and `volume` only for Class 2.

## Risks and open questions

- **Passwords.** PJLink is often on with a password set in the projector's network menu; defaults
  differ per brand. The add flow needs a password step and must show `ERRA` plainly.
- **PJLink may be off** by default, or only on in a "standby: network on" mode. If it is off while
  the projector is in standby, power on over LAN fails; IR still works.
- **Warm-up and cool-down** take 30 s to a few minutes; commands return `ERR3` then. The UI must
  show these states, not fail.
- **Budget Android projectors**: no PJLink found. Some may run the Android TV remote service; that
  would make them a TV in this app, not a projector. Unverified.
- **probonopd/irdb license** is unclear; prefer Flipper-IRDB (CC0).
- Market share in India is not sourced here.
- GitHub API was rate-limited during this research, so some star counts and dates are missing.
