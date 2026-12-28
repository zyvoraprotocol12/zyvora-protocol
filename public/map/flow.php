<?php
declare(strict_types=1);
// Reads one parsed Solana transaction. No network and no storage.
const SYSTEM_PROGRAM = '11111111111111111111111111111111';
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];
// A transaction that calls anything else is a trade or an app, not a simple wallet to wallet transfer.
const PLAIN_PROGRAMS = [SYSTEM_PROGRAM, TOKEN_PROGRAMS[0], TOKEN_PROGRAMS[1], 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL', 'ComputeBudget111111111111111111111111111111', 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo',
    'L2TExMFKdjpN9kozasaurPirfHy9P8sbXoAN1qA3S95']; // Lighthouse: safety checks that Phantom adds to normal transfers.
// Anyone can send a tiny amount to any wallet, so amounts under 0.002 SOL are not treated as a link.
const DUST_LAMPORTS = 2000000;
function txInstructions(array $tx): array { $i = $tx['transaction']['message']['instructions'] ?? null; return is_array($i) ? $i : []; }
/** Who owns each token account that appears in the transaction. */
function tokenOwners(array $tx): array {
    $keys = $tx['transaction']['message']['accountKeys'] ?? []; $own = [];
    foreach (['preTokenBalances', 'postTokenBalances'] as $side) foreach (is_array($tx['meta'][$side] ?? null) ? $tx['meta'][$side] : [] as $b) {
        $k = $keys[$b['accountIndex'] ?? -1] ?? null; $k = is_array($k) ? ($k['pubkey'] ?? null) : $k;
        if (is_string($k) && is_string($b['owner'] ?? null)) $own[$k] = ['owner' => $b['owner'], 'mint' => (string)($b['mint'] ?? ''), 'decimals' => (int)($b['uiTokenAmount']['decimals'] ?? 0)];
    }
    return $own;
}
/** @return array{kind:string,moves:array} kind is transfer, app or failed */
function walletMoves(array $tx, string $me): array {
    if (($tx['meta']['err'] ?? null) !== null) return ['kind' => 'failed', 'moves' => []];
    $own = tokenOwners($tx); $all = [];
    foreach (txInstructions($tx) as $i) {
        $p = $i['programId'] ?? ''; if (!in_array($p, PLAIN_PROGRAMS, true)) return ['kind' => 'app', 'moves' => []];
        $type = $i['parsed']['type'] ?? null; $f = $i['parsed']['info'] ?? null; if (!is_array($f)) continue;
        if ($p === SYSTEM_PROGRAM && in_array($type, ['transfer', 'transferWithSeed'], true)) {
            $all[] = ['from' => $f['source'] ?? null, 'to' => $f['destination'] ?? null, 'asset' => 'SOL', 'amount' => (float)($f['lamports'] ?? 0) / 1e9, 'dust' => (float)($f['lamports'] ?? 0) < DUST_LAMPORTS];
        } elseif (in_array($p, TOKEN_PROGRAMS, true) && in_array($type, ['transfer', 'transferChecked', 'transferCheckedWithFee'], true)) {
            $s = $own[$f['source'] ?? ''] ?? null; $d = $own[$f['destination'] ?? ''] ?? null; $m = $f['mint'] ?? $s['mint'] ?? $d['mint'] ?? '';
            $n = isset($f['tokenAmount']['uiAmountString']) ? (float)$f['tokenAmount']['uiAmountString'] : (float)($f['amount'] ?? 0) / 10 ** ($s['decimals'] ?? $d['decimals'] ?? 0);
            $all[] = ['from' => $s['owner'] ?? $f['authority'] ?? null, 'to' => $d['owner'] ?? null, 'asset' => $m, 'amount' => $n, 'dust' => $n <= 0];
        }
    }
    $to = []; foreach ($all as $m) if (is_string($m['to'])) $to[$m['to']] = 1;
    $moves = [];
    foreach ($all as $m) if (is_string($m['from']) && is_string($m['to']) && $m['from'] !== $m['to'] && ($m['from'] === $me || $m['to'] === $me)) $moves[] = $m + ['bulk' => count($to) >= 5];
    return ['kind' => 'transfer', 'moves' => $moves];
}
/** True when both wallets signed this transaction. */
function bothSigned(array $tx, string $a, string $b): bool {
    if (($tx['meta']['err'] ?? null) !== null) return false; $signers = [];
    foreach ((array)($tx['transaction']['message']['accountKeys'] ?? []) as $k) if (is_array($k) && ($k['signer'] ?? false) === true) $signers[] = $k['pubkey'] ?? '';
    return in_array($a, $signers, true) && in_array($b, $signers, true);
}
/** The wallet that sent the first SOL, read from the oldest transaction. */
function firstFunder(array $tx, string $me): ?string {
    if (($tx['meta']['err'] ?? null) !== null) return null;
    $list = txInstructions($tx); foreach (is_array($tx['meta']['innerInstructions'] ?? null) ? $tx['meta']['innerInstructions'] : [] as $g) foreach ($g['instructions'] ?? [] as $i) $list[] = $i;
    foreach ($list as $i) {
        if (($i['programId'] ?? '') !== SYSTEM_PROGRAM) continue; $f = $i['parsed']['info'] ?? []; $to = $f['destination'] ?? $f['newAccount'] ?? null;
        if ($to === $me && is_string($f['source'] ?? null) && $f['source'] !== $me && (float)($f['lamports'] ?? 0) >= 100000) return $f['source'];
    }
    return null;
}
