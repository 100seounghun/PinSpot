// ═══════════════════════════════════════════════
// SETTINGS MODAL
// ═══════════════════════════════════════════════
function openSettingsModal(){
  const settREl=document.getElementById('settR');
  if(settREl) settREl.textContent=fmtR(RADIUS);
  // 프로필 요약
  const sub=document.getElementById('setProfSub');
  if(sub&&ME) sub.textContent=ME.name+(ME.bio?' · '+ME.bio:'');
  // 알림 토글 상태(기본 ON) — 발견형(주변·저장한 곳 근처)이 핵심이라 기본 켬
  const _tg=(id,key)=>{ const el=document.getElementById(id); if(el) el.checked = S.g('set_'+key,1)!=0; };
  _tg('setNtfNearby','ntfNearby'); _tg('setNtfSavedNear','ntfSavedNear');
  // SVG 설정 항목들 초기 표시
  const an=document.getElementById('setAcctName'); if(an&&ME) an.textContent=ME.name;
  const ai=document.getElementById('setAcctId'); if(ai&&ME){ const h=_handleTxt(ME.id); ai.textContent=h; ai.style.display=h?'':'none'; }   // 로그인 전엔 아이디가 없어 이름만(12-27)
  const av=document.getElementById('setAcctAv'); if(av&&ME){ av.innerHTML=''; av.className='s-ico grad'; setAvatar(av,ME,'s'); }
  const cn=document.getElementById('setCloseN'); if(cn) cn.textContent=closeFriends().length?closeFriends().length+'명':'';
  const sv=document.getElementById('setSavedSub'); if(sv) sv.textContent=`핀마크(장소) ${savedPlaces().length} · 북마크(게시물) ${savedPosts().length}`;
  _paintVis('account'); _paintSeg('langSeg', 'ko'); _paintSeg('dmAllowSeg', S.g('dmAllow','all'));
  _refreshPermLabels();
  _tg('setNtfPush','ntfPush');     _tg('setNtfDm','ntfDm');
  // 위치 공개 정밀도 — 기본 '장소 단위만'(approx). 안전한 쪽이 기본, 원하는 사람만 정밀로.
  const lp=S.g('locPrec','approx');
  document.getElementById('locPrecExact').classList.toggle('active',lp==='exact');
  document.getElementById('locPrecApprox').classList.toggle('active',lp!=='exact');
  // 공개 범위 세그먼트 반영
  _paintVis('moment'); _paintVis('checkin');
  const dm=document.getElementById('setDemo'); if(dm) dm.style.display=DEMO_REAL?'':'none';   // 데모를 끄면 데모 줄도 없다
  openM('settings');
}
// 설정에서 프로필로 가는 줄: 뒤로 = 보던 설정(높이까지). 예전엔 홈으로 나갔다
function setGoProf(mode){
  const b=()=>document.querySelector('#mo-settings .m-body'), y=b()?b().scrollTop:0, n=_backStack.length-1;
  const again=()=>setTimeout(()=>{ openSettingsModal(); const e=b(); if(e) e.scrollTop=y; },120);
  _closeOverlaysThen(()=>{ if(CURTAB!=='profile'){ goTab('profile'); const t=_backStack[_backStack.length-1]; if(t&&t.type==='tab') t.after=again; } else pushScreen(again); setProfMode(mode); });
}
// 알림 토글 저장(UI 상태 보존용)
function saveToggle(key,val){ S.s('set_'+key,val?1:0); }
// 위치 공개 정밀도 선택(UI만 — 실제 좌표 흐림 처리는 백엔드 붙일 때)
function setLocPrec(mode){
  S.s('locPrec',mode);
  document.getElementById('locPrecExact').classList.toggle('active',mode==='exact');
  document.getElementById('locPrecApprox').classList.toggle('active',mode!=='exact');
}
// 공개 범위: kind='moment'|'checkin', v='all'|'followers'|'me'. 저장 키 vis_moment / vis_checkin. 기본 'all'.
// (지금은 UI 상태 저장만. 실제 필터링은 서버 RLS로 — 클라이언트에서 거르면 뚫린다)
function getVis(kind){ return S.g('vis_'+kind,'all'); }
function setVis(kind,v){ S.s('vis_'+kind,v); _paintVis(kind); }
function _paintVis(kind){
  const seg=document.getElementById(kind==='moment'?'visMomentSeg':kind==='checkin'?'visCheckinSeg':'visAccountSeg'); if(!seg) return;
  const cur=getVis(kind);
  seg.querySelectorAll('.seg-opt').forEach(b=>b.classList.toggle('active', b.dataset.v===cur));
}
function _paintSeg(id,val){ const seg=document.getElementById(id); if(!seg) return; seg.querySelectorAll('.seg-opt').forEach(b=>b.classList.toggle('active', b.dataset.v===val)); }
// 언어(영어는 준비 중 — 선택은 저장만)
// 영어는 아직 없다 — 누르면 알려 주고 고른 칸은 한국어에 그대로 둔다(12-27 밤 점검: 화면은 한국어인데 English 칸이 켜진 채 남았다)
function setLang(v){ if(v==='en'){ toast('영어는 준비 중이에요. 지금은 한국어로만 볼 수 있어요'); v='ko'; } S.s('lang',v); _paintSeg('langSeg',v); }
// 메시지 받기 범위
function setDmAllow(v){ S.s('dmAllow',v); _paintSeg('dmAllowSeg',v); toast(v==='all'?'누구나 메시지를 보낼 수 있어요':v==='followers'?'팔로워만 메시지를 보낼 수 있어요':'새 메시지를 받지 않아요'); }
// 친한 친구 — 팔로우 중인 사람 중에서 고른다. 저장 키 closeFriends(uid 배열)
function closeFriends(){ return S.g('closeFriends',[]); }
function isCloseFriend(uid_){ return closeFriends().includes(uid_); }
function toggleCloseFriend(uid_){ let l=closeFriends(); if(l.includes(uid_)) l=l.filter(x=>x!==uid_); else l.push(uid_); S.s('closeFriends',l); openCloseFriends(true); const cn=document.getElementById('setCloseN'); if(cn) cn.textContent=l.length?l.length+'명':''; }
function openCloseFriends(reuse){
  const body=document.getElementById('cfBody'); if(!body) return;
  const names={}; S.posts().forEach(p=>{ if(!names[p.uid]) names[p.uid]={name:p.uname,col:p.col}; });
  (_DEMO_USERS||[]).forEach(u=>{ if(!names[u.id]) names[u.id]={name:u.name,col:u.col}; });
  const cands=[..._uprofFollowed].filter(id=>id!==ME.id);
  if(!cands.length){ body.innerHTML=`<div class="empty" style="padding:28px 12px"><div class="ei">💚</div><h4>아직 팔로우한 사람이 없어요</h4><p>친한 친구는 팔로우 중인 사람 중에서 골라요</p></div>`; }
  else body.innerHTML=`<div class="s-card">`+cands.map(id=>{ const u=names[id]||{name:id,col:'c0'}; const on=isCloseFriend(id); return `<div class="s-row" onclick="toggleCloseFriend('${id}')"><div class="s-ico" style="background:transparent;padding:0">${avHtml(id,u.name,u.col,'s')}</div><div class="s-txt"><div class="t">${esc(u.name)}</div><div class="sub">${esc(_handleTxt(id))}</div></div><span class="bmk-chk" style="opacity:${on?1:.15}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:16px;height:16px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span></div>`; }).join('')+`</div>`;
  if(!reuse) openM('closefriends');
}
// 저장 목록 관리 = js/03-base.js의 openSvSheet('manage') 하나(12-31)
// 앱/웹사이트 권한 — 브라우저 권한 상태 표시 + 재요청
function _refreshPermLabels(){
  const lp=document.getElementById('setPermLoc'), np=document.getElementById('setPermNtf');
  if(lp){ lp.textContent='확인 중…'; if(navigator.permissions&&navigator.permissions.query){ navigator.permissions.query({name:'geolocation'}).then(r=>{ lp.textContent = r.state==='granted'?'허용됨 · 탭하면 현재 위치 다시 가져오기':r.state==='denied'?'거부됨 · 브라우저 설정에서 허용해주세요':'아직 안 물어봄 · 탭해서 허용'; }).catch(()=>{ lp.textContent=LOC?'사용 중':'탭해서 허용'; }); } else lp.textContent=LOC?'사용 중':'탭해서 허용'; }
  if(np){ if(!('Notification' in window)) np.textContent='이 브라우저는 푸시를 지원하지 않아요'; else np.textContent = Notification.permission==='granted'?'허용됨':Notification.permission==='denied'?'거부됨 · 브라우저 설정에서 허용해주세요':'탭해서 허용'; }
}
function requestLocPermission(){
  if(!navigator.geolocation){ toast('이 기기에선 위치를 쓸 수 없어요'); return; }
  toast('현재 위치를 가져오는 중…');
  navigator.geolocation.getCurrentPosition(pos=>{ LOC={lat:pos.coords.latitude,lng:pos.coords.longitude}; _gpsReal=true; toast('위치를 갱신했어요'); _refreshPermLabels(); try{ renderFeed(); }catch(e){} }, err=>{ toast(err&&err.code===1?'위치 권한이 없어요. 브라우저 설정에서 허용해주세요':'지금 위치를 못 잡았어요. 잠시 뒤에 다시 눌러 주세요'); _refreshPermLabels(); }, {enableHighAccuracy:true, timeout:8000});
}
function requestNotifPermission(){
  if(!('Notification' in window)){ toast('이 브라우저는 푸시 알림을 지원하지 않아요'); return; }
  if(Notification.permission==='granted'){ toast('이미 허용돼 있어요'); return; }
  if(Notification.permission==='denied'){ toast('알림이 막혀 있어요. 브라우저 설정에서 허용해 주세요'); return; }   // 막아 둔 상태에선 브라우저가 다시 묻지 않아 눌러도 아무 일이 없었다(12-25 점검)
  Notification.requestPermission().then(p=>{ _refreshPermLabels(); toast(p==='granted'?'알림을 허용했어요':'알림을 허용하지 않았어요'); });
}
// 약관 모달 — 출시 전 초안 안내. 실제 전문은 법무 검토 후 교체.
const _LEGAL={
  terms:    {t:'이용약관',              body:'<p><b>핀스팟 이용약관</b> (초안)</p><p>이 문서는 서비스 출시 전 검토 중입니다. 정식 약관은 출시 시점에 게시되며, 주요 내용은 다음과 같습니다.</p><ul style="padding-left:18px;margin:8px 0"><li>서비스의 목적과 제공 범위</li><li>이용자가 올린 게시물의 권리와 책임</li><li>금지 행위(타인 비방·허위 위치·상업적 도배 등)와 제재</li><li>신고·차단 및 게시물 임시조치 절차</li><li>서비스 변경·중단, 분쟁 해결</li></ul>'},
  privacy:  {t:'개인정보처리방침',      body:'<p><b>핀스팟 개인정보처리방침</b> (초안)</p><p>수집 항목, 이용 목적, 보관 기간, 제3자 제공 여부, 이용자 권리(열람·정정·삭제·처리정지), 개인정보보호책임자 연락처를 포함한 정식 방침은 출시 시점에 게시됩니다.</p><p style="color:var(--text2)">※ 위치정보는 아래 「위치기반서비스 이용약관」에 따라 별도 동의를 받아 처리합니다.</p>'},
  location: {t:'위치기반서비스 이용약관', body:'<p><b>핀스팟 위치기반서비스 이용약관</b> (초안)</p><p>「위치정보의 보호 및 이용 등에 관한 법률」에 따라 일반 이용약관과 <b>별도로</b> 동의를 받습니다.</p><ul style="padding-left:18px;margin:8px 0"><li>수집하는 위치정보: 단말 GPS 좌표, 이용자가 선택한 장소</li><li>이용 목적: 주변 게시물 표시, 체크인·방문 인증, 주변 소식 알림</li><li>보유 기간: 서비스 이용 기간 동안(체크인 기록은 이용자가 삭제할 때까지)</li><li>제3자 제공: 이용자 동의 없이 개인위치정보를 제3자에게 제공하지 않습니다. 광고주 등에게는 <b>개인을 식별할 수 없는 집계 정보</b>만 제공합니다.</li><li>이용자 권리: 동의 철회, 위치정보 열람·정정·삭제 요구</li></ul>'},
};
function openLegal(kind){
  const d=_LEGAL[kind]; if(!d) return;
  document.getElementById('legalTitle').textContent=d.t;
  document.getElementById('legalBody').innerHTML=d.body;
  openM('legal'); document.getElementById('legalBody').scrollTop=0;   // 앞서 읽던 약관의 높이가 남아 중간부터 보였다
}
// 계정 삭제 — 앱스토어 심사 요건. 지금(로컬 전용)은 전체 초기화와 동일하게 동작, 백엔드 붙으면 서버 계정 삭제 API 호출로 교체.
async function deleteAccount(){
  if(!await uiAsk('정말 계정을 삭제할까요?\n내 글·체크인·저장 기록이 모두 지워지고 되돌릴 수 없어요.',{ok:'삭제',danger:true})) return;
  if(!await uiAsk('마지막 확인이에요. 계정을 삭제할게요.',{ok:'계정 삭제',danger:true})) return;
  localStorage.clear(); _rcpWipe();
  toast('계정이 삭제됐어요');
  setTimeout(()=>location.reload(),600);
}

