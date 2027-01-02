// 지도 범위 원 색 하나 — HOT 묶음처럼 옅은 빨강(12-24 사용자: 지역 피드·범위 고르기도 같게)
const RANGE_COL='#EF4444';
// ═══════════════════════════════════════════════
// RADIUS
// ═══════════════════════════════════════════════
let radiusMapObj = null, radiusCircleObj = null, _radiusFeedMarker = null;

function openRadiusModal(){
  renderROpts();
  openM('radius');
  setTimeout(()=>initRadiusMap(), 160);
}

function renderROpts(){
  document.getElementById('rOpts').innerHTML=RADIUS_OPTS.map(o=>`
    <div class="r-opt ${RADIUS===o.v?'sel':''}" onclick="setRadius(${o.v})">
      <span class="r-opt-ico">${rIco(o.v)}</span>
      <div class="r-opt-txt"><div class="n">${o.l}</div></div>
      ${RADIUS===o.v?'<span class="r-chk"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:16px;height:16px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>':''}
    </div>`).join('') + (()=>{ const own=!RADIUS_OPTS.some(o=>o.v===RADIUS);   // 맨 아래 '직접'(12-27 — 지도 설정 창과 같은 다섯 가지)
      return `<div class="r-opt ${own?'sel':''}" onclick="askHomeRadius()">
      <span class="r-opt-ico">${rIco(own?RADIUS:5000)}</span>
      <div class="r-opt-txt"><div class="n">${own?fmtR(RADIUS):'직접'}</div>${own?'<div class="d">직접 넣은 범위 · 누르면 다시 정해요</div>':'<div class="d">숫자로 넣기 (100m ~ 50km)</div>'}</div>
      ${own?'<span class="r-chk"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:16px;height:16px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>':''}
    </div>`; })();
}

function initRadiusMap(){
  _whenKakao(function(){
    const c = LOC||{lat:37.5172,lng:127.0473};
    if(!radiusMapObj){
      radiusMapObj = new kakao.maps.Map(document.getElementById('radiusMapEl'),{center:kll(c.lat,c.lng),level:5});
      kov(c.lat,c.lng, myLocDot(), radiusMapObj,0.5,0.5,5);
      // 롱프레스(0.5초): 그 위치에 피드 기준 핀을 찍는다. 더블탭은 카카오 기본 확대만.
      kakao.maps.event.addListener(radiusMapObj,'rightclick',function(mouseEvent){
        const ov=document.getElementById('mo-radius');
        if(!ov || !ov.classList.contains('on')) return;
        const lat=mouseEvent.latLng.getLat(), lng=mouseEvent.latLng.getLng();
        FEED_LOC={lat,lng,label:`${lat.toFixed(3)}, ${lng.toFixed(3)} 주변`};
        if(_radiusFeedMarker){ _radiusFeedMarker.setMap(null); _radiusFeedMarker=null; }
        _radiusFeedMarker=kov(lat,lng,'<div style="width:14px;height:14px;background:#F97316;border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>',radiusMapObj,0.5,0.5,4);
        updateRadiusCircle();      // 원+지도 중심을 새 핀 위치로
        renderFeed();
        if(mapReady) refreshMapPins();
        toast('피드 기준 위치가 변경됐어요');
      });
    } else {
      radiusMapObj.setCenter(kll(c.lat,c.lng));
    }
    if(FEED_LOC && !_radiusFeedMarker){
      _radiusFeedMarker=kov(FEED_LOC.lat,FEED_LOC.lng,'<div style="width:14px;height:14px;background:#F97316;border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>',radiusMapObj,0.5,0.5,4);
    }
    updateRadiusCircle();
    radiusMapObj.relayout();
  });
}

function updateRadiusCircle(){
  if(!radiusMapObj || !_kakaoReady) return;
  if(radiusCircleObj){ radiusCircleObj.setMap(null); radiusCircleObj=null; }
  const c = FEED_LOC || LOC || {lat:37.5172,lng:127.0473};
  const col = RANGE_COL;
  radiusCircleObj = new kakao.maps.Circle({
    center:kll(c.lat,c.lng), radius:RADIUS,
    strokeWeight:2, strokeColor:col, strokeOpacity:0.8,
    fillColor:col, fillOpacity:0.1, map:radiusMapObj
  });
  if(RADIUS<99999){
    // 모달이 막 열려 컨테이너 크기가 0인 채로 setBounds 하면 전국 단위로 축소되어 보임.
    // relayout()로 실제 크기를 먼저 반영한 뒤 원 영역에 맞춰야 적정 줌이 나온다.
    radiusMapObj.relayout();
    const d=RADIUS/111000;
    const dl=RADIUS/(111000*Math.cos(c.lat*Math.PI/180));
    radiusMapObj.setBounds(new kakao.maps.LatLngBounds(kll(c.lat-d,c.lng-dl),kll(c.lat+d,c.lng+dl)));
  }
}

function rIco(r){ const k=r<=100?3:r<=500?5:r<=1000?7:9; return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5" opacity=".25"/><circle cx="12" cy="12" r="${k}"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>`; }   // 반경 크기를 원 크기로

function setRadius(r){
  RADIUS=r; S.s('radius',r);
  _feedFocus=null;               // 거리 필터는 현재 위치(FEED_LOC/LOC) 기준 — 핀 100m 포커스 해제
  _rtabsOpen=false;              // 선택하면 필터 드롭다운 접기
  renderROpts();
  renderHomeRTabs();
  _renderHomeRadiusBar();
  updateRadiusCircle();
  updateRadiusDisplay();
  // 반경은 '내 주변' 피드의 범위 — 전국 보기 중이었으면 내 주변으로 전환되며 적용
  if(_homeScope!=='near'){ setHomeScope('near'); }
  else { renderFeed(); _renderHomeModeLabel(); }
  if(mapReady) refreshMapPins();
  if(homeMapExpanded) collapseHomeMap();
  // 반경을 고르면 지도가 그 원이 다 보이게(12-21)
  setTimeout(()=>{ const c=FEED_LOC||LOC; if(homeMapObj&&c){ homeMapObj.setLevel(_rangeLevel(r)); homeMapObj.setCenter(kll(c.lat,c.lng)); try{ refreshHomeMapPins(true); }catch(e){} } }, 250);
  toast(`반경 ${fmtR(r)}로 설정됐어요`);
}
function updateRadiusDisplay(){
  const settREl=document.getElementById('settR');
  if(settREl) settREl.textContent=fmtR(RADIUS);
  document.getElementById('mapRBadge').innerHTML=uiIcon(P_TARGET,14)+' '+fmtR(RADIUS)+' 이내';
}

// ═══════════════════════════════════════════════
// MAP (KAKAO)
// ═══════════════════════════════════════════════
function kll(lat,lng){ return new kakao.maps.LatLng(lat,lng); }

// ── 카카오 지도 축척 막대("500m") 숨김 ──
// 카카오 축척 요소엔 'scale' 같은 클래스가 없어서 CSS만으론 안 숨겨진다.
// 지도 안에서 '숫자+m/km' 글자를 가진 작은 요소를 찾아, 아래쪽(bottom)에 붙은 컨트롤 칸째로 숨긴다.
// 마커·오버레이는 top/left로 배치되므로 bottom 기준 컨트롤만 걸린다.
const _SCALE_TXT=/^\d+(\.\d+)?\s?(m|km)$/i;
const _MAP_ROOT_SEL='#sharedMap,#homeMap,#newsMap,#map,#srchMap,#postMap,#profMapEl,#uprofMapEl,#evtMapEl,#evtFullMap,#radiusMapEl,#locPickMap,#ckMapEl';
function _hideKakaoScale(){
  document.querySelectorAll(_MAP_ROOT_SEL).forEach(root=>{
    root.querySelectorAll('div,span').forEach(n=>{
      if(n.children.length>0 || !_SCALE_TXT.test((n.textContent||'').trim())) return;
      let a=n;
      while(a && a!==root){
        const st=a.style;
        if(st && st.position==='absolute' && st.bottom && !st.top){ a.style.setProperty('display','none','important'); return; }
        a=a.parentElement;
      }
    });
  });
}
let _scaleRaf=0;
new MutationObserver(()=>{ if(_scaleRaf) return; _scaleRaf=requestAnimationFrame(()=>{ _scaleRaf=0; _hideKakaoScale(); }); })
  .observe(document.documentElement,{childList:true,subtree:true,characterData:true});

// ── 공용: 지도를 마커들이 화면에 꽉 차도록 줌/센터 자동 조정 ──
// 모든 지도(홈/프로필/축제 등)에서 재사용해 "너무 넓게 보이는" 문제가 재발하지 않게 한다.
//  • 마커 1개  → 그 위치 중심 + 지정 줌(기본 5)
//  • 마커 여러개 → LatLngBounds + setBounds 로 꽉 차게, 그래도 레벨 10 초과면 최대 8로 제한
//  • 컨테이너가 아직 렌더 전(크기 0)일 수 있어 relayout 후 한 번 더 보정(setTimeout)한다.
// 위/경도가 유효한지 검사(0·null·undefined·NaN·범위밖 제외) — 잘못된 좌표 하나가 bounds를 왜곡하는 것 방지
function _validLatLng(la,lo){
  la=+la; lo=+lo;
  return isFinite(la)&&isFinite(lo)&&la!==0&&lo!==0&&Math.abs(la)<=90&&Math.abs(lo)<=180;
}
let _fitSeq=0;

// 내 위치 파란점은 항상 최상단(다른 어떤 마커보다 위) — 큰 z-index로 고정
const MY_LOC_Z=100000;
function kov(lat,lng,html,mapRef,xA,yA,z){
  const ov=new kakao.maps.CustomOverlay({
    position:kll(lat,lng), content:html,
    xAnchor:xA??0.5, yAnchor:yA??0.5, zIndex:z??3
  });
  if(mapRef) ov.setMap(mapRef);
  if(typeof html==='string' && html.indexOf('my-loc-marker')>=0){ _MY_DOTS.push(ov); if(_MY_DOTS.length>40) _MY_DOTS.splice(0,_MY_DOTS.length-40); }
  return ov;
}
// 지도 위 파란 내 위치 점들 — 위치가 더 정확해지면 다시 그리지 않고 자리만 옮긴다(_locRefine)
const _MY_DOTS=[];
function _myDotsMove(){ if(!LOC) return; const ll=kll(LOC.lat,LOC.lng); _MY_DOTS.forEach(o=>{ try{ o.setPosition(ll); }catch(e){} });
  try{ if(typeof _meHold!=='undefined' && _meHold && CURTAB==='home' && homeMapObj) homeMapObj.panTo(ll); }catch(e){} }   // ◎로 내 위치를 보고 있는 동안엔 다듬어진 자리로 지도도 같이
// ══ 장소 지도는 한 장(12-16) — 홈·검색·장소 화면이 같은 카카오 지도 하나를 같이 쓴다 ══
//  · 화면마다 '손잡이'(homeMapObj·srchMapObj·placeMapObj)를 갖고, 지금 보이는 화면의 손잡이만 실제 지도를 움직인다.
//  · 안 보이는 화면이 지도를 움직이거나 핀을 그리면: 자리(가운데·확대)는 적어만 두고, 핀은 등록만 해 둔다 → 그 화면이 다시 보일 때 그대로 나타난다.
//  · 손잡이를 카카오 함수에 직접 넘기지 말 것(new CustomOverlay({map:손잡이}) 금지 → kov()나 .setMap(손잡이) 사용, 이벤트는 _smOn).
const _SM={map:null, el:null, cur:null, own:{}};
const _SM_SCR={'s-home':'home','s-search':'srch','s-place':'place'};
function _smIsH(x){ return !!(x && x.__smOwn); }
function _smPatch(){
  if(_smPatch.done) return; _smPatch.done=true;
  ['CustomOverlay','Marker','Circle','Polyline','Polygon','Rectangle','Ellipse'].forEach(n=>{
    const C=kakao.maps[n]; if(!C || !C.prototype || typeof C.prototype.setMap!=='function') return;
    const orig=C.prototype.setMap;
    C.prototype.__smOrig=orig;
    C.prototype.setMap=function(m){
      if(this.__smO){ const o=_SM.own[this.__smO]; if(o) o.ovs.delete(this); this.__smO=null; }
      if(_smIsH(m)){ const o=_SM.own[m.__smOwn]; this.__smO=m.__smOwn; if(o) o.ovs.add(this); return orig.call(this, _SM.cur===m.__smOwn?_SM.map:null); }
      return orig.call(this, m);
    };
  });
}
function _smHandle(name, box, opts){
  _smPatch();
  let o=_SM.own[name];
  if(!o){
    o=_SM.own[name]={box, c:opts.center, lv:opts.level, ovs:new Set()};
    const on=()=>_SM.cur===name;
    const st={ __smOwn:name,
      setCenter(ll){ o.c=ll; if(on()) _SM.map.setCenter(ll); },
      panTo(ll){ if(ll && !ll.getSouthWest) o.c=ll; if(on()) _SM.map.panTo(ll); },
      setLevel(lv,op){ o.lv=lv; if(on()) (op?_SM.map.setLevel(lv,op):_SM.map.setLevel(lv)); },
      getCenter(){ return on()?_SM.map.getCenter():o.c; },
      getLevel(){ return on()?_SM.map.getLevel():o.lv; },
      relayout(){ if(on()) _SM.map.relayout(); }
    };
    o.h=new Proxy(st,{ get(t,k){ if(k in t) return t[k]; const v=_SM.map?_SM.map[k]:undefined; return typeof v==='function' ? function(){ return on()?v.apply(_SM.map,arguments):undefined; } : v; } });
  }
  o.box=box;
  if(!_SM.map){
    _SM.el=document.createElement('div'); _SM.el.id='sharedMap'; _SM.el.style.cssText='width:100%;height:100%';
    box.appendChild(_SM.el);
    _SM.map=new kakao.maps.Map(_SM.el,{center:opts.center, level:opts.level});
    _SM.cur=name;
  }
  _smSync();
  return o.h;
}
// 지금 보이는 화면에 지도를 넘긴다: 앞 화면의 자리를 적어 두고 핀을 내린 뒤, 지도 칸을 옮기고 새 화면의 자리·핀을 올린다
function _smSync(){
  if(!_SM.map) return;
  const scr=document.querySelector('.scr.active'), want=scr&&_SM_SCR[scr.id];
  if(!want || !_SM.own[want] || want===_SM.cur) return;
  const from=_SM.cur, prev=_SM.own[from], next=_SM.own[want];
  if(prev){
    try{ prev.c=_SM.map.getCenter(); prev.lv=_SM.map.getLevel(); }catch(e){}
    prev.ovs.forEach(ov=>{ try{ ov.__smOrig.call(ov,null); }catch(e){} });
  }
  _SM.cur=want;
  try{ _closeMapOpt(); }catch(e){}
  next.box.appendChild(_SM.el);
  try{ _SM.map.relayout(); }catch(e){}
  if(want!=='place'){   // 장소 화면은 보던 자리에서 시작해 스스로 그 장소로 움직인다(_placeRender)
    try{ _SM.map.setLevel(next.lv); if(want==='home' && from==='place') _SM.map.panTo(next.c); else _SM.map.setCenter(next.c); }catch(e){}
  }
  next.ovs.forEach(ov=>{ try{ ov.__smOrig.call(ov,_SM.map); }catch(e){} });
}
// 손잡이의 지도 이벤트 — 그 화면이 지도를 쥐고 있을 때만 불린다
function _smOn(h, type, fn){ kakao.maps.event.addListener(_SM.map, type, function(){ if(_SM.cur===h.__smOwn) return fn.apply(this, arguments); }); }

// 지도 '빈 곳' 탭 감지 → onEmptyTap 실행. (당근처럼 지도 탭하면 하단 시트 내려가 지도 커지는 용도)
//  • 탭 판정: pointerdown→up 이동 8px 미만 & 250ms 이내(드래그·롱프레스는 제외)
//  • 빈 곳 판정: 마커/배지/버튼(onclick 포함)을 탭한 게 아니면 '빈 지도'로 간주
//    - 필터 목록: 핀(.pinmk) · 조회수배지(.mk-views) · 내위치(.my-loc-marker) · 저장(.sv-marker)
//      · 핫플카드(.hotplace-card) · 체크인(.checkin-marker) · 검색핀(.search-pin) · onclick 붙은 요소([onclick])
//      (소식 지도의 🔥 핫플 대표점은 class 없이 onclick만 있어 [onclick]로 걸러짐)
const _MAP_MARKER_SEL='.pinmk,.mk-views,.my-loc-marker,.sv-marker,.hotplace-card,.checkin-marker,.search-pin,[onclick]';
function _bindMapTapToExpand(mapEl, mapObj, onEmptyTap){
  if(!mapEl || mapEl._tapExpandBound) return;   // 중복 바인딩 방지
  mapEl._tapExpandBound=true;
  // 만진 지점이 마커/배지/버튼(onclick 포함)인지 판정 — 그러면 확장하지 않고 마커 원래 동작(장소 열기)만.
  const isMarker = t => !!(t && t.closest && t.closest(_MAP_MARKER_SEL));
  // 손이 '닿는 순간' 바로 확장(당근 지도처럼). 탭 릴리즈를 기다리지 않고, 지도를 움직이려 만지든 살짝 건드리든
  // 마커가 아니면 즉시 onEmptyTap. 캡처 단계로 카카오 내부 드래그 핸들러보다 먼저 실행돼 확실히 잡힌다.
  // 한 번의 터치에 touchstart/pointerdown/mousedown이 겹쳐 발동해도 expand*는 멱등(이미 확장이면 no-op)이라 안전.
  const onDown = e => { if(!isMarker(e.target)) onEmptyTap(); };
  ['touchstart','pointerdown','mousedown'].forEach(ev=>
    mapEl.addEventListener(ev, onDown, true));
}

// ── 지도 마커 클러스터링(카카오 MarkerClusterer) ──
let mapClusterer=null;
const _MK_IMG={};
function _svgURI(svg){ return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg); }
// 게시물 마커 이미지 — 통일 브랜드 핀(물방울)과 동일한 실루엣. 기본=흰 점, 모먼트=노란 번개.
// 클러스터러는 CustomOverlay가 아닌 Marker를 묶으므로 이미지로 렌더한다.
// 클러스터러는 CustomOverlay가 아닌 Marker(이미지)를 묶으므로 동일 SVG를 data-URI로 렌더한다.
// kind: 'pin'|'moment', mine: 내 글이면 민트 링(오프셋도 확장된 viewBox 기준으로 재계산).
function _markerImage(kind, mine){
  const shape=(kind==='moment')?'moment':'pin';
  const key=shape+(mine?'_m':'');
  if(_MK_IMG[key]) return _MK_IMG[key];
  const s=_PIN_SPEC[shape], scale=_dispScale(s), padVB=mine?_RING_PAD_PX/scale:0;
  const Wpx=(s.w+2*padVB)*scale, Hpx=(s.h+2*padVB)*scale;      // 표시 px
  const txPx=(s.tip[0]+padVB)*scale, tyPx=(s.tip[1]+padVB)*scale;  // 뾰족끝 offset(px)
  const svg = (shape==='moment') ? momentIcon({ring:mine?'mine':null, embed:true})
                                  : pinIcon({ring:mine?'mine':null, embed:true});
  _MK_IMG[key]=new kakao.maps.MarkerImage(_svgURI(svg), new kakao.maps.Size(Math.round(Wpx),Math.round(Hpx)), {offset:new kakao.maps.Point(Math.round(txPx),Math.round(tyPx))});
  return _MK_IMG[key];
}
function _ensureClusterer(){
  if(mapClusterer || !(kakao.maps.MarkerClusterer)) return mapClusterer;
  mapClusterer=new kakao.maps.MarkerClusterer({
    map:mapObj, averageCenter:true, minLevel:5, disableClickZoom:false, gridSize:70,
    styles:[{width:'42px',height:'42px',background:'#A843D7',color:'#fff',borderRadius:'21px',textAlign:'center',lineHeight:'42px',fontSize:'14px',fontWeight:'800',border:'2px solid #fff',boxShadow:'0 3px 12px rgba(0,0,0,.32)'}]
  });
  return mapClusterer;
}
function initMap(){
  _whenKakao(function(){
    if(!mapReady){
      const c=LOC||{lat:37.5172,lng:127.0473};
      mapObj=new kakao.maps.Map(document.getElementById('map'),{
        center:kll(c.lat,c.lng), level:3
      });
      kakao.maps.event.addListener(mapObj,'click',onMapClickForFeedPin);
      // 지도를 옮기거나 확대/축소해 멈추면 보이는 영역의 축제 핀을 다시 계산
      kakao.maps.event.addListener(mapObj,'idle',refreshMapPins);
      mapReady=true;
    }
    refreshMapPins();
    setTimeout(()=>mapObj.relayout(),200);
  });
}

function refreshMapPins(){
  mapMarkers.forEach(m=>m.setMap(null)); mapMarkers=[];
  if(mapCircle){mapCircle.setMap(null); mapCircle=null;}
  mapFeedPin=null;

  if(LOC){
    mapMarkers.push(kov(LOC.lat,LOC.lng, myLocDot(), mapObj,0.5,0.5,MY_LOC_Z));
  }

  const base=FEED_LOC||LOC;
  if(base&&RADIUS<99999){
    const cc=RANGE_COL;
    mapCircle=new kakao.maps.Circle({
      center:kll(base.lat,base.lng), radius:RADIUS,
      strokeWeight:1.5, strokeColor:cc, strokeOpacity:0.8,
      strokeStyle:'dashed', fillColor:cc, fillOpacity:0.06,
      map:mapObj
    });
  }

  if(FEED_LOC){
    // 활성 위치(다른 동네 보는 중) — 검색 핀(🔍) + 빨강+주황 테두리. 탭하면 내 위치로 복귀.
    mapFeedPin=_placePin(mapObj,FEED_LOC.lat,FEED_LOC.lng,'search',{ring:'active', onclick:'resetFeedLoc()', title:'다른 동네 보는 중 · 탭하면 내 위치로'},4);
    mapMarkers.push(mapFeedPin);
  }

  const nowMp=Date.now();
  let posts=S.posts().filter(p=> !p.area && !(p.kind==='moment' && (nowMp-p.ts)>DAY)); // 동네글·만료 모먼트 제외
  if(LOC&&RADIUS<99999) posts=posts.filter(p=>dist(LOC.lat,LOC.lng,p.lat,p.lng)<=RADIUS);
  // 게시물 마커 — 카카오 클러스터러로 묶음(확대하면 개별 마커로 풀림). 라이브러리 미로드 시 개별 오버레이로 폴백.
  const clusterer=_ensureClusterer();
  if(clusterer){
    clusterer.clear();
    const cms=posts.filter(p=>_validLatLng(p.lat,p.lng)).map(p=>{
      const mk=new kakao.maps.Marker({position:kll(p.lat,p.lng), image:_markerImage(_postPinKind(p), _isMinePost(p))});
      kakao.maps.event.addListener(mk,'click',()=>openPostFromMap(p.id));
      return mk;
    });
    clusterer.addMarkers(cms);
  } else {
    posts.forEach(p=>{
      mapMarkers.push(_placePostPin(mapObj,p,false,`openPostFromMap('${p.id}')`,3));
    });
  }

  // 주변 축제·행사 핀(가볼만한 곳) — 아웃라인 물방울 핀. 실내(문화시설)=건물, 실외=선글라스.
  _eventsForMap(mapObj, 60).forEach(ev=>{
    mapMarkers.push(_placePin(mapObj,ev.lat,ev.lng,'festival',{onclick:`openEvtFromMap('${ev.id}')`, title:esc(ev.title||''), indoor:_evtIndoor(ev)},2));
  });
}

