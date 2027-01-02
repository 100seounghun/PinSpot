// ═══════════════════════════════════════════════
// DEMO DATA — 데모 글 60개(12-28 새로 씀, v28)
//  12-28 사용자: '너무 작위적이다, 싹 지우고 맥락에 맞게 다시. 데모 글은 데모 사람들만, 나와 새로 가입한 사람은 빈 프로필로. 규칙을 확인할 수 있게 다양하게. 60개, 이름 옆에 "데모"'
//   · 사람 12명이 저마다 사는 동네와 말투가 있다(DEMO_PEOPLE의 설명). 새 글도 그 사람 말투로 쓴다
//   · 사진은 글에 맞는 것만 번호로 고른다(_DPID, picsum 번호). 맞는 사진이 없으면 글만. 같은 사진을 두 번 쓰지 않는다
//   · 댓글은 그 글을 읽고 단 말로 하나하나 적는다. 하트·댓글이 없는 글도 많다. 같은 문장을 다른 곳에 또 쓰지 않는다
//   · 모먼트는 지금 보이는 글이라 날씨·시각이 틀릴 수 있는 말은 쓰지 않는다(시각에 따라 바꿀 땐 t를 함수로 — 시(0~23)를 받는다)
//   · 진짜 축제·명소 글에는 확인 안 된 사실(요금·주차·셔틀)을 적지 않는다. 느낌이나 물음만
//  규칙마다 보여 줄 글이 하나씩 있다 — 무엇이 있어야 하는지는 tools/demo_check.js가 검사한다.
//  데모 글은 모두 _demo 표시가 있어 DEMO_VER가 바뀌면 통째로 지우고 다시 만든다(내가 쓴 글·내가 데모 글에 단 댓글·하트는 그대로).
//  정식으로 내놓기 전엔 데모 글 전부를 끈다.
// ═══════════════════════════════════════════════
let _demoSeed=20261227;
function _demoRnd(){ _demoSeed=(_demoSeed*1664525+1013904223)>>>0; return _demoSeed/4294967296; }
const _dPick=a=>a[Math.floor(_demoRnd()*a.length)];
const _DPID=(i,h)=>`https://picsum.photos/id/${i}/800/${h}`;   // 번호로 고른 사진(h: 800 = 1:1, 1000 = 4:5)
// h = 아이디처럼 보이는 이름. 닉네임은 앱의 닉네임 규칙대로(한글·영어·숫자, 띄어쓰기 없음)
const DEMO_PEOPLE={
  d1:{name:'퇴근길민준',col:'c0',h:'minjun.k'},      // 내 주변. 회사원. 짧게, 마침표도 잘 안 찍음
  d2:{name:'밥은먹고',col:'c4',h:'babmeok'},         // 내 주변. 먹는 얘기는 길어진다
  d3:{name:'까미아빠',col:'c2',h:'kkami.appa'},      // 내 주변. 강아지 까미와 산책. 다정함
  d4:{name:'연남사는수아',col:'c1',h:'sua.yn'},      // 연남동. 솔직하고 급함
  d5:{name:'뛰는태양',col:'c3',h:'run.taeyang'},     // 내 주변. 달리기. 사실만 적음
  d6:{name:'가영이네',col:'c6',h:'gayoung.home'},    // 내 주변. 아이 둘 엄마. '~요'
  d7:{name:'필름한통',col:'c5',h:'film.one'},        // 서울. 사진 찍는 사람. 한 문장
  d8:{name:'유나',col:'c4',h:'yuna_day'},            // 내 주변. 대학생. ㅋㅋ, 느낌표
  d9:{name:'도윤',col:'c0',h:'doyun.d'},             // 홍대. 공연 보러 다님
  d10:{name:'걷는서아',col:'c6',h:'seoa.walk'},      // 여기저기 걷는 사람. 차분함
  d11:{name:'광안리민재',col:'c3',h:'minjae.bs'},    // 부산
  d12:{name:'을지로지아',col:'c5',h:'jia.lunch'}     // 을지로 회사원. 점심에 진심
};
const _DKEYS=Object.keys(DEMO_PEOPLE);
const _isDemoPost=p=>!!(p&&(p._demo||p._meDemo||p._festDemo||p._t100Demo||(p.uid&&(DEMO_PEOPLE[p.uid]||/^fd\d/.test(p.uid)))));
// 데모 사람 이름 옆 작은 회색 글자(12-28 사용자) — 진짜 글과 섞여도 바로 알 수 있게
const _demoTag=uid=>DEMO_PEOPLE[uid]?' <span class="demo-tg" style="font-size:10px;color:var(--text2);font-weight:700;flex-shrink:0">데모</span>':'';

// ── 팔로우 표: 누가 누구를 팔로우하나. 프로필의 팔로워·팔로잉 숫자와 목록은 모두 여기서 나온다 ──
//  (12-27 밤 점검 — 예전엔 숫자는 아무 수(413명), 목록은 늘 8줄이라 숫자와 목록이 맞지 않았다. 서버가 생기면 진짜 팔로우 자료로 바꾼다)
const DEMO_FOLLOWS={
  d1:['d2','d3','d5','d8'], d2:['d1','d4','d6','d10'], d3:['d1','d5','d7'],      d4:['d2','d8','d12'],
  d5:['d1','d3','d9'],           d6:['d2','d4','d10','d12'], d7:['d3','d5','d11'],     d8:['d1','d4','d9','d12'],
  d9:['d5','d8','d11'],     d10:['d2','d6','d12'],           d11:['d7','d9'],          d12:['d4','d6','d8','d10']
};
function _handleOf(uid){ if(ME && uid===ME.id) return ME.id.replace('u_','user'); const d=DEMO_PEOPLE[uid]; return (d&&d.h)||String(uid||''); }
// 화면에 쓰는 '@아이디' 글자. 내 아이디는 로그인이 생기기 전엔 기기가 저절로 만든 값(@user…)이라 보여 주지 않는다(12-27 사용자 결정) → 빈 글자.
//  로그인이 생겨 사람이 아이디를 정하면 여기서 그 값을 돌려주면 된다. 화면에 '@'를 직접 붙여 쓰지 말고 이 함수를 쓴다.
function _handleTxt(uid){ if(ME && uid===ME.id) return ''; const h=_handleOf(uid); return h?('@'+h):''; }
// uid를 팔로우하는 사람들 / uid가 팔로우하는 사람들(번호 목록)
function followersOf(uid){
  const me=ME&&ME.id, out=[];
  if(uid===me) return out;   // 나를 팔로우하는 데모 사람은 없다(12-28 — 새로 가입한 사람은 0부터)
  if(typeof _uprofFollowed!=='undefined' && _uprofFollowed.has(uid) && me) out.push(me);
  _DKEYS.forEach(k=>{ if(k!==uid && DEMO_FOLLOWS[k].includes(uid)) out.push(k); });
  return out;
}
function followingOf(uid){
  const me=ME&&ME.id;
  if(uid===me) return (typeof _uprofFollowed!=='undefined')?[..._uprofFollowed].filter(x=>x!==me):[];
  return (DEMO_FOLLOWS[uid]||[]).slice();
}

