#!/usr/bin/env python3
"""점검 방법 ⑪ — '화면이 말하는 것끼리 서로 맞나'(12-29 사용자: '이런 고장은 네가 못 잡는 거야?').
누르면 반응이 있나(qa_crawl)만 봐서는 못 잡는 것: 지금 보는 글·묶음의 핀이 지도에 정말 있나 / 종류가 맞나(축제 = 깃발) / 그 핀을 누르면 열리나 /
같은 글이 한 피드에 두 번 나오나 / ⋯이 빠진 카드 / 못 뜬 사진 / 묶음에 적힌 글 수 = [게시물 더보기]로 들어간 화면의 글 수.
쓰는 법: python3 tools/qa_rules.py [화면…]   (없으면 전부. 실제 카카오 지도 + 이 폴더의 앱 파일)"""
import sys, os, collections; sys.path.insert(0, os.path.dirname(__file__))
from qa_h import App
LOC=tuple(float(x) for x in os.environ.get('LOC','37.5035,126.7660').split(','))
STATE="""([feed,map,skip])=>{ const m=document.querySelector(map); if(!m) return null; const w=m.getBoundingClientRect(); if(!w.width) return null;
 const e=[...document.querySelectorAll(feed)].find(e=>e.getBoundingClientRect().bottom>w.bottom+30); if(!e) return null; const d=e.dataset, k=d.pid?'글':d.hot?'HOT':(d.popular||'').startsWith('fest:')?'축제':'명소';
 const c=w.left+w.width/2,h=w.top+w.height/2, all=[...document.querySelectorAll('.pinmk')].map(x=>[x,x.getBoundingClientRect()]).filter(([x,r])=>r.width&&r.right>w.left&&r.left<w.right&&r.bottom>w.top&&r.top<w.bottom), near=all.filter(([x,r])=>Math.abs(r.left+r.width/2-c)<80&&Math.abs(r.top+r.height/2-h)<85);
 return {k,id:d.pid||d.popular||d.hot,n:near.length,all:all.length,html:near.map(([x])=>x.outerHTML).join('').length}; }"""
def walk(a,name,scr,feed,mp,steps=130):
    bad=[]; seen=[]; still=0; y0=-1
    for _ in range(steps):
        r=a.js(STATE,[feed,mp,0])
        if r and (not seen or seen[-1]['id']!=r['id']):
            for _t in range(5):
                a.wait(300); r=a.js(STATE,[feed,mp,0]) or r
                if (r['all'] if r['k']=='HOT' else r['n']): break
            if not (r['all'] if r['k']=='HOT' else r['n']): bad.append(('지도에 핀이 없음',r['k'],r['id']))
            seen.append(r)
        y=a.js("s=>{const e=document.querySelector(s); e.scrollBy(0,240); return e.scrollTop}",scr); a.wait(260)
        still=still+1 if y==y0 else 0; y0=y
        if still>4: break
    q=a.js("""([scr,feed])=>{ const s=document.querySelector(scr), top=[...s.querySelectorAll('.pc-head')].map(h=>h.closest('[id^="pc-"]')).filter(Boolean), ids=top.map(c=>c.id), dup=[...new Set(ids.filter((x,i)=>ids.indexOf(x)!==i))];
      return {cards:ids.length,dup,nodots:top.filter(c=>!c.querySelector('.pc-own')).map(c=>c.id),img:[...s.querySelectorAll('img')].filter(i=>i.complete&&!i.naturalWidth&&i.offsetParent&&!i.src.includes('picsum')).map(i=>i.src.slice(0,90))}; }""",[scr,feed])
    for d in q['dup']: bad.append(('같은 글이 두 번',d))
    for d in q['nodots']: bad.append(('⋯ 없는 카드',d))
    for d in q['img'][:5]: bad.append(('못 뜬 사진',d))
    print(f"■ {name}: 본 것 {dict(collections.Counter(s['k'] for s in seen))} · 카드 {q['cards']}"+('' if bad else ' · 맞음')); [print('   ★',*b) for b in bad]; return bad
def bundles(a,name,scr,feed):
    """묶음마다 [게시물 더보기]로 들어가 수·핀을 견주고 돌아온다"""
    # HOT은 묶음엔 최근 7일 활동, 들어가면 그 범위 글 전부라 수가 다른 것이 맞다
    ks=a.js("([s,f])=>[...document.querySelectorAll(f)].filter(e=>e.dataset.popular||e.dataset.hot).map(e=>e.dataset.popular||e.dataset.hot).slice(0,14)",[scr,feed]); bad=[]
    for k in ks:
        n=a.js("k=>{const g=_hotPlaceCache[k]; if(!g) return null; const fest=k.startsWith('fest:'), hot=!!document.querySelector('[data-hot=\"'+CSS.escape(k)+'\"]'); window._qk=hot?'hot':fest?'fest':'popular'; return {n:window._qk==='popular'?_popAllPosts(g).length:(g.posts||[]).length,t:window._qk,name:g.name}}",k)
        if not n: continue
        a.js("k=>homeEnterSubMode(window._qk,k)",k); a.wait(1300)
        r=a.js("""([s])=>{const e=document.querySelector(s), t=(e.innerText.match(/게시물 (\\d+)개/)||[])[1], c=new Set([...e.querySelectorAll('.pc-head')].map(h=>(h.closest('[id^="pc-"]')||{}).id)).size, m=[...document.querySelectorAll('.pinmk')].filter(x=>x.getBoundingClientRect().width&&x.closest('[id$=Map],[id*=Map]')).length; return [t==null?null:+t,c,m]}""",[scr])
        if n['t']!='hot' and r[0] is not None and r[0]!=n['n']: bad.append(('묶음의 수와 들어간 화면의 수가 다름',n['t'],n['name'],n['n'],r))
        if r[0] is not None and r[1]!=r[0]: bad.append(('적힌 수와 보이는 카드 수가 다름',n['t'],n['name'],r))
        if not r[2]: bad.append(('더보기 화면 지도에 핀이 없음',n['t'],n['name']))
        a.js("()=>history.back()"); a.wait(900)
    print(f"■ {name} 묶음 더보기 {len(ks)}곳"+('' if bad else ' · 맞음')); [print('   ★',*b) for b in bad]; return bad
