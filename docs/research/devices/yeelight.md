# Yeelight bulbs and strips

Status: research only. No app code yet.

## What it is

Yeelight is a lighting brand from the Xiaomi ecosystem. Its Wi-Fi bulbs (1S, W3, colour and
white), Lightstrip Plus, desk lamps and ceiling lights can be driven over the home Wi-Fi with an
open, documented LAN protocol, once "LAN Control" is turned on for each light in the Yeelight app
([homebridge-yeelighter README](https://github.com/cellcortex/homebridge-yeelighter/blob/master/README.md),
[python-yeelight docs](https://yeelight.readthedocs.io/en/stable/)).

In India, Yeelight bulbs and strips are sold online (Amazon, Flipkart) and earlier through Mi.com.
Xiaomi's own "Mi Smart LED Bulb" is set up in Mi Home, not the Yeelight app. Some of those bulbs are
Yeelight hardware and still speak the LAN protocol, others do not (open question below). The model
table in python-yeelight and homebridge-yeelighter lists the models known to answer
([specs.ts](https://github.com/cellcortex/homebridge-yeelighter/blob/master/src/specs.ts)).

## Transports

| Transport                                                                 | Local? | Notes                                                                                                                                                                                               |
| ------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSDP-style multicast discovery, UDP 239.255.255.250:1982, `ST: wifi_bulb` | Yes    | The light answers with its id, model, firmware, supported methods and its current state ([main.py `discover_bulbs`](https://github.com/skorokithakis/python-yeelight/blob/master/yeelight/main.py)) |
| JSON lines over TCP port 55443                                            | Yes    | Commands and replies; the light also pushes `props` notifications on the same socket ([main.py](https://github.com/skorokithakis/python-yeelight/blob/master/yeelight/main.py))                     |
| Music mode (the light connects back to the phone)                         | Yes    | No rate limit; no replies or notifications while on ([main.py `start_music`](https://github.com/skorokithakis/python-yeelight/blob/master/yeelight/main.py))                                        |
| DHCP / mDNS hints                                                         | Yes    | Hostname `yeelink-*`, `_miio._udp` ([HA manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/yeelight/manifest.json))                                                 |
| Yeelight / Xiaomi cloud                                                   | No     | Not used. Not needed for any feature drawn.                                                                                                                                                         |

There is no pairing and no key. Anyone on the Wi-Fi can control a light with LAN Control on. The
official spec is the "Yeelight WiFi Light Inter-Operation Specification"
(`https://www.yeelight.com/download/Yeelight_Inter-Operation_Spec.pdf`; the host was not reachable
from this sandbox, so the facts below are taken from the libraries that implement it).

## Candidate repos

Checked 2026-12-21 (GitHub API: stars, last push).

| Repo                                                                                                                                                                       | License                                                                               | Stars     | Last push                           | Language   | Covers                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------- | ----------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------- |
| [skorokithakis/python-yeelight](https://github.com/skorokithakis/python-yeelight) (mirror of [gitlab stavros/python-yeelight](https://gitlab.com/stavros/python-yeelight)) | BSD ([LICENSE](https://github.com/skorokithakis/python-yeelight/blob/master/LICENSE)) | 268       | 2021-03 (mirror; GitLab is current) | Python     | Discovery, full command set, flows, music mode, model table. Used by Home Assistant as `yeelight==0.7.17` |
| [home-assistant/core `yeelight`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/yeelight)                                                        | Apache-2.0                                                                            | (HA core) | active                              | Python     | Local push integration, discovery, night light, scenes                                                    |
| [cellcortex/homebridge-yeelighter](https://github.com/cellcortex/homebridge-yeelighter)                                                                                    | MIT                                                                                   | 106       | 2026-12-01                          | TypeScript | Discovery, TCP client, model specs, quota handling, background light, moonlight                           |
| [vieira/homebridge-yeelight-wifi](https://github.com/vieira/homebridge-yeelight-wifi)                                                                                      | MIT                                                                                   | 136       | 2026-12-05                          | JavaScript | Discovery, power, brightness, colour, CT                                                                  |
| [lsongdev/node-yeelight](https://github.com/lsongdev/node-yeelight)                                                                                                        | MIT                                                                                   | 90        | 2026-09-19                          | JavaScript | Small client: discovery and commands                                                                      |
| [samuraitruong/yeelight](https://github.com/samuraitruong/yeelight)                                                                                                        | MIT                                                                                   | 55        | 2023-01-07                          | TypeScript | Typed client; unmaintained                                                                                |
| [roddone/YeelightAPI](https://github.com/roddone/YeelightAPI)                                                                                                              | Apache-2.0                                                                            | 165       | 2026-03-07                          | C#         | Full command set; reference                                                                               |
| [ishiharas/Smart-Lights-Yeelight](https://github.com/ishiharas/Smart-Lights-Yeelight)                                                                                      | GPL-3.0                                                                               | 64        | 2019-02-28                          | TypeScript | GPL: reference only, never copy                                                                           |

## Recommended source

**cellcortex/homebridge-yeelighter** (MIT, TypeScript, pushed 2026-12-01) for the client shape: it
is maintained, in our language and license, and already handles the parts that bite (the per-light
command quota, model specs, moonlight and background light). Port with attribution.
**python-yeelight** (BSD) is the reference for the command list and model table; HA depends on it.

## Protocol sketch

Discovery: send to 239.255.255.250:1982

```
M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1982\r\nMAN: "ssdp:discover"\r\nST: wifi_bulb
```

Each light answers with headers: `Location: yeelight://192.168.1.64:55443`, `id`, `model` (`color`,
`stripe`, `mono`, `ceiling*` ...), `fw_ver`, `support` (the method names it takes), `power`,
`bright`, `color_mode` (1 rgb, 2 ct, 3 hsv), `ct`, `rgb`, `hue`, `sat`, `name`
([main.py](https://github.com/skorokithakis/python-yeelight/blob/master/yeelight/main.py)). The light
also sends an unprompted `NOTIFY` advert to the same group when it joins the network.

Control: one TCP socket to port 55443, one JSON object per line, ending `\r\n`:

```
{"id":1,"method":"set_power","params":["on","smooth",300]}
{"id":2,"method":"set_bright","params":[70,"smooth",300]}           // 1..100
{"id":3,"method":"set_ct_abx","params":[4000,"smooth",300]}         // 1700..6500 K, by model
{"id":4,"method":"set_rgb","params":[16737792,"smooth",300]}        // 0xRRGGBB
{"id":5,"method":"cron_add","params":[0,30]}                        // turn off in 30 min
{"id":6,"method":"get_prop","params":["power","bright","ct","rgb","color_mode","name"]}
```

Replies are `{"id":1,"result":["ok"]}` or `{"id":1,"error":{...}}`. Other methods: `toggle`,
`set_hsv`, `set_scene`, `start_cf` / `stop_cf` (colour flows), `cron_get` / `cron_del`, `set_name`,
`set_default`, `set_music`, and `bg_*` for the background light of some ceiling lamps
([python-yeelight API docs](https://yeelight.readthedocs.io/en/stable/yeelight.html)).

State read-back: real. `get_prop` on connect, then the light pushes
`{"method":"props","params":{"bright":"40"}}` whenever anything changes it, including the wall
switch, the Yeelight app or a voice assistant. `cron_get` returns the minutes left on the off timer.

Limits: the light accepts a limited number of commands a minute and answers `client quota exceeded`
past it ([homebridge-yeelighter README](https://github.com/cellcortex/homebridge-yeelighter/blob/master/README.md));
the spec puts it at 60 a minute and 4 open connections per light. So slider drags must be
debounced (send on release, or at most every ~500 ms), and the app keeps one socket per light.

## Proposed model additions

Same `light` kind and `LightState` as the WiZ note, so one light screen serves both.

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
export type LinkKind = /* ... */ | 'yeelight';

// A Yeelight on the home network with LAN Control on. `id` is the light's own id from discovery
// (stable across DHCP changes); `host` is refreshed from discovery. No secret.
| { kind: 'yeelight'; id: string; host: string; port: number; model: string }

export interface LightState {
  power: boolean;
  brightness: number;            // 1..100
  mode: 'white' | 'colour' | 'scene';
  kelvin?: number;               // white
  rgb?: { r: number; g: number; b: number }; // colour
  /** Minutes until the light turns itself off (Yeelight cron); 0 = no timer. */
  offInMinutes?: number;
}

// Command
| { kind: 'light.set'; state: LightState }        // idempotent
| { kind: 'light.offTimer'; minutes: 0 | 15 | 30 | 60 }

// Reported
| { kind: 'light'; state: LightState }

// Capabilities, from discovery `model` + `support`
light?: { colour: boolean; kelvin?: { min: number; max: number }; offTimer: boolean; nightLight?: boolean };
```

The driver implements `send` (one to three TCP lines), `capabilities` from the model table and the
`support` header, and `observe` from the `props` push. It needs UDP multicast and TCP sockets
(e.g. `react-native-udp`, `react-native-tcp-socket`), the Android multicast lock and the iOS
Local Network permission, like the TV drivers.

## Risks and open questions

- LAN Control is off by default on many lights and must be turned on in the Yeelight app; the app
  cannot turn it on. A light with it off does not answer discovery at all.
- Xiaomi "Mi Smart LED" bulbs set up only in Mi Home: some speak the Yeelight LAN protocol, some
  need the miIO protocol and a token from the Xiaomi cloud. We only offer the ones that answer
  discovery. Which Mi bulbs sold in India answer needs a test with real bulbs.
- Newer Yeelight Pro and Matter models may drop the LAN protocol; Matter would go through the
  existing Matter link instead.
- No authentication: anyone on the Wi-Fi can control the light. That is the protocol, not our choice.
- Command quota: a fast slider can lock the light out for up to a minute if not debounced.
- The spec PDF host was blocked from this sandbox; the 60-a-minute and 4-connection numbers come
  from the spec as quoted by the libraries, and should be checked against a real bulb.
