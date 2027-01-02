// 오래된 글 더 불러오기(12-31, 로그인·서버 대화) — 시험용 주소에만 들어간다. 무엇을 볼 수 있는지는 서버가 정한다(server/sql/016_more.sql).
//  · 평소엔 최근 것만 받는다(내 글 100·남의 글 300 — server/21-posts.js의 feed). 그보다 앞의 글이 더 있을 때만(_mrT) 아래 네 곳에서 60개씩 더 묻는다. 글이 적은 동안엔 아무것도 묻지 않는다.
//    ① 프로필 게시물 칸(내 것·다른 사람 것) ② 장소 화면 ③ 검색의 범위 피드·홈의 맨 끝('여기까지 다 봤어요'가 나오기 전에) ④ 저장한 글·알림의 글·공유 링크의 글(번호로)
//  · 받은 글은 _sv에 p._ex 표시를 달아 같이 둔다 → 화면 코드는 그대로. 5분마다 번호로 다시 물어, 그 사이 지워졌거나 볼 수 없게 된 글은 버린다. 1,000개까지.
let _mrT={oth:0,me:0}, _mrSt=new Map(), _mrAt=0, _mrNo=new Map(), _mrGen=0;   // _mrT: 최근 것의 맨 끝 시각(0 = 앞의 글이 없음, 전부 받았다) · _mrSt: 물음마다 {before,end,busy,n} · _mrNo: 물어봤지만 볼 수 없는 번호
const _mrUp=r=>r&&r.ok&&r.v&&Array.isArray(r.v.rows)?r.v:null, _mrEx=r=>Object.assign(_svMap(r),{_ex:Date.now()});
const _mrReset=()=>{ _mrT={oth:0,me:0}; _mrSt=new Map(); _mrNo=new Map(); _mrAt=0; _mrGen++; };
// 최근 글을 새로 받을 때마다(server/21-posts.js의 _svLoad가 부른다): 이어서 갖고 있을 오래된 글을 돌려준다
async function _mrKeep(n,rows){
  const oth=rows.filter(r=>!r.me), me=rows.filter(r=>r.me); _mrT={oth:oth.length>=300?oth[oth.length-1].ts:0, me:me.length>=100?me[me.length-1].ts:0};
  const has=new Set(n.map(p=>p.id)); _sv.forEach(p=>{ if(!p._ex&&!has.has(p.id)&&p.ts<(p.uid===ME.id?_mrT.me:_mrT.oth)) p._ex=Date.now(); });   // 새 글이 올라와 최근 것의 끝에서 밀려난 글(지워진 글이 아니다)도 이어서 갖고 있는다
  const left=()=>_sv.filter(p=>p._ex&&!has.has(p.id)); let l=left(); if(!l.length) return l;
  if(Date.now()-_mrAt>3e5){ const g=_mrGen, ids=l.sort((a,b)=>b._ex-a._ex).slice(0,1000).map(p=>p.id), got=new Map(); let ok=true;
    for(let i=0;i<ids.length&&ok;i+=200){ const v=_mrUp(await _svRpc('posts_more',{p:{ids:ids.slice(i,i+200)}})); if(!v){ ok=false; break; } try{ await Promise.all([_svUrls(v.rows),_kpFill(_svPids(v.rows))]); }catch(e){ ok=false; } v.rows.forEach(r=>got.set(r.id,r)); }
    if(g!==_mrGen) return []; if(ok){ _mrAt=Date.now(); const asked=new Set(ids); return left().filter(p=>got.has(p.id)||!asked.has(p.id)).map(p=>got.has(p.id)?Object.assign(_svMap(got.get(p.id)),{_ex:p._ex,saves:p.saves}):p); } }
  return left(); }
