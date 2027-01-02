// 장소 이름 다시 찾기(1-2, 로그인·서버 대화): 카카오가 준 장소 이름·주소·위치는 어디에도 저장하지 않는다.
//  서버에는 장소 번호와 '다시 찾는 열쇠'(사람이 친 검색어 또는 가게 종류 + 기준 자리, server/sql/024_kplace.sql)만 있고,
//  화면이 이름을 물으면 이 함수가 그 열쇠로 카카오에 다시 물어 번호가 같은 곳의 이름을 건네주고 버린다(적어 두지 않는다 — 기록에도 안 남긴다).
//  · 열쇠(검색어·휴대폰 자리)는 이 함수 밖으로 나가지 않는다. 화면이 받는 것은 카카오가 누구에게나 알려 주는 장소 이름·자리·종류뿐.
//  · 로그인한 회원만(멈춘 계정은 안 됨), 한 번에 40곳·하루 3,000곳까지(서버 규칙이 센다).
//  · 넣기(put): 화면이 보낸 열쇠로 정말 그 번호가 나오는지 카카오에 물어 확인한 뒤에만 적는다(엉뚱한 열쇠를 넣어 남의 화면에서 이름이 안 뜨게 하지 못하게).
const U=Deno.env.get('SUPABASE_URL')!, K=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, SH={apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'};
const REST_KEY='1bec22d5400e8ce68bd4c33f64702098';   // 공개되는 앱 번호(카카오 로그인 주소에 그대로 보인다). 비밀 아님
const ORIGINS=['https://100seounghun.github.io','https://pinspotkr.pages.dev'];
const head=(o:string)=>({'Access-Control-Allow-Origin':o,'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Content-Type':'application/json','Cache-Control':'no-store'});
const rpc=async(f:string,a:unknown)=>{ const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:SH,body:JSON.stringify(a)}); if(!r.ok) throw new Error(f+' '+r.status); const t=await r.text(); return t?JSON.parse(t):null; };
type Key={q?:string,cat?:string,la:number,lo:number,r?:number};
type Hit={n:string,la:number,lo:number,c:string,g:string,a:string};
// 열쇠 하나로 카카오에 다시 묻는다: 번호가 같은 곳을 찾으면 그 이름, 끝까지 없으면 null, 카카오가 답을 못 하면 'err'
async function find(id:string,k:Key):Promise<Hit|null|'err'>{
  const p=new URLSearchParams({x:String(k.lo),y:String(k.la),size:'15'});
  if(k.cat) p.set('category_group_code',k.cat);
  let path='category';
  if(k.q){ path='keyword'; p.set('query',k.q); if(k.r) { p.set('radius',String(k.r)); } }
  else { p.set('radius',String(k.r||200)); p.set('sort','distance'); }
  for(let pg=1;pg<=3;pg++){ p.set('page',String(pg));
    let r:Response; try{ r=await fetch(`https://dapi.kakao.com/v2/local/search/${path}.json?${p}`,{headers:{Authorization:'KakaoAK '+REST_KEY},signal:AbortSignal.timeout(2500)}); }catch(_){ return 'err'; }
    if(!r.ok) return 'err';
    const j=await r.json(), d=(j.documents||[]).find((x:{id:string})=>String(x.id)===id);
    if(d) return {n:String(d.place_name||''),la:Number(d.y),lo:Number(d.x),c:String(d.category_name||''),g:String(d.category_group_code||''),a:String(d.road_address_name||d.address_name||'')};
    if(!j.meta||j.meta.is_end) break; }
  return null;
}
const okId=(s:unknown)=>typeof s==='string'&&/^[0-9]{1,20}$/.test(s);
const okLL=(la:unknown,lo:unknown)=>typeof la==='number'&&typeof lo==='number'&&la>=33&&la<=39&&lo>=124&&lo<=132;
Deno.serve(async (req:Request)=>{
  const from=req.headers.get('origin')||'', H=head(ORIGINS.includes(from)?from:ORIGINS[0]);
  const out=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:H});
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers:H});
  if(req.method!=='POST') return out({error:'method'},405);
  // 누구인가: 문(verify_jwt)이 서명을 확인한 로그인 표에서 읽는다. 로그인 안 한 표(anon)는 돌려보낸다.
  let uid=''; try{ const c=JSON.parse(atob((req.headers.get('authorization')||'').split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); if(c.role==='authenticated'&&typeof c.sub==='string') uid=c.sub; }catch(_){ /* 아래에서 거른다 */ }
  if(!uid) return out({error:'login'},401);
  let b:Record<string,unknown>={}; try{ const t=await req.text(); if(t.length<4000) b=JSON.parse(t)||{}; }catch(_){ return out({error:'body'},400); }
  try{
    // ── 넣기: 이 열쇠로 그 번호가 정말 나오는지 확인한 뒤에만 적는다
    if(b.put&&typeof b.put==='object'){ const o=b.put as Record<string,unknown>, id=String(o.id||'');
      const q=typeof o.q==='string'?o.q.trim().slice(0,60):'', cat=typeof o.cat==='string'&&/^[A-Z]{2}[0-9]$/.test(o.cat)?o.cat:'';
      if(!okId(id)||!okLL(o.la,o.lo)||(!q&&!cat)) return out({error:'put'},400);
      const key:Key={la:o.la as number,lo:o.lo as number,r:Math.max(0,Math.min(20000,Number(o.r)||0))}; if(q) key.q=q; else key.cat=cat;
      const got=await rpc('srv_kp_get',{p_uid:uid,p_ids:[id]}); if(got.no) return out({error:got.no},got.no==='quota'?429:403);
      const old=got.keys[id] as Key|undefined; let fix=false;
      if(old){ const h=await find(id,old); if(h==='err') return out({ok:true,kept:true}); if(h){ if(o.home) await rpc('srv_kp_put',{p_uid:uid,p_pid:id,p_q:old.q||null,p_cat:old.cat||null,p_lat:old.la,p_lng:old.lo,p_rad:old.r||0,p_home:true,p_fix:false}); return out({ok:true,kept:true}); } fix=true; }
      const h=await find(id,key); if(h==='err') return out({error:'kakao'},502); if(!h) return out({ok:false});
      await rpc('srv_kp_put',{p_uid:uid,p_pid:id,p_q:key.q||null,p_cat:key.cat||null,p_lat:key.la,p_lng:key.lo,p_rad:key.r||0,p_home:!!o.home,p_fix:fix});
      return out({ok:true}); }
    // ── 이름 묻기
    const ids=Array.isArray(b.ids)?[...new Set((b.ids as unknown[]).filter(okId) as string[])].slice(0,40):[];
    if(!ids.length) return out({names:{},none:[]});
    const got=await rpc('srv_kp_get',{p_uid:uid,p_ids:ids}); if(got.no) return out({error:got.no},got.no==='quota'?429:403);
    const names:Record<string,Hit>={}, none:string[]=[], later:string[]=[];
    await Promise.all(ids.map(async id=>{ const k=got.keys[id] as Key|undefined; if(!k){ none.push(id); return; }
      const h=await find(id,k); if(h==='err') later.push(id); else if(h) names[id]=h; else none.push(id); }));
    return out({names,none,later});
  }catch(e){ console.error(String(e).slice(0,80)); return out({error:'server'},502); }
});
