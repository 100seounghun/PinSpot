#!/usr/bin/env python3
"""점검 방법 ⑮ — 맞아야 하는 것끼리 맞나(12-31 사용자: '버튼이 눌리나를 넘어서, 지도와 게시물·버튼과 기능의 정합성을 정의하고 고쳐라').
 가. 고른 것 = 열린 것: 검색 줄(축제·명소·장소·지역·사람)을 누르거나 엔터를 치면 그 이름의 화면이 열리나 / 같은 것이 두 줄로 나오지 않나
 나. 화면 = 지도: 열린 화면의 주인공 핀이 지도에, 보이는 자리(검색창에 안 가리게)에, 그 좌표에 있나
 다. 지도 핀 = 열리는 화면: 핀을 누르면 그 핀 이름의 화면이 열리나
 라. 저장한 것 = 열리는 화면: 저장 줄(장소·하는 축제·끝난 축제·지역)을 누르면 그것이 열리나
 마. 글의 위치 글자 = 장소 화면: 누르면 그 이름의 장소가 열리고 그 글이 거기 있나
 바. 축제 날짜 말 = 자료: `D-8`·`진행 중` 말이 날짜와 맞나
쓰는 법: python3 tools/qa_match.py [가 나 …]   시험용: 먼저 python3 tools/build_test.py, 앞에 QA_TEST=login (끝나면 git checkout -- test)"""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from qa_user import App
BAD=[]
def bad(*x): BAD.append(x); print('   ★', *x, flush=True)
NZ="x=>String(x||'').replace(/\\s+/g,'').toLowerCase()"
# 지금 열린 화면이 무엇인지(종류·이름·좌표) + 그 화면 지도에 보이는 핀
DEST="""()=>{ const nz=%s; const up=document.body.classList.contains('uprof-open'), ov=[...document.querySelectorAll('.overlay.on')].map(o=>o.id);
 const sub=(typeof _homeSub!=='undefined'&&_homeSub)||null, ssub=(typeof _srchSubCur!=='undefined'&&_srchSubCur)||null, rg=_srchRegion;
 let kind='?', name='', lat=null, lng=null, mapSel='#homeMapWrap', key='';
 if(up){ kind='user'; name=(_PV.other.user||{}).uname||''; mapSel=null; }
 else if(_placeOpen&&_placeCur){ kind='place'; name=_placeCur.name; lat=_placeCur.lat; lng=_placeCur.lng; mapSel='#placeMapWrap'; }
 else if(CURTAB==='search'){ mapSel='#srchMapWrap';
   if(_srchSubG){ kind=String(_srchSubG.key||'').startsWith('fest:')?'fest':'popular'; name=_srchSubG.name; lat=_srchSubG.lat; lng=_srchSubG.lng; key=_srchSubG.key; }
   else if(ssub){ kind=ssub.type||'hot'; const g=_hotPlaceCache[ssub.key]||{}; name=g.name||ssub.name||''; lat=g.lat; lng=g.lng; key=ssub.key||''; }
   else if(rg&&rg.one){ kind='fest'; name=rg.name; lat=rg.lat; lng=rg.lng; const s=document.querySelector('#srchRegionFeed > [data-popular]'); key=s?s.dataset.popular:''; }
   else if(rg&&!rg.me){ kind='region'; name=rg.name; lat=rg.lat; lng=rg.lng; }
   else kind='near'; }
 else if(CURTAB==='home'&&sub){ const g=sub.g||{}; sub.key=g.key; kind=sub.type; name=g.name||''; lat=g.lat; lng=g.lng; key=sub.key; }
 else kind=CURTAB;
 let pins=[], bar=0, w=null;
 if(mapSel){ const m=document.querySelector(mapSel); if(m){ w=m.getBoundingClientRect(); const b=document.getElementById('srchBar'); if(b&&mapSel==='#srchMapWrap'){ const r=b.getBoundingClientRect(); if(r.width) bar=r.bottom; }
   pins=[...document.querySelectorAll('.pinmk')].map(x=>{ const r=x.getBoundingClientRect(); return {t:x.getAttribute('title')||'', cls:x.className, cx:r.left+r.width/2, cy:r.top+r.height/2, w:r.width, fest:/psF|evt/.test(x.innerHTML), h:/psS/.test(x.innerHTML)?'psS':''}; }).filter(p=>p.w&&p.cx>w.left&&p.cx<w.right&&p.cy>w.top&&p.cy<w.bottom); } }
 const head=(document.querySelector(_placeOpen?'#spHead':'#rgHead')||{}).innerText||'';
 return {kind,name,lat,lng,key,ov,pins,bar,map:w&&{t:w.top,b:w.bottom,l:w.left,r:w.right},head:head.slice(0,80),toast:(window._tl||[]).slice(-2)}; }""" % NZ
