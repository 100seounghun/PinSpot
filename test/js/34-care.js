// 돌보기(1-1, 로그인·서버 대화) — 시험용 주소에만 들어간다. 규칙은 server/sql/020_care.sql.
//  ① 새 약관 세 개(초안 문서를 옮긴 것 — 상호·주소·전화·담당자는 아직 빈칸). 약관 글을 바꾸면 server/19-login.js의 AU_VER도 올린다 → 회원에게 다시 동의받는다.
//  ② 누구나 볼 수 있는 약관 주소: …/?legal=terms | privacy | location | delete(계정 삭제 요청하는 법) — 로그인 없이 열린다(스토어가 요구).
//  ③ 나쁜 말: 올리기 전에 휴대폰이 먼저 알려 준다. 막는 것은 서버다(표의 문지기).
//  ④ 고장 기록: 앱에서 난 오류를 서버에 모은다(로그인한 사람 것만, 누가 보냈는지는 안 남김). ⑤ 연 날짜: 하루 한 번 '오늘 열었음'만.
//  ⑥ 설정 › 운영자 › 숫자와 고장.
const _LG_BLANK='<span style="color:var(--text3)">(정식 공개 때 적습니다)</span>', _LG_M=()=>typeof HELP_MAIL==='string'&&HELP_MAIL?HELP_MAIL:'', _LG_DAY='2027년 1월 1일(시험 운영용)';
const _lgUl=a=>`<ul style="padding-left:18px;margin:6px 0 14px">${a.map(x=>`<li style="margin:3px 0">${x}</li>`).join('')}</ul>`;
const _lgTb=(h,rows)=>`<div style="overflow-x:auto;margin:6px 0 14px"><table style="border-collapse:collapse;width:100%;font-size:13px"><tr>${h.map(x=>`<th style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--text);white-space:nowrap">${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td style="padding:6px 8px;border-bottom:1px solid var(--border);vertical-align:top">${x}</td>`).join('')}</tr>`).join('')}</table></div>`;
const _lgTop=`<p style="color:var(--text2);font-size:13px">지인 시험을 앞두고 쓴 초안이에요. 정식 공개 전에 바뀔 수 있고, 바뀌면 다시 알리고 동의받아요.</p>`;
function _lgFill(){ const m=_LG_M(), B=_LG_BLANK;
  _LEGAL.terms.body=_lgTop+`<p><b>1. 이 약관은</b> 핀스팟을 쓰는 사람과 운영하는 곳(핀스팟) 사이의 약속입니다. 가입할 때 동의하면 적용됩니다.</p>
<p><b>2. 가입</b></p>${_lgUl(['만 14세 이상만 가입할 수 있습니다.','카카오나 구글 계정으로 가입합니다. 내 계정을 다른 사람에게 빌려주거나 팔 수 없습니다.','다른 사람이나 운영자로 오해할 수 있는 닉네임은 바꿔 달라고 하거나 쓰지 못하게 할 수 있습니다.'])}
<p><b>3. 핀스팟이 하는 일</b></p>${_lgUl(['위치를 바탕으로 글, 장소, 축제를 보여 주고, 글쓰기, 체크인, 댓글, 메시지, 저장 기능을 제공합니다. 지금은 모두 무료입니다.','장소와 축제 정보는 카카오와 한국관광공사 등에서 받아 옵니다. 실제와 다를 수 있으니 가기 전에 한 번 더 확인해 주세요.'])}
<p><b>4. 내가 올린 것</b></p>${_lgUl(['내가 올린 글과 사진의 권리는 나에게 있습니다.','핀스팟은 글과 사진을 앱 안에서 보여 주고, 크기를 맞추고, 저장하는 데 필요한 만큼만 씁니다. 광고처럼 다른 곳에 쓰려면 따로 허락을 받습니다.',"글과 체크인은 볼 사람을 '모두', '팔로워만', '나만' 중에서 고릅니다."+(CK_WHEN?' 체크인은 언제부터 보일지도 고릅니다.':''),'모먼트는 24시간이 지나면 다른 사람에게 보이지 않습니다. 내 프로필에는 내가 지울 때까지 남습니다.','다른 사람이 화면을 찍거나 따로 저장한 것까지 핀스팟이 지울 수는 없습니다.'])}
<p><b>5. 하면 안 되는 것</b></p>${_lgUl(['다른 사람의 집, 얼굴, 연락처, 자주 다니는 곳을 허락 없이 올리기','누군가를 따라다니거나 위치를 알아내려고 핀스팟을 쓰기','괴롭힘, 협박, 차별, 성적인 내용이나 불법인 내용을 올리기','다른 사람의 글과 사진을 허락 없이 올리기','가지 않은 곳에 간 것처럼 위치를 속이거나 광고를 되풀이해서 올리기','다른 사람의 계정에 들어가거나 서비스가 돌아가는 것을 방해하기'])}
<p><b>6. 신고와 처리</b></p>${_lgUl(['글, 댓글, 사람을 앱에서 신고하거나 차단할 수 있습니다.','욕설처럼 정해 둔 나쁜 말이 들어 있는 글, 댓글, 닉네임, 소개는 올릴 때 받지 않습니다.','신고를 받으면 살펴봅니다. 약관을 어긴 글은 가리고, 정도가 심하거나 되풀이되면 계정을 멈춥니다.',`처리가 잘못됐다고 생각하면 ${m?m+'으로':'문의하기로'} 알려 주세요. 다시 살펴보고 답하겠습니다.`])}
<p><b>6-1. 내 글이나 사진이 허락 없이 올라와 있을 때</b> ${m?m+'으로':'문의하기로'} 어느 글인지와 내 것이라는 사실을 알려 주세요. 받는 사람은 핀스팟 운영자입니다. 알려 주시면 그 글을 바로 가리고, 올린 사람에게 그 사실을 알립니다. 올린 사람이 자기에게 권리가 있다고 밝히면 다시 보이게 하고, 알려 주신 분께도 알립니다.</p>
<p><b>7. 탈퇴</b></p>${_lgUl(['설정에서 언제든 탈퇴할 수 있습니다. 탈퇴하면 글, 사진, 댓글, 메시지, 체크인이 지워지고 되돌릴 수 없습니다.','법이나 신고 처리 때문에 남기는 것은 개인정보 처리방침에 적었습니다.'])}
<p><b>8. 서비스가 바뀌거나 멈출 때</b></p>${_lgUl(['점검이나 고장으로 잠시 멈출 수 있습니다. 미리 알 수 있으면 앱에서 알립니다.','서비스를 끝낼 때는 적어도 30일 전에 알리고, 그동안 내 글을 옮겨 둘 수 있게 합니다.'])}
<p><b>9. 책임</b></p>${_lgUl(['핀스팟의 고의나 잘못으로 생긴 손해는 법에 따라 책임집니다.','이용자끼리 생긴 다툼이나 이용자가 올린 내용의 책임은 그 이용자에게 있습니다. 핀스팟은 신고를 받으면 살펴보고 필요한 조치를 합니다.'])}
<p><b>10. 약관이 바뀔 때</b></p>${_lgUl(['바뀌기 7일 전에 앱에서 알립니다. 이용자에게 불리하게 바뀌면 30일 전에 알립니다.','바뀐 약관에 동의하지 않으면 탈퇴할 수 있습니다.'])}
<p><b>11. 다툼</b> 대한민국 법을 따르며, 재판이 필요하면 법에서 정한 법원에서 합니다.</p><p>시행일 ${_LG_DAY}</p>`;
  _LEGAL.privacy.t='개인정보 처리방침';
  _LEGAL.privacy.body=_lgTop+`<p><b>1. 받는 정보와 쓰는 이유</b></p>${_lgTb(['언제','받는 정보','쓰는 이유'],[
['가입','카카오나 구글이 주는 회원번호. 이메일, 이름, 사진은 받지 않습니다','같은 사람인지 확인'],
['가입, 프로필','닉네임, 이름(활동명도 됨), 소개와 프로필 사진(넣은 경우), 동의한 약관과 시각, 초대 코드로 가입했으면 그 코드','프로필 보여 주기, 동의 확인'],
['글과 댓글','글, 사진, 붙인 위치와 장소, 함께한 사람, 볼 사람, 댓글, 하트','올린 글 보여 주기'],
['체크인, 내 명소','장소, 위치, 시각, 볼 사람','방문 기록 보여 주기'],
['팔로우, 차단, 저장, 메시지','상대, 저장한 글과 장소, 메시지 내용과 읽음 여부','그 기능 제공'],
['신고','신고한 사람과 이유, 신고한 순간의 내용, 처리 결과','신고 처리, 되풀이되는 피해 막기'],
['앱을 연 날','앱을 연 날짜(하루에 한 줄). 어디 있었는지와 몇 번 열었는지는 남기지 않습니다','다시 쓰는 사람이 얼마나 되는지 세기'],
['앱에서 고장이 났을 때','고장 내용, 앱 버전, 휴대폰과 브라우저 종류. 누구에게서 났는지는 남기지 않습니다','고장 고치기'],
['접속','접속 주소(IP), 휴대폰과 브라우저 종류, 로그인 시각','로그인 유지, 고장과 침입 막기'],
['문의','메일 주소와 문의 내용','답하기']])}
<p><b>2. 다른 회원에게 보이는 것</b></p>${_lgUl(['닉네임, 이름, 소개, 프로필 사진은 비공개 계정이어도 로그인한 회원에게 보입니다.','글과 체크인은 고른 사람에게만 보입니다. 체크인은 '+(CK_WHEN?'내가 고른 때(지금, 1시간 뒤, 24시간 뒤)부터':'24시간이 지난 뒤')+' 날짜만 보입니다.','집 주소처럼 주소로 올린 글과 체크인은 다른 사람에게 동 이름과 1km쯤 흐린 자리만 보입니다.','메시지는 앱에서 보낸 사람과 받은 사람에게만 보입니다.'])}
<p><b>3. 보관 기간</b></p><p>내가 지우거나 탈퇴하면 지웁니다. 아래는 예외입니다.</p>${_lgTb(['남기는 것','이유','기간'],[
['차단, 신고, 이용 정지를 당한 사람이 탈퇴할 때 남는 표시(회원번호를 알아볼 수 없게 바꾼 값, 신고 수, 차단한 사람, 멈춘 이유)','다시 가입해 피해를 주는 일 막기','6개월'],
['신고된 글의 사진','신고 확인','처리가 끝나고 30일'],
['신고와 처리 기록','되풀이되는 피해 확인, 이의 처리','처리하고 1년. 이용 정지나 가린 글이 풀리지 않았으면 풀릴 때까지'],
['앱을 연 날짜','다시 쓰는 사람 세기','180일(탈퇴하면 바로)'],
['고장 기록','고장 고치기','30일'],
['사고에 대비한 백업','자료 되살리기','30일'],
['접속 기록','고장과 침입 확인',B]])}
<p><b>4. 지우는 방법</b> 서버에서 되살릴 수 없게 지웁니다. 백업에 들어 있는 것은 30일이 지나면 백업 파일과 함께 지웁니다.</p>
<p><b>5. 다른 곳에 주는 정보</b> 내 정보를 팔거나 광고 회사에 주지 않습니다. 법에 따른 요구가 있을 때만 필요한 만큼 제공합니다.</p>
<p><b>6. 일을 맡기는 곳과 해외 이전</b></p><p>서비스를 제공하려면 보관을 맡겨야 해서 아래 회사를 씁니다. 회원 정보, 글, 사진은 서울에 있는 서버에 보관합니다.</p>${_lgTb(['항목','내용'],[
['받는 곳','Supabase Pte. Ltd.(싱가포르), privacy@supabase.io'],['맡기는 일','로그인, 회원 정보와 글과 사진 보관'],['옮겨질 수 있는 정보','접속 기록, 고장을 고칠 때 필요한 회원 정보와 글'],['나라','싱가포르, 미국, 유럽연합(접속 기록 보관)'],['때와 방법','앱을 쓰거나 고장을 고칠 때 인터넷으로'],['기간','탈퇴하거나 맡기는 계약이 끝날 때까지'],['원하지 않을 때','가입하지 않거나 탈퇴할 수 있습니다. 이 경우 글쓰기와 체크인을 할 수 없습니다']])}
<p><b>7. 앱이 직접 연결하는 곳</b> 주변 장소와 주소를 찾을 때 현재 위치나 고른 위치가 카카오 지도로 전송됩니다. 카카오와 구글 로그인, 한국관광공사 정보를 쓸 때는 그 회사에 접속 주소가 전달됩니다.</p>
<p>앱 화면 파일은 Cloudflare, Inc.(미국)나 GitHub, Inc.(미국)의 서버에서 내려받고, 축제와 명소 사진은 한국관광공사 서버에서 바로 받아 옵니다. 이때 접속한 인터넷 주소(IP)가 그곳에 전달됩니다. 회원 정보, 글, 위치는 보내지 않습니다.</p>
<p><b>8. 휴대폰에 저장하는 것</b> 로그인 상태, 설정, 쓰던 글을 휴대폰에 저장합니다. 브라우저 설정에서 지울 수 있고, 지우면 다시 로그인해야 합니다. 광고용 추적은 하지 않습니다.</p>
<p><b>9. 지키는 방법</b> 볼 수 없는 글과 위치는 서버가 내주지 않습니다. 주고받는 정보는 암호화하고, 운영에 필요한 사람만 관리 화면에 들어갈 수 있습니다.</p>
<p><b>10. 위치정보</b> 내 주변을 보여 주고 글과 체크인에 붙이는 데 씁니다. 자세한 것은 위치기반서비스 이용약관에 있습니다. 내가 지정한 다른 사람에게 위치를 보내는 기능은 없습니다. 생기면 먼저 동의를 받고, 보낼 때마다 받는 사람, 때, 이유를 알립니다.</p>
<p><b>11. 내 권리</b> 내 정보를 보거나, 고치거나, 지우거나, 쓰지 말라고 할 수 있습니다. 설정에서 직접 하거나 ${m?m+'으로':'문의하기로'} 보내 주세요. 만 14세 미만은 가입할 수 없습니다. 가입한 사실을 알게 되면 지우며, 보호자도 지워 달라고 할 수 있습니다.</p>
<p><b>12. 담당자</b> 개인정보와 위치정보 담당 ${B}${m?', '+m:''}</p>
<p><b>13. 바뀔 때</b> 바뀌기 7일 전에 앱에서 알립니다. 시행일 ${_LG_DAY}</p>`;
  _LEGAL.location.body=_lgTop+`<p><b>1. 운영하는 곳</b> 핀스팟. 주소와 전화 ${B}${m?', 메일 '+m:''}</p>
<p><b>2. 위치를 쓰는 서비스</b></p>${_lgTb(['서비스','쓰는 위치'],[['내 주변의 글, 장소, 축제 보여 주기','휴대폰의 현재 위치나 내가 직접 고른 위치'],['체크인','체크인할 때의 현재 위치와 고른 장소'],['글에 위치 붙이기','현재 위치나 내가 고른 장소']])}<p>이용 요금은 없습니다. 통신 요금은 따로 들 수 있습니다.</p>
<p><b>3. 보관하는 이유와 기간</b></p>${_lgUl(['내 주변을 보여 줄 때 쓴 현재 위치는 서버에 저장하지 않습니다.','글과 체크인의 위치는 그 글과 방문 기록을 보여 주려고 보관합니다. 내가 지우거나 탈퇴하면 지웁니다.','백업에 들어 있는 위치는 30일이 지나면 지웁니다.'])}
<p><b>4. 위치를 쓴 기록</b> 「위치정보의 보호 및 이용 등에 관한 법률」 제16조 제2항에 따른 위치 이용 기록은 정식 공개 전에 만들어 6개월 동안 보관할 예정입니다. 시험 운영 중인 지금은 이 기록을 따로 남기지 않습니다.</p>
<p><b>5. 다른 사람에게 보이는 위치</b></p>${_lgUl(["글과 체크인의 위치는 내가 고른 '모두', '팔로워만', '나만' 범위의 회원에게 보입니다.",CK_WHEN?'체크인은 내가 고른 때(지금, 1시간 뒤, 24시간 뒤)부터 다른 사람에게 보입니다. 고르지 않으면 24시간 뒤입니다.':'체크인은 24시간이 지난 뒤에만 다른 사람에게 보입니다.','주소로 올린 글과 체크인은 다른 사람에게 동 이름과 1km쯤 흐린 자리만 보입니다.',"장소 화면의 체크인 수에는 '나만'으로 한 체크인도 24시간 뒤에 더해집니다. 누구인지는 보이지 않습니다.",'내가 지정한 다른 사람에게 현재 위치를 보내는 기능은 없습니다. 생기면 받는 사람과 이유를 미리 알려 따로 동의를 받고, 보낼 때마다 받는 사람, 때, 이유를 바로 알립니다.'])}
<p><b>6. 내 권리</b></p>${_lgUl(['위치 사용 동의를 모두 또는 일부 거둘 수 있습니다. 휴대폰 설정에서 위치 허용을 끄거나 탈퇴하면 됩니다.','잠시 멈춰 달라고 할 수 있습니다.','내 위치를 쓴 기록을 보거나 틀린 것을 고쳐 달라고 할 수 있습니다.',`요청은 ${m?m+'으로':'문의하기로'} 보내 주세요. 정당한 이유 없이 거절하지 않습니다.`])}
<p><b>7. 만 14세 미만</b> 가입할 수 없습니다. 가입한 사실을 알게 되면 계정과 위치 기록을 지웁니다. 보호자도 위 6번의 권리를 대신 쓸 수 있습니다.</p>
<p><b>8. 손해와 다툼</b> 핀스팟이 위치정보법을 어겨 손해가 생기면 배상을 요구할 수 있습니다. 이야기로 풀리지 않으면 방송미디어통신위원회에 재정을 신청하거나 개인정보 분쟁조정위원회에 조정을 신청할 수 있습니다.</p>
<p><b>9. 담당자</b> 위치정보 담당 ${B}</p>
<p><b>10. 바뀔 때</b> 바뀌기 7일 전에 앱에서 알립니다. 불리하게 바뀌면 30일 전에 알립니다. 시행일 ${_LG_DAY}</p>`;
  _LEGAL.delete={t:'계정 삭제',body:`<p><b>앱에서 바로 지우기</b></p><p>핀스팟에 로그인한 뒤 <b>설정 › 계정 삭제</b>를 누르면 그 자리에서 지워집니다.</p>
<p><b>앱을 열 수 없을 때</b></p><p>${m?`<b>${m}</b>으로 `:''}핀스팟 닉네임과 가입할 때 쓴 방법(카카오 또는 구글)을 적어 보내 주세요. 본인인지 확인한 뒤 지우고 답장을 드립니다.</p>
<p><b>지워지는 것</b></p>${_lgUl(['프로필(닉네임, 이름, 소개, 사진)','내가 올린 글, 사진, 댓글, 하트','체크인과 내 명소, 저장한 것, 팔로우, 메시지','앱을 연 날짜'])}
<p><b>잠시 남는 것</b></p>${_lgUl(['사고에 대비한 백업에 들어 있는 것: 30일 뒤 백업 파일과 함께 지워집니다','차단, 신고, 이용 정지를 당한 적이 있으면 다시 가입해 피해를 주는 일을 막는 표시: 6개월','신고된 글의 사진: 처리가 끝나고 30일'])}<p>지운 것은 되돌릴 수 없습니다.</p>`};
}
_lgFill();

