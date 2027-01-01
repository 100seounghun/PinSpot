// ═══════════════════════════════════════════════
// 공공데이터포털 · 전국문화축제표준데이터
// ═══════════════════════════════════════════════
// ⚠️ 인증키를 발급받아 아래 FESTIVAL_API_KEY 에 넣어야 실제 데이터가 표시됩니다.
//   1) https://www.data.go.kr 로그인 → "전국문화축제표준데이터" 검색
//   2) OpenAPI 활용신청(무료·즉시 승인)
//   3) 마이페이지 > 데이터활용 > "일반 인증키(Encoding)" 복사 → 아래에 붙여넣기
// 키가 비어있으면 위쪽 EVENTS 데모 데이터가 그대로 사용됩니다.
//
// 참고: 사용자가 처음 준 파일다운로드 URL
//   (data.go.kr/cmm/fileDownload.do?atchFileId=...) 은 현재 404 이며,
//   로그인 세션이 필요한 다운로드라 브라우저에서 직접 fetch 할 수 없습니다.
//   그래서 CORS 가 열려있는 표준데이터 OpenAPI 를 사용합니다.
const FESTIVAL_API_KEY = '938043561745fef1be3a6b018f052d28697da648b546820357ae2d63bd3f9b17';
const FESTIVAL_API_URL = 'https://api.data.go.kr/openapi/tn_pubr_public_cltur_fstvl_api';
// 한국관광공사 TourAPI(KorService2) searchFestival2 — firstimage(축제 이미지) 제공, 동일 인증키 사용
const TOUR_API_URL     = 'https://apis.data.go.kr/B551011/KorService2/searchFestival2';
const TOUR_DETAIL_URL  = 'https://apis.data.go.kr/B551011/KorService2/detailCommon2'; // 공식 홈페이지 등 상세정보
const TOUR_LOCLIST_URL = 'https://apis.data.go.kr/B551011/KorService2/locationBasedList2'; // 위치 기반 관광정보 조회
const FESTIVAL_MAX     = 40; // 배너에 표시할 가까운 축제 최대 개수
const FEST_AHEAD_DAYS  = 30;           // 이만큼 안에 시작하는 축제까지 보여준다
const FEST_CACHE_MS    = 3*3600*1000;  // 받아온 목록을 기기에 3시간 넣어 둔다(하루 호출 횟수 제한을 아끼려고)
// '가볼 만한 곳' 규모 필터: 사진 없는 후보는 개요(overview) 길이로 큰 곳/작은 곳을 가른다.
//   - 사진 있는 곳은 대체로 알려진 곳이라 그대로 통과
//   - 사진 없는 곳은 가까운 순 상위 NOIMG_DETAIL_MAX개만 개요를 조회(비용 제한, 캐시)
//   - 개요 길이가 OVERVIEW_MIN 이상이면 '큰 곳'으로 보고 포함(상동호수공원 등), 짧으면 제외(강줌공원 등)
const NOIMG_DETAIL_MAX = 40;
const OVERVIEW_MIN     = 150;
// '주변에 가볼 만한 곳'으로 함께 묶어 가져올 콘텐츠 타입(카테고리 구분 없이 하나의 목록으로 병합)
//   15=축제·공연·행사, 14=문화시설(박물관·미술관 등), 12=관광지(수목원·식물원·공원 등)
const NEARBY_TYPES = [
  // 15(축제·행사)는 여기서 받지 않는다 — 날짜가 없어 끝난 축제가 섞인다. 축제는 fetchTourFestivals(기간 목록)로.
  {id:'14', name:'문화시설'},
  {id:'12', name:'관광지'},
];
// locationBasedList 조회 반경(m). 설정 반경(최대 3km)을 모두 덮도록 넉넉히 잡고,
// 실제 표시는 rankEvents가 사용자가 고른 RADIUS로 다시 걸러낸다(반경 바꿔도 재조회 불필요).
const NEARBY_FETCH_RADIUS = 20000;

const EVT_GRADS = [
  'linear-gradient(135deg,#F43F5E,#E11D48)','linear-gradient(135deg,#F97316,#EA580C)',
  'linear-gradient(135deg,#6366F1,#4F46E5)','linear-gradient(135deg,#0EA5E9,#0284C7)',
  'linear-gradient(135deg,#10B981,#059669)','linear-gradient(135deg,#8B5CF6,#7C3AED)',
  'linear-gradient(135deg,#EC4899,#DB2777)','linear-gradient(135deg,#F59E0B,#D97706)',
];
const EVT_EMOJIS = ['🎪','🎉','🎆','🎇','🎊','🎭','🎨','🏮','🌸','🍶','🎏','🥁'];

function _hashStr(s){ let h=0; for(let i=0;i<s.length;i++) h=(Math.imul(h,31)+s.charCodeAt(i))|0; return Math.abs(h); }

