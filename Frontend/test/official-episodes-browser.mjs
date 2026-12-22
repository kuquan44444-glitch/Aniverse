const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
import assert from 'node:assert/strict';
import {verifiedEpisodes} from '../../Backend/services/official-episode-catalog.js';
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const anime={mal_id:5114,title:'Fullmetal Alchemist: Brotherhood',rating:'PG-13',type:'TV',approved:true,episodes:64,synopsis:'Fixture',status:'Finished Airing'};
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const width of [390,1365]){
 const page=await browser.newPage({viewport:{width,height:900}});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin==='https://api.tenrai.org'){const data=u.pathname.endsWith('/full')?{...anime,mal_id:parseInt(u.pathname.split('/')[3])}:u.pathname.includes('/genres/anime')?[]:[anime];return route.fulfill({json:{data},headers:{'access-control-allow-origin':'*'}});}
  if(u.pathname.startsWith('/api/anime/official-episodes/'))return route.fulfill({json:{episodes:verifiedEpisodes(u.pathname.split('/').at(-1)),automatic:false}});
  if(u.origin==='https://www.youtube.com')return route.fulfill({body:'<html><body>YouTube iframe fixture</body></html>',contentType:'text/html'});
  if(u.origin===base)return route.continue();
  return route.abort();
 });
 await page.goto(base+'/anime/tenrai-5114');
 await page.getByRole('button',{name:'XEM PHIM',exact:true}).filter({visible:true}).first().click();
 await page.getByRole('button',{name:'Phát tập 1',exact:true}).click();
 const iframe=page.locator('iframe[title*="Tập"]');await iframe.waitFor();assert.match(await iframe.getAttribute('src'),/youtube.com\/embed\/36cI5h2gKM4/);
 await page.getByRole('button',{name:'Tập 2',exact:true}).click();assert.match(await iframe.getAttribute('src'),/youtube.com\/embed\/nvb_cU_ik-Q/);
 assert.equal(await page.getByRole('button',{name:'Tập 2',exact:true}).getAttribute('aria-pressed'),'true');
 await page.goto(base+'/anime/tenrai-523');await page.getByRole('button',{name:'CHƯA CÓ NGUỒN PHÁT'}).filter({visible:true}).first().waitFor();assert.equal(await page.locator('iframe[title*="Tập"]').count(),0);
 console.log(width+': verified title mapping, iframe ID, episode switching, no iframe on unmatched title');await page.close();
}}finally{await browser.close();}
