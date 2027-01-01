// ═══════════════════════════════════════════════
// TAB NAVIGATION
// ═══════════════════════════════════════════════
const HDR_TITLES={home:'PinSpot',map:'지도',post:'글 쓰기',notifications:'소식',search:'검색',messages:'메시지',profile:'프로필'};
// 쓰던 글 — 글자나 사진이 있으면 '쓰던 글', 없으면 고른 위치·체크인만 있는 빈 상태
function _postDraftHas(){ const t=document.getElementById('pta'); return !!((t&&t.value||'').trim()) || (typeof selImgs!=='undefined' && selImgs.length>0 && !(selEdit.length===selImgs.length && selEdit.every(m=>m&&m.card&&!_stHasT(m)&&!(m.stks||[]).length&&!m.pov))); }   // 미리 깔린 빈 글 카드만 있으면 쓰던 글이 아니다(12-29)
function _postDraftClear(){
  const t=document.getElementById('pta'); if(t){ if(t.value) localStorage.removeItem('ps_ptaKeep'); t.value=''; }
  const c=document.getElementById('charC'); if(c) c.textContent='0 / 500';
  try{ rmImg(); }catch(e){}
  postLoc=null; postScope='spot'; _ckPreviewId=null;
  try{ _collapseCkPlaceList(); updateLocTxt(); _updateSubBtn(); }catch(e){}
}
// 앱이 꺼지기 전에 쓰던 글자를 되살린다(사흘까지, 핀만 — 모먼트는 글 칸이 없다)
function _ptaBack(){ const t=document.getElementById('pta'), k=S.g('ptaKeep',null); if(!t || t.value || !k || !k.t || (typeof _ed!=='undefined'&&_ed) || Date.now()-k.at>3*DAY) return;
  setTimeout(()=>{ if(CURTAB!=='post' || postKind!=='pin' || t.value || (typeof _ed!=='undefined'&&_ed)) return; t.value=k.t; onPta(); toast('쓰던 글을 그대로 살려 두었어요'); },60); }
function goTab(tab, _pushHist=true){
  // 글쓰기 화면을 떠날 때: 쓰던 글(글자·사진)이 있으면 남겨둘지 묻고, 없으면 고른 위치·체크인을 조용히 처음 상태로
  if((CURTAB==='post')!==(tab==='post') && typeof _mkStep!=='undefined' && _mkStep!==1){ _mkStep=1; if(typeof _mkStepUI==='function') _mkStepUI(); }   // 글쓰기는 들어올 때 항상 ① 위치부터
  if(CURTAB==='post' && tab!=='post' && typeof _ed!=='undefined' && _ed) _edLeave();   // 올린 글을 고치던 중
  else if(CURTAB==='post' && tab!=='post'){
    if(_postDraftHas()) uiAsk('쓰던 글이 있어요. 남겨둘까요?\n남겨두면 글쓰기 화면에 그대로 있어요.',{ok:'남겨두기', no:'지우기', dismiss:true}).then(keep=>{ if(!keep){ _postDraftClear(); toast('쓰던 글을 지웠어요'); } });
    else _postDraftClear();
  }
  if(typeof closePlaceInfo==='function') closePlaceInfo();   // 장소 정보 시트 닫기
  if(typeof _resetBars==='function') _resetBars();           // 탭 전환 시 헤더·탭바 표시 상태로 복귀
  if(_pushHist && !_noTabHist && tab!==CURTAB) _pushHistory({type:'tab', tab:CURTAB});
  document.querySelectorAll('.tb').forEach(t=>t.classList.remove('active'));
  const t=document.getElementById('tb-'+tab);
  if(t) t.classList.add('active');
  CURTAB=tab;
  _syncScr();
  document.getElementById('hdrTitle').textContent='PinSpot';   // 모든 탭에서 로고 고정(SVG 초안, 12-15)
  const cv=document.getElementById('chatView');
  if(cv&&cv.classList.contains('open')&&tab!=='messages') cv.classList.remove('open');
  if(tab==='home'){ setTimeout(()=>{ initHomeMap(); if(homeMapObj) homeMapObj.relayout(); },80); }
  if(tab==='map'){ setTimeout(()=>initMap(),80); }
  if(tab!=='map'&&mapPinMode){ cancelMapPin(); }
  if(tab==='notifications'){ enterNewsTab(); }
  if(tab==='search'){ enterSearchTab(); }
  if(tab==='messages'){ renderMessages(); }
  if(tab==='profile'){ renderProfile(); setTimeout(fitProfMapToPins,120); }
  if(tab==='post'){ _ptaBack(); setAvatar(document.getElementById('pfAv'),ME,'s'); document.getElementById('pfName').textContent=ME.name; setPostScope('spot'); updateLocTxt(); setPostKind(postKind||'moment'); toggleKindPick(false); _ckAutoOpen(); _ckPreviewId=null; setTimeout(_initPostMap,80); }
}

// 로고/홈 탭 탭 → 새로고침 + 피드 맨 위로 스크롤(앱 처음 켠 화면처럼 지도+피드 최상단).
// 단, 지도 위치(FEED_LOC/현재 보는 곳)는 유지 — 내 GPS 복귀는 지도 우측 하단 '내 위치' 버튼만 담당.
function _ptrInd(){ let el=document.getElementById('ptrInd'); if(!el){ el=document.createElement('div'); el.id='ptrInd'; el.style.display='none'; document.body.appendChild(el); } return el; }
function homeRefresh(){
  _feedFocus=null;
  if(typeof _feedMixReroll==='function') _feedMixReroll();   // 새로고침하면 묶음(hot·popular·festival) 순서를 다시 섞는다
  // 쌓인 화면을 닫고 기록을 되감은 뒤에 홈이 켜진다 — 맨 위로 올리기까지 그 안에서 해야 한다(숨은 화면은 스크롤이 안 먹음)
  _tabFresh(()=>{
    goTab('home');
    if(homeMapExpanded) collapseHomeMap();
    // 홈 탭 = "맨 처음 화면": 더보기 모드·내 주변 모드를 빠져나와 전국 피드 맨 위로
    _homeSub=null; _homeSubStack=[]; _homeRestTok++;
    if(_homeScope!=='nation'){ _homeScope='nation'; _homeActiveKey=null; _homeActive=null; }
    _renderHomeModeLabel();
    renderFeed();
    if(mapReady) refreshMapPins();
    const home=document.getElementById('s-home'); if(home) home.scrollTop=0;
    const strip=document.getElementById('popStripScroll'); if(strip) strip.scrollLeft=0;
    toast('새로고침했어요');   // 당겨서 새로고침과 같은 말
  });
}

