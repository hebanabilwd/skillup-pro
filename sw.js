// SkillUp Pro service worker: keeps the app installable and serves a friendly offline page.
// It never caches the app bundle, so a new deploy is picked up on the next load.
const CACHE = 'skillup-shell-v1'
const OFFLINE = 'offline.html'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, 'icon-192.png', 'icon-512.png'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  event.respondWith(
    fetch(req).catch(() => {
      if (req.mode === 'navigate') return caches.match(OFFLINE)
      return caches.match(req)
    })
  )
})

// ---- Web Push: the notification arrives even when the tab is closed ----
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch (e) { data = { title: event.data && event.data.text ? event.data.text() : 'SkillUp Pro' } }
  const title = data.title || 'SkillUp Pro'
  const options = {
    body: data.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    dir: data.dir || 'rtl',
    lang: data.lang || 'ar',
    tag: data.tag || 'skillup',
    renotify: true,
    data: { url: data.url || './#/app/notifications' },
  }
  // Keep a copy of the last push the browser received, so the app can show that it really landed.
  const keep = caches.open('skillup-push').then((c) =>
    c.put('/__last-push', new Response(JSON.stringify({ title, body: options.body, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } }))
  )
  event.waitUntil(Promise.all([self.registration.showNotification(title, options), keep]))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || './#/app/notifications'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ('focus' in c) { c.navigate(target); return c.focus() } }
      return self.clients.openWindow(target)
    })
  )
})
