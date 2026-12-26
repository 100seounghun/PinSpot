#!/usr/bin/env python3
# 견본 글 규칙 검사 — 미리보기(.preview/index.html)를 열어 tools/demo_check.js를 돌리고 규칙마다 '맞음/틀림'을 찍는다.
#  쓰는 법:  python3 tools/build_preview.py && python3 tools/demo_check.py
#  · 실제 축제 자료가 받아지면 견본 축제 검사는 건너뛴다(--fest-off: 관광공사 요청을 막아 견본 축제로 본다 — 기본).
#  · 위치는 --loc 위도,경도 (기본: 인천 부평).  다른 동네에서도 틀리는 것이 없는지 보려면 --loc 37.4979,127.0276 처럼.
import sys, os, re, json
from playwright.sync_api import sync_playwright

D = os.path.dirname(os.path.abspath(__file__))
loc = (37.50747, 126.71112)
fest_off = '--fest-on' not in sys.argv
for i, a in enumerate(sys.argv):
    if a == '--loc' and i + 1 < len(sys.argv):
        loc = tuple(float(x) for x in sys.argv[i + 1].split(','))

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 393, 'height': 742}, has_touch=True, is_mobile=True, locale='ko-KR', timezone_id='Asia/Seoul',
                        geolocation={'latitude': loc[0], 'longitude': loc[1], 'accuracy': 20}, permissions=['geolocation'])
    p = ctx.new_page()
    errs = []
    p.on('pageerror', lambda e: errs.append(str(e)[:200]))
    if fest_off:
        p.route(re.compile(r'^https://apis\.data\.go\.kr/.*'), lambda r: r.abort())
    p.goto('file://' + os.path.join(D, '..', '.preview', 'index.html'))
    p.wait_for_timeout(1500)
    btn = p.query_selector('#locPrompt .btn-pri')
    if btn and btn.is_visible():
        btn.tap()
    p.wait_for_timeout(6000)   # 견본 만들기 + 글 카드 그리기 + 주소 채우기
    res = p.evaluate(open(os.path.join(D, 'demo_check.js'), encoding='utf-8').read())
    info = p.evaluate("()=>({n:S.posts().filter(_isDemoPost).length, ck:S.g('checkins',[]).filter(c=>c._demo).length, ver:S.g('demoVer','')})")
    b.close()

bad = [r for r in res if not r['ok']]
print(f"견본 글 {info['n']}개 · 견본 체크인 {info['ck']}개 · 버전 {info['ver']} · 위치 {loc[0]},{loc[1]}")
for r in res:
    print(('  맞음  ' if r['ok'] else '✗ 틀림  ') + r['name'] + (('   [' + r['detail'][:150] + ']') if r['detail'] else ''))
if errs:
    print('화면 오류:', errs[:5])
print(f"\n{len(res) - len(bad)}/{len(res)} 맞음" + ('' if not bad else f" — 틀림 {len(bad)}개"))
sys.exit(1 if bad or errs else 0)
