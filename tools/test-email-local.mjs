// Native workerd + D1 + simulated EMAIL integration. No remote bindings or deliveries.
import {Miniflare,Log,LogLevel,convertV4MiniflareOptions} from 'miniflare';
import {build} from 'esbuild';
import {mkdtemp,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const directory=await mkdtemp(path.join(tmpdir(),'qihang-email-local-'));
const captured=[];
class CaptureLog extends Log {logWithLevel(level,message){captured.push(String(message));}info(message){captured.push(String(message));}}
let mf;
try{
 await build({entryPoints:[path.join(root,'backend/worker.mjs')],bundle:true,format:'esm',platform:'browser',target:'es2024',outfile:path.join(directory,'worker.mjs')});
 const config=JSON.parse(await readFile(path.join(root,'wrangler.jsonc'),'utf8'));
 mf=new Miniflare(convertV4MiniflareOptions({port:0,log:new CaptureLog(LogLevel.NONE),workers:[{name:"qihang-email-local",modules:true,script:await readFile(path.join(directory,'worker.mjs'),'utf8'),compatibilityDate:config.compatibility_date,bindings:{...config.vars,PERMANENT_REGISTRATION:'open',LOCAL_DEV:'true',SITE_ORIGIN:'http://localhost'},d1Databases:{DB:'email-integration-isolated'},email:{send_email:config.send_email}}]}));
 const db=await mf.getD1Database('DB');
 for(const file of (await readdir(path.join(root,'backend/migrations'))).filter(f=>f.endsWith('.sql')).sort()){
  // SQLite's own completeness check keeps trigger BEGIN/END bodies intact.
  const split=spawnSync('python3',['-c','import sqlite3,sys,json\ns="";out=[]\nfor c in sys.stdin.read():\n s+=c\n if c==";" and sqlite3.complete_statement(s):out.append(s);s=""\nif s.strip():out.append(s)\nprint(json.dumps(out))'],{input:await readFile(path.join(root,'backend/migrations',file),'utf8'),encoding:'utf8'});
  assert.equal(split.status,0);await db.batch(JSON.parse(split.stdout).map(sql=>db.prepare(sql)));
 }
 async function request(route,body,cookie=''){
  const response=await mf.dispatchFetch('http://localhost/api/'+route,{method:body?'POST':'GET',headers:{Origin:'http://localhost','Content-Type':'application/json',Cookie:cookie,'X-Studio-Language':'fr'},...(body?{body:JSON.stringify(body)}:{})});
  const data=await response.json();return {status:response.status,data,cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 async function lastMail(action){
  const start=captured.length;await action();
  for(let i=0;i<100;i++){
   const log=captured.slice(start).join('\n').replace(/\x1b\[[0-9;]*m/g,'');
   const textPath=log.match(/Text: (.+)/)?.[1]?.trim(),htmlPath=log.match(/HTML: (.+)/)?.[1]?.trim();
   if(textPath&&htmlPath){const text=await readFile(textPath,'utf8'),html=await readFile(htmlPath,'utf8');assert(html.includes('lang="fr"'));assert(log.includes('accounts@qihangstudio.com'));return {text,html};}
   await new Promise(resolve=>setTimeout(resolve,20));
  }
  throw new Error('Simulator did not persist HTML/text email; no real email was sent.');
 }
 const details={email:'native-reader@example.test',password:'Native art 2026',confirmPassword:'Native art 2026',nickname:'Reader',avatar:'avatar-01'};
 const {AVATARS}=await import('../backend/worker.mjs');details.avatar=AVATARS[0];
 const guest=await request('register',{nickname:'Reader',avatar:details.avatar});assert.equal(guest.status,201);
 const oldId=(await db.prepare('SELECT id FROM users WHERE uid=?').bind(guest.data.user.uid).first()).id;
 const comment=await request('comments',{text:'A native runtime thought',slide:1,visibility:'public'},guest.cookie);assert.equal(comment.status,201);
 const mail=await lastMail(async()=>assert.equal((await request('account/upgrade',details,guest.cookie)).status,202));
 const secret=mail.text.match(/#verify=([a-f0-9]{64})/)[1];
 assert.equal((await db.prepare('SELECT account_type FROM users WHERE id=?').bind(oldId).first()).account_type,'guest');
 const verified=await request('account/verify',{token:secret,password:details.password},guest.cookie);assert.equal(verified.status,200);
 assert.equal((await db.prepare('SELECT id FROM users WHERE uid=?').bind(verified.data.user.uid).first()).id,oldId);
 assert.equal((await db.prepare('SELECT user_id FROM comments WHERE id=?').bind(comment.data.id).first()).user_id,oldId);
 assert.equal((await request('account/verify',{token:secret,password:details.password},guest.cookie)).status,400);
 const resetMail=await lastMail(async()=>assert.equal((await request('account/forgot',{email:details.email})).status,202));
 const resetToken=resetMail.text.match(/#reset=([a-f0-9]{64})/)[1];
 const reset=await request('account/reset',{token:resetToken,password:'Changed native 2026',confirmPassword:'Changed native 2026'});assert.equal(reset.status,200);assert.equal(reset.data.user.uid,verified.data.user.uid);
 assert.equal((await request('me',null,verified.cookie)).data.user,null);
 assert.equal((await db.prepare("SELECT status FROM permanent_uid_ledger WHERE uid='00000001'").first()).status,'reserved');
 assert.equal((await db.prepare('PRAGMA foreign_key_check').all()).results.length,0);
 console.log('PASS: native workerd/D1; simulated EMAIL HTML+text; French upgrade/verification; immutable identity/comment; single-use token; reset/session revocation; Owner reserved. No real email sent.');
}finally{await mf?.dispose();await rm(directory,{recursive:true,force:true});}
