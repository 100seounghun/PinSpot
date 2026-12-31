// 처리한 뒤 다시 신고 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 018_report_again.test.mjs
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
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),S=id('0f');
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${S}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows[0]?.r; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=(u,s)=>q('authenticated',u,`select ${s} r`), sweep=()=>q('service_role','','select public.srv_sweep() r'), val=async s=>(await db.query(s)).rows[0].r;
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
for(const [u,n] of [[A,'가가'],[B,'나나'],[S,'사장']]) await one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`); await db.exec(`insert into private.staff(uid) values('${S}')`);
const post=async i=>{ await one(A,`public.add_post('${JSON.stringify({id:id(i),kind:'pin',txt:'글'+i,lat:37.5,lng:126.7,place:'책방',place_id:'11',fuzzy:false,here:false,vis:'all',n:0})}'::jsonb)`); await one(A,`public.done_post('${id(i)}')`); };
for(const i of ['11','12']) await post(i); const C=id('0c'); await db.exec(`insert into auth.users(id) values('${C}')`); await one(C,`public.sign_up('다다','이름',array['age','terms','privacy','location'],'2026-12-28')`);
const rep=(u,k,w,y='spam')=>one(u,`public.report('${k}','${w}','${y}')`), act=(k,w,a)=>one(S,`public.ops_act('${k}','${w}','${a}','')`), box=async d=>(await one(S,`public.ops_list(${d})`)).map(x=>[x.kind,x.target.slice(-2),x.n,x.reasons.join(),x.memo]), todo=async()=>(await one(S,'public.my_state()')).todo, rows=()=>val('select count(*)::int r from private.reports');
t('처음 신고',[await rep(B,'user',A),await box(false),await todo()],['ok',[['user','0a',1,'spam',null]],1]);
t('처리 전에 또 누르면 그대로 한 줄',[await rep(B,'user',A,'abuse'),await rows(),await todo()],['ok',1,1]);
t('문제없음 → 신고함에서 빠짐',[await act('user',A,'pass'),await box(false),await todo()],['ok',[],0]);
t('처리한 뒤 다시 신고하면 신고함에 다시 뜸(이번 이유로)',[await rep(B,'user',A,'abuse'),await box(false),await todo()],['ok',[['user','0a',1,'abuse',null]],1]);
t('예전 처리 기록도 그대로 남음',await box(true),[['user','0a',1,'spam','pass']]);
t('이번엔 멈추기 → 처리한 신고에는 마지막 처리가 보이고, 같은 사람은 한 명으로 셈',[await act('user',A,'stop'),await box(true)],['ok',[['user','0a',1,'abuse,spam','stop']]]);
await act('user',A,'go'); t('다시 쓰게 하기까지 됨',(await val(`select count(*)::int r from private.stops`)),0);
t('세 번째까지 받음',[await rep(B,'user',A),await todo()],['ok',1]); await act('user',A,'pass');
t('같은 것 하루 네 번째는 안 받고, 받았다고 하지 않음',[await rep(B,'user',A),await todo()],['many',0]);
t('다른 사람의 신고는 상관없이 받음',[await rep(C,'user',A),await box(false)],['ok',[['user','0a',1,'spam',null]]]);
await act('user',A,'pass'); t('두 사람이 신고했던 것은 2명',(await box(true))[0].slice(0,3),['user','0a',2]);
await db.exec(`update private.reports set at=at-interval '25 hours'`); t('하루가 지나면 다시 받음',[await rep(B,'user',A),await todo()],['ok',1]);
t('글도 같음: 가렸다가 푼 글을 다시 신고',[await rep(B,'post',id('11')),await act('post',id('11'),'hide'),await rep(B,'post',id('11')),await act('post',id('11'),'show'),await rep(B,'post',id('11')),(await box(false)).filter(x=>x[0]==='post')],['ok','ok','none','ok','ok',[['post','11',1,'spam',null]]]);
t('나를 신고 못 함·운영자 아닌 사람은 신고함 못 봄·로그인 안 하면 신고 못 함',[await rep(A,'user',A),await one(B,'public.ops_list(false)'),await q('anon','',`select public.report('user','${A}','spam') r`)],/\["bad","막힘: staff","막힘: permission denied/);
await one(B,`public.delete_me()`); await one(C,`public.delete_me()`); t('신고한 사람들이 탈퇴해도 신고는 남고 부딪치지 않음',(await rows())>=6,true);
console.log('틀린 것',bad); process.exit(bad?1:0);
