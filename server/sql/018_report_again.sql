-- 처리한 뒤에 또 신고하면 신고함에 다시 뜬다(12-31 21:52 사용자, 로그인·서버 대화). 017 다음에 넣는다. 시험 = 018_report_again.test.mjs
--  · 예전엔 한 사람이 같은 것을 평생 한 번만 신고할 수 있었고, 두 번째는 조용히 버리면서 '신고했어요'라고 했다. '문제없음'으로 끝낸 사람이 나중에 진짜로 괴롭혀도 신고가 안 닿는다.
--  · 이제 처리 안 한 내 신고가 있을 때만 그대로 두고, 처리가 끝났으면 새 신고로 받는다. 같은 것을 하루 세 번까지.
alter table private.reports drop constraint reports_by_uid_kind_target_key;
create unique index reports_open_once on private.reports(by_uid,kind,target) where done_at is null;
create or replace function private.report(p_kind text,p_id uuid,p_reason text) returns text language plpgsql security definer set search_path='' as $$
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
  if exists(select 1 from private.reports where by_uid=u and kind=p_kind and target=p_id and done_at is null) then return 'ok'; end if;   -- 아직 처리 안 한 내 신고가 신고함에 있다
  if (select count(*) from private.reports where by_uid=u and kind=p_kind and target=p_id and at>now()-interval '1 day')>=3 then return 'many'; end if;
  if (select count(*) from private.reports where by_uid=u and at>now()-interval '1 day')>=50 then return 'many'; end if;
  insert into private.reports(by_uid,kind,target,target_uid,reason,shot) values(u,p_kind,p_id,t,p_reason,s||jsonb_build_object('nick',(select nick from public.profiles where id=t)));
  return 'ok';
end $$;
-- 신고함: 한 사람이 여러 번 신고해도 한 명으로 세고, 처리한 신고에는 마지막에 어떻게 처리했는지를 보여 준다
create or replace function private.ops_list(p_done boolean) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.n desc,x.last desc),'[]') from (
    select r.kind,r.target,r.target_uid uid,max(coalesce(o.nick,r.shot->>'nick')) nick,count(distinct coalesce(r.by_uid::text,r.id::text))::int n,jsonb_agg(distinct r.reason) reasons,(array_agg(r.shot order by r.at desc))[1] shot,
      (extract(epoch from max(r.at))*1000)::bigint last,(array_agg(r.memo order by r.done_at desc nulls last,r.id desc))[1] memo,
      (select count(distinct y.by_uid)::int from private.reports y where y.target_uid=r.target_uid) people,
      coalesce((select b.n from private.came_back b where b.uid=r.target_uid),0) back,max(o.nick) is null gone,
      exists(select 1 from private.stops s where s.uid=r.target_uid) stopped,
      coalesce(case r.kind when 'post' then (select p.hidden_at is not null from private.posts p where p.id=r.target) when 'comment' then (select c.hidden_at is not null from private.cmts c where c.id=r.target) end,false) hidden,
      case r.kind when 'post' then exists(select 1 from private.posts p where p.id=r.target) when 'comment' then exists(select 1 from private.cmts c where c.id=r.target) else max(o.nick) is not null end alive,
      case when r.kind='post' then (select coalesce(jsonb_agg(z.name order by z.name),'[]') from (select f.name from storage.objects f where f.bucket_id='posts' and f.name like r.target_uid||'/'||r.target||'/%' order by f.name limit 20) z) end files
    from private.reports r left join public.profiles o on o.id=r.target_uid where (r.done_at is not null)=coalesce(p_done,false) group by r.kind,r.target,r.target_uid order by max(r.at) desc limit 100) x);
end $$;