// 글에 하트·댓글·저장 붙이기. c = [[누가, 무슨 말], …] — 글쓴이의 답은 글쓴이 번호로 적는다
function _demoReact(p, c){
  const others=_DKEYS.filter(k=>k!==p.uid).sort(()=>_demoRnd()-0.5), n=(c||[]).length;
  p.likedBy=others.slice(0,Math.min(p.likes||0,11));
  if(p.kind!=='moment') p.saves=Math.round((p.likes||0)*(0.1+_demoRnd()*0.3));
  const span=Math.max(3*60000, Math.min(Date.now()-60000, p.ts+2*86400000)-p.ts);   // 글 올린 뒤 지금까지(길면 이틀) 사이에 차례로
  p.cmts=(c||[]).map(([k,t],i)=>({id:'dc_'+p.id+'_'+i, uid:k, uname:DEMO_PEOPLE[k].name, col:DEMO_PEOPLE[k].col, txt:t,
    ts:Math.min(Date.now()-30000, p.ts+Math.round(span*(i+0.3+_demoRnd()*0.5)/(n+0.5))), likes:_demoRnd()<0.35?1:0}));
  p.views=_seedViews(p.likes||0, (p.id||'').length*7+n);
  return p;
}
// 좌표 흩뿌리기(m 단위) / 방위(도)·거리(m)만큼 떨어진 자리
function _dJit(lat,lng,m){ const a=_demoRnd()*Math.PI*2, r=m*Math.sqrt(_demoRnd()); return {lat:lat+Math.sin(a)*r/111000, lng:lng+Math.cos(a)*r/(111000*Math.cos(lat*Math.PI/180))}; }
function _dAt(lat,lng,deg,m){ const a=deg*Math.PI/180; return {lat:lat+Math.cos(a)*m/111000, lng:lng+Math.sin(a)*m/(111000*Math.cos(lat*Math.PI/180))}; }

// 내 주변 장소 — 이름은 어느 동네에나 있을 법한 말로(어디에 살든 어색하지 않게). [이름, 방위°, 거리 m]
//  모두 내 위치 480m 안이라 최근 글이 한 범위(반경 1km)에 모여 🔥 '요새 뜨는 곳'이 된다.
const _DNP={
  plaza:['역 앞 광장',40,260],        book:['골목책방 다락',205,400],   noodle:['중앙시장 칼국수',95,430],  park:['근린공원 분수광장',310,420],
  cafe2:['카페 이층',150,300],        river:['천변 산책로',260,470],    bagel:['소금베이글',20,450],       galbi:['사거리 숯불갈비',120,480],
  lib:['구립도서관',340,460],         bunsik:['맵당 분식',70,340]
};
function _demoPlace(key){ const d=_DNP[key]; return Object.assign({name:d[0]}, _dAt(LOC.lat,LOC.lng,d[1],d[2])); }

