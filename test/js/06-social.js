// ═══════════════════════════════════════════════
// LIKES
// ═══════════════════════════════════════════════
// 사진 탭: 한 번 = 피드에선 게시물 상세(상세 안에선 아무 일 없음), 빠르게 두 번 = 좋아요(이미 좋아요면 그대로) + 하트 표시
//  (12-21 사용자 결정: 사진 한 장만 크게 띄우는 창은 쓰지 않는다)
let _imgTapT=null, _imgTapEl=null;
function _imgTap(img,ev){
  if(ev) ev.stopPropagation();
  if(_imgTapT && _imgTapEl===img){
    clearTimeout(_imgTapT); _imgTapT=null;
    const card=img.closest('.post-card'), pid=card&&card.dataset.pid, p=pid&&S.posts().find(x=>x.id===pid);
    if(p && !(p.likedBy||[]).includes(ME.id)) toggleLike(pid);
    const box=img.closest('.pc-imgs')||img.parentElement; if(box){ if(getComputedStyle(box).position==='static') box.style.position='relative';
      const h=document.createElement('div'); h.className='like-burst'; h.textContent='♥'; box.appendChild(h); setTimeout(()=>h.remove(),700); }
    return;
  }
  _imgTapEl=img; clearTimeout(_imgTapT);
  _imgTapT=setTimeout(()=>{ _imgTapT=null;
    if(img.closest('#mo-detail')) return;
    const card=img.closest('.post-card'), pid=card&&(card.dataset.pid||card.id.replace(/^pc-/,'')); if(!pid) return;
    const row=img.closest('.pc-imgs'), at=row?Math.max(0,[...row.querySelectorAll('img')].indexOf(img)):0;   // 둘째 사진을 보다 누르면 상세도 둘째 사진부터(1-2 — 늘 첫 사진으로 열렸다)
    openDetail(pid); if(at) _detailAt(pid,at);
  },260);
}
function _detailAt(pid,at,n){
  const row=document.querySelector('#detailBody .pc-imgs-scroll'), im=row&&row.querySelectorAll('img')[at];
  if(activeDetailPid!==pid||(n||0)>20) return; if(!im||!row.clientWidth){ setTimeout(()=>_detailAt(pid,at,(n||0)+1),40); return; }
  const sm=row.style.scrollBehavior; row.style.scrollBehavior='auto'; row.scrollLeft=at*row.clientWidth; row.style.scrollBehavior=sm;
}
function toggleLike(id,ev){
  if(ev&&ev.stopPropagation) ev.stopPropagation();
  const posts=S.posts(), p=posts.find(x=>x.id===id); if(!p) return;
  if(!p.likedBy) p.likedBy=[];
  const i=p.likedBy.indexOf(ME.id);
  if(i===-1){p.likedBy.push(ME.id);p.likes=(p.likes||0)+1;}
  else{p.likedBy.splice(i,1);p.likes=Math.max(0,(p.likes||1)-1);}
  S.setPosts(posts);
  const liked=p.likedBy.includes(ME.id);
  // 내 활동 기록용 하트 시각(좋아요 해제 시 제거)
  const lt=S.g('likeTs',{});
  if(liked) lt[id]=Date.now(); else delete lt[id];
  S.s('likeTs',lt);
  // 남의 글에 좋아요 → 그 사람 '알림'에 쌓이는 것을 데모로 표현(내 알림엔 남기지 않음)
  // (실제 서버가 없으므로, 여기서는 내가 받는 알림만 유지 — 아래 badge만 갱신)
  updateNewsAlertBadge();
  // 같은 게시물이 피드·바텀시트·상세에 동시에 떠 있을 수 있어 모든 카드를 동기화
  _cardsOf(id).forEach(c=>c.querySelectorAll('.act-btn .ic-heart').forEach(ic=>{
    const b=ic.closest('.act-btn');
    b.className='act-btn'+(liked?' liked':'');
    b.innerHTML=`${IC_HEART}<span class="act-n">${_cntTxt(p.likes)}</span>`;
  }));
  _sweepSoon();   // 이 글이 든 묶음의 하트 수도
}
// 꾹 눌러 메뉴가 뜬 뒤 손을 뗄 때, 브라우저에 따라 그 자리에 '누름'이 한 번 더 온다 — 방금 뜬 메뉴의 바깥(닫힘)이나 메뉴 줄(신고 등)이 눌리지 않게
// 손을 뗀 직후까지의 누름 한 번을 삼킨다(12-25 점검)
let _lpHold=0, _lpSeq=0;
function _lpGuard(){
  const id=++_lpSeq; _lpHold=id;
  const done=()=>{ document.removeEventListener('touchend',off,true); document.removeEventListener('touchcancel',off,true); };
  const off=()=>{ done(); setTimeout(()=>{ if(_lpHold===id) _lpHold=0; },380); };
  document.addEventListener('touchend',off,true); document.addEventListener('touchcancel',off,true);
  setTimeout(()=>{ if(_lpHold===id){ _lpHold=0; done(); } },15000);   // 혹시 손 뗌을 못 받아도 풀리게
}
document.addEventListener('click',e=>{ if(_lpHold){ _lpHold=0; e.stopPropagation(); e.preventDefault(); } },true);
// 작은 창·메뉴([지도 설정] 창, + 를 눌러 뜬 [모먼트][핀], 사진 넣기 메뉴)가 떠 있을 때 바깥을 누르면 '닫기'로만 쓴다(12-25 점검)
//  — 그 누름이 밑의 글·사진·버튼까지 눌러서, 창만 닫으려 했는데 글이 열리거나 키보드가 뜨던 것.
//  하단 탭·위 줄(로고·종·톱니)은 그대로 눌린다('하단 탭을 누르면 항상 그 탭 처음 화면').
function _popShut(e){
  if(e && e.target && e.target.closest && e.target.closest('.tb,#hdr')) return false;
  _lpGuard(); return true;
}
// 길게 누르기(0.5초) — 카드 ⋯ 메뉴 등. 스크롤/드래그 중이면 취소.
let _lpScAt=0; document.addEventListener('scroll',()=>{ _lpScAt=Date.now(); },{capture:true,passive:true});   // 글을 내리는 중에 메뉴(신고·삭제)가 저절로 뜨지 않게(1-2 사용자 시험 — 느린 휴대폰에서 두 명)
function _bindLongPress(el, cb){
  let t=null, sx=0, sy=0, at=0;
  const clear=()=>{ if(t){ clearTimeout(t); t=null; } };
  el.addEventListener('touchstart',e=>{ const p=e.touches[0]; sx=p.clientX; sy=p.clientY; clear(); at=Date.now(); t=setTimeout(()=>{ if(_lpScAt>=at){ t=null; return; } t=setTimeout(()=>{ t=null; if(_lpScAt>=at) return; if(navigator.vibrate) try{navigator.vibrate(10);}catch(_){ } _lpGuard(); cb(); },60); },460); },{passive:true});
  el.addEventListener('touchmove',e=>{ const p=e.touches[0]; if(Math.abs(p.clientX-sx)>8||Math.abs(p.clientY-sy)>8) clear(); },{passive:true});
  el.addEventListener('touchend',clear,{passive:true}); el.addEventListener('touchcancel',clear,{passive:true});
  el.addEventListener('contextmenu',e=>{ e.preventDefault(); cb(); });   // 데스크톱: 우클릭
}

// ═══════════════════════════════════════════════
// COMMENTS
// ═══════════════════════════════════════════════
function openCmt(id){
  // 댓글 화면은 하나 — 글을 연 화면(상세) 안의 댓글. 카드의 댓글 줄을 눌러도 상세가 열리고 입력칸으로 간다.
  const mo=document.getElementById('mo-detail');
  if(!(activeDetailPid===id && mo.classList.contains('on'))) openDetail(id);
  if(!(activeDetailPid===id && mo.classList.contains('on'))) return;   // 사라진 모먼트 등으로 안 열렸으면 끝
  const inp=document.getElementById('dtCmtInp'), body=document.getElementById('detailBody');
  const toCmts=()=>{ const h=document.getElementById('dtCmtHdr'); if(h&&body) body.scrollTop=Math.max(0,h.offsetTop-8); };
  if(inp){ try{ inp.focus({preventScroll:true}); }catch(e){ inp.focus(); } }
  toCmts(); setTimeout(()=>{ if(mo.classList.contains('on')){ toCmts(); if(inp) inp.focus(); } },320);
}
// 피드 카드의 말풍선 = 게시물 상세 창을 열고 댓글 자리로(키보드는 띄우지 않음 — 입력칸을 눌러야 뜬다, 12-23 사용자)
function openCmtView(id){
  const mo=document.getElementById('mo-detail');
  if(!(activeDetailPid===id && mo.classList.contains('on'))) openDetail(id);
  if(!(activeDetailPid===id && mo.classList.contains('on'))) return;
  const body=document.getElementById('detailBody');
  const toCmts=()=>{ const h=document.getElementById('dtCmtHdr'); if(h&&body) body.scrollTop=Math.max(0,h.offsetTop-8); };
  toCmts(); setTimeout(()=>{ if(mo.classList.contains('on')) toCmts(); },320);
}
function renderCmts(id){
  const posts=S.posts(), p=posts.find(x=>x.id===id);
  const list=document.getElementById('cmtList');
  const cmts=p&&p.cmts||[];
  document.getElementById('cmtTitle').textContent=`댓글 ${cmts.length}개`;
  if(!cmts.length){
    list.innerHTML=`<div class="empty" style="padding:28px"><div class="ei" style="font-size:40px">💬</div><h4 style="font-size:15px">첫 번째 댓글을 달아보세요!</h4></div>`;
    return;
  }
  list.innerHTML=cmts.map(c=>`
    <div class="cmt-item">
      ${avHtml(c.uid,c.uname,c.col,'s')}
      <div class="cmt-body">
        <div class="cmt-name">${esc(c.uname)}${_demoTag(c.uid)}${c.here?'<span class="here-badge sm">체크인</span>':''}</div>
        <div class="cmt-text">${esc(c.txt)}</div>
        <div class="cmt-time">${fmtTime(c.ts)}</div>
      </div>
      <button class="more-btn" style="align-self:flex-start" onclick="openCmtMenu('${id}','${c.id}')" aria-label="더보기">⋯</button>
    </div>`).join('');
}
function sendCmt(){
  const inp=document.getElementById('cmtInp');
  const txt=inp.value.trim();
  if(!txt||!activePid) return;
  const posts=S.posts(), p=posts.find(x=>x.id===activePid); if(!p) return;
  if(!p.cmts) p.cmts=[];
  p.cmts.push({id:uid(),uid:ME.id,uname:ME.name,col:ME.col,txt,here:_isHere(p.lat,p.lng),ts:Date.now()});
  if(S.setPosts(posts)===false) return false;   // 저장 못 함(안내는 _lsSet이) — 쓴 글은 그대로 둔다
  // (12-27 밤 점검) 남의 글에 댓글을 달면 '내' 알림에 `나님이 내 게시물에 댓글`이 생기고 종 숫자가 올라갔다 — 글쓴이에게 갈 알림을 내 기기에 넣던 옛 코드.
  //  글쓴이 알림은 서버가 생기면 그쪽에서 보낸다. 내가 한 일은 [내 활동]이 글에서 바로 찾아 보여 준다.
  inp.value='';
  renderCmts(activePid);
  _cardActsRefresh(activePid);
}
// 댓글 수·미리보기가 바뀌면 그 글 카드(피드·묶음·프로필·상세 어디에 있든)의 버튼 줄만 다시 그린다 — 피드 전체를 다시 그리지 않는다
// 더보기로 들어가 있는 동안 떼어 맡겨 둔 글 목록들(홈·검색). 글을 지우거나 숫자를 바꿀 땐 화면에 있는 것과 함께 여기도 고친다(12-29 점검 — 차단·지우기·하트가 맡겨 둔 목록엔 안 먹혔다)
const _keeps=[];
function _keepAdd(el){ _keeps.push(el); if(_keeps.length>6) _keeps.shift(); return el; }
function _cardsOf(id){ const q='[id="pc-'+id+'"]'; return [document,..._keeps].flatMap(r=>[...r.querySelectorAll(q)]); }
// 안 보여야 할 글(지움·숨김·차단)을 있는 곳마다 치우고, 남은 글의 하트·댓글·저장 수를 지금 자료와 맞춘다. 순서·보던 자리는 그대로.
function _feedSweep(){
  const by=new Map(S.posts().map(p=>[p.id,p])), ok=new Set(S.visiblePosts().map(p=>p.id)); let gone=0;
  [document,..._keeps].forEach(r=>r.querySelectorAll('[id^="pc-"]').forEach(c=>{
    const id=c.id.slice(3); if(id==='mkprev' || c.closest('#mo-detail,#s-post')) return;
    if(!by.has(id) || !ok.has(id)){ const sl=c.closest('.hp-slide'), sec=c.closest('.hp-sec'); (sl||c).remove(); gone=1; if(sec){ if(!sec.querySelector('[id^="pc-"],.hp-fest-hero')) sec.remove(); else try{ _hpFitH(sec); }catch(e){} } return; }
    const el=c.querySelector('.pc-acts'); if(!el) return; const p=by.get(id), t=document.createElement('div'); t.innerHTML=_postActionsHtml(p,true);
    if(t.textContent!==el.textContent || t.querySelectorAll('.liked,.saved').length!==el.querySelectorAll('.liked,.saved').length) el.innerHTML=t.innerHTML; }));
  [document,..._keeps].forEach(r=>r.querySelectorAll('.hp-sec[data-popular]').forEach(_bunSync)); _mpSync();
  if(gone) _mapAfterGone();
}
// 치운 글의 핀이 지도에 남아 있지 않게 — 지금 보이는 글로 다시(12-29 점검: 숨긴 글의 핀이 남아 누르면 그 글이 열렸다)
function _mapAfterGone(){
  const ok=new Set(S.visiblePosts().map(p=>p.id));
  if(_homeActive && _homeActive.p && !ok.has(_homeActive.p.id)){ _homeActiveKey=null; _homeActive=null; if(_homeBubble){ try{ _homeBubble.setMap(null); }catch(e){} _homeBubble=null; } if(CURTAB==='home' && homeMapReady) _homeSyncFirst(); }
  try{ if(_srchRegion && srchMapObj){ _srchRegionPin=''; _srchRegionFollow(); } }catch(e){}
}
let _sweepT=0; function _sweepSoon(){ clearTimeout(_sweepT); _sweepT=setTimeout(()=>{ try{ _feedSweep(); }catch(e){} },40); }
function _cardActsRefresh(pid){
  const p=S.posts().find(x=>x.id===pid); if(!p) return;
  _cardsOf(pid).forEach(c=>c.querySelectorAll('.pc-acts').forEach(el=>{ el.innerHTML=_postActionsHtml(p,!c.closest('#mo-detail')); }));
}

// ═══════════════════════════════════════════════
// NOTIFICATIONS
// ═══════════════════════════════════════════════
function updateNtfBadge(){
  // 알림은 헤더 🔔로 분리 — 하단 '소식' 탭엔 배지를 두지 않는다.
  updateBellBadge();
}
// 헤더 🔔 안읽음 배지(숫자)
function updateBellBadge(){
  const b=document.getElementById('hdrBellBadge'); if(!b) return;
  const n=S.notifs().filter(x=>!x.read).length;
  b.textContent=n>99?'99+':n; b.style.display=n>0?'block':'none';
}
// 이전 이름 호환(호출부가 남아있을 수 있어 유지)
function updateNewsAlertBadge(){ updateBellBadge(); }
// 헤더 🔔 → 알림 모달 열기(내 글 좋아요·댓글·새 팔로워)
function openAlerts(){
  _ntfTab='nearby';
  const r=document.getElementById('ntfSubReceived'), a=document.getElementById('ntfSubActivity');
  if(r) r.classList.add('active'); if(a) a.classList.remove('active');
  renderNotifs();
  openM('alerts');
  // 열면 읽음 처리(배지 사라짐). 미읽음 하이라이트는 이미 렌더된 상태로 남음.
  markRead(); updateNtfBadge();
}
function markRead(){ const ns=S.notifs(); ns.forEach(n=>n.read=true); S.setNotifs(ns); }
// 알림 탭 서브탭: 'received'(받은 알림) | 'activity'(내 활동)
let _ntfTab='nearby';
function setNtfTab(tab){
  _ntfTab=tab;
  const r=document.getElementById('ntfSubReceived'), a=document.getElementById('ntfSubActivity');
  if(r) r.classList.toggle('active',tab==='nearby'||tab==='received');
  if(a) a.classList.toggle('active',tab==='activity');
  renderNotifs();
}
// 주변 활동(SVG): "주변에 무슨 일이 있는지 푸시 알림" — 내 주변(3km) 48시간 안 새 글·🔥급증 동네·가까운 축제/행사·저장한 곳 근처 글
// 알림 줄에 쓸 위치 말: 장소 이름이 있으면 그 이름, 주소로 체크인한 글이면 동 이름, 없으면 '근처'
function _ntfWhere(p){ const nm=(p.place||'').trim(); if(!nm) return '근처'; if(_isAddrName(nm)) return _dongFromAddr(nm)||'근처'; return nm; }
function _nearbyActivity(){
  if(!LOC) return [];
  const now=Date.now(), out=[];
  const near=(lat,lng,r)=>_validLatLng(lat,lng)&&dist(LOC.lat,LOC.lng,lat,lng)<=r;
  // 🔥 요새 뜨는 곳이 내 주변에
  _computeTrending().forEach(g=>{ if(near(g.lat,g.lng,5000)) out.push({t:'hot', ico:'🔥', cls:'ntf-ico-red', ts:g.posts.reduce((m,p)=>Math.max(m,p.ts||0),0)||now, txt:`<strong>${esc(g.name||'내 주변')}</strong>${_josaP(g.name||'내 주변','이/가')} ${g.today?`오늘 뜨고 있어요 · 새 글 +${g.act1}`:`요새 뜨고 있어요 · 일주일 새 활동 +${g.act7}`}`, onclick:`homeEnterSubMode('hot','${escJs(g.key)}');goTab('home')`}); });
  // 새 글(48h, 3km) — 모먼트는 '지금', 핀은 '새 기록'
  S.visiblePosts().filter(p=>!p.area&&p.uid!==ME.id&&(now-p.ts)<=2*DAY&&near(p.lat,p.lng,3000)&&!(p.kind==='moment'&&(now-p.ts)>DAY)).sort((a,b)=>b.ts-a.ts).slice(0,12)
    .forEach(p=>out.push({t:'post', ico:p.kind==='moment'?'⚡':'📌', cls:'ntf-ico-grad', ts:p.ts, txt:`<strong>${esc(p.uname)}</strong>님이 ${esc(_ntfWhere(p))}에 ${p.kind==='moment'?'지금 모먼트를':'핀을'} 남겼어요${p.txt?` · "${esc(p.txt.slice(0,22))}${p.txt.length>22?'…':''}"`:''}`, onclick:`openDetail('${p.id}')`}));
  // 저장한 곳 근처 새 글
  //  '그 장소의 글'만(장소 화면과 같은 기준 _postsAtPlace) — 12-27 밤 점검: 예전엔 150m 안 아무 글이나 골라서,
  //   '핀마크한 골목책방 다락에 새 글'을 눌렀는데 그 책방과 상관없는 근처 글이 열렸다
  savedPlaces().forEach(sp=>{ let at=[]; try{ at=_postsAtPlace({name:sp.name, lat:sp.lat, lng:sp.lng, placeId:sp.placeId||null}); }catch(e){}
    at.filter(p=>p.uid!==ME.id&&(now-p.ts)<=2*DAY).sort((a,b)=>b.ts-a.ts).slice(0,2).forEach(p=>out.push({t:'saved', ico:'🔖', cls:'ntf-ico-grad', ts:p.ts, txt:`핀마크한 <strong>${esc(sp.name)}</strong>에 새 글이 올라왔어요`, onclick:`openDetail('${p.id}')`})); });
  // 가까운 축제·행사(5km, 진행 중/곧)
  (EVENTS||[]).filter(e=>near(e.lat,e.lng,5000)).slice(0,4).forEach(e=>out.push({t:'evt', ico:'🎪', cls:'ntf-ico-grad', ts:now-6*HOUR, txt:`근처에서 <strong>${esc(e.title)}</strong>${e.date?` · ${esc(e.date)}`:''}`, onclick:`_openEventBySid('${_evtShareId(e)}')`}));
  const seen=new Set();
  return out.filter(a=>{ const k=a.txt; if(seen.has(k)) return false; seen.add(k); return true; }).sort((a,b)=>b.ts-a.ts).slice(0,30);
}
function renderNotifs(){
  const w=document.getElementById('ntfWrap');
  if(_ntfTab==='activity'){ renderMyActivity(); return; }
  if(_ntfTab==='nearby'){
    const acts=_nearbyActivity();
    if(!acts.length){ w.innerHTML=''; return; }   // 주변 활동이 없으면 문구 없이 빈 칸
    // 글을 여는 줄은 '내 활동' 줄과 똑같이 알림 창 위에 글 상세를 띄운다 — 뒤로 = 보던 알림 목록(12-25 점검: 여기만 알림 창을 먼저 닫아 뒤로 가면 홈이었다)
    w.innerHTML=acts.map(a=>`<div class="ntf-item" onclick="${/^openDetail\(/.test(a.onclick)?a.onclick:`history.back();setTimeout(()=>{${a.onclick}},80)`}">
      <div class="ntf-icon ${a.cls}">${a.ico}</div>
      <div class="ntf-body"><div class="ntf-txt">${a.txt}</div><div class="ntf-time">${fmtTime(a.ts)}</div></div>
    </div>`).join('');
    return;
  }
  const ns=S.notifs();
  if(!ns.length){
    w.innerHTML=`<div class="empty"><div class="ei">🔔</div><h4>받은 알림이 없어요</h4><p>내 게시물에 하트·댓글이 달리거나<br>새 팔로워가 생기면 여기서 알려드려요</p></div>`;
    return;
  }
  w.innerHTML=ns.map(n=>{
    const t=n.type||'cmt';
    let ico='💬',cls='ntf-ico-grad',txt='',onclick='';
    if(t==='like'){
      ico='❤️'; cls='ntf-ico-red';
      txt=`<strong>${esc(n.from)}</strong>님이 내 게시물에 하트를 눌렀어요`;
      onclick=n.pid?`openDetail('${n.pid}')`:'';
    } else if(t==='follow'){
      ico='👋'; cls='ntf-ico-grad';
      txt=`<strong>${esc(n.from)}</strong>님이 나를 팔로우했어요`;
      onclick=n.fromId?`openUserProf('${n.fromId}')`:'';
    } else if(t==='re'){   // 내가 댓글 단 글에 글쓴이가 댓글로 답함(12-30 사용자 — 서버가 만들어 준다)
      ico='💬'; cls='ntf-ico-grad';
      txt=`<strong>${esc(n.from)}</strong>님이 내가 댓글 단 글에 답했어요: "${esc(n.txt)}"`;
      onclick=n.pid?`openFromNotif('${n.pid}')`:'';
    } else {
      ico='💬'; cls='ntf-ico-grad';
      txt=`<strong>${esc(n.from)}</strong>님이 내 게시물에 댓글: "${esc(n.txt)}"`;
      onclick=n.pid?`openFromNotif('${n.pid}')`:'';
    }
    return `<div class="ntf-item ${n.read?'':'unread'}" onclick="${onclick}">
      <div class="ntf-icon ${cls}">${ico}</div>
      <div class="ntf-body">
        <div class="ntf-txt">${txt}</div>
        <div class="ntf-time">${fmtTime(n.ts)}</div>
      </div>
      ${!n.read?'<div class="ntf-dot"></div>':''}
    </div>`;
  }).join('');
}
function openFromNotif(pid){ openDetail(pid); }