// ═══════════════════════════════════════════════
// FEED
// ═══════════════════════════════════════════════
function renderFeed(){
  const wrap=document.getElementById('feedWrap');
  rankEvents();   // 기준 위치(핀/내위치)가 바뀌었으면 축제 정렬도 다시 계산

  // 서브모드(핫플/명소 더보기): 그 범위 안 게시물만
  if(_homeSub && _homeSub.type==='region'){
    renderNewsFeed(wrap,{region:_homeSub.g});
    if(homeMapReady && homeMapObj){
      const g=_homeSub.g; homeMapObj.setLevel(_rangeLevel(g.radius)); homeMapObj.setCenter(kll(g.lat,g.lng));
      _homeSyncFirst();
    }
    return;
  }
  if(_homeSub){
    _renderSubModeFeed(wrap);
    if(homeMapReady){ _homeActiveKey=null; _homeActive={type:_homeSub.type, g:_homeSub.g, p:null}; _homeFocusActive(_homeActive,true); }
    return;
  }
  // 전국 모드(기본): 내 주변 최근 + 친구 + 전국 인기 + 🔥핫플 섹션 + ⭐인기명소 섹션
  // 홈 피드 구성은 하나: 내 위치(반경) 글 + 🔥hot·⭐popular 섹션(SVG). ◎(내 주변)도 같은 구성이고 라벨/뒤로만 다르다.
  // 핀 탭 100m 포커스(_feedFocus)일 때만 아래 옛 반경 피드를 쓴다.
  if(!_feedFocus){
    renderNewsFeed(wrap);
    if(homeMapReady) _homeSyncFirst();
    return;
  }
  // '가볼 만한 곳' 모드면 게시물 대신 관광지·문화시설·축제 목록을 보여준다.
  if(_homeFeedMode==='places'){ _renderHomePlaces(wrap); if(homeMapReady) refreshHomeMapPins(); return; }

  const now=Date.now();
  // 핀 탭(_feedFocus) 시 그 위치 반경 100m, 아니면 FEED_LOC/LOC + 현재 반경
  const focus=_feedFocus;
  const base = focus || FEED_LOC || LOC;
  const radius = focus ? 100 : RADIUS;

  let posts=S.visiblePosts();   // 차단한 사용자 글 제외
  // 만료된 모먼트(24시간 지난 moment)는 홈 피드에서 제외
  posts=posts.filter(p=> !(p.kind==='moment' && (now-p.ts)>DAY));
  if(base){
    posts=posts.filter(p=>{
      // '이 동네' 글: 정확 위치 대신 반경 2km 내 사용자 피드에 노출(핀 포커스 모드에선 제외)
      if(p.area) return !focus && dist(base.lat,base.lng,p.lat,p.lng)<=2000;
      return radius>=99999||dist(base.lat,base.lng,p.lat,p.lng)<=radius;
    });
  }
  // 정렬: 진행 중 모먼트(24h 이내)를 최신순으로 맨 위, 그 아래는 나머지(핀 등)를 좋아요순
  const isActiveMoment=p=> p.kind==='moment' && (now-p.ts)<=DAY;
  const moments=posts.filter(isActiveMoment).sort((a,b)=>b.ts-a.ts);
  const rest=posts.filter(p=>!isActiveMoment(p)).sort((a,b)=>(b.likes||0)-(a.likes||0) || b.ts-a.ts);
  posts=[...moments,...rest];

  wrap.innerHTML='';
  const locLabel=focus?'이 위치':(FEED_LOC?(FEED_LOC.label||'선택 위치'):'주변');
  const top=document.createElement('div');
  top.className='feed-top';
  top.innerHTML=`<h3>${esc(locLabel)} 게시물 ${posts.length}개</h3>
    <span class="r-now">${uiIcon(P_TARGET,14)} ${focus?'100m':fmtR(RADIUS)} 이내</span>`;
  wrap.appendChild(top);

  if(!posts.length){
    // 빈 상태 — 다음 행동 3개: 반경 넓히기(3km까지) / 전국 보기 / 첫 글 쓰기
    const nextR = RADIUS_OPTS.find(o=>o.v>RADIUS);
    const widen = (!focus && nextR) ? `<button class="ebtn" onclick="setRadius(${nextR.v})">${fmtR(nextR.v)}로 넓히기</button>` : '';
    wrap.innerHTML+=`<div class="empty"><div class="ei">🌍</div><h4>${focus?'이 위치엔 아직 글이 없어요':`${fmtR(RADIUS)} 안에 아직 글이 없어요`}</h4><p>${focus?'핀을 다시 눌러 반경으로 돌아가거나':'조금 더 넓혀 보거나 전국에서 뜨는 곳을 둘러보세요.'}<br>이 동네 첫 글의 주인공이 되어도 좋고요</p>
      <div class="eacts">${widen}<button class="ebtn" onclick="setHomeScope('nation')">전국 보기</button><button class="ebtn pri" onclick="goTab('post')">+ 첫 글 쓰기</button></div></div>`;
    if(homeMapReady){ _homeActive=null; _homeActiveKey=null; refreshHomeMapPins(true); }
    return;
  }
  // 핫한 곳(가볼만한곳) 카드 하나를 피드 중간에 끼워넣는다(내 주변에서 가장 가까운 핫플). 핀 포커스 중엔 생략.
  const hotSlot = focus ? -1 : Math.min(4, posts.length-1);
  const hotCard = (hotSlot>=0) ? _nearestHotSpotCard(base) : null;
  // 게시물 사이에 축제 캐러셀을 끼워 넣는다(3번째 뒤, 이후 8개마다).
  posts.forEach((p,i)=>{
    wrap.appendChild(mkCard(p));
    if(hotCard && i===hotSlot){ wrap.appendChild(hotCard); }
    const isSlot = i===2 || (i>2 && (i-2)%8===0);
    if(EVENTS.length && isSlot && i<posts.length-1){
      wrap.appendChild(mkEvtCarousel());
    }
  });
  if(homeMapReady) _homeSyncFirst();
}
// 핫한 곳(핫플 묶음) 중 base(내 위치)에서 가장 가까운 한 곳의 카드. 피드 중간 삽입용. 없으면 null.
//   판정은 공용 핫 판정(_computeHotPlaces, 서로 다른 사람 HOT_PPL=4명)을 그대로 사용. 탭 → 기존 장소 상세(openPlaceDetail).
function _nearestHotSpotCard(base){
  let list=_hotPlaceList().filter(g=>_validLatLng(g.lat,g.lng));
  if(base){   // 내 주변(≈20km) 핫플만, 가까운 순
    list=list.filter(g=>dist(base.lat,base.lng,g.lat,g.lng)<=20000)
             .sort((a,b)=>dist(base.lat,base.lng,a.lat,a.lng)-dist(base.lat,base.lng,b.lat,b.lng));
  }
  if(!list.length) return null;
  const w=document.createElement('div'); w.className='hotplace-list';
  w.appendChild(_mkHotPlaceCard(list[0]));
  return w;
}

// 피드 사이에 끼어드는 가로 스크롤 축제 캐러셀(+ 페이지 인디케이터 점)
function mkEvtCarousel(list, regionName){
  const sec=document.createElement('div');
  sec.className='evt-carousel-sec';
  const base=_evtBase();
  const cards=(list||EVENTS).map(ev=>_evtCardHtml(ev,base)).join('');
  sec.innerHTML=`
    <div class="evt-carousel-hdr"><b style="display:inline-flex;align-items:center;gap:5px"><span style="color:var(--brand-strong);line-height:0">${uiIcon(P_COMPASS,20)}</span>${regionName?esc(regionName)+' 축제·행사':'주변에 가볼 만한 곳'}</b><span class="evt-carousel-more">전체보기 ›</span></div>
    <div class="evt-carousel-scroll">${cards}</div>`;
  sec.querySelector('.evt-carousel-more').onclick=()=>openEvtFull();
  return sec;
}

