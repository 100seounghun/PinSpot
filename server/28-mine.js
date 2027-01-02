// 내 명소를 서버로(12-31, 총괄 대화) — 시험용 주소에만 들어간다. 화면은 js/18d-mine.js 그대로, 막는 일은 서버가 한다(server/sql/012_mine.sql).
//  · 서버에 적힌 뒤에만 '넣었어요'. 체크인한 곳인지는 서버도 확인하고, 이름과 자리는 체크인에 적힌 것을 쓴다.
//  · 휴대폰의 'myPlaces'에는 서버에서 받은 것(sv:1)과, 서버를 붙이기 전에 이 휴대폰에만 넣어 둔 것이 있다. 뒤의 것은 앱을 열 때 한 번 올려 본다(서버에 그 체크인이 없으면 이 휴대폰에만 남는다).
//  · 남의 것(_mnOf)과 몇 명인지(_mnN)는 메모리에만. 수 = 데모 사람 + 서버가 센 다른 사람 + 나.
let _mnT=0, _mnQ=Promise.resolve(), _mnOf={}, _mnN={}, _mnWait=new Map(), _mnTm=0, _mnTried=new Set(), _mnLast=null;
const _mnRow=x=>_kpRow(x,'name');
const _mnSend=(o,on)=>_svRpc('set_mine',{p_place_id:o.placeId?String(o.placeId):null,p_name:String(o.name||o.place||'').slice(0,80),p_lat:+o.lat,p_lng:+o.lng,p_r:o.r||null,p_on:on});
const _mnMark=o=>{ const l=myPlaces(); let c=false; l.forEach(m=>{ if(!m.sv&&_mpSame(m,o)){ m.sv=1; c=true; } }); if(c) S.s('myPlaces',l); };

// ── 넣기·빼기 ──
{ const add=mpAdd, del=mpDel;
  window.mpAdd=(o,quiet)=>{ if(!_svOn()) return add(o,quiet); if(!ME||!_mpOk(o)) return false;
    _mnQ=_mnQ.then(async()=>{ const r=await _mnSend(o,true); _mnT++;
      if(!r.ok) return toast(quiet?'내 명소에는 못 넣었어요. 장소 화면에서 다시 눌러 주세요':'서버에 연결하지 못했어요. 다시 눌러 주세요');
      if(r.v!=='ok') return toast(r.v==='home'?'집은 내 명소에 넣을 수 없어요':'다시 체크인하면 내 명소에 넣을 수 있어요');   // none: 서버를 붙이기 전, 이 휴대폰에만 남은 체크인
      add(o,quiet); _mnMark(o); }); return true; };
  window.mpDel=(o,quiet)=>{ if(!_svOn()||!myPlaces().some(m=>m.sv&&_mpSame(m,o))) return del(o,quiet);
    if(quiet) del(o,true);   // 체크인을 지우거나 스위치를 끄고 체크인한 것 — 화면은 바로
    _mnQ=_mnQ.then(async()=>{ const r=await _mnSend(o,false); _mnT++; if(!r.ok){ _svBad(); if(quiet) _mnLoad(); return; } if(!quiet) del(o); }); }; }

// ── 내 것 받기(다른 휴대폰에서 넣은 것도) ──
async function _mnLoad(){
  if(!_svOn()) return; const who=_svUid(), t=++_mnT, same=()=>_svOn()&&_svUid()===who&&t===_mnT;
  for(const m of myPlaces().filter(m=>!m.sv&&!_mnTried.has(m.id))){ const r=await _mnSend(m,true); if(!same()||!r.ok) return; _mnTried.add(m.id); }
  const r=await _svRpc('my_mine'); if(!r.ok||!Array.isArray(r.v)) return; await _kpFill(_svPids(r.v)); if(!same()) return;
  const rows=r.v.map(x=>Object.assign(_mnRow(x),{id:'mp_'+x.id,ts:Date.parse(x.at),sv:1})).map(_kpH).reverse(), l=myPlaces(), n=l.filter(m=>!m.sv&&!rows.some(x=>_mpSame(x,m))).concat(rows);
  const was=localStorage.getItem('ps_myPlaces'), dim=l.some(c=>c.kp&&!c.name); S.s('myPlaces',n); if(dim||localStorage.getItem('ps_myPlaces')!==was){ _mpSync(); _ckRepaint(); } }
{ const f=_svLoad; window._svLoad=()=>{ _mnLoad(); return f(); }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r){ _mnT++; _mnOf={}; _mnN={}; _mnWait=new Map(); _mnTried=new Set(); _mnLast=null; } return r; }; }

