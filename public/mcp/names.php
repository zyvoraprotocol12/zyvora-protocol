<?php
declare(strict_types=1);
// Pure rules for the same_name_check tool: the same grouping as group() in same-name/names.js. No network and no storage.
const LOOK = ['а' => 'a', 'в' => 'b', 'с' => 'c', 'е' => 'e', 'н' => 'h', 'к' => 'k', 'м' => 'm', 'о' => 'o', 'р' => 'p', 'т' => 't', 'х' => 'x', 'у' => 'y', 'і' => 'i', 'ѕ' => 's', 'ј' => 'j', 'α' => 'a', 'β' => 'b', 'ε' => 'e', 'η' => 'n', 'ι' => 'i', 'κ' => 'k', 'ν' => 'v', 'ο' => 'o', 'ρ' => 'p', 'τ' => 't', 'υ' => 'u', 'χ' => 'x', 'ζ' => 'z', '0' => 'o', '1' => 'l', '3' => 'e', '5' => 's'];
const COMMON = ['the', 'coin', 'token', 'official', 'protocol', 'project', 'finance', 'network', 'solana', 'meme', 'inu', 'dog', 'cat', 'baby', 'community', 'world', 'capital', 'labs', 'just', 'real'];
function plainName(mixed $s): string { return trim(ltrim(mb_strtolower((string)$s), '$')); }
function nameLetters(mixed $s): string { return strtr((string)preg_replace('/[^\p{L}\p{N}]+/u', '', plainName($s)), LOOK); }
/** Keeps tokens with the same or a similar name, best known first, and marks which is which. */
function nameMatches(array $d, int $limit = 25): array {
    $self = null; foreach ($d['tokens'] as $t) if ($t['mint'] === ($d['self'] ?? null)) $self = $t;
    $long = static fn($s) => mb_strlen($s) > 1;
    $want = array_filter(array_map('plainName', $self ? [$self['symbol'], $self['name']] : [$d['q']]), $long); $bare = array_filter(array_map('nameLetters', $want), $long); $first = '';
    foreach ($want as $w) foreach (preg_split('/[^\p{L}\p{N}]+/u', $w) as $part) if ($first === '' && mb_strlen($part) > 3 && !in_array($part, COMMON, true)) $first = nameLetters($part);
    $kind = static function (array $t) use ($want, $bare, $first): ?string {
        foreach ([$t['symbol'], $t['name']] as $s) if (in_array(plainName($s), $want, true)) return 'same';
        foreach (array_filter([nameLetters($t['symbol']), nameLetters($t['name'])]) as $s) {
            if ($first !== '' && str_contains($s, $first)) return 'similar';
            foreach ($bare as $b) if ($s === $b || (strlen($b) > 2 && str_starts_with($s, $b)) || (strlen($b) > 3 && str_contains($s, $b)) || (min(strlen($s), strlen($b)) > 3 && levenshtein($s, $b) <= 1)) return 'similar';
        }
        return null;
    };
    $list = [];
    foreach ($d['tokens'] as $t) { $k = $self && $t['mint'] === $self['mint'] ? 'the address you gave' : $kind($t); if ($k) $list[] = ['match' => $k] + $t; }
    $rank = static fn($t) => [$t['match'] === 'similar' ? 0 : ($t['match'] === 'same' ? 1 : 2), $t['listed'] === true ? 2 : ($t['listed'] === null ? 0 : 1), $t['holders'] ?? 0, $t['liquidity'] ?? 0];
    usort($list, static fn($a, $b) => $rank($b) <=> $rank($a));
    return ['same' => count(array_filter($list, static fn($t) => $t['match'] === 'same')), 'similar' => count(array_filter($list, static fn($t) => $t['match'] === 'similar')), 'tokens' => array_slice($list, 0, $limit)] + $d;
}
