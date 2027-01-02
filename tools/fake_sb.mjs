// 연습 서버(12-30 밤 점검) — 시험용 서버(Supabase)의 규칙(server/sql/*.sql)을 일터의 작은 창고(PGlite)에 그대로 넣고,
//  앱이 서버에 묻는 길(로그인·함수 부르기·사진 올리기/받기)을 흉내 낸다. 진짜 서버는 건드리지 않는다.
//  쓰는 법:  PGLITE=/tmp/sb/node_modules/@electric-sql/pglite/dist/index.js node tools/fake_sb.mjs [포트=8787]
//            (먼저 한 번: mkdir -p /tmp/sb && cd /tmp/sb && npm i @electric-sql/pglite)
//  · tools/qa_duo.py가 이 서버를 띄우고, 브라우저에서 진짜 서버로 가는 요청을 여기로 돌린다.
//  · /__admin/sql 은 점검용 뒷문(시간을 24시간 뒤로 돌리기 같은 것). 진짜 서버에는 없는 길이다.
//  · 규칙 파일을 새로 만들면 아래 FILES에 차례대로 더한다(CLAUDE.md의 '서버 규칙 순서').
import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const {PGlite}=await import(process.env.PGLITE||'@electric-sql/pglite');
const PORT=+(process.argv[2]||8787), DIR=new URL('../server/sql/',import.meta.url);
const FILES=['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql','016_more.sql','017_report_year.sql','018_report_again.sql','019_invite.sql','020_care.sql','021_ck_when.sql','022_care_more.sql','023_mine_any.sql','024_kplace.sql','025_place_ids.sql'];
const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; create table auth.users(id uuid primary key,aud text,role text,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz default now(),last_sign_in_at timestamptz);
 create table auth.identities(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade,provider text,provider_id text,identity_data jsonb default '{}',created_at timestamptz default now(),unique(provider,provider_id)); grant usage on schema auth to anon,authenticated;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$; grant execute on function auth.uid() to anon,authenticated;
 grant usage on schema public to anon,authenticated;
 create schema storage; grant usage on schema storage to anon,authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,created_at timestamptz default now(),unique(bucket_id,name)); alter table storage.objects enable row level security; grant all on storage.objects to anon,authenticated;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
for(const f of FILES) await db.exec(fs.readFileSync(new URL(f,DIR),'utf8'));

// 장소 이름 묻기(server/functions/place): 진짜 함수를 그대로 돌린다. 카카오는 진짜, 열쇠는 이 연습 서버에
let placeFn=null; { const rf=globalThis.fetch; globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'http://sb':'svc'},serve:h=>{ placeFn=h; }};
  globalThis.fetch=async(u,o)=>{ const m=/^http:\/\/sb\/rest\/v1\/rpc\/(srv_kp_\w+)$/.exec(String(u)); if(!m) return rf(u,o); const a=JSON.parse(o.body), ks=Object.keys(a);
    const r=(await db.query(`select public.${m[1]}(${ks.map((k,i)=>`${k} => $${i+1}`).join(', ')}) r`,ks.map(k=>a[k]))).rows[0].r; return new Response(JSON.stringify(r)); };
  await import('../server/functions/place/index.ts'); }

// ── 함수 목록(이름 → 받는 값·돌려주는 꼴) ──
const FN={};
for(const r of (await db.query(`select p.proname n, p.proretset s, format_type(p.prorettype,null) rt, p.proargnames an, p.proargmodes::text[] am,
   (select coalesce(array_agg(format_type(u.t,null) order by u.o),'{}') from unnest(p.proargtypes) with ordinality u(t,o)) at
  from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public' and p.prokind='f'`)).rows){
  const names=(r.an||[]).filter((_,i)=>!r.am||['i','b','v'].includes(r.am[i]));
  FN[r.n]={set:r.s,ret:r.rt,args:Object.fromEntries(names.map((n,i)=>[n,r.at[i]]))};
}
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=(uid,prov)=>[b64({alg:'none',typ:'JWT'}),b64({sub:uid,role:'authenticated',aud:'authenticated',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,app_metadata:{provider:prov}}),'x'].join('.');
const who=req=>{ const a=(req.headers.authorization||'').replace(/^Bearer /,''); try{ const p=JSON.parse(Buffer.from(a.split('.')[1],'base64url').toString()); if(p.sub) return p; }catch(e){} return null; };
async function as(uid,fn){ return db.transaction(async tx=>{ await tx.exec(`set local role ${uid?'authenticated':'anon'}; set local "request.jwt.sub"='${uid||''}'`); return fn(tx); }); }
const userJson=u=>({id:u.id,aud:'authenticated',role:'authenticated',email:'',phone:'',app_metadata:u.raw_app_meta_data||{},user_metadata:{},identities:[],created_at:u.created_at,updated_at:u.created_at,is_anonymous:false});
const session=u=>({access_token:jwt(u.id,(u.raw_app_meta_data||{}).provider),token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'r:'+u.id,user:userJson(u)});
const files=new Map(), signs=new Map(), LOG=[];   // 사진 알맹이 · 6시간짜리 주소 · 받은 요청 기록
function multipartFile(buf,ct){ const m=/boundary=(.+)$/.exec(ct||''); if(!m) return buf; const B=Buffer.from('--'+m[1]); let best=null, i=buf.indexOf(B);
  while(i>=0){ const j=buf.indexOf(B,i+B.length); if(j<0) break; const part=buf.subarray(i+B.length+2,j-2), h=part.indexOf('\r\n\r\n'), head=part.subarray(0,h).toString(); if(/filename=/.test(head)||!best) best=part.subarray(h+4); i=j; } return best||buf; }
