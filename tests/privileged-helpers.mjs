import assert from 'node:assert/strict';import worker,{AVATARS} from '../backend/worker.mjs';
export function verifiedHuman(e,email,uid){const id=crypto.randomUUID(),now=Math.floor(Date.now()/1000);e.db.prepare("INSERT INTO users(id,uid,nickname,avatar,created,updated,account_type) VALUES(?,?,?,?,?,?,'permanent')").run(id,uid,'Reader',AVATARS[0],now,now);e.db.prepare('INSERT INTO account_credentials VALUES(?,?,?,?)').run(id,email,'fixture-not-a-login-password',now);return {id,email,uid};}
export async function accessHarness(t,e,emails=['owner@example.test','admin@example.test','mod@example.test','user@example.test','other@example.test']){
 e.ACCESS_ISSUER='https://test-team.cloudflareaccess.com';e.ACCESS_AUD='test-audience';e.ADMIN_EMAILS=emails.join(',');e.OWNER_EMAIL='owner@example.test';
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']),jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='test';
 const original=globalThis.fetch;globalThis.fetch=async()=>Response.json({keys:[jwk]});t.after(()=>globalThis.fetch=original);
 const b64=bytes=>Buffer.from(bytes).toString('base64url');
 async function jwt(email,overrides={}){const payload=b64(JSON.stringify({iss:e.ACCESS_ISSUER,aud:[e.ACCESS_AUD],email,exp:Math.floor(Date.now()/1000)+900,...overrides})),header=b64(JSON.stringify({alg:'RS256',kid:'test'})),message=header+'.'+payload;return message+'.'+b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(message)));}
 async function call(email,path,body,method,options={}){const r=await worker.fetch(new Request('http://localhost'+path,{method:method||(body?'POST':'GET'),headers:{Origin:'http://localhost','Content-Type':'application/json','Cf-Access-Jwt-Assertion':options.jwt||await jwt(email,options.claims)},...(body?{body:JSON.stringify(body)}:{})}),e);let data;try{data=await r.clone().json();}catch{data=await r.clone().text();}return {response:r,data};}
 async function owner(){const principal=verifiedHuman(e,'owner@example.test','10000001');e.OWNER_BOOTSTRAP_ENABLED='true';const result=await call(principal.email,'/api/admin/bootstrap-owner',{});assert.equal(result.response.status,200,JSON.stringify(result.data));return principal;}
 return {call,jwt,owner};
}
