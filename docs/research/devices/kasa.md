# TP-Link Kasa and Tapo plugs and bulbs

Status: research only. No app code yet. Checked 2026-12-21.

## What it is

TP-Link sells two Wi-Fi smart-home lines: the older **Kasa** (HS100, HS110, KP105, KP115, KL110,
KL130 ...) and the newer **Tapo** (P100, P105, P110, P115, L510E, L530E, L630 ...). Both join the
home Wi-Fi directly, with no hub. The full model list is in python-kasa's
[SUPPORTED.md](https://github.com/python-kasa/python-kasa/blob/master/SUPPORTED.md).

In India the Tapo line is the one in shops (Tapo smart plugs and Tapo colour bulbs on
[tapo.com/in](https://www.tapo.com/in/)). Kasa is mostly sold in the US and Europe. Treat
**Tapo P100/P105/P110 plugs and L510E/L530E bulbs as the targets**, and Kasa as a cheap extra
because the same code reaches it.

## Transports

| Transport                                                                | Local? | Devices                                                      | Notes                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------ | ------ | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| XOR JSON over TCP 9999 ("Kasa local protocol")                           | Yes    | Older Kasa firmware                                          | No auth. 4-byte big-endian length, then the JSON XOR-ed with autokey 171 ([xortransport.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/transports/xortransport.py))                                                   |
| KLAP over HTTP 80 (`/app/handshake1`, `/app/handshake2`, `/app/request`) | Yes    | Tapo, newer Kasa                                             | Needs the TP-Link account email and password, hashed on the phone ([klaptransport.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/transports/klaptransport.py))                                                        |
| AES "securePassthrough" over HTTP 80                                     | Yes    | Old Tapo firmware                                            | RSA key exchange then AES; same account login ([aestransport.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/transports/aestransport.py))                                                                              |
| TPAP                                                                     | Yes    | Tapo plug firmware 1.4.0+ with Third-Party Compatibility off | Supported by `tapo`, not yet by python-kasa ([tapo TROUBLESHOOTING.md](https://github.com/mihai-dinculescu/tapo/blob/main/TROUBLESHOOTING.md), [python-kasa README](https://github.com/python-kasa/python-kasa/blob/master/README.md)) |
| TP-Link cloud                                                            | No     | All                                                          | Not used.                                                                                                                                                                                                                              |

All control is on the LAN. The one catch: Tapo and new Kasa devices only accept a login made from
the **TP-Link account email and password** the device was set up with. The app never sends them
anywhere; it hashes them on the phone (`sha256(sha1(user) + sha1(password))` for KLAP v2) and
uses the hash in the local handshake
([klaptransport.py `generate_auth_hash`](https://github.com/python-kasa/python-kasa/blob/master/kasa/transports/klaptransport.py)).
So the account must exist (it is made in the Tapo app at first setup), but no cloud call is made
at run time. This fits the privacy rule.

## Candidate repos

Stars could not be read: the shared GitHub API quota was used up during this run. Licence and last
commit come from shallow clones on 2026-12-21.

| Repo                                                                                    | License    | Stars | Last commit | Language                     | Covers                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------- | ---------- | ----- | ----------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [python-kasa/python-kasa](https://github.com/python-kasa/python-kasa)                   | GPL-3.0    | n/a   | 2026-12-17  | Python                       | Everything: discovery on 9999/20002/20004, XOR, KLAP, AES, energy, auto-off, bulbs, strips, hubs. Behind Home Assistant's `tplink` integration. **Reference only.**                                    |
| [mihai-dinculescu/tapo](https://github.com/mihai-dinculescu/tapo)                       | MIT        | n/a   | 2026-12-10  | Rust (+ Python bindings)     | Tapo only: KLAP, AES and TPAP, P1xx plugs with energy, L5xx/L6xx bulbs, L9xx strips, hubs. No discovery.                                                                                               |
| [plasticrake/tplink-smarthome-api](https://github.com/plasticrake/tplink-smarthome-api) | MIT        | n/a   | 2023-11-15  | TypeScript                   | Kasa XOR protocol only: UDP discovery on 9999, plugs, bulbs, emeter. Not maintained; no KLAP.                                                                                                          |
| [petretiandrea/plugp100](https://github.com/petretiandrea/plugp100)                     | GPL-3.0    | n/a   | 2026-10-19  | Python                       | Tapo KLAP/AES. Reference only.                                                                                                                                                                         |
| [fishbigger/TapoP100](https://github.com/fishbigger/TapoP100)                           | MIT        | n/a   | 2022-11-03  | Python                       | First open AES login for P100. Dead; firmware moved on.                                                                                                                                                |
| [softScheck/tplink-smartplug](https://github.com/softScheck/tplink-smartplug)           | Apache-2.0 | n/a   | 2024-10-15  | Python + Wireshark dissector | The original reverse engineering of the XOR protocol and its command list ([tplink-smarthome-commands.txt](https://github.com/softScheck/tplink-smartplug/blob/master/tplink-smarthome-commands.txt)). |

## Recommended source

- **Tapo (the India target): mihai-dinculescu/tapo** (MIT, active). It is the only maintained,
  permissively licensed client that handles all three Tapo logins, including TPAP on new plug
  firmware. Port its KLAP handshake and request shapes to TypeScript with attribution.
- **Kasa legacy: plasticrake/tplink-smarthome-api** (MIT, already TypeScript) for the XOR framing
  and the command names. Small enough to port.
- **python-kasa** is the most complete and the best test oracle (its fixture files show real device
  replies), but it is GPL-3.0: read it, never copy it.

## Protocol sketch

**Discovery.** Two UDP broadcasts from the phone
([discover.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/discover.py)):

- Port 9999: XOR-encrypted `{"system":{"get_sysinfo":{}}}`. Legacy Kasa answers with its full
  sysinfo (model, alias, MAC, `relay_state`, `light_state`).
- Ports 20002 and 20004: a fixed 16-byte probe (`020000010000000000000000463cb5d3` in its simplest
  form). Tapo/new Kasa answer with JSON: `device_type` (e.g. `SMART.TAPOPLUG`, `SMART.TAPOBULB`),
  `device_model`, `mac`, `ip`, and `mgt_encrypt_schm.encrypt_type` (`KLAP` or `AES`), which says
  which login to use.

**Pairing.**

- Legacy XOR: none.
- KLAP: `POST /app/handshake1` with a 16-byte random `local_seed`; the device answers
  `remote_seed` (16 bytes) + `sha256(local_seed + remote_seed + auth_hash)`. If it matches, the
  phone sends `sha256(remote_seed + local_seed + auth_hash)` to `/app/handshake2`. Both sides derive
  an AES-128-CBC key, IV and sequence number from the seeds; each request goes to
  `/app/request?seq=N` with a SHA-256 signature
  ([klaptransport.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/transports/klaptransport.py)).
  A 403 on handshake1 after a firmware update means "toggle Third-Party Compatibility" in the Tapo
  app ([tapo TROUBLESHOOTING.md](https://github.com/mihai-dinculescu/tapo/blob/main/TROUBLESHOOTING.md)).
- Session cookies expire (about a day); the driver redoes the handshake on 401/403.

**Commands (Tapo, inside the encrypted body).** JSON `{"method": ..., "params": ...}`
([tapo_request.rs](https://github.com/mihai-dinculescu/tapo/blob/main/tapo/src/requests/tapo_request.rs)):

- `set_device_info` `{ "device_on": true }` for plugs and bulbs.
- Bulbs: `brightness` 1..100, `color_temp` in kelvin (2500..6500 on L530E), or `hue` 0..360 +
  `saturation` 1..100 ([color_light.rs](https://github.com/mihai-dinculescu/tapo/blob/main/tapo/src/requests/set_device_info/color_light.rs)).
- `set_auto_off_config` `{ "enable": true, "delay_min": 60 }`: the plug turns itself off later
  ([autooff.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/smart/modules/autooff.py)).

**Commands (Kasa XOR).** `{"system":{"set_relay_state":{"state":1}}}` for plugs
([iotplug.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/iot/iotplug.py));
`{"smartlife.iot.smartbulb.lightingservice":{"transition_light_state":{"on_off":1,"brightness":80,"color_temp":2700}}}`
for bulbs ([iotbulb.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/iot/iotbulb.py)).

**State read-back.** Real and cheap: `get_device_info` (Tapo) or `get_sysinfo` (Kasa) returns
on/off, brightness, colour and the device's name. Plugs with an energy meter (P110, P115, KP115,
HS110) also answer `get_energy_usage` (`current_power` in mW, `today_energy` in Wh) or
`emeter.get_realtime` ([energy.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/smart/modules/energy.py)).
There is no push: poll every few seconds while the screen is open.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'plug' | 'light';
export type LinkKind = /* ... */ 'kasa' | 'tapo';

export type Link =
  /* ... */
  // Legacy Kasa: XOR JSON on TCP 9999. No secret.
  | { kind: 'kasa'; host: string; mac: string }
  // Tapo / new Kasa: KLAP, AES or TPAP on HTTP 80. The secret is the local auth hash made from the
  // TP-Link account; it lives in secure storage, never in the device list.
  | { kind: 'tapo'; host: string; mac: string; login: 'klap' | 'aes' | 'tpap'; authRef: string };

export interface PlugState {
  power: boolean;
  /** Minutes until the plug turns itself off; 0 = off. */
  autoOffMin?: number;
}
export interface PlugEnergy {
  watts: number;
  todayKwh: number;
}

export interface LightState {
  power: boolean;
  brightness: number; // 1..100
  /** Exactly one of these is set. */
  kelvin?: number;
  hue?: number; // 0..360
  saturation?: number; // 1..100
}

export type Command =
  /* ... */
  { kind: 'plug.set'; state: PlugState } | { kind: 'light.set'; state: LightState };

export type Reported =
  /* ... */
  { kind: 'plug'; state: PlugState; energy?: PlugEnergy } | { kind: 'light'; state: LightState };

// Capabilities additions
// energy?: boolean; light?: { kelvin?: { min: number; max: number }; colour: boolean }
```

`plug.set` and `light.set` are absolute, so `isIdempotent` returns true for both. The driver
implements `observe` by polling while a remote screen is open. `forget` deletes `authRef`.

## Risks and open questions

- **Account needed.** Tapo devices refuse a local login without the TP-Link account they were set
  up with. People must type their TP-Link email and password once. We must say plainly that it
  stays on the phone. A factory-reset device that never saw an account may accept the default
  credentials python-kasa ships ([credentials.py](https://github.com/python-kasa/python-kasa/blob/master/kasa/credentials.py));
  not tested.
- **Firmware churn.** TP-Link changed the login twice (AES, KLAP, now TPAP). Plug firmware 1.4.0+
  may need the Third-Party Compatibility toggle, and the toggle does not always reach the device
  ([tapo TROUBLESHOOTING.md](https://github.com/mihai-dinculescu/tapo/blob/main/TROUBLESHOOTING.md)).
  TPAP is only in `tapo`; we have not read its details yet.
- **Discovery on iOS.** UDP broadcast needs the multicast entitlement, as for the other LAN
  drivers.
- **Which models are sold in India** (P100 vs P110 with energy) is not confirmed from a primary
  source; check tapo.com/in before picking test devices.
- **Matter.** Some newer Tapo plugs (P110M, P125M) also speak Matter
  ([SUPPORTED.md](https://github.com/python-kasa/python-kasa/blob/master/SUPPORTED.md)). For
  those, the existing Matter link may be simpler than KLAP. Not checked here.
