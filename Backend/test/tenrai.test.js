import test from 'node:test';
import assert from 'node:assert/strict';
import {createTenrai,normalizeTenraiCard,normalizeTenraiDetail,officialWatchLinks} from '../services/tenrai.js';
const record={mal_id:523,title:'Totoro',title_english:'My Neighbor Totoro',title_japanese:'となりのトトロ',images:{jpg:{image_url:'https://example.invalid/cover.jpg'}},type:'Movie',rating:'G - All Ages',episodes:1,status:'Finished Airing',synopsis:'Sample',score:8,approved:true,genres:[{name:'Fantasy',mal_id:10}],streaming:[{name:'Netflix',url:'https://www.netflix.com/title/123'},{name:'Invalid',url:'https://netflix.com.evil.invalid/abc'}]};
const json=data=>Response.json(data);
const fixture=(options={})=>{let clock=10000,calls=[];let fetchImpl=async url=>{calls.push(url);const p=url.pathname;
 if(p.endsWith('/genres/anime'))return json({data:[{name:'Fantasy',mal_id:10},{name:'Hentai',mal_id:12}]});
 if(p.endsWith('/full'))return json({data:record});
 if(p.endsWith('/producers'))return json({data:[{mal_id:21,titles:[{title:'Studio Ghibli'}]}]});
 return json({data:[record],pagination:{has_next_page:true}});
 };return {api:createTenrai({fetchImpl,now:()=>clock,wait:async n=>{clock+=n},...options}),calls};};
test('normalize preserves actual metadata and never invents subtitles or streams',()=>{const c=normalizeTenraiCard(record);assert.equal(c.id,'tenrai-523');assert.equal(c.type,'Phim lẻ');assert.equal(c.totalEpisodes,1);assert.deepEqual(c.episodes,{});assert.equal(c.metadataOnly,true);assert.equal(normalizeTenraiCard({...record,rating:'R+ - Mild Nudity'}),null);assert.equal(normalizeTenraiCard({...record,genres:[{name:'Ecchi'}]}),null);});
test('watch links strictly HTTPS allowlist and no direct stream proxy',()=>{const d=normalizeTenraiDetail(record);assert.deepEqual(d.officialWatchLinks,[{name:'Netflix',url:'https://www.netflix.com/title/123'}]);assert.deepEqual(officialWatchLinks([{url:'https://netflix.com.evil.invalid/'},{url:'http://netflix.com'},{url:'https://abc@netflix.com/'},{url:'https://www.youtube.com/watch?v=foo'}]),[]);});
test('search/filter encodes query and applies actual supported filters',async()=>{const {api,calls}=fixture();const a=await api.search('Film & search',{genres:'Fantasy',type:'Movie',status:'finished-airing',sort:'score'});const u=calls.at(-1);assert.equal(u.searchParams.get('q'),'Film & search');assert.equal(u.searchParams.get('genres'),'10');assert.equal(u.searchParams.get('type'),'movie');assert.equal(u.searchParams.get('status'),'complete');assert.equal(u.searchParams.get('order_by'),'score');assert.ok(u.searchParams.has('sfw-strict'));assert.equal(a.animes.length,1);assert.equal(a.hasNextPage,true);});
test('home all sections use actual API results and deduplicate hero',async()=>{const {api,calls}=fixture();const home=await api.home();assert.equal(home.source,'tenrai');assert.equal(home.partial,false);assert.equal(home.spotlightAnimes.length,1);assert.equal(home.top10Animes.ranked.length,1);assert.deepEqual(home.genres,['Fantasy']);assert.equal(calls.length,10);});
test('detail, categories, genres, producer and pagination',async()=>{const {api,calls}=fixture();assert.equal((await api.detail('tenrai-523')).anime.info.totalEpisodes,1);await api.category('top-airing',2);assert.equal(calls.at(-1).searchParams.get('page'),'2');await api.genre('Fantasy',1);assert.equal(calls.at(-1).searchParams.get('genres'),'10');await api.producer('Studio-Ghibli',1);assert.equal(calls.at(-1).searchParams.get('producers'),'21');await assert.rejects(()=>api.detail('legacy-id'),e=>e.status===404);await assert.rejects(()=>api.category('subbed-anime',1),e=>e.status===404);});
test('cache coalesces concurrently requested metadata',async()=>{const {api,calls}=fixture();await Promise.all([api.detail('tenrai-523'),api.detail('tenrai-523')]);await api.detail('tenrai-523');assert.equal(calls.length,1);});
test('HTML, network and rate-limit failures handled without fallback proxy',async()=>{for(const response of [new Response('<html/>',{headers:{'content-type':'text/html'}}),new Response('',{status:429})]){const {api}=fixture({fetchImpl:async()=>response});await assert.rejects(()=>api.search('hello'),e=>[429,502].includes(e.status));}});

test('JustWatch tracking link unwraps validated official target only',()=>{const good='https://click.justwatch.com/a?r='+encodeURIComponent('https://www.netflix.com/title/123')+'&uct_country=US';const bad='https://click.justwatch.com/a?r='+encodeURIComponent('https://netflix.com.evil.invalid/');assert.deepEqual(officialWatchLinks([{name:'Netflix',url:good},{name:'bad',url:bad}]),[{name:'Netflix',url:'https://www.netflix.com/title/123',region:'US'}]);});

