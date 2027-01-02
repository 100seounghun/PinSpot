// ═══════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════
// ── 아바타(프로필 사진/이모지/글자) ──
// 내(ME) 아바타는 ME.pic(사진)이 있으면 사진, 없으면 이름 첫 글자.
// 데모/다른 사용자는 uid 기반 결정적 이모지 + 색으로 "각각 다른 느낌"의 이미지를 자동 생성.
const _AV_EMOJIS=['🦊','🐱','🐼','🐨','🐯','🦁','🐸','🐵','🦄','🐧','🐰','🐻','🦉','🐙','🦩','🐢','🐝','🦖','🐬','🦋','🐳','🦕','🐷','🐮'];
// 인라인 아바타 HTML(게시물·댓글·목록 등에서 사용)
function avHtml(uid, uname, col, sz){
  sz=sz||'m';
  const isMe = uid===ME.id;
  if(isMe && ME.pic) return `<div class="av ${sz} has-pic"><img src="${ME.pic}" alt=""></div>`;
  if(!isMe)          return `<div class="av ${sz} ${col||'c0'}">${esc(ini(uname))}</div>`;   // 12-17 사용자 결정: 동물 이모지 대신 이름 첫 글자
  return `<div class="av ${sz} ${col||ME.col||'c0'}">${esc(ini(uname||ME.name))}</div>`;
}
// 기존 요소에 아바타 채우기(pfAv/profAv/epAv/uprofAv/chatAv 등)
function setAvatar(el,user,sz='m'){
  if(!el||!user) return;
  const uid = user.id||user.uid;
  const isMe = (user===ME) || (uid && uid===ME.id);
  el.className=`av ${sz} ${user.col||''}`;
  if(isMe && ME.pic){ el.classList.add('has-pic'); el.innerHTML=`<img src="${ME.pic}" alt="">`; return; }
  el.classList.remove('has-pic');
  if(!isMe && uid){ el.innerHTML=''; el.textContent=ini(user.name||user.uname); return; }   // 타인 → 이름 첫 글자(12-17, 이모지 안 씀)
  el.innerHTML=''; el.textContent=ini(user.name);                 // 나(사진 없음) → 이름 첫 글자
}
function openImgViewer(src){
  const av=document.getElementById('ivAvatar'); if(av) av.style.display='none';
  const im=document.getElementById('ivImg'); im.style.display='block'; im.src=src;
  document.getElementById('imgViewer').classList.add('on');
  _pushHistory({type:'imgViewer'});
}
// 프로필 사진 탭 → 크게 보기. 사진이 있으면 원본 이미지, 없으면(이모지·이니셜) 같은 아바타를 큰 원으로.
function openAvatarViewer(el){
  if(!el) return;
  const img=el.querySelector('img');
  if(img && img.getAttribute('src')){ openImgViewer(img.getAttribute('src')); return; }
  const av=document.getElementById('ivAvatar');
  const colCls=Array.from(el.classList).find(c=>/^c\d$/.test(c))||'c0';
  av.className=colCls;
  av.textContent=el.textContent||'?';  // 이름 첫 글자
  av.style.display='flex';
  // 크게 볼 때도 작은 프로필 사진과 같은 모양(옅은 회색 바탕 + 검은 글자 — 12-27 밤 점검: 누르면 쨍한 보라 바탕으로 떠서 다른 사진처럼 보였다)
  av.style.background='#ECECEF'; av.style.color='#3A3A42'; av.style.fontWeight='700';
  const im=document.getElementById('ivImg'); im.style.display='none'; im.removeAttribute('src');
  document.getElementById('imgViewer').classList.add('on');
  _pushHistory({type:'imgViewer'});
}
function closeImgViewer(){ document.getElementById('imgViewer').classList.remove('on'); }

