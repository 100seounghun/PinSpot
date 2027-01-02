// ═══════════════════════════════════════════════
// POST DETAIL
// ═══════════════════════════════════════════════
let activeDetailPid=null;
// 상세 화면 아래 입력칸에서 바로 댓글 달기(창을 하나 더 띄우지 않음)
function sendDetailCmt(){
  const i=document.getElementById('dtCmtInp'), t=i.value.trim();
  if(!t){ try{ i.focus({preventScroll:true}); }catch(e){} return; }   // 빈 채로 보내기를 누르면 쓰는 칸에 커서(아무 일도 없는 버튼이 되지 않게 — 12-27 밤 점검)
  if(!activeDetailPid) return;
  const prev=activePid; activePid=activeDetailPid; document.getElementById('cmtInp').value=t; const bad=sendCmt()===false; activePid=prev;
  if(bad) return;
  i.value=''; openDetail(activeDetailPid,true);
  const b=document.getElementById('detailBody'); if(b) b.scrollTop=b.scrollHeight;
}
function openDetail(id, rerender){
  const posts=S.posts(), p=posts.find(x=>x.id===id); if(!p){ if(!rerender) toast('삭제됐거나 지금은 볼 수 없는 게시물이에요'); return; }
  if(p.kind==='moment' && (Date.now()-p.ts)>DAY && !(ME&&p.uid===ME.id)){ toast('24시간이 지나 사라진 모먼트예요'); document.querySelectorAll('[id="pc-'+id+'"]').forEach(c=>{ if(!c.closest('#mo-detail')) c.remove(); }); return; }
  activeDetailPid=id;
  if(!rerender){ p.views=(p.views||0)+1; S.setPosts(posts); }   // 상세 열람 = 조회 1 증가
  const body=document.getElementById('detailBody');
  body.innerHTML='';
  const card=mkCard(p,{showLoc:true});   // 상세엔 지도가 없으니 위치 줄을 보여준다
  const pb=card.querySelector('.pc-body'); if(pb){ pb.classList.remove('clamp'); const m=pb.querySelector('.pc-more'); if(m) m.remove(); }   // 상세에선 글 전체
  // 상세 창도 피드 카드와 같은 버튼 줄(사진 아래 좋아요·댓글·공유 … 저장, 12-22). 사진 아래 댓글 한 줄 미리보기는 아래 댓글 목록과 겹쳐 없앤다.
  const foot=card.querySelector('.pc-foot');
  if(foot) foot.remove();
  // (12-27 낮: 상세 창의 `길찾기` 버튼은 만들었다가 뺐다 — 사용자 '결국 다른 앱을 끌어들이는 거라 부담'. 길찾기는 장소 화면 › 정보 더보기 안에만 있다)
  body.appendChild(card);
  const ch=document.createElement('div');
  ch.style.cssText='padding:12px 14px 6px;border-top:1px solid var(--border);font-size:13px;font-weight:700;color:var(--text2)';
  ch.id='dtCmtHdr'; ch.textContent=`댓글 ${_visCmts(p).length}개`;
  body.appendChild(ch);
  _visCmts(p).forEach(c=>{
    const el=document.createElement('div');
    el.className='cmt-item';
    const who=`onclick="openUserProf('${escJs(c.uid)}',{uname:'${escJs(c.uname)}',col:'${escJs(c.col||'')}'})"`;   // 댓글 쓴 사람의 사진·이름 = 그 사람 프로필(눌러도 아무 일이 없었다)
    el.innerHTML=`<span ${who} style="cursor:pointer;flex:none">${avHtml(c.uid,c.uname,c.col,'s')}</span>
      <div class="cmt-body"><div class="cmt-name" ${who} style="cursor:pointer">${esc(c.uname)}${_demoTag(c.uid)}${c.here?'<span class="here-badge sm">체크인</span>':''}</div>
        <div class="cmt-text">${esc(c.txt)}</div>
        <div class="cmt-time">${fmtTime(c.ts)}</div></div>
      <button class="more-btn" style="align-self:flex-start" onclick="openCmtMenu('${id}','${c.id}')" aria-label="더보기">⋯</button>`;
    body.appendChild(el);
  });
  if(!rerender) openM('detail');
}

// ═══════════════════════════════════════════════
// PROFILE — 내 프로필·다른 사람 프로필은 화면 하나(12-20 통합)
//   '누구 프로필인지'(k = 'me' | 'other')만 받아 같은 코드로 그린다:
//   숫자 줄·지도·칸 고르기·사진 격자·격자 누르면 글 이어지기·체크인 목록.
//   다른 점은 세 가지뿐 — 내 프로필: [저장] 칸·핀마크·[프로필 편집] / 다른 사람: [팔로우]·[메시지].
//   내 프로필은 하단 탭 화면(#s-profile), 다른 사람 프로필은 옆에서 들어오는 판(#userProf)에 그린다.
// ═══════════════════════════════════════════════
let uprofMapObj=null, uprofMapMarkers=[];
const _PV={
  me:   {k:'me',    key:'prof',  root:'s-profile', st:'st',   uid:null, mode:'posts', feedOn:false, spy:null, active:null, list:[]},
  other:{k:'other', key:'uprof', root:'userProf',  st:'upSt', uid:null, mode:'posts', feedOn:false, spy:null, active:null, list:[], user:null},
};
const _pvC=k=>_PV[k]||_PV.me;
const _pvMine=c=>c.k==='me';
const _pvEl=(c,s)=>document.getElementById(c.key+s);   // c.key+'MapWrap' 등
function _pvMap(c){ return _pvMine(c)?profMapObj:uprofMapObj; }
function _pvMarkers(c){ return _pvMine(c)?profMapMarkers:uprofMapMarkers; }
function _pvSetMarkers(c,a){ if(_pvMine(c)) profMapMarkers=a; else uprofMapMarkers=a; }
function _pvOpenNow(c){ return _pvMine(c) ? CURTAB==='profile' : document.getElementById('userProf').classList.contains('open'); }

// 화면 뼈대(한 번만 만든다 — 지도가 붙어 있는 칸을 다시 만들면 지도가 끊기므로)
function _pvBuild(c){
  const root=document.getElementById(c.root); if(!root || _pvEl(c,'Timeline')) return;
  const mine=_pvMine(c), s=c.st, k=c.k;
  const acts = mine
    ? `<button class="follow-btn following" onclick="openEditProf()">프로필 편집</button>`
    : `<button class="follow-btn" id="uprofFollowBtn" onclick="toggleFollow()">팔로우</button>
       <button class="msg-btn" onclick="openDMFromProf()" title="메시지" aria-label="메시지"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4Z"/></svg></button>`;
  root.insertAdjacentHTML('beforeend', `
  <div class="prof-hdr">
    <div class="prof-hdr-top">
      <div class="av m" id="${c.key}Av" style="cursor:pointer" onclick="openAvatarViewer(this)" title="사진 크게 보기"></div>
      <div class="prof-hdr-txt">
        <div class="prof-row1">
          ${mine?`<span class="prof-name" id="profName"></span>`:''}
          <span class="prof-cnt" onclick="pvSetMode('${k}','posts')"><b id="${s}Posts">0</b> 게시물</span>
          <span class="prof-cnt" onclick="pvSetMode('${k}','checkin')"><b id="${s}Cks">0</b> 체크인</span>
        </div>
        <div class="prof-row2">
          <span class="pstat clickable" id="${s}FrBox" onclick="pvFollowList('${k}','followers')"><b id="${s}Fr">0</b> 팔로워</span>
          <span class="pstat clickable" id="${s}FgBox" onclick="pvFollowList('${k}','following')"><b id="${s}Fg">0</b> 팔로잉</span>
          <span class="prof-id" id="${c.key}Id"></span>
        </div>
        <div class="prof-bio" id="${c.key}Bio" style="display:none;font-size:13px;color:var(--text2);margin-top:5px;line-height:1.45;white-space:pre-wrap"></div>
      </div>
    </div>
    <div class="uprof-acts">${acts}</div>
  </div>
  <div class="prof-map-wrap" id="${c.key}MapWrap"><div id="${c.key}MapEl"></div>
    <button class="home-loc-btn" onclick="pvCenter('${k}')" title="내 위치로 이동">◎</button>
    <button class="map-opt-btn" onclick="toggleMapOpt('${c.key}')" title="지도 설정" aria-label="지도 설정"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg></button>
  </div>
  <div class="prof-seg" id="${c.key}Seg">
    <button class="ps-opt active" data-mode="posts" onclick="pvSetMode('${k}','posts')" aria-label="게시물" title="게시물"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9.5" r="1.7"/><path d="M20.5 15.5l-5-5-9 9.5"/></svg></button>
    <button class="ps-opt" data-mode="checkin" onclick="pvSetMode('${k}','checkin')" aria-label="체크인" title="체크인"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><path d="M9.3 10.2l1.9 1.9 3.6-3.7"/></svg></button>
    <button class="ps-opt" data-mode="mine" onclick="pvSetMode('${k}','mine')" aria-label="${mine?'내 명소':'명소'}" title="${mine?'내 명소':'명소'}">${IC_MP}</button>
    ${mine?`<button class="ps-opt" data-mode="saved" onclick="pvSetMode('${k}','saved')" aria-label="저장" title="저장"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/></svg></button>`:''}
  </div>
  <div id="${c.key}Timeline"></div>`);
}

