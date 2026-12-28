// 1인칭(12-28 사용자): 사진 위에 내 손을 덮는다 — 따봉 / 카메라 / 권투 글러브. 한 장에 하나, 자료는 m.pov={k, z:크기, flip}
//  · 그림은 모두 여기서 직접 그린다(남의 그림·캐릭터·상표 없음). 맨손, 선 있는 그림체, 사진을 많이 가리지 않는 크기(12-28 17:05 사용자 — 흰 장갑·입체 느낌·큰 크기는 뺌).
//  · 사진 폭 = 360, 아래 끝 = 0(위로 갈수록 음수). 사진·필터 다음, 글·스티커 전에 그린다(_stPaint가 부른다).
//  · 운전대처럼 위험한 행동을 따라 하게 하는 것은 넣지 않는다. 새 그림 = _POV에 한 줄.
const _PV_LN='#7E4B38', _PV_SK='#F2CBB4', _PV_SD='#D9A188', _PV_NL='#F9DFD5', _PV_CR='#BF8068';
// 선 있는 그림: 바탕색 → 안쪽 그늘(덩어리 안에서만) → 선. line을 따로 주면 그 부분만 선을 긋는다(이어지는 곳엔 선이 없게)
function _pvFill(c, d, col, shade, sd, line, lw){ const p=new Path2D(d); c.save(); c.fillStyle=col; c.fill(p); if(shade){ c.clip(p); c.fillStyle=sd; c.fill(new Path2D(shade)); } c.restore(); if(line!==''){ c.strokeStyle=col===_PV_SK?_PV_LN:col[1]==='E'&&col[2]==='2'?'#7A141B':'#33343C'; c.lineWidth=lw||2.4; c.lineCap=c.lineJoin='round'; c.stroke(new Path2D(line||d)); } }
const _pvLine=(c,d,w,col)=>{ c.strokeStyle=col||_PV_LN; c.lineWidth=w||2.4; c.lineCap=c.lineJoin='round'; c.stroke(new Path2D(d)); };
// 손가락: 선 색으로 굵게 → 그늘 → 살색을 조금 위로
function _pvFin(c, d, w){ _pvLine(c,d,w+4.6); _pvLine(c,d,w,_PV_SD); c.save(); c.translate(-.8,-1.8); _pvLine(c,d,w-3.8,_PV_SK); c.restore(); }
const _pvNail=(c,x,y,r,w,h)=>{ c.save(); c.translate(x,y); c.rotate(r); c.fillStyle=_PV_NL; c.strokeStyle=_PV_CR; c.lineWidth=1.5; c.beginPath(); c.ellipse(0,0,w,h,0,0,7); c.fill(); c.stroke(); c.restore(); };

