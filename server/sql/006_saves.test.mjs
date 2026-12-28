// 저장이 새는지 시험: npm i @electric-sql/pglite 한 폴더에 모든 .sql과 같이 두고 node 006_saves.test.mjs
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
for(const f of ['001_members.sql','003_posts.sql','004_safety.sql','004_edit.sql','005_follow.sql','002_checkins.sql','006_saves.sql']) await db.exec(fs.readFileSync(new URL('./'+f,import.meta.url),'utf8'));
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
const N=id('0e'), sync=(u,put={},del=[])=>one(u,`public.sync_saves('${JSON.stringify(put).replace(/'/g,"''")}'::jsonb,array[${del.map(x=>`'${x}'`).join(',')}]::text[])`), keys=async u=>Object.keys((await sync(u)).rows).sort();
const cnt=(u,...i)=>one(u,`public.save_counts(array[${i.map(x=>`'${id(x)}'`).join(',')}]::uuid[])`), pin=(u,...l)=>one(u,`public.pin_counts('${JSON.stringify(l)}'::jsonb)`);
const P=(i,l='default')=>({[`p:${id(i)}:${l}`]:{pid:id(i),list:l,ts:1}}), S=(k,o={})=>({['s:'+k]:{id:k,name:'골목책방',lat:37.508,lng:126.712,placeId:'11',cat:null,ts:1,...o}});
await post(A,'11'); await post(A,'12',{vis:'followers'}); await post(A,'13',{vis:'me'});
t('처음엔 비었음',await sync(B),{st:'ok',rows:{}});
t('글·장소·목록·관심 없음을 넣으면 그대로 돌아옴',(await sync(B,{...P('11'),...S('sp_1'),'l:sl_1':{id:'sl_1',name:'가볼 곳',col:2,ts:3},'l:default':{col:4},'h:dn_3':{ts:1}})).st,'ok'); t('다섯 줄',(await keys(B)).length,5);
t('데모 글도 저장됨',(await sync(B,{'p:dn_6:default':{pid:'dn_6',ts:1}})).st,'ok');
t('남은 내 저장을 못 봄(각자 자기 것만)',await keys(C),[]);
t('같은 줄을 다시 보내면 바뀜',(await sync(B,S('sp_1',{list:'sl_1'}))).rows['s:sp_1'].list,'sl_1');
t('다른 휴대폰에서 지운 것과 새로 넣은 것이 합쳐짐',(await sync(B,S('sp_2',{name:'다른 곳',placeId:'22'}),['p:dn_6:default']),await keys(B)).includes('p:dn_6:default'),false);
t('저장 수: 남 하나',await cnt(A,'11'),{[id('11')]:1}); t('내 저장은 빼고 셈',await cnt(B,'11'),{}); await sync(C,{...P('11'),...P('11','sl_9')}); t('두 목록에 넣어도 한 사람',await cnt(A,'11'),{[id('11')]:2}); t('남이 봐도',await cnt(D,'11'),{[id('11')]:2});
await sync(B,{...P('12'),...P('13')}); t('못 보는 글의 저장 수는 안 줌',await cnt(D,'12','13'),{}); t('내 글이면 앎',Object.keys(await cnt(A,'12','13')).length,2);
await one(D,`public.block_user('${A}')`); t('차단한 사이면 저장 수도 안 줌',await cnt(D,'11'),{}); await one(D,`public.unblock_user('${A}')`);
t('핀마크 수: 번호로',await pin(A,{id:'11',name:'이름이 달라도',lat:37.6,lng:127}),[1]); t('번호 없이 이름과 가까운 자리로',await pin(A,{id:null,name:'골목 책방',lat:37.5085,lng:126.712}),[1]); t('이름이 같아도 멀면 아님',await pin(A,{name:'골목책방',lat:37.6,lng:126.712}),[0]); t('번호가 다르면 이름이 같아도 아님',await pin(A,{id:'99',name:'골목책방',lat:37.508,lng:126.712}),[0]);
t('여러 곳을 한 번에, 차례대로',await pin(A,{id:'0',name:'없음',lat:1,lng:1},{id:'22',name:'x',lat:1,lng:1},{id:'11',name:'x',lat:1,lng:1}),[0,1,1]); t('내 핀마크는 빼고',await pin(B,{id:'11',name:'x',lat:1,lng:1}),[0]);
await sync(C,{...S('h1',{name:'인천 부평구 마장로 334',placeId:null,lat:37.50747,lng:126.71112}),...S('h2',{name:'산곡동 근처',placeId:null,lat:37.5,lng:126.7})}); t('주소·동 근처로 저장한 곳은 세지 않음',await pin(A,{name:'인천 부평구 마장로 334',lat:37.50747,lng:126.71112},{name:'산곡동 근처',lat:37.5,lng:126.7}),[0,0]);
await sync(C,S('f1',{name:'해운대 빛축제',placeId:null,lat:35.16,lng:129.16,cat:'축제'})); t('축제(번호 없음)',await pin(A,{name:'해운대 빛축제',lat:35.1601,lng:129.1601}),[1]);
let r=await sync(D,{'zz:1':{a:1},'p:':{},'s:bad':{name:'x',lat:'문자',lng:1},'s:far':{name:'x',lat:999,lng:1},'l:big':{name:'가'.repeat(600)},'l:arr':[1],...S('ok1')}); t('이상한 줄은 빼고 나머지는 들어감',[r.st,Object.keys(r.rows)],['bad',['s:ok1']]);
t('이름에 명령을 넣어도 글자로',(await sync(D,S('q',{name:"'); drop table private.saves; --"}))).rows['s:q'].name,"'); drop table private.saves; --");
await db.exec(`insert into private.saves(uid,k,v) select '${D}','h:x'||g,'{}' from generate_series(1,4998) g`); r=await sync(D,{'h:n1':{ts:1},'h:n2':{ts:1}}); t('5,000개까지',[r.st,Object.keys(r.rows).length],['many',5000]); t('꽉 차도 고치기와 지우기는 됨',[(await sync(D,S('ok1',{list:'a'}))).rows['s:ok1'].list,Object.keys((await sync(D,{},['h:x1'])).rows).length],['a',4999]);
t('가입 안 끝낸 사람',[(await sync(N,S('a'))).st,await cnt(N,'11'),await pin(N,{id:'11',name:'x',lat:1,lng:1})],['none',{},[0]]);
t('로그인 안 한 사람',[await q('anon','',`select public.sync_saves('{}'::jsonb,null)`),await q('anon','',`select public.save_counts(null)`),await q('anon','',`select public.pin_counts('[]')`)].every(x=>/막힘/.test(x)),true); t('번호 없는 로그인',await one('',`public.sync_saves('{}'::jsonb,null)`),no);
t('표를 직접',[await q('authenticated',B,'select * from private.saves'),await q('authenticated',B,`insert into private.saves(uid,k,v) values('${A}','h:1','{}')`),await q('authenticated',B,'delete from private.saves')].every(x=>/막힘/.test(x)),true);
await one(C,'public.delete_me()'); t('탈퇴하면 저장도 사라지고 숫자도 줄어듦',[(await db.query(`select count(*)::int n from private.saves where uid='${C}'`)).rows[0].n,await cnt(A,'11')],[0,{[id('11')]:1}]);
console.log('틀린 것',bad); process.exit(bad?1:0);