test('home publishes hero and official row before delayed sections, final envelope remains compatible',async()=>{
 let release;const gate=new Promise(r=>release=r);
 const progress=[];
 const {api}=fixture({fetchImpl:async url=>{
  if(url.searchParams.get('order_by')==='members_gained_7d')return json({data:[record]});
  if(url.searchParams.has('ids'))return json({data:[{...record,mal_id:62435}]});
  await gate;
  return json({data:url.pathname.endsWith('/genres/anime')?[{name:'Fantasy',mal_id:10}]:[record]});
 }});
 let ready;const firstRows=new Promise(r=>ready=r);
 const result=api.home({onProgress:(data,section)=>{
  progress.push(section);
  if(data.spotlightAnimes.length&&data.officialAnimes.length)ready(data);
 }});
 const early=await firstRows;
 assert.deepEqual(progress,['trendingAnimes','official']);
 assert.equal(early.spotlightAnimes.length,1);
 assert.equal(early.officialAnimes[0].id,'tenrai-62435');
 assert.equal(early.mostPopularAnimes.length,0);
 release();
 const finished=await result;
 assert.equal(progress.length,10);assert.equal(finished.mostPopularAnimes.length,1);
 assert.deepEqual(finished.genres,['Fantasy']);
});

test('detail jumps ahead of queued Home work while respecting the 350ms start spacing',async()=>{
 let clock=10000,release,entered;
 const waiting=new Promise(r=>entered=r);
 let gated=true;
 const calls=[];
 const api=createTenrai({now:()=>clock,wait:async n=>{
  if(gated){gated=false;entered();await new Promise(r=>release=r);}
  clock+=n;
 },fetchImpl:async url=>{calls.push({path:url.pathname,time:clock});
  return json({data:url.pathname.endsWith('/full')?record:url.pathname.endsWith('/genres/anime')?[]:[record]});
 }});
 const home=api.home();await waiting;
 const detail=api.detail('tenrai-523');release();
 await Promise.all([home,detail]);
 assert.equal(calls.length,11);assert.equal(calls[1].path,'/v1/anime/523/full');
 for(let i=1;i<calls.length;i++)assert.ok(calls[i].time-calls[i-1].time>=350);
});

test('genre menu can load alone and shares cache with Home',async()=>{
 const {api,calls}=fixture();
 assert.deepEqual(await api.genreNames(),['Fantasy']);
 assert.equal(calls.length,1);assert.equal(calls[0].pathname,'/v1/genres/anime');
 await api.home();await api.genreNames();
 assert.equal(calls.filter(u=>u.pathname==='/v1/genres/anime').length,1);
 assert.equal(calls.length,10);
});

test('Home refresh retains only failed sections (including hero and individual top10 lists), then recovers',async()=>{
 let clock=10000,round=0;
 const calls=[];
 const api=createTenrai({now:()=>clock,wait:async n=>{clock+=n},fetchImpl:async url=>{
  const p=url.searchParams,filter=p.get('filter'),order=p.get('order_by');
  const section=p.has('ids')?'official':url.pathname.endsWith('/genres/anime')?'genres':filter||order||'ranked';
  calls.push(section);
  if(round===1&&['members_gained_7d','bypopularity','ranked'].includes(section))return new Response('',{status:500});
  if(round===2&&section==='members_gained_7d')return new Response('',{status:429,headers:{'retry-after':'1'}});
  if(section==='genres')return json({data:[{name:'Fantasy',mal_id:10}]});
  if(section==='official')return json({data:[{...record,mal_id:62435}]});
  if(round===1&&section==='upcoming')return json({data:[]});
  return json({data:[{...record,title_english:section+' '+round}]});
 }});
 const initial=await api.home();
 assert.equal(initial.partial,false);assert.equal(calls.length,10);
 clock+=301000;round=1;
 const partial=await api.home({previous:initial});
 assert.equal(partial.partial,true);
 assert.deepEqual(partial.trendingAnimes,initial.trendingAnimes);
 assert.deepEqual(partial.spotlightAnimes,initial.spotlightAnimes);
 assert.deepEqual(partial.mostPopularAnimes,initial.mostPopularAnimes);
 assert.deepEqual(partial.top10Animes.popular,initial.top10Animes.popular);
 assert.deepEqual(partial.top10Animes.ranked,initial.top10Animes.ranked);
 assert.notDeepEqual(partial.top10Animes.favorite,initial.top10Animes.favorite);
 assert.notDeepEqual(partial.latestEpisodeAnimes,initial.latestEpisodeAnimes);
 assert.deepEqual(partial.topUpcomingAnimes,[],'a successful empty response must replace the old row');
 clock+=31000;round=2;
 const before=calls.length;
 const limited=await api.home({previous:partial});
 assert.equal(limited.partial,true);
 assert.deepEqual(limited.spotlightAnimes,partial.spotlightAnimes);
 assert.deepEqual(limited.trendingAnimes,partial.trendingAnimes);
 assert.deepEqual(limited.top10Animes.ranked,partial.top10Animes.ranked);
 assert.ok(calls.length>before);
 clock+=31000;round=3;
 const recovered=await api.home({previous:limited});
 assert.equal(recovered.partial,false);
 assert.equal(recovered.trendingAnimes[0].name,'members_gained_7d 3');
 assert.equal(recovered.top10Animes.ranked[0].name,'ranked 3');
 assert.equal(recovered.top10Animes.favorite[0].name,'favorite 1','fresh successful cache remains valid');
});