// 그 사람의 글: 핀·모먼트 가리지 않고 올린 시간 순서(새것이 맨 위) — 내 프로필·다른 사람 프로필 같다
//  (12-21 사용자: 방금 올린 핀이 살아 있는 모먼트들 밑에 있어 안 보였다). 지난 모먼트는 본인 프로필에만 남는다(콘텐츠 규칙).
// 게시물 칸은 핀과 모먼트로 나눈다(2027-1-2 사용자 — '그냥 핀하고 모먼트를 나누면 좋겠다': 24시간 지난 내 모먼트가 보통 글처럼 섞여 있어 남도 보는 줄 알았다).
//  _pvAll = 그 사람 글 전부(숫자는 이것으로), _pvPosts = 지금 고른 칸의 글. 고른 적이 없으면 핀부터, 핀이 하나도 없고 모먼트만 있으면 모먼트부터.
function _pvKind(c,all){ if(c.kind) return c.kind; all=all||_pvAll(c); return all.length && !all.some(p=>p.kind!=='moment') ? 'moment' : 'pin'; }
function _pvPosts(c){ const all=_pvAll(c); if(c.mode!=='posts') return all; const mo=_pvKind(c,all)==='moment'; return all.filter(p=>(p.kind==='moment')===mo); }
function pvSetKind(k,v){ const c=_pvC(k), r=document.getElementById(c.root), y=r?r.scrollTop:0; c.kind=v; pvSetMode(k,'posts'); if(r) r.scrollTop=y; }
function _pvAll(c){
  const now=Date.now(), mine=_pvMine(c), hid=new Set(mine?[]:S.g('hidePosts',[]));   // '관심 없음'으로 숨긴 글은 그 사람 프로필에서도 안 보인다(12-29 점검)
  return S.posts().filter(p=>p.uid===c.uid && !hid.has(p.id) && !p.area && (mine || !(p.kind==='moment' && now-p.ts>DAY))).sort((a,b)=>b.ts-a.ts);
}

// 머리(사진·이름·숫자·버튼) 채우기
function _pvFillHead(c){
  const mine=_pvMine(c), s=c.st, uid=c.uid;
  const u = mine ? ME : {id:uid, name:c.user.uname, col:c.user.col};
  setAvatar(_pvEl(c,'Av'), u, 'm');
  const nm=document.getElementById('profName'); if(mine && nm) nm.textContent=ME.name;
  const idEl=_pvEl(c,'Id'); if(idEl){ const h=_handleTxt(mine?ME.id:uid); idEl.textContent=h; idEl.style.display=h?'':'none'; }   // 내 것은 로그인 전이라 숨김(_handleTxt)
  const bio=_pvEl(c,'Bio'); if(bio){ const b=mine?ME.bio:''; bio.textContent=b||''; bio.style.display=b?'block':'none'; }
  const {followers,following}=fakeFollowStats(uid);
  const fr=document.getElementById(s+'Fr'), fg=document.getElementById(s+'Fg');
  if(fr) fr.textContent=fmtCount(followers);   // 내가 팔로우했으면 그 사람 팔로워에 내가 이미 들어 있다(followersOf)
  if(fg) fg.textContent=fmtCount(following);
  if(!mine){
    const on=_uprofFollowed.has(uid), btn=document.getElementById('uprofFollowBtn');
    if(btn){ btn.textContent=on?'팔로잉':'팔로우'; btn.className='follow-btn'+(on?' following':''); }
    [s+'FrBox', s+'FgBox'].forEach(id=>{ const el=document.getElementById(id); if(!el) return;   // 팔로우해야 목록을 볼 수 있다
      el.classList.toggle('clickable',on); el.classList.toggle('locked',!on); el.title=on?'':'팔로우하면 목록을 볼 수 있어요'; });
  }
}
function _pvCounts(c){
  const a=document.getElementById(c.st+'Posts'), b=document.getElementById(c.st+'Cks');
  if(a) a.textContent=fmtCount(_pvAll(c).length);
  if(b) b.textContent=fmtCount(checkinsOf(c.uid).length);
}
function pvFollowList(k,type){
  const c=_pvC(k);
  if(!_pvMine(c) && !_uprofFollowed.has(c.uid)){ toast('팔로우하면 이 사람의 팔로워·팔로잉 목록을 볼 수 있어요'); return; }
  openFollowList(c.uid,type);
}

// 칸 고르기: 'posts'(사진 격자) | 'checkin'(체크인 목록) | 'saved'(내 프로필만)
function pvSetMode(k, mode){
  const c=_pvC(k);
  if(mode==='moment'||mode==='pin'||mode==='all') mode='posts';
  if(mode==='saved' && !_pvMine(c)) mode='posts';
  if(!['posts','checkin','mine','saved'].includes(mode)) mode='posts';
  if(mode==='saved' && c.mode!=='saved' && _svTab==='place' && !savedPlaces().length && _myBookmarkPosts().length) _svTab='post';   // 저장한 글만 있으면 북마크 칸부터(글을 저장하고 왔는데 '핀마크한 장소가 없어요'가 떴다)
  c.mode=mode; if(_pvMine(c)) _profMode=mode;
  if(mode!=='posts'){ c.active=null; if(_pvMine(c)) _profActivePid=null; }   // 글을 보는 칸이 아니면 '보는 중' 핀도 없다(앞 칸에서 보던 글 핀만 커진 채 남았다)
  if(c.feedOn){ c.feedOn=false; try{ history.back(); }catch(e){} }   // 글을 이어 보다가 다른 칸을 누르면 쌓아둔 뒤로가기 한 칸 정리
  const seg=_pvEl(c,'Seg'); if(seg) seg.querySelectorAll('.ps-opt').forEach(b=>b.classList.toggle('active', b.dataset.mode===mode));
  const tl=_pvEl(c,'Timeline'); if(!tl) return;
  _pvSpyOff(c);
  c.list=_pvPosts(c); _pvCounts(c);
  c.overview=false;
  if(mode==='saved' && _svTab==='post') c.list=_myBookmarkPosts();   // [저장] › 북마크 = 게시물 칸과 같은 모양(12-31 사용자) — 지도 핀·보는 글 따라가기가 북마크한 글을 쓴다
  tl.style.display='block';
  if(mode==='checkin') _renderCheckinList(tl, c.uid, c.key);
  else if(mode==='mine') _mpRenderList(tl, c);
  else if(mode==='saved') renderProfSaved(tl);
  else { if(_pvView()==='grid') _pvGrid(c); else _pvFeed(c); _pvViewBar(c); }   // 게시물 칸: 글 이어보기가 기본, 위 작은 버튼으로 격자(12-21 사용자 결정)
  pvInitMap(k);
}

