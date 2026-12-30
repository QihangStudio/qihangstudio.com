import {permanentUid,touchGuest} from './identities.mjs';
import {passwordHash,passwordVerify,validPassword} from './passwords.mjs';
import {accountCopy} from '../frontend/assets/interactive/account-copy.js';
import {sendResend} from './resend.mjs';
import {authEmail} from './auth-email.mjs';
const emailProvider=env=>env.EMAIL_PROVIDER||'cloudflare';
export const permanentRegistration=env=>env.PERMANENT_REGISTRATION||'owner-only';
export const emailAvailable=(env,local)=>Boolean(env.SITE_ORIGIN&&((local&&typeof env.MAILER==='function')||(env.EMAIL_FROM&&(emailProvider(env)==='cloudflare'?typeof env.EMAIL?.send==='function':emailProvider(env)==='resend'&&env.RESEND_API_KEY?.trim()))));
const fail=(code,status=400)=>{throw Object.assign(new Error(code),{code,status});};
const emailAddress=value=>{if(typeof value!=='string')fail('invalid');const email=value.trim().toLowerCase();if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[<>\p{Cc}]/u.test(email))fail('invalid');return email;};
export const credentialInfo=async(one,user)=>{if(!user)return null;const account=await one('SELECT email FROM account_credentials WHERE user_id=?',user.id);return {uid:user.uid,nickname:user.nickname,avatar:user.avatar,accountType:user.account_type,role:user.role,permanent:user.account_type==='permanent',expires:user.expires,lastActivity:user.last_activity,...(account?{email:account.email}:{})};};
export async function accountRoutes(c){
 const {p,req,env,body,user,one,q,rate,now,hash,token,profile,json,local,challenge,sessionHash,lang}=c;
 if(!p.startsWith('/api/account/'))return null;
 if(p==='/api/account/profile'&&req.method==='GET'){
  if(!user)fail('unauthorized',401);
  const rows=async(sql,...values)=>(await q(sql,...values).all()).results;
  return json({user:await credentialInfo(one,user),comments:await rows("SELECT id,presentation,slide,parent_id,body,status,created FROM comments WHERE user_id=? AND visibility='public' AND status<>'removed' ORDER BY created DESC LIMIT 100",user.id),presentationLikes:await rows('SELECT presentation,created FROM presentation_likes WHERE user_id=? ORDER BY created DESC LIMIT 100',user.id),commentLikes:await rows("SELECT c.id,c.slide,c.body,c.presentation FROM comment_likes l JOIN comments c ON c.id=l.comment_id WHERE l.user_id=? AND c.visibility='public' AND c.status='approved' AND (c.parent_id IS NULL OR EXISTS(SELECT 1 FROM comments parent WHERE parent.id=c.parent_id AND parent.visibility='public' AND parent.status='approved')) ORDER BY l.created DESC LIMIT 100",user.id)});
 }
 if(req.method!=='POST')fail('invalid',405);
 const ip=req.headers.get('CF-Connecting-IP')||'local';
 const output=async u=>credentialInfo(one,u);
 const cookie=secret=>({'Set-Cookie':`__Host-studio=${secret}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`});
 const origin=()=>{const value=env.SITE_ORIGIN;if(!value)fail('mailUnavailable',503);let target;try{target=new URL(value);}catch{fail('mailUnavailable',503);}if(target.origin!==value||(!local&&target.protocol!=='https:')||target.username||target.password)fail('mailUnavailable',503);return target.origin;};
 const allowRegistration=email=>{const policy=permanentRegistration(env);if(policy==='open')return;if(policy!=='owner-only'||!env.OWNER_EMAIL||email!==env.OWNER_EMAIL.trim().toLowerCase())fail('registrationClosed',403);};
 const mailReady=()=>{origin();if(!emailAvailable(env,local))fail('mailUnavailable',503);};
 async function send(email,purpose,secret){const mail={from:env.EMAIL_FROM,to:[email],...authEmail({origin:origin(),purpose,secret,language:lang})};try{if(local&&typeof env.MAILER==='function')await env.MAILER(mail);else if(emailProvider(env)==='cloudflare'){const match=env.EMAIL_FROM.match(/^([^<>]+)<([^<>]+)>$/);await env.EMAIL.send({...mail,from:match?{name:match[1].trim(),email:match[2].trim()}:env.EMAIL_FROM});}else if(emailProvider(env)==='resend'){await sendResend(mail,env.RESEND_API_KEY);}else fail('mailUnavailable',503);}catch{fail('mailUnavailable',503);}}
 async function newSession(u,{revokeAll=false}={}){const secret=token();await env.DB.batch([q(revokeAll?'DELETE FROM sessions WHERE user_id=?':'DELETE FROM sessions WHERE hash=?',revokeAll?u.id:sessionHash),q('INSERT INTO sessions VALUES(?,?,?)',await hash(secret),u.id,now+2592000)]);return json({user:await output(u)},200,cookie(secret));}
 async function mailRate(email){await rate('account-mail-ip',ip,12,3600);await rate('account-mail-email',email,4,3600);}
 if(p==='/api/account/activity'){
  if(!user)fail('unauthorized',401);if(!['interactive','account'].includes(body.action))fail('invalid');await rate('explicit-activity',user.id,6,3600);await touchGuest(q,user,now);return json({user:await output(await one('SELECT * FROM users WHERE id=?',user.id))});
 }
 if(p==='/api/account/change-password'){
  if(!user||user.account_type!=='permanent')fail('unauthorized',401);await rate('change-password',user.id,6,3600);
  const credentials=await one('SELECT * FROM account_credentials WHERE user_id=?',user.id);
  if(typeof body.currentPassword!=='string'||new TextEncoder().encode(body.currentPassword).length>4096||!await passwordVerify(body.currentPassword,credentials.password_hash))fail('credentialsInvalid',401);
  if(!validPassword(body.password))fail('passwordInvalid');if(body.password!==body.confirmPassword)fail('passwordMismatch');
  const encoded=await passwordHash(body.password),secret=token(),digest=await hash(secret),guard='EXISTS(SELECT 1 FROM account_credentials WHERE user_id=? AND password_hash=?)';
  await env.DB.batch([q('UPDATE account_credentials SET password_hash=? WHERE user_id=? AND password_hash=?',encoded,user.id,credentials.password_hash),q(`DELETE FROM sessions WHERE user_id=? AND ${guard}`,user.id,user.id,encoded),q(`DELETE FROM account_tokens WHERE user_id=? AND ${guard}`,user.id,user.id,encoded),q(`INSERT INTO sessions(hash,user_id,expires) SELECT ?,?,? WHERE ${guard}`,digest,user.id,now+2592000,user.id,encoded)]);
  if(!await one('SELECT 1 FROM sessions WHERE hash=?',digest))fail('credentialsInvalid',401);return json({user:await output(user)},200,cookie(secret));
 }
 if(p==='/api/account/signup'||p==='/api/account/upgrade'){
  let stage='registration';
  try {
   const upgrading=p.endsWith('/upgrade');if(upgrading&&!user)fail('unauthorized',401);if(upgrading&&await one('SELECT 1 FROM account_credentials WHERE user_id=?',user.id))fail('invalid');
   const email=emailAddress(body.email);allowRegistration(email);mailReady();
   stage='rate-limit';
   await mailRate(email);
   if(!validPassword(body.password))fail('passwordInvalid');if(body.password!==body.confirmPassword)fail('passwordMismatch');
   stage='challenge';
   if(!upgrading)await challenge();
   stage='profile';
   const data=upgrading?{nickname:user.nickname,avatar:user.avatar}:await profile();
   // Always hash a valid request, including collisions; do not expose whether email exists.
   stage='password';
   const encoded=await passwordHash(body.password);
   stage='credentials';
   if(await one('SELECT 1 FROM account_credentials WHERE email=?',email))return json({message:accountCopy[lang].emailSent},202);
   stage='token';
   const id=upgrading?user.id:crypto.randomUUID(),secret=token(),digest=await hash(secret),purpose=upgrading?'upgrade':'signup';
   const details={...data};
   await q('INSERT INTO account_tokens(hash,user_id,email,purpose,password_hash,profile_json,expires,created) VALUES(?,?,?,?,?,?,?,?)',digest,id,email,purpose,encoded,JSON.stringify(details),now+3600,now).run();
   stage='delivery';
   try{await send(email,purpose,secret);}catch(e){stage='cleanup';await q('DELETE FROM account_tokens WHERE hash=?',digest).run();stage='delivery';throw e;}
   return json({message:accountCopy[lang].emailSent},202);
  } catch (error) {
   // Never log request data, provider errors, SQL, stack traces or credentials.
   if (!(error?.status >= 400 && error.status < 500)) {
    const category = error?.code === 'mailUnavailable' ? 'mail-unavailable'
     : error?.code === 'unavailable' ? 'unavailable'
     : error?.name === 'NotSupportedError' ? 'unsupported' : 'internal';
    console.error({event:'registration-failed', stage, category});
   }
   throw error;
  }
 }
 if(p==='/api/account/forgot'){
  mailReady();const email=emailAddress(body.email);await mailRate(email);const account=await one("SELECT a.* FROM account_credentials a JOIN users u ON u.id=a.user_id WHERE a.email=? AND u.disabled=0 AND u.account_type='permanent'",email);
  if(account){const secret=token(),digest=await hash(secret);await q("INSERT INTO account_tokens(hash,user_id,email,purpose,expires,created) VALUES(?,?,?,'reset',?,?)",digest,account.user_id,email,now+1800,now).run();try{await send(email,'reset',secret);}catch(e){await q('DELETE FROM account_tokens WHERE hash=?',digest).run();throw e;}}
  return json({message:accountCopy[lang].emailSent},202);
 }
 if(p==='/api/account/login'){
  const email=emailAddress(body.email);await rate('login-ip',ip,30,900);await rate('login-email',email,10,900);if(typeof body.password!=='string'||new TextEncoder().encode(body.password).length>4096)fail('credentialsInvalid',401);
  const account=await one("SELECT a.*,u.* FROM account_credentials a JOIN users u ON u.id=a.user_id WHERE a.email=? AND u.disabled=0 AND u.account_type='permanent'",email);
  // Dummy derivation keeps unknown addresses on the same expensive path.
  const dummy='pbkdf2-sha256$600000$'+'00'.repeat(16)+'$'+'00'.repeat(32);
  const valid=await passwordVerify(body.password,account?.password_hash||dummy);if(!account||!valid)fail('credentialsInvalid',401);return newSession(account);
 }
 if(p==='/api/account/verify'||p==='/api/account/reset'){
  await rate('account-token-ip',ip,20,900);if(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))fail('invalidToken');const digest=await hash(body.token),reset=p.endsWith('/reset');
  const record=await one('SELECT * FROM account_tokens WHERE hash=? AND expires>? AND consumed IS NULL',digest,now);
  if(!record||(reset?record.purpose!=='reset':!['signup','upgrade'].includes(record.purpose)))fail('invalidToken');
  if(!reset)allowRegistration(record.email);
  let encoded;
  if(reset){if(!validPassword(body.password))fail('passwordInvalid');if(body.password!==body.confirmPassword)fail('passwordMismatch');encoded=await passwordHash(body.password);}
  else {if(typeof body.password!=='string'||new TextEncoder().encode(body.password).length>4096||!await passwordVerify(body.password,record.password_hash))fail('invalidToken');if(record.purpose==='upgrade'&&user?.id!==record.user_id)fail('unauthorized',401);encoded=record.password_hash;}
  const operation=token(),secret=token(),secretHash=await hash(secret);
  for(let allocationAttempt=0;allocationAttempt<16;allocationAttempt++){
  const nextUid=reset?null:await permanentUid(one),stmts=[];
  stmts.push(q('UPDATE account_tokens SET consumed=? WHERE hash=? AND consumed IS NULL AND expires>?',operation,digest,now));
  const guard='EXISTS(SELECT 1 FROM account_tokens WHERE hash=? AND consumed=?)';
  if(record.purpose==='signup'){const data=JSON.parse(record.profile_json);stmts.push(q(`INSERT INTO users(id,uid,nickname,avatar,created,updated,account_type,last_activity) SELECT ?,?,?,?,?,?,'permanent',? WHERE ${guard}`,record.user_id,nextUid,data.nickname,data.avatar,now,now,now,digest,operation));}
  if(record.purpose==='upgrade')stmts.push(q(`UPDATE users SET uid=?,account_type='permanent',expires=NULL,updated=? WHERE id=? AND account_type='guest' AND expires>? AND ${guard}`,nextUid,now,record.user_id,now,digest,operation));
  if(reset)stmts.push(q(`UPDATE account_credentials SET password_hash=? WHERE user_id=? AND ${guard}`,encoded,record.user_id,digest,operation));
  else stmts.push(q(`INSERT INTO account_credentials(user_id,email,password_hash,verified_at) SELECT ?,?,?,? WHERE ${guard} AND EXISTS(SELECT 1 FROM users WHERE id=? AND account_type='permanent' AND disabled=0)`,record.user_id,record.email,encoded,now,digest,operation,record.user_id));
  // Invalidate every old session on reset/upgrade, and invalidate other pending requests.
  stmts.push(q(`DELETE FROM sessions WHERE user_id=? AND ${guard}`,record.user_id,digest,operation));
  stmts.push(q(`INSERT INTO sessions(hash,user_id,expires) SELECT ?,?,? WHERE ${guard} AND EXISTS(SELECT 1 FROM users WHERE id=? AND disabled=0 AND account_type='permanent')`,secretHash,record.user_id,now+2592000,digest,operation,record.user_id));
  stmts.push(q(`DELETE FROM account_tokens WHERE user_id=? AND hash<>? AND ${guard}`,record.user_id,digest,digest,operation));
  stmts.push(q('UPDATE account_tokens SET password_hash=NULL,profile_json=NULL WHERE hash=? AND consumed=?',digest,operation));
  try{await env.DB.batch(stmts);}catch(e){if(/UNIQUE constraint failed: (users.uid|permanent_uid_ledger.uid)|permanent_uid_retained/.test(String(e)))continue;if(String(e).includes('UNIQUE'))fail('invalidToken');throw e;}
  if(!await one('SELECT 1 FROM sessions WHERE hash=?',secretHash))fail('invalidToken');
  return json({user:await output(await one('SELECT * FROM users WHERE id=?',record.user_id)),message:accountCopy[lang][reset?'passwordChanged':'verified']},200,cookie(secret));
 }
 fail('unavailable',503);
 }
 fail('invalid',404);
}
