import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../backend/worker.mjs';
import {env,request,register} from './helpers.mjs';
const like=(e,user,id,liked)=>request(e,'/api/gallery/artworks/'+id+'/like',{liked},user.cookie,'PUT');
test('gallery counts are public; artwork likes persist per identity, are idempotent and independent from LALM',async()=>{
 const e=env(),initial=await request(e,'/api/gallery/likes');assert.equal(initial.response.status,200);assert.equal(initial.data.artworks.length,6);assert(initial.data.artworks.every(work=>work.likes===0&&!work.liked));
 assert.equal((await request(e,'/api/gallery/artworks/canton/like',{liked:true},'','PUT')).response.status,401);
 const a=await register(e),b=await register(e);for(let i=0;i<3;i++)assert.equal((await like(e,a,'canton',true)).response.status,200);
 await like(e,b,'canton',true);await like(e,a,'junction',true);
 const feed=(await request(e,'/api/gallery/likes',null,a.cookie)).data.artworks;assert.equal(feed.find(work=>work.id==='canton').likes,2);assert.equal(feed.find(work=>work.id==='junction').likes,1);assert(feed.find(work=>work.id==='canton').liked);assert.equal((await request(e,'/api/presentation',null,a.cookie)).data.likes,0);
 const profile=(await request(e,'/api/account/profile',null,a.cookie)).data;assert.equal(profile.presentationLikes.length,0);assert.deepEqual(new Set(profile.galleryLikes.map(work=>work.title)),new Set(['Canton','Junction']));
 await like(e,a,'canton',false);await like(e,a,'canton',false);const after=(await request(e,'/api/gallery/likes',null,a.cookie)).data.artworks.find(work=>work.id==='canton');assert.equal(after.likes,1);assert.equal(after.liked,false);assert.equal((await request(e,'/api/gallery/likes',null,b.cookie)).data.artworks.find(work=>work.id==='canton').liked,true);
 await request(e,'/api/logout',{},b.cookie);const anonymous=(await request(e,'/api/gallery/likes',null,b.cookie)).data.artworks.find(work=>work.id==='canton');assert.equal(anonymous.likes,1);assert.equal(anonymous.liked,false);
});
test('gallery writes reject unknown work IDs, invalid values and cross-site requests',async()=>{
 const e=env(),a=await register(e);assert.equal((await like(e,a,'unknown',true)).response.status,404);assert.equal((await like(e,a,'canton','true')).response.status,400);
 const response=await worker.fetch(new Request('http://localhost/api/gallery/artworks/canton/like',{method:'PUT',headers:{Origin:'https://other.example','Content-Type':'application/json',Cookie:a.cookie},body:JSON.stringify({liked:true})}),e);assert.equal(response.status,403);assert.equal(e.db.prepare('SELECT COUNT(*) AS n FROM presentation_likes').get().n,0);
});
