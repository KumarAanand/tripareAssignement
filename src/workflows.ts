import { proxyActivities, log, workflowInfo } from '@temporalio/workflow';
import { ApplicationFailure } from '@temporalio/workflow';
import type * as activities from './activities';
import { bestOffers, type Supplier } from './model';
const {fetchSupplier, storeAndFilter} = proxyActivities<typeof activities>({startToCloseTimeout:'10 seconds',scheduleToCloseTimeout:'35 seconds',retry:{maximumAttempts:3,initialInterval:'1 second'}});
export async function hotelWorkflow(city:string,min?:number,max?:number,down?:string) {
  const suppliers: Supplier[] = ['Supplier A','Supplier B'];
  const results = await Promise.allSettled(suppliers.map(s=>fetchSupplier(s,city,down)));
  const groups = results.flatMap((r,i)=>r.status==='fulfilled'?[{supplier:suppliers[i],hotels:r.value}]:[]);
  if (!groups.length) throw ApplicationFailure.nonRetryable('Both suppliers unavailable','SUPPLIERS_UNAVAILABLE');
  const partial = groups.length !== suppliers.length;
  if (partial) log.warn('Returning partial supplier results',{city});
  const offers = bestOffers(groups);
  const key = `hotels:${city}:${workflowInfo().workflowId}`;
  return {offers:await storeAndFilter(key,offers,min,max),partial};
}