const send=(res,st,body,ct='application/json')=>{ const b=body==null?'':Buffer.isBuffer(body)?body:JSON.stringify(body); res.writeHead(st,{'content-type':ct,'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'}); res.end(b); };
const pgErr=(res,e,uid)=>{ const c=e.code||'XX000'; send(res,c==='42501'?(uid?403:401):c==='42883'?404:400,{code:c==='42883'?'PGRST202':c,message:e.message,details:null,hint:null}); };

async function rpc(name,args,uid){
  const f=FN[name]; if(!f) throw Object.assign(new Error('Could not find the function public.'+name),{code:'42883'});
  const ks=Object.keys(args||{}); for(const k of ks) if(!(k in f.args)) throw Object.assign(new Error(`Could not find the function public.${name}(${ks.join(', ')})`),{code:'42883'});
  const call=`public.${name}(${ks.map(k=>{ const t=f.args[k]; const j=`($1::jsonb->'${k}')`;
    if(t==='jsonb'||t==='json') return `${k} => ${j}::${t}`;
    if(t.endsWith('[]')) return `${k} => case when jsonb_typeof(${j})='array' then (select coalesce(array_agg(x::${t.slice(0,-2)}),'{}') from jsonb_array_elements_text(${j}) x) end`;
    return `${k} => ($1::jsonb->>'${k}')::${t}`; }).join(', ')})`;
  return as(uid,async tx=>{
    const par=ks.length?[JSON.stringify(args)]:[];
    if(f.ret==='void'){ await tx.query(`select ${call}`,par); return undefined; }
    const q=f.set?`select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) r from ${call} t`:`select to_jsonb(${call}) r`;
    return (await tx.query(q,par)).rows[0].r; });
}

