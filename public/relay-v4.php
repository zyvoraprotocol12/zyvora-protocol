<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
function reply(int $status,array $data): never {http_response_code($status);echo json_encode($data,JSON_UNESCAPED_SLASHES);exit;}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(405,['error'=>'POST JSON only']);
$origin=$_SERVER['HTTP_ORIGIN']??'';
if ($origin!=='' && $origin!=='https://zyvoraprotocol.com') reply(403,['error'=>'Origin not allowed']);
if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE']??''),'application/json')) reply(415,['error'=>'JSON required']);
$raw=file_get_contents('php://input',false,null,0,12001);
if ($raw===false || strlen($raw)>12000) reply(413,['error'=>'Request too large']);
$q=json_decode($raw,true);
if (!is_array($q) || !isset($q['action'],$q['room']) || !is_string($q['room']) || !preg_match('/^[a-f0-9]{64}$/D',$q['room']) || !in_array($q['action'],['send','poll'],true)) reply(400,['error'=>'Invalid room or action']);
$room=hash('sha256',$q['room']);
$package=null;
if ($q['action']==='send') {
  $package=$q['package']??null;
  if (!is_string($package)||strlen($package)>10000) reply(400,['error'=>'Invalid ciphertext package']);
  $p=json_decode($package,true);
  if (!is_array($p)||count($p)!==8||($p['version']??null)!==1||($p['kind']??null)!=='relay:'.$room||($p['kdf']??null)!=='PBKDF2-SHA256'||($p['iterations']??null)!==600000||($p['cipher']??null)!=='AES-256-GCM') reply(400,['error'=>'Invalid encrypted format']);
  // Crypto package has eight fields, including data, IV and salt.
}
if ($package!==null) {
  foreach (['salt'=>16,'iv'=>12,'data'=>null] as $k=>$len) {
    $v=$p[$k]??null;
    $decoded=is_string($v)?base64_decode($v,true):false;
    if ($decoded===false || ($len!==null && strlen($decoded)!==$len) || ($k==='data' && (strlen($decoded)<17||strlen($decoded)>7000))) reply(400,['error'=>'Invalid ciphertext']);
  }
}
$base=dirname(__DIR__).'/.zyvora-relay-v4';
if (!is_dir($base) && !@mkdir($base,0700,true) && !is_dir($base)) reply(503,['error'=>'Relay storage unavailable']);
$lock=@fopen($base.'/lock','c');
if (!$lock || !flock($lock,LOCK_EX)) reply(503,['error'=>'Relay busy']);
@chmod($base.'/lock',0600);
try {
  $now=time();$path=$base.'/state.json';
  if (is_file($path)) {
    $s=json_decode((string)file_get_contents($path),true);
    if (!is_array($s)||!isset($s['rooms'],$s['rate'],$s['key'],$s['minute'],$s['global'])) throw new RuntimeException('Invalid relay state');
  } else $s=['rooms'=>[],'rate'=>[],'key'=>bin2hex(random_bytes(32)),'minute'=>0,'global'=>0];
  foreach ($s['rooms'] as $id=>$r) {
    $r=array_values(array_filter($r,fn($m)=>$m['created']>$now-3600));
    if (!$r) unset($s['rooms'][$id]); else $s['rooms'][$id]=$r;
  }
  $minute=intdiv($now,60);
  if ($s['minute']!==$minute) {$s['rate']=[];$s['minute']=$minute;$s['global']=0;$s['key']=bin2hex(random_bytes(32));}
  $ip=hash_hmac('sha256',$_SERVER['REMOTE_ADDR']??'unknown',$s['key']);
  if ($s['global']>=500||($s['rate'][$ip]??0)>=45) reply(429,['error'=>'Relay rate limit; retry next minute']);
  $s['global']++;$s['rate'][$ip]=($s['rate'][$ip]??0)+1;
  $out=[];
  if ($package!==null) {
    if (!isset($s['rooms'][$room]) && count($s['rooms'])>=80) reply(503,['error'=>'Relay capacity reached']);
    $messages=$s['rooms'][$room]??[];
    $messages[]=['id'=>bin2hex(random_bytes(16)),'created'=>$now,'package'=>$package];
    $s['rooms'][$room]=array_slice($messages,-20);
    $out=['accepted'=>true,'id'=>end($messages)['id']];
  } else $out=['messages'=>$s['rooms'][$room]??[],'retentionSeconds'=>3600];
  $data=json_encode($s,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
  $tmp=tempnam($base,'state-');
  if ($tmp===false||file_put_contents($tmp,$data)!==strlen($data)||!chmod($tmp,0600)||!rename($tmp,$path)) {if(is_string($tmp))@unlink($tmp);throw new RuntimeException('Cannot save state');}
  flock($lock,LOCK_UN);fclose($lock);
  reply(200,$out);
} catch (Throwable $e) {flock($lock,LOCK_UN);fclose($lock);reply(503,['error'=>'Relay temporarily unavailable']);}
