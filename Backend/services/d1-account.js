// Cloudflare Pages/Workers account API. Existing MongoDB data is not copied or modified.
import {accountAvatar} from "./account-avatar.js";
const encoder=new TextEncoder(), decoder=new TextDecoder();
const KDF_ITERATIONS=100000;
const TOKEN_SECONDS=24*60*60;
const HEADER={alg:'HS256',typ:'JWT'};
const MAX_BODY=64*1024;
const error=(status,message)=>Object.assign(new Error(message),{status});
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const fail=(status,message)=>json({success:false,message},status,status===429?{'Retry-After':'600'}:{});
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>{if(!/^[a-zA-Z0-9_-]+$/.test(s))throw new Error('bad base64');const bytes=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));if(b64(bytes)!==s)throw new Error('noncanonical base64');return bytes;};
const encode=s=>b64(encoder.encode(JSON.stringify(s)));
const random=()=>crypto.randomUUID();
const now=()=>Date.now();
const importHmac=secret=>crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const hmac=async(secret,data)=>new Uint8Array(await crypto.subtle.sign('HMAC',await importHmac(secret),encoder.encode(data)));
const safeEqual=(a,b)=>{if(a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a[i]^b[i];return v===0;};
const binding=env=>{
 if(!env?.DB||typeof env.AUTH_SECRET!=='string'||encoder.encode(env.AUTH_SECRET).length<32)throw error(503,'Máy chủ tài khoản chưa được cấu hình.');
 return env.DB;
};
const stmt=(db,query,...args)=>db.prepare(query).bind(...args);
const first=(db,query,...args)=>stmt(db,query,...args).first();
const run=(db,query,...args)=>stmt(db,query,...args).run();
const all=async(db,query,...args)=>(await stmt(db,query,...args).all()).results||[];
const changes=result=>result?.meta?.changes||0;
async function body(req){
 if(!req.body)return {};
 const len=Number(req.headers.get('Content-Length'));
 if(len>MAX_BODY)throw error(413,'Dữ liệu quá lớn.');
 if(!req.headers.get('Content-Type')?.toLowerCase().includes('application/json'))throw error(415,'Yêu cầu JSON.');
 const reader=req.body.getReader();let bytes=0;const parts=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>MAX_BODY){await reader.cancel();throw error(413,'Dữ liệu quá lớn.');}parts.push(value);}}
 finally{reader.releaseLock();}
 try{const buffer=new Uint8Array(bytes);let cursor=0;for(const p of parts){buffer.set(p,cursor);cursor+=p.length;}const v=JSON.parse(decoder.decode(buffer));if(!v||Array.isArray(v)||typeof v!=='object')throw new Error();return v;}catch{throw error(400,'Dữ liệu JSON không hợp lệ.');}
}
function normalizeUsername(value){
 if(typeof value!=='string')throw error(400,'Tên người dùng không hợp lệ.');
 const username=value.trim().normalize('NFKC');
 if(username.length<3||username.length>40||!/^\p{L}[\p{L}\p{N} _.\-]*$/u.test(username))throw error(400,'Tên người dùng cần từ 3 đến 40 ký tự hợp lệ.');
 return username;
}
function normalizeEmail(value){
 if(typeof value!=='string')throw error(400,'Email không hợp lệ.');
 const email=value.trim().toLowerCase();if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.split('@').length!==2)throw error(400,'Email không hợp lệ.');return email;
}
function checkPassword(value,min=8){
 if(typeof value!=='string'||value.length<min||value.length>128)throw error(400,`Mật khẩu phải từ ${min} đến 128 ký tự.`);return value;
}
async function passwordDigest(secret,password,salt,iterations=KDF_ITERATIONS){
 // A secret server-side pepper separates leaked rows from an offline password guessing oracle.
 const peppered=await hmac(secret,'animevn:password:v1:'+password);
 const key=await crypto.subtle.importKey('raw',peppered,{name:'PBKDF2'},false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations},key,256));
}
async function hashPassword(secret,password){
 const salt=crypto.getRandomValues(new Uint8Array(16));return ['pbkdf2-sha256',KDF_ITERATIONS,b64(salt),b64(await passwordDigest(secret,password,salt))].join('$');
}
async function verifyPassword(secret,password,stored){
 try{const [alg,n,salt,hash,...extra]=String(stored).split('$');if(alg!=='pbkdf2-sha256'||Number(n)!==KDF_ITERATIONS||extra.length)return false;const s=unb64(salt),d=unb64(hash);if(s.length!==16||d.length!==32)return false;return safeEqual(await passwordDigest(secret,password,s,KDF_ITERATIONS),d);}catch{return false;}
}
async function issueToken(secret,user){
 const t=Math.floor(now()/1000);
 const unsigned=encode(HEADER)+'.'+encode({sub:user.id,iat:t,exp:t+TOKEN_SECONDS,ver:user.token_version,iss:'animevn-d1',aud:'animevn-api'});
 return unsigned+'.'+b64(await hmac(secret,'animevn:session:v1:'+unsigned));
}
async function userFromRequest(req,env,db){
 const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i)?.[1];
 if(!token||token.length>1500)throw error(401,'Vui lòng đăng nhập.');
 let claim;
 try{
  const [h,p,s]=token.split('.');
  if(h!==encode(HEADER))throw new Error();
  if(!await crypto.subtle.verify('HMAC',await importHmac(env.AUTH_SECRET),unb64(s),encoder.encode('animevn:session:v1:'+h+'.'+p)))throw new Error();
  claim=JSON.parse(decoder.decode(unb64(p)));
  const t=Math.floor(now()/1000);
  if(claim.iss!=='animevn-d1'||claim.aud!=='animevn-api'||typeof claim.sub!=='string'||claim.sub.length>64||!Number.isInteger(claim.ver)||!Number.isInteger(claim.iat)||!Number.isInteger(claim.exp)||claim.iat>t+30||claim.exp<=t||claim.exp!==claim.iat+TOKEN_SECONDS)throw new Error();
 }catch{throw error(401,'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');}
 const user=await first(db,'SELECT * FROM accounts WHERE id=? AND token_version=?',claim.sub,claim.ver);
 if(!user)throw error(401,'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
 return user;
}
const publicUser=u=>({userId:u.id,username:u.username,email:u.email,avatar:accountAvatar(u.id,u.avatar)});
async function authResponse(env,user,status=200){return json({success:true,data:{...publicUser(user),token:await issueToken(env.AUTH_SECRET,user)}},status);}
async function limit(db,env,scope,identity,max,bucketSeconds=600){
 const key=b64(await hmac(env.AUTH_SECRET,'animevn:rate:'+scope+':'+identity)), bucket=Math.floor(now()/1000/bucketSeconds);
 const row=await first(db,'INSERT INTO account_rate_limits(rate_key,bucket,count) VALUES (?,?,1) ON CONFLICT(rate_key) DO UPDATE SET count=CASE WHEN bucket=excluded.bucket THEN count+1 ELSE 1 END,bucket=excluded.bucket RETURNING count',key,bucket);
 if(!row||row.count>max)throw error(429,'Thử quá nhiều lần. Vui lòng thử lại sau.');
 // Delete expired rows occasionally without introducing an unbounded expensive write.
 if(Math.random()<0.02)await run(db,'DELETE FROM account_rate_limits WHERE bucket<?',Math.floor(now()/1000/600)-144);
}
function textField(value,name,max,allowNumber=false){
 if(allowNumber&&typeof value==='number'&&Number.isFinite(value))value=String(value);
 if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001F\u007F]/.test(value))throw error(400,name+' không hợp lệ.');
 return value.trim();
}
function safeImage(value){
 if(value==='/anime-placeholder.svg')return value;
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1200)return u.href;}catch{}
 return '/anime-placeholder.svg';
}
function savedAnime(a){
 if(!a||typeof a!=='object')throw error(400,'Anime không hợp lệ.');
 const id=textField(a.id,'Mã anime',200),name=textField(a.name,'Tên anime',300);
 const eps=a.episodes&&typeof a.episodes==='object'&&!Array.isArray(a.episodes)?a.episodes:{};
 const episodes={};
 for(const k of ['sub','dub','total'])if(Number.isInteger(eps[k])&&eps[k]>=0&&eps[k]<=100000)episodes[k]=eps[k];
 return {id,name,poster:safeImage(a.poster),episodes};
}
function viewAnime(row){return {_id:row.anime_id,id:row.anime_id,name:row.name,poster:row.poster,episodes:JSON.parse(row.episodes_json),createdAt:new Date(row.created_at).toISOString()};}
function viewEpisode(row){return {_id:row.id,animeId:row.anime_id,episodeId:row.episode_id,episodeNumber:row.episode_number,animeName:row.anime_name,category:row.category,server:row.server,EpisodeImage:row.image,watchedAt:new Date(row.watched_at).toISOString()};}
async function handleAuth(req,env,db,path,method){
 if(method==='POST'&&['/api/auth/signup','/api/auth/signin'].includes(path)){
  const b=await body(req),email=normalizeEmail(b.email),ip=req.headers.get('CF-Connecting-IP')||'unknown';
  const signup=path.endsWith('/signup');
  await limit(db,env,signup?'signup-ip':'login-ip',ip,signup?10:40);
  await limit(db,env,signup?'signup-email':'login-email',email,signup?5:10);
  if(signup){
   const username=normalizeUsername(b.username),password=checkPassword(b.password);
   const id=random(),t=now(),passwordHash=await hashPassword(env.AUTH_SECRET,password),avatar=accountAvatar(id);
   try{
    await run(db,'INSERT INTO accounts(id,username,username_key,email,password_hash,avatar,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',id,username,username.toLowerCase(),email,passwordHash,avatar,t,t);
   }catch(e){
    const exists=await first(db,'SELECT email,username_key FROM accounts WHERE email=? OR username_key=?',email,username.toLowerCase());
    if(exists)throw error(409,exists.email===email?'Email đã được đăng ký.':'Username is already taken. Please choose a different username.');
    throw e;
   }
   return authResponse(env,{id,username,email,avatar,token_version:1},201);
  }
  const password=checkPassword(b.password,1),u=await first(db,'SELECT * FROM accounts WHERE email=?',email);
  // Unknown users still run the KDF to avoid an obvious timing distinction.
  const valid=u?await verifyPassword(env.AUTH_SECRET,password,u.password_hash):(await passwordDigest(env.AUTH_SECRET,password,new Uint8Array(16)),false);
  if(!u||!valid)throw error(401,'Email hoặc mật khẩu không đúng.');
  return authResponse(env,u);
 }
 if(path==='/api/auth/google')throw error(503,'Đăng nhập Google chưa được cấu hình.');
 const u=await userFromRequest(req,env,db);
 if(method==='GET'&&path==='/api/auth/profile')return json({success:true,data:publicUser(u)});
 if(method==='DELETE'&&path==='/api/auth/delete'){
  const b=req.headers.get('Content-Type')?.toLowerCase().includes('application/json')?await body(req):{};if(b.userId&&b.userId!==u.id)throw error(403,'Không có quyền thực hiện.');
  await db.batch([stmt(db,'DELETE FROM user_anime_lists WHERE user_id=?',u.id),stmt(db,'DELETE FROM user_watch_history WHERE user_id=?',u.id),stmt(db,'DELETE FROM user_chat_messages WHERE user_id=?',u.id),stmt(db,'DELETE FROM accounts WHERE id=?',u.id)]);
  return json({success:true,message:'Đã xóa tài khoản.'});
 }
 if(method==='PUT'&&path==='/api/auth/update'){
  const b=await body(req);if(b.userId&&b.userId!==u.id)throw error(403,'Không có quyền thực hiện.');
  const username=normalizeUsername(b.username);
  try{await run(db,'UPDATE accounts SET username=?,username_key=?,updated_at=? WHERE id=?',username,username.toLowerCase(),now(),u.id);}catch(e){if(await first(db,'SELECT id FROM accounts WHERE username_key=? AND id<>?',username.toLowerCase(),u.id))throw error(409,'Username is already taken. Please choose a different username.');throw e;}
  return json({success:true,data:publicUser({...u,username})});
 }
 if((method==='POST'||method==='PUT')&&path==='/api/auth/password'){
  const b=await body(req);await limit(db,env,'change-password',u.id,5);
  const old=checkPassword(b.currentPassword,1),next=checkPassword(b.newPassword);
  if(!await verifyPassword(env.AUTH_SECRET,old,u.password_hash))throw error(401,'Mật khẩu hiện tại không đúng.');
  const hash=await hashPassword(env.AUTH_SECRET,next);
  const result=await run(db,'UPDATE accounts SET password_hash=?,token_version=token_version+1,updated_at=? WHERE id=? AND token_version=?',hash,now(),u.id,u.token_version);
  if(!changes(result))throw error(409,'Vui lòng đăng nhập lại và thử lại.');
  return authResponse(env,{...u,token_version:u.token_version+1});
 }
 return fail(404,'Không tìm thấy API.');
}
async function handleLists(req,env,db,path,method){
 const u=await userFromRequest(req,env,db);
 if(path==='/api/userAnime/anime-lists'&&method==='GET'){
  const rows=await all(db,'SELECT * FROM user_anime_lists WHERE user_id=? ORDER BY created_at DESC LIMIT 2000',u.id);
  return json({success:true,favorites:rows.filter(x=>x.list_type==='favorites').map(viewAnime),watchlist:rows.filter(x=>x.list_type==='watchlist').map(viewAnime)});
 }
 const matched=path.match(/^\/api\/userAnime\/(favorites|watchlist)(?:\/([^/]+))?$/);
 if(matched){
  const [,list,id]=matched;
  if(method==='POST'&&!id){
   const a=savedAnime((await body(req)).anime);
   const r=await run(db,'INSERT INTO user_anime_lists(user_id,list_type,anime_id,name,poster,episodes_json,created_at) SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM user_anime_lists WHERE user_id=? AND list_type=?)<1000 ON CONFLICT(user_id,list_type,anime_id) DO NOTHING',u.id,list,a.id,a.name,a.poster,JSON.stringify(a.episodes),now(),u.id,list);
   if(!changes(r)){if(await first(db,'SELECT anime_id FROM user_anime_lists WHERE user_id=? AND list_type=? AND anime_id=?',u.id,list,a.id))throw error(400,list==='favorites'?'Anime đã có trong danh sách yêu thích.':'Anime đã có trong danh sách xem sau.');throw error(409,'Danh sách đã đạt giới hạn 1.000 anime.');}
   return json({success:true,message:list==='favorites'?'Đã thêm vào yêu thích.':'Đã thêm vào xem sau.',anime:{...a,_id:a.id}});
  }
  if(method==='DELETE'&&id){
   let decoded;try{decoded=decodeURIComponent(id);}catch{throw error(400,'Mã anime không hợp lệ.');}
   const animeId=textField(decoded,'Mã anime',200);
   await run(db,'DELETE FROM user_anime_lists WHERE user_id=? AND list_type=? AND anime_id=?',u.id,list,animeId);
   return json({success:true,message:'Đã xóa khỏi danh sách.',animeId});
  }
 }
 if(path==='/api/userAnime/history'){
  if(method==='GET')return json({success:true,history:(await all(db,'SELECT * FROM user_watch_history WHERE user_id=? ORDER BY watched_at DESC LIMIT 500',u.id)).map(viewEpisode)});
  if(method==='POST'){
   const b=await body(req),row={id:random(),user_id:u.id,anime_id:textField(b.animeId,'Mã anime',200),episode_id:textField(b.episodeId,'Mã tập',300),episode_number:textField(b.episodeNumber,'Số tập',40,true),anime_name:textField(b.animeName,'Tên anime',300),category:b.category,server:textField(b.server,'Máy chủ',80),image:safeImage(b.EpisodeImage),watched_at:now()};
   if(!['sub','dub'].includes(row.category))throw error(400,'Loại tập không hợp lệ.');
   await run(db,'INSERT INTO user_watch_history(id,user_id,anime_id,episode_id,episode_number,anime_name,category,server,image,watched_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,anime_id,episode_id,category,server) DO UPDATE SET watched_at=excluded.watched_at,anime_name=excluded.anime_name,episode_number=excluded.episode_number,image=excluded.image',row.id,row.user_id,row.anime_id,row.episode_id,row.episode_number,row.anime_name,row.category,row.server,row.image,row.watched_at);
   const result=await first(db,'SELECT * FROM user_watch_history WHERE user_id=? AND anime_id=? AND episode_id=? AND category=? AND server=?',u.id,row.anime_id,row.episode_id,row.category,row.server);
   return json({success:true,episodeData:viewEpisode(result)});
  }
 }
 return fail(404,'Không tìm thấy API.');
}
const viewMessage=row=>({id:row.id,role:row.role,content:row.content,timestamp:new Date(row.created_at).toISOString(),date:new Date(row.created_at).toISOString().slice(0,10)});
async function handleChat(req,env,db,path,method){
 const u=await userFromRequest(req,env,db);
 if(path==='/api/ai/history'&&method==='GET'){
  const messages=(await all(db,'SELECT * FROM user_chat_messages WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 200',u.id)).reverse().map(viewMessage);return json({messages});
 }
 if(path==='/api/ai/history'&&method==='DELETE'){
  await run(db,'DELETE FROM user_chat_messages WHERE user_id=?',u.id);return json({message:'Đã xóa lịch sử trò chuyện.'});
 }
 if(path==='/api/ai/chat'&&method==='POST'){
  if(!env.OPENROUTER_API_KEY)throw error(503,'Trợ lý AI chưa được cấu hình.');
  await limit(db,env,'chat-user',u.id,30);
  const b=await body(req);const message=typeof b.message==='string'?b.message.trim():'';
  if(!message||message.length>4000)throw error(400,'Tin nhắn phải từ 1 đến 4.000 ký tự.');
  const previous=(await all(db,'SELECT role,content FROM user_chat_messages WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 16',u.id)).reverse().map(x=>({role:x.role,content:x.content.slice(0,4000)}));
  const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+env.OPENROUTER_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'openrouter/free',messages:[{role:'system',content:'Bạn là Ani-Bot, trợ lý anime thân thiện, trả lời tiếng Việt và định dạng dễ đọc. Không cung cấp nguồn phim vi phạm bản quyền.'},...previous,{role:'user',content:message}],max_tokens:2000}),signal:AbortSignal.timeout(25000),redirect:'error'});
  if(!response.ok||!response.headers.get('Content-Type')?.includes('application/json'))throw error(502,'Trợ lý AI miễn phí chưa thể trả lời.');
  const result=await response.json();const reply=result?.choices?.[0]?.message?.content;
  if(typeof reply!=='string'||!reply.trim())throw error(502,'Trợ lý AI chưa thể trả lời.');
  const t=now(),a={id:random(),role:'user',content:message,created_at:t},c={id:random(),role:'assistant',content:reply.slice(0,12000),created_at:t+1};
  await db.batch([stmt(db,'INSERT INTO user_chat_messages(id,user_id,role,content,created_at) VALUES(?,?,?,?,?)',a.id,u.id,a.role,a.content,a.created_at),stmt(db,'INSERT INTO user_chat_messages(id,user_id,role,content,created_at) VALUES(?,?,?,?,?)',c.id,u.id,c.role,c.content,c.created_at)]);
  return json({reply:c.content,model:typeof result.model==='string'?result.model:null,messages:{user:viewMessage(a),assistant:viewMessage(c)}});
 }
 return fail(404,'Không tìm thấy API.');
}
export async function handleD1Api(req,env){
 const p=new URL(req.url).pathname;
 if(!/^\/api\/(auth|userAnime|ai)(\/|$)/.test(p))return null;
 try{
  const db=binding(env),method=req.method.toUpperCase();
  if(method==='OPTIONS')return fail(405,'Chỉ hỗ trợ yêu cầu cùng nguồn.');
  const origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)throw error(403,'Yêu cầu khác nguồn không được hỗ trợ.');
  if(p.startsWith('/api/auth/'))return await handleAuth(req,env,db,p,method);
  if(p.startsWith('/api/userAnime/'))return await handleLists(req,env,db,p,method);
  if(p.startsWith('/api/ai/'))return await handleChat(req,env,db,p,method);
  return fail(404,'Không tìm thấy API.');
 }catch(e){return fail(e?.status||500,e?.status?e.message:'Không thể xử lý yêu cầu. Vui lòng thử lại.');}
}