http.createServer(async (req,res)=>{
  const u=new URL(req.url,'http://x'), path=decodeURIComponent(u.pathname), chunks=[]; for await(const c of req) chunks.push(c); const body=Buffer.concat(chunks);
  const json=()=>{ try{ return JSON.parse(body.toString()||'{}'); }catch(e){ return {}; } }, me=who(req), uid=me&&me.sub;
  if(req.method==='OPTIONS') return send(res,204,null);
  LOG.push({t:Date.now(),m:req.method,p:path,uid}); if(LOG.length>5000) LOG.shift();
  try{
    // ── 점검용 뒷문 ──
    if(path==='/__admin/sql'){ const j=json(); const r=j.uid!==undefined?await as(j.uid,tx=>tx.query(j.sql,j.args||[])):await db.query(j.sql,j.args||[]); return send(res,200,{rows:JSON.parse(JSON.stringify(r.rows,(k,v)=>typeof v==='bigint'?Number(v):v))}); }
    if(path==='/__admin/exec'){ await db.exec(json().sql); return send(res,200,{ok:true}); }
    if(path==='/__admin/log'){ const n=+u.searchParams.get('since')||0; return send(res,200,LOG.filter(x=>x.t>n)); }
    if(path==='/__admin/files'){ return send(res,200,[...files.keys()]); }
    // ── 로그인 ──
    if(path==='/auth/v1/settings') return send(res,200,{external:{kakao:true,google:true}});
    if(path==='/functions/v1/kakao-login'){ const c=json().code; if(!c||/^bad/.test(c)) return send(res,400,{error:'bad code'}); return send(res,200,{id_token:'kakao:'+c}); }
    if(path==='/functions/v1/place'){ const r=await placeFn(new Request('http://f/place',{method:'POST',headers:{authorization:req.headers.authorization||'',origin:'https://pinspotkr.pages.dev'},body:body.toString()})); return send(res,r.status,await r.json()); }
    if(path==='/auth/v1/token'){ const g=u.searchParams.get('grant_type'), j=json(); let row;
      if(g==='id_token'){ const prov=j.provider, pid=String(j.id_token||j.token||'').replace(/^kakao:/,''); if(!pid) return send(res,400,{error:'invalid_request',error_description:'no token'});
        row=(await db.query(`select u.* from auth.identities i join auth.users u on u.id=i.user_id where i.provider=$1 and i.provider_id=$2`,[prov,pid])).rows[0];
        if(!row){ const id=crypto.randomUUID(); await db.query(`insert into auth.users(id,aud,role,raw_app_meta_data,raw_user_meta_data,last_sign_in_at) values($1,'authenticated','authenticated',$2,'{}',now())`,[id,JSON.stringify({provider:prov,providers:[prov]})]);
          await db.query(`insert into auth.identities(user_id,provider,provider_id) values($1,$2,$3)`,[id,prov,pid]); row=(await db.query(`select * from auth.users where id=$1`,[id])).rows[0]; } }
      else if(g==='refresh_token'){ row=(await db.query(`select * from auth.users where id=$1`,[String(j.refresh_token||'').slice(2)])).rows[0]; if(!row) return send(res,400,{error:'invalid_grant',error_description:'Invalid Refresh Token'}); }
      else return send(res,400,{error:'unsupported_grant_type'});
      return send(res,200,session(row)); }
    if(path==='/auth/v1/user'){ const row=uid&&(await db.query(`select * from auth.users where id=$1`,[uid])).rows[0]; if(!row) return send(res,403,{code:403,error_code:'user_not_found',msg:'User from sub claim in JWT does not exist'}); return send(res,200,userJson(row)); }
    if(path==='/auth/v1/logout') return send(res,204,null);
    // ── 함수·표 ──
    if(path.startsWith('/rest/v1/rpc/')){ try{ const r=await rpc(path.slice(13),json(),uid); return r===undefined?send(res,204,null):send(res,200,r); }catch(e){ return pgErr(res,e,uid); } }
    if(path.startsWith('/rest/v1/')){ const t=path.slice(9), sel=(u.searchParams.get('select')||'*'); if(!/^[a-z_]+$/.test(t)||!/^[a-z_,*]+$/.test(sel)) return send(res,400,{code:'PGRST100',message:'bad request'});
      try{ const r=await as(uid,tx=>tx.query(`select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) r from (select ${sel} from public.${t}) x`)); return send(res,200,r.rows[0].r); }catch(e){ return pgErr(res,e,uid); } }
    // ── 사진 창고 ──
    if(path.startsWith('/storage/v1/object/sign/')){ const rest=path.slice(24), i=rest.indexOf('/'), bucket=i<0?rest:rest.slice(0,i);
      if(req.method==='POST'&&i<0){ const j=json(), out=[]; for(const p of j.paths||[]){ let ok=false; try{ ok=(await as(uid,tx=>tx.query(`select 1 from storage.objects where bucket_id=$1 and name=$2`,[bucket,p]))).rows.length>0; }catch(e){}
          if(ok){ const tk=crypto.randomBytes(12).toString('hex'); signs.set(tk,{k:bucket+'/'+p,exp:Date.now()+(j.expiresIn||60)*1000}); out.push({error:null,path:p,signedURL:`/object/sign/${bucket}/${p}?token=${tk}`}); } else out.push({error:'Either the object does not exist or you do not have access',path:p,signedURL:null}); }
        return send(res,200,out); }
      if(req.method==='GET'){ const s=signs.get(u.searchParams.get('token')||''), k=bucket+'/'+rest.slice(i+1); if(!s||s.k!==k||s.exp<Date.now()||!files.has(k)) return send(res,400,{statusCode:'400',error:'InvalidJWT',message:'signature verification failed'}); return send(res,200,files.get(k),'image/jpeg'); } }
    if(path.startsWith('/storage/v1/object/')){ const rest=path.slice(19), i=rest.indexOf('/'), bucket=i<0?rest:rest.slice(0,i), name=i<0?'':rest.slice(i+1);
      if(req.method==='POST'&&name){ const ct=req.headers['content-type']||'', data=/multipart/.test(ct)?multipartFile(body,ct):body;
        const b=(await db.query(`select * from storage.buckets where id=$1`,[bucket])).rows[0]; if(b&&b.file_size_limit&&data.length>Number(b.file_size_limit)) return send(res,400,{statusCode:'413',error:'Payload too large',message:'The object exceeded the maximum allowed size'});
        try{ await as(uid,tx=>tx.query(`insert into storage.objects(bucket_id,name) values($1,$2)`,[bucket,name])); }catch(e){ return e.code==='23505'?send(res,400,{statusCode:'409',error:'Duplicate',message:'The resource already exists'}):send(res,400,{statusCode:'403',error:'Unauthorized',message:'new row violates row-level security policy'}); }
        files.set(bucket+'/'+name,data); return send(res,200,{Key:bucket+'/'+name,Id:crypto.randomUUID()}); }
      if(req.method==='DELETE'){ const pre=json().prefixes||[]; let rows=[]; try{ rows=(await as(uid,tx=>tx.query(`delete from storage.objects where bucket_id=$1 and name=any($2) returning name`,[bucket,pre]))).rows; }catch(e){ return send(res,400,{statusCode:'403',error:'Unauthorized',message:e.message}); }
        rows.forEach(r=>files.delete(bucket+'/'+r.name)); return send(res,200,rows.map(r=>({name:r.name,bucket_id:bucket}))); } }
    send(res,404,{message:'연습 서버가 모르는 길: '+req.method+' '+path});
  }catch(e){ console.error('!!',req.method,path,e.message); send(res,500,{code:'XX000',message:String(e.message)}); }
}).listen(PORT,'127.0.0.1',()=>console.log('연습 서버 준비됨 :'+PORT+' · 함수 '+Object.keys(FN).length+'개'));