// ═══════════════════════════════════════════════
// NEWS(소식) 탭 — 단일 추천 피드(친구 글 → 전국 인기글·핫플레이스) + 상단 고정 지도
// ═══════════════════════════════════════════════
let newsMapObj=null, newsMapReady=false, newsMapMarkers=[], newsMapCircle=null;
let _newsInited=false;
let _newsList=[];              // 지도 마커·스크롤 연동 대상(개별 게시물)
let _newsHotPlaces=[];         // 지도에 표시할 핫플레이스(묶음) 대표점
let _hotPlaceCache={};         // placeKey → 그룹({name,lat,lng,count,posts})
let _newsActiveKey=null;       // 지도가 현재 따라가는 카드 키(pid 또는 hp:place)
let _newsActivePid=null;       // 활성 링 대상 게시물(핫플 카드면 null)
let _newsScrollRAF=0;

// 소식 탭 진입
function enterNewsTab(){
  updateBellBadge();
  _newsInited=true;
  renderNewsFeed();   // 소식 탭 진입 시 항상 새로 렌더(innerHTML 초기화 포함 → 중복 없음). 재진입 시 게시물 누락 방지.
  // 지도 생성 + 레이아웃 확정(섹션이 막 보였을 수 있어 relayout 후 초점 이동)
  setTimeout(()=>{
    initNewsMap();
    // 소식 진입 시 전국 뷰 유지(첫 글로 자동 이동하지 않음). relayout 후 영역 기준으로 다시 그린다.
    setTimeout(()=>{ if(newsMapObj){ newsMapObj.relayout(); refreshNewsMapPins(true); } },220);
  },80);
}

// ── 피드 데이터 ──
// 팔로우한 사람들의 글(위치 무관 전국) 최신순
function _newsFollowedPosts(){
  const now=Date.now();
  return S.visiblePosts()
    .filter(p=> !p.area && p.uid!==ME.id && _uprofFollowed.has(p.uid) && !(p.kind==='moment' && (now-p.ts)>DAY))
    .sort((a,b)=>b.ts-a.ts);
}
// 점수(12-19 사용자 결정) — 핀과 모먼트는 따로 센다. 모먼트엔 저장 버튼이 없어서 저장 수를 같이 세면 모먼트가 늘 밀리기 때문.
//  핀 = 좋아요 1 + 댓글 2 + 저장 3 / 모먼트 = 좋아요 1 + 댓글 2. 체크인한 글(p.here)은 1.5배(그 자리에서 올린 믿을 만한 글).
//  순위는 같은 종류끼리 매기고, _feedArrange가 두 줄을 섞어 보여준다.
const _postSaves=p=>(p.saves||0)+((typeof savedPosts==='function' && savedPosts().some(s=>s.pid===p.id))?1:0);
const _newsScore=p=>(p.likes||0)+((p.cmts&&p.cmts.length)||0)*2+(p.kind==='moment'?0:_postSaves(p)*3);
const _ckBonus=p=>p.here?1.5:1;
// '뜨는 정도' = (1 + 반응 점수) × 시간 감쇠. halfDays일마다 절반으로 줄어든다.
//  • 핫(3일): 지금 반응이 몰리는 글이 위로, 오래된 글은 빠르게 내려간다.
//  • 인기 명소(30일): 오래 쌓인 인기글이 위에 있되, 아주 오래된 글만 계속 앞자리를 차지하지 않게 한다. 반응 0인 새 글도 완전히 묻히지 않는다.
const _decayRank=(p,halfDays)=>(1+_newsScore(p))*_ckBonus(p)*Math.pow(0.5,Math.max(0,Date.now()-p.ts)/(halfDays*DAY));
// ── 보여주는 순서 다듬기(12-19 사용자 결정) ──
//  ① 사진 있는 글 먼저 ② 그 안에서 이미 본 글은 뒤로 ③ (mix) 핀 줄과 모먼트 줄을 각자 순위대로 두고, 다음에 어느 쪽을 꺼낼지는
//  남은 수에 비례해 무작위. 무작위는 _feedMixSeed로 정해져서 좋아요 등으로 다시 그려도 그대로고, 새로고침·앱을 다시 열 때만 바뀐다.
//  '본 글'도 새로고침 때 찍어 둔 것(_seenSnap)으로 판단한다 — 보는 도중에 글이 아래로 튀지 않게.
let _seenSnap=null;
function _seenLoad(){ const o=S.g('seenPosts',{}); const lim=Date.now()-7*DAY; Object.keys(o).forEach(k=>{ if(o[k]<lim) delete o[k]; }); return o; }
function _seenTake(){ _seenSnap=new Set(Object.keys(_seenLoad())); }
function _feedArrange(list, salt, mix){
  if(!_seenSnap) _seenTake();
  let x=((_feedMixSeed||1) ^ [...String(salt||'')].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7))>>>0 || 1;
  const rnd=()=>{ x^=x<<13; x>>>=0; x^=x>>>17; x^=x<<5; x>>>=0; return x/4294967296; };
  const mixK=a=>{
    if(!mix) return a;
    // 모먼트는 점수 없이 무작위(12-19 사용자 결정) — 반응이 쌓일 시간이 없어서 점수로 세우면 먼저 올린 것만 위에 남는다.
    //  단 새 모먼트일수록 앞에 올 확률이 높다(무게 = 남은 시간 비율 + 0.25, 곧 사라질 것도 아주 묻히지는 않음).
    const P=a.filter(p=>p.kind!=='moment'), out=[];
    const M=a.filter(p=>p.kind==='moment').map(p=>{ const w=Math.max(0,1-(Date.now()-p.ts)/DAY)+0.25; return {p,k:Math.pow(rnd()||1e-9,1/w)}; })
      .sort((u,v)=>v.k-u.k).map(o=>o.p);
    while(P.length||M.length) out.push((rnd()*(P.length+M.length)<P.length ? P : M).shift() || (P.length?P:M).shift());
    return out;
  };
  const ph=p=>_postImgs(p).length>0, seen=p=>_seenSnap.has(String(p.id));
  const part=a=>mixK(a.filter(p=>!seen(p))).concat(mixK(a.filter(seen)));
  return part(list.filter(ph)).concat(part(list.filter(p=>!ph(p))));
}
// 무작위 순서(12-22 사용자 결정: '반경 안 인기 글은 그 안에서 랜덤'). 새로고침마다 바뀌고 다시 그려도 그대로, 이미 본 글은 뒤로.
function _feedRandom(list, salt){
  if(!_seenSnap) _seenTake();
  const seen=p=>_seenSnap.has(String(p.id));
  return _seedShuffle(list.filter(p=>!seen(p)),salt).concat(_seedShuffle(list.filter(seen),salt+'s'));
}
// 본 글 기록: 피드 카드가 화면에 60% 넘게 1초 이상 보이면 '본 글'(기기에 7일 기억, 'seenPosts')
let _seenIO=null;
function _seenWatch(root){
  if(!('IntersectionObserver' in window) || !root) return;
  if(!_seenIO) _seenIO=new IntersectionObserver(es=>es.forEach(e=>{
    const el=e.target;
    if(e.isIntersecting){ el._seenT=setTimeout(()=>{ const id=el.dataset.pid||el.id.replace(/^pc-/,''); if(!id) return;
        const o=_seenLoad(); o[id]=Date.now(); const ks=Object.keys(o); if(ks.length>600) ks.sort((a,b)=>o[a]-o[b]).slice(0,ks.length-600).forEach(k=>delete o[k]);
        S.s('seenPosts',o); _seenIO.unobserve(el); },1000); }
    else clearTimeout(el._seenT);
  }),{threshold:0.6});
  root.querySelectorAll('.post-card').forEach(el=>_seenIO.observe(el));
}
// 전국 인기 개별 게시물(친구 글·핫플 묶음에 든 글 제외)
function _hotPosts(excludeIds, keepFn){
  const now=Date.now();
  return S.visiblePosts()
    .filter(p=> !p.area && p.uid!==ME.id
      && !(p.kind==='moment' && (now-p.ts)>DAY)
      && !(excludeIds&&excludeIds.has(p.id))
      && _validLatLng(p.lat,p.lng)
      && (!keepFn || keepFn(p)))
    .sort((a,b)=>(1+_newsScore(b))*_ckBonus(b)-(1+_newsScore(a))*_ckBonus(a)||b.ts-a.ts);   // 자르기는 섞은 뒤(renderNewsFeed) — 모먼트가 점수로 미리 걸러지지 않게
}
// ── 집은 명소가 아니다(12-29 17:37 사용자) ── 사는 곳이 드러나지 않게, 아파트·빌라·오피스텔·기숙사와 주소로 올린 글은 ⭐로 묶지 않는다.
//  이름으로 먼저 보고(○○아파트), 이름만으로 모르는 곳(부평금호타운)은 카카오에 장소 종류를 한 번 물어 기기에 적어 둔다.
//  날마다 다니는 곳(회사·관공서, 초중고·유치원·학원·도장, 병원·약국, 은행, 편의점, 역·터미널)도 명소가 아니다(12-29 20:50 사용자) — 일부러 찾아가는 곳이 아닌데 매일 오는 사람이 많아 금방 4명을 넘는다. 대학교는 둔다.
//  _plKind: 'home'=집 / 'daily'=날마다 다니는 곳 / 'ok'=명소가 될 수 있음 / null=아직 모름(모르는 동안엔 띄우지 않는다 — 집을 잠깐이라도 띄우는 것보다 낫다)
const _DAILY_CAT=/^서비스,산업(?!.*(주류제조|체험))|^사회,공공기관|유아교육|학교 > (초등학교|중학교|고등학교)|^교육,학문 > 학원|무예|^의료,건강|^금융,보험|편의점|지하철,전철|기차역|터미널|정류장|입출구|주차장|주유소|충전소/;
const _catKind=c=>_HOME_CAT.test(c||'')?'home':_DAILY_CAT.test(c||'')?'daily':'ok';
const _HOME_CAT=/주거시설|기숙사|고시원|원룸|하숙/, _HOME_NM=/(아파트|오피스텔|주공|기숙사|고시원|고시텔)(\s*\d+\s*(단지|차))?$|\d{3,4}동$/;
const _homeQ=[], _homeAsked=new Set(); let _homeBusy=false;
function _isHomePlace(...a){ const k=_plKind(...a); return k===null?null:k==='home'; }
function _plKind(name, placeId, lat, lng, demo){
  const nm=(name||'').trim();
  if(_isAddrName(nm) || _HOME_NM.test(nm)) return 'home';
  if(demo) return 'ok';                                   // 데모 장소는 카카오에 없는 지어낸 이름
  const key=placeId?'p'+placeId:'n'+_nmKey(nm)+'|'+(+lat).toFixed(2)+','+(+lng).toFixed(2), v=S.g('plKind',{})[key];
  if(v) return v;
  if(!_homeAsked.has(key)){ _homeAsked.add(key); _homeQ.push({key,nm,placeId,lat,lng}); _homeAsk(); }
  return null;
}
function _homeAsk(){
  if(_homeBusy || !_homeQ.length) return;
  if(!(window.kakao&&kakao.maps&&kakao.maps.services&&kakao.maps.services.Places)){ setTimeout(_homeAsk,1500); return; }
  const q=_homeQ.shift(); _homeBusy=true; let done=false;
  const next=()=>{ if(done) return; done=true; _homeBusy=false; setTimeout(_homeAsk,60); };
  setTimeout(next,6000);
  try{ new kakao.maps.services.Places().keywordSearch(q.nm,(d,st)=>{ const T=kakao.maps.services.Status;
    if(st===T.OK && d){
      const near=x=>dist(+x.y,+x.x,+q.lat,+q.lng)<=1500, same=x=>_nmKey(x.place_name)===_nmKey(q.nm);
      const hit=(q.placeId&&d.find(x=>String(x.id)===String(q.placeId))) || d.find(x=>same(x)&&near(x)&&_HOME_CAT.test(x.category_name||'')) || d.find(x=>same(x)&&near(x));
      if(hit){ const m=S.g('plKind',{}), ks=Object.keys(m); if(ks.length>400) ks.slice(0,100).forEach(k=>delete m[k]); m[q.key]=_catKind(hit.category_name); S.s('plKind',m); try{ _hotMemo.sig=null; _trendCache.sig=null; }catch(e){} }
    }
    next(); },{location:new kakao.maps.LatLng(+q.lat,+q.lng), radius:2000}); }catch(e){ next(); }
}
// 사람들 글이 쌓인 장소(⭐ 인기 명소) — 서로 다른 사람 HOT_PPL명 이상이 글을 남긴 곳(12-29 사용자 — 글 수로 세면 한 사람이 네 번 써도 명소가 됐다). 집과 날마다 다니는 곳은 뺀다.
const HOT_PPL=4;
function _computeHotPlaces(){
  const now=Date.now(), groups={};
  // place_id 기준으로 같은 장소를 하나로 묶는다(이름이 조금 달라도 동일 장소로 인식).
  //   • place_id가 있으면 place_id로 묶음, 없는 옛날 데이터는 이름으로 묶음(하위 호환).
  //   • 게시물·체크인에서 place_id→대표이름, 이름→place_id 매핑을 학습해:
  //     - 같은 place_id의 서로 다른 이름을 하나의 대표 이름으로 통일
  //     - place_id 없는 옛 게시물이라도 이름이 place_id 있는 장소와 같으면 그 묶음에 합류
  const pidName={}, nameToPid={};
  const learn=(o)=>{
    if(!o || !o.placeId) return;
    const nm=(o.place||'').trim(); if(!nm) return;
    if(!pidName[o.placeId]) pidName[o.placeId]=nm;
    if(!nameToPid[nm]) nameToPid[nm]=o.placeId;
  };
  S.posts().forEach(learn);
  S.g('checkins',[]).forEach(learn);   // 체크인의 place_id도 장소 식별에 활용

  S.visiblePosts().forEach(p=>{        // 차단한 사용자 글은 핫플 집계에서도 제외
    if(p.area || !_validLatLng(p.lat,p.lng)) return;
    if(p.kind==='moment' && (now-p.ts)>DAY) return;
    const nm0=(p.place||'').trim();
    // place_id 우선. 없으면 이름이 place_id 있는 장소와 일치할 때 그 place_id로 합류, 그래도 없으면 이름 기준.
    let pid=p.placeId || (nm0 && nameToPid[nm0]) || null;
    let key, name;
    if(pid){ key='pid:'+pid; name=pidName[pid]||nm0||'이름 없는 장소'; }
    else { if(!nm0) return; key='nm:'+nm0; name=nm0; }
    (groups[key]||(groups[key]={name, posts:[]})).posts.push(p);
  });
  const list=Object.keys(groups).map(k=>{
    const ps=groups[k].posts;
    ps.sort((a,b)=>_decayRank(b,30)-_decayRank(a,30)||b.ts-a.ts);
    const lat=ps.reduce((s,p)=>s+p.lat,0)/ps.length;
    const lng=ps.reduce((s,p)=>s+p.lng,0)/ps.length;
    return {key:k, name:groups[k].name, lat, lng, count:ps.length, ppl:new Set(ps.map(p=>p.uid)).size, posts:ps};
  }).filter(g=>g.ppl>=HOT_PPL && _plKind(g.name, g.key.startsWith('pid:')?g.key.slice(4):null, g.lat, g.lng, g.posts.every(_isDemoPost))==='ok').sort((a,b)=>b.ppl-a.ppl||b.count-a.count);
  // 캐시 갱신 — 인기 명소(pid:/nm:) 항목만 교체. 핫플레이스(hot:) 항목은 _computeTrending이 관리.
  Object.keys(_hotPlaceCache).forEach(k=>{ if(!k.startsWith('hot:')&&!k.startsWith('fest:')&&!k.startsWith('t100:')) delete _hotPlaceCache[k]; });
  list.forEach(g=>_hotPlaceCache[g.key]=g);
  return list;
}

