// 핀스팟 사용법(1-2, 로그인·서버 대화 — 사용자 '기능 소개 몇 장', 지인 '설명이 더 있어야 할 것 같다') — 시험용 주소에만 들어간다.
//  · 처음 가입을 마친 바로 다음 한 번만(위치 켜는 화면보다 먼저). 이미 가입한 사람은 설정 › 핀스팟 사용법에서 본다.
//  · 두 장: ① 올리는 것 셋(핀·모먼트·체크인) ② 모아 두는 것 셋(핀마크·북마크·내 명소). 기능이 바뀌면 이 글도 같이 고친다 — 앱이 안 하는 일을 적지 말 것.
const _GD_PIN=k=>{ const s=_pinShape(k,{}); return `<svg viewBox="0 0 26 34" width="38" height="50" aria-hidden="true">${s.body}${s.icon||''}</svg>`; };
const _GD=[
  {h:'핀스팟은<br>이렇게 써요',b:'다음',l:[
    [()=>_GD_PIN('pin'),'핀','좋았던 곳을 남겨요.<br>계속 남아 있어요'],
    [()=>_GD_PIN('moment'),'모먼트','지금 여기 모습을 올려요.<br>24시간 뒤 사라져요'],
    [()=>_GD_PIN('checkin'),'체크인','다녀온 곳을 기록해요.<br>누가 언제부터 볼지 내가 골라요']]},
  {h:'마음에 든 곳은<br>이렇게 모아요',b:'시작하기',l:[
    [()=>_GD_PIN('saved'),'핀마크','가고 싶은 장소를 저장해요.<br>목록을 만들어 색으로 나눠요'],
    [()=>IC_BM.replace('class="ic ic-bm"','width="34" height="34" fill="#17171A"'),'북마크','다시 보고 싶은 글을 저장해요.<br>프로필의 저장 칸에 모여요'],
    [()=>_GD_PIN('spot'),'내 명소','다녀온 곳 중에 추천하는 곳이에요.<br>내 프로필에 모아 보여 줘요']]}];
let _gdAt=0, _gdN=0;   // 지금 장, 쌓아 둔 뒤로가기 수(설정에서 열었을 때만)
document.head.insertAdjacentHTML('beforeend',`<style>
#guidePg{position:fixed;inset:0;background:#fff;color:#17171A;display:none;flex-direction:column;z-index:1002}#guidePg.on{display:flex}body:has(#guidePg.on) #toast{visibility:hidden}
#guidePg .gd-top{height:calc(52px + env(safe-area-inset-top,0px));padding:env(safe-area-inset-top,0px) 8px 0;display:flex;align-items:center;flex:none}#guidePg .gd-top button{width:44px;height:44px;border:0;background:none;display:flex;align-items:center;justify-content:center;color:inherit}
#guidePg .gd-main{flex:1;min-height:0;overflow-y:auto;padding:8px 24px 16px}#guidePg h3{font-size:23px;font-weight:800;line-height:1.4;margin:0 0 36px}
#guidePg .gd-row{display:flex;gap:18px;align-items:center;margin-bottom:32px}#guidePg .gd-ic{width:38px;flex:none;display:flex;justify-content:center}#guidePg b{display:block;font-size:18px;font-weight:800;margin-bottom:4px}#guidePg p{margin:0;font-size:15px;line-height:1.5;color:#55555D}
#guidePg .gd-dots{display:flex;gap:6px;justify-content:center;padding:6px 0 14px;flex:none}#guidePg .gd-dots i{width:6px;height:6px;border-radius:50%;background:#D9D9DE}#guidePg .gd-dots i.on{background:#17171A}
@media(max-height:640px){#guidePg h3{margin-bottom:22px}#guidePg .gd-row{margin-bottom:20px}}</style>`);
document.body.insertAdjacentHTML('beforeend','<div id="guidePg" role="dialog" aria-label="핀스팟 사용법"></div>');
function _gdRender(){ const el=document.getElementById('guidePg'), g=_GD[_gdAt]; if(!g){ el.classList.remove('on'); el.innerHTML=''; return; }
  el.innerHTML=`<div class="gd-top">${_gdAt||_gdN?'<button type="button" onclick="gdBack()" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>':''}</div>
    <div class="gd-main"><h3>${g.h}</h3>${g.l.map(([i,t,x])=>`<div class="gd-row"><span class="gd-ic">${i()}</span><div><b>${t}</b><p>${x}</p></div></div>`).join('')}</div>
    <div class="gd-dots" aria-hidden="true">${_GD.map((_,i)=>`<i class="${i===_gdAt?'on':''}"></i>`).join('')}</div>
    <div class="au-foot"><button type="button" class="au-ok" onclick="gdNext()">${_gdN&&_gdAt===_GD.length-1?'닫기':g.b}</button></div>`;
  el.classList.add('on'); }
const _gdPush=()=>{ _gdN++; pushScreen(()=>{ _gdN--; _gdAt=_gdN?_gdAt-1:-1; _gdRender(); }); };
function openGuide(){ if(document.getElementById('guidePg').classList.contains('on')) return; _gdAt=0; _gdPush(); document.getElementById('guidePg').style.zIndex=++_moZ; _gdRender(); }   // 설정에서
function _gdFirst(){ _gdAt=0; _gdN=0; document.getElementById('guidePg').style.zIndex=Math.max(1002,++_moZ); _gdRender(); }   // 가입을 마친 바로 다음
function gdNext(){ if(_gdAt<_GD.length-1){ _gdAt++; if(_gdN) _gdPush(); _gdRender(); return; }
  const n=_gdN; _gdN=0; _gdAt=-1; _tapShield(500); _gdRender(); if(n){ _backStack.length-=n; _histDrop(n,()=>{}); } }
function gdBack(){ if(_gdN) history.back(); else if(_gdAt>0){ _gdAt--; _gdRender(); } }
{ const f=_auFinish; window._auFinish=(a,again)=>{ const r=f(a,again); if(!again&&!a.practice) _gdFirst(); return r; }; }
{ const lb=document.querySelector(`#mo-settings [onclick="openLegal('terms')"]`).closest('.s-card').previousElementSibling;
  lb.insertAdjacentHTML('beforebegin','<div class="s-label">도움말</div><div class="s-card"><div class="s-row" id="gdRow" onclick="openGuide()"><div class="s-ico" style="background:var(--primary-l)">💡</div><div class="s-txt"><div class="t">핀스팟 사용법</div></div><span class="s-arr">›</span></div></div>');
  if(!_LI['💡']) _LI['💡']='<path d="M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.600 10.800c.6.500 1 1.100 1.100 1.900V17h5v-.800c.1-.8.5-1.400 1.100-1.900A6 6 0 0 0 12 3.500Z"/>';
  try{ _lineIcons(document.getElementById('gdRow').parentNode); }catch(e){} }
