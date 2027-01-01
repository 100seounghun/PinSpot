// 탈퇴 표시·신고된 사진·밤 청소·백업 문이 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 009_keep.test.mjs
import {PGlite} from '@electric-sql/pglite'; import fs from 'fs';
const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; create table auth.users(id uuid primary key,aud text,role text,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz default now(),last_sign_in_at timestamptz); create table auth.identities(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade,provider text,provider_id text,identity_data jsonb default '{}',created_at timestamptz default now(),unique(provider,provider_id)); grant usage on schema auth to anon,authenticated;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$; grant execute on function auth.uid() to anon,authenticated;
 grant usage on schema public to anon,authenticated,service_role;
 create schema storage; grant usage on schema storage to anon,authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,created_at timestamptz default now(),unique(bucket_id,name)); alter table storage.objects enable row level security; grant all on storage.objects to anon,authenticated;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql','016_more.sql','017_report_year.sql','018_report_again.sql','019_invite.sql','020_care.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),C=id('0c'),D=id('0d');
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${C}'),('${D}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=async(u,sql)=>{ const r=await q('authenticated',u,`select ${sql} r`); return Array.isArray(r)?(typeof r[0].r==='bigint'?Number(r[0].r):r[0].r):r; };
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,150)); }
const no=/막힘/;
for(const [u,n] of [[A,'가가'],[B,'나나'],[D,'라라']]) await one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`);
const base={kind:'pin',txt:'글',lat:37.50747,lng:126.71112,place:'골목책방',place_id:'11',fuzzy:false,here:false,vis:'all',n:0};
const add=(u,i,o={})=>one(u,`public.add_post('${JSON.stringify({...base,...o,id:id(i)})}'::jsonb)`);
const done=(u,i)=>one(u,`public.done_post('${id(i)}')`), post=async(u,i,o)=>{ const r=await add(u,i,o); return r==='ok'?await done(u,i)>0:r; };
const feed=u=>one(u,'public.feed()'), sees=async(u,i)=>(await feed(u)).some(p=>p.id===id(i));
const put=(u,o,i,k=0)=>q('authenticated',u,`insert into storage.objects(bucket_id,name) values('posts','${o}/${id(i)}/${k}.jpg')`);
const pics=async(u,i,role='authenticated')=>{ const r=await q(role,u,`select name from storage.objects where bucket_id='posts' and name like '%${id(i)}%'`); return Array.isArray(r)?r.length:r; };
const db1=async s=>(await db.query(s)).rows, val=async s=>Object.values((await db1(s))[0]||{})[0];
const E=id('0e'), W=id('0f');
await db.exec(`insert into auth.users(id) values('${E}'),('${W}'); insert into auth.identities(user_id,provider,provider_id) values('${A}','kakao','1111111111'),('${B}','kakao','2222222222'),('${B}','google','222222222222222222222'),('${C}','google','3'),('${D}','kakao','4444444444'),('${W}','kakao','9')`);
const join=(u,n)=>one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`);
await join(C,'다다'); await join(W,'바바'); await db.exec(`insert into private.staff(uid) values('${W}')`);
const svc=async sql=>{ const r=await q('service_role','',`select ${sql} r`); return Array.isArray(r)?r.map(x=>x.r):r; };
const rpt=(u,k,x,why='abuse')=>one(u,`public.report('${k}','${x}','${why}')`), act=(k,x,a,m='')=>one(W,`public.ops_act('${k}','${x}','${a}','${m}')`);
const list=async(done=false)=>one(W,`public.ops_list(${done})`), rm=(u,i)=>q('authenticated',u,`delete from storage.objects where bucket_id='posts' and name like '${u}/${id(i)}/%' returning name`);
const files=async i=>Number(await val(`select count(*) from storage.objects where name like '%${id(i)}%'`));

