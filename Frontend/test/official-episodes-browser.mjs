const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
import assert from 'node:assert/strict';
import {verifiedEpisodes,getOfficialSeries} from '../../Backend/services/official-episode-catalog.js';
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const anime={mal_id:5114,title:'Fullmetal Alchemist: Brotherhood',rating:'PG-13',type:'TV',approved:true,episodes:64,synopsis:'Fixture',status:'Finished Airing'};
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const width of [390,1365]){
 const page=await browser.newPage({viewport:{width,height:900}});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin==='https://api.tenrai.org'){const data=u.pathname.endsWith('/full')?{...anime,mal_id:parseInt(u.pathname.split('/')[3]),episodes:getOfficialSeries('tenrai-'+u.pathname.split('/')[3])?.totalEpisodes||1}:u.pathname.includes('/genres/anime')?[]:[anime];return route.fulfill({json:{data},headers:{'access-control-allow-origin':'*'}});}
  if(u.pathname.startsWith('/api/anime/official-episodes/'))return route.fulfill({json:{episodes:verifiedEpisodes(u.pathname.split('/').at(-1)),automatic:false}});
  // The player subscribes to the official JS API for guests too; serve JS, not iframe HTML.
  if(u.origin==='https://www.youtube.com'&&u.pathname==='/iframe_api')return route.fulfill({contentType:'application/javascript',body:"window.YT={PlayerState:{PLAYING:1},Player:function(node,opts){this.destroy=()=>node.remove();opts.events.onReady?.({target:{getPlayerState:()=>-1}});}};window.onYouTubeIframeAPIReady?.();"});
  if(u.origin==='https://www.youtube.com')return route.fulfill({body:'<html><body>YouTube iframe fixture</body></html>',contentType:'text/html'});
  if(u.origin===base)return route.continue();
  return route.abort();
 });
 await page.goto(base+'/anime/tenrai-5114');
 const watch=page.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).first();
 await watch.waitFor();
 assert.equal(await page.locator('#official-episodes iframe').count(),0);
 await watch.click();await page.waitForURL('**/episodes/tenrai-5114/**');
 const iframe=page.locator('#official-episodes iframe');await iframe.waitFor();
 assert.equal(await page.locator('#animevn-episode-list button').count(),64);
 assert.equal(await page.locator('#animevn-episode-list button:disabled').count(),61);
 const firstUrl=new URL(await iframe.getAttribute('src'));
 assert.equal(firstUrl.pathname,'/embed/36cI5h2gKM4');assert.equal(firstUrl.searchParams.get('autoplay'),'1');
 assert.equal(await page.getByRole('button',{name:'Phát tập 1',exact:true}).count(),0);
 const rect=await iframe.boundingBox();assert.ok(rect&&rect.y<180&&rect.height>=200&&rect.width<=width,JSON.stringify(rect));
 await page.getByRole('combobox',{name:'Chọn tập trên AnimeVN'}).selectOption('nvb_cU_ik-Q');
 await page.waitForFunction(()=>document.querySelector('#official-episodes iframe')?.src.includes('/embed/nvb_cU_ik-Q'));
 assert.match(await iframe.getAttribute('src'),/autoplay=1/);
 assert.equal(await page.getByRole('button',{name:'Tập 2',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(new URL(page.url()).searchParams.get('episode'),'nvb_cU_ik-Q');
 await page.reload();await iframe.waitFor();assert.match(await iframe.getAttribute('src'),/youtube.com\/embed\/nvb_cU_ik-Q/);
 const search=page.getByRole('textbox',{name:'Tìm tập phim'});await search.fill('2');assert.equal(await page.getByRole('button',{name:'Tập 1',exact:true}).count(),0);await search.clear();
 for(const [id,total,last] of [['tenrai-62435',12,'OzgZnkMcJXg'],['tenrai-63347',13,'nDLC3Ln9BRo']]){
   await page.goto(base+'/episodes/'+id);
   await iframe.waitFor();
   assert.equal(await page.locator('#animevn-episode-list button').count(),total);
   assert.equal(await page.locator('#animevn-episode-list button:disabled').count(),0);
   await page.getByRole('combobox',{name:'Chọn tập trên AnimeVN'}).selectOption(last);
   await page.waitForFunction(v=>document.querySelector('#official-episodes iframe')?.src.includes('/embed/'+v),last);
   assert.equal(new URL(page.url()).origin,new URL(base).origin);
   assert.equal(await page.getByRole('button',{name:'Tập '+total,exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await page.getByRole('button',{name:'Tập tiếp',exact:true}).isDisabled(),true);
   await page.getByRole('button',{name:'Tập 1',exact:true}).click();
   await page.waitForFunction(v=>document.querySelector('#official-episodes iframe')?.src.includes('/embed/'+v),verifiedEpisodes(id)[0].videoId);
   await page.waitForTimeout(650);
   assert.ok(await page.evaluate(()=>scrollY)<10);
 }
 await page.goto(base+'/episodes/tenrai-5114?episode=AAAAAAAAAAA');
 await page.getByText('Tập này chưa có nguồn phát khả dụng.').waitFor();assert.equal(await page.locator('#official-episodes iframe').count(),0);
 await page.goto(base+'/anime/tenrai-523');await page.getByRole('button',{name:'CHƯA CÓ NGUỒN PHÁT'}).filter({visible:true}).first().waitFor();assert.equal(await page.locator('iframe[title*="Tập"]').count(),0);
 console.log(width+': separate watch route, autoplay requested, no cover, switch and reload, 12/13 complete, 64 slots, missing episodes disabled, search, unknown video blocked');await page.close();
}}finally{await browser.close();}
