// ═══════════════════════════════════════════════
// LOCATION PICKER
// ═══════════════════════════════════════════════
// 글쓰기(핀) 지도 위 검색창 — 화면을 바꾸지 않고 그 자리에서 장소를 찾아 위치로 정한다
let _mkST=null, _mkRes=[];
function _mkSearch(v, now){
  clearTimeout(_mkST); const q=(v||'').trim(), box=document.getElementById('mkSearchRes');
  if(q.length<2){ box.style.display='none'; return; }
  _mkST=setTimeout(()=>{
    _findPlaces(q, list=>{
      if((document.getElementById('mkSearchInp').value||'').trim()!==q) return;   // 그새 다른 글자를 쳤으면 버림
      _mkRes=list.slice(0,8);
      box.style.display='block';
      box.innerHTML=_mkRes.length?_mkRes.map((p,i)=>`<div class="mk-sr-item" onclick="_mkPick(${i})"><span class="sr-txt"><b>${_hl(p.name,p.hlq||q)}</b><small>${esc(p.sub||'')}</small></span>${p.dist?`<span class="sr-dist">${p.dist}</span>`:''}</div>`).join(''):'<div class="mk-sr-item none">찾는 곳이 없어요</div>';
    });
  }, now?0:250);
}
function _mkPick(i){
  const p=_mkRes[i]; if(!p) return;
  if(postScope==='area') setPostScope('spot');
  postLoc={lat:+p.lat,lng:+p.lng,name:p.name,placeId:p.placeId||null};
  const inp=document.getElementById('mkSearchInp'); inp.value=''; inp.blur();
  document.getElementById('mkSearchRes').style.display='none';
  updateLocTxt(); _refreshPinEligibility();
}
// 내가 체크인한 곳 버튼 줄(12-21 사용자 결정): 글쓰기 ① 위치 단계, 지도 위.
//  [내 위치] + 내가 체크인한 곳(최근 순, 같은 곳은 하나) 4개 + [더보기](전체 목록 펼침). 누르면 그곳이 글 위치(체크인한 곳이라 모먼트도 됨).
//  체크인하지 않은 곳은 지도 아래 `변경 ›`(위치 고르기 창)에서 찾는다.
const MK_NEAR_SHOW=4;
let _mkNearList=[];
function _mkMyCkPlaces(){
  const seen=new Set(), out=[];
  checkinsOf(ME&&ME.id).slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).forEach(c=>{
    if(!_validLatLng(c.lat,c.lng)) return;
    if(out.some(o=>dist(o.lat,o.lng,c.lat,c.lng)<80)) return;   // 80m 안 같은 곳은 하나(최근 것)
    out.push(c);
  });
  return out;
}
function _mkNearRender(){
  const box=document.getElementById('mkNear'); if(!box) return;
  const all=_mkMyCkPlaces();
  if(postScope==='area'){ box.style.display='none'; return; }
  _mkNearList=all.slice(0,MK_NEAR_SHOW);
  const same=c=>postLoc && Math.abs(postLoc.lat-c.lat)<1e-5 && Math.abs(postLoc.lng-c.lng)<1e-5;
  // 고른 곳이 앞 4개 밖이면 맨 앞에 끼워 보여준다(골랐는데 줄에 안 보이면 헷갈리므로)
  const picked=all.find(same); if(picked && !_mkNearList.includes(picked)) _mkNearList=[picked].concat(_mkNearList.slice(0,MK_NEAR_SHOW-1));
  const open=(document.getElementById('ckPlaceList')||{}).style?.display==='block';
  box.style.display='flex';
  // 줄 맨 왼쪽에 체크인 핀 그림 하나(12-21 사용자 결정) — 글자 설명 없이 '내가 체크인한 곳'임을 알린다
  box.innerHTML=`<span class="mk-near-ic" role="img" aria-label="내가 체크인한 곳"></span><button class="mk-near-b${!postLoc?' on':''}" onclick="mkNearPick(-1)">내 위치</button>`
    +_mkNearList.map((c,i)=>`<button class="mk-near-b${same(c)?' on':''}" onclick="mkNearPick(${i})"${c.place?'':` data-ll="${c.lat},${c.lng}"`}>${esc(c.place||'이 근처')}</button>`).join('')
    +(all.length>MK_NEAR_SHOW?`<button class="mk-near-b more" onclick="toggleCkPlaceList();_mkNearRender()">${open?'접기':'더보기'}</button>`:'');
  _ckFillDong(box);
  box.scrollLeft=0;   // 다시 그릴 때마다 맨 앞([내 위치])부터 보이게
}
// 이름 없이 체크인한 곳은 동네 이름으로(예: '청담동 근처')
function _ckFillDong(root){
  if(!root || typeof _dongName!=='function') return;
  root.querySelectorAll('[data-ll]').forEach(el=>{ const [la,ln]=el.dataset.ll.split(',').map(Number); _dongName(la,ln,nm=>{ if(nm && el.isConnected) el.textContent=nm+' 근처'; }); });
}
function mkNearPick(i){
  // [내 위치] = 지금 여기에 체크인하고 그곳을 글 위치로(체크인 버튼이 하던 일, 12-21). 같은 곳 체크인은 시각만 갱신된다.
  if(i<0){ postLoc=null; _collapseCkPlaceList(); updateLocTxt(); _refreshPinEligibility(); _mkNearRender(); if(_ckState()==='can') checkinAndWritePin(); return; }
  const c=_mkNearList[i]; if(!c) return;
  pickCkPlace(c.id, true); _mkNearRender();
}
// 글쓰기를 열 때 기본 위치 = 가장 최근에 체크인한 곳(12-21 사용자 결정). 체크인 기록이 없으면 지금 내 위치.
function _mkDefaultToRecentCk(){
  if(postLoc) return;   // 장소 화면·축제에서 [글쓰기]로 이미 정해진 곳은 그대로
  const c=_mkMyCkPlaces()[0]; if(c) pickCkPlace(c.id, true);
}
// 글쓰기 지도 위 검색창 = 위치 고르기 창 하나로(12-21 사용자: '지도에서 선택하는 것과 검색이 중복') — 누르면 그 창이 열리고 검색칸에 바로 글자를 친다
function mkOpenPlacePick(){
  openLocPicker();
  setTimeout(()=>{ const i=document.getElementById('lpSearchInp'); if(i){ try{ i.focus(); }catch(e){} } }, 60);
}
function openLocPicker(){
  if(postKind==='moment'){ toast('모먼트는 체크인한 곳에서만 올릴 수 있어요'); return; }
  if(!LOC){ toast('위치 정보가 필요합니다.'); return; }
  openM('locpick');
  setTimeout(()=>initLPMap(), 180);
}

