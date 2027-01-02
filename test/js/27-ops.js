// 신고함과 제재 안내(12-29, 로그인·서버 대화) — 시험용 주소에만 들어간다. 규칙은 server/sql/007_ops.sql·009_keep.sql.
//  · 신고함은 서버가 운영자라고 적어 둔 계정에만 보인다. 여기서 가리는 것은 화면일 뿐이고, 운영자가 아니면 서버가 아예 내주지 않는다.
//  · 새 신고 = 종 숫자 + 알림 › 내 활동 맨 위 한 줄 + 설정 › 신고함 숫자. 백업이 이틀 넘게 안 되면 같은 자리에 한 줄.
//  · 멈춘 계정은 안내 화면만 보인다. 운영자가 가린 내 글에는 '운영자가 가렸어요 · 나만 보여요'.
_AU_MINE.push('opSv','opSeen','opBak');
let _op=S.g('opSv',null)||{}, _opAt=0, _opTab=false, _opL=null, _opBusy=false;
const _opStaff=()=>!!(_svOn()&&_op.staff), _opNew=()=>_opStaff()&&_op.todo>0, _opDay=864e5;
const _opBakLate=()=>{ const b=_opStaff()&&_op.bak; if(!b) return 0; const d=Math.floor((Date.now()-(b.last||b.at))/_opDay); return d>=2?d:0; };   // 며칠째 백업이 안 됐나(이틀부터)
async function _opLoad(force){ if(!_svOn()||!force&&Date.now()-_opAt<(_op.staff?5e4:3e5)) return; const who=_svUid(), r=await _svRpc('my_state'); if(!r.ok||!r.v||!_svOn()||_svUid()!==who) return;
  const hid=JSON.stringify(_op.hid||[]); _opAt=Date.now(); _op=r.v; S.s('opSv',_op); _opPaint(); if(JSON.stringify(_op.hid||[])!==hid) _svPaint(); }
{ const f=_svLoad; window._svLoad=()=>{ _opLoad(); return f(); }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r){ _op=S.g('opSv',null)||{}; _opAt=0; _opL=null; _opPaint(); } return r; }; }
document.head.insertAdjacentHTML('beforeend',`<style>
#opStop{position:fixed;inset:0;z-index:1001;background:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px}#opStop.on{display:flex}
#opStop h2{font-size:21px;margin:0 0 10px}#opStop p{font-size:14.5px;line-height:1.6;color:var(--text2);margin:0 0 26px}#opStop button{font:inherit;font-weight:700;border:none;border-radius:14px;height:50px;width:100%;max-width:320px;background:var(--soft);color:var(--text)}#opStop button+button{background:none;color:var(--text2);font-size:14px;margin-top:6px}
.op-c{padding:16px 0;border-bottom:1px solid var(--border)}.op-c:last-child{border-bottom:none}.op-h{display:flex;gap:8px;align-items:baseline;font-size:15px}.op-h b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.op-h span{color:var(--text3);font-size:12.5px;flex-shrink:0}
.op-w{font-size:13.5px;color:var(--text2);margin-top:4px;line-height:1.5}.op-t{font-size:14.5px;line-height:1.5;margin-top:10px;padding:11px 13px;background:var(--soft);border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}
.op-p{display:flex;gap:6px;margin-top:8px;overflow-x:auto}.op-p img{width:92px;height:92px;object-fit:cover;border-radius:10px;flex-shrink:0;background:var(--soft)}
.op-b{display:flex;gap:8px;margin-top:12px}.op-b button{flex:1;min-width:0;height:42px;border:none;border-radius:12px;background:var(--soft);color:var(--text);font:inherit;font-size:14px;font-weight:700}.op-b button.k{background:var(--text);color:#fff}
.op-bak{text-align:center;font-size:12.5px;color:var(--text3);padding:14px 0 4px}</style>`);
document.body.insertAdjacentHTML('beforeend',`<div id="opStop"></div><div class="overlay" id="mo-ops" onclick="if(event.target===this)history.back()"><div class="modal" style="height:88vh;max-height:88vh"><div class="m-handle"></div>
  <div class="m-head"><span class="m-title">신고함</span><button class="m-close" onclick="history.back()" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="width:18px;height:18px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="ntf-subtabs"><button class="ntf-subtab active" id="opT0" onclick="opTab(false)">새 신고</button><button class="ntf-subtab" id="opT1" onclick="opTab(true)">처리한 신고</button></div><div class="m-body" id="opBody" style="overflow-y:auto;flex:1;padding:0 16px 24px"></div></div></div>`);
{ const c=document.querySelector(`#mo-settings [onclick="openLegal('terms')"]`).closest('.s-card'); c.previousElementSibling.insertAdjacentHTML('beforebegin',`<div id="opSet" style="display:none"><div class="s-label">운영자</div><div class="s-card"><div class="s-row" onclick="openOps()"><div class="s-ico" style="background:var(--primary-l)">🚩</div><div class="s-txt"><div class="t">신고함</div><div class="sub" id="opSetSub"></div></div><span class="s-val" id="opSetN"></span><span class="s-arr">›</span></div></div></div>`); }
if(!_LI['🚩']) _LI['🚩']='<path d="M6 21V4M6 5h11l-2.500 4 2.500 4H6"/>';