// ── 공용 UI 심볼 ──
// 브랜드 핀(물방울) — 지도 마커와 동일 실루엣. size=높이(px), 폭은 26:34 비율.
// fill: 'grad'(그라데이션)|색값|생략 시 currentColor. size≥16 → 흰 점 3개, ≤12 → 실루엣만(작은 크기에서 점은 얼룩짐).
function brandPin(size, fill){
  const w=+(size*26/34).toFixed(2);
  const f = fill==='grad' ? 'url(#sunsetGrad)' : (fill||'currentColor');
  const dots = size>=16 ? '<circle cx="8.5" cy="13.5" r="1.7" fill="#fff"/><circle cx="13" cy="13.5" r="1.7" fill="#fff"/><circle cx="17.5" cy="13.5" r="1.7" fill="#fff"/>' : '';
  return `<svg class="ui-pin" viewBox="0 0 26 34" fill="none" aria-hidden="true" style="width:${w}px;height:${size}px;vertical-align:-.16em;flex-shrink:0"><path d="M13 33C13 33 24 20.4 24 13.5A11 11 0 1 0 2 13.5C2 20.4 13 33 13 33Z" fill="${f}"/>${dots}</svg>`;
}
// 아웃라인 아이콘(24×24, sw2, currentColor) — path 문자열을 받아 size(px)로 렌더.
// 설정·메뉴·공유 줄 왼쪽 아이콘: 이모지 대신 굵기·색이 같은 선 아이콘(기기마다 모양이 달라지지 않게). 새로 그려지는 줄도 자동으로 바뀐다.
const _LI={"📲": "<rect x=\"6\" y=\"2.8\" width=\"12\" height=\"18.4\" rx=\"2.6\"/><path d=\"M12 8v7M9 12l3 3 3-3\"/>", "👋": "<circle cx=\"10\" cy=\"8\" r=\"3.6\"/><path d=\"M3.5 20a6.5 6.5 0 0 1 13 0\"/><path d=\"M19 8v6M16 11h6\"/>", "❤": "<path d=\"M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z\"/>", "🔥": "<path d=\"M12 21a6 6 0 0 0 6-6c0-3-2-5-3-7-1 2-2 3-3 3 0-3-1-6-3-8 0 4-3 6-3 10a6 6 0 0 0 6 8Z\"/>", "🎪": "<path d=\"M3 20 12 5l9 15Z\"/><path d=\"M12 3v17M9.5 20l2.5-5 2.5 5\"/>", "☕": "<path d=\"M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z\"/><path d=\"M16 10h2a2.5 2.5 0 0 1 0 5h-2\"/><path d=\"M8 3v3M12 3v3\"/>", "🍽": "<path d=\"M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10\"/><path d=\"M17 3c-2 1-3 3.5-3 6.5V13h3V3ZM17 13v8\"/>", "📌": "<path d=\"M12 21.5s7-6.3 7-11.8a7 7 0 1 0-14 0c0 5.5 7 11.8 7 11.8Z\"/><path d=\"M9 9.7v.01M12 9.7v.01M15 9.7v.01\"/>", "🔍": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"M20 20l-3.6-3.6\"/>", "⛔": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M5.6 5.6l12.8 12.8\"/>", "🚩": "<path d=\"M5 21V4\"/><path d=\"M5 4h12l-2.5 4 2.5 4H5\"/>", "🔖": "<path d=\"M6 3h12v18l-6-4.5L6 21Z\"/>", "🗑": "<path d=\"M4 7h16\"/><path d=\"M9 7V4h6v3\"/><path d=\"M6 7l1 13h10l1-13\"/><path d=\"M10 11v6M14 11v6\"/>", "🔔": "<path d=\"M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z\"/><path d=\"M10 20a2 2 0 0 0 4 0\"/>", "📍": "<path d=\"M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.4\"/>", "💬": "<path d=\"M4 5h16v11H9l-5 4Z\"/>", "🙂": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8.5 14.5a4.5 4.5 0 0 0 7 0\"/><path d=\"M9 9.5v.5M15 9.5v.5\"/>", "🖼": "<rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"2\"/><circle cx=\"9\" cy=\"10\" r=\"1.6\"/><path d=\"M20.5 15.5l-5-5-8 9\"/>", "🧭": "<circle cx=\"12\" cy=\"12\" r=\"9.5\"/><path d=\"M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5Z\"/>", "🧑💻": "<path d=\"M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14\"/>", "🚪": "<path d=\"M10 4H5v16h5\"/><path d=\"M14 8l4 4-4 4\"/><path d=\"M18 12H9\"/>", "🗺": "<path d=\"M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z\"/><path d=\"M9 4v13M15 6.5v13\"/>", "🔒": "<rect x=\"5\" y=\"10.5\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 10.5V8a4 4 0 0 1 8 0v2.5\"/>", "📷": "<path d=\"M4 8h3.5L9 5.5h6L16.5 8H20v11H4Z\"/><circle cx=\"12\" cy=\"13.2\" r=\"3.3\"/>", "📡": "<circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14\"/>", "📄": "<path d=\"M7 3h7l4 4v14H7Z\"/><path d=\"M14 3v4h4\"/><path d=\"M10 12h5M10 16h5\"/>", "📂": "<path d=\"M3.5 6.5h6l2 2.5h9v10h-17Z\"/>", "👁": "<path d=\"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"2.8\"/>", "🎯": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 1.5V4M12 20v2.5M1.5 12H4M20 12h2.5\"/>", "🌐": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18\"/>", "✨": "<path d=\"M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z\"/><path d=\"M19 16v4M17 18h4\"/>", "✓": "<path d=\"M5 12.5l4.5 4.5L19 7\"/>", "✏": "<path d=\"M4 20l1-4L16.5 4.5l3 3L8 19Z\"/><path d=\"M14.5 6.5l3 3\"/>", "⚡": "<path d=\"M13 2.5 5 13.5h6l-1 8 8-11h-6Z\"/>", "⚠": "<path d=\"M12 4l9.5 16h-19Z\"/><path d=\"M12 10v4.5M12 17.5v.3\"/>", "💚": "<path d=\"M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z\"/>", "👤": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4.5 20.5a7.5 7.5 0 0 1 15 0\"/>", "📸": "<rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"3\"/><circle cx=\"9\" cy=\"9.5\" r=\"1.7\"/><path d=\"M20.5 15.5l-5-5-9 9.5\"/>", "🔗": "<path d=\"M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1\"/><path d=\"M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1\"/>", "⋯": "<path d=\"M6 12v.01M12 12v.01M18 12v.01\"/>"};
_LI['🌍']=_LI['🌐'];
_LI['🙈']='<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.6"/><path d="M4 4l16 16"/>';   // 관심 없음(눈에 빗금)   // 빈 화면 그림에 쓰는 지구 = 같은 선 그림
function _lineIcons(root){
  // 설정·메뉴 줄(.s-ico) + 알림 줄(.ntf-icon) + 검색 자동완성 줄(.sac-em) + 프로필 격자의 종류 뱃지(.pg-kind)
  // + 빈 화면의 큰 그림(.ei)도 이모지 대신 같은 선 그림으로(12-25 점검 — 메시지 빈 화면만 선 그림이고 나머지는 이모지였다)
  (root||document).querySelectorAll('.s-ico:not(.li),.ntf-icon:not(.li),.sac-em:not(.li),.pg-kind:not(.li),.empty .ei:not(.li)').forEach(el=>{
    if(el.children.length) return;
    const key=(el.textContent||'').replace(/[\uFE0F\u200D\s]/g,''), p=_LI[key]; if(!p) return;
    el.classList.add('li');
    if(el.classList.contains('ei')){ el.innerHTML=`<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`; }
    else if(el.classList.contains('s-ico')){ if(/FEF2F2/i.test(el.getAttribute('style')||'')) el.classList.add('red'); el.innerHTML=uiIcon(p,18); }
    else if(el.classList.contains('pg-kind')){ el.innerHTML=uiIcon(p,11); if(key==='⚡'){ el.style.color='#F5B301'; const v=el.firstElementChild; if(v) v.style.fill='#F5B301'; } }
    else el.innerHTML=uiIcon(p, el.classList.contains('ntf-icon')?19:16);
  });
}
let _liT=0;
function _lineIconsWatch(){ _lineIcons(); try{ new MutationObserver(()=>{ if(_liT) return; _liT=requestAnimationFrame(()=>{ _liT=0; _lineIcons(); }); }).observe(document.body,{childList:true,subtree:true}); }catch(e){} }
function uiIcon(paths, size){
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:${size}px;height:${size}px;vertical-align:-.16em;flex-shrink:0">${paths}</svg>`;
}
const P_BUBBLE='<path d="M20 4H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3v4l4-4h9a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z"/>'; // 말풍선(꼬리 왼쪽) = 모먼트
const P_MEGA='<path d="M4 9.5 15 5.5v13L4 14.5Z"/><path d="M6 14.3v2.7a1.6 1.6 0 0 0 3.2 0v-1.6"/><path d="M18 9a4 4 0 0 1 0 6"/>'; // 확성기 = 동네
const P_TARGET='<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 1.5V4M12 20v2.5M1.5 12H4M20 12h2.5"/>'; // 동심원 타겟 = 반경
const P_MAP='<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z"/><path d="M9 4v13M15 6.5v13"/>'; // 접힌 지도
const P_COMPASS='<circle cx="12" cy="12" r="9.5"/><path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5Z"/>'; // 나침반
const P_FLAME='<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>'; // 불꽃(인기)

