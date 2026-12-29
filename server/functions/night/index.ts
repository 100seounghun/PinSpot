// 밤 청소(12-29, 로그인·서버 대화): 서버가 매일 새벽 4시 17분에 부른다(server/sql/010_night.sql). 몇 번을 불러도 결과가 같다.
//  주인 없는 사진(지운 글·탈퇴한 사람·고치기 전)과 6개월 지난 탈퇴 표시를 지운다. 무엇을 지울지는 서버 규칙(private.trash_files)이 정한다.
const U=Deno.env.get('SUPABASE_URL')!, K=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, H={apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'};
const out=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const rpc=async(f:string,a:unknown={})=>{ const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(a)}); if(!r.ok) throw new Error(f+' '+r.status); const t=await r.text(); return t?JSON.parse(t):null; };
Deno.serve(async (req:Request)=>{
  if(req.method!=='POST') return out({error:'method'},405);
  try{
    if(await rpc('srv_key',{p_name:'night',p_key:req.headers.get('x-key')||''})!==true) return out({error:'key'},403);
    const gone=await rpc('srv_sweep'); let n=0;
    for(let i=0;i<4;i++){ const l:string[]=await rpc('srv_trash'); if(!l.length) break;
      const r=await fetch(`${U}/storage/v1/object/posts`,{method:'DELETE',headers:H,body:JSON.stringify({prefixes:l})}); if(!r.ok) throw new Error('storage '+r.status); n+=(await r.json()).length; if(l.length<500) break; }
    await rpc('srv_mark',{p_name:'night',p_n:n}); return out({files:n,gone});
  }catch(e){ console.error(String(e).slice(0,120)); return out({error:'server'},502); }
});