function _opPaint(){ const s=document.getElementById('opStop'), on=!!(_svOn()&&_op.stop); if(on!==s.classList.contains('on')||on) { s.classList.toggle('on',on); if(on) s.innerHTML=`<h2>지금은 쓸 수 없는 계정이에요</h2><p>신고를 확인한 뒤 운영자가 이용을 멈췄어요${_op.stop.why?`<br>이유: ${esc(_op.stop.why)}`:''}${typeof HELP_MAIL==='string'&&HELP_MAIL?`<br>잘못된 것 같으면 문의해 주세요`:''}</p>${typeof HELP_MAIL==='string'&&HELP_MAIL?`<button onclick="helpMail('stop')">문의하기</button>`:''}<button onclick="auSetTap()">로그아웃</button><button onclick="deleteAccount()">계정 삭제</button>`; }
  document.getElementById('opSet').style.display=_opStaff()?'':'none'; document.getElementById('opSetN').textContent=_opNew()?_op.todo:''; document.getElementById('opSetSub').textContent=_opBakLate()?`백업이 ${_opBakLate()}일째 안 됐어요`:'들어온 신고 보기·처리'; updateNtfBadge(); }

// ── 알림: 종 숫자와 내 활동 맨 위 ──
const _opUnseen=()=>(_opNew()&&(_op.last||0)>S.g('opSeen',0)?1:0)+(_opBakLate()&&S.g('opBak','')!==new Date().toDateString()?1:0);
{ const f=updateBellBadge; window.updateBellBadge=()=>{ f(); const n=_opUnseen(), b=document.getElementById('hdrBellBadge'); if(!b||!n) return; const t=(b.style.display==='none'?0:parseInt(b.textContent)||0)+n; b.textContent=t>99?'99+':t; b.style.display='block'; }; }
{ const f=openAlerts; window.openAlerts=()=>{ const n=_opUnseen(); f(); if(!n) return; setNtfTab('activity'); S.s('opSeen',_op.last||0); if(_opBakLate()) S.s('opBak',new Date().toDateString()); updateNtfBadge(); }; }
{ const f=renderMyActivity; window.renderMyActivity=()=>{ f(); const l=[]; if(_opNew()) l.push([`처리할 신고가 <strong>${_op.todo}개</strong> 있어요`,fmtTime(_op.last)]); if(_opBakLate()) l.push([`백업이 <strong>${_opBakLate()}일째</strong> 안 됐어요. 컴퓨터를 켜 주세요`,'']); if(!l.length) return;
  const w=document.getElementById('ntfWrap'); if(w.querySelector('.empty')) w.innerHTML=''; w.insertAdjacentHTML('afterbegin',l.map(x=>`<div class="ntf-item" onclick="openOps()"><div class="ntf-icon ntf-ico-grad">🚩</div><div class="ntf-body"><div class="ntf-txt">${x[0]}</div><div class="ntf-time">${x[1]}</div></div></div>`).join('')); _lineIcons(w); }; }