function openPostFromMap(id){ if(!mapPinMode) openDetail(id); }
function openEvtFromMap(id){ if(!mapPinMode) openEvtDetail(id, true); }
function centerMap(){
  if(!LOC){ toast('위치 정보가 없어요. 위치를 먼저 설정해주세요'); return; }
  if(!mapObj) return;
  mapObj.setLevel(3);
  mapObj.panTo(kll(LOC.lat,LOC.lng));
}

// ─── HOME 상단 지도 ───────────────────────────────
// 반경(RADIUS)에 어울리는 기본 줌 레벨
// 반경 r인 원이 지도에 다 보이는 넓이(카카오 단계). 10km까지는 예전 그대로(가장 멀리 9), 그보다 넓으면 더 물러난다(12-27: 30km·직접 50km)
function _rangeLevel(r){ r=+r||1000; return r<=10000 ? Math.min(9,_radiusToLevel(r)+1) : r<=19000 ? 10 : r<=38000 ? 11 : 12; }
function _radiusToLevel(r){
  if(r<=100) return 2;
  if(r<=500) return 4;
  if(r<=1000) return 5;
  if(r<=3000) return 6;
  if(r<=5000) return 7;
  return 8;
}
function initHomeMap(){
  _whenKakao(function(){
    const el=document.getElementById('homeMap');
    if(!el) return;
    if(!homeMapReady){
      // 첫 카드 위치가 있으면 거기서(스펙: 지도는 지금 보는 카드 위치), 없으면 내 위치. 스케일은 선호값.
      const first=_activeFromEl(document.querySelector('#feedWrap [data-lat]'));
      const c = first ? {lat:(first.p?first.p.lat:first.g.lat), lng:(first.p?first.p.lng:first.g.lng)} : (LOC||{lat:37.5172,lng:127.0473});
      homeMapObj=_smHandle('home',el,{center:kll(c.lat,c.lng),level:_mapScalePref});
      _bindHomeFeedScroll();   // 피드 스크롤 → 지도 따라가기(전국·내 주변 공통)
      _bindHomeLocBtn();       // ◎ 탭=내 주변 · 길게=반경/스케일
      // 지도를 움직이거나 확대/축소해 멈추면(idle) 화면 안의 체크인·저장 마커를 다시 계산.
      _smOn(homeMapObj,'idle',_homePinsOnIdle);
      _smOn(homeMapObj,'zoom_start',()=>{ el.classList.add('map-zooming'); });
      // 지도 롱프레스(카카오 rightclick) → 그 위치 주변 피드로(네이버지도 방식) — 스펙 외 보조 동작, 유지
      _smOn(homeMapObj,'rightclick',function(me){
        if(_homePinJustTapped) return;
        const ll=me.latLng;
        homeExploreAt(ll.getLat(), ll.getLng());
      });
      // (스펙에 없음) 지도 탭으로 전체화면 확장은 바인딩하지 않는다 — 레이아웃이 예측 가능해야 피드↔지도 연동이 읽힌다.
      homeMapReady=true;
    }
    _homeSyncFirst();
    _renderHomeModeLabel();
    setTimeout(()=>{ if(homeMapObj){ homeMapObj.relayout(); _homeSyncFirst(); } },180);
  });
}

// 홈 지도를 특정 좌표로 이동(게시 직후 새 글 위치로 지도-피드 연동).
// 지도가 아직 생성 전이거나 홈 섹션이 막 보이기 시작했을 수 있어, relayout 후 setCenter로 확실히 맞춘다.
function _focusHomeMapOn(lat,lng){
  if(!_validLatLng(lat,lng)) return;
  const apply=()=>{
    if(!homeMapObj) return;
    homeMapObj.relayout();                    // 섹션 표시 직후 크기 재계산(안 하면 중심이 어긋남)
    homeMapObj.setLevel(_radiusToLevel(RADIUS));
    homeMapObj.setCenter(kll(lat,lng));        // panTo(애니메이션) 대신 즉시 이동
    refreshHomeMapPins();
  };
  _whenKakao(()=>{
    if(homeMapReady && homeMapObj){ setTimeout(apply,140); }   // goTab의 relayout(80ms) 이후에 확정
    else { let n=0; const t=setInterval(()=>{ if(homeMapObj){ clearInterval(t); apply(); } else if(++n>15){ clearInterval(t); } },120); }
  });
}

// ─── 홈 지도 전체화면 확장(피드 최상단에서 아래로 당기면 확장, 피드 올리면 복귀) ───
let homeMapExpanded=false;
function expandHomeMap(){
  // 홈 지도 펼침 + 위 검색창은 쓰지 않는다(2026-12-14 결정: 검색은 검색 탭 하나로, 기기마다 동작 달라지던 원인).
  return;
  if(homeMapExpanded) return;
  homeMapExpanded=true;
  document.getElementById('s-home').classList.add('map-expanded');
  setTimeout(()=>{ if(homeMapObj){ homeMapObj.relayout(); refreshHomeMapPins(); } },300);
}
function collapseHomeMap(){
  if(!homeMapExpanded) return;
  homeMapExpanded=false;
  document.getElementById('s-home').classList.remove('map-expanded');
  const box=document.getElementById('homeMapResults'); if(box) box.style.display='none';
  setTimeout(()=>{ if(homeMapObj){ homeMapObj.relayout(); refreshHomeMapPins(); } },300);
}
let _homePullSetup=false;
function _setupHomePullExpand(){
  if(_homePullSetup) return; _homePullSetup=true;
  const home=document.getElementById('s-home');
  if(!home) return;
  // 거리 필터 드롭다운 바깥을 누르면 닫기
  document.addEventListener('click', e=>{ if(_rtabsOpen && !(e.target.closest && e.target.closest('#homeRTabs'))) _closeRTabs(); });
  let startY=null;
  home.addEventListener('touchstart',e=>{
    // '가볼만한곳'(places-mode)에선 지도가 240px 고정 + 목록만 스크롤 → 확장 자체를 막는다(세그먼트 버튼 유지).
    // 지도 위에서 시작한 손가락은 지도를 옮기는 것이므로 당겨서 새로고침으로 치지 않는다(12-17 고장 수정).
    const onMap = e.target && e.target.closest && e.target.closest('.home-map-wrap');
    startY=(!onMap && home.scrollTop<=0 && !homeMapExpanded && !home.classList.contains('places-mode'))?e.touches[0].clientY:null;
  },{passive:true});
  home.addEventListener('touchmove',e=>{
    if(startY==null) return;
    const dy=e.touches[0].clientY-startY;   // 아래로 당김 → 당겨서 새로고침
    const ind=_ptrInd(); if(dy>12){ ind.style.display='flex'; ind.style.transform=`translate(-50%,${Math.min(dy*0.5,56)}px)`; ind.textContent=dy>90?'↻ 놓으면 새로고침':'↓ 당겨서 새로고침'; ind._go=dy>90; }
  },{passive:true});
  home.addEventListener('touchend',()=>{ startY=null; const ind=_ptrInd(); if(ind.style.display==='none') return;
    if(ind._go){ ind._go=false; ind.textContent='새로고침 중…'; setTimeout(()=>{ try{ if(typeof _feedMixReroll==='function') _feedMixReroll();   // 홈 탭을 다시 눌렀을 때와 같은 새로고침(새 글 받기·순서 다시 섞기·본 글 뒤로) — 예전엔 같은 순서로 다시 그리기만 해서 바뀐 게 없어 보였다(12-25 점검). 보던 범위(내 주변·더보기)는 그대로
      renderFeed(); updateNtfBadge&&updateNtfBadge(); }catch(e){} ind.style.display='none'; toast('새로고침했어요'); },450); }
    else ind.style.display='none'; },{passive:true});
  // [마우스] 피드 최상단에서 휠을 위로 굴리면 확장(터치 드래그 대체). 지도 위 휠은 지도 줌에 양보.
  home.addEventListener('wheel',e=>{
    if(homeMapExpanded || home.scrollTop>0 || e.deltaY>=0 || home.classList.contains('places-mode')) return;
    if(e.target && e.target.closest && e.target.closest('#homeMap')) return;
    expandHomeMap();
  },{passive:true});
  // 확장 상태에서 피드를 위로 올리면(스크롤 발생) 원래대로 복귀
  // 단, 검색 결과 목록이 열려 있으면 목록 내부 스크롤로 오인되므로 축소하지 않는다.
  home.addEventListener('scroll',()=>{
    if(homeMapExpanded && home.scrollTop>20 && !_hmrOpen()) collapseHomeMap();
  },{passive:true});
  // 검색 결과 목록 내부의 터치/스크롤은 바깥으로 전파하지 않는다(목록 자체 스크롤만)
  const rbox=document.getElementById('homeMapResults');
  if(rbox){
    ['touchstart','touchmove','wheel','scroll'].forEach(ev=>
      rbox.addEventListener(ev,e=>e.stopPropagation(),{passive:true}));
    // 결과를 스크롤하면 키보드를 내려 더 많은 결과가 보이게(네이버지도풍). 검색창을 다시 탭하면 키보드 복귀.
    ['touchmove','wheel','scroll'].forEach(ev=>
      rbox.addEventListener(ev,()=>{ const inp=document.getElementById('hmsInp'); if(inp&&document.activeElement===inp) inp.blur(); },{passive:true}));
  }
  // 목록 바깥(지도)을 터치하면 목록 닫기
  const hmap=document.getElementById('homeMap');
  if(hmap){
    hmap.addEventListener('touchstart',_hideHomeResults,{passive:true});
    hmap.addEventListener('mousedown',_hideHomeResults);
  }
}
// ═══════════════════════════════════════════════
// 스크롤 UX: 바 숨김/표시 + 새 게시물 버튼 (트위터/X 방식) — 홈·소식 피드 공용
// ═══════════════════════════════════════════════
const _BAR_HIDE_START=120;   // 이 지점 아래에서만 바를 숨김(최상단 근처에선 항상 표시)
const _BAR_DELTA=6;          // 방향 판정 최소 이동량
const _BAR_SHOW_SPEED=2.5;   // 또는 최근 0.15초 평균이 이만큼 빠를 때(px/ms)만 — 한 번 튄 값으로는 안 나온다
let _barsHidden=false, _barsAdjusting=false;
function _cssPx(name){ return parseInt(getComputedStyle(document.documentElement).getPropertyValue(name),10)||0; }
// which: 'home'|'news' → 스크롤 컨테이너 엘리먼트
function _feedScroller(which){ return document.getElementById(which==='news' ? 'newsFeed' : 's-home'); }
// 현재 활성 피드('home'|'news') 또는 null
function _activeFeed(){ return CURTAB==='home' ? 'home' : (CURTAB==='notifications' ? 'news' : null); }
// 바 숨기기/보이기 — 패딩이 즉시 바뀌므로(트랜지션 없음) 스크롤 위치를 헤더 높이만큼 보정해 콘텐츠 점프를 없앤다.
function _setBars(hidden, scroller){
  if(hidden===_barsHidden) return;
  _barsHidden=hidden;
  const hh=_cssPx('--hh');
  document.body.classList.toggle('bars-hidden', hidden);
  if(scroller){
    // 숨김: 상단 패딩(hh)이 사라져 콘텐츠가 위로 올라가므로 scrollTop도 hh만큼 줄여 시야 고정. 표시: 반대.
    const next = hidden ? Math.max(0, scroller.scrollTop - hh) : scroller.scrollTop + hh;
    _barsAdjusting=true;
    scroller.scrollTop=next;
    requestAnimationFrame(()=>{ _barsAdjusting=false; });
  }
}
// 탭 전환 등에서 바 상태를 기본(표시)으로 복귀(보정 없음 — 화면이 안 보이는 상태이므로)
function _resetBars(){
  if(_barsHidden){ _barsHidden=false; document.body.classList.remove('bars-hidden'); }
  _hideNewPostsBtn();
}
// 홈/소식 두 피드에 스크롤 UX(바 숨김 + 새 글 버튼) 연결
// 앱이 저절로 굴릴 때는 이것으로 — 굴러가는 도중에 위 줄을 숨기거나 꺼내며 높이를 고치면 그 자리에서 멈춘다(1-2 — 프로필 지도에서 핀을 눌러도 그 글까지 안 갔다)
function _autoScroll(sc, top){ sc._auto=performance.now()+1500; const off=()=>{ sc._auto=0; }; ['touchstart','wheel'].forEach(k=>sc.addEventListener(k,off,{once:true,passive:true}));
  try{ sc.scrollTo({top:Math.max(0,top),behavior:'smooth'}); }catch(e){ sc.scrollTop=top; } }
let _feedUXReady=false;
function _setupFeedScrollUX(){
  if(_feedUXReady) return; _feedUXReady=true;
  const home=document.getElementById('s-home');
  if(home) _attachFeedScrollUX(home, 'home');
  const news=document.getElementById('newsFeed');
  if(news) _attachFeedScrollUX(news, 'news');
  const prof=document.getElementById('s-profile');      // 프로필도 같은 규칙(12-21 사용자: 프로필엔 빠져 있었음)
  if(prof) _attachFeedScrollUX(prof, 'profile');
  // 검색(지역 피드)·장소 화면도 홈과 같게(12-23 사용자: 검색에선 위 로고 줄·아래 탭이 계속 보였다)
  ['s-search','s-place'].forEach(id=>{ const el=document.getElementById(id); if(el) _attachFeedScrollUX(el, 'profile'); });
  // 다른 사람 프로필 판도 같은 규칙(12-25 점검 — 홈을 내리다 이름을 눌러 들어가면 탭 줄이 아예 없고, 맨 위에서 들어가면 내려도 계속 떠 있었다).
  //  판은 화면 위에 따로 떠 있어서 밑 화면의 숨김 상태(bars-hidden)는 건드리지 않고 판 자신의 표시(uprof-down)만 바꾼다 → 닫으면 밑 화면은 보던 그대로.
  const up=document.getElementById('userProf'); if(up) _attachFeedScrollUX(up, 'profile', h=>document.body.classList.toggle('uprof-down', !!h));
}
function _attachFeedScrollUX(scroller, which, setFn){
  const setBars=setFn||_setBars;   // 이 화면이 줄을 숨기고 보이는 방법(기본 = 로고 줄·탭 줄)
  let last=scroller.scrollTop, upAcc=0, hist=[], lastT=0;
  scroller.addEventListener('scroll',()=>{
    const now=performance.now();
    if(now-lastT>300){ upAcc=0; hist=[]; }   // 손을 멈췄다 다시 올리면 처음부터 센다(조금씩 여러 번 올려도 안 나오게)
    lastT=now;
    if(_barsAdjusting){ last=scroller.scrollTop; return; }
    if(now<(scroller._auto||0) && scroller.scrollTop>=8){ last=scroller.scrollTop; return; }   // 앱이 저절로 굴리는 중(_autoScroll)
    // 홈 지도 전체확장 중엔 바를 건드리지 않음(스크롤은 지도 축소용)
    if(which==='home' && typeof homeMapExpanded!=='undefined' && homeMapExpanded){ last=scroller.scrollTop; _refreshNewPostsBtn(); return; }
    const y=scroller.scrollTop;
    if(y<8){ setBars(false, null); }                 // 최상단 근처: 항상 표시(보정 불필요)
    else {
      const dy=y-last;
      // 위로 조금 올리는 것(사진을 자세히 보려고 위치 맞추기)으로는 바를 꺼내지 않는다(12-18 사용자 결정).
      // 얼마나 올렸는지(거리)는 보지 않고, 얼마나 세게(빠르게) 올렸는지만 본다(12-20 사용자 결정).
      //  천천히 끌어 올리면 아무리 많이 올려도 안 나오고, 휙 올렸을 때만 나온다.
      if(dy>0){ upAcc=0; hist=[]; } else upAcc+=-dy;
      hist.push([now,y]); while(hist.length && now-hist[0][0]>150) hist.shift();
      const span=hist.length>2 ? now-hist[0][0] : 0;
      const avgUp=span>=60 ? (hist[0][1]-y)/span : 0;   // 최근 0.15초 동안 위로 간 평균 빠르기
      if(y>_BAR_HIDE_START && dy>_BAR_DELTA) setBars(true, scroller);        // 아래로 → 숨김
      else if(dy<0 && avgUp>=_BAR_SHOW_SPEED){ upAcc=0; hist=[]; setBars(false, scroller); }  // 위로 세게(빠르게) → 표시
    }
    last=scroller.scrollTop;    // 보정으로 바뀌었을 수 있어 다시 읽음
    // 최상단에 도달하면 대기 중인 새 글을 자동 반영
    if(which!=='profile' && scroller.scrollTop<=4 && _incoming.length){ _applyIncoming(which, false); }
    _refreshNewPostsBtn();
  },{passive:true});
}

// ── 새 게시물 버퍼(세션 메모리 — 사용자가 버튼을 눌러야 실제 피드에 반영) ──
let _incoming=[];
function queueIncomingPost(p){ _incoming.push(p); _refreshNewPostsBtn(); }
// '새 게시물 보기' 버튼은 없앴다(12-22 사용자: 홈 탭을 누르면 새 글을 보는 걸 다 안다).
//  다른 사람 새 글은 피드 맨 위로 올라가거나 홈 탭을 다시 누를 때 들어온다(_flushIncoming).
function _flushIncoming(){
  if(!_incoming.length) return;
  const cur=S.posts(); const ids=new Set(cur.map(p=>p.id));
  const add=_incoming.filter(p=>!ids.has(p.id));
  if(add.length) S.setPosts([...add, ...cur]);
  _incoming=[];
}
function _refreshNewPostsBtn(){
  const btn=document.getElementById('newPostsBtn'); if(!btn) return;
  const which=_activeFeed();
  const sc=which && _feedScroller(which);
  if(!which || !_incoming.length || !sc || sc.scrollTop<=_BAR_HIDE_START){ _hideNewPostsBtn(); return; }
  const n=_incoming.length;
  // 지도 위 말풍선(장소 이름 +N)과 겹치지 않게 지도 바로 아래에 띄운다(12-21 사용자: 위쪽 버튼이 겹쳐 있음)
  const mw=which==='home'?document.querySelector('#s-home .home-map-wrap'):null;
  btn.style.setProperty('--npb-map', (mw?mw.offsetHeight:0)+'px');
  btn.querySelector('.npb-label').textContent = n>1 ? `새 게시물 ${n}개 보기` : '새 게시물 보기';
  btn.classList.add('show');
}
function _hideNewPostsBtn(){ const b=document.getElementById('newPostsBtn'); if(b) b.classList.remove('show'); }
// 버퍼의 새 글을 실제 저장소에 반영하고 해당 피드를 다시 그린다. toTop=true면 맨 위로 스크롤.
function _applyIncoming(which, toTop){
  if(_incoming.length){
    const cur=S.posts(); const ids=new Set(cur.map(p=>p.id));
    const add=_incoming.filter(p=>!ids.has(p.id));
    if(add.length) S.setPosts([...add, ...cur]);
    _incoming=[];
  }
  if(which==='home'){ renderFeed(); if(typeof homeMapReady!=='undefined' && homeMapReady) refreshHomeMapPins(); }
  else if(which==='news'){ if(typeof renderNewsFeed==='function') renderNewsFeed(); }
  if(toTop){
    const sc=_feedScroller(which);
    if(sc){ try{ sc.scrollTo({top:0,behavior:'smooth'}); }catch(e){ sc.scrollTop=0; } }
    _setBars(false, null);
  }
  _hideNewPostsBtn();
}
// 버튼 클릭 → 맨 위로 스크롤하며 새 게시물 불러오기
function showNewPosts(){
  const which=_activeFeed() || 'home';
  _applyIncoming(which, true);
}

// ── 데모: 다른 사용자의 새 게시물이 올라오는 상황 시뮬레이션(세션 한정, 저장은 버튼 눌러야) ──
const _SIM_TXTS=[
  '방금 여기 도착했는데 분위기 너무 좋아요 ✨','지금 이 근처 노을 미쳤어요 🌇 다들 나와보세요',
  '오늘 여기 사람 별로 없어서 완전 여유롭네요 ☕','방금 발견한 골목 맛집 🍜 웨이팅 없어서 개꿀',
  '지금 여기 버스킹 하고 있어요 🎸 소리 좋다','산책 나왔는데 날씨가 완벽하네요 🍃'
];
let _simIdx=0, _newPostSimTimer=null;
function _queueDemoPost(){
  if(!LOC) return;
  const pool=(typeof _uprofFollowed!=='undefined' && _uprofFollowed.size)
    ? _DEMO_USERS.filter(u=>_uprofFollowed.has(u.id)) : _DEMO_USERS;
  if(!pool.length) return;
  const u=pool[_simIdx % pool.length]; _simIdx++;
  const jit=()=> ((( _simIdx*9301+49297)%233280)/233280 - 0.5)*0.0004;   // LOC 주변 ±22m(최소 반경 100m 필터도 통과)
  queueIncomingPost({
    id:'sim_'+Date.now()+'_'+_simIdx, uid:u.id, uname:u.name, col:u.col,
    txt:_SIM_TXTS[_simIdx % _SIM_TXTS.length], imgs:[], kind:'moment', here:1,
    lat:LOC.lat+jit(), lng:LOC.lng+jit(), ts:Date.now(),
    place:null, area:false, likes:0, likedBy:[], cmts:[]
  });
}
function _startNewPostSim(){
  if(_newPostSimTimer) return;
  _newPostSimTimer=setInterval(()=>{
    const which=_activeFeed(); if(!which) return;           // 홈/소식 볼 때만
    const sc=_feedScroller(which); if(!sc || sc.scrollTop<_BAR_HIDE_START) return;  // 스크롤 내려 보는 중일 때만
    if(_incoming.length>=5) return;                          // 과다 방지
    _queueDemoPost();
  }, 20000);
}

