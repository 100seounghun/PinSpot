-- 남겨 두는 것과 지우는 것(12-29, 로그인·서버 대화). 008까지 넣은 뒤에 넣는다. 새는지 시험 = 009_keep.test.mjs
--  ① 차단·신고·멈춤을 당한 사람이 탈퇴하면 6개월 동안 알아볼 수 있는 표시만 남긴다. 로그인 번호 그대로가 아니라 되돌릴 수 없게 바꾼 값이다.
--     같은 카카오·구글로 다시 가입하면 차단과 멈춤이 이어지고 신고함에 '예전에 신고받은 사람'으로 뜬다. (카카오로 탈퇴하고 구글로 새로 오면 알아볼 수 없다)
--  ② 신고된 글의 사진은 글쓴이가 지워도 처리할 때까지, 처리하고 30일까지 남는다. 그 사이 운영자만 본다.
--  ③ 주인 없는 사진(지운 글·탈퇴한 사람·고치기 전)은 밤마다 서버가 치운다.
--  ④ 백업: 승훈님 컴퓨터만 받아 갈 수 있다. 서버에는 열쇠가 아니라 열쇠의 지문만 있다.
create table private.keys(name text primary key, hash text not null, val text, at timestamptz not null default now(), last_at timestamptz, last_n int);   -- salt·night는 서버 안에서만 쓰는 값, backup은 지문만(val은 비움)
create table private.gone(key text primary key, blockers uuid[] not null default '{}', n int not null default 0, stop_why text, at timestamptz not null default now());
create table private.came_back(uid uuid primary key references public.profiles(id) on delete cascade, n int not null, at timestamptz not null default now());
alter table private.keys enable row level security; alter table private.gone enable row level security; alter table private.came_back enable row level security;
revoke all on private.keys, private.gone, private.came_back from public, anon, authenticated, service_role;
create function private.fp(p text) returns text language sql immutable set search_path='' as $$ select encode(sha256(convert_to(p,'UTF8')),'hex') $$;
insert into private.keys(name,hash,val) select n,private.fp(v),v from (select n,gen_random_uuid()::text||gen_random_uuid()::text v from unnest(array['salt','night']) n) x;

create function private.id_key(p_kind text,p_no text) returns text language sql stable security definer set search_path='' as $$
  select private.fp((select val from private.keys where name='salt')||':'||p_kind||':'||p_no) $$;
create function private.remember(p_uid uuid) returns void language plpgsql security definer set search_path='' as $$
declare b uuid[]; k int; w text;
begin
  select coalesce(array_agg(uid),'{}') into b from private.blocks where who=p_uid;
  select count(distinct coalesce(by_uid::text,id::text))+coalesce((select n from private.came_back where uid=p_uid),0) into k from private.reports where target_uid=p_uid and coalesce(memo,'') not like 'pass%';
  select why into w from private.stops where uid=p_uid;
  if cardinality(b)=0 and k=0 and w is null then return; end if;   -- 아무 일 없던 사람은 아무것도 남기지 않는다
  insert into private.gone(key,blockers,n,stop_why) select private.id_key(provider,provider_id),b,k,w from auth.identities where user_id=p_uid
    on conflict(key) do update set blockers=excluded.blockers,n=excluded.n,stop_why=excluded.stop_why,at=now();
end $$;
create or replace function private.delete_me() returns void language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; perform private.remember(auth.uid()); delete from auth.users where id=auth.uid(); end $$;
create function private.welcome_back(p_uid uuid) returns void language plpgsql security definer set search_path='' as $$
declare g private.gone;
begin
  for g in select x.* from private.gone x where x.at>now()-interval '6 months' and x.key in (select private.id_key(provider,provider_id) from auth.identities where user_id=p_uid) loop
    insert into private.blocks(uid,who) select p.id,p_uid from public.profiles p where p.id=any(g.blockers) and p.id<>p_uid on conflict do nothing;
    if g.stop_why is not null then insert into private.stops(uid,why) values(p_uid,g.stop_why) on conflict do nothing; end if;
    if g.n>0 then insert into private.came_back(uid,n) values(p_uid,g.n) on conflict(uid) do update set n=greatest(private.came_back.n,excluded.n); end if;
    delete from private.gone where key=g.key;
  end loop;
