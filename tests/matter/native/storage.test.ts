import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  getRandomBytes: (n: number) => new Uint8Array(require('crypto').randomBytes(n)),
}));
jest.mock('expo-secure-store', () => {
  const m = new Map<string, string>();
  return {
    __store: m,
    getItemAsync: jest.fn(async (k: string) => m.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => {
      m.set(k, v);
    }),
    deleteItemAsync: jest.fn(async (k: string) => {
      m.delete(k);
    }),
  };
});

const secure = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const NS = 'node';
const RAW = `matter:${NS}#`;
const SECRET = '{"operationalKey":"0123456789abcdef-private"}';

async function load(): Promise<typeof import('@/matter/native/storage')> {
  let mod!: typeof import('@/matter/native/storage');
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@/matter/native/storage');
  });
  return mod;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  secure.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Matter storage encryption at rest', () => {
  it('round-trips values through every read and write path', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('fabric.key', SECRET);
    await p.setMany({ 'fabric.cert': 'cert-1', 'fabric.ipk': 'ipk-1' });
    expect(await p.getItem('fabric.key')).toBe(SECRET);
    expect(await p.getMany(['fabric.cert', 'fabric.ipk', 'nope'])).toEqual({
      'fabric.cert': 'cert-1',
      'fabric.ipk': 'ipk-1',
      nope: null,
    });
    expect((await p.getAllKeys()).sort()).toEqual(['fabric.cert', 'fabric.ipk', 'fabric.key']);

    // A fresh start (new module, same SecureStore key) still reads the values.
    const again = (await load()).createMatterStorageProvider(NS);
    expect(await again.getItem('fabric.key')).toBe(SECRET);
  });

  it('never writes the plaintext to AsyncStorage, and each write uses a fresh nonce', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('fabric.key', SECRET);
    const first = await AsyncStorage.getItem(`${RAW}fabric.key`);
    expect(first).not.toBeNull();
    expect(first).not.toContain('private');
    expect(first).not.toBe(SECRET);
    await p.setItem('fabric.key', SECRET);
    expect(await AsyncStorage.getItem(`${RAW}fabric.key`)).not.toBe(first);
    // The data key lives in SecureStore, not AsyncStorage.
    expect(secure.size).toBe(1);
    const all = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
    const [dataKey] = [...secure.values()];
    expect(all.some(([, v]) => v?.includes(dataKey!))).toBe(false);
  });

  it('migrates plaintext values written by older versions without losing the fabric', async () => {
    await AsyncStorage.multiSet([
      [`${RAW}fabric.key`, SECRET],
      [`${RAW}fabric.cert`, 'cert-1'],
      ['home:devices', 'not matter'],
    ]);
    const p = (await load()).createMatterStorageProvider(NS);
    expect(await p.getItem('fabric.key')).toBe(SECRET);
    expect(await p.getMany(['fabric.cert'])).toEqual({ 'fabric.cert': 'cert-1' });

    // Every old value is now encrypted at rest; other keys are untouched.
    expect(await AsyncStorage.getItem(`${RAW}fabric.key`)).not.toContain('private');
    expect(await AsyncStorage.getItem(`${RAW}fabric.cert`)).not.toBe('cert-1');
    expect(await AsyncStorage.getItem('home:devices')).toBe('not matter');
    expect(await p.getItem('fabric.cert')).toBe('cert-1');
  });

  it('rejects a tampered value instead of returning it', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('fabric.key', SECRET);
    const stored = (await AsyncStorage.getItem(`${RAW}fabric.key`))!;
    const last = stored.at(-1) === '0' ? '1' : '0';
    await AsyncStorage.setItem(`${RAW}fabric.key`, stored.slice(0, -1) + last);
    expect(await p.getItem('fabric.key')).toBeNull();
    expect(await p.getMany(['fabric.key'])).toEqual({ 'fabric.key': null });
  });

  it('rejects plaintext injected after the migration', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('a', 'value-a');
    await AsyncStorage.setItem(`${RAW}a`, 'forged');
    expect(await p.getItem('a')).toBeNull();
  });

  it('rejects a value moved to another key', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('a', 'value-a');
    await AsyncStorage.setItem(`${RAW}b`, (await AsyncStorage.getItem(`${RAW}a`))!);
    expect(await p.getItem('b')).toBeNull();
  });

  it('treats a lost data key as not commissioned, without crashing, and logs once', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('fabric.key', SECRET);
    await p.setItem('fabric.cert', 'cert-1');
    secure.clear();

    const after = (await load()).createMatterStorageProvider(NS);
    expect(await after.getItem('fabric.key')).toBeNull();
    expect(await after.getItem('fabric.cert')).toBeNull();
    expect(await after.getAllKeys()).toEqual([]);
    expect(console.warn).toHaveBeenCalledTimes(1);
    // It keeps working with a new key.
    await after.setItem('fabric.key', 'new');
    expect(await after.getItem('fabric.key')).toBe('new');
  });

  it('treats a corrupt data key as not commissioned, without crashing', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('fabric.key', SECRET);
    for (const k of secure.keys()) secure.set(k, 'garbage');

    const after = (await load()).createMatterStorageProvider(NS);
    expect(await after.getItem('fabric.key')).toBeNull();
    expect(console.warn).toHaveBeenCalledTimes(1);
    await after.setItem('fabric.key', 'new');
    expect(await after.getItem('fabric.key')).toBe('new');
  });

  it('keeps the fabric when SecureStore is unavailable for now, and tries again', async () => {
    const p = (await load()).createMatterStorageProvider(NS);
    await p.setItem('fabric.key', SECRET);
    const sealed = await AsyncStorage.getItem(`${RAW}fabric.key`);

    const after = (await load()).createMatterStorageProvider(NS);
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('Keychain locked'));
    await expect(after.getItem('fabric.key')).rejects.toThrow('Keychain locked');
    // Nothing was wiped or re-keyed.
    expect(await AsyncStorage.getItem(`${RAW}fabric.key`)).toBe(sealed);
    expect(console.warn).not.toHaveBeenCalled();
    expect(await after.getItem('fabric.key')).toBe(SECRET);
  });

  it('clear only removes this namespace', async () => {
    const mod = await load();
    const a = mod.createMatterStorageProvider('a');
    const b = mod.createMatterStorageProvider('b');
    await a.setItem('k', '1');
    await b.setItem('k', '2');
    await a.clear();
    expect(await a.getAllKeys()).toEqual([]);
    expect(await b.getItem('k')).toBe('2');
  });
});
