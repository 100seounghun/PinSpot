// ═══════════════════════════════════════════════
// DEMO DATA — 견본 글(12-23 밤 새로 만듦)
//  "진짜 사람들이 쓰는 것처럼": 견본 사람 12명이 내 주변·여러 동네·축제·한국관광 100선에 핀·모먼트를 올리고,
//  서로 댓글·하트·저장·체크인·팔로우를 한다. 지금 규칙(글 카드·사진 여러 장·긴 글·묶음 글 5개 이상)을 모두 볼 수 있게.
//  견본 글은 모두 _demo 표시가 있어 DEMO_VER가 바뀌면 통째로 지우고 다시 만든다(내가 쓴 글은 그대로).
//  정식으로 내놓기 전엔 견본 글 전부를 끈다(진짜 사람이 쓴 것처럼 보이면 안 된다).
// ═══════════════════════════════════════════════
let _demoSeed=20261223;
function _demoRnd(){ _demoSeed=(_demoSeed*1664525+1013904223)>>>0; return _demoSeed/4294967296; }
const _dPick=a=>a[Math.floor(_demoRnd()*a.length)];
const _DPIC=s=>`https://picsum.photos/seed/${s}/600/400`;
const DEMO_PEOPLE={
  d1:{name:'김민준',col:'c0'}, d2:{name:'이서연',col:'c4'}, d3:{name:'박지호',col:'c2'}, d4:{name:'최수아',col:'c1'},
  d5:{name:'정태양',col:'c3'}, d6:{name:'한가영',col:'c6'}, d7:{name:'오세훈',col:'c5'}, d8:{name:'유나',col:'c4'},
  d9:{name:'도윤',col:'c0'}, d10:{name:'서아',col:'c6'}, d11:{name:'민재',col:'c3'}, d12:{name:'지아',col:'c5'}
};
const _DKEYS=Object.keys(DEMO_PEOPLE);
const _isDemoPost=p=>!!(p&&(p._demo||p._meDemo||p._festDemo||p._t100Demo||(p.uid&&(DEMO_PEOPLE[p.uid]||/^fd\d/.test(p.uid)))));

// 댓글 문구 — 글 종류에 맞게 골라 쓴다(같은 말이 줄줄이 반복되지 않게 섞음)
const _DCMT={
  food:['헐 여기 저도 가 봤는데 진짜 맛있어요','웨이팅 몇 분 정도 했어요?','주말에도 하나요?','사진만 봐도 배고프네요','혹시 주차 되나요?','여기 2층 자리가 더 좋아요','메뉴 뭐가 제일 맛있었어요?','가격은 어느 정도예요?'],
  cafe:['분위기 너무 좋아 보여요','콘센트 있나요? 작업하러 가 보고 싶어요','디저트도 맛있어요?','창가 자리 명당이네요','여기 원두 사서 왔는데 좋더라고요','몇 시까지 해요?'],
  view:['와 하늘 색 미쳤다','저도 지금 근처인데 가 볼게요','여기 사진 명소였구나','실물이 더 예뻐요 진짜','다음 주에 가려고 저장해요','몇 시쯤 가야 이렇게 보여요?'],
  live:['지금 가면 아직 있을까요?','헉 바로 앞인데 가 봐야겠다','사람 많아요?','실시간 정보 감사해요','저도 방금 지나왔어요 ㅋㅋ','몇 시까지 한대요?'],
  fest:['작년에 가 봤는데 진짜 좋았어요','주차 어디에 하셨어요?','아이랑 가기 괜찮나요?','먹거리 부스 많아요?','저녁에 조명 켜지면 더 예뻐요','입장료 있어요?','셔틀버스 다니나요?'],
  tour:['여기 꼭 가 보고 싶었는데','몇 시간 코스예요?','근처 맛집도 알려 주세요','사진 구도 너무 좋다','평일에 가면 한적해요','여기 계절마다 느낌이 달라요']
};
const _DREPLY=['네 맞아요!','저는 20분 정도 기다렸어요','주말엔 사람 좀 많아요','꼭 가 보세요 후회 안 해요','감사해요 😊','2층 강추예요','현금만 받아요','저녁 7시쯤이 제일 예뻐요'];

