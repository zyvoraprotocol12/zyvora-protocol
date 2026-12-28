<?php
declare(strict_types=1);
// Picks the pools that Token X-Ray can trust. Anyone can pair a token with a worthless one that has a made-up price, and
// data providers may then report billions in "liquidity". So only pools against well-known tokens count.
const PAIR_TOKENS = ['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', 'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB', 'USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA', 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'];
/** Returns the largest trusted pool, the first trusted pool date and whether any pool was listed. */
function mainPool(array $included, string $mint, ?float $onChainValue): array {
    $best = null; $first = null; $any = false;
    foreach ($included as $p) {
        if (!is_array($p) || ($p['type'] ?? '') !== 'pool') continue; $any = true; $x = $p['attributes'] ?? [];
        $ids = [$p['relationships']['base_token']['data']['id'] ?? '', $p['relationships']['quote_token']['data']['id'] ?? ''];
        $other = array_values(array_filter($ids, static fn($id) => $id !== 'solana_' . $mint));
        if (count($other) !== 1 || !in_array(str_replace('solana_', '', (string)$other[0]), PAIR_TOKENS, true)) continue;
        $size = (float)($x['reserve_in_usd'] ?? 0);
        // A pool cannot hold more than about twice the value of all tokens that exist.
        if ($onChainValue !== null && $onChainValue > 0 && $size > $onChainValue * 2.5) continue;
        if ($best === null || $size > (float)($best['reserve_in_usd'] ?? 0)) $best = $x;
        $t = strtotime((string)($x['pool_created_at'] ?? '')); if ($t && ($first === null || $t < $first)) $first = $t;
    }
    return ['best' => $best, 'first' => $first, 'any' => $any];
}
