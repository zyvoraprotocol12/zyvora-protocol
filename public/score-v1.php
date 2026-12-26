<?php
declare(strict_types=1);
// Wallet privacy score for api-v6.php. Same rules as walletReport() in toolkit-v1.js and privacyScore() in score-card-v1.js.
// Works only on data it is given: no network, no storage.
if (realpath((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) { http_response_code(404); exit; }
function privacyReport(array $d, float $now): array {
    $sigs = $d['signatures'] ?? []; $n = count($sigs); $reasons = [];
    $times = array_values(array_filter(array_column($sigs, 'blockTime'), static fn($t) => is_int($t) || is_float($t)));
    $held = array_filter($d['tokens'] ?? [], static fn($t) => $t['amount'] !== '0'); $h = count($held);
    $sol = (float)($d['lamports'] ?? 0) / 1e9;
    $add = static function (int $points, string $code, string $title, string $text) use (&$reasons): void {
        if ($points > 0) $reasons[] = ['code' => $code, 'points' => $points, 'title' => $title, 'text' => $text];
    };
    $add(min(25, (int)ceil($n / 2)), 'visible_history', 'Past transactions are easy to follow', $n . ($n >= 50 ? '+' : '') . ' recent transactions can be read by anyone.');
    $add(min(20, $h * 2), 'visible_holdings', 'Token holdings are visible', $h . ' token balance(s) are linked to this one address.');
    $add($sol > 10 ? 10 : ($sol > 1 ? 5 : 0), 'visible_balance', 'SOL balance can attract scammers', 'The SOL balance can attract targeted scams.');
    $c = count($times);
    if ($c >= 10) {
        $hours = array_fill(0, 24, 0); foreach ($times as $t) $hours[(int)gmdate('G', (int)$t)]++;
        $best = 0; $at = 0;
        for ($i = 0; $i < 24; $i++) { $sum = 0; for ($j = 0; $j < 8; $j++) $sum += $hours[($i + $j) % 24]; if ($sum > $best) { $best = $sum; $at = $i; } }
        $share = $best / $c;
        $add($share >= .8 ? 20 : ($share >= .6 ? 10 : 0), 'time_pattern', 'Activity hints at a time zone', (int)round($share * 100) . '% of dated activity falls between ' . $at . ':00 and ' . (($at + 8) % 24) . ':00 UTC, which can hint at a time zone.');
    }
    if ($c && $now - max($times) < 86400) $add(10, 'active_today', 'Can be followed in real time', 'Recent activity makes real-time tracking easier.');
    if ($c >= 20) {
        $days = (max($times) - min($times)) / 86400;
        $add($days < 7 ? 15 : 0, 'high_frequency', 'Frequent activity leaves a clear trail', $c . ' transactions within ' . max(1, (int)ceil($days)) . ' day(s) form a strong behavioural trail.');
    }
    $score = 100 - min(100, array_sum(array_column($reasons, 'points')));
    $level = $score > 70 ? 'good' : ($score > 40 ? 'fair' : 'low');
    usort($reasons, static fn($a, $b) => $b['points'] <=> $a['points']);
    $advice = [];
    if ($h > 3 || $sol > 1) $advice[] = 'Keep long-term holdings in a wallet you never connect to websites.';
    if ($n >= 10) $advice[] = 'Use separate wallets for trading, public payments and savings.';
    $advice[] = 'A new wallet funded directly from this one is still linked to it on-chain.';
    return ['score' => $score, 'level' => $level, 'label' => ['good' => 'Good privacy', 'fair' => 'Fair privacy', 'low' => 'Low privacy'][$level],
        'partial' => !isset($d['tokens']) || ($d['tokensComplete'] ?? true) === false, 'reasons' => $reasons, 'advice' => $advice];
}
/** Answer for the public "score" action. Leaves out the raw balance, token list and signatures. */
function scoreData(string $address, array $d, float $now): array {
    $out = ['address' => $address, 'scored' => false, 'scoreVersion' => 1, 'checkedAt' => gmdate('Y-m-d\TH:i:s\Z', (int)$now),
        'note' => 'A simple guide from public Solana data, not a security audit.', 'link' => 'https://zyvoraprotocol.com/#wallet-scan'];
    if (($d['owner'] ?? null) !== null && $d['owner'] !== '11111111111111111111111111111111')
        return $out + ['reason' => 'not_a_wallet', 'message' => 'This address is a token or program account, not a normal wallet.'];
    if (($d['exists'] ?? false) !== true && !($d['signatures'] ?? []) && !($d['tokens'] ?? []))
        return $out + ['reason' => 'no_activity', 'message' => 'No activity was found for this address, so there is nothing to score.'];
    return array_merge($out, ['scored' => true], privacyReport($d, $now));
}
