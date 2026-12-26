# 화면 모양 점검(12-27 밤): 옆으로 넘기는 칸(스냅) 안에서 지금 보이는 칸의 내용이 그 칸 밖으로 나가 있는 것,
#  화면 가장자리에 걸려 잘린 글자·버튼을 찾는다. 홈을 끝까지 내려가며 묶음·사진 글마다, 그리고 주요 화면 16곳.
#  쓰는 법:  python3 tools/build_preview.py && python3 tools/qa_geo.py prev360     (prev393 · real393 · real360도 있다)
#  · 이 검사가 잡은 것: 묶음 맨 앞 사진 칸이 화면보다 86px 넓어져 `사진 한국관광공사` 글자가 화면 밖에 있던 것.
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_user import *
GEO = """()=>{
  const out=[]; const W=innerWidth;
  const vis=e=>{const r=e.getBoundingClientRect(); return r.width>1&&r.height>1&&r.bottom>0&&r.top<innerHeight};
  const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.split(' ').slice(0,2).join('.'):'');
  const isScroller=e=>{const cs=getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowX) && e.scrollWidth>e.clientWidth+2};
  // 1) 스냅 넘김 칸
  document.querySelectorAll('*').forEach(sc=>{
    const cs=getComputedStyle(sc); if(!/(auto|scroll)/.test(cs.overflowX)) return; if(!/x/.test(cs.scrollSnapType||'')) return; if(!vis(sc)) return;
    const sr=sc.getBoundingClientRect();
    const page=[...sc.children].find(c=>{const r=c.getBoundingClientRect(); return Math.abs(r.left-sr.left)<3 && r.width>10});
    if(!page) return;
    const pr=page.getBoundingClientRect();
    if(Math.abs(pr.width-sr.width)>2 && pr.width>sr.width) out.push('칸이 넘김 틀보다 넓음: '+name(sc)+' > '+name(page)+' '+Math.round(pr.width)+'/'+Math.round(sr.width));
    page.querySelectorAll('*').forEach(e=>{ if(!vis(e)) return; const r=e.getBoundingClientRect();
      // 안쪽에 또 다른 넘김 틀이 있으면 그 안의 것은 그 틀이 따로 본다
      let p=e.parentElement, nested=false; while(p && p!==page){ if(isScroller(p)){ nested=true; break; } p=p.parentElement; }
      if(nested) return;
      if(r.right>sr.right+2 || r.left<sr.left-2){ const t=(e.innerText||'').trim().slice(0,16); out.push('칸 밖으로 나감: '+name(sc)+' » '+name(e)+(t?' "'+t+'"':'')+' x='+Math.round(r.left)+'~'+Math.round(r.right)+' (칸 '+Math.round(sr.left)+'~'+Math.round(sr.right)+')'); }
    });
  });
  // 2) 화면 오른쪽·왼쪽 가장자리에 걸린 글자·버튼(옆으로 미는 줄 안은 빼고)
  document.querySelectorAll('button,a,span,div,p,h1,h2,h3,h4,b,small,label,input,textarea').forEach(e=>{
    if(!vis(e)) return; const r=e.getBoundingClientRect(); if(!(r.left<W-1 && r.right>W+2) && !(r.left<-2 && r.right>1)) return;
    const own=[...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim()); const btn=/^(BUTTON|A|INPUT|TEXTAREA)$/.test(e.tagName);
    if(!own && !btn) return;
    let p=e.parentElement, inScroll=false; while(p){ if(isScroller(p) || /(auto|scroll)/.test(getComputedStyle(p).overflowX)){ inScroll=true; break; } p=p.parentElement; }
    if(inScroll) return;
    const top=document.elementFromPoint(Math.min(W-2,Math.max(1,r.left+2)), Math.min(innerHeight-2,Math.max(1,r.top+r.height/2)));
    if(top && !(e===top||e.contains(top)||top.contains(e))) return;   // 다른 것에 덮여 안 보이는 것은 뺀다
    out.push('가장자리에 걸림: '+name(e)+' "'+(e.innerText||e.value||'').trim().slice(0,18)+'" x='+Math.round(r.left)+'~'+Math.round(r.right));
  });
  return [...new Set(out)];
}"""
def scan(a, label):
    r=a.js(GEO)
    print(f'■ {label}:', '없음' if not r else ''); [print('    ',x) for x in r[:12]]
    return r
def run(mode, w, tour):
    a=App(mode, tour=tour, w=w, h=740); a.open(); a.wait(6500 if mode=='real' else 2800)
    print(f'===== {mode} 폭 {w}')
    scan(a,'홈 맨 위')
    # 홈을 내려가며 묶음·사진 글마다
    seen=set()
    for k in range(34):
        a.swipe(w//2,600,dy=-430,hold=100,wait=380,steps=8,ms=8)
        r=a.js(GEO)
        for x in r:
            if x not in seen: seen.add(x); print('    [홈 내리는 중]', x)
    def reset():
        for _ in range(6):
            st=a.state()
            if st['ask']: a.tap('.ui-ask .ua-no',quiet=True); a.wait(300); continue
            if not st['back']: break
            a.js("()=>history.back()"); a.wait(450)
        a.js("()=>{const h=document.getElementById('s-home'); if(h) h.scrollTo(0,0)}"); a.wait(400)
        if a.state()['tab']!='home': a.tap('#tb-home',quiet=True); a.wait(900)
    reset()
    a.tap('#feedWrap [id^="pc-"] .pc-img',wait=1000); scan(a,'게시물 상세'); reset()
    a.tap('#tb-search',wait=900); a.tap('#srchInp',wait=400); a.type('역 앞'); a.wait(1500 if mode=='prev' else 2600); scan(a,'검색 목록')
    a.tap('#srchAc > * >> nth=0',wait=2200); scan(a,'검색 첫 줄(장소·지역)'); reset()
    a.tap('#tb-profile',wait=1300); scan(a,'내 프로필'); a.tap('#s-profile .ps-opt >> nth=1',wait=800); scan(a,'체크인 칸'); a.tap('#s-profile .ps-opt >> nth=2',wait=800); scan(a,'저장 칸'); reset()
    a.tap('#tb-messages',wait=900); scan(a,'메시지'); a.tap('#dmListWrap .dm-item',wait=800); scan(a,'채팅'); reset()
    a.tap('#bellBtn',wait=900); scan(a,'알림'); a.tap('#ntfSubActivity',wait=600); scan(a,'알림 내 활동'); reset()
    a.tap('#settingsBtn',wait=900); scan(a,'설정'); reset()
    a.tap('#tb-post',wait=700); a.tap('.mk-pop-opt:has-text("핀")',wait=1300); scan(a,'글쓰기 ①'); a.tap('#mkNext',wait=1200); scan(a,'글쓰기 ②'); a.tap('#stNextBtn',wait=1400); scan(a,'글쓰기 ③'); reset()
    if a.state()['ask']: a.tap('.ui-ask .ua-no',quiet=True); a.wait(300)
    a.tap('#homeCkBtn',wait=1800 if mode=='prev' else 4000); scan(a,'체크인 창'); reset()
    print('오류:', a.errs); a.close()
which=sys.argv[1] if len(sys.argv)>1 else 'prev360'
if which=='prev360': run('prev',360,'off')
elif which=='prev393': run('prev',393,'off')
elif which=='real393': run('real',393,'cache')
elif which=='real360': run('real',360,'cache')
