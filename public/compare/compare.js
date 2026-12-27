// Pure rules for Token Compare. No network, no storage. The warning rules come from Token X-Ray, so both tools always agree.
import { analyse, age, cleanMint, cleanText, established, pct, usd } from '../xray/report.js?v=4';
export const EXAMPLES = ['DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'];
export function readPair(a, b) {
  const one = (v, n) => { if (!String(v || '').trim()) throw Object.assign(Error('Paste the ' + n + ' token address.'), { box: n }); try { return cleanMint(v); } catch (e) { throw Object.assign(Error('The ' + n + ' box needs a Solana token address or a token link.'), { box: n }); } };
  const x = one(a, 'first'), y = one(b, 'second');
  if (x === y) throw Object.assign(Error('Both boxes have the same token. Paste a different one in the second box.'), { box: 'second' });
  return [x, y];
}
/** Reads "#first-second" or "#first" from a shared link. */
export const readLink = h => { const p = String(h || '').replace(/^#/, '').split('-'); return p.length <= 2 && p.every(x => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x)) ? p : []; };
const short = m => m.slice(0, 4) + '…' + m.slice(-4);
function side(d, now) {
  const r = analyse(d, now), find = re => r.checks.find(c => re.test(c.title)), m = d.market, h = d.holders;
  const top = find(/^(Top 10 |Holder data )/), pool = find(/^(Largest pool|Liquidity is|No market|Market data)/), old = find(/^Main pools are /);
  return { d, r, m, h, top, pool, old, symbol: '$' + (cleanText(d.symbol, 12).replace(/^\$/, '') || 'TOKEN'), name: cleanText(d.name, 32) || 'Unnamed token', extra: r.checks.slice(2).filter(c => ![top, pool, old].includes(c)), liquidity: m?.pools ? m.liquidity : null };
}
export function compare(a, b, now = Date.now() / 1000) {
  const s = [side(a, now), side(b, now)], same = s[0].symbol.toLowerCase() === s[1].symbol.toLowerCase();
  for (const x of s) x.label = same ? x.symbol + ' (' + short(x.d.mint) + ')' : x.symbol;
  const cell = (text, status = '') => ({ text, status }), row = (label, f) => ({ label, cells: s.map(f) });
  const num = v => v == null ? 'Unknown' : v.toLocaleString('en-US'), share = h => h?.top10 == null ? 'Unknown' : Math.min(100, h.top10).toFixed(1) + '%';
  const rows = [
    row('X-Ray result', x => cell(x.r.level, x.r.tone)),
    row('New tokens can be created', x => cell(x.d.mintAuthority ? 'Yes' : 'No', x.r.checks[0].status)),
    row('Your tokens can be frozen', x => cell(x.d.freezeAuthority ? 'Yes' : 'No', x.r.checks[1].status)),
    row('Top 10 wallets hold', x => cell(share(x.h) + (x.h?.top10 != null && !x.h.poolsOut ? ' (may include pools)' : ''), x.top.status)),
    row('Largest pool', x => cell(x.liquidity == null ? 'Unknown' : usd(x.liquidity), x.pool.status)),
    row('Main pool age', x => cell(established(x.d) ? 'Not shown' : age(x.m?.firstPool, now), x.old?.status || '')),
    row('Holders', x => cell(num(x.h?.count))),
    row('Token value', x => cell(usd(x.m?.value))),
    row('24h volume', x => cell(usd(x.m?.volume24))),
    row('24h change', x => cell(pct(x.m?.change24)))
  ];
  if (s.some(x => x.extra.length)) rows.splice(3, 0, row('Other warnings', x => x.extra.length ? { ...cell(x.extra.map(c => c.title).join('. '), x.extra.some(c => c.status === 'bad') ? 'bad' : 'warn'), brief: x.extra.length + ' found' } : cell('None found', 'ok')));
  return { sides: s, rows, notes: notes(s) };
}
/** Says how the two differ. It never names a better token. */
function notes(s) {
  const out = [], only = (f, text) => { const x = s.filter(f); if (x.length === 1) out.push(text(x[0])); };
  const more = (f, ratio, text) => { const v = s.map(f); if (v.some(n => n == null)) return; const i = v[0] >= v[1] ? 0 : 1; if (v[i] > 0 && v[i] >= v[1 - i] * ratio) out.push(text(s[i], v[i], v[1 - i])); };
  only(x => x.d.mintAuthority, x => 'Only ' + x.label + ' can still have new tokens created.');
  only(x => x.d.freezeAuthority, x => 'Only ' + x.label + ' can be frozen in your wallet.');
  if (s.every(x => x.h?.top10 != null && x.h.poolsOut) && Math.abs(s[0].h.top10 - s[1].h.top10) >= 3) { const i = s[0].h.top10 > s[1].h.top10 ? 0 : 1; out.push('The top 10 wallets hold more of ' + s[i].label + ': ' + s[i].h.top10.toFixed(1) + '% against ' + s[1 - i].h.top10.toFixed(1) + '%.'); }
  more(x => x.liquidity, 1.3, (x, p, q) => x.label + ' has the larger pool: ' + usd(p) + ' against ' + usd(q) + '. A bigger pool usually makes it easier to sell.');
  more(x => x.h?.count, 1.3, (x, p, q) => 'More wallets hold ' + x.label + ': ' + p.toLocaleString('en-US') + ' against ' + q.toLocaleString('en-US') + '.');
  for (const x of s) if (x.r.unknown) out.push('Some data for ' + x.label + ' did not load, so this comparison is not complete.');
  return out.length ? out : ['We found no big difference in these checks.'];
}