// 서버에 묻고 받은 글을 합친다. 새로 생긴 글 수, 못 물었으면 -1
async function _mrAsk(p){
  if(!_svOn()) return -1; const g=_mrGen, v=_mrUp(await _svRpc('posts_more',{p})); if(!v||g!==_mrGen||!_svOn()) return -1; try{ await Promise.all([_svUrls(v.rows),_kpFill(_svPids(v.rows))]); }catch(e){ return -1; } if(g!==_mrGen) return -1;
  const has=new Set(_sv.map(x=>x.id)), add=v.rows.filter(r=>!has.has(r.id)); _sv.push(...add.map(_mrEx)); if(add.length) _ssCounts();
  _mrAsk.last=v; return add.length; }
// 이어 받기: 같은 물음(key)은 앞에서 멈춘 곳부터. 새 글이 하나라도 생기거나 끝날 때까지(겹치는 쪽만 오면 다음 쪽) 묻는다. 새로 생긴 글 수
function _mrNext(key,q,from){
  const o=_mrGet(key)||{before:from,end:!from,n:0,at:Date.now()}; _mrSt.set(key,o); if(o.end||!_svOn()) return Promise.resolve(0); if(o.busy) return o.busy;
  return o.busy=(async()=>{ try{ for(let i=0;i<20;i++){ const g=_mrGen, n=await _mrAsk({...q,before:o.before}); if(n<0||g!==_mrGen) return -1; const v=_mrAsk.last, r=v.rows; if(v.n!=null) o.n=v.n; if(!v.more||!r.length){ o.end=true; o.at=Date.now(); } else o.before=r[r.length-1].ts; if(n||o.end) return n; } return 0; }finally{ o.busy=null; } })(); }
const _mrGet=k=>{ const o=_mrSt.get(k); if(o&&o.end&&!o.busy&&Date.now()-o.at>3e5){ _mrSt.delete(k); return; } return o; };   // 다 받은 뒤 5분이 지나면 처음부터 다시 물을 수 있다(그 사이 볼 수 있게 된 글)
const _mrBusy=k=>!!(_mrSt.get(k)||{}).busy, _mrOpen=(k,from)=>{ const o=_mrGet(k); return o?!o.end:!!from; };   // 아직 더 있나
// 번호로 받기(저장한 글·알림·공유 링크). 10분 안에 못 본다고 답한 번호는 다시 묻지 않는다
async function _mrIds(ids,force){ const now=Date.now(), has=new Set(S.posts().map(p=>p.id)), l=[...new Set(ids)].filter(i=>_isUuid(i)&&!has.has(i)&&(force||now-(_mrNo.get(i)||0)>6e5)).slice(0,1000); let n=0;
  for(let i=0;i<l.length;i+=200){ const c=l.slice(i,i+200), x=await _mrAsk({ids:c}); if(x<0) return n; n+=x; c.forEach(k=>_mrNo.set(k,now)); } return n; }

