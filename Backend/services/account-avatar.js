// The four default avatar URLs from the original Aniverse signup controller.
// An account UUID chooses one once, and also gives legacy placeholder accounts
// a stable image without rewriting data or exposing their email/username.
export const ACCOUNT_AVATARS=Object.freeze([
 'https://i.pinimg.com/736x/d8/0b/66/d80b66f5bf5d26f092df1f1cf955091a.jpg',
 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQvLwij0Omv_jDGnlNxCNZkbJNyaMjXBQpaag&s',
 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRy4_AiX3WacNPxG3EAZH1c-C081edxgFtE-g&s',
 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR68NkGAwFzlZKSFDuEdFszcI8oHeKM01hr3A&s',
]);
export function accountAvatar(userId,stored){
 // Preserve existing explicitly assigned HTTPS avatar URLs.
 if(typeof stored==='string'){
  try{const url=new URL(stored);if(url.protocol==='https:'&&!url.username&&!url.password)return url.href;}catch{}
 }
 if(typeof userId!=='string'||!userId)return '/account-avatar-default.svg';
 let hash=2166136261;
 for(let i=0;i<userId.length;i++)hash=Math.imul(hash^userId.charCodeAt(i),16777619);
 return ACCOUNT_AVATARS[(hash>>>0)%ACCOUNT_AVATARS.length];
}
