// ═══════════════════════════════════════════════
// EVENTS FULL SCREEN
// ═══════════════════════════════════════════════
// 전체보기의 기준 좌표 = 홈 피드와 동일한 _evtBase()(FEED_LOC || LOC).
// 지도 더블탭으로 위치를 바꾸면 FEED_LOC 를 갱신해 홈 피드와 자동 동기화된다.
function _evtFullActiveBase(){ return _evtBase(); }

// 전체보기가 현재 화면에 열려 있으면 목록/지도 핀을 현재 EVENTS 기준으로 다시 그린다.
// 홈 피드의 위치·반경 설정에서 위치를 바꾼 뒤 rankEvents() 가 재정렬한 EVENTS 를
// 이미 열려 있는 전체보기에도 즉시 반영하기 위한 훅.
// evtFull 지도 더블탭 경로에서 rankEvents(true) 를 부를 때는 자체적으로 재렌더하므로
// _evtFullSyncSuppressed 로 이 자동 동기화를 잠시 억제해 이중 렌더/fitBounds 튐을 막는다.
let _evtFullSyncSuppressed=false;
function _evtFullSyncIfOpen(){
  if(_evtFullSyncSuppressed) return;
  const el=document.getElementById('evtFull');
  if(!el || !el.classList.contains('open')) return;
  _evtFullSpyActiveId=null;
  _renderEvtFullList();
  if(_evtFullMapObj){
    const base=_evtFullActiveBase();
    _renderEvtFullPins(true);
    if(base) _evtFullMapObj.panTo(kll(base.lat,base.lng));
  }
}

