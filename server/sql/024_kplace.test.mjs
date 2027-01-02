// 카카오 장소를 다시 찾는 열쇠가 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 024_kplace.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','019_invite.sql','020_care.sql','021_ck_when.sql','022_care_more.sql','023_mine_any.sql','024_kplace.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));

const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),C=id('0c');
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${C}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=async(u,sql)=>{ const r=await q('authenticated',u,`select ${sql} r`); return Array.isArray(r)?r[0].r:r; };
const svc=async sql=>{ const r=await q('service_role','',`select ${sql} r`); return Array.isArray(r)?r[0].r:r; };
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
for(const [u,n] of [[A,'가가'],[B,'나나']]) await one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`);
const put=(u,pid,qq,cat,la,lo,r=0,home=false,fix=false)=>svc(`public.srv_kp_put('${u}','${pid}',${qq==null?'null':`'${qq}'`},${cat==null?'null':`'${cat}'`},${la},${lo},${r},${home},${fix})`);

// 서버 함수만 적고 읽는다
t('서버 함수가 열쇠를 적는다(검색어)',await put(A,'111','부평 스타벅스',null,37.4912,126.7234),'ok');
t('서버 함수가 열쇠를 적는다(가게 종류+자리)',await put(A,'222',null,'CE7',37.4895,126.7235,200),'ok');
t('서버 함수가 읽으면 열쇠가 온다',await svc(`public.srv_kp_get('${A}',array['111','222','999'])`),{keys:{'111':{q:'부평 스타벅스',r:0,la:37.4912,lo:126.7234},'222':{r:200,la:37.4895,lo:126.7235,cat:'CE7'}}});
t('이미 있으면 그대로 둔다',[await put(B,'111','다른 말',null,37.1,127.1),(await svc(`public.srv_kp_get('${B}',array['111'])`)).keys['111'].q],['ok','부평 스타벅스']);
t('더 안 나올 때만 바꾼다(fix)',[await put(B,'111','스타벅스 부평역점',null,37.49,126.72,0,false,true),(await svc(`public.srv_kp_get('${B}',array['111'])`)).keys['111'].q],['ok','스타벅스 부평역점']);
t('집 표시는 한 번 켜지면 안 꺼진다',[await put(A,'333','아파트',null,37.5,126.7,300,true),await put(B,'333','아파트',null,37.5,126.7,300,false),(await db.query(`select home from private.kplaces where pid='333'`)).rows[0].home],['ok','ok',true]);
t('누가 적었는지 남지 않는다(칸 이름)',(await db.query(`select string_agg(column_name,',' order by ordinal_position) c from information_schema.columns where table_schema='private' and table_name='kplaces'`)).rows[0].c,'pid,q,cat,blat,blng,rad,home,at');

// 회원·남·로그인 안 한 사람은 열쇠를 못 본다
t('회원이 표를 직접 읽으면 막힘',await q('authenticated',B,'select * from private.kplaces'),/막힘/);
t('로그인 안 한 사람이 표를 직접 읽으면 막힘',await q('anon','','select * from private.kplaces'),/막힘/);
t('회원이 열쇠 읽기 함수를 부르면 막힘',await q('authenticated',B,`select public.srv_kp_get('${B}',array['111'])`),/막힘/);
t('회원이 열쇠 읽기 함수(안쪽)를 부르면 막힘',await q('authenticated',B,`select private.kp_get('${B}',array['111'])`),/막힘/);
t('회원이 열쇠 적기 함수를 부르면 막힘',await q('authenticated',B,`select public.srv_kp_put('${B}','444','집 앞',null,37.5,126.7,0,false,false)`),/막힘/);
t('로그인 안 한 사람이 열쇠 읽기 함수를 부르면 막힘',await q('anon','',`select public.srv_kp_get('${A}',array['111'])`),/막힘/);
t('로그인 안 한 사람이 하루 한도 표를 읽으면 막힘',await q('anon','','select * from private.kp_quota'),/막힘/);
t('회원은 열쇠가 있는 번호인지만 안다',await one(B,`public.kp_has(array['111','222','999'])`),['111','222']);
t('로그인 안 한 사람은 그것도 못 묻는다',await q('anon','',`select public.kp_has(array['111'])`),/막힘/);
t('회원이 부를 수 있는 함수 가운데 검색어·자리를 돌려주는 것이 없다',(await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and has_function_privilege('authenticated',p.oid,'execute') and (p.prosrc like '%kplaces%')`)).rows.map(r=>r.proname).sort(),['kp_has']);

// 회원이 아닌 사람, 멈춘 계정, 너무 많이
t('가입 안 한 사람 번호로는 열쇠를 안 준다',await svc(`public.srv_kp_get('${C}',array['111'])`),{no:'member'});
t('가입 안 한 사람 번호로는 못 적는다',await put(C,'555','어디',null,37.5,126.7),'member');
await db.exec(`insert into private.stops(uid) values('${B}')`).catch(async()=>{ const c=(await db.query(`select string_agg(column_name,',') c from information_schema.columns where table_schema='private' and table_name='stops'`)).rows[0].c; console.log('stops 칸:',c); });
t('멈춘 계정에는 열쇠를 안 준다',await svc(`public.srv_kp_get('${B}',array['111'])`),{no:'member'});
t('한 번에 40곳 넘게는 안 된다',await svc(`public.srv_kp_get('${A}',(select array_agg(g::text) from generate_series(1,41) g))`),{no:'many'});
await db.exec(`update private.kp_quota set n=2990 where uid='${A}'`);
t('하루 3,000곳까지',[(await svc(`public.srv_kp_get('${A}',array['111','222'])`)).no||'ok',(await svc(`public.srv_kp_get('${A}',(select array_agg(g::text) from generate_series(1,20) g))`)).no],['ok','quota']);
await db.exec(`update private.kp_quota set day=day-3`);
t('날이 바뀌면 다시 센다',[(await svc(`public.srv_kp_get('${A}',array['111'])`)).no||'ok',(await db.query(`select count(*)::int n from private.kp_quota`)).rows[0].n],['ok',1]);

// 잘못된 값
t('번호는 숫자만',await put(A,"12ab",'말',null,37.5,126.7),/막힘/);
t('검색어도 종류도 없으면 안 된다',await put(A,'666',null,null,37.5,126.7),/막힘/);
t('우리나라 밖 자리는 안 된다',await put(A,'667','말',null,10,126.7),/막힘/);
t('로그인 안 한 사람이 부를 수 있는 함수는 늘지 않았다',(await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon',p.oid,'execute') order by 1`)).rows.map(r=>r.proname).filter(x=>x!=='fest'),[]);
t('백업에 열쇠가 들어간다',Object.keys(await svc('public.srv_dump()')).includes('private.kplaces'),true);
console.log(bad?`\n틀린 것 ${bad}가지`:'\n모두 맞음');