// 한 글에 반응(하트·댓글·저장) 붙이기
function _demoReact(p, kind, nCmt){
  const others=_DKEYS.filter(k=>k!==p.uid);
  const nLike=p.likes||0, liked=[];
  for(let i=0;i<Math.min(nLike,6);i++){ const k=others[(Math.floor(_demoRnd()*others.length))]; if(!liked.includes(k)) liked.push(k); }
  p.likedBy=liked;
  if(p.kind!=='moment') p.saves=Math.round(nLike*(0.15+_demoRnd()*0.35));
  const pool=(_DCMT[kind]||_DCMT.view).slice().sort(()=>_demoRnd()-0.5), cm=[]; let t=p.ts+5*60000;   // 섞어서 차례로 — 한 글에 같은 댓글이 두 번 나오지 않게
  const gen=_DCMT.view.concat(_DCMT.live).filter(x=>!pool.includes(x)).sort(()=>_demoRnd()-0.5);
  for(let i=0;i<nCmt;i++){
    const k=others[(i*5+Math.floor(_demoRnd()*others.length))%others.length], u=DEMO_PEOPLE[k];
    const span=Math.max(2*60000, Math.min(Date.now()-60000, p.ts+3*86400000)-p.ts);   // 글 올린 뒤 지금까지(길면 3일) 사이에 고르게
    t=p.ts+Math.round(span*(i+0.4+_demoRnd()*0.5)/(nCmt+0.5));
    cm.push({id:'dc_'+p.id+'_'+i, uid:k, uname:u.name, col:u.col, txt:(i<pool.length?pool[i]:gen[(i-pool.length)%gen.length]), ts:Math.min(t,Date.now()-60000), likes:Math.floor(_demoRnd()*6)});
    if(_demoRnd()<0.3 && DEMO_PEOPLE[p.uid]){   // 글쓴이가 가끔 답한다
      t+=Math.round(span*0.1*_demoRnd()); const a=DEMO_PEOPLE[p.uid];
      cm.push({id:'dc_'+p.id+'_r'+i, uid:p.uid, uname:a.name, col:a.col, txt:'@'+u.name+' '+_dPick(_DREPLY), ts:Math.min(t,Date.now()-30000), likes:Math.floor(_demoRnd()*3)});
    }
  }
  p.cmts=cm;
  p.views=_seedViews(nLike, (p.id||'').length*7+nCmt);
  return p;
}
// 좌표 흩뿌리기(m 단위)
function _dJit(lat,lng,m){ const a=_demoRnd()*Math.PI*2, r=m*Math.sqrt(_demoRnd()); return {lat:lat+Math.sin(a)*r/111000, lng:lng+Math.cos(a)*r/(111000*Math.cos(lat*Math.PI/180))}; }

