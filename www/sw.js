/**
 * Service Worker — офлайн-режим PWA.
 *
 * Особенности:
 *  - precache только локальных файлов (чужие origin'ы в addAll() ломали установку);
 *  - Tailwind CDN и Google Fonts кэшируются runtime-запросом (opaque response),
 *    чтобы интерфейс оставался оформленным без сети;
 *  - навигация — network-first с откатом на index.html;
 *  - статика — cache-first с обновлением в фоне.
 */

const CACHE_VERSION = 'night-chess-pro-v1.0.4';

const PRECACHE = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './sw.js',
];

const RUNTIME_PRECACHE = [
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap',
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
      await Promise.all(
        RUNTIME_PRECACHE.map(async (url) => {
          try {
            const response = await fetch(url, { mode: 'no-cors' });
            await cache.put(url, response);
          } catch (err) {
            console.warn('Не удалось закэшировать внешний ресурс', url, err);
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

  // Навигация: сеть, при ошибке — кэш или index.html.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(CACHE_VERSION);
          cache.put('./index.html', fresh.clone());
          return fresh;
        } catch (err) {
          const cached = (await caches.match(request)) || (await caches.match('./index.html'));
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  const url = new URL(request.url);
  if (!/^https?:$/.test(url.protocol)) {
    return;
  }

  const sameOrigin = url.origin === self.location.origin;

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(request);
        // same-origin — обычные ответы; cross-origin — в том числе opaque (CDN/шрифты).
        if (sameOrigin ? response.ok : response.type === 'opaque' || response.ok) {
          const cache = await caches.open(CACHE_VERSION);
          cache.put(request, response.clone());
        }
        return response;
      } catch (err) {
        return (await caches.match(request)) || Response.error();
      }
    })()
  );
});
