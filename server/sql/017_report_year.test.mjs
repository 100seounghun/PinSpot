// 신고 기록 1년 보관 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 017_report_year.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql','016_more.sql','017_report_year.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),S=id('0f');
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${S}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows[0]?.r; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=(u,s)=>q('authenticated',u,`select ${s} r`), sweep=()=>q('service_role','','select public.srv_sweep() r'), val=async s=>(await db.query(s)).rows[0].r;
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
for(const [u,n] of [[A,'가가'],[B,'나나'],[S,'사장']]) await one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`); await db.exec(`insert into private.staff(uid) values('${S}')`);
const post=async i=>{ await one(A,`public.add_post('${JSON.stringify({id:id(i),kind:'pin',txt:'글'+i,lat:37.5,lng:126.7,place:'책방',place_id:'11',fuzzy:false,here:false,vis:'all',n:0})}'::jsonb)`); await one(A,`public.done_post('${id(i)}')`); };
for(const i of ['11','12','13','14']) await post(i);
const rep=(k,w)=>one(B,`public.report('${k}','${w}','abuse')`), act=(k,w,a)=>one(S,`public.ops_act('${k}','${w}','${a}','')`), left=async()=>(await db.query(`select target t from private.reports order by target`)).rows.map(r=>r.t.slice(-2)), logs=()=>val('select count(*)::int r from private.ops_log');
for(const i of ['11','12','13','14']) await rep('post',id(i));
await act('post',id('11'),'pass'); await act('post',id('12'),'hide'); await act('post',id('13'),'pass');   // 14는 아직 처리 안 함
await db.exec(`update private.reports set at=now()-interval '3 years'; update private.reports set done_at=now()-interval '366 days' where target in ('${id('11')}','${id('12')}'); update private.reports set done_at=now()-interval '364 days' where target='${id('13')}'; update private.ops_log set at=now()-interval '366 days' where target<>'${id('13')}'`);
t('치우기 전',[await left(),await logs()],[['11','12','13','14'],3]);
t('지운 수',await sweep(),2); t('처리한 지 1년 지난 것만 지워짐 — 364일 된 것·가려 둔 글·처리 안 한 3년 된 신고는 남음',await left(),['12','13','14']); t('처리 기록도 같이(남은 신고의 기록은 남음)',await logs(),2);
t('한 번 더 돌려도 그대로',[await sweep(),await left()],[0,['12','13','14']]);
t('가려 둔 글은 여전히 신고함에서 풀 수 있음',[(await one(S,'public.ops_list(true)')).some(x=>x.target===id('12')&&x.hidden),await act('post',id('12'),'show')],[true,'ok']);
await db.exec(`update private.ops_log set at=now()-interval '366 days'`); await sweep(); t('풀고 나면 다음 밤에 지워짐',[await left(),await logs()],[['13','14'],1]);
// 멈춘 계정
await rep('user',A); await act('user',A,'stop'); await db.exec(`update private.reports set done_at=now()-interval '5 years' where done_at is not null; update private.ops_log set at=now()-interval '5 years'`);
await sweep(); t('멈춰 둔 사람의 기록은 5년이 지나도 남음',(await left()).length,3); t('이유도 그대로 보임',(await one(A,'public.my_state()')).stop!==null,true);
await act('user',A,'go'); await db.exec(`update private.ops_log set at=now()-interval '5 years'`); await sweep(); t('풀어 주면 지워지고 처리 안 한 신고만 남음',[await left(),await logs()],[['14'],0]);
// 지워진 글의 신고
await db.exec(`delete from private.posts where id='${id('14')}'; update private.reports set done_at=now()-interval '2 years'`); await sweep(); t('글이 이미 지워졌어도 기록은 1년 뒤 지워짐',await left(),[]);
t('예전 일도 그대로: 6개월 지난 탈퇴 표시',await (async()=>{ await db.exec(`insert into private.gone(key,blockers,n,at) values('k1','{}',1,now()-interval '7 months'),('k2','{}',1,now())`); await sweep(); return val('select string_agg(key,\',\') r from private.gone'); })(),'k2');
for(const [n,r,u] of [['회원','authenticated',A],['운영자','authenticated',S],['로그인 안 한 사람','anon','']]) t(n+'은 청소를 못 부름',[await q(r,u,'select public.srv_sweep() r'),await q(r,u,'select private.sweep() r'),await q(r,u,`select private.still_held('user','${A}','${A}') r`)].map(x=>/막힘/.test(x)),[true,true,true]);
console.log(bad?`★ 틀린 것 ${bad}`:'모두 맞음'); process.exit(bad?1:0);
