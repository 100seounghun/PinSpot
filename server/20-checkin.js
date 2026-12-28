// 체크인 공개(12-28 사용자 결정) — 시험용 주소(/PinSpot/test/)에만 들어간다. 실제 앱 파일은 그대로다. 코드 수정 대화가 맡는다.
//  · 장소를 누르면 마지막에 누가 볼지 [모두][나만]에서 고르고, 고르면 바로 체크인된다. 미리 골라 둔 것은 없다. [팔로워만]은 팔로우가 된 뒤(CK_VIS에 한 줄).
//  · 남에게는 24시간이 지난 뒤에만. 같은 곳에 다시 가도 옛 기록이 그동안 그대로 보인다 — 진짜로 막는 것은 서버다(server/sql/002_checkins.sql).
//  · 체크인하고 쓴 글은 체크인에서 고른 값으로 시작한다. 글은 24시간을 기다리지 않으므로 그 사실을 한 줄로 알린다.
const CK_SERVER=false;   // 002_checkins.sql을 서버에 넣은 뒤 true — 그때부터 진짜 계정의 체크인은 서버에 먼저 적는다
const CK_VIS=[['all','모두','24시간 뒤부터 다른 사람에게 보여요'],['me','나만','다른 사람에게는 보이지 않아요']];
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="mo-ckvis" onclick="if(event.target===this)history.back()"><div class="modal"><div class="m-handle"></div>
  <div class="m-head"><span class="m-title">누가 볼 수 있나요?</span><button class="m-close" onclick="history.back()" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="width:18px;height:18px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="m-body" id="ckVisBody" style="padding:0 16px calc(20px + env(safe-area-inset-bottom,0px))"></div></div></div>`);