// 앱 안 확인창/입력창(브라우저 기본 confirm·prompt 대체) — Promise로 결과 반환
function uiAsk(msg, opt){
  opt=opt||{};
  return new Promise(res=>{
    const ov=document.createElement('div'); ov.className='ui-ask';
    ov.innerHTML=`<div class="ua-box"><div class="ua-msg"></div>${opt.input!==undefined?'<input class="ua-inp" maxlength="30">':''}<div class="ua-btns"><button class="ua-no">취소</button><button class="ua-ok${opt.danger?' danger':''}"></button></div></div>`;
    ov.querySelector('.ua-msg').textContent=msg; ov.querySelector('.ua-ok').textContent=opt.ok||'확인'; if(opt.no) ov.querySelector('.ua-no').textContent=opt.no; if(opt.only) ov.querySelector('.ua-no').style.display='none';   // only = 알리기만([확인] 하나)
   
    const inp=ov.querySelector('.ua-inp'); if(inp){ inp.value=opt.input||''; inp.placeholder=opt.placeholder||''; if(opt.inputmode) inp.setAttribute('inputmode',opt.inputmode); }
    const done=v=>{ ov.remove(); res(v); };
    ov.querySelector('.ua-no').onclick=()=>done(inp?null:false);
    ov.querySelector('.ua-ok').onclick=()=>done(inp?inp.value:true);
    ov.onclick=e=>{ if(e.target===ov) done(opt.dismiss!==undefined?opt.dismiss:(inp?null:false)); };   // 바깥을 누르면 취소(dismiss 값을 주면 그 값)
    ov._cancel=()=>done(opt.dismiss!==undefined?opt.dismiss:(inp?null:false));   // 휴대폰 뒤로가기 = 이 확인 창만 취소(뒤로가기 처리 쪽에서 부른다)
    if(inp) inp.onkeydown=e=>{ if(e.key==='Enter'&&!e.isComposing) done(inp.value); };
    document.body.appendChild(ov); if(inp) setTimeout(()=>{ inp.focus(); try{ inp.select(); }catch(e){} },50);
  });
}
// 나중에 연 창이 항상 맨 위에 온다. (예전엔 창들이 같은 높이라, 알림 창에서 글을 열면 글이 알림 창 '뒤'에 열려 아무 일도 없는 것처럼 보였음)
let _moZ=1002;
function openM(id){ const el=document.getElementById('mo-'+id); if(!document.querySelector('.overlay.on')) _moZ=1002; const _was=el.classList.contains('on'); el.style.zIndex=++_moZ; /* 1002부터: 옆에서 밀려 나오는 화면(남의 프로필 820·채팅)보다도 위 */ el.classList.add('on'); if(!_was && Date.now()-_toastAt>300) document.getElementById('toast').classList.remove('on');   /* 앞서 뜬 알림 글이 새 창의 줄을 가리지 않게 */ if(!_was) el.querySelectorAll('.m-body').forEach(b=>{ b.scrollTop=0; });   /* 창은 늘 맨 위부터 — 앞서 본 글의 높이가 남아 글쓴이·글이 위로 밀려 안 보였다(1-2 사용자 시험) */ _pushHistory({type:'modal',id}); }
function closeM(id){
  document.getElementById('mo-'+id)&&document.getElementById('mo-'+id).classList.remove('on');
  if(id==='comment') document.getElementById('cmtInp').value='';
  if(id==='crop') _cleanupCrop();
}

