// 스티커(12-28 사용자): 그림 / 글자 / 소리 / 영어 / 핀스팟 / 장소·시간 — 한 장에 여러 개. 자료는 m.stks=[{s:모양, pos:{x,y}, rot, k}]
//  · 화면과 올릴 그림이 같은 함수(_stkRun)로 그린다. 크기는 모두 사진 폭 360 기준. 새 스티커 = 아래 표에 한 줄.
//  · 그림 스티커 = data/stk/*.webp (Microsoft Fluent Emoji, MIT — 저작권 글은 data/stk/LICENSE.txt). 캐릭터·남의 앱 스티커·아이폰 이모지 그림은 넣지 않는다.
const STK_MIN=.4, STK_MAX=3.2, STK_MAXN=12, STK_DIR='data/stk/';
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
function _stkInfo(){ const d=new Date((typeof _ed!=='undefined'&&_ed&&_ed.ts)||Date.now()), h=d.getHours(), p=n=>String(n).padStart(2,'0'); return {at:_stkWhere(), ap:`${h<12?'오전':'오후'} ${h%12||12}:${p(d.getMinutes())}`, hm:`${p(h)}:${p(d.getMinutes())}`, md:`${d.getMonth()+1}.${d.getDate()}`, day:`${d.getMonth()+1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`, film:`'${p(d.getFullYear()%100)} ${p(d.getMonth()+1)} ${p(d.getDate())}  ${p(h)}:${p(d.getMinutes())}`}; }
const _STK_INFO=[   // d(c,I,go): go=false면 크기만 잰다. 왼쪽 위가 (0,0)
  {k:'pill', t:1, n:'기본', d(c,I,go){ const f=_stkFit(c,`${I.at} · ${I.ap}`,700,13,290), w=f.w+38, h=27; if(go){ c.fillStyle='rgba(255,255,255,.94)'; _stkRR(c,0,0,w,h,h/2); c.fill(); _stkPin(c,11,7,13); _stkF(c,700,f.px); c.fillStyle='#111'; c.fillText(f.t,27,h/2+.5); } return {w,h}; }},
  {k:'clock', t:1, n:'시계', d(c,I,go){ _stkF(c,800,52); const a=c.measureText(I.hm).width, f=_stkFit(c,`${I.day} · ${I.at}`,700,13,240), w=Math.max(a,f.w)+8, h=74; if(go){ _stkSh(c,1); c.fillStyle='#fff'; c.textAlign='center'; _stkF(c,800,52); c.fillText(I.hm,w/2,28); _stkF(c,700,f.px); c.fillText(f.t,w/2,63); } return {w,h}; }},
  {k:'film', t:1, n:'날짜', d(c,I,go){ const F='"Courier New", Menlo, Consolas, monospace'; _stkF(c,700,21,F); const w=c.measureText(I.film).width+10, h=28; if(go){ c.fillStyle='#FF8A2A'; c.shadowColor='rgba(70,18,0,.85)'; c.shadowBlur=c._u*4; c.fillText(I.film,5,h/2); c.shadowColor='rgba(255,80,0,.75)'; c.shadowBlur=c._u*3; c.fillText(I.film,5,h/2); } return {w,h}; }},
  {k:'pin', n:'핀', d(c,I,go){ const f=_stkFit(c,I.at,800,19,230), w=Math.max(f.w+8,48), h=84; if(go){ _stkSh(c,1); c.save(); _stkPin(c,w/2-20.6,0,54); c.restore(); _stkF(c,800,f.px); c.fillStyle='#fff'; c.textAlign='center'; c.fillText(f.t,w/2,71); } return {w,h}; }},
  {k:'seal', t:1, n:'도장', d(c,I,go){ const R=48, w=100, h=100; if(go){ c.translate(50,50); c.strokeStyle=c.fillStyle='rgba(255,255,255,.96)'; _stkSh(c,1); c.lineWidth=2.4; c.beginPath(); c.arc(0,0,R,0,7); c.stroke(); c.lineWidth=1.2; c.beginPath(); c.arc(0,0,31,0,7); c.stroke();
      const arc=(t,px,top)=>{ _stkF(c,800,px); c.textAlign='center'; const r=39.5; let ws=[...t].map(x=>c.measureText(x).width+1.2), S=ws.reduce((a,b)=>a+b,0), a=-S/2/r; [...t].forEach((x,i)=>{ const m=a+ws[i]/2/r; c.save(); c.rotate(top?m:-m); c.fillText(x,0,top?-r:r); c.restore(); a+=ws[i]/r; }); };
      const f=_stkFit(c,I.at,800,11.5,112); arc(f.t,f.px,true); arc('PINSPOT',8.5,false); c.textAlign='center'; _stkF(c,800,20); c.fillText(I.md,0,-5); _stkF(c,700,11); c.fillText(I.hm,0,13); } return {w,h}; }},
  {k:'ticket', t:1, n:'티켓', d(c,I,go){ const f=_stkFit(c,I.at,800,18,170), L=Math.max(f.w,86)+30, w=L+66, h=66; if(go){ c.fillStyle='#FFF8EA'; c.beginPath(); c.moveTo(6,0); c.lineTo(L-7,0); c.arc(L,0,7,Math.PI,0,true); c.lineTo(w-6,0); c.arcTo(w,0,w,6,6); c.lineTo(w,h-6); c.arcTo(w,h,w-6,h,6); c.lineTo(L+7,h); c.arc(L,h,7,0,Math.PI,true); c.lineTo(6,h); c.arcTo(0,h,0,h-6,6); c.lineTo(0,6); c.arcTo(0,0,6,0,6); c.closePath(); c.fill();
      c.strokeStyle='#C9BFA8'; c.lineWidth=1.3; c.setLineDash([3.5,3.5]); c.beginPath(); c.moveTo(L,11); c.lineTo(L,h-11); c.stroke(); c.setLineDash([]); _stkPin(c,14,11,12); c.fillStyle='#8A7F6A'; _stkF(c,800,9.5); c.fillText('PINSPOT',27,17.5); c.fillStyle='#1b1b1b'; _stkF(c,800,f.px); c.fillText(f.t,15,42); c.textAlign='center'; _stkF(c,800,18); c.fillText(I.md,L+33,26); _stkF(c,700,12); c.fillStyle='#6b6250'; c.fillText(I.hm,L+33,46); } return {w,h}; }},
  {k:'sign', t:1, n:'표지판', d(c,I,go){ const f=_stkFit(c,I.at,800,20,210), w=f.w+54, h=52; if(go){ c.fillStyle='#1C57B5'; c.beginPath(); c.moveTo(7,0); c.lineTo(w-20,0); c.lineTo(w,h/2); c.lineTo(w-20,h); c.lineTo(7,h); c.arcTo(0,h,0,h-7,7); c.lineTo(0,7); c.arcTo(0,0,7,0,7); c.closePath(); c.fill(); c.strokeStyle='#fff'; c.lineWidth=1.8; c.beginPath(); c.moveTo(8,3.5); c.lineTo(w-22,3.5); c.lineTo(w-4.5,h/2); c.lineTo(w-22,h-3.5); c.lineTo(8,h-3.5); c.arcTo(3.5,h-3.5,3.5,h-8,4.5); c.lineTo(3.5,8); c.arcTo(3.5,3.5,8,3.5,4.5); c.closePath(); c.stroke();
      c.fillStyle='#fff'; _stkF(c,800,f.px); c.fillText(f.t,16,21); _stkF(c,600,10.5); c.fillText(`${I.md}  ${I.hm}`,16.5,39); } return {w,h}; }},
  {k:'talk', n:'말풍선', d(c,I,go){ const f=_stkFit(c,I.at,700,12.5,200); _stkF(c,800,21); const a=c.measureText('지금 여기!').width, w=Math.max(a,f.w)+32, h=70; if(go){ c.fillStyle='#fff'; _stkRR(c,0,0,w,60,18); c.fill(); c.beginPath(); c.moveTo(24,56); c.lineTo(22,70); c.lineTo(40,58); c.closePath(); c.fill(); c.fillStyle='#111'; _stkF(c,800,21); c.fillText('지금 여기!',16,23); _stkF(c,700,f.px); c.fillStyle='#6b6b73'; c.fillText(f.t,16,45); } return {w,h}; }}
];