// 게시물 칸 보기 방식: 'feed'(글 이어보기, 기본) | 'grid'(사진 격자). 기기에 기억, 두 프로필 공통.
function _pvView(){ return S.g('profView','feed')==='grid'?'grid':'feed'; }
function pvSetView(k,v){ S.s('profView', v==='grid'?'grid':'feed'); pvSetMode(k, _pvC(k).mode==='saved'?'saved':'posts'); }
function _pvViewBar(c){
  const tl=_pvEl(c,'Timeline'), all=_pvAll(c); if(!tl || !all.length) return;
  const v=_pvView(), kd=_pvKind(c,all), bar=document.createElement('div'); bar.className='pv-viewbar';
  const o=(k,em,t)=>`<button class="sv-sub-opt${kd===k?' on':''}" onclick="pvSetKind('${c.k}','${k}')">${uiIcon(_LI[em],15)}${t}</button>`;
  bar.innerHTML=`<div class="pv-kinds">${o('pin','📌','핀')}${o('moment','⚡','모먼트')}</div>`+(c.list.length?`<button class="${v==='feed'?'on':''}" onclick="pvSetView('${c.k}','feed')" aria-label="글로 보기" title="글로 보기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="10" rx="2"/><path d="M4 17.5h16M4 20.5h10"/></svg></button><button class="${v==='grid'?'on':''}" onclick="pvSetView('${c.k}','grid')" aria-label="격자로 보기" title="격자로 보기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/></svg></button>`:'');
  tl.insertBefore(bar, tl.firstChild);
}
// 사진 격자
function _pvGrid(c){
  const tl=_pvEl(c,'Timeline'), list=c.list;
  if(!list.length && _pvAll(c).length){   // 다른 칸에는 글이 있는데 이 칸만 빈 것
    const mo=_pvKind(c)==='moment';
    tl.innerHTML=`<div class="empty"><div class="ei">${mo?'⚡':'📌'}</div>`+(_pvMine(c)
      ? `<h4>아직 ${mo?'모먼트가':'핀이'} 없어요</h4><p>${mo?'모먼트는 24시간 동안 보여 주고,<br>그 뒤엔 여기서 나만 볼 수 있어요':'핀은 지도에 계속 남는 글이에요'}</p><div class="eacts"><button class="ebtn pri" onclick="_mkPopAt=null;pickMakeKind('${mo?'moment':'pin'}')">+ ${mo?'모먼트':'핀'} 남기기</button></div></div>`
      : `<h4>${mo?'지금 올라온 모먼트가 없어요':'아직 올린 핀이 없어요'}</h4></div>`);
    return;
  }
  if(!list.length){
    tl.innerHTML = _pvMine(c)
      ? `<div class="empty"><div class="ei">📸</div><h4>아직 게시물이 없어요</h4><p>핀은 지도에 꽂아두는 영구 기록,<br>모먼트는 24시간 보여주고 내 프로필엔 남아요.</p><div class="eacts"><button class="ebtn pri" onclick="goTab('post')">+ 첫 글 남기기</button></div></div>`
      : `<div class="empty"><div class="ei">📸</div><h4>아직 올린 글이 없어요</h4></div>`;
    return;
  }
  tl.innerHTML=`<div class="pgrid">`+list.map(p=>{
    const imgs=_postImgs(p);
    const inner = imgs.length ? `<img src="${imgs[0]}" loading="lazy" alt="">${imgs.length>1?`<span class="pg-multi">${imgs.length}</span>`:''}`
                              : `<div class="pg-txt" style="background:${_spTextBg(p.id)}">${esc(p.txt||'')}</div>`;
    return `<div class="pgrid-item" data-pid="${p.id}" onclick="pvGridTap('${c.k}','${p.id}')">${inner}</div>`;
  }).join('')+`</div>`;
}
// 게시물 칸: 그 사람 글이 홈 피드처럼 죽 이어지고, 위 지도가 보고 있는 글을 따라간다(12-21 사용자 결정 — 격자 대신 기본)
function _pvFeed(c){
  const tl=_pvEl(c,'Timeline');
  if(!c.list.length){ _pvGrid(c); return; }   // 글이 없을 때의 빈 화면 문구는 격자와 같은 것
  tl.innerHTML='';
  c.list.forEach(p=>{
    const card=mkCard(p, _pvMine(c)?undefined:{profile:'other'});
    const uc=card.querySelector('.pc-user'); if(uc){ uc.removeAttribute('onclick'); uc.style.cursor='default'; }   // 프로필 안에서 프로필을 다시 열지 않게
    tl.appendChild(card);
  });
  c.active=c.list[0].id; if(_pvMine(c)) _profActivePid=c.active;
  _pvSpyOn(c);
}
// (예전 방식) 격자에서 글을 누르면: 그 사람 글이 홈 피드처럼 죽 이어지고(누른 글부터) 위 지도가 보고 있는 글을 따라간다. 뒤로 = 격자.
function pvGridTap(k, pid){
  const c=_pvC(k), tl=_pvEl(c,'Timeline'), root=document.getElementById(c.root); if(!tl||!root) return;
  const back=root.scrollTop;
  c.feedOn=true;
  pushScreen(()=>{ c.feedOn=false; if(c.mode==='posts' && _pvOpenNow(c)){ pvSetMode(k,'posts'); setTimeout(()=>{ root.scrollTop=back; },30); } });
  tl.innerHTML='<button class="prof-feed-back" onclick="history.back()">‹ 격자로 보기</button>';
  c.list.forEach(p=>{
    const card=mkCard(p, _pvMine(c)?undefined:{profile:'other'});
    const uc=card.querySelector('.pc-user'); if(uc){ uc.removeAttribute('onclick'); uc.style.cursor='default'; }   // 프로필 안에서 프로필을 다시 열지 않게
    tl.appendChild(card);
  });
  _pvActivate(c, pid);
  const card=document.getElementById('pc-'+pid), map=_pvEl(c,'MapWrap');
  if(card){ for(let i=0;i<2;i++){ const mb=map?map.getBoundingClientRect().bottom:root.getBoundingClientRect().top; root.scrollTop=Math.max(0, root.scrollTop+card.getBoundingClientRect().top-mb-2); } }   // 지도가 위에 붙으면서 높이가 달라지므로 두 번 맞춤
  _pvSpyOn(c);
}

// 체크인 표시를 꺼 둔 채 체크인·명소 칸을 보면: 지도에 왜 없는지와 다시 켜는 버튼(핀마크 칸과 같은 줄)
function _pvHidNote(c){
  const tl=_pvEl(c,'Timeline'); if(!tl) return; const old=tl.querySelector('.sv-hid.ck'); if(old) old.remove();
  if((c.mode!=='checkin' && c.mode!=='mine') || (_pvMine(c)?_mapShow.checkins!==false:_uprofCkShow) || !tl.querySelector('.ck-row')) return;
  const h=document.createElement('div'); h.className='sv-hid ck'; h.style.marginTop='10px';
  h.innerHTML=`<span>체크인과 명소를 지도에서 숨겨 두었어요</span><button onclick="${_pvMine(c)?"setMapShow('checkins')":"_uprofCkShow=true;_renderMapOptRow();pvInitMap('other',true)"}">지도에 보이기</button>`;
  tl.insertBefore(h,tl.firstChild);
}
// 지도 — 그 사람의 글 + 체크인(+ 내 프로필이면 핀마크, 저장 칸 '북마크'면 북마크한 글)
function pvInitMap(k, keep){   // keep = 표시만 다시 그리고 지도 자리·넓이는 그대로(점 세 개의 켜고 끄기 — 12-31 사용자 '저장 끄면 지도가 갑자기 움직인다')
  const c=_pvC(k), el=_pvEl(c,'MapEl'); if(!el) return;
  const mine=_pvMine(c);
  _pvHidNote(c);
  _whenKakao(function(){
    let m=_pvMap(c);
    if(!m){ const s=LOC||{lat:37.5172,lng:127.0473}; m=new kakao.maps.Map(el,{center:kll(s.lat,s.lng),level:_profMapLevel}); if(mine) profMapObj=m; else uprofMapObj=m; }
    _gripInit(c.key);   // 홈처럼 지도 아래 손잡이로 크기 조절(12-21 사용자 요청)
    _pvMarkers(c).forEach(x=>{ try{ x.ov.setMap(null); }catch(e){} });
    const arr=[]; _pvSetMarkers(c,arr);
    if(LOC) arr.push({ov:kov(LOC.lat,LOC.lng, myLocDot(), m,0.5,0.5,5),pid:null,lat:LOC.lat,lng:LOC.lng});
    // 어느 칸을 보든 지도에 나오는 것은 같다(1-2 사용자 '통일되어야 한다'): 글(핀·모먼트) 전부 + 명소 + 체크인 + 핀마크. 칸은 아래 목록과 '처음 보이는 곳'만 바꾼다.
    //  북마크한 남의 글만 [저장] › 북마크를 보는 동안 더해진다(보고 있는 글은 지도에 있어야 해서).
    //  같은 장소에 여럿이면 하나만 — 지금 보는 글 → 명소 → 체크인(체크 표시 붙은 글) → 핀마크
    const ok=p=>_validLatLng(p.lat,p.lng), all=_pvAll(c).filter(ok), ids=new Set(all.map(p=>p.id)), posts=c.list.filter(ok);
    const shown=all.concat(posts.filter(p=>!ids.has(p.id)));
    const ckOn = mine ? _mapShow.checkins!==false : _uprofCkShow, mps=ckOn?mpOf(c.uid).filter(ok):[];
    const atMp=o=>mps.some(x=>dist(+o.lat,+o.lng,+x.lat,+x.lng)<25 || _mpSame(x,o));
    shown.forEach(p=>{
      const on=p.id===c.active, under=atMp({name:p.place||'',placeId:p.placeId||null,lat:+p.lat,lng:+p.lng});
      const ov=_placePostPin(m,{...p,lat:+p.lat,lng:+p.lng},on,`profMapMarkerTap('${p.id}')`,on?7:4);
      if(under && !on) ov.setMap(null);
      arr.push({ov,pid:p.id,lat:+p.lat,lng:+p.lng,p,under});
    });
    mps.forEach(x=>arr.push({ov:_placePin(m,x.lat,x.lng,'spot',{cks:mine?checkinsOf(c.uid).filter(k=>_mpSame(x,k)).map(k=>k.id):null,onclick:`mpOpen('${c.k}','${x.id}')`,title:esc(x.name)},5),pid:null,lat:+x.lat,lng:+x.lng}));
    if(ckOn) _addCheckinOverlays(m, arr, c.uid, c.key, shown.filter(p=>!atMp({name:p.place||'',placeId:p.placeId||null,lat:+p.lat,lng:+p.lng})), atMp);
    if(mine && _mapShow.saved!==false) _addSavedPlaceOverlays(m, arr, c.key, ckOn, atMp);
    // 처음 보이는 곳: 지금 보는 칸의 가장 최근 것
    let pts=posts.map(p=>({lat:+p.lat,lng:+p.lng}));
    if(c.mode==='checkin') pts=checkinsOf(c.uid).slice().sort((a,b)=>b.ts-a.ts).map(x=>({lat:+x.lat,lng:+x.lng}));
    else if(c.mode==='mine') pts=mpOf(c.uid).map(x=>({lat:+x.lat,lng:+x.lng}));
    else if(c.mode==='saved') pts=(_svTab==='post'?_myBookmarkPosts():savedPlaces()).filter(x=>_validLatLng(x.lat,x.lng)).map(x=>({lat:+x.lat,lng:+x.lng}));
    if(mine) _profFitPts=pts;
    if(keep && _pvMap(c)===m && arr.length>=0 && m.__drawn) return;
    m.__drawn=1;
    // [저장] › 북마크에 들어오면 북마크한 글 핀이 전부 보이게 물러난다(글을 내리기 시작하면 보는 글을 따라감)
    if(mine && c.mode==='saved' && _svTab==='post' && pts.length>1){
      const b=new kakao.maps.LatLngBounds(); pts.forEach(p=>b.extend(kll(p.lat,p.lng)));
      const tok=++_recenterSeq; m._recTok=tok;
      const fit=()=>{ if(m._recTok!==tok || !c.overview) return; try{ if(m.relayout) m.relayout(); m.setBounds(b,46,46,46,46); if(m.getLevel()<4) m.setLevel(4); }catch(e){} };
      fit(); setTimeout(fit,320); setTimeout(fit,900); return;   // 지도가 막 만들어진 참이면 첫 맞춤이 안 먹을 때가 있다
    }
    centerMapOnRecent(m, pts, {level:_profMapLevel, fallback:LOC, emptyLevel:Math.max(_profMapLevel,6), label:mine?'내 프로필':'상대 프로필'});
  });
}
function pvCenter(k){
  const m=_pvMap(_pvC(k));
  if(!LOC){ toast('위치 정보가 없어요. 위치를 먼저 설정해주세요'); return; }
  if(m){ m.setLevel(_profMapLevel); m.panTo(kll(LOC.lat,LOC.lng)); }
}
// 글 하나를 '보는 중'으로: 지도 핀 강조 + 지도 이동 + 격자 칸 강조
function _pvActivate(c, pid){
  c.active=pid; if(_pvMine(c)) _profActivePid=pid;
  _pvMarkers(c).forEach(x=>{ if(!x.pid||!x.p) return; const on=x.pid===pid; x.ov.setContent(_profPinHtml(x.p,on)); x.ov.setZIndex(on?7:4); if(x.under) x.ov.setMap(on?_pvMap(c):null); });   // under = 명소 자리의 글: 보는 동안만 글 핀
  const root=document.getElementById(c.root);
  if(root) root.querySelectorAll('.pgrid-item').forEach(el=>{ const on=el.dataset.pid===pid; el.style.outline=on?'3px solid var(--primary)':''; el.style.outlineOffset=on?'-3px':''; el.style.opacity=on?'1':'0.8'; });
  const mk=_pvMarkers(c).find(x=>x.pid===pid), m=_pvMap(c);
  if(mk && m) m.panTo(kll(mk.lat,mk.lng));
}
// 이어 보는 글: 지도 아래 보이는 칸의 가운데에 온 글을 따라 지도가 움직인다
function _pvSpyOn(c){
  const root=document.getElementById(c.root), tl=_pvEl(c,'Timeline'); if(!root||!tl) return;
  _pvSpyOff(c);
  let pending=false;
  const find=()=>{
    pending=false;
    if(!_pvOpenNow(c)) return;
    if(_gripHold==='prof'||_gripHold==='uprof') return;   // 지도 크기를 바꾼 직후엔 보던 글 그대로
    if(c.overview){ if(Math.abs(root.scrollTop-(c.ovY||0))<24) return; c.overview=false; c.active=null; try{ const m=_pvMap(c); if(m && m.getLevel()>_profMapLevel) m.setLevel(_profMapLevel); }catch(e){} }   // 북마크 칸: 내리기 시작해야 따라가고, 그때 동네가 보일 만큼 가까이
    const cards=tl.querySelectorAll('.post-card[id^="pc-"]'); if(!cards.length) return;
    const mapEl=_pvEl(c,'MapWrap'), tb=document.getElementById('tbar');
    const top=mapEl?mapEl.getBoundingClientRect().bottom:0;
    const bot=(_pvMine(c)&&tb)?tb.getBoundingClientRect().top:window.innerHeight;
    const mid=(top+bot)/2;
    let pick=null, best=Infinity;
    for(const el of cards){ const r=el.getBoundingClientRect(); if(r.bottom<top||r.top>bot) continue; const d=Math.abs((r.top+r.bottom)/2-mid); if(d<best){ best=d; pick=el; } }
    if(!pick) for(const el of cards){ const r=el.getBoundingClientRect(); const d=Math.abs((r.top+r.bottom)/2-mid); if(d<best){ best=d; pick=el; } }
    if(pick){ const pid=pick.id.replace(/^pc-/,''); if(pid!==c.active) _pvActivate(c,pid); }
  };
  c.spy=()=>{ if(pending) return; pending=true; requestAnimationFrame(find); };
  root.addEventListener('scroll',c.spy,{passive:true});
  setTimeout(find,100);
}
function _pvSpyOff(c){ const root=document.getElementById(c.root); if(c.spy&&root) root.removeEventListener('scroll',c.spy); c.spy=null; }

