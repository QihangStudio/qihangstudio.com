import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {env,request,register} from './helpers.mjs';
import {verifiedHuman} from './privileged-helpers.mjs';
import worker,{AVATARS} from '../backend/worker.mjs';

const profile={nickname:'Reader',avatar:AVATARS[0]};
const password='Studio test example 2027';
const signup={...profile,email:'policy@example.test',password,confirmPassword:password};
function fixture(){
 const e=env(),mail=[];
 Object.assign(e,{SITE_ORIGIN:'http://localhost',MAILER:async message=>mail.push(message)});
 e.token=()=>mail.at(-1).text.match(/#verify=([a-f0-9]{64})/)[1];
 return e;
}
// Only insert synthetic versions in a fresh, in-memory database.
function publish(e,n,major=true,offset=-100){
 e.db.prepare(`INSERT INTO policy_versions(id,policy_type,version,content_hash,status,published_at,effective_at,requires_reacceptance)
 SELECT ?,'terms',?,content_hash,'published',unixepoch()-500,unixepoch()+?,? FROM policy_versions WHERE id='terms:1.0'`)
 .run('test'+n,'test'+n,offset+n,Number(major));
}
const status=async(e,cookie)=> (await request(e,'/api/terms/status',null,cookie)).data.policy;
const proof=async e=>{const {id,hash}=await status(e);return {terms:{id,hash,agree:true}};};
const records=e=>e.db.prepare('SELECT * FROM user_policy_acceptances').all();

test('draft and future editions never require consent; drafts are not public',async()=>{
 const e=fixture();
 assert.equal((await status(e)).status,'draft');
 const publicStatus=await worker.fetch(new Request('https://example.test/api/terms'),e);
 assert.equal((await publicStatus.json()).policy,null);
 publish(e,1,true,3600);
 assert.equal((await status(e)).status,'published');
 const guest=await register(e);
 assert.equal((await status(e,guest.cookie)).pending,false);
 assert.equal((await request(e,'/api/account/signup',signup)).response.status,202);
 assert.equal((await request(e,'/api/terms/accept',await proof(e),guest.cookie)).response.status,409);
 assert.equal(records(e).length,0);
});

test('anonymous translations preserve all 10 chapters, 32 articles and item numbers',async()=>{
 const e=fixture();publish(e,1);
 let outline;
 for(const locale of ['zh-CN','en','fr','ja']){
  const res=await worker.fetch(new Request('http://localhost/api/terms',{headers:{'X-Studio-Language':locale}}),e);
  const {policy}=await res.json();
  assert.equal(policy.locale,locale);
  assert.equal(policy.document[2].length,10);
  const structure=policy.document[2].map(([title,articles])=>{
   assert.ok(title);
   return articles.map(([heading,paras])=>{
    assert.ok(heading);return paras.map(([n,text])=>{assert.ok(text);return n;});
   });
  });
  assert.equal(structure.flat().length,32);
  assert.equal(structure.flat(2).length,96);
  assert.equal(structure.flat(2).filter(Boolean).length,27);
  outline??=structure;
  assert.deepEqual(structure,outline);
 }
});

test('registration and guest upgrade require a current affirmative version and persist only on success',async()=>{
 const e=fixture();publish(e,1);
 const submit=(path,body,cookie)=>request(e,'/api/'+path,body,cookie);
 const first=await proof(e);
 for(const bad of [{}, {terms:{...first.terms,agree:false}},{terms:{...first.terms,agree:'true'}}]){
  assert.equal((await submit('account/signup',{...signup,...bad})).data.error,'termsRequired');
 }
 assert.equal((await submit('register',profile)).data.error,'termsRequired');
 assert.equal((await submit('account/signup',{...signup,...first,locale:'fr'})).response.status,202);
 assert.equal(records(e).length,0);
 const token=e.token();
 publish(e,2);
 assert.equal((await submit('account/signup',{...signup,...first})).data.error,'termsChanged');
 assert.equal((await submit('account/verify',{token,password})).data.error,'termsChanged');
 const second=await proof(e);
 const verified=await submit('account/verify',{token,password,...second,locale:'ja'});
 assert.equal(verified.response.status,200);
 assert.equal(records(e)[0].policy_version_id,'test2');
 assert.equal(records(e)[0].locale,'ja');
 assert.equal((await status(e,verified.cookie)).pending,false);
 const guest=await submit('register',{...profile,...second});
 assert.equal(guest.response.status,201);
 const upgrade={...signup,email:'upgrade@example.test'};
 assert.equal((await submit('account/upgrade',upgrade,guest.cookie)).data.error,'termsRequired');
 assert.equal((await submit('account/upgrade',{...upgrade,...second},guest.cookie)).response.status,202);
 assert.equal((await submit('account/verify',{token:e.token(),password},guest.cookie)).response.status,200);
 assert.equal(records(e).length,2);
});

test('restored sessions, login, opt-in, minor and major versions, logout and immutable history',async()=>{
 const e=fixture();
 await request(e,'/api/account/signup',signup);
 const initial=await request(e,'/api/account/verify',{token:e.token(),password});
 publish(e,1);
 assert.equal((await status(e,initial.cookie)).pending,true);
 const {cookie}=await request(e,'/api/account/login',{email:signup.email,password});
 assert.equal((await status(e,cookie)).pending,true);
 assert.equal((await request(e,'/api/profile',profile,cookie,'PUT')).data.error,'termsRequired');
 assert.equal((await request(e,'/api/account/profile',null,cookie)).response.status,200);
 assert.equal(records(e).length,0);
 const accept=async()=>request(e,'/api/terms/accept',{...await proof(e),user_id:'someone else',accepted_at:1},cookie);
 assert.equal((await accept()).response.status,200);
 assert.equal((await accept()).response.status,200);
 assert.equal(records(e).length,1);
 assert.ok(records(e)[0].accepted_at>1);
 assert.equal((await status(e,initial.cookie)).pending,false);
 publish(e,2,false);
 assert.equal((await status(e,cookie)).pending,false);
 publish(e,3);
 publish(e,4,false);
 assert.equal((await status(e,cookie)).pending,true);
 await accept();
 assert.equal(records(e).length,2);
 assert.equal((await status(e,cookie)).pending,false);
 assert.throws(()=>e.db.exec("UPDATE policy_versions SET content_hash=lower(hex(randomblob(32))) WHERE id='test2'"),/immutable_policy/);
 assert.throws(()=>e.db.exec("DELETE FROM user_policy_acceptances"),/immutable_acceptance/);
 publish(e,5);
 assert.equal((await request(e,'/api/logout',{},cookie)).response.status,200);
});
test('0011 leaves legacy identities and credentials unchanged',()=>{
 const e=env({through:10});
 verifiedHuman(e,'legacy@example.test','10000000');
 const rows=()=>e.db.prepare('SELECT * FROM users LEFT JOIN account_credentials ON users.id=user_id').all();
 const before=rows();
 e.db.exec(readFileSync(new URL('../backend/migrations/0011_terms.sql',import.meta.url),'utf8'));
 assert.deepEqual(rows(),before);
 assert.deepEqual(records(e),[]);
 assert.deepEqual(e.db.prepare('PRAGMA foreign_key_check').all(),[]);
});

test('public content fails closed on a mismatched snapshot and prior agreements cannot be replaced',async()=>{
 const e=fixture();publish(e,1);
 const guest=await request(e,'/api/register',{...profile,...await proof(e)});
 assert.equal(guest.response.status,201);
 const before=records(e);
 e.db.exec("INSERT OR REPLACE INTO user_policy_acceptances(user_id,policy_version_id,accepted_at,locale) SELECT user_id,policy_version_id,1,'fr' FROM user_policy_acceptances");
 assert.deepEqual(records(e),before);
 assert.equal(e.db.prepare("SELECT uid FROM policy_acceptance_history").get().uid,guest.data.user.uid);
 assert.throws(()=>e.db.exec("UPDATE OR REPLACE policy_versions SET id='test1' WHERE status='draft'"),/immutable_policy/);
 e.db.exec("INSERT INTO policy_versions(id,policy_type,version,content_hash,status,published_at,effective_at) VALUES('bad','terms','bad',lower(hex(randomblob(32))),'published',unixepoch()-10,unixepoch()-1)");
 assert.equal((await request(e,'/api/terms')).response.status,503);
 assert.equal(e.db.prepare("SELECT phase FROM policy_history WHERE id='test1'").get().phase,'archived');
});

test('signup keeps server timestamp and locale of the original confirmation across verification',async()=>{
 const e=fixture();publish(e,1);
 const accepted=await proof(e);
 const start=Math.floor(Date.now()/1000);
 const response=await request(e,'/api/account/signup',{...signup,...accepted,locale:'zh-CN',accepted_at:1234});
 assert.equal(response.response.status,202);
 const submitted=Math.floor(Date.now()/1000);
 assert.equal(records(e).length,0);
 const verify=await request(e,'/api/account/verify',{password,token:e.token(),locale:'en'});
 assert.equal(verify.response.status,200);
 const [receipt]=records(e);
 assert.equal(receipt.policy_version_id,'test1');
 assert.equal(receipt.locale,'zh-CN');
 assert.ok(receipt.accepted_at>=start&&receipt.accepted_at<=submitted);
 assert.equal(e.db.prepare('SELECT uid FROM users WHERE id=?').get(receipt.user_id).uid,verify.data.user.uid);
 const pending=await status(e,verify.cookie);
 assert.equal(pending.pending,false);
});

test('primary document matches the source RTF except metadata layout and the approved signature', {skip:process.platform!=='darwin'},async()=>{
 const {execFileSync}=await import('node:child_process');
 const {existsSync}=await import('node:fs');
 const {fileURLToPath}=await import('node:url');
 const source=fileURLToPath(new URL('../服务条款.rtf',import.meta.url));
 if(!existsSync(source))return;
 const original=execFileSync('/usr/bin/textutil',['-convert','txt','-stdout',source],{encoding:'utf8'}).split('\n');
 const [title,subtitle,chapters,brand,motto]=JSON.parse(readFileSync(new URL('../backend/policies/terms/1.0/zh-CN.json',import.meta.url)));
 const body=chapters.flatMap(([name,articles])=>[name,...articles.flatMap(([heading,lines])=>[heading,...lines.map(([,text])=>text)])]);
 assert.deepEqual([title,subtitle,...body,brand,motto],[...original.slice(0,2),...original.slice(3,141),...original.slice(142,144)]);
 assert.deepEqual(original[2].split('\u2028'),['版本：1.0','发布日期：2027年1月1日','生效日期：2027年1月1日']);
});