function initLPMap(){
  _whenKakao(function(){
    // 피드에서 다른 위치를 보고 있었다면(FEED_LOC) 그 위치와 연동해서 연다.
    const feed = FEED_LOC ? {lat:FEED_LOC.lat,lng:FEED_LOC.lng} : null;
    const c = postLoc || feed || LOC;
    if(!lpMap){
      lpMap = new kakao.maps.Map(document.getElementById('locPickMap'),{center:kll(c.lat,c.lng),level:3});
      kov(LOC.lat,LOC.lng,'<div style="width:14px;height:14px;background:#A843D7;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,.35)"></div>',lpMap,0.5,0.5,5);
      // 롱프레스(0.5초)로 그 위치에 핀 꽂기. 더블탭은 카카오 기본 확대만.
      kakao.maps.event.addListener(lpMap,'rightclick',function(mouseEvent){
        lpMap.relayout();   // 혹시 지도 크기가 어긋나 있으면 먼저 보정 → 핀이 보이는 영역에 정확히 찍힘
        placeLPPin(mouseEvent.latLng.getLat(),mouseEvent.latLng.getLng());
      });
      // 검색 입력 중 지도를 탭하거나 드래그하면 키보드를 내려 지도를 넓게 본다.
      kakao.maps.event.addListener(lpMap,'dragstart',_lpBlurSearch);
      kakao.maps.event.addListener(lpMap,'click',_lpBlurSearch);
      // 컨테이너 크기가 바뀔 때마다(모달 열림 완료·키보드 내려감·화면 회전 등) relayout →
      // 지도 하단이 회색(반쪽)으로 남지 않고 항상 컨테이너 전체에 타일이 다시 채워진다.
      _lpObserveResize(document.getElementById('locPickMap'));
    }
    lpMap.relayout();
    lpHideResults();
    const sInp=document.getElementById('lpSearchInp');
    if(postLoc){
      if(sInp) sInp.value=postLoc.name||'';
      // 지도는 한 번만 생성되므로(재오픈 시 center 스킵) 반드시 선택 위치로 다시 이동시킨다.
      lpMap.setCenter(kll(postLoc.lat,postLoc.lng)); lpMap.setLevel(3);
      placeLPPin(postLoc.lat, postLoc.lng, false, postLoc.name||null, postLoc.placeId||null);
    } else if(feed){
      // 보고 있던 위치에 핀을 미리 찍어 그대로 확정할 수 있게 한다(피드-작성 위치 연동).
      if(sInp) sInp.value='';
      lpMap.setCenter(kll(feed.lat,feed.lng)); lpMap.setLevel(3);
      placeLPPin(feed.lat, feed.lng, false, null);
    } else {
      lpSelected=null;
      if(sInp) sInp.value='';
      lpMap.setCenter(kll(LOC.lat,LOC.lng)); lpMap.setLevel(3);
      document.getElementById('lpConfirm').disabled=true;
    }
    // 모달 애니메이션·레이아웃이 끝나는 정확한 시점을 알 수 없으므로, 다음 프레임과 여러 지연 시점에
    // 걸쳐 relayout + 재중심을 반복해 지도가 컨테이너 전체에 꽉 차게 그려지도록 보장한다(반쪽 렌더 방지).
    const ctr=(postLoc||feed||LOC);
    const fix=()=>{ if(!lpMap) return; lpMap.relayout(); if(ctr) lpMap.setCenter(kll(ctr.lat,ctr.lng)); };
    if(window.requestAnimationFrame) requestAnimationFrame(fix);
    [80,200,400,700].forEach(t=>setTimeout(fix,t));
  });
}
// 지도 컨테이너 크기 변화를 감지해 relayout(카카오는 relayout 시 중심을 유지). 한 프레임으로 합쳐 과호출 방지.
function _lpObserveResize(el){
  if(_lpResizeObs || !window.ResizeObserver || !el) return;
  _lpResizeObs = new ResizeObserver(entries=>{
    const r = entries[0] && entries[0].contentRect;
    if(!r || r.height < 40) return;          // 모달이 닫혀 있거나(0) 크기 미확정이면 스킵
    if(_lpRelayoutRAF) return;               // 연속 변화는 한 프레임으로 합침
    _lpRelayoutRAF = requestAnimationFrame(()=>{ _lpRelayoutRAF = 0; if(lpMap) lpMap.relayout(); });
  });
  _lpResizeObs.observe(el);
}

