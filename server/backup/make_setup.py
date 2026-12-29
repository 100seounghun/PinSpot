# 승훈님 컴퓨터에서 두 번 누를 파일 하나로 묶는다: python3 server/backup/make_setup.py 만들곳.cmd  (backup.ps1 = 날마다 도는 것, setup.ps1 = 처음 한 번 준비)
import os,re,sys
D=os.path.dirname(os.path.abspath(__file__)); b=open(D+'/backup.ps1',encoding='utf-8').read(); s=open(D+'/setup.ps1',encoding='utf-8').read()
assert not re.search(r"^'@",b,re.M); url=re.search(r"^\$url='[^']+'",b,re.M).group(0)
head='''@echo off
title PinSpot backup
set "PSF=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:PSF,[Text.Encoding]::UTF8); try{ Invoke-Expression $t.Substring($t.IndexOf('#PS'+'-START')) }catch{ Write-Host ''; Write-Host ('  ERROR: '+$_.Exception.Message) }"
echo.
pause
exit /b
'''
t=head+"#PS-START\n$code=@'\n"+b+"'@\n"+url+"\n"+s
open(sys.argv[1],'w',encoding='utf-8',newline='').write(t.replace('\n','\r\n'))
