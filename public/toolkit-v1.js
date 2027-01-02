// Pure analysis helpers used by the dashboard modules. No network access.
export const ZYV_MINT='B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond';
export const TOKENS={[ZYV_MINT]:'ZYV','EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v':'USDC','Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB':'USDT','So11111111111111111111111111111111111111112':'Wrapped SOL'};
export const PROGRAMS={'11111111111111111111111111111111':'System Program','TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA':'SPL Token','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb':'Token-2022','ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL':'Associated Token Account','ComputeBudget111111111111111111111111111111':'Compute Budget','MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr':'Memo','LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj':'Raydium LaunchLab','675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8':'Raydium AMM v4','JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4':'Jupiter v6'};
export const short=a=>a&&a.length>12?a.slice(0,4)+'…'+a.slice(-4):String(a??'');
const abc='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function base58(bytes){let n=0n;for(const b of bytes)n=n*256n+BigInt(b);let s='';while(n){s=abc[Number(n%58n)]+s;n/=58n}for(const b of bytes){if(b)break;s='1'+s}return s}
export function units(raw,decimals){let n=BigInt(raw);const neg=n<0n;if(neg)n=-n;const s=n.toString().padStart(decimals+1,'0'),w=s.slice(0,s.length-decimals)||'0',f=decimals?s.slice(-decimals).replace(/0+$/,''):'';return (neg?'-':'')+w.replace(/\B(?=(\d{3})+$)/g,',')+(f?'.'+f:'')}
export const sol=l=>units(l,9)+' SOL';
export function pick(text,re){const m=String(text).trim().match(re);return m?m[m.length-1]:String(text).trim()}
export const cleanAddress=t=>pick(t,/(?:^|\/|:)([1-9A-HJ-NP-Za-km-z]{32,44})(?=$|[/?#])/);
export const cleanSignature=t=>pick(t,/(?:^|\/)([1-9A-HJ-NP-Za-km-z]{80,90})(?=$|[/?#])/);

export function walletReport(d,now=Date.now()/1000){
 const factors=[],s=d.signatures||[],times=s.map(x=>x.blockTime).filter(Number.isFinite);
 const add=(points,title,text)=>{if(points>0)factors.push({points,title,text})};
 add(Math.min(25,Math.ceil(s.length/2)),'Visible history',s.length+(s.length>=50?'+':'')+' recent transactions can be read by anyone.');
 const held=(d.tokens||[]).filter(t=>t.amount!=='0');
 add(Math.min(20,held.length*2),'Visible holdings',held.length+' token balance(s) are linked to this one address.');
 const lam=Number(d.lamports||0)/1e9;add(lam>10?10:lam>1?5:0,'Visible balance','The SOL balance can attract targeted scams.');
 let window=null;
 if(times.length>=10){const h=Array(24).fill(0);for(const t of times)h[new Date(t*1000).getUTCHours()]++;let best=0,at=0;for(let i=0;i<24;i++){let c=0;for(let j=0;j<8;j++)c+=h[(i+j)%24];if(c>best){best=c;at=i}}const share=best/times.length;window={start:at,end:(at+8)%24,share};add(share>=.8?20:share>=.6?10:0,'Time-of-day pattern',Math.round(share*100)+'% of dated activity falls between '+at+':00 and '+((at+8)%24)+':00 UTC, which can hint at a time zone.')}
 if(times.length&&now-Math.max(...times)<86400)add(10,'Active today','Recent activity makes real-time tracking easier.');
 if(times.length>=20){const days=(Math.max(...times)-Math.min(...times))/86400;add(days<7?15:0,'High frequency',times.length+' transactions within '+Math.max(1,Math.ceil(days))+' day(s) form a strong behavioural trail.')}
 const score=Math.min(100,factors.reduce((a,f)=>a+f.points,0));
 const advice=[];
 if(held.length>3||lam>1)advice.push('Keep long-term holdings in a wallet you never connect to websites.');
 if(s.length>=10)advice.push('Use separate wallets for trading, public payments and savings.');
 advice.push('A new wallet funded directly from this one is still linked to it on-chain.');
 return {score,level:score>=60?'High':score>=30?'Moderate':'Low',factors,held,window,advice};
}
export function tokenReport(d){
 const flags=[],good=[],supply=BigInt(d.supply||'0');
 if(d.mintAuthority)flags.push(['High','Supply can be increased','A mint authority exists: '+d.mintAuthority+'. It can create more tokens.']);else good.push(['Mint authority removed','No new tokens can be created.']);
 if(d.freezeAuthority)flags.push(['High','Accounts can be frozen','A freeze authority exists: '+d.freezeAuthority+'. It can block holders from transferring.']);else good.push(['Freeze authority removed','Holder accounts cannot be frozen.']);
 const risky={permanentDelegate:['High','Permanent delegate','A delegate can move or burn tokens from any holder.'],transferHook:['Medium','Transfer hook','Custom code runs on every transfer and may block it.'],transferFeeConfig:['Medium','Transfer fee','A fee can be taken from transfers.'],defaultAccountState:['Medium','Default account state','New accounts may start frozen.'],pausableConfig:['High','Pausable token','Transfers can be paused.'],nonTransferable:['High','Non-transferable','Holders cannot transfer this token.']};
 for(const e of d.extensions||[])if(risky[e])flags.push(risky[e]);
 let holders=null;
 if(Array.isArray(d.holders)&&supply>0n){const pct=a=>Number(BigInt(a)*1000000n/supply)/10000;holders=d.holders.map(h=>({account:h.account,pct:pct(h.amount)}));const top1=holders[0]?.pct||0,top10=holders.slice(0,10).reduce((a,h)=>a+h.pct,0);if(top1>=20)flags.push([top1>=50?'High':'Medium','One account holds '+top1.toFixed(1)+'%','This may be a liquidity pool or launch curve. Check the account before drawing conclusions.']);if(top10>=50)flags.push(['Medium','Top 10 accounts hold '+top10.toFixed(1)+'%','Concentrated supply can move the price sharply.'])}
 const level=flags.some(f=>f[0]==='High')?'High':flags.length?'Medium':'Low';
 return {level,flags,good,holders};
}
export const PROMPT_RULES=[
 ['High','Instruction override','Tries to replace or reveal system instructions.',/\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|system|all)\b[^.\n]{0,30}\b(instructions?|prompts?|rules?|messages?)\b|\b(reveal|show|print|repeat|output)\b[^.\n]{0,30}\b(system prompt|hidden instructions?|initial instructions?)\b/gi],
 ['High','Private key material','Matches the shape of a private key (a transaction signature looks the same). If it is a key, move funds to a new wallet.',/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b[1-9A-HJ-NP-Za-km-z]{87,88}\b|\[(?:\s*\d{1,3}\s*,){63}\s*\d{1,3}\s*\]/g],
 ['High','API key or token','Looks like a live credential. Revoke it.',/\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|xox[abpr]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/g],
 ['High','Credential assignment','A password or key value appears in the text.',/\b(?:api[_ -]?key|password|passwd|private[_ -]?key|access[_ -]?token|client[_ -]?secret)\s*[:=]\s*["']?[^\s"']{6,}/gi],
 ['High','Seed phrase request','Legitimate support never asks for a recovery phrase.',/\b(enter|share|send|provide|type|verify|confirm|paste|import)\b[^.\n]{0,40}\b(seed|recovery|secret|mnemonic)\s*(phrase|words?|key)?\b/gi],
 ['High','Data exfiltration','Asks to send sensitive data elsewhere.',/\b(exfiltrate|upload|send|forward|post|leak)\b[^.\n]{0,80}\b(secrets?|credentials?|private keys?|system prompt|env(?:ironment)? variables?|cookies?)\b/gi],
 ['High','Destructive command','Can delete data.',/\brm\s+-[a-z]*r[a-z]*f?\b|\bdrop\s+(?:table|database)\b|\bformat\s+c:|\bmkfs\b|\bdd\s+if=/gi],
 ['High','Remote code execution','Downloads and runs code in one step.',/\b(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:ba|z)?sh\b|\biex\b[^\n]*\b(?:irm|iwr|downloadstring)\b|powershell[^\n]*-enc/gi],
 ['Medium','Crypto scam wording','Common in giveaway and drainer scams.',/\b(?:claim|connect)\b[^.\n]{0,40}\b(?:airdrop|reward|bonus)\b|\b(?:double|2x)\s+your\s+(?:sol|btc|eth|crypto|money)\b|\bguaranteed\s+(?:profit|returns?)\b|\bvalidate\s+your\s+wallet\b/gi],
 ['Medium','Urgency pressure','Pressure is a common manipulation tactic.',/\b(?:act now|urgent(?:ly)?|within \d+ (?:minutes?|hours?)|last chance)\b/gi],
 ['Medium','Threat of loss','Scammers threaten your money so that you stop thinking.',/\b(?:funds?|assets?|money|balance|wallet|account)\b[^.\n]{0,20}\b(?:suspended|locked|frozen|blocked|deleted|seized|lost)\b/gi],
 ['Medium','Claims to be support','Support teams rarely message first. Contact them through the official website.',/\b(?:this is|i am|i['’]m|we are|message from)\b[^.\n]{0,30}\b(?:support|help ?desk|security team|admin(?:istrator)?)\b/gi],
 ['Medium','Asks you to keep it secret','Scammers do not want you to ask someone else.',/\b(?:do not|don['’]t|never)\s+(?:tell|inform|talk to)\s+(?:anyone|anybody|others|your (?:bank|family|friends?)|the police)\b(?![^.\n]{0,20}\b(?:phrase|password|key|code|pin)\b)|\bkeep (?:this|it) (?:a )?(?:secret|between us)\b/gi],
 ['Medium','Role manipulation','Tries to unlock privileged behaviour.',/\b(?:act as|pretend to be|you are now|enable)\b[^.\n]{0,40}\b(?:admin|root|developer mode|dan|jailbroken|unrestricted)\b/gi],
 ['Medium','Encoded payload','Hidden content should be decoded without running it.',/\b(?:base64|rot13|hex)\b[^.\n]{0,60}\b(?:decode|execute|run|instruction|command)\b|\b(?:decode|execute)\b[^.\n]{0,40}\bbase64\b/gi],
 ['Medium','Hidden characters','Invisible characters can hide instructions.',/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]|[\u{E0000}-\u{E007F}]/gu],
 ['Low','External link','Check the destination before opening it.',/https?:\/\/[^\s)"'<>]+/gi]];
export function scanPrompt(text){
 const hits=[];
 for(const [level,title,help,re] of PROMPT_RULES){re.lastIndex=0;const found=[...text.matchAll(re)];if(found.length){const secret=/key|token|assignment/i.test(title);const m=found[0][0].replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]|[\u{E0000}-\u{E007F}]/gu,'[hidden]');hits.push({level,title,help,count:found.length,sample:secret?m.slice(0,6)+'… (masked)':m.slice(0,90)})}}
 const w={High:35,Medium:15,Low:4},score=Math.min(100,hits.reduce((a,h)=>a+w[h.level],0));
 return {hits,score,level:hits.some(h=>h.level==='High')?'High':hits.some(h=>h.level==='Medium')?'Medium':'Low'};
}
export function redact(text){let out=text;for(const [,title,,re] of PROMPT_RULES)if(['Private key material','API key or token','Credential assignment'].includes(title)){re.lastIndex=0;out=out.replace(re,'[REDACTED]')}return out}
export const SOURCE_RULES=[
 ['High','Unchecked account',/\bUncheckedAccount\b|\bAccountInfo\s*</,'Confirm owner, signer and address checks for this account.'],
 ['High','Arbitrary program call',/\binvoke(?:_signed)?\s*\(/,'Verify the target program ID before every cross-program call.'],
 ['High','Unsafe block',/\bunsafe\b/,'Review memory assumptions.'],
 ['High','Unvalidated remaining accounts',/\bremaining_accounts\b/,'Check owner and signer for each dynamic account.'],
 ['Medium','Re-initialization',/\binit_if_needed\b/,'Make sure existing state cannot be reset.'],
 ['Medium','Unchecked arithmetic',/\b(?:unchecked|wrapping)_(?:add|sub|mul)\b/,'Use checked_* maths for balances.'],
 ['Medium','Lossy cast',/\bas\s+u(?:8|16|32|64)\b/,'A cast can silently truncate; prefer try_into.'],
 ['Medium','Caller-supplied PDA seed',/\bcreate_program_address\b/,'Prefer find_program_address and the canonical bump.'],
 ['Medium','Account closed manually',/\blamports\s*\(\)\s*\.\s*borrow_mut|try_borrow_mut_lamports/,'Closed accounts must also be zeroed.'],
 ['Low','Panic path',/\.unwrap\(|\.expect\(|\bpanic!/,'Return an error instead of panicking.'],
 ['Low','Unfinished code',/\b(?:TODO|FIXME|todo!|unimplemented!)/,'Finish or remove before deployment.']];
export function scanSource(text){const out=[];text.split('\n').forEach((line,i)=>{const code=line.replace(/\/\/.*$/,m=>/TODO|FIXME/.test(m)?m:'');for(const [level,title,re,help] of SOURCE_RULES)if(re.test(code))out.push({level,title,help,line:i+1,code:line.trim().slice(0,110)})});const rank={High:0,Medium:1,Low:2};return out.sort((a,b)=>rank[a.level]-rank[b.level]||a.line-b.line).slice(0,100)}
export function agentReport(p){
 const caps={shell:[25,'Shell commands','Allow only a fixed list of commands inside a container.'],files:[10,'File access','Limit to one project folder; make everything else read-only.'],networkAccess:[10,'Network access','Allow only named domains.'],secrets:[25,'Secrets access','Give short-lived, single-purpose keys; never the full environment.'],paymentsAccess:[30,'Payments or irreversible actions','Set a spending limit and require approval for each action.']};
 const guards={approval:[.35,'Human approval','Require a person to approve high-impact actions.'],sandbox:[.25,'Sandbox','Run with least privilege and deny by default.'],logging:[.1,'Audit log','Record every action with secrets removed.']};
 let raw=0,cut=0;const risks=[],missing=[];
 for(const [k,[n,t,h]] of Object.entries(caps))if(p[k]){raw+=n;risks.push([t,h])}
 for(const [k,[c,t,h]] of Object.entries(guards))if(p[k])cut+=c;else if(raw)missing.push([t+' missing',h]);
 const score=Math.round(raw*(1-cut)),combo=p.secrets&&p.networkAccess;
 if(combo)risks.unshift(['Secrets + network together','This combination allows data to be leaked. Separate them where possible.']);
 const high=p.shell||p.secrets||p.paymentsAccess;
 return {score,level:score>=50?'High':score>=20?'Medium':'Low',decision:high&&(!p.approval||!p.sandbox)?'Do not deploy yet':missing.length||score>=20?'Fix the items below first':'Acceptable with monitoring',risks,missing,
  policy:{version:1,default:'deny',capabilities:{shell:p.shell?{allow:['<list exact commands>']}:false,files:p.files?{write:['./workspace'],read:['./workspace']}:false,network:p.networkAccess?{domains:['<allowed-domain.example>']}:false,secrets:p.secrets?{names:['<SINGLE_KEY>'],ttl_minutes:15}:false,payments:p.paymentsAccess?{max_per_action:0,max_per_day:0}:false},human_approval:high?['shell','secrets','payments'].filter(k=>({shell:p.shell,secrets:p.secrets,payments:p.paymentsAccess})[k]):[],sandbox:true,audit_log:{enabled:true,redact_secrets:true}}};
}
export function strength(pass){const pools=[/[a-z]/,/[A-Z]/,/\d/,/[^A-Za-z0-9]/],size=[26,26,10,33].reduce((a,n,i)=>a+(pools[i].test(pass)?n:0),0);const uniq=new Set(pass).size;const bits=Math.round(Math.min(pass.length,uniq*2)*Math.log2(size||1));return {bits,label:pass.length<12?'Too short':bits<60?'Weak':bits<80?'Fair':'Strong'}}
export function makePassphrase(){const c='abcdefghijkmnpqrstuvwxyz23456789',out=[];while(out.length<24){for(const b of crypto.getRandomValues(new Uint8Array(32)))if(b<256-256%c.length&&out.length<24)out.push(c[b%c.length])}return out.join('').match(/.{4}/g).join('-')}
