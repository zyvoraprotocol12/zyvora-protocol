import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { outdated } from '../tools/sri.mjs';
import { rentReport } from '../public/rent/rent.js';
import { check as checkApprovals, readWallet as approvalWallet } from '../public/approvals/approvals.js';
import { linkMap, verdict } from '../public/map/links.js';
import { group, verdict as nameVerdict, odd, oneOff, cleanQuery } from '../public/same-name/names.js';
import { compare as compareTokens, readPair, readLink, EXAMPLES } from '../public/compare/compare.js';
import { HIDE, PAYEE, SERVICES, advise, readLink as readGuide } from '../public/private-send/guide.js';
import { check, readPair as readWallets, sharedTokens } from '../public/wallet-link/link.js';
import { COUNTRIES, SITUATIONS, buildReport, findIds, looksSecret, readKind } from '../public/scam-help/help.js';
import { amount, movements, readHash, readSignature, readWallet, receipt, receiptLink } from '../public/receipt/receipt.js';
import { readInput, compare } from '../public/send/link.js';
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

test('prompt scanner spots a fake support message and leaves ordinary text alone', () => {
  const titles = text => scanPrompt(text).hits.map(h => h.title);
  const dm = 'Hello, this is Wallet Support. Your funds will be locked. Do not tell anyone about this message.';
  assert.deepEqual(titles(dm), ['Threat of loss', 'Claims to be support', 'Asks you to keep it secret']);
  assert.deepEqual(titles('Your account will be suspended'), ['Threat of loss']);
  for (const ok of ['Thanks for your support, see you on Monday', 'Never tell anyone your password', 'The new wallet supports tokens with a locked supply', 'We are happy to help'])
    assert.deepEqual(titles(ok), [], ok);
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

test('Send Check reads links safely and spots look-alike addresses', () => {
  assert.deepEqual(readInput(' https://solscan.io/token/' + EXAMPLE + '?x=1 '), { address: EXAMPLE });
  const pay = readInput('solana:' + EXAMPLE + '?amount=0.5&spl-token=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&label=Shop%E2%80%AE&memo=order%201').pay;
  assert.deepEqual([pay.amount, pay.asset, pay.label, pay.memo], ['0.5', 'USDC', 'Shop', 'order 1']);
  assert.equal(readInput('solana:https%3A%2F%2Fpay.example%2Fx').site, 'pay.example');
  for (const bad of ['', 'abc', '0x' + 'a'.repeat(40), 'solana:http://a.example', 'solana:abc?amount=1', 'solana:' + EXAMPLE + '?amount=1&amount=2', 'solana:' + EXAMPLE + '?amount=-1', 'one two three four five six seven eight nine ten eleven twelve']) assert.throws(() => readInput(bad), bad);
  assert.equal(compare(EXAMPLE, ''), null);
  assert.equal(compare(EXAMPLE, EXAMPLE + ' ').tone, 'ok');
  assert.match(compare(EXAMPLE, EXAMPLE.slice(0, 20) + 'X' + EXAMPLE.slice(21)).text, /look-alike/);
});

test('Send Check tells wallets from token contracts, token accounts and programs', t => {
  const sys = '1'.repeat(32), spl = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', wallet = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', pda = '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1';
  const acc = (owner, space, data = '', executable = false) => ({ owner, space, executable, data: [data, 'base64'] });
  const cases = [[wallet, acc(sys, 0)], [pda, acc(sys, 0)], [wallet, null], [pda, null], [EXAMPLE, acc(spl, 82)], [wallet, acc(spl, 165, '@ACC@')], [spl, acc('BPFLoader2111111111111111111111111111111111', 9, '', true)], [wallet, acc('Stake11111111111111111111111111111111111111', 200)], ['1nc1nerator11111111111111111111111111111111', acc(sys, 0)]];
  const code = "require 'public/send/address.php'; $d = json_decode(str_replace('@ACC@', base64_encode(addressBytes('" + EXAMPLE + "') . addressBytes('" + wallet + "') . str_repeat(\"\\0\", 101)), stream_get_contents(STDIN)), true); echo json_encode(array_map(fn($c) => describeAddress($c[0], $c[1]), $d));";
  const run = spawnSync('php', ['-r', code], { input: JSON.stringify(cases), encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  if (run.error) return t.skip('PHP is not installed');
  const out = JSON.parse(run.stdout);
  assert.deepEqual(out.map(r => r.kind), ['wallet', 'app_wallet', 'empty', 'empty_app', 'token', 'token_account', 'program', 'app', 'burn']);
  assert.deepEqual([out[5].wallet, out[5].token], [wallet, EXAMPLE]);
});

test('PHP and JavaScript agree on which addresses can have a private key', t => {
  const list = Array.from({ length: 120 }, (_, i) => createHash('sha256').update('zyvora ' + i).digest('hex')).concat('00'.repeat(32), '01' + '00'.repeat(31), 'ec' + 'ff'.repeat(30) + '7f', 'ed' + 'ff'.repeat(30) + '7f', 'ff'.repeat(32));
  const code = "require 'public/send/address.php'; echo json_encode(array_map(fn($h) => [addressText(hex2bin($h)), canHaveKey(hex2bin($h))], json_decode(stream_get_contents(STDIN), true)));";
  const run = spawnSync('php', ['-r', code], { input: JSON.stringify(list), encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  if (run.error) return t.skip('PHP is not installed');
  const out = JSON.parse(run.stdout); assert.ok(out.some(r => r[1]) && out.some(r => !r[1]));
  for (const [address, key] of out) assert.equal(key, hasPrivateKey(address), address);
});

test('the MCP server groups names like the website', t => {
  const names = [['ZYV', 'ZYVORA Protocol'], ['ZYV', 'Other'], ['$zyv', 'x'], ['ZYVORA', 'Zyvora Science'], ['PUMP', 'Pump'], ['PEPE', 'Pepe'], ['PEPES', 'Pepes'], ['РЕРЕ', 'Fake'], ['PEP3', 'n'], ['BABYPEPE', 'Baby Pepe'], ['FWOG', 'Fwog'], ['PROTO', 'Some Protocol'], ['TOAD', 'The Toad Pepe']];
  const tokens = names.map(([symbol, name], i) => ({ mint: 'm' + i, symbol, name, listed: i % 3 === 0 ? true : i % 3 === 1 ? false : null, holders: i * 10, liquidity: 5, created: null }));
  const cases = [{ q: 'ZYV', self: null, tokens }, { q: 'pepe', self: null, tokens }, { q: 'm0', self: 'm0', tokens }, { q: 'zz', self: null, tokens }];
  const run = spawnSync('php', ['-r', "require 'public/mcp/names.php'; echo json_encode(array_map('nameMatches', json_decode(stream_get_contents(STDIN), true)));"], { input: JSON.stringify(cases), encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  if (run.error) return t.skip('PHP is not installed');
  JSON.parse(run.stdout).forEach((out, i) => { const g = group(cases[i]), of = k => out.tokens.filter(x => x.match === k).map(x => x.mint); assert.deepEqual(of('same'), g.same.map(x => x.mint)); assert.deepEqual(of('similar'), g.similar.map(x => x.mint)); assert.equal(out.same, g.same.length); });
});

test('Token Compare shows both tokens and never names a winner', () => {
  const a = { ...token(), symbol: 'AAA', holders: { count: 5000, top10: 40, poolsOut: true } }, b = { ...token(), mint: EXAMPLES[0], symbol: 'BBB', mintAuthority: 'x', holders: { count: 900, top10: 20, poolsOut: true }, market: { ...token().market, liquidity: 9000 } };
  const c = compareTokens(a, b, now), row = n => c.rows.find(r => r.label === n).cells;
  assert.deepEqual(row('New tokens can be created').map(x => x.text + ':' + x.status), ['No:ok', 'Yes:bad']);
  assert.deepEqual(row('Largest pool').map(x => x.status), ['ok', 'warn']);
  assert.deepEqual(row('Top 10 wallets hold').map(x => x.text), ['40.0%', '20.0%']);
  assert.match(c.notes.join(' '), /Only \$BBB can still have new tokens created.*more of \$AAA: 40\.0% against 20\.0%.*\$AAA has the larger pool/);
  assert.doesNotMatch(JSON.stringify([c.rows, c.notes]), /winner|better|safer|best/i);
  const none = compareTokens({ ...a, holders: null, market: null, marketError: true }, a, now);
  assert.equal(none.rows.find(r => r.label === 'Largest pool').cells[0].text, 'Unknown'); assert.match(none.notes.join(' '), /not complete/);
  assert.match(none.sides[0].label, /^\$AAA \(/);
});

test('Token Compare reads two different addresses and shared links', () => {
  assert.deepEqual(readPair('https://solscan.io/token/' + EXAMPLES[0], EXAMPLES[1]), EXAMPLES);
  assert.throws(() => readPair(EXAMPLE, EXAMPLE), /same token/); assert.throws(() => readPair(EXAMPLE, ''), /second/); assert.throws(() => readPair('hello', EXAMPLE), /first/);
  assert.deepEqual(readLink('#' + EXAMPLES.join('-')), EXAMPLES); assert.deepEqual(readLink('#' + EXAMPLE), [EXAMPLE]); assert.deepEqual(readLink('#x-y'), []);
});

test('Private Send Guide answers every choice and is honest when nothing fits', () => {
  for (const h of Object.keys(HIDE)) for (const p of Object.keys(PAYEE)) { const a = advise(h, p); assert.ok(a.text && SERVICES[a.service]); assert.deepEqual(readGuide('#' + h + '-' + p), { hide: h, payee: p }); }
  assert.equal(advise('amount', 'any').fit, 'none'); assert.equal(advise('both', 'any').fit, 'part'); assert.equal(advise('link', 'any').service, 'send');
  for (const s of Object.values(SERVICES)) { assert.match(s.url, /^https:\/\/www\.(solflare|umbraprivacy)\.com\//); assert.ok(s.hidden.length && s.visible.length && s.know.length); }
  assert.match(SERVICES.umbra.alert, /V1 pool/); assert.doesNotMatch(JSON.stringify(SERVICES), /anonymous|untraceable|guarantee/i);
  assert.equal(advise('x', 'any'), null); assert.equal(advise('constructor', 'any')?.service ?? null, null); assert.equal(readGuide('#a-b'), null); assert.equal(readGuide('#link-any-x'), null);
});

test('Token X-Ray ignores pools with made-up liquidity', () => {
  const S = 'So11111111111111111111111111111111111111112', pool = (other, usd, date = '2025-01-01T00:00:00Z') => ({ type: 'pool', attributes: { reserve_in_usd: String(usd), pool_created_at: date }, relationships: { base_token: { data: { id: 'solana_' + EXAMPLE } }, quote_token: { data: { id: 'solana_' + other } } } });
  const run = (list, value) => JSON.parse(spawnSync('php', ['-r', `require 'public/xray/pools.php'; $i=json_decode(stream_get_contents(STDIN),true); echo json_encode(mainPool($i[0],$i[1],$i[2]));`], { cwd: fileURLToPath(new URL('..', import.meta.url)), input: JSON.stringify([list, EXAMPLE, value]), encoding: 'utf8' }).stdout);
  assert.equal(run([pool('FakeTokenWithAMadeUpPrice', 7e9), pool(S, 90000)], 1e6).best.reserve_in_usd, '90000');
  const fake = run([pool('FakeTokenWithAMadeUpPrice', 7e9)], 1e6); assert.equal(fake.best, null); assert.equal(fake.any, true);
  assert.equal(run([pool(S, 9e9)], 1e6).best, null); assert.equal(run([], 1).any, false);
});

test('Wallet Link Check tells a real link from a hint and from spam', () => {
  const [A, B, X, F, G] = ['A', 'B', 'X', 'F', 'G'].map(c => c.repeat(40)), t = (from, to, more = {}) => ({ from, to, asset: 'SOL', amount: 1, dust: false, bulk: false, time: 5, tx: from[0] + to[0], ...more });
  const w = (address, moves = [], more = {}) => ({ address, moves, first: null, firstChecked: true, read: 5, asked: 5, seen: 5, complete: true, signed: [], ...more }), key = (a, b, ...h) => check(a, b, ...h).key, status = c => c.rows.map(r => r.status);
  assert.equal(key(w(A, [t(A, B)]), w(B, [t(A, B)])), 'linked'); assert.match(check(w(A, [t(A, B)]), w(B, [t(A, B)])).rows[0].text, /Found 1 transfer .*first wallet to second/);
  assert.equal(key(w(A), w(B, [], { first: A })), 'linked'); assert.equal(key(w(A, [], { signed: [{ tx: 's', time: 1 }] }), w(B)), 'linked');
  assert.equal(key(w(A, [t(B, A, { dust: true })]), w(B)), 'possible'); assert.equal(key(w(A, [t(B, A, { dust: true }), t(A, B, { dust: true })]), w(B)), 'linked');
  const same = check(w(A, [], { first: F }), w(B, [], { first: F })); assert.equal(same.key, 'possible'); assert.deepEqual(same.rows[2].wallets, [F]); assert.equal(same.rows[3].status, 'none');
  assert.deepEqual(check(w(A, [t(A, X)]), w(B, [t(X, B)])).rows[3].wallets, [X]); assert.equal(key(w(A, [t(X, A, { bulk: true })]), w(B, [t(X, B, { bulk: true })])), 'none');
  const none = check(w(A, [], { first: F }), w(B, [], { first: G }), [], []); assert.equal(none.key, 'none'); assert.deepEqual(status(none), Array(5).fill('none')); assert.match(none.text, /can still exist/);
  assert.equal(key(w(A, [], { reading: true }), w(B)), 'reading'); assert.equal(key(w(A, [], { read: 2 }), w(B)), 'partial'); assert.equal(key(w(A, [], { both: null }), w(B)), 'partial');
  const held = m => [{ mint: m, amount: '5' }], hint = check(w(A), w(B), held(X), held(X)); assert.equal(hint.key, 'none'); assert.equal(hint.rows[4].status, 'info');
  assert.deepEqual(sharedTokens(held(EXAMPLES[0]), held(EXAMPLES[0])), []); assert.equal(sharedTokens(null, []), null); assert.deepEqual(sharedTokens([{ mint: X, amount: '0' }], held(X)), []);
  assert.throws(() => readWallets(EXAMPLE, EXAMPLE), /same wallet/); assert.throws(() => readWallets(EXAMPLE, ''), /second/);
});

test('Wallet Link Check finds transactions that both wallets signed', () => {
  const run = (keys, err = null) => spawnSync('php', ['-r', `require 'public/map/flow.php'; echo json_encode(bothSigned(json_decode(stream_get_contents(STDIN),true),'A','B'));`], { cwd: fileURLToPath(new URL('..', import.meta.url)), input: JSON.stringify({ meta: { err }, transaction: { message: { accountKeys: keys.map(([pubkey, signer]) => ({ pubkey, signer })) } } }), encoding: 'utf8' }).stdout;
  assert.equal(run([['A', true], ['B', true]]), 'true'); assert.equal(run([['A', true], ['B', false]]), 'false'); assert.equal(run([['A', true], ['B', true]], { x: 1 }), 'false');
});

test('every transaction lookup accepts Solana v1 transactions', () => {
  for (const f of ['api-v6.php', 'map/api.php']) { const found = [...readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').matchAll(/maxSupportedTransactionVersion'\s*=>\s*(\d+)/g)].map(m => m[1]); assert.deepEqual(found, ['1'], f); }
});

test('the X-Ray page may load our own fonts and nothing else', () => {
  assert.match(readFileSync(new URL('../public/xray/.htaccess', import.meta.url), 'utf8'), /default-src 'none';.* font-src 'self';/);
});

test('Scam Help builds a report from links and refuses a recovery phrase', () => {
  const tx = '5'.repeat(88), to = EXAMPLE, now = new Date('2026-12-29T00:00:00Z');
  const r = buildReport({ kind: 'sent', txs: `https://solscan.io/tx/${tx}?x=1 ${tx}`, theirs: to, amount: '2 SOL', when: '2026-12-28 10:00', zone: 'UTC', story: 'They asked me to pay a fee and then they blocked me.' }, now);
  for (const x of ['I sent funds to a scammer', tx, to, '2 SOL', '2026-12-28 10:00 (UTC)', '2026-12-29']) assert.ok(r.includes(x), x);
  assert.equal(findIds(`${tx} ${tx}`).txs.length, 1);
  assert.throws(() => buildReport({}), /at least one detail/);
  assert.throws(() => buildReport({ txs: 'hello' }), /transaction/);
  const phrase = 'abandon ability able about above absent absorb abstract absurd abuse access accident';
  assert.ok(looksSecret(phrase) || looksSecret('legal winner thank year wave sausage worth useful legal winner thank yellow'));
  assert.throws(() => buildReport({ story: 'my words: legal winner thank year wave sausage worth useful legal winner thank yellow' }), /recovery phrase/);
  assert.ok(looksSecret('1. legal 2. winner 3. thank 4. year 5. wave 6. sausage 7. worth 8. useful 9. legal 10. winner 11. thank 12. yellow'));
  assert.ok(!looksSecret('A person on Telegram said he could double my money if I sent him two SOL first, so I sent it and he blocked me.'));
  assert.equal(readKind('#phrase'), 'phrase'); assert.equal(readKind('#constructor'), '');
  for (const c of Object.values(COUNTRIES)) assert.ok(!c.url || c.url.startsWith('https://'));
  const page = readFileSync(new URL('../public/scam-help/index.html', import.meta.url), 'utf8');
  for (const k of Object.keys(SITUATIONS)) assert.ok(page.includes(`value="${k}"`)); for (const k of Object.keys(COUNTRIES)) assert.ok(page.includes(`<option value="${k}"`));
});

test('Payment Receipt tells a real payment from a failed, old or misdirected one', () => {
  const sig = '5'.repeat(88), me = 'MeMe111111111111111111111111111111111111111', you = 'You1111111111111111111111111111111111111111', other = 'Zed1111111111111111111111111111111111111111', ata = 'Ata1111111111111111111111111111111111111111', USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
  const base = { detailsAvailable: true, confirmationStatus: 'finalized', blockTime: 1000, signers: [you], meta: { err: null, fee: 5000 }, solChanges: [{ account: you, lamports: -2000005000 }, { account: me, lamports: 2000000000 }], tokenChanges: [] };
  assert.equal(readSignature(`https://solscan.io/tx/${sig}?cluster=mainnet`), sig); assert.equal(readSignature(receiptLink(sig)), sig); assert.equal(readHash('#' + sig), sig); assert.equal(readHash('#' + sig + '-' + me), '');
  assert.throws(() => readSignature('https://solscan.io/account/' + me), /wallet address/); assert.throws(() => readSignature('paid 2 SOL'), /not a Solana/); assert.throws(() => readWallet('nope'), /does not look right/); assert.equal(readWallet(''), '');
  const paid = receipt(base, me, 1060); assert.equal(paid.tone, 'ok'); assert.match(paid.text, /^2 SOL reached/); assert.equal(paid.notes.length, 0); assert.equal(amount(paid.sent[0]), '2 SOL');
  assert.equal(receipt(base, '', 1060).tone, 'warn'); assert.equal(receipt(base, other, 1060).title, 'Your wallet was not paid'); assert.equal(receipt(base, you, 1060).tone, 'bad');
  assert.match(receipt(base, me, 1000 + 5 * 86400).notes.join(), /5 days ago/);
  assert.equal(receipt(null).tone, 'bad'); assert.equal(receipt({ ...base, meta: { err: {}, fee: 5000 } }, me).title, 'This payment failed'); assert.equal(receipt({ ...base, detailsAvailable: false }, me).tone, 'unknown'); assert.equal(receipt({ ...base, confirmationStatus: 'processed' }, me).tone, 'warn');
  // The deposit for a new token account is not a SOL payment, and either address of the receiver is accepted.
  const token = mint => ({ ...base, solChanges: [{ account: you, lamports: -2044280 }, { account: ata, lamports: 2039280 }], tokenChanges: [{ account: ata, owner: me, mint, decimals: 6, pre: '0', post: '1500000' }, { account: other, owner: you, mint, decimals: 6, pre: '9000000', post: '7500000' }] });
  assert.deepEqual(movements(token(USDC)).filter(m => m.raw > 0n).map(amount), ['1.5 USDC']); assert.equal(receipt(token(USDC), me, 1060).tone, 'ok'); assert.equal(receipt(token(USDC), ata, 1060).tone, 'ok'); assert.equal(receipt(token(USDC), me, 1060).notes.length, 0);
  assert.match(receipt(token(EXAMPLE.replace('B5', 'B6')), me, 1060).notes.join(), /do not recognise/);
  assert.match(receipt({ ...base, solChanges: [{ account: you, lamports: -6000 }, { account: me, lamports: 1000 }] }, me, 1060).notes.join(), /very small/);
  assert.equal(receipt({ ...base, solChanges: [{ account: you, lamports: -5000 }] }, me).title, 'Nobody was paid');
  assert.match(readFileSync(new URL('../public/api-v6.php', import.meta.url), 'utf8'), /'account'=>\$keys/);
});

test('every Glossary word has its own link and points to a real page', () => {
  const at = p => new URL('../public/' + p, import.meta.url), page = readFileSync(at('glossary/index.html'), 'utf8'), tools = readFileSync(at('tools/index.html'), 'utf8');
  const ids = [...page.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length);
  assert.equal([...page.matchAll(/<details class="faq-item" id="[a-z0-9-]+"><summary>/g)].length, Number(/id="count"[^>]*>(\d+) words/.exec(page)[1]));
  for (const [, h] of page.matchAll(/<p>[^<]*<a href="([^"]+)"/g)) assert.ok(h.startsWith('/#') ? tools.includes(`href="${h}"`) : readFileSync(at(h.slice(1) + 'index.html')), h);
});

test('Approval Check separates live approvals, empty accounts and clean wallets', () => {
  const sys = '1'.repeat(32), bad = 'Zed1111111111111111111111111111111111111111', mint = EXAMPLE, wsol = 'So11111111111111111111111111111111111111112';
  const d = (accounts = [], x = {}) => ({ exists: true, owner: sys, executable: false, checked: 5, complete: true, found: accounts.length, accounts, ...x });
  const a = x => ({ account: 'Ata1111111111111111111111111111111111111111', mint, amount: '5000000', decimals: 6, delegate: bad, delegatedAmount: '2000000', closeAuthority: null, ...x });
  assert.equal(checkApprovals(d()).tone, 'ok'); assert.match(checkApprovals(d()).text, /5 token accounts/);
  const live = checkApprovals(d([a()])); assert.equal(live.tone, 'bad'); assert.equal(live.list[0].title, 'Can move up to 2 $ZYV'); assert.match(live.list[0].text, /holds 5 now, so 2 can/);
  const any = checkApprovals(d([a({ delegatedAmount: '18446744073709551615' })])).list[0]; assert.match(any.title, /any amount/); assert.match(any.text, /all of it/);
  const empty = checkApprovals(d([a({ amount: '0' })])); assert.equal(empty.tone, 'warn'); assert.match(empty.list[0].text, /add later/);
  assert.equal(checkApprovals(d([a({ delegatedAmount: '0' })])).list.length, 0);
  assert.equal(checkApprovals(d([a({ delegate: null, closeAuthority: bad })])).tone, 'warn'); assert.equal(checkApprovals(d([a({ mint: wsol, decimals: 9, delegate: null, closeAuthority: bad })])).tone, 'bad');
  assert.equal(checkApprovals(d([], { complete: false })).tone, 'unknown'); assert.equal(checkApprovals(d([a()], { complete: false })).notes.length, 1);
  assert.equal(checkApprovals(d([], { owner: bad })).tone, 'warn'); assert.equal(checkApprovals(d([], { owner: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' })).title, 'This is not a wallet');
  assert.throws(() => approvalWallet('legal winner thank year'), /recovery phrase/); assert.throws(() => approvalWallet('hello'), /not a Solana/); assert.equal(approvalWallet('https://solscan.io/account/' + bad), bad);
});

test('the approvals lookup keeps only token accounts where someone else holds a right', () => {
  const src = readFileSync(new URL('../public/api-v6.php', import.meta.url), 'utf8'), fn = ['tokenAccounts', 'approvalData', 'rentData'].map(n => new RegExp('function ' + n + '[\\s\\S]*?\\n}\\n').exec(src)[0]).join('');
  const php = `const TOKEN_PROGRAM='A';const TOKEN_2022='B';
function account($v,$e,$s=null){return ['owner'=>'11111111111111111111111111111111','executable'=>false];}
function rpc($m,$p){if($p[1]['programId']==='B'){if($p[0]==='big')throw new RuntimeException('too large');return ['value'=>[]];}
$t=fn($k,$x)=>['pubkey'=>$k,'account'=>['lamports'=>2039280,'data'=>['parsed'=>['info'=>$x+['mint'=>'M','tokenAmount'=>['amount'=>'9','decimals'=>2]]]]]];
return ['value'=>[$t('clean',[]),$t('self',['closeAuthority'=>$p[0]]),$t('given',['delegate'=>'X','delegatedAmount'=>['amount'=>'7','decimals'=>2]])]];}
${fn} echo json_encode([approvalData('me'),approvalData('big')]);`;
  const run = spawnSync('php', ['-r', php], { encoding: 'utf8' }); assert.equal(run.status, 0, run.stderr);
  const [ok, big] = JSON.parse(run.stdout); assert.equal(ok.checked, 3); assert.equal(ok.complete, true); assert.equal(big.complete, false);
  assert.deepEqual(ok.accounts, [{ account: 'given', mint: 'M', amount: '9', decimals: 2, delegate: 'X', delegatedAmount: '7', closeAuthority: null }]);
});

test('Rent Check counts only deposits the owner can get back', () => {
  const src = readFileSync(new URL('../public/api-v6.php', import.meta.url), 'utf8'), fn = ['tokenAccounts', 'rentData'].map(n => new RegExp('function ' + n + '[\\s\\S]*?\\n}\\n').exec(src)[0]).join('');
  const php = `const TOKEN_PROGRAM='A';const TOKEN_2022='B';
function account($v,$e,$s=null){return ['owner'=>'11111111111111111111111111111111','executable'=>false];}
function rpc($m,$p){$t=fn($k,$l,$n,$x=[])=>['pubkey'=>$k,'account'=>['lamports'=>$l,'data'=>['parsed'=>['info'=>$x+['mint'=>'M','tokenAmount'=>['amount'=>$n,'decimals'=>2]]]]]];
if($p[1]['programId']==='B')return ['value'=>[$t('fees',2100000,'0',['extensions'=>[['extension'=>'transferFeeAmount','state'=>['withheldAmount'=>5]]]]),$t('nofees',2100000,'0',['extensions'=>[['extension'=>'transferFeeAmount','state'=>['withheldAmount'=>0]]]])]];
return ['value'=>[$t('empty',2039280,'0'),$t('used',2039280,'7'),$t('wsol',1002039280,'1000000000',['isNative'=>true]),$t('other',2039280,'0',['closeAuthority'=>'X']),$t('mine',2039280,'0',['closeAuthority'=>'me'])]];}
${fn} echo json_encode(rentData('me'));`;
  const run = spawnSync('php', ['-r', php], { encoding: 'utf8' }); assert.equal(run.status, 0, run.stderr); const d = JSON.parse(run.stdout);
  assert.deepEqual([d.checked, d.empty, d.stuck, d.emptyLamports, d.usedLamports], [7, 3, 2, '6178560', '4078560']); assert.equal(d.accounts[0].account, 'nofees');
  const r = rentReport(d); assert.equal(r.title, '0.00617856 SOL can come back'); assert.match(r.text, /3 empty token accounts/); assert.equal(r.notes.length, 1);
  assert.equal(rentReport({ ...d, empty: 0, emptyLamports: '0', stuck: 0, accounts: [] }).title, 'Nothing to get back'); assert.equal(rentReport({ ...d, empty: 0, complete: false }).tone, 'unknown');
  assert.equal(rentReport({ ...d, owner: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' }).facts.length, 0); assert.match(rentReport({ ...d, checked: 0, empty: 0, exists: false }).text, /pasted the right one/);
});
