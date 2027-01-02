// 메시지와 알림을 서버로(12-29, 로그인·서버 대화) — 시험용 주소에만 들어간다. 규칙은 server/sql/008_messages.sql.
//  · 진짜 사람과의 대화는 _dm(메모리 + 휴대폰 'dmSv')에 두고 DMS가 데모 대화('dms')와 합쳐 돌려준다 — 목록·숫자를 그리는 코드는 그대로 쓴다.
//  · 보내면 바로 보이고(보내는 중) 뒤에서 간다. 끊기면 '아직 못 보냈어요 · 다시 보내기'로 남았다가 인터넷이 돌아오면 저절로 간다. 번호를 휴대폰이 만들어 여러 번 보내도 하나다.
//  · 채팅을 열어 둔 동안은 4초마다, 메시지 목록을 보는 동안은 15초마다, 그 밖에는 글을 받을 때(1분) 같이 받는다.
//  · 알림(하트·댓글·팔로우·요청 수락)은 서버가 표에서 바로 만들어 준다. 어디까지 봤는지도 서버에 적어 다른 휴대폰에서도 꺼진다.
_AU_MINE.push('dmSv','ntSv');
let _dm=S.g('dmSv',{}), _dmTm=0, _dmMore={}, _dmPushing=false, _nt=S.g('ntSv',{seen:0,list:[]});
const _dmKeep=()=>{ const o={}; Object.entries(_dm).sort((a,b)=>_dmLast(b[1])-_dmLast(a[1])).slice(0,40).forEach(([u,d])=>o[u]=Object.assign({},d,{msgs:d.msgs.filter((m,i)=>m.up||i>=d.msgs.length-40)})); S.s('dmSv',o); };
const _dmLast=d=>d.msgs.length?d.msgs[d.msgs.length-1].ts:0, _dmOf=(u,n)=>_dm[u]||(_dm[u]={name:n||_fwNick[u]||'',col:_svCol(u),msgs:[],unread:0});
{ const all=DMS.all, save=DMS.save; DMS.all=()=>_svOn()?Object.assign({},all(),_dm):all(); DMS.save=(id,d)=>{ if(!_isUuid(id)){ const a=all(); a[id]=d; return DMS.set(a); } if(!_svOn()) return false; d.name=d.name||_fwNick[id]||(dmPartner&&dmPartner.id===id?dmPartner.name:''); d.col=_svCol(id); _dm[id]=d; _dmKeep(); }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r){ _dm=S.g('dmSv',{}); _nt=S.g('ntSv',{seen:0,list:[]}); _dmMore={}; clearTimeout(_dmTm); } return r; }; }
const _dmOpen=()=>dmPartner&&_isUuid(dmPartner.id)&&document.getElementById('chatView').classList.contains('open')?dmPartner.id:null;
function _dmPaint(){ updateMsgBadge(); if(CURTAB==='messages') renderMessages(); }

// ── 받기 ──
async function _dmLoad(){ if(!_svOn()) return; const who=_svUid(), r=await _svRpc('my_dms'); if(!r.ok||!r.v||!r.v.list||!_svOn()||_svUid()!==who) return; const on=_dmOpen(), seen=new Set();
  S.s('dmAllow',r.v.allow); r.v.list.forEach(x=>{ seen.add(x.uid); _fwName(x.uid,x.nick); const d=_dmOf(x.uid,x.nick); d.name=x.nick; if(!d.msgs.some(m=>m.id===x.id)) _dmMerge(d,[x]); d.unread=x.uid===on?0:x.unread; });
  Object.keys(_dm).forEach(u=>{ if(!seen.has(u)&&u!==on&&!_dm[u].msgs.some(m=>m.up)) delete _dm[u]; }); _dmKeep(); _dmPaint(); _dmPush(); }