// ── 그림 ──
const _stkImgs={};
function _stkImg(id, cb){ let o=_stkImgs[id]; if(!o){ const im=new Image(); o=_stkImgs[id]={im, ok:false, cbs:[]}; im.onload=()=>{ o.ok=true; o.cbs.splice(0).forEach(f=>f()); }; im.onerror=()=>{ delete _stkImgs[id]; if(cb) toast('스티커를 불러오지 못했어요. 다시 눌러 주세요'); }; im.src=STK_DIR+id+'.webp'; } if(cb){ if(o.ok) cb(); else o.cbs.push(cb); } return o; }
const _STK_PIC='heart hearts fire spark star gstar party balloon crown hundred eyes cool lovely yum starry joy cry thumb clap coffee beer cake ramen pizza ice burger dog cat blossom tulip clover sun rainbow snow snowman moon umbrella camera music gift tree'.split(' ')
  .map(id=>({k:'g_'+id, img:id, n:'그림', d(c,I,go){ if(go){ const o=_stkImg(id); if(o.ok){ c.shadowColor='rgba(0,0,0,.28)'; c.shadowBlur=c._u*4; c.shadowOffsetY=c._u*1.2; c.imageSmoothingQuality='high'; c.drawImage(o.im,0,0,84,84); } } return {w:84,h:84}; }}));

