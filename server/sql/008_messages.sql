-- 메시지와 알림(12-29, 로그인·서버 대화). 005·007_ops 다음.
--  · 메시지는 보낸 사람과 받는 사람 둘만 본다. 읽었는지는 상대에게 알려 주지 않는다(앱에 그런 표시가 없다).
--  · 차단한 사이면 서로 보낼 수 없고, 예전 대화도 목록에서 사라진다(풀면 돌아온다). 보내는 사람에게는 '받지 않기'와 똑같은 대답(closed)만 간다.
--  · '메시지 받기' 설정은 처음 거는 말에만: 내가 한 번이라도 답한(보낸) 사람은 이어서 보낼 수 있다.
--  · 알림은 따로 적어 두지 않고 하트·댓글·팔로우 표에서 바로 만든다 — 하트를 취소하거나 댓글을 지우면 알림도 사라진다.
create table private.prefs(uid uuid primary key references public.profiles(id) on delete cascade, dm_allow text not null default 'all' check (dm_allow in ('all','followers','none')), ntf_seen timestamptz not null default '2000-01-01');
create table private.msgs(id uuid primary key, uid uuid not null references public.profiles(id) on delete cascade, who uuid not null references public.profiles(id) on delete cascade,
  txt text not null check (char_length(txt) between 1 and 1000), at timestamptz not null default clock_timestamp(), seen boolean not null default false, check (uid<>who));
create index on private.msgs(uid,who,at desc);
create index on private.msgs(who,uid,at desc);
create index on private.msgs(who) where not seen;
alter table private.prefs enable row level security; alter table private.msgs enable row level security; revoke all on private.prefs, private.msgs from public, anon, authenticated;

-- 보내기: 번호는 휴대폰이 만든다(끊겨서 다시 보내도 하나). 결과 st: ok / closed(보낼 수 없음) / many / bad
create function private.send_msg(p_id uuid,p_who uuid,p_txt text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); m private.msgs; t text := btrim(coalesce(p_txt,''),E' \t\r\n'); a text;
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) or not private.is_member(p_who) or p_who=u or private.is_blocked(u,p_who) then return '{"st":"closed"}'; end if;
  if p_id is null or char_length(t) not between 1 and 1000 then return '{"st":"bad"}'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,8));
  select * into m from private.msgs where id=p_id;
  if m.id is not null then if m.uid=u and m.who=p_who then return jsonb_build_object('st','ok','ts',(extract(epoch from m.at)*1000)::bigint); end if; return '{"st":"bad"}'; end if;
  if (select count(*) from private.msgs where uid=u and at>now()-interval '1 day')>=1000 then return '{"st":"many"}'; end if;
  if not exists(select 1 from private.msgs where uid=p_who and who=u) then   -- 상대가 나에게 보낸 적이 없다 = 아직 처음 거는 말
    a := coalesce((select dm_allow from private.prefs where uid=p_who),'all');
    if a='none' or a='followers' and not private.is_follower(u,p_who) then return '{"st":"closed"}'; end if;
    if not exists(select 1 from private.msgs where uid=u and who=p_who) and (select count(distinct x.who) from private.msgs x where x.uid=u and x.at>now()-interval '1 day' and not exists(select 1 from private.msgs y where y.uid=u and y.who=x.who and y.at<=now()-interval '1 day'))>=30 then return '{"st":"many"}'; end if;   -- 하루에 새로 말 거는 사람 30명까지
  end if;
  insert into private.msgs(id,uid,who,txt) values(p_id,u,p_who,t) returning * into m;
  return jsonb_build_object('st','ok','ts',(extract(epoch from m.at)*1000)::bigint);
end $$;
-- 내 대화 목록: 사람마다 마지막 말과 안 읽은 수
create function private.my_dms() returns jsonb language sql stable security definer set search_path='' as $$
  select case when private.is_member(auth.uid()) then jsonb_build_object('allow',coalesce((select dm_allow from private.prefs where uid=auth.uid()),'all'),'list',(select coalesce(jsonb_agg(jsonb_build_object('uid',x.p,'nick',o.nick,'id',x.id,'me',x.uid=auth.uid(),'txt',x.txt,'ts',(extract(epoch from x.at)*1000)::bigint,
      'unread',(select count(*) from private.msgs n where n.who=auth.uid() and n.uid=x.p and not n.seen)) order by x.at desc),'[]')
    from (select * from (select distinct on (p) * from (select m.*,m.who p from private.msgs m where m.uid=auth.uid() union all select m.*,m.uid from private.msgs m where m.who=auth.uid()) a order by p,at desc) b where not private.is_blocked(auth.uid(),b.p) order by at desc limit 200) x join public.profiles o on o.id=x.p)) end $$;
