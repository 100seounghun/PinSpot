// 카카오가 준 장소 이름·주소·자리를 어디에도 저장하지 않는다(1-2, 로그인·서버 대화) — 시험용 주소에만 들어간다.
//  · 저장하는 것 = 장소 번호뿐(kp:1 줄). 이름·정확한 자리는 이 파일의 메모리(_KP)에만 있고 앱을 닫으면 사라진다. 다시 열면 서버 함수 place가 카카오에 물어 건네준다.
//  · 다시 찾는 열쇠(사람이 친 말, 또는 가게 종류 + 그때 자리)는 서버에만, 누구 것인지 없이 둔다(server/sql/024_kplace.sql).
//  · 우리 목록(직접 고른 명소 TOUR100)에 있는 곳은 우리 이름·자리를 적는다(own:1).
//  · 이미 저장돼 있던 줄(이름이 적힌 것)은 그대로 둔다.
//  화면 코드는 예전 그대로 S.g/S.s를 쓴다 — 꺼낼 때 이름을 채우고(_kpH), 넣을 때 뺀다(_kpPack). 장소를 휴대폰에 새로 저장하는 기능을 만들면 _KP_KEYS에 그 이름을 더한다.
const _KP={}, _kpNone={}, _kpKeys={}, _kpWord={}, _kpHas=new Set(), _kpPut={};
const _KP_KEYS=['posts','checkins','savedPlaces','myPlaces','recentSearch'], _kpOn=()=>typeof _svOn==='function'&&_svOn();
const _r2=x=>Math.round(x*100)/100, _r3=x=>Math.round(x*1000)/1000, _r4=x=>Math.round(x*1e4)/1e4, _kpNm=s=>String(s||'').replace(/\s+/g,'').toLowerCase();

// ── 카카오 찾기 결과를 지나가며 본다: 이름은 메모리에, 무슨 말·어느 자리에서 나왔는지는 열쇠 후보로 ──
const _kpTyped=new Set(['아파트','공원']);   // 사람이 친 말(앱이 스스로 묻는 두 낱말 포함). 카카오가 준 이름·주소로 앱이 다시 묻는 것은 열쇠로 쓰지 않는다
document.addEventListener('input',e=>{ const t=e.target; if(t&&/^(srchInp|ckSearchInp|lpSearchInp|mlocInp)$/.test(t.id)&&t.value.trim()){ _kpTyped.add(t.value.trim()); if(_kpTyped.size>400) _kpTyped.delete([..._kpTyped][2]); } },true);
const _kpIsTyped=q=>{ const n=_kpNm(q); if(!n) return false; for(const t of _kpTyped){ const k=_kpNm(t); if(k.startsWith(n)||n===k+'역') return true; } return false; };
function _kpSee(kind,q,o,d){ if(!Array.isArray(d)||!d.length) return;
  const L=o&&o.location, la=L&&L.getLat?L.getLat():LOC&&LOC.lat, lo=L&&L.getLng?L.getLng():LOC&&LOC.lng, r=+(o&&o.radius)||0, ok=la>33&&la<39&&lo>124&&lo<132, typed=kind==='categorySearch'||_kpIsTyped(q);
  d.forEach(p=>{ if(!p||!p.id) return; const id=String(p.id); _KP[id]={n:p.place_name||'',la:+p.y,lo:+p.x,c:p.category_name||'',g:p.category_group_code||'',a:p.road_address_name||p.address_name||''}; delete _kpNone[id];
    if(!ok) return; if(!typed){ _kpWord[id]={q:String(q).slice(0,60),la:_r2(la),lo:_r2(lo),r:0}; return; }
    const l=_kpKeys[id]||(_kpKeys[id]=[]), k=kind==='categorySearch'?{cat:q,la:_r4(la),lo:_r4(lo),r:Math.max(r,100)+30}:{q:String(q).trim().slice(0,60),la:r?_r3(la):_r2(la),lo:r?_r3(lo):_r2(lo),r:r?Math.min(20000,r+150):0};
    if(!l.some(x=>x.q===k.q&&x.cat===k.cat)) l[k.cat?'unshift':'push'](k); if(l.length>4) l.length=4; }); }
_whenKakao(()=>{ const V=kakao.maps.services, O=V.Places; if(O._kp) return;   // 찾기 함수가 물건마다 따로 붙어 있어서 만들 때 감싼다
  const W=function(...a){ const x=new O(...a); ['keywordSearch','categorySearch'].forEach(n=>{ const f=x[n]; x[n]=function(q,cb,o){ return f.call(x,q,function(d){ try{ _kpSee(n,q,o,d); }catch(e){} return cb.apply(this,arguments); },o); }; }); return x; }; W._kp=1; V.Places=W; });

