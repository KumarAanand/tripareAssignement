import { log } from '@temporalio/activity';
import type { Hotel, Offer, Supplier } from './model';
import { createClient } from 'redis';
export async function fetchSupplier(supplier: Supplier, city: string, down?: string): Promise<Hotel[]> {
  const path = supplier === 'Supplier A' ? 'supplierA' : 'supplierB';
  const url = new URL(`/${path}/hotels`, process.env.SUPPLIER_BASE_URL || 'http://localhost:3000');
  url.searchParams.set('city', city);
  if (down === path) url.searchParams.set('simulateDown','true');
  try {
    const response = await fetch(url, {signal: AbortSignal.timeout(3000)});
    if (!response.ok) throw new Error(`${supplier}: HTTP ${response.status}`);
    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(h => h && typeof h.name === 'string' && h.name.trim() && typeof h.price === 'number' && Number.isFinite(h.price) && h.price >= 0 && typeof h.commissionPct === 'number' && h.city === city)) throw new Error('Invalid supplier payload');
    log.info('Supplier fetched', {supplier, city, count: data.length});
    return data as Hotel[];
  } catch (error) { log.warn('Supplier request failed', {supplier, city, error: String(error)}); throw error; }
}
export async function storeAndFilter(key: string, offers: Offer[], min?: number, max?: number): Promise<Offer[]> {
  const redis = createClient({url: process.env.REDIS_URL || 'redis://localhost:6379', socket:{connectTimeout:3000,reconnectStrategy:false}});
  redis.on('error', error => log.error('Redis error', {error:String(error)}));
  await redis.connect();
  try {
    const tx = redis.multi().del(key);
    if (offers.length) tx.zAdd(key, offers.map(o=>({score:o.price,value:JSON.stringify(o)}))).expire(key, 300);
    await tx.exec();
    const rows = await redis.zRangeByScore(key, min ?? '-inf', max ?? '+inf');
    return rows.map(row=>JSON.parse(row) as Offer);
  } finally { await redis.quit(); }
}