function addDemo(silent){
  if(!LOC){ if(!silent) toast('위치 정보가 없어요. 위치를 설정한 후 다시 시도해주세요.'); return; }
  _demoSeed=20261223;
  const now=Date.now(), H=3600000;
  // 예전 견본은 모두 지운다(내가 쓴 글은 그대로. 내가 견본 글에 단 댓글·하트는 같은 번호의 새 견본으로 옮긴다)
  const old={}; S.posts().forEach(p=>{ if(_isDemoPost(p)) old[p.id]=p; });
  const posts=S.posts().filter(p=>!_isDemoPost(p));
  const add=[];
  const mk=(o)=>{   // o: {id,a,k,h,lat,lng,t,im,l,c,ck,place,kind}
    const u=o.a==='me'?ME:Object.assign({id:o.a},DEMO_PEOPLE[o.a]);
    const imgs=[]; for(let i=0;i<(o.im||0);i++) imgs.push(_DPIC(o.id+'_'+i));
    const p={id:o.id, uid:u.id, uname:u.name, col:u.col, txt:o.t, imgs, kind:o.k||'pin', lat:o.lat, lng:o.lng,
      ts:now-Math.round(o.h*H), likes:o.l||0, likedBy:[], cmts:[], place:o.place||null};
    if(o.a==='me') p._meDemo=true; else p._demo=true;
    if(o.ck) p.here=1;
    if(o.flag) p[o.flag]=true;
    if(o.ev) p._festEvId=o.ev;
    _demoReact(p, o.ck2||o.cat||'view', o.c||0);
    if(p.kind==='moment'){ p.here=1; _demoMarkCard(p, add.length); }
    add.push(p); return p;
  };

  // ① 내 주변(1.5km 안) — 최근 7일에 몰려 있어 🔥 '요새 뜨는 곳'이 된다. 동네 이름을 쓰지 않는 말로(어디에 살든 어색하지 않게)
  const NEAR=[
    {place:'역 앞 광장', a:'d8', k:'moment',h:0.2, im:2,l:31,c:4,cat:'live', t:'역 앞 광장에 푸드트럭 다섯 대 왔어요 🌮 타코랑 크레페 있고 줄은 아직 짧아요'},
    {a:'d3', k:'pin',   h:20,  im:3,l:27,c:6,cat:'food', t:'시장 안쪽 칼국숫집 드디어 가 봤어요. 바지락이 한가득이고 김치가 진짜 맛있어요. 점심엔 11시 반 전에 가야 안 기다려요'},
    {a:'d5', k:'moment',h:2.5, im:0,l:12,c:2,cat:'live', t:'지금 공원 분수 틀었어요! 아이들 엄청 신나 함'},
    {a:'d1', k:'pin',   h:46,  im:2,l:23,c:3,cat:'cafe', t:'골목 2층 카페, 창가 자리에서 보는 노을이 예술이에요 ☕ 콘센트 많고 조용해서 작업하기 좋아요'},
    {a:'d10',k:'moment',h:0.6, im:1,l:9, c:1,cat:'live', t:'산책로 벚나무에 조명 달았네요. 밤에 오니까 분위기가 완전 달라요'},
    {a:'d2', k:'pin',   h:30,  im:1,l:17,c:2,cat:'food', t:'새로 생긴 베이글집 소금버터 베이글 강추. 오후 2시면 다 팔려요'},
    {a:'d4', k:'pin',   h:70,  im:0,l:6, c:1,cat:'food', t:'회식 장소 찾는 분들, 사거리 갈빗집 룸이 넓고 고기 질도 좋아요. 12명까지 한 방에 들어가요'},
    {place:'역 앞 광장', a:'d9', k:'moment',h:4,   im:0,l:14,c:3,cat:'live', t:'붕어빵 아저씨 오늘 정류장 앞으로 자리 옮기셨어요 🐟'},
    {a:'d7', k:'pin',   h:96,  im:2,l:11,c:2,cat:'view', t:'천변 산책로 새로 정비했어요. 자전거 길이랑 걷는 길이 나뉘어서 훨씬 편해요'},
    {place:'역 앞 광장', a:'d12',k:'moment',h:1.2, im:3,l:21,c:5,cat:'live', t:'주말 플리마켓 열렸어요! 손뜨개 소품이랑 빈티지 옷 구경 중이에요'},
    {a:'d11',k:'pin',   h:120, im:1,l:8, c:1,cat:'cafe', t:'도서관 1층 카페 라떼 2,500원… 가성비 최고예요'},
    {a:'d6', k:'pin',   h:150, im:2,l:15,c:2,cat:'food', t:'동네 분식집 떡볶이 국물이 달지 않고 칼칼해요. 순대는 꼭 간이랑 같이 달라고 하세요'},
  ];
  NEAR.forEach((d,i)=>mk(Object.assign({id:'dn_'+i, ck:i%2===0}, d, _dJit(LOC.lat,LOC.lng,700))));
  // 내 주변 인기 명소(같은 장소에 글이 쌓인 곳) — ⭐ 묶음. 한 달에 걸쳐 6개
  const pop={name:'골목책방 다락', ...(_dJit(LOC.lat,LOC.lng,400))};
  ['책 읽다 보니 해가 졌어요. 2층 다락방 자리 너무 아늑해요 📚','주인분이 골라 주신 책 너무 좋았어요. 다음엔 독서모임도 가 보려고요','음료 시키면 책 한 권 무료로 빌려 읽을 수 있어요',
   '비 오는 날 오면 더 좋아요. 빗소리 들으면서 책 읽기','평일 낮엔 거의 전세 내고 있었어요 ㅋㅋ','작은 전시도 하고 있었어요. 동네 작가님 그림이래요']
    .forEach((t,i)=>mk({id:'dpop_'+i, a:_DKEYS[(i*5+2)%12], k:'pin', h:30+i*110, im:i%3===2?0:(i%2?1:2), l:14+i*3, c:2+i%3, cat:'cafe', t, place:pop.name, ck:1, ..._dJit(pop.lat,pop.lng,8)}));

  // ② 다른 동네 — 홍대는 최근 3일에 몰려 🔥, 을지로·성수·해운대·전주는 같은 장소에 쌓여 ⭐
  const CITY=[
    {c:[37.5563,126.9236], place:null, recent:true, cat:'live', list:[
      {a:'d10',k:'moment',im:2,l:33,c:4,t:'걷고싶은거리 버스킹 세 팀이 동시에 해요 🎸 완전 축제 분위기'},
      {a:'d1', k:'pin',   im:1,l:18,c:2,t:'연남동 LP바 발견. 신청곡 받아 주셔서 시간 가는 줄 몰랐어요',cat:'cafe'},
      {a:'d4', k:'moment',im:0,l:11,c:2,t:'지금 놀이터 앞 캐리커처 10분 대기예요'},
      {a:'d8', k:'pin',   im:2,l:24,c:3,t:'소금빵 맛집 오전 11시 오픈런 성공 🥐 오후엔 거의 없어요',cat:'food'},
      {a:'d6', k:'pin',   im:3,l:29,c:5,t:'경의선숲길 피크닉 최고. 돗자리는 입구 편의점에서 팔아요',cat:'view'},
      {a:'d11',k:'moment',im:1,l:7, c:1,t:'플리마켓 오늘 6시까지래요'}]},
    {c:[37.5662,126.9915], place:'을지로 평양냉면 골목', cat:'food', list:[
      {a:'d3',k:'pin',im:2,l:41,c:6,t:'슴슴한데 자꾸 생각나는 맛. 편육도 꼭 시키세요'},
      {a:'d5',k:'pin',im:1,l:22,c:3,t:'11시 오픈 전에 줄이 20명… 그래도 회전이 빨라요'},
      {a:'d2',k:'pin',im:0,l:13,c:2,t:'처음엔 밍밍했는데 세 번째 가니까 이 맛을 알겠어요'},
      {a:'d9',k:'pin',im:2,l:19,c:2,t:'만두 반 접시도 돼요. 혼밥하기 좋아요'},
      {a:'d12',k:'pin',im:1,l:16,c:3,t:'겨울에 먹는 냉면이 진짜래요. 국물까지 다 마셨어요'}]},
    {c:[37.5446,127.0560], place:'성수 대림창고', cat:'cafe', list:[
      {a:'d6',k:'pin',im:3,l:35,c:4,t:'공간이 워낙 넓어서 사진 찍기 좋아요. 전시도 바뀌었어요'},
      {a:'d1',k:'pin',im:1,l:20,c:2,t:'평일 오후엔 한적해요. 커피는 무난'},
      {a:'d10',k:'moment',im:2,l:12,c:2,t:'오늘 팝업 굿즈 아직 남았어요!',cat:'live'},
      {a:'d7',k:'pin',im:2,l:17,c:1,t:'천장 높은 창고 카페 감성 그대로예요'}]},
    {c:[35.1590,129.1600], place:'해운대 블루라인파크', cat:'view', list:[
      {a:'d2',k:'pin',im:3,l:52,c:7,t:'스카이캡슐 해 질 녘에 타세요. 예약은 2주 전에 꽉 차요'},
      {a:'d11',k:'pin',im:2,l:28,c:3,t:'해변열차 창가 오른쪽 자리가 바다 쪽이에요'},
      {a:'d4',k:'pin',im:1,l:19,c:2,t:'청사포 다릿돌전망대까지 걸어가도 좋아요'},
      {a:'d8',k:'moment',im:2,l:14,c:2,t:'지금 바다 색 미쳤어요 🌊',cat:'live'}]},
    {c:[35.8150,127.1530], place:null, cat:'food', list:[
      {a:'d9',k:'pin',im:2,l:21,c:3,t:'전주 한옥마을 골목 안쪽 비빔밥집, 놋그릇에 나와요'},
      {a:'d12',k:'pin',im:1,l:15,c:2,t:'경기전 앞 한복 대여 2시간 만 원대예요'}]},
  ];
  CITY.forEach((g,gi)=>g.list.forEach((d,i)=>{
    const h=g.recent ? (i%2? 6+i*9 : 0.3+i*0.8) : 30+((gi*7+i)*53)%600;
    const k=(d.k==='moment' && h>20) ? 'pin' : d.k;
    mk(Object.assign({id:'dc'+gi+'_'+i, h, cat:d.cat||g.cat, place:g.place, ck:i%2===0}, d, {k}, _dJit(g.c[0],g.c[1], g.place?8:700)));
  }));
  // 홍대는 '평소보다 늘어난 곳'이 되도록 2주 전 글 하나
  mk({id:'dc0_old', a:'d7', k:'pin', h:24*11, im:1, l:5, c:1, cat:'view', t:'홍대 벽화골목 산책', ..._dJit(37.5563,126.9236,500)});

  // ③ 글 펼치기 견본(_demoTextPins)은 아래에서 따로 넣는다

  // ④ 내 글 — 여러 동네·시간. 모먼트 2개(살아 있음), 핀 6개. 남들이 하트·댓글을 단다
  const MINE=[
    {lat:LOC.lat,lng:LOC.lng, k:'moment',h:0.5, im:2,l:12,c:3,cat:'live',t:'퇴근길 동네 하늘 색 너무 예뻐서 찍었어요'},
    {lat:LOC.lat,lng:LOC.lng, k:'moment',h:5,   im:0,l:6, c:1,cat:'live',t:'오늘 동네 빵집 신메뉴 나왔대요'},
    {lat:37.4979,lng:127.0276,k:'pin',h:26,  im:2,l:15,c:2,cat:'food',t:'강남역 뒷골목 삼겹살집, 고기 두께가 남달라요'},
    {lat:37.5446,lng:127.0560,k:'pin',h:60,  im:1,l:9, c:1,cat:'cafe',t:'성수 카페 투어 세 번째 집. 여기 라떼가 제일'},
    {lat:37.5133,lng:127.1001,k:'pin',h:100, im:3,l:18,c:4,cat:'view',t:'석촌호수 한 바퀴 🌿 오리 가족 줄지어 가는 거 한참 봤어요'},
    {lat:37.5340,lng:126.9947,k:'pin',h:150, im:0,l:4, c:1,cat:'view',t:'이태원 경리단길 낯선 골목. 처음인데 정겨웠어요'},
    {lat:37.5283,lng:126.9340,k:'pin',h:220, im:2,l:11,c:2,cat:'view',t:'여의도 한강공원 자전거 한 바퀴 🚴'},
    {lat:37.5623,lng:126.9263,k:'pin',h:300, im:1,l:7, c:0,cat:'cafe',t:'연남동 조용한 카페에서 책 읽은 오후'},
  ];
  MINE.forEach((d,i)=>mk(Object.assign({id:'dm_'+i, a:'me', ck:1}, d, _dJit(d.lat,d.lng,150))));

  // 내가 견본 글에 남긴 하트·댓글은 같은 번호의 새 글로 옮긴다
  add.forEach(p=>{ const o=old[p.id]; if(!o||!ME) return;
    if((o.likedBy||[]).includes(ME.id) && !p.likedBy.includes(ME.id)){ p.likedBy.push(ME.id); p.likes++; }
    (o.cmts||[]).filter(c=>c.uid===ME.id).forEach(c=>p.cmts.push(c)); });
  S.setPosts(posts.concat(add));

  // 알림 — 내 글에 달린 댓글·하트, 새 팔로워(견본 표시 _demo로 다음에 지울 수 있게)
  const ns=S.notifs().filter(n=>!n._demo && !(n.fromId&&DEMO_PEOPLE[n.fromId]));
  add.filter(p=>p._meDemo).slice(0,5).forEach(p=>{
    (p.cmts||[]).forEach(c=>ns.push({id:'dn'+c.id, type:'cmt', pid:p.id, from:c.uname, fromId:c.uid, txt:c.txt, ts:c.ts, read:p.ts<now-24*H, _demo:1}));
    p.likedBy.slice(0,2).forEach((k,j)=>ns.push({id:'dl'+p.id+j, type:'like', pid:p.id, from:DEMO_PEOPLE[k].name, fromId:k, ts:p.ts+Math.round((now-p.ts)*(j+1)/4), read:p.ts<now-24*H, _demo:1}));
  });
  [['d6',3],['d9',30],['d12',80]].forEach(([k,hh])=>ns.push({id:'df'+k, type:'follow', from:DEMO_PEOPLE[k].name, fromId:k, ts:now-hh*H, read:hh>24, _demo:1}));
  ns.sort((a,b)=>b.ts-a.ts); S.setNotifs(ns); try{ updateNtfBadge(); }catch(e){}

  // 내 저장 — 북마크 글 3개, 핀마크 장소 2곳(프로필 '저장' 칸이 비어 있지 않게)
  const sp=savedPosts().filter(s=>!s._demo);
  ['dpop_0','dc1_0','dn_1'].forEach((pid,i)=>sp.push({pid, ts:now-(i+1)*30*H, _demo:1}));
  S.s('savedPosts',sp);
  const spl=savedPlaces().filter(s=>!s._demo);
  spl.push({id:'spd1', name:pop.name, lat:pop.lat, lng:pop.lng, placeId:null, cat:'책방', ts:now-50*H, _demo:1});
  spl.push({id:'spd2', name:'을지로 평양냉면 골목', lat:37.5662, lng:126.9915, placeId:null, cat:'음식점', ts:now-120*H, _demo:1});
  S.s('savedPlaces',spl);

  S.s('demoSeedAt',now);
  _seedDemoCheckins(now, H, add);
  addFestivalStoryDemos();
  _addTour100Demos();
  try{ _demoTextPins(true); }catch(e){}
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 300);
  renderFeed(); renderProfile();
  if(mapReady) refreshMapPins();
  if(!silent) toast(`견본 글 ${add.length}개를 새로 만들었어요`);
}