function addDemo(silent){
  if(!LOC){ if(!silent) toast('위치 정보가 없어요. 위치를 설정한 후 다시 시도해주세요'); return; }
  _demoSeed=20261227;
  const now=Date.now(), H=3600000;
  try{ _demoNearFest(); }catch(e){}
  // 예전 견본은 모두 지운다(내가 쓴 글은 그대로. 내가 견본 글에 단 댓글·하트는 같은 번호의 새 견본으로 옮긴다)
  const old={}; S.posts().forEach(p=>{ if(_isDemoPost(p)) old[p.id]=p; });
  const posts=S.posts().filter(p=>!_isDemoPost(p));
  const add=[];
  // o: {id,a(글쓴이),k(pin|moment),h(몇 시간 전),lat,lng,t(글 — 함수면 그 글을 올린 시(0~23)를 받음),im([사진 번호]),l(하트),c(댓글 [[누가,말]]),
  //     place(장소 이름), ck(체크인하고 쓴 글), addr(그 자리 주소로 체크인 — 주소는 나중에 채운다), ir(사진 비율 0.8=4:5), w(함께한 사람)}
  const mk=(o)=>{
    const u=DEMO_PEOPLE[o.a], ts=now-Math.round(o.h*H);
    const p={id:o.id, uid:o.a, uname:u.name, col:u.col, txt:typeof o.t==='function'?o.t(new Date(ts).getHours()):o.t, imgs:(o.im||[]).map(i=>_DPID(i,o.ir===0.8?1000:800)), kind:o.k||'pin', lat:o.lat, lng:o.lng,
      ts, likes:o.l||0, likedBy:[], cmts:[], place:o.place||null, _demo:true};
    if(p.kind==='moment' || o.ck || o.addr) p.here=1;            // 모먼트는 체크인한 곳에서만
    if(o.addr){ p.place=null; p._needAddr=1; }                    // 장소 대신 그 자리 주소로 체크인한 글 — 주소는 _demoAddrFill이 채운다
    if(o.ir) p.ir=o.ir;
    if(o.w && o.w.length) p.withIds=o.w.slice();
    _demoReact(p, o.c);
    if(p.kind==='moment') _demoMarkCard(p, add.length);
    add.push(p); return p;
  };
  const P=k=>_demoPlace(k), at=(k,m)=>{ const pl=P(k); return Object.assign({place:pl.name}, _dJit(pl.lat,pl.lng,m==null?6:m)); };

  // ① 내 주변 22개 — 최근 7일에 몰려 있어 '요새 뜨는 곳'이 된다. 장소마다 글은 3개까지(4개가 되면 그 장소가 인기 장소로도 한 번 더 묶인다)
  [
    {...at('plaza'), a:'d8', k:'moment',h:0.2, l:3, t:'역 앞에 붕어빵 아저씨 왔다!!! 3개 2천원',                                             // 방금 올린 모먼트(띠가 한 칸)
      c:[['d1','헐 지금 감'],['d6','슈크림도 있어요?'],['d8','네 근데 얼마 안 남았어요']]},
    {...at('plaza'), a:'d1', k:'moment',h:0.7, l:1, t:h=>h<11?'출근길 역 앞 버스 줄 장난 아님\n한 대 그냥 보냈다':h>=17&&h<22?'퇴근길 역 앞 버스 줄 장난 아님\n한 대 그냥 보냈다':'역 앞 버스 줄 장난 아님\n한 대 그냥 보냈다'},
    {...at('cafe2'), a:'d8', k:'moment',h:1.4, im:[431], l:5, t:'과제하러 왔는데 창가 자리 비어 있음\n오늘 될 것 같은 느낌', c:[['d10','창가 콘센트는 하나예요 얼른 앉으세요']]},   // 사진 있는 모먼트
    {...at('river'), a:'d5', k:'moment',h:2.6, l:2, t:'천변 다리 밑 조명 하나 나갔어요\n뛰는 분들 바닥 조심', c:[['d3','감사합니다 저도 거기로 산책 가는데']]},
    {...at('park'), a:'d6', k:'moment',h:4.2, im:[820], l:4, t:'놀이터에 아무도 없어요\n그네 둘 다 우리 거'},
    {...at('bagel'), a:'d2', k:'moment',h:21.5, l:6, t:'마지막 베이글\n제가 샀습니다.. 죄송', c:[['d8','아 5분 늦었네 ㅠㅠㅠ']]},                       // 거의 끝나 가는 모먼트(띠가 거의 꽉 참)
    {...at('noodle'), a:'d2', k:'moment',h:26, l:1, t:'오늘 재료 다 떨어졌대요\n발길 돌림'},                                              // 24시간 지난 모먼트 — 어디에도 보이지 않아야 한다
    {...at('park'), a:'d3', ck:1, h:5, im:[237], l:14, t:'까미 인생 첫 잔디. 10분 뛰고 뻗었습니다',
      c:[['d6','너무 귀여워요 몇 개월이에요?'],['d3','이제 네 달 됐어요'],['d8','까미야ㅠㅠㅠㅠ']]},
    {...at('noodle'), a:'d2', ck:1, h:20, l:9,                                                                                             // 사진 없이 넘쳐서 더보기가 생기는 글
      t:['중앙시장 안쪽 칼국수집. 세 번 지나치고 네 번째에 들어갔다. 간판이 작아서 진짜 안 보인다.','','바지락칼국수 하나 시켰는데 바지락이 면보다 많다. 까다 보면 국물이 식는 게 유일한 단점. 국물은 짜지 않고 끝에 고추 맛이 살짝 올라온다. 면은 손으로 밀어서 두께가 다 다른데 나는 이게 좋다.','','김치는 겉절이. 두 번 더 달라고 했다. 옆 테이블 아저씨는 네 번.','','혼자 온 사람은 벽 보고 앉는 자리로 안내해 주신다. 벽에 메뉴판이 있어서 심심하지는 않았다. 칼국수랑 수제비 반반도 되는데 메뉴판에는 안 적혀 있다. 옆 사람이 시키는 걸 듣고 알았다.','','다음엔 수제비로. 그다음엔 반반으로. 계획이 다 있다.'].join('\n'),
      c:[['d6','애들 의자도 있어요?'],['d2','두 개 봤어요! 근데 자리가 좁아서 유모차는 접어야 할 듯요'],['d1','반반 되는 거 나만 몰랐네']]},
    {...at('bagel'), a:'d1', h:30, l:4, t:'세 번 갔는데 세 번 다 품절\n이 정도면 안 파는 거 아닌가', c:[['d2','12시 전에 가셔야 해요 저도 배웠어요'],['d1','회사는 어쩌고요']]},   // 검색으로 장소만 고른 핀(체크인 없음)
    {...at('park'), a:'d5', ck:1, h:52, im:[206,255,858,17,109,635], ir:0.8, w:['d1','d10'], l:12,                                          // 사진 6장 · 4:5 · +2명과 함께
      t:'토요일 아침 달리기 셋이 했습니다.\n\n공원에서 7시에 출발해 천변 끝까지 갔다 오면 6km쯤 됩니다. 천천히 뛰어서 45분 걸렸고 끝나고 커피 마셨습니다.\n\n다음 주도 같은 시간입니다. 늦으면 먼저 뜁니다.',
      c:[['d1','종아리가 내 종아리가 아님'],['d10','저는 거의 걸었는데 끼워 주셔서 감사해요'],['d3','까미도 가도 되나요?'],['d5','까미가 제일 빠를 것 같습니다']]},
    {...at('river'), a:'d10', h:70, im:[87], l:8, t:'천변 산책로를 끝까지 걸어 봤다. 천천히 가면 40분. 벤치는 중간에 하나뿐이라 거기서 한 번 쉬고, 다리를 두 번 건너면 시장 뒤쪽으로 나온다. 돌아올 때는 시장 구경하면서 왔다.',       // 사진 있는데 글이 긴 글
      c:[['d5','저 매일 거기 뜁니다. 스쳤을 수도 있겠네요']]},
    {..._dAt(LOC.lat,LOC.lng,185,210), a:'d10', h:28, im:[859], l:3, t:'지나가다가 벽 색이 예뻐서'},                                          // 지도에서 자리만 찍은 핀(이름·체크인 없음)
    {..._dAt(LOC.lat,LOC.lng,235,330), a:'d3', addr:1, h:12, l:2, t:'산책 코스가 세 개로 늘었습니다. 고르는 건 까미예요'},                      // 장소 대신 그 자리 주소로 체크인한 핀
    {...at('bunsik'), a:'d6', ck:1, h:90, l:11, t:'둘째가 떡볶이 처음 먹은 날. 물 세 컵 마시고 또 달래요', c:[['d2','축하드려요 이제 못 돌아갑니다'],['d6','벌써 내일 또 가자고 해요 ㅎㅎ']]},   // 짧아서 다 보이는 글
    {...at('lib'), a:'d8', ck:1, h:110, im:[24], l:7, t:'시험기간 도서관 자리 잡는 법: 그냥 일찍 온다. 방법이 없음', c:[['d10','10시면 이미 늦나요?'],['d8','10시면 계단에 앉아야 돼요 ㅋㅋㅋ']]},
    {...at('galbi'), a:'d1', h:130, l:0, t:'회식 또 여기\n룸이 있어서 부장님이 좋아함'},                                                   // 하트도 댓글도 없는 글
    // 책방 — 같은 장소에 글이 쌓인 곳(인기 장소, 사진 있음). 모두 8m 안(지도 말풍선 +N)
    {...at('book',7), a:'d10', ck:1, h:34, im:[1073], l:16, t:'한 권을 다 읽고 나왔는데 아무도 눈치를 주지 않았다', c:[['d7','좋은 곳은 원래 그래요']]},
    {...at('book',7), a:'d8', ck:1, h:200, im:[42], l:9, t:'음료 시키면 책 빌려줌. 근데 따뜻해서 읽다가 잤음 ㅋㅋㅋ'},
    {...at('book',7), a:'d6', h:380, l:5, t:'아이들 데려가도 되냐고 여쭤봤더니 1층은 괜찮대요. 다락은 어른만요',                                   // 사진 없이 조금 긴 글
      c:[['d3','강아지는 안 되겠죠..'],['d6','그건 못 여쭤봤어요 ㅎㅎ']]},
    {...at('book',7), a:'d7', ck:1, h:520, im:[39], l:13, t:'틀어 둔 판이 좋아서 제목을 물어보고 왔다', c:[['d9','뭐였어요?'],['d7','적어 온 종이를 잃어버렸어요']]},
    {...at('book',7), a:'d1', h:700, l:2, t:'너무 조용해서 회사 전화 받다가 쫓기듯 나옴'},
  ].forEach((d,i)=>mk(Object.assign({id:'dn_'+i}, d)));

  // ② 다른 동네 18개 — 홍대는 최근 며칠에 몰려 '요새 뜨는 곳', 해운대(사진 있음)·을지로(글만)는 같은 장소에 쌓여 인기 장소, 종로는 따로 하나
  const go=(lat,lng,deg,m)=>_dAt(lat,lng,deg,m), HD=[37.5563,126.9236];
  const spot=(place,g,m)=>Object.assign({place}, _dJit(g.lat,g.lng,m||6));
  const street=go(...HD,0,0), sea={lat:35.1590,lng:129.1600}, cold={lat:37.5662,lng:126.9915};
  [
    {...spot('홍대 걷고싶은거리',street), a:'d9', k:'moment',h:0.9, im:[453], l:8, t:'지금 앞에서 하는 밴드\n누구예요?? 너무 좋은데', c:[['d4','방금 지나갔는데 사람 엄청 모여 있던데요'],['d9','이름을 안 알려 주고 노래만 함']]},
    {...spot('홍대 걷고싶은거리',street), a:'d9', k:'moment',h:0.3, l:4, t:'기타 줄 끊어져서 5분 쉰대요 ㅋㅋㅋ', c:[['d4','아 그럼 지금 다시 가야지']]},
    {...spot('홍대 놀이터',go(...HD,150,280)), a:'d4', k:'moment',h:3.5, l:2, t:'캐리커처 앞에 열 명 있음\n포기'},
    {...spot('연남동 엘피바',go(...HD,330,520)), a:'d4', ck:1, h:26, im:[834], l:10, t:'신청곡 적어 냈는데 40분 뒤에 나왔다. 기다리는 동안 두 잔 마심. 장사를 잘하시네', c:[['d9','뭐 신청했어요?'],['d4','비밀']]},
    {...spot('소금빵 연남',go(...HD,300,430)), a:'d8', ck:1, h:47, l:6, t:'친구가 사 온 거 한 입 뺏어 먹고 결국 직접 갔다 옴', c:[['d2','저도 이 과정을 거쳤습니다']]},
    {...spot('경의선숲길 연남 구간',go(...HD,350,380)), a:'d7', h:62, im:[204,155], l:15, t:'철길이 조금 남아 있다. 다들 그 위로 걷는다'},
    {...spot('홍대입구역 오락실',go(...HD,120,240)), a:'d12', ck:1, h:80, l:3, t:'약속까지 40분 남아서 인형뽑기. 2만 원 쓰고 빈손', c:[['d1','그 돈이면 인형을 사지'],['d12','알아요']]},
    {...spot('서교동 사진관',go(...HD,200,420)), a:'d7', h:24*11, im:[250], l:7, t:'필름 한 통을 맡겼다. 일주일 뒤에 찾으러 간다'},                 // 2주 전 글 하나 — '평소보다 늘어난 곳'이 되게
    {...spot('해운대 블루라인파크',sea,7), a:'d11', ck:1, h:40, im:[197], l:18, t:'부산 살면서 해변열차 이제 처음 타 봄', c:[['d4','원래 자기 동네 건 안 타요'],['d11','인정']]},
    {...spot('해운대 블루라인파크',sea,7), a:'d10', ck:1, h:150, im:[970,986], l:12, t:'열차 말고 옆에 난 길로 걸었다. 바다는 똑같이 보인다'},
    {...spot('해운대 블루라인파크',sea,7), a:'d4', h:260, im:[787], l:21, t:'해 뜨는 거 보려고 5시 반에 일어났는데 구름 뒤에서 떴다. 그래도 색은 봤음', c:[['d5','일어난 게 어딥니까']]},
    {...spot('해운대 블루라인파크',sea,7), a:'d11', k:'moment',h:5, im:[853], l:5, t:'서울에서 친구 올 때마다 온다\n올해만 세 번째'},
    {...spot('해운대 블루라인파크',sea,7), a:'d12', ck:1, h:430, l:8, t:'혼자 탔는데 옆자리에 가방 놓을 수 있어서 좋았음', c:[['d8','긍정적이시다 ㅋㅋㅋ']]},
    {...spot('을지로 평양냉면집',cold,7), a:'d12', ck:1, h:44, l:13, t:'이 집 세 번째. 이제 맛이 나기 시작했다', c:[['d1','저는 언제쯤 날까요'],['d12','두 번 남으셨어요']]},
    {...spot('을지로 평양냉면집',cold,7), a:'d2', ck:1, h:170, l:10, t:'육수에서 고기 향만 살짝 난다. 반은 그냥 먹고 반은 식초 한 방울. 처음부터 넣으면 후회한다'},
    {...spot('을지로 평양냉면집',cold,7), a:'d1', h:290, l:4, t:'팀장님이 사 주심\n무슨 맛인지 모르겠는데 맛있다고 했다', c:[['d12','팀장님 여기 계세요']]},
    {...spot('을지로 평양냉면집',cold,7), a:'d9', ck:1, h:460, l:6, t:'겨울에 냉면 줄 서는 사람들 이해 못 했는데 제가 서 있네요'},
    {...spot('종로3가 포차거리',{lat:37.5716,lng:126.9917}), a:'d7', ck:1, h:100, im:[797], l:17, t:'우산은 하나뿐이라 찍기만 했다', c:[['d10','빨간 우산이 다 했네요']]},
  ].forEach((d,i)=>mk(Object.assign({id:'dc_p'+i}, d)));

  // 내가 견본 글에 남긴 하트·댓글은 같은 번호의 새 글로 옮긴다
  add.forEach(p=>{ const o=old[p.id]; if(!o||!ME) return;
    if((o.likedBy||[]).includes(ME.id) && !p.likedBy.includes(ME.id)){ p.likedBy.push(ME.id); p.likes++; }
    (o.cmts||[]).filter(c=>c.uid===ME.id).forEach(c=>p.cmts.push(c)); });
  S.setPosts(posts.concat(add));

  // 내 알림·저장은 만들지 않는다(12-28 — 새로 가입한 사람은 빈 채로 시작). 예전에 만들어 둔 것은 치운다
  S.setNotifs(S.notifs().filter(n=>!n._demo && !(n.fromId&&DEMO_PEOPLE[n.fromId]))); try{ updateNtfBadge(); }catch(e){}
  S.s('savedPosts',savedPosts().filter(s=>!s._demo)); S.s('savedPlaces',savedPlaces().filter(s=>!s._demo));

  S.s('demoSeedAt',now);
  _seedDemoCheckins(now, H, add);
  addFestivalStoryDemos();
  if(DEMO_REAL) _addTour100Demos();
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 300);
  _demoAddrFill();
  renderFeed(); renderProfile();
  if(mapReady) refreshMapPins();
  if(!silent) toast(`데모 글 ${S.posts().filter(_isDemoPost).length}개를 다시 만들었어요`);
}