// 검색 결과 목록이 실제로 표시 중인지
function _hmrOpen(){ const b=document.getElementById('homeMapResults'); return !!b && b.style.display==='block'; }
// 검색 결과 목록 닫기(지도 탭 등 바깥 터치 시)
function _hideHomeResults(){ const b=document.getElementById('homeMapResults'); if(b && b.style.display==='block') b.style.display='none'; }
// idle(줌·이동 종료)에서 호출 — 확대/축소 애니메이션 클래스를 걷어내고, 짧게 디바운스해
// 연속 idle을 한 번의 재계산으로 합친다(서명이 같으면 재계산 자체도 조기 종료됨).
let _homePinsIdleT=null;
function _homePinsOnIdle(){
  const el=document.getElementById('homeMap'); if(el) el.classList.remove('map-zooming');
  if(_homePinsIdleT) clearTimeout(_homePinsIdleT);
  _homePinsIdleT=setTimeout(()=>{ _homePinsIdleT=null; refreshHomeMapPins(); },110);
}
// ═══════════════════════════════════════════════
// 지도 공용 렌더 (홈·소식 동일 규칙) — "지도가 지금 보고 있는 영역 안의 것을 그린다"
//   그리는 것: 영역 안 게시물 핀(핫 우선, 최대 cap개) · 영역 안 가볼만한곳 · 내 위치.
//   홈/소식 차이는 '지도가 어디를 보는지' + 탭 전용 부가요소(홈 반경원·검색핀·인기스트립)뿐.
//   → 소식 지도를 내 동네로 옮기면 홈과 '완전히 같은 마커'가 뜬다. 지도 수정은 여기 한 곳만 고치면 양쪽 반영.
// ═══════════════════════════════════════════════
// 지금 지도 뷰포트 안의 게시물 핀(핫 우선, 최대 cap개)
function _viewportPins(mapObj, cap){
  const now=Date.now();
  const vb=(mapObj.getBounds && mapObj.getBounds())||null;
  const inView=(lat,lng)=> (vb && vb.contain) ? vb.contain(kll(lat,lng)) : true;
  const posts=S.visiblePosts().filter(p=> !p.area && !(p.kind==='moment'&&(now-p.ts)>DAY) && _validLatLng(p.lat,p.lng) && inView(p.lat,p.lng));
  // 핫(핫플 묶음 포함) 우선 → 그다음 좋아요·최신
  posts.sort((a,b)=> ((_isHotPost(b)?1:0)-(_isHotPost(a)?1:0)) || ((b.likes||0)-(a.likes||0)) || (b.ts-a.ts));
  return posts.slice(0, cap||7);
}
// 공용 렌더. state={sig}(지도별 보관). opts:
//   activeId, postTap(id)->onclick문자열, cap, force, sigExtra(탭 전용 서명),
//   onData(posts,events), clearExtra(), drawExtra(), after()
function _renderMapView(mapObj, markersArr, state, opts){
  if(!mapObj) return null;
  opts=opts||{};
  const posts=_viewportPins(mapObj, opts.cap||7);
  const events=_eventsForMap(mapObj, 15);
  if(opts.onData) opts.onData(posts, events);
  const rnd=(v)=>v==null?'-':(v.lat.toFixed(5)+','+v.lng.toFixed(5));
  const sig=[ rnd(LOC), opts.activeId||'-', opts.sigExtra||'',
    posts.map(p=>p.id).join(','), events.map(e=>e.id).join(',') ].join('|');
  if(!opts.force && state.sig===sig && markersArr.length){ if(opts.after) opts.after(); return {posts, events}; }
  state.sig=sig;
  markersArr.forEach(m=>{ try{ m.setMap(null); }catch(e){} }); markersArr.length=0;
  if(opts.clearExtra) opts.clearExtra();
  _drawMyLoc(mapObj, markersArr);                     // 내 위치(공통)
  if(opts.drawExtra) opts.drawExtra();                // 탭 전용(홈 반경원·검색핀)
  posts.forEach(p=>{                                  // 게시물 핀(모먼트=조회수 / 핀=핫이면🔥)
    const active=!!opts.activeId && p.id===opts.activeId;
    markersArr.push(_placePostPin(mapObj, p, active, opts.postTap?opts.postTap(p.id):'', active?7:4));
  });
  _drawSpotMarkers(mapObj, markersArr, events, 2);    // 가볼만한곳(핫이면🔥)
  if(opts.after) opts.after();
  return {posts, events};
}

// ═══ 홈 지도 (SVG 스펙) ═══
//  "핀, 밑에 피드가 있으면 그 피드가 어디에 위치하고 있는지를 보여줌. 핀이면 핀 이미지를, 모먼트면 모먼트 이미지를.
//   피드가 1개이기 때문에 핀이나 모먼트는 지도 중심으로 1개만 뜸. 보통 핀만 뜨지만, 내가 체크인한 곳이나 저장한 곳은 보여질 수 있게."
//  → 지도에 그리는 것:
//     • 지금 보고 있는 카드 1개의 위치(게시물=핀/모먼트 아이콘 1개 · 핫플=범위 원+안의 핀 전부 · 인기명소=핀 1개+⭐)
//     • 내 위치(파란 점) · 내 체크인(작은 ✓핀) · 저장한 곳(작은 🔖) — 화면 안의 것만
//  _homeActive = {type:'post',p} | {type:'hot',g} | {type:'popular',g} | null  (피드 스크롤이 갱신)
let _homeActive=null;
let _homeMapState={sig:null};
function refreshHomeMapPins(force){
  if(!homeMapObj) return;
  // 더보기로 들어간 화면에 글이 하나도 없어도 그 묶음(축제·명소·뜨는 곳)의 핀은 그린다(12-31 점검 ⑮ — 글 없는 축제 화면 지도에 축제 핀이 없었다)
  const a=_homeActive || ((_homeSub&&_homeSub.g&&_validLatLng(_homeSub.g.lat,_homeSub.g.lng))?{type:_homeSub.type, g:_homeSub.g}:null);
  const vb=(homeMapObj.getBounds&&homeMapObj.getBounds())||null;
  const inView=(lat,lng)=> (vb&&vb.contain)?vb.contain(kll(lat,lng)):true;
  const myCk=_mapShow.checkins===false?[]:S.g('checkins',[]).filter(c=>(!c.uid||c.uid===ME.id)&&_validLatLng(c.lat,c.lng)&&inView(c.lat,c.lng)).slice(-15);
  const ckAll=_mapShow.checkins===false?[]:S.g('checkins',[]).filter(c=>(!c.uid||c.uid===ME.id)&&_validLatLng(c.lat,c.lng));
  const svd=_mapShow.saved===false?[]:savedPlaces().filter(s=>_validLatLng(s.lat,s.lng)&&inView(s.lat,s.lng)).slice(0,15);
  const bms=[];   // 북마크한 글은 홈 지도에 표시하지 않음(12-16)
  const akey=a?(a.type+':'+(a.p?a.p.id:(a.g&&a.g.key))):'-';
  const sig=[ akey, _homeScope+(_homeSub?'s':'')+RADIUS+(_mapOptEditing('home')?'e':''), LOC?(LOC.lat.toFixed(5)+','+LOC.lng.toFixed(5)):'-', myCk.map(c=>c.id).join(','), svd.map(s=>s.id).join(','), bms.map(p=>p.id).join(','), (a&&a.type==='hot')?homeMapObj.getLevel():'' ].join('|');
  if(!force && _homeMapState.sig===sig && homeMapMarkers.length) return;
  _homeMapState.sig=sig;
  homeMapMarkers.forEach(m=>{ try{ m.setMap(null); }catch(e){} }); homeMapMarkers.length=0;
  // 체크인 말풍선은 그 체크인 핀이 아직 지도에 보이는 동안엔 남긴다(12-27 밤 점검 — 지도가 조금만 움직여도 핀을 다시 그리며 방금 띄운 말풍선이 사라졌다)
  if(!(_checkinPopOv && _checkinPopMap===homeMapObj && myCk.some(c=>c.id===_checkinPopId))) _clearCheckinPop();
  if(homeMapCircle){ homeMapCircle.setMap(null); homeMapCircle=null; }
  _drawMyLoc(homeMapObj, homeMapMarkers);
  // 내 주변 보기: 반경(100m/1km/10km)을 핫플레이스 범위처럼 원으로(12-21 사용자 결정). 핫플 묶음을 보고 있으면 그 범위 원이 대신 그려진다.
  if(!_homeSub && RADIUS<99999 && _mapOptEditing('home')){   // 12-22: 범위를 고르는 동안에만(12-27: ◎를 누르기 전에도, 핫플 묶음을 보던 중에도 내 범위 원)
    const c=FEED_LOC||LOC;
    if(c){ homeMapCircle=new kakao.maps.Circle({ center:kll(c.lat,c.lng), radius:RADIUS,
      strokeWeight:1.5, strokeColor:RANGE_COL, strokeOpacity:.75, strokeStyle:'solid', fillColor:RANGE_COL, fillOpacity:.10 }); homeMapCircle.setMap(homeMapObj); }
  }
  // 작은 것들 — 내 체크인 / 저장한 곳 (활성 핀과 겹치면 활성 핀이 위)
  const aLat=a?(a.p?a.p.lat:a.g.lat):null, aLng=a?(a.p?a.p.lng:a.g.lng):null;
  // 같은 장소에 표시가 여럿이면 하나만(12-31 18:24 사용자 — '가까워서 겹치는 건 상관없다, 같은 장소일 때만'): 주인공(지금 보는 글·묶음 핀) → 내 체크인 → 저장
  const mains=[]; if(a){ if(a.type==='hot') (a.g.posts||[]).slice(0,40).forEach(p=>mains.push({lat:p.lat,lng:p.lng,name:p.place||'',placeId:p.placeId||null})); else { if(a.g) mains.push({lat:a.g.lat,lng:a.g.lng,name:a.g.name||'',placeId:a.g.placeId||null}); if(a.p) mains.push({lat:a.p.lat,lng:a.p.lng,name:a.p.place||'',placeId:a.p.placeId||null}); } }
  const nearActive=(lat,lng,nm,pid)=> mains.some(m=>_validLatLng(m.lat,m.lng) && (dist(lat,lng,m.lat,m.lng)<25 || _samePlaceSave(m,{lat,lng,name:nm||'',placeId:pid||null})));
  // 지도에 그릴 글 핀(보는 글·핫플 범위 안 글) 가운데 체크 배지가 붙는 글 옆에는 내 체크인 핀을 따로 안 그린다
  const shown=a?(a.type==='hot'?(a.g.posts||[]).slice(0,40):(a.p?[a.p]:[])):[];
  myCk.forEach(c=>{ if(nearActive(c.lat,c.lng,c.place,c.placeId) || _nearCkPost(c.lat,c.lng,shown)) return; homeMapMarkers.push(_placePin(homeMapObj,c.lat,c.lng,'checkin',{onclick:`checkinTap('${c.id}')`,title:`${esc(c.place||'여기')} 체크인`},2)); });
  svd.forEach(s=>{ if(nearActive(s.lat,s.lng,s.name,s.placeId) || _markUnderCk(s,ckAll)) return;   // 명소 → 체크인 → 저장: 체크인(명소)한 곳엔 저장 표시를 겹치지 않는다(12-31 — 홈 지도만 따로 그려서 빠져 있었다)
    homeMapMarkers.push(_placePin(homeMapObj,s.lat,s.lng,'saved',{col:_svListCol(s.list),onclick:`openSavedPlaceDetail('${s.id}')`,title:esc(s.name||'')},2)); });
  bms.forEach(p=>{ if(nearActive(p.lat,p.lng) || (a&&a.p&&a.p.id===p.id)) return; homeMapMarkers.push(kov(p.lat,p.lng,`<div class="bm-marker" onclick="openDetail('${p.id}')" title="북마크한 글">${IC_BM}</div>`,homeMapObj,0.5,0.5,2)); });
  if(!a) return;
  if(a.type==='post'){
    const p=a.p; if(!_validLatLng(p.lat,p.lng)) return;
    homeMapMarkers.push(_placePostPin(homeMapObj,p,true,`homePostPinTap('${p.id}')`,7,{focus:true}));   // 보는 글 = 같은 색 진한 테두리(12-25 사용자 — 내 체크인·저장 표시와 헷갈리지 않게)
  } else if(a.type==='hot'){
    // 핫플레이스 = 범위(흐린 원) + 그 안의 게시물 핀 전부(캡 40). 지금 보는 카드가 있으면 그것만 또렷.
    const g=a.g, r=g.radius||HOT_RANGE_M;
    if(!homeMapCircle){ homeMapCircle=new kakao.maps.Circle({ center:kll(g.lat,g.lng), radius:r,   // 범위를 고르는 중이면 내 범위 원이 이미 그려져 있다 — 원은 하나만
      strokeWeight:1.5, strokeColor:RANGE_COL, strokeOpacity:.75, strokeStyle:'solid', fillColor:RANGE_COL, fillOpacity:.10 }); homeMapCircle.setMap(homeMapObj); }
    const focusId=a.p?a.p.id:null;
    (g.posts||[]).slice(0,40).forEach(p=>{
      if(!_validLatLng(p.lat,p.lng)) return;
      const isF = p.id===focusId;
      homeMapMarkers.push(_placePostPin(homeMapObj,p,isF,`homePostPinTap('${p.id}')`,isF?7:5,{dim:!!focusId&&!isF, focus:isF}));
    });
  } else if(a.type==='fest'){
    // 🎪 축제 피드(축제 [더보기]로 들어간 화면) = 축제 자리에 축제 핀(보라 + 흰 깃발) 1개.
    //  지금 보는 글이 축제 자리에서 떨어져 있으면 그 글 핀도 또렷하게(12-21 고장 수정: 이 종류를 그리는 줄이 없어 지도에 핀이 하나도 안 보였다)
    const g=a.g;
    homeMapMarkers.push(_placePin(homeMapObj,g.lat,g.lng,'festival',{onclick:`openFest('${escJs(String(g.key||'').replace(/^fest:/,''))}')`,title:esc(g.name||''),active:true},7));
    if(a.p && _validLatLng(a.p.lat,a.p.lng) && dist(a.p.lat,a.p.lng,g.lat,g.lng)>25) homeMapMarkers.push(_placePostPin(homeMapObj,a.p,true,`homePostPinTap('${a.p.id}')`,6,{focus:true}));
  } else if(a.type==='popular'){
    // 인기 명소 = 한 위치에 쌓인 곳 → 핀 1개 + ⭐
    const g=a.g;
    homeMapMarkers.push(_placePin(homeMapObj,g.lat,g.lng,String(g.key||'').startsWith('fest:')?'festival':'pin',{onclick:`openPlaceDetail('${escJs(g.key)}')`,title:esc(g.name||''),star:!String(g.key||'').startsWith('fest:'),active:true},7));   // ⭐는 인기 명소에만(축제 핀엔 X)
    // 인기 명소 [게시물 더보기] 안에서 지도가 보는 글로 갈 때는 그 글 핀도(12-25 고장 수정 — 지도만 움직이고 핀·모먼트가 안 보였다)
    if(a.p && _validLatLng(a.p.lat,a.p.lng) && dist(a.p.lat,a.p.lng,g.lat,g.lng)>25) homeMapMarkers.push(_placePostPin(homeMapObj,a.p,true,`homePostPinTap('${a.p.id}')`,6,{focus:true}));
  }
}
// 범위형 핫플레이스 반경(스펙: 반경 1km)
const HOT_RANGE_M=1000;
// 핀 탭 직후엔 지도 click(중심이동)을 무시하기 위한 가드
let _homePinJustTapped=false;
function _markHomePinTap(){ _homePinJustTapped=true; setTimeout(()=>{ _homePinJustTapped=false; },350); }
// 홈 지도 게시물 핀 탭 → 상세 바텀시트 + 그 위치 반경 100m 게시물을 피드에 표시
function homePostPinTap(id){
  _markHomePinTap();
  openDetail(id);   // 핀 탭 = 그 게시물 상세(피드는 그대로 — 지도는 '어디'만 담당)
}
// 홈 지도 축제 핀 탭 → 지도에서 들어온 상세(하단 지도 제거)
function homeEvtPinTap(id){ _markHomePinTap(); openEvtDetail(id, true); }

