// ═══════════════════════════════════════════════
// DEMO DATA — 견본 글(12-27 밤 새로 만듦, v24)
//  견본 사람 12명이 내 주변·여러 동네·축제·직접 고른 명소에 핀·모먼트를 올리고, 서로 댓글·하트·저장·체크인·팔로우를 한다.
//  '지금 규칙'을 하나씩 눈으로 볼 수 있게 만든다 — 무엇이 어느 규칙을 보여 주는지는 아래 표(_DEMO_RULES)와 CLAUDE.md '견본 글'.
//   · 체크인 = 사람이 고른 장소(이름 있음, pick) 또는 그 자리 주소 — 이름 없는 체크인은 만들지 않는다
//   · 체크인하고 쓴 글(here)에는 그 장소 이름(또는 주소)이 붙는다
//   · 모먼트 = 체크인한 곳에서만, 본문 없이 글 카드(tcard). 방금·한창·거의 끝난 것(띠 길이), 지난 것(내 것은 프로필에만, 남의 것은 안 보임)
//   · 핀 = 체크인한 글 / 검색으로 장소만 고른 글 / 지도에서 자리만 찍은 글(이름 없음)
//   · 사진 0장(짧은 글·조금 긴 글·넘치는 글)·1장·여러 장(6장), 비율 1:1과 4:5, '+n명과 함께', 공개 범위
//   · 같은 자리(10m 안)에 쌓인 글(지도 말풍선 +N), HOT(최근 7일 급증, 내 주변·다른 동네), POPULAR(사진 있는 곳·사진 없는 곳·직접 고른 명소)
//   · 팔로워·팔로잉 숫자 = 실제 목록(견본 사람들끼리의 팔로우 표 DEMO_FOLLOWS)
//  견본 글은 모두 _demo 표시가 있어 DEMO_VER가 바뀌면 통째로 지우고 다시 만든다(내가 쓴 글·내가 견본 글에 단 댓글·하트는 그대로).
//  정식으로 내놓기 전엔 견본 글 전부를 끈다(진짜 사람이 쓴 것처럼 보이면 안 된다).
// ═══════════════════════════════════════════════
let _demoSeed=20261227;
function _demoRnd(){ _demoSeed=(_demoSeed*1664525+1013904223)>>>0; return _demoSeed/4294967296; }
const _dPick=a=>a[Math.floor(_demoRnd()*a.length)];
const _DPIC=s=>`https://picsum.photos/seed/${s}/600/400`;
// h = 아이디처럼 보이는 이름(@…). 예전엔 화면에 '@d4' 같은 견본 번호가 그대로 보였다(12-27 밤 점검)
const DEMO_PEOPLE={
  d1:{name:'김민준',col:'c0',h:'minjun.k'},  d2:{name:'이서연',col:'c4',h:'seoyeon_lee'}, d3:{name:'박지호',col:'c2',h:'jiho.park'},  d4:{name:'최수아',col:'c1',h:'sua.choi'},
  d5:{name:'정태양',col:'c3',h:'taeyang_j'}, d6:{name:'한가영',col:'c6',h:'gayoung.han'}, d7:{name:'오세훈',col:'c5',h:'sehun.oh'},   d8:{name:'유나',col:'c4',h:'yuna_day'},
  d9:{name:'도윤',col:'c0',h:'doyun.d'},     d10:{name:'서아',col:'c6',h:'seoa.log'},     d11:{name:'민재',col:'c3',h:'minjae.m'},    d12:{name:'지아',col:'c5',h:'jia.walk'}
};
const _DKEYS=Object.keys(DEMO_PEOPLE);
const _isDemoPost=p=>!!(p&&(p._demo||p._meDemo||p._festDemo||p._t100Demo||(p.uid&&(DEMO_PEOPLE[p.uid]||/^fd\d/.test(p.uid)))));

// ── 팔로우 표: 누가 누구를 팔로우하나('me' = 나). 프로필의 팔로워·팔로잉 숫자와 목록은 모두 여기서 나온다 ──
//  (12-27 밤 점검 — 예전엔 숫자는 아무 수(413명), 목록은 늘 8줄이라 숫자와 목록이 맞지 않았다. 서버가 생기면 진짜 팔로우 자료로 바꾼다)
const DEMO_FOLLOWS={
  d1:['d2','d3','d5','d8','me'], d2:['d1','d4','d6','d10','me'], d3:['d1','d5','d7'],      d4:['d2','d8','d12'],
  d5:['d1','d3','d9'],           d6:['d2','d4','d10','d12','me'], d7:['d3','d5','d11'],     d8:['d1','d4','d9','d12'],
  d9:['d5','d8','d11','me'],     d10:['d2','d6','d12'],           d11:['d7','d9'],          d12:['d4','d6','d8','d10','me']
};
function _handleOf(uid){ if(ME && uid===ME.id) return ME.id.replace('u_','user'); const d=DEMO_PEOPLE[uid]; return (d&&d.h)||String(uid||''); }
// 화면에 쓰는 '@아이디' 글자. 내 아이디는 로그인이 생기기 전엔 기기가 저절로 만든 값(@user…)이라 보여 주지 않는다(12-27 사용자 결정) → 빈 글자.
//  로그인이 생겨 사람이 아이디를 정하면 여기서 그 값을 돌려주면 된다. 화면에 '@'를 직접 붙여 쓰지 말고 이 함수를 쓴다.
function _handleTxt(uid){ if(ME && uid===ME.id) return ''; const h=_handleOf(uid); return h?('@'+h):''; }
// uid를 팔로우하는 사람들 / uid가 팔로우하는 사람들(번호 목록)
function followersOf(uid){
  const me=ME&&ME.id, out=[];
  if(uid===me){ _DKEYS.forEach(k=>{ if(DEMO_FOLLOWS[k].includes('me')) out.push(k); }); return out; }
  if(typeof _uprofFollowed!=='undefined' && _uprofFollowed.has(uid) && me) out.push(me);
  _DKEYS.forEach(k=>{ if(k!==uid && DEMO_FOLLOWS[k].includes(uid)) out.push(k); });
  return out;
}
function followingOf(uid){
  const me=ME&&ME.id;
  if(uid===me) return (typeof _uprofFollowed!=='undefined')?[..._uprofFollowed].filter(x=>x!==me):[];
  return (DEMO_FOLLOWS[uid]||[]).map(k=>k==='me'?me:k).filter(Boolean);
}

