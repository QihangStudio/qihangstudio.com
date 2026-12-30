import {Pbkdf2HmacSha256} from '#pbkdf2';
import {bytesToHex, hexToBytes} from '@noble/hashes/utils.js';

export const PASSWORD_ITERATIONS=600000;
export function validPassword(value){return typeof value==='string'&&[...value].length>=6&&new TextEncoder().encode(value).length<=4096&&!new Set(['123456','12345678','123456789','password','password123','qwerty','abcdef','111111','000000','iloveyou','letmein','admin123']).has(value.toLowerCase());}

// Hosted Workers cap Web Crypto PBKDF2 at 100k. Use a single standard
// 600k derivation so existing digests remain valid on every runtime.
function derive(password, salt) {
  const input = new TextEncoder().encode(password);
  try {
    return Pbkdf2HmacSha256(input, salt, PASSWORD_ITERATIONS, 32);
  } finally {
    input.fill(0);
  }
}

export async function passwordHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = derive(password, salt);
  return `pbkdf2-sha256$${PASSWORD_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(key)}`;
}

export async function passwordVerify(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const [algorithm, count, salt, digest, extra] = stored.split('$');
  if (algorithm !== 'pbkdf2-sha256' || Number(count) !== PASSWORD_ITERATIONS ||
      extra !== undefined || !/^[a-f0-9]{32}$/i.test(salt) || !/^[a-f0-9]{64}$/i.test(digest)) return false;
  const key = derive(password, hexToBytes(salt));
  // Use the same Web Crypto verification as the original implementation.
  const mac = await crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)),
    {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
  const signature = await crypto.subtle.sign('HMAC', mac, hexToBytes(digest));
  return crypto.subtle.verify('HMAC', mac, signature, key);
}
