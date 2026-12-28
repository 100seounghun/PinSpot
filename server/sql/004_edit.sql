-- 올린 글 전부 고치기(12-28 사용자 승인, 코드 수정 대화). 003 → 004_safety(차단·신고, 12-29 서버에 들어감) 다음에 넣는다 — 아래 feed에는 차단 거르기가 들어 있어야 한다. 있던 글·사진은 그대로다.
--  · 사진·글·위치·공개 범위를 한꺼번에 바꾼다. 올린 시각·종류·하트·댓글은 안 바뀐다. 내 글만.
--  · 사진을 바꿀 때: edit_begin이 새 묶음 번호(rev)를 주고 → 휴대폰이 'r번호-순서.jpg'로 올리고 → edit_done이 다 올라왔는지 센 뒤에야 글·사진을 한 번에 바꾼다. 그 전까지 남에게는 옛 글이 그대로 보이고, 새 사진은 나만 받는다.
--  · 남은 지금 묶음의 사진만 받을 수 있다(고치기 전 사진·올리는 중인 사진은 서버가 안 준다).
alter table private.posts add column rev smallint not null default 0;
create table private.edits(pid uuid primary key references private.posts(id) on delete cascade, rev smallint not null, n smallint not null check (n between 1 and 10), p jsonb not null, at timestamptz not null default now());
alter table private.edits enable row level security; revoke all on private.edits from public, anon, authenticated;

create function private.edit_apply(p_id uuid,p jsonb,p_rev smallint,p_n smallint) returns boolean language plpgsql security definer set search_path='' as $$
declare pl text := nullif(btrim(coalesce(p->>'place','')),''); w text[];
begin
  select array_agg(x) into w from (select x from jsonb_array_elements_text(case jsonb_typeof(p->'with') when 'array' then p->'with' else '[]' end) x where x ~ '^d[0-9]{1,2}$' limit 10) q;
  if btrim(coalesce(p->>'txt',''))='' and p_n=0 then return false; end if;
  update private.posts set txt=btrim(coalesce(p->>'txt','')), lat=(p->>'lat')::float8, lng=(p->>'lng')::float8, place=pl, place_id=nullif(p->>'place_id',''),
    fuzzy=coalesce((p->>'fuzzy')::boolean,true) or coalesce(pl ~ '^(서울|인천|부산|대구|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)\S*\s+\S*(시|군|구|읍|면|동|로|길)(\s|$)',false), area=nullif(btrim(p->>'area'),''),
    here=coalesce((p->>'here')::boolean,false), vis=p->>'vis', with_ids=coalesce(w,'{}'), ir=(p->>'ir')::real, rev=p_rev, n=p_n, edited_at=now() where id=p_id;
  return true;
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then return false; end $$;

-- 돌려주는 값: 0 = 바로 고쳐짐, 1 이상 = 이 번호로 사진을 올린 뒤 edit_done, -1 = 이상한 값, -2 = 내 글이 아님·없음
create function private.edit_begin(p jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); r private.posts; k int := (p->>'n')::int; v int;
begin
  if u is null then raise exception 'login'; end if;
  select * into r from private.posts where id=(p->>'id')::uuid and uid=u and ready for update;
  if r.id is null then return -2; end if;
  if k is null or k=0 then   -- 사진은 그대로(없음) 또는 모두 뺌(0)
    if not private.edit_apply(r.id,p,r.rev,case when k is null then r.n else 0::smallint end) then return -1; end if;
    delete from private.edits where pid=r.id; return 0;
  end if;
  if k not between 1 and 10 then return -1; end if;
  v := greatest(r.rev,coalesce((select e.rev from private.edits e where e.pid=r.id),0))+1; if v>999 then return -1; end if;
  begin   -- 사진을 올리기 전에 값부터 본다: 고쳐 보고 되돌린다
    if not private.edit_apply(r.id,p,r.rev,k::smallint) then return -1; end if; raise exception 'ok_undo';
  exception when raise_exception then if sqlerrm<>'ok_undo' then raise; end if; end;
  insert into private.edits(pid,rev,n,p) values(r.id,v,k,p) on conflict(pid) do update set rev=excluded.rev,n=excluded.n,p=excluded.p,at=now();
  return v;
