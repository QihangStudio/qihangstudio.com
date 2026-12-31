import {test} from 'node:test';
import assert from 'node:assert/strict';
import {authEmail,escapeEmailHtml} from '../backend/auth-email.mjs';
import {emailAvailable} from '../backend/accounts.mjs';
import {env,request} from './helpers.mjs';
import {AVATARS} from '../backend/worker.mjs';

test('five-language transactional HTML/text use a single canonical expiring action without remote tracking',()=>{
 const titles={en:'Verify your email',zh:'验证你的邮箱','zh-Hant':'驗證你的電子郵件',ja:'メールアドレスの確認',fr:'Vérifiez votre adresse e-mail'};
 for(const [language,title] of Object.entries(titles))for(const purpose of ['signup','upgrade','reset']){
  const mail=authEmail({origin:'https://qihangstudio.com',purpose,secret:'ab'.repeat(32),language});
  const link='https://qihangstudio.com/account/?locale='+(language==='zh'?'zh-CN':language)+'#'+(purpose==='reset'?'reset':'verify')+'='+'ab'.repeat(32);
  assert(mail.html.includes('href="'+link+'"'));assert(mail.text.includes(link));
  assert(mail.html.includes('<html lang='));assert(!/<(?:img|script|iframe|form)\b/i.test(mail.html));
  assert(!/https?:\/\//.test(mail.html.replaceAll(link,'')));
  assert(mail.html.includes('max-width:560px'));assert(mail.html.includes('width=device-width'));
  assert(purpose==='reset'?/30/.test(mail.text):/1/.test(mail.text));
  if(purpose!=='reset')assert(mail.subject.includes(title));
 }
 assert.equal(authEmail({origin:'https://qihangstudio.com',purpose:'signup',secret:'ab'.repeat(32),language:'unknown'}).subject,'Qihang Studio — Verify your email');
});

test('HTML escaping and canonical origin/token restrictions prevent injected email markup/redirects',()=>{
 assert.equal(escapeEmailHtml('<a href="x&y">\'test\'</a>'),'&lt;a href=&quot;x&amp;y&quot;&gt;&#39;test&#39;&lt;/a&gt;');
 const valid={origin:'https://qihangstudio.com',purpose:'signup',secret:'ab'.repeat(32)};
 for(const origin of ['https://qihangstudio.com/','https://qihangstudio.com/evil','https://qihangstudio.com?next=https://evil.test','https://user@qihangstudio.com','javascript:alert(1)'])assert.throws(()=>authEmail({...valid,origin}));
 assert.throws(()=>authEmail({...valid,secret:'"><script>alert(1)</script>'}));
 assert.throws(()=>authEmail({...valid,purpose:'other'}));
});

test('native provider is default and never requires or falls back to a Resend key',async()=>{
 const e=env();Object.assign(e,{SITE_ORIGIN:'http://localhost',EMAIL_FROM:'Qihang Studio <accounts@qihangstudio.com>',RESEND_API_KEY:'unused-test-key'});
 let mail;e.EMAIL={send:async value=>{mail=value;return {messageId:'simulated'};}};
 assert(emailAvailable(e,true));
 const details={email:'reader@example.test',nickname:'Reader',avatar:AVATARS[0],password:'Test art 2026',confirmPassword:'Test art 2026'};
 assert.equal((await request(e,'/api/account/signup',details)).response.status,202);
 assert.deepEqual(mail.from,{name:'Qihang Studio',email:'accounts@qihangstudio.com'});assert.deepEqual(mail.to,['reader@example.test']);
 assert(mail.html&&mail.text);assert(mail.text.includes('1 hour'));
 e.EMAIL.send=async()=>{throw new Error('E_RECIPIENT_NOT_ALLOWED');};
 const original=globalThis.fetch;let fallbackCalls=0;globalThis.fetch=async()=>{fallbackCalls++;throw new Error('Unexpected fallback');};
 try{
  const failed=await request(e,'/api/account/signup',{...details,email:'blocked@example.test'});
  assert.equal(failed.response.status,503);assert.equal(failed.data.error,'mailFailed');assert.equal(fallbackCalls,0);
  assert.equal(e.db.prepare("SELECT count(*) n FROM account_tokens WHERE email='blocked@example.test'").get().n,0);
  assert.equal(e.db.prepare('SELECT count(*) n FROM account_credentials').get().n,0);
 }finally{globalThis.fetch=original;}
 e.EMAIL_PROVIDER='typo';assert.equal(emailAvailable(e,true),false);
 delete e.EMAIL;delete e.EMAIL_PROVIDER;assert.equal(emailAvailable(e,true),false);
});

test('repeated native verification sends are rate limited and never activate a pending registration',async()=>{
 const e=env();Object.assign(e,{SITE_ORIGIN:'http://localhost',EMAIL_PROVIDER:'cloudflare',EMAIL_FROM:'Qihang Studio <accounts@qihangstudio.com>'});
 const sent=[];e.EMAIL={send:async mail=>{sent.push(mail);return {messageId:'simulated'};}};
 const details={email:'repeat@example.test',nickname:'Reader',avatar:AVATARS[0],password:'Test art 2026',confirmPassword:'Test art 2026'};
 for(let i=0;i<4;i++)assert.equal((await request(e,'/api/account/signup',details)).response.status,202);
 const rejected=await request(e,'/api/account/signup',details);assert.equal(rejected.response.status,429);assert(Number(rejected.response.headers.get('Retry-After'))>0);
 assert.equal(sent.length,4);assert.equal(new Set(sent.map(m=>m.text.match(/#verify=([a-f0-9]{64})/)[1])).size,4);
 assert.equal(e.db.prepare('SELECT count(*) n FROM account_credentials').get().n,0);
 assert.equal(e.db.prepare("SELECT status FROM permanent_uid_ledger WHERE uid='00000001'").get().status,'reserved');
});

test('initial locale follows URL, stored preference, browser and English fallback',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const source=readFileSync(new URL('../frontend/assets/theme-init.js',import.meta.url),'utf8');
 for(const [url,stored,browser,expected,saved] of [
  ['zh-CN','ja','fr','zh-CN','zh'],['ja','zh','en','ja','ja'],['fr','en','ja','fr','fr'],
  ['constructor','fr','ja','fr','fr'],['invalid','invalid','ja-JP','ja','invalid'],
  ['',null,'zh-TW','zh-Hant',null],['',null,'de-DE','en',null]
 ]){
  let preference=stored;
  const documentElement={dataset:{}};
  runInNewContext(source,{
   window:{},document:{documentElement,addEventListener(){}},URLSearchParams,
   location:{search:'?locale='+url},navigator:{languages:[browser]},
   localStorage:{getItem:key=>key.endsWith('language')?preference:null,setItem:(_,value)=>{preference=value;}}
  });
  assert.equal(documentElement.lang,expected);
  assert.equal(preference,saved);
 }
});
