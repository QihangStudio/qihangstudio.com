import test from 'node:test';
import assert from 'node:assert/strict';
import {pbkdf2} from '@noble/hashes/pbkdf2.js';
import {sha256} from '@noble/hashes/sha2.js';
import {passwordHash, passwordVerify} from '../backend/passwords.mjs';

test('legacy and optimized PBKDF2 agree in both directions', async () => {
  const password = '湖🌊é\0' + 'x'.repeat(80);
  const legacy = salt => Buffer.from(pbkdf2(sha256, password, Buffer.from(salt, 'hex'),
    {c:600000, dkLen:32})).toString('hex');
  const oldSalt = 'ab'.repeat(16);
  assert.ok(await passwordVerify(password, ['pbkdf2-sha256', '600000', oldSalt, legacy(oldSalt)].join('$')));
  const [algorithm, count, salt, digest] = (await passwordHash(password)).split('$');
  assert.equal(algorithm, 'pbkdf2-sha256');
  assert.equal(count, '600000');
  assert.match(salt, /^[a-f0-9]{32}$/);
  assert.equal(digest, legacy(salt));
});
