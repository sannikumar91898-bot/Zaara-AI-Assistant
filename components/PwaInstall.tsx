"use client";

import { useEffect, useState } from "react";
import {
  INSTALL_GUIDE_ANDROID,
  INSTALL_GUIDE_IOS,
  INSTALL_NOTE,
  NOTIFICATION_NOTE,
  SW_URL,
  installStateLabel,
  isStandaloneDisplay,
  notificationStateLabel,
  type InstallState,
  type NotificationState,
} from "@/lib/pwa";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Phase 8 — registers the service worker once (mounted in Settings
 *  and chat via layout), and renders the honest Install app section:
 *  real install prompt when the browser offers it, manual guide
 *  otherwise, notification permission door with no fake push. */
export function useServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // updateViaCache none + explicit update(): a new deploy's SW is
    // fetched fresh, never from HTTP cache (stale-bundle root cause
    // 2026-12-13 NASA routing). One guarded reload on controller
    // change so the page runs the new bundle, never a loop.
    const hadController = Boolean(navigator.serviceWorker.controller);
    const onController = () => {
      if (!hadController) return;
      try {
        if (sessionStorage.getItem("zaara.swReloaded")) return;
        sessionStorage.setItem("zaara.swReloaded", "1");
      } catch { return; }
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onController);
    navigator.serviceWorker
      .register(SW_URL, { updateViaCache: "none" })
      .then((reg) => reg.update())
      .catch(() => {});
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onController);
  }, []);
}

export function ServiceWorkerRegistrar() {
  useServiceWorker();
  return null;
}

export default function PwaInstall() {
  const [install, setInstall] = useState<InstallState>("manual");
  const [notif, setNotif] = useState<NotificationState>("unsupported");
  const [notice, setNotice] = useState("");
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register(SW_URL, { updateViaCache: "none" }).then((r) => r.update()).catch(() => {});
    const standalone = isStandaloneDisplay(
      (q) => window.matchMedia(q),
      (navigator as Navigator & { standalone?: boolean }).standalone,
    );
    if (standalone) setInstall("installed");
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
      if (!standalone) setInstall("prompt-ready");
    };
    const onInstalled = () => setInstall("installed");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("Notification" in window) setNotif(Notification.permission as NotificationState);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function doInstall() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    setNotice(choice.outcome === "accepted" ? "Zaara is being added to your home screen." : "Install cancelled — you can install any time from here.");
    if (choice.outcome === "accepted") setInstall("installed");
    setPromptEvent(null);
  }

  async function askNotifications() {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setNotif(result as NotificationState);
    setNotice(result === "granted" ? "Notifications allowed on this device." : "Notifications not allowed — you can change this in browser site settings.");
  }

  async function testNotification() {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification("Zaara", { body: "This is a local test notification from this device.", icon: "/icons/192" });
      setNotice("Test notification sent on this device.");
    } catch {
      setNotice("Test notification could not be shown in this browser.");
    }
  }

  return (
    <div>
      <p className="text-[15px] font-medium">Install Zaara on this phone</p>
      <p className="mt-1 text-sm leading-relaxed text-[#9a9a9a]">{INSTALL_NOTE}</p>
      <p className="mt-2 inline-block rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#9a9a9a]">{installStateLabel(install)}</p>
      {install === "prompt-ready" && (
        <div className="mt-3">
          <button type="button" onClick={doInstall} className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-5 text-sm font-medium text-white">
            Install Zaara
          </button>
        </div>
      )}
      <p className="mt-3 text-xs leading-relaxed text-[#8a8a8a]">{INSTALL_GUIDE_ANDROID}</p>
      <p className="mt-1 text-xs leading-relaxed text-[#8a8a8a]">{INSTALL_GUIDE_IOS}</p>

      <p className="mt-5 text-[15px] font-medium">Notifications</p>
      <p className="mt-1 text-sm leading-relaxed text-[#9a9a9a]">{NOTIFICATION_NOTE}</p>
      <p className="mt-2 inline-block rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#9a9a9a]">{notificationStateLabel(notif)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {notif === "default" && (
          <button type="button" onClick={askNotifications} className="flex min-h-[44px] items-center rounded-full border border-white/20 px-4 text-sm">
            Allow notifications
          </button>
        )}
        {notif === "granted" && (
          <button type="button" onClick={testNotification} className="flex min-h-[44px] items-center rounded-full border border-white/20 px-4 text-sm">
            Send test notification
          </button>
        )}
      </div>
      {notice && <p className="mt-3 text-sm text-green-400">{notice}</p>}
    </div>
  );
}
