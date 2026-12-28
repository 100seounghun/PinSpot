-- 팔로우와 공개·비공개 계정, 사람 찾기(12-29, 로그인·서버 대화). 001 → 003 → 004_safety → 004_edit → 이것.
--  · 공개 계정은 누르면 바로 팔로우, 비공개 계정은 요청하고 그 사람이 수락해야 팔로우(12-28 사용자).
--  · 거절해도 요청한 사람에게는 계속 '요청함'으로 보인다. 30일 안에는 취소하고 다시 요청해도 거절한 사람에게 또 뜨지 않는다.
--  · 상태: ok 팔로우 중 / ask 기다림 / no 거절됨(요청한 사람 눈에는 ask) / nx 거절된 뒤 스스로 취소함(요청한 사람 눈에는 없음)
--  · 차단하면 서로의 팔로우와 요청이 끊긴다. 풀어도 저절로 돌아오지 않는다.
create table private.follows(uid uuid not null references public.profiles(id) on delete cascade, who uuid not null references public.profiles(id) on delete cascade,
  st text not null check (st in ('ok','ask','no','nx')), asked boolean not null default false, at timestamptz not null default now(), primary key(uid,who), check (uid<>who));   -- asked: 요청하고 수락받은 팔로우(알림 글이 다르다)
create index on private.follows(who,st,at desc);
alter table private.follows enable row level security; revoke all on private.follows from public, anon, authenticated;

create or replace function private.is_follower(p_viewer uuid,p_owner uuid) returns boolean language sql stable set search_path='' as $$ select exists(select 1 from private.follows where uid=p_viewer and who=p_owner and st='ok') $$;

create function private.follow(p_who uuid) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); o public.profiles; f private.follows; n text;
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) or p_who is null or p_who=u then return 'none'; end if;
  select * into o from public.profiles where id=p_who for share;   -- 공개·비공개를 바꾸는 순간과 겹치지 않게
  if o.id is null or private.is_blocked(u,p_who) then return 'none'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,5));
  select * into f from private.follows where uid=u and who=p_who;
  if f.st='ok' then return 'ok'; end if;
  if not o.is_private then n := 'ok'; elsif f.st in ('no','nx') and f.at>now()-interval '30 days' then n := 'no'; else n := 'ask'; end if;
  if f.st is not distinct from n then return case when n='ok' then 'ok' else 'ask' end; end if;
  if f.uid is null and (select count(*) from private.follows where uid=u and at>now()-interval '1 day')>=200 then return 'many'; end if;
  insert into private.follows(uid,who,st,asked) values(u,p_who,n,n<>'ok') on conflict(uid,who) do update set st=excluded.st, asked=excluded.asked, at=case when excluded.st='no' then private.follows.at else now() end;
  return case when n='ok' then 'ok' else 'ask' end;
end $$;
create function private.unfollow(p_who uuid) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if;
  update private.follows set st='nx' where uid=auth.uid() and who=p_who and st='no'; delete from private.follows where uid=auth.uid() and who=p_who and st in ('ok','ask'); return 'ok'; end $$;
-- 나에게 온 요청에 답하기 / 내 팔로워에서 빼기(알리지 않는다)
create function private.answer_follow(p_who uuid,p_yes boolean) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if;
  update private.follows set st=case when p_yes then 'ok' else 'no' end, at=now() where uid=p_who and who=auth.uid() and st='ask'; return case when found then 'ok' else 'none' end; end $$;
create function private.drop_follower(p_who uuid) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; delete from private.follows where uid=p_who and who=auth.uid() and st='ok'; return 'ok'; end $$;
-- 공개로 바꾸면 기다리던 요청은 바로 팔로우가 된다. 비공개로 바꿔도 지금 팔로워는 그대로다
create function private.set_private(p_on boolean) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; if p_on is null then return 'bad'; end if;
  update public.profiles set is_private=p_on, updated_at=now() where id=auth.uid(); if not found then return 'none'; end if;
  if not p_on then update private.follows set st='ok', at=now() where who=auth.uid() and st='ask'; end if; return 'ok'; end $$;

-- 내 팔로우 한 묶음: 앱을 열 때와 새로고침할 때
create function private.my_follows() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('private',me.is_private,
    'following',(select coalesce(jsonb_agg(jsonb_build_object('uid',x.who,'nick',x.nick,'st',case when x.st='ok' then 'ok' else 'ask' end) order by x.at desc),'[]') from (select f.*,o.nick from private.follows f join public.profiles o on o.id=f.who where f.uid=me.id and f.st<>'nx' order by f.at desc limit 2000) x),
    'followers',(select coalesce(jsonb_agg(jsonb_build_object('uid',x.uid,'nick',x.nick) order by x.at desc),'[]') from (select f.*,o.nick from private.follows f join public.profiles o on o.id=f.uid where f.who=me.id and f.st='ok' order by f.at desc limit 2000) x),
    'asks',(select coalesce(jsonb_agg(jsonb_build_object('uid',x.uid,'nick',x.nick,'ts',(extract(epoch from x.at)*1000)::bigint) order by x.at desc),'[]') from (select f.*,o.nick from private.follows f join public.profiles o on o.id=f.uid where f.who=me.id and f.st='ask' order by f.at desc limit 200) x))
  from public.profiles me where me.id=auth.uid() $$;
