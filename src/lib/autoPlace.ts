// Konumu girilmemiş ilanı adresinden (mahalle, ilçe, il) haritaya yerleştirme.
// OpenStreetMap Nominatim kuralı: yalnızca kullanıcı bir işlem yapınca (kaydet, düğme), aramalar arasında 1 saniyeden fazla
// beklenerek ve aynı anda tek arama. Toplu yerleştirmede bir dokunuşta en çok PLACE_BATCH ilan aranır.
import type { Listing } from '../data/types';
import { geocodeFirst, geocodeQueries, listingPos, type LatLng } from './geo';
import type { Market } from './market';

export const PLACE_BATCH = 25;

let queue: Promise<unknown> = Promise.resolve();
const gap = () => new Promise((r) => setTimeout(r, 1100));

/** Adresi olan ama konumu olmayan ilan mı. */
export const needsPlace = (l: Listing) => !listingPos(l) && !!(l.district?.trim() || l.hood?.trim());

/** Tek ilanı arka planda yerleştirir; bulunursa onFound çağrılır. Sıradaki aramalar birbirini bekler. */
export function placeListing(l: Pick<Listing, 'hood' | 'district' | 'city'>, market: Market, onFound: (p: LatLng) => void): Promise<boolean> {
  if (!(l.district?.trim() || l.hood?.trim())) return Promise.resolve(false);
  const run = queue.then(async () => {
    try {
      const r = await geocodeFirst(geocodeQueries(l, market).slice(0, 1));
      if (r) onFound(r.pos);
      return !!r;
    } catch {
      return false;
    } finally {
      await gap();
    }
  });
  queue = run.catch(() => false);
  return run;
}

/** Konumsuz ilanları sırayla yerleştirir. onProgress (bitti, toplam) her ilandan sonra çağrılır. */
export async function placeMany(
  list: Listing[],
  market: Market,
  onFound: (id: string, p: LatLng) => void,
  onProgress?: (done: number, total: number) => void,
): Promise<{ found: number; tried: number }> {
  const todo = list.filter(needsPlace).slice(0, PLACE_BATCH);
  let found = 0;
  for (const [i, l] of todo.entries()) {
    if (await placeListing(l, market, (p) => onFound(l.id, p))) found++;
    onProgress?.(i + 1, todo.length);
  }
  return { found, tried: todo.length };
}
