import {setupSharePanel} from './share-panel.js';
import {createWarningToast} from './warning-toast.js';
import {api,t,lang} from './identity.js';
import {PresentationPlayer} from './presentation-player.js';
import {slideIndex} from './presentation-model.js';
const $=s=>document.querySelector(s),canvas=$('#slideCanvas'),shell=$('#slideShell');
const presentationRegion=$('.presentation-region');
new ResizeObserver(()=>$('#commentsPanel').style.setProperty('--presentation-height',presentationRegion.getBoundingClientRect().height+'px')).observe(presentationRegion);
let deck,translations,player,slide=0,reply=null,liked=false,readGeneration=0,historyMode='push',privateCommentsEnabled=false;
function localizePlayback(){for(const id of ['firstSlide','previousSlide','nextSlide','lastSlide','fullscreen']){const button=$('#'+id),key=button.dataset.control;button.title=t(key);button.ariaLabel=t(key);button.querySelector('.control-label').textContent=t(key);}}
function localize(){localizePlayback();if(!player?.frame)$('#slideCount').textContent=t('wait');localizeSocial();document.querySelectorAll('[data-ui]').forEach(e=>e.textContent=t(e.dataset.ui));$('#commentText').placeholder=t('thoughts');$('#commentSort').ariaLabel=t('newest')+' / '+t('oldest');$('#sendComment').ariaLabel=t('send');$('#visibilityHelp').textContent=t($('#commentComposer').visibility.value==='private'?'privateHelp':'publicHelp');
 document.querySelectorAll('[data-work-title]').forEach(e=>{e.textContent=t('workTitle');e.lang=document.documentElement.lang;});document.title=t('workTitle')+' — Qihang Studio';document.querySelector('meta[property="og:title"]').content=t('workTitle');
 if(translations){$('#workSubtitle').textContent=translations[lang()]?.['An experiment in seeing, naming, and remembering']||translations.en['An experiment in seeing, naming, and remembering'];document.querySelector('meta[name=description]').content=$('#workSubtitle').textContent;document.querySelector('meta[property="og:description"]').content=$('#workSubtitle').textContent;player?.relocalize();}
 if(reply)$('#replyName').textContent=t('replying')+' @'+reply.nickname;if(player)updateControls();
}
function updateControls(){if(!player?.frame)return;const state=player.state;slide=state.index;$('#slideCount').textContent=`${String(slide+1).padStart(2,'0')} / ${String(player.total).padStart(2,'0')}`;$('#slideProgress').max=player.total;$('#slideProgress').value=slide+1;$('#previousSlide').disabled=$('#firstSlide').disabled=slide===0;$('#nextSlide').disabled=$('#lastSlide').disabled=slide===player.total-1;
 localizePlayback();$('#fullscreen').disabled=false;
 const key=player.running&&!player.paused?'pause':state.build>=player.current.steps&&!player.running?'replayEffects':'play';$('#playEffects').textContent=t(key);$('#playEffects').ariaLabel=t(key);$('#playEffects').disabled=!player.current.effects.length;
 const url=new URL(location.href);if(url.searchParams.get('slide')!==String(slide+1)){url.searchParams.set('slide',slide+1);if(historyMode!=='none')history[historyMode==='replace'?'replaceState':'pushState']({slide:slide+1},'',url);}
 document.dispatchEvent(new Event('studio:content-resize'));
}
function navigate(index,{history='push',animate=true}={}){if(!player?.frame)return;historyMode=history;player.goTo(index,{animate});historyMode='push';slide=player.index;}
$('#firstSlide').onclick=()=>navigate(0,{animate:false});$('#lastSlide').onclick=()=>navigate(player?.total-1,{animate:false});$('#nextSlide').onclick=()=>navigate(player.index+1);$('#previousSlide').onclick=()=>navigate(player.index-1);$('#playEffects').onclick=()=>player?.playEffects();
$('#fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else shell.requestFullscreen?.().catch(()=>$('#experienceStatus').textContent=t('error'));};
const interactiveTarget=target=>target.closest('button,a,input,textarea,select,[role="button"],[contenteditable="true"]');
const insideSlide=e=>{const r=canvas.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;};
let pointer=null,suppressClickUntil=0;
shell.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0&&insideSlide(e)&&!interactiveTarget(e.target))pointer={id:e.pointerId,x:e.clientX,y:e.clientY};});
shell.addEventListener('pointercancel',()=>pointer=null);
shell.addEventListener('pointerup',e=>{if(!pointer||pointer.id!==e.pointerId)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.2){suppressClickUntil=performance.now()+500;navigate(player.index+(dx<0?1:-1));}});
shell.addEventListener('click',e=>{if(!player||e.defaultPrevented||performance.now()<suppressClickUntil||!insideSlide(e)||interactiveTarget(e.target))return;const r=canvas.getBoundingClientRect();navigate(player.index+(e.clientX-r.left<r.width/2?-1:1));});
addEventListener('popstate',()=>{if(player)navigate(slideIndex(new URL(location.href).searchParams.get('slide'),player.total),{history:'none'});});
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||!player)return;if(e.key==='Escape'&&!$('#commentsPanel').hidden){e.preventDefault();closeComments();return;}

 if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable||!e.target.closest('.presentation-region'))return;
 const actions={ArrowRight:()=>navigate(player.index+1),ArrowDown:()=>navigate(player.index+1),ArrowLeft:()=>navigate(player.index-1),ArrowUp:()=>navigate(player.index-1),Home:()=>navigate(0,{animate:false}),End:()=>navigate(player.total-1,{animate:false})};if(actions[e.key]){e.preventDefault();actions[e.key]();}else if(e.key===' '&&!e.target.closest('button,a')){e.preventDefault();player.playEffects();}
});
let commentsOpen=false,commentTransition=0,commentCloseTimer;
function setCommentsOpen(open){
 const panel=$('#commentsPanel'),grid=$('.experience-grid'),toggle=$('#openComments'),generation=++commentTransition;
 commentsOpen=open;clearTimeout(commentCloseTimer);toggle.ariaExpanded=String(open);
 if(open){
  panel.hidden=false;panel.inert=false;
  // Establish the collapsed state before starting (or reversing) the transition.
  panel.getBoundingClientRect();
  requestAnimationFrame(()=>{if(generation!==commentTransition)return;grid.classList.add('comments-open');});
  loadComments();$('#commentSort').focus({preventScroll:true});
 }else{
  panel.inert=true;grid.classList.remove('comments-open');toggle.focus({preventScroll:true});
  const finish=()=>{if(generation===commentTransition&&!commentsOpen)panel.hidden=true;};
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)finish();else commentCloseTimer=setTimeout(finish,220);
 }
}
function closeComments(){setCommentsOpen(false);}
$('#openComments').onclick=()=>setCommentsOpen(!commentsOpen);
// The original Comments toggle, Escape and tapping outside dismiss the sheet.
addEventListener('pointerdown',e=>{if(commentsOpen&&matchMedia('(max-width:1199px)').matches&&!e.target.closest('#commentsPanel,#openComments,dialog'))closeComments();});
$('#commentSort').onchange=loadComments;
function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
async function loadComments(){const seq=++readGeneration;try{const {comments,total}=await api('comments?sort='+$('#commentSort').value);if(seq!==readGeneration)return;$('#workComments').textContent=total;const feed=$('#commentsFeed');feed.replaceChildren();const renderComment=c=>{const row=document.createElement('article');row.className='comment-row';const avatar=document.createElement('img');avatar.src=c.official?'/assets/brand/logo.png':'/assets/avatars/'+c.avatar+'.webp';avatar.alt='';avatar.className='user-avatar';const author=c.deleted_guest?t('deletedGuest'):c.nickname;if(c.deleted_guest)avatar.src='/assets/avatars/09-gray-cube.webp';const name=document.createElement('strong');name.textContent=author;if(c.uid)name.title='UID '+c.uid;const time=document.createElement('time');time.dateTime=new Date(c.created*1000).toISOString();time.textContent=new Date(c.created*1000).toLocaleString(document.documentElement.lang)+(c.uid&&!c.official?' · UID '+c.uid:'');const text=document.createElement('p');text.textContent=((c.target_deleted||c.target_nickname)?'@'+(c.target_deleted?t('deletedGuest'):c.target_nickname)+' ':'')+c.body;const actions=document.createElement('div');actions.append(button((c.liked?'♥ ':'♡ ')+c.likes,async()=>{try{await api('comments/'+c.id+'/like',{liked:!c.liked},'PUT');loadComments();}catch(e){$('#commentStatus').textContent=e.message;}}),button(t('reply'),()=>{reply={id:c.id,nickname:author,slide:c.slide};$('#replyIndicator').hidden=false;$('#replyName').textContent=t('replying')+' @'+author;$('#commentComposer').visibility.value='public';$('#commentComposer').dispatchEvent(new Event('change'));$('#commentText').focus();}));row.append(avatar,name);if(c.official){const badge=document.createElement('span');badge.className='official-badge';badge.textContent='UID '+c.uid+' · '+t('official');row.append(badge);}row.append(time,text,actions);return row;};
 const parents=comments.filter(c=>!c.parent_id);for(const parent of parents){const row=renderComment(parent);feed.append(row);for(const c of comments.filter(c=>c.parent_id===parent.id)){const replyRow=renderComment(c);replyRow.classList.add('comment-reply');feed.append(replyRow);}}if(!comments.length){const p=document.createElement('p');p.textContent=t('noPublicComments');feed.append(p);}
 }catch(e){$('#commentStatus').textContent=e.message;}}
