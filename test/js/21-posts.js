// 글·사진·하트·댓글을 서버로(12-28, 로그인·서버 대화) — 시험용 주소에만 들어간다. 규칙과 막는 일은 서버가 한다(server/sql/003_posts.sql).
//  · 서버에서 받은 글은 메모리(_sv)에 두고 S.posts()가 휴대폰 글(데모·올리는 중인 글)과 합쳐 돌려준다 — 화면 코드는 그대로 쓴다. 휴대폰 저장소의 'posts'에는 넣지 않는다.
//  · 새 글: 먼저 휴대폰에 적고(p._up) 뒤에서 올린다. 끊기면 '아직 못 올렸어요 · 다시 올리기'로 남고, 인터넷이 돌아오면 저절로 다시 올린다. 번호를 휴대폰이 만들어 여러 번 보내도 글은 하나다.
//  · 서버를 붙이기 전에 쓴 글은 그 휴대폰에만 남는다(저절로 올리지 않는다).
let _sv=[], _svUrl={}, _svAt=0, _svBusy=null;
const _svOn=()=>{ const a=_auAcct(); return !!(a && !a.practice && ME); }, _svUid=()=>(_auAcct()||{}).uid;
const _isUuid=s=>/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(String(s||''));
const _svK=(u,id,rev,i)=>`${u}/${id}/${rev?`r${rev}-`:''}${i}.jpg`;   // 사진 이름: 고친 사진은 번호가 붙는다
const _svCol=u=>'c'+(parseInt(String(u).slice(0,6),16)%8);
async function _svRpc(f,a){ try{ const r=await SB().rpc(f,a); if(!r.error) return {ok:true,v:r.data}; return {ok:false, stop:!!(r.error.code && !/^(PGRST|08|5)/.test(r.error.code))}; }catch(e){ return {ok:false}; } }
const _svBad=()=>toast('서버에 연결하지 못했어요. 다시 눌러 주세요');

{ const g=S.posts, v=S.visiblePosts, st=S.setPosts;
  S.posts=()=>_sv.length?_sv.concat(g()):g();
  S.visiblePosts=()=>{ if(!_sv.length) return v(); const b=new Set(S.g('blocked',[])), h=new Set(S.g('hidePosts',[])); return _sv.filter(p=>!b.has(p.uid)&&!h.has(p.id)).concat(v()); };
  S.setPosts=l=>{ _sv=l.filter(p=>p._sv);
    _sv.forEach(p=>{ if(p.uid===ME.id && p._h && !p.here){ p._h=false; _svRpc('edit_post',{p_id:p.id,p_txt:null,p_here_off:true}); } });   // 체크인을 지우면 그 글의 체크인 표시도
    return st(l.filter(p=>!p._sv)); }; }

// ── 받기 ──
function _svMap(r){ const mine=x=>x.me?{uid:ME.id,uname:ME.name,col:ME.col}:{uid:x.uid,uname:x.nick,col:_svCol(x.uid)};
  return _kpH(Object.assign(mine(r),{id:r.id,txt:r.txt,imgs:Array.from({length:r.n},(_,i)=>(_svUrl[_svK(r.uid,r.id,r.rev,i)]||{}).u).filter(Boolean),kind:r.kind,tcard:r.tcard||undefined,ir:r.ir||undefined,
    ..._kpRow(r,'place'),_locLabel:r.area||undefined,here:r.here,_h:r.here,ckOff:r.me&&!r.here&&r.kind==='moment'?1:undefined,vis:r.vis&&r.vis!=='all'?r.vis:undefined,withIds:(r.with||[]).length?r.with:undefined,
    ts:r.ts,editedAt:r.edited||undefined,likes:r.likes,likedBy:r.liked?[ME.id]:[],cmts:(r.cmts||[]).map(c=>Object.assign(mine(c),{id:c.id,txt:c.txt,ts:c.ts})),views:0,_sv:1,_rev:r.rev||0,_n:r.n,_sfz:r.fz==null?undefined:r.fz})); }
