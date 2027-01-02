// 저장(북마크·핀마크·저장 목록·관심 없음)을 서버로(12-29, 로그인·서버 대화) — 시험용 주소에만 들어간다. 규칙은 server/sql/006_saves.sql.
//  · 화면은 예전 그대로 휴대폰에 먼저 적고(끊겨도 저장된다), 1초쯤 뒤에 바뀐 줄만 보낸다. 서버는 내 목록 전부를 돌려주고, 휴대폰은 그것에 맞춘다 — 다른 휴대폰에서 저장한 것도 같이 보인다.
//  · 'svsBase' = 마지막으로 서버와 맞춘 모양. 지금 모양과 견줘 넣을 것·지울 것을 정한다(끊긴 동안 한 일도 다음에 저절로 간다).
//  · 저장 수·핀마크 수 = 데모 글의 수 + 서버가 센 다른 사람 수 + 나. 진짜 글에는 지어낸 수(하트의 35%)를 쓰지 않는다.
_AU_MINE.push('svsBase');
const _SS_K=['savedPosts','savedPlaces','savedLists','savedDefCol','savedDefName','hidePosts'], _ssP=s=>({pid:String(s.pid),list:s.list||'default',ts:+s.ts||0}),
  _ssS=s=>s.kp?{id:s.id,placeId:String(s.placeId),list:s.list||'default',ts:+s.ts||0,kp:1}:({id:s.id,name:String(s.name||'').slice(0,80),lat:+s.lat,lng:+s.lng,placeId:s.placeId?String(s.placeId):null,cat:s.cat||null,list:s.list||'default',ts:+s.ts||0,...(s.w?{w:1}:{})}), _ssL=s=>({id:s.id,name:String(s.name||'').slice(0,60),col:s.col||0,ts:+s.ts||0});
function _ssPack(){ const o={}; savedPosts().forEach(s=>{ if(!s._demo) o[`p:${s.pid}:${s.list||'default'}`]=_ssP(s); }); savedPlaces().forEach(s=>{ if(!s._demo&&s.id) o['s:'+s.id]=_ssS(s); });
  S.g('savedLists',[]).forEach(l=>{ if(l.id!=='default') o['l:'+l.id]=_ssL(l); }); const c=S.g('savedDefCol',0), dn=S.g('savedDefName',''); if(c||dn) o['l:default']=dn?{col:c,name:String(dn).slice(0,60)}:{col:c}; S.g('hidePosts',[]).forEach(p=>o['h:'+p]={ts:1}); return o; }
const _ssNorm=rows=>Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,k[0]==='p'?_ssP(v):k[0]==='s'?_ssS(v):k==='l:default'?(v.name?{col:v.col||0,name:String(v.name).slice(0,60)}:{col:v.col||0}):k[0]==='l'?_ssL(v):{ts:1}]));
const _ssEq=(a,b)=>JSON.stringify(a)===JSON.stringify(b), _ssSame=(a,b)=>{ const x=Object.keys(a); return x.length===Object.keys(b).length&&x.every(k=>_ssEq(a[k],b[k])); };
let _ssBusy=false, _ssAgain=false, _ssTm=0, _ssOff=false;
function _ssApply(m){ const by=(p,d)=>Object.keys(m).filter(k=>k.startsWith(p)&&k!=='l:default').map(k=>m[k]).sort((a,b)=>d*(a.ts-b.ts)); _ssOff=true;
  try{ S.s('savedPosts',by('p:',-1)); S.s('savedPlaces',by('s:',-1)); S.s('savedLists',by('l:',1)); S.s('savedDefCol',(m['l:default']||{}).col||0); S.s('savedDefName',(m['l:default']||{}).name||''); S.s('hidePosts',Object.keys(m).filter(k=>k[0]==='h').map(k=>k.slice(2))); }finally{ _ssOff=false; } }
async function _ssSync(){
  clearTimeout(_ssTm); if(!_svOn()) return; if(_ssBusy){ _ssAgain=true; return; } _ssBusy=true; _ssAgain=false; const who=_svUid();
  try{
    let base=S.g('svsBase',null)||{}; if(S.g('savedPosts',null)===null&&S.g('savedPlaces',null)===null) base={};   // 휴대폰 것이 통째로 비워졌으면 '다 지웠다'로 읽지 않는다
    const cur=_ssPack(), put={}; Object.keys(cur).forEach(k=>{ if(!cur[k].w&&(!base[k]||!_ssEq(cur[k],base[k]))) put[k]=cur[k]; });
    const r=await _svRpc('sync_saves',{p_put:put,p_del:Object.keys(base).filter(k=>!cur[k])}); if(!r.ok||!r.v||!r.v.rows||r.v.st==='none'||!_svOn()||_svUid()!==who) return;
    await _kpFill(Object.values(r.v.rows).filter(x=>x&&x.kp).map(x=>x.placeId)); if(!_svOn()||_svUid()!==who) return;
    const sv=_ssNorm(r.v.rows), now=_ssPack(), m=Object.assign({},sv); Object.keys(now).forEach(k=>{ if(now[k].w) m[k]=now[k]; });   // 보내는 사이에 휴대폰에서 바뀐 것은 그대로 살린다
    Object.keys(now).forEach(k=>{ if(!cur[k]||!_ssEq(now[k],cur[k])) m[k]=now[k]; }); Object.keys(cur).forEach(k=>{ if(!now[k]) delete m[k]; });
    if(r.v.st!=='ok') Object.keys(put).forEach(k=>{ if(!sv[k]) m[k]=now[k]||put[k]; });   // 서버가 안 받은 줄은 휴대폰에 남긴다
    if(r.v.st==='many') toast('저장은 5,000개까지 할 수 있어요');
    S.s('svsBase',sv); if(!_ssSame(m,now)){ _ssApply(m); _ssPaint(now,m); } if(r.v.st==='ok'&&!_ssSame(m,sv)) _ssAgain=true;
  }finally{ _ssBusy=false; if(_ssAgain) _ssSoon(); }
}
function _ssSoon(){ clearTimeout(_ssTm); _ssTm=setTimeout(_ssSync,900); }
function _ssPaint(a,b){ try{ const ch=k=>!a[k]!==!b[k], ks=Object.keys(Object.assign({},a,b)).filter(ch); ks.filter(k=>k[0]==='p').forEach(k=>_refreshBookmarkBtns(k.slice(2).split(':')[0])); ks.filter(k=>k[0]==='h'&&b[k]).forEach(k=>_postGone(k.slice(2)));
  _profSavedSync(); if(!document.querySelector('.overlay.on')) refreshHomeMapPins(true); }catch(e){} }
{ const f=S.s; S.s=(k,v)=>{ const r=f(k,v); if(!_ssOff&&_SS_K.includes(k)&&_svOn()) _ssSoon(); return r; }; }
{ const f=_auSwap; window._auSwap=k=>{ clearTimeout(_ssTm); _ssOff=true; let r; try{ r=f(k); }finally{ _ssOff=false; } if(r){ _pmN={}; _pmWait=new Map(); } return r; }; }