$('#cancelReply').onclick=()=>{reply=null;$('#replyIndicator').hidden=true;};
$('#commentComposer').addEventListener('change',()=>{const privateMode=$('#commentComposer').visibility.value==='private';$('#visibilityHelp').textContent=t(privateMode?'privateHelp':'publicHelp');if(privateMode)$('#cancelReply').click();});
$('#commentText').oninput=()=>{const n=[...$('#commentText').value].length;$('#characterCount').textContent=n+' / 280';$('#sendComment').disabled=n===0||n>280||!$('#commentText').value.trim();};
const warnComment=createWarningToast($('#commentsPanel'),t);
$('#commentComposer').onsubmit=async e=>{e.preventDefault();$('#sendComment').disabled=true;try{const result=await api('comments',{text:$('#commentText').value,visibility:$('#commentComposer').visibility.value,slide:reply?.slide||slide+1,parent:reply?.id||null});$('#commentText').value='';$('#commentText').oninput();$('#cancelReply').click();$('#commentStatus').textContent=t(result.status==='pending'?'pending':'sent');loadComments();}catch(e){$('#commentStatus').textContent='';warnComment(e);$('#commentText').oninput();}};
function localizeSocial(){for(const [id,key] of [['workLike',liked?'unlike':'like'],['openComments','comments'],['shareWork','share']]){const button=$('#'+id);button.ariaLabel=t(key);button.title=t(key);}}
async function workState(){const state=await api('presentation');liked=state.liked;$('#workLike').ariaPressed=String(liked);localizeSocial();$('#workLike svg').setAttribute('fill',liked?'currentColor':'none');$('#workLikes').textContent=state.likes;$('#workComments').textContent=state.comments;$('#workShares').textContent=state.shares;}
$('#workLike').onclick=async()=>{try{await api('presentation/like',{liked:!liked},'PUT');await workState();}catch(e){$('#experienceStatus').textContent=e.message;}};
setupSharePanel({api,t,onCount:count=>$('#workShares').textContent=count});
async function enter(){const user=window.StudioIdentity.user;$('#experienceGate').hidden=Boolean(user);$('#experience').hidden=!user;if(!user){player?.dispose();player=null;deck=null;canvas.replaceChildren();$('#commentText').value='';$('#commentText').oninput();$('#commentsFeed').replaceChildren();reply=null;$('#replyIndicator').hidden=true;$('#commentComposer').visibility.value=privateCommentsEnabled?'private':'public';return;}try{if(!deck){shell.setAttribute('aria-busy','true');const [d,r,config]=await Promise.all([api('slides'),api('slide-translations'),api('config')]);privateCommentsEnabled=config.privateCommentsEnabled===true;const privateOption=$('#commentComposer input[value=private]');privateOption.disabled=!privateCommentsEnabled;$('#commentComposer .comment-visibility').hidden=!privateCommentsEnabled;$('#commentComposer').visibility.value=privateCommentsEnabled?'private':'public';if(!window.StudioIdentity.user)return;deck=d;translations=r;api('account/activity',{action:'interactive'}).catch(()=>{});localize();player=new PresentationPlayer({canvas,shell,deck,translations,getLanguage:lang,onChange:updateControls});await player.preload();if(!window.StudioIdentity.user){player.dispose();player=null;deck=null;return;}historyMode='replace';player.goTo(slideIndex(new URL(location.href).searchParams.get('slide'),player.total),{animate:false,reset:true});historyMode='push';shell.setAttribute('aria-busy','false');shell.focus({preventScroll:true});}else localize();await workState();}catch(e){shell.setAttribute('aria-busy','false');$('#experienceStatus').textContent=e.message;}}
$('#enterNote').disabled=false;$('#enterNote').onclick=()=>window.StudioIdentity.open();document.addEventListener('studio:language-change',()=>{localize();if(!$('#commentsPanel').hidden)loadComments();});localize();await window.StudioIdentity.ready;document.addEventListener('studio:identity-change',async()=>{await enter();if(window.StudioIdentity.user&&!$('#commentsPanel').hidden)loadComments();});await enter();if(!window.StudioIdentity.user)window.StudioIdentity.open();
