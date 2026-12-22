# Tasmota-flashed devices

Researched 2026-12-21 for One Remote's design mock (`s-tasmota`). No app code yet.

## What it is

Tasmota is open-source firmware for ESP8266 and ESP32 boards ([arendst/Tasmota](https://github.com/arendst/Tasmota)).
People flash it onto cheap Wi-Fi plugs, switches, relay boards, bulbs and LED strips so they work with no vendor cloud.
After that, the device takes commands over HTTP or MQTT on the home network ([Commands](https://tasmota.github.io/docs/Commands/)).

It is not one product. One Tasmota device can be a plug with one relay, a 4-channel relay board, a dimmable or colour bulb,
or a plug that measures power. What it can do is read from the device itself (see state read-back below).

Brands and boards that matter in India (all are hobbyist-flashed; none ship with Tasmota from an Indian brand that we found):

- Sonoff Basic, Mini, Dual and 4CH relays, and S-series plugs (ESP8266/ESP32; widely sold in India). Tasmota lists them as built-in modules ([Modules](https://tasmota.github.io/docs/Modules/)).
- DIY ESP8266/ESP32 relay boards (NodeMCU, ESP-01 relay modules) from Indian electronics shops.
- Plugs sold pre-flashed with Tasmota (for example Athom), imported. Tuya-based Indian smart plugs (Wipro, Syska, Havells and others) now mostly use Beken or Realtek chips, which Tasmota does not run; check the chip before promising support ([Tasmota supported devices](https://templates.blakadder.com/)).

## Transports

| Transport               | Local?                  | Notes                                                                                                                                                                                                                       |
| ----------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP `GET /cm?cmnd=...` | Yes                     | On by default (web server). JSON reply. Optional web password sent as `user=admin&password=...` query params, in plain HTTP ([Commands, "Using Web Requests"](https://tasmota.github.io/docs/Commands/#with-web-requests)). |
| MQTT                    | Yes, but needs a broker | The phone would need a broker on the LAN. Not a fit for a phone-only app.                                                                                                                                                   |
| mDNS                    | Off by default          | `SetOption55` default 0 and `USE_DISCOVERY` is commented out in the default build ([my_user_config.h](https://github.com/arendst/Tasmota/blob/development/tasmota/my_user_config.h)), so discovery cannot rely on it.       |
| Cloud                   | None                    | Tasmota has no vendor cloud. Fits the privacy rule fully.                                                                                                                                                                   |

## Candidate repos

Checked with the GitHub API on 2026-12-21.

| Repo                                                              | License     | Stars  | Last push  | Language   | What it covers                                                                                                      |
| ----------------------------------------------------------------- | ----------- | ------ | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------- |
| [arendst/Tasmota](https://github.com/arendst/Tasmota)             | GPL-3.0     | 25,101 | 2026-12-20 | C          | The firmware. The ground truth for command names and JSON. Reference only, never copy.                              |
| [tasmota/docs](https://github.com/tasmota/docs)                   | none in API | 190    | 2026-12-20 | Markdown   | `Commands.md` and `JSON-Status-Responses.md`: the protocol spec.                                                    |
| [emontnemery/hatasmota](https://github.com/emontnemery/hatasmota) | MIT         | 26     | 2026-12-21 | Python     | Home Assistant's Tasmota library: how relays, lights, sensors and energy fields are named and read. Portable to TS. |
| [IOTReboot/TasUI](https://github.com/IOTReboot/TasUI)             | GPL-3.0     | 79     | 2023-03-03 | JavaScript | A LAN web UI that talks to Tasmota over HTTP, with a subnet scan. Reference only.                                   |
| [tasmota/tasmotizer](https://github.com/tasmota/tasmotizer)       | GPL-3.0     | 1,538  | 2024-01-30 | Python     | Flashing tool. Out of scope.                                                                                        |
| [tasmota/decode-config](https://github.com/tasmota/decode-config) | LGPL-3.0    | 259    | 2026-12-19 | Python     | Config backup decoding. Out of scope.                                                                               |

## Recommended source

Write a small TypeScript HTTP client from the Tasmota docs (the protocol is a URL and a JSON reply, so nothing needs copying).
Use [hatasmota](https://github.com/emontnemery/hatasmota) (MIT) as the guide to which status keys mean what (relays, light, sensors, energy).
Keep the firmware and TasUI (GPL) as reference only.

## Protocol sketch

- **Discovery.** No mDNS by default. Probe the phone's /24 subnet on port 80 with `GET /cm?cmnd=Status` (short timeout, a few in parallel), like the Gree scan does on UDP. A Tasmota reply is JSON with a `Status` object (`DeviceName`, `FriendlyName[]`, `Module`, `Power`) ([JSON status responses](https://tasmota.github.io/docs/JSON-Status-Responses/)). Also allow typing the IP, as for TVs.
- **Pairing/auth.** None, unless a web password is set (`WebPassword`). Then every request carries `user=admin&password=<pw>` ([Commands](https://tasmota.github.io/docs/Commands/#with-web-requests)). A wrong password returns HTTP 401. Keep the password in secure storage (`authRef`).
- **Capabilities.** `Status 0` once at add time: `StatusSTS` has `POWER` or `POWER1..POWERn` (relay count), `Dimmer`, `CT`, `HSBColor` when it is a light; `StatusSNS` has `ENERGY` (`Power` W, `Today` kWh) on power-monitoring plugs and other sensors (for example `AM2301.Temperature`).
- **Commands.** `Power<n> On|Off|Toggle` ([Power](https://tasmota.github.io/docs/Commands/#power)), `Dimmer 0..100`, `CT 153..500` (153 cold, 500 warm), `HSBColor h,s,b` ([Light commands](https://tasmota.github.io/docs/Commands/#light)). `Backlog` sends several in one request. Each reply returns the new state, so a send is also a read-back.
- **State read-back.** Real: `Status 11` (or `State`) returns `StatusSTS` with every relay and the light; `Status 8` / `Status 10` returns sensors and energy. Poll it while the screen is open (every 5 s is plenty); MQTT push is not available without a broker.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'tasmota';
export type LinkKind = /* ... */ | 'tasmota';

// A Tasmota device on the home network, over its HTTP API. No cloud.
| { kind: 'tasmota'; host: string; mac?: string; authRef?: string /* secure store key of the web password */ }

export interface TasmotaLight { dimmer: number; ct?: number; hsb?: [number, number, number] }
export interface TasmotaState {
  relays: boolean[];                 // POWER1..POWERn, index 0 = POWER1
  light?: TasmotaLight;              // only on lights
  energy?: { watts: number; todayKwh: number };
  sensors?: Record<string, number>;  // e.g. { 'AM2301.Temperature': 29.4 }
}

export type Command = /* ... */
  | { kind: 'tasmota.power'; channel: number; on: boolean }   // Power<n> On|Off: absolute, idempotent
  | { kind: 'tasmota.light'; light: Partial<TasmotaLight> };   // Dimmer / CT / HSBColor: idempotent

export type Reported = /* ... */ | { kind: 'tasmota'; state: TasmotaState };

// Capabilities, read from Status 0 when added (and again from Device settings)
tasmota?: { relays: number; relayNames: string[]; dimmer: boolean; ct: boolean; color: boolean; energy: boolean; sensors: string[] };
```

The driver implements `send` (HTTP GET, aborts on `signal`) and `observe` (poll `Status 11` + `Status 10` while observed).
`notSent` on a connection refused or no route; `timeout` when the request went out but no reply came.

## Risks and open questions

- The web password goes in the URL over plain HTTP. That is how Tasmota works; say it plainly in Device settings ([Commands](https://tasmota.github.io/docs/Commands/#with-web-requests)).
- `SetOption128` (default 0) is a web referer check on the HTTP API ([Commands](https://tasmota.github.io/docs/Commands/#setoption128)). A native app sends no referer; confirm on a real device that `/cm` works without setting it.
- A subnet scan sends ~254 HTTP probes. iOS shows the local network prompt first; keep the scan short and only on the add screen.
- Tasmota is configurable: one relay may drive a fan, a light, a pump. Names come from `FriendlyName<n>`; the app shows them and lets the person rename.
- Templates differ by build. Some builds drop the web server (`WebServer 0`); then only MQTT works, which this app does not offer.
- Many Indian Tuya plugs cannot run Tasmota (non-ESP chips). OpenBeken firmware has a Tasmota-like `/cm` API ([openshwprojects/OpenBK7231T_App](https://github.com/openshwprojects/OpenBK7231T_App)); whether the same driver works for it is open.
