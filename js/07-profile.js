// ═══════════════════════════════════════════════
// POST DETAIL
// ═══════════════════════════════════════════════
let activeDetailPid=null;
// 상세 화면 아래 입력칸에서 바로 댓글 달기(창을 하나 더 띄우지 않음)
function sendDetailCmt(){
  const i=document.getElementById('dtCmtInp'), t=i.value.trim(); if(!t||!activeDetailPid) return;
  const prev=activePid; activePid=activeDetailPid; document.getElementById('cmtInp').value=t; sendCmt(); activePid=prev;
  i.value=''; openDetail(activeDetailPid,true);
  const b=document.getElementById('detailBody'); if(b) b.scrollTop=b.scrollHeight;
}
function openDetail(id, rerender){
  const posts=S.posts(), p=posts.find(x=>x.id===id); if(!p){ if(!rerender) toast('삭제됐거나 지금은 볼 수 없는 게시물이에요'); return; }
  if(p.kind==='moment' && (Date.now()-p.ts)>DAY && !(ME&&p.uid===ME.id)){ toast('24시간이 지나 사라진 모먼트예요'); return; }
  activeDetailPid=id;
  if(!rerender){ p.views=(p.views||0)+1; S.setPosts(posts); }   // 상세 열람 = 조회 1 증가
  const body=document.getElementById('detailBody');
  body.innerHTML='';
  const card=mkCard(p,{showLoc:true});   // 상세엔 지도가 없으니 위치 줄을 보여준다
  const pb=card.querySelector('.pc-body'); if(pb){ pb.classList.remove('clamp'); const m=pb.querySelector('.pc-more'); if(m) m.remove(); }   // 상세에선 글 전체
  // 상세 창 모양(12-19 사용자 결정): 위 오른쪽의 저장·공유·좋아요를 사진 아래 한 줄로 내리고 숫자를 함께 보여준다.
  //  사진 아래 댓글 한 줄 미리보기는 아래 댓글 목록과 겹쳐서 상세에서는 없앤다.
  const acts=card.querySelector('.pc-acts'), foot=card.querySelector('.pc-foot');
  if(acts){
    const row=document.createElement('div'); row.className='dt-acts';
    const nC=(p.cmts||[]).length;
    const cb=document.createElement('button'); cb.className='act-btn dt-cmt'; cb.setAttribute('aria-label','댓글 '+nC+'개');
    cb.innerHTML=`${IC_CMT_ROUND}<span class="act-n">${fmtCount(nC)}</span>`;
    cb.onclick=e=>{ e.stopPropagation(); const i=document.getElementById('dtCmtInp'); if(i) i.focus(); };
    [...acts.children].forEach(b=>row.appendChild(b));   // 저장·공유·좋아요 버튼을 그대로 옮긴다(누르면 하는 일은 같다)
    const like=row.querySelector('.ic-heart'); if(like) row.insertBefore(like.closest('.act-btn'), row.firstChild);
    row.insertBefore(cb, row.children[1]||null);
    const bm=row.querySelector('.bm-btn');
    if(bm){
      const n=document.createElement('span'); n.className='act-n'; bm.appendChild(n);
      const upd=()=>{ const q=S.posts().find(x=>x.id===p.id)||p; n.textContent=fmtCount(typeof _postSaves==='function'?_postSaves(q):0); };
      upd(); bm.addEventListener('click',()=>setTimeout(upd,0));
    }
    acts.remove();
    (foot||card.lastElementChild).before(row);
  }
  if(foot) foot.remove();
  body.appendChild(card);
  const ch=document.createElement('div');
  ch.style.cssText='padding:12px 14px 6px;border-top:1px solid var(--border);font-size:13px;font-weight:700;color:var(--text2)';
  ch.id='dtCmtHdr'; ch.textContent=`댓글 ${(p.cmts||[]).length}개`;
  body.appendChild(ch);
  (p.cmts||[]).forEach(c=>{
    const el=document.createElement('div');
    el.className='cmt-item';
    el.innerHTML=`${avHtml(c.uid,c.uname,c.col,'s')}
      <div class="cmt-body"><div class="cmt-name">${esc(c.uname)}${c.here?'<span class="here-badge sm">체크인</span>':''}</div>
        <div class="cmt-text">${esc(c.txt)}</div>
        <div class="cmt-time">${fmtTime(c.ts)}</div></div>
      <button class="more-btn" style="align-self:flex-start" onclick="openCmtMenu('${id}','${c.id}')" aria-label="더보기">⋯</button>`;
    body.appendChild(el);
  });
  if(!rerender) openM('detail');
}