test('one failed Home source does not freeze successful rows; even a full later outage retains the snapshot',async()=>{
 let clock=10000,round=0;
 const api=createTenrai({now:()=>clock,wait:async n=>{clock+=n},fetchImpl:async url=>{
  const p=url.searchParams;
  if(round===2||round===1&&p.get('filter')==='upcoming')return new Response('',{status:500});
  if(url.pathname.endsWith('/genres/anime'))return json({data:[{name:'Genre '+round,mal_id:10}]});
  if(p.has('ids'))return json({data:[{...record,mal_id:62435}]});
  return json({data:[{...record,title_english:'round '+round}]});
 }});
 const first=await api.home();
 clock+=301000;round=1;
 const partial=await api.home({previous:first});
 assert.equal(partial.partial,true);
 assert.deepEqual(partial.topUpcomingAnimes,first.topUpcomingAnimes);
 assert.notDeepEqual(partial.spotlightAnimes,first.spotlightAnimes);
 assert.notDeepEqual(partial.top10Animes.ranked,first.top10Animes.ranked);
 assert.deepEqual(partial.genres,['Genre 1']);
 clock+=301000;round=2;
 const outage=await api.home({previous:partial});
 assert.deepEqual(outage,partial);
 await assert.rejects(()=>api.home(),e=>e.status===502,'cold load still reports an outage without a prior snapshot');
});

test('search validates page and preserves all supported filters, separate suggestion limit',async()=>{
 const {api,calls}=fixture();
 const filters={genres:'Fantasy',type:'Movie',status:'finished-airing',sort:'score'};
 await api.search('Totoro',filters,20,2);
 const u=calls.at(-1);assert.equal(u.searchParams.get('page'),'2');assert.equal(u.searchParams.get('genres'),'10');assert.equal(u.searchParams.get('type'),'movie');assert.equal(u.searchParams.get('order_by'),'score');
 await api.search('Totoro',{},5);assert.equal(calls.at(-1).searchParams.get('limit'),'5');assert.equal(calls.at(-1).searchParams.get('page'),'1');
 for(const page of [0,-1,1.5,20001,'bad'])await assert.rejects(()=>api.search('Totoro',{},20,page),e=>e.status===400);
});

test('strict-SFW related/recommended real compact entries dedupe and reject manga, self, unsafe and malformed',async()=>{
 const entry={mal_id:7,type:'anime',name:'Actual relation',media_type:'TV',images:{jpg:{image_url:'https://example.invalid/real.jpg'}}};
 const rec={mal_id:8,title:'Actual recommendation',images:entry.images};
 const {api,calls}=fixture({fetchImpl:async url=>{
  calls.push(url);
  if(url.pathname.endsWith('/full'))return json({data:{...record,relations:[{relation:'Sequel',entry:[entry,entry,{...entry,mal_id:523},{...entry,mal_id:9,type:'manga'},{...entry,mal_id:10,rating:'Rx'},{...entry,mal_id:11,name:''}]}]}});
  return json({data:[{entry:rec},{entry:rec},{entry:{...rec,mal_id:523}},{entry:{...rec,mal_id:12,genres:[{name:'Ecchi'}]}},{entry:{...rec,mal_id:13,title:''}},{entry:{...rec,mal_id:14,type:'manga'}},{}]});
 }});
 const detail=await api.detail('tenrai-523');
 assert.deepEqual(detail.relatedAnimes.map(v=>[v.id,v.name]),[['tenrai-7','Actual relation']]);
 assert.equal(detail.relatedAnimes[0].poster,'https://example.invalid/real.jpg');
 assert.ok(calls[0].searchParams.has('sfw-strict'));assert.deepEqual(detail.recommendedAnimes,[]);
 const recommended=await api.recommendations('tenrai-523');assert.deepEqual(recommended.map(v=>[v.id,v.name]),[['tenrai-8','Actual recommendation']]);
 assert.ok(calls.at(-1).pathname.endsWith('/523/recommendations'));assert.ok(calls.at(-1).searchParams.has('sfw-strict'));
 await assert.rejects(()=>api.recommendations('legacy-id'),e=>e.status===404);
});

test('recommendations failure stays optional, malformed response rejects, valid empty stays empty',async()=>{
 for(const response of [new Response('',{status:503}),json({data:{bad:true}})]){
  const {api}=fixture({fetchImpl:async()=>response});await assert.rejects(()=>api.recommendations('tenrai-523'),e=>e.status===502);
 }
 const {api}=fixture({fetchImpl:async()=>json({data:[]})});assert.deepEqual(await api.recommendations('tenrai-523'),[]);
});
