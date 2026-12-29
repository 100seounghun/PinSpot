// 백업 받아 가기(12-29, 로그인·서버 대화): 승훈님 컴퓨터만 부른다. 열쇠는 그 컴퓨터에만 있고 서버에는 지문(private.keys)만 있다.
//  {op:'data'} = 표 전부 한 덩어리 / {op:'urls',names:[…]} = 사진을 받을 10분짜리 주소 / {op:'done',n} = 다 받았다고 적기
const U=Deno.env.get('SUPABASE_URL')!, K=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, H={apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'};
const J={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}, out=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:J});
const rpc=async(f:string,a:unknown={})=>{ const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(a)}); if(!r.ok) throw new Error(f+' '+r.status); return r; };
Deno.serve(async (req:Request)=>{
  if(req.method!=='POST') return out({error:'method'},405);
  const key=req.headers.get('x-key')||''; if(!/^[0-9a-f]{64}$/.test(key)) return out({error:'key'},403);   // 컴퓨터가 만든 열쇠 모양(64자리)만 받는다 — 손으로 지은 쉬운 열쇠는 등록돼 있어도 안 열린다
  try{
    if(await (await rpc('srv_key',{p_name:'backup',p_key:key})).json()!==true) return out({error:'key'},403);
    const b=await req.json().catch(()=>({}));
    if(b.op==='data') return new Response((await rpc('srv_dump')).body,{headers:J});
    if(b.op==='urls'){ const l=Array.isArray(b.names)?b.names.filter((x:unknown)=>typeof x==='string'&&/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[r0-9-]{1,6}\.jpg$/.test(x)).slice(0,100):[]; if(!l.length) return out([]);
      const r=await fetch(`${U}/storage/v1/object/sign/posts`,{method:'POST',headers:H,body:JSON.stringify({expiresIn:600,paths:l})}); if(!r.ok) throw new Error('storage '+r.status);
      return out((await r.json()).filter((x:{signedURL?:string})=>x.signedURL).map((x:{path:string,signedURL:string})=>({name:x.path,url:`${U}/storage/v1${x.signedURL}`}))); }
    if(b.op==='done'){ await rpc('srv_mark',{p_name:'backup',p_n:Math.max(0,Math.min(1e9,Math.trunc(+b.n)||0))}); return out({ok:true}); }
    return out({error:'op'},400);
  }catch(e){ console.error(String(e).slice(0,120)); return out({error:'server'},502); }
});