document.head.insertAdjacentHTML('beforeend',`<style>
#lgPage,#lgAgain{position:fixed;inset:0;z-index:100000;background:#fff;display:none;flex-direction:column}#lgPage{z-index:100001}#lgPage.on,#lgAgain.on{display:flex}
.lg-hd{flex:none;padding:14px 16px 0;border-bottom:1px solid var(--border)}.lg-hd h1{font-size:19px;margin:0 0 10px}.lg-tabs{display:flex;gap:16px;overflow-x:auto}.lg-tabs a{flex:none;padding:8px 0 10px;font-size:14px;color:var(--text3);text-decoration:none;border-bottom:2px solid transparent}.lg-tabs a.on{color:var(--text);font-weight:700;border-color:var(--text)}
.lg-bd{flex:1;overflow-y:auto;padding:16px 16px 28px;font-size:14.5px;line-height:1.65;-webkit-user-select:text;user-select:text}.lg-ft{flex:none;padding:10px 16px calc(12px + env(safe-area-inset-bottom))}.lg-ft button,.lg-ok{width:100%;height:50px;border:none;border-radius:14px;background:var(--text);color:#fff;font:inherit;font-size:16px;font-weight:700}
#lgAgain .lg-in{flex:1;overflow-y:auto;padding:36px 20px 12px}#lgAgain h2{font-size:22px;line-height:1.35;margin:0 0 8px}#lgAgain p{color:var(--text2);font-size:14.5px;line-height:1.6;margin:0 0 18px}
.lg-row{display:flex;align-items:center;justify-content:space-between;width:100%;padding:15px 0;border:none;border-bottom:1px solid var(--border);background:none;font:inherit;font-size:15.5px;color:var(--text);text-align:left}.lg-row span{color:var(--text3)}.lg-no{display:block;margin:12px auto 0;border:none;background:none;font:inherit;font-size:13.5px;color:var(--text3);padding:8px}
.cr-n{display:flex;gap:8px;margin:14px 0}.cr-n div{flex:1;min-width:0;background:var(--soft);border-radius:12px;padding:10px 8px;text-align:center}.cr-n b{display:block;font-size:19px}.cr-n span{font-size:11.5px;color:var(--text2)}
.cr-h{font-size:13px;font-weight:700;color:var(--text2);margin:20px 0 6px}.cr-t{width:100%;border-collapse:collapse;font-size:13px}.cr-t td,.cr-t th{padding:6px 4px;border-bottom:1px solid var(--border);text-align:right}.cr-t td:first-child,.cr-t th:first-child{text-align:left}.cr-t th{font-weight:400;color:var(--text3)}
.cr-e{padding:10px 0;border-bottom:1px solid var(--border);font-size:13px;line-height:1.5;word-break:break-all}.cr-e b{display:block;font-size:13.5px}.cr-e span{color:var(--text3)}</style>`);
document.body.insertAdjacentHTML('beforeend',`<div id="lgPage"><div class="lg-hd"><h1>핀스팟</h1><div class="lg-tabs" id="lgTabs"></div></div><div class="lg-bd" id="lgBd"></div><div class="lg-ft"><button id="lgCloseB" onclick="lgClose()">핀스팟 열기</button></div></div>
<div id="lgAgain"><div class="lg-in"><h2>약관이 바뀌었어요</h2><p>계속 쓰려면 바뀐 약관을 확인하고 동의해 주세요. 눌러서 읽어 볼 수 있어요.</p>
${[['terms','이용약관'],['privacy','개인정보 처리방침'],['location','위치기반서비스 이용약관']].map(x=>`<button class="lg-row" onclick="_lgShow('${x[0]}',true)">${x[1]}<span>보기 ›</span></button>`).join('')}
<p style="margin-top:16px;font-size:13px">만 14세 이상만 쓸 수 있어요. 동의하지 않으면 설정에서 탈퇴할 수 있어요.</p></div>
<div class="lg-ft"><button id="lgOk" onclick="lgAgree()">만 14세 이상이고, 모두 동의해요</button><button class="lg-no" style="height:auto;width:auto;background:none;color:var(--text3);font-size:13.5px;font-weight:400" onclick="lgLater()">나중에 할게요 · 로그아웃</button></div></div>
<div class="overlay" id="mo-care" onclick="if(event.target===this)history.back()"><div class="modal" style="height:88vh;max-height:88vh"><div class="m-handle"></div>
  <div class="m-head"><span class="m-title">숫자와 고장</span><button class="m-close" onclick="history.back()" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="width:18px;height:18px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="m-body" id="crBody" style="overflow-y:auto;flex:1;padding:0 16px 24px"></div></div></div>`);

