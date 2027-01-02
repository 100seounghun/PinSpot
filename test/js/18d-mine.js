// 내 명소(12-29·12-30 사용자) — 가 본 사람이 '여기 좋다'고 알려 주는 것. 핀마크 = 가기 전에 저장, 내 명소 = 가 본 뒤 추천.
//  · 체크인한 곳만 넣을 수 있다. 개수 제한 없음. 집·주소로 한 체크인·이름 없는 자리는 못 넣는다.
//  · 보이는 곳: 장소 화면 이름 줄(핀마크 왼쪽, 누르면 넣기/빼기) · 명소 묶음 머리의 POPULAR 옆(보기만) · 두 프로필의 [내 명소] 칸 · 체크인 창(시험용, server/20-checkin.js) · 체크인 줄의 ⋯
//  · 지도의 명소 핀은 모두 해돋이 핀(js/08-map.js의 'spot'). 저장은 S 'myPlaces' = [{id,name,lat,lng,placeId,ts}]. 다른 사람 것은 여기서는 데모 사람의 체크인에서 고른 것뿐이고, 시험용에서는 server/28-mine.js가 서버와 잇는다(mpAdd·mpDel·mpOf·mpOthers를 감쌈 — 이름과 function 꼴을 바꾸지 말 것).
const _MP_UP='<path d="M6.6 16.6A5.4 5.4 0 0 1 17.4 16.6"/><path d="M12 4V6.6M4.6 7.6L6.4 9.4M19.4 7.6L17.6 9.4M2.4 16.4H3.4M20.6 16.4H21.6"/>';
const _mpSvg=(in_,w)=>`<svg class="ic-mp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${w?` style="width:${w}px;height:${w}px"`:''}>${in_}</svg>`;
const IC_MP=_mpSvg(_MP_UP+'<path d="M2.6 20H21.4"/>');                                                    // 검정/회색 선 — 프로필 칸·메뉴
const IC_MPC=_mpSvg(`<g stroke="#FF9A1F">${_MP_UP}</g><path d="M2.6 20H21.4" stroke="#E8452F"/>`);         // 색 선 — 장소 화면·POPULAR 옆
const IC_MPON=_mpSvg('<path d="M6.2 17A5.8 5.8 0 0 1 17.8 17Z" fill="#FFAE27" stroke="#FFAE27" stroke-width="1.2"/><path d="M12 4V6.6M4.6 7.6L6.4 9.4M19.4 7.6L17.6 9.4" stroke="#FFAE27" stroke-width="2.1"/><path d="M2.6 20.4H21.4" stroke="#E8452F" stroke-width="2.3"/>');   // 넣은 곳
const myPlaces=()=>S.g('myPlaces',[]);
// 같은 곳인가: 장소 번호가 같거나 · 자리가 거의 같거나 · 이름이 같고 300m(넓은 명소는 그 반경) 안
function _mpSame(a,b){
  if(a.placeId && b.placeId) return String(a.placeId)===String(b.placeId);
  const d=dist(+a.lat,+a.lng,+b.lat,+b.lng); if(d<=1.5) return true;
  const n=_nmKey(a.name||a.place); return !!n && n===_nmKey(b.name||b.place) && d<=Math.max(300,a.r||0,b.r||0);
}
const mpHas=o=>!!o && myPlaces().some(m=>_mpSame(m,o));
// 내 명소에 넣을 수 있는 곳인가: 체크인한 곳이면 다 된다 — 아파트·주소로 한 체크인도(1-2 01:56 사용자 '내 명소는 들어갈 수 있게'. 그 전엔 집·주소를 막았다).
//  남에게는 그 체크인과 똑같이 보인다(주소는 동 이름과 흐린 자리). 모두의 명소(POPULAR)에서 집을 빼는 것은 그대로(_plKind), 집은 몇 명이 넣었는지도 세지 않는다(서버 023).
const _mpOk=o=>{ const n=String(o&&(o.name||o.place)||'').trim(); return !!o && !o.spot && _validLatLng(o.lat,o.lng) && !!n && !/근처$/.test(n) && n!=='저장한 장소'; };
// 데모 사람의 명소로 고를 만한 곳(이름 있는 장소, 집이 아님)
const _mpPub=o=>_mpOk(o) && _realPlaceName(o.name||o.place||'') && _isHomePlace(o.name||o.place,o.placeId||null,o.lat,o.lng,!!o.demo)!==true && !_HOME_CAT.test(o.cat||'');
// 그 사람의 명소. 데모 사람 = 24시간 지난 '모두' 체크인 중 셋에 둘
let _mpMemo={t:0,m:{}};
function mpOf(uid){
  if(ME && uid===ME.id) return myPlaces().slice().sort((a,b)=>b.ts-a.ts);
  if(!DEMO_PEOPLE[uid]) return [];
  if(Date.now()-_mpMemo.t>5000) _mpMemo={t:Date.now(),m:{}};
  return _mpMemo.m[uid]=_mpMemo.m[uid]||S.g('checkins',[]).filter(c=>c.uid===uid && c.pick && (c.vis||'all')==='all' && Date.now()-c.ts>=DAY && _mpPub({name:c.place,lat:c.lat,lng:c.lng,demo:1}) && _hashStr(uid+'|'+c.place)%3)
    .sort((a,b)=>b.ts-a.ts).map(c=>({id:'mpd_'+c.id,name:c.place,lat:c.lat,lng:c.lng,placeId:c.placeId||null,ts:c.ts})).filter((x,i,l)=>l.findIndex(y=>_mpSame(x,y))===i);
}
function mpOthers(o){ return Object.keys(DEMO_PEOPLE).filter(u=>!isBlocked(u) && mpOf(u).some(m=>_mpSame(m,o))).length; }   // 이 장소를 명소로 넣은 다른 사람 수
const mpCount=o=>mpOthers(o)+(mpHas(o)?1:0);