// ── 액션 아이콘(얇은 아웃라인 SVG) ──
// 빈 화면 그림 = 로고와 같은 보라 물방울 + 흰 점 3개(12-22 사용자: 빨간 압정 이모지는 옛날 그림)
const IC_EI_PIN='<svg viewBox="0 0 26 34" aria-hidden="true" style="width:44px;height:57px;display:block;margin:0 auto"><path d="M13 33C13 33 24 20.4 24 13.5A11 11 0 1 0 2 13.5C2 20.4 13 33 13 33Z" fill="url(#psP)"/><circle cx="8.6" cy="13.5" r="1.7" fill="#fff"/><circle cx="13" cy="13.5" r="1.7" fill="#fff"/><circle cx="17.4" cy="13.5" r="1.7" fill="#fff"/></svg>';
const IC_HEART='<svg class="ic ic-heart" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
const IC_CMT='<svg class="ic ic-cmt" viewBox="0 0 24 24"><path d="M21 11.5c0 3.95-4.03 7.15-9 7.15-1.1 0-2.16-.16-3.14-.45L3.5 19.5l1.4-3.6C3.7 14.66 3 13.15 3 11.5 3 7.55 7.03 4.35 12 4.35s9 3.2 9 7.15z"/></svg>';
// 공유 아이콘 — 상자에서 화살표가 오른쪽 위로 나가는 형태(외부로 공유)
const IC_SHARE='<svg class="ic ic-share" viewBox="0 0 24 24"><path d="M20.19 12.86A10.00 5.25 0 1 1 3.81 12.86"/><path d="M12 15.88V3.88M7.75 8.12 12 3.88l4.25 4.25"/></svg>';   // 공유 = 바닥의 둥근 자리(위쪽이 뚫림)에서 위로 나가는 화살표 — "이 자리를 보낸다"(12-21 사용자 결정, 인스타식 네모 화살표 대신). 옆 저장·하트와 같은 키(위아래 약 18)로 그린다
const IC_EYE='<svg class="ic ic-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
// 핀마크(장소 저장) — 핀 외곽선 + 하트
// 핀마크(장소 저장) 버튼 그림 = 글 저장과 같은 리본(12-21 사용자: '지도에만 동그라미+발자국, 나머지는 그냥 저장으로')
// [게시물 더보기] 그림(12-23 사용자 결정 G안): 종이 + 같은 길이 글 줄 두 개 + 오른쪽 아래 귀퉁이에서 나가는 화살표
const IC_MORE='<svg class="ic-more" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19.5 10.5V5.7a2.2 2.2 0 0 0-2.2-2.2H5.7a2.2 2.2 0 0 0-2.2 2.2v12.6a2.2 2.2 0 0 0 2.2 2.2H10"/><path d="M7 8h9M7 11.5h9"/><path d="M13.5 17h8.5M18.3 13.3l3.7 3.7-3.7 3.7"/></svg>';
const IC_PM='<svg class="ic-pm" viewBox="0 0 24 24" aria-hidden="true"><path class="pm-h" d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>';
const IC_BM='<svg class="ic ic-bm" viewBox="0 0 24 24"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg>';
// 핀 물방울에서 점 세 개를 뺀 형태(빈 물방울) — 가볼 만한 곳 카드의 '게시물 수'용
const IC_PINDROP='<svg class="ic ic-pin" viewBox="0 0 24 28"><path d="M12 1C6 1 2 5.5 2 11c0 6 6 12 10 16 4-4 10-10 10-16 0-5.5-4-10-10-10Z"/></svg>';
// 동그라미 말풍선(댓글) — 메시지(네모 말풍선)와 구분
const IC_CMT_ROUND='<svg class="ic ic-cmt" viewBox="0 0 24 24"><path d="M12 3.5a8.5 8.5 0 0 1 0 17c-1.3 0-2.5-.3-3.6-.8L4 21l1.4-4.2A8.5 8.5 0 0 1 12 3.5Z"/></svg>';
// 헤더 우측 액션(SVG 스펙 순서): 저장 · 공유 · 좋아요 n
// 글 버튼 줄(12-22 사용자 결정): 사진 바로 아래(사진 없으면 글 아래) 한 줄 — 좋아요 n · 댓글 n · 공유 …… 저장 n(오른쪽 끝).
//  게시물 상세 창도 같은 줄을 쓴다. 모먼트는 저장 없음.
function _postActionsHtml(p, withPrev){
  const liked=p.likedBy&&p.likedBy.includes(ME.id), nC=_visCmts(p).length;
  const nS=(typeof _postSaves==='function')?_postSaves(p):0;
  // 피드 카드에선 버튼 줄 왼쪽 빈 곳에 댓글 한 줄 미리보기 — 12-22 사용자. 상세 창엔 없음
  const top=withPrev?_topComment(p):null;
  // 미리보기는 보여 주기만 한다(12-23 사용자: 누르면 아무 일 없음 — 댓글을 다 보려면 말풍선)
  const prev=top?`<span class="pc-prev"><b>${esc(top.uname||'')}</b>${esc((top.txt||'').replace(/\s+/g,' '))}</span>`:'';
  // 순서(12-22 사용자): 댓글 · 좋아요 · 공유 · 저장 — 모두 오른쪽 끝. 모먼트는 저장 없음
  return `${prev}<button class="act-btn dt-cmt" onclick="_postCmtTap('${p.id}',this,event)" aria-label="댓글 ${nC}개">
        ${IC_CMT_ROUND}<span class="act-n">${_cntTxt(nC)}</span>
      </button>
      <button class="act-btn${liked?' liked':''}" onclick="toggleLike('${p.id}',event)" aria-label="좋아요">
        ${IC_HEART}<span class="act-n">${_cntTxt(p.likes)}</span>
      </button>
      <button class="act-btn act-share" onclick="sharePost('${p.id}',event)" aria-label="공유">
        ${IC_SHARE}
      </button>
      ${p.kind==='moment'?'':`<button class="act-btn bm-btn${_postBookmarkOn(p)?' saved':''}" data-pid="${p.id}" onclick="postBookmarkTap('${p.id}',event)" aria-label="저장">
        ${IC_BM}<span class="act-n bm-n">${_cntTxt(nS)}</span>
      </button>`}`;
}
const _cntTxt=n=>(n>0?fmtCount(n):'');   // 0은 숫자를 비운다(12-22)
function _postCmtTap(id,btn,ev){
  if(ev) ev.stopPropagation();
  if(btn.closest('#mo-detail')){ const i=document.getElementById('dtCmtInp'); if(i) i.focus(); return; }
  // 피드 카드: 말풍선을 누르면 게시물 상세 창이 열리고 댓글 자리로 간다(12-23 사용자 — 카드 안에서 펼치지 않음)
  openCmtView(id);
}
// 푸터: 댓글(동그라미 말풍선 + 인기/최상단 댓글 미리보기) ............ 👁 조회수
// 보이는 댓글 = 차단한 사람 댓글을 뺀 것(12-23 밤 점검: 차단해도 댓글 미리보기·상세에 그 사람 댓글이 남았다)
function _visCmts(p){ const cs=p.cmts||[]; if(!cs.length) return cs; const b=S.g('blocked',[]); return b.length ? cs.filter(c=>!b.includes(c.uid)) : cs; }
function _topComment(p){
  const cs=_visCmts(p); if(!cs.length) return null;
  return cs.slice().sort((a,b)=>((b.likes||0)-(a.likes||0))||(a.ts-b.ts))[0];
}
function _postFootHtml(p){
  const n=(p.cmts||[]).length, top=_topComment(p);
  const prev = top ? `<span class="pc-cmt-prev"><b>${esc(top.uname||'')}</b>${esc((top.txt||'').replace(/\s+/g,' '))}</span>`
                   : `<span class="pc-cmt-prev">첫 댓글을 남겨보세요</span>`;
  // 댓글 한 줄 미리보기를 누르거나 오른쪽 '펼치기'를 누르면 그 자리에서 글 전체 + 댓글이 펼쳐진다(12-22 사용자: 펼치면 접기, 접으면 펼치기)
  return `<button class="act-btn pc-cmt" onclick="_postCmtsOpen(this,event)" aria-label="댓글 ${n}개 펼치기">
        ${IC_CMT_ROUND}<span class="pc-cmt-lbl">댓글${n?' '+fmtCount(n):''}</span>${prev}
      </button>${n?`<button class="pc-cmt-open" onclick="_postCmtsOpen(this,event)">펼치기</button>`:''}
      <span class="act-btn act-views" aria-label="조회수">
        ${IC_EYE}<span class="act-n">${_fmtViews(p.views||0)}</span>
      </span>`;
}
// 글(12-22 사용자 결정): 사진 있는 글은 첫 줄, 사진 없는 글은 사진 한 장 높이만큼(카드 폭과 같은 높이)까지 보여 준다.
//  그보다 길 때만 '더보기'. 진짜로 넘치는지는 화면에 그린 뒤 잰다(_postBodyFit) — 다 들어가면 더보기를 지운다.
//  더보기(또는 접힌 글)를 누르면 그 자리에서 글 전체와 댓글이 펼쳐진다(_postBodyOpen, 새 창 없음).
//  펼친 글을 누르면 게시물 상세 창.
function _postBodyHtml(p){
  const t=(p.txt||'').trim(); if(!t) return '';
  const photo=_postImgs(p).length>0;
  const nl=(t.match(/\n/g)||[]).length;
  const maybe = photo ? (t.length>14 || nl>0) : (t.length>120 || nl>4);
  // 글만 쓴 모먼트(p.tcard)는 글이 카드 그림 안에 있으니 피드에선 글 줄을 숨기고, 상세 창에서만 보인다(12-22)
  return `<div class="pc-body${maybe?' clamp':''}${photo?'':' clampsq'}${p.tcard?' tc-hide':''}" onclick="_postBodyTap(this,event,'${p.id}')"><div class="pc-txt">${esc(t)}</div>${maybe?`<button class="pc-more" onclick="togglePostBody(this,event)">더보기</button>`:''}</div>`;
}
function _postBodyFit(b){
  if(!b || !b.classList.contains('clamp') || b.closest('#mo-detail')) return;
  const t=b.querySelector('.pc-txt'); if(!t || !t.clientHeight) return;   // 아직 화면에 없음 → 그대로 둔다
  if(t.scrollHeight<=t.clientHeight+2){ b.classList.remove('clamp'); const m=b.querySelector('.pc-more'); if(m) m.remove(); }
}
function _postBodyTap(b,ev,id){
  if(b.closest('#mo-detail')) return;
  if(b.classList.contains('clamp')){ _postTextOpen(b); return; }
  openDetail(id);
}
// 글 '더보기'는 글만 펼친다(12-23 사용자: 댓글은 말풍선을 눌렀을 때만). 펼친 글 끝에 작은 '접기'.
function _postTextOpen(b){
  if(!b) return;
  b.classList.remove('clamp'); const m=b.querySelector('.pc-more'); if(m) m.remove();
  if(!b.closest('#mo-detail') && !b.querySelector('.pc-less')) b.insertAdjacentHTML('beforeend','<button class="pc-less" onclick="_postTextFold(this,event)">접기</button>');
  _hpRefit(b.closest('.post-card'));
}
function _postTextFold(btn,ev){
  if(ev) ev.stopPropagation();
  const b=btn.closest('.pc-body'); if(!b) return; btn.remove();
  b.classList.add('clamp'); b.insertAdjacentHTML('beforeend','<button class="pc-more" onclick="togglePostBody(this,event)">더보기</button>'); _postBodyFit(b);
  const card=b.closest('.post-card'); _hpRefit(card);
  const r=card&&card.getBoundingClientRect(); if(r && r.top<0) card.scrollIntoView({block:'start',behavior:'smooth'});
}
const CMT_INLINE_MAX=5;
// 말풍선을 누르면 댓글만 그 자리에 펼친다(글은 그대로, 12-23 사용자)
function _postBodyOpen(b, cardIn){
  const card=b?b.closest('.post-card'):cardIn; if(!card || card.closest('#mo-detail')) return;
  const pid=card.dataset.pid||card.id.replace(/^pc-/,'');
  const p=S.posts().find(x=>x.id===pid); if(!p) return;
  const foots=[...card.querySelectorAll('.pc-foot')]; foots.forEach(e=>e.remove());
  card.querySelectorAll('.pc-cmts').forEach(e=>e.remove());
  const cs=(p.cmts||[]).slice().sort((x,y)=>x.ts-y.ts);
  const box=document.createElement('div'); box.className='pc-cmts';
  box._foots=foots;
  box.innerHTML=cs.slice(0,CMT_INLINE_MAX).map(c=>`<div class="pcc-row"><b onclick="event.stopPropagation();openUserProf('${c.uid}')">${esc(c.uname||'')}</b>${c.here?'<span class="here-badge sm">체크인</span>':''} ${esc(c.txt||'')}</div>`).join('')
    + `<div class="pcc-end">`
    + (cs.length>CMT_INLINE_MAX ? `<button class="pcc-all" onclick="event.stopPropagation();openDetail('${pid}')">댓글 ${cs.length}개 모두 보기</button>`
                               : `<button class="pcc-all" onclick="event.stopPropagation();openCmt('${pid}')">${cs.length?'댓글 달기':'첫 댓글 달기'}</button>`)
    + `<button class="pcc-fold" onclick="_postBodyFold(this,event)">접기</button></div>`;   // 12-22 사용자: 펼친 글·댓글 다시 접기
  card.appendChild(box);
  _hpRefit(card);
}
// 펼친 글·댓글을 처음 모양(글 줄임 + 더보기)으로 되돌린다. 카드 머리가 화면 위로 지나갔으면 카드 머리로 돌아온다.
function _postBodyFold(btn,ev){
  if(ev) ev.stopPropagation();
  const card=btn.closest('.post-card'); if(!card) return;
  const box=btn.closest('.pc-cmts');
  if(box){ (box._foots||[]).forEach(f=>card.appendChild(f)); box.remove(); }
  _hpRefit(card);
  const r=card.getBoundingClientRect(); if(r.top<0) card.scrollIntoView({block:'start',behavior:'smooth'});
}
function _postCmtsOpen(btn,ev){
  if(ev) ev.stopPropagation();
  const card=btn.closest('.post-card'); if(!card) return;
  if(card.closest('#mo-detail')){ const i=document.getElementById('dtCmtInp'); if(i) i.focus(); return; }
  const b=card.querySelector('.pc-body');
  if(b) _postBodyOpen(b); else _postBodyOpen(null, card);
}
// 묶음(옆으로 넘기는 칸) 안 글을 펼치거나 접으면 묶음 높이를 다시 맞춘다 — 접은 뒤 빈 칸이 남던 것(12-22)
function _hpRefit(card){ const sc=card&&card.closest('.hp-cards'); if(sc && typeof _hpFitH==='function') requestAnimationFrame(()=>_hpFitH(sc)); }
function togglePostBody(btn,ev){
  if(ev) ev.stopPropagation();
  const b=btn.closest('.pc-body'); if(b) _postTextOpen(b);
}

