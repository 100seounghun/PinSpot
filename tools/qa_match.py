#!/usr/bin/env python3
"""점검 방법 ⑮ — 맞아야 하는 것끼리 맞나(12-31 사용자: '버튼이 눌리나를 넘어서, 지도와 게시물·버튼과 기능의 정합성을 정의하고 고쳐라').
 가. 고른 것 = 열린 것: 추천 낱말 줄을 누르거나 엔터를 치면 그 말의 결과 화면이 뜨고, 결과 줄(축제·명소·장소·지역·사람)을 누르면 그 이름의 화면이 열리나 / 같은 것이 두 줄로 나오지 않나
 나. 화면 = 지도: 열린 화면의 주인공 핀이 지도에, 보이는 자리(검색창에 안 가리게)에, 그 좌표에 있나
 다. 지도 핀 = 열리는 화면: 핀을 누르면 그 핀 이름의 화면이 열리나
 라. 저장한 것 = 열리는 화면: 저장 줄(장소·하는 축제·끝난 축제·지역)을 누르면 그것이 열리나
 마. 글의 위치 글자 = 장소 화면: 누르면 그 이름의 장소가 열리고 그 글이 거기 있나
 바. 축제 날짜 말 = 자료: `D-8`·`진행 중` 말이 날짜와 맞나
사. 프로필 지도 = 칸과 상관없이 같은 것(핀·모먼트·명소·체크인·핀마크, 한 장소에 하나)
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
AC="()=>[...document.querySelectorAll('#srchAc .sac-item')].map(e=>({t:(e.querySelector('.sac-txt b')||e).innerText.trim(), extra:!!e.querySelector('.sac-dist,.sac-act,.sac-arr,.sac-av'), small:((e.querySelector('.sac-txt small')||{}).innerText||'').trim()})).filter(r=>r.t!=='검색 기록 지우기')"
RES="()=>_srRes&&{q:_srRes.q,tab:_srRes.tab,inp:document.getElementById('srchInp').value,pl:(_srRes.places||[]).map(x=>({type:x.type,label:x.label||x.name||'',lat:x.lat,lng:x.lng,one:x.one||null,region:x.region||null,cat:x.cat||null})),us:(_srRes.people||[]).map(x=>({uid:x.uid,name:x.name,me:!!x.me})),bad:_srRes.posts.filter(p=>!(_nz(p.txt)+_nz(p.place)).includes(_nz(_srRes.q))).length,y:document.getElementById('s-search').scrollTop}"
def typeq(a,q,wait=2600):
    a.js("q=>{ const i=document.getElementById('srchInp'); i.value=q; onSearchInput(q); }",q); a.wait(wait)
    return a.js(AC)
def res_tap(a,sel):
    """결과 화면의 줄을 보이는 곳으로 올려 손가락으로 누른다"""
    a.js("s=>{ const e=document.querySelector(s); if(e) e.scrollIntoView({block:'center'}); }",sel); a.wait(350)
    y=a.js("()=>document.getElementById('s-search').scrollTop")
    a.tap(sel, wait=2600, quiet=True); return y
def part_ga(a):
    """(12-31 21:33 사용자 결정 '나') 자동완성 줄 = 추천 낱말 → 누르면 결과 화면 → 결과 줄을 눌러야 그곳이 열린다"""
    print('■ 가·나. 추천 낱말 → 결과 화면 → 결과 줄 → 화면 → 지도', flush=True)
    a.js("()=>tabTap('search')"); a.wait(3000)
    fests=a.js("()=>_festSearchPool().filter(e=>e.dday!=null).map(e=>e.title)")   # 30일 넘게 남은 축제도(검색에서만 나온다)
    spots=a.js("()=>{ const t=(typeof TOUR100!=='undefined')?TOUR100:[]; const o=[]; for(let i=0;i<t.length&&o.length<10;i+=Math.floor(t.length/10)||1) o.push(t[i].n||t[i].name||t[i][1]); return o.filter(Boolean); }")
    apps=a.js("()=>[...new Set(S.visiblePosts().map(p=>p.place).filter(n=>n&&!_isAddrName(n)))].slice(0,8)")
    ppl=a.js("()=>Object.values(DEMO_PEOPLE).slice(0,3).map(p=>p.name||p.uname||p.n)")
    qs=[('축제',x) for x in fests]+[('명소',x) for x in spots]+[('앱 장소',x) for x in apps]+[('지역',x) for x in ['강남','부평','전주','해운대']]+[('장소',x) for x in ['부평역','코엑스','스타벅스 부평','원적산공원']]+[('사람',x) for x in ppl]+[('글',x) for x in ['붕어빵']]+[('없는 말',x) for x in ['ㅁㄴㅇㄹㅎ']]
    ks=os.environ.get('QA_KINDS'); qs=[x for x in qs if not ks or x[0] in ks.split(',')]
    print(f'   검색어 {len(qs)}개', flush=True); n=0
    for kind,q in qs:
        rows=typeq(a,q) or typeq(a,q,3500)
        if not rows: bad('추천',q,f'({kind}) 줄이 하나도 없음'); continue
        labs=[nz(r['t']) for r in rows]
        # ① 줄 모양: 이름만(거리·수·화살표·작은 글자 없음), 같은 이름 한 줄, 12줄까지
        if any(r['extra'] or r['small'] for r in rows): bad('추천',q,'줄에 거리·수·작은 글자가 남아 있음',[r['t'] for r in rows if r['extra'] or r['small']][:2])
        if len(set(labs))!=len(labs): bad('추천',q,'같은 이름이 두 줄',[x for x in labs if labs.count(x)>1][:2])
        if len(rows)>12: bad('추천',q,f'줄이 {len(rows)}개(12줄까지)')
        if kind=='축제' and nz(q) not in labs: bad('추천',q,'축제 이름 줄이 없음')
        if kind=='사람' and '@'+nz(q) not in labs: bad('추천',q,'@닉네임 줄이 없음')
        if kind=='지역' and labs[0]!=nz(q): bad('추천',q,f"첫 줄이 지역 이름이 아님: '{rows[0]['t']}'")
        if kind in('글','없는 말') and labs[0]!=nz(q): bad('추천',q,f"친 말이 맨 위 줄이 아님: '{rows[0]['t']}'")
        if kind in('명소','장소','앱 장소') and any('둘러보기' in r['t'] for r in rows): bad('추천',q,'줄에 둘러보기 글자가 남아 있음')
        # ② 맨 위 두 줄을 손가락으로 눌러 본다: 그 이름의 결과 화면인가, 뒤로 = 치던 말과 목록인가
        for i in range(min(2,len(rows))):
            rows2=typeq(a,q,1800) if i else rows
            if i>=len(rows2): break
            w=rows2[i]['t']
            if not a.js("i=>{ const e=document.querySelectorAll('#srchAc .sac-item')[i]; return !!e&&e.getBoundingClientRect().height>0; }",i):
                a.wait(1500)
                if not a.js("i=>{ const e=document.querySelectorAll('#srchAc .sac-item')[i]; return !!e&&e.getBoundingClientRect().height>0; }",i): bad('추천',q,f"목록이 화면에 안 보임('{w}')", a.js("()=>({disp:getComputedStyle(document.getElementById('srchAc')).display,n:document.querySelectorAll('#srchAc .sac-item').length,res:!!_srRes,tab:CURTAB})")); break
            a.tap('#srchAc .sac-item', i, wait=2600, quiet=True); n+=1
            r=a.js(RES)
            if not r: bad('줄 누르기',q,f"'{w}' → 결과 화면이 안 뜸", a.js(DEST)['kind']); break
            if True:
                if nz(r['inp'])!=nz(w): bad('줄 누르기',q,f"검색창이 누른 말이 아님: '{w}' → '{r['inp']}'")
                if nz(r['q'])!=nz(w.lstrip('@')): bad('줄 누르기',q,f"결과가 다른 말: '{w}' → '{r['q']}'")
                if (r['tab']=='user')!=w.startswith('@'): bad('줄 누르기',q,f"'{w}' → 처음 칸이 {r['tab']}")
            a.js("()=>history.back()"); a.wait(1100)
            v=a.js("()=>({v:document.getElementById('srchInp').value,n:document.querySelectorAll('#srchAc .sac-item').length,k:CURTAB,p:_placeOpen,res:!!_srRes})")
            if v['k']!='search' or v['p'] or v['res']: bad('뒤로',q,'치던 목록으로 안 돌아옴',v)
            elif nz(v['v'])!=nz(q): bad('뒤로',q,f"치던 말이 아님: '{v['v']}'")
            elif not v['n']: bad('뒤로',q,'목록이 비어 있음')
        # ③ 엔터 = 같은 결과 화면. 맞는 칸에 그 이름이 있나, 같은 곳이 두 줄인가
        typeq(a,q,1800); a.js("()=>searchSubmit()"); a.wait(3200)
        r=a.js(RES)
        if not r: bad('엔터',q,'결과 화면이 안 뜸'); a.js("()=>{ try{ clearSearch(); }catch(e){} }"); a.wait(500); continue
        pl=r['pl']; seen={}
        for x in pl:
            if x['type'] not in('place','fests'): continue
            for o in seen.get(nz(x['label']),[]):
                if x['lat'] is not None and o['lat'] is not None and abs(x['lat']-o['lat'])<0.002 and abs(x['lng']-o['lng'])<0.002: bad('결과',q,f"같은 곳이 두 줄: '{x['label']}' ({o['type']}·{x['type']})")
            seen.setdefault(nz(x['label']),[]).append(x)
        if kind=='사람' and nz(q) not in [nz(u['name']) for u in r['us']]: bad('결과',q,'계정 칸에 그 사람이 없음')
        if kind=='축제' and not any(x['type']=='fests' and nz(x['label'])==nz(q) for x in pl): bad('결과',q,'장소 칸에 그 축제가 없음')
        if kind=='지역' and (not pl or pl[0]['type']!='region'): bad('결과',q,'장소 칸 맨 위가 둘러보기가 아님')
        if kind in('명소','앱 장소','장소'):
            if not pl: bad('결과',q,'장소 칸이 비어 있음')
            elif q!='부평역' and any(x['type']=='region' and not x['cat'] for x in pl[:2]): bad('결과',q,f"장소 이름인데 둘러보기 줄이 뜸: '{pl[0]['label']}'")
        if r['bad']: bad('결과',q,f"게시물 칸에 상관없는 글 {r['bad']}개")
        # ④ 결과 줄을 눌러 본다: 그 이름의 화면·주인공 핀, 뒤로 = 보던 결과 칸·높이
        picks=[]
        if kind=='축제': picks=[i for i,x in enumerate(pl) if x['type']=='fests' and nz(x['label'])==nz(q)][:1]
        elif kind=='지역': picks=[0] if pl and pl[0]['type']=='region' else []
        elif kind in('명소','앱 장소','장소'): picks=[i for i,x in enumerate(pl) if x['type']=='place'][:2]
        for i in picks:
            y=res_tap(a,f'#srBody [data-sr="{i}"]'); n+=1
            d=a.js(DEST); row=dict(pl[i]); 
            chk_dest(a,q,row,d,('명소 ' if kind=='명소' and i==picks[0] else '')+'결과 줄')
            a.js("()=>history.back()"); a.wait(1300)
            v=a.js(RES)
            if not v or a.js("()=>_placeOpen||!!_srchSubG||!!_srchRegion"): bad('뒤로',q,f"'{pl[i]['label']}'에서 결과 화면으로 안 돌아옴")
            elif v['tab']!='place' or nz(v['q'])!=nz(r['q']): bad('뒤로',q,'보던 칸·말이 아님',v['tab'],v['q'])
            elif abs(v['y']-y)>40: bad('뒤로',q,f"보던 높이가 아님 {y}→{v['y']}")
        if kind=='사람':
            us=[u for u in r['us'] if nz(u['name'])==nz(q) and not u['me']][:1]
            if us:
                a.tap('#srTabs button', 2, wait=900, quiet=True)
                res_tap(a,f'#srBody .sr-user[data-sr="{us[0]["uid"]}"]'); n+=1
                d=a.js(DEST)
                if d['kind']!='user' or nz(d['name'])!=nz(q): bad('결과 줄',q,f"사람 줄 → 열린 것은 {d['kind']} '{d['name']}'")
                a.js("()=>history.back()"); a.wait(1200)
                v=a.js(RES)
                if not v or v['tab']!='user' or a.js("()=>document.body.classList.contains('uprof-open')"): bad('뒤로',q,'프로필에서 계정 칸으로 안 돌아옴')
        # ⑤ 결과 화면에서 뒤로 = 치던 목록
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
def part_sa(a):
    print('■ 사. 프로필 지도 = 어느 칸이든 같다', flush=True)   # 1-2 사용자 '명소 탭을 눌러야 명소가 보인다'
    a.js("""()=>{ const t=Date.now()-3*864e5, L=i=>37.51+i*.003, o=(i,x)=>Object.assign({id:'sq'+x+i,name:'점검'+i,place:'점검'+i,placeId:'9990'+i,lat:L(i),lng:126.71,ts:t},x==='c'?{uid:ME.id,pick:1,vis:'all',sv:1}:x==='s'?{list:'default'}:{sv:1});
      S.s('checkins',[1,2,3].map(i=>o(i,'c'))); S.s('myPlaces',[1,3].map(i=>o(i,'m'))); S.s('savedPlaces',[1,2,4].map(i=>o(i,'s')));
      const p=(i,k,h)=>({id:'sqp'+i,uid:ME.id,uname:ME.name,kind:k,txt:'점검 글',place:'점검'+i,placeId:'9990'+i,lat:L(i),lng:126.71,ts:t+i,likes:0,cmts:[],imgs:[],here:h});
      S.setPosts(S.posts().filter(x=>!x._sv).concat([p(3,'pin',true),p(5,'moment',true),p(6,'pin',false)])); tabTap('profile'); }"""); a.wait(3000)
    PINS="""()=>{ const r={}; profMapMarkers.forEach(x=>{ if(!x.ov.getMap()) return; const h=x.ov.getContent(), s=typeof h==='string'?h:h.outerHTML; if(/my-loc/.test(s)) return; const q=(+x.lat).toFixed(4);
      (r[q]=r[q]||[]).push(x.pid?x.p.kind:/mpOpen/.test(s)?'명소':/openSaved/.test(s)?'핀마크':'체크인'); }); return Object.keys(r).sort().map(k=>k+' '+r[k].join('+')); }"""
    want=['37.5130 명소','37.5160 체크인','37.5190 명소','37.5220 핀마크','37.5250 moment','37.5280 pin']
    for n,c in (('핀',"pvSetKind('me','pin')"),('모먼트',"pvSetKind('me','moment')"),('체크인',"pvSetMode('me','checkin')"),('명소',"pvSetMode('me','mine')"),('핀마크',"_svTab='place';pvSetMode('me','saved')"),('북마크',"_svTab='post';pvSetMode('me','saved')")):
        a.js("()=>{"+c+"}"); a.wait(1300); g=a.js(PINS)
        if g!=want: bad('프로필 지도',n,f'나온 것 {g}')
if __name__=='__main__':
    only=sys.argv[1:]; on=lambda k: not only or k in only
    a=App('real',393,742); a.open(); a.wait(3000)
    try:
        if on('바'): part_ba(a)
        if on('가'): part_ga(a)
        if on('다'): part_da(a)
        if on('라'): part_ra(a)
        if on('마'): part_ma(a)
        if on('사'): part_sa(a)
    finally:
        print('오류:',a.errs[:5]); print(f'■ 끝 — 어긋난 것 {len(BAD)}가지', flush=True)
        try: a.close()
        except Exception: pass
