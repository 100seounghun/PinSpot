// 1인칭(12-28 사용자): 사진 위에 내 손을 덮는다 — 따봉 / 카메라 / 권투 글러브. 한 장에 하나, 자료는 m.pov={k, flip}
//  · 그림은 모두 여기서 선으로 직접 그린다(남의 그림·캐릭터·상표 없음). 손은 흰 장갑 — 피부색을 정하지 않으려고.
//  · 사진 폭 = 360, 아래 끝 = 0(위로 갈수록 음수). 사진·필터 다음, 글·스티커 전에 그린다(_stPaint가 부른다).
//  · 운전대처럼 위험한 행동을 따라 하게 하는 것은 넣지 않는다. 새 그림 = _POV에 한 줄.
const _pvMix=(a,b,t)=>{ const h=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)), A=h(a), B=h(b); return `rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`; };
const _PV_GLOVE=['#9EA5BC','#E9ECF4','#FFFFFF'], _PV_SLEEVE=['#4A1A72','#8436B8','#A95BDB'], _PV_RED=['#8E0F1C','#DE2B38','#FF6B6B'], _PV_CUFF=['#A9AEBF','#F3F4F8','#FFFFFF'];
// 둥근 대롱(손가락·팔): 굵은 선을 어두운 색에서 밝은 색으로 여러 겹 — 빛은 왼쪽 위에서
function _pvTube(c, d, w, P, cap){ const p=new Path2D(d), N=12; c.lineCap=cap||'round'; c.lineJoin='round'; for(let i=0;i<=N;i++){ const t=i/N; c.save(); c.translate(-w*.13*t,-w*.15*t); c.strokeStyle=t<.45?_pvMix(P[0],P[1],Math.sqrt(t/.45)):_pvMix(P[1],P[2],(t-.45)/.55); c.lineWidth=w*(1-t*.82); c.stroke(p); c.restore(); } }
// 둥근 덩어리(손등·글러브): 바탕을 칠하고 안쪽 가장자리를 여러 겹 어둡게, 왼쪽 위에 밝은 빛
function _pvBlob(c, d, P, edge, hi){ const p=new Path2D(d); c.save(); c.fillStyle=P[1]; c.fill(p); c.clip(p); c.lineJoin='round'; c.globalAlpha=.09; c.strokeStyle=P[0]; for(let i=14;i>0;i--){ c.save(); c.translate(-edge*.16,-edge*.2); c.lineWidth=edge*i/7; c.stroke(p); c.restore(); }
  c.globalAlpha=1; if(hi){ const [x,y,r,a]=hi, g=c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,P[2]); g.addColorStop(1,P[2].length===7?P[2]+'00':'transparent'); c.globalAlpha=a==null?.9:a; c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2); } c.restore(); }
function _pvDrop(c, u, d, w){ c.save(); c.shadowColor='rgba(0,0,0,.42)'; c.shadowBlur=u*14; c.shadowOffsetY=u*4; const p=new Path2D(d); if(w){ c.lineCap='round'; c.lineJoin='round'; c.lineWidth=w; c.strokeStyle='#777'; c.stroke(p); } else { c.fillStyle='#777'; c.fill(p); } c.restore(); }

