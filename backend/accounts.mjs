import {passwordHash,passwordVerify,validPassword} from './passwords.mjs';
import {accountCopy} from '../frontend/assets/interactive/account-copy.js';
const fail=(code,status=400)=>{throw Object.assign(new Error(code),{code,status});};
const emailAddress=value=>{if(typeof value!=='string')fail('invalid');const email=value.trim().toLowerCase();if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[<>\p{Cc}]/u.test(email))fail('invalid');return email;};
export const credentialInfo=async(one,user)=>{if(!user)return null;const account=await one('SELECT email FROM account_credentials WHERE user_id=?',user.id);return {uid:user.uid,nickname:user.nickname,avatar:user.avatar,permanent:Boolean(account),...(account?{email:account.email}:{})};};
export async function accountRoutes(c){
 const {p,req,env,body,user,one,q,rate,now,hash,token,uid,profile,json,local,challenge,sessionHash,lang}=c;
 if(!p.startsWith('/api/account/'))return null;
 if(req.method!=='POST')fail('invalid',405);
 const ip=req.headers.get('CF-Connecting-IP')||'local';
 const output=async u=>credentialInfo(one,u);
 const cookie=secret=>({'Set-Cookie':`__Host-studio=${secret}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`});
 const origin=()=>{const value=env.SITE_ORIGIN;if(!value)fail('mailUnavailable',503);let target;try{target=new URL(value);}catch{fail('mailUnavailable',503);}if(target.origin!==value||(!local&&target.protocol!=='https:')||target.username||target.password)fail('mailUnavailable',503);return target.origin;};
 const mailReady=()=>{origin();if(!(local&&typeof env.MAILER==='function')&&(!env.RESEND_API_KEY||!env.EMAIL_FROM))fail('mailUnavailable',503);};
 async function send(email,purpose,secret){const words=accountCopy[lang]||accountCopy.en;const link=origin()+'/account/#'+(purpose==='reset'?'reset':'verify')+'='+secret;const mail={from:env.EMAIL_FROM,to:[email],subject:'Qihang Studio — '+words[purpose==='reset'?'resetPassword':'verifyEmail'],text:words[purpose==='reset'?'resetHelp':'verifyHelp']+'\n\n'+link+'\n\nQihang Studio'};try{if(local&&typeof env.MAILER==='function')await env.MAILER(mail);else {const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(mail)});if(!r.ok)fail('mailUnavailable',503);}}catch{fail('mailUnavailable',503);}}
 async function newSession(u,{revokeAll=false}={}){const secret=token();await env.DB.batch([q(revokeAll?'DELETE FROM sessions WHERE user_id=?':'DELETE FROM sessions WHERE hash=?',revokeAll?u.id:sessionHash),q('INSERT INTO sessions VALUES(?,?,?)',await hash(secret),u.id,now+2592000)]);return json({user:await output(u)},200,cookie(secret));}
 async function mailRate(email){await rate('account-mail-ip',ip,12,3600);await rate('account-mail-email',email,4,3600);}
 if(p==='/api/account/signup'||p==='/api/account/upgrade'){
  const upgrading=p.endsWith('/upgrade');if(upgrading&&!user)fail('unauthorized',401);if(upgrading&&await one('SELECT 1 FROM account_credentials WHERE user_id=?',user.id))fail('invalid');
  mailReady();const email=emailAddress(body.email);await mailRate(email);if(!validPassword(body.password))fail('passwordInvalid');if(body.password!==body.confirmPassword)fail('passwordMismatch');if(!upgrading)await challenge();const data=upgrading?{nickname:user.nickname,avatar:user.avatar}:await profile();
  // Always hash a valid request, including collisions; do not expose whether email exists.
  const encoded=await passwordHash(body.password);if(await one('SELECT 1 FROM account_credentials WHERE email=?',email))return json({message:accountCopy[lang].emailSent},202);
  const id=upgrading?user.id:crypto.randomUUID(),secret=token(),digest=await hash(secret),purpose=upgrading?'upgrade':'signup';
  const details={...data,uid:upgrading?user.uid:uid()};
  await q('INSERT INTO account_tokens(hash,user_id,email,purpose,password_hash,profile_json,expires,created) VALUES(?,?,?,?,?,?,?,?)',digest,id,email,purpose,encoded,JSON.stringify(details),now+3600,now).run();
  try{await send(email,purpose,secret);}catch(e){await q('DELETE FROM account_tokens WHERE hash=?',digest).run();throw e;}
  return json({message:accountCopy[lang].emailSent},202);
 }
 if(p==='/api/account/forgot'){
  mailReady();const email=emailAddress(body.email);await mailRate(email);const account=await one('SELECT a.* FROM account_credentials a JOIN users u ON u.id=a.user_id WHERE a.email=? AND u.disabled=0',email);
  if(account){const secret=token(),digest=await hash(secret);await q("INSERT INTO account_tokens(hash,user_id,email,purpose,expires,created) VALUES(?,?,?,'reset',?,?)",digest,account.user_id,email,now+1800,now).run();try{await send(email,'reset',secret);}catch(e){await q('DELETE FROM account_tokens WHERE hash=?',digest).run();throw e;}}
  return json({message:accountCopy[lang].emailSent},202);
 }
 if(p==='/api/account/login'){
  const email=emailAddress(body.email);await rate('login-ip',ip,30,900);await rate('login-email',email,10,900);if(typeof body.password!=='string'||new TextEncoder().encode(body.password).length>4096)fail('credentialsInvalid',401);
  const account=await one('SELECT a.*,u.* FROM account_credentials a JOIN users u ON u.id=a.user_id WHERE a.email=? AND u.disabled=0',email);
  // Dummy derivation keeps unknown addresses on the same expensive path.
  const dummy='pbkdf2-sha256$600000$'+'00'.repeat(16)+'$'+'00'.repeat(32);
  const valid=await passwordVerify(body.password,account?.password_hash||dummy);if(!account||!valid)fail('credentialsInvalid',401);return newSession(account);
 }
 if(p==='/api/account/verify'||p==='/api/account/reset'){
  await rate('account-token-ip',ip,20,900);if(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))fail('invalidToken');const digest=await hash(body.token),reset=p.endsWith('/reset');
  const record=await one('SELECT * FROM account_tokens WHERE hash=? AND expires>? AND consumed IS NULL',digest,now);
  if(!record||(reset?record.purpose!=='reset':!['signup','upgrade'].includes(record.purpose)))fail('invalidToken');
  let encoded;
  if(reset){if(!validPassword(body.password))fail('passwordInvalid');if(body.password!==body.confirmPassword)fail('passwordMismatch');encoded=await passwordHash(body.password);}
  else {if(typeof body.password!=='string'||new TextEncoder().encode(body.password).length>4096||!await passwordVerify(body.password,record.password_hash))fail('invalidToken');if(record.purpose==='upgrade'&&user?.id!==record.user_id)fail('unauthorized',401);encoded=record.password_hash;}
  const operation=token(),secret=token(),secretHash=await hash(secret),stmts=[];
  stmts.push(q('UPDATE account_tokens SET consumed=? WHERE hash=? AND consumed IS NULL AND expires>?',operation,digest,now));
  const guard='EXISTS(SELECT 1 FROM account_tokens WHERE hash=? AND consumed=?)';
  if(record.purpose==='signup'){const data=JSON.parse(record.profile_json);stmts.push(q(`INSERT INTO users(id,uid,nickname,avatar,created,updated) SELECT ?,?,?,?,?,? WHERE ${guard}`,record.user_id,data.uid,data.nickname,data.avatar,now,now,digest,operation));}
  if(reset)stmts.push(q(`UPDATE account_credentials SET password_hash=? WHERE user_id=? AND ${guard}`,encoded,record.user_id,digest,operation));
  else stmts.push(q(`INSERT INTO account_credentials(user_id,email,password_hash,verified_at) SELECT ?,?,?,? WHERE ${guard}`,record.user_id,record.email,encoded,now,digest,operation));
  // Invalidate every old session on reset/upgrade, and invalidate other pending requests.
  stmts.push(q(`DELETE FROM sessions WHERE user_id=? AND ${guard}`,record.user_id,digest,operation));
  stmts.push(q(`INSERT INTO sessions(hash,user_id,expires) SELECT ?,?,? WHERE ${guard} AND EXISTS(SELECT 1 FROM users WHERE id=? AND disabled=0)`,secretHash,record.user_id,now+2592000,digest,operation,record.user_id));
  stmts.push(q(`DELETE FROM account_tokens WHERE user_id=? AND hash<>? AND ${guard}`,record.user_id,digest,digest,operation));
  stmts.push(q('UPDATE account_tokens SET password_hash=NULL,profile_json=NULL WHERE hash=? AND consumed=?',digest,operation));
  try{await env.DB.batch(stmts);}catch(e){if(String(e).includes('UNIQUE'))fail('invalidToken');throw e;}
  if(!await one('SELECT 1 FROM sessions WHERE hash=?',secretHash))fail('invalidToken');
  return json({user:await output(await one('SELECT * FROM users WHERE id=?',record.user_id)),message:accountCopy[lang][reset?'passwordChanged':'verified']},200,cookie(secret));
 }
 fail('invalid',404);
}
