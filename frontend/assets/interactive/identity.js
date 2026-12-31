import {setupTerms} from './terms.js';
import {validEmail} from './auth-input.js';
import {createAccountPanel} from './account-panel.js';
import {copy} from './copy.js';
export const lang=()=>({'zh-CN':'zh'}[document.documentElement.lang]||document.documentElement.lang||'en');
export const t=k=>(copy[lang()]||copy.en)[k]||copy.en[k]||k;
export async function api(path,body,method){
 const failure=(code,details={})=>{
  const messageKey=Object.hasOwn(copy.en,code)?code:'error';
  return Object.assign(new Error(t(messageKey)),{code,...details});
 };
 let response;
 try{
  response=await fetch('/api/'+path,{
   method:method||(body?'POST':'GET'),credentials:'same-origin',
   headers:{'Content-Type':'application/json','X-Studio-Language':lang()},
   ...(body?{body:JSON.stringify(body)}:{})
  });
 }catch{throw failure('networkError');}
 let data;
 try{data=await response.json();}catch{throw failure('unavailable');}
 if(!response.ok){
  const code=typeof data?.error==='string'?data.error:'error';
  if(code==='termsRequired'&&response.status===403)terms.prompt();
  throw failure(code,{status:response.status,retryAfter:data?.retryAfter||Number(response.headers.get('Retry-After'))});
 }
 return data;
}
if(![...document.querySelectorAll('link[rel=stylesheet]')].some(link=>link.href===new URL('styles.css',import.meta.url).href)){const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('styles.css',import.meta.url);document.head.append(css);}
document.getElementById('identityFallback')?.remove();
const button=document.createElement('button');button.className='identity-button';button.type='button';document.querySelector('.nav-wrap')?.append(button);
const menu=document.createElement('div');menu.className='identity-menu';menu.id='studio-account-menu';menu.setAttribute('role','menu');menu.hidden=true;button.setAttribute('aria-controls',menu.id);button.setAttribute('aria-expanded','false');document.body.append(menu);
let user=null,config,selected='',mode='logIn',turnstileId,linkToken='',statusKey='',statusSeconds=0,opener=button;
const dialog=document.createElement('dialog');dialog.className='identity-dialog';dialog.innerHTML='<form><h2 id="studio-identity-title"></h2><div class="identity-tabs"></div><p class="identity-help"></p><div class="identity-field" data-field="email"><label for="studio-email"></label><input id="studio-email" name="email" type="email" autocomplete="email" inputmode="email"></div><div class="identity-field" data-field="currentPassword"><label for="studio-current-password"></label><input id="studio-current-password" name="currentPassword" type="password" autocomplete="current-password"></div><div class="identity-field" data-field="password"><label for="studio-password"></label><input id="studio-password" name="password" type="password"></div><div class="identity-field" data-field="confirmPassword"><label for="studio-confirm"></label><input id="studio-confirm" name="confirmPassword" type="password" autocomplete="new-password"></div><div class="identity-field" data-field="nickname"><label for="studio-nickname"></label><input id="studio-nickname" name="nickname" autocomplete="nickname"></div><fieldset class="avatar-options"></fieldset><div class="turnstile-host"></div><button type="button" class="identity-forgot"></button><p class="identity-status" role="status" aria-live="polite"></p><div class="identity-actions"><button type="button" class="identity-cancel"></button><button type="submit" class="identity-save"></button><button type="button" class="identity-logout" hidden></button></div></form>';dialog.setAttribute('aria-labelledby','studio-identity-title');document.body.append(dialog);
const form=dialog.querySelector('form'),status=dialog.querySelector('.identity-status'),field=name=>form.elements.namedItem(name);
const terms=setupTerms({api,t,lang,authDialog:dialog,getUser:()=>user});
const accountPanel=createAccountPanel({dialog,t,getUser:()=>user,ownerOnly:()=>config?.permanentRegistration==='owner-only',onMode:open,api});
const profiles=()=>['guest','signUp'].includes(mode);
const passwordModes=()=>['logIn','signUp','upgrade','verifyEmail','resetPassword','changePassword'].includes(mode);
function statusMessage(key,seconds=0){statusKey=key;statusSeconds=seconds;status.textContent=t(({invalid:'warningInvalid',rate:'warningRate',blocked:'warningBlocked',forbidden:'warningForbidden'}[key]||key)).replace('{seconds}',String(seconds))+((key==='emailSent'&&['signUp','upgrade'].includes(mode))?' '+t('emailAlreadyRegistered'):'');}
function paint(){
 settingsLink.textContent=t('settings');
 settingsLink.hidden=!!user;
 button.ariaLabel=user?user.nickname:t('login');dialog.dataset.mode=mode;button.setAttribute('aria-expanded',String(!menu.hidden));button.replaceChildren();if(user){const img=document.createElement('img');img.src='/assets/avatars/'+user.avatar+'.webp';img.alt='';img.className='user-avatar';const nick=document.createElement('span');nick.className='identity-nickname';nick.textContent=user.nickname;const chevron=document.createElement('span');chevron.className='identity-chevron';chevron.setAttribute('aria-hidden','true');chevron.textContent='⌄';button.append(img,nick,chevron);button.title='UID '+user.uid;}else {button.textContent=t('login');button.removeAttribute('title');}
 dialog.querySelector('h2').textContent=t(mode==='myProfile'?'accountActivity':config?.permanentRegistration==='owner-only'&&mode==='signUp'?'creatorSignup':mode);const tabs=dialog.querySelector('.identity-tabs');tabs.replaceChildren();if(!user&&!['verifyEmail','resetPassword'].includes(mode))for(const name of ['logIn','signUp','guest']){const b=document.createElement('button');b.type='button';b.textContent=t(config?.permanentRegistration==='owner-only'&&name==='signUp'?'creatorSignup':name);b.setAttribute('aria-pressed',String(mode===name));b.onclick=()=>setMode(name);tabs.append(b);}
 const help=mode==='verifyEmail'?t('verifyHelp'):mode==='resetPassword'?t('resetHelp'):mode==='guest'?t(config?.permanentRegistration==='owner-only'?'guestOwnerOnlyNotice':'guestNotice'):mode==='signUp'?t('signupInstructions'):mode==='upgrade'?t('emailInstructions'):mode==='changePassword'?t('accountSecurity'):'';dialog.querySelector('.identity-help').textContent=config?.permanentRegistration==='owner-only'&&['signUp','upgrade'].includes(mode)?t('registrationClosed'):help;
 const shown={currentPassword:mode==='changePassword',email:['logIn','signUp','upgrade','forgotPassword'].includes(mode),password:passwordModes(),confirmPassword:['signUp','upgrade','resetPassword','changePassword'].includes(mode),nickname:profiles()};
 for(const [name,visible] of Object.entries(shown)){const box=dialog.querySelector(`[data-field="${name}"]`);box.hidden=!visible;box.querySelector('label').textContent=t(name);field(name).disabled=!visible;field(name).required=visible;}
 field('password').autocomplete=['logIn','verifyEmail'].includes(mode)?'current-password':'new-password';
 dialog.querySelector('.avatar-options').hidden=!profiles();dialog.querySelector('.avatar-options').setAttribute('aria-label',t('avatar'));
 dialog.querySelector('.identity-forgot').hidden=mode!=='logIn';dialog.querySelector('.identity-forgot').textContent=t('forgotPassword');dialog.querySelector('.identity-cancel').textContent=t('cancel');dialog.querySelector('.identity-save').hidden=mode==='myProfile';dialog.querySelector('.identity-save').textContent=t(mode);dialog.querySelector('.identity-logout').hidden=true;dialog.querySelector('.identity-logout').textContent=t('logout');dialog.querySelector('.turnstile-host').hidden=!['guest','signUp'].includes(mode);dialog.querySelectorAll('.avatar-options button').forEach((b,i)=>b.setAttribute('aria-label',t('avatar')+' '+(i+1)));accountPanel.render(mode);if(statusKey)statusMessage(statusKey,statusSeconds);
}
async function challengeWidget(){if(!['guest','signUp'].includes(mode)||!config?.turnstileSiteKey)return;try{if(!window.turnstile)await new Promise((resolve,reject)=>{let s=document.querySelector('script[data-studio-turnstile]');if(s){s.addEventListener('load',resolve,{once:true});s.addEventListener('error',reject,{once:true});return;}s=document.createElement('script');s.dataset.studioTurnstile='true';s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=resolve;s.onerror=reject;document.head.append(s);});if(turnstileId!==undefined)window.turnstile.reset(turnstileId);else turnstileId=window.turnstile.render(dialog.querySelector('.turnstile-host'),{sitekey:config.turnstileSiteKey,action:'register',appearance:'interaction-only'});}catch{statusMessage('unavailable');}}
export function renderAvatars(grid,avatars,selected,onSelect){
 grid.replaceChildren();
 for(const [i,id] of avatars.entries()){
  const b=document.createElement('button');
  b.type='button';
  b.setAttribute('aria-label',t('avatar')+' '+(i+1));
  b.setAttribute('aria-pressed',String(id===selected));
  const img=document.createElement('img');
  img.src='/assets/avatars/'+id+'.webp';
  img.alt='';
  b.append(img);
  b.onclick=()=>{
   for(const x of grid.children)x.setAttribute('aria-pressed',String(x===b));
   onSelect(id);
  };
  grid.append(b);
 }
}
function setMode(value){mode=value;terms.updateMode(mode);statusKey='';status.textContent='';field('password').value='';field('confirmPassword').value='';field('currentPassword').value='';paint();challengeWidget();}
function announce(){paint();document.dispatchEvent(new CustomEvent('studio:identity-change',{detail:{user}}));}
async function open(value){
 opener=document.activeElement||button;
 menu.hidden=true;
 if(['profile','settings'].includes(value)){
  button.setAttribute('aria-expanded','false');
  if(document.querySelector('main.settings')){
   document.querySelector('main.settings').focus();
   window.scrollTo(0,0);
  }else location.assign('/account/');
  return;
 }
 setMode(value||(user?'myProfile':'logIn'));
 if(user&&mode==='myProfile'){
  api('account/activity',{action:'account'}).then(r=>{
   if(user?.uid===r.user.uid){user=r.user;paint();}
  }).catch(()=>{});
  accountPanel.load();
 }
 field('nickname').value=user?.nickname||'';
 field('email').value=user?.email||'';
 if(!dialog.open)dialog.showModal();
 if(mode==='myProfile')dialog.querySelector('.identity-cancel').focus();
 try{
  config=await api('config');
  paint();
  selected=user?.avatar||config.avatars[0];
  renderAvatars(dialog.querySelector('.avatar-options'),config.avatars,selected,id=>{selected=id;});
  await challengeWidget();
 }catch(e){statusMessage(e.code||'unavailable');}
}
async function logout(){try{await api('logout',{});user=null;menu.hidden=true;announce();window.closeStudioDialog(dialog);}catch(e){statusMessage(e.code||'error');}}
function placeMenu(){const r=button.getBoundingClientRect();menu.style.top=Math.min(r.bottom+10,innerHeight-120)+'px';menu.style.right=Math.max(8,innerWidth-r.right)+'px';menu.style.maxHeight=Math.max(120,innerHeight-r.bottom-24)+'px';}
function icon(path){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',path);svg.append(line);return svg;}
button.onclick=e=>{e.stopPropagation();if(!user){open();return;}const closing=!menu.hidden;menu.replaceChildren();const header=document.createElement('div');header.className='account-menu-header';const image=document.createElement('img');image.className='user-avatar';image.src='/assets/avatars/'+user.avatar+'.webp';image.alt='';const identity=document.createElement('div');const name=document.createElement('strong');name.textContent=user.nickname;const uid=document.createElement('small');uid.textContent=t(user.permanent?'permanentAccount':'guestAccount')+' · UID '+user.uid+(user.role==='owner'?' · '+t('roleOwner'):'');identity.append(name,uid);header.append(image,identity);menu.append(header);
 const item=(key,path,action)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');const label=document.createElement('span');label.textContent=t(key);b.append(icon(path),label);b.onclick=action;menu.append(b);return b;};
 const settings=item('settings','M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M9 15v6',()=>open('settings'));
 item('logout','M10 5H4v14h6M13 8l4 4-4 4M8 12h13',logout).className='account-logout';menu.hidden=closing;placeMenu();paint();if(!menu.hidden)settings.focus();};
window.addEventListener('resize',()=>{if(!menu.hidden)placeMenu();});window.addEventListener('scroll',()=>{if(!menu.hidden)placeMenu();},{passive:true});
document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!button.contains(e.target)){menu.hidden=true;button.setAttribute('aria-expanded','false');}});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){menu.hidden=true;button.setAttribute('aria-expanded','false');button.focus();}});
dialog.querySelector('.identity-cancel').onclick=()=>window.closeStudioDialog(dialog);dialog.querySelector('.identity-forgot').onclick=()=>setMode('forgotPassword');dialog.querySelector('.identity-logout').onclick=logout;
dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const bounds=dialog.getBoundingClientRect();if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)window.closeStudioDialog(dialog);});
field('email').addEventListener('invalid',event=>{
 event.preventDefault();
 statusMessage('emailInvalid');
 field('email').focus();
});
form.onsubmit=async e=>{e.preventDefault();const save=dialog.querySelector('.identity-save');save.disabled=true;const activeMode=mode,restoreFocus=document.activeElement===save;try{
 if(['signUp','upgrade','resetPassword','changePassword'].includes(mode)&&field('password').value!==field('confirmPassword').value){statusMessage('passwordMismatch');return;}
 if(!field('email').disabled&&!validEmail(field('email').value)){
  statusMessage('emailInvalid');field('email').focus();return;
 }
 const paths={logIn:'account/login',signUp:'account/signup',guest:'register',changePassword:'account/change-password',upgrade:'account/upgrade',forgotPassword:'account/forgot',verifyEmail:'account/verify',resetPassword:'account/reset'};
 const result=await api(paths[mode],{...terms.submission(),locale:document.documentElement.lang,email:field('email').value,currentPassword:field('currentPassword').value,password:field('password').value,confirmPassword:field('confirmPassword').value,nickname:field('nickname').value,avatar:selected,token:['verifyEmail','resetPassword'].includes(mode)?linkToken:undefined,turnstile:window.turnstile&&turnstileId!==undefined?window.turnstile.getResponse(turnstileId):''},'POST');
 if(result.user){user=result.user;announce();field('password').value='';field('confirmPassword').value='';if(['verifyEmail','resetPassword'].includes(activeMode)){setMode('myProfile');accountPanel.load();statusMessage(activeMode==='verifyEmail'?'verified':'passwordChanged');linkToken='';}else if(activeMode==='changePassword'){setMode('myProfile');accountPanel.load();statusMessage('passwordChanged');}else window.closeStudioDialog(dialog);}
 else {terms.reset();statusMessage('emailSent');field('password').value='';field('confirmPassword').value='';}
 }catch(e){
  if(e.code==='termsChanged'||e.code==='termsRequired')await terms.stale();
  const key=Object.hasOwn(copy.en,e.code)||['invalid','rate','blocked','forbidden'].includes(e.code)?e.code:'error';
  statusMessage(key,e.retryAfter);if(window.turnstile&&turnstileId!==undefined)window.turnstile.reset(turnstileId);}finally{save.disabled=false;if(restoreFocus&&dialog.open)save.focus({preventScroll:true});}};
