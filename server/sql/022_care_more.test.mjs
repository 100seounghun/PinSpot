// 돌보기(나쁜 말·고장 기록·연 날짜·다시 동의) 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 022_care_more.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql','016_more.sql','017_report_year.sql','018_report_again.sql','019_invite.sql','020_care.sql','021_ck_when.sql','022_care_more.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, S=id('0f'), A=id('0a'), B=id('0b'), C=id('0c'), H=id('0e');
await db.exec(`insert into auth.users(id) values('${S}'),('${A}'),('${B}'),('${C}'),('${H}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows[0]?.r; }).catch(e=>'막힘: '+e.message.slice(0,60)); }
const one=(u,s)=>q('authenticated',u,`select ${s} r`);
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,200)); }
const AG=`array['age','terms','privacy','location']`;
for(const [u,n] of [[S,'사장'],[A,'가가'],[B,'나나'],[C,'다다']]) await one(u,`public.sign_up('${n}','이름',${AG},'2027-01-01')`);   // H는 로그인만 하고 가입을 못 끝냄
await db.exec(`insert into private.staff(uid) values('${S}')`);
const post=async(u,i,kind)=>{ await one(u,`public.add_post('${JSON.stringify({id:id(i),kind,txt:'글',lat:37.5,lng:126.7,place:'책방',place_id:'11',fuzzy:false,here:false,vis:'all',n:0})}'::jsonb)`); return one(u,`public.done_post('${id(i)}')`); };
const more=()=>one(S,'public.ops_more()');
t('아무것도 없을 때',await more(),{did:{ck:0,fw:0,post:0,members:4},half:1,week:{pin:0,who:0,moment:0},react:{n:0,of:0}});
await post(A,'11','pin'); await post(A,'12','moment'); await post(B,'13','pin');
await db.exec(`update private.posts set ts=now()-interval '9 days' where id='${id('13')}'`);
await one(A,`public.like_post('${id('11')}',true)`);                 // 자기 글에 자기가 누른 하트는 반응이 아님
await one(C,`public.add_cmt('${id('21')}','${id('13')}','좋네요')`);  // 남이 단 댓글은 반응
await one(C,`public.follow('${A}')`); await one(B,`public.check_in(37.5,126.7,'책방','11',null,'me')`);
const m=await more(); t('글 쓴 사람·이번 주·반응·가입 못 끝낸 사람',[m.did.members,m.did.post,m.week,m.react,m.half],[4,2,{pin:1,who:1,moment:1},{n:1,of:3},1]);
t('팔로우한 사람·체크인한 사람',[m.did.fw,m.did.ck],[1,1]);
t('숫자에 사람 번호·닉네임이 없음',/0000-4000|가가|나나|다다/.test(JSON.stringify(m)),false);
t('운영자가 아니면·로그인 안 했으면 못 봄',[await one(A,'public.ops_more()'),await q('anon','','select public.ops_more() r'),await one(A,'private.ops_more()')],/^\["막힘: staff","막힘: permission denied[^"]*","막힘: staff"\]$/);
t('로그인 안 한 사람이 부를 수 있는 함수는 여전히 fest 하나',(await db.query(`select coalesce(json_agg(p.proname order by p.proname),'[]') r from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and has_function_privilege('anon',p.oid,'execute')`)).rows[0].r,['fest']);
console.log('틀린 것',bad); process.exit(bad?1:0);