// 검색 입력 중 지도를 탭/드래그하면 키보드를 내린다(입력 포커스 해제).
function _lpBlurSearch(){ const el=document.getElementById('lpSearchInp'); if(el) el.blur(); }
function placeLPPin(lat, lng, panTo=true, name=null, placeId=null){
  lpSelected={lat,lng}; if(name) lpSelected.name=name; if(placeId) lpSelected.placeId=placeId;
  _lpSearchPlace=null; _lpPlaceRid=null;   // 검색 외 경로(롱프레스·드래그·체크인)는 상세 장소 데이터 없음 → 초기화
  // 미리보기 핀을 지금 작성 중인 게시물 종류(모먼트/핀)의 실제 마커 모양으로 표시(offset 포함).
  const img=_markerImage(postKind==='moment'?'moment':'pin', false);
  if(lpMarker){
    lpMarker.setPosition(kll(lat,lng));
    lpMarker.setImage(img);
    lpMarker.setMap(lpMap);   // 지도에서 분리된 상태였다면 다시 붙여 확실히 표시
  } else {
    lpMarker=new kakao.maps.Marker({position:kll(lat,lng),map:lpMap,draggable:true,image:img});
    kakao.maps.event.addListener(lpMarker,'dragend',function(mouseEvent){
      const p=mouseEvent.latLng;
      lpSelected={lat:p.getLat(),lng:p.getLng()}; // 직접 옮기면 장소명은 해제
      _lpSearchPlace=null; _lpPlaceRid=null;
      updateLPUI(p.getLat(),p.getLng());
    });
    // 검색으로 찾은 장소면 핀 탭 시 정보창(가게명·업종·주소·게시물) 표시
    kakao.maps.event.addListener(lpMarker,'click',function(){ if(_lpPlaceRid) openPlaceInfo(_lpPlaceRid,'lp'); });
  }
  if(panTo) lpMap.panTo(kll(lat,lng));
  updateLPUI(lat,lng,name);
}

function updateLPUI(lat,lng,name){
  // 선택 위치가 정해지면 '이 위치로 설정' 버튼만 활성화(중복 위치 표시 박스는 제거됨).
  document.getElementById('lpConfirm').disabled=false;
}

// ── 카카오 장소 검색 ──
let _lpPlaces=null, _lpSearchTimer=null, _lpResults=[];
function lpSearchDebounced(){
  clearTimeout(_lpSearchTimer);
  const v=document.getElementById('lpSearchInp').value.trim();
  if(v.length<2){ lpHideResults(); return; }
  _lpSearchTimer=setTimeout(lpSearchPlaces,300);
}
function lpSearchPlaces(){
  const inp=document.getElementById('lpSearchInp');
  const q=inp.value.trim();
  if(q.length<2){ lpHideResults(); return; }
  _findPlaces(q, list=>{ if(inp.value.trim()!==q) return; lpRenderResults(list); });   // 검색 탭과 같은 결과
}
function lpRenderResults(list){
  const box=document.getElementById('lpResults');
  const mo=document.getElementById('mo-locpick'); if(mo) mo.classList.add('lp-searching');  // 검색 모드: 하단 UI 숨기고 결과에 공간 할애
  _lpResults=list;
  if(!list.length){
    box.innerHTML='<div class="lp-res-empty">검색 결과가 없어요. 다른 이름으로 시도해보세요.</div>';
    box.classList.add('on'); return;
  }
  box.innerHTML=list.map((pl,i)=>`<div class="lp-res-item" onclick="lpPickPlace(${i})">
      <div class="lp-res-name"><span>${_hl(pl.name,pl.hlq)}</span>${pl.dist?`<span class="sr-dist">${pl.dist}</span>`:''}</div>
      ${pl.sub?`<div class="lp-res-addr">${esc(pl.sub)}</div>`:''}
    </div>`).join('');
  box.classList.add('on');
}
function lpPickPlace(i){
  const it=_lpResults[i]; if(!it) return;
  const pl=it.raw||{place_name:it.name, y:it.lat, x:it.lng, id:it.placeId||null, address_name:it.address||''};   // 앱 안 장소는 카카오 원본이 없어 같은 모양으로 맞춤
  const lat=+it.lat, lng=+it.lng, name=it.name;
  const inp=document.getElementById('lpSearchInp'); if(inp) inp.value=name;
  lpHideResults();
  _lpBlurSearch();                   // 키보드 내려 지도 전체가 보이게
  if(lpMap){ lpMap.relayout(); lpMap.setLevel(3); }   // 크기 보정 후 확대 레벨
  // 검색 결과를 탭한 순간 바로: 좌표 확정(lpSelected) + 작성 종류에 맞는 미리보기 핀 표시 +
  // 지도 이동 + '이 위치로 설정' 버튼 활성화. → 별도 롱프레스 불필요.
  placeLPPin(lat,lng,true,name,pl.id||null);   // 검색으로 고른 장소 → place_id 저장
  _lpSearchPlace=pl;                 // 핀 탭 시 정보창에 쓸 원본 장소 데이터(업종·주소 등)
  _lpPlaceRid=_regPlace(pl);         // 마커 탭 시 이 장소를 정확히 되찾기 위한 등록 id
}
function lpHideResults(){
  const box=document.getElementById('lpResults');
  if(box){ box.classList.remove('on'); box.innerHTML=''; }
  const mo=document.getElementById('mo-locpick'); if(mo) mo.classList.remove('lp-searching');  // 검색 모드 해제 → 하단 확정 UI 복귀
}

function resetToMyLoc(){
  if(!LOC) return;
  if(lpMarker){ lpMarker.setMap(null); lpMarker=null; }
  lpSelected=null;
  document.getElementById('lpSearchInp').value=''; lpHideResults();
  lpMap.setCenter(kll(LOC.lat,LOC.lng)); lpMap.setLevel(3);
  const btn=document.getElementById('lpConfirm');
  btn.disabled=false;
  btn.textContent='현재 위치로 설정';
}

