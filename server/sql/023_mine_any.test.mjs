// 내 명소에 아파트·주소도 넣기가 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 023_mine_any.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','019_invite.sql','020_care.sql','021_ck_when.sql','022_care_more.sql','023_mine_any.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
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
const AT=async(u,lat,lng,pl,pid,vis,w)=>{ const r=await one(u,`public.check_in(${lat},${lng},'${pl}',${s(pid)},'산곡동','${vis}',${w})`); return /^[0-9a-f-]{36}$/.test(r)?'ok':r; };
const ck=async(v,o)=>{ const r=await q('authenticated',v,`select place from public.checkins_of('${o}')`); return Array.isArray(r)?r.map(x=>x.place).sort():r; };
const num=p=>one(B,`public.checkin_count('${p}')`);
const rows=async(v,o)=>q('authenticated',v,`select * from public.mine_of('${o}') order by place`);
const ADR='인천 부평구 안남로 272', APT='부평금호타운아파트';
// A: 가게·아파트·주소 세 곳에 '지금·모두'로 체크인
await AT(A,37.5,126.7,'다락 카페','111','all',0); await AT(A,37.5111,126.7222,APT,'333','all',0); await AT(A,37.5234,126.7345,ADR,null,'all',0);
t('아파트·주소로 한 체크인도 내 명소에 들어감',[await set(A,'111','다락 카페',37.5,126.7),await set(A,'333',APT,37.5111,126.7222),await set(A,null,ADR,37.5234,126.7345),await mine(A)],['ok','ok','ok',[APT,ADR,'다락 카페'].sort()]);
t('나는 내 주소 명소의 진짜 이름·자리를 봄',(await q('authenticated',A,`select place,lat,lng from public.my_mine() where place_id is null`)),[{place:ADR,lat:37.5234,lng:126.7345}]);
{ const r=await rows(B,A), a=r.find(x=>x.place_id===null);
  t('남에게 주소 명소는 동 이름과 흐린 자리만',[a.place,a.lat,a.lng],['산곡동 근처',37.52,126.73]);
  t('남에게 가는 것 어디에도 주소 글자·진짜 자리가 없음',/안남로|272|37\.5234|126\.7345/.test(JSON.stringify(r)),false);
  t('아파트는 체크인처럼 단지 이름으로 보임',r.map(x=>x.place).sort(),[APT,'다락 카페','산곡동 근처'].sort()); }
t('몇 명이 넣었나: 가게·아파트는 세고 주소는 0',await cnt(B,CAFE,{id:'333',name:APT,lat:37.5111,lng:126.7222},{id:null,name:ADR,lat:37.5234,lng:126.7345},{id:null,name:'산곡동 근처',lat:37.52,lng:126.73}),[1,1,0,0]);
t('체크인한 적 없는 주소·아파트는 못 넣음',[await set(B,null,ADR,37.5234,126.7345),await set(B,'333',APT,37.5111,126.7222),await set(A,null,'인천 부평구 다른길 1',37.5234,126.7345)],['none','none','none']);
// 볼 사람·때는 체크인과 같게
await AT(C,37.54,126.74,'인천 서구 비밀로 9',null,'me',0); await set(C,null,'인천 서구 비밀로 9',37.54,126.74);
await AT(C,37.55,126.75,'인천 서구 내일로 3',null,'all',1440); await set(C,null,'인천 서구 내일로 3',37.55,126.75);
t("'나만' 주소 명소와 아직 안 열린 주소 명소는 남에게 안 나감",[await see(B,C),(await mine(C)).length],[[],2]);
await pass(25); t('24시간 뒤: 열린 것만, 흐리게',(await rows(B,C)).map(x=>[x.place,x.lat,x.lng]),[['산곡동 근처',37.55,126.75]]);
t('로그인 안 한 사람은 못 부름',await q('anon','',`select * from public.mine_of('${A}')`),no);
t('빼기: 주소 명소도 빠짐',[await set(A,null,ADR,37.5234,126.7345,false),(await mine(A)).includes(ADR)],['ok',false]);
t('체크인을 지우면 아파트 명소도 같이 빠짐',[await one(A,`public.del_checkin('${(await db.query(`select id from private.checkins where uid='${A}' and place_id='333' limit 1`)).rows[0].id}')`),(await mine(A)).includes(APT)],['ok',false]);
t('로그인 안 한 사람이 부를 수 있는 함수는 늘지 않음(축제 하나뿐)',(await db.query(`select coalesce(json_agg(p.proname order by p.proname),'[]') r from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and has_function_privilege('anon',p.oid,'execute')`)).rows[0].r,/^\[("fest")?\]$/);
console.log('틀린 것',bad); process.exit(bad?1:0);
