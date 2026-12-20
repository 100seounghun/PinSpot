// ═══════════════════════════════════════════════
// FOLLOW LIST
// ═══════════════════════════════════════════════
const _DEMO_USERS=[
  {id:'d1',name:'김민준',col:'c0'},{id:'d2',name:'이서연',col:'c4'},
  {id:'d3',name:'박지호',col:'c2'},{id:'d4',name:'최수아',col:'c1'},
  {id:'d5',name:'정태양',col:'c3'},{id:'d6',name:'한가영',col:'c6'},
  {id:'d7',name:'오세훈',col:'c5'},
];
function openMeFollowList(type){ openFollowList(ME.id,type); }
// 타인 프로필: 내가 그 사람을 팔로우한 경우에만 목록을 볼 수 있다.
function openUprofFollowList(type){
  if(!_curUserProf) return;
  if(!_uprofFollowed.has(_curUserProf.uid)){
    toast('팔로우하면 이 사람의 팔로워·팔로잉 목록을 볼 수 있어요.');
    return;
  }
  openFollowList(_curUserProf.uid,type);
}
// 팔로우 여부에 따라 타인 프로필의 팔로워/팔로잉 통계 클릭 활성/비활성 표시 갱신
function _updateUprofFollowGating(){
  if(!_curUserProf) return;
  const following=_uprofFollowed.has(_curUserProf.uid);
  ['upStFrBox','upStFgBox'].forEach(id=>{
    const el=document.getElementById(id);
    if(!el) return;
    el.classList.toggle('clickable', following);
    el.classList.toggle('locked', !following);
    el.title = following ? '' : '팔로우하면 목록을 볼 수 있어요';
  });
}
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
// USER PROFILE PANEL
// ═══════════════════════════════════════════════
let _curUserProf=null;
let uprofMapObj=null, uprofMapMarkers=[], _uprofActivePid=null, _uprofSpyHandler=null;
const _uprofFollowed=new Set();

// openUserProf(uid, fallback?)
//   fallback = {uname, col} — 게시물이 없는 상대(예: 채팅 데모 상대)의 프로필을 열 때 사용.
//   fallback 이 없고 게시물도 없으면 예전처럼 토스트 후 리턴.
function openUserProf(uid, fallback){
  // 창(알림·글 상세 등) 안에서 사람을 누르면: 창을 닫고 그 사람 프로필로(안 닫으면 프로필이 창 뒤에 열려 안 보임)
  document.querySelectorAll('.overlay.on').forEach(o=>{ try{ closeM(o.id.replace(/^mo-/,'')); }catch(e){ o.classList.remove('on'); } });
  if(uid===ME.id){ goTab('profile'); return; }
  const posts=S.posts().filter(p=>p.uid===uid).sort((a,b)=>b.ts-a.ts);
  if(!posts.length && !fallback){ toast('이 사용자의 게시물이 없어요.'); return; }
  const u = posts[0] || {uname: fallback.uname, col: fallback.col};
  _curUserProf={uid,uname:u.uname,col:u.col};

  document.getElementById('uprofHdrName').textContent=u.uname;
  setAvatar(document.getElementById('uprofAv'),{id:uid,name:u.uname,col:u.col},'m');
  // 이름은 상단 헤더(uprofHdrName)에만 표시 — 프로필 영역엔 아이디만.
  document.getElementById('uprofId').textContent='@'+uid;
  const{followers:uFr,following:uFg}=fakeFollowStats(uid);
  document.getElementById('upStFr').textContent=fmtCount(uFr+(_uprofFollowed.has(uid)?1:0));
  document.getElementById('upStFg').textContent=fmtCount(uFg);

  const isFollowing=_uprofFollowed.has(uid);
  const btn=document.getElementById('uprofFollowBtn');
  btn.textContent=isFollowing?'팔로잉':'팔로우';
  btn.className='follow-btn'+(isFollowing?' following':'');
  _updateUprofFollowGating();   // 팔로우 여부에 따라 목록 클릭 활성/비활성

  _uprofActivePid=null;
  setUprofFilter('pin',posts);

  const el=document.getElementById('userProf');
  el.classList.add('open'); el.scrollTop=0;
  _pushHistory({type:'userProf'});
  setTimeout(()=>initUprofMap(_uprofCurList.filter(p=>!p.area)),340);
}

