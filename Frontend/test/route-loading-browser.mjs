import assert from 'node:assert/strict';
import {verifiedEpisodes} from '../../Backend/services/official-episode-catalog.js';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const anime={mal_id:62435,title:'Fixture',rating:'PG-13',type:'TV',approved:true,episodes:12,synopsis:'Fixture',streaming:[{name:'Netflix',url:'https://www.netflix.com/title/123'},{name:'Bad',url:'https://netflix.example.invalid/watch/123'}]};
const list=Array.from({length:20},(_,i)=>({...anime,mal_id:62435+i,title:'Anime '+i}));
const isHome=u=>u.origin==='https://api.tenrai.org'&&!u.pathname.endsWith('/full')&&!u.searchParams.has('q')&&!u.searchParams.has('page');
async function setup(width,held=false,refresh=null){
 const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390,isMobile:width===390});
 const calls=[],errors=[];let release;
 const gate=new Promise(r=>release=r);
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const now=Date.now;window.__auditOffset=0;Date.now=()=>now()+window.__auditOffset;});
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());calls.push(u);
  if(u.origin==='https://api.tenrai.org'){
   const ids=u.searchParams.get('ids'),hero=u.searchParams.get('order_by')==='members_gained_7d',genres=u.pathname.includes('/genres/anime');
   if(held&&isHome(u)&&!ids&&!hero)await gate;
   const section=hero?'hero':ids?'official':genres?'genres':u.searchParams.get('filter')||u.searchParams.get('order_by')||'ranked';
   if(refresh&&isHome(u)&&refresh.round===1&&['hero','bypopularity','ranked'].includes(section))
    return r.fulfill({status:500,json:{error:'fixture'},headers:{'access-control-allow-origin':'*'}});
   const offset=['hero','bypopularity','ranked','airing','favorite','added','upcoming','end_date'].indexOf(section)*100;
   const rows=refresh?list.map((item,i)=>({...item,mal_id:item.mal_id+offset,title:section+' round '+refresh.round+' item '+i})):list;
   const data=u.pathname.endsWith('/full')?{...anime,mal_id:Number(u.pathname.split('/')[3])}:genres?[{mal_id:1,name:'Action'}]:ids?[anime,{...anime,mal_id:63347},{...anime,mal_id:5114}]:refresh?.round===1&&section==='upcoming'?[]:rows;
   return r.fulfill({json:{data,pagination:{has_next_page:false}},headers:{'access-control-allow-origin':'*'}});
  }
  if(u.pathname.startsWith('/api/anime/official-episodes/'))return r.fulfill({json:{episodes:verifiedEpisodes(u.pathname.split('/').at(-1)),automatic:false}});
  if(u.pathname.startsWith('/api/anime/episodes'))return r.fulfill({status:410,json:{success:false,message:'Nguồn phát cũ không còn khả dụng'}});
  // The player subscribes to the official JS API for guests too; serve JS, not iframe HTML.
  if(u.origin==='https://www.youtube.com'&&u.pathname==='/iframe_api')return r.fulfill({contentType:'application/javascript',body:"window.YT={PlayerState:{PLAYING:1},Player:function(node,opts){this.destroy=()=>node.remove();opts.events.onReady?.({target:{getPlayerState:()=>-1}});}};window.onYouTubeIframeAPIReady?.();"});
  if(u.origin==='https://www.youtube.com')return r.fulfill({body:'<html>player fixture</html>',contentType:'text/html'});
  if(u.origin===base)return r.continue();return r.abort();
 });
 return {page,calls,errors,release};
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const homeCount=calls=>calls.filter(isHome).length;
const assertNoLegacy=calls=>{
 assert.equal(calls.filter(u=>/\/assets\/Episodes-.*\.js$/.test(u.pathname)).length,0);
 assert.equal(calls.filter(u=>/^\/api\/anime\/episodes/.test(u.pathname)).length,0);
};
try{
 for(const width of [390,1365]){
  {
   const {page:p,calls,errors}=await setup(width);
   await p.goto(base+'/episodes/tenrai-62435');
   await p.locator('#official-episodes iframe').waitFor();await delay(1200);
   assert.equal(homeCount(calls),0,'direct watch must not fetch Home');
   assert.equal(calls.filter(u=>u.pathname.endsWith('/full')).length,1);
   assertNoLegacy(calls);
   // The genres menu remains usable even when Home was never mounted.
   if(width===390)await p.getByRole('button',{name:'Mở hoặc đóng menu'}).click();
   const genre=p.getByRole('button',{name:'Thể loại',exact:true}).filter({visible:true}).first();
   if(width===390)await genre.click();else await genre.hover();
   await p.getByRole('link',{name:'Hành động',exact:true}).filter({visible:true}).waitFor();
   assert.equal(homeCount(calls),1);assert.ok(calls.some(u=>u.pathname==='/v1/genres/anime'));
   assert.equal(errors.length,0,JSON.stringify(errors));
   console.log(width+': direct watch 0 Home requests; genre menu 1 independent request');await p.close();
  }
  {
   const {page:p,calls,errors}=await setup(width);
   await p.goto(base+'/episodes/tenrai-23');
   await p.getByText('Nguồn phát cũ không còn khả dụng',{exact:false}).waitFor();
   await p.getByRole('link',{name:'Netflix',exact:true}).waitFor();
   assert.equal(await p.getByRole('link',{name:'Bad'}).count(),0);
   assert.equal(homeCount(calls),0);assertNoLegacy(calls);assert.equal(await p.locator('iframe').count(),0);
   await p.getByRole('link',{name:'Quay lại thông tin anime'}).click();await p.waitForURL('**/anime/tenrai-23');
   await p.getByRole('button',{name:'CHƯA CÓ NGUỒN PHÁT',exact:true}).filter({visible:true}).waitFor();
   assert.equal(errors.length,0,JSON.stringify(errors));
   console.log(width+': unsupported Tenrai route 0 Home, 0 legacy chunk/API; verified-service link only and return to detail');await p.close();
  }
  {
   const {page:p,calls,errors}=await setup(width);
   await p.goto(base+'/search');
   await p.getByRole('button',{name:'Bộ lọc'}).press('Enter'); // Avoid legacy autofocus/blur pointer reflow; exercise filter data, not Phase 5 UX.
   await p.getByRole('heading',{name:'Bộ lọc tìm kiếm'}).waitFor();
   await delay(500);
   assert.equal(homeCount(calls),1);
   const dropdown=p.locator('[aria-haspopup=listbox]').first();
   await dropdown.press('Enter');await p.getByRole('option',{name:'Hành động',exact:true}).waitFor();
   assert.equal(errors.length,0,JSON.stringify(errors));
   console.log(width+': search filter cold route loads only genre catalog');await p.close();
  }
  {
   const {page:p,calls,errors,release}=await setup(width,true);
   await p.goto(base+'/',{waitUntil:'domcontentloaded'});
   try{
    await p.getByRole('button',{name:'Xem thông tin',exact:true}).first().waitFor({timeout:5000});
    await p.locator('#official-anime').waitFor({timeout:5000});
    assert.equal(await p.locator('#popular').count(),0);
    console.log(width+': hero and verified row visible before delayed sections');
   }finally{release();}
   await p.locator('#completed').waitFor({timeout:15000});
   await p.waitForFunction(()=>document.querySelectorAll('.swiper').length>=8);
   await delay(1200);
   assert.equal(homeCount(calls),10);
   const card=p.locator('#popular a[href^="/anime/"]').first();
   await card.scrollIntoViewIfNeeded();await delay(400);
   const y=await p.evaluate(()=>scrollY);
   assert.ok(y>0);
   const href=await card.getAttribute('href');
   await card.evaluate(el=>el.click());await p.waitForURL('**'+href);await p.locator('[data-playback-page=true]').waitFor();await delay(500);
   await p.goBack();await p.waitForURL(base+'/');await delay(1000);
   assert.equal(homeCount(calls),10,'Back within TTL must not refetch Home');
   const restored=await p.evaluate(()=>scrollY);assert.ok(Math.abs(restored-y)<=8,JSON.stringify({target:y,restored}));
   // Advance only the fixture clock to cross the 5-minute TTL.
   await p.evaluate(()=>{window.__auditOffset=301000;});
   const card2=p.locator('#popular a[href^="/anime/"]').first();await card2.evaluate(el=>el.click());await p.waitForURL('**'+href);await p.locator('[data-playback-page=true]').waitFor();
   await p.goBack();await p.waitForURL(base+'/');await p.locator('#popular').waitFor();
   for(let i=0;i<60&&homeCount(calls)<20;i++)await delay(150);
   assert.equal(homeCount(calls),20,'expired Home should refresh');
   assert.equal(errors.length,0,JSON.stringify(errors));
   console.log(width+': all Home rows rendered; Back 0 repeated requests/scroll restored; expired TTL refreshes 10');await p.close();
  }
  {
   // A partial refresh must not erase previously successful rows. Simulate
   // both TTL boundaries without waiting five minutes or hitting live Tenrai.
   const refresh={round:0};
   const {page:p,calls,errors}=await setup(width,false,refresh);
   await p.goto(base+'/');
   await p.locator('#completed').waitFor();
   await p.locator('#top10 [id="0"] h3').first().waitFor();
   await p.waitForFunction(()=>document.querySelectorAll('.swiper').length>=8);
   await delay(1000);
   assert.equal(homeCount(calls),10);
   const rowText=(id)=>p.locator(id).innerText();
   assert.match(await rowText('#home h1'),/hero round 0/);
   const card=p.locator('#popular a[href^="/anime/"]').first();
   const href=await card.getAttribute('href');
   await card.evaluate(el=>el.click());await p.waitForURL('**'+href);
   await p.locator('[data-playback-page=true]').waitFor();
   refresh.round=1;
   await p.evaluate(()=>{window.__auditOffset=301000;});
   await p.goBack();await p.waitForURL(base+'/');
   await p.locator('#latests').getByText('added round 1 item 0',{exact:true}).first().waitFor({state:'attached',timeout:15000});
   assert.equal(homeCount(calls),20);
   assert.match(await rowText('#home h1'),/hero round 0/);
   assert.match(await rowText('#popular'),/bypopularity round 0/);
   assert.match(await rowText('#top10 [id="0"]'),/ranked round 0/);
   assert.match(await rowText('#top10 [id="1"]'),/bypopularity round 0/);
   assert.match(await rowText('#top10 [id="2"]'),/favorite round 1/);
   assert.equal(await p.locator('#upcomings').count(),0,'successful empty row disappears');
   await delay(700);assert.equal(homeCount(calls),20,'no immediate retry');
   refresh.round=2;
   if(width===390){
    await p.evaluate(()=>{window.__auditOffset+=31000;document.dispatchEvent(new Event('visibilitychange'));});
   }else{
    const after=p.locator('#popular a[href^="/anime/"]').first();
    const afterHref=await after.getAttribute('href');
    await after.evaluate(el=>el.click());await p.waitForURL('**'+afterHref);
    await p.locator('[data-playback-page=true]').waitFor();
    await p.evaluate(()=>{window.__auditOffset+=31000;document.dispatchEvent(new Event('visibilitychange'));});
    await delay(600);assert.equal(homeCount(calls),20,'no Home retry away from Home');
    await p.goBack();await p.waitForURL(base+'/');
   }
   await p.locator('#home h1').filter({hasText:'hero round 2'}).waitFor({timeout:15000});
   assert.match(await rowText('#popular'),/bypopularity round 2/);
   assert.match(await rowText('#top10 [id="0"]'),/ranked round 2/);
   assert.match(await rowText('#top10 [id="2"]'),/favorite round 1/);
   assert.equal(homeCount(calls),23,'retry only expired failed source requests');
   assert.equal(errors.length,0,JSON.stringify(errors));
   console.log(width+': TTL refresh retains failed hero/popular/ranked, updates successful rows, clears valid empty row; PARTIAL_TTL retries 3 failed sources');await p.close();
  }
  {
   // Regression: progressive responses during the exit animation previously
   // mounted new Home sections, preventing AnimatePresence from finishing.
   const {page:p,errors,release}=await setup(width,true);
   await p.goto(base+'/',{waitUntil:'domcontentloaded'});
   try{
    const watch=p.getByRole('button',{name:'Xem thông tin',exact:true}).first();
    await watch.waitFor({timeout:5000});await watch.click();
    await p.waitForURL('**/anime/tenrai-62435');
    await p.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).waitFor({timeout:10000});
   }finally{release();}
   await delay(1500);assert.equal(await p.locator('#home').count(),0);assert.equal(errors.length,0,JSON.stringify(errors));
   console.log(width+': early Home navigation finishes before delayed rows; late responses do not remount Home');await p.close();
  }
 }
}finally{await browser.close();}
