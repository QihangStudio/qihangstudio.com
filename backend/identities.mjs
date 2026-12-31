export const GUEST_LIFETIME=72*3600;
export const ACTIVITY_WRITE_INTERVAL=300;
const failure=(code,status=400)=>Object.assign(new Error(code),{code,status});
export function randomUid(digits,minimum=0){const range=10**digits-minimum,limit=Math.floor(2**32/range)*range;let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=limit);return String(minimum+n%range).padStart(digits,'0');}
// Evaluate inside the D1 write statement so concurrent verifications serialize.
export const permanentUidSql = "(SELECT printf('%08d',candidate) FROM permanent_uid_cursor WHERE candidate<=99999999)";
export async function createGuest({one,q,now,data,commit}){
 for(let attempt=0;attempt<32;attempt++){
  const start=randomUid(4);const slot=await one('SELECT uid FROM guest_uid_slots WHERE user_id IS NULL AND uid>=? ORDER BY uid LIMIT 1',start)||await one('SELECT uid FROM guest_uid_slots WHERE user_id IS NULL ORDER BY uid LIMIT 1');
  if(!slot)throw failure('poolExhausted',503);
  const user={id:crypto.randomUUID(),uid:slot.uid,...data,account_type:'guest',last_activity:now,expires:now+GUEST_LIFETIME};
  try{const stmt=q("INSERT INTO users(id,uid,nickname,avatar,created,updated,account_type,last_activity,expires) VALUES(?,?,?,?,?,?,'guest',?,?)",user.id,user.uid,user.nickname,user.avatar,now,now,now,user.expires);if(commit)await commit(stmt,user.id);else await stmt.run();return user;}catch(e){if(!/UNIQUE|guest_uid_conflict|immutable_user_id/.test(String(e)))throw e;}
 }
 throw failure('poolExhausted',503);
}
export function activityStatement(q,user,now,changedOnly=false){return q("UPDATE users SET last_activity=?,expires=? WHERE id=? AND account_type='guest' AND disabled=0 AND expires>? AND last_activity<=?"+(changedOnly?' AND changes()>0':''),now,now+GUEST_LIFETIME,user.id,now,now-ACTIVITY_WRITE_INTERVAL);}
export async function touchGuest(q,user,now){if(user?.account_type!=='guest')return;await activityStatement(q,user,now).run();}
export async function expireGuests(DB,now,{id=null,limit=200}={}){
 const q=(sql,...values)=>DB.prepare(sql).bind(...values);
 // The trigger atomically revokes authentication, frees the UID and applies retention.
 return q(`UPDATE users SET uid=NULL,nickname='',avatar='',disabled=1,account_type='deleted_guest',last_activity=NULL,expires=NULL,updated=? WHERE id IN(SELECT id FROM users WHERE account_type='guest' AND expires<=? ${id?'AND id=?':''} ORDER BY expires LIMIT ?)`,now,now,...(id?[id]:[]),limit).run();
}
