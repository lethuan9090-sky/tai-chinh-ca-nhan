const CACHE_NAME = 'qltc-2026-multiuser-v88';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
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
  './admin-approval.js',
  './auto-sync-notify.js',
  './privacy-vault.js',
  './bulk-classify.js',
  './asset-sync.js',
  './year-manager.js',
  './version-manager.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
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
  const url = event.request.url;
  if (
    event.request.method !== 'GET' ||
    url.includes('supabase-config.js') ||
    url.includes('supabase.co') ||
    url.includes('supabase.in') ||
    url.includes('script.google.com') ||
    url.includes('script.googleusercontent.com') ||
    url.includes('img.vietqr.io')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