// ── 여는 곳 ──
// 내 프로필(하단 탭)
function renderProfile(){
  if(!ME) return;
  const c=_PV.me; c.uid=ME.id;
  _pvBuild(c); _pvFillHead(c);
  const settREl=document.getElementById('settR'); if(settREl) settREl.textContent=fmtR(RADIUS);
  pvSetMode('me', c.mode==='saved'||c.mode==='checkin'||c.mode==='mine' ? c.mode : 'posts');
}
// 다른 사람 프로필(옆에서 들어오는 판). fallback = {uname, col} — 글이 없는 상대(예: 채팅 상대)도 열 수 있게.
function openUserProf(uid, fallback){
  // 창(알림·글 상세 등) 안에서 사람을 누르면: 창을 닫고(그 창의 뒤로가기 기록도 같이) 그 사람 프로필로 — 안 닫으면 프로필이 창 뒤에 열려 안 보인다
  if(document.querySelector('.overlay.on')){ _closeOverlaysThen(()=>openUserProf(uid,fallback)); return; }
  if(uid===ME.id){ if(document.getElementById('userProf').classList.contains('open')) tabTap('profile'); else goTab('profile'); return; }
  const el=document.getElementById('userProf'), open=el.classList.contains('open');
  if(open && _curUserProf && _curUserProf.uid===uid){ el.scrollTo({top:0,behavior:'smooth'}); return; }   // 이미 그 사람 프로필 — 또 쌓지 않고 맨 위로만
  // 격자에서 글을 이어 보던 중이면 그때 쌓은 뒤로가기 한 칸을 먼저 걷는다(안 그러면 새 프로필이 뜨자마자 닫힌다)
  if(open && _PV.other.feedOn){ _PV.other.feedOn=false; const t=_backStack[_backStack.length-1]; if(t && t.type==='screen'){ _backStack.pop(); _histDrop(1, ()=>openUserProf(uid,fallback)); return; } }
  // 프로필에서 다른 사람 프로필로 넘어갈 때: 돌아올 자리(보던 높이·칸)를 적어 둔다 — 뒤로 = 보던 프로필 그대로(12-25 점검: 예전엔 한 번에 홈으로 가고 뒤로가기가 두 번 헛돌았다)
  if(open){ const top=_backStack[_backStack.length-1]; if(top && top.type==='userProf'){ top.y=el.scrollTop; top.mode=_PV.other.mode; top.kind=_PV.other.kind; } }
  if(!_uprofShow(uid,fallback)){ toast('이 사용자의 게시물이 없어요'); return; }
  const fl=(typeof _flRet!=='undefined' && _flRet && _flRet.to===uid)?_flRet:null; if(fl) _flRet=null;
  _pushHistory({type:'userProf', uid, fb:fallback||null, fl});   // fl = 팔로우 목록에서 열었으면 돌아갈 목록(js/13-people.js)
}
// 다른 사람 프로필 판을 그 사람 것으로 그린다(뒤로가기 기록은 건드리지 않음). 그릴 수 없으면 false
function _uprofShow(uid, fallback){
  const posts=S.posts().filter(p=>p.uid===uid).sort((a,b)=>b.ts-a.ts);
  if(!posts.length && !fallback) return false;
  const u=posts[0]||{uname:fallback.uname, col:fallback.col};
  const c=_PV.other; c.uid=uid; c.user={uid, uname:u.uname, col:u.col}; c.active=null; c.mode='posts'; c.kind=null;
  _curUserProf=c.user;
  _pvBuild(c);
  document.getElementById('uprofHdrName').innerHTML=esc(u.uname)+_demoTag(uid);   // 이름은 위 머리줄에(내 프로필은 숫자 줄 앞에)
  _pvFillHead(c);
  const el=document.getElementById('userProf'); el.classList.add('open'); el.scrollTop=0;
  document.body.classList.add('uprof-open');   // 다른 사람 프로필에서도 아래 탭 줄이 보이게(12-21 사용자 결정, 인스타처럼)
  document.body.classList.remove('uprof-down');   // 판을 열면 탭 줄은 늘 보이는 채로 시작(내리면 숨고 휙 올리면 나온다 — _setupFeedScrollUX)
  pvSetMode('other','posts');
  return true;
}
// 뒤로가기로 프로필 하나가 닫힐 때: 바로 아래에 다른 사람 프로필이 쌓여 있으면 그 프로필을 보던 자리 그대로 다시 보여 준다
function _uprofBack(at){
  const prev=at||_backStack[_backStack.length-1];
  if(!(prev && prev.type==='userProf' && prev.uid && _uprofShow(prev.uid, prev.fb))){ closeUserProf(); return; }
  if(prev.kind) _PV.other.kind=prev.kind;
  if(prev.kind || prev.mode && prev.mode!=='posts') pvSetMode('other', prev.mode||'posts');
  const el=document.getElementById('userProf'), y=prev.y||0; el.scrollTop=y; requestAnimationFrame(()=>{ el.scrollTop=y; });
}
function closeUserProf(){
  const c=_PV.other;
  document.getElementById('userProf').classList.remove('open');
  document.body.classList.remove('uprof-open','uprof-down');
  try{ _profOverChat(false); }catch(e){}   // 채팅 위에 띄웠던 순서를 되돌린다
  _pvSpyOff(c); c.feedOn=false;
  _curUserProf=null; c.active=null;
  uprofMapMarkers.forEach(m=>{ try{ m.ov.setMap(null); }catch(e){} }); uprofMapMarkers=[];
}
// 지도 핀을 누르면: 그 글로 스크롤 + 반짝
function profMapMarkerTap(pid){
  const c=document.getElementById('userProf').classList.contains('open')?_PV.other:_PV.me;
  _pvActivate(c,pid);
  const root=document.getElementById(c.root);
  const find=()=>(root&&root.querySelector('#pc-'+CSS.escape(pid))) || (root&&root.querySelector(`.pgrid-item[data-pid="${pid}"]`));
  let card=find();
  // 체크인·저장 칸을 보던 중이면 게시물 칸으로 바꿔 그 글을 보여 준다(12-25 점검: 그 칸들에선 글 핀을 눌러도 아무 일이 없었다)
  if(!card){ const p=S.posts().find(x=>x.id===pid); if(p) c.kind=p.kind==='moment'?'moment':'pin'; pvSetMode(c.k,'posts'); _pvActivate(c,pid); card=find(); }
  if(!card) return;
  const mw=_pvEl(c,'MapWrap'), top=(mw?mw.offsetHeight+(parseFloat(getComputedStyle(mw).top)||0):0)+(parseFloat(getComputedStyle(root).paddingTop)||0);   // 글 머리가 지도 바로 아래에 오게(가운데로 맞추면 이름이 지도 밑에 들어갔다)
  _autoScroll(root, root.scrollTop+card.getBoundingClientRect().top-root.getBoundingClientRect().top-top);
  card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
  setTimeout(()=>card.classList.remove('flash'),1700);
}