// ── 글자. _wT 바탕 있는 딱지 / _wP 테두리 굵은 글자 / _wB 한 글자씩 튀는 글자(의성어) / _wN 네온 / _wS 도장 / _wI 기울인 글자. r = 처음 각도 ──
const _wW=(c,t,px,w)=>{ _stkF(c,w||900,px); return c.measureText(t).width; };
const _wT=(t,bg,ink,r)=>({k:'w_'+t, n:t, r, d(c,I,go){ const w=_wW(c,t,24)+32, h=46; if(go){ c.shadowColor='rgba(0,0,0,.35)'; c.shadowBlur=c._u*5; c.shadowOffsetY=c._u; c.fillStyle=bg==='#fff'?'#111':'#fff'; _stkRR(c,0,0,w,h,13); c.fill(); c.shadowColor='transparent'; c.fillStyle=bg; _stkRR(c,3.2,3.2,w-6.4,h-6.4,10); c.fill(); c.fillStyle=ink; c.textAlign='center'; c.fillText(t,w/2,h/2+1); } return {w,h}; }});
const _wP=(t,ink,out,sh,r,px)=>({k:'w_'+t, n:t, r, d(c,I,go){ const p=px||34, w=_wW(c,t,p)+20, h=p+20; if(go){ c.textAlign='center'; c.lineJoin='round'; if(sh){ c.strokeStyle=sh; c.lineWidth=9; c.strokeText(t,w/2+2.4,h/2+3.4); } c.strokeStyle=out; c.lineWidth=8; c.strokeText(t,w/2,h/2); c.fillStyle=ink; c.fillText(t,w/2,h/2); } return {w,h}; }});
const _wB=(t,inks,out,r)=>({k:'w_'+t, n:t, r, d(c,I,go){ const L=[...t], px=L.map((x,i)=>[34,40,32,38][i%4]), W=L.map((x,i)=>_wW(c,x,px[i])-1.5), w=W.reduce((a,b)=>a+b,0)+22, h=64;
    if(go) for(const pass of [0,1]){ let X=11; L.forEach((x,i)=>{ _stkF(c,900,px[i]); c.save(); c.translate(X+W[i]/2, h/2+[3,-4,4,-3][i%4]); c.rotate([-.12,.09,-.06,.13][i%4]); c.textAlign='center'; c.lineJoin='round'; if(!pass){ c.strokeStyle=out; c.lineWidth=10; c.strokeText(x,0,0); } else { c.fillStyle=inks[i%inks.length]; c.fillText(x,0,0); } c.restore(); X+=W[i]; }); } return {w,h}; }});
const _wN=(t,col,r)=>({k:'w_'+t, n:t, r, d(c,I,go){ const w=_wW(c,t,34,700)+34, h=58; if(go){ c.textAlign='center'; c.lineJoin='round'; for(const b of [12,6,3]){ c.shadowColor=col; c.shadowBlur=c._u*b; c.strokeStyle=col; c.lineWidth=3; _stkRR(c,4,4,w-8,h-8,14); c.stroke(); c.lineWidth=2.4; c.strokeText(t,w/2,h/2+1); } c.shadowBlur=0; c.fillStyle='#fff'; c.fillText(t,w/2,h/2+1); c.strokeStyle='rgba(255,255,255,.85)'; c.lineWidth=1; _stkRR(c,4,4,w-8,h-8,14); c.stroke(); } return {w,h}; }});
const _wS=(t,col,r)=>({k:'w_'+t, n:t, r, d(c,I,go){ const w=_wW(c,t,28)+34, h=52; if(go){ c.fillStyle='rgba(255,255,255,.92)'; _stkRR(c,0,0,w,h,7); c.fill(); c.strokeStyle=c.fillStyle=col; c.lineWidth=3; _stkRR(c,4,4,w-8,h-8,5); c.stroke(); c.textAlign='center'; c.fillText(t,w/2,h/2+1); } return {w,h}; }});
const _wI=(t,ink,r)=>({k:'w_'+t, n:t, r, d(c,I,go){ c.font='italic 700 38px Georgia, "Times New Roman", "Noto Serif", serif'; const w=c.measureText(t).width+20, h=54; if(go){ _stkSh(c,1); c.fillStyle=ink; c.textAlign='center'; c.fillText(t,w/2,h/2); } return {w,h}; }});
const _STK_WORD=[_wT('존맛','#FF5A3C','#fff',-6), _wT('웨이팅 중','#111','#fff',4), _wP('강추!','#FFD43B','#111','#FF5A3C',-6), _wT('분위기 최고','#fff','#111',3), _wT('숨은 맛집','#1F8A5B','#fff',-3), _wP('여기야 여기','#fff','#E5484D',null,4,28), _wT('또 올래','#8E3BD0','#fff',-5), _wT('뷰 맛집','#2B7DE9','#fff',4), _wS('오늘 휴무','#D92D20',-7), _wP('나만 알고 싶어','#fff','#111','#C359E5',-3,25), _wT('줄 서는 집','#FFD43B','#111',3), _wP('가성비 갑','#fff','#1F8A5B',null,-4,28), _wT('혼밥 가능','#FFE3EC','#C2255C',-3), _wT('오늘 하늘','#A5D8FF','#0B3D66',3), _wP('오길 잘했다','#111','#fff','#FFD43B',-3,28)];
const _STK_SND=[_wB('바글바글',['#FF5A3C','#FFB020','#2B7DE9','#1F8A5B'],'#fff',-4), _wB('지글지글',['#FFD43B','#FF8A2A'],'#5A1A00',3), _wB('냠냠',['#FF7BAC'],'#fff',-6), _wB('두근두근',['#E5484D','#FF7BAC'],'#fff',4), _wB('반짝반짝',['#FFE066','#fff'],'#5E1890',-3), _wB('찰칵!',['#fff'],'#111',5), _wB('우와아',['#2B7DE9','#4DABF7'],'#fff',-5), _wB('쿵짝쿵짝',['#C359E5','#7A2BD0'],'#fff',3), _wB('하하하',['#111'],'#FFD43B',-4), _wB('쩝쩝',['#1F8A5B'],'#fff',5), _wB('보글보글',['#E5484D','#FFB020'],'#fff',-3), _wB('살랑살랑',['#fff','#D3F9D8'],'#2B8A3E',3), _wB('덜덜',['#A5D8FF','#fff'],'#1C3F6E',-5), _wB('쏴아아',['#fff'],'#2B7DE9',4)];
const _STK_ENG=[_wP('GOOD','#fff','#111','#FF5A3C',-5,36), _wP('YUMMY','#FFD43B','#D9480F','#fff',4,34), _wN('OPEN','#FF3D7F',0), _wP('WOW','#fff','#2B7DE9','#111',-6,40), _wI('Love it','#fff',-5), _wP('MUST GO','#111','#FFD43B','#fff',-3,30), _wS('SOLD OUT','#D92D20',-8), _wI('so good','#FFE066',4), _wP('COZY','#fff','#8A5A3B','#FFE8CC',3,34), _wN('HOT','#FF8A2A',0), _wP('LET’S GO','#fff','#7A2BD0','#FFD43B',-4,32), _wI('Hello','#fff',-4), _wP('BEST','#fff','#1F8A5B','#111',5,36), _wT('MY SPOT','#111','#fff',-4), _wN('COFFEE','#4DD0E1',0)];

