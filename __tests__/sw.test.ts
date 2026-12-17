/// <reference types="jest" />
import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';

import { swUrl } from '../src/lib/sw';

const SCOPE = 'https://x.github.io/emlak-crm-mobil/';

/** public/sw.js'i sahte tarayıcı ortamında çalıştırır. */
function load(online: { ok: boolean }) {
  const store = new Map<string, { body: string }>();
  const listeners: Record<string, (e: unknown) => void> = {};
  const res = (body: string) => ({ ok: true, type: 'basic', clone: () => res(body), text: async () => body, body });
  const cache = {
    put: async (k: string | { url: string }, r: { body: string }) => void store.set(typeof k === 'string' ? k : k.url, r),
    match: async (k: string | { url: string }) => store.get(typeof k === 'string' ? k : k.url),
    keys: async () => [...store.keys()].map((url) => ({ url })),
    delete: async (k: { url: string }) => store.delete(k.url),
  };
  const ctx = {
    self: {
      registration: { scope: SCOPE },
      location: { href: SCOPE + 'sw.js' },
      addEventListener: (n: string, f: (e: unknown) => void) => (listeners[n] = f),
      skipWaiting: () => undefined,
      clients: { claim: async () => undefined },
    },
    caches: { open: async () => cache },
    fetch: async (r: { url: string }) => {
      if (!online.ok) throw new TypeError('Failed to fetch');
      return res(r.url.endsWith('/') || r.url.includes('/portfoy') ? '<script src="/emlak-crm-mobil/_expo/static/js/web/app-NEW.js">' : 'js:' + r.url);
    },
    URL,
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'sw.js'), 'utf8'), ctx);
  const fetchEvent = async (url: string, mode = 'no-cors') => {
    let p: Promise<{ body: string }> | undefined;
    listeners.fetch({ request: { url, method: 'GET', mode }, respondWith: (x: Promise<{ body: string }>) => (p = x) });
    return p;
  };
  return { store, fetchEvent };
}

describe('web: internetsiz açılış', () => {
  it('çevrimiçiyken saklar, internet yokken saklananı verir', async () => {
    const net = { ok: true };
    const { store, fetchEvent } = load(net);
    await (await fetchEvent(SCOPE + 'portfoy/abc', 'navigate'));
    await fetchEvent(SCOPE + '_expo/static/js/web/app-NEW.js');
    expect(store.has(SCOPE + 'index.html')).toBe(true);
    net.ok = false;
    // Hangi adresten açılırsa açılsın uygulamanın sayfası gelir.
    expect((await fetchEvent(SCOPE + 'musteriler', 'navigate'))!.body).toContain('app-NEW.js');
    expect((await fetchEvent(SCOPE + '_expo/static/js/web/app-NEW.js'))!.body).toContain('app-NEW.js');
    await expect(fetchEvent(SCOPE + 'olmayan.png')).rejects.toThrow('Failed to fetch');
  });

  it('eski paketler yeni yayında silinir', async () => {
    const { store, fetchEvent } = load({ ok: true });
    store.set(SCOPE + '_expo/static/js/web/app-OLD.js', { body: 'eski' });
    await fetchEvent(SCOPE, 'navigate');
    expect(store.has(SCOPE + '_expo/static/js/web/app-OLD.js')).toBe(false);
  });

  it('başka sitelere ve aynı adresteki diğer uygulamalara karışmaz', async () => {
    const { fetchEvent } = load({ ok: true });
    expect(await fetchEvent('https://abc.supabase.co/rest/v1/listings')).toBeUndefined();
    expect(await fetchEvent(SCOPE + 'fg-hair/', 'navigate')).toBeUndefined();
  });

  it('kayıt adresi manifest ile aynı klasörden, yalnızca https', () => {
    const doc = { querySelector: () => ({ href: SCOPE + 'manifest.json' }) };
    expect(swUrl(doc, 'https:')).toBe(SCOPE + 'sw.js');
    expect(swUrl(doc, 'http:')).toBeNull();
    expect(swUrl({ querySelector: () => null }, 'https:')).toBeNull();
  });
});
