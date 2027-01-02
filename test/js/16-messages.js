// ═══════════════════════════════════════════════
// MESSAGES / DM
// ═══════════════════════════════════════════════
const DEMO_CONTACTS=['d1','d2','d3','d4','d5'].map(id=>({id, name:DEMO_PEOPLE[id].name, col:DEMO_PEOPLE[id].col}));

let dmPartner=null;

const DMS={
  all:()=>S.g('dms',{}),
  set:v=>S.s('dms',v),
  get:id=>{ const a=DMS.all(); return a[id]||{msgs:[],unread:0}; },
  save:(id,d)=>{ const a=DMS.all(); a[id]=d; return DMS.set(a); }
};

// 메시지 목록 = 대화를 나눈 사람 전부(최근 대화가 위) + 아직 대화가 없는 추천 상대.
//  (12-27 밤 점검 — 예전엔 정해 둔 다섯 사람만 그려서, 다른 사람 프로필에서 [메시지]로 보낸 대화가 목록에 안 나왔다)
function _dmPeople(){
  const all=DMS.all(), seen=new Set(), out=[];
  const who=id=>{ const c=DEMO_CONTACTS.find(x=>x.id===id); if(c) return c;
    const p=S.posts().find(x=>x.uid===id); if(p) return {id, name:p.uname, col:p.col};
    const d=all[id]||{}; return {id, name:d.name||'알 수 없는 사용자', col:d.col||'c0'}; };
  Object.keys(all).filter(id=>(all[id].msgs||[]).length).sort((a,b)=>{ const la=all[a].msgs, lb=all[b].msgs; return (lb[lb.length-1].ts||0)-(la[la.length-1].ts||0); })
    .forEach(id=>{ seen.add(id); out.push(who(id)); });
  if(DEMO_REAL) DEMO_CONTACTS.forEach(c=>{ if(!seen.has(c.id)) out.push(c); });   // 데모를 끄면 모르는 데모 사람도 없다
  return out;
}
function renderMessages(){
  const wrap=document.getElementById('dmListWrap');
  const all=DMS.all();
  wrap.innerHTML=_dmPeople().map(c=>{
    const dm=all[c.id]||{msgs:[],unread:0};
    const last=(dm.msgs||[])[dm.msgs?dm.msgs.length-1:-1];
    return `<div class="dm-item" onclick="openDM('${c.id}','${escJs(c.name)}','${c.col}')">
      ${avHtml(c.id,c.name,c.col,'m')}
      <div class="dm-meta">
        <div class="dm-name">${esc(c.name)}${_demoTag(c.id)}</div>
        <div class="dm-preview">${last?esc((last.uid===ME.id?'나: ':'')+last.txt.slice(0,40)):'대화를 시작해 보세요'}</div>
      </div>
      ${last?`<div class="dm-time">${fmtTime(last.ts)}</div>`:''}
      ${(dm.unread||0)>0?'<div class="dm-unread"></div>':''}
    </div>`;
  }).join('');
}

function updateMsgBadge(){
  const total=Object.values(DMS.all()).reduce((s,d)=>s+(d.unread||0),0);
  const b=document.getElementById('msgBadge');
  if(b){b.textContent=total;b.style.display=total>0?'flex':'none';}
}

function openDM(id,name,col){
  dmPartner={id,name,col};
  setAvatar(document.getElementById('chatAv'),{id,name,col},'m');
  document.getElementById('chatName').textContent=name;
  const dm=DMS.get(id);
  dm.unread=0; DMS.save(id,dm);
  updateMsgBadge();
  renderChat();
  document.getElementById('chatView').classList.add('open');
  _pushHistory({type:'chatView'});
  // 채팅방 진입 시 키보드를 자동으로 올리지 않는다(내용 가림 방지).
  // 키보드는 입력창(chatInp)을 직접 탭했을 때만 올라온다.
}

function closeDM(){
  document.getElementById('chatView').classList.remove('open');
  dmPartner=null;
  try{ _chatOverProf(false); }catch(e){}
  renderMessages();
}

