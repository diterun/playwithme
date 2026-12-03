// 앱 설치용 서비스워커(웹에 올렸을 때만 동작): 인터넷이 되면 새로 받고(브라우저 캐시도 거쳐 서버에 확인 = 올리면 바로 반영), 안 되면 받아 둔 것으로
"use strict";
const CACHE = "smf-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
