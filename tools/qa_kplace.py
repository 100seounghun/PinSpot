# 카카오 이름을 저장하지 않는지 시험(1-2, server/20b-kplace.js) — 두 계정·없어진 가게·끊김·로그아웃. 먼저 python3 tools/build_test.py
import sys; sys.path.insert(0,'tools'); from qa_duo import *
d=Duo(); a=d.user('A'); b=d.user('B')
d.signup(a,'kakao','ka1','가나다','김가나'); d.signup(b,'google','gg1','라마바','박라마')
ev=lambda u,s,*x:u.p.evaluate(s,*x)
ok=lambda n,c,x='':print(('맞음 ' if c else '★틀림 ')+n,x)
find="async q=>{ _kpTyped.add(q); const l=await new Promise(r=>_fetchKakaoPlaces(q,r)); const p=l[0]; return {name:p.place_name,lat:+p.y,lng:+p.x,placeId:p.id,cat:'카페'} }"
write="(x)=>{ goTab('post'); setPostKind('pin'); postLoc={lat:x.pl.lat,lng:x.pl.lng,name:x.pl.name,placeId:x.pl.placeId}; updateLocTxt(); document.getElementById('pta').value=x.t; _doPostNow(); }"
P=[]
for q in ['홍대 카페','부평 스타벅스','강남역','경복궁','원적산공원']:
    pl=ev(a,find,q); P.append(pl); ev(a,write,{'pl':pl,'t':'글 '+q}); a.p.wait_for_timeout(2500)
rows=d.sql("select txt,place,place_id,lat from private.posts order by ts"); 
for r in rows: print('  ',r)
ok('카카오 이름이 적힌 글 없음(명소는 우리 이름)',all(r['place'] is None or False for r in rows))
# 없어진 가게
me=d.one("select id from public.profiles where nick='가나다'")
d.sql("insert into private.kplaces(pid,q,blat,blng) values('99999999','없는가게이름zz',37.5,126.7)")
d.sql("insert into private.posts(id,uid,kind,txt,lat,lng,place_id,fuzzy,here,vis,n,ready,ts) values(gen_random_uuid(),$1,'pin','사라진 가게 글',37.51,126.71,'99999999',false,false,'all',0,true,now())",[me])
d.sql("insert into private.posts(id,uid,kind,txt,lat,lng,place_id,fuzzy,here,vis,n,ready,ts) values(gen_random_uuid(),$1,'pin','사라지고 자리도 없는 글',null,null,'99999999',false,false,'all',0,true,now())",[me])
# 예전 글(이름이 적혀 있음)
d.sql("insert into private.posts(id,uid,kind,txt,lat,lng,place,place_id,fuzzy,here,vis,n,ready,ts) values(gen_random_uuid(),$1,'pin','예전 글',37.4895,126.7235,'옛날가게','88888888',false,false,'all',0,true,now())",[me])
ev(b,"()=>_svLoad()"); b.p.wait_for_timeout(2500)
v=ev(b,"()=>_sv.map(p=>[p.txt,p.place,p.lat])"); print('남이 봄',v)
ok('사라진 가게 문구',['사라진 가게 글','지금은 없는 곳',37.51] in v); ok('예전 글 그대로',['예전 글','옛날가게',37.4895] in v)
for s in ["()=>{goTab('home');_homeFeed&&0}","()=>goTab('home')"]: 
    try: ev(b,s)
    except Exception: pass
ev(b,"()=>{ renderFeed(); }"); b.p.wait_for_timeout(800)
ev(b,"(u)=>openUserProf(u)",me); b.p.wait_for_timeout(2500); print('프로필 카드',ev(b,"()=>[...document.querySelectorAll('#userProf .pc-sub')].map(e=>e.textContent.trim())"))
ok('프로필 오류 없음',not b.errs,b.errs)
a.p.evaluate("()=>{goTab('home')}"); ev(a,"()=>_svLoad()"); a.p.wait_for_timeout(2000)
# 핀마크, 최근 검색, 내 명소
ev(a,"(pl)=>{togglePlaceSave(pl)}",P[1]); ev(a,"(pl)=>{_saveRecentSearch({type:'place',name:pl.name,label:pl.name,placeId:pl.placeId,lat:pl.lat,lng:pl.lng,em:'📍'})}",P[0]); a.p.wait_for_timeout(3000)
raw=ev(a,"()=>['posts','checkins','savedPlaces','myPlaces','recentSearch','svsBase','svCache','box'].map(k=>k+':'+(localStorage.getItem('ps_'+k)||'')).join('\\n')")
for p in P[:4]: ok('휴대폰에 안 남음: '+p['name'],p['name'] not in raw and str(p['lat'])[:9] not in raw)
ok('최근 검색 이름은 보임',ev(a,"()=>S.g('recentSearch',[])[0].label")==P[0]['name'])
# 글자만 고치기 / 예전 글 고치기
for t in ['글 강남역','예전 글','사라지고 자리도 없는 글']:
    r=ev(a,"async t=>{ const p=S.posts().find(x=>x.txt===t); if(!p) return 'x'; const o={txt:t+' 고침',lat:p.lat,lng:p.lng,place:p.place,placeId:p.placeId,here:p.here}; return await _edSend(p,o,null,{}) }",t); ok('고치기 '+t,r is True)
