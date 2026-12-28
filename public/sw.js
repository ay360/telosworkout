const CACHE_NAME = 'hipsafe-pwa-v5'
// Every file is static, so a saved copy is right whatever headers the request carries.
const MATCH = { ignoreVary: true }
const APP_SHELL = [
  './',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
]

/** Saves any listed file that isn't stored yet. A failed download is retried on the next visit. */
async function saveOfflineFiles() {
  try {
    const response = await fetch('./offline-files.json', { cache: 'no-cache' })
    if (!response.ok) return
    const files = await response.json()
    const cache = await caches.open(CACHE_NAME)
    const saveNext = async () => {
      while (files.length > 0) {
        const file = `./${files.shift()}`
        if (!(await cache.match(file, MATCH))) await cache.add(file).catch(() => {})
      }
    }
    await Promise.all(Array.from({ length: 4 }, saveNext))
  } catch {
    // Offline or interrupted: the next visit carries on from here.
  }
}

self.addEventListener('message', (event) => {
  if (event.data === 'save-offline-files') event.waitUntil(saveOfflineFiles())
})

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  const url = new URL(event.request.url)
  const isSameOrigin = url.origin === self.location.origin
  const isNavigationRequest = event.request.mode === 'navigate'

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (isSameOrigin && response.ok) {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy))
        }
        return response
      })
      .catch(async () => {
        const cached = await caches.match(event.request, MATCH)
        if (cached) return cached
        if (isNavigationRequest) {
          return caches.match('./', MATCH)
        }
        throw new Error('Network unavailable and no cached response found.')
      })
  )
})
