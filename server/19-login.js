// 시험용 주소에만 들어가는 로그인 화면(12-28, 로그인·서버 대화). 실제 앱에는 넣지 않는다.
//  순서: 처음 화면(카카오·구글·먼저 둘러볼게요) → 약관 동의 → 닉네임·이름 → 위치 허용 → 홈. 다시 온 사람은 바로 홈.
//  `ready:false`인 방법은 아직 연결 전이라 '연습'으로 넘어간다(물어보고 넘어감). 카카오는 KAKAO_KEY, 구글은 GOOGLE_ID(둘 다 로그인 주소에 원래 보이는 값, 비밀 아님)가 있으면 진짜다.
//  닉네임(a.name) = 글·댓글·프로필 맨 위, 한글·영어·숫자, 중복 안 됨 / 이름(a.real) = 프로필에 들어갔을 때만, 실명이든 활동명이든 자유(12-28 사용자)
//  저장: S 'acct'(지금 로그인) · 'acctSaved'(연습용 — 방법마다 가입해 둔 것) · 'lastLogin'(지난번 방법, 로그아웃해도 남음) · 'guest'(둘러보는 중)
const KAKAO_KEY='1bec22d5400e8ce68bd4c33f64702098', KAKAO_BACK=location.hostname==='pinspotkr.pages.dev'?'https://pinspotkr.pages.dev/test/':'https://100seounghun.github.io/PinSpot/test/', AU_VER='2027-01-01',
  GOOGLE_ID='613852635339-j93ubmoe0ka7tmf746c0ee39q2gialnf.apps.googleusercontent.com';   // 구글이 앱에 준 공개 번호(비밀 아님). 이 방식은 비밀 키를 쓰지 않는다