// 게시물 사진 목록 — 새 글은 p.imgs(배열), 옛 글/데모는 p.img(단일)
function _postImgs(p){ return ((p.imgs&&p.imgs.length)?p.imgs:(p.img?[p.img]:[])).map(_imgSrc).filter(Boolean); }
// 사진 렌더: 1장이면 단일, 여러 장이면 좌우 스와이프 캐러셀 + 인디케이터(1/N + 점)
// 모먼트 띠: 올린 뒤 지난 시간만큼 왼쪽에서 오른쪽으로 찬다(24시간 = 꽉 참). 1분마다 _moBarTick이 길이를 고친다.
// 방금 올린 모먼트도 띠가 보이게 한 칸(1/12)에서 시작해 24시간에 꽉 찬다(12-17 사용자 결정).
const MO_BAR_MIN=100/12;
function _moBarPct(ts){ const r=Math.max(0, Math.min(1, (Date.now()-ts)/DAY)); return MO_BAR_MIN + (100-MO_BAR_MIN)*r; }
function _moBarHtml(ts){ return `<div class="mo-bar" data-ts="${ts}"><i style="width:${_moBarPct(ts).toFixed(1)}%"></i></div>`; }
// 1분마다 모먼트 띠를 채우고, 화면에 떠 있는 동안 24시간이 지난 남의 모먼트는 그 자리에서 치운다
//  (12-22 고장 수정: 앱을 몇 시간 켜 둔 채 돌아오면 이미 사라진 모먼트가 피드에 남아, 누르면 '사라진 모먼트예요'만 떴다)
function _moBarTick(){
  document.querySelectorAll('.mo-bar[data-ts]').forEach(e=>{
    const ts=+e.dataset.ts, i=e.firstElementChild;
    if(Date.now()-ts>DAY){
      const card=e.closest('.post-card'); if(!card || card.closest('#mo-detail')) return;
      const p=S.posts().find(x=>x.id===(card.dataset.pid||card.id.replace(/^pc-/,'')));
      if(p && ME && p.uid===ME.id) return;            // 내 모먼트는 프로필에 남는다
      if(p && Date.now()-p.ts<=DAY){ e.dataset.ts=p.ts; if(i) i.style.width=_moBarPct(p.ts).toFixed(1)+'%'; return; }   // 견본 글 시각이 당겨진 경우
      card.remove(); return;
    }
    if(i) i.style.width=_moBarPct(ts).toFixed(1)+'%';
  });
}
// 앱을 오래(30분 넘게) 안 보다가 돌아오면: 견본 글 시각을 당기고, 홈이면 새로고침한 것처럼 맨 위부터 다시 그린다.
//  그 밖의 화면은 사라진 모먼트만 치운다.
let _hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){ _hiddenAt=Date.now(); return; }
  const away=_hiddenAt?Date.now()-_hiddenAt:0; _hiddenAt=0;
  try{ if(typeof _demoKeepFresh==='function') _demoKeepFresh(); }catch(e){}
  if(away>30*60*1000 && CURTAB==='home' && !_placeOpen && !document.querySelector('.overlay.on')){
    try{ homeRefresh(); }catch(e){}
  }
  _moBarTick();
});
function _postImgsHtml(p){
  const imgs=_postImgs(p);
  if(!imgs.length) return '';
  const ar=(p.ir>=0.5 && p.ir<=2) ? ` style="aspect-ratio:${+p.ir}"` : '';   // 사진 비율(없으면 1:1)
  if(imgs.length===1) return `<img class="pc-img"${ar} src="${imgs[0]}" alt="" onclick="_imgTap(this,event)">`;
  const slides=imgs.map(s=>`<img class="pc-img"${ar} src="${s}" alt="" onclick="_imgTap(this,event)">`).join('');
  const dots=imgs.map((_,i)=>`<span class="pid${i===0?' on':''}"></span>`).join('');
  // 컴퓨터(마우스)에서는 사진 위에 마우스를 올리면 ‹ › 화살표가 보인다(폰은 손가락으로 넘김 — 화살표 안 보임)
  return `<div class="pc-imgs"><div class="pc-imgs-scroll" onscroll="_pcImgScroll(this)">${slides}</div><div class="pc-imgs-count">1/${imgs.length}</div><div class="pc-imgs-dots">${dots}</div>`
    +(imgs.length<2?'</div>':`<button class="pc-imgs-nav prev" onclick="_pcImgNav(this,-1,event)" aria-label="이전 사진">‹</button><button class="pc-imgs-nav next" onclick="_pcImgNav(this,1,event)" aria-label="다음 사진">›</button></div>`);
}
// 캐러셀 스크롤 → 현재 몇 번째인지 카운터·점 갱신
function _hpCardsNav(btn,dir,e){
  if(e) e.stopPropagation();
  const sc=btn.parentElement.querySelector('.hp-cards'); if(!sc) return;
  const card=sc.firstElementChild; const w=card?card.getBoundingClientRect().width+parseFloat(getComputedStyle(sc).columnGap||getComputedStyle(sc).gap||0):sc.clientWidth;
  sc.scrollBy({left:dir*w, behavior:'smooth'});
}
function _pcImgNav(btn,dir,e){
  if(e) e.stopPropagation();
  const sc=btn.parentElement.querySelector('.pc-imgs-scroll'); if(!sc) return;
  const w=sc.clientWidth; const i=Math.round(sc.scrollLeft/w)+dir;
  sc.scrollTo({left:Math.max(0,i)*w, behavior:'smooth'});
}
function _pcImgScroll(el){
  const w=el.clientWidth||1, n=el.children.length;
  const i=Math.max(0,Math.min(n-1,Math.round(el.scrollLeft/w)));
  const box=el.parentElement;
  const cnt=box.querySelector('.pc-imgs-count'); if(cnt) cnt.textContent=(i+1)+'/'+n;
  box.querySelectorAll('.pc-imgs-dots .pid').forEach((d,j)=>d.classList.toggle('on',j===i));
  _tmTone(el);
}

