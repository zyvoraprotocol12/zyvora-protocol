import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { outdated } from '../tools/sri.mjs';
import { linkMap, verdict } from '../public/map/links.js';
import { group, verdict as nameVerdict, odd, oneOff, cleanQuery } from '../public/same-name/names.js';
import { encrypt, decrypt, verifyProof } from '../public/crypto.js';
import { newIdentity, prove, newChallenge, challengeExpiry, useChallenge, openChallenges, CHALLENGE_SECONDS } from '../public/identity-v1.js';
import { randomSecret, sealRelay, openRelay } from '../public/relay-v4.js';
import { analyse, cleanMint, EXAMPLE } from '../public/xray/report.js';
import { walletReport, scanPrompt, redact } from '../public/toolkit-v1.js';
import { privacyScore } from '../public/score-card-v1.js';
import { hasPrivateKey, quantumReport } from '../public/quantum-v1.js';

const now = 1800000000;
const token = extra => ({ mint: EXAMPLE, extensions: [], mintAuthority: null, freezeAuthority: null, holders: { count: 5000, top10: 20 }, market: { pools: true, liquidity: 90000, firstPool: now - 60 * 86400, curve: null }, ...extra });

test('vault note opens only with the right passphrase', async () => {
  const sealed = await encrypt('private note', 'correct horse battery', 'note');
  assert.ok(!sealed.includes('private note'));
  assert.equal(await decrypt(sealed, 'correct horse battery', 'note'), 'private note');
  await assert.rejects(decrypt(sealed, 'a different passphrase', 'note'));
});

test('room message opens only with the room key', async () => {
  const room = randomSecret(), key = randomSecret();
  const sealed = await sealRelay('hello', room, key);
  assert.equal(await openRelay(sealed, room, key), 'hello');
  await assert.rejects(openRelay(sealed, room, randomSecret()));
});

test('a changed, borrowed or old identity proof is refused', async () => {
  const p = JSON.parse(await prove(newIdentity(), 'c')), check = x => verifyProof(JSON.stringify({ ...p, ...x }), 'c').catch(() => false);
  assert.equal(await check({}), true);
  assert.equal(await check({ publicKey: newIdentity().publicKey }), false);
  for (const k of ['publicKey', 'commitment', 'response']) for (const v of ['0', '1', '2', 'f'.repeat(512), '-1', '', null]) assert.equal(await check({ [k]: v }), false);
  assert.equal(await check({ context: 'other' }), false);
  await assert.rejects(verifyProof(JSON.stringify({ ...p, version: 2 }), 'c'), /older version/);
});

test('identity proof is tied to its challenge', async () => {
  const identity = newIdentity(), proof = await prove(identity, 'challenge-1'), p = JSON.parse(proof);
  assert.equal(p.version, 3); assert.equal(p.publicKey, identity.publicKey); assert.ok(!proof.includes(identity.secret));
  assert.equal(await verifyProof(proof, 'challenge-1'), true);
  await assert.rejects(async () => { if (!await verifyProof(proof, 'challenge-2')) throw Error('invalid'); });
});

test('Token X-Ray flags mint and freeze powers', () => {
  assert.equal(analyse(token(), now).level, 'No major flags found');
  assert.equal(analyse(token({ mintAuthority: 'x' }), now).level, 'Red flags found');
  assert.equal(analyse(token({ freezeAuthority: 'x' }), now).level, 'Red flags found');
  assert.equal(analyse(token({ holders: null }), now).level, 'Incomplete check');
  assert.equal(cleanMint('https://solscan.io/token/' + EXAMPLE), EXAMPLE);
  assert.throws(() => cleanMint('not an address'));
});

test('privacy score falls as a wallet reveals more', () => {
  const score = d => privacyScore(walletReport(d, now), d);
  const quiet = { signatures: [], tokens: [], lamports: 0 };
  const busy = { signatures: Array.from({ length: 50 }, (_, i) => ({ blockTime: now - i * 60 })), tokens: Array.from({ length: 30 }, (_, i) => ({ mint: 'm' + i, amount: '5', decimals: 0 })), lamports: 2e10 };
  assert.equal(score(quiet).score, 100);
  assert.equal(score(busy).score, 0);
  assert.equal(score({ ...quiet, tokens: null }).partial, true);
});

test('prompt scanner finds a seed phrase request and hides credentials', () => {
  assert.equal(scanPrompt('Please enter your seed phrase to continue').level, 'High');
  assert.ok(!redact('password=hunter2222').includes('hunter2222'));
});

test('quantum check tells key addresses from program addresses', () => {
  assert.equal(hasPrivateKey('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'), true);
  assert.equal(hasPrivateKey('5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1'), false);
  assert.equal(quantumReport('5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1', 'seed').type, 'program');
  assert.equal(quantumReport('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', 'seed').type, 'seed');
  assert.throws(() => quantumReport('abc', 'seed'));
});