-- 다른 사람 프로필 머리: 닉네임·이름·소개·숫자·내가 팔로우하는지. 차단한 사이면 없는 사람과 똑같이 null
create function private.person(p_uid uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('uid',o.id,'nick',o.nick,'name',o.name,'bio',o.bio,'private',o.is_private,
    'st',(select case when f.st='ok' then 'ok' when f.st in ('ask','no') then 'ask' end from private.follows f where f.uid=auth.uid() and f.who=o.id),
    'followers',(select count(*) from private.follows f where f.who=o.id and f.st='ok' and not private.is_blocked(auth.uid(),f.uid)),
    'following',(select count(*) from private.follows f where f.uid=o.id and f.st='ok' and not private.is_blocked(auth.uid(),f.who)))
  from public.profiles o where o.id=p_uid and private.is_member(auth.uid()) and not private.is_blocked(auth.uid(),o.id) $$;
-- 다른 사람의 팔로워·팔로잉 목록: 내가 팔로우하는 사람 것만(앱의 규칙과 같다). 못 보면 null
create function private.follow_list(p_uid uuid,p_kind text) returns jsonb language sql stable security definer set search_path='' as $$
  select case when auth.uid() is null or p_kind not in ('followers','following') or not (p_uid=auth.uid() or private.is_follower(auth.uid(),p_uid) and not private.is_blocked(auth.uid(),p_uid)) then null else
    (select coalesce(jsonb_agg(jsonb_build_object('uid',x.id,'nick',x.nick) order by x.at desc),'[]') from (select o.id,o.nick,f.at from private.follows f join public.profiles o on o.id=case when p_kind='followers' then f.uid else f.who end
      where f.st='ok' and case when p_kind='followers' then f.who else f.uid end=p_uid and not private.is_blocked(auth.uid(),o.id) order by f.at desc limit 1000) x) end $$;
-- 닉네임으로 사람 찾기(비공개 계정도 찾아야 요청할 수 있다). 같은 이름 → 그 글자로 시작 → 들어 있음
create function private.find_people(p_q text) returns jsonb language sql stable security definer set search_path='' as $$
  with q as (select lower(regexp_replace(normalize(coalesce(p_q,''),NFC),'[^0-9A-Za-z\uAC00-\uD7A3]','','g')) t)
  select coalesce(jsonb_agg(jsonb_build_object('uid',x.id,'nick',x.nick) order by x.r,x.nick),'[]') from (select o.id,o.nick,case when o.nick_key=q.t then 0 when starts_with(o.nick_key,q.t) then 1 else 2 end r from q, public.profiles o
    where private.is_member(auth.uid()) and char_length(q.t) between 1 and 20 and strpos(o.nick_key,q.t)>0 and o.id<>auth.uid() and not private.is_blocked(auth.uid(),o.id) order by 3,2 limit 8) x $$;

-- 004의 차단을 다시: 팔로우와 요청도 끊는다
create or replace function private.block_user(p_who uuid) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) or not private.is_member(p_who) or p_who=u then return 'none'; end if;
  if (select count(*) from private.blocks where uid=u)>=2000 then return 'many'; end if;
  insert into private.blocks(uid,who) values(u,p_who) on conflict do nothing;
  delete from private.follows where (uid=u and who=p_who) or (uid=p_who and who=u);
  return 'ok';
end $$;

create function public.follow(p_who uuid) returns text language sql security invoker set search_path='' as $$ select private.follow(p_who) $$;
create function public.unfollow(p_who uuid) returns text language sql security invoker set search_path='' as $$ select private.unfollow(p_who) $$;
create function public.answer_follow(p_who uuid,p_yes boolean) returns text language sql security invoker set search_path='' as $$ select private.answer_follow(p_who,p_yes) $$;
create function public.drop_follower(p_who uuid) returns text language sql security invoker set search_path='' as $$ select private.drop_follower(p_who) $$;
create function public.set_private(p_on boolean) returns text language sql security invoker set search_path='' as $$ select private.set_private(p_on) $$;
create function public.my_follows() returns jsonb language sql stable security invoker set search_path='' as $$ select private.my_follows() $$;
create function public.person(p_uid uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select private.person(p_uid) $$;
create function public.follow_list(p_uid uuid,p_kind text) returns jsonb language sql stable security invoker set search_path='' as $$ select private.follow_list(p_uid,p_kind) $$;
create function public.find_people(p_q text) returns jsonb language sql stable security invoker set search_path='' as $$ select private.find_people(p_q) $$;
revoke execute on function private.is_follower(uuid,uuid), private.follow(uuid), private.unfollow(uuid), private.answer_follow(uuid,boolean), private.drop_follower(uuid), private.set_private(boolean), private.my_follows(), private.person(uuid), private.follow_list(uuid,text), private.find_people(text),
  public.follow(uuid), public.unfollow(uuid), public.answer_follow(uuid,boolean), public.drop_follower(uuid), public.set_private(boolean), public.my_follows(), public.person(uuid), public.follow_list(uuid,text), public.find_people(text) from public, anon, authenticated;
grant execute on function private.follow(uuid), private.unfollow(uuid), private.answer_follow(uuid,boolean), private.drop_follower(uuid), private.set_private(boolean), private.my_follows(), private.person(uuid), private.follow_list(uuid,text), private.find_people(text),
  public.follow(uuid), public.unfollow(uuid), public.answer_follow(uuid,boolean), public.drop_follower(uuid), public.set_private(boolean), public.my_follows(), public.person(uuid), public.follow_list(uuid,text), public.find_people(text) to authenticated;