function _dmMerge(d,rows){ const by=new Map(d.msgs.map(m=>[m.id,m])); rows.forEach(x=>by.set(x.id,{id:x.id,uid:x.me?ME.id:(x.uid||'_'),txt:x.txt,ts:x.ts})); d.msgs=[...by.values()].sort((a,b)=>(!!a.up-!!b.up)||a.ts-b.ts); }
async function _dmGet(u,before){ const who=_svUid(), r=await _svRpc('get_dm',{p_who:u,p_before:before||null,p_read:!before&&!document.hidden}); if(!r.ok||!Array.isArray(r.v)||!_svOn()||_svUid()!==who) return false;
  const d=_dmOf(u), n=d.msgs.length, last=n?d.msgs[n-1].id:null; if(before||r.v.length<60) _dmMore[u]=r.v.length>=60; else if(_dmMore[u]===undefined) _dmMore[u]=true;
  const old=JSON.stringify(d.msgs), gap=!before&&r.v.length>=60&&n&&!d.msgs.some(m=>m.id===r.v[0].id); if(gap){ d.msgs=d.msgs.filter(m=>m.up); _dmMore[u]=true; }   // 휴대폰에 있던 것과 새로 받은 것 사이가 비면 옛것은 버리고 위로 올릴 때 다시 받는다
  _dmMerge(d,r.v); d.unread=0; _dmKeep(); return JSON.stringify(d.msgs)!==old; }
{ const f=_svLoad; window._svLoad=()=>{ _dmLoad(); _ntLoad(); return f(); }; }
setInterval(()=>{ if(!document.hidden&&_svOn()&&CURTAB==='messages'&&!_dmOpen()) _dmLoad(); },15000);
function _dmPoll(){ clearTimeout(_dmTm); const u=_dmOpen(); if(!u) return; _dmTm=setTimeout(async()=>{ if(!document.hidden&&_svOn()&&_dmOpen()===u&&await _dmGet(u)&&_dmOpen()===u) _dmRender(); _dmPoll(); },4000); }

// ── 채팅 화면 ──
function _dmRender(keep){ const u=_dmOpen(), w=document.getElementById('chatMsgs'); if(!u||!w) return; const d=_dmOf(u), near=w.scrollHeight-w.scrollTop-w.clientHeight<90, h=w.scrollHeight, y=w.scrollTop; if(!d.msgs.length) return _dmF();
  w.innerHTML=d.msgs.map(m=>{ const me=m.uid===ME.id; return `<div class="cbw ${me?'me':'them'}"><div class="cb ${me?'me':'them'}">${esc(m.txt)}</div><span class="cb-time">${m.up==='wait'?'보내는 중':m.up==='stop'?'보내지 못했어요':m.up?`<button class="dm-re" onclick="_dmPush()">아직 못 보냈어요 · 다시 보내기</button>`:fmtTime(m.ts)}</span></div>`; }).join('');
  if(keep) w.scrollTop=y+w.scrollHeight-h; else if(near) w.scrollTop=w.scrollHeight; else w.scrollTop=y; }   // 위를 읽고 있으면 새 말이 와도 튀지 않는다
document.head.insertAdjacentHTML('beforeend','<style>.dm-re{border:none;background:none;padding:6px 0;margin:-6px 0;font:inherit;font-weight:700;color:var(--text)}#chatMsgs{overflow-wrap:anywhere}#chatMsgs .cb{white-space:pre-wrap}</style>');
const _dmF=renderChat;
{ const f=openDM; window.openDM=(id,n,c)=>{ if(!_isUuid(id)) return f(id,n,c); if(auNeed('dm')) return; if(!_svOn()) return; if(id===_svUid()) return; f(id,_dmOf(id,n).name||n,_svCol(id)); _dmRender(); const w=document.getElementById('chatMsgs'); w.scrollTop=w.scrollHeight;
  _dmGet(id).then(()=>{ if(_dmOpen()===id){ _dmRender(); w.scrollTop=w.scrollHeight; } _dmPaint(); }); _dmPoll(); }; }
{ const f=closeDM; window.closeDM=()=>{ clearTimeout(_dmTm); f(); }; }
{ let busy=false; document.getElementById('chatMsgs').addEventListener('scroll',async e=>{ const u=_dmOpen(), w=e.target; if(busy||!u||w.scrollTop>60||!_dmMore[u]) return; const m=_dmOf(u).msgs.find(x=>!x.up); if(!m) return; busy=true; if(await _dmGet(u,m.ts)&&_dmOpen()===u) _dmRender(true); busy=false; }); }

// ── 보내기 ──
{ const f=sendDM; window.sendDM=()=>{ const u=_dmOpen(); if(!u) return f(); const inp=document.getElementById('chatInp'), txt=inp.value.trim(); if(!txt){ try{ inp.focus({preventScroll:true}); }catch(e){} return; }
  const d=_dmOf(u); d.msgs.push({id:crypto.randomUUID(),uid:ME.id,txt,ts:Date.now(),up:'wait'}); inp.value=''; _dmKeep(); _dmRender(); const w=document.getElementById('chatMsgs'); w.scrollTop=w.scrollHeight; _dmPush(); }; }