// 가볼 만한 곳 카드 마크업(전체보기 목록 · 홈 피드 공용). cardId/onclick만 다르게.
function _evtListCardHtml(ev, d, cardId, onclick){
  const hasDday=ev.dday!=null, live=hasDday && ev.dday<=0;
  const ddayStr=!hasDday?'':live?'진행중':ev.dday===1?'D-1':`D-${ev.dday}`;
  const imgLayer=ev.img?`<img class="evtf-card-img" src="${esc(ev.img)}" alt="" loading="lazy" onerror="this.remove()"><div class="evtf-card-scrim"></div>`:'';
  const favBadge=_isFavEvent(ev)?`<div class="evt-fav-badge"><svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>`:'';
  return `<div class="evtf-card${ev.img?' has-img':''}"${cardId?` id="${cardId}"`:''} style="background:${ev.grad}" onclick="${onclick}">
    ${imgLayer}${favBadge}
    ${d!=null?`<div class="evtf-dist">${brandPin(12)} ${fmtDist(d)}</div>`:''}
    ${hasDday?`<div class="evtf-dday${live?' live':''}">${ddayStr}</div>`:''}
    <div class="evtf-body">
      ${ev.img?'':`<div class="evtf-emoji">${ev.emoji}</div>`}
      <div class="evtf-title">${esc(ev.title)}</div>
      ${_evtKindTag(ev)}
      ${_evtStatsHtml(ev)}
    </div>
  </div>`;
}
// 홈 피드가 '가볼 만한 곳' 모드일 때 목록 렌더(현재 반경 안의 EVENTS)
function _renderHomePlaces(wrap){
  const base=FEED_LOC||LOC;
  wrap.innerHTML='';
  const top=document.createElement('div');
  top.className='feed-top';
  top.innerHTML=`<h3>가볼 만한 곳 ${EVENTS.length}개</h3><span class="r-now">${uiIcon(P_COMPASS,14)} ${fmtR(RADIUS)} 이내</span>`;
  wrap.appendChild(top);
  if(!EVENTS.length){
    wrap.innerHTML+=`<div class="empty"><div class="ei">🧭</div><h4>이 반경엔 가볼 만한 곳이 없어요</h4><p>거리 필터를 넓히거나<br>지도를 옮겨 다른 지역을 살펴보세요</p></div>`;
    return;
  }
  const holder=document.createElement('div');
  holder.innerHTML=EVENTS.map(ev=>{
    const d=base?Math.round(dist(base.lat,base.lng,ev.lat,ev.lng)):null;
    return _evtListCardHtml(ev, d, 'homeEvtCard-'+ev.id, `openEvtDetail('${ev.id}')`);  // id → 스크롤 스파이용
  }).join('');
  wrap.appendChild(holder);
}
// 홈 '가볼 만한 곳' 목록 스크롤 → 화면 중앙 카드 위치로 홈 지도 이동(전체보기와 동일 동작)
let _homePlacesSpyHandler=null, _homePlacesSpyActiveId=null;
function _homePlacesScroller(){ return document.querySelector('#s-home .feed-sheet'); }
function _setupHomePlacesScrollSpy(){
  const root=_homePlacesScroller();
  if(!root) return;
  _teardownHomePlacesScrollSpy();
  let pending=false;
  const findActive=()=>{
    pending=false;
    if(_homeFeedMode!=='places') return;
    const cards=root.querySelectorAll('.evtf-card[id^="homeEvtCard-"]');
    if(!cards.length) return;
    const rr=root.getBoundingClientRect();
    const centerY=(rr.top+rr.bottom)/2;                 // 목록 뷰포트 수직 중앙
    let pick=null, pickScore=Infinity;
    for(const c of cards){
      const r=c.getBoundingClientRect();
      const dd=Math.abs((r.top+r.bottom)/2-centerY);
      if(dd<pickScore){ pickScore=dd; pick=c; }
    }
    if(pick){
      const id=pick.id.replace(/^homeEvtCard-/,'');
      if(id!==_homePlacesSpyActiveId){
        _homePlacesSpyActiveId=id;
        const ev=EVENTS.find(e=>e.id===id);
        if(ev && homeMapReady && homeMapObj) homeMapObj.panTo(kll(ev.lat,ev.lng));
      }
    }
  };
  _homePlacesSpyHandler=()=>{ if(pending) return; pending=true; requestAnimationFrame(findActive); };
  root.addEventListener('scroll',_homePlacesSpyHandler,{passive:true});
}
function _teardownHomePlacesScrollSpy(){
  const root=_homePlacesScroller();
  if(_homePlacesSpyHandler&&root) root.removeEventListener('scroll',_homePlacesSpyHandler);
  _homePlacesSpyHandler=null; _homePlacesSpyActiveId=null;
}
// 전체보기 하단 카드 목록을 현재 EVENTS로 다시 그린다.
function _renderEvtFullList(){
  const list=document.getElementById('evtFullList');
  if(!list) return;
  const base=_evtFullActiveBase();
  if(!EVENTS.length){
    list.innerHTML=`<div class="empty"><div class="ei">🧭</div><h4>주변에 가볼 만한 곳이 없어요</h4><p>지도를 더블탭해<br>다른 지역을 살펴보세요</p></div>`;
    return;
  }
  list.innerHTML=EVENTS.map(ev=>{
    const d=base?Math.round(dist(base.lat,base.lng,ev.lat,ev.lng)):null;
    return _evtListCardHtml(ev, d, 'evtfCard-'+ev.id, `evtFullCardTap('${ev.id}')`);
  }).join('');
}

function openEvtFull(){
  // 홈 피드에서 위치가 바뀐 뒤 열릴 수 있으므로 현재 기준으로 한 번 재정렬해서 표시.
  // 기준이 그대로면 rankEvents 내부에서 no-op 처리된다.
  rankEvents();
  _evtFullSpyActiveId=null;
  _renderEvtFullList();
  const el=document.getElementById('evtFull');
  el.classList.add('open');
  document.getElementById('evtFullList').scrollTop=0;
  _pushHistory({type:'evtFull'});
  // 슬라이드-인 이후 지도 초기화(relayout 필요) + 목록 스크롤 스파이 연결
  setTimeout(()=>{ initEvtFullMap(); _setupEvtFullScrollSpy(); }, 360);
}

