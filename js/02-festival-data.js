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
function _festPrep(list){
  const today=new Date(); today.setHours(0,0,0,0);
  const until=new Date(today.getTime()+FEST_AHEAD_DAYS*86400000);
  const isFest=e=> e.cls ? e.cls==='EV01' : (e.cat2 ? e.cat2==='A0207' : true);   // 새 분류가 없으면 옛 분류(A0207=축제)로
  return (list||[]).map(e=>Object.assign({}, e, {start:_parseYMD(e.sdRaw), end:_parseYMD(e.edRaw)}))
    .filter(e=> isFest(e) && (e.start||e.end) && _evtNotEnded(e, today) && (!e.start || e.start<=until));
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

// ── (지금은 안 씀, 12-16) 한국관광공사 TourAPI(locationBasedList2) — 위치+반경 기반, 콘텐츠 타입별 조회 ──
// 날짜가 없어 끝난 축제가 섞이고 사소한 공원·박물관까지 나와서, 축제는 위의 searchFestival2 만 쓴다.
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
      id:'fst'+(e.contentid||i), title:e.title, place:e.place||'장소 미정',
      date:_fmtEvtDate(e.sdRaw,e.edRaw),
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
// 명소 = 한국관광 100선(12-21 사용자 결정) — 홈 피드의 ⭐ popular 묶음으로 처음부터 띄운다.
//  묶음 하나 = 장소 하나. 글이 있으면 그 장소 글이 옆으로 넘어가고, 없으면 관광공사 사진·이용시간을 보여준다.
//  목록 출처: 대한민국 구석구석 「2025-2026 한국관광 100선 스탬프투어」 84곳(제주올레길은 길이라 뺌)
//   + 100선이지만 스탬프투어에 없는 곳 중 확인된 8곳. 2년마다 새로 발표되면 이 표만 바꾼다.
//  좌표는 '가까운 곳 고르기'용 대략값이다. 실제로 띄울 땐 관광공사 자료(searchKeyword2)로 찾아
//  정확한 좌표·대표 사진·contentid로 바꾼다(기기에 30일 저장 'tour100').
//  [번호, 보이는 이름, 관광공사 검색어, 위도, 경도, 이 장소 글로 칠 반경(m)]
// ═══════════════════════════════════════════════════════════════════════════
const TOUR100 = [
  [1,'뚝섬한강공원','뚝섬한강공원',37.5296,127.0700,600],[2,'서울숲·성수동','서울숲',37.5444,127.0374,600],
  [3,'홍대 레드로드','홍대 레드로드',37.5531,126.9227,500],[4,'N서울타워','N서울타워',37.5512,126.9882,500],
  [5,'롯데월드·석촌호수','석촌호수',37.5096,127.1035,600],[6,'광화문광장·청계광장','광화문광장',37.5725,126.9769,500],
  [7,'청와대 앞길·서촌','서촌',37.5800,126.9700,600],[85,'경복궁','경복궁',37.5796,126.9770,500],
  [86,'창덕궁','창덕궁',37.5794,126.9910,500],[87,'국립중앙박물관','국립중앙박물관',37.5239,126.9803,500],
  [8,'교동도','교동도',37.7760,126.2700,3000],[9,'개항장·인천차이나타운','인천 차이나타운',37.4757,126.6176,600],
  [88,'송도 센트럴파크','송도 센트럴파크',37.3925,126.6390,700],
  [10,'수원화성','수원 화성',37.2870,127.0110,1200],[11,'임진각·파주 DMZ','임진각',37.8890,126.7400,1000],
  [12,'아침고요수목원','아침고요수목원',37.7440,127.3530,600],[13,'두물머리','두물머리',37.5330,127.3140,600],
  [14,'헤이리 예술마을','헤이리 예술마을',37.7890,126.6980,800],[15,'국립현대미술관 과천관','국립현대미술관 과천',37.4300,127.0060,800],
  [16,'한국민속촌','한국민속촌',37.2590,127.1180,600],[17,'제부도','제부도',37.1660,126.6200,1500],
  [18,'광명동굴','광명동굴',37.4260,126.8660,500],[89,'에버랜드','에버랜드',37.2940,127.2020,1000],
  [19,'공산성·무령왕릉','공주 공산성',36.4630,127.1240,800],[20,'궁남지·부소산성','부여 궁남지',36.2700,126.9140,800],
  [21,'대천해수욕장','대천해수욕장',36.3150,126.5130,1000],[22,'독립기념관','독립기념관',36.7830,127.2230,800],
  [23,'꽃지해수욕장','꽃지해수욕장',36.4960,126.3350,800],[24,'현충사','아산 현충사',36.8130,127.0270,600],
  [25,'서산 해미읍성','해미읍성',36.7130,126.5490,500],[26,'예당호 출렁다리','예당호 출렁다리',36.6290,126.8070,800],
  [27,'청남대','청남대',36.4630,127.4880,1000],[28,'법주사·속리산','법주사',36.5430,127.8330,1500],
  [29,'청풍호','청풍호',36.9950,128.1690,2000],[30,'장태산자연휴양림','장태산자연휴양림',36.2190,127.3410,1000],
  [31,'국립세종수목원','국립세종수목원',36.4980,127.2800,700],
  [32,'설악산국립공원','설악산',38.1730,128.4880,4000],[33,'대관령','대관령 양떼목장',37.6880,128.7480,2000],
  [34,'원대리 자작나무숲','원대리 자작나무숲',37.9970,128.2010,1500],[35,'무릉계곡·무릉별유천지','무릉계곡',37.4630,129.0110,2000],
  [36,'정동심곡 바다부채길','바다부채길',37.6860,129.0390,1500],[37,'발왕산 천년주목숲길','발왕산',37.6430,128.6800,1500],
  [38,'남이섬','남이섬',37.7910,127.5260,1000],[39,'속초관광수산시장','속초관광수산시장',38.2040,128.5900,400],
  [90,'뮤지엄산·소금산 그랜드밸리','뮤지엄 산',37.4160,127.8300,2500],[91,'한탄강 주상절리길','한탄강 주상절리길',38.1630,127.3060,2500],
  [92,'도째비골 스카이밸리','도째비골',37.5420,129.1170,700],
  [40,'순천만국가정원·순천만습지','순천만국가정원',34.9300,127.5000,2500],[41,'죽녹원·관방제림','죽녹원',35.3270,126.9860,800],
  [42,'퍼플섬','퍼플섬',34.7350,126.0950,2000],[43,'광양 매화마을','청매실농원',35.1050,127.7120,1200],
  [44,'여수 엑스포해양공원','엑스포해양공원',34.7520,127.7470,800],[45,'목포근대역사문화공간','목포근대역사문화공간',34.7870,126.3830,800],
  [46,'섬진강기차마을','섬진강기차마을',35.2810,127.2950,700],[47,'정남진 편백숲 우드랜드','정남진 편백숲 우드랜드',34.6920,126.9170,1000],
  [48,'전주한옥마을','전주한옥마을',35.8150,127.1530,800],[49,'마이산','마이산',35.7600,127.4150,2000],
  [50,'내장산국립공원','내장산',35.4880,126.8870,3000],[51,'변산반도국립공원','변산반도국립공원',35.6240,126.4700,4000],
  [52,'강천산','강천산',35.4050,127.1300,2000],[53,'광한루원','광한루원',35.4030,127.3800,600],
  [54,'오성한옥마을','오성한옥마을',35.8850,127.2550,800],[55,'태권도원·반디랜드','태권도원',35.9270,127.7250,1500],
  [56,'국립아시아문화전당','국립아시아문화전당',35.1470,126.9200,500],
  [57,'통도사','통도사',35.4880,129.0640,1000],[58,'남해 독일마을','독일마을',34.7980,128.0410,600],
  [59,'진주성','진주성',35.1890,128.0810,500],[60,'쌍계사·화개장터','화개장터',35.1880,127.6250,2500],
  [61,'우포늪','우포늪',35.5500,128.4170,2500],[62,'사천바다케이블카','사천바다케이블카',34.9350,128.0680,1000],
  [63,'동의보감촌','동의보감촌',35.4250,127.8550,1000],[64,'통영 디피랑','디피랑',34.8450,128.4230,500],
  [65,'경주 대릉원·황리단길','경주 대릉원',35.8380,129.2120,1200],[66,'울릉도·독도','울릉도',37.4840,130.9060,6000],
  [67,'안동하회마을','안동하회마을',36.5390,128.5180,1000],[68,'주왕산·주산지','주왕산국립공원',36.3900,129.1600,3000],
  [69,'국립백두대간수목원','국립백두대간수목원',36.9550,128.9350,1500],[70,'포항 스페이스워크','스페이스워크',36.0640,129.3830,500],
  [71,'광안리해변','광안리해수욕장',35.1530,129.1180,800],[72,'해운대·송정해수욕장','해운대해수욕장',35.1590,129.1600,1000],
  [73,'태종대','태종대',35.0530,129.0870,1000],[74,'해동용궁사·오시리아','해동용궁사',35.1880,129.2230,1000],
  [75,'감천문화마을','감천문화마을',35.0970,129.0110,500],[76,'해운대 그린레일웨이','그린레일웨이',35.1580,129.1720,1200],
  [77,'서문시장·동성로','서문시장',35.8690,128.5810,800],[78,'대왕암공원','대왕암공원',35.4920,129.4400,800],
  [79,'한라산국립공원','한라산',33.3620,126.5330,5000],[80,'성산일출봉','성산일출봉',33.4580,126.9420,800],
  [82,'우도','우도',33.5040,126.9530,2500],[83,'비자림','비자림',33.4870,126.8060,700],
  [84,'머체왓숲길','머체왓숲길',33.3300,126.6800,1500]
].map(r=>({id:r[0], n:r[1], q:r[2], lat:r[3], lng:r[4], r:r[5]}));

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
function _t100Data(e){ const st=S.g('tour100b',{}), c=st[e.id]; return (c && Date.now()-c.ts<TOUR_KEEP_MS) ? c.d : (_t100Mem[e.id]&&_t100Mem[e.id]!=='wait' ? _t100Mem[e.id] : null); }
function _t100HasPosts(e,d){ const p=(d&&d.cid)?d:e, now=Date.now(); return S.visiblePosts().some(q=>!q.area && _validLatLng(q.lat,q.lng) && !(q.kind==='moment'&&(now-q.ts)>DAY) && dist(p.lat,p.lng,q.lat,q.lng)<=e.r); }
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
// base 근처 100선 중 k개를 묶음(g)으로. 가까운 6곳 안에서 새로고침마다 바뀌게 고른다(_feedMixSeed).
//  maxM: 이 거리 안만(지역 피드). skip(g): 이미 다른 묶음(인기 명소·축제)이 있는 곳 빼기.
function _t100Groups(base, k, maxM, skip){
  if(!base || !_validLatLng(base.lat,base.lng) || k<=0) return [];
  const pos=e=>{ const d=_t100Data(e); return (d&&d.cid)?{lat:d.lat,lng:d.lng}:{lat:e.lat,lng:e.lng}; };
  let near=TOUR100.map(e=>({e, d:dist(base.lat,base.lng,pos(e).lat,pos(e).lng)})).filter(o=>!maxM||o.d<=maxM).sort((a,b)=>a.d-b.d).slice(0,6);
  near.forEach(o=>{ if(!_t100Data(o.e)) _t100Resolve(o.e); });
  let x=((_feedMixSeed||1)^0x5bd1e995)>>>0||1; const rnd=()=>{ x^=x<<13; x>>>=0; x^=x>>>17; x^=x<<5; x>>>=0; return x/4294967296; };
  near=near.map(o=>({o, k:rnd()*(1+o.d/50000)})).sort((a,b)=>a.k-b.k).map(z=>z.o);   // 가까울수록 앞에 올 확률이 높게
  const now=Date.now(), out=[];
  for(const o of near){
    if(out.length>=k) break;
    const e=o.e, d=_t100Data(e); if(!d) continue;                 // 아직 찾는 중
    if(!(d.cid && d.img) && !_t100HasPosts(e,d)) continue;        // 사진도 글도 없으면 띄우지 않는다(12-21 사용자: 글자만 있는 묶음은 보기 싫다)
    const p=pos(e);
    const posts=S.visiblePosts().filter(q=>!q.area && _validLatLng(q.lat,q.lng) && !(q.kind==='moment'&&(now-q.ts)>DAY) && dist(p.lat,p.lng,q.lat,q.lng)<=e.r)
      .sort((a,b)=>_decayRank(b,30)-_decayRank(a,30)||b.ts-a.ts);
    const g={key:'t100:'+e.id, name:e.n, lat:p.lat, lng:p.lng, r:e.r, posts, count:posts.length, t100:1,
      tour:d.cid?{cid:d.cid, tid:d.tid, img:d.img, addr:d.addr}:null};
    if(skip && skip(g)) continue;
    _hotPlaceCache[g.key]=g; out.push(g);
  }
  return out;
}
