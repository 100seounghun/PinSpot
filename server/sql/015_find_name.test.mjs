// 이름으로 사람 찾기가 새는지 시험: 한 폴더에 모든 .sql과 같이 두고 node 015_find_name.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),C=id('0c'),D=id('0d'),E=id('0e'),N=id('0f');
await db.exec(`insert into auth.users values('${A}'),('${B}'),('${C}'),('${D}'),('${E}'),('${N}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=async(u,sql)=>{ const r=await q('authenticated',u,`select ${sql} r`); return Array.isArray(r)?r[0].r:r; };
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,150)); }
for(const [u,n,r] of [[A,'밤산책','백승훈'],[B,'승훈','김철수'],[C,'커피콩','승훈'],[D,'승훈이네','박 승 훈'],[E,'Minji','Kim Minji']]) await one(u,`public.sign_up('${n}','${r}',array['age','terms','privacy','location'],'2026-12-31')`);
const f=async(u,x)=>{ const r=await one(u,`public.find_people('${x}')`); return Array.isArray(r)?r.map(p=>p.nick):r; };
t('순서: 닉네임 같음 → 이름 같음 → 시작 → 들어 있음',await f(E,'승훈'),['승훈','커피콩','승훈이네','밤산책']);
t('나는 안 나옴',await f(A,'승훈'),['승훈','커피콩','승훈이네']);
t('이름에 띄어쓰기가 있어도',await f(A,'박승훈'),['승훈이네']); t('띄어 쳐도',await f(E,'백 승훈'),['밤산책']);
t('영어 대소문자',await f(A,'KIM'),['Minji']); t('빈 말·기호만',[await f(A,''),await f(A,'%'),await f(A,'_')],[[],[],[]]);
t('돌려주는 칸은 셋뿐',await one(E,`public.find_people('커피콩')`),[{uid:C,name:'승훈',nick:'커피콩'}]);
await one(C,'public.set_private(true)'); t('비공개 계정도 찾힘(요청해야 하니까)',await f(E,'커피콩'),['커피콩']);
await one(C,`public.block_user('${E}')`); t('차단한 사이는 양쪽 다 안 나옴',[await f(E,'승훈'),await f(C,'Minji')],[['승훈','승훈이네','밤산책'],[]]);
await db.exec(`delete from public.profiles where id='${D}'`); t('탈퇴한 사람',await f(E,'박승훈'),[]);
t('로그인 안 한 사람',await q('anon','',`select public.find_people('승훈')`),/막힘/); t('가입을 안 마친 사람',await f(N,'승훈'),[]);
t('서버 안쪽 표를 직접은 못 봄',await q('anon','',`select name from public.profiles`),/막힘|\[\]/);
console.log(bad?`★ ${bad}가지 틀림`:'모두 맞음'); process.exit(bad?1:0);
