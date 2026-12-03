export type Supplier = 'Supplier A' | 'Supplier B';
export interface Hotel { hotelId: string; name: string; price: number; city: string; commissionPct: number }
export interface Offer { name: string; price: number; supplier: Supplier; commissionPct: number }
export function bestOffers(groups: {supplier: Supplier; hotels: Hotel[]}[]): Offer[] {
  const best = new Map<string, Offer>();
  for (const {supplier, hotels} of groups) for (const h of hotels) {
    const key = h.name.trim().toLowerCase();
    const old = best.get(key);
    if (!old || h.price < old.price || (h.price === old.price && supplier < old.supplier))
      best.set(key, {name: h.name.trim(), price: h.price, supplier, commissionPct: h.commissionPct});
  }
  return [...best.values()].sort((a,b)=>a.price-b.price || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
