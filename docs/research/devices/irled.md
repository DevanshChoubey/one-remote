# IR LED strip / RGB fairy lights (24 and 44 key remotes)

Slug `irled`. Status: research and mock only. No app code yet.

## What it is

Cheap 12 V or USB RGB LED strips, fairy lights, curtain lights and "5050 SMD" kits ship with a small IR receiver on the wire and a credit-card remote with 24 or 44 keys. They are sold unbranded or under resellers' names on Amazon.in, Flipkart and in local markets (the controller inside is the same generic part, so the brand on the box does not matter). Branded Indian sellers such as Wipro, Philips and Syska mostly sell Wi-Fi strips instead; those are other kinds (`wiz`, `tuya`, `magichome`, `bleled`).

What matters is the remote, not the brand:

- **24-key remote**: rows Brighter, Dimmer, Off, On; then Red, Green, Blue, White; then 12 shade keys and Flash, Strobe, Fade, Smooth. Separate On and Off keys.
- **44-key remote**: Brighter, Dimmer, Play/Pause, Power (one toggle); 20 colour keys; Red/Green/Blue up and down; Quick, Slow; DIY 1 to 6; Auto, Flash, Jump 3, Jump 7, Fade 3, Fade 7.

## Transports

- **IR, NEC protocol, 38 kHz.** This is the only way in. The receiver is one-way: there is no state read-back, no discovery and no pairing. ([Flipper-IRDB LED_Lighting](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/LED_Lighting))
- No Wi-Fi, no Bluetooth, no cloud. Strips with an app are a different product (see `bleled`, `magichome`, `tuya`).

The app already sends NEC frames with `necSignal()` in `src/ir/nec.ts` and already takes fan codes from Flipper-IRDB (`src/ir/codes/atomberg.ts`). This device fits that path with no new transport.

## Candidate sources

Star counts could not be read: the GitHub API is not enabled for this session. Last commit dates come from shallow clones on 2026-12-21.

