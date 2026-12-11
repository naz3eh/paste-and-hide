/// <reference lib="webworker" />
import { cacheNames, clientsClaim } from "workbox-core"
import { CacheableResponsePlugin } from "workbox-cacheable-response"
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching"
import { NavigationRoute, registerRoute } from "workbox-routing"
import { CacheFirst } from "workbox-strategies"

declare const self: ServiceWorkerGlobalScope

precacheAndRoute(self.__WB_MANIFEST, {
  ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^shared$/],
})
cleanupOutdatedCaches()

registerRoute(
  new NavigationRoute(createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/share-target/, /^\/vendor\//],
  })
)

registerRoute(
  ({ url }) => url.origin === self.location.origin && url.pathname.startsWith("/vendor/"),
  new CacheFirst({
    cacheName: "pah-vendor-v1",
    plugins: [new CacheableResponsePlugin({ statuses: [200] })],
  })
)

registerRoute(
  ({ url, request }) =>
    url.origin === self.location.origin && url.pathname === "/share-target" && request.method === "POST",
  async ({ request }) => {
    const formData = await request.formData()
    const file = formData.get("screenshot")
    if (!(file instanceof File) || !file.type.startsWith("image/")) {
      return Response.redirect(new URL("/", self.location.origin).href, 303)
    }
    const cache = await caches.open("pah-share-v1")
    await cache.put(
      "/__shared__",
      new Response(file, {
        headers: { "Content-Type": file.type },
      })
    )
    return Response.redirect(new URL("/?shared=1", self.location.origin).href, 303)
  },
  "POST"
)

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([cacheNames.precache, "pah-vendor-v1", "pah-share-v1"])
      const names = await caches.keys()
      await Promise.all(names.filter((name) => !keep.has(name)).map((name) => caches.delete(name)))
    })()
  )
})

self.skipWaiting()
clientsClaim()
