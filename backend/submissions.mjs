import {activityStatement} from './identities.mjs';
export const COMMENT_POLICY=Object.freeze({minimum:12,shortWindow:120,shortCount:4,shortWait:90,longWindow:600,longCount:8,longWait:600,duplicateWindow:86400});
export const normalizeComment=text=>text.normalize('NFKC').replace(/\r\n?/g,'\n').trim().replace(/\s+/gu,' ').toLowerCase();
export async function submitComment({DB,q,one,all,user,presentation,text,slide,parent,target,status,visibility,now,hash,official=null}){
 const policy=COMMENT_POLICY,canonical=normalizeComment(text),fingerprint=await hash(canonical);
 // Also cover pre-migration comments. Their immutable bodies need no destructive backfill.
 const recent=await all('SELECT body,created FROM comments WHERE user_id=? AND presentation=? AND created>?',user.id,presentation,now-policy.duplicateWindow);
 if(recent.some(c=>normalizeComment(c.body)===canonical))throw Object.assign(new Error('duplicate'),{code:'duplicate',status:409});
 // Existing pre-upgrade posts also contribute to the initial cooldown.
 if(!await one('SELECT 1 FROM comment_submission_state WHERE user_id=?',user.id)){
  const history=await all('SELECT created FROM comments WHERE user_id=? AND created>?',user.id,now-policy.longWindow-policy.longWait);
  let until=0;for(const entry of history){const at=entry.created;const count=window=>history.filter(x=>x.created>at-window&&x.created<=at).length;until=Math.max(until,at+Math.max(policy.minimum,count(policy.shortWindow)>=policy.shortCount?policy.shortWait:0,count(policy.longWindow)>=policy.longCount?policy.longWait:0));}
  if(until>now)throw Object.assign(new Error('cooldown'),{code:'cooldown',status:429,retryAfter:until-now});
 }
 const id=crypto.randomUUID();
 try{await DB.batch([
 ...(official?[q('INSERT INTO official_actions VALUES(?,?,?,?,?,?)',crypto.randomUUID(),id,official.operatorId,official.email,'create',now)]:[]),
 q('INSERT INTO comment_submission_claims VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',id,user.id,presentation,fingerprint,now,policy.minimum,policy.shortWindow,policy.shortCount,policy.shortWait,policy.longWindow,policy.longCount,policy.longWait,policy.duplicateWindow),
 q('INSERT INTO comments VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',id,presentation,slide,user.id,parent,target,text,visibility,status,fingerprint,now,now),
 activityStatement(q,user,now)
 ]);}catch(e){if(String(e).includes('identity_expired'))throw Object.assign(e,{code:'unauthorized',status:401});if(String(e).includes('comment_duplicate'))throw Object.assign(e,{code:'duplicate',status:409});if(String(e).includes('comment_cooldown')){const state=await one('SELECT blocked_until FROM comment_submission_state WHERE user_id=?',user.id);throw Object.assign(e,{code:'cooldown',status:429,retryAfter:Math.max(1,state.blocked_until-now)});}throw e;}
 return {id,status,visibility};
}