// ② 누구나 볼 수 있는 약관 주소
const _LG_TITLE=document.title;
const _LG_TABS=[['terms','이용약관'],['privacy','개인정보 처리방침'],['location','위치기반서비스 이용약관'],['delete','계정 삭제']];
let _lgIn=false;
function _lgShow(k,inApp){ if(!_LEGAL[k]) k='terms'; if(inApp!==undefined) _lgIn=!!inApp; document.getElementById('lgCloseB').textContent=_lgIn?'닫기':'핀스팟 열기'; document.getElementById('lgTabs').innerHTML=_LG_TABS.map(x=>`<a href="?legal=${x[0]}" class="${x[0]===k?'on':''}" onclick="event.preventDefault();_lgShow('${x[0]}')">${x[1]}</a>`).join('');
  const b=document.getElementById('lgBd'); b.innerHTML=`<h2 style="font-size:17px;margin:0 0 10px">${_LEGAL[k].t}</h2>`+_LEGAL[k].body; b.scrollTop=0; document.getElementById('lgPage').classList.add('on'); if(_lgIn) return; document.title='핀스팟 · '+_LEGAL[k].t;
  try{ history.replaceState(history.state,'',location.pathname+'?legal='+k); }catch(e){} }
function lgClose(){ document.getElementById('lgPage').classList.remove('on'); if(_lgIn){ _lgIn=false; return; } document.title=_LG_TITLE; try{ history.replaceState(history.state,'',location.pathname); }catch(e){} }
{ const k=new URLSearchParams(location.search).get('legal'); if(k) _lgShow(k,false); }