function confirmLocPick(){
  postLoc=lpSelected; // null = use current LOC (set by resetToMyLoc)
  document.getElementById('lpConfirm').textContent='이 위치로 설정';
  closeLocPick();
  updateLocTxt();
  toast(postLoc?(postLoc.name?`'${postLoc.name}'(으)로 설정됐어요! 📍`:'위치가 선택됐어요! 📍'):'현재 위치로 설정됐어요.');
}

function closeLocPick(){
  closeM('locpick');
  lpHideResults();
  closePlaceInfo();
  // Reset confirm button text for next open
  document.getElementById('lpConfirm').textContent='이 위치로 설정';
}

// ═══════════════════════════════════════════════
// EVENT BANNER
// ═══════════════════════════════════════════════
// 축제 카드 HTML(배너·캐러셀 공용). 이미지 있으면 배경 사진+스크림, 없으면 그라데이션+이모지.
// 진행 중(dday<=0)이면 "진행중" 빨강 뱃지.
function _evtCardHtml(ev, base){
  const d=base?Math.round(dist(base.lat,base.lng,ev.lat,ev.lng)):null;
  const hasDday=ev.dday!=null;                 // 행사 일정이 있을 때만 D-day 표시
  const live=hasDday && ev.dday<=0;
  const ddayStr=!hasDday?'':live?'진행중':ev.dday===1?'D-1':`D-${ev.dday}`;
  const imgLayer=ev.img?`<img class="evt-card-img" src="${esc(ev.img)}" alt="" loading="lazy" onerror="this.remove()"><div class="evt-card-scrim"></div>`:'';
  const favBadge=_isFavEvent(ev)?`<div class="evt-fav-badge"><svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>`:'';
  return `<div class="evt-card${ev.img?' has-img':''}" style="background:${ev.grad}" onclick="openEvtDetail('${ev.id}')">
    ${imgLayer}${favBadge}
    ${d!=null?`<div class="evt-dist">${brandPin(12)} ${fmtDist(d)}</div>`:''}
    ${hasDday?`<div class="evt-dday${live?' live':''}">${ddayStr}</div>`:''}
    ${ev.img?'':`<div class="evt-emoji">${ev.emoji}</div>`}
    ${_evtKindTag(ev)}
    <div class="evt-title">${esc(ev.title)}</div>
    <div class="evt-place">${brandPin(12)} ${esc(ev.place)}</div>
    ${ev.date?`<div class="evt-date">📅 ${esc(ev.date)}</div>`:''}
  </div>`;
}
function renderEvtBanner(){
  const wrap=document.getElementById('evtScroll');
  if(!wrap) return;
  const base=_evtBase();
  wrap.innerHTML=EVENTS.map(ev=>_evtCardHtml(ev,base)).join('');
  initEvtDots(wrap);
}

let _evtScrollEl = null;

function initEvtDots(scrollEl){
  _evtScrollEl = scrollEl;
  const dots=document.getElementById('evtDots');
  if(!dots) return;
  dots.innerHTML=EVENTS.map((_,i)=>`<div class="evt-dot${i===0?' active':''}" onclick="scrollEvtTo(${i})"></div>`).join('');
  scrollEl.addEventListener('scroll',()=>{
    const cardW=158;
    const idx=Math.min(Math.round(scrollEl.scrollLeft/cardW),EVENTS.length-1);
    _curEvtIdx = idx;
    dots.querySelectorAll('.evt-dot').forEach((d,i)=>d.classList.toggle('active',i===idx));
  },{passive:true});
}

function scrollEvtTo(idx){
  _curEvtIdx = idx;
  if(_evtScrollEl) _evtScrollEl.scrollTo({left:idx*158,behavior:'smooth'});
}

function evtArrow(dir){
  const newIdx = Math.max(0, Math.min(EVENTS.length-1, _curEvtIdx + dir));
  scrollEvtTo(newIdx);
}

// ═══════════════════════════════════════════════
// EVENT DETAIL
// ═══════════════════════════════════════════════
let evtMapObj = null, evtMapMarker = null, _curEvt = null;
let _curEvtIdx = 0;

