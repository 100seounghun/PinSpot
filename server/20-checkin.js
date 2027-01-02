// 체크인 공개(12-28 사용자 결정) — 시험용 주소(/PinSpot/test/)에만 들어간다. 실제 앱 파일은 그대로다. 코드 수정 대화가 맡는다.
//  · 장소를 누르면 마지막에 누가 볼지 [모두][팔로워만][나만]에서 고르고, 고르면 바로 체크인된다. 미리 골라 둔 것은 없다.
//  · 진짜 계정의 체크인은 서버가 진짜 목록이다(12-29): 휴대폰의 'checkins'에는 서버에서 받은 내 것(sv:1, 번호 'ci_'+서버 번호)과 데모 사람 것, 서버를 붙이기 전에 이 휴대폰에만 남긴 것이 들어 있다. 남의 것(_ckOf)은 메모리에만.
//  · 남에게 언제부터 보일지도 고른다(1-1 사용자): 지금·1시간 뒤·24시간 뒤(늘 이것에서 시작). 내 명소도 같은 때·같은 사람에게. 같은 곳에 다시 가도 새 것이 열릴 때까지 옛 기록이 그대로 보인다 — 진짜로 막는 것은 서버다(server/sql/002_checkins.sql·021_ck_when.sql).
//  · 체크인하고 쓴 글은 체크인에서 고른 값으로 시작한다. 글은 24시간을 기다리지 않으므로 그 사실을 한 줄로 알린다.
const CK_SERVER=true;   // 002_checkins.sql이 서버에 있어야 한다
const CK_WHEN=true;   // 시간 고르기 — 서버 규칙 021_ck_when.sql과 짝(1-1 시험용 서버에 넣음)
const _ckSv=()=>CK_SERVER && _svOn();
const CK_VIS=[['all','모두'],['followers','팔로워만'],['me','나만']], CK_WAIT=[[0,'지금'],[60,'1시간 뒤'],[1440,'24시간 뒤']];
document.head.insertAdjacentHTML('beforeend','<style>.ck-when{display:flex;gap:8px;padding:8px 2px 0}.ck-when button{flex:1;height:42px;border:none;border-radius:12px;background:var(--soft);color:#111;font:500 14px inherit;font-family:inherit;cursor:pointer}.ck-when button[aria-checked=true]{background:#111;color:#fff;font-weight:700}.ck-note{height:18px;line-height:18px;box-sizing:content-box;font-size:12.5px;color:var(--text2);padding:8px 2px 12px}</style>');
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="mo-ckvis" onclick="if(event.target===this)history.back()"><div class="modal"><div class="m-handle"></div>
  <div class="m-head"><span class="m-title">누가 볼 수 있나요?</span><button class="m-close" onclick="history.back()" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="width:18px;height:18px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="m-body" id="ckVisBody" style="padding:0 16px calc(20px + env(safe-area-inset-bottom,0px))"></div></div></div>`);
