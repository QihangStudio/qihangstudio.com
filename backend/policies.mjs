import zh from './policies/terms/1.0/zh-CN.json' with {type:'json'};
import en from './policies/terms/1.0/en.json' with {type:'json'};
import ja from './policies/terms/1.0/ja.json' with {type:'json'};
import fr from './policies/terms/1.0/fr.json' with {type:'json'};

// Append future document sets here. A published row must match its exact snapshot.
const editions = [{ 'zh-CN':zh, en, ja, fr }];
let registry;
async function edition(row,hash) {
 registry ??= Promise.all(editions.map(async docs=>[await hash(JSON.stringify(Object.values(docs))),docs]));
 const docs = new Map(await registry).get(row.content_hash);
 if(!docs) throw Object.assign(new Error('policy snapshot mismatch'),{code:'unavailable',status:503});
 return docs;
}
const localeOf = lang => lang.startsWith('zh') ? 'zh-CN' : lang;
const reject = code => {throw Object.assign(new Error(code),{code,status:409});};

export function policies({one,q,hash,user,lang,local,body,now}){
 let active;
 const current=()=>active ??= one('SELECT * FROM current_terms');
 async function pending(actor=user){
  if(!actor || !await current())return false;
  // A minor edition carries prior consent forward, but never skips an intervening major edition.
  return !await one(`SELECT 1 FROM user_policy_acceptances a
   JOIN policy_versions v ON a.policy_version_id=v.id
   WHERE a.user_id=? AND v.policy_type='terms' AND v.effective_at>=COALESCE((
    SELECT MAX(effective_at) FROM policy_versions WHERE policy_type='terms'
    AND status<>'draft' AND requires_reacceptance=1 AND effective_at<=(SELECT effective_at FROM current_terms)
   ),0)`,actor.id);
 }
 async function read(full){
  const effective=await current();
  const row=effective || await one(`SELECT * FROM policy_versions WHERE policy_type='terms'
   AND (status='published' AND published_at<=unixepoch() OR (status='draft' AND ?=1))
   ORDER BY status DESC,created_at DESC LIMIT 1`,Number(local));
  if(!row)return {policy:null};
  const docs=await edition(row,hash);
  const locale=localeOf(lang);
  return {policy:{
   id:row.id,version:row.version,hash:row.content_hash,locale,
   status:effective?'effective':row.status,
   published:row.published_at,effective:row.effective_at,
   manuscriptDate:row.id==='terms:1.0'?'2027-01-01':null,
   pending:await pending(),
   ...(full?{document:docs[locale]}:{})
  }};
 }
 async function confirmation(previous){
  const row=await current();
  if(!row)return null;
  await edition(row,hash);
  if(previous?.id===row.id && previous.hash===row.content_hash)return previous;
  const input=body.terms;
  if(!input && previous!==undefined)reject('termsChanged');
  if(input?.agree!==true)reject('termsRequired');
  if(input.id!==row.id || input.hash!==row.content_hash)reject('termsChanged');
  return {id:row.id,hash:row.content_hash,locale:localeOf(lang),at:now};
 }
 function record(id,proof,guard='1',args=[]){
  return q(`INSERT INTO user_policy_acceptances(user_id,policy_version_id,accepted_at,locale)
    SELECT ?,?,?,? WHERE ${guard} ON CONFLICT(user_id,policy_version_id) DO NOTHING`,
    id,proof.id,proof.at,proof.locale,...args);
 }
 return {read,pending,confirmation,record};
}