def nz(x): return ''.join(str(x or '').split()).lower()
def home(a):
    a.js("()=>{ try{ tabTap('home'); }catch(e){} }"); a.wait(900)
def query(a,q,wait=2600):
    a.js("q=>{ const i=document.getElementById('srchInp'); i.value=q; onSearchInput(q); }",q); a.wait(wait)
    return a.js("()=>_srchAcItems.map(i=>({type:i.type,label:i.label||i.name||'',lat:i.lat,lng:i.lng,one:i.one||null,region:i.region||null,uid:i.uid||null}))")
def main_pin(d, need_fest=False):
    """주인공 핀이 지도 안, 검색창 아래 보이는 곳에 있나"""
    if not d['map'] or d['lat'] is None: return None
    vis=[p for p in d['pins'] if p['cy']>d['bar']+4]
    if not d['pins']: return '지도에 핀이 하나도 없음'
    if not vis: return '핀이 검색창에 가려 있음'
    if need_fest and not any(p['fest'] for p in d['pins']): return '축제인데 폭죽 핀이 없음'   # 글이 있는 축제는 지도가 보는 글을 따라가서 폭죽 핀이 검색창 뒤에 있을 수 있다(보는 글 핀이 보이면 된다)
    return None
def chk_dest(a,q,row,d,how):
    k=row['type']
    if k in('clearRecent','space'): return
    want={'place':'place','region':'region','fests':'fest','user':'user'}.get(k)
    lab=row['region'] if k in('region','fests') else row['label']
    if want=='region' and row.get('label','').endswith(('카페','맛집')): lab=row['region']
    if d['kind']!=want: bad(how,q,f"'{row['label']}'({k}) → 열린 것은 {d['kind']} '{d['name']}'", d['toast']); return
    if want!='user' and nz(d['name'])!=nz(lab) and nz(lab) not in nz(d['name']): bad(how,q,f"'{lab}' → 다른 이름 '{d['name']}'")
    if want=='fest' and row['one'] and d['key']!='fest:'+row['one']: bad(how,q,f"축제 '{lab}' → 다른 축제 묶음 {d['key']}")
    if want=='place' and how.startswith('명소') and not any('psS' in p.get('h','') for p in d['pins']):
        near=a.js("([q,la,ln])=>{ const e=TOUR100.find(x=>x.n===q); return !!e && dist(la,ln,e.lat,e.lng)<=Math.max(e.r||0,600); }",[q,d['lat'],d['lng']])   # 이름만 같은 다른 곳(서산 부석사)은 명소가 아니다
        if near: bad(how,q,f"명소 '{lab}'인데 해돋이 핀이 아님")
    if want in('place','fest'):
        e=main_pin(d, want=='fest')
        if e: bad(how,q,f"'{lab}' 화면: {e}")
