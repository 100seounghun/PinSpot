// ═══════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════
let ME = null, LOC = null, RADIUS = 1000, CURTAB = 'home';
let _gpsReal = false;   // LOC이 실제 GPS에서 온 값인지(데모 위치면 false) — 체크인 자격 판단용
// 지도 인기 게시물(반경 내 좋아요 상위) — 좌우 스와이프용
let _popularPins = [], _popActiveId = null;

// ── HISTORY / BACK BUTTON ──────────────────────
// _backStack mirrors the browser history entries pushed by this app.
// Each entry describes what to "undo" when that entry is popped.
// _poppingHistory prevents close functions from calling history.back()
// while a popstate is already being processed.
let _backStack = [], _poppingHistory = false;
function _pushHistory(entry){ _backStack.push(entry); history.pushState({depth:_backStack.length},''); if(entry.type==='homeSub' && typeof _placeOpen!=='undefined' && _placeOpen) _syncScr(); }
// 공통 내비게이션: 새 화면을 열 때 닫기 콜백과 함께 상태를 쌓으면, 뒤로가기(popstate)가
// 자동으로 그 콜백을 호출해 정확히 직전 상태로 돌아간다. (앞으로 추가되는 화면은 이걸 쓰면 됨)
function pushScreen(closeFn, meta){ _pushHistory(Object.assign({type:'screen', close:closeFn}, meta||{})); }
let mapObj = null, mapReady = false, activePid = null;
let mapMarkers = [], mapCircle = null;
let homeMapObj = null, homeMapReady = false, homeMapMarkers = [], homeMapCircle = null;
const HOUR = 3600000;                 // 1시간(ms)
const DAY = 86400000;                 // 24시간(ms) — 모먼트 만료 기준
let _feedFocus = null;                // {lat,lng} 설정 시 그 위치 반경 100m 게시물만(핀 탭)
let _homeClickT = null;               // 홈 지도 단일탭/더블탭 구분 타이머
let postKind = 'moment';              // 글쓰기 종류: 'moment'(24h 후 사라짐) | 'pin'(영구)
let postLoc = null; // null = use LOC, {lat,lng} = custom map selection
let lpMap = null, lpMarker = null, lpSelected = null, _lpResizeObs = null, _lpRelayoutRAF = 0;
let FEED_LOC = null; // null = use LOC, {lat,lng,label} = map pin
let _evtSrc = null;  // 축제 전체 후보(실데이터 로드 시 채워짐, null이면 데모 사용)
let _evtBaseKey = ''; // 배너를 마지막으로 정렬한 기준 위치 키(중복 재렌더 방지)
let mapPinMode = false, mapFeedPin = null, mapFeedPinSelected = null;
let profMapObj = null, profMapMarkers = [], _profActivePid = null, _profScrollSpyHandler = null, _profFitPts = [];

// ── Kakao Maps async ready system ──
let _kakaoReady = false, _kakaoBooting = false;
const _kakaoQ = [];
function _whenKakao(fn){ if(_kakaoReady) fn(); else _kakaoQ.push(fn); }