// ── 신고함 ──
function openOps(){ if(!_opStaff()) return; _opL=null; openM('ops'); opTab(false); }
function opTab(d){ _opTab=d; document.getElementById('opT0').classList.toggle('active',!d); document.getElementById('opT1').classList.toggle('active',d); _opL=null; _opRender(); _opList(); }
async function _opList(){ const d=_opTab, r=await _svRpc('ops_list',{p_done:d}); if(d!==_opTab||!_svOn()) return; if(!r.ok||!Array.isArray(r.v)){ _opL='bad'; return _opRender(); }
  await _kpFill(r.v.map(x=>(x.shot||{}).place_id)); if(d!==_opTab) return;
  _opL=r.v; const fs=r.v.flatMap(x=>x.files||[]).filter(k=>!_svUrl[k]||_svUrl[k].t<Date.now()+6e5); if(fs.length) try{ for(let i=0;i<fs.length;i+=100){ const u=await SB().storage.from('posts').createSignedUrls(fs.slice(i,i+100),3600); (u.data||[]).forEach(z=>{ if(z.signedUrl) _svUrl[z.path]={u:z.signedUrl,t:Date.now()+36e5}; }); } }catch(e){} if(d===_opTab&&_opL===r.v) _opRender(); }
const _opWhy=x=>x.reasons.map(k=>(REPORT_REASONS.find(r=>r.k===k)||{t:k}).t).join(' · '), _opDid={hide:'가렸어요',show:'다시 보이게 했어요',stop:'계정을 멈췄어요',go:'다시 쓰게 했어요',pass:'문제없음으로 끝냈어요'};
function _opRender(){ const w=document.getElementById('opBody'), b=_op.bak, bak=`<div class="op-bak">${b?(b.last?`마지막 백업 ${new Date(b.last).toLocaleString('ko-KR',{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})}`:'아직 받은 백업이 없어요'):'백업이 아직 켜지지 않았어요'}</div>`;
  if(_opL===null){ w.innerHTML='<div class="op-bak">불러오는 중</div>'; return; }
  if(_opL==='bad'){ w.innerHTML='<div class="empty"><h4>신고함을 불러오지 못했어요</h4><div class="eacts"><button class="ebtn" onclick="opTab(_opTab)">다시 불러오기</button></div></div>'; return; }
  const y=w.scrollTop; w.innerHTML=(_opL.length?_opL.map((x,i)=>{ const s=x.shot||{}, k={post:s.kind==='moment'?'모먼트':'핀',comment:'댓글',user:'사용자'}[x.kind], me=x.uid===_svUid();
    const more=[x.n>1?`${x.n}명이 신고했어요`:'', x.people>x.n?`이 사람을 신고한 사람은 모두 ${x.people}명이에요`:'', x.back?`예전에 신고를 받고 탈퇴했다가 다시 가입한 사람이에요(신고 ${x.back}번)`:'', x.gone?'지금은 탈퇴한 사람이에요':x.stopped?'지금 멈춰 둔 계정이에요':'', x.kind!=='user'&&!x.alive?`글쓴이가 지운 ${x.kind==='post'?'글':'댓글'}이에요`:x.hidden?'지금 가려 두었어요':''].filter(Boolean);
    const txt=x.kind==='user'?[s.name,s.bio].filter(Boolean).join('\n'):[s.place||(_KP[String(s.place_id)]||{}).n,s.txt].filter(Boolean).join('\n'), bt=[];
    if(x.kind!=='user'&&x.alive) bt.push(x.hidden?['show','다시 보이기']:['hide','가리기','k']); if(!x.gone&&!me) bt.push(x.stopped?['go','다시 쓰게 하기']:['stop','계정 멈추기',x.kind==='user'?'k':'']); if(!_opTab) bt.push(['pass',bt.length?'문제없음':'확인했어요']);
    return `<div class="op-c"><div class="op-h"><b>${esc(x.nick||'알 수 없는 사용자')}</b><span>${k} · ${fmtTime(x.last)}</span></div><div class="op-w">${esc(_opWhy(x))}${more.map(m=>'<br>'+esc(m)).join('')}${_opTab&&/^(pass|show|go)/.test(x.memo||'')?`<br>${_opDid[x.memo.split(' ')[0]]}`:''}</div>${txt?`<div class="op-t">${esc(txt)}</div>`:''}${(x.files||[]).length?`<div class="op-p">${x.files.map(f=>_svUrl[f]?`<img src="${esc(_svUrl[f].u)}" alt="신고된 사진" onclick="openImgViewer(this.src)">`:'').join('')}</div>`:''}<div class="op-b">${bt.map(z=>`<button class="${z[2]||''}" onclick="opAct(${i},'${z[0]}')">${z[1]}</button>`).join('')}</div></div>`; }).join('')
    :`<div class="empty"><h4>${_opTab?'처리한 신고가 없어요':'새 신고가 없어요'}</h4></div>`)+bak; w.scrollTop=y; }
