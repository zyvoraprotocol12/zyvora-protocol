// Pure rules. No network, no storage. Tested in isolation.
export const EXAMPLE = 'B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond';
// Regulated stablecoins whose issuers openly keep mint and freeze powers: USDC, USDT, PYUSD.
const ISSUED = new Set(['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo']);
export function cleanMint(v) {
  let s = String(v || '').trim();
  const m = s.match(/(?:token|address|coin|account)\/([1-9A-HJ-NP-Za-km-z]{32,44})(?=[/?#]|$)/); if (m) s = m[1];
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) throw Error('Paste a Solana token address, or a Solscan or Solana Explorer token link.');
  return s;
}
export const cleanText = (v, n) => { const t = [...String(v || '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\p{M}{3,}/gu, '').trim()]; return t.length > n ? t.slice(0, n - 1).join('') + '…' : t.join(''); };
export const usd = n => n == null ? 'Unknown' : '$' + (n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n >= 1 ? n.toFixed(2) : n === 0 ? '0' : n < 1e-12 ? '<0.000000000001' : n.toFixed(Math.min(12, 3 - Math.floor(Math.log10(n)))));
export const pct = n => n == null ? 'Unknown' : Math.abs(n) < 0.05 ? '0.0%' : (n > 0 ? '+' : '') + n.toFixed(1) + '%';
export const age = (t, now) => { if (!t) return 'Unknown'; const h = Math.max(0, (now - t) / 3600); return h < 1 ? 'Under 1 hour' : h < 48 ? Math.floor(h) + (h < 2 ? ' hour' : ' hours') : Math.floor(h / 24) + ' days'; };
export const established = d => ISSUED.has(d.mint) || (d.holders?.count || 0) >= 20000;
/** status: bad | warn | ok | unknown */
export function analyse(d, now = Date.now() / 1000) {
  const c = [], add = (status, title, text) => c.push({ status, title, text }), has = e => d.extensions.includes(e), m = d.market, h = d.holders, issued = ISSUED.has(d.mint), power = issued ? 'warn' : 'bad', why = ' The issuer keeps this power, as regulated stablecoins usually do.';
  d.mintAuthority ? add(power, 'More tokens can be created', 'Someone still controls the supply.' + (issued ? why : ' For a memecoin this is a red flag.')) : add('ok', 'No new tokens can be created', 'The mint authority is removed.');
  d.freezeAuthority ? add(power, 'Your tokens can be frozen', 'Someone can stop your wallet from sending or selling this token.' + (issued ? why : '')) : add('ok', 'Your tokens cannot be frozen', 'The freeze authority is removed.');
  if (has('permanentDelegate')) add(power, 'Someone can take tokens from any wallet', 'A permanent delegate can move or burn tokens without the holder’s approval.' + (issued ? why : ''));
  if (has('pausableConfig')) add(power, 'All transfers can be paused', 'While paused, nobody can send or sell.' + (issued ? why : ''));
  if (has('nonTransferable')) add('bad', 'This token cannot be sold', 'It is marked as non-transferable.');
  if (has('defaultAccountState')) add('bad', 'New holders start frozen', 'A new wallet cannot trade until someone approves it.');
  if (has('transferFeeConfig')) { const f = (d.feeBps || 0) / 100; add(f >= 10 ? 'bad' : 'warn', f ? f + '% fee on every transfer' : 'A transfer fee can be added', f ? 'This is taken each time the token moves.' : 'The fee is 0% now, but someone can raise it.'); }
  if (!h || h.top10 == null) add('unknown', 'Holder data is not available', 'We could not check whether a few wallets own most of the supply.');
  else { const t = Math.min(100, h.top10).toFixed(1); const who = h.poolsOut ? 'wallets' : 'addresses', about = !h.poolsOut ? 'This can include trading pools and launch curves.' : 'Known trading pools and launch curves are not counted.' + (h.pools ? ' They hold ' + h.pools.toFixed(1) + '%.' : ''); add(h.top10 >= 50 ? 'warn' : 'ok', 'Top 10 ' + who + ' hold ' + t + '%', (h.top10 >= 50 ? 'If they sell, the price can fall quickly. ' : '') + about); }
  if (!m) add('unknown', d.marketError ? 'Market data did not load' : 'No market was found', d.marketError ? 'Liquidity and age were not checked. Try again shortly.' : 'We found no trading pool, so you may not be able to sell.');
  else {
    const l = m.pools ? m.liquidity : null;
    l == null ? add('unknown', 'Liquidity is not available', 'We could not check how easy it is to sell.') : add(l < 1000 ? 'bad' : l < 20000 ? 'warn' : 'ok', 'Largest pool: ' + usd(l), l < 20000 ? 'Low liquidity. Even a small sale can move the price a lot.' : 'Bigger pools make it easier to sell.');
    // Only the current top pools are visible, so an established token can look new. Skip the age check then.
    if (m.firstPool && !established(d)) { const days = (now - m.firstPool) / 86400; add(days < 7 ? 'warn' : 'ok', 'Main pools are ' + age(m.firstPool, now).toLowerCase() + ' old', days < 7 ? 'This looks like a very new token, which carries extra risk.' : 'The token itself may be older.'); }
    if (m.curve != null) add('warn', 'Still on its launch curve (' + m.curve.toFixed(0) + '%)', 'It has not moved to a regular trading pool yet.');
  }
  const p = [], pa = (status, title, text) => p.push({ status, title, text });
  has('confidentialTransferMint') ? pa('ok', 'Amounts can be hidden', 'This token supports confidential transfers. Wallet addresses still stay public.') : pa('warn', 'Every trade is public', 'Anyone can see which wallet bought, when and how much.');
  if (has('transferHook')) pa('warn', 'Extra code runs on every transfer', 'A transfer hook can see each transfer, and may block it.');
  pa('warn', h?.count ? h.count.toLocaleString('en-US') + ' holders are visible' : 'Holders are visible', 'Holding this token links your wallet to it for anyone to see.');
  const bad = c.filter(x => x.status === 'bad').length, warn = c.filter(x => x.status === 'warn').length, unknown = c.filter(x => x.status === 'unknown').length;
  const level = bad ? 'Red flags found' : issued ? 'Issuer controlled' : warn ? 'Caution' : unknown ? 'Incomplete check' : 'No major flags found';
  return { checks: c, privacy: p, bad, warn, unknown, level, tone: bad ? 'bad' : warn ? 'warn' : unknown ? 'unknown' : 'ok' };
}