// id(문자열)로 열거나, 이미 만든 이벤트/장소 객체를 직접 넘겨 열 수 있다.
//   rerender=true → 이미 열린 상세의 내용만 갱신(모달 open/히스토리/지도 재초기화 없이) — 보강 후 갱신용.
function openEvtDetail(id, fromMap, rerender){
  if(typeof id==='string' && !rerender){ openFest(id); return; }   // 예전 축제 창 → 🎪 축제 피드(화면 하나)
  let ev;
  if(id && typeof id==='object'){ ev=id; }   // 장소→이벤트 합성 객체 등 직접 전달
  else {
    // 지도 마커는 전체 후보(_evtSrc)에서 그려지지만 EVENTS는 반경·개수로 줄어든 목록이라,
    // 마커 id가 EVENTS에 없을 수 있다. 전체 후보에서 찾아 없으면 임시 편입해서 같은 상세를 연다.
    ev = (EVENTS||[]).find(e=>e.id===id);
    if(!ev){
      ev=(_evtSrc||[]).find(e=>e.id===id);
      if(ev && !(EVENTS||[]).some(e=>e.id===ev.id)) EVENTS=(EVENTS||[]).concat([ev]);
    }
  }
  if(!ev) return;
  _curEvt = ev;
  const base=_evtBase();
  const d = base ? dist(base.lat,base.lng,ev.lat,ev.lng) : null;
  const hasDday = ev.dday!=null;
  const ddayStr = !hasDday?'':ev.dday<=0?'진행중':ev.dday===1?'D-1':`D-${ev.dday}`;

  document.getElementById('edHdrTitle').textContent = ev.title;

  const hero=document.getElementById('edHero');
  const live=hasDday && ev.dday<=0;
  // 대표 이미지가 있으면 사진 히어로. 없을 때: 실제 축제/행사는 그라데이션 배너 유지,
  // 장소 상세(isPlace)에서 사진이 없으면 상단 사진 영역을 통째로 생략(제목은 헤더에 남음).
  if(ev.img){
    hero.style.display='';
    hero.style.background=`linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.55)),url('${ev.img}') center/cover no-repeat`;
    hero.style.minHeight='200px';
    hero.innerHTML = `<div class="ed-hero-title">${esc(ev.title)}</div>
      ${hasDday?`<div class="ed-hero-dday${live?' live':''}">${ddayStr}</div>`:''}`;
  } else if(!ev.isPlace){
    hero.style.display='';
    hero.style.background=ev.grad;
    hero.style.minHeight='';
    hero.innerHTML = `<div class="ed-hero-emoji">${ev.emoji}</div>
      <div class="ed-hero-title">${esc(ev.title)}</div>
      ${hasDday?`<div class="ed-hero-dday${live?' live':''}">${ddayStr}</div>`:''}`;
  } else {
    hero.style.display='none';
    hero.innerHTML='';
  }

  // 장소(주소)는 아래 '소개'와 중복이고 거리(0m 등)는 불필요 → 장소 상세(isPlace)에선 두 행을 빼고,
  // 남는 게 없으면 카드 자체를 숨겨 세로 공간을 아낀다. 실제 축제/행사는 일정·장소·거리를 그대로 보여줌.
  const infoRows = `
    ${ev.date?`<div class="ed-info-row">
      <div class="ed-info-ico" style="background:#FEF2F2">📅</div>
      <div class="ed-info-txt"><div class="ed-info-label">일정</div><div class="ed-info-val">${esc(ev.date)}</div></div>
    </div>`:''}
    ${!ev.isPlace?`<div class="ed-info-row">
      <div class="ed-info-ico" style="background:#EFF6FF">📍</div>
      <div class="ed-info-txt"><div class="ed-info-label">장소</div><div class="ed-info-val">${esc(ev.place)}</div></div>
    </div>`:''}
    ${(!ev.isPlace && d!=null)?`<div class="ed-info-row">
      <div class="ed-info-ico" style="background:#EFF6FF">🚶</div>
      <div class="ed-info-txt"><div class="ed-info-label">현재 위치에서</div><div class="ed-info-val">${fmtDist(d)}</div></div>
    </div>`:''}`;
  const infoCard=document.getElementById('edInfoCard');
  infoCard.innerHTML=infoRows;
  infoCard.style.display = infoRows.trim() ? 'block' : 'none';

  renderEvtActions(ev);   // 하트(관심)·공유 액션 행

  // 소개(주소/개요) — 내용 없으면 섹션 생략
  const descBox=document.getElementById('edDesc');
  if((ev.desc||'').trim()){
    descBox.style.display='';
    descBox.innerHTML = `<h4>소개</h4><p>${esc(ev.desc)}</p>`;
  } else { descBox.style.display='none'; descBox.innerHTML=''; }

  // 관련 링크 — 실제 장소 정보(카카오 place_id/url·TourAPI)가 있을 때만.
  //   좌표만 있는 임의 지점은 링크가 네이버 후기 검색뿐이라("'저장한 장소' 후기") 의미 없어 통째로 생략.
  const linksBox=document.getElementById('edLinks');
  const hasLinks = !!(ev.url || ev.contentid || ev.placeId);
  if(!hasLinks){ linksBox.style.display='none'; linksBox.innerHTML=''; }
  else {
    linksBox.style.display='';
    const baseUrls = ev.url ? [ev.url] : [];
    renderEvtLinks(ev, baseUrls);            // 표준 url + 네이버
    if(ev.contentid){
      fetchEventLinks(ev.contentid).then(us=>{
        if(_curEvt && _curEvt.id===ev.id){   // 그 사이 다른 장소로 넘어가지 않았을 때만
          ev._tourUrls=us;
          renderEvtLinks(ev, baseUrls.concat(us||[]));
        }
      }).catch(err=>console.warn('[축제] 링크 조회 실패:', err && err.message));
    }
  }

  // 이 축제의 이야기 — 축제 반경 500m 내 게시물
  renderEvtStories(ev);

  // 지도에서 탭해 들어온 경우(fromMap) 하단 지도는 불필요하므로 제거
  const mapWrap=document.querySelector('#evtDetail .ed-map-wrap');
  if(mapWrap) mapWrap.style.display = fromMap ? 'none' : 'block';

  // rerender(보강 후 내용만 갱신)이면 모달을 다시 열거나 히스토리를 쌓지 않는다.
  if(!rerender){
    const el = document.getElementById('evtDetail');
    el.classList.add('open');
    el.scrollTop = 0;
    _pushHistory({type:'evtDetail'});
    // 지도에서 들어온 게 아니면 하단 미니 지도 초기화
    if(!fromMap) setTimeout(()=>initEvtMap(ev.lat,ev.lng), 320);
  }
}

function closeEvtDetail(){
  document.getElementById('evtDetail').classList.remove('open');
  if(evtMapMarker){ evtMapMarker.setMap(null); evtMapMarker=null; }
  _curEvt = null;
}