// 체크인 — 내 것(동네·여러 곳)과 견본 사람들 것(체크인 표시가 붙은 글 자리 + 따로 몇 곳)
function _seedDemoCheckins(now, H, add){
  let ck=S.g('checkins',[]).filter(c=>!c._demo);
  const mine=[{...LOC, place:null, h:0.6},{lat:37.4979,lng:127.0276,place:'강남역',h:26},{lat:37.5446,lng:127.0560,place:'성수동 카페거리',h:60},
    {lat:37.5133,lng:127.1001,place:'석촌호수',h:100},{lat:37.5563,lng:126.9236,place:'홍대입구역',h:180},{lat:37.5283,lng:126.9340,place:'여의도 한강공원',h:220}];
  mine.forEach((c,i)=>ck.push({id:'cim_'+i, uid:(ME&&ME.id)||null, lat:c.lat, lng:c.lng, place:null, ts:now-Math.round(c.h*H), _demo:true}));   // 체크인은 장소 이름 없이(12-24)
  (add||[]).filter(p=>p._demo && p.here).forEach((p,i)=>{ if(i%2) return;
    ck.push({id:'cio_'+i, uid:p.uid, lat:p.lat, lng:p.lng, place:null, ts:p.ts-10*60000, _demo:true}); });
  S.s('checkins',ck);
}