// ① 바뀐 약관에 다시 동의
let _lgBusy=false;
function _lgCheck(){ const w=document.getElementById('lgAgain'), need=!!(_svOn()&&_op&&_op.ver&&_op.ver<AU_VER&&!_op.stop); w.classList.toggle('on',need); }
async function lgAgree(){ if(_lgBusy) return; _lgBusy=true; const r=await _svRpc('agree_again',{p_agreed:AU_AGREE.map(x=>x[0]),p_ver:AU_VER}); _lgBusy=false;
  if(!r.ok||r.v!=='ok') return _svBad(); _op.ver=AU_VER; S.s('opSv',_op); _lgCheck(); toast('동의했어요'); }
function lgLater(){ document.getElementById('lgAgain').classList.remove('on'); try{ _auOut(); }catch(e){} }
{ const f=_opLoad; window._opLoad=async force=>{ const r=await f(force); try{ _lgCheck(); _crHello(); }catch(e){} return r; }; }
{ const f=_auSwap; window._auSwap=k=>{ const r=f(k); try{ _lgCheck(); }catch(e){} return r; }; }
setTimeout(()=>{ try{ _lgCheck(); }catch(e){} },0);

// ③ 나쁜 말 — 목록은 하루 한 번 받아 둔다. 막는 것은 서버이고, 여기서는 올리기 전에 알려 줄 뿐이다
const _bwKey=s=>String(s||'').normalize('NFC').replace(/[^0-9A-Za-z가-힣]/g,'').toLowerCase();
async function _bwLoad(){ if(!_svOn()) return; const c=S.g('bw',null), d=new Date().toDateString(); if(c&&c.d===d) return; const r=await _svRpc('badwords'); if(r.ok&&Array.isArray(r.v)) S.s('bw',{d,w:r.v}); }
function _bwBad(...t){ const c=S.g('bw',null); if(!c||!c.w||!_svOn()) return false; const k=_bwKey(t.join(' / ')); if(!c.w.some(w=>k.includes(w))) return false; toast('쓸 수 없는 말이 들어 있어요. 고쳐서 다시 올려 주세요'); return true; }
const _bwVal=id=>{ const e=document.getElementById(id); return e?e.value:''; };
[['doPost',()=>[_bwVal('pta')]],['sendCmt',()=>[_bwVal('cmtInp')]],['sendDetailCmt',()=>[_bwVal('dtCmtInp')]],['saveProf',()=>[_bwVal('epName'),_bwVal('epReal'),_bwVal('epBio')]],['auNickDone',()=>[_bwVal('auName'),_bwVal('auReal')]]]
  .forEach(([n,get])=>{ const f=window[n]; if(typeof f!=='function') return; window[n]=function(){ if(_bwBad(...get())) return; return f.apply(this,arguments); }; });

