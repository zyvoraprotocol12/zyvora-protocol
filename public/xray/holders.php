<?php
declare(strict_types=1);
// Pure parser. Splits the largest accounts of a token into wallets and trading pools. No network and no storage.
function holderList(array $report): ?array {
    if (!is_array($report['topHolders'] ?? null) || !$report['topHolders']) return null;
    $known = is_array($report['knownAccounts'] ?? null) ? $report['knownAccounts'] : []; $pools = [];
    foreach ($known as $a => $k) if (($k['type'] ?? '') === 'AMM') $pools[(string)$a] = true;
    foreach (is_array($report['markets'] ?? null) ? $report['markets'] : [] as $m) foreach (['pubkey', 'liquidityA', 'liquidityB'] as $f) if (is_string($m[$f] ?? null)) $pools[$m[$f]] = true;
    $wallets = []; $pool = 0.0; $n = 0;
    foreach ($report['topHolders'] as $h) {
        $account = (string)($h['address'] ?? ''); $owner = (string)($h['owner'] ?? '') ?: $account; $p = $h['pct'] ?? null;
        if (!preg_match('/^[1-9A-HJ-NP-Za-km-z]{32,44}$/D', $owner) || !is_numeric($p) || $p <= 0) continue; $n++;
        if (isset($pools[$account]) || isset($pools[$owner])) { $pool += (float)$p; continue; }
        $type = $known[$owner]['type'] ?? $known[$account]['type'] ?? '';
        $wallets[$owner] ??= ['owner' => $owner, 'pct' => 0.0, 'tag' => $type === 'CREATOR' ? 'creator' : ($type === 'LOCKER' ? 'locked' : null)];
        $wallets[$owner]['pct'] += (float)$p;
    }
    if (!$n) return null;
    usort($wallets, static fn($a, $b) => $b['pct'] <=> $a['pct']); $top = array_slice($wallets, 0, 10);
    // The source lists 20 accounts. If most of them are pools, fewer than 10 wallets are left and the sum would be too low.
    return ['top' => $top, 'top10' => count($top) === 10 || $n < 20 ? min(100.0, array_sum(array_column($top, 'pct'))) : null, 'pools' => min(100.0, $pool)];
}
