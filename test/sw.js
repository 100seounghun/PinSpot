// 글 사진만 맡는다(1-2, server/36-comeback.js) — 나머지 요청(앱 파일·글 목록·지도)은 건드리지 않는다.
//  서버의 사진 주소는 6시간마다 확인표(token)만 바뀐다. 사진 이름이 같으면 같은 사진이므로(고친 사진은 이름이 바뀐다) 확인표를 뺀 이름으로 찾아 둔 것을 돌려준다.
//  볼 수 있는 사진인지는 그대로 서버가 정한다 — 서버가 주소를 주지 않은 사진은 앱이 아예 찾지 않는다.
const BOX='ps-pics', MAX=400, IS=/^https:\/\/[a-z]+\.supabase\.co\/storage\/v1\/object\/sign\/posts\//;
self.addEventListener('install',()=>self.skipWaiting()); self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{ const q=e.request; if(q.method!=='GET'||!IS.test(q.url)) return; e.respondWith(pic(q,e)); });
async function pic(q,e){ const name=q.url.split('?')[0]; let box=null;
  try{ box=await caches.open(BOX); const old=await box.match(name); if(old) return old; }catch(x){}
  let r; try{ r=await fetch(q.url,{mode:'cors',credentials:'omit'}); }catch(x){ return fetch(q); }
  if(box&&r.status===200&&/^image\//.test(r.headers.get('content-type')||'')){ const c=r.clone(); e.waitUntil((async()=>{ try{ await box.put(name,c); const k=await box.keys(); if(k.length>MAX) await Promise.all(k.slice(0,k.length-MAX).map(x=>box.delete(x))); }catch(x){} })()); }
  return r; }