// 체크인 — 체크인하고 쓴 글(here)마다 그 장소 체크인 하나(사람이 고른 장소 = pick, 이름 있음). 이름 없는 체크인은 만들지 않는다(12-25 규칙).
//  주소로 체크인한 글(_needAddr)은 주소를 받은 뒤 _demoAddrFill이 이름을 채운다.
function _seedDemoCheckins(now, H, add){
  const ck=S.g('checkins',[]).filter(c=>!c._demo);
  (add||[]).filter(p=>p.here && _validLatLng(p.lat,p.lng)).forEach(p=>{
    ck.push({id:'cid_'+p.id, uid:p.uid, lat:p.lat, lng:p.lng, place:p.place||null, placeId:null, pick:p.place?1:0, ts:p.ts-10*60000, _demo:true, ...(p._needAddr?{_needAddr:1}:{})}); });
  // 글 없이 체크인만 한 곳 둘 — 그 사람 지도에 체크인 핀으로만 보인다
  const bun=_demoPlace('bunsik'), cafe=_demoPlace('cafe2');
  ck.push({id:'cid_only_d1', uid:'d1', lat:cafe.lat, lng:cafe.lng, place:cafe.name, placeId:null, pick:1, ts:now-47*H, _demo:true});
  ck.push({id:'cid_only_d8', uid:'d8', lat:bun.lat, lng:bun.lng, place:bun.name, placeId:null, pick:1, ts:now-9*H, _demo:true});
  S.s('checkins',ck);
}
// 주소로 체크인한 견본(글·체크인)에 실제 그 자리 주소를 채운다 — 카카오 주소 찾기가 준비된 뒤에(안 되면 이름 없이 '○○동 근처'로 보인다)
let _demoAddrT=0;
function _demoAddrFill(tryN){
  tryN=tryN||0;
  const posts=S.posts(), need=posts.filter(p=>p._needAddr && _validLatLng(p.lat,p.lng));
  if(!need.length) return;
  if(!(window.kakao && kakao.maps && kakao.maps.services && kakao.maps.services.Geocoder)){ if(tryN<8){ clearTimeout(_demoAddrT); _demoAddrT=setTimeout(()=>_demoAddrFill(tryN+1), 1500); } return; }
  const geo=new kakao.maps.services.Geocoder(); let left=need.length; const got={};
  const done=()=>{ if(--left>0) return;
    const ps=S.posts(); let n=0; ps.forEach(p=>{ if(p._needAddr && got[p.id]){ p.place=got[p.id]; delete p._needAddr; n++; } });
    if(n) S.setPosts(ps);
    const ck=S.g('checkins',[]); let m=0; ck.forEach(c=>{ const pid=String(c.id||'').replace(/^cid_/,''); if(c._needAddr && got[pid]){ c.place=got[pid]; c.pick=1; delete c._needAddr; m++; } });
    if(m) S.s('checkins',ck); };
  need.forEach(p=>{ try{ geo.coord2Address(p.lng,p.lat,(res,st)=>{ try{
      if(st===kakao.maps.services.Status.OK && res && res[0]){ const r=res[0], a=(r.road_address&&r.road_address.address_name)||(r.address&&r.address.address_name)||r.address_name||''; if(a) got[p.id]=(typeof _ckShortAddr==='function')?_ckShortAddr(a):String(a).trim(); }
    }catch(e){} done(); }); }catch(e){ done(); } });
}

