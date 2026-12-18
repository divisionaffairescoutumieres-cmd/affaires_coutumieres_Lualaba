const SHELL_CACHE = "dac-shell-v2";
const PUBLIC_CACHE = "dac-public-v1";
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-180.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("dac-") && ![SHELL_CACHE, PUBLIC_CACHE].includes(key)).map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(async (response) => {
      if (response.ok) await (await caches.open(SHELL_CACHE)).put("/index.html", response.clone());
      return response;
    }).catch(async () => (await caches.match("/index.html")) || Response.error()));
    return;
  }

  const isPublicApi = url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/admin/");
  const isBuildAsset = url.pathname.startsWith("/assets/");
  const isUpload = url.pathname.startsWith("/uploads/");
  if (!isPublicApi && !isBuildAsset && !isUpload) return;

  event.respondWith(fetch(request).then(async (response) => {
    const contentLength = response.headers.get("Content-Length");
    const isSmallImage = isUpload && response.headers.get("Content-Type")?.startsWith("image/")
      && contentLength && Number(contentLength) <= 2 * 1024 * 1024;
    if (response.ok && (isPublicApi || isBuildAsset || isSmallImage)) {
      await (await caches.open(PUBLIC_CACHE)).put(request, response.clone());
    }
    return response;
  }).catch(async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (isPublicApi) return new Response(JSON.stringify({ detail: "Cette information n’est pas disponible hors connexion." }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
    return Response.error();
  }));
});

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = { body: event.data?.text() || "Une nouvelle publication est disponible." };
  }
  event.waitUntil(self.registration.showNotification(message.title || "Division des Affaires coutumières", {
    body: message.body || "Une nouvelle publication est disponible.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: message.tag || "publication",
    data: { url: message.url || "/actualites" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const requested = event.notification.data?.url || "/actualites";
  const target = new URL(requested, self.location.origin);
  const url = target.origin === self.location.origin ? target.href : new URL("/actualites", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(url);
        return client.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});