function closeEvtFull(){
  document.getElementById('evtFull').classList.remove('open');
  _teardownEvtFullScrollSpy();
}

// 하단 목록을 스크롤하면 현재 화면 중앙에 온 행사 위치로 위 지도를 자동 이동(프로필 타임라인과 동일 방식)
let _evtFullSpyHandler=null, _evtFullSpyActiveId=null;
function _setupEvtFullScrollSpy(){
  const root=document.getElementById('evtFullList');
  if(!root) return;
  _teardownEvtFullScrollSpy();
  let pending=false;
  const findActive=()=>{
    pending=false;
    if(!document.getElementById('evtFull').classList.contains('open')) return;
    const cards=root.querySelectorAll('.evtf-card[id^="evtfCard-"]');
    if(!cards.length) return;
    const rr=root.getBoundingClientRect();
    const centerY=(rr.top+rr.bottom)/2;   // 목록 뷰포트의 수직 중앙
    let pick=null, pickScore=Infinity;
    for(const c of cards){
      const r=c.getBoundingClientRect();
      const cc=(r.top+r.bottom)/2;
      const dd=Math.abs(cc-centerY);
      if(dd<pickScore){ pickScore=dd; pick=c; }
    }
    if(pick){
      const id=pick.id.replace(/^evtfCard-/,'');
      if(id!==_evtFullSpyActiveId){
        const ev=EVENTS.find(e=>e.id===id);
        if(ev&&_evtFullMapObj) _evtFullMapObj.panTo(kll(ev.lat,ev.lng));
        _highlightEvtFullPin(id);   // 현재 보이는 축제 핀 반짝임 강조
      }
    }
  };
  _evtFullSpyHandler=()=>{ if(pending) return; pending=true; requestAnimationFrame(findActive); };
  root.addEventListener('scroll',_evtFullSpyHandler,{passive:true});
}
function _teardownEvtFullScrollSpy(){
  const root=document.getElementById('evtFullList');
  if(_evtFullSpyHandler&&root) root.removeEventListener('scroll',_evtFullSpyHandler);
  _evtFullSpyHandler=null; _evtFullSpyActiveId=null;
}

