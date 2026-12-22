import assert from 'node:assert/strict';
import {verifiedEpisodes} from '../../Backend/services/official-episode-catalog.js';
const {chromium,webkit,devices}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const baseline=process.env.BASELINE==='1';
const engine=process.env.BROWSER_ENGINE||'chromium';
const browser=engine==='webkit'?await webkit.launch({headless:true}):await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const id='tenrai-62435', videos=verifiedEpisodes(id).map(e=>e.videoId);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const frame=p=>p.locator('#official-episodes iframe');
const status=p=>p.locator('[data-official-player-status]');
let groups=0;
const pass=label=>{console.log('PASS '+label);groups++;};
async function fixture(width,{ready=true}={}){
 const page=await browser.newPage({...(engine==='webkit'&&width===390?devices['iPhone 13']:{}),viewport:{width,height:850},hasTouch:width===390,isMobile:width===390,reducedMotion:'reduce'});
 const data={history:[],embeds:[],errors:[]};
 page.on('pageerror',e=>data.errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('user',JSON.stringify({id:'fixture',username:'Fixture',token:'fixture-credential'})));
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url());
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
   if(u.origin==='https://api.tenrai.org')return r.fulfill({json:{data:u.pathname.endsWith('/full')?{mal_id:62435,title:'Fixture',rating:'PG-13',type:'TV',approved:true,episodes:12,synopsis:'Fixture'}:[]},headers});
   if(u.pathname.startsWith('/api/anime/official-episodes/'))return r.fulfill({json:{episodes:verifiedEpisodes(id),automatic:false}});
   if(u.pathname.startsWith('/api/')){
     if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
     if(u.pathname==='/api/userAnime/history'&&r.request().method()==='POST'){
       const body=r.request().postDataJSON();data.history.push(body);
       return r.fulfill({json:{success:true,episodeData:{...body,_id:'fixture'}},headers});
     }
     return r.fulfill({json:{success:true,history:[],favorites:[],watchlist:[],messages:[]},headers});
   }
   if(u.origin==='https://www.youtube.com'){
    if(u.pathname==='/iframe_api')return r.fulfill({contentType:'application/javascript',body:`
      window.__sessions=[];window.__commands=[];window.__destroyed=0;window.__failLoad=false;
      window.YT={PlayerState:{PLAYING:1},Player:function(node,opts){
        const api=this;let current=new URL(node.src).pathname.split('/').at(-1),state=-1;
        api.getVideoUrl=()=> 'https://www.youtube.com/watch?v='+current;
        api.getPlayerState=()=>state;
        api.loadVideoById=arg=>{
          window.__commands.push({id:arg.videoId,start:arg.startSeconds,active:navigator.userActivation?.isActive??null});
          if(window.__failLoad)throw Error('fixture transport failure');
        };
        const session={node,emit:(name,value,actual,snapshot)=>{
          if(actual)current=actual;
          if(snapshot!==undefined)state=snapshot;
          else if(name==='onStateChange')state=value;
          opts.events[name]?.({data:value,target:api});
        }};
        api.destroy=()=>{window.__destroyed++;node.remove();};
        window.__sessions.push(session);
        if(${ready})setTimeout(()=>session.emit('onReady'),0);
      }};window.onYouTubeIframeAPIReady?.();
    `});
    if(u.pathname.startsWith('/embed/'))data.embeds.push(u.pathname);
    return r.fulfill({body:'<html><body><button>Native Play</button></body></html>',contentType:'text/html'});
   }
   if(u.origin===base)return r.continue();return r.abort();
 });
 return {page,data};
}
const emit=(p,name,value,actual,snapshot)=>p.evaluate(([name,value,actual,snapshot])=>window.__sessions.at(-1).emit(name,value,actual,snapshot),[name,value,actual,snapshot]);
const select=async(p,videoId)=>{
 await p.getByRole('combobox',{name:'Chọn tập trên AnimeVN'}).selectOption(videoId);
 await p.waitForFunction(v=>new URLSearchParams(location.search).get('episode')===v,videoId);
};
const click=async(p,loc,width)=>width===390?loc.tap():loc.click();
try{
 for(const width of [390,1365]){
  const {page:p,data}=await fixture(width);
  await p.goto(base+'/episodes/'+id);
  await frame(p).waitFor();await status(p).getByText('Trình phát đã sẵn sàng.').waitFor();
  await p.evaluate(()=>window.__initialFrame=document.querySelector('#official-episodes iframe'));
  await emit(p,'onStateChange',1,videos[0],1);
  await status(p).getByText('Đang phát.').waitFor();await wait(250);
  assert.equal(data.history.length,1);
  await click(p,p.getByRole('button',{name:'Tập tiếp',exact:true}),width);
  await p.waitForFunction(v=>new URLSearchParams(location.search).get('episode')===v,videos[1]);
  if(baseline){
    await p.waitForFunction(()=>window.__sessions.length===2);
    console.log(width+' baseline '+JSON.stringify(await p.evaluate(()=>({same:window.__initialFrame===document.querySelector('#official-episodes iframe'),commands:window.__commands.length,players:window.__sessions.length}))));
    assert.equal(await p.evaluate(()=>window.__commands.length),0);
    await p.close();continue;
  }
  const first=await p.evaluate(()=>({same:window.__initialFrame===document.querySelector('#official-episodes iframe'),commands:window.__commands,players:window.__sessions.length,destroyed:window.__destroyed}));
  assert.equal(first.same,true);assert.equal(first.players,1);assert.equal(first.destroyed,0);
  assert.equal(first.commands.length,1);assert.equal(first.commands[0].id,videos[1]);assert.equal(first.commands[0].start,0);
  if(engine==='chromium'||first.commands[0].active!==null)assert.equal(first.commands[0].active,true);
  console.log(engine+' '+width+' activation '+first.commands[0].active);
  assert.equal(data.embeds.length,1);
  assert.match(await p.locator('#official-watch-page h1').innerText(),/Tập 2/);
  // Old video still reported as playing/error/blocked: ignore its callbacks.
  await emit(p,'onStateChange',1,videos[0],1);await emit(p,'onError',100,videos[0]);await emit(p,'onAutoplayBlocked',null,videos[0]);
  await status(p).getByText('Đang tải trình phát…').waitFor();assert.equal(data.history.length,1);
  // A PLAYING event while the current state is buffering is not proof of playback.
  await emit(p,'onStateChange',1,videos[1],3);assert.equal(data.history.length,1);
  await emit(p,'onStateChange',1,videos[1],1);await status(p).getByText('Đang phát.').waitFor();await wait(250);
  assert.equal(data.history.length,2);assert.equal(data.history[1].episodeId,videos[1]);assert.equal(data.history[1].episodeNumber,2);
  await emit(p,'onStateChange',2,videos[1],1);await status(p).getByText('Đang phát.').waitFor();
  pass(width+' retained iframe, loadVideoById called synchronously in real '+(width===390?'touch':'click')+', old events cannot mis-record history');

  await select(p,videos[2]);await emit(p,'onAutoplayBlocked',null,videos[2],-1);
  await status(p).getByText(/chặn tự động phát/).waitFor();assert.equal(data.history.length,2);
  await emit(p,'onStateChange',1,videos[2],1);await status(p).getByText('Đang phát.').waitFor();await wait(250);
  assert.equal(data.history.length,3);assert.equal(data.history[2].episodeId,videos[2]);
  await click(p,p.getByRole('button',{name:'Tập tiếp',exact:true}),width);
  await p.waitForFunction(v=>new URLSearchParams(location.search).get('episode')===v,videos[3]);
  await click(p,p.getByRole('button',{name:'Tập tiếp',exact:true}),width);
  await p.waitForFunction(v=>new URLSearchParams(location.search).get('episode')===v,videos[4]);
  await emit(p,'onError',100,videos[3]);await status(p).getByText('Đang tải trình phát…').waitFor();
  await emit(p,'onStateChange',1,videos[4],1);await status(p).getByText('Đang phát.').waitFor();await wait(250);
  assert.equal(data.history.length,4);assert.equal(data.history[3].episodeId,videos[4]);
  assert.equal(await p.evaluate(()=>window.__sessions.length),1);
  const card=p.getByRole('button',{name:'Tập 1',exact:true});await card.scrollIntoViewIfNeeded();await click(p,card,width);
  await p.waitForFunction(v=>new URLSearchParams(location.search).get('episode')===v,videos[0]);
  await emit(p,'onStateChange',1,videos[0],1);await wait(250);assert.equal(data.history.length,4);
  assert.equal(await p.evaluate(()=>window.__sessions.length),1);
  pass(width+' selector, autoplay-blocked native recovery, rapid next, grid selection, no duplicate history');

  await p.evaluate(()=>{window.__failLoad=true;});
  await click(p,p.getByRole('button',{name:'Tập tiếp',exact:true}),width);
  await p.waitForFunction(()=>window.__sessions.length===2);
  assert.match(await frame(p).getAttribute('src'),new RegExp(videos[1]));assert.equal(data.embeds.length,2);
  await p.evaluate(()=>{window.__failLoad=false;});
  await emit(p,'onError',100,videos[1]);await status(p).getByText(/đã bị gỡ/).waitFor();
  await status(p).getByRole('button',{name:'Thử lại trình phát'}).click();
  await p.waitForFunction(()=>window.__sessions.length===3);assert.match(await frame(p).getAttribute('src'),new RegExp(videos[1]));
  assert.deepEqual(data.errors,[]);
  pass(width+' transport exception falls back to original embed, explicit retry reloads same episode');
  await p.close();
 }
 if(!baseline){
   const {page:p,data}=await fixture(390,{ready:false});
   await p.goto(base+'/episodes/'+id);await frame(p).waitFor();await p.waitForFunction(()=>window.__sessions?.length===1);
   await p.getByRole('button',{name:'Tập tiếp',exact:true}).tap();
   await p.waitForFunction(()=>window.__sessions.length===2);assert.equal(await p.evaluate(()=>window.__commands.length),0);
   assert.match(await frame(p).getAttribute('src'),new RegExp(videos[1]));assert.equal(data.embeds.length,2);
   pass('not-ready player falls back without calling loadVideoById');
   await p.close();
 }
 console.log(groups+' browser groups passed');
}finally{await browser.close();}
