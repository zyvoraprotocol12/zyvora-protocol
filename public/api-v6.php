<?php
declare(strict_types=1);
// ZYVORA read-only Solana lookup API v6. Never signs, sends or stores transactions.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');
const RPC_URL='https://api.mainnet-beta.solana.com';
const TOKEN_PROGRAM='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022='TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const LOADER_UPGRADEABLE='BPFLoaderUpgradeab1e11111111111111111111111';
function reply(int $status, array $body): void {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
$method=$_SERVER['REQUEST_METHOD']??'';
// Only the score action may be read by other websites. It returns public data and uses no cookies.
if ($method==='OPTIONS') { header('Access-Control-Allow-Origin: *');header('Access-Control-Allow-Methods: POST');header('Access-Control-Allow-Headers: Content-Type');header('Access-Control-Max-Age: 86400');http_response_code(204);exit; }
if ($method==='GET') {
    if (($_GET['action']??'health')!=='health'||isset($_GET['value'])) { header('Allow: POST'); reply(405,['error'=>'Use POST JSON for public RPC queries. GET supports health only.']); }
    $input=['action'=>'health'];
} elseif ($method==='POST') {
    if (stripos($_SERVER['CONTENT_TYPE']??'','application/json')!==0) reply(415,['error'=>'JSON request body required.']);
    $body=file_get_contents('php://input',false,null,0,4097);
    if ($body===false||strlen($body)>4096) reply(413,['error'=>'Request too large.']);
    $input=defined('ZYVORA_ARGS')?ZYVORA_ARGS:json_decode($body,true);
    if (!is_array($input)) reply(400,['error'=>'Invalid JSON.']);
} else { header('Allow: GET, POST'); reply(405,['error'=>'GET health or POST JSON only.']); }
$action=$input['action']??'health';
if ($action==='score') { header('Access-Control-Allow-Origin: *');header('Access-Control-Expose-Headers: Retry-After'); }
$network=$input['network']??'mainnet';
$value=$input['value']??'';
if (!is_string($action)||!is_string($network)||!is_string($value)) reply(400,['error'=>'Invalid request parameters.']);
if ($network!=='mainnet') reply(400,['error'=>'Unsupported Solana network.']);
if ($action==='health') reply(200,['service'=>'ZYVORA Protocol API','version'=>'6.3.0','status'=>'ok','mode'=>'read-only','actions'=>['score','wallet','approvals','rent','transaction','mint','program'],'networks'=>['mainnet'],'rpc'=>'Public Solana RPC; upstream availability is not guaranteed.']);
if (!in_array($action,['score','wallet','approvals','rent','transaction','program','mint'],true)) reply(404,['error'=>'Unknown API action.']);
if (($input['consent']??false)!==true) reply(400,['error'=>'Explicit consent to public RPC lookup required.']);
function base58Valid(string $s, int $len): bool {
    if (strlen($s)>100||!preg_match('/^[1-9A-HJ-NP-Za-km-z]+$/D',$s)) return false;
    $abc='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    $bytes=[];
    for ($i=0;$i<strlen($s);$i++) {
        $carry=strpos($abc,$s[$i]);
        for ($j=0;$j<count($bytes);$j++) { $carry+=$bytes[$j]*58; $bytes[$j]=$carry&255; $carry>>=8; }
        while ($carry>0) {$bytes[]=$carry&255;$carry>>=8;}
    }
    return strlen($s)-strlen(ltrim($s,'1'))+count($bytes)===$len;
}
if (!base58Valid($value,$action==='transaction'?64:32)) reply(400,['error'=>'Invalid base58 address or transaction signature.']);
// Per-minute global and per-client bounds. No addresses or transaction contents are written.
// The score action has its own counter, so partner sites cannot use up the limit of the dashboard.
function throttle(string $bucket='',int $total=90,int $each=12): void {
    $path=sys_get_temp_dir().'/zyvora-'.hash('sha256',__DIR__).$bucket.'.rate';
    $f=@fopen($path,'c+');
    if (!$f||!flock($f,LOCK_EX)) reply(503,['error'=>'Rate limiter unavailable. Please retry later.']);
    @chmod($path,0600);
    $state=json_decode(stream_get_contents($f)?:'{}',true);
    $minute=(int)floor(time()/60);
    if (!is_array($state)||($state['minute']??null)!==$minute) $state=['minute'=>$minute,'total'=>0,'clients'=>[]];
    $client=hash('sha256',($_SERVER['REMOTE_ADDR']??'unknown').'|'.$minute);
    if (($state['total']??0)>=$total||($state['clients'][$client]??0)>=$each) {flock($f,LOCK_UN);fclose($f);header('Retry-After: 60');reply(429,['error'=>'Request limit reached. Retry in one minute.']);}
    $state['total']++;$state['clients'][$client]=($state['clients'][$client]??0)+1;
    rewind($f);ftruncate($f,0);fwrite($f,json_encode($state));fflush($f);flock($f,LOCK_UN);fclose($f);
}
$action==='score'?throttle('-score',60,30):throttle();
function rpc(string $method,array $params) {
    if (!function_exists('curl_init')) throw new RuntimeException('RPC relay unavailable on this server.');
    $ch=curl_init(RPC_URL);$body='';
    curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>json_encode(['jsonrpc'=>'2.0','id'=>1,'method'=>$method,'params'=>$params]),CURLOPT_HTTPHEADER=>['Content-Type: application/json','Accept: application/json'],CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_TIMEOUT=>7,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_WRITEFUNCTION=>function($ch,$data)use(&$body){if(strlen($body)+strlen($data)>2000000)return 0;$body.=$data;return strlen($data);}]);
    $ok=curl_exec($ch);$stat=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
    if ($stat===429) throw new RuntimeException('Public Solana RPC is rate limited. Try again shortly.');
    if (!$ok||$stat<200||$stat>=300) throw new RuntimeException('Public Solana RPC is temporarily unavailable.');
    $json=json_decode($body,true,512,JSON_BIGINT_AS_STRING);
    if (!is_array($json)||array_key_exists('error',$json)||!array_key_exists('result',$json)) throw new RuntimeException('Solana RPC did not return a usable response.');
    return $json['result'];
}
function account(string $address,string $encoding,?array $slice=null) {
    $opts=['commitment'=>'confirmed','encoding'=>$encoding];
    if ($slice!==null) $opts['dataSlice']=$slice;
    $r=rpc('getAccountInfo',[$address,$opts]);
    if (!is_array($r)||!array_key_exists('value',$r)) throw new RuntimeException('Invalid upstream account response.');
    return $r['value'];
}
function walletData(string $value): array {
    $a=account($value,'base64',['offset'=>0,'length'=>0]);
    $sigs=rpc('getSignaturesForAddress',[$value,['commitment'=>'confirmed','limit'=>50]]);
    if (!is_array($sigs)) throw new RuntimeException('Invalid upstream wallet response.');
    // Holdings are optional: very large wallets can exceed the bounded response size.
    $tokens=null;$complete=true;
    foreach ([TOKEN_PROGRAM,TOKEN_2022] as $program) {
        try {
            $r=rpc('getTokenAccountsByOwner',[$value,['programId'=>$program],['commitment'=>'confirmed','encoding'=>'jsonParsed']]);
            if (!is_array($r['value']??null)) throw new RuntimeException('Invalid token response.');
            $tokens=$tokens??[];
            foreach ($r['value'] as $t) {
                $i=$t['account']['data']['parsed']['info']??null;$amt=$i['tokenAmount']??null;
                if (!is_string($i['mint']??null)||!is_array($amt)) continue;
                $tokens[]=['mint'=>$i['mint'],'amount'=>(string)($amt['amount']??'0'),'decimals'=>(int)($amt['decimals']??0),'uiAmount'=>(string)($amt['uiAmountString']??'0')];
            }
        } catch (RuntimeException $e) { $complete=false; }
    }
    $total=$tokens===null?null:count($tokens);
    if ($tokens!==null) { usort($tokens,static fn($x,$y)=>($y['amount']!=='0')<=>($x['amount']!=='0')); $tokens=array_slice($tokens,0,200); }
    return ['lamports'=>$a['lamports']??0,'exists'=>$a!==null,'owner'=>$a['owner']??null,'executable'=>$a['executable']??false,'tokens'=>$tokens,'tokenAccounts'=>$total,'tokensComplete'=>$complete,
        'signatures'=>array_map(static fn($s)=>['signature'=>$s['signature']??'','slot'=>$s['slot']??null,'err'=>$s['err']??null,'blockTime'=>$s['blockTime']??null,'confirmationStatus'=>$s['confirmationStatus']??null],$sigs)];
}
// Every token account of a wallet, from both token programs. $loaded counts the programs that answered in full.
function tokenAccounts(string $value, int &$loaded): array {
    $loaded=0;$all=[];
    foreach ([TOKEN_PROGRAM,TOKEN_2022] as $program) {
        try {
            $r=rpc('getTokenAccountsByOwner',[$value,['programId'=>$program],['commitment'=>'confirmed','encoding'=>'jsonParsed']]);
            if (!is_array($r['value']??null)) throw new RuntimeException('Invalid token response.');
            $bad=false;
            foreach ($r['value'] as $t) {
                $i=$t['account']['data']['parsed']['info']??null;
                if (!is_string($i['mint']??null)||!is_array($i['tokenAmount']??null)) { $bad=true; continue; }
                $all[]=['account'=>$t['pubkey']??'','lamports'=>(int)($t['account']['lamports']??0),'info'=>$i];
            }
            if (!$bad) $loaded++;
        } catch (RuntimeException $e) {}
    }
    if ($loaded===0&&!$all) throw new RuntimeException('Token accounts did not load. The wallet may be very large, or the public Solana RPC is busy. Try again shortly.');
    return $all;
}
// Token accounts where someone else holds a right. Accounts without one are only counted.
function approvalData(string $value): array {
    $a=account($value,'base64',['offset'=>0,'length'=>0]);
    $loaded=0;$all=tokenAccounts($value,$loaded);$list=[];
    foreach ($all as $t) {
        $i=$t['info'];$delegate=$i['delegate']??null;$close=$i['closeAuthority']??null;
        if ($delegate===$value) $delegate=null;
        if ($close===$value) $close=null;
        if ($delegate===null&&$close===null) continue;
        $list[]=['account'=>$t['account'],'mint'=>$i['mint'],'amount'=>(string)($i['tokenAmount']['amount']??'0'),'decimals'=>(int)($i['tokenAmount']['decimals']??0),
            'delegate'=>$delegate,'delegatedAmount'=>$delegate===null?'0':(string)($i['delegatedAmount']['amount']??'0'),'closeAuthority'=>$close];
    }
    usort($list,static fn($x,$y)=>($y['delegate']!==null&&$y['amount']!=='0')<=>($x['delegate']!==null&&$x['amount']!=='0'));
    return ['exists'=>$a!==null,'owner'=>$a['owner']??null,'executable'=>$a['executable']??false,'checked'=>count($all),'complete'=>$loaded===2,'found'=>count($list),'accounts'=>array_slice($list,0,100)];
}
// SOL deposits in token accounts. An empty account can be closed by its owner unless someone else may close it or fees were withheld in it.
function rentData(string $value): array {
    $a=account($value,'base64',['offset'=>0,'length'=>0]);
    $loaded=0;$all=tokenAccounts($value,$loaded);$list=[];$stuck=0;$empty=0;$used=0;
    foreach ($all as $t) {
        $i=$t['info'];
        if (($i['tokenAmount']['amount']??null)!=='0') { $used+=$t['lamports']-(($i['isNative']??false)===true?(int)($i['tokenAmount']['amount']??0):0); continue; }
        $withheld=false;
        foreach (is_array($i['extensions']??null)?$i['extensions']:[] as $e) if (($e['extension']??'')==='transferFeeAmount'&&(string)($e['state']['withheldAmount']??'0')!=='0') $withheld=true;
        if ($withheld||!in_array($i['closeAuthority']??$value,[$value],true)) { $stuck++; continue; }
        $empty+=$t['lamports'];$list[]=['account'=>$t['account'],'mint'=>$i['mint'],'lamports'=>(string)$t['lamports']];
    }
    usort($list,static fn($x,$y)=>(int)$y['lamports']<=>(int)$x['lamports']);
    return ['exists'=>$a!==null,'owner'=>$a['owner']??null,'executable'=>$a['executable']??false,'checked'=>count($all),'complete'=>$loaded===2,'empty'=>count($list),'stuck'=>$stuck,'emptyLamports'=>(string)$empty,'usedLamports'=>(string)$used,'accounts'=>array_slice($list,0,50)];
}
function scoreOf(string $value): array {
    require_once __DIR__.'/score-v1.php';
    return scoreData($value,walletData($value),microtime(true));
}
function transactionData(string $value): ?array {
    $tx=null;$status=null;$statusOk=false;$detailsOk=false;
    try {
        $r=rpc('getSignatureStatuses',[[$value],['searchTransactionHistory'=>true]]);
        if (!is_array($r['value']??null)||!array_key_exists(0,$r['value'])) throw new RuntimeException('Invalid signature status response.');
        $status=$r['value'][0];
        if ($status!==null&&(!is_array($status)||!isset($status['slot'])||!array_key_exists('err',$status))) throw new RuntimeException('Invalid status object.');
        $statusOk=true;
    } catch (RuntimeException $e) { $status=null; }
    try {
        $tx=rpc('getTransaction',[$value,['commitment'=>'confirmed','encoding'=>'jsonParsed','maxSupportedTransactionVersion'=>1]]);
        if ($tx!==null&&(!is_array($tx)||!isset($tx['slot']))) throw new RuntimeException('Invalid transaction details.');
        $detailsOk=true;
    } catch (RuntimeException $e) { $tx=null; }
    if (!$statusOk&&!$detailsOk) throw new RuntimeException('Both Solana transaction lookups failed. Retry shortly.');
    if ($status===null&&$tx===null) {
        if (!$statusOk||!$detailsOk) throw new RuntimeException('One RPC lookup failed; transaction absence cannot be established. Retry shortly.');
        return null;
    }
    $meta=is_array($tx['meta']??null)?$tx['meta']:null;
    $hasOutcome=($meta!==null&&array_key_exists('err',$meta))||$status!==null;
    $err=$meta!==null&&array_key_exists('err',$meta)?$meta['err']:($status['err']??null);
    $out=['slot'=>$tx['slot']??$status['slot']??null,'blockTime'=>$tx['blockTime']??null,'version'=>$tx['version']??null,
        'confirmationStatus'=>$status['confirmationStatus']??($tx!==null?'confirmed':'unknown'),
        'detailsAvailable'=>$tx!==null,'statusAvailable'=>$status!==null,
        'meta'=>$hasOutcome?['err'=>$err,'fee'=>$meta['fee']??null]:null,
        'signers'=>[],'programs'=>[],'solChanges'=>[],'tokenChanges'=>[]];
    if ($tx===null||$meta===null) return $out;
    $msg=$tx['transaction']['message']??[];
    $keys=array_values(array_filter($msg['accountKeys']??[],'is_array'));
    foreach ($keys as $i=>$k) {
        if (($k['signer']??false)===true) $out['signers'][]=$k['pubkey']??'';
        $delta=(int)($meta['postBalances'][$i]??0)-(int)($meta['preBalances'][$i]??0);
        if ($delta!==0) $out['solChanges'][]=['account'=>$k['pubkey']??'','lamports'=>$delta];
    }
    $programs=[];
    foreach ($msg['instructions']??[] as $ix) if (is_string($ix['programId']??null)) $programs[$ix['programId']]=true;
    foreach ($meta['innerInstructions']??[] as $set) foreach ($set['instructions']??[] as $ix) if (is_string($ix['programId']??null)) $programs[$ix['programId']]=true;
    $out['programs']=array_slice(array_keys($programs),0,30);
    $bal=[];
    foreach (['pre'=>'preTokenBalances','post'=>'postTokenBalances'] as $side=>$field) foreach ($meta[$field]??[] as $b) {
        $id=(string)($b['accountIndex']??'');
        $bal[$id]=($bal[$id]??['account'=>$keys[(int)($b['accountIndex']??-1)]['pubkey']??null,'owner'=>$b['owner']??null,'mint'=>$b['mint']??'','decimals'=>(int)($b['uiTokenAmount']['decimals']??0),'pre'=>'0','post'=>'0']);
        $bal[$id][$side]=(string)($b['uiTokenAmount']['amount']??'0');
    }
    foreach ($bal as $b) if ($b['pre']!==$b['post']) $out['tokenChanges'][]=$b;
    $out['solChanges']=array_slice($out['solChanges'],0,60);$out['tokenChanges']=array_slice($out['tokenChanges'],0,60);
    return $out;
}
function mintData(string $value): ?array {
    $a=account($value,'jsonParsed');
    if ($a===null) return null;
    $parsed=$a['data']['parsed']??null;
    $isMint=is_array($parsed)&&($parsed['type']??'')==='mint';
    $info=$isMint?($parsed['info']??[]):[];
    $names=[];
    foreach (is_array($info['extensions']??null)?$info['extensions']:[] as $e) if (is_string($e['extension']??null)) $names[]=$e['extension'];
    $out=['owner'=>$a['owner']??null,'isMint'=>$isMint,'extensions'=>$names,'confidentialTransferExtensionReported'=>in_array('confidentialTransferMint',$names,true),'token2022'=>($a['owner']??null)===TOKEN_2022];
    if (!$isMint) return $out;
    $out+=['supply'=>(string)($info['supply']??'0'),'decimals'=>(int)($info['decimals']??0),'mintAuthority'=>$info['mintAuthority']??null,'freezeAuthority'=>$info['freezeAuthority']??null,'holders'=>null];
    try {
        $r=rpc('getTokenLargestAccounts',[$value,['commitment'=>'confirmed']]);
        if (is_array($r['value']??null)) $out['holders']=array_map(static fn($h)=>['account'=>$h['address']??'','amount'=>(string)($h['amount']??'0')],array_slice($r['value'],0,20));
    } catch (RuntimeException $e) {}
    return $out;
}
function programData(string $value): ?array {
    $a=account($value,'base64',['offset'=>0,'length'=>0]);
    if ($a===null) return null;
    $d=['executable'=>$a['executable']??false,'owner'=>$a['owner']??null,'lamports'=>$a['lamports']??null,'space'=>$a['space']??null,'upgradeStatus'=>'not assessed'];
    if ($d['executable']!==true||$d['owner']!==LOADER_UPGRADEABLE) return $d;
    $d['upgradeStatus']='unknown';
    try {
        $p=account($value,'jsonParsed');
        $pointer=$p['data']['parsed']['info']['programData']??null;
        if (!is_string($pointer)||!base58Valid($pointer,32)) return $d;
        $d['programData']=$pointer;
        // ProgramData header: 4-byte enum, 8-byte slot, 1-byte option, 32-byte authority.
        $pd=account($pointer,'base64',['offset'=>0,'length'=>45]);
        $header=base64_decode($pd['data'][0]??'',true);
        if (($pd['owner']??null)===LOADER_UPGRADEABLE&&is_string($header)&&strlen($header)>=13&&substr($header,0,4)==="\x03\x00\x00\x00") {
            $parts=unpack('Vlo/Vhi',substr($header,4,8));
            $d['deploymentSlot']=$parts['hi']*4294967296+$parts['lo'];
            $tag=ord($header[12]);
            if ($tag===0) $d['upgradeStatus']='immutable';
            elseif ($tag===1&&strlen($header)>=45) {$d['upgradeStatus']='upgradeable';$d['upgradeAuthorityHex']=bin2hex(substr($header,13,32));}
        }
    } catch (RuntimeException $e) {}
    return $d;
}
try {
    $data=match($action){'score'=>scoreOf($value),'wallet'=>walletData($value),'approvals'=>approvalData($value),'rent'=>rentData($value),'transaction'=>transactionData($value),'mint'=>mintData($value),'program'=>programData($value)};
} catch (RuntimeException $e) { reply(502,['error'=>$e->getMessage()]); }
reply(200,['service'=>'ZYVORA','network'=>$network,'action'=>$action,'commitment'=>$action==='transaction'?($data['confirmationStatus']??'unknown'):'confirmed','data'=>$data]);