// ══ 지도 마커 SVG 시스템 ══
// 콘텐츠 타입별로 형태가 다르다(색은 모두 브랜드 그라데이션). 아이콘은 흰색 단색 SVG를 본체 위에 바로 얹는다(흰 원 배경 없음).
//  - 사용자 콘텐츠(pin·moment·checkin·search)와 관광 API '가볼만한 곳'(festival→flag) 모두 브랜드 그라데이션(#sunsetGrad)
//  - 구분은 형태로: 물방울(핀·체크인·검색) / 말풍선(모먼트) / 깃발(가볼만한 곳)
//  kind: 'pin'|'moment'|'checkin'|'search'|'festival'
//  opts: { onclick, ring:'mine'|'active'|'preview', active(탭강조), title, hint, indoor(flag용), embed(data-uri용) }
// 형태별 크기(px)와 지시점(tip, 로컬좌표). 링이 있으면 viewBox가 각 방향 +2 확장돼 tip이 이동한다.
// w,h,tip = SVG viewBox 좌표. disp = 지도에 표시할 실제 가로 px(없으면 viewBox=px, 1:1).
const _PIN_SPEC={
  // 핀·모먼트는 전체가 진한 단색이라 가볼만한곳(밝은 얼굴/건물)보다 무겁게 보임 → 표시 px를 더 작게 잡아
  // 실제 지도에서 네 마커가 시각적으로 같은 크기로 보이도록 맞춘다.
  // 12-19 사용자 결정(B안): 로고와 같은 물방울(26×34)로 통일하고, 크기도 모두 같게·조금 작게(가로 22px).
  pin:    {w:26,h:34,tip:[13,33],disp:22},
  moment: {w:26,h:34,tip:[13,33],disp:22},
  checkin:{w:26,h:34,tip:[13,33],disp:22},
  saved:  {w:24,h:24,tip:[12,12],disp:22},   // 12-21 사용자 결정: 핀마크는 물방울이 아니라 동그라미(가운데가 좌표) + 흰 맨발 하나
  search: {w:26,h:34,tip:[13,33]},
  flag:   {w:32,h:38,tip:[7.5,36]},     // 깃대 밑동(왼쪽 하단) — 하단 중앙 아님
  spot:   {w:26,h:34,tip:[13,33],disp:22},  // 명소 = 해돋이 핀(12-29 사용자 결정 — 예전 ⭐ 딱지 대신)
  evt:    {w:26,h:34,tip:[13,33],disp:22}   // 축제 = 폭죽 핀(12-30 사용자 결정 — 밝은 오로라 — 예전 보라 + 흰 깃발)
};
const _RING_COLOR={mine:'#FF3B30',active:'#F97316',preview:'#3B82F6',focus:'#5E1890'};
// focus = 지금 보는 글. 12-25 사용자: 파란 테두리는 너무 쨍하고 이질감 → 그 핀과 같은 색을 진하게(모먼트 = 진한 주황, 핀 = 진한 보라). 내 글이어도 보는 동안엔 이 테두리.
const _RING_FOCUS={moment:'#B86E00', pin:'#5E1890', spot:'#A8261E', festival:'#2C2A96'};
// 링 pad·stroke는 '화면 px' 기준(모든 마커 공통 두께). shape별 표시 스케일로 viewBox 단위로 환산한다.
const _RING_PAD_PX=3, _RING_STROKE_PX=5.5;
// viewBox 1단위당 화면 px(= disp/w). disp 없으면 1:1.
function _dispScale(s){ return s.disp ? s.disp/s.w : 1; }
// 링 있을 때 viewBox를 각 방향 확장할 pad(viewBox 단위)
function _ringPadVB(s){ return _RING_PAD_PX/_dispScale(s); }
// 링 유무에 따른 카카오 CustomOverlay 앵커(지시점 비율). 링이면 viewBox가 +pad/+pad 확장돼 tip이 이동.
function _pinAnchor(shape, ringed){
  const s=_PIN_SPEC[shape]||_PIN_SPEC.pin, p=ringed?_ringPadVB(s):0;
  return [ (s.tip[0]+p)/(s.w+2*p), (s.tip[1]+p)/(s.h+2*p) ];
}
// 본체 path + 흰색 아이콘. ringPath는 '내 글/활성' 링을 그릴 때 본체와 동일하게 겹쳐 그릴 path.
// ※ SVG 스펙: "보라색이 두드러지지 않게 — 외곽선 보라, 안은 흰색". 핀=보라 점 세 개 / 모먼트=노란 번개 / 체크인=보라 체크.
const PIN_OUT='#7A22A8', PIN_IN='#FFFFFF', PIN_BOLT='#F5B400';
// ── 12-19 사용자 결정(B안): 지도 표시는 로고와 같은 '꽉 찬 그라데이션 물방울 + 흰 기호' ──
//  핀=보라+흰 점 셋 / 모먼트=노랑+흰 번개 / 체크인=보라+흰 체크 / 핀마크=보라+흰 북마크 / 축제=청록·남보라·분홍 바탕+흰·노랑 폭죽(psF). 크기는 모두 같다.
//  그라데이션은 SVG마다 같은 내용으로 넣는다(id가 겹쳐도 내용이 같아 문제없음, 지도 묶음 그림(embed)에서도 그대로 보임).
const _CIRC_D="M12 1a11 11 0 1 0 0 22a11 11 0 1 0 0-22Z";
const _LOGO_D="M13 33C13 33 24 20.4 24 13.5A11 11 0 1 0 2 13.5C2 20.4 13 33 13 33Z";
const _PS_DEFS='<defs><linearGradient id="psP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C359E5"/><stop offset="1" stop-color="#8E2FC9"/></linearGradient><linearGradient id="psY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD84D"/><stop offset="1" stop-color="#F5A300"/></linearGradient></defs>';
const _PS_SYM={
  spot:'<path d="M6.2 18.2H19.8" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
  pin:'<circle cx="8.5" cy="13.5" r="1.8" fill="#fff"/><circle cx="13" cy="13.5" r="1.8" fill="#fff"/><circle cx="17.5" cy="13.5" r="1.8" fill="#fff"/>',
  moment:'<path d="M14.4 6.2 L8.6 15 H12.6 L11.2 21.4 L17.6 12.2 H13.6 Z" fill="#fff" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/>',
  checkin:'<path d="M8.2 13.6L11.6 17L18 10" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  saved:'<g transform="translate(12 12.6) rotate(10) scale(1.9)" fill="#fff"><path d="M0-1.4c1 0 1.4.9 1.3 2-.1 1.2-.5 2-1.3 2S-1.2 1.8-1.3.6C-1.4-.5-1-1.4 0-1.4Z"/><circle cx="-.95" cy="-2.3" r=".42"/><circle cx="-.1" cy="-2.65" r=".45"/><circle cx=".75" cy="-2.4" r=".38"/></g>',
  evt:'<path d="M12.6 21L13 30.6L13.4 21Z" fill="#FFE04A" stroke="#FFE04A" stroke-width="1.6" stroke-linejoin="round"/><path d="M12.78 9.64L11.30 4.90A1.7 1.7 0 0 1 14.70 4.90L13.22 9.64ZM15.28 10.83L18.65 7.18A1.7 1.7 0 0 1 20.35 10.12L15.50 11.21ZM15.50 13.59L20.35 14.68A1.7 1.7 0 0 1 18.65 17.62L15.28 13.97ZM10.72 13.97L7.35 17.62A1.7 1.7 0 0 1 5.65 14.68L10.50 13.59ZM10.50 11.21L5.65 10.12A1.7 1.7 0 0 1 7.35 7.18L10.72 10.83Z" fill="#fff"/><g fill="#FFE04A"><circle cx="16.45" cy="6.42" r="1.25"/><circle cx="19.90" cy="12.40" r="1.25"/><circle cx="16.45" cy="18.38" r="1.25"/><circle cx="9.55" cy="18.38" r="1.25"/><circle cx="6.10" cy="12.40" r="1.25"/><circle cx="9.55" cy="6.42" r="1.25"/></g><circle cx="13" cy="12.4" r="1.8" fill="#fff"/>'
};
function _pinShape(kind, opts){
  // 명소(직접 고른 곳·사람들이 추천한 곳·내 명소) = 황금 하늘 + 흰 해 + 빨간 땅. 색과 자르는 모양은 index.html 맨 위(psS·psG·psK)
  if(kind==='spot') return {ringPath:_LOGO_D, body:'<g clip-path="url(#psK)"><rect width="26" height="34" fill="url(#psS)"/><circle cx="13" cy="17.2" r="5.6" fill="#fff"/><path d="M13 5.4V7.6M7.2 7.7L8.7 9.3M18.8 7.7L17.3 9.3" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><rect y="17.4" width="26" height="17" fill="url(#psG)"/></g>', icon:_PS_SYM.spot};
  if(_PS_SYM[kind]){
    // 색(psP 보라·psY 노랑)은 index.html 맨 위 한 곳에만 둔다(12-20 고장 수정): 핀마다 같은 이름으로 넣으면 문서의 '첫 번째'를 쓰는데,
    //  그게 숨겨진 화면 안에 있으면 색이 안 칠해져 흰 기호만 남았다(축제 [글쓰기] 지도에서 핀이 안 보이던 원인). 그림 파일(embed)로 만들 때만 안에 넣는다.
    // 핀마크(저장한 곳)만 물방울이 아니라 동그라미(12-21 사용자 결정 — 카카오 즐겨찾기처럼, 글 핀과 구분)
    const body=kind==='saved'?_CIRC_D:_LOGO_D;
    const fill=kind==='moment'?'psY':kind==='evt'?'psF':(kind==='saved'&&opts.col?_svFillId(opts.col):'psP');   // 저장한 곳은 목록 색(psC1~6, index.html 맨 위)
    return {ringPath:body, body:`${opts.embed?_PS_DEFS:''}<path d="${body}" fill="url(#${fill})"/>`, icon:_PS_SYM[kind]};
  }
  const grad=opts.grad||'url(#sunsetGrad)';
  const bs='stroke="#fff" stroke-width="1.5"';
  if(kind==='pin'){
    // 물방울: 흰 바탕 + 보라 외곽선 + 보라 점 세 개
    const d="M45 4 C22 4 5 21 5 42 C5 64 30 86 45 100 C60 86 85 64 85 42 C85 21 68 4 45 4 Z";
    return {ringPath:d, body:`<path d="${d}" fill="${PIN_IN}" stroke="${PIN_OUT}" stroke-width="6"/>`,
      icon:`<circle cx="31" cy="42" r="5.5" fill="${PIN_OUT}"/><circle cx="45" cy="42" r="5.5" fill="${PIN_OUT}"/><circle cx="59" cy="42" r="5.5" fill="${PIN_OUT}"/>`};
  }
  if(kind==='search'){
    // 검색 마커는 기존 소형 물방울 + 돋보기 유지(가볼만한 곳/게시물 마커와 별개)
    const d="M13 33C13 33 24 20.4 24 13.5A11 11 0 1 0 2 13.5C2 20.4 13 33 13 33Z";
    return {ringPath:d, body:`<path d="${d}" fill="${grad}" ${bs}/>`,
      icon:`<circle cx="11.8" cy="11.3" r="3.3" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M14.1 13.6L17 16.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`};
  }
  if(kind==='checkin'){
    // 체크인: 흰 물방울 + 보라 외곽선 + 보라 체크
    const d="M11 28C11 28 20.4 17.4 20.4 11.6A9.4 9.4 0 1 0 1.6 11.6C1.6 17.4 11 28 11 28Z";
    return {ringPath:d, body:`<path d="${d}" fill="${PIN_IN}" stroke="${PIN_OUT}" stroke-width="1.8"/>`,
      icon:`<path d="M6.8 11.4L9.8 14.4L15.2 8.2" fill="none" stroke="${PIN_OUT}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`};
  }
  if(kind==='saved'){
    // 핀마크: 흰 물방울 + 보라 외곽선 + 보라 북마크(체크인 핀과 같은 크기)
    const d="M11 28C11 28 20.4 17.4 20.4 11.6A9.4 9.4 0 1 0 1.6 11.6C1.6 17.4 11 28 11 28Z";
    return {ringPath:d, body:`<path d="${d}" fill="${PIN_IN}" stroke="${PIN_OUT}" stroke-width="1.8"/>`,
      icon:`<path d="M7.6 6.9h6.8v9.2L11 13.6l-3.4 2.5Z" fill="${PIN_OUT}" stroke="${PIN_OUT}" stroke-width="1.2" stroke-linejoin="round"/>`};
  }
  if(kind==='moment'){
    // 모먼트: 핀과 같은 물방울(흰 바탕·보라 외곽선)이되 점 세 개 대신 노란 번개. 꼬리 끝(45,100)이 좌표.
    const d="M45 4 C22 4 5 21 5 42 C5 64 30 86 45 100 C60 86 85 64 85 42 C85 21 68 4 45 4 Z";
    return {ringPath:d, body:`<path d="${d}" fill="${PIN_IN}" stroke="${PIN_OUT}" stroke-width="6"/>`,
      icon:`<path d="M50 18 L32 46 H45 L40 68 L60 38 H47 Z" fill="${PIN_BOLT}" stroke="${PIN_BOLT}" stroke-width="2" stroke-linejoin="round"/>`};
  }
  // 기본값(도달 불가) — 가볼만한 곳(festival)은 _pinSVG가 _evtMarkerSVG로 먼저 분기하므로 여기 오지 않는다.
  //   옛 '아웃라인 물방울' 가볼만한곳 아이콘은 제거. 혹시 알 수 없는 kind가 오면 안전하게 핀 형태 반환.
  const d="M45 4 C22 4 5 21 5 42 C5 64 30 86 45 100 C60 86 85 64 85 42 C85 21 68 4 45 4 Z";
  return {ringPath:d, body:`<path d="${d}" fill="${grad}" stroke="#fff" stroke-width="3.4"/>`,
    icon:`<circle cx="31" cy="42" r="5.5" fill="#fff"/><circle cx="45" cy="42" r="5.5" fill="#fff"/><circle cx="59" cy="42" r="5.5" fill="#fff"/>`};
}
// 가볼만한 곳 전용 커스텀 마커 — 실외=하늘색 선글라스 얼굴, 실내=초록 건물(사용자 제공 SVG).
// 그라데이션은 전역 정의(pinOut/pinIn) 사용. 뾰족한 끝(45,108)이 좌표를 가리키도록 _PIN_SPEC.evt 앵커와 짝.
function _evtMarkerSVG(indoor){
  const pin=`<path d="M45 5 C21 5 4 22 4 44 C4 67 30 90 45 108 C60 90 86 67 86 44 C86 22 69 5 45 5 Z" fill="url(#${indoor?'pinIn':'pinOut'})"/>`;
  const body = indoor
    ? `<rect x="25" y="20" width="40" height="6" rx="2" fill="#ffb3a0"/><rect x="27" y="26" width="36" height="42" rx="3" fill="#f2f5f8"/><rect x="32" y="31" width="7" height="7" rx="1.3" fill="#7ec8e8"/><rect x="42" y="31" width="7" height="7" rx="1.3" fill="#7ec8e8"/><rect x="52" y="31" width="7" height="7" rx="1.3" fill="#7ec8e8"/><rect x="32" y="41" width="7" height="7" rx="1.3" fill="#7ec8e8"/><rect x="42" y="41" width="7" height="7" rx="1.3" fill="#7ec8e8"/><rect x="52" y="41" width="7" height="7" rx="1.3" fill="#7ec8e8"/><rect x="40" y="54" width="10" height="14" rx="1.5" fill="#ffb3a0"/><circle cx="47.5" cy="61" r="1.3" fill="#c26a4a"/>`
    : `<circle cx="45" cy="43" r="32" fill="#fdf0d9"/><circle cx="26" cy="54" r="6" fill="#ffb3a0" opacity=".7"/><circle cx="64" cy="54" r="6" fill="#ffb3a0" opacity=".7"/><rect x="20" y="33" width="21" height="15" rx="5" fill="#1a2b5c"/><rect x="49" y="33" width="21" height="15" rx="5" fill="#1a2b5c"/><rect x="41" y="37" width="8" height="4" fill="#1a2b5c"/><rect x="24" y="35.5" width="6" height="4" rx="2" fill="#fff" opacity=".6"/><rect x="53" y="35.5" width="6" height="4" rx="2" fill="#fff" opacity=".6"/><path d="M35 58 Q45 65 55 58" stroke="#c26a4a" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="33" height="41.1" viewBox="0 0 90 112">${pin}${body}</svg>`;
}
// SVG 마커 마크업 생성. ring이면 본체 path를 링 색으로 굵게(4px) 밑에 깔고, viewBox를 +2/+2 확장.
// 흰 테두리(1.5px)는 그대로 위에 그려 → 링이 흰 테두리 바깥으로 ~1.25px만 삐져나온다.
function _pinSVG(kind, opts){
  opts=opts||{};
  const shape=(kind==='festival')?'evt':kind;   // 축제 = 폭죽 핀(12-30, 예전 보라 물방울 + 흰 깃발)
  const s=_PIN_SPEC[shape]||_PIN_SPEC.pin;
  const scale=_dispScale(s);
  // 핀·모먼트는 사용자 지정 보라 그라데이션(mkPost), 그 외는 브랜드 그라데이션. embed(data-URI)는 #pg 인라인.
  const grad = opts.embed ? 'url(#pg)'
    : ((kind==='pin'||kind==='moment') ? 'url(#mkPost)' : 'url(#sunsetGrad)');
  const parts=_pinShape(shape, {grad, indoor:opts.indoor, embed:!!opts.embed, col:opts.col});
  const ringCol = opts.ring ? (opts.ring==='focus' ? (_RING_FOCUS[kind]||_RING_COLOR.focus) : _RING_COLOR[opts.ring]) : null;
  const padVB = (ringCol && parts.ringPath) ? _RING_PAD_PX/scale : 0;   // 링 pad(viewBox 단위)
  const strokeVB = _RING_STROKE_PX/scale;                               // 링 stroke(viewBox 단위)
  const Wv=s.w+2*padVB, Hv=s.h+2*padVB;
  const ringLayer = padVB ? `<path d="${parts.ringPath}" fill="none" stroke="${ringCol}" stroke-width="${strokeVB}" stroke-linejoin="round"/>` : '';
  const inner = `${ringLayer}${parts.body}${parts.icon}`;
  const g = padVB ? `<g transform="translate(${padVB},${padVB})">${inner}</g>` : inner;
  // embed용 #pg: 핀·모먼트만 embed(클러스터)되므로 보라 그라데이션으로 인라인.
  const defs = opts.embed ? `<defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a97bde"/><stop offset="1" stop-color="#6a2fb0"/></linearGradient></defs>` : '';
  const Wpx=Wv*scale, Hpx=Hv*scale;   // 실제 표시 px(viewBox는 원본 단위 유지 → 앵커/오프셋 정확)
  const sh = _PS_SYM[shape] ? ' style="overflow:visible;filter:drop-shadow(0 1.5px 2.5px rgba(70,10,100,.35))"' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Wpx}" height="${Hpx}" viewBox="0 0 ${Wv} ${Hv}"${sh}>${defs}${g}</svg>`;
}
// 마커 래퍼 HTML(탭·말풍선·강조). setContent로도 재사용 → viewBox 불변(ring/indoor 고정)이라 앵커 안 흔들림.
function _brandPinHtml(kind, opts){
  opts=opts||{};
  if(opts.star && kind==='pin'){ kind='spot'; opts=Object.assign({},opts,{star:false}); }   // 명소 핀은 하나(12-29) — 부르는 쪽은 예전처럼 star:true
  const cls = 'pinmk' + (opts.active?' is-active':'') + (opts.dim?' is-dim':'') + (opts.blink?' is-blink':'') + (kind==='festival'?' is-evt':'');
  const oc=opts.onclick?` onclick="${opts.onclick}"`:'';
  const ti=opts.title?` title="${opts.title}"`:'';
  const hint=opts.hint?`<div class="pinmk-hint">${opts.hint}</div>`:'';
  const blink=opts.blink?'<div class="pinmk-blink"></div>':'';   // 카드↔마커 연동 반짝임
  // 배지(공용 부품) — 모먼트=조회수(viewBadge), 핀·가볼만한곳 핫플=🔥(hotBadge), 인기 명소=⭐(starBadge). 모두 마커 우상단.
  const badge = (opts.badge!=null) ? viewBadge(opts.badge) : (opts.hot ? hotBadge() : (opts.star ? starBadge() : ''));
  // 체크인하고 쓴 글 = 글 핀 오른쪽 위에 작은 체크 배지(12-25 사용자 결정 '가' — 보라 동그라미 + 흰 체크). 그 자리엔 체크인 핀을 따로 그리지 않는다.
  const ck = (opts.ck && !badge) ? ckBadge(!!opts.ring) : '';
  return `<div class="${cls}"${oc}${ti}>${hint}${blink}${_pinSVG(kind,opts)}${badge}${ck}</div>`;
}

// ══ 공용 아이콘 부품(마커/배지 '생김새'의 단일 소스) ══
// 원칙: 바깥 컨테이너 클래스·구조·onclick 훅은 각 호출부가 그대로 유지하고, 여기서는 '안쪽 생김새'만 제공한다.
// 마커 본체 SVG는 기존 _pinSVG/_evtMarkerSVG 시스템(핀=보라 물방울·모먼트=보라 말풍선·실외=선글라스·실내=건물)을 그대로 사용.
function pinIcon(opts){ return _pinSVG('pin', opts||{}); }         // 핀(보라 물방울)
function momentIcon(opts){ return _pinSVG('moment', opts||{}); }   // 모먼트(보라 말풍선)
// 조회수 배지(모먼트) — .mk-views 유지(제스처 필터가 이 클래스로 마커를 식별하므로 클래스명 불변).
function viewBadge(count){ return `<div class="mk-views">${count}</div>`; }
// 핫 배지(핀·가볼만한곳이 핫플일 때) — 🔥. .pinmk 안에 들어가 탭은 마커로 처리됨.
function hotBadge(){ return `<div class="mk-hot">🔥</div>`; }
// 인기 명소 배지(⭐) — 누적 인기. 🔥(급증)와 섞지 않는다.
function starBadge(){ return `<div class="mk-star">⭐</div>`; }
// 체크인 배지 — 체크인하고 쓴 글(p.here)의 핀·모먼트 오른쪽 위에 살짝 걸친다. 테두리(내 글·보는 글)가 있으면 그만큼 안쪽으로.
function ckBadge(ringed){ return `<i class="mk-ck${ringed?' rg':''}"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.1 6.3l2 2 3.8-4.3"/></svg></i>`; }
// 체크인 핀을 따로 안 그려도 되는 거리: 체크 배지가 붙은 글 핀에서 이만큼 안(체크인 기록을 한곳으로 묶는 거리와 같다)
const CK_SAME_M=80;
function _nearCkPost(lat,lng,posts){ return (posts||[]).some(p=>p && p.here && _validLatLng(p.lat,p.lng) && dist(+lat,+lng,+p.lat,+p.lng)<CK_SAME_M); }
// 내 위치 점 — 전 지도 공통 단일 디자인(파란 헤일로 + 파란 점). 이전 변형(파랑 헤일로 3: 홈·소식·#map + 보라 소형 3: 프로필2·반경맵1)을 하나로 통일.
function myLocDot(){ return '<div class="my-loc-marker"><div class="my-loc-halo"></div><div class="my-loc-dot"></div></div>'; }

// ── 핫플 판정(배지용) ── 기존 _computeHotPlaces(서로 다른 사람 4명↑이 글을 남긴 장소, _newsScore 정렬) 재활용.
//   같은 렌더 배치 안에서 반복 호출되므로 게시물 시그니처로 메모이즈(마커마다 전수 재계산 방지).
let _hotMemo={sig:null, set:new Set(), list:[]};
function _hotPlaceList(){
  const posts=S.posts();
  const sig=posts.length+'|'+(posts.length?posts[posts.length-1].id:'')+'|'+(_uprofFollowed?_uprofFollowed.size:0);
  if(_hotMemo.sig===sig) return _hotMemo.list;
  const list=_computeHotPlaces();
  const set=new Set(); list.forEach(g=>g.posts.forEach(p=>set.add(p.id)));
  _hotMemo={sig, set, list};
  return list;
}
// 핀(게시물) 핫 판정 — 그 게시물이 핫플 묶음에 포함되는가.
function _isHotPost(p){ if(!p) return false; _hotPlaceList(); return _hotMemo.set.has(p.id); }
// 가볼만한곳(관광 API 장소) 핫 판정 — place_id/이름/좌표(≈60m)로 핫플 묶음과 매칭.
function _isHotPlaceEv(ev){
  if(!ev) return false;
  const nm=(ev.matchName||ev.place||ev.title||'').trim();
  return _hotPlaceList().some(g=>{
    if(ev.placeId && g.key==='pid:'+ev.placeId) return true;
    if(nm && g.name===nm) return true;
    if(_validLatLng(ev.lat,ev.lng) && _validLatLng(g.lat,g.lng) && dist(ev.lat,ev.lng,g.lat,g.lng)<60) return true;
    return false;
  });
}
// 마커를 지도에 배치(형태별 앵커 자동 계산). ring 유무로 앵커가 달라진다.
function _placePin(mapRef, lat, lng, kind, opts, z){
  opts=opts||{};
  const shape=(kind==='festival')?'evt':kind;   // 가볼만한 곳 = 전용 앵커(뾰족한 끝이 좌표)
  const [ax,ay]=_pinAnchor(shape, !!opts.ring);
  return kov(lat,lng,_brandPinHtml(kind,opts),mapRef,ax,ay,z);
}
// 게시물 → 핀/모먼트 형태. 24h 이내 모먼트만 'moment', 그 외/만료는 'pin'.
function _postPinKind(p){ return p.kind==='moment' ? 'moment' : 'pin'; }   // 24시간 지난 내 모먼트도 번개 — 프로필의 모먼트 칸에서 핀 모양으로 보이지 않게(2027-1-2)
// 소유 판정 — 내 글이면 흰 테두리 바깥에 민트 링(--brand-mine)을 한 겹 더 두른다.
function _isMinePost(p){ return !!(ME && p && p.uid===ME.id); }
// 가볼만한 곳: 문화시설(contentTypeId 14)=실내, 그 외(축제 15·관광지 12·데모)=실외.
function _evtIndoor(ev){ return !!(ev && ev.typeId==='14'); }
// 목록용 실내/실외 태그 — 아이콘 없이 단어만.
function _evtKindTag(ev){
  const indoor=_evtIndoor(ev);
  return `<span class="evt-kind ${indoor?'indoor':'outdoor'}">${indoor?'실내':'실외'}</span>`;
}
// 장소 통계 — 게시물 수(place_id/좌표 매칭·실집계) + 하트·저장 수(실집계 + 장소별 결정적 데모 변주).
function _evtStats(ev){
  const near=_placeMatchedPosts(ev.placeId||null, ev.lat, ev.lng, ev.matchName||ev.place||ev.title);
  let hearts=near.reduce((s,p)=>s+(p.likes||0),0);           // 이 장소 게시물들이 받은 좋아요 합
  let saves=near.filter(p=>isPostSaved(p.id)).length;         // 이 장소 게시물 저장 수
  if(isPlaceSaved({placeId:ev.placeId||null, lat:ev.lat, lng:ev.lng, name:ev.matchName||ev.place||ev.title})) saves++;
  // 데모 변주(장소별 고정): 카드가 자연스럽게 보이도록 다양한 기본 수치를 더한다(실집계 위에 가산).
  const h=Math.abs(_hashStr('evstat|'+(ev.contentid||ev.id||'')+'|'+(ev.title||'')+'|'+(ev.place||'')));
  hearts += 4 + (h%42);
  saves  += 1 + (Math.floor(h/11)%17);
  const posts = near.length + 1 + (Math.floor(h/29)%9);
  return {hearts, saves, posts};
}
function _evtStatsHtml(ev){
  const s=_evtStats(ev);
  return `<div class="evtf-stats">`+
    `<span class="es">${IC_HEART}${s.hearts}</span>`+
    `<span class="es">${IC_BM}${s.saves}</span>`+
    `<span class="es">${IC_PINDROP}${s.posts}</span>`+
    `</div>`;
}
// ── 조회수 ──
// 표기 규칙: 99까지 그대로, 100~999는 100단위 내림 + "+", 1000 이상은 999+.
function _fmtViews(n){
  n=Math.max(0, Math.round(n||0));
  if(n<100) return String(n);
  if(n>=1000) return '999+';
  return (Math.floor(n/100)*100)+'+';
}
// 데모용 조회수 시드 — 좋아요 기반 + 결정적 편차로 숫자/100+/999+ 가 골고루 나오게.
function _seedViews(likes, salt){
  const h=((salt*2654435761)>>>0);
  const mult=8 + (h%58);                       // 8~65배
  return Math.round((likes||0)*mult + (h%150));
}
// 게시물 마커 배치 — 내 글이면 민트 링 + 그에 맞는 앵커.
// 배지 규칙(showViews=배지 표시 지도, 현재 홈 전용): 모먼트=조회수(viewBadge), 핀=평소 없음·핫플이면 🔥(hotBadge).
function _placePostPin(mapRef, p, active, onclick, z, extra){
  // 지도 = '어디'. 마커엔 조회수·순위 배지를 달지 않는다(그건 피드 카드 몫). 핀/모먼트는 아이콘(점 셋/번개)으로만 구분.
  //   extra: {dim:true}(범위 안 다른 글, 흐리게) · {hot:true}(핫플 대표 핀 🔥) · {star:true}(인기 명소 ⭐)
  const kind=_postPinKind(p), mine=_isMinePost(p);
  const opts=Object.assign({onclick, active, ring:mine?'mine':null}, extra||{});
  if(opts.focus) opts.ring='focus';
  if(opts.ck==null) opts.ck=!!p.here;
  return _placePin(mapRef, p.lat, p.lng, kind, opts, z);
}
// ── 지도 공통 렌더 헬퍼 ── 어느 지도(홈·소식 등)에서 그리든 '생김새'가 동일하도록 단일 소스로 묶는다.
//   (각 탭이 '무엇을' 그릴지는 각자 데이터로 정하고, '어떻게 그릴지'는 아래 공통 함수가 담당)
// 내 위치 점 — 전 지도 동일(파란 헤일로 + 파란 점).
function _drawMyLoc(mapObj, markersArr){
  if(LOC) markersArr.push(kov(LOC.lat,LOC.lng, myLocDot(), mapObj, 0.5, 0.5, MY_LOC_Z));
}
// 가볼만한 곳(관광 API) 마커 — 실내=건물/실외=선글라스 핀, 핫플이면 우상단 🔥. 탭=장소 상세(openEvtDetail).
function _drawSpotMarkers(mapObj, markersArr, events, z){
  (events||[]).forEach(ev=>{
    if(!_validLatLng(ev.lat,ev.lng)) return;
    const opts={onclick:`homeEvtPinTap('${ev.id}')`, title:esc(ev.title||''), indoor:_evtIndoor(ev)};
    if(_isHotPlaceEv(ev)) opts.hot=true;   // 핫플이면 🔥(핀과 동일 기준)
    markersArr.push(_placePin(mapObj, ev.lat, ev.lng, 'festival', opts, z==null?2:z));
  });
}
// setContent 갱신용 HTML(생성 때와 동일 형태 유지 → 앵커 불변).
function _footprintMarkerHtml(p, active, onclick){
  return _brandPinHtml(_postPinKind(p), {onclick, active, ring:_isMinePost(p)?'mine':null, ck:!!p.here});
}
// 최상단 "🔥 인기 게시물" 스트립 — 현재 반경 인기 게시물(_popularPins)을 상시 표시.
// 목록(id 조합)이 그대로면 재구성하지 않아 스와이프 위치가 유지된다.
let _popStripKey='', _popStripIdx=0;
// 빈 지도 더블탭 → 그 위치 기준으로 피드/축제 재탐색 + 피드 올림
function homeExploreAt(lat,lng){
  _feedFocus=null;
  if(_homeScope!=='near'){ _homeScope='near'; _homeSub=null; _renderHomeModeLabel(); }
  FEED_LOC={lat,lng,label:`${lat.toFixed(3)}, ${lng.toFixed(3)} 주변`};
  renderFeed();
  if(mapReady) refreshMapPins();
  if(homeMapObj) homeMapObj.panTo(kll(lat,lng));
  _pulseHomeMapAt(lat,lng);
  if(homeMapExpanded) collapseHomeMap();
  toast('이 위치 주변 피드로 이동했어요');
}
// 홈 지도 좌표 강조 펄스
function _pulseHomeMapAt(lat,lng){
  if(!homeMapObj) return;
  if(_homeSearchOv){ _homeSearchOv.setMap(null); _homeSearchOv=null; }
  clearTimeout(_homeSearchT);
  _homeSearchOv=kov(lat,lng,'<div class="map-pulse-ring"></div>',homeMapObj,0.5,0.5,9);
  _homeSearchT=setTimeout(()=>{ if(_homeSearchOv){ _homeSearchOv.setMap(null); _homeSearchOv=null; } },2600);
}
// 내 위치로 이동(네이버 지도처럼 파란점을 중앙으로)
// ◎ (SVG 스펙): "누르면 지도가 내가 지금 있는 곳으로 이동, 이동 후 피드도 자연스럽게 내 주변에서 볼만한 피드 등으로 바뀜"
function centerHomeMap(){
  if(!LOC){ toast('위치 정보가 없어요. 위치를 먼저 설정해주세요'); return; }
  if(typeof _locRefine==='function') _locRefine();      // ◎ = 위치도 다시 다듬기
  _meHold=true;                                          // 지도는 내 위치에 머문다(글 쪽을 만질 때까지)
  if(_homeSub){ _tabFresh(()=>{ _homeRestTok++; goTab('home'); renderFeed(); centerHomeMap(); }); return; }   // 더보기 안이었으면 다 빠져나온 뒤 내 위치로
  if(_homeScope!=='near'){ setTimeout(()=>{ _meHold=true; setHomeScope('near'); },0); return; }
  // 이미 내 주변: 기준 해제 + 내 위치로 재이동(스케일 선호 유지)
  if(typeof _clearHomeSearchMarker==='function') _clearHomeSearchMarker();
  _feedFocus=null;
  if(FEED_LOC){ FEED_LOC=null; if(mapReady) refreshMapPins(); }
  const home=document.getElementById('s-home'); if(home) home.scrollTop=0;
  _homeActiveKey=null; _homeActive=null;
  renderFeed();
  if(homeMapObj){ if(homeMapObj.getLevel()!==_focusLevel()) homeMapObj.setLevel(_focusLevel()); homeMapObj.panTo(kll(LOC.lat,LOC.lng)); }
}

