import { supabase, VAPID_PUBLIC_KEY, cloudConfigured } from "./cloud";

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function pushAvailable(): boolean {
  return cloudConfigured && pushSupported() && Boolean(VAPID_PUBLIC_KEY);
}

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  if (!registrationPromise) {
    registrationPromise = (async () => {
      try {
        const swUrl = new URL("sw.js", document.baseURI).href;
        return await navigator.serviceWorker.register(swUrl);
      } catch {
        return null;
      }
    })();
  }
  return registrationPromise;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  return output;
}

function toBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export async function hasLocalPushSubscription(): Promise<boolean> {
  if (!pushSupported()) return false;
  try {
    const reg = await registerServiceWorker();
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function enablePush(userId: string): Promise<{ ok: boolean; message: string }> {
  if (!cloudConfigured || !supabase) return { ok: false, message: "Cloud is not configured." };
  if (!pushSupported()) {
    return { ok: false, message: "This browser does not support notifications. On iPhone, add PullOut to your Home Screen first." };
  }
  if (!VAPID_PUBLIC_KEY) return { ok: false, message: "Push is not configured (VITE_VAPID_PUBLIC_KEY missing)." };
  if (!window.isSecureContext) return { ok: false, message: "Notifications need the HTTPS site (or localhost)." };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { ok: false, message: "Notifications are blocked. Allow them in your browser settings and try again." };
  }

  const reg = await registerServiceWorker();
  if (!reg) return { ok: false, message: "Could not register the notification worker." };

  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  const payload = sub.toJSON();
  const p256dh = payload.keys?.p256dh ?? toBase64(sub.getKey("p256dh"));
  const auth = payload.keys?.auth ?? toBase64(sub.getKey("auth"));

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: sub.endpoint,
      p256dh,
      auth,
      user_agent: navigator.userAgent.slice(0, 250),
    },
    { onConflict: "user_id,endpoint" },
  );
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "Phone notifications are on." };
}

export async function disablePush(): Promise<{ ok: boolean; message: string }> {
  if (!pushSupported()) return { ok: true, message: "Notifications are off." };
  try {
    const reg = await registerServiceWorker();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      if (supabase) {
        await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
      }
    }
    return { ok: true, message: "Phone notifications are off." };
  } catch {
    return { ok: false, message: "Could not turn off notifications." };
  }
}