// ── ① 프로필 ── (끊겨서 못 받았으면 6초 뒤, 아직 끝 가까이에 있을 때 다시 묻는다)
const _pvKey=c=>c.k==='me'?'u:me':'u:'+c.uid+':'+_fwSt(c.uid), _pvFrom=c=>c.k==='me'?_mrT.me:_isUuid(c.uid)?_mrT.oth:0, _pvQ=c=>({uid:c.k==='me'?_svUid():c.uid});
{ const f=_pvCounts; window._pvCounts=c=>{ f(c); const o=_mrSt.get(_pvKey(c)), a=document.getElementById(c.st+'Posts'); if(a&&o&&!o.end&&o.n>_pvAll(c).length) a.textContent=fmtCount(o.n); }; }   // 아직 다 못 받았어도 진짜 글 수를 보여 준다
async function _pvMore(c){ const k=_pvKey(c), u=c.uid; if(!_svOn()||c.mode!=='posts'||!_pvOpenNow(c)||_mrBusy(k)||!_mrOpen(k,_pvFrom(c))) return;
  const n=await _mrNext(k,_pvQ(c),_pvFrom(c)); if(c.uid!==u) return; if(n<0){ setTimeout(()=>{ if(c.uid===u) _mrNear(document.getElementById(c.root),()=>_pvMore(c)); },6000); return; } const had=new Set(c.list.map(p=>p.id)), list=_pvPosts(c), add=list.filter(p=>!had.has(p.id)); if(!add.length||c.mode!=='posts'){ if(c.mode==='posts'){ _pvCounts(c); _mrNear(document.getElementById(c.root),()=>_pvMore(c)); } return; }   // 받은 것이 모두 다른 칸(핀/모먼트) 글이면 이어서 더 받는다
  const tl=_pvEl(c,'Timeline'), root=document.getElementById(c.root); if(!had.size){ pvSetMode(c.k,'posts'); return; }
  c.list=c.list.concat(add); _pvCounts(c);   // 보던 글이 튀지 않게 뒤에만 붙인다(오래된 글이라 늘 맨 뒤다)
  if(tl.querySelector('.pgrid')){ const y=root.scrollTop, bar=tl.querySelector('.pv-viewbar'); _pvGrid(c); if(bar) tl.insertBefore(bar,tl.firstChild); root.scrollTop=y; }
  else add.forEach(p=>{ const card=mkCard(p,c.k==='me'?undefined:{profile:'other'}), uc=card.querySelector('.pc-user'); if(uc){ uc.removeAttribute('onclick'); uc.style.cursor='default'; } tl.appendChild(card); });
  pvInitMap(c.k,true); _mrNear(root,()=>_pvMore(c)); }
