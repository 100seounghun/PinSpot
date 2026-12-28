# 지역 이름 여러 개로 `○○ 둘러보기` 화면을 끝까지 내려, 나온 묶음·글이 그 지역 범위 밖인지 잰다(CLAUDE.md 점검 방법 ⑨).
#  쓰는 법: python3 tools/qa_region.py [대구,부산,…]   (실제 카카오로 연다, 6분쯤)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from qa_user import *
RGS=sys.argv[1].split(',') if len(sys.argv)>1 else '대구,부산,서울,인천,광주,대전,울산,세종,수원,춘천,강릉,전주,제주,서귀포,경주,여수,부평,홍대,강남,성수,해운대,중구,동구,고성,화천,평창,보령,거제,포천,횡성,양평,가평,속초,안동,대천,남구,북구,서구,강서,송도'.split(',')
a=App(mode='real'); a.open(); a.wait(5000)
print('축제 자료', a.js("()=>(_evtSrc||[]).length"))
a.tap('#tb-search',quiet=True); a.wait(800)
JS="""()=>{ const rg=_srchRegion; if(!rg) return null; const R=rg.radius||10000; const out=[]; const km=(la,ln)=>Math.round(dist(rg.lat,rg.lng,la,ln)/100)/10;
  document.querySelectorAll('#srchRegionFeed > *').forEach(c=>{
    if(c.classList.contains('hp-sec')){ const k=c.dataset.hot||c.dataset.popular||c.dataset.fest||''; const g=_hotPlaceCache[k]||{}; const t=(c.querySelector('.hp-tag')||{}).textContent||'';
      const far=(g.posts||[]).map(p=>km(p.lat,p.lng)).filter(d=>d>R/1000*1.5+ (g.r||1000)/1000).length;
      out.push({k:'B',t,name:g.name||k,d:g.lat?km(g.lat,g.lng):-1,addr:(g.ev&&g.ev.place)||'',n:(g.posts||[]).length,far}); }
    else if(c.classList.contains('post-card')){ const p=S.posts().find(x=>'pc-'+x.id===c.id); if(p) out.push({k:'P',d:km(p.lat,p.lng),place:p.place||''}); }
  });
  return {name:rg.name, R:R/1000, head:(document.querySelector('#rgHead')||{}).innerText||'', items:out, empty:(document.querySelector('#srchRegionFeed .empty h4')||{}).textContent||''}; }"""
def typeq(q):
    a.tap('#srchInp',quiet=True); a.wait(250); a.p.keyboard.press('Control+A'); a.p.keyboard.press('Backspace'); a.wait(150); a.type(q); a.wait(2200)
bad=0
for q in RGS:
    typeq(q)
    rows=a.js("()=>[...document.querySelectorAll('#srchAc .sac-item')].slice(0,4).map(r=>r.innerText)")
    nth=next((i for i,x in enumerate(rows) if '둘러보기' in x),-1)
    if nth<0: print(f'■ {q}: 지역 줄 없음 → {[x[:24] for x in rows[:2]]}'); a.tap('#srchClear',quiet=True); continue
    for label in ('둘러보기',):
        a.tap('#srchAc .sac-item',nth=nth,wait=2500,quiet=True)
        for _ in range(30):   # 아래로 끝까지 이어 붙인다
            if a.js("()=>!!document.querySelector('#srchRegionFeed .feed-end')"): break
            a.p.mouse.move(200,600); a.p.mouse.wheel(0,1800); a.wait(220)
        r=a.js(JS)
        if not r: print(f'■ {q} {label}: 안 열림'); continue
        B=[x for x in r['items'] if x['k']=='B']; P=[x for x in r['items'] if x['k']=='P']
        lim=r['R']*1.5
        fb=[x for x in B if x['d']>lim]; fp=[x for x in P if x['d']>r['R']+0.05]; fin=[x for x in B if x['far']]
        mark='★' if (fb or fp or fin) else ' '
        if fb or fp or fin: bad+=1
        print(f"{mark} {q} [{label}] 범위 {r['R']}km · 묶음 {len(B)}({', '.join(x['t'] for x in B[:6])}) · 글 {len(P)}"+(f" · 빈 화면: {r['empty']}" if r['empty'] else ''))
        for x in fb: print(f"      ★ 범위 밖 묶음 [{x['t']}] {x['name']} {x['d']}km · {x['addr']}")
        for x in fin: print(f"      ★ 묶음 안에 먼 글 {x['far']}개 [{x['t']}] {x['name']} ({x['d']}km)")
        if fp: print(f"      ★ 범위 밖 글 {len(fp)}개: "+', '.join(f"{x['place'] or '-'} {x['d']}km" for x in fp[:4]))
        a.back(); a.wait(500)
    a.tap('#srchClear',quiet=True); a.wait(300)
print('문제 있는 화면 수', bad, '| errs', a.errs[:4]); a.close()
