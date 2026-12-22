import {createTenrai,catalogResponse} from '../Backend/services/tenrai.js';
import {handleD1Api} from '../Backend/services/d1-account.js';
import {listOfficialEpisodes} from '../Backend/services/youtube-official.js';
import {getOfficialSeries} from '../Backend/services/official-episode-catalog.js';
const reply=(value,status=200,cache=false)=>Response.json(value,{status,headers:{'Cache-Control':cache?'public, max-age=120, s-maxage=300':'no-store','X-Content-Type-Options':'nosniff'}});
const routes=[
 [ /^\/api\/anime\/getdata$/,(api,req)=>api.home(),[]],
 [ /^\/api\/anime\/tenrai\/search$/,(api,req)=>api.search(req.query.q,req.query,20,req.query.page??1),[]],
 [ /^\/api\/anime\/tenrai\/suggest$/,async(api,req)=>({suggestions:(await api.search(req.query.q,{},5)).animes}),[]],
 [ /^\/api\/anime\/animedata\/([^/]+)$/,(api,req)=>api.detail(req.params.id),['id']],
 [ /^\/api\/anime\/category\/([^/]+)\/([^/]+)$/,(api,req)=>api.category(req.params.name,req.params.page),['name','page']],
 [ /^\/api\/anime\/genre\/([^/]+)\/([^/]+)$/,(api,req)=>api.genre(req.params.name,req.params.page),['name','page']],
 [ /^\/api\/anime\/producer\/([^/]+)\/([^/]+)$/,(api,req)=>api.producer(req.params.name,req.params.page),['name','page']],
];
export default {async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
 const accountResponse=await handleD1Api(request,env);
 if(accountResponse)return accountResponse;
 if(request.method!=='GET')return reply({success:false,message:'Chưa cấu hình backend tài khoản hoặc chức năng này không hỗ trợ.'},503);
 const official = /^\/api\/anime\/official-episodes\/(tenrai-[1-9][0-9]{0,9})$/.exec(url.pathname);
 if(official){
  const id=official[1];if(!getOfficialSeries(id))return reply({episodes:[],automatic:false},200);
  // Canonical cache key excludes user-supplied query strings; only 3 fixed mappings consume quota.
  const cacheKey=new Request(url.origin+'/api/anime/official-episodes/'+id+'?catalog=playlist-v2');
  try{const hit=await caches.default.match(cacheKey);if(hit)return hit;}catch{}
  const result=await listOfficialEpisodes(id,{apiKey:env.YOUTUBE_API_KEY});
  const response=Response.json(result,{headers:{'Cache-Control':result.automatic?'public, max-age=600, s-maxage=21600':'public, max-age=120, s-maxage=600','X-Content-Type-Options':'nosniff'}});
  try{ctx.waitUntil(caches.default.put(cacheKey,response.clone()));}catch{}
  return response;
 }
 if(/^\/api\/anime\/(episodes|proxy-stream|animapper)/.test(url.pathname))return reply({success:false,message:'Nguồn phát cũ đã ngừng hoạt động hoặc chưa khả dụng.'},410);
 for(const [regex,handler,keys] of routes){
  const m=regex.exec(url.pathname);if(!m)continue;
  let params;try{params=Object.fromEntries(keys.map((k,i)=>[k,decodeURIComponent(m[i+1])]));}catch{return reply({success:false,message:'Đường dẫn không hợp lệ.'},400);}
  const query=Object.fromEntries(url.searchParams);
  let status=200,result;
  const res={status(n){status=n;return this;},json(x){result=x;return this;}};
  const cacheable = !/\/tenrai\/(search|suggest)$/.test(url.pathname);
  const cacheKey = new Request(url.href);
  if(cacheable){try{const hit=await caches.default.match(cacheKey);if(hit)return hit;}catch{}}
  const api=createTenrai();
  await catalogResponse(res,()=>handler(api,{params,query}));
  const response=reply(result,status,cacheable&&status===200&&result?.success===true&&result?.data?.data?.partial!==true);
  if(cacheable&&response.headers.get('Cache-Control')?.startsWith('public')){try{ctx.waitUntil(caches.default.put(cacheKey,response.clone()));}catch{}}
  return response;
 }
 return reply({success:false,message:'Chưa cấu hình backend cho chức năng này.'},503);
}};