// ── 남의 것: 프로필을 열 때 체크인과 같이 받는다 ──
{ const f=mpOf; window.mpOf=u=>_isUuid(u)&&!(ME&&u===ME.id)&&!_fwMe(u)?(_mnOf[u]||[]).slice():f(u); }
async function _mnOfLoad(u){ if(!_svOn()||!_isUuid(u)) return false; const r=await _svRpc('mine_of',{p_uid:u}); if(!r.ok||!Array.isArray(r.v)) return false; await _kpFill(_svPids(r.v));
  const l=r.v.map((x,i)=>_kpH(Object.assign(_mnRow(x),{id:`mps_${u}_${i}`,ts:0}))).filter(_svSeen), ch=JSON.stringify(l)!==JSON.stringify(_mnOf[u]||[]); _mnOf[u]=l;
  const c=_PV.other, el=document.getElementById('userProf'); if(ch&&c.uid===u&&c.mode==='mine'&&el.classList.contains('open')){ const y=el.scrollTop; pvSetMode('other','mine'); el.scrollTop=y; } return ch; }
{ const f=_ckOfLoad; window._ckOfLoad=async u=>{ const [a,b]=await Promise.all([f(u),_mnOfLoad(u)]); return a||b; }; }

// ── 몇 명의 명소인가: 화면에 나온 장소만 모아서 한 번에 묻는다. 5분 동안 다시 묻지 않는다 ──
function _mnCnt(o){ const name=o&&(o.name||o.place); if(!_svOn()||!name||!_validLatLng(o.lat,o.lng)) return 0;
  const q={id:o.placeId?String(o.placeId):null,name:String(name),lat:+o.lat,lng:+o.lng,r:o.r||0}, k=`${q.id||''}|${_nmKey(q.name)}|${q.lat.toFixed(4)},${q.lng.toFixed(4)}`, h=_mnN[k];
  if(!h||Date.now()-h.t>3e5){ _mnWait.set(k,q); clearTimeout(_mnTm); _mnTm=setTimeout(_mnAsk,250); } return h?h.n:0; }
async function _mnAsk(){ const l=[..._mnWait.entries()].slice(0,100); if(!l.length||!_svOn()) return; l.forEach(([k])=>{ _mnWait.delete(k); _mnN[k]={n:(_mnN[k]||{}).n||0,t:Date.now()}; });
  const r=await _svRpc('mine_counts',{p_q:l.map(x=>x[1])}); if(!r.ok||!Array.isArray(r.v)){ l.forEach(([k])=>{ if(_mnN[k]) _mnN[k].t=Date.now()-27e4; }); return; }   // 못 물었으면 30초 뒤에 다시
  let ch=false; l.forEach(([k],i)=>{ if(!_mnN[k]) return; const n=+r.v[i]||0; if(n!==_mnN[k].n){ _mnN[k].n=n; ch=true; } });
  if(ch){ try{ _mpSync(); if(_mnLast&&_mnLast[0].isConnected&&_mnLast[0].querySelector('[data-mp]')) _mpRenderList(..._mnLast); }catch(e){} }
  if(_mnWait.size){ clearTimeout(_mnTm); _mnTm=setTimeout(_mnAsk,250); } }
{ const f=mpOthers; window.mpOthers=o=>f(o)+_mnCnt(o); }
{ const f=_mpRenderList; window._mpRenderList=(tl,c)=>{ if(tl) _mnLast=[tl,c]; return f(tl,c); }; }
