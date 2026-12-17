// Minimal service worker so Android offers "Install app". Network first, no caching of app data.
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => self.clients.claim());
self.addEventListener('fetch', () => {});
