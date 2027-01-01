// ═══════════════════════════════════════════════
// SEARCH
// ═══════════════════════════════════════════════
// ═══ 검색 탭 (SVG 스펙) ═══
//  • 지도 전체 + 상단 검색창. 결과는 장소(게시물 X).
//  • 자동완성 층위: ① 공간 — "수원 축제", "수원 가볼만한곳", "수원 핫플레이스" ② 위치 — 카카오 장소(수원 카페·스타벅스·진미평양냉면) + 앱 안 장소(글이 쌓인 곳)
//  • 장소 선택 → 지도 240px로 줄고 핀 1개, 아래 [이름 / 기본정보 · 🔖↗♡ / 여기서 체크인] + 그 장소의 피드
let _srchQ='', _srchAcT=null, _srchKakaoCache={};
let srchMapObj=null, srchMapReady=false, srchMapMarkers=[];
function enterSearchTab(){
  _initSearchMap();
  // 지역 피드를 보던 중이면 그대로 둔다. 첫 화면(내 주변)도 이미 떠 있고 내 위치가 그대로면 다시 그리지 않는다
  const near=_srchIsNear() && LOC && dist(_srchRegion.lat,_srchRegion.lng,LOC.lat,LOC.lng)<300 && document.getElementById('srchRegionFeed');
  if(!_srchDeep() && !near) _srchShowMapOnly();
  // 검색 탭을 눌러도 키보드·최근 검색을 바로 띄우지 않는다 — 검색창을 직접 누를 때만(12-22 사용자)
}
function _initSearchMap(){
  _whenKakao(()=>{
    const el=document.getElementById('srchMap'); if(!el) return;
    if(!srchMapReady){
      const c=LOC||{lat:37.5172,lng:127.0473};
      srchMapObj=_smHandle('srch',el,{center:kll(c.lat,c.lng),level:_mapScalePref+2});
      srchMapReady=true;
      _drawMyLoc(srchMapObj, srchMapMarkers); _srchDrawMyMarks([]);
      if(_srchIsNear()) setTimeout(()=>{ srchMapObj.relayout(); _srchRegionPin=''; _srchRegionFollow(); },150);   // 지도가 글보다 늦게 떴으면 내 주변 범위에 맞춘다
    }
    setTimeout(()=>{ if(srchMapObj) srchMapObj.relayout(); },120);
  });
}
// 검색 첫 화면 = 내 주변(12-27 사용자 — '홈은 전국, 검색은 내 주변'): 아무것도 치지 않아도 위 지도에 내 주변 축제·명소·요새 뜨는 곳 핀, 아래에 내 주변 글.
//  지역 피드와 같은 화면을 '내 주변'이라는 지역(me)으로 그린다. 뒤로가기 기록은 쌓지 않는다(이 화면이 검색 탭의 처음 화면이라서).
const _srchIsNear=()=>!!(_srchRegion && _srchRegion.me);
const _srchDeep=()=>document.getElementById('s-search').classList.contains('has-place') && !_srchIsNear();
const _srchSubOpen=()=>!!document.getElementById('srchBackBtn');
function _srchShowMapOnly(){
  if(LOC && _validLatLng(LOC.lat,LOC.lng)){ _renderSearchRegion({name:'내 주변', me:true, lat:LOC.lat, lng:LOC.lng, cat:null, mode:null, one:null, radius:+S.g('srchNearR',0)||10000, key:'rg:me'}); return; }
  _srOff(); document.getElementById('s-search').classList.remove('has-place');
  const body=document.getElementById('srchBody'); if(body) body.innerHTML='';
  const hint=document.getElementById('srchHint'); if(hint) hint.style.display=_srchQ?'none':'block';
  if(srchMapObj){ srchMapMarkers.forEach(m=>{ try{m.setMap(null);}catch(e){} }); srchMapMarkers.length=0; _drawMyLoc(srchMapObj, srchMapMarkers); _srchDrawMyMarks([]); setTimeout(()=>srchMapObj.relayout(),60); }
}
function onSearchInput(v){
  _srchPicked=false;   // 다시 타이핑하면 자동완성 다시 허용
  _srchQ=(v||'').trim();
  document.getElementById('srchClear').style.display=_srchQ?'inline-flex':'none';
  const hint=document.getElementById('srchHint'); if(hint) hint.style.display=_srchQ?'none':'block';
  clearTimeout(_srchAcT);
  if(!_srchQ){ const rc=_recentAcItems(); if(rc.length && !_srchDeep()) _renderSrchAc(rc); else _hideSrchAc(); return; }
  // 즉시: 앱 안 항목. 없으면 '검색 결과가 없어요'를 바로 띄우지 않고 카카오 결과를 기다린다(치는 도중 깜빡이지 않게)
  const loc0=_localAcItems(_srchQ).concat(_textAcItems(_srchQ)); if(loc0.length) _renderSrchAc(loc0);
  _srchAcT=setTimeout(()=>_kakaoAc(_srchQ), 260);       // 디바운스: 카카오 장소 자동완성
}
document.addEventListener('pointerdown', e=>{ const ac=document.getElementById('srchAc'), sc=document.getElementById('s-search');
  if(!sc || !sc.classList.contains('active')) return;   // 검색 화면이 보일 때만 — 그 위에 뜬 장소 화면을 만졌다고 밑의 목록을 지우면, 뒤로 왔을 때 목록이 사라져 있다(12-25 점검: '뒤로 = 치던 검색어와 목록 그대로')
  if(e.target.closest && e.target.closest('#userProf,#chatView,#recoPage,.overlay,.ui-ask')) return;   // 목록에서 연 사람 프로필(검색 위에 뜬 판)을 만질 때도 그대로 — 뒤로 = 치던 목록. 그 판 위에 뜬 창·확인 창(⋯ 메뉴·차단 확인)을 눌러도 마찬가지(12-30 밤 점검 — 프로필에서 확인 창을 한 번 누르면 돌아왔을 때 목록이 비어 있었다)
  if(ac && ac.style.display!=='none' && !e.target.closest('#srchAc,#srchBar')){ _hideSrchAc(); const i=document.getElementById('srchInp'); if(i) i.blur(); } }, {capture:true});   // 검색창·목록 바깥을 누르면 목록(최근 검색 등)을 닫는다
