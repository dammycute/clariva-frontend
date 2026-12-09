// Makes Clarriva installable and keeps it usable when the connection is down.
// It touches three things: the app's static files, the student exam page, and one plain
// "you are offline" page. Everything else (all API calls, every signed-in page) goes straight
// to the network, so private data is never stored by the worker.
const STATIC = 'cbt-static-v1';
const PAGES = 'cbt-pages-v1';
const SHELL = 'clarriva-shell-v1';
const OFFLINE_URL = '/offline';
const EXAM_PAGE = /^\/student\/exams\/[^/]+\/take\/?$/;
const WAIT_FOR_NETWORK_MS = 5000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' }))).catch(() => {}).then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Built files have a hash in their name, so a cached copy is always the right one.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // The exam page: use the network, but if it is slow or down, open the copy saved earlier.
  if (req.mode === 'navigate' && EXAM_PAGE.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGES);
        const network = fetch(req).then((res) => {
          if (res.ok) cache.put(new Request(url.pathname), res.clone());
          return res;
        });
        const timeout = new Promise((resolve) => setTimeout(() => resolve(null), WAIT_FOR_NETWORK_MS));
        try {
          const first = await Promise.race([network, timeout]);
          if (first) return first;
          const saved = await cache.match(new Request(url.pathname), { ignoreVary: true });
          return saved || network;
        } catch {
          const saved = await cache.match(new Request(url.pathname), { ignoreVary: true });
          if (saved) return saved;
          throw new Error('offline');
        }
      })(),
    );
    return;
  }

  // Any other page: the network as usual. If it cannot be reached, show the offline page.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()),
    );
  }
});

// Phone and computer alerts. The server sends a short title, line and page; nothing private.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* show the plain alert below */ }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Clarriva', {
      body: data.body || '',
      icon: '/pwa-icon/192',
      badge: '/pwa-icon/192',
      data: { url: data.url || '/' },
    }),
  );
});

// Tapping an alert opens the page it is about, reusing a Clarriva window that is already open.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => 'focus' in w);
      if (open) return open.navigate(target).then((w) => w && w.focus());
      return self.clients.openWindow(target);
    }),
  );
});