// ── 서버에 묻기 ──
async function _kpCall(b){ let t; try{ const r=await Promise.race([SB().functions.invoke('place',{body:b}),new Promise(z=>{ t=setTimeout(()=>z({error:1}),7000); })]); return r.error?null:r.data; }catch(e){ return null; }finally{ clearTimeout(t); } }
// 이름 받기: 모르는 번호만 40곳씩 한꺼번에. 없다고 답한 번호는 10분 동안 다시 묻지 않는다
const _kpBusy=new Map();
const _kpAcct=()=>{ try{ const a=_auAcct(); return !!(a&&!a.practice); }catch(e){ return false; } };   // 앱이 내 정보를 다 읽기 전에도 물을 수 있게
function _kpFill(ids){ if(!_kpAcct()) return Promise.resolve(); const now=Date.now(), want=[...new Set(ids.filter(Boolean).map(String))].filter(i=>!_KP[i]&&!(now-(_kpNone[i]||0)<6e5)), need=want.filter(i=>!_kpBusy.has(i));
  for(let i=0;i<need.length;i+=40){ const c=need.slice(i,i+40), p=_kpCall({ids:c}).then(r=>{ if(r){ Object.assign(_KP,r.names||{}); (r.none||[]).forEach(x=>_kpNone[x]=Date.now()); } }).finally(()=>c.forEach(x=>_kpBusy.delete(x))); c.forEach(x=>_kpBusy.set(x,p)); }
  return Promise.all([...new Set(want.map(i=>_kpBusy.get(i)).filter(Boolean))]); }
// 열쇠 두기: true = 서버에 열쇠가 있다, false = 어떤 말로도 다시 안 나온다, null = 지금 못 물었다
function _kpKeep(id,o){ id=String(id||''); if(!/^\d{1,20}$/.test(id)) return Promise.resolve(false); if(_kpHas.has(id)) return Promise.resolve(true); if(_kpPut[id]) return _kpPut[id];
  return _kpPut[id]=(async()=>{ const h=await _svRpc('kp_has',{p_ids:[id]}); if(h.ok&&(h.v||[]).includes(id)){ _kpHas.add(id); return true; }
    const K=_KP[id]||{}, l=(_kpKeys[id]||[]).slice(), home=/주거시설/.test(K.c||'');
    if(LOC&&K.la&&dist(LOC.lat,LOC.lng,K.la,K.lo)<1000) [...new Set((home?['아파트']:[]).concat((K.c||'').split('>').reverse().map(s=>s.split(',')[0].trim())))].filter(s=>s.length>1).slice(0,3).forEach(q=>l.push({q,la:_r3(LOC.lat),lo:_r3(LOC.lng),r:1200}));   // 친 말이 없으면 카카오의 가게 종류 낱말로(이름이 아니다)
    if(_kpWord[id]) l.push(_kpWord[id]); else if(o&&o.name&&_validLatLng(o.lat,o.lng)) l.push({q:String(o.name).slice(0,60),la:_r2(+o.lat),lo:_r2(+o.lng),r:0});   // 마지막: 검색창에서 고른 낱말
    let net=false; for(const k of l){ const r=await _kpCall({put:{id,home,...k}}); if(r&&r.ok){ _kpHas.add(id); return true; } if(!r) net=true; } return net?null:false; })().finally(()=>{ delete _kpPut[id]; }); }

// ── 꺼낼 때 채우고, 넣을 때 뺀다 ──
const KP_GONE='지금은 없는 곳';
function _kpOwn(o){ const e=_t100Of({name:o.name||o.place,lat:o.lat,lng:o.lng}); return e&&_kpNm(e.n)===_kpNm(o.name||o.place)?{name:e.n,lat:e.lat,lng:e.lng}:null; }
function _kpH(o){ if(!o||!o.kp) return o; const h=_KP[String(o.placeId)], f='place' in o?'place':'name', n=h?h.n:_kpNone[String(o.placeId)]?KP_GONE:_kpWait?'\u00a0':f==='name'?'이름을 불러오는 중':null;
  const r=Object.assign({},o,{[f]:n,lat:h?h.la:o.la0==null?null:o.la0,lng:h?h.lo:o.lo0==null?null:o.lo0}); if('label' in o) r.label=n; if('cat' in o&&h) r.cat=_KP_G[h.g]||(h.c||'').split('>').pop().trim()||null; return r; }