async function opAct(i,a){ const x=_opL&&_opL[i]; if(!x||_opBusy) return; _opBusy=true;
  try{ if(a==='stop'&&!await uiAsk(`${x.nick}님의 계정을 멈출까요?\n글쓰기와 보기가 모두 막히고 글도 남에게 안 보여요. 이유는 ‘${_opWhy(x)}’로 알려 줘요. 언제든 다시 풀 수 있어요.`,{ok:'멈추기',danger:true})) return;
    const r=await _svRpc('ops_act',{p_kind:x.kind,p_target:x.target,p_act:a,p_memo:a==='stop'?_opWhy(x):''}); if(!r.ok) return _svBad(); if(r.v!=='ok') toast('이미 없어졌거나 할 수 없는 일이에요'); else toast(_opDid[a]);
    _opAt=0; await _opLoad(true); await _opList(); if(document.getElementById('mo-alerts').classList.contains('on')) renderNotifs();   /* 밑에 깔린 알림 창에 '처리할 신고 1개'가 남지 않게 */ _svLoad().then(c=>{ if(c) _svPaint(); }); }finally{ _opBusy=false; } }

// ── 가려진 내 글 ──
{ const f=mkCard; window.mkCard=(p,o)=>{ const el=f(p,o); if(p._sv&&p.uid===ME.id&&(_op.hid||[]).includes(p.id)){ const s=el.querySelector('.pc-sub'); if(s&&!s.querySelector('.op-hid')) s.insertAdjacentHTML('beforeend','<span class="sv-up op-hid">운영자가 가렸어요 · 나만 보여요</span>'); } return el; }; }

// ── 개인정보처리방침: 지금 실제로 하는 것만 적는다(정식 글은 출시 때) ──
_LEGAL.privacy.body+=`<p><b>지금 이렇게 보관하고 지워요</b></p><ul style="padding-left:18px;margin:8px 0">
<li>프로필 사진은 서버에 두고, 닉네임처럼 로그인한 사람에게 보여 줘요. 비공개 계정도 같아요. 지우거나 바꾸면 전 사진은 서버에 남지 않아요.</li>
<li>탈퇴하면 회원 정보·프로필 사진·글·사진·댓글·메시지·체크인·내 명소를 바로 지워요.</li>
<li>차단이나 신고를 받거나 이용이 멈춘 사람이 탈퇴하면, 다시 가입할 때 알아볼 수 있는 표시를 6개월 동안 남겨요. 카카오·구글 번호를 알아볼 수 없게 바꾼 값과 신고 수, 차단한 사람, 멈춘 이유가 들어 있어요.</li>
<li>신고된 글의 사진은 글을 지워도 신고 처리가 끝나고 30일까지 보관해요. 그동안 운영자만 볼 수 있어요.</li>
<li>신고한 사람과 이유, 신고한 순간의 글은 처리 기록으로 남기고, 처리한 지 1년이 지나면 지워요. 그때까지 이용이 멈춰 있거나 가려진 글의 기록은 풀릴 때까지 남겨요.</li>
<li>사고에 대비해 하루 한 번 운영자 컴퓨터에 백업을 받고 30일이 지나면 지워요. 지운 글도 그동안은 백업에 남아 있어요.</li></ul>`;
_opPaint(); if(_svOn()) _opLoad(true);