-- 한 사람과의 대화: 새것부터 60개(p_before보다 앞의 것), 펼치면 읽은 것이 된다
create function private.get_dm(p_who uuid,p_before bigint,p_read boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'login'; end if;
  if p_who is null or not private.is_member(u) or private.is_blocked(u,p_who) then return '[]'; end if;
  if p_read then update private.msgs set seen=true where who=u and uid=p_who and not seen; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'me',x.uid=u,'txt',x.txt,'ts',(extract(epoch from x.at)*1000)::bigint) order by x.at),'[]') from (
    select * from ((select * from private.msgs where uid=u and who=p_who and (p_before is null or at<to_timestamp(p_before/1000.0)) order by at desc limit 60) union all (select * from private.msgs where uid=p_who and who=u and (p_before is null or at<to_timestamp(p_before/1000.0)) order by at desc limit 60)) y order by at desc limit 60) x);
end $$;
create function private.set_dm_allow(p_v text) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; if not private.is_member(auth.uid()) or p_v is null or p_v not in ('all','followers','none') then return 'bad'; end if;
  insert into private.prefs(uid,dm_allow) values(auth.uid(),p_v) on conflict(uid) do update set dm_allow=excluded.dm_allow; return 'ok'; end $$;

-- 알림: 내 글의 하트·댓글, 나를 팔로우한 사람, 내 요청을 수락한 사람. 새것부터 100개
create function private.my_notifs() returns jsonb language sql stable security definer set search_path='' as $$
  with v as (select auth.uid() u where private.is_member(auth.uid())),
  a as (
    (select 'like' t,l.uid w,l.pid,null::text txt,l.at from v join private.posts p on p.uid=v.u join private.likes l on l.pid=p.id where l.uid<>v.u and not private.is_blocked(v.u,l.uid) order by l.at desc limit 100) union all
    (select 'cmt',c.uid,c.pid,left(c.txt,80),c.at from v join private.posts p on p.uid=v.u join private.cmts c on c.pid=p.id where c.uid<>v.u and c.hidden_at is null and not private.is_blocked(v.u,c.uid) order by c.at desc limit 100) union all
    (select 'follow',f.uid,null,null,f.at from v join private.follows f on f.who=v.u where f.st='ok' and not f.asked order by f.at desc limit 100) union all
    (select 'accept',f.who,null,null,f.at from v join private.follows f on f.uid=v.u where f.st='ok' and f.asked order by f.at desc limit 100))
  select jsonb_build_object('seen',coalesce((select (extract(epoch from p.ntf_seen)*1000)::bigint from private.prefs p join v on p.uid=v.u),0),
    'list',(select coalesce(jsonb_agg(jsonb_build_object('t',x.t,'uid',x.w,'nick',x.nick,'pid',x.pid,'txt',x.txt,'ts',(extract(epoch from x.at)*1000)::bigint) order by x.at desc),'[]') from (select a.*,o.nick from a join public.profiles o on o.id=a.w order by a.at desc limit 100) x)) from v $$;
create function private.seen_notifs(p_ts bigint) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; if not private.is_member(auth.uid()) or p_ts is null then return 'bad'; end if;
  insert into private.prefs(uid,ntf_seen) values(auth.uid(),least(now(),to_timestamp(p_ts/1000.0))) on conflict(uid) do update set ntf_seen=greatest(private.prefs.ntf_seen,excluded.ntf_seen); return 'ok'; end $$;

create function public.send_msg(p_id uuid,p_who uuid,p_txt text) returns jsonb language sql security invoker set search_path='' as $$ select private.send_msg(p_id,p_who,p_txt) $$;
create function public.my_dms() returns jsonb language sql stable security invoker set search_path='' as $$ select private.my_dms() $$;
create function public.get_dm(p_who uuid,p_before bigint,p_read boolean) returns jsonb language sql security invoker set search_path='' as $$ select private.get_dm(p_who,p_before,p_read) $$;
create function public.set_dm_allow(p_v text) returns text language sql security invoker set search_path='' as $$ select private.set_dm_allow(p_v) $$;
create function public.my_notifs() returns jsonb language sql stable security invoker set search_path='' as $$ select private.my_notifs() $$;
create function public.seen_notifs(p_ts bigint) returns text language sql security invoker set search_path='' as $$ select private.seen_notifs(p_ts) $$;
revoke execute on function private.send_msg(uuid,uuid,text), private.my_dms(), private.get_dm(uuid,bigint,boolean), private.set_dm_allow(text), private.my_notifs(), private.seen_notifs(bigint), public.send_msg(uuid,uuid,text), public.my_dms(), public.get_dm(uuid,bigint,boolean), public.set_dm_allow(text), public.my_notifs(), public.seen_notifs(bigint) from public, anon, authenticated;
grant execute on function private.send_msg(uuid,uuid,text), private.my_dms(), private.get_dm(uuid,bigint,boolean), private.set_dm_allow(text), private.my_notifs(), private.seen_notifs(bigint), public.send_msg(uuid,uuid,text), public.my_dms(), public.get_dm(uuid,bigint,boolean), public.set_dm_allow(text), public.my_notifs(), public.seen_notifs(bigint) to authenticated;
