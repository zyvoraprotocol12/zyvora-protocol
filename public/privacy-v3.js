// No network access or storage is used by these helpers.
import {validBase58,encrypt,decrypt,createProof,verifyProof,hashText} from './crypto.js?v=3';
import {summarizeActivity,pqSelfTest} from './security-v2.js?v=1';
export function offlineWallet(text) {
 if(typeof text!=='string'||text.length>500000)throw Error('Snapshot exceeds 500 KB.');
 let p;try{p=JSON.parse(text)}catch{throw Error('Enter a valid JSON wallet snapshot.')}
 if(p?.format!=='zyvora-wallet-snapshot-v1'||p.network!=='mainnet'||!validBase58(p.address,32))throw Error('Invalid snapshot address, format or network.');
 if(!Number.isSafeInteger(p.data?.lamports)||p.data.lamports<0||!Array.isArray(p.data.signatures)||p.data.signatures.length>1000)throw Error('Invalid balance or activity list.');
 const seen=new Set();
 const signatures=p.data.signatures.map(s=>{
  if(!s||!validBase58(s.signature,64)||seen.has(s.signature)||!Number.isSafeInteger(s.slot)||s.slot<0||!Object.hasOwn(s,'err')||!(s.err===null||typeof s.err==='string'||typeof s.err==='object')||![null,'processed','confirmed','finalized'].includes(s.confirmationStatus??null)||!(s.blockTime==null||Number.isSafeInteger(s.blockTime)))throw Error('Invalid or duplicate transaction entry.');
  seen.add(s.signature);return {signature:s.signature,slot:s.slot,err:s.err,confirmationStatus:s.confirmationStatus??null,blockTime:s.blockTime??null};
 });
 return {network:p.network,address:p.address,lamports:p.data.lamports,summary:summarizeActivity(signatures),signatures};
}
export function walletSnapshot(network,address,data) {
 const text=JSON.stringify({format:'zyvora-wallet-snapshot-v1',network,address,data},null,2);
 offlineWallet(text);return text;
}
export async function mldsaSelfTest(subtle=globalThis.crypto?.subtle) {
 if(!subtle)throw Error('WebCrypto unavailable.');
 let keys;try{keys=await subtle.generateKey({name:'ML-DSA-65'},false,['sign','verify'])}catch{throw Error('Native ML-DSA-65 is unsupported by this browser. No test ran.')}
 const message=new TextEncoder().encode('ZYVORA public test vector v3'),changed=message.slice();changed[0]^=1;
 const sig=await subtle.sign('ML-DSA-65',keys.privateKey,message);
 const good=await subtle.verify('ML-DSA-65',keys.publicKey,sig,message),bad=await subtle.verify('ML-DSA-65',keys.publicKey,sig,changed);
 if(!good||bad||sig.byteLength!==3309)throw Error('ML-DSA signature test failed.');
 return {algorithm:'ML-DSA-65',signatureBytes:sig.byteLength,validSignature:true,modifiedMessageRejected:true};
}
export async function cryptoEvidence() {
 const report={scope:'Local synthetic-data tests, not an independent audit',results:[]};
 async function run(name,test){try{const details=await test();report.results.push({name,status:'PASS',details})}catch(e){report.results.push({name,status:'NOT PASSED',reason:e.message})}}
 await run('AES-256-GCM authenticated encryption',async()=>{const pwd='public-example-test-only';const v=await encrypt('synthetic sample',pwd,'note');if(await decrypt(v,pwd,'note')!=='synthetic sample')throw Error('Roundtrip failed');let rejected=false;try{await decrypt(v,'wrong test passphrase','note')}catch{rejected=true}if(!rejected)throw Error('Wrong passphrase accepted');return {roundtrip:true,wrongPassphraseRejected:true}});
 await run('Schnorr research transcript',async()=>{const context='public-test-context';const p=await createProof(context);if(!await verifyProof(p,context))throw Error('Proof failed');const tampered=JSON.parse(p);tampered.response='0';if(await verifyProof(JSON.stringify(tampered),context))throw Error('Tampered proof accepted');return {equationVerified:true,tamperedProofRejected:true}});
 await run('SHA-512 known answer',async()=>{const d=await hashText('abc');if(d!=='ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f')throw Error('Digest mismatch');return {knownVectorMatched:true}});
 await run('ML-KEM-768 native primitive',pqSelfTest);
 await run('ML-DSA-65 native primitive',mldsaSelfTest);
 return report;
}
