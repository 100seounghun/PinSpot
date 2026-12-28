-- 차단·신고(12-28, 로그인·서버 대화). 001 → 003 → 이것 → 004_edit(글 고치기) 순서(002 체크인은 이것 앞이든 뒤든 된다). private.feed를 다시 쓰는 규칙은 아래 feed의 is_blocked 두 곳을 그대로 옮긴다.
--  · 차단은 한쪽만 해도 서로 안 보인다: 글·사진·댓글(체크인도 002가 같은 is_blocked를 쓴다). 상대에게 알리지 않고, 상대에게는 '없는 글'과 똑같은 대답이 간다.
--  · 차단한 두 사람이 서로의 글에 남긴 댓글·하트는 다른 사람에게도 안 보인다(괴롭히는 댓글이 내 글에 그대로 걸려 있으면 안 되므로). 지우지는 않아서 차단을 풀면 돌아온다.
--  · 누가 나를 차단했는지, 누가 신고했는지는 어디에서도 알 수 없다. 표는 아무도 직접 못 본다.
create table private.blocks(uid uuid not null references public.profiles(id) on delete cascade, who uuid not null references public.profiles(id) on delete cascade, at timestamptz not null default now(), primary key(uid,who), check (uid<>who));
create index on private.blocks(who);
create table private.reports(
  id bigint generated always as identity primary key,
  by_uid uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('post','comment','user')),
  target uuid not null,                                  -- 글·댓글·사람 번호
  target_uid uuid not null,                              -- 신고당한 사람
  reason text not null check (reason in ('spam','abuse','sexual','fakeloc','privacy','other')),
  shot jsonb not null default '{}',                      -- 신고한 순간의 내용(나중에 고치거나 지워도 무엇이었는지 알 수 있게). 정확한 자리·주소는 넣지 않는다
  at timestamptz not null default now(),
  done_at timestamptz, memo text,
  unique(by_uid,kind,target)
);
create index on private.reports(at desc) where done_at is null;
create index on private.reports(target);
alter table private.blocks enable row level security; alter table private.reports enable row level security;
revoke all on private.blocks, private.reports from public, anon, authenticated;

create or replace function private.is_blocked(p_a uuid,p_b uuid) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from private.blocks where uid=p_a and who=p_b) or exists(select 1 from private.blocks where uid=p_b and who=p_a) $$;

create function private.block_user(p_who uuid) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) or not private.is_member(p_who) or p_who=u then return 'none'; end if;
  if (select count(*) from private.blocks where uid=u)>=2000 then return 'many'; end if;
  insert into private.blocks(uid,who) values(u,p_who) on conflict do nothing;   -- 팔로우 표가 생기면 여기서 서로의 팔로우도 끊는다
  return 'ok';
end $$;
create function private.unblock_user(p_who uuid) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; delete from private.blocks where uid=auth.uid() and who=p_who; return 'ok'; end $$;
create function private.my_blocks() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('uid',b.who,'nick',o.nick) order by b.at),'[]') from private.blocks b join public.profiles o on o.id=b.who where b.uid=auth.uid() $$;

-- 신고: 내가 볼 수 있는 것만 신고할 수 있다(번호만 넣어 남의 비공개 글이 있는지 떠보지 못하게). 같은 것을 또 신고하면 한 줄 그대로
create function private.report(p_kind text,p_id uuid,p_reason text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); r private.posts; c private.cmts; o public.profiles; t uuid; s jsonb;
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return 'none'; end if;
  if p_reason is null or p_reason not in ('spam','abuse','sexual','fakeloc','privacy','other') then return 'bad'; end if;
  if p_kind='post' then
    select * into r from private.posts where id=p_id; if not private.can_see(u,r) then return 'none'; end if;
    t:=r.uid; s:=jsonb_build_object('kind',r.kind,'txt',r.txt,'n',r.n,'place',case when r.fuzzy then r.area else r.place end,'ts',r.ts);
  elsif p_kind='comment' then
    select * into c from private.cmts where id=p_id; select * into r from private.posts where id=c.pid;
    if c.id is null or not private.can_see(u,r) or private.is_blocked(u,c.uid) or private.is_blocked(r.uid,c.uid) then return 'none'; end if;
    t:=c.uid; s:=jsonb_build_object('txt',c.txt,'pid',c.pid,'ts',c.at);
  elsif p_kind='user' then
    select * into o from public.profiles where id=p_id; if o.id is null then return 'none'; end if;
    t:=o.id; s:=jsonb_build_object('name',o.name,'bio',o.bio);
  else return 'bad'; end if;
  if t=u then return 'bad'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,4));
  if exists(select 1 from private.reports where by_uid=u and kind=p_kind and target=p_id) then return 'ok'; end if;
  if (select count(*) from private.reports where by_uid=u and at>now()-interval '1 day')>=50 then return 'many'; end if;
  insert into private.reports(by_uid,kind,target,target_uid,reason,shot) values(u,p_kind,p_id,t,p_reason,s||jsonb_build_object('nick',(select nick from public.profiles where id=t)));
  return 'ok';
end $$;