// 채팅 머리의 상대 이름·사진을 누르면 그 사람 프로필.
//  · 그 사람 프로필에서 [메시지]로 온 채팅이면: 채팅만 닫아 밑에 있던 프로필이 다시 보이게.
//  · 메시지 목록에서 연 채팅이면: 채팅 위에 프로필을 띄운다 → 뒤로 = 보던 채팅 그대로
//    (12-27 밤 점검 — 예전엔 채팅을 닫고 프로필을 열어서, 프로필에서 뒤로 가면 채팅이 아니라 메시지 목록이었다).
//  채팅 상대는 글이 없을 수 있어 이름·색을 같이 넘긴다(openUserProf가 '게시물 없음'으로 튕기지 않게).
function openChatPartnerProf(){
  if(!dmPartner) return;
  const up=document.getElementById('userProf');
  if(up && up.classList.contains('open')){
    if(_curUserProf && _curUserProf.uid===dmPartner.id){ history.back(); return; }
    _pendingProf={uid:dmPartner.id, uname:dmPartner.name, col:dmPartner.col}; history.back(); return;   // 다른 사람 프로필이 밑에 있으면 예전처럼
  }
  try{ _profOverChat(true); }catch(e){}
  openUserProf(dmPartner.id,{uname:dmPartner.name,col:dmPartner.col});
}

function renderChat(){
  if(!dmPartner) return;
  const dm=DMS.get(dmPartner.id);
  const wrap=document.getElementById('chatMsgs');
  if(!(dm.msgs||[]).length){
    wrap.innerHTML=`<div class="empty"><div class="ei"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${_LI['💬']}</svg></div>
      <h4>${esc(dmPartner.name)}님께 메시지를 보내 보세요</h4><p>아래 칸에 쓰면 바로 보내져요</p></div>`;
    return;
  }
  wrap.innerHTML=dm.msgs.map(m=>{
    const mine=m.uid===ME.id;
    return `<div class="cbw ${mine?'me':'them'}">
      <div class="cb ${mine?'me':'them'}">${esc(m.txt)}</div>
      <span class="cb-time">${fmtTime(m.ts)}</span>
    </div>`;
  }).join('');
  setTimeout(()=>{ wrap.scrollTop=wrap.scrollHeight; },50);
}

// 견본 답장 — 무슨 말을 보내도 어색하지 않은 말만(12-27 밤 점검: '몇 시까지 해요?'에 '네, 맞아요!'가 돌아왔다). 서버가 생기면 없앤다.
const _DM_REPLIES=['메시지 고마워요! 조금 이따 답장할게요','앗 지금 밖이라 이따 자세히 답할게요','확인했어요, 조금만 기다려 주세요','오 반가워요! 이따 답장 드릴게요'];

function sendDM(){
  const inp=document.getElementById('chatInp');
  const txt=inp.value.trim();
  if(!txt){ try{ inp.focus({preventScroll:true}); }catch(e){} return; }   // 빈 채로 보내기 = 쓰는 칸에 커서
  if(!dmPartner) return;
  const dm=DMS.get(dmPartner.id);
  if(!dm.msgs) dm.msgs=[];
  dm.msgs.push({uid:ME.id,txt,ts:Date.now()});
  dm.name=dmPartner.name; dm.col=dmPartner.col;   // 목록에 그릴 이름·색
  if(DMS.save(dmPartner.id,dm)===false) return;   // 저장 못 함 — 쓴 글은 그대로 둔다
  inp.value='';
  renderChat();
  const pid=dmPartner.id;
  setTimeout(()=>{
    const dm2=DMS.get(pid);
    dm2.msgs.push({uid:pid,txt:_DM_REPLIES[Math.floor(Math.random()*_DM_REPLIES.length)],ts:Date.now()});
    const isOpen=document.getElementById('chatView').classList.contains('open')&&dmPartner&&dmPartner.id===pid;
    if(!isOpen) dm2.unread=(dm2.unread||0)+1;
    DMS.save(pid,dm2);
    if(!isOpen){ updateMsgBadge(); if(CURTAB==='messages') renderMessages(); }   // 저장한 뒤에 센다(12-27 밤 점검 — 저장 전에 세어서 답장이 와도 메시지 탭에 숫자가 안 떴다). 목록을 보고 있으면 목록도 바로
    if(isOpen) renderChat();
  },800+Math.random()*1200);
}