print(d.sql("select txt,place,place_id,lat from private.posts where txt like '%고침'"))
# 다시 열기
def reopen(u,n):
    t=time.time(); u.p.reload(wait_until='commit'); seen=[]
    while time.time()-t<15:
        try: r=ev(u,"()=>{ const s=document.getElementById('s-home'), c=s&&s.classList.contains('active')&&[...document.querySelectorAll('#s-home [id^=\"pc-\"]')].slice(0,6).map(c=>((c.querySelector('.pc-sub')||{}).textContent||'').trim()); return c&&c.length?c:null }")
        except Exception: r=None
        if r and (not seen or seen[-1][1]!=r): seen.append((round(time.time()-t,2),r))
        u.p.wait_for_timeout(50)
    print(n); [print('   ',x) for x in seen[:6]]; return seen
reopen(a,'다시 열기'); 
print('열린 화면',ev(a,"()=>[CURTAB,document.querySelector('.scr.active').id,!!LOC]"))
d.slow=0; a.offline_sb=True; reopen(a,'서버 끊긴 채 열기'); print('끊긴 채 핀마크',ev(a,"()=>savedPlaces().map(s=>[s.name,s.lat])")); ev(a,"()=>{goTab('profile');pvSetMode('me','saved')}"); a.p.wait_for_timeout(1500); ok('끊긴 채 저장 칸 오류 없음',not a.errs,a.errs)
a.offline_sb=False; ev(a,"()=>_svLoad()"); a.p.wait_for_timeout(4000); ok('이어지면 핀마크 이름 돌아옴',ev(a,"()=>savedPlaces()[0].name")==P[1]['name'],ev(a,"()=>savedPlaces()[0]"))
print('카카오 이름이 남은 표',[r for r in d.sql("select pid,q,cat from private.kplaces")])

ev(a,"()=>{goTab('home')}"); a.p.wait_for_timeout(1500); ev(a,"()=>{renderFeed()}"); 
for i in range(14): a.p.mouse.move(200,500); a.p.mouse.wheel(0,500); a.p.wait_for_timeout(350)
ok('끝까지 내려도 오류 없음',not a.errs,a.errs)
ev(a,"()=>tabTap('profile')"); a.p.wait_for_timeout(2500); a.p.screenshot(path='/tmp/kp_prof.png')
ev(a,"()=>{pvSetMode('me','saved')}"); a.p.wait_for_timeout(1500); print('저장 칸',ev(a,"()=>document.getElementById('profTimeline').innerText.slice(0,120)"))
print('오류',a.errs,b.errs); d.close()
d=Duo(); a=d.user('A'); d.signup(a,'kakao','ka1','가나다','김가나'); ev=lambda s,*x:a.p.evaluate(s,*x)
ok=lambda n,c,x='':print(('맞음 ' if c else '★틀림 ')+n,x)
pl=ev("async()=>{ _kpTyped.add('부평 스타벅스'); const l=await new Promise(r=>_fetchKakaoPlaces('부평 스타벅스',r)); const p=l[0]; return {name:p.place_name,lat:+p.y,lng:+p.x,placeId:p.id} }")
ev("pl=>togglePlaceSave(pl)",pl)
# 예전에 저장된 핀마크(이름이 적혀 있음): 서버와 휴대폰 둘 다
me=d.one("select id from public.profiles"); import json as J
old={'id':'sp_old','name':'옛날핀마크','lat':37.4,'lng':126.7,'placeId':'7777','cat':None,'list':'default','ts':5}
d.sql("insert into private.saves(uid,k,v,place_id,nm,lat,lng) values($1,'s:sp_old',$2::jsonb,'7777','옛날핀마크',37.4,126.7)",[me,J.dumps(old)])
ev("()=>document.querySelectorAll('.overlay.on').forEach(o=>o.classList.remove('on'))"); a.p.wait_for_timeout(2500); ev("()=>_ssSync()"); a.p.wait_for_timeout(2500)
ok('예전 핀마크 그대로(휴대폰)','옛날핀마크' in ev("()=>localStorage.getItem('ps_savedPlaces')")); ok('예전 핀마크 그대로(서버)',d.one("select v->>'name' from private.saves where k='s:sp_old'")=='옛날핀마크')
# 체크인 + 내 명소
ev("()=>startCheckin()"); a.p.wait_for_timeout(5000); ev("()=>confirmCheckinPlace(0)"); a.p.wait_for_timeout(1500); ev("()=>{ _ckPick.on=true; ckVisPick('all') }"); a.p.wait_for_timeout(3000)
ok('내 명소 이름',ev("()=>myPlaces().map(m=>m.name)")==['부평금호타운아파트'],ev("()=>localStorage.getItem('ps_myPlaces')"))
# 로그아웃 → 다른 사람 → 돌아오기
n0=ev("()=>[savedPlaces().length,S.g('checkins',[]).filter(c=>c.uid===ME.id).length,myPlaces().length]")
k=ev("()=>S.g('owner','')"); ev("()=>{_auSwap('zz')}"); raw=ev("()=>localStorage.getItem('ps_box')"); ok('로그아웃 상자에도 이름 없음',pl['name'] not in raw and '금호타운' not in raw); ok('남의 것 안 보임',ev("()=>savedPlaces().length")==0)
ev("k=>{_auSwap(k)}",k); a.p.wait_for_timeout(500); ok('돌아오면 그대로',ev("()=>[savedPlaces().length,S.g('checkins',[]).filter(c=>c.uid===ME.id).length,myPlaces().length]")==n0,n0); ok('이름도',pl['name'] in ev("()=>savedPlaces().map(s=>s.name)"))
# 지도·장소 화면
ev("()=>{goTab('home');refreshHomeMapPins(true)}"); ev("pl=>openPlacePage(pl)",pl); a.p.wait_for_timeout(2500); ok('장소 화면에 저장됨',ev("()=>isPlaceSaved(_placeCur)"))
print('오류',a.errs); d.close()
