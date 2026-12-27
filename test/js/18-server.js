// 시험용 주소(/PinSpot/test/)에만 들어가는 파일 — 실제 앱(index.html)에는 넣지 않는다(12-27, 로그인·서버 대화).
//  아래 열쇠(publishable)는 원래 앱에 공개되는 것. 비밀 열쇠(secret·service_role·Client Secret)는 여기에 절대 적지 않는다.
const SRV={ url:'https://gvdhlsuhnvwgbrirgodw.supabase.co', key:'sb_publishable_FGQqKyKpaFYQ9ldrQlvxZw_j2qouKy3', ok:null };
async function _srvPing(){
  const el=document.getElementById('srvState');
  try{ const r=await fetch(SRV.url+'/auth/v1/settings',{headers:{apikey:SRV.key},cache:'no-store'}); SRV.ok=r.ok; }catch(e){ SRV.ok=false; }
  if(el) el.textContent='시험용 핀스팟 · '+(SRV.ok?'서버 연결됨':'서버에 연결하지 못했어요');
  return SRV.ok;
}
_srvPing();
