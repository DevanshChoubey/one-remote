# Broadlink RM IR/RF hubs (RM4 mini, RM4C mini, RM4 pro)

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

A Broadlink RM is a small Wi-Fi box with IR LEDs (and, on the "pro" models, a 433/315 MHz radio).
The phone talks to it over the home Wi-Fi and the box sends the IR. So a phone with no IR blaster
(every iPhone, most Samsung and Pixel phones) can still drive an IR-only AC, fan or TV.

Models that matter in India (sold on Amazon India and Flipkart under the Broadlink brand):

| Model                      | IR  | RF            | Sensor                                            | python-broadlink class                                                                                                  |
| -------------------------- | --- | ------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| RM4 mini, RM4C mini        | Yes | No            | Temperature and humidity only with the HTS2 cable | `rm4mini` ([`__init__.py`](https://github.com/mjg59/python-broadlink/blob/master/broadlink/__init__.py))                |
| RM4 pro                    | Yes | 433 / 315 MHz | Same cable                                        | `rm4pro` (same file)                                                                                                    |
| RM mini 3, RM pro+ (older) | Yes | pro only      | RM pro: temperature                               | `rmmini`, `rmminib`, `rmpro` ([`remote.py`](https://github.com/mjg59/python-broadlink/blob/master/broadlink/remote.py)) |

The device-type ids (e.g. `0x520B`, `0x6026` RM4 pro; `0x648D`, `0x6539` RM4 mini / RM4C mini)
are listed in [`__init__.py`](https://github.com/mjg59/python-broadlink/blob/master/broadlink/__init__.py).
Many white-label "universal IR remotes" sold in India are Tuya, not Broadlink. They are a different
protocol and are out of scope here.

## Transports

| Transport                                      | Local? | Notes                                                                                                                                              |
| ---------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| UDP port 80, AES-128-CBC                       | Yes    | The local protocol. Discovery, auth, send, learn, sensors. [protocol.md](https://github.com/mjg59/python-broadlink/blob/master/protocol.md)        |
| AP-mode Wi-Fi setup (`BroadlinkProv`)          | Yes    | Gives a factory-reset hub the home SSID and password, no account. [README, Setup](https://github.com/mjg59/python-broadlink/blob/master/README.md) |
| Broadlink cloud (BroadLink app, Alexa, Google) | No     | Not used and not needed.                                                                                                                           |

## Candidate repos

Stars could not be read (the shared GitHub API quota was used up during this run); license and last
commit come from shallow clones.

| Repo                                                                                                                  | License                                          | Last commit | Language   | Covers                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [mjg59/python-broadlink](https://github.com/mjg59/python-broadlink)                                                   | MIT                                              | 2024-04-17  | Python     | The reference: discovery, AP setup, auth, send, IR learn, RF sweep and learn, sensors, lock flag, all device ids. Used by Home Assistant.                          |
| [home-assistant/core `broadlink`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/broadlink) | Apache-2.0                                       | active      | Python     | Config flow (incl. the "device is locked" unlock step), learn UX, code storage as base64.                                                                          |
| [kiwi-cam/homebridge-broadlink-rm](https://github.com/kiwi-cam/homebridge-broadlink-rm)                               | Apache-2.0 (LICENSE file; package.json says ISC) | 2026-09-21  | JavaScript | Node port of the protocol, RM4 support, AC/fan/TV accessories from hex codes.                                                                                      |
| [lprhodes/broadlinkjs-rm](https://github.com/lprhodes/broadlinkjs-rm)                                                 | MIT                                              | 2020-01-16  | JavaScript | Older Node protocol lib; no RM4 length prefix. Reference only.                                                                                                     |
| [eschava/broadlink-mqtt](https://github.com/eschava/broadlink-mqtt)                                                   | MIT                                              | 2024-05-27  | Python     | MQTT bridge on python-broadlink. Not needed.                                                                                                                       |
| [smartHomeHub/SmartIR](https://github.com/smartHomeHub/SmartIR)                                                       | MIT                                              | 2026-11-05  | JSON       | ~500 code files in Broadlink base64 format, incl. Voltas, Daikin, Hitachi ACs ([CLIMATE.md](https://github.com/smartHomeHub/SmartIR/blob/master/docs/CLIMATE.md)). |

## Recommendation

Port the protocol from **mjg59/python-broadlink** (MIT, so it can be copied with the notice) to a
small TypeScript UDP driver (`react-native-udp`, which the app would need anyway for LAN discovery).
It is the most complete and the one Home Assistant ships. Use homebridge-broadlink-rm only as a
second reading of the RM4 framing.

Do not ship a separate code library. The hub takes raw pulse timings, so the app's existing IR
catalogue (the codes behind `{ kind: 'ir', remoteId }`) can be converted to a Broadlink packet with
`pulses_to_data` ([remote.py](https://github.com/mjg59/python-broadlink/blob/master/broadlink/remote.py)).
SmartIR stays a cross-check for brands we lack.

## Protocol sketch

All from [protocol.md](https://github.com/mjg59/python-broadlink/blob/master/protocol.md) and
[device.py](https://github.com/mjg59/python-broadlink/blob/master/broadlink/device.py).

1. **Discovery.** UDP broadcast of a 48-byte hello to port 80. Each hub answers with its device
   type (bytes 0x34-0x35), MAC (0x3A-0x3F), name and a lock flag (0x7F). A locked hub may ignore
   broadcast; a unicast hello to its IP still works ([README](https://github.com/mjg59/python-broadlink/blob/master/README.md)).
2. **Wi-Fi setup** (new or reset hub only). The user puts it in AP mode (long press reset twice,
   LED blinks slowly), joins `BroadlinkProv`, and the app broadcasts a 136-byte packet with SSID,
   password and security mode ([`setup()`](https://github.com/mjg59/python-broadlink/blob/master/broadlink/__init__.py)).
3. **Auth.** Command `0x65`, encrypted with the fixed default key and IV. The reply carries a
   session id and a per-device AES key. No user input, no account. Error `-7` means the key expired:
   auth again ([exceptions.py](https://github.com/mjg59/python-broadlink/blob/master/broadlink/exceptions.py)).
4. **Lock.** The BroadLink app can "lock" a hub, which blocks auth from other apps. Home Assistant
   asks the user and clears it with `set_lock(False)` ([HA config flow](https://github.com/home-assistant/core/blob/dev/homeassistant/components/broadlink/config_flow.py)).
5. **Send.** Command `0x6A` with sub-command `0x02` and the code. RM4 models prefix a 2-byte length.
   Code format: `0x26` IR (`0xB2` 433 MHz, `0xD7` 315 MHz), repeat count, 2-byte length, then pulse
   lengths in ~32.84 µs ticks; values over 255 are `0x00` + 2 bytes.
6. **Learn IR.** `0x03` enters learning, then poll `0x04` until a code arrives (a few seconds).
7. **Learn RF** (pro only). `0x19` sweep while the user holds the button, `0x1A` reports the
   frequency, `0x1B` learns at it, `0x04` reads the code, `0x1E` cancels.
8. **Read-back.** Only the hub's own sensors: RM4 `0x24` gives temperature and humidity (needs the
   HTS2 cable). The hub **cannot** read the AC or fan; IR is one-way, so device state stays assumed.

## Proposed model additions

The hub is a bridge, not a remote of its own. IR devices keep their catalogue `remoteId` and gain a
second link that goes through the hub, so the same AC and fan screens work on any phone.

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'irhub';
export type LinkKind = /* ... */ 'broadlink' | 'irhub';

export type Link =
  /* ... */
  // The hub itself (on the irhub device). `key` comes from the local auth; no account.
  | { kind: 'broadlink'; host: string; mac: string; devType: number; keyRef: string }
  // An IR device sent through a hub: the same catalogue code, emitted by hub `hubId`.
  | { kind: 'irhub'; hubId: string; remoteId: string };

export type Command =
  /* ... */
  | { kind: 'irhub.learn'; rf?: boolean } // resolves with the learned code
  | { kind: 'irhub.sendRaw'; code: string }; // base64 Broadlink packet (learned buttons)

export interface IrHubState {
  online: boolean;
  temperature?: number; // °C, only with the sensor cable
  humidity?: number; // %, RM4 only
}
export type Reported = /* ... */ { kind: 'irhub'; state: IrHubState };
```

Driver fit: `available()` is true on any phone (no emitter needed). `supports()` is true for
`ac.set`, `fan.set` and `tv.key` when the catalogue has the code. `send()` builds the IR packet and
sends `0x6A`/`0x02`; it throws `notSent` when the UDP reply never comes. `observe()` polls the
sensor only. `forget()` drops `keyRef`.

## Risks and open questions

- **Newer firmware.** Some users report RM4 units that refuse local auth after a BroadLink app
  update until they are unlocked. Needs testing on an RM4 mini bought in India now.
- **UDP on iOS.** Broadcast discovery needs the local-network permission and, on iOS, the multicast
  entitlement. Fallback: type the hub's IP (unicast hello).
- **Key storage.** The per-device key changes on each auth; keep only host, MAC and device type, and
  re-auth at start (cheap).
- **No state read-back for IR devices.** The AC screen must keep saying "sent", not "confirmed".
- **RF.** RF learning works only on pro models and only for fixed-code remotes; rolling-code gates
  will not work. Keep RF out of v1 or behind "Learn a button".
- **Placement.** IR needs line of sight from the hub, so one hub usually serves one room.
