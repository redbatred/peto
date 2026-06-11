/* Peto Admin service worker: receives Web Push and opens the panel on tap. */

self.addEventListener('push', (event) => {
  let data = { title: 'Peto Admin', body: '', url: '/', tag: undefined };
  try {
    data = { ...data, ...event.data.json() };
  } catch {
    data.body = event.data ? event.data.text() : '';
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: '/admin/icon-192.png',
      badge: '/admin/icon-192.png',
      data: { url: data.url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = '/admin' + (event.notification.data?.url ?? '/');
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const win of wins) {
        if (win.url.includes('/admin')) {
          win.navigate(target);
          return win.focus();
        }
      }
      return clients.openWindow(target);
    }),
  );
});