| Repo                                                                                      | License               | Stars    | Last commit | Language           | What it covers                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------- | --------------------- | -------- | ----------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB)                         | CC0-1.0               | not read | 2026-12-08  | Flipper `.ir` text | 191 files under `LED_Lighting/`, incl. `Unknown/LED_RGB.ir` (24-key, NECext 00 EF), `Unknown/44_LED_Strip.ir` and `Unknown/44_Button_LED.ir` (44-key, NEC 00), `Sylvania/Sylvania_24_Button_LED.ir` (a second 24-key code set, NEC 00) |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266)           | LGPL-2.1              | not read | 2026-08-23  | C++                | NEC encoder and decoder; no LED code tables we need. Reference only.                                                                                                                                                                   |
| [Arduino-IRremote/Arduino-IRremote](https://github.com/Arduino-IRremote/Arduino-IRremote) | MIT                   | not read | 2026-11-20  | C++                | NEC encoder and decoder, examples. Reference only; we already have `necSignal`.                                                                                                                                                        |
| [probonopd/irdb](https://github.com/probonopd/irdb)                                       | no license file found | not read | not read    | CSV                | Crowd codes by brand. No clear license, so not used.                                                                                                                                                                                   |

## Recommended source

**Flipper-IRDB, `LED_Lighting/Unknown/LED_RGB.ir` and `LED_Lighting/Unknown/44_LED_Strip.ir`**, with `Sylvania/Sylvania_24_Button_LED.ir` as a second 24-key set. It is CC0 (no copyleft, nothing to keep apart), it is the source the app already uses for Atomberg, and the files are plain parsed NEC frames that map 1:1 to `necSignal` after the same per-byte bit reversal described in `src/ir/codes/atomberg.ts`.

## Protocol sketch

- **Discovery**: none. The user picks the remote (24 or 44 keys) and the app tests one key: "Did it turn red?" Same pattern as the IR fan test (`S.addIrTest`).
- **Pairing / auth**: none.
- **Frames** (Flipper bytes are LSB first; `necSignal` takes MSB first, so reverse each byte):
  - 24-key, NECext address `00 EF` → 32-bit prefix `0x00F7`. Commands from `LED_RGB.ir`: Brighter `00`, Dimmer `01`, On `03`, Red `04`, Green `05`, Blue `06`, White `07`, Flash `0B`, Strobe `0F`, Fade `13`, Smooth `17`. Off is `02` (the standard layout; `LED_RGB.ir` omits it, `V-TAC_VT5050_LED_Strip.ir` lists `02`). Example: On = `0x00F7C03F`.
  - 44-key, NEC address `00` → prefix `0x00FF`. From `44_LED_Strip.ir`: Power `40`, Step/Play `41`, Brighter `5C`, Dimmer `5D`, Red `58`, Green `59`, Blue `45`, White `44`, Red up/down `18`/`14`, Green up/down `19`/`15`, Blue up/down `1A`/`16`. From `44_Button_LED.ir` (its effect labels; `44_LED_Strip.ir` names the same keys A to K): Quick `17`, Slow `13`, DIY 1-6 `0C 0D 0E 08 09 0A`, Auto `0F`, Flash `0B`, Jump 3 `04`, Jump 7 `05`, Fade 3 `06`, Fade 7 `07`. Example: Power = `0x00FF02FD`.
- **State read-back**: none. IR is one-way. The app can only say what it sent last.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'irled';

// No new LinkKind: it is { kind: 'ir'; remoteId } with ids such as
// 'irled/24-00ef', 'irled/24-nec00', 'irled/44-nec00'.

export type IrLedKey =
  | 'on'
  | 'off'
  | 'power'
  | 'playPause'
  | 'brighter'
  | 'dimmer'
  | 'quick'
  | 'slow'
  | 'redUp'
  | 'redDown'
  | 'greenUp'
  | 'greenDown'
  | 'blueUp'
  | 'blueDown'
  | `colour${number}` // index into the remote's own colour keys, 0..15 or 0..19
  | `effect${number}` // Flash, Strobe, Fade, Smooth / Jump3, Jump7, Fade3, Fade7, Flash, Auto
  | `diy${1 | 2 | 3 | 4 | 5 | 6}`;

// Commands are keys, not a state: a 44-key Power is a toggle and nothing is read back.
export type Command = /* ...existing */ { kind: 'irled.key'; key: IrLedKey };

/** Only what this phone sent last, for the card and the screen. Never shown as the strip's state. */
export interface IrLedSent {
  key: IrLedKey;
  at: number;
}

export interface Capabilities {
  /* ...existing */ irledKeys?: IrLedKey[];
  irledColours?: number;
}
```

`supports()` answers from the remote's key list. `observe` is not implemented.

## Risks and open questions

- **One-way**: no on/off state. With a 44-key remote, Power toggles, so the app must never show "on" or "off" for it. The mock shows "Last sent: …" only.
- **Several code sets per shape**: the same 24-key layout ships with NECext `00 EF` and with NEC `00` (Sylvania file). 44-key files disagree on labels (`44_Button_LED.ir` calls `41` Power and `40` Off, where `44_LED_Strip.ir` has `40` Power and `41` Step). The common 44-key layout has `40` as Power. The add flow therefore tries two or three sets.
- **Data quirks**: `V-TAC_VT5050_LED_Strip.ir` lists On and Off as the same command `02`, and `LED_RGB.ir` has no Off. Confirm on a real 24-key strip before shipping.
- **Colour names**: shade keys differ between files (Sylvania names, generic names). The UI should show swatches and plain names, not exact hues.
- **Receiver placement**: the IR eye sits on the wire, often hidden behind furniture. The add screen tells the user where to aim.
- Unverified: whether Indian-market fairy lights with 8-key or 13-key remotes use the same commands. Out of scope for now.

## Mock

Part at `mock-parts/irled/` (figures `s-irled`): 24-key screen, 44-key screen, needs a phone with IR, add: which remote, add: test.
