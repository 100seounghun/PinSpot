// 차단·신고를 서버로(12-28, 로그인·서버 대화) — 시험용 주소에만 들어간다. 막는 일은 서버가 한다(server/sql/004_safety.sql).
//  · 화면(메뉴·이유 고르기·차단 목록)은 js/11-settings.js 그대로. 진짜 사람(번호가 서버 것)일 때만 서버에 보내고, 데모 사람은 예전처럼 이 휴대폰에만.
//  · 서버가 받은 뒤에만 '차단했어요'·'신고했어요'라고 말한다. 못 보냈으면 그렇게 말하고 창을 그대로 둔다.
//  · 휴대폰의 'blocked'에는 데모 사람 + 서버의 내 차단 목록이 들어 있고(다른 휴대폰에서 차단해도 맞춰진다), 닉네임은 'blkNames'.
_AU_MINE.push('blkNames');
let _sfBusy=false, _sfAt=0;
function _sfSet(l){ S.s('blkNames',Object.fromEntries(l.map(x=>[x.uid,x.nick]))); S.s('blocked',S.g('blocked',[]).filter(u=>!_isUuid(u)).concat(l.map(x=>x.uid))); }
async function _sfLoad(){ if(!_svOn()) return; const who=_svUid(), r=await _svRpc('my_blocks'); if(r.ok && Array.isArray(r.v) && _svOn() && _svUid()===who && !_sfBusy){ _sfAt=Date.now(); _sfSet(r.v); } }
{ const f=_svLoad; window._svLoad=()=>{ if(_svOn() && Date.now()-_sfAt>3e5) _sfLoad(); return f(); }; }   // 글을 받을 때 5분에 한 번쯤 차단 목록도
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r) _sfAt=0; return r; }; }

{ const f=blockUser; window.blockUser=async(u,name)=>{ if(!_isUuid(u)||!_svOn()) return f(u,name); if(_sfBusy) return;
  if(!await uiAsk(`${name||'이 사용자'}님을 차단할까요?\n서로의 글과 댓글이 보이지 않아요. 상대에게 알리지 않고, 설정에서 언제든 풀 수 있어요.`,{ok:'차단',danger:true})) return;
  _sfBusy=true; const r=await _svRpc('block_user',{p_who:u}); _sfBusy=false;
  if(!r.ok) return _svBad(); if(r.v!=='ok') return toast(r.v==='many'?'차단은 2,000명까지 할 수 있어요':'지금은 없는 사용자예요');
  const n=S.g('blkNames',{}); n[u]=name||''; S.s('blkNames',n); const b=S.g('blocked',[]); if(!b.includes(u)) b.push(u); S.s('blocked',b);
  const mo=document.getElementById('mo-detail'), p=mo.classList.contains('on')&&_svPost(activeDetailPid);   // 그 사람 글을 열어 둔 채였으면 닫고, 댓글이었으면 그 댓글만 뺀다
  if(p) p.uid===u?history.back():openDetail(p.id,true);
  const gone=_sv.filter(x=>x.uid===u).map(x=>x.id), cm=_sv.filter(x=>x.uid!==u&&(x.cmts||[]).some(c=>c.uid===u)).map(x=>x.id);
  _sv=_sv.filter(x=>x.uid!==u); gone.forEach(_postGone); cm.forEach(_cardActsRefresh); toast('차단했어요'); _svLoad(); }; }
{ const f=unblockUser; window.unblockUser=async u=>{ if(!_isUuid(u)||!_svOn()) return f(u); if(_sfBusy) return;
  _sfBusy=true; const r=await _svRpc('unblock_user',{p_who:u}); _sfBusy=false; if(!r.ok) return _svBad();
  S.s('blocked',S.g('blocked',[]).filter(x=>x!==u)); toast('차단을 해제했어요'); if(document.getElementById('mo-blocked').classList.contains('on')) openBlockedList(true);
  await _svLoad(); _rerenderAfterBlock(); }; }
// 차단한 사람의 글은 이제 받지 않으므로 닉네임을 따로 적어 둔 것에서 찾는다
{ const f=openBlockedList; window.openBlockedList=reuse=>{ f(reuse); const n=S.g('blkNames',{}), t=document.querySelectorAll('#blkBody .s-row .t'); S.g('blocked',[]).forEach((u,i)=>{ if(_isUuid(u)&&t[i]) t[i].textContent=n[u]||'알 수 없는 사용자'; }); }; }

{ const f=submitReport; window.submitReport=async reason=>{ const c=_rpCtx; if(!c||!_svOn()||!_isUuid(c.targetId)) return f(reason); if(_sfBusy) return;
  _sfBusy=true; const r=await _svRpc('report',{p_kind:c.type,p_id:c.targetId,p_reason:reason}); _sfBusy=false;
  if(!r.ok) return _svBad();   // 창은 그대로 — 다시 누르면 된다
  if(_rpCtx===c && document.getElementById('mo-report').classList.contains('on')){ _rpCtx=null; history.back(); }
  setTimeout(()=>toast(r.v==='ok'?'신고했어요. 확인하고 조치할게요':r.v==='many'?'오늘은 신고를 너무 많이 했어요':'이미 지워졌거나 볼 수 없는 내용이에요'),80); }; }
// 신고 창 안내: 누가 신고했는지는 기록에 남고 운영자는 본다 — '익명'이라고 하면 거짓말이라 사실대로
{ const p=document.querySelector('#mo-report .m-body>div'); if(/익명/.test(p.textContent)) p.textContent='어떤 문제인가요? 누가 신고했는지는 상대에게 알려지지 않아요. 확인한 뒤 가리거나 제재할 수 있어요.'; }
