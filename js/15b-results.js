// ── 검색 결과 화면(12-31 20:26·20:35 사용자: '인스타처럼 검색을 누르면 그 뒤에 층위가 나오게 — 장소·게시물·계정') ──
//  치는 동안 = 자동완성(누르면 바로 그곳). 키보드의 [검색]을 누르면 앱이 하나를 대신 고르지 않고 이 화면이 뜬다.
//  장소·게시물 칸은 위에 지도가 그대로 있고(지금 보이는 줄·글을 따라감), 계정 칸만 지도가 없다. 칸 줄은 검색창 바로 아래라 칸을 바꿔도 움직이지 않는다.
//  뒤로 = 치던 말과 자동완성 목록. 여기서 연 장소·글·사람·둘러보기에서 뒤로 = 보던 칸·높이 그대로.
let _srRes=null;   // {q, tab, places, people, posts, ys:{칸:높이}, back}
const SR_TABS=[['place','장소'],['post','게시물'],['user','계정']], SR_PAGE=10;
const _srEl=()=>document.getElementById('srBody'), _srScr=()=>document.getElementById('s-search');
const _srSort=()=>S.g('srchSort','pop')==='new'?'new':'pop';
// 위에 쌓인 더보기·둘러보기 기록 수(검색 화면을 새로 그리기 전에 걷는다)
function _srUpper(){ let n=0; for(let i=_backStack.length-1;i>=0;i--){ if(_backStack[i].srchSub||_backStack[i].srchRes) n++; else break; } return n; }
function _srOpen(q){
  q=String(q||'').trim(); const bare=q.replace(/^@+/,'').trim(); if(!bare) return;
  const n=_srUpper(); if(n){ _backStack.length-=n; _srchSubUI(null); _histDrop(n,()=>_srOpen(q)); return; }   // 둘러보기·더보기 안에서 새로 검색: 그 위에 또 쌓지 않는다
  _srchEnsureHist();
  _saveRecentSearch({type:'q',label:q,em:'🔍'});
  const r={q:bare, tab:/^@/.test(q)?'user':'place', places:null, people:null, posts:_srPosts(bare), ys:{}, back:{q,items:[]}};
  _srMount(r); _srRender();
  _srPlaces(bare, l=>{ r.places=l; if(_srRes===r && r.tab==='place') _srRender(true); });
  _srPeople(bare, l=>{ r.people=l; if(_srRes===r && (r.tab==='user' || !_srEl().querySelector('[data-sr]'))) _srRender(true); });
}
// 화면 틀(지도 위 칸 줄 + 아래 결과). 되돌아올 때도 쓴다
function _srMount(r){
  _srRes=r; _srchBackList=r.back; _srchRegion=null; _srchSubG=null; _srchOvOn=false; _srchRegionPin=''; _srchSubUI(null); _srchDrawRegionCircle(null);
  if(_srchBubble){ try{ _srchBubble.setMap(null); }catch(e){} _srchBubble=null; }
  const inp=document.getElementById('srchInp'), shown=r.qs||r.back.q; _srchQ=shown; _srchPicked=true; if(inp){ inp.value=shown; try{ inp.blur(); }catch(e){} }
  document.getElementById('srchClear').style.display='inline-flex'; _hideSrchAc(); _closeMapOpt();
  const sc=_srScr(); sc.classList.remove('near'); sc.classList.add('has-place','res'); sc.classList.toggle('res-user',r.tab==='user'); sc.scrollTop=0;
  let t=document.getElementById('srTabs');
  if(!t){ t=document.createElement('div'); t.id='srTabs'; t.className='sr-tabs'; t.setAttribute('role','tablist'); document.getElementById('srchMapWrap').appendChild(t); }
  _srTabs(); document.getElementById('srchBody').innerHTML='<div id="srBody"></div>';
  _srBind(); _srMapSoon(true);
}
function _srTabs(){ const t=document.getElementById('srTabs'); if(t&&_srRes) t.innerHTML=SR_TABS.map(([k,n])=>`<button role="tab" aria-selected="${_srRes.tab===k}" class="${_srRes.tab===k?'on':''}" onclick="srTab('${k}')">${n}</button>`).join(''); }
// 결과 화면을 치운다(둘러보기·검색 첫 화면을 그리기 전에)
function _srOff(){ if(!_srRes) return; _srRes=null; clearTimeout(_srMapT); const t=document.getElementById('srTabs'); if(t) t.remove(); _srScr().classList.remove('res','res-user'); }
function srTab(k){
  const r=_srRes; if(!r) return; const sc=_srScr();
  if(r.tab===k){ sc.scrollTo({top:0,behavior:'smooth'}); return; }
  r.ys[r.tab]=sc.scrollTop; r.tab=k; sc.classList.toggle('res-user',k==='user'); _srTabs(); _hideSrchAc(); _closeMapOpt();
  if(k==='post') r.posts=_srPosts(r.q);
  _srRender(); sc.scrollTop=r.ys[k]||0; _srMapSoon(true);
}
// ── 찾기 ──
function _srPlaces(q, cb){
  let got=false; const rows=(qq,d)=>{ const l=_acRows(qq,d).filter(i=>i.type!=='user').slice(0,50); l.forEach(i=>{ if(i.type==='place') i.hlq=qq; }); return l; };
  const put=l=>{ got=true; cb(l); };
  _fetchKakaoPlaces(q, d=>{ const l=rows(q,d); if(l.length) return put(l);
    const q2=_looseQ(q); if(!q2) return put(l); _fetchKakaoPlaces(q2, d2=>put(rows(q2,d2))); });
  setTimeout(()=>{ if(!got) cb(rows(q,[])); },4000);   // 카카오가 늦으면 앱 안 것부터(늦게 와도 다시 그린다)
}
// 글: 친 낱말이 모두 글이나 장소 이름에 들어 있는 것(띄어쓰기는 무시)
function _srPosts(q){
  const now=Date.now(), ws=q.toLowerCase().split(/\s+/).filter(Boolean), qn=_nz(q);
  return S.visiblePosts().filter(p=>{ if(p.area || (p.kind==='moment'&&(now-p.ts)>DAY)) return false;
    const h=_nz(p.txt)+'\n'+_nz(p.place); return h.includes(qn) || ws.every(w=>h.includes(w)); }).sort(_srCmp());
}
const _srCmp=()=>_srSort()==='new' ? (a,b)=>b.ts-a.ts : (a,b)=>_newsScore(b)-_newsScore(a)||b.ts-a.ts;   // 인기순 = 하트 1 + 댓글 2 + 저장 3, 같으면 새것 먼저
// 사람: 닉네임이나 이름. 나도 나온다(인스타처럼). 시험용은 서버에도 묻는다(server/23-follow.js가 감쌈)
function _srRank(q, nick, real, h){ const k=_nz(q), n=_nz(nick), r=_nz(real), x=_nz(h); return n===k||x===k?0:r===k?1:n.startsWith(k)||(x&&x.startsWith(k))?2:r.startsWith(k)?3:n.includes(k)||r.includes(k)||(x&&x.includes(k))?4:-1; }
function _srLocalPeople(q){
  const l=_peopleAll().map(u=>({uid:u.id,name:u.name,col:u.col,h:u.h,real:_rcReal(u.id)}));
  if(ME) l.push({uid:ME.id,name:ME.name,col:ME.col,h:'',real:ME.real||'',me:true});
  return l.map(u=>Object.assign(u,{r:_srRank(q,u.name,u.real,u.h)})).filter(u=>u.r>=0).sort((a,b)=>a.r-b.r||a.name.localeCompare(b.name,'ko'));
}
function _srPeople(q, cb){ cb(_srLocalPeople(q)); }
// ── 그리기 ──
function _srRender(keep){
  const r=_srRes, el=_srEl(); if(!r||!el) return; const sc=_srScr(), y=sc.scrollTop;
  (r.tab==='place'?_srDrawPlaces:r.tab==='post'?_srDrawPosts:_srDrawPeople)(r,el);
  if(keep) sc.scrollTop=y;
  if(r.tab!=='user') _srMapSoon();
}
const _srWait='<div class="sr-wait">찾는 중이에요</div>';
// 빈 칸: 다른 칸에 결과가 있으면 그리로 가는 버튼, 없으면 다시 검색
function _srNone(r, what){
  const n={place:(r.places||[]).length, post:r.posts.length, user:(r.people||[]).length}, go=SR_TABS.filter(([k])=>k!==r.tab&&n[k]).map(([k,t])=>`<button class="ebtn" onclick="srTab('${k}')">${t} ${n[k]}${k==='user'?'명':'개'} 보기</button>`).join('');
  return `<div class="empty"><div class="ei">🔍</div><h4>‘${esc(r.q)}’ ${what} 없어요</h4><p>다른 말로 찾아보세요</p><div class="eacts">${go||`<button class="ebtn" onclick="document.getElementById('srchInp').focus()">다시 검색하기</button>`}</div></div>`;
}
function _srDrawPlaces(r, el){
  if(!r.places){ el.innerHTML=_srWait; return; }
  if(!r.places.length){ el.innerHTML=_srNone(r,'장소가'); return; }
  el.innerHTML=r.places.map((it,i)=>`<div class="sac-item" data-sr="${i}" onclick="_srPick(${i})"><span class="sac-em">${it.em}</span>
    <span class="sac-txt"><b>${_hl(it.label||it.name,it.hlq||r.q)}</b><small>${esc(it.sub||'')}</small></span>${it.act?`<span class="sac-act${it.hot?' hot':''}">+${it.act}</span>`:''}${it.type==='place'&&it.dist?`<span class="sac-dist">${it.dist}</span>`:'<span class="sac-arr">›</span>'}</div>`).join('');
}
function _srPick(i){ const it=_srRes&&_srRes.places&&_srRes.places[i]; if(!it) return; _saveRecentSearch(it);
  if(it.type==='region') _openRegionFeed(it); else if(it.type==='fests') _openRegionFeed(Object.assign({},it,{cat:null,mode:it.one?'fest':null})); else openSearchPlace(it); }
