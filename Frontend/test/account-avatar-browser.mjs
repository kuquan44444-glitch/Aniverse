import assert from 'node:assert/strict';
import {ACCOUNT_AVATARS,accountAvatar} from '../../Backend/services/account-avatar.js';
const {chromium}=await import(process.env.ANIVERSE_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.ANIVERSE_TEST_URL||'http://127.0.0.1:4183';
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const user={userId:'fixture-stable-id',username:'Avatar Fixture',email:'avatar@example.test',token:'fixture-only',avatar:'/anime-placeholder.svg'};
const expected=accountAvatar(user.userId);
try {
 for(const width of [390,1365]){
  const p=await b.newPage({viewport:{width,height:850}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));let failAvatar=false;
  await p.addInitScript(value=>localStorage.setItem('user',JSON.stringify(value)),user);
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(ACCOUNT_AVATARS.includes(u.href)){
    return failAvatar?r.abort():r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="orange"/></svg>'});
   }
   if(u.origin==='https://api.tenrai.org'){
    const anime={mal_id:1,title:'Fixture',rating:'PG-13',type:'TV',approved:true};
    return r.fulfill({json:{data:u.pathname.includes('/genres/anime')?[]:[anime]},headers:{'access-control-allow-origin':'*'}});
   }
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{success:true,data:user,favorites:[],watchlist:[],history:[],messages:[]},headers:{'access-control-allow-origin':'*'}});
   if(u.origin===base)return r.continue();return r.abort();
  });
  await p.goto(base+'/');
  const header=p.getByRole('img',{name:'Hồ sơ',exact:true});await header.waitFor();
  assert.equal(await header.getAttribute('src'),expected);
  await p.waitForFunction(()=>Array.from(document.images).some(x=>x.alt==='Hồ sơ'&&x.complete&&x.naturalWidth>0));
  await header.click();await p.waitForURL('**/profile');
  const avatar=p.getByRole('img',{name:'Ảnh đại diện',exact:true});await avatar.waitFor();
  assert.equal(await avatar.getAttribute('src'),expected);
  assert.equal(await p.getByRole('img',{name:'Ảnh nền hồ sơ',exact:true}).getAttribute('src'),expected);
  await p.reload();await avatar.waitFor();assert.equal(await avatar.getAttribute('src'),expected);
  failAvatar=true;await p.reload();await avatar.waitFor();
  await p.waitForFunction(()=>Array.from(document.images).some(x=>x.alt==='Ảnh đại diện'&&x.getAttribute('src')==='/account-avatar-default.svg'&&x.complete&&x.naturalWidth>0));
  assert.equal(await header.getAttribute('src'),'/account-avatar-default.svg');
  assert.deepEqual(errors,[]);console.log(width+': legacy cached account, header, profile, reload and failed image fallback passed');await p.close();
 }
}finally{await b.close();}
