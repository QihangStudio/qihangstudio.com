import {WORK_SHARE_URL} from './share-model.js';
export function setupSharePanel({api,t,onCount,opener=document.querySelector('#shareWork'),getContext=()=>({url:WORK_SHARE_URL,title:t('workTitle'),qr:'/assets/share/lalm-qr.png',endpoint:'presentation/share'})}){
 const $=s=>document.querySelector(s),dialog=$('#shareDialog'),status=$('#shareStatus');
 let busy=false;
 function localize(){for(const e of dialog.querySelectorAll('[data-ui]'))e.textContent=t(e.dataset.ui);$('#closeShare').ariaLabel=t('close');$('#shareQR').alt=getContext().title; if(getContext().artwork){$('#shareTitle').textContent=getContext().title;dialog.querySelector('[data-ui=shareIntro]').textContent=t('shareArtworkIntro');}}
 async function record(channel,context=getContext()){try{const result=await api(context.endpoint,{channel});onCount(result.shares,context);}catch{status.textContent=t('shareCountError');}}
 function detail(channel){for(const panel of dialog.querySelectorAll('[data-share-detail]'))panel.hidden=panel.dataset.shareDetail!==channel;for(const button of dialog.querySelectorAll('[data-share-channel]'))button.ariaPressed=String(button.dataset.shareChannel===channel);}
 async function copy(channel){if(busy)return;busy=true;const context=getContext();try{await navigator.clipboard.writeText(context.url);status.textContent=t('copied');await record(channel,context);}catch{status.textContent=t('error');$('#shareURL').focus();$('#shareURL').select();}finally{busy=false;}}
 opener.onclick=()=>{status.textContent='';detail('');const context=getContext();$('#shareURL').value=context.url;$('#shareQR').src=context.qr;dialog.querySelector('[data-share-launch=wechat]').href=context.qr;localize();dialog.showModal();};
 $('#closeShare').onclick=()=>window.closeStudioDialog(dialog);
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)window.closeStudioDialog(dialog);});
 dialog.addEventListener('close',()=>opener.focus({preventScroll:true}));
 $('#shareURL').value=WORK_SHARE_URL;
 for(const button of dialog.querySelectorAll('[data-share-channel]'))button.onclick=async()=>{
  const channel=button.dataset.shareChannel;status.textContent='';detail(channel);
  if(channel==='copy'){await copy(channel);return;}
  if(channel==='messages'&&typeof navigator.share==='function'){
   const context=getContext();try{await navigator.share({title:context.title,url:context.url});status.textContent=t('sharePrepared');await record(channel,context);}catch(e){if(e.name!=='AbortError')status.textContent=t('shareMessagesHelp');}
  }
 };
 for(const button of dialog.querySelectorAll('[data-share-copy]'))button.onclick=()=>copy(button.dataset.shareCopy);
 for(const link of dialog.querySelectorAll('[data-share-launch]'))link.addEventListener('click',()=>{status.textContent=t('sharePrepared');record(link.dataset.shareLaunch);});
 document.addEventListener('studio:language-change',localize);localize();
}
