// 카카오 이름·자리가 남지 않는지, 휴대폰 자리가 새지 않는지: node 025_place_ids.test.mjs (모든 .sql과 한 폴더에)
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','016_more.sql','017_report_year.sql','018_report_again.sql','019_invite.sql','020_care.sql','021_ck_when.sql','022_care_more.sql','023_mine_any.sql','024_kplace.sql','025_place_ids.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));

const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),C=id('0c');
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${C}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=async(u,sql)=>{ const r=await q('authenticated',u,`select ${sql} r`); return Array.isArray(r)?r[0].r:r; };
const svc=async sql=>{ const r=await q('service_role','',`select ${sql} r`); return Array.isArray(r)?r[0].r:r; };
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
for(const [u,n] of [[A,'가가'],[B,'나나']]) await one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`);
const put=(u,pid,qq,cat,la,lo,r=0,home=false,fix=false)=>svc(`public.srv_kp_put('${u}','${pid}',${qq==null?'null':`'${qq}'`},${cat==null?'null':`'${cat}'`},${la},${lo},${r},${home},${fix})`);
const J=o=>`'${JSON.stringify(o).replace(/'/g,"''")}'::jsonb`, row=async(w)=>(await db.query(w)).rows[0];
const P=n=>id('p'.replace('p','1')+n), post=(u,n,o)=>one(u,`public.add_post(${J({id:P(n),kind:'pin',txt:'글',n:0,vis:'all',here:true,with:[],...o})})`), done=(u,n)=>one(u,`public.done_post('${P(n)}')`);
await put(A,'111','부평 스타벅스',null,37.4912,126.7234); await put(A,'222',null,'CE7',37.4895,126.7235,200); await put(A,'777','아파트',null,37.501,126.703,600,true);
const NM='카카오가준이름', LA=37.489512, LO=126.723498;   // 저장되면 안 되는 것
// 글
t('열쇠가 없는 번호의 글은 안 받는다',await post(A,1,{lat:LA,lng:LO,place:NM,place_id:'999',fuzzy:false}),'key');
t('카카오 장소 글',await post(A,2,{lat:LA,lng:LO,place:NM,place_id:'111',fuzzy:false,area:'부평동'}),'ok'); await done(A,2);
t('이름·정확한 자리·동 이름이 안 남는다',await row(`select place,place_id,lat,lng,area,fuzzy from private.posts where id='${P(2)}'`),{place:null,place_id:'111',lat:37.49,lng:126.72,area:null,fuzzy:false});
t('가지 않고 고른 곳은 자리가 비어도 된다',await post(A,3,{lat:null,lng:null,place_id:'222',fuzzy:false}),'ok'); await done(A,3);
t('번호도 자리도 없으면 안 받는다',await post(A,4,{lat:null,lng:null,fuzzy:true}),'bad');
t('우리 목록의 곳은 우리 이름·자리를 적는다',await post(A,5,{lat:37.5,lng:126.7,place:'우리명소',place_id:'333',own:true,fuzzy:false}),'ok'); await done(A,5);
t('우리 목록 글 그대로',await row(`select place,place_id,lat from private.posts where id='${P(5)}'`),{place:'우리명소',place_id:'333',lat:37.5});
t('주소 글은 예전처럼 흐리게',await post(A,6,{lat:37.48765,lng:126.70123,place:'인천 부평구 마장로 334',fuzzy:true,area:'청천동'}),'ok'); await done(A,6);
const fd=await one(B,`public.feed()`), g=n=>fd.find(x=>x.id===P(n));
t('남에게는 장소 번호가 간다(이름은 화면이 받는다)',[g(2).place,g(2).place_id,g(2).lat],[null,'111',37.49]);
t('주소 글은 남에게 동 이름과 흐린 자리만',[g(6).place,g(6).area,g(6).lat],[null,'청천동',37.49]);
t('내 휴대폰 정확한 자리가 어디에도 안 나간다',/37\.4895|126\.7234|37\.48765/.test(JSON.stringify(fd)),false);
// 고치기
const ed=(n,o)=>one(A,`public.edit_begin(${J({id:P(n),txt:'고침',vis:'all',with:[],here:false,...o})})`);
t('장소를 안 바꾼 고치기는 자리·번호 그대로',[await ed(2,{keep:true}),await row(`select txt,place,place_id,lat from private.posts where id='${P(2)}'`)],[0,{txt:'고침',place:null,place_id:'111',lat:37.49}]);
await db.exec(`update private.posts set place='옛날에 적힌 이름',place_id='555',lat=37.123456,lng=127.1 where id='${P(3)}'`);
t('예전에 적힌 글은 글자만 고치면 장소가 그대로',[await ed(3,{keep:true}),await row(`select place,place_id,lat from private.posts where id='${P(3)}'`)],[0,{place:'옛날에 적힌 이름',place_id:'555',lat:37.123456}]);
t('열쇠 없는 곳으로는 못 바꾼다',await ed(3,{place:NM,place_id:'999',lat:LA,lng:LO}),-1);
t('장소를 바꾸면 이름은 안 남는다',[await ed(3,{place:NM,place_id:'222',lat:LA,lng:LO}),await row(`select place,place_id,lat from private.posts where id='${P(3)}'`)],[0,{place:null,place_id:'222',lat:37.49}]);
// 체크인
const ck=(u,la,lo,n,pid,vis='all',w=0,own=false)=>one(u,`public.check_in(${la},${lo},'${n}',${pid?`'${pid}'`:'null'},'부평동','${vis}',${w},${own})`);
t('열쇠 없는 체크인은 안 받는다',await ck(A,LA,LO,NM,'999'),'key');
t('체크인',(await ck(A,LA,LO,NM,'777')).length,36);
t('체크인에도 이름·정확한 자리가 없다',await row(`select place,lat,lng,area from private.checkins where uid='${A}' and place_id='777'`),{place:'',lat:37.49,lng:126.72,area:null});
await ck(A,LA,LO,'','777'); t('같은 곳 다시 체크인하면 한 묶음',(await q('authenticated',A,'select * from public.my_checkins()')).length,1);
const co=await q('authenticated',B,`select * from public.checkins_of('${A}')`); t('남의 체크인 = 번호와 뭉갠 자리',[co[0].place,co[0].place_id,co[0].lat],['','777',37.49]);
await ck(A,37.48765,126.70123,'인천 부평구 마장로 334',null); const c2=await q('authenticated',B,`select * from public.checkins_of('${A}')`); t('주소 체크인은 남에게 동 이름',c2.map(x=>x.place).sort(),['','부평동 근처']);
t('장소의 체크인 수',await one(B,`public.checkin_count('777')`),1);
// 내 명소
t('내 명소(번호만 있는 체크인)',await one(A,`public.set_mine('777','${NM}',${LA},${LO},null,true)`),'ok');
t('남이 보는 내 명소',(await q('authenticated',B,`select * from public.mine_of('${A}')`)).map(x=>[x.place,x.place_id]),[['','777']]);
t('명소 수',await one(B,`public.mine_counts(${J([{id:'777',name:NM,lat:LA,lng:LO}])})`),[1]);
// 핀마크
const sv=await one(A,`public.sync_saves(${J({'s:a':{id:'a',name:NM,lat:LA,lng:LO,cat:'카페',placeId:'111',list:'default',ts:1,kp:1},'s:b':{id:'b',placeId:'999',ts:1,kp:1},'s:c':{id:'c',name:'우리명소',lat:37.5,lng:126.7,placeId:'333',ts:1}})},null)`);
t('핀마크: 열쇠 있는 것만 들어간다',[sv.st,Object.keys(sv.rows).sort()],['bad',['s:a','s:c']]);
t('핀마크에도 이름·자리·종류가 없다',sv.rows['s:a'],{id:'a',kp:1,ts:1,list:'default',placeId:'111'});
t('핀마크한 사람 수(번호로)',await one(B,`public.pin_counts(${J([{id:'111',name:NM,lat:LA,lng:LO},{id:'333',name:'우리명소',lat:37.5,lng:126.7},{id:'222',name:'x',lat:37,lng:127}])})`),[1,1,0]);
// 둘레로 더 받기
const near=await one(B,`public.posts_more(${J({lat:LA,lng:LO,r:500})})`); t('둘레로 물으면 번호만 있는 글도 온다',near.rows.some(x=>x.id===P(2)),true);
t('장소 번호로 물어도 온다',(await one(B,`public.posts_more(${J({lat:LA,lng:LO,r:80,pid:'111',name:NM})})`)).rows.map(x=>x.id),[P(2)]);
t('먼 곳에서 물으면 안 온다',(await one(B,`public.posts_more(${J({lat:35.1,lng:129,r:500})})`)).rows.length,0);
// 신고, 백업, 전체 훑기
t('신고',await one(B,`public.report('post','${P(2)}','spam')`),'ok');
const all=JSON.stringify((await db.query(`select private.dump_all() d`)).rows[0].d); t('모든 표를 통째로 훑어도 카카오 이름·자리가 없다',[all.includes(NM),all.includes('37.489512'),all.includes('126.723498')],[false,false,false]);
for(const f of [`public.add_post('{}')`,`public.check_in(37.5,126.7,'','111','','all',0,false)`,`private.kp_ok('111')`]) t('로그인 안 한 사람은 막힘',await q('anon','',`select ${f}`),/막힘/);
t('회원도 열쇠 확인 함수를 직접 못 부른다',await q('authenticated',A,`select private.kp_ok('111')`),/막힘/);
console.log(bad?`\n틀린 것 ${bad}`:'\n모두 맞음'); process.exit(bad?1:0);