// ── 체크인 ──
// 현재 GPS 위치에 체크인 기록을 localStorage(ps_checkins)에 저장하고 지도에 🚩 마커로 표시.
let _checkinInFlight=false, _checkinPopOv=null;
// placeId: 카카오 장소를 골라 체크인하면 그 place_id(문자열), 좌표만 찍으면 null.
// 기존(placeId 없이 저장된) 체크인과의 하위 호환을 위해 항상 ||null 로 정규화해 읽는다.
function _saveCheckin(lat,lng,place,placeId,cb){
  let list=S.g('checkins',[]);
  // 같은 곳 체크인은 1개만: 내 체크인 중 같은 장소(_ckSame — 가까워도 다른 가게면 둘 다 남긴다)는 지우고 지금 시각으로 새로 남긴다
  const me=(ME&&ME.id)||null, at={lat,lng,place:place||'',placeId:placeId||null};
  list=list.filter(x=>!(x.uid===me && _ckSame(x.pick?x:{lat:x.lat,lng:x.lng},at,50)));
  const c={id:'ci_'+uid(), uid:me, lat, lng, place:place||null, placeId:placeId||null, pick:place?1:0, ts:Date.now()};   // pick = 사람이 목록에서 고른 장소(12-25) — 이것만 이름을 보여 준다
  list.push(c);
  if(S.s('checkins',list)===false) return;   // 저장 못 함(안내는 _lsSet이) — '체크인했어요'라고 하지 않는다
  if(homeMapObj){ refreshHomeMapPins(); homeMapObj.panTo(kll(lat,lng)); }
  // 핀 작성 자격(최근 30일 체크인)에 방금 위치 반영
  if(typeof _updateSubBtn==='function' && document.getElementById('s-post').classList.contains('active')) _refreshPinEligibility();
  toast((place?place+'에 ':'')+'체크인했어요');
  if(typeof cb==='function') cb(lat,lng,place,placeId||null);
}
// 체크인 정보 말풍선 닫기(지도 이동/다른 탭 시)
let _checkinPopId=null, _checkinPopMap=null;
function _clearCheckinPop(){ if(_checkinPopOv){ _checkinPopOv.setMap(null); _checkinPopOv=null; } _checkinPopId=null; _checkinPopMap=null; }
// 역지오코딩 후 저장(장소명 실패해도 좌표로 저장). 호출 시 _checkinInFlight=true 상태 가정.
function _geocodeSaveCheckin(lat,lng,cb){
  // 체크인은 장소에 묶지 않고 내 자리(좌표)에 꽂는다(12-24 사용자) — 건물·가게 이름을 붙이지 않는다. 보일 때는 '○○동 근처'
  _checkinInFlight=false; _saveCheckin(lat,lng,null,null,cb);
}
// 체크인은 '지도에서 보는 위치'가 아니라 반드시 사용자의 실제 현재 GPS 위치에만 기록한다.
//  • maximumAge:0 → 캐시된 좌표 금지, 매번 새로 측정
//  • 실제 GPS 좌표 외에는(지도 중심/세션 위치 등) 절대 사용하지 않음
//  • GPS를 얻지 못하면 체크인하지 않음(데모 모드는 예외적으로 세션 위치 LOC 사용 — 이때도 지도 중심은 아님)
function doCheckin(cb){
  if(_checkinInFlight) return;
  cb = (typeof cb==='function') ? cb : null;      // onclick 등에서 이벤트 객체가 넘어와도 무시
  const demoFallback=()=>{                       // 실제 GPS가 애초에 없는 데모 모드에서만
    if(!_gpsReal && LOC){ _checkinInFlight=true; _geocodeSaveCheckin(LOC.lat,LOC.lng,cb); return true; }
    return false;
  };
  if(!navigator.geolocation){
    if(!demoFallback()) toast('이 기기에서는 GPS를 쓸 수 없어 체크인할 수 없어요');
    return;
  }
  _checkinInFlight=true;
  navigator.geolocation.getCurrentPosition(
    p=>_geocodeSaveCheckin(p.coords.latitude, p.coords.longitude, cb),   // 항상 실제 현재 위치
    ()=>{ _checkinInFlight=false; if(!demoFallback()) toast('실제 위치를 확인할 수 없어 체크인할 수 없어요. 위치 권한을 허용해 주세요'); },
    {enableHighAccuracy:true, timeout:10000, maximumAge:0}
  );
}
// ── 장소 기반 체크인: 현재 GPS 근처 카카오 장소를 골라 체크인 ──
// 검색(장소 기반)과 통일해, 좌표에 바로 찍는 대신 근처 장소 목록에서 고르게 한다.
//   • 목록은 반드시 실제 현재 GPS 위치 기준으로만 조회한다(지도 중심/세션 위치 아님).
//   • 장소를 고르면 place_name + place_id 저장, 마땅한 곳이 없으면 '현재 위치에 체크인'으로 좌표+역지오코딩.
// 카카오 장소 찾기는 한 번에 15개뿐 — 다음 쪽까지(최대 3쪽 = 45개) 이어 받아 한 목록으로(12-27 사용자 — '네이버·카카오 지도처럼 다 나타나야지').
//  kind = 'keywordSearch' | 'categorySearch'. 첫 쪽은 바로 넘기고(onPage), 다 받으면 cb(전부).
function _kkAll(ps, kind, q, opts, cb, pages, onPage){
  pages=pages||3; let all=[], n=0, done=false;
  const fin=()=>{ if(done) return; done=true; cb(all, all.length?kakao.maps.services.Status.OK:kakao.maps.services.Status.ZERO_RESULT); };
  try{
    ps[kind](q,(d,st,pg)=>{
      if(done) return;
      if(st===kakao.maps.services.Status.OK && d) all=all.concat(d);
      n++; if(onPage && st===kakao.maps.services.Status.OK) onPage(all.slice());
      if(pg && pg.hasNextPage && n<pages && st===kakao.maps.services.Status.OK){ try{ pg.nextPage(); }catch(e){ fin(); } }
      else fin();
    }, opts);
  }catch(e){ fin(); }
  setTimeout(fin, 6000);
}
// 아파트는 동(105동)이 아니라 단지 이름으로만(12-28 17:11 사용자 — 몇 동에 사는지까지 드러나고, 정작 단지는 안 나왔다).
//  카카오는 단지를 한가운데 점 하나로만 줘서 큰 단지는 100m 밖이라 빠지고 가까운 동만 남는다 → 동을 단지로 바꿔 담고, 거리는 가장 가까운 동까지로 잰다.
//  자리도 동이 아니라 단지 한가운데(못 찾으면 100m쯤으로 뭉갠 자리). 카카오 장소를 받는 곳은 모두 _aptResolve를 거친다.
const _APT_DONG=/\s*(?:제?\d{1,4}(?:-\d+)?|[A-Za-z]\d?|(?<=\s)[가나다라마바사아자차카타파하])동$/, _aptHit={};
const _aptBase=p=>/주거시설/.test(p.category_name||'') && _APT_DONG.test((p.place_name||'').trim()) ? p.place_name.trim().replace(_APT_DONG,'').trim() : '';
const _aptKey=(p,b)=>_nmKey(b)+'@'+(+p.y).toFixed(2);
function _aptResolve(list, cb){
  list=list||[]; const D=list.filter(p=>_aptBase(p)); if(!D.length){ cb(list); return; }
  const isApt=(x,b)=>/주거시설/.test(x.category_name||'') && _nmKey(x.place_name)===_nmKey(b), near=(x,p)=>dist(+x.y,+x.x,+p.y,+p.x)<1500;
  const fold=()=>{ const out=[], put={}; list.forEach(p=>{ const b=_aptBase(p); if(!b){ const k=_nmKey(p.place_name)+'#'+p.id; if(put[k]) return; put[k]=1; out.push(p); return; }
      let o=out.find(x=>isApt(x,b) && near(x,p));
      if(!o){ const h=_aptHit[_aptKey(p,b)]||list.find(x=>isApt(x,b)&&near(x,p)); o=h?Object.assign({},h):{place_name:b, category_name:'부동산 > 주거시설 > 아파트', id:null, x:(+p.x).toFixed(3), y:(+p.y).toFixed(3), address_name:(p.address_name||'').split(' ').slice(0,3).join(' ')};
        if(o.id) put[_nmKey(o.place_name)+'#'+o.id]=1; out.push(o); }
      else if(!o._dongs){ const i=out.indexOf(o); o=out[i]=Object.assign({},o); }
      (o._dongs=o._dongs||[]).push([+p.y,+p.x]); });
    if(list._lk) out._lk=list._lk; return out; };
  const need={}; D.forEach(p=>{ const b=_aptBase(p), k=_aptKey(p,b); if(_aptHit[k]===undefined && !list.some(x=>isApt(x,b)&&near(x,p))) need[k]=[b,p]; });
  const ks=Object.keys(need); let left=ks.length, end=false; const fin=()=>{ if(end) return; end=true; cb(fold()); }; if(!left){ fin(); return; }
  setTimeout(fin,2500);
  ks.forEach(k=>{ const [b,p]=need[k]; try{ new kakao.maps.services.Places().keywordSearch(b,(d,st)=>{ const S0=kakao.maps.services.Status; if(st===S0.OK||st===S0.ZERO_RESULT) _aptHit[k]=((d||[]).find(x=>isApt(x,b)&&near(x,p)))||null; if(--left<=0) fin(); },{location:new kakao.maps.LatLng(+p.y,+p.x)}); }catch(e){ if(--left<=0) fin(); } });
}
//  지금 서 있는 땅의 번지가 그 단지 번지와 같으면 단지 안(0m) — 단지가 아무리 커도, 둘레에 등록된 동이 없어도 맞다(12-28 17:17 사용자)
let _ckLot='';
// 넓은 곳(대학교·큰 병원·공항·궁·큰 공원·전시장·쇼핑몰…)도 가운데에서 100m 넘게 떨어져 있기 쉬워 같은 방법으로 본다
const _BIG_CAT=/> (대학교|종합병원|대학병원|공항|고궁,궁|테마파크|도시근린공원|국립공원|전시관|박물관|복합쇼핑몰|백화점|기차역|시장|수목원,식물원|골프장|호수|동물원)( >|$)|경기장|야구장/;
const _aptMine=p=>!!_ckLot && p.address_name===_ckLot && (/주거시설/.test(p.category_name||'') || !!p._big);
const _aptDist=(lat,lng,p)=>_aptMine(p)?0:Math.min(dist(lat,lng,+p.y,+p.x), ...(p._dongs||[]).map(a=>dist(lat,lng,a[0],a[1])));   // 단지까지 거리 = 가장 가까운 동까지
const CHECKIN_CATS=['SW8','AT4','CE7','FD6','CT1','CS2','MT1','PS3','SC4','HP8','PM9','AD5']; // 음식점/카페/편의점/마트/지하철역/문화/관광/어린이집/학교/병원/약국/숙박 — 하나씩 따로 묻는 거라 많을수록 늦다
// 업종 분류가 없는 곳(아파트·건물·공원 등)은 낱말로 한 번 더 찾는다(12-27 사용자 — 아파트에 있는데 아무것도 안 떴다)
const CHECKIN_KWS=['아파트','공원'];
// 통일된 장소 선택 화면 상태
//   _checkinMode: 'checkin'(홈 체크인, 체크인만) | 'write'(핀 작성, 체크인 후 이어서 글쓰기)
//   _checkinNearby: 근처 장소 목록(검색창을 비우면 이걸로 복귀) · _checkinCand: 현재 표시 중인 후보(근처 또는 검색결과)
let _checkinGps=null, _checkinCand=[], _checkinNearby=[], _checkinMode='checkin', _ckSearchT=null;
function _renderCheckinState(html){ const b=document.getElementById('ckBody'); if(b) b.innerHTML=html; }
// 통일된 장소 선택 진입점(홈 체크인·핀 작성 공용).
//   mode==='write' → 선택/체크인 후 이어서 핀 글쓰기로 연결. 그 외(홈 버튼 등) → 체크인만.
// 모달을 먼저 '위치 확인 중' 상태로 열고, 실제 GPS를 잡은 뒤 근처 장소를 조회한다.
function startCheckin(mode){
  // 체크인 = 장소 고르기 창(12-25 사용자 결정): 지금 위치에서 가장 가까운 장소를 크게 + 다른 후보 몇 곳 + 검색창 + 맨 아래 '(지금 자리 주소)에 체크인'.
  //  고를 수 있는 곳은 지금 위치에서 CK_PICK_M(100m) 안만.
  //  창을 열자마자 둘레 장소를 찾아 받는 대로 바로 보여 주고(12-27 사용자 — '검색을 눌러야 뜬다'), 위치가 더 정확히 잡히면 다시 찾는다.
  if(_checkinInFlight) return;
  _checkinMode=(mode==='write')?'write':'checkin';
  _checkinGps=null; _checkinNearby=[]; _checkinCand=[]; _checkinAddr=''; _ckLot=''; _ckLoadSeq++;
  const si=document.getElementById('ckSearchInp'); if(si) si.value='';
  const clr=document.getElementById('ckSearchClr'); if(clr) clr.style.display='none';
  const sub=document.getElementById('ckSub'); if(sub) sub.textContent='';
  _ckHereBtn();
  _renderCheckinState('<div class="ck-empty">주변 장소를 찾고 있어요…</div>');
  openM('checkin');
  const got=(lat,lng,acc)=>{
    const g0=_checkinGps, r=Math.min(CK_PICK_MAX,Math.max(CK_PICK_M,Math.round(acc||0)));
    if(g0 && dist(g0.lat,g0.lng,lat,lng)<12 && r>=g0.r) return;          // 거의 같은 자리면 다시 찾지 않음
    _checkinGps={lat,lng,r}; _ckLoadAddr(); _ckLoadNearby();
  };
  const demo=()=>{ if(!_gpsReal && LOC){ got(LOC.lat,LOC.lng,0); return true; } return false; };
  if(!navigator.geolocation){ if(!demo()){ history.back(); toast('이 기기에서는 GPS를 쓸 수 없어 체크인할 수 없어요'); } return; }
  _ckWatchStop();
  let first=true;
  // 앱이 이미 알고 있는 내 위치(_locRefine이 다듬는 중)로 바로 찾기 시작 — GPS를 새로 기다리면 몇 초씩 비어 있었다(12-27)
  if(_gpsReal && LOC){ first=false; got(LOC.lat,LOC.lng,Math.min(typeof _locAcc==='number'?_locAcc:CK_PICK_M,CK_PICK_MAX)); }
  try{ navigator.geolocation.getCurrentPosition(p=>{ first=false; _locTake(p.coords); got(p.coords.latitude,p.coords.longitude,p.coords.accuracy); },()=>{},{enableHighAccuracy:true,timeout:10000,maximumAge:0}); }catch(e){}
  try{
    _ckWatch=navigator.geolocation.watchPosition(p=>{ first=false; _locTake(p.coords); got(p.coords.latitude,p.coords.longitude,p.coords.accuracy); },
      ()=>{ if(first){ _ckWatchStop(); if(!demo()){ history.back(); toast('실제 위치를 확인할 수 없어 체크인할 수 없어요. 위치 권한을 허용해 주세요'); } } },
      {enableHighAccuracy:true, timeout:10000, maximumAge:0});
    setTimeout(_ckWatchStop, 9000);                                        // 처음 몇 초만 위치를 다듬는다
  }catch(e){ if(!demo()) history.back(); }
}
let _ckWatch=null, _ckLoadSeq=0, _checkinAddr='';
function _ckWatchStop(){ if(_ckWatch!=null){ try{ navigator.geolocation.clearWatch(_ckWatch); }catch(e){} _ckWatch=null; } }
const CK_PICK_M=100, CK_PICK_MAX=100;   // 12-27 사용자 결정 '가' — 50m는 GPS가 조금만 어긋나도 내가 있는 곳이 빠져서 100m로
// 지금 위치 둘레(고를 수 있는 거리 안) 장소를 종류별로 모아, 받는 대로 가까운 순으로 바로 보여 준다
function _ckLoadNearby(){
  const g=_checkinGps; if(!g) return;
  const seq=++_ckLoadSeq, typing=()=>((document.getElementById('ckSearchInp')||{}).value||'').trim();
  if(!(window.kakao && kakao.maps && kakao.maps.services)){ _checkinNearby=[]; if(!typing()) _renderCheckinPlaces([]); return; }
  const ps=new kakao.maps.services.Places(), loc=new kakao.maps.LatLng(g.lat,g.lng), seen={}, all=[];
  const opt={location:loc, radius:Math.max(g.r,20), sort:kakao.maps.services.SortBy.DISTANCE};
  const jobs=[...CHECKIN_KWS.map(k=>cb=>_kkAll(ps,'keywordSearch',k,opt,cb,3)), ...CHECKIN_CATS.map(c=>cb=>_kkAll(ps,'categorySearch',c,opt,cb,3))];   // 100m 안에 15곳 넘는 붐비는 곳도 빠지지 않게 다음 쪽까지   // 아파트 먼저(집에서 체크인이 가장 흔함)
  // 맨 먼저 둘레 아파트를 묻는다(카카오는 하나씩 답해서 뒤에 두면 몇 초 늦는다). 번지(_ckLoadAddr)와 둘 다 오면 내가 서 있는 단지를 올린다
  _ckApts=null; try{ ps.keywordSearch('아파트',(d,st)=>{ if(seq===_ckLoadSeq && st===kakao.maps.services.Status.OK && d) _aptResolve(d,l=>{ if(seq===_ckLoadSeq){ _ckApts=l; _ckMineTry(); } }); },{location:loc, radius:1500}); }catch(e){}
  let left=jobs.length;
  const take=(data,st)=>{
    if(seq!==_ckLoadSeq) return;                                           // 더 새 위치로 다시 찾는 중
    if(st===kakao.maps.services.Status.OK && data) data.forEach(p=>{ const k=p.id||_nmKey(p.place_name), d0=_aptDist(g.lat,g.lng,p); if(seen[k]){ if(d0<seen[k]._d){ seen[k]._d=d0; } return; }
      if(_CK_SKIP.test(p.category_name||'') || _CK_SKIP_NM.test((p.place_name||'').trim())) return;   // 우체통·화장실 같은 시설물은 근처 목록에서 뺀다(이름으로 찾으면 나온다)
      p._d=d0; if(p._d<=g.r){ seen[k]=p; all.push(p); } });
    const _ld=p=>p._d+((p.category_group_code==='AD5'&&p._d>15)?60:0);   // 숙박은 바로 그 안(15m)이 아니면 다른 가게 뒤로(1-2 사용자 시험 — 카페 거리에서 모텔부터 줄줄이 나왔다)
    _checkinNearby=all.slice().sort((a,b)=>(_ld(a)-_ld(b))||(dist(g.lat,g.lng,+a.y,+a.x)-dist(g.lat,g.lng,+b.y,+b.x))).slice(0,10);
    if(typing()) return;
    if(_checkinNearby.length || left<=0) _renderCheckinPlaces(_checkinNearby, left>0?'가까운 곳을 더 찾고 있어요':null);   // 받는 대로 바로(사용자 — '누르자마자'), 다 찾기 전엔 '없어요'를 띄우지 않는다
  };
  _ckNearTake=(data)=>{ left++; take(data,kakao.maps.services.Status.OK); left--; };   // 건물 이름으로 찾은 것(_ckLoadAddr)
  jobs.forEach(j=>j((d,st)=>_aptResolve(d,d2=>{ left--; take(d2,st); })));
}
let _ckNearTake=null, _ckApts=null;
function _ckMineTry(){ const m=(_ckLot&&_ckApts||[]).filter(_aptMine); if(m.length && _ckNearTake) _ckNearTake(m); }
// 근처 목록(10곳뿐)에 끼면 자리만 차지하는 길가 시설물(12-27 밤 점검 — 동·길 이름으로도 찾게 하면서 '우체통'이 목록에 올라왔다)
const _CK_SKIP=/우체통|공중전화|현금인출기|ATM|무인민원|무인택배|택배함|자전거보관|공기주입|충전소|흡연|화장실|주차장|정류장|수거함|제설함|소화전/;   // 카카오 분류 이름에 대해
const _CK_SKIP_NM=/^(우체통|공중전화|공중화장실|화장실|흡연구역|흡연부스|버스정류장)$/;                                                           // 장소 이름이 딱 이것일 때
// 맨 아래 버튼 = 지금 자리 주소(12-27 사용자 — '이름 없이' 대신 주소를 보여 주고 그 주소로 체크인)
// 시·도까지 그대로 보여 주되('인천 부평구 마장로 334', 12-27 사용자), 시·도 이름은 다른 화면(검색 줄·장소 정보의 주소)과 같은 짧은 이름으로:
//  카카오가 도로명 주소만 '인천광역시 부평구 …'처럼 긴 이름으로 줘서 체크인 줄만 다르게 보였다(12-27 밤 점검).
const _SIDO_SHORT=[['서울특별시','서울'],['부산광역시','부산'],['대구광역시','대구'],['인천광역시','인천'],['광주광역시','광주'],['대전광역시','대전'],['울산광역시','울산'],['세종특별자치시','세종'],
  ['경기도','경기'],['강원특별자치도','강원'],['강원도','강원'],['충청북도','충북'],['충청남도','충남'],['전북특별자치도','전북'],['전라북도','전북'],['전라남도','전남'],['경상북도','경북'],['경상남도','경남'],['제주특별자치도','제주']];