const _svPids=rows=>rows.filter(r=>r.place_id&&!r.place).map(r=>r.place_id), _svSeen=p=>!p.kp||_KP[String(p.placeId)]||_validLatLng(p.lat,p.lng);
async function _svUrls(rows){   // 닫힌 창고라 6시간짜리 주소를 받아 쓴다. 볼 수 없는 사진은 서버가 주소를 안 준다
  const now=Date.now(), need=[]; rows.forEach(r=>{ for(let i=0;i<r.n;i++){ const k=_svK(r.uid,r.id,r.rev,i), o=_svUrl[k]; if(!o||o.t<now+36e5) need.push(k); } });
  for(let i=0;i<need.length;i+=200){ const r=await SB().storage.from('posts').createSignedUrls(need.slice(i,i+200),21600); if(r.error) throw r.error; r.data.forEach(d=>{ if(d.signedUrl) _svUrl[d.path]={u:d.signedUrl,t:now+216e5}; else delete _svUrl[d.path]; }); }
}
const _svSig=l=>l.map(p=>[p.id,p.txt,p.likes,p.cmts.length,p.imgs.length,p.editedAt||0,p.kp?p.placeId:p.place||''].join('|')).join('\n');
function _svLoad(){
  if(!_svOn()) return Promise.resolve(false); if(_svBusy) return _svBusy;
  const who=_svUid(), t0=Date.now();
  return _svBusy=(async()=>{ try{
    const r=await _svRpc('feed'); if(!r.ok||!Array.isArray(r.v)) return false; await Promise.all([_svUrls(r.v),_kpFill(_svPids(r.v))]); if(!_svOn()||_svUid()!==who) return false;
    const old=_svSig(_sv), n=r.v.map(_svMap); n.unshift(..._sv.filter(p=>p._new>t0 && !n.some(x=>x.id===p.id))); n.push(...await _mrKeep(n,r.v)); if(!_svOn()||_svUid()!==who) return false; _sv=n; _svAt=Date.now();   // 더 받아 둔 오래된 글(server/31-more.js)도 이어서 갖고 있는다
    S.s('svCache',{who,rows:r.v.slice(0,80),urls:Object.fromEntries(Object.entries(_svUrl).filter(([k])=>r.v.slice(0,80).some(x=>k.includes(x.id))))});   // 다음에 열 때 바로, 끊겼을 때도 보이게
    _kpPaint(); return _svSig(n)!==old;
  }catch(e){ return false; }finally{ _svBusy=null; } })();
}
// 받은 것이 달라졌을 때: 맨 위를 보고 있을 때만 다시 그린다(읽던 글이 튀지 않게)
function _svPaint(){ try{ if(document.querySelector('.overlay.on')||CURTAB==='post') return; const h=document.getElementById('s-home'); if(!_homeSub && (!h||h.scrollTop<200)) renderFeed(); if(CURTAB==='profile'){ const s=document.getElementById('s-profile'), y=s.scrollTop; renderProfile(); s.scrollTop=y; } else renderProfile(); }catch(e){} }
const _svSync=()=>{ if(!_svOn()) return; _svPush(); _svLoad().then(ch=>{ if(ch) _svPaint(); }); };
function _svStart(){ if(!_svOn()) return; const c=S.g('svCache',null); if(!_sv.length && c && c.who===_svUid()){ try{ _svUrl=c.urls||{}; _sv=c.rows.map(_svMap); }catch(e){ _sv=[]; } } _svSync(); }
{ const f=_auFinish; window._auFinish=(...a)=>{ const r=f(...a); setTimeout(_svStart,0); return r; }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r){ _sv=[]; _svUrl={}; localStorage.removeItem('ps_svCache'); } return r; }; }
{ const f=_feedMixReroll; window._feedMixReroll=()=>{ f(); if(_svOn()) _svLoad().then(ch=>{ if(ch) _svPaint(); }); }; }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && Date.now()-_svAt>15000) _svSync(); });
window.addEventListener('focus',()=>{ if(Date.now()-_svAt>15000) _svSync(); }); window.addEventListener('online',_svSync);
setInterval(()=>{ if(!document.hidden && Date.now()-_svAt>55000) _svSync(); },60000);

// ── 올리기 ──
{ const f=_doPostNow; window._doPostNow=()=>{ if(!_svOn()) return f();
  const L=postLoc, fuzzy=!L||(L.name?_isAddrName(L.name):!!L.ck), id=crypto.randomUUID(), u=uid, t=toast; let first=true;   // 이름 없는 '내 위치'·주소 = 집일 수 있어 남에게는 동 이름까지만
  window.uid=()=>{ if(first){ first=false; return id; } return u(); }; window.toast=(m,...r)=>t(/올라갔어요/.test(m)?'올리고 있어요':m,...r);
  try{ f(); }finally{ window.uid=u; window.toast=t; }
  const ps=S.posts(), p=ps.find(x=>x.id===id); if(!p) return; p._up='wait'; p._fz=fuzzy; S.setPosts(ps); setTimeout(()=>_svLabel(id),200); _svPush(); }; }
