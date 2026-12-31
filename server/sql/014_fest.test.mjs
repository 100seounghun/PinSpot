// 축제 목록 나눠 주기 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 014_fest.test.mjs
import {PGlite} from '@electric-sql/pglite'; import fs from 'fs';
const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; create table auth.users(id uuid primary key,aud text,role text,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz default now(),last_sign_in_at timestamptz); create table auth.identities(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade,provider text,provider_id text,identity_data jsonb default '{}',created_at timestamptz default now()); grant usage on schema auth to anon,authenticated;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$; grant execute on function auth.uid() to anon,authenticated;
 grant usage on schema public to anon,authenticated;
 create schema storage; grant usage on schema storage to anon,authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,created_at timestamptz default now(),unique(bucket_id,name)); alter table storage.objects enable row level security; grant all on storage.objects to anon,authenticated;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql','016_more.sql','017_report_year.sql','018_report_again.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const A='00000000-0000-4000-8000-00000000000a'; await db.exec(`insert into auth.users(id) values('${A}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows[0]?.r; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
const L=(n,x)=>JSON.stringify(Array.from({length:n},(_,i)=>({title:'축제'+i,contentid:String(100+i),lat:37,lng:127,...x}))).replace(/'/g,"''");
const put=(l,r='service_role')=>q(r,'',`select public.srv_fest_put('${l}'::jsonb) r`), get=(v=0,r='anon',u='')=>q(r,u,`select public.fest(${v}) r`);
t('아직 안 받았으면 답이 비어 있음',await get()??null,null);
const v1=await put(L(3)); t('서버 함수가 넣으면 번호',v1>1e12,true);
const g=await get(); t('로그인 안 한 사람도 받음',[g.v===v1,g.list.length,Math.abs(Date.now()-g.at)<60000],[true,3,true]);
t('로그인한 사람도',(await get(0,'authenticated',A)).list.length,3);
t('번호가 같으면 목록은 안 보냄',(await get(v1)).list,null);
t('같은 목록을 또 넣으면 번호는 그대로, 받은 시각만 새로',await (async()=>{ await db.exec(`update private.fest set at=now()-interval '3 days'`); const v=await put(L(3)), x=await get(); return [v===v1,Date.now()-x.at<60000]; })(),[true,true]);
const v2=await put(L(2)); t('바뀐 목록이면 번호가 커지고 새 목록',[v2>v1,(await get(v1)).list.length],[true,2]);
t('빈 목록·목록이 아닌 것·번호 없는 것·이름 없는 것·너무 많은 것은 안 받음',await Promise.all(['[]','{}','null',JSON.stringify([{title:'ㄱ'}]),JSON.stringify([{contentid:'1'}]),L(1001)].map(l=>put(l))).then(l=>l.map(x=>/막힘/.test(x))),[true,true,true,true,true,true]);
t('못 받은 뒤에도 있던 목록 그대로',(await get()).list.length,2);
for(const r of ['anon','authenticated']) t(r+'는 넣을 수 없고 표도 직접 못 봄',[await put(L(1),r),await q(r,A,'select list r from private.fest'),await q(r,A,`select private.fest_put('[]') r`)].map(x=>/막힘/.test(x)),[true,true,true]);
t('로그인 안 한 사람은 다른 서랍도 여전히 못 엶',[await q('anon','','select count(*) r from private.posts'),await q('anon','',`select private.is_member('${A}') r`),await q('anon','','select public.feed() r')].map(x=>/막힘/.test(x)),[true,true,true]);
t('로그인 안 한 사람이 부를 수 있는 함수는 이것 하나',(await db.query(`select string_agg(n.nspname||'.'||p.proname,',') r from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and has_function_privilege('anon',p.oid,'execute')`)).rows[0].r,'public.fest');
{ const {TABLES}=await import(fs.existsSync(new URL('./backup.mjs',import.meta.url))?'./backup.mjs':'../backup/backup.mjs'); t('백업에는 일부러 안 넣음',TABLES.includes('private.fest'),false); }
console.log(bad?`★ 틀린 것 ${bad}`:'모두 맞음'); process.exit(bad?1:0);