// ── 예전 이름(다른 파일·버튼이 부르는 것) → 위 하나로 ──
function setProfMode(m){ pvSetMode('me',m); }
function setProfFilter(f){ pvSetMode('me',f); }
function setUprofMode(m){ pvSetMode('other',m); }
function initProfMapAll(keep){ pvInitMap('me', keep); }
function initProfMap(){ pvInitMap('me'); }
function initProfMapCheckins(){ pvInitMap('me'); }
function initProfMapSaved(){ pvInitMap('me'); }
function initUprofMap(){ pvInitMap('other'); }
function fitProfMapToPins(){ const m=profMapObj; if(m && _PV.me.overview && _PV.me.mode==='saved'){ pvInitMap('me'); return; }   // 북마크 칸의 '전부 보기'를 덮지 않게
  if(m) centerMapOnRecent(m, _profFitPts||[], {level:_profMapLevel, fallback:LOC, emptyLevel:Math.max(_profMapLevel,6), label:'내 프로필'}); }
function centerProfMap(){ pvCenter('me'); }
function centerUprofMap(){ pvCenter('other'); }
function highlightProfPin(pid){ _pvActivate(_PV.me,pid); }
function highlightUprofPin(pid){ _pvActivate(_PV.other,pid); }
function profGridTap(pid){ pvGridTap('me',pid); }
function uprofGridTap(pid){ pvGridTap('other',pid); }
function profCheckinTap(id){ ckRowTap(id,'prof'); }

