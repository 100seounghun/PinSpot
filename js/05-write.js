// ═══════════════════════════════════════════════
// POST CREATE
// ═══════════════════════════════════════════════
let selEdit=[];             // selImgs와 나란히 — 다시 편집할 때 쓰는 원본과 편집 값({src, st})
let _postRatio=1;           // 이 글 사진의 비율(가로÷세로). 첫 사진에서 정하고 나머지 사진은 따라간다
let selImgs=[];              // 첨부 사진(다운스케일된 dataURL) 배열 — 최대 MAX_IMGS장
const MAX_IMGS=10;
function updateLocTxt(){
  setTimeout(()=>{ if(typeof _mkNearRender==='function' && _mkStep===1) _mkNearRender(); },0);   // 근처 장소 버튼의 '고른 것' 표시도 같이
  const el=document.getElementById('locTxt');
  const row=document.getElementById('locRow');
  const tag=document.getElementById('locRowTag');
  if(!el) return;
  // 표시 대상 좌표 + 우선 표시할 장소명(검색/체크인으로 고른 경우)
  let lat, lng, name=null, custom=false;
  if(postLoc){ lat=postLoc.lat; lng=postLoc.lng; name=postLoc.name||null; custom=true; }
  else if(LOC){ lat=LOC.lat; lng=LOC.lng; }
  else return;
  if(row) row.classList.toggle('loc-row-custom', custom);
  if(postKind==='moment' && !(postLoc&&postLoc.ck) && postScope!=='area'){ el.textContent='체크인한 곳이 여기에 표시돼요'; if(tag) tag.style.display='none'; _updateSubBtn(); _updatePostMap(); return; }
  if(tag){ tag.textContent = '변경 ›'; tag.style.color='var(--text2)'; }
  // 좌표 대신 장소명 그대로, 없으면 좌표를 역지오코딩한 동네 이름(예: "부평동"). 실패 시에만 좌표로 폴백.
  if(name){ el.textContent=name; el._locToken='name:'+name; }   // 늦게 온 동네 이름 응답이 장소명을 덮지 않게
  else {
    el.textContent='위치 확인 중…';
    const token=lat.toFixed(5)+','+lng.toFixed(5); el._locToken=token;
    _dongName(lat, lng, nm=>{
      if(el._locToken!==token) return;   // 그 사이 위치가 바뀌면 무시(오래된 응답 방지)
      el.textContent = nm ? (custom?nm:nm+' 근처') : `${lat.toFixed(4)}, ${lng.toFixed(4)}${custom?'':' 근처'}`;
    });
  }
  _refreshPinEligibility();
  _updatePostMap();
}
function onPta(){
  const v=document.getElementById('pta').value;
  if(!(typeof _ed!=='undefined' && _ed)){ if(v.trim()) S.s('ptaKeep',{t:v,at:Date.now()}); else localStorage.removeItem('ps_ptaKeep'); }   // 앱이 꺼져도 쓰던 글자는 남게(1-2 사용자 시험 — 500자를 쓰다 앱을 다시 여니 통째로 사라졌다)
  const cc=document.getElementById('charC');
  cc.textContent=v.length+' / 500';
  cc.className='char-c'+(v.length>430?' warn':'');
  _updateSubBtn();
}
// 게시 버튼 활성 조건: 내용이 있고, (핀이면) 이 장소에 최근 체크인 자격이 있을 것
let _pinEligible=true;
// 모먼트는 체크인한 곳(지금 체크인 or 체크인 목록에서 고른 곳)에서만 올릴 수 있다. 핀은 어디서나.
function _momentLocked(){ return postKind==='moment' && postScope!=='area' && !(postLoc&&postLoc.ck); }
function _updateSubBtn(){
  const v=document.getElementById('pta').value;
  const hasContent=!!v.trim()||selImgs.length>0;
  const btn=document.getElementById('subBtn');
  const lock=_momentLocked();
  // 흐린 [게시]도 눌리게 둔다 — 누르면 왜 안 되는지 알려 준다(글이나 사진을 넣어 주세요 / 먼저 체크인). 예전엔 꺼진 버튼이라 눌러도 아무 일이 없었다(12-27 밤 점검)
  if(btn){ btn.disabled=false; btn.classList.toggle('dim', !hasContent||lock); }
  // 잠금 상태 표시 — 글·사진 영역을 흐리게, 안내는 글 칸 placeholder 한 줄로
  const ta=document.getElementById('pta'), ph=document.getElementById('mkPhoto'), mw=document.getElementById('mkMapWrap');
  if(ta){ ta.readOnly=lock; ta.placeholder=lock?'먼저 위에서 체크인해 주세요':(postKind==='moment'?'지금 여기 어때요?':'이곳을 소개해 주세요'); ta.style.opacity=lock?.55:1; }
  if(ph){ ph.style.opacity=lock?.55:1; ph.style.pointerEvents=lock?'none':''; }
  if(mw) mw.classList.toggle('ck-only', postKind==='moment');
  _mkStepUI();
}
// 핀 대상 좌표: 이 지점(선택 위치) 또는 내 현재 위치
// 글쓰기 체크인 버튼의 상태 — 화면이 스스로 정한다(12-16):
//  'done'   = 이미 체크인됨(방금 체크인했거나, 핀이면 최근 그 근처에 체크인한 기록이 있음)
//  'can'    = 지금 그 장소에 있음(또는 장소를 안 정해서 내 위치가 곧 글 위치) → 누르면 체크인
//  'cannot' = 정한 장소가 지금 내 위치와 멀다 → 체크인 못 함(글은 올릴 수 있음)
function _ckState(){
  if(postLoc&&postLoc.ck) return 'done';
  const tgt=_pinTargetLoc();
  if(postKind!=='moment' && tgt && hasRecentCheckinNear(tgt.lat,tgt.lng)) return 'done';
  if(!postLoc) return 'can';
  return (tgt && _isHere(tgt.lat,tgt.lng)) ? 'can' : 'cannot';
}
function ckBtnTap(){
  const st=_ckState();
  if(st==='can'){ checkinAndWritePin(); return; }
  if(st==='cannot'){ toast('이 장소에 있을 때만 체크인할 수 있어요. 글은 그대로 올릴 수 있어요'); return; }
  toast('이미 체크인된 곳이에요');
}
function _pinTargetLoc(){
  if(postScope!=='area'&&postLoc) return {lat:postLoc.lat,lng:postLoc.lng};
  return LOC?{lat:LOC.lat,lng:LOC.lng}:null;
}
// 방문 인증 상태 재평가 + 안내 표시. 작성을 막지는 않는다(핀·모먼트 모두 어디서나 작성 가능).
//  • 인증됨(현장 or 48h 내 체크인 근처) → 작은 ✓ 안내
//  • 미인증 → "인증 배지 없이 올라가요" + 체크인 유도. 게시 버튼은 그대로 활성.
function _refreshPinEligibility(){
  const gate=document.getElementById('pinGate');
  const tgt=_pinTargetLoc();
  _pinEligible = true;   // 하위 호환용 플래그 — 더 이상 작성을 막지 않음
  const verified = !!(tgt && _isVerifiedVisit(tgt.lat,tgt.lng));
  // '지금 위치 체크인하고 글쓰기' 버튼: 이 지점 모드 + 아직 미인증일 때만(인증 경로 제시)
  const ckBtn=document.getElementById('ckWriteBtn');
  if(ckBtn){ const st=_ckState(); const nm=(postLoc&&postLoc.name)||'';
    const txt = st==='done' ? (nm?esc(nm)+' · ':'')+'체크인 완료' : st==='can' ? '체크인' : '이 장소에 있을 때 체크인할 수 있어요';
    ckBtn.innerHTML = IC_CKPIN + `<span class="ckb-t">${txt}</span>`;
    ckBtn.classList.toggle('done',st==='done'); ckBtn.classList.toggle('need',st==='can'); ckBtn.classList.toggle('off',st==='cannot'); }
  // 모먼트: 체크인 기록이 있으면 '전에 체크인한 곳에서 고르기' 줄을 늘 보여줌 — 지금 체크인한 뒤에도, 예전에 체크인한 곳도 고를 수 있다(12-16 사용자 결정)
  const rl=document.getElementById('ckRecentLink');
  if(rl){ rl.style.display='none'; }   // (12-21) 체크인한 곳 버튼 줄(`#mkNear`)과 [더보기]가 대신한다
  // 핀: 체크인은 선택 — 아직 체크인 전이면 버튼 아래에 한 줄로 알려준다
  const ph=document.getElementById('ckPinHint');
  if(ph) ph.style.display='none';
  // [지금 위치 체크인][체크인 목록] 행: 이 지점(정확 위치) 모드에서 노출
  // 체크인 버튼 줄은 없앴다(12-21 사용자 결정) — 체크인은 아래 버튼 줄의 [내 위치]가 한다
  const ckWrap=document.getElementById('ckPlaceWrap');
  if(ckWrap){ ckWrap.style.display='none'; if(postScope==='area') _collapseCkPlaceList(); }
  // 위치행: 핀·모먼트 모두 표시(동네명 + '지도에서 변경'). 핀도 이제 위치를 자유롭게 지정한다.
  const locRow=document.getElementById('locRow'), locTag=document.getElementById('locRowTag');
  const mapChangeable = postScope!=='area';
  const showLocRow = postScope!=='area';
  if(locRow){
    locRow.style.display = (showLocRow && postKind!=='moment') ? '' : 'none';   // 모먼트는 체크인한 곳에서만 → 아무 데나 고르는 '변경' 줄 없음
    locRow.classList.toggle('loc-row-btn', mapChangeable);
  }
  if(locTag) locTag.style.display = mapChangeable ? '' : 'none';
  if(gate){ gate.style.display='none'; }   // 설명 배너 제거 — 인증 여부는 체크인 버튼 상태·게시 후 카드 배지로만 보여준다
  if(false && gate){
    const ICON_CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
    const ICON_INFO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>';
    if(postScope==='area'){
      gate.style.display='none';                 // 동네글은 위치 개념이 느슨 → 안내 없음
    } else if(verified){
      gate.style.display='flex'; gate.className='pin-gate ok';
      gate.innerHTML=`<span>${ICON_CHECK}</span><span><b>방문 인증</b> 글로 올라가요.</span>`;
    } else {
      gate.style.display='flex'; gate.className='pin-gate info';
      gate.innerHTML=`<span>${ICON_INFO}</span><span>이곳은 체크인 기록이 없어 <b>방문 인증</b> 배지 없이 올라가요. 현장이라면 아래에서 체크인하고 쓰면 배지가 붙어요.</span>`;
    }
  }
  _updateSubBtn();
}
// ── 내 체크인 장소 목록(글쓰기 화면) — 평소엔 버튼만, 누르면 펼쳐짐 ──
function _collapseCkPlaceList(){
  const box=document.getElementById('ckPlaceList'), caret=document.getElementById('ckPlaceCaret');
  if(box) box.style.display='none';
  if(caret) caret.textContent='▾';
  const rc=document.getElementById('ckRecentCar'); if(rc) rc.textContent='▾';
}
function toggleCkPlaceList(){
  const box=document.getElementById('ckPlaceList'), caret=document.getElementById('ckPlaceCaret');
  if(!box) return;
  if(box.style.display!=='block'){ _renderCkPlaceList(); box.style.display='block'; if(caret) caret.textContent='▴'; const rc=document.getElementById('ckRecentCar'); if(rc) rc.textContent='▴'; }
  else _collapseCkPlaceList();
}
function _renderCkPlaceList(){
  const box=document.getElementById('ckPlaceList');
  if(!box) return;
  const seen=new Set(), items=[];
  (typeof _mkMyCkPlaces==='function'?_mkMyCkPlaces():[]).slice(0,40).forEach(c=>items.push(c));   // 같은 곳(80m 안)은 하나, 최근 순 — 위 버튼 줄과 같은 목록
  box.innerHTML=`<div class="ckplace-sub">지금까지 체크인한 곳</div>`
    +items.map(c=>`<div class="ckplace-item" id="cpi-${c.id}"><button class="cpi-main" onclick="pickCkPlace('${c.id}')"><span class="cpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:14px;height:14px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="cpi-txt"><span class="cpi-name"${c.place?'':` data-ll="${c.lat},${c.lng}"`}>${esc(c.place||'이 근처')}</span><span class="cpi-time">${fmtTime(c.ts)} 체크인<span class="cpi-hint"></span></span></span></button></div>`).join('');
  if(typeof _ckFillDong==='function') _ckFillDong(box);
}
// 모먼트인데 아직 체크인 전이면 목록을 미리 펼쳐서 '체크인이 먼저'임을 보여준다
function _ckAutoOpen(){ _collapseCkPlaceList(); }   // (예전: 목록 자동 펼침) 이제 버튼이 곧 체크인이라 펼치지 않음
// 잠긴 글 칸을 누르면: 체크인 목록을 펼치고 버튼을 한 번 흔든다
function _ckNudge(){
  if(!_momentLocked()) return;
  const b=document.getElementById('mkNear'); if(b){ b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
  toast('모먼트는 체크인한 곳에서만 올려요 · [내 위치]를 누르면 지금 여기 체크인돼요');
}
function pickCkPlace(id, silent){
  const c=_ckById(id);
  if(!c) return;
  if(false && _ckPreviewId!==id){   // (예전) 첫 탭 미리보기 → 두 번째 탭 선택. 이제 한 번 탭 = 바로 선택 + 목록 닫힘(12-15)
    _ckPreviewId=id;
    document.querySelectorAll('.ckplace-item.previewing').forEach(e=>e.classList.remove('previewing'));
    const row=document.getElementById('cpi-'+id); if(row) row.classList.add('previewing');
    if(postMapObj){ if(postMapMarker){ try{postMapMarker.setMap(null);}catch(e){} postMapMarker=null; } postMapMarker=_placePin(postMapObj,c.lat,c.lng,'checkin',{active:true},7); postMapObj.setCenter(kll(c.lat,c.lng)); }
    const hint=row&&row.querySelector('.cpi-hint'); if(hint) hint.textContent='한 번 더 탭하면 여기로 설정';
    return;
  }
  _ckPreviewId=null;
  if(postScope==='area') setPostScope('spot');       // 정확 위치 모드로 전환
  postLoc={lat:c.lat, lng:c.lng, name:c.place||null, placeId:c.placeId||null, ck:true}; // 그 체크인 위치+place_id로 설정
  updateLocTxt();
  _refreshPinEligibility();                           // 체크인한 곳 → 핀도 바로 작성 가능
  _collapseCkPlaceList();
  if(!silent) toast((c.place?`'${c.place}'${_josaP(c.place,'으로/로')}`:'체크인 장소로')+' 설정됐어요');
  if(typeof _mkNearRender==='function') _mkNearRender();
}
function onFileIn(e){
  let files=Array.from(e.target.files||[]);
  e.target.value='';                                  // 같은 파일 다시 선택 가능하게
  if(!files.length) return;
  const room=MAX_IMGS-selImgs.length;
  if(room<=0){ toast(`사진은 최대 ${MAX_IMGS}장까지 첨부할 수 있어요`); return; }
  files=files.filter(f=>/^image\//.test(f.type||'') && f.size<=15*1024*1024);
  if(!files.length){ toast('이미지 파일(15MB 이하)만 첨부할 수 있어요'); return; }
  if(files.length>room){ toast(`최대 ${MAX_IMGS}장까지라 ${room}장만 추가했어요`); files=files.slice(0,room); }
  // 각 원본을 작업용 해상도(최대 1600px)로 줄여 크롭 에디터 대기열에 담는다.
  // 선택 순서를 유지하려고 인덱스 슬롯에 담고, 모두 준비되면 1:1 크롭 에디터를 연다.
  const results=new Array(files.length); let pending=files.length;
  const done=()=>{ if(--pending===0){
    const list=results.filter(Boolean);
    if(!list.length){ toast('사진을 불러오지 못했어요'); return; }
    // 여러 장을 한 번에 고르면 편집 창을 한 장씩 열지 않고 바로 사진 칸에 넣는다(12-23 사용자, 인스타처럼) — 이 글 비율 가운데로 자르고, 고칠 사진만 [편집]
    if(list.length>1){
      const base=selImgs.length;
      list.forEach(src=>{ selImgs.push(src); selEdit[selImgs.length-1]={src, st:{rot:0, fx:{p:'none',b:1,c:1,s:1}}}; });
      _mkPhSel=base; _cropRecutOthers(-1); _renderImgPreview(); _updateSubBtn();
      toast(`${list.length}장을 넣었어요 · 고칠 사진만 눌러 [편집]`);
      return;
    }
    _startCropQueue(list);   // 한 장이면 바로 편집 창
  }};
  files.forEach((f,idx)=>{
    const r=new FileReader();
    r.onload=ev=>_downscaleImage(ev.target.result,1600,0.9,(small)=>{ results[idx]=small||ev.target.result; done(); });
    r.onerror=()=>{ results[idx]=null; done(); };
    r.readAsDataURL(f);
  });
}
// ═══════════════════════════════════════════════
// 1:1 사진 크롭 에디터 — 인스타그램식 드래그(이동)·핀치/휠(확대), 비율 1:1 고정
// ═══════════════════════════════════════════════
let _cropQueue=[], _cropState=null, _cropEditIndex=-1;
let _cropTotal=0, _cropDone=0, _cropBaseLen=0, _cropCommitted=false;
let _cropPtrs=new Map(), _cropPinch=null, _cropListenersReady=false;
const CROP_OUT_W=1080;   // 결과 가로 해상도(세로는 비율에 따라)
let _cropLastRk='1';

// 새로 첨부한 사진들을 순서대로 크롭
function _startCropQueue(list){
  _cropInitListeners();
  _cropQueue=list.slice();
  _cropTotal=_cropQueue.length; _cropDone=0;
  _cropEditIndex=-1; _cropCommitted=false; _cropBaseLen=selImgs.length;
  openM('crop');
  _loadCropImage(_cropQueue.shift());
}
// 이미 첨부한 사진을 다시 크롭(썸네일 탭)
function recropAt(i){
  if(i<0||i>=selImgs.length) return;
  _cropInitListeners();
  _cropQueue=[]; _cropTotal=1; _cropDone=0;
  _cropEditIndex=i; _cropCommitted=false; _cropBaseLen=selImgs.length;
  openM('crop');
  const m=selEdit[i];
  if(m&&m.src) _loadCropImage(m.src, m.st); else _loadCropImage(selImgs[i]);
}
function _cropInitListeners(){
  if(_cropListenersReady) return; _cropListenersReady=true;
  // 틀 밖(흐리게 보이는 부분)을 잡고 끌어도 움직이게 — 사진이 놓인 판 전체에서 받는다(12-21)
  const f=document.getElementById('cropStage'); if(!f) return;
  f.addEventListener('pointerdown',_cropPointerDown);
  f.addEventListener('pointermove',_cropPointerMove,{passive:false});
  f.addEventListener('pointerup',_cropPointerUp);
  f.addEventListener('pointercancel',_cropPointerUp);
  f.addEventListener('wheel',_cropWheel,{passive:false});
}
// 프레임이 레이아웃되어 크기가 잡힐 때까지 기다렸다가 콜백
function _cropWhenFrameSized(cb,tries){
  tries=tries||0;
  const f=document.getElementById('cropFrame');
  if(f && f.clientWidth>0 && f.clientHeight>0){ cb(f.clientWidth,f.clientHeight); return; }
  if(tries>25) return;
  requestAnimationFrame(()=>_cropWhenFrameSized(cb,tries+1));
}
// ── 필터: CSS filter 기본 함수만 쓴다(밝기→대비→채도→세피아→흑백) — 화면 미리보기와 저장 결과가 같은 계산이 되도록
const _FX_PRESETS=[
  {k:'none',   n:'원본',   b:1,    c:1,    s:1,    sp:0,   g:0},
  {k:'vivid',  n:'선명',   b:1.02, c:1.15, s:1.3,  sp:0,   g:0},
  {k:'hk',     n:'밤거리', b:.9,   c:1.14, s:1.12, sp:0,   g:0, look:1},   // look = 색 바꾸기 뒤에 빛·알갱이를 덧입힌다(17-studio.js의 _fxLook, 12-28 사용자)
  {k:'warm',   n:'따뜻',   b:1.04, c:1.02, s:1.15, sp:.28, g:0},
  {k:'sun',    n:'오후 4시', b:1.05, c:.9,   s:.95,  sp:.06, g:0, look:1},
  {k:'calm',   n:'차분',   b:1.05, c:.94,  s:.72,  sp:0,   g:0},
  {k:'film',   n:'옛 앨범', b:1.03, c:.96,  s:1.06, sp:.2,  g:0, look:1},
  {k:'vintage',n:'빈티지', b:1.06, c:.9,   s:.9,   sp:.5,  g:0},
  {k:'deep',   n:'진하게', b:.95,  c:1.28, s:1.1,  sp:0,   g:0},
  {k:'shake',  n:'막차', b:.95,  c:1.06, s:.88,  sp:0,   g:0, look:1},
  {k:'mono',   n:'흑백',   b:1.02, c:1.12, s:1,    sp:0,   g:1}
];
function _fxParams(fx){ const p=_FX_PRESETS.find(x=>x.k===fx.p)||_FX_PRESETS[0], a=fx.a!=null?fx.a:1, m=(v)=>1+(v-1)*a;   // a = 필터 세기(0~1, 12-23)
  return {b:m(p.b)*fx.b, c:m(p.c)*fx.c, s:m(p.s)*fx.s, sp:p.sp*a, g:p.g*a}; }
function _fxCss(fx){ const q=_fxParams(fx); return `brightness(${q.b}) contrast(${q.c}) saturate(${q.s}) sepia(${q.sp}) grayscale(${q.g})`; }
function _fxIsNone(fx){ return (fx.p==='none'||fx.a===0) && fx.b===1 && fx.c===1 && fx.s===1; }
function _fxApply(ctx,w,h,fx){
  const q=_fxParams(fx), im=ctx.getImageData(0,0,w,h), d=im.data, cl=v=>v<0?0:v>255?255:v;
  const S=q.s, a=1-q.sp, e=1-q.g, doS=Math.abs(S-1)>1e-3, doSp=q.sp>1e-3, doG=q.g>1e-3, off=127.5*(1-q.c);
  for(let i=0;i<d.length;i+=4){
    let r=cl(d[i]*q.b), g=cl(d[i+1]*q.b), b=cl(d[i+2]*q.b);
    r=cl(r*q.c+off); g=cl(g*q.c+off); b=cl(b*q.c+off);
    if(doS){ const R=r,G=g,B=b;
      r=cl((0.213+0.787*S)*R+(0.715-0.715*S)*G+(0.072-0.072*S)*B);
      g=cl((0.213-0.213*S)*R+(0.715+0.285*S)*G+(0.072-0.072*S)*B);
      b=cl((0.213-0.213*S)*R+(0.715-0.715*S)*G+(0.072+0.928*S)*B); }
    if(doSp){ const R=r,G=g,B=b;
      r=cl((0.393+0.607*a)*R+(0.769-0.769*a)*G+(0.189-0.189*a)*B);
      g=cl((0.349-0.349*a)*R+(0.686+0.314*a)*G+(0.168-0.168*a)*B);
      b=cl((0.272-0.272*a)*R+(0.534-0.534*a)*G+(0.131+0.869*a)*B); }
    if(doG){ const R=r,G=g,B=b;
      r=cl((0.2126+0.7874*e)*R+(0.7152-0.7152*e)*G+(0.0722-0.0722*e)*B);
      g=cl((0.2126-0.2126*e)*R+(0.7152+0.2848*e)*G+(0.0722-0.0722*e)*B);
      b=cl((0.2126-0.2126*e)*R+(0.7152-0.7152*e)*G+(0.0722+0.9278*e)*B); }
    d[i]=r; d[i+1]=g; d[i+2]=b;
  }
  ctx.putImageData(im,0,0);
}
// 원본을 90도씩 돌린 그림(회전 0이면 그대로)
function _rotSrc(src, rot, cb){
  if(!rot){ cb(src); return; }
  const im=new Image();
  im.onload=()=>{ try{
    const w=im.naturalWidth, h=im.naturalHeight, q=rot%4, cv=document.createElement('canvas');
    cv.width=(q%2)?h:w; cv.height=(q%2)?w:h;
    const c=cv.getContext('2d'); c.translate(cv.width/2,cv.height/2); c.rotate(q*Math.PI/2); c.drawImage(im,-w/2,-h/2);
    cb(cv.toDataURL('image/jpeg',0.92));
  }catch(e){ cb(src); } };
  im.onerror=()=>cb(src);
  im.src=src;
}
// 비율은 글 한 개에 하나 — 첫 사진(또는 한 장뿐인 사진)에서만 고를 수 있다
// 비율은 어느 사진에서든 고를 수 있다(12-23 사용자: '왜 비율이 비활성화?'). 바꾸면 이 글의 사진·카드가 모두 그 비율로 같이 바뀐다(_cropRecutOthers)
function _cropCanPickRatio(){ return true; }
function _cropHasOthers(){ return _cropEditIndex>=0 ? selImgs.length>1 : selImgs.length>0; }
function _rkOfRatio(r){ return Math.abs(r-1)<0.001?'1':Math.abs(r-0.8)<0.001?'45':'lock'; }
// 자르는 틀의 크기를 비율에 맞춰 잡는다(화면에 다 들어오게)
function _cropLayoutFrame(r, cb, tries){
  tries=tries||0;
  const stg=document.getElementById('cropStage'), f=document.getElementById('cropFrame');
  if(stg && f && stg.clientWidth>0 && stg.clientHeight>60){
    let fw=Math.min(stg.clientWidth*0.82,320), fh=fw/r; const mh=stg.clientHeight-12;
    if(fh>mh){ fh=mh; fw=fh*r; }
    fw=Math.round(fw); fh=Math.round(fh);
    f.style.width=fw+'px'; f.style.height=fh+'px'; f.style.aspectRatio='auto';
    cb(fw,fh); return;
  }
  if(tries>30) return;
  requestAnimationFrame(()=>_cropLayoutFrame(r,cb,tries+1));
}
// st = 편집 값({rot 회전 횟수, fx 필터·보정, rk 비율('1'|'45'|'orig'), f·tx·ty 확대와 위치}) — 다시 편집할 때 넘어온다
function _loadCropImage(src, st){
  _ovPinTop=null; _ovDy=0; { const f=document.getElementById('cropFrame'); if(f) f.style.transform=''; }
  if(!src){ _finishCrop(); return; }
  st=st||{};
  const rot=(st.rot||0)%4, fx=Object.assign({p:'none',b:1,c:1,s:1}, st.fx||{});
  _rotSrc(src, rot, (disp)=>{
    const stImg=new Image();
    stImg.onload=()=>{
      const iw=stImg.naturalWidth||stImg.width, ih=stImg.naturalHeight||stImg.height;
      if(!iw||!ih){ toast('사진을 불러오지 못했어요'); _cropSkip(); return; }
      const rk=st.rk || (_cropHasOthers() ? _rkOfRatio(_postRatio||1) : (_cropLastRk||'1'));   // 다른 사진이 있으면 지금 글 비율로 시작
      const r = rk==='lock' ? (_postRatio||1) : rk==='45' ? 0.8 : rk==='orig' ? Math.max(0.8,Math.min(1.91,iw/ih)) : 1;
      _cropLayoutFrame(r,(fw,fh)=>{
        const baseScale=Math.max(fw/iw, fh/ih);   // 틀을 빈틈없이 덮는 기본 배율
        const s=_cropState={src:disp, orig:src, rot, rk, r, fx, iw, ih, fw, fh, baseScale, dispBaseW:iw*baseScale, dispBaseH:ih*baseScale, f:1, tx:0, ty:0, thumb:null, ov:st.ov?_ovNorm(st.ov):_ovNorm(null)};
        if(st.f){ s.f=Math.max(1,Math.min(4,st.f)); s.tx=(st.tx||0)*fw; s.ty=(st.ty||0)*fh; }
        const img=document.getElementById('cropImg');
        img.src=disp;
        img.style.width=s.dispBaseW+'px';
        img.style.height=s.dispBaseH+'px';
        img.style.left=((fw-s.dispBaseW)/2)+'px';
        img.style.top=((fh-s.dispBaseH)/2)+'px';
        img.style.filter=_fxCss(fx);
        _clampCrop(); _applyCropTransform();
        const zi=document.getElementById('cropZoom'); if(zi) zi.value=s.f;
        try{ const t=document.createElement('canvas'), k=96/Math.min(iw,ih); t.width=Math.round(iw*k); t.height=Math.round(ih*k); t.getContext('2d').drawImage(stImg,0,0,t.width,t.height); s.thumb=t.toDataURL('image/jpeg',0.7); }catch(e){ s.thumb=disp; }
        _ovEdit=false; _ovSpec=false; _updateCropLabel(); _cropRenderTools(); _cropOvTools(); _cropOvPaint();
      });
    };
    stImg.onerror=()=>{ toast('사진을 불러오지 못했어요'); _cropSkip(); };
    stImg.src=disp;
  });
}
// 아래 도구(비율·필터·보정)를 지금 사진 상태대로 그린다
function _cropRenderTools(){
  const s=_cropState; if(!s) return;
  const can=_cropCanPickRatio(), rb=document.getElementById('cropRatios');
  if(rb) rb.innerHTML=[['1','1:1'],['45','4:5'],['orig','원본']].map(([k,n])=>`<button class="${s.rk===k?'on':''}" onclick="setCropRatio('${k}')">${n}</button>`).join('');
  const hint=document.getElementById('cropHint'); if(hint) hint.textContent=_cropHasOthers()?'비율을 바꾸면 이 글의 사진이 모두 같이 바뀌어요 · 사진을 끌어 보여줄 부분을 고르세요':'사진을 끌어 보여줄 부분을 고르세요 · 두 손가락이나 막대로 확대';
  const fb=document.getElementById('cropFilters');
  if(fb) fb.innerHTML=_FX_PRESETS.map(p=>`<button class="cf-item${s.fx.p===p.k?' on':''}" onclick="setCropFx('${p.k}')"><span class="cf-th" style="background-image:url(${s.thumb||''});filter:${_fxCss({p:p.k,b:1,c:1,s:1})}"></span><span>${p.n}</span></button>`).join('');
  _adjRender(); _fxAmtRender();
}
let _cropTabNow='crop';
function cropTab(t){
  { const f=document.getElementById('cropFrame');   // 사진은 [자르기] 칸에서만 움직인다 — 다른 칸으로 갈 때 지금 자리를 기억해 그대로 둔다
    if(t==='crop'){ _ovPinTop=null; } else if(_ovPinTop==null && f){ f.style.transition='none'; f.style.transform=''; _ovDy=0; _ovPinTop=f.getBoundingClientRect().top; } }
  _cropTabNow=t; if(_ovEdit && t!=='text') _cropOvSetEdit(false);
  const md=document.querySelector('#mo-crop .crop-modal'); if(md) md.classList.toggle('ov-mode', t==='text');
  setTimeout(()=>{ _cropOvPaint(); _cropOvFit(); },0);
  [['crop','cropPanelCrop'],['filter','cropPanelFilter'],['adjust','cropPanelAdjust'],['text','cropPanelText']].forEach(([k,id])=>{ const e=document.getElementById(id); if(e) e.style.display=(k===t)?'flex':'none'; });
  document.querySelectorAll('#cropTabs button').forEach(b=>b.classList.toggle('on', b.dataset.t===t));
}
function setCropRatio(rk){
  const s=_cropState; if(!s || !_cropCanPickRatio() || s.rk===rk) return;
  _cropLastRk=rk; _loadCropImage(s.orig,{rot:s.rot, fx:s.fx, rk, ov:s.ov});
}
function cropRotate(){
  const s=_cropState; if(!s) return;
  _loadCropImage(s.orig,{rot:(s.rot+1)%4, fx:s.fx, rk:s.rk==='lock'?undefined:s.rk, ov:s.ov});
}
function _cropFxPaint(){ const s=_cropState; if(!s) return; const img=document.getElementById('cropImg'); if(img) img.style.filter=_fxCss(s.fx); }
// 필터: 누르면 그 필터, 이미 고른 필터를 한 번 더 누르면 세기 막대(12-23 사용자, 인스타처럼)
let _fxAmtOpen=false;
function setCropFx(k){ const s=_cropState; if(!s) return;
  if(s.fx.p===k && k!=='none'){ _fxAmtOpen=!_fxAmtOpen; }
  else { s.fx.p=k; s.fx.a=1; _fxAmtOpen=false; }
  _cropFxPaint(); document.querySelectorAll('#cropFilters .cf-item').forEach((b,i)=>b.classList.toggle('on', _FX_PRESETS[i].k===s.fx.p)); _fxAmtRender(); }
function _fxAmtRender(){ const s=_cropState, w=document.getElementById('fxAmt'); if(!w) return;
  const show=!!(s && _fxAmtOpen && s.fx.p!=='none'); w.style.display=show?'flex':'none'; if(!show) return;
  const v=Math.round((s.fx.a!=null?s.fx.a:1)*100); const i=document.getElementById('fxAmtIn'); if(i) i.value=v; const b=document.getElementById('fxAmtVal'); if(b) b.textContent=v; }
function cropFxAmt(v){ const s=_cropState; if(!s) return; s.fx.a=Math.max(0,Math.min(1,v/100)); const b=document.getElementById('fxAmtVal'); if(b) b.textContent=Math.round(v); _cropFxPaint(); }
// 보정: 그림 한 줄(밝기·대비·채도) → 고른 것 하나만 큰 막대 + 숫자(-100~+100)
const _ADJ=[{k:'b',n:'밝기',lo:0.6,hi:1.4,ic:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'},
  {k:'c',n:'대비',lo:0.6,hi:1.4,ic:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5Z" fill="currentColor"/>'},
  {k:'s',n:'채도',lo:0,hi:2,ic:'<path d="M12 3.5C12 3.5 5.5 11 5.5 15a6.5 6.5 0 0 0 13 0C18.5 11 12 3.5 12 3.5Z"/>'}];
let _adjK='b';
function _adjToUi(a,v){ return v>=1 ? Math.round((v-1)/(a.hi-1)*100) : Math.round((v-1)/(1-a.lo)*100); }
function _adjFromUi(a,u){ return u>=0 ? 1+u/100*(a.hi-1) : 1+u/100*(1-a.lo); }
function _adjRender(){ const s=_cropState, el=document.getElementById('adjIcs'); if(!el||!s) return;
  el.innerHTML=_ADJ.map(a=>`<button class="adj-ic${a.k===_adjK?' on':''}${Math.abs(s.fx[a.k]-1)>0.004?' chg':''}" onclick="adjPick('${a.k}')"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${a.ic}</svg></i>${a.n}</button>`).join('');
  const a=_ADJ.find(x=>x.k===_adjK), u=_adjToUi(a,s.fx[a.k]);
  const nm=document.getElementById('adjNm'); if(nm) nm.textContent=a.n;
  const i=document.getElementById('cropAdjOne'); if(i) i.value=u;
  const b=document.getElementById('adjVal'); if(b) b.textContent=(u>0?'+':'')+u; }
function adjPick(k){ _adjK=k; _adjRender(); }
function cropAdjOne(u){ const s=_cropState; if(!s) return; const a=_ADJ.find(x=>x.k===_adjK); s.fx[a.k]=_adjFromUi(a,+u); _cropFxPaint();
  const b=document.getElementById('adjVal'); if(b) b.textContent=(u>0?'+':'')+u;
  const ic=document.querySelector(`#adjIcs .adj-ic.on`); if(ic) ic.classList.toggle('chg', Math.abs(s.fx[a.k]-1)>0.004); }
function cropAdj(key,v){ const s=_cropState; if(!s) return; s.fx[key]=parseFloat(v); _cropFxPaint(); }
function cropAdjReset(){ const s=_cropState; if(!s) return; s.fx.b=1; s.fx.c=1; s.fx.s=1; _cropFxPaint(); _cropRenderTools(); }
function _cropSkip(){ if(_cropQueue.length){ _loadCropImage(_cropQueue.shift()); } else { _finishCrop(); } }
function _updateCropLabel(){
  const idx=document.getElementById('cropIndex'), btn=document.getElementById('cropNextBtn');
  if(_cropEditIndex>=0){ if(idx) idx.textContent=''; if(btn) btn.textContent='완료'; return; }
  if(idx) idx.textContent = _cropTotal>1 ? ` ${_cropDone+1}/${_cropTotal}` : '';
  if(btn) btn.textContent = _cropQueue.length ? '다음' : '완료';
}
function _applyCropTransform(){
  const s=_cropState; if(!s) return;
  const img=document.getElementById('cropImg'); if(!img) return;
  img.style.transform=`translate(${s.tx}px, ${s.ty}px) scale(${s.f})`;
}
// 이미지가 항상 프레임을 덮도록 이동량 제한(빈 여백 방지)
function _clampCrop(){
  const s=_cropState; if(!s) return;
  const maxTx=Math.max(0,(s.dispBaseW*s.f - s.fw)/2);
  const maxTy=Math.max(0,(s.dispBaseH*s.f - s.fh)/2);
  s.tx=Math.max(-maxTx,Math.min(maxTx,s.tx));
  s.ty=Math.max(-maxTy,Math.min(maxTy,s.ty));
}
// 확대(중심 또는 핀치/휠 지점 기준). ux,uy는 프레임 좌표.
function _cropSetScale(nf, ux, uy){
  const s=_cropState; if(!s) return;
  nf=Math.max(1,Math.min(4,nf));
  const u_x=ux - s.fw/2, u_y=uy - s.fh/2;   // 프레임 중심 기준
  const ratio=nf/s.f;
  s.tx = u_x - ratio*(u_x - s.tx);
  s.ty = u_y - ratio*(u_y - s.ty);
  s.f=nf;
  _clampCrop(); _applyCropTransform();
  const zi=document.getElementById('cropZoom'); if(zi && Math.abs(parseFloat(zi.value)-nf)>0.005) zi.value=nf;
}
function cropZoomSlider(v){ const s=_cropState; if(!s) return; _cropSetScale(parseFloat(v), s.fw/2, s.fh/2); }
function _cropWheel(e){
  const s=_cropState; if(!s || _cropTabNow!=='crop') return;   // 사진은 [자르기] 칸에서만 움직인다(12-23 사용자)
  e.preventDefault();
  const rect=document.getElementById('cropFrame').getBoundingClientRect();
  _cropSetScale(s.f*(e.deltaY<0?1.08:0.926), e.clientX-rect.left, e.clientY-rect.top);
}
function _cropPointerDown(e){
  if(_cropTabNow!=='crop') return;   // 사진은 [자르기] 칸에서만 움직인다 — [글]·[필터]·[보정]에서는 고정(12-23 사용자)
  const f=e.currentTarget;
  try{ f.setPointerCapture(e.pointerId); }catch(_){}
  _cropPtrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(_cropPtrs.size>=2) _cropPinch=null;   // 핀치 재초기화
  const fr=document.getElementById('cropFrame'); if(fr) fr.classList.add('grabbing');
  e.preventDefault();
}
function _cropPointerMove(e){
  if(!_cropPtrs.has(e.pointerId)||!_cropState) return;
  const prev=_cropPtrs.get(e.pointerId), cur={x:e.clientX,y:e.clientY};
  _cropPtrs.set(e.pointerId,cur);
  const s=_cropState;
  if(_cropPtrs.size===1){
    s.tx += cur.x-prev.x; s.ty += cur.y-prev.y;
    _clampCrop(); _applyCropTransform();
  } else {
    const it=[..._cropPtrs.values()], a=it[0], b=it[1];
    const dist=Math.hypot(a.x-b.x, a.y-b.y);
    const rect=document.getElementById('cropFrame').getBoundingClientRect();
    const midX=(a.x+b.x)/2-rect.left, midY=(a.y+b.y)/2-rect.top;
    if(_cropPinch && _cropPinch.dist){
      _cropSetScale(s.f*(dist/_cropPinch.dist), midX, midY);   // 핀치 지점 기준 확대
      s.tx += midX-_cropPinch.midX; s.ty += midY-_cropPinch.midY; // 두 손가락 이동 따라가기
      _clampCrop(); _applyCropTransform();
    }
    _cropPinch={dist, midX, midY};
  }
  e.preventDefault();
}
function _cropPointerUp(e){
  _cropPtrs.delete(e.pointerId);
  if(_cropPtrs.size<2) _cropPinch=null;
  if(_cropPtrs.size===0){ const f=document.getElementById('cropFrame'); if(f) f.classList.remove('grabbing'); }
}
// 현재 프레임에 보이는 1:1 영역을 캔버스로 렌더 → JPEG dataURL
function _renderCropCanvas(){
  const s=_cropState; if(!s) return null;
  try{
    const displayScale=s.baseScale*s.f;         // 원본 px → 화면 px
    const dispW=s.dispBaseW*s.f, dispH=s.dispBaseH*s.f;
    const dispLeft=s.fw/2 + s.tx - dispW/2;      // 표시 이미지 좌상단(프레임 좌표)
    const dispTop =s.fh/2 + s.ty - dispH/2;
    let sx=(0-dispLeft)/displayScale, sy=(0-dispTop)/displayScale;   // 프레임 좌상단의 원본 좌표
    let sW=s.fw/displayScale, sH=s.fh/displayScale;
    // 원본 경계 안으로 보정(부동소수 오차/여백 방지)
    if(sW>s.iw) sW=s.iw; if(sH>s.ih) sH=s.ih;
    if(sx<0) sx=0; if(sy<0) sy=0;
    if(sx+sW>s.iw) sx=s.iw-sW; if(sy+sH>s.ih) sy=s.ih-sH;
    const im=document.getElementById('cropImg');
    const outH=Math.round(CROP_OUT_W/(s.r||1));
    const cv=document.createElement('canvas'); cv.width=CROP_OUT_W; cv.height=outH;
    const ctx=cv.getContext('2d', {willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(im, sx, sy, sW, sH, 0, 0, CROP_OUT_W, outH);
    if(!_fxIsNone(s.fx)) _fxApply(ctx, CROP_OUT_W, outH, s.fx);
    if(typeof _ovDraw==='function') _ovDraw(ctx, CROP_OUT_W, outH, s.ov);   // 사진 위 글(12-22)
    return cv.toDataURL('image/jpeg',0.85);
  }catch(e){ return null; }
}
// 글 비율이 바뀌면 다른 사진을 원본에서 다시 자른다(확대·위치·필터·사진 위 글은 그대로)
function _cropRecutOthers(skip){
  const r=_postRatio||1;
  selEdit.forEach((m,i)=>{
    if(i===skip || !m || m.card || !m.src) return;
    const st=m.st||{};
    _rotSrc(m.src, (st.rot||0)%4, (disp)=>{
      const im=new Image();
      im.onload=()=>{ try{
        const iw=im.naturalWidth, ih=im.naturalHeight; if(!iw||!ih) return;
        const fw=320, fh=320/r, base=Math.max(fw/iw, fh/ih), f=Math.max(1,Math.min(4,st.f||1));
        const dW=iw*base*f, dH=ih*base*f, mx=(dW-fw)/2, my=(dH-fh)/2;
        const tx=Math.max(-mx,Math.min(mx,(st.tx||0)*fw)), ty=Math.max(-my,Math.min(my,(st.ty||0)*fh));
        const sc=base*f; let sx=((dW-fw)/2-tx)/sc, sy=((dH-fh)/2-ty)/sc, sW=fw/sc, sH=fh/sc;
        if(sx<0) sx=0; if(sy<0) sy=0; if(sx+sW>iw) sx=iw-sW; if(sy+sH>ih) sy=ih-sH;
        const oh=Math.round(CROP_OUT_W/r), cv=document.createElement('canvas'); cv.width=CROP_OUT_W; cv.height=oh;
        const ctx=cv.getContext('2d',{willReadFrequently:true}); ctx.imageSmoothingQuality='high';
        ctx.drawImage(im, sx, sy, sW, sH, 0, 0, CROP_OUT_W, oh);
        const fx=Object.assign({p:'none',b:1,c:1,s:1}, st.fx||{}); if(!_fxIsNone(fx)) _fxApply(ctx, CROP_OUT_W, oh, fx);
        if(st.ov && typeof _ovDraw==='function') _ovDraw(ctx, CROP_OUT_W, oh, st.ov);
        if(selEdit[i]!==m) return;   // 그 사이 빠졌거나 바뀌었으면 그만
        selImgs[i]=cv.toDataURL('image/jpeg',0.85); m.st=Object.assign({},st,{rk:_rkOfRatio(r)==='lock'?undefined:_rkOfRatio(r)});
        _renderImgPreview();
      }catch(e){} };
      im.src=disp;
    });
  });
}
// '다음/완료' — 현재 사진 크롭 확정
function cropConfirm(){
  const s=_cropState; if(!s) return;
  const out=_renderCropCanvas();
  if(!out){ toast('사진 편집에 실패했어요. 다시 시도해주세요'); return; }
  const meta={src:s.orig, st:{rot:s.rot, fx:Object.assign({},s.fx), rk:s.rk==='lock'?undefined:s.rk, f:s.f, tx:s.tx/s.fw, ty:s.ty/s.fh, ov:(s.ov&&(s.ov.t||'').trim())?Object.assign({},s.ov):undefined}};
  { const ch=Math.abs((_postRatio||1)-s.r)>0.001; _postRatio=s.r; if(ch){ if(typeof _tcReflow==='function') _tcReflow(); _cropRecutOthers(_cropEditIndex); } }   // 고른 비율이 이 글의 비율(다른 사진·카드도 따라감)
  if(_cropEditIndex>=0){                 // 재편집
    selImgs[_cropEditIndex]=out; selEdit[_cropEditIndex]=meta; _cropCommitted=true;
    _renderImgPreview(); _updateSubBtn();
    history.back(); return;
  }
  if(selImgs.length>=MAX_IMGS){ toast(`사진은 최대 ${MAX_IMGS}장까지예요`); _finishCrop(); return; }
  selImgs.push(out); selEdit[selImgs.length-1]=meta; _cropDone++;
  if(_cropQueue.length) _loadCropImage(_cropQueue.shift());   // 다음 사진
  else _finishCrop();
}
function _finishCrop(){ _cropCommitted=true; _renderImgPreview(); _updateSubBtn(); history.back(); }
function cropCancel(){ history.back(); }   // 뒤로 → closeM('crop') → _cleanupCrop()
// 크롭 모달이 닫힐 때 정리(취소/뒤로면 이번 세션 추가분 되돌림)
function _cleanupCrop(){
  if(!_cropCommitted && _cropEditIndex<0 && selImgs.length>_cropBaseLen){ selImgs.length=_cropBaseLen; selEdit.length=_cropBaseLen; }
  if(!selImgs.length) _postRatio=1;
  cropTab('crop');
  _cropQueue=[]; _cropState=null; try{ _cropOvPaint(); }catch(e){} _cropEditIndex=-1; _cropCommitted=false;
  _cropPtrs.clear(); _cropPinch=null;
  const f=document.getElementById('cropFrame'); if(f) f.classList.remove('grabbing');
  _renderImgPreview(); _updateSubBtn();
}
// ② 사진 단계 화면(12-21, 인스타·틱톡처럼): 큰 미리보기 1장 + 아래 작은 사진 줄(고른 순서 번호).
//  작은 사진 누르기 = 큰 미리보기로 / 큰 미리보기의 [편집] = 자르기·필터·보정 창 / ✕ = 빼기 / 꾹 눌러 끌기 = 순서 바꾸기.
let _mkPhSel=0;
const _mkStkPin='<svg viewBox="0 0 26 34" aria-hidden="true"><path d="M13 33C13 33 24 20.4 24 13.5A11 11 0 1 0 2 13.5C2 20.4 13 33 13 33Z" fill="#A843D7"/><circle cx="13" cy="13.5" r="4" fill="#fff"/></svg>';
function _renderImgPreview(){
  const wrap=document.getElementById('imgPrevWrap'), big=document.getElementById('mkPhBig');
  if(!wrap) return;
  const n=selImgs.length;
  if(_mkPhSel>=n) _mkPhSel=Math.max(0,n-1);
  if(big){
    if(!n){ big.className='mk-ph-big empty'; big.style.aspectRatio=String(_postRatio||1); big.style.display=''; big.onclick=e=>mkAddMenu(e.currentTarget); big.innerHTML=`<span class="mk-ph-empty"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><small>${postKind==='moment'?'사진이나 글 카드를 넣으면':'사진을 넣으면'} 여기서 크게 보여요</small></span>`; }   // 사진이 없을 땐 빈 미리보기 칸(누르면 넣기 메뉴) — 12-23 사용자: '밑에 빈 곳은 미리보기 창으로'
    else { big.onclick=null; big.style.display=''; big.className='mk-ph-big'; big.style.aspectRatio=String(_postRatio||1);
      big.innerHTML=`<img src="${selImgs[_mkPhSel]}" alt=""><span class="mk-ph-no">${_mkPhSel+1} / ${n}</span>${_mkSticker&&_mkPhSel===0?`<span class="mk-stk">${_mkStkPin}${esc(_mkStickerText())}</span>`:''}<button class="mk-stk-tg${_mkSticker?' on':''}" onclick="mkStickerToggle()">${_mkSticker?'스티커 빼기':'장소·시간 스티커'}</button><button class="mk-ph-edit" onclick="recropAt(${_mkPhSel})">편집</button><button class="mk-ph-rm" onclick="rmImgAt(${_mkPhSel})" aria-label="이 사진 빼기"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`; }
  }
  // 고른 사진 격자(12-23 사용자, 인스타처럼): 큰 미리보기 아래에 4칸씩, 번호 + 맨 끝 [+]
  if(big && wrap.previousElementSibling!==big) big.after(wrap);
  wrap.classList.add('mk-grid');
  wrap.style.display='grid';
  const thumbs=selImgs.map((src,i)=>`<div class="img-thumb${i===_mkPhSel?' on':''}" data-i="${i}"><img src="${src}" alt="" draggable="false"><span class="img-no">${i+1}</span></div>`).join('');
  const plus=`<button class="img-add" onclick="mkAddMenu(this)" aria-label="사진·글 카드 넣기"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`;
  const nAdd=n>=MAX_IMGS?0:1;   // [+]는 하나만, 사진 뒤에 붙고 줄은 옆으로 밀어 본다(12-23 사용자)
  wrap.innerHTML=thumbs+plus.repeat(nAdd);
  _mkThumbDragInit(wrap);
  const note=document.getElementById('mkPhNote'); if(note) note.textContent = n ? `${n} / ${MAX_IMGS}장 · 누르면 크게 보기 · 꾹 눌러 끌면 순서 바꾸기` : `최대 ${MAX_IMGS}장 · 사진 없이 올려도 돼요`;
  _mkStepUI();
}
// [+]를 누르면 그 자리에 작은 메뉴: [앨범에서][글 카드(모먼트만)][카메라] (12-23 사용자: 위 버튼 줄 대신)
function mkAddMenu(anchor){
  let m=document.getElementById('mkAddPop');
  if(!m){ m=document.createElement('div'); m.id='mkAddPop'; m.className='mk-add-pop'; document.body.appendChild(m);
    document.addEventListener('pointerdown',e=>{ const mm=document.getElementById('mkAddPop'); if(mm&&mm.classList.contains('on')&&!mm.contains(e.target)&&!e.target.closest('.img-add,.mk-ph-big.empty')){ mm.classList.remove('on'); _popShut(e); } },true); }
  if(m.classList.contains('on')){ m.classList.remove('on'); return; }
  const ic=(d)=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const go=(f)=>`onclick="document.getElementById('mkAddPop').classList.remove('on');${f}"`;
  m.innerHTML=`<button ${go("document.getElementById('fileIn').click()")}>${ic('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8 8.5"/>')}앨범에서</button>`
   +(postKind==='moment'?`<button ${go("openTextCard()")}>${ic('<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 9h8M12 9v7"/>')}글 카드</button>`:'')
   +`<button ${go("document.getElementById('fileCam').click()")}>${ic('<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4Z"/><circle cx="12" cy="13.2" r="3.4"/>')}카메라</button>`;
  const r=anchor.getBoundingClientRect(); m.classList.add('on');
  const mw=m.offsetWidth, mh=m.offsetHeight, vw=window.innerWidth, vh=window.innerHeight;
  let left=Math.min(Math.max(8, r.left), vw-mw-8), top=r.bottom+6;
  if(anchor.classList.contains('mk-ph-big')){ left=(vw-mw)/2; top=r.top+r.height/2-mh/2; }
  else if(top+mh>vh-80) top=r.top-mh-6;
  m.style.left=left+'px'; m.style.top=top+'px';
}
// 큰 미리보기를 옆으로 밀면 이전·다음 사진(12-23 사용자: '스와이프되도록')
(function(){ let sx=null, sy=0;
  document.addEventListener('touchstart',e=>{ const b=e.target.closest&&e.target.closest('#mkPhBig'); if(!b||b.classList.contains('empty')||e.touches.length>1){ sx=null; return; } sx=e.touches[0].clientX; sy=e.touches[0].clientY; },{passive:true});
  document.addEventListener('touchend',e=>{ if(sx==null) return; const t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy; sx=null;
    if(Math.abs(dx)<40||Math.abs(dx)<Math.abs(dy)*1.3) return; const n=selImgs.length; if(n<2) return;
    const k=Math.max(0,Math.min(n-1,_mkPhSel+(dx<0?1:-1))); if(k!==_mkPhSel){ _mkPhSel=k; _renderImgPreview();  } },{passive:true});
})();
// 작은 사진 줄: 짧게 누르면 고르기, 꾹(0.25초) 누른 채 끌면 순서 바꾸기
function _mkThumbDragInit(wrap){
  wrap.querySelectorAll('.img-thumb').forEach(el=>{
    let t=null, drag=false, sx=0, sy=0, from=+el.dataset.i;
    const down=e=>{ sx=e.clientX; sy=e.clientY; drag=false; t=setTimeout(()=>{ drag=true; el.classList.add('drag'); try{ el.setPointerCapture(e.pointerId); }catch(_){} if(navigator.vibrate) navigator.vibrate(15); },250); };
    const move=e=>{
      if(!drag){ if(Math.hypot(e.clientX-sx,e.clientY-sy)>8){ clearTimeout(t); } return; }
      e.preventDefault(); el.style.transform=`translate(${e.clientX-sx}px,${e.clientY-sy}px)`;
    };
    const up=e=>{
      clearTimeout(t);
      if(!drag){ if(Math.hypot(e.clientX-sx,e.clientY-sy)<=8){ _mkPhSel=from; _renderImgPreview(); } return; }
      drag=false; el.classList.remove('drag'); el.style.transform='';
      const items=[...wrap.querySelectorAll('.img-thumb')];
      const others=items.filter(x=>x!==el);          // 끌고 있는 사진을 뺀 나머지 중 몇 번째 앞에 놓였나
      let to=others.length;
      // 격자(여러 줄): 손을 뗀 자리에서 가장 가까운 칸 앞/뒤(12-23)
      { let best=1e9; others.forEach((o,k)=>{ const r=o.getBoundingClientRect(), d=Math.hypot(e.clientX-(r.left+r.width/2), e.clientY-(r.top+r.height/2)); if(d<best){ best=d; to = e.clientX<r.left+r.width/2 ? k : k+1; } }); }
      if(to!==from && to>=0){ const [a]=selImgs.splice(from,1), [b]=selEdit.splice(from,1); selImgs.splice(to,0,a); selEdit.splice(to,0,b); _mkPhSel=to; _renderImgPreview(); }
    };
    el.addEventListener('pointerdown',down);
    el.addEventListener('pointermove',move,{passive:false});
    el.addEventListener('pointerup',up);
    el.addEventListener('pointercancel',()=>{ clearTimeout(t); drag=false; el.classList.remove('drag'); el.style.transform=''; });
    el.addEventListener('contextmenu',e=>e.preventDefault());
    el.addEventListener('touchmove',e=>{ if(drag) e.preventDefault(); },{passive:false});   // 폰: 꾹 누른 뒤 끌 때 줄이 옆으로 밀리며 끌기가 끊기지 않게
  });
}
function rmImgAt(i){
  selImgs.splice(i,1); selEdit.splice(i,1); if(!selImgs.length) _postRatio=1;
  if(_mkPhSel>i || _mkPhSel>=selImgs.length) _mkPhSel=Math.max(0,_mkPhSel-1);
  _renderImgPreview();
  _updateSubBtn();
}
function rmImg(){                       // 전체 초기화(게시 후 등)
  selImgs=[]; selEdit=[]; _postRatio=1;
  _renderImgPreview();
  document.getElementById('fileIn').value='';
}
// 이미지 다운스케일: 최대 변 maxDim(px)로 줄이고 JPEG(quality)로 재인코딩 → 수백 KB로 축소.
// 실패 시(cb(null)) 호출부에서 원본으로 폴백한다.
function _downscaleImage(dataUrl, maxDim, quality, cb){
  try{
    const img=new Image();
    img.onload=()=>{
      let w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
      if(!w||!h){ cb(null); return; }
      if(w>maxDim||h>maxDim){ const s=Math.min(maxDim/w, maxDim/h); w=Math.round(w*s); h=Math.round(h*s); }
      try{
        const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
        cv.getContext('2d').drawImage(img,0,0,w,h);
        cb(cv.toDataURL('image/jpeg',quality));
      }catch(e){ cb(null); }
    };
    img.onerror=()=>cb(null);
    img.src=dataUrl;
  }catch(e){ cb(null); }
}
function setPostKind(k){
  postKind=k;
  { const sp=document.getElementById('s-post'); if(sp) sp.dataset.kind=k; }   // 모먼트에만 [글 카드] 버튼(12-22)
  if(k==='moment' && postLoc && !postLoc.ck){ postLoc=null; }   // 모먼트는 체크인한 곳에서만
  document.getElementById('pkMoment').classList.toggle('active',k==='moment');
  document.getElementById('pkPin').classList.toggle('active',k==='pin');
  _renderKindBar();
  updateLocTxt();   // 종류에 따라 위치 문구·잠금 상태가 달라지므로 항상 다시 그린다
  if(k!=='moment' && postMapObj) setTimeout(()=>{ postMapObj.relayout(); _updatePostMap(); },60);   // 모먼트→핀 전환 시 숨었던 지도 다시 맞춤
  try{ _ckAutoOpen(); }catch(e){}
}
// ① 종류 설명 바(SVG: "모먼트에 대한 설명") — 탭하면 모먼트/핀 선택지 펼침
function _renderKindBar(){
  const m=postKind==='moment';
  const sm=document.getElementById('segMoment'), sp=document.getElementById('segPin'), hint=document.getElementById('mkHint');
  if(sm) sm.classList.toggle('on',m); if(sp) sp.classList.toggle('on',!m);
  if(hint) hint.textContent=m?'지금 있는 곳에 체크인하고 올려요 · 24시간 뒤 사라져요':'어디든 올릴 수 있어요 · 지도에 계속 남아요';
  const bar=document.getElementById('mkKindBar'); if(!bar) return;
  bar.innerHTML=`<span class="mkb-em">${m?'⚡':'📌'}</span><b>${m?'모먼트':'핀'}</b><span class="mkb-sub">${m?'24시간 동안 보여지고, 그 뒤엔 내 프로필에만 남아요':'지도에 영구적으로 남는 기록이에요'}</span><span class="mkb-car">▾</span>`;
}
function toggleKindPick(force){
  const t=document.getElementById('pkToggle'); if(!t) return;
  const open = (force===undefined) ? t.style.display==='none' : !!force;
  t.style.display=open?'flex':'none';
}
// 만들기 탭 팝업(SVG: + 누르면 [모먼트][핀] 선택) — 이미 글쓰기 화면이면 토글만
// 하단 탭을 누르면 항상 그 탭의 '처음 화면'이 나온다(홈 탭 재탭과 같은 규칙).
//  예전엔 장소 페이지(검색 탭 안)를 보고 있을 때 검색 탭을 눌러도 아무 일이 없었음.
function tabTap(tab){
  _locAgain();   // 걸어온 사이 바뀐 내 위치
  if(tab==='search'){
    const sc=document.getElementById('s-search'), onRoot=CURTAB==='search' && !_srchDeep() && !_srchSubOpen() && !_placeOpen && sc.scrollTop<5;
    if(onRoot){ _hideSrchAc(); return; }   // 이미 검색 첫 화면이면 그대로(키보드 안 띄움, 12-22 사용자)
    _tabFresh(()=>{ _srchPlaceHist=false; _srchBackList=null; clearSearch(true); goTab('search'); sc.scrollTop=0; });
    return;
  }
  if(tab==='messages'){ _tabFresh(()=>goTab('messages')); return; }   // 채팅 중이면 닫히고 목록
  if(tab==='profile'){ _tabFresh(()=>{ goTab('profile'); setProfMode('posts'); const r=document.getElementById('s-profile'); if(r) r.scrollTop=0; }); return; }
  _tabFresh(()=>goTab(tab));
}
// ── 장소·축제·명소 화면의 [글쓰기] — 한 곳에서(12-29 사용자: '체크인이 됐든 안 됐든 핀만 써진다') ──
//  그곳에 체크인한 적이 있거나 지금 거기 있으면 [모먼트][핀]을 고르고, 둘 다 아니면(핀만 되는 곳) 고르게 하지 않고 바로 핀.
//  모먼트를 고르면: 이미 체크인한 곳 = 바로 꾸미기, 지금 거기 있는데 체크인 전 = 그 장소에 체크인부터 하고 이어서 꾸미기.
let _mkPopAt=null;
function _ckedAt(l){
  const at={lat:l.lat,lng:l.lng,place:l.name||'',placeId:l.placeId||null};   // 축제·명소는 카카오 번호가 없고 넓어서 둘레 300m 안 체크인이면 그곳으로 본다
  return checkinsOf(ME&&ME.id).some(c=>_ckSame(c,at,50) || (!l.placeId && dist(c.lat,c.lng,l.lat,l.lng)<=PIN_CHECKIN_RADIUS));
}
function _writeAt(l){
  const here=!!(LOC && dist(LOC.lat,LOC.lng,l.lat,l.lng)<=CK_PICK_M);
  if(!_ckedAt(l) && !here){ _writeAtGo('pin',l); return; }
  const e=window.event, b=e&&e.target&&e.target.closest&&e.target.closest('button');
  onMakeTab(l,b);
}
function _writeAtGo(k,l,ck){
  if(k==='moment' && !ck && !_ckedAt(l)){ _ckThis({lat:l.lat,lng:l.lng,place:l.name||null,placeId:l.placeId||null,mode:()=>_writeAtGo(k,l,true)}); return; }
  goTab('post'); setPostKind(k); postScope='spot';
  postLoc=Object.assign({lat:l.lat,lng:l.lng,name:l.name,placeId:l.placeId||null,fixed:true},k==='moment'?{ck:true}:{}); updateLocTxt(); _mkFixedStart();   // fixed = 이 장소에 대해 쓰는 글(체크인해도 위치가 내 위치로 바뀌지 않음)
  if(!ck) toast(l.name+' 위치로 설정했어요');
}
function onMakeTab(at,btn){
  const pop=document.getElementById('mkPop'); if(!pop) return;
  at=(at&&at.lat!=null)?at:null;
  if(pop.style.display!=='none'){ if(Date.now()-(pop._at||0)<450) return; pop.style.display='none'; return; }   // + 를 톡톡 두 번 눌러도 열린 채로(열렸다 바로 닫혀 고장처럼 보였다)
  { const t=document.getElementById('toast'); if(t) t.classList.remove('on'); }   // '새로고침했어요'가 [핀] 칸을 가렸다
  pop._at=Date.now(); pop.style.zIndex=document.body.classList.contains('uprof-open')?900:'';   // 다른 사람 프로필 판(820) 위에서도 보이게 — 그 판 뒤에 열려 + 가 먹통처럼 보였다
  pop.style.display='flex'; _mkPopAt=at; pop.classList.toggle('at',!!(at&&btn)); pop.style.left=pop.style.top=pop.style.bottom=pop.style.transform='';
  if(at&&btn){ const r=btn.getBoundingClientRect(), o=(pop.offsetParent||document.body).getBoundingClientRect(), h=pop.offsetHeight, w=pop.offsetWidth;   // 누른 버튼 바로 아래(자리가 없으면 위)
    const dn=r.bottom+8+h<o.bottom-70; pop.style.bottom='auto'; pop.style.transform='none'; pop.style.top=(dn?r.bottom+8:r.top-8-h)-o.top+'px'; pop.style.left=Math.max(12,Math.min(r.left-o.left,o.width-w-12))+'px'; }
  setTimeout(()=>{ const close=(e)=>{ if(pop.style.display==='none'){ document.removeEventListener('pointerdown',close,true); return; } if(!e.target.closest('#mkPop,#tb-post')){ pop.style.display='none'; document.removeEventListener('pointerdown',close,true); _popShut(e); } }; document.addEventListener('pointerdown',close,true); },0);
}
function pickMakeKind(k){
  const pop=document.getElementById('mkPop'); if(pop) pop.style.display='none';
  if(_mkPopAt){ const l=_mkPopAt; _mkPopAt=null; _writeAtGo(k,l); return; }
  _tabFresh(()=>{ goTab('post'); _mkStep=1; _mkStepUI(); setTimeout(()=>{ setPostKind(k); _mkDefaultToRecentCk(); },0); });
}
// ═══ 글쓰기 단계(12-21 사용자 결정): ① 위치 → ② 사진 → ③ 글 ═══
//  한 화면에 한 가지만. 휴대폰 뒤로가기 = 앞 단계(첫 단계에서는 글쓰기 나가기).
let _mkStep=1;
const _MK_STEP_NAME={1:'위치',2:'사진',3:'글'};
function _mkCanNext(){
  if(_mkStep===1) return !(postKind==='moment' && _ckState()!=='done');   // 모먼트는 체크인해야 다음으로
  return true;
}
function _mkStepUI(){
  const sc=document.getElementById('s-post'); if(!sc) return;
  sc.dataset.step=_mkStep;
  if(_mkStep===1 && typeof _mkNearRender==='function') _mkNearRender();
  const lbl=document.getElementById('mkStepLbl'); if(lbl) lbl.textContent=`${_MK_STEP_NAME[_mkStep]} · ${_mkStep}/3`;
  const nx=document.getElementById('mkNext'), sb=document.getElementById('subBtn');
  if(nx){ nx.style.display=_mkStep<3?'':'none'; nx.textContent=(_mkStep===2 && !selImgs.length)?'건너뛰기':'다음'; nx.classList.toggle('dim', !_mkCanNext()); }
  if(sb) sb.style.display=_mkStep===3?'':'none';
}
// 장소·축제 화면의 [글쓰기]로 연 글(postLoc.fixed)은 위치가 이미 정해져 있어 ① 위치 단계를 건너뛴다(12-22 사용자).
//  체크인 표시는 그 장소에 이미 체크인했을 때만(_ckState 그대로). ‹ 뒤로 = 장소 화면.
function _mkMinStep(){ return (postLoc&&postLoc.fixed&&postScope!=='area')?2:1; }
function _mkFixedStart(){ setTimeout(()=>{ if(CURTAB!=='post') return; _mkStep=2; _mkStepUI(); _renderImgPreview(); const sc=document.getElementById('s-post'); if(sc) sc.scrollTop=0; },0); }
function mkGoStep(n, fromBack){
  n=Math.max(_mkMinStep(),Math.min(3,n));
  const prev=_mkStep; _mkStep=n; _mkStepUI();
  const sc=document.getElementById('s-post'); if(sc) sc.scrollTop=0;
  if(n===1 && postMapObj) setTimeout(()=>{ try{ postMapObj.relayout(); _updatePostMap(); }catch(e){} },60);
  if(n===2) _renderImgPreview();
  if(n===3){ _mkRenderSum(); _updateSubBtn(); }
  if(!fromBack && n>prev) pushScreen(()=>{ if(CURTAB==='post') mkGoStep(n-1,true); });
}
function mkStepNext(){
  if(!_mkCanNext()){ _ckNudge(); toast('모먼트는 지금 있는 곳에 체크인해야 다음으로 넘어가요'); return; }
  mkGoStep(_mkStep+1);
}
function mkStepBack(){ history.back(); }
// ③ 글 단계 맨 위: 고른 위치 한 줄 + 사진 작게(누르면 사진 단계로)
// 앞 단계로 여러 칸 돌아가기: history.go(-2)는 popstate가 한 번만 와서 앱의 뒤로가기 기록과 어긋난다 → 한 칸씩
function mkBackTo(n){ n=Math.max(n,_mkMinStep()); let k=_mkStep-n; const one=()=>{ if(k-->0 && _mkStep>n){ history.back(); setTimeout(one,80); } }; one(); }
// 지금 쓰는 글을 '올린 글' 모양으로 만든다(미리 보기용 — 저장하지 않음)
function _mkDraftPost(){
  const area=postScope==='area', L=(!area&&postLoc)?postLoc:(LOC||{lat:0,lng:0});
  return { id:'mkprev', uid:ME.id, uname:ME.name, col:ME.col,
    txt:(document.getElementById('pta')||{}).value||'', imgs:_mkAutoCardNeeded()?[_mkAutoCard()]:(_mkStickerOn()?selImgs.map((x,i)=>i===0&&_mkStickerPrev?_mkStickerPrev:x):selImgs.slice()), kind:postKind, tcard:_mkAutoCardNeeded()||undefined,
    ir:(selImgs.length && Math.abs(_postRatio-1)>0.01) ? +(+_postRatio).toFixed(4) : undefined,
    lat:L.lat, lng:L.lng, place:(!area&&postLoc&&postLoc.name)||null, area, here:_ckState()==='done',
    withIds:(typeof _mkWithList==='function' && _mkWithList().length)?_mkWithList():undefined,   // 미리 보기에도 '+n명과 함께'가 보이게
    ts:Date.now(), likes:0, likedBy:[], cmts:[], views:0 };
}
function mkPreview(){
  const txt=((document.getElementById('pta')||{}).value||'').trim();
  if(!txt && !selImgs.length){ toast('글이나 사진을 넣으면 미리 볼 수 있어요'); return; }
  const go=()=>{ const body=document.getElementById('mkPrevBody'); if(!body) return;
    body.innerHTML=''; try{ body.appendChild(mkCard(_mkDraftPost())); }catch(e){ body.innerHTML='<div class="empty"><h4>미리 보기를 만들지 못했어요</h4></div>'; }
    openM('mkprev'); };
  if(_mkStickerOn()) _mkStickerMake(go); else go();
}
// ── 장소·시간 스티커(12-21 사용자 결정, 틱톡 참고): 첫 사진 왼쪽 아래에 '장소 · 시각' 작은 딱지. 켜면 올릴 때 사진에 그려 넣는다 ──
let _mkSticker=false, _mkStickerPrev=null, _mkStickerRot=0, _mkStickerPos=null;   // _mkStickerPos = 끌어 옮긴 자리(딱지 가운데, 사진 폭·높이에 대한 비율). null이면 왼쪽 아래
function _mkStickerOn(){ return _mkSticker && selImgs.length>0; }
function _mkStickerText(){
  const where=(postLoc&&postLoc.name)||((document.getElementById('locTxt')||{}).textContent||'').replace(/\s*근처$/,'')||'여기';
  const d=new Date(), h=d.getHours(), m=String(d.getMinutes()).padStart(2,'0');
  return `${where} · ${h<12?'오전':'오후'} ${h%12||12}:${m}`;
}
function mkStickerToggle(){ _mkSticker=!_mkSticker; _mkStickerPrev=null; _renderImgPreview(); }
// 딱지 하나를 그림 위에 그린다(pos = 딱지 가운데 자리 비율·없으면 왼쪽 아래, rot = 각도). 꾸미기 화면은 장마다 따로 부른다(12-25)
function _mkStickerDraw(c, W, H, pos, rot){
  const k=W/360, fs=Math.round(13*k), padX=Math.round(11*k), padY=Math.round(7*k), pinW=Math.round(10*k);
  c.font=`700 ${fs}px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  const t=_mkStickerText(), tw=c.measureText(t).width, bw=padX*2+pinW+Math.round(6*k)+tw, bh=fs+padY*2;
  const mg=Math.round(4*k), P=pos, r=bh/2;
  const R=(+rot||0)*Math.PI/180, ac=Math.abs(Math.cos(R)), as=Math.abs(Math.sin(R)), hw=(bw*ac+bh*as)/2, hh=(bw*as+bh*ac)/2;   // 돌린 딱지도 그림 밖으로 안 나가게
  const cx=Math.max(mg+hw,Math.min(W-mg-hw, P?P.x*W:12*k+bw/2)), cy=Math.max(mg+hh,Math.min(H-mg-hh, P?P.y*H:H-12*k-bh/2)), x=Math.round(cx-bw/2), y=Math.round(cy-bh/2);
  c.save(); if(R){ c.translate(x+bw/2,y+bh/2); c.rotate(R); c.translate(-(x+bw/2),-(y+bh/2)); }   // 스티커 각도(12-25)
  c.fillStyle='rgba(255,255,255,.94)'; c.beginPath();
  c.moveTo(x+r,y); c.lineTo(x+bw-r,y); c.arc(x+bw-r,y+r,r,-Math.PI/2,Math.PI/2); c.lineTo(x+r,y+bh); c.arc(x+r,y+r,r,Math.PI/2,Math.PI*1.5); c.fill();
  const px=x+padX, py=y+padY, ph=fs;   // 작은 핀 그림(지도 핀과 같은 보라)
  c.fillStyle='#A843D7'; c.beginPath(); c.arc(px+pinW/2, py+pinW/2, pinW/2, Math.PI, 0); c.lineTo(px+pinW/2, py+ph); c.closePath(); c.fill();
  c.fillStyle='#fff'; c.beginPath(); c.arc(px+pinW/2, py+pinW/2, pinW/5, 0, Math.PI*2); c.fill();
  c.fillStyle='#111'; c.textBaseline='middle'; c.fillText(t, px+pinW+Math.round(6*k), y+bh/2+1); c.restore();
}
// 첫 사진에 딱지를 그린 새 그림을 만든다(원본 selImgs[0]은 그대로 두고, 올릴 때만 바꿔 넣는다)
function _mkStickerMake(cb){
  if(!_mkStickerOn()){ cb(null); return; }
  const im=new Image();
  im.onload=()=>{ try{
    const W=im.naturalWidth, H=im.naturalHeight, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    const c=cv.getContext('2d'); c.drawImage(im,0,0);
    _mkStickerDraw(c, W, H, _mkStickerPos, _mkStickerRot);
    _mkStickerPrev=cv.toDataURL('image/jpeg',0.88); cb(_mkStickerPrev);
  }catch(e){ cb(null); } };
  im.onerror=()=>cb(null); im.src=selImgs[0];
}
function _mkRenderSum(){
  const el=document.getElementById('mkSum'); if(!el) return;
  const where=(document.getElementById('locTxt')||{}).textContent||'';
  const pin=`<svg viewBox="0 0 26 34" aria-hidden="true" style="width:10px;height:13px;vertical-align:-.15em;flex:0 0 auto"><path d="M13 33C13 33 24 20.4 24 13.5A11 11 0 1 0 2 13.5C2 20.4 13 33 13 33Z" fill="currentColor"/></svg>`;
  const th=selImgs.slice(0,5).map(src=>`<img src="${src}" alt="">`).join('')+(selImgs.length>5?`<span class="mk-sum-more">+${selImgs.length-5}</span>`:'');
  el.innerHTML=`<button class="mk-sum-loc" onclick="${_mkMinStep()>1?'':'mkBackTo(1)'}">${pin}<span>${esc(where)}</span>${_ckState()==='done'?'<span class="here-badge sm" title="체크인한 곳">체크인</span>':''}</button>`+(selImgs.length?`<button class="mk-sum-ph" onclick="history.back()" aria-label="사진 고치기">${th}</button>`:'');
  el.insertAdjacentHTML('beforeend', `<button class="mk-sum-prev" onclick="mkPreview()">미리 보기</button>`);
}
// ③ 글이 찍힐 위치 지도(작은 인라인 지도) — 핀/모먼트 아이콘 1개
let postMapObj=null, postMapMarker=null;
function _initPostMap(){
  _whenKakao(()=>{
    const el=document.getElementById('postMap'); if(!el) return;
    if(!postMapObj){ const c=_pinTargetLoc()||LOC||{lat:37.5172,lng:127.0473}; postMapObj=new kakao.maps.Map(el,{center:kll(c.lat,c.lng),level:4}); }
    setTimeout(()=>{ if(postMapObj){ postMapObj.relayout(); postMapObj._ctrKey=null; _updatePostMap(); } },120);
  });
}
function _updatePostMap(){
  // 모먼트는 체크인한 곳을 고른 뒤에만 지도(그곳이 어디인지)를 보여준다
  const mw=document.getElementById('mkMapWrap');
  if(mw){ const show=postKind==='moment' && !!(postLoc&&postLoc.ck), was=mw.classList.contains('has-ck'); mw.classList.toggle('has-ck',show);
    if(show && !was){ if(!postMapObj && typeof _initPostMap==='function') _initPostMap(); setTimeout(()=>{ if(postMapObj){ try{ postMapObj.relayout(); }catch(e){} const c=_pinTargetLoc(); if(c) postMapObj.setCenter(kll(c.lat,c.lng)); } },80); } }
  if(!postMapObj) return;
  const c=_pinTargetLoc(); if(!c) return;
  if(postMapMarker){ try{ postMapMarker.setMap(null); }catch(e){} postMapMarker=null; }
  postMapMarker=_placePin(postMapObj,c.lat,c.lng,postKind==='moment'?'moment':'pin',{active:true, ck:(typeof _ckState==='function' && _ckState()==='done')},7);   // 체크인이 붙는 글이면 체크 배지
  // 지도는 끌기·확대로 둘러볼 수 있다(12-20 사용자 결정). 글 위치가 '바뀔 때'만 그 핀을 가운데로 다시 맞춘다 —
  //  같은 위치로 다시 불릴 때(종류 바꾸기·위치 새로고침 등)는 사용자가 옮겨 둔 화면을 그대로 둔다.
  const key=c.lat.toFixed(6)+','+c.lng.toFixed(6);
  if(postMapObj._ctrKey!==key){ postMapObj._ctrKey=key; postMapObj.setLevel(4); postMapObj.setCenter(kll(c.lat,c.lng)); }
}
// 위치 정밀도: 'spot'(이 지점 — 지도에 정확히 핀) | 'area'(이 동네 — 정확 위치 없이 동네 전체)
let postScope='spot';
function setPostScope(s){
  postScope=s;
  const a=document.getElementById('scopeSpot'), b=document.getElementById('scopeArea');
  if(a) a.classList.toggle('active',s==='spot');
  if(b) b.classList.toggle('active',s==='area');
  const row=document.getElementById('locRow'), txt=document.getElementById('locTxt'), tag=document.getElementById('locRowTag');
  if(s==='area'){
    postLoc=null;                       // 정확 위치 해제
    if(row) row.classList.add('loc-disabled');
    if(txt) txt.textContent='이 동네 전체에 공유 · 반경 2km';
    if(tag) tag.textContent='📢 동네';
  } else {
    if(row) row.classList.remove('loc-disabled');
    updateLocTxt();
  }
  _refreshPinEligibility();
}
function doPost(){
  // 글만 쓴 모먼트는 글 카드 한 장을 자동으로 붙여 올린다(12-22 사용자 결정)
  if(_mkAutoCardNeeded()){ selImgs=[_mkAutoCard()]; selEdit=[{card:{txt:'',bg:_tcLastBg(),auto:true}}]; _postRatio=1; window._mkAutoCardPost=true; }
  // 장소·시간 스티커를 켰으면 첫 사진에 그려 넣은 뒤 올린다
  if(_mkStickerOn()){ _mkStickerMake(out=>{ if(out) selImgs[0]=out; _mkSticker=false; _mkStickerPrev=null; _mkStickerPos=null; _mkStickerRot=0; _doPostNow(); }); return; }
  _doPostNow();
  if(window._mkAutoCardPost){ window._mkAutoCardPost=false; selImgs=[]; selEdit=[]; _postRatio=1; _renderImgPreview(); }   // 올리지 못했으면 자동 카드를 다시 뺀다
}
function _doPostNow(){
  const txt=document.getElementById('pta').value.trim();
  if(!txt&&!selImgs.length){ toast('글이나 사진을 넣어 주세요'); return; }   // 12-24 밤 점검: 빈 글에서 [게시]를 누르면 아무 반응이 없었다
  if(!LOC){toast('내 위치를 알아야 올릴 수 있어요');return;}
  if(_momentLocked()){ toast('모먼트는 먼저 체크인해야 올릴 수 있어요'); return; }
  // 핀도 체크인 없이 작성 가능. 체크인은 작성 조건이 아니라 '방문 인증' 배지의 근거(아래 here 판정).
  // 내 위치로 올린 글은 지금 내 자리 그대로(12-24 사용자 '그냥 내 자리 그 위치에 꽂는 게'). 예전엔 33m까지 일부러 흔들어서, 파란 점과 핀이 어긋나고 동 경계에선 쓸 때와 다른 동네 이름이 붙었다(1-2)
  const area = postScope==='area';
  const baseLat = (!area && postLoc) ? postLoc.lat : LOC.lat;
  const baseLng = (!area && postLoc) ? postLoc.lng : LOC.lng;
  const p={
    id:uid(), uid:ME.id, uname:ME.name, col:ME.col,
    txt, imgs:selImgs.slice(), kind:postKind, tcard:window._mkAutoCardPost?true:undefined,
    ir:(selImgs.length && Math.abs(_postRatio-1)>0.01) ? +(+_postRatio).toFixed(4) : undefined,   // 사진 비율(가로÷세로) — 1:1이면 안 적음
    lat:baseLat, lng:baseLng, place:(!area&&postLoc&&postLoc.name)||null,
    placeId:(!area&&postLoc&&postLoc.placeId)||null,   // 검색/체크인으로 고른 장소면 카카오 place_id, 지도 직접 지정이면 null
    area,
    // 방문 인증: 지금 GPS 현장에서 올렸거나, 48시간 내 그 근처에 체크인한 기록이 있으면 true.
    // (지터 적용 전 '의도한 위치'로 판정. 검색/지도로 아무 데나 찍어 올리면 false → 배지 없음)
    here:_ckState()==='done',   // 글의 '체크인' 뱃지 = 체크인한 글(12-16: '방문 인증'과 한 낱말로 통일)
    // 마지막 화면에서 고른 공개 범위·함께한 사람(12-25 — 지금은 적어 두기만, 실제 적용은 서버가 생긴 뒤). 전체·없음이면 안 적는다
    vis:(typeof _mkVisCur==='function' && _mkVisCur()!=='all')?_mkVisCur():undefined,
    withIds:(typeof _mkWithList==='function' && _mkWithList().length)?_mkWithList():undefined,
    ts:Date.now(), likes:0, likedBy:[], cmts:[], views:0
  };
  // 저장. 사진 첨부 시 용량 초과(QuotaExceededError)로 실패할 수 있으니 방어한다.
  // 실패하면 입력 내용을 지우지 않고 안내만 띄워 재시도할 수 있게 한다.
  const posts=S.posts(); posts.unshift(p);
  let okSave=false; try{ okSave=S.setPosts(posts)!==false; }catch(err){ okSave=false; }
  if(!okSave){   // 저장 공간 부족(_lsSet이 이미 안내) — 쓴 글·사진은 그대로 두어 다시 시도할 수 있게
    if(window._mkAutoCardPost){ window._mkAutoCardPost=false; selImgs=[]; selEdit=[]; _postRatio=1; _renderImgPreview(); }
    return;
  }
  document.getElementById('pta').value=''; localStorage.removeItem('ps_ptaKeep');
  document.getElementById('charC').textContent='0 / 500';
  window._mkAutoCardPost=false;
  rmImg();
  // 게시 후 새 글이 반드시 피드에 보이도록 기준 위치를 정리한다.
  //  • 지도에서 고른 위치(postLoc)로 올렸으면 그 위치로 피드 이동
  //  • 내 위치로 올렸는데 다른 동네를 보고 있었다면(FEED_LOC) 내 위치로 되돌려 새 글이 보이게
  _feedFocus=null;
  if(!area && postLoc){
    FEED_LOC={lat:baseLat,lng:baseLng,label:(postLoc.name||`${baseLat.toFixed(3)}, ${baseLng.toFixed(3)} 주변`)};
  } else if(!area && FEED_LOC){
    FEED_LOC=null;
  }
  postLoc=null; postScope='spot';
  updateLocTxt();
  document.getElementById('subBtn').disabled=true;
  toast(area?'동네 글이 올라갔어요':(postKind==='moment'?'모먼트가 올라갔어요 · 24시간 뒤 사라져요':'핀이 올라갔어요'));
  _mkStep=1; _mkStepUI();
  // 단계마다 쌓인 뒤로가기 칸을 정리하고 홈으로(안 그러면 홈에서 뒤로가기가 헛돈다)
  _myNewPost={id:p.id, at:Date.now()};   // 홈 피드 맨 위에 방금 쓴 글
  if(_homeSub) _homeSub=null;
  _homeSubStack=[]; _homeRestTok++;
  try{ if(_homeScope==='near') _homeScope='nation'; }catch(e){}
  _tabFresh(()=>{ goTab('home'); try{ _renderHomeModeLabel(); }catch(e){} const hs=document.getElementById('s-home'); if(hs) hs.scrollTop=0; renderFeed(); renderProfile();
    setTimeout(()=>{ const c=document.getElementById('pc-'+p.id); if(c){ c.classList.add('my-new'); setTimeout(()=>c.classList.remove('my-new'),2200); } },80);
    // 피드 상단의 새 글과 홈 지도가 같은 위치를 가리키도록 지도를 그 위치로 이동.
    _focusHomeMapOn(baseLat, baseLng); });
}

// 삼성 인터넷: 사진 고르기 창에 '갤러리'가 안 나오던 고장(12-21 사용자). 여러 장 고르기(multiple)를 켜면
//  삼성 갤러리 앱이 그 방식을 지원하지 않아 목록에서 빠진다(삼성 개발자 포럼에 알려진 문제). 삼성 인터넷에서만 한 장씩 고르게 해 갤러리가 나오게 한다 —
//  더 넣을 땐 작은 사진 줄의 [+]. 크롬은 여러 장 고르기 그대로(안드로이드 사진 고르기 창이 갤러리처럼 나옴).
// (12-24) 삼성 인터넷은 어차피 고르기 창에 '갤러리'가 안 나온다(12-22 삼성 답변) — 그래서 한 장씩 막던 것을 풀고 여러 장 고르기를 다시 켠다('파일' 앱에서 길게 눌러 여러 장).


// ═══════════════════════════════════════════════
// 모먼트 글 카드 · 사진 위 글 (12-22 사용자 결정)
//  모먼트는 24시간 뒤 사라지니 눈길을 끌어야 한다 → 글을 정사각형(또는 이 글의 사진 비율) '카드뉴스' 그림으로 만든다.
//  카드는 사진 줄에 한 장의 그림으로 들어가 사진과 순서를 섞을 수 있고([글 카드] 버튼), 사진 위에도 글을 쓸 수 있다(사진 편집 창 [글]).
//  사진도 카드도 없이 글만 쓴 모먼트는 올릴 때 그 글로 카드를 자동으로 만든다(_mkAutoCard). 핀은 지금처럼 글.
// ═══════════════════════════════════════════════
const TC_FONT='Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const TC_COLORS=[ {k:'white',bg:'#FFFFFF'}, {k:'yellow',bg:'#FFD43B'}, {k:'coral',bg:'#FF6B4A'}, {k:'mint',bg:'#3DD6A3'}, {k:'sky',bg:'#4DA8FF'}, {k:'pink',bg:'#FF8FB8'}, {k:'cream',bg:'#F4EFE6'}, {k:'black',bg:'#141416'} ];   // 처음 고른 색(흰색)이 맨 앞
function _tcInk(bg){ const h=bg.replace('#',''); const r=parseInt(h.slice(0,2),16), g=parseInt(h.slice(2,4),16), b=parseInt(h.slice(4,6),16); return (0.299*r+0.587*g+0.114*b)>150 ? '#111111' : '#FFFFFF'; }
// 글을 폭에 맞춰 줄 나누기(한글은 글자 단위, 띄어쓰기가 가까우면 띄어쓰기에서)
function _tcWrap(ctx, txt, maxW){
  const out=[];
  String(txt).replace(/\r/g,'').split('\n').forEach(par=>{
    let line='';
    for(const ch of [...par]){
      const t=line+ch;
      if(line && ctx.measureText(t).width>maxW){
        const sp=line.lastIndexOf(' ');
        if(sp>0 && line.length-sp<8){ out.push(line.slice(0,sp)); line=line.slice(sp+1)+ch; }
        else { out.push(line); line=ch===' '?'':ch; }
      } else line=t;
    }
    out.push(line);
  });
  while(out.length>1 && !out[out.length-1].trim()) out.pop();
  return out;
}
// 상자(w×h)에 들어가는 가장 큰 글씨로 맞추기. 너무 길면 가장 작은 글씨에서 잘라 '…'
function _tcFit(ctx, txt, w, h, maxFs, minFs, weight){
  for(let fs=maxFs; fs>=minFs; fs-=Math.max(1,Math.round(maxFs/40))){
    ctx.font=`${weight} ${fs}px ${TC_FONT}`;
    const lines=_tcWrap(ctx,txt,w), lh=Math.round(fs*1.34);
    if(lines.length*lh<=h) return {fs,lines,lh};
  }
  ctx.font=`${weight} ${minFs}px ${TC_FONT}`;
  const lh=Math.round(minFs*1.34), max=Math.max(1,Math.floor(h/lh));
  let lines=_tcWrap(ctx,txt,w);
  if(lines.length>max){ lines=lines.slice(0,max); let l=lines[max-1]; while(l && ctx.measureText(l+'…').width>w) l=l.slice(0,-1); lines[max-1]=l+'…'; }
  return {fs:minFs,lines,lh};
}
// 글 카드 그림 그리기 → 캔버스 (12-23 사용자: '카드뉴스 만드는 곳처럼' — 글 덩어리를 끌어 옮기고 두 손가락으로 크기 조절)
// opt = {x,y: 글 덩어리 가운데 자리(0~1), k: 글씨 크기 배율, al:'c'|'l'}. 예전 카드(fs·pos)도 그대로 읽는다.
const TC_FS={s:0.68, m:1, l:1.32};
function _tcOpt(opt){
  opt=opt||{};
  const k = opt.k!=null ? opt.k : (TC_FS[opt.fs]||1);
  const y = opt.y!=null ? opt.y : (opt.pos==='top'?0.27 : opt.pos==='bot'?0.73 : 0.5);
  return {x:opt.x!=null?opt.x:0.5, y, k, al:opt.al==='l'?'l':opt.al==='r'?'r':'c'};
}
// 글 덩어리 배치 계산(그리기·누르기 판정이 같은 값을 쓴다)
// 줄 나누기는 늘 폭 1080으로 셈한 뒤 크기만 줄인다 — 화면 폭마다 글자 크기를 반올림해 따로 셈하면, 꾸밀 때 두 줄이던 글이 올린 그림에선 한 줄이 됐다(1-2)
const TC_REF=1080;
function _tcLayout(c, txt, W, H, opt){
  const o=_tcOpt(opt), RW=TC_REF, RH=H*RW/W, z=W/RW, maxW=RW*0.84;
  let fs=Math.round(RW*0.088*o.k), f;
  c.save(); c.setTransform(1,0,0,1,0,0);
  for(;;){
    c.font=`800 ${fs}px ${TC_FONT}`;
    const lines=_tcWrap(c, (txt||'').replace(/\s+$/,'')||' ', maxW), lh=Math.round(fs*1.32);
    f={fs, lh, lines, h:lines.length*lh, w:Math.max(...lines.map(l=>c.measureText(l).width),1)};
    if(f.h<=RH*0.92 || fs<=Math.round(RW*0.03)) break;
    fs=Math.max(Math.round(RW*0.03), Math.round(fs*0.92));   // 카드보다 길면 저절로 줄인다
  }
  c.restore();
  ['fs','lh','h','w'].forEach(k=>{ f[k]*=z; });
  const mw=W*0.84, bw=o.al==='l'?Math.min(mw,f.w):f.w;
  let cx=o.x*W, cy=o.y*H;
  const m=W*0.05; cx=Math.min(W-m-bw/2, Math.max(m+bw/2, cx)); cy=Math.min(H-m-f.h/2, Math.max(m+f.h/2, cy));   // 카드 밖으로 나가지 않게
  return Object.assign(f,{cx, cy, bw, left:cx-bw/2, top:cy-f.h/2, al:o.al});
}
function _tcDraw(cv, txt, bg, opt, noText){
  const W=cv.width, H=cv.height, c=cv.getContext('2d');
  c.fillStyle=bg; c.fillRect(0,0,W,H);
  const L=_tcLayout(c, txt, W, H, opt);
  if(noText) return L;
  c.font=`800 ${L.fs}px ${TC_FONT}`; c.fillStyle=(opt&&opt.ink)||_tcInk(bg); c.textBaseline='middle';
  c.textAlign=L.al==='l'?'left':L.al==='r'?'right':'center';
  const x=L.al==='l'?L.left:L.al==='r'?L.left+L.bw:L.cx; let y=L.top+L.lh/2;
  L.lines.forEach(l=>{ c.fillText(l, x, y); y+=L.lh; });
  return L;
}
function _tcMake(txt, bg, ratio, size, opt){
  const W=size||1080, H=Math.round(W/(ratio||1)), cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  _tcDraw(cv, txt, bg, opt); return cv.toDataURL('image/jpeg',0.9);
}
// 새 카드의 처음 바탕은 늘 흰색, 카드 창에서 바꿀 수 있다(12-22 사용자: '첫 배경은 흰색으로 하고 고칠 수 있게')
function _tcLastBg(){ const L=S.g('tcLast',null); return (L&&L.bg)||'#FFFFFF'; }
// 글 카드는 마지막에 쓴 모양(바탕색·글자색·글씨 크기·정렬)으로 시작한다(12-23 사용자: '한 번 고른 색이 다음에도 바로 나오게')
function _tcLast(){ return S.g('tcLast',null)||{}; }

// ── 글 카드 편집 창 ──
// 카드 위 글을 한 번 누르면 그 자리에서 쓰기(키보드), 끌면 옮기기, 두 손가락으로 벌리면 크기.
// 글씨 크기·정렬·바탕색 줄은 늘 보이고, 쓰는 동안엔 키보드 바로 위에 있다. 쓰기를 끝낼 땐 오른쪽 위 [완료].
let _tc={i:-1, bg:null, ink:null, tgt:'bg', spec:false, txt:'', x:.5, y:.5, k:1, al:'c', edit:false, L:null};
function openTextCard(i){
  if(i==null || i<0){ if(selImgs.length>=MAX_IMGS){ toast(`사진·카드는 최대 ${MAX_IMGS}장까지예요`); return; } i=-1; }
  const meta=i>=0?(selEdit[i]||{}).card:null, o=_tcOpt(meta);
  const txt=meta ? meta.txt : (i<0 && !selImgs.length ? ((document.getElementById('pta')||{}).value||'') : '');
  const last=meta?{}:_tcLast();
  _tc={i, bg:(meta&&meta.bg)||_tcLastBg(), ink:(meta?meta.ink:last.ink)||null, tgt:'bg', spec:false, txt, x:o.x, y:o.y, k:meta?o.k:(last.k||o.k), al:meta?o.al:(last.al||o.al), edit:false, L:null};
  const ta=document.getElementById('tcTxt'); if(ta) ta.value=txt;
  _tcRenderCols(); _tcRenderOpts(); _tcSetEdit(false,true); openM('tcard'); setTimeout(_tcPaint,60);
  try{ document.fonts && document.fonts.load(`800 40px ${TC_FONT}`).then(()=>_tcPaint()); }catch(e){}
}
// 색 고르기(12-23 사용자: '글자색도 바꾸고, 색을 내가 다채롭게 고를 수 있게'):
//  [바탕|글자] 중 고른 쪽에 색이 들어간다. 8가지 색 + 맨 끝 무지개 동그라미 = 무지개 띠를 손가락으로 훑어 아무 색이나.
//  글자색을 따로 안 고르면 바탕 밝기에 맞춰 검정/흰색(_tcInk).
const TC_INK_COLS=['#111111','#FFFFFF','#FFD43B','#FF6B4A','#3DD6A3','#4DA8FF','#FF8FB8','#8B5CF6'];
const TC_SPEC=['#FFFFFF','#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#007AFF','#5856D6','#AF52DE','#FF2D55','#000000'];
function _tcCur(){ return _tc.tgt==='ink' ? (_tc.ink||_tcInk(_tc.bg)) : _tc.bg; }
function _tcRenderCols(){
  const el=document.getElementById('tcCols'); if(!el) return;
  const pd='onpointerdown="event.preventDefault()" onmousedown="event.preventDefault()"';
  document.querySelectorAll('#tcTgt button').forEach(b=>b.classList.toggle('on', b.dataset.t===_tc.tgt));
  if(_tc.spec){
    el.innerHTML=`<canvas id="tcSpec" class="tc-spec" width="600" height="40" aria-label="색 고르기"></canvas><button class="tc-col tc-cur" style="background:${_tcCur()}" ${pd} onclick="tcSpecOff()" aria-label="색 고르기 끝"></button>`;
    _tcSpecDraw(); return;
  }
  const list=_tc.tgt==='ink'?TC_INK_COLS:TC_COLORS.map(c=>c.bg), cur=_tcCur().toUpperCase();
  const custom=!list.some(c=>c.toUpperCase()===cur);
  el.innerHTML=list.map(c=>`<button class="tc-col${c.toUpperCase()===cur?' on':''}" style="background:${c}" ${pd} onclick="tcPickBg('${c}')" aria-label="${_tc.tgt==='ink'?'글자색':'바탕색'}"></button>`).join('')
    +`<button class="tc-col tc-rainbow${custom?' on':''}" ${pd} onclick="tcSpecOn()" aria-label="다른 색 고르기">${custom?`<i style="background:${cur}"></i>`:''}</button>`;
}
function tcTarget(t){ _tc.tgt=t; _tcRenderCols(); }
function tcPickBg(c){ if(_tc.tgt==='ink') _tc.ink=c; else _tc.bg=c; _tcRenderCols(); _tcPaint(); }
function tcSpecOn(){ _tc.spec=true; _tcRenderCols(); }
function tcSpecOff(){ _tc.spec=false; _tcRenderCols(); }
function _tcSpecDraw(){
  const cv=document.getElementById('tcSpec'); if(!cv) return;
  const c=cv.getContext('2d'), g=c.createLinearGradient(0,0,cv.width,0);
  TC_SPEC.forEach((col,i)=>g.addColorStop(i/(TC_SPEC.length-1), col));
  c.fillStyle=g; c.fillRect(0,0,cv.width,cv.height);
  let drag=false;
  const pick=e=>{
    const r=cv.getBoundingClientRect(), x=Math.max(0,Math.min(cv.width-1, (e.clientX-r.left)/r.width*cv.width));
    const d=c.getImageData(Math.round(x), cv.height>>1, 1, 1).data;
    const hex='#'+[d[0],d[1],d[2]].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
    if(_tc.tgt==='ink') _tc.ink=hex; else _tc.bg=hex;
    const cur=document.querySelector('#tcCols .tc-cur'); if(cur) cur.style.background=hex;
    _tcPaint();
  };
  cv.addEventListener('pointerdown',e=>{ e.preventDefault(); drag=true; try{cv.setPointerCapture(e.pointerId);}catch(_){} pick(e); });
  cv.addEventListener('pointermove',e=>{ if(drag) pick(e); });
  const end=()=>{ drag=false; }; cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',end);
}
function tcSet(k,v){
  if(k==='al') _tc.al = _tc.al==='c'?'l':'c';
  if(k==='size') _tc.k=Math.max(0.5, Math.min(2.6, _tc.k*(v>0?1.15:1/1.15)));
  _tcRenderOpts(); _tcPaint();
}
function _tcRenderOpts(){
  const b=document.getElementById('tcAlBtn'); if(b) b.innerHTML=_tc.al==='l'
    ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M5 12h9M5 17h14"/></svg>'
    : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M8 12h8M5 17h14"/></svg>';
}
let _tcPin=null;   // 쓰기 시작할 때 카드의 크기·화면 위 자리 — 키보드가 오르내려도 카드는 그대로(12-23 사용자: '카드 칸이 이동된다')
function _tcSetEdit(on, quiet){
  if(on && !_tc.edit){ const cv=document.getElementById('tcCv'), cd=document.getElementById('tcCard');
    if(cv&&cd){ cd.style.transform=''; const r=cv.getBoundingClientRect(), vv=window.visualViewport; _tcPin={w:parseFloat(cv.style.width)||r.width, h:parseFloat(cv.style.height)||r.height, top:r.top-(vv?vv.offsetTop:0)}; } }
  if(!on) _tcPin=null;
  _tc.edit=!!on;
  const md=document.querySelector('#mo-tcard .tc-modal'), ta=document.getElementById('tcTxt'), nx=document.getElementById('tcNext');
  if(md) md.classList.toggle('typing', _tc.edit);
  if(nx) nx.textContent=_tc.edit?'완료':'넣기';
  if(ta){ ta.style.display=_tc.edit?'block':'none'; if(_tc.edit){ if(!quiet){ try{ ta.focus({preventScroll:true}); }catch(_){ ta.focus(); } } } else ta.blur(); }
  _tcPaint(); [120,320,600].forEach(t=>setTimeout(_tcPaint,t));   // 키보드가 다 올라온/내려간 뒤 다시 맞춘다
}
function tcardNext(){ if(_tc.edit){ _tcSetEdit(false); return; } tcardDone(); }
// 쓰는 동안 카드를 처음 화면 자리에 붙들어 둔다. 쓰는 글이 아래 고르는 줄에 가릴 때만 그만큼 위로.
function _tcPinApply(textBottom){
  const cd=document.getElementById('tcCard'); if(!cd) return;
  if(!_tc.edit||!_tcPin){ cd.style.transform=''; return; }
  cd.style.transform=''; const r=cd.getBoundingClientRect(), vv=window.visualViewport, off=vv?vv.offsetTop:0;
  let dy=(_tcPin.top+off)-r.top;
  const bar=document.querySelector('#mo-tcard .tc-bar'); const lim=bar?bar.getBoundingClientRect().top-8:(off+(vv?vv.height:window.innerHeight));
  const tb=r.top+dy+(textBottom||0); if(tb>lim) dy-=tb-lim;
  cd.style.transform=dy?`translateY(${dy.toFixed(1)}px)`:'';
}
function _tcPaint(){
  const cv=document.getElementById('tcCv'), stg=document.getElementById('tcStage'); if(!cv||!stg) return;
  const r=selImgs.length&&!(_tc.i===0&&selImgs.length===1) ? (_postRatio||1) : 1;
  const sw=Math.max(120,stg.clientWidth-24), sh=Math.max(120,stg.clientHeight-12);
  let w=Math.min(sw,360), h=w/r; if(h>sh-60){ h=Math.max(120,sh-60); w=h*r; }   // 아래 [+ 카드 추가]가 보이게
  if(_tc.edit && _tcPin){ w=_tcPin.w; h=_tcPin.h; }   // 쓰는 동안엔 처음 크기 그대로
  const dpr=Math.min(2,window.devicePixelRatio||1);
  cv.style.width=Math.round(w)+'px'; cv.style.height=Math.round(h)+'px';
  cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr);
  const ta=document.getElementById('tcTxt'); if(ta) _tc.txt=ta.value;
  const empty=!_tc.txt.trim();
  const ph=_tcInk(_tc.bg)==='#FFFFFF'?'rgba(255,255,255,.5)':'rgba(0,0,0,.32)';
  if(_tc.edit){
    // 쓰는 중: 캔버스는 바탕만, 글은 같은 자리·크기의 입력칸이 보여 준다
    const L=_tcDraw(cv, _tc.txt||'가', _tc.bg, _tc, true); _tc.L=L;
    const fs=L.fs/dpr, lh=L.lh/dpr, bw=Math.max(L.bw, cv.width*0.84)/dpr;
    const left=Math.max(0, Math.min(w-bw, L.cx/dpr-bw/2));
    Object.assign(ta.style,{left:left+'px', width:bw+'px', fontSize:fs+'px', lineHeight:lh+'px', height:'auto',
      textAlign:_tc.al==='l'?'left':'center', color:_tc.ink||_tcInk(_tc.bg), caretColor:_tc.ink||_tcInk(_tc.bg)});
    ta.style.setProperty('--tcph', ph);
    const th=Math.max(lh, ta.scrollHeight);
    ta.style.height=th+'px';
    ta.style.top=Math.max(0, Math.min(h-th, L.cy/dpr-th/2))+'px';
    _tcPinApply(parseFloat(ta.style.top)+th);
  } else if(empty){
    _tcPinApply();
    const c=cv.getContext('2d'); c.fillStyle=_tc.bg; c.fillRect(0,0,cv.width,cv.height);
    c.font=`700 ${Math.round(cv.width*0.055)}px ${TC_FONT}`; c.fillStyle=ph; c.textAlign='center'; c.textBaseline='middle';
    c.fillText('눌러서 글 쓰기', cv.width/2, cv.height/2); _tc.L=null;
  } else {
    _tcPinApply();
    _tc.L=_tcDraw(cv, _tc.txt, _tc.bg, _tc);
  }
}
// 카드 위 손가락: 한 번 누르기 = 쓰기, 끌기 = 글 옮기기, 두 손가락 = 크기
(function(){
  const pts=new Map(); let st=null;
  const card=()=>document.getElementById('tcCv');
  document.addEventListener('pointerdown',e=>{
    const cv=card(); if(!cv||e.target!==cv||_tc.edit) return;
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{ cv.setPointerCapture(e.pointerId); }catch(_){}
    const r=cv.getBoundingClientRect();
    if(pts.size===1) st={mode:'tap', x0:e.clientX, y0:e.clientY, tx:_tc.x, ty:_tc.y, w:r.width, h:r.height, t:Date.now()};
    else if(pts.size===2){ const a=[...pts.values()]; st={mode:'pinch', d0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, k0:_tc.k}; }
  });
  document.addEventListener('pointermove',e=>{
    if(!st||!pts.has(e.pointerId)) return;
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(st.mode==='pinch' && pts.size>=2){
      const a=[...pts.values()]; const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1;
      _tc.k=Math.max(0.5,Math.min(2.6, st.k0*d/st.d0)); _tcPaint(); return;
    }
    const dx=e.clientX-st.x0, dy=e.clientY-st.y0;
    if(st.mode==='tap' && Math.hypot(dx,dy)>6 && _tc.txt.trim()) st.mode='drag';
    if(st.mode==='drag'){ const q=_snapMove('tc', st.tx+dx/st.w, st.ty+dy/st.h, e); _tc.x=q.x; _tc.y=q.y; _tcPaint(); }
  });
  const up=e=>{
    if(!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
    if(!st) return;
    if(pts.size===0){
      if(st.mode==='tap') _tcSetEdit(true);
      if(st.mode==='drag' && _snapEnd(e)){ _tc.txt=''; const ta=document.getElementById('tcTxt'); if(ta) ta.value=''; _tcPaint(); }
      if(st.mode==='drag'||st.mode==='pinch'){ _tc.x=Math.max(0,Math.min(1,_tc.x)); }   // 놓은 자리 그대로
      st=null;
    }
  };
  document.addEventListener('pointerup',up); document.addEventListener('pointercancel',up);
})();
function tcardDone(){
  const txt=((document.getElementById('tcTxt')||{}).value||'').trim();
  if(!txt){ toast('카드를 눌러 글을 써 주세요'); return; }
  const first=!selImgs.length || (_tc.i===0 && selImgs.length===1);
  const r=first ? 1 : (_postRatio||1);
  // 카드 밖으로 나가지 않게 맞춘 자리를 그대로 남긴다
  if(_tc.L){ const cv=document.getElementById('tcCv'); if(cv&&cv.width){ _tc.x=_tc.L.cx/cv.width; _tc.y=_tc.L.cy/cv.height; } }
  const opt={x:_tc.x, y:_tc.y, k:_tc.k, al:_tc.al}; if(_tc.ink) opt.ink=_tc.ink;
  S.s('tcLast',{bg:_tc.bg, ink:_tc.ink||null, k:_tc.k, al:_tc.al});
  const out=_tcMake(txt, _tc.bg, r, 1080, opt), meta={card:Object.assign({txt, bg:_tc.bg}, opt)};
  if(first) _postRatio=1;
  if(_tc.i>=0){ selImgs[_tc.i]=out; selEdit[_tc.i]=meta; _mkPhSel=_tc.i; }
  else { selImgs.push(out); selEdit[selImgs.length-1]=meta; _mkPhSel=selImgs.length-1; }
  history.back();
  setTimeout(()=>{ _renderImgPreview(); _updateSubBtn(); },30);
}
window.addEventListener('resize',()=>{ const m=document.getElementById('mo-tcard'); if(m&&m.classList.contains('on')) _tcPaint(); });
// 키보드가 오르내려 창 크기가 바뀌어도 사진 편집 창의 사진은 제자리(12-23 사용자)
['resize'].forEach(ev=>{ const fn=()=>{ const m=document.getElementById('mo-crop'); if(m&&m.classList.contains('on')&&typeof _cropOvFit==='function') _cropOvFit(); };
  window.addEventListener(ev,fn); if(window.visualViewport) visualViewport.addEventListener(ev,fn); });
if(window.visualViewport) visualViewport.addEventListener('resize',()=>{ const m=document.getElementById('mo-tcard'); if(m&&m.classList.contains('on')) _tcPaint(); });
// 사진 줄의 [편집]: 카드면 카드 편집 창, 사진이면 사진 편집 창
const _recropAtPhoto=recropAt;
recropAt=function(i){ const m=selEdit[i]; if(m && m.card){ openTextCard(i); return; } _recropAtPhoto(i); };
// 비율이 바뀌면(첫 사진을 4:5로 자르는 등) 뒤의 카드도 그 비율로 다시 그린다
function _tcReflow(){
  selEdit.forEach((m,i)=>{ if(m && m.card){ const r=(i===0)?(_postRatio||1):(_postRatio||1); selImgs[i]=_tcMake(m.card.txt, m.card.bg, r, 1080, m.card); } });
}
// 사진·카드 없이 글만 쓴 모먼트 → 올릴 때 글 카드 한 장을 자동으로
function _mkAutoCardNeeded(){ const t=((document.getElementById('pta')||{}).value||'').trim(); return postKind==='moment' && !selImgs.length && !!t; }
function _mkAutoCard(){ const t=((document.getElementById('pta')||{}).value||'').trim(); return _tcMake(t, _tcLastBg(), 1); }

// ── 사진 위 글(사진 편집 창 [글] 칸) ── 12-23 사용자: '글 카드처럼 깔끔하게' — 글 카드 창과 같은 방식
//  [글] 칸에서 사진을 한 번 누르면 그 자리에서 쓰기(키보드), 끌면 옮기기, 두 손가락으로 크기. 아래 줄 = [가 작게][가 크게][정렬] + 글자색(8가지 + 무지개).
//  st.ov = {t, x, y, k, al, ink} (예전 {pos, col}도 읽는다). 미리 보기와 저장 결과가 같은 함수(_ovDraw)로 그려진다.
function _ovNorm(ov){
  ov=ov||{};
  const o=_tcOpt(ov.k!=null?ov:Object.assign({},ov,{k:0.8, y:ov.y!=null?ov.y:(ov.pos==='top'?0.2:ov.pos==='bot'?0.8:0.5)}));
  return {t:ov.t||'', x:o.x, y:o.y, k:o.k, al:o.al, ink:ov.ink||(ov.col==='b'?'#111111':'#FFFFFF')};
}
function _ovDraw(c, W, H, ov, noText){
  const o=_ovNorm(ov); if(!o.t.trim() && !noText) return null;
  const L=_tcLayout(c, o.t||'가', W, H, o);
  if(noText) return L;
  c.save(); c.font=`800 ${L.fs}px ${TC_FONT}`; c.textBaseline='middle'; c.textAlign=L.al==='l'?'left':L.al==='r'?'right':'center';
  const lightInk=_tcInk(o.ink)==='#111111';
  c.fillStyle=o.ink; c.shadowColor=lightInk?'rgba(0,0,0,.55)':'rgba(255,255,255,.6)'; c.shadowBlur=Math.round(W*0.018); c.shadowOffsetY=Math.round(W*0.003);
  const x=L.al==='l'?L.left:L.al==='r'?L.left+L.bw:L.cx; let y=L.top+L.lh/2;
  L.lines.forEach(l=>{ c.fillText(l, x, y); y+=L.lh; });
  c.restore(); return L;
}
let _ovEdit=false, _ovSpec=false;
function _cropOv(){ const s=_cropState; if(!s) return null;
  if(!s.ov){ const L=S.g('ovLast',null); if(L) s.ov={k:L.k, al:L.al, ink:L.ink}; }   // 새 사진은 마지막에 쓴 글자색·크기·정렬로 시작(12-23 사용자)
  const o=_ovNorm(s.ov); s.ov=o; return o; }
function _cropOvPaint(){
  const s=_cropState, cv=document.getElementById('cropOvCv'), ta=document.getElementById('cropOvTa'); if(!cv) return;
  if(!s){ cv.width=cv.width; if(ta) ta.style.display='none'; return; }
  const dpr=Math.min(2,window.devicePixelRatio||1);
  cv.style.width=s.fw+'px'; cv.style.height=s.fh+'px'; cv.width=Math.round(s.fw*dpr); cv.height=Math.round(s.fh*dpr);
  const c=cv.getContext('2d'), ov=_cropOv();
  if(_ovEdit && ta){
    const L=_ovDraw(c, cv.width, cv.height, ov, true);
    const fs=L.fs/dpr, lh=L.lh/dpr, bw=Math.max(L.bw, cv.width*0.84)/dpr;
    const lightInk=_tcInk(ov.ink)==='#111111';
    Object.assign(ta.style,{display:'block', left:Math.max(0,Math.min(s.fw-bw, L.cx/dpr-bw/2))+'px', width:bw+'px', fontSize:fs+'px', lineHeight:lh+'px', height:'auto',
      textAlign:ov.al==='l'?'left':'center', color:ov.ink, caretColor:ov.ink, textShadow:lightInk?'0 1px 6px rgba(0,0,0,.55)':'0 1px 6px rgba(255,255,255,.6)'});
    ta.style.setProperty('--tcph', lightInk?'rgba(255,255,255,.75)':'rgba(0,0,0,.45)');
    const th=Math.max(lh, ta.scrollHeight); ta.style.height=th+'px';
    ta.style.top=Math.max(0, Math.min(s.fh-th, L.cy/dpr-th/2))+'px';
  } else {
    if(ta) ta.style.display='none';
    const L=_ovDraw(c, cv.width, cv.height, ov);
    if(!L && _cropTabNow==='text'){   // [글] 칸인데 글이 없으면 사진 가운데에 안내
      c.save(); c.font=`700 ${Math.round(cv.width*0.05)}px ${TC_FONT}`; c.textAlign='center'; c.textBaseline='middle';
      c.fillStyle='rgba(255,255,255,.9)'; c.shadowColor='rgba(0,0,0,.6)'; c.shadowBlur=8; c.fillText('눌러서 글 쓰기', cv.width/2, cv.height/2); c.restore();
    }
  }
  _cropOvFit();
}
// 쓰는 동안(키보드) 사진이 남은 자리에 다 보이게 줄여 보여 준다(실제 자르기 값은 그대로)
// 글을 쓰는 동안 사진은 쓰기 시작할 때 있던 자리 그대로(12-23 사용자: '글쓰기 상태일 때는 사진이 움직이면 안 된다').
//  키보드가 올라오고 내려가도 사진 위치·크기는 안 바뀐다(사진이 움직이는 건 [자르기] 칸에서 끌 때뿐).
let _ovPinTop=null, _ovDy=0;
function _cropOvFit(){
  const f=document.getElementById('cropFrame'), stg=document.getElementById('cropStage'), s=_cropState; if(!f||!stg||!s) return;
  let dy=0;
  if(_cropTabNow!=='crop' && _ovPinTop!=null){
    const tf=f.style.transform; f.style.transition='none'; f.style.transform=''; const natural=f.getBoundingClientRect().top; f.style.transform=tf;   // 옮기기 전 자리
    dy=_ovPinTop-natural;
  }
  _ovDy=dy;
  f.style.transform=dy?`translateY(${dy.toFixed(1)}px)`:''; f.style.transformOrigin='center center';
}
function _cropOvTools(){
  const ov=_cropOv(); if(!ov) return;
  const ta=document.getElementById('cropOvTa'); if(ta && document.activeElement!==ta) ta.value=ov.t||'';
  const b=document.getElementById('cropOvAl'); if(b) b.innerHTML=ov.al==='l'
    ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M5 12h9M5 17h14"/></svg>'
    : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M8 12h8M5 17h14"/></svg>';
  const el=document.getElementById('cropOvCols'); if(!el) return;
  const pd='onpointerdown="event.preventDefault()" onmousedown="event.preventDefault()"', cur=(ov.ink||'').toUpperCase();
  if(_ovSpec){
    el.innerHTML=`<canvas id="cropOvSpec" class="tc-spec" width="600" height="40" aria-label="글자색 고르기"></canvas><button class="tc-col tc-cur" style="background:${ov.ink}" ${pd} onclick="cropOvSpec(false)" aria-label="색 고르기 끝"></button>`;
    _ovSpecDraw(); return;
  }
  const custom=!TC_INK_COLS.some(c=>c.toUpperCase()===cur);
  el.innerHTML=TC_INK_COLS.map(c=>`<button class="tc-col${c.toUpperCase()===cur?' on':''}" style="background:${c}" ${pd} onclick="cropOvSet('ink','${c}')" aria-label="글자색"></button>`).join('')
    +`<button class="tc-col tc-rainbow${custom?' on':''}" ${pd} onclick="cropOvSpec(true)" aria-label="다른 색 고르기">${custom?`<i style="background:${cur}"></i>`:''}</button>`;
}
function cropOvSpec(on){ _ovSpec=!!on; _cropOvTools(); }
function _ovSpecDraw(){
  const cv=document.getElementById('cropOvSpec'); if(!cv) return;
  const c=cv.getContext('2d'), g=c.createLinearGradient(0,0,cv.width,0);
  TC_SPEC.forEach((col,i)=>g.addColorStop(i/(TC_SPEC.length-1), col)); c.fillStyle=g; c.fillRect(0,0,cv.width,cv.height);
  let drag=false;
  const pick=e=>{ const r=cv.getBoundingClientRect(), x=Math.max(0,Math.min(cv.width-1,(e.clientX-r.left)/r.width*cv.width));
    const d=c.getImageData(Math.round(x), cv.height>>1, 1, 1).data, hex='#'+[d[0],d[1],d[2]].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
    const ov=_cropOv(); ov.ink=hex; const cu=document.querySelector('#cropOvCols .tc-cur'); if(cu) cu.style.background=hex; _cropOvPaint(); };
  cv.addEventListener('pointerdown',e=>{ e.preventDefault(); drag=true; try{cv.setPointerCapture(e.pointerId);}catch(_){} pick(e); });
  cv.addEventListener('pointermove',e=>{ if(drag) pick(e); });
  const end=()=>{ drag=false; }; cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',end);
}
function cropOvSet(k,v){
  const ov=_cropOv(); if(!ov) return;
  if(k==='al') ov.al=ov.al==='c'?'l':'c';
  else if(k==='size') ov.k=Math.max(0.4, Math.min(2.6, ov.k*(v>0?1.15:1/1.15)));
  else ov[k]=v;
  _cropOvTools(); _cropOvPaint();
}
function _cropOvSetEdit(on){
  if(!on && _ovEdit){ const o=_cropOv(); if(o && (o.t||'').trim()) S.s('ovLast',{k:o.k, al:o.al, ink:o.ink}); }
  _ovEdit=!!on;
  { const f=document.getElementById('cropFrame'); if(_ovEdit && f && _ovPinTop==null){ f.style.transition='none'; f.style.transform=''; _ovDy=0; _ovPinTop=f.getBoundingClientRect().top; } }   // 사진 자리 기억([글] 칸을 떠날 때까지)
  const md=document.querySelector('#mo-crop .crop-modal'), ta=document.getElementById('cropOvTa'), nb=document.getElementById('cropNextBtn');
  if(md) md.classList.toggle('typing', _ovEdit);
  if(_ovEdit){ if(nb) nb.textContent='완료'; } else _updateCropLabel();
  if(ta){ if(_ovEdit){ ta.value=(_cropOv()||{}).t||''; ta.style.display='block'; ta.focus(); } else { ta.blur(); } }
  _cropOvPaint(); [120,320,600].forEach(t=>setTimeout(_cropOvPaint,t));
}
function cropOvInput(v){ const ov=_cropOv(); if(ov){ ov.t=v; _cropOvPaint(); } }
// 오른쪽 위 버튼: 글을 쓰는 중이면 쓰기 끝, 아니면 원래대로 사진 편집 끝
function cropHeadBtn(){ if(_ovEdit){ _cropOvSetEdit(false); return; } cropConfirm(); }
// [글] 칸에서는 사진 위 손가락이 사진 대신 글을 움직인다
(function(){
  const pts=new Map(); let st=null;
  // 글을 쓰는 중(키보드가 떠 있을 때)에도 끌면 글이 움직인다(12-23 사용자: 쓰는 중에 끌면 사진이 움직였다)
  const on=()=>_cropTabNow==='text' && _cropState;
  document.addEventListener('pointerdown',e=>{
    const stg=document.getElementById('cropStage'); if(!stg||!stg.contains(e.target)||!on()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const ov=_cropOv(), s=_cropState;
    if(pts.size===1){ const fr=document.getElementById('cropFrame').getBoundingClientRect(); st={mode:'tap', x0:e.clientX, y0:e.clientY, tx:ov.x, ty:ov.y, w:fr.width||s.fw, h:fr.height||s.fh}; }
    else if(pts.size===2){ const a=[...pts.values()]; st={mode:'pinch', d0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1, k0:ov.k}; }
  },true);
  document.addEventListener('pointermove',e=>{
    if(!st||!pts.has(e.pointerId)) return; e.stopImmediatePropagation();
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const ov=_cropOv(); if(!ov) return;
    if(st.mode==='pinch' && pts.size>=2){ const a=[...pts.values()], d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1; ov.k=Math.max(0.4,Math.min(2.6, st.k0*d/st.d0)); _cropOvPaint(); return; }
    const dx=e.clientX-st.x0, dy=e.clientY-st.y0;
    if(st.mode==='tap' && Math.hypot(dx,dy)>6 && (ov.t||'').trim()) st.mode='drag';
    if(st.mode==='drag'){ const q=_snapMove('ov', st.tx+dx/st.w, st.ty+dy/st.h, e); ov.x=q.x; ov.y=q.y; _cropOvPaint(); }
  },true);
  const up=e=>{
    if(!pts.has(e.pointerId)) return; pts.delete(e.pointerId); e.stopImmediatePropagation();
    if(st && pts.size===0 && st.mode==='drag' && _snapEnd(e)){ const o=_cropOv(); if(o){ o.t=''; const ta=document.getElementById('cropOvTa'); if(ta) ta.value=''; if(_ovEdit) _cropOvSetEdit(false); _cropOvPaint(); } st=null; return; }
    if(st && pts.size===0){ if(st.mode==='tap' && !_ovEdit) _cropOvSetEdit(true); else if(_ovEdit){ const ta=document.getElementById('cropOvTa'); if(ta) ta.focus(); } st=null; }
  };
  document.addEventListener('pointerup',up,true); document.addEventListener('pointercancel',up,true);
})();

// ── 글 쓰기 화면(12-23 사용자: '글자만 쓰는 화면 따로, 다 쓰면 크기·색 고르기') ──
//  글 카드·사진 위 글 모두: 카드/사진을 누르면 키보드 위 보이는 곳 가운데에 글 칸 하나만 뜬다(인스타 스토리처럼).
//  [완료]를 누르면 카드/사진으로 돌아와 그 아래 크기·정렬·색 줄로 다듬고, 끌어서 옮기고, 두 손가락으로 크기.
function txtEnterOpen(o){
  let el=document.getElementById('txtEnter');
  if(!el){
    el=document.createElement('div'); el.id='txtEnter'; el.className='txt-enter';
    el.innerHTML='<div class="te-top"><button class="te-cancel" type="button">취소</button><button class="te-done" type="button">완료</button></div><div class="te-mid"><textarea rows="1" placeholder="글을 쓰세요" aria-label="글 쓰기"></textarea></div>';
    document.body.appendChild(el);
    const vvFit=()=>{ const vv=window.visualViewport; if(!el.classList.contains('on')) return; if(vv){ el.style.top=vv.offsetTop+'px'; el.style.height=vv.height+'px'; } else { el.style.top='0'; el.style.height=window.innerHeight+'px'; } const t=el.querySelector('textarea'); t.style.height='auto'; t.style.height=Math.min(t.scrollHeight, el.querySelector('.te-mid').clientHeight-16)+'px'; };
    el._fit=vvFit;
    if(window.visualViewport){ visualViewport.addEventListener('resize',vvFit); visualViewport.addEventListener('scroll',vvFit); }
    window.addEventListener('resize',vvFit);
  }
  const ta=el.querySelector('textarea');
  ta.value=o.val||''; ta.maxLength=o.max||300;
  ta.style.color=o.ink||'#fff'; ta.style.caretColor=o.ink||'#fff'; ta.style.textAlign=o.al==='l'?'left':'center';
  ta.style.textShadow=o.shadow||'none';
  el.style.background=o.bg||'rgba(0,0,0,.72)';
  el.classList.toggle('light', !!o.light);
  ta.oninput=el._fit;
  const close=(save)=>{ el.classList.remove('on'); try{ ta.blur(); }catch(_){} if(save) o.onDone(ta.value); else if(o.onCancel) o.onCancel(); };
  el.querySelector('.te-done').onclick=()=>close(true);
  el.querySelector('.te-cancel').onclick=()=>close(false);
  el.classList.add('on'); el._fit();
  setTimeout(()=>{ try{ ta.focus({preventScroll:true}); }catch(_){ ta.focus(); } const n=ta.value.length; try{ ta.setSelectionRange(n,n); }catch(_){} el._fit(); },30);
  [200,450].forEach(t=>setTimeout(el._fit,t));
}
// 글 카드: 카드를 누르면 글 쓰기 화면(카드 바탕색 위에 카드 글자색)
const _tcSetEditOrig=_tcSetEdit;
_tcSetEdit=function(on, quiet){
  if(!on){ _tcSetEditOrig(false, quiet); return; }
  const ink=_tc.ink||_tcInk(_tc.bg);
  txtEnterOpen({val:_tc.txt||'', ink, bg:_tc.bg, light:ink!=='#FFFFFF', al:_tc.al, max:300,
    onDone:v=>{ const ta=document.getElementById('tcTxt'); _tc.txt=v; if(ta) ta.value=v; _tcSetEditOrig(false, true); }});
};
// 사진 위 글: 사진을 누르면 어두워진 사진 위에 글 쓰기 화면
const _cropOvSetEditOrig=_cropOvSetEdit;
_cropOvSetEdit=function(on){
  if(!on){ _cropOvSetEditOrig(false); return; }
  const ov=_cropOv(); if(!ov) return;
  const lightInk=_tcInk(ov.ink)==='#111111';
  txtEnterOpen({val:ov.t||'', ink:ov.ink, al:ov.al, max:120,
    shadow:lightInk?'0 1px 6px rgba(0,0,0,.55)':'0 1px 6px rgba(255,255,255,.6)',
    onDone:v=>{ const o=_cropOv(); if(!o) return; o.t=v; if((v||'').trim()) S.s('ovLast',{k:o.k, al:o.al, ink:o.ink}); _cropOvTools(); _cropOvPaint(); }});
};

// ── 글 카드 여러 장 쌓기(12-23 사용자: '카드뉴스처럼 — 쌓은 카드를 바로 추가해서 같은 색·같은 글씨 크기에 바로 글자를') ──
//  카드 아래 [+ 카드 추가] = 지금 카드와 같은 바탕색·글자색·글씨 크기·정렬·자리로 새 카드가 생기고 바로 글 쓰기 화면.
//  카드는 위아래로 쌓이고, 다른 카드를 누르면 그 카드를 고친다. [넣기] = 글이 있는 카드를 모두 차례대로 사진 줄에.
let _tcs=[], _tcAt=0;
function _tcRatio(){ return selImgs.length&&!(_tcs.length&&_tcs[0].i===0&&selImgs.length===1) ? (_postRatio||1) : 1; }
function _tcClamp(){ if(_tc.L){ const cv=document.getElementById('tcCv'); if(cv&&cv.width){ _tc.x=_tc.L.cx/cv.width; _tc.y=_tc.L.cy/cv.height; } } }
function _tcOptOf(c){ const o={x:c.x, y:c.y, k:c.k, al:c.al}; if(c.ink) o.ink=c.ink; return o; }
function _tcRoom(){ return MAX_IMGS - selImgs.length - _tcs.filter(c=>c.i<0).length; }
function _tcStackRender(){
  const stg=document.getElementById('tcStage'), card=document.getElementById('tcCard'); if(!stg||!card) return;
  let list=document.getElementById('tcList');
  if(!list){ list=document.createElement('div'); list.id='tcList'; stg.appendChild(list); }
  const r=_tcRatio();
  [...list.children].forEach(ch=>{ if(ch!==card) ch.remove(); });
  _tcs.forEach((c,j)=>{
    if(j===_tcAt){ list.appendChild(card); card.dataset.n=_tcs.length>1?String(j+1):''; return; }
    const d=document.createElement('div'); d.className='tc-oth';
    d.innerHTML=`<img alt="" src="${_tcMake(c.txt||' ', c.bg, r, 360, _tcOptOf(c))}" style="aspect-ratio:${r}"><span class="tc-no">${j+1}</span>`
      +(c.i<0?`<button class="tc-rm" aria-label="이 카드 빼기" onclick="event.stopPropagation();tcRemove(${j})"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`:'');
    d.onclick=()=>tcSel(j);
    list.appendChild(d);
  });
  if(_tcs.length>1 && _tcs[_tcAt].i<0){ let x=card.querySelector('.tc-rm'); if(!x){ x=document.createElement('button'); x.className='tc-rm'; x.setAttribute('aria-label','이 카드 빼기'); x.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'; card.appendChild(x); } x.onclick=e=>{ e.stopPropagation(); tcRemove(_tcAt); }; x.style.display=''; }
  else { const x=card.querySelector('.tc-rm'); if(x) x.style.display='none'; }
  if(_tcRoom()>0){ const b=document.createElement('button'); b.className='tc-addcard'; b.type='button';
    b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>카드 추가';
    b.onclick=tcAddCard; list.appendChild(b); }
}
function tcSel(j){
  if(j===_tcAt||!_tcs[j]) return;
  const ta=document.getElementById('tcTxt'); if(ta) _tc.txt=ta.value;
  _tcClamp(); _tcAt=j; _tc=_tcs[j]; if(ta) ta.value=_tc.txt||'';
  _tcRenderCols(); _tcRenderOpts(); _tcStackRender(); _tcPaint();
  const card=document.getElementById('tcCard'); if(card) card.scrollIntoView({block:'center',behavior:'smooth'});
}
function tcAddCard(){
  const ta=document.getElementById('tcTxt'); if(ta) _tc.txt=ta.value;
  if(!(_tc.txt||'').trim()){ _tcSetEdit(true); return; }   // 지금 카드가 비었으면 그 카드부터 쓰기
  if(_tcRoom()<=0){ toast(`사진·카드는 최대 ${MAX_IMGS}장까지예요`); return; }
  _tcClamp();
  const n={i:-1, bg:_tc.bg, ink:_tc.ink, tgt:_tc.tgt, spec:false, txt:'', x:_tc.x, y:_tc.y, k:_tc.k, al:_tc.al, edit:false, L:null};
  _tcs.splice(_tcAt+1,0,n); _tcAt++; _tc=n; if(ta) ta.value='';
  _tcRenderCols(); _tcRenderOpts(); _tcStackRender(); _tcPaint();
  const card=document.getElementById('tcCard'); if(card) card.scrollIntoView({block:'center'});
  _tcSetEdit(true);   // 같은 모양으로 바로 글 쓰기
}
function tcRemove(j){
  if(_tcs.length<2||!_tcs[j]||_tcs[j].i>=0) return;
  const ta=document.getElementById('tcTxt'); if(ta) _tc.txt=ta.value;
  _tcs.splice(j,1); if(_tcAt>=j && _tcAt>0) _tcAt--; _tc=_tcs[_tcAt]; if(ta) ta.value=_tc.txt||'';
  _tcRenderCols(); _tcRenderOpts(); _tcStackRender(); _tcPaint();
}
const _openTextCardOne=openTextCard;
openTextCard=function(i){ _tcs=[]; _tcAt=0; _openTextCardOne(i); if(!document.getElementById('mo-tcard').classList.contains('on')) return; _tcs=[_tc]; _tcStackRender(); };
// 쓰기 화면을 취소했는데 새 카드가 비어 있으면 그 카드는 뺀다
_tcSetEdit=(function(prev){ return function(on, quiet){
  if(!on){ prev(false, quiet); return; }
  const ink=_tc.ink||_tcInk(_tc.bg);
  txtEnterOpen({val:_tc.txt||'', ink, bg:_tc.bg, light:ink!=='#FFFFFF', al:_tc.al, max:300,
    onDone:v=>{ const ta=document.getElementById('tcTxt'); _tc.txt=v; if(ta) ta.value=v; _tcSetEditOrig(false, true); _tcStackRender(); },
    onCancel:()=>{ if(!(_tc.txt||'').trim() && _tcs.length>1 && _tc.i<0) tcRemove(_tcAt); }});
}; })(_tcSetEdit);
tcardDone=function(){
  const ta=document.getElementById('tcTxt'); if(ta) _tc.txt=ta.value;
  _tcClamp();
  const cards=_tcs.filter(c=>(c.txt||'').trim());
  if(!cards.length){ toast('카드를 눌러 글을 써 주세요'); return; }
  const editI=_tcs.length&&_tcs[0].i>=0 ? _tcs[0].i : -1;
  const first=!selImgs.length || (editI===0 && selImgs.length===1);
  const r=first ? 1 : (_postRatio||1);
  if(first) _postRatio=1;
  S.s('tcLast',{bg:_tc.bg, ink:_tc.ink||null, k:_tc.k, al:_tc.al});
  const outs=cards.map(c=>{ const opt=_tcOptOf(c), t=c.txt.trim(); return {c, img:_tcMake(t, c.bg, r, 1080, opt), meta:{card:Object.assign({txt:t, bg:c.bg}, opt)}}; });
  let at;
  if(editI>=0){
    const ed=outs.find(o=>o.c.i===editI), rest=outs.filter(o=>o.c.i<0);
    if(ed){ selImgs[editI]=ed.img; selEdit[editI]=ed.meta; }
    at=editI+1; rest.forEach((o,k)=>{ selImgs.splice(at+k,0,o.img); selEdit.splice(at+k,0,o.meta); });
    _mkPhSel=editI;
  } else {
    at=selImgs.length; outs.slice(0, MAX_IMGS-at).forEach(o=>{ selImgs.push(o.img); selEdit[selImgs.length-1]=o.meta; });
    _mkPhSel=at;
  }
  if(selImgs.length>MAX_IMGS){ selImgs.length=MAX_IMGS; selEdit.length=MAX_IMGS; }
  history.back();
  setTimeout(()=>{ _renderImgPreview(); _updateSubBtn(); },30);
};
// 쌓인 다른 카드도 지금 카드와 같은 폭으로
_tcPaint=(function(p0){ return function(){ p0(); const cv=document.getElementById('tcCv'); if(cv&&cv.style.width) document.querySelectorAll('#tcList .tc-oth,#tcList .tc-addcard').forEach(e=>e.style.width=cv.style.width); }; })(_tcPaint);
// ── 글은 카드·사진 위에서 바로 쓴다(12-24 사용자: '따로 화면 말고 — 모양이 보이게, 바탕·색은 키보드 위에서') ──
//  쓰는 동안 창은 줄지 않고(카드·사진 자리 그대로), 크기·정렬·바탕|글자·색 줄만 키보드 바로 위에 붙는다(.typing-on .tc-dock).
_tcSetEdit=function(on, quiet){
  _tcSetEditOrig(on, quiet);
  const m=document.getElementById('mo-tcard'); if(m) m.classList.toggle('typing-on', !!(on && _tc.edit));
  if(!on){ if(!(_tc.txt||'').trim() && _tcs.length>1 && _tc.i<0) tcRemove(_tcAt); else _tcStackRender(); }
  setTimeout(_tcPaint,0);
};
_cropOvSetEdit=function(on){
  _cropOvSetEditOrig(on);
  const m=document.getElementById('mo-crop'); if(m) m.classList.toggle('typing-on', !!(on && _ovEdit));
};
// 쓰는 동안 카드 자리 고정: 고르는 줄이 키보드 위로 빠져도 카드판 높이를 그대로 붙들고,
// 쓰는 글이 그 줄에 가릴 때만 그만큼 카드를 위로 올린다(12-24)
_tcSetEdit=(function(prev){ return function(on, quiet){
  const stg=document.getElementById('tcStage');
  if(on && stg && !stg.style.height){ stg.style.height=stg.clientHeight+'px'; stg.style.flex='none'; }
  prev(on, quiet);
  if(!on && stg){ stg.style.height=''; stg.style.flex=''; }
}; })(_tcSetEdit);
function _tcPinApply(textBottom){
  const cd=document.getElementById('tcCard'); if(!cd) return;
  cd.style.transform=''; if(!_tc.edit) return;
  const dock=document.querySelector('#mo-tcard .tc-dock'); if(!dock) return;
  const lim=dock.getBoundingClientRect().top-12, r=cd.getBoundingClientRect();
  const over=r.top+(textBottom||r.height/2)-lim;
  if(over>0) cd.style.transform=`translateY(${(-over).toFixed(1)}px)`;
}

// ── 사진 편집은 한 칸씩 차례로(12-24 사용자): 글 → 자르기 → 필터 → 보정, 오른쪽 위 [다음]으로 넘어가고 마지막 칸에서 [완료] ──
//  아래 칸 이름을 눌러 바로 가도 된다. 새 사진을 열 때마다 [글]부터.
const _CROP_STEPS=['text','crop','filter','adjust'];
let _cropStepNew=false;
function _cropStepI(){ const i=_CROP_STEPS.indexOf(_cropTabNow); return i<0?0:i; }
_startCropQueue=(function(f){ return function(list){ _cropStepNew=true; return f(list); }; })(_startCropQueue);
recropAt=(function(f){ return function(i){ _cropStepNew=true; return f(i); }; })(recropAt);
_updateCropLabel=(function(f){ return function(){
  if(_cropStepNew){ _cropStepNew=false; setTimeout(()=>cropTab('text'),0); }
  f();
  const btn=document.getElementById('cropNextBtn'); if(btn && !_ovEdit && _cropStepI()<_CROP_STEPS.length-1) btn.textContent='다음';
}; })(_updateCropLabel);
cropTab=(function(f){ return function(t){ f(t); if(!_ovEdit) _updateCropLabel(); }; })(cropTab);
cropHeadBtn=function(){
  if(_ovEdit){ _cropOvSetEdit(false); return; }
  const i=_cropStepI();
  if(i<_CROP_STEPS.length-1){ cropTab(_CROP_STEPS[i+1]); return; }
  if(_cropQueue.length) _cropStepNew=true;
  cropConfirm();
};
// 쓰는 동안 카드가 위아래로 튀던 고장(12-24 사용자 영상): 카드에 움직임 효과(transition)가 있어 자리를 잴 때마다
//  움직이는 도중 값을 읽어 매번 다른 곳으로 옮겼고, 키보드 위 추천 단어 줄이 생겼다 사라져도 다시 재지 않았다.
//  → 쓰는 동안엔 움직임 효과를 끄고(css), 키보드 높이가 바뀔 때마다 다시 잰다.
function _tcPinApply(textBottom){
  const cd=document.getElementById('tcCard'); if(!cd) return;
  cd.style.transform=''; if(!_tc.edit) return;
  const dock=document.querySelector('#mo-tcard .tc-dock'); if(!dock) return;
  void cd.offsetHeight;
  const lim=dock.getBoundingClientRect().top-12, r=cd.getBoundingClientRect();
  const over=r.top+(textBottom!=null?textBottom:r.height/2)-lim;
  if(over>0) cd.style.transform=`translateY(${(-Math.round(over))}px)`;
}
(function(){ const vv=window.visualViewport; if(!vv) return;
  let raf=0; const re=()=>{ if(!(_tc&&_tc.edit)) return; cancelAnimationFrame(raf); raf=requestAnimationFrame(()=>_tcPaint()); };
  vv.addEventListener('resize',re);
})();

// ── 글 끌 때 가운데 안내선 + 휴지통(12-24 사용자: '수직·수평선이 안 보인다' — 인스타처럼) ──
//  끌어서 가운데(가로·세로) 가까이 오면 딱 붙고 선이 보인다. 끄는 동안 아래 가운데에 휴지통이 뜨고, 거기 놓으면 글이 지워진다.
const _SNAP=0.035;
function _snapBox(kind){ return document.getElementById(kind==='tc'?'tcCard':'cropFrame'); }
function _snapEls(kind){
  const box=_snapBox(kind); if(!box) return {};
  let v=box.querySelector(':scope > .snap-v'), h=box.querySelector(':scope > .snap-h');
  if(!v){ v=document.createElement('i'); v.className='snap-v'; box.appendChild(v); h=document.createElement('i'); h.className='snap-h'; box.appendChild(h); }
  let tr=document.getElementById('snapTrash');
  if(!tr){ tr=document.createElement('div'); tr.id='snapTrash'; tr.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/></svg>'; document.body.appendChild(tr); }
  return {v,h,tr};
}
function _snapMove(kind, x, y, e){
  x=Math.max(0,Math.min(1,x)); y=Math.max(0,Math.min(1,y));
  const el=_snapEls(kind), sv=Math.abs(x-0.5)<_SNAP, sh=Math.abs(y-0.5)<_SNAP;
  if(sv) x=0.5; if(sh) y=0.5;
  if(el.v){ el.v.classList.toggle('on',sv); el.h.classList.toggle('on',sh); }
  if(el.tr){ el.tr.classList.add('on'); el.tr.classList.toggle('hot', _snapOnTrash(e)); }
  return {x,y};
}
function _snapOnTrash(e){ const tr=document.getElementById('snapTrash'); if(!tr||!e) return false; const r=tr.getBoundingClientRect(); return Math.hypot(e.clientX-(r.left+r.width/2), e.clientY-(r.top+r.height/2))<48; }
function _snapEnd(e){
  const hit=_snapOnTrash(e);
  document.querySelectorAll('.snap-v.on,.snap-h.on').forEach(x=>x.classList.remove('on'));
  const tr=document.getElementById('snapTrash'); if(tr){ tr.classList.remove('on','hot'); }
  return hit;
}

// ── 글 쓰는 동안(키보드가 떠 있을 때): 카드·사진을 키보드 위 보이는 곳에 딱 맞게 줄여 전체 모양을 보며 쓴다(12-24 사용자) ──
//  키보드는 글 쓰려고 뜨는 것 → 쓰는 동안엔 크기·정렬·색 줄을 감추고, 키보드를 내리면(완료) 아래에 그 줄이 나온다.
function _fitAboveKb(el, head){
  if(!el) return;
  el.style.transition='none'; el.style.transform=''; el.style.transformOrigin='top left';
  const r=el.getBoundingClientRect(), vv=window.visualViewport;
  const top=(head?head.getBoundingClientRect().bottom:0)+10;
  const bottom=(vv?vv.offsetTop+vv.height:window.innerHeight)-10;
  const W=document.documentElement.clientWidth;
  const aw=W-24, ah=Math.max(60,bottom-top);
  const k=Math.min(1, aw/r.width, ah/r.height);
  const tx=(W/2 - r.width*k/2) - r.left, ty=top + (ah - r.height*k)/2 - r.top;
  el.style.transform=`translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${k.toFixed(4)})`;
}
function _tcPinApply(){
  const cd=document.getElementById('tcCard'); if(!cd) return;
  if(!_tc.edit){ cd.style.transform=''; cd.style.transformOrigin=''; return; }
  _fitAboveKb(cd, document.querySelector('#mo-tcard .crop-head'));
}
_cropOvFit=(function(prev){ return function(){
  const f=document.getElementById('cropFrame'); if(!f) return;
  if(_ovEdit){ _fitAboveKb(f, document.querySelector('#mo-crop .crop-head')); return; }
  f.style.transformOrigin='center center'; prev();
}; })(_cropOvFit);
_cropOvSetEdit=(function(prev){ return function(on){ prev(on); setTimeout(_cropOvFit,0); [150,350,700].forEach(t=>setTimeout(_cropOvFit,t)); }; })(_cropOvSetEdit);
(function(){ const vv=window.visualViewport; if(!vv) return;
  let raf=0; const re=()=>{ if(!_ovEdit) return; cancelAnimationFrame(raf); raf=requestAnimationFrame(_cropOvFit); };
  vv.addEventListener('resize',re);
})();
// 사진 편집 칸 차례: 자르기 → 글 → 필터 → 보정(12-24 사용자: '자르기 다음 글자 쓰기')
_CROP_STEPS.splice(0,_CROP_STEPS.length,'crop','text','filter','adjust');
_updateCropLabel=(function(f){ return function(){
  if(_cropStepNew){ _cropStepNew=false; setTimeout(()=>cropTab('crop'),0); }
  f();
}; })(_updateCropLabel);
// (12-24 사용자) '완료'는 마지막에만 — 글 쓰는 중에도 오른쪽 위는 [다음](사진 편집) / [넣기](글 카드).
//  누르면 쓰기를 끝내고 바로 다음 칸으로(마지막 칸이면 완료). 쓰기만 끝내고 싶으면 키보드를 내리면 된다.
_cropOvSetEdit=(function(f){ return function(on){ f(on); if(on){ const b=document.getElementById('cropNextBtn'); if(b){ const last=_cropStepI()>=_CROP_STEPS.length-1; b.textContent=last?((_cropQueue&&_cropQueue.length)?'다음':'완료'):'다음'; } } }; })(_cropOvSetEdit);
cropHeadBtn=(function(f){ return function(){ if(_ovEdit) _cropOvSetEdit(false); f(); }; })(cropHeadBtn);
_tcSetEdit=(function(f){ return function(on,q){ f(on,q); const nx=document.getElementById('tcNext'); if(nx) nx.textContent='넣기'; }; })(_tcSetEdit);
tcardNext=function(){ if(_tc.edit) _tcSetEdit(false); tcardDone(); };
// 키보드를 내리면(휴대폰 뒤로·키보드 내림) 쓰기도 끝나 아래 고르는 줄이 나온다
(function(){ const vv=window.visualViewport; if(!vv) return; let open=false;
  vv.addEventListener('resize',()=>{ const kb=window.innerHeight-vv.height;
    if(kb>120){ open=true; return; }
    if(!open) return; open=false;
    setTimeout(()=>{ if(window.innerHeight-vv.height>120) return;
      if(typeof _ovEdit!=='undefined' && _ovEdit) _cropOvSetEdit(false);
      if(typeof _tc!=='undefined' && _tc.edit) _tcSetEdit(false); },150);
  });
})();
// 고장 수정(12-24 사용자: '눌러서 글 쓰기를 눌러도 위아래로 튀고 키보드가 안 나온다'):
//  누르자마자(키보드가 뜨기 전) 사진을 옮겨 버려서, 손가락을 뗀 자리가 사진 밖이 되어 글 칸이 바로 꺼졌고
//  옮길 때마다 화면이 움직여 다시 재는 일이 되풀이됐다. → 키보드가 실제로 올라온 뒤에만 줄여 맞추고,
//  화면 움직임(scroll)으로는 다시 재지 않으며, 글 칸은 화면을 움직이지 않게 포커스한다.
_fitAboveKb=(function(f){ return function(el, head){
  const vv=window.visualViewport, kb=vv? window.innerHeight-vv.height-vv.offsetTop : 0;
  if(kb<120){ if(el.style.transform){ el.style.transition='none'; el.style.transform=''; } return; }
  const prevT=el.style.transform; f(el, head);
  if(prevT && el.style.transform && Math.abs(parseFloat((prevT.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px/)||[])[2]||0)-parseFloat((el.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px/)||[])[2]||0))<2) el.style.transform=prevT;
}; })(_fitAboveKb);
(function(){ const ta=document.getElementById('cropOvTa'); if(!ta) return; const fo=ta.focus.bind(ta);
  ta.focus=function(o){ try{ fo(Object.assign({preventScroll:true},o||{})); }catch(_){ fo(); } }; })();
// 쓰기를 끝내면(다른 카드가 다시 보일 때) 지금 카드가 보이게
_tcSetEdit=(function(f){ return function(on,q){ f(on,q); if(!on) setTimeout(()=>{ const c=document.getElementById('tcCard'); if(c&&c.isConnected) try{ c.scrollIntoView({block:'nearest'}); }catch(_){} },60); }; })(_tcSetEdit);
// (12-24 사용자) 쓰는 중 오른쪽 위 [다음] = 쓰기만 끝(키보드 내려가고 크기·색 줄이 나옴). 다음 칸으로는 한 번 더 눌러야 간다.
cropHeadBtn=(function(f){ return function(){ if(_ovEdit){ _cropOvSetEdit(false); return; } f(); }; })(cropHeadBtn);
// 고장 수정(12-24 사용자 화면): 쓰는 중 글자가 두 겹(흰 글자 + 검은 글자)으로 보였다 — 휴대폰이 글 칸 글자를 따로 그린 것.
//  → 쓰는 중에도 글자는 저장될 때와 같은 그림(캔버스)으로만 그리고, 글 칸은 글자를 투명하게 두어 커서만 보인다.
_cropOvPaint=(function(f){ return function(){ f();
  const ta=document.getElementById('cropOvTa'), cv=document.getElementById('cropOvCv'), ov=_cropOv&&_cropOv();
  if(!_ovEdit||!ta||!cv||!ov) return;
  if((ov.t||'').trim()) _ovDraw(cv.getContext('2d'), cv.width, cv.height, ov);
  ta.style.color='transparent'; ta.style.webkitTextFillColor='transparent'; ta.style.textShadow='none';
}; })(_cropOvPaint);
// 미리 보기 창 안에서는 눌러도 글 상세·좋아요가 열리지 않게(넘기기만)
(function(){ const b=document.getElementById('mkPrevBody'); if(!b) return;
  ['click','dblclick'].forEach(t=>b.addEventListener(t,e=>{ e.stopPropagation(); e.preventDefault(); },true)); })();
document.head.insertAdjacentHTML('beforeend','<style>.mk-pop.at::after{display:none}</style>');   // 화면 안 [글쓰기]에서 띄운 창엔 +를 가리키는 뾰족한 끝이 없다
