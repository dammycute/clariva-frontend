import { portal } from '@/lib/api';

/** Phone and computer alerts (web push). Each person turns them on per device. */
// Sign-out (lib/api.ts) reads this same key, so it can name the device before the sign-in is cleared.
const ENDPOINT_KEY = 'push-endpoint';

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** The browser wants the public key as bytes. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration('/')) ?? navigator.serviceWorker.register('/sw.js');
}

/** 'on' this device is subscribed, 'off' it can be, 'blocked' the person said no in the browser, 'unavailable' not possible here. */
export async function pushState(): Promise<'on' | 'off' | 'blocked' | 'unavailable'> {
  if (!pushSupported()) return 'unavailable';
  if (Notification.permission === 'denied') return 'blocked';
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (sub && Notification.permission === 'granted') return 'on';
    const { enabled } = await portal.pushKey();
    return enabled ? 'off' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function turnOnPush(): Promise<'on' | 'blocked' | 'unavailable'> {
  if (!pushSupported()) return 'unavailable';
  const { enabled, key } = await portal.pushKey();
  if (!enabled) return 'unavailable';
  if ((await Notification.requestPermission()) !== 'granted') return Notification.permission === 'denied' ? 'blocked' : 'unavailable';
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  const json = sub.toJSON();
  await portal.pushSubscribe({ endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' });
  try { localStorage.setItem(ENDPOINT_KEY, sub.endpoint); } catch { /* optional */ }
  return 'on';
}

export async function turnOffPush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await portal.pushUnsubscribe(sub.endpoint).catch(() => undefined);
    await sub.unsubscribe();
  }
  try { localStorage.removeItem(ENDPOINT_KEY); } catch { /* optional */ }
}
