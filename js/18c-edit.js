// 올린 글 전부 고치기(12-28 17:51 사용자 — '다시 만들기 창으로 가서 다 수정할 수 있게'). 내 글 ⋯ → 수정
//  · 만들기 화면을 그대로 쓴다. 마지막 화면(사진·글·위치·공개 범위가 다 보임)에서 시작하고, 위치나 사진을 누르면 그 단계로 갔다가 [완료]로 돌아온다. 오른쪽 위 = [저장].
//  · 올린 시각·하트·댓글은 그대로(모먼트도 처음 올린 때부터 24시간). 바뀐 것만 저장하고, 사진을 안 고쳤으면 사진은 다시 만들지 않는다.
//  · 글자·스티커·필터를 다시 떼고 옮길 수 있게, 올릴 때 꾸미기 재료(_rcp)를 이 휴대폰에 따로 둔다(최근 30개). 없으면(다른 휴대폰·예전 글) 다 그려진 사진에서 시작한다.
//  · 서버에 있는 글은 _edSend가 서버에 먼저 저장한다(server/21-posts.js가 바꿔 끼움).
let _ed=null;   // {id, ts, src:처음 값, sig:꾸미기 처음 모양, ready:사진 준비, flat, busy}
const _edPost=()=>_ed && S.posts().find(p=>p.id===_ed.id);
const _edStrip=l=>l.map(m=>{ const o={}; ['src','card','more','stks','pov','own'].forEach(k=>{ if(m[k]!=null) o[k]=m[k]; }); if(m.st) o.st=Object.assign({},m.st,{rk:undefined}); return o; });
const _edSig=()=>JSON.stringify([+(_postRatio||1).toFixed(4), _edStrip(selEdit)]);

