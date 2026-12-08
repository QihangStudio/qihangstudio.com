const err=(code,status=403)=>{throw Object.assign(new Error(code),{code,status});};
export async function accessEmail(req,env){
 if(!env.ACCESS_ISSUER||!env.ACCESS_AUD||!env.ADMIN_EMAILS)err('forbidden',403);
 const issuer=env.ACCESS_ISSUER.replace(/\/$/,'');if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer))err('forbidden',403);
 const jwt=req.headers.get('Cf-Access-Jwt-Assertion')||'';const parts=jwt.split('.');if(jwt.length>8192||parts.length!==3)err('forbidden',403);
 try{
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const header=JSON.parse(new TextDecoder().decode(decode(parts[0]))),claims=JSON.parse(new TextDecoder().decode(decode(parts[1])));
 if(header.alg!=='RS256'||claims.iss!==issuer||(!Number.isFinite(claims.exp)||claims.exp<Date.now()/1000)||(claims.nbf&&claims.nbf>Date.now()/1000)||!(Array.isArray(claims.aud)?claims.aud:[claims.aud]).includes(env.ACCESS_AUD)||typeof claims.email!=='string'||!env.ADMIN_EMAILS.split(',').map(x=>x.trim().toLowerCase()).includes(claims.email.toLowerCase()))err('forbidden',403);
 const keys=await (await fetch(issuer+'/cdn-cgi/access/certs')).json();const jwk=keys.keys.find(k=>k.kid===header.kid);if(!jwk)err('forbidden',403);
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))err('forbidden',403);return claims.email.toLowerCase();
 }catch{err('forbidden',403);}
}

const permissions={user:[],moderator:['reviewPublic'],admin:['reviewPublic','reviewPrivate','manageRules'],owner:['reviewPublic','reviewPrivate','manageRules','manageIdentities','official']};
export function requirePermission(operator,permission){if(!permissions[operator?.role]?.includes(permission))err('forbidden');return operator;}
export async function accessOperator(req,env,{bootstrap=false}={}){
 const email=await accessEmail(req,env);if(!env.DB)err('forbidden');
 const operator=await env.DB.prepare("SELECT u.* FROM users u JOIN account_credentials c ON c.user_id=u.id WHERE c.email=? AND u.account_type='permanent' AND u.disabled=0").bind(email).first();
 if(!operator||(!bootstrap&&!['moderator','admin','owner'].includes(operator.role)))err('forbidden');
 return {...operator,accessEmail:email};
}
