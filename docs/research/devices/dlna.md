# DLNA / UPnP media renderer (slug `dlna`)

Status: research for the design mock. No app code yet.

## What it is

A UPnP "MediaRenderer" (DLNA calls it a DMR) is anything on the home Wi-Fi that plays media it is told to play: smart TVs, network speakers, AV receivers, Kodi boxes. Another app (a phone gallery, BubbleUPnP, Kodi, a NAS) usually starts the music or video. A remote can then pause it, skip, seek and change the volume, and read back what is playing. That is the job One Remote would do.

Every renderer exposes the same three standard services ([async_upnp_client `DmrDevice`](https://github.com/StevenLooman/async_upnp_client/blob/development/async_upnp_client/profiles/dlna.py), lines 297-330):

- `AVTransport` (play, pause, stop, next, previous, seek, what is playing)
- `RenderingControl` (volume, mute)
- `ConnectionManager` (which formats it takes)

Brands that matter in India (all sold here; all speak UPnP AV as a renderer):

- TVs: Samsung, LG, Sony and many Android TVs list a DLNA renderer ("Screen Share", "Media Renderer", "DMR"). On Android TV boxes it comes from apps such as Kodi or BubbleUPnP. Kodi: [Kodi wiki, UPnP/DLNA](https://kodi.wiki/view/Settings/Services/UPnP_DLNA) ("Allow remote control via UPnP").
- Speakers and receivers: Denon/Marantz (HEOS), Yamaha MusicCast, WiiM, Sonos. Sonos is controlled with the same `AVTransport` and `RenderingControl` calls ([SoCo, MIT](https://github.com/SoCo/SoCo)).
- Cheap Wi-Fi speakers and "DLNA receivers" (Linux boxes running [gmrender-resurrect](https://github.com/hzeller/gmrender-resurrect)).

Which TV models keep the renderer on is not consistent. That is an open question, below.

## Transports

- LAN only. Discovery is SSDP (UDP multicast to 239.255.255.250:1900). Control is SOAP over HTTP to the renderer. State changes come as GENA events (HTTP NOTIFY to a callback URL on the phone) or by polling. Sources: [UPnP AVTransport:1 spec](https://openconnectivity.org/upnp-specs/UPnP-av-AVTransport-v1-Service.pdf), [RenderingControl:1 spec](https://openconnectivity.org/upnp-specs/UPnP-av-RenderingControl-v1-Service.pdf), [node-upnp-device-client SUBSCRIBE code](https://github.com/thibauts/node-upnp-device-client/blob/master/index.js).
- No cloud, no account. Fits the privacy rule as is.
- No IR, no Bluetooth.

## Candidate repos

Star counts could not be read: the GitHub API was rate-limited for this run. Last commit and license were read from shallow clones on 2026-12-21.

| Repo                                                                                                                | License      | Stars | Last commit | Language   | Covers                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------- | ------------ | ----- | ----------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [StevenLooman/async_upnp_client](https://github.com/StevenLooman/async_upnp_client)                                 | Apache-2.0   | n/a   | 2026-12-13  | Python     | SSDP search and advertisements, `DmrDevice` profile: play, pause, stop, next, previous, seek, volume, mute, presets, `CurrentTransportActions` checks, GENA subscribe + `LastChange` parsing, polling fallback. Used by Home Assistant's `dlna_dmr`. |
| [home-assistant/core `dlna_dmr`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/dlna_dmr) | Apache-2.0   | n/a   | active      | Python     | The product logic on top of the above: which buttons to show from what the renderer says it can do, reconnect on IP change.                                                                                                                          |
| [thibauts/node-upnp-mediarenderer-client](https://github.com/thibauts/node-upnp-mediarenderer-client)               | MIT          | n/a   | 2020-05-27  | JavaScript | load, play, pause, stop, seek, getVolume, setVolume, getTransportInfo, getPosition. Node `http`, so not drop-in for React Native.                                                                                                                    |
| [thibauts/node-upnp-device-client](https://github.com/thibauts/node-upnp-device-client)                             | MIT          | n/a   | 2016-03-30  | JavaScript | Generic SOAP calls, device description parsing, GENA SUBSCRIBE/renew.                                                                                                                                                                                |
| [diversario/node-ssdp](https://github.com/diversario/node-ssdp)                                                     | MIT          | n/a   | 2026-11-20  | JavaScript | SSDP M-SEARCH client and server (Node `dgram`).                                                                                                                                                                                                      |
| [huin/goupnp](https://github.com/huin/goupnp)                                                                       | BSD-2-Clause | n/a   | 2026-11-05  | Go         | Generated clients for every AV service. Good reference for argument names.                                                                                                                                                                           |
| [cherezov/dlnap](https://github.com/cherezov/dlnap)                                                                 | MIT          | n/a   | 2018-03-12  | Python     | Small, readable: discover, play, pause, stop, volume, mute, info.                                                                                                                                                                                    |
| [gabrielmagno/nano-dlna](https://github.com/gabrielmagno/nano-dlna)                                                 | MIT          | n/a   | 2022-05-16  | Python     | Discover and play a local file on a TV.                                                                                                                                                                                                              |
| [hzeller/gmrender-resurrect](https://github.com/hzeller/gmrender-resurrect)                                         | GPL-2.0      | n/a   | 2026-12-13  | C          | The renderer side. Useful as a test target only; reference, never copy.                                                                                                                                                                              |
| [xfangfang/Macast](https://github.com/xfangfang/Macast)                                                             | GPL-3.0      | n/a   | 2022-01-17  | Python     | Desktop renderer. Test target only.                                                                                                                                                                                                                  |

## Recommended source

Write a small TypeScript client in the app, following `async_upnp_client`'s `DmrDevice` ([dlna.py](https://github.com/StevenLooman/async_upnp_client/blob/development/async_upnp_client/profiles/dlna.py)). It is the maintained one (commits this month), Apache-2.0 (MIT-compatible with a NOTICE), and it handles the real-world quirks Home Assistant users have hit: renderers that drop subscriptions, vendor transport states, missing actions. The thibauts MIT clients are a good second reference for the SOAP envelopes in JavaScript, but they use Node's `http` and `dgram` and are not maintained.

For SSDP in React Native the app needs a UDP socket that can join a multicast group (e.g. `react-native-udp`). That is a native module; check it against Expo SDK 58 before committing to it.

## Protocol sketch

1. Discovery. Send `M-SEARCH` with `ST: urn:schemas-upnp-org:device:MediaRenderer:1` to 239.255.255.250:1900. Each reply has a `LOCATION` URL. Fetch that XML: friendly name, manufacturer, model, `UDN` (stable id), and the control and event URLs of `AVTransport` and `RenderingControl` ([dlna.py](https://github.com/StevenLooman/async_upnp_client/blob/development/async_upnp_client/profiles/dlna.py) lines 302-330).
2. Pairing / auth. None. Any phone on the Wi-Fi can control a renderer. Nothing to confirm on the TV. Store the `UDN` and the last `LOCATION`; find it again by `UDN` if the address changes.
3. Commands (SOAP POST to the control URL, `InstanceID=0`):
   - `AVTransport#Play(Speed=1)`, `Pause`, `Stop`, `Next`, `Previous`, `Seek(Unit=REL_TIME, Target=hh:mm:ss)`.
   - `RenderingControl#SetVolume(Channel=Master, DesiredVolume=0..100)`, `SetMute(Channel=Master, DesiredMute=0|1)`.
   - Only offer an action the renderer lists in `CurrentTransportActions` (`can_pause`, `can_next` in dlna.py lines 446, 623-730).
4. State read-back:
   - `AVTransport#GetTransportInfo` → `CurrentTransportState` (`PLAYING`, `PAUSED_PLAYBACK`, `STOPPED`, `NO_MEDIA_PRESENT`, `TRANSITIONING`) ([dlna.py](https://github.com/StevenLooman/async_upnp_client/blob/development/async_upnp_client/profiles/dlna.py) line 34).
   - `GetPositionInfo` → `RelTime`, `TrackDuration`, `TrackMetaData` (DIDL-Lite: title, artist, album art URL).
   - `RenderingControl#GetVolume`, `GetMute`.
   - Live: GENA `SUBSCRIBE` to both services; the renderer POSTs `LastChange` XML to the phone. In React Native that needs a small HTTP listener on the phone; poll every 1-2 s while the screen is open instead. async_upnp_client skips polling the state when subscribed (dlna.py line 353).
5. Power. UPnP AV has no power on or off. A TV renderer is reachable only while it is on. "Off" in the app means "not answering".

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'dlna';
export type LinkKind = /* ...existing */ | 'upnp';

// Link: found by SSDP; `udn` is the stable id, `location` is the last description URL.
| { kind: 'upnp'; udn: string; location: string }

export type DlnaTransport = 'playing' | 'paused' | 'stopped' | 'noMedia' | 'transitioning';

export interface DlnaState {
  transport: DlnaTransport;
  volume?: number;          // 0..100, RenderingControl Master
  muted?: boolean;
  title?: string;           // from TrackMetaData (DIDL-Lite dc:title)
  artist?: string;          // upnp:artist
  positionS?: number;       // RelTime
  durationS?: number;       // TrackDuration
  actions?: Array<'play' | 'pause' | 'stop' | 'next' | 'previous' | 'seek'>; // CurrentTransportActions
}

export type Command = /* ...existing */
  | { kind: 'dlna.transport'; action: 'play' | 'pause' | 'stop' | 'next' | 'previous' }
  | { kind: 'dlna.seek'; positionS: number }
  | { kind: 'dlna.volume'; volume: number }
  | { kind: 'dlna.mute'; muted: boolean };

export type Reported = /* ...existing */ | { kind: 'dlna'; state: DlnaState };
```

`dlna.volume`, `dlna.mute` and `dlna.seek` are idempotent; transport presses are not (`next` twice skips two). A `UpnpDriver` implements `LinkDriver` with `observe` (polling, later GENA) and `capabilities` from `CurrentTransportActions` and whether `SetVolume`/`SetMute` exist.

## Risks and open questions

- iOS: multicast (SSDP) needs Apple's `com.apple.developer.networking.multicast` entitlement, granted on request. Without it there is no discovery on iPhone. The local network prompt is also shown.
- Android: needs a `WifiManager.MulticastLock` while searching.
- Many renderers only answer while a cast is active, or drop GENA subscriptions. Polling is the safe default.
- No power control, no input switching, no browse. If the renderer is a TV that One Remote already controls by webOS/Android TV/Samsung, the DLNA renderer should be offered as "media" on that TV, not as a second TV. Open: merge by matching the IP or MAC.
- Starting playback from the phone ("cast this file") is out of scope for a remote. The app only controls what is already playing.
- Vendor quirks: Samsung TVs reject some `Seek` units; Sonos groups need the coordinator. Not checked on real devices yet.
