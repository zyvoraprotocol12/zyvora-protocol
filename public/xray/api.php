<?php
declare(strict_types=1);
// Token X-Ray. Read-only. Looks up public token data so the visitor's browser never contacts the data providers.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');
const RPC_URL = 'https://api.mainnet-beta.solana.com';
const MARKET_URL = 'https://api.geckoterminal.com/api/v2/networks/solana/tokens/';
const RUGCHECK_URL = 'https://api.rugcheck.xyz/v1/tokens/';
const JUPITER_URL = 'https://lite-api.jup.ag/tokens/v2/search?query=';
require __DIR__ . '/holders.php';
require __DIR__ . '/pools.php';
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
function reply(int $status, array $body): void { http_response_code($status); echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); reply(405, ['error' => 'Use POST.']); }
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) reply(415, ['error' => 'JSON request body required.']);
$input = defined('ZYVORA_ARGS') ? ZYVORA_ARGS : json_decode((string)file_get_contents('php://input', false, null, 0, 1024), true);
$mint = is_array($input) ? ($input['mint'] ?? '') : '';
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
if (!is_string($mint) || !base58Valid($mint)) reply(400, ['error' => 'Enter a valid Solana token address.']);
$base = sys_get_temp_dir() . '/zyvora-xray-' . hash('sha256', __DIR__);
// 64 reusable slots: public token data only, up to 2 minutes. No visitor details are written.
$slot = $base . '-' . (hexdec(substr(hash('sha256', $mint), 0, 4)) % 64) . '.json';
$c = json_decode((string)@file_get_contents($slot), true);
if (is_array($c) && ($c['mint'] ?? '') === $mint && ($c['at'] ?? 0) > time() - 120) reply(200, $c);
function throttle(string $path): void {
    $f = @fopen($path, 'c+');
    if (!$f || !flock($f, LOCK_EX)) reply(503, ['error' => 'Please retry in a moment.']);
    @chmod($path, 0600);
    $s = json_decode(stream_get_contents($f) ?: '{}', true); $minute = (int)floor(time() / 60);
    if (!is_array($s) || ($s['minute'] ?? null) !== $minute) $s = ['minute' => $minute, 'total' => 0, 'clients' => []];
    // One-way client code that changes every minute.
    $client = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . '|' . $minute);
    if ($s['total'] >= 40 || ($s['clients'][$client] ?? 0) >= 8) { flock($f, LOCK_UN); header('Retry-After: 60'); reply(429, ['error' => 'Too many checks right now. Please try again in one minute.']); }
    $s['total']++; $s['clients'][$client] = ($s['clients'][$client] ?? 0) + 1;
    rewind($f); ftruncate($f, 0); fwrite($f, json_encode($s)); fflush($f); flock($f, LOCK_UN); fclose($f);
}
throttle($base . '.rate');
$rpcBody = json_encode(['jsonrpc' => '2.0', 'id' => 1, 'method' => 'getAccountInfo', 'params' => [$mint, ['commitment' => 'confirmed', 'encoding' => 'jsonParsed']]]);
$jobs = ['chain' => [RPC_URL, $rpcBody], 'market' => [MARKET_URL . $mint . '?include=top_pools', null], 'info' => [MARKET_URL . $mint . '/info', null], 'rug' => [RUGCHECK_URL . $mint . '/report', null], 'jup' => [JUPITER_URL . $mint, null]];
$multi = curl_multi_init(); $h = [];
foreach ($jobs as $k => [$url, $post]) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 9, CURLOPT_FOLLOWLOCATION => false, CURLOPT_HTTPHEADER => ['Accept: application/json', 'Content-Type: application/json'], CURLOPT_USERAGENT => 'ZYVORA-XRay/1.0', CURLOPT_NOPROGRESS => false, CURLOPT_PROGRESSFUNCTION => static fn($c, $t, $n) => $n > 3000000 ? 1 : 0]);
    if ($post !== null) curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $post]);
    curl_multi_add_handle($multi, $ch); $h[$k] = $ch;
}
do { $st = curl_multi_exec($multi, $running); if ($running) curl_multi_select($multi, 0.5); } while ($running && $st === CURLM_OK);
$res = [];
foreach ($h as $k => $ch) { $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $j = json_decode((string)curl_multi_getcontent($ch), true, 128, JSON_BIGINT_AS_STRING); $res[$k] = $code >= 200 && $code < 300 && is_array($j) ? $j : null; $codes[$k] = $code; curl_multi_remove_handle($multi, $ch); }
$chain = $res['chain'];
if (!is_array($chain) || isset($chain['error']) || !is_array($chain['result'] ?? null) || !array_key_exists('value', $chain['result'])) reply(502, ['error' => 'The public Solana network did not answer. Please try again.']);
$a = $chain['result']['value'];
if ($a === null) reply(404, ['error' => 'No account was found at this address.']);
$parsed = $a['data']['parsed'] ?? null; $owner = $a['owner'] ?? '';
if (!in_array($owner, [TOKEN_PROGRAM, TOKEN_2022], true) || !is_array($parsed) || ($parsed['type'] ?? '') !== 'mint') reply(422, ['error' => 'This address is not a Solana token. Paste the token’s contract address, not a wallet or pool.']);
$i = $parsed['info'] ?? []; $ext = []; $name = null; $symbol = null; $fee = null;
foreach (is_array($i['extensions'] ?? null) ? $i['extensions'] : [] as $e) {
    if (!is_string($e['extension'] ?? null)) continue;
    $s = is_array($e['state'] ?? null) ? $e['state'] : []; $on = true;
    // Extensions that are present but switched off are not reported.
    if ($e['extension'] === 'permanentDelegate') $on = !empty($s['delegate']);
    if ($e['extension'] === 'transferHook') $on = !empty($s['programId']) || !empty($s['authority']);
    if ($e['extension'] === 'pausableConfig') $on = !empty($s['authority']) || !empty($s['paused']);
    if ($e['extension'] === 'defaultAccountState') $on = ($s['accountState'] ?? '') === 'frozen';
    if ($e['extension'] === 'transferFeeConfig') { $fee = (int)($s['newerTransferFee']['transferFeeBasisPoints'] ?? 0); $on = $fee > 0 || !empty($s['transferFeeConfigAuthority']); }
    if ($e['extension'] === 'tokenMetadata') { $name = $s['name'] ?? null; $symbol = $s['symbol'] ?? null; }
    if ($on) $ext[] = $e['extension'];
}
$num = static fn($v) => is_numeric($v) && is_finite((float)$v) ? (float)$v : null;
$out = ['mint' => $mint, 'at' => time(), 'name' => $name, 'symbol' => $symbol, 'token2022' => $owner === TOKEN_2022, 'supply' => (string)($i['supply'] ?? '0'), 'decimals' => (int)($i['decimals'] ?? 0),
    'mintAuthority' => $i['mintAuthority'] ?? null, 'freezeAuthority' => $i['freezeAuthority'] ?? null, 'extensions' => $ext, 'feeBps' => $fee, 'market' => null, 'holders' => null];