// ── 핀스팟: 로고와 앱 안의 핀 그림 ──
const _psGr=(c,a,b)=>{ const g=c.createLinearGradient(0,0,0,32); g.addColorStop(0,a); g.addColorStop(1,b); return g; };
function _psPin(c,x,y,h,o){   // 로고 앞 핀과 같은 모양. 폭 = h*26/34, o={out:바깥 테두리, fill, dot, face}
  o=o||{}; const k=h/34, p=new Path2D('M0 31C-4.37 24-11.5 18-11.5 10A11.5 10 0 0 1 0 0A11.5 10 0 0 1 11.5 10C11.5 18 4.37 24 0 31Z'); c.save(); c.translate(x,y); c.scale(k,k); c.translate(13,1.5); c.lineJoin='round';
  if(o.out){ c.strokeStyle=o.out; c.lineWidth=7; c.stroke(p); c.shadowColor='transparent'; } c.fillStyle=c.strokeStyle=typeof o.fill==='function'?o.fill(c):o.fill||_psGr(c,'#C359E5','#8E2FC9'); c.lineWidth=3; c.stroke(p); c.shadowColor='transparent'; c.fill(p); c.fillStyle=c.strokeStyle=o.dot||'#fff';
  if(o.face) o.face(c); else [-4.8,0,4.8].forEach(d=>{ c.beginPath(); c.arc(d,10.5,1.8,0,7); c.fill(); }); c.restore(); }
function _psWm(c,x,y,h,ink){   // 글자 로고: 앱 맨 위 로고 그림의 선을 그대로 읽어 그린다. 폭 = h*3.7
  const sv=document.querySelector('.wm-svg'); if(!sv) return; const k=h/992; c.save(); c.translate(x+20*k,y+787*k); c.scale(k,-k);
  sv.querySelectorAll('path,circle').forEach(e=>{ c.save(); const T=[]; for(let n=e;n&&n!==sv;n=n.parentNode){ const m=(n.getAttribute('transform')||'').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)/); if(m) T.unshift([+m[1],+m[2]]); } T.forEach(t=>c.translate(t[0],t[1]));
    if(e.tagName==='circle'){ c.fillStyle=ink==='#fff'?'#fff':'#8E2FC9'; c.beginPath(); c.arc(+e.getAttribute('cx'),+e.getAttribute('cy'),+e.getAttribute('r'),0,7); c.fill(); }
    else { const p=new Path2D(e.getAttribute('d')); if(e.getAttribute('fill')==='none'){ c.strokeStyle=ink; c.lineWidth=+e.getAttribute('stroke-width'); c.stroke(p); } else { c.fillStyle=ink; c.fill(p); } } c.restore(); }); c.restore(); }
