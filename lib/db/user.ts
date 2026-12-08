/**
 * User store — V1: one local profile on this device.
 * No password, no server account yet. Login in V1 just saves a display name.
 *
 * ISOLATION RULE (V1): the profile — user name, assistant nickname,
 * memories — lives ONLY in this device's localStorage. It is never sent
 * to the server for storage, never shared, and never follows the user to
 * another device or browser. A fresh browser is a brand-new user: default
 * assistant name "Zaara", no saved user name. The chat API receives the
 * names only inside a single request (to build that reply's prompt) and
 * stores nothing.
 *
 * FUTURE RULE: when email login is added, bind the profile (name,
 * nickname, memories) to the logged-in EMAIL ACCOUNT so it follows that
 * user across devices — still strictly isolated per account, never
 * shared between accounts.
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

/** The name the user gave her in chat — she answers to it from then on. */
export function setAssistantName(name: string): UserProfile {
  return updateUserProfile({ assistantName: name.trim() });
}

export function setUserLocale(locale: Locale): UserProfile {
  return updateUserProfile({ locale });
}