// 축제 견본 — 축제마다 글 5개(진행 중: 핀 3 + 모먼트 2, 시작 전: 작년 후기·기대 핀 5). 300m 안에 둬 그 축제 묶음에 들어간다.
//  장소 이름은 일부 글에만 붙인다(5개 모두 붙이면 같은 곳이 ⭐ 인기 명소 묶음으로도 한 번 더 나온다).
//  실제 축제가 늦게 받아지면 그때 다시 불린다(같은 번호라 겹치지 않음).
function addFestivalStoryDemos(){
  if(!LOC) return;
  const src=(typeof _evtSrc!=='undefined'&&_evtSrc&&_evtSrc.length)?_evtSrc:(typeof EVENTS!=='undefined'?EVENTS:[]);
  if(!src||!src.length) return;
  const keep=S.posts().filter(p=>!p._festDemo);
  const now=Date.now(), H=3600000, out=[];
  _demoSeed=20261224;
  const LIVE=[
    {k:'pin',   im:3,l:24,c:5,h:20, t:'작년보다 부스가 훨씬 많아졌어요 🎉 먹거리 줄은 저녁 6시 전에 서세요'},
    {k:'pin',   im:2,l:15,c:3,h:30, t:'주차장이 일찍 차요. 지하철 타고 오는 게 마음 편해요'},
    {k:'pin',   im:0,l:9, c:2,h:44, t:'아이랑 가기 좋았어요. 체험 부스는 현장 접수라 일찍 가야 해요'},
    {k:'moment',im:2,l:18,c:4,h:0.8,t:'지금 메인 무대 공연 시작했어요! 사람 점점 모이는 중'},
    {k:'moment',im:0,l:7, c:2,h:3,  t:'조명 켜졌어요. 지금이 제일 예뻐요'}];
  const SOON=[
    {k:'pin',im:3,l:21,c:4,h:24*300,t:'작년에 다녀왔는데 진짜 좋았어요. 올해도 꼭 갈 거예요'},
    {k:'pin',im:2,l:12,c:3,h:24*320,t:'작년 후기: 셔틀버스가 역에서 10분마다 다녀서 편했어요'},
    {k:'pin',im:1,l:8, c:2,h:24*330,t:'먹거리 부스 가격은 만 원 안팎이었어요. 현금보다 카드가 편해요'},
    {k:'pin',im:0,l:5, c:2,h:30,    t:'곧 시작하네요. 같이 가실 분들 날짜 맞춰 봐요'},
    {k:'pin',im:2,l:11,c:3,h:24*340,t:'저녁에 가면 불빛 때문에 사진이 훨씬 예쁘게 나와요'}];
  src.filter(ev=>_validLatLng(ev.lat,ev.lng)).slice(0,40).forEach((ev,ei)=>{
    const live=!!ev.ongoing, T=live?LIVE:SOON;
    T.forEach((t,ti)=>{
      const a=_DKEYS[(ei*3+ti*5)%12], u=DEMO_PEOPLE[a], pos=_dJit(ev.lat,ev.lng,220);
      const imgs=[]; for(let i=0;i<t.im;i++) imgs.push(_DPIC('fe'+ei+'_'+ti+'_'+i));
      const p={id:'df_'+(ev.id||ei)+'_'+ti, uid:a, uname:u.name, col:u.col, txt:t.t, imgs, kind:t.k,
        lat:pos.lat, lng:pos.lng, place:ti<2?(ev.place||ev.title):null, ts:now-Math.round(t.h*H),
        likes:t.l, likedBy:[], cmts:[], here:live?1:0, _festDemo:true, _festEvId:ev.id};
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
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 300);
}

// 한국관광 100선 견본 — 내 주변 가까운 4곳 + 전국 고른 6곳에 글 5개씩(그 명소 범위 안). 장소 이름은 앞의 3개 글에만.
function _addTour100Demos(){
  if(!LOC || typeof TOUR100==='undefined') return;
  const keep=S.posts().filter(p=>!p._t100Demo), now=Date.now(), H=3600000, out=[];
  _demoSeed=20261225;
  const near=TOUR100.slice().sort((a,b)=>dist(LOC.lat,LOC.lng,a.lat,a.lng)-dist(LOC.lat,LOC.lng,b.lat,b.lng)).slice(0,4);
  const far=[128611,126186,126175,126472,1818945,127586].map(id=>TOUR100.find(e=>e.id===id)).filter(e=>e && !near.includes(e));
  const T=[
    {k:'pin',im:3,l:34,c:5,h:40, t:'생각보다 훨씬 넓어요. 편한 신발 신고 가세요'},
    {k:'pin',im:2,l:22,c:3,h:120,t:'아침 일찍 가니까 사람 없이 사진 찍을 수 있었어요'},
    {k:'pin',im:1,l:15,c:2,h:260,t:'근처 주차장은 주말 10시면 꽉 차요. 대중교통 추천'},
    {k:'moment',im:2,l:11,c:2,h:2,t:'지금 날씨 최고예요. 하늘 좀 보세요'},
    {k:'pin',im:0,l:8,c:3,h:400,t:'두 번째 왔는데 계절이 바뀌니 또 다른 곳 같아요'}];
  near.concat(far).forEach((e,ei)=>{
    T.forEach((t,ti)=>{
      const a=_DKEYS[(ei*5+ti*7+3)%12], u=DEMO_PEOPLE[a], pos=_dJit(e.lat,e.lng,Math.min(e.r*0.4,600));
      const imgs=[]; for(let i=0;i<t.im;i++) imgs.push(_DPIC('t1'+e.id+'_'+ti+'_'+i));
      const p={id:'dt_'+e.id+'_'+ti, uid:a, uname:u.name, col:u.col, txt:e.n.split('·')[0]+' '+t.t, imgs, kind:t.k,
        lat:pos.lat, lng:pos.lng, place:ti<3?e.q:null, ts:now-Math.round(t.h*H),
        likes:t.l, likedBy:[], cmts:[], here:ti%2?0:1, _t100Demo:true};
      _demoReact(p,'tour',t.c);
      if(p.kind==='moment') _demoMarkCard(p, ti);
      out.push(p);
    });
  });
  S.setPosts(keep.concat(out));
}

const DEMO_VER='v23';  // 견본 데이터 버전 — 바뀌면 예전 견본을 모두 지우고 새로 만든다(v21: 12-24 명소 645곳으로 바뀜, v22: 같은 장소 견본 글은 8m 안에 모음 — 지도 말풍선 +N이 10m 기준이라, v23: 견본 모먼트 글은 모두 글 카드 안에만)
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
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 400);
  setTimeout(()=>{ try{ _demoTextPins(); }catch(e){} }, 500);
  const posts=S.posts();
  const hasAnyDemo=posts.some(_isDemoPost);
  // 데모가 없거나, 예전 버전 데모면 최신 데이터로 재시드(사용자 게시물/상호작용은 addDemo가 보존)
  if(hasAnyDemo && S.g('demoVer','')===DEMO_VER){ _demoKeepFresh(); return; }
  addDemo(true);  // silent seed (LOC 없으면 내부에서 그냥 반환)
  if(LOC){ S.s('demoVer',DEMO_VER); S.s('demoSeedAt',Date.now()); }  // 실제 시드된 경우에만 기록
}
// 글 펼치기 견본(12-22 사용자): 사진 없는 핀의 '사진 한 장 높이까지 보이기'와 '더보기 → 글 전체 + 댓글'을 볼 수 있는 글 4개.
//  ① 짧아서 다 보이는 글(댓글 1개) ② 조금 길지만 다 보이는 글(댓글 3개) ③ 넘쳐서 더보기가 생기는 글(댓글 7개 → '모두 보기')
//  ④ 사진 있는 핀인데 글이 긴 것(첫 줄 + 더보기, 댓글 2개). 내 위치 근처에 한 번만 넣는다(id 고정).
function _demoTextPins(){
  if(!LOC) return;
  const posts=S.posts(); if(posts.some(p=>p.id==='dtx1')) return;   // 견본을 새로 만들 땐 addDemo가 먼저 지운다
  const U=_DEMO_USERS, now=Date.now(), H=3600*1000;
  const at=(i)=>({lat:LOC.lat+[0.0021,-0.0016,0.0009,-0.0027][i], lng:LOC.lng+[0.0012,0.0024,-0.0021,-0.0008][i]});
  const C=(u,txt,m)=>({id:'dtc'+Math.random().toString(36).slice(2,8), uid:u.id, uname:u.name, col:u.col, txt, ts:now-m*60000, likes:0});
  const mk=(i,u,txt,cm,o)=>({id:'dtx'+(i+1), uid:u.id, uname:u.name, col:u.col, kind:'pin', imgs:[], txt, ...at(i), place:null, area:false,
    ts:now-(i+1)*H*1.3, likes:[4,11,27,9][i], likedBy:[], cmts:cm, here:i%2===0?1:0, _demo:1, ...(o||{})});
  const long=['여기 골목 끝 작은 국숫집, 간판도 없는데 점심마다 줄이 서요.',
    '','멸치 육수가 진하고 면은 손으로 뽑아서 쫄깃해요. 양념장은 테이블마다 있는데 한 숟가락만 넣어도 맛이 확 살아나요.',
    '','사장님이 혼자 하셔서 회전이 느린 편이에요. 11시 50분쯤 가면 바로 앉을 수 있고, 12시 넘으면 15분은 기다린다고 보면 돼요.',
    '','현금만 받으세요. 근처 편의점 ATM 있어요.','','메뉴는 잔치국수, 비빔국수, 김밥 세 가지뿐인데 비빔국수가 제일 인기예요. 오이랑 김가루 듬뿍 올려 주시고 매운 정도도 말하면 맞춰 주세요.',
    '','주차는 안 되고 지하철역에서 걸어서 7분 정도예요. 비 오는 날엔 골목이 좀 미끄러우니 조심하세요.','','다음엔 김밥도 먹어 보려고요 🍜'].join('\n');
  const add=[
    mk(0,U[1],'퇴근길에 본 노을이 너무 예뻐서 잠깐 멈췄어요. 이 동네 하늘 원래 이랬나요?',[C(U[3],'오늘 하늘 진짜 미쳤죠',40)]),
    mk(1,U[2],'동네 도서관 3층 창가 자리 추천해요.\n\n오후 3시쯤 햇빛이 딱 들어오고, 콘센트도 자리마다 있어요. 주말엔 10시 열자마자 자리가 차니 조금 일찍 가세요.\n\n1층 카페 라떼도 2,500원이라 가성비 최고예요.',
      [C(U[0],'오 몰랐어요 가볼게요',90),C(U[4],'주차도 되나요?',70),C(U[2],'지하에 2시간 무료예요!',60)]),
    mk(2,U[4],long,[C(U[0],'저번에 갔는데 진짜 맛있었어요',200),C(U[1],'현금만이라니 꿀팁 감사해요',180),C(U[3],'비빔국수 매운가요?',150),
      C(U[4],'보통으로 하면 신라면 정도예요',140),C(U[5],'주말에도 하나요?',120),C(U[4],'일요일은 쉬어요',110),C(U[6],'김밥 맛있어요 꼭 드세요',30)]),
    mk(3,U[5],'오늘 시장 입구에 붕어빵 아저씨 오셨어요! 팥이랑 슈크림 두 가지인데 슈크림이 금방 떨어져요. 세 개 2천원이고 카드도 돼요.',
      [C(U[1],'슈크림 최고',25),C(U[6],'몇 시까지 하세요?',12)], {imgs:[_DPIC('pinspotbung')]}),
  ];
  S.setPosts([...add, ...posts]);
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
  if(!await uiAsk('모든 데이터를 초기화할까요?\n게시물·알림·프로필·설정이 모두 삭제되고 앱이 초기 상태로 돌아갑니다. 이 작업은 되돌릴 수 없어요.',{ok:'초기화',danger:true})) return;
  localStorage.clear();   // localStorage 전체 리셋
  toast('데이터가 초기화됐어요. 앱을 다시 시작합니다…');
  setTimeout(()=>location.reload(),500);
}

