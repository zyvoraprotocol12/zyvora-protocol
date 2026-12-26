// Pure rules for the Link Map. No network, no storage.
export const NAMES = { SOL: 'SOL', So11111111111111111111111111111111111111112: 'SOL', EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC', Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT', B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond: '$ZYV' };
export const short = a => a.slice(0, 4) + '…' + a.slice(-4);
export function cleanAddress(v) {
  let s = String(v || '').trim(); const m = s.match(/(?:address|account|token|coin)\/([1-9A-HJ-NP-Za-km-z]{32,44})(?=[/?#]|$)/); if (m) s = m[1];
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) throw Error('Paste a Solana wallet address, or a Solscan or Solana Explorer link.');
  return s;
}
export const amount = n => n < 1e-4 ? '<0.0001' : n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : n >= 1 ? String(+n.toFixed(2)) : String(+n.toPrecision(2));
const total = side => Object.entries(side.assets).map(([a, n]) => amount(n) + ' ' + (NAMES[a] || 'of token ' + short(a)));
/** Groups transfers by the other wallet. Possible spam is kept apart and never counted as a link. */
export function linkMap(d) {
  const by = new Map(), side = () => ({ n: 0, assets: {} });
  for (const m of d.moves) {
    const out = m.from === d.address, id = out ? m.to : m.from;
    if (!by.has(id)) by.set(id, { id, in: side(), out: side(), last: 0, real: false, first: false });
    const w = by.get(id), s = out ? w.out : w.in; s.n++; s.assets[m.asset] = (s.assets[m.asset] || 0) + m.amount; w.last = Math.max(w.last, m.time);
    // Anyone can send dust or an unknown token to a wallet, so that alone proves nothing.
    if (out || (!m.dust && !m.bulk && NAMES[m.asset])) w.real = true;
  }
  if (d.first) { if (!by.has(d.first)) by.set(d.first, { id: d.first, in: side(), out: side(), last: 0, real: true, first: true }); Object.assign(by.get(d.first), { first: true, real: true }); }
  const all = [...by.values()].map(w => ({ ...w, n: w.in.n + w.out.n, inText: total(w.in).join(', '), outText: total(w.out).join(', ') })).sort((a, b) => b.first - a.first || b.n - a.n || b.last - a.last);
  const links = all.filter(w => w.real), spam = all.filter(w => !w.real);
  return { address: d.address, links, spam, first: d.first, from: links.filter(w => w.first || w.in.n), to: links.filter(w => w.out.n) };
}
export function verdict(d, m) {
  const n = m.links.length, part = d.read < d.asked, tone = n ? 'warn' : part ? 'unknown' : 'ok';
  return { n, tone, title: n ? n + (n > 1 ? ' wallets' : ' wallet') + ' can be linked to this one' : 'No wallet links found', text: n ? 'Anyone can see these transfers. If you own any of these wallets, people can guess that you own both. Some may be exchanges.' : 'We found no plain transfers with other wallets in the transactions we read. Older ones may exist.' };
}
/** Compares two mapped wallets. */
export function compare(a, b) {
  const ids = new Set(b.links.map(w => w.id)), direct = a.links.some(w => w.id === b.address) || b.links.some(w => w.id === a.address), funder = !!a.first && a.first === b.first;
  const shared = a.links.filter(w => ids.has(w.id) && w.id !== a.address && w.id !== b.address).map(w => w.id);
  if (direct) return { tone: 'bad', shared, title: 'These two wallets are linked', text: 'One sent funds to the other, so anyone can connect them.' };
  if (funder) return { tone: 'warn', shared, title: 'Both wallets got their first SOL from the same place', text: 'If ' + short(a.first) + ' is your own wallet, anyone can connect them. If it is an exchange, the link is much weaker.' };
  if (shared.length) return { tone: 'warn', shared, title: 'Both wallets dealt with ' + (shared.length > 1 ? shared.length + ' of the same wallets' : 'the same wallet'), text: 'This is a hint, not proof. It can be an exchange or a shared contact.' };
  return { tone: 'ok', shared, title: 'No link found between these two', text: 'We only read some transactions of each wallet, so a link can still exist.' };
}
