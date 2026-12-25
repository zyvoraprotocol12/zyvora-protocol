// Local, deterministic helpers. No network or grant of permissions.
export function summarizeActivity(signatures) {
 const s = Array.isArray(signatures) ? signatures : [];
 return {total:s.length, failed:s.filter(x=>x.err!=null).length, finalized:s.filter(x=>x.confirmationStatus==='finalized').length, slots:new Set(s.map(x=>x.slot).filter(Number.isInteger)).size, dated:s.filter(x=>Number.isFinite(x.blockTime)).length};
}
export function paymentRequest(address, amount, reference, network, validBase58) {
 if(!validBase58(address,32)) throw Error('Invalid recipient address.');
 if(!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,9})?$/.test(amount)) throw Error('Enter a decimal SOL amount (up to nine decimal places).');
 const [whole,fraction='']=amount.split('.');
 const lamports=BigInt(whole)*1000000000n+BigInt(fraction.padEnd(9,'0'));
 if(lamports<=0n) throw Error('Requested amount must be positive.');
 if(!['mainnet','devnet'].includes(network)) throw Error('Invalid Solana network.');
 if(typeof reference!=='string'||reference.length>200) throw Error('Payment reference must be at most 200 characters.');
 return {version:2,network,asset:'SOL',recipient:address,amount,lamports:lamports.toString(),reference,type:'request-only'};
}
export function validateRequest(text, validBase58) {
 let p;try{p=JSON.parse(text)}catch{throw Error('Invalid payment request JSON.')}
 if(p?.type!=='request-only'||p.asset!=='SOL')throw Error('Unsupported payment request.');
 if(p.version===2){const clean=paymentRequest(p.recipient,p.amount,p.reference,p.network,validBase58);if(clean.lamports!==p.lamports)throw Error('Inconsistent payment amount.');return clean;}
 if(p.network==='Solana')return {...paymentRequest(p.recipient,p.amount,p.reference||'','mainnet',validBase58),network:'unspecified (legacy request)'};
 throw Error('Unsupported payment request version.');
}
export function policyReview(p) {
 const findings=[];
 const capabilities=[['shell','Shell execution'],['files','File access'],['networkAccess','Network access'],['secrets','Secret access'],['paymentsAccess','Irreversible actions']];
 for(const [k,name] of capabilities)if(p[k]===true)findings.push([name,'Constrain capability to narrowly scoped approved tasks.']);
 if(!p.approval)findings.push(['Human approval missing','Require explicit approval for high-impact actions.']);
 if(!p.sandbox)findings.push(['Sandbox control missing','Use deny-by-default and least privilege.']);
 if(!p.logging)findings.push(['Audit controls missing','Record actions and redact secrets.']);
 const highImpact=['shell','secrets','paymentsAccess'].some(k=>p[k]===true);
 return {findings,decision:highImpact&&(!p.approval||!p.sandbox)?'BLOCK IN PROPOSED POLICY':findings.length?'REVIEW REQUIRED':'NO CHECKLIST FLAGS'};
}
export async function pqSelfTest(subtle=globalThis.crypto?.subtle) {
 if(!subtle||typeof subtle.encapsulateBits!=='function'||typeof subtle.decapsulateBits!=='function')throw Error('This browser does not expose native ML-KEM operations. No cryptographic test ran.');
 const algorithm={name:'ML-KEM-768'};
 const keys=await subtle.generateKey(algorithm,false,['encapsulateBits','decapsulateBits']);
 const {sharedKey,ciphertext}=await subtle.encapsulateBits(algorithm,keys.publicKey);
 const recovered=await subtle.decapsulateBits(algorithm,keys.privateKey,ciphertext);
 const a=new Uint8Array(sharedKey),b=new Uint8Array(recovered);
 if(a.length!==32||b.length!==32||!a.every((v,i)=>v===b[i]))throw Error('ML-KEM shared secret mismatch.');
 a.fill(0);b.fill(0);
 return {algorithm:'ML-KEM-768',ciphertextBytes:ciphertext.byteLength,sharedSecretBytes:32,match:true};
}