// ── 몇 명이 저장했나 ──
async function _ssCounts(){ if(!_svOn()||!_sv.length) return; const who=_svUid(), ids=_sv.map(p=>p.id), out={};
  for(let i=0;i<ids.length;i+=500){ const r=await _svRpc('save_counts',{p_ids:ids.slice(i,i+500)}); if(!r.ok||!r.v||!_svOn()||_svUid()!==who) return; Object.assign(out,r.v); }   // 서버는 한 번에 500개까지 센다
  const asked=new Set(ids); _sv.forEach(p=>{ if(!asked.has(p.id)) return; const n=+out[p.id]||0; if((p.saves||0)!==n){ p.saves=n; try{ _refreshBookmarkBtns(p.id); }catch(e){} } }); }
{ const f=_svLoad; window._svLoad=()=>{ _ssSync(); const old={}; _sv.forEach(p=>old[p.id]=p.saves); return f().then(ch=>{ _sv.forEach(p=>{ if(p.saves===undefined) p.saves=old[p.id]||0; }); _ssCounts(); return ch; }); }; }
let _pmN={}, _pmWait=new Map(), _pmTm=0;   // 장소 핀마크 수(다른 사람) — 화면에 나온 장소만 모아서 한 번에 묻는다. 5분 동안 다시 묻지 않는다
const _pmKey=q=>`${q.id||''}|${_nmKey(q.name)}|${(+q.lat).toFixed(4)},${(+q.lng).toFixed(4)}`;
function _pmOf(g){ if(!_svOn()||!g||!_validLatLng(g.lat,g.lng)||!g.name) return 0; const q={id:_hotPlaceId(g)||null,name:g.name,lat:+g.lat,lng:+g.lng}, k=_pmKey(q), o=_pmN[k];
  if(!o||Date.now()-o.t>3e5){ const w=_pmWait.get(k)||{q,keys:new Set()}; if(g.key) w.keys.add(g.key); _pmWait.set(k,w); clearTimeout(_pmTm); _pmTm=setTimeout(_pmAsk,250); } return o?o.n:0; }
async function _pmAsk(){ const l=[..._pmWait.entries()].slice(0,100); if(!l.length||!_svOn()) return; l.forEach(([k])=>{ _pmWait.delete(k); _pmN[k]={n:(_pmN[k]||{}).n||0,t:Date.now()}; });
  const r=await _svRpc('pin_counts',{p_q:l.map(([,w])=>w.q)}); if(!r.ok||!Array.isArray(r.v)){ l.forEach(([k])=>{ if(_pmN[k]) _pmN[k].t=0; }); return; }
  l.forEach(([k,w],i)=>{ if(!_pmN[k]) return; const n=+r.v[i]||0, d=n-_pmN[k].n; _pmN[k].n=n; if(!d) return; w.keys.forEach(x=>{ if(_hotPlaceCache[x]) _bunRefresh(x); });
    document.querySelectorAll('.ih').forEach(h=>{ const b=h.querySelector('.ih-pm'), nm=h.querySelector('.ih-name b'), c=_ihData[h.id]; if(b&&nm&&_nmKey(nm.textContent)===_nmKey(w.q.name)&&(!c||!c.nav||dist(c.nav.lat,c.nav.lng,w.q.lat,w.q.lng)<=150)){ b.dataset.n=(+b.dataset.n||0)+d; _ihPmPaint(b,b.classList.contains('on')); } }); });
  if(_pmWait.size) _pmTm=setTimeout(_pmAsk,250); }
{ const f=_groupStats; window._groupStats=g=>{ if(!_svOn()) return f(g); const ps=g.posts||[], o=f(Object.assign({},g,{posts:ps.filter(p=>!_isUuid(p.id))})); return {likes:ps.reduce((s,p)=>s+(p.likes||0),0), saves:o.saves+_pmOf(g), shares:o.shares}; }; }