// 내 주변 견본 축제 하나 — 실제 축제 자료를 못 받을 때(미리보기 포함) '내 주변 축제' 꼬리표와 '하는 중 · 종료 D-2'를 볼 수 있게.
//  내 위치에서 700m 떨어진 자리(처음 반경 1km 안), 철에 맞는 이름. 실제 자료가 있으면 견본 축제는 통째로 안 쓰인다(js/01-core.js의 견본 축제 넷과 같음).
function _demoNearFest(){
  if(!LOC || typeof _EVENTS_DEMO==='undefined') return;
  const mo=new Date().getMonth()+1, s=(mo===12||mo<=2)?0:(mo<=5?1:(mo<=8?2:3));
  const T=[['우리 동네 겨울 불빛 거리','근린공원 일대','공원 산책로를 따라 조명이 켜지고 주말엔 작은 장터와 거리 공연이 열려요.'],
           ['우리 동네 봄꽃 축제','근린공원 일대','공원 꽃길을 따라 걷고 주말엔 작은 장터와 거리 공연이 열려요.'],
           ['우리 동네 여름밤 야시장','근린공원 일대','해가 지면 먹거리 트럭과 공예품 가게가 줄지어 서고 거리 공연이 열려요.'],
           ['우리 동네 가을 음악회','근린공원 일대','공원 잔디밭에서 저녁마다 작은 공연이 열리고 주말엔 장터가 서요.']][s];
  const t0=new Date(); t0.setHours(0,0,0,0);
  const ymd=d=>''+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'), md=d=>(d.getMonth()+1)+'.'+d.getDate();
  const st=new Date(t0.getTime()-1*864e5), en=new Date(t0.getTime()+2*864e5), pos=_dAt(LOC.lat,LOC.lng,225,700);
  const ev={id:'evn', title:T[0], place:T[1], desc:T[2], emoji:'🎪', grad:'linear-gradient(135deg,#8E2FC9,#C359E5)', lat:pos.lat, lng:pos.lng,
    dday:-1, ongoing:true, sd:ymd(st), ed:ymd(en), date:`${md(st)} – ${md(en)}`, _demo:1};
  [_EVENTS_DEMO, (typeof EVENTS!=='undefined'&&EVENTS!==_EVENTS_DEMO)?EVENTS:null].forEach(arr=>{ if(!arr) return; const i=arr.findIndex(e=>e.id==='evn'); if(i>=0) arr.splice(i,1); });
  _EVENTS_DEMO.push(ev);
}