menu.addEventListener('keydown',e=>{const items=[...menu.querySelectorAll('button')],i=items.indexOf(document.activeElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items[n].focus();}});
dialog.addEventListener('close',()=>{linkToken='';field('password').value='';field('confirmPassword').value='';field('currentPassword').value='';button.setAttribute('aria-expanded','false');if(opener?.isConnected&&opener.getClientRects().length)opener.focus();else button.focus();});
const ready=api('me').then(r=>{user=r.user;announce();return user;}).catch(()=>{paint();return null;});
export async function saveProfile(values){
 const response=await api('profile',values,'PUT');
 if(user?.uid===response.user.uid){user=response.user;announce();}
 return response.user;
}
const settingsLink=document.createElement('a');
settingsLink.className='theme-option';
settingsLink.href='/account/';
if(!location.pathname.startsWith('/account/'))document.getElementById('themeMenu')?.append(settingsLink);
window.StudioIdentity={ready,open,get user(){return user;}};
document.addEventListener('studio:language-change',()=>{menu.hidden=true;paint();});paint();
if(location.pathname.startsWith('/account/')){const params=new URLSearchParams(location.hash.slice(1));const action=params.has('reset')?'reset':params.has('verify')?'verify':null;linkToken=action?params.get(action):'';if(action)history.replaceState(null,'',location.pathname+location.search);if(action)ready.then(async()=>{
 await open(action==='reset'?'resetPassword':'verifyEmail');
 if(!/^[a-f0-9]{64}$/.test(linkToken))statusMessage('invalidToken');
});}

// Email verification may finish in another tab; refresh server identity on return.
let identityRefresh;
async function refreshIdentity(){if(identityRefresh||dialog.open)return;identityRefresh=api('me').then(result=>{if(JSON.stringify(user)!==JSON.stringify(result.user)){user=result.user;announce();}else terms.resume();}).catch(()=>{}).finally(()=>identityRefresh=null);await identityRefresh;}
window.addEventListener('focus',refreshIdentity);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshIdentity();});