function _hideSrchAc(){ const ac=document.getElementById('srchAc'); if(ac){ ac.style.display='none'; ac.innerHTML=''; } }
// ① 공간 층위 + 앱 안 장소(글이 쌓인 곳·핫플·명소)
const _regionPt={};   // 지역 이름 → {lat,lng}(확인됨) | false(없는 지역)
const _regionOf=q=>q.replace(/(카페|맛집|축제|행사|가볼만한곳|가볼만한 곳|핫플레이스|핫플|명소)\s*$/,'').trim();
// 장소 찾기 결과만으로는 지역인지 못 알아본 이름을 주소 찾기로 한 번 더 확인한다(12-27 낮 점검).
//  내 근처 장소부터 나오다 보니 '고성'은 가평의 장소만, 인천에서 '중구'는 새 구 이름(제물포구) 주소만 나와 지역 줄이 안 떴다.
//  카카오 주소 찾기가 그 이름의 행정구역(시·군·구·동)을 돌려주면 지역으로 치고, 같은 이름이 여럿이면 내게 가까운 곳으로 한다.
function _regionByAddr(q, next){
  const base=_regionOf(q), bn=base.replace(/\s+/g,'');
  const cur=_regionPt[base];
  // 이미 지역으로 알아봤어도, 주소 한 마디로 알아본 것(cur.by==='addr')은 가운데 자리만 다시 잡는다 — 그 군 안의 아무 장소 자리를 가운데로 써서 '횡성'의 가운데가 횡성읍에서 28km 떨어져 있었다
  if((cur!==false && !(cur && cur.by==='addr')) || bn.length<2 || bn.length>8 || !/^[가-힣]+$/.test(bn)){ next(); return; }
  let fired=false; const go=()=>{ if(fired) return; fired=true; next(); };
  try{
    const G=kakao.maps.services.Geocoder; if(!G){ go(); return; }
    const tok=new RegExp('^'+bn+'(특별자치도|특별자치시|특별시|광역시|시|도|구|군|동|읍|면)?$');
    setTimeout(go, 1200);   // 답이 늦으면 기다리지 않는다
    new G().addressSearch(base,(res,st)=>{
      try{
        if(st===kakao.maps.services.Status.OK && res && res.length){
          const hits=res.filter(r=>r.address_type==='REGION' && String(r.address_name||'').split(/\s+/).slice(-1).some(t=>tok.test(t)) && _validLatLng(+r.y,+r.x));
          // 같은 이름이 여럿이면 큰 단위 먼저(시·도 > 시·군·구 > 읍·면·동), 그다음 가까운 곳. 이미 알아본 지역이면 그 근처(60km) 것만 받아 가운데 자리로 쓴다
          const lv=r=>{ const t=String(r.address_name||'').split(/\s+/).slice(-1)[0]||''; return /(동|읍|면)$/.test(t)?3:/(시|군|구)$/.test(t)&&!/(특별시|광역시|특별자치시)$/.test(t)?2:1; };
          const ref=cur||LOC, d=r=>ref?dist(ref.lat,ref.lng,+r.y,+r.x):0;
          const ok=cur?hits.filter(r=>d(r)<=60000):hits;
          if(ok.length){ const h=ok.sort((a,b)=>cur?(d(a)-d(b)):(lv(a)-lv(b)||d(a)-d(b)))[0]; _regionPt[base]={lat:+h.y,lng:+h.x}; }
        }
      }catch(e){}
      go();
    },{size:10});
  }catch(e){ go(); }
}
function _markRegion(q, data, stations){
  const base=_regionOf(q); if(base.length<2 || _regionPt[base]) return;
  const bn=base.replace(/\s+/g,''), nz=x=>(x||'').replace(/\s+/g,'');
  // 지역으로 인정하는 경우만(그 외 낱말엔 '지역 피드·카페·맛집·축제' 줄을 띄우지 않는다):
  //  ① 그 이름으로 시작하는 지하철역이 있다(강남→강남역, 홍대→홍대입구역)
  //  ② 주소의 한 마디가 그 이름이다(부평→부평구·부평동, 연남→연남동). '경기 세종…'처럼 글자가 우연히 이어진 건 제외
  //  ③ 이름이 똑같은 지명·거리·공원 같은 대표 장소가 있다(가로수길)
  const tok=new RegExp('^'+bn.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(특별자치도|특별자치시|특별시|광역시|시|도|구|군|동|읍|면|[0-9]*가|[0-9]+동)?$');
  const hit=(stations||[]).find(p=>nz(p.place_name).startsWith(bn.replace(/역$/,'')))
    || (data||[]).find(p=>(p.address_name||'').split(/\s+/).some(t=>tok.test(t)))
    || (data||[]).find(p=>nz(p.place_name)===bn && _AC_AREA_NAME.test(p.category_name||''));   // 12-31 사용자 '추천대로': 공원·건물·관광명소·휴양림 이름은 지역이 아니라 장소 — 거리·골목·지명일 때만 지역 줄
  const byAddr=!!hit && !(stations||[]).includes(hit) && (hit.address_name||'').split(/\s+/).some(t=>tok.test(t)) && nz(hit.place_name)!==bn;
  _regionPt[base]=hit?{lat:+hit.y,lng:+hit.x, by:byAddr?'addr':''}:false;
}
// ── 사람 찾기(12-27 사용자 결정): 이름이나 아이디(@…)로 ──
//  앱이 아는 사람 = 글을 올린 사람들(차단한 사람·나는 뺌). 서버가 생기면 여기서 서버에 묻는다.
//  보통 검색어: 지역 줄 다음·장소 줄 앞에 3명까지. '@'로 시작하면 사람만(8명까지, 장소는 찾지 않는다).
function _peopleAll(){
  const me=ME&&ME.id, seen=new Set(), out=[];
  S.visiblePosts().forEach(p=>{ if(!p.uid || p.uid===me || seen.has(p.uid)) return; seen.add(p.uid); out.push({id:p.uid, name:p.uname||'', col:p.col||'c0', h:(typeof _handleOf==='function'?_handleOf(p.uid):'')}); });
  return out;
}
function _peopleAcItems(q){
  const at=/^@/.test(q), qn=q.replace(/^@+/,'').replace(/\s+/g,'').toLowerCase();
  if(qn.length<(at?1:2)) return [];
  const rank=u=>{ const n=(u.name||'').replace(/\s+/g,'').toLowerCase(), h=(u.h||'').toLowerCase();
    if(n===qn || h===qn) return 0;                       // '@' 뒤에도 이름·아이디 둘 다 맞춰 본다(12-27 사용자: '@정태양'이 안 나왔다)
    if(n.startsWith(qn) || h.startsWith(qn)) return 1;
    if(n.includes(qn) || h.includes(qn)) return 2;
    return -1; };
  return _peopleAll().map(u=>({u, r:rank(u)})).filter(x=>x.r>=0).sort((a,b)=>a.r-b.r || a.u.name.localeCompare(b.u.name,'ko')).slice(0, at?8:3)
    .map(x=>({type:'user', uid:x.u.id, name:x.u.name, col:x.u.col, label:x.u.name, sub:x.u.h?('@'+x.u.h):'', em:'👤', act:0}));
}
function _localAcItems(q){
  const qn=q.replace(/\s+/g,'').toLowerCase();
  const items=[];
  if(/^@/.test(q)) return _peopleAcItems(q);   // '@아이디' = 사람만
  // ① 지역 층위 — 지역명 → 그 지역 피드, 종류(카페·맛집)까지 치면 그 종류 글만. 종류를 안 쳤으면 카페·맛집 줄을 제안.
  const catM=q.match(/(카페|맛집)\s*$/);
  const region=q.replace(/(카페|맛집|축제|행사|가볼만한곳|가볼만한 곳|핫플레이스|핫플|명소)\s*$/,'').trim();
  // 지역 줄은 카카오가 '실제 있는 지역'으로 확인해 준 뒤에만 보여준다(_regionPt) — 'ㅁㄴㅇㄹ 지역 피드' 같은 줄 방지
  if(region.length>=2 && _regionPt[region]){
    //  카페·맛집 줄은 기본으로는 없고, '춘천 카페'처럼 종류까지 쳤을 때만 그 줄이 맨 위에 뜬다.
    if(catM) items.push({type:'region', region, cat:catM[1], label:`${region} ${catM[1]}`, sub:`${catM[1]} 게시물`, em:catM[1]==='카페'?'☕':'🍽️'});
    // (12-27 밤 사용자 결정) 지역 줄은 하나 — `○○ 둘러보기`. 예전 `○○ 지역 피드`·`○○ 축제·행사·명소·핫플` 두 줄을 합쳤다.
    items.push({type:'region', region, cat:null, label:`${region} 둘러보기`, sub:'축제 · 명소 · 요새 뜨는 곳 · 게시물', em:'🗺️'});
  }
  // 이름이 맞는 축제(예: '장미' → 서울 장미축제) — 누르면 그 축제 섹션으로
  if(qn.length>=2){
    const src=_festSearchPool();   // 30일 넘게 남은 축제도 이름을 치면 나온다(`D-113 · 4.2 – 4.5`)
    (src||[]).filter(ev=>(ev.dday!=null||ev.typeId==='15') && (ev.title||'').replace(/\s+/g,'').toLowerCase().includes(qn)).slice(0,2)
      .forEach(ev=>items.push({type:'fests', region:ev.title, one:ev.id, label:ev.title, sub:[(typeof _festWhen==='function'&&_festWhen(ev))||ev.date, ev.place].filter(Boolean).join(' · '), em:'🎪'}));
  }
  _peopleAcItems(q).forEach(u=>items.push(u));   // 사람(이름·아이디가 맞는 사람, 3명까지) — 지역 줄 다음·장소 줄 앞
  // ② 앱 안 장소(글이 쌓인 곳) — 주소처럼 생긴 이름은 제외
  const names={};
  S.visiblePosts().forEach(p=>{ const nm=(p.place||'').trim(); if(!nm||_isAddrName(nm)) return; const key=nm.replace(/\s+/g,'').toLowerCase(); if(!key.includes(qn)) return; (names[key]=names[key]||{name:nm,lat:0,lng:0,n:0,placeId:p.placeId||null}); names[key].n++; names[key].lat+=p.lat; names[key].lng+=p.lng; });
  Object.values(names).sort((a,b)=>b.n-a.n).slice(0,4).forEach(o=>items.push({type:'place', name:o.name, lat:o.lat/o.n, lng:o.lng/o.n, placeId:o.placeId, sub:'', em:'📍', inApp:true}));
  return items;
}
// 글에 적힌 말로 찾은 장소(12-27 사용자와 정함 — '붕어빵'을 치면 붕어빵 글이 있는데도 카페·편의점만 나왔다).
//  검색의 층은 그대로 장소·사람 둘이다: 글을 따로 보여 주지 않고, 그 말이 적힌 글이 있는 '장소'를 보여 주고 이름 아래에 그 글을 한 줄 적는다.
//  내 위치 30km 안, 장소마다 가장 새 글 하나, 가까운 순 3곳. 지역 이름·카페·맛집을 쳤을 때와 장소 이름에 이미 그 말이 있는 곳은 뺀다(장소 줄이 맡음).
function _textAcItems(q){
  const qn=_nz(q); if(qn.length<2 || /^@/.test(q) || /(카페|맛집)\s*$/.test(q) || _regionPt[_regionOf(q)]) return [];
  const now=Date.now(), m=new Map();
  S.visiblePosts().forEach(p=>{
    if(p.area || !_validLatLng(p.lat,p.lng) || (p.kind==='moment'&&(now-p.ts)>DAY)) return;
    if(!_nz(p.txt).includes(qn) || _nz(p.place).includes(qn)) return;
    const d=LOC?dist(LOC.lat,LOC.lng,p.lat,p.lng):0; if(d>30000) return;
    const k=p.place?_nz(p.place):p.lat.toFixed(4)+','+p.lng.toFixed(4), o=m.get(k);
    if(!o || p.ts>o.p.ts) m.set(k,{p,d});
  });
  let un=0;   // 이름 없는 자리는 하나만(같은 '○○동 근처' 줄이 여러 개 보이지 않게)
  return [...m.values()].sort((a,b)=>a.d-b.d).filter(x=>x.p.place||!un++).slice(0,3).map(({p})=>{
    const t=(p.txt||'').replace(/\s+/g,' ').trim(), at=t.toLowerCase().indexOf(q.trim().toLowerCase()), st=at>12?at-8:0;
    const it={type:'place', name:p.place||'지도에 찍은 자리', lat:p.lat, lng:p.lng, placeId:p.placeId||null, em:'📍', byText:p.id, dist:_distTxt(p.lat,p.lng), sub:`“${st?'…':''}${t.slice(st,st+40)}${t.length>st+40?'…':''}”`};
    if(!p.place){ it.spot=true; it.r=SPOT_BUB_M; _dongName(p.lat,p.lng,nm=>{ if(!nm) return; it.name=nm+' 근처'; const i=_srchAcItems.indexOf(it), b=i>=0&&document.querySelectorAll('#srchAc .sac-item')[i]; if(b) b.querySelector('b').textContent=it.name; }); }
    return it; });
}
// 친 말이 이름에 있는 장소 3곳까지 → 글에 그 말이 적힌 장소 → 나머지 장소
function _withTextRows(q, rows){
  const tx=_textAcItems(q); if(!tx.length) return rows;
  const qn=_nz(q), hit=rows.filter(r=>_nz(r.name).includes(qn)).slice(0,3), names=new Set(hit.concat(tx).map(r=>_nz(r.name)));
  return hit.concat(tx, rows.filter(r=>!names.has(_nz(r.name))));
}
// 장소의 앱 활동: 그 장소 글 가운데 최근 7일 글 수, 그리고 🔥 범위 안인지. 자동완성 오른쪽 '+N'으로 표시(끌림 먼저).
//  세는 기준은 장소 화면과 같다(`_postsAtPlace`) — 12-27 밤 점검: 예전엔 150m 안 아무 글이나 세어서,
//  목록의 '+2'를 보고 들어간 장소 화면이 '게시물 0개'였다(숫자를 보고 눌렀는데 가 보니 없음).
function _acActivity(it){
  if(!it || !_validLatLng(it.lat,it.lng)) return {n:0,hot:false};
  const since=Date.now()-7*DAY;
  let n=0; try{ n=_postsAtPlace({name:it.name||'', lat:+it.lat, lng:+it.lng, placeId:it.placeId||null, r:it.r||0}).filter(p=>p.ts>=since).length; }catch(e){}
  const hot=_computeTrending().some(g=>dist(g.lat,g.lng,it.lat,it.lng)<=(g.radius||HOT_RANGE_M));
  return {n,hot};
}
// 카카오 결과 거르기 — 대표 장소(역·관광명소·문화시설·지명·거리·공원·시장) 위주. 카페·맛집을 쳤을 때만 카페·음식점.
const _AC_AREA_NAME=/테마거리|거리,골목|먹자골목|카페거리|지명|행정/;   // 이름이 같은 대표 장소가 '지역'인 경우(가로수길·경리단길) — 공원·건물·명소는 아님
const _AC_KEEP_CODES=new Set(['SW8','AT4','CT1']);
const _AC_KEEP_NAME=/지하철|전철|기차역|여행|관광|명소|거리,골목|공원|시장|지명|행정|해수욕장|(^|[\s,>])(산|섬)($|[\s,>])|광장|대학교|백화점|쇼핑몰|테마파크/;   // '산·섬'은 분류 낱말일 때만('수산물판매'의 산 X)
function _acKeepKakao(p, cat){
  if(cat==='카페') return p.category_group_code==='CE7';
  if(cat==='맛집') return p.category_group_code==='FD6';
  if(/카지노|숙박|모텔|호텔|부동산|병원|의원/.test(p.category_name||'')) return false;
  return _AC_KEEP_CODES.has(p.category_group_code) || _AC_KEEP_NAME.test(p.category_name||'');
}
const _shortAddr=a=>(a||'').split(/\s+/).slice(0,2).join(' ');
// ③ 카카오 장소 자동완성 — 위치 제한 없이 정확도(유명도) 순, 거른 뒤 로컬 항목 뒤에. 활동 있는 곳이 위로, 전체 10줄.
// ── 장소 찾기 엔진은 하나 ── 검색 탭·핀 글쓰기 위치 검색·"지도에서 변경"·"내 위치 직접 고르기"가 모두 같은 결과를 쓴다.
// 카카오 원본 받기(지역명이면 'OO역'을 맨 앞에) + 지역 확인(_markRegion) + 캐시
const _nz=x=>(x||'').replace(/\s+/g,'').toLowerCase();
// 내 위치에서 거리 글자(검색 결과 오른쪽) — 위치를 모르면 빈칸
function _distTxt(lat,lng){ if(!LOC||!_validLatLng(lat,lng)) return ''; const m=dist(LOC.lat,LOC.lng,lat,lng); return m>=100000?Math.round(m/1000)+'km':fmtDist(m); }
// 친 글자와 맞는 부분만 굵게(네이버·카카오처럼). 띄어쓰기는 무시하고 맞춘다.
function _hl(name, q){
  name=name||''; const qn=_nz(q); if(!qn) return esc(name);
  const chars=[...name], map=[]; let flat='';
  chars.forEach((c,i)=>{ if(!/\s/.test(c)){ map.push(i); flat+=c.toLowerCase(); } });
  const on=new Array(chars.length).fill(false);
  const mark=w=>{ const k=flat.indexOf(w); if(k<0) return; for(let j=map[k]; j<=map[k+w.length-1]; j++) on[j]=true; };
  if(flat.includes(qn)) mark(qn);
  else (q||'').trim().split(/\s+/).map(w=>w.toLowerCase()).filter(w=>w.length>=2||/[가-힣]/.test(w)).forEach(mark);   // 통째로 없으면 띄어 쓴 낱말마다(영어 한 글자는 빼고)
  // 원래 이름에서 칸을 정한 뒤 조각마다 따로 이스케이프(태그·&amp; 같은 글자가 섞이지 않게)
  let out='', cur=null, buf='';
  chars.forEach((c,i)=>{ if(on[i]!==cur){ if(buf) out+=cur?'<em class="hl">'+esc(buf)+'</em>':esc(buf); buf=''; cur=on[i]; } buf+=c; });
  if(buf) out+=cur?'<em class="hl">'+esc(buf)+'</em>':esc(buf);
  return out;
}
const _locKey=()=>LOC?(LOC.lat.toFixed(2)+','+LOC.lng.toFixed(2)):'';
function _fetchKakaoPlaces(q, cb0){
  const cb=l=>_aptResolve(l,cb0);   // 아파트 동 → 단지 이름으로
  const _c=_srchKakaoCache[q]; if(_c && (!_c._lk || _c._lk===_locKey())){ cb(_c); return; }   // 내 근처 결과는 위치가 바뀌면 다시 찾는다
  const catM=q.match(/(카페|맛집)\s*$/), cat=catM?catM[1]:null;
  _whenKakao(()=>{
    try{
      if(!(kakao.maps&&kakao.maps.services)){ cb([]); return; }
      const ps=new kakao.maps.services.Places();
      // 네이버·카카오 지도처럼 늘 내 위치를 기준으로 '정확도순'(12-27 사용자 — '편의점'을 치면 전국 아무 데나 나왔다).
      //  지역 이름(강남·부평)은 그래도 그 지역 장소가 나오고, 가게·업종 이름은 내 근처가 먼저 나온다.
      const opts=LOC?{location:kll(LOC.lat,LOC.lng), size:15}:{size:15};
      const OK=kakao.maps.services.Status.OK, base=q.replace(/(카페|맛집)\s*$/,'').trim();
      const on=(data,status,pg)=>{
        const d=(status===OK&&data)?data:[];
        // 한 번에 15개뿐 — 첫 쪽으로 먼저 보여 주고, 다음 쪽(최대 3쪽 = 45개)을 이어 받아 뒤에 붙여 한 번 더 넘긴다(12-27 사용자 — '다 나타나야지')
        const more=(head)=>{ if(!(pg && pg.hasNextPage)){ return; } let n=1, extra=[];
          const go=()=>{ ps.keywordSearch(q,(d2,st2,pg2)=>{ n++; if(st2===OK&&d2) extra=extra.concat(d2);
              if(pg2 && pg2.hasNextPage && n<3) { pg=pg2; go(); return; }
              const all=head.concat(extra.filter(p=>!head.some(x=>x.id===p.id))); if(head._lk) all._lk=head._lk; _srchKakaoCache[q]=all; cb(all); },
            Object.assign({},opts,{page:n+1})); };
          go(); };
        const done=(list)=>{ _srchKakaoCache[q]=list; cb(list); more(list); };
        if(cat || /역$/.test(base)){ _markRegion(q,d,/역$/.test(base)?d.filter(p=>p.category_group_code==='SW8'):null); if(LOC) d._lk=_locKey(); done(d); return; }
        // 지역명만 쳤을 때: 'OO역'도 찾아 지하철역을 맨 앞에(네이버·카카오처럼 '강남 → 강남역')
        ps.keywordSearch(base+'역',(d2,st2)=>{ const bn=base.replace(/\s+/g,'');
          // 그 이름으로 시작하는 역만(12-27 밤 점검 — '원적산공원'·'청천동'을 치면 이름이 다른 근처 역(산곡역·갈산역)이 맨 위에 떴다)
          const st=((st2===OK&&d2)?d2:[]).filter(p=>p.category_group_code==='SW8' && (p.place_name||'').replace(/\s+/g,'').startsWith(bn)).slice(0,2);
          const all=st.concat(d.filter(p=>!st.some(x=>x.id===p.id))); _markRegion(q,d,st); if(LOC) all._lk=_locKey();
          _regionByAddr(q, ()=>done(all));   // 장소 결과로는 지역인지 못 알아봤을 때 한 번 더(주소 찾기)
        },{size:5});
      };
      // 동네에서 줄여 부르는 이름(부평역에서 '문화의거리')은 정확도순이면 먼 곳만 나온다(1-2 사용자 시험 — 여덟 줄 다 울산 316km).
      //  첫 결과가 모두 30km 밖이면 20km 안에서 한 번 더 찾아, 친 말로 끝나는 곳(부평문화의거리)만 맨 앞에. '해운대'처럼 먼 곳을 찾은 말에 '해운대국밥 부평점'이 앞서지 않게
      ps.keywordSearch(q,(data,status,pg)=>{
        const d0=(status===OK&&data)?data:[], nn=s=>(s||'').replace(/\s+/g,''), far=p=>dist(LOC.lat,LOC.lng,+p.y,+p.x)>30000;
        if(!LOC || cat || !d0.length || !d0.every(far)){ on(data,status,pg); return; }
        ps.keywordSearch(q,(d2,s2)=>{ const nr=((s2===OK&&d2)?d2:[]).filter(p=>nn(p.place_name).endsWith(nn(q))).slice(0,3);
          on(nr.concat(d0.filter(p=>!nr.some(x=>x.id===p.id))),status,pg); },{location:kll(LOC.lat,LOC.lng),radius:20000,size:15});
      }, opts);
    }catch(e){ cb([]); }
  });
}
// 장소 줄 만들기 — 앱 안 장소 + 카카오 장소, 같은 이름은 하나로, 역 먼저 → 앱 활동 있는 곳 먼저
function _placeRows(q, data){
  const catM=q.match(/(카페|맛집)\s*$/), cat=catM?catM[1]:null;
  const loc=_localAcItems(q).filter(i=>i.type==='place');
  // 지역 이름(강남·부평)을 쳤으면 대표 장소만 거르고, 가게·장소 이름(왕게수산)을 쳤으면 거르지 않고 그대로
  const isRegion=!!_regionPt[_regionOf(q)];
  const kk=(data||[]).filter(p=>((cat||isRegion)?_acKeepKakao(p,cat):true))
    .map(p=>({type:'place', name:p.place_name, lat:+p.y, lng:+p.x, placeId:p.id||null, cat:_placeCategory(p), address:p.road_address_name||p.address_name||'', url:p.place_url||null,
      sub:[_placeCategory(p), _shortAddr(p.address_name)].filter(Boolean).join(' · '), em:'📍', raw:p}));
  const dd=new Set();   // 같은 이름 중복 제거(앱 장소가 먼저 남음)
  const places=loc.concat(kk).filter(it=>{ const k=it.name.replace(/\s+/g,'').toLowerCase(); if(dd.has(k)) return false; dd.add(k); return true; });
  places.forEach((it,i)=>{ const a=_acActivity(it); it.act=a.n; it.hot=a.hot; it._i=i; it.dist=_distTxt(it.lat,it.lng); });
  const isSt=it=>/지하철|전철/.test(it.cat||'')?1:0;
  // '카페'·'맛집'만 쳤으면 멀리(10km 밖) 있는 앱 안 장소는 내 근처 가게들 뒤로(12-27 — 19.9km 떨어진 카페가 300m 앞 카페들보다 위에 떴다)
  const bareCat=!!cat && !_regionOf(q) && !!LOC, far=it=>(bareCat && it.inApp && dist(LOC.lat,LOC.lng,it.lat,it.lng)>10000)?1:0;
  places.sort((x,y)=>(far(x)-far(y)) || (isSt(y)-isSt(x)) || ((y.act>0)-(x.act>0)) || (x._i-y._i));
  return places;
}
// 위치를 정하는 화면용(핀 글쓰기·지도에서 변경·내 위치 고르기) — 검색 탭과 같은 장소 줄을 돌려준다
function _findPlaces(q, cb){
  let done=false, byTimer=false, shownN=-1; const fin=(d,qq,timer)=>{ if(done && !(byTimer && !timer) && !(d && d.length>shownN && !timer)) return; byTimer=!!timer && !done; done=true; const rows=_placeRows(qq||q,d).slice(0,45); shownN=(d||[]).length; rows.forEach(r=>r.hlq=qq||q); cb(rows); if(!timer) byTimer=false; };   // 다음 쪽이 오면 늘어난 목록으로 한 번 더   // 4초 안에 못 받아 앱 안 장소만 보였으면, 늦게 온 카카오 결과로 한 번 더 그린다
  _fetchKakaoPlaces(q, d=>{
    if(_placeRows(q,d).length) return fin(d);
    const alt=_looseQ(q); if(!alt) return fin(d);   // 없으면 한 번 더: 띄어쓰기 빼고 / 덜 친 마지막 글자 떼고
    _fetchKakaoPlaces(alt, d2=>fin(d2, alt));
  });
  setTimeout(()=>fin([],null,true), 4000);   // 카카오가 늦어도 앱 안 장소는 보이게
}
// 결과가 없을 때 다시 찾아볼 말: ① 띄어쓰기를 붙이거나(강남 역 → 강남역) ② 치는 중인 마지막 낱자·글자를 뗀다(왕게ㅅ → 왕게)
function _looseQ(q){
  const ns=q.replace(/\s+/g,''); if(ns!==q && ns.length>=2) return ns;
  let q2=q.replace(/[ㄱ-ㅎㅏ-ㅣ]+$/,'').trim();
  if(q2===q) q2=q.slice(0,-1).trim();   // 낱자가 없으면 덜 친 마지막 글자를 뗀다(스타벅 → 스타)
  return (q2 && q2!==q && q2.length>=1)?q2:null;
}
// ③ 검색 탭 자동완성 — 지역 줄(지역 피드·카페·맛집·축제) + 위의 장소 줄, 전체 10줄.
// 지역·축제·사람 줄 + 장소 줄(자동완성과 검색 결과 화면이 같이 쓴다). text = 글에 적힌 말로 찾은 장소도(자동완성만 — 결과 화면엔 게시물 칸이 따로 있다)
//  지금 하는(곧 하는) 축제와 같은 곳인 카카오 줄은 뺀다 — 위의 축제 줄 하나로(12-31 사용자: 그 줄로 들어가면 축제 정보가 없는 빈 장소 화면이었다). 축제가 끝나면 다시 보통 장소 줄로 나온다.
function _acRows(q,data,text){
  const pl=_placeRows(q,data);
  return _localAcItems(q).filter(i=>i.type==='region'||i.type==='fests'||i.type==='user').concat((text?_withTextRows(q,pl):pl).filter(r=>!(r.type==='place'&&_festOfPlace(r))));
}
function _kakaoAc(q){
  if(/^@/.test(q)){   // '@아이디' = 사람만(장소는 찾지 않는다)
    if(_srchQ!==q) return; const l=_peopleAcItems(q);
    if(!_srchPicked) _renderSrchAc(l); return; }
  const render=(data)=>{ if(_srchQ!==q || _srchPicked) return;   // 이미 골랐으면 늦게 온 결과로 목록을 다시 띄우지 않음
    let list=_acRows(q,data,true).slice(0,50);   // 10줄만 보이던 것을 받은 만큼 다(목록은 아래로 밀어 봄)
    // 결과가 없으면 한 번 더: 치는 중인 마지막 글자(낱자 'ㅅ'이나 덜 끝난 글자)를 떼고 찾아본다 — '왕게ㅅ' → '왕게'
    if(!list.length){ const q2=_looseQ(q); if(q2){ _fetchKakaoPlaces(q2, d2=>{ if(_srchQ!==q) return; const l2=_placeRows(q2,d2).slice(0,50); l2.forEach(r=>r.hlq=q2); _renderSrchAc(l2); }); return; } }
    _renderSrchAc(list); };
  _fetchKakaoPlaces(q, render);
  setTimeout(()=>{ if(_srchQ===q && !_srchKakaoCache[q]) render([]); }, 4000);   // 카카오 미로딩 시에도 로컬 항목은 보이게
}
let _srchAcItems=[];
// 자동완성 줄 = 추천 낱말(12-31 21:33 사용자 결정 '나' — 줄을 누르면 바로 그곳이 열리고 엔터를 치면 결과 화면이 떠서 두 길이 달랐다).
//  어느 줄을 눌러도 그 이름으로 결과 화면(장소·게시물·계정)이 열린다 = 그 말을 치고 엔터를 누른 것과 같다.
//  그래서 줄에는 돋보기와 이름만(거리·분류·날짜·종류 그림 없음 — 그림이 있으면 바로 열릴 것처럼 보인다). 같은 이름은 한 줄.
function _acWord(it){
  if(!it || it.type==='clearRecent') return '';
  if(it.type==='q') return String(it.label||'').trim();
  if(it.type==='user') return '@'+String(it.name||it.label||'').replace(/^@+/,'').trim();
  if(!it.cat && (it.type==='region' || (it.type==='fests' && !it.one))) return String(it.region||it.label||'').replace(/\s*(둘러보기|지역 피드|축제·행사.*)$/,'').trim();
  if(it.spot || it.byText) return '';   // 글로 찾은 장소는 이름에 친 말이 없다 — 그 글은 결과 화면의 게시물 칸에서 나온다
  if(it.cat && it.region) return (it.region+' '+it.cat).trim();   // '춘천 카페'
  return String(it.label||it.name||'').trim();
}
function _acWords(items){
  const seen=new Set(), out=[];
  (items||[]).forEach(it=>{
    if(it.type==='clearRecent'){ out.push(it); return; }
    const w=_acWord(it), k=w.replace(/\s+/g,'').toLowerCase(); if(k.replace(/^@/,'').length<1 || seen.has(k)) return; seen.add(k);
    out.push({type:'q', label:w, em:'🔍', sub:'', act:0, _recent:!!it._recent});
  });
  return out.some(o=>o.type==='q') ? out : [];
}
function _renderSrchAc(items){
  if(_srchPicked){ _hideSrchAc(); return; }   // 이미 결과를 골랐으면 목록을 다시 띄우지 않음
  items=_acWords(items).slice(0,12);
  // 친 말이 든 이름이 하나도 없으면(없는 말·'붕어빵'처럼 글에만 있는 말) 친 말 그대로를 맨 위 줄로 — 누르면 엔터와 같다
  { const nq=String(_srchQ||'').replace(/\s+/g,'').toLowerCase();
    if(nq && !items.some(o=>o.type==='q' && o.label.replace(/\s+/g,'').toLowerCase().includes(nq))) { items.unshift({type:'q', label:_srchQ, em:'🔍', sub:'', act:0}); items=items.slice(0,12); } }
  _srchAcItems=items;
  const ac=document.getElementById('srchAc'); if(!ac) return;
  if(!items.length){ ac.style.display='block'; ac.innerHTML=`<div class="sac-empty">검색 결과가 없어요</div>`; return; }
  ac.style.display='block';
  ac.innerHTML=items.map((it,i)=>`<div class="sac-item${(it.type==='space'||it.type==='region'||(it.type==='fests'&&!it.one))?' space':''}" onclick="pickSrchAc(${i})">
      ${it.type==='user'?`<span class="sac-av" style="width:30px;height:30px;flex-shrink:0;display:flex;align-items:center;justify-content:center">${avHtml(it.uid,it.name,it.col,'s')}</span>`:`<span class="sac-em">${it.em}</span>`}
      <span class="sac-txt"><b>${it._recent?esc(it.label||it.name):_hl(it.label||it.name,(it.hlq||_srchQ).replace(/^@+/,''))}</b><small>${esc(it.sub||'')}</small></span>
      ${it._recent?`<button class="sac-del" onclick="event.stopPropagation();delRecentSearch(${i})" aria-label="이 검색 지우기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>`:`${it.act?`<span class="sac-act${it.hot?' hot':''}">+${it.act}</span>`:''}${it.type==='place'&&it.dist?`<span class="sac-dist">${it.dist}</span>`:''}`}</div>`).join('');
}
// 최근 검색 한 줄만 지우기(12-21 사용자 결정, 네이버·카카오처럼 줄마다 ✕)
function delRecentSearch(i){
  const it=_srchAcItems[i]; if(!it) return;
  S.s('recentSearch', S.g('recentSearch',[]).filter(r=>_acWord(r)!==it.label && r.label!==it.label));   // 같은 낱말로 보이는 옛 줄(장소·둘러보기)도 같이
  const rc=_recentAcItems(); if(rc.length) _renderSrchAc(rc); else _hideSrchAc();
  const inp=document.getElementById('srchInp'); if(inp){ try{ inp.focus(); }catch(e){} }
}
// 최근 검색(최대 8개) — 검색창을 비운 채 누르면 보여준다
function _saveRecentSearch(it){
  if(!it || it.type==='space') return;
  const pt=(it.type==='region'||it.type==='fests')?(_regionPt[it.region]||{}):{lat:it.lat,lng:it.lng};
  const rec={type:it.type, label:it.label||it.name, name:it.name||null, region:it.region||null, cat:it.cat||null, one:it.one||null, placeId:it.placeId||null, lat:pt.lat, lng:pt.lng, em:it.em||'📍', uid:it.uid||null, col:it.col||null};
  const list=S.g('recentSearch',[]).filter(r=>r.label!==rec.label); list.unshift(rec); S.s('recentSearch',list.slice(0,8));
}
function _recentAcItems(){
  const list=S.g('recentSearch',[]); if(!list.length) return [];
  return list.map(r=>Object.assign({},r,{sub:'최근 검색',_recent:true,act:0})).concat([{type:'clearRecent',label:'검색 기록 지우기',sub:'',em:'🗑️',act:0}]);
}
function pickSrchAc(i){
  const it=_srchAcItems[i]; if(!it) return;
  if(it.type==='q'){   // 추천 낱말·최근 검색한 말 → 결과 화면. 뒤로 = 치던 말과 이 목록 그대로(누른 낱말로 바뀌지 않게)
    let typed=''; try{ typed=document.getElementById('srchInp').value||''; }catch(e){} const items=_srchAcItems.slice();
    _srOpen(it.label);
    if(typed.trim() && typeof _srRes!=='undefined' && _srRes && _srRes.back){ _srRes.qs=it.label; _srRes.back={q:typed,items}; _srchBackList=_srRes.back; }
    return; }
  if(it.type==='clearRecent'){ S.s('recentSearch',[]); _hideSrchAc(); return; }
  if(it._recent && (it.type==='region'||it.type==='fests') && it.lat!=null) _regionPt[it.region]={lat:it.lat,lng:it.lng};
  _saveRecentSearch(it);
  _srchPicked=true;
  try{ document.getElementById('srchInp').blur(); }catch(e){}
  if(it.type==='user'){ openUserProf(it.uid,{uname:it.name||it.label,col:it.col||'c0'}); return; }   /* 사람: 목록은 그대로 두고 그 사람 프로필을 위에 연다(뒤로 = 이 목록) */
  if(it.type==='fests' && it.one){ const ev=_festSearchPool().find(e=>e.id===it.one); if(ev) _srchOpenFest(ev,true); else toast('끝난 축제예요'); return; }   /* 축제: 목록은 그대로 두고 축제 화면으로(뒤로 = 이 목록) */
  if(!['space','region','fests'].includes(it.type)){ openSearchPlace(it); return; }   /* 장소: 목록은 그대로 두고 장소 화면을 위에 연다(뒤로 = 이 목록) */
  try{ _srchBackList={q:document.getElementById('srchInp').value||'', items:_srchAcItems.slice()}; }catch(e){ _srchBackList=null; }   // 뒤로 오면 이 목록 그대로
  _hideSrchAc();
  if(it.type==='space'){ _openSpaceResults(it); return; }
  if(it.type==='region'){ _openRegionFeed(it); return; }
  if(it.type==='fests'){ _openRegionFeed(Object.assign({},it,{cat:null,mode:it.one?'fest':null})); return; }   // 축제 하나는 그 축제만, 옛 '○○ 축제·행사·명소·핫플' 최근 검색은 둘러보기로
  openSearchPlace(it);
}
// 지역 검색 확정 → 지역 중심을 카카오로 찾아 홈 같은 지역 피드를 연다
function _openRegionFeed(it){
  // 지역 범위는 홈과 같은 100m/1km/10km. 처음 범위는 어느 지역이든 10km(12-22 사용자 결정 — 예전 '동·역은 1km'는 없앰).
  const r0=10000;
  const open=c=>_renderSearchRegion({name:it.region, lat:c.lat, lng:c.lng, cat:it.cat||null, radius:r0, key:'rg:'+it.region, mode:it.mode||null, one:it.one||null});
  if(it.one){ const ev=_festSearchPool().find(e=>e.id===it.one); if(ev){ open({lat:ev.lat,lng:ev.lng}); return; } }
  const c=_regionPt[it.region];
  if(!c){ toast('찾는 지역이 없어요'); return; }   // 없는 지역이면 내 위치 글을 그 이름으로 보여주지 않는다
  open(c);
}
let _srchPicked=false;
// 그 장소가 지금 하는(곧 하는) 축제 자체인가 — 이름이 축제 이름과 같고(띄어쓰기 무시) 2km 안. '○○축제 주차장'·'매표소'는 아니다. 끝난 축제는 목록에 없으니 저절로 보통 장소가 된다.
// 그 장소가 직접 고른 명소(모두의 명소) 자체인가 — 검색·글의 위치 글자·저장으로 열어도 명소 묶음의 [게시물 더보기]와 같은 곳으로 알아보게(12-31 점검 ⑮:
//  명소 이름을 검색해 들어가면 해돋이 핀도 없고 `게시물 0개`인 보통 장소 화면이었다). 이름이 같거나, 카카오 이름의 낱말이 모두 명소 이름 안에 있거나(`모산재` ⊂ `황매산 모산재`),
//  카카오 이름이 명소 이름으로 끝날 때(`서대문 홍제폭포`) + 그 명소 반경 안. `○○공원 주차장` 같은 딸린 시설은 아니다.
// 검색이 아는 축제 = 지금 하는·30일 안에 시작하는 축제 + 더 먼 축제(_evtFar). 홈·둘러보기는 앞의 것만 쓴다.
function _festSearchPool(){ const a=(_evtSrc&&_evtSrc.length)?_evtSrc:(typeof _EVENTS_DEMO!=='undefined'?_EVENTS_DEMO:EVENTS); return (a||[]).concat(typeof _evtFar!=='undefined'?_evtFar:[]); }
// 축제를 검색에서 여는 길은 하나(12-31 사용자 '추천대로' — 같은 것 = 하나): 축제 묶음의 [더보기]와 같은 축제 화면([글쓰기][홈페이지][정보 더보기]). 뒤로 = 치던 목록 그대로.
function _srchOpenFest(ev, keep){
  if(!ev) return;
  if(!(CURTAB==='search' && _srchRegion)){ _openRegionFeed({type:'fests',region:ev.title,one:ev.id,cat:null,mode:'fest'}); return; }   // 검색 첫 화면이 아직 없을 때(내 위치를 모름)만 옛 화면
  let b=null; try{ if(keep) b={q:document.getElementById('srchInp').value||'', items:_srchAcItems.slice()}; }catch(e){}
  const n0=_backStack.length; _srchBackList=null; _hideSrchAc();
  openFest(ev.id);
  const hook=()=>{ const t=_backStack[_backStack.length-1]; if(!b || !t || t.type!=='screen' || t._fl || _backStack.length<=n0) return false;
    const f=t.close; t._fl=1; t.close=()=>{ try{ f&&f(); }catch(e){} _srchRestoreList(b); }; return true; };
  if(!hook()) setTimeout(hook,350);
}
function _t100Of(pl){
  if(!pl||pl.spot||!_validLatLng(pl.lat,pl.lng)||typeof TOUR100==='undefined') return null;
  const nz=x=>String(x||'').replace(/\s+/g,'').toLowerCase(), n=nz(pl.name); if(n.length<3) return null;
  const toks=String(pl.name||'').toLowerCase().split(/\s+/).filter(Boolean);
  return TOUR100.find(e=>{ const en=nz(e.n); if(!en) return false;
    if(dist(pl.lat,pl.lng,e.lat,e.lng)>Math.max(e.r||0,600)) return false;
    return n===en || n.endsWith(en) || (n.length>=en.length*0.4 && toks.every(t=>en.includes(t))); })||null;
}
function _festOfPlace(pl){
  if(!pl||!_validLatLng(pl.lat,pl.lng)) return null;
  const nz=x=>String(x||'').replace(/^\s*(?:(?:19|20)\d\d\s*년?|제?\s*\d+\s*회)\s*/,'').replace(/\s+/g,'').toLowerCase(), n=nz(pl.name||pl.label); if(n.length<3) return null;   // '2026 서울빛초롱축제'·'제12회 ○○축제'도 같은 축제
  const src=_festSearchPool();
  return (src||[]).find(ev=>(ev.dday!=null||ev.typeId==='15') && nz(ev.title)===n && _validLatLng(ev.lat,ev.lng) && dist(pl.lat,pl.lng,ev.lat,ev.lng)<=2000)||null;
}
// 키보드의 [검색] = 결과 화면(장소·게시물·계정, js/15b-results.js). 앱이 하나를 대신 골라 열지 않는다(12-31 20:35 사용자)
function searchSubmit(){ clearTimeout(_srchAcT); const i=document.getElementById('srchInp'); _srOpen(i?i.value:_srchQ); }
// ── 지역 피드(검색 탭 안) ── 지도 240px(위, 고정) + 그 지역의 홈 같은 피드(게시물·🔥·🎪·⭐). 탭 이동 없음.
let _srchRegion=null, _srchRegionPin='';
function _srchEnsureHist(){ if(!_srchPlaceHist){ _srchPlaceHist=true; pushScreen(()=>{ _srchPlaceHist=false; if(_srchRegion||document.getElementById('s-search').classList.contains('has-place')){ const b=_srchBackList; clearSearch(true); if(b) _srchRestoreList(b); } }); } }
// 지역 피드(목록에서 고른 '○○ 지역 피드·카페·맛집·축제')에서 뒤로 오면 치던 검색어와 목록을 그대로 다시 보여 준다
//  (12-27 밤 점검 — 장소 화면은 뒤로 오면 목록이 남는데 지역 피드만 검색창이 비고 목록이 사라져, 옆 줄(○○ 카페)을 보려면 다시 쳐야 했다).
//  키보드는 띄우지 않는다(입력칸은 사람이 직접 누를 때만).
let _srchBackList=null;
function _srchRestoreList(b){
  _srchBackList=null;
  const inp=document.getElementById('srchInp'); if(!inp || !b) return;
  inp.value=b.q||''; _srchQ=(b.q||'').trim(); _srchPicked=false;
  const x=document.getElementById('srchClear'); if(x) x.style.display=_srchQ?'inline-flex':'none';
  const hint=document.getElementById('srchHint'); if(hint) hint.style.display=_srchQ?'none':'block';
  if(b.items && b.items.length) _renderSrchAc(b.items); else if(_srchQ) _kakaoAc(_srchQ);
}
// 지역 피드 범위(12-21 사용자 결정): 지도 설정 창에서 1km/3km/10km, 기본 3km. 지도에 범위 원.
const REGION_R_OPTS=RADIUS_OPTS;   // 홈과 같은 100m/1km/10km(12-21 사용자 결정)
let _srchRCircle=null, _srchOvOn=false;
// 지역 피드 맨 위(지역 머리가 지도 아래에 보이는 동안)·글이 없을 때는 지도가 정한 범위 전체 + 범위 원(12-22 사용자: '지역 피드면 설정한 반경을 지도로 우선 보여주자').
//  글로 내려가면 홈처럼 보는 글을 따라가고 원은 사라진다.
// 지도 넓이를 직접 셈한다(12-27 고장 수정: 카카오의 setBounds에 맡겼더니 지도 칸이 낮을 때 10km 원이 손톱만 하게, 서해까지 보일 만큼 멀어졌다).
//  카카오 지도는 단계마다 1px = 0.25×2^단계 m. 검색창에 가린 위쪽(top)은 빼고 셈하고, 가운데도 '보이는 곳'의 가운데로 맞춘다.
const _lvMpp=l=>0.25*Math.pow(2,l);
function _srchMapView(){
  const el=_SM&&_SM.el, bar=document.getElementById('srchBar'), wrap=document.getElementById('srchMapWrap');
  const w=el?el.offsetWidth:0, h=el?el.offsetHeight:0;
  const top=bar&&wrap?Math.max(0,bar.getBoundingClientRect().bottom-wrap.getBoundingClientRect().top)+6:60;
  return {w,h,top,bot:8};
}
function _srchLook(rg, lv, V){   // rg 자리가 검색창 아래 보이는 곳의 가운데에 오게
  srchMapObj.setLevel(lv); srchMapObj.setCenter(kll(rg.lat+(V.top-V.bot)/2*_lvMpp(lv)/111320, rg.lng));
}
// 범위 원이 검색창에 가리지 않고 다 보이게 맞춘다(지역 피드 맨 위, 범위를 고르는 동안). '내 주변'은 범위를 고르는 동안에만 — 평소엔 가깝게(_srchFitNear).
function _srchFitRange(rg, again){
  try{
    const V=_srchMapView(), base=_rangeLevel(rg.radius||1000);
    if((!V.w||!V.h) && !again){ srchMapObj.setLevel(base); srchMapObj.setCenter(kll(rg.lat,rg.lng)); setTimeout(()=>{ if(_srchRegion===rg && _srchOvOn) _srchFitRange(rg,true); },150); return; }   // 화면이 막 바뀌는 중이라 크기가 0이면 조금 뒤에 다시
    try{ _SM.map.relayout(); }catch(_){ }
    if(rg.me && !_mapOptEditing('srch')){ _srchFitNear(rg,V); return; }
    const room=Math.min(V.w-16, V.h-V.top-V.bot); let lv=1;
    while(lv<base+1 && 2*(rg.radius||1000)/_lvMpp(lv)>room) lv++;
    _srchLook(rg, lv, V);
  }catch(e){}
}
// 검색 첫 화면 '내 주변'(12-27 사용자: '지도가 너무 광범위하게 표시된다'): 동네가 보이게 가깝게 시작하고(6단계 = 가로 6km쯤),
//  명소·축제·뜨는 곳 핀이 3곳도 안 보일 때만 한 단계씩(8단계까지) 물러난다. 더 넓게는 손으로.
function _srchFitNear(rg, V){
  const base=_rangeLevel(rg.radius||1000), lo=Math.min(6,base), hi=Math.min(8,base);
  const seen=lv=>{ const m=_lvMpp(lv), x=(V.w/2-20)*m, y=((V.h-V.top-V.bot)/2)*m, k=Math.cos(rg.lat*Math.PI/180)*111320;
    return _srchRgPts.filter(g=>Math.abs(g.lng-rg.lng)*k<=x && Math.abs(g.lat-rg.lat)*111320<=y).length; };
  let best=lo, n=-1;
  for(let l=lo;l<=hi;l++){ const c=seen(l); if(c>n){ best=l; n=c; } if(c>=3) break; }
  _srchLook(rg, best, V);
}
function _srchRgOverview(){
  const h=document.getElementById('rgHead'), wrap=document.getElementById('srchMapWrap');
  if(!h||h.style.display==='none'||!wrap) return false;
  return h.getBoundingClientRect().bottom > wrap.getBoundingClientRect().bottom+4;
}
function _srchDrawRegionCircle(rg){
  if(_srchRCircle){ try{ _srchRCircle.setMap(null); }catch(e){} _srchRCircle=null; }
  if(rg && !_mapOptEditing('srch') && !_srchOvOn) return;   // 지역 피드 맨 위(_srchOvOn)도 · 12-22 사용자: 범위 원은 범위를 고르는 동안(지도 설정 창이 열림)에만
  if(rg && rg.me && !_mapOptEditing('srch')) return;   // '내 주변'은 가깝게 보여 주므로 원은 범위를 고르는 동안에만
  if(!rg || !srchMapObj || rg.one || !(window.kakao&&kakao.maps&&kakao.maps.Circle)) return;
  _srchRCircle=new kakao.maps.Circle({ center:kll(rg.lat,rg.lng), radius:rg.radius||1000,
    strokeWeight:1.5, strokeColor:RANGE_COL, strokeOpacity:.75, strokeStyle:'solid', fillColor:RANGE_COL, fillOpacity:.10 });
  _srchRCircle.setMap(srchMapObj);
}
function setRegionRadius(v){
  const rg=_srchRegion; if(!rg) return;
  if(rg.me) S.s('srchNearR',v);   // 검색 첫 화면(내 주변)의 범위는 기기에 기억
  rg.radius=v; _renderSearchRegion(rg);
}
// '직접' 칸: 숫자로 범위 정하기. '3' 또는 '3km' = 3km, '500m' = 500m. 100m~50km.
function _parseRadius(t){
  t=String(t||'').replace(/\s/g,'').replace(/,/g,'').toLowerCase(); if(!t) return null;
  const m=t.match(/^(\d+(?:\.\d+)?)(km|킬로|키로|킬로미터|m|미터)?$/); if(!m) return NaN;
  let v=parseFloat(m[1]); const u=m[2]||'';
  v = (u==='m'||u==='미터') ? v : v*1000;
  return Math.round(v);
}
// 숫자 넣는 창 하나 — 홈 '내 주변 반경'·검색 '이 지역 범위'·설정 '위치 반경'의 [직접]이 같이 쓴다(12-27). 정한 값(m)이나 null(취소·잘못 넣음)
async function _askRadius(cur){
  cur=cur||1000;
  const t=await uiAsk('범위를 숫자로 넣어 주세요\n(예: 3 → 3km, 500m → 500m)',{input:String(cur>=1000?cur/1000:cur+'m'), placeholder:'예: 3', ok:'적용', inputmode:'decimal'});
  if(t===null) return null;
  const v=_parseRadius(t);
  if(v===null) return null;
  if(!(v>0)){ toast('숫자로 넣어 주세요 (예: 3 또는 500m)'); return null; }
  if(v<RADIUS_MIN||v>RADIUS_MAX){ toast('100m에서 50km 사이로 넣어 주세요'); return null; }
  return v;
}
async function askRegionRadius(){
  const rg=_srchRegion; if(!rg) return;
  const v=await _askRadius(rg.radius); if(v===null) return;
  setRegionRadius(v); _renderMapOpt();
}
async function askHomeRadius(){
  const v=await _askRadius(RADIUS); if(v===null) return;
  setRadius(v); _renderMapOpt();
}
// `○○ 축제·행사·명소·핫플` 끝의 [○○ 지역 피드] — 같은 지역·같은 범위의 지역 피드로 바꾼다
function _srchOpenRegionFeed(){
  const rg=_srchRegion; if(!rg) return;
  _renderSearchRegion(Object.assign({},rg,{mode:null,one:null,cat:null}));
  try{ const sc=document.getElementById('s-search'); if(sc) sc.scrollTop=0; }catch(e){}
}
function _renderSearchRegion(rg){
  // 묶음의 [더보기]로 들어간 채 다른 지역을 고르면 그 더보기 기록을 먼저 걷는다(안 그러면 뒤로가기가 한 번 헛돈다)
  if(_srchSubOpen() && _srchRegion!==rg && !rg.me && _backStack.length && _backStack[_backStack.length-1].srchSub){ _backStack.pop(); _srchSubUI(null); _histDrop(1,()=>_renderSearchRegion(rg)); return; }
  if(!rg.me) _srchEnsureHist();
  if(!rg.me && _srRes) pushScreen(_srStash(),{srchRes:1});   // 검색 결과에서 골랐으면 뒤로 = 보던 결과
  _srOff();
  _srchRegion=rg; _srchRegionPin=''; _srchSubG=null; _srchSubUI(null);
  const inp=document.getElementById('srchInp');
  if(!rg.me){ if(inp) inp.value=rg.name+(rg.cat?' '+rg.cat:''); document.getElementById('srchClear').style.display='inline-flex'; }
  _hideSrchAc(); try{ inp.blur(); }catch(e){}
  const scr=document.getElementById('s-search'); scr.classList.add('has-place'); scr.classList.toggle('near',!!rg.me); scr.scrollTop=0;
  const body=document.getElementById('srchBody');
  const _rgPosts=S.visiblePosts().filter(p=>!p.area&&_validLatLng(p.lat,p.lng)&&!(p.kind==='moment'&&(Date.now()-p.ts)>DAY)&&dist(rg.lat,rg.lng,p.lat,p.lng)<=(rg.radius||1000));
  body.innerHTML=_infoHead({id:'rgHead', plain:true, name:rg.name+(rg.cat?' '+rg.cat:''), sub:`지역 · 주변 ${fmtR(rg.radius||1000)}`,
    stats:{saves:0,shares:0,likes:_rgPosts.reduce((n,p)=>n+((p.likedBy||[]).length||p.likes||0),0)}, count:_rgPosts.length, ...(_placeMeta(_rgPosts)),
    // 지역도 장소처럼 핀마크·공유(12-22 사용자: '지역에서도 그 버튼은 있어야')
    ...(rg.me?{}:{saved:isPlaceSaved(_rgSaveObj(rg)), onSave:'toggleSaveRegion(this)', onShare:'shareRegion()'})})+`<div id="srchRegionFeed"></div>`;
  // 축제 하나(rg.one) = 축제 묶음의 [더보기]와 같은 축제 화면(12-31 사용자 — 검색 결과 화면의 축제 줄로 들어가면 옛 화면(이름·핀마크만 + 묶음)이 떴다).
  let oneG=null;
  if(rg.one){ try{ oneG=_computeFestivals(null,0,{id:rg.one,limit:1})[0]||null; }catch(e){} }
  if(oneG){
    _hotPlaceCache[oneG.key]=oneG; const h=document.getElementById('rgHead'); if(h) h.style.display='none';
    _srchSubG=oneG; _srchSubUI({type:'fest',g:oneG});
    const prev=_homeSub; _homeSub={type:'fest',g:oneG}; try{ _renderSubModeFeed(document.getElementById('srchRegionFeed')); } finally { _homeSub=prev; }
  } else _renderSearchRegionBody(rg, true);
  if(srchMapObj){ const fit=()=>{ srchMapObj.relayout(); srchMapObj.setLevel(oneG?_focusLevel():_rangeLevel(rg.radius||1000)); srchMapObj.setCenter(kll(oneG?oneG.lat:rg.lat,oneG?oneG.lng:rg.lng)); _srchRegionPin=''; _srchRegionFollow(); _srchDrawRegionCircle(oneG?null:rg); }; setTimeout(fit,150); setTimeout(fit,330); }
  _bindSrchRegionScroll();
}
// 지역 피드 안 🔥·🎪·⭐ '게시물 더보기' → 같은 검색 탭 안에서 그 범위 글만(뒤로 = 지역 피드)
function _srchSubUI(s){ _srchSubCur=s||null;
  const wrap=document.getElementById('srchMapWrap'); if(!wrap) return;
  ['srchModeLabel','srchBackBtn'].forEach(id=>{ const e=document.getElementById(id); if(e) e.remove(); });
  if(!s) return;
  const bar=document.getElementById('srchBar'), top=(bar?bar.offsetTop+bar.offsetHeight:58)+8;
  wrap.insertAdjacentHTML('beforeend',`<div class="home-mode-label" id="srchModeLabel" style="top:${top}px">${_subTagHtml(s.type)}${esc(s.g.name||'')}</div><button class="home-back-btn" id="srchBackBtn" style="top:${top}px" onclick="history.back()" title="뒤로" aria-label="뒤로">‹</button>`);
}
let _srchSubCur=null, _srchSubG=null;   // 지역 피드 안에서 들어간 묶음(축제·명소·핫플) — 지도가 그 자리를 보여 주고, 위에 뒤로 줄
function _srchEnterSub(type,key){
  const g=_hotPlaceCache[key]; if(!g||!_srchRegion) return;
  const rg=_srchRegion, scr0=document.getElementById('s-search'), y0=scr0.scrollTop, f0=document.getElementById('srchRegionFeed'), keep=_keepAdd(document.createElement('div'));
  if(f0) while(f0.firstChild) keep.appendChild(f0.firstChild);   // 보던 글 목록은 통째로 맡겨 두었다가 돌아오면 그대로(홈의 더보기와 같게 — 예전엔 다시 그려서 보던 자리가 아니었다)
  const was=_srchSubCur, wasG=_srchSubG;   // 더보기 안에서 또 더보기로 들어갔으면 뒤로 = 앞의 더보기
  pushScreen(()=>{ _srchSubG=was?wasG:null; _srchSubUI(was); const h=document.getElementById('rgHead'); if(h) h.style.display=was?'none':'';
    if(was && _srchRegion===rg){ const f=document.getElementById('srchRegionFeed'); if(f){ f.innerHTML=''; while(keep.firstChild) f.appendChild(keep.firstChild); scr0.scrollTop=y0; _feedSweep(); } _srchRegionPin=''; _srchRegionFollow(); return; }
    if(_srchRegion===rg){ const f=document.getElementById('srchRegionFeed'); if(f && keep.firstChild){ f.innerHTML=''; while(keep.firstChild) f.appendChild(keep.firstChild); scr0.scrollTop=y0; try{ _bunRefresh(key); }catch(e){} } else _renderSearchRegionBody(rg); if(srchMapObj){ srchMapObj.setLevel(_rangeLevel(rg.radius||1000)); srchMapObj.setCenter(kll(rg.lat,rg.lng)); _srchRegionPin=''; _srchRegionFollow(); _srchDrawRegionCircle(rg); } } }, {srchSub:1});
  const feed=document.getElementById('srchRegionFeed'); if(!feed) return;
  // 뒤로(12-21 고장 수정: 검색 지역 피드에서 축제 [더보기]로 들어가면 돌아갈 버튼이 없었다).
  //  홈의 더보기와 똑같이 — 지도 위 왼쪽 라벨(🎪 축제 · 이름) + 오른쪽 둥근 ‹ (12-22 사용자: '다른 뒤로가기와 동일하게'). 검색창 바로 아래.
  _srchSubG=type==='hot'?null:g;
  const head=document.getElementById('rgHead'); if(head) head.style.display='none';
  _srchSubUI({type,g});
  const prev=_homeSub; _homeSub={type,g}; try{ _renderSubModeFeed(feed); } finally { _homeSub=prev; }
  feed.querySelectorAll('.empty .ebtn').forEach(b=>{ if((b.getAttribute('onclick')||'').includes('homeExitSubMode')) b.setAttribute('onclick','history.back()'); });
  document.getElementById('s-search').scrollTop=0;
  _srchOvOn=false; _srchDrawRegionCircle(null);   // 지역 범위 원은 그 묶음을 보는 동안 치운다
  _srchRegionPin=''; _srchRegionFollow();
  // 글이 없으면 따라갈 글이 없으니 그 자리로 바로(핀 하나)
  if(_srchSubG && srchMapObj && !feed.querySelector('[data-pid]')){
    srchMapMarkers.forEach(m=>{ try{m.setMap(null);}catch(e){} }); srchMapMarkers.length=0; _drawMyLoc(srchMapObj, srchMapMarkers); _srchDrawMyMarks([]);
    srchMapMarkers.push(_placePin(srchMapObj,g.lat,g.lng,String(g.key||'').startsWith('fest:')?'festival':'pin',{active:true,title:esc(g.name||''),star:!!g.t100},7));
    srchMapObj.setLevel(_focusLevel()); srchMapObj.setCenter(kll(g.lat,g.lng));
  }
}
// 지역 피드 이어 붙이기: 카페·맛집·축제를 다 본 뒤 그 지역의 일반 피드(글·🔥·⭐ 묶음)가 이어서 나온다.
//  같은 목록 안에 바로 붙인다(지도가 보는 글을 따라가려면 #srchRegionFeed 바로 아래여야 함).
function _srchRegionContinue(feed, rg, o){
  const tmp=document.createElement('div');
  renderNewsFeed(tmp,{region:Object.assign({},rg,{cat:null,mode:null,one:null}), noEmpty:true, noFest:!!(o&&o.noFest), noSecs:!!(o&&o.noSecs), exclude:(o&&o.exclude)||null});
  if(!tmp.children.length) return;
  const h=document.createElement('div'); h.className='rg-more-h'; h.textContent=(o&&o.none)?`${rg.name} ${rg.cat} 글은 아직 없어요 · ${rg.name} 지역 피드`:`${rg.name} 지역 피드`;
  feed.appendChild(h);
  while(tmp.firstChild) feed.appendChild(tmp.firstChild);
}
// 검색 탭의 지역 화면은 모두 같은 규칙('내 주변'·'강남 둘러보기' 모두). 12-28 사용자 결정: 홈과 똑같이 섞는다 — 홈은 전국, 검색은 그 범위 안.
//  글 2~4개 뒤에 첫 묶음, 그다음은 글 2~6개마다 하나씩(_mixNewsItems), 아래로 끝없이. 글이 없으면 묶음만 나온다.
//  묶음은 축제 5 · 명소 8(쌓인 인기 명소 + 직접 고른 명소, 가까운 순) · 뜨는 곳 3까지. 고르는 일은 renderNewsFeed의 RG 갈래가 한다.
function _renderAreaBody(feed, rg){
  const R=rg.radius||10000;
  renderNewsFeed(feed,{region:Object.assign({},rg,{radius:R,cat:null,mode:null,one:null}), noEmpty:true});
  if(feed.children.length) return;
  const nr=RADIUS_OPTS.find(o=>o.v>R);
  feed.innerHTML=`<div class="empty"><div class="ei">${IC_EI_PIN}</div><h4>${rg.me?'내 주변':esc(rg.name)} ${fmtR(R)} 안에 아직 글이 없어요</h4><p>범위를 넓히거나<br>첫 글을 올려 보세요</p><div class="eacts">${nr?`<button class="ebtn" onclick="setRegionRadius(${nr.v})">${fmtR(nr.v)}로 넓히기</button>`:''}<button class="ebtn pri" onclick="goTab('post')">+ 첫 글 쓰기</button></div></div>`;
}
function _renderSearchRegionBody(rg, first){
  const feed=document.getElementById('srchRegionFeed'); if(!feed) return;
  if(rg.me || (!rg.cat && !rg.one)){ _renderAreaBody(feed, rg); }
  else if(rg.mode==='fest'){
    // 축제 모드(네이버 '강남역 맛집'처럼): 축제마다 🎪 섹션(헤더·기본정보·게시물 가로 넘기기)을 세로로 나열
    let list=_computeFestivals({lat:rg.lat,lng:rg.lng}, (rg.radius||10000)*1.5, {name:rg.one?'':rg.name, limit:12});   // 지역 피드와 같은 기준: 범위 근처(1.5배) + 주소가 그 지역인 축제(_festByName)
    if(rg.one){ const ev=_festSearchPool().find(e=>e.id===rg.one);
      list=ev?_computeFestivals(null, 0, {id:ev.id, limit:1}):[]; }
    feed.innerHTML='';
    // `○○ 축제·행사·명소·핫플` 줄(12-27 낮 사용자 결정): 그 지역의 🎪 축제 → ⭐ 명소 → 🔥 요새 뜨는 곳 묶음만 모아 보여 주고, 다 보면 그 지역 피드(묶음 없이 글만)가 이어진다.
    //  축제 하나만 보는 화면(rg.one)은 예전 그대로 그 축제 묶음 + 지역 피드.
    let pops=[], hots=[];
    if(!rg.one){
      const R=rg.radius||10000, inR=g=>dist(rg.lat,rg.lng,g.lat,g.lng)<=R, nearF=g=>list.some(f=>dist(f.lat,f.lng,g.lat,g.lng)<=300);
      try{ pops=_computeHotPlaces().filter(g=>inR(g)&&!nearF(g)).slice(0,3); }catch(e){}
      try{ pops=pops.concat(_t100Groups({lat:rg.lat,lng:rg.lng}, 4, R*1.5, g=>nearF(g)||pops.some(o=>dist(o.lat,o.lng,g.lat,g.lng)<=Math.max(g.r||0,300)), 0)); }catch(e){}
      try{ hots=_computeTrending().filter(g=>inR(g)&&!nearF(g)); }catch(e){}
      pops.concat(hots).forEach(g=>{ try{ g.posts=_feedArrange(g.posts||[], g.key, true); }catch(e){} });
    }
    if(!list.length && !pops.length && !hots.length){ feed.innerHTML=`<div class="empty"><div class="ei">🎪</div><h4>${esc(rg.name)} 근처에 ${rg.one?'다가오는 축제가':'축제·명소·핫플이 아직'} 없어요</h4><p>다른 지역 이름으로 찾아보세요</p><div class="eacts"><button class="ebtn" onclick="clearSearch()">‹ 돌아가기</button></div></div>`; }
    list.forEach(g=>feed.appendChild(_mkHotSection(g,'fest')));
    pops.forEach(g=>feed.appendChild(_mkHotSection(g,'popular')));
    hots.forEach(g=>feed.appendChild(_mkHotSection(g,'hot')));
    // 묶음 안에서 이미 보여 준 글(묶음마다 앞 8개)은 아래 지역 피드에 또 나오지 않게(12-27 낮 점검 — 대구: 축제 묶음의 글 5개가 바로 아래에 한 번 더 나왔다)
    const seen=new Set(); list.concat(pops,hots).forEach(g=>(g.posts||[]).slice(0,8).forEach(p=>seen.add(p.id)));
    // (12-27 밤 사용자 결정 '가') `○○ 축제·행사·명소·핫플`은 묶음만 보여 주고 끝난다 — 검색 첫 화면 `내 주변`과 같은 방식. 그 지역 글은 `○○ 지역 피드` 줄에서.
    //  축제 하나만 보는 화면(rg.one)만 예전처럼 아래에 그 지역 글이 이어진다.
    if(rg.one){ if(list.length) _srchRegionContinue(feed, rg, {noFest:true, exclude:seen}); }
    else if(list.length||pops.length||hots.length){
      const end=document.createElement('div'); end.className='feed-end empty';
      end.innerHTML=`<p>${esc(rg.name)} 축제·명소·핫플은 여기까지예요</p><div class="eacts"><button class="ebtn" onclick="_feedToTop(this)">맨 위로</button><button class="ebtn" onclick="_srchOpenRegionFeed()">${esc(rg.name)} 지역 피드</button></div>`;
      feed.appendChild(end);
    }
  } else if(rg.cat){
    // 카페·맛집(12-21 사용자 결정): 그 종류 글을 먼저 보여주고, 다 보면 그 지역 피드로 자연스럽게 이어진다
    const shown=renderNewsFeed(feed,{region:rg, noEmpty:true, noMore:true});   // 끝없이 내리기는 이어 붙는 지역 피드가 맡는다
    _srchRegionContinue(feed, rg, {exclude:shown, none:!(shown&&shown.size)});
  } else renderNewsFeed(feed,{region:rg});
  if(!first){ _srchRegionPin=''; _srchRegionFollow(); }
}
// 지역 피드 맨 위(범위 전체를 보여 주는 동안)에는 그 범위 안의 명소·축제·요새 뜨는 곳을 지도에 핀으로 다 보여 준다(12-27 사용자 '이거 좋다').
//  누르면 그 묶음의 [더보기]와 같은 화면. 글로 내려가면 예전처럼 보는 글 핀 하나.
let _srchRgPts=[];   // 지금 지도에 핀으로 보여 준 명소·축제·뜨는 곳
function _srchRgPins(rg){
  _srchRgPts=[];
  if(!rg || rg.one || !srchMapObj) return;
  const R=rg.radius||1000, C={lat:rg.lat,lng:rg.lng}, inR=g=>dist(C.lat,C.lng,g.lat,g.lng)<=R, used=[];
  const put=(g,type,kind,o,z)=>{ if(!inR(g) || used.some(u=>dist(u.lat,u.lng,g.lat,g.lng)<60)) return; used.push(g); _srchRgPts.push(g); _hotPlaceCache[g.key]=g;
    srchMapMarkers.push(_placePin(srchMapObj,g.lat,g.lng,kind,Object.assign({onclick:`homeEnterSubMode('${type}','${escJs(g.key)}')`,title:esc(g.name||'')},o),z)); };
  try{ _computeFestivals(C,R,{limit:30}).forEach(g=>put(g,'fest','festival',{},5)); }catch(e){}
  try{ _computeTrending().forEach(g=>put(g,'hot','pin',{hot:true},6)); }catch(e){}
  try{ _computeHotPlaces().forEach(g=>put(g,'popular','pin',{star:true},4)); }catch(e){}
  try{ _t100Groups(C,40,R,null,0).forEach(g=>put(g,'popular','pin',{star:true},4)); }catch(e){}
}
// 스크롤 → 지도가 지금 보는 카드/섹션 위치로(핀 1개)
function _srchRegionFollow(){
  if(!_srchRegion || !srchMapObj) return;
  if(_gripHold==='srch') return;   // 지도 크기를 바꾼 직후엔 보던 글 그대로
  const wrap=document.getElementById('srchMapWrap'), lim=wrap?wrap.getBoundingClientRect().bottom+30:0;
  const els=[...document.querySelectorAll('#srchRegionFeed > [data-lat]')];
  if(!_srchSubG && (!els.length || _srchRgOverview())){
    if(_srchRegionPin==='__ov') return; _srchRegionPin='__ov'; const rg=_srchRegion;
    srchMapMarkers.forEach(m=>{ try{m.setMap(null);}catch(e){} }); srchMapMarkers.length=0;
    if(_srchBubble){ try{ _srchBubble.setMap(null); }catch(e){} _srchBubble=null; }
    if(rg.one){   // 축제 하나를 찾아 들어온 화면: 범위 원 없이 그 축제 자리에 폭죽 핀, 동네가 보이게 가깝게(12-31 — 핀이 없고 지도가 멀었다)
      _drawMyLoc(srchMapObj, srchMapMarkers); _srchDrawMyMarks([{lat:rg.lat,lng:rg.lng,name:rg.name||'',placeId:null}]);
      srchMapMarkers.push(_placePin(srchMapObj,rg.lat,rg.lng,'festival',{active:true,title:esc(rg.name||'')},7));
      _srchOvOn=false; _srchDrawRegionCircle(null);
      try{ srchMapObj.relayout(); }catch(e){} srchMapObj.setLevel(_focusLevel()); srchMapObj.setCenter(kll(rg.lat,rg.lng)); return; }
    _drawMyLoc(srchMapObj, srchMapMarkers); _srchRgPins(rg); _srchDrawMyMarks(_srchRgPts.map(g=>({lat:g.lat,lng:g.lng,name:g.name||'',placeId:g.placeId||null})));
    // 맨 위에서도 바로 아래 보이는 첫 글의 핀은 지도에 있다(1-2 사용자 시험 — 아래는 부평공원 글인데 지도엔 해돋이 핀만 있었다)
    const fe=els[0], fp=fe&&fe.dataset.pid?S.posts().find(x=>x.id===fe.dataset.pid):null, fok=fp&&_validLatLng(fp.lat,fp.lng);
    if(fok) srchMapMarkers.push(_placePostPin(srchMapObj,fp,true,`openDetail('${fp.id}')`,7));
    _srchOvOn=true; _srchDrawRegionCircle(rg);
    _srchFitRange(rg);
    if(fok) for(let i=0;i<3 && srchMapObj.getLevel()<8;i++){ const b=srchMapObj.getBounds&&srchMapObj.getBounds(); if(!b || !b.contain || b.contain(kll(fp.lat,fp.lng))) break; srchMapObj.setLevel(srchMapObj.getLevel()+1); }
    return;
  }
  if(_srchOvOn){ _srchOvOn=false; if(!_mapOptEditing('srch')) _srchDrawRegionCircle(null); }
  const el=els.find(e=>e.getBoundingClientRect().bottom>lim) || els[0];
  if(!el){   // 더보기로 들어간 묶음에 글이 하나도 없어도 그 자리 핀은 그린다(12-31 점검 ⑮)
    const sg=_srchSubG; if(!sg||_srchRegionPin==='__sub:'+sg.key) return; _srchRegionPin='__sub:'+sg.key;
    srchMapMarkers.forEach(m=>{ try{m.setMap(null);}catch(e){} }); srchMapMarkers.length=0; if(_srchBubble){ try{ _srchBubble.setMap(null); }catch(e){} _srchBubble=null; }
    _drawMyLoc(srchMapObj, srchMapMarkers); _srchDrawMyMarks([{lat:sg.lat,lng:sg.lng,name:sg.name||'',placeId:sg.placeId||null}]);
    srchMapMarkers.push(_placePin(srchMapObj,sg.lat,sg.lng,String(sg.key||'').startsWith('fest:')?'festival':'pin',{active:true,title:esc(sg.name||''),star:!!sg.t100},6));
    if(srchMapObj.getLevel()>_focusLevel()) srchMapObj.setLevel(_focusLevel()); srchMapObj.panTo(kll(sg.lat,sg.lng)); return; }
  const k=(el.dataset.pid||el.dataset.hot||el.dataset.popular||'')+'';
  if(k===_srchRegionPin) return; _srchRegionPin=k;
  srchMapMarkers.forEach(m=>{ try{m.setMap(null);}catch(e){} }); srchMapMarkers.length=0;
  _drawMyLoc(srchMapObj, srchMapMarkers);
  const lat=+el.dataset.lat, lng=+el.dataset.lng; if(!_validLatLng(lat,lng)){ _srchDrawMyMarks([]); return; }
  const p=el.dataset.pid?S.posts().find(x=>x.id===el.dataset.pid):null;
  { const g0=p?null:_hotPlaceCache[el.dataset.hot||el.dataset.popular], mm=[{lat,lng,name:p?(p.place||''):((g0&&g0.name)||''),placeId:p?(p.placeId||null):((g0&&g0.placeId)||null)}];
    if(el.dataset.hot&&g0) (g0.posts||[]).slice(0,40).forEach(x=>mm.push({lat:x.lat,lng:x.lng,name:x.place||'',placeId:x.placeId||null}));
    if(_srchSubG) mm.push({lat:_srchSubG.lat,lng:_srchSubG.lng,name:_srchSubG.name||'',placeId:_srchSubG.placeId||null});
    _srchDrawMyMarks(mm); }
  if(p){ srchMapMarkers.push(_placePostPin(srchMapObj,p,true,`openDetail('${p.id}')`,7)); _srchBubble=_mapPostBubble(srchMapObj,p,_srchBubble); }
  else { if(_srchBubble){ try{ _srchBubble.setMap(null); }catch(e){} _srchBubble=null; }   // 앞 글의 말풍선을 지우고 핀도 꼭 그린다(12-29 — 말풍선이 있던 글 다음의 묶음은 핀이 없었다)
    const g=_hotPlaceCache[el.dataset.hot||el.dataset.popular]; srchMapMarkers.push(_placePin(srchMapObj,lat,lng,String(el.dataset.popular||'').startsWith('fest:')?'festival':'pin',{active:true,onclick:g?`homeEnterSubMode('${el.dataset.hot?'hot':String(g.key).startsWith('fest:')?'fest':'popular'}','${escJs(g.key)}')`:'',title:esc((g&&g.name)||''),hot:!!el.dataset.hot,star:!!el.dataset.popular&&!String(el.dataset.popular).startsWith('fest:')},7)); }
  const rg=_srchRegion;
  if(_srchSubG){   // 지역 피드 안에서 들어간 축제·명소 더보기: 그 자리 핀(축제는 깃발)을 늘 같이, 지도는 보는 글로
    const sg=_srchSubG; srchMapMarkers.push(_placePin(srchMapObj,sg.lat,sg.lng,String(sg.key||'').startsWith('fest:')?'festival':'pin',{active:!p,title:esc(sg.name||''),star:!!sg.t100},6));
    if(srchMapObj.getLevel()>_focusLevel()) srchMapObj.setLevel(_focusLevel());
    srchMapObj.panTo(kll(lat,lng)); return;
  }
  if(_mapOptEditing('srch')){ return; }   // 범위를 고르는 중엔 원이 다 보이는 자리 그대로
  // 지도는 늘 보는 글로, 동네가 보이게(12-22 사용자: 범위 원은 범위를 고를 때만 — 원에 맞춘 넓은 지도는 쓰지 않는다)
  if(srchMapObj.getLevel()!==_focusLevel()) srchMapObj.setLevel(_focusLevel()); srchMapObj.panTo(kll(lat,lng));
}
let _srchRegionScrollBound=false, _srchRegionRAF=0;
function _bindSrchRegionScroll(){
  if(_srchRegionScrollBound) return; _srchRegionScrollBound=true;
  const scr=document.getElementById('s-search');
  scr.addEventListener('scroll',()=>{ if(!_srchRegion||_srchRegionRAF) return; _srchRegionRAF=requestAnimationFrame(()=>{ _srchRegionRAF=0; _srchRegionFollow(); }); },{passive:true});
}
let _srchPlaceHist=false;   // 장소 페이지가 히스토리 항목을 하나 쓰고 있는지
function clearSearch(fromHistory){
  if(fromHistory!==true) _srchBackList=null;   // ✕로 직접 지웠으면 되살릴 목록도 버린다
  if(fromHistory!==true && _srchIsNear()){   // 첫 화면(내 주변)에서 치던 글자만 지울 때는 보던 화면을 그대로 둔다
    const i0=document.getElementById('srchInp'); if(i0) i0.value=''; _srchQ=''; document.getElementById('srchClear').style.display='none'; _hideSrchAc(); return; }
  const n=fromHistory===true?0:_srUpper()+(_srchPlaceHist?1:0); if(n){ _backStack.length-=n; _srchPlaceHist=false; }   // ✕로 직접 닫았으면 쌓아 둔 기록도 모두 걷는다(안 그러면 뒤로가기가 헛돎)
  const inp=document.getElementById('srchInp'); if(inp) inp.value='';
  _srchQ=''; _srchRegion=null; _srchSubG=null; _srchOvOn=false; _srchSubUI(null); _hideSrchAc(); _srchDrawRegionCircle(null);
  document.getElementById('srchClear').style.display='none';
  _srchShowMapOnly();
  if(n) _histDrop(n,()=>{});
}
// 공간 층위 결과: 그 지역의 축제/가볼만한곳/핫플·명소를 '장소 목록'으로 — 지도엔 전부 핀, 아래엔 목록. 하나 고르면 장소 페이지.
function _openSpaceResults(it){
  const q=it.region, qn=q.replace(/\s+/g,'').toLowerCase();
  const inRegion=(txt)=> (txt||'').replace(/\s+/g,'').toLowerCase().includes(qn);
  let list=[];
  if(it.kind==='fest'){ list=EVENTS.filter(e=> (e.src==='tour'||e.src==='std'||true) && (inRegion(e.place)||inRegion(e.title)) ).map(e=>({type:'place', name:e.title, lat:e.lat, lng:e.lng, placeId:e.placeId||null, cat:'축제·행사', address:e.place, sub:(e.date||e.place||''), em:'🎪', evt:e})); }
  else if(it.kind==='spot'){ list=EVENTS.filter(e=> inRegion(e.place)||inRegion(e.title)).map(e=>({type:'place', name:e.title, lat:e.lat, lng:e.lng, cat:'가볼만한곳', address:e.place, sub:e.place||'', em:'🧭', evt:e})); }
  else { const gs=_computeTrending().concat(_computeHotPlaces()); list=gs.filter(g=> inRegion(g.name) || (g.posts||[]).some(p=>inRegion(p.place)||inRegion(p.txt))).map(g=>({type:'place', name:g.name||'핫플레이스', lat:g.lat, lng:g.lng, placeId:_hotPlaceId?_hotPlaceId(g):null, cat:g.type==='hot'?'핫플레이스':'인기 명소', sub:`게시물 ${g.count}개`, em:g.type==='hot'?'🔥':'⭐', group:g})); }
  // 지역명 자체를 카카오로 찾아 지도 중심 이동(있으면)
  const go=(center)=>{
    document.getElementById('s-search').classList.add('has-place');
    const body=document.getElementById('srchBody');
    body.innerHTML=`<div class="sp-head"><div class="sp-name-row"><span class="sp-name">${esc(it.label)}</span><span class="sp-cnt">${list.length}곳</span></div></div>`;
    if(!list.length){ body.innerHTML+=`<div class="empty" style="padding:28px 16px"><div class="ei">${it.em}</div><h4>아직 등록된 곳이 없어요</h4><p>다른 지역 이름으로 검색하거나<br>장소 이름을 직접 입력해보세요</p></div>`; }
    else { body.innerHTML+=list.slice(0,30).map((r,i)=>`<div class="sac-item" onclick="pickSpaceResult(${i})"><span class="sac-em">${r.em}</span><span class="sac-txt"><b>${esc(r.name)}</b><small>${esc(r.sub||'')}</small></span><span class="sac-arr">›</span></div>`).join(''); }
    _spaceList=list;
    if(srchMapObj){
      srchMapMarkers.forEach(m=>{ try{m.setMap(null);}catch(e){} }); srchMapMarkers.length=0;
      _drawMyLoc(srchMapObj, srchMapMarkers); _srchDrawMyMarks([]);
      list.slice(0,30).forEach((r,i)=>{ if(_validLatLng(r.lat,r.lng)) srchMapMarkers.push(_placePin(srchMapObj,r.lat,r.lng,'pin',{onclick:`pickSpaceResult(${i})`,title:esc(r.name),hot:r.em==='🔥',star:r.em==='⭐'},4)); });
      setTimeout(()=>{ srchMapObj.relayout(); if(list.length){ fitMapToPoints(srchMapObj, list.filter(r=>_validLatLng(r.lat,r.lng)).map(r=>[r.lat,r.lng]), 6); } else if(center){ srchMapObj.setLevel(7); srchMapObj.setCenter(kll(center.lat,center.lng)); } },80);
    }
  };
  _whenKakao(()=>{
    try{ new kakao.maps.services.Places().keywordSearch(q,(d,st)=>{ go((st===kakao.maps.services.Status.OK&&d&&d[0])?{lat:+d[0].y,lng:+d[0].x}:null); }); }
    catch(e){ go(null); }
  });
  setTimeout(()=>{ if(!document.getElementById('s-search').classList.contains('has-place')) go(null); }, 3000);
}
let _spaceList=[];
function pickSpaceResult(i){ const r=_spaceList[i]; if(r) openSearchPlace(r); }
// 여러 점이 다 보이게(간단 버전: 중심 + 범위로 레벨)
function fitMapToPoints(mapObj, pts, maxLevel){
  if(!pts.length) return;
  const lats=pts.map(p=>p[0]), lngs=pts.map(p=>p[1]);
  const cLat=(Math.max(...lats)+Math.min(...lats))/2, cLng=(Math.max(...lngs)+Math.min(...lngs))/2;
  const span=Math.max(Math.max(...lats)-Math.min(...lats), (Math.max(...lngs)-Math.min(...lngs))*Math.cos(cLat*Math.PI/180));
  const m=span*111000;
  const lv = m<300?3 : m<800?4 : m<1600?5 : m<3500?6 : m<7000?7 : m<15000?8 : m<30000?9 : m<60000?10 : m<120000?11 : 12;
  mapObj.setLevel(Math.min(lv, maxLevel||12)); mapObj.setCenter(kll(cLat,cLng));
}
// 검색에서 고른 장소 → 장소 화면(검색 화면은 밑에 그대로 — 뒤로 가면 치던 검색어·목록이 그대로)
function openSearchPlace(pl){
  const fv=_festOfPlace(pl);   // 최근 검색에 남은 옛 줄 등으로 축제와 같은 곳을 열면 축제 화면으로
  if(fv){ _srchOpenFest(fv,true); return; }
  openPlacePage(pl.byText?Object.assign({},pl,{firstPid:pl.byText}):pl); }
// '같은 위치'의 글(카드 위치 옆 '글 n'과 장소 페이지가 같은 기준을 쓴다)
//  · 장소 이름이 있으면 → 같은 장소(이름·장소ID)의 글 + 이름 없는 글 중 50m 안
//  · 이름이 없으면(동네 이름·주소뿐) → 50m 안의 글 (GPS 좌표가 사람마다 조금씩 달라서)
//  · 지금 보이는 글만(남에겐 사라진 24시간 지난 모먼트 제외)
const SAME_SPOT_M=50;
const SPOT_BUB_M=10;   // 지도 말풍선 +N·그 말풍선으로 연 화면 = 이 반경 안 글(12-24 사용자)
const _realPlaceName=nm=>!!nm && !_isAddrName(nm) && !/근처$/.test(nm.trim()) && nm.trim()!=='저장한 장소';
function _postsAtPlace(pl){
  const now=Date.now(), named=_realPlaceName(pl.name), nm=named?pl.name.replace(/\s+/g,'').toLowerCase():'';
  return S.visiblePosts().filter(p=>{
    if(p.area||!_validLatLng(p.lat,p.lng)) return false;
    if(p.kind==='moment'&&(now-p.ts)>DAY) return false;
    if(pl.spot) return dist(pl.lat,pl.lng,p.lat,p.lng)<=(pl.r||SPOT_BUB_M);   // 말풍선 +N으로 연 화면: 자리(10m)로만
    if(pl.placeId && p.placeId && p.placeId===pl.placeId) return true;
    if(named && (p.place||'').replace(/\s+/g,'').toLowerCase()===nm) return true;
    if(named && _realPlaceName(p.place)) return false;          // 다른 장소 이름이 붙은 글은 섞지 않음
    return dist(pl.lat,pl.lng,p.lat,p.lng)<=(pl.r||SAME_SPOT_M);   // 100선 명소(산·섬·공원)는 넓어서 그 반경 안 글을 모은다
  }).sort((a,b)=>_newsScore(b)-_newsScore(a)||b.ts-a.ts);
}
function _otherPostsHere(p){
  return _postsAtPlace({name:'', lat:p.lat, lng:p.lng, r:SPOT_BUB_M, spot:true}).filter(x=>x.id!==p.id).length;
}
let _placeMainPin=null;
// 장소 화면의 핀: 내가 핀마크한 곳이면 저장 표시(목록 색 동그라미 + 맨발)로 그린다(12-31 사용자 '저장 이미지가 지도에 안 뜬다' — 예전엔 장소 핀에 가려 저장 표시를 아예 안 그렸다).
//  핀마크를 켜고 끄면 바로 바뀐다(_profSavedSync가 부름)
let _placeMainPop=false;
function _placeRepin(){
  const pl=_placeCur; if(!pl || !placeMapObj) return;
  if(_placeMainPin){ try{ _placeMainPin.setMap(null); }catch(e){} const i=placeMapMarkers.indexOf(_placeMainPin); if(i>=0) placeMapMarkers.splice(i,1); }
  // 내 표시가 여럿이면 하나만: 내 명소 → 내 체크인 → 저장 → 보통 핀(12-31 17:14 사용자)
  const at={lat:pl.lat,lng:pl.lng,name:pl.name||'',place:pl.name||'',placeId:pl.placeId||null};
  const ck=_mapShow.checkins!==false && ME ? checkinsOf(ME.id).find(c=>_ckSame(c,at,50)) : null;
  const mine=_placeMainPop;   // 12-31 '가': 해돋이는 모두의 명소만(내 명소로 넣은 곳은 체크인 핀)   // 모두의 명소도 명소 핀이 먼저
  const sv=!ck && _mapShow.saved!==false ? savedPlaces().find(x=>_samePlaceSave(x,pl)) : null;   // 점 세 개 › 핀마크를 꺼 두면 저장 표시로 그리지 않는다
  const o={title:esc(pl.name||''),active:true};
  placeMapMarkers.push(_placeMainPin = mine ? _placePin(placeMapObj,pl.lat,pl.lng,'spot',o,7)
    : ck ? _placePin(placeMapObj,pl.lat,pl.lng,'checkin',o,7)
    : sv ? _placePin(placeMapObj,pl.lat,pl.lng,'saved',Object.assign({col:_svListCol(sv.list)},o),7)
         : _placePin(placeMapObj,pl.lat,pl.lng,'pin',o,7));
}
function _placeRender(){
  const pl=_placeCur; if(!pl) return;
  const posts=_postsAtPlace(pl);
  const g={name:pl.name, lat:pl.lat, lng:pl.lng, posts, count:posts.length, key:pl.placeId?('pid:'+pl.placeId):('nm:'+pl.name)};
  const st=_groupStats(g); if(pl.firstPid){ const i=posts.findIndex(p=>p.id===pl.firstPid); if(i>0) posts.unshift(posts.splice(i,1)[0]); }   // 글에 적힌 말로 찾아 들어왔으면 그 글이 맨 위
  const saved=isPlaceSaved({placeId:pl.placeId||null, lat:pl.lat, lng:pl.lng, name:pl.name});
  const body=document.getElementById('placeBody');
  body.innerHTML=_infoHead({id:'spHead', mp:pl, name:pl.name||'장소', sub:pl.cat||'', addr:pl.address||'', nav:{name:pl.name,lat:pl.lat,lng:pl.lng}, ...(_placeMeta(posts)),
    stats:st, count:posts.length, saved, onSave:'toggleSaveSearchPlace(this)', onShare:'shareSearchPlace()', onWrite:'writeAtSearchPlace()'});
  if(pl.url) _infoHeadFill('spHead',{url:pl.url, urlLabel:'카카오맵'});
  // 분류·주소·전화는 카카오에서 찾아 채운다(이 장소를 보고 있는 동안만)
  if(!/ 근처$/.test(pl.name||'')) _placeBasicData(g, d=>{ if(_placeCur!==pl) return;
    _infoHeadFill('spHead',{sub:d.cat||pl.cat||'', addr:d.addr||pl.address||'', phone:d.phone, url:d.url||pl.url, urlLabel:'카카오맵'}); });
  // 관광공사 여행지 자료(12-21 사용자 결정): 이 장소가 관광공사 자료에 있으면 소개·홈페이지·이용시간·쉬는 날·주차를 '정보 더보기'에 붙인다.
  _tourPlaceInfo(pl).then(d=>{ if(d && _placeCur===pl) _infoHeadFill('spHead', d); }).catch(()=>{});
  if(!posts.length){
    body.innerHTML+=`<div class="empty" style="padding:26px 16px"><div class="ei">${IC_EI_PIN}</div><h4>아직 이 장소의 글이 없어요</h4><p>첫 번째로 이곳의 지금을 남겨보세요</p><div class="eacts"><button class="ebtn pri" onclick="writeAtSearchPlace()">+ 첫 글 쓰기</button></div></div>`;
  } else {
    const list=document.createElement('div'); posts.forEach(p=>list.appendChild(mkCard(p))); body.appendChild(list);
  }
  // 지도: 핀 1개(명소면 ⭐). 체크인은 지금 있는 곳에서만 하므로 장소 화면엔 체크인 없음(2026-12-15).
  _whenKakao(()=>{
    if(_placeCur!==pl) return;
    const el=document.getElementById('placeMap'); if(!el) return;
    if(!placeMapObj) placeMapObj=_smHandle('place',el,{center:kll(pl.lat,pl.lng),level:_focusLevel()}); else _smSync();
    placeMapMarkers.forEach(m=>{ try{m.setMap(null);}catch(e){} }); placeMapMarkers.length=0;
    _drawMyLoc(placeMapObj, placeMapMarkers); _placeDrawMyMarks();
    const isPop=!!pl.r || mpHas(pl) || _computeHotPlaces().some(x=>x.key===g.key);   // 명소(직접 고른 곳·사람들 명소·내 명소)면 명소 핀
    _placeMainPop=isPop; _placeRepin();
    const fit=()=>{ if(_placeCur!==pl) return; placeMapObj.relayout(); placeMapObj.setLevel(_focusLevel()); placeMapObj.setCenter(kll(pl.lat,pl.lng)); };
    const from=_placeFrom; _placeFrom=null;
    if(from && _validLatLng(from.lat,from.lng) && dist(from.lat,from.lng,pl.lat,pl.lng)>15){
      placeMapObj.relayout(); placeMapObj.setLevel(from.level); placeMapObj.setCenter(kll(from.lat,from.lng));
      setTimeout(()=>{ if(_placeCur!==pl) return; try{ placeMapObj.setLevel(_focusLevel(),{animate:true}); placeMapObj.panTo(kll(pl.lat,pl.lng)); }catch(e){ fit(); } },160);
      setTimeout(fit,1000);
    } else { fit(); setTimeout(fit,120); }
  });
  const sc=document.getElementById('s-place'); if(sc) sc.scrollTop=0;
}
function _rgSaveObj(rg){ return {placeId:null, lat:rg.lat, lng:rg.lng, name:rg.name, cat:rg.one?'축제':'지역'}; }   // 축제 하나를 찾아 들어온 화면의 핀마크는 축제로 적는다(묶음의 핀마크와 같게)
function toggleSaveRegion(btn){ const rg=_srchRegion; if(!rg) return; _ihPmPaint(btn, togglePlaceSave(_rgSaveObj(rg))); }
function shareRegion(){ const rg=_srchRegion; if(rg) _sharePlace(rg.name, rg.lat, rg.lng); }
function shareSearchPlace(){ const pl=_placeCur; if(pl) _sharePlace(pl.name,pl.lat,pl.lng); }
function toggleSaveSearchPlace(btn){
  const pl=_placeCur; if(!pl) return;
  const on=togglePlaceSave({placeId:pl.placeId||null, lat:pl.lat, lng:pl.lng, name:pl.name, cat:pl.cat||null});
  _ihPmPaint(btn,on);
}
function writeAtSearchPlace(){
  const pl=_placeCur; if(!pl) return;
  _writeAt(pl);
}


// 검색 첫 화면 지도의 ◎ = 내 위치로(12-24 사용자 — 홈처럼)
function srchCenterMe(){
  if(!LOC){ try{ reqLoc(); }catch(e){} toast('내 위치를 찾고 있어요'); return; }
  if(typeof _locRefine==='function') _locRefine();
  if(!srchMapObj) return;
  if(_srchOvOn){ _srchOvOn=false; _srchDrawRegionCircle(null); }
  try{ if(srchMapObj.getLevel()>5) srchMapObj.setLevel(4); srchMapObj.setCenter(kll(LOC.lat,LOC.lng)); }catch(e){}
}
