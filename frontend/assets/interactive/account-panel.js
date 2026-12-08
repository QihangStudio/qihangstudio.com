export function createAccountPanel({dialog,t,getUser,ownerOnly=()=>false,onMode,api}){
 const summary=document.createElement('section');summary.className='account-summary';const details=document.createElement('section');details.className='account-details';dialog.querySelector('.identity-help').after(summary);dialog.querySelector('.avatar-options').after(details);
 let activeMode='',data=null,sequence=0;
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const avatar=id=>{const image=node('img');image.className='user-avatar profile-avatar';image.src='/assets/avatars/'+id+'.webp';image.alt='';return image;};
 function render(mode=activeMode){activeMode=mode;const user=getUser(),shown=user&&['myProfile','settings'].includes(mode);summary.hidden=!shown;details.hidden=!shown;summary.replaceChildren();details.replaceChildren();if(!shown)return;
  summary.append(avatar(user.avatar),node('h3',user.nickname),node('p','UID '+user.uid),node('p',t(user.permanent?'permanentAccount':'guestAccount')));
  if(user.role&&user.role!=='user')summary.append(node('p',t({owner:'roleOwner',admin:'roleAdmin',moderator:'roleModerator'}[user.role]),'account-role'));
  if(mode==='settings')details.append(node('h3',t('accountSection')));
  if(user.permanent)details.append(node('p',t('verifiedStatus')+' · '+user.email),node('p',t('accountSecurity')));
  else {details.append(node('p',t('guestNotice')));if(user.expires)details.append(node('p',t('expiresAt').replace('{date}',new Date(user.expires*1000).toLocaleString(document.documentElement.lang))));}
  const action=node('button',t(user.permanent?'changePassword':ownerOnly()?'creatorUpgrade':'upgrade'));action.type='button';action.className='account-secondary';action.onclick=()=>onMode(user.permanent?'changePassword':'upgrade');details.append(action);
  if(mode==='myProfile'){
   const groups=[['myComments',data?.comments?.filter(c=>!c.parent_id)],['myReplies',data?.comments?.filter(c=>c.parent_id)],['myPresentationLikes',data?.presentationLikes],['myCommentLikes',data?.commentLikes]];
   for(const [key,items] of groups){details.append(node('h3',t(key)));if(!data){details.append(node('p',t('wait')));continue;}if(!items?.length){details.append(node('p',t('noActivity')));continue;}const list=node('ul');for(const item of items){const li=node('li'),link=node('a',item.body||'Lake of Art, Loch of Memory');link.href='/notes/lake-of-art-loch-of-memory/?slide='+(Number.isInteger(item.slide)?item.slide:1);li.append(link);if(item.status==='pending')li.append(node('small',' · '+t('pending')));list.append(li);}details.append(list);}
  }
 }
 return {render,previewAvatar(id){if(activeMode==='settings'){const image=summary.querySelector('img');if(image)image.src='/assets/avatars/'+id+'.webp';}},async load(){const n=++sequence;data=null;render();try{const result=await api('account/profile');if(n===sequence&&result.user.uid===getUser()?.uid){data=result;render();}}catch(e){if(n===sequence)details.append(node('p',e.message));}}};
}
