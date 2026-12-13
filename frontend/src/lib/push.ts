import http from './http';

/**
 * Web Push for staff devices: once enabled, the server notifies this device
 * instantly about new orders and messages, even when the app is closed.
 * iPhone/iPad: only works when the app is installed on the home screen
 * (Safari → Share → Add to Home Screen), iOS 16.4+.
 */

export type PushStatus =
  | 'unsupported'      // browser has no Web Push
  | 'ios-install'      // iPhone/iPad in Safari: must be installed on the home screen first
  | 'denied'           // user blocked notifications for this site
  | 'off'              // supported, not enabled yet
  | 'on';              // subscribed and registered on the server

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function supported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
}

function keyToBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ?? navigator.serviceWorker.ready;
}

export async function getPushStatus(): Promise<PushStatus> {
  if (isIOS() && !isStandalone()) return 'ios-install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  try {
    const sub = await (await registration()).pushManager.getSubscription();
    return sub ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

async function register(sub: PushSubscription) {
  await http.post('/admin/push/subscribe', sub.toJSON());
}

/** Asks permission (must be called from a click) and subscribes this device. */
export async function enablePush(): Promise<PushStatus> {
  if (!supported()) return getPushStatus();
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return getPushStatus();
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { data } = await http.get<{ public_key: string }>('/admin/push/key');
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(data.public_key) });
  }
  await register(sub);
  return 'on';
}

/**
 * On each admin load: if this device already allowed notifications, make
 * sure the server has its subscription for the current account.
 */
export async function syncPush(): Promise<void> {
  if (!supported() || Notification.permission !== 'granted') return;
  try {
    const reg = await registration();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { data } = await http.get<{ public_key: string }>('/admin/push/key');
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(data.public_key) });
    }
    await register(sub);
  } catch { /* offline or not available: retried on next load */ }
}

/** Stops notifications on this device (also called on logout). */
export async function disablePush(): Promise<void> {
  if (!supported()) return;
  try {
    const sub = await (await registration()).pushManager.getSubscription();
    if (!sub) return;
    try { await http.post('/admin/push/unsubscribe', { endpoint: sub.endpoint }); } catch { /* offline */ }
    await sub.unsubscribe();
  } catch { /* ignore */ }
}

export async function testPush(): Promise<string> {
  const { data } = await http.post<{ message: string }>('/admin/push/test');
  return data.message;
}
