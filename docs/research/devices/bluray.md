# DVD / Blu-ray player

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

A disc player under the TV: DVD, Blu-ray or 4K UHD Blu-ray. Every one ships with an IR remote.
Brands that matter in India: Sony (BDP-S1700, BDP-S5200, UBP-X700), LG (BP250, BP350, UBK80),
Panasonic (DMP-BDT167, DP-UB420/UB820), Philips (BDP2501, BDP2700), Samsung (older BD-J/E models),
plus many cheap DVD players (Philips, Sony DVP-SR, local brands). Sales are falling, so most of
these are older units that will never get new firmware.

## Transports

| Transport                                         | Local?                    | Who                                                   | Notes                                                                                                                                                                                                |
| ------------------------------------------------- | ------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IR (38 to 40 kHz)                                 | Yes                       | Every player                                          | One-way. Power is a toggle on every set we checked. No state read-back.                                                                                                                              |
| Sony IRCC over HTTP (UPnP SOAP, port 50001/50002) | Yes                       | Sony network players (TV SideView era)                | Needs a one-time PIN registration on the player. Can read the transport state over UPnP AVTransport. [sonyapilib device.py](https://github.com/alexmohr/sonyapilib/blob/master/sonyapilib/device.py) |
| Panasonic `/WAN/dvdr/dvdr_ctrl.cgi` over HTTP     | Yes                       | Panasonic DMP-BDT 2012 line; UB models "very limited" | No pairing; same subnet only. Reads play status. [python-panacotta README](https://github.com/u1f35c/python-panacotta)                                                                               |
| HDMI-CEC                                          | Yes, but not from a phone | All HDMI players                                      | Only the TV can send it. Out of scope.                                                                                                                                                               |
| Vendor cloud                                      | n/a                       | None                                                  | No player needs a cloud.                                                                                                                                                                             |

## Candidate repos

Stars could not be read: the GitHub API is not enabled for this session. Last commit is from a
shallow clone.

| Repo                                                                                         | License                                                                                 | Last commit | Language   | Covers                                                                                                                                              |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB) `Blu-Ray/`, `DVD_Players/` | CC0-1.0                                                                                 | 2026-12-08  | `.ir` text | 45 Blu-ray remotes (Sony 15, LG 8, Samsung 6, Panasonic 5, Philips 3, Pioneer, Oppo ...) and ~30 DVD remotes. Decoded protocol + address + command. |
| [probonopd/irdb](https://github.com/probonopd/irdb) `codes/<Brand>/Blu-Ray`, `DVD Player`    | Own license, see [LICENSE.md](https://github.com/probonopd/irdb/blob/master/LICENSE.md) | 2026-12-20  | CSV        | Function, protocol, device, subdevice, command. Good cross-check for LG, Panasonic, Philips DVD.                                                    |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266)              | LGPL-2.1                                                                                | active      | C++        | Encoders for every protocol needed: Sony SIRC 12/15/20, NEC, Samsung32, Panasonic/Kaseikyo, RC6. The app already ports this under `src/ir/lgpl/`.   |
| [alexmohr/sonyapilib](https://github.com/alexmohr/sonyapilib)                                | MIT                                                                                     | 2024-06-03  | Python     | Sony IRCC: UPnP discovery, PIN registration, command list, play status, Wake-on-LAN.                                                                |
| [u1f35c/python-panacotta](https://github.com/u1f35c/python-panacotta)                        | GPL-3.0                                                                                 | 2023-05-11  | Python     | Panasonic BD HTTP keys and status. GPL: reference only, never copy.                                                                                 |

## Recommended source

**IR first, from Flipper-IRDB (CC0).** Every player in India has IR, and CC0 lets us copy the
address and command numbers into `src/ir/codes/` with no conditions. The protocol encoders are
public (NEC is already in [`src/ir/nec.ts`](../../../src/ir/nec.ts)); Sony SIRC, RC6 and Kaseikyo
can be written from the public specs or ported from IRremoteESP8266 under `src/ir/lgpl/`.

The two LAN paths are later, optional extras. They cover few players sold here, both are old,
and neither is maintained. sonyapilib (MIT) is a usable reference for Sony if we ever add it.

## Protocol sketch (IR)

No discovery and no pairing. Setup is the same "pick a brand, test the remotes one by one" step
the fan and AC use. Example key codes (Flipper-IRDB):

| Brand / remote       | Protocol  | Address  | Power | Play | Pause | Stop | Eject  | Source                                                                                              |
| -------------------- | --------- | -------- | ----- | ---- | ----- | ---- | ------ | --------------------------------------------------------------------------------------------------- |
| Sony BDP-S5200       | SIRC20    | 5A 1C    | 15    | 1A   | 19    | 18   | 16     | [file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Blu-Ray/Sony/Sony_BDP-S5200.ir)           |
| LG BD650L            | Samsung32 | 2D       | 30    | 31   | 38    | 39   | 36     | [file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Blu-Ray/LG/LG_BD650L.ir)                  |
| Panasonic DMP-BDT167 | Kaseikyo  | B0 02 20 | D0 03 | A0   | 60    | 00   | 10     | [file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Blu-Ray/Panasonic/Panasonic_DMPBDT167.ir) |
| Philips BDP2700      | RC6       | 46       | C7    | 2C   | 30    | 31   | 31 (?) | [file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Blu-Ray/Philips/Philips_BDP2700.ir)       |

Key set common to the files: power, eject, D-pad + OK, back/return, home, top menu, pop-up menu,
play, pause, stop, previous, next, rewind, fast forward, subtitle, audio, display/info. Sony and
Panasonic remotes also carry Netflix/YouTube keys; Sony and Philips have number keys.

State read-back: **none over IR**. The app cannot know if the player is on, playing or has a disc.
Power is a toggle, so the UI must not show on/off as a fact.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'bluray';
// Link: no new kind. IR uses { kind: 'ir'; remoteId: 'sony-bd/sirc20' }.

export type DiscKey =
  | 'power'
  | 'eject'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ok'
  | 'back'
  | 'home'
  | 'topMenu'
  | 'popUpMenu'
  | 'play'
  | 'pause'
  | 'stop'
  | 'prev'
  | 'next'
  | 'rewind'
  | 'fastForward'
  | 'subtitle'
  | 'audio'
  | 'info';

// Command:
//   | { kind: 'disc.key'; key: DiscKey }
// Not idempotent (a key press), so isIdempotent() stays as it is.

export interface DiscCaps {
  /** Keys this remote has; the screen hides the rest. */
  keys: DiscKey[];
}
// Capabilities: disc?: DiscCaps
// Reported: nothing for IR. A later Sony IRCC link could add
//   { kind: 'bluray'; state: { transport: 'playing' | 'paused' | 'stopped' | 'noMedia' } }.
```

The IR driver in `src/ir/driver.ts` would gain a `disc.key` branch that looks the key up in the
remote's `keys` map, like the TV and fan keys today.

## Risks and open questions

- No read-back: "is it on?" can't be answered. The card shows the last key sent, not a state.
- Toggle power: a missed press leaves the app and player out of step; the Power key is just a key.
- Data quality: Philips BDP2700 has the same command (0x31) for Stop and Eject in Flipper-IRDB.
  Each code set needs a test press before it ships.
- Cheap local DVD brands have no code sets in either database; "No codes yet" covers them.
- SIRC needs the frame repeated (3 times minimum) to be accepted; the emitter must send repeats.
- probonopd/irdb's own license must be read before copying anything from it.
- Sony IRCC and Panasonic HTTP: left out for now; few units, old firmware, unmaintained libraries.
