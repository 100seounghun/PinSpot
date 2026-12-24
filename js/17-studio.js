// ═══════════════════════════════════════════════
// ② 꾸미기 — 검은 화면 하나(12-24 사용자 결정, 인스타 새 게시물 편집 참고)
//  사진·글 카드가 위쪽에 크게 한 장씩, 좌우로 밀어 넘긴다. 아래 = 고치는 버튼 줄 + 작은 사진 줄 + [+].
//  사진(카드)을 톡 치면 바로 글쓰기(사진은 그대로, 글은 보이는 칸 가운데) → [다음]/키보드 내림 = 쓰기 끝, 글은 정가운데로.
//  글이 있으면 한 번 = 골라서 끌기·크기·색, 한 번 더 = 고쳐 쓰기. 끌면 노란 안내선·휴지통.
//  모양(필터·보정 / 카드 바탕·글자색): 처음 고른 모양은 모두에 적용, 그 뒤 다른 장에서 고치면 그 장만(m.own).
//  모먼트 = 위치 → 꾸미기 → 게시(본문 단계 없음, 사진이 없으면 빈 글 카드가 미리 깔림). 핀 = 위치 → 꾸미기(건너뛸 수 있음) → 글 → 게시.
//  데이터는 예전 그대로: selEdit[i] = 사진 {src, st:{rot,fx,f,tx,ty,ov}} | 카드 {card:{txt,bg,ink,x,y,k,al}}, selImgs[i] = 다 그린 그림(넘어갈 때 _stCommit이 만든다)
//  글 상자를 더 넣으면(12-25) 그 장에 more:[{t,x,y,k,al,ink}]가 붙는다(사진·카드 공통)
// ═══════════════════════════════════════════════
let _st={i:0, ti:0, tiM:null, tool:null, sel:false, edit:false, editNew:false, editY:null, pan:false, fxAmt:false, adjK:'b',
  look:{fxSet:false, fx:null, fxOwner:null, cardSet:false, card:null, cardOwner:null}, W:0, H:0};
