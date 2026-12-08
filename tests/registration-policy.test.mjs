import {test} from 'node:test';
import assert from 'node:assert/strict';
import {env,request,register} from './helpers.mjs';
import {AVATARS} from '../backend/worker.mjs';
const details={email:'creator@example.test',password:'Creator art 2026',confirmPassword:'Creator art 2026',nickname:'Qihang',avatar:AVATARS[0]};
function setup(){const e=env();Object.assign(e,{PERMANENT_REGISTRATION:'owner-only',OWNER_EMAIL:details.email,SITE_ORIGIN:'http://localhost',EMAIL_PROVIDER:'cloudflare',EMAIL_FROM:'Qihang Studio <accounts@qihangstudio.com>'});e.mail=[];e.EMAIL={send:async m=>{e.mail.push(m);return {messageId:'simulated'};}};return e;}
test('Owner-only policy blocks direct public signup/guest upgrade without mail or identity changes',async()=>{
 const e=setup(),guest=await register(e);const original=await request(e,'/api/me',null,guest.cookie);
 for(const [route,cookie] of [['/api/account/signup',''],['/api/account/upgrade',guest.cookie]]){
  const r=await request(e,route,{...details,email:'visitor@example.test',role:'owner',uid:'00000001'},cookie);assert.equal(r.response.status,403);assert.equal(r.data.error,'registrationClosed');
 }
 assert.equal(e.mail.length,0);assert.equal(e.db.prepare('SELECT count(*) n FROM account_tokens').get().n,0);
 assert.deepEqual((await request(e,'/api/me',null,guest.cookie)).data,original.data);
 const config=(await request(e,'/api/config')).data;assert.equal(config.permanentRegistration,'owner-only');assert(!JSON.stringify(config).includes(details.email));
});
test('designated email verifies as ordinary permanent identity, never auto-claims Owner',async()=>{
 const e=setup();assert.equal((await request(e,'/api/account/signup',{...details,email:'CREATOR@example.test'})).response.status,202);
 const secret=e.mail[0].text.match(/#verify=([a-f0-9]{64})/)[1];
 const verified=await request(e,'/api/account/verify',{token:secret,password:details.password});assert.equal(verified.response.status,200);
 assert.equal(verified.data.user.role,'user');assert(verified.data.user.uid>='00000011');
 assert.equal(e.db.prepare("SELECT status FROM permanent_uid_ledger WHERE uid='00000001'").get().status,'reserved');
 assert.equal((await request(e,'/api/account/login',details)).response.status,200);
});
test('previous public pending signup/upgrade links cannot bypass the later Owner-only restriction',async()=>{
 for(const upgrade of [false,true]){
  const e=setup();e.PERMANENT_REGISTRATION='open';const guest=upgrade?await register(e):null;
  assert.equal((await request(e,upgrade?'/api/account/upgrade':'/api/account/signup',{...details,email:'visitor@example.test'},guest?.cookie)).response.status,202);
  const token=e.mail[0].text.match(/#verify=([a-f0-9]{64})/)[1];e.PERMANENT_REGISTRATION='owner-only';
  const result=await request(e,'/api/account/verify',{token,password:details.password},guest?.cookie);assert.equal(result.response.status,403);assert.equal(result.data.error,'registrationClosed');
  assert.equal(e.db.prepare('SELECT count(*) n FROM account_credentials').get().n,0);
  if(guest)assert.equal((await request(e,'/api/me',null,guest.cookie)).data.user.accountType,'guest');
 }
});
test('missing Owner email or unknown registration policy fails closed; Guest stays available',async()=>{
 for(const policy of ['owner-only','unknown']){
  const e=setup();e.PERMANENT_REGISTRATION=policy;delete e.OWNER_EMAIL;
  assert.equal((await request(e,'/api/account/signup',details)).response.status,403);
  await register(e);assert.equal(e.mail.length,0);
 }
});
