// Pure rules for Send Check. Reads an address or a payment link on this device. No network, no storage.
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const TOKENS = { EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC', B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond: '$ZYV' };
export const isAddress = s => ADDRESS.test(s);
/** Removes hidden and direction-changing characters from text that anyone can write into a link. */
export const plain = (s, max = 160) => [...String(s).replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, max).join('');
export function readInput(value) {
  const s = value.trim();
  if (!s) throw Error('Paste an address or a payment link first.');
  if (s.length > 2000) throw Error('This is too long for an address or a payment link.');
  if (/^solana:/i.test(s)) return readLink(s.slice(7));
  if (isAddress(s)) return { address: s };
  const link = /^https:\/\/(?:www\.)?(?:solscan\.io\/(?:account|token)|explorer\.solana\.com\/address|solana\.fm\/address)\/([1-9A-HJ-NP-Za-km-z]{32,44})(?=[/?#]|$)/.exec(s);
  if (link) return { address: link[1] };
  if (/^(?:0x[0-9a-f]{40}|bc1[a-z0-9]{20,})$/i.test(s)) throw Error('This is an address from another blockchain, not Solana. Funds sent across chains by mistake are often lost.');
  if (s.split(/\s+/).length >= 12) throw Error('This looks like a seed phrase. Never paste it into any website. We did not send it anywhere.');
  throw Error('This is not a valid Solana address or payment link. Check for missing or extra characters.');
}
function readLink(rest) {
  let target = rest; try { target = decodeURIComponent(rest); } catch { /* keep the text as it is */ }
  if (/^https?:/i.test(target)) {
    let url; try { url = new URL(target); } catch { throw Error('This payment link is damaged. Ask for a new one.'); }
    if (url.protocol !== 'https:') throw Error('This payment link uses an unsafe connection. Do not use it.');
    return { site: url.hostname };
  }
  const cut = rest.indexOf('?'), address = (cut < 0 ? rest : rest.slice(0, cut)).replace(/\/$/, '');
  if (!isAddress(address)) throw Error('This payment link has no valid Solana address. Do not use it.');
  const q = new URLSearchParams(cut < 0 ? '' : rest.slice(cut + 1)), one = k => { const all = q.getAll(k); if (all.length > 1) throw Error('This payment link repeats a value, so it is unclear what you would pay. Do not use it.'); return all[0] ?? null; };
  const amount = one('amount'), token = one('spl-token');
  if (amount !== null && !/^\d{1,20}(?:\.\d{1,18})?$/.test(amount)) throw Error('This payment link has an amount we cannot read. Do not use it.');
  if (token !== null && !isAddress(token)) throw Error('This payment link names a token we cannot read. Do not use it.');
  const text = k => { const v = one(k); return v === null ? null : plain(v) || null; };
  return { address, pay: { amount, token, asset: token === null ? 'SOL' : TOKENS[token] ?? null, label: text('label'), message: text('message'), memo: text('memo') } };
}
/** Compares two addresses. Look-alike addresses often share the first and last characters. */
export function compare(a, b) {
  b = b.trim(); if (!b) return null;
  if (a === b) return { tone: 'ok', title: 'The addresses match', text: 'All ' + a.length + ' characters are the same.' };
  if (!isAddress(b)) return { tone: 'bad', title: 'The addresses do not match', text: 'The second one is not a valid Solana address.' };
  const alike = a.slice(0, 4) === b.slice(0, 4) || a.slice(-4) === b.slice(-4);
  return { tone: 'bad', title: 'The addresses do not match', text: alike ? 'They look alike at the start or the end, but they are different. Scammers use look-alike addresses to trick you. Do not send.' : 'These are two different addresses. Do not send until you know which one is right.' };
}
