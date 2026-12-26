// Pure rules for the Same Name Check. No network, no storage.
export const ZYV = 'B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond';
export const isMint = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
/** Accepts a name, a symbol, an address, or a link that holds an address. */
export function cleanQuery(v) {
  let s = String(v || '').trim(); const m = s.match(/(?:token|address|coin|solana|account)\/([1-9A-HJ-NP-Za-km-z]{32,44})(?=[/?#]|$)/); if (m) s = m[1];
  if (/^https?:\/\//i.test(s)) throw Error('Paste the token address itself, or its name.');
  s = s.replace(/^\$+/, '').replace(/[\p{C}\s]+/gu, ' ').trim(); if (s.length < 2) throw Error('Enter a name of at least 2 letters, or a token address.');
  if (s.length > 60) throw Error('This is too long for a token name or address.'); return s;
}
// Letters from other alphabets, and digits, that look like Latin letters.
const LOOK = { а: 'a', в: 'b', с: 'c', е: 'e', н: 'h', к: 'k', м: 'm', о: 'o', р: 'p', т: 't', х: 'x', у: 'y', і: 'i', ѕ: 's', ј: 'j', α: 'a', β: 'b', ε: 'e', η: 'n', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', ζ: 'z', 0: 'o', 1: 'l', 3: 'e', 5: 's' };
const plain = s => String(s || '').normalize('NFKC').toLowerCase().replace(/^\$+/, '').trim();
const letters = s => [...plain(s).normalize('NFD')].filter(c => /[\p{L}\p{N}]/u.test(c)).map(c => LOOK[c] ?? c).join('');
const COMMON = new Set(['the', 'coin', 'token', 'official', 'protocol', 'project', 'finance', 'network', 'solana', 'meme', 'inu', 'dog', 'cat', 'baby', 'community', 'world', 'capital', 'labs', 'just', 'real']);
/** True when one letter was added, removed or changed. */
export function oneOff(a, b) {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}
/** Splits the tokens into the same name and a similar name. The rest is left out. */
export function group(d) {
  const self = d.tokens.find(t => t.mint === d.self) || null, want = [...new Set((self ? [self.symbol, self.name] : [d.q]).map(plain).filter(s => s.length > 1))], bare = [...new Set(want.map(letters).filter(s => s.length > 1))];
  const words = want.flatMap(s => s.split(/[^\p{L}\p{N}]+/u)).filter(w => w.length > 3 && !COMMON.has(w)), first = words[0] ? [letters(words[0])] : [];
  const kind = t => {
    const has = [t.symbol, t.name].map(plain); if (has.some(s => want.includes(s))) return 'same';
    const look = [t.symbol, t.name].map(letters).filter(Boolean); if (look.some(s => bare.includes(s))) return 'similar';
    return look.some(s => bare.some(b => b.length > 2 && (s.startsWith(b) || oneOff(s, b)) || b.length > 3 && s.includes(b)) || first.some(w => s.includes(w))) ? 'similar' : null;
  };
  const same = [], similar = []; for (const t of d.tokens) { if (t === self) continue; const k = kind(t); if (k === 'same') same.push(t); else if (k) similar.push(t); }
  // Anyone can show a large pool, so tokens that Jupiter has no details for come last. Holders count for more than pool size.
  const rank = t => t.listed ? 2 : t.listed === null ? 0 : 1, order = (a, b) => rank(b) - rank(a) || (b.holders || 0) - (a.holders || 0) || (b.liquidity || 0) - (a.liquidity || 0); same.sort(order); similar.sort(order);
  const all = self ? [self, ...same] : same, pick = (list, f) => list.length > 1 ? list.reduce((a, b) => f(b, a) ? b : a) : null;
  const dated = all.filter(t => t.created);
  return { self, same, similar, all, label: self ? self.symbol || self.name : same.find(t => plain(t.symbol) === plain(d.q))?.symbol || d.q, oldest: dated.length === all.length ? pick(dated, (a, b) => a.created < b.created) : null, widest: pick(all.filter(t => t.holders), (a, b) => a.holders > b.holders) };
}
/** A large pool with almost no holders is unusual. */
export const odd = t => t.holders !== null && t.holders < 100 && t.liquidity > 100000;
/** One line and one sentence that sum up the result. */
export function verdict(d, g) {
  const n = g.same.length, tell = 'The same name does not prove that a token is fake. Get the right address from the project’s own website or X account.';
  if (g.self) return n ? { n, tone: 'warn', title: n + ' other token' + (n > 1 ? 's use' : ' uses') + ' this name', text: tell } : { n, tone: 'unknown', title: 'No other token with this exact name found', text: g.similar.length ? 'Some names are close to it. Compare the full address before you buy.' : 'New tokens and tokens that have not traded can be missing. Compare the full address before you buy.' };
  if (n > 1) return { n, tone: 'warn', title: n + ' tokens use this name', text: tell };
  if (n) return { n, tone: 'unknown', title: 'We found 1 token with this name', text: 'It may still not be the one you want. Get the right address from the project’s own website or X account.' };
  return { n, tone: 'unknown', title: 'No token with this exact name found', text: g.similar.length ? 'Some names are close to it. They are listed below.' : 'Check the spelling, or paste the token address.' };
}
export const money = n => n === null ? 'not known' : n >= 1e9 ? '$' + (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? '$' + (n / 1e3).toFixed(1) + 'K' : n >= 1 ? '$' + Math.round(n) : 'under $1';
