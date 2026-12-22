import type { ReactElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { defaultAcState } from '@/core';
import type { Device, Room } from '@/core';
import { t } from '@/i18n';
import { HomeScreen } from '@/screens/home/HomeScreen';
import { createServices, ServicesProvider } from '@/services';
import type { Services } from '@/services';
import { ThemeProvider } from '@/theme';
import { ToastProvider } from '@/ui';
import type { ToggleProps } from '@/ui';
import { createFakeDriver } from '@/device/testing/fakeDriver';
import { createMemoryStore } from '@/store/memoryStore';
import { createMemorySecretStore } from '@/store/secrets';
import { createMemoryPreferenceStore } from '@/store/preferences';

// Counts how often each card's power switch renders: a card that skips its render skips this too.
const mockRenders = new Map<string, number>();
jest.mock('@/ui/Toggle', () => {
  const Real = jest.requireActual<typeof import('@/ui/Toggle')>('@/ui/Toggle').Toggle;
  return {
    Toggle: (props: ToggleProps): ReactElement => {
      mockRenders.set(props.label, (mockRenders.get(props.label) ?? 0) + 1);
      return <Real {...props} />;
    },
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Stable, as expo-router's own `router` is.
const mockRouter = { push: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const room: Room = { id: 'liv', name: 'Living room', order: 0 };
const matter = { kind: 'matter', nodeId: 'n' } as const;
const ac = (id: string, order: number): Device => ({
  id,
  kind: 'ac',
  name: `Name ${id}`,
  roomId: room.id,
  order,
  links: [matter],
});
const powerLabel = (id: string): string => t('home.power', { name: `Name ${id}` });
const renders = (id: string): number => mockRenders.get(powerLabel(id)) ?? 0;

async function setup(): Promise<Services & { matterDriver: ReturnType<typeof createFakeDriver> }> {
  const matterDriver = createFakeDriver('matter');
  const s = createServices({
    store: createMemoryStore(),
    secrets: createMemorySecretStore(),
    prefs: createMemoryPreferenceStore(),
    drivers: [matterDriver],
  });
  await s.store.upsertRoom(room);
  await s.store.upsertDevice(ac('a1', 0));
  await s.store.upsertDevice(ac('a2', 1));
  await render(
    <ThemeProvider scheme="light">
      <ServicesProvider services={s}>
        <ToastProvider>
          <HomeScreen />
        </ToastProvider>
      </ServicesProvider>
    </ThemeProvider>,
  );
  await screen.findByLabelText(powerLabel('a2'));
  return { ...s, matterDriver };
}

beforeEach(() => mockRenders.clear());

describe('Home re-renders only the card that changed', () => {
  it('leaves a card alone when another device reports', async () => {
    const s = await setup();
    const before = renders('a2');
    const a1Before = renders('a1');
    await act(async () => {
      s.matterDriver.emit('a1', { kind: 'ac', state: { ...defaultAcState(), power: true } });
    });
    expect(screen.getByLabelText(powerLabel('a1')).props.accessibilityState.checked).toBe(true);
    expect(renders('a1')).toBeGreaterThan(a1Before);
    expect(renders('a2')).toBe(before);
  });

  it('leaves a card alone when another card is switched', async () => {
    const s = await setup();
    await act(async () => {
      s.matterDriver.emit('a1', { kind: 'ac', state: { ...defaultAcState(), power: false } });
      s.matterDriver.emit('a2', { kind: 'ac', state: { ...defaultAcState(), power: false } });
    });
    const before = renders('a2');
    await fireEvent.press(screen.getByLabelText(powerLabel('a1')));
    expect(screen.getByLabelText(powerLabel('a1')).props.accessibilityState.checked).toBe(true);
    expect(renders('a2')).toBe(before);
  });
});