// 프로필 모드(SVG): 'posts'(격자) | 'checkin'(행 목록) | 'saved'(저장한 게시물·장소)
//  지도는 모드와 무관하게 '내 게시물 + 체크인 + 저장' 전부(설정에서 종류별 끄기). 목록만 바뀐다.
let _profFilter='all';
let _profMode='posts';
let _profMapShow=S.g('profMapShow',{posts:true,checkins:true,saved:true});   // (예전 설정 — 이제 _mapShow가 대신함)
// ── 지도에 보일 것(홈·검색·프로필 지도 공용) — 켜고 끄는 건 '표시'뿐, 기록은 그대로 ──
let _mapShow=Object.assign({checkins:true,saved:true,bookmarks:true}, S.g('mapShow',null)||{checkins:_profMapShow.checkins!==false, saved:_profMapShow.saved!==false});
const _MAPOPT_WRAP={home:'homeMapWrap', srch:'srchMapWrap', place:'placeMapWrap', prof:'profMapWrap', uprof:'uprofMapWrap'};
let _uprofCkShow=true;   // 다른 사람 프로필 지도에서 그 사람 체크인 보이기(그 화면에서만)
// 내 표시(체크인·핀마크·북마크)를 지도에 그린다. o.ok(lat,lng)=그릴지, o.ckTap(c)=체크인 핀 눌렀을 때, o.wrap(ov,lat,lng)=배열에 넣을 모양
function _drawMyMarks(mapObj, arr, o){
  if(!mapObj) return; o=o||{};
  const ok=(lat,lng)=>_validLatLng(lat,lng)&&(!o.ok||o.ok(+lat,+lng)), put=(ov,lat,lng)=>arr.push(o.wrap?o.wrap(ov,+lat,+lng):ov);
  const main=(lat,lng,nm,pid)=>!!(o.mains&&o.mains.some(m=>_validLatLng(m.lat,m.lng)&&(dist(+lat,+lng,m.lat,m.lng)<25||_samePlaceSave(m,{lat:+lat,lng:+lng,name:nm||'',placeId:pid||null}))));   // 같은 장소에 주인공 핀(보는 글·묶음, 모두의 명소·축제)이 있으면 내 표시는 안 그린다(12-31 사용자)
  const cks=(o.checkins!==false && _mapShow.checkins!==false) ? S.g('checkins',[]).filter(c=>(!c.uid||c.uid===ME.id)&&_validLatLng(c.lat,c.lng)) : [];
  cks.filter(c=>ok(c.lat,c.lng)&&!main(c.lat,c.lng,c.place,c.placeId)).slice(-15)
    .forEach(c=>put(_placePin(mapObj,c.lat,c.lng,'checkin',{onclick:o.ckTap?o.ckTap(c):`openCheckinPlacePosts('${c.id}')`,title:`${esc(c.place||'여기')} 체크인`},2),c.lat,c.lng));
  if(o.saved!==false && _mapShow.saved!==false) savedPlaces().filter(s=>ok(s.lat,s.lng) && !_markUnderCk(s,cks) && !main(s.lat,s.lng,s.name,s.placeId)).slice(0,15)   // 체크인(명소)한 곳엔 저장 표시를 겹치지 않는다(명소 → 체크인 → 저장)
    .forEach(s=>put(_placePin(mapObj,s.lat,s.lng,'saved',{col:_svListCol(s.list),onclick:`openSavedPlaceDetail('${s.id}')`,title:esc(s.name||'')},2),s.lat,s.lng));
  if(o.bookmarks===true) _myBookmarkPosts()   // 북마크한 글은 프로필 저장 탭의 '북마크' 칸을 볼 때만 지도에 표시
.filter(p=>ok(p.lat,p.lng)).slice(0,15)
    .forEach(p=>put(kov(p.lat,p.lng,`<div class="bm-marker" onclick="openDetail('${p.id}')" title="북마크한 글">${IC_BM}</div>`,mapObj,0.5,0.5,2),p.lat,p.lng));
}
function _myBookmarkPosts(){ const vis=S.visiblePosts(); return savedPosts().map(x=>vis.find(p=>p.id===x.pid)).filter(p=>p&&!(p.kind==='moment'&&(Date.now()-p.ts)>DAY)); }
const IC_CKPIN='<svg class="ic-pm" viewBox="0 0 24 24" aria-hidden="true"><path class="pm-h" d="M12 22s7-6.3 7-12.2a7 7 0 1 0-14 0C5 15.7 12 22 12 22Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path class="ck-c" d="M8.8 9.9l2.3 2.3 4.1-4.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const IC_SLIDERS='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/></svg>';
// 점 세 개를 누르면: 같은 줄 왼쪽으로 동그란 버튼이 펼쳐진다 — [내 체크인][핀마크][북마크]는 누를 때마다 켜짐(보라)/꺼짐(회색), 맨 왼쪽 [지도 설정]은 반경·스케일 창.
function toggleMapOpt(which){
  const cur=document.getElementById('mapOptRow');
  if(cur){ const same=cur.dataset.w===which; _closeMapOpt(); if(same) return; }
  const wrap=document.getElementById(_MAPOPT_WRAP[which]); if(!wrap) return;
  const row=document.createElement('div'); row.id='mapOptRow'; row.className='map-opt-row'; row.dataset.w=which;
  wrap.appendChild(row); _renderMapOptRow();
}
function _closeMapOpt(){ const pw=_mapOptEditingW(); ['mapOptRow','mapOptPanel'].forEach(id=>{ const e=document.getElementById(id); if(e) e.remove(); }); if(pw) _rangeEdit(pw,false); }
// 범위 원은 [지도 설정] 창이 열려 범위를 고르는 동안에만 보인다(12-22 사용자: '범위 원은 핫플 묶음에만, 나머지는 범위 설정할 때만').
function _mapOptEditingW(){ const p=document.getElementById('mapOptPanel'); return p?p.dataset.w:null; }
function _mapOptEditing(w){ return _mapOptEditingW()===w; }
function _rangeEdit(w,on){
  try{
    if(w==='home' && homeMapObj){
      // 창이 열리면 범위 원이 다 보이게(◎를 누르기 전 처음 화면에서도 — 12-27 밤 점검: 예전엔 ◎나 범위를 한 번 누른 뒤에만 원이 보였다)
      if(on && !_homeSub && RADIUS<99999 && (FEED_LOC||LOC)){ const c=FEED_LOC||LOC; homeMapObj.setLevel(_rangeLevel(RADIUS)); homeMapObj.setCenter(kll(c.lat,c.lng)); }
      refreshHomeMapPins(true);
      if(!on && typeof _meHold!=='undefined' && _meHold && LOC && !_homeSub){ homeMapObj.setLevel(_focusLevel()); homeMapObj.setCenter(kll(LOC.lat,LOC.lng)); }   // ◎로 내 위치를 보던 중이면 내 위치로
      else if(!on && _homeActive){ _homeActiveKey=null; const a=_homeActive; _homeActive=null; _setHomeActive(a,true); }
    } else if(w==='srch' && typeof _srchRegion!=='undefined' && _srchRegion && srchMapObj){
      const rg=_srchRegion;
      if(on && !_srchSubG && _srchOvOn){ _srchDrawRegionCircle(rg); if(rg.me) _srchFitRange(rg); }   // 맨 위에서는 이미 범위 전체 + 핀이 보인다 — 그대로 둔다
      else if(on && !_srchSubG){ srchMapObj.setLevel(_rangeLevel(rg.radius||1000)); srchMapObj.setCenter(kll(rg.lat,rg.lng)); _srchDrawRegionCircle(rg); }
      else { _srchDrawRegionCircle(null); _srchRegionPin=''; _srchRegionFollow(); }
    }
  }catch(e){}
}
function _renderMapOptRow(){
  const row=document.getElementById('mapOptRow'); if(!row) return;
  const b=(k,ic,l)=>`<button class="mo-rb${_mapShow[k]!==false?' on':''}" onclick="setMapShow('${k}')" title="${l}" aria-label="${l}" aria-pressed="${_mapShow[k]!==false}">${ic}</button>`;
  // 다른 사람 프로필: 그 사람 체크인만 켜고 끔(핀마크는 본인만 보는 것이라 없음)
  if(row.dataset.w==='uprof'){ row.innerHTML=`<button class="mo-rb set" onclick="toggleMapOptPanel()" title="지도 설정" aria-label="지도 설정">${IC_SLIDERS}</button><button class="mo-rb${_uprofCkShow?' on':''}" onclick="_uprofCkShow=!_uprofCkShow;_renderMapOptRow();pvInitMap('other',true)" title="체크인" aria-label="체크인">${IC_CKPIN}</button>`; return; }
  row.innerHTML=`<button class="mo-rb set" onclick="toggleMapOptPanel()" title="지도 설정" aria-label="지도 설정">${IC_SLIDERS}</button>`
    + b('checkins',IC_CKPIN,'내 체크인') + b('saved',IC_PM,'핀마크');
}
function toggleMapOptPanel(){
  const cur=document.getElementById('mapOptPanel'); if(cur){ const w=cur.dataset.w; cur.remove(); _rangeEdit(w,false); return; }
  const row=document.getElementById('mapOptRow'); if(!row) return;
  const el=document.createElement('div'); el.id='mapOptPanel'; el.className='map-opt-panel'; el.dataset.w=row.dataset.w;
  // 지도를 작게 줄여도 창이 잘리지 않게(12-21 사용자: '지도는 그대로, 창만 똑같이 다 보이게') — 지도 안이 아니라 화면 위에 띄운다.
  //  모양·자리는 그대로(지도 폭, 버튼 줄 바로 위). 위에 자리가 모자라면 버튼 줄 바로 아래로.
  document.body.appendChild(el); _renderMapOpt(); _placeMapOptPanel(); _rangeEdit(el.dataset.w,true);
}
function _placeMapOptPanel(){
  const el=document.getElementById('mapOptPanel'), row=document.getElementById('mapOptRow'); if(!el||!row) return;
  const wrap=row.parentNode.getBoundingClientRect(), r=row.getBoundingClientRect();
  el.style.cssText=`position:fixed;left:${wrap.left+10}px;width:${Math.max(200,wrap.width-22)}px;right:auto;bottom:auto;top:0;z-index:1500`;
  const h=el.offsetHeight, hdr=document.getElementById('hdr'), hb=hdr&&getComputedStyle(hdr).display!=='none'?Math.max(0,hdr.getBoundingClientRect().bottom):0;
  let top=r.top-8-h;
  if(top<hb+6) top=r.bottom+8;
  el.style.top=Math.max(6,top)+'px';
}
function _mapOptLevel(w){ try{ const m=w==='home'?homeMapObj:w==='prof'?profMapObj:w==='uprof'?uprofMapObj:w==='place'?placeMapObj:srchMapObj; if(m&&m.getLevel) return m.getLevel(); }catch(e){} return w==='prof'?_profMapLevel:_mapScalePref; }
function _renderMapOpt(){
  const el=document.getElementById('mapOptPanel'); if(!el) return;
  const w=el.dataset.w, lv=Math.max(1,Math.min(9,_mapOptLevel(w)));
  // 검색 탭 지역 피드: '이 지역 범위'(홈의 '내 주변 반경'과 같은 자리·모양, 12-21 사용자 결정)
  const rg=(w==='srch' && typeof _srchRegion!=='undefined' && _srchRegion && !_srchRegion.one) ? _srchRegion : null;   // '축제·행사·명소·핫플' 화면에도(12-27 사용자 '여기는 왜 범위 설정이 안 보이지') — 축제 하나만 보는 화면에만 없다
  const ownH=!RADIUS_OPTS.some(o=>o.v===RADIUS);   // 홈도 검색과 같은 다섯 칸(100m·1km·10km·30km·직접, 12-27 사용자)
  el.innerHTML=(w==='home'?`<div class="mo-lbl">내 주변 반경</div><div class="pms-row">${RADIUS_OPTS.map(o=>`<button class="pms-tog${RADIUS===o.v?' on':''}" onclick="setRadius(${o.v});_renderMapOpt()">${o.l}</button>`).join('')}<button class="pms-tog${ownH?' on':''}" onclick="askHomeRadius()">${ownH?fmtR(RADIUS):'직접'}</button></div>`:'')
    +(rg?(()=>{ const r=rg.radius||1000, own=!REGION_R_OPTS.some(o=>o.v===r);   // 넷째 칸 '직접'(12-21 사용자 결정): 숫자를 넣어 범위를 정함. 정한 뒤엔 그 값이 칸에 보임
      return `<div class="mo-lbl">${rg.me?'내 주변 범위':'이 지역 범위'}</div><div class="pms-row">${REGION_R_OPTS.map(o=>`<button class="pms-tog${r===o.v?' on':''}" onclick="setRegionRadius(${o.v});_renderMapOpt()">${o.l}</button>`).join('')}<button class="pms-tog${own?' on':''}" onclick="askRegionRadius()">${own?fmtR(r):'직접'}</button></div>`; })():'')
    +`<div class="pms-scale"><span>스케일</span><input type="range" min="1" max="9" step="1" value="${lv}" oninput="setMapOptLevel(+this.value)"><span id="moLvl">${lv<=3?'가깝게':lv<=6?'보통':'멀리'}</span></div>`;
}
function setMapShow(k){
  _mapShow[k]=_mapShow[k]===false; S.s('mapShow',_mapShow); _renderMapOptRow();
  // 켜고 끈 것을 글로도 알려 준다(12-23 사용자: '저장 켜짐·꺼짐을 모르겠다')
  toast(({checkins:'내 체크인을',saved:'핀마크한 곳을',bookmarks:'북마크를'}[k]||'')+(_mapShow[k]!==false?' 지도에 보여요':' 지도에서 숨겼어요'));
  try{ refreshHomeMapPins(true); }catch(e){}
  try{ _srchDrawMyMarks(); }catch(e){}
  try{ _placeDrawMyMarks(); _placeRepin(); }catch(e){}   // 장소 화면의 핀도(핀마크를 숨기면 보통 핀으로 — 12-31 사용자 '숨겼는데 계속 보인다')
  try{ if(document.getElementById('s-profile').classList.contains('active')){ initProfMapAll(true); if(k==='saved' && _PV.me && _PV.me.mode==='saved' && _svTab!=='post') renderProfSaved(document.getElementById('profTimeline')); } }catch(e){}
}
function setMapOptLevel(v){
  const el=document.getElementById('mapOptPanel'); if(!el) return; const w=el.dataset.w; v=Math.max(1,Math.min(9,+v||4));
  if(w==='home'){ setMapScalePref(v); if(homeMapObj) homeMapObj.setLevel(v); }
  else if(w==='prof'){ _profMapLevel=v; S.s('profMapLevel',v); if(profMapObj) profMapObj.setLevel(v); }
  else if(w==='uprof'){ if(uprofMapObj) uprofMapObj.setLevel(v); }
  else if(w==='place'){ if(placeMapObj) placeMapObj.setLevel(v); }
  else if(srchMapObj) srchMapObj.setLevel(v);
  const l=document.getElementById('moLvl'); if(l) l.textContent=v<=3?'가깝게':v<=6?'보통':'멀리';
}
window.addEventListener('resize',()=>{ try{ _placeMapOptPanel(); }catch(e){} });
document.addEventListener('pointerdown', e=>{ if(document.getElementById('mapOptRow') && !e.target.closest('#mapOptPanel,#mapOptRow,.map-opt-btn,.ui-ask')){   // 숫자 넣는 창(.ui-ask)은 이 창에서 띄운 것 — 그 안을 눌러도 닫지 않는다
  const hadPanel=!!document.getElementById('mapOptPanel'); _closeMapOpt();
  if(hadPanel) _popShut(e);   // [지도 설정] 창이 떠 있었으면 이 누름은 창 닫기로만(밑의 글이 열리지 않게). 버튼 줄만 떠 있을 땐 그대로 눌린다
} }, {capture:true});
// 검색 탭 지도의 내 표시(검색 결과 핀과 따로 관리 — 지도를 다시 그릴 때마다 같이 그림)
let _srchMyMarks=[];
let _srchMains=[];   // 검색 지도의 주인공 핀 자리(보는 글·묶음, 맨 위에서는 명소·축제·뜨는 곳 핀들) — 인자 없이 부르면 마지막 것을 그대로 쓴다
function _srchDrawMyMarks(mains){
  if(mains!==undefined) _srchMains=mains||[];
  _srchMyMarks.forEach(m=>{ try{ m.setMap(null); }catch(e){} }); _srchMyMarks.length=0;
  if(!srchMapObj) return;
  _drawMyMarks(srchMapObj, _srchMyMarks, {mains:_srchMains});
}
let _profMapLevel=S.g('profMapLevel',5);
// 체크인 장소의 게시물 더보기 → 검색 탭 장소 페이지(장소 상세는 하나)
function openCheckinPlacePosts(id){
  const c=_ckById(id); if(!c) return;
  openPlacePage({name:c.place||'', lat:c.lat, lng:c.lng, placeId:c.placeId||null});
}
// 저장(SVG): 저장했던 게시물 또는 장소. 목록(컬렉션)별로 묶어 보여준다.
let _svTab='place';   // 프로필 저장 탭의 칸: 'place'=핀마크(장소) / 'post'=북마크(게시물)
function setSvTab(k){ _svTab=k; const r=document.getElementById('s-profile'), y=r?r.scrollTop:0; pvSetMode('me','saved'); if(r) r.scrollTop=y; }   // 칸에 맞춰 지도도 바뀜(북마크 칸 = 북마크한 글 위치)
function renderProfSaved(tl){
  if(!tl) return;
  tl.style.display='block';
  const lists=savedLists(), multi=lists.length>1;
  const posts=savedPosts().map(s=>({s, p:S.visiblePosts().find(p=>p.id===s.pid)})).filter(x=>x.p), places=savedPlaces();
  const frag=document.createDocumentFragment();
  const sub=document.createElement('div'); sub.className='sv-sub';
  sub.innerHTML=`<button class="sv-sub-opt${_svTab==='place'?' on':''}" onclick="setSvTab('place')">${IC_PM}핀마크 <span class="n">${places.length}</span></button>
    <button class="sv-sub-opt${_svTab==='post'?' on':''}" onclick="setSvTab('post')">${IC_BM}북마크 <span class="n">${posts.length}</span></button>
    <button class="sv-sub-mng" onclick="openSavedLists()">목록 관리</button>`;   // 목록 이름·색 바꾸기(설정 › 저장 목록과 같은 창 — 12-31 사용자가 못 찾음)
  frag.appendChild(sub);
  const hdr=(l,n)=>{ if(!multi) return; const h=document.createElement('div'); h.className='sv-list-hdr'; h.innerHTML=`${_svColDot(l.col||0,10)}${esc(l.name)} <span class="n">${n}</span>`; frag.appendChild(h); };
  if(_svTab==='place'){
    // 점 세 개에서 핀마크를 꺼 두면 지도가 비어 보인다 — 왜 비었는지와 다시 켜는 버튼(12-31 사용자 '지도에 왜 안 떠')
    if(places.length && _mapShow.saved===false){ const h=document.createElement('div'); h.className='sv-hid'; h.innerHTML=`<span>핀마크를 지도에서 숨겨 두었어요</span><button onclick="setMapShow('saved')">지도에 보이기</button>`; frag.appendChild(h); }
    if(!places.length){ const e=document.createElement('div'); e.innerHTML=`<div class="empty"><div class="ei">${IC_EI_PIN}</div><h4>핀마크한 장소가 없어요</h4><p>가보고 싶은 곳의 장소 페이지에서<br>[핀마크]를 눌러 모아두세요</p><div class="eacts"><button class="ebtn" onclick="goTab('search')">장소 찾아보기</button></div></div>`; frag.appendChild(e); }
    lists.forEach(l=>{
      const lpl=places.filter(s=>(s.list||'default')===l.id); if(!lpl.length) return;
      hdr(l,lpl.length);
      lpl.forEach(sp=>{
        const atHere=_postsAtPlace({name:sp.name,lat:sp.lat,lng:sp.lng,placeId:sp.placeId||null});
        const g={name:sp.name,lat:sp.lat,lng:sp.lng,posts:atHere,count:atHere.length,key:sp.placeId?('pid:'+sp.placeId):('nm:'+sp.name)};
        const st=_groupStats(g);
        const el=document.createElement('div'); el.className='sv-place'; el.dataset.svid=sp.id;
        el.innerHTML=`<div class="hp-sec-head">
            <button class="pv-pm-ic on" aria-label="핀마크 해제" onclick="event.stopPropagation();svRowToggle(this)">${IC_PM}</button>
            <span class="hp-sec-name">${esc(sp.name)}<small>${_savedFestEnded(sp)?'끝난 축제':(sp.cat?esc(sp.cat):'핀마크한 곳')}</small></span>
            <span class="hp-stats"><span>${IC_PM}${fmtCount(st.saves+1)}</span></span>
            <button class="hp-more" aria-label="게시물 더보기" onclick="openSavedPlacePosts('${sp.id}')">${IC_MORE}</button>
          </div>`;
        el.querySelector('.hp-sec-name').addEventListener('click',()=>focusSavedPlace(sp.id));
        // 이름 없이 저장된 장소 → 동네 이름으로 보여준다(표시만, 저장 키는 그대로)
        if(!sp.name || sp.name==='저장한 장소'){ _dongName(sp.lat,sp.lng,nm=>{ if(!nm) return; const t=el.querySelector('.hp-sec-name'); if(t&&t.firstChild) t.firstChild.textContent=nm+' 근처'; }); }
        frag.appendChild(el);
      });
    });
  } else {
    if(!posts.length){ const e=document.createElement('div'); e.innerHTML=`<div class="empty"><div class="ei">🔖</div><h4>북마크한 게시물이 없어요</h4><p>다시 보고 싶은 글 아래의 <span class="ei-inl">${IC_BM}</span> 를 눌러 모아두세요</p><div class="eacts"><button class="ebtn" onclick="goTab('home')">피드 둘러보기</button></div></div>`; frag.appendChild(e); }
    else {
      // 게시물 칸과 같은 모양(12-31 사용자 '응'): 최근에 저장한 글부터 이어서, 오른쪽 위 버튼으로 격자. 목록 이름 줄은 없다(글은 목록을 고르지 않는다).
      const v=_pvView(), bar=document.createElement('div'); bar.className='pv-viewbar';
      bar.innerHTML=`<button class="${v==='feed'?'on':''}" onclick="pvSetView('me','feed')" aria-label="글로 보기" title="글로 보기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="10" rx="2"/><path d="M4 17.5h16M4 20.5h10"/></svg></button><button class="${v==='grid'?'on':''}" onclick="pvSetView('me','grid')" aria-label="격자로 보기" title="격자로 보기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/></svg></button>`;
      frag.appendChild(bar);
      const lp=posts.map(x=>x.p);
      if(v==='grid'){
        const grid=document.createElement('div'); grid.className='pgrid';
        grid.innerHTML=lp.map(p=>{
          const imgs=_postImgs(p);
          const inner = imgs.length ? `<img src="${imgs[0]}" loading="lazy" alt="">${imgs.length>1?`<span class="pg-multi">${imgs.length}</span>`:''}`
                                    : `<div class="pg-txt" style="background:${_spTextBg(p.id)}">${esc(p.txt||'')}</div>`;
          return `<div class="pgrid-item" data-pid="${p.id}" onclick="openDetail('${p.id}')">${inner}</div>`;
        }).join('');
        frag.appendChild(grid);
      } else lp.forEach(p=>frag.appendChild(mkCard(p)));
    }
  }
  tl.innerHTML=''; tl.appendChild(frag);
  { const c=_PV.me; _pvSpyOff(c); if(_svTab==='post' && posts.length){ c.active=null; _profActivePid=null; c.overview=true; const r=document.getElementById(c.root); c.ovY=r?r.scrollTop:0; if(_pvView()!=='grid') _pvSpyOn(c); } }
}
// 프로필 핀마크 줄의 왼쪽 리본 = 그 자리에서 핀마크 해제(12-31 사용자 '여기서 저장 해제할 수 있어야'). 채운 검정 = 저장됨.
//  잘못 눌렀을 때 되돌릴 수 있게 줄은 그 자리에 흐리게 남고(리본은 선), 한 번 더 누르면 같은 목록·같은 자리로 돌아온다. 칸을 다시 그리면 사라진다
function svRowToggle(b){
  const el=b.closest('.sv-place'); if(!el) return; const list=savedPlaces();
  if(el._off){ const o=el._off; list.splice(Math.min(o.i,list.length),0,o.sp); el._off=null; toast('다시 핀마크했어요'); }
  else { const i=list.findIndex(x=>x.id===el.dataset.svid); if(i<0) return; el._off={sp:list[i],i}; list.splice(i,1); toast('핀마크를 해제했어요 · 다시 누르면 되돌려요'); }
  S.s('savedPlaces',list);
  const on=!el._off; b.classList.toggle('on',on); el.classList.toggle('off',!on); b.setAttribute('aria-label',on?'핀마크 해제':'다시 핀마크');
  const st=el.querySelector('.hp-stats'); if(st) st.style.visibility=on?'':'hidden';
  const n=document.querySelector('#s-profile .sv-sub-opt .n'); if(n) n.textContent=list.length;
  try{ _sweepSoon(); pvInitMap('me'); }catch(e){}
}
function focusSavedPlace(id){ const sp=savedPlaces().find(x=>x.id===id); if(sp&&profMapObj){ profMapObj.panTo(kll(sp.lat,sp.lng)); } }
function openSavedPlacePosts(id){ const sp=savedPlaces().find(x=>x.id===id); if(!sp) return; _openSaved(sp); }

