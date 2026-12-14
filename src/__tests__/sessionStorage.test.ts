import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { clearSession, loadSession, saveSession } from '../services/sessionStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    __store: store,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

const keystore = (SecureStore as unknown as { __store: Map<string, string> }).__store;

beforeEach(async () => {
  keystore.clear();
  await AsyncStorage.clear();
});

describe('session persistence', () => {
  it('stores the token in the keystore, never in AsyncStorage', async () => {
    await saveSession({ token: 'tok_123', profile: { id: 5, role: 'User' } });
    expect(Array.from(keystore.values()).join('|')).toContain('tok_123');
    const plain = await AsyncStorage.getAllKeys();
    for (const key of plain) expect(await AsyncStorage.getItem(key)).not.toContain('tok_123');
  });

  it('restores what was saved', async () => {
    await saveSession({ token: 'tok_123', profile: { id: 5, role: 'Admin' } });
    expect(await loadSession()).toEqual({ token: 'tok_123', profile: { id: 5, role: 'Admin' } });
  });

  it('returns null when nothing is stored', async () => {
    expect(await loadSession()).toBeNull();
  });

  it('migrates a pre-remediation plaintext session and deletes the plaintext copy', async () => {
    await AsyncStorage.setItem('user', JSON.stringify({ id: 9, name: 'Old Build', role: 'User', token: 'legacy_token' }));
    const session = await loadSession<{ id: number; name: string; role: string }>();
    expect(session?.token).toBe('legacy_token');
    expect(session?.profile).toEqual({ id: 9, name: 'Old Build', role: 'User' });
    expect(await AsyncStorage.getItem('user')).toBeNull();
    expect(Array.from(keystore.values()).join('|')).toContain('legacy_token');
  });

  it('discards a corrupt legacy value instead of crashing at startup', async () => {
    await AsyncStorage.setItem('user', '{not json');
    expect(await loadSession()).toBeNull();
    expect(await AsyncStorage.getItem('user')).toBeNull();
  });

  it('clears everything on sign-out', async () => {
    await saveSession({ token: 'tok_123', profile: { id: 5 } });
    await clearSession();
    expect(keystore.size).toBe(0);
    expect(await loadSession()).toBeNull();
  });
});
