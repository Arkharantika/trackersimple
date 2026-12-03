// Minimal Service Worker agar ParadisaLand dapat di-install sebagai PWA (Add to Home Screen)
// Tanpa caching agresif pada API agar data keuangan keluarga selalu real-time dari MongoDB.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Pass-through ke jaringan agar selalu sinkron real-time
});
