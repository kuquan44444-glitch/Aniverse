import assert from 'node:assert/strict';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const user={id:'fixture',username:'Fixture',email:'fixture@example.invalid',token:'fixture-credential'};
const anime={mal_id:62435,title:'Fixture Anime',rating:'PG-13',type:'TV',approved:true,episodes:12};
const page=await browser.newPage({viewport:{width:1365,height:850}});
const calls=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
let loginAttempts=0;
try{
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),method=r.request().method();
  if(u.origin==='https://api.tenrai.org')return r.fulfill({json:{data:u.pathname.includes('/genres/anime')?[]:[anime]},headers});
  if(u.pathname.startsWith('/api/')){
   if(method==='OPTIONS')return r.fulfill({status:204,headers});
   calls.push({path:u.pathname,method,body:r.request().postDataJSON(),authorization:r.request().headers().authorization});
   if(u.pathname==='/api/auth/signin'){
    loginAttempts++;
    if(loginAttempts===1)return r.fulfill({status:401,json:{success:false,message:'Sai tài khoản hoặc mật khẩu.'},headers});
    return r.fulfill({json:{success:true,data:user},headers});
   }
   if(u.pathname==='/api/ai/history')return r.fulfill({json:{messages:[]},headers});
   if(u.pathname==='/api/ai/chat')return r.fulfill({json:{reply:'**Kết quả mẫu** từ trợ lý.',messages:{assistant:{id:'assistant-fixture',role:'assistant',content:'**Kết quả mẫu** từ trợ lý.',timestamp:'2026-12-22T00:00:00.000Z'}}},headers});
   return r.fulfill({json:{success:true,history:[],favorites:[],watchlist:[]},headers});
  }
  if(u.origin===base)return r.continue();return r.abort();
 });
 await page.goto(base+'/');
 await page.getByRole('button',{name:'Đăng nhập',exact:true}).filter({visible:true}).click();
 const email=page.getByPlaceholder('Email',{exact:true}),pass=page.getByPlaceholder('Mật khẩu',{exact:true});
 await email.fill(user.email);await pass.fill('test-password-123');
 await page.locator('form button[type=submit]').filter({visible:true}).filter({hasText:'Đăng nhập'}).click();
 await page.getByText('Sai tài khoản hoặc mật khẩu.',{exact:false}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('user')),null);
 await page.locator('form button[type=submit]').filter({visible:true}).filter({hasText:'Đăng nhập'}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('user')||'null')?.token==='fixture-credential');
 await page.locator('a[href="/profile"]').filter({visible:true}).first().waitFor();
 await page.getByPlaceholder('Email',{exact:true}).waitFor({state:'hidden'});
 assert.equal(loginAttempts,2);
 for(const call of calls.filter(c=>c.path==='/api/auth/signin'))assert.deepEqual(call.body,{email:user.email,password:'test-password-123'});
 await page.getByTitle('Trợ lý trò chuyện AI').click();
 const input=page.getByPlaceholder('Hỏi tôi bất cứ điều gì về anime...');await input.fill('Hỏi mẫu');
 await input.press('Enter');
 await page.getByText('Kết quả mẫu',{exact:true}).waitFor({timeout:15000});
 const chat=calls.find(c=>c.path==='/api/ai/chat');
 assert.equal(chat?.method,'POST');assert.equal(chat?.authorization,'Bearer '+user.token);assert.equal(chat?.body.message,'Hỏi mẫu');
 assert.ok(calls.some(c=>c.path==='/api/ai/history'&&c.authorization==='Bearer '+user.token));
 assert.equal(errors.length,0,JSON.stringify(errors));
 console.log('Axios fixture: login 401 handled, successful login persists session, authenticated AI history and POST + rendered reply');
}finally{await browser.close();}