def part_ga(a):
    print('■ 가·나. 검색 줄 → 화면 → 지도', flush=True)
    a.js("()=>tabTap('search')"); a.wait(3000)
    fests=a.js("()=>_festSearchPool().filter(e=>e.dday!=null).map(e=>e.title)")   # 30일 넘게 남은 축제도(검색에서만 나온다)
    spots=a.js("()=>{ const t=(typeof TOUR100!=='undefined')?TOUR100:[]; const o=[]; for(let i=0;i<t.length&&o.length<10;i+=Math.floor(t.length/10)||1) o.push(t[i].n||t[i].name||t[i][1]); return o.filter(Boolean); }")
    apps=a.js("()=>[...new Set(S.visiblePosts().map(p=>p.place).filter(n=>n&&!_isAddrName(n)))].slice(0,8)")
    ppl=a.js("()=>Object.values(DEMO_PEOPLE).slice(0,3).map(p=>p.name||p.uname||p.n)")
    qs=[('축제',x) for x in fests]+[('명소',x) for x in spots]+[('앱 장소',x) for x in apps]+[('지역',x) for x in ['강남','부평','전주','해운대']]+[('장소',x) for x in ['부평역','코엑스','스타벅스 부평','원적산공원']]+[('사람',x) for x in ppl]
    ks=os.environ.get('QA_KINDS'); qs=[x for x in qs if not ks or x[0] in ks.split(',')]
    print(f'   검색어 {len(qs)}개', flush=True); n=0
    for kind,q in qs:
        rows=query(a,q)
        if not rows:
            rows=query(a,q,3500)
        if not rows: bad('검색',q,f'({kind}) 줄이 하나도 없음'); continue
        # 같은 것이 두 줄
        seen={}
        for r in rows:
            if r['type'] not in('place','fests'): continue
            key=nz(r['label'])
            for o in seen.get(key,[]):
                if r['lat'] is not None and o['lat'] is not None and abs(r['lat']-o['lat'])<0.002 and abs(r['lng']-o['lng'])<0.002: bad('검색',q,f"같은 곳이 두 줄: '{r['label']}' ({o['type']}·{r['type']})")
            seen.setdefault(key,[]).append(r)
        # 종류에 맞는 줄이 있나
        if kind=='축제' and not any(r['type']=='fests' and nz(r['label'])==nz(q) for r in rows): bad('검색',q,'축제 이름을 쳤는데 축제 줄이 없음')
        if kind=='사람' and not any(r['type']=='user' for r in rows): bad('검색',q,'사람 이름을 쳤는데 사람 줄이 없음')
        if kind in('명소','장소','앱 장소') and q not in('부평역',) and any(r['type']=='region' and not r['label'].endswith(('카페','맛집')) for r in rows[:2]): bad('검색',q,f"장소 이름인데 지역 줄이 뜸: '{rows[0]['label']}'")
        if kind=='지역' and rows[0]['type']!='region': bad('검색',q,f"지역 이름인데 첫 줄이 {rows[0]['type']} '{rows[0]['label']}'")
        # 맨 위 두 줄을 눌러 본다
        for i in range(min(2,len(rows))):
            rows2=query(a,q,1800) if i else rows
            if i>=len(rows2): break
            a.js("i=>pickSrchAc(i)",i); a.wait(2600 if rows2[i]['type']!='user' else 1500)
            d=a.js(DEST); chk_dest(a,q,rows2[i],d,('명소 ' if kind=='명소' and i==0 and rows2[i]['type']=='place' else '')+'줄 누르기'); n+=1
            a.js("()=>history.back()"); a.wait(900)
            v=a.js("()=>({v:document.getElementById('srchInp').value,n:document.querySelectorAll('#srchAc .sac-item').length,k:CURTAB,p:_placeOpen})")
            if v['k']!='search' or v['p']: bad('뒤로',q,'검색으로 안 돌아옴',v)
            elif rows2[i]['type'] in('place','user','region','fests') and nz(v['v'])!=nz(q): bad('뒤로',q,f"치던 말이 아님: '{v['v']}'")
            elif not v['n']: bad('뒤로',q,'목록이 비어 있음')
        # 엔터 = 결과 화면(12-31 20:35 사용자 — 하나를 대신 골라 열지 않는다): 맞는 칸에 그 이름이 있나, 뒤로 = 치던 목록인가
        query(a,q,1800); a.js("()=>searchSubmit()"); a.wait(2800)
        r=a.js("()=>_srRes&&{q:_srRes.q,tab:_srRes.tab,pl:(_srRes.places||[]).map(x=>[x.type,x.label||x.name]),us:(_srRes.people||[]).map(x=>x.name),bad:_srRes.posts.filter(p=>!(_nz(p.txt)+_nz(p.place)).includes(_nz(_srRes.q))).length}")
        if not r: bad('엔터',q,'결과 화면이 안 뜸')
        else:
            if kind=='사람' and nz(q) not in [nz(x) for x in r['us']]: bad('엔터',q,'계정 칸에 그 사람이 없음')
            if kind=='축제' and not any(t=='fests' and nz(l)==nz(q) for t,l in r['pl']): bad('엔터',q,'장소 칸에 그 축제가 없음')
            if kind=='지역' and (not r['pl'] or r['pl'][0][0]!='region'): bad('엔터',q,'장소 칸 맨 위가 둘러보기가 아님')
            if kind in('명소','앱 장소','장소') and not r['pl']: bad('엔터',q,'장소 칸이 비어 있음')
            if r['bad']: bad('엔터',q,f"게시물 칸에 상관없는 글 {r['bad']}개")
            a.js("()=>history.back()"); a.wait(1200)
            if not a.js("()=>document.querySelectorAll('#srchAc .sac-item').length&&!_srRes"): bad('엔터',q,'뒤로 갔는데 치던 목록이 없음')
        a.js("()=>{ try{ clearSearch(); }catch(e){} }"); a.wait(500)
    print(f'   눌러 본 줄 {n}개', flush=True)
