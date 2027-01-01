// 돌보기(나쁜 말·고장 기록·연 날짜·다시 동의) 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 020_care.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql','016_more.sql','017_report_year.sql','018_report_again.sql','019_invite.sql','020_care.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, S=id('0f'), A=id('0a'), B=id('0b'), C=id('0c');
await db.exec(`insert into auth.users(id) values('${S}'),('${A}'),('${B}'),('${C}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows[0]?.r; }).catch(e=>'막힘: '+e.message.slice(0,60)); }
const one=(u,s)=>q('authenticated',u,`select ${s} r`), val=async s=>(await db.query(s)).rows[0].r;
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
const AG=`array['age','terms','privacy','location']`, join=(u,n,nm='이름')=>one(u,`public.sign_up('${n}','${nm}',${AG},'2026-12-31')`);
for(const [u,n] of [[S,'사장'],[A,'가가'],[B,'나나']]) await join(u,n); await db.exec(`insert into private.staff(uid) values('${S}')`);
const post=(u,i,txt)=>one(u,`public.add_post('${JSON.stringify({id:id(i),kind:'pin',txt,lat:37.5,lng:126.7,place:'책방',place_id:'11',fuzzy:false,here:false,vis:'all',n:0})}'::jsonb)`), cmt=(u,i,pid,txt)=>one(u,`public.add_cmt('${id(i)}','${id(pid)}','${txt}')`);
// ① 나쁜 말
t('보통 글·댓글은 그대로',[await post(A,'11','오늘 책방 좋았다'),typeof await one(A,`public.done_post('${id('11')}')`),await cmt(B,'21','11','저도 가 볼게요')],['ok','number','ok']);
t('나쁜 말이 든 글은 안 받음(띄어쓰기·기호를 끼워도, 영어 대문자도)',[await post(A,'12','아 씨발 진짜'),await post(A,'13','씨 . 발 진짜'),await post(A,'14','FUCK this'),await val('select count(*)::int r from private.posts')],/^\["막힘: badword","막힘: badword","막힘: badword",1\]$/);
t('나쁜 말이 든 댓글은 안 받음',[await cmt(B,'22','11','병 신 같네'),await val('select count(*)::int r from private.cmts')],['막힘: badword',1]);
t('닉네임·이름·소개도 막음, 보통 것은 됨',[await join(C,'씨발이'),await join(C,'다다','개새끼'),await join(C,'다다'),await one(C,`public.save_profile('다다','이름','병신같은 소개')`),await one(C,`public.save_profile('다다','이름','산책 좋아해요')`)],/^\["막힘: badword","막힘: badword","ok","막힘: badword","ok"\]$/);
t('비슷하지만 괜찮은 말은 통과(보지 마세요, 자지 않고, 시바견)',[await post(A,'15','이거 보지 마세요 자지 않고 시바견 산책')],['ok']);
t('글을 고쳐 나쁜 말을 넣는 것도 막힘(표에 직접)',await db.query(`update private.posts set txt='좆같다' where id='${id('11')}'`).then(()=>'들어감',e=>e.message),'badword');
t('낱말 목록은 로그인한 사람만, 표는 직접 못 봄',[(await one(A,'public.badwords()')).includes('병신'),await q('anon','','select public.badwords() r'),await q('authenticated',A,'select count(*) r from private.badwords'),await one(A,`private.bad_text('x')`)],/^\[true,"막힘: permission denied[^"]*","막힘: permission denied[^"]*","막힘: permission denied[^"]*"\]$/);
// ② 고장 기록
const err=(u,m,s='js/04-feed.js:10',v='01-01 18:00')=>one(u,`public.err_add('${m}','${s}','${v}','Chrome')`), care=()=>one(S,'public.ops_care()');
t('같은 고장은 한 줄로 모아 셈, 다른 고장은 다른 줄',[await err(A,'x is not defined'),await err(B,'x is not defined'),await err(A,'y is null'),(await care()).errs.map(e=>[e.msg,e.n]).sort()],['ok','ok','ok',[['x is not defined',2],['y is null',1]]]);
t('누가 보냈는지는 남기지 않음',Object.keys((await care()).errs[0]).sort(),['first','last','msg','n','src','ua','ver']);
for(let i=0;i<28;i++) await err(A,'z'+i); t('한 사람 하루 30번까지',[await err(A,'끝'),await err(B,'다른 사람은 됨')],['many','ok']);
t('긴 글은 잘라서, 빈 글·가입 안 한 사람·로그인 안 한 사람은 안 받음',[await err(B,'가'.repeat(900)),await val('select max(char_length(msg))::int r from private.errs'),await err(B,'  '),await one(id('0d'),`public.err_add('a','b','c','d')`),await q('anon','',`select public.err_add('a','b','c','d') r`)],/^\["ok",300,"none","none","막힘: permission denied[^"]*"\]$/);
// ③ 연 날짜
t('하루에 몇 번 열어도 한 줄',[await one(A,'public.hello()'),await one(A,'public.hello()'),await one(B,'public.hello()'),await val('select count(*)::int r from private.seen')],['ok','ok','ok',2]);
await db.exec(`update public.profiles set created_at=now()-interval '9 days' where id in('${A}','${B}'); insert into private.seen(uid,day) values('${A}',((now()-interval '8 days') at time zone 'Asia/Seoul')::date)`);
{ const c=await care(); t('운영자 숫자: 회원 수·오늘 연 사람·다음 날 다시 연 사람·한 주 뒤에도 여는 사람',[c.members,c.days.length,c.days[0].open,c.next,c.week],[4,14,2,{n:1,of:2},{n:2,of:2}]); t('숫자에 사람 번호·닉네임이 없음',/0000-4000|가가|나나/.test(JSON.stringify({...c,errs:[]})),false); }
t('운영자가 아니면 숫자·고장을 못 봄, 표도 못 봄',[await one(A,'public.ops_care()'),await q('authenticated',A,'select count(*) r from private.seen'),await q('authenticated',A,'select count(*) r from private.errs'),await q('anon','','select public.hello() r')],/^\["막힘: staff","막힘: permission denied[^"]*","막힘: permission denied[^"]*","막힘: permission denied[^"]*"\]$/);
await one(S,`public.ops_act('user','${B}','stop','')`); t('멈춘 계정은 연 날짜가 안 쌓임',[await db.exec(`delete from private.seen where uid='${B}'`).then(()=>1),await one(B,'public.hello()'),await val(`select count(*)::int r from private.seen where uid='${B}'`)],[1,'none',0]); await one(S,`public.ops_act('user','${B}','go','')`);
// ④ 다시 동의
const ver=u=>one(u,`public.my_state()->>'ver'`);
t('동의한 판을 알려 줌 → 새 판에 다시 동의 → 새 판',[await ver(A),await one(A,`public.agree_again(array['age','terms'],'2027-01-01')`),await ver(A),await one(A,`public.agree_again(${AG},'2027-01-01')`),await one(A,`public.agree_again(${AG},'2027-01-01')`),await ver(A),await val(`select count(*)::int r from private.consents where uid='${A}'`)],['2026-12-31','agree','2026-12-31','ok','ok','2027-01-01',8]);
t('이상한 판 이름·가입 안 한 사람·로그인 안 한 사람',[await one(A,`public.agree_again(${AG},'<b>')`),await one(id('0d'),`public.agree_again(${AG},'2027-01-01')`),await q('anon','',`select public.agree_again(${AG},'2027-01-01') r`)],/^\["agree","none","막힘: permission denied[^"]*"\]$/);
// 밤 청소
await db.exec(`update private.errs set last_at=now()-interval '31 days' where msg='y is null'; insert into private.seen(uid,day) values('${A}',current_date-200); update private.err_quota set day=day-5 where uid='${B}'`);
t('밤 청소: 30일 지난 고장·180일 지난 연 날짜·지난 한도를 지움',[(await q('service_role','','select public.srv_sweep() r'))>=3,await val(`select count(*)::int r from private.errs where msg='y is null'`),await val(`select count(*)::int r from private.seen where day<current_date-180`),await val(`select count(*)::int r from private.err_quota where uid='${B}'`)],[true,0,0,0]);
await one(A,'public.delete_me()'); t('탈퇴하면 연 날짜도 같이 지워짐',await val(`select count(*)::int r from private.seen where uid='${A}'`),0);
t('로그인 안 한 사람이 부를 수 있는 함수는 여전히 fest 하나',await val(`select coalesce(json_agg(p.proname order by p.proname),'[]') r from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and has_function_privilege('anon',p.oid,'execute')`),['fest']);
const {TABLES}=await import('../backup/backup.mjs'); const dump=await q('service_role','','select public.srv_dump() r');
t('백업 표가 TABLES와 같고 연 날짜가 담김',[Object.keys(dump).filter(k=>k.includes('.')).sort().join()===[...TABLES].sort().join(),Array.isArray(dump['private.seen'])],[true,true]);
console.log('틀린 것',bad); process.exit(bad?1:0);
