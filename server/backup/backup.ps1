# 핀스팟 백업(시험용 서버) — 날마다 저절로 돈다. 받은 자료는 이 컴퓨터의 이 폴더에만 둔다.
#  자료\날짜.json = 글·댓글·회원 등 전부 / 사진\ = 사진 / 기록.txt = 언제 받았는지 / key.dat = 이 컴퓨터의 이 계정에서만 풀리는 열쇠
param([switch]$Now)
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$url='https://gvdhlsuhnvwgbrirgodw.supabase.co/functions/v1/backup'
$dir=Split-Path -Parent $MyInvocation.MyCommand.Path
$data=Join-Path $dir '자료'; $pics=Join-Path $dir '사진'; $log=Join-Path $dir '기록.txt'; $tmp=Join-Path $dir '받는중.json'
$mark=Join-Path $dir 'last.dat'; $day=Get-Date -Format 'yyyy-MM-dd'
$today=Join-Path $data ($day+'.json')
function Say($t){ Add-Content -LiteralPath $log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm')+'  '+$t) -Encoding UTF8; if($Now){ Write-Host $t } }
function Names($path){ $s=[IO.File]::ReadAllText($path); $a=$s.IndexOf('"files"'); if($a -lt 0){ return @() }; $b=$s.IndexOf(']',$a); @([regex]::Matches($s.Substring($a,$b-$a),'[0-9a-f-]{36}/[0-9a-f-]{36}/[r0-9-]{1,6}\.jpg') | ForEach-Object { $_.Value }) }   # 사진 이름 목록은 덩어리 맨 앞에 있다
function PicPath($n){ $p=$pics; foreach($x in $n.Split('/')){ $p=Join-Path $p $x }; $p }
try{
  if(!$Now -and (Test-Path -LiteralPath $mark) -and [IO.File]::ReadAllText($mark).Trim() -eq $day){ exit 0 }   # 하루 두 번 불리지만 오늘 것을 다 받았으면 쉰다
  New-Item -ItemType Directory -Force -Path $data,$pics | Out-Null
  $sec=ConvertTo-SecureString ([IO.File]::ReadAllText((Join-Path $dir 'key.dat')).Trim()); $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  $head=@{'x-key'=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}; [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  function Ask($body,$file){ $a=@{Uri=$url;Method='Post';Headers=$head;ContentType='application/json; charset=utf-8';Body=$body;UseBasicParsing=$true;TimeoutSec=300}; if($file){ Invoke-WebRequest @a -OutFile $file } else { Invoke-WebRequest @a } }
  # 1) 글과 회원
  Ask '{"op":"data"}' $tmp
  $txt=[IO.File]::ReadAllText($tmp); $d=$txt | ConvertFrom-Json; $txt=$null
  if($null -eq $d.'public.profiles' -or $null -eq $d.'private.posts'){ throw '받은 자료가 온전하지 않아요' }
  $people=@($d.'public.profiles').Count; $posts=@($d.'private.posts').Count; $d=$null
  # 2) 아직 없는 사진만
  $all=@(Names $tmp); $new=0
  for($try=0;$try -lt 2;$try++){
    $need=@($all | Where-Object { !(Test-Path -LiteralPath (PicPath $_)) }); if(!$need.Count){ break }
    for($i=0;$i -lt $need.Count;$i+=100){
      $part=@($need[$i..([Math]::Min($i+99,$need.Count-1))]); $r=(Ask (ConvertTo-Json -Compress @{op='urls';names=$part})).Content | ConvertFrom-Json
      foreach($f in @($r)){ if(!$f -or $part -notcontains $f.name){ continue }; $to=PicPath $f.name
        try{ New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) | Out-Null; Invoke-WebRequest -UseBasicParsing -Uri $f.url -OutFile ($to+'.part') -TimeoutSec 120; if((Get-Item -LiteralPath ($to+'.part')).Length -gt 0){ Move-Item -Force -LiteralPath ($to+'.part') -Destination $to; $new++ } }catch{ } } } }
  $miss=@($all | Where-Object { !(Test-Path -LiteralPath (PicPath $_)) }).Count
  # 3) 갑자기 반 넘게 줄었으면 서버 쪽 사고일 수 있으니 옛 백업을 지우지 않는다
  $old=@(Get-ChildItem -LiteralPath $data -Filter '*.json' | Sort-Object Name); $keep=$false
  if($old.Count){ $was=@(([IO.File]::ReadAllText($old[-1].FullName) | ConvertFrom-Json).'public.profiles').Count; if($people*2 -lt $was){ $keep=$true; Say "주의: 회원이 $was 명에서 $people 명으로 줄었어요. 옛 백업은 지우지 않고 둬요" } }
  Move-Item -Force -LiteralPath $tmp -Destination $today
  # 4) 30일 지난 것은 지운다(사람들이 지운 글과 사진이 여기에 계속 남지 않게)
  if(!$keep){ $cut=(Get-Date).AddDays(-30).ToString('yyyy-MM-dd'); Get-ChildItem -LiteralPath $data -Filter '*.json' | Where-Object { $_.BaseName -lt $cut } | Remove-Item -Force
    $live=@{}; Get-ChildItem -LiteralPath $data -Filter '*.json' | ForEach-Object { Names $_.FullName | ForEach-Object { $live[(PicPath $_)]=1 } }
    Get-ChildItem -LiteralPath $pics -Recurse -File | Where-Object { !$live.ContainsKey($_.FullName) } | Remove-Item -Force }
  if($miss){ Say "글은 받았지만 사진 $miss 장을 못 받았어요. 다음에 다시 받아요"; exit 1 }
  Ask (ConvertTo-Json -Compress @{op='done';n=$all.Count}) | Out-Null; [IO.File]::WriteAllText($mark,$day)
  Say "다 받았어요 · 회원 $people 명 · 글 $posts 개 · 사진 $($all.Count)장(새로 $new 장)"; exit 0
}catch{ $m=$_.Exception.Message; try{ if($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 403){ $m='서버가 이 컴퓨터의 열쇠를 몰라요' } }catch{ }
  Remove-Item -Force -LiteralPath $tmp -ErrorAction SilentlyContinue; Say "못 받았어요: $m"; exit 1 }
