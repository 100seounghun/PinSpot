# PinSpot 미리보기(대화창 옆 아티팩트)용 사본 생성 — 원본 index.html은 건드리지 않는다.
#  • 카카오 SDK(미리보기에선 보안정책으로 차단) → tools/kakao_preview_shim.js(좌표대로 핀·원이 찍히는 대역 지도)
#  • 데모 사진(picsum, 차단) → 페이지 안에서 만든 그림(SVG)
#  • localStorage 실패 대비(메모리 저장)
#  • 앱은 index.html + css/app.css + js/*.js 로 나뉘어 있다 → 미리보기는 한 파일이어야 해서 여기서 다시 한 파일로 붙인다
#    (js 파일마다 <script> 한 개씩 — 실제 사이트와 같은 순서·같은 동작)
import os, re, sys
D = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else 'index.html'
s = open(os.path.join(D, '..', SRC), encoding='utf-8').read()
def _inline(m):
    return open(os.path.join(D, '..', m.group(1)), encoding='utf-8').read()
s = re.sub(r'<link rel="stylesheet" href="(css/[^"?]+)(?:\?[^"]*)?">', lambda m: '<style>\n' + _inline(m) + '</style>', s)
s = re.sub(r'<script src="(js/[^"?]+)(?:\?[^"]*)?"></script>', lambda m: '<script>\n' + _inline(m) + '</script>', s)
shim = open(os.path.join(D, 'kakao_preview_shim.js'), encoding='utf-8').read()

def rep(old, new):
    global s
    assert s.count(old) >= 1, old[:60]
    s = s.replace(old, new, 1)

rep('<title>PinSpot — 내 주변 SNS</title>', '<title>PinSpot 미리보기</title>\n<meta name="claude:search" content="위치 기반 소셜 앱 PinSpot의 개발 중 미리보기 화면입니다. 홈 피드, 검색, 글쓰기, 프로필 화면을 눌러 볼 수 있습니다. 휴대폰 앱처럼 하단 탭과 카드형 피드로 되어 있습니다.">')
# 카카오 SDK <script src=...> 태그 → 대역 지도 인라인
s, n = re.subn(r'<script type="text/javascript"\s+src="https://dapi\.kakao\.com/[^"]*"\s+onerror="[^"]*"[^>]*></script>',
               lambda m: '<script>\n' + shim + '\n</script>', s, count=1)
assert n == 1, 'kakao script tag not found'
# 데모 사진: picsum URL → 시드별 그림
PVIMG = r"""<script>
function _pvImg(seed){
  let h=0; for(const c of String(seed)) h=(h*31+c.charCodeAt(0))>>>0;
  const P=[['#F6A04D','#E2557A','#5B3A8C'],['#7FC8F8','#4A90C2','#1F4E79'],['#F9D976','#F39C6B','#A0522D'],['#A8E6CF','#56AB91','#1E5945'],
           ['#C3B1E1','#8E6FC6','#3E2A6E'],['#FFD3B6','#FF8C94','#6B2D3C'],['#B5EAD7','#6CB4A8','#2F5D62'],['#FDE2E4','#E2A6C0','#7A4069']][h%8];
  const sx=20+h%60, hy=55+(h>>3)%20;
  const svg=`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 400'><desc>${seed}</desc><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${P[0]}'/><stop offset='1' stop-color='${P[1]}'/></linearGradient></defs><rect width='600' height='400' fill='url(#g)'/><circle cx='${sx*6}' cy='110' r='46' fill='#fff' opacity='.55'/><path d='M0 ${hy*4} Q150 ${hy*4-70} 300 ${hy*4-10} T600 ${hy*4-40} V400 H0Z' fill='${P[2]}' opacity='.55'/><path d='M0 ${hy*4+50} Q200 ${hy*4} 400 ${hy*4+40} T600 ${hy*4+30} V400 H0Z' fill='${P[2]}' opacity='.85'/></svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
</script>"""
rep('<script>', PVIMG + '\n<script>')
s, n = re.subn(r'`https://picsum\.photos/id/\$\{i\}/800/\$\{h\}`', '_pvImg(i)', s)
assert n >= 1, 'picsum templates %d' % n
# 저장 실패 대비
rep("  s: (k,v)=>_lsSet('ps_'+k, JSON.stringify(v)),",
    "  s: (k,v)=>{ try{ localStorage.getItem('ps_x'); }catch(e){ (window._psMem=window._psMem||{})[k]=v; return true; } return _lsSet('ps_'+k, JSON.stringify(v)); },")
rep("  g: (k,d)=>{ try{const v=localStorage.getItem('ps_'+k);return v?JSON.parse(v):d}catch{return d} },",
    "  g: (k,d)=>{ try{const v=localStorage.getItem('ps_'+k);return v?JSON.parse(v):d}catch{ const m=window._psMem; return (m&&k in m)?m[k]:d } },")
# 데모 데이터: 미리보기는 그림이 바뀌었으니 데모를 새로 만들게 버전 표시를 바꾼다
s = s.replace("const DEMO_VER=DEMO_REAL?'", "const DEMO_VER=DEMO_REAL?'pv-", 1)
os.makedirs(os.path.join(D, '..', '.preview'), exist_ok=True)
open(os.path.join(D, '..', '.preview', 'index.html'), 'w', encoding='utf-8').write(s)
print(len(s))
