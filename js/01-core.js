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
let _kakaoReady = false;
const _kakaoQ = [];
function _whenKakao(fn){ if(_kakaoReady) fn(); else _kakaoQ.push(fn); }

function _bootKakao(){
  if(typeof kakao === 'undefined' || window._kakaoErr){
    const reason = window._kakaoErr || 'window.kakao 객체가 없음 (SDK 미로드)';
    _showKakaoErr(['map','radiusMapEl','locPickMap','evtMapEl'], reason);
    console.error('[PinSpot] Kakao SDK 로드 실패:', reason);
    return;
  }
  try {
    kakao.maps.load(function(){
      _kakaoReady = true;
      console.log('[PinSpot] Kakao Maps 준비 완료');
      _kakaoQ.forEach(fn=>{ try{fn();}catch(e){console.error('[PinSpot] kakaoQ 콜백 오류:',e);} });
      _kakaoQ.length = 0;
    });
  } catch(e){
    _showKakaoErr(['map','radiusMapEl','locPickMap','evtMapEl'],
      'kakao.maps.load() 실패: '+e.message+'\n\n앱키 또는 등록 도메인을 확인하세요.\n현재 URL: '+location.href);
    console.error('[PinSpot] kakao.maps.load 오류:', e);
  }
}

function _showKakaoErr(ids, msg){
  ids.forEach(function(id){
    const el = document.getElementById(id);
    if(!el) return;
    if(el.querySelector('.kmap-err')) return;
    const div = document.createElement('div');
    div.className = 'kmap-err';
    div.innerHTML = '<div class="ke-ico">🗺️❌</div>'
      +'<div class="ke-title">지도를 불러오지 못했어요</div>'
      +'<div class="ke-msg">'+msg+'</div>';
    if(getComputedStyle(el).position==='static') el.style.position='relative';
    el.appendChild(div);
  });
}

const COLORS = ['c0','c1','c2','c3','c4','c5','c6','c7'];

// 공공데이터 로드 실패 / 인증키 미설정 시 사용하는 폴백(데모) 데이터.
// loadFestivals() 가 성공하면 실제 축제 데이터로 교체됩니다.
let EVENTS = [
  {id:'ev1',title:'서울 장미축제',place:'중랑장미공원',date:'5.17 – 26',emoji:'🌹',grad:'linear-gradient(135deg,#F43F5E,#E11D48)',lat:37.5960,lng:127.0845,dday:14,
   desc:'서울 중랑천 일대에서 펼쳐지는 장미 축제로, 100만 송이의 장미꽃이 만개합니다. 야간 조명 연출, 플리마켓, 버스킹 공연이 함께 열리며 가족 단위 방문객에게 인기 있는 봄 행사입니다.',url:'https://www.jungnang.go.kr'},
  {id:'ev2',title:'한강 불꽃축제',place:'여의도 한강공원',date:'10.4 예정',emoji:'🎆',grad:'linear-gradient(135deg,#F97316,#EA580C)',lat:37.5284,lng:126.9340,dday:154,
   desc:'서울의 대표 야경 명소 여의도에서 펼쳐지는 대규모 불꽃 축제입니다. 한강 위로 쏘아 올리는 화려한 불꽃과 함께 다양한 공연이 진행되며, 매년 100만 명 이상이 찾는 서울 최대 야외 행사입니다.',url:'https://www.seoul.go.kr'},
  {id:'ev3',title:'강남 페스티벌',place:'강남대로 일대',date:'5.24 – 25',emoji:'🎉',grad:'linear-gradient(135deg,#6366F1,#4F46E5)',lat:37.4979,lng:127.0276,dday:21,
   desc:'강남대로를 중심으로 이틀간 펼쳐지는 거리 축제입니다. K-팝 공연, 푸드 트럭, 패션쇼, 스트리트 아트 전시 등 다채로운 프로그램이 운영됩니다. 강남 최대 규모의 문화 축제로 주목받고 있습니다.',url:'https://www.gangnam.go.kr'},
  {id:'ev4',title:'북촌 문화제',place:'북촌한옥마을',date:'6.7 – 8',emoji:'🏯',grad:'linear-gradient(135deg,#0EA5E9,#0284C7)',lat:37.5838,lng:126.9836,dday:35,
   desc:'600년 역사를 간직한 북촌한옥마을에서 열리는 전통 문화 행사입니다. 한복 체험, 전통 공예 전시, 국악 공연, 다도 체험 프로그램이 준비되어 있으며, 도심 속 한국 전통 문화를 깊이 체험할 수 있습니다.',url:'https://www.jongno.go.kr'},
];
// 견본 축제 날짜는 오늘 기준으로 다시 만든다(12-24 밤 점검 — 'D-14 · 5.17 – 26'처럼 날짜와 D-day가 어긋났다)
(function(){ const len={ev1:10,ev2:1,ev3:2,ev4:2}, t0=new Date(); t0.setHours(0,0,0,0);
  const ymd=d=>''+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'), md=d=>(d.getMonth()+1)+'.'+d.getDate();
  EVENTS.forEach(e=>{ if(e.dday==null) return; const s=new Date(t0.getTime()+e.dday*864e5), n=len[e.id]||1, x=new Date(s.getTime()+(n-1)*864e5);
    e.sd=ymd(s); e.ed=ymd(x); e.date=n>1?`${md(s)} – ${md(x)}`:md(s); }); })();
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