// 다른 사람 프로필: 핀만 타임라인에 노출. 살아있는(24h) 모먼트는 상단 스와이프 스트립으로.
let _uprofCurList=[], _uprofFilter='pin';
// 체크인 목록보기 토글 상태(타인 프로필)
let _uprofShowCheckins=false;
function _syncUprofCkBtn(){
  const b=document.getElementById('uprofCkBtn');
  if(b){ b.classList.toggle('active',_uprofShowCheckins); b.textContent=_uprofShowCheckins?'↩ 게시물 보기':'📍 체크인 목록'; }
}
function toggleUprofCheckins(){
  _uprofShowCheckins=!_uprofShowCheckins;
  _syncUprofCkBtn();
  if(_uprofShowCheckins){
    _teardownUprofScrollSpy();
    _renderCheckinList(document.getElementById('uprofTimeline'), _curUserProf&&_curUserProf.uid, 'uprof');
  } else {
    setUprofFilter('pin');   // 원래 목록(핀 + 살아있는 모먼트) 복원
  }
}
let _uprofMode='posts', _uprofFeedOn=false;
function _uprofPosts(){
  const now=Date.now(), uid=_curUserProf&&_curUserProf.uid;
  const all=S.posts().filter(p=>p.uid===uid && !p.area);
  // 살아있는(24h) 모먼트를 맨 위에, 그 아래로 핀
  return all.filter(p=>p.kind==='moment'&&(now-p.ts)<=DAY).sort((a,b)=>b.ts-a.ts).concat(all.filter(p=>(p.kind||'pin')==='pin').sort((a,b)=>b.ts-a.ts));
}
function setUprofFilter(f,postsArg){ setUprofMode('posts'); }   // (예전 이름 유지) = 게시물 칸으로
function setUprofMode(mode){
  _uprofMode=(mode==='checkin')?'checkin':'posts';
  if(_uprofFeedOn){ _uprofFeedOn=false; try{ history.back(); }catch(e){} }
  const seg=document.getElementById('uprofSeg'); if(seg) seg.querySelectorAll('.ps-opt').forEach(b=>b.classList.toggle('active', b.dataset.mode===_uprofMode));
  const tl=document.getElementById('uprofTimeline'), uid=_curUserProf&&_curUserProf.uid;
  _teardownUprofScrollSpy();
  const list=_uprofPosts(); _uprofCurList=list; _uprofShowCheckins=(_uprofMode==='checkin');
  const cks=(typeof checkinsOf==='function')?checkinsOf(uid):[];
  const a=document.getElementById('upStPosts'), b=document.getElementById('upStCks'); if(a) a.textContent=fmtCount(list.length); if(b) b.textContent=fmtCount(cks.length);
  tl.style.display='block';
  if(_uprofMode==='checkin') _renderCheckinList(tl, uid, 'uprof');
  else _renderUprofGrid();
  if(uprofMapObj) initUprofMap(list);
}
function _renderUprofGrid(){
  const tl=document.getElementById('uprofTimeline'), list=_uprofCurList;
  if(!list.length){ tl.innerHTML=`<div class="empty"><div class="ei">✓</div><h4>아직 올린 글이 없어요</h4></div>`; return; }
  tl.innerHTML=`<div class="pgrid" id="uprofGrid">`+list.map(p=>{
    const imgs=_postImgs(p);
    const inner = imgs.length ? `<img src="${imgs[0]}" loading="lazy" alt="">${imgs.length>1?`<span class="pg-multi">${imgs.length}</span>`:''}`
                              : `<div class="pg-txt" style="background:${_spTextBg(p.id)}">${esc(p.txt||'')}</div>`;
    return `<div class="pgrid-item" id="upgi-${p.id}" data-pid="${p.id}" onclick="uprofGridTap('${p.id}')">${inner}</div>`;
  }).join('')+`</div>`;
}
// 격자에서 글을 누르면: 그 사람 글이 죽 이어지고(누른 글부터) 위 지도가 따라간다. 뒤로 = 격자.
function uprofGridTap(pid){
  const tl=document.getElementById('uprofTimeline'), root=document.getElementById('userProf'); if(!tl||!root) return;
  const back=root.scrollTop;
  _uprofFeedOn=true;
  pushScreen(()=>{ _uprofFeedOn=false; if(_uprofMode==='posts' && root.classList.contains('open')){ _teardownUprofScrollSpy(); _renderUprofGrid(); setTimeout(()=>{ root.scrollTop=back; },30); } });
  tl.innerHTML='<button class="prof-feed-back" onclick="history.back()">‹ 격자로 보기</button>';
  _uprofCurList.forEach(p=>{
    const card=mkCard(p,{profile:'other'});
    const uc=card.querySelector('.pc-user'); if(uc){ uc.removeAttribute('onclick'); uc.style.cursor='default'; }   // 프로필 안에서 프로필을 다시 열지 않게
    tl.appendChild(card);
  });
  _scrollHighlightUprofPin(pid);
  const card=document.getElementById('pc-'+pid), map=document.getElementById('uprofMapWrap');
  if(card){ for(let k=0;k<2;k++){ const mb=map?map.getBoundingClientRect().bottom:root.getBoundingClientRect().top; root.scrollTop=Math.max(0, root.scrollTop+card.getBoundingClientRect().top-mb-2); } }
  _setupUprofScrollSpy();
}
function centerUprofMap(){
  if(!LOC){ toast('위치 정보가 없어요. 위치를 먼저 설정해주세요.'); return; }
  if(uprofMapObj){ uprofMapObj.setLevel(5); uprofMapObj.panTo(kll(LOC.lat,LOC.lng)); }
}