end $$;
create or replace function private.sign_up(p_nick text, p_name text, p_agreed text[], p_ver text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); n text := normalize(btrim(p_nick),NFC); m text := normalize(btrim(p_name),NFC);
begin
  if u is null then raise exception 'login'; end if;
  if exists(select 1 from public.profiles where id=u) then return 'exists'; end if;
  if not (coalesce(p_agreed,'{}') @> array['age','terms','privacy','location']) then return 'agree'; end if;
  if private.nick_bad(n) then return 'bad'; end if;
  if private.name_bad(m) then return 'badname'; end if;
  begin insert into public.profiles(id,nick,name) values(u,n,m);
  exception when unique_violation then return 'taken'; end;
  insert into private.consents(uid,item,ver) select u,x,p_ver from unnest(array['age','terms','privacy','location']) x;
  perform private.welcome_back(u);
  return 'ok';
end $$;

-- 신고된 글의 사진
create function private.file_held(p_name text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.reports r where r.kind='post' and r.target::text=split_part(p_name,'/',2) and r.target_uid::text=split_part(p_name,'/',1) and (r.done_at is null or r.done_at>now()-interval '30 days')) $$;
drop policy "내 사진만 지운다" on storage.objects;
create policy "내 사진만 지운다" on storage.objects for delete to authenticated using (bucket_id='posts' and split_part(name,'/',1)=(select auth.uid())::text and not private.file_held(name));
-- 글을 지운 뒤 남겨 둔 사진은 글쓴이에게도 안 보인다(신고당한 것을 이것으로 알아채지 못하게)
create or replace function private.file_see(p_name text) returns boolean language sql stable security definer set search_path='' as $$
  select case when p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/(r[1-9][0-9]{0,2}-)?[0-9]\.jpg$' or auth.uid() is null then false
    when split_part(p_name,'/',1)=auth.uid()::text then exists(select 1 from private.posts p where p.id::text=split_part(p_name,'/',2) and p.uid=auth.uid()) or not private.file_held(p_name)
    else coalesce((select private.can_see(auth.uid(),p) and split_part(p_name,'/',3) ~ ('^'||case when p.rev>0 then 'r'||p.rev||'-' else '' end||'[0-9]\.jpg$') and substring(p_name from '([0-9])\.jpg$')::int<p.n
      from private.posts p where p.id::text=split_part(p_name,'/',2) and p.uid::text=split_part(p_name,'/',1)),false) end $$;
create or replace function private.my_files() returns setof text language sql stable security definer set search_path='' as $$ select name from storage.objects where auth.uid() is not null and bucket_id='posts' and name like auth.uid()||'/%' and not private.file_held(name) $$;

-- 치울 사진: 하루가 지났고, 신고로 붙들려 있지 않고, 지금 글(또는 올리는 중·고치는 중인 글)이 쓰지 않는 것
create function private.trash_files() returns setof text language sql stable security definer set search_path='' as $$
  select f.name from storage.objects f where f.bucket_id='posts' and f.created_at<now()-interval '1 day' and not private.file_held(f.name) and not exists(
    select 1 from private.posts p left join private.edits e on e.pid=p.id where p.id::text=split_part(f.name,'/',2) and p.uid::text=split_part(f.name,'/',1)
      and (split_part(f.name,'/',3) like case when p.rev>0 then 'r'||p.rev||'-' else '' end||'_.jpg' or split_part(f.name,'/',3) like 'r'||e.rev||'-_.jpg'))
  order by f.name limit 500 $$;
create function private.sweep() returns int language plpgsql security definer set search_path='' as $$
declare k int; begin delete from private.gone where at<now()-interval '6 months'; get diagnostics k=row_count; return k; end $$;

-- 신고함: 지운 글의 사진도, 예전에 신고받고 탈퇴했던 사람인지도 보인다
create or replace function private.my_state() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('stop',(select jsonb_build_object('why',s.why,'ts',(extract(epoch from s.at)*1000)::bigint) from private.stops s where s.uid=auth.uid()),
    'hid',(select coalesce(jsonb_agg(p.id),'[]') from private.posts p where p.uid=auth.uid() and p.hidden_at is not null),'staff',private.is_staff(auth.uid()),
    'todo',case when private.is_staff(auth.uid()) then (select count(distinct (r.kind,r.target)) from private.reports r where r.done_at is null) end,
    'last',case when private.is_staff(auth.uid()) then (select (extract(epoch from max(r.at))*1000)::bigint from private.reports r where r.done_at is null) end,
    'bak',case when private.is_staff(auth.uid()) then (select jsonb_build_object('at',(extract(epoch from k.at)*1000)::bigint,'last',(extract(epoch from k.last_at)*1000)::bigint) from private.keys k where k.name='backup') end) where auth.uid() is not null $$;
