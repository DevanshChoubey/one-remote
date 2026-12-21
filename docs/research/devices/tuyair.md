# Tuya Wi-Fi IR blaster hubs (`tuyair`)

Status: research only. No app code yet. Mock part: `s-tuyair` (6 figures).

## What it is

A small Wi-Fi puck with IR LEDs (often sold as "universal smart IR remote", models like S06 / S08 / S18). It runs Tuya firmware and is set up with the Tuya Smart or Smart Life app. It can send any IR code and can learn codes from a remote. Many Indian smart-home brands resell Tuya white-label devices, so these hubs appear under several local names. **Open question:** which Indian brand names ship Tuya IR hubs was not verified for this note; check the setup app (Smart Life / Tuya Smart, or a rebadged Tuya app) on the box before claiming a brand.

Why it matters for One Remote: the hub sends IR **for** the phone. ACs and fans that only take IR become usable from phones without an IR blaster (most phones outside Xiaomi, Redmi, Poco, iQOO, Vivo).

## Transports

| Transport                                          | Local? | Notes                                                                                                                                                            |
| -------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tuya local protocol, TCP 6668, versions 3.1 to 3.5 | Yes    | AES with the device's `local_key`. Discovery by UDP broadcast on 6666, 6667 and 7000. ([tinytuya README](https://github.com/jasonacox/tinytuya#network-scanner)) |
| Tuya cloud (OpenAPI / MQTT)                        | No     | Not allowed in this app.                                                                                                                                         |
| IR out                                             | Yes    | The hub's own LEDs. One-way: no read-back from the AC or fan.                                                                                                    |

The catch: the `local_key` is created when the hub is paired with the Tuya app, and the usual way to read it is the Tuya IoT developer cloud (the TinyTuya wizard or `tuya-cli wizard`). It changes whenever the hub is reset or re-paired. ([tinytuya README, Setup Wizard](https://github.com/jasonacox/tinytuya#setup-wizard---getting-local-keys)) Control is fully local after that, but the key has to come from somewhere the app does not touch. [tuya-cloudcutter](https://github.com/tuya-cloudcutter/tuya-cloudcutter) can set a known key on some older firmware without the cloud, but it is model-dependent and risky for end users.

## Candidate repos

Stars and last-commit dates were not collected: the shared GitHub API quota was exhausted during this run. Licences were read from each repo's LICENSE file.

| Repo                                                                                      | License | Language   | What it covers                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------- | ------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [jasonacox/tinytuya](https://github.com/jasonacox/tinytuya)                               | MIT     | Python     | Local protocol 3.1 to 3.5, UDP scanner, and `Contrib/IRRemoteControlDevice.py`: IR send, learn, both DP layouts, code format converters (raw, NEC, Samsung, Pronto, Tuya head/key). Best reference. |
| [codetheweb/tuyapi](https://github.com/codetheweb/tuyapi)                                 | MIT     | JavaScript | Local protocol client in Node (net/dgram). Closest to our stack; needs a TCP/UDP socket module in React Native. Check 3.4/3.5 support before relying on it.                                         |
| [make-all/tuya-local](https://github.com/make-all/tuya-local)                             | MIT     | Python     | Home Assistant integration with per-device YAML DP maps. Good for cross-checking DP numbers.                                                                                                        |
| [rospogrigio/localtuya](https://github.com/rospogrigio/localtuya)                         | GPL-3.0 | Python     | Home Assistant integration. Reference only, never copy.                                                                                                                                             |
| [tuya-cloudcutter/tuya-cloudcutter](https://github.com/tuya-cloudcutter/tuya-cloudcutter) | MIT     | Python     | Gets or sets a local key without the Tuya cloud on some firmware. Advanced users only.                                                                                                              |

## Recommendation

Port the protocol from **TinyTuya** (MIT): the framing, the 3.3 / 3.4 / 3.5 crypto and session-key handshake, the UDP discovery decoder, and the IR commands from `IRRemoteControlDevice.py`. Use tuyapi (MIT) as a second reading for the JavaScript shape. The app already has IR code sets (Panasonic AC, Atomberg fan) as pulse timings; the hub accepts raw pulses, so the existing catalogue can be sent through it with no new code database.

## Protocol sketch

1. **Discovery.** Listen for UDP broadcasts on 6666 (v3.1, plain), 6667 (v3.3+, AES with a fixed public key) and 7000 (v3.5). Each packet carries the device ID, IP and protocol version. ([tinytuya README](https://github.com/jasonacox/tinytuya#network-scanner))
2. **Pairing.** None on the device. The user pastes the 16-character `local_key`. The app checks it by reading status (DP query) over TCP 6668; a bad key gets no valid reply.
3. **Detect layout.** Old hubs expose DP `201` (send, JSON) and `202` (learned code). Newer ones use DPs `1` to `13` (`1` mode, `2` learned report, `3` head, `4` key code, `7` study code, `10` delay, `13` code type). ([IRRemoteControlDevice.py](https://github.com/jasonacox/tinytuya/blob/master/tinytuya/Contrib/IRRemoteControlDevice.py))
4. **Send.** Old: set DP 201 to `{"control":"send_ir","head":"","key1":"1<base64>","type":0,"delay":300}`. New: set DP 1 `study_key`, DP 7 `<base64>`, DP 13 `0` in one write. The base64 is raw little-endian uint16 microsecond pulse/gap lengths. (same file, `send_command`, `base64_to_pulses`)
5. **Learn.** Old: DP 201 `{"control":"study"}`, wait for DP 202. New: DP 1 `study`, wait for DP 2. End with `study_exit`.
6. **State read-back.** Only the hub itself: online, and the learned code. Nothing about the AC or fan. Some hubs add temperature and humidity DPs; not verified here.

## Proposed model additions

```ts
// model.ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'tuyair';
export type LinkKind = /* ... */ 'tuyair';

export type Link =
  /* ... */
  // A Tuya Wi-Fi IR hub on the LAN. `keyRef` points at the local_key in secure storage.
  | {
      kind: 'tuyair';
      devId: string;
      host: string;
      version: '3.1' | '3.3' | '3.4' | '3.5';
      keyRef: string;
      layout?: 'dp201' | 'dp1';
    }
  // On an AC or fan: send this device's IR codes through a hub instead of the phone.
  | { kind: 'irhub'; hubId: string; remoteId: string };

export type Command =
  /* ... */
  | { kind: 'tuyair.send'; pulses: number[]; freqKhz?: number }
  | { kind: 'tuyair.learn'; timeoutMs: number };

export interface TuyairState {
  online: boolean;
  learned?: number[];
}
```

How it fits `driver.ts`: an `irhub` LinkDriver turns `ac.set` and `fan.set` into pulses with the existing IR encoders and sends them as `tuyair.send` over the hub's socket. `available()` is true when Wi-Fi is up (no phone IR needed). `observe` reports only the hub's online state. `forget` deletes `keyRef`. AC and fan screens stay as they are; only the link line changes.

## Risks and open questions

- **Key needs the cloud once.** The local key normally comes from Tuya's developer cloud, outside the app. The app must not sign in to Tuya. This is a real hurdle for most users.
- Firmware updates can close local access or change the key; re-pairing in Smart Life changes it.
- Protocol 3.4 / 3.5 use a session-key handshake and AES-GCM (3.5); the React Native crypto has to cover both.
- UDP broadcast receive on Android needs a multicast lock; iOS needs the local-network permission.
- Only one TCP client at a time on some firmware; the Smart Life app may hold the socket.
- Which Indian brands ship Tuya IR hubs: not verified.
