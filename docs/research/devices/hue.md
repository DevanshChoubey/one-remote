# Philips Hue (through the Hue bridge)

Status: research only. No app code yet.

## What it is

Philips Hue is Signify's Zigbee lighting system. Bulbs, strips and plugs pair to a **Hue bridge**
(model BSB002, and the newer Bridge Pro). Phones talk to the bridge over the home Wi-Fi; the bridge
talks Zigbee to the lights. Home Assistant classes it as `local_push` and finds it over mDNS
`_hue._tcp.local.` ([HA hue manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/hue/manifest.json)).

In India Hue is sold by Signify (Philips) online and in Philips Light Lounge stores. It is a premium
product; most Indian homes with "Philips smart bulbs" have **WiZ** Wi-Fi bulbs, not Hue. WiZ is a
different protocol with its own note ([wiz.md](./wiz.md)). Hue Bluetooth-only bulbs (no bridge) are
out of scope here (see open questions).

## Transports

| Transport                                                  | Local?     | Notes                                                                                                                                       |
| ---------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| CLIP v2 over HTTPS on the bridge (`/clip/v2/resource/...`) | Yes        | The current API. Header `hue-application-key`. [aiohue v2](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/v2/__init__.py) |
| Event stream, Server-Sent Events (`/eventstream/clip/v2`)  | Yes        | Live state push. [aiohue events.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/v2/controllers/events.py)              |
| CLIP v1 (`/api/<key>/lights`)                              | Yes        | Old API; still needed to create the key. [aiohue util.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/util.py)         |
| N-UPnP discovery (`discovery.meethue.com`)                 | No (cloud) | Not used. [aiohue discovery.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/discovery.py)                              |
| Hue Remote API (cloud)                                     | No         | Not used.                                                                                                                                   |
| Matter (bridge firmware 1.59+)                             | Yes        | The bridge can also be a Matter bridge; the app's Matter link could use it. Not checked further here.                                       |

## Candidate repos

Checked 2026-12-21 (GitHub repository search).

