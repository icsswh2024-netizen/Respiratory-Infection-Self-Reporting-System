// Minimal service worker: enables "Add to Home Screen" installability.
// Network pass-through (no HTML caching) so the app never serves a stale version.
self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => { /* default network fetch */ });