def pins(a,name,mp):
    """지도 한가운데 핀을 손가락으로 누르면 무언가 열리나"""
    S="()=>JSON.stringify([document.querySelector('.scr.active').id,[...document.querySelectorAll('.overlay.on')].map(o=>o.id),!!(typeof _homeSub!=='undefined'&&_homeSub),!!_srchSubG,_placeOpen])"
    r=a.js("m=>{const w=document.querySelector(m).getBoundingClientRect(),c=w.left+w.width/2,h=w.top+w.height/2; const e=[...document.querySelectorAll('.pinmk')].map(x=>x.getBoundingClientRect()).filter(r=>r.width).sort((p,q)=>Math.hypot(p.left+p.width/2-c,p.top+p.height/2-h)-Math.hypot(q.left+q.width/2-c,q.top+q.height/2-h))[0]; return e?[e.left+e.width/2,e.top+e.height*.4]:null}",mp)
    if not r: print('■',name,'★ 누를 핀이 없음'); return
    b=a.js(S); a.p.touchscreen.tap(*r); a.wait(1000); c=a.js(S); print(f"■ {name} 핀 누르기"+(' · 맞음' if b!=c else ' ★ 눌러도 그대로'))
    if b!=c: a.js("()=>history.back()"); a.wait(800)
HF='#feedWrap > [data-lat]'; SF='#srchRegionFeed > [data-lat]'
def main(only):
    a=App(mode='real',tour='cache',loc=LOC); a.open(); a.wait(1200); on=lambda n: not only or n in only
    if on('홈'):
        walk(a,'홈','#s-home',HF,'#homeMapWrap'); pins(a,'홈','#homeMapWrap'); bundles(a,'홈','#s-home',HF)
    if on('검색'):
        a.js("()=>tabTap('search')"); a.wait(3000); walk(a,'검색 첫 화면','#s-search',SF,'#srchMapWrap')
        for _ in range(8):   # 묶음을 보는 자리에서 핀 누르기(글 핀과 다른 길)
            if (a.js(STATE,[SF,'#srchMapWrap',0]) or {}).get('k') in('명소','축제'): break
            a.js("()=>document.querySelector('#s-search').scrollBy(0,-500)"); a.wait(900)
        a.wait(900); pins(a,'검색','#srchMapWrap'); bundles(a,'검색 첫 화면','#s-search',SF)
    if on('지역'):
        for n,la,ln in (('홍대',37.5563,126.9236),('부산',35.1796,129.0756),('대구',35.8714,128.6014),('춘천',37.8813,127.7298)):
            a.js("()=>tabTap('search')"); a.wait(900); a.js("([n,la,ln])=>_srchOpenRegionFeed?_srchOpenRegionFeed(n,la,ln):0",[n,la,ln]) if a.js("()=>typeof _srchOpenRegionFeed==='function'&&_srchOpenRegionFeed.length>=3") else a.js("([n,la,ln])=>openRegionFeed({name:n,lat:la,lng:ln,radius:10000})",[n,la,ln]) if a.js("()=>typeof openRegionFeed==='function'") else a.js("([n,la,ln])=>_renderSearchRegion({name:n,lat:la,lng:ln,radius:10000})",[n,la,ln])
            a.wait(2500); walk(a,n+' 둘러보기','#s-search',SF,'#srchMapWrap',90)
    if on('프로필'):
        for u in a.js("()=>[...new Set(S.posts().filter(p=>p.uid!==ME.id).map(p=>p.uid))].slice(0,3)"):
            a.js("u=>openUserProf(u,{})",u); a.wait(1800); q=a.js("()=>{const e=document.getElementById('userProf'),n=+(e.innerText.match(/(\\d+)\\s*게시물/)||[])[1],c=e.querySelectorAll('.pc-head').length,m=[...e.querySelectorAll('.pinmk')].length;return [n,c,m]}")
            print('■ 다른 사람 프로필',u,q,'맞음' if q[0]==q[1] and q[2] else '★ 적힌 수·카드 수·지도 핀이 안 맞음'); a.js("()=>history.back()"); a.wait(700)
    print('오류:',a.errs); a.b.close(); a.pw.stop()
if __name__=='__main__': main(sys.argv[1:])
