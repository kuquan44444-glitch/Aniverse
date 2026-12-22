import assert from 'node:assert/strict';
import {getOfficialSeries,verifiedEpisodes} from '../../Backend/services/official-episode-catalog.js';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
let groups=0;
const pass=label=>{console.log('PASS '+label);groups++;};
async function fixture(width){
 const page=await browser.newPage({viewport:{width,height:900}});
 const state={mode:'seed',requests:0,scriptFails:false,history:[]};
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin==='https://api.tenrai.org'){
     const data=u.pathname.endsWith('/full')?{mal_id:Number(u.pathname.split('/')[3]),title:'Different metadata title',rating:'PG-13',type:'TV',approved:true,episodes:99,synopsis:'Fixture',status:'Finished Airing'}:[];
     return r.fulfill({json:{data},headers:{'access-control-allow-origin':'*'}});
   }
   if(u.pathname.startsWith('/api/anime/official-episodes/')){
     state.requests++;
     if(state.mode==='failed')return r.fulfill({status:503,json:{}});
     const episodes=verifiedEpisodes(u.pathname.split('/').at(-1));
     return r.fulfill({json:{episodes:state.mode==='empty'?[]:state.mode==='partial'?episodes.slice(0,2).map(e=>({...e,title:'Publisher title'})):state.mode==='malformed'?[episodes[0],episodes[0]]:episodes,automatic:state.mode!=='seed'}});
   }
   if(u.pathname.startsWith('/api/')){
     const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
     if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
     if(u.pathname==='/api/auth/signin')return r.fulfill({json:{success:true,data:{id:'fixture',username:'Fixture',email:'fixture@example.invalid',token:'fixture-credential'}},headers});
     if(u.pathname==='/api/userAnime/history'&&r.request().method()==='POST'){
       const body=r.request().postDataJSON();state.history.push(body);
       return r.fulfill({json:{success:true,episodeData:{...body,_id:'fixture'}},headers});
     }
     return r.fulfill({json:{success:true,history:[],favorites:[],watchlist:[],messages:[]},headers});
   }
   if(u.origin==='https://www.youtube.com'){
     if(u.pathname==='/iframe_api'){
       if(state.scriptFails)return r.abort();
       return r.fulfill({contentType:'application/javascript',body:`window.__players=[];window.YT={PlayerState:{PLAYING:1},Player:function(node,opts){const p={emit:(name,data)=>opts.events[name]?.({data,target:{getPlayerState:()=>-1}})};window.__players.push(p);this.destroy=()=>node.remove();}};window.onYouTubeIframeAPIReady?.();`});
     }
     return r.fulfill({body:'<html><body>Official fixture</body></html>',contentType:'text/html'});
   }
   if(u.origin===base)return r.continue();return r.abort();
 });
 return {page,state,errors};
}
const status=p=>p.locator('[data-official-player-status]');
const catalog=p=>p.locator('[data-official-catalog-status]');
const iframe=p=>p.locator('#official-episodes iframe');
const emit=async(p,name,data)=>{await p.waitForFunction(()=>window.__players?.length);await p.evaluate(([name,data])=>window.__players.at(-1).emit(name,data),[name,data]);};
try{
 for(const width of [390,1365]){
  const {page:p,state,errors}=await fixture(width);
  for(const [id,available,total] of [['tenrai-62435',12,12],['tenrai-63347',13,13],['tenrai-5114',3,64]]){
    const title=getOfficialSeries(id).title;
    await p.goto(base+'/anime/'+id);
    const watch=p.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).first();
    await watch.waitFor();
    assert.ok(await p.locator('h1').filter({visible:true,hasText:title}).count(), 'detail title must match registry '+id);
    await p.getByText(available+'/'+total+' tập có nguồn chính thức',{exact:false}).filter({visible:true}).first().waitFor({timeout:5000});
    await watch.click();await iframe(p).waitFor();
    assert.equal(await p.locator('#animevn-episode-list button').count(),total);
    assert.equal(await p.locator('#animevn-episode-list button:disabled').count(),total-available);
    assert.match(await p.locator('#official-watch-page h1').innerText(),new RegExp(title));
    await p.getByText(available+'/'+total+' tập có nguồn chính thức',{exact:false}).waitFor();
  }
  pass(width+' canonical title/count, 12/12 13/13 3/64 despite conflicting metadata');
  await status(p).getByText('Đang tải trình phát…').waitFor();
  await emit(p,'onReady');await status(p).getByText('Trình phát đã sẵn sàng.').waitFor();
  await emit(p,'onAutoplayBlocked');await status(p).getByText(/tự động phát/).waitFor();
  await emit(p,'onStateChange',1);await status(p).getByText('Đang phát.').waitFor();
  await emit(p,'onError',100);await status(p).getByText(/đã bị gỡ hoặc chuyển sang riêng tư/).waitFor();
  await status(p).getByRole('button',{name:'Thử lại trình phát'}).click();
  await p.waitForFunction(()=>window.__players.length===2);
  await status(p).getByText('Đang tải trình phát…').waitFor();
  // A late callback from the previous attempt may not overwrite the new one.
  await p.evaluate(()=>window.__players[0].emit('onError',100));
  await status(p).getByText('Đang tải trình phát…').waitFor();
  await emit(p,'onError',5);await status(p).getByText(/lỗi tạm thời/).waitFor();
  await emit(p,'onError',101);await status(p).getByText(/không cho phép phát nhúng/).waitFor();
  await emit(p,'onError',153);await status(p).getByText(/không xác nhận được thông tin trình phát/).waitFor();
  assert.equal(await iframe(p).count(),1);
  await p.getByRole('button',{name:'Tập tiếp',exact:true}).click();
  await p.waitForFunction(()=>window.__players.length===3);
  await status(p).getByText('Đang tải trình phát…').waitFor();
  assert.match(await iframe(p).getAttribute('src'),/nvb_cU_ik-Q/);
  assert.deepEqual(errors,[]);
  pass(width+' guest player error classifications, autoplay, retry, stale event, next episode');
  await p.close();
 }
 const {page:p,state}=await fixture(390);
 state.mode='partial';await p.goto(base+'/anime/tenrai-5114');
 await p.getByText('2/64 tập có nguồn chính thức',{exact:false}).filter({visible:true}).first().waitFor();
 await p.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).first().click();
 await p.locator('#animevn-episode-list button:disabled').first().waitFor();
 assert.equal(await p.locator('#animevn-episode-list button:disabled').count(),62);
 assert.equal(state.requests,1,'detail to player shares fresh catalog');
 assert.match(await p.locator('#official-watch-page h1').innerText(),/Cang Giả Kim Thuật Sư/);
 pass('automatic partial catalog normalized and shared');
 state.mode='failed';await p.goto(base+'/episodes/tenrai-62435');
 await catalog(p).getByText(/chưa cập nhật được danh sách/i).waitFor();
 assert.equal(await p.locator('#animevn-episode-list button:disabled').count(),0);
 state.mode='malformed';await catalog(p).getByRole('button',{name:'Thử lại danh sách'}).click();
 await catalog(p).getByText(/chưa cập nhật được danh sách/i).waitFor();
 assert.equal(await p.locator('#animevn-episode-list button:disabled').count(),0);
 state.mode='empty';await catalog(p).getByRole('button',{name:'Thử lại danh sách'}).click();
 await p.getByText('Tập này chưa có nguồn phát khả dụng.').waitFor();
 assert.equal(await iframe(p).count(),0);
 assert.equal(await p.locator('#animevn-episode-list button:disabled').count(),12);
 pass('failed/malformed catalog retains seed, successful empty removes it');
 await p.close();
 const {page:q,state:qs}=await fixture(390);
 qs.scriptFails=true;await q.goto(base+'/episodes/tenrai-5114');await iframe(q).waitFor();
 await status(q).getByText(/chưa kết nối được trạng thái/i).waitFor();
 assert.equal(await iframe(q).count(),1);
 qs.scriptFails=false;await status(q).getByRole('button',{name:'Thử lại trình phát'}).click();
 await emit(q,'onReady');await status(q).getByText('Trình phát đã sẵn sàng.').waitFor();
 pass('JS API transport failure does not block iframe, retry restores status');
 await q.close();
 const {page:t}=await fixture(390);
 await t.clock.install();await t.goto(base+'/episodes/tenrai-5114');
 await emit(t,'onStateChange',-1);
 await t.clock.fastForward(21000);
 await status(t).getByText(/chưa kết nối được trạng thái/i).waitFor();
 await emit(t,'onReady');await status(t).getByText('Trình phát đã sẵn sàng.').waitFor();
 assert.equal(await iframe(t).count(),1);
 pass('no ready event times out without calling video removed, late ready recovers');
 await t.close();
 const {page:a,state:as}=await fixture(1365);
 await a.goto(base+'/episodes/tenrai-5114');await emit(a,'onStateChange',1);
 assert.equal(as.history.length,0);
 await a.getByRole('button',{name:'Đăng nhập',exact:true}).filter({visible:true}).click();
 await a.getByPlaceholder('Email',{exact:true}).fill('fixture@example.invalid');
 await a.getByPlaceholder('Mật khẩu',{exact:true}).fill('fixture-password');
 await a.locator('form button[type=submit]').filter({visible:true}).filter({hasText:'Đăng nhập'}).click();
 await a.waitForFunction(()=>JSON.parse(localStorage.getItem('user')||'null')?.token==='fixture-credential');
 await status(a).getByText('Đang phát.').waitFor();
 await a.waitForTimeout(500);
 assert.equal(as.history.length,1);
 assert.equal(as.history[0].episodeId,'36cI5h2gKM4');
 await emit(a,'onStateChange',1);await a.waitForTimeout(200);assert.equal(as.history.length,1);
 pass('guest login mid-play creates history once without remounting iframe');
 await a.close();
 console.log(groups+' browser groups passed');
}finally{await browser.close();}
