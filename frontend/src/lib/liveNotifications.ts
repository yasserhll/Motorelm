import { useEffect, useState } from 'react';
import http, { isNetworkError } from './http';
import { refreshSnapshot } from './offline/engine';
import { syncPush } from './push';

/**
 * Live admin notifications: polls GET /api/admin/notifications every few
 * seconds (more slowly when the tab is hidden). New orders / messages raise a
 * toast, a short sound and, when allowed, a system notification. They also
 * refresh the offline snapshot, which makes every open admin list refetch.
 */

export interface NewOrder { id: number; reference: string; customer_name: string; customer_city: string | null; total: string | number; created_at: string }
export interface NewMessage { id: number; name: string; subject: string; created_at: string }

export interface LiveToast {
  key: string;
  kind: 'order' | 'message';
  title: string;
  body: string;
  url: string;
}

interface Summary {
  latest_order_id: number;
  latest_message_id: number;
  orders_pending: number;
  unread_messages: number;
  new_orders: NewOrder[];
  new_messages: NewMessage[];
}

export interface LiveCounts { ordersPending: number; unreadMessages: number }

const VISIBLE_MS = 5_000;
const HIDDEN_MS = 20_000;
const SOUND_KEY = 'admin_live_sound';

let counts: LiveCounts = { ordersPending: 0, unreadMessages: 0 };
let toasts: LiveToast[] = [];
const listeners = new Set<() => void>();
let lastOrder: number | null = null;
let lastMessage: number | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let running = false;
let inFlight = false;

function emit() { listeners.forEach(l => l()); }

const mad = (v: string | number) =>
  new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(Number(v));

export function soundEnabled(): boolean {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
}
export function setSoundEnabled(on: boolean) {
  try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  emit();
}

let audioCtx: AudioContext | null = null;
/** Two short beeps generated with Web Audio (no audio file to load). */
function playChime() {
  if (!soundEnabled()) return;
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    if (ctx.state === 'suspended') void ctx.resume();
    [0, 0.18].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i === 0 ? 880 : 1320;
      const t = ctx.currentTime + delay;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  } catch { /* audio not available */ }
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

export async function requestNotificationPermission() {
  if (typeof Notification === 'undefined') return;
  try { await Notification.requestPermission(); } catch { /* ignore */ }
  emit();
}

async function systemNotify(t: LiveToast) {
  if (notificationPermission() !== 'granted' || document.visibilityState === 'visible') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (await reg?.pushManager?.getSubscription()) return; // Web Push already notified this device
  } catch { /* ignore */ }
  const options: NotificationOptions = { body: t.body, icon: '/icons/icon-192.png', badge: '/icons/favicon-32.png', tag: t.key, data: { url: t.url } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(t.title, options); return; }
    const n = new Notification(t.title, options);
    n.onclick = () => { window.focus(); window.location.assign(t.url); };
  } catch { /* ignore */ }
}

function pushToast(t: LiveToast) {
  toasts = [...toasts.filter(x => x.key !== t.key), t].slice(-5);
  emit();
  void systemNotify(t);
}

export function dismissToast(key: string) {
  toasts = toasts.filter(t => t.key !== key);
  emit();
}

async function poll() {
  if (inFlight) return;
  inFlight = true;
  try {
    const params: Record<string, number> = {};
    if (lastOrder !== null) params.after_order = lastOrder;
    if (lastMessage !== null) params.after_message = lastMessage;
    const { data } = await http.get<Summary>('/admin/notifications', { params, timeout: 8_000 });

    const first = lastOrder === null;
    if (!first) {
      data.new_orders.forEach(o => pushToast({
        key: `order-${o.id}`,
        kind: 'order',
        title: 'Nouvelle commande',
        body: `${o.reference} · ${o.customer_name}${o.customer_city ? ` (${o.customer_city})` : ''} · ${mad(o.total)}`,
        url: `/admin/orders?id=${o.id}`,
      }));
      data.new_messages.forEach(m => pushToast({
        key: `message-${m.id}`,
        kind: 'message',
        title: 'Nouveau message',
        body: `${m.name} · ${m.subject}`,
        url: `/admin/messages?id=${m.id}`,
      }));
      if (data.new_orders.length || data.new_messages.length) {
        playChime();
        void refreshSnapshot(); // open lists refetch via onDataChanged
      }
    }
    lastOrder = data.latest_order_id;
    lastMessage = data.latest_message_id;
    if (counts.ordersPending !== data.orders_pending || counts.unreadMessages !== data.unread_messages) {
      counts = { ordersPending: data.orders_pending, unreadMessages: data.unread_messages };
      emit();
    }
  } catch (e) {
    if (!isNetworkError(e)) { /* real API error: keep polling quietly */ }
  } finally {
    inFlight = false;
  }
}

function schedule() {
  if (!running) return;
  timer = setTimeout(async () => {
    await poll();
    schedule();
  }, document.visibilityState === 'visible' ? VISIBLE_MS : HIDDEN_MS);
}

function onSwMessage(e: MessageEvent) {
  const type = (e.data as { type?: string } | null)?.type;
  if (type === 'admin-push') {
    // Server push just arrived: fetch now so the alert shows instantly
    if (timer) clearTimeout(timer);
    void poll().then(schedule);
  } else if (type === 'push-resubscribe') {
    void syncPush();
  }
}

function onVisible() {
  if (!running || document.visibilityState !== 'visible') return;
  if (timer) clearTimeout(timer);
  void poll().then(schedule);
}

export function startLiveNotifications() {
  if (running) return;
  running = true;
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onVisible);
  navigator.serviceWorker?.addEventListener('message', onSwMessage);
  void syncPush();
  void poll().then(schedule);
}

export function stopLiveNotifications() {
  running = false;
  if (timer) clearTimeout(timer);
  timer = null;
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('online', onVisible);
  navigator.serviceWorker?.removeEventListener('message', onSwMessage);
  lastOrder = lastMessage = null;
  toasts = [];
  counts = { ordersPending: 0, unreadMessages: 0 };
}

/** Counts, toasts and settings, re-rendered on every change. */
export function useLiveNotifications() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force(n => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return { counts, toasts, sound: soundEnabled(), permission: notificationPermission() };
}