// ── 핫플레이스(Trending 🔥) = 범위 개념 ── SVG 스펙:
//   "게시물 하나의 개념보다는 범위의 개념. 반경 1km 안에서 50개 이상 또는 평소 대비 게시물이 급증하면 핫 플레이스 범위로 지정.
//    활동은 핀이나 모먼트, 체크인 등 최근 일주일 이내 몇 개 증가했는지 숫자로."
//   구현: 최근 14일 게시물을 1km 반경으로 탐욕 군집 → 최근 7일 활동(글+체크인) vs 그 전 7일. 급증(또는 전주 0)인 상위 3곳.
//   고정 임계치 대신 상대 기준(보이는 것 중 상위) — 0/1/1000 모두 안 깨지게.
//   (12-29 사용자: '갑자기 그날 게시물이 많아지는 곳 아니었나') 오늘(24시간) 글이 평소보다 확 늘어난 곳(today)이 먼저, 그런 곳이 모자랄 때만 최근 7일 급증.
//    오늘 = 글 3개 이상 + 두 사람 이상(한 사람이 몰아 올린 것은 빼려고) + 그 전 7일 하루 평균의 3배 이상.
//    오늘 수에 체크인은 세지 않는다 — 체크인은 24시간이 지나야 남에게 보이는 규칙이라, 숫자로 '지금 거기 사람이 있다'가 새면 안 된다.
const HOT_DAY_MIN=3, HOT_DAY_UP=3, HOT_DAY_PPL=2;
let _trendCache={sig:null, list:[]};
function _computeTrending(){
  const now=Date.now(), W=7*DAY;
  const posts=S.visiblePosts().filter(p=> !p.area && _validLatLng(p.lat,p.lng) && (now-p.ts)<=2*W).sort((a,b)=>b.ts-a.ts);
  const cks=S.g('checkins',[]).filter(c=>_validLatLng(c.lat,c.lng) && (now-c.ts)<=2*W);
  const sig=posts.length+'|'+(posts[0]?posts[0].id:'')+'|'+cks.length+'|'+Math.floor(now/(10*60000));
  if(_trendCache.sig===sig){ _trendCache.list.forEach(g=>_hotPlaceCache[g.key]=g); return _trendCache.list; }
  const used=new Set(), clusters=[];
  posts.forEach(seed=>{
    if(used.has(seed.id)) return;
    const members=posts.filter(p=>!used.has(p.id) && dist(seed.lat,seed.lng,p.lat,p.lng)<=HOT_RANGE_M);
    members.forEach(p=>used.add(p.id));
    const lat=members.reduce((s,p)=>s+p.lat,0)/members.length, lng=members.reduce((s,p)=>s+p.lng,0)/members.length;
    const inR=(o)=>dist(lat,lng,o.lat,o.lng)<=HOT_RANGE_M;
    const recentP=members.filter(p=>(now-p.ts)<=W), prevP=members.filter(p=>(now-p.ts)>W);
    const recentC=cks.filter(c=>(now-c.ts)<=W && inR(c)), prevC=cks.filter(c=>(now-c.ts)>W && inR(c));
    const act7=recentP.length+recentC.length, prev=prevP.length+prevC.length;
    const dayP=members.filter(p=>(now-p.ts)<=DAY), act1=dayP.length, avg1=members.filter(p=>(now-p.ts)>DAY && (now-p.ts)<=8*DAY).length/7;
    const today=act1>=HOT_DAY_MIN && act1>=avg1*HOT_DAY_UP && new Set(dayP.map(p=>p.uid)).size>=HOT_DAY_PPL;
    // 대표 이름: 글의 장소명 다수결 → 없으면 글 첫 단어(동네명이 보통 첫 단어) 다수결
    //  (12-27: 둘을 한데 세어서, 장소 이름이 갈린 범위에선 글 첫 낱말 '아이랑'이 이름이 됐다 — 장소 이름이 하나라도 있으면 장소 이름끼리만 센다)
    const cnt=f=>{ const c={}; members.forEach(p=>{ const k=f(p); if(k&&k.length<=14) c[k]=(c[k]||0)+1; }); return Object.keys(c).sort((a,b)=>c[b]-c[a]); };
    let name=''; const pls=cnt(p=>(p.place||'').trim());
    for(const n of pls.slice(0,5)){ const p=members.find(x=>(x.place||'').trim()===n), h=_isHomePlace(n,p.placeId,p.lat,p.lng,_isDemoPost(p)); if(h===false) name=n; if(h!==true) break; }   // 집 이름은 뜨는 곳 이름으로 쓰지 않는다(12-29). 아직 모르면 이름 없이 '내 주변'
    if(!pls.length) name=cnt(p=>(p.txt||'').trim().split(/\s+/)[0]||'')[0]||'';
    // 보여 줄 글 = 24시간 지난 모먼트를 뺀 것(활동 수 act7·prev는 지난 모먼트까지 세지만, 묶음·지도 핀에는 싣지 않는다 — 12-27 밤 점검)
    const shown=members.filter(p=>!(p.kind==='moment' && (now-p.ts)>DAY)).sort((a,b)=>_decayRank(b,3)-_decayRank(a,3)||b.ts-a.ts);
    clusters.push({key:'hot:'+lat.toFixed(4)+','+lng.toFixed(4), type:'hot', name, lat, lng, radius:HOT_RANGE_M, posts:shown, count:shown.length, act7, prev, delta:act7-prev, act1, today});
  });
  const list=clusters
    .filter(c=>c.posts.length>=3 && (c.today || (c.act7>=4 && (c.prev===0 || c.act7>=c.prev*1.5))))   // 오늘 급증, 또는 7일 급증·새로 생긴 활동(묶음에 넘길 글이 3개는 있어야)
    .sort((a,b)=>(b.today-a.today) || (a.today ? b.act1-a.act1 : 0) || b.act7-a.act7)   // 오늘 뜬 곳이 먼저
    .filter((c,i,a)=>!a.slice(0,i).some(o=>dist(o.lat,o.lng,c.lat,c.lng)<HOT_RANGE_M*1.5))   // 겹치는 범위는 큰 쪽 하나만(12-23 밤 점검: 바로 옆에 '요새 뜨는 곳'이 둘 나왔다)
    .slice(0,3);
  list.forEach(g=>_hotPlaceCache[g.key]=g);
  _trendCache={sig, list};
  return list;
}
// 섹션 헤더 숫자: 범위 안 게시물의 저장/공유/좋아요 합(인기 명소 — SVG "🔖10k ↗10k ♡10k")
function _groupStats(g){
  const ps=g.posts||[];
  const likes=ps.reduce((s,p)=>s+(p.likes||0),0);
  // 서버 전 프로토타입: 글에 saves/shares 집계가 없으면 좋아요 비례 추정치(데모 표시용). 백엔드 붙으면 실제 집계로 교체.
  const saves=savedPosts().filter(s=>ps.some(p=>p.id===s.pid)).length + ps.reduce((s,p)=>s+(p.saves!=null?p.saves:Math.round((p.likes||0)*0.35)),0);
  const shares=ps.reduce((s,p)=>s+(p.shares!=null?p.shares:Math.round((p.likes||0)*0.15)),0);
  return {likes, saves, shares};
}
// 섹션 DOM — type:'hot'(🔥 범위) | 'popular'(⭐ 지점). 아래 캐러셀은 그 범위 안 게시물 카드(사진 바깥 스와이프 = 다른 게시물).
// 🔥 꼬리표(12-27 낮 사용자: '처음엔 이 동네 HOT, 그다음 전국 HOT — 위에 다르게 표시'): 내가 정한 반경 안이면 `내 주변 HOT`, 홈에서 그 밖이면 `전국 HOT`, 검색 지역 화면에서는 `HOT`.
function _hotNearMe(g){ const b=(typeof FEED_LOC!=='undefined'&&FEED_LOC)||LOC; return !!(b && g && _validLatLng(g.lat,g.lng) && dist(b.lat,b.lng,g.lat,g.lng)<=RADIUS); }
// 묶음이 '실제로' 싣는 글(12-30 밤 점검): 그리는 쪽(_mkHotSection)과 '이미 실린 글'을 세는 쪽(renderNewsFeed·_feedMoreSetup)이 같은 셈을 쓴다.
//  예전엔 세는 쪽이 g.posts의 앞 8개로만 쳤다. 그리는 쪽은 24시간 지난 모먼트·감춘 글을 빼고, 앞 사진 칸에 쓴 글(3개)은 따로 치고, 사진 있는 글을 앞으로 당겨 싣기 때문에
//  낱개로 이미 나온 글이 묶음 안에 또 나올 수 있었다(검색 첫 화면에서 같은 글이 두 번 — 미뤄 둔 묶음을 나중에 그릴 때, 그 사이 견본 모먼트의 카드 그림이 생겨 차례가 바뀜).
let _secBy=null;   // 지금 글 표(한 번 그리는 동안만 쓰고 버린다)
function _secParts(g, type){
  // 계산해 둔 묶음(_hotMemo)의 글은 옛 자료일 수 있다(그 사이 견본 모먼트의 카드 그림이 생기거나 글이 고쳐짐) — 사진이 있는지로 차례가 갈리므로 늘 '지금 글'로 바꿔서 센다.
  //  그리는 쪽은 지금 글로 바꿔 끼우는데 세는 쪽은 옛 글로 세서, 서로 다른 8개를 고르고 있었다(같은 글이 두 번 나오던 진짜 까닭)
  if(!_secBy){ _secBy=new Map(S.visiblePosts().map(p=>[p.id,p])); Promise.resolve().then(()=>{ _secBy=null; }); }
  const all=(g.posts||[]).map(p=>_secBy.get(p.id)).filter(Boolean).filter(p=>!(p.kind==='moment' && (Date.now()-p.ts)>DAY) && !(g.hide&&g.hide.has(p.id)));   // hide: 지역 화면 맨 앞에 따로 놓은 글·이미 나온 글
  const cov = type==='popular' ? _popCoverPosts(g,all) : [];
  const useTour = type==='popular' && g.t100 && g.tour && g.tour.img && !cov.length;
  const hero = (type==='fest' && g.ev && g.ev.img) ? g.ev.img : (useTour ? g.tour.img : (cov.length?'app':''));
  const rest=all.filter(p=>!cov.includes(p));
  return {all, cov, useTour, hero, posts:rest.filter(p=>_postImgs(p).length).concat(rest.filter(p=>!_postImgs(p).length)).slice(0,hero?4:8)};
}
const _secUsed=(g,type)=>{ const x=_secParts(g,type); return x.cov.concat(x.posts); };   // 카드로 싣는 글 + 앞 사진 칸에 쓴 글
function _mkHotSection(g, type, home){   // home: 홈 피드에 넣는 묶음인가(🔥 꼬리표 '전국 HOT'에만 쓴다)
  // 묶음은 계산해 둔 것을 다시 쓸 때가 있어(_hotMemo) 안의 글이 옛 자료일 수 있다 — 그릴 때 지금 글로 바꿔 끼운다(12-29 점검: 새로고침해도 HOT 안 글의 하트 수가 옛 수)
  if(g.posts){ const by=new Map(S.visiblePosts().map(p=>[p.id,p])); g.posts=g.posts.map(p=>by.get(p.id)).filter(Boolean); }
  const sec=document.createElement('div');
  sec.className='hp-sec';
  sec.dataset.lat=g.lat; sec.dataset.lng=g.lng;
  if(type==='hot') sec.dataset.hot=g.key; else sec.dataset.popular=g.key;
  // 묶음에서는 사진 있는 글을 먼저(12-19 사용자 결정): 사람들은 사진을 보려고 옆으로 넘기는데, 사진 없는 글이 끼면 묶음 높이가
  //  줄었다 늘었다 해서 아래 글이 오르내린다. 사진 있는 글끼리·없는 글끼리의 순서(인기·최신)는 그대로 둔다.
  // 24시간 지난 모먼트는 묶음에 싣지 않는다(12-27 밤 점검 — 🔥 범위는 2주 치 글로 셈하는데, 그 글들을 그대로 실어서
  //  사라졌어야 할 남의 지난 모먼트가 '요새 뜨는 곳' 묶음 안에 나왔다. 견본 규칙 검사가 다른 동네에서 잡아냄)
  const _sp=_secParts(g,type), _all=_sp.all;   // hide: 지역 화면 맨 앞에 따로 놓은 글
  // 축제·100선은 관광공사 사진을 맨 앞에 두고(글이 있어도) 그 뒤에 글 4개까지, 끝에 [홈페이지 열기](12-23 사용자 결정)
  // 인기 명소 앞 사진 칸(12-24 사용자): 그 장소 글 중 하트가 많은 글의 사진 몇 장. 그 글들은 넘겨 보는 글에서 빼서 같은 사진이 두 번 안 나오게.
  //  직접 고른 명소도 사진 있는 글이 POP_APP_MIN개 쌓이면 관광공사 사진 대신 앱 글 사진으로 바뀐다(같은 규칙).
  const covPs=_sp.cov, _useTour=_sp.useTour, _heroImg=_sp.hero, posts=_sp.posts;   // 무엇을 싣는지는 _secParts 하나가 정한다(세는 쪽과 같게)
  if(posts[0]) sec.dataset.curPid=posts[0].id;
  let head;
  if(type==='hot'){
    head=`<div class="hp-sec-head">
      <span class="hp-tag hot">${(!home&&(g.near||_hotNearMe(g)||typeof _srchIsNear==='function'&&CURTAB==='search'&&_srchIsNear()))?'내 주변 HOT':(home?'전국 HOT':'HOT')}</span>
      <span class="hp-sec-name">요새 뜨는 곳<small>반경 ${fmtR(g.radius||HOT_RANGE_M)}</small></span>
      <span class="hp-act">${g.today?'오늘':'활동'} <b>+${fmtCount(g.today?g.act1:(g.act7||g.count||0))}</b></span>
      <button class="hp-more" aria-label="게시물 더보기" onclick="homeEnterSubMode('hot','${escJs(g.key)}')">${IC_MORE}</button>
    </div>`;
  } else if(type==='fest'){
    const ev=g.ev||{};
    // 핀마크 수(12-19 사용자 결정): 인기 명소 묶음과 같은 모양(핀마크 그림 + 숫자). 축제 화면의 핀마크 숫자와 같은 값. 0이면 안 보임.
    const fGo=(_groupStats(g).saves||0)+((typeof _festIsSaved==='function'&&_festIsSaved(g))?1:0);
    head=`<div class="hp-sec-head">
      <span class="hp-tag fest">${g.near?'내 주변 축제':'FESTIVAL'}</span>
      ${ev.img?`<span class="hp-sec-name hp-sec-when">${esc(_festWhen(ev).replace(/^(D-\d+) · .*/,'$1 · 곧 시작'))}</span>`:`<span class="hp-sec-name hp-fest-nm">${esc(g.name||'축제')} <small>${esc(_festWhen(ev))}</small></span>`}
      ${(fGo&&!ev.img)?`<span class="hp-stats"><span>${IC_PM}${fmtCount(fGo)}</span></span>`:''}
      <button class="hp-more" aria-label="더보기" onclick="homeEnterSubMode('fest','${escJs(g.key)}')">${IC_MORE}</button>
    </div>`;
  } else {
    const st=_groupStats(g);
    // 100선 명소는 글이 없을 때가 많아 핀마크 수를 축제처럼 '내가 누른 것'까지 더하고, 0이면 숨긴다.
    const pmN=g.t100 ? (st.saves||0)+(_festIsSaved(g)?1:0) : st.saves;
    const hero=!!_useTour || covPs.length>0;   // 사진 있는 인기 명소도 100선처럼 앞 사진 칸 + 그 아래 버튼 줄(12-24 사용자)
    // 사진 없는 인기 명소 묶음(12-23 사용자): 이름 줄에 [공유][핀마크 n][게시물 더보기 +글 수] — '게시물 n개' 글자는 빼고 더보기 옆 +n으로
    const pmSaved=_festIsSaved(g), pmBase=st.saves||0;
    const acts=hero?'':`<span class="hp-hacts"><button class="act-btn act-share" onclick="event.stopPropagation();popShare('${escJs(g.key)}')" aria-label="공유">${IC_SHARE}</button>`
      +`<button class="act-btn bm-btn${pmSaved?' saved on':''}" data-n="${pmBase}" onclick="event.stopPropagation();popPinmark(this,'${escJs(g.key)}');this.classList.toggle('saved',this.classList.contains('on'))" aria-label="핀마크">${IC_BM}<span class="act-n">${_cntTxt(pmBase+(pmSaved?1:0))}</span></button></span>`;
    head=`<div class="hp-sec-head">
      <span class="hp-tag pop">POPULAR</span>${_mpTag(g)}
      ${hero?(g.t100?'<span class="hp-sec-name"></span>':`<span class="hp-sec-name hp-sec-when">인기 명소</span>`):`<span class="hp-sec-name">${esc(g.name||'인기 명소')}</span>`}
      ${acts}
      <button class="hp-more" aria-label="게시물 더보기" onclick="homeEnterSubMode('popular','${escJs(g.key)}')">${IC_MORE}${(!hero&&g.count)?`<span class="hp-more-n">+${fmtCount(g.count)}</span>`:''}</button>
    </div>`;
  }
  const slides=posts.map(p=>`<div class="hp-slide" data-pid="${p.id}"></div>`).join('');
  const dots=posts.map((_,i)=>`<span class="hpd${i===0?' on':''}"></span>`).join('');
  // 축제에 글이 없으면: 관광공사 대표 사진을 크게(끌림). '첫 글 쓰기' 버튼은 뺐다(12-23 사용자). 사진도 없으면 한 줄만.
  const fImg = type==='fest' && g.ev && g.ev.img;
  // 기간은 받아오기를 기다리지 않고 바로 보인다(목록 자료에 이미 있음). 장소·시간·요금은 뒤에 채운다.
  const fWhen = (type==='fest' && g.ev && g.ev.date) ? `<span class="hf-row"><b>기간</b>${esc(g.ev.date)}</span>` : '아직 글이 없어요';
  if(type==='fest' && (!posts.length || fImg)) _festHeroCss();
  let emptyRow = (type==='fest' && (!posts.length || fImg))
    ? (fImg ? `<div class="hp-fest-hero"><div class="hfh-sc" onscroll="_festHeroScroll(this)"><div class="hfh-sl"><img src="${esc(g.ev.img)}" alt="" loading="lazy" onerror="this.closest('.hp-fest-hero').classList.add('noimg')"><div class="hfh-bar"><span class="hf-wrap"><b class="hf-title">${esc(g.name||'축제')}</b><span class="hf-info">${fWhen}</span></span></div></div></div><span class="hfh-src">사진 한국관광공사</span></div>${_bunActs('fest',g)}`
            : `<div class="hp-fest-empty"><span class="hf-info">${fWhen}</span></div>`)
    : '';
  // 100선 명소에 글이 없으면: 관광공사 사진을 크게 + 위치·이용시간·쉬는 날(축제와 같은 모양, '첫 글 쓰기'는 뺌). 사진도 없으면 한 줄만.
  const tImg = _useTour;
  if(type==='popular' && g.t100 && !covPs.length && (!posts.length || tImg)){
    _festHeroCss();
    const where=g.tour&&g.tour.addr ? `<span class="hf-row"><b>위치</b>${esc(g.tour.addr.split(' ').slice(0,3).join(' '))}</span>` : '<span class="hf-row">아직 글이 없어요</span>';
    emptyRow = tImg ? `<div class="hp-fest-hero"><div class="hfh-sc" onscroll="_festHeroScroll(this)"><div class="hfh-sl"><img src="${esc(g.tour.img)}" alt="" loading="lazy" onerror="this.closest('.hp-fest-hero').classList.add('noimg')"><div class="hfh-bar"><span class="hf-wrap"><b class="hf-title">${esc(g.name||'명소')}</b><span class="hf-info">${where}</span></span></div></div></div><span class="hfh-src">사진 한국관광공사</span></div>${_bunActs('popular',g)}`
      : `<div class="hp-fest-empty"><span class="hf-info">아직 글이 없어요</span></div>`;
  }
  // 관광공사 사진이 없는 인기 명소: 글 사진들로 앞 사진 칸을 만든다(이름 크게 + 게시물 수, 그 아래 하트·공유·핀마크) — 12-24 사용자
  const pCov = covPs;
  if(pCov.length){
    _festHeroCss();
    const bar=`<div class="hfh-bar"><span class="hf-wrap"><b class="hf-title">${esc(g.name||'인기 명소')}</b><span class="hf-info"><span class="hf-row"><b>게시물</b>${fmtCount(_popAllPosts(g).length||g.count||posts.length)}개</span></span></span></div>`;   // 들어간 화면과 같은 수(_popAllPosts)
    emptyRow=`<div class="hp-fest-hero"><div class="hfh-sc" onscroll="_festHeroScroll(this)">`
      +pCov.map((p,k)=>`<div class="hfh-sl${k?' x':''}" onclick="openDetail('${p.id}')"><img src="${esc(_postImgs(p)[0])}" alt="" loading="lazy">${k?'':bar}</div>`).join('')
      +`</div></div>${_bunActs('popular',g)}`;
    setTimeout(()=>_heroGoAdd(sec, null, g.name, 'more'),0);   // 명소 끝 칸 = 게시물 더보기(12-24 사용자)
  }
  const heroSlide = (posts.length && emptyRow.indexOf('hp-fest-hero')>=0) ? `<div class="hp-slide hp-hero-slide" data-pid="">${emptyRow}</div>` : '';
  if(heroSlide){ emptyRow=''; sec.classList.add('has-hero'); }
  const nSl=posts.length+(heroSlide?1:0);
  const dotsAll=Array.from({length:nSl},(_,i)=>`<span class="hpd${i===0?' on':''}"></span>`).join('');
  sec.innerHTML=head+emptyRow+(posts.length?`<div class="hp-cards-wrap"><div class="hp-cards" onscroll="_hpCardsScroll(this)">${heroSlide}${slides}</div>${nSl>1?`<button class="pc-imgs-nav prev" onclick="_hpCardsNav(this,-1,event)" aria-label="이전">‹</button><button class="pc-imgs-nav next" onclick="_hpCardsNav(this,1,event)" aria-label="다음">›</button>`:''}</div>`:'')+`${nSl>1?`<div class="hp-dots">${dotsAll}</div>`:''}`;
  if(pCov.length>1){ const sc=sec.querySelector('.hfh-sc'); if(sc) setTimeout(()=>_festHeroDots(sc),0); }
  // 글이 없는 축제: '아직 글이 없어요' 자리에 장소·시간·요금 세 줄(관광공사 자료)을 채운다. 못 받으면 원래 글자 그대로.
  if(type==='fest' && (!posts.length || fImg) && g.ev && g.ev.contentid){
    _festIntro(g.ev.contentid).then(d=>{
      const box=sec.querySelector('.hf-info'); if(!box || !d) return;
      const rows=[['기간',g.ev.date],['장소',d.place],['시간',d.time],['요금',d.fee]].filter(r=>r[1]);
      if(rows.length) box.innerHTML=rows.map(r=>`<span class="hf-row"><b>${r[0]}</b>${esc(r[1])}</span>`).join('');
    }).catch(()=>{});
    // 사진 더 보기: 관광공사가 축제마다 올려 둔 사진(포스터 포함)을 대표 사진 뒤에 붙여 옆으로 넘겨 본다.
    if(fImg) _festImages(g.ev.contentid).then(list=>{
      const sc=sec.querySelector('.hfh-sc'); if(!sc || !list || !list.length) return;
      const key=u=>String(u||'').replace(/^https?:/,'').split('/').pop();
      const more=list.filter(im=>key(im.u)!==key(g.ev.img)).slice(0,5); if(!more.length) return;
      _festHeroCss();
      sc.insertAdjacentHTML('beforeend', more.map(im=>`<div class="hfh-sl x${im.poster?' poster':''}"><img src="${esc(im.u)}" alt="" loading="lazy" onerror="const h=this.closest('.hfh-sc');this.parentElement.remove();_festHeroDots(h)"></div>`).join(''));
      _festHeroDots(sc);
    }).catch(()=>{}).finally(()=>_heroGoAdd(sec, g.ev.contentid, g.name));
  }
  if(tImg && g.tour.cid){
    _spotIntro(g.tour.cid, g.tour.tid).then(d=>{
      const box=sec.querySelector('.hf-info'); if(!box || !d) return;
      const rows=[['위치',g.tour.addr?g.tour.addr.split(' ').slice(0,3).join(' '):''],['시간',d.hours],['쉬는 날',d.rest]].filter(r=>r[1]);
      if(rows.length) box.innerHTML=rows.map(r=>`<span class="hf-row"><b>${r[0]}</b>${esc(r[1].slice(0,60))}</span>`).join('');
    }).catch(()=>{});
    _festImages(g.tour.cid).then(list=>{
      const sc=sec.querySelector('.hfh-sc'); if(!sc || !list || !list.length) return;
      const key=u=>String(u||'').replace(/^https?:/,'').split('/').pop();
      const more=list.filter(im=>key(im.u)!==key(g.tour.img)).slice(0,5); if(!more.length) return;
      sc.insertAdjacentHTML('beforeend', more.map(im=>`<div class="hfh-sl x${im.poster?' poster':''}"><img src="${esc(im.u)}" alt="" loading="lazy" onerror="const h=this.closest('.hfh-sc');this.parentElement.remove();_festHeroDots(h)"></div>`).join(''));
      _festHeroDots(sc);
    }).catch(()=>{}).finally(()=>_heroGoAdd(sec, null, g.name, 'more'));
  }
  // 관광공사 사진을 누르면 [더보기]와 같은 화면(1-2 사용자 시험 — 사진을 눌러도 아무 일이 없어 '자세히'를 못 찾았다). 앱 글 사진 칸은 그 글이 열리는 그대로
  if(fImg||tImg){ const h=sec.querySelector('.hp-fest-hero'); if(h) h.addEventListener('click',e=>{ if(e.target.closest('button,a,[onclick]')) return; const b=sec.querySelector('.hp-more'); if(b) b.click(); }); }
  // 카드는 DOM 노드라 슬롯에 끼운다. 캐러셀 안 카드의 data-lat은 섹션 대표가 되도록 제거(스크롤 스파이 혼동 방지).
  sec.querySelectorAll('.hp-slide:not(.hp-hero-slide)').forEach((sl,i)=>{
    const card=mkCard(posts[i]); delete card.dataset.lat; delete card.dataset.lng;
    sl.appendChild(card);
  });
  // 묶음 높이는 지금 보이는 글에 맞춘다(키 큰 글에 맞춰 늘어나 짧은 글 아래가 비던 것, 12-17)
  setTimeout(()=>{ const sc=sec.querySelector('.hp-cards'); if(sc) _hpFitH(sc); },0);
  return sec;
}
// 묶음 한 칸의 높이. 축제·100선 사진 칸은 사진 + 그 아래 버튼 줄까지(12-23 고장 수정: 사진 높이만 재서 버튼 줄이 잘려 안 보였다)
function _hpSlideH(sl){
  return sl.classList.contains('hp-hero-slide') ? [...sl.children].reduce((n,c)=>n+c.offsetHeight,0)
    : (sl.firstElementChild ? sl.firstElementChild.offsetHeight : sl.offsetHeight);
}
function _hpFitH(sc, i){
  _hpWatch(sc);
  if(i==null){ const w=sc.clientWidth||1; i=Math.max(0,Math.min(sc.children.length-1,Math.round(sc.scrollLeft/w))); }
  if(!sc.children[i]) return;
  // 묶음 안 사진 없는 글은 글 칸을 '사진 한 장 + 첫 줄' 높이만큼 잡아 버튼 줄이 사진 글과 같은 자리에 오게(12-25 사용자 — 버튼이 글 바로 밑에 붙고 아래가 텅 비어 이질적이었다)
  //  (12-27 사용자: 묶음 높이가 지금 글을 따라가게 바뀌어 이 빈 칸은 없앴다)
  [...sc.children].forEach(sl=>{ const b=sl.querySelector('.pc-body.clampsq'); if(b && b.style.minHeight) b.style.minHeight=''; });
  // 사진 글끼리도 사진·버튼 자리를 맞춘다(12-25 점검): 글 줄이 없는 사진 글(모먼트 등)은 글 한 줄만큼 사진이 위에 붙어 있어, 옆으로 넘길 때 사진·버튼 줄이 위아래로 움직였다.
  //  같은 묶음에 글 줄이 있는 사진 글이 있을 때만 그 한 줄만큼 이름 줄 아래를 비운다(모두 글 줄이 없으면 비우지 않는다). 펼친 글은 셈에서 뺀다.
  const ph=[...sc.children].map(sl=>sl.classList.contains('hp-hero-slide')?null:sl.firstElementChild).filter(c=>c && c.classList.contains('post-card') && c.querySelector('.pc-img'));
  if(ph.length){
    const pad=c=>parseFloat(c.style.getPropertyValue('--hp-pad'))||0, nat=c=>c.offsetHeight-pad(c), open=c=>!!c.querySelector('.pc-less');
    const top=Math.max(0,...ph.filter(c=>!open(c)).map(nat));
    ph.forEach(c=>{ const d=open(c)?0:top-nat(c), v=(d>0.5 && d<=40)?Math.round(d)+'px':'';
      if((c.style.getPropertyValue('--hp-pad')||'')!==v){ if(v) c.style.setProperty('--hp-pad',v); else c.style.removeProperty('--hp-pad'); } });
  }
  // 맨 앞 사진 칸(관광공사·앱 사진)의 아래 끝도 글 칸과 맞춘다(12-27 사용자 — 앞 칸은 이름 줄·글 줄이 없어 사진과 버튼 줄이 글 칸보다 위에서 끝났다):
  //  앞 칸 사진을 그만큼 아래로 늘려, 옆으로 넘겨도 버튼 줄이 같은 높이에 있게. 펼친 글은 셈에서 뺀다.
  { const hs=sc.querySelector(':scope > .hp-hero-slide'), hero=hs&&hs.querySelector('.hp-fest-hero');
    if(hero){
      const cards=[...sc.children].map(sl=>sl.classList.contains('hp-hero-slide')?null:sl.firstElementChild).filter(c=>c && c.classList.contains('post-card') && !c.querySelector('.pc-less'));
      const target=Math.max(0,...cards.map(c=>c.offsetHeight)), rest=[...hs.children].reduce((n,c)=>n+(c===hero?0:c.offsetHeight),0), nat=hs.clientWidth||0;
      const d=target-rest-nat, v=(nat>0 && d>0.5 && d<=nat*0.75)?Math.round(nat+d)+'px':'';   // 4:5로 올린 글이 섞인 묶음도 맞춘다(그 글이 가장 길다) — 터무니없는 값만 거른다
      if((hero.style.height||'')!==v) hero.style.height=v;
      // 높이만 늘린다 — 폭은 칸 폭 그대로(12-27 밤 점검: 사진 칸이 정사각형 비율(css)을 따라 폭까지 같이 늘어나 화면보다 86px 넓어졌고,
      //  그래서 사진이 왼쪽으로 치우쳐 잘리고 오른쪽 위 `사진 한국관광공사` 글자와 사진 넘김 점이 화면 밖으로 나가 있었다)
      const w=v?'100%':'', ar=v?'auto':'';
      if((hero.style.width||'')!==w) hero.style.width=w;
      if((hero.style.aspectRatio||'')!==ar) hero.style.aspectRatio=ar;
    } }
  _hpLiveH(sc);
}
// 묶음 높이 = 지금 보이는 칸의 높이(12-27 사용자 — 가장 키 큰 칸에 맞춰 고정했더니 짧은 글 아래가 텅 비었다. '비우지 말고 밑의 글로 채우고, 다음 글이 길면 밑의 글을 밀면 된다').
//  넘기는 동안엔 두 칸 높이 사이를 손가락 따라 부드럽게 바꿔, 아래 글이 한 번에 튀지 않고 따라 올라오거나 밀려 내려간다.
function _hpLiveH(sc){
  const kids=[...sc.children].filter(c=>!c.classList.contains('hfh-go')), n=kids.length; if(!n) return;   // 끝의 좁은 [더보기]·[홈페이지] 칸은 앞 칸 높이 그대로
  const w=sc.clientWidth||1, f=Math.max(0,Math.min(n-1,sc.scrollLeft/w)), a=Math.floor(f), b=Math.min(n-1,a+1);
  const ha=_hpSlideH(kids[a]), hb=_hpSlideH(kids[b]);
  const h=Math.round(ha+(hb-ha)*(f-a));
  if(h>0 && Math.abs(h-sc.offsetHeight)>0.5) sc.style.height=h+'px';
}
// 묶음 안 글의 키가 바뀌면(사진이 늦게 뜸·더보기로 펼침·접기) 묶음 높이를 저절로 다시 맞춘다
//  (12-22 고장 수정: 펼치면 아래가 잘리고, 접으면 빈 칸이 남았다 — 처음 잰 높이에 묶여 있었음)
// 묶음 안 글의 사진 줄이 끝(마지막·첫 사진)에 있을 때 한 번 넘기면 바로 다음·이전 글로(12-23 고장 수정:
//  사진이 여러 장인 글은 마지막 사진에서 두 번 넘겨야 다음 글로 갔다 — 첫 번째 넘김을 사진 줄이 먹었다).
// 묶음 안 글의 사진(또는 축제·100선 사진 줄)이 마지막 장일 때 옆으로 밀면 — 사진을 넘길 때처럼 손가락을 따라 다음 글이 바로 끌려 나온다
//  (12-23 사용자: '사진이 다 멈춘 뒤 천천히 밀거나 두 번 밀어야 넘어갔다'). 첫 장에서 반대로 밀면 이전 글.
//  안쪽 사진이 아직 마지막 장으로 미끄러지는 중이어도(빠르게 연달아 밀 때) 마지막 장으로 치고 바로 넘긴다.
//  손을 떼면 1/5 넘게 밀었거나 휙 밀었으면 다음(이전) 글로, 아니면 제자리로 — 사진 넘기기와 같은 느낌.
function _hpEdgeSwipe(sc){
  if(sc._edge) return; sc._edge=1;
  let g=null;
  const innerOf=el=>el&&el.closest?el.closest('.pc-imgs-scroll,.hfh-sc'):null;
  const snapBack=()=>{ clearTimeout(sc._snapT); sc._snapT=setTimeout(()=>{ sc.style.scrollSnapType=''; },420); };
  sc.addEventListener('touchstart',e=>{
    const t=e.touches[0], inner=innerOf(e.target);
    if(e.touches.length!==1 || !inner || !sc.contains(inner) || inner===sc){ g=null; return; }
    const iw=inner.clientWidth||1, n=Math.max(1,Math.round(inner.scrollWidth/iw)), ii=Math.round(inner.scrollLeft/iw);
    const w=sc.clientWidth||1, oi=Math.round(sc.scrollLeft/w);
    g={x:t.clientX,y:t.clientY,t0:performance.now(),inner,iw,n,atEnd:ii>=n-1,atStart:ii<=0,w,oi,on:false,dec:false,dx:0,hist:[]};
  },{passive:true});
  sc.addEventListener('touchmove',e=>{
    if(!g) return;
    const t=e.touches[0], dx=t.clientX-g.x, dy=t.clientY-g.y;
    if(!g.dec){
      if(Math.abs(dx)<4 && Math.abs(dy)<4) return;
      g.dec=true;
      const hasNext=g.oi<sc.children.length-1, hasPrev=g.oi>0;
      const go=Math.abs(dx)>Math.abs(dy) && ((dx<0 && g.atEnd && hasNext) || (dx>0 && g.atStart && hasPrev));
      if(!go){ g=null; return; }
      g.on=true;
      g.inner.style.scrollSnapType='none'; g.inner.scrollLeft = dx<0 ? (g.n-1)*g.iw : 0;   // 안쪽 사진은 끝 장에 딱 멈춰 두고
      clearTimeout(sc._snapT); sc.style.scrollSnapType='none';   // 바깥(글 줄)이 손가락을 그대로 따라오게
    }
    if(!g.on) return;
    if(e.cancelable) e.preventDefault();
    g.dx=dx; const now=performance.now(); g.hist.push([now,dx]); while(g.hist.length>2 && now-g.hist[0][0]>100) g.hist.shift();
    sc.scrollLeft=g.oi*g.w - dx;
  },{passive:false});
  const end=()=>{
    if(!g) return;
    if(g.on){
      const h=g.hist, v=h.length>1 ? (h[h.length-1][1]-h[0][1])/Math.max(1,h[h.length-1][0]-h[0][0]) : 0;   // px/ms
      let to=g.oi;
      if(g.dx<0 && (g.dx<-g.w*0.2 || v<-0.3)) to=g.oi+1;
      else if(g.dx>0 && (g.dx>g.w*0.2 || v>0.3)) to=g.oi-1;
      to=Math.max(0,Math.min(sc.children.length-1,to));
      sc.scrollTo({left:to*g.w, behavior:'smooth'});
      const inn=g.inner; setTimeout(()=>{ inn.style.scrollSnapType=''; },50);
      snapBack();
    }
    g=null;
  };
  sc.addEventListener('touchend',end,{passive:true});
  sc.addEventListener('touchcancel',end,{passive:true});
}
function _hpWatch(sc){
  _hpEdgeSwipe(sc);
  if(sc._ro || typeof ResizeObserver==='undefined') return;
  let t=null;
  sc._ro=new ResizeObserver(()=>{ clearTimeout(t); t=setTimeout(()=>{ const w=sc.clientWidth||1;
    if(!sc.children.length) return;
    _hpLiveH(sc); },30); });
  [...sc.children].forEach(sl=>{ if(sl.classList.contains('hp-hero-slide')) [...sl.children].forEach(c=>sc._ro.observe(c)); else sc._ro.observe(sl.firstElementChild||sl); });
}
// 글 없는 축제 묶음의 사진 줄(12-19 사용자 결정): 첫 장 = 대표 사진 + 기간·장소·시간·요금, 뒤 장 = 관광공사 사진 최대 5장(포스터 먼저).
//  포스터는 잘리지 않게 통째로 보여준다(관광공사 사진은 '출처 표시·변경 금지' 조건이라 사진 위에 출처를 적는다).
//  모양은 여기서 한 번 넣는다(축제 대화 담당 — css/app.css 는 디자인 대화 파일이라 건드리지 않음).
function _festHeroCss(){
  if(document.getElementById('festHeroCss')) return;
  const st=document.createElement('style'); st.id='festHeroCss';
  st.textContent='.hfh-sc{display:flex;height:100%;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch}.hfh-sc::-webkit-scrollbar{display:none}'
    +'.hfh-sl{position:relative;flex:0 0 100%;min-width:0;height:100%;scroll-snap-align:start}'
    +'.hfh-sl.poster{background:#111}.hp-fest-hero .hfh-sl.poster img{object-fit:contain}'
    +'.hfh-src{position:absolute;top:8px;right:10px;font-size:10px;color:#fff;opacity:.85;text-shadow:0 1px 3px rgba(0,0,0,.7);pointer-events:none}'
    +'.hp-fest-hero.noimg .hfh-src{display:none}';
  document.head.appendChild(st);
}
// 사진을 다 넘긴 뒤 한 번 더 넘기면 좁은 검은 칸(.hfh-go)이 보이고, 그 안의 [홈페이지 열기] 버튼을 누르면 홈페이지가 새 창으로
//  (12-23 사용자 결정 — 넘기기만으로는 열지 않는다). 마지막 사진 오른쪽 끝에 작은 '›' 표시. 홈페이지가 없으면 아무것도 붙이지 않는다.
//  관광공사 자료에 홈페이지가 없거나 못 받아 오면 같은 칸에 [검색해 보기](네이버에서 그 이름 검색)를 둔다(12-23 — 아차산 해맞이축제처럼 홈페이지가 비어 있는 곳).
function _heroGoAdd(sec, cid, name, mode){
  if(!sec) return;
  // 글이 있는 묶음이면 끝 칸은 글 뒤(묶음 줄 맨 끝), 글이 없으면 사진 줄 맨 끝
  const sc=sec.querySelector('.hp-cards')||sec.querySelector('.hfh-sc'); if(!sc || sc._go) return;
  const put=(url,label)=>{
    if(sc._go) return;
    sc._go=url;
    _heroGoCss();
    sc.insertAdjacentHTML('beforeend',`<div class="hfh-go"><button class="hfh-go-btn" onclick="event.stopPropagation();_heroGoOpen(this.closest('.hfh-sc,.hp-cards'))">${label}</button></div>`);
    if(sc.classList.contains('hfh-sc')) _festHeroDots(sc); else _heroGoMark(sc);
  };
  if(mode==='more'){ put('more','게시물<br>더보기'); return; }   // 명소: 넘겨 본 뒤 그 장소 글 전체로(12-24 사용자 — '명소는 게시물 더보기, 축제는 홈페이지')
  // 글자는 늘 '홈페이지 열기'(12-27 사용자 — 축제마다 [홈페이지 열기]·[검색해 보기]로 달라 헷갈렸다). 관광공사 자료에 홈페이지가 없으면 '이름 홈페이지'로 네이버 검색을 연다.
  const search=()=>{ if(name) put('https://search.naver.com/search.naver?query='+encodeURIComponent(name+' 홈페이지'),'홈페이지<br>열기'); };
  if(!cid || typeof fetchEventLinks!=='function'){ search(); return; }
  fetchEventLinks(cid).then(urls=>{
    const u=(urls||[]).find(x=>/^https?:\/\//.test(x));
    if(u) put(u.replace(/^http:/,'https:'),'홈페이지<br>열기'); else search();
  }).catch(search);
}
function _heroGoMark(sc){
  sc.querySelectorAll('.hfh-next').forEach(e=>e.remove());
  const go=sc.querySelector('.hfh-go'), last=go&&go.previousElementSibling; if(!last) return;
  last.insertAdjacentHTML('beforeend','<span class="hfh-next" aria-label="넘기면 더 보기">›</span>');
}
function _heroGoOpen(sc){
  if(!sc || !sc._go) return;
  if(sc._go==='more'){ const b=sc.closest('.hp-sec')&&sc.closest('.hp-sec').querySelector('.hp-more'); if(b) b.click(); return; }
  window.open(sc._go,'_blank','noopener');
}
function _heroGoCss(){
  if(document.getElementById('heroGoCss')) return;
  const st=document.createElement('style'); st.id='heroGoCss';
  st.textContent='.hfh-go{flex:0 0 22%;min-width:0;height:100%;scroll-snap-align:end;display:flex;align-items:center;justify-content:center;background:#fff;color:#111;font-size:13px;font-weight:700;text-align:center;line-height:1.35}'
    +'.hp-cards>.hfh-go{flex:0 0 22%;align-self:stretch;height:auto}.hp-slide{position:relative}'
    +'.hp-hero-slide .hp-fest-hero{position:relative}.hp-hero-slide .hp-dots.fh{position:absolute;left:0;right:0;bottom:10px;margin:0;z-index:2;pointer-events:none}.hp-hero-slide .hp-dots.fh .hpd{background:rgba(255,255,255,.5)}.hp-hero-slide .hp-dots.fh .hpd.on{background:#fff}.hp-cards .hfh-sc{overscroll-behavior-x:contain}'
    +'.hfh-go-btn{border:1.5px solid #111;background:#fff;color:#111;font:inherit;font-size:13px;font-weight:700;line-height:1.35;border-radius:12px;padding:8px 8px;cursor:pointer}'
    +'.hfh-next{position:absolute;right:8px;top:42%;transform:translateY(-50%);width:28px;height:28px;border-radius:50%;background:rgba(0,0,0,.45);color:#fff;font-size:20px;line-height:26px;text-align:center;font-weight:700;pointer-events:none;z-index:2}';
  document.head.appendChild(st);
}
function _festHeroDots(el){
  const hero=el.closest ? el.closest('.hp-fest-hero') : null, sec=hero&&hero.closest('.hp-sec,.sub-hero'); if(!sec) return;
  const sc=hero.querySelector('.hfh-sc'), n=sc?sc.querySelectorAll('.hfh-sl').length:0;
  if(sc && sc._go) _heroGoMark(sc);
  _heroGoCss();
  let dots=sec.querySelector('.hp-dots.fh');
  if(n<2){ if(dots) dots.remove(); return; }
  if(!dots){ dots=document.createElement('div'); dots.className='hp-dots fh'; if(hero.closest('.hp-hero-slide,.sub-hero')) hero.appendChild(dots); else hero.insertAdjacentElement('afterend',dots); }
  dots.innerHTML=Array.from({length:n},(_,i)=>`<span class="hpd${i===0?' on':''}"></span>`).join('');
  _festHeroScroll(sc);
}
function _festHeroScroll(sc){
  const sec=sc.closest('.hp-sec,.sub-hero'); if(!sec) return;
  const n=sc.querySelectorAll('.hfh-sl').length, w=sc.clientWidth||1, i=Math.max(0,Math.min(n-1,Math.round(sc.scrollLeft/w)));
  sec.querySelectorAll('.hp-dots.fh .hpd').forEach((d,j)=>d.classList.toggle('on',j===i));
}
// 축제 사진 목록 — 한국관광공사 detailImage2. 축제마다 한 번만 받고 기기에 7일 넣어 둔다.
const _festImgMem={};
let _spotImgsP=null;
function _spotImgs(){ if(!_spotImgsP) _spotImgsP=fetch('../data/spot-imgs.json?v=2').then(r=>r.ok?r.json():{}).catch(()=>({})); return _spotImgsP; }
// 직접 고른 명소의 안내 글(시간·쉬는 날…)은 미리 받아 둔 파일에서 읽는다(12-27 낮 사용자 '응' — data/spot-intro.json, {관광공사 번호:{hours,rest,parking,tel,fee}}).
//  홈의 명소 묶음이 전국 무작위가 된 뒤로 새 명소가 뜰 때마다 관광공사에 한 번씩 물어(하루 1,000번 제한을 모두가 같이 씀) 미리 받아 넣었다.
//  파일에 없는 번호(뒤에 더한 명소)만 예전처럼 관광공사에 묻는다. 다시 받을 땐 tools/pickdata/spot_intro.py.
let _spotIntroP=null;
function _spotIntro(cid, tid){
  if(!_spotIntroP) _spotIntroP=fetch('../data/spot-intro.json?v=1').then(r=>r.ok?r.json():{}).catch(()=>({}));
  return _spotIntroP.then(m=>{ const d=m && m[String(cid)]; return d ? d : _tourIntro(cid, tid); });
}
function _isSpotId(cid){ return typeof TOUR100!=='undefined' && TOUR100.some(e=>String(e.id)===String(cid)); }
function _festImages(contentid){
  // 직접 고른 명소는 관광공사 창고 사진(화장실 같은 시설 사진이 섞임) 대신 구석구석 여행지 사진(12-24 사용자) — data/spot-imgs.json
  if(_isSpotId(contentid)) return _spotImgs().then(d=>{ const l=d[String(contentid)]; return l&&l.length ? l.map(u=>({u:'https://cdn.visitkorea.or.kr/img/call?cmd=VIEW&id='+u, poster:0})).slice(0,8) : _festImagesApi(contentid); });
  return _festImagesApi(contentid);
}
function _festImagesApi(contentid){
  if(!contentid || typeof FESTIVAL_API_KEY==='undefined' || !FESTIVAL_API_KEY) return Promise.resolve([]);
  if(_festImgMem[contentid]) return _festImgMem[contentid];
  const store=S.g('festImgs',{}), c=store[contentid];
  if(c && Date.now()-c.ts<7*DAY) return (_festImgMem[contentid]=Promise.resolve(c.list||[]));
  const p=fetch('https://apis.data.go.kr/B551011/KorService2/detailImage2?'+new URLSearchParams({serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot', _type:'json', contentId:String(contentid), imageYN:'Y', numOfRows:'20', pageNo:'1'}))
    .then(r=>r.json()).then(j=>{
      let it=j&&j.response&&j.response.body&&j.response.body.items; it=it?(it.item||it):[]; if(!Array.isArray(it)) it=it?[it]:[];
      const list=it.map(x=>({u:String(x.originimgurl||x.smallimageurl||'').trim().replace(/^http:/,'https:'), poster:/포스터|리플렛|리플릿|팜플렛|팸플릿|안내도|일정|배치도/.test(String(x.imgname||''))?1:0}))
        .filter(x=>/^https:\/\//.test(x.u)).sort((a,b)=>b.poster-a.poster).slice(0,8);
      const st=S.g('festImgs',{}); Object.keys(st).forEach(k=>{ if(Date.now()-(st[k].ts||0)>7*DAY) delete st[k]; });
      st[contentid]={ts:Date.now(), list}; S.s('festImgs',st);
      return list;
    }).catch(()=>{ delete _festImgMem[contentid]; return []; });
  return (_festImgMem[contentid]=p);
}
// 축제 한눈에 정보(장소·시간·요금) — 한국관광공사 detailIntro2. 축제마다 한 번만 받고 기기에 7일 넣어 둔다(하루 호출 횟수 제한 때문).
const _festIntroMem={};
function _festIntro(contentid){
  if(!contentid || typeof FESTIVAL_API_KEY==='undefined' || !FESTIVAL_API_KEY) return Promise.resolve(null);
  if(_festIntroMem[contentid]) return _festIntroMem[contentid];
  const store=S.g('festIntro',{}), c=store[contentid];
  if(c && Date.now()-c.ts<7*DAY) return (_festIntroMem[contentid]=Promise.resolve(c));
  const clean=s=>{ const t=String(s||'').replace(/<br\s*\/?>/gi,' / ').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim(); return t.length>80?t.slice(0,79)+'…':t; };   // 잘릴 땐 '…'(12-22 점검)
  const p=fetch('https://apis.data.go.kr/B551011/KorService2/detailIntro2?'+new URLSearchParams({serviceKey:FESTIVAL_API_KEY, MobileOS:'ETC', MobileApp:'PinSpot', _type:'json', contentId:String(contentid), contentTypeId:'15'}))
    .then(r=>r.json()).then(j=>{
      let it=j&&j.response&&j.response.body&&j.response.body.items; it=it?(it.item||it):null; if(Array.isArray(it)) it=it[0];
      if(!it) return null;
      const d={place:clean(it.eventplace), time:clean(it.playtime), fee:clean(it.usetimefestival), ts:Date.now()};
      const st=S.g('festIntro',{}); Object.keys(st).forEach(k=>{ if(Date.now()-(st[k].ts||0)>7*DAY) delete st[k]; });
      st[contentid]=d; S.s('festIntro',st);
      return d;
    }).catch(()=>{ delete _festIntroMem[contentid]; return null; });
  return (_festIntroMem[contentid]=p);
}
// 캐러셀 스크롤 → 현재 카드 갱신(점 표시 + 지도의 또렷한 핀 교체)
let _hpScrollT=null;
function _hpCardsScroll(el){
  const w=el.clientWidth||1, i=Math.max(0,Math.min(el.children.length-1,Math.round(el.scrollLeft/w)));
  const sec=el.closest('.hp-sec'); if(!sec) return;
  sec.querySelectorAll('.hp-dots:not(.fh) .hpd').forEach((d,j)=>d.classList.toggle('on',j===i));
  _hpFitH(el,i);
  const slide=el.children[i]; if(!slide) return;
  if(sec.dataset.curPid===slide.dataset.pid) return;
  sec.dataset.curPid=slide.dataset.pid;
  clearTimeout(_hpScrollT);
  _hpScrollT=setTimeout(()=>{ if(_homeActive && _homeActive.g && (sec.dataset.hot===_homeActive.g.key||sec.dataset.popular===_homeActive.g.key)){ _homeActiveKey=null; _setHomeActive(_activeFromEl(sec), false); } },120);
}
// 축제 섹션 '첫 글 쓰기' — 그 축제 장소를 글 위치로(핀). 모먼트·핀은 _writeAt이 정한다.
function _festWrite(key){
  const g=_hotPlaceCache[key]; if(!g) return;
  _writeAt({lat:g.lat,lng:g.lng,name:g.name,placeId:null});
}
// 장소의 분류·주소·전화·카카오맵 주소를 카카오에서 찾아 돌려준다(없으면 좌표의 주소만)
function _placeBasicData(g, cb){
  let done=false; const guard=setTimeout(()=>render({}),5000);   // 카카오 미로딩(도메인 미등록 등)이어도 5초 뒤엔 정리
  const render=(d)=>{ if(done) return; done=true; clearTimeout(guard); cb(d||{}); };
  const pid=_hotPlaceId?_hotPlaceId(g):null;
  _whenKakao(()=>{
    try{
      if(kakao.maps && kakao.maps.services){
        const ps=new kakao.maps.services.Places();
        const done=(data)=>{ const hit=(data||[]).find(x=>pid&&x.id===pid)||(data||[])[0]; render(hit?{cat:hit.category_name&&hit.category_name.split('>').pop().trim(), addr:hit.road_address_name||hit.address_name, phone:hit.phone, url:hit.place_url}:{}); if(!hit) _coordAddr(); };
        ps.keywordSearch(g.name||'장소', (data,status)=>{ if(status===kakao.maps.services.Status.OK) done(data); else _coordAddr(); }, {location:kll(g.lat,g.lng), radius:500});
        return;
      }
    }catch(e){}
    _coordAddr();
  });
  function _coordAddr(){
    try{
      new kakao.maps.services.Geocoder().coord2Address(g.lng,g.lat,(res,status)=>{
        const a=(status===kakao.maps.services.Status.OK&&res&&res[0])?(res[0].road_address?res[0].road_address.address_name:res[0].address.address_name):null;
        render({addr:(a && typeof _ckShortAddr==='function')?_ckShortAddr(a):a});   // 시·도는 짧은 이름으로(다른 주소 줄과 같게)
      });
    }catch(e){ render({}); }
  }
}

// 전국 피드 렌더(SVG 스펙: "내 주변 최근 뜨고 있는 핀이나 모먼트, 전국 인기 있는 핀이나 모먼트, 핫 플레이스, 인기 있는 명소, 광고 등이 뜸")
//   • 위쪽: 내 주변 최근 글(반경 3km, 48h) + 친구 글 → 아래로 갈수록 전국 인기 비중↑
//   • 몇 개 내리면 핫플레이스(🔥 범위) 섹션, 그 다음 인기 명소(⭐ 지점) 섹션이 사이사이 끼어든다
// targetEl: 그릴 컨테이너. 홈에선 #feedWrap, (레거시) 소식 탭에선 #newsFeed.
function renderNewsFeed(targetEl, opts){
  const feed=targetEl||document.getElementById('newsFeed'); if(!feed) return;
  feed.innerHTML='';
  const now=Date.now();
  const RG=(opts&&opts.region)||null;     // 지역 검색 모드: 그 지역 기준 + (선택) 종류(카페·맛집) 필터
  const catKeep=RG&&RG.cat ? (p=>_postMatchesCat(p,RG.cat)) : null;
  const noSecs=!!(opts&&opts.noSecs);   // 묶음 없이 글만(검색의 '축제·행사·명소·핫플' 화면 아래에 이어 붙는 지역 피드 — 묶음은 위에서 이미 다 보여 줬다)
  // 섹션은 많이 쌓지 않는다: 🔥 hot 최대 2개 + ⭐ popular 최대 2개를 일반 글 사이사이에 끼운다(SVG: "피드 내리다 몇 개 내리면 핫 플레이스가 뜸").
  const inRegionG = g => !RG || dist(RG.lat,RG.lng,g.lat,g.lng)<=RG.radius;
  // 홈(12-27 사용자 결정으로 바뀜): ⭐ 명소·🎪 축제 묶음은 전국에서 무작위 — '내 주변 것은 검색(지역 피드)에서만 보이고 홈은 그냥 전국 랜덤'.
  //  🔥 요새 뜨는 곳도 전국에서 무작위(12-27 저녁 사용자 결정 — '홈은 전국 핫스팟, 검색은 내 주변 핫스팟'). 내 가까이(_feedNearM) 것은 홈에 아예 안 나온다 — 검색 탭이 맡는다.
  const hBase=FEED_LOC||LOC;
  const inRad=g=>!!(hBase && dist(hBase.lat,hBase.lng,g.lat,g.lng)<=RADIUS);
  const farM=_feedNearM(), isFar=g=>!hBase || dist(hBase.lat,hBase.lng,g.lat,g.lng)>farM;   // '전국' 글·핫스팟 = 내 가까이(검색의 내 주변이 맡는 거리) 밖
  const randAll=(list,salt)=>{ if(RG) return list; const a=_seedShuffle(list,salt); a.forEach(g=>{ g.inRad=false; }); return a; };   // 전국 무작위(새로고침마다 바뀜) — 글 사이에 끼울 때도 앞자리를 주지 않는다
  let popular=(catKeep||noSecs)?[]:randAll(_computeHotPlaces().filter(inRegionG),'pop').slice(0,RG?4:2);   // ⭐ 인기 명소(누적, 지점)
  const _hotFar=list=>{ if(RG) return list; return randAll(list,'hot').filter(isFar).sort((a,b)=>(b.today?1:0)-(a.today?1:0)); };   // 무작위로 섞되 오늘 뜬 곳이 먼저
  let trending=(catKeep||noSecs)?[]:_hotFar(_computeTrending().filter(inRegionG)).slice(0,RG?3:2);   // 🔥 핫플레이스(급증, 범위)
  // 🎪 축제(12-17 사용자 결정): 축제 하나 = 묶음 하나, 최대 2개를 글 사이에 떨어뜨려 넣는다.
  //   홈: 전국에서 무작위(12-27 사용자 결정). 뽑힌 축제가 마침 내 반경 안이면 꼬리표만 '내 주변 축제'.
  //   지역 피드는 그 지역 안. 종류(카페·맛집) 필터 땐 생략.
  const fBase = RG ? {lat:RG.lat,lng:RG.lng} : (FEED_LOC||LOC);
  let fests = (catKeep||(opts&&opts.noFest)) ? [] : (RG ? (RG.me ? _computeFestivals(fBase, RG.radius, {limit:5}).filter(inRegionG) : _computeFestivals(fBase, RG.radius*1.5, {name:RG.name, limit:5})) : randAll(_computeFestivals(fBase, Infinity, {limit:60}),'fest').slice(0,2));
  if(!RG||RG.me) fests.forEach(g=>{ g.near=RG?true:inRad(g); });   // 꼬리표: 반경 안(검색 첫 화면은 그 범위 안)이면 '내 주변 축제'
  // ⭐ 한국관광 100선(12-21 사용자 결정): popular 묶음 2자리 중 1자리는 근처 100선 명소에(글이 쌓인 인기 명소가 없으면 2자리 다).
  //  묶음 하나 = 장소 하나. 인기 명소·축제가 이미 있는 곳은 겹치지 않게 뺀다.
  const near=(g,list)=>list.some(o=>dist(o.lat,o.lng,g.lat,g.lng)<=Math.max(g.r||0,300));
  if(RG && !catKeep && !noSecs){
    // 지역 화면(검색 첫 화면 '내 주변'·'○○ 둘러보기'): 그 범위 안 명소를 가까운 순으로 8곳까지(쌓인 인기 명소 + 직접 고른 명소)
    const dC=g=>dist(fBase.lat,fBase.lng,g.lat,g.lng);
    popular=popular.concat(_t100Groups(fBase, 40, RG.radius, g=>near(g,popular)||near(g,fests), 0).filter(inRegionG)).sort((a,b)=>dC(a)-dC(b)).slice(0,8);
  }
  if(!RG && !noSecs){
    const t=_t100Groups(fBase, popular.length?1:2, 0, g=>near(g,popular)||near(g,fests), RADIUS);
    t.forEach(g=>{ g.inRad=false; });
    if(t.length) popular=popular.slice(0,2-t.length).concat(t);
  }
  // 같은 곳이 축제 기간에 핫·인기 조건도 채우면 축제 섹션으로만(겹침 방지)
  //  🔥 범위(반경 1km)는 그 안에 축제가 '있기만' 해서는 빼지 않는다 — 범위의 가운데가 축제 자리(300m)이거나, 범위 안 글의 절반 넘게가 축제 자리 글일 때만 같은 곳으로 본다
  //  (12-27 밤 점검 — 내 위치에서 900m 떨어진 축제 하나 때문에 내 주변 '요새 뜨는 곳' 묶음이 통째로 안 나왔다)
  const nearFest = g => fests.some(f=>{ if(dist(f.lat,f.lng,g.lat,g.lng)<=300) return true; if(!g.radius) return false;
    const ps=g.posts||[]; return ps.length>0 && ps.filter(p=>dist(f.lat,f.lng,p.lat,p.lng)<=300).length>=ps.length*0.5; });
  for(let i=popular.length-1;i>=0;i--) if(nearFest(popular[i])) popular.splice(i,1);
  for(let i=trending.length-1;i>=0;i--) if(nearFest(trending[i])) trending.splice(i,1);
  // 묶음 안 글 순서(12-19): 사진 먼저·본 글 뒤로·핀/모먼트 섞기. _mkHotSection은 이 순서 그대로 앞 8개를 싣는다.
  const _myNewId=(!RG && _myNewPost && Date.now()-_myNewPost.at<30*60000) ? _myNewPost.id : null;   // 맨 위에 따로 올리는 내 새 글은 묶음 안에 또 나오지 않게
  fests.concat(popular, trending).forEach(g=>{ g.posts=_feedArrange((g.posts||[]).filter(p=>p.id!==_myNewId), g.key, true); });
  // 한 글은 한 피드에 한 번만(12-29 점검): 가까운 축제끼리·축제와 명소처럼 글이 겹치는 묶음은 앞 묶음에만 싣는다. 뒤 묶음에서는 안 보일 뿐(g.hide) 하트·핀마크 수는 그대로.
  { const sh=new Set(), one=(g,t)=>{ g.hide=new Set((g.posts||[]).filter(p=>sh.has(p.id)).map(p=>p.id)); (g.posts||[]).filter(p=>!g.hide.has(p.id)).slice(0,8).forEach(p=>sh.add(p.id)); _secUsed(g,t).forEach(p=>sh.add(p.id)); };
    fests.forEach(g=>one(g,'fest')); popular.forEach(g=>one(g,'popular'));
    trending=trending.map(g=>{ const left=(g.posts||[]).filter(p=>!sh.has(p.id)); return left.length===(g.posts||[]).length?g:Object.assign({},g,{posts:left}); }).filter(g=>g.posts.length>=3); }
  const inSec=new Set();                          // 섹션 캐러셀에 실제로 실리는 글만 일반 글에서 중복 제외
  fests.forEach(g=>g.posts.slice(0,8).forEach(p=>inSec.add(p.id)));
  popular.forEach(g=>g.posts.slice(0,8).forEach(p=>inSec.add(p.id)));
  // 홈 피드 기본 = 내 위치 기준(반경 RADIUS 안). 다른 지역 글은 🔥핫플레이스·⭐인기명소 섹션('더보기')에서만 보인다.
  const base = RG ? {lat:RG.lat,lng:RG.lng} : (FEED_LOC || LOC);
  const rad = RG ? RG.radius : RADIUS;
  const exSet=(opts&&opts.exclude)||null;   // 지역 피드 이어 붙이기: 위에서 이미 보여 준 글은 빼기
  // 지역 피드도 범위 원 안의 글만(12-21 고장 수정: 예전엔 장소 이름에 지역 이름이 들어가도 넣어서, '서울'을 찾으면 멀리 있는 '서울숲' 글이 범위 밖인데도 나왔다)
  const inLocal = p => (!exSet || !exSet.has(p.id)) && (!base || dist(base.lat,base.lng,p.lat,p.lng)<=rad) && (!catKeep || catKeep(p));
  // 지역 화면은 맨 앞에 놓을 글 몇 개를 먼저 챙긴다(12-28): 글이 적을 땐 근처 글이 모두 🔥 묶음 안으로 들어가 버려서 게시물이 한 개도 따로 안 보였다.
  //  챙긴 글은 🔥 묶음에는 또 싣지 않고, 남은 글이 3개가 안 되는 🔥 묶음은 띄우지 않는다([더보기]로 들어간 화면에는 그 범위 글이 다 나온다).
  const localPosts=()=>S.visiblePosts().filter(p=> !p.area && _validLatLng(p.lat,p.lng) && !inSec.has(p.id)
      && !(p.kind==='moment'&&(now-p.ts)>DAY) && inLocal(p)).sort((a,b)=>RG?(_decayRank(b,14)-_decayRank(a,14)):(b.ts-a.ts)).slice(0,30);
  const lead=(RG && !catKeep && !noSecs) ? _feedArrange(localPosts(),'near',true).slice(0,RG_LEAD_N) : [];
  // 그래도 모자라면(부산·전주처럼 글이 모두 축제·명소 묶음 안에 있는 지역) 축제·명소 묶음의 글을 하나씩 돌아가며 꺼내 앞에 놓는다. 꺼낸 글은 그 묶음에서 안 보일 뿐(g.hide) 하트·핀마크 수는 그대로.
  //  앞 사진 칸이 관광공사 사진이 아닌 인기 명소는 글이 4개는 남아 있어야 꺼낸다.
  if(RG && !catKeep && !noSecs && lead.length<RG_LEAD_N){
    const src=fests.concat(popular).map(g=>({q:(g.posts||[]).filter(p=>_validLatLng(p.lat,p.lng) && !(p.kind==='moment'&&(now-p.ts)>DAY) && inLocal(p)), keep:(g.ev||g.t100)?0:4}));
    for(let got=true; got && lead.length<RG_LEAD_N;){ got=false;
      for(const o of src){ if(lead.length>=RG_LEAD_N) break; if(o.q.length<=o.keep) continue; const p=o.q.shift(); got=true; if(!lead.some(x=>x.id===p.id)) lead.push(p); } }
  }
  const leadIds=new Set(lead.map(p=>p.id));
  if(lead.length){ const hd=g=>Object.assign({},g,{hide:new Set([...(g.hide||[]),...leadIds])}); fests=fests.map(hd); popular=popular.map(hd); }
  if(RG) trending=trending.map(g=>Object.assign({},g,{near:!!RG.me, posts:g.posts.filter(p=>!leadIds.has(p.id))})).filter(g=>g.posts.length>=3);   // near: 꼬리표 '내 주변 HOT'
  trending.forEach(g=>g.posts.slice(0,8).forEach(p=>inSec.add(p.id)));
  // 묶음이 실제로 싣는 글도 넣는다(_secUsed — 앞 8개 밖에서 당겨져 들어오는 글·앞 사진 칸에 쓴 글). 맨 앞에 놓을 글을 다 정한 뒤에 센다
  fests.forEach(g=>_secUsed(g,'fest').forEach(p=>inSec.add(p.id))); popular.forEach(g=>_secUsed(g,'popular').forEach(p=>inSec.add(p.id))); trending.forEach(g=>_secUsed(g,'hot').forEach(p=>inSec.add(p.id)));
  const nearRecent = localPosts();
  // 홈(12-27 저녁 사용자 결정): 내 주변 글은 맨 앞에 조금만(HOME_NEAR_N) → 그다음은 팔로우한 사람 글 + 전국 인기 글을 섞어서. 내 주변 것은 검색 첫 화면이 맡는다.
  //  지역 피드는 예전 그대로 그 범위 글(최근·인기)만.
  //  내 반경 안 글이 모자라면 내 가까이(10km) 글로 채운다(2027-1-2 사용자 — 반경이 1km라 글이 적은 동네에선 이웃 글이 홈 맨 끝에 묻히고 관광지만 보였다)
  const _nearFill=l=>{ const left=_homeNearN()-l.length; if(left<=0 || !hBase) return l; const has=new Set(nearRecent.map(p=>p.id));
    return l.concat(_feedArrange(S.visiblePosts().filter(p=>!p.area && _validLatLng(p.lat,p.lng) && !has.has(p.id) && !inSec.has(p.id) && !(p.kind==='moment'&&now-p.ts>DAY) && dist(hBase.lat,hBase.lng,p.lat,p.lng)<=farM).sort((a,b)=>b.ts-a.ts).slice(0,30),'near2',false).slice(0,left)); };
  const nearList=RG ? lead.concat(_feedArrange(nearRecent.filter(p=>!leadIds.has(p.id)),'near',true)) : _nearFill(_feedArrange(nearRecent,'near',false).slice(0,_homeNearN()));
  const nearIds=new Set((RG?nearRecent:nearList).map(p=>p.id));
  const followed=RG?[]:_newsFollowedPosts().filter(p=>_validLatLng(p.lat,p.lng) && !inSec.has(p.id) && !nearIds.has(p.id)).slice(0,10);
  const used=new Set([...nearIds, ...followed.map(p=>p.id), ...inSec]);
  const hotPosts=_hotPosts(used, RG?inLocal:isFar);     // 지역 피드: 그 범위 인기 글 / 홈: 전국 인기 글(점수 순)

  // 일반 글(12-19): 각 무리 안에서 사진 먼저·본 글 뒤로. 점수로 고른 무리(전국 인기·지역 피드)는 핀/모먼트를 따로 순위 매겨 섞는다.
  // 홈(12-31 사용자): 팔로우한 사람의 아직 안 본 글은 내 주변 글 바로 다음에(새것부터), 이미 본 글은 예전처럼 전국 글과 섞는다
  const folArr=RG?[]:_feedArrange(followed,'fol',false), folNew=folArr.filter(p=>!_seenSnap.has(String(p.id))).sort((x,y)=>y.ts-x.ts), folOld=folArr.filter(p=>_seenSnap.has(String(p.id)));
  const wide=RG ? _feedArrange(hotPosts,'hot',true).slice(0,14) : folNew.concat(_seedMerge(folOld, _feedArrange(hotPosts,'hot',true).slice(0,14), 'homemix'));
  const items=_mixNewsItems(nearList.concat(wide), popular, trending, fests, !(opts&&opts.noMore));
  const leftSecs=items._left||[];

  if(!RG && _myNewPost && Date.now()-_myNewPost.at<30*60000){
    const mp=S.visiblePosts().find(x=>x.id===_myNewPost.id);
    if(mp){ for(let i=items.length-1;i>=0;i--) if(items[i].type==='post'&&items[i].data.id===mp.id) items.splice(i,1); items.unshift({type:'post', data:mp}); }
  }
  _newsHotPlaces=popular.slice(0,8);
  _newsList=items.filter(it=>it.type==='post').map(it=>it.data);

  if(!items.length && opts && opts.noEmpty) return new Set();
  if(!items.length){
    const e=document.createElement('div');
    e.className='empty'; e.style.padding='30px 16px';
    const nextR = RADIUS_OPTS.find(o=>o.v>RADIUS);
    const widen = nextR ? `<button class="ebtn" onclick="setRadius(${nextR.v})">${fmtR(nextR.v)}로 넓히기</button>` : '';
    if(RG){
      e.innerHTML=`<div class="ei">${IC_EI_PIN}</div><h4>${esc(RG.name)}${RG.cat?' '+esc(RG.cat):''} 게시물이 아직 없어요</h4><p>다른 지역을 검색하거나<br>첫 글을 올려 보세요</p>
        <div class="eacts"><button class="ebtn" onclick="clearSearch()">‹ 돌아가기</button><button class="ebtn pri" onclick="goTab('post')">+ 첫 글 쓰기</button></div>`;
    } else
    e.innerHTML=`<div class="ei">${IC_EI_PIN}</div><h4>내 주변 ${fmtR(RADIUS)} 안에 아직 글이 없어요</h4><p>반경을 넓히거나<br>첫 글을 올려 지도를 채워보세요</p>
      <div class="eacts">${widen}<button class="ebtn pri" onclick="goTab('post')">+ 첫 글 쓰기</button></div>`;
    feed.appendChild(e);
    return;
  }

  // 팔로우 추천(팔로우한 사람이 다섯 명이 안 될 때) — 초반에 한 번. 글 수로 세면 한 명만 팔로우해도 사라졌다(12-30)
  if(!RG && _uprofFollowed.size<5){
    const at=Math.min(followed.length?4:5, items.length);
    items.splice(at,0,{type:'reco'});
  }

  const frag=document.createDocumentFragment();
  items.forEach(it=>{
    if(it.type==='reco'){ const b=_newsRecoBlock(); if(b) frag.appendChild(b); return; }
    if(it.type==='hot'){ frag.appendChild(_mkHotSection(it.data,'hot',!RG)); return; }
    if(it.type==='popular'){ frag.appendChild(_mkHotSection(it.data,'popular')); return; }
    if(it.type==='fest'){ frag.appendChild(_mkHotSection(it.data,'fest')); return; }
    frag.appendChild(mkCard(it.data));
  });
  feed.appendChild(frag);
  _seenWatch(feed);
  const shownIds=new Set(items.filter(it=>it.type==='post').map(it=>it.data.id));
  // 끝없이 내리기(12-21 사용자: '피드가 금방 끝난다 — 무한 스크롤'): 처음 화면 아래로 남은 글·묶음을 조금씩 이어 붙인다.
  if(!(opts&&opts.noMore)){
    const allShown=new Set([...shownIds, ...inSec]);
    // 이 피드에 실제로 카드로 나온 글(낱개 + 첫 화면에 그린 묶음이 실은 글) — 나중에 그리는 묶음이 이것과 겹치지 않게
    const cards=new Set(shownIds); items.forEach(it=>{ if(it.type==='hot'||it.type==='popular'||it.type==='fest') _secUsed(it.data,it.type).forEach(q=>cards.add(q.id)); });
    const usedSec=new Set(fests.concat(popular, trending).map(g=>g.key));
    _feedMoreSetup(feed, {RG, catKeep, base, inLocal, shown:allShown, cards, usedSec, inRegionG, fBase, noFest:!!(opts&&opts.noFest), noSecs, firstSecs:leftSecs});
  }
  return shownIds;
}
// ── 끝없이 내리기 ──
//  남은 글: 지역 피드는 그 범위 안 글만, 홈은 전국에서 무작위(내 가까이 남은 글은 맨 뒤).
//  남은 묶음: 처음에 안 쓴 ⭐ 인기 명소·직접 고른 명소·🔥·🎪 — 지역 피드는 가까운 순, 홈은 전국 무작위(내 가까이 🔥은 뺌). 한 번에 글 8개 + 묶음 하나.
//  다 보면 맨 아래 '여기까지 다 봤어요' + [맨 위로]. (서버가 생기면 여기서 다음 쪽을 받아 오면 된다)
const FEED_PAGE=8;
function _feedMoreSetup(feed, st){
  const now=Date.now(), B=st.base;
  const live=p=>!p.area && _validLatLng(p.lat,p.lng) && !(p.kind==='moment'&&(now-p.ts)>DAY) && !st.shown.has(p.id);
  let rest=S.visiblePosts().filter(p=>live(p) && (st.RG ? st.inLocal(p) : (!st.catKeep||st.catKeep(p))));
  // 홈(12-27 저녁 사용자 결정): 전국에서 무작위로 먼저, 내 가까이 남은 글은 맨 뒤(내 주변은 검색 첫 화면이 맡는다).
  if(st.RG) rest=_feedArrange(rest,'more',true);
  else { const nr=_feedNearM(), inR=p=>B && dist(B.lat,B.lng,p.lat,p.lng)<=nr; rest=_feedRandom(rest.filter(p=>!inR(p)),'more1').concat(_feedRandom(rest.filter(inR),'more0')); }
  // 남은 묶음(가까운 순)
  let secs=[];
  if(!st.RG && !st.catKeep && !st.noSecs){   // 지역 화면은 처음에 고른 묶음(firstSecs)이 전부 — 더 만들지 않는다(축제 5·명소 8·뜨는 곳 3까지)
    const dB=g=>B?dist(B.lat,B.lng,g.lat,g.lng):0;
    const ok=g=>g && !st.usedSec.has(g.key) && (!st.RG || st.inRegionG(g));
    try{ _computeHotPlaces().filter(ok).forEach(g=>secs.push({type:'popular', data:g})); }catch(e){}
    try{ _t100Groups(st.fBase, 6, st.RG?st.RG.radius*1.5:0, g=>!ok(g), st.RG?0:RADIUS).forEach(g=>secs.push({type:'popular', data:g})); }catch(e){}
    try{ _computeTrending().filter(ok).forEach(g=>secs.push({type:'hot', data:g})); }catch(e){}
    if(!st.noFest) try{ let fl=_computeFestivals(st.fBase, st.RG?st.RG.radius*1.5:Infinity, {limit:st.RG?12:60, name:st.RG?st.RG.name:''}).filter(ok);
      if(!st.RG) fl=_seedShuffle(fl,'morefest').slice(0,12);   // 홈: 전국에서 무작위로 12개까지(12-27 — 예전엔 가까운 12개)
      fl.forEach(g=>secs.push({type:'fest', data:g})); }catch(e){}
    const seenK=new Set(); secs=secs.filter(s=>!seenK.has(s.data.key) && seenK.add(s.data.key));
    if(st.RG) secs.sort((a,b)=>dB(a.data)-dB(b.data));
    else { const nh=s=>s.type==='hot' && B && dB(s.data)<=_feedNearM(); secs=_seedShuffle(secs.filter(s=>!nh(s)),'moresec'); }   // 모두 전국 무작위, 내 가까이 🔥은 빼고(검색 탭이 맡는다)
    secs.forEach(s=>{ s.data.posts=_feedArrange(s.data.posts||[], s.data.key, true); });
    // 곧 나올 묶음에 실릴 글은 낱개로 먼저 내보내지 않는다(12-29 점검 — 낱개로 본 글이 아래 묶음에 또 나왔다)
    const own=new Set(); secs.forEach(s=>{ s.data.posts.slice(0,8).forEach(p=>own.add(p.id)); _secUsed(s.data,s.type).forEach(p=>own.add(p.id)); }); rest=rest.filter(p=>!own.has(p.id));
  }
  // 다음 묶음 하나: 위에서 이미 보여 준 글은 뺀다. 글로만 된 묶음(뜨는 곳·쌓인 인기 명소)은 남은 글이 모자라면 띄우지 않고 남은 글을 낱개로 돌려준다.
  const nextSec=()=>{
    while(secs.length){
      const s=secs.shift(), g=s.data; if(s.first) return s;
      const all=g.posts||[], left=all.filter(p=>!st.shown.has(p.id));
      if(left.length===all.length) return s;
      if(g.ev||g.t100) return {type:s.type, data:Object.assign({},g,{hide:new Set(all.filter(p=>st.shown.has(p.id)).map(p=>p.id))})};
      if(left.length>=(s.type==='hot'?3:4)) return {type:s.type, data:Object.assign({},g,{posts:left})};
      left.forEach(p=>{ if(live(p) && !rest.some(x=>x.id===p.id)) rest.push(p); });
    }
    return null;
  };
  if(st.firstSecs && st.firstSecs.length) secs=st.firstSecs.map(s=>Object.assign({},s,{first:true})).concat(secs);   // 첫 화면에서 자리가 없어 못 끼운 묶음이 먼저(이미 순서가 정해져 있다)
  const sent=document.createElement('div'); sent.className='feed-more'; sent.innerHTML='<span class="fm-dot"></span>';
  feed.appendChild(sent);
  const addPage=()=>{
    if(!sent.isConnected) return;
    // 처음 화면을 그린 뒤에 지우거나 숨기거나 차단한 글은 빼고, 하트·저장은 지금 자료로(12-29 점검 — 지운 글이 아래로 내리면 다시 나왔다)
    const by=new Map(S.visiblePosts().map(p=>[p.id,p])), now2=a=>(a||[]).map(p=>by.get(p.id)).filter(Boolean);
    rest=now2(rest); secs.forEach(s=>{ if(s.data.posts) s.data=Object.assign({},s.data,{posts:now2(s.data.posts)}); });
    secs=secs.filter(s=>s.data.ev||s.data.t100||s.data.posts===undefined||s.data.posts.length);
    const frag=document.createDocumentFragment(); let n=0;
    // 묶음은 그리는 순간에 한 번 더 견준다(12-30 밤 점검): 이 피드에 이미 카드로 나온 글은 빼고 싣는다 — 첫 화면에서 미뤄 둔 묶음은 그 사이 차례가 바뀌어
    //  (견본 모먼트의 카드 그림이 늦게 생김·24시간이 지남) 낱개로 나온 글을 다시 실을 수 있었다. 글로만 된 묶음이 그래서 모자라지면 띄우지 않고 남은 글을 낱개로 돌려준다.
    const cards=st.cards||(st.cards=new Set());
    const putSec=()=>{ for(;;){ let s=nextSec(); if(!s) return false;
      const g=s.data, dup=(g.posts||[]).filter(q=>cards.has(q.id));
      if(dup.length) s={type:s.type, data:Object.assign({},g,{hide:new Set([...(g.hide||[]), ...dup.map(q=>q.id)])})};
      const used=_secUsed(s.data, s.type);
      if(dup.length && !(g.ev||g.t100) && used.length<(s.type==='hot'?3:4)){ used.forEach(q=>{ if(live(q) && !rest.some(x=>x.id===q.id)) rest.push(q); }); continue; }
      frag.appendChild(_mkHotSection(s.data, s.type, !st.RG));
      (s.data.posts||[]).filter(q=>!(s.data.hide&&s.data.hide.has(q.id))).slice(0,8).forEach(q=>st.shown.add(q.id)); used.forEach(q=>{ st.shown.add(q.id); cards.add(q.id); }); return true; } };
    while(n<FEED_PAGE && rest.length){
      const p=rest.shift(); if(st.shown.has(p.id)) continue; st.shown.add(p.id); cards.add(p.id);
      frag.appendChild(mkCard(p)); n++;
      if(n===4 && secs.length) putSec();
    }
    if(n<4 && secs.length && putSec()) n++;
    sent.parentNode.insertBefore(frag, sent);
    try{ _seenWatch(feed); }catch(e){}
    if(!rest.length && !secs.length){
      if(io) io.disconnect();
      sent.className='feed-end empty';
      sent.innerHTML=`<p>여기까지 다 봤어요</p><div class="eacts"><button class="ebtn" onclick="_feedToTop(this)">맨 위로</button></div>`;
      return;
    }
    // 붙인 뒤에도 끝 표시가 아직 화면 가까이에 있으면 한 번 더 붙인다 — 글이 다 떨어져 묶음만 하나씩 붙일 땐 끝 표시가 화면 근처를 벗어나지 않아
    //  '다시 보임' 신호가 오지 않고, 남은 묶음과 `여기까지 다 봤어요`가 영영 안 나왔다(12-27 밤 점검).
    setTimeout(()=>{ try{ if(sent.isConnected && sent.offsetParent!==null && sent.getBoundingClientRect().top < innerHeight+900) addPage(); }catch(e){} }, 80);
  };
  let io=null;
  if(!rest.length && !secs.length){ addPage(); return; }
  if('IntersectionObserver' in window){
    io=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)) addPage(); }, {rootMargin:'0px 0px 900px 0px'});
    io.observe(sent);
  } else addPage();
}
function _feedToTop(btn){
  const sc=btn.closest('.scr')||document.getElementById('s-home');
  _autoScroll(sc,0);
}
// 서브모드 피드(핫플/명소 '게시물 더보기'): 그 범위 안 게시물만, 일반 카드로. 상단에 작은 헤더(이름 · N개).
// 장소·축제 공용 정보 머리 — 장소 페이지와 축제 피드가 같은 모양을 쓴다.
//  이름 / 한 줄 설명(분류·주소 또는 기간·장소) / 숫자(북마크·공유·좋아요·게시물) / [핀마크][글쓰기][전화][홈페이지] / 소개 두 줄(누르면 펼침)
const _ihData={};   // 머리별 '정보 더보기' 내용(주소·전화·홈페이지·소개 등) — 늦게 오는 정보도 여기에 합쳐 다시 그림
// 장소 공유 수(12-27 사용자 — '저장 몇 개, 공유 몇 번'): 글들의 공유 수 + 이 기기에서 이 장소를 공유한 횟수(S 'placeShares'). 0이면 핀마크처럼 비운다. 서버가 생기면 모두의 수로.
const _shKey=n=>(n||'').replace(/\s+/g,'').toLowerCase();
function _myShares(n){ return +(S.g('placeShares',{})[_shKey(n)]||0); }
function _placeShared(n){ const k=_shKey(n), o=S.g('placeShares',{}); o[k]=(+o[k]||0)+1; S.s('placeShares',o);
  document.querySelectorAll('.ih-st[data-sh]').forEach(b=>{ if(b.dataset.sh!==k) return; const sp=b.querySelector('span'); if(sp) sp.textContent=_cntTxt((+b.dataset.n0||0)+o[k]); }); }
function _infoHead(o){
  const st=o.stats||{saves:0,shares:0,likes:0};
  _ihData[o.id]={mp:_mpOk(o.mp)?o.mp:null, showUrl:!!o.showUrl, addr:o.addr||'', nav:(o.nav&&_validLatLng(o.nav.lat,o.nav.lng))?o.nav:null, visit:o.visit||0, week:o.week||0, cat:o.sub||'', count:o.count||0, plain:!!o.plain};
  // 모양(12-16 사용자 결정): 이름 옆에 핀마크(숫자)·공유 / 한 줄(분류 · 게시물 수) / [글쓰기][정보 더보기] — 주소·전화·홈페이지·소개는 '정보 더보기' 안에. 하트·거리는 없음.
  // 지역(plain)은 장소가 아니라서 이름만(12-23 사용자: '주변 10km · 게시물 n개' 줄은 지저분해서 뺌).
  const sub=o.plain ? [o.sub, `게시물 ${o.count||0}개`, o.week?`이번 주 ${fmtCount(o.week)}개`:''].filter(Boolean).join(' · ')
                    : [o.sub, `게시물 ${o.count||0}개`].filter(Boolean).join(' · ');
  return `<div class="ih" id="${o.id}">
    <div class="ih-top">
      <div class="ih-name">${o.tag||''}<b>${esc(o.name||'장소')}</b></div>
      ${_mpOk(o.mp)?_mpBtn(o.mp,o.id):''}${(o.plain&&!o.onSave)?'':`<button class="ih-st ih-pm${o.saved?' on':''}" data-n="${st.saves}" onclick="${o.onSave}" aria-label="핀마크">${IC_PM.replace('class="pm-h"','class="pm-h" style="stroke:currentColor"')}<span>${_cntTxt(st.saves+(o.saved?1:0))}</span></button>
      <button class="ih-st" onclick="${o.onShare}" aria-label="공유"${o.plain?'':` data-n0="${st.shares||0}" data-sh="${esc(_shKey(o.name))}"`}>${IC_SHARE}${o.plain?'':`<span>${_cntTxt((st.shares||0)+_myShares(o.name))}</span>`}</button>`}
    </div>
    ${o.plain?'':`<div class="ih-sub">${esc(sub)}</div>`}
    ${o.plain?'':`<div class="ih-acts"><button class="sp-btn" onclick="${o.onWrite}">+ 글쓰기</button>${o.showUrl?`<a class="sp-btn ih-url" target="_blank" rel="noopener" href="https://search.naver.com/search.naver?query=${encodeURIComponent((o.name||'')+' 홈페이지')}">홈페이지</a>`:''}<button class="sp-btn ih-more" onclick="_ihToggleMore('${o.id}',this)">정보 더보기 <span class="car">▾</span></button></div>
    <div class="hp-info ih-box" style="display:none"></div>`}
  </div>`;
}
function _ihToggleMore(id,btn){
  const root=document.getElementById(id); if(!root) return; const box=root.querySelector('.ih-box'); if(!box) return;
  const open=box.style.display==='none'; box.style.display=open?'block':'none';
  if(btn){ btn.classList.toggle('on',open); btn.innerHTML=(open?'정보 접기 <span class="car">▴</span>':'정보 더보기 <span class="car">▾</span>'); }
  if(open) _ihRenderMore(id);
}
function _ihRenderMore(id){
  const root=document.getElementById(id), d=_ihData[id]; if(!root||!d) return; const box=root.querySelector('.ih-box'); if(!box) return;
  const row=(k,v)=>v?`<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>`:'';
  const meta=[d.visit?`체크인 ${fmtCount(d.visit)}명`:'', d.week?`이번 주 글 ${fmtCount(d.week)}개`:''].filter(Boolean).join(' · ');
  box.innerHTML = row('주소', (d.addr?esc(d.addr):'')+(d.nav?`${d.addr?' · ':''}<a href="javascript:void 0" onclick="_ihNav('${id}')">길찾기</a>`:''))
    + row('전화', d.phone?`<a href="tel:${esc(d.phone)}">${esc(d.phone)}</a>`:'')
    + row(d.urlLabel||'홈페이지', (d.url&&!d.showUrl)?`<a href="${esc(d.url)}" target="_blank" rel="noopener">${d.urlLabel==='카카오맵'?'카카오맵에서 보기':'열기'}</a>`:'')
    + row('홈페이지', d.home?`<a href="${esc(d.home)}" target="_blank" rel="noopener">열기</a>`:'')
    + row('이용시간', d.hours?esc(d.hours):'') + row('쉬는 날', d.rest?esc(d.rest):'') + row('요금', d.fee?esc(d.fee):'') + row('주차', d.parking?esc(d.parking):'')
    + row('문의', (!d.phone&&d.tphone)?esc(d.tphone):'')
    + row('활동', meta) + row('소개', d.desc?esc(d.desc):'')
    + (d.tour?'<div class="row"><span class="v" style="font-size:11px;color:#999">소개·이용 정보 한국관광공사</span></div>':'')
    || '<div class="row"><span class="v">아직 정보가 없어요</span></div>';
}
function _ihNav(id){ const d=_ihData[id]; if(d&&d.nav) _navTo(d.nav.name, d.nav.lat, d.nav.lng); }
// 길찾기 — 카카오맵에서 그 장소까지
function _navTo(name,lat,lng){ window.open(`https://map.kakao.com/link/to/${encodeURIComponent(name||'목적지')},${lat},${lng}`,'_blank','noopener'); }
// 이 장소에서 방문 인증한 사람 수 · 최근 7일 글 수
function _placeMeta(posts){ const now=Date.now(); return {visit:new Set((posts||[]).filter(p=>p.here).map(p=>p.uid)).size, week:(posts||[]).filter(p=>now-p.ts<7*DAY).length}; }
// 핀마크 버튼(숫자 줄 맨 앞) 상태 반영 — 켜지면 하트가 채워지고 숫자 +1
function _ihPmPaint(btn,on){ if(!btn) return; btn.classList.toggle('on',on); const n=+btn.dataset.n||0; const sp=btn.querySelector('span'); if(sp) sp.textContent=_cntTxt(n+(on?1:0)); }
function _sharePlace(name,lat,lng){ const link=_appBaseUrl()+'?place='+encodeURIComponent(name)+'&ll='+(+lat).toFixed(5)+','+(+lng).toFixed(5); openShareSheet({title:'PinSpot 장소', text:`📍 ${name} — PinSpot에서 이곳의 글 보기\n${link}`, url:link, done:()=>_placeShared(name)}); }
// 늦게 오는 정보(주소·전화·홈페이지·소개)를 채운다
function _infoHeadFill(id, d){
  const root=document.getElementById(id), cur=_ihData[id]; if(!root||!cur||!d) return;
  Object.keys(d).forEach(k=>{ if(d[k]) cur[k]=d[k]; });
  if(d.sub){ cur.cat=d.sub; const sub=root.querySelector('.ih-sub'); if(sub && !cur.plain) sub.textContent=[cur.cat, `게시물 ${cur.count}개`].filter(Boolean).join(' · '); }
  // 축제는 홈페이지를 '정보 더보기' 안이 아니라 버튼 줄에 바로(12-21 사용자 결정)
  // 홈페이지를 못 받으면(관광공사 자료에 없음·하루 요청 수를 넘김) 처음부터 [검색해 보기](네이버) — 12-24 사용자: 홈페이지 가는 버튼이 어디에도 없었다
  const ub=root.querySelector('.ih-url'); if(ub && cur.url){ ub.href=cur.url; ub.textContent='홈페이지'; }
  const box=root.querySelector('.ih-box'); if(box && box.style.display!=='none') _ihRenderMore(id);
}
function _festIsSaved(g){ return isPlaceSaved({placeId:null, lat:g.lat, lng:g.lng, name:g.name}); }
function festPinmark(btn,key){
  const g=_hotPlaceCache[key]; if(!g) return;
  const on=togglePlaceSave({placeId:null, lat:g.lat, lng:g.lng, name:g.name, cat:'축제'});
  _ihPmPaint(btn,on);
}
// 축제·100선 묶음 사진 아래 버튼 줄(12-23 사용자 결정 '다' — 글 버튼 줄과 같은 모양·자리): 댓글 n · 하트 n · 공유 · 핀마크 n.
//  댓글·하트 수 = 그 묶음 글들을 합친 수(+ 내가 이 묶음에 누른 하트). 말풍선 = 묶음 더보기(글·댓글이 있는 곳)로, 핀마크 = 그 장소 핀마크.
// 인기 명소 앞 사진 칸에 쓸 글 사진(글마다 첫 장, 5장까지)
const POP_COVER_N=3, POP_APP_MIN=3;
function _popCoverPosts(g,all){
  let ph=(all||g.posts||[]).filter(p=>_postImgs(p).length);
  if(g.t100 && g.tour && g.tour.img){
    // 직접 고른 명소: 진짜 사람 사진 글이 모자라면 관광공사 사진 그대로(견본 글 사진은 세지도 쓰지도 않는다 — 가짜 사진이 명소 대표가 되던 것)
    ph=ph.filter(p=>!(typeof _isDemoPost==='function'&&_isDemoPost(p)));
    if(ph.length<POP_APP_MIN) return [];
  }
  return ph.slice().sort((a,b)=>(b.likes||0)-(a.likes||0)||b.ts-a.ts).slice(0,POP_COVER_N);
}
function _popCoverImgs(g,posts){ return _popCoverPosts(g,posts).map(p=>_postImgs(p)[0]); }
function _bunActs(type,g){
  // 인기 명소는 들어간 화면과 같은 글 묶음으로 센다(_popAllPosts — 묶음과 들어간 화면의 핀마크·하트 수가 1씩 달랐다, 12-27 밤 점검)
  const ps=(type==='popular'?_popAllPosts(g):(g.posts||[])), nC=ps.reduce((n,p)=>n+_visCmts(p).length,0);
  const liked=(S.g('bunLikes',[])||[]).includes(g.key), nL=ps.reduce((n,p)=>n+(p.likes||0),0);
  const saved=_festIsSaved(g), base=(_groupStats(type==='popular'?Object.assign({},g,{posts:ps}):g).saves||0);
  // 말풍선은 뺐다(12-24 사용자: '묶음 댓글을 누르니 게시물이 뜬다, 여기 댓글 버튼은 필요 없다') — 하트·공유·핀마크만
  return `<div class="pc-acts hp-bacts">`
   +`<button class="act-btn${liked?' liked':''}" data-n="${nL}" onclick="_bunLike(this,'${escJs(g.key)}',event)" aria-label="좋아요">${IC_HEART}<span class="act-n">${_cntTxt(nL+(liked?1:0))}</span></button>`
   +`<button class="act-btn act-share" onclick="event.stopPropagation();${type==='fest'?'festShare':'popShare'}('${escJs(g.key)}')" aria-label="공유">${IC_SHARE}</button>`
   +`<button class="act-btn bm-btn${saved?' saved on':''}" data-n="${base}" onclick="event.stopPropagation();${type==='fest'?'festPinmark':'popPinmark'}(this,'${escJs(g.key)}');this.classList.toggle('saved',this.classList.contains('on'))" aria-label="핀마크">${IC_BM}<span class="act-n">${_cntTxt(base+(saved?1:0))}</span></button></div>`;
}
// 더보기에서 돌아왔을 때: 맡겨 둔 홈 피드를 그대로 다시 붙이므로, 그 묶음의 버튼 줄(하트·핀마크 켜짐·숫자)만 지금 상태로 다시 그린다
//  (12-27 밤 점검 — 들어간 화면에서 핀마크를 끄고 돌아와도 묶음엔 켜진 채로 남아 있었다)
//  12-29: 하트·핀마크를 어느 화면에서 바꾸든(글 상세·장소 화면·차단) 모든 묶음이 따라간다 — _feedSweep이 묶음마다 부른다. 달라진 것만 다시 그린다.
function _bunRefresh(key){ _feedSweep(); }
function _bunSync(sec){
  try{
    const key=sec.dataset.popular, g=_hotPlaceCache[key]; if(!g) return;
    const type=String(key).startsWith('fest:')?'fest':'popular';
    const row=sec.querySelector('.hp-bacts'); if(row){ const t=document.createElement('div'), f=x=>[...x.querySelectorAll('.act-btn')].map(b=>b.textContent.trim()+b.classList.contains('liked')+b.classList.contains('saved')).join('|'); t.innerHTML=_bunActs(type,g); if(t.firstChild && f(t)!==f(row)) row.replaceWith(t.firstChild); }
    const hb=sec.querySelector('.hp-hacts .bm-btn'); if(hb){ const on=_festIsSaved(g); hb.classList.toggle('on',on); hb.classList.toggle('saved',on); const sp=hb.querySelector('.act-n'); if(sp) sp.textContent=_cntTxt((+hb.dataset.n||0)+(on?1:0)); }
  }catch(e){}
}
function _bunLike(btn,key,ev){
  if(ev) ev.stopPropagation();
  let a=S.g('bunLikes',[])||[]; const on=!a.includes(key);
  a=on?a.concat(key):a.filter(k=>k!==key); S.s('bunLikes',a);
  btn.classList.toggle('liked',on); const sp=btn.querySelector('.act-n'); if(sp) sp.textContent=_cntTxt((+btn.dataset.n||0)+(on?1:0));
}
function festShare(key){ const g=_hotPlaceCache[key]; if(g) _sharePlace(g.name,g.lat,g.lng); }
// 축제 기간 한 줄(12-16): '진행 중 · 12월 22일까지' / '3일 뒤 시작 · 12.20 – 12.22' / '오늘 마지막 날'. 날짜 정보가 없으면 빈 글자.
//  거리는 넣지 않는다(지도로 알 수 있음 — 사용자 결정). 피드의 축제 묶음과 축제 피드 머리가 같이 쓴다.
function _festWhen(ev){
  // 축제 기간 한 줄 — D-며칠 표기(12-17 사용자 결정): 시작 전 = 시작까지 `D-3 · 12.20 – 12.22`, 하는 중 = 끝나는 날까지 `진행 중 · 종료 D-10`
  if(!ev || ev.dday==null) return '';
  const md=r=>{ const m=/^(\d{4})(\d{2})(\d{2})$/.exec(r||''); return m?{m:+m[2], d:+m[3], t:new Date(+m[1],+m[2]-1,+m[3]).getTime()}:null; };
  const e=md(ev.ed), t0=new Date(); t0.setHours(0,0,0,0);
  if(ev.ongoing || ev.dday<=0){
    if(e){ const left=Math.round((e.t-t0.getTime())/86400000); if(left<0) return ''; if(left===0) return '진행 중 · 오늘 마지막 날'; return `진행 중 · 종료 D-${left}`; }
    return ev.date?`진행 중 · ${ev.date}`:'진행 중';
  }
  const head=`D-${ev.dday}`;
  return ev.date?`${head} · ${ev.date}`:head;
}
function _festHead(g, count){
  const ev=g.ev||{};
  const id='ih-'+Math.random().toString(36).slice(2,8);
  const html=_infoHead({id, tag:'<span class="hp-tag fest">FESTIVAL</span>', name:g.name||'축제', sub:_festWhen(ev)||ev.date||'', addr:ev.place||'', nav:{name:g.name,lat:g.lat,lng:g.lng}, ...(_placeMeta(g.posts)),
    stats:_groupStats(g), count, saved:_festIsSaved(g), onSave:`festPinmark(this,'${escJs(g.key)}')`, onShare:`festShare('${escJs(g.key)}')`, onWrite:`_festWrite('${escJs(g.key)}')`, showUrl:true});
  const local=(ev.desc && ev.desc!==ev.place && !/공공데이터 기준/.test(ev.desc))?ev.desc:'';
  setTimeout(()=>{
    _infoHeadFill(id,{phone:ev.tel||'', desc:local});
    if(ev.contentid && typeof _fetchTourDetail==='function') _fetchTourDetail(ev.contentid).then(d=>_infoHeadFill(id,{phone:ev.tel||'', url:d.urls&&d.urls[0], desc:d.overview||local})).catch(()=>{});
  },0);
  return html;
}
// ⭐ 인기 명소 [게시물 더보기]도 새 화면(장소 화면)이 아니라 보던 화면 안에서(12-21 사용자 결정 — 🔥·🎪와 같게).
//  머리는 장소 화면과 같은 정보 머리(핀마크·공유 / 분류·게시물 수 / [글쓰기][정보 더보기]).
function _popPl(g){ return {name:g.name, lat:g.lat, lng:g.lng, placeId:_hotPlaceId(g), r:g.t100?g.r:0, tour:g.tour||null, cat:null}; }
function _popHead(g, posts){
  const pl=_popPl(g), id='ih-'+Math.random().toString(36).slice(2,8);
  const html=_infoHead({id, mp:pl, tag:'', name:g.name||'인기 명소', sub:pl.cat||'', addr:'', nav:{name:g.name,lat:g.lat,lng:g.lng}, ...(_placeMeta(posts)),
    stats:_groupStats(Object.assign({},g,{posts})), count:posts.length, saved:isPlaceSaved({placeId:pl.placeId, lat:g.lat, lng:g.lng, name:g.name}),
    onSave:`popPinmark(this,'${escJs(g.key)}')`, onShare:`popShare('${escJs(g.key)}')`, onWrite:`popWrite('${escJs(g.key)}')`});
  setTimeout(()=>{
    try{ _placeBasicData(Object.assign({},g,{posts}), d=>_infoHeadFill(id,{sub:d.cat||pl.cat||'', addr:d.addr||'', phone:d.phone, url:d.url, urlLabel:'카카오맵'})); }catch(e){}
    try{ _tourPlaceInfo(pl).then(d=>{ if(d) _infoHeadFill(id,d); }).catch(()=>{}); }catch(e){}
  },0);
  return html;
}
function popPinmark(btn,key){ const g=_hotPlaceCache[key]; if(!g) return; const pl=_popPl(g); _ihPmPaint(btn, togglePlaceSave({placeId:pl.placeId, lat:g.lat, lng:g.lng, name:g.name, cat:pl.cat})); }
function popShare(key){ const g=_hotPlaceCache[key]; if(g) _sharePlace(g.name,g.lat,g.lng); }
function popWrite(key){ const g=_hotPlaceCache[key]; if(!g) return; _writeAt({lat:g.lat,lng:g.lng,name:g.name,placeId:_hotPlaceId(g)}); }
// 인기 명소의 글 = 묶음의 글 + 그 장소 화면에 보이는 글(이름 없이 그 자리에 올린 글 포함). 묶음 앞 칸의 '게시물 n개'와
//  [게시물 더보기]로 들어간 화면의 수가 같아야 한다(12-27 밤 점검 — 묶음엔 6개, 들어가면 7개였다).
function _popAllPosts(g){
  const now=Date.now(), seen=new Set(), all=[];
  let at=[]; try{ at=_postsAtPlace({name:g.name, lat:g.lat, lng:g.lng, placeId:_hotPlaceId(g)}); }catch(e){}
  (g.posts||[]).concat(at).forEach(p=>{ if(!seen.has(p.id) && !(p.kind==='moment'&&(now-p.ts)>DAY) && !(!DEMO_REAL&&g.t100&&_isDemoPost(p))){ seen.add(p.id); all.push(p); } });
  return all;
}
// 더보기로 들어간 축제·명소 화면의 맨 위 사진 줄(12-31 21:17 사용자 — '홈에서 나온 그 사진들을 여기서 보여 주고, 밑에 게시물들').
//  홈 묶음은 사진 → 옆으로 밀어 글 → 끝 칸 [홈페이지]였지만, 여기서는 사진만 옆으로 넘기고 글은 그 아래로 이어진다.
//  이름·핀마크·공유·홈페이지는 바로 위 정보 머리에 있어서 사진 안에는 기간·장소·시간·요금(명소는 위치·시간·쉬는 날)만.
function _subHero(g, type){
  const fest=type==='fest', img=fest ? (g.ev&&g.ev.img) : (g.t100&&g.tour&&g.tour.img), cid=fest ? (g.ev&&g.ev.contentid) : (g.tour&&g.tour.cid);
  if(!img) return null;
  _festHeroCss(); _heroGoCss();
  if(!document.getElementById('subHeroCss')){ const st=document.createElement('style'); st.id='subHeroCss';
    st.textContent='.sub-hero .hp-dots.fh{position:absolute;left:0;right:0;bottom:10px;margin:0;padding:0;z-index:2;pointer-events:none}.sub-hero .hp-dots.fh .hpd{background:rgba(255,255,255,.5)}.sub-hero .hp-dots.fh .hpd.on{background:#fff}.sub-hero .hfh-bar{padding-bottom:26px}.empty.sub-none{padding:20px 16px 34px;background:#fff}';
    document.head.appendChild(st); }
  const first=fest ? (g.ev.date?`<span class="hf-row"><b>기간</b>${esc(g.ev.date)}</span>`:'') : (g.tour.addr?`<span class="hf-row"><b>위치</b>${esc(g.tour.addr.split(' ').slice(0,3).join(' '))}</span>`:'');
  const el=document.createElement('div'); el.className='sub-hero';
  el.innerHTML=`<div class="hp-fest-hero"><div class="hfh-sc" onscroll="_festHeroScroll(this)"><div class="hfh-sl"><img src="${esc(img)}" alt="" onerror="this.closest('.sub-hero').remove()"><div class="hfh-bar"><span class="hf-wrap"><span class="hf-info">${first}</span></span></div></div></div><span class="hfh-src">사진 한국관광공사</span></div>`;
  if(cid){
    const fill=rows=>{ const box=el.querySelector('.hf-info'); rows=rows.filter(r=>r[1]); if(box&&rows.length) box.innerHTML=rows.map(r=>`<span class="hf-row"><b>${r[0]}</b>${esc(String(r[1]).slice(0,60))}</span>`).join(''); };
    try{ (fest ? _festIntro(cid).then(d=>{ if(d) fill([['기간',g.ev.date],['장소',d.place],['시간',d.time],['요금',d.fee]]); })
               : _spotIntro(cid, g.tour.tid).then(d=>{ if(d) fill([['위치',g.tour.addr?g.tour.addr.split(' ').slice(0,3).join(' '):''],['시간',d.hours],['쉬는 날',d.rest]]); })).catch(()=>{}); }catch(e){}
    try{ _festImages(cid).then(list=>{
      const sc=el.querySelector('.hfh-sc'); if(!sc || !list || !list.length) return;
      const key=u=>String(u||'').replace(/^https?:/,'').split('/').pop();
      const more=list.filter(im=>key(im.u)!==key(img)).slice(0,5); if(!more.length) return;
      sc.insertAdjacentHTML('beforeend', more.map(im=>`<div class="hfh-sl x${im.poster?' poster':''}"><img src="${esc(im.u)}" alt="" loading="lazy" onerror="const h=this.closest('.hfh-sc');this.parentElement.remove();_festHeroDots(h)"></div>`).join(''));
      _festHeroDots(sc);
    }).catch(()=>{}); }catch(e){}
  }
  return el;
}
function _subNone(msg, onWrite){ const e=document.createElement('div'); e.innerHTML=`<div class="empty sub-none"><h4>${msg}</h4><p>첫 번째로 이곳의 지금을 남겨보세요</p><div class="eacts"><button class="ebtn pri" onclick="${onWrite}">+ 첫 글 쓰기</button></div></div>`; return e; }
function _renderSubModeFeed(wrap){
  const sub=_homeSub, g=sub.g;
  wrap.innerHTML='';
  const now=Date.now();
  const by=new Map(S.visiblePosts().map(p=>[p.id,p]));   // 묶음이 들고 있던 글 대신 지금 자료로(지우거나 숨긴 글은 빠진다)
  let posts=(g.posts||[]).map(p=>by.get(p.id)).filter(p=>p&&!(p.kind==='moment'&&(now-p.ts)>DAY));
  if(sub.type==='hot'){ // 범위 안 글을 '뜨는 정도' 순으로
    posts=S.visiblePosts().filter(p=>!p.area&&_validLatLng(p.lat,p.lng)&&dist(g.lat,g.lng,p.lat,p.lng)<=(g.radius||HOT_RANGE_M)&&!(p.kind==='moment'&&(now-p.ts)>DAY)).sort((a,b)=>_decayRank(b,3)-_decayRank(a,3)||b.ts-a.ts);
  } else {
    posts=posts.slice().sort((a,b)=>_decayRank(b,30)-_decayRank(a,30)||b.ts-a.ts);
  }
  const head=document.createElement('div');
  if(sub.type==='popular'){
    posts=_popAllPosts(g).sort((a,b)=>_decayRank(b,30)-_decayRank(a,30)||b.ts-a.ts);   // 묶음의 글 + 그 장소의 글
    head.innerHTML=_popHead(g, posts); wrap.appendChild(head);
    const ph=_subHero(g,'popular'); if(ph) wrap.appendChild(ph);
    if(!posts.length && ph){ wrap.appendChild(_subNone('아직 이 장소의 글이 없어요', `popWrite('${escJs(g.key)}')`)); return; }
    if(!posts.length){ const e=document.createElement('div'); e.innerHTML=`<div class="empty" style="padding:26px 16px"><div class="ei">${IC_EI_PIN}</div><h4>아직 이 장소의 글이 없어요</h4><p>첫 번째로 이곳의 지금을 남겨보세요</p><div class="eacts"><button class="ebtn pri" onclick="popWrite('${escJs(g.key)}')">+ 첫 글 쓰기</button></div></div>`; wrap.appendChild(e); return; }
    posts.forEach(p=>wrap.appendChild(mkCard(p))); return; }
  if(sub.type==='fest'){ head.innerHTML=_festHead(g, posts.length); wrap.appendChild(head);
    const fh=_subHero(g,'fest'); if(fh) wrap.appendChild(fh);
    if(!posts.length && fh){ wrap.appendChild(_subNone('아직 이 축제의 글이 없어요', `_festWrite('${escJs(g.key)}')`)); return; }
    if(!posts.length){ const e=document.createElement('div'); e.innerHTML=`<div class="empty" style="padding:26px 16px"><div class="ei">🎪</div><h4>아직 이 축제의 글이 없어요</h4><p>첫 번째로 이곳의 지금을 남겨보세요</p><div class="eacts"><button class="ebtn pri" onclick="_festWrite('${escJs(g.key)}')">+ 첫 글 쓰기</button></div></div>`; wrap.appendChild(e); return; }
    posts.forEach(p=>wrap.appendChild(mkCard(p))); return; }
  head.className='hp-sub-head';
  head.innerHTML=`<span class="hp-tag ${sub.type==='hot'?'hot':sub.type==='fest'?'fest':'pop'}">${sub.type==='hot'?'HOT':sub.type==='fest'?'FESTIVAL':'POPULAR'}</span><span>${esc(g.name||(sub.type==='hot'?'요새 뜨는 곳':'인기 명소'))}</span><span class="n">게시물 ${posts.length}개</span>`;
  wrap.appendChild(head);
  if(!posts.length){
    wrap.innerHTML+=`<div class="empty"><div class="ei">🗺️</div><h4>이 범위엔 아직 글이 없어요</h4><div class="eacts"><button class="ebtn" onclick="homeExitSubMode()">‹ 돌아가기</button></div></div>`;
    return;
  }
  posts.forEach(p=>wrap.appendChild(mkCard(p)));
}
// 세 종류를 위=친구, 아래=전국핫 방향으로 섞는다.
//   각 아이템에 0~1 위치값을 주고 정렬 → 구역 경계 없이 비율이 점진적으로 이동.
//   • 친구: 앞쪽(0~0.6)에 몰아 배치 → 위쪽 우선
//   • 전국 인기글: 0.12~1.0 전 구간(아래로 갈수록 비중↑)
//   • 핫플레이스: 0.22~1.0에 고르게 뿌려 중간~아래에 섞임
// 🎪 축제 섹션 — 게시물이 없어도 플랫폼이 피드에 끼워 넣는다(핫·인기와 같은 섹션 모양).
//   진행 중이거나 30일 안에 열리는 축제만, 기준 위치에서 가까운 순. 그 장소 주변(300m)·이름이 맞는 글이 캐러셀로 붙는다.
// 지역 이름으로 축제를 고를 때(검색의 '○○ 축제·행사·명소·핫플'·축제 하나 보기).
//  (12-27 사용자 화면: '대구'를 쳤는데 부산 '해운대 빛축제'가 나왔다 — 주소 '해운대구' 안에 '대구' 글자가 이어져 있어서. 글자가 이어지기만 하면 맞다고 치던 것을 없앴다.)
//  맞는 경우: ① 주소의 한 마디가 그 이름이다(대구 → '대구'·'대구광역시' ○ / '해운대구' ✕, 해운대 → '해운대구' ○) ② 축제 이름이 그 이름으로 시작한다(춘천마임축제).
//  이름이 같은 다른 지역(광주광역시·경기 광주시, 강원 고성·경남 고성, 여러 도시의 중구)이 섞이지 않게 거리도 본다 — 시·도 이름으로 맞았으면 150km, 그보다 작은 이름이면 30km 안.
function _festByName(ev, nm, base){
  if(!nm) return false;
  const short=s=>{ try{ return _ckShortAddr(s); }catch(e){ return s; } };
  const key=short(String(nm).trim()+' ').replace(/\s+/g,'').toLowerCase().replace(/(특별자치도|특별자치시|특별시|광역시)$/,''); if(!key) return false;
  const tok=new RegExp('^'+key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(특별자치도|특별자치시|특별시|광역시|시|도|구|군|동|읍|면|리)?$');
  const toks=short(ev.place||'').toLowerCase().split(/\s+/).filter(Boolean);
  const i=toks.findIndex(t=>tok.test(t));
  const byTitle=(ev.title||'').replace(/\s+/g,'').toLowerCase().startsWith(key);
  if(i<0 && !byTitle) return false;
  if(!base) return true;
  return dist(base.lat,base.lng,ev.lat,ev.lng) <= (i===0 ? 150000 : 30000);
}
function _computeFestivals(base, radius, opt){
  opt=opt||{}; const nm=(opt.name||'').replace(/\s+/g,'').toLowerCase();
  const src0=(_evtSrc&&_evtSrc.length)?_evtSrc:(typeof _EVENTS_DEMO!=='undefined'?_EVENTS_DEMO:EVENTS);
  const src=opt.id?(src0||[]).concat(typeof _evtFar!=='undefined'?_evtFar:[]):src0;   // 이름으로 찾은 축제 하나(opt.id)는 30일 넘게 남았어도
  const now=Date.now();
  const isFest=ev=> ev.dday!=null || ev.typeId==='15';
  return (src||[]).filter(ev=>_validLatLng(ev.lat,ev.lng) && isFest(ev) && !(ev.endT && now>ev.endT) && (opt.id ? ev.id===opt.id : (ev.dday==null || ev.dday<=30))   // opt.id = 그 축제 하나만(12-31 — 이름으로 찾은 축제 화면에 날짜가 가장 가까운 다른 축제가 떴다)
      && ((!base || dist(base.lat,base.lng,ev.lat,ev.lng)<=radius) || _festByName(ev, nm, base)))
    .sort((a,b)=>(base?dist(base.lat,base.lng,a.lat,a.lng)-dist(base.lat,base.lng,b.lat,b.lng):0)||((a.dday??99)-(b.dday??99)))
    .slice(0,opt.limit||2).map(ev=>{
      const tn=(ev.title||'').replace(/\s+/g,'').toLowerCase();
      const posts=S.visiblePosts().filter(p=>!p.area&&_validLatLng(p.lat,p.lng)&&!(p.kind==='moment'&&(now-p.ts)>DAY) && (DEMO_REAL||ev._demo||!_isDemoPost(p))
          && (dist(ev.lat,ev.lng,p.lat,p.lng)<=300 || (tn && ((p.place||'')+(p.txt||'')).replace(/\s+/g,'').toLowerCase().includes(tn))))
        .sort((a,b)=>_decayRank(b,3)-_decayRank(a,3)||b.ts-a.ts);
      const g={key:'fest:'+ev.id, name:ev.title, lat:ev.lat, lng:ev.lng, posts, count:posts.length, ev};
      _hotPlaceCache[g.key]=g;
      return g;
    });
}
// 축제 화면은 하나 — 어디서 열든(홈 지도 축제 핀·알림·공유 링크) 🎪 축제 피드로. 축제가 아닌 볼거리는 장소 페이지로.
function openFest(id){
  const pool=((_evtSrc&&_evtSrc.length)?_evtSrc:[]).concat(typeof _evtFar!=='undefined'?_evtFar:[], typeof _EVENTS_DEMO!=='undefined'?_EVENTS_DEMO:[], EVENTS||[]);
  const ev=pool.find(e=>e.id===id); if(!ev || !_validLatLng(ev.lat,ev.lng)) return;
  if(!(ev.dday!=null || ev.typeId==='15')){ openPlacePage({name:ev.title, lat:ev.lat, lng:ev.lng, placeId:ev.placeId||null, cat:ev.cat||'볼거리'}); return; }
  const key='fest:'+ev.id, now=Date.now(), tn=(ev.title||'').replace(/\s+/g,'').toLowerCase();
  const posts=S.visiblePosts().filter(p=>!p.area&&_validLatLng(p.lat,p.lng)&&!(p.kind==='moment'&&(now-p.ts)>DAY) && (DEMO_REAL||ev._demo||!_isDemoPost(p))
      && (dist(ev.lat,ev.lng,p.lat,p.lng)<=300 || (tn && ((p.place||'')+(p.txt||'')).replace(/\s+/g,'').toLowerCase().includes(tn))))
    .sort((a,b)=>_decayRank(b,3)-_decayRank(a,3)||b.ts-a.ts);
  _hotPlaceCache[key]={key, name:ev.title, lat:ev.lat, lng:ev.lng, posts, count:posts.length, ev};
  _closeOverlaysThen(()=>{   // 창을 닫고(뒤로가기 기록도 같이) 축제 피드로
    if(CURTAB!=='home' && !(CURTAB==='search'&&_srchRegion)) goTab('home', !window._festBackTo);   // 프로필의 저장 줄에서 왔으면 탭 기록을 쌓지 않는다(뒤로 = 보던 프로필, _openSaved)
    homeEnterSubMode('fest',key);
  });
}
let _feedMixSeed=Math.floor(Math.random()*1e9);
function _feedMixReroll(){ if(typeof _flushIncoming==='function') _flushIncoming(); _feedMixSeed=Math.floor(Math.random()*1e9); _seenTake(); _myNewPost=null; }
// 방금 쓴 내 글(12-21 사용자: '썼는지 안 썼는지 모르겠다'): 올린 뒤 홈 피드 맨 위에 꼭 보이게. 새로고침(홈 탭 다시 누르기)하거나 30분 지나면 보통 순서로.
let _myNewPost=null;
// 새로고침마다 바뀌고 다시 그려도 그대로인 무작위 섞기(_feedMixSeed + 이름표)
// 홈에서 내 주변 글은 맨 앞 몇 개만(12-27 저녁 사용자 — '내 주변 게시물 조금 나오고')
// 홈 맨 앞 내 주변 글 수: 늘 3개가 아니라 2~5개 중 무작위(12-31 사용자 '좀 더 무작위로'). 새로고침·앱 다시 열 때만 바뀐다
const HOME_NEAR_MIN=2, HOME_NEAR_MAX=5;
function _homeNearN(){ return _seedShuffle([2,3,4,5],'nearn')[0]; }
const RG_LEAD_N=4;   // 지역 화면(검색) 맨 앞에 먼저 챙겨 두는 글 수 — 첫 묶음은 글 2~4개 뒤에 온다
// '내 가까이'로 치는 거리: 검색 첫 화면(내 주변)의 처음 범위 10km와 홈 반경 중 큰 것. 홈의 '전국' 글·핫스팟은 이 밖에서 고른다
function _feedNearM(){ return Math.max(10000, RADIUS||0); }
// 두 줄을 각자 순서는 지키면서 무작위로 섞는다(남은 수에 비례). 새로고침 때만 바뀐다
function _seedMerge(a, b, salt){
  const slots=_seedShuffle(a.map(()=>0).concat(b.map(()=>1)), salt); let i=0,j=0; return slots.map(k=>k?b[j++]:a[i++]);
}
function _seedShuffle(arr, salt){
  let x=((_feedMixSeed||1) ^ [...String(salt||'')].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,11))>>>0 || 1;
  const rnd=()=>{ x^=x<<13; x>>>=0; x^=x>>>17; x^=x<<5; x>>>=0; return x/4294967296; };
  const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a;
}
function _mixSecOrder(secs){
  let x=(_feedMixSeed||1)>>>0; const rnd=()=>{ x^=x<<13; x>>>=0; x^=x>>>17; x^=x<<5; x>>>=0; return x/4294967296; };
  const pool=secs.slice();
  for(let i=pool.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
  // 같은 종류가 붙지 않게: 매번 '직전과 다른 종류' 중 남은 수가 가장 많은 종류를 먼저 꺼낸다(섞인 순서는 유지)
  const out=[]; let last=null;
  while(pool.length){
    const cnt={}; pool.forEach(s=>{ cnt[s.type]=(cnt[s.type]||0)+1; });
    const max=Math.max(...Object.values(cnt));
    let k=pool.findIndex(s=>s.type!==last && cnt[s.type]===max && max>Math.ceil((pool.length)/2));   // 한 종류가 절반을 넘으면 그것부터
    if(k<0) k=pool.findIndex(s=>s.type!==last);
    if(k<0) k=0;
    const s=pool.splice(k,1)[0]; out.push(s); last=s.type;
  }
  // 자리는 섞인 그대로 두고, 🔥끼리만 오늘 뜬 곳이 앞자리에 오게 한다(12-29)
  const hots=out.filter(s=>s.type==='hot').sort((a,b)=>((b.data||b.g||b).today?1:0)-((a.data||a.g||a).today?1:0));
  return out.map(s=>s.type==='hot'?hots.shift():s);
}
function _mixNewsItems(posts, places, trending, fests, hold){
  // 일반 글(내 주변)이 피드의 중심. 3번째 글 뒤에 🔥 hot, 이후 4개마다 ⭐popular → 🔥hot → ⭐popular 순으로 끼운다.
  // 글이 모자라면 남은 섹션은 맨 아래에 붙인다.
  // 묶음 순서는 섞는다(12-17 사용자 결정) — 늘 hot→festival→popular 순서로 나오지 않게.
  //   · 순서는 _feedMixSeed로 정해져서, 좋아요 등으로 피드를 다시 그려도 그대로다. 새로고침(홈 탭 다시 누르기)·앱을 다시 열면 바뀐다.
  //   · 같은 종류가 연달아 나오지 않게 한다(축제 2개가 붙지 않도록).
  let secs=[]; const T=trending||[], P=places||[];
  const F=fests||[];
  T.forEach(d=>secs.push({type:'hot', data:d})); F.forEach(d=>secs.push({type:'fest', data:d})); P.forEach(d=>secs.push({type:'popular', data:d}));
  secs=_mixSecOrder(secs);
  // 묶음 자리는 무작위(12-22 사용자 결정: '3개 뒤·4개마다로 나누지 말고 조금 더 랜덤') — 처음은 글 2~4개 뒤, 그다음은 글 2~6개마다. 새로고침마다 바뀜.
  let x=((_feedMixSeed||1)^0x2545F491)>>>0||1; const rnd=()=>{ x^=x<<13; x>>>=0; x^=x>>>17; x^=x<<5; x>>>=0; return x/4294967296; };
  const items=[]; let si=0, next=2+Math.floor(rnd()*3), cnt=0;
  posts.forEach(p=>{
    items.push({type:'post', data:p}); cnt++;
    if(si<secs.length && cnt>=next){ items.push(secs[si++]); cnt=0; next=2+Math.floor(rnd()*5); }
  });
  // 글이 모자라 못 끼운 묶음: 아래로 글이 더 이어 붙는 피드(hold)면 끝에 몰아 붙이지 않고 남겨 두었다가 이어 붙는 글 사이에 끼운다
  //  (12-27 밤 점검 — 첫 화면 끝에 묶음 셋이 연달아 붙어 있었다: HOT·FESTIVAL·POPULAR). 이어 붙지 않는 피드는 예전처럼 끝에 붙인다.
  if(hold && posts.length){ items._left=secs.slice(si); return items; }   // 글이 하나도 없으면 묶음이라도 보여 준다(아래 줄)
  while(si<secs.length) items.push(secs[si++]);
  return items;
}
// 핫플레이스 묶음 카드 — 장소명·게시물 수·대표 사진 미리보기(3~4장)
function _mkHotPlaceCard(g){
  const el=document.createElement('div');
  el.className='hotplace-card';
  el.dataset.lat=g.lat; el.dataset.lng=g.lng; el.dataset.place=g.key;
  el.addEventListener('click',()=>openPlaceDetail(g.key));
  const imgs=g.posts.map(p=>_postImgs(p)[0]).filter(Boolean);
  let thumbHtml='';
  if(imgs.length){
    let cells, n;
    if(imgs.length>=4 && g.count>4){
      cells=imgs.slice(0,3).map(u=>`<div class="hp-thumb"><img src="${u}" loading="lazy" alt=""></div>`).join('')
           +`<div class="hp-thumb more">+${g.count-3}</div>`;
      n=4;
    } else {
      const use=imgs.slice(0,4);
      cells=use.map(u=>`<div class="hp-thumb"><img src="${u}" loading="lazy" alt=""></div>`).join('');
      n=use.length;
    }
    thumbHtml=`<div class="hp-thumbs" style="grid-template-columns:repeat(${n},1fr)">${cells}</div>`;
  }
  const latest=g.posts.slice().sort((a,b)=>b.ts-a.ts)[0], sub=(latest&&(latest.txt||'').trim().slice(0,28))||'지금 사람들이 모이는 곳';
  el.innerHTML=`
    <div class="hp-head">
      <span class="hp-flame">🔥</span>
      <div class="hp-info">
        <div class="hp-name">${esc(g.name)}</div>
        <div class="hp-sub">${esc(sub)}</div>
      </div>
      <span class="hp-count">게시물 ${g.count}개</span>
    </div>
    ${thumbHtml}
    <div class="hp-foot">이 장소의 게시물 모두 보기 <span class="go">›</span></div>`;
  return el;
}
// 핫플레이스 place_id는 그룹 키에서(pid:xxx) 파생. 없으면 이름 기준.
// 종류(카페·맛집) 판별 — 아직 게시물에 '종류'가 저장되지 않아 장소명·글 속 단어로 판단(백엔드 이관 시 카카오 분류를 같이 저장하면 정확해진다)
const _CAT_WORDS={ '카페':/카페|커피|라떼|브런치|디저트|베이커리|빵집|cafe/i, '맛집':/맛집|식당|음식점|밥집|국밥|고기|갈비|치킨|닭강정|파스타|라멘|초밥|분식|떡볶이|순대|술집|포차|맛있|먹/i };
function _postMatchesCat(p,cat){ const re=_CAT_WORDS[cat]; return !!re && re.test((p.place||'')+' '+(p.txt||'')); }
function _hotPlaceId(g){ return (g.key||'').startsWith('pid:') ? g.key.slice(4) : null; }
// 핫플레이스 상세 — 검색·저장 장소와 '똑같은' 장소 상세 시트로 통일해서 연다.
// (게시물 목록도 place_id 기준으로 매칭되므로 어디서 열든 같은 장소면 같은 글이 나온다.)
function openPlaceDetail(key){
  const g=_hotPlaceCache[key];
  if(!g){ toast('장소 정보를 불러올 수 없어요'); return; }
  if(String(key).startsWith('fest:')){ if(CURTAB!=='home' && !(CURTAB==='search'&&_srchRegion)) goTab('home'); homeEnterSubMode('fest',key); return; }
  openPlacePage({name:g.name, lat:g.lat, lng:g.lng, placeId:_hotPlaceId(g)});
}
// 팔로우할 만한 사람(_newsRecoBlock)은 js/18e-reco.js

function newsCenterMe(){
  if(!newsMapObj||!LOC) return;
  newsMapObj.setLevel(_radiusToLevel(RADIUS));
  newsMapObj.panTo(kll(LOC.lat,LOC.lng));
}

// ── 지도 ──
// 소식 지도 부분 확장: 탭하면 지도 70dvh로 커지고 피드는 아래에 계속 보임. 복귀는 피드 스크롤(scrollTop>20).
let newsExpanded=false;
function expandNewsMap(){
  if(newsExpanded) return;
  newsExpanded=true;
  document.getElementById('s-notifications').classList.add('news-expanded');
  setTimeout(()=>{ if(newsMapObj){ newsMapObj.relayout(); refreshNewsMapPins(); } },300);
}
function collapseNewsMap(){
  if(!newsExpanded) return;
  newsExpanded=false;
  document.getElementById('s-notifications').classList.remove('news-expanded');
  setTimeout(()=>{ if(newsMapObj){ newsMapObj.relayout(); refreshNewsMapPins(); } },300);
}
// 소식 지도 idle — 홈과 동일하게, 지도를 움직여 멈추면 보이는 영역 기준으로 마커 재계산(디바운스).
let _newsPinsIdleT=null;
function _newsPinsOnIdle(){
  const el=document.getElementById('newsMap'); if(el) el.classList.remove('map-zooming');
  if(_newsPinsIdleT) clearTimeout(_newsPinsIdleT);
  _newsPinsIdleT=setTimeout(()=>{ _newsPinsIdleT=null; refreshNewsMapPins(); },110);
}
// 소식 지도 초기 뷰 — 전국이 보이도록 넓게(홈은 내 위치 중심). 이후 이동/스크롤에 따라 영역이 바뀐다.
const NEWS_NATIONAL={lat:36.5, lng:127.9, level:13};
function initNewsMap(){
  _whenKakao(function(){
    const el=document.getElementById('newsMap'); if(!el) return;
    if(!newsMapReady){
      newsMapObj=new kakao.maps.Map(el,{center:kll(NEWS_NATIONAL.lat,NEWS_NATIONAL.lng),level:NEWS_NATIONAL.level});
      newsMapReady=true;
      // 홈과 동일한 갱신 방식: idle(이동/줌 멈춤) + zoom_start.
      kakao.maps.event.addListener(newsMapObj,'idle',_newsPinsOnIdle);
      kakao.maps.event.addListener(newsMapObj,'zoom_start',()=>{ el.classList.add('map-zooming'); });
      const feed=document.getElementById('newsFeed');
      if(feed) feed.addEventListener('scroll',_onNewsFeedScroll,{passive:true});
      // 지도 빈 곳 탭 → 부분 확장(피드 내림). 피드를 위로 올리면(scrollTop>20) 복귀.
      _bindMapTapToExpand(el, newsMapObj, ()=>{ if(!newsExpanded) expandNewsMap(); });
      if(feed) feed.addEventListener('scroll',()=>{ if(newsExpanded && feed.scrollTop>20) collapseNewsMap(); },{passive:true});
    }
    refreshNewsMapPins();
    // 초기엔 전국 뷰 유지(첫 글로 자동 이동하지 않음). relayout 후 영역 기준으로 다시 그린다.
    setTimeout(()=>{ if(newsMapObj){ newsMapObj.relayout(); refreshNewsMapPins(true); } },180);
  });
}
// 소식 지도 — 홈과 '완전히 같은' 공용 렌더 사용(지도가 보고 있는 영역 기준). 활성 링 대상(_newsActivePid)만 다름.
let _newsMapState={sig:null};
function refreshNewsMapPins(force){
  if(!newsMapObj) return;
  _renderMapView(newsMapObj, newsMapMarkers, _newsMapState, {
    force, cap:7,
    activeId:_newsActivePid,
    postTap:(id)=>`newsPinTap('${id}')`,
    clearExtra:()=>{ if(newsMapCircle){ newsMapCircle.setMap(null); newsMapCircle=null; } },
  });
}
// 피드 스크롤 → 화면에 들어온 카드(게시물·핫플레이스) 위치로 지도 부드럽게 이동
function _onNewsFeedScroll(){
  const feed=document.getElementById('newsFeed'); if(!feed) return;
  if(!newsMapReady) return;
  if(_newsScrollRAF) return;
  _newsScrollRAF=requestAnimationFrame(()=>{
    _newsScrollRAF=0;
    const cards=feed.querySelectorAll('[data-lat]');
    if(!cards.length) return;
    const refY=feed.getBoundingClientRect().top+90;   // 피드 상단 근처 기준선
    let best=null,bd=1e9;
    cards.forEach(c=>{
      const r=c.getBoundingClientRect();
      if(r.bottom<refY-60||r.top>refY+320) return;
      const d=Math.abs(r.top-refY);
      if(d<bd){bd=d;best=c;}
    });
    if(!best) return;
    const lat=+best.dataset.lat, lng=+best.dataset.lng;
    const key=best.dataset.pid ? best.dataset.pid : ('hp:'+best.dataset.place);
    if(key && key!==_newsActiveKey && _validLatLng(lat,lng)){
      _newsActiveKey=key;
      _newsActivePid=best.dataset.pid||null;   // 핫플 카드면 활성 링 없음
      if(newsMapObj.getLevel()>5) newsMapObj.setLevel(4);
      newsMapObj.panTo(kll(lat,lng));   // 부드러운 이동
      refreshNewsMapPins();             // 활성 링 이동
    }
  });
}
// ── 홈 피드 스크롤 → 지도 따라가기 (전국 모드) ──
// 소식 탭의 _onNewsFeedScroll 과 같은 규칙. 홈은 스크롤 컨테이너가 #s-home(지도는 sticky).
// '지도는 피드가 어디서 벌어졌는지 보여준다' — 화면 상단 기준선에 가장 가까운 카드 위치로 지도를 옮기고 그 핀만 활성.
let _homeActiveKey=null, _homeScrollRAF=0, _homeScrollBound=false;
function _bindHomeFeedScroll(){
  if(_homeScrollBound) return;
  const sc=document.getElementById('s-home'); if(!sc) return;
  sc.addEventListener('scroll',_onHomeFeedScroll,{passive:true});
  _homeScrollBound=true;
}
// 지도 스케일 선호(SVG 스펙: "어떤 사람은 확대해서, 어떤 사람은 축소해서 보고 싶기 때문에 선택 가능하게") — 카카오 레벨 1(가까움)~9(멀리)
let _mapScalePref=S.g('mapLevel',4);
// 글을 따라갈 때 지도 확대 정도: '어디인지' 알아볼 수 있게 동네 이름·골목이 보이는 정도보다 멀리 가지 않는다(12-20 사용자: 구 단위로 너무 넓게 보여 쓸모없음).
//  카카오 지도 5단계 ≈ 동 이름과 큰길이 보이는 정도. 스케일 설정이 이보다 넓어도 글을 따라갈 땐 5까지만.
const FOCUS_MAX_LEVEL=5;
function _focusLevel(){ return Math.min(_mapScalePref, FOCUS_MAX_LEVEL); }
function setMapScalePref(v){
  _mapScalePref=Math.max(1,Math.min(9,+v||4)); S.s('mapLevel',_mapScalePref);
  if(homeMapObj && _homeActive && _homeActive.type!=='hot'){ homeMapObj.setLevel(_focusLevel()); }
}
// 화면 기준선(지도 바로 아래)에 가장 가까운 피드 항목 → 지도 활성 대상으로.
//   게시물 카드: data-pid · 핫플 섹션: data-hot=key (+ 캐러셀 현재 카드 data-pid) · 인기명소 섹션: data-popular=key
function _homeFeedItemAt(){
  const wrap=document.getElementById('feedWrap'); if(!wrap) return null;
  const items=wrap.querySelectorAll('[data-lat]');
  if(!items.length) return null;
  // 맨 위에 있을 땐 첫 글이 지도에(12-21: 방금 쓴 짧은 글이 맨 위인데 지도가 그 아래 묶음을 가리키던 것)
  const hs=document.getElementById('s-home'); if(hs && hs.scrollTop<12){ const f=[...items].find(c=>!(c.closest('.hp-cards') && !c.classList.contains('hp-sec'))); if(f) return f; }
  const mapWrap=document.querySelector('#s-home .home-map-wrap');
  const refY=(mapWrap?mapWrap.getBoundingClientRect().bottom:0)+70;
  let best=null,bd=1e9,on=null;
  items.forEach(c=>{
    if(c.closest('.hp-cards') && !c.classList.contains('hp-sec')) return;   // 섹션 캐러셀 안의 카드는 섹션이 대표
    const r=c.getBoundingClientRect();
    if(r.top<=refY && r.bottom>refY) on=c;   // 지도 바로 아래에 걸쳐 있는 것 = 지금 보는 것(1-2 사용자 시험 — 일산호수공원 사진을 보는데 지도는 그 아래 화천 축제였다)
    if(r.bottom<refY-60||r.top>refY+360) return;
    const d=Math.abs(r.top-refY);
    if(d<bd){bd=d;best=c;}
  });
  return on||best;
}
function _activeFromEl(el){
  if(!el) return null;
  // 서브모드(더보기) 안에선 지도는 계속 범위/지점을 보여주고, 카드 스크롤은 '어느 핀이 또렷한가'만 바꾼다
  if(_homeSub && _homeSub.type!=='region' && el.dataset.pid){ const p=S.posts().find(x=>x.id===el.dataset.pid); return {type:_homeSub.type, g:_homeSub.g, p:p||null}; }
  if(el.dataset.hot){ const g=_hotPlaceCache[el.dataset.hot]; if(!g) return null; const pid=el.dataset.curPid; const p=pid?(g.posts||[]).find(x=>x.id===pid):null; return {type:'hot',g,p:p||null}; }
  if(el.dataset.popular){ const g=_hotPlaceCache[el.dataset.popular]; return g?{type:'popular',g}:null; }
  if(el.dataset.pid){ const p=S.posts().find(x=>x.id===el.dataset.pid); return p?{type:'post',p}:null; }
  if(el.dataset.place){ const g=_hotPlaceCache[el.dataset.place]; return g?{type:'popular',g}:null; }   // 레거시 핫플 카드
  return null;
}
function _activeKey(a){ return a?(a.type+':'+(a.p?a.p.id:'')+':'+(a.g?a.g.key:'')):'-'; }
// 활성 대상이 바뀌면 지도를 거기로. post/popular = 선호 스케일로 그 점 중심, hot = 범위가 다 보이게.
// 지도 말풍선 — 지금 보고 있는 카드의 위치 이름 + 같은 위치 다른 글 수(+N) + 그 글들 사진 작게. 누르면 그 위치의 장소 페이지.
let _homeBubble=null, _srchBubble=null;
function _mapPostBubble(mapRef, p, old){
  if(old){ try{ old.setMap(null); }catch(e){} }
  if(!mapRef || !p || !_validLatLng(p.lat,p.lng)) return null;
  const named=_realPlaceName(p.place);
  // +N = 그 글 자리 10m 안의 다른 글(이름과 상관없이, 12-24 사용자)
  const others=_postsAtPlace({name:'', lat:p.lat, lng:p.lng, r:SPOT_BUB_M, spot:true}).filter(x=>x.id!==p.id);
  const thumbs=others.map(x=>_postImgs(x)[0]).filter(Boolean).slice(0,3);
  const el=document.createElement('div'); el.className='map-bub'+(others.length?' tap':'');
  const nameEl=document.createElement('b'); nameEl.textContent=named?p.place:(_isAddrName(p.place||'')&&_dongFromAddr(p.place))||'…'; el.appendChild(nameEl);
  if(!named && !(_isAddrName(p.place||'')&&_dongFromAddr(p.place))) _dongName(p.lat,p.lng,nm=>{ if(nm) nameEl.textContent=nm; });
  if(others.length){
    const n=document.createElement('span'); n.className='mb-n'; n.textContent='+'+others.length; el.appendChild(n);
    if(thumbs.length){ const t=document.createElement('span'); t.className='mb-th'; thumbs.forEach(src=>{ const i=document.createElement('img'); i.src=src; i.alt=''; t.appendChild(i); }); el.appendChild(t); }
    el.onclick=(e)=>{ e.stopPropagation(); openPlacePage({name:named?p.place:(nameEl.textContent+' 근처'), lat:p.lat, lng:p.lng, r:SPOT_BUB_M, spot:true}); };
  }
  const bub=new kakao.maps.CustomOverlay({position:kll(p.lat,p.lng), content:el, yAnchor:2.05, zIndex:9}); bub.setMap(mapRef); return bub;
}
// 범위 원이 지도를 붙잡아 두는 것은 원이 '어디인지' 보일 만큼 작을 때만(3km 이하).
//  그보다 넓으면(10km·30km 등) 원 전체를 보는 지도는 너무 멀어서 핀이 바뀌어도 알아볼 수 없다 → 보는 글로 간다(12-21 사용자: '30km로 넓히니 글을 넘겨도 지도가 안 움직인다').
const CIRCLE_HOLD_MAX_M=3000;
function _circleHolds(R){ return (R||0)<=CIRCLE_HOLD_MAX_M; }
function _homeNearCircleOn(){ return !_homeSub && RADIUS<99999 && !!(FEED_LOC||LOC); }   // ◎를 눌렀는지와 상관없이(12-27)
function _homeFocusActive(a, instant){
  if(!homeMapObj || !a) return;
  const lat=a.p?a.p.lat:a.g.lat, lng=a.p?a.p.lng:a.g.lng;
  if(!_validLatLng(lat,lng)) return;
  if(typeof _meHold!=='undefined' && _meHold && !_homeSub){   // ◎를 누른 뒤: 지도는 내 위치 그대로, 표시만 다시 그린다(글 쪽을 만지면 풀림)
    refreshHomeMapPins(); if(_homeBubble){ try{ _homeBubble.setMap(null); }catch(e){} _homeBubble=null; } return; }
  if(_mapOptEditing('home') && _homeNearCircleOn()){   // 범위를 고르는 중(창이 열림): 내 범위 원이 다 보이게 그대로(보던 것이 핫플 묶음이어도)
    const c0=FEED_LOC||LOC; homeMapObj.setLevel(_rangeLevel(RADIUS)); homeMapObj.setCenter(kll(c0.lat,c0.lng));
  } else if(a.type==='hot'){
    const lv=_rangeLevel(a.g.radius||HOT_RANGE_M);
    if(homeMapObj.getLevel()!==lv) homeMapObj.setLevel(lv);
    const c=kll(a.g.lat,a.g.lng); instant?homeMapObj.setCenter(c):homeMapObj.panTo(c);
  } else {
    if(homeMapObj.getLevel()!==_focusLevel()) homeMapObj.setLevel(_focusLevel());
    const c=kll(lat,lng); instant?homeMapObj.setCenter(c):homeMapObj.panTo(c);
  }
  refreshHomeMapPins();
  // 일반 글 카드일 때만 말풍선(🔥·⭐·🎪 섹션은 섹션 머리에 이름이 이미 있음)
  _homeBubble=_mapPostBubble(homeMapObj, (a.p && !a.g)?a.p:null, _homeBubble);
}
function _setHomeActive(a, instant){
  const k=_activeKey(a);
  if(k===_homeActiveKey) return;
  _homeActiveKey=k; _homeActive=a; _popActiveId=(a&&a.p)?a.p.id:null;
  _homeFocusActive(a, instant);
}
// 스크롤 → 활성 갱신(전국·내 주변 공통: "피드를 내려서 다른 피드로 가면 자동으로 그 피드가 위치한 곳으로 이동")
function _onHomeFeedScroll(){
  if(!homeMapReady || !homeMapObj) return;
  if(_gripHold==='home') return;   // 지도 크기를 바꾼 직후엔 보던 글 그대로
  if(_homeScrollRAF) return;
  _homeScrollRAF=requestAnimationFrame(()=>{
    _homeScrollRAF=0;
    const el=_homeFeedItemAt(); if(!el) return;
    const a=_activeFromEl(el); if(!a) return;
    _setHomeActive(a,false);
  });
}
// 피드를 새로 그린 직후: 첫 항목을 활성으로(지도가 바로 그 위치를 보여준다)
function _homeSyncFirst(){
  if(!homeMapObj) return;
  const el=_homeFeedItemAt() || document.querySelector('#feedWrap [data-lat]');
  const a=_activeFromEl(el);
  _homeActiveKey=null;            // 강제 재적용
  if(a) _setHomeActive(a,true); else { _homeActive=null; refreshHomeMapPins(true); }
}

// 지도 게시물 핀 탭 → 상세
function newsPinTap(id){ openDetail(id); }

// ── 팔로우 저장/복원 ──
function _saveFollowing(){ try{ S.s('following',[..._uprofFollowed]); }catch(e){} }
function _loadFollowing(){
  const saved=S.g('following',null);
  if(saved && Array.isArray(saved)){ saved.forEach(id=>_uprofFollowed.add(id)); return; }
  // 처음엔 아무도 팔로우하지 않은 채로 시작(12-28 — 새로 가입한 사람은 빈 프로필. 예전엔 데모 사람 넷을 팔로우한 것으로 시작했다)
  _saveFollowing();
}

// 내 활동 기록 — 내가 하트 누른 게시물 + 내가 단 댓글 + 관심 표시한 축제(시간순)
function _myActivity(){
  const posts=S.posts(), acts=[];
  const likeTs=S.g('likeTs',{});
  posts.forEach(p=>{
    (p.cmts||[]).forEach(c=>{ if(c.uid===ME.id) acts.push({t:'cmt',ts:c.ts||p.ts,pid:p.id,txt:c.txt,uname:p.uname,ptxt:p.txt||p.place||''}); });
    if((p.likedBy||[]).includes(ME.id)) acts.push({t:'like',ts:likeTs[p.id]||p.ts,pid:p.id,uname:p.uname,ptxt:p.txt||p.place||''});
  });
  (S.g('favLog',[])||[]).forEach(f=>acts.push({t:'fav',ts:f.ts,sid:f.sid,title:f.title,place:f.place}));
  acts.sort((a,b)=>(b.ts||0)-(a.ts||0));
  return acts;
}
function renderMyActivity(){
  const w=document.getElementById('ntfWrap');
  // 내 활동(SVG) = 내가 한 것(좋아요·댓글·글·저장·관심) + 남이 나에게 한 것(댓글·좋아요·팔로우)
  const mine=_myActivity();
  const now=Date.now();
  S.posts().filter(p=>p.uid===ME.id).forEach(p=>mine.push({t:'post', pid:p.id, ts:p.ts, kind:p.kind, ptxt:p.txt, place:p.place}));
  savedPosts().forEach(sv=>{ const p=S.posts().find(x=>x.id===sv.pid); if(p) mine.push({t:'save', pid:p.id, ts:sv.ts||now, uname:p.uname, ptxt:p.txt, list:_bmkListName(sv.list)}); });
  savedPlaces().forEach(sp=>mine.push({t:'saveplace', ts:sp.ts||now, name:sp.name, spid:sp.id}));
  S.notifs().forEach(n=>mine.push({t:'in_'+(n.type||'cmt'), ts:n.ts, from:n.from, fromId:n.fromId, pid:n.pid, txt:n.txt, read:n.read}));
  const acts=mine.sort((a,b)=>b.ts-a.ts).slice(0,60);
  if(!acts.length){
    w.innerHTML=`<div class="empty"><div class="ei">✨</div><h4>활동 기록이 없어요</h4><p>글을 올리거나 하트·댓글·저장을 하면<br>여기에 쌓여요</p></div>`;
    return;
  }
  w.innerHTML=acts.map(a=>{
    let ico,cls,txt,onclick;
    if(a.t==='post'){
      ico=a.kind==='moment'?'⚡':'📌'; cls='ntf-ico-grad';
      txt=`${a.place?`<strong>${esc(a.place)}</strong>에 `:''}${a.kind==='moment'?'모먼트를':'핀을'} 남겼어요${a.ptxt?` · "${esc((a.ptxt||'').slice(0,24))}"`:''}`;
      onclick=`openDetail('${a.pid}')`;
    } else if(a.t==='save'){
      ico='🔖'; cls='ntf-ico-grad';
      txt=`<strong>${esc(a.uname||'게시물')}</strong>님의 게시물을 북마크했어요`;
      onclick=`openDetail('${a.pid}')`;
    } else if(a.t==='saveplace'){
      ico='📍'; cls='ntf-ico-grad';
      txt=`<strong>${esc(a.name)}</strong>${_josaP(a.name,'을/를')} 핀마크했어요`;
      onclick=`openSavedPlaceDetail('${a.spid}')`;
    } else if(a.t==='in_like'){
      ico='❤️'; cls='ntf-ico-red';
      txt=`<strong>${esc(a.from)}</strong>님이 내 게시물에 하트를 눌렀어요`;
      onclick=a.pid?`openDetail('${a.pid}')`:'';
    } else if(a.t==='in_follow'){
      ico='👋'; cls='ntf-ico-grad';
      txt=`<strong>${esc(a.from)}</strong>님이 나를 팔로우했어요`;
      onclick=a.fromId?`openUserProf('${a.fromId}')`:'';
    } else if(a.t==='in_cmt'){
      ico='💬'; cls='ntf-ico-grad';
      txt=`<strong>${esc(a.from)}</strong>님이 내 게시물에 댓글: "${esc(a.txt||'')}"`;
      onclick=a.pid?`openDetail('${a.pid}')`:'';
    } else if(a.t==='in_re'){   // 내가 댓글 단 글에 글쓴이가 댓글로 답함(12-30 사용자)
      ico='💬'; cls='ntf-ico-grad';
      txt=`<strong>${esc(a.from)}</strong>님이 내가 댓글 단 글에 답했어요: "${esc(a.txt||'')}"`;
      onclick=a.pid?`openDetail('${a.pid}')`:'';
    } else if(a.t==='like'){
      ico='❤️'; cls='ntf-ico-red';
      txt=`<strong>${esc(a.uname||'게시물')}</strong>님의 게시물에 하트를 눌렀어요${a.ptxt?` · "${esc((a.ptxt||'').slice(0,24))}"`:''}`;
      onclick=`openDetail('${a.pid}')`;
    } else if(a.t==='cmt'){
      ico='💬'; cls='ntf-ico-grad';
      txt=`<strong>${esc(a.uname||'게시물')}</strong>님의 게시물에 댓글: "${esc(a.txt)}"`;
      onclick=`openDetail('${a.pid}')`;
    } else {
      ico='🎪'; cls='ntf-ico-grad';
      txt=`<strong>${esc(a.title||'축제')}</strong>를 관심 축제로 저장했어요${a.place?` · ${esc(a.place)}`:''}`;
      onclick=`openFavEvent('${a.sid}')`;
    }
    return `<div class="ntf-item" onclick="${onclick}">
      <div class="ntf-icon ${cls}">${ico}</div>
      <div class="ntf-body"><div class="ntf-txt">${txt}</div><div class="ntf-time">${fmtTime(a.ts)}</div></div>
    </div>`;
  }).join('');
}
function openFavEvent(sid){ if(!_openEventBySid(sid)) toast('축제 정보를 불러오는 중이에요. 잠시 후 다시 시도해주세요'); }

