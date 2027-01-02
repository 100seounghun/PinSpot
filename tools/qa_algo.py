#!/usr/bin/env python3
"""점검 방법 ⑭ — '무엇이 어떤 순서로 나오나'를 규칙대로 자로 잰다(12-30 밤 점검, 사용자: '알고리즘이 페이지마다 어떻게 작동하는지 확인').
홈·검색 첫 화면·지역 둘러보기를 끝까지 내려, 화면에 나온 차례를 CLAUDE.md의 규칙과 견준다:
  홈    — 맨 앞 내 주변 글은 2~5개(무작위) / 그 뒤엔 전국(내 가까이 글은 팔로우한 사람 것만, 나머지는 맨 뒤) / 내 가까이 HOT 묶음 없음 / 묶음 사이 글 수 / 같은 글 두 번 없음 / 24시간 지난 모먼트 없음 / 끝 표시
  검색  — 그 범위 안의 글만 / 맨 앞 글 4개까지 먼저 / 묶음 수(축제 5·명소 8·뜨는 곳 3) / 같은 글 두 번 없음
쓰는 법: python3 tools/qa_algo.py [홈] [검색] [지역] [옛자료]   (없으면 전부, 홈은 새로고침 3번)
        다른 점검 도구가 연 화면에도 쓸 수 있다: from qa_algo import snap, check_home, check_area"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
HF='#feedWrap > [data-lat]'; SF='#srchRegionFeed > [data-lat]'
SNAP="""(sel)=>{ const L=(typeof FEED_LOC!=='undefined'&&FEED_LOC)||LOC, now=Date.now(), by=new Map(S.posts().map(p=>[String(p.id),p]));
 const one=(id)=>{ const p=by.get(String(id)); if(!p) return {k:'글',id,gone:1}; return {k:'글',id:p.id,uid:p.uid,kind:p.kind,age:+((now-p.ts)/36e5).toFixed(1),dist:Math.round(dist(L.lat,L.lng,p.lat,p.lng)),lat:p.lat,lng:p.lng,ph:_postImgs(p).length,fol:_uprofFollowed.has(p.uid),mine:!!(ME&&p.uid===ME.id),sv:!!p._sv}; };
 const items=[...document.querySelectorAll(sel)].map(e=>{ const d=e.dataset; if(d.pid) return one(d.pid);
   const k=d.hot?'HOT':(d.popular||'').startsWith('fest:')?'축제':'명소';
   return {k,id:d.hot||d.popular,tag:((e.querySelector('.hp-tag')||{}).textContent||'').trim(),lat:+d.lat,lng:+d.lng,dist:Math.round(dist(L.lat,L.lng,+d.lat,+d.lng)),posts:[...e.querySelectorAll('.pc-head')].map(h=>h.closest('[id^="pc-"]')).filter(Boolean).map(c=>one(c.id.slice(3)))}; });
 const root=document.querySelector(sel.split('>')[0].trim()), end=root?[...root.querySelectorAll('.feed-more p, .feed-end p')].map(x=>x.textContent).join(''):'';
 const live=S.visiblePosts().filter(p=>_validLatLng(p.lat,p.lng)&&!(p.kind==='moment'&&now-p.ts>DAY));
 return {items,end,R:RADIUS,nearM:_feedNearM(),live:live.length,liveNear:live.filter(p=>dist(L.lat,L.lng,p.lat,p.lng)<=RADIUS).length,loc:[L.lat,L.lng]}; }"""
def to_end(a, scr, steps=260):
    y0=-1; still=0
    for _ in range(steps):
        y=a.js("s=>{const e=document.querySelector(s); e.scrollBy(0,1400); return e.scrollTop}",scr); a.wait(170)
        still=still+1 if y==y0 else 0; y0=y
        if still>5: break
    a.wait(500)
def snap(a, sel): return a.js(SNAP, sel)
def _gaps(items):
    g=[]; n=0
    for it in items:
        if it['k']=='글': n+=1
        else: g.append(n); n=0
    return g, n
def _dups(items):
    seen={}; out=[]
    for i,it in enumerate(items):
        for p in ([it] if it['k']=='글' else it['posts'][:8]):
            if p['id'] in seen: out.append((p['id'], seen[p['id']], i))
            else: seen[p['id']]=i
    return out, seen
def check_home(s, name='홈'):
    it=s['items']; bad=[]; info=[]
    posts=[x for x in it if x['k']=='글']
    lead=0
    for x in posts:   # 첫 묶음이 글 2개 뒤에 올 수 있어 묶음은 건너뛰고 센다
        if x.get('dist',9e9)<=s['R'] and not x.get('gone') and lead<6: lead+=1
        else: break
    if lead>5: bad.append(f'맨 앞 내 주변 글이 {lead}개 넘게(5개까지여야 함)')
    if lead<min(2,s.get('liveNear',0)) and not any(x.get('mine') for x in posts[:1]): info.append(f"맨 앞 내 주변 글 {lead}개 — 반경 안 글은 {s.get('liveNear')}개(묶음에 실린 글은 빠짐)")
    while lead<5 and lead<len(posts) and not posts[lead].get('gone') and posts[lead].get('dist',9e9)<=s['nearM'] and not posts[lead]['fol']: lead+=1   # 반경 안 글이 모자라면 10km 안 글로 채운다(1-2 사용자)
    rest=posts[lead:]; firstNear=None; late=0
    for i,x in enumerate(rest):
        if x.get('gone'): bad.append(('없는 글 카드',x['id'])); continue
        near=x['dist']<=s['nearM']
        if near and not x['fol'] and not x['mine'] and firstNear is None:
            firstNear=i
            if i<12 and any(y['dist']>s['nearM'] for y in rest[i+1:]): bad.append(f"전국 글이 남았는데 내 가까이 글({x['id']})이 {lead+i+1}번째에 나옴")
        elif firstNear is not None and not near: late+=1   # 묶음에서 남아 돌려준 먼 글이 맨 뒤에 붙는 것은 정상
    if late: info.append(f'맨 뒤에 붙은 먼 글 {late}개(묶음에 못 실려 낱개로 돌아온 글)')
    for x in it:
        if x['k']=='HOT':
            if x['dist']<=s['nearM']: bad.append(f"홈에 내 가까이 HOT 묶음({x['id']}, {x['dist']}m)")
            if x['tag']!='전국 HOT': bad.append(f"홈 HOT 꼬리표가 '{x['tag']}'")
        for p in ([x] if x['k']=='글' else x['posts']):
            if p.get('kind')=='moment' and p.get('age',0)>24: bad.append(f"24시간 지난 모먼트 {p['id']}")
    d,seen=_dups(it)
    for x in d: bad.append(f'같은 글이 두 번: {x[0]} ({x[1]}번째·{x[2]}번째)')
    g,tail=_gaps(it)
    if g and not (2<=g[0]+0<=4) and len(posts)>=4: info.append(f'첫 묶음 앞 글 {g[0]}개(2~4개가 규칙)')
    kinds=[x['k'] for x in it if x['k']!='글']
    adj=[(i,kinds[i]) for i in range(1,len(kinds)) if kinds[i]==kinds[i-1]]
    if '여기까지 다 봤어요' not in s['end']: bad.append('끝 표시(여기까지 다 봤어요)가 없음')
    info.append(f"글 {len(posts)}개(맨 앞 내 주변 {lead}) · 묶음 {len(kinds)}개 {dict((k,kinds.count(k)) for k in set(kinds))} · 묶음 사이 글 수 {g[:14]}{'…' if len(g)>14 else ''} 끝 {tail} · 같은 종류 연달아 {len(adj)}번 · 본 글 {len(seen)}/{s['live']}")
    return bad, info
def check_area(s, name, center=None, radius=None, lead_n=4):
    import math
    it=s['items']; bad=[]; info=[]; posts=[x for x in it if x['k']=='글']
    def dd(x):
        if not center: return x.get('dist',0)
        la1,lo1,la2,lo2=map(math.radians,(center[0],center[1],x['lat'],x['lng'])); h=math.sin((la2-la1)/2)**2+math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2; return 2*6371000*math.asin(math.sqrt(h))
    if radius:
        for x in posts:
            if not x.get('gone') and dd(x)>radius*1.02: bad.append(f"범위 밖 글 {x['id']} ({round(dd(x))}m > {radius}m)")
    lead=0
    for x in it:
        if x['k']=='글': lead+=1
        else: break
    kinds=[x['k'] for x in it if x['k']!='글']; cnt=dict((k,kinds.count(k)) for k in set(kinds))
    if posts and lead==0: bad.append('글이 있는데 맨 앞이 묶음')
    for k,mx in (('축제',5),('명소',8),('HOT',3)):
        if cnt.get(k,0)>mx: bad.append(f'{k} 묶음 {cnt[k]}개({mx}개까지)')
    for x in it:
        for p in ([x] if x['k']=='글' else x['posts']):
            if p.get('kind')=='moment' and p.get('age',0)>24: bad.append(f"24시간 지난 모먼트 {p['id']}")
    d,seen=_dups(it)
    for x in d: bad.append(f'같은 글이 두 번: {x[0]}')
    g,tail=_gaps(it)
    info.append(f"글 {len(posts)}개(맨 앞 {lead}) · 묶음 {cnt} · 묶음 사이 글 수 {g[:14]} 끝 {tail} · 끝 표시 {'있음' if s['end'] else '없음'}")
    return bad, info
def report(name, bad, info):
    print('■', name, '·', '맞음' if not bad else '★ '+str(len(bad))+'가지'); [print('   ', x) for x in info]; [print('   ★', x) for x in bad[:12]]
def main(only):
    from qa_h import App
    LOC=tuple(float(x) for x in os.environ.get('LOC','37.5035,126.7660').split(','))
    a=App(mode='real',tour='cache',loc=LOC); a.open(); a.wait(1500); on=lambda n: not only or n in only
    if on('홈'):
        for r in range(3):
            if r: a.tap('#tb-home',wait=2200)   # 홈 탭을 다시 누름 = 새로고침(순서를 다시 섞는다)
            to_end(a,'#s-home'); report(f'홈 {r+1}번째', *check_home(snap(a,HF)))
            a.js("()=>document.getElementById('s-home').scrollTo(0,0)"); a.wait(400)
    if on('검색'):
        a.js("()=>tabTap('search')"); a.wait(3200)
        R=a.js("()=>(_srchRegion&&_srchRegion.radius)||10000"); to_end(a,'#s-search'); report('검색 첫 화면(내 주변)', *check_area(snap(a,SF),'내 주변',LOC,R))
    if on('지역'):
        for n,la,ln in (('홍대',37.5563,126.9236),('부산',35.1796,129.0756),('춘천',37.8813,127.7298)):
            a.js("()=>tabTap('search')"); a.wait(900); a.js("([n,la,ln])=>_renderSearchRegion({name:n,lat:la,lng:ln,radius:10000})",[n,la,ln]); a.wait(2600)
            R=a.js("()=>(_srchRegion&&_srchRegion.radius)||10000"); to_end(a,'#s-search'); report(n+' 둘러보기', *check_area(snap(a,SF),n,(la,ln),R))
    if on('옛자료'):
        # 묶음을 계산해 둔 뒤(_hotMemo) 글 자료가 바뀌어도 같은 글이 두 번 나오지 않나(12-30: 세는 쪽은 옛 글·그리는 쪽은 지금 글로 서로 다른 8개를 골랐다).
        #  HOT 앞쪽 사진 글 3개의 사진을 빼서 '지금 글로는 뒤로 밀려야 하는' 상태를 일부러 만든다
        a.js("()=>tabTap('search')"); a.wait(3200)
        a.js("()=>{ const g=_computeTrending()[0]; if(!g) return; const ids=g.posts.filter(p=>_postImgs(p).length).slice(0,3).map(p=>p.id), ps=S.posts(); ps.forEach(p=>{ if(ids.includes(p.id)){ p.imgs=[]; p.tcard=false; } }); S.setPosts(ps); _renderSearchRegionBody(_srchRegion,true); }")
        a.wait(1500); to_end(a,'#s-search'); d,_=_dups(snap(a,SF)['items']); print('■ 묶음을 계산한 뒤 글이 바뀜(검색 첫 화면) ·', '맞음' if not d else '★ 같은 글이 두 번 '+str(d))
        a.tap('#tb-home',wait=1500); a.tap('#tb-home',wait=2200); to_end(a,'#s-home'); d,_=_dups(snap(a,HF)['items']); print('■ 묶음을 계산한 뒤 글이 바뀜(홈) ·', '맞음' if not d else '★ 같은 글이 두 번 '+str(d))
    print('오류:',a.errs); a.b.close(); a.pw.stop()
if __name__=='__main__': main(sys.argv[1:])