function initEvtMap(lat,lng){
  _whenKakao(function(){
    if(!evtMapObj){
      evtMapObj = new kakao.maps.Map(document.getElementById('evtMapEl'),{center:kll(lat,lng),level:3});
      // 지도를 (핀치 아닌) 단순 탭하면 지도 탭에서 위치 보기. 드래그/핀치 줌은 그대로 동작.
      kakao.maps.event.addListener(evtMapObj,'click',function(){ showEvtOnMapTab(); });
    } else {
      evtMapObj.setCenter(kll(lat,lng)); evtMapObj.setLevel(3);
      if(evtMapMarker){ evtMapMarker.setMap(null); evtMapMarker=null; }
    }
    // 장소 상세 마커 — 빨강 📍 대신 브랜드 핀(가볼만한곳: 실내=건물/실외=선글라스). 같은 장소의 홈 지도 마커와 통일.
    evtMapMarker=_placePin(evtMapObj,lat,lng,'festival',{indoor:_evtIndoor(_curEvt||{}), title:esc((_curEvt&&(_curEvt.title||_curEvt.place))||'')},4);
    evtMapObj.relayout();
  });
}

// 행사 상세에서 지도 탭으로 이동해 해당 위치에 핀을 표시한다(앱 내부 지도).
function showEvtOnMapTab(){
  if(!_curEvt) return;
  // 상세 화면을 닫고(뒤로가기) → popstate에서 지도 탭으로 이동+포커스
  showOnMap(_curEvt.lat, _curEvt.lng);
}

// ── 공유 ──
function _copyToClipboard(text,msg){
  msg=msg||'클립보드에 복사됐어요 📋';
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(()=>toast(msg)).catch(()=>_fallbackCopy(text,msg));
  } else _fallbackCopy(text,msg);
}
function _fallbackCopy(text,msg){
  try{
    const ta=document.createElement('textarea'); ta.value=text; ta.setAttribute('readonly','');
    ta.style.position='fixed'; ta.style.top='-1000px'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0,text.length);
    document.execCommand('copy'); document.body.removeChild(ta);
    toast(msg||'클립보드에 복사됐어요 📋');
  }catch(e){ toast('이 브라우저에서는 공유를 지원하지 않아요.'); }
}
// 앱 기본 주소(쿼리/해시 제외) — 공유 딥링크의 베이스
function _appBaseUrl(){
  if(location.origin && location.origin!=='null') return location.origin+location.pathname;
  return location.href.split('?')[0].split('#')[0];
}
// 축제 공유 — Web Share API(카톡 등)로 축제 딥링크, 미지원이면 클립보드 복사로 폴백
function shareEvent(ev0){
  if(ev0 && ev0.currentTarget){ const b=ev0.currentTarget; b.classList.add('share-anim'); setTimeout(()=>b.classList.remove('share-anim'),520); }
  if(!_curEvt) return;
  const ev=_curEvt;
  const link=_appBaseUrl()+'?festival='+encodeURIComponent(_evtShareId(ev));
  const text=`🧭 ${ev.title}\n${ev.date?`📅 ${ev.date}\n`:''}📍 ${ev.place||'장소 미정'}\n\nPinSpot에서 발견한 곳이에요!\n${link}`;
  if(navigator.share){
    navigator.share({title:ev.title, text, url:link}).catch(err=>{
      if(err && err.name!=='AbortError') _copyToClipboard(text);   // 사용자가 취소한 경우는 폴백 안 함
    });
  } else {
    _copyToClipboard(text);
  }
}
// 게시물 공유 — Web Share API로 게시물 딥링크(?post=ID), 미지원이면 클립보드 복사
function sharePost(id, ev){
  if(ev && ev.stopPropagation) ev.stopPropagation();
  if(ev && ev.currentTarget){ const b=ev.currentTarget; b.classList.add('share-anim'); setTimeout(()=>b.classList.remove('share-anim'),520); }
  const posts=S.posts(), p=posts.find(x=>x.id===id);
  if(!p){ toast('게시물을 찾을 수 없어요.'); return; }
  const link=_appBaseUrl()+'?post='+encodeURIComponent(id);
  const snippet=(p.txt||'').replace(/\s+/g,' ').trim();
  const quote=snippet?`\n"${snippet.slice(0,40)}${snippet.length>40?'…':''}"`:'';
  const text=`📍 ${p.uname||'누군가'}님의 PinSpot 게시물${quote}\n${link}`;
  openShareSheet({title:'PinSpot 게시물', text, url:link});
}
// 공유 시트 — 카카오톡 / 인스타그램 / 링크 복사 / 기타(시스템 공유). (SVG 스펙: "카톡, 인스타, 기타 등등에 공유")
//  • 카카오톡: 모바일이면 카카오톡 공유 스킴 시도 → 실패 시 텍스트 복사 후 안내
//  • 인스타그램: 링크 복사 후 인스타 열기(인스타는 외부 텍스트 공유 API가 없어 붙여넣기 방식)
let _shareCtx=null;
function openShareSheet(ctx){
  _shareCtx=ctx;
  const body=document.getElementById('shareBody'); if(!body) return;
  const rows=[
    {k:'kakao', ico:'💬', bg:'#FEE500', t:'카카오톡', s:'친구에게 보내기'},
    {k:'insta', ico:'📸', bg:'#FCE7F3', t:'인스타그램', s:'링크 복사 후 인스타 열기'},
    {k:'copy',  ico:'🔗', bg:'var(--surface-1,#F6F6F8)', t:'링크 복사', s:ctx.url},
    {k:'more',  ico:'⋯',  bg:'var(--primary-l)', t:'기타', s:navigator.share?'다른 앱으로 공유':'이 기기에선 링크 복사로 대신해요'},
  ];
  body.innerHTML=rows.map(r=>`<div class="s-row" onclick="_shareVia('${r.k}')"><div class="s-ico" style="background:${r.bg}">${r.ico}</div><div class="s-txt"><div class="t">${r.t}</div><div class="sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.s)}</div></div><span class="s-arr">›</span></div>`).join('');
  openM('share');
}
function _shareVia(k){
  const c=_shareCtx; if(!c) return;
  history.back();
  setTimeout(()=>{
    if(k==='more' && navigator.share){ navigator.share({title:c.title,text:c.text,url:c.url}).catch(()=>{}); return; }
    if(k==='kakao'){
      _copyToClipboard(c.text,'링크를 복사했어요. 카카오톡에 붙여넣어 보내세요');
      if(/Android|iPhone|iPad/i.test(navigator.userAgent)) setTimeout(()=>{ try{ location.href='kakaotalk://'; }catch(e){} },350);
      return;
    }
    if(k==='insta'){
      _copyToClipboard(c.url,'링크를 복사했어요. 인스타그램 스토리/DM에 붙여넣으세요');
      if(/Android|iPhone|iPad/i.test(navigator.userAgent)) setTimeout(()=>{ try{ location.href='instagram://app'; }catch(e){} },350);
      return;
    }
    _copyToClipboard(c.url,'링크를 복사했어요 🔗');
  },80);
}

