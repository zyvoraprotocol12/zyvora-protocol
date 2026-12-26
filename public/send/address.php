<?php
declare(strict_types=1);
// Pure rules for Send Check: turns one public Solana account into a plain answer. No network and no storage.
const SYSTEM_PROGRAM = '11111111111111111111111111111111';
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];
const BURN_ADDRESS = '1nc1nerator11111111111111111111111111111111';
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
/** The 32 bytes of a Solana address, or null when it is not one. */
function addressBytes(string $s): ?string {
    if (!preg_match('/^[1-9A-HJ-NP-Za-km-z]{32,44}$/D', $s)) return null;
    $bytes = [];
    for ($i = 0; $i < strlen($s); $i++) {
        $carry = strpos(BASE58, $s[$i]);
        for ($j = 0; $j < count($bytes); $j++) { $carry += $bytes[$j] * 58; $bytes[$j] = $carry & 255; $carry >>= 8; }
        while ($carry > 0) { $bytes[] = $carry & 255; $carry >>= 8; }
    }
    $out = str_repeat("\0", strlen($s) - strlen(ltrim($s, '1'))) . implode('', array_map('chr', array_reverse($bytes)));
    return strlen($out) === 32 ? $out : null;
}
function addressText(string $raw): string {
    $digits = [];
    foreach (str_split($raw) as $c) {
        $carry = ord($c);
        for ($j = 0; $j < count($digits); $j++) { $carry += $digits[$j] << 8; $digits[$j] = $carry % 58; $carry = intdiv($carry, 58); }
        while ($carry > 0) { $digits[] = $carry % 58; $carry = intdiv($carry, 58); }
    }
    return str_repeat('1', strlen($raw) - strlen(ltrim($raw, "\0"))) . implode('', array_map(static fn($d) => BASE58[$d], array_reverse($digits)));
}
// Arithmetic modulo 2^255-19 on 16 limbs of 16 bits, so the check needs no PHP extension.
function fieldCarry(array $o): array {
    for ($i = 0; $i < 16; $i++) { $c = $o[$i] >> 16; $o[$i] &= 65535; if ($i < 15) $o[$i + 1] += $c; else $o[0] += 38 * $c; }
    return $o;
}
function fieldMul(array $a, array $b): array {
    $t = array_fill(0, 31, 0);
    for ($i = 0; $i < 16; $i++) for ($j = 0; $j < 16; $j++) $t[$i + $j] += $a[$i] * $b[$j];
    for ($i = 0; $i < 15; $i++) $t[$i] += 38 * $t[$i + 16];
    return fieldCarry(fieldCarry(array_slice($t, 0, 16)));
}
/** The one true value between 0 and p-1. */
function fieldValue(array $o): array {
    $o = fieldCarry(fieldCarry(fieldCarry($o)));
    for ($k = 0; $k < 2; $k++) {
        $m = []; $borrow = 0;
        for ($i = 0; $i < 16; $i++) { $v = $o[$i] - ($i === 0 ? 65517 : ($i === 15 ? 32767 : 65535)) - $borrow; $borrow = $v < 0 ? 1 : 0; $m[$i] = $v & 65535; }
        if (!$borrow) $o = $m;
    }
    return $o;
}
/** True when the address is a point on Ed25519, so a private key can exist for it. Addresses made by programs are off the curve. */
function canHaveKey(string $raw): bool {
    $y = array_values(unpack('v16', $raw)); $y[15] &= 32767; $one = array_fill(0, 16, 0); $one[0] = 1;
    // d = -121665/121666, the constant of the curve.
    $d = [0x78a3, 0x1359, 0x4dca, 0x75eb, 0xd8ab, 0x4141, 0x0a4d, 0x0070, 0xe898, 0x7779, 0x4079, 0x8cc7, 0xfe73, 0x2b6f, 0x6cee, 0x5203];
    $yy = fieldMul($y, $y); $u = $yy; $u[0] -= 1; $v = fieldMul($d, $yy); $v[0] += 1;
    // x² = u/v has a root exactly when u·v is 0 or a square, which Euler's test decides: (u·v)^(2^254-10) is 1.
    $n = fieldMul(fieldCarry($u), fieldCarry($v)); $r = $n;
    for ($bit = 252; $bit >= 0; $bit--) { $r = fieldMul($r, $r); if ($bit !== 0 && $bit !== 3) $r = fieldMul($r, $n); }
    $r = fieldValue($r); return $r === $one || array_sum($r) === 0;
}
/** $a is the account from getAccountInfo, with the first 166 bytes in base64, or null when nothing is stored there. */
function describeAddress(string $address, ?array $a): array {
    $say = static fn(string $kind, string $tone, string $title, string $text, array $more = []) => ['address' => $address, 'kind' => $kind, 'tone' => $tone, 'title' => $title, 'text' => $text] + $more;
    if ($address === BURN_ADDRESS) return $say('burn', 'bad', 'This is a burn address', 'Everything sent here is destroyed. Nobody can return it.');
    $key = canHaveKey((string)addressBytes($address));
    if ($a === null) return $key === false
        ? $say('empty_app', 'bad', 'This cannot be a normal wallet', 'No private key can exist for this address, and it holds no SOL right now. Only a program could ever move what you send. Ask for a different address.')
        : $say('empty', 'warn', 'This address holds no SOL right now', 'A brand-new wallet looks like this, but so does an address with a mistake in it. Compare every character with the source, then send a small amount first.');
    $owner = (string)($a['owner'] ?? ''); $raw = (string)base64_decode((string)($a['data'][0] ?? ''), true); $space = (int)($a['space'] ?? strlen($raw));
    if (($a['executable'] ?? false) === true) return $say('program', 'bad', 'This is a program, not a wallet', 'Do not send SOL or tokens to it. Programs are used through an app, and funds sent straight to one are usually lost.');
    if (in_array($owner, TOKEN_PROGRAMS, true)) {
        $type = $space === 82 ? 1 : ($space === 165 ? 2 : (strlen($raw) > 165 ? ord($raw[165]) : 0));
        if ($type === 1) return $say('token', 'bad', 'This is a token’s contract address, not a wallet', 'Do not send anything to it. Tokens and SOL sent to a contract address are usually lost for good.');
        if ($type === 2 && strlen($raw) >= 64) return $say('token_account', 'warn', 'This is a token account, not a wallet', 'It holds one kind of token for another address. Send to the wallet that owns it instead.', ['wallet' => addressText(substr($raw, 32, 32)), 'token' => addressText(substr($raw, 0, 32))]);
        return $say('app', 'warn', 'This is not a normal wallet', 'It is a special token account. Do not send to it unless the app you are using told you to.');
    }
    if ($owner === SYSTEM_PROGRAM && $space === 0) return $key === false
        ? $say('app_wallet', 'warn', 'This address is controlled by a program', 'It has no private key of its own. It can be a shared vault or part of an app. Send only if the owner gave you this address and your wallet app supports it.')
        : $say('wallet', 'ok', 'This is a normal wallet address', 'It is active on Solana. This does not show who owns it, so check that it came from the right person.');
    $apps = ['Stake11111111111111111111111111111111111111' => 'It is a staking account.', 'Vote111111111111111111111111111111111111111' => 'It is a validator’s vote account.', SYSTEM_PROGRAM => 'It is a special system account.'];
    return $say('app', 'warn', 'This is not a normal wallet', ($apps[$owner] ?? 'It belongs to an app or a program, such as a trading pool.') . ' Do not send to it unless the app you are using told you to.', ['program' => $owner]);
}