// 전체보기 화면 상단 지도: 모든 행사 핀 + 내 위치. 핀 탭 → 목록으로 스크롤.
let _evtFullMapObj=null, _evtFullMarkers=[], _evtFullEvMarkers=[];
// 행사 핀 HTML. 현재 카드에 해당하는 핀은 이름 라벨 대신 '반짝임(blink)'으로 강조(카드에 이미 이름이 있음).
function _evtFullPinHtml(ev, active){
  return _brandPinHtml('festival', {onclick:`evtFullPinTap('${ev.id}')`, active, blink:active, indoor:_evtIndoor(ev)});
}
// 스크롤/탭으로 활성 핀을 바꾼다: 해당 핀만 반짝임(blink)으로 강조, 나머지는 기본.
function _highlightEvtFullPin(id){
  _evtFullSpyActiveId=id;
  _evtFullEvMarkers.forEach(m=>{
    const ev=EVENTS.find(e=>e.id===m.id);
    if(!ev) return;
    const active=m.id===id;
    m.ov.setContent(_evtFullPinHtml(ev,active));
    m.ov.setZIndex(active?10:3);
  });
}
// 지도 위 마커(내 위치/탐색 기준 + 행사 핀)를 현재 EVENTS로 다시 그린다.
// fitBounds=true 이면 내 위치 주변으로 좁혀서 보여주고, false 이면 현재 중심 유지.
function _renderEvtFullPins(fitBounds){
  if(!_evtFullMapObj) return;
  const base=_evtFullActiveBase();
  _evtFullMarkers.forEach(m=>m.setMap(null)); _evtFullMarkers=[]; _evtFullEvMarkers=[];

  if(base){
    // 선택 위치(FEED_LOC)면 주황색, 내 실제 위치(LOC)면 브랜드색으로 구분.
    const col=FEED_LOC?'#F97316':'#A843D7';
    _evtFullMarkers.push(kov(base.lat,base.lng,
      `<div style="width:14px;height:14px;background:${col};border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,.3);pointer-events:none"></div>`,
      _evtFullMapObj,0.5,0.5,5));
  }
  EVENTS.forEach(ev=>{
    const active=ev.id===_evtFullSpyActiveId;
    const ov=_placePin(_evtFullMapObj,ev.lat,ev.lng,'festival',{onclick:`evtFullPinTap('${ev.id}')`, active, blink:active, indoor:_evtIndoor(ev)},active?10:3);
    _evtFullMarkers.push(ov);
    _evtFullEvMarkers.push({ov,id:ev.id,lat:ev.lat,lng:ev.lng});
  });

  if(!fitBounds) return;

  // 초기 뷰는 "내 주변"으로 좁혀서 보여준다:
  //   1) 기준 좌표(내 위치/탐색 지점) 근처(≤15km)의 행사만 setBounds 대상으로 사용
  //   2) 근처 행사가 없으면 기준 좌표로 센터+고정 레벨(6)
  //   3) 기준 좌표조차 없으면(예외) EVENTS 전체 fit
  //   4) setBounds 결과가 너무 확대/축소되면 레벨을 5~7로 클램프
  if(base){
    const NEAR_M = 15000;                                     // 15km 반경
    const nearby = EVENTS.filter(ev => dist(base.lat,base.lng,ev.lat,ev.lng) <= NEAR_M);
    if(nearby.length){
      const b=new kakao.maps.LatLngBounds();
      b.extend(kll(base.lat,base.lng));
      nearby.forEach(ev=>b.extend(kll(ev.lat,ev.lng)));
      try{ _evtFullMapObj.setBounds(b,42,42,42,42); }catch(e){}
    } else {
      _evtFullMapObj.setCenter(kll(base.lat,base.lng));
      _evtFullMapObj.setLevel(6);
    }
    // 확대·축소 정도 클램프(레벨↓=확대). 3 미만이면 너무 좁고, 7 초과면 너무 광범위.
    const lv=_evtFullMapObj.getLevel();
    if(lv<3) _evtFullMapObj.setLevel(3);
    else if(lv>7) _evtFullMapObj.setLevel(7);
  } else if(EVENTS.length){
    const b=new kakao.maps.LatLngBounds();
    EVENTS.forEach(ev=>b.extend(kll(ev.lat,ev.lng)));
    try{ _evtFullMapObj.setBounds(b,42,42,42,42); }catch(e){}
  }
}

// 지도 더블탭 → 그 좌표를 기준 위치로 삼아 주변 행사 목록/핀 재탐색
function _evtFullExploreAt(lat,lng){
  // 홈 피드와 동기화: FEED_LOC 을 갱신 → 홈/지도 탭/라디우스 모달 모두 같은 기준을 공유.
  FEED_LOC={lat,lng,label:`${lat.toFixed(3)}, ${lng.toFixed(3)} 주변`};
  _evtFullSpyActiveId=null;                     // 스크롤 스파이 강조 초기화
  // rankEvents(true) 는 EVENTS 재정렬 + 홈 배너/지도 핀 갱신을 담당.
  // 여기서는 아래에서 직접 전체보기를 재렌더하므로 rankEvents 내부의 _evtFullSyncIfOpen
  // 자동 호출을 잠시 억제해 이중 렌더 + 뷰포트 튐을 방지한다.
  _evtFullSyncSuppressed=true;
  try{ rankEvents(true); }
  finally{ _evtFullSyncSuppressed=false; }
  renderFeed();                                  // 홈 피드 위치 바 + 게시물 필터 동기화
  // 라디우스 모달이 열린 채라면 원/핀도 새 위치로 갱신
  if(_radiusFeedMarker){ _radiusFeedMarker.setMap(null); _radiusFeedMarker=null; }
  if(radiusMapObj) updateRadiusCircle();
  _renderEvtFullList();
  _renderEvtFullPins(false);                    // 탭 위치에서 재탐색 → 중심 유지
  if(_evtFullMapObj) _evtFullMapObj.panTo(kll(lat,lng));
  _pulseEvtFullMapAt(lat,lng);
  const list=document.getElementById('evtFullList');
  if(list) list.scrollTop=0;
  toast(EVENTS.length ? `📍 이 위치 기준 ${EVENTS.length}곳 · 홈 피드도 동기화`
                      : '📍 근처에 행사가 없어요 · 홈 피드는 이 위치로 이동');
}

