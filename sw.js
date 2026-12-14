const CACHE_NAME = 'appgym-v10';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './base.css',
  './mod-inicio.css',
  './mod-editor.css',
  './mod-entrenamiento.css',
  './mod-descanso.css',
  './mod-ajustes.css',
  './mod-historial.css',
  './storage.js',
  './mod-inicio.js',
  './mod-editor.js',
  './mod-entrenamiento.js',
  './mod-descanso.js',
  './mod-ajustes.js',
  './mod-historial.js'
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

  // Si es la apertura de la app o recarga de página, responde directo con index.html guardado
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((cached) => {
        return cached || fetch(event.request);
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      return (
        cached ||
        fetch(event.request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        }).catch(() => caches.match('./index.html', { ignoreSearch: true }))
      );
    })
  );
});
