<?php
declare(strict_types=1);
// Send Check. Read-only. Asks public Solana what an address is, so the visitor's browser never contacts the data provider.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');
const RPC_URL = 'https://api.mainnet-beta.solana.com';
require __DIR__ . '/address.php';
function reply(int $status, array $body): void { http_response_code($status); echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); reply(405, ['error' => 'Use POST.']); }
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) reply(415, ['error' => 'JSON request body required.']);
$input = defined('ZYVORA_ARGS') ? ZYVORA_ARGS : json_decode((string)file_get_contents('php://input', false, null, 0, 1024), true);
$address = is_array($input) ? ($input['address'] ?? '') : '';
if (!is_string($address) || addressBytes($address) === null) reply(400, ['error' => 'This is not a valid Solana address. Check for missing or extra characters.']);
/** Per-minute limits. Stores a one-way client code that changes every minute, never the address. */
function throttle(string $path): void {
    $f = @fopen($path, 'c+');
    if (!$f || !flock($f, LOCK_EX)) reply(503, ['error' => 'Please retry in a moment.']);
    @chmod($path, 0600);
    $s = json_decode(stream_get_contents($f) ?: '{}', true); $minute = (int)floor(time() / 60);
    if (!is_array($s) || ($s['minute'] ?? null) !== $minute) $s = ['minute' => $minute, 'total' => 0, 'clients' => []];
    $client = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . '|' . $minute);
    if ($s['total'] >= 60 || ($s['clients'][$client] ?? 0) >= 15) { flock($f, LOCK_UN); header('Retry-After: 60'); reply(429, ['error' => 'Too many checks right now. Please try again in one minute.']); }
    $s['total']++; $s['clients'][$client] = ($s['clients'][$client] ?? 0) + 1;
    rewind($f); ftruncate($f, 0); fwrite($f, json_encode($s)); fflush($f); flock($f, LOCK_UN); fclose($f);
}
throttle(sys_get_temp_dir() . '/zyvora-send-' . hash('sha256', __DIR__) . '.rate');
$ch = curl_init(RPC_URL);
curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 9, CURLOPT_FOLLOWLOCATION => false, CURLOPT_POST => true, CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'], CURLOPT_USERAGENT => 'ZYVORA-Send/1.0',
    CURLOPT_POSTFIELDS => json_encode(['jsonrpc' => '2.0', 'id' => 1, 'method' => 'getAccountInfo', 'params' => [$address, ['commitment' => 'confirmed', 'encoding' => 'base64', 'dataSlice' => ['offset' => 0, 'length' => 166]]]])]);
$r = json_decode((string)curl_exec($ch), true, 32);
if ((int)curl_getinfo($ch, CURLINFO_HTTP_CODE) !== 200 || !is_array($r) || isset($r['error']) || !is_array($r['result'] ?? null) || !array_key_exists('value', $r['result'])) reply(502, ['error' => 'The public Solana network did not answer. Please try again.']);
reply(200, describeAddress($address, $r['result']['value']) + ['checkedAt' => gmdate('Y-m-d\TH:i:s\Z')]);
