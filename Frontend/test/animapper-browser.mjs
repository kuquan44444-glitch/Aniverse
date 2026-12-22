const { chromium } = await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE || 'playwright');
import { normalizeCard, normalizeDetail } from '../../Backend/services/animapper.js';
import assert from 'node:assert/strict';
const base=process.env.ANIVERSE_TEST_URL || 'http://127.0.0.1:4183';
const record={id:23,mediaType:'ANIME',titles:{vi:'Anime mẫu tiếng Việt'},descriptions:{vi:'Nội dung mẫu tiếng Việt'},format:'TV',status:'FINISHED',totalUnits:12,unitDurationMin:24};
const card=normalizeCard(record), detail=normalizeDetail(record);
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const width of [390,1365]){
  let fail=false, actualCalls=0;
  const page=await browser.newPage({viewport:{width,height:900}});
  let errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===base) return route.continue();
   if(u.port==='6789'&&u.pathname.startsWith('/api/')){
     const path=u.pathname;
     if(path.includes('/animapper/')){actualCalls++; if(fail){return route.fulfill({status:502,json:{success:false,message:'Chưa kết nối được AniMapper.'},headers:{'access-control-allow-origin':'*'}});}}
     const data=path.endsWith('/search')?{animes:[card],searchFilters:{}}:path.endsWith('/suggest')?{suggestions:[card]}:path.includes('/animedata/animapper-')?detail:{genres:[]};
     return route.fulfill({json:{success:true,data:{data}},headers:{'access-control-allow-origin':'*'}});
   }
   return route.abort();
  });
  await page.goto(base+'/search',{waitUntil:'domcontentloaded'});
  const source=page.getByLabel('Nguồn dữ liệu');await source.waitFor();assert.equal(await source.inputValue(),'legacy');
  await source.selectOption('animapper');
  const input=page.getByPlaceholder('Tìm kiếm anime');await input.fill('Anime mẫu'); 
  await page.getByText('Anime mẫu tiếng Việt',{exact:true}).first().waitFor({timeout:10000});
  await input.press('Enter');
  await page.getByText('Kết quả tìm kiếm',{exact:false}).first().waitFor({timeout:10000});
  await page.getByText('Anime mẫu tiếng Việt',{exact:true}).first().click();
  await page.waitForURL('**/anime/animapper-23',{timeout:10000});
  await page.getByText('Nội dung mẫu tiếng Việt',{exact:false}).filter({visible:true}).first().waitFor({timeout:10000});
  const buttons=page.getByRole('button',{name:'CHƯA CÓ NGUỒN PHÁT'}).filter({visible:true});assert.equal(await buttons.first().isDisabled(),true);
  await page.goto(base+'/episodes/animapper-23/sample');
  await page.getByText('Anime này hiện chỉ có thông tin danh mục',{exact:false}).waitFor();
  await page.goto(base+'/search');await source.selectOption('animapper');fail=true;await input.fill('Lỗi');await input.press('Enter');
  await page.getByRole('alert').filter({hasText:'Chưa tải được dữ liệu AniMapper'}).waitFor({timeout:10000});
  assert.ok(actualCalls>=3);assert.deepEqual(errors, []);
  console.log(width+': pass search source selector, suggestions, full search, detail, disabled playback, direct watch guard and upstream error');
  await page.close();
 }
} finally {await browser.close();}
