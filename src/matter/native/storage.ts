import { WebStorageDriver } from '@matter/general';
import type { DataNamespace, WebStorageProvider } from '@matter/general';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import {
  bytesToHex,
  bytesToUtf8,
  concatBytes,
  hexToBytes,
  utf8ToBytes,
} from '@noble/ciphers/utils.js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';
import { createSecureSecretStore } from '../../store/secrets';

/** Everything matter.js stores (the fabric, its keys, what it learnt about the AC) starts with this. */
const PREFIX = 'matter:';
/** Marks an encrypted value; anything else is plaintext from before encryption at rest. */
const ENC = 'enc1:';
const DATA_KEY_REF = 'matter:data-key';
const KEY_BYTES = 32;
const NONCE_BYTES = 24;

let dataKey: Promise<Uint8Array> | undefined;
let warned = false;

function warnOnce(message: string): void {
  if (warned) return;
  warned = true;
  console.warn(`one-remote: ${message}; treating Matter as not commissioned`);
}

/**
 * The 256-bit key every Matter value is encrypted with. It lives in SecureStore (Keychain /
 * Keystore); a missing or corrupt key is replaced, which leaves old ciphertext unreadable.
 */
function loadDataKey(): Promise<Uint8Array> {
  dataKey ??= (async () => {
    const secrets = createSecureSecretStore();
    const stored = await secrets.get(DATA_KEY_REF);
    if (stored !== null) {
      if (/^[0-9a-f]{64}$/.test(stored)) return hexToBytes(stored);
      warnOnce('the Matter storage key is corrupt');
    }
    const key = getRandomBytes(KEY_BYTES);
    await secrets.set(DATA_KEY_REF, bytesToHex(key));
    return key;
  })().catch((e: unknown) => {
    dataKey = undefined; // SecureStore may be locked for now; try again next time.
    throw e;
  });
  return dataKey;
}

/** The storage key is the associated data, so a value cannot be moved to another key. */
function encrypt(key: Uint8Array, storageKey: string, value: string): string {
  const nonce = getRandomBytes(NONCE_BYTES);
  const sealed = xchacha20poly1305(key, nonce, utf8ToBytes(storageKey)).encrypt(utf8ToBytes(value));
  return ENC + bytesToHex(concatBytes(nonce, sealed));
}

/** The plaintext, or null if the value was tampered with or sealed with another key. */
function decrypt(key: Uint8Array, storageKey: string, stored: string): string | null {
  try {
    const bytes = hexToBytes(stored.slice(ENC.length));
    const nonce = bytes.subarray(0, NONCE_BYTES);
    const aead = xchacha20poly1305(key, nonce, utf8ToBytes(storageKey));
    return bytesToUtf8(aead.decrypt(bytes.subarray(NONCE_BYTES)));
  } catch {
    return null;
  }
}

/**
 * A `WebStorageProvider` over the app's AsyncStorage (v2). Keys are namespaced so they cannot
 * collide with the home store; `clear` only clears Matter's own keys. Values (the fabric's
 * operational keys and credentials among them) are encrypted at rest with XChaCha20-Poly1305.
 * On first use, plaintext values from older versions are encrypted in place and values that no
 * longer decrypt (lost or corrupt data key) are removed.
 */
export function createMatterStorageProvider(namespace: string): WebStorageProvider {
  const prefix = `${PREFIX}${namespace}#`;
  const own = (key: string): string => `${prefix}${key}`;
  const ownKeys = async (): Promise<string[]> =>
    (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(prefix));

  const migrate = async (key: Uint8Array): Promise<Uint8Array> => {
    const pairs = await AsyncStorage.multiGet(await ownKeys());
    const reseal: [string, string][] = [];
    const unreadable: string[] = [];
    for (const [k, v] of pairs) {
      if (v === null) continue;
      if (!v.startsWith(ENC)) reseal.push([k, encrypt(key, k, v)]);
      else if (decrypt(key, k, v) === null) unreadable.push(k);
    }
    if (reseal.length) await AsyncStorage.multiSet(reseal);
    if (unreadable.length) {
      warnOnce('stored Matter data could not be decrypted');
      await AsyncStorage.multiRemove(unreadable);
    }
    return key;
  };

  let ready: Promise<Uint8Array> | undefined;
  const keyReady = (): Promise<Uint8Array> => {
    ready ??= loadDataKey()
      .then(migrate)
      .catch((e: unknown) => {
        ready = undefined;
        throw e;
      });
    return ready;
  };

  const open = (key: Uint8Array, storageKey: string, stored: string | null): string | null => {
    if (stored === null) return null;
    // Old plaintext was sealed by `migrate`, so plaintext now was put there behind our back.
    const value = stored.startsWith(ENC) ? decrypt(key, storageKey, stored) : null;
    if (value === null) warnOnce('a stored Matter value failed its integrity check');
    return value;
  };

  return {
    async getItem(key) {
      const k = await keyReady();
      return open(k, own(key), await AsyncStorage.getItem(own(key)));
    },
    async setItem(key, value) {
      const k = await keyReady();
      await AsyncStorage.setItem(own(key), encrypt(k, own(key), value));
    },
    async removeItem(key) {
      await keyReady();
      await AsyncStorage.removeItem(own(key));
    },
    async getAllKeys() {
      await keyReady();
      return (await ownKeys()).map((k) => k.slice(prefix.length));
    },
    async getMany(keys) {
      const k = await keyReady();
      const pairs = await AsyncStorage.multiGet(keys.map(own));
      const out: Record<string, string | null> = {};
      keys.forEach((key, i) => {
        out[key] = open(k, own(key), pairs[i]?.[1] ?? null);
      });
      return out;
    },
    async setMany(entries) {
      const k = await keyReady();
      await AsyncStorage.multiSet(
        Object.entries(entries).map(([key, v]) => [own(key), encrypt(k, own(key), v)]),
      );
    },
    async removeMany(keys) {
      await keyReady();
      await AsyncStorage.multiRemove(keys.map(own));
    },
    async clear() {
      await keyReady();
      await AsyncStorage.multiRemove(await ownKeys());
    },
  };
}

/** The storage driver matter.js is told to use. */
export class MatterStorageDriver extends WebStorageDriver {
  static readonly id = 'one-remote-async-storage';

  static create(namespace: DataNamespace): MatterStorageDriver {
    const driver = new MatterStorageDriver(namespace.namespace);
    driver.initialize();
    return driver;
  }

  constructor(namespace: string) {
    super(createMatterStorageProvider(namespace));
  }
}