const _stDpr=()=>Math.min(2, window.devicePixelRatio||1);
const _stKind=m=>m&&m.card?'card':'photo';
const _stCur=()=>selEdit[_st.i];
const _stFx=fx=>Object.assign({p:'none',b:1,c:1,s:1}, fx||{});
const _stIc=(d,w)=>`<svg viewBox="0 0 24 24" width="${w||22}" height="${w||22}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
function _stOn(){ return typeof CURTAB!=='undefined' && CURTAB==='post' && _mkStep===2; }

// ── 글 상자(한 장에 여러 개 — 12-25 사용자: '텍스트 상자를 더 만들고 싶은데 버튼이 없다') ──
//  0번 = 처음 글(카드 = card {txt,…} / 사진 = st.ov {t,…}), 1번부터 = 더 넣은 글 m.more[{t,x,y,k,al,ink}]
//  버튼 줄의 작게·크게·정렬·글자색은 '지금 글'(_stTi — 고른 글, 안 골랐으면 마지막에 만진 글)에 먹는다
const ST_MAXT=5;
const _stN=m=>1+((m&&m.more)?m.more.length:0);
const _stPeek=(m,i)=> i>0 ? ((m.more||[])[i-1]||null) : (m.card||(m.st&&m.st.ov)||null);   // 읽기만(없으면 만들지 않는다)
function _stTxtObj(m, i){
  if(!m) return null;
  if(i==null) i=_stTi(m);
  if(i>0) return (m.more||[])[i-1]||null;
  if(m.card){ const c=m.card, o=_tcOpt(c); c.x=o.x; c.y=o.y; c.k=o.k; c.al=o.al; if(c.txt==null) c.txt=''; return c; }
  m.st=m.st||{};
  if(!m.st.ov){ const L=S.g('ovLast',null)||{}; m.st.ov={t:'', k:L.k, al:'c', ink:L.ink}; }
  m.st.ov=_ovNorm(m.st.ov); return m.st.ov;
}
const _stGetT=(m,i)=>{ if(!m) return ''; if(i==null) i=_stTi(m); const o=_stPeek(m,i); return o ? ((i===0&&m.card)?o.txt:o.t)||'' : ''; };
function _stSetT(m,v,i){ if(!m) return; if(i==null) i=_stTi(m); const o=_stTxtObj(m,i); if(!o) return; if(i===0&&m.card) o.txt=v; else o.t=v; }
const _stHasTi=(m,i)=>!!_stGetT(m,i).trim();
const _stHasT=m=>{ for(let i=0;i<_stN(m);i++) if(_stHasTi(m,i)) return true; return false; };
const _stCnt=m=>{ let n=0; for(let i=0;i<_stN(m);i++) if(_stHasTi(m,i)) n++; return n; };
function _stFirstT(m){ for(let i=0;i<_stN(m);i++) if(_stHasTi(m,i)) return i; return 0; }
// 지금 글(번호). 다른 장으로 가면 그 장의 첫 글
function _stTi(m){ if(!m) return 0; if(_st.tiM===m && (_st.ti===0 || (m.more&&m.more[_st.ti-1]))) return _st.ti; return _stFirstT(m); }
function _stSetTi(m,i){ _st.ti=i; _st.tiM=m; }
// 그 글의 색: 카드 = 직접 고른 색 → 카드 글자색 → 바탕 밝기에 맞춘 검정/흰색. 사진 = 고른 색(처음엔 흰색)
function _stInk(m,i){ if(i==null) i=_stTi(m); const o=_stPeek(m,i)||{};
  if(m.card) return (i>0&&o.ink) || m.card.ink || _tcInk(m.card.bg||'#FFFFFF');
  return o.ink||'#FFFFFF'; }
function _stDelBox(m,i){ if(i>0){ if(m.more) m.more.splice(i-1,1); } else { _stSetT(m,'',0); if(!m.card && m.st) m.st.ov=undefined; } _stSetTi(m,_stFirstT(m)); }
// 새 글이 내려앉을 높이: 정가운데가 비었으면 가운데, 다른 글이 있으면 그 아래·위 빈 자리
function _stFreeY(m, ti){
  const me=_stLayout(m, .5, ti); if(!me) return .5;
  const oth=[]; for(let i=0;i<_stN(m);i++){ if(i===ti||!_stHasTi(m,i)) continue; const L=_stLayout(m,null,i); if(L) oth.push(L); }
  const hit=y=>{ const cy=y*_st.H, t=cy-me.h/2, bt=cy+me.h/2, l=_st.W/2-me.w/2, r=_st.W/2+me.w/2;
    return oth.some(L=>!(L.left+L.w<l-4 || L.left>r+4 || L.top+L.h<t-4 || L.top>bt+4)); };
  for(const y of [.5,.66,.34,.8,.2,.9,.1]) if(!hit(y)) return y;
  return .5;
}

// ── 그림 불러오기(돌린 원본) ──
function _stImg(m, cb){
  const rot=((m.st&&m.st.rot)||0)%4;
  if(m._im && m._imRot===rot && m._im.complete && m._im.naturalWidth){ cb(m._im); return; }
  _rotSrc(m.src, rot, disp=>{ const im=new Image(); im.onload=()=>{ m._im=im; m._imRot=rot; cb(im); }; im.onerror=()=>cb(null); im.src=disp; });
}
// 사진을 틀(W×H)에 맞춰 그린다 — 확대 f, 위치 tx·ty(틀 비율), 필터. css=true면 화면용(빠른 ctx.filter)
function _stPaintPhoto(c, W, H, m, im, css){
  const st=m.st||{}, iw=im.naturalWidth, ih=im.naturalHeight;
  const base=Math.max(W/iw, H/ih), f=Math.max(1,Math.min(4,st.f||1)), sc=base*f, dW=iw*sc, dH=ih*sc, mx=(dW-W)/2, my=(dH-H)/2;
  const tx=Math.max(-mx,Math.min(mx,(st.tx||0)*W)), ty=Math.max(-my,Math.min(my,(st.ty||0)*H));
  const fx=_stFx(st.fx), dx=(W-dW)/2+tx, dy=(H-dH)/2+ty;
  c.imageSmoothingQuality='high';
  if(css && ('filter' in c) && !_fxIsNone(fx)){ c.filter=_fxCss(fx); c.drawImage(im,dx,dy,dW,dH); c.filter='none'; }
  else { c.drawImage(im,dx,dy,dW,dH); if(!_fxIsNone(fx)) _fxApply(c,W,H,fx); }
}
function _stCardOpt(m, editY){ const c=_stTxtObj(m,0); return {x:c.x, y:editY!=null?editY:c.y, k:c.k, al:c.al, ink:c.ink||undefined}; }
// 한 장을 캔버스에 그린다(화면·작은 사진·올릴 그림 모두 같은 함수)
function _stPaint(cv, m, css, cb, editY){
  const W=cv.width, H=cv.height, c=cv.getContext('2d',{willReadFrequently:!css});
  const ei=editY!=null?_stTi(m):-1, more=m.more||[];   // 쓰는 중인 글만 '보이는 칸 가운데' 높이로
  const at=(o,i)=>i===ei?Object.assign({},o,{y:editY}):o;
  // 쓰는 동안엔 쓰는 글만 또렷하게 — 다른 글 상자는 아주 흐리게(새 글이 처음 글 위에 겹쳐 보이지 않게)
  const dim=(i,fn)=>{ if(ei<0||i===ei){ fn(); return; } c.save(); c.globalAlpha=.14; fn(); c.restore(); };
  if(m.card){
    const t=m.card.txt||'', o=_stCardOpt(m, ei===0?editY:null), bg=m.card.bg||'#FFFFFF', base=m.card.ink||_tcInk(bg);
    _tcDraw(cv, t, bg, o, !t.trim() || (ei>0));
    if(ei>0 && t.trim()) dim(0, ()=>_stCardText(c,W,H,t,o,base));
    more.forEach((x,k)=>{ if((x.t||'').trim()) dim(k+1, ()=>_stCardText(c,W,H,x.t,at(x,k+1), x.ink||base)); });
    if(!_stHasT(m) && css && !(_st.edit && m===_stCur())){   // 빈 카드: 흐린 안내 글
      const L=_tcLayout(c,'눌러서 글 쓰기',W,H,o); c.save(); c.globalAlpha=.4; c.font=`800 ${L.fs}px ${TC_FONT}`; c.fillStyle=base; c.textAlign='center'; c.textBaseline='middle'; c.fillText('눌러서 글 쓰기', L.cx, L.cy); c.restore(); }
    cb&&cb(); return;
  }
  _stImg(m, im=>{
    c.clearRect(0,0,W,H);
    if(im) _stPaintPhoto(c,W,H,m,im,css); else { c.fillStyle='#222'; c.fillRect(0,0,W,H); }
    const ov=m.st&&m.st.ov; if(ov && (ov.t||'').trim()) dim(0, ()=>_ovDraw(c,W,H, at(ov,0)));
    more.forEach((x,k)=>{ if((x.t||'').trim()) dim(k+1, ()=>_ovDraw(c,W,H, at(x,k+1))); });
    cb&&cb();
  });
}
// 카드에 더 넣은 글(바탕은 이미 칠해져 있다 — 글만)
function _stCardText(c, W, H, t, o, ink){
  const L=_tcLayout(c, t, W, H, o);
  c.save(); c.font=`800 ${L.fs}px ${TC_FONT}`; c.fillStyle=ink; c.textBaseline='middle'; c.textAlign=L.al==='l'?'left':L.al==='r'?'right':'center';
  const x=L.al==='l'?L.left:L.al==='r'?L.left+L.bw:L.cx; let y=L.top+L.lh/2;
  L.lines.forEach(l=>{ c.fillText(l, x, y); y+=L.lh; });
  c.restore(); return L;
}

// ── 화면 뼈대 ──
function _stRoot(){
  let r=document.getElementById('stRoot'); if(r) return r;
  r=document.createElement('div'); r.id='stRoot';
  r.innerHTML=`<div class="st-top">
      <button class="st-back" onclick="mkStepBack()" aria-label="뒤로">${_stIc('<path d="M15 5l-7 7 7 7"/>',24)}</button>
      <div class="st-title"><b id="stKind"></b><span id="stStep"></span></div>
      <button class="st-pv" id="stPvBtn" onclick="stPreview()">미리 보기</button>
      <button class="st-next" id="stNextBtn" onclick="stNext()">다음</button>
    </div>
    <div class="st-prog" id="stProg"></div>
    <div class="st-view" id="stView"><div class="st-track" id="stTrack"></div>
      <button class="st-empty" id="stEmpty" onclick="stAddMenu(this)">${_stIc('<path d="M12 5v14M5 12h14"/>',30)}<small>사진이나 글 카드를 넣어 보세요</small></button>
      <div class="st-dots" id="stDots"></div></div>
    <div class="st-panel" id="stPanel"></div>
    <div class="st-tools" id="stTools"></div>
    <div class="st-strip" id="stStrip"></div>
    <div class="st-trash" id="stTrash">${_stIc('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',24)}</div>`;
  document.body.appendChild(r);
  const tr=r.querySelector('#stTrack');
  tr.addEventListener('scroll', ()=>{ clearTimeout(_st._sc); _st._sc=setTimeout(_stOnScroll, 60); }, {passive:true});
  tr.addEventListener('pointerdown', _stTrackDown);
  tr.addEventListener('pointerup', _stTrackUp);
  tr.addEventListener('pointercancel', ()=>{ _st._td=null; });
  ['contextmenu','selectstart','dragstart'].forEach(t=>r.addEventListener(t, e=>{ if(!e.target.closest('textarea')) e.preventDefault(); }));
  // 손가락을 뗀 뒤 따라오는 마우스 누름이 글 칸 포커스를 빼앗지 않게
  r.addEventListener('mousedown', e=>{ if(_st.edit && !e.target.closest('button,input,textarea')) e.preventDefault(); });
  // 쓰는 중에 글 칸 밖(다른 사진·카드·빈 곳)을 톡 하면 쓰기를 끝내고 키보드를 내린다(12-24 사용자 — 인스타처럼)
  r.addEventListener('pointerdown', e=>{ _st._od=(_st.edit && !e.target.closest('textarea,#stNextBtn,#stPvBtn'))?{x:e.clientX,y:e.clientY,t:Date.now()}:null; }, true);
  r.addEventListener('pointerup', e=>{ const d=_st._od; _st._od=null; if(!d || !_st.edit) return;
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>10 || Date.now()-d.t>500 || Date.now()-_st._edT<400) return;
    stEditEnd(); }, true);
  const vv=window.visualViewport;
  if(vv) vv.addEventListener('resize', ()=>{ if(!_stOn()) return;
    const kb=window.innerHeight-vv.height;
    if(_st.edit){ if(kb>120) _st._kbOpen=true; else if(_st._kbOpen){ _st._kbOpen=false; setTimeout(()=>{ if(_st.edit && window.innerHeight-vv.height<120) stEditEnd(); },150); return; } _stEditLayout(); }
  });
  window.addEventListener('resize', ()=>{ if(_stOn() && !_st.edit) _stRender(); });
  return r;
}
// 사진 칸 크기: 화면 폭에 맞추되 아래 버튼들이 들어갈 만큼만 높이(위쪽에 붙임)
function _stSize(){
  const vw=document.documentElement.clientWidth, vh=window.innerHeight, r=_postRatio||1;
  const view=document.getElementById('stView'), vH=view?view.clientHeight:0;
  const k=_stCropping()?0.72:1;   // 자르기 칸에선 틀을 작게 — 틀 밖으로 나간 사진이 보이게
  let w=Math.min(vw-24, 560)*k, h=w/r; const mh=Math.max(150, ((vH>120?vH:vh-330)-22)*k);
  if(h>mh){ h=mh; w=h*r; }
  _st.W=Math.round(w); _st.H=Math.round(h); return [_st.W,_st.H];
}

// ── 그리기 ──
function _stRender(){
  if(!_stOn()){ const r=document.getElementById('stRoot'); if(r) r.classList.remove('on'); return; }
  const r=_stRoot(); r.classList.add('on'); r.dataset.kind=postKind;
  const n=selEdit.length; if(_st.i>=n) _st.i=Math.max(0,n-1);
  _st._crK=_stCropping();
  const [W,H]=_stSize(), tr=document.getElementById('stTrack');
  document.getElementById('stEmpty').style.display=n?'none':'';
  document.getElementById('stEmpty').style.height=H+'px'; document.getElementById('stEmpty').style.width=W+'px';
  tr.style.height=n?(H+'px'):'0px';
  { const vH=document.getElementById('stView').clientHeight; tr.style.marginTop=_stCropping()?Math.max(0,Math.round((vH-H)/2-14))+'px':''; }
  tr.innerHTML=selEdit.map((m,i)=>`<div class="st-slide" data-i="${i}"><div class="st-box" style="width:${W}px;height:${H}px"><canvas class="st-cv"></canvas>${i===_st.i?'<button class="st-rm" onclick="stRemove()" aria-label="이 장 빼기">'+_stIc('<path d="M6 6l12 12M18 6 6 18"/>',16)+'</button>':''}</div></div>`).join('');
  tr.querySelectorAll('.st-slide').forEach(el=>{ const i=+el.dataset.i; _stDrawSlide(i); });
  tr.scrollLeft=_st.i*tr.clientWidth;
  _stHead(); _stDots(); _stTools(); _stPanel(); _stStrip(); _stDecor();
}
function _stCv(i){ const el=document.querySelector(`#stTrack .st-slide[data-i="${i}"] .st-cv`); return el; }
function _stDrawSlide(i, cb){
  const cv=_stCv(i), m=selEdit[i]; if(!cv||!m) return;
  const d=_stDpr(), cw=Math.round(_st.W*d), ch=Math.round(_st.H*d); if(cv.width!==cw||cv.height!==ch){ cv.width=cw; cv.height=ch; cv.style.width=_st.W+'px'; cv.style.height=_st.H+'px'; }
  _stPaint(cv, m, true, ()=>{ if(i===_st.i) _stDecor(); cb&&cb(); }, (i===_st.i&&_st.edit)?_st.editY:null);
  _stThumbSoon(m);
}
function _stRedraw(){ _stDrawSlide(_st.i); }
function _stHead(){
  const mo=postKind==='moment', tot=mo?2:3;
  document.getElementById('stKind').innerHTML=mo?'<i class="st-k mo">'+_stIc('<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6Z"/>',15)+'</i>모먼트':'<i class="st-k pin">'+_stIc('<path d="M12 21.5s7-6.3 7-11.8a7 7 0 1 0-14 0c0 5.5 7 11.8 7 11.8Z"/>',15)+'</i>핀';
  document.getElementById('stStep').textContent=`꾸미기 · 2/${tot}`;
  document.getElementById('stProg').innerHTML=Array.from({length:tot},(_,k)=>`<i class="${k<2?'on':''}"></i>`).join('');
  const nx=document.getElementById('stNextBtn'), real=selEdit.some(m=>!m.card||_stHasT(m));
  nx.textContent = mo ? '게시' : (real?'다음':'건너뛰기');
  document.getElementById('stPvBtn').style.display = mo ? '' : 'none';
}
function _stDots(){ const n=selEdit.length, el=document.getElementById('stDots'); el.innerHTML=n>1?selEdit.map((_,i)=>`<i class="${i===_st.i?'on':''}"></i>`).join(''):''; }
// 지금 장 위의 덧붙임: 글 손잡이(끌기용)·안내선·스티커
function _stDecor(){
  const sl=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-box`); if(!sl) return;
  if(_st._drag){ const m=_stCur(), h=m&&sl.querySelector('.st-txh[data-ti="'+_stTi(m)+'"]'); if(h){ const L=_stLayout(m), pad=10; if(L) Object.assign(h.style,{left:(L.left-pad)+'px', top:(L.top-pad)+'px', width:(L.w+pad*2)+'px', height:(L.h+pad*2)+'px'}); } return; }
  const m=_stCur(); if(!m) return;
  if(!_st.edit && !!_st._crK!==_stCropping()){ setTimeout(_stRender,0); return; }   // 자르기 칸이 열리고 닫히면 틀 크기가 바뀐다
  // 자르기 손잡이는 지우지 않고 그대로 둔다(12-24 고장 — 끄는 중에 다시 그리면서 손잡이를 새로 만들어 손가락을 놓쳤다: 한 번만 움직이고 멈춤)
  const keepPan=_st.tool==='ratio' && !m.card;
  sl.querySelectorAll('.st-txh,.st-gv,.st-gh,.st-stk'+(keepPan?'':',.st-pan')).forEach(e=>e.remove());
  _stGhost();
  if(_mkSticker && _st.i===0){ const s=document.createElement('span'); s.className='st-stk'; s.innerHTML=(typeof _mkStkPin!=='undefined'?_mkStkPin:'')+esc(_mkStickerText()); s.style.fontSize=(13*_st.W/360)+'px'; sl.appendChild(s); _stStkPlace(s); _stStkInit(s); }
  sl.insertAdjacentHTML('beforeend','<i class="st-gv"></i><i class="st-gh"></i>');
  if(keepPan){ if(!sl.querySelector('.st-pan')){ const p=document.createElement('div'); p.className='st-pan'; sl.appendChild(p); _stPanInit(p); } return; }
  if(_st.edit) return;
  const cur=_stTi(m), pad=10;
  for(let i=0;i<_stN(m);i++){ if(!_stHasTi(m,i)) continue;   // 글 상자마다 손잡이 하나
    const L=_stLayout(m,null,i); if(!L) continue;
    const h=document.createElement('div'); h.className='st-txh'+((_st.sel&&i===cur)?' sel':''); h.dataset.ti=i;
    Object.assign(h.style,{left:(L.left-pad)+'px', top:(L.top-pad)+'px', width:(L.w+pad*2)+'px', height:(L.h+pad*2)+'px'});
    sl.appendChild(h); _stTxhInit(h); }
}
// 글 덩어리 자리(화면 px)
function _stLayout(m, editY, i){
  if(i==null) i=_stTi(m);
  const W=_st.W, H=_st.H, c=document.createElement('canvas').getContext('2d');
  let L;
  if(m.card && i===0) L=_tcLayout(c, m.card.txt||'가', W, H, _stCardOpt(m, editY));
  else { const ov=_stTxtObj(m,i); if(!ov) return null; L=_tcLayout(c, ov.t||'가', W, H, editY!=null?Object.assign({},ov,{y:editY}):ov); }
  return {cx:L.cx, cy:L.cy, left:L.left, top:L.top, w:L.bw, h:L.h, fs:L.fs, lh:L.lh, al:L.al};
}

// ── 버튼 줄 ──
function _stTools(){
  const el=document.getElementById('stTools'), m=_stCur();
  if(!m || _st.edit){ el.innerHTML=''; return; }
  const b=(k,ic,nm,on,off)=>`<button class="st-tb${on?' on':''}${off?' off':''}" onclick="stTool('${k}')">${_stIc(ic)}<small>${nm}</small></button>`;
  // 버튼 줄은 글을 넣기 전·후가 같다(12-25 사용자 — 글을 넣으면 [글] 버튼이 사라져 글 상자를 더 못 만들었다).
  // [글] = 글 상자 넣기(한 장에 여러 개), [작게][크게][정렬][글자색] = 지금 글. 글이 없으면 흐리게 두고 자리는 그대로. 글을 고쳐 쓰려면 글을 누른다.
  const has=_stHasT(m), al=has?(_stTxtObj(m)||{}).al:'c', inkK=m.card?'ink':'tink';
  const sticker=_st.i===0?b('sticker','<path d="M12 21.5s7-6.3 7-11.8a7 7 0 1 0-14 0c0 5.5 7 11.8 7 11.8Z"/><circle cx="12" cy="9.7" r="2.2"/>','스티커',_mkSticker):'';
  const txt=b('text','<path d="M5 6h14M12 6v13"/>','글')
    +b('tsm','<path d="M4 18 8.5 6h1L14 18M5.6 14h6.8"/><path d="M17 12h4"/>','작게',false,!has)+b('tlg','<path d="M3 18 7.5 6h1L13 18M4.6 14h6.8"/><path d="M16 12h5M18.5 9.5v5"/>','크게',false,!has)
    +b('tal',({l:'<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',r:'<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'})[al]||'<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',({l:'왼쪽',r:'오른쪽'})[al]||'가운데',false,!has)
    +b(inkK,'<path d="M6 19 11 5h2l5 14M8 14h8"/>','글자색',_st.tool===inkK,!has&&!m.card);
  if(m.card) el.innerHTML=txt+b('bg','<rect x="4" y="4" width="16" height="16" rx="3"/>','바탕색',_st.tool==='bg')+sticker;
  else el.innerHTML=txt+b('filter','<circle cx="9" cy="10" r="5.5"/><circle cx="15" cy="10" r="5.5"/><circle cx="12" cy="15.5" r="5.5"/>','필터',_st.tool==='filter')
    +b('adjust','<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>','보정',_st.tool==='adjust')
    +b('ratio','<path d="M7 3v14h14"/><path d="M3 7h14v14"/>','자르기',_st.tool==='ratio')+sticker;
  el.classList.remove('many'); el.dataset.n=el.children.length;
}
function stTool(k){
  const m=_stCur(); if(!m) return;
  if(k==='text'){ stEditStart(true); return; }
  const tx=['tsm','tlg','tal','tink'].includes(k);
  if(tx && !_stHasT(m)){ toast('먼저 [글]을 눌러 글을 써 주세요'); return; }
  if((tx||k==='ink') && _stCnt(m)>1 && !_st.sel){ _st.sel=true; _stDecor(); }   // 글이 여럿이면 어느 글이 바뀌는지 테두리로 보여 준다
  if(k==='tsm'||k==='tlg'){ const o=_stTxtObj(m); o.k=Math.max(0.4,Math.min(2.6,(o.k||1)*(k==='tlg'?1.12:1/1.12))); _stTxtSaved(m); _stRedraw(); return; }
  if(k==='tal'){ const o=_stTxtObj(m); o.al=o.al==='c'?'l':o.al==='l'?'r':'c'; o.x=o.al==='l'?0:o.al==='r'?1:.5; _stTxtSaved(m); _stRedraw(); _stTools(); return; }
  if(k==='sticker'){ _mkSticker=!_mkSticker; _mkStickerPrev=null; _mkStickerPos=null; _stTools(); _stDecor(); return; }
  if(!['tink','ink'].includes(k)) _st.sel=false;
  const wasCrop=_stCropping();
  _st.tool = _st.tool===k ? null : k; _st.fxAmt=false;
  if(wasCrop!==_stCropping()){ _stRender(); return; }
  _stTools(); _stPanel(); _stDecor();
}
// 아래 칸(버튼을 고르면 나오는 것)
function _stPanel(){
  const el=document.getElementById('stPanel'), m=_stCur(); el.innerHTML='';
  if(!m || _st.edit || !_st.tool) return;
  const t=_st.tool;
  if(t==='filter'){
    const fx=_stFx(m.st&&m.st.fx), th=m._th||'';
    el.innerHTML=`<div class="st-fx">${_FX_PRESETS.map(p=>`<button class="${fx.p===p.k?'on':''}" onclick="stFx('${p.k}')"><i style="background-image:url(${th});filter:${_fxCss({p:p.k,b:1,c:1,s:1})}"></i><small>${p.n}</small></button>`).join('')}</div>`
      +(_st.fxAmt&&fx.p!=='none'?`<div class="st-sl"><small>세기</small><input type="range" min="0" max="100" value="${Math.round((fx.a!=null?fx.a:1)*100)}" oninput="stFxAmt(this.value)"><b>${Math.round((fx.a!=null?fx.a:1)*100)}</b></div>`:'');
  } else if(t==='adjust'){
    const fx=_stFx(m.st&&m.st.fx), a=_ADJ.find(x=>x.k===_st.adjK)||_ADJ[0], u=_adjToUi(a,fx[a.k]);
    el.innerHTML=`<div class="st-adj">${_ADJ.map(x=>`<button class="${x.k===a.k?'on':''}${Math.abs(fx[x.k]-1)>0.004?' chg':''}" onclick="stAdjPick('${x.k}')">${_stIc(x.ic,20)}<small>${x.n}</small></button>`).join('')}</div>
      <div class="st-sl"><small>${a.n}</small><input type="range" min="-100" max="100" value="${u}" oninput="stAdj(this.value)"><b>${u>0?'+':''}${u}</b></div>`;
  } else if(t==='ratio'){
    const r=_postRatio||1, on=k=>Math.abs(r-k)<0.01?'on':'';
    const orig=m._im?Math.max(0.8,Math.min(1.91,m._im.naturalWidth/m._im.naturalHeight)):1;
    el.innerHTML=`<div class="st-rt"><button class="${on(1)}" onclick="stRatio(1)">1:1</button><button class="${on(0.8)}" onclick="stRatio(0.8)">4:5</button><button class="${(on(1)||on(0.8))?'':'on'}" onclick="stRatio(${orig.toFixed(4)})">원본</button><button onclick="stRotate()">${_stIc('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',18)}돌리기</button></div><p class="st-note">끌어서 위치 · 두 손가락으로 크기 · 비율은 모든 장 같이</p>`;
  } else if(t==='bg'||t==='ink'||t==='tink'){
    const cur = t==='bg' ? (m.card&&m.card.bg) : _stInk(m);
    const cols = t==='bg' ? TC_COLORS.map(c=>c.bg) : TC_INK_COLS;
    el.innerHTML=`<div class="st-cols">${cols.map(c=>`<button class="${(cur||'').toLowerCase()===c.toLowerCase()?'on':''}" style="background:${c}" onclick="stColor('${t}','${c}')" aria-label="색"></button>`).join('')}</div>`;
  }
}

// ── 모양 맞추기: 처음 고른 모양은 모두에, 그 뒤 다른 장에서 고치면 그 장만 ──
function _stLook(kind, m, fn){
  const L=_st.look, set=kind==='photo'?'fxSet':'cardSet', own=kind==='photo'?'fxOwner':'cardOwner';
  if(!L[set] || L[own]===m){
    L[set]=true; L[own]=m;
    selEdit.forEach(x=>{ if(x && _stKind(x)===kind && (x===m || !x.own)){ fn(x); if(x!==m) _stThumbSoon(x); } });
  } else { fn(m); m.own=true; }
  if(kind==='photo') L.fx=Object.assign({}, _stFx(m.st.fx)); else L.card={bg:m.card.bg, ink:m.card.ink};
  selEdit.forEach((x,i)=>{ if(i!==_st.i && x && _stKind(x)===kind) _stDrawSlide(i); });
  _stRedraw();
}
function stFx(k){ const m=_stCur(); if(!m||m.card) return;
  const cur=_stFx(m.st.fx);
  if(cur.p===k && k!=='none'){ _st.fxAmt=!_st.fxAmt; _stPanel(); return; }
  _st.fxAmt=false;
  _stLook('photo', m, x=>{ x.st=x.st||{}; x.st.fx=Object.assign(_stFx(x.st.fx), {p:k, a:1}); }); _stPanel(); }
function stFxAmt(v){ const m=_stCur(); if(!m) return; _stLook('photo', m, x=>{ x.st.fx=Object.assign(_stFx(x.st.fx), {a:v/100}); });
  const b=document.querySelector('#stPanel .st-sl b'); if(b) b.textContent=v; }
function stAdjPick(k){ _st.adjK=k; _stPanel(); }
function stAdj(u){ const m=_stCur(); if(!m) return; const a=_ADJ.find(x=>x.k===_st.adjK); const v=_adjFromUi(a,+u);
  _stLook('photo', m, x=>{ x.st=x.st||{}; const f=_stFx(x.st.fx); f[a.k]=v; x.st.fx=f; });
  const b=document.querySelector('#stPanel .st-sl b'); if(b) b.textContent=(u>0?'+':'')+u;
  document.querySelectorAll('#stPanel .st-adj button').forEach((el,i)=>el.classList.toggle('chg', Math.abs(_stFx(m.st.fx)[_ADJ[i].k]-1)>0.004)); }
// 색 고르기. 고른 글자색은 그 글에 그대로 남는다 — 바탕을 바꿔도 안 바뀐다(글자색과 바탕색이 같아져도 그대로, 12-25 사용자 '가').
// 글자색을 한 번도 안 고른 카드만 바탕 밝기에 맞춰 검정/흰색이 된다.
// (12-25 고장: 글이 적힌 카드에서 글자색을 고르면 넣자마자 지워서 ① 버튼이 먹통 ② 새 카드만 그 색 ③ 바탕을 바꾸면 글자색이 튀었다)
function stColor(t, c){ const m=_stCur(); if(!m) return;
  const ti=_stTi(m);
  if(t!=='bg' && (!m.card || ti>0)){   // 사진 위 글·카드에 더 넣은 글: 그 글만
    const o=_stTxtObj(m,ti); if(!o) return; o.ink=c; _stTxtSaved(m); _stRedraw(); _stPanel(); return; }
  _stLook('card', m, x=>{ if(t==='bg') x.card.bg=c; else x.card.ink=c; });
  try{ S.s('tcLast', Object.assign({}, _tcLast(), {bg:m.card.bg, ink:m.card.ink||null})); }catch(e){}
  _stPanel(); }
function stRatio(r){ _postRatio=+r; _stRender(); }
function stRotate(){ const m=_stCur(); if(!m||m.card) return; m.st=m.st||{}; m.st.rot=((m.st.rot||0)+1)%4; m.st.tx=0; m.st.ty=0; _stRedraw(); }
// 글 모양(크기·정렬·글자색)은 다음에 쓸 글도 그대로 시작
function _stTxtSaved(m){ const o=_stTxtObj(m); if(!o) return; try{ if(m.card) S.s('tcLast', Object.assign({}, _tcLast(), {k:o.k, al:o.al})); else S.s('ovLast', {k:o.k, al:o.al, ink:o.ink}); }catch(e){} }

// ── 작은 사진 줄 ──
function _stThumbSoon(m){ clearTimeout(m._thT); m._thT=setTimeout(()=>{
  const cv=document.createElement('canvas'); cv.width=120; cv.height=Math.round(120/(_postRatio||1));
  const raw=Object.assign({}, m, m.card?{}:{more:null, st:Object.assign({}, m.st, {fx:null, ov:null})});
  _stPaint(cv, raw, true, ()=>{ m._th=cv.toDataURL('image/jpeg',0.7);
    if(!m.card){ _stPaint(cv, m, true, ()=>{ m._thF=cv.toDataURL('image/jpeg',0.7); _stStrip(); if(_st.tool==='filter'&&m===_stCur()) _stPanel(); }); }
    else { m._thF=m._th; _stStrip(); } });
},120); }
function _stStrip(){
  const el=document.getElementById('stStrip'); if(!el) return;
  const th=selEdit.map((m,i)=>`<div class="st-th${i===_st.i?' on':''}" data-i="${i}"${m._thF?` style="background-image:url(${m._thF})"`:''}></div>`).join('');
  el.innerHTML=th+(selEdit.length<MAX_IMGS?`<button class="st-add" onclick="stAddMenu(this)" aria-label="사진·글 카드 넣기">${_stIc('<path d="M12 5v14M5 12h14"/>',22)}</button>`:'');
  _stStripDrag(el);
}
function stGo(i){ const tr=document.getElementById('stTrack'); if(!tr) return; tr.scrollTo({left:i*tr.clientWidth, behavior:'smooth'}); _stSetI(i); }
function _stSetI(i){
  if(i===_st.i) return;
  if(_st.edit) stEditEnd();
  _st.i=i; _st.sel=false; _st.fxAmt=false; _st.tiM=null;
  _st.look.fxOwner=null; _st.look.cardOwner=null;   // 다른 장으로 넘어가면 '모두에 적용' 시간은 끝
  if(_st.tool && _stCur() && ((_stCur().card && !['bg','ink'].includes(_st.tool)) || (!_stCur().card && ['bg','ink'].includes(_st.tool)) || (_st.tool==='tink' && !_stHasT(_stCur())))) _st.tool=null;
  document.querySelectorAll('#stTrack .st-rm').forEach(e=>e.remove());
  const box=document.querySelector(`#stTrack .st-slide[data-i="${i}"] .st-box`); if(box) box.insertAdjacentHTML('beforeend','<button class="st-rm" onclick="stRemove()" aria-label="이 장 빼기">'+_stIc('<path d="M6 6l12 12M18 6 6 18"/>',16)+'</button>');
  document.querySelectorAll('#stTrack .st-txh,#stTrack .st-pan,#stTrack .st-stk').forEach(e=>e.remove());
  _stDots(); _stTools(); _stPanel(); _stStrip(); _stDecor(); _stHead();
}
function _stOnScroll(){ const tr=document.getElementById('stTrack'); if(!tr||!tr.clientWidth) return; const i=Math.round(tr.scrollLeft/tr.clientWidth); if(i>=0&&i<selEdit.length) _stSetI(i); }
// 꾹 눌러 끌면 순서 바꾸기, 짧게 누르면 그 장으로
function _stStripDrag(el){
  el.querySelectorAll('.st-th').forEach(t=>{
    let timer=null, drag=false, sx=0;
    t.onpointerdown=e=>{ sx=e.clientX; drag=false; timer=setTimeout(()=>{ drag=true; t.classList.add('drag'); try{ t.setPointerCapture(e.pointerId); }catch(_){} try{ navigator.vibrate&&navigator.vibrate(15); }catch(_){} },260); };
    t.addEventListener('touchmove',e=>{ if(drag) e.preventDefault(); },{passive:false});
    t.onpointermove=e=>{ if(!drag){ if(Math.abs(e.clientX-sx)>8){ clearTimeout(timer); } return; } e.preventDefault(); t.style.transform=`translateX(${e.clientX-sx}px)`; };
    t.onpointerup=e=>{ clearTimeout(timer); const from=+t.dataset.i;
      if(!drag){ if(Math.abs(e.clientX-sx)<8) stGo(from); return; }
      drag=false; t.classList.remove('drag'); t.style.transform='';
      const ths=[...el.querySelectorAll('.st-th')]; let to=from;
      ths.forEach((x,k)=>{ const r=x.getBoundingClientRect(); if(e.clientX>=r.left && e.clientX<=r.right) to=k; });
      if(e.clientX>ths[ths.length-1].getBoundingClientRect().right) to=ths.length-1;
      if(to!==from){ const a=selEdit.splice(from,1)[0], b=selImgs.splice(from,1)[0]; selEdit.splice(to,0,a); selImgs.splice(to,0,b); _st.i=to; _stRender(); }
    };
    t.onpointercancel=()=>{ clearTimeout(timer); drag=false; t.classList.remove('drag'); t.style.transform=''; };
  });
}