// 댓글 문구 — 글 종류에 맞게 골라 쓴다(같은 말이 줄줄이 반복되지 않게 섞음)
const _DCMT={
  food:['헐 여기 저도 가 봤는데 진짜 맛있어요','웨이팅 몇 분 정도 했어요?','주말에도 하나요?','사진만 봐도 배고프네요','혹시 주차 되나요?','여기 2층 자리가 더 좋아요','메뉴 뭐가 제일 맛있었어요?','가격은 어느 정도예요?'],
  cafe:['분위기 너무 좋아 보여요','콘센트 있나요? 작업하러 가 보고 싶어요','디저트도 맛있어요?','창가 자리 명당이네요','여기 원두 사서 왔는데 좋더라고요','몇 시까지 해요?'],
  view:['와 하늘 색 미쳤다','저도 지금 근처인데 가 볼게요','여기 사진 명소였구나','실물이 더 예뻐요 진짜','다음 주에 가려고 저장해요','몇 시쯤 가야 이렇게 보여요?'],
  live:['지금 가면 아직 있을까요?','헉 바로 앞인데 가 봐야겠다','사람 많아요?','실시간 정보 감사해요','저도 방금 지나왔어요 ㅋㅋ','몇 시까지 한대요?'],
  fest:['작년에 가 봤는데 진짜 좋았어요','주차 어디에 하셨어요?','아이랑 가기 괜찮나요?','먹거리 부스 많아요?','저녁에 조명 켜지면 더 예뻐요','입장료 있어요?','셔틀버스 다니나요?'],
  tour:['여기 꼭 가 보고 싶었는데','몇 시간 코스예요?','근처 맛집도 알려 주세요','사진 구도 너무 좋다','평일에 가면 한적해요','여기 계절마다 느낌이 달라요']
};
// 글쓴이 답글 — 어떤 댓글에 붙어도 어색하지 않은 말만(예전엔 '지금 가면 아직 있을까요?'에 '2층 강추예요'가 붙었다)
const _DREPLY=['댓글 고마워요!','꼭 와 보세요, 후회 안 해요','저도 또 가려고요','도움이 됐다니 다행이에요','다음에 같이 가요','맞아요, 저도 그렇게 느꼈어요'];

