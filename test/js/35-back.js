// 둘러보다가 로그인하면 보던 것으로 돌아오기(1-2, 콘텐츠 대화 — 사용자 시험) — 시험용 주소에만 들어간다.
//  카카오·구글로 갔다 오면 앱이 새로 열려서 보던 축제·장소·글이 사라지고 홈 맨 위로 떨어졌다. 누른 순간 보던 것을 적어 두었다가, 로그인을 마치고 첫 화면이 그려지면 다시 연다.
//  저장·하트를 대신 눌러 주지는 않는다 — 그 화면에서 사람이 한 번 더 누른다.
let _abSee=null;
// 공유 링크(글·축제·장소)로 왔는데 로그인 전이면: 로그인을 마친 뒤 그 링크를 연다(1-2 — 둘러보기를 없애서)
const _abLink=(!_auAcct() && /[?&](post|festival|place)=/.test(location.search))?location.search:'';
if(_abLink) setTimeout(()=>toast('로그인하면 받은 링크를 바로 열어 드려요'),600);
function _abNow(args){
  const pl=g=>g&&_validLatLng(g.lat,g.lng)?{k:'place',d:{name:g.name,lat:g.lat,lng:g.lng,placeId:g.placeId||null}}:null, grp=g=>g&&(g.ev?{k:'fest',id:g.ev.id}:pl(g));
  const on=id=>{ const e=document.getElementById(id); return e&&e.classList.contains('on'); };
  if(on('mo-detail') && activeDetailPid) return {k:'post',id:activeDetailPid};
  if(document.getElementById('userProf').classList.contains('open')){ const u=_PV.other.user||{}; if(_PV.other.uid) return {k:'user',id:_PV.other.uid,d:{uname:u.uname||u.name,col:u.col}}; }
  if(_placeOpen && _placeCur) return pl(_placeCur);
  const key=args.find(x=>typeof x==='string'&&_hotPlaceCache[x]); if(key) return grp(_hotPlaceCache[key]);   // 묶음 사진 아래의 하트·핀마크
  const pid=args.find(x=>typeof x==='string'&&S.posts().some(p=>p.id===x)); if(pid) return {k:'post',id:pid};
  return _homeSub&&_homeSub.g?grp(_homeSub.g):null;
}
['toggleLike','_bunLike','postBookmarkTap','festPinmark','popPinmark','togglePlaceSave','toggleSaveSearchPlace','toggleFollow','openDMFromProf','mpTap','openReport','_writeAt'].forEach(fn=>{ const f=window[fn]; if(typeof f!=='function') return;
  window[fn]=function(...a){ if(!_auAcct()){ try{ _abSee=_abNow(a); }catch(e){ _abSee=null; } } return f.apply(this,a); }; });
{ const f=_auGo; window._auGo=k=>{ if(_abLink) S.s('auBack',{v:{k:'link',q:_abLink},at:Date.now()}); else if(_abSee && document.getElementById('mo-au').classList.contains('on')) S.s('auBack',{v:_abSee,at:Date.now()}); else localStorage.removeItem('ps_auBack'); return f(k); }; }
function _abOpen(v){
  if(v.k==='link'){ const p=location.pathname; history.replaceState(history.state,'',p+v.q); try{ _runDeepLink(); }finally{ history.replaceState(history.state,'',p); } }
  else if(v.k==='fest') openFest(v.id); else if(v.k==='place') openPlacePage(v.d);
  else if(v.k==='post'){ if(S.visiblePosts().some(p=>p.id===v.id)) openDetail(v.id); }
  else if(v.k==='user') openUserProf(v.id,v.d);
}
{ const f=_auFinish; window._auFinish=(...a)=>{ const r=f(...a), b=S.g('auBack',null); localStorage.removeItem('ps_auBack'); if(!b || Date.now()-b.at>1800000) return r;
  let n=0; const t=setInterval(()=>{ const lp=document.getElementById('locPrompt'), ready=ME&&LOC&&homeMapReady&&lp&&lp.style.display==='none'&&!document.querySelector('.overlay.on')&&(!(b.v.k==='fest'||/festival=/.test(b.v.q||''))||(_evtSrc&&_evtSrc.length))&&(b.v.k!=='post'||S.visiblePosts().some(p=>p.id===b.v.id));
    if(ready){ clearInterval(t); if(CURTAB==='home' && !_backStack.length) setTimeout(()=>{ _abOpen(b.v); if(b.v.k==='fest') setTimeout(()=>{ try{ if(_homeSub) _homeSyncFirst(); }catch(e){} },900); },700); /* 지도가 막 켜진 참이라 내 자리로 한 번 더 돌아간다 → 그 뒤에 축제 자리로 */ } else if(++n>60) clearInterval(t); },500);
  return r; }; }
// 로그인한 회원에게는 '데이터 초기화' 줄을 보이지 않는다 — 서버에 올린 글은 그대로 남아서 '모두 지워져요'가 틀린 말이 된다. 지우려면 계정 삭제
{ const f=openSettingsModal; window.openSettingsModal=(...a)=>{ const r=f(...a), row=document.querySelector('#setDemo [onclick="clearAll()"]'), x=_auAcct(); if(row) row.style.display=x&&!x.practice?'none':''; return r; }; }
// 탈퇴한 뒤 처음 화면에서도 '계정이 삭제됐어요'를 한 번 더 — 앱이 바로 다시 열려 글을 볼 틈이 없었고 로그아웃과 똑같아 보였다
if(S.g('bye',0)){ localStorage.removeItem('ps_bye'); setTimeout(()=>toast('계정과 글이 모두 삭제됐어요'),700); }
