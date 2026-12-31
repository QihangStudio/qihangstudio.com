import test from 'node:test';
import assert from 'node:assert/strict';
import {env,request,register} from './helpers.mjs';
import {WORK_SHARE_URL,SHARE_CHANNELS,SHARE_DEDUP_SECONDS} from '../frontend/assets/interactive/share-model.js';
import {shareCopy} from '../frontend/assets/interactive/share-copy.js';
test('whole-work share URL and five-language copy are complete',()=>{
 const url=new URL(WORK_SHARE_URL);assert.equal(url.origin,'https://qihangstudio.com');assert.equal(url.pathname,'/notes/lake-of-art-loch-of-memory/');assert.equal(url.search,'');assert.equal(url.hash,'');
 for(const words of Object.values(shareCopy))for(const key of Object.keys(shareCopy.en))assert.equal(typeof words[key],'string');
});
test('shares require identity, CSRF and allowed channel; repeated/concurrent channels deduplicate without revealing actors',async t=>{
 let clock=Date.now();t.mock.method(Date,'now',()=>clock);const e=env(),a=await register(e),b=await register(e);
 assert.equal((await request(e,'/api/presentation/share',{channel:'copy'})).response.status,401);
 assert.equal((await request(e,'/api/presentation/share',{channel:'unknown'},a.cookie)).response.status,400);
 const bad=await (await import('../backend/worker.mjs')).default.fetch(new Request('http://localhost/api/presentation/share',{method:'POST',headers:{Origin:'https://elsewhere.test','Content-Type':'application/json',Cookie:a.cookie},body:JSON.stringify({channel:'copy'})}),e);assert.equal(bad.status,403);
 assert.equal((await request(e,'/api/presentation',null,a.cookie)).data.shares,0);
 const results=await Promise.all(SHARE_CHANNELS.map(channel=>request(e,'/api/presentation/share',{channel},a.cookie)));for(const r of results){assert.equal(r.response.status,200);assert.equal(r.data.shares,1);assert.deepEqual(Object.keys(r.data),['shares']);}
 assert.equal((await request(e,'/api/presentation/share',{channel:'wechat'},b.cookie)).data.shares,2);
 const claim=e.db.prepare('SELECT * FROM presentation_share_claims LIMIT 1').get();assert.equal(claim.actor_hash.length,64);assert(!JSON.stringify(claim).includes(a.data.user.uid));
 clock+=SHARE_DEDUP_SECONDS*1000;
 assert.equal((await request(e,'/api/presentation/share',{channel:'copy'},a.cookie)).data.shares,3);
 assert.equal((await request(e,'/api/presentation',null,b.cookie)).data.shares,3);
 // Expiring dedup claims does not remove the aggregate history.
 e.db.prepare('DELETE FROM presentation_share_claims').run();assert.equal((await request(e,'/api/presentation',null,b.cookie)).data.shares,3);
 assert.equal(e.db.prepare('SELECT COUNT(*) n FROM presentation_likes').get().n,0);
});
test('public Gallery sharing isolates each artwork, deduplicates channels, preserves likes and keeps LALM gated',async()=>{
 const e=env();const send=(id,channel='copy')=>request(e,'/api/gallery/artworks/'+id+'/share',{channel});
 assert.equal((await send('canton')).data.shares,1);assert.equal((await send('canton','wechat')).data.shares,1);assert.equal((await send('junction')).data.shares,1);
 assert.equal((await send('unknown')).response.status,404);assert.equal((await send('canton','unknown')).response.status,400);
 const works=(await request(e,'/api/gallery/likes')).data.artworks;assert.equal(works.find(w=>w.id==='canton').shares,1);assert.equal(works.find(w=>w.id==='nanjing').shares,0);assert(works.every(w=>w.likes===0));
 assert.equal((await request(e,'/api/presentation/share',{channel:'copy'})).response.status,401);
 const a=await register(e);assert.equal((await request(e,'/api/presentation',null,a.cookie)).data.shares,0);
 assert.equal((await request(e,'/api/gallery/artworks/canton/share',{channel:'copy'},a.cookie)).data.shares,2);
 assert.equal(e.db.prepare('SELECT COUNT(*) n FROM comments').get().n,0);
});