// 한 글에 반응(하트·댓글·저장) 붙이기
function _demoReact(p, kind, nCmt){
  const others=_DKEYS.filter(k=>k!==p.uid);
  const nLike=p.likes||0, liked=[];
  for(let i=0;i<Math.min(nLike,6);i++){ const k=others[(Math.floor(_demoRnd()*others.length))]; if(!liked.includes(k)) liked.push(k); }
  p.likedBy=liked;
  if(p.kind!=='moment') p.saves=Math.round(nLike*(0.15+_demoRnd()*0.35));
  const pool=(_DCMT[kind]||_DCMT.view).slice().sort(()=>_demoRnd()-0.5), cm=[]; let t=p.ts+5*60000;   // 섞어서 차례로 — 한 글에 같은 댓글이 두 번 나오지 않게
  const gen=_DCMT.view.concat(_DCMT.live).filter(x=>!pool.includes(x)).sort(()=>_demoRnd()-0.5);
  const who=others.slice().sort(()=>_demoRnd()-0.5), rep=_DREPLY.slice().sort(()=>_demoRnd()-0.5); let nRep=0;   // 댓글 쓴 사람·답글도 한 글 안에서 겹치지 않게
  for(let i=0;i<nCmt;i++){
    const k=who[i%who.length], u=DEMO_PEOPLE[k];
    const span=Math.max(2*60000, Math.min(Date.now()-60000, p.ts+3*86400000)-p.ts);   // 글 올린 뒤 지금까지(길면 3일) 사이에 고르게
    t=p.ts+Math.round(span*(i+0.4+_demoRnd()*0.5)/(nCmt+0.5));
    cm.push({id:'dc_'+p.id+'_'+i, uid:k, uname:u.name, col:u.col, txt:(i<pool.length?pool[i]:gen[(i-pool.length)%gen.length]), ts:Math.min(t,Date.now()-60000), likes:Math.floor(_demoRnd()*6)});
    if(_demoRnd()<0.3 && DEMO_PEOPLE[p.uid] && nRep<2){   // 글쓴이가 가끔 답한다(한 글에 두 번까지)
      t+=Math.round(span*0.1*_demoRnd()); const a=DEMO_PEOPLE[p.uid];
      cm.push({id:'dc_'+p.id+'_r'+i, uid:p.uid, uname:a.name, col:a.col, txt:'@'+u.name+' '+rep[nRep++], ts:Math.min(t,Date.now()-30000), likes:Math.floor(_demoRnd()*3)});
    }
  }
  p.cmts=cm;
  p.views=_seedViews(nLike, (p.id||'').length*7+nCmt);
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
  lib:['구립도서관 1층 카페',340,460], bunsik:['맵당 분식',70,340],      alley:['시장 골목 국숫집',110,380], gate:['중앙시장 입구',85,470]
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
  // o: {id,a(글쓴이),k(pin|moment),h(몇 시간 전),lat,lng,t(글),im(사진 수),l(하트),c(댓글 수),cat(댓글 말투),
  //     place(장소 이름), ck(체크인하고 쓴 글), addr(그 자리 주소로 체크인 — 주소는 나중에 채운다), ir(사진 비율 0.8=4:5), w(함께한 사람), vis(공개 범위)}
  const mk=(o)=>{
    const u=o.a==='me'?ME:Object.assign({id:o.a},DEMO_PEOPLE[o.a]);
    const imgs=[]; for(let i=0;i<(o.im||0);i++) imgs.push(_DPIC(o.id+'_'+i));
    const p={id:o.id, uid:u.id, uname:u.name, col:u.col, txt:o.t, imgs, kind:o.k||'pin', lat:o.lat, lng:o.lng,
      ts:now-Math.round(o.h*H), likes:o.l||0, likedBy:[], cmts:[], place:o.place||null};
    if(o.a==='me') p._meDemo=true; else p._demo=true;
    if(p.kind==='moment' || o.ck || o.addr) p.here=1;            // 모먼트는 체크인한 곳에서만
    if(o.addr){ p.place=null; p._needAddr=1; }                    // 장소 대신 그 자리 주소로 체크인한 글 — 주소는 _demoAddrFill이 채운다
    if(o.ir) p.ir=o.ir;
    if(o.w && o.w.length) p.withIds=o.w.slice();
    if(o.vis && o.vis!=='all') p.vis=o.vis;
    if(o.flag) p[o.flag]=true;
    _demoReact(p, o.cat||'view', o.c||0);
    if(p.kind==='moment') _demoMarkCard(p, add.length);
    add.push(p); return p;
  };
  const P=k=>_demoPlace(k), at=(pl,m)=>Object.assign({place:pl.name}, _dJit(pl.lat,pl.lng,m==null?6:m));

  // ① 내 주변 — 최근 7일에 몰려 있어 🔥 '요새 뜨는 곳'이 된다. 장소마다 글은 3개까지(4개가 되면 그 장소가 ⭐ 인기 명소로도 한 번 더 묶인다)
  const plaza=P('plaza'), park=P('park'), river=P('river'), bagel=P('bagel'), noodle=P('noodle'), lib=P('lib');
  [
    {...at(plaza), a:'d8', k:'moment',h:0.2, im:2,l:31,c:4,cat:'live', t:'역 앞 광장에 푸드트럭 다섯 대 왔어요 🌮 타코랑 크레페 있고 줄은 아직 짧아요'},                          // 방금 올린 모먼트(띠가 한 칸)
    {...at(noodle), a:'d3', k:'pin', ck:1, h:20, im:3,l:27,c:6,cat:'food', t:'시장 안쪽 칼국숫집 드디어 가 봤어요. 바지락이 한가득이고 김치가 진짜 맛있어요. 점심엔 11시 반 전에 가야 안 기다려요'},
    {...at(park), a:'d5', k:'moment',h:2.5, im:0,l:12,c:2,cat:'live', t:'지금 공원 분수 틀었어요! 아이들 엄청 신나 함'},                                                  // 사진 없는 모먼트 = 흰 글 카드 한 장
    {...at(P('cafe2')), a:'d1', k:'pin', h:46, im:2,l:23,c:3,cat:'cafe', t:'골목 2층 카페, 창가 자리에서 보는 노을이 예술이에요 ☕ 콘센트 많고 조용해서 작업하기 좋아요'},         // 체크인 없이 검색으로 장소만 고른 핀
    {...at(river), a:'d10',k:'moment',h:0.6, im:1,l:9, c:1,cat:'live', t:'산책로 나무에 조명 달았네요. 밤에 오니까 분위기가 완전 달라요'},
    {...at(bagel), a:'d2', k:'pin', ck:1, h:30, im:1,l:17,c:2,cat:'food', t:'새로 생긴 베이글집 소금버터 베이글 강추. 오후 2시면 다 팔려요'},
    {...at(P('galbi')), a:'d4', k:'pin', h:70, im:0,l:6, c:1,cat:'food', t:'회식 장소 찾는 분들, 사거리 갈빗집 룸이 넓고 고기 질도 좋아요. 12명까지 한 방에 들어가요'},
    {...at(plaza), a:'d9', k:'moment',h:4, im:0,l:14,c:3,cat:'live', t:'붕어빵 아저씨 오늘 정류장 앞으로 자리 옮기셨어요 🐟'},
    {...at(river), a:'d7', k:'pin', ck:1, h:96, im:2,l:11,c:2,cat:'view', t:'천변 산책로 새로 정비했어요. 자전거 길이랑 걷는 길이 나뉘어서 훨씬 편해요'},
    {...at(plaza), a:'d12',k:'moment',h:1.2, im:3,l:21,c:5,cat:'live', t:'주말 플리마켓 열렸어요! 손뜨개 소품이랑 빈티지 옷 구경 중이에요'},
    {...at(lib), a:'d11',k:'pin', h:120, im:1,l:8, c:1,cat:'cafe', t:'도서관 1층 카페 라떼 2,500원… 가성비 최고예요'},
    {...at(P('bunsik')), a:'d6', k:'pin', ck:1, h:150, im:2,l:15,c:2,cat:'food', t:'동네 분식집 떡볶이 국물이 달지 않고 칼칼해요. 순대는 꼭 간이랑 같이 달라고 하세요'},
    {...at(bagel), a:'d2', k:'moment',h:21.5, im:1,l:7, c:1,cat:'live', t:'마감 세일 시작했어요. 남은 베이글 세 개에 5천 원'},                                                // 거의 끝나 가는 모먼트(띠가 거의 꽉 참)
    {...at(park), a:'d5', k:'pin', ck:1, h:5, im:6,l:26,c:4,cat:'view', ir:0.8, w:['d1','d9'],                                                                         // 사진 6장 · 4:5 · +2명과 함께 · 사진 글인데 글이 긴 것
      t:'분수광장 한 바퀴 돌고 왔어요. 잔디밭 쪽은 돗자리 펴기 좋고, 놀이터 옆 벤치는 그늘이 넓어요.\n\n주말 오후엔 버스킹도 하는데 5시쯤이 사람이 제일 많았어요. 화장실은 관리동 뒤쪽이 깨끗해요.'},
    {..._dAt(LOC.lat,LOC.lng,185,210), a:'d9', k:'pin', h:8, im:1,l:5, c:1,cat:'view', t:'골목 담벼락에 새 벽화가 생겼어요. 지나가다 한 장'},                                       // 지도에서 자리만 찍은 핀(장소 이름 없음, 체크인 없음)
    {...at(noodle), a:'d3', k:'moment',h:26, im:1,l:4, c:0,cat:'live', t:'오늘 재료 소진으로 일찍 닫는대요'},                                                             // 24시간 지난 남의 모먼트 — 어디에도 보이지 않아야 한다
    {..._dAt(LOC.lat,LOC.lng,235,330), a:'d11',k:'pin', addr:1, h:12, im:1,l:9, c:2,cat:'view', t:'집 앞 골목에 눈 쌓인 모습이 예뻐서 남겨요'},                                     // 장소 대신 그 자리 주소로 체크인한 핀
  ].forEach((d,i)=>mk(Object.assign({id:'dn_'+i}, d)));
  // 내 주변 인기 명소(같은 장소에 글이 쌓인 곳, 사진 있음) — ⭐ 묶음. 한 달에 걸쳐 6개, 모두 8m 안(지도 말풍선 +N)
  const pop=P('book');
  ['책 읽다 보니 해가 졌어요. 2층 다락방 자리 너무 아늑해요 📚','주인분이 골라 주신 책 너무 좋았어요. 다음엔 독서모임도 가 보려고요','음료 시키면 책 한 권 무료로 빌려 읽을 수 있어요',
   '비 오는 날 오면 더 좋아요. 빗소리 들으면서 책 읽기','평일 낮엔 거의 전세 내고 있었어요 ㅋㅋ','작은 전시도 하고 있었어요. 동네 작가님 그림이래요']
    .forEach((t,i)=>mk({id:'dpop_'+i, a:_DKEYS[(i*5+2)%12], k:'pin', h:[30,200,400,520,640,760][i], im:i%3===2?0:(i%2?1:2), l:14+i*3, c:2+i%3, cat:'cafe', t, ck:i!==4, ...at(pop,7)}));

  // ② 글 펼치기 견본(사진 없는 핀 세 단계 + 사진 있는데 글이 긴 핀)
  const C=(pid,i,k,txt,m)=>({id:'dtc_'+pid+'_'+i, uid:k, uname:DEMO_PEOPLE[k].name, col:DEMO_PEOPLE[k].col, txt, ts:now-m*60000, likes:0});
  const long=['여기 골목 끝 작은 국숫집, 간판도 없는데 점심마다 줄이 서요.',
    '','멸치 육수가 진하고 면은 손으로 뽑아서 쫄깃해요. 양념장은 테이블마다 있는데 한 숟가락만 넣어도 맛이 확 살아나요.',
    '','사장님이 혼자 하셔서 회전이 느린 편이에요. 11시 50분쯤 가면 바로 앉을 수 있고, 12시 넘으면 15분은 기다린다고 보면 돼요.',
    '','현금만 받으세요. 근처 편의점에 현금 인출기 있어요.','','메뉴는 잔치국수, 비빔국수, 김밥 세 가지뿐인데 비빔국수가 제일 인기예요. 오이랑 김가루 듬뿍 올려 주시고 매운 정도도 말하면 맞춰 주세요.',
    '','주차는 안 되고 지하철역에서 걸어서 7분 정도예요. 비 오는 날엔 골목이 좀 미끄러우니 조심하세요.','','다음엔 김밥도 먹어 보려고요 🍜'].join('\n');
  const TX=[
    {id:'dtx1', a:'d2', ck:1, h:1.3, l:4,  ...at(river), t:'퇴근길에 본 노을이 너무 예뻐서 잠깐 멈췄어요. 이 동네 하늘 원래 이랬나요?', cm:[['d4','오늘 하늘 진짜 미쳤죠',40]]},                 // 짧아서 다 보이는 글
    {id:'dtx2', a:'d3', h:2.6, l:11, ...at(lib), t:'동네 도서관 3층 창가 자리 추천해요.\n\n오후 3시쯤 햇빛이 딱 들어오고, 콘센트도 자리마다 있어요. 주말엔 10시 열자마자 자리가 차니 조금 일찍 가세요.\n\n1층 카페 라떼도 2,500원이라 가성비 최고예요.',
      cm:[['d1','오 몰랐어요 가볼게요',90],['d5','주차도 되나요?',70],['d3','지하에 2시간 무료예요!',60]]},                                                                       // 조금 긴데 다 보이는 글
    {id:'dtx3', a:'d5', ck:1, h:3.9, l:27, ...at(P('alley')), t:long,
      cm:[['d1','저번에 갔는데 진짜 맛있었어요',200],['d2','현금만이라니 꿀팁 감사해요',180],['d4','비빔국수 매운가요?',150],['d5','보통으로 하면 신라면 정도예요',140],['d6','주말에도 하나요?',120],['d5','일요일은 쉬어요',110],['d7','김밥 맛있어요 꼭 드세요',30]]},   // 넘쳐서 더보기가 생기는 글
    {id:'dtx4', a:'d6', h:5.2, l:9, im:1, ...at(P('gate')), t:'오늘 시장 입구에 붕어빵 아저씨 오셨어요! 팥이랑 슈크림 두 가지인데 슈크림이 금방 떨어져요. 세 개 2천원이고 카드도 돼요.',
      cm:[['d2','슈크림 최고',25],['d7','몇 시까지 하세요?',12]]},                                                                                                        // 사진 있는데 글이 긴 글(첫 줄 + 더보기)
  ];
  TX.forEach(d=>{ const p=mk(Object.assign({k:'pin', c:0}, d)); p.cmts=d.cm.map((c,i)=>C(d.id,i,c[0],c[1],c[2])); });

  // ③ 다른 동네 — 홍대는 최근 3일에 몰려 🔥, 을지로·성수·해운대는 같은 장소에 쌓여 ⭐, 전주는 사진 없는 글만 쌓인 ⭐(머리 줄에 공유·핀마크가 붙는 모양)
  const CITY=[
    {c:[37.5563,126.9236], recent:true, cat:'live', list:[
      {a:'d10',k:'moment',im:2,l:33,c:4,pl:['홍대 걷고싶은거리',0,0],    t:'걷고싶은거리 버스킹 세 팀이 동시에 해요 🎸 완전 축제 분위기'},
      {a:'d1', k:'pin',   im:1,l:18,c:2,pl:['연남동 엘피바',330,520],cat:'cafe', t:'연남동 LP바 발견. 신청곡 받아 주셔서 시간 가는 줄 몰랐어요'},
      {a:'d4', k:'moment',im:0,l:11,c:2,pl:['홍대 놀이터',150,280],      t:'지금 놀이터 앞 캐리커처 10분 대기예요'},
      {a:'d8', k:'pin',   im:2,l:24,c:3,pl:['소금빵 연남',300,430],cat:'food', t:'소금빵 맛집 오전 11시 오픈런 성공 🥐 오후엔 거의 없어요'},
      {a:'d6', k:'pin',   im:3,l:29,c:5,pl:['경의선숲길 연남 구간',350,380],cat:'view', t:'경의선숲길 피크닉 최고. 돗자리는 입구 편의점에서 팔아요'},
      {a:'d11',k:'moment',im:1,l:7, c:1,pl:['홍대 걷고싶은거리',0,0],    t:'플리마켓 오늘 6시까지래요'}]},
    {c:[37.5662,126.9915], place:'을지로 평양냉면집', cat:'food', list:[
      {a:'d3',k:'pin',im:2,l:41,c:6,t:'슴슴한데 자꾸 생각나는 맛. 편육도 꼭 시키세요'},
      {a:'d5',k:'pin',im:1,l:22,c:3,t:'11시 오픈 전에 줄이 20명… 그래도 회전이 빨라요'},
      {a:'d2',k:'pin',im:0,l:13,c:2,t:'처음엔 밍밍했는데 세 번째 가니까 이 맛을 알겠어요'},
      {a:'d9',k:'pin',im:2,l:19,c:2,t:'만두 반 접시도 돼요. 혼밥하기 좋아요'},
      {a:'d12',k:'pin',im:1,l:16,c:3,t:'겨울에 먹는 냉면이 진짜래요. 국물까지 다 마셨어요'}]},
    {c:[37.5446,127.0560], place:'성수 대림창고', cat:'cafe', list:[
      {a:'d6',k:'pin',im:3,l:35,c:4,ir:0.8,t:'공간이 워낙 넓어서 사진 찍기 좋아요. 전시도 바뀌었어요'},
      {a:'d1',k:'pin',im:1,l:20,c:2,t:'평일 오후엔 한적해요. 커피는 무난'},
      {a:'d10',k:'moment',im:2,l:12,c:2,t:'오늘 팝업 굿즈 아직 남았어요!',cat:'live'},
      {a:'d7',k:'pin',im:2,l:17,c:1,t:'천장 높은 창고 카페 감성 그대로예요'}]},
    {c:[35.1590,129.1600], place:'해운대 블루라인파크', cat:'view', list:[
      {a:'d2',k:'pin',im:3,l:52,c:7,t:'스카이캡슐 해 질 녘에 타세요. 예약은 2주 전에 꽉 차요'},
      {a:'d11',k:'pin',im:2,l:28,c:3,t:'해변열차 창가 오른쪽 자리가 바다 쪽이에요'},
      {a:'d4',k:'pin',im:1,l:19,c:2,t:'청사포 다릿돌전망대까지 걸어가도 좋아요'},
      {a:'d8',k:'moment',im:2,l:14,c:2,t:'지금 바다 색 미쳤어요 🌊',cat:'live'}]},
    {c:[35.8150,127.1530], place:'전주 한옥마을 비빔밥집', cat:'food', list:[
      {a:'d9', k:'pin',im:0,l:21,c:3,t:'놋그릇에 나와요. 육회비빔밥이 제일 잘 나간대요'},
      {a:'d12',k:'pin',im:0,l:15,c:2,t:'점심 12시 전에 가면 줄 안 서요. 콩나물국은 계속 더 주세요'},
      {a:'d4', k:'pin',im:0,l:9, c:1,t:'비빔밥 먹고 경기전까지 걸어서 5분이에요'},
      {a:'d7', k:'pin',im:0,l:12,c:2,t:'저녁 7시면 닫아요. 일찍 가세요'}]},
  ];
  CITY.forEach((g,gi)=>g.list.forEach((d,i)=>{
    const h=g.recent ? (i%2? 6+i*9 : 0.3+i*0.8) : 30+((gi*7+i)*53)%600;
    const k=(d.k==='moment' && h>20) ? 'pin' : d.k;
    const pos=d.pl ? Object.assign({place:d.pl[0]}, _dJit(...Object.values(_dAt(g.c[0],g.c[1],d.pl[1],d.pl[2])),6)) : Object.assign({place:g.place}, _dJit(g.c[0],g.c[1],7));
    mk(Object.assign({id:'dc'+gi+'_'+i, h, cat:d.cat||g.cat, ck:k==='moment'||i%2===0}, d, {k}, pos));
  }));
  // 홍대는 '평소보다 늘어난 곳'이 되도록 2주 전 글 하나
  mk({id:'dc0_old', a:'d7', k:'pin', h:24*11, im:1, l:5, c:1, cat:'view', t:'홍대 상상마당 앞 산책', place:'홍대 상상마당', ..._dAt(37.5563,126.9236,200,420)});

  // ④ 내 글 — 여러 동네·시간. 살아 있는 모먼트 2개 + 지난 모먼트 1개(내 프로필에만 남음), 핀 6개. 남들이 하트·댓글을 단다
  const myAddr=_dAt(LOC.lat,LOC.lng,15,25);
  [
    {...at(park,5), k:'moment',h:0.5, im:2,l:12,c:3,cat:'live',t:'퇴근길 동네 하늘 색 너무 예뻐서 찍었어요'},
    {...myAddr, addr:1, k:'moment',h:5, im:0,l:6, c:1,cat:'live',t:'오늘 동네 빵집 신메뉴 나왔대요'},                                             // 주소로 체크인하고 올린 모먼트
    {..._dJit(37.4979,127.0276,6), place:'강남역 골목 삼겹살', ck:1, k:'pin',h:26,  im:2,l:15,c:2,cat:'food',w:['d2','d3'],t:'강남역 뒷골목 삼겹살집, 고기 두께가 남달라요'},   // +2명과 함께
    {..._dJit(37.5446,127.0560,6), place:'성수 대림창고', ck:1, k:'pin',h:60,  im:1,l:9, c:1,cat:'cafe',t:'성수 카페 투어 세 번째 집. 여기 라떼가 제일'},
    {..._dJit(37.5133,127.1001,6), place:'석촌호수', ck:1, k:'pin',h:100, im:3,l:18,c:4,cat:'view',ir:0.8,t:'석촌호수 한 바퀴 🌿 오리 가족 줄지어 가는 거 한참 봤어요'},      // 4:5 사진
    {..._dJit(37.5340,126.9947,6), k:'pin',h:150, im:0,l:4, c:1,cat:'view',t:'이태원 경리단길 낯선 골목. 처음인데 정겨웠어요'},                                   // 자리만 찍은 글(이름·체크인 없음)
    {..._dJit(37.5283,126.9340,6), place:'여의도 한강공원', ck:1, k:'pin',h:220, im:2,l:11,c:2,cat:'view',vis:'followers',t:'여의도 한강공원 자전거 한 바퀴 🚴'},       // 공개 범위: 팔로워
    {..._dJit(37.5623,126.9263,6), place:'연남동 카페 서가', ck:1, k:'pin',h:300, im:1,l:7, c:0,cat:'cafe',t:'연남동 조용한 카페에서 책 읽은 오후'},
    {...at(plaza,5), k:'moment',h:31, im:1,l:8, c:2,cat:'live',t:'광장 트리 점등했어요'},                                                              // 24시간 지난 내 모먼트 — 내 프로필에만 남는다
  ].forEach((d,i)=>mk(Object.assign({id:'dm_'+i, a:'me'}, d)));

  // 내가 견본 글에 남긴 하트·댓글은 같은 번호의 새 글로 옮긴다
  add.forEach(p=>{ const o=old[p.id]; if(!o||!ME) return;
    if((o.likedBy||[]).includes(ME.id) && !p.likedBy.includes(ME.id)){ p.likedBy.push(ME.id); p.likes++; }
    (o.cmts||[]).filter(c=>c.uid===ME.id).forEach(c=>p.cmts.push(c)); });
  S.setPosts(posts.concat(add));

  // 알림 — 내 글에 달린 댓글·하트, 새 팔로워(팔로우 표에서 나를 팔로우하는 사람들. 견본 표시 _demo로 다음에 지울 수 있게)
  const ns=S.notifs().filter(n=>!n._demo && !(n.fromId&&DEMO_PEOPLE[n.fromId]));
  add.filter(p=>p._meDemo).slice(0,5).forEach(p=>{
    (p.cmts||[]).forEach(c=>ns.push({id:'dn'+c.id, type:'cmt', pid:p.id, from:c.uname, fromId:c.uid, txt:c.txt, ts:c.ts, read:p.ts<now-24*H, _demo:1}));
    p.likedBy.slice(0,2).forEach((k,j)=>ns.push({id:'dl'+p.id+j, type:'like', pid:p.id, from:DEMO_PEOPLE[k].name, fromId:k, ts:p.ts+Math.round((now-p.ts)*(j+1)/4), read:p.ts<now-24*H, _demo:1}));
  });
  followersOf(ME.id).forEach((k,i)=>{ const hh=[3,30,80,200,320,500][i%6]; ns.push({id:'df'+k, type:'follow', from:DEMO_PEOPLE[k].name, fromId:k, ts:now-hh*H, read:hh>24, _demo:1}); });
  ns.sort((a,b)=>b.ts-a.ts); S.setNotifs(ns); try{ updateNtfBadge(); }catch(e){}

  // 내 저장 — 북마크 글 3개, 핀마크 장소 2곳(프로필 '저장' 칸이 비어 있지 않게)
  const sp=savedPosts().filter(s=>!s._demo);
  ['dpop_0','dc1_0','dn_1'].forEach((pid,i)=>sp.push({pid, ts:now-(i+1)*30*H, _demo:1}));
  S.s('savedPosts',sp);
  const spl=savedPlaces().filter(s=>!s._demo);
  spl.push({id:'spd1', name:pop.name, lat:pop.lat, lng:pop.lng, placeId:null, cat:'책방', ts:now-50*H, _demo:1});
  spl.push({id:'spd2', name:'을지로 평양냉면집', lat:37.5662, lng:126.9915, placeId:null, cat:'음식점', ts:now-120*H, _demo:1});
  S.s('savedPlaces',spl);

  S.s('demoSeedAt',now);
  _seedDemoCheckins(now, H, add);
  addFestivalStoryDemos();
  if(DEMO_REAL) _addTour100Demos();
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 300);
  _demoAddrFill();
  renderFeed(); renderProfile();
  if(mapReady) refreshMapPins();
  if(!silent) toast(`데모 글 ${add.length}개를 다시 만들었어요`);
}