let _srIO=null;
function _srDrawPosts(r, el){
  if(_srIO){ _srIO.disconnect(); _srIO=null; }
  if(!r.posts.length){ el.innerHTML=_srNone(r,'게시물이'); return; }
  const s=_srSort(); el.innerHTML=`<div class="sr-bar"><span>게시물 ${fmtCount(r.posts.length)}개</span><button class="${s==='pop'?'on':''}" onclick="srSort('pop')">인기순</button><button class="${s==='new'?'on':''}" onclick="srSort('new')">최신순</button></div>`;
  let at=0; const end=document.createElement('div'); el.appendChild(end);
  const more=()=>{ r.posts.slice(at,at+SR_PAGE).forEach(p=>{ const c=mkCard(p); c.dataset.sr=p.id; el.insertBefore(c,end); }); at+=SR_PAGE;
    if(at>=r.posts.length){ if(_srIO) _srIO.disconnect(); end.className='feed-end empty'; end.innerHTML='<p>여기까지 다 봤어요</p>'; } };
  more(); while(at<r.posts.length && at*300<(r.ys.post||0)+1500) more();   // 보던 높이까지는 미리 그린다
  if(at<r.posts.length){ _srIO=new IntersectionObserver(e=>{ if(e[0].isIntersecting) more(); },{root:_srScr(),rootMargin:'900px'}); _srIO.observe(end); }
}
function srSort(k){ if(!_srRes||_srSort()===k) return; S.s('srchSort',k); _srRes.posts=_srPosts(_srRes.q); _srRes.ys.post=0; _srRender(); _srScr().scrollTop=0; }
function _srDrawPeople(r, el){
  if(!r.people){ el.innerHTML=_srWait; return; }
  const l=r.people.filter(u=>u.me||!isBlocked(u.uid)); if(!l.length){ el.innerHTML=_srNone(r,'계정이'); return; }
  el.innerHTML=l.map(u=>{ const s=u.me?'':_pcFwSt(u.uid), sub=u.real&&u.real!==u.name?u.real:(u.h&&!u.me?_handleTxt(u.uid):'');
    return `<div class="sr-user" data-sr="${esc(u.uid)}" onclick="_srUser('${escJs(u.uid)}')">${avHtml(u.uid,u.name,u.col,'m')}<span class="sac-txt"><b><i>${_hl(u.name,r.q)}</i>${_demoTag(u.uid)}</b>${sub?`<small>${_hl(sub,r.q)}</small>`:''}</span>${u.me?'<span class="sr-me">나</span>':`<button class="pc-fw sr-fw${s?' on':''}" data-fw="${esc(u.uid)}" data-nm="${esc(u.name)}" onclick="event.stopPropagation();pcFollow(this)">${_PC_FW[s]}</button>`}</div>`; }).join('');
}
function _srUser(uid){ const u=(_srRes&&_srRes.people||[]).find(x=>x.uid===uid); if(!u) return; if(u.me){ openUserProf(uid); return; }
  _saveRecentSearch({type:'user',uid,name:u.name,label:u.name,col:u.col,em:'👤'}); openUserProf(uid,{uname:u.name,col:u.col||'c0'}); }