function _ckShortAddr(s){ s=String(s||'').trim(); for(const [l,k] of _SIDO_SHORT){ if(s.startsWith(l+' ')) return k+s.slice(l.length); } return s; }
function _ckLoadAddr(){
  const g=_checkinGps; if(!g || !(window.kakao&&kakao.maps&&kakao.maps.services)) return;
  new kakao.maps.services.Geocoder().coord2Address(g.lng,g.lat,(res,st)=>{
    if(g!==_checkinGps || st!==kakao.maps.services.Status.OK || !res || !res[0]) return;
    const r=res[0], a=(r.road_address&&r.road_address.address_name)||(r.address&&r.address.address_name)||r.address_name||'';
    _checkinAddr=_ckShortAddr(a); _ckHereBtn(); _ckLot=(r.address&&r.address.address_name)||'';
    // 지금 서 있는 건물 이름(예: 부평금호타운아파트)으로도 찾아 목록에 더한다 — 아파트·건물은 업종 분류가 없어 위에서 빠질 수 있다
    //  + 동 이름·길 이름으로도 찾는다: 카카오 낱말 찾기는 주소 글자도 맞춰 보므로, 업종 분류가 없는 곳(미용실·헬스장·교회·회사·옷가게 등)도
    //    그 동·그 길 주소를 가진 곳이면 100m 안에서 거리순으로 다 나온다(12-27 사용자 — '내가 모르는 다른 분류도 빠질 수 있잖아')
    const qs=[((r.road_address&&r.road_address.building_name)||'').replace(_APT_DONG,''), r.address&&r.address.region_3depth_name, r.road_address&&r.road_address.road_name]
      .filter((q,i,a)=>q && a.indexOf(q)===i);
    if(_ckNearTake){ const take=_ckNearTake, ps=new kakao.maps.services.Places();
      // 내가 서 있는 단지: 건물 이름과 '아파트'로 넓게 찾아 번지가 같은 것만
      const at=new kakao.maps.LatLng(g.lat,g.lng), lot=(d,st)=>{ if(g===_checkinGps && st===kakao.maps.services.Status.OK && d) _aptResolve(d,d2=>{ const m=d2.filter(_aptMine); if(g===_checkinGps && m.length) take(m); }); };
      if(_ckLot) ps.keywordSearch(_ckLot,(d,st)=>{ if(g!==_checkinGps || st!==kakao.maps.services.Status.OK || !d) return;   // 지금 땅 번지로 찾아 그 땅의 주인 격인 넓은 곳만(많아야 둘)
        const m=d.filter(p=>p.address_name===_ckLot && _BIG_CAT.test(p.category_name||'')).slice(0,2); m.forEach(p=>{ p._big=1; }); if(m.length) take(m); },{location:at, radius:3000});
      _ckMineTry(); if(qs[0]) ps.keywordSearch(qs[0],lot,{location:at, radius:1500});   // 빌라·오피스텔은 건물 이름으로
      qs.forEach(q=>_kkAll(ps,'keywordSearch',q,{location:new kakao.maps.LatLng(g.lat,g.lng), radius:Math.max(g.r,20), sort:kakao.maps.services.SortBy.DISTANCE},
        (d,st)=>{ if(g===_checkinGps && st===kakao.maps.services.Status.OK && d) _aptResolve(d,d2=>{ if(g===_checkinGps) take(d2); }); }, 3)); }
  });
}
function _ckHereBtn(){ const b=document.querySelector('#mo-checkin .ck-here span'); if(b) b.textContent=_checkinAddr?`${_checkinAddr}에 체크인`:'지금 이 자리에 체크인'; }
function _renderCheckinPlaces(list, subOverride, isSearch){
  _checkinCand=list||[];
  const sub=document.getElementById('ckSub'), g=_checkinGps, R=g?g.r:CK_PICK_M;
  if(!_checkinCand.length){
    if(sub) sub.textContent = (subOverride!=null) ? subOverride : '';
    _renderCheckinState(isSearch ? `<div class="ck-empty">검색 결과가 없어요.</div>`
      : `<div class="ck-empty">지금 위치 ${R}m 안에 등록된 장소가 없어요.<br>위 검색창으로 찾거나 아래 주소로 체크인해 주세요.</div>`);
    return;
  }
  if(sub) sub.textContent = (subOverride!=null) ? subOverride : `지금 위치에서 가까운 순이에요 (${R}m 안)`;
  const row=(p,i,top)=>{ const far=g && p._d!=null && p._d>R;
    return `<button class="ck-item${top?' ck-top':''}${far?' ck-far':''}" ${far?'disabled':''} onclick="_ckTap(${i})">
       <div class="ck-main">
         <div class="ck-name">${esc(p.place_name||'이름 없는 장소')}</div>
         <div class="ck-meta">${esc(_placeCategory(p)||'장소')}${p._d!=null?' · '+(_aptMine(p)?'지금 여기':fmtDist(Math.round(p._d))):''}</div>
       </div>
       <div class="ck-go">${far?'여기서 너무 멀어요':'체크인'}</div>
     </button>`; };
  const topI = isSearch ? -1 : 0;
  const sig=_checkinCand.slice(0,8).map(p=>p.id||p.place_name).join(); if(_ckSig && _ckSig!==sig) _ckMovedAt=Date.now(); _ckSig=sig;
  _renderCheckinState(_checkinCand.map((p,i)=>row(p,i,i===topI)).join(''));
}
// 근처 장소는 찾는 대로 끼어들어 줄이 밀린다 → 막 바뀐 순간(0.7초)에 누른 것은 받지 않는다(1-2 사용자 시험 — 카페를 눌렀는데 그 자리에 들어온 지하철역 체크인이 열렸다)
let _ckSig='', _ckMovedAt=0;
function _ckTap(i){ if(Date.now()-_ckMovedAt<700) return; confirmCheckinPlace(i); }
// ── 장소 직접 검색(근처에 없을 때) ──
function ckSearchInput(v){
  const clr=document.getElementById('ckSearchClr'); if(clr) clr.style.display = v ? 'flex' : 'none';
  clearTimeout(_ckSearchT);
  const q=(v||'').trim();
  if(!q){ _renderCheckinPlaces(_checkinNearby); return; }   // 비우면 근처 목록으로 복귀
  _ckSearchT=setTimeout(()=>_ckRunSearch(q), 300);
}
function ckSearchClear(){
  const si=document.getElementById('ckSearchInp'); if(si) si.value='';
  const clr=document.getElementById('ckSearchClr'); if(clr) clr.style.display='none';
  clearTimeout(_ckSearchT);
  _renderCheckinPlaces(_checkinNearby);
}
function _ckRunSearch(q){
  if(!(window.kakao && kakao.maps && kakao.maps.services)) return;
  const ps=new kakao.maps.services.Places();
  const g=_checkinGps;
  // 카테고리 제한 없는 keywordSearch → 가게·카페·식당·관광명소 등 모든 업종이 검색됨.
  // 체크인은 '내가 있는 곳'을 고르는 것이므로, GPS가 있으면 현재 위치 중심으로 편향(거리순)해
  // 멀리 있는 유명 관광지 대신 주변의 일상 장소(가게·카페·식당)가 먼저 나오게 한다.
  const opts={size:15};
  if(g){
    opts.location=new kakao.maps.LatLng(g.lat,g.lng);
    opts.radius=2000;                                   // 2km 안까지 보여 주되, 고를 수 있는 건 지금 위치 50m(넓혀도 100m) 안만 — 먼 곳은 '여기서 너무 멀어요'
    opts.sort=kakao.maps.services.SortBy.DISTANCE;      // 가까운 순
  } else {
    opts.sort=kakao.maps.services.SortBy.ACCURACY;      // GPS 없으면 정확도순(전국)
  }
  // 가까운 순으로만 물으면 친 이름 그대로인 곳(부평금호타운아파트)이 아예 안 온다 → 정확도순도 같이 물어 합친다(12-28 사용자)
  const ask=(o,cb)=>_kkAll(ps,'keywordSearch',q,o,(d,st)=>_aptResolve(st===kakao.maps.services.Status.OK?d:[],cb),3);
  const show=(data)=>{
    if(((document.getElementById('ckSearchInp')||{}).value||'').trim()!==q) return;   // 그 사이 더 친 글자가 있으면 옛 결과는 버림(12-27 — 결과가 바뀌며 깜빡였다)
    if(data.length){
      const nq=_nmKey(q), hit=p=>_nmKey(p.place_name).includes(nq)?0:1;
      data=data.filter(p=>!hit(p) || !_CK_SKIP.test(p.category_name||''));                       // 충전소·주차장 같은 시설은 그 이름을 쳤을 때만
      if(g) data.forEach(p=>{ p._d=_aptDist(g.lat,g.lng,p); });
      if(g) data.sort((a,b)=>(hit(a)-hit(b)) || (a._d-b._d));                                      // 친 이름이 들어 있는 곳 먼저, 그 안에서 가까운 순
      _renderCheckinPlaces(data, `"${q}" 검색 결과예요`, true); { const b=document.getElementById('ckBody'), m=b&&b.closest('.m-body,.modal'); [b,m].forEach(x=>{ if(x && b._q!==q) x.scrollTop=0; }); if(b) b._q=q; }   // 새로 찾으면 맨 위부터
    } else {
      _renderCheckinPlaces([], `"${q}" 검색 결과가 없어요`, true);
    }
  };
  if(!g){ ask(opts,show); return; }
  let A=null, B=null; const both=()=>{ if(!A||!B) return; const m={}; A.concat(B).forEach(p=>{ const k=p.id||_nmKey(p.place_name), o=m[k]; if(!o) m[k]=p; else if(p._dongs) o._dongs=(o._dongs||[]).concat(p._dongs); }); show(Object.values(m)); };
  ask(opts,d=>{ A=d; both(); }); ask({location:opts.location, radius:2000},d=>{ B=d; both(); });
}
// 목록/검색에서 장소 선택 → 그 장소의 좌표·이름·place_id로 체크인(핀 작성 모드면 이어서 글쓰기)
function confirmCheckinPlace(i){
  const p=_checkinCand[i]; if(!p) return;
  const g=_checkinGps; if(g && p._d!=null && p._d>g.r){ toast('여기서 너무 멀어서 체크인할 수 없어요'); return; }
  const lat=Number(p.y), lng=Number(p.x);
  if(!_validLatLng(lat,lng)){ toast('이 장소의 위치 정보를 읽을 수 없어요'); return; }
  const mode=_checkinMode; _ckWatchStop();
  history.back();                                  // 모달 닫기(뒤로가기 스택 정리)
  _saveCheckin(lat, lng, p.place_name||null, p.id||null, (la,lo,pl,pid)=>_afterCheckin(mode,la,lo,pl,pid));
}
// 창 없이 정해진 장소에 바로 체크인(장소 화면 [글쓰기] › 모먼트). 시험용은 누가 볼지 먼저 묻는다(server/20-checkin.js)
function _ckThis(o){ _saveCheckin(o.lat,o.lng,o.place,o.placeId,(la,lo,pl,pid)=>{ if(o.mine) mpAdd(o); _afterCheckin(o.mode,la,lo,pl,pid); }); }
// 목록에 없을 때: 현재 GPS 좌표 + 역지오코딩 이름으로 체크인(place_id 없음). 핀 작성 모드면 이어서 글쓰기.
function checkinHere(){
  if(_checkinInFlight) return;
  const g=_checkinGps, mode=_checkinMode;
  const cont=(la,lo,pl,pid)=>_afterCheckin(mode,la,lo,pl,pid);
  _ckWatchStop();
  history.back();                                  // 모달 닫기
  if(g) _saveCheckin(g.lat, g.lng, _checkinAddr||null, null, cont);   // 지금 자리 주소를 이름으로(12-27 사용자)
  else doCheckin(cont);                            // GPS 좌표가 아직 없으면 실측부터
}
// 체크인 완료 후처리 — 핀 작성 모드면 그 위치를 글 위치로 고정하고 작성 시작
function _afterCheckin(mode, lat, lng, place, placeId){
  if(typeof mode==='function'){ mode(); return; }   // 장소 화면 [글쓰기] › 모먼트(_writeAtGo)
  if(mode!=='write') return;
  if(CURTAB!=='post') goTab('post');
  setPostKind(postKind||'moment');           // 종류는 유지(모먼트로 들어왔으면 모먼트 그대로)
  // 장소 페이지·축제의 [글쓰기]로 들어온 글(fixed): 글 위치는 그 장소 그대로. 지금 그 근처(HERE_RADIUS)에 있으면 방문 인증만 붙이고, 멀면 위치를 내 위치로 바꾸지 않는다.
  const fx=(postLoc&&!postLoc.ck)?postLoc:null;   // 장소를 정해둔 글(장소 페이지·검색·지도에서 고름)
  if(fx){
    if(dist(lat,lng,fx.lat,fx.lng)<=HERE_RADIUS){ postLoc=Object.assign({},fx,{ck:true}); toast(`${fx.name||'이곳'}에 체크인됐어요`); }
    else toast(`지금 ${fx.name||'이 장소'} 근처가 아니라서 체크인할 수 없어요. 글은 그대로 올릴 수 있어요`);
    updateLocTxt(); _refreshPinEligibility(); return;
  }
  setPostScope('spot');                      // 정확 위치(이 지점)
  postLoc={lat,lng,name:place||null,placeId:placeId||null,ck:true};  // 체크인한 곳(place_id 포함)을 글 위치로 고정
  updateLocTxt();
  _refreshPinEligibility();                  // 방금 체크인 → 핀 자격 통과
  // 체크인한 뒤 글 칸에 저절로 키보드를 띄우지 않는다(글 칸은 ③ 글 단계에 있다, 12-22 사용자)
}
// 핀 글쓰기 화면: 통일된 장소 선택 화면을 '글쓰기' 모드로 연다(선택/체크인 후 이어서 작성)
function checkinAndWritePin(){ startCheckin('write'); }
// 체크인 마커 바로 아래에 '체크인 · 시간' 말풍선 표시. 홈/프로필 어느 지도에서도 재사용.
function _showCheckinPop(c, mapObj){
  if(!c || !mapObj) return;
  _clearCheckinPop();
  const html=`<div class="checkin-pop">${c.place?`<div class="cp-place">${esc(c.place)}</div>`:''}<div class="cp-meta"><span class="cp-ck">✓ 체크인</span> · ${fmtTime(c.ts)}</div></div>`;
  _checkinPopOv=kov(c.lat,c.lng,html,mapObj,0.5,0,11); _checkinPopId=c.id; _checkinPopMap=mapObj;
  // 말풍선이 지도 아래 끝에 잘리면 그만큼 지도를 올려 다 보이게 한다(12-27 밤 점검 — 지도 아래쪽 체크인 핀을 누르면 장소 이름만 반쯤 보였다)
  setTimeout(()=>{ try{
    const pop=document.querySelector('.checkin-pop'); if(!pop) return;
    const wrap=pop.closest('[id$="MapWrap"]')||pop.closest('.home-map-wrap'); if(!wrap) return;
    const d=Math.round(pop.getBoundingClientRect().bottom - wrap.getBoundingClientRect().bottom + 12);
    if(d>0 && typeof mapObj.panBy==='function') mapObj.panBy(0,d);
  }catch(e){} },60);
}
function checkinTap(id){
  _markHomePinTap();
  const c=_ckById(id);
  _showCheckinPop(c, homeMapObj);
}
// 프로필(내/타인) 지도의 체크인 마커 탭 → 홈 지도와 동일한 말풍선을 해당 지도에 표시
function checkinTapProf(id, mapKey){
  const mapObj = mapKey==='uprof' ? uprofMapObj : profMapObj;
  const c=_ckById(id);
  _showCheckinPop(c, mapObj);
}
// 홈 지도 위 거리 필터 — 접힌 칩(현재 반경 + ▾) / 탭하면 옵션 드롭다운, 선택하면 다시 접힘
let _rtabsOpen=false;
function renderHomeRTabs(){
  const el=document.getElementById('homeRTabs');
  if(!el) return;
  el.classList.toggle('open', _rtabsOpen);
  const opts=RADIUS_OPTS.map(o=>`<button class="hrt-opt${RADIUS===o.v?' active':''}" onclick="setRadius(${o.v})">${o.l}</button>`).join('');
  el.innerHTML=`<button class="hrt-chip" onclick="toggleRTabs(event)" aria-label="거리 필터">${fmtR(RADIUS)} <span class="hrt-caret">▾</span></button>
    <div class="hrt-pop">${opts}</div>`;
}
function toggleRTabs(e){ if(e) e.stopPropagation(); _rtabsOpen=!_rtabsOpen; renderHomeRTabs(); }
function _closeRTabs(){ if(_rtabsOpen){ _rtabsOpen=false; renderHomeRTabs(); } }
// 홈 피드 모드: 'posts'(게시물) / 'places'(가볼 만한 곳)
//  ※ 'places' 모드는 UI에서 더 이상 진입 불가(기계 콘텐츠는 피드에 섞여 들어가므로). 코드는 하위 호환용으로 유지.
let _homeFeedMode='posts';
// 홈 범위: 'nation'(전국 — 기본) / 'near'(내 주변, 반경 필터)   — SVG 스펙
//  • 기본 화면 = 전국(내 주변 최근 뜨는 글 + 전국 인기 + 핫플레이스 + 인기 명소)
//  • ◎(우하단) 탭 → 지도가 내 위치로, 피드도 내 주변으로. ◎ 길게 → 반경 버튼(100m/500m/1km/3km) + 스케일 슬라이더
//  • 서브모드(_homeSub): 핫플/명소 '게시물 더보기'로 들어오면 좌상단 라벨 + 우상단 뒤로가기, 피드는 그 범위만
let _homeScope='nation';
let _homeSub=null;    // null | {type:'hot'|'popular', g}
function renderHomeFeedMode(){ /* (제거됨 — 전국/내주변 칩은 스펙에 없음) */ }
function _subTagHtml(t){ const k=t==='hot'?'hot':t==='fest'?'fest':'pop'; return `<span class="hp-tag ${k}">${k==='hot'?'HOT':k==='fest'?'FESTIVAL':'POPULAR'}</span>`; }
function _renderHomeModeLabel(){
  const lbl=document.getElementById('homeModeLabel'), ck=document.getElementById('homeCkBtn'), back=document.getElementById('homeBackBtn');
  if(!lbl||!ck||!back) return;
  if(_homeSub){
    const rg=_homeSub.type==='region';
    // 이모지 대신 묶음과 같은 검정 딱지(HOT·POPULAR·FESTIVAL, 12-24 밤 점검 — 🔥⭐🎪 이모지는 쓰지 않는다)
    lbl.innerHTML=rg?`${esc(_homeSub.g.name||'')}${_homeSub.g.cat?' '+esc(_homeSub.g.cat):''}`:`${_subTagHtml(_homeSub.type)}${esc(_homeSub.g.name||'')}`;
    lbl.style.display='inline-flex'; ck.style.display='none'; back.style.display='flex';
  } else {
    // SVG: 평소(◎ 내 주변 포함) 지도 좌상단은 항상 [체크인] 버튼. 라벨·뒤로가기는 핫플/명소 '더보기' 안에서만.
    ck.style.display='inline-flex'; lbl.style.display='none'; back.style.display='none';
  }
}
// 전국 ↔ 내 주변 전환
function setHomeScope(s){
  if(_homeScope===s && !_homeSub){ return; }
  _homeSub=null; _homeSubStack=[]; _homeRestTok++;
  _homeScope=s;
  if(_homeFeedMode!=='posts') _homeFeedMode='posts';
  _closeRTabs(); _hideHomeRadiusUI();
  const strip=document.getElementById('popularStrip'); if(strip) strip.style.display='none';
  const home=document.getElementById('s-home'); if(home && home.scrollTop>0) home.scrollTop=0;
  _popActiveId=null; _homeActiveKey=null; _homeActive=null;
  if(s==='near'){
    // 내 주변: 검색/탐색 기준 해제 → 내 GPS 기준. 지도는 먼저 내 위치로(그 다음 피드 첫 카드로 따라감)
    if(typeof _clearHomeSearchMarker==='function') _clearHomeSearchMarker();
    _feedFocus=null; FEED_LOC=null;
    if(homeMapObj && LOC){ homeMapObj.setLevel(_focusLevel()); homeMapObj.setCenter(kll(LOC.lat,LOC.lng)); }   // 글을 따라갈 때와 같은 넓이(동네가 보일 만큼)
  }
  _renderHomeModeLabel();
  renderFeed();
  if(homeMapReady && homeMapObj) setTimeout(()=>{ homeMapObj.relayout(); refreshHomeMapPins(true); }, 60);
}
// 서브모드 진입(핫플/명소 '게시물 더보기') — 피드는 그 범위 안 게시물만, 지도는 범위/핀, 좌상단 라벨 + 우상단 뒤로
function homeEnterSubMode(type, key){
  if(CURTAB==='search' && _srchRegion){ _srchEnterSub(type,key); return; }   // 검색 탭 지역 피드 안에서는 탭 이동 없이
  const g=_hotPlaceCache[key]; if(!g){ toast('장소 정보를 불러올 수 없어요'); return; }
  // 보던 홈 피드는 다시 그리지 않고 통째로 맡겨 둔다(12-24 사용자: 더보기 갔다 뒤로 오면 다른 글 자리로 떴다 —
  //  다시 그리면 이어 붙인 글·사진 높이가 달라져 같은 높이로 돌아가도 다른 글이었다). 돌아오면 그대로 꺼내 붙인다.
  const home=document.getElementById('s-home');
  // 더보기 안에서 또 다른 더보기로(축제를 보다가 알림에서 뜨는 곳을 누름 등, 12-29 점검): 보던 것을 통째로 쌓아 두고, 뒤로 = 바로 앞에 보던 더보기 그대로.
  if(_homeSub && _homeSub.g && _homeSub.g.key===key){ if(home) home.scrollTop=0; return; }
  if(_homeSub){
    const fw=document.getElementById('feedWrap'), k=_keepAdd(document.createElement('div')); const y=home?home.scrollTop:0; while(fw && fw.firstChild) k.appendChild(fw.firstChild);
    _homeSubStack.push({sub:_homeSub, keep:k, y});
  } else {
    _homeSubStack=[];
    _homeScrollBeforeSub = home ? home.scrollTop : 0;   // 뒤로 오면 보던 자리로 돌려놓기 위해 기억(글을 떼어 내기 전에 — 떼면 높이가 줄어 0 근처가 된다)
    const fw=document.getElementById('feedWrap'); if(fw){ _homeFeedKeep=_keepAdd(document.createElement('div')); while(fw.firstChild) _homeFeedKeep.appendChild(fw.firstChild); }
  }
  _homeSub={type, g};
  _pushHistory({type:'homeSub'});
  if(home) home.scrollTop=0;
  _homeActiveKey=null; _homeActive=null; _popActiveId=null;
  _renderHomeModeLabel();
  renderFeed();
}
let _homeScrollBeforeSub=0, _homeFeedKeep=null, _homeSubStack=[], _homeRestTok=0;
function homeExitSubMode(fromHistory){
  if(_homeSub){
    if(!fromHistory){ history.back(); return; }
    const below=_homeSubStack.pop();
    if(below){   // 앞에 보던 더보기로
      _homeSub=below.sub; _homeActiveKey=null; _homeActive=null; _renderHomeModeLabel();
      const fw=document.getElementById('feedWrap'), home=document.getElementById('s-home'), tok=++_homeRestTok;
      if(fw && below.keep.firstChild){ fw.innerHTML=''; while(below.keep.firstChild) fw.appendChild(below.keep.firstChild); } else renderFeed();
      _feedSweep();
      const go=()=>{ if(tok!==_homeRestTok || !home) return; home.scrollTop=below.y; if(typeof _onHomeFeedScroll==='function') _onHomeFeedScroll(); };
      go(); requestAnimationFrame(go); setTimeout(go,200);
      if(homeMapReady){ _homeActive={type:_homeSub.type, g:_homeSub.g, p:null}; _homeFocusActive(_homeActive,true); }
      return;
    }
    const _prevSub=_homeSub;
    _homeSub=null;
    if(!fromHistory) history.back();   // 히스토리 항목 소비(popstate에서 다시 호출되면 fromHistory=true로 들어옴)
    _homeActiveKey=null; _homeActive=null;
    _renderHomeModeLabel();
    if(_prevSub && _prevSub.type==='region' && _prevSub.g.fromTab && _prevSub.g.fromTab!=='home'){ renderFeed(); goTab(_prevSub.g.fromTab,false); return; }   // 검색에서 왔으면 검색으로
    const fw=document.getElementById('feedWrap'), keep=_homeFeedKeep; _homeFeedKeep=null;
    if(fw && keep && keep.firstChild){ fw.innerHTML=''; while(keep.firstChild) fw.appendChild(keep.firstChild);
      if(_prevSub.g && _prevSub.g.key && typeof _bunRefresh==='function') _bunRefresh(_prevSub.g.key); }   // 그 묶음의 버튼 줄은 지금 상태로
    else renderFeed();
    // 더보기 들어가기 전에 보던 자리로 복원(사진이 늦게 로드돼 높이가 변할 수 있어 두 번 맞춘다)
    const y=_homeScrollBeforeSub, home=document.getElementById('s-home');
    if(home){   // 맨 위(0)에서 들어갔어도 되돌린다(12-29 — 더보기에서 내린 높이가 남았다)
      const tok=++_homeRestTok, restore=()=>{ if(tok!==_homeRestTok) return; home.scrollTop=y; if(typeof _onHomeFeedScroll==='function') _onHomeFeedScroll(); };
      requestAnimationFrame(restore); setTimeout(restore,200);
    }
    return;
  }
  if(_homeScope==='near'){ setHomeScope('nation'); }   // 내 주변 → 전국으로 복귀
}
// ◎ 길게 누르기 → 반경 버튼(지도 하단) + 스케일 슬라이더(우측). 4초 뒤 또는 바깥 탭에 사라짐.
let _homeRadiusUIT=null;
function _renderHomeRadiusBar(){
  const bar=document.getElementById('homeRadiusBar'); if(!bar) return;
  bar.innerHTML=RADIUS_OPTS.map(o=>`<button class="hrb-opt${RADIUS===o.v?' active':''}" onclick="setRadius(${o.v});_showHomeRadiusUI()">${o.l}</button>`).join('');
  const inp=document.getElementById('homeScaleInp'); if(inp) inp.value=_mapScalePref;
}
function _showHomeRadiusUI(){ if(!document.getElementById('mapOptRow')) toggleMapOpt('home'); if(!document.getElementById('mapOptPanel')) toggleMapOptPanel(); }   // ◎ 길게 눌러도 점 세 개와 같은 창
function _hideHomeRadiusUI(){
  clearTimeout(_homeRadiusUIT); _homeRadiusUIT=null;
  const bar=document.getElementById('homeRadiusBar'), sc=document.getElementById('homeScaleBar');
  if(bar) bar.style.display='none'; if(sc) sc.style.display='none';
}
function _bindHomeLocBtn(){
  const b=document.getElementById('homeLocBtn'); if(!b || b._bound) return; b._bound=true;
  // 꾹 누른 뒤 따라오는 '누름'은 _bindLongPress 쪽(_lpGuard)이 삼킨다 — 여기서 따로 세면(예전 lp) 삼켜진 뒤에 값이 남아 다음 한 번의 누름이 먹통이 된다
  _bindLongPress(b, ()=>{ _showHomeRadiusUI(); });
  b.addEventListener('click', e=>{ centerHomeMap(); });
  // 슬라이더/반경바를 만지면 타이머 연장, 바깥 탭하면 닫기
  ['homeRadiusBar','homeScaleBar'].forEach(id=>{ const el=document.getElementById(id); if(el){ el.addEventListener('pointerdown',()=>{ clearTimeout(_homeRadiusUIT); _homeRadiusUIT=setTimeout(_hideHomeRadiusUI,4500); }); } });
  document.addEventListener('pointerdown', e=>{ if(_homeRadiusUIT && !e.target.closest('#homeRadiusBar,#homeScaleBar,#homeLocBtn')) _hideHomeRadiusUI(); }, {capture:true});
}

