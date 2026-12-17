// Web sürümünün internetsiz açılabilmesi için uygulama dosyalarını tarayıcıda saklar.
// Önce ağdan alınır (güncel sürüm her zaman kazanır); ağ yoksa son saklanan kopya verilir.
// Yalnızca bu sitenin dosyaları saklanır; ofis kayıtları (Supabase) burada değil, uygulamanın kendi kopyasındadır.
/* eslint-disable no-restricted-globals */
const CACHE = 'emlak-crm-app-v1';
// Aynı adresteki başka uygulamalar (kendi sayfaları var): onların sayfaları bu uygulamayla karşılanmaz.
const OTHER_APPS = ['fg-hair', 'mostar'];
const scope = () => new URL(self.registration ? self.registration.scope : self.location.href.replace(/[^/]*$/, ''));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

function mine(url) {
  const base = scope();
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return false;
  const first = url.pathname.slice(base.pathname.length).split('/')[0];
  return !OTHER_APPS.includes(first);
}

/** Yeni sayfada adı geçmeyen eski uygulama paketlerini siler (her yayında yer kaplamasın). */
async function prune(cache, html) {
  for (const req of await cache.keys()) {
    const p = new URL(req.url).pathname;
    if (p.includes('/_expo/static/js/') && !html.includes(p.split('/').pop())) await cache.delete(req);
  }
}

async function handle(req) {
  const cache = await caches.open(CACHE);
  const nav = req.mode === 'navigate';
  const key = nav ? new URL('index.html', scope()).href : req;
  try {
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') {
      await cache.put(key, res.clone());
      if (nav) await prune(cache, await res.clone().text());
    }
    return res;
  } catch (err) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!mine(url)) return;
  e.respondWith(handle(req));
});
