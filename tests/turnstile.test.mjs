import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{AVATARS} from '../backend/worker.mjs';
import {env} from './helpers.mjs';
const SITE_KEY='1x00000000000000000000AA';
const SECRET='1x0000000000000000000000000000000AA';
const details={nickname:'Reader',avatar:AVATARS[0],email:'reader@example.test',password:'Art test 2026',confirmPassword:'Art test 2026',turnstile:'XXXX.DUMMY.TOKEN.XXXX'};
export function turnstileEnv(){const e=env();delete e.LOCAL_DEV;Object.assign(e,{IP_SALT:'isolated-test-only-salt',TURNSTILE_SITE_KEY:SITE_KEY,TURNSTILE_SECRET:SECRET,SITE_ORIGIN:'https://example.com',EMAIL_PROVIDER:'cloudflare',EMAIL_FROM:'Qihang Studio <accounts@qihangstudio.com>'});e.mail=[];e.EMAIL={send:async m=>{e.mail.push(m);return {messageId:'mock-only'};}};return e;}
export async function turnstileRequest(e,route,body){const response=await worker.fetch(new Request('https://example.com/api/'+route,{method:body?'POST':'GET',headers:{Origin:'https://example.com','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},...(body?{body:JSON.stringify(body)}:{})}),e);return {status:response.status,data:await response.json()};}

test('public config exposes only the site key, never Turnstile secret or IP salt',async()=>{
 const e=turnstileEnv(),r=await turnstileRequest(e,'config');assert.equal(r.data.turnstileSiteKey,SITE_KEY);assert.equal(r.data.registrationAvailable,true);
 const body=JSON.stringify(r.data);assert(!body.includes(SECRET));assert(!body.includes(e.IP_SALT));
});
test('production-like Guest and Permanent registration call Siteverify before identity/mail creation',async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(options.method,'POST');assert.equal(options.body.get('secret'),SECRET);assert.equal(options.body.get('response'),details.turnstile);assert.equal(options.body.get('remoteip'),'192.0.2.1');return Response.json({success:true,hostname:'example.com',action:'register'});};
 try{for(const [route,status] of [['register',201],['account/signup',202]]){const e=turnstileEnv(),r=await turnstileRequest(e,route,details);assert.equal(r.status,status,JSON.stringify(r.data));assert.equal(e.mail.length,route==='register'?0:1);assert.equal(e.db.prepare('SELECT count(*) n FROM account_credentials').get().n,0);}}finally{globalThis.fetch=original;}
 assert.equal(calls,2);
});
test('failed, missing-action and wrong-host/action responses cannot create a Guest or pending Permanent account',async()=>{
 const original=globalThis.fetch;
 try{for(const result of [{success:false},{success:true,hostname:'example.com'},{success:true,hostname:'evil.example',action:'register'},{success:true,hostname:'example.com',action:'other'}])for(const route of ['register','account/signup']){
  const e=turnstileEnv();globalThis.fetch=async()=>Response.json(result);assert.equal((await turnstileRequest(e,route,details)).status,403);
  assert.equal(e.mail.length,0);assert.equal(e.db.prepare('SELECT count(*) n FROM account_tokens').get().n,0);assert.equal(e.db.prepare("SELECT count(*) n FROM users WHERE account_type<>'system'").get().n,0);
 }}finally{globalThis.fetch=original;}
});
test('IP_SALT, secret and token are required outside development; provider failure fails closed',async()=>{
 const original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw new Error('simulated network failure');};
 try{for(const key of ['IP_SALT','TURNSTILE_SECRET','turnstile'])for(const route of ['register','account/signup']){
  const e=turnstileEnv(),body={...details};if(key==='turnstile')delete body.turnstile;else delete e[key];
  assert.equal((await turnstileRequest(e,route,body)).status,key==='turnstile'?403:503);assert.equal(e.mail.length,0);
 }assert.equal(calls,0);assert.equal((await turnstileRequest(turnstileEnv(),'register',details)).status,503);}finally{globalThis.fetch=original;}
});
