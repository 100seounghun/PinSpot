// ═══════════════════════════════════════════════
// DEMO DATA
// ═══════════════════════════════════════════════
let _demoSeed=20261214;
function _demoRnd(){ _demoSeed=(_demoSeed*1664525+1013904223)>>>0; return _demoSeed/4294967296; }
function addDemo(silent){
  if(!LOC){ if(!silent) toast('위치 정보가 없어요. 위치를 설정한 후 다시 시도해주세요.'); return; }
  _demoSeed=20261214;   // 데모는 기기와 상관없이 항상 같은 모양(위치 흔들림·문구 선택 고정)
  const now=Date.now(), H=3600000, MIN=60000;
  // 작성자 풀 — d1~d7은 팔로잉/프로필 목록(_DEMO_USERS)과 연동되므로 id/이름/색 유지, d8~d12는 다양성용.
  const U={
    d1:{name:'김민준',col:'c0'}, d2:{name:'이서연',col:'c4'}, d3:{name:'박지호',col:'c2'},
    d4:{name:'최수아',col:'c1'}, d5:{name:'정태양',col:'c3'}, d6:{name:'한가영',col:'c6'},
    d7:{name:'오세훈',col:'c5'}, d8:{name:'유나',col:'c4'},  d9:{name:'도윤',col:'c0'},
    d10:{name:'서아',col:'c6'}, d11:{name:'민재',col:'c3'}, d12:{name:'지아',col:'c5'}
  };
  const uKeys=Object.keys(U);
  // 동네: near=내 주변(부평, LOC 중심), 나머지는 고정 좌표(다른 동네 구경/글로벌 읽기 테스트)
  const HOODS={
    near:    {c:[LOC.lat, LOC.lng],  r:1600},
    gangnam: {c:[37.4979,127.0276],  r:1100},
    hongdae: {c:[37.5563,126.9236],  r:1100},
    seongsu: {c:[37.5446,127.0560],  r:1000}
  };
  // 게시물 템플릿 — a:작성자키, k:'pin'|'moment'|'area', he:모먼트 현장여부(here 뱃지),
  //   h:시간(시간단위, 0.25=15분 · 26=어제 → 모먼트 만료 테스트), l:좋아요, c:댓글수, im:사진수, t:본문
  const DATA={
    near:[
      {a:'d8', k:'moment',he:1,h:0.15,l:34,c:3,im:1, t:'부평역 지하상가 지금 사람 진짜 많아요 😅 퇴근시간이라 그런가 발 디딜 틈이 없네요'},
      {a:'d3', k:'pin',        h:30, l:19,c:1,im:2, t:'부평 문화의거리 이 닭강정집 진짜 인생 닭강정이에요 🍗 겉바속촉이라 자꾸 생각남'},
      {a:'d5', k:'moment',he:1,h:2.5,l:12,c:0,im:0, t:'지금 부평 시장 골목에 붕어빵 아저씨 오셨어요 🐟 세 개 2천원인데 인심도 좋으심'},
      {a:'d1', k:'pin',        h:48, l:23,c:2,im:1, t:'부평 아트센터 근처 조용한 카페 발견 ☕ 콘센트 많아서 노트북 작업하기 딱 좋아요'},
      {a:'d10',k:'moment',he:1,h:0.5,l:9, c:1,im:1, t:'방금 부평공원 산책 나왔는데 벚꽃잎 날리는 거 실화인가요 🌸 지금 여기 분위기 최고'},
      {a:'d2', k:'moment',he:0,h:20, l:17,c:2,im:2, t:'어제 부평 지하상가에서 산 원피스 오늘 입어봤는데 완전 만족 👗 가성비 미쳤어요'},
      {a:'d4', k:'pin',        h:72, l:6, c:0,im:0, t:'부평 갈비골목 회식 장소로 강추해요 🥩 룸도 있고 양도 푸짐해서 단체로 딱이에요'},
      {a:'d9', k:'moment',he:1,h:4,  l:14,c:1,im:0, t:'부평깡시장에서 방금 순대국밥 포장했어요 🍲 집 가서 먹을 생각에 벌써 배고픔'},
      {a:'d6', k:'area',       h:10, l:8, c:2,im:0, t:'부평 사시는 분들 요즘 재활용 분리수거 요일 바뀐 거 아세요? 📢 저만 헷갈렸나요'},
      {a:'d7', k:'pin',        h:96, l:4, c:0,im:1, t:'부평 삼산체육관 근처 헬스장 등록했어요 💪 시설이 최신이라 다닐 맛 나네요'},
      {a:'d11',k:'moment',he:0,h:30, l:11,c:1,im:0, t:'어제 부평역에서 10년 만에 고등학교 친구를 우연히 만났는데 완전 반가웠어요 🥹'},
      {a:'d12',k:'moment',he:1,h:1.2,l:21,c:2,im:3, t:'부평 문화의거리 야시장 지금 열렸어요 🌃 먹거리 가득하고 사람 구경도 쏠쏠해요'},
      {a:'d3', k:'pin',        h:55, l:7, c:0,im:0, t:'부평 굴포천 산책로 밤에 조명 켜지니 분위기 완전 좋네요 🌉 러닝하기도 좋아요'},
      {a:'d1', k:'moment',he:0,h:40, l:5, c:0,im:1, t:'어젯밤 부평 로데오거리 사람 많더라구요 🌙 요즘 다시 활기 도는 느낌이라 좋아요'},
      {a:'d8', k:'pin',        h:26, l:13,c:1,im:2, t:'부평 신세계 지하 푸드코트 의외로 맛집 많아요 🍜 점심에 웨이팅 있는 이유가 있음'}
    ],
    gangnam:[
      {a:'d1', k:'moment',he:1,h:0.3,l:38,c:4,im:2, t:'강남역 11번 출구 지금 버스킹 공연 중이에요 🎤 노래 잘하셔서 사람 계속 몰리는 중'},
      {a:'d4', k:'pin',        h:24, l:29,c:2,im:1, t:'강남 신논현 이 파스타집 웨이팅 1시간인데 먹어보니 납득 🍝 트러플 크림 대박이에요'},
      {a:'d2', k:'moment',he:0,h:18, l:16,c:1,im:0, t:'어제 강남 교보문고에서 세 시간 순삭했어요 📚 책 냄새만 맡아도 왜 이렇게 행복한지'},
      {a:'d6', k:'pin',        h:50, l:22,c:3,im:3, t:'강남 가로수길 브런치 카페 사진 맛집 인정 📸 플레이팅부터 인테리어까지 다 예뻐요'},
      {a:'d9', k:'moment',he:1,h:1.5,l:13,c:0,im:1, t:'지금 강남역 지하에서 친구 기다리는 중 ⏰ 약속까지 20분 남았는데 은근 지루하네요'},
      {a:'d5', k:'pin',        h:30, l:9, c:1,im:0, t:'강남 논현동 코인노래방 시설 깨끗하고 좋아요 🎤 밤 늦게까지 하니 참고하세요'},
      {a:'d11',k:'moment',he:0,h:28, l:7, c:0,im:0, t:'어제 강남 클럽거리 지나가는데 사람 진짜 많더라구요 🌃 역시 불금은 강남인가 봐요'},
      {a:'d3', k:'pin',        h:68, l:18,c:2,im:2, t:'강남 선릉 근처 국밥집 해장으로 최고예요 🍲 24시간이라 야근러들 성지입니다'},
      {a:'d10',k:'moment',he:1,h:0.8,l:25,c:2,im:2, t:'강남 신세계 팝업스토어 지금 오픈런 성공 🛍️ 굿즈 아직 많으니 근처 계신 분 서두르세요!'},
      {a:'d7', k:'pin',        h:44, l:11,c:1,im:1, t:'강남 코엑스 별마당 도서관 무조건 가보세요 📖 사진도 예쁘고 앉아 쉬기도 좋아요'},
      {a:'d8', k:'moment',he:0,h:12, l:14,c:1,im:0, t:'오늘 강남 미용실에서 머리 완전 마음에 들게 잘렸어요 💇‍♀️ 원장님 손 최고네요'},
      {a:'d12',k:'area',       h:14, l:6, c:1,im:0, t:'강남 직장인분들 점심 맛집 좀 공유해요 📢 매일 뭐 먹을지가 제일 큰 고민이에요 ㅠㅠ'},
      {a:'d2', k:'pin',        h:80, l:15,c:0,im:1, t:'강남 봉은사 도심 속 절이라 신기해요 🏯 빌딩 숲 사이에서 마음이 차분해지는 곳'}
    ],
    hongdae:[
      {a:'d10',k:'moment',he:1,h:0.25,l:31,c:3,im:2,t:'홍대 걷고싶은거리 지금 버스킹 여러 팀이 동시에 해요 🎸 완전 축제 분위기 그 자체'},
      {a:'d5', k:'pin',        h:26, l:20,c:2,im:1, t:'홍대 이 카페 라떼아트 진심 예술이에요 ☕ 곰돌이 그려주셔서 마시기 아까웠어요'},
      {a:'d3', k:'moment',he:0,h:22, l:13,c:1,im:0, t:'어제 홍대 클럽 다녀왔는데 아직도 귀가 멍멍 🔊 오랜만에 신나게 놀았네요'},
      {a:'d6', k:'pin',        h:48, l:24,c:3,im:3, t:'홍대 연남동 경의선숲길 피크닉 성지예요 🌳 돗자리에 맥주 한 캔이면 여기가 천국'},
      {a:'d1', k:'moment',he:1,h:1,  l:11,c:0,im:1, t:'지금 홍대 놀이터 앞에서 캐리커처 그려주시는 분 계세요 🎨 퀄리티 장난 아니에요'},
      {a:'d9', k:'pin',        h:34, l:8, c:1,im:0, t:'홍대 상수동 조용한 LP바 발견 🎵 음악 취향 맞으면 시간 순삭이에요'},
      {a:'d11',k:'moment',he:0,h:30, l:6, c:0,im:0, t:'어제 홍대 소품샵에서 산 스티커 가방에 붙였더니 완전 예뻐졌어요 ✨ 여긴 소품 천국'},
      {a:'d8', k:'pin',        h:60, l:17,c:2,im:2, t:'홍대 이 소금빵 맛집 진짜 겉바속촉 🥖 오전에 안 가면 품절이니 서두르세요'},
      {a:'d4', k:'moment',he:1,h:2,  l:19,c:2,im:2, t:'홍대 플리마켓 지금 열렸어요 🛍️ 핸드메이드 소품 구경하는 재미가 아주 쏠쏠하네요'},
      {a:'d12',k:'pin',        h:72, l:10,c:0,im:1, t:'홍대 벽화골목 사진 찍기 너무 좋아요 📷 골목마다 그림이 달라서 계속 걷게 돼요'},
      {a:'d2', k:'moment',he:0,h:16, l:14,c:1,im:1, t:'오늘 홍대 전시회 다녀왔는데 몰입감 미쳤어요 🖼️ 인생샷도 여러 장 건졌네요'},
      {a:'d7', k:'area',       h:12, l:7, c:1,im:0, t:'홍대 근처 자취하시는 분들 저렴한 반찬가게 아시나요? 📢 요리 초보라 도움이 필요해요'},
      {a:'d10',k:'pin',        h:90, l:9, c:0,im:2, t:'홍대 땡땡거리 야경 생각보다 훨씬 예뻐요 🌃 밤 산책 코스로 강력 추천합니다'}
    ],
    seongsu:[
      {a:'d8', k:'moment',he:1,h:0.4,l:27,c:2,im:2, t:'성수동 팝업스토어 지금 웨이팅 30분이요 😵 그래도 내부가 예뻐서 기다릴 만해요'},
      {a:'d1', k:'pin',        h:28, l:21,c:2,im:1, t:'성수 카페거리 이 베이커리 크루아상 겉바속촉 끝판왕 🥐 커피랑 먹으니 행복하네요'},
      {a:'d6', k:'moment',he:0,h:20, l:15,c:1,im:0, t:'어제 성수동 편집샵 구경하다 지갑 탈탈 털렸어요 🛍️ 예쁜 게 너무 많은 게 죄예요'},
      {a:'d3', k:'pin',        h:52, l:18,c:3,im:3, t:'성수 서울숲 봄에 오면 진짜 최고예요 🌳 돗자리 깔고 반나절 있다 왔네요'},
      {a:'d9', k:'moment',he:1,h:1.3,l:12,c:0,im:1, t:'성수동 골목 지금 노을 미쳤어요 🌇 벽돌 건물이랑 어우러지니까 그림 같아요'},
      {a:'d5', k:'pin',        h:36, l:9, c:1,im:0, t:'성수 수제화거리 구두 맞추러 왔어요 👞 오래 신을 거라 그런지 설명도 꼼꼼히 해주심'},
      {a:'d11',k:'moment',he:0,h:27, l:7, c:0,im:0, t:'어제 성수 대림창고 갤러리 다녀왔는데 공간 자체가 작품이더라구요 🖼️'},
      {a:'d4', k:'pin',        h:64, l:16,c:2,im:2, t:'성수 언더그라운드 감성 카페 발견 ☕ 인더스트리얼 인테리어가 취향저격이에요'},
      {a:'d10',k:'moment',he:1,h:0.7,l:23,c:2,im:2, t:'성수 팝업 지금 굿즈 대기줄 짧아졌어요 🎁 지금이 기회니까 근처 계신 분 고고!'},
      {a:'d12',k:'pin',        h:78, l:11,c:0,im:1, t:'성수동 소품샵에서 산 컵 너무 예뻐요 🍵 요즘 성수는 정말 없는 게 없는 동네네요'},
      {a:'d2', k:'moment',he:0,h:14, l:13,c:1,im:1, t:'오늘 성수 브런치 카페 에그베네딕트 완벽했어요 🍳 주말 데이트 코스로 강추합니다'},
      {a:'d7', k:'area',       h:16, l:6, c:1,im:0, t:'성수동 요즘 주차가 너무 힘드네요 📢 다들 대중교통 이용하시는 게 마음 편할 거예요'}
    ]
  };
  // 댓글 문구 풀(반복 최소화). 작성자는 글쓴이가 아닌 다른 사용자로.
  const CMTS=['헐 저도 어제 갔는데 진짜 좋더라구요 👍','오 여기 어디예요? 저도 가보고 싶어요','정보 감사합니다 🙏 저장해둘게요','사진 너무 예쁘게 나왔네요 📷','헉 지금 가면 늦으려나요?','완전 공감돼요 ㅋㅋㅋ','주말에 꼭 가봐야겠어요','여기 혹시 주차 되나요?','분위기 진짜 좋아 보여요 ✨','다음엔 저도 껴주세요 🙋'];

  const demoUids=new Set(uKeys);   // 재시드 시 옛 데모(플래그 없던 것 포함) 정리용
  const _oldDemo={}; S.posts().forEach(p=>{ if(p._demo||p._meDemo||p._festDemo||demoUids.has(p.uid)) _oldDemo[p.id]=p; });   // 재시드해도 내 좋아요·댓글·조회 유지(데모 id 고정)
  let posts=S.posts().filter(p=> !p._demo && !p._meDemo && !p._festDemo && !demoUids.has(p.uid));
  let idx=0, added=0;
  const jit=(m)=>(_demoRnd()-0.5)*2*m;
  Object.keys(DATA).forEach(hk=>{
    const [cLat,cLng]=HOODS[hk].c, coslat=Math.cos(cLat*Math.PI/180);
    const rLat=HOODS[hk].r/111000, rLng=HOODS[hk].r/(111000*coslat);
    DATA[hk].forEach(d=>{
      idx++;
      const u=U[d.a];
      const ts=now-Math.round(d.h*H);
      // 사진 0/1/여러 장 → imgs 배열(스와이프 캐러셀 테스트)
      const imgs=[]; for(let k=0;k<(d.im||0);k++) imgs.push(`https://picsum.photos/seed/pd${idx}_${k}/600/400`);
      // 댓글 생성(글쓴이 제외한 다른 사용자, 시간은 글 이후로)
      const cmts=[];
      for(let k=0;k<(d.c||0);k++){
        const cand=uKeys.filter(x=>x!==d.a);
        const ck=cand[(idx*7+k*5)%cand.length], cu=U[ck];
        cmts.push({id:uid(), uid:ck, uname:cu.name, col:cu.col, txt:CMTS[(idx*3+k*4)%CMTS.length], ts:ts+(k+1)*11*MIN});
      }
      const p={
        id:'dp_'+idx, uid:d.a, uname:u.name, col:u.col,
        txt:d.t, imgs, kind:(d.k==='area'?'moment':d.k),
        lat:cLat+jit(rLat), lng:cLng+jit(rLng), ts,
        likes:d.l||0, likedBy:[], cmts, views:_seedViews(d.l||0, idx), _demo:true
      };
      if(p.kind==='moment'){ p.here=!!d.he; _demoMarkCard(p, idx); }
      if(d.k!=='area'){ posts.push(p); added++; }   // '동네 글'은 없앤 기능(12-16) — 데모에서도 만들지 않음
    });
  });

  // 내 계정(ME) 데모 — 여러 동네·시간, 사진 0/1/여러 장 섞어 프로필/스와이프 테스트
  //   he:모먼트 현장 · ar:동네글 · 24h 이내면 모먼트, 오래되면 핀으로 보존
  const meDemos=[
    {lat:LOC.lat,     lng:LOC.lng,     h:0.4, he:1, im:3, l:22, t:'지금 부평 문화의거리 야시장 나왔어요 🌃 먹거리 구경만 해도 배부른 느낌이네요'},
    {lat:37.4979,     lng:127.0276,    h:2,   he:1, im:2, l:15, t:'강남역에서 친구랑 삼겹살 회식 🍖 오랜만에 만나 수다 떠느라 시간 가는 줄 몰랐네'},
    {lat:37.5446,     lng:127.0560,    h:6,   he:1, im:1, l:9,  t:'성수동 카페 투어 중 ☕ 오늘만 세 번째 커피인데 이 동네 분위기에 자꾸 홀려요'},
    {lat:LOC.lat,     lng:LOC.lng,     h:12,  ar:1, im:0, l:7,  t:'부평 사시는 분들 이번 주말 벼룩시장 같이 나가실 분 있나요? 📢 정리할 물건이 많아서요'},
    {lat:37.4938,     lng:126.7236,    h:26,        im:1, l:11, t:'부평 갈비골목에서 저녁 🥩 양이 어마어마해서 결국 포장까지 해왔네요'},
    {lat:37.5563,     lng:126.9236,    h:50,        im:2, l:18, t:'홍대 버스킹 구경하다 두 시간 훌쩍 🎸 노래 잘하는 분 있어서 발이 안 떨어지더라고요'},
    {lat:37.5133,     lng:127.1001,    h:74,        im:1, l:8,  t:'잠실 석촌호수 한 바퀴 🌿 오리 가족 줄지어 지나가는 거 귀여워서 한참 봤음'},
    {lat:37.5340,     lng:126.9947,    h:98,        im:0, l:6,  t:'이태원 경리단길 낯선 골목 발견 🛤️ 처음인데 왜 이렇게 정겨운지 모르겠어요'},
    {lat:37.5623,     lng:126.9263,    h:140,       im:2, l:13, t:'연남동 조용한 카페에서 혼자 책 읽다 두 시간 🌸 커피도 맛있고 후회 없는 오후였음'},
    {lat:37.5283,     lng:126.9340,    h:180,       im:1, l:10, t:'여의도 한강공원 자전거 한 바퀴 🚴 날씨 딱 좋아서 한강변 사람 많고 활기찼음'}
  ];
  meDemos.forEach((d,i)=>{
    const ts=now-Math.round(d.h*H);
    const imgs=[]; for(let k=0;k<(d.im||0);k++) imgs.push(`https://picsum.photos/seed/pm${i}_${k}/600/400`);
    const kind=(now-ts)<DAY?'moment':'pin';
    const p={
      id:'dm_'+i, uid:ME.id, uname:ME.name, col:ME.col,
      txt:d.t, imgs, kind,
      lat:d.lat+(_demoRnd()-.5)*0.003, lng:d.lng+(_demoRnd()-.5)*0.003, ts,
      likes:d.l, likedBy:[], cmts:[], views:_seedViews(d.l, i*13+3), _meDemo:true
    };
    if(kind==='moment'){ p.here=!!d.he; _demoMarkCard(p, i); }
    if(!d.ar){ posts.push(p); added++; }
  });

  // 첫 번째 내 게시물에 샘플 댓글 + 알림(댓글·좋아요·새 팔로워를 섞어 소식 탭 '알림' 뷰를 채운다)
  const myNew=posts.filter(p=>p.uid===ME.id&&p._meDemo).sort((a,b)=>b.ts-a.ts);
  if(myNew.length){
    const mp=myNew[0], mp2=myNew[1]||mp;
    mp.cmts=mp.cmts||[];
    mp.cmts.push({id:uid(),uid:'d2',uname:'이서연',col:'c4',txt:'와 여기 저도 가보고 싶었어요! 사진 잘 봤어요 😊',ts:mp.ts+20*MIN});
    // 내 게시물에 데모 좋아요도 반영
    mp.likedBy=mp.likedBy||[]; if(!mp.likedBy.includes('d3')){ mp.likedBy.push('d3'); mp.likes=(mp.likes||0)+1; }
    const ns=S.notifs();
    ns.unshift({id:uid(),type:'cmt',pid:mp.id,from:'이서연',fromId:'d2',txt:'와 여기 저도 가보고 싶었어요! 사진 잘 봤어요 😊',ts:mp.ts+20*MIN,read:false});
    ns.unshift({id:uid(),type:'like',pid:mp.id,from:'박지호',fromId:'d3',ts:mp.ts+35*MIN,read:false});
    ns.unshift({id:uid(),type:'follow',from:'한가영',fromId:'d6',ts:mp.ts+50*MIN,read:false});
    ns.unshift({id:uid(),type:'like',pid:mp2.id,from:'정태양',fromId:'d5',ts:mp2.ts+12*MIN,read:false});
    S.setNotifs(ns); updateNtfBadge();
  }

  // 핫플레이스 데모 — 한 장소(place명 동일)에 게시물이 많이 쌓인 곳. 소식 탭 '핫플레이스 묶음 카드'용.
  //   같은 place명으로 묶이므로 좌표는 살짝만 흩뿌린다(대표점=중심). 모두 핀(24h↑)이라 만료 없이 유지.
  const HOTSPOTS=[
    {name:'진미평양냉면',        lat:37.5662, lng:126.9915, n:14},
    {name:'연남동 경의선숲길',   lat:37.5606, lng:126.9250, n:12},
    {name:'성수동 서울숲',       lat:37.5443, lng:127.0374, n:10},
    {name:'성수동 대림창고',     lat:37.5447, lng:127.0560, n:9},
    {name:'코엑스 별마당도서관', lat:37.5109, lng:127.0590, n:8},
    {name:'부평 문화의거리',     lat:LOC.lat+0.004, lng:LOC.lng+0.003, n:7}
  ];
  const HP_TXT=[
    '여기 진짜 웨이팅할 만해요 👍 분위기도 좋고 재방문 의사 100%','사진 맛집 인정 📸 어느 각도로 찍어도 잘 나와요',
    '주말엔 사람 많으니 평일 낮에 가는 걸 추천해요','친구랑 왔는데 둘 다 완전 만족했어요 🥰','분위기가 좋아서 시간 순삭했네요 ⏰',
    '재료가 신선해서 그런지 맛이 다르네요 😋','인생샷 건지고 왔어요 🤳 여기 강추','다음에 또 오려고요, 단골 될 듯 ✨',
    '가격도 합리적이고 서비스도 친절했어요','오늘도 사람 많네요 🔥 역시 핫플이라 다르네요','조용한 시간대라 여유롭게 즐겼어요 🍃',
    '드디어 와봤는데 소문대로예요 👏','주차가 조금 아쉽지만 그래도 만족 🚗','여긴 무조건 저장각이에요 📌 강력 추천'
  ];
  let hidx=0;
  HOTSPOTS.forEach(v=>{
    for(let k=0;k<v.n;k++){
      hidx++;
      const uk=uKeys[(hidx*3)%uKeys.length], u=U[uk];
      const h=28+(hidx*7)%260;                 // 28~288시간 → 전부 핀(만료 없음)
      const ts=now-Math.round(h*H);
      const im=(k%3===0)?2:(k%5===0?0:1);      // 사진 0/1/2장(썸네일 미리보기 확보)
      const imgs=[]; for(let z=0;z<im;z++) imgs.push(`https://picsum.photos/seed/hp${hidx}_${z}/600/400`);
      const cmts=[];
      if(k%3===1){ const cand=uKeys.filter(x=>x!==uk); const ck=cand[(hidx*5)%cand.length], cu=U[ck];
        cmts.push({id:uid(),uid:ck,uname:cu.name,col:cu.col,txt:CMTS[(hidx*3)%CMTS.length],ts:ts+15*MIN}); }
      posts.push({
        id:'dh_'+hidx, uid:uk, uname:u.name, col:u.col,
        txt:`${v.name} ${HP_TXT[hidx%HP_TXT.length]}`, imgs, kind:'pin',
        lat:v.lat+(_demoRnd()-.5)*0.0008, lng:v.lng+(_demoRnd()-.5)*0.0008,
        ts, likes:8+(hidx*13)%40, likedBy:[], cmts, place:v.name, views:_seedViews(8+(hidx*13)%40, hidx*7+11), _demo:true
      });
      added++;
    }
  });

  posts.forEach(p=>{ const o=_oldDemo[p.id]; if(!o||!ME) return;
    if((o.likedBy||[]).includes(ME.id) && !(p.likedBy||[]).includes(ME.id)){ (p.likedBy=p.likedBy||[]).push(ME.id); p.likes=(p.likes||0)+1; }
    (o.cmts||[]).filter(c=>c.uid===ME.id).forEach(c=>{ (p.cmts=p.cmts||[]).push(c); });
    if((o.views||0)>(p.views||0)) p.views=o.views;
  });
  S.setPosts(posts);
  S.s('demoSeedAt',Date.now());   // 견본 시각 따라가기 기준(_demoKeepFresh)
  _seedDemoCheckins(now, H);  // 내 체크인(동네별) + 일부 작성자 체크인
  addFestivalStoryDemos();    // 현재 EVENTS(데모/실데이터) 가까운 축제 주변에 이야기 데모 추가
  renderFeed(); renderProfile();
  if(mapReady) refreshMapPins();
  if(!silent) toast(`데모 게시물 ${added}개 추가됐어요! ✨`);
}

