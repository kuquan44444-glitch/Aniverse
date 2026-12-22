const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
import {normalizeTenraiCard,normalizeTenraiDetail} from '../../Backend/services/tenrai.js';
import assert from 'node:assert/strict';
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const m={mal_id:23,title:'Anime kiểm thử',title_english:'Anime kiểm thử',rating:'G',type:'Movie',episodes:1,synopsis:'Nội dung kiểm thử',status:'Finished Airing',genres:[{name:'Fantasy'},{name:'Action'}],producers:[{name:'Studio kiểm thử'},{name:'Nhà sản xuất kiểm thử tên dài'}],streaming:[{name:'Netflix',url:'https://www.netflix.com/title/123'}]};
const c=normalizeTenraiCard(m),detail=normalizeTenraiDetail(m);
const home={source:'tenrai',spotlightAnimes:[c],trendingAnimes:[c],latestEpisodeAnimes:[c],topUpcomingAnimes:[c],topAiringAnimes:[c],mostPopularAnimes:[c],mostFavoriteAnimes:[c],latestCompletedAnimes:[c],top10Animes:{ranked:[c],popular:[c],favorite:[c]},genres:['Fantasy']};
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const width of [390,1365]){
 const page=await browser.newPage({viewport:{width,height:900}});let fail=false;const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin==='https://api.tenrai.org'){
   const headers={'access-control-allow-origin':'*','content-type':'application/json'};
   if(fail)return route.fulfill({status:502,json:{error:'fixture'},headers});
   const data=u.pathname.endsWith('/full')?m:u.pathname.includes('/genres/anime')?[{name:'Fantasy',mal_id:10}]:[m];
   return route.fulfill({json:{data,pagination:{has_next_page:false}},headers});
  }
  if(u.pathname.startsWith('/api/')){
   let path=u.pathname,data;if(path.endsWith('/getdata'))data=home;else if(path.endsWith('/suggest'))data={suggestions:[c]};else if(path.endsWith('/search'))data={animes:[c],searchFilters:{}};else if(path.includes('/animedata/tenrai-'))data=detail;else data={animes:[c],hasNextPage:false};
   if(fail&&path.includes('/tenrai/'))return route.fulfill({status:502,json:{success:false,message:'Lỗi'},headers:{'access-control-allow-origin':'*'}});
   return route.fulfill({json:{success:true,data:{data}},headers:{'access-control-allow-origin':'*'}});
  }
  if(u.origin===base)return route.continue();return route.abort();
 });
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Xem thông tin',exact:true}).first().waitFor({timeout:12000});
 await page.getByRole('button',{name:'Xem thông tin',exact:true}).first().click();await page.waitForURL('**/anime/tenrai-23');const noSource=page.getByRole('button',{name:'CHƯA CÓ NGUỒN PHÁT',exact:true}).filter({visible:true});await noSource.waitFor();
 assert.equal(await noSource.isDisabled(),true);
 assert.equal(await page.locator('#official-watch').count(),0);
 assert.equal(await page.getByRole('link',{name:'Netflix',exact:true}).count(),0);
 const tags=page.locator('[data-detail-tags]').filter({visible:true});await tags.waitFor();
 const sizes=await tags.evaluate(el=>({height:el.getBoundingClientRect().height,padding:parseFloat(getComputedStyle(el).paddingTop),overflow:el.scrollWidth>el.clientWidth,buttons:el.querySelectorAll('button').length}));
 assert.ok(sizes.height<220&&sizes.padding<=16&&!sizes.overflow,JSON.stringify(sizes));assert.equal(sizes.buttons,4);
 await tags.getByRole('button',{name:'Studio kiểm thử',exact:true}).click();await page.waitForURL('**/producer/**');
 console.log(width+': compact tags '+JSON.stringify(sizes));
 await page.goto(base+'/search');await page.getByLabel('Nguồn dữ liệu').waitFor();assert.equal(await page.getByLabel('Nguồn dữ liệu').inputValue(),'tenrai');
 const input=page.getByPlaceholder('Tìm kiếm anime');await input.fill('Anime');await input.press('Enter');await page.getByText('Kết quả tìm kiếm',{exact:false}).first().waitFor();
 await page.goto(base+'/search');fail=true;await page.getByPlaceholder('Tìm kiếm anime').fill('Lỗi');await page.getByPlaceholder('Tìm kiếm anime').press('Enter');await page.getByRole('alert').filter({hasText:'Chưa tải được dữ liệu nguồn'}).waitFor();
 await page.goto(base+'/episodes/tenrai-23/sample');await page.getByText('Nguồn phát cũ không còn khả dụng',{exact:false}).waitFor();
 assert.deepEqual(errors,[]);console.log(width+': home, detail, compact tags, no external section, search, upstream error, retired playback pass');await page.close();
}}finally{await browser.close();}