// ─── 확장 모드 장소 검색(카카오 장소검색 API) ───
let _homePlaceResults=[], _homeRegion=null, _homeSearchOv=null, _homeSearchT=null, _homeSearchDebounce=null;
// 지역명/역 이름을 상위로 올리는 정확도 점수. 지하철역(SW8)·정확일치·행정구역명 가산.
function _placeScore(p,q){
  const n=(p.place_name||'').replace(/\s/g,'');
  if(!q) return 0;
  // 3단계 티어(겹치지 않는 점수대) — 상위 티어가 하위 티어를 절대 넘지 못함:
  //   3순위(3000대): 이름이 검색어로 '시작'      예) "건설○○"
  //   2순위(2000대): 이름에 검색어 '포함'(시작X)  예) "○○건설○○"
  //   1순위(0):      이름에 검색어 없음(관련 업종) — 카카오 정확도 순서 유지
  let base;
  if(n.startsWith(q)) base=3000;
  else if(n.includes(q)) base=2000;
  else return 0;
  let s=base;                                                       // 티어 내 미세 정렬(같은 티어 안에서만 작동)
  if(n===q) s+=300;                                                 // 완전 일치 최상
  if(n===q+'역') s+=250;                                            // '강남' → '강남역'
  if(p.category_group_code==='SW8') s+=120;                         // 지하철역 소폭 가산
  if(/(특별시|광역시|시|구|군|읍|면|동|리|가)$/.test(n)) s+=80;      // 행정구역명 소폭 가산
  return s;
}
// ── 공용 카카오 keywordSearch 설정/정렬 ──
// 위치 편향(location/radius)을 아예 넘기지 않아 '전국' 정확도순으로 검색한다.
//   - location bias를 주면 특정 가게명("청송산오징어")이 내 주변에 없을 때 결과가 통째로 밀려 안 나옴 → 제거.
//   - 현재 위치 반영은 결과를 '버리지 않고' 정렬 단계(_filterPlaces의 거리 보조정렬)에서만 한다.
function _placeSearchOpts(){
  const o={size:15};
  if(window.kakao&&kakao.maps&&kakao.maps.services){
    o.sort=kakao.maps.services.SortBy.ACCURACY;   // 전국 정확도순(위치 편향 없음)
  }
  return o;
}
// ── 공용 필터/정렬 ──
// 이름(place_name)에 검색어가 들어간 장소만 통과. 주소에만 검색어가 있는 곳(논현동의 소래습지생태공원 등)은 제외.
// 통과한 결과는 _placeScore로 정렬 → '검색어로 시작' 우선, 그 다음 '포함'.
//   - contains=false(글쓰기): '시작'하는 구체적 장소만 (넓은 동네 배제)
//   - contains=true(홈 피드): '포함'까지 모두 보여주되, 시작하는 것을 위로 (네이버지도처럼 결과 풍부하게)
function _filterPlaces(data,q,contains){
  const qc=(q||'').replace(/\s/g,'');
  if(!qc) return [];
  const hit = contains
    ? p=>(p.place_name||'').replace(/\s/g,'').includes(qc)
    : p=>(p.place_name||'').replace(/\s/g,'').startsWith(qc);
  return data.filter(hit).sort((a,b)=>{
    const ds=_placeScore(b,qc)-_placeScore(a,qc);   // 1차: 시작>포함 관련도
    if(ds) return ds;
    if(LOC){                                          // 2차: 같은 관련도면 현재 위치에서 가까운 것 우선(멀어도 제외 X)
      return dist(LOC.lat,LOC.lng,Number(a.y),Number(a.x)) - dist(LOC.lat,LOC.lng,Number(b.y),Number(b.x));
    }
    return 0;
  });
}
// 여러 페이지를 모아 결과를 충분히 확보(중복 id 제거). 카카오는 페이지당 최대 15개.
function _keywordSearchAll(ps,q,maxPages,done){
  const acc=[], seen={};
  ps.keywordSearch(q,function(data,status,pagination){
    if(status===kakao.maps.services.Status.OK && data){
      data.forEach(p=>{ if(!seen[p.id]){ seen[p.id]=1; acc.push(p); } });
    }
    if(status===kakao.maps.services.Status.OK && pagination && pagination.hasNextPage && pagination.current<maxPages){
      pagination.nextPage();   // 같은 콜백으로 다음 페이지 누적
    } else {
      // [디버그] 카카오가 실제로 어떤 장소들을 돌려줬는지 확인(예: "청송산" → "청송산오징어" 포함 여부)
      try{ console.log('[검색] "%s" 카카오 원본 %d건:', q, acc.length, acc.map(p=>p.place_name)); }catch(e){}
      done(acc, acc.length ? kakao.maps.services.Status.OK : status);
    }
  },_placeSearchOpts());
}
// 행정구역 접미사(동/가/읍/면/리/구/시/군) — '동네' 항목 판별용
const _REGION_SUFFIX=/(동|가|읍|면|리|구|시|군)$/;
// [홈 피드 전용] 검색 결과들의 지번주소에서 '검색어로 시작하는 행정구역명'을 대표 동네로 뽑는다.
//   - "논현" → 결과 주소들의 "…강남구 논현동…"에서 "논현동" 추출
//   - 대표 동네 좌표 = 그 동네에 속한 결과들의 중심(둘러보기 지도 이동용)
// 별도 비동기 호출 없이 keywordSearch 결과만으로 자족적으로 계산.
function _regionItem(data,q){
  const qc=(q||'').replace(/\s/g,'');
  if(!qc) return null;
  const cnt={}, pts={};
  data.forEach(p=>{
    (p.address_name||'').split(/\s+/).forEach(raw=>{
      const t=raw.replace(/[0-9\-~]+$/,'');   // 끝 번지 제거
      if(t.length>=2 && t.startsWith(qc) && _REGION_SUFFIX.test(t)){
        cnt[t]=(cnt[t]||0)+1;
        (pts[t]=pts[t]||[]).push([Number(p.y),Number(p.x)]);
      }
    });
  });
  let best=null,bn=0;
  for(const t in cnt){ if(cnt[t]>bn){ bn=cnt[t]; best=t; } }
  if(!best) return null;
  const ps=pts[best].filter(a=>isFinite(a[0])&&isFinite(a[1]));
  if(!ps.length) return null;
  const lat=ps.reduce((s,a)=>s+a[0],0)/ps.length, lng=ps.reduce((s,a)=>s+a[1],0)/ps.length;
  return {name:best, lat, lng};
}

