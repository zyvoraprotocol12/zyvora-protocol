// Pure rules for Wallet Link Check. No network, no storage. Transfers are sorted by the Link Map rules, so both tools agree.
import { NAMES, amount, cleanAddress, linkMap, short } from '../map/links.js?v=4';
export function readPair(a, b) {
  const one = (v, n) => { if (!String(v || '').trim()) throw Object.assign(Error('Paste the ' + n + ' wallet address.'), { box: n }); try { return cleanAddress(v); } catch { throw Object.assign(Error('The ' + n + ' box needs a Solana wallet address or an explorer link.'), { box: n }); } };
  const x = one(a, 'first'), y = one(b, 'second');
  if (x === y) throw Object.assign(Error('Both boxes have the same wallet. Paste a different one in the second box.'), { box: 'second' });
  return [x, y];
}
// Very common tokens. Holding the same one says nothing about who owns a wallet.
const COMMON = new Set([...Object.keys(NAMES).filter(a => NAMES[a] !== '$ZYV'), 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs']);
export const sharedTokens = (a, b) => { if (!a || !b) return null; const held = t => t.filter(x => x.amount !== '0').map(x => x.mint), have = new Set(held(b)); return [...new Set(held(a))].filter(m => have.has(m) && !COMMON.has(m)); };
const asset = m => amount(m.amount) + ' ' + (NAMES[m.asset] || 'of token ' + short(m.asset));
/** Compares two looked-up wallets. holdA and holdB are their token lists, or null when they did not load. */
export function check(a, b, holdA = null, holdB = null) {
  const A = linkMap(a), B = linkMap(b), all = new Map(), reading = !!(a.reading || b.reading), missed = !reading && (a.read < a.asked || b.read < b.asked);
  for (const m of [...a.moves, ...b.moves]) if ([m.from, m.to].includes(a.address) && [m.from, m.to].includes(b.address)) all.set([m.tx, m.from, m.asset, m.amount].join(), m);
  const moves = [...all.values()].sort((x, y) => y.time - x.time), real = moves.filter(m => !m.dust && !m.bulk && NAMES[m.asset]), ways = new Set(moves.map(m => m.from)).size;
  const signed = a.signed || [], gave = a.first === b.address || b.first === a.address, direct = real.length > 0 || ways === 2 || gave;
  const funder = a.first && a.first === b.first ? a.first : null, theirs = new Map(B.links.map(w => [w.id, w]));
  const shared = A.links.filter(w => theirs.has(w.id) && ![a.address, b.address, funder].includes(w.id)).map(w => ({ id: w.id, txs: [a, b].map(d => d.moves.find(m => m.from === w.id || m.to === w.id)?.tx).filter(Boolean) }));
  const tokens = sharedTokens(holdA, holdB), n = (k, one, many = one + 's') => k + ' ' + (k === 1 ? one : many), wait = 'Still reading transactions.';
  const row = (title, status, text, more = {}) => ({ title, status, text, txs: [], wallets: [], tokens: [], ...more }), none = (title, text) => row(title, reading ? 'wait' : 'none', reading ? wait : text);
  const rows = [
    direct ? row('Direct transfers', 'bad', (moves.length ? 'Found ' + n(moves.length, 'transfer') + ' between them. Newest: ' + asset(moves[0]) + (moves[0].from === a.address ? ', first wallet to second.' : ', second wallet to first.') : '') + (gave ? (moves.length ? ' ' : '') + 'The ' + (a.first === b.address ? 'second wallet sent the first one' : 'first wallet sent the second one') + ' its first SOL.' : ''), { txs: moves.slice(0, 3).map(m => m.tx) })
      : moves.length ? row('Direct transfers', 'warn', 'Only ' + (moves.length === 1 ? 'a tiny or unknown transfer, sent' : 'tiny or unknown transfers, sent') + ' one way. Anyone can do that, so it proves little.', { txs: moves.slice(0, 3).map(m => m.tx) })
      : none('Direct transfers', 'We found no transfer between them.'),
    signed.length ? row('Signed together', 'bad', 'Both wallets signed the same transaction' + (signed.length > 1 ? ', ' + signed.length + ' times' : '') + '. This happens when one person uses both, or when two people trade.', { txs: signed.slice(0, 3).map(s => s.tx) }) : none('Signed together', 'We found no transaction that both wallets signed.'),
    funder ? row('First SOL', 'warn', 'The same wallet sent both their first SOL. If it is an exchange, this link is much weaker.', { wallets: [funder] })
      : a.firstChecked && b.firstChecked && a.first && b.first ? row('First SOL', 'none', 'Different wallets sent their first SOL.')
      : reading ? row('First SOL', 'wait', wait) : row('First SOL', 'unknown', a.complete === false || b.complete === false ? 'One of the wallets is too active for us to find who funded it first.' : 'We could not see who funded both wallets first.'),
    shared.length ? row('Wallets in common', 'warn', 'Both dealt with ' + (shared.length > 1 ? shared.length + ' of the same wallets' : 'the same wallet') + '. It can be an exchange or a shared contact.', { wallets: shared.slice(0, 5).map(w => w.id), txs: shared.length === 1 ? shared[0].txs : [] }) : none('Wallets in common', 'We found no other wallet that both dealt with.'),
    tokens === null ? row('Tokens in common', reading && (holdA === null || holdB === null) ? 'wait' : 'unknown', reading ? 'Reading token lists.' : 'The token lists did not load.')
      : tokens.length ? row('Tokens in common', 'info', 'Both hold ' + n(tokens.length, 'less common token') + ' at the same time. Anyone can send tokens to a wallet, so this alone does not change the result.', { tokens: tokens.slice(0, 5) }) : row('Tokens in common', 'none', 'No less common token is held by both.')
  ];
  const strong = direct || signed.length > 0, weak = !!funder || shared.length > 0 || moves.length > 0, partial = missed || a.both === null;
  const v = strong ? { key: 'linked', tone: 'bad', title: 'These wallets are linked', text: 'They appear together on the public record, so anyone can connect them. It does not prove that one person owns both.' }
    : weak ? { key: 'possible', tone: 'warn', title: 'Possible link', text: 'Someone who studies both wallets could connect them. This is a hint, not proof.' }
    : reading ? { key: 'reading', tone: 'unknown', title: 'No link found so far', text: 'We are still reading older transactions. This page updates by itself.' }
    : partial ? { key: 'partial', tone: 'unknown', title: 'No link found, but data is missing', text: 'Some public data did not load. Please try again in a minute.' }
    : { key: 'none', tone: 'unknown', title: 'No link found', text: 'We found nothing that connects them in the data we read. We do not read everything, so a link can still exist.' };
  return { ...v, rows, reading, partial, funder };
}