function _pvThumb(c){   // 오른쪽 아래에서 뻗은 맨손
  c.translate(284,-74); c.scale(.8,.8);
  _pvFill(c,'M-26 -44 L10 -56 L27 -46 C36 -40 41 -31 46 -22 C54 -8 62 4 78 18 L250 128 L200 216 L46 72 C36 60 18 58 -8 56 C-32 52 -36 -34 -26 -44Z',_PV_SK,'M60 -30 C52 4 42 26 20 40 C40 52 60 70 214 210 L196 222 L30 74 L-20 60 L10 44 C34 30 44 0 40 -40Z',_PV_SD,'M27 -46 C36 -40 41 -31 46 -22 C54 -8 62 4 78 18 L250 128 M200 216 L46 72 C36 60 18 58 -8 56 C-20 54 -26 50 -28 42');
  _pvFill(c,'M-24 -34 C-24 -54 -31 -70 -32 -88 C-33 -104 -24 -113 -12 -112 C1 -111 7 -101 6 -87 C5 -74 14 -60 30 -46 L10 -24Z',_PV_SK,'M-2 -114 C-3 -90 4 -64 27 -46 L40 -50 L14 -120Z',_PV_SD,'M-24 -34 C-24 -54 -31 -70 -32 -88 C-33 -104 -24 -113 -12 -112 C1 -111 7 -101 6 -87 C5 -74 12 -60 27 -46');
  _pvNail(c,-15,-98,-.06,7.5,9.5); _pvLine(c,'M-20 -72 C-16 -75 -11 -75 -7 -73',1.8,_PV_CR);
  [['M6 -30 C-10 -34 -26 -34 -36 -29',21],['M8 -8 C-10 -12 -28 -12 -40 -7',22],['M6 14 C-10 11 -27 11 -38 15',21],['M2 35 C-10 33 -24 33 -32 36',18]].forEach(f=>_pvFin(c,f[0],f[1]));
  _pvLine(c,'M20 -30 C25 -10 24 14 17 38',1.8,_PV_CR); _pvLine(c,'M62 24 C58 36 52 44 46 52M70 32 C66 42 60 50 54 58',1.4,_PV_CR);
}
function _pvBox(c){
  const one=()=>{   // 오른손 글러브(엄지가 왼쪽)와 맨팔. 왼손은 거울에 비춘 것
    _pvFill(c,'M-26 40 L-40 260 L62 260 L30 40Z',_PV_SK,'M10 30 L28 270 L80 270 L40 30Z',_PV_SD);
    _pvFill(c,'M-40 -8 C-54 -44 -50 -92 -20 -110 C12 -126 52 -108 60 -72 C66 -42 54 -6 38 16 L-30 16 C-34 8 -36 2 -40 -8Z','#E23A3F','M36 -124 C50 -70 40 -20 10 22 L60 30 L80 -60Z','#B8232D');
    _pvLine(c,'M-26 -72 C-6 -60 26 -60 48 -70',2.4,'#8E1620');
    _pvFill(c,'M-14 6 C-36 0 -54 -22 -56 -48 C-56 -62 -42 -68 -34 -58 C-28 -44 -20 -34 -4 -26 C10 -18 6 8 -14 6Z','#E23A3F','M-52 -30 C-40 -12 -20 -6 6 -12 L4 14 L-30 10Z','#B8232D');
    _pvLine(c,'M-26 -90 C-20 -99 -12 -104 -2 -105',5,'rgba(255,255,255,.8)');
    _pvFill(c,'M-36 14 C-14 22 18 22 42 13 L42 46 C18 55 -12 55 -34 47Z','#FFFFFF','M20 8 L22 60 L50 60 L50 8Z','#D9DCE6'); };
  const side=()=>{ c.save(); c.translate(286,-62); c.rotate(-.36); c.scale(.66,.66); one(); c.restore(); };
  side(); c.save(); c.translate(360,0); c.scale(-1,1); side(); c.restore();
}
// 카메라: 눈앞에 들고 찍는 모습(뒤 화면은 없음 — 12-28 17:06 사용자). 필름 카메라 뒷면
function _pvCam(c){
  const L=92, R=268, T=-160, B=-56, flip=(f,g)=>{ c.save(); if(f){ c.translate(360,0); c.scale(-1,1); } g(); c.restore(); };
  c.translate(180,0); c.scale(.84,.84); c.translate(-180,0);
  [0,1].forEach(f=>flip(f,()=>_pvFill(c,'M248 -112 C266 -120 286 -112 292 -92 C298 -70 316 -56 342 -42 L480 34 L430 116 L296 -2 C262 -24 242 -50 244 -74Z',_PV_SK,'M244 -60 C262 -44 292 -34 316 -20 L452 78 L430 130 L230 0Z',_PV_SD)));   // 뒤로 돌아가는 손과 팔
  _pvFill(c,`M150 ${T+4} L157 ${T-15} H203 L210 ${T+4}Z`,'#D9DCE4',`M190 ${T-20} H215 V${T+6} H194Z`,'#B4B8C5','','#3A3B44'); _pvFill(c,`M104 ${T-10} H128 V${T+4} H104Z`,'#C3C7D2'); _pvFill(c,`M232 ${T-8} H250 V${T+4} H232Z`,'#EEF0F5');
  const body=`M${L+13} ${T} H${R-13} Q${R} ${T} ${R} ${T+13} V${B-13} Q${R} ${B} ${R-13} ${B} H${L+13} Q${L} ${B} ${L} ${B-13} V${T+13} Q${L} ${T} ${L+13} ${T}Z`;
  c.save(); c.clip(new Path2D(body)); c.fillStyle='#3B3C46'; c.fillRect(L,T,R-L,B-T); c.fillStyle='#2C2D35'; c.fillRect(L,B-14,R-L,14); c.fillStyle='rgba(255,255,255,.055)'; for(let y=T+34,i=0;y<B-10;y+=5,i++) for(let x=L+5+(i%2)*2.5;x<R-4;x+=5) c.fillRect(x,y,1.7,1.7);
  c.fillStyle='#DDE0E8'; c.fillRect(L,T,R-L,26); c.fillStyle='#B7BBC8'; c.fillRect(L,T+20,R-L,6); c.fillStyle='#DDE0E8'; c.fillRect(L,B-7,R-L,7); c.restore();
  c.strokeStyle='#33343C'; c.lineWidth=2.4; c.stroke(new Path2D(body)); _pvLine(c,`M${L+1} ${T+26}H${R-1}`,1.8,'#33343C');
  _pvFill(c,'M160 -165 H200 Q204 -165 204 -161 V-142 Q204 -138 200 -138 H160 Q156 -138 156 -142 V-161 Q156 -165 160 -165Z','#26272E'); _pvFill(c,'M166 -159 H194 V-144 H166Z','#8FB6D6','M182 -160 H196 V-143 H174Z','#6F97B8',null,1.6);   // 들여다보는 창
  _pvFin(c,`M${R+10} ${T+80} C${R+16} ${T+38} ${R+8} ${T-6} ${R-26} ${T-13}`,16);   // 셔터 누르는 검지
  [0,1].forEach(f=>flip(f,()=>{ _pvFin(c,`M${R+14} ${B-14} C${R+8} ${B-32} ${R-4} ${B-42} ${R-26} ${B-48}`,20); _pvNail(c,R-26,B-49.5,1.3,5.2,7); }));
}
// ax = 크기를 바꿀 때 붙박이로 두는 자리(팔이 화면 끝에서 떨어지지 않게)
const _POV=[{k:'thumb',n:'따봉',flip:1,ax:360,d:_pvThumb},{k:'cam',n:'카메라',ax:180,d:_pvCam},{k:'box',n:'권투 글러브',ax:180,d:_pvBox}], POV_MIN=.6, POV_MAX=1.6;
function _povPaint(c, W, H, pov){
  const D=pov&&_POV.find(x=>x.k===pov.k); if(!D) return; const u=W/360, z=Math.max(POV_MIN,Math.min(POV_MAX,+pov.z||1));
  c.save(); c.textBaseline='middle'; c.textAlign='left'; c.translate(0,H); c.scale(u,u); c._u=u; if(pov.flip){ c.translate(360,0); c.scale(-1,1); }
  c.translate(D.ax,0); c.scale(z,z); c.translate(-D.ax,0); D.d(c); c.restore();
}