// ④ 고장 기록 — 한 번 연 동안 같은 고장은 한 번, 모두 5번까지만 보낸다. 주소의 물음표 뒤(검색어·초대 코드가 들어갈 수 있다)는 떼고 보낸다
const _erSeen=new Set(); let _erN=0;
function _erSend(msg,src){ try{ msg=String(msg||'').slice(0,300); if(!msg||/^Script error\.?$/.test(msg)||!_svOn()) return; src=String(src||'').replace(/^https?:\/\/[^/]+/,'').replace(/\?[^:]*/,'').slice(0,120);
  const k=msg+'|'+src; if(_erSeen.has(k)||_erN>=5) return; _erSeen.add(k); _erN++;
  const v=((document.getElementById('appVer')||{}).textContent||'').replace(/[^0-9:\- ]/g,'').trim(); SB().rpc('err_add',{p_msg:msg,p_src:src,p_ver:v,p_ua:navigator.userAgent.replace(/^Mozilla\/5\.0 /,'').slice(0,160)}).then(()=>{},()=>{}); }catch(e){} }
addEventListener('error',e=>{ if(e&&e.message) _erSend(e.message,(e.filename||'')+(e.lineno?':'+e.lineno:'')); });
addEventListener('unhandledrejection',e=>{ const r=e&&e.reason; if(!r) return; const st=String(r.stack||'').split('\n').find(x=>/\.js/.test(x))||''; _erSend('약속 실패: '+(r.message||r),(st.match(/https?:\/\/[^\s)]+/)||[''])[0].replace(/:\d+$/,'')); });