// ═══════════════════════════════════════════════
// PROFILE
// ═══════════════════════════════════════════════
function renderProfile(){
  if(!ME) return;
  setAvatar(document.getElementById('profAv'),ME,'m');

  const nmEl=document.getElementById('profName'); if(nmEl) nmEl.textContent=ME.name;
  document.getElementById('profId').textContent='@'+ME.id.replace('u_','user');
  const bioEl=document.getElementById('profBio');
  if(bioEl){ if(ME.bio){ bioEl.textContent=ME.bio; bioEl.style.display='block'; } else bioEl.style.display='none'; }
  const mine=S.posts().filter(p=>p.uid===ME.id);
  const stP=document.getElementById('stPosts'); if(stP) stP.textContent=fmtCount(mine.length);
  const stC=document.getElementById('stCks'); if(stC) stC.textContent=fmtCount(checkinsOf(ME.id).length);
  const{followers:meFr,following:meFg}=fakeFollowStats(ME.id);
  document.getElementById('stFr').textContent=fmtCount(meFr);
  document.getElementById('stFg').textContent=fmtCount(meFg+_uprofFollowed.size);
  const settREl=document.getElementById('settR');
  if(settREl) settREl.textContent=fmtR(RADIUS);
  setProfMode(_profMode==='moment'||_profMode==='pin'?'posts':_profMode);   // 기본: 게시물(격자)
}

// 핀/모먼트 단일 타임라인 + 필터: 'all'(전체) | 'pin' | 'moment'
// 내 프로필은 지난 모먼트도 전부, 타인 프로필은 24시간 지난 모먼트 숨김.
function _applyProfFilter(all, f, mine){
  const now=Date.now();
  let list=all;
  if(!mine) list=list.filter(p=> !(p.kind==='moment' && (now-p.ts)>DAY)); // 타인: 만료 모먼트 숨김
  if(f==='pin') list=list.filter(p=>(p.kind||'pin')==='pin');
  else if(f==='moment') list=list.filter(p=>p.kind==='moment' && (mine || (now-p.ts)<=DAY));
  return list;
}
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
  if(o.checkins!==false && _mapShow.checkins!==false) S.g('checkins',[]).filter(c=>(!c.uid||c.uid===ME.id)&&ok(c.lat,c.lng)).slice(-15)
    .forEach(c=>put(_placePin(mapObj,c.lat,c.lng,'checkin',{onclick:o.ckTap?o.ckTap(c):`openCheckinPlacePosts('${c.id}')`,title:`${esc(c.place||'여기')} 체크인`},2),c.lat,c.lng));
  if(o.saved!==false && _mapShow.saved!==false) savedPlaces().filter(s=>ok(s.lat,s.lng)).slice(0,15)
    .forEach(s=>put(_placePin(mapObj,s.lat,s.lng,'saved',{onclick:`openSavedPlaceDetail('${s.id}')`,title:esc(s.name||'')},2),s.lat,s.lng));
  if(o.bookmarks===true) _myBookmarkPosts()   // 북마크한 글은 프로필 저장 탭의 '북마크' 칸을 볼 때만 지도에 표시