// 'YYYY-MM-DD' 또는 'YYYYMMDD'(TourAPI) → 자정 기준 Date (없으면 null)
function _parseYMD(s){
  if(!s) return null;
  const t=String(s).trim();
  let m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if(!m) m=t.match(/^(\d{4})(\d{2})(\d{2})/);
  if(!m) return null;
  return new Date(+m[1], +m[2]-1, +m[3]);
}
// Date → 'YYYYMMDD' (TourAPI eventStartDate 파라미터용)
function _ymd(d){ return ''+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'); }
// 아직 종료되지 않은 축제(진행 중 또는 예정)만 통과. 종료일 있으면 종료일, 없으면 시작일 기준.
function _evtNotEnded(e, today){
  if(e.end)   return e.end>=today;
  if(e.start) return e.start>=today;
  return false;
}
// 진행 중(시작<=오늘<=종료) 여부
function _evtOngoing(e, today){
  if(!e.start) return false;
  return e.start<=today && (e.end ? e.end>=today : e.start<=today && e.start.getTime()===today.getTime());
}
function _fmtEvtDate(sd,ed){
  const f=d=>{ const p=_parseYMD(d); return p?`${p.getMonth()+1}.${p.getDate()}`:''; };
  const a=f(sd), b=f(ed);
  if(a&&b&&a!==b) return `${a} – ${b}`;
  return a||b||'';
}
function _daysUntil(d){
  const t=new Date(); t.setHours(0,0,0,0);
  return Math.round((d-t)/86400000);
}

// ── 한국관광공사 TourAPI(searchFestival2) — 전국의 날짜 있는 축제·공연·행사 목록 ──
// 한 번 부르면 전국 것이 다 온다(지역마다 따로 부르지 않는다). 날짜는 글자 그대로(YYYYMMDD) 돌려준다 —
// 기기에 잠깐 저장해 두려면 Date 객체가 없어야 해서. 걸러내기·Date 변환은 _festPrep 이 한다.
async function fetchTourFestivals(){
  const today=new Date(); today.setHours(0,0,0,0);
  // eventStartDate=오늘 → '아직 안 끝난 축제'(진행 중 + 예정)가 전국 단위로 온다. 12-16 실제 응답으로 확인:
  //  오늘 이전에 시작해 아직 하는 축제도 들어 있고, 끝난 축제는 없다. 전국 60건 안팎이라 한 번에 다 받는다.
  const from=today;
  const params=new URLSearchParams({
    serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot',
    _type:'json', numOfRows:'1000', pageNo:'1', arrange:'A', // A: 제목순(사진 없는 축제도 빠지지 않게 — O/Q/R은 사진 없는 것을 뺀다)
    eventStartDate:_ymd(from)
  });
  const res=await fetch(`${TOUR_API_URL}?${params.toString()}`);
  if(!res.ok) throw new Error('TOUR HTTP '+res.status);
  const json=await res.json();
  const head=json&&json.response&&json.response.header;
  const code=head&&head.resultCode;
  if(code && code!=='0000' && code!=='00') throw new Error((head.resultMsg||'TOUR')+' ('+code+')');
  let items=(json&&json.response&&json.response.body&&json.response.body.items)||[];
  if(items && !Array.isArray(items)) items=items.item||[];
  if(!Array.isArray(items)) items=items?[items]:[];
  return items.map(it=>({
    title:(it.title||'').trim(),
    place:(it.addr1||it.addr2||'').trim(),
    lat:parseFloat(it.mapy), lng:parseFloat(it.mapx),
    sdRaw:String(it.eventstartdate||''), edRaw:String(it.eventenddate||''),
    desc:(it.addr1||'').trim(),          // 목록 API엔 소개글이 없어 주소로 대체
    url:'', tel:(it.tel||'').trim(),
    contentid:(it.contentid||'').toString().trim(),  // detailCommon2로 홈페이지 조회용
    img:(it.firstimage||it.firstimage2||'').trim().replace(/^http:/,'https:'),   // https 페이지에서 http 사진은 막힐 수 있다(12-22 점검)
    cls:String(it.lclsSystm2||''), cat2:String(it.cat2||''),   // 분류: EV01=축제 · EV02=공연 · EV03=행사(전시·박람회·기타)
    typeId:'15', typeName:'축제', src:'tour'
  }))
  .filter(e=> e.title && isFinite(e.lat) && isFinite(e.lng) && e.lat!==0 && e.lng!==0);
}
// 보여줄 축제만 고른다(12-16 사용자 결정): ① '축제'로 분류된 것만(공연·전시·기타행사 제외)
//  ② 아직 안 끝난 것 ③ 지금 하고 있거나 FEST_AHEAD_DAYS(30일) 안에 시작하는 것.
// far=true → 30일보다 더 남은 축제만(12-31 사용자 '추천대로' — 홈·둘러보기에는 안 나오고, 검색에서 이름을 쳤을 때만 `D-113`처럼 나온다. `_evtFar`)
let _evtFar=[];
function _festPrep(list, far){
  const today=new Date(); today.setHours(0,0,0,0);
  const until=new Date(today.getTime()+FEST_AHEAD_DAYS*86400000);
  const isFest=e=> e.cls ? e.cls==='EV01' : (e.cat2 ? e.cat2==='A0207' : true);   // 새 분류가 없으면 옛 분류(A0207=축제)로
  return (list||[]).map(e=>Object.assign({}, e, {start:_parseYMD(e.sdRaw), end:_parseYMD(e.edRaw)}))
    .filter(e=> isFest(e) && (e.start||e.end) && _evtNotEnded(e, today) && (far ? !!(e.start && e.start>until) : (!e.start || e.start<=until)));
}




// 마지막 날 시간이 지난 축제는 '진행 중'이 아니다(1-2 사용자 시험 — 새벽 해맞이가 저녁에도 '진행 중 · 오늘 마지막 날'). 시간이 '18:00~23:00' 한 가지로 시작할 때만 셈한다
//  밤을 넘기는 시간(21:00~00:10)은 이틀짜리면 끝나는 날 그 시각, 더 긴 축제면 끝나는 날 다음 날 그 시각
function _festEndT(e){
  const m=/^\s*(\d{1,2}):(\d{2})\s*[~∼～\-–]\s*(\d{1,2}):(\d{2})/.exec(((e.x&&e.x.i)||{}).time||''), d=_parseYMD(e.edRaw||e.sdRaw); if(!m||!d) return 0;
  const a=+m[1]*60+ +m[2], b=+m[3]*60+ +m[4], s=_parseYMD(e.sdRaw)||d, days=Math.round((d-s)/864e5);
  return d.getTime()+b*60000+((b<=a && days!==1)?864e5:0);
}

// 병합 결과를 화면용 이벤트 객체로 변환(id/이모지/그라데이션/D-day/이미지)
function finalizeEvents(parsed){
  const today=new Date(); today.setHours(0,0,0,0);
  return parsed.map((e,i)=>{
    const h=_hashStr(e.title+e.place);
    return {
      id:'fst'+(e.contentid||i), title:e.title, place:e.place||'장소 미정',
      date:_fmtEvtDate(e.sdRaw,e.edRaw), endT:_festEndT(e),
      sd:e.sdRaw||'', ed:e.edRaw||'',   // 시작·끝 날짜(YYYYMMDD) — '12월 22일까지' 같은 기간 한 줄(_festWhen)에 쓴다
      emoji:EVT_EMOJIS[h%EVT_EMOJIS.length],
      grad:EVT_GRADS[h%EVT_GRADS.length],
      lat:e.lat, lng:e.lng,
      // 행사 일정이 있으면 D-day, 없으면(문화시설·관광지 등) null → 카드에서 D-day/일정 숨김
      dday:(e.start||e.end)?_daysUntil(e.start||e.end):null,
      ongoing:(e.start||e.end)?_evtOngoing(e, today):false,
      desc:e.desc||'공공데이터 기준 장소 정보입니다.',
      url:e.url||'', tel:e.tel||'', img:(e.img||'').replace(/^http:/,'https:'),
      typeName:e.typeName||'', typeId:e.typeId||'',   // typeId → 실내/실외 마커·태그 판정에 사용
      contentid:e.contentid||''   // TourAPI 상세(홈페이지) 조회용
    };
  });
}

// TourAPI detailCommon2 상세(개요 overview + homepage 링크들) — contentId별 1회 조회 후 캐시.
const _tourDetailCache={};
async function _fetchTourDetail(contentId){
  const key=String(contentId);
  if(_tourDetailCache[key]) return _tourDetailCache[key];
  // 받아 둔 상세는 기기에 30일(12-24: 하루 요청 수를 넘긴 날엔 홈페이지 버튼이 사라졌다)
  try{ const m=S.g('tourDet',{})||{}, c=m[key]; if(c && Date.now()-c.t<30*DAY){ _tourDetailCache[key]={overview:c.o||'', urls:c.u||[]}; return _tourDetailCache[key]; } }catch(e){}
  const params=new URLSearchParams({
    serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot', _type:'json',
    contentId:key
  });
  const res=await fetch(`${TOUR_DETAIL_URL}?${params.toString()}`);
  if(!res.ok) throw new Error('DETAIL HTTP '+res.status);
  const json=await res.json();
  let items=(json&&json.response&&json.response.body&&json.response.body.items)||[];
  if(items && !Array.isArray(items)) items=items.item||[];
  if(!Array.isArray(items)) items=items?[items]:[];
  const it=items[0]||{};
  const overview=(it.overview||'').replace(/<[^>]*>/g,' ').replace(/&[a-z]+;/gi,' ').replace(/\s+/g,' ').trim();
  const urls=[]; const re=/https?:\/\/[^\s"'<>]+/g, raw=(it.homepage||''); let m;
  while((m=re.exec(raw))) urls.push(m[0]);
  const out={overview, urls};
  _tourDetailCache[key]=out;
  if(it.contentid || overview || urls.length){ try{ const m=S.g('tourDet',{})||{}; m[key]={o:overview.slice(0,800), u:urls, t:Date.now()}; const ks=Object.keys(m); if(ks.length>300) ks.sort((a,b)=>m[a].t-m[b].t).slice(0,ks.length-300).forEach(k=>delete m[k]); S.s('tourDet',m); }catch(e){} }
  return out;
}
// homepage 링크 배열(기존 시그니처 유지) — 상세 캐시를 재사용.
async function fetchEventLinks(contentId){
  const d=await _fetchTourDetail(contentId);
  return d.urls;
}

// 실제 축제 로드(12-16 사용자 결정: 플랫폼이 채워 넣는 것은 '축제'만 — 박물관·공원 같은 곳은 넣지 않는다.
//  그런 곳은 사람들이 실제로 자주 가면 ⭐ 인기 명소로 올라온다).
// 전국의 날짜 있는 축제를 한 번에 받아 _evtSrc(전체 후보)에 담는다. 지역별로 보여주는 일은
// 쓰는 쪽이 한다(홈·지역 피드의 🎪 묶음 = _computeFestivals 가 기준 위치·반경으로, 검색의 '○○ 축제·행사' = 이름·주소로).
// 실패하면 직전에 받아 둔 목록, 그것도 없으면 견본 축제를 그대로 둔다.
let _festLoadedAt = 0;           // 마지막으로 목록을 담은 시각
let _placesFetching = false;
async function loadFestivals(){
  if(!FESTIVAL_API_KEY){
    console.info('[축제] FESTIVAL_API_KEY 미설정 → 견본 축제 사용');
    return;
  }
  if(_placesFetching) return;
  _placesFetching = true;
  let raw=null, old=null;
  try{ old=S.g('festCache', null); if(!(old && old.v===1 && Array.isArray(old.list))) old=null; }catch(e){ old=null; }
  if(old && Date.now()-old.ts < FEST_CACHE_MS) raw=old.list;
  if(!raw){
    try{
      raw = await fetchTourFestivals();
      try{ S.s('festCache', {v:1, ts:Date.now(), list:raw}); }catch(e){}   // 저장 공간이 모자라면 저장만 건너뛴다
    }catch(err){
      console.error('[축제] 받아오기 실패:', err && err.message);
      if(old) raw=old.list;   // 오래됐어도 직전 목록이 견본보다 낫다(끝난 축제는 _festPrep 이 걸러 준다)
    }
  }
  _placesFetching = false;
  const list=_festPrep(raw||[]);
  try{ _evtFar=finalizeEvents(_festPrep(raw||[], true)).filter(e=>_validLatLng(e.lat,e.lng)); }catch(e){ _evtFar=[]; }
  if(list.length){
    _evtSrc = finalizeEvents(list);
    _festLoadedAt = Date.now();
    rankEvents(true);
    addFestivalStoryDemos();   // 가까운 축제 주변에 "이야기" 견본 글 심기
    renderFeed();
    console.info(`[축제] 전국 ${_evtSrc.length}개(진행 중 + ${FEST_AHEAD_DAYS}일 안에 시작) 표시`);
  } else {
    console.info('[축제] 실제 축제 없음 → 견본 축제 유지');
  }
}

// 목록은 전국 것이라 위치가 바뀌어도 다시 받을 필요가 없다. 오래 켜 둔 화면만 3시간마다 새로 받는다.
function maybeRefetchPlaces(){
  if(!FESTIVAL_API_KEY || _placesFetching) return;
  if(_festLoadedAt && Date.now()-_festLoadedAt < FEST_CACHE_MS) return;
  if(!_festLoadedAt && !_evtSrc) return;   // 첫 로드는 시작할 때 loadFestivals 가 한다
  loadFestivals();
}

// 배너 기준 위치: 홈 피드의 지도 핀(FEED_LOC)이 있으면 그 위치, 없으면 내 GPS(LOC)
function _evtBase(){ return FEED_LOC || LOC; }

// 활성 위치 기준으로 '설정 반경 안'의 축제만 골라 D-day 빠른 순으로 정렬해 갱신.
// 기준 위치·반경이 안 바뀌었으면(force 아님) 재렌더를 건너뛰어 스크롤 위치를 보존한다.
function rankEvents(force){
  const base=_evtBase();
  // 캐시 키에 RADIUS 포함 → 위치가 그대로여도 반경만 바뀌면 다시 필터·정렬한다.
  const key=(base?base.lat.toFixed(5)+','+base.lng.toFixed(5):'')+'@'+RADIUS;
  if(!force && key===_evtBaseKey) return;
  _evtBaseKey=key;
  // 기준 위치가 조회 중심에서 크게 벗어났으면 그 위치 기준으로 다시 조회(비동기).
  if(typeof maybeRefetchPlaces==='function') maybeRefetchPlaces();
  // 전체 후보(실데이터면 _evtSrc, 아니면 데모 원본)에서 시작 — 줄어든 EVENTS를 재사용하지 않음.
  const src=(_evtSrc||_EVENTS_DEMO).slice();
  // 1) 설정 반경 안의 장소만(기준 위치가 있고 반경이 유한할 때). 반경 무제한이면 전체.
  let list = (base && RADIUS<99999)
    ? src.filter(ev=>_validLatLng(ev.lat,ev.lng) && dist(base.lat,base.lng,ev.lat,ev.lng)<=RADIUS)
    : src;
  // 2) 가까운 순 정렬(가볼 만한 곳 = 가까운 장소 먼저). 동률이면 임박한 행사(D-day) 먼저.
  list.sort((a,b)=> (base? dist(base.lat,base.lng,a.lat,a.lng)-dist(base.lat,base.lng,b.lat,b.lng) : 0)
    || ((a.dday??9999)-(b.dday??9999)));
  EVENTS = _evtSrc ? list.slice(0,FESTIVAL_MAX) : list;
  _curEvtIdx=0;
  renderEvtBanner();
  if(typeof mapReady!=='undefined' && mapReady) refreshMapPins(); // 지도 탭 행사 핀도 갱신
  if(typeof homeMapReady!=='undefined' && homeMapReady) refreshHomeMapPins(); // 홈 지도 행사 핀 갱신
  // 전체보기가 열려 있다면(홈 피드에서 위치·반경을 바꾼 경우 등) 같이 갱신.
  if(typeof _evtFullSyncIfOpen==='function') _evtFullSyncIfOpen();
}

// 지도에 찍을 축제 목록 — 배너용 40개 캡(EVENTS)이 아니라 전체 후보(_evtSrc)에서
// 현재 지도 화면(뷰포트)에 실제로 들어오는 축제만 골라 실제 좌표에 표시한다.
// 이렇게 해야 지도를 어디로 옮기든 그 위치의 축제가 제대로 연동되어 뜬다.
function _eventsForMap(mapObj, cap){
  const src=(_evtSrc && _evtSrc.length) ? _evtSrc : EVENTS;
  let list=(src||[]).filter(ev=>_validLatLng(ev.lat,ev.lng));
  const vb=(mapObj && mapObj.getBounds && mapObj.getBounds()) || null;
  if(vb && vb.contain) list=list.filter(ev=>vb.contain(kll(ev.lat,ev.lng)));
  const base=_evtBase();
  if(base) list.sort((a,b)=>dist(base.lat,base.lng,a.lat,a.lng)-dist(base.lat,base.lng,b.lat,b.lng));
  return cap ? list.slice(0,cap) : list;
}


// ═══════════════════════════════════════════════════════════════════════════
// 명소(12-24 사용자 결정): 사용자가 직접 고른 '자연 속을 걷는 곳' 645곳(tools/pickdata/final.json, 고르기 기준은 CLAUDE.md '명소 직접 고르기').
//  예전 한국관광 100선 목록은 같은 기준으로 걸러 이 목록에 합쳤다(겹치는 곳만 남음). 관광공사 번호·사진·좌표를 미리 넣어 두어 검색 요청을 하지 않는다.
//  행: [관광공사 번호, 보일 이름, 위도, 경도, 글을 모을 반경 m, 사진(~ = resource/, ^ = resource_photo/, * = _image2_1.jpg), 시·군·구]
const TOUR100 = [
[125266,"국립 청태산자연휴양림",37.5225,128.2919,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f3324da7-c1a0-4ae3-82c4-7cd9b37ed328","강원 횡성군"],
[125406,"비슬산자연휴양림",35.6900,128.5129,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=93200cca-2e48-4764-848c-b99d069858a5","대구 달성군"],
[125411,"금원산자연휴양림",35.7262,127.7957,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=467a4b85-0aa5-41a2-88db-233e3c7a4793","경남 거창군"],
[125415,"대아수목원",35.9762,127.3004,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8e8c0bc2-f4eb-4876-b372-0114ce1cd25b","전북 완주군"],
[125416,"국립 덕유산자연휴양림",35.9066,127.8144,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bdd1d535-cc5f-46c0-ba54-fd424c00f4f7","전북 무주군"],
[125418,"국립 신불산폭포자연휴양림",35.5260,129.0232,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a83d3358-6816-42e5-bbbc-d3e2560750d9","울산 울주군"],
[125420,"국립삼봉자연휴양림",37.8590,128.4641,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fa463b73-93fe-4d05-9d96-20e038b1c7cf","강원 홍천군"],
[125421,"유치자연휴양림",34.7697,126.8326,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1d888726-a363-4a14-a48c-f121141d494a","전남 장흥군"],
[125422,"박달재자연휴양림",37.1475,128.0455,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2601688e-84c4-4e90-8bad-85f76b11fe38","충북 제천시"],
[125424,"만수산자연휴양림",36.3385,126.7119,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=77ea6985-cd8d-4de5-b07e-4b7048a44e67","충남 부여군"],
[125432,"조령산자연휴양림",36.8116,128.0470,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8b6f6969-c7e1-474d-9a40-165cab92728b","충북 괴산군"],
[125448,"안면도자연휴양림",36.4967,126.3588,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4aaaa78c-0c75-48a3-9d12-c33ecc4b79aa","충남 태안군"],
[125449,"남한산성도립공원",37.4766,127.1884,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bc5d0d47-c330-4311-a7d1-88080a6d1c7e","경기 광주시"],
[125457,"수리산도립공원",37.3480,126.9005,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f79346e6-ec8d-41b5-9f16-13b6dc3d53ec","경기 군포시"],
[125464,"국망봉자연휴양림",38.0289,127.3963,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f5b2898f-4576-47e3-8522-e7ec7c100154","경기 포천시"],
[125492,"백운계곡",38.0678,127.4162,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4653fa6e-5b41-49d4-98e1-8d38b34cd1b3","경기 포천시"],
[125496,"재인폭포",38.0773,127.1433,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0481a218-d7ec-48ca-b0b5-c6dde39a1755","경기 연천군"],
[125523,"포천 산정호수",38.0655,127.3144,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=12c127d4-1ecb-487e-b288-c9b3fc2eddd9","경기 포천시"],
[125531,"용주사",37.2118,127.0056,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=29f6673c-7e46-483c-9aac-7d569aabf6d1","경기 화성시"],
[125533,"보문사",37.6883,126.3210,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1f83a383-6ea9-4b35-ba50-5f2697c5db09","인천 강화군"],
[125534,"강화 전등사",37.6316,126.4829,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=aa8f2d4c-c426-4b0c-8b12-dc3dc152f64e","인천 강화군"],
[125536,"칠장사",37.0265,127.3979,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4ac59645-0c42-4af7-b675-84fc8db5a3f2","경기 안성시"],
[125537,"용문사",37.5502,127.5717,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=96fb9f5d-3e7c-4297-a2fa-ae57c35096a6","경기 양평군"],
[125538,"현등사",37.8705,127.3309,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=67a2fd0b-b712-44e0-812f-549b2305a50c","경기 가평군"],
[125562,"행주산성",37.5961,126.8265,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ef7db8b1-f45e-45d5-bc96-3e29cda87fcf","경기 고양시"],
[125587,"치악산국립공원",37.4141,128.0511,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7d8563d7-7304-4067-9e46-fe80a25276fa","강원 원주시"],
[125590,"태백산 국립공원",37.1493,128.9883,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=eb85b5c7-4f01-469a-b7fc-2f63a1932495","강원 태백시"],
[125618,"오색령",38.1209,128.4604,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4eb9527c-e6f4-4cc8-b89f-18b6a525d9c9","강원 양양군"],
[125654,"순담계곡",38.1768,127.2979,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=20a49c9c-6c31-47a6-9d84-e9a2b451866b","강원 철원군"],
[125655,"등선폭포",37.8260,127.6589,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2c3dd1c2-b6c5-46c2-a1d3-140834e64845","강원 춘천시"],
[125659,"영월 어라연",37.2342,128.5169,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d70c90b5-7e9a-484e-90fc-bde76b9cece4","강원 영월군"],
[125661,"십이선녀탕",38.1802,128.3015,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d49941be-f709-45d6-9cdd-82a4df64bbe4","강원 인제군"],
[125668,"설악산 오색주전골",38.0780,128.4373,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ee8b8713-638b-4983-a43f-bf6cc6b5855d","강원 양양군"],
[125670,"삼척 미인폭포",37.1796,129.0477,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=718ca3d7-2f24-44e2-901e-8032e76fdbe3","강원 삼척시"],
[125724,"고씨굴",37.1307,128.5354,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=af8ed8b9-e3d8-4379-ab95-f53ce2b508a0","강원 영월군"],
[125732,"모곡밤벌유원지",37.7031,127.6010,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5fb1c724-a04d-4052-bf1d-fff242ecf94c","강원 홍천군"],
[125740,"황지연못",37.1727,128.9910,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4248e85f-a946-4f13-95b0-749516133762","강원 태백시"],
[125752,"화암사 (고성)",38.2269,128.4693,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e7bf12d1-90ce-4fd1-8c61-d8189abe9359","강원 고성군"],
[125758,"법흥사",37.3717,128.2610,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5fb4ad5d-64ad-4a0a-8f07-d5bc25fce0b0","강원 영월군"],
[125759,"도피안사",38.2402,127.2183,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4e0a8810-16bd-4bdb-a32b-ea674e3e1af3","강원 철원군"],
[125760,"상원사 (원주)",37.3066,128.0538,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=03467151-e062-441e-8c84-b68bfbcc1455","강원 원주시"],
[125761,"구룡사",37.3995,128.0498,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=463877c8-9abe-4dc5-b0c3-579f5865a906","강원 원주시"],
[125762,"청평사",37.9865,127.8090,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=44f4f90e-2df1-479e-ac8d-6431c5bae49c","강원 춘천시"],
[125764,"수타사",37.6987,127.9592,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8da44b15-3e67-4b71-80d1-2b69a62a169b","강원 홍천군"],
[125765,"정암사 수마노탑",37.1830,128.8926,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3e889dc7-184a-481e-a397-341a931251de","강원 정선군"],
[125766,"등명낙가사",37.7116,129.0068,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=293fd5bf-712c-4bf7-b9ed-68c241ce2afb","강원 강릉시"],
[125767,"백담사",38.1651,128.3744,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4e6b7a7d-1cf3-4799-84f9-742e9a145aa0","강원 인제군"],
[125771,"상원사 (오대산)",37.7865,128.5644,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e3bf5a8b-601b-4172-94fd-f42a4139ba70","강원 평창군"],
[125772,"월정사·월정사 전나무숲",37.7316,128.5925,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=151afb3b-c059-4d32-88e5-d46ac860ad54","강원 평창군"],
[125773,"낙산사",38.1248,128.6273,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=94ecbb85-579c-4430-bf56-88652d316ff3","강원 양양군"],
[125802,"소양호",37.9451,127.8218,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b888f7cd-d261-46c7-84f4-9561bd0a9610","강원 춘천시"],
[125805,"설악산 울산바위",38.1932,128.4748,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=63f079dc-783b-42a9-af3c-87190f48c5eb","강원 속초시"],
[125806,"설악 흔들바위",38.1898,128.4750,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=875f4073-1168-4763-babd-266f7ffacb55","강원 속초시"],
[125814,"월악산국립공원",36.8869,128.0785,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a80b216c-9e32-49af-bf24-d20f10ffb0bb","충북 제천시"],
[125819,"칠갑산도립공원",36.3998,126.8841,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2127729f-a319-4acc-a9eb-05473a859e9a","충남 청양군"],
[125835,"쌍곡구곡",36.7288,127.9149,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5742ddf8-8b6f-4294-9e2b-a4a0d38d49e1","충북 괴산군"],
[125837,"수옥폭포",36.8070,128.0286,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1de81051-b483-460c-a827-2854ae67a8c7","충북 괴산군"],
[125861,"단양 고수동굴",36.9885,128.3816,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1eaedb9d-c0c9-4a90-a9ba-0dd21c062759","충북 단양군"],
[125876,"정방사",36.9990,128.2075,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7d8b2eca-2c73-4b20-9d89-2112c6aa7874","충북 제천시"],
[125891,"갑사",36.3650,127.1876,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e2587b0c-f5cf-4e19-9f3b-bfca045cb461","충남 공주시"],
[125893,"동학사",36.3532,127.2200,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a9367333-489f-4e07-948f-4354897b7c4e","충남 공주시"],
[125894,"마곡사",36.5574,127.0116,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=76887b3f-af6b-4e03-b1d4-45e1d93ae2c9","충남 공주시"],
[125895,"공림사",36.6318,127.8167,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cd97fb07-d3e2-49c5-b575-8bcfd16d8e65","충북 괴산군"],
[125896,"수덕사",36.6630,126.6226,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8c6c51b1-61ce-44d6-95a5-ace5194d64db","충남 예산군"],
[125900,"장곡사",36.4176,126.8603,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8450e689-1a72-4eba-a6c0-824d452a653d","충남 청양군"],
[125906,"보은 법주사",36.5410,127.8329,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ccaa2ff4-c5c5-421b-a12a-839e17dab3ab","충북 보은군"],
[125908,"개심사",36.7469,126.5901,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b684132a-11d8-437e-bf20-4157ba8a65f2","충남 서산시"],
[125913,"도담삼봉",37.0003,128.3448,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1df3f2cd-3828-49a2-b6ab-84263bca6264","충북 단양군"],
[125949,"공주 공산성",36.4629,127.1268,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ffafec91-8c6c-4df4-a23b-728c639fd922","충남 공주시"],
[125952,"제천 덕주산성",36.8608,128.0874,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b4be7c63-da5b-4e98-b675-e4e9d6deee6a","충북 제천시"],
[125964,"청주 상당산성",36.6619,127.5384,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=94fe3699-99ec-472a-875e-71694b35ab21","충북 청주시"],
[125988,"관북리유적과 부소산성",36.2855,126.9133,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5b1c4598-3e19-41f0-8f2f-d0151c98a5e4","충남 부여군"],
[125989,"보은 삼년산성",36.4887,127.7421,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5ed401b4-29aa-4a9c-a917-cae095ee2c42","충북 보은군"],
[126009,"보은 속리 정이품송",36.5183,127.8157,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c53573a7-d73b-45a3-880b-0a9bc30d5558","충북 보은군"],
[126010,"서천 마량리 동백나무 숲",36.1375,126.4935,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=30a28074-838d-41ae-847f-24a5e07c4da1","충남 서천군"],
[126016,"금오산도립공원",36.1060,128.3053,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=73081ed6-d2f4-407e-9b58-84289062b7db","경북 구미시"],
[126017,"문경새재도립공원",36.7616,128.0770,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=63a4efe2-ef7d-468d-857e-4be4a39b1499","경북 문경시"],
[126020,"주왕산국립공원",36.3939,129.1421,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=da7896dc-7bfa-43d7-bfed-1de3a279b6a3","경북 청송군"],
[126022,"가야산국립공원",35.7675,128.1322,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c446b7ff-2bfc-4f22-9cad-99668d9b6458","경남 합천군"],
[126038,"화왕산군립공원",35.5433,128.5363,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bc839dea-4904-4b0e-90d6-14d634d461c3","경남 창녕군"],
[126042,"내연산 보경사 시립공원",36.2598,129.3149,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=573735bb-d4c3-463b-a2d7-08eec62fd28b","경북 포항시"],
[126048,"죽계구곡",36.9421,128.5269,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ec61cab1-87c4-4f7a-b489-aa059f62c871","경북 영주시"],
[126055,"옥양폭포",36.6273,127.8867,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fd4bfa92-7f23-4f2e-822f-9a63d6f75a13","경북 상주시"],
[126058,"칠선계곡",35.3640,127.6981,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a14fabfb-32b6-4637-bf49-896fe127e08f","경남 함양군"],
[126063,"밀양 얼음골",35.5730,128.9846,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0294a79c-eb41-4cd8-a6b3-ff1e7d8d0fcb","경남 밀양시"],
[126067,"내연산 보경사 12폭포",36.2527,129.3114,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1940f229-7018-4b2f-aa29-68e16079007c","경북 포항시"],
[126070,"불일폭포",35.2377,127.6636,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=13416830-fdce-4f66-8cb0-b41dd5e043db","경남 하동군"],
[126128,"동촌유원지",35.8826,128.6506,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=65a9e31b-f0d5-46c2-aef4-706b821a0fc0","대구 동구"],
[126148,"범어사",35.2838,129.0702,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=de635fdc-f863-40c3-8329-2263b2b6d650","부산 금정구"],
[126149,"금산 보리암",34.7518,127.9827,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7660b7e2-2686-445f-9746-9b7451e7ada7","경남 남해군"],
[126155,"직지사",36.1151,128.0028,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1125e2fe-3c95-4a2b-ad80-e55afbb7e3b6","경북 김천시"],
[126160,"동화사",35.9843,128.6985,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a8397dfb-d428-4bba-b74f-e3a94de62b34","대구 동구"],
[126166,"경주 불국사",35.7923,129.3317,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=26adcfa8-3d47-4ea8-9cdc-b951f11f8521","경북 경주시"],
[126168,"김룡사",36.7397,128.2237,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=975b7076-66a6-46c4-a7df-86c3a6ae0a22","경북 문경시"],
[126170,"고운사",36.4586,128.7501,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=31e6376a-ed9f-4da3-aff1-52b649123d94","경북 의성군"],
[126172,"오어사",35.9263,129.3688,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=175a7139-2d14-4cff-a525-3aced0e7e838","경북 포항시"],
[126173,"청량사",36.7895,128.9190,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f78690be-210b-4e74-a6ed-455b22364b61","경북 봉화군"],
[126174,"표충사",35.5326,128.9604,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=27ca4f2a-58a4-4c04-88ef-39f6103dc318","경남 밀양시"],
[126175,"해인사",35.8005,128.0971,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2b64122c-9c82-4fe9-a9fe-913db6580b07","경남 합천군"],
[126179,"보경사",36.2511,129.3187,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=27c1110c-7533-4a26-bf79-fd9a8475144e","경북 포항시"],
[126182,"다솔사",35.0832,127.9201,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a7e2601c-fbd4-4c3e-8e35-00a26105b77c","경남 사천시"],
[126185,"칠불사",35.2828,127.6087,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8b0a1baf-1740-4dc7-9b6d-c3fefa2f3b17","경남 하동군"],
[126186,"통도사",35.4883,129.0647,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f7a28129-22f5-4bd2-ab7a-3a8f072e02bd","경남 양산시"],
[126187,"장육사",36.5986,129.3013,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d78c9cd4-3da7-4d96-9d8f-cc1de4e5d9bb","경북 영덕군"],
[126216,"경주 석굴암",35.7952,129.3505,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=46454dff-3a2a-4620-9437-f5352f19b5ef","경북 경주시"],
[126223,"주산지",36.3627,129.1898,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0ee3053e-6895-4448-8332-f5f6e69b088a","경북 청송군"],
[126232,"상족암군립공원",34.9091,128.1543,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=749eab41-609d-49ac-8975-a6ae311f6587","경남 고성군"],
[126235,"마이산도립공원",35.7755,127.4179,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f5aeb22f-e34a-4252-85c7-d389efe92963","전북 진안군"],
[126237,"내장산국립공원",35.4711,126.8670,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b7f0f8c7-4ba6-4e1c-959d-07327664d557","전북 정읍시"],
[126239,"변산반도국립공원",35.6418,126.5798,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=472a6f79-9ae6-439b-b646-38c7645f2441","전북 부안군"],
[126241,"두륜산도립공원",34.4975,126.6167,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f2df431d-dcf9-4894-b05e-59d324df0282","전남 해남군"],
[126249,"강천산 군립공원",35.4088,127.0675,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=282bd473-a4ec-4eb0-a88a-9484a76c0f5b","전북 순창군"],
[126253,"천관산도립공원",34.5494,126.9352,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=928afc9e-ef0f-4d2f-a1aa-40b6b9818887","전남 장흥군"],
[126262,"도솔계곡",35.4976,126.5795,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=193339bf-8260-440f-b351-540b93ffdaf3","전북 고창군"],
[126265,"피아골계곡",35.2606,127.5827,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=aa51788c-f230-4c31-a357-4829bdf4dff0","전남 구례군"],
[126269,"뱀사골계곡",35.3597,127.5865,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3f7cbd20-d8fd-4753-bc12-939923a6363c","전북 남원시"],
[126322,"은파호수공원",35.9554,126.6891,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ba592ed2-e523-4998-a235-6833000ce272","전북 군산시"],
[126332,"화암사 (완주)",36.0663,127.2872,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4881242a-236e-4b5d-ae0f-b2174255e7e0","전북 완주군"],
[126335,"망해사",35.8597,126.7157,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f4370a13-4503-43db-87a8-f838c0a4b685","전북 김제시"],
[126339,"금산사",35.7227,127.0534,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f2a6598c-d0ec-4596-b8f3-c923ca0c1b5b","전북 김제시"],
[126341,"백양사",35.4397,126.8837,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=306497d9-33be-41a9-8650-28dfcfb408b0","전남 장성군"],
[126343,"내장사",35.4892,126.9027,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c32c0bd2-8ae0-4b2a-bf07-f4a70860573d","전북 정읍시"],
[126345,"귀신사",35.7453,127.0470,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4f743846-3508-4659-a779-f086a67cfabf","전북 김제시"],
[126347,"강천사",35.3988,127.0557,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=83a0df6b-0aaf-4831-b332-2278fff1a410","전북 순창군"],
[126349,"불갑사",35.2007,126.5495,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ed2212fc-0696-41b0-946a-bcb5ff943f6c","전남 영광군"],
[126351,"증심사",35.1287,126.9697,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=50349c8b-4956-44a8-b1ae-e23eb066998a","광주 동구"],
[126352,"내소사",35.6177,126.5876,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f7ed1603-2380-4d1c-8281-cd5da6deb9ee","전북 부안군"],
[126353,"실상사",35.4160,127.6352,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0a160f71-7c54-4049-ab89-72570bc30c67","전북 남원시"],
[126354,"안국사",35.9452,127.6921,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f0caf37b-b096-4b9a-9518-ebf96ddd42af","전북 무주군"],
[126359,"운주사",34.9256,126.8804,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4ed7d48c-f22c-4c9b-8f97-da202bf73e6e","전남 화순군"],
[126366,"천은사",35.2731,127.4763,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c8b32925-207b-4b4b-88b8-50f13a001bc1","전남 구례군"],
[126367,"보림사",34.8080,126.8966,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9e6fcded-b5b6-4c47-84ce-9885b302144a","전남 장흥군"],
[126369,"선암사",34.9965,127.3311,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=64cbcfc5-788b-4641-aa36-7f75f4f9d553","전남 순천시"],
[126370,"미황사",34.3822,126.5780,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=51bb717f-8e4d-44c2-9124-1eee2b208b32","전남 해남군"],
[126371,"송광사",35.0024,127.2748,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9ee68264-adc2-4fa7-ac78-ea4244bb1c7e","전남 순천시"],
[126372,"능가사",34.6397,127.4139,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0994aa2c-a8ff-47b6-9665-c6df2302c869","전남 고흥군"],
[126373,"대흥사",34.4771,126.6166,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b33b63bd-2bcc-4a60-9880-bb8d700b766d","전남 해남군"],
[126437,"정방폭포",33.2447,126.5731,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bee6632c-6d27-40ce-b1e0-03e077b31654","제주 서귀포시"],
[126438,"천지연폭포",33.2447,126.5596,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5f1ae1e5-723b-45da-a1cd-cf6dd5b0fbb8","제주 서귀포시"],
[126452,"만장굴",33.5280,126.7707,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=65882b57-235c-4f98-a10f-fc1d5bf79404","제주 제주시"],
[126469,"한라산 영실",33.3402,126.4803,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=65da8508-0427-4517-854f-c1af5bfc0868","제주 서귀포시"],
[126472,"비자림",33.4862,126.8075,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5fb7cd8e-6910-4c4c-b9b2-f46297b43850","제주 제주시"],
[126474,"산굼부리",33.4323,126.6928,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=10982079-2903-4247-92eb-66d54d37d914","제주 제주시"],
[126502,"도선사",37.6563,126.9911,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=08670dba-f819-4865-9e6f-37be8589b422","서울 강북구"],
[126539,"봉선사",37.7470,127.1839,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9dea2ebf-30e6-490e-ae85-5b708dbb1f75","경기 남양주시"],
[126548,"배알도 수변공원",34.9598,127.7602,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=29daada8-27f1-4188-a944-2131132eae49","전남 광양시"],
[126570,"진남교반",36.6620,128.1264,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bf2f57c9-616d-4059-bb25-e1b364102a0e","경북 문경시"],
[126575,"관룡사",35.5319,128.5534,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=eb638d27-cc47-4cf6-9aab-ab14a00bb752","경남 창녕군"],
[126603,"두타연",38.2468,127.9817,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=aae93d85-3e15-4428-9b06-5487a2dc4684","강원 양구군"],
[126612,"대원사",34.9598,127.1333,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=53d4c95f-4f2a-4982-aab4-fc4e002ee94d","전남 보성군"],
[126654,"선암계곡",36.9079,128.3094,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=41b04299-fc5e-4841-8f69-403ba07f10b5","충북 단양군"],
[126666,"천곡황금박쥐동굴",37.5173,129.1098,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a9078439-4813-48c9-9f91-d9089b97314d","강원 동해시"],
[126677,"국립방태산자연휴양림",37.9297,128.3881,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4b4a5114-9600-427c-853f-c9afd5128a3c","강원 인제군"],
[126705,"백운호수",37.3803,127.0029,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=10db0868-fde5-46a0-984d-8d9f35c9453e","경기 의왕시"],
[126729,"환선굴",37.3264,129.0212,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e64edaf3-2573-46c1-8008-af4810a1e27c","강원 삼척시"],
[126730,"순천만습지",34.8858,127.5093,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bce579ac-b095-42f2-93cb-19fffea06c58","전남 순천시"],
[126734,"회룡포",36.5758,128.3214,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2b901818-ed65-4be9-8ccc-ab6ecfcb160b","경북 예천군"],
[126840,"검룡소",37.2275,128.9243,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=52449eb7-c6a4-4176-a6c7-6d15516a2119","강원 태백시"],
[126845,"오산 독산성과 세마대지",37.1828,127.0190,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=dd4788a0-a197-4681-8357-62786a91ebe6","경기 오산시"],
[126933,"돌할매",35.9398,129.0458,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=aeaf5a45-d9c8-4502-b106-9e7712039748","경북 영천시"],
[126946,"화순적벽",35.1316,127.1063,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6051bacd-428d-4b79-b939-9439348c3c49","전남 화순군"],
[126966,"무등산편백자연휴양림",35.0935,127.0268,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=af4344b7-dfcc-4628-93b1-5a1e3d3bd06a","전남 화순군"],
[127029,"망월사",37.7049,127.0211,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=47cad263-f4ef-461a-b19d-e70a354a139c","경기 의정부시"],
[127045,"한국도로공사 전주수목원",35.8711,127.0538,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6471cd32-b5fa-4823-a4af-7dae03dcd592","전북 전주시"],
[127080,"옥화자연휴양림",36.5980,127.6959,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=30d45983-d6a5-46ab-85f6-9abe404ba412","충북 청주시"],
[127113,"청곡사",35.1906,128.1805,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=eeac1a9d-4a79-4c7e-a278-160c964136c0","경남 진주시"],
[127152,"축서사",36.9815,128.8004,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c37ddb90-c9ff-4ec9-8131-48b93be5a1ad","경북 봉화군"],
[127197,"일산호수공원",37.6571,126.7639,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7ca76be1-f83d-4e1c-bb63-0794947f6fdd","경기 고양시"],
[127228,"건봉사",38.4014,128.3837,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e167f39b-ae3b-4d44-9c83-6570a1214468","강원 고성군"],
[127239,"공주 계룡산 중악단",36.3355,127.1839,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cc706338-0df2-4a82-9678-0d8540e30eb6","충남 공주시"],
[127251,"쌍계사 (진도)",34.4675,126.3077,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d609064c-6936-4c07-8770-cf89ea5d4927","전남 진도군"],
[127285,"백련사",34.5878,126.7479,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=56551837-4be1-48ad-a1d4-3c882a124fc3","전남 강진군"],
[127382,"성주산자연휴양림",36.3325,126.6640,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f5ac63bd-d893-41fd-a89d-e8b194d9a8c6","충남 보령시"],
[127390,"봉정암",38.1282,128.4477,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=63c3004b-8f36-47ee-b8b6-c362afccf7e0","강원 인제군"],
[127433,"강원특별자치도립화목원",37.9226,127.7252,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7358e04f-39c8-4cde-adc9-3f8998bd89ea","강원 춘천시"],
[127465,"속리산국립공원",36.5173,127.8172,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e4ce112e-9b87-4ccc-9f13-4b6c0282a3ef","충북 보은군"],
[127474,"화양구곡",36.6688,127.8134,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9821fae2-9d81-4d9c-961e-cb123577dcc8","충북 괴산군"],
[127478,"백아산자연휴양림",35.1600,127.1788,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f2a25712-2b73-4648-9576-bfced4fce8e1","전남 화순군"],
[127479,"제주절물자연휴양림",33.4400,126.6252,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=48ca7044-2a80-4926-9a89-0a780dae1c9a","제주 제주시"],
[127497,"국립수목원",37.7595,127.1689,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bd4e5f65-29f9-40f6-a4aa-c92a430ebb0a","경기 포천시"],
[127498,"완도수목원",34.3607,126.6635,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4a39ec37-9847-4274-b9df-5ec2a71d2606","전남 완도군"],
[127502,"비슬산군립공원",35.7060,128.5257,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=794d1ae0-686c-4fea-9034-0205d841d2e6","대구 달성군"],
[127533,"고산자연휴양림",35.9609,127.2335,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=96c3945b-95fd-41d3-9fac-756bc3668d48","전북 완주군"],
[127534,"장령산자연휴양림",36.2464,127.5556,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=94d75fa3-4319-45fa-87f1-f30094178210","충북 옥천군"],
[127537,"구문소",37.0949,129.0396,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ef015f69-40e6-41be-809e-9df5a66fe1f0","강원 태백시"],
[127542,"보문산 행복 숲 둘레길",36.3093,127.4222,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=88cae1ea-94af-4aa2-965d-2df280268d0e","대전 중구"],
[127558,"진관사",37.6384,126.9463,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2ff48e50-ab75-4483-a24f-b812958ee6f9","서울 은평구"],
[127575,"무등산국립공원",35.1315,126.9479,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d42a0c47-4241-4e50-aab6-3c88a7fedb37","광주 동구"],
[127586,"설악산 국립공원",38.1675,128.5168,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=12c90a6c-0424-4c74-8a0f-712a2e229110","강원 속초시"],
[127590,"지리산국립공원",35.3341,127.5329,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3dfc1c52-af78-4547-aa55-e7e932f09665","전남 구례군"],
[127603,"무안회산백련지",34.8627,126.5254,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b342ff94-cefc-4bbf-b30f-bd3c8846a694","전남 무안군"],
[127659,"팔공산국립공원",36.0027,128.7030,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=19be83a8-32d4-4889-b7e1-1939339d84ad","대구 동구"],
[127669,"부석사",36.9984,128.6871,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=82e931e8-6ebf-4004-a4eb-c900b01d2bfb","경북 영주시"],
[127670,"소백산국립공원",36.8587,128.5296,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f2577f0d-9bdf-477a-8f89-dc77e41d71d7","경북 영주시"],
[127672,"월출산국립공원",34.7752,126.7217,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4cbbdc0b-ee76-411c-8246-2a5870e535a4","전남 영암군"],
[127673,"대둔산도립공원",36.1171,127.3329,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7c662ce5-9081-4553-916f-9d97f37c605b","전북 완주군"],
[127676,"무량사",36.3164,126.6933,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9684ba60-39d7-4d4d-893f-c7de9f262d12","충남 부여군"],
[127677,"구인사",37.0331,128.4811,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c52a584d-b560-438a-8fdf-f24f953ae051","충북 단양군"],
[127697,"학가산자연휴양림",36.6802,128.5909,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e6eb6bf8-54a8-4d11-a19f-3e0da4c168ca","경북 예천군"],
[127715,"향일암",34.5916,127.8036,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0379173d-e169-4bfb-9ed2-3cfc15cee177","전남 여수시"],
[127806,"명지산군립공원",37.9430,127.4807,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3d99bd03-09f9-48fe-bfe1-5dcf9c7845d1","경기 가평군"],
[127816,"경상남도수목원",35.1572,128.2957,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e211632c-c386-4801-a511-ed91d7d60d36","경남 진주시"],
[127817,"미동산수목원",36.6274,127.6688,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f63b291c-de1b-4d6f-8396-cf466e461353","충북 청주시"],
[127842,"몰운대",37.3181,128.8117,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5f46d32f-fc55-425c-87ab-6f73f81c4f7c","강원 정선군"],
[127853,"하늘재",36.8152,128.1027,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0631ce1c-7420-4dd4-b691-1ccc895757cc","충북 충주시"],
[127859,"난지한강공원",37.5630,126.8851,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c005ab5b-a7e0-40d3-b6ee-8fd8865ee8b7","서울 마포구"],
[127904,"탁사정",37.1666,128.1062,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2a14db72-f408-4911-ab81-cdcd466a2388","충북 제천시"],
[127921,"불영사",36.9420,129.2790,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=012993e3-3a85-4091-9bc0-5d082a3040e9","경북 울진군"],
[127922,"오대산 소금강계곡",37.8306,128.6576,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e301b96f-4d24-4cd3-a2e2-32b19e286be0","강원 강릉시"],
[127923,"화엄사",35.2554,127.4972,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cf70db20-ef6d-4cab-890f-2805ae1dc2eb","전남 구례군"],
[127929,"청평자연휴양림",37.7131,127.4055,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c75ec4d8-3e6f-411c-8ba9-516301f95d75","경기 가평군"],
[127970,"입곡군립공원",35.2656,128.4507,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=dbbff454-0b78-4d6e-995b-8a1947fd6e99","경남 함안군"],
[127974,"을숙도 공원",35.1045,128.9460,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0bb2b194-b1a8-466e-9100-498e110708e9","부산 사하구"],
[128068,"치악산자연휴양림",37.2558,128.0313,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d166e764-d72d-41e0-b35a-b142bb32ce55","강원 원주시"],
[128087,"압록유원지",35.1920,127.3775,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2d010f7d-8221-447f-b62c-0e8dab04212f","전남 곡성군"],
[128101,"붕어섬&황톳길",38.1007,127.6970,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9645ab9f-a218-49be-a005-36bc39217cce","강원 화천군"],
[128120,"대구수목원",35.8026,128.5206,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d91ff6f6-de16-4b6b-a763-51ad4b599d61","대구 달서구"],
[128146,"쌍계사 (하동)",35.2329,127.6499,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a3dd9e5d-3bb4-4972-ae83-f20d789863ba","경남 하동군"],
[128155,"은해사",35.9902,128.7940,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e0e7da84-909c-49e3-be49-db2cf81b33a9","경북 영천시"],
[128193,"울주 구량리 은행나무",35.6213,129.1352,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6eb1278b-d608-4ee1-a725-d7423b7554ba","울산 울주군"],
[128202,"태화강 국가정원",35.5478,129.2962,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fed5e055-adde-44c5-ba06-1148949d2bb9","울산 중구"],
[128272,"고삼호수",37.0820,127.2821,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0bea8392-fd2c-4790-a74c-630b99270c44","경기 안성시"],
[128275,"금광호수",36.9943,127.3360,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8dd43314-c3ec-4539-897d-f6b07f5b52ff","경기 안성시"],
[128611,"서울숲",37.5431,127.0418,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b37072c3-1a93-45d2-9755-bccdaa694b35","서울 성동구"],
[128661,"화암동굴",37.3508,128.7905,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=eec9d4a6-3d14-4753-ace1-8be0fb7556c8","강원 정선군"],
[128792,"여좌천",35.1551,128.6594,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=27a7970d-eeae-4c7b-9b6c-ef059288aedd","경남 창원시"],
[128834,"죽녹원",35.3278,126.9856,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a33b8748-e6bc-4bc3-862a-a2e55e5641a4","전남 담양군"],
[128866,"길상사",37.5985,126.9939,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3b36a47d-7736-4673-8d99-0f643f884054","서울 성북구"],
[128917,"태학산자연휴양림",36.7286,127.0919,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fdfcdd26-3689-4894-9757-daf23583b153","충남 천안시"],
[128926,"신륵사",37.2972,127.6597,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5efa47f7-3d98-4edf-bed0-e46e4dbb504d","경기 여주시"],
[128972,"마이산 탑사",35.7585,127.4112,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a6639393-9727-4488-a206-b5a591864460","전북 진안군"],
[128981,"관방제림",35.3239,126.9858,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=61694a6f-67f3-4db8-8c37-42330e19c361","전남 담양군"],
[128986,"물향기수목원",37.1674,127.0622,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c5244322-27af-46d8-9374-6e9e9c42270c","경기 오산시"],
[129063,"대전사",36.3965,129.1454,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d2b06442-e51a-43d0-938e-f6cc86edd63d","경북 청송군"],
[129203,"목계솔밭",37.0740,127.8807,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5667e9c3-abe7-4c2c-96f8-233d9ac818b9","충북 충주시"],
[129233,"용천사 꽃무릇공원",35.1835,126.5453,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=471cafaa-bde3-4bf9-85c6-8dbb758d6a12","전남 함평군"],
[129395,"천지연 걸매생태공원",33.2499,126.5551,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2f26c67c-06ef-4c08-961c-06675f3cbf74","제주 서귀포시"],
[129413,"청송 얼음골",36.3169,129.2240,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=99984a9b-1962-4ab9-b5a4-b29341d04e5c","경북 청송군"],
[129436,"화성 고정리 공룡알 화석산지",37.2624,126.7470,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=503f3bd4-e4a8-45fb-a9d6-46bb099dd6c5","경기 화성시"],
[129438,"장태산자연휴양림",36.2159,127.3413,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c0687338-e115-4708-83d2-ffca394ace00","대전 서구"],
[129451,"고모산성",36.6622,128.1278,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ab03f118-e51f-4fc6-b49d-f148e9d3efd1","경북 문경시"],
[129457,"신성리 갈대밭",36.0677,126.8610,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=15cc8c94-1691-477d-aa61-e3a498f00c59","충남 서천군"],
[129467,"용대 매바위 인공폭포",38.2203,128.3682,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e77965f0-912b-45b8-8e04-e03b6ac9fff3","강원 인제군"],
[129516,"수종사",37.5687,127.3017,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bd9b616c-7603-4de1-8f5a-a4cbb4967fbc","경기 남양주시"],
[129560,"대금굴",37.3259,129.0205,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b53225c1-8ef0-40bf-9017-b8683a67a2fd","강원 삼척시"],
[129669,"아침가리계곡",37.9619,128.4074,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4ebaa7ee-cbb4-4548-bb9f-1dff6e9a1b84","강원 인제군"],
[129670,"대견사",35.6963,128.5297,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=eceb56bf-f13e-4490-b375-86446fa2c2d5","대구 달성군"],
[129673,"용연사",35.7482,128.5209,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6992bef7-963e-4763-8692-076395382dee","대구 달성군"],
[147548,"선운사",35.4977,126.5795,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bd1122e1-e748-4d98-83ac-20ad5ba23cdc","전북 고창군"],
[228885,"순천 송광사 천자암 쌍향수",34.9813,127.2899,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=072e3543-ee9c-4186-99c8-399dd05b229a","전남 순천시"],
[250094,"담양 메타세쿼이아길",35.3238,127.0041,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0c74cb8d-c344-4961-8079-3ba2111aa069","전남 담양군"],
[250252,"광나루한강공원",37.5500,127.1222,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f74d036e-c9fa-4ac0-97f5-f345ecc5a43b","서울 강동구"],
[250293,"영월 청령포 관음송",37.1748,128.4444,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=dc66691a-c522-476d-a81e-086ab4b56188","강원 영월군"],
[250406,"산천재 남명매",35.2976,127.8490,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=69e3cc84-b15e-4a81-a825-87c965bd3ba6","경남 산청군"],
[252549,"세렴폭포",37.3825,128.0603,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=02206520-1c00-4981-ba74-b85640023079","강원 원주시"],
[252565,"성주봉자연휴양림",36.5322,128.0392,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bef3ea5a-251a-4e04-a2bb-b78c9219f4e0","경북 상주시"],
[252578,"부안 줄포만 노을빛 정원",35.5809,126.6683,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7aaa3007-6f44-4e76-be23-e5decda82fe7","전북 부안군"],
[252587,"반야사",36.2807,127.9094,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c57d8325-442a-4e7b-931b-09c316cde421","충북 영동군"],
[264590,"한라산 백록담",33.3623,126.5334,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2809390c-1904-42ca-a516-6aa123c995d1","제주 서귀포시"],
[298109,"금선사",37.6207,126.9534,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b8e0b766-619f-4d05-b45c-1e1b84e02a66","서울 종로구"],
[319691,"송림사",35.9823,128.5778,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2f69d8eb-2ad1-4a9f-9bb6-b80a3ccf7ae3","경북 칠곡군"],
[407030,"부천식물원",37.5056,126.8157,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c964068e-3d66-420a-94d7-6210b39d5ada","경기 부천시"],
[407051,"세미원",37.5407,127.3242,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cc543f5a-7d42-42cb-b168-03f4d30b17f6","경기 양평군"],
[407254,"국립 낙안민속자연휴양림",34.9177,127.3560,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=39bc3243-ebdf-4228-9230-7b2812360fe4","전남 순천시"],
[407267,"봉수산자연휴양림&수목원",36.5984,126.7809,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e1f39077-e540-4959-9195-a47345886353","충남 예산군"],
[572984,"점봉산 곰배령",38.0365,128.4713,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=73685202-0c5b-43c6-9652-414fe69d4c77","강원 인제군"],
[603727,"호명호수공원",37.7495,127.4755,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0dcdc762-6394-489e-bba3-16cc2614ffd7","경기 가평군"],
[630741,"경안천 습지생태공원",37.4573,127.3032,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=80eb14d7-1976-474b-a248-36fe10f918b4","경기 광주시"],
[643998,"주작산자연휴양림",34.5142,126.6867,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=07b46916-05e3-46d0-8f68-94b1763d87f2","전남 강진군"],
[705639,"예천 사부리 소나무",36.7184,128.3580,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e6f4e5f4-5cab-4991-8f77-6871cd4584a3","경북 예천군"],
[741658,"한밭수목원",36.3686,127.3863,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e2c5ec63-d2aa-4fac-809a-1fc3110f2e1a","대전 서구"],
[748486,"김해 분산성",35.2456,128.8913,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0b38c3e9-7898-4ad5-80f9-c4fc34e9087a","경남 김해시"],
[750804,"마장호수",37.7752,126.9301,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cd790af3-6481-40bf-9f9e-8307cf31380f","경기 파주시"],
[754052,"석촌호수",37.5079,127.0989,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1e868a84-c9dd-4c0c-af1c-1345b8570ba0","서울 송파구"],
[756625,"시흥 갯골생태공원",37.3898,126.7812,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e8338e8c-6bad-461f-b0ff-a0dce3df2f63","경기 시흥시"],
[779594,"한반도지형",37.2224,128.3468,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d6e92c79-47bd-4a97-9539-de78ab863c12","강원 영월군"],
[789377,"덕풍계곡 트레킹",37.1234,129.1560,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0a831c40-9c8d-49cb-85fd-749f5f223749","강원 삼척시"],
[795174,"안동 용계리 은행나무",36.4900,128.9252,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=beb90fa4-f1bd-4401-b6ea-e31993b63874","경북 안동시"],
[798077,"영월 하송리 은행나무",37.1783,128.4639,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=49c92e79-4461-46a1-af1d-b7720390b67a","강원 영월군"],
[802388,"덕구계곡 트레킹",37.0785,129.2817,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7f2257d4-d467-44e7-ada8-6d4a3a4fa740","경북 울진군"],
[809149,"용인자연휴양림",37.3148,127.2678,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=63d36add-f0fa-4daf-ad5c-440cd3e541df","경기 용인시"],
[809372,"백사실계곡",37.6004,126.9663,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2e5883c1-9d83-483f-b6e5-28448ff93766","서울 종로구"],
[822384,"북서울꿈의숲",37.6197,127.0445,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c76316f7-8b3a-44ff-866c-a00fb3ec5535","서울 강북구"],
[970138,"반포한강공원",37.5077,126.9928,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1bacb533-ec79-48ee-9459-2f3bb261af4a","서울 서초구"],
[970342,"잠원한강공원",37.5208,127.0123,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ba9b298f-b447-4403-92c8-121738aad6ba","서울 서초구"],
[970460,"잠실한강공원",37.5176,127.0867,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ba17a096-3bec-49f2-aefb-b28b3d72212b","서울 송파구"],
[970636,"이촌한강공원",37.5178,126.9709,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fbea96ac-bddb-47eb-9532-c25a045ad508","서울 용산구"],
[1030763,"뚝섬한강공원",37.5294,127.0740,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7f410552-d536-44fa-8089-bccaf2c2ea6e","서울 광진구"],
[1046086,"익산 둘레길 함라산길",36.0610,126.9106,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=257c96fe-2dd0-4062-b629-c52a278f508e","전북 익산시"],
[1051809,"무등산 옛길 원효사-서석대",35.1486,126.9858,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c1994388-2c75-4a5d-a469-37956cd89a4f","광주 북구"],
[1059479,"여의도한강공원",37.5263,126.9336,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=66b855c6-94e8-4021-a7b5-b13693779cd4","서울 영등포구"],
[1059638,"망원한강공원",37.5514,126.9005,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c4b96302-7ebf-493a-b3cb-cfa425e7e5d6","서울 마포구"],
[1059877,"양화한강공원",37.5383,126.9024,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e1978aca-0c4d-407d-ad85-aaaa285ba850","서울 영등포구"],
[1074432,"무등산 주상절리대",35.1202,126.9990,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=80f70f79-67e5-406d-9750-30951191dfaf","광주 동구"],
[1087114,"좌구산 자연휴양림",36.7055,127.6511,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2b7a9b1e-bdbd-44aa-9c04-b612b5eaad3f","충북 증평군"],
[1089831,"광치자연휴양림",38.1412,128.0711,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6c17616d-7181-49bb-9a9e-55ee369e8752","강원 양구군"],
[1101088,"서울 한양도성 순성길",37.5818,126.9583,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=510500fc-56af-4c6c-ac86-4e84600e5e87","서울 종로구"],
[1118806,"금오산성",36.1025,128.3089,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b7b829c8-884d-4d10-a6c3-7e61cfa95ee3","경북 구미시"],
[1131275,"매헌시민의 숲",37.4691,127.0368,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b3fa8478-6a20-45b1-a978-98afeb8a7ab9","서울 서초구"],
[1162240,"제주도 국가지질공원",33.4569,126.7142,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b5fbd5b8-4e43-4e95-9170-55653a809859","제주 제주시"],
[1180825,"부용대",36.5446,128.5180,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6f978f3e-534c-4d7e-824e-834323c6d4e1","경북 안동시"],
[1196871,"북한산 둘레길 솔샘길",37.6210,127.0069,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e9fa712d-55aa-40f9-9781-adf2289450e0","서울 성북구"],
[1196897,"북한산 둘레길 구름정원길",37.6116,126.9395,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9f204723-d986-4ade-b39b-065721798936","서울 은평구"],
[1197248,"북한산 둘레길 우이령길",37.6640,127.0119,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c7660091-3068-42c7-af46-8d60896e8072","서울 강북구"],
[1260799,"진해내수면 환경생태공원",35.1630,128.6601,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1b099b58-1394-4a81-9568-25818d64a57f","경남 창원시"],
[1265735,"서서울호수공원",37.5274,126.8301,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=57b32683-7189-4722-9c0b-5266582478eb","서울 양천구"],
[1338947,"삼락생태공원",35.1691,128.9732,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=48e8b9d5-4a35-4b87-88d2-106e22b8e59a","부산 사상구"],
[1597700,"진흥굴",35.4843,126.5675,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=388e29e4-c8bc-49e3-8c15-7f6d3a67ac51","전북 고창군"],
[1607623,"정령치",35.3638,127.5220,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=eeb8682d-a395-4510-b237-7beded2e44bb","전북 남원시"],
[1607706,"지리산 천년송",35.3629,127.5928,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=daf651f5-9a2c-471b-921b-f1185416af03","전북 남원시"],
[1610474,"구장군폭포",35.3939,127.0471,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b8683f80-1949-4213-a650-1b11a90e0b18","전북 순창군"],
[1611910,"장군목유원지",35.4693,127.1900,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fda93409-84e4-42dc-9692-e4ed7bfcfe03","전북 순창군"],
[1621189,"성주 경산리 성밖숲",35.9155,128.2801,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b391d31f-6232-46af-99e3-716a87584d71","경북 성주군"],
[1621347,"유등연지",35.6748,128.6942,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1673acc8-529a-4c4d-8319-5e374ecf67fc","경북 청도군"],
[1622663,"황매산 군립공원",35.4822,127.9831,3000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=31b65e66-6b25-4f70-8545-b01f4a9fd3ce","경남 합천군"],
[1623888,"방화동자연휴양림·가족휴가촌",35.5897,127.5291,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=055325ca-4079-4f9b-95c8-841846e91642","전북 장수군"],
[1624958,"남한산성 수어장대",37.4798,127.1765,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f52b88cf-083f-49c1-9f2a-307d9cb4e7ed","경기 광주시"],
[1626995,"박달재",37.1443,128.0570,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=664d09d2-95ce-48ad-869c-593c09f2bed9","충북 제천시"],
[1627079,"세종 임난수 은행나무",36.5042,127.2918,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=703bbefc-31ac-4894-9afc-308cdc0d073c","세종 세종시"],
[1818945,"원대리 자작나무 숲",38.0092,128.1943,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=239ec740-76e3-44b5-b76d-7ad0f083a393","강원 인제군"],
[1824216,"선암호수공원",35.5170,129.3260,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0dd6cb88-a269-496a-ae86-c48a8e2f0214","울산 남구"],
[1861656,"1100고지습지",33.3576,126.4630,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a78b7bf7-24a7-437d-8a0c-2cae461b6e6f","제주 서귀포시"],
[1899635,"홍천 은행나무숲",37.8321,128.4707,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=66109ddc-276d-47e5-9c6c-d39cfd9f7d61","강원 홍천군"],
[1906195,"동백동산",33.5098,126.7155,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7f5be444-ce42-48bb-b23c-804998eec749","제주 제주시"],
[1907688,"대청호오백리길",36.3739,127.4719,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6e03e21b-51fc-45fa-acbe-b9b562050f96","대전 동구"],
[1914082,"황매산 모산재",35.4691,128.0015,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=33c0d994-0d4a-412e-a680-f283f7abfe96","경남 합천군"],
[1919548,"순천만국가정원",34.9286,127.4997,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=68f4d324-05b7-43f3-ab3f-a4f93a31206d","전남 순천시"],
[1922640,"국립생태원",36.0297,126.7247,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e827ca0c-a8f9-48ca-bb96-6195be3446bc","충남 서천군"],
[1937012,"장항송림자연휴양림",36.0184,126.6656,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2c888b8a-e0da-45b4-bd87-b296b4d4ceee","충남 서천군"],
[1940660,"부소담악",36.3522,127.5637,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d4d18ed6-42f3-4ade-bc62-aac36f9caa01","충북 옥천군"],
[1946955,"세종호수공원",36.4990,127.2702,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=358e9851-710a-4f16-97db-b849541862b0","세종 세종시"],
[1948361,"산막이옛길",36.7694,127.8397,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=67f3d042-8123-4a3c-a7fc-fa5b6a88c1a6","충북 괴산군"],
[1964922,"서울둘레길 아차산코스",37.5784,127.1027,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=06d1e0ac-76df-48a5-b252-97dc019b59f9","서울 중랑구"],
[1981089,"지리산 둘레길 운봉~인월",35.4589,127.6062,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=eec6a309-1113-46e8-8b6c-91e035062098","전북 남원시"],
[1993734,"녹산로 유채꽃도로",33.3532,126.7716,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fd1f56ae-e668-49d7-b972-e390c9a001b0","제주 서귀포시"],
[2022050,"문성자연휴양림",37.0267,127.7529,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=575f7410-d5e8-4448-b8dc-8b8b4451e5ce","충북 충주시"],
[2031650,"변산자연휴양림",35.5816,126.5252,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=de3e1c3d-f0da-4ec3-9a5b-d7ba8345d02b","전북 부안군"],
[2369371,"수도산자연휴양림",35.8918,127.9838,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=dd58a563-9d0c-4573-9048-436729656f1d","경북 김천시"],
[2379537,"성불산자연휴양림",36.8156,127.8618,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b4bbe4d8-750b-4bb8-bf18-de85fcc1e1c9","충북 괴산군"],
[2383582,"설악산 흘림골",38.0878,128.4187,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5bfe7f45-21c3-45b9-b256-50f7dd378a3f","강원 양양군"],
[2407108,"잣향기푸른숲",37.7707,127.3365,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bd108323-1bed-4906-9f97-13357b4a276f","경기 가평군"],
[2407325,"보강천미루나무숲",36.7876,127.5791,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f027fc66-e106-4009-9109-039733d70260","충북 증평군"],
[2414679,"가야산 소리길",35.7759,128.1273,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a3923d2b-d7f3-40f4-a78a-ed877530c003","경남 합천군"],
[2414827,"사려니숲길",33.3989,126.6793,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7e807843-01ed-4653-9295-44980ed580cb","제주 서귀포시"],
[2414865,"내장산수목원",35.5099,126.8982,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=14669e6d-a7fe-4212-b5a2-5abd809a29ab","전북 정읍시"],
[2419040,"충북알프스자연휴양림",36.5699,127.7898,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8869f516-56f0-4c42-a364-f7a1c2c3116d","충북 보은군"],
[2436209,"안동호반자연휴양림",36.7035,128.8288,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8d436e69-6884-45bb-a912-8907e98ea041","경북 안동시"],
[2465152,"청라호수공원",37.5305,126.6363,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=df955fd7-1841-49a3-ad44-d32cad568278","인천 서해구"],
[2487925,"대저생태공원",35.1994,128.9743,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ef343420-76f4-4c0e-a4cd-6b3820f8698d","부산 강서구"],
[2500687,"다산생태공원",37.5144,127.2984,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8550e0da-a7b1-4243-87a4-02a734710ff9","경기 남양주시"],
[2508220,"국립백두대간수목원",37.0081,128.8299,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b567d7bc-4e81-4c98-9ee5-3c6ec97521cb","경북 봉화군"],
[2514467,"십리벚꽃길",35.2000,127.6304,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5838757b-d8ad-4121-94ec-0224a2e883c6","경남 하동군"],
[2539427,"백석탄포트홀",36.3568,128.9764,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e4929c34-17e6-49ba-848f-b8380242bfce","경북 청송군"],
[2540131,"대구 하중도",35.9007,128.5599,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=130ecb81-4447-480c-b206-c25f16e3f647","대구 북구"],
[2545984,"위양지",35.5466,128.7168,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5f8c91aa-ccf0-40b1-a21e-a38ce4ae6741","경남 밀양시"],
[2569346,"곡운구곡",38.0532,127.5390,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6ac099fa-db7a-4793-bac9-750782db8ed7","강원 화천군"],
[2569474,"임진강 주상절리",38.0199,127.0154,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bdf48e41-4388-4120-b009-de5926dd2175","경기 연천군"],
[2569476,"비둘기낭 폭포",38.0798,127.2169,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e4ad13fb-6e39-413c-a5e5-ac8c42a20899","경기 포천시"],
[2570207,"능파대",38.2964,128.5499,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9922e65b-c4df-4d87-80a4-50ee59000cd7","강원 고성군"],
[2589349,"서울식물원",37.5692,126.8360,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fe1b5bc6-69da-4785-8235-6ae504c267c7","서울 강서구"],
[2602619,"물의 정원",37.5575,127.3132,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0c4dea12-e5a9-44ca-af45-8aab92b1042b","경기 남양주시"],
[2605817,"태화강 국가정원십리대숲",35.5469,129.2932,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=45183c7e-220c-46ac-a32e-270fc7e03fb9","울산 중구"],
[2606116,"군산호수 둘레길",35.9378,126.7464,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=02757837-2cad-4c30-9981-5fc94f02cdeb","전북 군산시"],
[2606226,"바람새마을 소풍정원",37.0117,127.0197,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=124f30fb-6767-4794-b519-44adf357b2a5","경기 평택시"],
[2606230,"국립달음산자연휴양림",35.3027,129.1854,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=514f6748-754e-4f17-8bd6-6ad785ffed0f","부산 기장군"],
[2606725,"곡교천 은행나무길",36.8002,127.0193,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=945d59a2-63f1-4c28-bba7-4212c2f97217","충남 아산시"],
[2606922,"안면도수목원",36.4968,126.3550,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=de72ce7f-021f-4247-8b0d-bb6d89973377","충남 태안군"],
[2612170,"양천구 둘레길 산림형코스",37.5098,126.8724,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9cd5b88d-bb47-4246-93d5-a5ea5204bfbc","서울 양천구"],
[2613122,"고성 장산숲",35.0593,128.3267,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c4e069b8-f695-4ff2-a589-91c0e2bb2ab7","경남 고성군"],
[2613313,"황장목 숲길",37.4047,128.0471,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7e9a69be-ae9a-47b2-b76f-2c108d7d2a99","강원 원주시"],
[2613436,"원주 반계리 은행나무",37.2943,127.7896,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=551fd0d7-acd2-4d23-82be-c045ee784d06","강원 원주시"],
[2613628,"서어나무 숲",35.4217,127.5212,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8eee72cf-6bd3-4116-948e-1955c03aa63e","전북 남원시"],
[2613675,"미술관 자작나무숲",37.4928,128.0501,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=50722132-3a88-426e-9bf0-46e19b61605b","강원 횡성군"],
[2614769,"광석대",35.1187,127.0155,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=76d5e735-5f76-46e4-9ecd-abf9ac05b376","전남 화순군"],
[2614783,"무등산 정상3봉",35.1244,127.0091,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=43fcb42f-bd53-485e-be74-71d775c9927c","광주 북구"],
[2614826,"서석대",35.1207,127.0029,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=422d75ec-a6eb-4def-8626-0009ab1f2446","광주 동구"],
[2614828,"시무지기 폭포",35.1441,126.9890,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a887ce4a-43d2-4500-9b03-0e6cf13967c9","광주 북구"],
[2614852,"입석대",35.1172,127.0026,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=741ab9dc-0c5e-4130-97a4-6509aeb310f0","전남 화순군"],
[2615028,"서귀포 하논분화구",33.2544,126.5462,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d2c6549c-9430-4cc9-9152-bc255c0d08b8","제주 서귀포시"],
[2615384,"부귀 메타세쿼이아길",35.8073,127.3229,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f0304f7a-2aa4-4107-b4f4-11f50eba99f6","전북 진안군"],
[2616104,"요선암 돌개구멍",37.2969,128.2630,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f5ecbda6-07c1-4870-ab6f-a9ef0055e526","강원 영월군"],
[2616190,"곡성 메타세쿼이아길",35.2955,127.3008,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0f79de28-7f1d-4846-9a0e-dcce1bcb71d9","전남 곡성군"],
[2633910,"물맑음수목원",37.7058,127.2956,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a8478b3a-33de-48a5-bb0a-00990637399c","경기 남양주시"],
[2637753,"평창 육백마지기",37.4068,128.5116,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=50ad99d0-62f9-43b5-b322-31d627af1adb","강원 평창군"],
[2638586,"월류봉 둘레길",36.2343,127.8917,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5d7d3d61-3eca-4adf-ab03-1d4bfcd2a839","충북 영동군"],
[2648073,"거제식물원",34.8568,128.5781,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=728bd2bc-5026-4db6-bbd3-291f81ed4be3","경남 거제시"],
[2648994,"구례 섬진강 벚꽃길",35.1792,127.4697,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ab7a71d5-2438-4bd3-a604-d9963f813140","전남 구례군"],
[2649975,"광명동굴",37.4243,126.8649,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=50cb94cb-ffd1-4ffb-9706-2192df624dcb","경기 광명시"],
[2650371,"재약산 사자평",35.5827,128.9870,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a63706bb-49c3-43e0-a7dd-b4149cdd70c6","경남 밀양시"],
[2652458,"청암 하동호 산중호수길",35.1626,127.7852,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=59ab3819-3ca4-4b01-8b96-8e4691c9baa1","경남 하동군"],
[2653096,"김포한강야생조류생태공원",37.6548,126.6994,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=79388baa-3ee3-4d56-baf1-7efad43a235c","경기 김포시"],
[2654624,"동탄호수공원",37.1702,127.1077,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d9f97ce0-7cca-4dd0-9a58-a0a353bc3d4f","경기 화성시"],
[2656383,"용지호수공원",35.2321,128.6810,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c40e3e31-fd33-4073-8798-b3fac60b352b","경남 창원시"],
[2658237,"뜬봉샘생태공원",35.5921,127.5013,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=08f33b0e-b2e1-413f-99e3-3651d4e996ae","전북 장수군"],
[2661431,"벌영리 메타세콰이어길",36.5303,129.3841,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5e84f92b-4d28-402f-9835-ddde25d7d74a","경북 영덕군"],
[2661447,"여수 가사리 생태공원",34.7483,127.5945,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5e6faedd-6943-4975-8e11-8f97e927133b","전남 여수시"],
[2661475,"회동수원지",35.2573,129.1108,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=29201574-cf4a-472e-8998-e4f633a448b5","부산 금정구"],
[2661698,"한탄강 주상절리길",38.0798,127.2169,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9b73194a-f0ed-4e3e-bdd2-40546df4001c","경기 포천시"],
[2661848,"한라산 둘레길 천아숲길",33.3971,126.4600,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=60a8c2fc-c233-418f-ad94-ab1927862842","제주 제주시"],
[2662724,"머체왓숲길",33.3305,126.6739,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6bf7c910-7326-40c3-b02f-0b7486c0f556","제주 서귀포시"],
[2662855,"광교호수공원",37.2750,127.0653,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c9d1fc7c-4b47-4029-ac90-1f6f50f5c352","경기 수원시"],
[2662927,"물왕호수",37.3828,126.8301,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=745242d4-0038-4642-b097-3301acb84ba4","경기 시흥시"],
[2669961,"회남재 숲길",35.2387,127.7054,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1760828f-7aed-4bde-89a8-a651b8e157e2","경남 하동군"],
[2675068,"국립세종수목원",36.4986,127.2857,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=32f6738a-556c-40b8-a4be-94b487d7f491","세종 세종시"],
[2675086,"송정 박상진호수공원",35.6096,129.3785,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6e034605-1e2a-4fc4-b717-d47f64a2c7bc","울산 북구"],
[2675098,"푸른수목원",37.4820,126.8237,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4c5518d3-0f55-4f19-839a-145877c7c313","서울 구로구"],
[2676837,"단양 보발재",37.0352,128.4730,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=382f00f8-b167-4b3a-b52a-bf64dd3f2af1","충북 단양군"],
[2680458,"서리지 수변생태공원",35.9670,128.5642,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a8f9a910-3120-4310-bd35-3901cf97b1ae","대구 북구"],
[2681536,"망경대산자연휴양림",37.1839,128.5935,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5b0bb120-5321-421a-94e6-4eb13971b8d4","강원 영월군"],
[2699685,"데미샘",35.6583,127.4742,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=31e5832e-6f44-4a4b-b149-7ced6f7265ae","전북 진안군"],
[2699943,"쇠점골계곡",35.5803,128.9819,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=64228b13-a20e-4a60-a63a-ff0721f35ef0","경남 밀양시"],
[2702327,"구룡령 옛길",37.9100,128.5014,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=21e1b254-d0f4-45a3-991d-d6099f5e14a3","강원 양양군"],
[2702339,"소양강둘레길",38.0581,128.1672,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=22880c42-5dee-44e6-b6e7-bf6531db17c7","강원 인제군"],
[2704698,"만항재",37.1486,128.8990,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7f27af3a-e84a-4618-a032-3c052fb4a622","강원 정선군"],
[2704700,"영양 자작나무숲",36.7430,129.2653,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8984ca09-107b-46ee-9c3a-98e0eb570036","경북 영양군"],
[2705087,"완주상관편백숲",35.7325,127.1949,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=11c64e01-2fab-4504-b2f8-0fe7ffb1b1a9","전북 완주군"],
[2706626,"무주 향로산 자연휴양림",36.0240,127.6699,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7ae125a6-0d48-4ece-a751-32908422bf84","전북 무주군"],
[2708067,"청주 가로수길",36.6221,127.4051,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3b51701e-dbfc-4be7-80d0-a9b40814badb","충북 청주시"],
[2710586,"공지천유원지",37.8746,127.7096,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=54cd87ec-90b0-4d08-9776-aa3386be2269","강원 춘천시"],
[2712562,"국립아세안자연휴양림",37.7738,126.9422,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=69adf045-a111-4fa8-ad1a-040dcaaa26dd","경기 양주시"],
[2715658,"지안재",35.4730,127.7022,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8c824cb2-ec18-4074-bee3-54d59498fe72","경남 함양군"],
[2715684,"내장산 단풍생태공원",35.5090,126.9070,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=854754a8-4396-4d1a-9d63-990acda1d5a6","전북 정읍시"],
[2718413,"동구리호수공원",35.0784,126.9859,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=20846a4e-5864-487e-bd1c-afb81fef4008","전남 화순군"],
[2718744,"함양대봉산휴양밸리",35.5680,127.7153,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5020fcbb-390b-4dd8-9868-3f21be99233c","경남 함양군"],
[2720204,"향수호수길",36.3477,127.6091,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a4f4bfc0-4b1d-4619-9f5f-eb9e330a25ba","충북 옥천군"],
[2720430,"하동 편백자연휴양림",35.1862,127.8402,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e689338a-d06c-4037-aecf-15d96753b035","경남 하동군"],
[2720432,"고창 운곡람사르습지",35.4753,126.6329,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0a040cd6-f77f-4fdb-8c5d-badaf7940469","전북 고창군"],
[2721931,"우로지 자연생태공원",35.9852,128.9539,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=09c5b517-ee1d-451a-82a8-0523a052990a","경북 영천시"],
[2723688,"간월재",35.5482,129.0454,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5ea352b2-e153-4512-aa19-4bf836e4ceb1","울산 울주군"],
[2732252,"고기리계곡",37.3585,127.0443,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2c43a531-0b48-4e46-ae72-b9a1b5815f6a","경기 용인시"],
[2733962,"수성동계곡",37.5822,126.9632,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=05da02eb-f561-4ac1-b490-52ce7519bd84","서울 종로구"],
[2733968,"강서한강공원",37.5860,126.8171,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a7b3c192-027f-44b3-8f22-cee82a8773b1","서울 강서구"],
[2733983,"서울식물원 호수공원",37.5692,126.8360,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1bea53db-293c-461b-8e8f-9498144c0bf4","서울 강서구"],
[2736697,"팔공산하늘정원",36.0234,128.6973,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ed4a7c4e-eeb4-49f6-a6fb-0f4fc05a6559","대구 군위군"],
[2736857,"메타세콰이어길",36.4931,127.1352,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3d2dda30-e2ab-4160-a203-72c427ecb9b6","충남 공주시"],
[2737277,"요강바위",35.4693,127.1899,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d184decf-1674-4546-ae3d-1257cfac3474","전북 순창군"],
[2737308,"빛가람 호수공원",35.0155,126.7904,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=90c3299a-62bd-4372-bb04-e41bf28e8894","전남 나주시"],
[2738039,"의성 점곡계곡",36.4212,128.7494,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=09ad2898-d0f0-48fd-bb48-98eb515bbf9c","경북 의성군"],
[2738669,"천개의향나무숲",35.2267,127.4603,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a306fa6e-8071-4e8a-82c9-f18b3fd98a30","전남 구례군"],
[2738713,"운정호수공원",37.7201,126.7601,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1fef4003-7917-4157-91d1-4bed5620b489","경기 파주시"],
[2738722,"미사호수공원",37.5625,127.1877,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=50965aef-879d-427c-b2d1-bf3ea8e9c9c7","경기 하남시"],
[2742213,"황룡강 생태공원",35.3050,126.7772,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1343f2ad-0262-47b7-8cb9-d3838f7e816b","전남 장성군"],
[2746268,"삼다수숲길",33.4209,126.6666,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d16d9f17-350d-4dc3-89ff-36c38e2cfb8e","제주 제주시"],
[2746399,"황매산 억새군락지",35.4816,127.9822,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7e539dd6-eca2-47db-85f2-e436b3c8eb4b","경남 합천군"],
[2747097,"광교마루길",37.3027,127.0312,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b41015db-e839-4eec-a8ab-ca21a5dd62d6","경기 수원시"],
[2747164,"서운산자연휴양림",36.9424,127.3138,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2c03dbf7-7328-41dc-8ec3-e6a7a39b0dde","경기 안성시"],
[2749319,"고석정 꽃밭",38.1882,127.2955,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a8dcff24-f979-4fdf-a4ed-76234da42c33","강원 철원군"],
[2750859,"아중호수",35.8219,127.1774,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ac669ef6-98d9-4a62-ab6d-6e1ec0005595","전북 전주시"],
[2751265,"옥정호수공원",37.8221,127.0950,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=0d097129-0654-4c6e-b67a-0f032a683dfd","경기 양주시"],
[2751296,"초막골생태공원",37.3491,126.9183,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=98f67153-0379-4cd1-be1e-7645217fe2f9","경기 군포시"],
[2751550,"장흥자연휴양림",37.7582,126.9685,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6aed2c22-2d13-491e-b7f9-caf8efb076a6","경기 양주시"],
[2751870,"청풍호자드락길 괴곡성벽길",36.9442,128.2301,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7489e738-d4b2-456f-bc49-c2e96e40a361","충북 제천시"],
[2752130,"건천편백나무숲",35.8340,129.0741,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=da505efc-aef5-44dd-88b4-6c86feaa3532","경북 경주시"],
[2752308,"온빛자연휴양림",36.2028,127.2525,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=143190b7-8aee-43bd-9c0f-2cc0273e4929","충남 논산시"],
[2752414,"유천생태습지공원",35.9282,126.9759,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b5c587a5-edde-4536-b681-a2c17bf1463f","전북 익산시"],
[2753886,"대가야수목원",35.7285,128.2872,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=23881b45-108f-47e3-b54a-e9fcaffa93a4","경북 고령군"],
[2754972,"국립진도자연휴양림",34.3575,126.1864,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1e42a240-3c65-4992-8ba3-e1be28eb9e34","전남 진도군"],
[2755689,"문동폭포",34.8605,128.6645,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ab2cfcbb-468e-42fe-83a2-0943b9b7850d","경남 거제시"],
[2755696,"구포무장애숲길",35.1977,129.0004,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a623bc7c-84e9-424f-9c61-838e84a5ed06","부산 북구"],
[2755874,"거창창포원",35.6550,127.9396,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=323d1513-5acb-44ad-b19b-cc292044d658","경남 거창군"],
[2756640,"도리마을은행나무숲",35.9185,129.0908,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bbf94157-91fc-4fec-a48d-12b4ca888ad1","경북 경주시"],
[2756689,"경주 핑크뮬리",35.8355,129.2198,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e277a6f2-e49d-4c5d-9a6d-be359d4d8049","경북 경주시"],
[2758192,"올림픽공원 들꽃마루",37.5206,127.1151,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ffcd8d10-e856-457d-af09-708956c134f4","서울 송파구"],
[2759612,"내소사 전나무 숲길",35.6178,126.5876,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=31fe65dd-ff05-4ccb-a521-2d4958bf0dc8","전북 부안군"],
[2759620,"구재봉자연휴양림",35.1290,127.7441,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=450da23d-4594-4b79-ac1c-0d8a22ce4922","경남 하동군"],
[2763805,"안흥유원지",37.2774,127.4506,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9b226db5-a29d-411d-a08c-6b8d30881a3d","경기 이천시"],
[2765253,"나주 은행나무 수목원",35.0514,126.8705,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=edcc2011-58d1-474c-a214-aabcb63680cf","전남 나주시"],
[2766534,"오창호수공원",36.7149,127.4255,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cc7aef7f-5451-4a4a-8eee-2ecc5b5cc1e2","충북 청주시"],
[2769722,"오송호수공원",36.6315,127.3235,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=13395e31-8ccf-4a25-bbfa-ba95e7ee1e4f","충북 청주시"],
[2769739,"생거진천 자연휴양림",36.9241,127.3902,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=73b1a2e2-e784-4d38-8b1b-6653f4c08ca9","충북 진천군"],
[2772184,"칠곡호수공원",37.0481,127.1571,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b9b057c3-2bc3-4927-9b0a-cea74d66741e","경기 안성시"],
[2773297,"워커힐숲길",37.5552,127.1108,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3f67bd39-012b-4618-805e-3583029cb4c7","서울 광진구"],
[2774006,"도롱이연못",37.1973,128.8145,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=83e1c176-ce16-41dd-9247-92f51fe0d7ba","강원 정선군"],
[2774026,"횡성호수길 5구간",37.5456,128.0670,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a84a4209-a4a9-4180-a2a2-58355585dea7","강원 횡성군"],
[2774598,"거례리사랑나무",38.0744,127.6885,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f38c7cc4-f06b-47d8-a719-566c54a77b5d","강원 화천군"],
[2776855,"속초 범바위",38.2147,128.5759,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=78c1cd59-1bae-4f19-aa6e-8964d5944858","강원 속초시"],
[2776862,"미시령옛길",38.2016,128.4857,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=84fc487b-55a8-4849-8fe1-9eeb680a727c","강원 고성군"],
[2778453,"억새군락지",34.8306,128.5937,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2acdd4c0-9d52-47ab-8698-1c2cb3226929","경남 거제시"],
[2778474,"장성호수변공원",35.3550,126.8177,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b8069141-87c0-4a56-a5bc-1c54ebc7c80e","전남 장성군"],
[2778546,"용담호자연생태습지공원",35.8157,127.4619,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5825dc7d-b845-4d22-999d-2a5de6a232af","전북 진안군"],
[2779449,"비밀의 숲",33.4540,126.7554,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1f03190f-fd6b-4e61-b31e-1fa30e3bdde2","제주 제주시"],
[2779539,"아차산 고구려정",37.5583,127.1023,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=235cb4bb-d309-4bc9-9a10-d5d50e47636a","서울 광진구"],
[2781614,"도선굴",36.1055,128.2975,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=13eabe09-6e2f-4561-b50e-ba19c2ede827","경북 구미시"],
[2782406,"덕산 메타세쿼이아길",36.6879,126.6586,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f3d9451c-e44a-41f6-96eb-8fdcd1024884","충남 예산군"],
[2783363,"북한산 백운대",37.6583,126.9909,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4ee2c38e-d655-43e8-9878-a6abf00743fa","서울 강북구"],
[2783698,"홍제폭포",37.5807,126.9376,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1ceffe4b-1989-46ff-9bc6-d566faee8924","서울 서대문구"],
[2783878,"기지제·기지제 수변공원",35.8388,127.0650,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a6697f8b-774c-4ce6-a25d-b33019660e1a","전북 전주시"],
[2784167,"가야산생태탐방원",35.8341,128.1537,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=25530ea2-bad4-48eb-88dc-70a8fd63aaa0","경북 성주군"],
[2784332,"통도사 자장암",35.4871,129.0526,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=006730a9-6bf4-4b5d-8e6b-344fb6563372","경남 양산시"],
[2785992,"내원계곡",35.3003,127.8100,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=52a226a9-0ed9-4b3e-9ec6-1166156f1fc8","경남 산청군"],
[2786064,"가좌산대나무숲길",35.1614,128.1027,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=57cc4606-a356-4379-9273-fb88b657fd35","경남 진주시"],
[2788991,"남대천연어생태공원",38.0981,128.6398,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1096d353-aca5-4074-b4c4-d1801aa8835f","강원 양양군"],
[2789629,"무건리 이끼폭포",37.2590,129.1099,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4813ac8a-5791-44a9-9e26-9f189048ada7","강원 삼척시"],
[2792757,"밀양아리랑길 영남루 수변공원길",35.4922,128.7579,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f6849ed9-fa94-4c23-9b0a-072c798e6cd7","경남 밀양시"],
[2792766,"밀양아리랑길 금시당길",35.4798,128.7725,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=735dc929-6e5f-4794-830a-46ab12a94b7d","경남 밀양시"],
[2795081,"완도자연휴양림",34.3527,126.7024,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b646a515-48a5-4a68-8d83-de8a0f3bcc45","전남 완도군"],
[2795891,"대원사계곡길",35.3557,127.8078,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=556ac726-4d66-4018-83fb-0310711e0311","경남 산청군"],
[2798935,"국민의 숲 트레킹 코스",37.6884,128.7457,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4c660c24-8a6a-4ddf-bf65-14cee000f540","강원 평창군"],
[2799143,"월정사 적멸보궁",37.7312,128.5920,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=915c1473-f531-41ea-922d-ecda3ff4daa6","강원 평창군"],
[2814812,"기차산 해골바위",35.9701,127.3455,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a17180d4-ed21-4b19-875c-9572a8ddad79","전북 완주군"],
[2820737,"베틀바위",37.4635,129.0194,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8a8dd9d2-93c6-4acb-a0c8-de2af15a329c","강원 동해시"],
[2822573,"광주 수완호수공원",35.1879,126.8202,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=51285f8d-4f03-427d-af63-f0cb1e744ad2","광주 광산구"],
[2824534,"성성호수공원",36.8476,127.1284,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5addd661-68b0-4539-94a3-3bbd01d1c4ef","충남 천안시"],
[2827407,"상관 공기마을 편백숲",35.7393,127.2036,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=745b08bc-a552-4fd8-ab66-95c9ab0b5e56","전북 완주군"],
[2829486,"천북 청보리밭",36.4800,126.5310,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4fb1ac37-7357-43b6-90ca-424e0df906a5","충남 보령시"],
[2829793,"당진 용천굴",37.0366,126.5596,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5c93c6d7-e75f-43e8-9df5-a1b00f7e9b46","충남 당진시"],
[2841245,"임진강 댑싸리정원",38.1313,127.0172,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ddbbd6a7-e4d1-492e-964f-2a516505970d","경기 연천군"],
[2854521,"산방산유채꽃밭",33.2424,126.3139,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=65828aaf-c8aa-4540-896b-2f1ad5fc916b","제주 서귀포시"],
[2865675,"거창은행나무길",35.7157,127.9280,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7ad5b4ec-25d2-4e41-a282-3a5dfaa675c2","경남 거창군"],
[2914808,"고모호수공원",37.7940,127.1643,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6c69e735-aa2d-467d-8ce3-b0c8dde099d3","경기 포천시"],
[2946402,"한벽굴",35.8119,127.1606,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c703625c-e5a5-4476-abd8-ded548ba0f33","전북 전주시"],
[2990283,"다산 좌학리 은행나무 숲",35.8115,128.4307,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=681ad537-37f0-4bdc-8e25-322dec68df5f","경북 고령군"],
[2998586,"죽령옛길",36.8824,128.4429,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=18f1c3af-415f-440b-94d8-057b7a582323","경북 영주시"],
[2998724,"성모솔숲마을",35.7275,128.5679,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=df624784-db89-4364-a702-f4e0cdceec9a","경북 청도군"],
[3000149,"고흥 작약 꽃밭",34.5899,127.4932,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4ea8789c-e2ee-44ce-90bc-1b435c255ee5","전남 고흥군"],
[3007368,"남한산성 탐방로",37.4781,127.1840,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5ceb9fdf-ad8d-4a6e-a0aa-2740dce95e93","경기 광주시"],
[3008392,"성읍녹차동굴",33.3819,126.7911,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=42591401-def0-43d4-aa53-8abd3c2ce006","제주 서귀포시"],
[3011204,"명성산억새밭",38.0823,127.3419,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=72029523-5e5a-43da-8374-96db5d5782d2","경기 포천시"],
[3013790,"팔당유원지",37.5410,127.2534,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=dc4ca2dd-7ed2-4e0f-9131-7180d2c2eab4","경기 남양주시"],
[3015120,"동의보감촌한방자연휴양림",35.4351,127.8247,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f16903db-4b56-4f4f-a01c-b17bfde72994","경남 산청군"],
[3016047,"두왕 메타세쿼이아길",35.5156,129.2918,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a7b30a58-979b-4a39-8c61-482cde1513a2","울산 남구"],
[3022685,"청천호 둘레길",36.3889,126.6412,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ce485a71-713d-40d7-8c3a-5a7912aecd99","충남 보령시"],
[3022828,"송지호둘레길",38.3362,128.5176,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9e9a9959-a2c4-4f42-a2ee-165cbc1617c6","강원 고성군"],
[3029498,"맥문동숲길",35.1830,126.9158,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a05787f0-58af-4125-acfc-ec740302baf0","광주 북구"],
[3029586,"쇠목재",35.3873,128.2025,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=37231609-f7d7-4cc3-873a-f886f3753377","경남 의령군"],
[3029995,"송도솔밭도시숲",36.0436,129.3754,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a623955c-965d-41e1-8ddb-37e91df4a664","경북 포항시"],
[3031271,"신정호수공원",36.7753,126.9799,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2c74293f-8097-4737-8644-7d6534f271b4","충남 아산시"],
[3031918,"금광호수공원",36.9982,127.3278,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3df8ffdb-6a63-4f26-942b-4719083c5cfb","경기 안성시"],
[3032505,"경북천년숲정원",35.8119,129.2421,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=445b1c8e-aff9-42c0-8d4f-d02aeeea27eb","경북 경주시"],
[3032506,"헤이리무장애노을숲길",37.7902,126.7024,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a0e3dbba-9d3b-4c2f-8a71-53f5661375fb","경기 파주시"],
[3036634,"문치재",37.3669,128.7985,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b6bdee8c-1818-44f3-a07d-98e6aa57485f","강원 정선군"],
[3066726,"주천생태공원",35.9717,127.4354,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=13d734cf-109a-4f46-9624-c3caa59918c1","전북 진안군"],
[3069995,"원주섬강자작나무숲둘레길",37.4254,127.8984,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2b9ce3bf-bed9-406d-9f55-de2249dff69e","강원 원주시"],
[3072040,"해산령",38.1894,127.7994,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=02a0e89a-4ae2-48fc-8f7c-8fcc0965adc7","강원 화천군"],
[3074683,"장수동은행나무",37.4604,126.7697,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2d08f1ae-4591-4ee4-881c-c1ef29c6e843","인천 남동구"],
[3075506,"광탄리유원지",37.5124,127.6366,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ac57a3d2-f31e-4a7b-8172-f6d6ae9020e7","경기 양평군"],
[3075744,"수태골",35.9874,128.6792,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8f585c67-d0dd-4e22-8307-ed7b6cc423b4","대구 동구"],
[3076051,"일월수목원",37.2881,126.9770,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c0ba13bb-6ee0-4687-a4a0-79e157800762","경기 수원시"],
[3078020,"쌍계루",35.4400,126.8842,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=91649706-6dd7-430a-8cd2-7ade0aa5595a","전남 장성군"],
[3079629,"진달래동산",37.4999,126.8003,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=66aa068f-0945-4305-b375-836c11d46f63","경기 부천시"],
[3079931,"태화강억새군락지",35.5471,129.3598,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c0cb860d-d475-4c8d-af80-94b8cb1feb87","울산 북구"],
[3081125,"일월호수공원",37.2858,126.9746,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=90dd6e1e-a217-4694-a028-60ea02d6bd52","경기 수원시"],
[3090595,"입화산자연휴양림",35.5780,129.2801,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e38d2a0a-887b-412a-9286-80bf510479df","울산 중구"],
[3302532,"발왕산 천년주목숲길",37.6509,128.7056,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=539dff04-daea-4a2e-a188-8fe162d4681e","강원 평창군"],
[3321355,"용인자작나무숲",37.1113,127.3526,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9b9183e0-d23b-44de-b8ea-6cca7536760b","경기 용인시"],
[3336522,"통일전 은행나무길",35.7982,129.2423,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9a31fb91-ac2b-4bf0-a018-e3d9ed6dcdf6","경북 경주시"],
[3376911,"산수유 자연휴양림",35.3010,127.4625,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b226506e-eab1-4391-a191-99dcb28cc588","전남 구례군"],
[3377187,"자굴산 자연휴양림",35.3789,128.2128,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5632348a-a703-469a-aa3a-ab3c25f8700a","경남 의령군"],
[3407176,"기찬 자연휴양림",34.6935,126.5989,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=75ff5f9d-a172-47f4-92d1-e11060284314","전남 영암군"],
[3413142,"광주시립수목원",35.0906,126.8824,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=befac9a7-e006-4a78-b8f9-f17e5182235c","광주 남구"],
[3422005,"합천 운석충돌구",35.5338,128.2180,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2fbb3b28-a049-4b2c-a2b8-d2f859827b70","경남 합천군"],
[3447787,"성흥산 사랑나무",36.1954,126.8996,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6268d604-fd6e-4868-a650-c63be94f0baf","충남 부여군"],
[3489111,"철암단풍군락지",37.1266,129.0428,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7cbc10d7-2e8f-4067-bf77-06dacf552fec","강원 태백시"],
[3495002,"추정리 메밀밭",36.5828,127.6113,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ba265084-0162-4019-b74f-9e18b4d16c85","충북 청주시"],
[3500117,"치악산 바람길숲",37.3525,127.9521,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8ad6a304-f498-4195-bd0a-3565fc2e6213","강원 원주시"],
[3504884,"수락 휴",37.6811,127.0900,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=01ad71d1-730c-4609-906b-d5d09261b766","서울 노원구"],
[3526341,"서울둘레길 호암산코스",37.4682,126.9463,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=64bb35d3-487d-4ba2-9042-72b6a0469db7","서울 관악구"],
[3545033,"칠곡 말하는 은행나무",36.0079,128.3261,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9a2c5682-679f-4059-b198-58669838b2a2","경북 칠곡군"],
[3576903,"구로피크닉가든",37.5031,126.8728,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d84a85bc-ffd8-47fb-982a-97bf7e2a5a64","서울 구로구"],
[3580954,"운일암반일암 구름다리",35.9762,127.4048,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=be1dbf2a-672a-4267-a0f8-6a64449d83f7","전북 진안군"],
[3588718,"갑천 생태호수공원",36.3349,127.3513,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fa4dd789-7b02-4c4b-9d26-5c2fed356a83","대전 서구"],
[4010144,"선자령",37.7225,128.7447,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=80d9b202-245b-41d9-82cc-53f0de0f829c","강원 평창군"],
[4039603,"안양수목원",37.4191,126.9360,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4a2fbc23-25d8-4c54-a1d1-39ed34bac41a","경기 안양시"],
[4041053,"장령산자연휴양림 숲속동굴",36.2449,127.5547,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ce40f9c9-b6b6-46e0-b31e-91a8ca78e63d","충북 옥천군"],
[4054732,"김제 메타세쿼이아길",35.7744,126.8140,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ae5405ad-3252-4d71-9bde-c7b87148ff1f","전북 김제시"],
[4060180,"원주 소풍길 운곡솔바람숲길",37.3571,128.0132,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a2486745-0cb1-4ba3-b8e9-17bd9fb75f0d","강원 원주시"],
[4060204,"순창 양지천 꽃잔디길",35.3734,127.1479,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ccfd7597-2db1-42d4-bd11-9172d2d807e8","전북 순창군"],
[4065859,"종로둘레길 낙산 코스",37.5718,127.0081,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=fadee6da-51f4-4097-b9cc-2dcb29294f60","서울 종로구"],
[4067660,"용두산 생태공원",35.4800,128.7663,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=18e4f17d-32d1-4ec6-86ad-b86f4948eeb9","경남 밀양시"],
[4067984,"수원화성 성곽길",37.2774,127.0173,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ead7c6de-36e5-4d6c-9a9f-4440195f640b","경기 수원시"],
[4068707,"남산자락숲길",37.5538,127.0166,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cc0ec68e-6db1-420b-86d2-d65abff32771","서울 중구"],
[4078125,"부천자연생태공원",37.5051,126.8158,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=58dba5d8-f62e-413f-96de-0b643c55cf74","경기 부천시"],
[4082002,"환호공원식물원",36.0726,129.3889,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=ff9cc840-ef88-4711-91fe-1ed3aa9d9274","경북 포항시"],
[4086987,"국립금산자연휴양림",36.0043,127.4586,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=be5e782d-1682-431a-a137-94450c1c195e","충남 금산군"],
[4114539,"국립정원문화원",35.3668,127.0385,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=21fa407a-13d1-4f2a-ad75-4a495200435a","전남 담양군"],
[4114585,"한티억새마을",36.0163,128.6280,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8d21aa27-74d4-44d4-aa7c-7ad9398c3065","경북 칠곡군"],
[4134831,"대운산자연휴양림",35.4179,129.2089,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e0117a8e-f756-44d7-8bf4-8bc349258209","경남 양산시"],
[126130,"달성공원",35.8740,128.5781,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a1aed282-6317-431d-94e0-926e757eca0f","대구 중구"],
[128918,"양평 두물머리",37.5336,127.3175,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=12b39fc7-21c7-4364-9a78-b12fb80625ca","경기 양평군"],
[1906334,"동대문역사문화공원",37.5661,127.0096,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=50be22bb-73b3-4f85-8ff3-ef9a878c41a4","서울 중구"],
[649968,"우화정",35.4864,126.9102,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9a3bab9c-9459-4b12-9222-0a739eaef8fc","전북 정읍시"],
[127804,"제천 의림지와 제림",37.1741,128.2081,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=86edbeb4-1a9f-4af2-b255-0bfa4080009b","충북 제천시"],
[2783317,"용산공원 부분개방부지",37.5230,126.9892,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=57ab0f19-79e3-48fc-af03-f84c012f4360","서울 용산구"],
[128040,"율동공원",37.3766,127.1524,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8fd5b298-072d-4091-a8bf-1205c53228e9","경기 성남시"],
[128623,"중앙탑공원",37.0167,127.8664,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=db7af9f5-2f2b-43b1-994d-9afdea9747fb","충북 충주시"],
[2784646,"한탄강 물윗길",38.2066,127.2702,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=370106da-7333-4e1d-82c8-cc75639fa454","강원 철원군"],
[126131,"대구두류공원",35.8487,128.5591,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=37559474-c89b-449c-8ff1-7130cf666c72","대구 달서구"],
[2654601,"화랑대 철도공원",37.6245,127.0931,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=31f4c3c5-a24c-4a0e-8858-a1395f53d2a1","서울 노원구"],
[2615364,"사양제",35.7690,127.4129,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c73fef2c-57c1-421c-be57-9a29ece4dfd7","전북 진안군"],
[1627890,"용담호",35.9345,127.4987,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3dc23108-c5b0-4c71-8378-4cac310ebb45","전북 진안군"],
[129501,"낙산공원",37.5805,127.0065,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1df77eeb-5475-4ff0-96af-ad0ebb487d60","서울 종로구"],
[126320,"덕진공원",35.8475,127.1219,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e0839bf3-ec41-4706-b649-6d0ade3f28d3","전북 전주시"],
[2654607,"하늘공원",37.5691,126.8863,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=523afe08-91c3-4856-bc3f-e41d4a095a56","서울 마포구"],
[126485,"남산공원",37.5556,126.9922,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1234fb82-2faa-4cb7-a74c-929dd381ce32","서울 중구"],
[125872,"충주호",36.9581,128.0400,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3fbe4497-735b-4e79-9aae-7a46f64a7739","충북 충주시"],
[126532,"올림픽공원",37.5205,127.1208,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d0f54628-fd00-4308-aef1-41a7baccd844","서울 송파구"],
[1624755,"설봉공원",37.2797,127.4279,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=454f5198-0fc9-42c4-8a7c-e8db0cc12c46","경기 이천시"],
[129142,"환호공원",36.0661,129.3941,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=665a31f9-3971-492b-bbbf-bf8e91089fe5","경북 포항시"],
[129507,"청계천",37.5696,127.0051,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=8081a10d-71ab-49da-bd73-f53004e8c5b7","서울 종로구"],
[2998878,"앞산빨래터공원",35.8324,128.5657,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=81acedac-8184-42e8-abc7-49be9687b162","대구 남구"],
[127565,"영랑호",38.2153,128.5813,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=68d2a899-6029-49c9-8b29-7caf60248d8f","강원 속초시"],
[125984,"서동공원과 궁남지",36.2697,126.9123,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f76dbbd4-9d90-4b44-8bb1-04002a1cda12","충남 부여군"],
[3520435,"철도문화공원",35.1785,128.0893,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=29984f21-8f8d-46da-9dfa-5636ec60bd12","경남 진주시"],
[753981,"몽마르뜨공원",37.4965,127.0040,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=166544d4-2990-40c7-82ec-873daf4c604e","서울 서초구"],
[126499,"용산가족공원",37.5247,126.9777,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=3c515524-840e-434e-aec7-41cd8ed8d7b0","서울 용산구"],
[125519,"자유공원",37.4752,126.6223,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b8f6a709-8cee-4bc4-a158-552b62e69e63","인천 제물포구"],
[2666753,"충주 탄금호 무지개길",37.0167,127.8651,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=e93453dd-8235-4eea-8cb3-36fb4dcaaff3","충북 충주시"],
[3058179,"물빛나루쉼터",35.1815,128.0766,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4b708978-8f47-4091-b5b8-7ec2e589dec6","경남 진주시"],
[126133,"경상감영공원",35.8720,128.5923,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f6976732-3946-4294-a4c3-a032efc71b6c","대구 중구"],
[2615477,"팔당물안개공원",37.5103,127.3157,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=27a5474d-b5c8-42ef-9df1-afde641aa93e","경기 광주시"],
[126737,"창녕 우포늪",35.5518,128.4140,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=2db29066-b1a6-4745-bea1-7e76f905c8c5","경남 창녕군"],
[127544,"수봉공원",37.4598,126.6633,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=7091e4d4-95b2-4e68-8d2f-b3c3a182a01c","인천 미추홀구"],
[2773409,"서리풀공원",37.4908,126.9997,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b25e9376-da2a-42f3-86b5-e33b5a994828","서울 서초구"],
[2748404,"낙안돌탑공원",34.9069,127.3462,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=edda5cb5-5fdc-4dab-a023-3167d8b456d2","전남 순천시"],
[126551,"옥정호",35.6369,127.1360,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=abd6467b-0e66-483d-98b9-089ae8637a91","전북 임실군"],
[2663341,"부산시민공원",35.1655,129.0558,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=cc424aef-49e3-4d0a-a8e2-2e25682f2e44","부산 부산진구"],
[250440,"고흥 유자공원",34.5724,127.2353,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=db3c97d8-260a-48ee-8905-0478c8d82fc8","전남 고흥군"],
[2709541,"교동 연화지",36.1435,128.0981,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=c340f8ae-9743-484f-b9d1-323b8e603b7c","경북 김천시"],
[1114020,"파리공원",37.5345,126.8772,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4917148f-74d9-4129-ad9f-5abbe818e63f","서울 양천구"],
[126838,"뿌리공원",36.2845,127.3884,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1abd5b8d-59a0-4aca-a3a5-04b64cee320d","대전 중구"],
[125514,"안양예술공원",37.4191,126.9196,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=d09b81b0-9f47-4cbe-a3ca-6a617e9beec3","경기 안양시"],
[126704,"부천 중앙공원",37.5006,126.7637,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=39e0c0c8-0bdf-4c97-a351-d493f298f25f","경기 부천시"],
[4058143,"상대포역사공원",34.7613,126.6175,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=bb0a3f94-6fd9-450f-a9a9-c72ad8ee90e5","전남 영암군"],
[2751647,"당정뜰",37.5507,127.2224,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9dbb112a-25b6-4973-9c6d-56138d1acb44","경기 하남시"],
[2744478,"이곡장미공원",35.8580,128.5148,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=35692725-e217-4281-b65d-1943c4e68a48","대구 달서구"],
[2043017,"충주 풍경길 종댕이길",36.9786,127.9965,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6fc94f54-4b43-4884-9dd9-5270b10d7191","충북 충주시"],
[2743841,"당남리섬",37.3947,127.5424,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6cae97fa-f7f3-4c5a-a264-600d7751aa38","경기 여주시"],
[126830,"부산진성공원",35.1359,129.0611,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=602fa7be-c063-4e3a-b9d8-9198d080ba2b","부산 동구"],
[126572,"적벽강",36.0508,127.5911,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=9381a9bb-b0c2-4b1f-87ce-9b04bf233066","충남 금산군"],
[2854739,"모담공원",37.6486,126.6872,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=b7aaa98e-485d-4978-a908-3f3ffbf2e40b","경기 김포시"],
[127372,"성남 중앙공원",37.3803,127.1212,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=a4573661-ac28-4dce-860e-318bed028dae","경기 성남시"],
[126605,"파로호",38.1191,127.9864,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f4ed0c73-ca6c-42fb-bdd3-8aa09d10a0e9","강원 양구군"],
[250453,"쌍암공원",35.2234,126.8439,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=18ee051a-6177-43c2-be25-94ce4029d8ad","광주 광산구"],
[125874,"백마강",36.2899,126.9075,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=dabf16c6-e527-4c81-8212-075ca7d13831","충남 부여군"],
[2763779,"태평성대경상감영공원",36.4204,128.1797,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=29d7a253-d8ca-4c5f-bf33-83c3110057fa","경북 상주시"],
[2738075,"달빛공원",36.3107,128.8025,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=edb84dd2-3932-423b-a325-5760f0ff6a5f","경북 의성군"],
[2783810,"황룡친수공원",35.1440,126.7744,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=5885c3ff-0b95-4ed0-a308-c30f1bf6301b","광주 광산구"],
[125981,"운주산성",36.6820,127.2415,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=6f60025d-200a-4e12-8ccd-a6ccca26afd8","세종 세종시"],
[126164,"고견사",35.7456,128.0393,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f31b629c-f0a3-431e-a91f-25512da399cf","경남 거창군"],
[2675029,"원적산공원 은행나무숲",37.5131,126.6943,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=1fc288de-ece9-4f82-a09e-c025c9b3c806","인천 부평구"],
[2774103,"강씨봉자연휴양림",37.9687,127.4094,1000,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=4c617257-c561-4ef7-b419-3bb33ec0ab1d","경기 가평군"],
[2777952,"심학산 둘레길",37.7025,126.7043,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=66ad11a2-d061-40c6-94c2-c6b187074aa4","경기 파주시"],
[2782706,"영남용바위",34.5940,127.5068,600,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=f1e68b52-867e-46dd-9580-ce4722a84b3d","전남 고흥군"],
[2998618,"오어지둘레길",35.9267,129.3699,1500,"https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id=15604ccb-038a-46e9-817c-dd268130d461","경북 포항시"]
].map(r=>({id:r[0], n:r[1], q:r[1], lat:r[2], lng:r[3], r:r[4], tour:{cid:String(r[0]), tid:'12', lat:r[2], lng:r[3], addr:r[6], img:r[5]?String(r[5]).replace(/^~/,'https://tong.visitkorea.or.kr/cms/resource/').replace(/^\^/,'https://tong.visitkorea.or.kr/cms/resource_photo/').replace(/\*$/,'_image2_1.jpg'):''}}));

const TOUR_SEARCH_URL='https://apis.data.go.kr/B551011/KorService2/searchKeyword2';
const TOUR_INTRO_URL ='https://apis.data.go.kr/B551011/KorService2/detailIntro2';
const TOUR_KEEP_MS = 30*24*3600*1000;   // 찾은 결과는 30일 기억(인증키 하루 호출 횟수 제한)
const _tourClean = s=>String(s||'').replace(/<br\s*\/?>/gi,' / ').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
function _tourItems(j){ let it=j&&j.response&&j.response.body&&j.response.body.items; it=it?(it.item||it):[]; if(!Array.isArray(it)) it=it?[it]:[]; return it; }

// 이름 + 대략 위치로 관광공사 여행지 하나 찾기 — 이름으로 찾고 그 근처(maxM 안)에서 가장 가까운 것.
//  돌려주는 것: {cid, tid, title, lat, lng, img, addr} / 없으면 {cid:0} / 연결 실패면 null.
//  결과는 기기에 30일(이름+자리 단위). 같은 장소를 여러 번 열어도 한 번만 묻는다.
const _tourFindMem={};
try{ localStorage.removeItem('ps_tour100'); }catch(e){}   // 예전 저장(사진 없는 결과가 30일 남아 있던 것) 지움
function _tourFind(name, lat, lng, maxM, needImg){   // needImg: 대표 사진이 있는 것만
  if(!FESTIVAL_API_KEY || !name || !_validLatLng(lat,lng)) return Promise.resolve(null);
  const key=String(name).replace(/\s+/g,'')+'@'+(+lat).toFixed(2)+','+(+lng).toFixed(2)+(needImg?'+img':'');
  if(_tourFindMem[key]) return _tourFindMem[key];
  const st=S.g('tourFind',{}), c=st[key];
  if(c && Date.now()-c.ts<TOUR_KEEP_MS) return (_tourFindMem[key]=Promise.resolve(c.d));
  const p=fetch(TOUR_SEARCH_URL+'?'+new URLSearchParams({serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot', _type:'json', numOfRows:'30', pageNo:'1', keyword:String(name)}))
    .then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(j=>{
      let best=null, bd=Infinity;
      _tourItems(j).forEach(x=>{
        const t=String(x.contenttypeid||'');
        if(t==='15'||t==='25'||t==='32'||t==='39') return;           // 행사·코스·숙박·음식점은 장소 소개로 안 씀
        if(needImg && !x.firstimage) return;
        const y=+x.mapy, xx=+x.mapx; if(!_validLatLng(y,xx)) return;
        const d=dist(lat,lng,y,xx); if(d<bd){ bd=d; best=x; }
      });
      const d = (best && bd<=(maxM||1500)) ? {cid:String(best.contentid), tid:String(best.contenttypeid||'12'), title:_tourClean(best.title),
          lat:+best.mapy, lng:+best.mapx, img:String(best.firstimage||'').replace(/^http:/,'https:'), addr:_tourClean(best.addr1)} : {cid:0};
      const s2=S.g('tourFind',{}); Object.keys(s2).forEach(k=>{ if(Date.now()-(s2[k].ts||0)>TOUR_KEEP_MS) delete s2[k]; });
      s2[key]={ts:Date.now(), d}; try{ S.s('tourFind',s2); }catch(e){}
      return d;
    }).catch(()=>{ delete _tourFindMem[key]; return null; });
  return (_tourFindMem[key]=p);
}
// 이용시간·쉬는 날·주차·문의·요금 — 관광공사 detailIntro2. 종류(관광지·문화시설·레포츠·쇼핑)마다 칸 이름이 달라 앞글자로 찾는다.
const _tourIntroMem={};
function _tourIntro(cid, tid){
  if(!FESTIVAL_API_KEY || !cid) return Promise.resolve(null);
  if(_tourIntroMem[cid]) return _tourIntroMem[cid];
  const st=S.g('tourIntro',{}), c=st[cid];
  if(c && Date.now()-c.ts<7*DAY) return (_tourIntroMem[cid]=Promise.resolve(c));
  const p=fetch(TOUR_INTRO_URL+'?'+new URLSearchParams({serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot', _type:'json', contentId:String(cid), contentTypeId:String(tid||'12')}))
    .then(r=>r.json()).then(j=>{
      const it=_tourItems(j)[0]; if(!it) return null;
      const pick=re=>{ const k=Object.keys(it).find(k=>re.test(k) && _tourClean(it[k])); return k?_tourClean(it[k]).slice(0,120):''; };
      const d={hours:pick(/^(usetime(?!festival)|opentime)/), rest:pick(/^restdate/), parking:pick(/^parking(?!fee)/), tel:pick(/^infocenter/), fee:pick(/^usefee/), ts:Date.now()};
      const s2=S.g('tourIntro',{}); Object.keys(s2).forEach(k=>{ if(Date.now()-(s2[k].ts||0)>7*DAY) delete s2[k]; });
      s2[cid]=d; try{ S.s('tourIntro',s2); }catch(e){}
      return d;
    }).catch(()=>{ delete _tourIntroMem[cid]; return null; });
  return (_tourIntroMem[cid]=p);
}
// 장소 화면 '정보 더보기'에 붙일 관광공사 정보 한 묶음(소개·홈페이지·이용시간·쉬는 날·주차·문의).
//  pl.tour(100선 묶음에서 온 것)가 있으면 그것을, 없으면 이름·자리로 찾는다(500m 안). 없으면 null.
function _tourPlaceInfo(pl){
  if(!pl || / 근처$/.test(pl.name||'')) return Promise.resolve(null);
  const found = (pl.tour && pl.tour.cid) ? Promise.resolve(pl.tour) : _tourFind(pl.name, pl.lat, pl.lng, 500);
  return found.then(t=>{
    if(!t || !t.cid) return null;
    return Promise.all([_fetchTourDetail(t.cid).catch(()=>null), _tourIntro(t.cid, t.tid)]).then(([c,i])=>{
      i=i||{};
      return {desc:c&&c.overview?c.overview.slice(0,600):'', home:c&&c.urls&&c.urls[0]||'', hours:i.hours, rest:i.rest, parking:i.parking, fee:i.fee, tphone:i.tel, tour:1};
    });
  });
}

// ── 100선 → ⭐ popular 묶음 후보 ──
const _t100Mem={};   // id → 찾은 결과(_tourFind 결과) / 'wait'
function _t100Data(e){ if(e.tour&&e.tour.cid) return e.tour; const st=S.g('tour100b',{}), c=st[e.id]; return (c && Date.now()-c.ts<TOUR_KEEP_MS) ? c.d : (_t100Mem[e.id]&&_t100Mem[e.id]!=='wait' ? _t100Mem[e.id] : null); }
// 명소 글로 셀 것(12-25 사용자: 원적산공원 더보기에 1km 넘게 떨어진 '역 앞 광장' 글이 섞였다): 그 명소 이름이 붙은 글은 반경 안이면, 다른 장소 이름이 붙은 글은 빼고,
//  이름 없는 글(체크인·모먼트)은 국립·도립공원(3km)만 반경 안 전부, 나머지는 600m 안만.
function _t100PostOk(e,p,q){
  if(!DEMO_REAL && _isDemoPost(q)) return false;   // 데모 후기를 껐을 때(js/10-demo.js의 DEMO_REAL)
  if(q.area || !_validLatLng(q.lat,q.lng)) return false;
  const d=dist(p.lat,p.lng,q.lat,q.lng); if(d>e.r) return false;
  const nm=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
  if(q.place && nm(q.place)===nm(e.n)) return true;
  if(typeof _realPlaceName==='function' && _realPlaceName(q.place)) return false;
  return e.r>=3000 || d<=600;
}
function _t100HasPosts(e,d){ const p=(d&&d.cid)?d:e, now=Date.now(); return S.visiblePosts().some(q=>!(q.kind==='moment'&&(now-q.ts)>DAY) && _t100PostOk(e,p,q)); }
let _t100Redraw=null;
function _t100Resolve(e){
  if(_t100Mem[e.id]) return;
  _t100Mem[e.id]='wait';
  // 사진 있는 자료를 먼저 찾는다(12-21 고장 수정: '인천 차이나타운'처럼 관광공사 자료에 사진이 아예 없는 곳이 있다).
  //  검색어 → 보이는 이름의 각 부분(개항장·인천차이나타운 → '개항장', '인천차이나타운') 순서로, 이 장소 반경 안에서 사진 있는 것.
  //  끝까지 없으면 사진 없이 정보만이라도.
  const maxM=Math.max(3000, e.r*1.5), qs=[...new Set([e.q, ...e.n.split('·')].map(x=>x.trim()).filter(Boolean))];
  const tryImg=i=> i>=qs.length ? _tourFind(e.q, e.lat, e.lng, maxM)
    : _tourFind(qs[i], e.lat, e.lng, Math.max(e.r,1000), true).then(d=> (d && d.cid) ? d : (d===null && i===0 ? null : tryImg(i+1)));
  tryImg(0).then(d=>{
    _t100Mem[e.id] = d || {cid:0, fail:1};   // 연결 실패도 기록(이번 실행 동안 다시 묻지 않음) — 대략 위치·글자만으로 보여준다
    if(d){ const st=S.g('tour100b',{}); st[e.id]={ts:Date.now(), d}; try{ S.s('tour100b',st); }catch(err){} }
    // 다 찾으면 피드를 한 번 다시 그린다(사용자가 글을 보며 내려가 있으면 다음에 그릴 때 반영)
    clearTimeout(_t100Redraw);
    _t100Redraw=setTimeout(()=>{ try{ const sc=document.getElementById('s-home'); if(CURTAB==='home' && !_homeSub && (!sc || sc.scrollTop<120)) renderFeed(); }catch(err){} },700);
  });
}
// 명소 k개를 묶음(g)으로. 지역 피드는 base 근처 가까운 6곳 안에서, 홈(homeR)은 전국에서 — 새로고침마다 바뀌게 고른다(_feedMixSeed).
//  maxM: 이 거리 안만(지역 피드). skip(g): 이미 다른 묶음(인기 명소·축제)이 있는 곳 빼기.
function _t100Groups(base, k, maxM, skip, homeR){
  if(!base || !_validLatLng(base.lat,base.lng) || k<=0) return [];
  const pos=e=>{ const d=_t100Data(e); return (d&&d.cid)?{lat:d.lat,lng:d.lng}:{lat:e.lat,lng:e.lng}; };
  let x=((_feedMixSeed||1)^0x5bd1e995)>>>0||1; const rnd=()=>{ x^=x<<13; x>>>=0; x^=x>>>17; x^=x<<5; x>>>=0; return x/4294967296; };
  let all=TOUR100.map(e=>({e, d:dist(base.lat,base.lng,pos(e).lat,pos(e).lng)}));
  let near;
  if(homeR){
    // 홈(12-27 사용자 결정으로 바뀜): 전국에서 무작위 — 내 주변 명소는 검색의 지역 피드가 맡는다(예전 12-22 '반경 안 먼저'는 없앰).
    near = all.map(o=>({o,k:rnd()})).sort((a,b)=>a.k-b.k).map(z=>z.o);
    near=near.slice(0,Math.max(6,k));
  } else {
    near=all.filter(o=>!maxM||o.d<=maxM).sort((a,b)=>a.d-b.d).slice(0,Math.max(6,k));   // 검색 화면 지도 핀(_srchRgPins)은 범위 안을 다 달라고 한다
    near=near.map(o=>({o, k:rnd()*(1+o.d/50000)})).sort((a,b)=>a.k-b.k).map(z=>z.o);   // 가까울수록 앞에 올 확률이 높게
  }
  near.forEach(o=>{ if(!_t100Data(o.e)) _t100Resolve(o.e); });
  const now=Date.now(), out=[];
  for(const o of near){
    if(out.length>=k) break;
    const e=o.e, d=_t100Data(e); if(!d) continue;                 // 아직 찾는 중
    if(!(d.cid && d.img) && !_t100HasPosts(e,d)) continue;        // 사진도 글도 없으면 띄우지 않는다(12-21 사용자: 글자만 있는 묶음은 보기 싫다)
    const p=pos(e);
    const posts=S.visiblePosts().filter(q=>!(q.kind==='moment'&&(now-q.ts)>DAY) && _t100PostOk(e,p,q))
      .sort((a,b)=>_decayRank(b,30)-_decayRank(a,30)||b.ts-a.ts);
    const g={key:'t100:'+e.id, name:e.n, lat:p.lat, lng:p.lng, r:e.r, posts, count:posts.length, t100:1,
      tour:d.cid?{cid:d.cid, tid:d.tid, img:d.img, addr:d.addr}:null};
    if(skip && skip(g)) continue;
    _hotPlaceCache[g.key]=g; out.push(g);
  }
  return out;
}