const _svLocal=id=>S.posts().find(p=>p.id===id&&p._up);
function _svMark(id,st){ const ps=S.posts(), p=ps.find(x=>x.id===id&&x._up); if(!p) return; if(p._up!==st){ p._up=st; S.setPosts(ps); } _svLabel(id); }
function _svLabel(id){ const p=S.posts().find(x=>x.id===id); document.querySelectorAll('[id="pc-'+id+'"] .pc-sub').forEach(s=>{ let e=s.querySelector('.sv-up'); if(!p||!p._up){ if(e) e.remove(); return; }
  if(!e){ e=document.createElement('span'); e.className='sv-up'; s.appendChild(e); }
  e.textContent=p._up==='wait'?'올리는 중':p._up==='stop'?'올리지 못한 글이에요':'아직 못 올렸어요 · 다시 올리기'; e.onclick=p._up==='fail'?ev=>{ ev.stopPropagation(); _svMark(id,'wait'); _svPush(); }:null; }); }
document.head.insertAdjacentHTML('beforeend','<style>.sv-up{font-weight:600;color:var(--text2)}.pc-sub>*+.sv-up{margin-left:8px}</style>');
{ const f=mkCard; window.mkCard=(p,o)=>{ const el=f(p,o); if(p._up) setTimeout(()=>_svLabel(p.id),0); return el; }; }
async function _svBlob(u){   // 사진에 숨은 위치 정보(EXIF)가 있거나 너무 크면 다시 그려서 보낸다
  const s=atob(u.split(',')[1]), b=new Uint8Array(s.length); for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i);
  if(/^data:image\/jpeg/.test(u) && b.length<15e5 && !s.slice(0,65536).includes('Exif')) return new Blob([b],{type:'image/jpeg'});
  const im=new Image(); await new Promise((a,z)=>{ im.onload=a; im.onerror=z; im.src=u; }); const k=Math.min(1,1350/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=im.width*k; c.height=im.height*k; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(im,0,0,c.width,c.height);
  return new Promise(r=>c.toBlob(r,'image/jpeg',.85)); }
let _svUping=false; const _svTold=new Set();
async function _svPush(){
  if(_svUping || !_svOn()) return; _svUping=true;
  const run=async()=>{ for(;;){ const p=S.posts().filter(x=>x._up==='wait'||x._up==='fail').filter(x=>x.uid===ME.id&&!run.done.has(x.id)).sort((a,b)=>a.ts-b.ts)[0]; if(!p||!_svOn()) return; run.done.add(p.id); await _svUp(p); } }; run.done=new Set();
  try{ await _imgReady; if(navigator.locks) await navigator.locks.request('pinspot-up',run); else await run(); }catch(e){} _svUping=false;
  if(S.posts().some(x=>x._up==='wait'&&x.uid===(ME&&ME.id)&&!run.done.has(x.id))) _svPush();
}
async function _svUp(p){
  const id=p.id, me=_svUid(), fail=stop=>{ _svMark(id,stop?'stop':'fail'); if(stop) toast('이 글은 서버가 받지 않았어요. 글은 이 휴대폰에 남아 있어요'); else if(!_svTold.has(id)){ _svTold.add(id); toast('아직 못 올렸어요. 인터넷이 이어지면 다시 올릴게요'); } }; _svMark(id,'wait');
  try{
    const im=_postImgs(p); if(im.length<(p.imgs||[]).length) return fail();
    const area=p._fz?await new Promise(r=>_dongName(p.lat,p.lng,r)):null;
    const at=await _kpBody(p); if(!at) return fail();   // 카카오 장소면 번호만(server/20b-kplace.js)
    const a=await _svRpc('add_post',{p:{id,kind:p.kind,txt:p.txt||'',...at,fuzzy:!!p._fz,area,here:!!p.here,vis:p.vis||'all',with:p.withIds||[],ir:p.ir||null,tcard:!!p.tcard,n:im.length}});
    if(!a.ok) return fail(a.stop); if(a.v==='many'){ toast('오늘은 글을 너무 많이 올렸어요. 내일 다시 올릴게요'); return fail(); } if(a.v!=='ok') return fail(true);
    for(let i=0;i<im.length;i++){ if(!_svLocal(id)) break; const r=await SB().storage.from('posts').upload(`${me}/${id}/${i}.jpg`,await _svBlob(im[i]),{contentType:'image/jpeg'}); if(r.error && !/exist|duplicate/i.test(r.error.message+r.error.error)) return fail(); }
    if(!_svLocal(id)){ _svRemove(id,me,im.length); return; }   // 올리는 중에 지운 글
    const d=await _svRpc('done_post',{p_id:id}); if(!d.ok||d.v<=0) return fail();
    const ps=S.posts(), q=ps.find(x=>x.id===id&&x._up); if(!q){ _svRemove(id,me,im.length); return; }
    if((q.txt||'')!==(p.txt||'')) _svRpc('edit_post',{p_id:id,p_txt:q.txt,p_here_off:false});   // 올리는 중에 고친 글
    q.ts=d.v; q.imgs=im; q._sv=1; q._sfz=!!p._fz; q._n=im.length; q._new=Date.now(); q._h=!!q.here; q.likes=0; q.likedBy=[]; q.cmts=[]; delete q._up; delete q._fz; S.setPosts(ps); _svLabel(id); _svLoad();
    toast(q.vis==='followers'?'올라갔어요 · 팔로워만 볼 수 있어요':q.vis==='me'?'올라갔어요 · 나만 보여요':q.kind==='moment'?'모먼트가 올라갔어요 · 24시간 뒤 사라져요':'핀이 올라갔어요');
  }catch(e){ fail(); }
}
async function _svRemove(id,me,n){ const r=await _svRpc('del_post',{p_id:id}); if(r.ok) try{ const m=await _svRpc('my_files'), l=(m.ok&&m.v||[]).map(x=>typeof x==='string'?x:x.my_files).filter(x=>x.includes('/'+id+'/')); if(l.length) await SB().storage.from('posts').remove(l); }catch(e){} return r.ok; }   // 고치기 전 사진까지 다 치운다
// 탈퇴할 때: 사진부터 지운다(글은 계정과 함께 지워진다)
async function _svWipeFiles(){ const r=await _svRpc('my_files'); if(!r.ok) return false; const l=(r.v||[]).map(x=>typeof x==='string'?x:x.my_files); for(let i=0;i<l.length;i+=100){ const d=await SB().storage.from('posts').remove(l.slice(i,i+100)); if(d.error) return false; } return true; }

