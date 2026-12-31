const contact='qihangstudio@gmail.com';
const make=(tag,text,css)=>{
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(css)el.className=css;
 return el;
};
function button(text,action){
 const el=make('button',text);
 el.type='button';
 el.onclick=action;
 return el;
}
const proof=policy=>({id:policy.id,hash:policy.hash,agree:true});
const registrationModes=['guest','signUp','upgrade'];

export function setupTerms({api,lang,t,authDialog,getUser}){
 const page=document.querySelector('#terms-reader');
 const link=document.querySelector('#terms-link');
 const modal=make('dialog',null,'terms-dialog');
 const reader=make('div',null,'terms-reader');
 modal.append(reader);
 modal.setAttribute('aria-labelledby','terms-modal-title');
 document.body.append(modal);
 const row=make('div',null,'terms-line');
 const check=make('input');
 check.type='checkbox';
 check.id='agree-terms';
 const label=make('label');
 label.htmlFor=check.id;
 row.append(check,label);
 row.hidden=true;
 authDialog.querySelector('.identity-status').before(row);
 let current,mode,forceVerify=false,prompted='',generation=0;
 const states=new WeakMap();
 const locale=()=>lang().startsWith('zh')?'zh-CN':lang();
 const date=(value,draft)=>new Intl.DateTimeFormat(locale(),{dateStyle:'long',timeZone:'UTC'}).format(
  value==null?new Date(draft+'T00:00:00Z'):new Date(value*1000));
 function metadata(policy,full){
  const fields=[t('termsVersion')+' '+policy.version];
  if(policy.status!=='effective')fields.unshift(t(policy.status==='draft'?'termsDraft':'termsFuture'));
  if(full)fields.push(t('termsPublished')+' '+date(policy.published,policy.manuscriptDate));
  fields.push(t('termsEffective')+' '+date(policy.effective,policy.manuscriptDate));
  return fields.join(' · ');
 }
 function contactLink(el){
  const mail=make('a',contact);
  mail.href='mailto:'+contact;
  el.replaceChildren(t('termsContact')+' · ',mail);
 }
 function draw(){
  document.querySelectorAll('.terms-contact').forEach(contactLink);
  if(page)document.title=t('termsTitle')+' — Qihang Studio';
  if(link&&current!==undefined)document.querySelector('#terms-meta').textContent=current?metadata(current,false):t('termsMissing');
  row.hidden=current?.status!=='effective'||!(registrationModes.includes(mode)||mode==='verifyEmail'&&forceVerify);
  check.disabled=row.hidden;
  if(label.lang===document.documentElement.lang)return;
  label.lang=document.documentElement.lang;
  const [before,after]=t('termsAgree').split('{terms}');
  const action=button(t('termsTitle'),()=>open(false));
  label.replaceChildren(before,action,after);
  check.setAttribute('aria-label',t('termsAgree').replace('{terms}',t('termsTitle')));
 }
 function setPolicy(policy){
  if(current?.id!==policy?.id || current?.hash!==policy?.hash || current?.status!==policy?.status)check.checked=false;
  current=policy;
  draw();
 }
 function updateMode(next){
  if(next===mode)return;
  mode=next;
  check.checked=false;
  forceVerify=false;
  draw();
  if(registrationModes.includes(mode))refresh(false);
 }
 function submission(){
  if(row.hidden)return {};
  if(!check.checked){ check.focus(); throw Object.assign(new Error(),{code:'termsRequired'}); }
  return {terms:proof(current)};
 }
 const pageURL=()=>'/terms/?locale='+encodeURIComponent(document.documentElement.lang);
 function open(confirm){
  if(modal.open)return;
  modal.showModal();
  render(reader,confirm);
 }
 modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)window.closeStudioDialog(modal);
 });
 modal.addEventListener('close',()=>{states.delete(reader);reader.replaceChildren();});
 if(link)link.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();open(!!current?.pending);
 };
 function chapterAt(root){
  const body=root.querySelector('.terms-body');
  if(!body)return states.get(root)?.chapter||0;
  const state=states.get(root);
  if(state && Math.abs(body.scrollTop-state.position)<2)return state.chapter;
  if(body.scrollTop+body.clientHeight>=body.scrollHeight-2)return body.querySelectorAll('section').length-1;
  const top=body.getBoundingClientRect().top;
  return [...body.children].filter(el=>el.tagName==='SECTION'&&el.getBoundingClientRect().top<=top+20).length-1;
 }
 async function render(root,confirm,chapter=0){
  const standalone=root===page;
  const state={confirm,chapter};
  states.set(root,state);
  const close=button('×',()=>window.closeStudioDialog(modal));
  close.setAttribute('aria-label',t('termsClose'));
  const bar=make('div',null,'terms-bar');
  const title=make(standalone?'h1':'h2',t('termsTitle'));
  title.id=standalone?'terms-page-title':'terms-modal-title';
  bar.append(title);
  if(!standalone){
   const select=make('select');
   select.setAttribute('aria-label',t('termsLanguage'));
   for(const [key,name] of [['en','English'],['zh','简体中文'],['ja','日本語'],['fr','Français']])
    select.add(new Option(name,key));
   select.value=lang()==='zh-Hant'?'zh':lang();
   select.onchange=()=>window.StudioPreferences.applyLanguage(select.value);
   bar.append(select,close);
  }
  root.replaceChildren(bar);
  if(!standalone)close.focus({preventScroll:true});
  try{
   const {policy}=await api('terms');
   if(states.get(root)!==state)return;
   setPolicy(policy);
   if(!policy){root.append(make('p',t('termsMissing')));return;}
   const [name,subtitle,chapters,brand,motto]=policy.document;
   title.textContent=name;
   title.lang=policy.locale;
   const meta=make('div',null,'terms-meta');
   if(subtitle)meta.append(make('span',subtitle));
   meta.append(make('span',metadata(policy,true)));
   if(!standalone){
    const url=make('a',t('termsPage'));
    url.href=pageURL();url.target='_blank';url.rel='noopener';
    meta.append(url);
   }
   const layout=make('div',null,'terms-layout');
   const toc=make('details',null,'terms-toc');
   const narrow=matchMedia('(max-width: 740px)');
   toc.open=!narrow.matches;
   const summary=make('summary',t('termsToc'));
   const nav=make('nav');
   nav.setAttribute('aria-label',t('termsToc'));
   toc.append(summary,nav);
   const body=make('article',null,'terms-body');
   body.tabIndex=0;body.lang=policy.locale;
   body.setAttribute('aria-label',name);
   const sections=[];
   function jump(i,focus){
    const section=sections[i];
    if(!section)return;
    if(narrow.matches)toc.open=false;
    const inset=parseFloat(getComputedStyle(body).paddingTop);
    body.scrollTop+=section.getBoundingClientRect().top-body.getBoundingClientRect().top-inset;
    state.chapter=i;
    state.position=body.scrollTop;
    if(focus)section.firstChild.focus({preventScroll:true});
   }
   chapters.forEach(([heading,articles],i)=>{
    const section=make('section');
    const h=make(standalone?'h2':'h3',heading);
    h.tabIndex=-1;
    section.append(h);
    sections.push(section);
    nav.append(button(heading,()=>jump(i,true)));
    for(const [article,paragraphs] of articles){
     section.append(make(standalone?'h3':'h4',article));
     let list;
     for(const [item,text] of paragraphs){
      if(item){
       if(!list){list=make('ol');section.append(list);}
       list.append(make('li',text));
      }else{list=null;section.append(make('p',text));}
     }
    }
    body.append(section);
   });
   const signature=make('div',null,'terms-signature');
   signature.append(make('strong',brand),make('p',motto));
   body.append(signature);
   layout.append(toc,body);
   root.append(meta,layout);
   if(policy.pending&&(confirm||standalone||!authDialog.open))confirmationBar(root,policy);
   jump(Math.max(0,chapter),false);
  }catch{
   if(states.get(root)===state)root.append(make('p',t('unavailable')),button(t('termsRetry'),()=>render(root,confirm,chapter)));
  }
 }
 function confirmationBar(root,policy){
  const bar=make('div',null,'terms-consent');
  const message=make('span',t('termsRequired'));
  message.setAttribute('role','status');
  const agree=button(t('termsConfirm'),async()=>{
   agree.disabled=true;
   try{
    await api('terms/accept',{terms:proof(policy)});
    if(root===reader)window.closeStudioDialog(modal);
    else bar.remove();
    await refresh(false);
    if(page&&root!==page)render(page,true,chapterAt(page));
   }catch(error){
    if(error.code==='termsChanged'){
     await render(root,true,chapterAt(root));
     const notice=root.querySelector('[role=status]');
     if(notice)notice.textContent=t('termsChanged');
    }else{message.textContent=t(error.code||'error');agree.disabled=false;}
   }
  });
  bar.append(message);
  if(root===reader)bar.append(button(t('termsLater'),()=>window.closeStudioDialog(modal)));
  bar.append(agree);
  root.append(bar);
 }
 async function refresh(prompt=true){
  const ticket=++generation;
  try{
   const {policy}=await api('terms/status');
   if(ticket!==generation)return;
   setPolicy(policy);
   if(page||!prompt||!policy?.pending||!getUser())return;
   const key=getUser().uid+'/'+policy.id;
   if(prompted===key||modal.open)return;
   if(authDialog.open){
    authDialog.addEventListener('close',()=>refresh(),{once:true});
    return;
   }
   prompted=key;open(true);
  }catch{if(link)document.querySelector('#terms-meta').textContent=t('unavailable');}
 }
 function onIdentity(){
  if(!getUser()){
   prompted='';
   if(modal.open&&states.get(reader)?.confirm)window.closeStudioDialog(modal);
  }
  if(page){
   if(getUser()||current?.pending)render(page,true,chapterAt(page));
  }else if(link||getUser())refresh();
 }
 document.addEventListener('studio:identity-change',onIdentity);
 document.addEventListener('studio:language-change',()=>{
  draw();
  if(page)render(page,true,chapterAt(page));
  if(modal.open)render(reader,states.get(reader)?.confirm,chapterAt(reader));
 });
 authDialog.addEventListener('close',()=>{check.checked=false;});
 if(page)render(page,true);
 draw();
 return {updateMode,submission,reset(){check.checked=false;},resume(){
  if(getUser()&&!page&&!modal.open&&!authDialog.open)refresh();
 },async stale(){
  check.checked=false;
  if(mode==='verifyEmail')forceVerify=true;
  await refresh(false);draw();
 },prompt(){prompted='';refresh();}};
}
