// 축제 목록을 우리 서버에서 받기(12-31, 로그인·서버 대화) — 시험용 주소에만 들어간다. 서버가 하루 네 번 관광공사에서 받아 둔 것을 나눠 준다(server/sql/014_fest.sql · server/functions/fest).
//  · 목록에 축제마다 안내 글·사진·소개·홈페이지(e.x)가 같이 와서, 축제 묶음을 봐도 관광공사에 따로 묻지 않는다.
//  · 서버가 답을 못 하거나(7초) 받아 둔 지 이틀이 넘었으면 예전처럼 휴대폰이 관광공사에 직접 묻는다.
//  · S 'festV' = 기기에 넣어 둔 목록(festCache)의 번호. 서버의 번호와 같으면 목록을 다시 받지 않는다(0 = 서버에서 받은 목록이 아님).
const _ftX={};   // 축제 번호 → {t,i:안내 글,m:사진들,o:소개,h:홈페이지들}
async function _ftAsk(){
  const c=S.g('festCache',null), have=c&&c.v===1&&Array.isArray(c.list)&&c.list.length?(+S.g('festV',0)||0):0;
  const r=await fetch(SRV.url+'/rest/v1/rpc/fest',{method:'POST',headers:{apikey:SRV.key,'Content-Type':'application/json'},body:JSON.stringify({p_v:have}),signal:AbortSignal.timeout?AbortSignal.timeout(7000):undefined});   // 로그인과 상관없는 자료라 열쇠 없이 묻는다
  if(!r.ok) return null; const d=await r.json(); if(!d||!d.v||Date.now()-d.at>2*DAY) return null;
  const l=Array.isArray(d.list)?d.list:(d.v===have?c.list:null); if(!l||!l.length) return null;
  S.s('festV',d.v); return l;
}
{ const f=fetchTourFestivals; window.fetchTourFestivals=async()=>{ let l=null; try{ l=await _ftAsk(); }catch(e){} if(l) return l; S.s('festV',0); return f(); }; }
{ const f=_festPrep; window._festPrep=(l,far)=>{ (l||[]).forEach(e=>{ if(e&&e.x&&e.contentid) _ftX[e.contentid]=e.x; }); return f(l,far); }; }   // far = 30일 넘게 남은 축제만(검색용 _evtFar, 12-31 디자인 대화) — 둘째 인자를 그대로 넘긴다
{ const f=_festIntro; window._festIntro=c=>{ const x=_ftX[c]; return x?Promise.resolve(x.i?{...x.i,ts:x.t}:null):f(c); }; }
{ const f=_festImagesApi; window._festImagesApi=c=>{ const x=_ftX[c]; return x?Promise.resolve(x.m||[]):f(c); }; }
{ const f=_fetchTourDetail; window._fetchTourDetail=async c=>{ const x=_ftX[c]; return x?{overview:x.o||'',urls:x.h||[]}:f(c); }; }
