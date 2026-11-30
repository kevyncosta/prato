/* Service worker: funciona offline e recebe a notificação das 6h. */
const CACHE = 'prato-v14';
const ASSETS = ['./', './index.html', './app.js', './taco.js', './restaurantes.js', './config.js', './manifest.webmanifest', './icon-192.png', './badge-96.png'];

importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
importScripts('./config.js');

try {
  if (self.APP_CONFIG && self.APP_CONFIG.firebase.apiKey !== 'COLE_AQUI') {
    firebase.initializeApp(self.APP_CONFIG.firebase);
    const messaging = firebase.messaging();
    // Mensagens só com "data" (as nossas) são exibidas aqui.
    messaging.onBackgroundMessage((payload) => {
      const d = payload.data || {};
      self.registration.showNotification(d.title || 'Prato', {
        body: d.body || '',
        icon: './icon-192.png',
        badge: './badge-96.png',
        tag: d.tag || 'prato',
        data: { link: d.link || './#peso' },
        actions: [{ action: 'peso', title: 'Registrar peso' }]
      });
    });
  }
} catch (e) { /* sem config ainda */ }

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Rede primeiro (para pegar atualizações), cache se estiver offline.
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = new URL((e.notification.data && e.notification.data.link) || './#peso', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if (c.url.startsWith(self.registration.scope)) { c.navigate(link); return c.focus(); } }
    return self.clients.openWindow(link);
  }));
});