// 데모 체크인 — 내 체크인을 동네별로(프로필 체크인 목록·지도 + 핀 작성 자격 테스트),
// 일부는 다른 작성자 것으로(타인 프로필 체크인 마커). 실제 사용자 체크인(_demo 없음)은 보존.
function _seedDemoCheckins(now, H){
  let ck=S.g('checkins',[]).filter(c=>!c._demo);
  const mine=[
    {lat:37.4895,       lng:126.7235,      place:'부평역',          h:1},    // 실제 좌표(이름과 위치가 맞게)
    {lat:37.4920,       lng:126.7228,      place:'부평 문화의거리', h:20},
    {lat:37.4997,       lng:126.7097,      place:'부평공원',        h:70},
    {lat:37.4979,       lng:127.0276,      place:'강남역',          h:5},
    {lat:37.5446,       lng:127.0560,      place:'성수동 카페거리', h:30},
    {lat:37.5563,       lng:126.9236,      place:'홍대입구역',      h:52}
  ];
  mine.forEach((c,i)=> ck.push({id:'cim_'+i+'_'+uid(), uid:(ME&&ME.id)||null, lat:c.lat, lng:c.lng, place:c.place, ts:now-Math.round(c.h*H), _demo:true}));
  // 타인(프로필 체크인 마커 확인용)
  const others=[
    {uid:'d1', lat:37.4981, lng:127.0271, place:'강남역',          h:24},
    {uid:'d3', lat:37.4922, lng:126.7231, place:'부평 문화의거리', h:33},
    {uid:'d6', lat:37.5560, lng:126.9240, place:'홍대입구역',      h:44}
  ];
  others.forEach((c,i)=> ck.push({id:'cio_'+i+'_'+uid(), uid:c.uid, lat:c.lat, lng:c.lng, place:c.place, ts:now-Math.round(c.h*H), _demo:true}));
  S.s('checkins',ck);
}