const _KP_G={MT1:'대형마트',CS2:'편의점',PS3:'어린이집,유치원',SC4:'학교',AC5:'학원',PK6:'주차장',OL7:'주유소,충전소',SW8:'지하철역',BK9:'은행',CT1:'문화시설',AG2:'중개업소',PO3:'공공기관',AT4:'관광명소',AD5:'숙박',FD6:'음식점',CE7:'카페',HP8:'병원',PM9:'약국'};
function _kpStrip(o){ const r=Object.assign({},o,{kp:1}); if(r.la0===undefined){ const near=LOC&&_gpsReal&&_validLatLng(o.lat,o.lng)&&dist(LOC.lat,LOC.lng,+o.lat,+o.lng)<1000; r.la0=near?_r2(LOC.lat):null; r.lo0=near?_r2(LOC.lng):null; }
  delete r.w; ['lat','lng','address','url','sub','dist','region'].forEach(k=>delete r[k]); ['place','name','label','cat'].forEach(k=>{ if(k in r) r[k]=null; }); return r; }
// l = 넣으려는 줄들, old = 지금 저장돼 있는 줄들(이름이 적힌 채 있던 줄은 그대로)
function _kpPack(l,old,raw){ if(!Array.isArray(l)) return l; const was=new Map((old||[]).filter(o=>o&&o.placeId&&!o.kp&&!o.w).map(o=>[o.id||o.label,o]));
  return l.map(o=>{ if(!o||!o.placeId||o._demo) return o; if(o.kp) return _kpStrip(o); if(o.own||raw&&!o.w||!_kpOn()||!/^\d{1,20}$/.test(o.placeId)) return o;
    const z=was.get(o.id||o.label); if(z&&String(z.placeId)===String(o.placeId)) return o;
    const m=_kpOwn(o); if(m) return Object.assign({},o,{own:1,lat:m.lat,lng:m.lng},'place' in o?{place:m.name}:{name:m.name},'label' in o?{label:m.name}:{});
    if(_kpHas.has(String(o.placeId))) return _kpStrip(o); _kpLater(o); return Object.assign({},o,{w:1}); }); }   // w: 열쇠를 서버에 두는 중(곧 이름이 빠진다)
let _kpTm=0; function _kpLater(o){ setTimeout(()=>_kpKeep(o.placeId,{name:o.name||o.place,lat:o.lat,lng:o.lng}).then(k=>{ if(k){ clearTimeout(_kpTm); _kpTm=setTimeout(_kpResave,50); } }),0); }
function _kpResave(){ _KP_KEYS.forEach(k=>{ const v=S.g(k,[]); if(Array.isArray(v)&&v.some(o=>o&&o.w&&_kpHas.has(String(o.placeId)))) S.s(k,v); }); }
let _kpRaw=false;   // 사람을 바꿔 넣을 때: 이미 저장돼 있던 줄은 그대로
{ const g=S.g, s=S.s; S.g=(k,d)=>{ const v=g(k,d); return _KP_KEYS.includes(k)&&Array.isArray(v)&&v.some(o=>o&&o.kp)?v.map(_kpH):v; };
  S.s=(k,v)=>{ if(_KP_KEYS.includes(k)) v=_kpPack(v,g(k,[]),_kpRaw||typeof _ssOff!=='undefined'&&_ssOff);
    else if(k==='box'&&v) v=Object.fromEntries(Object.entries(v).map(([i,b])=>[i,Object.assign({},b,{ck:_kpPack(b.ck,null,true),d:Object.fromEntries(Object.entries(b.d||{}).map(([n,x])=>[n,_KP_KEYS.includes(n)?_kpPack(x,null,true):x]))})]));
    return s(k,v); }; }
{ const f=_auSwap; window._auSwap=k=>{ _kpRaw=true; try{ return f(k); }finally{ _kpRaw=false; } }; }
// 휴대폰에 번호만 적힌 곳들(체크인·핀마크·내 명소·최근 검색·올리는 중인 글)의 이름을 미리 받는다
const _kpLocalIds=()=>_KP_KEYS.flatMap(k=>{ try{ return JSON.parse(localStorage.getItem('ps_'+k)||'[]').filter(o=>o&&o.kp).map(o=>o.placeId); }catch(e){ return []; } });
// 보낼 때: 서버에 적을 장소 칸. null = 지금 못 보낸다(나중에 다시), false = 다시 찾을 수 없는 곳
async function _kpBody(o){ if(!o.placeId) return {lat:o.lat,lng:o.lng,place:o.place||null,place_id:null}; if(o.own) return {lat:o.lat,lng:o.lng,place:o.place,place_id:o.placeId,own:true};
  const m=o.kp?null:_kpOwn(o); if(m) return {lat:m.lat,lng:m.lng,place:m.name,place_id:o.placeId,own:true};
  const k=await _kpKeep(o.placeId,{name:o.place,lat:o.lat,lng:o.lng}); if(!k) return k; const s=_kpStrip(o); return {lat:s.la0,lng:s.lo0,place:null,place_id:String(o.placeId)}; }
