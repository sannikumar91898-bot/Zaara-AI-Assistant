/**
 * User store — V1: one local profile on this device.
 * No password, no server account yet. Login in V1 just saves a display name.
 */
import { STORAGE_KEYS } from "@/lib/config";
import { loadProfile, saveProfile } from "@/lib/memory";
import type { Locale, UserProfile } from "@/lib/types";

const USER_ID_KEY = "zaara.userId.v1";

export function getLocalUserId(): string {
  if (typeof window === "undefined") return "local";
  let id = window.localStorage.getItem(USER_ID_KEY);
  if (!id) {
    id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      window.localStorage.setItem(USER_ID_KEY, id);
    } catch {
      // Ignore.
    }
  }
  return id;
}

export function getUserProfile(): UserProfile {
  return loadProfile();
}

export function updateUserProfile(patch: Partial<UserProfile>): UserProfile {
  const next = { ...loadProfile(), ...patch };
  saveProfile(next);
  return next;
}

export function setUserName(name: string): UserProfile {
  return updateUserProfile({ name: name.trim() });
}

export function setUserLocale(locale: Locale): UserProfile {
  return updateUserProfile({ locale });
}
