import {pbkdf2Async} from '@noble/hashes/pbkdf2.js';
import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js';
// Reviewed pure JS implementation avoids Workers WebCrypto's PBKDF2 iteration ceiling.
export const PASSWORD_ITERATIONS=600000;
export function validPassword(value){return typeof value==='string'&&[...value].length>=6&&new TextEncoder().encode(value).length<=4096&&!new Set(['123456','12345678','123456789','password','password123','qwerty','abcdef','111111','000000','iloveyou','letmein','admin123']).has(value.toLowerCase());}
export async function passwordHash(password){const salt=crypto.getRandomValues(new Uint8Array(16));const result=await pbkdf2Async(sha256,password,salt,{c:PASSWORD_ITERATIONS,dkLen:32,asyncTick:10});return `pbkdf2-sha256$${PASSWORD_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(result)}`;}
export async function passwordVerify(password,stored){try{const [algorithm,count,salt,digest]=stored.split('$');if(algorithm!=='pbkdf2-sha256'||Number(count)!==PASSWORD_ITERATIONS||salt.length!==32||digest.length!==64)return false;const result=await pbkdf2Async(sha256,password,hexToBytes(salt),{c:Number(count),dkLen:32,asyncTick:10});const key=await crypto.subtle.importKey('raw',crypto.getRandomValues(new Uint8Array(32)),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);const signature=await crypto.subtle.sign('HMAC',key,hexToBytes(digest));return crypto.subtle.verify('HMAC',key,signature,result);}catch{return false;}}