// 다른 사람 프로필 타임라인 스크롤 스파이 — 내 프로필과 동일 방식(중앙에 온 게시물로 지도 pan)
function _setupUprofScrollSpy(){
  const root=document.getElementById('userProf');
  const tl=document.getElementById('uprofTimeline');
  if(!root||!tl) return;
  _teardownUprofScrollSpy();
  let pending=false;
  const findActive=()=>{
    pending=false;
    if(!document.getElementById('userProf').classList.contains('open')) return;
    if(tl.style.display==='none') return;
    const cards=tl.querySelectorAll('.post-card[id^="pc-"]');
    if(!cards.length) return;
    const mapEl=document.getElementById('uprofMapWrap');
    const bandTop=mapEl?mapEl.getBoundingClientRect().bottom:0;
    const bandBot=window.innerHeight;
    const centerY=(bandTop+bandBot)/2;
    let pick=null, pickScore=Infinity;
    for(const c of cards){
      const r=c.getBoundingClientRect();
      if(r.bottom<bandTop||r.top>bandBot) continue;
      const cc=(r.top+r.bottom)/2;
      const dd=Math.abs(cc-centerY);
      if(dd<pickScore){ pickScore=dd; pick=c; }
    }
    if(!pick){
      for(const c of cards){
        const r=c.getBoundingClientRect();
        const cc=(r.top+r.bottom)/2;
        const dd=Math.abs(cc-centerY);
        if(dd<pickScore){ pickScore=dd; pick=c; }
      }
    }
    if(pick){
      const pid=pick.id.replace(/^pc-/,'');
      if(pid!==_uprofActivePid) _scrollHighlightUprofPin(pid);
    }
  };
  _uprofSpyHandler=()=>{ if(pending) return; pending=true; requestAnimationFrame(findActive); };
  root.addEventListener('scroll',_uprofSpyHandler,{passive:true});
  setTimeout(findActive,120);
}
function _teardownUprofScrollSpy(){
  const root=document.getElementById('userProf');
  if(_uprofSpyHandler&&root) root.removeEventListener('scroll',_uprofSpyHandler);
  _uprofSpyHandler=null;
}
function _scrollHighlightUprofPin(pid){
  _uprofActivePid=pid;
  uprofMapMarkers.forEach(m=>{
    if(!m.pid) return;
    m.ov.setContent(_profPinHtml(m.p,m.pid===pid));
    m.ov.setZIndex(m.pid===pid?5:3);
  });
  const marker=uprofMapMarkers.find(m=>m.pid===pid);
  if(marker&&uprofMapObj){ uprofMapObj.panTo(kll(marker.lat,marker.lng)); }
}

// 다른 사람 프로필 게시물: 한 번 탭 → 지도 이동+핀 강조 / 더블탭 → 상세 페이지
let _uprofTapT=null, _uprofTapId=null;
function uprofPostTap(pid){
  if(_uprofTapId===pid && _uprofTapT){        // 두 번째 탭(더블탭)
    clearTimeout(_uprofTapT); _uprofTapT=null; _uprofTapId=null;
    openDetail(pid);
    return;
  }
  _uprofTapId=pid;                             // 첫 탭
  clearTimeout(_uprofTapT);
  _uprofTapT=setTimeout(()=>{ _uprofTapT=null; _uprofTapId=null; }, 320);
  highlightUprofPin(pid);
}

