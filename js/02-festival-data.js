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

// ── 한국관광공사 TourAPI(searchFestival2) — 진행 중/예정 축제 + firstimage 이미지 ──
async function fetchTourFestivals(){
  const today=new Date(); today.setHours(0,0,0,0);
  // eventStartDate=오늘 → '끝나는 날이 오늘 이후'인 축제(진행 중 + 예정)가 전국 단위로 전부 온다
  //  (12-16 실제 응답으로 확인: 이 값은 '시작일 이후'가 아니라 '이 날짜에 아직 안 끝난 축제' 기준. 전국 180건 안팎이라 한 번에 다 받는다)
  const from=today;
  const params=new URLSearchParams({
    serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot',
    _type:'json', numOfRows:'500', pageNo:'1', arrange:'R', // R: 생성일+대표이미지 → 이미지 있는 것 우선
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
    start:_parseYMD(it.eventstartdate), end:_parseYMD(it.eventenddate),
    sdRaw:it.eventstartdate, edRaw:it.eventenddate,
    desc:(it.addr1||'').trim(),          // 목록 API엔 소개글이 없어 주소로 대체
    url:'', tel:(it.tel||'').trim(),
    contentid:(it.contentid||'').toString().trim(),  // detailCommon2로 홈페이지 조회용
    img:(it.firstimage||it.firstimage2||'').trim(),
    typeId:'15', typeName:'축제·행사',
    src:'tour'
  }))
  .filter(e=> e.title && isFinite(e.lat) && isFinite(e.lng) && e.lat!==0 && e.lng!==0)
  .filter(e=> _evtNotEnded(e, today));
}

// ── 전국문화축제표준데이터(기존) ──
async function fetchStdFestivals(){
  const url=`${FESTIVAL_API_URL}?serviceKey=${FESTIVAL_API_KEY}&pageNo=1&numOfRows=1000&type=json`;
  const res=await fetch(url);
  if(!res.ok) throw new Error('STD HTTP '+res.status);
  const json=await res.json();
  const head=json&&json.response&&json.response.header;
  if(head && head.resultCode && head.resultCode!=='00')
    throw new Error(head.resultMsg||('resultCode '+head.resultCode));
  let items=(json&&json.response&&json.response.body&&json.response.body.items)||[];
  if(items && !Array.isArray(items)) items=items.item||[];
  if(!Array.isArray(items)) items=[items];
  const today=new Date(); today.setHours(0,0,0,0);
  return items.map(it=>({
    title:(it.fstvlNm||'').trim(),
    place:(it.opar||it.rdnmadr||it.lnmadr||'').trim(),
    lat:parseFloat(it.latitude), lng:parseFloat(it.longitude),
    start:_parseYMD(it.fstvlStartDate), end:_parseYMD(it.fstvlEndDate),
    sdRaw:it.fstvlStartDate, edRaw:it.fstvlEndDate,
    desc:(it.fstvlCo||'').trim(), url:(it.homepageUrl||'').trim(),
    img:'', src:'std'
  }))
  .filter(e=> e.title && isFinite(e.lat) && isFinite(e.lng) && e.lat!==0 && e.lng!==0)
  .filter(e=> _evtNotEnded(e, today));   // 진행 중(종료일 미도래) + 예정 모두 포함
}

// ── 한국관광공사 TourAPI(locationBasedList2) — 위치+반경 기반, 콘텐츠 타입별 조회 ──
// contentTypeId 하나(축제/문화시설/관광지)에 대해 (lat,lng) 중심 radiusM 안의 장소를 거리순으로 반환.
async function fetchNearbyByType(type, lat, lng, radiusM){
  const params=new URLSearchParams({
    serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot', _type:'json',
    mapX:String(lng), mapY:String(lat), radius:String(Math.min(radiusM,20000)),
    // E: 거리순. (KorService2엔 조회순 정렬이 없고, 이미지필수 정렬 O/Q/R은 사진 없는 큰 곳까지
    //  걸러버리므로 안 씀.) 사진 없는 큰 곳/작은 곳 구분은 조회 후 개요 길이로 처리한다.
    contentTypeId:type.id, arrange:'E',
    numOfRows:'100', pageNo:'1'
  });
  const url=`${TOUR_LOCLIST_URL}?${params.toString()}`;
  const res=await fetch(url);
  if(!res.ok) throw new Error(`HTTP ${res.status}`);
  const json=await res.json();
  const head=json&&json.response&&json.response.header;
  const code=head&&head.resultCode;
  // 정상 코드(0000/00)가 아니면 권한/한도 등 오류 → 호출한 쪽에서 콘솔에 명확히 출력한다.
  if(code && code!=='0000' && code!=='00') throw new Error(`${head.resultMsg||'API 오류'} (resultCode=${code})`);
  let items=(json&&json.response&&json.response.body&&json.response.body.items)||[];
  if(items && !Array.isArray(items)) items=items.item||[];
  if(!Array.isArray(items)) items=items?[items]:[];
  return items.map(it=>({
    title:(it.title||'').trim(),
    place:(it.addr1||it.addr2||'').trim(),
    lat:parseFloat(it.mapy), lng:parseFloat(it.mapx),
    start:null, end:null, sdRaw:'', edRaw:'',        // 위치기반 목록엔 행사 일정이 없음 → 일정 없이 장소로 취급
    desc:(it.addr1||'').trim(),
    url:'', tel:(it.tel||'').trim(),
    contentid:(it.contentid||'').toString().trim(),
    typeId:type.id, typeName:type.name,
    img:(it.firstimage||it.firstimage2||'').trim(),
    src:'loc'
  }))
  // 사진 없는 큰 곳(상동호수공원 등)도 후보에 남긴다 — 규모 필터는 개요 길이로 뒤에서 처리.
  .filter(e=> e.title && isFinite(e.lat) && isFinite(e.lng) && e.lat!==0 && e.lng!==0);
}