// ② 신고된 사진
await add(B,'21',{n:2}); await put(B,B,'21',0); await put(B,B,'21',1); await done(B,'21');
await add(B,'22',{n:1}); await put(B,B,'22',0); await done(B,'22');
t('신고',await rpt(A,'post',id('21')),'ok');
t('신고 안 된 내 사진은 지워짐',[(await rm(B,'22')).length,await files('22')],[1,0]);
t('신고된 내 사진은 못 지움',[(await rm(B,'21')).length,await files('21')],[0,2]);
t('내 사진 목록에도 안 나옴',await q('authenticated',B,'select public.my_files() f'),[]);
t('글이 있는 동안은 글쓴이에게 보임',await pics(B,'21'),2);
await one(B,`public.del_post('${id('21')}')`);
t('글을 지운 뒤 글쓴이에게 안 보임',await pics(B,'21'),0); t('다른 사람에게도 안 보임',[await pics(A,'21'),await pics(D,'21')],[0,0]); t('로그인 안 한 사람',await pics('','21','anon'),0);
t('운영자에게는 보임',await pics(W,'21'),2);
{ const x=(await list()).find(y=>y.target===id('21')); t('신고함에 지운 글의 사진도',[x.files.length,x.alive,x.gone,x.back],[2,false,false,0]); }
await db.exec(`update storage.objects set created_at=now()-interval '3 days'`);
t('처리 전에는 청소 대상이 아님',await svc('public.srv_trash()'),[]);
t('처리',await act('post',id('21'),'pass'),'ok'); t('처리한 날도 아직 남김',await svc('public.srv_trash()'),[]);
await db.exec(`update private.reports set done_at=now()-interval '29 days'`); t('29일째도 남김',await svc('public.srv_trash()'),[]);
await db.exec(`update private.reports set done_at=now()-interval '31 days'`); t('31일째엔 청소 대상',(await svc('public.srv_trash()')).length,2);
t('31일 뒤엔 운영자 목록만 보고 지우는 건 서버만',await q('authenticated',W,`delete from storage.objects where name like '%${id('21')}%' returning 1`),[]);
await db.exec(`delete from storage.objects where name like '%${id('21')}%'`);
// ③ 청소: 쓰는 사진은 절대 안 고른다
await add(A,'31',{n:2}); await put(A,A,'31',0); await put(A,A,'31',1); await done(A,'31'); await add(A,'32',{n:1}); await put(A,A,'32',0);   // 32 = 올리는 중
await add(A,'33',{n:1}); await put(A,A,'33',0); await done(A,'33');
await db.exec(`insert into storage.objects(bucket_id,name) values('posts','${A}/${id('31')}/r1-0.jpg'),('posts','${A}/${id('39')}/0.jpg'),('posts','${B}/${id('31')}/0.jpg'),('posts','${A}/${id('33')}/r1-0.jpg'),('posts','${A}/${id('33')}/r2-0.jpg'); insert into private.edits(pid,rev,n,p) values('${id('33')}',2,1,'{}'); update private.posts set rev=1 where id='${id('33')}'`);
t('방금 올라온 것은 안 고름',await svc('public.srv_trash()'),[]);
await db.exec(`update storage.objects set created_at=now()-interval '2 days'`);
t('안 쓰는 것만 고름',await svc('public.srv_trash()'),[`${A}/${id('31')}/r1-0.jpg`,`${A}/${id('33')}/0.jpg`,`${A}/${id('39')}/0.jpg`,`${B}/${id('31')}/0.jpg`]);

// ① 다시 가입한 사람
t('차단',await one(A,`public.block_user('${B}')`),'ok'); await db.exec(`update private.reports set memo=null,done_at=null`);
t('아무 일 없던 사람은 표시를 남기지 않음',[await one(D,'public.delete_me()'),Number(await val('select count(*) from private.gone'))],[null,0]);
await rpt(A,'user',B,'other'); t('멈추기',await act('user',B,'stop','비방'),'ok'); await db.exec(`update private.reports set memo=null,done_at=null`);
await one(B,'public.delete_me()');
t('탈퇴한 사람의 것은 사라짐',[Number(await val(`select count(*) from public.profiles where id='${B}'`)),Number(await val(`select count(*) from private.blocks where who='${B}'`))],[0,0]);
t('로그인마다 표시 하나씩',Number(await val('select count(*) from private.gone')),2);
t('표시에 번호가 그대로 들어 있지 않음',JSON.stringify(await db1('select * from private.gone')).includes('2222222222'),false);
{ const x=(await list()).find(y=>y.uid===B); t('신고함에는 탈퇴한 사람으로 남음',[x.gone,x.nick],[true,'나나']); }
await db.exec(`insert into auth.users(id) values('${E}') on conflict do nothing; insert into auth.identities(user_id,provider,provider_id) values('${E}','google','222222222222222222222')`);
t('다른 로그인 방법(구글)으로 다시 가입',await join(E,'새이름'),'ok');
t('차단이 이어짐',Number(await val(`select count(*) from private.blocks where uid='${A}' and who='${E}'`)),1); t('서로 글이 안 보임',[await sees(E,'31'),(await feed(A)).some(p=>p.uid===E)],[false,false]);
t('멈춤도 이어짐',(await one(E,'public.my_state()')).stop.why,'비방'); t('멈춘 채로는 글을 못 씀',await add(E,'41'),/막힘|bad|none|stop/);
t('쓴 표시는 지워짐(카카오 쪽만 남음)',Number(await val('select count(*) from private.gone')),1);
await rpt(C,'user',E); { const x=(await list()).find(y=>y.uid===E); t('신고함에 예전 신고 수',x.back,1); }
await one(E,'public.delete_me()'); t('또 탈퇴해도 이어짐',Number(await val('select max(n) from private.gone')),2);
const F=id('1a'); await db.exec(`update private.gone set at=now()-interval '7 months'; insert into auth.users(id) values('${F}'); insert into auth.identities(user_id,provider,provider_id) values('${F}','google','222222222222222222222')`);
await join(F,'일곱달뒤'); t('6개월이 지나면 새 사람',[Number(await val(`select count(*) from private.blocks where who='${F}'`)),(await one(F,'public.my_state()')).stop],[0,null]);
await one(F,'public.delete_me()');
t('6개월 지난 표시는 밤에 지움',[(await svc('public.srv_sweep()'))[0]>0,Number(await val('select count(*) from private.gone'))],[true,0]);
await db.exec(`insert into private.gone(key,blockers) values(private.id_key('google','3'),array['${id('99')}'::uuid]); delete from auth.users where id='${C}'; insert into auth.users(id) values('${id('1b')}'); insert into auth.identities(user_id,provider,provider_id) values('${id('1b')}','google','3')`);
t('차단했던 사람이 이미 탈퇴했으면 그냥 가입',await join(id('1b'),'다다'),'ok');
await db.exec(`insert into private.reports(by_uid,kind,target,target_uid,reason,done_at,memo) values('${A}','user','${id('1b')}','${id('1b')}','spam',now(),'pass')`); await one(id('1b'),'public.delete_me()'); t('문제없음으로 끝난 신고만 있으면 표시를 남기지 않음',Number(await val('select count(*) from private.gone')),0);

