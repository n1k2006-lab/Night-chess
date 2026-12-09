/**
 * Service Worker — офлайн-режим PWA.
 *
 * Все ресурсы локальные: Tailwind собран заранее (www/css/tailwind.css),
 * шрифты Inter лежат в www/assets/fonts. Внешних CDN больше нет, поэтому
 * кэширование сводится к precache локальных файлов и runtime-кэшу статики.
 */

const CACHE_VERSION = 'night-chess-pro-v1.0.6';

const FONT_FILES = [
  './assets/fonts/inter-cyrillic-ext-wght-normal.woff2',
  './assets/fonts/inter-cyrillic-wght-normal.woff2',
  './assets/fonts/inter-latin-ext-wght-normal.woff2',
  './assets/fonts/inter-latin-wght-normal.woff2',
];

const PRECACHE = [
  './',
  './index.html',
  './css/fonts.css',
  './css/tailwind.css',
  './css/style.css',
  './js/app.js',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './sw.js',
  './stockfish.wasm.js',
  './stockfish.wasm',
  ...FONT_FILES,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      await Promise.all(
        PRECACHE.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: 'reload' }));
          } catch (err) {
            console.warn('Не удалось закэшировать', url, err);
          }
        })
      );
    })()
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Навигация: сначала сеть, при ошибке — кэш или index.html.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(CACHE_VERSION);
          cache.put('./index.html', fresh.clone());
          return fresh;
        } catch (err) {
          return (await caches.match(request)) || (await caches.match('./index.html')) || Response.error();
        }
      })()
    );
    return;
  }

  // Статика: cache-first с фоновым обновлением.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) {
        return cached;
      }
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_VERSION);
          cache.put(request, response.clone());
        }
        return response;
      } catch (err) {
        return Response.error();
      }
    })()
  );
});
