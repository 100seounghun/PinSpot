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
let _st={i:0, ti:0, tiM:null, tool:null, sub:'ink', spec:null, sel:false, edit:false, editNew:false, editY:null, pan:false, fxAmt:false, adjK:'b',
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
  { const r=m.st.ov.r; m.st.ov=_ovNorm(m.st.ov); if(r) m.st.ov.r=r; } return m.st.ov;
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
// 가운데 높이 y(0~1)에 me 크기의 글을 두면 다른 글 상자와 겹치나
function _stHits(m, ti, y, me){
  const cy=y*_st.H, t=cy-me.h/2, bt=cy+me.h/2, l=me.left, r=me.left+me.w;
  for(let i=0;i<_stN(m);i++){ if(i===ti||!_stHasTi(m,i)) continue; const L=_stLayout(m,null,i); if(L && !(L.left+L.w<l-4 || L.left>r+4 || L.top+L.h<t-6 || L.top>bt+6)) return true; }
  return false;
}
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
// 사진 놓임새: 확대 f, 위치 tx·ty(틀 비율), 기울기 ang(도, -30~30), 좌우 반전 flip.
// 기울여도 틀에 빈 곳이 안 생기게 그만큼 키우고, 움직일 수 있는 범위도 기울어진 축에서 잰다
function _stGeo(m, im, W, H){
  const st=m.st||{}, iw=im.naturalWidth, ih=im.naturalHeight, th=(+st.ang||0)*Math.PI/180, c=Math.cos(th), s=Math.sin(th), ac=Math.abs(c), as=Math.abs(s);
  const base=Math.max((W*ac+H*as)/iw, (W*as+H*ac)/ih);
  // 전체 넣기(12-27 사용자 — 가로 사진을 잘리지 않게 다 넣고 싶다, 쇼츠에 가로 영상을 넣을 때처럼 남는 곳은 검정): 사진이 틀 안에 다 들어오는 가장 작은 크기 fmin(<1)까지 줄일 수 있다
  const fmin=Math.min(1, Math.min(W/(iw*ac+ih*as), H/(iw*as+ih*ac))/base);
  const f=st.fit?fmin:Math.max(fmin,Math.min(4,st.f||1)), dW=iw*base*f, dH=ih*base*f;
  const mx=Math.max(0,(dW-(W*ac+H*as))/2), my=Math.max(0,(dH-(W*as+H*ac))/2);
  let tx=(st.tx||0)*W, ty=(st.ty||0)*H, u=tx*c+ty*s, v=-tx*s+ty*c;
  u=Math.max(-mx,Math.min(mx,u)); v=Math.max(-my,Math.min(my,v));
  return {dW, dH, tx:u*c-v*s, ty:u*s+v*c, th, flip:!!st.flip, f, fmin, bars:f<0.999};
}
// 사진이 틀을 다 못 채울 때 남는 곳을 검정으로(사진 자리만 비우고 칠한다 — 필터를 입힌 뒤에도 검정 그대로)
const ST_BAR='#000';
function _stBars(c, g, W, H){ c.save(); c.beginPath(); c.rect(0,0,W,H); c.translate(W/2+g.tx, H/2+g.ty); if(g.th) c.rotate(g.th); c.rect(-g.dW/2,-g.dH/2,g.dW,g.dH); c.fillStyle=ST_BAR; c.fill('evenodd'); c.restore(); }
function _stFmin(m){ return (m&&m._im)?_stGeo(m,m._im,_st.W,_st.H).fmin:1; }
// 손가락·휠로 바꾼 확대값을 적는다: 다 보이는 크기 가까이면 '전체 넣기'로, 딱 채우는 크기(1) 가까이면 1로 붙는다
function _stSetF(m, f){ const lo=_stFmin(m); f=Math.max(lo,Math.min(4,f)); if(lo<0.999 && f<=lo*1.04){ m.st.fit=true; m.st.f=lo; } else { m.st.fit=false; m.st.f=Math.abs(f-1)<0.035?1:f; } }
// [전체] 버튼: 사진 전체가 보이게 ↔ 틀을 꽉 채우게
function stFit(){ const m=_stCur(); if(!m||m.card) return; m.st=m.st||{}; const lo=_stFmin(m);
  if(lo>=0.999){ toast('이 사진은 지금 비율에서 이미 다 보여요'); return; }
  if(m.st.fit){ m.st.fit=false; m.st.f=1; } else { m.st.fit=true; m.st.f=lo; }
  m.st.tx=0; m.st.ty=0; _stRedraw(); _stThumbSoon(m); _stPanel(); }
function _stDrawIm(c, im, g, W, H){ c.save(); c.translate(W/2+g.tx, H/2+g.ty); if(g.th) c.rotate(g.th); if(g.flip) c.scale(-1,1); c.drawImage(im, -g.dW/2, -g.dH/2, g.dW, g.dH); c.restore(); }
// ── 빛·알갱이를 덧입히는 필터(12-28 사용자 — 홍콩·햇살·필름) ──
// 색 바꾸기(_fxCss·_fxApply)를 끝낸 그림 위에 그림 겹치기만으로 입힌다 → 화면·작은 사진·올릴 그림이 같은 함수라 똑같이 나온다.
// 크기는 모두 사진 폭 W에 대한 비율이라 화면(작게)과 올릴 그림(1080)의 알갱이 굵기도 같다. 세기 = fx.a
let _fxTile=null;
function _fxNoise(){   // 알갱이 한 장(늘 같은 무늬 — 다시 그려도 지글거리지 않게)
  if(_fxTile) return _fxTile;
  const n=360, cv=document.createElement('canvas'); cv.width=cv.height=n; const c=cv.getContext('2d'), im=c.createImageData(n,n), d=im.data; let x=20261228;
  const rnd=()=>{ x^=x<<13; x^=x>>>17; x^=x<<5; return (x>>>0)/4294967296; };
  for(let i=0;i<d.length;i+=4){ const v=128+(rnd()+rnd()+rnd()-1.5)*150; d[i]=d[i+1]=d[i+2]=v<0?0:v>255?255:v; d[i+3]=255; }
  c.putImageData(im,0,0); return _fxTile=cv; }
function _fxLook(c, W, H, fx){
  const P=_FX_PRESETS.find(p=>p.k===fx.p), a=fx.a!=null?fx.a:1; if(!P||!P.look||a<=0) return;
  const D=Math.hypot(W,H), fill=(op,al,st)=>{ c.globalCompositeOperation=op; c.globalAlpha=al*a; c.fillStyle=st; c.fillRect(0,0,W,H); };
  const rad=(x,y,r,stops)=>{ const g=c.createRadialGradient(x,y,0,x,y,r); stops.forEach(([o,k])=>g.addColorStop(o,k)); return g; };
  // 밝은 곳만 번지게: 아주 작게 줄인 그림을 어둡게 눌러 밝은 곳만 남기고 크게 늘려 겹친다
  const bloom=(al,tint,cut)=>{ const w=Math.max(8,Math.round(W>H?40:40*W/H)), h=Math.max(8,Math.round(w*H/W)), m=document.createElement('canvas'), n=document.createElement('canvas');
    m.width=w*4; m.height=h*4; n.width=w; n.height=h; const x=m.getContext('2d'), y=n.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(c.canvas,0,0,w*4,h*4);
    x.globalCompositeOperation='multiply'; for(let i=0;i<cut;i++) x.drawImage(m,0,0); if(tint){ x.fillStyle=tint; x.fillRect(0,0,w*4,h*4); }
    y.imageSmoothingQuality='high'; y.drawImage(m,0,0,w,h); c.globalCompositeOperation='screen'; c.globalAlpha=al*a; c.imageSmoothingQuality='high'; c.drawImage(n,0,0,W,H); };
  const grain=al=>{ const t=_fxNoise(), z=t.width*W/620; c.globalCompositeOperation='overlay'; c.globalAlpha=al*a; for(let y=0;y<H;y+=z) for(let x=0;x<W;x+=z) c.drawImage(t,x,y,z+1,z+1); };
  const vig=(al,col)=>fill('multiply',al,rad(W/2,H/2,D*.62,[[0,'#fff'],[.5,'#fff'],[1,col]]));
  c.save();
  if(fx.p==='hk'){
    fill('multiply',.8,'#ffdfb4'); fill('screen',.9,'#071613'); fill('soft-light',.22,'#c2562c');
    bloom(.8,'#ff9c78',1); vig(.8,'#33291f'); grain(.34);
  } else if(fx.p==='sun'){
    fill('screen',.9,'#241a10'); fill('soft-light',.35,'#ffc978'); bloom(.45,'#ffe2b8',1);
    fill('screen',1,rad(W*.64,-H*.06,D*.95,[[0,'rgba(255,244,218,1)'],[.16,'rgba(255,232,190,.86)'],[.42,'rgba(255,205,140,.42)'],[.75,'rgba(255,190,120,.12)'],[1,'rgba(255,190,120,0)']])); grain(.1);
  } else if(fx.p==='film'){
    fill('multiply',.7,'#fff0cf'); fill('screen',.9,'#1f1510'); fill('soft-light',.2,'#c98a3a'); vig(.45,'#6b5844');
    const leak=c.createLinearGradient(0,0,W*.2,0); leak.addColorStop(0,'rgba(255,74,24,.85)'); leak.addColorStop(.3,'rgba(255,96,40,.4)'); leak.addColorStop(1,'rgba(255,120,60,0)'); fill('screen',.8,leak);
    fill('screen',.95,rad(0,H*.62,W*.24,[[0,'rgba(255,170,70,.9)'],[.5,'rgba(255,110,40,.4)'],[1,'rgba(255,90,30,0)']]));
    grain(.4);
    c.globalCompositeOperation='screen'; c.globalAlpha=.5*a; c.fillStyle='#f6e8cf'; let q=7; const r=()=>{ q=(q*16807)%2147483647; return q/2147483647; };   // 먼지 몇 점
    for(let i=0;i<26;i++){ const x=r()*W, y=r()*H, z=W*(.0008+r()*.0016); c.beginPath(); c.ellipse(x,y,z*(1+r()*2),z,r()*3,0,7); c.fill(); }
  }
  if(fx.p==='shake'){   // 손이 흔들린 사진: 비스듬한 한 방향으로 겹쳐 민다. 반씩 겹치며 거리를 두 배로 늘리면 몇 번만 겹쳐도 매끈하다. 세기 = 미는 길이
    const L=W*.062*a, th=-13*Math.PI/180, N=6, m=document.createElement('canvas'); m.width=W; m.height=H; const x=m.getContext('2d'), z=1+.05*a;
    x.imageSmoothingQuality='high'; x.drawImage(c.canvas,-W*(z-1)/2,-H*(z-1)/2,W*z,H*z);   // 가장자리에 덜 흔들린 띠가 남지 않게 조금 키운다
    const t=document.createElement('canvas'); t.width=W; t.height=H; const y=t.getContext('2d');
    for(let i=0;i<N;i++){ const d=L*Math.pow(2,i)/Math.pow(2,N), dx=Math.cos(th)*d/2, dy=Math.sin(th)*d/2;
      y.globalAlpha=1; y.drawImage(m,0,0); y.drawImage(m,-dx,-dy); y.globalAlpha=.5; y.drawImage(m,dx,dy); x.globalAlpha=1; x.drawImage(t,0,0); }
    c.globalCompositeOperation='source-over'; c.globalAlpha=1; c.drawImage(m,0,0); fill('soft-light',.22,'#23344a'); vig(.35,'#4a4d55'); grain(.14);
  }
  c.restore();
}
// 사진을 틀(W×H)에 맞춰 그린다. css=true면 화면용(빠른 ctx.filter)
function _stPaintPhoto(c, W, H, m, im, css){
  const g=_stGeo(m,im,W,H), fx=_stFx((m.st||{}).fx);
  c.imageSmoothingQuality='high';
  if(g.bars){ c.fillStyle=ST_BAR; c.fillRect(0,0,W,H); }
  if(css && ('filter' in c) && !_fxIsNone(fx)){ c.filter=_fxCss(fx); _stDrawIm(c,im,g,W,H); c.filter='none'; }
  else { _stDrawIm(c,im,g,W,H); if(!_fxIsNone(fx)) _fxApply(c,W,H,fx); }
  if(!_fxIsNone(fx)){ _fxLook(c,W,H,fx); if(g.bars) _stBars(c,g,W,H); }
}
// 필터 견본 그림: 빛·알갱이 필터는 색만으로는 안 보여서 작은 그림에 실제로 입혀 보여 준다
function _stFxThumbs(m){
  const th=m&&m._th; if(!th) return; const L=_FX_PRESETS.filter(p=>p.look), put=()=>document.querySelectorAll('#stPanel .st-fx button').forEach((b,i)=>{ const p=_FX_PRESETS[i], el=b.querySelector('i'); if(!p||!el) return;
    const u=p.look?(m._thL&&m._thL.of===th&&m._thL[p.k]):th; if(u) el.style.backgroundImage=`url(${u})`; });
  put(); if(m._thL&&m._thL.of===th) return;
  const im=new Image(); im.onload=()=>{ const o={of:th}; L.forEach(p=>{ const cv=document.createElement('canvas'); cv.width=im.naturalWidth; cv.height=im.naturalHeight; const c=cv.getContext('2d',{willReadFrequently:true}), fx={p:p.k,a:1,b:1,c:1,s:1};
    c.drawImage(im,0,0); _fxApply(c,cv.width,cv.height,fx); _fxLook(c,cv.width,cv.height,fx); o[p.k]=cv.toDataURL('image/jpeg',.8); }); m._thL=o; put(); }; im.src=th;
}
function _stCardOpt(m, editY){ const c=_stTxtObj(m,0); return {x:c.x, y:editY!=null?editY:c.y, k:c.k, al:c.al, ink:c.ink||undefined}; }
// 한 장을 캔버스에 그린다(화면·작은 사진·올릴 그림 모두 같은 함수)
function _stPaint(cv, m, css, cb, editY){
  const W=cv.width, H=cv.height, c=cv.getContext('2d',{willReadFrequently:!css});
  const ei=editY!=null?_stTi(m):-1, more=m.more||[];   // 쓰는 중인 글만 '보이는 칸' 높이로(각도는 잠깐 0) — 다른 글은 그대로 보인다(12-25 사용자)
  const at=(o,i)=>i===ei?Object.assign({},o,{y:editY}):o;
  if(m.card){
    const t=m.card.txt||'', o=_stCardOpt(m, ei===0?editY:null), bg=m.card.bg||'#FFFFFF', base=m.card.ink||_tcInk(bg);
    c.fillStyle=bg; c.fillRect(0,0,W,H);
    if(t.trim()) _stDrawTxt(c,W,H,t,Object.assign({},o,{r:m.card.r}),base,false,ei===0);
    more.forEach((x,k)=>{ if((x.t||'').trim()) _stDrawTxt(c,W,H,x.t,at(x,k+1),x.ink||base,false,ei===k+1); });
    if(!_stHasT(m) && css && !(_st.edit && m===_stCur())){   // 빈 카드: 흐린 안내 글
      const L=_tcLayout(c,'눌러서 글 쓰기',W,H,o); c.save(); c.globalAlpha=.4; c.font=`800 ${L.fs}px ${TC_FONT}`; c.fillStyle=base; c.textAlign='center'; c.textBaseline='middle'; c.fillText('눌러서 글 쓰기', L.cx, L.cy); c.restore(); }
    cb&&cb(); return;
  }
  _stImg(m, im=>{
    c.clearRect(0,0,W,H);
    if(im) _stPaintPhoto(c,W,H,m,im,css); else { c.fillStyle='#222'; c.fillRect(0,0,W,H); }
    const ov=m.st&&m.st.ov; if(ov && (ov.t||'').trim()){ const n=_ovNorm(ov); n.r=ov.r; _stDrawTxt(c,W,H,n.t,at(n,0),n.ink,true,ei===0); }
    more.forEach((x,k)=>{ if((x.t||'').trim()) _stDrawTxt(c,W,H,x.t,at(x,k+1),x.ink||'#FFFFFF',true,ei===k+1); });
    cb&&cb();
  });
}
// 글 한 덩어리(사진 위 = 그림자, 카드 = 그림자 없음). o.r = 각도(도) — 글 덩어리 가운데를 축으로 돌린다
function _stDrawTxt(c, W, H, t, o, ink, shadow, noRot){
  const L=_tcLayout(c, t, W, H, o), r=noRot?0:(+o.r||0);
  c.save();
  if(r){ c.translate(L.cx,L.cy); c.rotate(r*Math.PI/180); c.translate(-L.cx,-L.cy); }
  c.font=`800 ${L.fs}px ${TC_FONT}`; c.fillStyle=ink; c.textBaseline='middle'; c.textAlign=L.al==='l'?'left':L.al==='r'?'right':'center';
  if(shadow){ const light=_tcInk(ink)==='#111111'; c.shadowColor=light?'rgba(0,0,0,.55)':'rgba(255,255,255,.6)'; c.shadowBlur=Math.round(W*0.018); c.shadowOffsetY=Math.round(W*0.003); }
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
  // 자르기 칸도 다른 칸과 같은 크기·자리(12-27 사용자 — 예전엔 0.72배로 줄였다), 틀은 화면 폭 가득(양옆 빈 곳 없이), 아래 점 줄만 비운다
  // 아래 고르는 칸·버튼 줄은 사진 위에 겹쳐 띄운다(12-27 사용자 결정 '나' — 4:5도 양옆 꽉 차게, 사진은 다 보이게): 사진이 쓸 수 있는 높이 = 사진 칸 + 그 둘
  const pn=document.querySelector('#stRoot .st-panel'), tl=document.querySelector('#stRoot .st-tools'), ov=(pn?pn.offsetHeight:0)+(tl?tl.offsetHeight:0);
  _st.vH=vH;
  let w=Math.min(vw, 560), h=w/r; const mh=Math.max(150, (vH>120?vH:vh-330)+ov);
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
  tr.style.marginTop='';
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
  const mo=postKind==='moment', tot=3;   // 모먼트도 세 단계(12-25 사용자: 꾸미기 → [다음] → 마무리 화면에서 [게시])
  document.getElementById('stKind').innerHTML=mo?'<i class="st-k mo">'+_stIc('<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6Z"/>',15)+'</i>모먼트':'<i class="st-k pin">'+_stIc('<path d="M12 21.5s7-6.3 7-11.8a7 7 0 1 0-14 0c0 5.5 7 11.8 7 11.8Z"/>',15)+'</i>핀';
  document.getElementById('stStep').textContent=`꾸미기 · 2/${tot}`;
  document.getElementById('stProg').innerHTML=Array.from({length:tot},(_,k)=>`<i class="${k<2?'on':''}"></i>`).join('');
  const nx=document.getElementById('stNextBtn'), real=selEdit.some(m=>!m.card||_stHasT(m));
  nx.textContent = mo ? '다음' : (real?'다음':'건너뛰기');
  document.getElementById('stPvBtn').style.display = 'none';   // 미리 보기는 마지막 화면에 하나만
}
// 넘김 점은 사진 안 아래쪽에 흰 점으로(12-27 — 점 줄만큼 사진을 더 크게, 관광공사 사진 점과 같은 방식)
function _stDots(){ const n=selEdit.length, el=document.getElementById('stDots');
  Object.assign(el.style,{position:'absolute',left:'0',right:'0',top:Math.max(0,Math.min(_st.H||0,_st.vH||1e9)-20)+'px',zIndex:'5',pointerEvents:'none'});   // 버튼이 덮는 곳 위에
  el.innerHTML=n>1?selEdit.map((_,i)=>`<i style="background:${i===_st.i?'#fff':'rgba(255,255,255,.5)'};box-shadow:0 0 2px rgba(0,0,0,.45)"></i>`).join(''):''; }
// 지금 장 위의 덧붙임: 글 손잡이(끌기용)·안내선·스티커
function _stDecor(){
  const sl=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-box`); if(!sl) return;
  if(_st._drag){ const m=_stCur(), h=m&&sl.querySelector('.st-txh[data-ti="'+_stTi(m)+'"]'); if(h){ const L=_stLayout(m), pad=10, o=_stTxtObj(m); if(L) Object.assign(h.style,{left:(L.left-pad)+'px', top:(L.top-pad)+'px', width:(L.w+pad*2)+'px', height:(L.h+pad*2)+'px', transform:(o&&o.r)?`rotate(${o.r}deg)`:''}); h.classList.toggle('snapr', !!_st.snapTxt); } return; }
  const m=_stCur(); if(!m) return;
  if(!_st.edit && !!_st._crK!==_stCropping()){ setTimeout(_stRender,0); return; }   // 자르기 칸이 열리고 닫히면 틀 크기가 바뀐다
  // 자르기 손잡이는 지우지 않고 그대로 둔다(12-24 고장 — 끄는 중에 다시 그리면서 손잡이를 새로 만들어 손가락을 놓쳤다: 한 번만 움직이고 멈춤)
  const keepPan=_st.tool==='ratio' && !m.card;
  sl.querySelectorAll('.st-txh,.st-gv,.st-gh,.st-stk'+(keepPan?'':',.st-pan')).forEach(e=>e.remove());
  _stGhost();
  if(m.stk){ const s=document.createElement('span'); s.className='st-stk'; s.appendChild(document.createElement('canvas')); sl.appendChild(s); _stStkPlace(s,true); _stStkInit(s); }
  sl.insertAdjacentHTML('beforeend','<i class="st-gv"></i><i class="st-gh"></i>');
  if(keepPan){ if(!sl.querySelector('.st-pan')){ const p=document.createElement('div'); p.className='st-pan'; sl.appendChild(p); _stPanInit(p); } return; }
  if(_st.edit) return;
  const cur=_stTi(m), pad=10;
  for(let i=0;i<_stN(m);i++){ if(!_stHasTi(m,i)) continue;   // 글 상자마다 손잡이 하나
    const L=_stLayout(m,null,i); if(!L) continue;
    const h=document.createElement('div'); h.className='st-txh'+((_st.sel&&i===cur)?' sel':''); h.dataset.ti=i;
    const o=_stTxtObj(m,i);
    Object.assign(h.style,{left:(L.left-pad)+'px', top:(L.top-pad)+'px', width:(L.w+pad*2)+'px', height:(L.h+pad*2)+'px', transform:(o&&o.r)?`rotate(${o.r}deg)`:''});
    if(_st.snapTxt && i===_stTi(m)) h.classList.add('snapr');
    sl.appendChild(h); _stTxhInit(h); }
}
// 글 덩어리 자리(화면 px)
function _stLayout(m, editY, i, ph){   // ph = 글이 비었을 때 자리를 잴 안내 글
  if(i==null) i=_stTi(m);
  const W=_st.W, H=_st.H, c=document.createElement('canvas').getContext('2d');
  let L;
  if(m.card && i===0) L=_tcLayout(c, m.card.txt||ph||'가', W, H, _stCardOpt(m, editY));
  else { const ov=_stTxtObj(m,i); if(!ov) return null; L=_tcLayout(c, ov.t||ph||'가', W, H, editY!=null?Object.assign({},ov,{y:editY}):ov); }
  return {cx:L.cx, cy:L.cy, left:L.left, top:L.top, w:L.bw, h:L.h, fs:L.fs, lh:L.lh, al:L.al};
}

// ── 버튼 줄 ──
// 아래 버튼 줄 = 묶음 이름만(12-25 사용자 — '버튼을 구분해서, 누르면 지금 필터처럼 그 일에 필요한 버튼들이 나오게'. 흐린 버튼은 두지 않는다).
//  사진: [글][필터][보정][자르기] / 카드: [글][바탕색] / 첫 장엔 [스티커]. 누르면 그 묶음의 기능이 위 칸(_stPanel)에 펼쳐진다.
function _stTools(){
  const el=document.getElementById('stTools'), m=_stCur();
  if(!m || _st.edit){ el.innerHTML=''; return; }
  const b=(k,ic,nm)=>`<button class="st-tb${_st.tool===k?' on':''}" onclick="stTool('${k}')">${_stIc(ic)}<small>${nm}</small></button>`;
  const sticker=true?b('sticker','<path d="M12 21.5s7-6.3 7-11.8a7 7 0 1 0-14 0c0 5.5 7 11.8 7 11.8Z"/><circle cx="12" cy="9.7" r="2.2"/>','스티커'):'';
  const txt=b('text','<path d="M5 6h14M12 6v13"/>','글');
  if(m.card) el.innerHTML=txt+b('bg','<rect x="4" y="4" width="16" height="16" rx="3"/>','바탕색')+sticker;
  else el.innerHTML=txt+b('filter','<circle cx="9" cy="10" r="5.5"/><circle cx="15" cy="10" r="5.5"/><circle cx="12" cy="15.5" r="5.5"/>','필터')
    +b('adjust','<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>','보정')
    +b('ratio','<path d="M7 3v14h14"/><path d="M3 7h14v14"/>','자르기')+sticker;
  el.classList.remove('many'); el.dataset.n=el.children.length;
}
function stTool(k){
  const m=_stCur(); if(!m) return;
  const wasCrop=_stCropping();
  if(k==='text'){
    if(!_stHasT(m)){ stEditStart(true); return; }   // 글이 아직 없으면 바로 쓰기
    if(_st.tool==='text'){ _st.tool=null; _st.sel=false; } else { _st.tool='text'; _st.sel=true; }   // 어느 글이 바뀌는지 테두리로 보여 준다
  } else if(k==='sticker'){
    if(!m.stk){ const L=S.g('stkLast',null)||{}; m.stk={pos:null, rot:0, s:_STK.some(x=>x.k===L.s)?L.s:'pill', k:+L.k||1}; _st.tool='sticker'; } else _st.tool=_st.tool==='sticker'?null:'sticker';
    _st.sel=false;
  } else { _st.sel=false; _st.tool = _st.tool===k ? null : k; }
  _st.fxAmt=false;
  if(wasCrop!==_stCropping()){ _stRender(); return; }
  _stTools(); _stPanel(); _stDecor();
}
// [글] 묶음 안 버튼: 글 추가·작게·크게·정렬은 바로, 글자색·각도는 아래 줄에 고르는 것이 나온다
function stTxt(k){
  const m=_stCur(); if(!m) return;
  if(k==='add'){ stEditStart(true); return; }
  if(k==='ink'||k==='rot'){ _st.sub=k; _stPanel(); return; }
  const o=_stTxtObj(m); if(!o) return;
  _st.sel=true;
  if(k==='sm'||k==='lg') o.k=Math.max(0.4,Math.min(2.6,(o.k||1)*(k==='lg'?1.12:1/1.12)));
  if(k==='al'){ o.al=o.al==='c'?'l':o.al==='l'?'r':'c'; o.x=o.al==='l'?0:o.al==='r'?1:.5; }
  _stTxtSaved(m); _stRedraw(); _stPanel();
}
// 각도는 0·±90·180도 가까이에서 딱 붙는다(12-25 사용자 — '0도나 90도일 때 보정해 주는 것'). tol = 붙는 폭(도): 막대 7, 두 손가락 5
const _stSnapR=(v,tol)=>{ let r=Math.round(+v||0); while(r>180) r-=360; while(r<-180) r+=360; const q=Math.round(r/90)*90; return Math.abs(r-q)<=(tol||7)?q:r; };
// 막대 옆 숫자·막대 손잡이를 붙은 값으로 맞추고, 붙는 순간엔 숫자가 노랗게 + 짧은 진동(되는 휴대폰만). prev = 바꾸기 전 값
function _stAngUi(v, snapped, prev){
  const w=document.querySelector('#stPanel .st-sl.ang')||document.querySelector('#stPanel .st-sl'), b=w&&w.querySelector('b'), inp=w&&w.querySelector('input');
  if(b){ b.textContent=v+'°'; b.classList.toggle('snap', !!snapped); }
  if(inp && +inp.value!==v) inp.value=v;
  if(snapped && prev!==v){ try{ if(navigator.vibrate) navigator.vibrate(10); }catch(e){} }
}
function stSnapOff(){ _st.snapTxt=false; _st.snapStk=false; document.querySelectorAll('#stPanel .st-sl b.snap').forEach(e=>e.classList.remove('snap')); document.querySelectorAll('#stRoot .snapr').forEach(e=>e.classList.remove('snapr')); }
function _stSlLbl(v){ const b=document.querySelector('#stPanel .st-sl b'); if(b) b.textContent=v+'°'; }
function stTxtRot(v){ const m=_stCur(), o=m&&_stTxtObj(m); if(!o) return; const prev=+o.r||0; o.r=_stSnapR(v); _st.sel=true; _st.snapTxt=o.r%90===0; _stAngUi(o.r, _st.snapTxt, prev); _stRedraw(); }
function stStkRot(v){ const m=_stCur(), k=m&&m.stk; if(!k) return; const prev=+k.rot||0; k.rot=_stSnapR(v); _st.snapStk=k.rot%90===0; _stAngUi(k.rot, _st.snapStk, prev); const s=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-stk`); if(s) _stStkPlace(s); }
function stStkSize(v){ const m=_stCur(), k=m&&m.stk; if(!k) return; k.k=Math.max(STK_MIN,Math.min(STK_MAX,v/100)); _stkCap(k); _stkUi(k); const s=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-stk`); if(s) _stStkPlace(s,true); _stkSave(k); }
function stStkStyle(id){ const m=_stCur(), k=m&&m.stk; if(!k) return; k.s=id; _stkCap(k); _stkSave(k); _stPanel(); _stDecor(); }
function _stkSave(k){ S.s('stkLast',{s:k.s, k:k.k}); }
function _stkUi(k){ const w=document.querySelector('#stPanel .st-sl.siz'); if(!w) return; const v=Math.round((k.k||1)*100); w.querySelector('b').textContent=v; const i=w.querySelector('input'); if(+i.value!==v) i.value=v; }
function stStkOff(){ const m=_stCur(); if(m) delete m.stk; _st.tool=null; _stTools(); _stPanel(); _stDecor(); }
// 사진 좌우 반전·기울기(자르기 묶음)
function stFlip(){ const m=_stCur(); if(!m||m.card) return; m.st=m.st||{}; m.st.flip=!m.st.flip; m.st.tx=-(m.st.tx||0); m.st.ang=-(m.st.ang||0); _stRedraw(); _stThumbSoon(m); _stPanel(); }   // 지금 보이는 그대로를 거울에 비춘 모양(기울기도 반대로)
function stAng(v){ const m=_stCur(); if(!m||m.card) return; m.st=m.st||{}; const prev=+m.st.ang||0; let a=Math.max(-30,Math.min(30,Math.round(+v||0))); if(Math.abs(a)<=3) a=0; m.st.ang=a; _stClampPan(m); _stAngUi(a, a===0, prev); _stRedraw(); }   // 0도 가까이는 똑바로 붙는다
// 아래 칸(버튼을 고르면 나오는 것)
// 색 줄: 정한 색 8가지 + 맨 끝 무지개 동그라미. 무지개를 누르면 그 줄이 무지개 띠로 바뀌어 손가락으로 훑어 아무 색이나 고른다(오른쪽 동그라미 = 다시 8가지 줄)
// (12-23 사용자 '색을 다채롭게' — 예전 글 카드 창에 있던 것. 꾸미기 화면으로 바꾸면서 빠져 있었다)
function _stColRow(t, list, cur){
  cur=cur||'#FFFFFF';
  if(_st.spec===t) return `<div class="st-cols st-specrow"><canvas id="stSpec" class="tc-spec" width="600" height="40" aria-label="색 고르기"></canvas><button class="st-speccur" style="background:${cur}" onclick="stSpec(null)" aria-label="색 고르기 끝"></button></div>`;
  const u=cur.toUpperCase(), custom=!list.some(x=>x.toUpperCase()===u);
  return `<div class="st-cols">${list.map(x=>`<button class="${x.toUpperCase()===u?'on':''}" style="background:${x}" onclick="stColor('${t}','${x}')" aria-label="색"></button>`).join('')}<button class="st-rainbow${custom?' on':''}" onclick="stSpec('${t}')" aria-label="다른 색 고르기">${custom?`<i style="background:${cur}"></i>`:''}</button></div>`;
}
function stSpec(t){ _st.spec=t; _stPanel(); }
function _stSpecInit(t){
  const cv=document.getElementById('stSpec'); if(!cv) return;
  const c=cv.getContext('2d',{willReadFrequently:true}), g=c.createLinearGradient(0,0,cv.width,0);
  TC_SPEC.forEach((col,i)=>g.addColorStop(i/(TC_SPEC.length-1), col)); c.fillStyle=g; c.fillRect(0,0,cv.width,cv.height);
  let drag=false, last=null;
  const pick=e=>{ const r=cv.getBoundingClientRect(), x=Math.max(0,Math.min(cv.width-1,(e.clientX-r.left)/r.width*cv.width)), d=c.getImageData(Math.round(x), cv.height>>1, 1, 1).data;
    last='#'+[d[0],d[1],d[2]].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
    const cur=document.querySelector('#stPanel .st-speccur'); if(cur) cur.style.background=last;
    _stApplyColor(t, last, true); };
  cv.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); drag=true; try{ cv.setPointerCapture(e.pointerId); }catch(_){ } pick(e); });
  cv.addEventListener('pointermove',e=>{ if(drag){ e.preventDefault(); pick(e); } });
  const end=()=>{ if(!drag) return; drag=false; if(last) _stApplyColor(t, last, false); };   // 손을 뗄 때 한 번만 저장·다른 장에 반영
  cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',end);
}
function _stPanel(){
  { const t=_st.tool; if(_st.spec && !((t==='text' && _st.sub!=='rot' && _st.spec==='ink') || (t==='bg' && _st.spec==='bg'))) _st.spec=null; }
  const el=document.getElementById('stPanel'), m=_stCur(), old=el.querySelector('.st-fx'), fxX=old?old.scrollLeft:0; el.innerHTML='';
  if(!m || _st.edit || !_st.tool) return;
  const t=_st.tool;
  if(t==='filter'){
    const fx=_stFx(m.st&&m.st.fx), th=m._th||'';
    el.innerHTML=`<div class="st-fx">${_FX_PRESETS.map(p=>`<button class="${fx.p===p.k?'on':''}" onclick="stFx('${p.k}')"><i style="${p.look?'':`background-image:url(${th});filter:${_fxCss({p:p.k,b:1,c:1,s:1})}`}"></i><small>${p.n}</small></button>`).join('')}</div>`
      +(_st.fxAmt&&fx.p!=='none'?`<div class="st-sl"><small>세기</small><input type="range" min="0" max="100" value="${Math.round((fx.a!=null?fx.a:1)*100)}" oninput="stFxAmt(this.value)"><b>${Math.round((fx.a!=null?fx.a:1)*100)}</b></div>`:'');
    el.querySelector('.st-fx').scrollLeft=fxX; _stFxThumbs(m);   // 고를 때마다 줄이 맨 앞으로 튀지 않게
  } else if(t==='adjust'){
    const fx=_stFx(m.st&&m.st.fx), a=_ADJ.find(x=>x.k===_st.adjK)||_ADJ[0], u=_adjToUi(a,fx[a.k]);
    el.innerHTML=`<div class="st-adj">${_ADJ.map(x=>`<button class="${x.k===a.k?'on':''}${Math.abs(fx[x.k]-1)>0.004?' chg':''}" onclick="stAdjPick('${x.k}')">${_stIc(x.ic,20)}<small>${x.n}</small></button>`).join('')}</div>
      <div class="st-sl"><small>${a.n}</small><input type="range" min="-100" max="100" value="${u}" oninput="stAdj(this.value)"><b>${u>0?'+':''}${u}</b></div>`;
  } else if(t==='ratio'){
    const r=_postRatio||1, on=k=>Math.abs(r-k)<0.01?'on':'', st=m.st||{}, ang=Math.round(+st.ang||0);
    el.innerHTML=`<div class="st-rt st-rt5"><button class="${on(1)}" onclick="stRatio(1)">1:1</button><button class="${(on(0.8)||!on(1))?'on':''}" onclick="stRatio(0.8)">4:5</button><button onclick="stRotate()">${_stIc('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',16)}돌리기</button><button class="${st.flip?'on':''}" onclick="stFlip()">${_stIc('<path d="M12 3v18M8 7 3 12l5 5M16 7l5 5-5 5"/>',16)}반전</button><button class="${st.fit?'on':''}" onclick="stFit()">${_stIc('<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="3" y="8" width="18" height="8"/>',16)}전체</button></div>
      <div class="st-sl"><small>기울기</small><input type="range" min="-30" max="30" value="${ang}" oninput="stAng(this.value)" onchange="stSnapOff()"><b>${ang}°</b></div>`;
  } else if(t==='text'){
    const o=_stTxtObj(m)||{}, sub=_st.sub==='rot'?'rot':'ink';
    const c=(k,ic,nm,on)=>`<button class="${on?'on':''}" onclick="stTxt('${k}')">${_stIc(ic,19)}<small>${nm}</small></button>`;
    const row='<div class="st-sub">'+c('add','<path d="M12 5v14M5 12h14"/>','글 추가')
      +c('sm','<path d="M4 18 8.5 6h1L14 18M5.6 14h6.8"/><path d="M17 12h4"/>','작게')+c('lg','<path d="M3 18 7.5 6h1L13 18M4.6 14h6.8"/><path d="M16 12h5M18.5 9.5v5"/>','크게')
      +c('al',({l:'<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',r:'<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'})[o.al]||'<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',({l:'왼쪽',r:'오른쪽'})[o.al]||'가운데')
      +c('ink','<path d="M6 19 11 5h2l5 14M8 14h8"/>','글자색',sub==='ink')+c('rot','<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>','각도',sub==='rot')+'</div>';
    if(sub==='rot'){ const r=Math.round(+o.r||0); el.innerHTML=row+`<div class="st-sl"><small>각도</small><input type="range" min="-180" max="180" value="${r}" oninput="stTxtRot(this.value)" onchange="stSnapOff()"><b>${r}°</b></div>`; }
    else el.innerHTML=row+_stColRow('ink', TC_INK_COLS, _stInk(m));
  } else if(t==='sticker'){
    const K=m.stk||{}, r=Math.round(+K.rot||0), z=Math.round((+K.k||1)*100), x0=_st.stkX||0;
    el.innerHTML=`<div class="st-fx st-stks"><button onclick="stStkOff()"><i>${_stIc('<circle cx="12" cy="12" r="8.5"/><path d="M6 18 18 6"/>',22)}</i><small>없음</small></button>${_STK.map(x=>`<button class="${(K.s||'pill')===x.k?'on':''}" onclick="stStkStyle('${x.k}')"><i><canvas data-k="${x.k}"></canvas></i><small>${x.n}</small></button>`).join('')}</div>
      <div class="st-sl2"><div class="st-sl siz"><small>크기</small><input type="range" min="${STK_MIN*100}" max="${STK_MAX*100}" value="${z}" oninput="stStkSize(this.value)" aria-label="스티커 크기"><b>${z}</b></div><div class="st-sl ang"><small>각도</small><input type="range" min="-180" max="180" value="${r}" oninput="stStkRot(this.value)" onchange="stSnapOff()" aria-label="스티커 각도"><b>${r}°</b></div></div>`;
    const row=el.querySelector('.st-stks'); row.scrollLeft=x0; row.addEventListener('scroll',()=>{ _st.stkX=row.scrollLeft; },{passive:true});
    row.querySelectorAll('canvas').forEach(cv=>_stkThumb(cv,cv.dataset.k));
  } else if(t==='bg'){
    el.innerHTML=_stColRow('bg', TC_COLORS.map(x=>x.bg), (m.card&&m.card.bg)||'#FFFFFF');
  }
  if(_st.spec) _stSpecInit(_st.spec);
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
// live = 무지개 띠를 훑는 중(지금 장만 바로 칠해 보고, 저장·다른 장 반영은 손을 뗄 때 한 번)
function _stApplyColor(t, c, live){ const m=_stCur(); if(!m) return;
  const ti=_stTi(m);
  if(t!=='bg' && (!m.card || ti>0)){   // 사진 위 글·카드에 더 넣은 글: 그 글만
    const o=_stTxtObj(m,ti); if(!o) return; o.ink=c; if(!live) _stTxtSaved(m); _stRedraw(); return; }
  if(!m.card) return;
  if(live){ if(t==='bg') m.card.bg=c; else m.card.ink=c; _stRedraw(); return; }
  _stLook('card', m, x=>{ if(t==='bg') x.card.bg=c; else x.card.ink=c; });
  try{ S.s('tcLast', Object.assign({}, _tcLast(), {bg:m.card.bg, ink:m.card.ink||null})); }catch(e){}
}
function stColor(t, c){ _stApplyColor(t, c, false); _stPanel(); }
function stRatio(r){ _postRatio=+r; _stRender(); }
function stRotate(){ const m=_stCur(); if(!m||m.card) return; m.st=m.st||{}; m.st.rot=((m.st.rot||0)+(m.st.flip?3:1))%4; m.st.tx=0; m.st.ty=0; _stRedraw(); _stThumbSoon(m); }   // 반전한 사진도 눈에 보이는 방향은 늘 같은 쪽으로 돈다
// 글 모양(크기·정렬·글자색)은 다음에 쓸 글도 그대로 시작
function _stTxtSaved(m){ const o=_stTxtObj(m); if(!o) return; try{ if(m.card) S.s('tcLast', Object.assign({}, _tcLast(), {k:o.k, al:o.al})); else S.s('ovLast', {k:o.k, al:o.al, ink:o.ink}); }catch(e){} }

// ── 작은 사진 줄 ──
function _stThumbSoon(m){ clearTimeout(m._thT); m._thT=setTimeout(()=>{
  const cv=document.createElement('canvas'); cv.width=120; cv.height=Math.round(120/(_postRatio||1));
  const raw=Object.assign({}, m, m.card?{}:{more:null, st:Object.assign({}, m.st, {fx:null, ov:null})});
  _stPaint(cv, raw, true, ()=>{ m._th=cv.toDataURL('image/jpeg',0.7);
    if(!m.card){ _stPaint(cv, m, true, ()=>{ m._thF=cv.toDataURL('image/jpeg',0.7); _stStrip(); if(_st.tool==='filter'&&m===_stCur()) _stFxThumbs(m); }); }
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
  { const m2=_stCur(), t=_st.tool; if(t && m2 && ((m2.card && ['filter','adjust','ratio'].includes(t)) || (!m2.card && t==='bg') || (t==='sticker' && !m2.stk) || (t==='text' && !_stHasT(m2)))) _st.tool=null; }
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
    document.addEventListener('pointerdown',e=>{ const mm=document.getElementById('mkAddPop'); if(mm&&mm.classList.contains('on')&&!mm.contains(e.target)&&!e.target.closest('.st-add,.st-empty,.img-add')){ mm.classList.remove('on');
      // 메뉴만 닫는다 — 이 누름으로 사진이 눌려 글쓰기(키보드)가 시작되거나 글·스티커가 골라지지 않게(12-25 점검)
      if(_popShut(e) && e.target.closest('#stRoot')) e.stopPropagation(); } },true); }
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
  let carryStk=null;
  if(selEdit.length===1 && selEdit[0].card && !_stHasT(selEdit[0])){ carryStk=selEdit[0].stk||null; selEdit=[]; selImgs=[]; }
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
    if(carryStk && selEdit[base]) selEdit[base].stk=carryStk;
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
  if(_st.sel || _st.tool){ const cr=_stCropping(); _st.sel=false; _st.tool=null; if(cr){ _stRender(); return; } _stTools(); _stPanel(); _stDecor(); return; }   // 고른 글 풀기·열린 칸 닫기
  if(!_stHasT(m)) stEditStart(true);
}
// 글 자체를 톡: 한 번 = 고르기([글] 묶음이 열린다), 고른 글을 한 번 더 = 고쳐 쓰기
// 글이 여럿이면 누른 그 글이 '지금 글'이 된다(was = 누르기 전에 이미 그 글을 골라 둔 상태였나)
function _stTextTap(was){
  const m=_stCur(); if(!m || _st.edit) return;
  if(!was){ _st.sel=true; _st.tool='text'; _stTools(); _stPanel(); _stDecor(); return; }
  stEditStart();
}
// 글 손잡이: 끌면 옮기기(가운데 가까이 딱 붙음·안내선), 휴지통에 놓으면 지우기, 톡 = 고르기/고쳐 쓰기
function _stTxhInit(h){
  const pts=new Map(); let st=null;
  h.addEventListener('pointerdown',e=>{ e.stopPropagation(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); try{ h.setPointerCapture(e.pointerId); }catch(_){}
    const m=_stCur(), ti=+h.dataset.ti||0;
    if(pts.size===1){ const was=_st.sel && _stTi(m)===ti; _stSetTi(m,ti); const L0=_stLayout(m,null,ti);
      st={mode:'tap', was, x0:e.clientX, y0:e.clientY, ox:L0.cx/_st.W, oy:L0.cy/_st.H, t:Date.now(), box:h.parentElement}; }
    else if(pts.size===2){ const a=[...pts.values()], o=_stTxtObj(m); st={mode:'pinch', box:h.parentElement, d0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, k0:o.k, a0:Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x), r0:+o.r||0};
      _st.sel=true; if(!_stCropping()) _st.tool='text'; }   // 만진 글 = 고른 글, [글] 묶음도 같이 열린다(크기·각도 값이 바로 보이게)
    _st._drag=true; });
  h.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)||!st) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); e.preventDefault();
    const m=_stCur(), o=_stTxtObj(m);
    if(st.mode==='pinch' && pts.size>=2){ const a=[...pts.values()]; o.k=Math.max(0.4,Math.min(2.6, st.k0*Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/st.d0));
      { const prev=+o.r||0; o.r=_stSnapR(st.r0+(Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x)-st.a0)*180/Math.PI, 5); _st.snapTxt=o.r%90===0; _stAngUi(o.r, _st.snapTxt, prev); } _stRedraw(); return; }   // 두 손가락을 돌리면 각도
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
  const up=e=>{ pts.delete(e.pointerId); if(pts.size) return; const s=st; st=null; _st._drag=false; if(!s) return; if(s.mode==='pinch') stSnapOff();
    const onTrash=s.mode==='drag' && _stOnTrash(e);   // 휴지통을 감추기 전에 먼저 잰다(감춘 뒤엔 자리가 0이라 늘 '아님'이 나와 글이 안 지워졌다)
    const root=document.getElementById('stRoot'); root.classList.remove('dragging'); document.getElementById('stTrash').classList.remove('hot');
    if(s.box) s.box.classList.remove('st-snv','st-snh');
    if(s.mode==='drag'){
      if(onTrash){ const m=_stCur(); _stDelBox(m,_stTi(m)); _st.sel=false; if(_st.tool==='text') _st.tool=null; toast('글을 지웠어요'); }
      else if(!_stCropping()) _st.tool='text';   // 옮긴 글은 고른 글 — [글] 묶음도 같이 열린다
      _stTools(); _stPanel(); _stDrawSlide(_st.i); _stHead(); return; }
    if(s.mode==='tap' && Date.now()-s.t<450) _stTextTap(s.was); else { _stTools(); _stPanel(); _stDecor(); } };
  h.addEventListener('pointerup',up); h.addEventListener('pointercancel',up);
}
// ── 장소·시간 스티커: 글처럼 끌어 옮긴다(12-24 사용자 결정 '나'). 가운데 안내선·휴지통(놓으면 스티커 끔)도 글과 같다 ──
// 스티커는 장마다 따로(12-25 사용자 '두 번째 칸은 스티커가 없네'): m.stk={pos,rot}. 화면의 딱지 크기·자리는 올릴 그림에 그려 넣는 것(_mkStickerDraw — 사진 폭 360 기준)과 같은 비율
// 스티커 모양(12-28 사용자 '더 다양한 거, 크기도'): 모두 지금 장소·시각으로 저절로 채워진다. 새 모양 = _STK 한 줄(그리는 함수는 사진 폭 360 기준 크기로 그리고 {w,h}를 돌려준다)
const STK_MIN=.5, STK_MAX=2.8;
let _stkDong={};
function _stkWhere(){   // 주소로 체크인한 자리는 동 이름까지만 — 스티커는 사진에 그려져서 나중에 지울 수 없다(집 주소가 새지 않게)
  const nm=(postLoc&&postLoc.name)||((document.getElementById('locTxt')||{}).textContent||'').replace(/\s*근처$/,'')||'여기';
  if(!_ADDR_RE.test(nm)) return nm;
  const l=postLoc||LOC, k=l?(+l.lat).toFixed(4)+','+(+l.lng).toFixed(4):''; if(_stkDong[k]) return _stkDong[k];
  if(l && _stkDong[k]===undefined){ _stkDong[k]=''; _dongName(l.lat,l.lng,n=>{ if(n){ _stkDong[k]=n; if(_stOn()&&!_st._drag){ _stDecor(); if(_st.tool==='sticker') _stPanel(); } } }); }
  return '여기'; }
const _stkF=(c,w,px,f)=>{ c.font=`${w} ${px}px ${f||TC_FONT}`; };
function _stkFit(c, t, w, px, max){ _stkF(c,w,px); let W=c.measureText(t).width; if(W>max){ px=Math.max(px*.62,px*max/W); _stkF(c,w,px); while(t.length>3 && c.measureText(t).width>max) t=t.replace(/…$/,'').slice(0,-1).trimEnd()+'…'; W=c.measureText(t).width; } return {t,px,w:W}; }   // 긴 이름은 조금 줄이고 그래도 넘치면 …
const _stkSh=(c,on)=>{ c.shadowColor=on?'rgba(0,0,0,.6)':'transparent'; c.shadowBlur=on?c._u*6:0; c.shadowOffsetY=on?c._u:0; };
function _stkRR(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
function _stkPin(c,x,y,h){ const k=h/34; c.save(); c.translate(x,y); c.scale(k,k); c.fillStyle='#A843D7'; c.fill(new Path2D('M13 33C13 33 24 20.4 24 13.5A11 11 0 1 0 2 13.5C2 20.4 13 33 13 33Z')); c.fillStyle='#fff'; c.beginPath(); c.arc(13,13.5,4,0,7); c.fill(); c.restore(); }
function _stkInfo(){ const d=new Date(), h=d.getHours(), p=n=>String(n).padStart(2,'0'); return {at:_stkWhere(), ap:`${h<12?'오전':'오후'} ${h%12||12}:${p(d.getMinutes())}`, hm:`${p(h)}:${p(d.getMinutes())}`, md:`${d.getMonth()+1}.${d.getDate()}`, day:`${d.getMonth()+1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`, film:`'${p(d.getFullYear()%100)} ${p(d.getMonth()+1)} ${p(d.getDate())}  ${p(h)}:${p(d.getMinutes())}`}; }
const _STK=[   // d(c,I,go): go=false면 크기만 잰다. 왼쪽 위가 (0,0)
  {k:'pill', n:'기본', d(c,I,go){ const f=_stkFit(c,`${I.at} · ${I.ap}`,700,13,290), w=f.w+38, h=27; if(go){ c.fillStyle='rgba(255,255,255,.94)'; _stkRR(c,0,0,w,h,h/2); c.fill(); _stkPin(c,11,7,13); _stkF(c,700,f.px); c.fillStyle='#111'; c.fillText(f.t,27,h/2+.5); } return {w,h}; }},
  {k:'clock', n:'시계', d(c,I,go){ _stkF(c,800,52); const a=c.measureText(I.hm).width, f=_stkFit(c,`${I.day} · ${I.at}`,700,13,240), w=Math.max(a,f.w)+8, h=74; if(go){ _stkSh(c,1); c.fillStyle='#fff'; c.textAlign='center'; _stkF(c,800,52); c.fillText(I.hm,w/2,28); _stkF(c,700,f.px); c.fillText(f.t,w/2,63); } return {w,h}; }},
  {k:'film', n:'날짜', d(c,I,go){ const F='"Courier New", Menlo, Consolas, monospace'; _stkF(c,700,21,F); const w=c.measureText(I.film).width+10, h=28; if(go){ c.fillStyle='#FF8A2A'; c.shadowColor='rgba(70,18,0,.85)'; c.shadowBlur=c._u*4; c.fillText(I.film,5,h/2); c.shadowColor='rgba(255,80,0,.75)'; c.shadowBlur=c._u*3; c.fillText(I.film,5,h/2); } return {w,h}; }},
  {k:'pin', n:'핀', d(c,I,go){ const f=_stkFit(c,I.at,800,19,230), w=Math.max(f.w+8,48), h=84; if(go){ _stkSh(c,1); c.save(); _stkPin(c,w/2-20.6,0,54); c.restore(); _stkF(c,800,f.px); c.fillStyle='#fff'; c.textAlign='center'; c.fillText(f.t,w/2,71); } return {w,h}; }},
  {k:'seal', n:'도장', d(c,I,go){ const R=48, w=100, h=100; if(go){ c.translate(50,50); c.strokeStyle=c.fillStyle='rgba(255,255,255,.96)'; _stkSh(c,1); c.lineWidth=2.4; c.beginPath(); c.arc(0,0,R,0,7); c.stroke(); c.lineWidth=1.2; c.beginPath(); c.arc(0,0,31,0,7); c.stroke();
      const arc=(t,px,top)=>{ _stkF(c,800,px); c.textAlign='center'; const r=39.5; let ws=[...t].map(x=>c.measureText(x).width+1.2), S=ws.reduce((a,b)=>a+b,0), a=-S/2/r; [...t].forEach((x,i)=>{ const m=a+ws[i]/2/r; c.save(); c.rotate(top?m:-m); c.fillText(x,0,top?-r:r); c.restore(); a+=ws[i]/r; }); };
      const f=_stkFit(c,I.at,800,11.5,112); arc(f.t,f.px,true); arc('PINSPOT',8.5,false); c.textAlign='center'; _stkF(c,800,20); c.fillText(I.md,0,-5); _stkF(c,700,11); c.fillText(I.hm,0,13); } return {w,h}; }},
  {k:'ticket', n:'티켓', d(c,I,go){ const f=_stkFit(c,I.at,800,18,170), L=Math.max(f.w,86)+30, w=L+66, h=66; if(go){ c.fillStyle='#FFF8EA'; c.beginPath(); c.moveTo(6,0); c.lineTo(L-7,0); c.arc(L,0,7,Math.PI,0,true); c.lineTo(w-6,0); c.arcTo(w,0,w,6,6); c.lineTo(w,h-6); c.arcTo(w,h,w-6,h,6); c.lineTo(L+7,h); c.arc(L,h,7,0,Math.PI,true); c.lineTo(6,h); c.arcTo(0,h,0,h-6,6); c.lineTo(0,6); c.arcTo(0,0,6,0,6); c.closePath(); c.fill();
      c.strokeStyle='#C9BFA8'; c.lineWidth=1.3; c.setLineDash([3.5,3.5]); c.beginPath(); c.moveTo(L,11); c.lineTo(L,h-11); c.stroke(); c.setLineDash([]); _stkPin(c,14,11,12); c.fillStyle='#8A7F6A'; _stkF(c,800,9.5); c.fillText('PINSPOT',27,17.5); c.fillStyle='#1b1b1b'; _stkF(c,800,f.px); c.fillText(f.t,15,42); c.textAlign='center'; _stkF(c,800,18); c.fillText(I.md,L+33,26); _stkF(c,700,12); c.fillStyle='#6b6250'; c.fillText(I.hm,L+33,46); } return {w,h}; }},
  {k:'sign', n:'표지판', d(c,I,go){ const f=_stkFit(c,I.at,800,20,210), w=f.w+54, h=52; if(go){ c.fillStyle='#1C57B5'; c.beginPath(); c.moveTo(7,0); c.lineTo(w-20,0); c.lineTo(w,h/2); c.lineTo(w-20,h); c.lineTo(7,h); c.arcTo(0,h,0,h-7,7); c.lineTo(0,7); c.arcTo(0,0,7,0,7); c.closePath(); c.fill(); c.strokeStyle='#fff'; c.lineWidth=1.8; c.beginPath(); c.moveTo(8,3.5); c.lineTo(w-22,3.5); c.lineTo(w-4.5,h/2); c.lineTo(w-22,h-3.5); c.lineTo(8,h-3.5); c.arcTo(3.5,h-3.5,3.5,h-8,4.5); c.lineTo(3.5,8); c.arcTo(3.5,3.5,8,3.5,4.5); c.closePath(); c.stroke();
      c.fillStyle='#fff'; _stkF(c,800,f.px); c.fillText(f.t,16,21); _stkF(c,600,10.5); c.fillText(`${I.md}  ${I.hm}`,16.5,39); } return {w,h}; }},
  {k:'talk', n:'말풍선', d(c,I,go){ const f=_stkFit(c,I.at,700,12.5,200); _stkF(c,800,21); const a=c.measureText('지금 여기!').width, w=Math.max(a,f.w)+32, h=70; if(go){ c.fillStyle='#fff'; _stkRR(c,0,0,w,60,18); c.fill(); c.beginPath(); c.moveTo(24,56); c.lineTo(22,70); c.lineTo(40,58); c.closePath(); c.fill(); c.fillStyle='#111'; _stkF(c,800,21); c.fillText('지금 여기!',16,23); _stkF(c,700,f.px); c.fillStyle='#6b6b73'; c.fillText(f.t,16,45); } return {w,h}; }}
];
const _stkDef=k=>_STK.find(x=>x.k===k)||_STK[0];
function _stkRun(c, id, u, go){ c.textBaseline='middle'; c.textAlign='left'; c._u=u; return _stkDef(id).d(c,_stkInfo(),go); }
// 크기·자리: 화면과 올릴 그림이 같은 셈. 돌린 스티커도 틀 밖으로 안 나가고, 틀보다 커지지 않는다
function _stkGeom(K, W, H){
  const z=_stkRun(document.createElement('canvas').getContext('2d'),K.s,1,false), b=W/360, mg=4*b, th=(+K.rot||0)*Math.PI/180, ac=Math.abs(Math.cos(th)), as=Math.abs(Math.sin(th));
  const u=Math.min(b*(+K.k||1), (W-2*mg)/(z.w*ac+z.h*as), (H-2*mg)/(z.w*as+z.h*ac)), w=z.w*u, h=z.h*u, hw=(w*ac+h*as)/2, hh=(w*as+h*ac)/2, P=K.pos;
  return {u, w, h, th, cx:Math.max(mg+hw,Math.min(W-mg-hw, P?P.x*W:12*b+w/2)), cy:Math.max(mg+hh,Math.min(H-mg-hh, P?P.y*H:H*.87-h/2))}; }   // 처음 자리 = 왼쪽 아래, 고르는 칸에 가리지 않을 만큼 위
// 틀에 꽉 차면 더 커지지 않으니 막대 숫자도 거기서 멈춘다
function _stkCap(K){ const b=_st.W/360, g=_stkGeom(Object.assign({},K,{k:STK_MAX}),_st.W,_st.H); K.k=Math.max(STK_MIN,Math.min(+K.k||1, g.u/b)); }
function _stkPaint(c, W, H, K){ const g=_stkGeom(K,W,H); c.save(); c.translate(g.cx,g.cy); if(g.th) c.rotate(g.th); c.translate(-g.w/2,-g.h/2); c.scale(g.u,g.u); _stkRun(c,K.s,g.u,true); c.restore(); }
const STK_PAD=8;   // 그림자·번짐이 잘리지 않게 화면 그림에 두르는 여백(사진 폭 360 기준)
function _stkBlit(cv, id, u, d, w, h){ const p=STK_PAD*u; cv.width=Math.ceil((w+p*2)*d); cv.height=Math.ceil((h+p*2)*d); Object.assign(cv.style,{width:(w+p*2)+'px',height:(h+p*2)+'px',margin:-p+'px',display:'block',pointerEvents:'none'}); const c=cv.getContext('2d'); c.scale(d,d); c.translate(p,p); c.scale(u,u); _stkRun(c,id,u*d,true); }
function _stkThumb(cv, id){ const z=_stkRun(document.createElement('canvas').getContext('2d'),id,1,false), u=Math.min(50/z.w,40/z.h,.8); _stkBlit(cv,id,u,Math.max(2,window.devicePixelRatio||1),z.w*u,z.h*u); }
if(!document.getElementById('stkCss')) document.head.insertAdjacentHTML('beforeend',`<style id="stkCss">#stRoot .st-stk{padding:0;background:none;border-radius:6px;gap:0}#stRoot .st-stks i{display:flex;align-items:center;justify-content:center;overflow:hidden;color:#cfcfd4}#stRoot .st-stks canvas{flex:none}#stRoot .st-sl2{display:flex;gap:14px}#stRoot .st-sl2 .st-sl{flex:1;min-width:0}#stRoot .st-sl2 input{min-width:0;width:100%}</style>`);
function _stStkPlace(s, redraw){
  const K=(_stCur()||{}).stk||{}, g=_stkGeom(K,_st.W,_st.H);
  if(redraw || s._u!==g.u){ s._u=g.u; s.style.width=g.w+'px'; s.style.height=g.h+'px'; _stkBlit(s.querySelector('canvas'),K.s,g.u,_stDpr(),g.w,g.h); }
  s.style.left=(g.cx-g.w/2)+'px'; s.style.top=(g.cy-g.h/2)+'px';
  s.style.transform=K.rot?`rotate(${K.rot}deg)`:''; s.classList.toggle('snapr', !!_st.snapStk);
}
// 한 손가락 = 옮기기, 두 손가락 = 크기·각도(두 번째 손가락은 스티커 밖 아무 데나 대도 된다 — 작은 스티커에 두 손가락이 다 안 들어간다)
function _stStkInit(s){
  let st=null; const pts=new Map(), box=s.parentElement;
  const ctr=()=>{ const g=_stkGeom(_stCur().stk,_st.W,_st.H); return {x:g.cx/_st.W, y:g.cy/_st.H}; }, two=()=>{ const a=[...pts.values()]; return {d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, a:Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x)}; };
  const root=()=>document.getElementById('stRoot'), calm=()=>{ root().classList.remove('dragging'); document.getElementById('stTrash').classList.remove('hot'); box.classList.remove('st-snv','st-snh'); };
  const down=e=>{ if(!st || pts.has(e.pointerId) || pts.size>=2) return; e.stopPropagation(); e.preventDefault(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); const K=_stCur().stk; if(!K) return; K.pos=ctr(); calm(); const t=two(); st={mode:'pinch', d0:t.d, a0:t.a, k0:+K.k||1, r0:+K.rot||0};
    if(_st.tool!=='sticker'){ _st.tool='sticker'; _st.sel=false; _stTools(); _stPanel(); } };
  const move=e=>{ if(!st || !pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); e.preventDefault(); const K=_stCur().stk; if(!K) return;
    if(st.mode==='pinch'){ if(pts.size<2) return; const t=two(), prev=+K.rot||0; K.k=Math.max(STK_MIN,Math.min(STK_MAX,st.k0*t.d/st.d0)); K.rot=_stSnapR(st.r0+(t.a-st.a0)*180/Math.PI,5)||0; _stkCap(K); _st.snapStk=K.rot%90===0; _stAngUi(K.rot,_st.snapStk,prev); _stkUi(K); _stStkPlace(s); return; }
    const dx=e.clientX-st.x0, dy=e.clientY-st.y0;
    if(st.mode==='tap'){ if(Math.hypot(dx,dy)<6) return; st.mode='drag'; root().classList.add('dragging'); }
    let nx=st.cx+dx/_st.W, ny=st.cy+dy/_st.H; const SN=0.035, sv=Math.abs(nx-.5)<SN, sh=Math.abs(ny-.5)<SN; if(sv) nx=.5; if(sh) ny=.5;
    box.classList.toggle('st-snv', sv); box.classList.toggle('st-snh', sh);
    K.pos={x:Math.max(0,Math.min(1,nx)), y:Math.max(0,Math.min(1,ny))}; _stStkPlace(s);
    document.getElementById('stTrash').classList.toggle('hot', _stOnTrash(e)); };
  const up=e=>{ if(!pts.delete(e.pointerId) || !st) return; if(st.mode==='pinch'){ if(pts.size) return; }
    const q=st, K=_stCur()&&_stCur().stk; st=null; pts.clear(); off();
    const onTrash=q.mode==='drag' && e.type==='pointerup' && _stOnTrash(e); calm();
    if(q.mode==='pinch'){ stSnapOff(); if(K) _stkSave(K); return; }
    if(q.mode==='tap'){ if(_st.tool!=='sticker'){ _st.tool='sticker'; _st.sel=false; _stTools(); _stPanel(); } return; }   // 스티커를 톡 = [스티커] 묶음 열기
    if(onTrash){ stStkOff(); return; }
    if(K) K.pos=ctr(); };   // 틀 안으로 눌러 넣은 실제 자리로 적어 둔다
  const W=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up]], off=()=>W.forEach(([t,f])=>window.removeEventListener(t,f,true));
  s.addEventListener('pointerdown',e=>{ e.stopPropagation(); if(st) return; try{ s.setPointerCapture(e.pointerId); }catch(_){}
    const c=ctr(); pts.clear(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); st={mode:'tap', x0:e.clientX, y0:e.clientY, cx:c.x, cy:c.y}; W.forEach(([t,f])=>window.addEventListener(t,f,{capture:true,passive:false})); });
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
  const im=m._im, W=_st.W, H=_st.H, geo=_stGeo(m,im,W,H), bx=br.left-vr.left, by=br.top-vr.top;
  c.save(); c.translate(bx,by); c.globalAlpha=.38; _stDrawIm(c,im,geo,W,H); c.restore();
  c.clearRect(bx, by, W, H);
}
function _stPanInit(p){
  const pts=new Map(); let st=null;
  p.addEventListener('pointerdown',e=>{ e.stopPropagation(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); try{ p.setPointerCapture(e.pointerId); }catch(_){}
    const s=_stCur().st; if(pts.size===1) st={m:'mv', x0:e.clientX, y0:e.clientY, tx:s.tx||0, ty:s.ty||0};
    else { const a=[...pts.values()]; st={m:'zm', d0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, f0:s.fit?_stFmin(_stCur()):(s.f||1)}; } });
  p.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)||!st) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); e.preventDefault();
    const m=_stCur(), s=m.st;
    if(st.m==='zm' && pts.size>=2){ const a=[...pts.values()]; _stSetF(m, st.f0*Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/st.d0); }
    else if(st.m==='mv'){ s.tx=st.tx+(e.clientX-st.x0)/_st.W; s.ty=st.ty+(e.clientY-st.y0)/_st.H; }
    _stClampPan(m); _stRedraw(); });
  const up=e=>{ const was=st&&st.m; pts.delete(e.pointerId); if(!pts.size){ st=null; if(was==='zm' && _st.tool==='ratio') _stPanel(); } };   // 두 손가락으로 줄였다 키운 뒤엔 [전체] 버튼 켜짐 표시를 맞춘다
  p.addEventListener('pointerup',up); p.addEventListener('pointercancel',up);
  p.addEventListener('wheel',e=>{ e.preventDefault(); const m=_stCur(); _stSetF(m, (m.st.fit?_stFmin(m):(m.st.f||1))*(e.deltaY<0?1.08:1/1.08)); _stClampPan(m); _stRedraw(); clearTimeout(p._wt); p._wt=setTimeout(()=>{ if(_st.tool==='ratio') _stPanel(); },200); },{passive:false});
}
function _stClampPan(m){ const im=m._im; if(!im) return; const g=_stGeo(m,im,_st.W,_st.H); m.st.tx=g.tx/_st.W; m.st.ty=g.ty/_st.H; }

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
  document.getElementById('stNextBtn').textContent='다음';
}
// 쓰는 동안 글은 '보이는 칸'(키보드 위) 가운데 — 사진은 그대로
function _stEditLayout(){
  if(!_st.edit) return;
  const m=_stCur(), box=document.querySelector(`#stTrack .st-slide[data-i="${_st.i}"] .st-box`), ta=document.getElementById('stTa'); if(!m||!box||!ta) return;
  const br=box.getBoundingClientRect(), vv=window.visualViewport, vb=Math.min(br.bottom, (vv?vv.offsetTop+vv.height:window.innerHeight)-14), H=_st.H;
  const ti=_stTi(m), o=_stTxtObj(m,ti), ph=_stGetT(m,ti).trim()?null:'글을 써 보세요', L0=_stLayout(m,null,ti,ph), half=L0.h/2+8;
  const hi=(vb-br.top-half)/H, lo=Math.min(hi,(half+2)/H);
  // 쓰는 자리: 새 글 = 보이는 칸 가운데, 고쳐 쓰는 글 = 제자리(키보드에 가리면 보이는 곳으로). 먼저 쓴 글은 그대로 보이고(12-25 사용자),
  // 그 글과 겹치면 가장 가까운 빈 자리로 조금만 비킨다. 쓰는 동안엔 자리를 함부로 옮기지 않는다(글이 길어져 닿을 때만 살짝)
  const ok=y=>y>=lo-1e-3 && y<=hi+1e-3 && !_stHits(m,ti,y,L0), clampY=y=>Math.max(lo,Math.min(hi,y));
  const near=y0=>{ const s0=clampY(y0); if(ok(s0)) return s0; for(let k=1;k<=40;k++) for(const y of [s0-k*0.025, s0+k*0.025]) if(ok(y)) return y; return s0; };
  let ey;
  if(_st.editNew) ey=near(_st.editY!=null?_st.editY:((br.top+vb)/2-br.top)/H);
  else ey=(o.y>=lo && o.y<=hi) ? o.y : near(_st.editY!=null?_st.editY:o.y);
  _st.editY=ey;
  const L=_stLayout(m, ey, ti, ph), ink=_stInk(m,ti), dark=ink==='#111111';
  const bw=_st.W*0.84, tl=L.al==='l'?L.left:L.al==='r'?L.left+L.w-bw:L.cx-bw/2;
  Object.assign(ta.style,{left:tl+'px', width:bw+'px', fontSize:L.fs/1+'px', lineHeight:L.lh+'px', textAlign:L.al==='l'?'left':L.al==='r'?'right':'center', caretColor:ink, height:'auto'});
  ta.style.setProperty('--ph', dark?'rgba(0,0,0,.4)':'rgba(255,255,255,.85)');
  ta.style.setProperty('--phs', (!m.card && !dark)?'0 1px 6px rgba(0,0,0,.75)':'none');
  const th=Math.max(L.lh, ta.scrollHeight); ta.style.height=th+'px'; ta.style.top=Math.max(0,Math.min(_st.H-th, L.cy-th/2))+'px';
  _stDrawSlide(_st.i);
}
function stEditEnd(){
  if(!_st.edit) return;
  const m=_stCur(), ta=document.getElementById('stTa'), lastY=_st.editY;
  _st.edit=false; _st.editY=null;
  if(ta){ const v=ta.value; ta.remove(); if(m) _stSetT(m, v.replace(/\s+$/,'')); }
  document.getElementById('stRoot').classList.remove('typing');
  try{ document.activeElement&&document.activeElement.blur&&document.activeElement.blur(); }catch(_){}
  if(m){ const ti=_stTi(m);
    if(_stHasTi(m,ti)){ const o=_stTxtObj(m,ti);
      if(_st.editNew){ o.x=.5; o.al='c'; o.y=(_stCnt(m)>1 && lastY!=null && !_stHits(m,ti,lastY,_stLayout(m,lastY,ti))) ? lastY : _stFreeY(m,ti); }   // 첫 글은 정가운데로, 더 넣은 글은 쓰던 그 자리에
      _st.sel=true; _st.tool='text'; _stTxtSaved(m); }   // 다 쓰면 [글] 묶음이 열려 바로 크기·색·각도를 고칠 수 있다
    else { _st.sel=false; _st.tool=null; _stDelBox(m,ti); } }   // 아무것도 안 쓴 글 상자는 없앤다
  _st.editNew=false;
  _stDrawSlide(_st.i); _stTools(); _stPanel(); _stHead();
}