const _psShade=c=>{ c.shadowColor='rgba(0,0,0,.35)'; c.shadowBlur=c._u*5; };
const _STK_PS=[
  {k:'ps_logo', n:'로고', d(c,I,go){ const w=206,h=56; if(go){ _psShade(c); c.fillStyle='#fff'; _stkRR(c,0,0,w,h,28); c.fill(); c.shadowColor='transparent'; _psPin(c,18,11,34); _psWm(c,52,12,36,'#17171A'); } return {w,h}; }},
  {k:'ps_wht', n:'흰 로고', d(c,I,go){ const w=196,h=48; if(go){ _stkSh(c,1); _psPin(c,3,5,38,{fill:'#fff',dot:'#8E2FC9'}); _stkSh(c,1); _psWm(c,42,5,40,'#fff'); } return {w,h}; }},
  {k:'ps_pin', n:'핀', d(c,I,go){ if(go){ _psShade(c); _psPin(c,5,5,78,{out:'#fff'}); } return {w:70,h:88}; }},
  {k:'ps_smile', n:'웃는 핀', r:-6, d(c,I,go){ if(go){ _psShade(c); _psPin(c,5,5,78,{out:'#fff', face:c=>{ [-4,4].forEach(d=>{ c.beginPath(); c.ellipse(d,8.6,1.5,2,0,0,7); c.fill(); }); c.lineWidth=1.6; c.lineCap='round'; c.beginPath(); c.arc(0,11.4,4.2,.25,Math.PI-.25); c.stroke(); }}); } return {w:70,h:88}; }},
  {k:'ps_mo', n:'번개 핀', r:6, d(c,I,go){ if(go){ _psShade(c); _psPin(c,5,5,78,{out:'#fff', fill:c=>_psGr(c,'#FFD84A','#F5A300'), face:c=>c.fill(new Path2D('M1.8 2.6-5 12.2h4.4L-1.8 19.4 5 9.6H.6Z'))}); } return {w:70,h:88}; }},
  {k:'ps_kok', n:'핀 콕!', r:-5, d(c,I,go){ const w=_wW(c,'핀 콕!',32)+62, h=60; if(go){ c.lineJoin='round'; c.strokeStyle='#7A22B8'; c.lineWidth=9; c.strokeText('핀 콕!',50,h/2+2); c.fillStyle='#fff'; c.fillText('핀 콕!',50,h/2+2); _psPin(c,5,4,50,{out:'#fff'}); } return {w,h}; }},
  {k:'ps_seal', n:'핀 도장', r:-10, d(c,I,go){ if(go){ c.translate(52,52); _psShade(c); c.fillStyle='#8E2FC9'; c.beginPath(); for(let i=0;i<48;i++){ const r=i%2?47.5:51, a=i/48*Math.PI*2; c.lineTo(Math.cos(a)*r,Math.sin(a)*r); } c.closePath(); c.fill(); c.shadowColor='transparent'; c.strokeStyle='rgba(255,255,255,.8)'; c.lineWidth=1.2; c.beginPath(); c.arc(0,0,27,0,7); c.stroke();
      c.fillStyle='#fff'; _stkF(c,800,11); c.textAlign='center'; const t=[...'PINSPOT ★ PINSPOT ★ ']; t.forEach((x,i)=>{ c.save(); c.rotate(i/t.length*Math.PI*2); c.fillText(x,0,-36.5); c.restore(); }); _psPin(c,-14.5,-19,38,{fill:'#fff',dot:'#8E2FC9'}); } return {w:104,h:104}; }},
  {k:'ps_here', n:'PINNED HERE', r:-4, d(c,I,go){ const w=_wW(c,'PINNED HERE',21)+64, h=48; if(go){ _psShade(c); c.fillStyle='#17171A'; _stkRR(c,0,0,w,h,24); c.fill(); c.shadowColor='transparent'; _psPin(c,16,8,31); _stkF(c,900,21); c.fillStyle='#fff'; c.fillText('PINNED HERE',47,h/2+1); } return {w,h}; }}
];
const _STK_CATS=[['pic','그림',_STK_PIC],['pov','1인칭',[]],['word','글자',_STK_WORD],['snd','소리',_STK_SND],['eng','영어',_STK_ENG],['ps','핀스팟',_STK_PS],['info','장소·시간',_STK_INFO]];
const _STK=_STK_CATS.flatMap(x=>x[2]);
const _stkDef=k=>_STK.find(x=>x.k===k)||_STK[0];
const _stkMc=document.createElement('canvas').getContext('2d');
const _stkSize=id=>{ _stkMc.save(); const z=_stkRun(_stkMc,id,1,false); _stkMc.restore(); return z; };
function _stkRun(c, id, u, go){ c.textBaseline='middle'; c.textAlign='left'; c._u=u; return _stkDef(id).d(c,_stkInfo(),go); }
// 크기·자리: 화면과 올릴 그림이 같은 셈. 돌린 스티커도 틀 밖으로 안 나가고, 틀보다 커지지 않는다
function _stkGeom(K, W, H){
  const z=_stkSize(K.s), b=W/360, mg=4*b, th=(+K.rot||0)*Math.PI/180, ac=Math.abs(Math.cos(th)), as=Math.abs(Math.sin(th));
  const u=Math.min(b*(+K.k||1), (W-2*mg)/(z.w*ac+z.h*as), (H-2*mg)/(z.w*as+z.h*ac)), w=z.w*u, h=z.h*u, hw=(w*ac+h*as)/2, hh=(w*as+h*ac)/2, P=K.pos;
  return {u, w, h, th, cx:Math.max(mg+hw,Math.min(W-mg-hw, P?P.x*W:12*b+w/2)), cy:Math.max(mg+hh,Math.min(H-mg-hh, P?P.y*H:H*.87-h/2))}; }   // 처음 자리 = 왼쪽 아래, 고르는 칸에 가리지 않을 만큼 위
