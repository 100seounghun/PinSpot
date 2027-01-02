// 팔로우와 공개·비공개 계정, 사람 찾기를 서버로(12-29, 로그인·서버 대화) — 시험용 주소에만 들어간다. 막는 일은 서버가 한다(server/sql/005_follow.sql).
//  · 공개 계정은 누르면 바로 팔로우, 비공개 계정은 [요청함] → 그 사람이 알림 › 내 활동에서 [수락]·[거절]. 거절해도 요청한 사람 화면은 계속 [요청함].
//  · 지금 팔로우 중인 진짜 사람은 데모 사람과 같은 바구니(_uprofFollowed, S 'following')에 서버 번호로 들어 있고, 받을 때마다 서버 것으로 맞춘다. 기다리는 요청은 _fw.ask에만.
_AU_MINE.push('fw','fwSeen');
const _FW0=()=>({private:false,followers:[],asks:[],ask:[]});
let _fw=Object.assign(_FW0(),S.g('fw',{})), _fwNick={}, _ppl={}, _fwBusy=false, _fwT=0;
const _fwName=(u,n)=>{ if(n) _fwNick[u]=n; };
const _fwMe=u=>_svOn() && u===_svUid();   // 서버가 주는 내 번호
function _fwKeep(){ S.s('fw',_fw); S.s('vis_account',_fw.private?'followers':'all'); }
function _fwSet(d){
  _fw={private:!!d.private,followers:d.followers||[],asks:d.asks||[],ask:(d.following||[]).filter(x=>x.st==='ask').map(x=>x.uid)};
  [..._fw.followers,..._fw.asks,...(d.following||[])].forEach(x=>_fwName(x.uid,x.nick));
  const on=new Set((d.following||[]).filter(x=>x.st==='ok').map(x=>x.uid)); [..._uprofFollowed].forEach(u=>{ if(_isUuid(u)&&!on.has(u)) _uprofFollowed.delete(u); }); on.forEach(u=>_uprofFollowed.add(u)); _saveFollowing(); _fwKeep();
}
function _fwPaint(){ try{ updateNtfBadge(); if(_PV.me.uid) _pvFillHead(_PV.me); if(document.getElementById('userProf').classList.contains('open')) _pvFillHead(_PV.other); if(document.getElementById('mo-alerts').classList.contains('on')&&_ntfTab==='activity') renderNotifs(); if(document.getElementById('mo-settings').classList.contains('on')) _paintVis('account'); }catch(e){} }
async function _fwLoad(){ if(!_svOn()||_fwBusy) return; const who=_svUid(), t=++_fwT, r=await _svRpc('my_follows'); if(!r.ok||!r.v||!r.v.asks||!_svOn()||_svUid()!==who||_fwBusy||t!==_fwT) return; const was=JSON.stringify([_fw,[..._uprofFollowed]]); _fwSet(r.v); if(JSON.stringify([_fw,[..._uprofFollowed]])!==was) _fwPaint(); }
{ const f=_svLoad; window._svLoad=()=>{ _fwLoad(); return f(); }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r){ _fw=Object.assign(_FW0(),S.g('fw',{})); _fwNick={}; _ppl={}; _fwT++; } return r; }; }

// ── 이름과 목록 ──
{ const f=_userBrief; window._userBrief=id=>_fwMe(id)?f(ME.id):_isUuid(id)&&_fwNick[id]?{id,name:_fwNick[id],col:_svCol(id)}:f(id); }
{ const f=followersOf; window.followersOf=u=>ME&&u===ME.id&&_svOn()?_fw.followers.map(x=>x.uid):f(u); }
{ const f=openUserProf; window.openUserProf=(u,fb)=>f(_fwMe(u)?ME.id:u,fb||(_isUuid(u)?{uname:_fwNick[u]||'사용자',col:_svCol(u)}:undefined)); }
let _flKind='';
{ const f=openFollowList; window.openFollowList=async(u,type)=>{ _flKind=ME&&u===ME.id&&type==='followers'?'mine':''; if(!_isUuid(u)||!_svOn()) return f(u,type); if(_fwBusy) return;
  _fwBusy=true; const r=await _svRpc('follow_list',{p_uid:u,p_kind:type}); _fwBusy=false; if(!r.ok) return _svBad(); if(!r.v) return toast('지금은 볼 수 없는 목록이에요');
  r.v.forEach(x=>_fwName(x.uid,x.nick)); const a=followersOf,b=followingOf, ids=()=>r.v.map(x=>x.uid); window.followersOf=ids; window.followingOf=ids; try{ f(u,type); }finally{ window.followersOf=a; window.followingOf=b; } }; }
