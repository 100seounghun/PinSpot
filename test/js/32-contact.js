// 문의받는 곳(12-31, 로그인·서버 대화) — 시험용 주소에만 들어간다. 주소는 아래 한 곳에만 적는다. 비어 있으면 아무 데도 안 보인다.
//  · 설정 › 약관 및 정책 맨 위 [문의하기] / 멈춘 계정 안내 화면의 [문의하기] / 개인정보처리방침의 연락처.
//  · 누르면 메일 앱이 열리고 주소도 복사된다(메일 앱이 없는 휴대폰·다른 앱 안에서 연 화면에서는 아무 일도 안 일어날 수 있어서).
const HELP_MAIL='pinspot.kr@gmail.com';
function helpMail(why){ if(!HELP_MAIL) return; const nm=_svOn()&&ME?ME.name:'', v=(document.getElementById('appVer')||{}).textContent||'';
  const q=(s,b)=>'mailto:'+HELP_MAIL+'?subject='+encodeURIComponent(s)+'&body='+encodeURIComponent(b), tail=`\n\n\n----\n${nm?`닉네임: ${nm}\n`:''}${v.trim()}`;
  _copyToClipboard(HELP_MAIL,'메일 주소를 복사했어요'); const a=document.createElement('a'); a.href=why==='stop'?q('[핀스팟] 이용이 멈춘 계정 문의',tail):q('[핀스팟] 문의',tail); document.body.appendChild(a); a.click(); a.remove(); }
if(HELP_MAIL){
  document.querySelector(`#mo-settings [onclick="openLegal('terms')"]`).insertAdjacentHTML('beforebegin',`<div class="s-row" id="helpRow" onclick="helpMail()"><div class="s-ico" style="background:var(--primary-l)">✉</div><div class="s-txt"><div class="t">문의하기</div><div class="sub">${HELP_MAIL}</div></div><span class="s-arr">›</span></div>`);
  if(!_LI['✉']) _LI['✉']='<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="M4.500 7.500l7.500 5.500 7.500-5.500"/>';
  _LEGAL.privacy.body+=`<p><b>문의</b><br>개인정보에 관한 문의와 열람·정정·삭제 요청은 ${HELP_MAIL}으로 보내 주세요.</p>`;
}
