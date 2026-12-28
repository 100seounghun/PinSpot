-- 운영(12-29, 로그인·서버 대화): 글·댓글 가리기, 계정 멈추기, 신고함. 003·004·005 다음.
--  · 운영자(private.staff에 있는 사람)만 쓸 수 있다. 운영자 목록은 서버 관리 화면에서만 바꾼다 — 앱에서 스스로 운영자가 되는 길은 없다.
--  · 가리기는 지우기가 아니다: 남에게만 안 보이고, 되돌릴 수 있다. 글쓴이는 자기 글을 그대로 보되 가려졌다는 것을 안다(my_state).
--  · 멈춘 계정은 아무것도 올리거나 볼 수 없고(is_member가 거짓), 예전에 쓴 것도 모두에게 안 보인다(is_blocked가 참). 풀면 모두 돌아온다. 탈퇴는 언제든 할 수 있다.
--  · 운영자가 한 일은 모두 private.ops_log에 남는다.
create table private.staff(uid uuid primary key references public.profiles(id) on delete cascade, at timestamptz not null default now());
create table private.stops(uid uuid primary key references public.profiles(id) on delete cascade, why text not null default '', at timestamptz not null default now());
create table private.ops_log(id bigint generated always as identity primary key, by_uid uuid, act text not null, kind text not null, target uuid not null, target_uid uuid, memo text, at timestamptz not null default now());
alter table private.posts add column hidden_at timestamptz;
alter table private.cmts add column hidden_at timestamptz;
alter table private.staff enable row level security; alter table private.stops enable row level security; alter table private.ops_log enable row level security;
revoke all on private.staff, private.stops, private.ops_log from public, anon, authenticated;
create function private.is_staff(p uuid) returns boolean language sql stable security definer set search_path='' as $$ select p is not null and exists(select 1 from private.staff s where s.uid=p and not exists(select 1 from private.stops x where x.uid=p)) $$;

create or replace function private.is_member(p uuid) returns boolean language sql stable security definer set search_path='' as $$ select p is not null and exists(select 1 from public.profiles where id=p) and not exists(select 1 from private.stops where uid=p) $$;
create or replace function private.is_blocked(p_a uuid,p_b uuid) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from private.blocks where uid=p_a and who=p_b) or exists(select 1 from private.blocks where uid=p_b and who=p_a) or exists(select 1 from private.stops where uid in (p_a,p_b)) $$;
create or replace function private.can_see(p_viewer uuid, p private.posts) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p.ready and private.is_member(p_viewer) and (p.uid=p_viewer or (
      p.hidden_at is null and not private.is_blocked(p_viewer,p.uid)
      and (p.kind<>'moment' or p.ts>now()-interval '24 hours')
      and (p.vis='all' and not (select is_private from public.profiles where id=p.uid) or p.vis in ('all','followers') and private.is_follower(p_viewer,p.uid)))),false) $$;

-- 004_edit의 feed를 다시: 가린 댓글은 쓴 사람에게만(나머지는 004_edit과 같다)
create or replace function private.feed() returns jsonb language sql stable security definer set search_path='' as $$
  with v as (select auth.uid() u),
  pick as (select p.* from v, private.posts p where p.ready and p.uid=v.u order by p.ts desc limit 100),
  oth as (select p.* from v, private.posts p where p.ready and p.uid<>v.u and private.can_see(v.u,p) order by p.ts desc limit 300),
  a as (select * from pick union all select * from oth)
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'uid',a.uid,'me',a.uid=v.u,'nick',o.nick,'kind',a.kind,'txt',a.txt,
      'lat',case when h.f then round(a.lat::numeric,2) else a.lat::numeric end,'lng',case when h.f then round(a.lng::numeric,2) else a.lng::numeric end,
      'place',case when h.f then null else a.place end,'place_id',case when h.f then null else a.place_id end,'area',case when h.f then a.area end,
      'here',a.here,'vis',case when a.uid=v.u then a.vis end,'with',a.with_ids,'ir',a.ir,'tcard',a.tcard,'n',a.n,'rev',a.rev,'fz',case when a.uid=v.u then a.fuzzy end,
      'ts',(extract(epoch from a.ts)*1000)::bigint,'edited',(extract(epoch from a.edited_at)*1000)::bigint,
      'likes',(select count(*) from private.likes l where l.pid=a.id and not private.is_blocked(a.uid,l.uid)),'liked',exists(select 1 from private.likes l where l.pid=a.id and l.uid=v.u),
      'cmts',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'uid',c.uid,'me',c.uid=v.u,'nick',c.nick,'txt',c.txt,'ts',(extract(epoch from c.at)*1000)::bigint) order by c.at),'[]')
         from (select c.*, w.nick from private.cmts c join public.profiles w on w.id=c.uid where c.pid=a.id and (c.hidden_at is null or c.uid=v.u) and not private.is_blocked(v.u,c.uid) and not private.is_blocked(a.uid,c.uid) order by c.at desc limit 100) c)
    ) order by a.ts desc),'[]')
  from v, a join public.profiles o on o.id=a.uid cross join lateral (select a.fuzzy and a.uid<>(select u from v) as f) h
  where private.is_member(v.u) $$;

-- 내 상태: 멈춘 계정인지, 가려진 내 글
create function private.my_state() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('stop',(select jsonb_build_object('why',s.why,'ts',(extract(epoch from s.at)*1000)::bigint) from private.stops s where s.uid=auth.uid()),
    'hid',(select coalesce(jsonb_agg(p.id),'[]') from private.posts p where p.uid=auth.uid() and p.hidden_at is not null),'staff',private.is_staff(auth.uid()),
    'todo',case when private.is_staff(auth.uid()) then (select count(distinct (r.kind,r.target)) from private.reports r where r.done_at is null) end) where auth.uid() is not null $$;