// ── 넘어가기 ──
// 빈 카드는 빼고, 모든 장을 올릴 그림(1080px)으로 그린다
function _stCommit(cb){
  if(_st.edit) stEditEnd();
  for(let i=selEdit.length-1;i>=0;i--){ const m=selEdit[i]; if(m.card && !_stHasT(m)){ selEdit.splice(i,1); selImgs.splice(i,1); } }
  _st._cmtAt=Date.now();
  if(!selEdit.length){ _postRatio=1; cb(); return; }
  let left=selEdit.length; const r=_postRatio||1;
  selEdit.forEach((m,i)=>{ const cv=document.createElement('canvas'); cv.width=CROP_OUT_W; cv.height=Math.round(CROP_OUT_W/r);
    _stPaint(cv, m, false, ()=>{ if(m.stk) _stkPaint(cv.getContext('2d'), cv.width, cv.height, m.stk); selImgs[i]=cv.toDataURL('image/jpeg',0.86); if(!m.card){ m.st=Object.assign({},m.st,{rk:undefined}); } if(--left===0) cb(); }); });
}
function _stMomentEmpty(){ return !selEdit.some(m=>!m.card||_stHasT(m)); }
function stNext(){
  if(_st.edit){ stEditEnd(); return; }   // 쓰는 중 = 쓰기만 끝(12-24 사용자)
  if(postKind==='moment'){
    if(_stMomentEmpty()){ toast('카드에 글을 쓰거나 사진을 넣어 주세요'); return; }
    _stCommit(()=>{ _updateSubBtn(); mkGoStep(3); });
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
  if(lbl){ const nm={1:'위치',2:'꾸미기',3:mo?'마무리':'글'}[_mkStep]; lbl.textContent=`${nm} · ${_mkStep}/3`; }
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
// 글쓰기를 떠나거나 다 올리면(rmImg) 모양 맞추기도 처음부터
rmImg=(function(prev){ return function(){ prev(); _st.look={fxSet:false, fx:null, fxOwner:null, cardSet:false, card:null, cardOwner:null}; _st.i=0; _st.ti=0; _st.tiM=null; _st.tool=null; _st.sel=false; _mkVis=null; _mkWith=[]; }; })(rmImg);
document.addEventListener('visibilitychange',()=>{ if(document.hidden && _st.edit) stEditEnd(); });
// 스티커에 적히는 시각은 올리는 순간의 시각: 핀은 꾸미기 뒤 글 단계에서 시간이 가므로, 스티커가 있으면 올리기 직전에 그림을 한 번 더 만든다
doPost=(function(prev){ return function(){ if(selEdit.some(m=>m&&m.stk) && !_st._rePost && Date.now()-(_st._cmtAt||0)>20000){ _st._rePost=true; _stCommit(()=>{ try{ prev(); } finally{ _st._rePost=false; } }); return; } return prev(); }; })(doPost);

// ── ③ 마지막 화면의 고르는 줄: 공개 범위 · 함께한 사람(12-25 사용자 — 틱톡의 올리기 전 화면 참고, '버튼·구조만이라도') ──
// 모먼트·핀 둘 다 꾸미기 다음에 이 화면을 거쳐 [게시]. 모먼트는 글 칸이 없고 이 줄들만 있다.
// 지금은 고른 값을 글에 적어 두기만 한다(p.vis·p.withIds) — 실제로 가리고 알리는 일은 서버가 생긴 뒤.
let _mkVis=null, _mkWith=[];   // _mkVis=null → 기본값(모먼트 = 설정의 모먼트 공개 범위, 핀 = 전체)
const MK_VIS=[['all','전체','누구나 볼 수 있어요'],['followers','팔로워','나를 팔로우하는 사람만'],['close','친한 친구','내가 고른 친한 친구만'],['me','나만','내 프로필에서 나만 봐요']];
const MK_WITH_MAX=10;
function _mkVisCur(){ const v=_mkVis || (postKind==='moment' && typeof getVis==='function' ? getVis('moment') : 'all'); return MK_VIS.some(x=>x[0]===v)?v:'all'; }
function _mkWithList(){ return _mkWith.slice(); }
function _mkPeople(){   // 고를 수 있는 사람 = 내가 팔로우하는 사람
  const names={}; S.posts().forEach(p=>{ if(!names[p.uid]) names[p.uid]={name:p.uname,col:p.col}; });
  (typeof _DEMO_USERS!=='undefined'?_DEMO_USERS:[]).forEach(u=>{ if(!names[u.id]) names[u.id]={name:u.name,col:u.col}; });
  return [..._uprofFollowed].filter(id=>id!==ME.id).map(id=>Object.assign({id},names[id]||{name:id,col:'c0'}));
}
function _mkWithTxt(){ const ps=_mkPeople().filter(u=>_mkWith.includes(u.id)); return !ps.length?'':ps.length===1?ps[0].name:`${ps[0].name} 외 ${ps.length-1}명`; }
function _mkOptsRender(){
  const step=document.querySelector('#s-post .mk-step[data-s="3"]'); if(!step) return;
  let el=document.getElementById('mkOpts'); if(!el){ el=document.createElement('div'); el.id='mkOpts'; el.className='mk-opts'; step.appendChild(el); }
  _mkWith=_mkWith.filter(id=>_uprofFollowed.has(id));
  const ic=d=>`<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const row=(fn,icon,t,v)=>`<button class="mk-opt" onclick="${fn}()">${ic(icon)}<span class="t">${t}</span><span class="v">${esc(v)}</span><svg class="go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  const vis=MK_VIS.find(x=>x[0]===_mkVisCur());
  el.innerHTML=row('mkVisOpen','<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>','공개 범위',vis[1])
    +row('mkWithOpen','<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16 5.6a3.1 3.1 0 0 1 0 5.8M18 14.9c1.7.7 2.7 2.3 3 4.6"/>','함께한 사람',_mkWithTxt())
    +'<p class="mk-opt-note">공개 범위와 함께한 사람은 로그인 기능이 생기면 적용돼요. 지금은 고른 값만 글에 적어 둬요.</p>';
}
function _mkOptSheet(title){
  let ov=document.getElementById('mo-mkopt');
  if(!ov){ ov=document.createElement('div'); ov.className='overlay'; ov.id='mo-mkopt'; ov.onclick=e=>{ if(e.target===ov) history.back(); };
    ov.innerHTML='<div class="modal" style="max-height:80vh"><div class="m-handle"></div><div class="m-head"><span class="m-title" id="mkOptTitle"></span><button class="m-close" onclick="history.back()" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="width:18px;height:18px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="m-body" id="mkOptBody" style="overflow-y:auto;padding:4px 14px 20px"></div></div>';
    document.body.appendChild(ov); }
  document.getElementById('mkOptTitle').textContent=title;
  return document.getElementById('mkOptBody');
}
const _mkChk='<svg class="chk" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function _mkVisBody(){
  const cur=_mkVisCur(), n=(typeof closeFriends==='function'?closeFriends().length:0);
  return MK_VIS.map(([k,t,sub])=>`<button class="mk-pick${k===cur?' on':''}" onclick="mkVisSet('${k}')"><span class="tx"><b>${t}</b><small>${k==='close'?(n?`${n}명에게만 보여요`:'아직 고른 사람이 없어요'):sub}</small></span>${_mkChk}</button>`).join('')
    +`<button class="mk-pick-link" onclick="openCloseFriends()">친한 친구 목록 고치기</button>`;
}
function mkVisOpen(){ const b=_mkOptSheet('공개 범위'); b.innerHTML=_mkVisBody(); openM('mkopt'); }
function mkVisSet(k){ _mkVis=k; _mkOptsRender(); history.back(); }
function _mkWithBody(){
  const ps=_mkPeople();
  if(!ps.length) return '<div class="empty" style="padding:28px 12px"><h4>아직 팔로우한 사람이 없어요</h4><p>함께한 사람은 팔로우 중인 사람 중에서 골라요</p></div>';
  return ps.map(u=>`<button class="mk-pick${_mkWith.includes(u.id)?' on':''}" onclick="mkWithToggle('${u.id}')">${avHtml(u.id,u.name,u.col,'s')}<span class="tx"><b>${esc(u.name)}</b></span>${_mkChk}</button>`).join('');
}
function mkWithOpen(){ const b=_mkOptSheet('함께한 사람'); b.innerHTML=_mkWithBody(); openM('mkopt'); }
function mkWithToggle(id){
  if(_mkWith.includes(id)) _mkWith=_mkWith.filter(x=>x!==id);
  else { if(_mkWith.length>=MK_WITH_MAX){ toast(`함께한 사람은 ${MK_WITH_MAX}명까지 고를 수 있어요`); return; } _mkWith.push(id); }
  const b=document.getElementById('mkOptBody'), top=b?b.scrollTop:0; if(b){ b.innerHTML=_mkWithBody(); b.scrollTop=top; }
  _mkOptsRender();
}
// 마지막 화면을 그릴 때 같이 그린다. 모먼트는 본문이 없으니 글 칸에 남아 있던 글도 비운다
_mkRenderSum=(function(prev){ return function(){ prev();
  if(postKind==='moment'){ const t=document.getElementById('pta'); if(t && t.value){ t.value=''; const c=document.getElementById('charC'); if(c) c.textContent='0 / 500'; } }
  _mkBigRender(); _mkOptsRender(); }; })(_mkRenderSum);
// 모먼트 마지막 화면은 글 칸이 없어 비어 보여서, 올릴 사진·글 카드를 크게 한 줄로 보여 준다(12-25 사용자 결정 '나' — 옆으로 넘겨 봄, 누르면 꾸미기로 돌아가 고침).
// 핀은 글 칸이 있으니 위 요약 줄의 작은 사진 그대로.
function _mkBigRender(){
  const sum=document.getElementById('mkSum'); if(!sum) return;
  let el=document.getElementById('mkBig'); if(!el){ el=document.createElement('div'); el.id='mkBig'; el.className='mk-big'; sum.insertAdjacentElement('afterend', el); }
  el.style.setProperty('--r', _postRatio||1);
  // 핀도 모먼트처럼 올릴 사진을 크게 한 줄로(12-27 사용자). 사진이 없는 핀(글만)은 줄이 없다
  el.innerHTML=selImgs.map((src,i)=>`<button onclick="history.back()" aria-label="${i+1}번째 사진 고치기"><img src="${src}" alt=""></button>`).join('');
  const sp=document.getElementById('s-post'); if(sp) sp.classList.toggle('mk-bigon', selImgs.length>0);
  el.scrollLeft=0;
}
// ── 글 카드의 '+n명과 함께'(12-25 사용자 — 이름 옆에 적고, 누르면 누구인지 알려 주기) ──
function _userInfo(id){
  if(id===ME.id) return {id, name:ME.name, col:ME.col};
  const p=S.posts().find(x=>x.uid===id); if(p) return {id, name:p.uname, col:p.col};
  const u=(typeof _DEMO_USERS!=='undefined'?_DEMO_USERS:[]).find(x=>x.id===id);
  return u?{id, name:u.name, col:u.col}:{id, name:id, col:'c0'};
}
function _withBadge(p){
  const n=(p&&p.withIds||[]).length; if(!n) return '';
  return `<button class="pc-with" onclick="event.stopPropagation();openWith('${p.id}')">+${n}명과 함께</button>`;
}
function openWith(pid){
  let ids=null;
  if(pid==='mkprev') ids=_mkWithList(); else { const p=S.posts().find(x=>x.id===pid); ids=p&&p.withIds; }
  if(!ids||!ids.length) return;
  const b=_mkOptSheet('함께한 사람');
  b.innerHTML=ids.map(_userInfo).map(u=>`<button class="mk-pick" onclick="_withGo('${u.id}')">${avHtml(u.id,u.name,u.col,'s')}<span class="tx"><b>${esc(u.name)}</b></span><svg class="go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('');
  openM('mkopt');
}
// 그 사람 프로필로: 떠 있는 창(이 창·글 상세)을 기록까지 걷고 넘어간다. 글쓰기 미리 보기 안에서는 넘어가지 않는다(쓰던 글을 두고 나가게 되므로)
function _withGo(id){ if(CURTAB==='post') return; _closeOverlaysThen(()=>{ if(id===ME.id) tabTap('profile'); else openUserProf(id); }); }
// 공개 범위 창에서 친한 친구 목록을 고치면 그 창의 'n명'도 바로 따라간다
toggleCloseFriend=(function(prev){ return function(id){ prev(id); const ov=document.getElementById('mo-mkopt'), b=document.getElementById('mkOptBody'); if(ov && b && ov.classList.contains('on') && b.querySelector('.mk-pick-link')) b.innerHTML=_mkVisBody(); }; })(toggleCloseFriend);