function mpAdd(o,quiet){
  if(!ME || !_mpOk(o)) return false;
  if(!mpHas(o)){ const l=myPlaces(); l.push({id:'mp_'+uid(),name:o.name||o.place,lat:+o.lat,lng:+o.lng,placeId:o.placeId||null,ts:Date.now()}); if(S.s('myPlaces',l)===false) return false; }
  _mpRefresh(); if(!quiet) toast('내 명소에 넣었어요'); return true;
}
function mpDel(o,quiet){ S.s('myPlaces',myPlaces().filter(m=>!_mpSame(m,o))); _mpRefresh(); if(!quiet) toast('내 명소에서 뺐어요'); }
// 넣고 빼면 장소 화면·묶음 머리·프로필 칸·지도가 함께 바뀐다
function _mpRefresh(){
  _mpSync(); _profSavedSync();
  try{ if(_placeCur) _placeRepin(); }catch(e){}   // 장소 화면의 큰 핀: 명소 → 체크인 → 저장 → 보통 핀(`_placeRepin` 하나가 정한다)
  ['refreshHomeMapPins','_srchDrawMyMarks','_placeDrawMyMarks'].forEach(f=>{ try{ window[f](true); }catch(e){} });
}
function _mpSync(){
  document.querySelectorAll('.ih-mp').forEach(b=>{ const h=b.closest('.ih'), o=h&&_ihData[h.id]&&_ihData[h.id].mp; if(!o) return; if(!_mpOk(o)){ b.remove(); return; } b.outerHTML=_mpBtn(o,h.id); });
  [document,..._keeps].forEach(r=>r.querySelectorAll('.hp-sec[data-popular]').forEach(s=>{ const g=_hotPlaceCache[s.dataset.popular], el=s.querySelector('.hp-mp'); if(g&&el) el.outerHTML=_mpTag(g); }));
}
// 장소 화면 이름 줄의 버튼: 0명이면 숫자만 비운다(핀마크와 같게)
function _mpBtn(o,id){ const on=mpHas(o); return `<button class="ih-st ih-mp${on?' on':''}" onclick="mpTap('${id}')" aria-label="내 명소" aria-pressed="${on}">${on?IC_MPON:IC_MPC}<span>${_cntTxt(mpCount(o))}</span></button>`; }
// 명소 묶음 머리: 보기만. 0명이면 안 보인다
function _mpTag(g){ const n=mpCount(_popPl(g)); return `<span class="hp-mp"${n?` aria-label="${n}명의 명소"`:' hidden'}>${IC_MPC}<b>${_cntTxt(n)}</b></span>`; }
async function mpTap(id){
  const o=_ihData[id]&&_ihData[id].mp; if(!o) return;
  if(mpHas(o)) return mpDel(o);
  if(_ckedAt(o)) return mpAdd(o);
  if(LOC && dist(LOC.lat,LOC.lng,o.lat,o.lng)<=CK_PICK_M){
    if(await uiAsk('체크인한 곳만 내 명소에 넣을 수 있어요\n지금 여기 있으니 바로 체크인할 수 있어요',{ok:'체크인하기',no:'닫기'})) _ckThis({lat:o.lat,lng:o.lng,place:o.name,placeId:o.placeId||null,mine:1,mode:()=>{}});
  } else uiAsk('체크인한 곳만 내 명소에 넣을 수 있어요',{only:1});
}
// 체크인 줄 ⋯ 메뉴의 한 줄
function _mpMenuRow(c){
  const o={name:c.place,lat:c.lat,lng:c.lng,placeId:c.placeId||null}; if(!_mpOk(o)) return '';
  const on=mpHas(o); _mpMenuO=o;
  return `<div class="s-row" onclick="history.back();setTimeout(()=>${on?'mpDel':'mpAdd'}(_mpMenuO),60)"><div class="s-ico" style="background:var(--soft)">${IC_MP}</div><div class="s-txt"><div class="t">${on?'내 명소에서 빼기':'내 명소에 넣기'}</div></div><span class="s-arr">›</span></div>`;
}
let _mpMenuO=null;
function mpRowMenu(id){
  const o=myPlaces().find(x=>x.id===id); if(!o) return; _mpMenuO=o;
  document.getElementById('pmTitle').textContent='내 명소';
  document.getElementById('pmBody').innerHTML=_mpMenuRow({place:o.name,lat:o.lat,lng:o.lng,placeId:o.placeId});
  openM('postmenu');
}
// 프로필 [내 명소] 칸: 줄을 누르면 그 장소 화면(뒤로 = 보던 프로필)
function _mpRenderList(tl,c){
  const mine=_pvMine(c), l=mpOf(c.uid);
  if(!l.length){
    tl.innerHTML=mine?`<div class="empty"><div class="ei">${IC_MP}</div><h4>아직 내 명소가 없어요</h4><p>체크인한 곳 중에 추천하고 싶은 곳을<br>내 명소에 넣어 보세요</p><div class="eacts"><button class="ebtn pri" onclick="pvSetMode('me','checkin')">체크인한 곳 보기</button></div></div>`
      :`<div class="empty"><div class="ei">${IC_MP}</div><h4>아직 명소가 없어요</h4></div>`; return; }
  tl.innerHTML=l.map(m=>`<div class="ck-row" onclick="mpOpen('${c.k}','${m.id}')"><div class="ck-badge mp">${IC_MP}</div><div class="ck-txt"><div class="ck-place">${esc(m.name)}</div><div class="ck-time" data-mp="${m.id}">&nbsp;</div></div>${mine?`<button class="more-btn" onclick="event.stopPropagation();mpRowMenu('${m.id}')" aria-label="더보기">⋯</button>`:''}</div>`).join('');
  l.forEach(m=>_dongName(m.lat,m.lng,n=>{ const e=tl.querySelector(`[data-mp="${CSS.escape(m.id)}"]`), k=mpCount(m); if(e) e.textContent=[n,k>1?`${k}명의 명소`:''].filter(Boolean).join(' · ')||' '; }));
  _pvHidNote(c);
}
function mpOpen(k,id){ const m=mpOf(_pvC(k).uid).find(x=>x.id===id); if(m) openPlacePage({name:m.name,lat:m.lat,lng:m.lng,placeId:m.placeId}); }
