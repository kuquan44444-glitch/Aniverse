import assert from 'node:assert/strict';
import {verifiedEpisodes} from '../../Backend/services/official-episode-catalog.js';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const anime={mal_id:5114,title:'Fullmetal Alchemist: Brotherhood',rating:'PG-13',type:'TV',approved:true,episodes:64,synopsis:'Fixture '.repeat(120),status:'Finished Airing'};
const list=Array.from({length:20},(_,i)=>({...anime,mal_id:5114+i,title:'Anime '+i}));
let count=0;
const pass=label=>{console.log('PASS '+label);count++;};
async function pageFor(width,mode){
 const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390,isMobile:width===390});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let homeGate,homeDone=new Promise(r=>homeGate=r);
 let catFailed=false,historyPosts=[];
 if(mode==='history')await page.addInitScript(()=>localStorage.setItem('user',JSON.stringify({id:'fixture',username:'Fixture',token:'test-credential'})));
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin==='https://api.tenrai.org'){
     if(u.pathname.endsWith('/full'))return r.fulfill({json:{data:{...anime,mal_id:Number(u.pathname.split('/')[3])}},headers:{'access-control-allow-origin':'*'}});
     if(mode==='home-fails'||mode==='normal'){await homeDone;if(mode==='home-fails')return r.fulfill({status:503,json:{},headers:{'access-control-allow-origin':'*'}});}
     const isCategory=u.searchParams.has('page');
     if(mode==='category'&&isCategory&&!catFailed){catFailed=true;return r.fulfill({status:503,json:{},headers:{'access-control-allow-origin':'*'}});}
     const data=u.pathname.includes('/genres/anime')?[{mal_id:1,name:'Action'}]:mode==='category'&&isCategory?[]:list;
     return r.fulfill({json:{data,pagination:{has_next_page:false}},headers:{'access-control-allow-origin':'*'}});
   }
   if(u.pathname.startsWith('/api/anime/official-episodes/'))return r.fulfill({json:{episodes:verifiedEpisodes(u.pathname.split('/').at(-1)),automatic:false}});
   if(u.pathname==='/api/userAnime/history'){
     if(r.request().method()==='POST'){const body=r.request().postDataJSON();historyPosts.push(body);return r.fulfill({json:{success:true,episodeData:{...body,_id:'fixture',watchedAt:new Date().toISOString()}}});}
     return r.fulfill({json:{success:true,history:historyPosts.map(x=>({...x,_id:'fixture',watchedAt:new Date().toISOString()}))}});
   }
   if(u.pathname==='/api/ai/history')return r.fulfill({json:{success:true,messages:[]}});
   if(u.origin==='https://www.youtube.com'){
     if(u.pathname==='/iframe_api')return r.fulfill({contentType:'application/javascript',body:"window.YT={PlayerState:{PLAYING:1},Player:function(node,opts){window.__ytEmit=(data)=>opts.events.onStateChange({data});this.destroy=()=>node.remove();}};window.onYouTubeIframeAPIReady?.();"});
     return r.fulfill({body:'<html><body><button onclick="this.innerText=\'Playing\'">Play</button></body></html>',contentType:'text/html'});
   }
   if(u.origin===base)return r.continue();
   return r.abort();
 });
 return {page,errors,homeGate,historyPosts};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const snap=p=>p.evaluate(()=>({y:Math.round(scrollY),h:document.documentElement.scrollHeight,iframe:!!document.querySelector('#official-episodes iframe'),top:Math.round(document.querySelector('#official-episodes')?.getBoundingClientRect().top||0)}));
