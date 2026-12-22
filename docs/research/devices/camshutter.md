# Camera shutter remote (Canon, Nikon, Sony, Pentax)

Status: research for the design mock. No app code yet.

## What it is

Most DSLRs and many mirrorless cameras take a tiny IR remote: Canon RC-6, Nikon ML-L3, Sony RMT-DSLR1/2, Pentax O-RC1 (and cheap clones such as the JJC RM-E6A).
The remote has one or two buttons: fire now, and fire after 2 seconds. Sony's also starts and stops video.
The phone's IR blaster can send the same pulses, so the app can be the remote. People use it for group photos, self-portraits, night shots and time-lapse.

Brands that matter in India: Canon, Nikon and Sony sell most interchangeable-lens cameras; Pentax is a small, enthusiast share. Fujifilm and Panasonic Lumix are out of scope (most current bodies have no IR receiver).

Not every body has an IR receiver. Several newer mirrorless bodies dropped it in favour of Bluetooth remotes (for example Nikon's ML-L7 for the Z series). The app cannot know; it asks the user to test one shot during setup.

## Transports

| Transport                                                                      | Works offline                | Notes                                                                                                                  |
| ------------------------------------------------------------------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| IR from the phone's blaster                                                    | yes                          | One-way. Needs line of sight to the camera's IR window (front grip; some bodies also on the back). Range a few metres. |
| Bluetooth LE (Canon BR-E1 profile, Sony / Nikon app pairing)                   | yes                          | Vendor-specific and mostly undocumented. Out of scope for this kind.                                                   |
| Vendor Wi-Fi apps (Canon Camera Connect, Nikon SnapBridge, Sony Creators' App) | Wi-Fi Direct from the camera | Not needed for a shutter remote. Out of scope.                                                                         |

No cloud is involved. This fits the app's privacy rule.

## Candidate sources

| Repo                                                                                            | License                               | Stars | Last commit | Language            | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------- | ------------------------------------- | ----- | ----------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB) `Cameras/`                    | CC0-1.0                               | ~4.6k | 2026-12-08  | Flipper `.ir` files | Raw captures of real remotes: [Canon](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Cameras/Canon) (RC-6, JJC RM-E6A, shutter and 2 s), [Nikon](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Cameras/Nikon) (ML-L3), [Sony](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Cameras/Sony/Sony.ir) (SIRC20: photo, 2 s, continuous, rec, zoom, menu, d-pad), [Pentax](https://github.com/Lucaslhm/Flipper-IRDB/tree/main/Cameras/Pentax) (shutter). |
| [MajicDesigns/MD_multiCameraIrControl](https://github.com/MajicDesigns/MD_multiCameraIrControl) | CC BY-SA 3.0 (fork of an NC original) | 13    | 2023-10-30  | C++ (Arduino)       | Timed pulse code for Canon, Nikon, Sony, Pentax, Olympus, Minolta. The [original by Sebastian Setz](https://github.com/MajicDesigns/MD_multiCameraIrControl/blob/main/original/multiCameraIrControl.cpp) is CC BY-NC-SA 3.0. Reference only.                                                                                                                                                                                                                     |
| [kulakovsk/Shutter](https://github.com/kulakovsk/Shutter)                                       | MIT                                   | 0     | 2026-12-10  | Kotlin (Android)    | Android app: Nikon ML-L3 over `ConsumerIrManager` at 38.4 kHz, plus an interval runner. Proves the phone-blaster path.                                                                                                                                                                                                                                                                                                                                           |
| [crankyoldgit/IRremoteESP8266](https://github.com/crankyoldgit/IRremoteESP8266)                 | LGPL-2.1                              | ~3.7k | 2026-08-23  | C++                 | Has a generic Sony SIRC encoder; no camera-specific code. Not needed.                                                                                                                                                                                                                                                                                                                                                                                            |

## Recommended source

Flipper-IRDB `Cameras/` (CC0). It holds real captures from the remotes, it is public domain, it is maintained, and the app already follows the "catalogue of code sets" pattern in `src/ir/codes/`.
The timings below are protocol facts (also documented in the CC BY-SA library), so the app writes its own encoder from them; no code is copied from the NC/SA sources.

## Protocol sketch

All signals are one-shot raw mark/space patterns sent through the existing `IrEmitter.transmit({ freqHz, pattern })` ([src/ir/emitter.ts](../../../src/ir/emitter.ts)).

| Brand           | Carrier                                                      | Fire now (µs, mark first)                                        | Other commands                                        | Source                                                                                                                                                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------ | ---------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canon (RC-6)    | ~32.7 kHz (captures recorded at 38 kHz also work in Flipper) | `488, 7330, 488` (16 cycles, gap, 16 cycles)                     | 2 s delay: gap `5360` instead of `7330`               | [MD lib Canon::shutterNow](https://github.com/MajicDesigns/MD_multiCameraIrControl/blob/main/src/MD_multiCameraIrControl.cpp), [Canon_RC-6_Trigger.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Cameras/Canon/Canon_RC-6_Trigger.ir), [JJC RM-E6A](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Cameras/Canon/Canon_Camera_JJC%20RM-E6A.ir) |
| Nikon (ML-L3)   | 38.4 kHz                                                     | `2000, 27830, 400, 1580, 400, 3580, 400`, sent twice 63 ms apart | Delay is set on the camera (remote mode: quick / 2 s) | [Nikon.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Cameras/Nikon/Nikon.ir), [Shutter CameraProtocol.kt](https://github.com/kulakovsk/Shutter/blob/main/app/src/main/java/com/kulakovsk/shutter/protocol/CameraProtocol.kt)                                                                                                                       |
| Sony (RMT-DSLR) | 40 kHz SIRC, 20-bit, address 0x1E3A                          | command 0x2D, sent 3 times                                       | 2 s: 0x37; video rec: 0x48; burst: 0x65               | [Sony.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Cameras/Sony/Sony.ir)                                                                                                                                                                                                                                                                          |
| Pentax (O-RC1)  | 38 kHz                                                       | `13000, 3000`, then 7 x `1000, 1000`                             | Focus toggle variant                                  | [Pentax_config01.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Cameras/Pentax/Pentax_config01.ir), MD lib `Pentax::shutterNow`                                                                                                                                                                                                                     |

- Discovery: none. IR has no discovery. The user picks the brand and tests a shot.
- Pairing: none on the phone side. The camera must be put in its remote (IR) drive mode; Canon and Nikon drop out of it after a while to save battery.
- State read-back: none. IR is one-way. The app can only say "Sent", never "Photo taken".
- Interval shooting (time-lapse) is the app sending "fire now" on a timer. Phone timers drift and Android may pause a background app, so it runs only while the screen is open (or as a foreground service later).

## Proposed model additions

```ts
// src/core/model.ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'camshutter';
// Link: reuse { kind: 'ir'; remoteId: string }, e.g. 'camera/canon-rc6', 'camera/nikon-mll3',
// 'camera/sony-rmt', 'camera/pentax-orc1'. No new LinkKind.

export type CamShutterKey = 'shutter' | 'shutter2s' | 'video';
export type Command =
  // ...existing
  { kind: 'camshutter.key'; key: CamShutterKey };

/** UI-only state. Nothing is read back from the camera. */
export interface CamShutterState {
  delay: 0 | 2;
  /** Interval shooting run by the phone. */
  interval?: { everySec: number; shots: number; taken: number; running: boolean };
}

export interface Capabilities {
  // ...existing
  camKeys?: CamShutterKey[]; // Canon: shutter, shutter2s. Nikon: shutter. Sony: all three. Pentax: shutter.
}
```

The IR driver (`src/ir/driver.ts`) `supports()` a `camshutter.key` when the catalogue entry has that key; `send()` maps it to an `IrSignal` and calls `IrEmitter.transmit`. `observe` stays absent.

## Risks and open questions

- Many newer mirrorless bodies have no IR receiver (they use Bluetooth remotes). Setup must test a shot and say so plainly when nothing happens.
- Canon's 32.7 kHz carrier: some phone blasters only offer fixed frequencies. Flipper captures at 38 kHz trigger the camera, but this needs a test on a real phone.
- The IR window is usually on the front: shooting from behind the camera may not reach it. Copy must say "point at the front of the camera".
- Canon video start/stop via the 2 s code in movie mode is reported by users but not verified here.
- Interval timing accuracy on Android when the screen is off is unknown; v1 keeps the screen on.