// 축제(15)+문화시설(14)+관광지(12)를 한 번에 조회해 하나의 '가볼 만한 곳' 후보로 병합.
// 타입별로 독립 조회(allSettled)하고, 실패한 타입은 콘솔에 오류를 명확히 출력한다.
async function fetchNearbyPlaces(lat, lng, radiusM){
  const results=await Promise.allSettled(
    NEARBY_TYPES.map(t=>fetchNearbyByType(t, lat, lng, radiusM))
  );
  let merged=[];
  results.forEach((r,i)=>{
    const t=NEARBY_TYPES[i];
    if(r.status==='fulfilled'){
      console.info(`[가볼만한곳] ${t.name}(${t.id}) ${r.value.length}곳 조회`);
      merged=merged.concat(r.value);
    } else {
      const msg=(r.reason&&r.reason.message)||r.reason;
      console.error(`[가볼만한곳] ${t.name}(contentTypeId=${t.id}) 조회 실패 — API 권한/한도 등 확인 필요:`, msg);
    }
  });
  return merged;
}

// 이름 정규화(공백/특수문자 제거) — 중복 판정용
function _normName(s){ return (s||'').replace(/\s+/g,'').replace(/[^가-힣a-z0-9]/gi,'').toLowerCase(); }
// primary(TourAPI, 이미지 우선) → secondary(표준데이터) 순으로 병합, 이름+장소 유사 중복은 제거
function mergeFestivals(primary, secondary){
  const out=[];
  const tryAdd=(e)=>{
    if(!e || !e.title) return;
    // 같은 콘텐츠(contentid)면 즉시 중복 처리 — 서로 다른 장소를 이름 유사로 잘못 합치는 것 방지
    if(e.contentid && out.some(o=>o.contentid && o.contentid===e.contentid)) return;
    const na=_normName(e.title);
    const dup=out.find(o=>{
      const nb=_normName(o.title);
      const nameSim = na===nb || (na.length>=5 && nb.length>=5 && (na.includes(nb)||nb.includes(na)));
      if(!nameSim) return false;
      // 이름 유사 + (위치 3km 이내 OR 장소명 동일) → 같은 축제로 간주
      return dist(o.lat,o.lng,e.lat,e.lng)<3000 || _normName(o.place)===_normName(e.place);
    });
    if(!dup) out.push(e);
  };
  (primary||[]).forEach(tryAdd);
  (secondary||[]).forEach(tryAdd);
  return out;
}
// 병합 결과를 화면용 이벤트 객체로 변환(id/이모지/그라데이션/D-day/이미지)
function finalizeEvents(parsed){
  const today=new Date(); today.setHours(0,0,0,0);
  return parsed.map((e,i)=>{
    const h=_hashStr(e.title+e.place);
    return {
      id:'fst'+i, title:e.title, place:e.place||'장소 미정',
      date:_fmtEvtDate(e.sdRaw,e.edRaw),
      sd:e.sdRaw||'', ed:e.edRaw||'',   // 시작·끝 날짜(YYYYMMDD) — '12월 22일까지' 같은 기간 한 줄(_festWhen)에 쓴다
      emoji:EVT_EMOJIS[h%EVT_EMOJIS.length],
      grad:EVT_GRADS[h%EVT_GRADS.length],
      lat:e.lat, lng:e.lng,
      // 행사 일정이 있으면 D-day, 없으면(문화시설·관광지 등) null → 카드에서 D-day/일정 숨김
      dday:(e.start||e.end)?_daysUntil(e.start||e.end):null,
      ongoing:(e.start||e.end)?_evtOngoing(e, today):false,
      desc:e.desc||'공공데이터 기준 장소 정보입니다.',
      url:e.url||'', tel:e.tel||'', img:e.img||'',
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
  return out;
}
// homepage 링크 배열(기존 시그니처 유지) — 상세 캐시를 재사용.
async function fetchEventLinks(contentId){
  const d=await _fetchTourDetail(contentId);
  return d.urls;
}
// 규모 필터: 사진 있는 곳은 통과, 사진 없는 곳은 가까운 순 상위 N개만 개요를 조회해
//  개요가 충분히 긴(=큰/알려진) 곳만 남긴다. 큰 곳(상동호수공원)은 살고 작은 곳(강줌공원)은 걸러진다.
async function _filterNotablePlaces(list, center){
  const withImg = list.filter(e=> e.img);
  let noImg = list.filter(e=> !e.img && e.contentid);
  noImg.sort((a,b)=> dist(center.lat,center.lng,a.lat,a.lng)-dist(center.lat,center.lng,b.lat,b.lng));
  const pool = noImg.slice(0, NOIMG_DETAIL_MAX);
  const rescued=[];
  const results=await Promise.allSettled(pool.map(async e=>{
    const d=await _fetchTourDetail(e.contentid);
    if((d.overview||'').length >= OVERVIEW_MIN){ e.desc = d.overview.slice(0,500); return e; }
    return null;
  }));
  results.forEach(r=>{ if(r.status==='fulfilled' && r.value) rescued.push(r.value); });
  console.info(`[가볼만한곳] 규모 필터: 사진 있는 곳 ${withImg.length} + 개요 충분(≥${OVERVIEW_MIN}자) ${rescued.length}곳(사진無 ${pool.length}개 조회) = ${withImg.length+rescued.length}곳`);
  return withImg.concat(rescued);
}

// '주변에 가볼 만한 곳' 로드 — locationBasedList로 축제·문화시설·관광지를 내 위치 기준으로 조회해 병합.
// 실패(권한 등)하면 데모 데이터를 유지한다.
let _placesFetchCenter = null;   // 마지막으로 조회한 중심 좌표(위치 크게 이동 시 재조회 판단용)
let _placesFetching = false;
async function loadFestivals(){
  if(!FESTIVAL_API_KEY){
    console.info('[가볼만한곳] FESTIVAL_API_KEY 미설정 → 데모 데이터 사용');
    return;
  }
  const c = _evtBase() || LOC || {lat:37.5172,lng:127.0473};
  _placesFetching = true;
  // 축제(날짜 있음, 전국)와 주변 장소(문화시설·관광지)를 따로 받아 합친다(12-16).
  //  · 축제는 '기간으로 찾는 목록'(searchFestival2)만 쓴다 — 날짜가 붙어 있고 끝난 축제는 오지 않는다.
  //  · '내 주변으로 찾는 목록'(locationBasedList)의 축제는 날짜가 없어 끝난 축제가 섞이므로 버린다(그 목록에서는 문화시설·관광지만 쓴다).
  let places=[], fests=[];
  const [rp, rf] = await Promise.allSettled([ fetchNearbyPlaces(c.lat, c.lng, NEARBY_FETCH_RADIUS), _festivalsCached() ]);
  if(rp.status==='fulfilled') places = rp.value.filter(e=>e.typeId!=='15');
  else console.error('[가볼만한곳] 조회 중 예외:', rp.reason && rp.reason.message);
  if(rf.status==='fulfilled') fests = rf.value;
  else console.error('[축제] 기간 목록 조회 실패 — 축제는 표시하지 않음:', rf.reason && rf.reason.message);
  _placesFetchCenter = {lat:c.lat, lng:c.lng};

  // 규모 필터(사진 없는 작은 곳 거르기)는 장소에만. 날짜가 확인된 축제는 그대로 둔다.
  let notable = mergeFestivals(places, []);
  try{ notable = await _filterNotablePlaces(notable, c); }
  catch(err){ console.error('[가볼만한곳] 규모 필터 실패, 원본 사용:', err && err.message); }
  notable = mergeFestivals(fests, notable);   // 축제 먼저(같은 이름·자리의 장소와 겹치면 축제 쪽을 남김)
  console.info(`[축제] 진행 중·예정 ${fests.length}건(전국) + 주변 장소 ${notable.length-fests.length}곳`);
  _placesFetching = false;

  if(notable.length){
    _evtSrc = finalizeEvents(notable);
    rankEvents(true);
    addFestivalStoryDemos();   // 실제 가까운 장소 주변에 "이야기" 데모 게시물 심기
    renderFeed();
    console.info(`[가볼만한곳] 병합 ${_evtSrc.length}곳 표시 (중심 ${c.lat.toFixed(4)},${c.lng.toFixed(4)})`);
  } else {
    console.info('[가볼만한곳] 실데이터 없음 → 데모 데이터 유지');
  }
}

// 전국 축제 목록은 30분 동안 다시 받지 않는다(위치를 옮길 때마다 주변 장소만 새로 받음)
let _festCache=null;
async function _festivalsCached(){
  if(_festCache && Date.now()-_festCache.ts < 30*60000) return _festCache.list.map(e=>Object.assign({},e));
  const list=await fetchTourFestivals();
  _festCache={ts:Date.now(), list};
  return list.map(e=>Object.assign({},e));
}

// 기준 위치가 조회 중심에서 크게(>10km) 벗어나면 그 위치 기준으로 다시 조회한다.
function maybeRefetchPlaces(){
  if(!FESTIVAL_API_KEY || _placesFetching) return;
  const b=_evtBase(); if(!b) return;
  if(_placesFetchCenter && dist(b.lat,b.lng,_placesFetchCenter.lat,_placesFetchCenter.lng) < 10000) return;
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