def part_da(a):
    print('■ 다. 지도 핀 → 열리는 화면', flush=True)
    for tab,mp in(('search','#srchMapWrap'),):
        a.js("t=>tabTap(t)",tab); a.wait(3200)
        ps=a.js("()=>[...document.querySelectorAll('#srchMapWrap .pinmk, .pinmk')].filter(x=>x.getBoundingClientRect().width&&x.getAttribute('onclick')&&x.getAttribute('title')).map(x=>({t:x.getAttribute('title'),oc:x.getAttribute('onclick')}))")
        print(f'   {tab} 지도에 누를 핀 {len(ps)}개', flush=True)
        for p in ps[:14]:
            a.js("oc=>{ (new Function(oc))(); }",p['oc']); a.wait(1500); d=a.js(DEST)
            t=p['t'].replace(' 체크인','')
            if d['kind'] in('near','search','home'): bad('핀',t,'눌러도 아무 화면도 안 열림', p['oc'][:50])
            elif d['kind']!='hot' and nz(t) and nz(t) not in nz(d['name']) and nz(d['name']) not in nz(t): bad('핀',t,f"→ 다른 이름 '{d['name']}'({d['kind']})")
            else:
                e=main_pin(d, d['kind']=='fest')
                if e and d['kind']!='hot': bad('핀',t,e)
            a.js("()=>history.back()"); a.wait(900)
def part_ra(a):
    print('■ 라. 저장한 것 → 열리는 화면', flush=True)
    info=a.js("""()=>{ const src=(_evtSrc&&_evtSrc.length)?_evtSrc:_EVENTS_DEMO, ev=src.find(e=>e.dday!=null&&e.dday<=30), pl=S.visiblePosts().find(p=>p.place&&p.placeId&&!_isAddrName(p.place))||S.visiblePosts().find(p=>p.place&&!_isAddrName(p.place));
      const mk=(o)=>togglePlaceSave(o);
      mk({placeId:pl.placeId||null,lat:pl.lat,lng:pl.lng,name:pl.place,cat:null});
      mk({placeId:null,lat:ev.lat,lng:ev.lng,name:ev.title,cat:'축제'});
      mk({placeId:null,lat:35.1796,lng:129.0756,name:'지난겨울 빛축제',cat:'축제'});
      mk({placeId:null,lat:37.4979,lng:127.0276,name:'강남',cat:'지역'});
      try{ document.querySelectorAll('.overlay.on').forEach(o=>closeM(o.id)); }catch(e){}
      return {pl:pl.place, ev:ev.title, real:!!(_evtSrc&&_evtSrc.length), ids:savedPlaces().map(s=>[s.id,s.name,s.cat])}; }""")
    a.wait(800); a.js("()=>{ document.querySelectorAll('.overlay.on').forEach(o=>{ try{ closeM(o.id); }catch(e){} }); }"); a.wait(500)
    want={info['pl']:('place',info['pl']), info['ev']:('fest',info['ev']), '지난겨울 빛축제':('place','지난겨울 빛축제'), '강남':('region','강남')}
    for sid,nm,cat in info['ids']:
        if nm not in want: continue
        a.js("()=>tabTap('profile')"); a.wait(1200); a.js("()=>{ window._tl=[]; }")
        a.js("id=>openSavedPlacePosts(id)",sid); a.wait(2600); d=a.js(DEST); k,n=want[nm]
        if d['kind']!=k or nz(n) not in nz(d['name']): bad('저장',nm,f"({cat}) → 열린 것은 {d['kind']} '{d['name']}'")
        if nm=='지난겨울 빛축제' and info['real'] and not any('끝난 축제' in t for t in d['toast']) : bad('저장',nm,'끝난 축제라고 알리지 않음',d['toast'],d['head'])
        if k in('place','fest'):
            e=main_pin(d,k=='fest')
            if e: bad('저장',nm,e)
        a.js("()=>history.back()"); a.wait(1000)
    # 치우기
    a.js("()=>{ savedPlaces().slice().forEach(s=>{ try{ togglePlaceSave({placeId:s.placeId||null,lat:s.lat,lng:s.lng,name:s.name,cat:s.cat}); }catch(e){} }); }"); a.wait(400)
