/* MSpectrum service worker - NETWORK-FIRST.
   Always serves the freshest version when online (so deployed changes show immediately);
   falls back to the cached copy only when there is no connection. Bump CACHE to force-clear. */
const CACHE = "mspectrum-v41";
const CORE = [
  "./", "./index.html", "./scores.html", "./mcdonald.html", "./manifest.webmanifest",
  "./mspectrum-logo.svg", "./favicon.svg",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png",
  // self-hosted fonts (correct typography offline)
  "./fonts/fraunces-standard-normal.woff2", "./fonts/ibm-plex-sans-wght-normal.woff2",
  "./fonts/ibm-plex-mono-400-normal.woff2",
  // self-hosted export libraries (PDF/image export offline)
  "./vendor/html2canvas.min.js", "./vendor/jspdf.umd.min.js"
];

self.addEventListener("install", function (e) {
  self.skipWaiting();
  // Pre-cache every tool + asset individually, so one missing file never blocks the rest.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
  }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      // Only this app's own old caches: other sites on the same address keep theirs.
      return Promise.all(keys.map(function (k) { if (k.indexOf("mspectrum-") === 0 && k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  e.respondWith(
    fetch(req).then(function (res) {
      try {
        // An address with a query (?utm=...) is the same page; storing each one would grow the cache without limit.
        var u = new URL(req.url);
        if (res && res.status === 200 && u.origin === self.location.origin && !u.search) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
      } catch (_) {}
      return res;
    }).catch(function () {
      // Offline: serve the cached copy. Only page navigations fall back to the app shell;
      // a failed script/asset request must not receive HTML.
      return caches.match(req, { ignoreSearch: req.mode === "navigate" }).then(function (m) {
        if (m) return m;
        if (req.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});
