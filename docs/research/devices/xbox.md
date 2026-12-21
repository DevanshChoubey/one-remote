# Xbox One / Series X|S (slug `xbox`)

## What it is

Microsoft's game consoles: Xbox One, One S, One X (2013 to 2020) and Xbox Series X and Series S (2020 on). In India, Microsoft is the only brand. The consoles are sold through Amazon.in, Flipkart, Croma and Reliance Digital. Many homes use the console as the main streaming box too (Netflix, Prime Video, YouTube, JioCinema).

## Transports

| Transport                                           | What works                                                                | Cloud?                                           | Source                                                                                                                                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wi-Fi, SmartGlass local protocol (UDP 5050)         | Discovery, power on, read the running app (power and title)               | No, if the console allows "any device"           | [homebridge-xbox-tv localApi](https://github.com/grzegorz914/homebridge-xbox-tv/tree/main/src/localApi), [smartglass-documentation](https://github.com/OpenXbox/smartglass-documentation) |
| Wi-Fi, SmartGlass input and media channels          | Gamepad buttons, play/pause                                               | No, but untested on current firmware (see risks) | [xbox-smartglass-core-node channels](https://github.com/OpenXbox/xbox-smartglass-core-node/tree/master/src/channels)                                                                      |
| IR (Xbox Media Remote codes, NECext address 0x80D8) | Power toggle, D-pad, A/B/X/Y, View, Menu, Xbox button, media keys, volume | No                                               | [Flipper-IRDB Xbox_One_Media_Remote.ir](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Consoles/Microsoft/Xbox_One_Media_Remote.ir)                                                   |
| Xbox Live Web API (xccs.xboxlive.com)               | Power off, apps, all keys, volume                                         | **Yes, Microsoft cloud and an Xbox account**     | [homebridge-xbox-tv xboxdevice.js](https://github.com/grzegorz914/homebridge-xbox-tv/blob/main/src/xboxdevice.js)                                                                         |

The cloud Web API breaks the privacy rule, so the app does not use it.

## Candidate repos

| Repo                                                                                            | License     | Stars | Last commit              | Language   | Covers                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------- | ----------- | ----- | ------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [grzegorz914/homebridge-xbox-tv](https://github.com/grzegorz914/homebridge-xbox-tv)             | MIT         | 189   | 2026-12-17               | JavaScript | Current local SmartGlass client (discovery, power-on packet, anonymous or XSTS connect, console status). It sends every control through the cloud Web API. |
| [OpenXbox/xbox-smartglass-core-node](https://github.com/OpenXbox/xbox-smartglass-core-node)     | MIT         | 40    | 2023-04 (pushed 2023-09) | JavaScript | Full local client with SystemInput, SystemMedia and TvRemote channels. Unmaintained.                                                                       |
| [unknownskl/xbox-smartglass-node](https://github.com/unknownskl/xbox-smartglass-node)           | MIT         | 1     | 2024-04                  | TypeScript | A TypeScript rewrite of the above: discovery, navigation, active app.                                                                                      |
| [OpenXbox/xbox-smartglass-core-python](https://github.com/OpenXbox/xbox-smartglass-core-python) | MIT         | 75    | 2021-06 (archived)       | Python     | Reference implementation. Archived.                                                                                                                        |
| [OpenXbox/xbox-smartglass-csharp](https://github.com/OpenXbox/xbox-smartglass-csharp)           | MIT         | 73    | 2023-03                  | C#         | Same protocol in C#.                                                                                                                                       |
| [OpenXbox/smartglass-documentation](https://github.com/OpenXbox/smartglass-documentation)       | none stated | 41    | 2021-12                  | docs       | Packet formats, crypto and channels.                                                                                                                       |
| [Lucaslhm/Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB) (Consoles/Microsoft)          | CC0-1.0     | n/a   | 2026-12-08               | IR files   | Xbox One Media Remote codes, 37 keys, NECext.                                                                                                              |

Stars and dates come from the GitHub search API on 2026-12-21.

## Recommendation

- **Buttons: IR.** Use the Xbox Media Remote codes from Flipper-IRDB. They are CC0, so they can go into the app's IR catalogue as they are. Series X|S still take this remote ([Xbox support: Xbox Media Remote](https://support.xbox.com/help/hardware-network/accessories/xbox-media-remote)). IR gives a reliable, fully local remote.
- **Power on and status: Wi-Fi SmartGlass.** Port the packet code from `homebridge-xbox-tv/src/localApi` (MIT, maintained in 2026) to TypeScript. Use only the parts that need no Xbox account: discovery, the power-on packet, an anonymous connect and `consoleStatus`.
- **Not the cloud Web API.** Power off over Wi-Fi needs an authenticated session or the Web API ([xboxdevice.js lines 105-113](https://github.com/grzegorz914/homebridge-xbox-tv/blob/main/src/xboxdevice.js)). Power off goes over IR as a toggle instead.

## Protocol sketch

- **Discovery:** broadcast a `discoveryRequest` (type `0xDD00`, clientType 3) to UDP 5050. Each console that is on answers with a `discoveryResponse`: console name, uuid and certificate ([packets.js line 190](https://github.com/grzegorz914/homebridge-xbox-tv/blob/main/src/localApi/packets.js)).
- **Power on:** send a `powerOn` packet (`0xDD02`) with the console's Live ID to UDP 5050, several times over about 5 s ([simple.js line 64](https://github.com/grzegorz914/homebridge-xbox-tv/blob/main/src/localApi/simple.js)). This only works when the console's power mode is Sleep. In Shutdown (energy saving), the default since 2023, the console does not answer a remote wake ([Xbox Wire, 2023](https://news.xbox.com/en-us/2023/01/11/xbox-carbon-aware-console-sustainability/), [gamesradar](https://www.gamesradar.com/xbox-series-x-standby-mode-explained)). The Live ID is read from the certificate during discovery, so it can only be learned while the console is on.
- **Pairing:** there is no code to enter. The console must have Settings > Devices & connections > Remote features > Xbox app preferences > "Allow connections from any device" turned on. Otherwise the connect fails with result 3, "Anonymous connections disabled" ([xboxlocalapi.js lines 356-368](https://github.com/grzegorz914/homebridge-xbox-tv/blob/main/src/localApi/xboxlocalapi.js), [core-node README](https://github.com/OpenXbox/xbox-smartglass-core-node)).
- **State read-back:** once connected, the console pushes `consoleStatus` with `activeTitles` (title id and AUMID such as `4DF9E0F8.Netflix_...`). The app reads power on/off and the running app from it ([xboxlocalapi.js lines 392-421](https://github.com/grzegorz914/homebridge-xbox-tv/blob/main/src/localApi/xboxlocalapi.js)). No volume read-back.
- **IR keys:** NECext address `80 D8`, commands e.g. Power `2F`, Up `1E`, Down `1F`, Left `20`, Right `21`, A `66`, B `65`, X `68`, Y `67`, Menu `6F`, View (Back) `23`, Xbox `64`, Play/Pause `70`, Rewind `15`, Forward `14` ([Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB/blob/main/Consoles/Microsoft/Xbox_One_Media_Remote.ir)).

## Proposed model additions

```ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'xbox';
export type LinkKind = /* ... */ | 'smartglass';

// Link: the console found on the LAN. liveId comes from the discovery certificate.
| { kind: 'smartglass'; host: string; liveId: string; uuid: string }
// The IR buttons reuse { kind: 'ir'; remoteId: 'microsoft-xbox/media-remote' }.

export type XboxKey =
  | 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'x' | 'y'
  | 'view' | 'menu' | 'xbox' | 'playPause' | 'rewind' | 'forward' | 'power';

export interface XboxState {
  power: boolean;
  /** The running app's name, from consoleStatus. Missing when it can't be read. */
  app?: string;
  titleId?: number;
}

export type Command =
  /* ... */
  | { kind: 'xbox.key'; key: XboxKey }   // over IR
  | { kind: 'xbox.powerOn' };            // over SmartGlass (Sleep mode only); IR power as backup

export type Reported = /* ... */ | { kind: 'xbox'; state: XboxState };

export interface XboxCaps {
  /** The console accepted an anonymous connect (status read-back works). */
  status: boolean;
  /** The console woke up from a SmartGlass power-on before. */
  wake: boolean;
}
```

`xbox.powerOn` is idempotent. `xbox.key` is not, like `tv.key`. The driver reports `{ power, app }` only from `consoleStatus`, never from IR.

## Risks and open questions

- **Local input channels may not work any more.** The maintained homebridge plugin moved every button to the cloud Web API and uses Wi-Fi only for status. Test the OpenXbox SystemInput channel on a current Series X before relying on it. Until then, buttons go over IR.
- **Power on depends on the console's power mode.** In Shutdown (the default), Wi-Fi wake does nothing. IR power still works because the console's IR receiver stays on (to be tested on a Series S, which has no front IR window listed in specs).
- **Power off over Wi-Fi needs an Xbox account,** which means the cloud. Use the IR power toggle. Because it is a toggle, the app sends it only when the read-back says the console is on.
- **IR needs line of sight.** Consoles often sit in a TV cabinet.
- **Anonymous connect is off by default** on many consoles. The add flow has to explain the one setting.
- **Licensing:** homebridge-xbox-tv and OpenXbox are MIT, and Flipper-IRDB is CC0, so code and codes can be used with attribution. The OpenXbox documentation repo has no stated license, so read it, don't copy it.