// ── 관심(하트) 축제 ──
// 공유·관심용 안정적 축제 식별자. TourAPI contentid가 있으면 그 기준, 없으면 이름+장소 해시.
function _evtShareId(ev){
  if(!ev) return '';
  if(ev.contentid) return 't'+ev.contentid;
  return 'h'+_hashStr((ev.title||'')+'|'+(ev.place||''));
}
function _favEvents(){ return S.g('favEvents',[]); }
function _isFavEvent(ev){ return _favEvents().indexOf(_evtShareId(ev))!==-1; }
function toggleFavEvent(ev0){
  if(!_curEvt) return;
  const sid=_evtShareId(_curEvt);
  const favs=_favEvents(); const i=favs.indexOf(sid);
  let log=(S.g('favLog',[])||[]).filter(f=>f.sid!==sid);   // 내 활동 기록
  if(i===-1){ favs.push(sid); log.push({sid,title:_curEvt.title,place:_curEvt.place,ts:Date.now()}); toast('관심 축제로 저장했어요 ❤️'); }
  else { favs.splice(i,1); toast('관심 축제에서 해제했어요'); }
  S.s('favEvents',favs); S.s('favLog',log);
  renderEvtActions(_curEvt);       // 상세 하트 상태 갱신
  renderFeed();                    // 홈 피드 축제 카드 하트 표시 갱신
  if(typeof _evtFullSyncIfOpen==='function') _evtFullSyncIfOpen(); // 전체보기 목록도 갱신
}
// 축제 상세의 하트·공유 액션 행 렌더
function renderEvtActions(ev){
  const wrap=document.getElementById('edActions');
  if(!wrap) return;
  const fav=_isFavEvent(ev);
  const svd=isPlaceSaved({placeId:ev.placeId||null, lat:ev.lat, lng:ev.lng, name:ev.matchName||ev.place||ev.title});
  // 아이콘만(게시물 좋아요·북마크·공유처럼). 접근성은 aria-label/title로 유지.
  wrap.innerHTML=`
    <button class="ed-act-btn${fav?' on':''}" onclick="toggleFavEvent(event)" aria-label="관심" title="${fav?'관심 저장됨':'관심'}">
      ${IC_HEART}
    </button>
    <button class="ed-act-btn bm-evt${svd?' on':''}" onclick="evtBookmark(event)" aria-label="핀마크" title="${svd?'핀마크됨':'핀마크'}">
      ${IC_BM}
    </button>
    <button class="ed-act-btn" onclick="shareEvent(event)" aria-label="공유" title="공유">
      ${IC_SHARE}
    </button>`;
}
// 볼거리(축제) 상세 → 장소 저장/해제
function evtBookmark(e){
  if(e) e.stopPropagation();
  const ev=_curEvt; if(!ev) return;
  togglePlaceSave({placeId:ev.placeId||null, lat:ev.lat, lng:ev.lng, name:ev.matchName||ev.place||ev.title, cat:ev.cat||(ev.isPlace?null:'볼거리')});
  renderEvtActions(ev);
}
// 딥링크(?festival=sid)로 특정 축제 상세 열기 — EVENTS/전체후보에서 sid로 탐색
function _openEventBySid(sid){
  const pool=(_evtSrc||[]).concat(EVENTS||[]);
  let ev=pool.find(e=>_evtShareId(e)===sid || e.id===sid || (e.contentid && ('t'+e.contentid)===sid));
  if(!ev) return false;
  // openEvtDetail은 EVENTS에서 id로 찾으므로, 없으면 임시로 편입
  if(!(EVENTS||[]).some(e=>e.id===ev.id)){ EVENTS=(EVENTS||[]).concat([ev]); }
  openEvtDetail(ev.id);
  return true;
}