// AU_VER: 동의받은 약관 판
const AU_ICO={
  kakao:'<svg width="19" height="18" viewBox="0 0 24 22" aria-hidden="true"><path fill="#000" d="M12 1C5.600 1 .5 5 .5 9.900c0 3.200 2.100 6 5.400 7.600l-1.100 4c-.1.4.3.7.7.4l4.700-3.100c.6.1 1.200.1 1.800.1 6.400 0 11.500-4 11.500-9S18.400 1 12 1z"/></svg>',
  google:'<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 32 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>'
};
// 로그인 방법 목록 — 애플은 여기에 한 줄 더하면 된다. style: 'btn'=버튼, 'txt'=아래 작은 글자
const AU_KINDS=[
  {k:'kakao',  name:'카카오', label:'카카오 로그인', style:'btn', ready:!!KAKAO_KEY},
  {k:'google', name:'구글',   label:'Google 계정으로 로그인', style:'btn', ready:!!GOOGLE_ID, hide:()=>/KAKAOTALK|Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent)},   // 카카오톡·인스타그램처럼 다른 앱 안에서 연 화면에서는 구글이 로그인을 막는다
  {k:'email',  name:'이메일', label:'이메일로 시작하기', style:'txt', ready:false, hide:()=>true},   // 12-28 사용자: 로그인은 카카오와 구글만 — 숨겨 둔다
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
  mine:   ['내 명소에 넣을 수 있어요', _auP(_MP_UP+'<path d="M2.6 20H21.4"/>')],
  report: ['신고할 수 있어요', _auP('<path d="M5 21V4M5 4h13l-2.500 4.500L18 13H5"/>')],
  prof:   ['내 글과 체크인이 여기에 모여요', _auP('<circle cx="12" cy="8" r="4"/><path d="M4 20.500c0-4.400 3.600-6.500 8-6.500s8 2.100 8 6.500"/>')],
};
const _auAcct=()=>S.g('acct',null);
// 로그인하지 않고 둘러보기는 없앴다(1-2 사용자 — '우리도 그냥 로그인하라고 하면 되지 않나'). 둘러보면 사람 글이 안 보여 관광 안내 앱처럼 보였다. 점검 도구(주소 ?r=qa)에만 남긴다
const AU_GUEST=/[?&]r=qa(&|$)/.test(location.search);
const _auNeedWel=()=>!_auAcct() && !(AU_GUEST && S.g('guest',0));
{ // 진짜 로그인이 된 방법의 연습 계정은 치우고 처음 화면부터 다시(쓴 글은 그대로). 진짜로 바뀐 뒤 처음 한 번은 '둘러보기' 기억도 지운다
  const a=S.g('acct',null), k=a&&AU_KINDS.find(x=>x.k===a.kind);
  if(a&&a.practice&&(!a.real||!k||k.ready)){ S.s('acct',null); S.s('acctSaved',{}); S.s('guest',0); const me=S.g('me',null); if(me){ me.name='나'; me.pic=null; me.real=''; me.bio=''; S.s('me',me); } }
  if(KAKAO_KEY&&!S.g('auLive',0)){ S.s('guest',0); S.s('auLive',1); } }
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
  wel:()=>`<div class="au-mid">${document.querySelector('#locPrompt .loc-logo').outerHTML.replace(/locPinG/g,'auPinG')}<h2>${S.g('lastLogin','')?'다시 오셨네요':'지금 거기는<br>무슨 일이 있을까요?'}</h2></div>
    <div class="au-foot">${_auBtns(AU_GUEST?'<button type="button" class="au-t gray" onclick="auGuest()">먼저 둘러볼게요</button>':'')}</div>`,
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
  nick:()=>`${_auTop('프로필')}<div class="au-main"><h3>핀스팟에서 쓸<br>닉네임과 이름을 정해 주세요</h3>
    <div class="au-av"><button type="button" class="av l c0" id="auAv" onclick="document.getElementById('auPicIn').click()" aria-label="프로필 사진 고르기"></button><div><button type="button" class="au-t" id="auPicBtn" onclick="document.getElementById('auPicIn').click()"></button><button type="button" class="au-t gray" id="auPicRm" onclick="_auD.pic=null;_auPaint()">빼기</button></div>
    <input type="file" id="auPicIn" accept="image/*" style="display:none" onchange="auPic(event)"></div>
    <div class="au-lb"><label for="auName">닉네임</label><span id="auCnt"></span></div>
    <input class="au-in" id="auName" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="글과 댓글에 보여요" value="${esc(_auD.name||'')}" oninput="_auD.name=this.value;_auNickAsk();_auPaint()" onkeydown="if(event.key==='Enter'&&!event.isComposing){event.preventDefault();document.getElementById('auReal').focus()}">
    <p class="au-msg" id="auMsg"></p>
    <div class="au-lb" style="margin-top:20px"><label for="auReal">이름</label></div>
    <input class="au-in" id="auReal" maxlength="20" autocomplete="off" placeholder="친구가 알아볼 이름" value="${esc(_auD.real||'')}" oninput="_auD.real=this.value;_auPaint()" onkeydown="if(event.key==='Enter'&&!event.isComposing)auNickDone()">
    <p class="au-msg" id="auMsg2"></p></div><div class="au-foot"><button type="button" class="au-ok" id="auOk" onclick="auNickDone()">핀스팟 시작하기</button></div>`,
  inv:()=>`${_auTop('초대')}<div class="au-main"><h3>지금은 초대받은 분만<br>가입할 수 있어요</h3>
    <input class="au-in" id="auInv" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="초대 코드" value="${esc(_auD.inv||'')}" oninput="_auD.inv=this.value;_auPaint()" onkeydown="if(event.key==='Enter')auInvGo()">
    <p class="au-msg" id="auMsg">초대 링크를 받았다면 그 링크를 눌러 다시 들어와 주세요</p></div><div class="au-foot"><button type="button" class="au-ok" id="auOk" onclick="auInvGo()">확인</button></div>`,
  wait:()=>`<div class="au-mid"><h2>로그인하고 있어요</h2></div>`,
};
function _auCur(){ return _auSt.length?_auSt[_auSt.length-1]:(_auNeedWel()?'wel':''); }
function _auRender(){
  const el=document.getElementById('au'), v=_auCur();
  document.body.classList.toggle('au-guest', !_auAcct());
  el.classList.toggle('on',!!v); if(!v){ el.innerHTML=''; return; }
  el.style.zIndex=document.querySelector('.overlay.on')?++_moZ:1001;
  el.innerHTML=AU_VIEW[v](); el.dataset.v=v; _auPaint();
}
function _auPush(v){ _auSt.push(v); pushScreen(()=>{ _auSt.pop(); _auRender(); _auIdle(); }); _auRender(); }
function _auIdle(){ if(!_auSt.length && !_auNeedWel() && _auPend){ const go=_auPend; _auPend=null; go(); } }   // 둘러보던 사람이 카카오에서 돌아와 그만두면 미뤄 둔 앱 시작을 이어서
const _auEmailOk=()=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((_auD.email||'').trim());
const _auAllOk=()=>AU_AGREE.every(([k])=>_auD.agree[k]);
// 닉네임 규칙(12-28 사용자): 한글·영어·숫자 2~20자, 띄어쓰기·특수기호·이모지 없음. 서버(server/sql/001_members.sql)도 같은 규칙으로 한 번 더 본다
const _auN=n=>(n||'').normalize('NFC').trim(), _AU_ADM=/핀스팟|pinspot|운영자|관리자|admin/i;
function _auNickBad(n){ n=_auN(n);
  if(/\s/.test(n)) return '띄어쓰기 없이 적어 주세요';
  if(/[ㄱ-ㅎㅏ-ㅣ]/.test(n)) return 'ㅋㅋ처럼 자음이나 모음만은 쓸 수 없어요';
  if(/[^0-9A-Za-z가-힣]/.test(n)) return '한글, 영어, 숫자만 쓸 수 있어요';
  if(n.length<2) return '두 글자 이상 적어 주세요';
  if(n.length>20) return '스무 글자까지 쓸 수 있어요';
  if(_AU_ADM.test(n)) return '운영자로 헷갈릴 수 있는 닉네임은 쓸 수 없어요';
  return ''; }
