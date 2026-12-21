/* Proyecto PJP · service worker · versión 20261221-204650
   Guarda la portada, las unidades (siguen cifradas) y las tipografías para usar la web sin conexión.
   Páginas: primero la red (para ver siempre lo último) y, si no hay conexión, la copia guardada. */
const V = 'pjp-20261221-204650', FONTS = 'pjp-fonts';
const CORE = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png", "ut1.html", "ut2.html", "ut3.html", "ut4.html", "ut5.html", "ut6.html", "ut7.html"];
const FONTS_CSS = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=Caveat:wght@600;700&family=Space+Mono:wght@400;700&display=swap";

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    try {
      const r = await fetch(FONTS_CSS);
      if (r.ok) {
        const css = await r.clone().text(), f = await caches.open(FONTS);
        await f.put(FONTS_CSS, r);
        const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
        await Promise.all(urls.map(u => fetch(u).then(x => x.ok && f.put(u, x)).catch(() => {})));
      }
    } catch (err) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V && k !== FONTS) await caches.delete(k);
    await self.clients.claim();
  })());
});

const conTiempo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('lento')), ms))]);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const f = await caches.open(FONTS), hit = await f.match(req.url);
      if (hit) return hit;
      try { const r = await fetch(req); if (r.ok || r.type === 'opaque') f.put(req.url, r.clone()); return r; }
      catch (err) { return new Response('', { status: 504 }); }
    })());
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V), clave = url.origin + url.pathname;
    try {
      const r = await conTiempo(fetch(req), 6000);
      if (r.ok) c.put(clave, r.clone());
      return r;
    } catch (err) {
      return (await c.match(clave)) || (await caches.match(req, { ignoreSearch: true }))
        || (req.mode === 'navigate' ? await c.match(new URL('index.html', self.registration.scope).href) : undefined)
        || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
