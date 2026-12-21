# Matter plugs and switches

Research for adding smart plugs and wall switches that speak Matter. Written 2026-12-21.

## What it is

A Matter plug is a socket adapter with a relay. A Matter switch is a wall switch module (one or more relays, "gangs") that does the same job behind a switch plate. Both expose the Matter **On/Off** cluster. Many plugs also report power and energy use.

Matter device types that matter here ([device type list, connectedhomeip](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/matter-devices.xml)):

| Device type           | ID     | Notes                                                                                      |
| --------------------- | ------ | ------------------------------------------------------------------------------------------ |
| On/Off Plug-in Unit   | 0x010A | Most plugs.                                                                                |
| Dimmable Plug-in Unit | 0x010B | Rare. Adds Level Control.                                                                  |
| On/Off Light          | 0x0100 | Many wall-switch relays report themselves as a light.                                      |
| Electrical Sensor     | 0x0510 | Matter 1.3+. Sits next to the plug endpoint when it measures power.                        |
| On/Off Light Switch   | 0x0103 | A button that _sends_ On/Off to other devices. It has no relay we can drive. Out of scope. |

Brands seen for sale in India:

- TP-Link Tapo P110M (energy monitoring, Matter over Wi-Fi). Sold in India through resellers in rupees ([Tanotis listing](https://www.tanotis.com/products/tp-link-tapo-p110m-smart-wi-fi-plug-with-energy-monitoring-matter-4-pack)). Matter energy reporting came in a 2025 firmware ([TP-Link community](https://community.tp-link.com/us/home/uc/subscription/863184); [TP-Link product page](https://tp-link.com/us/products/details/tapo-p110m.html)).
- TP-Link Tapo P116M, a 6 A plug with energy monitoring and Matter, listed by an Indian distributor at about ₹1,099 ([fgtechstore](https://fgtechstore.com/product/tapo-p116m/)).
- Many white-label 220-240 V Tuya-based Wi-Fi plugs are Matter certified ([CSA product listing, example](https://csa-iot.org/csa_product/wi-fi-plug-34/)). They show up under local brand names.
- No confirmed Matter plug from Wipro, Havells, Philips or Syska in India at the time of writing (two web searches, no hits). Open question.

## Transports

- **Matter over Wi-Fi**: the plug is on the home Wi-Fi. The phone talks to it directly on the LAN (IPv6 link-local or ULA, UDP 5540). Local, no cloud. This is the path to build.
- **Matter over Thread** (e.g. Eve Energy, some Aqara): needs a Thread border router already in the home (Apple TV, HomePod mini, Nest Hub). The phone then reaches the plug over IPv6 on the LAN. Still local, but only works when a border router exists.
- **Commissioning a new plug from the box** needs Bluetooth LE plus handing over Wi-Fi credentials. The app's Matter stack today only commissions over the IP network (`discoverCommissionableDevices(..., { onIpNetwork: true })` in `src/matter/native/stack.ts`). So, like the Matter AC, the plug is first set up in its own app (Tapo, Google Home, Apple Home), then shared to One Remote with a pairing code (multi-admin). This is the same flow the mock already draws for the AC.

The vendor apps (Tapo and others) also have a cloud path. We never use it.

## Candidate repos

Stars and last push from the GitHub search API, 2026-12-21.

| Repo                                                                                | License    | Stars | Last push  | Language          | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------- | ---------- | ----- | ---------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [matter-js/matter.js](https://github.com/matter-js/matter.js)                       | Apache-2.0 | 947   | 2026-12-21 | TypeScript        | Full Matter controller and device stack. Already in the app (`@matter/*` 0.18.0, `package.json`). On/Off, Electrical Power/Energy Measurement cluster clients, subscriptions, commissioning, multi-admin.                                                                                                                                                                                                                                                                                                                                                             |
| [project-chip/connectedhomeip](https://github.com/project-chip/connectedhomeip)     | Apache-2.0 | 9,047 | 2026-12-21 | C++               | The reference SDK and the cluster XML ([On/Off](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/onoff-cluster.xml), [Electrical Power Measurement](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/electrical-power-measurement-cluster.xml), [Electrical Energy Measurement](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/electrical-energy-measurement-cluster.xml)). Source of truth for IDs. |
| [matter-js/python-matter-server](https://github.com/matter-js/python-matter-server) | Apache-2.0 | 1,039 | 2026-06-23 | TypeScript/Python | Home Assistant's Matter controller. Useful to see how a controller maps plugs, switches with several endpoints and energy sensors to entities.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| [espressif/esp-matter](https://github.com/espressif/esp-matter)                     | Apache-2.0 | 1,121 | 2026-12-21 | C++               | Firmware side: the plug and switch examples most cheap Wi-Fi plugs are built on. Good for building a test plug on an ESP32.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| [Luligu/matterbridge](https://github.com/Luligu/matterbridge)                       | Apache-2.0 | 1,030 | 2026-12-20 | TypeScript        | Exposes plugs and switches as Matter devices on matter.js. Handy as a fake plug on the LAN for tests.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

All are Apache-2.0, which is fine to use from an MIT app (keep the NOTICE when copying code).

## Recommended source

**matter.js**, because the app already ships it and already has a Matter link, driver, commissioning and local-only address check (`src/matter/driver.ts`, `src/matter/native/stack.ts`). A plug is the simplest Matter device: the work is a second cluster mapping next to the Thermostat one, not a new stack. Use connectedhomeip's XML for IDs, and matterbridge or an esp-matter plug as a test device.

## Protocol sketch

- **Discovery**: after commissioning, the node is found by operational DNS-SD (`_matter._tcp`) on the LAN; matter.js does this.
- **Pairing**: user opens the plug's own app, chooses "share" or "Matter settings" (it opens a commissioning window, 3 to 15 min), then scans the QR (`MT:...`) or types the 11 digit code in One Remote. One Remote joins as a second fabric. Removing the device sends RemoveFabric (already done by `forget`).
- **Structure**: read the Descriptor cluster (0x001D) `PartsList` and each endpoint's `DeviceTypeList`. Each endpoint with On/Off (0x0006) and device type 0x010A, 0x010B or 0x0100 is one outlet or one gang. A 3-gang switch has three such endpoints.
- **Commands** ([On/Off cluster](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/chip/onoff-cluster.xml)): `On` 0x01, `Off` 0x00, `Toggle` 0x02. Send `On`/`Off`, not `Toggle`, so a retry is safe. `OnWithTimedOff` 0x42 only exists with the Lighting feature, which plugs usually lack, so a "turn off in 1 h" timer would be kept by the phone, not the plug. Don't draw a plug-side timer.
- **State read-back**: `OnOff` attribute 0x0000 via a subscription (live). `StartUpOnOff` 0x4003 (Off, On, Toggle, Previous) is writable when present: what the plug does after a power cut.
- **Energy** (optional, Matter 1.3+, Electrical Sensor endpoint): Electrical Power Measurement 0x0090 `ActivePower` (mW); Electrical Energy Measurement 0x0091 `CumulativeEnergyImported` (mWh). Read-only. Show only when the cluster is there.

## Proposed model additions

```ts
// model.ts
export type DeviceKind = 'tv' | 'ac' | 'fan' | 'aer' | 'plug';

// Link stays `{ kind: 'matter'; nodeId: string }`; add an optional endpoint for one gang of a
// multi-gang switch (each gang is its own Device, so rooms and names work per switch).
//   | { kind: 'matter'; nodeId: string; endpoint?: number }

export type PlugStartUp = 'off' | 'on' | 'toggle' | 'previous';

export interface PlugState {
  power: boolean;
  /** Missing when the plug does not have StartUpOnOff. */
  startUp?: PlugStartUp;
}

export interface PlugEnergy {
  /** Watts now, from ActivePower. */
  watts?: number;
  /** kWh since the plug started counting, from CumulativeEnergyImported. */
  kwhTotal?: number;
}

export type Command =
  /* ...existing... */
  | { kind: 'plug.set'; power: boolean } // On / Off, idempotent
  | { kind: 'plug.startUp'; startUp: PlugStartUp }; // write StartUpOnOff, idempotent

export type Reported =
  /* ...existing... */
  { kind: 'plug'; state: PlugState; energy?: PlugEnergy };

export interface Capabilities {
  /* ...existing... */
  plugEnergy?: boolean; // Electrical Power Measurement present
  plugStartUp?: boolean; // StartUpOnOff present
}
```

`isIdempotent` gains `plug.set` and `plug.startUp`. The Matter driver's `supports` checks the endpoint's clusters: Thermostat for `ac.*`, On/Off for `plug.*`. `MatterController` gets `readPlug`, `writeOnOff(nodeId, endpoint, on)` and `subscribePlug`, mirroring the AC calls.

## Risks and open questions

- New plugs from the box cannot be added without BLE commissioning. Until that lands, the user must set the plug up in its own app first and share it. The add screen must say so.
- Thread plugs only work with a border router in the home. Say "Can't reach it" plainly if not.
- Wall switches that report as On/Off Light (0x0100) may be real lights (bulbs). The kind picker or the device type tells us; bulbs are another agent's device kind.
- Matter energy reporting is new (1.3) and firmware-dependent (Tapo P110M got it by update). Hide energy when absent; never estimate.
- The plug's own schedules and timers are not visible over Matter. Don't draw them.
- Which Indian brands sell Matter plugs (Wipro, Havells, Philips, Syska) is unconfirmed.
