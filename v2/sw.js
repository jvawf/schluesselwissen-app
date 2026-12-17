// Schlüsselwissen – einfacher Offline-Cache (Network first, Fallback Cache)
const CACHE = 'schluesselwissen-v2-1';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('schluesselwissen-v2')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Nur die App-Dateien selbst; Anfragen an den Server (Supabase) laufen am Cache vorbei
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      const kopie = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, kopie)).catch(() => {});
      return r;
    }).catch(() => caches.match(e.request))
  );
});

// Push-Benachrichtigungen: Titel und kurzer Text vom Server, beim Antippen öffnet sich die App am passenden Ort
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { text: e.data ? e.data.text() : '' }; }
  const titel = d.titel || 'Schlüsselwissen';
  e.waitUntil(Promise.all([
    self.registration.showNotification(titel, {
      body: d.text || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      tag: d.ziel || 'postfach', renotify: true, data: { ziel: d.ziel || 'postfach' },
    }),
    self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => {}) : Promise.resolve(),
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ziel = (e.notification.data && e.notification.data.ziel) || 'postfach';
  const url = new URL(`./#${ziel}`, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((fenster) => {
    for (const f of fenster) {
      if (f.url.startsWith(self.registration.scope)) { f.postMessage({ art: 'oeffnen', ziel }); return f.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