$m = $res['market']['data']['attributes'] ?? null;
if (is_array($m) && ($m['address'] ?? '') === $mint) {
    $out['name'] = $m['name'] ?? $name; $out['symbol'] = $m['symbol'] ?? $symbol; $cap = $num($m['market_cap_usd'] ?? null); $all = $num($m['fdv_usd'] ?? null);
    ['best' => $best, 'first' => $first, 'any' => $any] = mainPool(is_array($res['market']['included'] ?? null) ? $res['market']['included'] : [], $mint, $all);
    // A market value above the value of every token on Solana counts other blockchains too, so the Solana figure is used.
    $value = $cap !== null && $all !== null && $cap > $all * 1.05 ? $all : ($cap ?? $all);
    $lp = $m['launchpad_details'] ?? null;
    $out['market'] = ['price' => $num($m['price_usd'] ?? null), 'value' => $value, 'volume24' => $num($m['volume_usd']['h24'] ?? null), 'liquidity' => $num($best['reserve_in_usd'] ?? null), 'change24' => $num($best['price_change_percentage']['h24'] ?? null), 'firstPool' => $first, 'pools' => $any,
        'curve' => is_array($lp) && ($lp['completed'] ?? null) === false ? $num($lp['graduation_percentage'] ?? null) : null];
}
$hd = $res['info']['data']['attributes']['holders'] ?? null;
if (is_array($hd)) { $top = $num($hd['distribution_percentage']['top_10'] ?? null); $n = $num($hd['count'] ?? null); if ($top !== null || $n !== null) $out['holders'] = ['count' => $n === null ? null : (int)$n, 'top10' => $top, 'updated' => is_string($hd['last_updated'] ?? null) ? $hd['last_updated'] : null]; }
// Trading pools are not holders, so they are left out where a source tells them apart.
$list = is_array($res['rug']) && ($res['rug']['mint'] ?? '') === $mint ? holderList($res['rug']) : null;
$jup = $num(($res['jup'][0]['id'] ?? '') === $mint ? ($res['jup'][0]['audit']['topHoldersPercentage'] ?? null) : null);
$share = $list['top10'] ?? $jup;
if ($list || $share !== null) $out['holders'] = ['top10' => $share ?? ($out['holders']['top10'] ?? null), 'poolsOut' => $share !== null, 'pools' => $list['pools'] ?? null, 'top' => $list['top'] ?? []] + ($out['holders'] ?? ['count' => null, 'updated' => null]);
// "No market" is reported only when the provider really said so.
$out['marketError'] = $out['market'] === null && ($codes['market'] ?? 0) !== 404;
if (!$out['marketError'] && ($out['holders']['poolsOut'] ?? false)) { @file_put_contents($slot, json_encode($out), LOCK_EX); @chmod($slot, 0600); }
reply(200, $out);