end $$;
-- 1 = 바뀜, -1 = 사진이 덜 올라옴·이상한 값, 0 = 그런 고치기가 없음
create function private.edit_done(p_id uuid,p_rev integer) returns integer language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); r private.posts; e private.edits;
begin
  if u is null then raise exception 'login'; end if;
  select * into r from private.posts where id=p_id and uid=u for update; if r.id is null then return 0; end if;
  if r.rev=p_rev then return 1; end if;   -- 답을 못 받아 다시 보낸 것
  select * into e from private.edits where pid=p_id and rev=p_rev; if e.pid is null then return 0; end if;
  if (select count(*) from storage.objects where bucket_id='posts' and name like u||'/'||p_id||'/r'||e.rev||'-%')<e.n then return -1; end if;
  if not private.edit_apply(p_id,e.p,e.rev,e.n) then return -1; end if;
  delete from private.edits where pid=p_id; return 1;
end $$;

-- 사진 이름: 처음 올린 것 = 순서.jpg, 고친 것 = r번호-순서.jpg
create or replace function private.file_see(p_name text) returns boolean language sql stable security definer set search_path='' as $$
  select case when p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/(r[1-9][0-9]{0,2}-)?[0-9]\.jpg$' or auth.uid() is null then false when split_part(p_name,'/',1)=auth.uid()::text then true
    else coalesce((select private.can_see(auth.uid(),p) and split_part(p_name,'/',3) ~ ('^'||case when p.rev>0 then 'r'||p.rev||'-' else '' end||'[0-9]\.jpg$') and substring(p_name from '([0-9])\.jpg$')::int<p.n
      from private.posts p where p.id::text=split_part(p_name,'/',2) and p.uid::text=split_part(p_name,'/',1)),false) end $$;
create or replace function private.file_put(p_name text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/(r[1-9][0-9]{0,2}-)?[0-9]\.jpg$' and split_part(p_name,'/',1)=auth.uid()::text and exists(
    select 1 from private.posts p left join private.edits e on e.pid=p.id where p.id::text=split_part(p_name,'/',2) and p.uid=auth.uid()
      and case when split_part(p_name,'/',3) ~ '^r' then p.ready and split_part(p_name,'/',3) ~ ('^r'||e.rev||'-') and substring(p_name from '([0-9])\.jpg$')::int<e.n
        else not p.ready and substring(p_name from '([0-9])\.jpg$')::int<p.n end),false) $$;

-- ★ 차단·신고(004_safety)도 feed를 다시 쓴다. 이 feed가 둘을 합친 것(rev·fz + 차단)이니, 004_safety를 나중에 넣을 땐 그 뒤에 아래 feed를 한 번 더 넣는다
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
         from (select c.*, w.nick from private.cmts c join public.profiles w on w.id=c.uid where c.pid=a.id and not private.is_blocked(v.u,c.uid) and not private.is_blocked(a.uid,c.uid) order by c.at desc limit 100) c)
    ) order by a.ts desc),'[]')
  from v, a join public.profiles o on o.id=a.uid cross join lateral (select a.fuzzy and a.uid<>(select u from v) as f) h
  where private.is_member(v.u) $$;

create function public.edit_begin(p jsonb) returns integer language sql security invoker set search_path='' as $$ select private.edit_begin(p) $$;
create function public.edit_done(p_id uuid,p_rev integer) returns integer language sql security invoker set search_path='' as $$ select private.edit_done(p_id,p_rev) $$;
revoke execute on function private.edit_apply(uuid,jsonb,smallint,smallint), private.edit_begin(jsonb), private.edit_done(uuid,integer), public.edit_begin(jsonb), public.edit_done(uuid,integer) from public, anon, authenticated;
grant execute on function private.edit_begin(jsonb), private.edit_done(uuid,integer), public.edit_begin(jsonb), public.edit_done(uuid,integer) to authenticated;
