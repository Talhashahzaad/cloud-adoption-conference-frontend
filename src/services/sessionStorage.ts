import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Persistence for the signed-in session.
 *
 * Native: the Sanctum token and the profile snapshot live in the platform keystore
 * (iOS Keychain / Android Keystore) through expo-secure-store.
 * Web has no keystore; it is a development target only and falls back to AsyncStorage.
 */

const TOKEN_KEY = 'cas.session.token';
const PROFILE_KEY = 'cas.session.profile';
/** Pre-remediation builds kept the whole user, token included, in plain AsyncStorage under this key. */
const LEGACY_KEY = 'user';
const PUSH_KEY = 'fcm_device_token';

const useKeystore = Platform.OS === 'ios' || Platform.OS === 'android';

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  // Readable after the first unlock so a restored session survives app relaunch from the background,
  // and never included in device-to-device migration or iCloud keychain sync.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function read(key: string): Promise<string | null> {
  return useKeystore ? SecureStore.getItemAsync(key, SECURE_OPTIONS) : AsyncStorage.getItem(key);
}

async function write(key: string, value: string): Promise<void> {
  if (useKeystore) await SecureStore.setItemAsync(key, value, SECURE_OPTIONS);
  else await AsyncStorage.setItem(key, value);
}

async function remove(key: string): Promise<void> {
  if (useKeystore) await SecureStore.deleteItemAsync(key, SECURE_OPTIONS);
  else await AsyncStorage.removeItem(key);
}

export type StoredSession<Profile> = { token: string; profile: Profile | null };

/** Moves a pre-remediation plaintext session into the keystore, then deletes the plaintext copy. */
async function migrateLegacySession<Profile>(): Promise<StoredSession<Profile> | null> {
  const legacy = await AsyncStorage.getItem(LEGACY_KEY);
  if (!legacy) return null;
  try {
    const parsed: unknown = JSON.parse(legacy);
    if (parsed && typeof parsed === 'object') {
      const { token, ...profile } = parsed as Record<string, unknown>;
      if (typeof token === 'string' && token) {
        const session = { token, profile: profile as Profile };
        await saveSession(session);
        return session;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    await AsyncStorage.removeItem(LEGACY_KEY);
  }
}

export async function loadSession<Profile>(): Promise<StoredSession<Profile> | null> {
  const token = await read(TOKEN_KEY);
  if (!token) return useKeystore ? migrateLegacySession<Profile>() : null;

  let profile: Profile | null = null;
  try {
    const raw = await read(PROFILE_KEY);
    profile = raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    profile = null;
  }
  return { token, profile };
}

// Serialize keychain changes so a slow write cannot outlive logout or replace a newer account.
let pending = Promise.resolve();
function persist(action: () => Promise<void>): Promise<void> {
  const operation = pending.then(action);
  pending = operation.catch(() => undefined);
  return operation;
}

export async function saveSession<Profile>(session: StoredSession<Profile>): Promise<void> {
  return persist(async () => {
    await remove(TOKEN_KEY);
    await remove(PROFILE_KEY);
    await write(TOKEN_KEY, session.token);
    await write(PROFILE_KEY, JSON.stringify(session.profile ?? null));
  });
}

export async function saveProfile<Profile>(profile: Profile): Promise<void> {
  return persist(() => write(PROFILE_KEY, JSON.stringify(profile)));
}

/** Removes every trace of the session. Each removal is attempted even if another fails. */
export async function clearSession(): Promise<void> {
  return persist(async () => {
    await Promise.allSettled([remove(TOKEN_KEY), remove(PROFILE_KEY), AsyncStorage.removeItem(LEGACY_KEY)]);
  });
}

/* ---- Push registration bookkeeping (not secret: remembers which account this device token belongs to) ---- */

export type PushRegistration = { userId: number; deviceToken: string };

export async function loadPushRegistration(): Promise<PushRegistration | null> {
  try {
    const raw = await AsyncStorage.getItem(PUSH_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const { userId, deviceToken } = parsed as Record<string, unknown>;
      if (typeof userId === 'number' && typeof deviceToken === 'string') return { userId, deviceToken };
    }
    return null;
  } catch {
    // Older builds stored the bare token string; treat it as unknown ownership and re-register.
    return null;
  }
}

export async function savePushRegistration(registration: PushRegistration): Promise<void> {
  await AsyncStorage.setItem(PUSH_KEY, JSON.stringify(registration));
}

export async function clearPushRegistration(): Promise<void> {
  await AsyncStorage.removeItem(PUSH_KEY);
}
