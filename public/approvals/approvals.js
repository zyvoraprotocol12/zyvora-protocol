// Pure rules for Approval Check. Reads public token account data. No network, no storage.
import { TOKENS, cleanAddress, short, units } from '../toolkit-v1.js?v=2';
const SYSTEM = '11111111111111111111111111111111', WSOL = 'So11111111111111111111111111111111111111112', ANY = 18446744073709551615n;
const TOKEN_OWNERS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];
export function readWallet(value) {
  const s = String(value || '').trim(); if (!s) throw Error('Paste a wallet address first.');
  if (s.split(/\s+/).length > 2) throw Error('Paste only a public wallet address. Never enter a recovery phrase on any website.');
  const a = cleanAddress(s); if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) throw Error('This is not a Solana wallet address. Check it and try again.');
  return a;
}
const name = mint => mint === WSOL ? 'wrapped SOL' : TOKENS[mint] ? (TOKENS[mint] === 'ZYV' ? '$ZYV' : TOKENS[mint]) : 'token ' + short(mint);
/** One token account can carry two separate rights: moving tokens (delegate) and closing the account. */
export function rights(a) {
  const out = [], held = BigInt(a.amount), what = name(a.mint), base = { account: a.account, mint: a.mint, known: Boolean(TOKENS[a.mint]) || a.mint === WSOL };
  const allowed = BigInt(a.delegatedAmount || 0);
  if (a.delegate && allowed > 0n) {
    const now = allowed < held ? allowed : held;
    out.push({ ...base, kind: 'move', who: a.delegate, live: now > 0n, title: allowed === ANY ? 'Can move any amount of ' + what : 'Can move up to ' + units(allowed, a.decimals) + (what.startsWith('token ') ? ' of ' : ' ') + what,
      text: now > 0n ? 'This account holds ' + units(held, a.decimals) + ' now, so ' + (now === held ? 'all of it' : units(now, a.decimals)) + ' can be taken without asking you again.' : 'This account is empty now. The approval stays, so tokens you add later could be taken.' });
  }
  if (a.closeAuthority) out.push({ ...base, kind: 'close', who: a.closeAuthority, live: a.mint === WSOL && held > 0n, title: 'Can close your ' + what + ' account',
    text: a.mint === WSOL ? 'Closing it sends the SOL inside to an address they choose.' : 'It can only be closed when it is empty. They would get the small SOL deposit back instead of you.' });
  return out;
}
/** tone: ok | warn | bad | unknown */
export function check(d) {
  const list = (d.accounts || []).flatMap(rights).sort((x, y) => y.live - x.live || (x.kind === 'move' ? 0 : 1) - (y.kind === 'move' ? 0 : 1)), notes = [], out = (tone, title, text) => ({ tone, title, text, list, notes });
  if (TOKEN_OWNERS.includes(d.owner)) return out('unknown', 'This is not a wallet', 'It is a token address or a token account. Paste the address of the wallet that holds the tokens.');
  if (d.executable) return out('unknown', 'This is not a wallet', 'It is a program. Paste a wallet address instead.');
  if (d.exists && d.owner !== SYSTEM) notes.push('A program controls this address: ' + d.owner + '. That is normal for a shared wallet or an app address. If this is your everyday wallet, do not send more funds to it and get help, because a scam can take control of a wallet this way.');
  if (!d.complete) notes.push('Some token accounts did not load, so there may be approvals we could not see. Try again shortly.');
  if (d.found > (d.accounts || []).length) notes.push('This wallet has ' + d.found + ' token accounts with rights given away. We show the first ' + d.accounts.length + '.');
  const move = list.filter(x => x.kind === 'move').length, live = list.filter(x => x.live).length, n = d.checked, seen = n + (n === 1 ? ' token account' : ' token accounts');
  if (live) return out('bad', live === 1 ? '1 address can take funds now' : live + ' approvals can take funds now', 'You or an app gave this right before. If you do not know why it is there, remove it.');
  if (list.length) return out('warn', list.length === 1 ? '1 right to review' : list.length + ' rights to review', move ? 'Nothing can be taken at this moment, but the approval is still there.' : 'No address can move your tokens, but one can close an account.');
  if (!d.complete) return out('unknown', 'The check is not complete', 'We found no approvals in the part that loaded. Do not treat this as a clean result.');
  if (d.exists && d.owner !== SYSTEM) return out('warn', 'No approvals, but look at this', 'No other address can move tokens from the ' + seen + ' we checked.');
  if (!n) return out('ok', 'No token accounts', d.exists ? 'This wallet holds no tokens, so there is nothing to approve.' : 'Solana has no wallet with SOL or tokens at this address. Check that you pasted the right one.');
  return out('ok', 'No approvals found', 'We checked ' + seen + '. No other address can move the tokens in ' + (n === 1 ? 'it.' : 'them.'));
}