// 가까운 축제 2~3곳의 반경 500m 안에 "이 축제의 이야기" 데모(핀 2 + 활성 모먼트 1)를 심는다.
// EVENTS(실데이터 로드 시 실제 축제)를 기준으로 하며, 재호출해도 중복되지 않도록 기존 _festDemo 를 먼저 제거한다.
function addFestivalStoryDemos(){
  if(!LOC || !Array.isArray(EVENTS) || !EVENTS.length) return;
  let posts=S.posts().filter(p=>!p._festDemo);   // 기존 축제 데모 제거(idempotent)
  const base=_evtBase()||LOC;
  const evs=EVENTS.slice().sort((a,b)=>dist(base.lat,base.lng,a.lat,a.lng)-dist(base.lat,base.lng,b.lat,b.lng)).slice(0,3);
  const now=Date.now();
  const coslat=Math.cos(LOC.lat*Math.PI/180);
  const mOff=(m)=>m/111000;                       // 위도 방향 미터→도
  const mOffLng=(m)=>m/(111000*coslat);
  const writers=[
    {name:'유나',col:'c4'},{name:'현수',col:'c2'},{name:'지민',col:'c0'},
    {name:'소율',col:'c6'},{name:'태오',col:'c3'},{name:'하은',col:'c5'},
  ];
  evs.forEach((ev,ei)=>{
    // 축제 좌표 기준 500m 안(약 120~320m)에 고정 오프셋으로 배치 → 재호출해도 위치 안정
    // 실제 축제에 붙이는 견본 글이라, 아직 시작 안 한 축제에 '지금 분위기 좋아요' 같은 거짓 실황을 쓰지 않는다(12-22 점검).
    const live=!!ev.ongoing;
    const tmpl= live ? [
      {kind:'pin',    likes:14, dLat: 120, dLng:  90, txt:'여기 작년에 왔었는데 진짜 좋았어요 🎉 올해도 기대돼요!'},
      {kind:'pin',    likes:6,  dLat:-260, dLng:-140, txt:'주말엔 사람 많대요. 평일 낮에 오면 여유로울 듯!'},
      {kind:'moment', likes:8,  dLat: 300, dLng:-200, mins:35, txt:'지금 여기 분위기 완전 좋아요 🎪 사람 점점 모이는 중!'},
    ] : [
      {kind:'pin',    likes:14, dLat: 120, dLng:  90, txt:'여기 작년에 왔었는데 진짜 좋았어요 🎉 올해도 기대돼요!'},
      {kind:'pin',    likes:6,  dLat:-260, dLng:-140, txt:'곧 시작한대요 🚧 날짜 맞춰서 와 보려고요!'},
    ];
    tmpl.forEach((t,ti)=>{
      const wr=writers[(ei*3+ti)%writers.length];
      posts.push({
        id:'df_'+ei+'_'+ti, uid:'fd'+ei+'_'+ti, uname:wr.name, col:wr.col,
        txt:t.txt, img:null,
        lat:ev.lat+mOff(t.dLat), lng:ev.lng+mOffLng(t.dLng),
        place:ev.place||ev.title,   // 그 장소 소속 → 통계(게시물 수)·'이곳의 이야기'에 집계됨
        ts: t.kind==='moment' ? now-(t.mins||30)*60000 : now-(ei*8+ti*3+2)*3600000,
        kind:t.kind, likes:t.likes, likedBy:[], cmts:[], views:_seedViews(t.likes, ei*17+ti*5+2),
        _festDemo:true, _festEvId:ev.id
      });
      const fp=posts[posts.length-1]; if(fp.kind==='moment'){ fp.imgs=[]; _demoMarkCard(fp, 1); }   // 글만 있는 견본 모먼트 → 흰 글 카드
    });
  });
  S.setPosts(posts);
  setTimeout(()=>{ try{ _demoCardsFill(); }catch(e){} }, 300);
}