// 화면의 '방금 전·N분 전'을 1분마다 갱신
setInterval(()=>{ document.querySelectorAll('.pc-time[data-ts]').forEach(e=>{ const t=fmtTime(+e.dataset.ts); if(e.textContent!==t) e.textContent=t; }); _moBarTick(); },60000);
// 예전에 중복으로 쌓인 내 체크인 정리(같은 곳은 가장 최근 것 1개만)
function _dedupeMyCheckins(){
  const list=S.g('checkins',[]), me=ME&&ME.id; if(!me||!list.length) return;
  const mine=list.filter(c=>c.uid===me).sort((a,b)=>b.ts-a.ts), keep=[];
  mine.forEach(c=>{ const nm=(c.place||'').replace(/\s+/g,''); if(!keep.some(k=>(c.placeId&&k.placeId===c.placeId)||(nm&&(k.place||'').replace(/\s+/g,'')===nm&&dist(c.lat,c.lng,k.lat,k.lng)<=300)||dist(c.lat,c.lng,k.lat,k.lng)<=50)) keep.push(c); });
  if(keep.length!==mine.length) S.s('checkins', list.filter(c=>c.uid!==me).concat(keep));
}
// 직접 고른 위치가 저장돼 있으면 시작 화면 없이 그 위치로 바로 시작
document.addEventListener('DOMContentLoaded',()=>{ if(window._jsFail) return; const m=S.g('manualLoc',null); if(m && _validLatLng(m.lat,m.lng) && !LOC){ LOC={lat:m.lat,lng:m.lng}; _gpsReal=false; boot(); } });
// 다시 연 사람은 처음 화면([위치 허용하고 시작하기])을 건너뛴다(12-27 밤 점검 — 앱을 열 때마다 그 버튼을 또 눌러야 했다):
//  전에 시작한 적이 있고(내 정보가 저장돼 있음) 브라우저가 위치를 이미 허락한 상태일 때만 저절로 위치를 받아 시작한다.
//  허락을 다시 물어야 하는 상태(처음·거부)면 처음 화면 그대로 — 물어보는 창은 사람이 버튼을 눌렀을 때만 뜨게.
document.addEventListener('DOMContentLoaded',()=>{ try{ if(window._jsFail) return;   // (앱 파일을 못 받았으면 시작하지 않는다) 지도 파일이 늦어도 기다리지 않게 load가 아니라 DOMContentLoaded(12-28)
  if(LOC || !S.g('me',null) || S.g('manualLoc',null)) return;
  if(!(navigator.permissions && navigator.permissions.query)) return;
  navigator.permissions.query({name:'geolocation'}).then(r=>{ if(r && r.state==='granted' && !LOC && typeof reqLoc==='function') reqLoc(); }).catch(()=>{});
}catch(e){} });
// ESC / back button — routes through history so the stack stays in sync
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && _backStack.length>0) history.back();
});