create or replace function private.ops_list(p_done boolean) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.n desc,x.last desc),'[]') from (
    select r.kind,r.target,r.target_uid uid,max(coalesce(o.nick,r.shot->>'nick')) nick,count(*)::int n,jsonb_agg(distinct r.reason) reasons,(array_agg(r.shot order by r.at desc))[1] shot,
      (extract(epoch from max(r.at))*1000)::bigint last,max(r.memo) memo,
      (select count(distinct y.by_uid)::int from private.reports y where y.target_uid=r.target_uid) people,
      coalesce((select b.n from private.came_back b where b.uid=r.target_uid),0) back,max(o.nick) is null gone,
      exists(select 1 from private.stops s where s.uid=r.target_uid) stopped,
      coalesce(case r.kind when 'post' then (select p.hidden_at is not null from private.posts p where p.id=r.target) when 'comment' then (select c.hidden_at is not null from private.cmts c where c.id=r.target) end,false) hidden,
      case r.kind when 'post' then exists(select 1 from private.posts p where p.id=r.target) when 'comment' then exists(select 1 from private.cmts c where c.id=r.target) else max(o.nick) is not null end alive,
      case when r.kind='post' then (select coalesce(jsonb_agg(z.name order by z.name),'[]') from (select f.name from storage.objects f where f.bucket_id='posts' and f.name like r.target_uid||'/'||r.target||'/%' order by f.name limit 20) z) end files
    from private.reports r left join public.profiles o on o.id=r.target_uid where (r.done_at is not null)=coalesce(p_done,false) group by r.kind,r.target,r.target_uid order by max(r.at) desc limit 100) x);
end $$;

-- 서버 함수(밤 청소·백업)만 부르는 문. 로그인한 사람도, 로그인 안 한 사람도 못 부른다
create function private.key_ok(p_name text,p_key text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p_name in ('night','backup') and length(p_key) between 40 and 200 and exists(select 1 from private.keys where name=p_name and hash=private.fp(p_key)),false) $$;
create function private.key_mark(p_name text,p_n int) returns void language sql security definer set search_path='' as $$ update private.keys set last_at=now(),last_n=p_n where name=p_name and p_name in ('night','backup') $$;
create function private.dump_all() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('at',now(),'files',(select coalesce(jsonb_agg(name order by name),'[]') from storage.objects where bucket_id='posts'),'auth.users',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'aud',x.aud,'role',x.role,'raw_app_meta_data',x.raw_app_meta_data,'raw_user_meta_data',x.raw_user_meta_data,'created_at',x.created_at,'last_sign_in_at',x.last_sign_in_at) order by to_jsonb(x)::text),'[]') from auth.users x),'auth.identities',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'user_id',x.user_id,'provider',x.provider,'provider_id',x.provider_id,'identity_data',x.identity_data,'created_at',x.created_at) order by to_jsonb(x)::text),'[]') from auth.identities x),'public.profiles',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from public.profiles x),'private.consents',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.consents x),'private.posts',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.posts x),'private.likes',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.likes x),'private.cmts',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.cmts x),'private.blocks',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.blocks x),'private.reports',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.reports x),'private.follows',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.follows x),'private.checkins',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.checkins x),'private.saves',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.saves x),'private.prefs',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.prefs x),'private.msgs',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.msgs x),'private.staff',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.staff x),'private.stops',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.stops x),'private.ops_log',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.ops_log x),'private.came_back',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.came_back x)) as d
$$;
create function public.srv_key(p_name text,p_key text) returns boolean language sql stable security invoker set search_path='' as $$ select private.key_ok(p_name,p_key) $$;
create function public.srv_mark(p_name text,p_n int) returns void language sql security invoker set search_path='' as $$ select private.key_mark(p_name,p_n) $$;
create function public.srv_dump() returns jsonb language sql stable security invoker set search_path='' as $$ select private.dump_all() $$;
create function public.srv_trash() returns setof text language sql stable security invoker set search_path='' as $$ select private.trash_files() $$;
create function public.srv_sweep() returns int language sql security invoker set search_path='' as $$ select private.sweep() $$;
revoke execute on function private.fp(text), private.id_key(text,text), private.remember(uuid), private.welcome_back(uuid), private.file_held(text), private.trash_files(), private.sweep(), private.key_ok(text,text), private.key_mark(text,int), private.dump_all(),
  public.srv_key(text,text), public.srv_mark(text,int), public.srv_dump(), public.srv_trash(), public.srv_sweep() from public, anon, authenticated, service_role;
grant execute on function private.file_held(text) to authenticated;   -- 사진 규칙이 쓴다(앱에서는 부를 수 없다)
grant usage on schema private to service_role;
grant execute on function private.trash_files(), private.sweep(), private.key_ok(text,text), private.key_mark(text,int), private.dump_all(),
  public.srv_key(text,text), public.srv_mark(text,int), public.srv_dump(), public.srv_trash(), public.srv_sweep() to service_role;