-- 신고함: 같은 것에 온 신고는 한 줄로. 오래된 것부터가 아니라 많이 신고된 것부터
create function private.ops_list(p_done boolean) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.n desc,x.last desc),'[]') from (
    select r.kind,r.target,r.target_uid uid,max(coalesce(o.nick,r.shot->>'nick')) nick,count(*)::int n,jsonb_agg(distinct r.reason) reasons,(array_agg(r.shot order by r.at desc))[1] shot,
      (extract(epoch from max(r.at))*1000)::bigint last,max(r.memo) memo,
      (select count(distinct y.by_uid)::int from private.reports y where y.target_uid=r.target_uid) people,
      exists(select 1 from private.stops s where s.uid=r.target_uid) stopped,
      coalesce(case r.kind when 'post' then (select p.hidden_at is not null from private.posts p where p.id=r.target) when 'comment' then (select c.hidden_at is not null from private.cmts c where c.id=r.target) end,false) hidden,
      case r.kind when 'post' then exists(select 1 from private.posts p where p.id=r.target) when 'comment' then exists(select 1 from private.cmts c where c.id=r.target) else max(o.nick) is not null end alive,
      case when r.kind='post' then (select coalesce(jsonb_agg(f.name order by f.name),'[]') from private.posts p join storage.objects f on f.bucket_id='posts' and f.name like p.uid||'/'||p.id||'/'||case when p.rev>0 then 'r'||p.rev||'-' else '' end||'_.jpg' where p.id=r.target) end files
    from private.reports r left join public.profiles o on o.id=r.target_uid where (r.done_at is not null)=coalesce(p_done,false) group by r.kind,r.target,r.target_uid order by max(r.at) desc limit 100) x);
end $$;
-- 처리: hide 가리기 / show 다시 보이기 / stop 계정 멈추기 / go 다시 쓰게 하기 / pass 문제없음. 처리하면 그 신고들은 신고함에서 빠진다
create function private.ops_act(p_kind text,p_target uuid,p_act text,p_memo text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); t uuid; m text := left(coalesce(p_memo,''),200);
begin
  if not private.is_staff(u) then raise exception 'staff'; end if;
  if p_kind is null or p_kind not in ('post','comment','user') or p_act is null or p_act not in ('hide','show','stop','go','pass') then return 'bad'; end if;
  select case p_kind when 'post' then (select uid from private.posts where id=p_target) when 'comment' then (select uid from private.cmts where id=p_target) else (select id from public.profiles where id=p_target) end into t;
  if t is null then select target_uid into t from private.reports where kind=p_kind and target=p_target limit 1; end if;
  if t is null then return 'none'; end if;
  if p_act in ('hide','show') then
    if p_kind='post' then update private.posts set hidden_at=case when p_act='hide' then now() end where id=p_target;
    elsif p_kind='comment' then update private.cmts set hidden_at=case when p_act='hide' then now() end where id=p_target; else return 'bad'; end if;
    if not found then return 'none'; end if;
  elsif p_act='stop' then
    if private.is_staff(t) or not exists(select 1 from public.profiles where id=t) then return 'none'; end if;   -- 운영자끼리는 멈추지 못한다
    insert into private.stops(uid,why) values(t,m) on conflict(uid) do update set why=excluded.why;
  elsif p_act='go' then delete from private.stops where uid=t; end if;
  update private.reports set done_at=now(),memo=nullif(p_act||case when m<>'' then ' · '||m else '' end,'') where kind=p_kind and target=p_target and done_at is null;
  insert into private.ops_log(by_uid,act,kind,target,target_uid,memo) values(u,p_act,p_kind,p_target,t,nullif(m,''));
  return 'ok';
end $$;
-- 운영자는 신고된 글의 사진만 볼 수 있다(신고 안 된 비공개 글은 운영자도 앱에서 못 본다)
create function private.ops_file(p_name text) returns boolean language sql stable security definer set search_path='' as $$
  select private.is_staff(auth.uid()) and exists(select 1 from private.reports r where r.kind='post' and r.target::text=split_part(p_name,'/',2) and r.target_uid::text=split_part(p_name,'/',1)) $$;
create policy "운영자는 신고된 글의 사진" on storage.objects for select to authenticated using (bucket_id='posts' and private.ops_file(name));

create function public.my_state() returns jsonb language sql stable security invoker set search_path='' as $$ select private.my_state() $$;
create function public.ops_list(p_done boolean) returns jsonb language sql stable security invoker set search_path='' as $$ select private.ops_list(p_done) $$;
create function public.ops_act(p_kind text,p_target uuid,p_act text,p_memo text) returns text language sql security invoker set search_path='' as $$ select private.ops_act(p_kind,p_target,p_act,p_memo) $$;
revoke execute on function private.is_staff(uuid), private.my_state(), private.ops_list(boolean), private.ops_act(text,uuid,text,text), private.ops_file(text), public.my_state(), public.ops_list(boolean), public.ops_act(text,uuid,text,text) from public, anon, authenticated;
grant execute on function private.my_state(), private.ops_list(boolean), private.ops_act(text,uuid,text,text), private.ops_file(text), public.my_state(), public.ops_list(boolean), public.ops_act(text,uuid,text,text) to authenticated;
