import assert from 'node:assert/strict';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const anime={mal_id:62435,title:'Fixture',rating:'PG-13',type:'TV',approved:true,episodes:12,synopsis:'Fixture'};
const item=n=>({...anime,mal_id:n,title:'Film '+n});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let groups=0;
const pass=s=>{console.log('PASS '+s);groups++;};
async function fixture(width){
 const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width===390,isMobile:width===390});
 const state={calls:[],errors:[],p2Failures:0,hold:null,release:null,mode:'data'};
 p.on('pageerror',e=>state.errors.push(e.message));
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin==='https://api.tenrai.org'){
   const query=u.searchParams.get('q'),page=Number(u.searchParams.get('page')||1),limit=Number(u.searchParams.get('limit')||20);
   state.calls.push(u);
   const headers={'access-control-allow-origin':'*'};
   if(u.pathname.endsWith('/recommendations')){
    if(state.mode==='failed')return r.fulfill({status:503,json:{},headers});
    return r.fulfill({json:{data:state.mode==='empty'?[]:[{entry:{mal_id:5114,title:'Recommendation'}},{entry:{mal_id:63347,title:'Overlapping relation'}},{entry:{mal_id:62435,title:'Self'}},{entry:{mal_id:5114,title:'Duplicate'}},{entry:{mal_id:8888,title:'Unsafe',rating:'Rx'}}]},headers});
   }
   if(u.pathname.endsWith('/full')){
    const id=Number(u.pathname.split('/')[3]);
    return r.fulfill({json:{data:{...anime,mal_id:id,relations:state.mode==='data'?[{relation:'Sequel',entry:[{mal_id:63347,name:'Real relation',type:'anime'},{mal_id:63347,name:'Duplicate',type:'anime'},{mal_id:1234,name:'Manga',type:'manga'}]}]:[]}},headers});
   }
   if(u.pathname.includes('/genres/anime'))return r.fulfill({json:{data:[{mal_id:1,name:'Action'}]},headers});
   if(query&&limit===20){
    if(query==='Race'&&page===2){state.hold=new Promise(res=>state.release=res);await state.hold;}
    if(query==='Fixture'&&page===2&&state.p2Failures++===0)return r.fulfill({status:503,json:{},headers});
    const data=query==='New'?[item(50)]:query==='Race'?(page===1?[item(39)]:[item(40)]):page===1?[item(1),item(2),item(2)]:page===2?[item(2),item(3)]:page===3?[item(3)]:[item(4)];
    return r.fulfill({json:{data,pagination:{has_next_page:query==='New'?false:page<4}},headers});
   }
   return r.fulfill({json:{data:u.searchParams.has('ids')?[anime,{...anime,mal_id:63347},{...anime,mal_id:5114}]:Array.from({length:8},(_,i)=>item(62435+i)),pagination:{has_next_page:false}},headers});
  }
  if(u.pathname.startsWith('/api/anime/official-episodes/'))return r.fulfill({status:503,json:{}});
  if(u.origin===base)return r.continue();return r.abort();
 });
 return {p,state};
}
const resultLinks=p=>p.locator('a[href^="/anime/"]');
const expectCount=async(p,n)=>{await p.waitForFunction(n=>document.querySelectorAll('a[href^="/anime/"]').length===n,n);};
const idx=p=>p.evaluate(()=>({idx:history.state?.idx,length:history.length,y:Math.round(scrollY)}));
try{
 for(const width of [390,1365]){
  const {p,state}=await fixture(width);
  await p.goto(base+'/search');
  const input=p.getByPlaceholder('Tìm kiếm anime');
  await input.fill('Fixture');
  const filter=p.getByRole('button',{name:'Bộ lọc',exact:true});
  if(width===390)await filter.tap();else await filter.click();
  await p.getByRole('heading',{name:'Bộ lọc tìm kiếm'}).waitFor();
  await p.getByRole('button',{name:'Mọi thể loại',exact:true}).click();
  await p.getByRole('option',{name:'Hành động',exact:true}).click();
  await p.getByRole('button',{name:'Mọi loại phim',exact:true}).click();
  const movie=p.getByRole('option',{name:'Phim lẻ',exact:true});await movie.focus();await movie.press('Enter');
  await p.getByRole('button',{name:'Áp dụng',exact:true}).click();
  await p.getByRole('heading',{name:/Kết quả tìm kiếm/}).waitFor();await expectCount(p,2);
  await p.getByRole('button',{name:'Xem thêm',exact:true}).click();
  await p.getByRole('button',{name:'Thử tải thêm',exact:true}).waitFor();assert.equal(await resultLinks(p).count(),2);
  await p.getByRole('button',{name:'Thử tải thêm',exact:true}).click();await expectCount(p,3);
  await p.getByRole('button',{name:'Xem thêm',exact:true}).click();
  await p.getByRole('button',{name:'Xem thêm',exact:true}).waitFor();assert.equal(await resultLinks(p).count(),3);
  await p.getByRole('button',{name:'Xem thêm',exact:true}).click();await expectCount(p,4);
  assert.equal(await p.getByRole('button',{name:'Xem thêm',exact:true}).count(),0);
  const reqs=state.calls.filter(u=>u.searchParams.get('q')==='Fixture'&&u.searchParams.get('limit')==='20');
  assert.deepEqual(reqs.map(u=>u.searchParams.get('page')),['1','2','2','3','4']);
  for(const u of reqs){assert.equal(u.searchParams.get('genres'),'1');assert.equal(u.searchParams.get('type'),'movie');}
  assert.deepEqual(await resultLinks(p).evaluateAll(els=>els.map(e=>e.getAttribute('href'))),['/anime/tenrai-1','/anime/tenrai-2','/anime/tenrai-3','/anime/tenrai-4']);
  await p.getByRole('button',{name:'Xóa tất cả bộ lọc'}).click();await expectCount(p,2);
  const last=state.calls.filter(u=>u.searchParams.get('q')==='Fixture'&&u.searchParams.get('limit')==='20').at(-1);assert.equal(last.searchParams.get('page'),'1');assert.equal(last.searchParams.has('genres'),false);
  assert.deepEqual(state.errors,[]);
  pass(width+' first filter tap, keyboard option, page 2 retry, duplicates, duplicate-only page, filter preservation and reset');
  // Query change while page 2 is in progress: old response must not append.
  await input.fill('Race');await input.press('Enter');await expectCount(p,1);
  await p.getByRole('button',{name:'Xem thêm',exact:true}).click();
  for(let i=0;!state.release&&i<40;i++)await pause(100);
  assert.ok(state.release);
  await input.fill('New');await input.press('Enter');
  await p.locator('a[href="/anime/tenrai-50"]').waitFor();state.release();await pause(300);
  assert.deepEqual(await resultLinks(p).evaluateAll(els=>els.map(e=>e.getAttribute('href'))),['/anime/tenrai-50']);
  pass(width+' late previous search page cannot overwrite new query');
  await p.goto(base+'/anime/tenrai-62435');
  await p.getByRole('heading',{name:/Liên quan/}).waitFor();await p.getByRole('heading',{name:/Đề xuất/}).waitFor();
  assert.equal(await p.locator('a[href="/anime/tenrai-63347"]').count(),1);
  assert.equal(await p.locator('a[href="/anime/tenrai-5114"]').count(),1);
  assert.equal(await p.locator('a[href="/anime/tenrai-1234"],a[href="/anime/tenrai-8888"]').count(),0);
  assert.ok(state.calls.some(u=>u.pathname.endsWith('/recommendations')&&u.searchParams.has('sfw-strict')));
  state.mode='failed';await p.goto(base+'/anime/tenrai-123');await p.getByRole('button',{name:'CHƯA CÓ NGUỒN PHÁT',exact:true}).filter({visible:true}).first().waitFor();await pause(700);
  assert.equal(await p.getByRole('heading',{name:/Liên quan|Đề xuất/}).count(),0);
  state.mode='empty';await p.goto(base+'/anime/tenrai-124');await p.getByRole('button',{name:'CHƯA CÓ NGUỒN PHÁT',exact:true}).filter({visible:true}).first().waitFor();await pause(600);
  assert.equal(await p.getByRole('heading',{name:/Liên quan|Đề xuất/}).count(),0);
  pass(width+' actual relation/recommendation ids only, SFW, duplicate filtering, empty/error headings hidden');
  await p.close();
 }
 const {p,state}=await fixture(1365);
 await p.goto(base+'/');await p.waitForFunction(()=>document.querySelectorAll('.swiper').length===8);
 assert.equal(await p.getByRole('button',{name:'',exact:true}).filter({visible:true}).count(),0);
 assert.equal(await p.getByRole('link',{name:'',exact:true}).filter({visible:true}).count(),0);
 assert.equal(await p.locator('a[href="#"],a[href*="phero"]').count(),0);
 await p.getByRole('button',{name:'Đăng nhập',exact:true}).click();await p.getByPlaceholder('Email',{exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'',exact:true}).filter({visible:true}).count(),0);
 await p.getByRole('button',{name:'Đóng đăng nhập'}).click();await p.getByPlaceholder('Email',{exact:true}).waitFor({state:'hidden'});
 pass('home/login no unnamed visible buttons or links; owner-hidden social/legal');
 await p.getByRole('link',{name:'Tìm kiếm anime',exact:true}).click();
 await p.getByPlaceholder('Tìm kiếm anime').fill('Fixture');await p.getByPlaceholder('Tìm kiếm anime').press('Enter');await p.getByRole('heading',{name:/Kết quả tìm kiếm/}).waitFor();await expectCount(p,2);
 await pause(900); // wait for the route/card transition, not a transient overflow height
 await p.evaluate(()=>scrollTo({top:Math.min(250,document.documentElement.scrollHeight-innerHeight),behavior:'instant'}));await pause(250);
 const before=await idx(p);
 await p.getByTitle('Trợ lý trò chuyện AI').click();await p.getByText('Ani-Bot',{exact:true}).waitFor();
 const opened=await idx(p);assert.ok(before.y>0);assert.equal(await p.getByPlaceholder('Tìm kiếm anime').inputValue(),'Fixture');assert.equal(await resultLinks(p).count(),2);assert.equal(opened.idx,before.idx+1);assert.equal(opened.length,before.length+1);assert.ok(Math.abs(opened.y-before.y)<=8,JSON.stringify({before,opened}));
 await p.getByTitle('Đóng',{exact:true}).click();await p.getByText('Ani-Bot',{exact:true}).waitFor({state:'hidden'});
 const closed=await idx(p);assert.equal(closed.idx,before.idx);assert.ok(Math.abs(closed.y-before.y)<=8,JSON.stringify({before,closed}));assert.equal(await resultLinks(p).count(),2);
 await p.getByTitle('Trợ lý trò chuyện AI').click();await p.getByText('Ani-Bot',{exact:true}).waitFor();
 assert.equal((await idx(p)).length,opened.length);
 await p.goBack();await p.getByText('Ani-Bot',{exact:true}).waitFor({state:'hidden'});assert.equal((await idx(p)).idx,before.idx);
 await p.goForward();await p.getByText('Ani-Bot',{exact:true}).waitFor();await p.getByTitle('Đóng',{exact:true}).click();await p.getByText('Ani-Bot',{exact:true}).waitFor({state:'hidden'});
 await p.goBack();await p.waitForURL(base+'/');await p.waitForFunction(()=>document.querySelectorAll('.swiper').length===8);
 pass('chat one history entry, close/back/forward, no scroll jump, previous page reached');
 await p.goto(base+'/404-example');await p.getByRole('heading',{name:'404',exact:true}).waitFor();
 await p.getByRole('link',{name:'Về trang chủ',exact:true}).click();await p.waitForURL(base+'/');
 assert.deepEqual(state.errors,[]);
 pass('404 fallback and return home');
 await p.close();
 console.log(groups+' browser groups passed');
}finally{await browser.close();}
