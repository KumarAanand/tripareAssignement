import express from 'express';
import { Client, Connection } from '@temporalio/client';
import { randomUUID } from 'node:crypto';
import type { Hotel } from './model';
import type { hotelWorkflow } from './workflows';
const app=express();
const data: Record<string,Hotel[]> = {
 supplierA:[{hotelId:'a1',name:'Holtin',price:6000,city:'delhi',commissionPct:10},{hotelId:'a2',name:'Radison',price:5900,city:'delhi',commissionPct:13},{hotelId:'a3',name:'Lotus',price:4200,city:'delhi',commissionPct:12}],
 supplierB:[{hotelId:'b1',name:'Holtin',price:5340,city:'delhi',commissionPct:20},{hotelId:'b2',name:'Radison',price:6500,city:'delhi',commissionPct:15},{hotelId:'b3',name:'Palace',price:8000,city:'delhi',commissionPct:11}]
};
for(const supplier of Object.keys(data)) app.get(`/${supplier}/hotels`,(req,res)=>{
 if(req.query.simulateDown==='true') return res.status(503).json({error:'Simulated supplier outage'});
 const city=typeof req.query.city==='string'?req.query.city.trim().toLowerCase():undefined;
 return res.json(data[supplier].filter(h=>!city||h.city===city));
});
function price(value:unknown):number|undefined {
 if(value===undefined)return undefined;
 if(typeof value!=='string'||!/^\d+(\.\d+)?$/.test(value)||!Number.isFinite(Number(value)))throw new Error('Price must be a non-negative finite number');
 return Number(value);
}
let client:Client;
app.get('/api/hotels',async(req,res)=>{
 const city=typeof req.query.city==='string'?req.query.city.trim().toLowerCase():'';
 if(!city||city.length>100)return res.status(400).json({error:'Valid city is required'});
 let min:number|undefined,max:number|undefined;
 try {min=price(req.query.minPrice);max=price(req.query.maxPrice);if(min!==undefined&&max!==undefined&&min>max)throw new Error('minPrice must not exceed maxPrice');}
 catch(e){return res.status(400).json({error:(e as Error).message});}
 const down=req.query.simulateDown;
 if(down!==undefined&&down!=='supplierA'&&down!=='supplierB')return res.status(400).json({error:'Invalid simulateDown'});
 try {
 const result=await client.workflow.execute<typeof hotelWorkflow>('hotelWorkflow',{taskQueue:'hotel-offers',workflowId:randomUUID(),args:[city,min,max,down as string | undefined],workflowExecutionTimeout:'90 seconds'});
 res.set('X-Partial-Results',String(result.partial));return res.json(result.offers);
 }catch(e){console.error('Workflow failed',e);return res.status(503).json({error:'Hotel offers temporarily unavailable'});}
});
app.get('/health',async(_req,res)=>{
 const base=process.env.SUPPLIER_BASE_URL||'http://localhost:3000';
 const statuses=await Promise.all(['supplierA','supplierB'].map(async s=>{try{return [s,(await fetch(`${base}/${s}/hotels`,{signal:AbortSignal.timeout(2000)})).ok?'up':'down'];}catch{return [s,'down'];}}));
 const healthy=statuses.every(s=>s[1]==='up');res.status(healthy?200:503).json({status:healthy?'up':'degraded',suppliers:Object.fromEntries(statuses)});
});
async function main(){const connection=await Connection.connect({address:process.env.TEMPORAL_ADDRESS||'localhost:7233'});client=new Client({connection});const server=app.listen(Number(process.env.PORT||3000),()=>console.log('API listening'));for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>{void connection.close();}));}
main().catch(e=>{console.error(e);process.exitCode=1;});
