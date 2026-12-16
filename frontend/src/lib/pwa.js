import { useEffect, useState, useCallback } from "react";
import { notifications } from "@/api/apiClient";

// Tailor and seller portals install as phone apps (Add to Home Screen) and receive push
// notifications through the free Web Push standard. iPhones need the app installed first (iOS 16.4+).

const isBrowser = typeof window !== "undefined";
export const isIOS = isBrowser && /iphone|ipad|ipod/i.test(navigator.userAgent);
export const isStandalone = () =>
  isBrowser && (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true);
const pushSupported = () => isBrowser && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

let installEvent = null;
if (isBrowser) {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e;
    window.dispatchEvent(new Event("kamistor-installable"));
  });
}

const registerWorker = () => navigator.serviceWorker.register("/sw.js");

const urlBase64ToUint8Array = (base64) => {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
};

async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

// Status: 'unsupported' | 'needs-install' (iPhone in Safari) | 'denied' | 'on' | 'off'
async function pushStatus() {
  if (isIOS && !isStandalone()) return "needs-install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return (await currentSubscription()) && Notification.permission === "granted" ? "on" : "off";
}

export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("denied");
  const reg = await registerWorker();
  await navigator.serviceWorker.ready;
  const { key } = await notifications.pushKey();
  if (!key) throw new Error("Notifications are not set up on the server yet");
  const sub = (await reg.pushManager.getSubscription())
    || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
  await notifications.subscribe(sub.toJSON());
}

// While a portal is open: use its app manifest, register the service worker,
// and re-save this device's push subscription (it can change over time)
export function usePortalApp(manifestHref) {
  const [installable, setInstallable] = useState(Boolean(installEvent));
  const [push, setPush] = useState("off");
  const [installed, setInstalled] = useState(isStandalone());

  useEffect(() => {
    const link = document.querySelector('link[rel="manifest"]');
    const previous = link?.getAttribute("href");
    if (link) link.setAttribute("href", manifestHref);
    const onInstallable = () => setInstallable(true);
    const onInstalled = () => { setInstalled(true); setInstallable(false); };
    window.addEventListener("kamistor-installable", onInstallable);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      if (link && previous) link.setAttribute("href", previous);
      window.removeEventListener("kamistor-installable", onInstallable);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [manifestHref]);

  const refreshPush = useCallback(async () => {
    try {
      setPush(await pushStatus());
    } catch {
      setPush("unsupported");
    }
  }, []);

  useEffect(() => {
    if (!isBrowser || !("serviceWorker" in navigator)) return;
    registerWorker()
      .then(async () => {
        const sub = await currentSubscription();
        if (sub && Notification.permission === "granted") await notifications.subscribe(sub.toJSON()).catch(() => {});
      })
      .catch(() => {})
      .finally(refreshPush);
  }, [refreshPush]);

  const install = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    installEvent = null;
    setInstallable(false);
    if (outcome === "accepted") setInstalled(true);
  };

  const turnOnPush = async () => {
    try {
      await enablePush();
    } finally {
      await refreshPush();
    }
  };

  return { installable, installed, install, push, turnOnPush, isIOS };
}
