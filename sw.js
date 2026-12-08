const CACHE = "agenda-clases-v1";

const PRECACHE = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable.png",
  "./js/app.js",
  "./js/backup.js",
  "./js/calendar.js",
  "./js/data.js",
  "./js/dates.js",
  "./js/dom.js",
  "./js/forms.js",
  "./js/gemini.js",
  "./js/photo.js",
  "./js/priority.js",
  "./js/schedule.js",
  "./js/selectors.js",
  "./js/settings.js",
  "./js/sheet.js",
  "./js/sync.js",
  "./js/tasks.js",
  "./js/theme.js",
  "./js/today.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isFont(url) {
  return url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
}

async function fromCacheOrNetwork(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  if (cached) return cached;
  const fresh = await network;
  if (fresh) return fresh;
  if (request.mode === "navigate") {
    const shell = await cache.match("./index.html");
    if (shell) return shell;
  }
  return new Response("Sin conexión", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin && !isFont(url)) return;
  event.respondWith(fromCacheOrNetwork(request));
});
