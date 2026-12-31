// 축제 목록 받기(12-31, 로그인·서버 대화): 서버가 하루 네 번 부른다(server/sql/014_fest_cron.sql). 받은 것은 private.fest 한 줄에 두고 앱이 public.fest()로 받는다.
//  목록 한 번 + 새로 뜬 축제(또는 받은 지 6일 지난 축제)의 안내 글·사진·소개. 한 번에 30개까지만 물어 하루 요청 수를 아낀다. 못 받은 축제는 다음 차례에 다시 묻는다.
//  관광공사 인증키: 비밀 칸 TOUR_KEY가 있으면 그것, 없으면 앱(js/02-festival-data.js)에 이미 공개돼 있는 것.
const U=Deno.env.get('SUPABASE_URL')!, K=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, H={apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'};
const TK=Deno.env.get('TOUR_KEY')||'938043561745fef1be3a6b018f052d28697da648b546820357ae2d63bd3f9b17', DAY=86400000, PER=30, KEEP=6*DAY;
const out=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const rpc=async(f:string,a:unknown={})=>{ const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(a)}); if(!r.ok) throw new Error(f+' '+r.status+' '+(await r.text()).slice(0,80)); const t=await r.text(); return t?JSON.parse(t):null; };
type R=Record<string,unknown>;
const s=(v:unknown)=>String(v??'').trim(), https=(v:unknown)=>s(v).replace(/^http:/,'https:');
// 관광공사에 묻기. 하루 요청 수를 넘기면 200에 다른 글이 오므로 답의 모양까지 본다
async function ask(f:string,p:Record<string,string>):Promise<{l:R[],n:number}>{
  const r=await fetch(`https://apis.data.go.kr/B551011/KorService2/${f}?`+new URLSearchParams({serviceKey:TK,MobileOS:'ETC',MobileApp:'PinSpot',_type:'json',...p}),{signal:AbortSignal.timeout(20000)});
  if(!r.ok) throw new Error(f+' '+r.status); const j=JSON.parse(await r.text()), c=j?.response?.header?.resultCode; if(c!=='0000'&&c!=='00') throw new Error(f+' code '+s(c));
  const b=j.response.body, it=b?.items?.item; return {l:Array.isArray(it)?it:it?[it]:[],n:+b?.totalCount||0};
}
// 아래 세 가지의 모양은 앱의 _festIntro · _festImagesApi · _fetchTourDetail이 돌려주는 것과 같다(고치면 양쪽 다)
const clean=(v:unknown)=>{ const t=String(v||'').replace(/<br\s*\/?>/gi,' / ').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim(); return t.length>80?t.slice(0,79)+'…':t; };
async function detail(id:string){
  const [a,b,c]=await Promise.all([ask('detailIntro2',{contentId:id,contentTypeId:'15'}),ask('detailImage2',{contentId:id,imageYN:'Y',numOfRows:'20',pageNo:'1'}),ask('detailCommon2',{contentId:id})]);
  const i=a.l[0], d=c.l[0]||{};
  return {t:Date.now(), i:i?{place:clean(i.eventplace),time:clean(i.playtime),fee:clean(i.usetimefestival)}:null,
    m:b.l.map(x=>({u:https(x.originimgurl||x.smallimageurl),poster:/포스터|리플렛|리플릿|팜플렛|팸플릿|안내도|일정|배치도/.test(s(x.imgname))?1:0})).filter(x=>/^https:\/\//.test(x.u)).sort((p,q)=>q.poster-p.poster).slice(0,8),
    o:s(d.overview).replace(/<[^>]*>/g,' ').replace(/&[a-z]+;/gi,' ').replace(/\s+/g,' ').trim().slice(0,800), h:(s(d.homepage).match(/https?:\/\/[^\s"'<>]+/g)||[]).filter((x,n,l)=>l.indexOf(x)===n).slice(0,5)};
}
Deno.serve(async (req:Request)=>{
  if(req.method!=='POST') return out({error:'method'},405);
  try{
    if(await rpc('srv_key',{p_name:'night',p_key:req.headers.get('x-key')||''})!==true) return out({error:'key'},403);
    const now=Date.now(), ymd=(t:number)=>new Date(t+9*3600000).toISOString().slice(0,10).replace(/-/g,''), today=ymd(now), soon=ymd(now+45*DAY);   // 한국 날짜
    const a=await ask('searchFestival2',{numOfRows:'1000',pageNo:'1',arrange:'A',eventStartDate:today}); if(!a.l.length||a.n>a.l.length) throw new Error('목록 '+a.l.length+'/'+a.n);
    const list=a.l.map(x=>({title:s(x.title),place:s(x.addr1||x.addr2),lat:parseFloat(s(x.mapy)),lng:parseFloat(s(x.mapx)),sdRaw:s(x.eventstartdate),edRaw:s(x.eventenddate),desc:s(x.addr1),url:'',tel:s(x.tel),contentid:s(x.contentid),
      img:https(x.firstimage||x.firstimage2),cls:s(x.lclsSystm2),cat2:s(x.cat2),typeId:'15',typeName:'축제',src:'tour'} as R&{contentid:string,x?:{t:number}}))
      .filter(e=>e.title&&/^\d+$/.test(e.contentid)&&isFinite(e.lat as number)&&isFinite(e.lng as number)&&e.lat!==0&&e.lng!==0&&(e.cls?e.cls==='EV01':e.cat2?e.cat2==='A0207':true)&&(s(e.edRaw)||s(e.sdRaw))>=today);
    const old=((await rpc('fest',{p_v:0}))?.list||[]) as {contentid:string,x?:{t:number}}[], had=new Map(old.map(e=>[e.contentid,e.x])); let bad=0, got=0;
    list.forEach(e=>{ const x=had.get(e.contentid); if(x) e.x=x; });
    const want=list.filter(e=>s(e.sdRaw)<=soon&&(!e.x||now-e.x.t>KEEP)).sort((p,q)=>(p.x?.t||0)-(q.x?.t||0)).slice(0,PER);
    for(let i=0;i<want.length&&bad<3;i+=5) await Promise.all(want.slice(i,i+5).map(async e=>{ try{ e.x=await detail(e.contentid); got++; }catch(_){ bad++; } }));
    const v=await rpc('srv_fest_put',{p_list:list}); return out({v,n:list.length,got,bad,left:list.filter(e=>s(e.sdRaw)<=soon&&!e.x).length});
  }catch(e){ console.error(String(e).slice(0,160)); return out({error:'server'},502); }
});
