// 메시지와 알림이 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 008_messages.test.mjs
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
const N=id('0e'); let mi=1000; const mid=()=>'00000000-0000-4000-8000-9'+String(++mi).padStart(11,'0'); const send=async(u,w,x,i)=>{ const r=await one(u,`public.send_msg('${i||mid()}','${w}','${x.replace(/'/g,"''")}')`); return r.st||r; }, dm=(u,w,b=null,rd=false)=>one(u,`public.get_dm('${w}',${b},${rd})`), box=async u=>(await one(u,'public.my_dms()')).list, txt=l=>l.map(x=>(x.me?'나:':'')+x.txt), allow=(u,v)=>one(u,`public.set_dm_allow('${v}')`), ntf=async u=>(await one(u,'public.my_notifs()')).list.map(x=>x.t+':'+x.nick+(x.txt?':'+x.txt:''));
t('가가 → 나나',await send(A,B,'안녕하세요'),'ok'); t('나나 → 가가',await send(B,A,'반가워요 😀'),'ok');
t('두 사람은 같은 대화',[txt(await dm(A,B)),txt(await dm(B,A))],[['나:안녕하세요','반가워요 😀'],['안녕하세요','나:반가워요 😀']]);
t('다른 사람은 못 봄(어느 쪽 번호를 넣어도)',[await dm(C,A),await dm(C,B),await box(C)],[[],[],[]]);
t('목록: 마지막 말과 안 읽은 수',(await box(A)).map(x=>[x.nick,x.me,x.txt,x.unread]),[['나나',false,'반가워요 😀',1]]);
await dm(A,B); t('그냥 받기만 하면 안 읽음 그대로',(await box(A))[0].unread,1); await dm(A,B,null,true); t('펼치면 읽음',[(await box(A))[0].unread,(await box(B))[0].unread],[0,1]);
const M1=mid(); t('끊겨서 다시 보내도 하나',[await send(A,B,'한 번만',M1),await send(A,B,'한 번만',M1),(await dm(A,B)).length],['ok','ok',3]); t('남의 번호로 덮어쓰기',[await send(C,B,'가로채기',M1),txt(await dm(A,B))[2]],['bad','나:한 번만']);
t('빈 말·너무 긴 말·나에게',[await send(A,B,'  '),await send(A,B,'가'.repeat(1001)),await send(A,A,'x')],['bad','bad','closed']);
await allow(D,'none'); t('받지 않기: 처음 거는 말은 안 됨',await send(A,D,'저기요'),'closed'); t('내가 먼저 보내면 상대는 답할 수 있음',[await send(D,A,'제가 먼저'),await send(A,D,'네')],['ok','ok']);
await allow(C,'followers'); t('팔로워만: 팔로워가 아니면 안 됨',await send(B,C,'저기요'),'closed'); await one(B,`public.follow('${C}')`); t('팔로우하면 됨',await send(B,C,'팔로우했어요'),'ok'); await one(C,`public.set_private(true)`); await one(B,`public.unfollow('${C}')`); await one(B,`public.follow('${C}')`); t('요청만 한 사람은 아직 안 됨',await send(B,C,'또'),'closed'); await one(C,`public.set_private(false)`);
t('이상한 설정값',await allow(A,'zzz'),'bad');
await one(B,`public.block_user('${A}')`); t('차단: 서로 못 보내고, 대답은 받지 않기와 같음',[await send(A,B,'왜요'),await send(B,A,'x')],['closed','closed']); t('차단: 대화도 목록에서 사라짐',[(await box(A)).some(x=>x.uid===B),(await box(B)).some(x=>x.uid===A),await dm(A,B),await dm(B,A)],[false,false,[],[]]); await one(B,`public.unblock_user('${A}')`); t('풀면 돌아옴',(await dm(A,B)).length,3);
await db.exec(`insert into private.msgs(id,uid,who,txt,at) select gen_random_uuid(),case when g%2=0 then '${A}'::uuid else '${B}'::uuid end,case when g%2=0 then '${B}'::uuid else '${A}'::uuid end,'옛말 '||g,now()-interval '3 days'+g*interval '1 minute' from generate_series(1,100) g`);
let l=await dm(A,B); t('새것부터 60개, 차례대로',[l.length,l.at(-1).txt,l.every((x,i)=>!i||l[i-1].ts<=x.ts)],[60,'한 번만',true]); let o=await dm(A,B,l[0].ts); t('더 앞의 것',[o.length,o[0].txt,o.at(-1).txt],[43,'옛말 1','옛말 43']);
await db.exec(`insert into auth.users select ('00000000-0000-4000-8000-0000001'||lpad(g::text,5,'0'))::uuid from generate_series(1,31) g; insert into public.profiles(id,nick,name) select ('00000000-0000-4000-8000-0000001'||lpad(g::text,5,'0'))::uuid,'손님'||g,'이름' from generate_series(1,31) g`);
let last; for(let g=1;g<=31;g++) last=await send(D,`00000000-0000-4000-8000-0000001${String(g).padStart(5,'0')}`,'광고'); t('하루에 새로 말 거는 사람은 30명까지',last,'many'); t('이미 말한 사람에게는 계속',await send(D,A,'계속'),'ok');
// 알림
await post(A,'21',{txt:'내 글'}); await one(B,`public.like_post('${id('21')}',true)`); await one(C,`public.add_cmt('${id('31')}','${id('21')}','좋아요 <b>')`); await one(A,`public.like_post('${id('21')}',true)`); await one(B,`public.follow('${A}')`);
t('알림: 하트·댓글·팔로우, 내가 누른 건 빼고',(await ntf(A)).sort(),['cmt:다다:좋아요 <b>','follow:나나','like:나나']); t('글쓴이가 아닌 사람에게는 안 감',(await ntf(D)),[]);
await one(B,`public.like_post('${id('21')}',false)`); t('하트를 취소하면 알림도 사라짐',(await ntf(A)).includes('like:나나'),false);
await one(D,`public.set_private(true)`); await one(B,`public.follow('${D}')`); t('요청만으로는 알림 줄이 안 생김(요청은 따로)',(await ntf(D)).filter(x=>x.includes('나나')),[]); await one(D,`public.answer_follow('${B}',true)`); t('수락하면 요청한 사람에게만 알림',[(await ntf(B)).includes('accept:라라'),(await ntf(D)).some(x=>x.includes('나나'))],[true,false]);
await one(D,`public.follow('${A}')`); await one(A,`public.block_user('${C}')`); t('차단한 사람의 알림은 안 보임',(await ntf(A)).filter(x=>x.includes('다다')),[]); t('팔로우 알림은 그대로',(await ntf(A)).filter(x=>x.startsWith('follow')).length,2);
let s=await one(A,'public.my_notifs()'); t('처음엔 본 적 없음',s.seen,0); await one(A,`public.seen_notifs(${s.list[0].ts})`); t('본 때를 적음',(await one(A,'public.my_notifs()')).seen,s.list[0].ts); await one(A,`public.seen_notifs(5)`); t('뒤로 가지 않음',(await one(A,'public.my_notifs()')).seen,s.list[0].ts); await one(A,`public.seen_notifs(99999999999999)`); t('앞날로도 안 감',(await one(A,'public.my_notifs()')).seen<=Date.now()+5000,true);
t('가입 안 끝낸 사람',[await send(N,A,'x'),await one(N,'public.my_dms()'),await dm(N,A),await one(N,'public.my_notifs()'),await send(A,N,'x')],['closed',null,[],null,'closed']);
t('로그인 안 한 사람',(await Promise.all([`send_msg('${mid()}','${A}','x')`,'my_dms()',`get_dm('${A}',null,true)`,`set_dm_allow('all')`,'my_notifs()','seen_notifs(1)'].map(f=>q('anon','','select public.'+f)))).every(x=>no.test(x)),true);
t('표를 직접',(await Promise.all(['select * from private.msgs','select * from private.prefs',`insert into private.msgs(id,uid,who,txt) values('${mid()}','${A}','${B}','가짜')`,'update private.msgs set txt=txt','delete from private.msgs'].map(x=>q('authenticated',B,x)))).every(x=>no.test(x)),true);
await one(B,'public.delete_me()'); t('탈퇴하면 메시지도 사라짐',[(await db.query(`select count(*)::int n from private.msgs where uid='${B}' or who='${B}'`)).rows[0].n,(await box(A)).some(x=>x.uid===B)],[0,false]);
console.log('틀린 것',bad); process.exit(bad?1:0);
