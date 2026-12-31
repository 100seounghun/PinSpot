// 오래된 글 더 불러오기가 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 016_more.test.mjs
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
const load=async l=>{ for(const f of l) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8')); };
await load(['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','009_keep.sql','011_cmt.sql','012_mine.sql','013_avatar.sql','014_fest.sql','015_find_name.sql']);
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),C=id('0c'),D=id('0d'),E=id('0e'), P=n=>`00000000-0000-4000-9000-${String(n).padStart(12,'0')}`;
await db.exec(`insert into auth.users(id) values('${A}'),('${B}'),('${C}'),('${D}'),('${E}')`);
let bad=0;
async function q(role,uid,sql){ return db.transaction(async tx=>{ await tx.exec(`set local role ${role}; set local "request.jwt.sub"='${uid||''}'`); return (await tx.query(sql)).rows; }).catch(e=>'막힘: '+e.message.slice(0,70)); }
const one=async(u,sql)=>{ const r=await q('authenticated',u,`select ${sql} r`); return Array.isArray(r)?r[0].r:r; };
function t(name,got,want){ const g=JSON.stringify(got), ok=want instanceof RegExp?want.test(g):g===JSON.stringify(want); if(!ok) bad++; console.log(ok?'맞음':'★틀림',name,'→',String(g).slice(0,170)); }
for(const [u,n] of [[A,'가가'],[B,'나나'],[C,'다다'],[D,'라라']]) await one(u,`public.sign_up('${n}','이름',array['age','terms','privacy','location'],'2026-12-28')`);
// 글 심기: A는 400개(1시간 간격), B는 150개. 카페 '다락'(번호 77)·흐린 글·나만·팔로워만·모먼트·가린 글을 섞는다
const LA=37.4906, LN=126.7234;
const ins=(n,u,o={})=>{ const x=Object.assign({h:n,kind:'pin',lat:LA,lng:LN,place:null,pid:null,fz:false,vis:'all',ready:true},o); return `insert into private.posts(id,uid,kind,txt,lat,lng,place,place_id,fuzzy,area,vis,n,ready,ts) values('${P(n)}','${u}','${x.kind}','글${n}',${x.lat},${x.lng},${x.place?`'${x.place}'`:'null'},${x.pid?`'${x.pid}'`:'null'},${x.fz},${x.fz?`'청천동'`:'null'},'${x.vis}',0,${x.ready},now()-interval '${x.h} hours'-interval '${n} milliseconds');`; };
let S=''; for(let i=1;i<=400;i++) S+=ins(i,A,i%10===0?{place:'다락 카페',pid:'77'}:i%10===5?{place:'다른 가게',pid:'88'}:{lat:LA+0.5}); for(let i=1001;i<=1150;i++) S+=ins(i,B,{h:i-1000,lat:35.1,lng:129.0});
S+=ins(2001,A,{h:500,fz:true,place:'인천 부평구 마장로 334',lat:37.49481,lng:126.71512})+ins(2002,A,{h:501,vis:'me'})+ins(2003,A,{h:502,vis:'followers'})+ins(2004,A,{h:503,kind:'moment'})+ins(2005,A,{h:504,ready:false})+ins(2006,A,{h:505});
await db.exec(S); await db.exec(`insert into private.likes(pid,uid) values('${P(10)}','${C}'),('${P(10)}','${B}'); insert into private.cmts(id,pid,uid,txt) values('${P(9001)}','${P(10)}','${C}','댓글'),('${P(9002)}','${P(400)}','${C}','옛 글의 댓글')`);
await db.exec(`update private.posts set hidden_at=now() where id='${P(2006)}'`);
const oldFeed={}; for(const u of [A,B,C]) oldFeed[u]=await one(u,'public.feed()');
await load(['016_more.sql']);
for(const [u,n] of [[A,'글쓴이'],[B,'글쓴이 둘째'],[C,'구경하는 사람']]) t('최근 글(feed)은 바꾸기 전과 글자 하나까지 같음 — '+n,[JSON.stringify(await one(u,'public.feed()'))===JSON.stringify(oldFeed[u]),oldFeed[u].length>100],[true,true]);
const more=(u,p)=>one(u,`public.posts_more('${JSON.stringify(p).replace(/'/g,"''")}'::jsonb)`), ids=r=>r.rows.map(x=>+x.id.slice(-12));
async function all(u,p,max=30){ let b=null,o=[],n=0; for(;n<max;n++){ const r=await more(u,b?{...p,before:b}:p); o.push(...ids(r)); if(!r.more) break; b=r.rows[r.rows.length-1].ts; } return [[...new Set(o)],n+1]; }
// ① 사람
{ const r=await more(C,{uid:A}); t('한 번에 60개, 뒤에 더 있다고 알림, 볼 수 있는 글 수',[r.rows.length,r.more,r.n],[60,true,401]); t('새것부터',ids(r).slice(0,3),[1,2,3]); }
{ const [l]=await all(C,{uid:A}); t('끝까지 받으면 빠진 글·겹친 글 없이 전부',[l.length,l.includes(400),l.includes(2001)],[401,true,true]); t('나만·팔로워만·지난 모먼트·덜 올라간 글·가린 글은 안 나옴',[2002,2003,2004,2005,2006].some(x=>l.includes(x)),false); }
{ const [l]=await all(A,{uid:A}); t('내 것은 나만·지난 모먼트·가려진 글까지(덜 올라간 것만 빼고)',[2002,2003,2004,2006].every(x=>l.includes(x))&&!l.includes(2005),true); t('내 글 수',(await more(A,{uid:A})).n,405); }
// ② 흐린 글: 자리로 집을 찾을 수 없다
const near=(u,la,ln,r,x={})=>all(u,{lat:la,lng:ln,r,...x}).then(([l])=>l.includes(2001));
t('진짜 집 자리 50m로 물어도 안 나옴',await near(C,37.49481,126.71512,50),false); t('300m도',await near(C,37.49481,126.71512,300),false);
t('흐린 자리(37.49, 126.72)로 물으면 나옴',await near(C,37.49,126.72,50),true);
{ const res=[]; for(let i=-9;i<=9;i++) for(let j=-9;j<=9;j++){ const la=37.49481+i*0.001, ln=126.71512+j*0.001; const hit=(await more(C,{lat:la,lng:ln,r:120,before:Date.now()-499*36e5})).rows.some(x=>x.id===P(2001)); if(hit) res.push([la,ln]); }
  t('둘레를 촘촘히 물어도 걸리는 곳은 흐린 자리 둘레뿐',[res.length>0,res.every(([a,b])=>Math.hypot((a-37.49)*111195,(b-126.72)*88200)<=125)],[true,true]); }
{ const r=(await more(C,{lat:37.49,lng:126.72,r:50,before:Date.now()-499*36e5})).rows.find(x=>x.id===P(2001)); t('나온 것도 흐린 자리·동 이름만',[r.lat,r.lng,r.place,r.place_id,r.area,r.fz],[37.49,126.72,null,null,'청천동',null]); }
t('주소 글자로 물어도 안 걸림',await near(C,35,129,50,{name:'인천 부평구 마장로 334'}),false); t('나는 내 진짜 자리로',await near(A,37.49481,126.71512,50),true);
// ③ 장소·범위
{ const [l]=await all(C,{lat:LA,lng:LN,r:50,name:'다락 카페',pid:'77'}); t('장소: 그 이름·번호 글만(같은 자리의 다른 가게 글은 빼고)',[l.length,l.every(x=>x%10===0)],[40,true]); }
t('장소: 이름만 같아도',(await all(C,{lat:35,lng:129,r:50,name:' 다락카페 '}))[0].length,40);
t('장소: 이름 없는 자리는 그 둘레 글 전부',(await all(C,{lat:LA,lng:LN,r:50}))[0].length,80);
{ const [l]=await all(C,{lat:35.1,lng:129.0,r:10000}); t('범위: 그 안의 글만 끝까지',[l.length,l.every(x=>x>1000&&x<2000)],[150,true]); }
t('반경을 터무니없이 크게 줘도 60km까지',(await all(C,{lat:LA,lng:LN,r:9e9}))[0].some(x=>x>1000&&x<2000),false);
{ const [l,n]=await all(C,{}); t('전국: 모두 끝까지',[l.length,n],[551,10]); }
// ④ 글 번호
t('번호로: 볼 수 있는 것만',ids(await more(C,{ids:[P(400),P(2002),P(2003),P(2004),P(2006),P(7777),'이상한 것']})),[400]);
t('댓글·하트도 같이',[(await more(C,{ids:[P(400)]})).rows[0].cmts.length,(await more(C,{ids:[P(10)]})).rows[0].likes,(await more(C,{ids:[P(10)]})).rows[0].liked],[1,2,true]);
t('번호 1000개를 보내도 200개까지',(await more(C,{ids:Array.from({length:400},(_,i)=>P(i+1))})).rows.length,200);
// ⑤ 볼 수 없는 사이
const none={more:false,rows:[]};
await one(A,`public.block_user('${C}')`); t('차단당한 사람: 사람·장소·범위·전국·번호 어디로도',[(await more(C,{uid:A})).n,(await all(C,{uid:A}))[0].length,(await all(C,{lat:LA,lng:LN,r:50}))[0].length,(await all(C,{}))[0].length,ids(await more(C,{ids:[P(400)]})).length],[0,0,0,150,0]); await one(A,`public.unblock_user('${C}')`);
await db.exec(`update public.profiles set is_private=true where id='${A}'`); t('비공개 계정: 글도 글 수도',[(await more(C,{uid:A})).n,(await all(C,{lat:LA,lng:LN,r:50}))[0].length],[0,0]);
await one(C,`public.follow('${A}')`); t('요청만 한 상태',(await more(C,{uid:A})).n,0); await one(A,`public.answer_follow('${C}',true)`); t('수락하면 팔로워만 글까지',[(await more(C,{uid:A})).n,(await all(C,{uid:A}))[0].includes(2003)],[402,true]); await db.exec(`update public.profiles set is_private=false where id='${A}'`);
t('가입 안 한 사람(로그인만)',await more(E,{uid:A}),none); t('로그인 안 한 사람은 부를 수도 없음',await q('anon','',`select public.posts_more('{}') r`),/막힘/); t('모양 만드는 함수는 직접 못 부름',await one(C,`private.post_rows(array['${P(2002)}'::uuid])`),/막힘/);
await db.exec(`insert into private.stops(uid,why) values('${C}','시험')`); t('멈춘 계정',await more(C,{uid:A}),none); await db.exec(`delete from private.stops`);
// ⑥ 이상한 물음
t('이상한 값에 고장 나지 않음',await Promise.all([{uid:"x' or 1=1"},{lat:'37',lng:126,r:1},{lat:37},{lat:37,lng:126},[],{ids:'x'},{before:'없음',uid:A},{uid:A,before:1}].map(p=>more(C,p))).then(l=>l.map(r=>r.rows?r.rows.length:r)),[0,0,0,0,0,60,60,60]);
console.log(bad?`★ 틀린 것 ${bad}`:'모두 맞음'); process.exit(bad?1:0);
