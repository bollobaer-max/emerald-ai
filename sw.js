/* Companion to index.html. Keep both files in the same folder.
 * 1. Adds the two security headers that let the emulator use threads.
 * 2. Keeps a copy of the page so it opens without internet.
 * Model weights and emulator files are cached by the page itself. */
const SHELL = 'emerald-ai-shell-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

function withHeaders(res) {
  if (!res || res.status === 0 || res.type === 'opaque') return res;
  const headers = new Headers(res.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  const noBody = res.status === 204 || res.status === 304;
  return new Response(noBody ? null : res.body, { status: res.status, statusText: res.statusText, headers });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;

  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const key = req.mode === 'navigate' ? new URL('./', self.registration.scope).href : req.url;
    try {
      const fresh = await fetch(req);
      if (fresh.ok) await cache.put(key, fresh.clone()).catch(() => {});
      return withHeaders(fresh);
    } catch (err) {
      const saved = await cache.match(key);
      if (saved) return withHeaders(saved);
      return new Response('You are offline and this page has not been saved yet. Open it once with internet.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  })());
});