// 한 번만 켠다. 처음 화면의 [위치 직접 고르기]에서도 부른다(12-27 밤 점검 — 앱을 시작하기 전엔 카카오 찾기가 꺼져 있어 아무리 쳐도 '찾는 곳이 없어요'만 떴다).
//  지도 파일은 따로 받는다(index.html의 async) — 지도 회사 서버가 느려도 글은 먼저 보이고, 지도는 받는 대로 나타난다
//  (12-28 고장 수정 — 예전엔 그 파일을 다 받을 때까지 앱 전체가 흰 화면이었다).
let _kakaoWant = false, _kakaoWaitT = null;
function _bootKakao(){
  if(_kakaoReady || _kakaoBooting) return;
  _kakaoWant = true;
  if(typeof kakao === 'undefined'){
    if(window._kakaoErr) _showKakaoErr();
    else if(!_kakaoWaitT) _kakaoWaitT = setTimeout(()=>{ _kakaoWaitT=null; if(!_kakaoReady) _showKakaoErr(); }, 15000);   // 15초 넘게 안 오면 알린다(뒤늦게 오면 그때 저절로 뜬다)
    return;
  }
  try {
    _kakaoBooting = true;
    kakao.maps.load(function(){
      if(_kakaoReady || typeof kakao === 'undefined') return;   // 다시 받는 사이 옛 파일이 뒤늦게 온 것
      _kakaoReady = true; _kakaoBooting = false;
      clearTimeout(_kakaoWaitT); _kakaoWaitT = null;
      document.querySelectorAll('.kmap-err').forEach(e=>e.remove());
      _kakaoQ.forEach(fn=>{ try{fn();}catch(e){console.error('[PinSpot] kakaoQ 콜백 오류:',e);} });
      _kakaoQ.length = 0;
    });
    if(!_kakaoReady && !_kakaoWaitT) _kakaoWaitT = setTimeout(()=>{ _kakaoWaitT=null; if(!_kakaoReady){ _kakaoBooting=false; _showKakaoErr(); } }, 15000);   // 둘째 파일이 안 올 때
  } catch(e){
    _kakaoBooting = false; _showKakaoErr();
    console.error('[PinSpot] kakao.maps.load 오류:', e);
  }
}
function _kakaoLoaded(){ if(_kakaoWant) _bootKakao(); }
function _kakaoLoadFail(){ if(_kakaoWant && !_kakaoReady) _showKakaoErr(); }
// 지도를 못 받았을 때 — 지도 자리에 안내 한 줄, 누르면 다시 받는다. 인터넷이 돌아오면 저절로 다시 받는다.
function _kakaoRetry(){
  if(_kakaoReady) return;
  document.querySelectorAll('.kmap-err').forEach(e=>e.remove());
  clearTimeout(_kakaoWaitT); _kakaoWaitT=null; _kakaoBooting=false;
  const old=document.querySelector('script[src*="dapi.kakao.com/v2/maps/sdk.js"]');
  if(!old) return;
  window._kakaoErr=null; try{ delete window.kakao; }catch(e){}
  const n=document.createElement('script'); n.src=old.getAttribute('src').replace(/&_r=\d+/,'')+'&_r='+Date.now();
  n.onload=()=>{ window._kakaoErr=null; _kakaoLoaded(); };
  n.onerror=()=>{ window._kakaoErr='load'; _kakaoLoadFail(); };
  old.replaceWith(n); _bootKakao();
}
window.addEventListener('online',()=>{ if(_kakaoWant && !_kakaoReady) _kakaoRetry(); });
function _showKakaoErr(){
  ['homeMap','srchMap','placeMap','postMap','locPickMap','profMapEl','uprofMapEl'].forEach(function(id){
    const el = document.getElementById(id);
    if(!el || el.querySelector('.kmap-err')) return;
    const div = document.createElement('div');
    div.className = 'kmap-err';
    div.style.cssText = 'background:var(--soft,#EFEFF1);pointer-events:auto;cursor:pointer;gap:4px;z-index:1';
    div.innerHTML = '<div style="font-size:14px;font-weight:700;color:var(--text,#17171A)">지도를 불러오지 못했어요</div>'
      +'<div style="font-size:13px;color:var(--text2,#6B6B73)">눌러서 다시 불러오기</div>';
    div.onclick = ev=>{ ev.stopPropagation(); _kakaoRetry(); };
    if(getComputedStyle(el).position==='static') el.style.position='relative';
    el.appendChild(div);
  });
}

const COLORS = ['c0','c1','c2','c3','c4','c5','c6','c7'];

