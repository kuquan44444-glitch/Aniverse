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
