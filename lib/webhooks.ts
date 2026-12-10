/**
 * Custom webhooks — the user's own webhook list, stored only on their
 * device (localStorage). A webhook is just a name + a public URL;
 * "Test" fires one test event through /api/webhooks/test and reports
 * the target's real HTTP status. No URL ever leaves the device except
 * in the test call the user asked for.
 */

/** localStorage key for the custom webhook list. */
export const WEBHOOK_STORAGE_KEY = "zaara.webhooks.v1";

export interface CustomWebhook {
  id: string;
  name: string;
  url: string;
}

export function loadWebhooks(): CustomWebhook[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WEBHOOK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<CustomWebhook>[];
    return parsed.filter((w) => w?.name && w?.url) as CustomWebhook[];
  } catch {
    return [];
  }
}

export function saveWebhooks(list: CustomWebhook[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WEBHOOK_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked — the list simply does not stick.
  }
}
