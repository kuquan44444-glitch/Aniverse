import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../deploy/pages-worker.js';

test('Pages Worker home and detail keep public metadata envelope and partial cache policy',async()=>{
 const oldFetch=globalThis.fetch,oldCaches=globalThis.caches;
 const record={mal_id:62435,title:'Fixture',type:'TV',rating:'PG-13',approved:true,episodes:12};
 const calls=[],stored=[];
 globalThis.fetch=async u=>{
  calls.push(new URL(u));
  const url=calls.at(-1);
  if(url.searchParams.get('filter')==='upcoming')return new Response('',{status:503});
  return Response.json({data:url.pathname.endsWith('/full')?record:url.pathname.endsWith('/genres/anime')?[{name:'Action',mal_id:1}]:[record]});
 };
 globalThis.caches={default:{match:async()=>undefined,put:async(r)=>stored.push(r.url)}};
 try{
  const req=path=>new Request('https://animevn.pages.dev'+path);
  const ctx={waitUntil:()=>{}};
  const response=await worker.fetch(req('/api/anime/getdata'),{},ctx);
  assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
  const {data:{data}}=await response.json();assert.equal(data.partial,true);
  assert.equal(data.spotlightAnimes[0].id,'tenrai-62435');assert.equal(data.officialAnimes.length,1);
  assert.deepEqual(data.topUpcomingAnimes,[]);assert.equal(calls.length,10);assert.deepEqual(stored,[]);
  const detail=await worker.fetch(req('/api/anime/animedata/tenrai-62435'),{},ctx);
  assert.equal(detail.status,200);assert.equal((await detail.json()).data.data.anime.info.id,'tenrai-62435');
  assert.equal(calls.length,11);
 }finally{globalThis.fetch=oldFetch;if(oldCaches===undefined)delete globalThis.caches;else globalThis.caches=oldCaches;}
});