// 좌표 → 동네(행정동) 이름 역지오코딩. 성공 결과만 ≈110m(소수 3자리) 단위로 캐시하고,
// 진행 중인 동일 좌표 요청은 콜백을 합쳐 중복 호출을 막는다(피드 다량 렌더 대비).
// 실패(카카오 미준비 등)는 캐시하지 않아 다음 호출 때 다시 시도한다.
const _dongCache={}, _dongWait={};
function _dongName(lat, lng, cb){
  const key=lat.toFixed(3)+','+lng.toFixed(3);
  if(_dongCache[key]){ cb(_dongCache[key]); return; }   // 성공 이름만 캐시됨
  if(_dongWait[key]){ _dongWait[key].push(cb); return; }
  _dongWait[key]=[cb];
  const done=(nm)=>{ if(!_dongWait[key]) return; const list=_dongWait[key]; delete _dongWait[key]; if(nm) _dongCache[key]=nm; list.forEach(f=>f(nm||null)); };
  setTimeout(()=>done(null), 6000);   // 안전망: 카카오 SDK 미로딩/응답 지연 대비
  _whenKakao(function(){              // 카카오(services 포함)가 준비된 뒤에 조회
    try{
      if(kakao.maps && kakao.maps.services){
        new kakao.maps.services.Geocoder().coord2Address(lng, lat, (res,status)=>{
          let nm=null;
          if(status===kakao.maps.services.Status.OK && res && res[0] && res[0].address){
            const a=res[0].address; nm=a.region_3depth_name||a.region_2depth_name||null;
          }
          done(nm);
        });
        return;
      }
    }catch(e){}
    done(null);
  });
}
// 카드의 장소 이름 탭 → 검색 탭의 장소 페이지(상세 모달·시트가 열려 있으면 닫고 이동)
// 장소 이름이 주소처럼 생겼으면(예: '인천 부평구 부평동 54-4') 동네 이름만 뽑는다. 못 뽑으면 '' → 좌표로 동네 조회.
// 주소처럼 생긴 이름: '시·도 이름으로 시작 + 둘째 마디가 시·군·구·읍·면·동·로·길로 끝남'(인천 부평구 …, 세종특별자치시 한누리대로 …).
//  (12-27 밤 점검 — 예전엔 시·도 이름으로 시작하기만 하면 주소로 쳐서 '서울 장미축제 행사장'·'부산 불꽃축제' 같은 장소 이름이 동 이름으로 바뀌어 보였다)
const _ADDR_RE=/^(서울|인천|부산|대구|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)\S*\s+\S*(시|군|구|읍|면|동|로|길)(\s|$)/;
function _isAddrName(nm){ return !!nm && _ADDR_RE.test(nm.trim()); }
function _dongFromAddr(nm){ const m=nm.match(/\(([^)]*?(동|가|읍|면|리))\)/) || nm.match(/(\S+(동|가|읍|면))(?=\s|$)/); return m?m[1]:''; }
// 장소 화면은 하나 — 어디서 열든(카드·홈 지도 핀·핀마크·체크인·인기 장소) 검색 탭의 장소 페이지로. 뒤로 = 원래 화면.
function openPlacePage(d){
  if(!d || !_validLatLng(d.lat,d.lng)) return;
  const nm=(d.name||'').trim();
  if(!nm || nm==='저장한 장소' || nm==='선택한 장소'){ _dongName(+d.lat,+d.lng,dn=>openPlacePage(Object.assign({},d,{name:dn?dn+' 근처':'이 위치'}))); return; }
  const pl={type:'place', name:nm, lat:+d.lat, lng:+d.lng, placeId:d.placeId||null, cat:d.cat||null, address:d.address||'', url:d.url||null, r:d.r||0, tour:d.tour||null, spot:!!d.spot, firstPid:d.firstPid||null};   // r·tour = 100선 명소(넓은 곳이라 글을 반경 r 안에서 모음, 관광공사 자료)
  _closeOverlaysThen(()=>_placeOpenPl(pl));   // 창을 닫고(뒤로가기 기록도 같이) 장소 화면으로
}
// ── 장소 화면: 검색 탭과 다른 층위. 연 탭(_placeTab) 위에 뜨고, 뒤로 = 오던 화면. 하단 탭을 누르면 닫힌다(_tabFresh).
let _placeCur=null, _placeStack=[], _placeOpen=false, _placeTab='home';
let placeMapObj=null, placeMapMarkers=[], _placeMyMarks=[];
let _placeFrom=null;   // 장소를 열기 직전에 보던 지도의 자리 — 장소 지도가 거기서 시작해 장소로 미끄러져 간다(지도가 하나로 이어져 보이게)
function _placeOpenPl(pl){
  try{ if(pl && !pl.r && !pl.spot && typeof _t100Of==='function'){ const e=_t100Of(pl); if(e) pl=Object.assign({},pl,{r:e.r||600,t100:e.id}); } }catch(e){}   // 직접 고른 명소면 어디서 열든 명소로(해돋이 핀·그 반경의 글)
  // 다른 사람 프로필 판은 화면 위에 떠 있어 장소가 그 뒤에 열렸다(12-30 점검 — 눌러도 아무 일 없어 보였다): 보던 자리를 적어 두고 판을 내린다. 뒤로 = 그 프로필 그대로(_placeBack)
  const up=document.getElementById('userProf'); if(up && up.classList.contains('open')){ const t=_profEntry(); if(t){ t.y=up.scrollTop; t.mode=_PV.other.mode; } closeUserProf(); }
  try{ const m=_placeOpen?placeMapObj:({home:homeMapObj,search:srchMapObj,profile:profMapObj}[CURTAB]); const c=m&&m.getCenter(); _placeFrom=c?{lat:c.getLat(),lng:c.getLng(),level:m.getLevel()}:null; }catch(e){ _placeFrom=null; }
  if(!_placeOpen){ _placeOpen=true; _placeTab=CURTAB; _placeStack=[]; }
  _placeStack.push(pl); _placeCur=pl;
  pushScreen(_placeBack,{place:true});
  _syncScr(true); _placeRender();
}
function _profEntry(){ let i=_backStack.length-1; while(i>=0 && _backStack[i].type==='screen' && !_backStack[i].place) i--; return i>=0 && _backStack[i].type==='userProf' ? _backStack[i] : null; }   // 바로 밑에 쌓인 다른 사람 프로필
function _placeBack(){
  _placeStack.pop();
  if(_placeStack.length){ _placeCur=_placeStack[_placeStack.length-1]; _placeRender(); }
  else { _placeOpen=false; _placeCur=null; }
  if(_poppingHistory && _profEntry()) _uprofBack(_profEntry());
}
// 지금 장소 화면이 보여야 하나: 장소를 연 탭에 있고, 그 위에 다른 화면(축제·핫플 피드 등)이 안 쌓였을 때
function _placeVisible(){
  if(!_placeOpen || CURTAB!==_placeTab) return false;
  let i=-1; _backStack.forEach((e,k)=>{ if(e.place) i=k; });
  return i>=0 && !_backStack.slice(i+1).some(e=>e.type==='homeSub');
}
function _syncScr(noRender){
  { const at=f=>_backStack.map(f).lastIndexOf(true); document.body.classList.toggle('place-top', _placeVisible() && at(e=>!!e.place)>at(e=>e.type==='chatView')); }   // 채팅 위에 장소를 열었으면 채팅 판을 가린다
  const want=_placeVisible()?'s-place':'s-'+CURTAB, el=document.getElementById(want); if(!el) return;
  if(el.classList.contains('active') && document.querySelectorAll('.scr.active').length===1){ _smSync(); return; }
  document.querySelectorAll('.scr').forEach(x=>x.classList.remove('active')); el.classList.add('active');
  _sweepSoon();   // 다른 화면에서 바꾼 하트·저장·댓글 수를 지금 뜬 화면에도(12-29)
  if(typeof _resetBars==='function' && el.scrollTop<8) _resetBars();   // 다른 화면으로 바뀌면(장소 화면 열기·닫기) 맨 위에선 로고 줄·탭을 다시 보이게
  _smSync();
  if(want==='s-place'){ _closeMapOpt(); if(!noRender) setTimeout(()=>{ if(_placeCur) _placeRender(); },0); }
  else if(want==='s-home'){ setTimeout(()=>{ try{ if(homeMapObj) homeMapObj.relayout(); }catch(e){} },80); }
  else if(want==='s-search'){ setTimeout(()=>{ try{ if(srchMapObj) srchMapObj.relayout(); }catch(e){} },80); }
  else if(want==='s-profile'){ if(typeof _profSavedDirty!=='undefined' && _profSavedDirty) setTimeout(_profSavedSync,0); }   // 장소 화면에서 핀마크를 바꾸고 돌아왔으면 [저장] 칸을 맞춘다
}
function _placeDrawMyMarks(){
  _placeMyMarks.forEach(m=>{ try{ m.setMap(null); }catch(e){} }); _placeMyMarks.length=0;
  if(!placeMapObj) return;
  const pl=_placeCur; _drawMyMarks(placeMapObj, _placeMyMarks, {ok:(lat,lng)=>!(pl&&dist(lat,lng,pl.lat,pl.lng)<25)});
}
// ── 하단 탭을 눌렀을 때: 쌓인 화면을 전부 닫고(뒤로 가도 다시 안 나옴) 그 탭의 처음 화면으로 ──
let _noTabHist=false, _histSkip=0, _histAfter=null;
function _entryClose(entry){
  if(entry.type==='modal'){ if(entry.id==='locpick') closeLocPick(); else closeM(entry.id); }
  else if(entry.type==='evtDetail') closeEvtDetail();
  else if(entry.type==='evtFull') closeEvtFull();
  else if(entry.type==='userProf') closeUserProf();
  else if(entry.type==='homeSub') homeExitSubMode(true);
  else if(entry.type==='chatView') closeDM();
  else if(entry.type==='imgViewer') closeImgViewer();
  else if(entry.type==='screen'){ if(typeof entry.close==='function') entry.close(); }
}
// 창(알림·글 상세 등)이 떠 있는 채로 화면(다른 사람 프로필·장소·축제 피드)으로 넘어갈 때: 창을 닫으면서 그 창이 쌓아 둔 뒤로가기 기록도 같이 걷는다.
// (12-25 점검 — 기록은 남긴 채 창만 닫아서, 넘어간 화면에서 돌아온 뒤 뒤로가기를 눌러도 아무 일도 안 일어나는 헛걸음이 한 번씩 생겼다)
function _closeOverlaysThen(run){
  let n=0; const was=_poppingHistory; _poppingHistory=true;
  while(_backStack.length && _backStack[_backStack.length-1].type==='modal'){ const e=_backStack.pop(); try{ _entryClose(e); }catch(err){} n++; }
  _poppingHistory=was;
  document.querySelectorAll('.overlay.on').forEach(o=>{ try{ closeM(o.id.replace(/^mo-/,'')); }catch(e){ o.classList.remove('on'); } });   // 기록 없이 열린 창이 남아 있으면 그것도
  _histDrop(n, run);
}
// 브라우저의 뒤로가기 기록 n칸을 조용히 되감은 뒤 run (되감는 신호가 온 다음에 이어 가야 순서가 안 섞인다)
function _histDrop(n, run){
  if(!n){ run(); return; }
  _histSkip++; _histAfter=run;
  try{ history.go(-n); }catch(e){ _histSkip=0; _histAfter=null; run(); return; }
  setTimeout(()=>{ if(_histAfter===run){ _histSkip=0; _histAfter=null; run(); } },400);
}
function _tabFresh(fn){
  const n=_backStack.length, was=_poppingHistory;
  _poppingHistory=true;
  while(_backStack.length){ const e=_backStack.pop(); if(e.type==='tab'||e.type==='mapview') continue; try{ _entryClose(e); }catch(err){} }
  _poppingHistory=was;
  _placeOpen=false; _placeCur=null; _placeStack=[];
  const run=()=>{
    _noTabHist=true; try{ fn(); } finally { _noTabHist=false; }
    _syncScr();
    if(CURTAB!=='home' && !_backStack.some(e=>e.type==='tab')) { /* 홈이 아닌 탭에서 뒤로 = 홈 */ _backStack.unshift({type:'tab',tab:'home'}); history.pushState({depth:_backStack.length},''); }
  };
  // 브라우저 기록을 먼저 되감고(그 신호가 오면) 탭을 연다 — 순서가 섞이면 뒤로가기가 헛돈다
  if(n){ _histSkip++; _histAfter=run; try{ history.go(-n); }catch(e){ _histSkip=0; _histAfter=null; run(); return; }
    setTimeout(()=>{ if(_histAfter===run){ _histSkip=0; _histAfter=null; run(); } },400); }
  else if(_histSkip) _histAfter=run; else run();
}
function _openPlaceFromCard(p, altName){ openPlacePage({name:altName||p.place, lat:p.lat, lng:p.lng, placeId:p.placeId||null}); }
function mkCard(p, opts){
  opts=opts||{};
  const el=document.createElement('div');
  el.className='post-card'; el.id='pc-'+p.id;
  // 소식 탭 지도 연동용 — 카드가 화면에 들어오면 지도가 이 좌표로 이동
  if(_validLatLng(p.lat,p.lng)){ el.dataset.lat=p.lat; el.dataset.lng=p.lng; el.dataset.pid=p.id; }
  const base=FEED_LOC||LOC;
  const d=base?dist(base.lat,base.lng,p.lat,p.lng):0;
  const liked=p.likedBy&&p.likedBy.includes(ME.id);
  const own=p.uid===ME.id;
  const kind=p.kind||'pin';
  const liveMoment = kind==='moment' && (Date.now()-p.ts)<=DAY;
  // 종류를 글자('핀'·'모먼트')로 적지 않는다(12-17 사용자 결정).
  //  살아 있는 모먼트만 글과 사진 사이에 노란 띠(_moBarHtml) — 시간이 갈수록 오른쪽으로 차고 24시간에 꽉 차면 글이 사라진다.
  const kindBadge='';
  const areaBadge = '';   // '동네 글' 뱃지 없앰(12-16)
  // 방문 인증 뱃지: 실제 GPS 현장(HERE_RADIUS 내)에서 올린 글. 핀도 원격 작성이 가능해졌으므로 종류 무관하게 표시.
  //  → 체크인 없이 검색으로 위치만 지정해 쓴 글과 구분하는 신뢰 신호.
  // 핀은 이름 옆에 작은 회색으로 올린 때(1-2 사용자 — '오늘 시장에 사람 많네요'가 언제 글인지 몰랐다). 일주일이 지나면 날짜
  const hereBadge = p.here ? `<span class="here-badge sm">체크인</span>` : '';
  // 모먼트의 '몇 시간 전'은 사진·글 카드 왼쪽 위에 작게(12-30 사용자). 이름 아래 장소 옆자리는 비워 둔다 — 나중에 '광고' 표시가 들어갈 자리.
  //  사진이 없는 모먼트(사진을 아직 못 받은 때)만 예전처럼 장소 옆에 적는다.
  const pics=_postImgsHtml(p), time=kind==='moment'?`<span class="pc-time" data-ts="${p.ts}">${fmtTime(p.ts)}</span>`:'';
  const timeSub=pics?'':time, timeTop=(pics&&time)?`<div class="pc-tm">${time}</div>`:'';
  el.innerHTML=`
    <div class="pc-head">
      <div class="pc-user" onclick="openUserProf('${p.uid}')">
        ${avHtml(p.uid,p.uname,p.col,'m')}
        <div class="pc-meta">
          <div class="pc-name"><span class="pc-nm">${esc(p.uname)}</span>${_demoTag(p.uid)}${(own&&p.uname!=='나')?' <span style="font-size:10px;color:var(--text2);font-weight:700">나</span>':''} ${kindBadge}${areaBadge}${hereBadge}${kind==='moment'?'':`<span class="pc-time pc-ago" data-ts="${p.ts}">${fmtTime(p.ts)}</span>`}${typeof _withBadge==='function'?_withBadge(p):''}</div>
          <div class="pc-sub${timeSub?'':' no-time'}">${timeSub}</div>
        </div>
      </div>
    </div>
    ${_postBodyHtml(p)}
    ${liveMoment?_moBarHtml(p.ts):''}
    ${timeTop}${pics}
    <div class="pc-acts">${_postActionsHtml(p,true)}</div>`;   // 댓글 미리보기는 버튼 줄 왼쪽으로 옮김(12-22) — 따로 있던 미리보기 줄(.pc-foot)은 없앰
  // 신고·차단·삭제(⋯)는 헤더에 두지 않고(스펙에 없음) 카드 길게 누르기로 연다.
  _bindLongPress(el, ()=>openPostMenu(p.id));
  requestAnimationFrame(()=>_postBodyFit(el.querySelector('.pc-body')));   // 글이 다 들어가면 더보기를 지운다
  // 작성자·시간 옆에 장소명 표시. 저장된 p.place가 있으면 그대로, 없으면 좌표 → 동네 이름으로 대체.
  const sub=el.querySelector('.pc-sub');
  if(p.place && _isAddrName(p.place)){ const dg=_dongFromAddr(p.place); if(dg) p={...p, _locLabel:dg}; }
  const showLoc=(nm,isPlace)=>{ if(!nm||!sub) return; const s=document.createElement('span'); s.className='pc-loc'; s.textContent=nm;
    // 위치 글자를 누르면 늘 그 자리 화면(지도 + 그곳 글 + 정보·길찾기)으로(12-27 밤 점검 — 예전엔 같은 자리에 다른 글이 있을 때만 됐고,
    //  없으면 누름이 이름 줄로 넘어가 글쓴이 프로필이 열렸다: '여기가 어디지' 하고 눌렀는데 사람 화면이 뜨던 것).
    //  같은 자리(10m)에 다른 글이 있으면 '· 글 n'을 붙이고 그 10m 안 글 화면(지도 말풍선과 같게, 12-24), 없으면 이름 있는 곳 = 그 장소 화면 · 이름 없는 곳 = 그 자리 화면.
    if(_validLatLng(p.lat,p.lng)){
      const n=_otherPostsHere(p), spot={name:isPlace?p.place:nm+' 근처', lat:p.lat, lng:p.lng, r:SPOT_BUB_M, spot:true};
      const d=n>0?spot:(isPlace?{name:p.place, lat:p.lat, lng:p.lng, placeId:p.placeId||null}:spot);
      if(n>0) s.textContent=`${nm} · 글 ${n}`;
      s.classList.add('tap'); s.setAttribute('role','button');
      s.onclick=(e)=>{ e.stopPropagation();
        const c=(typeof _placeOpen!=='undefined'&&_placeOpen)?_placeCur:null;   // 이미 그 장소 화면에서 연 글이면 창만 닫는다(같은 화면을 또 쌓지 않게)
        if(c && (c.name||'')===(d.name||'') && !!c.spot===!!d.spot && dist(c.lat,c.lng,d.lat,d.lng)<=30){ const mo=document.getElementById('mo-detail'); if(mo&&mo.classList.contains('on')) history.back(); return; }
        openPlacePage(d); };
    }
    sub.insertBefore(s, sub.firstChild); };
  // 카드에는 위치를 쓰지 않는다(2026-12-15): 위치는 지도의 말풍선이 보여준다(지도 = 어디).
  //   지도가 없는 곳(글 상세)에서만 위치 줄을 보여준다.
  // 12-27 사용자: 카드 이름 아래에 위치를 쓴다(예전 '카드엔 위치 없음'은 바꿈). 시간은 모먼트만(핀은 시간 없음).
  if(!(opts && opts.noLoc)){
    if(p._locLabel) showLoc(p._locLabel,false);
    else if(p.place && !_isAddrName(p.place)) showLoc(p.place,true);
    else _dongName(p.lat, p.lng, nm=>showLoc(nm,false));
  }
  return el;
}