// 축제 데모 글 10개 — 하는 중인 가까운 축제 둘에 셋씩(핀 2 + 모먼트 1), 곧 시작하는 가까운 축제 둘에 둘씩(모먼트 없음). 나머지 축제는 글 없이 관광공사 사진만.
//  축제 종류(빛·물고기·눈·해맞이·꽃·그 밖)에 맞는 글을 고르고, 같은 글은 두 번 쓰지 않는다. 진짜 축제라서 요금·주차·시간 같은 사실은 적지 않는다.
//  실제 축제가 늦게 받아지면 그때 다시 불린다(같은 번호라 겹치지 않음).
const _FEST_SORT=t=>/불빛|빛|루미|라이트|조명|별빛|크리스마스|트리|야시장/.test(t)?'light':/송어|산천어|빙어|낚시|물고기/.test(t)?'fish':/눈|얼음|빙|스노|스케이트|썰매|겨울/.test(t)?'snow':/해맞이|해돋이|일출|새해/.test(t)?'sun':/꽃|벚|장미|튤립|유채|국화|매화|수국/.test(t)?'flower':'etc';
// [누가, 무슨 글, 사진 번호, 하트, 댓글] — 앞 둘은 핀(체크인한 것 · 다녀와서 쓴 것), 셋째는 모먼트
const _FEST_LIVE={
  light:[[['d6','첫째가 전구 개수를 세다가 백 개쯤에서 포기했어요',[56],13,[['d3','백 개면 많이 셌네요'],['d6','중간에 몇 번 건너뛴 것 같긴 해요']]],['d7','불빛보다 불빛 보는 얼굴들을 더 많이 찍었다',[195],19,[]],['d9','여기 불빛 터널에서 고백하는 사람 봄\n결과는 못 봄',[],7,[['d8','아 거기서 끊으면 어떡해요'],['d9','저도 궁금해요 진짜']]]],
         [['d10','사람들이 다 입구에서만 사진을 찍는다. 안쪽 길이 더 조용하고 좋았다',[351],11,[['d6','다음엔 끝까지 들어가 볼게요']]],['d12','퇴근하고 갔더니 다리가 먼저 퇴근함. 그래도 예뻤다',[223],8,[]],['d8','손 시린데 장갑 끼면 사진을 못 찍음\n딜레마',[],5,[]]]],
  fish:[[['d3','세 시간 앉아서 한 마리도 못 잡았습니다. 옆자리 꼬마는 네 마리',[],22,[['d6','꼬마한테 배우셔야겠어요'],['d3','이미 한 수 배웠습니다']]],['d2','잡은 건 없는데 먹은 건 많다. 그럼 된 거 아닌가',[],14,[]],['d1','다들 구멍만 보고 있어서 엄청 조용함',[],6,[]]]],
  snow:[[['d6','눈 놀이는 아이들보다 어른이 더 신났어요. 남편 얘기예요',[559],16,[['d1','저도 그 남편 이해합니다']]],['d10','발자국 없는 쪽으로만 골라 걸었다',[423],12,[]],['d8','미끄러진 사람 오늘 세 명 봄\n그중 한 명 나',[],9,[['d5','다치신 데는 없어요?'],['d8','자존심이요']]]]],
  sun:[[['d5','어두울 때 도착해서 기다렸습니다. 발가락 감각은 없었지만 왔다 가길 잘했습니다',[416],18,[['d3','양말 두 겹 신으세요 진심입니다']]],['d10','해가 뜨는 건 금방인데 기다린 시간이 더 기억난다',[505],15,[]],['d9','다 같이 말없이 동쪽만 보는 중',[],8,[]]]],
  flower:[[['d6','꽃보다 꽃 앞에서 사진 찍는 할머니들이 더 고우셨어요',[106],20,[['d10','읽기만 해도 좋네요']]],['d3','까미가 꽃 냄새 맡고 재채기를 세 번 했습니다',[152],17,[['d8','까미야 ㅋㅋㅋㅋ']]],['d8','셀카 40장 찍었는데 건진 게 없음\n꽃은 잘 나옴',[],6,[]]]],
  etc:[[['d6','아이는 풍선 하나로 하루 종일 행복했어요',[],10,[['d3','부럽습니다 그 마음']]],['d1','별생각 없이 갔다가 두 시간 있었음',[452],6,[]],['d9','무대 앞 자리 잡음\n이제 화장실 못 감',[],7,[['d4','물 마시지 마세요']]]],
       [['d2','돌아다니면서 이것저것 먹다 보니 저녁이 끝났다',[],9,[]],['d4','기대 안 했는데 꽤 재밌었음. 내년에도 하면 또 감',[],5,[]],['d12','동료들이랑 왔는데 다들 흩어짐\n각자 먹는 중',[],4,[['d2','제일 좋은 방식입니다']]]]]
};
const _FEST_SOON={
  light:[[['d8','이거 같이 갈 사람 구하다가 엄마랑 가기로 함',[],8,[['d6','엄마가 제일 좋은 짝이에요']]],['d7','작년에 여기서 찍은 사진이 아직 휴대폰 배경이다',[],12,[]]]],
  fish:[[['d3','작년에 빈손으로 왔습니다. 올해는 다릅니다. 아마도',[],11,[['d2','작년에도 그러셨을 것 같은데요']]],['d2','낚시는 핑계고 먹으러 간다',[],9,[]]]],
  snow:[[['d6','아이들 방수 바지부터 꺼내 놨어요. 작년에 다 젖어서 울었거든요',[],7,[['d10','경험이 제일 무섭죠']]],['d5','눈길이라 운동화 대신 등산화 챙깁니다',[],3,[]]]],
  sun:[[['d5','알람 네 개 맞춰 뒀습니다',[],10,[['d1','저는 밤을 새우는 쪽으로'],['d5','그 방법도 있네요']]],['d4','작년엔 늦잠 자서 해가 중천에 떴을 때 도착함. 올해는 진짜 간다',[794],13,[]]]],
  flower:[[['d10','작년엔 하루 늦어서 꽃이 반쯤 져 있었다. 그것도 나름 좋았다',[],9,[]],['d8','입을 옷은 이미 정함. 날씨만 도와주면 됨',[],6,[['d4','날씨가 제일 말을 안 듣죠']]]]],
  etc:[[['d1','달력에 적어 둠. 작년엔 끝난 다음 날 알았음',[],5,[]],['d9','누구 나오는지 아시는 분? 좋아하는 팀이면 연차 씀',[],4,[['d12','연차는 일단 쓰고 보는 거예요']]]],
       [['d4','근처 사는데 한 번도 안 가 봄. 이번엔 가 볼까 함',[],6,[['d11','원래 자기 동네 건 안 간다면서요']]],['d12','팀 사람들이랑 가기로 했는데 벌써 두 명 빠짐',[],3,[]]]]
};
function addFestivalStoryDemos(){
  if(!LOC) return;
  if(!DEMO_REAL && ((_evtSrc&&_evtSrc.length) || !(window.kakao&&kakao.__pv))){ const all=S.posts(), kp=all.filter(p=>!p._festDemo); if(kp.length!==all.length) S.setPosts(kp); return; }
  const src=(typeof _evtSrc!=='undefined'&&_evtSrc&&_evtSrc.length)?_evtSrc:(typeof _EVENTS_DEMO!=='undefined'?_EVENTS_DEMO:(typeof EVENTS!=='undefined'?EVENTS:[]));
  if(!src||!src.length) return;
  const keep=S.posts().filter(p=>!p._festDemo), now=Date.now(), H=3600000, out=[], used={};
  _demoSeed=20261224;
  const isLive=ev=>!!(ev.ongoing || (ev.dday!=null && ev.dday<=0));
  const near=src.filter(ev=>_validLatLng(ev.lat,ev.lng)).sort((a,b)=>dist(LOC.lat,LOC.lng,a.lat,a.lng)-dist(LOC.lat,LOC.lng,b.lat,b.lng));
  const take=(set,name,ev)=>{ let k=_FEST_SORT(ev.title||''); const nx=q=>{ const i=used[name+q]||0; if(!set[q][i]) return null; used[name+q]=i+1; return set[q][i]; }; return nx(k)||nx('etc'); };
  const put=(ev,live)=>{ const T=take(live?_FEST_LIVE:_FEST_SOON, live?'L':'S', ev); if(!T) return;
    const name=(ev.place&&!_isAddrName(ev.place))?ev.place:ev.title;
    T.forEach(([a,t,im,l,c],i)=>{ const u=DEMO_PEOPLE[a], pos=_dJit(ev.lat,ev.lng,i===2?60:180), mo=live&&i===2, ck=live&&i!==1;
      const h=live?[19,43,1.8][i]:[30,75][i];
      const p={id:'df_'+(ev.id)+'_'+i, uid:a, uname:u.name, col:u.col, txt:t, imgs:im.map(x=>_DPID(x,800)), kind:mo?'moment':'pin', lat:pos.lat, lng:pos.lng,
        place:name, ts:now-Math.round(h*H), likes:l, likedBy:[], cmts:[], here:ck?1:0, _demo:true, _festDemo:true, _festEvId:ev.id};
      _demoReact(p,c); if(mo) _demoMarkCard(p,i); out.push(p); }); };
  near.filter(isLive).slice(0,2).forEach(ev=>put(ev,true));
  near.filter(ev=>!isLive(ev)).slice(0,2).forEach(ev=>put(ev,false));
  // 축제 자료는 앱을 열 때마다 받아 와서 이 함수가 다시 불린다 — 내가 남긴 하트·댓글은 같은 번호 글로 옮겨 잃지 않게
  const prev={}; S.posts().forEach(p=>{ if(p._festDemo) prev[p.id]=p; });
  out.forEach(p=>{ const o=prev[p.id]; if(!o||!ME) return;
    if((o.likedBy||[]).includes(ME.id) && !p.likedBy.includes(ME.id)){ p.likedBy.push(ME.id); p.likes++; }
    (o.cmts||[]).filter(c=>c.uid===ME.id).forEach(c=>p.cmts.push(c));
    if(o.txt===p.txt && o.imgs && o.imgs[0] && String(o.imgs[0]).startsWith('idb:') && p._needCard){ p.imgs=o.imgs; delete p._needCard; } });   // 이미 그린 글 카드는 다시 그리지 않음
  S.setPosts(keep.concat(out));
  // 축제 데모 글은 체크인 기록을 따로 만들지 않는다(앱을 열 때마다 통째로 다시 만들어지고, 체크인 기록은 '요새 뜨는 곳' 셈에도 들어가서).
  //  그 사람 체크인 목록에는 글에서 찾아낸 체크인(_ckFromPost — 글의 장소 이름)으로 나온다.
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 300);
}