let _ckPick=null, _ckBusy=false;
function _ckAskVis(o){
  _ckPick=o; _ckWatchStop();
  document.getElementById('ckVisBody').innerHTML=`<div style="font-size:14px;color:var(--text2);padding:0 2px 6px">${esc(o.place||'지금 이 자리')}</div>`
    +CK_VIS.map(([k,t,s])=>`<button class="mk-pick" onclick="ckVisPick('${k}')"><span class="tx"><b>${t}</b><small>${k!=='me'&&!o.placeId?s.replace('보여요','동 이름까지만 보여요'):s}</small></span><svg class="go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('');
  openM('ckvis');
}
const _ckNm=x=>(x.place||'').replace(/\s+/g,'');
const _ckSameSpot=(a,b)=>(a.placeId&&a.placeId===b.placeId) || (!a.placeId&&!b.placeId&&dist(a.lat,a.lng,b.lat,b.lng)<=50) || (!!_ckNm(a)&&_ckNm(a)===_ckNm(b)&&dist(a.lat,a.lng,b.lat,b.lng)<=300);
async function ckVisPick(vis){
  const o=_ckPick; if(!o || _ckBusy) return;
  const a=_auAcct();
  if(CK_SERVER && a && !a.practice){   // 서버에 적힌 뒤에만 '체크인했어요'
    _ckBusy=true; let st='err';
    try{ const r=await SB().rpc('check_in',{p_lat:o.lat,p_lng:o.lng,p_place:o.place||'',p_place_id:o.placeId||null,p_area:o.area||null,p_vis:vis}); if(!r.error) st=r.data; }catch(e){}
    _ckBusy=false;
    if(st!=='ok'){ toast(st==='many'?'오늘은 체크인을 너무 많이 했어요':'서버에 연결하지 못했어요. 다시 눌러 주세요'); return; }
  }
  _ckPick=null;
  const old=S.g('checkins',[]);
  _closeOverlaysThen(()=>_saveCheckin(o.lat,o.lng,o.place||null,o.placeId||null,(la,lo,pl,pid)=>{
    const l=S.g('checkins',[]), c=l[l.length-1];
    if(c){ c.vis=vis;   // 50m 안이어도 다른 장소(같은 건물의 카페와 병원)면 지우지 않는다 — '나만'으로 한 곳 때문에 옆 장소의 기록이 사라졌다. 서버 규칙과 같다
      const keep=old.filter(x=>x.uid===c.uid && !l.some(y=>y.id===x.id) && !_ckSameSpot(x,c)); S.s('checkins',keep.concat(l)); if(keep.length) refreshHomeMapPins(); }
    toast(`체크인했어요 · ${vis==='me'?'나만 봐요':'남에게는 24시간 뒤에'}`);   // 장소 이름까지 넣으면 한 줄을 넘쳐 잘린다
    _afterCheckin(o.mode,la,lo,pl,pid);
  }));
}
window.confirmCheckinPlace=i=>{
  const p=_checkinCand[i], g=_checkinGps; if(!p) return;
  if(g && p._d!=null && p._d>g.r){ toast('여기서 너무 멀어서 체크인할 수 없어요'); return; }
  const lat=Number(p.y), lng=Number(p.x); if(!_validLatLng(lat,lng)){ toast('이 장소의 위치 정보를 읽을 수 없어요'); return; }
  _ckAskVis({lat,lng,place:p.place_name||null,placeId:p.id||null,mode:_checkinMode});
};
window.checkinHere=()=>{
  const g=_checkinGps; if(!g){ toast('위치를 찾고 있어요. 잠시 뒤에 다시 눌러 주세요'); return; }
  const o={lat:g.lat,lng:g.lng,place:_checkinAddr||null,placeId:null,mode:_checkinMode};
  try{ _dongName(g.lat,g.lng,n=>{ if(n) o.area=n; }); }catch(e){}
  _ckAskVis(o);
};

// ── 보이는 곳 ──
const _ckOld=c=>Date.now()-(c.ts||0)>=DAY;
//  남의 체크인: 24시간이 지난 '모두'만. 글에서 체크인을 거꾸로 만들어 내면(_ckFromPost) 숨긴 체크인이 새므로 남에게는 쓰지 않는다
{ const f=checkinsOf; window.checkinsOf=u=>u===(ME&&ME.id)?f(u):S.g('checkins',[]).filter(c=>c.uid===u && _ckOld(c) && (c.vis||'all')==='all' && _validLatLng(c.lat,c.lng)).map(c=>c.pick?Object.assign({},c):Object.assign({},c,{place:'',placeId:null})); }
//  장소의 '체크인 n명'도 24시간이 지난 것만
{ const f=_placeMeta; window._placeMeta=ps=>Object.assign(f(ps),{visit:new Set((ps||[]).filter(p=>p.here && _ckOld(p)).map(p=>p.uid)).size}); }
//  내 목록: 누가 보는지, 남에게 언제부터 보이는지
function _ckWhen(t){ const d=new Date(t), h=d.getHours(), day=d.toDateString()===new Date().toDateString()?'오늘':'내일'; return `${day} ${h<12?'오전':'오후'} ${h%12||12}:${String(d.getMinutes()).padStart(2,'0')}`; }
{ const f=_renderCheckinList; window._renderCheckinList=(tl,u,k)=>{ f(tl,u,k); if(!tl || u!==(ME&&ME.id)) return;
  S.g('checkins',[]).filter(c=>c.vis).forEach(c=>{ const el=tl.querySelector('#ckrow-'+CSS.escape(c.id)+' .ck-time'); if(!el) return;
    el.textContent+=` · ${c.vis==='me'?'나만':'모두'}`+(c.vis!=='me'&&!_ckOld(c)?` · 남에게는 ${_ckWhen(c.ts+DAY)}부터`:''); }); }; }

// ── 글의 공개 범위: 모두·나만(친한 친구는 뺌, 팔로워만은 팔로우 뒤) ──
MK_VIS.splice(0,MK_VIS.length,['all','모두','누구나 볼 수 있어요'],['me','나만','내 프로필에서 나만 봐요']);
function _ckVisHere(){   // 이 글이 기대는 체크인에서 고른 값
  if(_ckState()!=='done') return null;
  const l=postLoc||LOC; if(!l) return null;
  const c=S.g('checkins',[]).filter(x=>x.uid===ME.id && x.vis && dist(x.lat,x.lng,l.lat,l.lng)<80).sort((a,b)=>(b.placeId===(l.placeId||null))-(a.placeId===(l.placeId||null))||b.ts-a.ts)[0]; return c?c.vis:null;
}
window._mkVisCur=()=>{ const v=_mkVis||_ckVisHere()||'all'; return MK_VIS.some(x=>x[0]===v)?v:'all'; };
window._mkVisBody=()=>{ const cur=_mkVisCur(); return MK_VIS.map(([k,t,s])=>`<button class="mk-pick${k===cur?' on':''}" onclick="mkVisSet('${k}')"><span class="tx"><b>${t}</b><small>${s}</small></span>${_mkChk}</button>`).join(''); };
{ const f=_mkOptsRender; window._mkOptsRender=()=>{ f(); const n=document.querySelector('#mkOpts .mk-opt-note'); if(n && _ckState()==='done' && _mkVisCur()!=='me') n.insertAdjacentHTML('beforebegin','<p class="mk-opt-note" style="color:var(--text);font-weight:600">글과 장소는 바로 보여요</p>'); }; }
// 설정의 [모먼트][체크인] 공개 범위 줄은 뺀다 — 이제 체크인할 때·글 올릴 때마다 고른다
['visMomentSeg','visCheckinSeg'].forEach(id=>{ const r=document.getElementById(id).closest('.s-row'); r.style.display='none'; });
