import assert from 'node:assert/strict';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const baseline=process.env.BASELINE==='1';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const anime={mal_id:62435,title:'Fixture',rating:'PG-13',type:'TV',approved:true,episodes:12,synopsis:'Fixture'};
const list=Array.from({length:20},(_,i)=>({...anime,mal_id:62435+i,title:'Anime '+i}));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function setup(width,reducedMotion='reduce',small=false){
 const page=await browser.newPage({viewport:{width,height:850},reducedMotion});
 const requests=[],errors=[],warnings=[],history=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='warning')warnings.push(m.text());});
 await page.addInitScript(()=>localStorage.setItem('user',JSON.stringify({id:'fixture',username:'Fixture',token:'fixture-credential'})));
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());requests.push(u);
  if(u.origin==='https://api.tenrai.org'){
   const key=u.searchParams.get('filter')||u.searchParams.get('order_by')||u.searchParams.get('status');
   const counts={bypopularity:2,added:4,upcoming:5,airing:6};
   const data=u.pathname.endsWith('/full')?{...anime,mal_id:Number(u.pathname.split('/')[3])}:u.pathname.includes('/genres/anime')?[{mal_id:1,name:'Action'}]:u.pathname.endsWith('/producers')?[{mal_id:99,titles:[{title:'Fixture Studio'}]}]:u.searchParams.has('ids')?[anime,{...anime,mal_id:63347},{...anime,mal_id:5114}]:small&&counts[key]?list.slice(0,counts[key]):list;
   return r.fulfill({json:{data,pagination:{has_next_page:false}},headers:{'access-control-allow-origin':'*'}});
  }
  if(u.pathname==='/api/ai/history'){
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization'}});
   history.push(r.request().method());return r.fulfill({json:{messages:[{id:'fixture-message',role:'assistant',content:'Lịch sử mẫu',timestamp:'2026-12-22T00:00:00Z'}]},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization'}});
  }
  if(u.pathname.startsWith('/api/'))return r.fulfill({json:{history:[],favorites:[],watchlist:[],success:true},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization'}});
  if(u.origin===base)return r.continue();return r.abort();
 });
 return {page,requests,errors,warnings,history};
}
const names=req=>req.filter(u=>u.origin===base&&u.pathname.endsWith('.js')).map(u=>u.pathname.split('/').at(-1));
const countChunk=(req,chunk)=>names(req).filter(n=>n.startsWith(chunk+'-')).length;
try{
 for(const width of [390,1365]){
  const {page:p,requests,errors,history}=await setup(width);
  await p.goto(base+'/');await p.waitForFunction(()=>document.querySelectorAll('.swiper').length===8);
  await pause(400);
  const cards=await p.locator('#official-anime .swiper-slide').count();
  const tenor=requests.filter(u=>u.hostname==='tenor.com').length;
  const first={cards,history:history.length,tenor,scripts:names(requests)};
  console.log(width+' initial '+JSON.stringify(first));
  if(baseline){assert.equal(cards,9);assert.ok(history.length>0);assert.equal(tenor,1);await p.close();continue;}
  assert.equal(cards,3);assert.equal(history.length,0);assert.equal(tenor,0);
  for(const c of ['AiChat','Search','Anime','Category','Genre','Producer','SparkleEffect'])assert.equal(countChunk(requests,c),0,c+' loaded early');
  await p.getByTitle('Trợ lý trò chuyện AI').click();await p.getByText('Ani-Bot',{exact:true}).waitFor();await p.getByText('Lịch sử mẫu',{exact:true}).waitFor();
  assert.equal(countChunk(requests,'AiChat'),1);assert.equal(history.length,1);
  const input=p.getByPlaceholder('Hỏi tôi bất cứ điều gì về anime...');await input.fill('Bản nháp');
  await p.getByTitle('Đóng',{exact:true}).click();await input.waitFor({state:'hidden'});await pause(200);assert.equal(history.length,1);
  await p.getByTitle('Trợ lý trò chuyện AI').click();await p.getByText('Lịch sử mẫu',{exact:true}).waitFor();assert.equal(await input.inputValue(),'Bản nháp');await p.getByTitle('Đóng',{exact:true}).click();
  assert.equal(countChunk(requests,'AiChat'),1);assert.equal(history.length,2);
  await p.locator('a[href="/search"]').filter({visible:true}).first().click();await p.waitForFunction(()=>location.pathname==='/search');await p.getByRole('button',{name:'Bộ lọc'}).waitFor();
  assert.equal(countChunk(requests,'Search'),1);assert.equal(countChunk(requests,'Anime'),0);
  await p.goto(base+'/anime/tenrai-62435');await p.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).first().waitFor();
  assert.ok(countChunk(requests,'Anime')>=1);
  assert.deepEqual(errors,[]);
  console.log(width+' chat lazy/history on open only/draft retained, lazy routes, tenor absent');
  await p.close();
 }
 if(!baseline){
  // Cold direct entry to each additional lazy route, with actual list data.
  for(const [path,chunk] of [['/category/movie','Category'],['/genre/action','Genre'],['/producer/fixture-studio','Producer']]){
   const {page:d,requests:dr,errors:de}=await setup(1365);
   await d.goto(base+path);
   await d.locator('a[href="/anime/tenrai-62435"]').first().waitFor();
   assert.equal(countChunk(dr,chunk),1);
   assert.equal(countChunk(dr,'AiChat'),0);
   assert.equal(countChunk(dr,'Anime'),0);
   assert.equal(dr.filter(u=>u.origin==='https://api.tenrai.org'&&u.pathname.endsWith('/anime')&&!u.searchParams.has('page')&&!u.pathname.includes('/genres/')).length,0);
   assert.deepEqual(de,[]);await d.close();
  }
  console.log('cold category/genre/producer route chunks and actual list rendering');
  const {page:p,requests,errors,warnings}=await setup(390,'reduce',true);
  await p.goto(base+'/');await p.waitForFunction(()=>document.querySelectorAll('.swiper').length===8);
  const rows=['official-anime','popular','latests','upcomings','airing'];
  const counts=[3,2,4,5,6];
  for(const width of [390,1365]){
   await p.setViewportSize({width,height:850});await pause(400);
   for(let i=0;i<rows.length;i++){
    const el=p.locator('#'+rows[i]+' .swiper');
    const state=await el.evaluate(e=>({count:e.swiper.slides.length,unique:new Set([...e.querySelectorAll('.swiper-slide a[href^="/anime/"]')].map(a=>a.getAttribute('href'))).size,loop:e.swiper.params.loop,locked:e.swiper.isLocked}));
    assert.equal(state.count,counts[i],rows[i]);assert.equal(state.unique,counts[i],rows[i]);assert.equal(state.loop,false,rows[i]);
    if(width===1365&&counts[i]===3)assert.equal(state.locked,true);
   }
  }
  assert.equal(warnings.filter(t=>t.includes('Swiper Loop Warning')).length,0);
  assert.equal(countChunk(requests,'SparkleEffect'),0);
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.waitForFunction(()=>window.tsParticles?.domItem(0)?.animationStatus===true);
  const config=await p.evaluate(()=>{const c=window.tsParticles.domItem(0);return {shape:c.actualOptions.particles.shape.type,quantity:c.actualOptions.interactivity.modes.push.quantity,fps:c.fpsLimit};});
  assert.equal(config.shape,'star');assert.equal(config.quantity,3);assert.equal(config.fps,60);
  await p.mouse.click(15,100);await p.waitForFunction(()=>window.tsParticles.domItem(0).particles.count>0);
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  await p.waitForFunction(()=>!window.tsParticles.domItem(0).animationStatus);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await p.waitForFunction(()=>!window.tsParticles.domItem(0).animationStatus&&getComputedStyle(window.tsParticles.domItem(0).canvas.element).visibility==='hidden');
  const held=await p.evaluate(()=>window.tsParticles.domItem(0).particles.count);
  await p.mouse.click(16,100);await pause(100);assert.equal(await p.evaluate(()=>window.tsParticles.domItem(0).particles.count),held);
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.waitForFunction(()=>window.tsParticles.domItem(0).animationStatus&&getComputedStyle(window.tsParticles.domItem(0).canvas.element).visibility==='visible');
  assert.equal(countChunk(requests,'SparkleEffect'),1);assert.deepEqual(errors,[]);
  console.log('2–6 unique finite cards across resize; particle click, 60fps stars, pause hidden/reduced, resume');
  await p.close();
 }
}finally{await browser.close();}
