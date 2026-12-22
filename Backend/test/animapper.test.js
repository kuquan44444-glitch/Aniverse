import test from 'node:test';
import assert from 'node:assert/strict';
import { createAniMapper, normalizeCard, normalizeDetail, isAniMapperId, respondAniMapper } from '../services/animapper.js';
const record = { id:23, mediaType:'ANIME', titles:{vi:'Tên tiếng Việt',en:'English'}, descriptions:{vi:'Nội dung tiếng Việt'}, images:{coverLg:'https://example.invalid/poster.jpg'}, format:'TV', status:'FINISHED', totalUnits:12, unitDurationMin:24, genres:[{name:'Drama'}], streamingProviders:{UNVERIFIED:{providerMediaId:'never-return'}} };
const json = data => new Response(JSON.stringify(data), {headers:{'Content-Type':'application/json'}});
test('card preserves an isolated ID, prefers Vietnamese, excludes provider mapping', () => {
 const card=normalizeCard(record);
 assert.equal(card.id,'animapper-23'); assert.equal(card.name,'Tên tiếng Việt'); assert.equal(card.type,'Phim bộ');
 assert.equal(card.metadataOnly,true); assert.equal(card.streamingProviders,undefined);
 assert.equal(normalizeCard({...record,mediaType:'MANGA'}),null);
 assert.equal(normalizeCard({...record,images:{coverLg:'javascript:alert(1)'}}).poster,'/anime-placeholder.svg');
 assert.equal(isAniMapperId('animapper-23'),true); assert.equal(isAniMapperId('legacy-23'),false);
});
test('detail does not advertise unavailable playback',()=>{
 const detail=normalizeDetail(record); assert.equal(detail.metadataOnly,true);
 assert.equal(detail.anime.info.description,'Nội dung tiếng Việt');
 assert.equal(detail.anime.info.totalEpisodes,12);
 assert.equal(detail.anime.info.streamingProviders,undefined);
 assert.deepEqual(detail.anime.info.stats.episodes,{});
});
test('search URL encoding, request deduplication, cache expiration',async()=>{
 let calls=0, tick=1;
 const api=createAniMapper({ now:()=>tick,fetchImpl:async(url,options)=>{
  calls++; assert.equal(url.origin,'https://api.animapper.net'); assert.equal(url.pathname,'/api/v1/search'); assert.equal(url.searchParams.get('title'),'Tên & phim? #'); assert.equal(url.searchParams.get('mediaType'),'ANIME'); assert.equal(options.redirect,'error');
  return json({success:true,results:[record],total:1});
 }});
 const [a,b]=await Promise.all([api.search('Tên & phim? #'),api.search('Tên & phim? #')]); assert.equal(calls,1); assert.deepEqual(a,b);
 await api.search('Tên & phim? #'); assert.equal(calls,1);
 tick+=300001; await api.search('Tên & phim? #'); assert.equal(calls,2);
});
test('detail requests only numeric ID; mismatch is rejected',async()=>{
 const api=createAniMapper({fetchImpl:async(url)=>{assert.equal(url.pathname,'/api/v1/metadata');assert.equal(url.searchParams.get('id'),'23');return json({success:true,result:{...record,id:24}})}});
 await assert.rejects(()=>api.detail('animapper-23'),e=>e.status===502);
 await assert.rejects(()=>api.detail('animapper-23/unsafe'),e=>e.status===400);
});
test('HTML, malformed JSON, network error, bad query and rate limit',async()=>{
 for (const fetchImpl of [async()=>new Response('<html/>',{headers:{'content-type':'text/html'}}),async()=>new Response('{',{headers:{'content-type':'application/json'}}),async()=>{throw Error('internal')}]) {
  const api=createAniMapper({fetchImpl}); await assert.rejects(()=>api.search('test'),e=>e.status===502);
 }
 const api=createAniMapper({fetchImpl:async()=>new Response('',{status:429})});await assert.rejects(()=>api.search('test'),e=>e.status===429);await assert.rejects(()=>api.search(''),e=>e.status===400);
});
test('request budget is bounded',async()=>{
 let count=0;const api=createAniMapper({fetchImpl:async()=>{count++;return json({success:true,results:[]})}});
 for(let i=0;i<45;i++) await api.search('query'+i);
 await assert.rejects(()=>api.search('extra'),e=>e.status===429);assert.equal(count,45);
});
test('API envelope is compatible and errors have appropriate status',async()=>{
 let body,status=200;
 const res={json(x){body=x;return this},status(x){status=x;return this}};
 await respondAniMapper(res,()=>Promise.resolve({animes:[]}));assert.equal(status,200);assert.deepEqual(body,{success:true,data:{data:{animes:[]}}});
 await respondAniMapper(res,()=>Promise.reject(new Error('private')));assert.equal(status,502);assert.equal(body.message.includes('private'),false);
});
