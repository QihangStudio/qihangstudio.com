import {setupSharePanel} from './interactive/share-panel.js';
import {api,t} from './interactive/identity.js';
import {galleryArtworks} from './gallery-catalog.js';
const buttons=[...document.querySelectorAll('[data-artwork-like]')],status=document.querySelector('#galleryLikeStatus');
const catalog=new Map(galleryArtworks.map(work=>[work.id,work]));
let records=new Map(),sequence=0,pending=null,statusKey='';
const busy=new Set();
function paint(){const id=document.querySelector('#galleryViewer').dataset.artwork||'nanjing';document.querySelector('#viewerLike').dataset.artworkLike=id;document.querySelector('#viewerShares').textContent=records.get(id)?.shares??'…';document.querySelector('#viewerShare').ariaLabel=t('share')+' · '+catalog.get(id).title;for(const button of buttons){const id=button.dataset.artworkLike,record=records.get(id),title=catalog.get(id).title;button.disabled=!record||busy.has(id);button.setAttribute('aria-pressed',String(Boolean(record?.liked)));button.setAttribute('aria-label',t(record?.liked?'unlike':'like')+' · '+title+(record?' · '+record.likes:''));button.title=t(record?.liked?'unlike':'like');button.querySelector('[data-like-count]').textContent=record?String(record.likes):'…';}if(statusKey)status.textContent=t(statusKey);}
async function refresh(){const version=++sequence;try{const data=await api('gallery/likes');if(version!==sequence)return;records=new Map(data.artworks.map(work=>[work.id,work]));paint();}catch(error){if(version===sequence)status.textContent=error.message;}}
async function save(id,liked){if(busy.has(id))return;busy.add(id);statusKey='';status.textContent='';paint();try{await api('gallery/artworks/'+encodeURIComponent(id)+'/like',{liked},'PUT');await refresh();}catch(error){status.textContent=error.message;if(error.status===401){pending=id;statusKey='galleryLoginToLike';status.textContent=t(statusKey);window.StudioIdentity.open();}}finally{busy.delete(id);paint();}}
for(const button of buttons)button.addEventListener('click',()=>{const id=button.dataset.artworkLike;if(!window.StudioIdentity.user){pending=id;statusKey='galleryLoginToLike';status.textContent=t(statusKey);window.StudioIdentity.open();return;}save(id,!records.get(id)?.liked);});
document.addEventListener('studio:language-change',paint);
document.addEventListener('studio:artwork-change',paint);
setupSharePanel({api,t,opener:document.querySelector('#viewerShare'),getContext:()=>{const id=document.querySelector('#galleryViewer').dataset.artwork||'nanjing';return {id,artwork:true,title:catalog.get(id).title,url:'https://qihangstudio.com/gallery/#artwork-'+id,qr:'/assets/share/gallery-'+id+'-qr.png',endpoint:'gallery/artworks/'+id+'/share'};},onCount:(count,context)=>{const record=records.get(context.id);if(record)record.shares=count;paint();}});
document.addEventListener('studio:identity-change',async()=>{const id=pending;pending=null;statusKey='';status.textContent='';await refresh();if(id&&window.StudioIdentity.user)await save(id,true);});
document.querySelector('.identity-dialog')?.addEventListener('close',()=>{if(!window.StudioIdentity.user)pending=null;});
await window.StudioIdentity.ready;
await refresh();
