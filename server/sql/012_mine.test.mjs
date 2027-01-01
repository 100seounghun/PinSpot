// 내 명소가 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 012_mine.test.mjs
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
const s=v=>v==null?'null':`'${v}'`;
const IN=async(u,lat,lng,pl,pid,vis)=>{ const r=await one(u,`public.check_in(${lat},${lng},'${pl}',${s(pid)},'산곡동','${vis}')`); return /^[0-9a-f-]{36}$/.test(r)?'ok':r; };
const set=(u,pid,pl,lat,lng,on=true,r=null)=>one(u,`public.set_mine(${s(pid)},'${pl}',${lat},${lng},${r},${on})`);
const mine=async u=>{ const r=await q('authenticated',u,'select place from public.my_mine()'); return Array.isArray(r)?r.map(x=>x.place).sort():r; };
const see=async(v,o)=>{ const r=await q('authenticated',v,`select * from public.mine_of('${o}')`); return Array.isArray(r)?r.map(x=>x.place).sort():r; };
const cnt=async(v,...ps)=>one(v,`public.mine_counts('${JSON.stringify(ps)}'::jsonb)`);
const pass=h=>db.exec(`update private.checkins set at=at-interval '${h} hours'; update private.mine set at=at-interval '${h} hours'`);
const CAFE={id:'111',name:'다락 카페',lat:37.5,lng:126.7}, PARK={id:null,name:'원적산 공원',lat:37.52,lng:126.69,r:1000};
// ① 체크인한 사람만
t('체크인한 적 없는 곳은 못 넣음',await set(A,'111','다락 카페',37.5,126.7),'none');
t('남이 체크인한 곳도 나는 못 넣음',[await IN(B,37.5,126.7,'다락 카페','111','all'),await set(A,'111','다락 카페',37.5,126.7),await mine(A)],['ok','none',[]]);
t('체크인하면 넣어짐',[await IN(A,37.5,126.7,'다락 카페','111','all'),await set(A,'111','다락 카페',37.5,126.7),await mine(A)],['ok','ok',['다락 카페']]);
t('두 번 넣어도 하나',[await set(A,'111','다락 카페',37.5,126.7),await mine(A)],['ok',['다락 카페']]);
t('이름과 자리는 체크인에 적힌 것(보낸 이름을 안 씀)',[await set(A,'111','엉뚱한 이름',35,129),await mine(A)],['ok',['다락 카페']]);
t('주소로 한 체크인은 못 넣음',[await IN(A,37.507,126.711,'인천 부평구 마장로 334',null,'all'),await set(A,null,'인천 부평구 마장로 334',37.507,126.711)],['ok','none']);
t('아파트는 못 넣음',[await IN(A,37.508,126.712,'부평금호타운아파트','777','all'),await set(A,'777','부평금호타운아파트',37.508,126.712)],['ok','home']);
// ② 24시간
t('방금 넣은 것은 남에게 안 보임',[await see(B,A),await cnt(B,CAFE)],[[],[0]]);
await pass(23.9); t('23.9시간: 아직',[await see(B,A),await cnt(B,CAFE)],[[],[0]]);
await pass(0.2); t('24시간 뒤: 보이고 세어짐',[await see(B,A),await cnt(B,CAFE)],[['다락 카페'],[1]]);
t('남에게 주는 칸에 시각이 없음',Object.keys((await q('authenticated',B,`select * from public.mine_of('${A}')`))[0]).sort(),['lat','lng','place','place_id']);
t('숫자에 나는 빠짐',await cnt(A,CAFE),[0]);
await IN(A,37.53,126.73,'오래된 서점','222','all'); await pass(100); await IN(A,37.53,126.73,'오래된 서점','222','all'); await set(A,'222','오래된 서점',37.53,126.73);
t('전에 간 곳에 다시 가서 넣어도 바로는 안 보임(지금 거기 있다는 것이 안 새게)',[(await see(B,A)).includes('오래된 서점'),await cnt(B,{id:'222',name:'오래된 서점',lat:37.53,lng:126.73})],[false,[0]]);
await pass(24.1); t('하루 뒤에는 보임',(await see(B,A)).includes('오래된 서점'),true);
// ③ 나만·팔로워만·비공개·차단
await IN(A,37.54,126.74,'나만 아는 곳','333','me'); await set(A,'333','나만 아는 곳',37.54,126.74); await pass(48);
t('나만: 나는 보고 남은 못 봄, 수에는 셈',[(await mine(A)).includes('나만 아는 곳'),(await see(B,A)).includes('나만 아는 곳'),await cnt(B,{id:'333',name:'x',lat:37.54,lng:126.74})],[true,false,[1]]);
await IN(A,37.5,126.7,'다락 카페','111','me'); t('모두였던 곳을 나만으로 다시 체크인: 하루는 그대로',(await see(B,A)).includes('다락 카페'),true); await pass(24.1); t('하루 뒤엔 안 보임',(await see(B,A)).includes('다락 카페'),false);
await IN(D,37.55,126.9,'라라네 단골','555','followers'); await set(D,'555','라라네 단골',37.55,126.9); await pass(25);
t('팔로워만: 팔로워가 아니면 안 보임',await see(B,D),[]); await one(B,`public.follow('${D}')`); t('팔로우하면 보임',await see(B,D),['라라네 단골']); await one(B,`public.unfollow('${D}')`);
await db.exec(`update public.profiles set is_private=true where id='${A}'`); t('비공개 계정이면 팔로워가 아닌 사람에게 아무것도',await see(B,A),[]);
await one(B,`public.follow('${A}')`); t('요청만 한 사람도 못 봄',await see(B,A),[]); await one(A,`public.answer_follow('${B}',true)`); t('수락하면 보임(나만은 빼고)',await see(B,A),['오래된 서점']);
await db.exec(`update public.profiles set is_private=false where id='${A}'`);
await one(A,`public.block_user('${B}')`); t('차단하면 서로 안 보임',[await see(B,A),await see(A,B)],[[],[]]); await one(A,`public.unblock_user('${B}')`);
t('멈춘 계정의 명소는 안 보이고 안 세어짐',await (async()=>{ await db.exec(`insert into private.stops(uid,why) values('${D}','시험')`); await one(B,`public.follow('${D}')`); const r=[await see(B,D),await cnt(B,{id:'555',name:'라라네 단골',lat:37.55,lng:126.9})]; await db.exec(`delete from private.stops where uid='${D}'`); return r; })(),[[],[0]]);
// ④ 세기
await IN(B,37.5201,126.6901,'원적산공원','888','all'); await set(B,'888','원적산공원',37.5201,126.6901); await IN(C,37.5202,126.6902,'원적산공원','888','me'); await set(C,'888','원적산공원',37.5202,126.6902); await IN(C,37.5202,126.6902,'원적산공원','888','me'); await pass(25);
t('두 사람이면 2(번호로 물어도, 번호 없는 명소로 물어도)',await cnt(A,{id:'888',name:'원적산공원',lat:37.52,lng:126.69},PARK),[2,2]);
t('번호 없는 명소에서 넣기(이름이 같고 반경 안)',[await IN(A,37.5269,126.69,'원적산공원','888','all'),await set(A,null,'원적산공원',37.52,126.69,true,1000),(await mine(A)).includes('원적산공원')],['ok','ok',true]);
t('이름만 같고 먼 곳은 안 셈',await cnt(A,{id:null,name:'원적산공원',lat:37.7,lng:127}),[0]);
t('차례대로 답하고 100곳까지만',[(await cnt(A,CAFE,PARK)).length,(await cnt(A,...Array(150).fill(CAFE))).length],[2,100]);
t('이상한 물음',[await cnt(A),await one(A,`public.mine_counts('{}'::jsonb)`),await one(A,'public.mine_counts(null)'),await set(A,'111','x',10,10)],[[],[],[],'bad']);
// ⑤ 빼기·지우기
t('빼기',[await set(A,null,'원적산공원',37.52,126.69,false,1000),(await mine(A)).includes('원적산공원')],['ok',false]);
t('남의 명소는 그대로',await mine(B),['원적산공원']);
const cid=(await q('authenticated',A,`select id from public.my_checkins() where place='오래된 서점'`))[0].id;
t('남이 내 체크인을 지우려 해도 명소가 남음',[await one(B,`public.del_checkin('${cid}')`),(await mine(A)).includes('오래된 서점')],['none',true]);
t('체크인을 지우면 명소도 사라짐',[await one(A,`public.del_checkin('${cid}')`),(await mine(A)).includes('오래된 서점'),(await see(B,A)).includes('오래된 서점')],['ok',false,false]);
// ⑥ 문 두드리기
t('로그인 안 한 사람',[await q('anon','',`select public.mine_counts('[]'::jsonb)`),await q('anon','',`select * from public.mine_of('${A}')`),await q('anon','',`select * from public.my_mine()`),await q('anon','',`select public.set_mine('111','x',37.5,126.7,0,true)`)].every(x=>no.test(x)),true);
t('가입 안 끝낸 사람',[await set(E,'111','다락 카페',37.5,126.7),await see(E,B),await cnt(E,PARK),await mine(E)],['none',[],[0],[]]);
t('표를 직접 보기·넣기',[await q('authenticated',B,'select * from private.mine'),await q('authenticated',B,`insert into private.mine(uid,spot) values('${B}',gen_random_uuid())`)].every(x=>no.test(x)),true);
t('안쪽 함수는 못 부름',no.test(await q('authenticated',B,`select private.mine_same('1','a',37,127,'1','a',37,127,0)`)),true);
{ const {TABLES,dumpSql}=await import(fs.existsSync(new URL('./backup.mjs',import.meta.url))?'./backup.mjs':'../backup/backup.mjs'); const a=(await db.query('select private.dump_all() d')).rows[0].d, b=(await db.query(dumpSql(TABLES))).rows[0].d; delete a.at; delete b.at; t('백업에 들어감',[JSON.stringify(a)===JSON.stringify(b),a['private.mine'].length>0],[true,true]); }
await one(C,'public.delete_me()'); t('탈퇴하면 같이 사라짐',(await db.query(`select count(*)::int n from private.mine where uid='${C}'`)).rows[0].n,0);
console.log('틀린 것',bad); process.exit(bad?1:0);