// 틀에 꽉 차면 더 커지지 않으니 막대 숫자도 거기서 멈춘다
function _stkCap(K){ const b=_st.W/360, g=_stkGeom(Object.assign({},K,{k:STK_MAX}),_st.W,_st.H); K.k=Math.max(STK_MIN,Math.min(+K.k||1, g.u/b)); }
function _stkPaint(c, W, H, K){ const g=_stkGeom(K,W,H); c.save(); c.translate(g.cx,g.cy); if(g.th) c.rotate(g.th); c.translate(-g.w/2,-g.h/2); c.scale(g.u,g.u); _stkRun(c,K.s,g.u,true); c.restore(); }
const STK_PAD=8;   // 그림자·번짐이 잘리지 않게 화면 그림에 두르는 여백(사진 폭 360 기준)
function _stkBlit(cv, id, u, d, w, h){ const p=STK_PAD*u; cv.width=Math.ceil((w+p*2)*d); cv.height=Math.ceil((h+p*2)*d); Object.assign(cv.style,{width:(w+p*2)+'px',height:(h+p*2)+'px',margin:-p+'px',display:'block',pointerEvents:'none'}); const c=cv.getContext('2d'); c.scale(d,d); c.translate(p,p); c.scale(u,u); _stkRun(c,id,u*d,true); }

