// 시험용 주소에만 들어가는 로그인 화면(12-28, 로그인·서버 대화). 실제 앱에는 넣지 않는다.
//  순서: 처음 화면(카카오·구글·이메일·먼저 둘러볼게요) → 약관 동의 → 닉네임 → 위치 허용 → 홈. 다시 온 사람은 바로 홈.
//  아직 카카오·구글·메일과 연결하기 전이라 `ready:false`인 방법은 '연습'으로 넘어간다(물어보고 넘어감). 연결되면 _auReal에서 진짜 로그인을 부르고 ready를 true로.
//  저장: S 'acct'(지금 로그인) · 'acctSaved'(연습용 — 방법마다 가입해 둔 것) · 'lastLogin'(지난번 방법, 로그아웃해도 남음) · 'guest'(둘러보는 중)
const AU_ICO={
  kakao:'<svg width="19" height="18" viewBox="0 0 24 22" aria-hidden="true"><path fill="#000" d="M12 1C5.600 1 .5 5 .5 9.900c0 3.200 2.100 6 5.400 7.600l-1.100 4c-.1.4.3.7.7.4l4.700-3.100c.6.1 1.200.1 1.800.1 6.400 0 11.500-4 11.500-9S18.400 1 12 1z"/></svg>',
  google:'<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 32 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>'
};
// 로그인 방법 목록 — 애플은 여기에 한 줄 더하면 된다. style: 'btn'=버튼, 'txt'=아래 작은 글자
const AU_KINDS=[
  {k:'kakao',  name:'카카오', label:'카카오 로그인', style:'btn', ready:false},
  {k:'google', name:'구글',   label:'Google 계정으로 로그인', style:'btn', ready:false, hide:()=>/KAKAOTALK/i.test(navigator.userAgent)},   // 카카오톡 안에서는 구글 로그인이 막혀 있다
  {k:'email',  name:'이메일', label:'이메일로 시작하기', style:'txt', ready:false},
];
// 둘러보는 사람이 누르면 로그인 창이 뜨는 일들: [안내 글, 그림]
const _auP=d=>`<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const AU_WHY={
  like:   ['하트를 누를 수 있어요', _auP('<path d="M12 20.500S3 15.200 3 9.200A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 2.200c0 6-9 11.300-9 11.300Z"/>')],
  cmt:    ['댓글을 쓸 수 있어요', _auP('<path d="M12 3.500a8.500 8.500 0 0 1 0 17c-1.300 0-2.500-.3-3.600-.8L4 21l1.400-4.200A8.500 8.500 0 0 1 12 3.500Z"/>')],
  save:   ['저장해 두고 다시 볼 수 있어요', _auP('<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/>')],
  follow: ['팔로우할 수 있어요', _auP('<circle cx="10" cy="8" r="4"/><path d="M2.500 20.500c0-4.200 3.300-6.500 7.500-6.500s7.500 2.300 7.500 6.500M19 6v6M16 9h6"/>')],
  msg:    ['메시지를 주고받을 수 있어요', _auP('<path d="M20 4H4a1 1 0 0 0-1 1v14l4-3.500h13a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1Z"/>')],
  write:  ['글을 올릴 수 있어요', _auP('<path d="M12 5v14M5 12h14"/>')],
  ck:     ['체크인을 남길 수 있어요', _auP('<path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11z"/><path d="M9.300 10.200l1.900 1.900 3.600-3.700"/>')],
  report: ['신고할 수 있어요', _auP('<path d="M5 21V4M5 4h13l-2.500 4.500L18 13H5"/>')],
  prof:   ['내 글과 체크인이 여기에 모여요', _auP('<circle cx="12" cy="8" r="4"/><path d="M4 20.500c0-4.400 3.600-6.500 8-6.500s8 2.100 8 6.500"/>')],
};
const _auAcct=()=>S.g('acct',null);
const _auNeedWel=()=>!_auAcct() && !S.g('guest',0);
let _auSt=[], _auD={agree:{}}, _auPend=null, _auBusy=false;   // _auSt: 쌓인 단계, _auPend: 처음 화면이 끝난 뒤 이어서 할 시작 동작

document.head.insertAdjacentHTML('beforeend',`<style>
#au{position:fixed;top:var(--vvt,0px);bottom:var(--kb,0px);left:max(0px,calc(50vw - 215px));right:max(0px,calc(50vw - 215px));background:#fff;z-index:1001;display:none;flex-direction:column;color:var(--text)}
#au.on{display:flex}
#au button,.au-btns button,.au-cover button{font-family:inherit;cursor:pointer}
.au-mid{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px}
.au-mid h2,#locPrompt h2{font-size:22px;font-weight:800;line-height:1.4}
.au-foot{padding:8px 24px calc(22px + env(safe-area-inset-bottom,0px))}
.au-btns{display:flex;flex-direction:column;align-items:stretch}
.au-b{position:relative;display:flex;align-items:center;justify-content:center;gap:9px;border-radius:12px;font-weight:600;border:none;width:100%}
.au-b.kakao{background:#FEE500;color:rgba(0,0,0,.85);height:56px;font-size:17px}
.au-b.google{background:#fff;color:#1F1F1F;border:1px solid #747775;height:48px;font-size:15px;margin-top:10px}
.au-t{background:none;border:none;color:var(--text);font-size:14px;font-weight:600;min-height:44px;padding:0 14px;margin-top:8px;align-self:center}
.au-t.gray{color:#6B6B73;font-weight:500;margin-top:0}
.au-last{align-self:center;background:#17171A;color:#fff;font-size:12.500px;font-weight:600;padding:6px 11px;border-radius:9px;position:relative;margin:12px 0 9px}
.au-last::after{content:'';position:absolute;left:50%;bottom:-4px;width:8px;height:8px;background:#17171A;transform:translateX(-50%) rotate(45deg)}
.au-last + .au-b,.au-last + .au-t{margin-top:0}
.au-ok{width:100%;height:54px;border:none;border-radius:12px;background:#17171A;color:#fff;font-size:16px;font-weight:700}
.au-ok.dim{background:#D9D9DE}
.au-top{display:flex;align-items:center;gap:2px;padding:calc(6px + env(safe-area-inset-top,0px)) 8px 0;font-size:16px;font-weight:700;flex-shrink:0}
.au-top button{width:44px;height:44px;border:none;background:none;display:flex;align-items:center;justify-content:center;color:inherit}
.au-main{flex:1;min-height:0;overflow-y:auto;padding:14px 24px 16px}
.au-main h3{font-size:23px;font-weight:800;line-height:1.4;margin-bottom:22px}
.au-row{display:flex;align-items:center}
.au-ck{flex:1;display:flex;align-items:center;gap:11px;border:none;background:none;text-align:left;font-size:15px;color:var(--text);min-height:48px;padding:0 14px}
.au-ck i{width:22px;height:22px;border-radius:50%;border:1.600px solid #C9C9CF;flex-shrink:0;display:flex;align-items:center;justify-content:center}
.au-ck i svg{opacity:0}.au-ck[aria-checked=true] i{background:#17171A;border-color:#17171A}.au-ck[aria-checked=true] i svg{opacity:1}
.au-ck small{font-size:13px;color:#8A8A92;margin-left:-5px}
.au-ck.all{background:var(--soft,#F2F2F4);border-radius:12px;font-weight:700;font-size:16px;min-height:56px;width:100%;margin-bottom:8px}
.au-go{width:44px;height:48px;border:none;background:none;color:#9A9AA2;display:flex;align-items:center;justify-content:center}
.au-in{width:100%;border:none;background:var(--soft,#F2F2F4);border-radius:12px;height:54px;padding:0 16px;font-size:17px;font-weight:600;font-family:inherit;color:var(--text);outline:none}
.au-in:focus{box-shadow:inset 0 0 0 1.500px #17171A}
.au-in::placeholder{color:#A6A6AE;font-weight:500}
.au-code{letter-spacing:.35em;text-align:center;font-size:22px}
.au-lb{display:flex;justify-content:space-between;font-size:13px;color:#6B6B73;margin-bottom:8px}
.au-msg{font-size:13px;color:#6B6B73;margin-top:9px;line-height:1.5}.au-msg.bad{color:#D92D20}
.au-av{display:flex;flex-direction:column;align-items:center;margin-bottom:18px}
.au-av .av{width:84px!important;height:84px!important;font-size:32px!important;border:none;padding:0;overflow:hidden}
.au-av .av img{width:100%;height:100%;object-fit:cover}
.au-av div{display:flex}.au-av .au-t{margin:2px 0 0;font-size:13px}
#mo-au .m-body{padding:14px 24px calc(18px + env(safe-area-inset-bottom,0px));text-align:center}
.au-why{color:var(--text);display:flex;justify-content:center;margin:4px 0 12px}
#mo-au h3{font-size:19px;font-weight:800;line-height:1.4;margin-bottom:20px}
.au-cover{display:none;min-height:calc(100% - 70px);flex-direction:column;justify-content:center;text-align:center;padding:24px 24px 90px;background:#fff}
.au-cover h3{font-size:20px;font-weight:800;line-height:1.4;margin-bottom:26px}
body.au-guest #s-profile>:not(.au-cover),body.au-guest #s-messages>:not(.au-cover){display:none!important}
body.au-guest .au-cover{display:flex}
body.au-guest #tb-messages .ti>span,body.au-guest .au-mine{display:none!important}
body:has(#au.on) #toast,body:not(:has(#tbar.on)) #toast{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 62px)}   /* 아래 큰 버튼을 가리지 않게 */
#locPrompt{justify-content:flex-end;padding:0 24px calc(22px + env(safe-area-inset-bottom,0px))}
#locPrompt .au-mid{width:100%}#locPrompt .au-mid h2{margin:0}
</style>`);

document.getElementById('app').insertAdjacentHTML('beforeend','<div id="au" role="dialog" aria-label="로그인"></div>');
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="mo-au" onclick="if(event.target===this)history.back()"><div class="modal"><div class="m-handle"></div><div class="m-body" id="auSheet"></div></div></div>`);

// ── 로그인 버튼 묶음(처음 화면·로그인 창·프로필/메시지 탭이 모두 같은 것) ──
function _auBtns(end){
  const last=S.g('lastLogin','');
  return `<div class="au-btns">${AU_KINDS.filter(x=>!(x.hide&&x.hide())).map(x=>
    (last===x.k?'<span class="au-last">지난번에 로그인했어요</span>':'')+
    `<button type="button" class="${x.style==='btn'?'au-b '+x.k:'au-t'}" data-k="${x.k}" onclick="auPick('${x.k}')">${AU_ICO[x.k]||''}<span>${x.label}</span></button>`).join('')}${end||''}</div>`;
}
const _auCkSvg='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
const AU_AGREE=[['age','만 14세 이상이에요'],['terms','이용약관'],['privacy','개인정보 처리방침'],['location','위치기반서비스 이용약관']];
const _auTop=t=>`<div class="au-top"><button type="button" onclick="history.back()" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>${t}</div>`;
const AU_VIEW={
  wel:()=>`<div class="au-mid">${document.querySelector('#locPrompt .loc-logo').outerHTML.replace(/locPinG/g,'auPinG')}<h2>${S.g('lastLogin','')?'다시 오셨네요':'지금 내 주변에서<br>무슨 일이 있는지 보여 드려요'}</h2></div>
    <div class="au-foot">${_auBtns('<button type="button" class="au-t gray" onclick="auGuest()">먼저 둘러볼게요</button>')}</div>`,
  email:()=>`${_auTop('이메일')}<div class="au-main"><h3>이메일로<br>인증번호를 보내 드려요</h3>
    <input class="au-in" id="auEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" placeholder="이메일 주소" value="${esc(_auD.email||'')}" oninput="_auD.email=this.value;_auPaint()" onkeydown="if(event.key==='Enter')auSendCode()">
    <p class="au-msg" id="auMsg">비밀번호는 만들지 않아도 돼요</p></div><div class="au-foot"><button type="button" class="au-ok" id="auOk" onclick="auSendCode()">인증번호 받기</button></div>`,
  code:()=>`${_auTop('인증번호')}<div class="au-main"><h3>메일로 받은<br>숫자 6자리를 적어 주세요</h3>
    <input class="au-in au-code" id="auCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" value="${esc(_auD.code||'')}" oninput="this.value=this.value.replace(/\\D/g,'');_auD.code=this.value;_auPaint()" onkeydown="if(event.key==='Enter')auCheckCode()">
    <p class="au-msg" id="auMsg"></p></div><div class="au-foot"><button type="button" class="au-ok" id="auOk" onclick="auCheckCode()">확인</button></div>`,
  agree:()=>`${_auTop('약관 동의')}<div class="au-main"><h3>시작하기 전에<br>확인해 주세요</h3>
    <button type="button" class="au-ck all" role="checkbox" data-a="all" onclick="auAgree('all')"><i>${_auCkSvg}</i>모두 동의해요</button>
    ${AU_AGREE.map(([k,t])=>`<div class="au-row"><button type="button" class="au-ck" role="checkbox" data-a="${k}" onclick="auAgree('${k}')"><i>${_auCkSvg}</i>${t}<small>(필수)</small></button>${k==='age'?'':`<button type="button" class="au-go" onclick="openLegal('${k}')" aria-label="${t} 보기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>`}</div>`).join('')}
    </div><div class="au-foot"><button type="button" class="au-ok" id="auOk" onclick="auAgreeNext()">다음</button></div>`,
  nick:()=>`${_auTop('닉네임')}<div class="au-main"><h3>핀스팟에서 쓸<br>이름을 정해 주세요</h3>
    <div class="au-av"><button type="button" class="av l c0" id="auAv" onclick="document.getElementById('auPicIn').click()" aria-label="프로필 사진 고르기"></button><div><button type="button" class="au-t" id="auPicBtn" onclick="document.getElementById('auPicIn').click()"></button><button type="button" class="au-t gray" id="auPicRm" onclick="_auD.pic=null;_auPaint()">빼기</button></div>
    <input type="file" id="auPicIn" accept="image/*" style="display:none" onchange="auPic(event)"></div>
    <div class="au-lb"><span>2~20자</span><span id="auCnt"></span></div>
    <input class="au-in" id="auName" maxlength="20" autocomplete="off" placeholder="닉네임" value="${esc(_auD.name||'')}" oninput="_auD.name=this.value;_auPaint()" onkeydown="if(event.key==='Enter'&&!event.isComposing)auNickDone()">
    <p class="au-msg" id="auMsg"></p></div><div class="au-foot"><button type="button" class="au-ok" id="auOk" onclick="auNickDone()">핀스팟 시작하기</button></div>`,
};
function _auCur(){ return _auSt.length?_auSt[_auSt.length-1]:(_auNeedWel()?'wel':''); }
function _auRender(){
  const el=document.getElementById('au'), v=_auCur();
  document.body.classList.toggle('au-guest', !_auAcct());
  el.classList.toggle('on',!!v); if(!v){ el.innerHTML=''; return; }
  el.style.zIndex=document.querySelector('.overlay.on')?++_moZ:1001;
  el.innerHTML=AU_VIEW[v](); el.dataset.v=v; _auPaint();
}
function _auPush(v){ _auSt.push(v); pushScreen(()=>{ _auSt.pop(); _auRender(); }); _auRender(); }
const _auEmailOk=()=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((_auD.email||'').trim());
const _auAllOk=()=>AU_AGREE.every(([k])=>_auD.agree[k]);
// 이름 규칙: 2~20자, 운영자로 헷갈릴 이름은 못 씀
function _auNameBad(n){ n=(n||'').trim();
  if(n.length<2) return '두 글자 이상 적어 주세요';
  if(n.length>20) return '스무 글자까지 쓸 수 있어요';
  if(/핀스팟|pinspot|운영자|관리자/i.test(n.replace(/\s/g,''))) return '운영자로 헷갈릴 수 있는 이름은 쓸 수 없어요';
  return ''; }
function _auHandleBad(h){
  if(!/^[a-z0-9_]{3,20}$/.test(h)) return '아이디는 영어 소문자·숫자·_ 로 3~20자예요';
  if(/pinspot|admin/.test(h)) return '운영자로 헷갈릴 수 있는 아이디는 쓸 수 없어요';
  if(Object.keys(DEMO_PEOPLE).some(k=>DEMO_PEOPLE[k].h===h)) return '이미 다른 사람이 쓰는 아이디예요';
  return ''; }
function _auNewHandle(){ let h; do{ h='pin_'+Math.random().toString(36).slice(2,8).padEnd(6,'0'); }while(_auHandleBad(h)); return h; }
function _auPaint(){
  const v=_auCur(), ok=document.getElementById('auOk'), m=document.getElementById('auMsg'), dim=b=>ok&&ok.classList.toggle('dim',!b);
  if(v==='email') dim(_auEmailOk());
  if(v==='code'){ dim((_auD.code||'').length===6); m.className='au-msg'; m.textContent='시험용이라 아직 메일은 안 가요 · 연습 번호 123456'; }
  if(v==='agree'){ document.querySelectorAll('#au .au-ck').forEach(b=>b.setAttribute('aria-checked', String(b.dataset.a==='all'?_auAllOk():!!_auD.agree[b.dataset.a]))); dim(_auAllOk()); }
  if(v==='nick'){
    const n=(_auD.name||'').trim(), bad=_auNameBad(n), av=document.getElementById('auAv');
    document.getElementById('auCnt').textContent=n.length+'/20';
    if(_auD.pic) av.innerHTML=`<img src="${_auD.pic}" alt="">`; else av.textContent=n?ini(n):'?';
    document.getElementById('auPicBtn').textContent=_auD.pic?'사진 바꾸기':'사진 넣기'; document.getElementById('auPicRm').style.display=_auD.pic?'':'none';
    m.textContent=!n?'나중에 프로필 편집에서 바꿀 수 있어요':(bad||'쓸 수 있는 이름이에요 · 나중에 바꿀 수 있어요'); m.className='au-msg'+(n&&bad?' bad':''); dim(!bad);
  }
}
function _auSay(t){ const m=document.getElementById('auMsg'); if(m){ m.textContent=t; m.className='au-msg bad'; } }

// ── 누르는 일 ──
async function auPick(k){
  const x=AU_KINDS.find(y=>y.k===k); if(!x || _auBusy) return;
  _auD={kind:k, agree:{}};
  if(k==='email'){ _auPush('email'); return; }
  if(!x.ready){ if(!await uiAsk(`아직 ${x.name}${_josaP(x.name,'과/와')} 연결하기 전이에요.\n${x.name}로 로그인한 것처럼 넘어가 볼까요?`,{ok:'연습으로 넘어가기'})) return; }
  _auSigned();
}
function auSendCode(){ if(!_auEmailOk()){ _auSay('이메일 주소를 다시 확인해 주세요'); return; } _auD.code=''; _auPush('code'); }
function auCheckCode(){ if((_auD.code||'').length!==6){ _auSay('숫자 6자리를 적어 주세요'); return; } if(_auD.code!=='123456'){ _auSay('번호가 맞지 않아요. 연습 번호는 123456이에요'); return; } _auSigned(); }
// 로그인됨 → 가입한 적이 있으면 바로 시작, 처음이면 약관·닉네임
function _auSigned(){ const old=S.g('acctSaved',{})[_auD.kind]; if(old) _auFinish(old,true); else _auPush('agree'); }
function auAgree(k){ if(k==='all'){ const on=!_auAllOk(); AU_AGREE.forEach(([a])=>_auD.agree[a]=on); } else _auD.agree[k]=!_auD.agree[k]; _auPaint(); }
function auAgreeNext(){ if(!_auAllOk()){ toast('필수 항목에 모두 동의해야 시작할 수 있어요'); return; } _auD.agreedAt=Date.now(); _auPush('nick'); }
function auPic(e){ const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return; if(!/^image\//.test(f.type)){ toast('사진만 넣을 수 있어요'); return; } _resizeImg(f,200,u=>{ _auD.pic=u; if(_auCur()==='nick') _auPaint(); }); }
function auNickDone(){ const bad=_auNameBad(_auD.name); if(bad){ _auSay(bad); return; } _auFinish({kind:_auD.kind, name:_auD.name.trim(), handle:_auNewHandle(), pic:_auD.pic||null, agreedAt:_auD.agreedAt, practice:true}, false); }
function _auFinish(a, again){
  if(_auBusy) return; _auBusy=true;
  const all=S.g('acctSaved',{}); all[a.kind]=a; S.s('acctSaved',all); S.s('acct',a); S.s('lastLogin',a.kind); S.s('guest',0);
  _auSetMe(a);
  // 쌓인 단계와 로그인 창을 뒤로가기 기록까지 함께 걷는다 → 보던 화면 그대로
  let n=_auSt.length; _backStack.length-=n; _auSt=[];
  if(document.getElementById('mo-au').classList.contains('on')){ closeM('au'); if(_backStack.length && _backStack[_backStack.length-1].id==='au'){ _backStack.pop(); n++; } }
  _histDrop(n,()=>{ _auBusy=false; _auRender(); const go=_auPend; _auPend=null; if(go) go();
    if(LOC && ME){ if(CURTAB==='profile'){ setProfMode('posts'); goTab('profile',false); } if(CURTAB==='messages') renderMessages(); }
    toast(again?`${a.name}님, 다시 만나서 반가워요`:`${a.name}님, 반가워요`); });
}
// 앱이 쓰는 내 정보(ME)에 이름·사진·아이디를 넣고, 화면에 있는 내 글·댓글의 이름도 맞춘다
function _auSetMe(a){
  const me=ME||S.g('me',null)||{id:'u_'+uid(), col:COLORS[Math.floor(Math.random()*COLORS.length)]};
  me.name=a.name; me.pic=a.pic||null; me.handle=a.handle||''; me.bio=a.bio||''; S.s('me',me); if(ME) ME=me;
  const ps=S.posts(); let ch=false; ps.forEach(p=>{ if(p.uid===me.id&&p.uname!==a.name){ p.uname=a.name; ch=true; } (p.cmts||[]).forEach(c=>{ if(c.uid===me.id&&c.uname!==a.name){ c.uname=a.name; ch=true; } }); }); if(ch) S.setPosts(ps);
  if(!ME || !LOC) return;
  ps.filter(p=>p.uid===me.id).forEach(p=>document.querySelectorAll('[id="pc-'+p.id+'"]').forEach(c=>{ const nm=c.querySelector('.pc-nm'); if(nm) nm.textContent=a.name; const av=c.querySelector('.av'); if(av) av.outerHTML=avHtml(me.id,a.name,me.col,'m'); }));
  renderProfile();
}
function auGuest(){ S.s('guest',1); _auRender(); const go=_auPend; _auPend=null; if(go) go(); }

// ── 둘러보는 사람: 로그인해야 하는 일을 누르면 아래에서 로그인 창 ──
function auNeed(why){
  if(_auAcct()) return false;
  if(document.getElementById('mo-au').classList.contains('on')) return true;
  const w=AU_WHY[why]||AU_WHY.like;
  document.getElementById('auSheet').innerHTML=`<div class="au-why">${w[1]}</div><h3>로그인하면<br>${w[0]}</h3>${_auBtns('<button type="button" class="au-t gray" onclick="history.back()">계속 둘러볼게요</button>')}`;
  openM('au'); return true;
}
Object.entries({toggleLike:'like',_bunLike:'like',sendCmt:'cmt',sendDetailCmt:'cmt',postBookmarkTap:'save',festPinmark:'save',popPinmark:'save',toggleSaveRegion:'save',toggleSaveSearchPlace:'save',togglePlaceSave:'save',toggleFollow:'follow',openDMFromProf:'msg',openDM:'msg',onMakeTab:'write',startCheckin:'ck',openReport:'report',openEditProf:'prof'})
  .forEach(([fn,why])=>{ const f=window[fn]; if(typeof f!=='function'){ console.error('로그인 막기: 없는 함수 '+fn); return; }
    window[fn]=function(...a){ const e=a.find(x=>x&&x.stopPropagation); if(!_auAcct()){ if(e) e.stopPropagation(); auNeed(why); return false; } return f.apply(this,a); }; });
{ const f=goTab; window.goTab=function(tab,...r){ if(tab==='post' && auNeed('write')){ setTimeout(()=>{ try{ _postDraftClear(); }catch(e){} },30); return; } return f(tab,...r); }; }   // 장소·축제·빈 화면의 [글쓰기]

// ── 시작: 처음 화면이 떠 있는 동안엔 위치 물어보기·앱 시작을 미룬다 ──
{ const r=reqLoc, b=boot;
  window.reqLoc=()=>{ if(_auNeedWel()||_auSt.length&&!ME){ _auPend=()=>r(); return; } r(); };
  window.boot=()=>{ if(_auNeedWel()||_auSt.length&&!ME){ _auPend=()=>b(); return; } b(); _auRender(); }; }
{ const lp=document.getElementById('locPrompt'), logo=lp.querySelector('.loc-logo').outerHTML;
  lp.querySelectorAll('.loc-logo,h2,p,[onclick="demoLoc()"]').forEach(e=>e.remove());
  lp.insertAdjacentHTML('afterbegin',`<div class="au-mid">${logo}<h2>내 위치를 켜면<br>주변 글부터 보여 줘요</h2></div>`); }
['s-profile','s-messages'].forEach(id=>document.getElementById(id).insertAdjacentHTML('afterbegin',`<div class="au-cover" id="auc-${id}"></div>`));
function _auCovers(){ [['s-profile','prof'],['s-messages','msg']].forEach(([id,w])=>{ document.getElementById('auc-'+id).innerHTML=`<div class="au-why">${AU_WHY[w][1]}</div><h3>로그인하면<br>${AU_WHY[w][0]}</h3>${_auBtns()}`; }); }
_auCovers();

// ── 아이디(@) · 프로필 편집 · 설정 ──
{ const h=_handleOf; window._handleOf=u=>(ME&&u===ME.id&&ME.handle)||h(u); window._handleTxt=u=>{ if(ME&&u===ME.id) return ME.handle&&_auAcct()?'@'+ME.handle:''; const x=_handleOf(u); return x?'@'+x:''; }; }
document.getElementById('epName').insertAdjacentHTML('afterend','<div class="field-label" style="margin-top:14px">아이디</div><input type="text" class="field-inp" id="epHandle" maxlength="20" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="영어 소문자·숫자·_ 3~20자">');
{ const o=openEditProf, s=saveProf;
  window.openEditProf=()=>{ if(auNeed('prof')) return; document.getElementById('epHandle').value=ME.handle||''; o(); };
  window.saveProf=()=>{ const n=document.getElementById('epName').value, h=document.getElementById('epHandle').value.trim().replace(/^@/,'').toLowerCase(), bad=_auNameBad(n)||_auHandleBad(h);
    if(bad){ toast(bad); return; } ME.handle=h; s();
    const a=Object.assign(_auAcct(),{name:ME.name,handle:h,pic:ME.pic||null,bio:ME.bio||''}), all=S.g('acctSaved',{}); all[a.kind]=a; S.s('acctSaved',all); S.s('acct',a); }; }
{ const row=[...document.querySelectorAll('#mo-settings .s-row')].find(r=>/로그아웃/.test(r.textContent)); row.id='auSetRow'; row.setAttribute('onclick','auSetTap()');
  document.querySelector('#mo-settings [onclick="deleteAccount()"]').classList.add('au-mine'); document.querySelector('#mo-settings [onclick="openEditProf()"]').classList.add('au-mine');
  const o=openSettingsModal; window.openSettingsModal=()=>{ const a=_auAcct(); row.querySelector('.t').textContent=a?'로그아웃':'로그인'; row.querySelector('.sub').textContent=a?`${AU_KINDS.find(x=>x.k===a.kind).name}로 로그인했어요`:'카카오 · 구글 · 이메일'; o(); if(!a) document.getElementById('setAcctName').textContent='둘러보는 중'; }; }
async function auSetTap(){
  if(!_auAcct()){ _closeOverlaysThen(()=>auNeed('prof')); return; }
  if(!await uiAsk('로그아웃할까요?\n쓴 글과 저장한 것은 그대로 남아요.',{ok:'로그아웃'})) return;
  S.s('acct',null); S.s('guest',0);
  const me=S.g('me',null); if(me){ me.name='나'; me.pic=null; me.handle=''; me.bio=''; S.s('me',me); }
  location.reload();
}
_setupKeyboardInset();
_auRender();
