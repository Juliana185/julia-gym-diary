
const CACHE_NAME = 'julia-gym-v5'
const BASE = self.registration.scope

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)

    const response = await fetch(BASE, {
      cache: 'reload'
    })

    if (!response.ok) {
      throw new Error('Application loading failed')
    }

    const html = await response.clone().text()

    const assets = [
      ...html.matchAll(
        /(?:src|href)=["']([^"']+)["']/g
      )
    ]
      .map(match => new URL(match[1], BASE))
      .filter(url =>
        url.href.startsWith(BASE) &&
        /\.(js|css|png|webmanifest|svg|ico)$/.test(
          url.pathname
        )
      )
      .map(url => url.href)

    await cache.put(BASE, response)

    await cache.addAll([
      ...new Set([
        ...assets,
        BASE + 'icon-180.png',
        BASE + 'icon-192.png',
        BASE + 'icon-512.png',
        BASE + 'manifest.webmanifest'
      ])
    ])

    const images = []

    for (let i = 1; i <= 11; i++) {
      for (const ext of ['webp', 'png', 'jpg']) {
        images.push(
          BASE + `exercises/${i}.${ext}`
        )
      }
    }

    await Promise.allSettled(
      images.map(async url => {
        const image = await fetch(url)

        if (
          image.ok &&
          image.headers
            .get('content-type')
            ?.startsWith('image/')
        ) {
          await cache.put(url, image)
        }
      })
    )

    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith('julia-gym-') &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    )

    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request

  if (
    request.method !== 'GET' ||
    !request.url.startsWith(BASE)
  ) {
    return
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)

    if (request.mode === 'navigate') {
      const saved = await cache.match(BASE)

      if (saved) return saved

      return fetch(request)
    }

    const cached = await cache.match(request)

    if (cached) return cached

    try {
      const response = await fetch(request)

      if (response.ok) {
        await cache.put(request, response.clone())
      }

      return response
    } catch {
      return Response.error()
    }
  })())
})
