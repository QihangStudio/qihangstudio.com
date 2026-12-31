import {policies} from './policies.mjs';
import {termsCopy} from '../frontend/assets/interactive/terms-copy.js';
import {authLanguage} from '../frontend/assets/interactive/auth-input.js';
import {SHARE_CHANNELS,SHARE_DEDUP_SECONDS} from '../frontend/assets/interactive/share-model.js';
import {officialCopy} from '../frontend/assets/interactive/official-copy.js';
import {accessOperator,requirePermission} from './permissions.mjs';
import {privilegedRoutes} from './privileged.mjs';
import {lifecycleCopy} from '../frontend/assets/interactive/lifecycle-copy.js';
import {createGuest,expireGuests,activityStatement} from './identities.mjs';
import {accountRoutes,credentialInfo,emailAvailable,permanentRegistration} from './accounts.mjs';
import {accountCopy} from '../frontend/assets/interactive/account-copy.js';
import {submitComment} from './submissions.mjs';
import {galleryArtworks} from '../frontend/assets/gallery-catalog.js';
import {moderate,normalize,defaults} from './moderation.mjs';
export const AVATARS=['01-sand-dunes','02-blue-mountains','03-lavender-squares','04-rose-petals','05-sage-leaves','06-blue-moon-waves','07-gold-architecture','08-lavender-orbit','09-gray-cube','10-rose-sailboat','11-mist-arches','12-periwinkle-star'];
const WORK='lalm', ttl=30*86400;
const messages={en:{unauthorized:'Please log in to enter this Interactive Note.',invalid:'Please check the submitted fields.',blocked:'This submission contains severe abuse or a prohibited identity and cannot be accepted.',pending:'This submission needs review before it can be accepted.',rate:'Too many requests. Please wait before trying again.',duplicate:'This message was already submitted.',unavailable:'The service is not configured yet.',forbidden:'This action is not authorized.'},zh:{unauthorized:'请先登录，再进入交互札记。',invalid:'请检查填写的内容。',blocked:'内容包含严重辱骂或不允许的身份名称，无法接受。',pending:'内容需要审核后才能接受。',rate:'请求过于频繁，请稍后再试。',duplicate:'这条内容已经提交。',unavailable:'服务尚未完成配置。',forbidden:'无权进行此操作。'},'zh-Hant':{unauthorized:'請先登入，再進入互動札記。',invalid:'請檢查填寫的內容。',blocked:'內容包含嚴重辱罵或不允許的身分名稱，無法接受。',pending:'內容需要審核後才能接受。',rate:'請求過於頻繁，請稍後再試。',duplicate:'這則內容已經提交。',unavailable:'服務尚未完成設定。',forbidden:'無權進行此操作。'},ja:{unauthorized:'このノートに入るにはログインしてください。',invalid:'入力内容を確認してください。',blocked:'深刻な暴言や使用できないアカウント名が含まれるため、受け付けられません。',pending:'受け付ける前に確認が必要です。',rate:'リクエストが多すぎます。少し待ってください。',duplicate:'この内容は送信済みです。',unavailable:'サービスはまだ設定されていません。',forbidden:'この操作は許可されていません。'},fr:{unauthorized:'Connectez-vous pour accéder à cette note interactive.',invalid:'Vérifiez les champs saisis.',blocked:'Ce contenu comporte des propos gravement injurieux ou un nom interdit et ne peut pas être accepté.',pending:'Ce contenu doit être examiné avant acceptation.',rate:'Trop de demandes. Réessayez plus tard.',duplicate:'Ce message a déjà été envoyé.',unavailable:'Le service n’est pas encore configuré.',forbidden:'Cette action n’est pas autorisée.'}};
const privateCommentMessages={en:'Private feedback is temporarily disabled. You can post a public comment.',zh:'私信评论暂时关闭，你可以发表公开评论。','zh-Hant':'私人留言暫時關閉，你可以發表公開留言。',ja:'非公開メッセージは一時停止中です。公開コメントをご利用ください。',fr:'Les messages privés sont temporairement désactivés. Vous pouvez publier un commentaire public.'};
const localizedErrors=Object.fromEntries(Object.keys(messages).map(language=>[language,{...messages[language],...accountCopy[language],...termsCopy[language],...lifecycleCopy[language],...officialCopy[language],privateDisabled:privateCommentMessages[language]}]));
const err=(code,status=400)=>{throw Object.assign(new Error(code),{code,status});};
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const protectedAsset=async(env,req)=>{const response=await env.ASSETS.fetch(req);const headers=new Headers(response.headers);headers.set('Cache-Control','private, no-store');headers.set('Vary','Cookie');return new Response(response.body,{status:response.status,headers});};
export default {async scheduled(event,env){if(!env.DB)throw new Error('Missing DB');const now=Math.floor(Date.now()/1000);for(let i=0;i<50;i++){const result=await expireGuests(env.DB,now,{limit:200});if((result.meta?.changes??result.changes)===0)break;}},async fetch(req,env){
 const url=new URL(req.url);let p;try{p=decodeURIComponent(url.pathname).replace(/\/{2,}/g,'/');}catch{return json({error:'invalid'},400);}let lang=authLanguage(req.headers.get('X-Studio-Language')) || 'en';
 try{
  if(p==='/admin'||p.startsWith('/admin/')){await accessOperator(req,env);return env.ASSETS.fetch(req);}
  if(!p.startsWith('/api/')) {
   if(/\/notes\/lake-of-art-loch-of-memory\/(?:(?:slides|translations)\.json|media\/)/.test(p))return json({error:'unauthorized'},401);
   return env.ASSETS.fetch(req);
  } // Never gate the public site.
  if(!env.DB)err('serviceConfig',503);
  const q=(sql,...v)=>env.DB.prepare(sql).bind(...v), now=Math.floor(Date.now()/1000);
  const one=(s,...v)=>q(s,...v).first(), all=async(s,...v)=>(await q(s,...v).all()).results;
  const publicCommentCount=async()=>(await one("SELECT COUNT(*) AS n FROM comments c JOIN users u ON u.id=c.user_id WHERE c.presentation=? AND c.visibility='public' AND c.status='approved' AND (c.parent_id IS NULL OR EXISTS(SELECT 1 FROM comments parent WHERE parent.id=c.parent_id AND parent.visibility='public' AND parent.status='approved'))",WORK)).n;
  const write=!['GET','HEAD'].includes(req.method);
  let body={};
  if(write){
   if(req.headers.get('Origin')!==url.origin||req.headers.get('Sec-Fetch-Site')==='cross-site')err('forbidden',403);
   if(!req.headers.get('Content-Type')?.startsWith('application/json'))err('invalid',415);
   const reader=req.body?.getReader();let size=0,chunks=[];if(reader)for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>12000){await reader.cancel();err('invalid',413);}chunks.push(value);}
   try{body=JSON.parse(new TextDecoder().decode(new Uint8Array(chunks.flatMap(v=>[...v]))));}catch{err('invalid');}if(!body||typeof body!=='object'||Array.isArray(body))err('invalid');
   if(p.startsWith('/api/account/')) lang=authLanguage(body.locale) || lang;
  }
  const local=env.LOCAL_DEV==='true'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  async function rate(scope,id,limit,seconds){const bucket=Math.floor(now/seconds);const key=await hash(scope+':'+id+':'+bucket);const row=await q('INSERT INTO rate_limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',key,now+seconds).first();if(row.count>limit)throw Object.assign(new Error('rate'),{code:'rate',status:429,retryAfter:(bucket+1)*seconds-now});}
  if(write){
   await q('DELETE FROM rate_limits WHERE expires<?',now).run();
   await q('DELETE FROM sessions WHERE expires<?',now).run();
   // Redact expired credentials immediately on cleanup. Keep the digest for one day.
   await q('DELETE FROM account_tokens WHERE expires<?',now-86400).run();
   await q("UPDATE account_tokens SET email='',user_id='',password_hash=NULL,profile_json=NULL,consumed=CASE WHEN consumed IS NULL THEN NULL ELSE 'used' END WHERE expires<=? AND email<>''",now).run();
   if(!local&&!env.IP_SALT)err('serviceConfig',503);const ip=req.headers.get('CF-Connecting-IP')||'local';await rate('ip',await hash((env.IP_SALT||'local')+ip),80,60);}
  const cookie=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-studio=([a-f0-9]{64})(?:;|$)/);
  const sessionHash=cookie?await hash(cookie[1]):'';
  let user=sessionHash?await one("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>? AND u.disabled=0 AND u.account_type IN ('guest','permanent')",sessionHash,now):null;
  if(user?.account_type==='guest'&&user.expires<=now){await expireGuests(env.DB,now,{id:user.id});user=null;}
  const auth=()=>{if(!user)err('unauthorized',401);return user;};
  const policy=policies({one,q,hash,user,lang,local,body,now});
  if(p==='/api/terms' && req.method==='GET')return json(await policy.read(true));
  if(p==='/api/terms/status' && req.method==='GET')return json(await policy.read(false));
  if(p==='/api/terms/accept' && req.method==='POST'){
   auth();
   const proof=await policy.confirmation();
   if(!proof)err('termsChanged',409);
   await policy.record(user.id,proof).run();
   return json({ok:true});
  }
  // Preserve account recovery, sign-out, personal data access and public pages.
  const restricted=write && (p==='/api/profile' ||
   p.startsWith('/api/comments') || p.startsWith('/api/presentation/') ||
   (p.startsWith('/api/gallery/') && p.endsWith('/like')));
  if(restricted && await policy.pending())err('termsRequired',403);
  async function recordShare(key){
   if(!SHARE_CHANNELS.includes(body.channel))err('invalid');
   const actor=await hash((env.IP_SALT||'local')+':share:'+(user?.id||'anonymous:'+req.headers.get('CF-Connecting-IP')));
   await rate('share',actor,12,60);
   const operations=[q('DELETE FROM presentation_share_claims WHERE created<=?',now-SHARE_DEDUP_SECONDS),q('INSERT OR IGNORE INTO presentation_share_claims(presentation,actor_hash,created) VALUES(?,?,?)',key,actor,now)];
   if(user)operations.push(activityStatement(q,user,now,true));await env.DB.batch(operations);
   return json({shares:(await one('SELECT count FROM presentation_share_totals WHERE presentation=?',key)).count});
  }
  if(p==='/api/gallery/likes'&&req.method==='GET'){
   const rows=await all(`SELECT presentation,COUNT(*) AS likes,MAX(CASE WHEN user_id=? THEN 1 ELSE 0 END) AS liked FROM presentation_likes WHERE presentation IN (${galleryArtworks.map(()=>'?').join(',')}) GROUP BY presentation`,user?.id||'',...galleryArtworks.map(work=>'gallery:'+work.id));
   const shares=new Map((await all("SELECT presentation,count FROM presentation_share_totals WHERE presentation LIKE 'gallery:%'")).map(row=>[row.presentation,row.count]));
   const counts=new Map(rows.map(row=>[row.presentation,row]));return json({artworks:galleryArtworks.map(work=>{const row=counts.get('gallery:'+work.id);return {...work,likes:row?.likes||0,liked:Boolean(row?.liked),shares:shares.get('gallery:'+work.id)||0};})});
  }
  const artworkShare=p.match(/^\/api\/gallery\/artworks\/([^/]+)\/share$/);
  if(artworkShare&&req.method==='POST'){const work=galleryArtworks.find(work=>work.id===artworkShare[1]);if(!work)err('invalid',404);return await recordShare('gallery:'+work.id);}
  const artworkLike=p.match(/^\/api\/gallery\/artworks\/([^/]+)\/like$/);
  if(artworkLike&&req.method==='PUT'){
   auth();const work=galleryArtworks.find(work=>work.id===artworkLike[1]);if(!work)err('invalid',404);if(typeof body.liked!=='boolean')err('invalid');await rate('like',user.id,40,60);const key='gallery:'+work.id;
   await env.DB.batch([body.liked?q('INSERT OR IGNORE INTO presentation_likes VALUES(?,?,?)',key,user.id,now):q('DELETE FROM presentation_likes WHERE presentation=? AND user_id=?',key,user.id),activityStatement(q,user,now,true)]);return json({ok:true});
  }
  const rules=()=>all('SELECT * FROM moderation_rules');
  async function check(text,kind,visibility,authorId=user?.id||null){const result=moderate(text,kind,await rules());if(result.status!=='approved')await q('INSERT INTO moderation_reviews VALUES(?,?,?,?,?,?,?)',crypto.randomUUID(),authorId,kind,text,visibility,result.reason,now).run();if(result.status==='blocked')err('blocked',422);return result;}
  async function profile(){const nickname=typeof body.nickname==='string'?body.nickname.trim():'';const length=[...new Intl.Segmenter(lang,{granularity:'grapheme'}).segment(nickname)].length;if(length<2||length>24||/[<>\p{Cc}]/u.test(nickname)||!AVATARS.includes(body.avatar))err('invalid');const r=await check(nickname,'nickname','private');if(r.status!=='approved')err('pending',422);return {nickname,avatar:body.avatar};}

  async function challenge(){if(!local){if(!env.TURNSTILE_SECRET)err('serviceConfig',503);if(!body.turnstile)err('challengeRequired',403);const form=new FormData();form.set('secret',env.TURNSTILE_SECRET);form.set('response',body.turnstile);form.set('remoteip',req.headers.get('CF-Connecting-IP')||'');let result;
   try {
    result=await(await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:form})).json();
   } catch {err('networkError',503);}
   if(!result.success||result.hostname!==url.hostname||result.action!=='register')err('forbidden',403);}}
  const accountResult=await accountRoutes({p,req,env,body,user,one,q,rate,now,hash,token,profile,json,local,challenge,sessionHash,lang,policy});if(accountResult)return accountResult;
  if(p==='/api/config'&&req.method==='GET')return json({avatars:AVATARS,turnstileSiteKey:env.TURNSTILE_SITE_KEY||null,permanentRegistration:permanentRegistration(env),registrationAvailable:local||Boolean(env.TURNSTILE_SITE_KEY&&env.TURNSTILE_SECRET),emailAvailable:emailAvailable(env,local),privateCommentsEnabled:env.PRIVATE_COMMENTS_ENABLED==='true'});
  if(p==='/api/me'&&req.method==='GET')return json({user:await credentialInfo(one,user)});
  if(p==='/api/register'&&req.method==='POST'){
   if(user)return json({user:await credentialInfo(one,user)});await rate('register',req.headers.get('CF-Connecting-IP')||'local',5,3600);
   const proof=await policy.confirmation();
   await challenge();
   await expireGuests(env.DB,now);const created=await createGuest({one,q,now,data:await profile(),commit:proof?(stmt,id)=>env.DB.batch([stmt,policy.record(id,proof)]):null});
   const secret=token();await q('INSERT INTO sessions VALUES(?,?,?)',await hash(secret),created.id,now+ttl).run();return json({user:await credentialInfo(one,created)},201,{'Set-Cookie':`__Host-studio=${secret}; Path=/; Max-Age=${ttl}; HttpOnly; Secure; SameSite=Lax`});
  }
  if(p==='/api/profile' && req.method==='GET'){
   auth();
   const row=await one('SELECT birthday FROM private_birthdays WHERE user_id=?',user.id);
   return json({uid:user.uid,birthday:row?.birthday??null});
  }
  if(p==='/api/profile' && req.method==='PUT'){
   auth();
   // Reject a stale form after an account switch in another tab.
   if(body.expectedUid!==undefined && body.expectedUid!==user.uid)err('unauthorized',401);
   await rate('profile',user.id,8,3600);
   const birthday=body.birthday;
   if(birthday!=null && birthday!=='' && (
    typeof birthday!=='string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(birthday) ||
    !Number.isFinite(Date.parse(birthday)) || new Date(birthday).toISOString().slice(0,10)!==birthday ||
    birthday>new Date(now*1000).toISOString().slice(0,10)
   ))err('invalid');
   const data=await profile();
   const operations=[q('UPDATE users SET nickname=?,avatar=?,updated=? WHERE id=?',data.nickname,data.avatar,now,user.id)];
   const previous=birthday===undefined?null:await one('SELECT birthday FROM private_birthdays WHERE user_id=?',user.id);
   const birthdayChanged=birthday!==undefined && (previous?.birthday??null)!==(birthday||null);
   if(birthdayChanged){
    operations.push(birthday
     ? q('INSERT INTO private_birthdays(user_id,birthday) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET birthday=excluded.birthday',user.id,birthday)
     : q('DELETE FROM private_birthdays WHERE user_id=?',user.id));
   }
   if(data.nickname!==user.nickname||data.avatar!==user.avatar||birthdayChanged)operations.push(activityStatement(q,user,now));
   await env.DB.batch(operations);
   return json({user:await credentialInfo(one,await one('SELECT * FROM users WHERE id=?',user.id))});
  }
  if(p==='/api/logout'&&req.method==='POST'){await q('DELETE FROM sessions WHERE hash=?',sessionHash).run();return json({ok:true},200,{'Set-Cookie':'__Host-studio=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax'});}
  if(p.startsWith('/api/admin/')){
   const operator=await accessOperator(req,env,{bootstrap:p==='/api/admin/bootstrap-owner'}),email=operator.accessEmail;
   if(write && await policy.pending(operator))err('termsRequired',403);
   const privileged=await privilegedRoutes({p,req,env,body,operator,q,one,all,now,hash,json,rate,check});if(privileged)return privileged;
   requirePermission(operator,'reviewPublic');
   if(p==='/api/admin/review'&&req.method==='GET'){
    const privateAccess=['admin','owner'].includes(operator.role);return json({role:operator.role,capabilities:{manageRules:privateAccess,official:operator.role==='owner'},comments:await all("SELECT c.*,u.uid,u.nickname,u.account_type FROM comments c JOIN users u ON u.id=c.user_id "+(privateAccess?'':"WHERE c.visibility='public' AND u.account_type<>'system' ")+"ORDER BY c.created DESC LIMIT 200"),reviews:await all("SELECT * FROM moderation_reviews "+(privateAccess?'':"WHERE visibility='public' AND kind='comment' ")+"ORDER BY created DESC LIMIT 100"),rules:[...new Map([...defaults,...await rules()].map(r=>[r.id,r])).values()]});
   }
   if(p==='/api/admin/comment'&&req.method==='PUT'){
    if(!['approved','removed'].includes(body.status))err('invalid');const c=await one('SELECT * FROM comments WHERE id=?',body.id);if(!c)err('invalid');if(c.visibility==='private')requirePermission(operator,'reviewPrivate');const author=await one('SELECT account_type FROM users WHERE id=?',c.user_id);if(author.account_type==='system')requirePermission(operator,'official');
    // Approval never changes visibility. A private message stays private forever.
    const operations=[q('UPDATE comments SET status=?,updated=? WHERE id=?',body.status,now,c.id),q('INSERT INTO moderation_audit VALUES(?,?,?,?,?)',crypto.randomUUID(),email,c.id,body.status,now)];if(author.account_type==='system')operations.push(q('INSERT INTO official_actions VALUES(?,?,?,?,?,?)',crypto.randomUUID(),c.id,operator.id,email,body.status,now));await env.DB.batch(operations);return json({ok:true});
   }
   if(p==='/api/admin/rule'&&req.method==='DELETE'){requirePermission(operator,'manageRules');
    if(!/^[a-z0-9-]{1,64}$/.test(body.id))err('invalid');await env.DB.batch([q('DELETE FROM moderation_rules WHERE id=?',body.id),q('INSERT INTO moderation_audit VALUES(?,?,?,?,?)',crypto.randomUUID(),email,body.id,'reset-rule',now)]);return json({ok:true});
   }
   if(p==='/api/admin/rule'&&req.method==='PUT'){requirePermission(operator,'manageRules');
    if(!/^[a-z0-9-]{1,64}$/.test(body.id)||typeof body.pattern!=='string'||!body.pattern.trim()||body.pattern.length>160||!['block','review'].includes(body.action)||!['en','fr','zh','ja','mixed'].includes(body.language))err('invalid');
    // Avoid accepting arbitrary regular expressions from the browser: rules are literal terms.
    let pattern=normalize(body.pattern.trim()).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    if(['en','fr'].includes(body.language))pattern='(?<![\\p{Script=Latin}\\p{N}])'+pattern+'(?![\\p{Script=Latin}\\p{N}])';
    await q('INSERT INTO moderation_rules VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET pattern=excluded.pattern,action=excluded.action,enabled=excluded.enabled,language=excluded.language',body.id,body.language,pattern,body.action,body.enabled===false?0:1).run();await q('INSERT INTO moderation_audit VALUES(?,?,?,?,?)',crypto.randomUUID(),email,body.id,'rule',now).run();return json({ok:true});
   }err('invalid',404);
  }
  if(p==='/api/slide-translations'&&req.method==='GET'){auth();return protectedAsset(env,new Request(new URL('/notes/lake-of-art-loch-of-memory/translations.json',req.url)));}
  if(p==='/api/slides'&&req.method==='GET'){auth();return protectedAsset(env,new Request(new URL('/notes/lake-of-art-loch-of-memory/slides.json',req.url)));}
  if(p==='/api/media'&&req.method==='GET'){auth();const file=url.searchParams.get('file')||'';if(!/^[a-f0-9]{16}\.(?:png|jpg|jpeg)$/.test(file))err('invalid');return protectedAsset(env,new Request(new URL('/notes/lake-of-art-loch-of-memory/media/'+file,req.url)));}
  if(p==='/api/presentation'&&req.method==='GET'){auth();return json({id:WORK,slides:12,comments:await publicCommentCount(),shares:(await one('SELECT count FROM presentation_share_totals WHERE presentation=?',WORK))?.count||0,likes:(await one('SELECT COUNT(*) AS n FROM presentation_likes WHERE presentation=?',WORK)).n,liked:Boolean(await one('SELECT 1 FROM presentation_likes WHERE presentation=? AND user_id=?',WORK,user.id))});}
  if(p==='/api/presentation/share'&&req.method==='POST'){auth();return await recordShare(WORK);}
  if(p==='/api/presentation/like'&&req.method==='PUT'){auth();await rate('like',user.id,40,60);if(typeof body.liked!=='boolean')err('invalid');const operation=body.liked?q('INSERT OR IGNORE INTO presentation_likes VALUES(?,?,?)',WORK,user.id,now):q('DELETE FROM presentation_likes WHERE presentation=? AND user_id=?',WORK,user.id);await env.DB.batch([operation,activityStatement(q,user,now,true)]);return json({ok:true});}
  if(p==='/api/comments'&&req.method==='GET'){
   auth();let slide=url.searchParams.get('slide');if(slide&&!/^([1-9]|1[0-2])$/.test(slide))err('invalid');const order=url.searchParams.get('sort')==='oldest'?'ASC':'DESC';
   const rows=await all(`SELECT c.id,c.slide,c.parent_id,c.body,c.created,(u.account_type='system' AND u.uid='00000000') AS official,CASE WHEN u.account_type LIKE 'deleted_%' OR (u.account_type='guest' AND u.expires<=?) THEN '' ELSE u.nickname END AS nickname,CASE WHEN u.account_type LIKE 'deleted_%' OR (u.account_type='guest' AND u.expires<=?) THEN '' ELSE u.avatar END AS avatar,CASE WHEN u.account_type LIKE 'deleted_%' OR (u.account_type='guest' AND u.expires<=?) THEN NULL ELSE u.uid END AS uid,(u.account_type LIKE 'deleted_%' OR (u.account_type='guest' AND u.expires<=?)) AS deleted_guest,CASE WHEN t.account_type LIKE 'deleted_%' OR (t.account_type='guest' AND t.expires<=?) THEN '' ELSE t.nickname END AS target_nickname,(t.account_type LIKE 'deleted_%' OR (t.account_type='guest' AND t.expires<=?)) AS target_deleted,(SELECT COUNT(*) FROM comment_likes l WHERE l.comment_id=c.id) AS likes,EXISTS(SELECT 1 FROM comment_likes l WHERE l.comment_id=c.id AND l.user_id=?) AS liked FROM comments c JOIN users u ON c.user_id=u.id LEFT JOIN users t ON c.target_id=t.id WHERE c.presentation=? AND c.visibility='public' AND c.status='approved' AND (c.parent_id IS NULL OR EXISTS(SELECT 1 FROM comments parent WHERE parent.id=c.parent_id AND parent.visibility='public' AND parent.status='approved')) ${slide?'AND c.slide=?':''} ORDER BY c.created ${order} LIMIT 200`,now,now,now,now,now,now,user.id,WORK,...(slide?[Number(slide)]:[]));return json({comments:rows,total:await publicCommentCount()});
  }
  if(p==='/api/comments'&&req.method==='POST'){
   auth();if(body.visibility==='private'&&env.PRIVATE_COMMENTS_ENABLED!=='true')err('privateDisabled',403);await rate('comment-attempt',user.id,40,60);if(typeof body.text!=='string'||!['private','public'].includes(body.visibility)||!Number.isInteger(body.slide)||body.slide<1||body.slide>12)err('invalid');const text=body.text.replace(/\r\n?/g,'\n').trim();if(!text||[...text].length>280||/[\p{Cc}&&[^\n]]/v.test(text))err('invalid');
   let parent=null,target=null;if(body.parent){if(body.visibility!=='public')err('invalid');const row=await one("SELECT * FROM comments WHERE id=? AND presentation=? AND status='approved' AND visibility='public'",body.parent,WORK);if(!row)err('invalid');parent=row.parent_id||row.id;target=row.user_id;const root=await one("SELECT * FROM comments WHERE id=? AND status='approved' AND visibility='public'",parent);if(!root||root.slide!==body.slide)err('invalid');}
   await rate('comment-network-text',(req.headers.get('CF-Connecting-IP')||'local')+':'+normalize(text),6,3600);
   const result=await check(text,'comment',body.visibility);
   const accepted=await submitComment({DB:env.DB,q,one,all,user,presentation:WORK,text,slide:body.slide,parent,target,status:result.status,visibility:body.visibility,now,hash});return json(accepted,201);
  }
  const like=p.match(/^\/api\/comments\/([a-f0-9-]+)\/like$/);
  if(like&&req.method==='PUT'){auth();await rate('like',user.id,40,60);if(typeof body.liked!=='boolean')err('invalid');if(!await one("SELECT id FROM comments WHERE id=? AND presentation=? AND visibility='public' AND status='approved'",like[1],WORK))err('invalid');const operation=body.liked?q('INSERT OR IGNORE INTO comment_likes VALUES(?,?,?)',like[1],user.id,now):q('DELETE FROM comment_likes WHERE comment_id=? AND user_id=?',like[1],user.id);await env.DB.batch([operation,activityStatement(q,user,now,true)]);return json({ok:true});}
  err('invalid',404);
  }catch(e){
  if(String(e).includes('termsChanged'))return json({error:'termsChanged',message:termsCopy[lang].termsChanged},409);
  const code=Object.hasOwn(localizedErrors[lang],e.code)?e.code:(/identity_(expired|deleted)/.test(String(e))?'unauthorized':/privileged_identity_required|reserved_identity|system_non_login|system_identity_fixed/.test(String(e))?'forbidden':String(e).includes('UNIQUE constraint failed: comments')?'duplicate':'unavailable');const message=(localizedErrors[lang][code]||messages[lang].unavailable).replace('{seconds}',String(e.retryAfter||1));return json({error:code,message,...(e.retryAfter?{retryAfter:e.retryAfter}:{})},e.status||(code==='unauthorized'?401:code==='forbidden'?403:code==='reservedUnavailable'?409:code==='duplicate'?409:503),e.retryAfter?{'Retry-After':String(e.retryAfter)}:{});}
}};
