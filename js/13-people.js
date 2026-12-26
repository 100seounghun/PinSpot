// ═══════════════════════════════════════════════
// FOLLOW LIST
// ═══════════════════════════════════════════════
const _DEMO_USERS=[
  {id:'d1',name:'김민준',col:'c0'},{id:'d2',name:'이서연',col:'c4'},
  {id:'d3',name:'박지호',col:'c2'},{id:'d4',name:'최수아',col:'c1'},
  {id:'d5',name:'정태양',col:'c3'},{id:'d6',name:'한가영',col:'c6'},
  {id:'d7',name:'오세훈',col:'c5'},{id:'d8',name:'유나',col:'c4'},
  {id:'d9',name:'도윤',col:'c0'},{id:'d10',name:'서아',col:'c6'},
  {id:'d11',name:'민재',col:'c3'},{id:'d12',name:'지아',col:'c5'},
];
function openFollowList(uid,type){
  const isFollowers=type==='followers';
  const {followers,following}=fakeFollowStats(uid);
  const meFollows=uid!==ME.id&&_uprofFollowed.has(uid);
  const total=(isFollowers?followers+(meFollows?1:0):following+(uid===ME.id?_uprofFollowed.size:0));
  document.getElementById('flTitle').textContent=(isFollowers?'팔로워':'팔로잉')+' '+fmtCount(total)+'명';
  let list=[];
  if(isFollowers&&meFollows) list.push({id:ME.id,name:ME.name,col:ME.col,isMe:true});
  if(!isFollowers&&uid===ME.id){
    _uprofFollowed.forEach(fid=>{
      const p=S.posts().find(x=>x.uid===fid);
      if(p&&!list.find(l=>l.id===fid)) list.push({id:fid,name:p.uname,col:p.col});
    });
  }
  let h=0; for(let i=0;i<uid.length+type.length;i++) h=Math.imul(h,37)+(uid+type).charCodeAt(i)|0; h=Math.abs(h);
  const shuffled=[..._DEMO_USERS].filter(u=>u.id!==uid).sort((a,b)=>((h^a.id.charCodeAt(1)*7919)&0xffff)-((h^b.id.charCodeAt(1)*7919)&0xffff));
  shuffled.forEach(u=>{ if(!list.find(l=>l.id===u.id)) list.push(u); });
  _flAllUsers=list.slice(0,8);
  const s=document.getElementById('flSearch'); if(s) s.value='';   // 열 때마다 검색어 초기화
  renderFlList('');
  openM('follow-list');
}
// 팔로우 목록을 이름(또는 @아이디)으로 필터링해 렌더
let _flAllUsers=[];
function filterFollowList(q){ renderFlList(q); }
function renderFlList(q){
  const el=document.getElementById('flList'); if(!el) return;
  const query=(q||'').trim().toLowerCase();
  const items=_flAllUsers.filter(u=>
    !query || (u.name||'').toLowerCase().includes(query) || ('@'+u.id).toLowerCase().includes(query));
  if(!items.length){ el.innerHTML='<div class="fl-empty">🔍 검색 결과가 없어요</div>'; return; }
  el.innerHTML=items.map(u=>`
    <div class="fl-item" onclick="${u.isMe?`history.back();setTimeout(()=>goTab('profile'),50)`:`openUserProf('${u.id}')`}">
      ${avHtml(u.isMe?ME.id:u.id, u.name, u.col, 'm')}
      <div class="fl-info">
        <div class="fl-name">${esc(u.name)}${u.isMe?' <span style="font-size:10px;color:var(--text2);font-weight:700">나</span>':''}</div>
        <div class="fl-id">@${u.id}</div>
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