// Auto-seed demo posts on every entry so they survive localStorage wipes
// (private mode, ngrok domain rotation, manual data clear, etc.).
// Only seeds when no demo content exists — never wipes user interactions.
const DEMO_VER='v18';  // 데모 데이터셋 버전 — 바뀌면 기존 데모를 새 데이터로 자동 갱신(v18: 견본 모먼트도 글 카드 규칙에 맞춤)
// 견본 모먼트도 12-22 글 카드 규칙에 맞춘다: 사진 없는 모먼트 = 흰 글 카드 한 장(사람이 글만 쓰고 올린 모양),
//  사진 있는 모먼트는 둘 중 하나꼴로 맨 앞에 색 글 카드(사람이 [글 카드]를 만들어 사진과 섞은 모양). 카드 그림은 글꼴이 준비된 뒤 _demoCardsFill이 그린다.
const _DEMO_CARD_COLS=['#FFD43B','#FF6B4A','#3DD6A3','#4DA8FF','#FF8FB8','#141416'];
function _demoMarkCard(p, i){
  if(!(p.imgs||[]).length){ p._needCard={bg:'#FFFFFF', txt:p.txt}; p.tcard=true; return; }
  if(i%2===0){ const head=String(p.txt).split(/[.!?…~]|\s[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u)[0].trim().slice(0,28); if(head.length>=6) p._needCard={bg:_DEMO_CARD_COLS[i%_DEMO_CARD_COLS.length], txt:head, head:true}; }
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
  const oldUids=new Set(['d1','d2','d3','d4','d5','d6','d7']);   // 옛 데모(플래그 없던 것)도 감지
  const hasAnyDemo=posts.some(p=>p._demo||p._meDemo||oldUids.has(p.uid));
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
  const posts=S.posts(); if(posts.some(p=>p.id==='dtx1')) return;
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
      [C(U[1],'슈크림 최고',25),C(U[6],'몇 시까지 하세요?',12)], {imgs:['https://picsum.photos/seed/pinspotbung/800/800']}),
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
  const isDemo=p=>p._demo||p._meDemo||p._festDemo;
  const posts=S.posts(); let n=0;
  posts.forEach(p=>{ if(!isDemo(p)) return; n++; p.ts+=d;
    (p.cmts||[]).forEach(c=>{ if(!ME||c.uid!==ME.id) c.ts+=d; }); });
  if(n) S.setPosts(posts);
  const ck=S.g('checkins',[]); let m=0; ck.forEach(c=>{ if(c._demo){ c.ts+=d; m++; } }); if(m) S.s('checkins',ck);
  S.s('demoSeedAt',now);
}

async function clearAll(){
  if(!await uiAsk('모든 데이터를 초기화할까요?\n게시물·알림·프로필·설정이 모두 삭제되고 앱이 초기 상태로 돌아갑니다. 이 작업은 되돌릴 수 없어요.',{ok:'초기화',danger:true})) return;
  localStorage.clear();   // localStorage 전체 리셋
  toast('데이터가 초기화됐어요. 앱을 다시 시작합니다…');
  setTimeout(()=>location.reload(),500);
}

