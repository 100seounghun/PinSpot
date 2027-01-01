// 되살리기 연습: 가짜 서버에 사람·글·댓글·하트·차단·신고·체크인을 넣고 → 백업 → 완전히 빈 새 서버에 되살린 뒤 → 똑같은지, 잠금도 그대로인지 본다. 파일을 주면(node practice.mjs 받은것.json) 그 백업으로 되살려 본다.
import {PGlite} from '@electric-sql/pglite'; import fs from 'fs'; import {TABLES,dumpSql,restore} from './backup.mjs';
const SQL=new URL(process.env.SQL_DIR||'../sql/',import.meta.url);
async function fresh(){ const db=new PGlite(); await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema auth;
 create table auth.users(id uuid primary key,aud text,role text,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz default now(),last_sign_in_at timestamptz);
 create table auth.identities(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade,provider text,provider_id text,identity_data jsonb,created_at timestamptz default now(),unique(provider,provider_id));
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$; grant usage on schema auth,public to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
 create schema storage; grant usage on schema storage to anon,authenticated; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,created_at timestamptz default now(),unique(bucket_id,name)); alter table storage.objects enable row level security; grant all on storage.objects to anon,authenticated;`);
 for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql','016_more.sql','017_report_year.sql','018_report_again.sql','019_invite.sql','020_care.sql','021_ck_when.sql','022_care_more.sql']) await db.exec(fs.readFileSync(new URL(f,SQL),'utf8')); return db; }
const as=(db,u,sql)=>db.transaction(async tx=>{ await tx.exec(`set local role authenticated; set local "request.jwt.sub"='${u}'`); return (await tx.query(sql)).rows; }).catch(e=>'막힘');
let bad=0; const t=(n,ok,x='')=>{ if(!ok) bad++; console.log(ok?'맞음':'★틀림',n,x); };
const file=process.argv[2]; let d, src;
if(file){ d=JSON.parse(fs.readFileSync(file,'utf8')); }
else { src=await fresh(); const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`, M=40;
  await src.exec(`insert into auth.users(id,raw_app_meta_data) select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'{"provider":"kakao"}' from generate_series(1,${M}) i; insert into auth.identities(user_id,provider,provider_id,identity_data) select id,'kakao',right(id::text,6),'{}' from auth.users;`);
  for(let i=1;i<=M;i++) await as(src,id(i),`select public.sign_up('사람${i}','이름 ${i}',array['age','terms','privacy','location'],'2026-12-28')`);
  for(let i=1;i<=300;i++){ const u=id(1+i%M), p=id(1000+i); await as(src,u,`select public.add_post('${JSON.stringify({id:p,kind:i%5?'pin':'moment',txt:`글 ${i} "따옴표" \\n 줄바꿈 😀`.replace(/'/g,''),lat:37.5+i/1e4,lng:126.7+i/1e4,place:i%7?'골목책방':'인천 부평구 마장로 334',place_id:i%7?'11':null,area:'산곡동',fuzzy:false,here:i%2===0,vis:['all','me','followers'][i%3],n:0,ir:.8,with:['d1']})}'::jsonb)`); await as(src,u,`select public.done_post('${p}')`);
    const w=id(1+(i*7)%M); await as(src,w,`select public.like_post('${p}',true)`); await as(src,w,`select public.add_cmt('${id(5000+i)}','${p}','댓글 ${i}')`); }
  await as(src,id(2),`select public.block_user('${id(3)}')`); await as(src,id(4),`select public.report('user','${id(5)}','spam')`); await as(src,id(6),`select public.check_in(37.5,126.7,'카페','9',null,'all')`); await as(src,id(6),`select public.set_private(true)`); await as(src,id(7),`select public.follow('${id(6)}')`); await as(src,id(8),`select public.follow('${id(9)}')`);  await as(src,id(8),`select public.send_msg('${id(9001)}','${id(9)}','안녕 "따옴표" 😀')`); await as(src,id(8),`select public.set_dm_allow('none')`); await src.exec(`insert into private.staff(uid) values('${id(1)}')`); await as(src,id(1),`select public.ops_act('post','${id(1003)}','hide','')`); await as(src,id(1),`select public.ops_act('user','${id(12)}','stop','시험')`); await as(src,id(8),`select public.sync_saves('{"p:${id(1001)}:default":{"pid":"${id(1001)}","ts":1},"s:a":{"name":"카페","lat":37.5,"lng":126.7}}'::jsonb,null)`);
  d=(await src.query(dumpSql(TABLES))).rows[0].d; d=JSON.parse(JSON.stringify(d)); }
console.log('백업에 든 것:',TABLES.map(x=>x.split('.')[1]+' '+(d[x]||[]).length).join(' · '),'· 사진 이름',d.files.length);
const db=await fresh(); await restore(db,d);
const again=JSON.parse(JSON.stringify((await db.query(dumpSql(TABLES))).rows[0].d));
const norm=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);
for(const x of TABLES) if(d[x]) t(x+' 그대로',norm(d[x].map(norm).sort())===norm(again[x].map(norm).sort()));
if(src){ let same=0; const us=(await src.query('select id from public.profiles order by id')).rows; for(const {id:u} of us){ const f=async q=>norm((await as(q,u,'select public.feed() f'))[0].f.sort((a,b)=>a.id<b.id?-1:1)); if(await f(src)===await f(db)) same++; } t('모든 사람에게 보이는 글이 예전과 똑같음',same===us.length,`${same}/${us.length}명`); }
const some=(await db.query('select id from public.profiles order by id limit 1')).rows[0].id;
t('되살린 뒤에도 표는 잠겨 있음',await as(db,some,'select * from private.posts')==='막힘'&&await as(db,some,'select * from private.consents')==='막힘');
t('되살린 뒤 새 글·새 신고가 됨',(await as(db,some,`select public.add_post('{"id":"99999999-0000-4000-8000-000000000001","kind":"pin","txt":"새 글","lat":37.5,"lng":126.7,"fuzzy":false,"vis":"all","n":0}'::jsonb) r`))[0].r==='ok'&&(!src||(await as(db,some,`select public.report('user','00000000-0000-4000-8000-000000000009','spam') r`))[0].r==='ok'));
{ const db2=await fresh(), x=JSON.parse(JSON.stringify(d)); if(x['private.posts'].length){ x['private.posts'].at(-1).vis='zz'; let e=0; try{ await restore(db2,x); }catch(_){ e=1; } t('망가진 백업은 통째로 되돌림(반만 들어가지 않음)',e===1&&(await db2.query('select count(*)::int c from public.profiles')).rows[0].c===0); } }
console.log('틀린 것',bad); process.exit(bad?1:0);
