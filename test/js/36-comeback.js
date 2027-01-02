// 다시 오는 길(1-2, 사용자 '응 차례대로 다 해줘') — 시험용 주소에만 들어간다.
//  ① 카카오톡 안에서 열면 로그인이 카카오톡 브라우저에만 남아서, 다음 날 크롬·사파리로 열면 로그아웃된 것처럼 보인다 → 로그인하기 전에 휴대폰 브라우저로 옮겨 준다(초대 코드도 같이).
//  ② 처음 가입을 마치면 홈 화면에 아이콘을 둘지 한 번만 묻는다. 나중에는 설정 › 앱/웹사이트 권한 › 홈 화면에 추가.
//  ③ 한 번 받은 글 사진은 휴대폰에 두고 다시 받지 않는다(server/pwa/sw.js) — 서버 사진 주소가 6시간마다 바뀌어 같은 사진을 하루에도 몇 번씩 새로 받았다.
const _cbKakao=()=>/KAKAOTALK/i.test(navigator.userAgent), _cbIn=()=>/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|; wv\)/i.test(navigator.userAgent), _cbIos=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const _cbApp=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true, _cbPhone=()=>_cbIos()||/Android/.test(navigator.userAgent);
function cbOut(){ const u=new URL(location.pathname,location.origin), q=new URLSearchParams(location.search), c=S.g('inv',null); ['post','festival','place','ll','legal'].forEach(k=>{ if(q.has(k)) u.searchParams.set(k,q.get(k)); }); if(c) u.searchParams.set('inv',c);
  location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(u.href); }
document.head.insertAdjacentHTML('beforeend','<style>.cb-box{margin-bottom:14px;text-align:center}.cb-box p{font-size:13.5px;line-height:1.5;color:#55555D;margin:0 0 10px}.cb-box button{width:100%;min-height:52px;border:none;border-radius:12px;background:#17171A;color:#fff;font:inherit;font-size:16px;font-weight:700}.cb-box+.au-btns{opacity:1}</style>');
{ const f=AU_VIEW.wel; AU_VIEW.wel=()=>_cbKakao()?f().replace('<div class="au-foot">','<div class="au-foot"><div class="cb-box"><p>지금은 카카오톡 안에서 열려 있어요.<br>휴대폰 브라우저로 열면 다음에도 로그인된 채로 열려요.</p><button type="button" onclick="cbOut()">휴대폰 브라우저로 열기</button></div>'):f(); if(_cbKakao()&&_auCur()==='wel') _auRender(); }   // 첫 화면은 이 파일보다 먼저 그려졌다

// ── 홈 화면에 추가 ──
let _cbAsk=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); _cbAsk=e; }); window.addEventListener('appinstalled',()=>{ _cbAsk=null; S.s('cbDone',1); _cbRow(); });
async function cbAdd(){
  if(_cbKakao()){ if(await uiAsk('카카오톡 안에서는 홈 화면에 둘 수 없어요.\n휴대폰 브라우저로 열까요?',{ok:'열기'})) cbOut(); return; }
  if(_cbAsk){ const e=_cbAsk; _cbAsk=null; try{ await e.prompt(); const r=await e.userChoice; if(r&&r.outcome==='accepted') S.s('cbDone',1); }catch(x){} return; }
  await uiAsk(_cbIn()?'다른 앱 안에서는 홈 화면에 둘 수 없어요.\n크롬이나 사파리에서 핀스팟을 열어 주세요.':_cbIos()?'브라우저의 공유 버튼(네모에서 위로 나가는 화살표)을 누르고, 목록을 내려 [홈 화면에 추가]를 눌러 주세요.\n아이콘으로 처음 열 때 로그인을 한 번 더 할 수 있어요.':_cbPhone()?'브라우저의 메뉴(점 세 개나 줄 세 개)를 누르고 [홈 화면에 추가]를 눌러 주세요.':'휴대폰에서 핀스팟을 열면 홈 화면에 둘 수 있어요.',{only:true}); }
function _cbRow(){ const r=document.getElementById('cbRow'); if(r) r.style.display=_cbApp()?'none':''; }
document.querySelector('#mo-settings [onclick="requestNotifPermission()"]').insertAdjacentHTML('afterend','<div class="s-row" id="cbRow" onclick="cbAdd()"><div class="s-ico" style="background:var(--primary-l)">📲</div><div class="s-txt"><div class="t">홈 화면에 추가</div><div class="sub">아이콘을 눌러 바로 열어요</div></div><span class="s-arr">›</span></div>');
_cbRow(); try{ _lineIcons(document.getElementById('cbRow').parentNode); }catch(e){}
{ const f=_auFinish; window._auFinish=(a,again)=>{ const r=f(a,again); if(again||a.practice||_cbApp()||!_cbPhone()||_cbIn()||S.g('cbDone',0)) return r;
  let n=0; const t=setInterval(async()=>{ const lp=document.getElementById('locPrompt'), ok=ME&&LOC&&lp.style.display==='none'&&CURTAB==='home'&&!_backStack.length&&!document.querySelector('.overlay.on,.ui-ask,#guidePg.on');
    if(!ok){ if(++n>240) clearInterval(t); return; } clearInterval(t); if(S.g('cbDone',0)) return; S.s('cbDone',1);   // 한 번만 묻는다
    if(await uiAsk('홈 화면에 핀스팟을 둘까요?\n내일도 아이콘만 누르면 열려요.',{ok:'추가하기',no:'나중에'})) cbAdd(); },1500);
  return r; }; }

// ── 받은 사진은 휴대폰에 두기 ──
if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
const _cbWipe=()=>{ try{ return caches.delete('ps-pics'); }catch(e){} };   // 로그아웃·탈퇴하면 다음 사람에게 남지 않게 지운다
{ const f=_auOut; window._auOut=async()=>{ await Promise.race([_cbWipe(),new Promise(r=>setTimeout(r,800))]); f(); }; const g=_auWipe; window._auWipe=()=>{ _cbWipe(); g(); }; }