// ── 고르는 칸: 종류 줄 → 스티커 줄(누르면 사진에 붙는다) → 지금 스티커의 크기·각도·지우기 ──
function _stkNow(m){ m=m||_stCur(); return ((m&&m.stks)||[]).includes(_st.kk)?_st.kk:null; }
const _stkEl=K=>[...document.querySelectorAll('#stTrack .st-stk')].find(e=>e._K===K);
function _stkPanel(el, m){
  let cat=_st.stkCat||S.g('stkCat','pic'); if(!_STK_CATS.some(x=>x[0]===cat)) cat='pic'; _st.stkCat=cat; _st.stkXs=_st.stkXs||{};
  const L=_STK_CATS.find(x=>x[0]===cat)[2], K=_stkNow(m), r=K?Math.round(+K.rot||0):0, z=K?Math.round((+K.k||1)*100):100;
  el.innerHTML=`<div class="stk-cats">${_STK_CATS.map(x=>`<button class="${x[0]===cat?'on':''}" onclick="stkCat('${x[0]}')">${x[1]}</button>`).join('')}</div>
    ${cat==='pov'?_povPanel(m):`<div class="stk-row">${L.map(x=>`<button data-k="${esc(x.k)}" onclick="stkAdd(this.dataset.k)" aria-label="${x.img?'그림 스티커':esc(x.n)+' 스티커'}">${x.img?`<img src="${STK_DIR}${x.img}.webp" alt="" draggable="false">`:'<canvas></canvas>'}</button>`).join('')}</div>`}`
    +(cat==='pov'?'':K?`<div class="st-sl2"><div class="st-sl siz"><small>크기</small><input type="range" min="${STK_MIN*100}" max="${STK_MAX*100}" value="${z}" oninput="stStkSize(this.value)" aria-label="스티커 크기"><b>${z}</b></div><div class="st-sl ang"><small>각도</small><input type="range" min="-180" max="180" value="${r}" oninput="stStkRot(this.value)" onchange="stSnapOff()" aria-label="스티커 각도"><b>${r}°</b></div><button class="stk-del" onclick="stStkOff()" aria-label="이 스티커 지우기">${_stIc('<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4L17.5 7"/>',19)}</button></div>`
      :'<p class="st-note stk-tip">누르면 사진에 붙어요. 여러 개 붙일 수 있어요</p>');
  if(cat==='pov'){ _povThumbs(el); return; }
  const row=el.querySelector('.stk-row'); row.scrollLeft=_st.stkXs[cat]||0; row.addEventListener('scroll',()=>{ _st.stkXs[cat]=row.scrollLeft; },{passive:true});
  row.querySelectorAll('canvas').forEach(cv=>_stkThumb(cv,cv.parentNode.dataset.k));
}
function stkCat(k){ _st.stkCat=k; S.s('stkCat',k); _stPanel(); }
function _stkThumb(cv, id){ const z=_stkSize(id), u=Math.min(38/z.h, 104/z.w, .82); _stkBlit(cv,id,u,Math.max(2,window.devicePixelRatio||1),z.w*u,z.h*u); }
function stkAdd(id){
  const m=_stCur(); if(!m) return; m.stks=m.stks||[]; if(m.stks.length>=STK_MAXN){ toast(`한 장에 스티커는 ${STK_MAXN}개까지예요`); return; }
  const D=_stkDef(id), put=()=>{ if(!selEdit.includes(m)) return;
    const at=[[.5,.4],[.3,.24],[.7,.24],[.3,.56],[.7,.56],[.5,.16],[.5,.62],[.24,.4],[.76,.4]][m.stks.length%9];   // 앞 스티커에 꼭 겹치면 안 붙은 것처럼 보여서 자리를 돌려 가며
    const K={s:id, pos:{x:at[0],y:at[1]}, rot:D.r||0, k:1}; _stkCap(K); m.stks.push(K); if(m===_stCur()){ _st.kk=K; _st.sel=false; _stPanel(); _stDecor(); } };
  if(D.img) _stkImg(D.img,put); else put();
}
function stStkRot(v){ const k=_stkNow(); if(!k) return; const prev=+k.rot||0; k.rot=_stSnapR(v)||0; _st.snapStk=k.rot%90===0; _stAngUi(k.rot,_st.snapStk,prev); const e=_stkEl(k); if(e) _stStkPlace(e); }
function stStkSize(v){ const k=_stkNow(); if(!k) return; k.k=Math.max(STK_MIN,Math.min(STK_MAX,v/100)); _stkCap(k); _stkUi(k); const e=_stkEl(k); if(e) _stStkPlace(e,true); }
function _stkUi(k){ const w=document.querySelector('#stPanel .st-sl.siz'); if(!w) return; const v=Math.round((k.k||1)*100); w.querySelector('b').textContent=v; const i=w.querySelector('input'); if(+i.value!==v) i.value=v; }
function stStkOff(){ const m=_stCur(), k=_stkNow(m); if(!k) return; m.stks.splice(m.stks.indexOf(k),1); _st.kk=null; _stPanel(); _stDecor(); }
document.head.insertAdjacentHTML('beforeend',`<style>#stRoot .st-stk{padding:0;background:none;border-radius:6px;gap:0}
#stRoot .st-stk.sel{outline:1.5px dashed rgba(255,255,255,.9);outline-offset:3px}#stRoot.dragging .st-stk.sel{outline:none}#stRoot .st-stk.snapr{outline:1.5px dashed #FFD43B;outline-offset:3px}
#stRoot .stk-cats{display:flex;justify-content:space-between;height:28px;flex-shrink:0;background:rgba(12,12,14,.62);border-radius:9px;padding:0 3px;margin:0 -3px}#stRoot .stk-cats button{background:none;border:none;color:#dcdce1;font-size:12.5px;font-weight:600;padding:0 5px;white-space:nowrap}#stRoot .stk-cats button.on{color:#fff;box-shadow:inset 0 -2px #fff}
#stRoot .stk-row{display:flex;gap:4px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;height:56px;align-items:center;flex-shrink:0}#stRoot .stk-row::-webkit-scrollbar{display:none}
#stRoot .stk-row button{flex:none;height:52px;min-width:52px;padding:0 7px;background:none;border:none;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:8px}#stRoot .stk-row button:active{background:rgba(255,255,255,.16)}#stRoot .stk-row canvas{flex:none}#stRoot .stk-row img{width:42px;height:42px;display:block;-webkit-user-drag:none;pointer-events:none}
#stRoot .stk-tip{margin:0;height:32px;line-height:32px;color:#cfcfd4}#stRoot .st-sl2{display:flex;gap:10px;height:32px;align-items:center}#stRoot .st-sl2 .st-sl{flex:1;min-width:0;padding:0 2px;gap:7px}#stRoot .st-sl2 small{min-width:22px}#stRoot .st-sl2 b{min-width:32px}#stRoot .st-sl2 input{min-width:0;width:100%}#stRoot .stk-del{flex:none;width:36px;height:32px;background:none;border:none;color:#e6e6ea;display:flex;align-items:center;justify-content:center;padding:0}</style>`);

