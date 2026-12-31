// Primero la red; si no hay o tarda, lo último que se guardó. Así Plata abre también sin cobertura.
const C = 'plata-2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C), red = fetch(r).then((x) => { if (x.ok) c.put(r, x.clone()); return x; }); red.catch(() => {});
    try { return await Promise.race([red, new Promise((_, m) => setTimeout(m, 4000))]); } catch { return (await c.match(r)) || (r.mode === 'navigate' && (await c.match(r, { ignoreSearch: true }))) || red; }
  })());
});