// 직접 고른 명소 데모 글 10개 — 내게 가장 가까운 명소에 넷(+ 반경 안이지만 다른 장소 이름이 붙은 글 하나), 비자림 셋, 석촌호수 둘.
//  이름을 붙인 글은 한 곳에 3개까지 — 4개가 되면 같은 곳이 ⭐ 묶음으로 한 번 더 나온다. 이름 없는 글은 600m 안이라 그 명소 글로 들어간다(_t100PostOk).
//  가장 가까운 명소는 사람마다 달라서(절·공원·계곡…) 어디에나 맞는 말만 쓴다.
function _addTour100Demos(){
  if(!LOC || typeof TOUR100==='undefined') return;
  const keep=S.posts().filter(p=>!p._t100Demo), now=Date.now(), H=3600000, out=[];
  _demoSeed=20261225;
  const put=(e,id,o)=>{ const u=DEMO_PEOPLE[o.a], pos=o.pos||_dJit(e.lat,e.lng,Math.min(e.r*0.35,200));
    const p={id:'dt_'+e.id+'_'+id, uid:o.a, uname:u.name, col:u.col, txt:o.t, imgs:(o.im||[]).map(i=>_DPID(i,800)), kind:o.k||'pin', lat:pos.lat, lng:pos.lng,
      place:o.place===undefined?(e.q||e.n):o.place, ts:now-Math.round(o.h*H), likes:o.l||0, likedBy:[], cmts:[], here:(o.ck||o.k==='moment')?1:0, _demo:true, _t100Demo:true};
    _demoReact(p,o.c); if(p.kind==='moment') _demoMarkCard(p,out.length); out.push(p); };
  const e=TOUR100.slice().sort((a,b)=>dist(LOC.lat,LOC.lng,a.lat,a.lng)-dist(LOC.lat,LOC.lng,b.lat,b.lng))[0], by=id=>TOUR100.find(x=>x.id===id);
  if(e){
    put(e,0,{a:'d5',ck:1,h:49,im:[518],l:9,t:'달리려고 왔다가 그냥 걸었습니다. 여기는 걷는 게 맞습니다',c:[['d10','잘하셨어요']]});
    put(e,1,{a:'d10',h:190,im:[216],l:14,t:'평일 오전에는 사람이 거의 없다. 한 시간 동안 세 명 만났다'});
    put(e,2,{a:'d3',k:'moment',h:7,l:6,t:'까미가 집에 안 간대요\n10분째 협상 중',c:[['d6','누가 이겼어요?'],['d3','까미요']]});
    put(e,3,{a:'d6',place:null,h:330,l:3,t:'동네에 이런 데가 있는 줄 이사 오고 3년 만에 알았어요'});
    put(e,'x',{a:'d2',ck:1,place:'입구 어묵집',pos:_dAt(e.lat,e.lng,140,Math.min(e.r*0.5,300)),h:71,l:8,t:'걷고 내려와서 어묵 두 개. 사실 이걸 먹으려고 걸었다',c:[['d1','순서가 중요하죠']]});   // 다른 장소 이름 — 그 명소 글에 섞이지 않아야 한다
  }
  const bj=by(126472), sc=by(754052);
  if(bj && bj!==e){
    put(bj,0,{a:'d7',ck:1,h:130,im:[324,502],l:23,t:'나무가 너무 커서 사진에 다 안 들어온다. 몇 장 찍다가 카메라를 내려놨다',c:[['d10','그게 맞아요 거기는']]});
    put(bj,1,{a:'d10',ck:1,h:410,im:[568],l:17,t:'비 온 다음 날 갔다. 흙냄새가 한참 따라왔다'});
    put(bj,2,{a:'d6',h:620,l:6,t:'유모차로 어디까지 갈 수 있는지 아시는 분 계실까요? 봄에 가려고요',c:[['d3','중간부터 돌이 좀 있었던 것 같아요. 저도 확실하진 않습니다']]});
  }
  if(sc && sc!==e){
    put(sc,0,{a:'d5',ck:1,h:58,im:[202],l:10,t:'한 바퀴 돌고 한 바퀴 더 돌았습니다. 평평해서 뛰기 좋습니다'});
    put(sc,1,{a:'d12',ck:1,h:240,l:7,t:'점심시간에 반 바퀴 걷고 들어가면 오후가 좀 낫다',c:[['d1','회사가 근처세요? 부럽'],['d12','그날만 외근이었어요..']]});
  }
  S.setPosts(keep.concat(out));
  // 체크인하고 쓴 명소 글의 체크인(고른 장소)
  const ck=S.g('checkins',[]).filter(c=>!c._t100);
  out.filter(p=>p.here).forEach(p=>ck.push({id:'cid_'+p.id, uid:p.uid, lat:p.lat, lng:p.lng, place:p.place, placeId:null, pick:1, ts:p.ts-10*60000, _demo:true, _t100:1}));
  S.s('checkins',ck);
}

