// ═══════════════════════════════════════════════
// FOLLOW LIST
// ═══════════════════════════════════════════════
const _DEMO_USERS=Object.keys(DEMO_PEOPLE).map(id=>({id, name:DEMO_PEOPLE[id].name, col:DEMO_PEOPLE[id].col}));   // 견본 사람 목록은 한 곳(js/10-demo.js의 DEMO_PEOPLE)에서
// 팔로워·팔로잉 목록 — 숫자와 목록이 같은 자료에서 나온다(js/10-demo.js의 followersOf·followingOf).
//  (12-27 밤 점검 — 예전엔 '팔로워 413명'이라 쓰고 목록은 늘 8줄이었다)
function _userBrief(id){
  if(ME && id===ME.id) return {id, name:ME.name, col:ME.col, isMe:true};
  const d=DEMO_PEOPLE[id]; if(d) return {id, name:d.name, col:d.col};
  const p=S.posts().find(x=>x.uid===id); return {id, name:p?p.uname:'알 수 없는 사용자', col:p?p.col:'c0'};
}
function openFollowList(uid,type){
  const isFollowers=type==='followers';
  const ids=isFollowers?followersOf(uid):followingOf(uid);
  document.getElementById('flTitle').textContent=(isFollowers?'팔로워':'팔로잉')+' '+fmtCount(ids.length)+'명';
  _flAllUsers=ids.map(_userBrief);
  _flEmptyTxt=isFollowers?'아직 팔로워가 없어요':'아직 팔로우한 사람이 없어요';
  const s=document.getElementById('flSearch'); if(s) s.value='';   // 열 때마다 검색어 초기화
  renderFlList('');
  openM('follow-list');
}
// 팔로우 목록을 이름(또는 @아이디)으로 필터링해 렌더
let _flAllUsers=[], _flEmptyTxt='';
function filterFollowList(q){ renderFlList(q); }
function renderFlList(q){
  const el=document.getElementById('flList'); if(!el) return;
  const query=(q||'').trim().toLowerCase();
  const items=_flAllUsers.filter(u=>
    !query || (u.name||'').toLowerCase().includes(query) || ('@'+_handleOf(u.id)).toLowerCase().includes(query));
  if(!items.length){ el.innerHTML=`<div class="fl-empty">${(!query && !_flAllUsers.length)?_flEmptyTxt:'검색 결과가 없어요'}</div>`; return; }
  el.innerHTML=items.map(u=>`
    <div class="fl-item" onclick="${u.isMe?`history.back();setTimeout(()=>goTab('profile'),50)`:`openUserProf('${u.id}')`}">
      ${avHtml(u.isMe?ME.id:u.id, u.name, u.col, 'm')}
      <div class="fl-info">
        <div class="fl-name">${esc(u.name)}${(u.isMe&&u.name!=='나')?' <span style="font-size:10px;color:var(--text2);font-weight:700">나</span>':''}</div>
        <div class="fl-id">@${esc(_handleOf(u.id))}</div>
      </div>
    </div>`).join('');
}

// ═══════════════════════════════════════════════
// 다른 사람 프로필 — 화면은 내 프로필과 하나(js/07-profile.js의 _PV·pvSetMode·openUserProf).
//  여기엔 다른 사람 프로필에만 있는 [팔로우]·[메시지]만 남긴다.
// ═══════════════════════════════════════════════
let _curUserProf=null;
const _uprofFollowed=new Set();
function toggleFollow(){
  if(!_curUserProf) return;
  const uid=_curUserProf.uid;
  const wasFollowing=_uprofFollowed.has(uid);
  if(wasFollowing) _uprofFollowed.delete(uid); else _uprofFollowed.add(uid);
  _saveFollowing();   // 팔로우 변경 저장(팔로잉 피드에 반영)
  _pvFillHead(_PV.other);                        // 버튼·팔로워 수·목록 열기 가능 여부
  if(_PV.me.uid) _pvFillHead(_PV.me);            // 내 팔로잉 수
  toast(wasFollowing?'팔로우를 취소했어요.':`${_curUserProf.uname} 님을 팔로우했어요`);
  if(_newsInited && typeof renderNewsFeed==='function'){ renderNewsFeed(); if(newsMapReady) refreshNewsMapPins(); }
}

// 프로필의 [메시지] = 그 프로필 위에 채팅을 연다 → 뒤로 = 보던 프로필 그대로
//  (12-27 밤 점검 — 예전엔 프로필을 닫고 메시지 탭으로 옮겨 가서, 채팅에서 뒤로 가면 메시지 목록 → 홈이었다. 보던 프로필이 사라짐)
function openDMFromProf(){
  if(!_curUserProf) return;
  const u={uid:_curUserProf.uid, name:_curUserProf.uname, col:_curUserProf.col};
  const chat=document.getElementById('chatView');
  if(chat && chat.classList.contains('open')){
    // 채팅 위에 뜬 프로필(채팅 머리의 이름을 눌러 온 곳)에서 누른 것: 같은 사람이면 프로필만 닫아 그 채팅이 다시 보이게
    if(dmPartner && dmPartner.id===u.uid){ history.back(); return; }
    _pendingDM=u; history.back(); return;   // 다른 사람이면 예전처럼: 쌓인 것을 다 닫고 메시지 탭에서 새 채팅
  }
  _chatOverProf(true);
  openDM(u.uid,u.name,u.col);
}
// 채팅과 다른 사람 프로필은 나중에 연 것이 위에 온다(둘은 화면 위에 따로 뜨는 판이라 순서를 직접 정해 준다)
function _chatOverProf(on){ const c=document.getElementById('chatView'); if(c) c.style.zIndex=on?'840':''; }
function _profOverChat(on){
  const u=document.getElementById('userProf'), t=document.getElementById('tbar');
  if(u) u.style.zIndex=on?'850':''; if(t) t.style.zIndex=on?'860':'';
}

async function delPost(id){
  if(!await uiAsk('게시물을 삭제할까요?',{ok:'삭제',danger:true})) return;
  S.setPosts(S.posts().filter(p=>p.id!==id));
  // 상세 창에서 지웠으면 그 창도 닫는다(지운 글이 창에 남아 있지 않게)
  try{ const mo=document.getElementById('mo-detail'); if(mo && mo.classList.contains('on') && activeDetailPid===id) history.back(); }catch(e){}
  renderFeed(); renderProfile();
  if(mapReady) refreshMapPins();
  toast('게시물이 삭제됐어요.');
}