window.addEventListener('popstate', e=>{
  if(_histSkip){ _histSkip--; if(!_histSkip && _histAfter){ const f=_histAfter; _histAfter=null; f(); } return; }   /* 하단 탭이 기록을 한꺼번에 되감는 중 */
  // 확인·입력 창(uiAsk)이 떠 있을 때 뒤로가기 = 그 창만 취소. 밑의 화면·창은 그대로 둔다
  // (12-25 점검: 예전엔 확인 창은 남고 그 밑의 창이 닫혔다) — 브라우저는 이미 한 칸 뒤로 갔으니 기록을 한 칸 다시 채워 둔다
  { const ask=document.querySelector('.ui-ask'); if(ask && typeof ask._cancel==='function'){ try{ history.pushState({depth:_backStack.length},''); }catch(_){ } ask._cancel(); return; } }
  // 작은 창(모먼트·핀 고르기, 사진 넣기 메뉴, [지도 설정])이 떠 있을 때 뒤로가기 = 그 창만 닫기(1-2 — 창은 남고 밑의 장소 화면이 닫혔다)
  { const mk=document.getElementById('mkPop'), ad=document.getElementById('mkAddPop'), mp=document.getElementById('mapOptPanel'), a=mk&&mk.style.display==='flex', b=ad&&ad.classList.contains('on');
    if((a||b||mp) && _backStack.length){ if(a) mk.style.display='none'; if(b) ad.classList.remove('on'); if(mp) _closeMapOpt(); try{ history.pushState({depth:_backStack.length},''); }catch(_){ } return; } }
  const entry = _backStack.pop();
  if(!entry) return;
  _poppingHistory = true;
  if(entry.type==='modal'){
    if(entry.id==='locpick') closeLocPick();
    else closeM(entry.id);
  } else if(entry.type==='svEdit'){
    try{ _svsBack(); }catch(_){ }
  } else if(entry.type==='evtDetail'){
    closeEvtDetail();
  } else if(entry.type==='evtFull'){
    closeEvtFull();
  } else if(entry.type==='userProf'){
    _uprofBack();   // 아래에 다른 프로필이 있으면 그 프로필로, 없으면 닫기
    if(entry.fl) _flReturn(entry.fl);   // 팔로우 목록에서 연 프로필이면 보던 목록으로
  } else if(entry.type==='homeSub'){
    homeExitSubMode(true);          // 핫플/명소 더보기 모드 → 뒤로
    if(entry.after){ try{ entry.after(); }catch(e){} }   // 프로필의 저장 줄에서 연 축제: 뒤로 = 보던 프로필(_openSaved)
  } else if(entry.type==='chatView'){
    closeDM();
  } else if(entry.type==='imgViewer'){
    closeImgViewer();
  } else if(entry.type==='mapview'){
    // 지도 보기 → 뒤로: 이전 탭으로 돌아가고, 숨겨둔 오버레이(행사 상세 등)를 그대로 복원
    goTab(entry.prevTab||'home', false);
    (entry.restore||[]).forEach(o=>{ if(o.el) o.el.classList.add(o.cls); });
  } else if(entry.type==='screen'){
    // 공통 내비게이션(pushScreen)으로 쌓인 화면 — 등록된 닫기 콜백 호출
    if(typeof entry.close==='function') entry.close();
  } else if(entry.type==='tab'){
    goTab(entry.tab, false); if(entry.after) entry.after();   // 설정에서 온 프로필: 뒤로 = 보던 설정
  }
  _syncScr();
  setTimeout(()=>{
    _poppingHistory=false;
    const stillOpen=()=>document.querySelector('.overlay.on') || document.querySelector('#evtDetail.open, #evtFull.open, #userProf.open, #chatView.open');
    if(_pendingDM){
      // 프로필 등이 다 닫히면 메시지 탭 위에 채팅을 연다
      if(stillOpen()){ history.back(); }
      else { const dm=_pendingDM; _pendingDM=null; goTab('messages'); openDM(dm.uid,dm.name,dm.col); }
    } else if(_pendingProf){
      // 채팅 등이 다 닫히면 상대방 프로필을 연다
      if(stillOpen()){ history.back(); }
      else { const p=_pendingProf; _pendingProf=null; openUserProf(p.uid,{uname:p.uname,col:p.col}); }
    } else if(_pendingWriteLoc){
      // 축제 상세 등이 다 닫히면 글쓰기 화면을 열고 위치를 축제 장소로 설정
      if(stillOpen()){ history.back(); }
      else {
        const loc=_pendingWriteLoc; _pendingWriteLoc=null;
        goTab('post'); setPostKind('pin'); postScope='spot'; postLoc=Object.assign({},loc,{fixed:true}); updateLocTxt(); _mkFixedStart();
        toast(loc.name+' 위치로 설정했어요');
      }
    }
  },0);
});

// ── 새 버전 저절로 받기(12-23 고장 수정) ──
// 실제 주소(GitHub Pages)는 휴대폰에 화면을 최대 10분 넣어 두게 해서, 올린 지 몇 분이 지나도 예전 판이 보였다.
// 앱을 열 때와 다른 앱에 갔다 돌아올 때 서버의 버전 시각(#appVer)을 새로 받아 비교하고,
// 다르면 새 주소로 다시 연다(글을 쓰는 중이거나 창이 열려 있으면 알림만). 같은 버전으로 두 번 다시 열지는 않는다.
function _verCheck(){
  try{
    if(!/github\.io$/.test(location.hostname)) return;          // 실제 주소에서만(미리보기·내 컴퓨터 제외)
    const cur=(document.getElementById('appVer')||{}).textContent||''; if(!cur) return;
    fetch(location.pathname+'?vc='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(h=>{
      const m=h&&h.match(/id="appVer"[^>]*>([^<]*)/); if(!m) return;
      const nv=m[1].trim(); if(!nv || nv===cur.trim()) return;
      if(sessionStorage.getItem('verTried')===nv) return;
      const busy=(typeof CURTAB!=='undefined'&&CURTAB==='post') || document.querySelector('.overlay.on,.ui-ask,body[data-augo],#au.on:not([data-v=wel])');
      if(busy){ if(typeof toast==='function') toast('새 버전이 있어요 · 앱을 다시 열면 바뀌어요'); return; }
      sessionStorage.setItem('verTried',nv);
      location.replace(location.pathname+'?r='+Date.now()+location.hash);
    }).catch(()=>{});
  }catch(e){}
}
(function(){
  try{ const u=new URL(location.href); if(u.searchParams.has('r')){ u.searchParams.delete('r'); history.replaceState(history.state,'',u.pathname+(u.search||'')+u.hash); } }catch(e){}
  setTimeout(_verCheck,2500);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) _verCheck(); });
})();