// 내 팔로워 목록: 줄마다 [빼기](12-28 사용자)
{ const f=renderFlList; window.renderFlList=q=>{ f(q); document.querySelectorAll('#flList .fl-item[onclick*="goTab(\'profile\')"]').forEach(e=>e.setAttribute('onclick','openUserProf(ME.id)')); /* 내 줄: 남의 프로필 판이 떠 있어도 내 프로필로 */ if(_flKind!=='mine') return; document.querySelectorAll('#flList .fl-item').forEach(e=>{ const u=((e.getAttribute('onclick')||'').match(/openUserProf\('([^']+)'\)/)||[])[1]; if(_isUuid(u)) e.insertAdjacentHTML('beforeend',`<button class="nr-follow following" onclick="event.stopPropagation();fwDrop('${u}')">빼기</button>`); }); }; }
async function fwDrop(u){ const n=_fwNick[u]||'이 사용자'; if(_fwBusy||!await uiAsk(`${n}님을 팔로워에서 뺄까요?\n상대에게 알리지 않아요.`,{ok:'빼기',danger:true})) return;
  _fwBusy=true; const r=await _svRpc('drop_follower',{p_who:u}); _fwBusy=false; if(!r.ok) return _svBad();
  _fw.followers=_fw.followers.filter(x=>x.uid!==u); _fwKeep(); _flAllUsers=_flAllUsers.filter(x=>x.id!==u); document.getElementById('flTitle').textContent=`팔로워 ${fmtCount(_flAllUsers.length)}명`; renderFlList(document.getElementById('flSearch').value); _fwPaint(); toast('팔로워에서 뺐어요'); }

// ── 다른 사람 프로필 ──
const _fwSt=u=>_uprofFollowed.has(u)?'ok':_fw.ask.includes(u)?'ask':'';
const _fwShut=u=>{ const p=_ppl[u]; return !!(p&&p.private&&_fwSt(u)!=='ok'); };   // 비공개인데 아직 팔로워가 아님
const _fwShutHtml=u=>`<div class="empty fw-shut"><div class="ei"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;margin:0 auto;color:var(--text3)"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></div><h4>비공개 계정이에요</h4><p>${_fwSt(u)==='ask'?'요청을 수락하면<br>글과 체크인을 볼 수 있어요':'팔로우를 요청하고 수락을 받으면<br>글과 체크인을 볼 수 있어요'}</p></div>`;
{ const f=_pvFillHead; window._pvFillHead=c=>{ f(c); const u=c.uid; if(c.k==='me'||!_isUuid(u)) return; const p=_ppl[u], s=_fwSt(u), b=document.getElementById('uprofFollowBtn');
  if(b){ b.textContent={ok:'팔로잉',ask:'요청함'}[s]||'팔로우'; b.className='follow-btn'+(s?' following':''); }
  const fr=document.getElementById(c.st+'Fr'), fg=document.getElementById(c.st+'Fg'); fr.textContent=p?fmtCount(p.followers):'0'; fg.textContent=p?fmtCount(p.following):'0';
  const r=document.getElementById(c.key+'Real'), bio=document.getElementById(c.key+'Bio'), t=p&&p.name&&p.name!==p.nick?p.name:''; if(r){ r.textContent=t; r.style.display=t?'':'none'; } bio.textContent=p&&p.bio||''; bio.style.display=p&&p.bio?'block':'none';
  const n=document.querySelector('#userProf .prof-cnt'); if(n) n.style.display=_fwShut(u)?'none':''; }; }   // 못 보는 계정에 '게시물 0'이라고 하지 않는다
async function _fwPerson(u){ const [r,ck]=await Promise.all([_svRpc('person',{p_uid:u}),_ckOfLoad(u)]); if(!r.ok) return; _ppl[u]=r.v; if(r.v){ _fwName(u,r.v.nick); if(!_fwBusy){ _fw.ask=_fw.ask.filter(x=>x!==u); if(r.v.st==='ask') _fw.ask.push(u); if(r.v.st==='ok') _uprofFollowed.add(u); else _uprofFollowed.delete(u); _saveFollowing(); _fwKeep(); } }
  if(!_curUserProf||_curUserProf.uid!==u) return; if(r.v&&_curUserProf.uname!==r.v.nick){ _curUserProf.uname=r.v.nick; document.getElementById('uprofHdrName').textContent=r.v.nick; }
  // 그려 둔 것과 지금 것이 다르면 그 칸을 다시 그린다(12-30 밤 점검 — 프로필을 열어 둔 사이 팔로우가 수락돼도 '비공개 계정이에요'가 남고, 그 사람이 지운 글도 남아 있었다). 글을 이어 보는 중(feedOn)엔 건드리지 않는다
  const c=_PV.other, el=document.getElementById('userProf'), ids=l=>(l||[]).map(x=>x.id).join(), lock=!!el.querySelector('.fw-shut');
  _pvFillHead(c); if(c.mode==='checkin' || (!c.feedOn && (lock!==_fwShut(u) || (c.mode==='posts' && ids(c.list)!==ids(_pvPosts(c)))))){ const y=el.scrollTop; pvSetMode('other',c.mode); el.scrollTop=y; } if(ck) pvInitMap('other'); }
{ const f=_uprofShow; window._uprofShow=(u,fb)=>{ const r=f(u,fb); if(r&&_isUuid(u)&&_svOn()) _fwPerson(u); return r; }; }
{ const f=_pvGrid; window._pvGrid=c=>{ f(c); if(c.k!=='me'&&!c.list.length&&_fwShut(c.uid)) _pvEl(c,'Timeline').innerHTML=_fwShutHtml(c.uid); }; }
{ const f=_renderCheckinList; window._renderCheckinList=(tl,u,k)=>{ f(tl,u,k); if(tl&&_isUuid(u)&&_fwShut(u)) tl.innerHTML=_fwShutHtml(u); }; }
{ const f=toggleFollow; window.toggleFollow=async()=>{ const o=_curUserProf; if(!o||!_isUuid(o.uid)||!_svOn()) return f(); if(_fwBusy) return; const u=o.uid, s=_fwSt(u), p=_ppl[u];
  if(s==='ok'&&p&&p.private&&!await uiAsk(`${o.uname}님 팔로우를 취소할까요?\n비공개 계정이라 다시 보려면 새로 요청해야 해요.`,{ok:'팔로우 취소',danger:true})) return;
  _fwBusy=true; const r=await _svRpc(s?'unfollow':'follow',{p_who:u}); _fwBusy=false; if(!r.ok) return _svBad();
  if(!s&&r.v!=='ok'&&r.v!=='ask') return toast(r.v==='many'?'오늘은 팔로우를 너무 많이 했어요':'지금은 팔로우할 수 없는 사용자예요');
  _fw.ask=_fw.ask.filter(x=>x!==u); _uprofFollowed.delete(u); if(!s){ if(r.v==='ok') _uprofFollowed.add(u); else _fw.ask.push(u); } _saveFollowing(); _fwKeep(); if(p) p.followers+=(!s&&r.v==='ok'?1:s==='ok'?-1:0);
  _fwPaint(); toast(s==='ok'?'팔로우를 취소했어요':s?'요청을 취소했어요':r.v==='ok'?`${o.uname}님을 팔로우했어요`:'팔로우를 요청했어요');
  if(s==='ok'&&p&&p.private){ _sv.filter(x=>x.uid===u).forEach(x=>{ _sv=_sv.filter(y=>y!==x); _postGone(x.id); }); }   // 비공개 계정의 글은 바로 치운다
  await _svLoad(); if(_curUserProf&&_curUserProf.uid===u) _fwPerson(u); if(_curUserProf&&_curUserProf.uid===u&&s!=='ask') pvSetMode('other',_PV.other.mode); }; }
{ const f=blockUser; window.blockUser=async(u,n)=>{ await f(u,n); if(_isUuid(u)&&isBlocked(u)){ _uprofFollowed.delete(u); ['followers','asks'].forEach(k=>_fw[k]=_fw[k].filter(x=>x.uid!==u)); _fw.ask=_fw.ask.filter(x=>x!==u); delete _ppl[u]; _saveFollowing(); _fwKeep(); _fwPaint(); } }; }

// ── 나에게 온 요청: 종 숫자 + 알림 › 내 활동 맨 위 ──
{ const f=updateBellBadge; window.updateBellBadge=()=>{ f(); const b=document.getElementById('hdrBellBadge'); if(!b||!_svOn()) return; const n=S.notifs().filter(x=>!x.read).length+_fw.asks.filter(x=>x.ts>S.g('fwSeen',0)).length; b.textContent=n>99?'99+':n; b.style.display=n?'block':'none'; }; }
{ const f=openAlerts; window.openAlerts=()=>{ const mine=_svOn()&&_fw.asks.some(x=>x.ts>S.g('fwSeen',0)); f(); if(mine) setNtfTab('activity'); if(_svOn()){ S.s('fwSeen',Math.max(S.g('fwSeen',0),..._fw.asks.map(x=>x.ts))); updateNtfBadge(); } }; }
document.head.insertAdjacentHTML('beforeend','<style>.fw-ask{align-items:center;cursor:pointer}.fw-ask .nr-follow{min-height:36px;padding:7px 14px}</style>');
{ const f=renderMyActivity; window.renderMyActivity=()=>{ f(); if(!_svOn()||!_fw.asks.length) return; const w=document.getElementById('ntfWrap'); if(w.querySelector('.empty')) w.innerHTML='';
  w.insertAdjacentHTML('afterbegin',_fw.asks.map(a=>`<div class="ntf-item fw-ask" onclick="openUserProf('${a.uid}')">${avHtml(a.uid,a.nick,_svCol(a.uid),'m')}<div class="ntf-body"><div class="ntf-txt"><strong>${esc(a.nick)}</strong>님이 팔로우를 요청했어요</div><div class="ntf-time">${fmtTime(a.ts)}</div></div><button class="nr-follow" onclick="event.stopPropagation();fwAnswer('${a.uid}',true)">수락</button><button class="nr-follow following" onclick="event.stopPropagation();fwAnswer('${a.uid}',false)">거절</button></div>`).join('')); }; }
async function fwAnswer(u,yes){ if(_fwBusy) return; const n=_fwNick[u]||''; _fwBusy=true; const r=await _svRpc('answer_follow',{p_who:u,p_yes:yes}); _fwBusy=false; if(!r.ok) return _svBad();
  _fw.asks=_fw.asks.filter(x=>x.uid!==u); if(yes&&r.v==='ok') _fw.followers.unshift({uid:u,nick:n}); _fwKeep(); _fwPaint(); toast(r.v!=='ok'?'취소된 요청이에요':yes?`${n}님이 이제 나를 팔로우해요`:'요청을 거절했어요. 상대에게 알리지 않아요'); }

// ── 설정: 계정 공개·비공개 ──
{ const seg=document.getElementById('visAccountSeg'), card=seg.closest('.s-card'), row=seg.closest('.s-row'); seg.querySelector('[data-v="followers"]').textContent='비공개';
  row.querySelector('.sub').textContent='비공개면 내가 수락한 사람만 내 글과 체크인을 볼 수 있어요';
  card.previousElementSibling.remove(); card.previousElementSibling.querySelector('span').remove();   // '로그인 기능이 생기면 적용돼요'·'준비 중'
  const loc=document.getElementById('locPrecExact').closest('.s-row'); loc.style.display='none';          // 아직 아무 데도 안 쓰이는 값 — 주소로 올린 글은 서버가 늘 동 이름까지만 내준다
  document.querySelector('#mo-settings [onclick="openCloseFriends()"]').style.display='none'; }           // 친한 친구는 공개 범위에서 뺐다(12-28 사용자)
{ const f=setVis; window.setVis=async(k,v)=>{ if(k!=='account') return f(k,v); if(!_auAcct()){ _closeOverlaysThen(()=>auNeed('prof')); return; } if(!_svOn()) return f(k,v); const on=v==='followers'; if(on===_fw.private||_fwBusy) return;
  if(!on&&!await uiAsk(`공개 계정으로 바꿀까요?\n누구나 내 '모두' 글을 보고 바로 팔로우할 수 있어요.${_fw.asks.length?` 기다리던 요청 ${_fw.asks.length}개도 바로 팔로워가 돼요.`:''}`,{ok:'공개로 바꾸기'})) return;
  _fwBusy=true; const r=await _svRpc('set_private',{p_on:on}); _fwBusy=false; if(!r.ok||r.v!=='ok') return _svBad(); _fw.private=on; _fwKeep(); _paintVis('account'); 
  // 비공개로 바꾸면 메시지도 팔로워만(2027-1-2 사용자) — 저절로 바꾼 것만 공개로 돌릴 때 되돌린다. 직접 고른 '받지 않음'은 건드리지 않는다
  let dm=''; const cur=S.g('dmAllow','all'), to=on?(cur==='all'?'followers':''):(S.g('dmAuto',0)&&cur==='followers'?'all':'');
  if(to){ const q=await _svRpc('set_dm_allow',{p_v:to}); if(q.ok&&q.v==='ok'){ S.s('dmAllow',to); _paintSeg('dmAllowSeg',to); dm=to; } } S.s('dmAuto',on&&dm?1:0);
  toast(on?'비공개 계정으로 바꿨어요. '+(dm?'메시지도 팔로워만 보낼 수 있어요':'지금 팔로워는 그대로예요'):'공개 계정으로 바꿨어요'+(dm?'. 메시지도 다시 누구나 보낼 수 있어요':'')); _fwLoad(); }; }
// 비공개 계정은 '팔로워만'과 '나만' 중에서 고른다. 처음 값은 '팔로워만'
const _fwPriv=()=>_svOn()&&_fw.private;
{ const f=_mkVisCur; window._mkVisCur=()=>{ const v=f(); return _fwPriv()&&v==='all'?'followers':v; }; }
{ const f=_mkVisBody; window._mkVisBody=()=>{ const h=f(); if(!_fwPriv()) return h; const d=document.createElement('div'); d.innerHTML=h; const b=d.querySelector(`[onclick="mkVisSet('all')"]`); if(b) b.remove(); return d.innerHTML; }; }
{ const f=_ckAskVis; window._ckAskVis=o=>{ f(o); if(_fwPriv()){ const b=document.querySelector(`#ckVisBody [onclick="ckVisPick('all')"]`); if(b) b.remove(); } }; }
{ const f=_mkPeople; window._mkPeople=()=>f().filter(u=>!_isUuid(u.id)); }
// 팔로우한 사람이 있는데 '아직 팔로우한 사람이 없어요'라고 하지 않는다(1-2)
{ const f=_mkWithBody; window._mkWithBody=()=>_svOn()&&!_mkPeople().length?'<div class="empty" style="padding:28px 12px"><h4>함께한 사람은 아직 준비하고 있어요</h4></div>':f(); }   // 함께한 사람: 진짜 사람은 그 사람이 허락하는 길이 생긴 뒤에

// ── 사람 찾기: 닉네임을 서버에 묻는다(비공개 계정도 찾아야 요청할 수 있다) ──
const _fpC={}; const _fpKey=q=>/^@/.test(q)||!/\s/.test(q.trim())?q.replace(/^@+/,'').replace(/\s+/g,'').toLowerCase():'';
{ const f=_peopleAcItems; window._peopleAcItems=q=>{ const at=/^@/.test(q), l=f(q), k=_fpKey(q), s=_svOn()&&_fpC[k]||[]; const more=s.filter(x=>!isBlocked(x.uid)).map(x=>({type:'user',uid:x.uid,name:x.nick,col:_svCol(x.uid),label:x.nick,sub:x.name&&x.name!==x.nick?x.name:'',em:'👤',act:0})); return more.concat(l.filter(x=>!more.some(y=>y.uid===x.uid))).slice(0,at?8:3); }; }
{ const f=_kakaoAc; window._kakaoAc=q=>{ const k=_fpKey(q), at=/^@/.test(q); if(!_svOn()||_fpC[k]||k.length<(at?1:2)) return f(q);
  let done=false; const go=()=>{ if(!done){ done=true; f(q); } }; if(at) setTimeout(go,2500); else go();
  _svRpc('find_people',{p_q:k}).then(r=>{ if(r.ok&&Array.isArray(r.v)){ _fpC[k]=r.v; setTimeout(()=>delete _fpC[k],6e4); r.v.forEach(x=>_fwName(x.uid,x.nick)); } if(!done) go(); else if(r.ok&&r.v&&r.v.length&&_srchQ===q&&!_srchPicked) f(q); }); }; }

// 검색 결과 화면의 계정 칸(12-31): 닉네임과 이름으로 서버에 묻는다. 아는 사람(데모·나) 것을 먼저 보여 주고 답이 오면 합친다
{ const f=_srPeople; window._srPeople=(q,cb)=>{ if(!_svOn()) return f(q,cb); const loc=_srLocalPeople(q);
  _svRpc('find_people',{p_q:q}).then(r=>{ const l=r.ok&&Array.isArray(r.v)?r.v:[]; l.forEach(x=>_fwName(x.uid,x.nick));
    cb(l.map(x=>({uid:x.uid,name:x.nick,col:_svCol(x.uid),h:'',real:x.name||'',r:_srRank(q,x.nick,x.name||'','')})).map(u=>u.r<0?Object.assign(u,{r:4}):u).concat(loc.filter(u=>!l.some(x=>x.uid===u.uid))).sort((a,b)=>a.r-b.r||a.name.localeCompare(b.name,'ko'))); }); }; }

// ── 서버에서 새로 받은 뒤 화면 맞추기(12-30 밤 점검, 두 계정으로 서로 해 보며 찾은 것) ──
//  · 받은 것이 달라지면 화면 어디에 있든 없어진 글(지움·운영자가 가림·차단·비공개로 바뀜)의 카드를 치우고 하트·댓글 수를 맞춘다.
//    예전엔 홈 맨 위를 보고 있을 때만 다시 그려서, 내려 읽던 사람 화면에는 지운 글·가려진 글이 새로고침할 때까지 남아 있었다.
//  · 다른 사람 프로필을 열어 둔 채였다면 그 판도 지금 것으로(자물쇠 화면·글 수·글 목록 — _fwPerson이 달라졌을 때만 다시 그린다).
function _uprofFresh(){ const el=document.getElementById('userProf'), o=_curUserProf; if(el.classList.contains('open') && o && _isUuid(o.uid) && _svOn() && !_fwBusy) _fwPerson(o.uid); }
{ const f=_svPaint; window._svPaint=()=>{ f(); try{ _sweepSoon(); _uprofFresh(); }catch(e){} }; }
// 비공개 계정은 [내 명소] 칸도 글·체크인 칸과 같은 자물쇠 화면('아직 명소가 없어요'라고 하지 않는다)
{ const f=_mpRenderList; window._mpRenderList=(tl,c)=>{ f(tl,c); if(tl && c && c.k!=='me' && _isUuid(c.uid) && _fwShut(c.uid)) tl.innerHTML=_fwShutHtml(c.uid); }; }
// 팔로우할 만한 사람 카드의 이름: 진짜 사람은 글 목록에 닉네임만 따라와서 이름 줄이 비어 있었다 → 카드를 그릴 때 한 번 물어 채운다(1분 동안 다시 묻지 않음)
{ const f=_rcReal, ask={}; window._rcReal=u=>{ if(!_isUuid(u)) return f(u); const nm=p=>p&&p.name&&p.name!==p.nick?p.name:''; if(_ppl[u]) return nm(_ppl[u]);
  if(_svOn() && !ask[u]){ ask[u]=1; setTimeout(()=>delete ask[u],6e4); _svRpc('person',{p_uid:u}).then(r=>{ if(!r.ok||!r.v||!_svOn()) return; if(!_ppl[u]) _ppl[u]=r.v; _fwName(u,r.v.nick);
    document.querySelectorAll('.rc-card[data-uid="'+u+'"]').forEach(c=>{ let e=c.querySelector('.rc-real'); const t=nm(r.v); if(!t) return; if(!e){ e=document.createElement('div'); e.className='rc-real'; c.querySelector('.rc-nm').after(e); } e.textContent=t; }); }); }
  return ''; }; }

