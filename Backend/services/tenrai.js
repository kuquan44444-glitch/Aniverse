import {officialMalIds,getOfficialSeries} from './official-episode-catalog.js';
// Public Tenrai catalog adapter; links out only to recognized licensed services.
const BASE = 'https://api.tenrai.org/v1/';
const ID = /^tenrai-([1-9][0-9]{0,9})$/;
export const isTenraiId = value => ID.test(String(value));
const text = x => typeof x === 'string' ? x.trim() : '';
const key = x => text(x).toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
const array = x => Array.isArray(x) ? x : [];
const safeURL = x => { try {const u = new URL(x);return u.protocol === 'https:' && !u.username && !u.password ? u : null;} catch {return null;} };
const blockedGenres = new Set(['hentai','erotica','ecchi']);
const safeAnime = x => x && Number.isSafeInteger(x.mal_id) && x.mal_id > 0 && x.approved !== false &&
  !/^(?:R\+|Rx)(?:\s|$|-)/i.test(text(x.rating)) &&
  !array(x.genres).concat(array(x.explicit_genres)).some(g => blockedGenres.has(key(g?.name)));
const typeNames = {tv:'Phim bộ',movie:'Phim lẻ',ova:'OVA',ona:'ONA',special:'Tập đặc biệt',music:'Video âm nhạc'};
const statusNames = {'currently airing':'Đang chiếu','finished airing':'Đã hoàn thành','not yet aired':'Sắp chiếu'};
const officialHosts = ['crunchyroll.com','netflix.com','primevideo.com','disneyplus.com','hulu.com','iq.com','bilibili.tv','hidive.com','tv.apple.com','play.google.com','max.com','hbomax.com','catchplay.com','rakuten.tv','tubitv.com','plex.tv','fandango.com','vudu.com','youtube.com'];
export function officialWatchLinks(links) {
 const seen=new Set();
 return array(links).flatMap(link => {
  let u=safeURL(link?.url);
  let region;
  // Tenrai lists JustWatch redirect URLs; unwrap only this exact known format,
  // then validate the destination without following the tracker.
  if(u?.hostname==='click.justwatch.com' && u.pathname==='/a' && !u.port) {
    const country=u.searchParams.get('uct_country');
    if(/^[A-Za-z]{2}$/.test(country||''))region=country.toUpperCase();
    u=safeURL(u.searchParams.get('r'));
  }
  if(!u || u.port || seen.has(u.href) || !officialHosts.some(h => u.hostname===h || u.hostname.endsWith('.'+h))) return [];
  // YouTube links in metadata are accepted only if listed as licensed streaming by the catalog;
  // never extract videos, proxy media, or bypass region restrictions.
  if (u.hostname.endsWith('youtube.com')) return []; // channel licensing must be verified separately
  seen.add(u.href);return [{name:text(link.name)||u.hostname,url:u.href,...(region?{region}:{})}];
 });
}
export function normalizeTenraiCard(x) {
 if(!safeAnime(x)) return null;
 const image=x.images?.webp || x.images?.jpg || {};
 return {id:'tenrai-'+x.mal_id,name:text(x.title_english)||text(x.title)||text(x.title_japanese)||'Chưa có tên',
  poster:safeURL(image.large_image_url || image.image_url)?.href || '/anime-placeholder.svg',
  description:text(x.synopsis)||'Chưa có nội dung giới thiệu.',type:typeNames[key(x.type)]||text(x.type),
  episodes:{},totalEpisodes:Number.isInteger(x.episodes)?x.episodes:null,rating:text(x.rating),
  score:typeof x.score === 'number'?x.score:null,metadataOnly:true,source:'tenrai',
  moreInfo:[x.year || '',typeNames[key(x.type)]||text(x.type),statusNames[key(x.status)]||text(x.status)]};
}
// Related/recommended entries are the compact cards returned by strict-SFW
// endpoints. Accept only anime IDs and actual titles, never construct playback.
function compactCards(entries,selfId) {
 const seen=new Set([selfId]);
 return array(entries).flatMap(entry=>{
  const title=text(entry?.title)||text(entry?.name);
  if(!title||key(entry?.type)==='manga'||seen.has(entry?.mal_id))return [];
  const card=normalizeTenraiCard({...entry,title,type:entry.media_type||''});
  if(!card)return [];
  seen.add(entry.mal_id);return [card];
 });
}
export function normalizeTenraiDetail(x) {
 const c=normalizeTenraiCard(x);if(!c) throw new CatalogError(404,'Không có thông tin anime phù hợp.');
 const names=v=>array(v).map(a=>text(a.name)).filter(Boolean);
 return {metadataOnly:true,source:'tenrai',officialWatchLinks:officialWatchLinks(x.streaming),
  anime:{info:{...c,stats:{rating:c.rating,episodes:{},score:c.score},status:statusNames[key(x.status)]||text(x.status),
    durationMinutes:null,duration:text(x.duration),promotionalVideos:[],charactersVoiceActors:[]},
    moreInfo:{studios:names(x.studios).join(', '),genres:names(x.genres),producers:names(x.producers)}},
  seasons:[],relatedAnimes:compactCards(array(x.relations).flatMap(r=>array(r?.entry).filter(e=>key(e?.type)==='anime')),x.mal_id),recommendedAnimes:[]};
}
export class CatalogError extends Error {constructor(status,message){super(message);this.status=status;}}
const listResult = x=>({animes:array(x.data).map(normalizeTenraiCard).filter(Boolean),hasNextPage:x.pagination?.has_next_page===true});
const categoryParams = {
 'most-favorite':{order_by:'favorites',sort:'desc'},'most-popular':{order_by:'members',sort:'desc'},
 'recently-updated':{order_by:'added',sort:'desc'},'recently-added':{order_by:'added',sort:'desc'},
 'top-upcoming':{status:'upcoming',order_by:'members',sort:'desc'},'top-airing':{status:'airing',order_by:'score',sort:'desc'},
 'movie':{type:'movie'},special:{type:'special'},ova:{type:'ova'},ona:{type:'ona'},tv:{type:'tv'},
 completed:{status:'complete',order_by:'end_date',sort:'desc'}
};
const paramsKey=x=>key(x).replace(/ /g,'-');
const pageNumber=x=>{const n=Number(x);if(!Number.isInteger(n)||n<1||n>20000) throw new CatalogError(400,'Trang không hợp lệ.');return n;};
export function createTenrai({fetchImpl=globalThis.fetch, now=Date.now, wait=ms=>new Promise(r=>setTimeout(r,ms))}={}) {
 const cache=new Map(),inflight=new Map(),pending=[];let recent=[],lastStart=-Infinity,retryAt=0,draining=false;
 // Keep the same provider limits, but choose the next start at the slot boundary.
 // A detail request arriving while Home waits jumps ahead of unstarted Home work.
 async function drain(){
  if(draining)return;
  draining=true;
  try{
   while(pending.length){
    const delay=Math.max(0,350-(now()-lastStart));
    if(delay&&now()>=retryAt)await wait(delay);
    pending.sort((a,b)=>b.priority-a.priority);
    const job=pending.shift(),current=now();
    if(current<retryAt){job.reject(new CatalogError(429,'Tenrai đang giới hạn truy cập.'));continue;}
    recent=recent.filter(n=>current-n<60000);
    if(recent.length>=100){job.reject(new CatalogError(429,'Nguồn dữ liệu đang bận.'));continue;}
    recent.push(current);lastStart=current;job.resolve();
    await Promise.resolve();
   }
  }catch(error){for(const job of pending.splice(0))job.reject(error);}
  finally{draining=false;}
 }
 function startRequest(k,priority){
  return new Promise((resolve,reject)=>{pending.push({k,priority,resolve,reject});queueMicrotask(()=>void drain());});
 }
 async function request(path,params={},priority=1) {
  const url=new URL(path,BASE);url.search=new URLSearchParams(params);
  const k=url.href, hit=cache.get(k),t=now();if(hit&&hit.expires>t)return hit.data;
  if(inflight.has(k)){
   const queued=pending.find(job=>job.k===k);
   if(queued)queued.priority=Math.max(priority,queued.priority);
   return inflight.get(k);
  }
  const task=(async()=>{
    await startRequest(k,priority);
    let response;try{response=await fetchImpl(url,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(9000)});}catch{throw new CatalogError(502,'Chưa kết nối được Tenrai.');}
    if(response.status===429){retryAt=now()+Math.max(1000,(Number(response.headers.get('retry-after'))||10)*1000);throw new CatalogError(429,'Tenrai đang giới hạn truy cập.');}
    if(response.status===404)throw new CatalogError(404,'Không tìm thấy anime.');
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw new CatalogError(502,'Tenrai chưa trả dữ liệu hợp lệ.');
    let data;try{data=await response.json();}catch{throw new CatalogError(502,'Không đọc được dữ liệu Tenrai.');}
    if(!data||!Object.hasOwn(data,'data'))throw new CatalogError(502,'Thiếu dữ liệu anime.');
    if(cache.size>=250)cache.delete(cache.keys().next().value);cache.set(k,{data,expires:now()+300000});return data;
  })();inflight.set(k,task);try{return await task;}finally{inflight.delete(k);}
 }
 const animeList = async (params={},priority=1) => listResult(await request('anime',{'sfw-strict':'',limit:20,...params},priority));
 const top = async(params={},priority=1)=>listResult(await request('top/anime',{'sfw-strict':'',limit:20,...params},priority));
 async function genres(priority=1){const result=await request('genres/anime',{filter:'genres'},priority);return array(result.data).filter(g=>Number.isInteger(g.mal_id)&&text(g.name)&&!blockedGenres.has(key(g.name)));}
 async function getGenre(name){const g=(await genres()).find(v=>key(v.name)===key(name));if(!g)throw new CatalogError(404,'Không tìm thấy thể loại.');return String(g.mal_id);}
 async function search(q,filters={},limit=20,page=1){
  const query=text(q);if(!query||query.length>150)throw new CatalogError(400,'Nhập tên anime từ 1 đến 150 ký tự.');
  const params={q:query,limit,page:pageNumber(page)}, applied={};
  const f=filters||{};
  const type=categoryParams[paramsKey(f.type)];if(type){Object.assign(params,type);applied.type=f.type;}
  const sortMap={'recently-added':['added','desc'],score:['score','desc'],popularity:['members','desc'],date:['start_date','desc'],title:['title','asc']};
  if(sortMap[f.sort]){[params.order_by,params.sort]=sortMap[f.sort];applied.sort=f.sort;}
  if(['spring','summer','fall','winter'].includes(f.season)){params.season=f.season;applied.season=f.season;}
  const status={'finished-airing':'complete','currently-airing':'airing','not-yet-aired':'upcoming'};
  if(status[f.status]){params.status=status[f.status];applied.status=f.status;}
  const rated={'g':'g','pg':'pg','pg-13':'pg13','r':'r17'};if(rated[f.rated]){params.rating=rated[f.rated];applied.rated=f.rated;}
  const scores={good:{min_score:7},'very-good':{min_score:8},bad:{max_score:5}};if(scores[f.score]){Object.assign(params,scores[f.score]);applied.score=f.score;}
  for(const d of ['start_date','end_date'])if(/^\d{4}(-\d{2}){0,2}$/.test(f[d]||'')){params[d]=f[d];applied[d]=f[d];}
  if(text(f.genres)){params.genres=await getGenre(f.genres);applied.genres=f.genres;}
  return {...await animeList(params),searchFilters:applied};
 }
 async function detail(id){const m=ID.exec(String(id));if(!m)throw new CatalogError(404,'Mã anime cũ không còn khả dụng.');const x=await request('anime/'+m[1]+'/full',{'sfw-strict':''},2);if(String(x.data?.mal_id)!==m[1])throw new CatalogError(502,'Mã anime không khớp.');return normalizeTenraiDetail(x.data);}
 async function recommendations(id){
  const m=ID.exec(String(id));if(!m)throw new CatalogError(404,'Mã anime không hợp lệ.');
  const result=await request('anime/'+m[1]+'/recommendations',{'sfw-strict':''});
  if(!Array.isArray(result.data))throw new CatalogError(502,'Dữ liệu đề xuất không hợp lệ.');
  return compactCards(result.data.map(item=>item?.entry),Number(m[1])).slice(0,20);
 }
 async function category(name,page){const params=categoryParams[paramsKey(name)];if(!params)throw new CatalogError(404,'Danh mục này chưa được nguồn mới hỗ trợ.');return animeList({...params,page:pageNumber(page)});}
 async function genre(name,page){return animeList({genres:await getGenre(name),page:pageNumber(page)});}
 async function producer(name,page){
  const result=await request('producers',{q:text(name).replace(/-/g,' '),limit:10});
  const p=array(result.data).find(v=>array(v.titles).some(a=>key(a.title)===key(name))||key(v.name)===key(name));
  if(!p||!Number.isInteger(p.mal_id))throw new CatalogError(404,'Không tìm thấy nhà sản xuất.');
  return {...await animeList({producers:p.mal_id,page:pageNumber(page)}),producerName:text(name).replace(/-/g,' ')};
 }
 async function home({onProgress,previous}={}){
  // Hero and verified catalog are scheduled first; other sections publish independently.
  const calls={trendingAnimes:animeList({order_by:'members_gained_7d',sort:'desc'},0),official:animeList({ids:officialMalIds.join(','),limit:officialMalIds.length},0),recent:animeList({order_by:'added',sort:'desc'},0),upcoming:top({filter:'upcoming'},0),airing:top({filter:'airing'},0),popular:top({filter:'bypopularity'},0),favorite:top({filter:'favorite'},0),completed:animeList({status:'complete',order_by:'end_date',sort:'desc'},0),ranked:top({},0),genres:genres(0)};
  const entries=Object.entries(calls),out=Object.fromEntries(entries.map(([k])=>[k,[]]));
  // The browser passes its last completed snapshot. Never extend the upstream
  // request cache on failures, and never substitute stale data for a valid empty result.
  const fallback={trendingAnimes:previous?.trendingAnimes,official:previous?.officialAnimes,recent:previous?.latestEpisodeAnimes,upcoming:previous?.topUpcomingAnimes,airing:previous?.topAiringAnimes,popular:previous?.mostPopularAnimes,favorite:previous?.mostFavoriteAnimes,completed:previous?.latestCompletedAnimes,ranked:previous?.top10Animes?.ranked,genres:previous?.genres};
  const failed=new Set();
  const snapshot=()=>{
   const rebuiltSpotlight=[...new Map([...out.trendingAnimes,...out.airing,...out.popular,...out.ranked].map(x=>[x.id,x])).values()].slice(0,10);
   // Hero depends on four sources. If any fails, keep the last complete
   // displayed hero, while independent successful rows still update.
   const spotlight=array(previous?.spotlightAnimes).length&&['trendingAnimes','airing','popular','ranked'].some(k=>failed.has(k))?previous.spotlightAnimes:rebuiltSpotlight;
   return {source:'tenrai',partial:failed.size>0,officialAnimes:out.official.filter(x=>getOfficialSeries(x.id)).map(x=>({...x,name:getOfficialSeries(x.id).title})),spotlightAnimes:spotlight,trendingAnimes:out.trendingAnimes,latestEpisodeAnimes:out.recent,topUpcomingAnimes:out.upcoming,topAiringAnimes:out.airing,mostPopularAnimes:out.popular,mostFavoriteAnimes:out.favorite,latestCompletedAnimes:out.completed,top10Animes:{ranked:out.ranked.slice(0,10),popular:out.popular.slice(0,10),favorite:out.favorite.slice(0,10)},genres:out.genres};
  };
  await Promise.all(entries.map(async([k,p])=>{
   try{const value=await p;out[k]=k==='genres'?value.map(g=>g.name):value.animes;}catch{failed.add(k);out[k]=array(fallback[k]);}
   onProgress?.(snapshot(),k,!failed.has(k));
  }));
  if(!previous&&!out.popular.length&&!out.airing.length&&!out.trendingAnimes.length&&!out.ranked.length)throw new CatalogError(502,'Chưa tải được danh mục anime.');
  return snapshot();
 }
 return {search,detail,recommendations,category,genre,producer,home,genreNames:async()=> (await genres()).map(g=>g.name)};

}
const api=createTenrai();
export async function catalogResponse(res, task) {
 try{res.json({success:true,data:{data:await task()}});}catch(e){res.status(e instanceof CatalogError?e.status:502).json({success:false,message:e instanceof CatalogError?e.message:'Không tải được dữ liệu anime.'});}
}
export const tenraiHome=(req,res)=>catalogResponse(res,()=>api.home());
export const tenraiSearch=(req,res)=>catalogResponse(res,()=>api.search(req.query.q,req.query,20,req.query.page??1));
export const tenraiSuggest=(req,res)=>catalogResponse(res,async()=>({suggestions:(await api.search(req.query.q,{},5)).animes}));
export const tenraiDetail=(req,res)=>catalogResponse(res,()=>api.detail(req.params.id));
export const tenraiCategory=(req,res)=>catalogResponse(res,()=>api.category(req.params.name,req.params.page));
export const tenraiGenre=(req,res)=>catalogResponse(res,()=>api.genre(req.params.name,req.params.page));
export const tenraiProducer=(req,res)=>catalogResponse(res,()=>api.producer(req.params.name,req.params.page));
