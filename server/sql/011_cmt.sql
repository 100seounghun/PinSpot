-- 댓글 두 가지(12-30 사용자 '응', 디자인 대화가 씀). 010 다음에 넣는다. 새는지 시험 = 011_cmt.test.mjs
--  ① 글쓴이는 내 글에 달린 남의 댓글을 지울 수 있다(예전엔 댓글 쓴 사람만)
--  ② 알림에 're' 한 가지를 더한다: 내가 댓글 단 남의 글에, 그 뒤로 글쓴이가 댓글을 달면(답글 단추가 없어 '글쓴이의 다음 댓글'을 답으로 본다). 지금 볼 수 있는 글만.
create or replace function private.del_cmt(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if;
  delete from private.cmts c where c.id=p_id and (c.uid=auth.uid() or (private.is_member(auth.uid()) and exists(select 1 from private.posts p where p.id=c.pid and p.uid=auth.uid())));
  return case when found then 'ok' else 'none' end; end $$;
create or replace function private.my_notifs() returns jsonb language sql stable security definer set search_path='' as $$
  with v as (select auth.uid() u where private.is_member(auth.uid())),
  a as (
    (select 'like' t,l.uid w,l.pid,null::text txt,l.at from v join private.posts p on p.uid=v.u join private.likes l on l.pid=p.id where l.uid<>v.u and not private.is_blocked(v.u,l.uid) order by l.at desc limit 100) union all
    (select 'cmt',c.uid,c.pid,left(c.txt,80),c.at from v join private.posts p on p.uid=v.u join private.cmts c on c.pid=p.id where c.uid<>v.u and c.hidden_at is null and not private.is_blocked(v.u,c.uid) order by c.at desc limit 100) union all
    (select 're',c.uid,c.pid,left(c.txt,80),c.at from v join lateral (select m.pid, min(m.at) at0 from private.cmts m where m.uid=v.u group by m.pid) m on true join private.posts p on p.id=m.pid and p.uid<>v.u join private.cmts c on c.pid=p.id and c.uid=p.uid and c.at>m.at0 where c.hidden_at is null and private.can_see(v.u,p) order by c.at desc limit 100) union all
    (select 'follow',f.uid,null,null,f.at from v join private.follows f on f.who=v.u where f.st='ok' and not f.asked order by f.at desc limit 100) union all
    (select 'accept',f.who,null,null,f.at from v join private.follows f on f.uid=v.u where f.st='ok' and f.asked order by f.at desc limit 100))
  select jsonb_build_object('seen',coalesce((select (extract(epoch from p.ntf_seen)*1000)::bigint from private.prefs p join v on p.uid=v.u),0),
    'list',(select coalesce(jsonb_agg(jsonb_build_object('t',x.t,'uid',x.w,'nick',x.nick,'pid',x.pid,'txt',x.txt,'ts',(extract(epoch from x.at)*1000)::bigint) order by x.at desc),'[]') from (select a.*,o.nick from a join public.profiles o on o.id=a.w order by a.at desc limit 100) x)) from v $$;