// ── 꾸미기 재료 넣어 두기 ──
const _rcpDb=()=>new Promise((a,z)=>{ const r=indexedDB.open('ps_rcp'+(/\/test\//.test(location.pathname)?'_test':''),1); r.onupgradeneeded=()=>r.result.createObjectStore('r'); r.onsuccess=()=>a(r.result); r.onerror=()=>z(r.error); });
const _rq=r=>new Promise((a,z)=>{ r.onsuccess=()=>a(r.result); r.onerror=()=>z(r.error); });
async function _rcpPut(id, data){ let db; try{ db=await _rcpDb(); const st=db.transaction('r','readwrite').objectStore('r'); await _rq(st.put(Object.assign({at:Date.now()},data),id));
    const ks=await _rq(st.getAllKeys()); if(ks.length>30){ const v=await _rq(st.getAll()); ks.map((k,i)=>[k,v[i].at]).sort((x,y)=>y[1]-x[1]).slice(30).forEach(x=>st.delete(x[0])); } }catch(e){}finally{ if(db) db.close(); } }
async function _rcpGet(id){ let db; try{ db=await _rcpDb(); return await _rq(db.transaction('r').objectStore('r').get(id))||null; }catch(e){ return null; }finally{ if(db) db.close(); } }
const _rcpWipe=()=>{ try{ indexedDB.deleteDatabase('ps_rcp'+(/\/test\//.test(location.pathname)?'_test':'')); }catch(e){} };
async function _rcpDel(id){ let db; try{ db=await _rcpDb(); db.transaction('r','readwrite').objectStore('r').delete(id); }catch(e){}finally{ if(db) db.close(); } }
_doPostNow=(function(f){ return function(){ const r=selEdit.length?{l:JSON.parse(JSON.stringify(_edStrip(selEdit))),ratio:_postRatio}:null, was=_myNewPost&&_myNewPost.id; f(); const now=_myNewPost&&_myNewPost.id; if(r && now && now!==was) _rcpPut(now,r); }; })(_doPostNow);
_postGone=(function(f){ return function(id){ _rcpDel(id); return f(id); }; })(_postGone);

// ── 열기 ──
const _edCan=p=>!!(p && ME && p.uid===ME.id && !(p.kind==='moment' && Date.now()-p.ts>DAY));   // 사라진 모먼트는 못 고친다
function openPostEdit(id){
  const p=S.posts().find(x=>x.id===id); if(!_edCan(p)) return;
  if(p._up){ toast(p._up==='wait'?'올리는 중이에요. 다 올라가면 고칠 수 있어요':'아직 서버에 올라가지 않은 글이에요. 올라간 뒤에 고칠 수 있어요'); return; }
  const go=()=>_closeOverlaysThen(()=>_edStart(p));
  if(_postDraftHas()) uiAsk('쓰던 글이 있어요. 지우고 이 글을 고칠까요?',{ok:'지우고 고치기'}).then(y=>{ if(y) go(); }); else go();
}
function _edStart(p){
  _postDraftClear();
  const L={lat:p.lat,lng:p.lng,name:p.place||null,placeId:p.placeId||null,ck:!!p.here||p.kind==='moment'};
  _ed={id:p.id, ts:p.ts, src:{txt:(p.txt||'').trim(), vis:p.vis||'all', withs:(p.withIds||[]).slice().sort().join(), loc:L}, sig:null, flat:false, busy:false};
  const me=_ed; postKind=p.kind; postLoc=Object.assign({},L);
  selImgs=_postImgs(p); selEdit=selImgs.map(u=>({src:u,st:{rot:0,fx:{p:'none',b:1,c:1,s:1}}})); _postRatio=p.ir||1;
  me.ready=(async()=>{   // 꾸미기 재료가 있으면 그것, 없으면 다 그려진 사진(서버 사진은 받아서 바꿔 놓아야 다시 그릴 수 있다)
    const r=selImgs.length?await _rcpGet(p.id):null; if(_ed!==me) return false;
    if(r && Array.isArray(r.l) && r.l.length===selImgs.length){ selEdit=r.l; _postRatio=r.ratio||_postRatio; }
    else if(selImgs.length){ me.flat=true; const u=await Promise.all(selImgs.map(x=>/^data:/.test(x)?x:fetch(x).then(z=>{ if(!z.ok) throw 0; return z.blob(); }).then(b=>new Promise((a,z)=>{ const f=new FileReader(); f.onload=()=>a(f.result); f.onerror=z; f.readAsDataURL(b); })))); if(_ed!==me) return false; selEdit.forEach((m,i)=>{ m.src=u[i]; }); }
    me.sig=_edSig(); if(_mkStep===3 && CURTAB==='post') _mkRenderSum(); return true; })().catch(()=>false);
  _edShow(()=>{ const t=document.getElementById('pta'); t.value=p.kind==='moment'?'':(p.txt||''); onPta(); _mkVis=p.vis||'all'; _mkWith=(p.withIds||[]).slice(); });
}
function _edShow(fill){ goTab('post'); setTimeout(()=>{ if(!_ed||CURTAB!=='post') return; setPostKind(postKind); if(fill) fill(); _edStep(3,true); },0); }

// ── 단계: 마지막 화면이 가운데, 위치·사진은 갔다가 돌아오는 곳 ──
function _edStep(n, back){
  _mkStep=n; _mkStepUI(); const sc=document.getElementById('s-post'); if(sc) sc.scrollTop=0;
  if(n===1 && postMapObj) setTimeout(()=>{ try{ postMapObj.relayout(); postMapObj._ctrKey=null; _updatePostMap(); }catch(e){} },60);
  if(n===2){ if(_ed.at!=null && selImgs[_ed.at]) _st.i=_ed.at; _ed.at=null; _renderImgPreview(); }
  if(n===3){ _mkRenderSum(); _updateSubBtn(); }
  if(!back) pushScreen(()=>{ if(CURTAB!=='post'||!_ed) return; if(_st.edit) stEditEnd(); if(n===2 && _edSig()!==_ed.seen){ _stCommit(()=>{ if(_ed) _edStep(3,true); }); return; } _edStep(3,true); });
}
async function _edGo(n, at){   // at = 누른 사진(둘째 사진을 눌러도 첫 사진이 열려, 엉뚱한 사진을 지웠다 — 1-2 사용자 시험)
  if(!_ed || _ed.busy) return;
  if(n===2){ const ok=await _ed.ready; if(!_ed||_mkStep!==3) return; if(!ok){ toast('사진을 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요'); return; } _ed.seen=_edSig(); _ed.at=at==null?null:at; }
  _edStep(n);
}
mkGoStep=(function(f){ return function(n,back){ if(_ed) return n===3?_edStep(3,true):_edGo(n); return f(n,back); }; })(mkGoStep);
mkBackTo=(function(f){ return function(n){ return _ed?_edGo(n):f(n); }; })(mkBackTo);
mkStepNext=(function(f){ return function(){ if(!_ed) return f(); if(!_mkCanNext()){ _ckNudge(); toast('모먼트는 체크인한 곳을 골라야 해요'); return; } history.back(); }; })(mkStepNext);
stNext=(function(f){ return function(){ if(!_ed) return f(); if(_st.edit){ stEditEnd(); return; } if(postKind==='moment' && _stMomentEmpty()){ toast('카드에 글을 쓰거나 사진을 넣어 주세요'); return; } history.back(); }; })(stNext);
_mkStepUI=(function(f){ return function(){ f(); const sc=document.getElementById('s-post'); if(sc) sc.classList.toggle('ed',!!_ed); const sb=document.getElementById('subBtn'); if(sb) sb.textContent=_ed?(_ed.busy?'저장하는 중':'저장'):'게시'; if(!_ed) return;
  const l=document.getElementById('mkStepLbl'), nx=document.getElementById('mkNext'); if(l) l.textContent={1:'위치 고치기',2:'사진 고치기',3:'수정'}[_mkStep]; if(nx) nx.textContent='완료'; }; })(_mkStepUI);
_mkRenderSum=(function(f){ return function(){ f(); if(!_ed) return; const el=document.getElementById('mkSum'), b=el&&el.querySelector('.mk-sum-prev'); if(b){ b.textContent=!selImgs.length?'사진 넣기':selEdit.length&&selEdit.every(m=>m.card)?'글 카드 고치기':'사진 고치기'; b.setAttribute('onclick','_edGo(2)'); }
  document.querySelectorAll('#mkBig button').forEach((x,i)=>x.setAttribute('onclick',`_edGo(2,${i})`)); document.querySelectorAll('#mkSum .mk-sum-ph').forEach(x=>x.setAttribute('onclick','_edGo(2)'));
  const loc=el&&el.querySelector('.mk-sum-loc'); if(loc && !loc.querySelector('.go')) loc.insertAdjacentHTML('beforeend','<b class="go" aria-hidden="true">›</b>'); }; })(_mkRenderSum);

_stHead=(function(f){ return function(){ f(); if(!_ed) return; document.getElementById('stStep').textContent='사진 고치기'; document.getElementById('stProg').innerHTML=''; document.getElementById('stNextBtn').textContent='완료'; }; })(_stHead);
// ── 저장 ──
const _edLoc=()=>postLoc||LOC;
function _edDiff(){   // 처음과 달라진 것
  const s=_ed.src, l=_edLoc(), txt=postKind==='moment'?s.txt:(document.getElementById('pta').value||'').trim();
  const loc=!l||dist(l.lat,l.lng,s.loc.lat,s.loc.lng)>1||(l.name||null)!==s.loc.name;
  const info=loc && selEdit.some(m=>(m.stks||[]).some(k=>_stkDef(k.s).t||k.s==='pin'));   // 사진에 그려진 장소 스티커도 새 위치로
  const d={txt:txt!==s.txt, loc, vis:_mkVisCur()!==s.vis, withs:_mkWithList().sort().join()!==s.withs, img:(_ed.sig!=null && _edSig()!==_ed.sig)||info, info, t:txt};
  d.any=d.txt||d.loc||d.vis||d.withs||d.img; return d;
}
let _edSend=async()=>true;   // (글, 바뀐 값, 새 사진 또는 null) → 저장됐나
async function edSave(){
  if(!_ed||_ed.busy) return; const me=_ed, p=_edPost(); if(!p){ toast('지워진 글이에요'); _edExit(); return; }
  let d=_edDiff(); if(!d.any){ _edExit(); return; }
  if(!d.t && !selImgs.length){ toast('글이나 사진을 넣어 주세요'); return; }
  if(_momentLocked()){ toast('모먼트는 체크인한 곳을 골라야 해요'); return; }
  me.busy=true; _mkStepUI(); const stop=()=>{ if(_ed===me){ me.busy=false; _mkStepUI(); } };
  try{
    if(d.info) await new Promise(r=>_stCommit(r));
    const l=_edLoc(), w=_mkWithList(), v={txt:d.t, lat:d.loc?l.lat:p.lat, lng:d.loc?l.lng:p.lng, place:d.loc?(l.name||null):p.place, placeId:d.loc?(l.placeId||null):p.placeId, here:d.loc?_ckState()==='done':!!p.here, vis:_mkVisCur()!=='all'?_mkVisCur():undefined, withIds:w.length?w:undefined,
      ir:d.img?((selImgs.length&&Math.abs(_postRatio-1)>0.01)?+(+_postRatio).toFixed(4):undefined):p.ir, editedAt:Date.now()};
    const im=d.img?selImgs.slice():null, raw=!!(d.loc && !l.name && (!postLoc||l.ck));
    if(!await _edSend(p,v,im,{loc:d.loc,raw})){ stop(); return; }
    const ps=S.posts(), q=ps.find(x=>x.id===me.id); if(!q){ stop(); return; }
    Object.assign(q,v); if(im) q.imgs=im; if(d.loc){ delete q._locLabel; delete q.ckOff; }
    if(S.setPosts(ps)===false){ stop(); return; }
    if(im){ if(im.length) _rcpPut(me.id,{l:JSON.parse(JSON.stringify(_edStrip(selEdit))),ratio:_postRatio}); else _rcpDel(me.id); }
    if(_ed===me) _edExit(); setTimeout(()=>{ _cardSwap(me.id); toast('글을 고쳤어요'); },180);
  }catch(e){ stop(); toast('저장하지 못했어요. 다시 눌러 주세요'); }
}
doPost=(function(f){ return function(){ return _ed?edSave():f(); }; })(doPost);
function _edClear(){ _ed=null; _postDraftClear(); _mkVis=null; _mkWith=[]; const sc=document.getElementById('s-post'); if(sc) sc.classList.remove('ed'); }
function _edExit(){ _edClear(); history.back(); }   // 들어오기 전 화면으로
// 저장하지 않고 나갈 때(goTab이 부른다)
function _edLeave(){
  if(!_ed) return; if(_ed.busy) return;
  if(!_edDiff().any){ _edClear(); return; }
  uiAsk('고치던 내용이 있어요. 이어서 고칠까요?',{ok:'이어서 고치기',no:'버리기',dismiss:true}).then(y=>{ if(!_ed) return; if(y) _edShow(); else _edClear(); });
}
// 고친 글을 화면에 있는 그 카드 자리에서만 새로 그린다(피드 순서·보던 자리 그대로)
function _cardSwap(id){
  const p=S.posts().find(x=>x.id===id); if(!p) return; const cs=[...document.querySelectorAll('[id="pc-'+id+'"]')];
  _keeps.forEach(k=>cs.push(...k.querySelectorAll('[id="pc-'+id+'"]')));
  cs.forEach(c=>{ if(c.closest('#mo-detail,#mo-mkprev')) return; const n=mkCard(p); c.classList.forEach(k=>n.classList.add(k)); c.replaceWith(n); requestAnimationFrame(()=>{ try{ _hpRefit(n); }catch(e){} }); });
  try{ if(_placeOpen && _placeCur){ const s=document.getElementById('s-place'), y=s.scrollTop; _placeRender(); s.scrollTop=y; } }catch(e){}
  try{ const s=document.getElementById('s-profile'), y=s.scrollTop; renderProfile(); s.scrollTop=y; }catch(e){}
  try{ refreshHomeMapPins(true); }catch(e){}
}

// ── 글 카드의 [팔로우](12-30 사용자: ⋯ 바로 왼쪽) — 아직 팔로우 안 한 사람의 글에만. 누르는 일은 프로필의 [팔로우]와 같은 함수(toggleFollow)라 로그인·비공개 계정 요청도 그대로다.
//  누른 자리는 [팔로잉]으로 바뀌어 다시 눌러 취소할 수 있고, 다음에 그려지는 카드부터는 버튼이 없다. 다른 사람 프로필 안에서는 위에 큰 버튼이 있어 감춘다(css).
const _pcFwSt=u=>_uprofFollowed.has(u)?'ok':(typeof _fw!=='undefined'&&_fw.ask.includes(u))?'ask':'';
const _PC_FW={'':'팔로우',ask:'요청함',ok:'팔로잉'};
function _pcFwHtml(p){ if(!ME||p.uid===ME.id) return ''; const s=_pcFwSt(p.uid);
  return `<button class="pc-fw${s?' on':''}" data-fw="${esc(p.uid)}" onclick="event.stopPropagation();pcFollow(this)"${s==='ok'?' hidden':''}>${_PC_FW[s]}</button>`; }
// 내 글이 남에게 안 보이는 글이면 ⋯ 왼쪽(남의 글의 [팔로우] 자리)에 작은 자물쇠 + `나만`·`팔로워만`(12-31 사용자 결정 '나'). 내 글에만
function _pcVisHtml(p){ if(!ME||p.uid!==ME.id||(p.vis!=='me'&&p.vis!=='followers')) return '';
  return `<span class="pc-vis"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>${p.vis==='me'?'나만':'팔로워만'}</span>`; }
async function pcFollow(b){
  const u=b.dataset.fw, p=S.posts().find(x=>x.uid===u), was=_curUserProf; let r;
  _curUserProf={uid:u,uname:p?p.uname:(b.dataset.nm||'이 사용자'),col:p?p.col:'c0'};   // toggleFollow는 '지금 보는 사람'을 팔로우한다 — 누르는 순간만 이 글쓴이로
  try{ r=toggleFollow(); }finally{ _curUserProf=was; }
  await r; _pcFwPaint();
}
// 팔로우가 바뀌면(어느 화면에서든) 떠 있는 카드·맡겨 둔 카드의 버튼도 맞춘다
function _pcFwPaint(){ [document,..._keeps].forEach(r=>r.querySelectorAll('.pc-fw').forEach(b=>{ const s=_pcFwSt(b.dataset.fw); if(s!=='ok') b.hidden=false; b.textContent=_PC_FW[s]; b.classList.toggle('on',!!s); })); }
{ const f=_saveFollowing; window._saveFollowing=()=>{ f(); _pcFwPaint(); }; }
// ── 글 카드의 ⋯(12-28 내 글에만 → 12-29 사용자: 남의 글도 상세로 안 들어가고 피드에서 바로): 이름 줄 오른쪽 끝. 상세 창엔 머리에 이미 있다 ──
mkCard=(function(f){ return function(p,o){ const el=f(p,o); if(p.id!=='mkprev'){ const h=el.querySelector('.pc-head'); if(h) h.insertAdjacentHTML('beforeend',_pcFwHtml(p)+_pcVisHtml(p)+`<button class="pc-own" onclick="event.stopPropagation();openPostMenu('${p.id}')" aria-label="${ME&&p.uid===ME.id?'내 글 메뉴':'이 글 메뉴'}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg></button>`); } return el; }; })(mkCard);
document.head.insertAdjacentHTML('beforeend',`<style>.pc-own{margin:-6px -6px -6px auto;width:38px;height:38px;flex:none;border:none;background:none;color:var(--text2);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}#mo-detail .pc-own{display:none}
#s-post.ed .mk-prog{display:none}#s-post .mk-sum-loc .go{font-weight:700;color:var(--text2)}</style>`);