async function _dmPush(){ if(_dmPushing||!_svOn()) return; _dmPushing=true; const who=_svUid(); let again=true;
  try{ while(again){ again=false; for(const u of Object.keys(_dm)) for(const m of _dm[u].msgs.filter(x=>x.up==='wait'||x.up==='fail')){ if(_svUid()!==who||!_dm[u]) return; m.up='wait'; const on=()=>{ if(_dmOpen()===u) _dmRender(); }; on();
    const r=await _svRpc('send_msg',{p_id:m.id,p_who:u,p_txt:m.txt}); if(!_svOn()||_svUid()!==who) return; const q=(_dm[u]||{msgs:[]}).msgs.find(x=>x.id===m.id); if(!q) continue;
    if(!r.ok&&!r.stop){ Object.values(_dm).forEach(d=>d.msgs.forEach(x=>{ if(x.up==='wait') x.up='fail'; })); _dmKeep(); on(); return; }
    if(r.ok&&r.v.st==='ok'){ q.ts=r.v.ts; delete q.up; _dmMerge(_dm[u],[]); again=true; } else { q.up='stop'; toast(r.ok&&r.v.st==='closed'?'지금은 메시지를 보낼 수 없는 사용자예요':r.ok&&r.v.st==='many'?'오늘은 메시지를 너무 많이 보냈어요':'이 메시지는 보낼 수 없어요'); }
    _dmKeep(); on(); _dmPaint(); } } }finally{ _dmPushing=false; } }
window.addEventListener('online',()=>{ if(_svOn()) _dmPush(); });
{ const f=blockUser; window.blockUser=async(u,n)=>{ await f(u,n); if(_isUuid(u)&&isBlocked(u)){ delete _dm[u]; _dmKeep(); _dmPaint(); _nt.list=_nt.list.filter(x=>x.uid!==u); _ntKeep(); updateNtfBadge(); } }; }
{ const f=setDmAllow; window.setDmAllow=async v=>{ if(!_auAcct()){ _closeOverlaysThen(()=>auNeed('prof')); return; } if(!_svOn()) return f(v); const r=await _svRpc('set_dm_allow',{p_v:v}); if(!r.ok||r.v!=='ok') return _svBad(); S.s('dmAuto',0); f(v); }; }

// ── 알림 ──
const _ntKeep=()=>S.s('ntSv',_nt), _ntId=x=>x.t+x.uid+(x.pid||'')+x.ts;
{ const g=S.notifs, st=S.setNotifs; S.notifs=()=>_svOn()?_nt.list.map(x=>({type:x.t==='accept'?'follow':x.t,from:x.nick,fromId:x.uid+(x.t==='accept'?'#a':''),pid:x.pid,txt:x.txt,ts:x.ts,read:x.ts<=_nt.seen,_sv:1})).concat(g()):g(); S.setNotifs=l=>st(l.filter(n=>!n._sv)); }
async function _ntLoad(){ if(!_svOn()) return; const who=_svUid(), r=await _svRpc('my_notifs'); if(!r.ok||!r.v||!r.v.list||!_svOn()||_svUid()!==who) return; const old=_nt.list.map(_ntId).join(), l=r.v.list; l.forEach(x=>_fwName(x.uid,x.nick)); _nt={seen:Math.max(_nt.seen||0,r.v.seen||0),list:l}; _ntKeep();
  updateNtfBadge(); if(l.map(_ntId).join()!==old&&document.getElementById('mo-alerts').classList.contains('on')&&_ntfTab==='activity') renderNotifs(); }
{ const f=markRead; window.markRead=()=>{ f(); const t=_nt.list.length?_nt.list[0].ts:0; if(!_svOn()||t<=_nt.seen) return; _nt.seen=t; _ntKeep(); _svRpc('seen_notifs',{p_ts:t+1}); }; }
{ const f=openAlerts; window.openAlerts=()=>{ const n=_svOn()&&_nt.list.some(x=>x.ts>_nt.seen); f(); if(n) setNtfTab('activity'); }; }   // 종 숫자가 있으면 그 숫자가 가리키는 [내 활동]부터
{ const f=renderMyActivity; window.renderMyActivity=()=>{ f(); document.querySelectorAll('#ntfWrap .ntf-item[onclick*="#a"]').forEach(e=>{ e.setAttribute('onclick',e.getAttribute('onclick').replace('#a','')); const s=e.querySelector('.ntf-txt'); s.lastChild.textContent='님이 팔로우 요청을 수락했어요'; }); }; }   // '요청 수락'은 원래 화면에 없던 종류라 팔로우 줄로 그린 뒤 글만 바꾼다(#a 표시)
