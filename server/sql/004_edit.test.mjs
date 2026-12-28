// 올린 글 고치기가 새는지 시험: npm i @electric-sql/pglite 한 폴더에 001·003·004 .sql과 같이 두고 node 004_edit.test.mjs
import {PGlite} from '@electric-sql/pglite'; import fs from 'fs';
const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; create table auth.users(id uuid primary key); grant usage on schema auth to anon,authenticated;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$; grant execute on function auth.uid() to anon,authenticated;
 grant usage on schema public to anon,authenticated;
 create schema storage; grant usage on schema storage to anon,authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name)); alter table storage.objects enable row level security; grant all on storage.objects to anon,authenticated;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
for(const f of ['001_members.sql','003_posts.sql','004_edit.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
const id=n=>`00000000-0000-4000-8000-0000000000${n}`, A=id('0a'),B=id('0b'),C=id('0c'),D=id('0d');
await db.exec(`insert into auth.users values('${A}'),('${B}'),('${C}'),('${D}')`);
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


const ed=(u,i,o={})=>one(u,`public.edit_begin('${JSON.stringify({...base,n:undefined,...o,id:id(i)})}'::jsonb)`), fin=(u,i,r)=>one(u,`public.edit_done('${id(i)}',${r})`);
const putr=(u,i,r,k=0,o=u)=>q('authenticated',u,`insert into storage.objects(bucket_id,name) values('posts','${o}/${id(i)}/r${r}-${k}.jpg')`), names=async u=>{ const r=await q('authenticated',u,`select name from storage.objects where bucket_id='posts' order by 1`); return Array.isArray(r)?r.map(x=>x.name.split('/').pop()):r; };
const get=async(u,i)=>(await feed(u)).find(p=>p.id===id(i));
await add(A,'10',{n:2}); await put(A,A,'10',0); await put(A,A,'10',1); await done(A,'10'); await one(B,`public.like_post('${id('10')}',true)`); await one(B,`public.add_cmt('${id('91')}','${id('10')}','좋네요')`); const t0=(await get(B,'10')).ts;
t('글·위치·범위만 고치기',await ed(A,'10',{txt:'고친 글',place:'새 책방',lat:37.6}),0); { const p=await get(B,'10'); t('남에게 바로 보임',[p.txt,p.place,p.lat,p.n,p.rev],['고친 글','새 책방',37.6,2,0]); t('시각·하트·댓글은 그대로',[p.ts===t0,p.likes,p.cmts.length],[true,1,1]); }
t('남의 글 고치기',await ed(B,'10',{txt:'해킹'}),-2); t('로그인 안 한 사람',await q('anon','',`select public.edit_begin('{}'::jsonb)`),no); t('로그인 안 한 사람이 끝내기',await q('anon','',`select public.edit_done('${id('10')}',1)`),no); t('가입 안 끝낸 사람',await ed(C,'10'),-2); t('없는 글',await ed(A,'77'),-2);
t('이상한 값',[await ed(A,'10',{vis:'zz'}),await ed(A,'10',{lat:10}),await ed(A,'10',{txt:'가'.repeat(1001)}),await ed(A,'10',{n:11}),await ed(A,'10',{lat:'x'}),await ed(A,'10',{txt:'',n:0}),await ed(A,'10',{n:1,vis:'zz'})],[-1,-1,-1,-1,-1,-1,-1]); t('이상한 값 뒤에도 글은 그대로',(await get(B,'10')).txt,'고친 글');
t('사진 고치기 시작',await ed(A,'10',{txt:'사진도',n:3}),1); t('시작만 하면 남에게는 옛 글',[(await get(B,'10')).txt,(await get(B,'10')).n],['고친 글',2]);
t('덜 올리고 끝내기',[await putr(A,'10',1,0),await fin(A,'10',1)][1],-1); t('올리는 중인 새 사진은 남이 못 받음',await names(B),['0.jpg','1.jpg']); t('나는 다 받음',await names(A),['0.jpg','1.jpg','r1-0.jpg']);
t('남이 그 자리에 넣기',[await putr(B,'10',1,1,A),await putr(B,'10',1,1)].every(x=>no.test(x)),true); t('다른 번호·많은 순서·옛 이름으로 넣기',[await putr(A,'10',2,0),await putr(A,'10',1,3),await put(A,A,'10',2)].every(x=>no.test(x)),true); t('남이 끝내기',await fin(B,'10',1),0);
await putr(A,'10',1,1); await putr(A,'10',1,2); t('다 올리고 끝내기',await fin(A,'10',1),1); { const p=await get(B,'10'); t('한 번에 바뀜',[p.txt,p.n,p.rev,p.likes,p.ts===t0],['사진도',3,1,1,true]); } t('남은 새 사진만 받음(옛 사진은 안 줌)',await names(B),['r1-0.jpg','r1-1.jpg','r1-2.jpg']);
t('답을 못 받아 다시 끝내기',await fin(A,'10',1),1); t('끝난 뒤 더 넣기',await putr(A,'10',1,2),no);
t('다시 고치다 그만두고 또 고치기',[await ed(A,'10',{n:1}),await ed(A,'10',{n:1})],[2,3]); await putr(A,'10',3,0); t('옛 번호로 끝내기',await fin(A,'10',2),0); t('새 번호로 끝내기',[await fin(A,'10',3),await names(B)],[1,['r3-0.jpg']]);
t('나만으로 바꾸면 남에게서 사라짐',[await ed(A,'10',{vis:'me'}),await sees(B,'10'),await names(B)],[0,false,[]]); t('다시 모두',[await ed(A,'10',{vis:'all'}),await sees(B,'10')],[0,true]);
t('집 주소로 바꾸면 남에게는 흐리게',await ed(A,'10',{place:'인천 부평구 마장로 334',place_id:null,area:'산곡동'}),0); { const p=await get(B,'10'); t('주소 안 샘',[p.place,p.area,p.lat,/마장로/.test(JSON.stringify(p))],[null,'산곡동',37.51,false]); }
t('사진 모두 빼기',[await ed(A,'10',{txt:'글만',n:0}),(await get(B,'10')).n,await names(B)],[0,0,[]]);
await add(A,'11',{n:1}); t('아직 다 안 올라간 글',await ed(A,'11',{txt:'x'}),-2); t('진짜 사람을 함께한 사람으로',[await ed(A,'10',{with:['d1',B]}),(await get(B,'10')).with],[0,['d1']]);
t('표를 직접 보기',await q('authenticated',A,'select * from private.edits'),no); t('속 함수를 직접 부르기',await q('authenticated',A,`select private.edit_apply('${id('10')}','{}'::jsonb,1::smallint,1::smallint)`),no);
t('고치는 중에 지우기',[await ed(A,'10',{n:1})>0,await one(A,`public.del_post('${id('10')}')`),(await db.query('select count(*)::int n from private.edits')).rows[0].n],[true,'ok',0]); t('지운 뒤 끝내기',await fin(A,'10',4),0);
console.log('틀린 것',bad); process.exit(bad?1:0);
