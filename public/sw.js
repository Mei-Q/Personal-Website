// Only read caches explicitly populated by a visitor on this site.
const scope = new URL(self.registration.scope);
const prefix = "sweet-reader:" + scope.pathname + ":";
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim())
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== scope.origin ||
    !url.pathname.startsWith(scope.pathname) ||
    req.headers.has("Range")
  )
    return;
  const nav = req.mode === "navigate";
  async function cached() {
    const names = (await caches.keys())
      .filter((n) => n.startsWith(prefix))
      .reverse();
    for (const name of names) {
      const cached = await (
        await caches.open(name)
      ).match(req, { ignoreSearch: nav });
      if (cached) return cached;
    }
  }
  event.respondWith(
    (async () => {
      if (!nav && /\/(reader-assets|_next\/static)\//.test(url.pathname)) {
        const hit = await cached();
        if (hit) return hit;
      }
      try {
        return await fetch(req);
      } catch {
        return (
          (await cached()) || (nav ? await cachedHome() : Response.error())
        );
      }
    })()
  );
  async function cachedHome() {
    for (const n of await caches.keys())
      if (n.startsWith(prefix)) {
        const home = await (await caches.open(n)).match(scope.href);
        if (home) return home;
      }
    return new Response("当前离线，请联网后打开此页。", {
      headers: { "Content-Type": "text/plain;charset=utf-8" }
    });
  }
});