function initUprofMap(posts){
  const el=document.getElementById('uprofMapEl');
  if(!el) return;
  _whenKakao(function(){
    if(!uprofMapObj){
      const c=(posts&&posts.length)?{lat:posts[0].lat,lng:posts[0].lng}:(LOC||{lat:37.5172,lng:127.0473});
      uprofMapObj=new kakao.maps.Map(el,{center:kll(c.lat,c.lng),level:7});
    }
    uprofMapMarkers.forEach(m=>m.ov.setMap(null)); uprofMapMarkers=[];
    (posts||[]).forEach(p=>{
      const active=p.id===_uprofActivePid;
      const ov=_placePostPin(uprofMapObj,p,active,`profMapMarkerTap('${p.id}')`,active?5:3);
      uprofMapMarkers.push({ov,pid:p.id,lat:p.lat,lng:p.lng,img:_postImgs(p).length>0,p});
    });
    // 이 사용자의 체크인 마커 + 동네별 티어 뱃지
    if(_curUserProf && _uprofCkShow) _addCheckinOverlays(uprofMapObj, uprofMapMarkers, _curUserProf.uid, 'uprof');
    // 초기 위치: 가장 최근 게시물(리스트 맨 앞) 중심으로 가깝게. 스크롤 시 해당 게시물로 따라감.
    centerMapOnRecent(uprofMapObj, (posts||[]).map(p=>({lat:p.lat,lng:p.lng})), {level:4, fallback:LOC, emptyLevel:6, label:'상대 프로필'});
  });
}

function highlightUprofPin(pid){
  _uprofActivePid=pid;
  document.querySelectorAll('#uprofGrid .pgrid-item').forEach(el=>{
    const isActive=el.id==='upgi-'+pid;
    el.style.outline=isActive?'3px solid #F97316':'';
    el.style.opacity=isActive?'1':'0.75';
  });
  uprofMapMarkers.forEach(m=>{
    if(!m.pid) return;
    m.ov.setContent(_profPinHtml(m.p,m.pid===pid));
    m.ov.setZIndex(m.pid===pid?5:3);
  });
  const marker=uprofMapMarkers.find(m=>m.pid===pid);
  if(marker&&uprofMapObj){
    uprofMapObj.setCenter(kll(marker.lat,marker.lng));
    uprofMapObj.setLevel(4);
  }
}

function toggleFollow(){
  if(!_curUserProf) return;
  const uid=_curUserProf.uid;
  const wasFollowing=_uprofFollowed.has(uid);
  if(wasFollowing) _uprofFollowed.delete(uid); else _uprofFollowed.add(uid);
  _saveFollowing();   // 팔로우 변경 저장(소식 탭 팔로잉 피드에 반영)
  const btn=document.getElementById('uprofFollowBtn');
  btn.textContent=wasFollowing?'팔로우':'팔로잉';
  btn.className='follow-btn'+(wasFollowing?'':' following');
  _updateUprofFollowGating();   // 팔로우 상태 바뀌면 목록 클릭 활성/비활성도 갱신
  // 팔로워 수 반영
  const{followers:uFr}=fakeFollowStats(uid);
  document.getElementById('upStFr').textContent=fmtCount(uFr+(_uprofFollowed.has(uid)?1:0));
  // ME 팔로잉 수 반영
  const{following:meFg}=fakeFollowStats(ME.id);
  const stFgEl=document.getElementById('stFg');
  if(stFgEl) stFgEl.textContent=fmtCount(meFg+_uprofFollowed.size);
  toast(wasFollowing?'팔로우를 취소했어요.':`${_curUserProf.uname} 님을 팔로우했어요! 🎉`);
  // 소식 탭 추천 피드가 열려 있으면 즉시 반영
  if(_newsInited && typeof renderNewsFeed==='function'){ renderNewsFeed(); if(newsMapReady) refreshNewsMapPins(); }
}

function closeUserProf(){
  document.getElementById('userProf').classList.remove('open');
  _teardownUprofScrollSpy();
  _curUserProf=null;
  uprofMapMarkers.forEach(m=>m.ov.setMap(null)); uprofMapMarkers=[];
  _uprofActivePid=null;
}
function openDMFromProf(){
  if(!_curUserProf) return;
  // 프로필을 닫고(뒤로가기) 메시지 탭 위에 채팅을 연다 → 채팅에서 뒤로가기 시 채팅 목록으로 이동
  _pendingDM={uid:_curUserProf.uid, name:_curUserProf.uname, col:_curUserProf.col};
  history.back();
}

async function delPost(id){
  if(!await uiAsk('게시물을 삭제할까요?',{ok:'삭제',danger:true})) return;
  S.setPosts(S.posts().filter(p=>p.id!==id));
  renderFeed(); renderProfile();
  if(mapReady) refreshMapPins();
  toast('게시물이 삭제됐어요.');
}