// ── 넣기 ──
function stAddMenu(anchor){
  let m=document.getElementById('mkAddPop');
  if(!m){ m=document.createElement('div'); m.id='mkAddPop'; m.className='mk-add-pop'; document.body.appendChild(m);
    document.addEventListener('pointerdown',e=>{ const mm=document.getElementById('mkAddPop'); if(mm&&mm.classList.contains('on')&&!mm.contains(e.target)&&!e.target.closest('.st-add,.st-empty,.img-add')) mm.classList.remove('on'); },true); }
  if(m.classList.contains('on')){ m.classList.remove('on'); return; }
  const go=f=>`onclick="document.getElementById('mkAddPop').classList.remove('on');${f}"`;
  m.innerHTML=`<button ${go("document.getElementById('fileIn').click()")}>${_stIc('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8 8.5"/>',20)}앨범에서</button>`
   +`<button ${go("stAddCard(true)")}>${_stIc('<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 9h8M12 9v7"/>',20)}글 카드</button>`
   +`<button ${go("document.getElementById('fileCam').click()")}>${_stIc('<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4Z"/><circle cx="12" cy="13.2" r="3.4"/>',20)}카메라</button>`;
  m.classList.add('on'); m.style.zIndex=450;
  const r=anchor.getBoundingClientRect(), mw=m.offsetWidth, mh=m.offsetHeight, vw=window.innerWidth;
  let left=Math.min(Math.max(8, r.left+r.width/2-mw/2), vw-mw-8), top=r.top-mh-8;
  if(anchor.id==='stEmpty'){ left=(vw-mw)/2; top=r.top+r.height/2-mh/2; }
  if(top<8) top=r.bottom+8;
  m.style.left=left+'px'; m.style.top=top+'px';
}
// 새 카드는 바로 앞 카드와 똑같은 바탕색·글자색으로 시작(12-25 사용자 — 글자색이 앞 카드와 다르게 나왔다). 이 글의 첫 카드면 마지막에 쓴 모양.
// 글자색을 직접 안 고른 카드(ink 없음)를 따라 하면 새 카드도 '바탕에 맞춘 검정/흰색'.
function _stNewCard(){ const last=_tcLast(); let p=null;
  for(let i=selEdit.length-1;i>=0;i--) if(selEdit[i]&&selEdit[i].card){ p=selEdit[i].card; break; }
  if(!p) p=_st.look.card||{bg:_tcLastBg(), ink:last.ink};
  return {card:{txt:'', bg:p.bg||'#FFFFFF', ink:p.ink||undefined, x:.5, y:.5, k:last.k||1, al:'c'}}; }
