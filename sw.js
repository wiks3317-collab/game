/* 派對遊戲大集合 Service Worker
   策略：network-first（永遠優先拿最新版，避免與主持人版本不一致），
   離線時退回快取的殼，至少打得開頁面。 */
var CACHE = "party-game-v62";
var SHELL = ["./", "./index.html", "./style.css?v=20261231g", "./data.js?v=20261231g", "./app.js?v=20261231g", "./boot-1.js?v=20261231g", "./boot-2.js?v=20261231g", "./boot-3.js?v=20261231g", "./icon.svg", "./manifest.webmanifest", "./og.svg"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; /* CDN 交給瀏覽器 */
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match("./index.html");
      });
    })
  );
});
