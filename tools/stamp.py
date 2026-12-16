# 올리기 직전에 실행: 설정 맨 아래 버전 시각(#appVer)과 css·js 주소 뒤의 ?v= 값을 지금 시각(한국 시간)으로 바꾼다.
#  ?v= 값이 바뀌어야 휴대폰이 예전 css·js를 붙들고 있지 않고 새 파일을 받는다.
#  사용: python3 tools/stamp.py [파일이름]   (기본 index.html)
import os, re, sys, datetime
D = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(D, '..', sys.argv[1] if len(sys.argv) > 1 else 'index.html')
now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
label, v = now.strftime('%m-%d %H:%M'), now.strftime('%m%d%H%M')
s = open(F, encoding='utf-8').read()
s, n1 = re.subn(r'(id="appVer"[^>]*>)[^<]*', lambda m: m.group(1) + '버전 ' + label, s, count=1)
s, n2 = re.subn(r'((?:css|js)/[^"?]+)\?v=[^"]*', lambda m: m.group(1) + '?v=' + v, s)
assert n1 == 1 and n2 >= 2, (n1, n2)
open(F, 'w', encoding='utf-8').write(s)
print('버전 ' + label)