function _pvThumb(c, H, u){
  c.translate(34,8); c.translate(230,-110); c.rotate(-.05); c.translate(-230,110);
  const arm='M352 82 C326 34 300 0 266 -48', palm='M176 -178 C196 -196 246 -192 268 -166 C290 -138 296 -88 278 -56 C258 -32 206 -36 180 -52 C160 -70 158 -156 176 -178Z', th='M226 -150 C216 -170 208 -190 200 -222';
  _pvDrop(c,u,arm,72); _pvDrop(c,u,palm); _pvDrop(c,u,th,46);
  _pvTube(c,arm,80,_PV_SLEEVE,'butt');
  _pvBlob(c,palm,_PV_GLOVE,26,[214,-150,70]);
  _pvTube(c,'M232 -18 C250 -20 284 -44 298 -66',27,_PV_CUFF);
  _pvTube(c,th,52,_PV_GLOVE);
  [['M222 -144 C200 -149 180 -147 168 -141',37],['M220 -114 C196 -119 174 -117 161 -111',38],['M217 -84 C194 -88 175 -87 165 -81',36],['M215 -57 C197 -60 183 -59 176 -54',30]].forEach(f=>_pvTube(c,f[0],f[1],_PV_GLOVE));
}
function _pvBox(c, H, u){
  const one=()=>{   // 오른손 글러브(엄지가 왼쪽). 왼손은 거울에 비춘 것
    const arm='M306 40 L290 -40', mitt='M236 -112 C222 -150 226 -204 258 -224 C292 -244 338 -226 348 -186 C356 -152 344 -106 326 -78 C300 -62 262 -64 246 -78 C240 -88 240 -100 236 -112Z', th='M262 -92 C240 -104 226 -126 226 -156';
    _pvDrop(c,u,mitt); _pvDrop(c,u,th,38); _pvDrop(c,u,arm,64);
    _pvTube(c,arm,76,_PV_GLOVE,'butt');
    _pvBlob(c,mitt,_PV_RED,34,[272,-196,62,.85]);
    c.save(); c.strokeStyle='rgba(110,8,20,.55)'; c.lineWidth=2.6; c.lineCap='round'; c.stroke(new Path2D('M256 -188 C278 -174 316 -174 338 -184')); c.restore();
    _pvTube(c,th,42,_PV_RED);
    c.save(); c.globalAlpha=.75; c.strokeStyle='#fff'; c.lineWidth=6; c.lineCap='round'; c.stroke(new Path2D('M250 -200 C256 -210 264 -215 274 -217')); c.restore();
    _pvBlob(c,'M242 -84 C262 -70 306 -68 332 -82 L334 -34 C306 -20 264 -22 244 -36Z',_PV_CUFF,20,[268,-62,40]);
    _psPin(c,276,-66,34);
  };
  c.translate(0,14); const side=()=>{ c.save(); c.translate(300,0); c.rotate(-.07); c.scale(.94,.94); c.translate(-296,0); one(); c.restore(); };
  side(); c.save(); c.translate(360,0); c.scale(-1,1); side(); c.restore();
}
// 카메라: 뒤 화면 안에 내 사진 전체가 그대로(비율도 같게), 바깥은 같은 사진을 흐리게
function _pvCam(c, H, u, src){
  const sw=Math.min(236,(H-124)*360/H), sh=sw*H/360, bw=sw+94, bh=sh+66, bx=180-bw/2, by=-H+(H-bh)/2+4, x=bx+20, y=by+46, R=bx+bw, cx=x+sw+37, m=by+bh*.66;
  const flip=(f,g)=>{ c.save(); if(f){ c.translate(360,0); c.scale(-1,1); } g(); c.restore(); };
  [0,1].forEach(f=>flip(f,()=>{ const arm=`M366 40 C364 0 358 -26 ${R+2} ${m+66}`; _pvDrop(c,u,arm,60); _pvTube(c,arm,74,_PV_SLEEVE,'butt'); _pvTube(c,`M${R-34} ${m+70} L${R+28} ${m+48}`,28,_PV_CUFF);
    [[-46,25],[-20,28],[8,29],[35,29]].forEach(([d,w])=>_pvTube(c,`M${R-22} ${m+d} L${R+1} ${m+d-2}`,w,_PV_GLOVE)); }));
  // 몸통: 은색 윗판 + 검은 가죽 몸
  const bump=`M${180-46} ${by+6} L${180-34} ${by-17} Q${180-31} ${by-22} ${180-25} ${by-22} H${180+25} Q${180+31} ${by-22} ${180+34} ${by-17} L${180+46} ${by+6}Z`;
  c.save(); c.shadowColor='rgba(0,0,0,.45)'; c.shadowBlur=u*18; c.shadowOffsetY=u*5; c.fillStyle='#26262C'; c.fill(new Path2D(bump)); _stkRR(c,bx,by,bw,bh,20); c.fill(); c.restore();
  const sil=(a,b)=>{ const g=c.createLinearGradient(0,a,0,b); g.addColorStop(0,'#FBFBFD'); g.addColorStop(.55,'#CDD0D9'); g.addColorStop(1,'#9EA2AF'); return g; };
  c.fillStyle=sil(by-13,by+4); _stkRR(c,R-62,by-12,34,18,5); c.fill();   // 셔터
  c.fillStyle='#3A3B44'; _stkRR(c,bx+24,by-14,40,20,4); c.fill(); c.strokeStyle='rgba(255,255,255,.28)'; c.lineWidth=1.6; for(let i=0;i<7;i++){ c.beginPath(); c.moveTo(bx+29+i*5,by-11); c.lineTo(bx+29+i*5,by); c.stroke(); }   // 돌리는 단추
  c.fillStyle=sil(by-22,by+34); c.fill(new Path2D(bump)); c.fillStyle='#17171B'; _stkRR(c,180-24,by-14,48,22,6); c.fill(); c.fillStyle='#3E5C86'; _stkRR(c,180-18,by-10,36,14,4); c.fill(); c.fillStyle='rgba(255,255,255,.35)'; c.fill(new Path2D(`M${180-14} ${by+2} L${180-6} ${by-9} h7 L${180-7} ${by+2}Z`));   // 들여다보는 창
  c.save(); _stkRR(c,bx,by,bw,bh,20); c.clip(); { const g=c.createLinearGradient(0,by,0,by+bh); g.addColorStop(0,'#3D3E47'); g.addColorStop(1,'#212127'); c.fillStyle=g; c.fillRect(bx,by,bw,bh); c.fillStyle=sil(by,by+34); c.fillRect(bx,by,bw,33); c.fillStyle='rgba(0,0,0,.35)'; c.fillRect(bx,by+33,bw,2); } c.restore();
  c.strokeStyle='rgba(255,255,255,.2)'; c.lineWidth=1.2; _stkRR(c,bx+1,by+1,bw-2,bh-2,19); c.stroke();
  _psWm(c,x+16,by+9,17,'#33343B'); _psPin(c,x-1,by+7,19); c.fillStyle='#FF4D4F'; c.beginPath(); c.arc(cx,by+17,4.5,0,7); c.fill();
  // 오른쪽 단추들
  const btn=(X,Y,r)=>{ c.fillStyle='#121216'; c.beginPath(); c.arc(X,Y+1.2,r+1.2,0,7); c.fill(); c.fillStyle='#54565F'; c.beginPath(); c.arc(X,Y,r,0,7); c.fill(); };
  btn(cx-11,y+16,8); btn(cx+13,y+16,8); btn(cx+1,y+60,22); c.fillStyle='#2A2B31'; c.beginPath(); c.arc(cx+1,y+60,9,0,7); c.fill(); c.fillStyle='#E6E7EC'; [0,1,2,3].forEach(i=>{ c.save(); c.translate(cx+1,y+60); c.rotate(i*Math.PI/2); c.fill(new Path2D('M-3 -13.5H3L0 -18Z')); c.restore(); });
  c.fillStyle='#08080A'; _stkRR(c,x-4,y-4,sw+8,sh+8,8); c.fill();
  c.save(); _stkRR(c,x,y,sw,sh,5); c.clip(); c.imageSmoothingQuality='high'; c.drawImage(src,x,y,sw,sh);
  c.strokeStyle='rgba(255,255,255,.92)'; c.lineWidth=2; c.lineCap='round'; c.shadowColor='rgba(0,0,0,.5)'; c.shadowBlur=u*3; const q=12,l=16; c.stroke(new Path2D(`M${x+q} ${y+q+l}v${-l}h${l}M${x+sw-q} ${y+q+l}v${-l}h${-l}M${x+q} ${y+sh-q-l}v${l}h${l}M${x+sw-q} ${y+sh-q-l}v${l}h${-l}`)); c.restore();
  // 셔터 누르는 검지, 앞으로 나온 두 엄지
  const fin=`M${R+34} ${by+58} C${R+26} ${by+16} ${R+2} ${by-20} ${R-42} ${by-19}`; _pvDrop(c,u*.5,fin,24); _pvTube(c,fin,30,_PV_GLOVE);
  const th=`M${R+14} ${m+52} C${R+10} ${m+28} ${R-2} ${m+8} ${R-24} ${m-12}`; [0,1].forEach(f=>flip(f,()=>{ _pvDrop(c,u*.5,th,28); _pvTube(c,th,36,_PV_GLOVE); }));
}
const _POV=[{k:'thumb',n:'따봉',flip:1,d:_pvThumb},{k:'cam',n:'카메라',d:_pvCam,cam:1},{k:'box',n:'권투 글러브',d:_pvBox}];
function _povPaint(c, W, H, pov){
  const D=pov&&_POV.find(x=>x.k===pov.k); if(!D) return; const u=W/360, copy=(w,h,s)=>{ const v=document.createElement('canvas'); v.width=w; v.height=h; const q=v.getContext('2d'); q.imageSmoothingQuality='high'; q.drawImage(s,0,0,w,h); return v; };
  let src=null; if(D.cam){ src=copy(W,H,c.canvas); let b=src; for(const n of [160,60,22]) b=copy(n,Math.round(n*H/W),b); for(const n of [60,160]) b=copy(n,Math.round(n*H/W),b);   // 줄였다 키워서 흐리게(아이폰은 흐림 필터가 안 된다)
    c.save(); c.imageSmoothingQuality='high'; c.drawImage(b,-W*.04,-H*.04,W*1.08,H*1.08); c.fillStyle='rgba(0,0,0,.2)'; c.fillRect(0,0,W,H); c.restore(); }
  c.save(); c.textBaseline='middle'; c.textAlign='left'; c.translate(0,H); c.scale(u,u); c._u=u; if(pov.flip){ c.translate(360,0); c.scale(-1,1); } D.d(c,H/u,u,src); c.restore();
}

