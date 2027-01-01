// 프로필 사진이 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 013_avatar.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','019_invite.sql','020_care.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),C=id('0c'),D=id('0d'),E=id('0e');
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${C}'),('${D}'),('${E}')`);
let bad=0; const no=/막힘/;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=async(u,sql)=>{ const r=await q('authenticated',u,`select ${sql} r`); return Array.isArray(r)?r[0].r:r; };
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
for(const [u,n] of [[A,'가가'],[B,'나나'],[C,'다다'],[D,'라라']]) await one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`);
const jpg=(n,extra='')=>Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.from(extra),Buffer.alloc(n,7)]).toString('base64');
const P1=jpg(3000), P2=jpg(3001), sv=v=>v===null?'null':`'${v}'`;
const set=(u,i)=>one(u,`public.set_avatar(${sv(i)})`), get=(u,o)=>one(u,`public.avatars('${JSON.stringify(o)}'::jsonb)`);
const see=async(u,o)=>{ const r=await get(u,{[o]:'0'}); return Array.isArray(r)?r.map(x=>x.img===P1?'P1':x.img===P2?'P2':x.img):r; };
// ① 넣기·바꾸기·지우기
t('사진 없는 사람은 답에 없음',await see(B,A),[]);
const v1=await set(A,P1); t('넣으면 번호',v1>1e12,true);
t('나도 남도 본다',[await see(A,A),await see(B,A)],[['P1'],['P1']]);
t('번호가 같으면 사진은 안 보냄',(await get(B,{[A]:String(v1)}))[0],{v:v1,img:null,uid:A});
const v2=await set(A,P2); t('바꾸면 번호가 커지고 새 사진',[v2>v1,await see(B,A),(await get(B,{[A]:String(v1)}))[0].img===P2],[true,['P2'],true]);
t('남의 사진은 못 바꿈(내 것만 바뀜)',[await set(B,P1)>0,await see(A,B),await see(B,A)],[true,['P1'],['P2']]);
t('지우면 아무에게도',[await set(A,null),await see(B,A),await see(A,A)],[0,[],[]]);
const v3=await set(A,P1); t('지웠다 다시 넣어도 번호는 커짐',v3>v2,true);
// ② 받지 않는 것
t('JPEG가 아님·위치 정보가 숨은 사진·글자·너무 큼·너무 작음·빈 값',[await set(A,Buffer.alloc(3000,65).toString('base64')),await set(A,jpg(3000,'xxExif')),await set(A,'<script>alert(1)</script>'.repeat(20)),await set(A,jpg(70000)),await set(A,'/9j/'),await set(A,'')],[-1,-1,-1,-1,-1,-1]);
t('svg·html을 섞어도',[await set(A,P1+'" onerror="x'),await set(A,'data:image/jpeg;base64,'+P1)],[-1,-1]);
t('못 받은 뒤에도 원래 사진 그대로',await see(B,A),['P1']);
// ③ 볼 수 없는 사이
await one(A,`public.block_user('${B}')`); t('차단하면 서로 안 보임(없는 것과 같은 답)',[await see(B,A),await see(A,B),await get(B,{[A]:String(v3)})],[[],[],[]]); t('다른 사람은 그대로',await see(C,A),['P1']); await one(A,`public.unblock_user('${B}')`); t('풀면 다시',await see(B,A),['P1']);
await db.exec(`update public.profiles set is_private=true where id='${A}'`); t('비공개 계정의 사진은 닉네임처럼 보임',await see(B,A),['P1']); await db.exec(`update public.profiles set is_private=false where id='${A}'`);
await db.exec(`insert into private.stops(uid,why) values('${A}','시험')`); t('멈춘 계정: 남에게 안 보이고 스스로도 못 바꿈',[await see(B,A),await see(A,B),await set(A,P2)],[[],[],-3]); await db.exec(`delete from private.stops where uid='${A}'`);
t('가입 안 끝낸 사람',[await see(E,A),await set(E,P1)],[[],-3]);
t('로그인 안 한 사람',[await q('anon','',`select public.avatars('{}'::jsonb)`),await q('anon','',`select public.set_avatar(null)`)].every(x=>no.test(x)),true);
t('표를 직접 보기·바꾸기',[await q('authenticated',B,'select * from private.avatars'),await q('authenticated',B,`update private.avatars set img=null`)].every(x=>no.test(x)),true);
// ④ 이상한 물음·횟수
t('이상한 물음',[await get(B,[]),await get(B,{x:1,'---':2}),await one(B,'public.avatars(null)'),await one(B,`public.avatars('"a"'::jsonb)`)],[[],[],[],[]]);
t('한 번에 여러 명',(await get(C,{[A]:'0',[B]:'0',[D]:'0'})).length,2);
let last; for(let i=0;i<40;i++) last=await set(D,P1); t('하루 30번까지',[last,(await db.query(`select n from private.avatars where uid='${D}'`)).rows[0].n],[-2,30]);
t('지웠다 넣어도 횟수는 이어짐, 지우기는 늘 됨',[await set(D,null),await set(D,P1)],[0,-2]);
await db.exec(`update private.avatars set day=day-1 where uid='${D}'`); t('다음 날엔 다시 됨',await set(D,P1)>0,true);
// ⑤ 백업·탈퇴
{ const {TABLES,dumpSql,restore}=await import(fs.existsSync(new URL('./backup.mjs',import.meta.url))?'./backup.mjs':'../backup/backup.mjs'); const a=(await db.query('select private.dump_all() d')).rows[0].d, b=(await db.query(dumpSql(TABLES))).rows[0].d; delete a.at; delete b.at; t('백업에 들어감',[JSON.stringify(a)===JSON.stringify(b),a['private.avatars'].length,a['private.avatars'].some(x=>x.img===P1)],[true,3,true]); }
await one(A,'public.delete_me()'); t('탈퇴하면 같이 사라짐',[(await db.query(`select count(*)::int n from private.avatars where uid='${A}'`)).rows[0].n,await see(B,A)],[0,[]]);
console.log('틀린 것',bad); process.exit(bad?1:0);