// ═══════════════════════════════════════════════
// 신고 · 차단 (UGC 앱 심사 필수)
// ═══════════════════════════════════════════════
// 저장: ps_blocked = [uid...], ps_reports = [{id,type,targetId,targetUid,reason,ts}]
// 지금은 로컬 기록만. 백엔드 붙으면 reports는 서버로 전송, blocked는 서버 RLS 필터로 이관.
const REPORT_REASONS=[
  {k:'spam',    t:'스팸·광고',        s:'상업적 도배, 반복 홍보'},
  {k:'abuse',   t:'비방·혐오·괴롭힘',  s:'특정인 공격, 차별 표현'},
  {k:'sexual',  t:'음란·선정적',      s:'성적인 내용'},
  {k:'fakeloc', t:'허위 위치',        s:'실제와 다른 장소에 올림'},
  {k:'privacy', t:'개인정보 노출',     s:'타인 신상·동선 공개'},
  {k:'other',   t:'기타',             s:''},
];
function _blockedSet(){ return new Set(S.g('blocked',[])); }
function isBlocked(uid){ return _blockedSet().has(uid); }
// (S.visiblePosts 는 STORAGE 섹션의 S 객체에 정의 — 차단한 사용자 글을 뺀 표시용 목록)

// 게시물 ⋯ 메뉴
function openPostMenu(pid){
  const p=S.posts().find(x=>x.id===pid); if(!p) return;
  const own=p.uid===ME.id;
  document.getElementById('pmTitle').textContent=own?'내 게시물':(p.uname||'')+'님의 게시물';
  const rows=[];
  if(own){
    // 수정(12-28 사용자): 만들기 화면에서 사진·글·위치·공개 범위를 다 고친다(js/18c-edit.js). 24시간이 지난 모먼트만 없다
    if(_edCan(p)) rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>openPostEdit('${pid}'),60)"><div class="s-ico" style="background:var(--primary-l)">✏️</div><div class="s-txt"><div class="t">수정</div><div class="sub">사진·글·위치·공개 범위</div></div><span class="s-arr">›</span></div>`);
    rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>delPost('${pid}'),60)"><div class="s-ico" style="background:#FEF2F2">🗑️</div><div class="s-txt"><div class="t" style="color:var(--red)">삭제</div></div><span class="s-arr">›</span></div>`);
  } else {
    rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>hidePost('${pid}'),60)"><div class="s-ico" style="background:var(--primary-l)">🙈</div><div class="s-txt"><div class="t">관심 없음</div><div class="sub">이 글만 숨겨요</div></div><span class="s-arr">›</span></div>`);
    rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>openReport('post','${pid}','${p.uid}'),60)"><div class="s-ico" style="background:var(--primary-l)">🚩</div><div class="s-txt"><div class="t">신고하기</div><div class="sub">스팸·비방·허위 위치 등</div></div><span class="s-arr">›</span></div>`);
    rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>blockUser('${p.uid}','${escJs(p.uname)}'),60)"><div class="s-ico" style="background:#FEF2F2">⛔</div><div class="s-txt"><div class="t" style="color:var(--red)">이 사용자 차단</div><div class="sub">이 사람의 글이 더 이상 보이지 않아요</div></div><span class="s-arr">›</span></div>`);
  }
  document.getElementById('pmBody').innerHTML=rows.join('');
  openM('postmenu');
}
// 타인 프로필 ⋯ 메뉴 — 신고 / 차단. 차단하면 프로필을 닫는다(그 사람 글이 더 이상 안 보이므로).
function openUserMenu(){
  const u=_curUserProf; if(!u||u.uid===ME.id) return;
  document.getElementById('pmTitle').textContent=(u.uname||u.uid);
  const already=isBlocked(u.uid);
  const rows=[
    `<div class="s-row" onclick="history.back();setTimeout(()=>openReport('user','${u.uid}','${u.uid}'),60)"><div class="s-ico" style="background:var(--primary-l)">🚩</div><div class="s-txt"><div class="t">사용자 신고</div><div class="sub">사칭·스팸·지속적 괴롭힘 등</div></div><span class="s-arr">›</span></div>`,
    already
      ? `<div class="s-row" onclick="history.back();setTimeout(()=>{unblockUser('${u.uid}');history.back();},60)"><div class="s-ico" style="background:var(--surface-1,#F6F6F8)">🙂</div><div class="s-txt"><div class="t">차단 해제</div></div><span class="s-arr">›</span></div>`
      : `<div class="s-row" onclick="history.back();setTimeout(()=>_blockFromProf('${u.uid}','${escJs(u.uname||'')}'),60)"><div class="s-ico" style="background:#FEF2F2">⛔</div><div class="s-txt"><div class="t" style="color:var(--red)">이 사용자 차단</div><div class="sub">이 사람의 글·댓글이 더 이상 보이지 않아요</div></div><span class="s-arr">›</span></div>`
  ];
  document.getElementById('pmBody').innerHTML=rows.join('');
  openM('postmenu');
}
async function _blockFromProf(uid_,name){
  await blockUser(uid_,name);   // 차단하면 프로필 닫기까지 _rerenderAfterBlock이 한다
}
// 댓글 ⋯ 메뉴 (pid: 게시물, cid: 댓글)
function openCmtMenu(pid,cid){
  const p=S.posts().find(x=>x.id===pid); if(!p) return;
  const c=(p.cmts||[]).find(x=>x.id===cid); if(!c) return;
  const own=c.uid===ME.id;
  document.getElementById('pmTitle').textContent=own?'내 댓글':(c.uname||'')+'님의 댓글';
  const rows=[];
  if(own){
    rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>delCmt('${pid}','${cid}'),60)"><div class="s-ico" style="background:#FEF2F2">🗑️</div><div class="s-txt"><div class="t" style="color:var(--red)">삭제</div></div><span class="s-arr">›</span></div>`);
  } else {
    // 내 글에 달린 남의 댓글은 글쓴이가 지울 수 있다(12-30 사용자 — 인스타·당근처럼. 남의 것이라 한 번 묻는다)
    if(p.uid===ME.id) rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>delCmtOther('${pid}','${cid}'),60)"><div class="s-ico" style="background:#FEF2F2">🗑️</div><div class="s-txt"><div class="t" style="color:var(--red)">삭제</div></div><span class="s-arr">›</span></div>`);
    rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>openReport('comment','${cid}','${c.uid}','${pid}'),60)"><div class="s-ico" style="background:var(--primary-l)">🚩</div><div class="s-txt"><div class="t">신고하기</div></div><span class="s-arr">›</span></div>`);
    rows.push(`<div class="s-row" onclick="history.back();setTimeout(()=>blockUser('${c.uid}','${escJs(c.uname)}'),60)"><div class="s-ico" style="background:#FEF2F2">⛔</div><div class="s-txt"><div class="t" style="color:var(--red)">이 사용자 차단</div></div><span class="s-arr">›</span></div>`);
  }
  document.getElementById('pmBody').innerHTML=rows.join('');
  openM('postmenu');
}
async function delCmtOther(pid,cid){ if(await uiAsk('이 댓글을 지울까요?\n상대에게 알리지 않아요',{ok:'삭제',danger:true})) delCmt(pid,cid); }
function delCmt(pid,cid){
  const posts=S.posts(), p=posts.find(x=>x.id===pid); if(!p||!p.cmts) return;
  p.cmts=p.cmts.filter(c=>c.id!==cid); S.setPosts(posts);
  toast('댓글을 삭제했어요');
  // 열려 있는 댓글/상세 화면 갱신
  if(document.getElementById('mo-comment')?.classList.contains('on')) renderCmts(pid);
  if(document.getElementById('mo-detail')?.classList.contains('on')) openDetail(pid,true);   // 다시 그리기만(창을 또 열면 뒤로가기가 한 번 헛돈다 — 12-27 밤 점검)
  _cardActsRefresh(pid);   // 그 글 카드의 댓글 수·미리보기만 고친다(피드 전체를 다시 그리지 않음)
}
// 신고 사유 선택 → 저장
let _rpCtx=null;
function openReport(type,targetId,targetUid,parentId){
  _rpCtx={type,targetId,targetUid,parentId:parentId||null};
  document.getElementById('rpBody').innerHTML=REPORT_REASONS.map(r=>
    `<div class="s-row" onclick="submitReport('${r.k}')"><div class="s-txt"><div class="t">${r.t}</div>${r.s?`<div class="sub">${r.s}</div>`:''}</div><span class="s-arr">›</span></div>`
  ).join('')+`<div style="padding:13px 15px 14px;font-size:13px;line-height:1.5;color:#55555D">지금 위험하거나 협박을 받고 있다면 <a href="tel:112" style="color:#17171A;font-weight:700">112</a>에 먼저 전화해 주세요.</div>`;   // 1-2: 핀스팟은 신고를 바로 못 볼 수 있다
  openM('report');
}
function submitReport(reason){
  if(!_rpCtx) return;
  const list=S.g('reports',[]);
  list.push({id:uid(), ...(_rpCtx), reason, by:ME.id, ts:Date.now()});
  S.s('reports',list);
  _rpCtx=null;
  history.back();
  setTimeout(()=>toast('신고가 접수됐어요. 검토 후 조치할게요'),80);
}
// 차단 / 해제
// 관심 없음(12-27 사용자 — 당근·인스타 글 메뉴 참고): 신고·차단까지는 아닌 글을 이 기기에서만 숨긴다. 묻지 않고 바로, 되돌리기는 설정 › 차단 목록 맨 아래
function hidePost(pid){
  const h=S.g('hidePosts',[]); if(!h.includes(pid)) h.push(pid); S.s('hidePosts',h);
  try{ const mo=document.getElementById('mo-detail'); if(mo && mo.classList.contains('on') && activeDetailPid===pid) history.back(); }catch(e){}
  const was=_cardSpots(pid);
  if(typeof _postGone==='function') _postGone(pid); else _rerenderAfterBlock();
  toast('이 글을 숨겼어요',{t:'되돌리기',fn:()=>unhidePost(pid,was)});   // 되돌리는 곳(설정 › 차단)을 아무도 못 찾았다(2027-1-2)
}
// 숨긴 글 하나만 되돌리기 — 있던 그 자리에 그대로(피드를 다시 그리지 않는다)
function _cardSpots(pid){ return _cardsOf(pid).filter(c=>!c.closest('#mo-detail,#s-place,#s-profile,#userProf')).map(c=>{ const el=c.closest('.hp-slide')||c; return {el,sec:c.closest('.hp-sec'),par:el.parentNode,prev:el.previousSibling,next:el.nextSibling}; }); }
function unhidePost(pid,was){
  S.s('hidePosts',S.g('hidePosts',[]).filter(x=>x!==pid));
  (was||[]).forEach(w=>{ if(!w.par || w.el.parentNode) return; w.par.insertBefore(w.el, w.next&&w.next.parentNode===w.par ? w.next : w.prev&&w.prev.parentNode===w.par ? w.prev.nextSibling : null); if(w.sec) try{ _hpFitH(w.sec); }catch(e){} });
  try{ if(_placeOpen && _placeCur){ const sc=document.getElementById('s-place'), y=sc.scrollTop; _placeRender(); sc.scrollTop=y; } }catch(e){}
  try{ if(_curUserProf){ const c=_PV.other, el=document.getElementById('userProf'), y=el.scrollTop; _pvFillHead(c); if(c.mode==='posts' && !c.feedOn){ pvSetMode('other','posts'); el.scrollTop=y; } } }catch(e){}
  try{ _profSavedSync(); refreshHomeMapPins(true); _srchRegion && (_srchRegionPin='',_srchRegionFollow()); }catch(e){}
  _sweepSoon();
}
function unhidePosts(){ S.s('hidePosts',[]); toast('숨긴 글을 다시 보여요'); openBlockedList(true); _rerenderAfterBlock(); }
async function blockUser(uid_, name){
  if(uid_===ME.id) return;
  if(!await uiAsk(`${name||'이 사용자'}님을 차단할까요?\n이 사람의 글과 댓글이 더 이상 보이지 않아요. 설정에서 언제든 해제할 수 있어요.`,{ok:'차단',danger:true})) return;
  const b=S.g('blocked',[]); if(!b.includes(uid_)) b.push(uid_); S.s('blocked',b);
  toast('차단했어요');
  _rerenderAfterBlock(true);
}
function unblockUser(uid_){
  S.s('blocked', S.g('blocked',[]).filter(u=>u!==uid_));
  toast('차단을 해제했어요');
  openBlockedList(true);
  _rerenderAfterBlock();
}
//  gone=true: 차단했을 때 — 보던 글들의 순서·자리는 그대로 두고 그 사람 글·댓글만 있는 곳마다 치운다(_feedSweep). 풀었을 땐 글이 돌아오도록 다시 그린다.
function _rerenderAfterBlock(gone){
  // 그 사람 프로필(또는 그 위에 뜬 그 사람 글)에서 차단했으면 프로필도 닫는다(12-29 점검 — 확인 창 뒤에 프로필이 그대로 남았다)
  if(gone && _curUserProf && isBlocked(_curUserProf.uid)) setTimeout(()=>{ if(_curUserProf && isBlocked(_curUserProf.uid)) _closeOverlaysThen(()=>{ if(_curUserProf && isBlocked(_curUserProf.uid)) history.back(); }); },150);
  if(!gone){
    try{ renderFeed(); }catch(e){}
    try{ if(CURTAB==='search' && _srchRegion && !_srchSubOpen()) _renderSearchRegionBody(_srchRegion); }catch(e){}
  }
  _feedSweep();
  try{ if(homeMapReady) refreshHomeMapPins(true); }catch(e){}
  try{ if(_placeOpen && _placeCur){ const sc=document.getElementById('s-place'), y=sc?sc.scrollTop:0; _placeRender(); if(sc) sc.scrollTop=y; } }catch(e){}
  try{ const sp=document.getElementById('s-profile'), y=sp?sp.scrollTop:0; renderProfile(); if(sp) sp.scrollTop=y; }catch(e){}
  // 떠 있는 글 상세: 그 사람 글이면 닫고, 남의 글이면 댓글만 다시
  try{ const mo=document.getElementById('mo-detail'); if(mo.classList.contains('on')){ const p=S.posts().find(x=>x.id===activeDetailPid); if(p && isBlocked(p.uid)) history.back(); else if(p) openDetail(p.id,true); } }catch(e){}
}
// 설정 > 차단한 사용자 목록
function openBlockedList(reuse){
  const b=S.g('blocked',[]);
  const names={}; S.posts().forEach(p=>{ if(!names[p.uid]) names[p.uid]=p.uname; (p.cmts||[]).forEach(c=>{ if(!names[c.uid]) names[c.uid]=c.uname; }); });
  const body=document.getElementById('blkBody');
  body.innerHTML = b.length
    ? b.map(u=>`<div class="s-row" style="cursor:default"><div class="s-ico" style="background:#FEF2F2">⛔</div><div class="s-txt"><div class="t">${esc(names[u]||u)}</div></div><button class="seg-opt" style="padding:6px 12px;font-size:12px" onclick="unblockUser('${u}')">해제</button></div>`).join('')
    : `<div class="empty" style="padding:28px 12px"><h4>차단한 사용자가 없어요</h4></div>`;
  { const n=S.g('hidePosts',[]).length; if(n) body.innerHTML+=`<div class="s-row" style="cursor:default"><div class="s-ico" style="background:var(--primary-l)">🙈</div><div class="s-txt"><div class="t">관심 없음으로 숨긴 글 ${n}개</div></div><button class="seg-opt" style="padding:6px 12px;font-size:12px" onclick="unhidePosts()">다시 보기</button></div>`; }
  if(!reuse) openM('blocked');
}

