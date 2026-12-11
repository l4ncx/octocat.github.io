const CACHE_NAME = 'appgym-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/base.css',
  './css/mod-inicio.css',
  './css/mod-editor.css',
  './css/mod-entrenamiento.css',
  './css/mod-descanso.css',
  './css/mod-ajustes.css',
  './js/storage.js',
  './js/mod-inicio.js',
  './js/mod-editor.js',
  './js/mod-entrenamiento.js',
  './js/mod-descanso.js',
  './js/mod-ajustes.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return (
        cached ||
        fetch(event.request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        }).catch(() => caches.match('./index.html'))
      );
    })
  );
});