import {requirePermission} from './permissions.mjs';
import {submitComment,normalizeComment} from './submissions.mjs';
const fail=(code='forbidden',status=403)=>{throw Object.assign(new Error(code),{code,status});};
function textInput(value){if(typeof value!=='string')fail('invalid',400);const text=value.replace(/\r\n?/g,'\n').trim();if(!text||[...text].length>280||/[\p{Cc}&&[^\n]]/v.test(text))fail('invalid',400);return text;}
export async function privilegedRoutes(c){
 const {p,req,env,body,operator,q,one,all,now,hash,json,rate,check}=c;
 if(p==='/api/admin/bootstrap-owner'&&req.method==='POST'){
  if(env.OWNER_BOOTSTRAP_ENABLED!=='true'||!env.OWNER_EMAIL||operator.accessEmail!==env.OWNER_EMAIL.trim().toLowerCase())fail();
  if((await one("SELECT status FROM permanent_uid_ledger WHERE uid='00000001'"))?.status!=='reserved')fail();
  await rate('owner-bootstrap',operator.id,3,3600);
  await assign({target:operator,uid:'00000001',role:'owner',action:'bootstrap'});return json({ok:true});
 }
 if(p==='/api/admin/identity'&&req.method==='POST'){
  requirePermission(operator,'manageIdentities');await rate('identity-assignment',operator.id,12,3600);
  if(typeof body.email!=='string'||!['user','moderator','admin'].includes(body.role)||!/^000000(?:0[2-9]|[12][0-9]|30)$/.test(body.uid))fail('invalid',400);
  const target=await one("SELECT u.* FROM users u JOIN account_credentials c ON c.user_id=u.id WHERE c.email=? AND u.account_type='permanent' AND u.disabled=0",body.email.trim().toLowerCase());
  if(!target||target.role==='owner'||(body.role==='user'&&target.uid!==body.uid))fail();
  const slot=await one('SELECT * FROM permanent_uid_ledger WHERE uid=?',body.uid);if(!slot||(slot.status!=='reserved'&&!(slot.status==='assigned'&&slot.user_id===target.id&&target.uid===body.uid)))fail('reservedUnavailable',409);
  if(target.role===body.role&&target.uid===body.uid)return json({ok:true});
  await assign({target,uid:body.uid,role:body.role,action:'assign'});return json({ok:true});
 }
 if(p==='/api/admin/official-comment'&&['POST','PUT'].includes(req.method)){
  requirePermission(operator,'official');await rate('official-write',operator.id,10,60);
  const text=textInput(body.text),system=await one("SELECT * FROM users WHERE account_type='system' AND uid='00000000'");if(!system)fail('unavailable',503);
  let parent=null,target=null,slide=body.slide;
  if(req.method==='POST'){
   if(!Number.isInteger(slide)||slide<1||slide>12||body.visibility==='private')fail('invalid',400);
   if(body.parent){const row=await one("SELECT * FROM comments WHERE id=? AND presentation='lalm' AND visibility='public' AND status='approved'",body.parent);if(!row)fail('invalid',400);parent=row.parent_id||row.id;target=row.user_id;const root=await one("SELECT * FROM comments WHERE id=? AND visibility='public' AND status='approved'",parent);if(!root||root.slide!==slide)fail('invalid',400);}
   const result=await check(text,'comment','public',operator.id);
   const resultComment=await submitComment({DB:env.DB,q,one,all,user:system,presentation:'lalm',text,slide,parent,target,status:result.status,visibility:'public',now,hash,official:{operatorId:operator.id,email:operator.accessEmail}});return json(resultComment,201);
  }
  const existing=await one("SELECT * FROM comments WHERE id=? AND user_id=? AND presentation='lalm' AND visibility='public'",body.id,system.id);if(!existing)fail('invalid',400);
  const result=await check(text,'comment','public',operator.id);
  // An edit cannot restore a removed message or bypass uncertain-content review.
  const status=existing.status==='removed'?'removed':result.status;
  await env.DB.batch([q('UPDATE comments SET body=?,status=?,fingerprint=?,updated=? WHERE id=?',text,status,await hash(normalizeComment(text)),now,existing.id),q('INSERT INTO official_actions VALUES(?,?,?,?,?,?)',crypto.randomUUID(),existing.id,operator.id,operator.accessEmail,'edit',now)]);return json({ok:true,status});
 }
 return null;
 async function assign({target,uid,role,action}){
  const grant=crypto.randomUUID();
  try{await env.DB.batch([
   q('INSERT INTO identity_grants(id,target_user_id,old_uid,new_uid,old_role,new_role,operator_user_id,access_email,action,created) VALUES(?,?,?,?,?,?,?,?,?,?)',grant,target.id,target.uid,uid,target.role,role,operator.id,operator.accessEmail,action,now),
   q('UPDATE users SET uid=?,role=?,identity_operation=?,updated=? WHERE id=?',uid,role,grant,now,target.id),
   q('DELETE FROM sessions WHERE user_id=?',target.id)
  ]);}catch(e){if(/reserved_uid_used|UNIQUE/.test(String(e)))fail('reservedUnavailable',409);if(/privileged_identity_required/.test(String(e)))fail();throw e;}
 }
}