// ── 지도 ── 장소 = 결과 전부에 핀, 넓이는 지금 화면에 보이는 줄들이 다 들어오게 / 게시물 = 홈처럼 보고 있는 글 핀 하나
let _srMapT=null, _srMapKey='', _srMapRows=null, _srBound=false;
function _srBind(){ if(_srBound) return; _srBound=true; _srScr().addEventListener('scroll',()=>{ if(_srRes&&_srRes.tab!=='user') _srMapSoon(); },{passive:true}); }
function _srMapSoon(fresh){ if(fresh){ _srMapKey=''; _srMapRows=null; } clearTimeout(_srMapT); _srMapT=setTimeout(_srMap, fresh?320:_srRes&&_srRes.tab==='post'?60:170); }
const _srPt=it=>{ if(it.type==='region') return _regionPt[it.region]||null;
  if(it.type==='fests'){ const e=((_evtSrc&&_evtSrc.length)?_evtSrc:(typeof _EVENTS_DEMO!=='undefined'?_EVENTS_DEMO:EVENTS)).find(x=>x.id===it.one); return e||null; } return it; };
function _srClear(){ srchMapMarkers.forEach(m=>{ try{ m.setMap(null); }catch(e){} }); srchMapMarkers.length=0; if(_srchBubble){ try{ _srchBubble.setMap(null); }catch(e){} _srchBubble=null; } _drawMyLoc(srchMapObj, srchMapMarkers); }
function _srMap(){
  const r=_srRes, el=_srEl(); if(!r||!el||r.tab==='user'||!srchMapObj||_gripHold==='srch'||!_srScr().classList.contains('active')) return;
  if(!_srMapKey){ try{ srchMapObj.relayout(); }catch(e){} }
  const top=document.getElementById('srchMapWrap').getBoundingClientRect().bottom, els=[...el.querySelectorAll('[data-sr]')];
  if(r.tab==='post'){
    const c=els.find(e=>e.getBoundingClientRect().bottom>top+30), p=c&&S.posts().find(x=>x.id===c.dataset.sr);
    const k='p:'+(p?p.id:''); if(k===_srMapKey) return; _srMapKey=k; _srClear();
    if(!p||!_validLatLng(p.lat,p.lng)){ _srchDrawMyMarks([]); return; }
    _srchDrawMyMarks([{lat:p.lat,lng:p.lng,name:p.place||'',placeId:p.placeId||null}]);
    srchMapMarkers.push(_placePostPin(srchMapObj,p,true,`openDetail('${p.id}')`,7)); _srchBubble=_mapPostBubble(srchMapObj,p,_srchBubble);
    if(srchMapObj.getLevel()!==_focusLevel()) srchMapObj.setLevel(_focusLevel()); srchMapObj.panTo(kll(p.lat,p.lng)); return; }
  const L=r.places||[], pt=L.map(_srPt), ok=i=>pt[i]&&_validLatLng(+pt[i].lat,+pt[i].lng);
  if(_srMapRows!==L){ _srMapRows=L; _srMapKey=''; _srClear(); const used=[];
    L.forEach((it,i)=>{ if(!ok(i)||it.type==='region'||used.some(u=>dist(u.lat,u.lng,pt[i].lat,pt[i].lng)<15)) return; used.push({lat:+pt[i].lat,lng:+pt[i].lng,name:it.name||it.label||'',placeId:it.placeId||null});
      srchMapMarkers.push(_placePin(srchMapObj,+pt[i].lat,+pt[i].lng,it.type==='fests'?'festival':_t100Of(it)?'spot':'pin',{onclick:`_srPick(${i})`,title:esc(it.name||it.label||'')},6)); });
    _srchDrawMyMarks(used); }
  const bot=_srScr().getBoundingClientRect().bottom-60, see=els.filter(e=>{ const b=e.getBoundingClientRect(); return b.bottom>top+20&&b.top<bot-20; }).map(e=>+e.dataset.sr).filter(ok);
  const real=see.filter(i=>L[i].type!=='region'), use=real.length?real:see; const k='l:'+use.join(); if(!use.length||k===_srMapKey) return; _srMapKey=k;
  const la=use.map(i=>+pt[i].lat), ln=use.map(i=>+pt[i].lng), a0=Math.min(...la), a1=Math.max(...la), b0=Math.min(...ln), b1=Math.max(...ln), cy=(a0+a1)/2;
  const m=document.getElementById('srchMap'), w=Math.max(60,m.clientWidth-60), h=Math.max(30,m.clientHeight-66), X=(b1-b0)*Math.cos(cy*Math.PI/180)*111320, Y=(a1-a0)*111320;
  let lv=use.length>1?3:_focusLevel(); while(lv<13&&(X/_lvMpp(lv)>w||Y/_lvMpp(lv)>h)) lv++;
  srchMapObj.setLevel(lv); srchMapObj.setCenter(kll(cy+14*_lvMpp(lv)/111320,(b0+b1)/2));   // 핀은 자리보다 위로 서 있어 그만큼 내려 보인다
}
// ── 여기서 둘러보기·축제 화면으로 갔다가 돌아오기 ──
function _srStash(){ const r=_srRes, sc=_srScr(), el=_srEl(), keep=_keepAdd(document.createElement('div')), y=sc.scrollTop; while(el.firstChild) keep.appendChild(el.firstChild);
  return ()=>{ _srMount(r); const b=_srEl(); while(keep.firstChild) b.appendChild(keep.firstChild); sc.scrollTop=y; try{ _feedSweep(); }catch(e){} }; }
// 차단하면 결과에서도 바로 빠진다
{ const f=_rerenderAfterBlock; window._rerenderAfterBlock=function(){ const v=f.apply(this,arguments); try{ if(_srRes){ _srRes.posts=_srPosts(_srRes.q); if(_srRes.tab==='user') _srRender(true); } }catch(e){} return v; }; }