test('PHP score API gives the same score as the website', t => {
  const cases = [[0, 0, 0], [12, 3, 2e9], [50, 14, 3e10]].map(([n, h, lamports]) => ({ lamports, tokensComplete: true, tokens: Array.from({ length: h }, (_, i) => ({ mint: 'm' + i, amount: '5', decimals: 0 })), signatures: Array.from({ length: n }, (_, i) => ({ blockTime: now - i * 5000 })) }));
  const code = "require 'public/score-v1.php'; echo json_encode(array_map(fn($d) => privacyReport($d, " + now + ".0)['score'], json_decode(stream_get_contents(STDIN), true)));";
  const run = spawnSync('php', ['-r', code], { input: JSON.stringify(cases), encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  if (run.error) return t.skip('PHP is not installed');
  assert.deepEqual(JSON.parse(run.stdout), cases.map(d => privacyScore(walletReport(d, now), d).score));
});

test('script integrity hashes match the files', () => assert.deepEqual(outdated(), []));

test('page scripts come from this site only and the policy blocks the rest', () => {
  const policy = readFileSync(new URL('../public/.htaccess', import.meta.url), 'utf8');
  assert.match(policy, /Content-Security-Policy "default-src 'self'; script-src 'self';/);
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /<script[^>]+src="(?:https?:)?\/\//);
});

test('the tools page is its own page and lists every dashboard tool', () => {
  const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), title = h => /<title>([^<]+)/.exec(h)[1];
  const page = read('tools/index.html'), ids = [...read('app-v9.js').matchAll(/^ ?\[?\s*\['([a-z-]+)','[A-Z]/gm)].map(m => m[1]);
  assert.notEqual(title(page), title(read('index.html')));
  assert.equal(ids.length, 11);
  for (const id of ids) assert.ok(page.includes(`href="/#${id}"`), id);
});

test('an identity challenge expires and works only once', async () => {
  const c = newChallenge('ab'.repeat(16)), end = challengeExpiry(c), list = { [c]: { end, used: false } };
  assert.equal(await verifyProof(await prove(newIdentity(), c), c), true);
  assert.equal(useChallenge(list, c), 'fresh');
  assert.throws(() => useChallenge(list, c), /already used/);
  assert.equal(useChallenge({}, c), 'unknown');
  assert.equal(useChallenge({}, 'free text'), 'unknown');
  assert.throws(() => challengeExpiry(c, end), /expired/);
  assert.throws(() => useChallenge(list, c, end + 1), /expired/);
  assert.throws(() => challengeExpiry(newChallenge('ab'.repeat(16), end + 9 * CHALLENGE_SECONDS)), /wrong expiry/);
  await assert.rejects(prove(newIdentity(), newChallenge('ab'.repeat(16), 1700000000)), /expired/);
  assert.deepEqual(openChallenges(list, end), {});
});

test('Link Map counts real transfers, not spam', () => {
  const [A, X, S, F] = ['A', 'X', 'S', 'F'].map(c => c.repeat(40)), t = (from, to, asset = 'SOL', more = {}) => ({ from, to, asset, amount: 1, dust: false, bulk: false, time: 5, tx: 's', ...more });
  const a = linkMap({ address: A, first: F, moves: [t(A, X), t(X, A), t(S, A, 'SOL', { dust: true }), t(S, A, 'Unknown'.padEnd(40, 'k'))] });
  assert.deepEqual(a.links.map(w => w.id), [F, X]); assert.deepEqual(a.spam.map(w => w.id), [S]); assert.equal(a.links[1].n, 2);
  assert.equal(verdict({ read: 3, asked: 3 }, a).title, 'Went to 1 wallet, came from 2 wallets');
  assert.match(verdict({ read: 3, asked: 3, apps: 3 }, linkMap({ address: A, first: null, moves: [] })).text, /mostly trades/);
});

test('Link Map reads transfers and ignores trades and failed transactions', () => {
  const code = `require 'public/map/flow.php'; [$t,$me]=json_decode(stream_get_contents(STDIN),true); echo json_encode([walletMoves($t,$me), firstFunder($t,$me)]);`;
  const run = (tx, me) => JSON.parse(spawnSync('php', ['-r', code], { cwd: fileURLToPath(new URL('..', import.meta.url)), input: JSON.stringify([tx, me]) }).stdout.toString());
  const sys = '1'.repeat(32), pay = (source, destination, lamports) => ({ programId: sys, parsed: { type: 'transfer', info: { source, destination, lamports } } }), tx = (instructions, err = null) => ({ meta: { err }, transaction: { message: { accountKeys: [], instructions } } });
  const [ok, funder] = run(tx([pay('P', 'Q', 2e9)]), 'Q');
  assert.equal(ok.kind, 'transfer'); assert.equal(ok.moves[0].from, 'P'); assert.equal(ok.moves[0].amount, 2); assert.equal(funder, 'P');
  assert.equal(run(tx([{ programId: 'Swap' }, pay('P', 'Q', 2e9)]), 'P')[0].kind, 'app');
  assert.equal(run(tx([pay('P', 'Q', 2e9), { programId: 'L2TExMFKdjpN9kozasaurPirfHy9P8sbXoAN1qA3S95' }]), 'P')[0].kind, 'transfer');
  assert.deepEqual(run(tx([pay('P', 'Q', 2e9)], { x: 1 }), 'Q'), [{ kind: 'failed', moves: [] }, null]);
  assert.equal(run(tx([pay('P', 'Q', 1)]), 'Q')[0].moves[0].dust, true);
  assert.equal(run(tx(['a', 'b', 'c', 'd', 'Q'].map(x => pay('P', x, 2e9))), 'Q')[0].moves[0].bulk, true);
});

test('Same Name Check separates the same name from similar ones', () => {
  const t = (mint, symbol, name, liquidity = 10, created = 100) => ({ mint, symbol, name, liquidity, created, holders: liquidity, listed: false });
  const tokens = [t('A', 'ZYV', 'ZYVORA Protocol', 5, 90), t('B', '$zyv', 'Other', 50), t('C', 'ZYVORA', 'Zyvora Science'), t('D', 'BONK', 'Bonk'), t('E', 'ZYVO', 'ZYVO')];
  const g = group({ q: 'A', self: 'A', tokens });
  assert.deepEqual(g.same.map(x => x.mint), ['B']); assert.deepEqual(g.similar.map(x => x.mint).sort(), ['C', 'E']); assert.equal(g.oldest.mint, 'A'); assert.equal(g.widest.mint, 'B');
  assert.equal(nameVerdict({}, g).title, '1 other token uses this name');
  const p = group({ q: 'pepe', self: null, tokens: [t('A', 'PEPE', 'Pepe'), t('B', 'РЕРЕ', 'x'), t('C', 'P3PE', 'x'), t('D', 'PEPE++', 'Pepe++'), t('E', 'TOAD', 'The Toad Pepe'), t('F', 'DOGE', 'Doge')] });
  assert.deepEqual(p.same.map(x => x.mint), ['A']); assert.deepEqual(p.similar.map(x => x.mint), ['B', 'C', 'D', 'E']);
  const r = group({ q: 'pepe', self: null, tokens: [{ ...t('A', 'PEPE', 'Pepe', 9e6), listed: null, holders: null }, { ...t('B', 'PEPE', 'Pepe', 50), listed: true }, t('C', 'PEPE', 'Pepe', 90)] });
  assert.deepEqual(r.same.map(x => x.mint), ['B', 'C', 'A']); assert.equal(r.widest.mint, 'C'); assert.equal(odd({ holders: 40, liquidity: 3e6 }), true); assert.equal(odd({ holders: null, liquidity: 3e6 }), false);
  assert.equal(oneOff('pepe', 'peppe'), true); assert.equal(oneOff('pepe', 'papa'), false);
  assert.equal(cleanQuery(' $PEPE '), 'PEPE'); assert.equal(cleanQuery('https://solscan.io/token/' + EXAMPLE + '?x=1'), EXAMPLE); assert.throws(() => cleanQuery('a'), /at least 2/); assert.throws(() => cleanQuery('https://example.com/x'), /address itself/);
});

test('Token X-Ray leaves trading pools out of the top holders', () => {
  const run = r => JSON.parse(spawnSync('php', ['-r', `require 'public/xray/holders.php'; echo json_encode(holderList(json_decode(stream_get_contents(STDIN),true)));`], { cwd: fileURLToPath(new URL('..', import.meta.url)), input: JSON.stringify(r) }).stdout.toString());
  const id = c => c.repeat(40), h = (address, owner, pct) => ({ address: id(address), owner: id(owner), pct });
  const r = run({ topHolders: [h('a', 'P', 42), h('b', 'V', 9), h('c', 'M', 8), h('d', 'W', 4), h('e', 'W', 1), h('f', 'C', 3), h('g', 'L', 2)], knownAccounts: { [id('P')]: { type: 'AMM' }, [id('b')]: { type: 'AMM' }, [id('C')]: { type: 'CREATOR' }, [id('L')]: { type: 'LOCKER' } }, markets: [{ pubkey: id('M') }] });
  assert.equal(r.pools, 59); assert.equal(r.top10, 10); assert.deepEqual(r.top.map(w => [w.owner[0], w.pct, w.tag]), [['W', 5, null], ['C', 3, 'creator'], ['L', 2, 'locked']]);
  const many = run({ topHolders: Array.from({ length: 20 }, (_, i) => h('123456789ABCDEFGHJKL'[i], 'abcdefghijkmnopqrstu'[i], 2)), knownAccounts: Object.fromEntries([...'abcdefghijkmno'].map(c => [id(c), { type: 'AMM' }])) });
  assert.equal(many.top.length, 6); assert.equal(many.top10, null); assert.equal(run({ topHolders: [] }), null);
  const line = x => analyse(token({ holders: { count: 50, ...x } }), now).checks.find(c => c.title.startsWith('Top 10'));
  assert.match(line({ top10: 33.5, poolsOut: true, pools: 42.7 }).text, /not counted. They hold 42.7%/); assert.match(line({ top10: 73, poolsOut: false }).text, /can include trading pools/);
});
