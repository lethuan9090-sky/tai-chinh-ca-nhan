const CACHE_NAME = 'qltc-2026-multiuser-v117';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
  './supabase-adapter.js',
  './theme-switcher.js',
  './ui-dialogs.js',
  './banking-pro.js',
  './voice-phrases.js',
  './smart-features.js',
  './mobile-ui-pro.js',
  './smart-insights.js',
  './pro-upgrades.js',
  './pro-upgrades.js?v=94',
  './admin-approval.js?v=98',
  './admin-approval.js',
  './auto-sync-notify.js',
  './auto-sync-notify.js?v=97',
  './privacy-vault.js',
  './feature-toggles.js',
  './privacy-vault.js?v=111',
  './bulk-classify.js',
  './bulk-classify.js?v=111',
  './reimbursements.js',
  './reimbursements.js?v=110',
  './asset-sync.js',
  './year-manager.js',
  './version-manager.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(SHELL_ASSETS.map((asset) => cache.add(asset)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let reqUrl;
  try {
    reqUrl = new URL(event.request.url);
  } catch (e) {
    return;
  }

  // Only intercept same-origin app assets; let CDNs, Supabase, Apps Script & VietQR load directly
  if (reqUrl.origin !== self.location.origin) return;
  if (reqUrl.pathname.endsWith('supabase-config.js')) return;

  // Navigation requests (especially iOS Home Screen Web App cold launch)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('./index.html', clone);
            });
          }
          return res;
        })
        .catch(async () => {
          const cachedIndex = await caches.match('./index.html');
          if (cachedIndex) return cachedIndex;
          const cachedRoot = await caches.match('./');
          if (cachedRoot) return cachedRoot;
          return Response.error();
        })
    );
    return;
  }

  // Same-origin static assets: network-first with safe cache fallback
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(event.request);
        return hit || Response.error();
      })
  );
});
