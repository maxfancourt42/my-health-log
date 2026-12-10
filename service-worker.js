const CACHE_NAME = 'my-health-log-5100017baad3be22';
const BUILD_VERSION = '2026.11.28-d2b863efc55e';
const APP_SHELL = [
  './index.html', './my_health_log.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'
];
self.addEventListener('install', event => {
  // Bypass HTTP cache when installing a new release. Wait for user approval.
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    try {
      await cache.addAll(APP_SHELL.map(asset => new Request(new URL(asset,self.registration.scope),{cache:'reload'})));
      for(const asset of ['./index.html','./my_health_log.html']){
        const response=await cache.match(asset);
        if(!response || !(await response.text()).includes(`const APP_VERSION='${BUILD_VERSION}'`))throw new Error('App shell does not match update version');
      }
    }catch(err){await caches.delete(CACHE_NAME);throw err;}
  })());
});
self.addEventListener('message', event => {
  if(event.data?.type === 'MHL_ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
  if(event.data?.type === 'MHL_GET_VERSION') event.ports[0]?.postMessage({version:BUILD_VERSION});
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('my-health-log-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if(event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if(url.origin !== self.location.origin) return;
  const shellUrls = new Set(APP_SHELL.map(asset => new URL(asset,self.registration.scope).href));
  const cleanUrl = new URL(url); cleanUrl.search = ''; cleanUrl.hash = '';
  if(event.request.mode === 'navigate' && (shellUrls.has(cleanUrl.href) || cleanUrl.href === self.registration.scope)) {
    // Keep the displayed app matched to the activated release; do not serve an
    // unapproved newer HTML from the network while the old worker is active.
    event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match('./index.html')).then(cached => cached || fetch(event.request)));
    return;
  }
  if(!shellUrls.has(url.href)) return;
  event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(event.request)).then(cached => cached || fetch(event.request)));
});
