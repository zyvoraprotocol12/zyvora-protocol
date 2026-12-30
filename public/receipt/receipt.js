// Pure rules for Payment Receipt. Reads public transaction data. No network, no storage.
import { TOKENS, cleanAddress, cleanSignature, short, units } from '../toolkit-v1.js?v=1';
const DUST = 1000000n, DAY = 86400;
/** Accepts a signature, an explorer link or a ZYVORA receipt link. */
export function readSignature(value) {
  const s = String(value || '').trim(); if (!s) throw Error('Paste a transaction signature or link first.');
  if (s.length > 600) throw Error('This is too long for a transaction link.');
  const own = /\/receipt\/#([1-9A-HJ-NP-Za-km-z]{80,90})$/.exec(s), sig = own ? own[1] : cleanSignature(s);
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(cleanAddress(s)) && !/\/tx\//.test(s)) throw Error('This is a wallet address, not a payment. Ask the sender for the transaction link.');
  if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(sig)) throw Error('This is not a Solana transaction signature or link. A screenshot or a short code is not enough.');
  return sig;
}
export function readWallet(value) {
  const s = String(value || '').trim(); if (!s) return '';
  const a = cleanAddress(s); if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) throw Error('Your wallet address does not look right. Check it, or leave the box empty.');
  return a;
}
/** Only the signature is in the link, so a receipt cannot carry a claimed amount or a claimed receiver. */
export const receiptLink = sig => 'https://zyvoraprotocol.com/receipt/#' + sig;
export const readHash = h => { const s = String(h || '').replace(/^#/, ''); return /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(s) ? s : ''; };
/** Net change of every wallet, taken from balances before and after. The network fee is not counted as money sent. */
export function movements(d) {
  const list = [], held = new Set((d.tokenChanges || []).map(t => t.account).filter(Boolean)), payer = d.signers?.[0], fee = BigInt(d.meta?.fee || 0);
  for (const c of d.solChanges || []) { if (held.has(c.account)) continue; const n = BigInt(c.lamports) + (c.account === payer ? fee : 0n); if (n) list.push({ wallet: c.account, raw: n, decimals: 9, asset: 'SOL', mint: '' }); }
  const sums = new Map();
  for (const t of d.tokenChanges || []) { const wallet = t.owner || t.account || '', k = wallet + t.mint, x = sums.get(k) || { wallet, account: t.account || '', raw: 0n, decimals: t.decimals, asset: TOKENS[t.mint] || '', mint: t.mint }; x.raw += BigInt(t.post) - BigInt(t.pre); sums.set(k, x); }
  for (const x of sums.values()) if (x.raw) list.push(x);
  return list;
}
export const amount = m => units(m.raw < 0n ? -m.raw : m.raw, m.decimals) + ' ' + (m.asset ? (m.asset === 'ZYV' ? '$ZYV' : m.asset) : 'of token ' + short(m.mint));
export const ago = s => { const m = Math.max(0, Math.floor(s / 60)); return m < 1 ? 'less than a minute ago' : m < 60 ? m + (m === 1 ? ' minute ago' : ' minutes ago') : m < 2880 ? Math.floor(m / 60) + (m < 120 ? ' hour ago' : ' hours ago') : Math.floor(m / 1440) + ' days ago'; };
/** tone: ok | warn | bad | unknown */
export function receipt(d, mine = '', now = Date.now() / 1000) {
  const out = (tone, title, text, extra = {}) => ({ tone, title, text, got: [], sent: [], notes: [], ...extra });
  if (!d) return out('bad', 'No such payment', 'Solana has no transaction with this signature. Treat the payment as not received. If it was sent seconds ago, try again in a minute.');
  if (d.meta?.err != null) return out('bad', 'This payment failed', 'The transaction is on Solana, but it did not go through. Nothing was paid.');
  if (!d.detailsAvailable || !d.meta) return out('unknown', 'Details did not load', 'We could not read what moved. Do not treat this as paid. Try again shortly.');
  const all = movements(d), got = all.filter(m => m.raw > 0n), sent = all.filter(m => m.raw < 0n), notes = [], age = d.blockTime ? now - d.blockTime : null, cut = (d.solChanges?.length || 0) >= 60 || (d.tokenChanges?.length || 0) >= 60;
  const both = got.some(g => sent.some(s => s.wallet === g.wallet)), own = mine ? got.filter(m => m.wallet === mine || m.account === mine) : got, extra = { got: mine && own.length ? own : got, sent, notes, own: Boolean(mine && own.length) };
  if (own.some(m => m.mint && !m.asset)) notes.push('This includes a token we do not recognise. Anyone can create a token called USDC, so check its address before you accept it.');
  if (own.length && own.every(m => m.asset === 'SOL' && m.raw < DUST)) notes.push('This is a very small amount. Scammers send tiny payments to look real.');
  if (both) notes.push('A wallet here both paid and received, so this may be a trade and not a simple payment.');
  if (age !== null && age > DAY) notes.push('This payment was made ' + ago(age) + '. Make sure it is not an old payment shown to you again.');
  if (cut) notes.push('This transaction is very large, so the list may not be complete.');
  if (!got.length) return out('bad', 'Nobody was paid', 'The transaction went through, but no wallet received funds.', extra);
  if (d.confirmationStatus === 'processed' || d.confirmationStatus === 'unknown') return out('warn', 'Not final yet', 'Solana has seen this payment but has not confirmed it. Check again in a minute before you send anything.', extra);
  if (!mine) return out('warn', 'This payment is real', 'It went through on Solana. Now check that the receiving address below is yours.', extra);
  if (own.length) return out('ok', 'Your wallet was paid', own.map(amount).join(' and ') + ' reached the address you entered.', extra);
  return out('bad', 'Your wallet was not paid', cut ? 'We did not find your address in the part we could read.' : 'The transaction is real, but nothing reached the address you entered. It paid someone else.', extra);
}
