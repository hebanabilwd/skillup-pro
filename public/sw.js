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
