// Persistent Schnorr identity (MODP-2048). The secret never leaves the browser unencrypted.
// Transcripts are compatible with verifyProof() in crypto.js.
import {hashText,encrypt,decrypt,challenge,verifyProof,PROOF} from './crypto.js?v=3';
const P=BigInt('0xFFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DDEF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7EDEE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3DC2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F83655D23DCA3AD961C62F356208552BB9ED529077096966D670C354E4ABC9804F1746C08CA18217C32905E462E36CE3BE39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9DE2BCBF6955817183995497CEA956AE515D2261898FA051015728E5A8AACAA68FFFFFFFFFFFFFFFF'),Q=(P-1n)/2n,G=2n;
function pow(a,b,m){let r=1n;while(b){if(b&1n)r=r*a%m;a=a*a%m;b>>=1n}return r}
const hex=n=>n.toString(16);
// Uniform in 1..Q-1 by rejection sampling: values outside the range are drawn again, never reduced mod Q.
function rnd(){let n;do{n=BigInt('0x'+Array.from(crypto.getRandomValues(new Uint8Array(256)),b=>b.toString(16).padStart(2,'0')).join(''))}while(n===0n||n>=Q);return n}
export function newIdentity(){const x=rnd();return {secret:hex(x),publicKey:hex(pow(G,x,P))}}
export async function fingerprint(publicKey){return (await hashText(publicKey,'SHA-256')).slice(0,32).match(/.{4}/g).join(' ')}
/** A challenge carries its own expiry. The proof hashes the whole challenge, so nobody can extend it. */
export const CHALLENGE_SECONDS=900;
export const newChallenge=(random,now=Date.now()/1000)=>'zyvora-'+(Math.floor(now)+CHALLENGE_SECONDS)+'-'+random;
/** Returns the expiry time, or null for text that is not a ZYVORA challenge. Throws once it is out of date. */
export function challengeExpiry(context,now=Date.now()/1000){
 const m=/^zyvora-(\d{10})-[a-f0-9]{32}$/.exec(context);if(!m)return null;const end=Number(m[1]);
 if(end<=now)throw Error('This challenge has expired. Create a new one.');
 if(end>now+CHALLENGE_SECONDS+120)throw Error('This challenge has a wrong expiry time. Check the clock on both devices and create a new one.');
 return end;
}
/** Tracks the challenges this device created, so each can be accepted once. `list` maps challenge to {end, used}. */
export function useChallenge(list,context,now=Date.now()/1000){
 const end=challengeExpiry(context,now),own=Object.hasOwn(list,context)?list[context]:null;
 if(end===null||!own)return 'unknown';
 if(own.used)throw Error('This challenge was already used. The proof may be a copy, so ask for a new one.');
 own.used=true;return 'fresh';
}
export const openChallenges=(list,now=Date.now()/1000)=>Object.fromEntries(Object.entries(list??{}).filter(([,v])=>v?.end>now).slice(-200));
export async function prove(identity,context){
 if(!context.trim()||context.length>512)throw Error('Enter the challenge sent by the verifier (1–512 characters).');
 challengeExpiry(context);
 const x=BigInt('0x'+identity.secret),y=pow(G,x,P);if(hex(y)!==identity.publicKey)throw Error('Identity is damaged: key mismatch.');
 const r=rnd(),t=pow(G,r,P);
 const c=await challenge(y,t,context);
 const proof=JSON.stringify({...PROOF,context,publicKey:hex(y),commitment:hex(t),response:hex((r+c*x)%Q)},null,2);
 if(!await verifyProof(proof,context))throw Error('The proof failed its own check. Please try again.');
 return proof;
}
export const lockIdentity=(identity,pass)=>encrypt(JSON.stringify(identity),pass,'zk-identity');
export async function unlockIdentity(blob,pass){const i=JSON.parse(await decrypt(blob,pass,'zk-identity'));if(!/^[a-f0-9]{1,512}$/.test(i?.secret||'')||!/^[a-f0-9]{1,512}$/.test(i?.publicKey||''))throw Error('Invalid identity file.');return i}
