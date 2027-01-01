$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$dir=Join-Path $env:USERPROFILE 'PinSpotBackup'; $ps=Join-Path $dir 'backup.ps1'; $kf=Join-Path $dir 'key.dat'; $utf=New-Object Text.UTF8Encoding($true)
Write-Host ''; Write-Host '  핀스팟 백업 준비'; Write-Host ''
New-Item -ItemType Directory -Force -Path $dir | Out-Null
[IO.File]::WriteAllText($ps,$code,$utf)
[IO.File]::WriteAllText((Join-Path $dir '읽어 주세요.txt'),"핀스팟 백업 폴더예요. 날마다 낮 12시 40분(못 받은 날은 밤 9시 40분)에 저절로 받아요.`r`n컴퓨터가 꺼져 있었으면 켜진 뒤에 받아요. 30일이 지난 것은 저절로 지워져요.`r`n`r`n다른 사람의 글과 메시지가 들어 있어서 파일을 잠가 두었어요(.lock). 이 컴퓨터의 이 윈도우 계정에서만 열려요.`r`nkey.dat 을 지우면 아무도 못 열게 되니 지우지 마세요. 윈도우를 새로 깔거나 계정을 바꾸기 전에는 먼저 대화창에 알려 주세요.`r`n이 폴더를 누구에게 보내거나 인터넷에 올리지 마세요.`r`n그만두려면: 시작 버튼 > '작업 스케줄러' > PinSpotBackup 을 지우고 이 폴더를 지우면 돼요.",$utf)
# 열쇠: 이 컴퓨터에서 만들고 이 윈도우 계정에서만 풀리게 잠가 둔다. 서버와 대화창에는 '지문'만 간다(지문으로는 열쇠를 알아낼 수 없다)
if(!(Test-Path -LiteralPath $kf)){ $b=New-Object byte[] 32; $rng=[Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($b); $rng.Dispose(); $key=-join($b | ForEach-Object { $_.ToString('x2') })
  [IO.File]::WriteAllText($kf,(ConvertTo-SecureString $key -AsPlainText -Force | ConvertFrom-SecureString)) }
else{ $p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR((ConvertTo-SecureString ([IO.File]::ReadAllText($kf).Trim()))); $key=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) }
$sha=[Security.Cryptography.SHA256]::Create(); $fp=-join($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($key)) | ForEach-Object { $_.ToString('x2') })
# 날마다 받는 예약(관리자 권한 없이, 이 계정으로)
$arg="-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$ps`""
try{
  $set=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)
  Register-ScheduledTask -TaskName 'PinSpotBackup' -Description '핀스팟 백업을 받아 둡니다' -Action (New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg) -Trigger @((New-ScheduledTaskTrigger -Daily -At '12:40'),(New-ScheduledTaskTrigger -Daily -At '21:40')) -Settings $set -Force | Out-Null
}catch{ Write-Host "  [주의] 날마다 받는 예약을 못 만들었어요: $($_.Exception.Message)"; Write-Host '  이 줄을 대화창에 알려 주세요.'; Write-Host '' }
$copied=$false; try{ Set-Clipboard -Value "백업 지문 $fp"; $copied=$true }catch{ }
Write-Host '  준비가 끝났어요. 아래 줄을 대화창에 붙여 넣어 주세요.'; if($copied){ Write-Host '  (이미 복사해 두었어요. 대화창에서 Ctrl+V 만 누르면 돼요)' }
Write-Host ''; Write-Host "  백업 지문 $fp"; Write-Host ''
Write-Host '  비밀번호가 아니라 이 컴퓨터를 알아보는 표시라 대화창에 적어도 괜찮아요.'
Write-Host '  이 창은 그대로 두세요. 등록되면 첫 백업을 바로 받아요. (기다리는 중)'
for($i=0;$i -lt 180;$i++){
  $st=0; try{ Invoke-WebRequest -UseBasicParsing -Uri $url -Method Post -Headers @{'x-key'=$key} -ContentType 'application/json' -Body '{"op":"ping"}' -TimeoutSec 20 | Out-Null; $st=200 }catch{ try{ $st=[int]$_.Exception.Response.StatusCode }catch{ } }
  if($st -eq 400){ Write-Host ''; Write-Host '  등록됐어요. 첫 백업을 받을게요.'; & $ps -Now; $ok=$LASTEXITCODE -eq 0; Write-Host ''; if($ok){ Write-Host '  끝났어요. 이 창을 닫고 대화창에 "했어"라고 적어 주세요.' }else{ Write-Host '  첫 백업을 다 받지 못했어요. 이 화면을 대화창에 알려 주세요.' }; return }
  Start-Sleep -Seconds 10 }
Write-Host ''; Write-Host '  아직 등록이 안 됐어요. 창을 닫아도 괜찮아요. 등록된 뒤 예약된 시각에 저절로 받아요.'
