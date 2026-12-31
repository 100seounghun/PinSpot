// 프로필 사진을 서버로(12-31, 로그인·서버 대화) — 시험용 주소에만 들어간다. 막는 일은 서버가 한다(server/sql/013_avatar.sql).
//  · 내 사진: 가입·프로필 편집의 [저장]에서 서버가 받은 뒤에 바뀐다. 서버에 있는 것이 진짜라 다른 휴대폰에서 로그인해도 따라온다. 서버를 붙이기 전에 이 휴대폰에만 넣어 둔 사진은 한 번 올린다.
//  · 남의 사진: 화면에 사람이 그려질 때(avHtml·setAvatar) 모아서 한 번에 묻고, 받으면 그 자리의 그림만 바꾼다. 받은 사진은 휴대폰에 넣어 두어(200명까지) 바뀐 것만 다시 받는다.
//  · 못 보는 사람(차단·멈춘 계정)은 서버가 답에서 빼므로 넣어 둔 사진도 버린다.
//  · S 'acctPic' = 내 사진, 'acctPicV' = 서버에 있는 내 사진의 번호(0 = 서버에 없음, 없음 = 아직 서버와 맞춰 본 적 없음), 'acctPicUp' = 올리지 못해 기다리는 중
_AU_MINE.push('acctPicV','acctPicUp');
let _av={}, _avAsk=new Map(), _avTm=0, _avAt={}, _avGen=0, _avMyGen=0, _avKeepTm=0;   // _av {사람:{v,img}} · _avAt {사람: 물어본 시각}
const _avOk=s=>typeof s==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(s), _avSrc=i=>'data:image/jpeg;base64,'+i;
// 받은 사진 넣어 두기: 한 덩어리로 IndexedDB에(주인이 바뀌면 버린다)
const _avDb=()=>new Promise((a,z)=>{ const r=indexedDB.open('TEST_ps_av',1); r.onupgradeneeded=()=>r.result.createObjectStore('a'); r.onsuccess=()=>a(r.result); r.onerror=z; });
const _avTx=async(m,f)=>{ const d=await _avDb(); try{ return await new Promise((a,z)=>{ const t=d.transaction('a',m), q=f(t.objectStore('a')); t.oncomplete=()=>a(q.result); t.onerror=t.onabort=z; }); }finally{ d.close(); } };
function _avKeep(){ clearTimeout(_avKeepTm); _avKeepTm=setTimeout(()=>{ if(!_svOn()) return; const l=Object.entries(_av).sort((a,b)=>(_avAt[b[0]]||0)-(_avAt[a[0]]||0)).slice(0,200); _avTx('readwrite',s=>s.put({who:_svUid(),l:Object.fromEntries(l)},'all')).catch(()=>{}); },1500); }
const _avDrop=()=>{ _av={}; _avAt={}; _avAsk=new Map(); _avGen++; clearTimeout(_avKeepTm); _avTx('readwrite',s=>s.clear()).catch(()=>{}); };
const _avReady=_avTx('readonly',s=>s.get('all')).then(x=>{ if(x&&_svUid()===x.who){ Object.entries(x.l).forEach(([u,o])=>{ if(!_av[u]&&_avOk(o.img)){ _av[u]=o; _avPut(u); } }); } }).catch(()=>{});

