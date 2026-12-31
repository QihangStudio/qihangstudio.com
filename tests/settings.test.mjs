import test from 'node:test';
import assert from 'node:assert/strict';
import {env,register,request} from './helpers.mjs';
import {AVATARS} from '../backend/worker.mjs';

test('birthday is private, optional, and saved atomically with the signed-in profile',async()=>{
 const e=env(), a=await register(e,'Reader'), b=await register(e,'Another');
 const get=c=>request(e,'/api/profile',null,c);
 const save=(data,c=a.cookie)=>request(e,'/api/profile',{nickname:'New name',avatar:AVATARS[1],...data},c,'PUT');
 assert.equal((await get('')).response.status,401);
 assert.equal((await save({},'')).response.status,401);
 assert.equal((await save({expectedUid:b.data.user.uid})).response.status,401);
 assert.equal((await save({birthday:'2000-02-29'})).response.status,200);
 for(const birthday of ['2023-02-29','2020-02-31','9999-01-01',123]){
  assert.equal((await save({nickname:'Wrong',birthday})).response.status,400);
 }
 assert.equal((await get(b.cookie)).data.birthday,null);
 const me=(await request(e,'/api/me',null,a.cookie)).data.user;
 assert.equal(me.nickname,'New name');
 assert.equal(me.avatar,AVATARS[1]);
 assert.ok(!('birthday' in me));

 await save({});
 assert.equal((await get(a.cookie)).data.birthday,'2000-02-29');
 await save({birthday:null});
 assert.equal((await get(a.cookie)).data.birthday,null);
 assert.equal((await save({birthday:'1990-01-01'})).response.status,200);
 e.db.exec("UPDATE users SET expires=1 WHERE account_type='guest'");
 await get(a.cookie);
 assert.equal(e.db.prepare('SELECT count(*) n FROM private_birthdays').get().n,0);
});

test('a verified account retains its private birthday, avatar and name across sessions',async()=>{
 const e=env(), email='settings@example.test', password='Settings Test 2026';
 let token;
 e.SITE_ORIGIN='http://localhost';
 e.MAILER=async mail=>{token=mail.text.match(/#verify=([a-f0-9]{64})/)[1];};
 const profile={nickname:'Studio Reader',avatar:AVATARS[2]};
 const signup=await request(e,'/api/account/signup',{...profile,email,password,confirmPassword:password});
 assert.equal(signup.response.status,202);
 const verified=await request(e,'/api/account/verify',{token,password});
 const values={expectedUid:verified.data.user.uid,nickname:'New Reader',avatar:AVATARS[3],birthday:'2001-10-09'};
 const updated=await request(e,'/api/profile',values,verified.cookie,'PUT');
 assert.equal(updated.response.status,200);
 await request(e,'/api/logout',{},verified.cookie);
 assert.equal((await request(e,'/api/profile',null,verified.cookie)).response.status,401);
 const login=await request(e,'/api/account/login',{email,password});
 assert.equal(login.data.user.nickname,values.nickname);
 assert.equal(login.data.user.avatar,values.avatar);
 assert.equal(login.data.user.uid,values.expectedUid);
 assert.ok(!('birthday' in login.data.user));
 const result=await request(e,'/api/profile',null,login.cookie);
 assert.equal(result.data.birthday,values.birthday);
 assert.equal(result.response.headers.get('Cache-Control'),'no-store');
});