// 서버에서 온 줄(번호만 있으면 kp)
const _kpRow=(r,f)=>{ const kp=r.place_id&&!r.place; return {[f]:r.place||null,placeId:r.place_id||null,...(kp?{kp:1,la0:r.lat==null?null:+r.lat,lo0:r.lng==null?null:+r.lng}:{lat:+r.lat,lng:+r.lng,...(r.place_id?{own:1}:{})})}; };
// 글·화면이 켜지자마자(지도와 위치를 기다리는 동안) 미리 묻는다 — 첫 화면에 이름이 같이 나오게
let _kpBoot=Promise.resolve(), _kpWait=true;   // 첫 화면: 글은 바로 나오고 이름 자리만 비어 있다가 그 자리에 채워진다(카드가 움직이지 않는다)
function _kpPaint(){ _sv.forEach(p=>{ if(p.kp) Object.assign(p,_kpH(p)); }); const by=new Map(S.posts().filter(p=>p.kp).map(p=>['pc-'+p.id,p])); if(!by.size) return;
  const mv=new Set(); document.querySelectorAll('[id^="pc-"]').forEach(c=>{ const p=by.get(c.id), o=p&&c.querySelector('.pc-sub'), n=o&&mkCard(p).querySelector('.pc-sub'); if(n&&n.textContent!==o.textContent) o.replaceWith(n);
    // 지도가 따라갈 자리도 정확한 자리로(1-2 지인 '핀 위치하고 지도가 살짝 안 맞아' — 이름과 핀만 바뀌고 카드에는 1km쯤 뭉갠 자리가 남아 지도가 엉뚱한 곳을 비췄다). 묶음 안 글은 묶음이 대표라 자리를 안 단다
    if(p&&_validLatLng(p.lat,p.lng)&&(c.dataset.lat||!c.closest('.hp-cards'))&&(+c.dataset.lat!==+p.lat||+c.dataset.lng!==+p.lng)){ c.dataset.lat=p.lat; c.dataset.lng=p.lng; c.dataset.pid=p.id; mv.add(p.id); } });
  if(mv.size) _kpMoved(mv,by); else try{ refreshHomeMapPins(true); }catch(e){} }
// 자리가 바뀐 글을 지금 지도가 비추고 있으면 그 자리로 옮긴다(홈·검색·두 프로필)
function _kpMoved(mv,by){
  try{ const h=_homeActive; if(h&&h.p&&mv.has(h.p.id)&&homeMapObj){ const p=by.get('pc-'+h.p.id); _homeActiveKey=null; if(typeof _meHold!=='undefined'&&_meHold){ h.p=p; refreshHomeMapPins(true); } else _setHomeActive(Object.assign({},h,{p}),true); } else refreshHomeMapPins(true); }catch(e){}
  try{ if(_srchRegion&&srchMapObj){ _srchRegionPin=null; _srchRegionFollow(); } }catch(e){}
  try{ ['me','other'].forEach(k=>{ const c=_pvC(k); if(c&&_pvMap(c)&&_pvOpenNow(c)) pvInitMap(k,true); }); }catch(e){} }
{ const f=_dongName; window._dongName=(la,lo,cb)=>la==null||lo==null?cb&&cb(''):f(la,lo,cb); }
setTimeout(()=>{ try{ const c=S.g('svCache',null); _kpBoot=_kpFill(_kpLocalIds().concat(((c&&c.rows)||[]).filter(r=>r.place_id&&!r.place).map(r=>r.place_id))); _kpBoot.finally(()=>{ _kpWait=false; try{ _kpPaint(); }catch(e){} }); }catch(e){ _kpWait=false; } },0);