// ④ 아무나 못 부르는 문
const K='k'.repeat(64); await db.exec(`insert into private.keys(name,hash) values('backup',private.fp('${K}'))`);
t('맞는 열쇠',await svc(`public.srv_key('backup','${K}')`),[true]); t('틀린 열쇠·짧은 열쇠·없는 이름·빈 값',[...await svc(`public.srv_key('backup','${'x'.repeat(64)}')`),...await svc(`public.srv_key('backup','k')`),...await svc(`public.srv_key('salt',(repeat('a',64)))`),...await svc(`public.srv_key(null,null)`)],[false,false,false,false]);
t('밤 청소 열쇠로 백업은 안 됨',await svc(`public.srv_key('backup','${await val(`select val from private.keys where name='night'`)}')`),[false]);
for(const [n,sql] of [['백업 받기','public.srv_dump()'],['청소 목록','public.srv_trash()'],['열쇠 확인',"public.srv_key('backup','"+K+"')"],['표시 지우기','public.srv_sweep()'],['시각 적기',"public.srv_mark('backup',1)"],['안쪽 함수','private.dump_all()'],['안쪽 함수 2',`private.remember('${A}')`],['안쪽 함수 3',`private.welcome_back('${A}')`],['안쪽 함수 4',"private.id_key('kakao','1')"]])
  t(n+': 회원·운영자·로그인 안 한 사람은 못 부름',[await one(A,sql),await one(W,sql),await q('anon','',`select ${sql} r`)].map(x=>no.test(x)),[true,true,true]);
for(const x of ['keys','gone','came_back']) t(x+' 표는 잠김',[await q('authenticated',W,`select * from private.${x}`),await q('anon','',`select * from private.${x}`),await q('service_role','',`select * from private.${x}`)].map(y=>no.test(y)),[true,true,true]);
{ const {TABLES,dumpSql}=await import(fs.existsSync(new URL('./backup.mjs',import.meta.url))?'./backup.mjs':'../backup/backup.mjs'); const a=(await svc('public.srv_dump()'))[0], b=(await db1(dumpSql(TABLES)))[0].d; delete a.at; delete b.at; t('서버의 백업 덩어리 = backup.mjs의 것',JSON.stringify(a)===JSON.stringify(b)&&TABLES.every(x=>x in a),true); t('백업에 열쇠·탈퇴 표시는 없음','private.keys' in a||'private.gone' in a||JSON.stringify(a).includes(await val(`select val from private.keys where name='salt'`)),false);
  const all=(await db1(`select table_schema||'.'||table_name t from information_schema.tables where table_schema in ('public','private') and table_type='BASE TABLE'`)).map(r=>r.t).filter(x=>!TABLES.includes(x)).sort(); t('백업에서 빠진 표는 일부러 뺀 것뿐(축제·나쁜 말 표·고장 기록은 언제든 다시 생긴다)',all,['private.badwords','private.edits','private.err_quota','private.errs','private.fest','private.gone','private.keys']); }
await svc("public.srv_mark('backup',3)"); t('운영자 화면에 마지막 백업 시각',[(await one(W,'public.my_state()')).bak.last>0,(await one(A,'public.my_state()')).bak,(await one(A,'public.my_state()')).todo],[true,null,null]);
console.log('틀린 것',bad); process.exit(bad?1:0);
