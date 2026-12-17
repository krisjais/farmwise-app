import { create } from "zustand";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { FieldDashboardSnapshot, LocaleCode, SessionUser } from "@/types/api";

export const SECURE_TOKEN_KEY = "fw_session_token";
const LOCALE_KEY = "fw_locale";
const ONBOARDING_KEY = "fw_onboarding_done";
const ACTIVE_FIELD_PREFIX = "fw_active_field:";
const CACHE_PREFIX = "fw_dash_cache:";

interface AppState {
  hydrated: boolean;
  onboardingDone: boolean;
  locale: LocaleCode;
  user: SessionUser | null;
  sessionToken: string | null;
  activeFieldId: string | null;
  cachedSnapshot: { fieldId: string; cachedAt: string; data: FieldDashboardSnapshot } | null;

  hydrate: () => Promise<void>;
  setLocale: (loc: LocaleCode) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  setAuthSession: (user: SessionUser, token?: string | null) => Promise<void>;
  setActiveFieldId: (fieldId: string | null) => Promise<void>;
  saveCachedSnapshot: (fieldId: string, data: FieldDashboardSnapshot) => Promise<void>;
  loadCachedSnapshot: (fieldId: string) => Promise<void>;
  clearSession: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  onboardingDone: false,
  locale: "en-IN",
  user: null,
  sessionToken: null,
  activeFieldId: null,
  cachedSnapshot: null,

  hydrate: async () => {
    try {
      const [token, loc, onboarded] = await Promise.all([
        Platform.OS === "web" ? Promise.resolve(null) : SecureStore.getItemAsync(SECURE_TOKEN_KEY),
        AsyncStorage.getItem(LOCALE_KEY),
        AsyncStorage.getItem(ONBOARDING_KEY),
      ]);
      set({
        sessionToken: token ?? null,
        locale: (loc as LocaleCode) || "en-IN",
        onboardingDone: onboarded === "true",
        hydrated: true,
      });
    } catch {
      set({ hydrated: true });
    }
  },

  setLocale: async (loc) => {
    set({ locale: loc });
    await AsyncStorage.setItem(LOCALE_KEY, loc).catch(() => {});
  },

  completeOnboarding: async () => {
    set({ onboardingDone: true });
    await AsyncStorage.setItem(ONBOARDING_KEY, "true").catch(() => {});
  },

  setAuthSession: async (user, token) => {
    const nextToken = Platform.OS === "web" ? null : token ?? get().sessionToken;
    if (nextToken) {
      await SecureStore.setItemAsync(SECURE_TOKEN_KEY, nextToken).catch(() => {});
    }
    const savedField = await AsyncStorage.getItem(`${ACTIVE_FIELD_PREFIX}${user.id}`).catch(() => null);
    set({
      user,
      sessionToken: nextToken ?? null,
      locale: user.locale ?? get().locale,
      activeFieldId: savedField ?? (user.id === get().user?.id ? get().activeFieldId : null),
    });
  },

  setActiveFieldId: async (fieldId) => {
    const userId = get().user?.id;
    set({ activeFieldId: fieldId });
    if (userId) {
      if (fieldId) {
        await AsyncStorage.setItem(`${ACTIVE_FIELD_PREFIX}${userId}`, fieldId).catch(() => {});
      } else {
        await AsyncStorage.removeItem(`${ACTIVE_FIELD_PREFIX}${userId}`).catch(() => {});
      }
    }
  },

  saveCachedSnapshot: async (fieldId, data) => {
    const userId = get().user?.id;
    if (!userId) return;
    const payload = { fieldId, cachedAt: new Date().toISOString(), data };
    set({ cachedSnapshot: payload });
    await AsyncStorage.setItem(`${CACHE_PREFIX}${userId}:${fieldId}`, JSON.stringify(payload)).catch(() => {});
  },

  loadCachedSnapshot: async (fieldId) => {
    const userId = get().user?.id;
    if (!userId) return;
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${userId}:${fieldId}`).catch(() => null);
    if (!raw) {
      set({ cachedSnapshot: null });
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      set({ cachedSnapshot: parsed });
    } catch {
      set({ cachedSnapshot: null });
    }
  },

  clearSession: async () => {
    const userId = get().user?.id;
    if (Platform.OS !== "web") await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY).catch(() => {});
    if (get().sessionToken) {
      const { stopBackgroundSharing } = await import("@/services/backgroundTracking");
      await stopBackgroundSharing().catch(() => {});
    }
    if (userId) {
      const allKeys = await AsyncStorage.getAllKeys().catch(() => [] as string[]);
      const toClear = allKeys.filter(
        (k) => k.startsWith(`${CACHE_PREFIX}${userId}:`) || k === `${ACTIVE_FIELD_PREFIX}${userId}`
      );
      if (toClear.length > 0) {
        await AsyncStorage.multiRemove(toClear).catch(() => {});
      }
    }
    set({ user: null, sessionToken: null, activeFieldId: null, cachedSnapshot: null });
  },
}));