// 프로필(내/타인) 발자국 지도 마커 — 홈 지도와 동일한 디자인.
// 마커 탭 → 아래 목록에서 해당 게시물로 스크롤 + 강조.
function _profPinHtml(p, active){
  return _footprintMarkerHtml(p, active, `profMapMarkerTap('${p.id}')`);
}

// 발자국 지도 초기 위치: 여러 지역에 흩어져 있어도 전체(setBounds)로 멀리 보여주지 않고,
// "가장 최근 게시물"(리스트 맨 앞 = ts 내림차순) 중심으로 레벨 5~6 정도 가깝게 보여준다.
// 유효 게시물이 없으면 내 GPS 중심. (지연 렌더 보정 + 최신 호출만 반영하는 토큰 포함)
let _recenterSeq=0;
function centerMapOnRecent(map, pts, opts){
  if(!map) return;
  opts=opts||{};
  const clean=(pts||[]).filter(p=>_validLatLng(p.lat,p.lng)).map(p=>({lat:+p.lat,lng:+p.lng}));
  const tok=++_recenterSeq; map._recTok=tok;
  const apply=()=>{
    if(map._recTok!==tok) return;                 // 더 최근 호출이 있으면 취소(예전 필터로 안 튐)
    if(map.relayout) map.relayout();
    if(clean.length){
      map.setCenter(kll(clean[0].lat, clean[0].lng));   // 가장 최근 게시물 중심
      map.setLevel(opts.level||5);
      console.log(`[프로필지도] ${opts.label||''} 최근 게시물 중심 (${clean[0].lat.toFixed(5)},${clean[0].lng.toFixed(5)}) → 레벨 ${map.getLevel?map.getLevel():'?'} (유효 ${clean.length}개)`);
    } else if(opts.fallback && _validLatLng(opts.fallback.lat,opts.fallback.lng)){
      map.setCenter(kll(+opts.fallback.lat, +opts.fallback.lng));
      map.setLevel(opts.emptyLevel||6);
      console.log(`[프로필지도] ${opts.label||''} 게시물 없음 → 내 GPS 중심 레벨 ${map.getLevel?map.getLevel():'?'}`);
    }
  };
  apply();
  setTimeout(apply, 320);
}
// 프로필 편집 중 임시 사진(undefined 없음: null=사진없음, string=새 사진 data URL)
let _epPic=null;
// 이미지를 정사각형 size×size 로 커버-크롭 리사이즈(localStorage 절약: JPEG 0.8)
function _resizeImg(file, size, cb){
  const r=new FileReader();
  r.onload=e=>{
    const img=new Image();
    img.onload=()=>{
      const c=document.createElement('canvas'); c.width=size; c.height=size;
      const ctx=c.getContext('2d');
      const s=Math.min(img.width,img.height);        // 짧은 변 기준 정사각 크롭
      ctx.drawImage(img, (img.width-s)/2, (img.height-s)/2, s, s, 0, 0, size, size);
      try{ cb(c.toDataURL('image/jpeg',0.8)); }catch(err){ cb(e.target.result); }
    };
    img.onerror=()=>toast('이미지를 불러오지 못했어요');
    img.src=e.target.result;
  };
  r.readAsDataURL(file);
}
function onEpPic(e){
  const f=e.target.files&&e.target.files[0]; if(!f) return;
  if(!/^image\//.test(f.type)){ toast('이미지 파일만 가능해요'); e.target.value=''; return; }
  _resizeImg(f, 200, url=>{ _epPic=url; _renderEpAv(); });
  e.target.value='';
}
function removeEpPic(){ _epPic=null; _renderEpAv(); }
function _renderEpAv(){
  const el=document.getElementById('epAv'); if(!el) return;
  if(_epPic){ el.className='av l has-pic'; el.innerHTML=`<img src="${_epPic}" alt="">`; }
  else { el.className=`av l ${ME.col||'c0'}`; el.innerHTML=''; el.textContent=ini((document.getElementById('epName').value||ME.name)); }
  const rm=document.getElementById('epPicRm'); if(rm) rm.style.display=_epPic?'inline-flex':'none';
}
function openEditProf(){
  document.getElementById('epName').value=ME.name;
  document.getElementById('epBio').value=ME.bio||'';
  _epPic = ME.pic || null;
  _renderEpAv();
  openM('editprof');
  _bioInit();
}
// 소개는 두 줄까지(12-29 사용자) — 쓰는 칸에서도, 폭 360 휴대폰의 프로필에서도 두 줄에 들어가는 만큼만 써진다. 글자 수가 아니라 실제 줄로 잰다(줄바꿈·영어·이모지 때문에).
const BIO_W=264;   // 폭 360 화면에서 프로필 소개 칸의 폭
function _bioFits(t){
  const ta=document.getElementById('epBio'); let m=document.getElementById('bioMeas');
  if(!m){ m=document.createElement('div'); m.id='bioMeas'; m.style.cssText='position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:anywhere'; document.body.appendChild(m); }
  const two=(w,fs)=>{ m.style.width=w+'px'; m.style.fontSize=fs+'px'; m.style.lineHeight='20px'; m.textContent=t+'\u200b'; return m.offsetHeight<=40; };
  const cs=getComputedStyle(ta), w=ta.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  return two(BIO_W,13) && (w<=0 || two(w,parseFloat(cs.fontSize)));
}
// 넘치면 방금 넣은 글자만 들어가는 만큼 남긴다(이미 쓴 글은 그대로)
function _bioCut(old,t){
  if(_bioFits(t)) return t;
  let a=0; while(a<old.length && a<t.length && old[a]===t[a]) a++;
  let b=0; while(b<old.length-a && b<t.length-a && old[old.length-1-b]===t[t.length-1-b]) b++;
  const head=t.slice(0,a), tail=t.slice(t.length-b), mid=Array.from(t.slice(a,t.length-b));
  while(mid.length && !_bioFits(head+mid.join('')+tail)) mid.pop();
  return head+mid.join('')+tail;
}
function _bioInit(){
  const ta=document.getElementById('epBio'); let good=_bioCut('',ta.value); ta.value=good;   // 예전에 길게 쓴 소개는 프로필에 보이는 두 줄만
  const note=document.getElementById('epBioNote'), full=on=>note.classList.toggle('full',on);   // 알림 글은 쓰는 칸을 가려서, 칸 이름 옆 글자를 진하게
  full(false);
  const chk=()=>{ const t=ta.value; if(_bioFits(t)){ if(t!==good) full(false); good=t; return; }
    const c=_bioCut(good,t), end=t.length-ta.selectionEnd; ta.value=good=c; const at=Math.max(0,c.length-end); ta.setSelectionRange(at,at); full(true); };
  ta.oninput=e=>{ if(!e.isComposing) chk(); };   // 한글을 조합하는 중엔 건드리지 않고, 글자가 다 되면 잰다
  ta.oncompositionend=chk; ta.onblur=chk;
}
function saveProf(){
  const n=document.getElementById('epName').value.trim();
  if(!n){toast('이름을 입력해주세요');return;}
  ME.name=n; ME.bio=document.getElementById('epBio').value.trim(); ME.pic=_epPic||null;
  try{ S.s('me',ME); }
  catch(err){ toast('저장 공간이 부족해요. 사진을 제거해 주세요'); return; }
  // 이름을 바꾸면 내가 쓴 글·댓글의 이름도 같이 바꾼다
  try{ const ps=S.posts(); let ch=false; ps.forEach(p=>{ if(p.uid===ME.id&&p.uname!==n){ p.uname=n; ch=true; } (p.cmts||[]).forEach(c=>{ if(c.uid===ME.id&&c.uname!==n){ c.uname=n; ch=true; } }); }); if(ch) S.setPosts(ps); }catch(e){}
  if(document.getElementById('mo-editprof').classList.contains('on')) history.back(); else closeM('editprof');   // 뒤로가기 기록도 같이 정리
  renderProfile();
  const pfa=document.getElementById('pfAv'); if(pfa) setAvatar(pfa,ME);
  const pfn=document.getElementById('pfName'); if(pfn) pfn.textContent=ME.name;
  const sub=document.getElementById('setProfSub'); if(sub) sub.textContent=ME.name+(ME.bio?' · '+ME.bio:'');
  renderFeed();   // 내 게시물 아바타도 새 사진으로 갱신
  toast('프로필이 저장됐어요');
}

