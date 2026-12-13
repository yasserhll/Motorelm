/* MOTORELM service worker — makes the app installable and usable offline.
 *
 *  - Pages (navigation)   : network first (short timeout), fallback to the cached app shell
 *  - /assets/* (hashed)   : cache first (immutable build files)
 *  - /storage/* (images)  : stale-while-revalidate (product photos visible offline)
 *  - /api/v1/* (public)   : network first, fallback to cache (public site offline)
 *  - /api/admin/*         : never touched here — the admin app handles offline data
 *                           itself (IndexedDB + sync queue), see src/lib/offline/
 *
 * Bump VERSION to force clients to drop old caches.
 */
const VERSION = 'v7';
const SHELL = `motorelm-shell-${VERSION}`;
const ASSETS = `motorelm-assets-${VERSION}`;
const MEDIA = `motorelm-media-${VERSION}`;
const PUBLIC_API = `motorelm-api-${VERSION}`;
const KEEP = [SHELL, ASSETS, MEDIA, PUBLIC_API];

const SHELL_FILES = ['/', '/manifest.webmanifest', '/favicon.png', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];
const NAV_TIMEOUT = 4000;
// Static files are served with `Vary: Origin`; module scripts are requested with an
// Origin header — without ignoreVary the cached copy would never match offline.
const MATCH = { ignoreVary: true };

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    // One by one: a single failure must not prevent caching the rest
    await Promise.all(SHELL_FILES.map(u => shell.add(u).catch(() => {})));
    // Pre-cache the JS/CSS referenced by the current index.html so the very
    // first offline launch works.
    try {
      const res = await fetch('/', { cache: 'no-store' });
      if (res.ok) {
        await shell.put('/', res.clone());
        const html = await res.text();
        const urls = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]);
        const assets = await caches.open(ASSETS);
        await Promise.all(urls.map(u => assets.add(u).catch(() => {})));
      }
    } catch { /* offline during install: runtime caching will fill in */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('motorelm-') && !KEEP.includes(n)).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

async function networkFirst(request, cacheName, ms, cacheKey) {
  const cache = await caches.open(cacheName);
  try {
    const res = await Promise.race([fetch(request), timeout(ms)]);
    if (res && res.ok) cache.put(cacheKey || request, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const cached = await cache.match(cacheKey || request, MATCH);
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, MATCH);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone()).catch(() => {});
  return res;
}

async function staleWhileRevalidate(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, MATCH);
  const network = fetch(request)
    .then(res => {
      if (res.ok) cache.put(request, res.clone()).then(() => trim(cacheName, max)).catch(() => {});
      return res;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Admin API: handled by the app (IndexedDB), never cached here (private data)
  if (url.pathname.startsWith('/api/admin')) return;

  // App pages: always the same SPA shell (index.html)
  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirst(request, SHELL, NAV_TIMEOUT, '/').catch(async () => {
        const cached = await caches.match('/', MATCH);
        return cached || new Response('<h1>Hors ligne</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSETS));
    return;
  }

  if (url.pathname.startsWith('/storage/')) {
    event.respondWith(staleWhileRevalidate(request, MEDIA, 400));
    return;
  }

  if (url.pathname.startsWith('/api/v1/')) {
    // PDF quotes are generated on demand: don't cache
    if (url.pathname.endsWith('/devis')) return;
    event.respondWith(networkFirst(request, PUBLIC_API, 6000));
    return;
  }

  // Icons, favicon, manifest. Anything else (e.g. Vite dev-server modules
  // such as /src/*, /@vite/*) is deliberately NOT cached.
  if (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/favicon') || url.pathname === '/manifest.webmanifest') {
    event.respondWith(staleWhileRevalidate(request, SHELL, 60));
  }
});

// Admin live notifications (new order / message): clicking one opens the
// matching admin page, reusing an open admin tab when there is one.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/admin/dashboard';
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = tabs.find(c => new URL(c.url).pathname.startsWith('/admin'));
    if (tab) {
      await tab.focus();
      if ('navigate' in tab) return tab.navigate(url);
      return undefined;
    }
    return self.clients.openWindow(url);
  })());
});

// Web Push from the server (new order / message), delivered even when the app
// is closed. If an admin tab is focused, it shows the in-app alert instead.
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    tabs.forEach(c => c.postMessage({ type: 'admin-push', tag: d.tag }));
    const focusedAdmin = tabs.some(c => c.focused && c.visibilityState === 'visible' && new URL(c.url).pathname.startsWith('/admin'));
    if (focusedAdmin) return;
    await self.registration.showNotification(d.title || 'MOTORELM', {
      body: d.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/favicon-32.png',
      tag: d.tag || 'motorelm',
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: d.url || '/admin/dashboard' },
    });
  })());
});

// Browser rotated the push subscription: re-register it with the server.
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(tabs => tabs.forEach(c => c.postMessage({ type: 'push-resubscribe' }))));
});