// ── ② 장소 화면 ──
const _plKey=p=>`p:${p.placeId||''}|${p.name||''}|${(+p.lat).toFixed(5)},${(+p.lng).toFixed(5)}|${p.spot?1:0}`, _plQ=p=>{ const nm=!p.spot&&_realPlaceName(p.name); return {lat:+p.lat,lng:+p.lng,r:p.r||(p.spot?SPOT_BUB_M:SAME_SPOT_M),...(nm?{name:p.name}:{}),...(!p.spot&&p.placeId?{pid:String(p.placeId)}:{})}; };
async function _plMore(){ const pl=_placeCur; if(!pl||!_svOn()||!_validLatLng(pl.lat,pl.lng)) return; const k=_plKey(pl); if(_mrBusy(k)||!_mrOpen(k,_mrT.oth)) return;
  const n=await _mrNext(k,_plQ(pl),_mrT.oth); if(_placeCur!==pl) return; if(n<0) setTimeout(()=>{ if(_placeCur===pl) _mrNear(document.getElementById('s-place'),_plMore); },6000); if(n<=0) return; const body=document.getElementById('placeBody'), cs=[...body.querySelectorAll('[id^="pc-"]')], had=new Set(cs.map(e=>e.id.slice(3))), all=_postsAtPlace(pl), add=all.filter(p=>!had.has(p.id)); if(!add.length) return _mrNear(document.getElementById('s-place'),_plMore);
  if(!cs.length) return _placeRender(); const box=cs[cs.length-1].parentNode; add.sort((a,b)=>b.ts-a.ts).forEach(p=>box.appendChild(mkCard(p)));
  const d=_ihData.spHead; if(d){ d.count=all.length; const s=document.querySelector('#spHead .ih-sub'); if(s) s.textContent=s.textContent.replace(/게시물 [\d,]+개/,`게시물 ${all.length}개`); } _mrNear(document.getElementById('s-place'),_plMore); }
{ const f=_placeRender; window._placeRender=()=>{ f(); setTimeout(_plMore,0); }; }
// 끝에서 화면 두 개쯤 남았을 때 부른다
function _mrNear(el,fn){ if(el&&el.clientHeight>0&&el.scrollHeight-el.scrollTop-el.clientHeight<1600) setTimeout(fn,60); }
[['s-profile',()=>_pvMore(_PV.me)],['userProf',()=>{ if(_curUserProf) _pvMore(_PV.other); }],['s-place',_plMore]].forEach(([id,fn])=>{ const el=document.getElementById(id); let t=0; el.addEventListener('scroll',()=>{ if(t) return; t=setTimeout(()=>{ t=0; if(el.scrollHeight-el.scrollTop-el.clientHeight<1600) fn(); },150); },{passive:true}); });
{ const f=pvSetMode; window.pvSetMode=(k,m)=>{ f(k,m); const c=_pvC(k); if(c.mode==='posts'){ if(c.list.length<20||!_mrSt.has(_pvKey(c))) setTimeout(()=>_pvMore(c),0); } else if(c.mode==='saved') _mrSaved(); }; }   // 처음 열 때 한 쪽은 미리 받는다(글 수도 이때 안다)
// ── ③ 홈·검색 범위 피드의 맨 끝 ──
{ const f=_feedMoreSetup; window._feedMoreSetup=(feed,st)=>{ f(feed,st); const end=feed.lastElementChild; if(!_svOn()||!end||!/\bfeed-(more|end)\b/.test(end.className)) return;
  const R=st.RG, k=R?`a:${(+R.lat).toFixed(4)},${(+R.lng).toFixed(4)}|${R.radius}`:'all', q=R?{lat:+R.lat,lng:+R.lng,r:R.radius}:{}; let on=false;
  const go=async()=>{ if(on||!end.classList.contains('feed-end')||!end.isConnected||!_mrOpen(k,_mrT.oth)) return; on=true; mo.disconnect(); const html=end.innerHTML; end.className='feed-more'; end.innerHTML='<span class="fm-dot"></span>';
    const back=()=>{ end.className='feed-end empty'; end.innerHTML=html; };
    for(let i=0;i<10;i++){ const n=await _mrNext(k,q,_mrT.oth); if(!end.isConnected||!_svOn()) return; if(n<0){ i--; await new Promise(r=>setTimeout(r,6000)); if(!end.isConnected) return; continue; }   // 끊긴 것을 '다 봤어요'라고 하지 않는다 — 점을 둔 채 6초마다 다시
      const box=end.parentNode, tmp=document.createElement('div'); if(n>0){ box.insertBefore(tmp,end); try{ window._feedMoreSetup(tmp,{...st,firstSecs:[],noSecs:true}); }catch(e){}
        if(tmp.querySelector('[id^="pc-"]')||tmp.lastElementChild&&tmp.lastElementChild.classList.contains('feed-more')){ while(tmp.firstChild) box.insertBefore(tmp.firstChild,end); tmp.remove(); end.remove(); return; } tmp.remove(); }
      if(!_mrOpen(k,_mrT.oth)) break; } back(); };
  const mo=new MutationObserver(go); mo.observe(end,{attributes:true,attributeFilter:['class']}); setTimeout(go,0); }; }
// ── ④ 저장한 글·알림의 글·공유 링크 ──
async function _mrSaved(){ if(!_svOn()||!(_mrT.oth||_mrT.me)) return; const n=await _mrIds(savedPosts().map(s=>s.pid)); if(n>0){ try{ _profSavedSync(); }catch(e){} } }
{ const f=openDetail; window.openDetail=(id,re)=>{ if(re||!_isUuid(id)||!_svOn()||S.posts().some(p=>p.id===id)) return f(id,re); _mrIds([id],true).then(()=>f(id,re)); }; }
{ const f=_runDeepLink; window._runDeepLink=()=>{ let id=''; try{ id=new URLSearchParams(location.search).get('post')||''; }catch(e){} if(!_isUuid(id)||S.posts().some(p=>p.id===id)) return f();
  const no=()=>{ f(); document.getElementById('unavailMsg').innerHTML=_svOn()?'지워졌거나<br>나에게 보이지 않는 글이에요.':'지워졌거나<br>로그인해야 볼 수 있는 글이에요.'; }; if(!_svOn()) return no(); _mrIds([id],true).then(()=>S.posts().some(p=>p.id===id)?openDetail(id):no()); }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); if(r) _mrReset(); return r; }; }
