// 운영(가리기·멈추기·신고함)이 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 007_ops.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql','007_ops.sql','008_messages.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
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

await one(C,`public.sign_up('다다','이름',array['age','terms','privacy','location'],'2026-12-28')`); await db.exec(`insert into auth.users values('${id('0e')}')`);   // A=비공개로 바꿀 사람, B·C·D=남, 0e=가입 안 끝낸 사람
const N=id('0e'), S=id('0f'), list=(u,d=false)=>one(u,`public.ops_list(${d})`), act=(u,k,w,a,m='')=>one(u,`public.ops_act('${k}','${w}','${a}','${m}')`), rep=(u,k,w,r='abuse')=>one(u,`public.report('${k}','${w}','${r}')`), state=u=>one(u,'public.my_state()');
await db.exec(`insert into auth.users values('${S}')`); await one(S,`public.sign_up('사장','이름',array['age','terms','privacy','location'],'2026-12-28')`); await db.exec(`insert into private.staff(uid) values('${S}')`);
await post(A,'11',{n:1}).catch(()=>{}); await add(A,'11',{n:1}); await put(A,A,'11'); await done(A,'11'); await post(A,'12',{vis:'followers',txt:'팔로워만'}); await add(A,'12b'.slice(0,2)); await one(B,`public.add_cmt('${id('31')}','${id('11')}','나쁜 말')`); await one(C,`public.add_cmt('${id('32')}','${id('11')}','좋은 말')`);
t('신고 전엔 비었음',await list(S),[]); await rep(C,'comment',id('31')); await rep(D,'comment',id('31'),'spam'); await rep(D,'post',id('11'));
let l=await list(S); t('같은 것은 한 줄, 많이 신고된 것부터',l.map(x=>[x.kind,x.n,x.nick,x.reasons,x.shot.txt]),[['comment',2,'나나',['abuse','spam'],'나쁜 말'],['post',1,'가가',['abuse'],'글']]);
t('신고된 글의 사진 이름',l[1].files,[`${A}/${id('11')}/0.jpg`]); t('운영자의 남은 일 수',(await state(S)).todo,2);
t('운영자가 아니면 신고함을 못 엶',[await list(A),await list(C),await act(C,'post',id('11'),'hide'),await act(A,'user',D,'stop')].every(x=>/막힘: staff/.test(x)),true); t('운영자가 아닌 사람의 상태엔 남은 일 수가 없음',await state(C),{hid:[],stop:null,todo:null,staff:false});
const cm=async(u,i)=>((await feed(u)).find(p=>p.id===id(i))||{cmts:[]}).cmts.map(c=>c.txt);
t('댓글 가리기',await act(S,'comment',id('31'),'hide'),'ok'); t('남에게 안 보이고 쓴 사람에게만',[await cm(A,'11'),await cm(D,'11'),await cm(B,'11')],[['좋은 말'],['좋은 말'],['나쁜 말','좋은 말']]); t('글쓴이의 알림에서도 빠짐',(await one(A,'public.my_notifs()')).list.map(x=>x.txt),['좋은 말']); t('처리한 신고는 빠짐',[(await list(S)).length,(await list(S,true))[0].memo],[1,'hide']);
t('댓글 다시 보이기',[await act(S,'comment',id('31'),'show'),await cm(D,'11')],['ok',['나쁜 말','좋은 말']]);
t('글 가리기',await act(S,'post',id('11'),'hide','광고'),'ok'); t('남에게 글도 사진도 안 나감',[await sees(B,'11'),await pics(B,'11')],[false,0]); t('쓴 사람은 보고, 가려진 것을 앎',[await sees(A,'11'),(await state(A)).hid],[true,[id('11')]]); t('가린 글에 하트·댓글·신고 안 됨',[await one(B,`public.like_post('${id('11')}',true)`),await one(B,`public.add_cmt('${id('33')}','${id('11')}','x')`),await rep(B,'post',id('11'))],[-1,'none','none']);
await one(A,`public.edit_post('${id('11')}','고쳐서 풀기',false)`); t('고쳐도 안 풀림',await sees(B,'11'),false); t('쓴 사람이 스스로 못 풂',await act(A,'post',id('11'),'show'),no); t('운영자는 가린 뒤에도 사진을 봄',await pics(S,'11'),1); await act(S,'post',id('11'),'show'); t('다시 보이기',[await sees(B,'11'),await pics(B,'11')],[true,1]);
t('신고 안 된 비공개 글은 운영자도 못 봄',[await sees(S,'12'),await pics(S,'12')],[false,0]); await one(D,`public.follow('${A}')`); await post(D,'14',{vis:'me'}); t('나만 글도',await sees(S,'14'),false);
await one(B,`public.follow('${A}')`); await one(A,`public.follow('${B}')`); await one(B,`public.check_in(37.5,126.7,'카페','9',null,'all')`); await db.exec(`update private.checkins set at=at-interval '25 hours'`); await post(B,'21',{txt:'나나 글'}); await one(B,`public.send_msg('${id('41')}','${A}','안녕')`);
t('멈추기 전',[await sees(A,'21'),(await one(A,`public.person('${B}')`)).nick,(await one(A,`public.checkins_of('${B}')`))!==null],[true,'나나',true]);
t('계정 멈추기',await act(S,'user',B,'stop','괴롭힘'),'ok'); t('멈춘 사람의 글·댓글·프로필·메시지가 모두에게 안 보임',[await sees(A,'21'),await cm(C,'11'),await one(A,`public.person('${B}')`),(await one(A,'public.my_dms()')).list.length,await one(A,`public.find_people('나나')`)],[false,['좋은 말'],null,0,[]]);
t('멈춘 사람은 아무것도 못 함',[await feed(B),await add(B,'22'),await one(B,`public.follow('${C}')`),await one(B,`public.check_in(37.5,126.7,'x','9',null,'all')`),(await one(B,`public.send_msg('${id('42')}','${A}','x')`)).st,await one(B,`public.like_post('${id('11')}',true)`),(await one(B,`public.sync_saves('{}'::jsonb,null)`)).st],[[],'none','none','none','closed',-1,'none']);
const sb=await state(B); t('멈춘 사람은 까닭을 앎',sb.stop.why,'괴롭힘'); t('멈춘 사람은 스스로 못 풂',await act(B,'user',B,'go'),no); t('남은 누가 멈췄는지 모름',(await state(A)).stop,null);
t('다시 쓰게 하기',[await act(S,'user',B,'go'),await sees(A,'21'),(await one(A,'public.my_dms()')).list.length,(await state(B)).stop],['ok',true,1,null]);
t('운영자는 멈출 수 없음',await act(S,'user',S,'stop'),'none'); await db.exec(`insert into private.stops(uid) values('${S}')`); t('운영자가 멈춰지면 권한도 없어짐',await list(S),no); await db.exec(`delete from private.stops`);
t('이상한 값',[await act(S,'user',B,'hide'),await act(S,'zz',B,'stop'),await act(S,'post',id('99'),'hide'),await act(S,'post',id('11'),'zz')],['bad','bad','none','bad']);
await rep(C,'user',A); t('문제없음으로 넘기기',[await act(S,'user',A,'pass'),(await list(S)).some(x=>x.kind==='user')],['ok',false]);
await act(S,'user',B,'stop'); await one(B,'public.delete_me()'); t('멈춘 사람도 탈퇴는 됨',(await db.query(`select count(*)::int n from public.profiles where id='${B}'`)).rows[0].n,0);
t('한 일이 남음',(await db.query('select count(*)::int n from private.ops_log')).rows[0].n>=8,true);
t('표를 직접',(await Promise.all(['select * from private.staff','select * from private.stops','select * from private.ops_log',`insert into private.staff(uid) values('${A}')`,'select * from private.reports'].map(x=>q('authenticated',A,x)))).every(x=>no.test(x)),true); t('로그인 안 한 사람',(await Promise.all(['my_state()','ops_list(false)',`ops_act('user','${A}','stop','')`].map(f=>q('anon','','select public.'+f)))).every(x=>no.test(x)),true); t('안쪽 함수를 직접',await q('authenticated',A,`select private.is_staff('${S}')`),no);
console.log('틀린 것',bad); process.exit(bad?1:0);
