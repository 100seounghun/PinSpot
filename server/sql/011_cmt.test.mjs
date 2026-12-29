// 댓글 지우기(글쓴이)·답 알림이 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 011_cmt.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql','011_cmt.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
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
await one(C,`public.sign_up('다다','이름',array['age','terms','privacy','location'],'2026-12-28')`);
const ntf=async u=>{ const r=await one(u,'public.my_notifs()'); return r&&r.list?r.list.map(x=>x.t+':'+x.nick+(x.txt?':'+x.txt:'')):r; };
const cm=(u,c,p,x)=>one(u,`public.add_cmt('${id(c)}','${id(p)}','${x}')`), del=(u,c)=>one(u,`public.del_cmt('${id(c)}')`), cnt=async()=>(await db.query('select count(*)::int n from private.cmts')).rows[0].n;
const back=s=>db.exec(`update private.cmts set at=at-interval '${s}'`);   // 시각이 같으면 앞뒤를 못 가르니 먼저 쓴 댓글을 뒤로 민다
// ① 지우기
await post(A,'21',{txt:'가가의 글'}); await post(B,'22',{txt:'나나의 글'});
await cm(B,'31','21','나나의 댓글'); await cm(C,'32','21','다다의 댓글'); await cm(A,'33','21','가가의 댓글'); await cm(A,'34','22','남의 글에 단 가가의 댓글');
t('댓글 넷',await cnt(),4);
t('구경꾼은 남의 댓글을 못 지움',[await del(C,'31'),await del(D,'31'),await cnt()],['none','none',4]);
t('남의 글에서는 글쓴이가 아니라 못 지움',[await del(A,'22'),await del(C,'34'),await cnt()],['none','none',4]);
t('글쓴이는 내 글의 남의 댓글을 지움',[await del(A,'31'),await cnt()],['ok',3]);
t('댓글 쓴 사람은 남의 글에 단 내 댓글을 지움',[await del(C,'32'),await cnt()],['ok',2]);
t('글쓴이가 남의 글에 단 내 댓글도 그대로 지움',[await del(A,'34'),await cnt()],['ok',1]);
t('없는 댓글',await del(A,'99'),'none');
t('로그인 안 한 사람',no.test(await q('anon','',`select public.del_cmt('${id('33')}')`)),true);
await cm(B,'35','21','다시 단 댓글');
// ② 답 알림
await post(D,'23',{txt:'라라의 글'});
await cm(D,'41','23','글쓴이가 먼저 쓴 말'); await back('3 hours'); await cm(B,'42','23','나나가 물음'); await back('2 hours');
t('내 댓글보다 먼저 쓴 글쓴이 댓글은 답이 아님',(await ntf(B)).filter(x=>x.startsWith('re')),[]);
await cm(C,'43','23','다다가 끼어듦'); await back('1 hour');
t('글쓴이가 아닌 사람의 댓글은 답이 아님',(await ntf(B)).filter(x=>x.startsWith('re')),[]);
await cm(D,'44','23','라라의 답');
t('글쓴이가 뒤에 달면 답 알림',(await ntf(B)).filter(x=>x.startsWith('re')),['re:라라:라라의 답']);
t('뒤에 끼어든 사람에게도(그 사람도 댓글을 달았으니)',(await ntf(C)).filter(x=>x.startsWith('re')),['re:라라:라라의 답']);
t('댓글을 안 단 사람에게는 안 감',(await ntf(A)||[]).filter?.(x=>x.startsWith('re'))||[],[]);
t('글쓴이 자신에게는 답 알림이 아니라 댓글 알림',[(await ntf(D)).filter(x=>x.startsWith('re')).length,(await ntf(D)).filter(x=>x.startsWith('cmt')).length],[0,2]);
await cm(B,'45','23','나나가 한 번 더'); t('댓글을 여러 번 달아도 답은 한 줄',(await ntf(B)).filter(x=>x.startsWith('re')).length,1);
await db.exec(`update private.posts set vis='me' where id='${id('23')}'`); t('글이 나만 보기로 바뀌면 답 알림도 안 보임',(await ntf(B)).filter(x=>x.startsWith('re')),[]); await db.exec(`update private.posts set vis='all' where id='${id('23')}'`);
await one(B,`public.block_user('${D}')`); t('차단하면 안 보임',(await ntf(B)).filter(x=>x.startsWith('re')),[]); t('다른 사람 것은 그대로',(await ntf(C)).filter(x=>x.startsWith('re')).length,1); await one(B,`public.unblock_user('${D}')`);
await db.exec(`update private.cmts set hidden_at=now() where id='${id('44')}'`); t('운영자가 가린 답은 안 보임',(await ntf(C)).filter(x=>x.startsWith('re')),[]); await db.exec(`update private.cmts set hidden_at=null where id='${id('44')}'`);
t('글쓴이가 답을 지우면 알림도 사라짐',[await del(D,'44'),(await ntf(C)).filter(x=>x.startsWith('re'))],['ok',[]]);
t('가입 안 한 사람',await one(id('0e'),'public.my_notifs()'),/null|막힘/);
console.log('틀린 것',bad); process.exit(bad?1:0);
