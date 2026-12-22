import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleD1Api } from '../services/d1-account.js';
import { ACCOUNT_AVATARS,accountAvatar } from '../services/account-avatar.js';

function setup() {
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../migrations/0001_d1_account.sql',import.meta.url),'utf8'));
 const DB={
  prepare(sql){return {bind(...values){const s=sqlite.prepare(sql);return {first:async()=>s.get(...values)||null,all:async()=>({results:s.all(...values)}),run:async()=>({meta:{changes:Number(s.run(...values).changes)}}),_run:()=>s.run(...values)};}};},
  async batch(ops){sqlite.exec('BEGIN');try{const r=ops.map(op=>op._run());sqlite.exec('COMMIT');return r;}catch(e){sqlite.exec('ROLLBACK');throw e;}}
 };
 const env={DB,AUTH_SECRET:'test-local-only-0123456789-secrets-not-for-deploy'};
 async function call(method,path,value,token,headers={}) {
  const request=new Request('https://animevn.pages.dev'+path,{method,headers:{...(value!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),'CF-Connecting-IP':'192.0.2.1',...headers},...(value!==undefined?{body:JSON.stringify(value)}:{})});
  const res=await handleD1Api(request,env);
  return {status:res.status,body:await res.json(),headers:res.headers};
 }
 const signup=(username,email,password='strongTest123!')=>call('POST','/api/auth/signup',{username,email,password});
 return {env,sqlite,call,signup};
}
test('sign-up, sign-in, validation, uniqueness, token and no-cache',async()=>{
 const {call,signup,sqlite}=setup();
 const a=await signup('Nguyễn Minh','Person@EXAMPLE.test');assert.equal(a.status,201);assert.equal(a.body.data.email,'person@example.test');assert.ok(a.body.data.token);assert.equal(a.headers.get('cache-control'),'no-store');
 const stored=sqlite.prepare('SELECT password_hash FROM accounts').get().password_hash;assert.match(stored,/^pbkdf2-sha256\$100000\$/);assert.ok(!stored.includes('strongTest123!'));
 assert.equal((await signup('Other','person@example.test')).status,409);
 assert.equal((await signup('NGUYỄN MINH','other@example.test')).status,409);
 assert.equal((await signup('Person','invalid')).status,400);
 assert.equal((await signup('Person','valid@example.test','short')).status,400);
 const login=await call('POST','/api/auth/signin',{email:'person@example.test',password:'strongTest123!'});assert.equal(login.status,200);
 assert.equal((await call('POST','/api/auth/signin',{email:'person@example.test',password:'wrong'})).status,401);
 assert.equal((await call('GET','/api/auth/profile',undefined,login.body.data.token.replace(/.$/,c=>c==='A'?'B':'A'))).status,401);
 assert.equal((await call('GET','/api/auth/profile',undefined,login.body.data.token)).status,200);
});
test('ownership, list insertion, duplicate checks, idempotent deletion and history',async()=>{
 const {call,signup}=setup();const a=(await signup('Alice','alice@example.test')).body.data,b=(await signup('Bob','bob@example.test')).body.data;
 assert.equal((await call('PUT','/api/auth/update',{username:'Steal',userId:b.userId},a.token)).status,403);
 assert.equal((await call('PUT','/api/auth/update',{username:'Alice Viet'},a.token)).body.data.username,'Alice Viet');
 const anime={id:'tenrai-123',name:'Sample Anime',poster:'https://example.test/poster.png',episodes:{sub:2}};
 assert.equal((await call('POST','/api/userAnime/favorites',{anime,userId:b.userId},a.token)).status,200);
 assert.equal((await call('POST','/api/userAnime/favorites',{anime},a.token)).status,400);
 assert.equal((await call('POST','/api/userAnime/watchlist',{anime},a.token)).status,200);
 assert.equal((await call('GET','/api/userAnime/anime-lists',undefined,b.token)).body.favorites.length,0);
 assert.equal((await call('DELETE','/api/userAnime/favorites/tenrai-123',undefined,b.token)).status,200);
 assert.equal((await call('GET','/api/userAnime/anime-lists',undefined,a.token)).body.favorites.length,1);
 const episode={animeId:'tenrai-123',episodeId:'sample-1',episodeNumber:1,animeName:'Sample Anime',category:'sub',server:'sample',EpisodeImage:anime.poster};
 assert.equal((await call('POST','/api/userAnime/history',episode,a.token)).status,200);
 assert.equal((await call('POST','/api/userAnime/history',episode,a.token)).status,200);
 assert.equal((await call('GET','/api/userAnime/history',undefined,a.token)).body.history.length,1);
 assert.equal((await call('GET','/api/userAnime/history',undefined,b.token)).body.history.length,0);
});
test('password rotation revokes old tokens, account deletion clears all data',async()=>{
 const {call,signup,sqlite}=setup();const a=(await signup('Alice','alice@example.test')).body.data;
 assert.equal((await call('PUT','/api/auth/password',{currentPassword:'wrong',newPassword:'newPass123!'},a.token)).status,401);
 const p=await call('PUT','/api/auth/password',{currentPassword:'strongTest123!',newPassword:'newPass123!'},a.token);assert.equal(p.status,200);
 assert.equal((await call('GET','/api/auth/profile',undefined,a.token)).status,401);
 const token=p.body.data.token;
 assert.equal((await call('GET','/api/auth/profile',undefined,token)).status,200);
 assert.equal((await call('POST','/api/userAnime/favorites',{anime:{id:'tenrai-1',name:'Safe',poster:'/anime-placeholder.svg'}},token)).status,200);
 assert.equal((await call('GET','/api/ai/history',undefined,token)).body.messages.length,0);
 assert.equal((await call('POST','/api/ai/chat',{message:'Hello'},token)).status,503);
 assert.equal((await call('DELETE','/api/auth/delete',undefined,token)).status,200);
 assert.equal(sqlite.prepare('SELECT count(*) n FROM user_anime_lists').get().n,0);
 assert.equal((await call('GET','/api/auth/profile',undefined,token)).status,401);
});
test('rate limiting, same-origin mutation, missing config and list validation',async()=>{
 const {call,signup}=setup();const u=(await signup('Alice','alice@example.test')).body.data;
 assert.equal((await call('POST','/api/userAnime/favorites',{anime:{id:'1',name:'Sample'}},u.token,{Origin:'https://elsewhere.example'})).status,403);
 assert.equal((await call('POST','/api/userAnime/favorites',{anime:{id:'1',name:''}},u.token)).status,400);
 assert.equal((await handleD1Api(new Request('https://animevn.pages.dev/api/auth/profile'),{})).status,503);
 assert.equal(await handleD1Api(new Request('https://animevn.pages.dev/api/anime/getdata'),{}),null);
 for(let i=0;i<10;i++)assert.equal((await call('POST','/api/auth/signin',{email:'missing@example.test',password:'strongTest123!'})).status,401);
 assert.equal((await call('POST','/api/auth/signin',{email:'missing@example.test',password:'strongTest123!'})).status,429);
});
test('OpenRouter uses authenticated free router only; saves owner-scoped messages',async()=>{
 const {call,signup,env}=setup();const u=(await signup('Alice','alice@example.test')).body.data;
 env.OPENROUTER_API_KEY='test-only-placeholder';const previous=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(options.redirect,'error');assert.equal(JSON.parse(options.body).model,'openrouter/free');return Response.json({model:'provider/test:free',choices:[{message:{content:'Xin chào!'}}]});};
 try{
  assert.equal((await call('POST','/api/ai/chat',{message:'Hello'},undefined)).status,401);
  const r=await call('POST','/api/ai/chat',{message:'Hello'},u.token);assert.equal(r.status,200);assert.equal(r.body.reply,'Xin chào!');assert.equal(r.body.model,'provider/test:free');assert.equal(calls,1);
  assert.equal((await call('GET','/api/ai/history',undefined,u.token)).body.messages.length,2);
  assert.equal((await call('DELETE','/api/ai/history',undefined,u.token)).status,200);
  assert.equal((await call('GET','/api/ai/history',undefined,u.token)).body.messages.length,0);
 }finally{globalThis.fetch=previous;}
});

