import { create } from 'zustand';
import { Platform } from 'react-native';
import type { User } from '../types';

const TOKEN_KEY = 'yimola_auth_token';

// Storage abstraction: SecureStore on native, localStorage on web
const storage = {
  get: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    const SecureStore = await import('expo-secure-store');
    return SecureStore.getItemAsync(key);
  },
  set: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(key, value);
  },
  remove: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
      return;
    }
    const SecureStore = await import('expo-secure-store');
    await SecureStore.deleteItemAsync(key);
  },
};

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  setAuth: (user: User, token: string) => Promise<void>;
  clearAuth: () => Promise<void>;
  loadStoredAuth: () => Promise<void>;
  setUser: (user: User) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,

  setAuth: async (user: User, token: string) => {
    try {
      await storage.set(TOKEN_KEY, token);
    } catch {
      // Storage may not be available
    }
    set({
      user,
      token,
      isAuthenticated: true,
    });
  },

  clearAuth: async () => {
    try {
      await storage.remove(TOKEN_KEY);
    } catch {
      // ignore
    }
    set({
      user: null,
      token: null,
      isAuthenticated: false,
    });
  },

  loadStoredAuth: async () => {
    try {
      const token = await storage.get(TOKEN_KEY);
      if (token) {
        set({ token, isLoading: false });
        return;
      }
    } catch {
      // ignore
    }
    set({ isLoading: false });
  },

  setUser: (user: User) => set({ user }),
  setLoading: (isLoading: boolean) => set({ isLoading }),
}));