.filter(p=>ok(p.lat,p.lng)).slice(0,15)
    .forEach(p=>put(kov(p.lat,p.lng,`<div class="bm-marker" onclick="openDetail('${p.id}')" title="북마크한 글">${IC_BM}</div>`,mapObj,0.5,0.5,2),p.lat,p.lng));
}
function _myBookmarkPosts(){ const vis=S.visiblePosts(); return savedPosts().map(x=>vis.find(p=>p.id===x.pid)).filter(p=>p&&!(p.kind==='moment'&&(Date.now()-p.ts)>DAY)); }
const IC_CKPIN='<svg class="ic-pm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.3 7-12.2a7 7 0 1 0-14 0C5 15.7 12 22 12 22Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.8 9.9l2.3 2.3 4.1-4.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const IC_SLIDERS='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/></svg>';
// 점 세 개를 누르면: 같은 줄 왼쪽으로 동그란 버튼이 펼쳐진다 — [내 체크인][핀마크][북마크]는 누를 때마다 켜짐(보라)/꺼짐(회색), 맨 왼쪽 [지도 설정]은 반경·스케일 창.
function toggleMapOpt(which){
  const cur=document.getElementById('mapOptRow');
  if(cur){ const same=cur.dataset.w===which; _closeMapOpt(); if(same) return; }
  const wrap=document.getElementById(_MAPOPT_WRAP[which]); if(!wrap) return;
  const row=document.createElement('div'); row.id='mapOptRow'; row.className='map-opt-row'; row.dataset.w=which;
  wrap.appendChild(row); _renderMapOptRow();
}
function _closeMapOpt(){ ['mapOptRow','mapOptPanel'].forEach(id=>{ const e=document.getElementById(id); if(e) e.remove(); }); }
function _renderMapOptRow(){
  const row=document.getElementById('mapOptRow'); if(!row) return;
  const b=(k,ic,l)=>`<button class="mo-rb${_mapShow[k]!==false?' on':''}" onclick="setMapShow('${k}')" title="${l}" aria-label="${l}" aria-pressed="${_mapShow[k]!==false}">${ic}</button>`;
  // 다른 사람 프로필: 그 사람 체크인만 켜고 끔(핀마크는 본인만 보는 것이라 없음)
  if(row.dataset.w==='uprof'){ row.innerHTML=`<button class="mo-rb set" onclick="toggleMapOptPanel()" title="지도 설정" aria-label="지도 설정">${IC_SLIDERS}</button><button class="mo-rb${_uprofCkShow?' on':''}" onclick="_uprofCkShow=!_uprofCkShow;_renderMapOptRow();if(uprofMapObj)initUprofMap(_uprofCurList)" title="체크인" aria-label="체크인">${IC_CKPIN}</button>`; return; }
  row.innerHTML=`<button class="mo-rb set" onclick="toggleMapOptPanel()" title="지도 설정" aria-label="지도 설정">${IC_SLIDERS}</button>`
    + b('checkins',IC_CKPIN,'내 체크인') + b('saved',IC_PM,'핀마크');
}
function toggleMapOptPanel(){
  const cur=document.getElementById('mapOptPanel'); if(cur){ cur.remove(); return; }
  const row=document.getElementById('mapOptRow'); if(!row) return;
  const el=document.createElement('div'); el.id='mapOptPanel'; el.className='map-opt-panel'; el.dataset.w=row.dataset.w;
  row.parentNode.appendChild(el); _renderMapOpt();
}
function _mapOptLevel(w){ try{ const m=w==='home'?homeMapObj:w==='prof'?profMapObj:w==='uprof'?uprofMapObj:w==='place'?placeMapObj:srchMapObj; if(m&&m.getLevel) return m.getLevel(); }catch(e){} return w==='prof'?_profMapLevel:_mapScalePref; }
function _renderMapOpt(){
  const el=document.getElementById('mapOptPanel'); if(!el) return;
  const w=el.dataset.w, lv=Math.max(1,Math.min(9,_mapOptLevel(w)));
  el.innerHTML=(w==='home'?`<div class="mo-lbl">내 주변 반경</div><div class="pms-row">${RADIUS_OPTS.map(o=>`<button class="pms-tog${RADIUS===o.v?' on':''}" onclick="setRadius(${o.v});_renderMapOpt()">${o.l}</button>`).join('')}</div>`:'')
    +`<div class="pms-scale"><span>스케일</span><input type="range" min="1" max="9" step="1" value="${lv}" oninput="setMapOptLevel(+this.value)"><span id="moLvl">${lv<=3?'가깝게':lv<=6?'보통':'멀리'}</span></div>`;
}
function setMapShow(k){
  _mapShow[k]=_mapShow[k]===false; S.s('mapShow',_mapShow); _renderMapOptRow();
  try{ refreshHomeMapPins(true); }catch(e){}
  try{ _srchDrawMyMarks(); }catch(e){}
  try{ _placeDrawMyMarks(); }catch(e){}
  try{ if(document.getElementById('s-profile').classList.contains('active')) initProfMapAll(); }catch(e){}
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
document.addEventListener('pointerdown', e=>{ if(document.getElementById('mapOptRow') && !e.target.closest('#mapOptPanel,#mapOptRow,.map-opt-btn')) _closeMapOpt(); }, {capture:true});
// 검색 탭 지도의 내 표시(검색 결과 핀과 따로 관리 — 지도를 다시 그릴 때마다 같이 그림)
let _srchMyMarks=[];
function _srchDrawMyMarks(){
  _srchMyMarks.forEach(m=>{ try{ m.setMap(null); }catch(e){} }); _srchMyMarks.length=0;
  if(!srchMapObj) return;
  _drawMyMarks(srchMapObj, _srchMyMarks, {});
}
let _profMapLevel=S.g('profMapLevel',5);
function setProfMode(mode){
  if(mode==='moment'||mode==='pin'||mode==='all') mode='posts';
  _profMode=mode;
  if(_profFeedOn){ _profFeedOn=false; try{ history.back(); }catch(e){} }   // 내 글 피드를 보다가 다른 칸을 누르면 쌓아둔 뒤로가기 한 칸 정리
  const seg=document.getElementById('profSeg');
  if(seg) seg.querySelectorAll('.ps-opt').forEach(b=>b.classList.toggle('active', b.dataset.mode===mode));
  const tl=document.getElementById('profTimeline');
  _teardownProfTimelineScrollSpy();
  if(mode==='posts'){
    const all=S.posts().filter(p=>p.uid===ME.id).sort((a,b)=>b.ts-a.ts);
    renderProfGrid(all);
  } else if(mode==='checkin'){
    renderProfCheckins(tl);
  } else if(mode==='saved'){
    renderProfSaved(tl);
  }
  initProfMapAll();
}
// 하위 호환 래퍼(기존 호출부 유지)
function setProfFilter(f){ setProfMode(f); }

// 게시물 격자(SVG: "프로필 들어가면 게시물이 먼저 보이게, 격자사진으로")
function renderProfGrid(list){
  const tl=document.getElementById('profTimeline'); if(!tl) return;
  tl.style.display='block';
  if(!list.length){
    tl.innerHTML=`<div class="empty"><div class="ei">📸</div><h4>아직 게시물이 없어요</h4><p>핀은 지도에 꽂아두는 영구 기록,<br>모먼트는 24시간 보여주고 내 프로필엔 남아요.</p>
      <div class="eacts"><button class="ebtn pri" onclick="goTab('post')">+ 첫 글 남기기</button></div></div>`;
    return;
  }
  const grid=document.createElement('div'); grid.className='pgrid';
  grid.innerHTML=list.map(p=>{
    const imgs=_postImgs(p); const kind=(p.kind==='moment')?'⚡':'📌';
    const inner = imgs.length ? `<img src="${imgs[0]}" loading="lazy" alt="">${imgs.length>1?`<span class="pg-multi">${imgs.length}</span>`:''}`
                              : `<div class="pg-txt" style="background:${_spTextBg(p.id)}">${esc(p.txt||'')}</div>`;
    return `<div class="pgrid-item" data-pid="${p.id}" onclick="profGridTap('${p.id}')">${inner}<span class="pg-kind">${kind}</span></div>`;
  }).join('');
  tl.innerHTML=''; tl.appendChild(grid);
}
// 격자 탭: 한 번 → 지도에서 그 핀으로 / 두 번 → 상세
// 격자에서 글을 누르면: 내 글이 홈 피드처럼 죽 이어지고(누른 글부터), 위 지도는 보고 있는 글 위치로 따라 움직인다. 뒤로 = 격자.
let _profFeedOn=false;
function profGridTap(pid){
  const tl=document.getElementById('profTimeline'), root=document.getElementById('s-profile'); if(!tl||!root) return;
  const list=S.posts().filter(p=>p.uid===ME.id).sort((a,b)=>b.ts-a.ts);
  const back=root.scrollTop;
  _profFeedOn=true;
  pushScreen(()=>{ _profFeedOn=false; if(_profMode==='posts'){ setProfMode('posts'); setTimeout(()=>{ root.scrollTop=back; },30); } });
  tl.innerHTML='<button class="prof-feed-back" onclick="history.back()">‹ 격자로 보기</button>';
  list.forEach(p=>tl.appendChild(mkCard(p)));
  highlightProfPin(pid);
  const card=document.getElementById('pc-'+pid), map=document.getElementById('profMapWrap');
  if(card){ for(let k=0;k<2;k++){ const mb=map?map.getBoundingClientRect().bottom:root.getBoundingClientRect().top; root.scrollTop=Math.max(0, root.scrollTop+card.getBoundingClientRect().top-mb-2); } }   // 지도가 위에 붙으면서 높이가 달라지므로 두 번 맞춤
  _setupProfTimelineScrollSpy();
}
// 체크인 행 목록(SVG): "(장소)에 체크인 [게시물 더보기]" — 탭하면 지도가 그곳으로
function renderProfCheckins(tl){
  if(!tl) return;
  tl.style.display='block';
  const list=checkinsOf(ME.id).slice().sort((a,b)=>b.ts-a.ts);
  if(!list.length){
    tl.innerHTML=`<div class="empty"><div class="ei">✓</div><h4>체크인 기록이 없어요</h4><p>홈 지도 왼쪽 위 ✓ 체크인으로<br>지금 있는 곳을 남겨보세요</p><div class="eacts"><button class="ebtn pri" onclick="goTab('home');setTimeout(()=>startCheckin(),200)">✓ 지금 위치 체크인</button></div></div>`;
    return;
  }
  tl.innerHTML=list.map(c=>`
    <div class="ck-row" id="ckrow-${c.id}" onclick="profCheckinTap('${c.id}')">
      <div class="ck-badge">✓</div>
      <div class="ck-txt">
        <div class="ck-place">${esc(c.place||'여기')} <span class="ck-suffix">에 체크인</span></div>
        <div class="ck-time">${fmtTime(c.ts)}</div>
      </div>
      <button class="hp-more" onclick="event.stopPropagation();openCheckinPlacePosts('${c.id}')">게시물<br>더보기</button>
    </div>`).join('');
}
function profCheckinTap(id){
  document.querySelectorAll('.ck-row.active').forEach(r=>r.classList.remove('active'));
  const row=document.getElementById('ckrow-'+id); if(row) row.classList.add('active');
  focusCheckin(id,'prof');
}
// 체크인 장소의 게시물 더보기 → 검색 탭 장소 페이지(장소 상세는 하나)
function openCheckinPlacePosts(id){
  const c=S.g('checkins',[]).find(x=>x.id===id); if(!c) return;
  openPlacePage({name:c.place||'', lat:c.lat, lng:c.lng, placeId:c.placeId||null});
}
// 저장(SVG): 저장했던 게시물 또는 장소. 목록(컬렉션)별로 묶어 보여준다.
let _svTab='place';   // 프로필 저장 탭의 칸: 'place'=핀마크(장소) / 'post'=북마크(게시물)
function setSvTab(k){ _svTab=k; renderProfSaved(document.getElementById('profTimeline')); try{ initProfMapAll(); }catch(e){} }   // 칸에 맞춰 지도도 바뀜(북마크 칸 = 북마크한 글 위치)
function renderProfSaved(tl){
  if(!tl) return;
  tl.style.display='block';
  const lists=savedLists(), multi=lists.length>1;
  const posts=savedPosts().map(s=>({s, p:S.visiblePosts().find(p=>p.id===s.pid)})).filter(x=>x.p), places=savedPlaces();
  const frag=document.createDocumentFragment();
  const sub=document.createElement('div'); sub.className='sv-sub';
  sub.innerHTML=`<button class="sv-sub-opt${_svTab==='place'?' on':''}" onclick="setSvTab('place')">${IC_PM}핀마크 <span class="n">${places.length}</span></button>
    <button class="sv-sub-opt${_svTab==='post'?' on':''}" onclick="setSvTab('post')">${IC_BM}북마크 <span class="n">${posts.length}</span></button>`;
  frag.appendChild(sub);
  const hdr=(l,n)=>{ if(!multi) return; const h=document.createElement('div'); h.className='sv-list-hdr'; h.innerHTML=`${esc(l.name)} <span class="n">${n}</span>`; frag.appendChild(h); };
  if(_svTab==='place'){
    if(!places.length){ const e=document.createElement('div'); e.innerHTML=`<div class="empty"><div class="ei">📍</div><h4>핀마크한 장소가 없어요</h4><p>가보고 싶은 곳의 장소 페이지에서<br>[핀마크]를 눌러 모아두세요</p><div class="eacts"><button class="ebtn" onclick="goTab('search')">장소 찾아보기</button></div></div>`; frag.appendChild(e); }
    lists.forEach(l=>{
      const lpl=places.filter(s=>(s.list||'default')===l.id); if(!lpl.length) return;
      hdr(l,lpl.length);
      lpl.forEach(sp=>{
        const atHere=_postsAtPlace({name:sp.name,lat:sp.lat,lng:sp.lng,placeId:sp.placeId||null});
        const g={name:sp.name,lat:sp.lat,lng:sp.lng,posts:atHere,count:atHere.length,key:sp.placeId?('pid:'+sp.placeId):('nm:'+sp.name)};
        const st=_groupStats(g);
        const el=document.createElement('div'); el.className='sv-place'; el.dataset.svid=sp.id;
        el.innerHTML=`<div class="hp-sec-head">
            <span class="hp-tag pop" style="color:var(--primary)">${IC_PM}</span>
            <span class="hp-sec-name">${esc(sp.name)}<small>${sp.cat?esc(sp.cat):'핀마크한 곳'}</small></span>
            <span class="hp-stats"><span>${IC_PM}${fmtCount(st.saves+1)}</span></span>
            <button class="hp-more" onclick="openSavedPlacePosts('${sp.id}')">게시물<br>더보기</button>
          </div>`;
        el.querySelector('.hp-sec-name').addEventListener('click',()=>focusSavedPlace(sp.id));
        // 이름 없이 저장된 장소 → 동네 이름으로 보여준다(표시만, 저장 키는 그대로)
        if(!sp.name || sp.name==='저장한 장소'){ _dongName(sp.lat,sp.lng,nm=>{ if(!nm) return; const t=el.querySelector('.hp-sec-name'); if(t&&t.firstChild) t.firstChild.textContent=nm+' 근처'; }); }
        frag.appendChild(el);
      });
    });
  } else {
    if(!posts.length){ const e=document.createElement('div'); e.innerHTML=`<div class="empty"><div class="ei">🔖</div><h4>북마크한 게시물이 없어요</h4><p>다시 보고 싶은 글의 🔖를 눌러 모아두세요</p><div class="eacts"><button class="ebtn" onclick="goTab('home')">피드 둘러보기</button></div></div>`; frag.appendChild(e); }
    lists.forEach(l=>{
      const lp=posts.filter(x=>(x.s.list||'default')===l.id).map(x=>x.p); if(!lp.length) return;
      hdr(l,lp.length);
      const grid=document.createElement('div'); grid.className='pgrid';
      grid.innerHTML=lp.map(p=>{
        const imgs=_postImgs(p);
        const inner = imgs.length ? `<img src="${imgs[0]}" loading="lazy" alt="">${imgs.length>1?`<span class="pg-multi">${imgs.length}</span>`:''}`
                                  : `<div class="pg-txt" style="background:${_spTextBg(p.id)}">${esc(p.txt||'')}</div>`;
        return `<div class="pgrid-item" data-pid="${p.id}" onclick="openDetail('${p.id}')">${inner}</div>`;
      }).join('');
      frag.appendChild(grid);
    });
  }
  tl.innerHTML=''; tl.appendChild(frag);
}
function focusSavedPlace(id){ const sp=savedPlaces().find(x=>x.id===id); if(sp&&profMapObj){ profMapObj.panTo(kll(sp.lat,sp.lng)); } }
function openSavedPlacePosts(id){ const sp=savedPlaces().find(x=>x.id===id); if(!sp) return; openPlacePage({name:sp.name, lat:sp.lat, lng:sp.lng, placeId:sp.placeId||null, cat:sp.cat||null}); }
function toggleSvInfo(btn,id){
  const box=btn.parentElement.querySelector('.hp-info'); if(!box) return;
  const open=box.style.display==='none'; box.style.display=open?'block':'none'; btn.classList.toggle('open',open);
  if(open && !box.dataset.filled){ box.dataset.filled='1'; const sp=savedPlaces().find(x=>x.id===id); if(!sp) return; const ps=_postsAtPlace({name:sp.name,lat:sp.lat,lng:sp.lng,placeId:sp.placeId||null}); _fillPlaceBasicInfo({name:sp.name,lat:sp.lat,lng:sp.lng,posts:ps,count:ps.length,key:sp.placeId?('pid:'+sp.placeId):('nm:'+sp.name)}, box); }
}

// 프로필(내/타인) 발자국 지도 마커 — 홈 지도와 동일한 디자인.
// 마커 탭 → 아래 목록에서 해당 게시물로 스크롤 + 강조.
function _profPinHtml(p, active){
  return _footprintMarkerHtml(p, active, `profMapMarkerTap('${p.id}')`);
}
function profMapMarkerTap(pid){
  const inUprof = document.getElementById('userProf').classList.contains('open');
  if(inUprof) highlightUprofPin(pid); else highlightProfPin(pid);
  const card=document.getElementById('pc-'+pid) || document.querySelector(`.pgrid-item[data-pid="${pid}"]`);
  if(!card) return;
  card.scrollIntoView({behavior:'smooth',block:'center'});
  card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
  setTimeout(()=>{ card.classList.remove('flash'); }, 1700);
}

// 프로필 지도 — 내 게시물 + 체크인 + 저장 전부(설정 토글), 스케일은 설정값
function initProfMapAll(){
  const el=document.getElementById('profMapEl'); if(!el) return;
  _whenKakao(function(){
    if(!_profMapReset()) return;
    const posts=S.posts().filter(p=>p.uid===ME.id && !p.area && _validLatLng(p.lat,p.lng)).sort((a,b)=>b.ts-a.ts);
    const pts=[];
    if(true){   // 내 글은 항상 보임
      posts.forEach(p=>{
        const active=p.id===_profActivePid;
        const ov=_placePostPin(profMapObj,{...p,lat:+p.lat,lng:+p.lng},active,`profMapMarkerTap('${p.id}')`,active?5:3);
        profMapMarkers.push({ov,pid:p.id,lat:+p.lat,lng:+p.lng,img:_postImgs(p).length>0,p});
        pts.push({lat:+p.lat,lng:+p.lng});
      });
    }
    if(_mapShow.checkins!==false){ _addCheckinOverlays(profMapObj, profMapMarkers, ME.id, 'prof'); checkinsOf(ME.id).forEach(c=>pts.push({lat:+c.lat,lng:+c.lng})); }
    if(_profMode==='saved' && _svTab==='post') _drawMyMarks(profMapObj, profMapMarkers, {checkins:false, saved:false, bookmarks:true, wrap:(ov,lat,lng)=>({ov,pid:null,lat,lng,img:false})});   // 북마크한 글
    if(_mapShow.saved!==false){ _addSavedPlaceOverlays(profMapObj, profMapMarkers, 'prof'); savedPlaces().forEach(s=>pts.push({lat:+s.lat,lng:+s.lng})); }
    // 지도 초점: 지금 보는 목록 종류의 가장 최근 것
    let focusPts=pts;
    if(_profMode==='checkin') focusPts=checkinsOf(ME.id).slice().sort((a,b)=>b.ts-a.ts).map(c=>({lat:+c.lat,lng:+c.lng}));
    else if(_profMode==='saved') focusPts=(_svTab==='post'?_myBookmarkPosts():savedPlaces()).filter(x=>_validLatLng(x.lat,x.lng)).map(s=>({lat:+s.lat,lng:+s.lng}));
    else focusPts=posts.map(p=>({lat:+p.lat,lng:+p.lng}));
    _profFitPts=focusPts.length?focusPts:pts;
    fitProfMapToPins();
    _syncProfMapSettingsUI();
  });
}
// (하위 호환) 옛 호출부 → 전부 표시 지도
function initProfMap(){ initProfMapAll(); }
function initProfMapCheckins(){ initProfMapAll(); }
function initProfMapSaved(){ initProfMapAll(); }
// 프로필 지도 공통: 지도 확보 + 마커 초기화 + 내 위치 점
function _profMapReset(){
  const el=document.getElementById('profMapEl');
  if(!el) return null;
  if(!profMapObj){
    const c=LOC||{lat:37.5172,lng:127.0473};
    profMapObj=new kakao.maps.Map(el,{center:kll(c.lat,c.lng),level:_profMapLevel});
  }
  profMapMarkers.forEach(m=>m.ov.setMap(null)); profMapMarkers=[];
  if(LOC){
    const locOv=kov(LOC.lat,LOC.lng, myLocDot(), profMapObj,0.5,0.5,5);
    profMapMarkers.push({ov:locOv,pid:null,lat:LOC.lat,lng:LOC.lng,img:false});
  }
  return profMapObj;
}
// 지도 설정(우상단): 종류 토글 + 스케일
function toggleProfMapSettings(){ const el=document.getElementById('profMapSettings'); if(!el) return; el.style.display = el.style.display==='none'?'flex':'none'; _syncProfMapSettingsUI(); }
function _syncProfMapSettingsUI(){
  document.querySelectorAll('#profMapSettings .pms-tog').forEach(b=>b.classList.toggle('on', _profMapShow[b.dataset.k]!==false));
  const inp=document.getElementById('profScaleInp'); if(inp) inp.value=_profMapLevel;
  const lbl=document.getElementById('profScaleLbl'); if(lbl) lbl.textContent=_profMapLevel<=3?'가깝게':_profMapLevel<=6?'보통':'멀리';
}
function setProfMapKind(k,on){ _profMapShow[k]=!!on; S.s('profMapShow',_profMapShow); if(document.getElementById('s-profile').classList.contains('active')) initProfMapAll(); }
function toggleProfMapKind(k,btn){ _profMapShow[k]=_profMapShow[k]===false; S.s('profMapShow',_profMapShow); if(btn) btn.classList.toggle('on',_profMapShow[k]!==false); initProfMapAll(); }
function setProfMapLevel(v){ _profMapLevel=Math.max(1,Math.min(9,+v||5)); S.s('profMapLevel',_profMapLevel); if(profMapObj) profMapObj.setLevel(_profMapLevel); _syncProfMapSettingsUI(); }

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
function fitProfMapToPins(){
  centerMapOnRecent(profMapObj, _profFitPts||[], {level:_profMapLevel, fallback:LOC, emptyLevel:Math.max(_profMapLevel,6), label:'내 프로필'});
}
// 프로필 발자국 지도 '내 위치로 이동' 버튼 — 내 현재 GPS 위치로 지도 이동
function centerProfMap(){
  if(!LOC){ toast('위치 정보가 없어요. 위치를 먼저 설정해주세요.'); return; }
  if(!profMapObj) return;
  profMapObj.setLevel(_profMapLevel);
  profMapObj.panTo(kll(LOC.lat,LOC.lng));
}

function highlightProfPin(pid){
  _profActivePid=pid;
  // 기존 그리드 항목 강조 표시
  document.querySelectorAll('.pgrid-item').forEach(el=>{
    const isActive=el.dataset.pid===pid;
    el.style.outline=isActive?'3px solid var(--primary)':'';
    el.style.outlineOffset=isActive?'-3px':'';
    el.style.opacity=isActive?'1':'0.8';
  });
  // 맵 핀 강조 갱신(핀/모먼트 구분 유지 — 게시물 객체를 그대로 전달)
  profMapMarkers.forEach(m=>{
    if(!m.pid || !m.p) return;
    m.ov.setContent(_profPinHtml(m.p,m.pid===pid));
    m.ov.setZIndex(m.pid===pid?5:3);
  });
  // 지도 이동(스케일은 설정값 유지)
  const marker=profMapMarkers.find(m=>m.pid===pid);
  if(marker&&profMapObj){
    profMapObj.panTo(kll(marker.lat,marker.lng));
  }
}

// 내 프로필 게시물: 한 번 탭 → 지도 이동+핀 강조 / 더블탭 → 상세 페이지
let _profTapT=null, _profTapId=null;
function profPostTap(pid){
  highlightProfPin(pid); openDetail(pid); return;   // 한 번 탭 = 지도 표시 + 글 열기(12-15)
  if(_profTapId===pid && _profTapT){          // 두 번째 탭(더블탭)
    clearTimeout(_profTapT); _profTapT=null; _profTapId=null;
    openDetail(pid);
    return;
  }
  _profTapId=pid;                              // 첫 탭
  clearTimeout(_profTapT);
  _profTapT=setTimeout(()=>{ _profTapT=null; _profTapId=null; }, 320);
  highlightProfPin(pid);
}

// ── PROFILE TIMELINE SCROLL SPY ────────────────
// As the user scrolls the timeline, the post sitting just below the sticky
// map becomes "active": its pin recolors and the map smoothly pans to it.
// Uses panTo (not setCenter) and skips zoom changes so scrolling stays calm.
function _setupProfTimelineScrollSpy(){
  const root=document.getElementById('s-profile');
  const tl=document.getElementById('profTimeline');
  if(!root||!tl) return;
  _teardownProfTimelineScrollSpy();
  let pending=false;
  const findActive=()=>{
    pending=false;
    if(CURTAB!=='profile') return;
    const cards=tl.querySelectorAll('.post-card[id^="pc-"]');
    if(!cards.length) return;
    // Visible band = bottom of sticky map → top of bottom tab bar.
    // Live element rects make this accurate at any screen size.
    const mapEl=document.getElementById('profMapWrap');
    const tabBar=document.getElementById('tbar');
    const bandTop=mapEl?mapEl.getBoundingClientRect().bottom:0;
    const bandBot=tabBar?tabBar.getBoundingClientRect().top:window.innerHeight;
    const centerY=(bandTop+bandBot)/2;
    // Pick the card whose center is closest to the band center,
    // so a post becomes active as soon as it crosses the midline.
    let pick=null, pickScore=Infinity;
    for(const c of cards){
      const r=c.getBoundingClientRect();
      if(r.bottom<bandTop||r.top>bandBot) continue;
      const cc=(r.top+r.bottom)/2;
      const d=Math.abs(cc-centerY);
      if(d<pickScore){ pickScore=d; pick=c; }
    }
    if(!pick){
      // Fallback: no card overlaps the band yet (e.g. very top of feed)
      for(const c of cards){
        const r=c.getBoundingClientRect();
        const cc=(r.top+r.bottom)/2;
        const d=Math.abs(cc-centerY);
        if(d<pickScore){ pickScore=d; pick=c; }
      }
    }
    if(pick){
      const pid=pick.id.replace(/^pc-/,'');
      if(pid!==_profActivePid) _scrollHighlightProfPin(pid);
    }
  };
  _profScrollSpyHandler=()=>{
    if(pending) return;
    pending=true;
    requestAnimationFrame(findActive);
  };
  root.addEventListener('scroll',_profScrollSpyHandler,{passive:true});
  // Run once so the first post is highlighted before any scroll happens
  setTimeout(findActive,80);
}

function _teardownProfTimelineScrollSpy(){
  const root=document.getElementById('s-profile');
  if(_profScrollSpyHandler&&root){
    root.removeEventListener('scroll',_profScrollSpyHandler);
  }
  _profScrollSpyHandler=null;
}

function _scrollHighlightProfPin(pid){
  _profActivePid=pid;
  // Recolor pins only — no zoom change, smooth pan.
  profMapMarkers.forEach(m=>{
    if(!m.pid) return;
    m.ov.setContent(_profPinHtml(m.p,m.pid===pid));
    m.ov.setZIndex(m.pid===pid?5:3);
  });
  const marker=profMapMarkers.find(m=>m.pid===pid);
  if(marker&&profMapObj){ profMapObj.panTo(kll(marker.lat,marker.lng)); }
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
    img.onerror=()=>toast('이미지를 불러오지 못했어요.');
    img.src=e.target.result;
  };
  r.readAsDataURL(file);
}
function onEpPic(e){
  const f=e.target.files&&e.target.files[0]; if(!f) return;
  if(!/^image\//.test(f.type)){ toast('이미지 파일만 가능해요.'); e.target.value=''; return; }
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
}
function saveProf(){
  const n=document.getElementById('epName').value.trim();
  if(!n){toast('이름을 입력해주세요.');return;}
  ME.name=n; ME.bio=document.getElementById('epBio').value.trim(); ME.pic=_epPic||null;
  try{ S.s('me',ME); }
  catch(err){ toast('저장 공간이 부족해요. 사진을 제거해 주세요.'); return; }
  // 이름을 바꾸면 내가 쓴 글·댓글의 이름도 같이 바꾼다
  try{ const ps=S.posts(); let ch=false; ps.forEach(p=>{ if(p.uid===ME.id&&p.uname!==n){ p.uname=n; ch=true; } (p.cmts||[]).forEach(c=>{ if(c.uid===ME.id&&c.uname!==n){ c.uname=n; ch=true; } }); }); if(ch) S.setPosts(ps); }catch(e){}
  if(document.getElementById('mo-editprof').classList.contains('on')) history.back(); else closeM('editprof');   // 뒤로가기 기록도 같이 정리
  renderProfile();
  const pfa=document.getElementById('pfAv'); if(pfa) setAvatar(pfa,ME);
  const pfn=document.getElementById('pfName'); if(pfn) pfn.textContent=ME.name;
  const sub=document.getElementById('setProfSub'); if(sub) sub.textContent=ME.name+(ME.bio?' · '+ME.bio:'');
  renderFeed();   // 내 게시물 아바타도 새 사진으로 갱신
  toast('프로필이 저장됐어요.');
}