// 체크인 — 체크인하고 쓴 글(here)마다 그 장소 체크인 하나(사람이 고른 장소 = pick, 이름 있음). 이름 없는 체크인은 만들지 않는다(12-25 규칙).
//  주소로 체크인한 글(_needAddr)은 주소를 받은 뒤 _demoAddrFill이 이름을 채운다.
function _seedDemoCheckins(now, H, add){
  const ck=S.g('checkins',[]).filter(c=>!c._demo), me=(ME&&ME.id)||null;
  (add||[]).filter(p=>p.here && _validLatLng(p.lat,p.lng)).forEach(p=>{
    ck.push({id:'cid_'+p.id, uid:p._meDemo?me:p.uid, lat:p.lat, lng:p.lng, place:p.place||null, placeId:null, pick:p.place?1:0, ts:p.ts-10*60000, _demo:true, ...(p._needAddr?{_needAddr:1}:{})}); });
  // 글 없이 체크인만 한 곳(내 것 하나, 남의 것 둘) — 지도에 체크인 핀으로만 보인다
  const lib=_demoPlace('lib'), bun=_demoPlace('bunsik'), cafe=_demoPlace('cafe2');
  ck.push({id:'cid_only_me', uid:me, lat:lib.lat, lng:lib.lng, place:lib.name, placeId:null, pick:1, ts:now-50*H, _demo:true});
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

// 축제 견본 — 축제마다 글 5개. 300m 안에 둬 그 축제 묶음에 들어간다.
//  하는 중: 체크인한 핀 2(축제 장소 이름) + 뒤에 올린 후기 핀 1(체크인 없음) + 모먼트 2(행사장에서 체크인) / 시작 전: 작년 후기·기대 핀 5(체크인 없음).
//  한 이름이 글 4개가 되면 같은 곳이 ⭐ 인기 명소 묶음으로도 한 번 더 나오므로 이름마다 2개까지만 붙인다.
//  실제 축제가 늦게 받아지면 그때 다시 불린다(같은 번호라 겹치지 않음).
function addFestivalStoryDemos(){
  if(!LOC) return;
  if(!DEMO_REAL && ((_evtSrc&&_evtSrc.length) || !(window.kakao&&kakao.__pv))){ const all=S.posts(), kp=all.filter(p=>!p._festDemo); if(kp.length!==all.length) S.setPosts(kp); return; }
  const src=(typeof _evtSrc!=='undefined'&&_evtSrc&&_evtSrc.length)?_evtSrc:(typeof _EVENTS_DEMO!=='undefined'?_EVENTS_DEMO:(typeof EVENTS!=='undefined'?EVENTS:[]));
  if(!src||!src.length) return;
  const keep=S.posts().filter(p=>!p._festDemo);
  const now=Date.now(), H=3600000, out=[];
  _demoSeed=20261224;
  const LIVE=[
    {k:'pin',   im:3,l:24,c:5,h:20, ck:1, nm:0, t:'작년보다 부스가 훨씬 많아졌어요 🎉 먹거리 줄은 저녁 6시 전에 서세요'},
    {k:'pin',   im:2,l:15,c:3,h:30, ck:1, nm:0, t:'주차장이 일찍 차요. 지하철 타고 오는 게 마음 편해요'},
    {k:'pin',   im:0,l:9, c:2,h:44, ck:0,       t:'아이랑 가기 좋았어요. 체험 부스는 현장 접수라 일찍 가야 해요'},
    {k:'moment',im:2,l:18,c:4,h:0.8,ck:1, nm:1, t:'지금 메인 무대 공연 시작했어요! 사람 점점 모이는 중'},
    {k:'moment',im:0,l:7, c:2,h:3,  ck:1, nm:1, t:'조명 켜졌어요. 지금이 제일 예뻐요'}];
  const SOON=[
    {k:'pin',im:3,l:21,c:4,h:24*300,nm:0,t:'작년에 다녀왔는데 진짜 좋았어요. 올해도 꼭 갈 거예요'},
    {k:'pin',im:2,l:12,c:3,h:24*320,nm:0,t:'작년 후기: 셔틀버스가 역에서 10분마다 다녀서 편했어요'},
    {k:'pin',im:1,l:8, c:2,h:24*330,     t:'먹거리 부스 가격은 만 원 안팎이었어요. 현금보다 카드가 편해요'},
    {k:'pin',im:0,l:5, c:2,h:30,         t:'곧 시작하네요. 같이 가실 분들 날짜 맞춰 봐요'},
    {k:'pin',im:2,l:11,c:3,h:24*340,     t:'저녁에 가면 불빛 때문에 사진이 훨씬 예쁘게 나와요'}];
  src.filter(ev=>_validLatLng(ev.lat,ev.lng)).slice(0,40).forEach((ev,ei)=>{
    const live=!!(ev.ongoing || (ev.dday!=null && ev.dday<=0)), T=live?LIVE:SOON;
    const names=[(ev.place&&!_isAddrName(ev.place))?ev.place:ev.title, ev.title+' 행사장'];   // 0 = 축제 장소 이름, 1 = 행사장(모먼트를 올린 자리)
    T.forEach((t,ti)=>{
      const a=_DKEYS[(ei*3+ti*5)%12], u=DEMO_PEOPLE[a], pos=_dJit(ev.lat,ev.lng,220);
      const imgs=[]; for(let i=0;i<t.im;i++) imgs.push(_DPIC('fe'+ei+'_'+ti+'_'+i));
      const p={id:'df_'+(ev.id||ei)+'_'+ti, uid:a, uname:u.name, col:u.col, txt:t.t, imgs, kind:t.k,
        lat:pos.lat, lng:pos.lng, place:t.nm!=null?names[t.nm]:null, ts:now-Math.round(t.h*H),
        likes:t.l, likedBy:[], cmts:[], here:(t.ck||t.k==='moment')?1:0, _festDemo:true, _festEvId:ev.id};
      if(p.here && !p.place) p.place=names[1];
      _demoReact(p,'fest',t.c);
      if(p.kind==='moment') _demoMarkCard(p, ti);
      out.push(p);
    });
  });
  // 축제 자료는 앱을 열 때마다 받아 와서 이 함수가 다시 불린다 — 내가 남긴 하트·댓글은 같은 번호 글로 옮겨 잃지 않게
  const prev={}; S.posts().forEach(p=>{ if(p._festDemo) prev[p.id]=p; });
  out.forEach(p=>{ const o=prev[p.id]; if(!o||!ME) return;
    if((o.likedBy||[]).includes(ME.id) && !p.likedBy.includes(ME.id)){ p.likedBy.push(ME.id); p.likes++; }
    (o.cmts||[]).filter(c=>c.uid===ME.id).forEach(c=>p.cmts.push(c));
    if(o.imgs && o.imgs[0] && String(o.imgs[0]).startsWith('idb:') && p._needCard){ p.imgs=o.imgs; delete p._needCard; } });   // 이미 그린 글 카드는 다시 그리지 않음
  S.setPosts(keep.concat(out));
  // 축제 견본 글은 체크인 기록을 따로 만들지 않는다(앱을 열 때마다 통째로 다시 만들어지고, 체크인 기록은 '요새 뜨는 곳' 셈에도 들어가서).
  //  그 사람 체크인 목록에는 글에서 찾아낸 체크인(_ckFromPost — 글의 장소 이름)으로 나온다.
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 300);
}

