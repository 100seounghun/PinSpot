// ═══════════════════════════════════════════════
// 팔로우할 만한 사람(12-30 사용자 결정) — 프로필 사진 대신 그 사람이 최근에 올린 사진 세 장이 주인공.
//  · 홈 피드의 카드 줄(.rc-row): 사람마다 카드 하나, 옆으로 넘김. RC_N명 뒤 끝 칸이 [더보기]
//  · [더보기] 화면(#recoPage): 같은 카드를 두 줄로. 여기서 연 프로필에서 뒤로 = 보던 자리 그대로(판이 밑에 남아 있다)
//  · 사진을 밀면 그 사람의 다음 사진, 마지막 사진에서 밀거나 이름 쪽을 밀면 다음 사람(묶음의 _hpEdgeSwipe와 같은 느낌)
//  누구를 추천할지의 규칙은 아직 정하지 않았다 — 지금은 최근에 사진 핀을 올린 순서.
// ═══════════════════════════════════════════════
const RC_N=5, RC_MAX=60;
// 모두에게 공개한 핀의 사진만(24시간 뒤 사라지는 모먼트는 빼고), 글마다 첫 사진 하나씩 세 장. 사진이 하나도 없는 사람은 나오지 않는다.
function _rcPeople(){
  const by=new Map();
  S.visiblePosts().filter(p=>p.uid!==ME.id && p.kind!=='moment' && (!p.vis||p.vis==='all') && !_pcFwSt(p.uid)).sort((a,b)=>b.ts-a.ts).forEach(p=>{
    const im=_postImgs(p)[0]; if(!im) return;
    const u=by.get(p.uid)||{uid:p.uid,name:p.uname,ims:[]}; if(u.ims.length<3 && !u.ims.includes(im)) u.ims.push(im); by.set(p.uid,u); });
  return [...by.values()].slice(0,RC_MAX);
}
// 이름(닉네임 아래 작은 글자). 로그인 전 앱에는 아직 없어서 비어 있을 수 있다.
function _rcReal(u){
  if(typeof _AU_DEMO_REAL!=='undefined' && _AU_DEMO_REAL[u]) return _AU_DEMO_REAL[u];
  return (typeof _ppl!=='undefined' && _ppl[u] && _ppl[u].name)||'';
}
function _rcCard(u){
  const real=_rcReal(u.uid), n=u.ims.length;
  return `<div class="rc-card" data-uid="${esc(u.uid)}" onclick="openUserProf('${u.uid}')">
    <div class="pc-imgs rc-ph"><div class="pc-imgs-scroll" onscroll="_pcImgScroll(this)">${u.ims.map(s=>`<img class="rc-img" src="${s}" alt="" loading="lazy">`).join('')}</div>
      ${n>1?`<div class="pc-imgs-dots">${u.ims.map((_,i)=>`<span class="pid${i?'':' on'}"></span>`).join('')}</div>`:''}
      <button class="pc-imgs-nav prev" onclick="_rcNav(this,-1,event)" aria-label="이전">‹</button><button class="pc-imgs-nav next" onclick="_rcNav(this,1,event)" aria-label="다음">›</button></div>
    <div class="rc-nm"><b>${esc(u.name)}</b>${_demoTag(u.uid)}</div>
    ${real&&real!==u.name?`<div class="rc-real">${esc(real)}</div>`:''}
    <button class="pc-fw rc-fw" data-fw="${esc(u.uid)}" onclick="event.stopPropagation();pcFollow(this)">팔로우</button></div>`;
}
function _newsRecoBlock(){
  const l=_rcPeople(); if(!l.length) return null;
  const sec=document.createElement('div'); sec.className='news-reco';
  sec.innerHTML=`<div class="news-reco-hdr">팔로우할 만한 사람</div><div class="rc-row">${l.slice(0,RC_N).map(_rcCard).join('')}${l.length>RC_N?`<button class="rc-more" onclick="openReco()"><span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></span>더보기</button>`:''}</div>`;
  _rcSwipe(sec.querySelector('.rc-row'));
  return sec;
}
// 컴퓨터(마우스)의 ‹ › : 사진을 넘기다가 끝 장이면 옆 사람으로
function _rcNav(b,dir,e){
  e.stopPropagation(); const sc=b.parentElement.querySelector('.pc-imgs-scroll'), i=Math.round(sc.scrollLeft/(sc.clientWidth||1))+dir;
  if(i>=0 && i<sc.children.length) return _pcImgNav(b,dir,e);
  const row=b.closest('.rc-row'); if(row) _rcTo(row,[...row.children].indexOf(b.closest('.rc-card'))+dir);
}
function _rcTo(row,i){ const k=row.children[Math.max(0,Math.min(row.children.length-1,i))]; row.scrollTo({left:k.offsetLeft-row.children[0].offsetLeft,behavior:'smooth'}); }
// 사진이 끝 장(첫 장)일 때 밀면 손가락을 따라 옆 사람이 바로 끌려 나온다
function _rcSwipe(row){
  let g=null;
  row.addEventListener('touchstart',e=>{ const inn=e.target.closest&&e.target.closest('.pc-imgs-scroll'); if(e.touches.length!==1||!inn){ g=null; return; }
    const w=inn.clientWidth||1, i=Math.round(inn.scrollLeft/w), t=e.touches[0], n=inn.children.length;
    g={x:t.clientX,y:t.clientY,inn,w,n,end:i>=n-1,start:i<=0,at:[...row.children].indexOf(inn.closest('.rc-card')),left:row.scrollLeft,on:false,dx:0,h:[]}; },{passive:true});
  row.addEventListener('touchmove',e=>{ if(!g) return; const t=e.touches[0], dx=t.clientX-g.x, dy=t.clientY-g.y;
    if(!g.on){ if(Math.abs(dx)<4&&Math.abs(dy)<4) return;
      if(!(Math.abs(dx)>Math.abs(dy) && ((dx<0&&g.end&&g.at<row.children.length-1)||(dx>0&&g.start&&g.at>0)))){ g=null; return; }
      g.on=true; g.inn.style.scrollSnapType='none'; g.inn.scrollLeft=dx<0?(g.n-1)*g.w:0; clearTimeout(row._t); row.style.scrollSnapType='none'; }
    if(e.cancelable) e.preventDefault();
    g.dx=dx; const now=performance.now(); g.h.push([now,dx]); while(g.h.length>2&&now-g.h[0][0]>100) g.h.shift(); row.scrollLeft=g.left-dx; },{passive:false});
  const end=()=>{ if(g&&g.on){ const h=g.h, a=h[0], b=h[h.length-1], v=h.length>1?(b[1]-a[1])/Math.max(1,b[0]-a[0]):0;
      _rcTo(row, g.at+((g.dx<-g.w*.2||v<-.3)&&g.dx<0?1:(g.dx>g.w*.2||v>.3)&&g.dx>0?-1:0));
      const inn=g.inn; setTimeout(()=>{ inn.style.scrollSnapType=''; },50); row._t=setTimeout(()=>{ row.style.scrollSnapType=''; },420); } g=null; };
  row.addEventListener('touchend',end,{passive:true}); row.addEventListener('touchcancel',end,{passive:true});
}
function openReco(){
  let el=document.getElementById('recoPage');
  if(!el){ el=document.createElement('div'); el.id='recoPage'; document.body.appendChild(el); }
  if(el.classList.contains('open')) return;
  el.innerHTML=`<div class="uprof-hdr"><button class="ed-back" onclick="history.back()" aria-label="뒤로">‹</button><span class="ed-hdr-title">팔로우할 만한 사람</span></div><div class="rc-grid">${_rcPeople().map(_rcCard).join('')}</div>`;
  el.scrollTop=0; void el.offsetWidth; el.classList.add('open');
  pushScreen(()=>el.classList.remove('open'));
}
// 차단한 사람의 카드는 바로 치운다
{ const f=_feedSweep; window._feedSweep=()=>{ f(); const b=new Set(S.g('blocked',[])); if(b.size) [document,..._keeps].forEach(r=>r.querySelectorAll('.rc-card').forEach(c=>{ if(b.has(c.dataset.uid)) c.remove(); })); }; }
