import test from 'node:test';
import assert from 'node:assert/strict';
import {env,request} from './helpers.mjs';
import worker,{AVATARS} from '../backend/worker.mjs';
import {sendResend} from '../backend/resend.mjs';
const origin='https://qihangstudio.com';
const sender='Qihang Studio <accounts@qihangstudio.com>';
const email='reader@example.test';
const password='桜 Studio 2026';
const form={email,password,confirmPassword:password,nickname:'Reader',avatar:AVATARS[0],turnstile:'sample',role:'owner',uid:'00000001'};

test('public Resend signup verifies challenge, respects language and cannot claim a staff identity',async t=>{
 const e=env();
 delete e.LOCAL_DEV;
 Object.assign(e,{IP_SALT:'test',EMAIL_PROVIDER:'resend',RESEND_API_KEY:'stub',SITE_ORIGIN:origin,
  EMAIL_FROM:sender,PERMANENT_REGISTRATION:'open',TURNSTILE_SECRET:'test',TURNSTILE_SITE_KEY:'sample'});
 const post=(path,body)=>worker.fetch(new Request(origin+'/api/account/'+path,{method:'POST',
  headers:{Origin:origin,'Content-Type':'application/json','X-Studio-Language':'fr'},body:JSON.stringify(body)}),e);
 let checked=false;
 const mails=[];
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify'){
   checked=true;
   return Response.json({success:true,hostname:'qihangstudio.com',action:'register'});
  }
  assert.ok(checked);
  assert.equal(url,'https://api.resend.com/emails');
  assert.equal(init.redirect,'manual');
  assert.ok(init.headers['Idempotency-Key']);
  const mail=JSON.parse(init.body);
  assert.equal(mail.from,sender);
  assert.deepEqual(mail.to,[email]);
  assert.match(mail.html,/<html lang="fr">/);
  mails.push(mail);
  return Response.json({id:'test'});
 });
 assert.equal((await post('signup',form)).status,202);
 assert.equal(mails.length,1);
 assert.doesNotMatch(mails[0].text,/Pour convertir/);
 const token=mails[0].text.match(/#verify=([a-f0-9]{64})/)[1];
 const verified=await (await post('verify',{password,token})).json();
 assert.equal(verified.user.role,'user');
 assert.ok(verified.user.uid>='00000011');
 assert.equal((await post('login',{email,password})).status,200);
 assert.equal((await post('forgot',{email})).status,202);
 const reset=mails[1].text.match(/#reset=([a-f0-9]{64})/)[1];
 const next='Autre mot de passe 2026';
 assert.equal((await post('reset',{token:reset,password:next,confirmPassword:next})).status,200);
 assert.equal((await post('login',{email,password})).status,401);
 const login=await (await post('login',{email,password:next})).json();
 assert.equal(login.user.uid,verified.user.uid);
});

test('Resend must acknowledge mail and never fall back to a second provider',async t=>{
 const logs=t.mock.method(console,'error',()=>{});
 t.mock.method(globalThis,'fetch',async()=>Response.json({error:'private provider details'}));
 await assert.rejects(sendResend({},'stub'));
 const e=env();
 Object.assign(e,{EMAIL_PROVIDER:'resend',SITE_ORIGIN:origin,EMAIL_FROM:sender,RESEND_API_KEY:'stub'});
 let fallback=false;
 e.EMAIL={send(){fallback=true;}};
 const r=await request(e,'/api/account/signup',form);
 assert.equal(r.response.status,503);
 assert.equal(r.data.error,'mailUnavailable');
 assert.equal(e.db.prepare('SELECT COUNT(*) n FROM account_tokens').get().n,0);
 assert.equal(fallback,false);
 assert.ok(!JSON.stringify(logs.mock.calls.map(c=>c.arguments)).includes('private provider details'));
});