// 게시물 상세 창: 아래로 밀어서 닫기(12-19 사용자 결정). 맨 위 손잡이·제목 줄에서, 또는 글이 맨 위까지 올라와 있을 때 아래로 끌면
//  창이 손가락을 따라 내려오고, 110px 넘게(또는 휙) 내리면 닫힌다(= ✕·뒤로가기와 같은 history.back()). 덜 내리면 제자리로.
function _sheetSwipeInit(){
  const ov=document.getElementById('mo-detail'); if(!ov || ov._swipe) return; ov._swipe=true;
  const md=ov.querySelector('.modal'), body=ov.querySelector('.m-body'); if(!md) return;
  let sx=0, sy=0, t0=0, mode=null, dy=0;   // mode: null=아직 모름, 'drag'=창을 끄는 중, 'no'=이 손가락은 상관없음
  const reset=()=>{ md.style.transition='transform .2s ease-out'; md.style.transform=''; setTimeout(()=>{ md.style.transition=''; },220); };
  md.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){ mode='no'; return; }
    const p=e.touches[0]; sx=p.clientX; sy=p.clientY; t0=Date.now(); dy=0;
    const inBody = body && body.contains(e.target);
    const inInput = e.target.closest && e.target.closest('.cmt-input-row');
    mode = (inInput || (inBody && body.scrollTop>0)) ? 'no' : null;
  },{passive:true});
  md.addEventListener('touchmove',e=>{
    if(mode==='no') return;
    const p=e.touches[0], mx=p.clientX-sx, my=p.clientY-sy;
    if(mode===null){
      if(Math.abs(mx)<8 && Math.abs(my)<8) return;
      mode = (my>0 && Math.abs(my)>Math.abs(mx)*1.2) ? 'drag' : 'no';   // 옆으로 넘기기(사진)·위로 올리기는 그대로 둔다
      if(mode==='drag') md.style.transition='none';
    }
    if(mode!=='drag') return;
    if(e.cancelable) e.preventDefault();
    dy=Math.max(0,my); md.style.transform='translateY('+dy+'px)';
  },{passive:false});
  const end=()=>{
    if(mode!=='drag'){ mode=null; return; }
    mode=null;
    const fast = dy>50 && dy/Math.max(1,Date.now()-t0) > 0.4;
    if(dy>110 || fast){
      md.style.transition='transform .18s ease-in'; md.style.transform='translateY(100%)';
      setTimeout(()=>{ if(ov.classList.contains('on')) history.back(); md.style.transition=''; md.style.transform=''; },180);
    } else reset();
  };
  md.addEventListener('touchend',end); md.addEventListener('touchcancel',end);
}
document.addEventListener('DOMContentLoaded',_sheetSwipeInit); if(document.readyState!=='loading') setTimeout(_sheetSwipeInit,0);

let _toastT=null;
// 조사 고르기(12-25 점검 — '광장이(가)'·'○○(으)로' 같은 어색한 말을 없앰): _josaP('광장','이/가') → '이', _josaP('카페','을/를') → '를', _josaP('서울','으로/로') → '로'
// 앞 = 받침 있을 때, 뒤 = 없을 때. 따옴표·괄호 같은 끝 기호는 건너뛰고 마지막 글자를 본다
function _josaP(word, pair){
  const w=String(word||''), ab=pair.split('/'), a=ab[0], b=ab[1];
  const m=w.match(/[가-힣A-Za-z0-9](?=[^가-힣A-Za-z0-9]*$)/); if(!m) return a;
  const ch=m[0], code=ch.charCodeAt(0); let jong=0;
  if(code>=0xAC00 && code<=0xD7A3) jong=(code-0xAC00)%28;
  else if(/[0-9]/.test(ch)) jong=({'0':21,'1':8,'3':16,'6':1,'7':8,'8':8})[ch]||0;   // 영·일·삼·육·칠·팔
  else jong=/l/i.test(ch)?8:((/[mn]/i.test(ch)||/ng[^A-Za-z]*$/i.test(w))?16:0);   // 영어 이름은 대충(l·m·n·ng로 끝나면 받침)
  if(a==='으로') return (jong && jong!==8)?'으로':'로';   // ㄹ 받침은 '로'
  return jong?a:b;
}
function _josa(word, pair){ return String(word||'')+_josaP(word,pair); }
// 급하게 두 번 누르면 새로 나온 화면의 버튼까지 눌리지 않게, 잠깐 누름을 삼킨다
function _tapShield(ms){ const t=Date.now()+(ms||500), f=e=>{ if(Date.now()>t){ document.removeEventListener('click',f,true); return; } e.stopPropagation(); e.preventDefault(); }; document.addEventListener('click',f,true); }
let _toastAt=0;
function toast(msg, act){   // act = {t:'되돌리기', fn} — 알림 글 오른쪽에 누를 수 있는 글자 하나(5초)
  const el=document.getElementById('toast');
  el.textContent=msg; el.classList.toggle('act',!!act); el.classList.add('on'); _toastAt=Date.now();
  if(act){ const b=document.createElement('button'); b.textContent=act.t; b.onclick=e=>{ e.stopPropagation(); el.classList.remove('on','act'); act.fn(); }; el.appendChild(b); }
  clearTimeout(_toastT);
  _toastT=setTimeout(()=>el.classList.remove('on','act'),act?5000:2600);
}

