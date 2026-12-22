import React from 'react';
import { accountAvatar } from '../../../Backend/services/account-avatar.js';

export default function AccountAvatar({user,alt='Ảnh đại diện',className}){
 const src=accountAvatar(user?.userId||user?.id||user?._id,user?.avatar);
 return <img src={src} alt={alt} className={className} referrerPolicy="no-referrer"
  onError={event=>{const image=event.currentTarget;if(image.getAttribute('src')!=='/account-avatar-default.svg')image.src='/account-avatar-default.svg';}}/>;
}