// ── 그리기 ──
const _avWho=u=>_isUuid(u)&&!_fwMe(u)&&_svOn();
{ const f=avHtml; window.avHtml=(u,n,col,sz)=>{ const me=ME&&u===ME.id||_fwMe(u); if(me) return f(ME.id,n,col,sz).replace('<div ','<div data-av="me" ');
  if(!_avWho(u)) return f(u,n,col,sz); _avWant(u); const h=f(u,n,col,sz).replace('<div ',()=>`<div data-av="${u}" data-ini="${esc(ini(n))}" `); return _av[u]?h.replace(/ class="av (\w+)[^"]*">[^<]*</,` class="av $1 has-pic"><img src="${_avSrc(_av[u].img)}" alt=""><`):h; }; }
{ const f=setAvatar; window.setAvatar=(el,user,sz)=>{ if(user&&_fwMe(user.id||user.uid)) user=ME; f(el,user,sz); if(!el||!user) return; const u=user.id||user.uid; delete el.dataset.av; delete el.dataset.ini; if(user===ME||ME&&u===ME.id){ el.dataset.av='me'; return; }
  if(!_avWho(u)) return; el.dataset.av=u; el.dataset.ini=ini(user.name||user.uname); _avWant(u); if(_av[u]) _avOne(el,_avSrc(_av[u].img)); }; }
function _avOne(el,src,ch){ if(src){ const i=el.querySelector('img'); if(i){ if(i.getAttribute('src')!==src) i.src=src; } else { el.innerHTML=''; const m=new Image(); m.alt=''; m.src=src; el.appendChild(m); } el.classList.add('has-pic'); }
  else if(el.classList.contains('has-pic')){ el.classList.remove('has-pic'); el.textContent=ch||'?'; } }
// 화면 어디에 있든 그 사람 그림만 바꾼다(맡겨 둔 목록 안의 카드까지)
function _avPut(u){ const src=u==='me'?ME&&ME.pic:_av[u]&&_avSrc(_av[u].img); [document,...(typeof _keeps==='undefined'?[]:_keeps)].forEach(r=>r.querySelectorAll(`[data-av="${u}"]`).forEach(e=>_avOne(e,src,u==='me'?ini(ME.name):e.dataset.ini))); }

// ── 남의 사진 받기: 5분 안에는 다시 묻지 않는다 ──
function _avWant(u){ if(_avAsk.has(u)||Date.now()-(_avAt[u]||0)<3e5) return; _avAsk.set(u,1); clearTimeout(_avTm); _avTm=setTimeout(_avGet,200); }
async function _avGet(){ await _avReady; if(!_svOn()) return; const l=[..._avAsk.keys()].slice(0,60), g=_avGen, t=Date.now(); if(!l.length) return; l.forEach(u=>{ _avAsk.delete(u); _avAt[u]=t; });
  const r=await _svRpc('avatars',{p_q:Object.fromEntries(l.map(u=>[u,_av[u]?String(_av[u].v):'0']))}); if(g!==_avGen) return;
  if(!r.ok||!Array.isArray(r.v)){ l.forEach(u=>_avAt[u]=t-27e4); return; }   // 못 물었으면 30초 뒤에 다시
  const got=new Map(r.v.map(x=>[x.uid,x])); let ch=false;
  l.forEach(u=>{ const x=got.get(u); if(!x){ if(_av[u]){ delete _av[u]; _avPut(u); ch=true; } } else if(_avOk(x.img)){ _av[u]={v:x.v,img:x.img}; _avPut(u); ch=true; } });
  if(ch) _avKeep(); if(_avAsk.size){ clearTimeout(_avTm); _avTm=setTimeout(_avGet,200); } }
{ const f=blockUser; window.blockUser=async(u,n)=>{ await f(u,n); if(_isUuid(u)&&isBlocked(u)&&_av[u]){ delete _av[u]; _avKeep(); } delete _avAt[u]; }; }

// ── 내 사진 ──
const _avB64=p=>p?String(p).split(',')[1]||'':null;
function _avMine(pic,v){ S.s('acctPic',pic); S.s('acctPicV',v); S.s('acctPicUp',null); if(!ME) return; ME.pic=pic; S.s('me',ME); const a=_auAcct(); if(a){ a.pic=pic; S.s('acct',a); } _avPut('me'); }
async function _avSend(pic){ if(pic&&!/^data:image\/jpeg/.test(pic)) pic=await new Promise(a=>{ const m=new Image(); m.onload=()=>{ const c=document.createElement('canvas'); c.width=c.height=200; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,200,200); x.drawImage(m,0,0,200,200); a(c.toDataURL('image/jpeg',.8)); }; m.onerror=()=>a(null); m.src=pic; });
  return {pic,r:await _svRpc('set_avatar',{p_img:_avB64(pic)})}; }
let _avBusy=false;
async function _avSync(){   // 앱을 열 때와 새로 받을 때: 서버 것에 맞춘다
  if(!_svOn()||_avBusy) return; _avBusy=true; const who=_svUid(), g=_avGen+_avMyGen, same=()=>_svOn()&&_svUid()===who&&g===_avGen+_avMyGen;
  try{ const v=S.g('acctPicV',null), pic=ME.pic||null, up=S.g('acctPicUp',null);
    const r=await _svRpc('avatars',{p_q:{[who]:String(pic&&v||0)}}); if(!r.ok||!Array.isArray(r.v)||!same()||(ME.pic||null)!==pic) return; const x=r.v[0];
    if(pic&&(up||v===null&&!x)){ const s=await _avSend(pic); if(!same()) return; if(s.r.ok&&s.r.v>0) _avMine(s.pic,s.r.v); else if(s.r.ok) S.s('acctPicUp',null); return; }   // 가입할 때 못 올렸거나, 서버를 붙이기 전에 넣은 사진
    if(!x){ if(v!==0||pic) _avMine(null,0); } else if(_avOk(x.img)) _avMine(_avSrc(x.img),x.v);
  }finally{ _avBusy=false; } }
{ const f=_svLoad; window._svLoad=()=>{ _avSync(); return f(); }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r) _avDrop(); return r; }; }
{ const f=_auWipe; window._auWipe=()=>{ _avDrop(); return f(); }; }
// 가입할 때 고른 사진: 가입을 마친 뒤 올린다(실패해도 가입은 그대로, 다음에 저절로 다시)
{ const f=_auFinish; window._auFinish=(a,again)=>{ const pic=!again&&!a.practice&&a.pic; const r=f(a,again); if(pic){ S.s('acctPicUp',1); } return r; }; }
// 프로필 편집의 [저장]: 닉네임·이름·소개를 서버가 받은 뒤 사진도 보낸다. 사진을 못 보냈으면 창을 닫지 않고 알린다
{ const f=saveProf; let busy=false; window.saveProf=async()=>{ if(!_svOn()||(_epPic||null)===(ME.pic||null)) return f(); if(busy) return; busy=true;
  const pic=_epPic||null, mo=document.getElementById('mo-editprof');
  try{ const n=document.getElementById('epName').value, bad=_auNickBad(n)||_auRealBad(document.getElementById('epReal').value); if(bad) return toast(bad);
    if(_auN(n)!==ME.name){ const k=await _svRpc('nick_state',{p_nick:_auN(n)}); if(!k.ok) return _svBad(); if(k.v!=='ok') return toast(k.v==='taken'?'이미 다른 사람이 쓰는 닉네임이에요':'쓸 수 없는 닉네임이에요'); }   // 닉네임이 안 되는데 사진만 바뀌지 않게
    _avMyGen++; const s=await _avSend(pic); if(!mo.classList.contains('on')&&!s.r.ok) return;
    if(!s.r.ok) return toast('사진을 올리지 못했어요. 다시 눌러 주세요'); if(s.r.v<0) return toast(s.r.v===-2?'오늘은 사진을 너무 많이 바꿨어요. 내일 다시 바꿀 수 있어요':'쓸 수 없는 사진이에요. 다른 사진을 골라 주세요');
    _avMine(s.pic,s.r.v); _epPic=s.pic; await f(); }finally{ busy=false; } }; }
