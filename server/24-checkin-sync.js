// 체크인을 서버에서 받기·지우기·세기(12-29, 로그인·서버 대화) — 시험용 주소에만 들어간다. 고르는 화면과 보이는 규칙은 20-checkin.js, 막는 일은 서버(server/sql/002_checkins.sql).
//  · 글을 서버와 잇는 21-posts.js의 함수를 감싸므로 그 뒤에 읽혀야 한다.
let _ckT=0, _ckOf={}, _ckCnt={};
const _ckPlaceOf=r=>({..._kpRow(r,'place'),pick:r.place||r.place_id?1:0,sv:1});
function _ckRepaint(){ try{ if(document.querySelector('.overlay.on')||CURTAB==='post') return; const s=document.getElementById('s-profile'), y=s.scrollTop; renderProfile(); s.scrollTop=y; refreshHomeMapPins(true); }catch(e){} }
async function _ckLoad(){   // 내 체크인: 다른 휴대폰에서 한 것도 맞춰진다
  if(!_ckSv()) return; const who=_svUid(), t=++_ckT, r=await _svRpc('my_checkins'); if(!r.ok||!Array.isArray(r.v)||!_svOn()||_svUid()!==who) return;
  await _kpFill(_svPids(r.v)); if(!_svOn()||_svUid()!==who||t!==_ckT) return;
  const rows=r.v.map(x=>Object.assign(_ckPlaceOf(x),{id:'ci_'+x.id,uid:ME.id,ts:Date.parse(x.at),vis:x.vis,wait:x.wait==null?1440:x.wait})).map(_kpH).reverse(), l=S.g('checkins',[]);
  const n=l.filter(c=>(c.uid||ME.id)!==ME.id || !c.sv && !rows.some(x=>_ckSame(x,c,50))).concat(rows);
  const was=localStorage.getItem('ps_checkins'), dim=l.some(c=>c.kp&&!c.place); S.s('checkins',n); if(dim||localStorage.getItem('ps_checkins')!==was) _ckRepaint(); }
{ const f=_svLoad; window._svLoad=()=>{ _ckLoad(); return f(); }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r){ _ckOf={}; _ckT++; } return r; }; }
// 남의 체크인: 서버가 볼 수 있는 것만 준다(고른 때가 지난 것, 시각 대신 날짜, 주소로 한 것은 동 이름과 흐린 자리). 바뀌었으면 true
async function _ckOfLoad(u){ if(!_ckSv()||!_isUuid(u)) return false; const r=await _svRpc('checkins_of',{p_uid:u}); if(!r.ok||!Array.isArray(r.v)) return false; await _kpFill(_svPids(r.v));
  const l=r.v.map((x,i)=>_kpH(Object.assign(_ckPlaceOf(x),{id:`cks_${u}_${i}`,uid:u,ts:Date.parse(x.day+'T00:00:00+09:00')}))).filter(_svSeen), ch=JSON.stringify(l)!==JSON.stringify(_ckOf[u]||[]); _ckOf[u]=l; return ch; }
{ const f=_ckById; window._ckById=id=>{ const m=/^cks_(.{36})_(\d+)$/.exec(id); return m?(_ckOf[m[1]]||[])[+m[2]]||null:f(id); }; }
// 지우기: 묻고 → 서버에서 지워진 뒤에 화면에서도(못 지웠으면 그대로 둔다)
{ const f=delCheckin; window.delCheckin=id=>{ const c=S.g('checkins',[]).find(x=>x.id===id); if(!c||!c.sv||!_ckSv()) return f(id); const ask=uiAsk;
  window.uiAsk=async(...x)=>{ if(!await ask(...x)) return false; const r=await _svRpc('del_checkin',{p_id:id.slice(3)}); if(!r.ok){ _svBad(); return false; } _ckT++; _ckCnt={}; return true; };
  try{ return f(id); }finally{ window.uiAsk=ask; } }; }
// 장소의 '체크인 n명': 서버가 센 수(고른 때가 지난 것, 나만은 24시간 뒤) + 데모 사람
{ const f=_placeRender; window._placeRender=()=>{ f(); const pl=_placeCur, id=pl&&pl.placeId; if(!id||!_ckSv()||!_ihData.spHead) return;
  const put=n=>{ const d=_ihData.spHead; if(_placeCur!==pl||!d) return; d.visit=n+new Set(_postsAtPlace(pl).filter(p=>p.here&&_ckOld(p)&&!_isUuid(p.uid)&&p.uid!==ME.id).map(p=>p.uid)).size; const b=document.querySelector('#spHead .ih-box'); if(b&&b.style.display!=='none') _ihRenderMore('spHead'); };
  const o=_ckCnt[id]; put(o?o.n:0); if(o&&Date.now()-o.t<3e5) return; _ckCnt[id]={n:o?o.n:0,t:Date.now()};
  _svRpc('checkin_count',{p_place_id:String(id)}).then(r=>{ if(!r.ok){ delete _ckCnt[id]; return; } _ckCnt[id].n=+r.v||0; put(_ckCnt[id].n); }); }; }