// ── 사진 위에 붙은 스티커 ──
function _stkDecor(sl, m){ const cur=_st.tool==='sticker'?_stkNow(m):null; (m.stks||[]).forEach(K=>{ const s=document.createElement('span'); s.className='st-stk'+(K===cur?' sel':''); s._K=K; s.appendChild(document.createElement('canvas')); sl.appendChild(s); _stStkPlace(s,true); _stStkInit(s); }); }
function _stStkPlace(s, redraw){
  const K=s._K, g=_stkGeom(K,_st.W,_st.H);
  if(redraw || s._u!==g.u){ s._u=g.u; s.style.width=g.w+'px'; s.style.height=g.h+'px'; _stkBlit(s.querySelector('canvas'),K.s,g.u,_stDpr(),g.w,g.h); }
  s.style.left=(g.cx-g.w/2)+'px'; s.style.top=(g.cy-g.h/2)+'px'; s.style.transform=K.rot?`rotate(${K.rot}deg)`:''; s.classList.toggle('snapr', !!_st.snapStk && K===_st.kk);
}
// 한 손가락 = 옮기기, 두 손가락 = 크기·각도(두 번째 손가락은 스티커 밖 아무 데나 대도 된다 — 작은 스티커에 두 손가락이 다 안 들어간다)
function _stStkInit(s){
  let st=null; const K=s._K, pts=new Map(), box=s.parentElement, root=document.getElementById('stRoot'), trash=document.getElementById('stTrash');
  const ctr=()=>{ const g=_stkGeom(K,_st.W,_st.H); return {x:g.cx/_st.W, y:g.cy/_st.H}; }, two=()=>{ const a=[...pts.values()]; return {d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, a:Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x)}; };
  const calm=()=>{ root.classList.remove('dragging'); trash.classList.remove('hot'); box.classList.remove('st-snv','st-snh'); };
  // 만진 스티커 = 지금 스티커, 맨 위로 온다. [스티커] 묶음도 같이 열린다
  const pick=()=>{ const L=_stCur().stks||[], i=L.indexOf(K), same=_st.kk===K && _st.tool==='sticker', all=[...box.querySelectorAll('.st-stk')];
    if(i>=0 && i<L.length-1){ L.splice(i,1); L.push(K); all.forEach(e=>{ e.style.zIndex=L.indexOf(e._K)+3; }); }
    _st.kk=K; all.forEach(e=>e.classList.toggle('sel',e===s)); if(same) return;
    _st.sel=false; box.querySelectorAll('.st-txh.sel').forEach(e=>e.classList.remove('sel')); _st.tool='sticker'; _stTools(); _stPanel(); };
  const down=e=>{ if(!st || pts.has(e.pointerId) || pts.size>=2) return; e.stopPropagation(); e.preventDefault(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); K.pos=ctr(); calm(); const t=two(); st={mode:'pinch', d0:t.d, a0:t.a, k0:+K.k||1, r0:+K.rot||0}; };
  const move=e=>{ if(!st || !pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); e.preventDefault();
    if(st.mode==='pinch'){ if(pts.size<2) return; const t=two(), prev=+K.rot||0; K.k=Math.max(STK_MIN,Math.min(STK_MAX,st.k0*t.d/st.d0)); K.rot=_stSnapR(st.r0+(t.a-st.a0)*180/Math.PI,5)||0; _stkCap(K); _st.snapStk=K.rot%90===0; _stAngUi(K.rot,_st.snapStk,prev); _stkUi(K); _stStkPlace(s); return; }
    const dx=e.clientX-st.x0, dy=e.clientY-st.y0;
    if(st.mode==='tap'){ if(Math.hypot(dx,dy)<6) return; st.mode='drag'; root.classList.add('dragging'); }
    let nx=st.cx+dx/_st.W, ny=st.cy+dy/_st.H; const SN=0.025, sv=Math.abs(nx-.5)<SN, sh=Math.abs(ny-.5)<SN; if(sv) nx=.5; if(sh) ny=.5;
    box.classList.toggle('st-snv', sv); box.classList.toggle('st-snh', sh);
    K.pos={x:Math.max(0,Math.min(1,nx)), y:Math.max(0,Math.min(1,ny))}; _stStkPlace(s); trash.classList.toggle('hot', _stOnTrash(e)); };
  const up=e=>{ if(!pts.delete(e.pointerId) || !st || (st.mode==='pinch' && pts.size)) return;
    const q=st, bin=q.mode==='drag' && e.type==='pointerup' && _stOnTrash(e); st=null; pts.clear(); W.forEach(([t,f])=>window.removeEventListener(t,f,true)); calm();
    if(q.mode==='pinch') stSnapOff(); else if(bin) stStkOff(); else if(q.mode==='drag') K.pos=ctr(); };   // 틀 안으로 눌러 넣은 실제 자리로 적어 둔다
  const W=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up]];
  s.addEventListener('pointerdown',e=>{ e.stopPropagation(); if(st) return; try{ s.setPointerCapture(e.pointerId); }catch(_){}
    pick(); const c=ctr(); pts.clear(); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); st={mode:'tap', x0:e.clientX, y0:e.clientY, cx:c.x, cy:c.y}; W.forEach(([t,f])=>window.addEventListener(t,f,{capture:true,passive:false})); });
}
