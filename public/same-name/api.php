<?php
declare(strict_types=1);
// Same Name Check. Read-only. Looks up tokens by name so the visitor's browser never contacts the data providers.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');
const JUPITER = 'https://api.jup.ag/tokens/v2/search?query=';
const JUPITER_LITE = 'https://lite-api.jup.ag/tokens/v2/search?query=';
const DEXSCREENER = 'https://api.dexscreener.com/latest/dex/search?q=';
const GECKO = 'https://api.geckoterminal.com/api/v2/search/pools?network=solana&include=base_token&query=';
const MINT = '/^[1-9A-HJ-NP-Za-km-z]{32,44}$/D';
function reply(int $status, array $body): void { http_response_code($status); echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); reply(405, ['error' => 'Use POST.']); }
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) reply(415, ['error' => 'JSON request body required.']);
$input = defined('ZYVORA_ARGS') ? ZYVORA_ARGS : json_decode((string)file_get_contents('php://input', false, null, 0, 1024), true);
$q = is_array($input) && is_string($input['q'] ?? null) ? trim($input['q']) : '';
if (!preg_match('/^[^\p{C}]{2,60}$/u', $q)) reply(400, ['error' => 'Enter a token name of 2 to 60 letters, or a token address.']);
$isMint = preg_match(MINT, $q) === 1;
$base = sys_get_temp_dir() . '/zyvora-names-' . hash('sha256', __DIR__);
// 64 reusable slots: public token data only, up to 2 minutes. No visitor details are written.
$slot = $base . '-' . (hexdec(substr(hash('sha256', $q), 0, 4)) % 64) . '.json';
$c = json_decode((string)@file_get_contents($slot), true);
if (is_array($c) && ($c['q'] ?? '') === $q && ($c['at'] ?? 0) > time() - 120) reply(200, $c);
function throttle(string $path): void {
    $f = @fopen($path, 'c+');
    if (!$f || !flock($f, LOCK_EX)) reply(503, ['error' => 'Please retry in a moment.']);
    @chmod($path, 0600);
    $s = json_decode(stream_get_contents($f) ?: '{}', true); $minute = (int)floor(time() / 60);
    if (!is_array($s) || ($s['minute'] ?? null) !== $minute) $s = ['minute' => $minute, 'total' => 0, 'clients' => []];
    // One-way client code that changes every minute.
    $client = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . '|' . $minute);
    if ($s['total'] >= 20 || ($s['clients'][$client] ?? 0) >= 6) { flock($f, LOCK_UN); header('Retry-After: 60'); reply(429, ['error' => 'Too many checks right now. Please try again in one minute.']); }
    $s['total']++; $s['clients'][$client] = ($s['clients'][$client] ?? 0) + 1;
    rewind($f); ftruncate($f, 0); fwrite($f, json_encode($s)); fflush($f); flock($f, LOCK_UN); fclose($f);
}
throttle($base . '.rate');
/** Gets several addresses at once. A source that fails gives null. */
function getMany(array $urls): array {
    $multi = curl_multi_init(); $h = []; $out = [];
    foreach ($urls as $k => $url) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6, CURLOPT_FOLLOWLOCATION => false, CURLOPT_HTTPHEADER => ['Accept: application/json'], CURLOPT_USERAGENT => 'ZYVORA-Names/1.0', CURLOPT_NOPROGRESS => false, CURLOPT_PROGRESSFUNCTION => static fn($c, $t, $n) => $n > 3000000 ? 1 : 0]);
        curl_multi_add_handle($multi, $ch); $h[$k] = $ch;
    }
    do { $st = curl_multi_exec($multi, $running); if ($running) curl_multi_select($multi, 0.3); } while ($running && $st === CURLM_OK);
    foreach ($h as $k => $ch) { $j = json_decode((string)curl_multi_getcontent($ch), true, 64); $out[$k] = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200 && is_array($j) ? $j : null; curl_multi_remove_handle($multi, $ch); }
    return $out;
}
$tokens = [];
/** Adds one token to the list. Later, fuller details fill the gaps. */
$add = static function ($mint, $name, $symbol, $liquidity, $created, array $more = []) use (&$tokens): void {
    if (!is_string($mint) || !preg_match(MINT, $mint) || (!is_string($name) && !is_string($symbol))) return;
    // Control and invisible characters are removed from names that anyone can choose.
    $clean = static fn($s) => mb_substr(trim((string)preg_replace('/[\p{C}\p{Z}]+/u', ' ', (string)$s)), 0, 60);
    $t = $tokens[$mint] ?? ['mint' => $mint, 'name' => $clean($name), 'symbol' => $clean($symbol), 'liquidity' => null, 'created' => null, 'holders' => null, 'listed' => null];
    if (is_numeric($liquidity)) $t['liquidity'] = max((float)$t['liquidity'], (float)$liquidity);
    if ($created && ($t['created'] === null || $created < $t['created'])) $t['created'] = (int)$created;
    $tokens[$mint] = $more + $t;
};
$jupiter = static function (?array $list) use ($add): void {
    foreach (array_is_list($list ?? []) ? $list ?? [] : [] as $x) {
        if (!is_array($x)) continue; $dates = array_filter([strtotime((string)($x['createdAt'] ?? '')), strtotime((string)($x['firstPool']['createdAt'] ?? ''))]);
        $add($x['id'] ?? null, $x['name'] ?? null, $x['symbol'] ?? null, $x['liquidity'] ?? null, $dates ? min($dates) : null, ['holders' => is_numeric($x['holderCount'] ?? null) ? (int)$x['holderCount'] : null, 'listed' => ($x['isVerified'] ?? false) === true]);
    }
};
$dex = static function (?array $d) use ($add): void {
    foreach (is_array($d['pairs'] ?? null) ? $d['pairs'] : [] as $p) if (($p['chainId'] ?? '') === 'solana') $add($p['baseToken']['address'] ?? null, $p['baseToken']['name'] ?? null, $p['baseToken']['symbol'] ?? null, $p['liquidity']['usd'] ?? null, (int)(($p['pairCreatedAt'] ?? 0) / 1000));
};
$gecko = static function (?array $d) use ($add): void {
    $pool = []; foreach (is_array($d['data'] ?? null) ? $d['data'] : [] as $p) { $id = $p['relationships']['base_token']['data']['id'] ?? ''; $a = $p['attributes'] ?? []; $t = strtotime((string)($a['pool_created_at'] ?? '')) ?: 0; $pool[$id] = [max($pool[$id][0] ?? 0, (float)($a['reserve_in_usd'] ?? 0)), min($pool[$id][1] ?? PHP_INT_MAX, $t ?: PHP_INT_MAX)]; }
    foreach (is_array($d['included'] ?? null) ? $d['included'] : [] as $x) { if (($x['type'] ?? '') !== 'token') continue; $a = $x['attributes'] ?? []; $p = $pool[$x['id'] ?? ''] ?? [null, 0]; $add($a['address'] ?? null, $a['name'] ?? null, $a['symbol'] ?? null, $p[0], $p[1] === PHP_INT_MAX ? 0 : $p[1]); }
};
$names = [$q]; $self = null;
if ($isMint) {
    $r = getMany(['j' => JUPITER . $q, 'd' => DEXSCREENER . $q]); $jupiter($r['j']); $dex($r['d']);
    $self = $tokens[$q] ?? null; $tokens = $self ? [$q => $self] : [];
    if (!$self) reply($r['j'] === null && $r['d'] === null ? 502 : 404, ['error' => $r['j'] === null && $r['d'] === null ? 'The token data providers did not answer. Please try again.' : 'We found no token at this address. It may be a wallet, or a token that has not traded yet. Try its name.']);
    $names = array_values(array_unique(array_filter([ltrim($self['symbol'], '$ '), $self['name']], static fn($s) => mb_strlen($s) >= 2)));
}
$jobs = []; foreach ($names as $i => $n) { $e = rawurlencode($n); $jobs['j' . $i] = JUPITER . $e; $jobs['d' . $i] = DEXSCREENER . $e; if (!$i) $jobs['g'] = GECKO . $e; }
$r = getMany($jobs); $failed = [];
foreach ($r as $k => $d) { $s = ['j' => 'Jupiter', 'd' => 'DexScreener', 'g' => 'GeckoTerminal'][$k[0]]; if ($d === null) { $failed[$s] = true; continue; } if ($k[0] === 'j') $jupiter($d); elseif ($k[0] === 'd') $dex($d); else $gecko($d); }
if (count($failed) === 3 && !$self) reply(502, ['error' => 'The token data providers did not answer. Please try again.']);
// Fuller details for tokens that only the other sources knew.
$less = array_slice(array_keys(array_filter($tokens, static fn($t) => $t['listed'] === null)), 0, 90);
if ($less) {
    $list = rawurlencode(implode(',', $less)); $d = getMany(['j' => JUPITER_LITE . $list])['j'];
    if ($d === null) { usleep(1200000); $d = getMany(['j' => JUPITER . $list])['j']; }
    if ($d === null) $failed['Jupiter'] = true; else $jupiter($d);
}
$out = ['q' => $q, 'at' => time(), 'self' => $self ? $q : null, 'tokens' => array_values($tokens), 'failed' => array_keys($failed)];
if (!$failed) { @file_put_contents($slot, json_encode($out, JSON_INVALID_UTF8_SUBSTITUTE), LOCK_EX); @chmod($slot, 0600); }
reply(200, $out);
