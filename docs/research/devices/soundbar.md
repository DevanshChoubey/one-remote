# Soundbars

Status: research only. No app code yet. Mock: `s-soundbar` part (proposed).

## What it is

A soundbar is a speaker under the TV. It takes sound from the TV (HDMI ARC or optical), Bluetooth
or AUX, and has its own volume, input, sound mode and bass keys.

Brands that matter in India: JBL, Sony, Samsung, LG, Philips, Bose, Yamaha at the top; boAt,
Zebronics, Mivi and Govo at the budget end. Almost all of them ship an IR remote. Only a few
premium models also have Wi-Fi with a local API (LG, Sony, Yamaha MusicCast, Sennheiser Ambeo).
Bluetooth on most budget bars is audio only (A2DP), not a control channel.

## Transports

| Transport                                | Local?                                                     | Who                                               | Notes                                                                                                                                                                                                                                                                                 |
| ---------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IR                                       | Yes                                                        | Every brand                                       | Key presses only. No state read-back. Power is a toggle on the sets we read ([JBL SB150](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/SoundBars/JBL/JBL_CINEMA_SB150.ir), [LG AKB74815321](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/SoundBars/LG/LG_AKB74815321.ir)). |
| LG Wi-Fi, TCP 9741                       | Yes                                                        | LG Wi-Fi soundbars (SK, SL, SN, SP ... series)    | AES-CBC JSON with a fixed key, no pairing. Reads and sets volume, mute, input, EQ, night, woofer ([temescal `__init__.py`](https://github.com/google/python-temescal/blob/master/temescal/__init__.py)).                                                                              |
| Sony Audio Control API, HTTP :10000/sony | Yes                                                        | Sony Wi-Fi soundbars (HT-ST5000, HT-A series ...) | JSON-RPC, discovered over SSDP; volume, input, sound settings ([python-songpal README](https://github.com/rytilahti/python-songpal)).                                                                                                                                                 |
| Yamaha MusicCast HTTP                    | Yes                                                        | Yamaha YAS / SR-X with MusicCast                  | [aiomusiccast](https://github.com/vigonotion/aiomusiccast).                                                                                                                                                                                                                           |
| Sennheiser Ambeo HTTP                    | Yes                                                        | Ambeo Max / Plus / Mini                           | [ha-ambeo_soundbar](https://github.com/faizpuru/ha-ambeo_soundbar).                                                                                                                                                                                                                   |
| Bose smart soundbars                     | Local websocket, but the token comes from the Bose account | Bose Smart Soundbar range                         | [pybose](https://github.com/cavefire/pybose) logs in to Bose's cloud first. Not offered (privacy rule).                                                                                                                                                                               |
| Samsung Wi-Fi (SmartThings)              | No                                                         | Samsung Q / HW series                             | Cloud API. Not offered. Use IR.                                                                                                                                                                                                                                                       |
| HDMI-CEC from the TV                     | Indirect                                                   | Any ARC bar                                       | The TV's own volume keys drive the bar. Our TV remote already sends volume; nothing new needed.                                                                                                                                                                                       |

## Candidate repos

Checked 2026-12-21 (stars and dates from the GitHub search API).

| Repo                                                                                  | License          | Stars | Last commit | Language | Covers                                                                                                            |
| ------------------------------------------------------------------------------------- | ---------------- | ----- | ----------- | -------- | ----------------------------------------------------------------------------------------------------------------- |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/SoundBars) | CC0-1.0          | 4576  | 2026-12-08  | data     | 48 soundbar brands: JBL 4, Sony 7, Samsung 12, LG 8, Philips 4, Bose 8, Yamaha 5 files. No boAt, Zebronics, Mivi. |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266)       | LGPL-2.1         | 3689  | 2026-08-23  | C++      | Encoders for NEC/NECext, Samsung32, RC5/RC6, Sony SIRC used by the sets above.                                    |
| [probonopd/irdb](https://github.com/probonopd/irdb)                                   | No clear license | 1389  | 2026-12-20  | CSV      | More IR codes; license unclear, reference only.                                                                   |
| [google/python-temescal](https://github.com/google/python-temescal)                   | Apache-2.0       | 27    | 2023-03-23  | Python   | LG Wi-Fi soundbar local protocol. Used by Home Assistant `lg_soundbar`.                                           |
| [rytilahti/python-songpal](https://github.com/rytilahti/python-songpal)               | GPL-3.0          | 80    | 2024-12-17  | Python   | Sony Audio Control API. Reference only (GPL).                                                                     |
| [vigonotion/aiomusiccast](https://github.com/vigonotion/aiomusiccast)                 | MIT              | 14    | 2026-12-07  | Python   | Yamaha MusicCast.                                                                                                 |
| [faizpuru/ha-ambeo_soundbar](https://github.com/faizpuru/ha-ambeo_soundbar)           | MIT              | 35    | 2026-12-04  | Python   | Sennheiser Ambeo local HTTP.                                                                                      |
| [cavefire/pybose](https://github.com/cavefire/pybose)                                 | GPL-3.0          | 18    | 2026-12-19  | Python   | Bose smart soundbars; needs a Bose account token.                                                                 |

## Recommendation

1. **IR first, from Flipper-IRDB.** CC0, so the `.ir` files can be converted into our IR catalogue
   as-is. It covers the big brands sold in India. The existing IR link (`{ kind: 'ir', remoteId }`)
   and the test-a-code-set add flow fit without change.
2. **LG Wi-Fi second, from temescal.** Apache-2.0, tiny, no pairing, gives real read-back. LG is a
   top brand here. It has no power command, so keep an IR link next to it for power.
3. Sony (GPL) later, written from the protocol, not copied. Samsung and Bose: IR only.

## Protocol sketch

IR (Flipper `.ir`): each key is `protocol` + `address` + `command`, or a raw timing list. Examples:
JBL SB150 `NECext 86 FF`, Power `1B`, Vol+ `14`, Vol- `13`, Mute `2A`, Bluetooth `10`, Optical `24`,
Movie `2D`, Music `2C`, News `27`, Bass+ `28`, Bass- `22`
([file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/SoundBars/JBL/JBL_CINEMA_SB150.ir)).
Philips TAB5105: `RC6 10`, Power `C7`, Mute `0D`, Vol+ `10`, Vol- `11`, HDMI ARC `87`
([file](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/SoundBars/Philips/Philips_TAB5105_79.ir)).
Samsung and Sony sets are mostly raw
([Samsung AH59-02767C](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/SoundBars/Samsung/Samsung_AH59-02767C.ir)).
Key names differ between files (`Vol_up`, `BASS+`, `Woofer_up`), so the importer needs a name map.

LG Wi-Fi ([temescal](https://github.com/google/python-temescal/blob/master/temescal/__init__.py)):

- Discovery: not in temescal. Home Assistant finds the bar by zeroconf or takes the host (open question).
- Connect: TCP to port 9741. No pairing.
- Frame: `0x10`, 4-byte big-endian length, then JSON encrypted with AES-256-CBC, a fixed key and IV
  from the library, PKCS#7-style padding.
- Read: `{"cmd":"get","msg":"SPK_LIST_VIEW_INFO"}` (volume, mute), `FUNC_VIEW_INFO` (input),
  `EQ_VIEW_INFO` (sound mode), `SETTING_VIEW_INFO` (night, woofer). The bar pushes the same messages
  when something changes.
- Write: `{"cmd":"set","msg":"SPK_LIST_VIEW_INFO","data":{"i_vol":18}}`, `{"b_mute":true}`,
  `FUNC_VIEW_INFO {"i_curr_func":n}`, `EQ_VIEW_INFO {"i_curr_eq":n}`, `set_night_mode`, `set_woofer_level`.
- No power on or off in the API.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'soundbar';
export type LinkKind = /* ... */ 'lgsoundbar';

// IR keeps using { kind: 'ir'; remoteId: 'jbl-soundbar/sb150' }.
export type Link = /* ... */ { kind: 'lgsoundbar'; host: string; mac?: string };

export type SoundbarKey =
  | 'power'
  | 'volumeUp'
  | 'volumeDown'
  | 'mute'
  | 'bassUp'
  | 'bassDown'
  | 'night'
  | `input:${string}`
  | `mode:${string}`; // ids from the code set, e.g. 'input:optical'

export interface SoundbarState {
  // only from a link that reads back (LG Wi-Fi)
  volume: number; // 0..max; max differs by model (open question)
  muted: boolean;
  input: string; // e.g. 'hdmiArc'
  mode: string; // e.g. 'cinema'
  night?: boolean;
  woofer?: number; // range not checked (open question)
}

export type Command =
  /* ... */
  | { kind: 'soundbar.key'; key: SoundbarKey } // IR and LG (mapped)
  | { kind: 'soundbar.set'; patch: Partial<SoundbarState> }; // LG only, idempotent

export type Reported = /* ... */ { kind: 'soundbar'; state: SoundbarState };

// Capabilities: soundbar?: { inputs: string[]; modes: string[]; bass: boolean; night: boolean; readBack: boolean }
```

`soundbar.key` is not idempotent (same as TV keys). `soundbar.set` is. The IR driver supports only
`soundbar.key`. The LG driver supports both, except `power`, which falls through to the IR link.

## Risks and open questions

- No boAt, Zebronics, Mivi or Govo code sets in Flipper-IRDB. Many budget bars reuse generic NEC
  remotes, but that is unverified. IR learning would help; the app has none yet.
- IR power is a toggle, so the app can't know if the bar is on. The screen must not show on or off.
- LG: how to discover the host locally (zeroconf name?), and whether newer 2023+ models still open
  port 9741 or need the ThinQ cloud. temescal's last commit is 2023.
- LG woofer range and volume max differ by model; read them from `SETTING_VIEW_INFO` if present.
- Sony: protocol is documented by Sony but the best library is GPL-3.0. Write our own client.
- Samsung soundbars on Wi-Fi are cloud only (SmartThings). Not offered.