let _ckPick=null, _ckBusy=false;
// 공개 계정은 누구나 바로 팔로우할 수 있어서, '팔로워만'이 닫힌 것이 아니라는 걸 알린다
const _ckOpenNote=()=>getVis('account')==='all'?'<p style="font-size:12.5px;color:var(--text2);margin:12px 2px 0">공개 계정이라 팔로워만은 누구나 팔로우하면 볼 수 있어요</p>':'';
function _ckAskVis(o){
  _ckPick=o; _ckWatchStop();
  // 위 = 내 명소에 넣기(켜고 끄기), 회색 띠 아래 = 누가 볼지(누르면 바로 끝) — 서로 다른 일이라 나눈다(12-29 21:12 사용자). 아파트·주소로 하는 체크인도 넣을 수 있다(1-2 사용자)
  const mp=_mpOk({name:o.place,lat:o.lat,lng:o.lng,placeId:o.placeId,cat:o.cat}); o.on=!!mp && (!!o.mine || mpHas({name:o.place,lat:o.lat,lng:o.lng,placeId:o.placeId}));
  o.wait=1440;   // 지난번에 고른 것을 기억하지 않는다 — 집에서 실수로 '지금'이 되지 않게
  document.querySelector('#mo-ckvis .m-title').textContent=_josaCk(o);
  document.getElementById('ckVisBody').innerHTML=(mp?`<button type="button" class="ck-mp${o.on?' on':''}" role="switch" aria-checked="${o.on}" onclick="ckMpTog(this)"><span class="tx"><b>내 명소에 넣기</b><small>추천하는 곳으로 내 프로필에 남겨요</small></span><i></i></button><div class="ck-band"></div>`:'')
    +`${CK_WHEN?`<div class="ck-q">체크인 기록은 언제부터 보여 줄까요?</div><div class="ck-when" role="radiogroup" aria-label="체크인 기록은 언제부터 보여 줄까요?">${CK_WAIT.map(([w,t])=>`<button type="button" role="radio" data-w="${w}" aria-checked="${w===o.wait}" onclick="ckWaitSet(${w})">${t}</button>`).join('')}</div><div class="ck-note" id="ckNote"></div><div class="ck-band"></div>`:''}<div class="ck-q">누가 볼 수 있나요?</div>${CK_WHEN?'':`<div class="ck-note" id="ckNote" style="padding-top:0"></div>`}`
    +CK_VIS.map(([k,t])=>`<button class="mk-pick" onclick="ckVisPick('${k}')"><span class="tx"><b>${t}</b></span><svg class="go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('');
  _ckNote();
  if(o.placeId&&_ckSv()) _kpKeep(o.placeId,{name:o.place,lat:o.lat,lng:o.lng});   // 고르는 동안 미리 해 두어 누르면 바로 끝나게
  openM('ckvis');
}
const _josaCk=o=>(o.place||'지금 이 자리')+'에 체크인';
//  작은 글은 한 줄만: '지금'이면 내가 여기 있는 게 드러난다는 것, 주소로 하는 체크인이면 동 이름까지만 나간다는 것. 없어도 자리는 비워 두어 아래 줄이 안 움직인다
function _ckNote(){ const o=_ckPick, e=document.getElementById('ckNote'); if(!o||!e) return; e.textContent=!CK_WHEN?'다른 사람에게는 24시간 뒤부터 '+(o.placeId?'':'동 이름까지만 ')+'보여요':o.placeId?(o.wait===0?'내가 지금 여기 있는 걸 볼 수 있어요':''):o.wait===0?'내가 지금 이 동네에 있는 걸 볼 수 있어요':'동 이름까지만 보여요'; }
function ckWaitSet(w){ if(!_ckPick) return; _ckPick.wait=w; document.querySelectorAll('#ckVisBody .ck-when button').forEach(b=>b.setAttribute('aria-checked',+b.dataset.w===w)); _ckNote(); }
function ckMpTog(b){ if(!_ckPick) return; _ckPick.on=!_ckPick.on; b.classList.toggle('on',_ckPick.on); b.setAttribute('aria-checked',_ckPick.on); }
async function ckVisPick(vis){
  const o=_ckPick; if(!o || _ckBusy) return;
  let sid=null; const wait=vis==='me'?1440:o.wait;
  if(_ckSv()){   // 서버에 적힌 뒤에만 '체크인했어요'
    _ckBusy=true; const at=await _kpBody(o); if(!at){ _ckBusy=false; return _svBad(); }   // 카카오 장소면 번호만
    if(at.place_id&&at.lat==null){ const g=_checkinGps||LOC; at.lat=_r2(g.lat); at.lng=_r2(g.lng); }
    const r=await _svRpc('check_in',{p_lat:at.lat,p_lng:at.lng,p_place:at.place||'',p_place_id:at.place_id,p_own:!!at.own,p_area:o.area||null,p_vis:vis,...(CK_WHEN?{p_wait:wait}:{})}); _ckBusy=false;
    if(!r.ok) return _svBad(); if(!_isUuid(r.v)) return toast(r.v==='many'?'오늘은 체크인을 너무 많이 했어요':'이 자리는 체크인할 수 없어요');
    sid=r.v; _ckT++; _ckCnt={};   // 받아 오던 옛 목록은 버린다
  }
  _ckPick=null;
  _closeOverlaysThen(()=>{ const u=uid, t0=toast; if(sid) window.uid=()=>sid; window.toast=()=>{};   // 앱의 '○○에 체크인했어요'는 삼킨다 — 바로 아래 한 줄과 같은 말이라 알림 글 두 줄이 겹쳐 떴다(12-30 밤 점검)
    try{ _saveCheckin(o.lat,o.lng,o.place||null,o.placeId||null,(la,lo,pl,pid)=>{ window.uid=u; window.toast=t0;
    const l=S.g('checkins',[]), c=l[l.length-1];
    if(c){ c.vis=vis; c.wait=wait; if(sid) c.sv=1; S.s('checkins',l); }
    const mo={name:pl,lat:la,lng:lo,placeId:pid}; if(o.on) mpAdd(mo,true); else if(pl&&mpHas(mo)) mpDel(mo,true);
    toast(o.on?'체크인하고 내 명소에 넣었어요':`체크인했어요 · ${vis==='me'?'나만 봐요':(vis==='followers'?'팔로워에게 ':'남에게 ')+(wait?CK_WAIT.find(x=>x[0]===wait)[1]+'부터 보여요':'바로 보여요')}`);   // 장소 이름까지 넣으면 한 줄을 넘쳐 잘린다
    _afterCheckin(o.mode,la,lo,pl,pid);
  }); }finally{ window.uid=u; window.toast=t0; } });
}
window.confirmCheckinPlace=i=>{
  const p=_checkinCand[i], g=_checkinGps; if(!p) return;
  if(g && p._d!=null && p._d>g.r){ toast('여기서 너무 멀어서 체크인할 수 없어요'); return; }
  const lat=Number(p.y), lng=Number(p.x); if(!_validLatLng(lat,lng)){ toast('이 장소의 위치 정보를 읽을 수 없어요'); return; }
  _ckAskVis({lat,lng,place:p.place_name||null,placeId:p.id||null,cat:p.category_name||'',mode:_checkinMode});
};
window._ckThis=o=>_ckAskVis(o);
window.checkinHere=()=>{
  const g=_checkinGps; if(!g){ toast('위치를 찾고 있어요. 잠시 뒤에 다시 눌러 주세요'); return; }
  const o={lat:g.lat,lng:g.lng,place:_checkinAddr||null,placeId:null,mode:_checkinMode};
  try{ _dongName(g.lat,g.lng,n=>{ if(n) o.area=n; }); }catch(e){}
  _ckAskVis(o);
};

// ── 보이는 곳 ──
const _ckWaitMs=c=>(c.wait==null?1440:c.wait)*6e4, _ckOld=c=>Date.now()-(c.ts||0)>=_ckWaitMs(c);   // 남에게 열렸나(글·데모는 적힌 것이 없어 24시간)
//  남의 체크인: 진짜 사람은 서버가 준 것, 데모 사람은 24시간이 지난 '모두'만. 글에서 체크인을 거꾸로 만들어 내면(_ckFromPost) 숨긴 체크인이 새므로 남에게는 쓰지 않는다
{ const f=checkinsOf; window.checkinsOf=u=>u===(ME&&ME.id)?f(u):_isUuid(u)?(_ckOf[u]||[]).slice():S.g('checkins',[]).filter(c=>c.uid===u && _ckOld(c) && (c.vis||'all')==='all' && _validLatLng(c.lat,c.lng)).map(c=>c.pick?Object.assign({},c):Object.assign({},c,{place:'',placeId:null})); }
//  장소의 '체크인 n명'도 24시간이 지난 것만
{ const f=_placeMeta; window._placeMeta=ps=>Object.assign(f(ps),{visit:new Set((ps||[]).filter(p=>p.here && _ckOld(p)).map(p=>p.uid)).size}); }
//  지도: 아직 나만 보는 내 체크인 핀(고른 때가 안 됨, 또는 '나만')은 살짝 흐리게 — 진한 핀 = 남도 볼 수 있음(12-28 14:41·14:54 사용자). 그리는 곳이 여러 군데라 핀 하나를 그리는 _placePin에서 번호로 찾아 정한다
document.head.insertAdjacentHTML('beforeend','<style>.pinmk.ck-new{opacity:.6}</style>');
{ const f=_brandPinHtml, g=_placePin; let fresh=false;
  window._brandPinHtml=(k,o)=>{ const h=f(k,o); return fresh&&typeof h==='string'?h.replace('class="pinmk','class="pinmk ck-new'):h; };
  window._placePin=(m,la,ln,k,o,z)=>{ const id=k==='checkin'&&o&&o.onclick&&(o.onclick.match(/'([^']+)'/)||[])[1], c=id?S.g('checkins',[]).find(x=>x.id===id):null;
    const hid=c=>!!c && c.uid===(ME&&ME.id) && (c.vis==='me' || !_ckOld(c) || _ckSv() && !c.sv);
    fresh=k==='spot'&&o&&o.cks&&o.cks.length ? o.cks.every(i=>hid(S.g('checkins',[]).find(x=>x.id===i))) : hid(c); try{ return g(m,la,ln,k,o,z); }finally{ fresh=false; } }; }
//  내 목록: 누가 보는지, 남에게 언제부터 보이는지
const _ckToday=c=>/^cks_/.test(c.id)&&new Date(c.ts).toDateString()===new Date().toDateString();
function _ckWhen(t){ const d=new Date(t), h=d.getHours(), day=d.toDateString()===new Date().toDateString()?'오늘':'내일'; return `${day} ${h<12?'오전':'오후'} ${h%12||12}:${String(d.getMinutes()).padStart(2,'0')}`; }
{ const f=_renderCheckinList; window._renderCheckinList=(tl,u,k)=>{ f(tl,u,k); if(!tl) return;
  if(u!==(ME&&ME.id)){ (_ckOf[u]||[]).forEach(c=>{ const el=_ckToday(c)&&tl.querySelector('#ckrow-'+CSS.escape(c.id)+' .ck-time'); if(el) el.textContent='오늘'; }); return; }   // 남의 것은 날짜만 온다 — 오늘 것을 '19시간 전'이라고 하면 틀린 말
  S.g('checkins',[]).filter(c=>c.vis||_ckSv()&&!c.sv).forEach(c=>{ const el=tl.querySelector('#ckrow-'+CSS.escape(c.id)+' .ck-time'); if(!el) return;
    if(_ckSv()&&!c.sv){ el.textContent+=' · 이 휴대폰에만 있어요'; return; }   // 서버를 붙이기 전의 체크인
    el.textContent+=` · ${CK_VIS.find(x=>x[0]===c.vis)[1]}`+(c.vis!=='me'&&!_ckOld(c)?` · 남에게는 ${_ckWhen(c.ts+_ckWaitMs(c))}부터`:''); }); }; }

{ const f=_showCheckinPop; window._showCheckinPop=(c,m)=>{ if(!c||!_ckToday(c)) return f(c,m); const t=fmtTime; window.fmtTime=()=>'오늘'; try{ return f(c,m); }finally{ window.fmtTime=t; } }; }   // 지도 말풍선도 같게

// ── 글의 공개 범위: 모두·팔로워만·나만(친한 친구는 뺌) ──
MK_VIS.splice(0,MK_VIS.length,['all','모두','누구나 볼 수 있어요'],['followers','팔로워만','나를 팔로우하는 사람만 볼 수 있어요'],['me','나만','내 프로필에서 나만 봐요']);
function _ckVisHere(){   // 이 글이 기대는 체크인에서 고른 값
  if(_ckState()!=='done') return null;
  const l=postLoc||LOC; if(!l) return null;
  const c=S.g('checkins',[]).filter(x=>x.uid===ME.id && x.vis && dist(x.lat,x.lng,l.lat,l.lng)<80).sort((a,b)=>(b.placeId===(l.placeId||null))-(a.placeId===(l.placeId||null))||b.ts-a.ts)[0]; return c?c.vis:null;
}
window._mkVisCur=()=>{ const v=_mkVis||_ckVisHere()||'all'; return MK_VIS.some(x=>x[0]===v)?v:'all'; };
window._mkVisBody=()=>{ const cur=_mkVisCur(); return MK_VIS.map(([k,t,s])=>`<button class="mk-pick${k===cur?' on':''}" onclick="mkVisSet('${k}')"><span class="tx"><b>${t}</b><small>${s}</small></span>${_mkChk}</button>`).join('')+_ckOpenNote(); };
{ const f=_mkOptsRender; window._mkOptsRender=()=>{ f(); const n=document.querySelector('#mkOpts .mk-opt-note'); if(n && typeof _svOn==='function' && _svOn()) n.textContent='함께한 사람에게 알려 주는 기능은 아직 준비하고 있어요'; if(n && _ckState()==='done' && _mkVisCur()!=='me') n.insertAdjacentHTML('beforebegin','<p class="mk-opt-note" style="color:var(--text);font-weight:600">'+_ckWillShow()+'</p>'); }; }
// 글에는 정확한 장소가 바로 나온다(1-2 사용자 — 글은 그 자리에서 쓰는 것이라 보여도 된다). 체크인 기록만 늦게 보인다는 것과 헷갈리지 않게 그 장소 이름을 적는다. 주소·이름 없는 자리는 남에게 동 이름만 나간다
function _ckWillShow(){ const n=postLoc&&postLoc.name; return n&&!_isAddrName(n)?`올리면 ${esc(_josa(n,'이/가'))} 바로 보여요`:'올리면 동네 이름이 바로 보여요'; }
// 설정의 [모먼트][체크인] 공개 범위 줄은 뺀다 — 이제 체크인할 때·글 올릴 때마다 고른다
['visMomentSeg','visCheckinSeg'].forEach(id=>{ const r=document.getElementById(id).closest('.s-row'); r.style.display='none'; });