-- 운영자가 보는 신고함(서버 관리 화면에서만 열린다)
create view private.report_box with (security_invoker=true) as
  select r.id as "번호", to_char(r.at at time zone 'Asia/Seoul','MM-DD HH24:MI') as "신고한 때",
    case r.kind when 'post' then '게시물' when 'comment' then '댓글' else '사람' end as "무엇을",
    case r.reason when 'spam' then '스팸·광고' when 'abuse' then '비방·혐오·괴롭힘' when 'sexual' then '음란·선정적' when 'fakeloc' then '허위 위치' when 'privacy' then '개인정보 노출' else '기타' end as "이유",
    coalesce(t.nick,r.shot->>'nick') as "신고당한 사람", coalesce(r.shot->>'txt',r.shot->>'bio') as "내용", (r.shot->>'n')::int as "사진 수", r.shot->>'place' as "장소",
    (select count(*) from private.reports x where x.kind=r.kind and x.target=r.target) as "같은 것 신고 수",
    (select count(distinct x.by_uid) from private.reports x where x.target_uid=r.target_uid) as "이 사람을 신고한 사람 수",
    case r.kind when 'post' then exists(select 1 from private.posts p where p.id=r.target) when 'comment' then exists(select 1 from private.cmts c where c.id=r.target) else t.id is not null end as "아직 있음",
    b.nick as "신고한 사람", to_char(r.done_at at time zone 'Asia/Seoul','MM-DD HH24:MI') as "처리한 때", r.memo as "메모", r.target
  from private.reports r left join public.profiles t on t.id=r.target_uid left join public.profiles b on b.id=r.by_uid order by r.done_at is not null, r.at desc;
revoke all on private.report_box from public, anon, authenticated;

-- 003의 두 함수를 다시: 글 주인과 차단한 사이인 사람의 댓글·하트는 아무에게도 안 센다
create or replace function private.like_post(p_id uuid,p_on boolean) returns integer language plpgsql security definer set search_path='' as $$
declare r private.posts;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  select * into r from private.posts where id=p_id;
  if not private.can_see(auth.uid(),r) then return -1; end if;
  if p_on then insert into private.likes(pid,uid) values(p_id,auth.uid()) on conflict do nothing; else delete from private.likes where pid=p_id and uid=auth.uid(); end if;
  return (select count(*)::int from private.likes l where l.pid=p_id and not private.is_blocked(r.uid,l.uid));
end $$;
create or replace function private.feed() returns jsonb language sql stable security definer set search_path='' as $$
  with v as (select auth.uid() u),
  pick as (select p.* from v, private.posts p where p.ready and p.uid=v.u order by p.ts desc limit 100),
  oth as (select p.* from v, private.posts p where p.ready and p.uid<>v.u and private.can_see(v.u,p) order by p.ts desc limit 300),
  a as (select * from pick union all select * from oth)
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'uid',a.uid,'me',a.uid=v.u,'nick',o.nick,'kind',a.kind,'txt',a.txt,
      'lat',case when h.f then round(a.lat::numeric,2) else a.lat::numeric end,'lng',case when h.f then round(a.lng::numeric,2) else a.lng::numeric end,
      'place',case when h.f then null else a.place end,'place_id',case when h.f then null else a.place_id end,'area',case when h.f then a.area end,
      'here',a.here,'vis',case when a.uid=v.u then a.vis end,'with',a.with_ids,'ir',a.ir,'tcard',a.tcard,'n',a.n,
      'ts',(extract(epoch from a.ts)*1000)::bigint,'edited',(extract(epoch from a.edited_at)*1000)::bigint,
      'likes',(select count(*) from private.likes l where l.pid=a.id and not private.is_blocked(a.uid,l.uid)),'liked',exists(select 1 from private.likes l where l.pid=a.id and l.uid=v.u),
      'cmts',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'uid',c.uid,'me',c.uid=v.u,'nick',c.nick,'txt',c.txt,'ts',(extract(epoch from c.at)*1000)::bigint) order by c.at),'[]')
         from (select c.*, w.nick from private.cmts c join public.profiles w on w.id=c.uid where c.pid=a.id and not private.is_blocked(v.u,c.uid) and not private.is_blocked(a.uid,c.uid) order by c.at desc limit 100) c)
    ) order by a.ts desc),'[]')
  from v, a join public.profiles o on o.id=a.uid cross join lateral (select a.fuzzy and a.uid<>(select u from v) as f) h
  where private.is_member(v.u) $$;

create function public.block_user(p_who uuid) returns text language sql security invoker set search_path='' as $$ select private.block_user(p_who) $$;
create function public.unblock_user(p_who uuid) returns text language sql security invoker set search_path='' as $$ select private.unblock_user(p_who) $$;
create function public.my_blocks() returns jsonb language sql stable security invoker set search_path='' as $$ select private.my_blocks() $$;
create function public.report(p_kind text,p_id uuid,p_reason text) returns text language sql security invoker set search_path='' as $$ select private.report(p_kind,p_id,p_reason) $$;
revoke execute on function private.is_blocked(uuid,uuid), private.block_user(uuid), private.unblock_user(uuid), private.my_blocks(), private.report(text,uuid,text), public.block_user(uuid), public.unblock_user(uuid), public.my_blocks(), public.report(text,uuid,text) from public, anon, authenticated;
grant execute on function private.block_user(uuid), private.unblock_user(uuid), private.my_blocks(), private.report(text,uuid,text), public.block_user(uuid), public.unblock_user(uuid), public.my_blocks(), public.report(text,uuid,text) to authenticated;