// 진짜 축제·직접 고른 명소에 붙는 지어낸 후기 스위치(12-28 사용자: 만드는 동안엔 켜 두고, 지인에게 보여 주기 전·출시 전에 끈다).
//  false로 바꾸고 올리기만 하면 된다 — 이미 만들어 둔 후기도 휴대폰마다 저절로 지워진다(DEMO_VER가 같이 바뀜). 내가 쓴 글은 남는다.
const DEMO_REAL=false;
const DEMO_VER=DEMO_REAL?'v28':'v28-off';  // 견본 데이터 버전 — 바뀌면 예전 견본을 모두 지우고 새로 만든다(v28: 12-28 — 60개로 새로 씀, 내 기록은 만들지 않음. v27: 12-28 — 축제·명소 후기를 스위치로. v25: 12-27 — 인기 명소 데모에서 '○○ 골목' 이름 뺌. v24: 12-27 밤 — 체크인은 고른 장소(이름)·주소로, 체크인한 글엔 장소 이름, 팔로우 표, 규칙을 하나씩 보여 주는 글들)
const _DEMO_CARD_COLS=['#FFD43B','#FF6B4A','#3DD6A3','#4DA8FF','#FF8FB8','#141416'];

function _demoMarkCard(p, i){
  // 모먼트엔 본문이 없다(12-24 꾸미기 개편) — 견본 모먼트도 글은 모두 맨 앞 글 카드 안에만, 피드의 글 줄은 숨김(12-25 사용자: '모먼트인데 왜 글이 있지')
  const t=String(p.txt||'').trim(); if(!t) return;
  const bg=(p.imgs||[]).length ? _DEMO_CARD_COLS[i%_DEMO_CARD_COLS.length] : '#FFFFFF';
  p._needCard={bg, txt:t.length>70?t.slice(0,69)+'…':t, head:(p.imgs||[]).length>0}; p.tcard=true;
}
async function _demoCardsFill(){
  const posts=S.posts(); if(!posts.some(p=>p._needCard)) return;
  try{ if(document.fonts) await document.fonts.load(`800 40px ${TC_FONT}`); }catch(e){}
  const ps=S.posts(); let n=0;
  ps.forEach(p=>{ const c=p._needCard; if(!c) return;
    try{ const img=_tcMake(c.txt, c.bg, 1, 720); p.imgs = c.head ? [img].concat(p.imgs||[]) : [img]; delete p._needCard; n++; }catch(e){} });
  if(n){ S.setPosts(ps); try{ if(CURTAB==='home' && typeof renderFeed==='function') renderFeed(); }catch(e){} }
}
function ensureDemoPosts(){
  try{ _demoNearFest(); }catch(e){}
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 400);
  setTimeout(()=>{ try{ _demoAddrFill(); }catch(e){} }, 900);
  const posts=S.posts();
  const hasAnyDemo=posts.some(_isDemoPost);
  // 데모가 없거나, 예전 버전 데모면 최신 데이터로 재시드(사용자 게시물/상호작용은 addDemo가 보존)
  if(hasAnyDemo && S.g('demoVer','')===DEMO_VER){ _demoKeepFresh(); return; }
  addDemo(true);  // silent seed (LOC 없으면 내부에서 그냥 반환)
  if(LOC){ S.s('demoVer',DEMO_VER); S.s('demoSeedAt',Date.now()); }  // 실제 시드된 경우에만 기록
}
// 견본 글은 처음 만든 시각에 멈춰 있어서, 하루가 지나면 견본 모먼트가 모두 24시간을 넘겨 사라지고
// 모먼트 띠도 볼 수 없게 된다(12-17 고장). 앱을 열 때마다 견본 글·댓글·체크인의 시각을 지금 기준으로 당겨
// "방금 전·몇 시간 전" 모양을 그대로 유지한다. 사용자가 직접 쓴 글은 건드리지 않는다.
function _demoKeepFresh(){
  const at=S.g('demoSeedAt',0), now=Date.now();
  if(!at){ S.s('demoSeedAt',now); return; }
  const d=now-at; if(d<10*60*1000) return;
  const posts=S.posts(); let n=0;
  posts.forEach(p=>{ if(!_isDemoPost(p)) return; n++; p.ts+=d;
    (p.cmts||[]).forEach(c=>{ if(!ME||c.uid!==ME.id) c.ts+=d; }); });
  if(n) S.setPosts(posts);
  const ns=S.notifs(); if(ns.some(x=>x._demo)){ ns.forEach(x=>{ if(x._demo) x.ts+=d; }); S.setNotifs(ns); }
  const ck=S.g('checkins',[]); let m=0; ck.forEach(c=>{ if(c._demo){ c.ts+=d; m++; } }); if(m) S.s('checkins',ck);
  S.s('demoSeedAt',now);
}

async function clearAll(){
  if(!await uiAsk('모든 데이터를 초기화할까요?\n게시물·알림·프로필·설정이 모두 지워지고 앱이 처음 상태로 돌아가요. 되돌릴 수 없어요.',{ok:'초기화',danger:true})) return;
  localStorage.clear(); _rcpWipe();   // localStorage 전체 리셋 + 꾸미기 재료
  toast('모두 지웠어요. 앱을 다시 시작해요');
  setTimeout(()=>location.reload(),500);
}
