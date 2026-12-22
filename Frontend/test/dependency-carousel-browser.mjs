import assert from 'node:assert/strict';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const anime={mal_id:62435,title:'Fixture',rating:'PG-13',type:'TV',approved:true,episodes:12,synopsis:'Fixture'};
const list=Array.from({length:20},(_,i)=>({...anime,mal_id:62435+i,title:'Anime '+i}));
const rows=['official-anime','popular','latests','upcomings','airing','trending','favorite','completed'];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const width of [390,1365]){
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390,isMobile:width===390,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin==='https://api.tenrai.org'){
    const data=u.pathname.endsWith('/full')?{...anime,mal_id:Number(u.pathname.split('/')[3])}:u.pathname.includes('/genres/anime')?[{mal_id:1,name:'Action'}]:u.searchParams.has('ids')?[anime,{...anime,mal_id:63347},{...anime,mal_id:5114}]:list;
    return r.fulfill({json:{data,pagination:{has_next_page:false}},headers:{'access-control-allow-origin':'*'}});
   }
   if(u.origin===base)return r.continue();return r.abort();
  });
  await page.goto(base+'/');
  await page.waitForFunction(()=>document.querySelectorAll('.swiper').length===8);
  await wait(800);
  const cdp=width===390?await page.context().newCDPSession(page):null;
  const report=[];
  for(const id of rows){
   const swiper=page.locator('#'+id+' .swiper');
   await swiper.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await wait(700);
   const before=await swiper.evaluate(el=>({idx:el.swiper.realIndex,slideWidth:Math.round(el.querySelector('.swiper-slide').getBoundingClientRect().width),gap:el.swiper.params.spaceBetween,ratio:el.swiper.params.touchRatio,loop:el.swiper.params.loop,running:el.swiper.autoplay.running,count:el.swiper.slides.length}));
   assert.equal(before.running,false);assert.equal(before.ratio,1);assert.equal(before.loop,id!=='official-anime');
   assert.equal(before.slideWidth,width===390?140:270);assert.equal(before.gap,30);assert.equal(before.count,id==='official-anime'?3:20);
   // Exercise every live instance: a finite row that fits must remain locked.
   // Input gestures are checked separately on the first visible carousel.
   await swiper.evaluate(el=>el.swiper.slideNext(0));
   const after=await swiper.evaluate(el=>({idx:el.swiper.realIndex,translate:el.swiper.translate}));
   if(id==='official-anime'&&width===1365){
    assert.equal(after.idx,before.idx,id+' fitting row stays still');assert.equal(await swiper.evaluate(el=>el.swiper.isLocked),true);
   }else assert.notEqual(after.idx,before.idx,id+' next should change the slide');
   await swiper.evaluate(el=>el.swiper.slidePrev(0));
   assert.equal(await swiper.evaluate(el=>el.swiper.realIndex),before.idx,id+' prev should return');
   if(id==='popular'){
    await wait(500);
    const target=await swiper.evaluate((el,mobile)=>{
     const b=el.getBoundingClientRect();
     const ys=[.4,.55,.25].map(f=>Math.round(Math.max(120,Math.min(740,b.y+b.height*f))));
     const xs=mobile?[.74,.68,.82].map(f=>Math.round(b.x+b.width*f)):Array.from({length:Math.floor(b.width/2)},(_,i)=>Math.round(b.left)+2*i).filter(x=>x>b.left+500&&x<b.right-60);
     for(const y of ys)for(const x of xs){
      const hit=document.elementFromPoint(x,y);
      if(hit?.closest('.swiper')===el&&(mobile||(!hit.closest('.swiper-slide')&&hit.closest('.swiper-wrapper'))))return {x,y};
     }
     return null;
    },width===390);
    assert.ok(target,id+' visible gesture target');
    const {x,y}=target,dx=width===390?155:320;
    if(cdp){
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
     for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-dx*i/8,y}]});await wait(25);}
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
     await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-dx,y,{steps:12});await page.mouse.up();
    }
    await wait(750);
    assert.notEqual(await swiper.evaluate(el=>el.swiper.realIndex),before.idx,id+' input gesture should change the slide');
   }
   assert.equal(page.url(),base+'/','carousel interaction must not navigate to detail');
   report.push({id,slides:before.count,width:before.slideWidth,index:after.idx});
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  // With normal motion, only the visible carousel may run autoplay.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#popular .swiper').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.mouse.move(1,1);
  await page.waitForFunction(()=>document.querySelector('#popular .swiper').swiper.autoplay.running);
  await page.locator('#home').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForFunction(()=>!document.querySelector('#popular .swiper').swiper.autoplay.running);
  assert.equal(errors.length,0,JSON.stringify(errors));
  console.log(width+': 8 carousels next/prev, width/gap, finite/loop, reduced-motion, autoplay visibility; 1 real input gesture; '+JSON.stringify(report));
  await page.close();
 }
}finally{await browser.close();}