function stAddCard(edit){
  if(selEdit.length>=MAX_IMGS){ toast(`최대 ${MAX_IMGS}장까지예요`); return; }
  selEdit.push(_stNewCard()); selImgs.push('');
  _st.i=selEdit.length-1; _st.tool=null; _st.sel=false; _stRender();
  if(edit) stEditStart();
}
function stRemove(){
  const i=_st.i; if(i<0||i>=selEdit.length) return;
  if(_st.edit) stEditEnd();
  selEdit.splice(i,1); selImgs.splice(i,1);
  if(!selEdit.length){ _postRatio=1; if(postKind==='moment') selEdit.push(_stNewCard()), selImgs.push(''); }
  _st.i=Math.min(i, selEdit.length-1); _st.sel=false; _st.tool=null; _stRender(); _updateSubBtn();
}
// 앨범·카메라: 편집 창 없이 바로 장으로(처음 고른 모양을 따라 시작)
function onFileIn(e){
  let files=Array.from(e.target.files||[]); e.target.value='';
  if(!files.length) return;
  // 모먼트에 미리 깔린 빈 카드만 있으면 사진이 그 자리를 대신한다
  if(selEdit.length===1 && selEdit[0].card && !_stHasT(selEdit[0])){ selEdit=[]; selImgs=[]; }
  const room=MAX_IMGS-selEdit.length;
  if(room<=0){ toast(`최대 ${MAX_IMGS}장까지예요`); return; }
  files=files.filter(f=>/^image\//.test(f.type||'') && f.size<=15*1024*1024);
  if(!files.length){ toast('이미지 파일(15MB 이하)만 넣을 수 있어요'); _stRender(); return; }
  if(files.length>room){ toast(`최대 ${MAX_IMGS}장이라 ${room}장만 넣었어요`); files=files.slice(0,room); }
  const res=new Array(files.length); let left=files.length; const base=selEdit.length;
  const done=()=>{ if(--left) return;
    const list=res.filter(Boolean); if(!list.length){ toast('사진을 불러오지 못했어요'); _stRender(); return; }
    const first=!selEdit.some(m=>!m.card);
    list.forEach(src=>{ selEdit.push({src, st:{rot:0, fx:_st.look.fx?Object.assign({},_st.look.fx):{p:'none',b:1,c:1,s:1}}}); selImgs.push(src); });
    if(first && base===0){ const im=new Image(); im.onload=()=>{ _postRatio=Math.abs(im.naturalWidth/im.naturalHeight-1)<0.12?1:(im.naturalWidth<im.naturalHeight?0.8:1); _st.i=base; _stRender(); }; im.src=list[0]; }
    _st.i=base; _st.tool=null; _st.sel=false; _stRender(); _updateSubBtn();
  };
  files.forEach((f,k)=>{ const r=new FileReader();
    r.onload=ev=>_downscaleImage(ev.target.result,1600,0.9,small=>{ res[k]=small||ev.target.result; done(); });
    r.onerror=()=>{ res[k]=null; done(); }; r.readAsDataURL(f); });
}

// ── 사진 위를 톡 → 글쓰기 / 글 고르기 ──
function _stTrackDown(e){ if(e.target.closest('.st-rm,.st-txh,.st-pan')) return; _st._td={x:e.clientX, y:e.clientY, t:Date.now(), sl:document.getElementById('stTrack').scrollLeft}; }
function _stTrackUp(e){
  const d=_st._td; _st._td=null; if(!d) return;
  if(Math.hypot(e.clientX-d.x, e.clientY-d.y)>8 || Date.now()-d.t>450 || Math.abs(document.getElementById('stTrack').scrollLeft-d.sl)>4) return;
  const sl=e.target.closest('.st-slide'); if(!sl || +sl.dataset.i!==_st.i) return;
  _stTap();
}
// 글 밖(사진·카드 바탕)을 톡: 글이 없으면 바로 쓰기, 글을 골라 둔 상태면 고르기 풀기, 그 밖엔 아무 일 없음
// (12-24 영상: 스티커를 만지려고 사진을 눌렀는데 글이 골라지고 한 번 더 누르자 키보드가 떴다)
function _stTap(){
  const m=_stCur(); if(!m || _st.edit) return;
  if(_st.sel){ _st.sel=false; _st.tool=null; _stTools(); _stPanel(); _stDecor(); return; }
  if(_st.tool){ _st.tool=null; _stTools(); _stPanel(); _stDecor(); return; }   // 열린 칸이 있으면 닫기
  if(!_stHasT(m)) stEditStart(true);
}
// 글 자체를 톡: 한 번 = 고르기, 고른 글을 한 번 더 = 고쳐 쓰기
// 글이 여럿이면 누른 그 글이 '지금 글'이 된다(was = 누르기 전에 이미 그 글을 골라 둔 상태였나)
function _stTextTap(was){
  const m=_stCur(); if(!m || _st.edit) return;
  if(!was){ _st.sel=true; if(!['tink','ink'].includes(_st.tool)) _st.tool=null; _stTools(); _stPanel(); _stDecor(); return; }
  stEditStart();
}
// 글 손잡이: 끌면 옮기기(가운데 가까이 딱 붙음·안내선), 휴지통에 놓으면 지우기, 톡 = 고르기/고쳐 쓰기
function _stTxhInit(h){
  const pts=new Map(); let st=null;
  h.addEventListener('pointerdown',e=>{ e.stopPropagation(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); try{ h.setPointerCapture(e.pointerId); }catch(_){}
    const m=_stCur(), ti=+h.dataset.ti||0;
    if(pts.size===1){ const was=_st.sel && _stTi(m)===ti; _stSetTi(m,ti); const L0=_stLayout(m,null,ti);
      st={mode:'tap', was, x0:e.clientX, y0:e.clientY, ox:L0.cx/_st.W, oy:L0.cy/_st.H, t:Date.now(), box:h.parentElement}; }
    else if(pts.size===2){ const a=[...pts.values()], o=_stTxtObj(m); st={mode:'pinch', box:h.parentElement, d0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, k0:o.k}; }
    _st._drag=true; });
  h.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)||!st) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); e.preventDefault();
    const m=_stCur(), o=_stTxtObj(m);
    if(st.mode==='pinch' && pts.size>=2){ const a=[...pts.values()]; o.k=Math.max(0.4,Math.min(2.6, st.k0*Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/st.d0)); _stRedraw(); return; }
    const dx=e.clientX-st.x0, dy=e.clientY-st.y0;
    if(st.mode==='tap' && Math.hypot(dx,dy)>6){ st.mode='drag'; _st.sel=true; document.getElementById('stRoot').classList.add('dragging');
      st.box.querySelectorAll('.st-txh').forEach(x=>x.classList.toggle('sel', x===h)); }
    if(st.mode!=='drag') return;
    let nx=st.ox+dx/_st.W, ny=st.oy+dy/_st.H; const box=st.box, SN=0.035;
    const sv=Math.abs(nx-.5)<SN, sh=Math.abs(ny-.5)<SN; if(sv) nx=.5; if(sh) ny=.5;
    box.classList.toggle('st-snv', sv); box.classList.toggle('st-snh', sh);
    o.x=Math.max(0,Math.min(1,nx)); o.y=Math.max(0,Math.min(1,ny));
    document.getElementById('stTrash').classList.toggle('hot', _stOnTrash(e));
    _stRedraw(); });
  const up=e=>{ pts.delete(e.pointerId); if(pts.size) return; const s=st; st=null; _st._drag=false; if(!s) return;
    const onTrash=s.mode==='drag' && _stOnTrash(e);   // 휴지통을 감추기 전에 먼저 잰다(감춘 뒤엔 자리가 0이라 늘 '아님'이 나와 글이 안 지워졌다)
    const root=document.getElementById('stRoot'); root.classList.remove('dragging'); document.getElementById('stTrash').classList.remove('hot');
    if(s.box) s.box.classList.remove('st-snv','st-snh');
    if(s.mode==='drag'){ if(onTrash){ const m=_stCur(); _stDelBox(m,_stTi(m)); _st.sel=false; toast('글을 지웠어요'); } _stTools(); _stPanel(); _stDrawSlide(_st.i); _stHead(); return; }
    if(s.mode==='tap' && Date.now()-s.t<450) _stTextTap(s.was); else { _stTools(); _stDecor(); } };
  h.addEventListener('pointerup',up); h.addEventListener('pointercancel',up);
}
// ── 장소·시간 스티커: 글처럼 끌어 옮긴다(12-24 사용자 결정 '나'). 가운데 안내선·휴지통(놓으면 스티커 끔)도 글과 같다 ──
// 화면의 딱지 크기·자리는 올릴 때 그려 넣는 것(_mkStickerMake — 사진 폭 360 기준)과 같은 비율
function _stStkPlace(s){
  const W=_st.W, H=_st.H, k=W/360, w=s.offsetWidth, h=s.offsetHeight, mg=4*k, P=_mkStickerPos;
  const l=P?P.x*W-w/2:12*k, t=P?P.y*H-h/2:H-h-12*k;
  s.style.left=Math.max(mg,Math.min(W-w-mg,l))+'px'; s.style.top=Math.max(mg,Math.min(H-h-mg,t))+'px';
}
function _stStkInit(s){
  let st=null;
  const ctr=box=>{ const r=s.getBoundingClientRect(), b=box.getBoundingClientRect(); return {x:(r.left+r.width/2-b.left)/_st.W, y:(r.top+r.height/2-b.top)/_st.H}; };
  s.addEventListener('pointerdown',e=>{ e.stopPropagation(); try{ s.setPointerCapture(e.pointerId); }catch(_){}
    const box=s.parentElement, c=ctr(box); st={x0:e.clientX, y0:e.clientY, cx:c.x, cy:c.y, drag:false, box}; });
  s.addEventListener('pointermove',e=>{ if(!st) return; e.preventDefault();
    const dx=e.clientX-st.x0, dy=e.clientY-st.y0;
    if(!st.drag){ if(Math.hypot(dx,dy)<6) return; st.drag=true; document.getElementById('stRoot').classList.add('dragging'); }
    let nx=st.cx+dx/_st.W, ny=st.cy+dy/_st.H; const SN=0.035, sv=Math.abs(nx-.5)<SN, sh=Math.abs(ny-.5)<SN; if(sv) nx=.5; if(sh) ny=.5;
    st.box.classList.toggle('st-snv', sv); st.box.classList.toggle('st-snh', sh);
    _mkStickerPos={x:Math.max(0,Math.min(1,nx)), y:Math.max(0,Math.min(1,ny))}; _stStkPlace(s);
    document.getElementById('stTrash').classList.toggle('hot', _stOnTrash(e)); });
  const up=e=>{ const q=st; st=null; if(!q) return;
    const onTrash=q.drag && _stOnTrash(e);
    document.getElementById('stRoot').classList.remove('dragging'); document.getElementById('stTrash').classList.remove('hot'); q.box.classList.remove('st-snv','st-snh');
    if(!q.drag) return;
    _mkStickerPrev=null;
    if(onTrash){ _mkSticker=false; _mkStickerPos=null; _stTools(); _stDecor(); return; }
    _mkStickerPos=ctr(q.box); };   // 틀 안으로 눌러 넣은 실제 자리로 적어 둔다
  s.addEventListener('pointerup',up); s.addEventListener('pointercancel',up);
}
function _stOnTrash(e){ const t=document.getElementById('stTrash'); if(!t||!e) return false; const r=t.getBoundingClientRect(); return Math.hypot(e.clientX-(r.left+r.width/2), e.clientY-(r.top+r.height/2))<52; }
// 자르기 칸이 열려 있을 때: 사진을 끌어 위치, 두 손가락으로 확대
function _stCropping(){ const m=_stCur(); return _st.tool==='ratio' && !!m && !m.card; }
// 틀 밖으로 나간 사진을 어둡게(사진 칸 위에 덮는 그림 — 틀 자리는 비워 둔다)
function _stGhost(){
  const view=document.getElementById('stView'); let g=document.getElementById('stGhost');
  const m=_stCur();
  if(!_stCropping() || !m || !m._im){ if(g) g.remove(); return; }
  const box=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-box`); if(!box) return;
  if(!g){ g=document.createElement('canvas'); g.id='stGhost'; view.appendChild(g); }
  const vr=view.getBoundingClientRect(), br=box.getBoundingClientRect(), d=_stDpr();
  const VW=Math.round(vr.width), VH=Math.round(vr.height);
  if(g.width!==Math.round(VW*d)||g.height!==Math.round(VH*d)){ g.width=Math.round(VW*d); g.height=Math.round(VH*d); g.style.width=VW+'px'; g.style.height=VH+'px'; }
  const c=g.getContext('2d'); c.setTransform(d,0,0,d,0,0); c.clearRect(0,0,VW,VH);
  const im=m._im, st=m.st||{}, W=_st.W, H=_st.H, iw=im.naturalWidth, ih=im.naturalHeight;
  const sc=Math.max(W/iw,H/ih)*Math.max(1,Math.min(4,st.f||1)), dW=iw*sc, dH=ih*sc, mx=(dW-W)/2, my=(dH-H)/2;
  const tx=Math.max(-mx,Math.min(mx,(st.tx||0)*W)), ty=Math.max(-my,Math.min(my,(st.ty||0)*H));
  const bx=br.left-vr.left, by=br.top-vr.top;
  c.globalAlpha=.38; c.drawImage(im, bx+(W-dW)/2+tx, by+(H-dH)/2+ty, dW, dH); c.globalAlpha=1;
  c.clearRect(bx, by, W, H);
}
function _stPanInit(p){
  const pts=new Map(); let st=null;
  p.addEventListener('pointerdown',e=>{ e.stopPropagation(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); try{ p.setPointerCapture(e.pointerId); }catch(_){}
    const s=_stCur().st; if(pts.size===1) st={m:'mv', x0:e.clientX, y0:e.clientY, tx:s.tx||0, ty:s.ty||0};
    else { const a=[...pts.values()]; st={m:'zm', d0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, f0:s.f||1}; } });
  p.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)||!st) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); e.preventDefault();
    const m=_stCur(), s=m.st;
    if(st.m==='zm' && pts.size>=2){ const a=[...pts.values()]; s.f=Math.max(1,Math.min(4, st.f0*Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/st.d0)); }
    else if(st.m==='mv'){ s.tx=st.tx+(e.clientX-st.x0)/_st.W; s.ty=st.ty+(e.clientY-st.y0)/_st.H; }
    _stClampPan(m); _stRedraw(); });
  const up=e=>{ pts.delete(e.pointerId); if(!pts.size) st=null; };
  p.addEventListener('pointerup',up); p.addEventListener('pointercancel',up);
  p.addEventListener('wheel',e=>{ e.preventDefault(); const m=_stCur(); m.st.f=Math.max(1,Math.min(4,(m.st.f||1)*(e.deltaY<0?1.08:1/1.08))); _stClampPan(m); _stRedraw(); },{passive:false});
}
function _stClampPan(m){ const im=m._im; if(!im) return; const s=m.st, W=_st.W, H=_st.H;
  const base=Math.max(W/im.naturalWidth, H/im.naturalHeight), f=s.f||1, mx=(im.naturalWidth*base*f-W)/2/W, my=(im.naturalHeight*base*f-H)/2/H;
  s.tx=Math.max(-mx,Math.min(mx,s.tx||0)); s.ty=Math.max(-my,Math.min(my,s.ty||0)); }

// ── 글쓰기 ──
// add = [글] 버튼(또는 글 없는 장을 톡): 글 상자를 하나 더 만들어 쓴다. 첫 글 자리가 비어 있으면 그 자리부터.
function stEditStart(add){
  const m=_stCur(); if(!m) return;
  if(add && _stHasTi(m,0) && _stN(m)>=ST_MAXT){ toast(`글은 한 장에 ${ST_MAXT}개까지 넣을 수 있어요`); return; }
  if(_stCropping()){ _st.tool=null; _stRender(); }   // 자르기 칸(작은 틀)에서 바로 글 쓰기로 가면 틀을 원래 크기로
  const box=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-box`); if(!box) return;
  if(add){
    if(!_stHasTi(m,0)) _stSetTi(m,0);
    else { const p=_stTxtObj(m)||_stTxtObj(m,0);   // 새 글은 방금 만진 글과 같은 크기·색으로 시작(카드는 카드 글자색을 따른다)
      (m.more=m.more||[]).push({t:'', x:.5, y:.5, k:p.k||1, al:'c', ink:m.card?null:(p.ink||'#FFFFFF')}); _stSetTi(m,m.more.length); }
  }
  const ti=_stTi(m); _stSetTi(m,ti);
  _st.edit=true; _st._edT=Date.now(); _st.sel=true; _st.tool=null; _st.editNew=!_stHasTi(m,ti); _st._kbOpen=false;
  if(_st.editNew){ const o=_stTxtObj(m,ti); o.x=.5; }
  let ta=document.getElementById('stTa');
  if(!ta){ ta=document.createElement('textarea'); ta.id='stTa'; ta.setAttribute('autocapitalize','off'); ta.setAttribute('rows','1'); ta.maxLength=200;
    ta.addEventListener('input',()=>{ _stSetT(_stCur(), ta.value); _stEditLayout(); });
    ta.addEventListener('blur',()=>{ if(Date.now()-_st._edT<600){ setTimeout(()=>{ if(_st.edit) try{ ta.focus({preventScroll:true}); }catch(_){} },0); return; } setTimeout(()=>{ if(_st.edit && document.activeElement!==ta) stEditEnd(); },180); }); }
  box.appendChild(ta); ta.value=_stGetT(m);
  ta.placeholder='글을 써 보세요';
  document.getElementById('stRoot').classList.add('typing');
  _stTools(); _stPanel(); _stDecor();
  _stEditLayout();
  try{ ta.focus({preventScroll:true}); }catch(_){ ta.focus(); }
  const n=ta.value.length; try{ ta.setSelectionRange(n,n); }catch(_){}
  document.getElementById('stNextBtn').textContent=postKind==='moment'?'게시':'다음';
}
// 쓰는 동안 글은 '보이는 칸'(키보드 위) 가운데 — 사진은 그대로
function _stEditLayout(){
  if(!_st.edit) return;
  const m=_stCur(), box=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-box`), ta=document.getElementById('stTa'); if(!m||!box||!ta) return;
  const br=box.getBoundingClientRect(), vv=window.visualViewport, vb=Math.min(br.bottom, (vv?vv.offsetTop+vv.height:window.innerHeight)-14);
  const o=_stTxtObj(m), realY=o.y, L0=_stLayout(m), half=L0.h/2+8;
  let ey = _st.editNew ? ((br.top+vb)/2-br.top)/_st.H : realY;
  if(br.top+ey*_st.H+half>vb) ey=Math.max(0.05,(vb-br.top-half)/_st.H);
  _st.editY=ey;
  const L=_stLayout(m, ey), ink=_stInk(m), dark=ink==='#111111';
  const bw=_st.W*0.84, tl=L.al==='l'?L.left:L.al==='r'?L.left+L.w-bw:L.cx-bw/2;
  Object.assign(ta.style,{left:tl+'px', width:bw+'px', fontSize:L.fs/1+'px', lineHeight:L.lh+'px', textAlign:L.al==='l'?'left':L.al==='r'?'right':'center',
    caretColor:ink, height:'auto'});
  ta.style.setProperty('--ph', dark?'rgba(0,0,0,.4)':'rgba(255,255,255,.85)');
  ta.style.setProperty('--phs', (!m.card && !dark)?'0 1px 6px rgba(0,0,0,.75)':'none');
  const th=Math.max(L.lh, ta.scrollHeight); ta.style.height=th+'px'; ta.style.top=Math.max(0,Math.min(_st.H-th, L.cy-th/2))+'px';
  _stDrawSlide(_st.i);
}
function stEditEnd(){
  if(!_st.edit) return;
  const m=_stCur(), ta=document.getElementById('stTa');
  _st.edit=false; _st.editY=null;
  if(ta){ const v=ta.value; ta.remove(); if(m) _stSetT(m, v.replace(/\s+$/,'')); }
  document.getElementById('stRoot').classList.remove('typing');
  try{ document.activeElement&&document.activeElement.blur&&document.activeElement.blur(); }catch(_){}
  if(m){ const ti=_stTi(m);
    if(_stHasTi(m,ti)){ const o=_stTxtObj(m,ti); if(_st.editNew){ o.x=.5; o.al='c'; o.y=_stFreeY(m,ti); } _st.sel=true; _stTxtSaved(m); }   // 새 글은 가운데로(다른 글이 있으면 그 아래 빈 자리)
    else { _st.sel=false; _stDelBox(m,ti); } }   // 아무것도 안 쓴 글 상자는 없앤다
  _st.editNew=false;
  _stDrawSlide(_st.i); _stTools(); _stPanel(); _stHead();
}

// ── 넘어가기 ──
// 빈 카드는 빼고, 모든 장을 올릴 그림(1080px)으로 그린다
function _stCommit(cb){
  if(_st.edit) stEditEnd();
  for(let i=selEdit.length-1;i>=0;i--){ const m=selEdit[i]; if(m.card && !_stHasT(m)){ selEdit.splice(i,1); selImgs.splice(i,1); } }
  if(!selEdit.length){ _postRatio=1; cb(); return; }
  let left=selEdit.length; const r=_postRatio||1;
  selEdit.forEach((m,i)=>{ const cv=document.createElement('canvas'); cv.width=CROP_OUT_W; cv.height=Math.round(CROP_OUT_W/r);
    _stPaint(cv, m, false, ()=>{ selImgs[i]=cv.toDataURL('image/jpeg',0.86); if(!m.card){ m.st=Object.assign({},m.st,{rk:undefined}); } if(--left===0) cb(); }); });
}
function _stMomentEmpty(){ return !selEdit.some(m=>!m.card||_stHasT(m)); }
function stNext(){
  if(_st.edit){ stEditEnd(); return; }   // 쓰는 중 = 쓰기만 끝(12-24 사용자)
  if(postKind==='moment'){
    if(_stMomentEmpty()){ toast('카드에 글을 쓰거나 사진을 넣어 주세요'); return; }
    _stCommit(()=>{ _updateSubBtn(); doPost(); });
    return;
  }
  _stCommit(()=>{ _updateSubBtn(); mkGoStep(3); });
}
function stPreview(){
  if(_st.edit) stEditEnd();
  if(_stMomentEmpty()){ toast('카드에 글을 쓰거나 사진을 넣으면 미리 볼 수 있어요'); return; }
  _stCommit(()=>{ _updateSubBtn(); mkPreview(); setTimeout(()=>{ if(postKind==='moment'&&!selEdit.length) stAddCard(false); else _stRender(); },60); });
}

// ── 기존 글쓰기 흐름에 끼우기 ──
_mkAutoCardNeeded=function(){ return false; };   // 본문을 카드로 바꾸는 일은 없앴다(12-24 — 모먼트는 본문 단계가 없음, 핀 본문은 글 그대로)
_renderImgPreview=(function(prev){ return function(){ try{ prev(); }catch(e){} if(_stOn()) _stRender(); }; })(_renderImgPreview);
mkAddMenu=stAddMenu;
_mkStepUI=(function(prev){ return function(){ prev();
  const mo=postKind==='moment', lbl=document.getElementById('mkStepLbl');
  if(lbl){ const nm={1:'위치',2:'꾸미기',3:'글'}[_mkStep]; lbl.textContent=`${nm} · ${_mkStep}/${mo?2:3}`; }
  const sc=document.getElementById('s-post'); if(sc) sc.dataset.kind=postKind;
  const r=document.getElementById('stRoot');
  if(_stOn()){ if(!r||!r.classList.contains('on')) setTimeout(_stEnter,0); }
  else if(r){ if(_st.edit) stEditEnd(); r.classList.remove('on'); const pop=document.getElementById('mkAddPop'); if(pop) pop.classList.remove('on'); }
}; })(_mkStepUI);
function _stEnter(){
  if(!_stOn()) return;
  _st.tool=null; _st.sel=false; _st.edit=false;
  if(postKind==='moment' && !selEdit.length){ selEdit.push(_stNewCard()); selImgs.push(''); _st.i=0; }
  if(postKind==='pin'){ for(let i=selEdit.length-1;i>=0;i--) if(selEdit[i].card && !_stHasT(selEdit[i])){ selEdit.splice(i,1); selImgs.splice(i,1); } }
  _stRender();
}
mkGoStep=(function(prev){ return function(n, fromBack){ if(postKind==='moment' && n>2) n=2; return prev(n, fromBack); }; })(mkGoStep);
// 글쓰기를 떠나거나 다 올리면(rmImg) 모양 맞추기도 처음부터
rmImg=(function(prev){ return function(){ prev(); _st.look={fxSet:false, fx:null, fxOwner:null, cardSet:false, card:null, cardOwner:null}; _st.i=0; _st.ti=0; _st.tiM=null; _st.tool=null; _st.sel=false; _mkStickerPos=null; }; })(rmImg);
document.addEventListener('visibilitychange',()=>{ if(document.hidden && _st.edit) stEditEnd(); });
