// Explicit network test against official Siteverify using PUBLIC dummy keys only.
// No browser challenge, production key, mail delivery, remote D1 or deployment.
import assert from 'node:assert/strict';
import worker,{AVATARS} from '../backend/worker.mjs';
import {env} from '../tests/helpers.mjs';
const keys=[['pass','1x0000000000000000000000000000000AA'],['fail','2x0000000000000000000000000000000AA'],['spent','3x0000000000000000000000000000000AA']];
const realFetch=globalThis.fetch;const summaries=[];
try{
 for(const [behavior,secret] of keys)for(const route of ['register','account/signup']){
  const e=env();delete e.LOCAL_DEV;
  Object.assign(e,{IP_SALT:'isolated-official-test-only',TURNSTILE_SITE_KEY:'1x00000000000000000000AA',TURNSTILE_SECRET:secret,SITE_ORIGIN:'https://example.com',EMAIL_PROVIDER:'cloudflare',EMAIL_FROM:'Qihang Studio <accounts@qihangstudio.com>'});
  let sent=0,result;e.EMAIL={send:async()=>{sent++;throw new Error('No email delivery allowed in this test');}};
  globalThis.fetch=async(url,options)=>{
   assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
   const response=await realFetch(url,{...options,signal:AbortSignal.timeout(15000)});
   result=await response.clone().json();return response;
  };
  const response=await worker.fetch(new Request('https://example.com/api/'+route,{method:'POST',headers:{Origin:'https://example.com','Content-Type':'application/json'},body:JSON.stringify({nickname:'Reader',avatar:AVATARS[0],email:'reader@example.test',password:'Art test 2026',confirmPassword:'Art test 2026',turnstile:'XXXX.DUMMY.TOKEN.XXXX'})}),e);
  assert(result,'Actual Siteverify was not reached');
  assert.equal(Boolean(result.success),behavior==='pass');
  if(behavior==='pass'){assert.equal(result.hostname,'example.com');assert.equal(result.action,undefined);}
  if(behavior==='spent')assert(result['error-codes']?.includes('timeout-or-duplicate'));
  // Even the official pass key must NOT bypass the application's action check.
  assert.equal(response.status,403);assert.equal(sent,0);
  assert.equal(e.db.prepare('SELECT count(*) n FROM account_tokens').get().n,0);
  assert.equal(e.db.prepare("SELECT count(*) n FROM users WHERE account_type<>'system'").get().n,0);
  summaries.push({route,keyBehavior:behavior,siteverifySuccess:result.success,hostname:result.hostname||null,action:result.action||null,errors:result['error-codes']||[],registrationStatus:response.status});
 }
 console.log(JSON.stringify({actualOfficialSiteverify:true,productionValidationUnchanged:true,realEmailSent:false,results:summaries},null,2));
}finally{globalThis.fetch=realFetch;}
