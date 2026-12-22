import type { DeviceView } from '@/services';

export type TvMode = 'ready' | 'connecting' | 'off' | 'waking' | 'wakeFailed' | 'unreachable';

export const CONNECTING_MS = 5000;
/** The LG C4 takes about 20 s to boot, so 20 s said "did not turn on" just before it came up. */
export const WAKE_MS = 45000;

export interface TvModeEnv {
  onWifi: boolean;
  openedAt: number;
  wakeSentAt?: number;
  now: number;
}

/** What the TV screen should show. `null`: the hub has no view of the device yet. */
export function tvMode(v: DeviceView | null, env: TvModeEnv): TvMode {
  if (!env.onWifi) return 'unreachable';
  const reported = v?.state?.kind === 'tv' ? v.state.state.power : undefined;
  if (reported === true) return 'ready';
  if (env.wakeSentAt !== undefined) {
    return env.now - env.wakeSentAt < WAKE_MS ? 'waking' : 'wakeFailed';
  }
  if (reported === false) return 'off';
  return env.now - env.openedAt < CONNECTING_MS ? 'connecting' : 'unreachable';
}

/**
 * When `tvMode` next changes with the clock alone (the connecting or wake window ends), or
 * `undefined` when only a new report can change it. The screen wakes once then, not every second.
 */
export function nextChangeAt(v: DeviceView | null, env: TvModeEnv): number | undefined {
  const reported = v?.state?.kind === 'tv' ? v.state.state.power : undefined;
  if (reported === true) return undefined;
  const end =
    env.wakeSentAt !== undefined
      ? env.wakeSentAt + WAKE_MS
      : reported === false
        ? undefined
        : env.openedAt + CONNECTING_MS;
  return end !== undefined && env.now < end ? end : undefined;
}