const tap=async(p,loc)=>{
 const r=await loc.boundingBox();
 assert.ok(r&&r.y>=0&&r.y+r.height<=850,'target must already be visible '+JSON.stringify(r));
 await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
};
try{
 if(!process.env.HISTORY_ONLY)for(const mode of ['normal','home-fails']){
   const {page:p,errors,homeGate}=await pageFor(390,mode);
   await p.goto(base+'/anime/tenrai-5114');
   await p.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).first().click();
   await p.waitForURL('**/episodes/tenrai-5114/**');
   await p.locator('#official-episodes iframe').waitFor();
   await wait(300);
   await tap(p,p.frameLocator('#official-episodes iframe').getByText('Play',{exact:true}));
   const second=p.getByRole('button',{name:'Tập tiếp',exact:true});await second.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await wait(350);
   const before=await snap(p);
   await tap(p,second);
   await wait(600);
   const after=await snap(p);
   assert.equal(after.y,before.y,JSON.stringify({before,after}));
   assert.ok(after.iframe);
   homeGate();
   await wait(5200);
   const settled=await snap(p);
   assert.equal(settled.y,before.y,JSON.stringify({before,settled}));
   assert.ok(settled.iframe);
   assert.equal(await p.getByRole('alert').count(),0);
   assert.equal(errors.length,0,JSON.stringify(errors));
   pass(mode+' – player stays mounted at y='+before.y+' through touch + episode + home response');await p.close();
 }
 if(!process.env.HISTORY_ONLY)for(const width of [390,1365]){
   const {page:p,errors}=await pageFor(width,'home');
   await p.goto(base+'/');await p.waitForFunction(()=>document.querySelectorAll('.swiper').length>=8);await wait(800);
   const state=await p.evaluate(()=>({total:document.querySelectorAll('.swiper').length,running:[...document.querySelectorAll('.swiper')].filter(e=>e.swiper?.autoplay?.running).length,ratio:[...document.querySelectorAll('.swiper')].map(e=>e.swiper?.params.touchRatio),lazy:[...document.images].filter(x=>x.loading==='lazy').length,images:document.images.length,overflow:document.documentElement.scrollWidth>innerWidth}));
   assert.ok(state.total>=7);assert.ok(state.running<=2,JSON.stringify(state));assert.ok(state.ratio.every(x=>x===1));assert.ok(state.lazy>100);assert.equal(state.overflow,false);
   const firstCard=p.locator('.swiper a[href^="/anime/"]').first();
   await firstCard.scrollIntoViewIfNeeded();await wait(450);
   const target=await p.evaluate(()=>Math.round(scrollY));
   assert.ok(target>0);
   const link=await firstCard.getAttribute('href');
   await firstCard.evaluate(a=>a.click());
   await p.waitForURL('**'+link);await wait(500);
   await p.goBack();await p.waitForURL(base+'/');await wait(1200);
   assert.ok(Math.abs((await snap(p)).y-target)<=8,'Back did not restore scroll '+JSON.stringify({target,actual:await snap(p)}));
   assert.equal(errors.length,0,JSON.stringify(errors));
   pass(width+' – '+JSON.stringify(state)+'; back restored');await p.close();
 }
 if(!process.env.HISTORY_ONLY){const {page:cat,errors}=await pageFor(390,'category');
 await cat.goto(base+'/category/movie');await cat.getByText('Không tải được danh mục. Vui lòng thử lại.').waitFor();
 await cat.getByRole('button',{name:'Thử lại',exact:true}).click();await cat.getByText('Chưa có anime trong danh mục này.').waitFor();
 assert.equal(errors.length,0);pass('category error, retry and empty');await cat.close();}
 const {page:p,historyPosts}=await pageFor(390,'history');
 await p.goto(base+'/anime/tenrai-5114');await p.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).first().click();await p.waitForURL('**/episodes/tenrai-5114/**');
 await p.waitForFunction(()=>typeof window.__ytEmit==='function');assert.equal(historyPosts.length,0);
 await p.evaluate(()=>{window.__ytEmit(3);window.__ytEmit(5);});await wait(150);assert.equal(historyPosts.length,0);
 await p.evaluate(()=>{window.__ytEmit(1);window.__ytEmit(1);});await wait(400);assert.equal(historyPosts.length,1);assert.equal(historyPosts[0].episodeId,'36cI5h2gKM4');
 pass('history writes only on official playing event, once');
 await p.goto(base+'/');
 const historyCard=p.locator('#history').getByText('Tập 1',{exact:false}).first();
 await historyCard.waitFor({timeout:20000});await historyCard.click();
 await p.waitForURL('**/episodes/tenrai-5114/**');
 await p.locator('#official-episodes iframe').waitFor({timeout:20000});
 assert.match(await p.locator('#official-episodes iframe').getAttribute('src'),/36cI5h2gKM4/);
 pass('history resumes verified YouTube episode on dedicated watch route');await p.close();
 console.log(count+' browser regression groups passed');
}finally{await browser.close();}
