<?php
declare(strict_types=1);
// Link Map and Wallet Link Check. Read-only. Looks up public transfers of one wallet. Addresses are not logged, cached or stored.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');
require __DIR__ . '/flow.php';
const PUBLIC_RPC = 'https://api.mainnet-beta.solana.com';
// Optional private endpoint, kept in one line in a file outside the public folder. Never print or log it.
$own = trim((string)@file_get_contents(dirname((string)($_SERVER['DOCUMENT_ROOT'] ?? '')) . '/zyvora-rpc.txt', false, null, 0, 300));
define('OWN_RPC', preg_match('~^https://[a-z0-9.-]+\.chainstack\.com/[A-Za-z0-9/_-]{8,}$~D', $own) === 1);
define('RPC_URL', OWN_RPC ? $own : PUBLIC_RPC);
// How many transactions may be read in how many seconds, by all visitors together. The public network counts refused calls too.
define('PER_WINDOW', OWN_RPC ? 4 : 9); define('WINDOW', OWN_RPC ? 1.05 : 10.6);
// The first answer reads only a few transactions so it is quick. The page then asks for the rest, which leaves room for other maps.
define('FIRST', OWN_RPC ? 14 : 6); define('REST_LIMIT', OWN_RPC ? 4 : 6);
define('NEWEST', OWN_RPC ? 60 : 20); define('OLDEST', 4); define('BOTH', 8);
function reply(int $status, array $body): void { http_response_code($status); echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); reply(405, ['error' => 'Use POST.']); }
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) reply(415, ['error' => 'JSON request body required.']);
$input = json_decode((string)file_get_contents('php://input', false, null, 0, 2048), true);
$address = is_array($input) ? ($input['address'] ?? '') : '';
$more = is_array($input) ? ($input['more'] ?? null) : null;
// Wallet Link Check also sends the second wallet, so transactions that name both wallets are read first.
$with = is_array($input) ? ($input['with'] ?? null) : null;
function base58Valid(string $s): bool {
    if (!preg_match('/^[1-9A-HJ-NP-Za-km-z]{32,44}$/D', $s)) return false;
    $abc = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; $bytes = [];
    for ($i = 0; $i < strlen($s); $i++) {
        $carry = strpos($abc, $s[$i]);
        for ($j = 0; $j < count($bytes); $j++) { $carry += $bytes[$j] * 58; $bytes[$j] = $carry & 255; $carry >>= 8; }
        while ($carry > 0) { $bytes[] = $carry & 255; $carry >>= 8; }
    }
    return strlen($s) - strlen(ltrim($s, '1')) + count($bytes) === 32;
}
if (!is_string($address) || !base58Valid($address)) reply(400, ['error' => 'Enter a valid Solana wallet address.']);
if ($with !== null && (!is_string($with) || !base58Valid($with) || $with === $address)) reply(400, ['error' => 'Enter two different Solana wallet addresses.']);
if ($more !== null && (!is_array($more) || !$more || count($more) > 8 || array_filter($more, static fn($s) => !is_string($s) || !preg_match('/^[1-9A-HJ-NP-Za-km-z]{64,90}$/D', $s)))) reply(400, ['error' => 'Invalid transaction list.']);
function throttle(string $path, int $all, int $each): void {
    $f = @fopen($path, 'c+');
    if (!$f || !flock($f, LOCK_EX)) reply(503, ['error' => 'Please retry in a moment.']);
    @chmod($path, 0600);
    $s = json_decode(stream_get_contents($f) ?: '{}', true); $minute = (int)floor(time() / 60);
    if (!is_array($s) || ($s['minute'] ?? null) !== $minute) $s = ['minute' => $minute, 'total' => 0, 'clients' => []];
    // One-way client code that changes every minute.
    $client = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . '|' . $minute);
    if ($s['total'] >= $all || ($s['clients'][$client] ?? 0) >= $each) { flock($f, LOCK_UN); header('Retry-After: 60'); reply(429, ['error' => 'Too many checks right now. Please try again in one minute.']); }
    $s['total']++; $s['clients'][$client] = ($s['clients'][$client] ?? 0) + 1;
    rewind($f); ftruncate($f, 0); fwrite($f, json_encode($s)); fflush($f); flock($f, LOCK_UN); fclose($f);
}
throttle(sys_get_temp_dir() . '/zyvora-map-' . hash('sha256', __DIR__) . ($more === null ? '.rate' : '.more'), $more === null ? 20 : 90, $more === null ? 8 : 40);
/** Reserves up to $want reads in the shared time window and returns how many are free now. Stores only times. */
function slots(int $want, int $limit): int {
    $f = @fopen(sys_get_temp_dir() . '/zyvora-map-' . hash('sha256', __DIR__) . '.slots', 'c+'); if (!$f || !flock($f, LOCK_EX)) return 0;
    $now = microtime(true); $t = array_values(array_filter((array)json_decode(stream_get_contents($f) ?: '[]', true), static fn($x) => is_numeric($x) && $x > $now - WINDOW && $x <= $now));
    $n = max(0, min($want, $limit - count($t))); for ($i = 0; $i < $n; $i++) $t[] = $now;
    rewind($f); ftruncate($f, 0); fwrite($f, json_encode($t)); fflush($f); flock($f, LOCK_UN); fclose($f); return $n;
}
/** Runs several read-only calls together. A failed call gives null. */
function rpcMany(array $calls): array {
    $multi = curl_multi_init(); curl_multi_setopt($multi, CURLMOPT_MAX_HOST_CONNECTIONS, 10); $h = []; $out = [];
    foreach ($calls as $k => $c) {
        [$method, $params] = $c; $ch = curl_init(RPC_URL);
        curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode(['jsonrpc' => '2.0', 'id' => 1, 'method' => $method, 'params' => $params]), CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => false, CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'], CURLOPT_USERAGENT => 'ZYVORA-Map/1.0', CURLOPT_NOPROGRESS => false, CURLOPT_PROGRESSFUNCTION => static fn($c, $t, $n) => $n > 2000000 ? 1 : 0]);
        curl_multi_add_handle($multi, $ch); $h[$k] = $ch;
    }
    do { $st = curl_multi_exec($multi, $running); if ($running) curl_multi_select($multi, 0.5); } while ($running && $st === CURLM_OK);
    foreach ($h as $k => $ch) {
        $ok = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200; $j = $ok ? json_decode((string)curl_multi_getcontent($ch), true, 512, JSON_BIGINT_AS_STRING) : null;
        $out[$k] = is_array($j) && !isset($j['error']) && array_key_exists('result', $j) ? ['value' => $j['result']] : null; curl_multi_remove_handle($multi, $ch);
    }
    return $out;
}
/** Reads transactions until all are done or the time is up. With $some, it keeps going until at least one is read. */
function readTx(array $list, int $limit, float $seconds, float $some): array {
    $todo = array_fill_keys($list, 0); $tx = []; $start = microtime(true);
    while ($todo && ($t = microtime(true) - $start) < ($tx ? $seconds : $some)) {
        if (!($n = slots(count($todo), $limit))) { usleep(200000); continue; }
        $part = []; foreach (array_slice(array_keys($todo), 0, $n) as $s) $part[$s] = ['getTransaction', [(string)$s, ['commitment' => 'confirmed', 'encoding' => 'jsonParsed', 'maxSupportedTransactionVersion' => 1]]];
        foreach (rpcMany($part) as $s => $v) { $k = $todo[$s] + 1; unset($todo[$s]); if (is_array($v['value'] ?? null)) $tx[$s] = $v['value']; elseif ($k < 3) $todo[$s] = $k; }
    }
    return $tx;
}
/** What the page needs from the transactions that were read. $last is the oldest transaction of the wallet. */
function result(array $tx, string $address, ?string $last, ?string $with): array {
    $moves = []; $apps = 0; $signed = [];
    foreach ($tx as $s => $v) { if ($with !== null && bothSigned($v, $address, $with)) $signed[] = ['tx' => (string)$s, 'time' => (int)($v['blockTime'] ?? 0)]; $w = walletMoves($v, $address); if ($w['kind'] === 'app') $apps++; foreach ($w['moves'] as $m) $moves[] = $m + ['time' => (int)($v['blockTime'] ?? 0), 'tx' => (string)$s]; }
    return ['read' => count($tx), 'apps' => $apps, 'moves' => $moves, 'first' => isset($tx[$last]) ? firstFunder($tx[$last], $address) : null, 'firstChecked' => isset($tx[$last])] + ($with !== null ? ['signed' => $signed] : []);
}
if ($more !== null) {
    $last = is_string($input['last'] ?? null) ? $input['last'] : null; $more = array_values(array_unique($more)); $tx = readTx($more, REST_LIMIT, 12, 12);
    reply(200, result($tx, $address, $last, $with) + ['rest' => array_values(array_diff($more, array_map('strval', array_keys($tx))))]);
}
$down = 'The public Solana network did not answer. Please try again in a minute.';
// The public network limits bursts, so a failed lookup is tried again after a pause.
$start = ['account' => ['getAccountInfo', [$address, ['commitment' => 'confirmed', 'encoding' => 'jsonParsed']]], 'list' => ['getSignaturesForAddress', [$address, ['commitment' => 'confirmed', 'limit' => 1000]]]]; $r = [];
if ($with !== null) $start['other'] = ['getSignaturesForAddress', [$with, ['commitment' => 'confirmed', 'limit' => 1000]]];
for ($n = 0; $n < 4 && $start; $n++) {
    if ($n) usleep(1000000);
    foreach (rpcMany($start) as $k => $v) { $r[$k] = $v; if ($v !== null) unset($start[$k]); }
}
if ($r['account'] === null || !array_key_exists('value', (array)$r['account']['value'])) reply(502, ['error' => $down]);
$a = $r['account']['value']['value'];
if (is_array($a) && ($a['owner'] ?? '') !== SYSTEM_PROGRAM) {
    $type = in_array($a['owner'] ?? '', TOKEN_PROGRAMS, true) ? ($a['data']['parsed']['type'] ?? '') : '';
    if ($type === 'mint') reply(422, ['error' => 'This is a token, not a wallet.', 'kind' => 'token']);
    if ($type === 'account') reply(422, ['error' => 'This is a token account. Paste the wallet that owns it.', 'kind' => 'account']);
    reply(422, ['error' => 'This address belongs to a program or an app, not a normal wallet.', 'kind' => 'program']);
}
if ($r['list'] === null || !is_array($r['list']['value'])) reply(502, ['error' => $down]);
$sigs = $r['list']['value']; $complete = count($sigs) < 1000;
$good = array_values(array_filter($sigs, static fn($s) => is_array($s) && is_string($s['signature'] ?? null) && ($s['err'] ?? null) === null));
if (!$good) reply(200, ['address' => $address, 'at' => time(), 'seen' => count($good), 'complete' => $complete, 'asked' => 0, 'read' => 0, 'apps' => 0, 'moves' => [], 'first' => null, 'firstChecked' => false, 'rest' => [], 'last' => null] + ($with !== null ? ['signed' => [], 'both' => []] : []));
$pick = array_slice($good, 0, NEWEST); $old = $complete ? array_slice($good, max(NEWEST, count($good) - OLDEST)) : [];
$last = $complete ? $good[count($good) - 1]['signature'] : null;
$all = array_values(array_unique(array_column(array_merge($pick, $old), 'signature')));
// The newest ones and the very first one matter most, so they are read first.
if ($last !== null) $all = array_values(array_unique(array_merge(array_slice($all, 0, FIRST - 1), [$last], $all)));
// Transactions that name both wallets come before everything else. Up to BOTH of them are read.
$both = null;
if ($with !== null && is_array($r['other']['value'] ?? null)) { $both = array_slice(array_values(array_intersect(array_column($good, 'signature'), array_column($r['other']['value'], 'signature'))), 0, BOTH); $all = array_values(array_unique(array_merge($both, $all))); }
$tx = readTx(array_slice($all, 0, FIRST), PER_WINDOW, 3.2, 12);
if (!$tx) reply(502, ['error' => $down]);
reply(200, ['address' => $address, 'at' => time(), 'seen' => count($good), 'complete' => $complete, 'asked' => count($all), 'oldest' => count($old), 'last' => $last, 'step' => OWN_RPC ? 8 : 3] + result($tx, $address, $last, $with) + ($with !== null ? ['both' => $both] : []) + ['rest' => array_values(array_diff($all, array_map('strval', array_keys($tx))))]);