function initEvtFullMap(){
  _whenKakao(function(){
    const el=document.getElementById('evtFullMap');
    if(!el) return;
    const base=_evtFullActiveBase();
    const ctr=base?kll(base.lat,base.lng):(EVENTS[0]?kll(EVENTS[0].lat,EVENTS[0].lng):kll(37.5172,127.0473));
    if(!_evtFullMapObj){
      _evtFullMapObj=new kakao.maps.Map(el,{center:ctr,level:6});
      // 롱프레스(0.5초) → 그 위치 기준으로 주변 축제·행사 재탐색. 더블탭은 카카오 기본 확대만.
      kakao.maps.event.addListener(_evtFullMapObj,'rightclick',function(mouseEvent){
        const ll=mouseEvent.latLng;
        _evtFullExploreAt(ll.getLat(), ll.getLng());
      });
    }
    _evtFullMapObj.relayout();
    _renderEvtFullPins(true);
  });
}

// 전체보기 지도 '내 위치로 이동' — 내 GPS 기준으로 복귀(홈 지도 버튼과 동일 동작)
function centerEvtFullMap(){
  if(!LOC){ toast('위치 정보가 없어요. 위치를 먼저 설정해주세요.'); return; }
  if(FEED_LOC){ FEED_LOC=null; renderFeed(); if(mapReady) refreshMapPins(); } // 검색·탐색 기준 해제 → GPS로
  _evtFullSpyActiveId=null;
  _renderEvtFullList();
  if(_evtFullMapObj){ _renderEvtFullPins(true); _evtFullMapObj.panTo(kll(LOC.lat,LOC.lng)); }
}

// 전체보기 지도 핀 탭 → 해당 행사 카드로 스크롤 + 잠깐 강조, 지도도 그쪽으로 이동
function evtFullPinTap(id){
  const card=document.getElementById('evtfCard-'+id);
  if(card){
    card.scrollIntoView({behavior:'smooth',block:'center'});
    card.classList.remove('flash');
    void card.offsetWidth; // 애니메이션 재시작
    card.classList.add('flash');
    setTimeout(()=>card.classList.remove('flash'),1500);
  }
  const ev=EVENTS.find(e=>e.id===id);
  if(ev&&_evtFullMapObj){ _evtFullMapObj.panTo(kll(ev.lat,ev.lng)); _pulseEvtFullMapAt(ev.lat,ev.lng); }
  _highlightEvtFullPin(id);
}

// 전체보기 카드: 한 번 탭 → 바로 상세 페이지(더블탭 불필요)
function evtFullCardTap(id){ openEvtDetail(id); }

// 전체보기 지도에서 좌표를 잠깐 강조(펄스 링)
let _evtFullPulseOv=null, _evtFullPulseT=null;
function _pulseEvtFullMapAt(la,lo){
  if(!_evtFullMapObj) return;
  if(_evtFullPulseOv){ _evtFullPulseOv.setMap(null); _evtFullPulseOv=null; }
  clearTimeout(_evtFullPulseT);
  _evtFullPulseOv=kov(la,lo,'<div class="map-pulse-ring"></div>',_evtFullMapObj,0.5,0.5,9);
  _evtFullPulseT=setTimeout(()=>{ if(_evtFullPulseOv){ _evtFullPulseOv.setMap(null); _evtFullPulseOv=null; } },2600);
}

