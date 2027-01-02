// ═══════════════════════════════════════════════
// STORAGE
// ═══════════════════════════════════════════════
const S = {
  g: (k,d)=>{ try{const v=localStorage.getItem('ps_'+k);return v?JSON.parse(v):d}catch{return d} },
  s: (k,v)=>_lsSet('ps_'+k, JSON.stringify(v)),
  posts: ()=>S.g('posts',[]),
  setPosts: p=>{ _imgMoveOut(p); return S.s('posts',p); },
  // 표시용 게시물 — 차단한 사용자 글 제외. 피드·소식·핫플 집계는 이걸 쓰고, 좋아요/댓글 등 변경은 posts() 그대로.
  // 차단한 사람의 글 + '관심 없음'으로 숨긴 글(12-27, `hidePosts`)은 어디서도 안 보인다
  visiblePosts: ()=>{ const b=new Set(S.g('blocked',[])), h=new Set(S.g('hidePosts',[])); return (b.size||h.size) ? S.g('posts',[]).filter(p=>!b.has(p.uid) && !h.has(p.id)) : S.g('posts',[]); },
  notifs: ()=>S.g('notifs',[]),
  setNotifs: n=>S.s('notifs',n),
};

// ── 사진 따로 넣어 두기(12-23 밤 점검) ──
//  휴대폰 기본 저장소(localStorage)는 5MB 정도라 사진 글 20개 남짓이면 꽉 차서 글이 저장되지 않았다.
//  사진(data:… 글자)은 브라우저의 큰 저장소(IndexedDB)에 따로 넣고, 글에는 'idb:번호'만 적는다.
//  화면에 그릴 땐 _imgSrc가 기억해 둔 사진으로 바꿔 준다. 큰 저장소를 못 쓰는 브라우저면 예전처럼 글 안에 그대로 둔다.
//  서버가 생기면 사진은 서버로 올라가고 이 부분은 없어진다.
const _IMG={mem:new Map(), db:null, ok:null};
function _imgSrc(s){ return _urlSafe((typeof s==='string' && s.startsWith('idb:')) ? (_IMG.mem.get(s.slice(4))||'') : s); }
function _urlSafe(s){ return (typeof s==='string' && /["'<>`]/.test(s)) ? s.replace(/["'<>`]/g,c=>'%'+c.charCodeAt(0).toString(16)) : s; }   // 사진 주소에 숨긴 따옴표가 화면 명령이 되지 않게(12-28)
// 사진 넣기는 나중에 실패를 알려 온다 — 그때 알리지 않으면 지금은 보이다가 다음에 열면 사진만 사라진다(12-28 점검)
function _imgPut(x,k){
  const tx=_IMG.db.transaction('i','readwrite');
  tx.onabort=()=>{ try{ toast('사진을 저장하지 못했어요. 휴대폰 저장 공간을 비운 뒤 다시 올려 주세요'); }catch(e){} };
  tx.objectStore('i').put(x,k);
}
function _imgMoveOut(posts){
  if(!_IMG.db || !Array.isArray(posts)) return;
  posts.forEach(p=>{ if(!p) return;
    ['imgs'].forEach(f=>{ if(!Array.isArray(p[f])) return;
      p[f]=p[f].map(x=>{ if(typeof x!=='string' || !x.startsWith('data:') || x.length<3000) return x;
        const k='i'+uid(); _IMG.mem.set(k,x);
        try{ _imgPut(x,k); }catch(e){ _IMG.mem.delete(k); return x; }
        return 'idb:'+k; }); });
    if(typeof p.img==='string' && p.img.startsWith('data:') && p.img.length>=3000){ const k='i'+uid(); _IMG.mem.set(k,p.img);
      try{ _imgPut(p.img,k); p.img='idb:'+k; }catch(e){ _IMG.mem.delete(k); } }
  });
}
// 앱을 열 때 넣어 둔 사진을 모두 읽어 온다(읽기 전에 그린 화면은 읽은 뒤 다시 그린다). 어느 글도 쓰지 않는 사진은 지운다.
const _imgReady=new Promise(res=>{
  try{
    if(!window.indexedDB){ _IMG.ok=false; return res(0); }
    const r=indexedDB.open('TEST_ps_img',1);
    r.onupgradeneeded=()=>{ try{ r.result.createObjectStore('i'); }catch(e){} };
    r.onerror=()=>{ _IMG.ok=false; res(0); };
    r.onsuccess=()=>{ const db=r.result;
      try{ const st=db.transaction('i','readonly').objectStore('i'), rq=st.openCursor();
        rq.onsuccess=()=>{ const c=rq.result; if(c){ _IMG.mem.set(c.key, c.value); c.continue(); return; }
          _IMG.db=db; _IMG.ok=true;
          try{ // 쓰이지 않는 사진 정리
            const used=new Set(); S.g('posts',[]).forEach(p=>{ (p.imgs||[]).concat(p.img?[p.img]:[]).forEach(x=>{ if(typeof x==='string'&&x.startsWith('idb:')) used.add(x.slice(4)); }); });
            const gone=[..._IMG.mem.keys()].filter(k=>!used.has(k));
            if(gone.length && S.posts().length){ const tx=db.transaction('i','readwrite').objectStore('i'); gone.forEach(k=>{ tx.delete(k); _IMG.mem.delete(k); }); }
            // 예전 글 안에 그대로 들어 있던 사진도 옮겨 저장 공간을 비운다
            const ps=S.posts(); if(ps.some(p=>(p.imgs||[]).some(x=>typeof x==='string'&&x.startsWith('data:')&&x.length>=3000))) S.setPosts(ps);
          }catch(e){}
          res(_IMG.mem.size); };
        rq.onerror=()=>{ _IMG.db=db; _IMG.ok=true; res(0); };
      }catch(e){ _IMG.ok=false; res(0); }
    };
  }catch(e){ _IMG.ok=false; res(0); }
});
_imgReady.then(n=>{ if(n && typeof ME!=='undefined' && ME && typeof renderFeed==='function'){ try{ renderFeed(); }catch(e){} try{ renderProfile(); }catch(e){} } });
// 저장 공간이 꽉 찼을 때: 다시 받을 수 있는 것(축제·관광 자료 모음, 본 글 기록)을 비우고 한 번 더. 그래도 안 되면 알리고 false.
function _lsSet(k,v){
  try{ localStorage.setItem(k,v); return true; }
  catch(e){
    ['ps_festCache','ps_tourFind','ps_tour100b','ps_seenPosts','ps_festIntro','ps_festImgs'].forEach(x=>{ if(x!==k) try{ localStorage.removeItem(x); }catch(_){} });
    try{ localStorage.setItem(k,v); return true; }
    catch(e2){ try{ toast('휴대폰 저장 공간이 꽉 차서 저장하지 못했어요. 사진이 많은 예전 글을 지우면 다시 돼요'); }catch(_){} return false; }
  }
}

function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7) }

// ═══════════════════════════════════════════════
// GEOLOCATION
// ═══════════════════════════════════════════════
// Mobile browsers can silently swallow getCurrentPosition (e.g. iOS with
// Location Services off, Android WebView ignoring the `timeout` option),
// leaving the button looking unresponsive. We add: a tap-state guard, a
// manual fallback timer, and a visual "loading" state so the user always
// gets feedback within ~10 seconds.
let _locReqInFlight = false;
let _locFallbackTimer = null;

function reqLoc(){
  if(_locReqInFlight) return;            // ignore rapid double-taps
  _locReqInFlight = true;
  _setLocBtnPending(true);
  if(!navigator.geolocation){ _finishLocReq(); _locFail(false); return; }
  // Safety net: 15초 안에 답이 없으면 못 받은 것으로 친다.
  _locFallbackTimer = setTimeout(()=>{
    if(!_locReqInFlight) return;
    _finishLocReq();
    _locFail(false);
  }, 15000);  // 고정밀 GPS는 시간이 더 걸릴 수 있어 넉넉히
  try{
    navigator.geolocation.getCurrentPosition(
      p=>{
        if(!_locReqInFlight) return;     // already fell back
        _finishLocReq();
        LOC={lat:p.coords.latitude, lng:p.coords.longitude}; _locAcc=p.coords.accuracy||999;
        _gpsReal=true;
        boot();
        _locRefine();
      },
      err=>{
        if(!_locReqInFlight) return;
        _finishLocReq();
        const denied = err && err.code === 1;  // PERMISSION_DENIED
        _locFail(denied);
      },
      {timeout:12000, maximumAge:0, enableHighAccuracy:true}
    );
  } catch(e){
    _finishLocReq();
    _locFail(false);
  }
}
// 위치를 못 받았을 때(거부·시간 초과·위치 기능 없음) — 12-27 사용자 결정: '서울 강남' 데모로 시작하지 않고 [위치 직접 고르기] 창을 띄운다.
//  전에 직접 고른 위치가 있으면 그 위치로 시작. 창을 그냥 닫으면 처음 화면 그대로(데모는 [데모 모드로 시작]을 눌렀을 때만).
function _locFail(denied){
  const ml=S.g('manualLoc',null);
  if(ml && _validLatLng(ml.lat,ml.lng)){ LOC={lat:ml.lat,lng:ml.lng}; _gpsReal=false; boot(); toast(`직접 고른 위치(${ml.name})로 시작해요`); return; }
  // 미리보기(대화창 옆 화면)는 위치를 아예 받을 수 없어 데모 위치로 바로 보여 준다(12-27 사용자 '이건 뭐야' — 미리보기만 열면 고르기 창이 떴다). 실제 주소는 그대로.
  if(window.kakao && window.kakao.__pv){ demoLoc(); toast('미리보기는 위치를 못 받아서 데모 위치(서울 강남)로 보여 줘요'); return; }
  const why=denied?'위치 권한이 꺼져 있어요':'위치를 받지 못했어요';
  // 알림 글은 띄우지 않는다 — 같은 말이 창 안 안내 줄에 있고, 알림 글이 검색칸을 가렸다(12-27)
  const mo=document.getElementById('mo-mloc');
  if(!(mo && mo.classList.contains('on'))) openManualLoc(why+'. 동네·역·아파트 이름으로 내 위치를 골라 주세요');
}

// 처음 받은 위치는 와이파이·기지국으로 잡은 대략값일 때가 많다(12-27 사용자 — '내 위치가 조금 다르다').
//  앱을 연 뒤·다시 돌아왔을 때·◎를 눌렀을 때 2분 동안 GPS로 계속 다듬어, 더 정확한 값이 오면 지도 위 파란 점만 옮긴다(피드는 그대로).
let _locAcc=999, _locWatchId=null, _locWatchT=null;
// 새로 잰 위치를 앱의 내 위치로 — 더 정확해졌거나, 비슷하게 정확한데 실제로 움직였을 때만(체크인 창도 같이 쓴다)
function _locTake(c){
  const acc=c.accuracy||999; if(!LOC||!_gpsReal) return;
  const d=dist(LOC.lat,LOC.lng,c.latitude,c.longitude);
  if(acc < _locAcc-3 || (acc<=60 && d>Math.max(15,acc))){ LOC={lat:c.latitude,lng:c.longitude}; _locAcc=acc; try{ _myDotsMove(); }catch(e){} }
}
// 앱을 켠 채 걸어가면 2분 뒤엔 파란 점이 멈춰 있었다(1-2 — 공원에서 체크인했는데 점은 역) → 탭을 누르거나 체크인하면 다시 잰다
function _locAgain(){ if(_gpsReal && _locWatchId==null) _locRefine(); }
function _locRefine(){
  if(!_gpsReal || !navigator.geolocation) return;
  try{ if(_locWatchId!=null) navigator.geolocation.clearWatch(_locWatchId); }catch(e){}
  clearTimeout(_locWatchT);
  try{
    _locWatchId=navigator.geolocation.watchPosition(p=>{
      _locTake(p.coords);
    },()=>{},{enableHighAccuracy:true, maximumAge:0, timeout:20000});
  }catch(e){}
  _locWatchT=setTimeout(()=>{ try{ navigator.geolocation.clearWatch(_locWatchId); }catch(e){} _locWatchId=null; }, 120000);
}
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible' && _gpsReal){ _locAcc=999; _locRefine(); } });

function _finishLocReq(){
  _locReqInFlight = false;
  if(_locFallbackTimer){ clearTimeout(_locFallbackTimer); _locFallbackTimer = null; }
  _setLocBtnPending(false);
}

function _setLocBtnPending(pending){
  const btn = document.querySelector('#locPrompt .btn-pri');
  if(!btn) return;
  btn.disabled = pending;
  btn.textContent = pending ? '위치 가져오는 중…' : '위치 허용하고 시작하기';
}

function demoLoc(){ LOC={lat:37.5172,lng:127.0473}; _gpsReal=false; boot(); }
// ── 내 위치 직접 고르기 ── GPS가 막힌 환경(PC 브라우저·권한 거부)용. 고른 위치는 기억해 두고 다음에 열 때 바로 그 위치로 시작.
let _mlocT=null, _mlocRes=[];
function openManualLoc(hint){   // hint: 창을 저절로 띄울 때(위치를 못 받음) 검색칸 아래에 보여 줄 안내 한 줄
  const inp=document.getElementById('mlocInp'); if(inp) inp.value='';
  const m=S.g('manualLoc',null);
  document.getElementById('mlocList').innerHTML=m?`<div class="mloc-cur">지금: <b>${esc(m.name||'직접 고른 위치')}</b></div>`:(typeof hint==='string'&&hint?`<div class="mloc-cur">${esc(hint)}</div>`:'');
  document.getElementById('mlocGps').style.display=m?'block':'none';
  try{ _bootKakao(); }catch(e){}   // 처음 화면에서 열면 카카오 찾기가 아직 꺼져 있다
  openM('mloc');   // 키보드는 검색칸을 누를 때만(12-22 사용자)
}
function _mlocSearch(v){
  clearTimeout(_mlocT); const q=(v||'').trim(); const box=document.getElementById('mlocList');
  if(q.length<2){ box.innerHTML=''; return; }
  _mlocT=setTimeout(()=>{
    const done=(list)=>{ _mlocRes=list;
      box.innerHTML=list.length?list.map((r,i)=>`<div class="mloc-item" onclick="pickManualLoc(${i})"><b>${_hl(r.name,r.hlq)}</b><small>${esc(r.addr||'')}</small></div>`).join('')
        :'<div class="mloc-cur">찾는 곳이 없어요. 다른 이름으로 검색해 보세요.</div>'; };
    _findPlaces(q, list=>{ if((document.getElementById('mlocInp').value||'').trim()!==q) return; done(list.map(x=>({name:x.name,addr:x.sub||x.address||'',lat:x.lat,lng:x.lng,hlq:x.hlq}))); });   // 검색 탭과 같은 결과
  },250);
}
function pickManualLoc(i){
  const r=_mlocRes[i]; if(!r) return;
  S.s('manualLoc',{lat:r.lat,lng:r.lng,name:r.name});
  history.back();
  _applyManualLoc(r, true);
  toast(`내 위치를 '${r.name}'${_josaP(r.name,'으로/로')} 정했어요`);
}
function clearManualLoc(){
  S.s('manualLoc',null); history.back();
  toast('다음부터 GPS 위치를 써요. 지금 위치를 다시 가져올게요');
  if(typeof reqLoc==='function'){ const lp=document.getElementById('locPrompt'); if(lp && lp.style.display!=='none') return; }
  if(navigator.geolocation) navigator.geolocation.getCurrentPosition(p=>_applyManualLoc({lat:p.coords.latitude,lng:p.coords.longitude},false),()=>{},{timeout:10000});
}
function _applyManualLoc(r, manual){
  const fresh=!ME || document.getElementById('locPrompt').style.display!=='none';
  LOC={lat:r.lat,lng:r.lng}; _gpsReal=!manual; FEED_LOC=null; _feedFocus=null;
  if(fresh){ boot(); return; }
  if(homeMapObj){ homeMapObj.setCenter(kll(LOC.lat,LOC.lng)); }
  goTab('home'); renderFeed(); if(typeof refreshHomeMapPins==='function') refreshHomeMapPins(true);
  const el=document.getElementById('settMloc'); if(el) el.textContent=manual?('지금: '+r.name):'GPS가 안 될 때 동네를 직접 지정';
}

function boot(){
  ME = S.g('me', null);
  setTimeout(()=>{ try{ _dedupeMyCheckins(); }catch(e){} },800);
  RADIUS = S.g('radius', 1000);
  if(!(RADIUS>=RADIUS_MIN && RADIUS<=RADIUS_MAX)) RADIUS=1000;   // 터무니없는 값이면 기본값으로('직접'으로 넣은 값은 그대로 둔다, 12-27)
  if(!ME){
    ME = {id:'u_'+uid(), name:'나', col:COLORS[Math.floor(Math.random()*COLORS.length)]};
    S.s('me', ME);
  }
  document.getElementById('locPrompt').style.display='none';
  document.getElementById('hdr').style.display='flex';
  document.getElementById('tbar').classList.add('on');
  _loadFollowing();    // 팔로우 목록 복원(+최초 데모 팔로우 시드)
  ensureDemoPosts();   // seed demo posts if storage was wiped
  updateLocTxt();
  renderHomeRTabs();       // 홈 지도 위 거리 필터(접힌 칩)
  renderHomeFeedMode();    // 피드 ↔ 가볼 만한 곳 전환 세그먼트
  _festLoadPromise = loadFestivals();   // 실제 축제 데이터 fetch 후 피드/지도 갱신(비동기)
  renderFeed();
  initHomeMap();           // 홈 상단 지도
  _setupHomePullExpand();  // 당겨서 지도 전체화면 확장
  _setupFeedScrollUX();    // 스크롤 방향 바 숨김 + 새 게시물 버튼(홈·소식)
  // 전에 '○○아파트 105동'으로 남긴 내 체크인·글 이름에서 동을 뗀다(12-28 사용자)
  try{ const R=/^(.*\S)\s+\d{3,4}동$/, cut=l=>{ let n=0; l.forEach(x=>{ if(x.uid===ME.id && R.test(x.place||'')){ x.place=x.place.replace(R,'$1'); x.placeId=null; n++; } }); return n; }; const c=S.g('checkins',[]), p=S.posts(); if(cut(c)) S.s('checkins',c); if(cut(p)) S.setPosts(p); }catch(e){}
  // 옛 '다른 사람 새 글이 올라오는 흉내'는 없앴다(12-27 사용자 — 글 카드 없는 모먼트가 같은 글로 몇 분마다 쌓였다). 그때 쌓인 글도 치운다.
  try{ const ps=S.posts(); if(ps.some(p=>String(p.id).startsWith('sim_'))) S.setPosts(ps.filter(p=>!String(p.id).startsWith('sim_'))); }catch(e){}
  renderProfile();
  updateNtfBadge();
  updateRadiusDisplay();
  _bootKakao();
  _setupKeyboardInset();   // 키보드 높이만큼 하단 시트를 위로 올리는 뷰포트 추적
  history.replaceState({depth:0},'');
  try{ const ps=S.posts(); if(ps.some(p=>p.area)) S.s('posts', ps.filter(p=>!(p.area&&(p._demo||p._meDemo))).map(p=>{ if(p.area) delete p.area; return p; })); }catch(e){}   // 없앤 '동네 글' 정리: 데모는 지우고, 직접 쓴 글은 보통 글로
  try{ const ns=S.notifs(), keep=ns.filter(n=>n._demo||n.fromId||n.type); if(keep.length!==ns.length){ S.setNotifs(keep); updateBellBadge(); } }catch(e){}   // 옛 코드가 내 알림에 넣어 둔 '나님이 내 게시물에 댓글'(남의 글에 내가 단 댓글) 치우기(12-27 밤 점검)
  _lineIconsWatch();
  _runDeepLink();          // 공유 링크(?post=… / ?festival=…)로 열렸으면 해당 상세 표시
}

// 공유 딥링크 처리 — 앱주소?post=ID / ?festival=SID
let _festLoadPromise = null;
function _runDeepLink(){
  let params;
  try{ params = new URLSearchParams(location.search); }catch(e){ return; }
  const postId = params.get('post');
  const festId = params.get('festival');
  const placeNm = params.get('place'), ll=(params.get('ll')||'').split(',').map(Number);
  if(placeNm && ll.length===2 && _validLatLng(ll[0],ll[1])){ setTimeout(()=>openPlacePage({name:placeNm, lat:ll[0], lng:ll[1]}),400); return; }   // 장소 공유 링크 → 장소 페이지
  if(postId){
    const p = S.posts().find(x=>x.id===postId);
    if(p) openDetail(postId);
    else _showUnavailable('post');
  } else if(festId){
    const tryOpen = ()=>_openEventBySid(festId);
    if(!tryOpen()){
      // 축제 데이터가 아직 로딩 중일 수 있으니 완료 후 재시도
      Promise.resolve(_festLoadPromise).then(()=>{
        if(!tryOpen()) _showUnavailable('festival');
      }).catch(()=>{ if(!tryOpen()) _showUnavailable('festival'); });
    }
  }
}
function _showUnavailable(kind){
  const ico=document.getElementById('unavailIco');
  const ttl=document.getElementById('unavailTitle');
  const msg=document.getElementById('unavailMsg');
  // 큰 그림은 이모지가 아니라 빈 화면과 같은 선 그림(12-27 밤 점검 — 원숭이·천막 이모지가 크게 떴다)
  const pic=(d)=>`<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;margin:0 auto;color:var(--text3)">${d}</svg>`;
  if(kind==='festival'){
    ico.innerHTML=pic('<path d="M5 21V4"/><path d="M5 4h12l-2.5 4 2.5 4H5"/>');
    ttl.textContent='이 축제를 볼 수 없어요';
    msg.innerHTML='이미 끝났거나<br>지금은 목록에 없는 축제예요.';
  } else {
    ico.innerHTML=pic('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/>');
    ttl.textContent='이 게시물을 볼 수 없어요';
    msg.innerHTML='공유한 사람의 기기에만 저장된 글이라<br>다른 기기에서는 열 수 없어요.';
  }
  openM('unavail');
}

// 키보드가 올라온 뒤 쓰는 칸이 창 안에서 가려져 있으면 그 창의 글 부분(.m-body)만 굴려서 보이게 한다(12-27 — 프로필 편집의 '소개' 칸이 키보드 밑에 있었다).
//  화면 전체를 굴리는 scrollIntoView는 쓰지 않는다(앱 틀이 통째로 밀려 올라가 버린다). 메시지 화면은 맨 아래 메시지가 보이게.
function _kbReveal(){
  const a=document.activeElement; if(!a || !/^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
  if(a.id==='chatInp'){ const cm=document.getElementById('chatMsgs'); if(cm) cm.scrollTop=cm.scrollHeight; return; }
  const sc=a.closest('.m-body'); if(!sc || sc.scrollHeight<=sc.clientHeight+1) return;
  const r=a.getBoundingClientRect(), s=sc.getBoundingClientRect();
  if(r.bottom>s.bottom-14) sc.scrollTop+=Math.round(r.bottom-s.bottom+14);
  else if(r.top<s.top+8) sc.scrollTop-=Math.round(s.top+8-r.top);
}
// 소프트 키보드가 열리면 그 높이를 --kb 에 반영 → .overlay 가 키보드 위로 올라온다.
// visualViewport 로 실제 가려지는 높이를 계산하므로 iOS/안드로이드 모두 대응.
let _kbInsetSetup=false;
function _setupKeyboardInset(){
  if(_kbInsetSetup) return; _kbInsetSetup=true;
  const vv=window.visualViewport;
  if(!vv) return;
  const apply=()=>{
    const kb=Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty('--kb', kb+'px');
    document.documentElement.style.setProperty('--vvt', Math.max(0,Math.round(vv.offsetTop))+'px');   // 보이는 곳의 위 끝(키보드 때문에 화면이 밀려 올라간 만큼)
    // 키보드가 올라오면 앱 프레임을 실제 보이는 영역(visualViewport)만큼 줄인다.
    // → 게시글 입력창/게시 버튼/탭바가 키보드에 가려지지 않고 위로 올라온다.
    if(kb>40){ document.documentElement.style.setProperty('--apph', vv.height+'px'); }
    else{ document.documentElement.style.removeProperty('--apph'); }
    // 키보드가 열리면 :root.kb-open → 모달 높이를 보이는 영역으로 제한(상단 검색창이 안 가려지게)
    const was=document.documentElement.classList.contains('kb-open');
    document.documentElement.classList.toggle('kb-open', kb>40);
    if(kb>40 && !was) setTimeout(_kbReveal, 230);   // 키보드가 막 올라왔으면 쓰는 칸이 보이는 곳 안에 오게(창이 줄어든 뒤에 잰다)
  };
  document.addEventListener('focusin', ()=>{ if(document.documentElement.classList.contains('kb-open')) setTimeout(_kbReveal, 80); });   // 키보드가 뜬 채로 다른 칸으로 옮길 때도
  vv.addEventListener('resize', apply);
  vv.addEventListener('scroll', apply);
  apply();
}

// ═══════════════════════════════════════════════
// DISTANCE (Haversine)
// ═══════════════════════════════════════════════
function dist(la1,lo1,la2,lo2){
  const R=6371000, dLa=(la2-la1)*Math.PI/180, dLo=(lo2-lo1)*Math.PI/180;
  const a=Math.sin(dLa/2)**2+Math.cos(la1*Math.PI/180)*Math.cos(la2*Math.PI/180)*Math.sin(dLo/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
function fmtDist(m){ return m<1000?Math.round(m)+'m':(m/1000).toFixed(1)+'km' }
function fmtR(r){ return r>=99999?'전체':r>=1000?(r/1000)+'km':r+'m' }

// ═══════════════════════════════════════════════
// here · 핀 자격 · 체크인
// ═══════════════════════════════════════════════
// (티어 시스템 — 뜨내기/단골/붙박이/터줏대감/사또 — 은 제거됨. 나중에 재도입 가능)

// 'here' 판정: 사용자의 실제 GPS(LOC)가 대상 좌표 근처(≤150m)면 true.
const HERE_RADIUS=150;
function _isHere(lat,lng){ return !!(LOC && _validLatLng(lat,lng) && dist(LOC.lat,LOC.lng,lat,lng)<=HERE_RADIUS); }

// 체크인 근접 판정 반경(m). 대상 좌표 300m 이내에 내 체크인 기록이 있으면 '그 장소에 가본 것'으로 본다.
//  • hasCheckinNear       — 기간 무관. '내 체크인 장소' 목록 등 편의 기능용.
//  • hasRecentCheckinNear — 최근 VERIFY_CHECKIN_HOURS 이내. 핀의 '방문 인증' 판정용.
// ※ 핀 작성 자체는 더 이상 체크인을 요구하지 않는다(콘텐츠 확보 우선). 체크인은 작성 권한이 아니라
//    '방문 인증' 배지의 근거로만 쓰인다 — 막지 않고 보상으로 유도.
const PIN_CHECKIN_RADIUS=300;
const VERIFY_CHECKIN_HOURS=48;
function hasCheckinNear(lat,lng){
  if(!_validLatLng(lat,lng)) return false;
  const myId=ME&&ME.id;
  return S.g('checkins',[]).some(c=> (c.uid||myId)===myId && _validLatLng(c.lat,c.lng) && dist(c.lat,c.lng,lat,lng)<=PIN_CHECKIN_RADIUS);
}
function hasRecentCheckinNear(lat,lng){
  if(!_validLatLng(lat,lng)) return false;
  const myId=ME&&ME.id, since=Date.now()-VERIFY_CHECKIN_HOURS*HOUR;
  return S.g('checkins',[]).some(c=> (c.uid||myId)===myId && (c.ts||0)>=since && _validLatLng(c.lat,c.lng) && dist(c.lat,c.lng,lat,lng)<=PIN_CHECKIN_RADIUS);
}
// 방문 인증 여부: 지금 GPS 현장(HERE_RADIUS)에서 쓰거나, 48시간 내 그 근처에 체크인했으면 인증.
function _isVerifiedVisit(lat,lng){ return _isHere(lat,lng) || hasRecentCheckinNear(lat,lng); }
// 특정 사용자의 체크인 목록(uid 없는 옛 기록은 본인 것으로 간주)
// 체크인 기록(12-20 고장 수정): 저장된 체크인 + 그 사람이 '체크인한 글'(체크인 표시가 붙은 글·모먼트)의 자리.
//  다른 사람은 체크인 기록이 따로 저장되지 않아(서버 전) 글에는 체크인 표시가 있는데 '체크인 0'·'기록이 없어요'가 나왔다.
//  같은 곳(80m 안)은 하나로 — 가장 최근 시각만 남긴다(같은 곳 체크인은 1개 규칙).
// 체크인 = 고른 장소(12-25 사용자 결정). 저장된 체크인은 사람이 고른 것(pick)만 이름을 보여 주고(12-24 전에 저절로 붙은 이름은 숨김),
//  체크인 기록이 따로 없어 '체크인한 글'에서 찾아낸 체크인은 그 글의 장소 이름(또는 주소)을 그대로 쓴다 — 글의 장소는 사람이 고른 것이라서.
//  (12-27 사용자 화면: 다른 사람 체크인 목록이 전부 '○○동 근처'로 나왔다 — 12-24의 '이름 없이' 규칙이 여기만 남아 있었다.) 글에 이름이 없을 때만 '○○동 근처'.
function _ckFromPost(p){
  const nm=(p.place||'').trim();
  const ok=!!nm && nm!=='저장한 장소' && nm!=='선택한 장소' && !/근처$/.test(nm);
  return {id:'ckp_'+p.id, uid:p.uid, lat:p.lat, lng:p.lng, place:ok?nm:'', placeId:ok?(p.placeId||null):null, ts:p.ts, _post:p.id};
}
// '같은 곳' 체크인인가(12-28 사용자): 가까워도 다른 장소면 다른 체크인이다 — 같은 건물의 카페와 병원은 둘 다 남는다.
//  장소 번호가 같거나 · 이름이 같고 300m 안이거나 · 한쪽 이름을 모르거나 둘 다 장소 번호가 없으면(주소 체크인) m미터 안. 서버 규칙(002_checkins.sql)과 같게 둔다
function _ckSame(a,b,m){
  const nm=x=>(x.place||'').replace(/\s+/g,''), d=dist(a.lat,a.lng,b.lat,b.lng);
  if(a.placeId && String(a.placeId)===String(b.placeId||'')) return true;
  if(nm(a) && nm(a)===nm(b) && d<=300) return true;
  if(nm(a) && nm(b) && (a.placeId||b.placeId)) return false;
  return d<=m;
}
function checkinsOf(userId){
  const myId=ME&&ME.id;
  const out=S.g('checkins',[]).filter(c=>(c.uid||myId)===userId && _validLatLng(c.lat,c.lng)).map(c=>c.pick?Object.assign({},c):Object.assign({},c,{place:'',placeId:null}));
  const near=(a,b)=>dist(a.lat,a.lng,b.lat,b.lng)<80;
  S.posts().filter(p=>p.uid===userId && (p.here||p.kind==='moment') && !p.ckOff && _validLatLng(p.lat,p.lng))   // ckOff = 그 글의 체크인을 내가 지웠다(delCheckin)
    .sort((a,b)=>b.ts-a.ts).forEach(p=>{
      const c=_ckFromPost(p), same=out.find(o=>near(o,c)&&_ckSame(o,c,80));
      if(!same){ if(!out.some(o=>!o._post&&near(o,c))) out.push(c); }   // 옆 장소에 저장된 체크인이 있으면 새로 만들어 내지 않는다(다른 이름의 글에 붙은 체크인일 수 있다)
      else{ if(c.ts>same.ts) same.ts=c.ts; if(!same.place && c.place) same.place=c.place; }
    });
  return out;
}
// 체크인 번호로 찾기(저장된 것 + 글에서 나온 것)
function _ckById(id){
  const c=S.g('checkins',[]).find(x=>x.id===id); if(c) return c.pick?Object.assign({},c):Object.assign({},c,{place:'',placeId:null});
  if(String(id).startsWith('ckp_')){ const p=S.posts().find(x=>'ckp_'+x.id===id); if(p) return _ckFromPost(p); }
  return null;
}
// 프로필 지도용 체크인 마커 — 홈 지도와 동일하게 탭하면 '체크인 · 시간' 말풍선이 뜬다.
// 프로필 지도에 그 사용자의 체크인 마커 추가(mapKey: 'prof'=내 프로필 · 'uprof'=타인 프로필)
// 내 프로필의 체크인만 '내 것'(민트 링), 타인 프로필은 링 없음.
//  posts = 이 지도에 같이 그리는 글들 — 체크 배지가 붙은 글 핀 옆(CK_SAME_M)의 체크인 핀은 따로 안 그린다(12-25: 같은 자리에 둘이 겹쳐 아무렇게나 보였다)
// 한 장소에 내 표시가 여럿이면 하나만 — 명소 → 체크인 → 저장 순서(12-31 17:14 사용자: 겹쳐서 둘 다 안 보였다. 귀퉁이 작은 점은 안 씀).
// 명소는 체크인 자리에 명소 핀으로 그려지므로, 여기서는 '내 체크인이 있는 곳의 저장 표시를 뺄지'만 본다.
function _markUnderCk(s, cks){
  const at={lat:+s.lat,lng:+s.lng,place:s.name||'',placeId:s.placeId||null};
  return (cks||checkinsOf(ME&&ME.id)).some(c=>_ckSame(c,at,50));
}
function _addCheckinOverlays(mapObj, markersArr, userId, mapKey, posts, skip){
  if(!mapObj) return;
  const mine = userId===(ME&&ME.id);
  checkinsOf(userId).forEach(c=>{
    if(posts && _nearCkPost(c.lat,c.lng,posts)) return;
    if(skip && skip(c)) return;
    const ov=_placePin(mapObj,c.lat,c.lng,'checkin',   /* 명소로 넣은 곳은 부르는 쪽(pvInitMap)이 해돋이 핀으로 그리고 skip으로 뺀다 */
      {onclick:`checkinTapProf('${c.id}','${mapKey}')`, title:`${esc(c.place||'여기')} 체크인`, ring:mine?'mine':null},4);
    markersArr.push({ov,pid:null,lat:c.lat,lng:c.lng});
  });
}
// 프로필 아래 영역에 체크인 기록을 시간순('○○ 체크인 · 시간') 목록으로 렌더
// 체크인 목록 — 내 프로필·다른 사람 프로필이 같은 모양을 쓴다(12-20 통합): '(장소)에 체크인 · 시간 [게시물 더보기]'
//  장소 이름이 없는 기록은 좌표로 동네 이름을 찾아 채운다(못 찾으면 '이 근처').
function _renderCheckinList(tl, userId, mapKey){
  if(!tl) return;
  tl.style.display='block';
  const mine = userId===(ME&&ME.id);
  const list=checkinsOf(userId).slice().sort((a,b)=>b.ts-a.ts);   // 최신순
  if(!list.length){
    tl.innerHTML = mine
      ? `<div class="empty"><div class="ei">✓</div><h4>체크인 기록이 없어요</h4><p>홈 지도 왼쪽 위 ✓ 체크인으로<br>지금 있는 곳을 남겨보세요</p><div class="eacts"><button class="ebtn pri" onclick="goTab('home');setTimeout(()=>startCheckin(),200)">✓ 지금 위치 체크인</button></div></div>`
      : `<div class="empty"><div class="ei">✓</div><h4>아직 체크인 기록이 없어요</h4></div>`;
    return;
  }
  tl.innerHTML=list.map(c=>`
    <div class="ck-row" id="ckrow-${c.id}" onclick="ckRowTap('${c.id}','${mapKey}')">
      <div class="ck-badge">✓</div>
      <div class="ck-txt">
        <div class="ck-place"><span class="ck-nm" data-lat="${c.lat}" data-lng="${c.lng}">${esc(c.place||'이 근처')}</span><span class="ck-suffix">에서 체크인</span></div>
        <div class="ck-time">${fmtTime(c.ts)}</div>
      </div>
      ${mine?`<button class="more-btn" onclick="event.stopPropagation();openCkMenu('${c.id}')" aria-label="더보기">⋯</button>`:''}
    </div>`).join('');   // 줄 오른쪽 [게시물 더보기]는 없앴다(12-23 사용자) — 줄을 누르면 지도가 그곳으로
  list.filter(c=>!c.place).forEach(c=>{ if(typeof _dongName==='function') _dongName(c.lat,c.lng,nm=>{ if(!nm) return; const el=document.querySelector('#ckrow-'+CSS.escape(c.id)+' .ck-nm'); if(el) el.textContent=nm+' 근처'; }); });   // 체크인은 장소 이름 없이 '○○동 근처'(12-24)
}
// ── 체크인 지우기(12-27 사용자 결정 — 잘못한 체크인을 지울 방법이 없었다) ──
//  내 프로필 [체크인] 칸의 줄 오른쪽 ⋯ → [체크인 삭제]. 댓글 줄의 ⋯와 같은 창(#mo-postmenu)을 쓴다.
function openCkMenu(id){
  const c=_ckById(id); if(!c) return;
  document.getElementById('pmTitle').textContent='체크인';
  document.getElementById('pmBody').innerHTML=_mpMenuRow(c)+`<div class="s-row" onclick="history.back();setTimeout(()=>delCheckin('${id}'),60)"><div class="s-ico" style="background:#FEF2F2">🗑️</div><div class="s-txt"><div class="t" style="color:var(--red)">체크인 삭제</div></div><span class="s-arr">›</span></div>`;
  openM('postmenu');
}
// 지우는 것: 그 체크인 기록 + (있으면) 그 체크인에 기대어 붙은 내 글의 체크인 표시. 글은 지우지 않는다.
//  '그 체크인에 기대는 글' = 그 자리(80m — 체크인 목록이 같은 곳으로 묶는 거리) 안의 내 체크인 글·모먼트 중, 남아 있는 다른 체크인 자리(80m) 안이 아닌 것.
//  그런 글은 p.here를 끄고 p.ckOff를 적어 둔다 — 안 그러면 checkinsOf가 그 글에서 체크인을 다시 만들어 내 지운 줄이 되살아난다.
async function delCheckin(id){
  const c=_ckById(id), me=ME&&ME.id; if(!c || !me || (c.uid && c.uid!==me)) return;
  const near=(a,b)=>dist(a.lat,a.lng,b.lat,b.lng)<80;
  const stored=S.g('checkins',[]);
  const rest=stored.filter(x=>x.id!==id && (x.uid||me)===me && _validLatLng(x.lat,x.lng));
  const posts=S.posts();
  const dep=posts.filter(p=>p.uid===me && (p.here||p.kind==='moment') && !p.ckOff && _validLatLng(p.lat,p.lng) && near(p,c) && !rest.some(o=>near(o,p)&&_ckSame(o,p,80)));
  const at={name:c.place,lat:c.lat,lng:c.lng,placeId:c.placeId||null}, mpGone=mpHas(at) && !rest.some(o=>_mpSame(o,at));   // 체크인한 곳만 내 명소라, 지우면 명소에서도 빠진다
  const msg='이 체크인을 지울까요?'+(mpGone?'\n내 명소에서도 빠져요.':'')+(dep.length?`\n여기서 체크인하고 쓴 글 ${dep.length}개의 체크인 표시도 같이 사라져요. 글은 그대로 남아요.`:'');
  if(!await uiAsk(msg,{ok:'삭제',danger:true})) return;
  S.s('checkins', stored.filter(x=>x.id!==id));
  if(mpGone) mpDel(at,true);
  if(dep.length){ dep.forEach(p=>{ p.here=false; p.ckOff=1; }); S.setPosts(posts); }
  try{ if(typeof _checkinPopId!=='undefined' && _checkinPopId===id && typeof _clearCheckinPop==='function') _clearCheckinPop(); }catch(e){}
  // 숫자·목록·지도 표시를 지금 상태로(보던 높이는 그대로). 글의 체크인 표시가 바뀌었으면 화면에 있는 그 글 카드도 다시 그린다
  try{ const sp=document.getElementById('s-profile'), y=sp?sp.scrollTop:0; renderProfile(); if(sp) sp.scrollTop=y; }catch(e){}
  try{ if(typeof refreshHomeMapPins==='function') refreshHomeMapPins(true); }catch(e){}
  try{ if(typeof _srchDrawMyMarks==='function') _srchDrawMyMarks(); }catch(e){}
  try{ if(typeof _placeDrawMyMarks==='function') _placeDrawMyMarks(); }catch(e){}
  if(dep.length){ try{ dep.forEach(p=>_cardHereRefresh(p.id)); }catch(e){} }
  toast('체크인을 지웠어요');
}
// 글의 체크인 표시가 바뀌었을 때: 화면에 있는 그 글 카드(홈·묶음·장소 화면)의 이름 옆 체크인 그림을 맞춘다
function _cardHereRefresh(pid){
  const p=S.posts().find(x=>x.id===pid); if(!p) return;
  const cards=[...document.querySelectorAll('[id="pc-'+pid+'"]')];
  _keeps.forEach(k=>cards.push(...k.querySelectorAll('[id="pc-'+pid+'"]')));
  cards.forEach(card=>{ const nm=card.querySelector('.pc-name'); if(!nm) return;
    const b=nm.querySelector(':scope > .here-badge');
    if(p.here && !b){ const s=document.createElement('span'); s.className='here-badge sm'; s.textContent='체크인'; const w=nm.querySelector('.with-badge'); if(w) nm.insertBefore(s,w); else nm.appendChild(s); }
    else if(!p.here && b) b.remove(); });
}
function ckRowTap(id, mapKey){
  document.querySelectorAll('.ck-row.active').forEach(r=>r.classList.remove('active'));
  const row=document.getElementById('ckrow-'+id); if(row) row.classList.add('active');
  focusCheckin(id, mapKey);
}
// 목록 항목 탭 → 위 프로필 지도를 그 체크인 위치로 이동 + 말풍선 표시
function focusCheckin(id, mapKey){
  const mapObj = mapKey==='uprof' ? uprofMapObj : profMapObj;
  const c=_ckById(id);
  if(!c || !mapObj) return;
  mapObj.panTo(kll(c.lat,c.lng));
  _showCheckinPop(c, mapObj);
}
// ═══════════════════════════════════════════════
// BOOKMARK(저장) — 두 종류: 장소 저장(savedPlaces) · 게시물 저장(savedPosts)
//   • 장소 저장: 프로필 지도에 마커로(체크인 발자취와 다른 스타일) + '저장 장소' 목록
//   • 게시물 저장: 설정 › '저장된 게시물'에서 모아보기
//   • 지금은 "내가 북마크하기"만. (남이 내 걸 북마크하는 것 등은 나중에)
// ═══════════════════════════════════════════════
function savedPlaces(){ return S.g('savedPlaces',[]); }
function savedPosts(){ return S.g('savedPosts',[]); }
// 장소 동일성 키: place_id가 있으면 place_id, 없으면 좌표(≈1m)+이름으로 판단.
function _placeSaveKey(o){ return o.placeId ? ('id:'+o.placeId) : ('xy:'+(+o.lat).toFixed(5)+','+(+o.lng).toFixed(5)); }   // 이름은 표시용이라 키에서 뺌(동네명으로 바뀌어도 같은 장소)
// 저장한 곳과 같은 장소인지(12-27 밤 점검 — 예전엔 자리를 1m 단위로만 견줘서, 같은 곳인데 홈 묶음(글 자리의 평균)과
//  장소 화면(카카오 자리)이 몇 m 달라 한쪽은 '핀마크함'·다른 쪽은 '안 함'으로 보이고 숫자도 달랐다):
//  카카오 장소 번호가 같거나 · 자리가 거의 같거나(1.5m) · 이름이 같고 150m 안이거나 · 한쪽 이름을 모르면 12m 안.
function _nmKey(n){ n=(n||'').replace(/\s+/g,'').toLowerCase(); return (n==='저장한장소'||n==='선택한장소')?'':n; }
function _samePlaceSave(a,b){
  if(!a||!b) return false;
  if(a.placeId && b.placeId) return String(a.placeId)===String(b.placeId);
  if(!_validLatLng(a.lat,a.lng) || !_validLatLng(b.lat,b.lng)) return false;
  const d=dist(+a.lat,+a.lng,+b.lat,+b.lng); if(d<=1.5) return true;
  const na=_nmKey(a.name), nb=_nmKey(b.name);
  if(na && nb) return na===nb && d<=150;
  return d<=12;
}
function isPlaceSaved(o){ if(!o) return false; return savedPlaces().some(s=>_samePlaceSave(s,o)); }
// 장소 저장 토글. 저장되면 true, 해제되면 false 반환.
function togglePlaceSave(o){
  if(!o || !_validLatLng(o.lat,o.lng)){ toast('위치 정보가 없어 저장할 수 없어요'); return false; }
  const list=savedPlaces(), i=list.findIndex(s=>_samePlaceSave(s,o));
  let saved;
  if(i>=0){ list.splice(i,1); saved=false; }
  else { list.unshift({id:'sp_'+uid(), name:o.name||'저장한 장소', lat:+o.lat, lng:+o.lng, placeId:o.placeId||null, cat:o.cat||null, ts:Date.now()}); saved=true; }
  S.s('savedPlaces',list);
  if(saved) openSvSheet('pick', list[0].id);   // 늘 목록 고르는 창(이미 맨 위 목록에 들어가 있어 그냥 닫아도 된다)
  else toast('핀마크를 해제했어요');
  _profSavedSync();
  return saved;
}
function isPostSaved(pid){ return savedPosts().some(s=>s.pid===pid); }
// 게시물 저장 토글. 저장되면 true, 해제되면 false 반환.
function togglePostSave(pid){
  const list=savedPosts(), i=list.findIndex(s=>s.pid===pid);
  let saved;
  if(i>=0){ list.splice(i,1); saved=false; } else { list.unshift({pid, ts:Date.now()}); saved=true; }
  S.s('savedPosts',list);
  toast(saved?'북마크했어요':'북마크를 해제했어요');
  _profSavedSync();   // 프로필 [저장] 칸에서 연 글을 북마크 해제했는데 격자·숫자가 그대로였다(12-27 밤 점검)
  return saved;
}
// 저장(핀마크·북마크)이 바뀌면 내 프로필의 [저장] 칸을 맞춘다 — 프로필이 지금 보이면 바로, 다른 화면(장소 화면 등)에 가려 있으면 다시 보일 때(_syncScr)
let _profSavedDirty=false;
function _profSavedSync(){
  _sweepSoon();   // 저장이 바뀌면 묶음·카드의 저장 수도
  try{ if(typeof _placeVisible==='function' && _placeVisible()) _placeRepin(); }catch(e){}   // 장소 화면의 핀도 저장 표시로(12-31)
  try{
    if(typeof _profMode==='undefined' || (_profMode!=='saved' && _profMode!=='mine')){ if(typeof pvInitMap==='function' && profMapObj) pvInitMap('me',true); return; }   // 다른 칸을 보고 있어도 지도에는 명소·핀마크가 나온다
    if(document.getElementById('s-profile').classList.contains('active') && _profMode==='saved' && typeof _svTab!=='undefined' && _svTab==='post' && document.querySelector('#profTimeline .post-card')){
      const n=document.querySelectorAll('#profTimeline .sv-sub-opt .n')[1]; if(n) n.textContent=_myBookmarkPosts().length;   // 읽던 글이 사라지며 튀지 않게 숫자만 — 칸을 다시 열면 빠진다
      return;
    }
    if(document.getElementById('s-profile').classList.contains('active')){ _profSavedDirty=false; const r=document.getElementById('s-profile'), y=r.scrollTop; setProfMode(_profMode); r.scrollTop=y; }
    else _profSavedDirty=true;
  }catch(e){}
}
// 게시물 → 그 장소의 정규 저장 객체. 저장·조회가 반드시 '같은 키'를 쓰도록 한 곳에서 만든다.
// (예전엔 저장은 name:'저장한 장소' 폴백, 조회는 name:p.place 로 달라서 place_id 없는 모먼트의
//  아이콘이 저장 후에도 안 채워졌음 — 이제 양쪽 모두 이 함수를 쓴다.)
function _postPlaceObj(p){ return {placeId:p.placeId||null, lat:p.lat, lng:p.lng, name:p.place||'저장한 장소'}; }
// 게시물 카드 북마크 버튼의 활성(채워짐) 상태 — 모먼트는 '장소 저장' 여부, 핀은 장소·게시물 중 하나라도 저장이면 활성.
function _postBookmarkOn(p){
  if(!p) return false;
  // 글의 저장 버튼 = 그 '글'을 북마크했는지만 본다(12-27 밤 점검). 예전엔 그 글의 장소를 핀마크해도 채워져서,
  //  핀마크한 곳의 글이 전부 북마크한 것처럼 보였고 눌러서 끄려 하면 '북마크했어요'가 떴다. 장소 저장은 장소 화면의 핀마크가 맡는다.
  if(p.kind==='moment') return isPlaceSaved(_postPlaceObj(p));   // (모먼트엔 저장 버튼이 없다 — 옛 길)
  return isPostSaved(p.id);
}
// 화면에 떠 있는 같은 게시물의 모든 북마크 버튼 상태를 갱신(피드·상세 등 여러 곳 동기화).
function _refreshBookmarkBtns(id){
  const p=S.posts().find(x=>x.id===id); if(!p) return;
  const on=_postBookmarkOn(p);
  const n=(typeof _postSaves==='function')?_postSaves(p):0;
  document.querySelectorAll('.bm-btn[data-pid="'+id+'"]').forEach(b=>{ b.classList.toggle('saved',on); const c=b.querySelector('.bm-n'); if(c) c.textContent=_cntTxt(n); });
}
// 버튼에 짧은 팝 애니메이션 — 눌렀을 때 반응이 확실히 보이도록.
function _pulseBookmarkBtns(id){
  document.querySelectorAll('.bm-btn[data-pid="'+id+'"]').forEach(b=>{
    b.classList.remove('bm-pop'); void b.offsetWidth; b.classList.add('bm-pop');
    setTimeout(()=>b.classList.remove('bm-pop'),450);
  });
}
// 카드 북마크 버튼 탭 — 핀은 '장소/게시물' 선택 시트, 모먼트는 장소 저장만(24h 뒤 사라지므로).
let _bmkPid=null;
function postBookmarkTap(id, e){
  if(e){ e.stopPropagation(); }
  const p=S.posts().find(x=>x.id===id); if(!p) return;
  if((p.kind||'pin')==='moment'){
    // 모먼트 = 그 '장소' 저장을 토글(핀과 동일). 누를 때마다 저장/해제가 번갈아.
    const o=_postPlaceObj(p);
    if(!_validLatLng(o.lat,o.lng)){ toast('이 모먼트는 위치 정보가 없어 저장할 수 없어요'); return; }
    togglePlaceSave(o);            // 저장→해제, 해제→저장 (토스트도 여기서 처리)
    _refreshBookmarkBtns(id);      // 아이콘 채움/비움 동기화
    _pulseBookmarkBtns(id);        // + 팝 애니메이션
  } else {
    // 핀 글 = 탭 한 번에 게시물 바로 저장/해제(시트 없음). 장소 저장은 장소 페이지의 [저장] 버튼이 담당.
    togglePostSave(id);
    _refreshBookmarkBtns(id);
    _pulseBookmarkBtns(id);
  }
}
// ── 저장 목록(컬렉션) ── 기본 목록 'default'("저장됨") + 사용자가 이름 지은 목록들.
//  savedPosts/savedPlaces 항목의 .list = 목록 id (없으면 default). 같은 글을 여러 목록에 넣을 수 있다.
// 목록마다 색(12-21 사용자 결정 — 사람이 직접 고름). 지도의 저장한 곳 동그라미가 이 색. 노랑은 모먼트 색이라 뺌.
// 색 여덟 가지(12-31 사용자 '칙칙하고 적다' — 밝게 하고 청록을 더함. 번호는 저장돼 있어 바꾸지 않는다: 0 보라 … 6 검정, 7 청록) + 무지개 띠로 고른 아무 색(#rrggbb 글자로 저장)
const SV_COLS=[['보라','#C359E5','#8E2FC9'],['빨강','#FF7B72','#F2403A'],['주황','#FFB84D','#FF8A1F'],['초록','#63DE7E','#22B84F'],['파랑','#62B8FF','#2389F2'],['분홍','#FF93C2','#F0478C'],['검정','#6A6A6A','#262626'],['청록','#4FDCD3','#12B3AB']];
const SV_ORDER=[0,1,2,3,7,4,5,6];   // 색 줄에 놓는 순서
const _svHex=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
function _svShade(hex,f){ const n=parseInt(hex.slice(1),16), ch=v=>Math.max(0,Math.min(255,Math.round(v*f))); return '#'+[n>>16&255,n>>8&255,n&255].map(v=>ch(v).toString(16).padStart(2,'0')).join(''); }
function _svCK(c){ return _svHex(c)?['고른 색',c,_svShade(c,.8)]:(SV_COLS[c]||SV_COLS[0]); }   // [이름, 위쪽 색, 아래쪽 색]
// 지도 저장 표시를 칠할 색 이름 — 보라는 psP, 나머지는 index.html 맨 위 색 모음에 한 번씩만 만들어 넣는다(핀마다 넣으면 숨은 화면의 것이 먼저 잡혀 색이 빠진다)
function _svFillId(c){
  if(!c || (!_svHex(c)&&!SV_COLS[c])) return 'psP';
  const k=_svCK(c), id='psV'+(_svHex(c)?c.slice(1).toLowerCase():c);
  if(!document.getElementById(id)){ const host=document.getElementById('psP'); if(!host) return 'psP'; const ns='http://www.w3.org/2000/svg', g=document.createElementNS(ns,'linearGradient');
    g.id=id; [['x1',0],['y1',0],['x2',0],['y2',1]].forEach(a=>g.setAttribute(a[0],a[1]));
    [[0,k[1]],[1,k[2]]].forEach(a=>{ const st=document.createElementNS(ns,'stop'); st.setAttribute('offset',a[0]); st.setAttribute('stop-color',a[1]); g.appendChild(st); }); host.parentNode.appendChild(g); }
  return id;
}
function savedLists(){ const l=S.g('savedLists',[]); return [{id:'default',name:S.g('savedDefName','')||'저장됨',col:S.g('savedDefCol',0)}].concat(l.filter(x=>x.id!=='default')); }
function _svListCol(lid){ const l=savedLists().find(x=>x.id===(lid||'default')); const c=l&&l.col!=null?l.col:0; return (_svHex(c)||SV_COLS[c])?c:0; }
function setSavedListCol(lid, c){
  if((lid||'default')==='default'){ S.s('savedDefCol',c); }
  else { const l=S.g('savedLists',[]); const o=l.find(x=>x.id===lid); if(!o) return; o.col=c; S.s('savedLists',l); }
  try{ refreshHomeMapPins&&refreshHomeMapPins(); }catch(e){}
  _profSavedSync();
}
function _svColDot(c,sz){ const k=_svCK(c); sz=sz||18; return `<span class="sv-dot" style="width:${sz}px;height:${sz}px;background:linear-gradient(${k[1]},${k[2]})"></span>`; }
// 지도의 저장 표시와 같은 그림(목록 색 동그라미 + 흰 맨발) — 저장 목록 창에서 색 점 대신 쓴다(12-31 사용자)
function _svPinMk(c,sz){ const k=_svCK(c); sz=sz||28; return `<span class="sv-dot sv-mk" style="width:${sz}px;height:${sz}px;background:linear-gradient(${k[1]},${k[2]})"><svg viewBox="0 0 24 24" aria-hidden="true">${(typeof _PS_SYM!=='undefined'&&_PS_SYM.saved)||''}</svg></span>`; }
function _bmkListName(id){ const l=savedLists().find(x=>x.id===(id||'default')); return l?l.name:'저장됨'; }
function createSavedList(name){
  name=(name||'').trim(); if(!name) return null;
  const l=S.g('savedLists',[]); const used=new Set(savedLists().map(x=>x.col||0)); let col=SV_ORDER.find(i=>!used.has(i)); if(col==null) col=SV_ORDER[l.length%SV_ORDER.length];
  const o={id:'sl_'+uid(), name, col, ts:Date.now()}; l.push(o); S.s('savedLists',l); return o;
}
function deleteSavedList(id){
  if(id==='default') return;
  S.s('savedLists', S.g('savedLists',[]).filter(x=>x.id!==id));
  // 그 목록의 저장 항목은 기본 목록으로 옮긴다(저장 자체는 유지)
  S.s('savedPosts', savedPosts().map(s=>s.list===id?Object.assign({},s,{list:'default'}):s));
  S.s('savedPlaces', savedPlaces().map(s=>s.list===id?Object.assign({},s,{list:'default'}):s));
}
// ── 저장 목록 창 하나(12-31 사용자 '저장하고 나서 동작·버튼이 조잡하다, 이름도 고칠 수 있게') ──
//  핀마크한 뒤 뜨는 창, 프로필 [저장]의 `목록 관리`, 설정 › 저장 목록이 모두 이 창이다(예전엔 창이 둘이고 버튼 모양이 달랐다).
//   · 고르기(pick): 줄을 누르면 그 목록으로 옮기고 닫힌다. 오른쪽 위 `편집` = 관리로.
//   · 관리(manage): 줄을 누르면 그 목록의 이름·색을 한 화면에서 고친다(`저장됨`도). 맨 아래 줄 `새 목록`도 같은 화면.
//   · 이름·색 화면에서 휴대폰 뒤로가기 = 목록으로(기록 칸 'svEdit').
let _bmkPlace=null;   // 방금 핀마크한 장소(옛 이름 그대로 둠)
let _svs={mode:'manage',from:null,view:'list',sp:null,ed:null};
const _SVS_CHK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 7.8"/></svg>';
const _SVS_CHEV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const _SVS_BACK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const _SVS_PLUS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
function openSvSheet(mode, spId){
  _svs={mode:mode==='pick'?'pick':'manage', from:null, view:'list', sp:spId||null, ed:null};
  _bmkPlace=spId?(savedPlaces().find(s=>s.id===spId)||null):null;
  _svsRender(); openM('bmk');
}
function openSavedLists(){ openSvSheet('manage'); }
function _svsRender(){
  const md=document.querySelector('#mo-bmk .modal'); if(!md) return; md.classList.add('svs');
  if(_svs.view==='edit'){ _svsRenderEdit(md); return; }
  const pick=_svs.mode==='pick', sp=pick?savedPlaces().find(s=>s.id===_svs.sp):null, cur=sp?(sp.list||'default'):null;
  const rows=savedLists().map(l=>{
    const np=savedPlaces().filter(s=>(s.list||'default')===l.id).length, nb=savedPosts().filter(s=>(s.list||'default')===l.id).length;
    const sub=pick?`${np}곳`:`핀마크 ${np}`+(nb?` · 북마크 ${nb}`:'');
    return `<div class="svs-row${cur===l.id?' on':''}" data-l="${l.id}">
      <button class="svs-main" onclick="svsEdit('${l.id}')" aria-label="${esc(l.name)} 이름·색 고치기">${_svPinMk(l.col||0,30)}<span class="svs-nm"><b>${esc(l.name)}</b><small>${sub}</small></span></button>
      ${pick?`<button class="svs-radio" onclick="svsPick('${l.id}')" aria-label="${esc(l.name)}에 넣기">${_SVS_CHK}</button>`:`<span class="svs-chev">${_SVS_CHEV}</span>`}</div>`; }).join('');
  md.innerHTML=`<div class="m-handle"></div>
    <div class="svs-head"><span class="svs-ttl"><b>${pick?'핀마크했어요':'저장 목록'}</b>${pick&&sp?`<small>${esc(sp.name||'')}</small>`:''}</span>
      ${pick?'':`<button class="svs-txt" onclick="history.back()">완료</button>`}</div>
    <div class="svs-list">${rows}
      <div class="svs-row svs-add"><button class="svs-main" onclick="svsEdit(null)"><span class="svs-plus">${_SVS_PLUS}</span><span class="svs-nm"><b>새 목록</b></span></button></div></div>
    ${pick?`<button class="svs-done" onclick="history.back()">완료</button>`:''}`;
}
// 동그라미 = 이 목록에 넣기(창은 그대로 — 닫는 것은 [완료], 12-31 사용자 '완료를 누르면 완료되게')
function svsPick(lid){
  const list=savedPlaces(), o=list.find(s=>s.id===_svs.sp); if(!o) return;
  if((o.list||'default')!==lid){ o.list=lid; S.s('savedPlaces',list); try{ refreshHomeMapPins&&refreshHomeMapPins(); }catch(e){} _profSavedSync(); }
  _svsRender();
}
// 이름·색 화면(lid=null → 새 목록)
function svsEdit(lid){
  const l=lid?savedLists().find(x=>x.id===lid):null;
  let col=l?(l.col||0):0;
  if(!l){ const used=new Set(savedLists().map(x=>x.col||0)); const c=SV_ORDER.find(i=>!used.has(i)); col=c==null?0:c; }
  _svs.ed={id:lid||null, name:l?l.name:'', col};
  _svsSpec=false; _svs.view='edit'; _svsRender(); _pushHistory({type:'svEdit'});
  if(!lid) setTimeout(()=>{ const i=document.getElementById('svsNm'); if(i) try{ i.focus({preventScroll:true}); }catch(e){ i.focus(); } },60);   // 새 목록은 이름부터(이름 넣는 창이라 키보드를 바로)
}
function _svsRenderEdit(md){
  const e=_svs.ed, isNew=!e.id, canDel=e.id&&e.id!=='default';
  md.innerHTML=`<div class="m-handle"></div>
    <div class="svs-head svs-ehead"><button class="svs-back" aria-label="뒤로" onclick="history.back()">${_SVS_BACK}</button>
      <b class="svs-ettl">${isNew?'새 목록':'목록 편집'}</b>
      <button class="svs-save${e.name.trim()?'':' dim'}" id="svsSave" onclick="svsSave()">${isNew?'만들기':'저장'}</button></div>
    <div class="svs-prev" id="svsDot">${_svPinMk(e.col,56)}</div>
    <label class="svs-field"><input id="svsNm" type="text" maxlength="20" enterkeyhint="done" autocomplete="off" placeholder="목록 이름 (예: 가볼 곳)" value="${esc(e.name)}"></label>
    <div class="svs-lab">색</div>
    <div class="svs-cols" id="svsCols">${_svsColRow()}</div>
    <div class="svs-hint">지도에서 이 색 동그라미로 보여요</div>
    ${canDel?`<button class="svs-del" onclick="svsDel()">목록 삭제</button>`:''}`;
  const inp=md.querySelector('#svsNm');
  inp.addEventListener('input',()=>{ e.name=inp.value; md.querySelector('#svsSave').classList.toggle('dim',!e.name.trim()); });
  inp.addEventListener('keydown',ev=>{ if(ev.key==='Enter'){ ev.preventDefault(); svsSave(); } });
}
// 색 줄 = 정한 색 여덟 + 맨 끝 무지개 동그라미. 무지개를 누르면 줄이 무지개 띠로 바뀌어 손가락으로 훑어 아무 색이나 고른다(꾸미기 화면의 색 줄과 같은 방식)
let _svsSpec=false;
function _svsColRow(){
  const e=_svs.ed, hex=_svHex(e.col);
  if(_svsSpec) return `<div class="svs-spec" id="svsSpec"><i id="svsSpecTh"></i></div><button class="svs-col svs-specback" aria-label="정한 색으로" onclick="svsSpecOff()">${_svColDot(hex?e.col:0,30)}</button>`;
  return SV_ORDER.map(i=>`<button class="svs-col${i===e.col?' on':''}" aria-label="${SV_COLS[i][0]}" onclick="svsCol(${i})">${_svColDot(i,28)}</button>`).join('')
    +`<button class="svs-col${hex?' on':''}" aria-label="다른 색 고르기" onclick="svsSpecOn()"><span class="svs-rb"></span></button>`;
}
function _svsColPaint(){ const c=document.getElementById('svsCols'); if(c){ c.innerHTML=_svsColRow(); c.classList.toggle('spec',_svsSpec); if(_svsSpec) _svsSpecInit(); } const d=document.getElementById('svsDot'); if(d) d.innerHTML=_svPinMk(_svs.ed.col,56); }
function svsCol(i){ const e=_svs.ed; if(!e) return; e.col=i; _svsColPaint(); }
function svsSpecOn(){ _svsSpec=true; _svsColPaint(); }
function svsSpecOff(){ _svsSpec=false; _svsColPaint(); }
function _svHsl(h){ const s=.82,l=.6,a=s*Math.min(l,1-l),f=n=>{ const k=(n+h/30)%12; return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0'); }; return '#'+f(0)+f(8)+f(4); }
function _svsSpecInit(){
  const el=document.getElementById('svsSpec'), th=document.getElementById('svsSpecTh'); if(!el) return;
  const at=x=>{ const r=el.getBoundingClientRect(), t=Math.max(0,Math.min(1,(x-r.left)/r.width)); const c=_svHsl(t*330); _svs.ed.col=c; th.style.left=(t*100)+'%'; th.style.background=c; th.style.display='block';
    const d=document.getElementById('svsDot'); if(d) d.innerHTML=_svPinMk(c,56); const b=document.querySelector('#mo-bmk .svs-specback'); if(b) b.innerHTML=_svColDot(c,30); };
  let on=false;
  el.addEventListener('pointerdown',ev=>{ on=true; try{ el.setPointerCapture(ev.pointerId); }catch(_){ } at(ev.clientX); ev.preventDefault(); });
  el.addEventListener('pointermove',ev=>{ if(on) at(ev.clientX); });
  ['pointerup','pointercancel'].forEach(n=>el.addEventListener(n,()=>{ on=false; }));
}
function svsSave(){
  const e=_svs.ed; if(!e) return; const name=(e.name||'').trim();
  if(!name){ const i=document.getElementById('svsNm'); if(i) i.focus(); return; }   // 흐린 버튼도 눌린다 — 이름 칸에 커서
  if(!e.id){
    const o=createSavedList(name); if(!o) return;
    if(o.col!==e.col) setSavedListCol(o.id,e.col);
    if(_svs.mode==='pick'){ const list=savedPlaces(), sp=list.find(x=>x.id===_svs.sp); if(sp){ sp.list=o.id; S.s('savedPlaces',list); } }   // 핀마크하다 만든 목록이면 그 장소를 바로 넣는다
  } else {
    if(e.id==='default') S.s('savedDefName', name==='저장됨'?'':name);
    else { const l=S.g('savedLists',[]), o=l.find(x=>x.id===e.id); if(o){ o.name=name; S.s('savedLists',l); } }
    setSavedListCol(e.id,e.col);
  }
  try{ refreshHomeMapPins&&refreshHomeMapPins(); }catch(er){}
  _profSavedSync();
  history.back();
}
async function svsDel(){
  const e=_svs.ed; if(!e||!e.id||e.id==='default') return;
  if(!await uiAsk(`'${_bmkListName(e.id)}' 목록을 삭제할까요?\n안에 있던 것은 '${_bmkListName('default')}'으로 옮겨요`,{ok:'삭제',danger:true})) return;
  deleteSavedList(e.id); try{ refreshHomeMapPins&&refreshHomeMapPins(); }catch(er){} _profSavedSync();
  history.back();
}
function _svsBack(){ _svs.view='list'; _svs.ed=null; if(document.activeElement&&document.activeElement.blur) document.activeElement.blur(); _svsRender(); }   // 뒤로가기 처리(js/16)에서 부른다

// ── 저장된 게시물(설정 메뉴) — 핀터레스트풍 2열 그리드 ──
// 사진 있으면 썸네일, 글만 있으면 색 배경 + 글 미리보기 텍스트 카드. 누르면 상세로.
const _SP_TXT_BG=['#FEF3C7','#DBEAFE','#FCE7F3','#DCFCE7','#EDE9FE','#FEE2E2','#CCFBF1','#FFEDD5'];
function _spTextBg(id){ let h=0; for(let i=0;i<id.length;i++) h=(Math.imul(h,31)+id.charCodeAt(i))>>>0; return _SP_TXT_BG[h%_SP_TXT_BG.length]; }

// 실제 장소명이 없는(임의 지점) 저장의 기본 이름 — 보강 검색을 건너뛸 판별용
const _GENERIC_PLACE_NAMES=['저장한 장소','선택한 장소'];
function openPlaceCard(data){ openPlacePage(data); }   // 예전 장소 창은 장소 페이지로 대체
// 저장한 장소 탭 → 공용 장소 상세로 통일
function openSavedPlaceDetail(id){
  const s=savedPlaces().find(x=>x.id===id);
  if(!s) return;
  _openSaved(s);
}
// 저장한 것을 여는 길은 하나(12-31 사용자 '끝난 축제라고 알려줘' — 지도의 저장 표시·프로필 핀마크 줄·알림 모두): 저장한 그것의 화면이 열려야 한다.
//  축제 = 하는 중·곧 시작이면 축제 화면, 끝났으면 `끝난 축제예요`라고 알리고 그 자리의 장소 화면 / 지역(둘러보기에서 핀마크) = 그 지역 둘러보기 / 그 밖 = 장소 화면
function _savedIsFest(s){ return s.cat==='축제' || (s.cat==='지역' && /(축제|페스티벌|빛초롱|해맞이|불꽃|트리|일출제)/.test(s.name||'')); }
// 끝난 축제인가 — 진짜 축제 목록을 받은 뒤에만 말한다(못 받은 날 하는 중인 축제를 끝났다고 하지 않게)
function _savedFestEnded(s){ return _savedIsFest(s) && typeof _evtSrc!=='undefined' && _evtSrc && _evtSrc.length>0 && !(typeof _festOfPlace==='function' && _festOfPlace(s)); }
function _openSaved(s){
  const d={name:s.name, lat:s.lat, lng:s.lng, placeId:s.placeId||null, cat:s.cat||null, savedId:s.id};
  const fv=(typeof _festOfPlace==='function')?_festOfPlace(s):null;
  if(fv && typeof openFest==='function'){
    // 내 프로필에서 열었으면 뒤로 = 보던 프로필 [저장] 칸 그대로(12-31 점검 ⑮ — 홈에 남았다)
    const pe=document.getElementById('s-profile'), from=(CURTAB==='profile'&&pe)?{y:pe.scrollTop, mode:(_PV.me&&_PV.me.mode)||'saved'}:null;
    window._festBackTo=from; openFest(fv.id);
    if(from) setTimeout(()=>{ window._festBackTo=null; const t=_backStack[_backStack.length-1]; if(t&&t.type==='homeSub'&&!t.after&&CURTAB==='home'){
      t.after=()=>{ goTab('profile',false); try{ if(_PV.me.mode!==from.mode) pvSetMode('me',from.mode); pe.scrollTop=from.y; }catch(e){} }; } },450);
    return; }
  if(_savedFestEnded(s)){ toast('끝난 축제예요'); d.cat='끝난 축제'; openPlacePage(d); return; }
  if(s.cat==='지역' && typeof _renderSearchRegion==='function'){
    _closeOverlaysThen(()=>{ if(CURTAB!=='search') goTab('search'); setTimeout(()=>_renderSearchRegion({name:s.name, lat:s.lat, lng:s.lng, cat:null, radius:10000, key:'rg:'+s.name, mode:null, one:null}),80); });
    return; }
  openPlacePage(d);
}
// 프로필 지도에 저장 장소 마커 추가(🔖 앰버 물방울 — 체크인 민트 티어와 시각적으로 구분)
function _addSavedPlaceOverlays(mapObj, markersArr, mapKey, underCk, skip){
  if(!mapObj) return;
  const cks=underCk?checkinsOf(ME&&ME.id):null;
  savedPlaces().forEach(s=>{
    if(!_validLatLng(s.lat,s.lng)) return;
    if(skip && skip(s)) return;
    if(cks && _markUnderCk(s,cks)) return;   // 체크인(명소) 표시가 있는 곳엔 저장 표시를 겹쳐 그리지 않는다
    const ov=_placePin(mapObj,s.lat,s.lng,'saved',{col:_svListCol(s.list),onclick:`openSavedPlaceDetail('${s.id}')`,title:esc(s.name||'')},3);
    markersArr.push({ov,pid:null,lat:s.lat,lng:s.lng});
  });
}

function fmtCount(n){ return n>=10000?(n/10000).toFixed(1).replace(/\.0$/,'')+'만':n>=1000?(n/1000).toFixed(1).replace(/\.0$/,'')+'k':String(n); }
// 팔로워·팔로잉 수 — 목록(followersOf·followingOf, js/10-demo.js)의 길이 그대로. 이름만 예전 것(fakeFollowStats)을 남겨 둔다.
function fakeFollowStats(uid){
  try{ return {followers:followersOf(uid).length, following:followingOf(uid).length}; }catch(e){ return {followers:0, following:0}; }
}
function fmtTime(ts){
  const d=Date.now()-ts, m=Math.floor(d/60000);
  if(m<1)return '방금 전';
  if(m<60)return m+'분 전';
  const h=Math.floor(m/60);
  if(h<24)return h+'시간 전';
  const dy=Math.floor(h/24);
  if(dy<7)return dy+'일 전';
  // 일주일 지나면 날짜로 ("7월 20일", 해가 다르면 "2025년 7월 20일")
  const dt=new Date(ts), now=new Date();
  return (dt.getFullYear()!==now.getFullYear()?dt.getFullYear()+'년 ':'')+(dt.getMonth()+1)+'월 '+dt.getDate()+'일';
}
// 남이 적은 글자를 화면에 넣을 때는 반드시 esc(). 따옴표까지 막아야 src="…"·title="…" 자리에서 명령으로 새지 않는다(12-28)
function esc(t){ return String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) }
// onclick="…('${escJs(이름)}')" 처럼 명령 안에 글자를 넣을 때 — esc()로는 막히지 않는다(브라우저가 되돌린 뒤 실행한다)
function escJs(t){ return String(t==null?'':t).replace(/[^0-9A-Za-z가-힣 _.-]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')) }
function ini(n){ return (n||'?').charAt(0).toUpperCase() }