// ── 고치기·지우기·하트·댓글: 서버가 받은 뒤에(하트만 먼저 보이고, 못 받으면 되돌린다) ──
const _svPost=id=>_sv.find(p=>p.id===id); let _svTap=false;
{ const f=delPost; window.delPost=async id=>{ const p=_svPost(id); if(!p) return f(id);
  if(!await uiAsk('게시물을 삭제할까요?',{ok:'삭제',danger:true})) return;
  if(!await _svRemove(id,_svUid(),10)) return _svBad();
  S.setPosts(S.posts().filter(x=>x.id!==id)); const mo=document.getElementById('mo-detail'); if(mo.classList.contains('on')&&activeDetailPid===id) history.back(); _postGone(id); toast('게시물이 삭제됐어요'); _svLoad(); }; }
// 글 고치기(js/18c-edit.js)의 [저장]: 서버가 먼저 받은 뒤에 화면이 바뀐다. 사진을 바꿀 땐 새 이름으로 올리고, 다 올라간 뒤 한 번에 바뀐다(server/sql/004_edit.sql)
_edSend=async(p,v,im,x)=>{ if(!p._sv) return true; if(!_svOn()){ _svBad(); return false; }
  const id=p.id, me=_svUid(), fuzzy=x.loc?(v.place?_isAddrName(v.place):x.raw):(p._sfz!==undefined?p._sfz:!v.place);   // 주소·이름 없는 내 자리면 남에게는 동 이름까지만
  const area=fuzzy?await new Promise(r=>{ setTimeout(()=>r(null),4000); _dongName(v.lat,v.lng,r); }):null;
  const beg=async g=>{ try{ const r=await SB().rpc('edit_begin',g); return r.error?{ok:false,none:/PGRST202|42883/.test(r.error.code||'')}:{ok:true,v:r.data}; }catch(e){ return {ok:false}; } };
  const at=x.loc?await _kpBody(v):{keep:true}; if(!at){ _svBad(); return false; }
  const a=await beg({p:{id,txt:v.txt,...at,fuzzy,area,here:v.here,vis:v.vis||'all',with:v.withIds||[],ir:v.ir||null,n:im?im.length:undefined}});
  if(a.none){   // 서버에 아직 004_edit.sql이 없을 때: 글자만 바꾼 것은 예전 길로, 나머지는 안내
    if(im||x.loc||(v.vis||'all')!==(p.vis||'all')||(v.withIds||[]).join()!==(p.withIds||[]).join()){ toast('지금은 글자만 고칠 수 있어요. 사진·위치·공개 범위는 서버를 준비하고 있어요'); return false; }
    const r=await _svRpc('edit_post',{p_id:id,p_txt:v.txt,p_here_off:false}); if(!r.ok||r.v!=='ok'){ _svBad(); return false; } setTimeout(_svLoad,1500); return true; }
  if(!a.ok){ _svBad(); return false; } if(a.v<0){ toast(a.v===-2?'지워졌거나 고칠 수 없는 글이에요':'서버가 받을 수 없는 내용이에요'); return false; }
  if(a.v>0){ for(let i=0;i<im.length;i++){ const r=await SB().storage.from('posts').upload(_svK(me,id,a.v,i),await _svBlob(im[i]),{contentType:'image/jpeg'}); if(r.error && !/exist|duplicate/i.test(r.error.message+r.error.error)){ _svBad(); return false; } }
    let d=await _svRpc('edit_done',{p_id:id,p_rev:a.v}); if(!d.ok) d=await _svRpc('edit_done',{p_id:id,p_rev:a.v}); if(!d.ok||d.v!==1){ _svBad(); return false; } }
  if(im) _svRpc('my_files').then(m=>{ const now=new Set(im.map((_,i)=>_svK(me,id,a.v,i))), old=(m.ok&&m.v||[]).map(y=>typeof y==='string'?y:y.my_files).filter(y=>y.includes('/'+id+'/')&&!now.has(y)); if(old.length) return SB().storage.from('posts').remove(old); }).catch(()=>{});   // 고치기 전 사진과 올리다 만 사진을 치운다
  const q=_svPost(id); if(q){ q._h=v.here; q._sfz=fuzzy; q._new=Date.now(); if(im){ q._n=im.length; if(a.v>0) q._rev=a.v; } } setTimeout(_svLoad,1500); return true; };
{ const f=toggleLike; window.toggleLike=(id,ev)=>{ const r=f(id,ev), p=_svPost(id); if(!p||!_auAcct()) return r; const on=p.likedBy.includes(ME.id);
  _svRpc('like_post',{p_id:id,p_on:on}).then(x=>{ const q=_svPost(id); if(x.ok&&x.v>=0||!q||q.likedBy.includes(ME.id)!==on) return; f(id); x.ok?toast('지금은 볼 수 없는 게시물이에요'):_svBad(); }); return r; }; }
{ const f=sendCmt; window.sendCmt=()=>{ const p=_svPost(activePid); if(!p||!_auAcct()) return f(); const inp=document.getElementById('cmtInp'), txt=inp.value.trim(), pid=activePid; if(!txt) return; if(txt.length>500){ toast('댓글은 500자까지 쓸 수 있어요'); return false; }
  const id=crypto.randomUUID(), u=uid; window.uid=()=>id; let r; try{ r=f(); }finally{ window.uid=u; } const c=(p.cmts||[]).find(x=>x.id===id); if(c) c.here=false;
  _svRpc('add_cmt',{p_id:id,p_pid:pid,p_txt:txt}).then(x=>{ if(x.ok&&x.v==='ok') return; const q=_svPost(pid); if(q) q.cmts=q.cmts.filter(y=>y.id!==id); _cardActsRefresh(pid); const mo=document.getElementById('mo-detail'); if(mo.classList.contains('on')&&activeDetailPid===pid){ openDetail(pid,true); const i=document.getElementById('dtCmtInp'); if(i&&!i.value) i.value=txt; }
    toast(x.ok?({many:'오늘은 댓글을 너무 많이 썼어요',none:'지금은 볼 수 없는 게시물이에요'}[x.v]||'댓글을 올리지 못했어요'):'댓글을 올리지 못했어요. 다시 보내 주세요'); }); return r; }; }
{ const f=delCmt; window.delCmt=async(pid,cid)=>{ if(!_svPost(pid)) return f(pid,cid); const r=await _svRpc('del_cmt',{p_id:cid}); if(!r.ok) return _svBad(); if(r.v!=='ok'){ const q=_svPost(pid); if(q&&(q.cmts||[]).some(c=>c.id===cid&&c.uid!==ME.id)) return toast('지금은 지울 수 없어요'); } f(pid,cid); }; }   // 서버가 안 지웠는데 지운 것처럼 보이지 않게(남의 댓글)
{ const f=ensureDemoPosts; window.ensureDemoPosts=()=>{ f(); _svStart(); }; }   // 앱이 켜질 때: 첫 화면을 그리기 전에 받아 둔 글부터 넣고, 이어서 서버에서 새로 받는다
