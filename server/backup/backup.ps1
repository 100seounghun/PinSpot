# 핀스팟 백업(시험용 서버) — 날마다 저절로 돈다. 받은 자료는 이 컴퓨터의 이 폴더에만 둔다.
#  자료\날짜.lock = 글·댓글·회원 등 전부 / 사진\….jpg.lock = 사진 / 기록.txt = 언제 받았는지 / key.dat = 이 컴퓨터의 이 계정에서만 풀리는 열쇠
#  .lock = 잠근 파일(1-2): 디스크에는 잠그지 않은 것을 쓰지 않는다. 푸는 열쇠는 key.dat에서 셈하므로 폴더만 복사해 가서는 못 연다.
#  열어 보기: powershell -ExecutionPolicy Bypass -File backup.ps1 -Open 2027-01-02  → '열어 본 자료' 폴더에 풀린다. 다 보면 그 폴더를 지운다.
param([switch]$Now,[string]$Open)
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$url='https://gvdhlsuhnvwgbrirgodw.supabase.co/functions/v1/backup'
$dir=Split-Path -Parent $MyInvocation.MyCommand.Path
$data=Join-Path $dir '자료'; $pics=Join-Path $dir '사진'; $log=Join-Path $dir '기록.txt'
$mark=Join-Path $dir 'last.dat'; $day=Get-Date -Format 'yyyy-MM-dd'
$today=Join-Path $data ($day+'.lock')
function Say($t){ Add-Content -LiteralPath $log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm')+'  '+$t) -Encoding UTF8; if($Now){ Write-Host $t } }
function Names($s){ $a=$s.IndexOf('"files"'); if($a -lt 0){ return @() }; $b=$s.IndexOf(']',$a); @([regex]::Matches($s.Substring($a,$b-$a),'[0-9a-f-]{36}/[0-9a-f-]{36}/[r0-9-]{1,6}\.jpg') | ForEach-Object { $_.Value }) }   # 사진 이름 목록은 덩어리 맨 앞에 있다
function PicPath($n){ $p=$pics; foreach($x in $n.Split('/')){ $p=Join-Path $p $x }; $p+'.lock' }
# 잠그기·풀기: 파일 = 'PSL1' + 처음 값 16 + 잠근 내용 + 확인표 32(한 글자라도 바뀌었으면 풀지 않는다)
function Mac($k,$b,$n){ $h=New-Object Security.Cryptography.HMACSHA256(,$k); try{ ,$h.ComputeHash($b,0,$n) }finally{ $h.Dispose() } }
function Lock($path,$bytes){
  $aes=[Security.Cryptography.Aes]::Create(); $aes.Key=$script:kEnc; $aes.GenerateIV(); $c=$aes.CreateEncryptor().TransformFinalBlock($bytes,0,$bytes.Length)
  $o=New-Object byte[] (52+$c.Length); [Text.Encoding]::ASCII.GetBytes('PSL1').CopyTo($o,0); $aes.IV.CopyTo($o,4); $c.CopyTo($o,20); $aes.Dispose(); (Mac $script:kMac $o (20+$c.Length)).CopyTo($o,20+$c.Length)
  [IO.File]::WriteAllBytes($path+'.part',$o); Move-Item -Force -LiteralPath ($path+'.part') -Destination $path }
function Unlock($path){
  $o=[IO.File]::ReadAllBytes($path); $n=$o.Length-32; if($n -lt 36 -or [Text.Encoding]::ASCII.GetString($o,0,4) -ne 'PSL1'){ throw "잠근 파일이 아니에요: $path" }
  $m=Mac $script:kMac $o $n; $d=0; for($i=0;$i -lt 32;$i++){ $d=$d -bor ($m[$i] -bxor $o[$n+$i]) }; if($d){ throw "파일이 바뀌었거나 열쇠가 달라요: $path" }
  $aes=[Security.Cryptography.Aes]::Create(); $aes.Key=$script:kEnc; $iv=New-Object byte[] 16; [Array]::Copy($o,4,$iv,0,16); $aes.IV=$iv; $r=$aes.CreateDecryptor().TransformFinalBlock($o,20,$n-20); $aes.Dispose(); ,$r }
function Text($path){ [Text.Encoding]::UTF8.GetString((Unlock $path)) }
function Same($a,$b){ $h=[Security.Cryptography.SHA256]::Create(); [Convert]::ToBase64String($h.ComputeHash($a)) -eq [Convert]::ToBase64String($h.ComputeHash($b)) }
function LockOld($f,$to){ $b=[IO.File]::ReadAllBytes($f.FullName); Lock $to $b; if(Same (Unlock $to) $b){ Remove-Item -Force -LiteralPath $f.FullName } else { throw "잠그지 못했어요: $($f.Name)" } }   # 풀어 봐서 똑같을 때만 잠그지 않은 것을 지운다
try{
  if(!$Now -and !$Open -and (Test-Path -LiteralPath $mark) -and [IO.File]::ReadAllText($mark).Trim() -eq $day){ exit 0 }   # 하루 두 번 불리지만 오늘 것을 다 받았으면 쉰다
  New-Item -ItemType Directory -Force -Path $data,$pics | Out-Null
  $sec=ConvertTo-SecureString ([IO.File]::ReadAllText((Join-Path $dir 'key.dat')).Trim()); $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  $head=@{'x-key'=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}; [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  $kb=[Text.Encoding]::UTF8.GetBytes($head['x-key']); foreach($x in 'enc','mac'){ $v=[Text.Encoding]::ASCII.GetBytes('pinspot-file-'+$x); $k=Mac $kb $v $v.Length; if($x -eq 'enc'){ $script:kEnc=$k } else { $script:kMac=$k } }   # 서버가 가진 지문으로는 셈할 수 없다
  if($Open){ $from=Join-Path $data ($Open+'.lock'); if(!(Test-Path -LiteralPath $from)){ Write-Host "그날 것이 없어요: $Open"; exit 1 }
    $to=Join-Path $dir '열어 본 자료'; New-Item -ItemType Directory -Force -Path $to | Out-Null; $b=Unlock $from; [IO.File]::WriteAllBytes((Join-Path $to ($Open+'.json')),$b); $c=0
    foreach($n in (Names ([Text.Encoding]::UTF8.GetString($b)))){ $q=PicPath $n; if(Test-Path -LiteralPath $q){ $g=$to; foreach($x in ('사진/'+$n).Split('/')){ $g=Join-Path $g $x }; New-Item -ItemType Directory -Force -Path (Split-Path -Parent $g) | Out-Null; [IO.File]::WriteAllBytes($g,(Unlock $q)); $c++ } }
    Write-Host "풀었어요 · 사진 $c 장 · $to"; Write-Host '다 보면 이 폴더를 지워 주세요.'; exit 0 }
  Get-ChildItem -LiteralPath $data,$pics -Recurse -Filter '*.part' | Remove-Item -Force
  foreach($f in @(Get-ChildItem -LiteralPath $data -Filter '*.json')){ LockOld $f (Join-Path $data ($f.BaseName+'.lock')) }   # 예전에 잠그지 않고 받아 둔 것
  foreach($f in @(Get-ChildItem -LiteralPath $pics -Recurse -File -Filter '*.jpg')){ LockOld $f ($f.FullName+'.lock') }
  Remove-Item -Force -LiteralPath (Join-Path $dir '받는중.json') -ErrorAction SilentlyContinue
  function Ask($body){ $a=@{Uri=$url;Method='Post';Headers=$head;ContentType='application/json; charset=utf-8';Body=$body;UseBasicParsing=$true;TimeoutSec=300}; Invoke-WebRequest @a }
  # 1) 글과 회원
  $raw=(Ask '{"op":"data"}').RawContentStream.ToArray(); $txt=[Text.Encoding]::UTF8.GetString($raw); $d=$txt | ConvertFrom-Json
  if($null -eq $d.'public.profiles' -or $null -eq $d.'private.posts'){ throw '받은 자료가 온전하지 않아요' }
  $people=@($d.'public.profiles').Count; $posts=@($d.'private.posts').Count; $d=$null
  # 2) 아직 없는 사진만
  $all=@(Names $txt); $txt=$null; $new=0
  for($try=0;$try -lt 2;$try++){
    $need=@($all | Where-Object { !(Test-Path -LiteralPath (PicPath $_)) }); if(!$need.Count){ break }
    for($i=0;$i -lt $need.Count;$i+=100){
      $part=@($need[$i..([Math]::Min($i+99,$need.Count-1))]); $r=(Ask (ConvertTo-Json -Compress @{op='urls';names=$part})).Content | ConvertFrom-Json
      foreach($f in @($r)){ if(!$f -or $part -notcontains $f.name){ continue }; $to=PicPath $f.name
        try{ New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) | Out-Null; $pb=(Invoke-WebRequest -UseBasicParsing -Uri $f.url -TimeoutSec 120).RawContentStream.ToArray(); if($pb.Length -gt 0){ Lock $to $pb; $new++ } }catch{ } } } }
  $miss=@($all | Where-Object { !(Test-Path -LiteralPath (PicPath $_)) }).Count
  # 3) 갑자기 반 넘게 줄었으면 서버 쪽 사고일 수 있으니 옛 백업을 지우지 않는다
  $old=@(Get-ChildItem -LiteralPath $data -Filter '*.lock' | Sort-Object Name); $keep=$false
  if($old.Count){ $was=@(((Text $old[-1].FullName) | ConvertFrom-Json).'public.profiles').Count; if($people*2 -lt $was){ $keep=$true; Say "주의: 회원이 $was 명에서 $people 명으로 줄었어요. 옛 백업은 지우지 않고 둬요" } }
  Lock $today $raw; $raw=$null
  # 4) 30일 지난 것은 지운다(사람들이 지운 글과 사진이 여기에 계속 남지 않게)
  if(!$keep){ $cut=(Get-Date).AddDays(-30).ToString('yyyy-MM-dd'); Get-ChildItem -LiteralPath $data -Filter '*.lock' | Where-Object { $_.BaseName -lt $cut } | Remove-Item -Force
    $live=@{}; Get-ChildItem -LiteralPath $data -Filter '*.lock' | ForEach-Object { Names (Text $_.FullName) | ForEach-Object { $live[(PicPath $_)]=1 } }
    Get-ChildItem -LiteralPath $pics -Recurse -File | Where-Object { !$live.ContainsKey($_.FullName) } | Remove-Item -Force }
  if($miss){ Say "글은 받았지만 사진 $miss 장을 못 받았어요. 다음에 다시 받아요"; exit 1 }
  Ask (ConvertTo-Json -Compress @{op='done';n=$all.Count}) | Out-Null; [IO.File]::WriteAllText($mark,$day)
  Say "다 받았어요 · 회원 $people 명 · 글 $posts 개 · 사진 $($all.Count)장(새로 $new 장)"; exit 0
}catch{ $m=$_.Exception.Message; try{ if($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 403){ $m='서버가 이 컴퓨터의 열쇠를 몰라요' } }catch{ }
  Say "못 받았어요: $m"; exit 1 }
