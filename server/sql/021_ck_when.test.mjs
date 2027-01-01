// '언제부터 보여 줄까요'가 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 021_ck_when.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','019_invite.sql','020_care.sql','021_ck_when.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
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
// 같은 창고 안에서는 now()가 밀리초라 체크인과 명소의 순서가 늘 맞다
t('지금: 바로 보이고 세어짐',[await AT(A,37.5,126.7,'다락 카페','111','all',0),await ck(B,A),await num('111')],['ok',['다락 카페'],1]);
t('지금 + 명소: 명소도 바로',[await set(A,'111','다락 카페',37.5,126.7),await see(B,A),await cnt(B,CAFE)],['ok',['다락 카페'],[1]]);
await AT(A,37.53,126.73,'한시간 서점','222','all',60); await set(A,'222','한시간 서점',37.53,126.73);
const BOOK={id:'222',name:'한시간 서점',lat:37.53,lng:126.73};
t('1시간 뒤: 아직 체크인·명소·수 어디에도 없음',[(await ck(B,A)).includes('한시간 서점'),await num('222'),(await see(B,A)).includes('한시간 서점'),await cnt(B,BOOK)],[false,0,false,[0]]);
await pass(0.98); t('59분: 아직',[(await ck(B,A)).includes('한시간 서점'),(await see(B,A)).includes('한시간 서점')],[false,false]);
await pass(0.04); t('1시간 지남: 셋 다 나옴',[(await ck(B,A)).includes('한시간 서점'),await num('222'),(await see(B,A)).includes('한시간 서점'),await cnt(B,BOOK)],[true,1,true,[1]]);
t('나는 언제 열리는지 봄',(await q('authenticated',A,`select place,wait from public.my_checkins() order by place`)),[{place:'다락 카페',wait:0},{place:'한시간 서점',wait:60}]);
t('남에게 주는 칸에 시각·기다림이 없음',Object.keys((await q('authenticated',B,`select * from public.checkins_of('${A}')`))[0]).sort(),['day','lat','lng','place','place_id']);
t('안 보낸 옛 앱은 24시간',[await IN(A,37.54,126.74,'옛 앱 식당','333','all'),(await ck(B,A)).includes('옛 앱 식당')],['ok',false]);
await pass(23.9); t('옛 앱 23.9시간: 아직',(await ck(B,A)).includes('옛 앱 식당'),false); await pass(0.2); t('옛 앱 24시간 뒤',(await ck(B,A)).includes('옛 앱 식당'),true);
t('이미 열린 곳을 나중에 명소로: 바로 보임',[await set(A,'333','옛 앱 식당',37.54,126.74),(await see(B,A)).includes('옛 앱 식당')],['ok',true]);
// 나만
t('나만은 지금을 골라도 안 보이고 수에도 24시간 뒤에',[await AT(A,37.55,126.75,'비밀 병원','444','me',0),await ck(B,A).then(x=>x.includes('비밀 병원')),await num('444')],['ok',false,0]);
await pass(24.1); t('하루 뒤 수에만',[(await ck(B,A)).includes('비밀 병원'),await num('444')],[false,1]);
// 같은 곳에 다시
const day=async()=>(await q('authenticated',B,`select day::text d from public.checkins_of('${A}') where place_id='111'`))[0].d, d0=await day();
await AT(A,37.5,126.7,'다락 카페','111','all',1440); t('지금으로 했던 곳에 24시간 뒤로 다시: 옛 날짜 그대로',await day()===d0,true);
await AT(A,37.5,126.7,'다락 카페','111','all',0); t('이어서 지금으로 다시: 새 날짜',await day()!==d0,true);
await pass(30); t('먼저 한 24시간 것이 나중에 열려도 새 것이 이김(줄 하나)',[(await ck(B,A)).filter(x=>x==='다락 카페').length,(await db.query(`select count(*)::int n from private.checkins where uid='${A}' and place_id='111'`)).rows[0].n<=2],[1,true]);
await AT(A,37.56,126.76,'다시 간 공원','666','all',1440); await pass(30); await AT(A,37.56,126.76,'다시 간 공원','666','all',1440); await set(A,'666','다시 간 공원',37.56,126.76);
t('다시 가서(24시간 뒤로) 명소로 넣으면 명소도 기다림',[(await ck(B,A)).includes('다시 간 공원'),(await see(B,A)).includes('다시 간 공원'),await cnt(B,{id:'666',name:'다시 간 공원',lat:37.56,lng:126.76})],[true,false,[0]]);
await pass(24.1); t('하루 뒤 명소도 보임',(await see(B,A)).includes('다시 간 공원'),true);
await AT(A,37.56,126.76,'다시 간 공원','666','all',1440); t('이미 보이던 명소는 다시 체크인해도 안 사라짐',(await see(B,A)).includes('다시 간 공원'),true);
// 팔로워만·비공개·차단·주소
await AT(D,37.57,126.9,'라라네','555','followers',0); await set(D,'555','라라네',37.57,126.9);
t('지금 + 팔로워만: 팔로워가 아니면 안 보임',[await ck(B,D),await see(B,D)],[[],[]]); await one(B,`public.follow('${D}')`); t('팔로우하면 바로 보임',[await ck(B,D),await see(B,D)],[['라라네'],['라라네']]);
await one(D,`public.block_user('${B}')`); t('차단하면 지금이어도 안 보임',[await ck(B,D),await see(B,D)],[[],[]]); await one(D,`public.unblock_user('${B}')`);
await db.exec(`update public.profiles set is_private=true where id='${A}'`); t('비공개 계정이면 지금 + 모두도 안 보임',[await ck(B,A),await see(B,A)],[[],[]]); await db.exec(`update public.profiles set is_private=false where id='${A}'`);
await AT(C,37.50747,126.71112,'인천 부평구 마장로 334',null,'all',0); t('지금 + 주소: 동 이름과 흐린 자리만',await q('authenticated',B,`select place,lat,lng from public.checkins_of('${C}')`),[{place:'산곡동 근처',lat:37.51,lng:126.71}]);
// 문 두드리기
t('이상한 시간',[await AT(A,37.5,126.7,'x','9','all',5),await AT(A,37.5,126.7,'x','9','all','null'),await AT(A,37.5,126.7,'x','9','all',-60)],['wait','wait','wait']);
t('로그인 안 한 사람',[await q('anon','',`select public.check_in(37.5,126.7,'x','9',null,'all',0)`),await q('anon','',`select * from public.my_checkins()`),await q('anon','',`select * from public.checkins_of('${A}')`)].every(x=>no.test(x)),true);
t('가입 안 끝낸 사람',[await AT(E,37.5,126.7,'x','9','all',0),await ck(E,A)],['none',[]]);
t('안쪽 함수는 못 부름',[await q('authenticated',B,`select private.ck_open(now(),0)`),await q('authenticated',B,`select private.mine_open('${A}','${A}',now())`)].every(x=>no.test(x)),true);
{ const {TABLES,dumpSql}=await import(fs.existsSync(new URL('./backup.mjs',import.meta.url))?'./backup.mjs':'../backup/backup.mjs'); const a=(await db.query('select private.dump_all() d')).rows[0].d, b=(await db.query(dumpSql(TABLES))).rows[0].d; delete a.at; delete b.at; t('백업에 기다림도 들어감',[JSON.stringify(a)===JSON.stringify(b),'wait' in a['private.checkins'][0]],[true,true]); }
console.log('틀린 것',bad); process.exit(bad?1:0);