// ⑤ 오늘 열었음(하루 한 번)
function _crHello(){ if(!_svOn()) return; _bwLoad(); const d=new Date().toDateString(), k=_svUid()+'|'+d; if(S.g('helloDay','')===k) return; _svRpc('hello').then(r=>{ if(r.ok&&r.v==='ok') S.s('helloDay',k); }); }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) try{ _crHello(); }catch(e){} });
setTimeout(()=>{ try{ _crHello(); }catch(e){} },3000);

// ⑥ 설정 › 운영자 › 숫자와 고장
document.querySelector('#opSet .s-card').insertAdjacentHTML('beforeend',`<div class="s-row" onclick="openCare()"><div class="s-ico" style="background:var(--primary-l)">📊</div><div class="s-txt"><div class="t">숫자와 고장</div><div class="sub">다시 여는 사람 수와 앱에서 난 고장을 봐요</div></div><span class="s-arr">›</span></div>`);
try{ _lineIcons(document.getElementById('opSet')); }catch(e){}
let _cr=null;
function openCare(){ if(!_opStaff()) return; _cr=null; openM('care'); _crRender(); _crLoad(); }
async function _crLoad(){ const [r,m]=await Promise.all([_svRpc('ops_care'),_svRpc('ops_more')]); _cr=r.ok&&r.v&&Array.isArray(r.v.days)?r.v:'bad'; if(_cr!=='bad') _cr.more=m.ok&&m.v&&m.v.did?m.v:null; _crRender(); }
function _crRender(){ const w=document.getElementById('crBody');
  if(_cr===null){ w.innerHTML='<div class="op-bak">불러오는 중</div>'; return; }
  if(_cr==='bad'){ w.innerHTML='<div class="empty"><h4>불러오지 못했어요</h4><div class="eacts"><button class="ebtn" onclick="_cr=null;_crRender();_crLoad()">다시 불러오기</button></div></div>'; return; }
  const pct=x=>x&&x.of?Math.round(x.n/x.of*100)+'%':'–', of=x=>x&&x.of?`${x.of}명 중 ${x.n}명`:'아직 셀 사람이 없어요', md=d=>{ const a=String(d).split('-'); return (+a[1])+'.'+(+a[2]); }, tm=t=>new Date(t).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'});
  w.innerHTML=`<div class="cr-n"><div><b>${_cr.members}</b><span>회원</span></div><div><b>${pct(_cr.next)}</b><span>다음 날 다시 옴</span></div><div><b>${pct(_cr.week)}</b><span>한 주 뒤에도 옴</span></div></div>
    <div class="iv-s" style="font-size:12.5px;color:var(--text3);line-height:1.6">다음 날 다시 옴: 가입한 다음 날 앱을 연 사람(${of(_cr.next)})<br>한 주 뒤에도 옴: 가입한 지 7일이 지난 사람 가운데 최근 7일 안에 연 사람(${of(_cr.week)})<br>누가 언제 열었는지는 이 화면에 나오지 않아요</div>
    ${(m=>{ if(!m) return ''; const d=m.did, n=d.members||0, row=(t,v,sub)=>`<tr><td>${t}${sub?`<br><span style="color:var(--text3);font-size:12px">${sub}</span>`:''}</td><td><b>${v}</b></td></tr>`, ofN=v=>`${v}명${n?` · ${Math.round(v/n*100)}%`:''}`;
      return `<div class="cr-h">해 본 사람 (회원 ${n}명 가운데)</div><table class="cr-t">${row('글을 올려 본 사람',ofN(d.post))}${row('체크인해 본 사람',ofN(d.ck))}${row('팔로우를 눌러 본 사람',ofN(d.fw))}</table>
      <div class="cr-h">최근 7일</div><table class="cr-t">${row('글 쓴 사람',m.week.who+'명')}${row('올라온 글','핀 '+m.week.pin+' · 모먼트 '+m.week.moment)}</table>
      <div class="cr-h">반응</div><table class="cr-t">${row('남에게서 하트나 댓글을 받은 글',m.react.of?`${m.react.of}개 중 ${m.react.n}개 · ${Math.round(m.react.n/m.react.of*100)}%`:'아직 글이 없어요','자기 글에 자기가 누른 것은 빼요')}${row('로그인만 하고 가입을 못 끝낸 사람',m.half+'명','약관이나 닉네임 화면에서 나간 사람이에요')}</table>`; })(_cr.more)}
    <div class="cr-h">최근 14일</div><table class="cr-t"><tr><th>날짜</th><th>연 사람</th><th>새 가입</th><th>새 글</th></tr>${_cr.days.map(d=>`<tr><td>${md(d.d)}</td><td>${d.open}</td><td>${d.join}</td><td>${d.posts}</td></tr>`).join('')}</table>
    <div class="cr-h">앱에서 난 고장${_cr.err_new?` · 하루 사이 ${_cr.err_new}가지`:''}</div>`+(_cr.errs.length?_cr.errs.map(e=>`<div class="cr-e"><b>${esc(e.msg)}</b><span>${e.n}번 · 마지막 ${tm(e.last)}${e.src?' · '+esc(e.src):''}${e.ver?' · 버전 '+esc(e.ver):''}<br>${esc(e.ua)}</span></div>`).join(''):'<div class="op-bak">모인 고장이 없어요</div>')+
    `<div class="iv-s" style="font-size:12.5px;color:var(--text3);margin-top:12px">고장 기록은 30일 뒤에 지워져요. 이 글을 Claude에게 그대로 보여 주면 고칠 수 있어요</div>`; }
