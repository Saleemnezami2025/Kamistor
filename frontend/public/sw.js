// Kamistor service worker: shows push notifications for tailors, sellers and admins.
// It does not cache pages, so the apps always show live orders.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'Kamistor', body: event.data && event.data.text() };
  }
  event.waitUntil(self.registration.showNotification(data.title || 'Kamistor', {
    body: data.body || '',
    icon: '/images/apple-touch-icon.png',
    badge: '/images/favicon-64.png',
    tag: data.id || undefined,
    data: { url: data.url || '/' }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = windows.find(w => new URL(w.url).pathname === new URL(url).pathname);
    if (same) {
      await same.focus();
      return same.navigate(url).catch(() => {});
    }
    return self.clients.openWindow(url);
  })());
});