// 견본 축제 — 실제 축제 자료(한국관광공사)를 못 받을 때와 미리보기에서만 쓰인다. loadFestivals()가 성공하면 실제 자료로 바뀐다.
//  (12-27 밤 새로 만듦 — 예전엔 한겨울에도 '서울 장미축제·봄 행사'가 나왔고, 넷 다 '곧 시작'뿐이라 '하는 중·오늘 마지막 날' 표기를 볼 수 없었다)
//  · 철에 맞는 이름(겨울·봄·여름·가을) 넷
//  · 상태를 하나씩: ev1 = 하는 중(종료 D-4) · ev2 = 오늘 마지막 날 · ev3 = 곧 시작(D-3) · ev4 = 3주 뒤(D-21)
//  · '내 주변 축제' 하나(evn)는 내 위치를 안 뒤에 견본 쪽(js/10-demo.js의 _demoNearFest)이 넣는다
const _FEST_SEASONS=[
  [ {title:'청계천 겨울 빛 축제',place:'청계광장 일대',lat:37.5692,lng:126.9784,emoji:'✨',desc:'청계천 물길을 따라 빛 조형물이 이어지고, 주말 저녁에는 거리 공연과 먹거리 장터가 열려요.'},
    {title:'서울광장 스케이트 축제',place:'서울광장',lat:37.5657,lng:126.9769,emoji:'⛸️',desc:'광장 한가운데 스케이트장이 열리고, 둘레에는 따뜻한 간식 가게와 쉼터가 있어요.'},
    {title:'하늘공원 해맞이 축제',place:'하늘공원',lat:37.5683,lng:126.8853,emoji:'🌅',desc:'억새밭 언덕에서 해 뜨는 모습을 함께 보고 소원을 적어 걸어요. 따뜻한 차를 나눠 줘요.'},
    {title:'한강 눈썰매 축제',place:'여의도 한강공원',lat:37.5284,lng:126.9340,emoji:'🛷',desc:'강변 언덕에 눈썰매장이 열리고 빙어 잡기·군고구마 가게가 함께 열려요.'} ],
  [ {title:'서울 장미축제',place:'중랑장미공원',lat:37.5960,lng:127.0845,emoji:'🌹',desc:'중랑천 둑길을 따라 장미 터널이 이어져요. 밤에는 조명이 켜지고 주말에는 장터와 거리 공연이 열려요.'},
    {title:'여의도 봄꽃축제',place:'여의서로 벚꽃길',lat:37.5288,lng:126.9182,emoji:'🌸',desc:'국회 뒤 벚꽃길이 차 없는 거리가 돼요. 낮에는 꽃길 산책, 밤에는 조명 아래 공연이 열려요.'},
    {title:'석촌호수 벚꽃축제',place:'석촌호수',lat:37.5110,lng:127.1005,emoji:'🌸',desc:'호수 둘레길에 벚꽃이 피고 물 위 무대에서 저녁 공연이 열려요.'},
    {title:'북촌 문화제',place:'북촌한옥마을',lat:37.5838,lng:126.9836,emoji:'🏯',desc:'한옥 골목에서 한복 입어 보기·전통 공예·국악 공연을 즐길 수 있어요.'} ],
  [ {title:'한강 여름 축제',place:'여의도 한강공원',lat:37.5284,lng:126.9340,emoji:'🌊',desc:'강변 물놀이장과 수상 놀이가 열리고, 해가 지면 잔디밭에서 영화와 공연을 봐요.'},
    {title:'반포 달빛 야시장',place:'반포한강공원',lat:37.5106,lng:126.9960,emoji:'🌙',desc:'달빛 분수 옆에 먹거리 트럭과 손작업 가게가 줄지어 서요. 금·토 저녁에 열려요.'},
    {title:'강남 페스티벌',place:'강남대로 일대',lat:37.4979,lng:127.0276,emoji:'🎉',desc:'강남대로가 차 없는 거리가 되어 공연·먹거리 트럭·거리 전시가 이틀 동안 이어져요.'},
    {title:'올림픽공원 물놀이 축제',place:'올림픽공원',lat:37.5207,lng:127.1213,emoji:'💦',desc:'잔디 광장에 큰 물놀이장이 생기고 저녁에는 야외 공연이 열려요.'} ],
  [ {title:'하늘공원 억새축제',place:'하늘공원',lat:37.5683,lng:126.8853,emoji:'🌾',desc:'억새밭 사이 산책길이 밤 10시까지 열리고, 해 질 녘 조명과 사진 자리가 마련돼요.'},
    {title:'한강 불꽃축제',place:'여의도 한강공원',lat:37.5284,lng:126.9340,emoji:'🎆',desc:'한강 위로 불꽃을 쏘아 올려요. 낮부터 공연이 이어지고 자리는 일찍 잡아야 해요.'},
    {title:'정동길 가을 축제',place:'덕수궁 돌담길',lat:37.5658,lng:126.9751,emoji:'🍂',desc:'은행잎이 물든 돌담길에서 거리 공연과 손작업 장터, 밤 산책 해설이 열려요.'},
    {title:'북촌 문화제',place:'북촌한옥마을',lat:37.5838,lng:126.9836,emoji:'🏯',desc:'한옥 골목에서 한복 입어 보기·전통 공예·국악 공연을 즐길 수 있어요.'} ]
];
let EVENTS = (function(){
  const mo=new Date().getMonth()+1, season=(mo===12||mo<=2)?0:(mo<=5?1:(mo<=8?2:3));
  const plan=[{id:'ev1',dday:-3,len:8},{id:'ev2',dday:-2,len:3},{id:'ev3',dday:3,len:3},{id:'ev4',dday:21,len:2}];   // 시작까지 며칠 · 며칠 동안
  const grads=['linear-gradient(135deg,#F43F5E,#E11D48)','linear-gradient(135deg,#F97316,#EA580C)','linear-gradient(135deg,#6366F1,#4F46E5)','linear-gradient(135deg,#0EA5E9,#0284C7)'];
  const t0=new Date(); t0.setHours(0,0,0,0);
  const ymd=d=>''+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'), md=d=>(d.getMonth()+1)+'.'+d.getDate();
  return _FEST_SEASONS[season].map((f,i)=>{ const pl=plan[i], s=new Date(t0.getTime()+pl.dday*864e5), x=new Date(s.getTime()+(pl.len-1)*864e5);
    return Object.assign({id:pl.id, dday:pl.dday, ongoing:pl.dday<=0, sd:ymd(s), ed:ymd(x), date:pl.len>1?`${md(s)} – ${md(x)}`:md(s), grad:grads[i], _demo:1}, f); });
})();
// 데모 축제 원본(변하지 않는 전체 후보). rankEvents가 반경 필터로 EVENTS를 줄여도,
// 반경을 다시 넓혔을 때 후보가 사라지지 않도록 항상 이 원본에서 다시 계산한다.
const _EVENTS_DEMO = EVENTS.slice();
const RADIUS_OPTS = [
  // 12-17 사용자 결정: 100m(지금 이 자리) / 1km(걸어갈 거리) / 10km(일부러 갈 만한 곳) 세 개. 500m·3km는 역할이 겹쳐 뺐다.
  {v:100,   l:'100m', d:'내 바로 근처'},
  {v:1000,  l:'1km',  d:'도보 15분 이내', def:true},
  {v:10000, l:'10km', d:'차로 20분 이내'},
  {v:30000, l:'30km', d:'옆 도시까지'},   // 12-27 사용자: 30km 추가 + 그 옆 '직접'(숫자로 넣기) — 홈·검색 지역 피드·설정이 모두 같은 다섯 칸
];
const RADIUS_MIN=100, RADIUS_MAX=50000;   // '직접'으로 넣을 수 있는 범위(100m~50km)
const FEST_NEAR_M = 10000;   // '내 주변 축제'로 치는 거리(반경 설정과 상관없이 고정)