// 모먼트 시간 글자: 바탕 딱지 없이 글자만(12-30 사용자 '너무 튀어') — 밝은 그림 위에선 어두운 글자, 그 밖엔 흰 글자. 넘기면 보이는 장에 맞춘다
function _tmTone(el){ const c=el.closest('.post-card'), tm=c&&c.querySelector('.pc-tm'); if(!tm) return;
  const sc=c.querySelector('.pc-imgs-scroll'), im=sc?sc.children[Math.round(sc.scrollLeft/(sc.clientWidth||1))]:el, g=im&&(im.tagName==='IMG'?im:im.querySelector('img'));
  if(g) tm.classList.toggle('dk',!!g._lt); }

// 흰 바탕 글 카드(거의 흰 그림)는 흰 피드 위에서 어디까지가 카드인지 안 보여 아주 옅은 테두리를 준다(12-24 사용자)
// 사진이 뜰 때 네 귀퉁이 밝기를 재서 거의 흰색이면 .img-white
document.addEventListener('load', e=>{
  const im=e.target; if(!im || im.tagName!=='IMG' || im._wchk) return;
  if(!im.closest('.post-card,.pc-imgs,.hp-sec,#mo-detail,#mo-mkprev')) return;
  im._wchk=true;
  try{ const c=document.createElement('canvas'); c.width=c.height=8; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0,8,8);
    const d=x.getImageData(0,0,8,8).data, pts=[0,7,56,63]; let w=0;
    pts.forEach(p=>{ const i=p*4; if(d[i]>238&&d[i+1]>238&&d[i+2]>238) w++; });
    if(w>=4) im.classList.add('img-white');
    let t=0; [0,1,2,8,9,10].forEach(p=>{ const i=p*4; t+=d[i]*.3+d[i+1]*.59+d[i+2]*.11; }); im._lt=t/6>140; }catch(_){}
  _tmTone(im);
}, true);