// ── 장소 정보 하단 시트(검색으로 찾은 장소) ──
// 정보창은 화면에 하나(#placeInfoSheet)뿐이라 겹치지 않고, 마커를 탭할 때마다 내용을 새로 갈아끼운다.
// 마커 탭은 '레지스트리 id'로 정확한 장소 객체를 되찾으므로, 결과 종류(음식점/아파트/건물/지역)와
// 무관하게 항상 정보창이 뜬다(전화·카테고리·사진 등 일부 필드가 없어도 있는 정보만 표시).
let _homeSearchPlace=null, _homeSearchMarker=null, _lpSearchPlace=null;
let _placeReg={}, _placeRegN=0, _activePlace=null, _activePlaceCtx='home', _lpPlaceRid=null;
function _regPlace(p){ const id='plc'+(++_placeRegN); _placeReg[id]=p; return id; }
function _placeCategory(p){
  // category_group_name(대분류: 카페/음식점/지하철역 등) 우선, 없으면 category_name 마지막 단계
  const g=(p.category_group_name||'').trim();
  if(g) return g;
  const c=(p.category_name||'').split('>').pop().trim();
  return c;
}
function _placeLatLng(p){ return {lat:+p.y, lng:+p.x}; }
// 카카오 장소 결과 → openPlaceCard용 데이터
function _kakaoToPlaceData(p){
  return {name:p.place_name, lat:+p.y, lng:+p.x, placeId:p.id||null, cat:_placeCategory(p),
    address:p.road_address_name||p.address_name||'', url:p.place_url||null};
}
// 마커 탭 공용 진입점 — rid로 등록된 장소를 상세로 표시.
//   home(검색/지도 마커) → 리치 상세(화면 A) / lp(위치 선택기) → 위치 확정용 시트 유지
function openPlaceInfo(rid, ctx){
  const p=_placeReg[rid]; if(!p) return;
  if((ctx||'home')==='lp'){ showPlaceInfo(p,'lp'); return; }
  openPlaceCard(_kakaoToPlaceData(p));
}
// 장소 객체로 정보창 표시(항상 이전 내용을 완전히 갈아끼움 → 겹침/잔상 없음).
function showPlaceInfo(p, ctx){
  if(!p) return;
  ctx=ctx||'home';
  _activePlace=p; _activePlaceCtx=ctx;
  const ll=_placeLatLng(p);
  document.getElementById('pisName').textContent=p.place_name||'선택한 장소';
  // 카테고리(업종) — 없으면 숨김
  const cat=_placeCategory(p);
  const catRow=document.getElementById('pisCatRow');
  if(cat){ document.getElementById('pisCat').textContent=cat; catRow.style.display='block'; }
  else catRow.style.display='none';
  // 주소 — 없으면 숨김
  const addr=p.road_address_name||p.address_name||'';
  const addrRow=document.getElementById('pisAddrRow');
  if(addr){ document.getElementById('pisAddr').textContent=addr; addrRow.style.display='flex'; }
  else addrRow.style.display='none';
  // 전화 — 없으면 숨김
  const tel=(p.phone||'').trim();
  const telRow=document.getElementById('pisTelRow');
  if(tel){ document.getElementById('pisTel').textContent=tel; telRow.style.display='flex'; }
  else telRow.style.display='none';
  // 거리(내 위치 기준) — 좌표가 있으면 표시
  const distRow=document.getElementById('pisDistRow');
  if(LOC && _validLatLng(ll.lat,ll.lng)){
    document.getElementById('pisDist').textContent='내 위치에서 '+fmtDist(Math.round(dist(LOC.lat,LOC.lng,ll.lat,ll.lng)));
    distRow.style.display='flex';
  } else distRow.style.display='none';
  // 액션 버튼(컨텍스트별)
  const acts=document.getElementById('pisActs');
  const kakaoLink=p.place_url?`<a class="pis-ghost" href="${esc(p.place_url)}" target="_blank" rel="noopener">카카오맵</a>`:'';
  const saved=isPlaceSaved({placeId:p.id||null, lat:ll.lat, lng:ll.lng, name:p.place_name});
  const bmBtn=`<button class="pis-ghost bm-place${saved?' saved':''}" onclick="placeInfoBookmark()">${IC_PM}<span>${saved?'핀마크됨':'핀마크'}</span></button>`;
  acts.innerHTML = (ctx==='lp')
    ? `<button class="pis-primary" onclick="setLpPlaceAsLoc()">✓ 이 위치로 설정</button>${kakaoLink}`
    : `<button class="pis-primary" onclick="writeAtActivePlace()">🖊 여기에 글쓰기</button>${bmBtn}${kakaoLink}`;
  // 이 장소에 남겨진 게시물(핀스팟 리뷰)
  document.getElementById('pisPosts').innerHTML=_placePostsHtml(p.id||null, ll.lat, ll.lng, p.place_name);
  const sheet=document.getElementById('placeInfoSheet');
  sheet.scrollTop=0;
  sheet.classList.add('on');
}
function closePlaceInfo(){ const s=document.getElementById('placeInfoSheet'); if(s) s.classList.remove('on'); }
// 장소 정보 시트에서 🔖 저장/해제 — 검색 장소·홈 검색 결과 공용(같은 시트를 씀)
function placeInfoBookmark(){
  const p=_activePlace; if(!p) return;
  const ll=_placeLatLng(p);
  togglePlaceSave({placeId:p.id||null, lat:ll.lat, lng:ll.lng, name:p.place_name||'저장한 장소', cat:_placeCategory(p)});
  showPlaceInfo(_activePlace, _activePlaceCtx);   // 버튼 상태 즉시 반영
}
// 장소 이름 정규화 — 공백·대소문자 차이를 무시("부평 문화의거리"="부평문화의거리").
function _normPlaceName(s){ return (s||'').replace(/\s+/g,'').toLowerCase(); }
// 게시물·체크인에서 '정규화 이름 → place_id' 매핑을 학습.
//   place_id 없는 옛 글도 같은 이름의 place_id 있는 글과 '같은 장소'로 이어붙이기 위함
//   (핫플레이스 묶기(_computeHotPlaces)와 동일한 발상을 상세 시트에도 적용).
function _nameToPidMap(){
  const map={};
  const learn=(o)=>{ if(!o||!o.placeId) return; const n=_normPlaceName(o.place); if(n && !map[n]) map[n]=o.placeId; };
  S.posts().forEach(learn);
  (S.g('checkins',[])||[]).forEach(learn);
  return map;
}
// 게시물이 이 장소에 속하는지 판정 — place_id 우선, 없으면 이름(공백·대소문자 무시)/좌표로 보조.
//   • 양쪽 place_id 있음 → place_id 일치일 때만(다른 place_id면 근처여도 제외)
//   • 한쪽만 place_id → 정규화 이름 일치 또는 ~150m 근접
//   • 둘 다 없음 → 정규화 이름 일치 또는 ~150m 근접
//   qPid/pPid는 원본 place_id가 없으면 '이름→place_id' 학습으로 보강한 값.
// 이렇게 해야 저장·검색·지도 어디서 열든 "같은 장소=같은 게시물"로 통일된다.
function _postMatchesPlace(p, qPid, lat, lng, qName, nMap){
  const pName=_normPlaceName(p.place);
  const pPid = p.placeId || (pName && nMap && nMap[pName]) || null;
  const nearOk = _validLatLng(lat,lng) && _validLatLng(p.lat,p.lng) && dist(lat,lng,p.lat,p.lng)<=150;
  const nameOk = !!qName && pName===qName;
  if(qPid && pPid) return qPid===pPid;   // 둘 다 pid → 일치할 때만
  return nameOk || nearOk;               // 한쪽만/둘 다 없음 → 이름·근접 보조
}
// 이 장소에 속한 게시물 배열(정렬 전) — place_id 우선, 이름/좌표 보조. 정렬은 호출부에서.
//   장소 상세 시트(_placePostsHtml)·이벤트 상세(renderEvtStories)가 '같은 매칭 규칙'을 쓰도록 공용화.
function _placeMatchedPosts(placeId, lat, lng, name){
  const now=Date.now(), qName=_normPlaceName(name), nMap=_nameToPidMap();
  const qPid = placeId || (qName && nMap[qName]) || null;   // 이름만 있는 저장 장소도 place_id로 승격
  return S.posts().filter(p=> !p.area
      && !(p.kind==='moment' && (now-p.ts)>DAY)
      && _postMatchesPlace(p, qPid, lat, lng, qName, nMap));
}
// 장소에 남겨진 핀/모먼트 목록 — 네이버 장소 리뷰처럼 정보창 하단에 표시(place_id 기준 통일).
function _placePostsHtml(placeId, lat, lng, name){
  const near=_placeMatchedPosts(placeId, lat, lng, name).sort((a,b)=>b.ts-a.ts).slice(0,20);
  if(!near.length){
    return `<div class="pis-posts-empty">
      <div class="pe-ico">✍️</div>
      <h5>아직 이곳에 남겨진 글이 없어요</h5>
      <p>이 장소의 첫 번째 핀스팟이 되어보세요</p>
      <button class="pe-write" onclick="writeAtActivePlace()">📍 여기에 글쓰기</button>
    </div>`;
  }
  const items=near.map(p=>{
    const imgs=_postImgs(p);
    const th=imgs.length?`<img class="pis-post-th" src="${imgs[0]}" alt="">`
      :`<div class="pis-post-emo">${p.kind==='moment'?'⚡':'📌'}</div>`;
    const kind = p.kind==='moment'
      ? `<span class="pis-post-kind mmt">모먼트</span>`
      : `<span class="pis-post-kind pin">핀</span>`;
    return `<div class="pis-post" onclick="closePlaceInfo();openDetail('${p.id}')">
      ${th}
      <div class="pis-post-main">
        <div class="pis-post-top">${kind}<span>${esc(p.uname||'익명')}</span><span>·</span><span>${fmtTime(p.ts)}</span></div>
        <div class="pis-post-txt">${esc(p.txt||'(사진)')}</div>
      </div>
    </div>`;
  }).join('');
  return `<div class="pis-posts-hdr">📍 이곳의 핀스팟 <span class="ppn">${near.length}</span></div>${items}`;
}
// 활성 장소 위치로 글쓰기 시작(홈 정보창 버튼 · 빈 상태 버튼 · 작성 선택기 빈 상태 공용).
function writeAtActivePlace(){
  const p=_activePlace; if(!p) return;
  const ll=_placeLatLng(p), ctx=_activePlaceCtx, nm=p.place_name||null;
  closePlaceInfo();
  if(ctx==='lp' && typeof _lpDone==='function') _lpDone();
  goTab('post'); postScope='spot';
  postLoc={lat:ll.lat, lng:ll.lng, name:nm, placeId:p.id||null};   // 검색으로 고른 장소 → place_id 저장
  updateLocTxt();
  toast((nm||'선택한 장소')+' 위치로 글쓰기');
}
// 작성 위치 선택기: 이 장소를 글 위치로 확정
function setLpPlaceAsLoc(){
  const p=_activePlace; if(!p) return;
  const ll=_placeLatLng(p);
  closePlaceInfo();
  placeLPPin(ll.lat, ll.lng, true, p.place_name||null, p.id||null);   // lpSelected 설정(place_id 포함) + 지도 이동
  confirmLocPick();
}
// ── 최근 검색어 ──────────────────────────────────────────────
function _recentSearches(){ return S.g('recentSearches',[]); }
// 검색 실행 시 호출 — 같은 검색어는 위로, 최대 8개 유지
function _addRecentSearch(q){
  q=(q||'').trim(); if(!q) return;
  let list=_recentSearches().filter(x=>x!==q);
  list.unshift(q);
  S.s('recentSearches', list.slice(0,8));
}
// 검색창 결과 영역에 최근 검색어 목록을 표시. 항목 있으면 true.
function _showRecentSearches(){
  const box=document.getElementById('homeMapResults'); if(!box) return false;
  const list=_recentSearches();
  if(!list.length){ box.style.display='none'; return false; }
  box.innerHTML=`<div class="hmr-recent-hdr"><span>최근 검색어</span><button class="hmr-recent-clear" onclick="_clearRecentSearches(event)">전체 삭제</button></div>`
    + list.map((q,i)=>`
    <div class="hmr-item hmr-recent" onclick="_runRecentSearch(${i})">
      <span class="hmr-ico hmr-recent-ico">🕘</span>
      <div class="hmr-txt"><div class="hmr-name">${esc(q)}</div></div>
      <button class="hmr-del" onclick="_delRecentSearch(${i},event)" aria-label="삭제">✕</button>
    </div>`).join('');
  box.style.display='block';
  return true;
}
function _runRecentSearch(i){
  const q=_recentSearches()[i]; if(q==null) return;
  const inp=document.getElementById('hmsInp');
  if(inp){ inp.value=q; document.getElementById('hmsClear').style.display='flex'; }
  homeSearchPlace(true);   // 엔터처럼 바로 검색
}
function _delRecentSearch(i,ev){
  if(ev) ev.stopPropagation();
  const list=_recentSearches(); list.splice(i,1); S.s('recentSearches',list);
  _showRecentSearches();   // 다시 그림(비면 자동 숨김)
}
function _clearRecentSearches(ev){
  if(ev) ev.stopPropagation();
  S.s('recentSearches',[]);
  const box=document.getElementById('homeMapResults'); if(box) box.style.display='none';
}
// 검색창 포커스 — 입력 전(빈 값)이면 최근 검색어를 보여준다
function onHomeSearchFocus(){
  const inp=document.getElementById('hmsInp');
  if(inp && !inp.value.trim()) _showRecentSearches();
}
// 입력 중에는 디바운스로 미리보기 목록, 엔터는 첫 결과로 바로 이동
function onHomeSearchInput(v){
  document.getElementById('hmsClear').style.display=v?'flex':'none';
  clearTimeout(_homeSearchDebounce);
  if(!v.trim()){ _showRecentSearches(); return; }   // 지우면 최근 검색어로 복귀
  _homeSearchDebounce=setTimeout(()=>homeSearchPlace(false), 300);
}
// goFirst=true 이면 결과가 오면 첫 번째 위치로 즉시 이동(엔터)
function homeSearchPlace(goFirst){
  _whenKakao(function(){
    const box=document.getElementById('homeMapResults');
    if(typeof kakao.maps.services==='undefined'){
      box.innerHTML='<div class="hmr-empty">장소 검색을 사용할 수 없어요</div>'; box.style.display='block'; return;
    }
    const q=document.getElementById('hmsInp').value.trim();
    if(!q){ box.style.display='none'; return; }
    const ps=new kakao.maps.services.Places();
    // 여러 페이지를 모아 결과를 충분히 확보(네이버지도처럼 풍부하게)
    _keywordSearchAll(ps,q,3,function(data,status){
      const ok = status===kakao.maps.services.Status.OK && data.length;
      // 이름에 검색어 '포함'까지 모두 표시(시작하는 것 우선 정렬), [홈 전용] 대표 동네 1개를 맨 위에
      _homePlaceResults = ok ? _filterPlaces(data,q,true).slice(0,20) : [];
      _homeRegion = ok ? _regionItem(data,q) : null;
      try{ console.log('[홈검색] "%s" 표시 %d건:', q, _homePlaceResults.length, _homePlaceResults.map(p=>p.place_name)); }catch(e){}
      if(!_homePlaceResults.length && !_homeRegion){
        box.innerHTML='<div class="hmr-empty">검색 결과가 없어요</div>'; box.style.display='block'; return;
      }
      if(goFirst){   // 엔터 → 동네가 있으면 동네 둘러보기, 없으면 첫 장소로
        if(_homeRegion) goToHomeRegion(); else goToHomePlace(0);
        return;
      }
      const region = _homeRegion
        ? `<div class="hmr-item hmr-region" onclick="goToHomeRegion()">
             <span class="hmr-ico region">${uiIcon(P_MEGA,16)}</span>
             <div class="hmr-txt"><div class="hmr-name">${esc(_homeRegion.name)} <span class="hmr-dong">동네</span></div><div class="hmr-addr">이 동네 게시물 둘러보기</div></div>
           </div>` : '';
      box.innerHTML = region + _homePlaceResults.map((p,i)=>{
        const cat=_placeCategory(p);
        return `<div class="hmr-item" onclick="goToHomePlace(${i})">
          <span class="hmr-ico">📍</span>
          <div class="hmr-txt"><div class="hmr-name">${esc(p.place_name)}${cat?` <span class="hmr-cat">${esc(cat)}</span>`:''}</div><div class="hmr-addr">${esc(p.road_address_name||p.address_name||'')}</div></div>
        </div>`;
      }).join('');
      box.style.display='block';
    },_placeSearchOpts());
  });
}
// 검색 결과 선택 → 이 위치를 활성 기준(FEED_LOC)으로 삼아 지도/피드/전체보기/반경 모두 여기 기준으로
function goToHomePlace(i){
  const p=_homePlaceResults[i]; if(!p) return;
  const lat=Number(p.y), lng=Number(p.x);
  document.getElementById('homeMapResults').style.display='none';
  const inp=document.getElementById('hmsInp'); if(inp){ _addRecentSearch(inp.value); inp.blur(); }
  // 활성 기준 위치 갱신 → 이후 거리 필터(setRadius)도 GPS가 아닌 이 위치를 유지
  _feedFocus=null;
  FEED_LOC={lat,lng,label:p.place_name};
  renderFeed();            // 피드 목록/위치바 + 홈 지도 원·핀 + rankEvents(전체보기 동기화)
  if(mapReady) refreshMapPins();
  if(!homeMapExpanded) expandHomeMap();
  _homeSearchPlace=p;
  const rid=_regPlace(p);   // 마커 탭 시 이 장소를 정확히 되찾기 위한 등록 id
  _whenKakao(function(){
    if(!homeMapObj) return;
    homeMapObj.setLevel(_radiusToLevel(RADIUS));
    homeMapObj.panTo(kll(lat,lng));
    // 검색 장소를 돋보기 마커로 표시(탭하면 정보창). refreshHomeMapPins가 지우지 않도록 별도 보관.
    if(_homeSearchMarker){ _homeSearchMarker.setMap(null); _homeSearchMarker=null; }
    _homeSearchMarker=_placePin(homeMapObj,lat,lng,'search',{onclick:`openPlaceInfo('${rid}','home')`},8);
    openPlaceCard(_kakaoToPlaceData(p));   // 선택 즉시 리치 상세(화면 A) — 가볼 만한 곳과 동일
  });
}
// [홈 전용] '동네' 항목 선택 → 핀을 찍지 않고 지도를 그 동네로 이동, 그 동네 게시물 둘러보기 모드
function goToHomeRegion(){
  const r=_homeRegion; if(!r) return;
  document.getElementById('homeMapResults').style.display='none';
  const inp=document.getElementById('hmsInp'); if(inp){ _addRecentSearch(inp.value); inp.blur(); }
  _clearHomeSearchMarker();          // 동네 모드는 장소 핀/정보창 없음
  _feedFocus=null;
  FEED_LOC={lat:r.lat, lng:r.lng, label:r.name};
  renderFeed();                      // 피드/위치바/지도 원·핀을 이 동네 기준으로
  if(mapReady) refreshMapPins();
  if(!homeMapExpanded) expandHomeMap();
  _whenKakao(function(){
    if(!homeMapObj) return;
    homeMapObj.setLevel(_radiusToLevel(RADIUS));
    homeMapObj.panTo(kll(r.lat,r.lng));
  });
  toast(r.name+' 둘러보기');
}
function clearHomeSearch(){
  const inp=document.getElementById('hmsInp');
  if(inp) inp.value='';
  document.getElementById('hmsClear').style.display='none';
  document.getElementById('homeMapResults').style.display='none';
  _homeRegion=null;
  _clearHomeSearchMarker();
}
// 검색 장소 마커/정보창 정리
function _clearHomeSearchMarker(){
  if(_homeSearchMarker){ _homeSearchMarker.setMap(null); _homeSearchMarker=null; }
  _homeSearchPlace=null;
  closePlaceInfo();
}
let _pendingDM=null, _pendingProf=null, _pendingWriteLoc=null;
function showOnMap(la,lo){
  // 현재 열려 있는 오버레이(모달/전체화면)를 기억해 숨긴 뒤 지도 탭으로 이동.
  // 히스토리에 'mapview' 상태를 쌓아, 뒤로가기 시 숨겨둔 화면을 그대로 복원한다(스택 파괴 X).
  const restore=[];
  document.querySelectorAll('.overlay.on').forEach(el=>restore.push({el,cls:'on'}));
  ['evtDetail','evtFull','userProf','chatView'].forEach(id=>{
    const el=document.getElementById(id);
    if(el && el.classList.contains('open')) restore.push({el,cls:'open'});
  });
  const prevTab=CURTAB;
  restore.forEach(o=>o.el.classList.remove(o.cls));   // 시각적으로만 숨김(히스토리 유지)
  goTab('map', false);                                 // 탭 히스토리는 mapview 항목이 관리
  _pushHistory({type:'mapview', restore, prevTab});
  setTimeout(()=>{
    if(mapObj){ mapObj.setCenter(kll(la,lo)); mapObj.setLevel(3); _pulseMapAt(la,lo); }
  },260);
}
// 지도에서 특정 좌표를 잠깐 강조(펄스 링)해서 어디인지 눈에 띄게 한다.
let _mapPulseOv=null, _mapPulseT=null;
function _pulseMapAt(la,lo){
  if(!mapObj) return;
  if(_mapPulseOv){ _mapPulseOv.setMap(null); _mapPulseOv=null; }
  clearTimeout(_mapPulseT);
  const el=document.createElement('div');
  el.className='map-pulse-ring';
  // zIndex를 마커보다 낮게(1) + clickable:false. 강조 링이 마커 위를 덮어 탭을 막지 않도록 한다.
  _mapPulseOv=new kakao.maps.CustomOverlay({
    position:kll(la,lo), content:el, map:mapObj, xAnchor:0.5, yAnchor:0.5, zIndex:1, clickable:false
  });
  // 카카오가 이 오버레이 전용으로 감싸는 래퍼 div가 클릭/탭을 가로채므로, 그 래퍼까지
  // pointer-events를 없애 아래 마커로 탭이 그대로 전달되게 한다(강조 상태에서도 바로 열림).
  const passThrough=()=>{ if(el.parentElement) el.parentElement.style.pointerEvents='none'; };
  requestAnimationFrame(passThrough); setTimeout(passThrough,80);
  _mapPulseT=setTimeout(()=>{ if(_mapPulseOv){ _mapPulseOv.setMap(null); _mapPulseOv=null; } },2600);
}

// ── MAP FEED PIN MODE ──────────────────────────
function toggleMapPinMode(){
  mapPinMode=!mapPinMode;
  document.getElementById('mapFeedPinBtn').classList.toggle('active',mapPinMode);
  document.getElementById('mapPinHint').style.display=mapPinMode?'block':'none';
  if(!mapPinMode){
    document.getElementById('mapPinPanel').style.display='none';
    mapFeedPinSelected=null;
  }
}

function onMapClickForFeedPin(mouseEvent){
  if(!mapPinMode) return;
  const lat=mouseEvent.latLng.getLat(), lng=mouseEvent.latLng.getLng();
  mapFeedPinSelected={lat,lng};
  const fpHtml=`<div style="position:relative;width:38px;height:48px">
    <div style="width:38px;height:38px;background:#F97316;border:3px solid white;border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-size:18px;box-shadow:0 4px 14px rgba(0,0,0,.35)">🏠</div>
    <div style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:12px solid #F97316"></div>
  </div>`;
  if(mapFeedPin){ mapFeedPin.setPosition(kll(lat,lng)); }
  else { mapFeedPin=kov(lat,lng,fpHtml,mapObj,0.5,1,4); }
  document.getElementById('mppCoord').textContent=`${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  document.getElementById('mapPinPanel').style.display='flex';
  document.getElementById('mapPinHint').style.display='none';
}

function cancelMapPin(){
  mapPinMode=false; mapFeedPinSelected=null;
  document.getElementById('mapFeedPinBtn').classList.remove('active');
  document.getElementById('mapPinPanel').style.display='none';
  document.getElementById('mapPinHint').style.display='none';
  if(!FEED_LOC&&mapFeedPin){ mapFeedPin.setMap(null); mapFeedPin=null; }
}

function confirmMapFeedPin(){
  if(!mapFeedPinSelected) return;
  const label=`${mapFeedPinSelected.lat.toFixed(3)}, ${mapFeedPinSelected.lng.toFixed(3)} 주변`;
  FEED_LOC={...mapFeedPinSelected,label};
  cancelMapPin();
  renderFeed();
  if(mapReady) refreshMapPins();
  toast('홈 피드가 선택 위치 기준으로 바뀌었어요');
  goTab('home');
}

function resetFeedLoc(){
  FEED_LOC=null;
  if(_radiusFeedMarker){ _radiusFeedMarker.setMap(null); _radiusFeedMarker=null; }
  if(radiusMapObj) updateRadiusCircle();
  renderFeed();
  if(mapReady) refreshMapPins();
  toast('내 위치 기준으로 돌아왔어요');
}

// ─── 홈 지도 손잡이(12-17 사용자 결정) ───
// 지도 맨 아래 가운데 손잡이를 위아래로 끌어 지도 크기를 직접 조절한다. 글을 내려도 지도는 저절로 접히지 않는다.
// 가장 작게 접어도 얇은 띠(MIN)로 남는다. 손잡이를 짧게 누르면 '작게 ↔ 기본 크기'로 오간다. 크기는 기기에 기억한다(S 'homeMapH').
const _GRIP_MIN=136, _GRIP_DEF=240;
// 손잡이가 달린 지도(12-21: 프로필 지도도 홈처럼 — 사용자 요청). 두 프로필은 같은 크기를 기억한다.
const _GRIPS={
  home:{wrap:'homeMapWrap', key:'homeMapH', def:_GRIP_DEF, map:()=>homeMapObj},
  prof:{wrap:'profMapWrap', key:'profMapH', def:252, map:()=>profMapObj},
  uprof:{wrap:'uprofMapWrap', key:'profMapH', def:252, map:()=>uprofMapObj},   // 두 프로필은 같은 크기(기본값도 같게 — 12-25 점검: 여기만 200이라 손잡이를 톡 하면 서로 다른 크기로 돌아갔다)
  // 검색 지역 피드·장소 화면 지도도 홈처럼(12-22 사용자). 검색 첫 화면은 지도가 화면 가득이라 높이를 css 변수(--gh)로만 준다.
  srch:{wrap:'srchMapWrap', key:'srchMapH', def:240, map:()=>srchMapObj, cssVar:true},
  place:{wrap:'placeMapWrap', key:'srchMapH', def:240, map:()=>placeMapObj, cssVar:true},
};
function _gripMax(){ const app=document.getElementById('app'); const h=app?app.clientHeight:700; return Math.max(_GRIP_DEF, h-56-68-150); }
function _gripApply(h, save, k){
  const G=_GRIPS[k||'home'], wrap=document.getElementById(G.wrap); if(!wrap) return;
  h=Math.round(Math.min(_gripMax(), Math.max(_GRIP_MIN, h)));
  if(G.cssVar) wrap.style.setProperty('--gh',h+'px'); else wrap.style.height=h+'px';
  wrap.classList.toggle('is-small', h<=_GRIP_MIN+8);
  if(save) S.s(G.key, h);
  return h;
}
const _gripX=w=>w.id==='srchMapWrap'&&document.getElementById('s-search').classList.contains('res')?44:0;   // 검색 결과 화면은 칸 줄(44)만큼 더 높다
function _gripRelayout(k){
  const m=_GRIPS[k||'home'].map(); if(!m) return;
  try{ const c=m.getCenter(); m.relayout(); if(c) m.setCenter(c); }catch(e){}
}
// 손잡이로 지도 크기를 바꾸는 동안·바꾼 뒤엔 보던 글에서 지도를 떼지 않는다(12-24 사용자: 수봉공원을 크게 보려고 지도를 늘렸더니
//  아래 글(청라)로 지도가 넘어갔다 — 지도가 커지며 보던 글이 지도 밑으로 들어가 '지금 보는 글'이 바뀌었던 것).
//  다음에 지도 밖(글 쪽)을 손으로 만지면 다시 보는 글을 따라간다.
let _gripHold=null;
// ◎(내 위치로)를 누른 뒤엔 홈 지도가 내 위치에 머문다(12-27 밤 점검 — 처음 누르면 지도가 내 위치가 아니라 내 주변 첫 글 자리로 가서
//  내 파란 점이 화면에 없었고, 한 번 더 눌러야 내 위치였다). 지도 밖(글 쪽)을 손으로 만지면 그때부터 다시 보는 글을 따라간다(손잡이와 같은 방식).
let _meHold=false;
function _meHoldOff(){ if(!_meHold) return; _meHold=false; try{ _homeActiveKey=null; }catch(_){ } }   // 다음에 글을 밀면 보던 글 자리로 다시 맞춘다
document.addEventListener('touchstart',e=>{ const t=e.target, c=s=>!!(t.closest&&t.closest(s));
  if(_gripHold && !c('.map-grip,[id$="MapWrap"],.home-map-wrap')) _gripHold=null;
  if(_meHold && !c('[id$="MapWrap"],.home-map-wrap,#mapOptPanel,.ui-ask')) _meHoldOff(); },{capture:true,passive:true});
document.addEventListener('wheel',e=>{ const t=e.target, c=s=>!!(t.closest&&t.closest(s));
  if(_gripHold && !c('[id$="MapWrap"],.home-map-wrap')) _gripHold=null;
  if(_meHold && !c('[id$="MapWrap"],.home-map-wrap,#mapOptPanel')) _meHoldOff(); },{capture:true,passive:true});
document.addEventListener('mousedown',e=>{ const t=e.target; if(_meHold && !(t.closest&&t.closest('[id$="MapWrap"],.home-map-wrap,#mapOptPanel,.ui-ask'))) _meHoldOff(); },{capture:true,passive:true});   // 마우스로 쓰는 화면에서도
function _gripInit(k){
  k=(typeof k==='string'&&_GRIPS[k])?k:'home';
  const G=_GRIPS[k], wrap=document.getElementById(G.wrap); if(!wrap || wrap.querySelector('.map-grip')) return;
  const g=document.createElement('button');
  g.type='button'; g.className='map-grip'; g.setAttribute('aria-label','지도 크기 조절'); g.innerHTML='<i></i>';
  wrap.appendChild(g);
  const saved=+S.g(G.key,0); if(saved) _gripApply(saved,false,k);
  let y0=0,h0=0,moved=false,raf=0,drag=false;
  g.addEventListener('pointerdown',e=>{ _gripHold=k; drag=true; moved=false; y0=e.clientY; h0=wrap.getBoundingClientRect().height-_gripX(wrap); wrap.classList.add('grip-drag'); try{ g.setPointerCapture(e.pointerId); }catch(_){ } e.preventDefault(); });
  g.addEventListener('pointermove',e=>{
    if(!drag) return;
    const dy=e.clientY-y0; if(Math.abs(dy)>4) moved=true; if(!moved) return;
    _gripApply(h0+dy,false,k);
    if(!raf) raf=requestAnimationFrame(()=>{ raf=0; _gripRelayout(k); });
  });
  const end=()=>{
    if(!drag) return; drag=false; wrap.classList.remove('grip-drag');
    if(moved){ _gripApply(wrap.getBoundingClientRect().height-_gripX(wrap),true,k); _gripRelayout(k); }
    else { const h=wrap.getBoundingClientRect().height-_gripX(wrap); _gripApply(h>_GRIP_MIN+8?_GRIP_MIN:G.def,true,k); setTimeout(()=>_gripRelayout(k),320); }
  };
  g.addEventListener('pointerup',end); g.addEventListener('pointercancel',end);
}
document.addEventListener('DOMContentLoaded',()=>['home','srch','place'].forEach(_gripInit));
if(document.readyState!=='loading') setTimeout(()=>['home','srch','place'].forEach(_gripInit),0);