| Repo                                                                                  | License                                                                       | Stars | Last push  | Language       | Covers                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----- | ---------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [home-assistant-libs/aiohue](https://github.com/home-assistant-libs/aiohue)           | Apache-2.0                                                                    | 77    | 2026-12-21 | Python         | Discovery, key creation, full CLIP v2 model, event stream, rooms, zones, scenes. Used by Home Assistant ([manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/hue/manifest.json)) |
| [openhue/openhue-api](https://github.com/openhue/openhue-api)                         | Apache-2.0                                                                    | 215   | 2026-12-04 | OpenAPI (YAML) | An OpenAPI spec of CLIP v2. Good for generating TypeScript types                                                                                                                                                 |
| [peter-murray/node-hue-api](https://github.com/peter-murray/node-hue-api)             | Apache-2.0                                                                    | 1192  | 2026-07-12 | TypeScript     | Mature JS client, mostly CLIP v1; v2 support partial                                                                                                                                                             |
| [studioimaginaire/phue](https://github.com/studioimaginaire/phue)                     | MIT ([LICENSE](https://github.com/studioimaginaire/phue/blob/master/LICENSE)) | 1564  | 2026-09-22 | Python         | CLIP v1 only                                                                                                                                                                                                     |
| [michielpost/Q42.HueApi](https://github.com/michielpost/Q42.HueApi)                   | MIT                                                                           | 421   | 2026-11-11 | C#             | v1 and v2 clients, entertainment                                                                                                                                                                                 |
| [Foddy/node-red-contrib-huemagic](https://github.com/Foddy/node-red-contrib-huemagic) | Apache-2.0                                                                    | 206   | 2026-12-15 | JavaScript     | Node-RED nodes, v2 event stream                                                                                                                                                                                  |
| [quentinsf/qhue](https://github.com/quentinsf/qhue)                                   | GPL-2.0                                                                       | 209   | 2022-11-01 | Python         | GPL: reference only, never copy                                                                                                                                                                                  |

## Recommended source

**home-assistant-libs/aiohue** for behaviour, and **openhue/openhue-api** for types. Both are
Apache-2.0, which is compatible with MIT if we keep the notice when we port code. aiohue is what
Home Assistant ships (pinned `aiohue==4.9.3`), it is pushed to daily, and it covers the parts we
need: key creation, CLIP v2 resources, scenes and the event stream. The OpenHue spec lets us
generate the request and resource types instead of writing them by hand.

## Protocol sketch

**Discovery.** mDNS browse for `_hue._tcp` ([HA manifest](https://github.com/home-assistant/core/blob/dev/homeassistant/components/hue/manifest.json)).
Confirm a host with `GET https://<ip>/api/config` (no key needed), which returns `bridgeid`
([aiohue discovery.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/discovery.py)).
Manual IP entry is the fallback. We skip the cloud N-UPnP endpoint.

**Pairing.** The user presses the round link button on the bridge, then within about 30 s the app
sends `POST https://<ip>/api` with `{"devicetype":"one_remote#<phone>"}`. Before the press the bridge
answers error 101 ("link button not pressed"); after it, `success.username`, which is the
application key ([aiohue util.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/util.py)).
There is no v2 call for this yet (comment in the same file). The bridge uses HTTPS with its own
certificate; aiohue turns off verification (`ssl=False`, [v2/**init**.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/v2/__init__.py)).
We should pin the certificate on first pair instead, as the TV links do (`pinSha256`).

**Commands** (all `PUT`, header `hue-application-key`):

- One light: `/clip/v2/resource/light/{id}` with `on.on`, `dimming.brightness` (percent),
  `color_temperature.mirek`, `color.xy` and an optional `dynamics.duration`
  ([aiohue lights.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/v2/controllers/lights.py)).
- A room or zone: the same body on `/clip/v2/resource/grouped_light/{id}`
  ([aiohue groups.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/v2/controllers/groups.py)).
  Colour on a group needs bridge 1.50 or later (comment in the same file).
- A scene: `/clip/v2/resource/scene/{id}` with `{"recall":{"action":"active"}}`, or
  `dynamic_palette` for a moving scene ([aiohue scenes.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/v2/controllers/scenes.py)).

**State read-back.** `GET /clip/v2/resource` returns every light, room, scene and device in one call.
Then keep `GET /eventstream/clip/v2` (`Accept: text/event-stream`) open for live changes
([aiohue events.py](https://github.com/home-assistant-libs/aiohue/blob/master/aiohue/v2/controllers/events.py)).
A light the bridge cannot reach over Zigbee shows in `zigbee_connectivity` as not connected, so the
app can say "Not reachable" per light.

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'light';
export type LinkKind = /* ... */ | 'hue';

// One Device per Hue room or zone; single lights are listed inside it.
| { kind: 'hue'; host: string; bridgeId: string; appKeyRef: string; pinSha256: string;
    groupId: string /* grouped_light id */; roomId: string }

export interface LightState {
  power: boolean;
  brightness: number;          // 1..100
  mirek?: number;              // 153..500 when the lights take white tones
  xy?: { x: number; y: number };
  sceneId?: string;            // the active scene, if any
  lights?: { id: string; name: string; on: boolean; reachable: boolean }[];
}

| { kind: 'light.set'; state: Partial<LightState> }   // idempotent
| { kind: 'light.one'; lightId: string; on: boolean } // idempotent
| { kind: 'light.scene'; sceneId: string }            // idempotent

// Reported: | { kind: 'light'; state: LightState }
// Capabilities: light?: { colour: boolean; whiteTones: boolean; scenes: { id: string; name: string }[] }
```

A `hue` LinkDriver fits the existing interface: `send()` maps commands to the PUTs above, `observe()`
wraps the event stream, and `forget()` can delete the key with the v1 `DELETE /api/<key>/config/whitelist/<key>`
call (to be checked on current firmware). `light.*` commands also suit WiZ and Matter lights later.

## Risks and open questions

- Self-signed bridge certificate: React Native `fetch` will refuse it. We need a native TLS hook
  with pinning (the Android TV link already pins, so the pattern exists).
- Rate limits: Signify's docs ask for about 10 light commands a second and 1 group command a second.
  The brightness slider must throttle. (Developer docs are behind a login; to verify.)
- Event stream on React Native needs an SSE client that also accepts the pinned certificate.
- Hue Bluetooth bulbs without a bridge use a separate BLE protocol; not covered here.
- Is a Device per room the right fit for the Home screen, or one Device per light?