// URL 스킴 보정 / 표시용 축약
function _normUrl(u){ u=(u||'').trim(); return /^https?:\/\//i.test(u)?u:'http://'+u; }
function _shortUrl(u){ return (u||'').replace(/^https?:\/\//i,'').replace(/\/$/,''); }
// URL 종류별 아이콘/라벨
function _linkMeta(url){
  const u=(url||'').toLowerCase();
  if(u.includes('instagram')) return {ico:'📷', label:'인스타그램'};
  if(u.includes('facebook'))  return {ico:'👍', label:'페이스북'};
  if(u.includes('youtube')||u.includes('youtu.be')) return {ico:'▶️', label:'유튜브'};
  if(u.includes('blog.naver')||u.includes('cafe.naver')||u.includes('naver.')) return {ico:'🟢', label:'네이버'};
  if(u.includes('twitter')||u.includes('x.com')) return {ico:'🐦', label:'트위터/X'};
  if(u.includes('kakao')) return {ico:'💛', label:'카카오'};
  return {ico:'🌐', label:'홈페이지'};
}
// "관련 링크" 섹션 — 링크들을 리스트로(일정/장소 카드와 동일 스타일) + 네이버 후기 검색 자동 추가.
function renderEvtLinks(ev, urls){
  const box=document.getElementById('edLinks');
  if(!box) return;
  const uniq=[]; (urls||[]).forEach(u=>{ u=(u||'').trim(); if(u && !uniq.some(x=>x===u)) uniq.push(u); });
  const naver='https://search.naver.com/search.naver?where=blog&query='+encodeURIComponent(ev.title+' 후기');
  let rows='';
  uniq.forEach(u=>{
    const m=_linkMeta(u);
    rows+=`<a class="ed-link-row" href="${_normUrl(u)}" target="_blank" rel="noopener">
      <div class="ed-info-ico" style="background:var(--primary-l)">${m.ico}</div>
      <div class="ed-link-txt"><div class="ed-link-label">${m.label}</div><div class="ed-link-url">${esc(_shortUrl(u))}</div></div>
      <span class="ed-link-arr">↗</span></a>`;
  });
  rows+=`<a class="ed-link-row" href="${naver}" target="_blank" rel="noopener">
    <div class="ed-info-ico" style="background:#EAF7EE">🔍</div>
    <div class="ed-link-txt"><div class="ed-link-label">네이버에서 후기 검색</div><div class="ed-link-url">'${esc(ev.title)}' 블로그 후기</div></div>
    <span class="ed-link-arr">↗</span></a>`;
  box.innerHTML=`<h4 class="ed-sec-title">🔗 관련 링크</h4><div class="ed-info-card">${rows}</div>`;
}

// 이 축제의 이야기 — 축제 위치 반경 500m 내 게시물(동네글 제외). 활성 모먼트 상단, 핀은 좋아요순.
function renderEvtStories(ev){
  const wrap=document.getElementById('edStories');
  if(!wrap) return;
  const now=Date.now();
  // 장소 상세 시트와 '같은' place_id 매칭을 써서 어디서 열든 같은 게시물·같은 개수가 나오게 통일.
  const near=_placeMatchedPosts(ev.placeId||null, ev.lat, ev.lng, ev.matchName||ev.place||ev.title);
  const moments=near.filter(p=>p.kind==='moment' && (now-p.ts)<=DAY).sort((a,b)=>b.ts-a.ts);
  const pins=near.filter(p=>!(p.kind==='moment' && (now-p.ts)<=DAY)).sort((a,b)=>(b.likes||0)-(a.likes||0)||b.ts-a.ts);
  const list=[...moments,...pins];
  wrap.innerHTML=`<h4 class="ed-sec-title">📖 이곳의 이야기${list.length?` <span class="ed-sec-count">${list.length}</span>`:''}</h4>`;
  if(!list.length){
    wrap.innerHTML+=`<div class="ed-stories-empty">아직 이곳에 남겨진 게시물이 없어요.<br>첫 이야기를 남겨보세요! ✏️</div>`;
    return;
  }
  const holder=document.createElement('div');
  holder.className='ed-stories-list';
  list.forEach(p=>{
    const card=mkCard(p);
    // 카드 본문(버튼·이미지·프로필 외)을 누르면 게시물 상세로 이동
    card.style.cursor='pointer';
    card.addEventListener('click',(e)=>{
      if(e.target.closest && e.target.closest('button, a, img, .pc-user, .pc-imgs')) return;   // 좋아요·댓글·이미지·프로필은 원래 동작 유지
      openDetail(p.id);
    });
    holder.appendChild(card);
  });
  wrap.appendChild(holder);
}

// 축제 상세 → 바로 글쓰기(위치를 축제 장소로 자동 설정)
// 상세를 닫고 나서 글쓰기로 넘어가야 하므로, 다른 화면 전환과 동일한 pending 패턴을 쓴다.
// (고정 setTimeout 방식은 상세 닫힘 애니메이션/히스토리 타이밍에 따라 이동이 씹히는 경우가 있었음)
function writeAtEvent(){
  if(!_curEvt) return;
  const ev=_curEvt;
  _pendingWriteLoc={lat:ev.lat, lng:ev.lng, name:ev.matchName||ev.place||ev.title, placeId:ev.placeId||null};
  history.back();   // 상세 닫기 → popstate 에서 글쓰기 화면 열고 위치 프리셋
}

// 카카오맵 길찾기 — 내 위치 → 축제 장소. 앱 스킴(kakaomap://) 우선, 없으면 웹 카카오맵 폴백.
function routeToEvent(){
  if(!_curEvt) return;
  const ev=_curEvt, ey=ev.lat, ex=ev.lng, nm=encodeURIComponent(ev.title||'목적지');
  const web=`https://map.kakao.com/link/to/${nm},${ey},${ex}`;   // 목적지 길찾기(웹)
  if(!LOC){ window.open(web,'_blank','noopener'); toast('내 위치를 몰라 목적지만 표시해요'); return; }
  const app=`kakaomap://route?sp=${LOC.lat},${LOC.lng}&ep=${ey},${ex}&by=CAR`; // 내 위치→축제
  _openMapApp(app, web);
}
// 앱 스킴을 시도하고, 앱이 없어(페이지 전환 없음) 실패하면 웹 URL로 폴백.
function _openMapApp(appUrl, webUrl){
  let opened=false;
  const onHide=()=>{ if(document.hidden) opened=true; };
  document.addEventListener('visibilitychange', onHide, {once:true});
  const t=setTimeout(()=>{
    document.removeEventListener('visibilitychange', onHide);
    if(!opened) window.open(webUrl,'_blank','noopener');   // 앱 미설치 → 웹 폴백
  }, 700);
  try{ window.location.href=appUrl; }
  catch(e){ clearTimeout(t); window.open(webUrl,'_blank','noopener'); }
}