test('restores original stable avatar for new and existing D1 accounts',async()=>{
 const {call,signup,sqlite}=setup();
 const a=(await signup('Avatar','avatar@example.test')).body.data;
 assert.ok(ACCOUNT_AVATARS.includes(a.avatar));
 assert.equal(sqlite.prepare('SELECT avatar FROM accounts WHERE id=?').get(a.userId).avatar,a.avatar);
 const login=()=>call('POST','/api/auth/signin',{email:'avatar@example.test',password:'strongTest123!'});
 assert.equal((await login()).body.data.avatar,a.avatar);
 // Existing records may still contain the old generic poster; resolve safely
 // on every response, without changing the account or invalidating its token.
 sqlite.prepare('UPDATE accounts SET avatar=? WHERE id=?').run('/anime-placeholder.svg',a.userId);
 assert.equal((await login()).body.data.avatar,a.avatar);
 assert.equal((await call('GET','/api/auth/profile',undefined,a.token)).body.data.avatar,a.avatar);
 assert.equal((await call('PUT','/api/auth/update',{username:'Avatar Updated'},a.token)).body.data.avatar,a.avatar);
 assert.equal(sqlite.prepare('SELECT avatar FROM accounts WHERE id=?').get(a.userId).avatar,'/anime-placeholder.svg');
 const custom='https://example.test/avatar.png';
 sqlite.prepare('UPDATE accounts SET avatar=? WHERE id=?').run(custom,a.userId);
 assert.equal((await login()).body.data.avatar,custom);
 assert.equal(accountAvatar(a.userId,'javascript:alert(1)'),a.avatar);
 assert.equal(accountAvatar(undefined,''),'/account-avatar-default.svg');
});