// 이름 규칙: 실명이든 활동명이든 1~20자
function _auRealBad(n){ n=_auN(n);
  if(!n) return '이름을 적어 주세요';
  if(n.length>20) return '스무 글자까지 쓸 수 있어요';
  if(/[^\p{L}\p{N} .'·-]/u.test(n) || !/[\p{L}\p{N}]/u.test(n)) return '이름에는 기호나 이모지를 쓸 수 없어요';
  if(_AU_ADM.test(n.replace(/ /g,''))) return '운영자로 헷갈릴 수 있는 이름은 쓸 수 없어요';
  return ''; }
// 닉네임이 비어 있는지: 데모 사람 + (진짜 로그인이면) 서버에 묻는다. _auNk={n,st:'ok'|'taken'|'wait'|'err'}
let _auNk={}, _auNkT=0;
const _auDemoTaken=n=>Object.values(DEMO_PEOPLE).some(d=>d.name.toLowerCase()===_auN(n).toLowerCase());
function _auNickAsk(mine){
  const n=_auN(_auD.name); clearTimeout(_auNkT);
  if(_auNickBad(n)){ _auNk={}; return; }
  if(_auDemoTaken(n)){ _auNk={n,st:'taken'}; return; }
  if(!_auD.live){ _auNk={n,st:'ok'}; return; }
  _auNk={n,st:'wait'};
  _auNkT=setTimeout(async()=>{ let st='err'; try{ const r=await SB().rpc('nick_state',{p_nick:n}); if(!r.error) st=r.data; }catch(e){}
    if(_auNk.n===n){ _auNk.st=st; if(_auCur()==='nick') _auPaint(); } },350);
}
function _auPaint(){
  const v=_auCur(), ok=document.getElementById('auOk'), m=document.getElementById('auMsg'), dim=b=>ok&&ok.classList.toggle('dim',!b);
  if(v==='email') dim(_auEmailOk());
  if(v==='inv') dim(_auInvKey(_auD.inv).length>=6);
  if(v==='code'){ dim((_auD.code||'').length===6); m.className='au-msg'; m.textContent='시험용이라 아직 메일은 안 가요 · 연습 번호 123456'; }
  if(v==='agree'){ document.querySelectorAll('#au .au-ck').forEach(b=>b.setAttribute('aria-checked', String(b.dataset.a==='all'?_auAllOk():!!_auD.agree[b.dataset.a]))); dim(_auAllOk()); }
  if(v==='nick'){
    const raw=_auD.name||'', n=_auN(raw), typing=document.activeElement&&document.activeElement.id==='auName'&&/[ㄱ-ㅎㅏ-ㅣ]$/.test(n), av=document.getElementById('auAv');   // typing: 한글을 치는 도중의 마지막 자음은 아직 틀린 게 아니다
    const bad=_auNickBad(raw), soft=typing&&!_auNickBad(n.slice(0,-1)+'가'), st=_auNk.n===n?_auNk.st:'', rb=_auRealBad(_auD.real), m2=document.getElementById('auMsg2');
    document.getElementById('auCnt').textContent=n.length+'/20';
    if(_auD.pic) av.innerHTML=`<img src="${esc(_auD.pic)}" alt="">`; else av.textContent=n?ini(n):'?';
    document.getElementById('auPicBtn').textContent=_auD.pic?'사진 바꾸기':'사진 넣기'; document.getElementById('auPicRm').style.display=_auD.pic?'':'none';
    const red=n&&(bad&&!soft&&!(n.length<2)||st==='taken');
    m.textContent=!n||soft||(bad&&n.length<2)?'띄어쓰기 없이 한글, 영어, 숫자로 2~20자':bad?bad:st==='taken'?'이미 다른 사람이 쓰고 있어요':st==='wait'?'확인하고 있어요':st==='err'?'인터넷이 불안해서 아직 확인하지 못했어요':'쓸 수 있는 닉네임이에요';
    m.className='au-msg'+(red?' bad':'');
    m2.textContent=_auD.real&&_auN(_auD.real)&&rb?rb:'프로필에 보이고 이름으로도 찾을 수 있어요 · 활동명도 괜찮아요'; m2.className='au-msg'+(_auN(_auD.real)&&rb?' bad':'');
    ok.textContent=_auD.busy?'잠시만요':'핀스팟 시작하기'; dim(!bad&&st!=='taken'&&!rb&&!_auD.busy);
  }
}
// 초대(1-1): 서버의 문이 켜져 있으면 쓸 수 있는 초대 코드가 있어야 가입된다(server/sql/019_invite.sql). 링크 ?inv=코드 로 들어오면 휴대폰에 적어 두었다가 가입할 때 같이 보낸다
const _auInvKey=c=>(c||'').replace(/[^0-9A-Za-z]/g,'').toUpperCase().slice(0,12);
async function _auInvNeed(){ try{ const r=await SB().rpc('invite_state',{p_code:S.g('inv','')||''}); return !r.error && r.data!=='open' && r.data!=='ok'; }catch(e){ return false; } }
async function auInvGo(){
  const c=_auInvKey(_auD.inv); if(_auD.busy) return; if(c.length<6){ _auSay('초대 코드를 적어 주세요'); return; }
  _auD.busy=true; let st='err'; try{ const r=await SB().rpc('invite_state',{p_code:c}); if(!r.error) st=r.data; }catch(e){} _auD.busy=false; if(_auCur()!=='inv') return;
  if(st==='ok'||st==='open'){ S.s('inv',c); _auPush('agree'); return; }
  _auSay({none:'없는 초대 코드예요. 다시 확인해 주세요',old:'끝난 초대예요',full:'이 초대는 자리가 다 찼어요'}[st]||'서버에 연결하지 못했어요. 다시 눌러 주세요');
}
function _auSay(t,id){ const m=document.getElementById(id||'auMsg'); if(m){ m.textContent=t; m.className='au-msg bad'; } }

// ── 누르는 일 ──
async function auPick(k){
  const x=AU_KINDS.find(y=>y.k===k); if(!x || _auBusy) return;
  _auD={kind:k, agree:{}};
  if(k==='email'){ _auPush('email'); return; }
  if(x.ready){ _auGo(k); return; }
  if(!x.ready){ if(!await uiAsk(`아직 ${x.name}${_josaP(x.name,'과/와')} 연결하기 전이에요.\n${x.name}로 로그인한 것처럼 넘어가 볼까요?`,{ok:'연습으로 넘어가기'})) return; }
  _auSigned();
}
function auSendCode(){ if(!_auEmailOk()){ _auSay('이메일 주소를 다시 확인해 주세요'); return; } _auD.code=''; _auPush('code'); }
function auCheckCode(){ if((_auD.code||'').length!==6){ _auSay('숫자 6자리를 적어 주세요'); return; } if(_auD.code!=='123456'){ _auSay('번호가 맞지 않아요. 연습 번호는 123456이에요'); return; } _auSigned(); }
// 로그인됨 → 가입한 적이 있으면 바로 시작, 처음이면 약관·닉네임
async function _auSigned(){
  if(_auD.live){ let r=null; try{ _auD.uid=(await SB().auth.getSession()).data.session.user.id; r=await SB().from('profiles').select('nick,name,bio').maybeSingle(); }catch(e){}
    if(!r||r.error){ toast('서버에 연결하지 못했어요. 다시 눌러 주세요'); return false; }
    if(r.data) _auFinish({kind:_auD.kind,uid:_auD.uid,name:r.data.nick,real:r.data.name,bio:r.data.bio,pic:S.g('acctPic',null)},true); else _auPush(await _auInvNeed()?'inv':'agree');
    return true; }
  const old=S.g('acctSaved',{})[_auD.kind]; if(old) _auFinish(old,true); else _auPush('agree'); return true;
}
function auAgree(k){ if(k==='all'){ const on=!_auAllOk(); AU_AGREE.forEach(([a])=>_auD.agree[a]=on); } else _auD.agree[k]=!_auD.agree[k]; _auPaint(); }
function auAgreeNext(){ if(!_auAllOk()){ toast('필수 항목에 모두 동의해야 시작할 수 있어요'); return; } _auD.agreedAt=Date.now(); _auNickAsk(); _auPush('nick'); }
function auPic(e){ const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return; if(!/^image\//.test(f.type)){ toast('사진만 넣을 수 있어요'); return; } _resizeImg(f,200,u=>{ _auD.pic=u; if(_auCur()==='nick') _auPaint(); }); }
async function auNickDone(){
  if(_auD.busy) return;
  const bad=_auNickBad(_auD.name), rb=_auRealBad(_auD.real), n=_auN(_auD.name), real=_auN(_auD.real);
  if(bad||_auDemoTaken(n)){ _auSay(bad||'이미 다른 사람이 쓰고 있어요'); document.getElementById('auName').focus(); return; }
  if(rb){ _auSay(rb,'auMsg2'); document.getElementById('auReal').focus(); return; }
  const a={kind:_auD.kind, name:n, real, pic:_auD.pic||null, agreedAt:_auD.agreedAt, practice:!_auD.live, uid:_auD.uid};
  if(_auD.live){   // 진짜 가입은 서버가 정한다 — 실패해도 적은 것은 그대로 남는다
    _auD.busy=true; _auPaint(); let st='err';
    try{ const r=await SB().rpc('sign_up',{p_nick:n,p_name:real,p_agreed:AU_AGREE.map(x=>x[0]).filter(k=>_auD.agree[k]),p_ver:AU_VER,p_inv:S.g('inv','')||null}); if(!r.error) st=r.data; else if(/badword/.test(r.error.message||'')) st='badword'; }catch(e){}
    _auD.busy=false; if(st==='taken') _auNk={n,st}; if(_auCur()!=='nick') return; _auPaint();
    if(st==='exists'){ _auSigned(); return; }
    if(st==='ok') S.s('inv',null);
    if(st!=='ok'){ const w={taken:'이미 다른 사람이 쓰고 있어요',bad:'쓸 수 없는 닉네임이에요',agree:'약관 동의를 다시 확인해 주세요',invite:'초대가 끝났거나 자리가 다 찼어요. 초대한 분에게 물어봐 주세요',badword:'쓸 수 없는 말이 들어 있어요. 닉네임과 이름을 고쳐 주세요'}[st]; if(st==='badname') _auSay('쓸 수 없는 이름이에요','auMsg2'); else _auSay(w||'서버에 연결하지 못했어요. 다시 눌러 주세요'); return; }
  }
  _auFinish(a,false);
}
function _auFinish(a, again){
  if(_auBusy) return; _auBusy=true; _tapShield(900);   // [핀스팟 시작하기]를 두 번 누르면 다음 화면의 '위치 직접 고르기'까지 눌렸다
  const sw=_auSwap(a.practice?'p:'+a.kind:a.uid); if(again && !a.practice) a.pic=S.g('acctPic',null);
  if(a.practice){ const all=S.g('acctSaved',{}); all[a.kind]=a; S.s('acctSaved',all); } else S.s('acctPic',a.pic||null);   // 서버로 올리는 일은 server/29-avatar.js
  S.s('lastLogin',a.kind); S.s('guest',0);
  S.s('acct',a); _auSetMe(a); if(sw && ME && LOC){ renderFeed(); try{ updateNtfBadge(); updateMsgBadge(); }catch(e){} }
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
  me.name=a.name; me.pic=a.pic||null; me.real=a.real||''; me.bio=a.bio||''; S.s('me',me); if(ME) ME=me;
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
Object.entries({toggleLike:'like',_bunLike:'like',sendCmt:'cmt',sendDetailCmt:'cmt',postBookmarkTap:'save',festPinmark:'save',popPinmark:'save',toggleSaveRegion:'save',toggleSaveSearchPlace:'save',togglePlaceSave:'save',toggleFollow:'follow',openDMFromProf:'msg',openDM:'msg',onMakeTab:'write',_writeAt:'write',startCheckin:'ck',mpTap:'mine',openReport:'report',openEditProf:'prof'})
  .forEach(([fn,why])=>{ const f=window[fn]; if(typeof f!=='function'){ console.error('로그인 막기: 없는 함수 '+fn); return; }
    window[fn]=function(...a){ const e=a.find(x=>x&&x.stopPropagation); if(!_auAcct()){ if(e) e.stopPropagation(); auNeed(why); return false; } return f.apply(this,a); }; });
{ const f=goTab; window.goTab=function(tab,...r){ if(tab==='post' && auNeed('write')){ setTimeout(()=>{ try{ _postDraftClear(); }catch(e){} },30); return; } return f(tab,...r); }; }   // 장소·축제·빈 화면의 [글쓰기]

// ── 시작: 처음 화면이 떠 있는 동안엔 위치 물어보기·앱 시작을 미룬다 ──
{ const r=reqLoc, b=boot;
  window.reqLoc=()=>{ if(_auNeedWel()||_auSt.length&&!ME){ _auPend=()=>r(); return; } r(); };
  window.boot=()=>{ if(_auNeedWel()||_auSt.length&&!ME){ _auPend=()=>b(); return; } b(); _auRender(); }; }
{ const lp=document.getElementById('locPrompt'), logo=lp.querySelector('.loc-logo').outerHTML;
  lp.querySelectorAll('.loc-logo,h2,p,[onclick="demoLoc()"]').forEach(e=>e.remove());
  lp.insertAdjacentHTML('afterbegin',`<div class="au-mid">${logo}<p class="au-locp">글이나 체크인을 올리기 전에는<br>내 위치가 다른 사람에게 보이지 않아요</p></div>`); }
['s-profile','s-messages'].forEach(id=>document.getElementById(id).insertAdjacentHTML('afterbegin',`<div class="au-cover" id="auc-${id}"></div>`));
function _auCovers(){ [['s-profile','prof'],['s-messages','msg']].forEach(([id,w])=>{ document.getElementById('auc-'+id).innerHTML=`<div class="au-why">${AU_WHY[w][1]}</div><h3>로그인하면<br>${AU_WHY[w][0]}</h3>${_auBtns()}`; }); }
_auCovers();

// ── 데모가 만들어 넣은 '내 기록' 없애기(12-28 사용자: '로그인했는데 내가 안 쓴 게시물이 있다') ──
//  데모(js/10-demo.js)는 내 이름으로 글 9개·체크인 10개·저장·알림을 만들고, 데모 사람 몇 명이 나를 팔로우하고 내가 그들을 팔로우한 것으로 시작한다. 시험용에서는 진짜로 내가 한 것만 남긴다.
//  데모 표시가 있는 것만 지운다 — 내가 직접 쓴 글·체크인·저장은 표시가 없어 그대로다.
Object.values(DEMO_FOLLOWS).forEach(l=>{ const i=l.indexOf('me'); if(i>=0) l.splice(i,1); });
{ const sd=['d1','d2','d3','d6'], fl=S.g('following',null); if(!Array.isArray(fl) || (!S.g('auMine',0) && fl.length===sd.length && sd.every(x=>fl.includes(x)))) S.s('following',[]); S.s('auMine',1); }
function _auNoMine(){
  const cut=(k,bad)=>{ const l=S.g(k,[]), n=l.filter(x=>!bad(x)); if(n.length!==l.length){ k==='posts'?S.setPosts(n):S.s(k,n); return true; } return false; }, me=ME&&ME.id;
  return [cut('posts',p=>p._meDemo), cut('checkins',c=>c._demo&&(!c.uid||c.uid===me)), cut('notifs',x=>x._demo), cut('savedPosts',x=>x._demo), cut('savedPlaces',x=>x._demo)].some(Boolean);
}
{ const f=ensureDemoPosts, g=addDemo; window.ensureDemoPosts=()=>{ f(); _auNoMine(); }; window.addDemo=(...a)=>{ g(...a); if(_auNoMine() && !a[0]){ renderFeed(); renderProfile(); try{ updateNtfBadge(); }catch(e){} } }; }

// ── 한 휴대폰을 여러 사람이 쓸 때: 사람마다 따로(12-28 사용자 '다른 사람이 회원가입했을 때도 비게 보여야지') ──
//  예전엔 로그아웃하고 다른 사람이 가입하면 앞사람의 글·체크인·저장·메시지가 그 사람 것으로 보였다.
//  owner = 지금 이 휴대폰에 펼쳐 둔 사람(없으면 ''), box = 로그아웃한 사람들의 것(그 사람이 다시 로그인하면 그대로 돌아온다). 글은 사진 때문에 'posts'에 둔 채 S.posts·S.visiblePosts에서만 가린다.
//  글과 나머지가 서버로 옮겨 가면 이 묶음은 없앤다.
const _AU_MINE=['demoOff','ptaKeep','helloDay','savedPosts','savedPlaces','myPlaces','savedLists','savedDefCol','savedDefName','following','notifs','dms','dmAllow','dmAuto','blocked','hidePosts','bunLikes','likeTs','favLog','favEvents','closeFriends','recentSearch','recentSearches','vis_account','vis_moment','vis_checkin','acctPic','reports','seenPosts','manualLoc','tcLast','ovLast'];
const _auHid=()=>new Set(Object.values(S.g('box',{})).map(b=>b.id));
{ const vp=S.visiblePosts, sp=S.setPosts, raw=()=>S.g('posts',[]);
  S.posts=()=>{ const h=_auHid(); return h.size?raw().filter(p=>!h.has(p.uid)):raw(); };
  S.visiblePosts=()=>{ const h=_auHid(); return h.size?vp().filter(p=>!h.has(p.uid)):vp(); };
  S.setPosts=p=>{ const h=_auHid(); return sp(h.size?raw().filter(x=>h.has(x.uid)).concat(p.filter(x=>!h.has(x.uid))):p); }; }
function _auSwap(key){   // key: 로그인하는 사람(''=로그아웃)
  const cur=S.g('owner',''), box=S.g('box',{}), me=ME||S.g('me',null); if(cur===key) return false;
  const all=S.g('checkins',[]), mine=me?all.filter(c=>c.uid===me.id):[];
  if(cur && me){ const d={}; _AU_MINE.forEach(k=>{ const v=S.g(k,null); if(v!==null) d[k]=v; }); box[cur]={id:me.id,col:me.col,ck:mine,d}; if(S.s('box',box)===false) return false; }   // 넣어 두지 못했으면(꽉 참) 지우지 않는다
  const b=key?box[key]:null;
  if(cur||b){
    _AU_MINE.forEach(k=>localStorage.removeItem('ps_'+k)); S.s('following',[]);
    let ck=me?all.filter(c=>c.uid!==me.id):all, id='u_'+uid(), col=COLORS[Math.floor(Math.random()*COLORS.length)];
    if(b){ Object.entries(b.d).forEach(([k,v])=>S.s(k,v)); ck=ck.concat(b.ck); id=b.id; col=b.col; delete box[key]; S.s('box',box); }
    S.s('checkins',ck); const m=me||{name:'나'}; m.id=id; m.col=col; S.s('me',m);
    if(ME){ ME=m; _uprofFollowed.clear(); _loadFollowing(); }
  }
  S.s('owner',key); return true;
}

// ── 이름은 프로필에서만 · 프로필 편집 · 설정 ──
//  닉네임이 겹치지 않아 아이디 노릇까지 한다 → 영어 @아이디는 화면 어디에도 없다. 프로필의 체크인 숫자도 뺐다(12-28 사용자)
const _AU_DEMO_REAL={d1:'김민준',d2:'이소연',d3:'박지호',d4:'최수아',d5:'정태양',d6:'한가영',d7:'오세진',d8:'김유나',d9:'이도윤',d10:'박서아',d11:'최민재',d12:'정지아'};
window._handleOf=()=>''; window._handleTxt=()=>'';
{ const f=_pvFillHead; window._pvFillHead=c=>{ f(c); const mine=c.k==='me', nick=mine?ME.name:c.user.uname, real=mine?(_auAcct()?ME.real:''):_AU_DEMO_REAL[c.uid], bio=document.getElementById(c.key+'Bio'); let el=document.getElementById(c.key+'Real'); if(!el&&bio){ bio.insertAdjacentHTML('beforebegin',`<div class="prof-real" id="${c.key}Real"></div>`); el=document.getElementById(c.key+'Real'); } if(el){ const t=real&&real!==nick?real:''; el.textContent=t; el.style.display=t?'':'none'; } }; }
document.head.insertAdjacentHTML('beforeend',`<style>.prof-cnt[onclick*="'checkin'"]{display:none}.prof-real{font-size:13px;font-weight:600;color:var(--text);margin-top:4px}</style>`);
{ const n=document.getElementById('epName'); n.previousElementSibling.textContent='닉네임'; n.placeholder='한글, 영어, 숫자 2~20자';
  n.insertAdjacentHTML('afterend','<div class="field-label" style="margin-top:14px">이름</div><input type="text" class="field-inp" id="epReal" maxlength="20" autocomplete="off" placeholder="친구가 알아볼 이름">'); }
{ const o=openEditProf, s=saveProf; let busy=false;
  window.openEditProf=()=>{ if(auNeed('prof')) return; document.getElementById('epReal').value=ME.real||''; o(); };
  window.saveProf=async()=>{ if(busy) return;
    const el=document.getElementById('epName'), n=_auN(el.value), real=_auN(document.getElementById('epReal').value), bio=document.getElementById('epBio').value.trim(), a=_auAcct();
    const bad=_auNickBad(el.value)||(_auDemoTaken(n)?'이미 다른 사람이 쓰는 닉네임이에요':'')||_auRealBad(real); if(bad){ toast(bad); return; }
    if(!a.practice){ busy=true; let st='err'; try{ const r=await SB().rpc('save_profile',{p_nick:n,p_name:real,p_bio:bio}); if(!r.error) st=r.data; else if(/badword/.test(r.error.message||'')) st='badword'; }catch(e){} busy=false;
      if(st!=='ok'){ toast({taken:'이미 다른 사람이 쓰는 닉네임이에요',bad:'쓸 수 없는 닉네임이에요',badname:'쓸 수 없는 이름이에요',badword:'쓸 수 없는 말이 들어 있어요. 고쳐서 다시 저장해 주세요'}[st]||'서버에 연결하지 못했어요. 다시 눌러 주세요'); return; } }
    el.value=n; ME.real=real; s();
    Object.assign(a,{name:ME.name,real,pic:ME.pic||null,bio:ME.bio||''}); if(a.practice){ const all=S.g('acctSaved',{}); all[a.kind]=a; S.s('acctSaved',all); } else S.s('acctPic',a.pic); S.s('acct',a); }; }
{ const row=[...document.querySelectorAll('#mo-settings .s-row')].find(r=>/로그아웃/.test(r.textContent)); row.id='auSetRow'; row.setAttribute('onclick','auSetTap()');
  document.querySelector('#mo-settings [onclick="deleteAccount()"]').classList.add('au-mine'); document.querySelector('#mo-settings [onclick="openEditProf()"]').classList.add('au-mine');
  const o=openSettingsModal; window.openSettingsModal=()=>{ const a=_auAcct(); row.querySelector('.t').textContent=a?'로그아웃':'로그인'; row.querySelector('.sub').textContent=a?`${AU_KINDS.find(x=>x.k===a.kind).name}로 로그인했어요`:'카카오 · 구글'; o(); if(!a) document.getElementById('setAcctName').textContent='둘러보는 중'; }; }
async function auSetTap(){
  if(!_auAcct()){ _closeOverlaysThen(()=>auNeed('prof')); return; }
  if(!await uiAsk('로그아웃할까요?\n쓴 글과 저장한 것은 그대로 남아요.',{ok:'로그아웃'})) return;
  if(!_auAcct().practice) try{ await SB().auth.signOut({scope:'local'}); }catch(e){}
  _auOut();
}
function _auOut(){
  _auSwap(''); S.s('acct',null); S.s('guest',0); S.s('acctPic',null);
  const me=S.g('me',null); if(me){ me.name='나'; me.pic=null; me.real=''; me.bio=''; S.s('me',me); }
  location.reload();
}
// 이 휴대폰에서 내 것만 비운다 — 같이 쓰던 다른 사람의 것이 있으면 그것은 남긴다
function _auWipe(){ const box=S.g('box',{}), k=S.g('owner',''), id=ME&&ME.id; if(!Object.keys(box).length){ localStorage.clear(); _rcpWipe(); return; }
  S.setPosts(S.posts().filter(p=>p.uid!==id)); _auSwap(''); const b=S.g('box',{}); delete b[k]; S.s('box',b); S.s('acct',null); S.s('guest',0); }
// 계정 삭제: 진짜 계정이면 서버에서 먼저 지우고, 지워진 것을 확인한 뒤에만 이 휴대폰을 비운다
{ const o=deleteAccount; window.deleteAccount=async()=>{ const a=_auAcct(); if(!a||a.practice) return o();
  if(!await uiAsk('정말 계정을 삭제할까요?\n내 글과 정보가 서버에서 지워지고 되돌릴 수 없어요. 신고나 차단을 받은 계정은 알아볼 수 있는 표시만 6개월 남아요.',{ok:'삭제',danger:true})) return;
  let ok=false; try{ ok=await _svWipeFiles() && !(await SB().rpc('delete_me')).error; }catch(e){}   // 사진 창고부터 비운다(server/21-posts.js)
  if(!ok){ toast('서버에 연결하지 못해 아직 지우지 않았어요'); return; }
  try{ await SB().auth.signOut({scope:'local'}); }catch(e){} _auWipe(); S.s('bye',1); toast('계정이 삭제됐어요'); setTimeout(()=>location.reload(),600); }; }

// ── 진짜 로그인 ──
//  카카오: 갔다가 ?code=…&state=… 로 돌아오면 서버 함수가 확인서로 바꿔 준다.
//  구글: 비밀 키 없이 확인서를 바로 받는다 — 주소 뒤 #id_token=…&state=… 로 돌아오므로 읽자마자 주소에서 지운다.
//  state = 내가 보낸 사람이 맞는지, nonce = 그때 받은 확인서가 맞는지(확인서는 한 번만 쓸 수 있다). 둘 다 신분 확인(openid)만 받는다.
let _sb=null; const SB=()=>_sb||(_sb=supabase.createClient(SRV.url,SRV.key,{auth:{detectSessionInUrl:false,persistSession:true,autoRefreshToken:true}}));
const _auIosWeb=()=>/iPhone|iPad|iPod/.test(navigator.userAgent) && !/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp/i.test(navigator.userAgent);
const _auRnd=()=>[...crypto.getRandomValues(new Uint8Array(24))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function _auGo(k){
  _auD.live=true;
  try{ const {data}=await SB().auth.getSession(); if(data.session && (data.session.user.app_metadata||{}).provider===k && await _auSigned()) return; }catch(e){}   // 로그인은 끝냈는데 가입을 마치지 않은 사람
  if(k==='kakao' && _auIosWeb() && !await uiAsk('카카오톡이 열리면 로그인한 뒤,\n화면 맨 위의 작은 [◀ '+(/CriOS/.test(navigator.userAgent)?'Chrome':'Safari')+'] 글자를 눌러\n이 화면으로 돌아와 주세요.',{ok:'카카오톡 열기'})) return;
  // 카카오는 확인 값(nonce)을 state에서 만든다 — 아이폰은 카카오톡에 갔다가 기억이 없는 다른 창으로 돌아올 수 있어서, 주소만으로도 이어 갈 수 있어야 한다(초대 코드도 같이)
  const inv=_auInvKey(S.g('inv','')||''), state=_auRnd()+(k==='kakao'&&inv?'.'+inv:''), nonce=k==='kakao'?state:_auRnd(), h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce)))].map(x=>x.toString(16).padStart(2,'0')).join('');
  S.s('auGo',{k,state,nonce,ts:Date.now()});
  document.body.dataset.augo=1; setTimeout(()=>delete document.body.dataset.augo,8000);   // 넘어가는 순간에 '새 버전 받기'가 화면을 다시 열지 않게(build_test.py)
  if(k==='google'){ location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({response_type:'id_token',client_id:GOOGLE_ID,redirect_uri:KAKAO_BACK,scope:'openid',state,nonce:h,prompt:'select_account'}); return; }
  location.href='https://kauth.kakao.com/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:KAKAO_KEY,redirect_uri:KAKAO_BACK,scope:'openid',state,nonce:h});
}
// 떠난 창의 기억이 없는 창으로 돌아왔을 때(1-2 아이폰 사파리). 남이 보낸 로그인 주소일 수도 있으니 저절로 잇지 않고 꼭 한 번 묻는다
async function _auCont(code,st){
  const m=/^[0-9a-f]{48}(?:\.([A-Z0-9]{6,20}))?$/.exec(st||'');
  if(!code||!m){ uiAsk('로그인이 끝까지 이어지지 않았어요.\n한 번 더 눌러 주세요.',{only:true}); return; }
  if(!await uiAsk('방금 카카오로 로그인하셨나요?\n이어서 로그인할게요.\n\n직접 누른 것이 아니라면 [아니요]를 눌러 주세요.',{ok:'이어서 로그인',no:'아니요'}) || _auAcct()) return;
  if(m[1] && !S.g('inv','')) S.s('inv',m[1]);
  _auBack(code,{k:'kakao',nonce:st,cont:1});
}
async function _auBack(got,go){
  const k=go.k||'kakao', nm=AU_KINDS.find(x=>x.k===k).name;
  _auD={kind:k,agree:{},live:true}; _auSt=['wait']; _auRender();
  const end=t=>{ _auSt=[]; _auRender(); _auIdle(); if(t) toast(t); };
  try{
    let token=got;
    if(k==='kakao'){ const r=await fetch(SRV.url+'/functions/v1/kakao-login'+(go.cont?'?from=cont':''),{method:'POST',headers:{apikey:SRV.key,'Content-Type':'application/json'},body:JSON.stringify({code:got})}), j=await r.json(); if(!r.ok||!j.id_token) throw 0; token=j.id_token; }
    const x=await SB().auth.signInWithIdToken({provider:k,token,nonce:go.nonce}); if(x.error) throw 0;
  }catch(e){ end(nm+' 로그인을 마치지 못했어요. 다시 눌러 주세요'); return; }
  _auSt=[]; if(!await _auSigned()) end();
}
{ const c=_auInvKey(new URLSearchParams(location.search).get('inv')); if(c.length>=6){ S.s('inv',c); history.replaceState(history.state,'',location.pathname); if(!_auAcct()) setTimeout(()=>toast('초대받았어요 · 카카오나 구글로 시작해 주세요'),500); } }   // 초대 링크로 들어옴
{ const q=new URLSearchParams(location.search), f=new URLSearchParams(location.hash.slice(1)), go=S.g('auGo',null);
  const g=f.has('state')&&(f.has('id_token')||f.has('error')), b=g?f:q, st=b.get('state'), got=b.get(g?'id_token':'code');
  if(st && (got||b.has('error'))){ history.replaceState(history.state,'',location.pathname); S.s('auGo',null);   // 주소에 남은 확인 값을 바로 지운다
    if(go && go.state===st && (go.k==='google')===g && Date.now()-go.ts<600000 && !_auAcct()){ if(got) _auBack(got,go); else setTimeout(()=>toast(AU_KINDS.find(x=>x.k===(go.k||'kakao')).name+' 로그인을 그만뒀어요'),300); }
    else if(!_auAcct()) setTimeout(()=>_auCont(g?null:got,st),400);
  } }
// 다시 연 진짜 회원: 서버에서 계정이 없어졌으면 로그아웃(인터넷이 끊긴 것뿐이면 그대로 둔다)
if(_auAcct()&&!S.g('owner','')){ const a=_auAcct(); if(a.practice) S.s('owner','p:'+a.kind); else SB().auth.getSession().then(({data})=>{ if(data.session&&!S.g('owner','')){ a.uid=data.session.user.id; S.s('acct',a); S.s('owner',a.uid); } }).catch(()=>{}); }
if(_auAcct()&&!_auAcct().practice) SB().auth.getUser().then(({error})=>{ if(error && (error.status===401||error.status===403||error.name==='AuthSessionMissingError')) _auOut(); }).catch(()=>{});
_setupKeyboardInset();
_auRender();
// 창 두 개를 나란히 켜 두면 '돌아왔다'는 신호가 안 와서 한쪽이 예전 판에 머물렀다(12-28 16:22 사용자 — 두 계정에서 서로 다른 글이 보였다). 그 창을 누를 때와 5분마다도 새 버전을 확인한다(글 쓰는 중·창이 떠 있으면 _verCheck가 알림만)
{ let last=0; const chk=()=>{ if(document.hidden || Date.now()-last<60000) return; last=Date.now(); _verCheck(); }; window.addEventListener('focus',chk); setInterval(chk,300000); }
// 같은 크롬의 창 두 개는 로그인을 하나만 기억한다 — 한 창에서 다른 계정으로 바꾸면 다른 창도 그 계정으로 다시 연다(안 그러면 앞 계정 화면에서 쓴 글이 새 계정 것으로 섞인다, 12-28)
window.addEventListener('storage',e=>{ if(e.key==='TEST:ps_owner' && e.newValue!==e.oldValue) setTimeout(()=>location.reload(),600); });
