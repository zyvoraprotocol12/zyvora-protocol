// Pure rules for Rent Check. Reads public token account data. No network, no storage.
import { TOKENS, short, sol } from '../toolkit-v1.js?v=1';
const SYSTEM = '1'.repeat(32), PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];
const many = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
export const label = mint => TOKENS[mint] ? (TOKENS[mint] === 'ZYV' ? '$ZYV' : TOKENS[mint]) : 'Token ' + short(mint);
/** tone: ok | warn | unknown */
export function rentReport(d) {
  const notes = [], facts = [], out = (tone, title, text) => ({ tone, title, text, notes, facts, list: d.accounts || [] });
  if (PROGRAMS.includes(d.owner)) return out('unknown', 'This is not a wallet', 'It is a token address or a token account. Paste the address of the wallet that holds the tokens.');
  if (d.executable) return out('unknown', 'This is not a wallet', 'It is a program. Paste a wallet address instead.');
  const back = BigInt(d.emptyLamports || 0), used = BigInt(d.usedLamports || 0);
  facts.push(['Token accounts', String(d.checked)], ['Empty, can be closed', String(d.empty)], ['Deposits in empty accounts', sol(back)], ['Deposits in accounts you use', sol(used)]);
  if (d.exists && d.owner !== SYSTEM) notes.push('A program controls this address, so only that program can close these accounts.');
  if (d.stuck) notes.push(many(d.stuck, 'more empty account') + ' cannot simply be closed by you. Someone else holds the right to close it, or the token left fees inside.');
  if (!d.complete) notes.push('Some token accounts did not load, so the real total may be higher. Try again shortly.');
  if (d.empty) return out('ok', sol(back) + ' can come back', 'It is the deposit in ' + many(d.empty, 'empty token account') + '. Closing them returns it, minus a small network fee.');
  if (!d.complete) return out('unknown', 'The check is not complete', 'We found no empty accounts in the part that loaded. There may be more.');
  if (!d.checked) return out('unknown', 'No token accounts', d.exists ? 'This wallet has no token accounts open, so there is no deposit to get back.' : 'Solana has no wallet with SOL or tokens at this address. Check that you pasted the right one.');
  return out('ok', 'Nothing to get back', 'There are no empty accounts you can close. The ' + many(d.checked, 'token account') + ' in this wallet still ' + (d.checked === 1 ? 'holds' : 'hold') + ' tokens or cannot be closed.');
}