def part_ma(a):
    print('■ 마. 글의 위치 글자 → 장소 화면', flush=True)
    home(a); a.wait(1500)
    ids=a.js("()=>[...document.querySelectorAll('#s-home [id^=\"pc-\"]')].map(c=>c.id.slice(3)).filter((x,i,A)=>A.indexOf(x)===i).slice(0,12)"); print('   카드',len(ids),flush=True)
    for pid in ids:
        r=a.js("""pid=>{ const c=document.getElementById('pc-'+pid), s=c&&c.querySelector('.pc-sub [onclick], .pc-sub'); const p=S.posts().find(x=>x.id===pid); if(!s||!p) return null;
          const t=(c.querySelector('.pc-sub')||{}).innerText||''; const el=c.querySelector('.pc-loc'); if(!el) return {t,no:1,place:p.place||''};
          el.click(); return {t,place:p.place||'',addr:_isAddrName(p.place||'')}; }""",pid); a.wait(1500)
        if not r: continue
        d=a.js(DEST)
        if r.get('no'): bad('위치 글자',pid,f"누를 곳이 없음 '{r['t'][:20]}'"); continue
        if d['kind']!='place': bad('위치 글자',pid,f"'{r['t'][:20]}' → {d['kind']} '{d['name']}'")
        else:
            has=a.js("pid=>!!document.querySelector('#s-place #pc-'+CSS.escape(pid))",pid)
            if r['place'] and not r['addr'] and nz(r['place'])!=nz(d['name']): bad('위치 글자',pid,f"글의 장소 '{r['place']}' → 열린 장소 '{d['name']}'")
            if not has: bad('위치 글자',pid,f"'{d['name']}' 장소 화면에 그 글이 없음")
            e=main_pin(d)
            if e: bad('위치 글자',pid,e)
        if d['kind'] in('place','user'): a.js("()=>history.back()"); a.wait(800)
def part_ba(a):
    print('■ 바. 축제 날짜 말 = 자료', flush=True)
    r=a.js("""()=>{ const src=(_evtSrc&&_evtSrc.length)?_evtSrc:_EVENTS_DEMO, out=[], t0=new Date(); t0.setHours(0,0,0,0);
      src.filter(e=>e.dday!=null).forEach(e=>{ const w=_festWhen(e)||'', s=e.start&&new Date(e.start), en=e.end&&new Date(e.end); const ds=s?Math.round((s-t0)/864e5):null, de=en?Math.round((en-t0)/864e5):null;
        let ok=true, why='';
        if(ds!=null&&ds>0){ ok=w.includes('D-'+ds); why='시작까지 '+ds+'일'; }
        else if(de!=null&&de===0){ ok=/마지막 날/.test(w); why='오늘 끝'; }
        else if(de!=null&&de>0){ ok=/진행 중/.test(w)&&w.includes('D-'+de); why='끝까지 '+de+'일'; }
        else if(de!=null&&de<0){ ok=false; why='이미 끝남('+de+')'; }
        if(e.dday!==Math.max(ds==null?0:ds,0)&&ds!=null) { if(Math.abs(e.dday-Math.max(ds,0))>0){ ok=false; why+=' dday='+e.dday; } }
        if(!ok) out.push([e.title,w,why]); });
      return {n:src.length,out}; }""")
    print(f"   축제 {r['n']}개", flush=True)
    for o in r['out']: bad('축제 날짜',*o)
if __name__=='__main__':
    only=sys.argv[1:]; on=lambda k: not only or k in only
    a=App('real',393,742); a.open(); a.wait(3000)
    try:
        if on('바'): part_ba(a)
        if on('가'): part_ga(a)
        if on('다'): part_da(a)
        if on('라'): part_ra(a)
        if on('마'): part_ma(a)
    finally:
        print('오류:',a.errs[:5]); print(f'■ 끝 — 어긋난 것 {len(BAD)}가지', flush=True)
        try: a.close()
        except Exception: pass