// ── 고르는 칸([스티커] › 1인칭) ──
function _povPanel(m){ const cur=m.pov&&m.pov.k, D=_POV.find(x=>x.k===cur), b=(t,f,ic)=>`<button onclick="${f}">${_stIc(ic,17)}${t}</button>`;
  return `<div class="stk-row pov-row">${_POV.map(x=>`<button class="${x.k===cur?'on':''}" data-pov="${x.k}" onclick="stPov('${x.k}')" aria-label="1인칭 ${x.n}"><canvas></canvas><small>${x.n}</small></button>`).join('')}</div>`
    +(D?`<div class="pov-act">${D.flip?b('좌우 바꾸기','stPovFlip()','<path d="M12 3v18M8 7 3 12l5 5M16 7l5 5-5 5"/>'):''}${b('빼기',`stPov('${cur}')`,'<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4L17.5 7"/>')}</div>`:'<p class="st-note stk-tip">사진 전체에 덮여요. 한 장에 하나만 넣을 수 있어요</p>'); }
function _povThumbs(el){ el.querySelectorAll('[data-pov] canvas').forEach(cv=>{ const d=Math.max(2,window.devicePixelRatio||1); cv.width=cv.height=46*d; const c=cv.getContext('2d'), g=c.createLinearGradient(0,0,0,cv.height); g.addColorStop(0,'#8FC7F2'); g.addColorStop(.62,'#DDF0FB'); g.addColorStop(.63,'#8CC58A'); g.addColorStop(1,'#5E9E63'); c.fillStyle=g; c.fillRect(0,0,cv.width,cv.height); _povPaint(c,cv.width,cv.height,{k:cv.parentNode.dataset.pov}); }); }
function _povSet(m, v){ if(v) m.pov=v; else delete m.pov; _stRedraw(); _stThumbSoon(m); _stPanel(); }
function stPov(k){ const m=_stCur(); if(!m) return; _st.kk=null; _povSet(m, m.pov&&m.pov.k===k?null:{k}); _stDecor(); }
function stPovFlip(){ const m=_stCur(); if(m&&m.pov) _povSet(m, Object.assign({},m.pov,{flip:!m.pov.flip})); }
document.head.insertAdjacentHTML('beforeend',`<style>#stRoot .stk-row.pov-row{gap:8px;justify-content:center;height:66px}#stRoot .stk-row.pov-row button{height:66px;min-width:76px;padding:0;flex-direction:column;gap:3px;color:#cfcfd4}#stRoot .pov-row canvas{width:46px;height:46px;border-radius:9px;display:block}#stRoot .pov-row small{font-size:11px;line-height:14px}#stRoot .pov-row .on{color:#fff}#stRoot .pov-row .on canvas{outline:2px solid #fff;outline-offset:-1px}
#stRoot .pov-row+.stk-tip{height:22px;line-height:22px}
#stRoot .pov-act{display:flex;justify-content:center;gap:22px;height:22px}#stRoot .pov-act button{background:none;border:none;color:#e6e6ea;font-size:12.5px;font-weight:600;display:flex;align-items:center;gap:5px;padding:0 8px}</style>`);