// ── 고르는 칸([스티커] › 1인칭) ──
function _povPanel(m){ const cur=m.pov&&m.pov.k, D=_POV.find(x=>x.k===cur), b=(t,f,ic)=>`<button onclick="${f}">${_stIc(ic,17)}${t}</button>`;
  return `<div class="stk-row pov-row">${_POV.map(x=>`<button class="${x.k===cur?'on':''}" data-pov="${x.k}" onclick="stPov('${x.k}')" aria-label="1인칭 ${x.n}"><canvas></canvas><small>${x.n}</small></button>`).join('')}</div>`
    +(D?`<div class="pov-act">${D.flip?b('좌우','stPovFlip()','<path d="M12 3v18M8 7 3 12l5 5M16 7l5 5-5 5"/>'):''}<label class="st-sl siz"><small>크기</small><input type="range" min="${POV_MIN*100}" max="${POV_MAX*100}" value="${Math.round((m.pov.z||1)*100)}" oninput="stPovSize(this.value)" aria-label="1인칭 크기"><b>${Math.round((m.pov.z||1)*100)}</b></label>${b('빼기',`stPov('${cur}')`,'<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4L17.5 7"/>')}</div>`:'<p class="st-note stk-tip">누르면 사진 앞에 내 손이 나와요. 한 장에 하나만 넣을 수 있어요</p>'); }
function _povThumbs(el){ el.querySelectorAll('[data-pov] canvas').forEach(cv=>{ const d=Math.max(2,window.devicePixelRatio||1); cv.width=cv.height=46*d; const c=cv.getContext('2d'), g=c.createLinearGradient(0,0,0,cv.height); g.addColorStop(0,'#8FC7F2'); g.addColorStop(.62,'#DDF0FB'); g.addColorStop(.63,'#8CC58A'); g.addColorStop(1,'#5E9E63'); c.fillStyle=g; c.fillRect(0,0,cv.width,cv.height); _povPaint(c,cv.width,cv.height,{k:cv.parentNode.dataset.pov, z:1.5}); }); }
function _povSet(m, v){ if(v) m.pov=v; else delete m.pov; _stRedraw(); _stThumbSoon(m); _stPanel(); }
function stPov(k){ const m=_stCur(); if(!m) return; _st.kk=null; _povSet(m, m.pov&&m.pov.k===k?null:Object.assign({k},m.pov&&m.pov.z?{z:m.pov.z}:{})); _stDecor(); }
function stPovSize(v){ const m=_stCur(); if(!m||!m.pov) return; m.pov.z=v/100; document.querySelector('#stPanel .pov-act b').textContent=v; _stRedraw(); _stThumbSoon(m); }
function stPovFlip(){ const m=_stCur(); if(m&&m.pov) _povSet(m, Object.assign({},m.pov,{flip:!m.pov.flip})); }
document.head.insertAdjacentHTML('beforeend',`<style>#stRoot .stk-row.pov-row{gap:8px;justify-content:center;height:66px}#stRoot .stk-row.pov-row button{height:66px;min-width:76px;padding:0;flex-direction:column;gap:3px;color:#cfcfd4}#stRoot .pov-row canvas{width:46px;height:46px;border-radius:9px;display:block}#stRoot .pov-row small{font-size:11px;line-height:14px}#stRoot .pov-row .on{color:#fff}#stRoot .pov-row .on canvas{outline:2px solid #fff;outline-offset:-1px}
#stRoot .pov-row+.stk-tip{height:22px;line-height:22px}
#stRoot .pov-act{display:flex;justify-content:center;align-items:center;gap:6px;height:22px}#stRoot .pov-act .st-sl{flex:1;min-width:0;max-width:210px;padding:0;gap:8px}#stRoot .pov-act input{min-width:0;width:100%}#stRoot .pov-act .st-sl b{min-width:28px}#stRoot .pov-act button{background:none;border:none;color:#e6e6ea;font-size:12.5px;font-weight:600;display:flex;align-items:center;gap:5px;padding:0 8px}</style>`);
