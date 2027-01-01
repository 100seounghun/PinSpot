// 카카오 로그인: 화면이 받아 온 1회용 코드를 카카오에 내고 신분 확인서(ID 토큰)만 돌려준다(12-28, 로그인·서버 대화).
//  비밀 키(KAKAO_CLIENT_SECRET)는 이 함수의 Secrets에만 있다. 로그인하기 전에 부르는 함수라 여기서 직접 검사한다.
// 로그인을 받아 주는 주소와 그 주소로 돌아올 자리 — 화면이 보낸 주소를 믿지 않고 여기 적힌 것만 쓴다(1-1 새 주소 pinspotkr.pages.dev 더함, 옛 주소는 옮긴 뒤 뺀다)
const BACK:Record<string,string>={'https://100seounghun.github.io':'https://100seounghun.github.io/PinSpot/test/','https://pinspotkr.pages.dev':'https://pinspotkr.pages.dev/test/'};
const OLD='https://100seounghun.github.io';
const REST_KEY='1bec22d5400e8ce68bd4c33f64702098';   // 공개되는 앱 번호(로그인 주소에 그대로 보인다). 비밀 아님
const head=(o:string)=>({'Access-Control-Allow-Origin':o,'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store','Content-Type':'application/json'});
Deno.serve(async (req:Request)=>{
  const from=req.headers.get('origin')||'', ok=Object.hasOwn(BACK,from), H=head(ok?from:OLD);
  const out=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:H});
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers:H});
  if(req.method!=='POST') return out({error:'method'},405);
  if(!ok) return out({error:'origin'},403);
  let code=''; try{ const t=await req.text(); if(t.length<2000) code=JSON.parse(t).code; }catch(_){ /* 아래에서 거른다 */ }
  if(typeof code!=='string' || !/^[\w.~-]{10,1000}$/.test(code)) return out({error:'code'},400);
  const secret=Deno.env.get('KAKAO_CLIENT_SECRET');
  if(!secret) return out({error:'setup'},503);
  try{
    const r=await fetch('https://kauth.kakao.com/oauth/token',{method:'POST',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/x-www-form-urlencoded;charset=utf-8'},
      body:new URLSearchParams({grant_type:'authorization_code',client_id:REST_KEY,client_secret:secret,redirect_uri:BACK[from],code})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok || typeof j.id_token!=='string'){ console.error('kakao', r.status, String(j.error_code||j.error||'no id_token').slice(0,40)); return out({error:'kakao'},502); }
    return out({id_token:j.id_token});   // 카카오 이용 열쇠(access·refresh)는 넘기지 않는다
  }catch(_){ return out({error:'network'},504); }
});
