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
  const by = new Map(), side = () => ({ n: 0, assets: {}, last: 0 });
  for (const m of d.moves) {
    const out = m.from === d.address, id = out ? m.to : m.from;
    if (!by.has(id)) by.set(id, { id, in: side(), out: side(), last: 0, real: false, first: false });
    const w = by.get(id), s = out ? w.out : w.in; s.n++; s.last = Math.max(s.last, m.time); s.assets[m.asset] = (s.assets[m.asset] || 0) + m.amount; w.last = Math.max(w.last, m.time);
    // Anyone can send dust or an unknown token to a wallet, so that alone proves nothing.
    if (out || (!m.dust && !m.bulk && NAMES[m.asset])) w.real = true;
  }
  if (d.first) { if (!by.has(d.first)) by.set(d.first, { id: d.first, in: side(), out: side(), last: 0, real: true, first: true }); Object.assign(by.get(d.first), { first: true, real: true }); }
  const all = [...by.values()].map(w => ({ ...w, n: w.in.n + w.out.n, inText: total(w.in).join(', '), outText: total(w.out).join(', ') })).sort((a, b) => b.first - a.first || b.n - a.n || b.last - a.last);
  const links = all.filter(w => w.real), spam = all.filter(w => !w.real);
  return { address: d.address, links, spam, first: d.first, from: links.filter(w => w.first || w.in.n), to: links.filter(w => w.out.n) };
}
export function verdict(d, m) {
  const n = m.links.length, a = m.to.length, b = m.from.length, w = k => k + (k > 1 ? ' wallets' : ' wallet'), tone = n ? 'warn' : 'unknown';
  if (n) return { n, tone, title: a && b ? 'Went to ' + w(a) + ', came from ' + w(b) : a ? 'Funds went to ' + w(a) : 'Funds came from ' + w(b), text: 'Press Follow on any wallet to see where its funds went next. Some of these may be exchanges.' };
  if (d.reading) return { n, tone, title: 'No transfers in the newest transactions', text: 'We are still reading older ones. This page updates by itself.' };
  return { n, tone, title: 'No plain transfers found', text: d.apps ? 'This wallet mostly trades or uses apps. Those are not wallet to wallet transfers, so there is nothing to follow.' : d.read < d.asked ? 'Some transactions did not load. Please try again in a minute.' : 'We found no transfers with other wallets in the transactions we read. Older ones may exist.' };
}