// 직접 고른 명소 견본 — 내 주변 가까운 4곳 + 전국 고른 6곳에 글 5개씩(그 명소 범위 안, 600m 안).
//  이름을 붙인 글은 3개(체크인한 핀 · 검색으로 고른 핀 · 모먼트)까지 — 4개가 되면 같은 곳이 ⭐ 묶음으로 한 번 더 나온다.
//  나머지 둘은 자리만 찍은 글(이름 없음): 명소 600m 안이라 그 명소 글로 들어간다(_t100PostOk).
//  가장 가까운 명소에는 '다른 장소 이름이 붙은 글'도 하나 둔다 — 반경 안이어도 그 명소 글에는 섞이지 않아야 한다.
function _addTour100Demos(){
  if(!LOC || typeof TOUR100==='undefined') return;
  const keep=S.posts().filter(p=>!p._t100Demo), now=Date.now(), H=3600000, out=[];
  _demoSeed=20261225;
  const near=TOUR100.slice().sort((a,b)=>dist(LOC.lat,LOC.lng,a.lat,a.lng)-dist(LOC.lat,LOC.lng,b.lat,b.lng)).slice(0,4);
  const far=[128611,126186,126175,126472,1818945,127586].map(id=>TOUR100.find(e=>e.id===id)).filter(e=>e && !near.includes(e));
  const T=[
    {k:'pin',im:3,l:34,c:5,h:40, nm:1, ck:1, t:'생각보다 훨씬 넓어요. 편한 신발 신고 가세요'},
    {k:'pin',im:2,l:22,c:3,h:120,nm:1, ck:0, t:'아침 일찍 가니까 사람 없이 사진 찍을 수 있었어요'},
    {k:'pin',im:1,l:15,c:2,h:260,nm:0, ck:0, t:'근처 주차장은 주말 10시면 꽉 차요. 대중교통 추천'},
    {k:'moment',im:2,l:11,c:2,h:2,nm:1, ck:1, t:'지금 날씨 최고예요. 하늘 좀 보세요'},
    {k:'pin',im:0,l:8,c:3,h:400,nm:0, ck:0, t:'두 번째 왔는데 계절이 바뀌니 또 다른 곳 같아요'}];
  near.concat(far).forEach((e,ei)=>{
    T.forEach((t,ti)=>{
      const a=_DKEYS[(ei*5+ti*7+3)%12], u=DEMO_PEOPLE[a], pos=_dJit(e.lat,e.lng,Math.min(e.r*0.4,520));
      const imgs=[]; for(let i=0;i<t.im;i++) imgs.push(_DPIC('t1'+e.id+'_'+ti+'_'+i));
      const p={id:'dt_'+e.id+'_'+ti, uid:a, uname:u.name, col:u.col, txt:e.n.split('·')[0]+' '+t.t, imgs, kind:t.k,
        lat:pos.lat, lng:pos.lng, place:t.nm?e.q:null, ts:now-Math.round(t.h*H),
        likes:t.l, likedBy:[], cmts:[], here:(t.ck||t.k==='moment')?1:0, _t100Demo:true};
      _demoReact(p,'tour',t.c);
      if(p.kind==='moment') _demoMarkCard(p, ti);
      out.push(p);
    });
  });
  if(near[0]){ const e=near[0], u=DEMO_PEOPLE.d8, pos=_dAt(e.lat,e.lng,140,Math.min(e.r*0.5,300));
    const p={id:'dt_'+e.id+'_x', uid:'d8', uname:u.name, col:u.col, txt:'입구 매점 어묵 국물이 따뜻해요. 내려와서 한 컵 하기 좋아요', imgs:[_DPIC('t1'+e.id+'_x')], kind:'pin',
      lat:pos.lat, lng:pos.lng, place:'공원 입구 매점', ts:now-70*H, likes:6, likedBy:[], cmts:[], here:1, _t100Demo:true};
    _demoReact(p,'food',1); out.push(p); }
  S.setPosts(keep.concat(out));
  // 체크인하고 쓴 명소 글의 체크인(고른 장소)
  const ck=S.g('checkins',[]).filter(c=>!c._t100);
  out.filter(p=>p.here).forEach(p=>ck.push({id:'cid_'+p.id, uid:p.uid, lat:p.lat, lng:p.lng, place:p.place, placeId:null, pick:1, ts:p.ts-10*60000, _demo:true, _t100:1}));
  S.s('checkins',ck);
}

// 진짜 축제·직접 고른 명소에 붙는 지어낸 후기 스위치(12-28 사용자: 만드는 동안엔 켜 두고, 지인에게 보여 주기 전·출시 전에 끈다).
//  false로 바꾸고 올리기만 하면 된다 — 이미 만들어 둔 후기도 휴대폰마다 저절로 지워진다(DEMO_VER가 같이 바뀜). 내가 쓴 글은 남는다.
const DEMO_REAL=true;
const DEMO_VER=DEMO_REAL?'v27':'v27-off';  // 견본 데이터 버전 — 바뀌면 예전 견본을 모두 지우고 새로 만든다(v27: 12-28 — 축제·명소 후기를 스위치로. v25: 12-27 — 인기 명소 데모에서 '○○ 골목' 이름 뺌. v24: 12-27 밤 — 체크인은 고른 장소(이름)·주소로, 체크인한 글엔 장소 이름, 팔로우 표, 규칙을 하나씩 보여 주는 글들)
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
  localStorage.clear(); _rcpWipe();   // localStorage 전체 리셋
  toast('모두 지웠어요. 앱을 다시 시작해요');
  setTimeout(()=>location.reload(),500);
}
