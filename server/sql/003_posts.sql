-- 글·사진·하트·댓글(12-28, 로그인·서버 대화). 001 다음에 넣는다(002 체크인은 이것 다음).
--  · 표는 아무도 직접 못 본다. 아래 함수가 볼 수 있는 것만 골라 준다. 시각은 서버가 적는다.
--  · 볼 수 있나(can_see): 내 글은 늘 / 남의 글은 가입한 사람만 + 다 올라간 글만 + 모먼트는 24시간 안 + '모두'(비공개 계정이면 팔로워) 또는 '팔로워만'(팔로워) + 차단한 사이가 아님. 그 밖은 서버가 아예 안 내준다.
--  · 주소로 올린 글(집일 수 있다)은 남에게 동 이름과 1km쯤으로 흐린 자리만. 정확한 주소·자리는 나만.
--  · 사진 창고(posts)는 닫힌 창고다. 그 글을 볼 수 있는 사람만 사진을 받는다.

-- 팔로우·차단 표가 생기면 이 두 함수만 바꾼다(지금은 아무도 팔로워가 아니다 = 잠김). 차단을 채우기 전엔 지인에게 열지 않는다
create function private.is_follower(p_viewer uuid,p_owner uuid) returns boolean language sql stable set search_path='' as $$ select false $$;
create function private.is_blocked(p_a uuid,p_b uuid) returns boolean language sql stable set search_path='' as $$ select false $$;

create table private.posts(
  id uuid primary key,                                   -- 휴대폰이 만든 번호: 끊겨서 다시 보내도 글은 하나
  uid uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('pin','moment')),
  txt text not null default '' check (char_length(txt)<=1000),
  lat double precision not null check (lat between 33 and 39),
  lng double precision not null check (lng between 124 and 132),
  place text check (char_length(place)<=80),
  place_id text check (char_length(place_id)<=40),
  fuzzy boolean not null,                                -- 주소로 올린 글: 남에게는 흐리게
  area text check (char_length(area)<=40),               -- 동 이름
  here boolean not null default false,
  vis text not null check (vis in ('all','followers','me')),
  with_ids text[] not null default '{}' check (cardinality(with_ids)<=10),
  ir real check (ir between 0.5 and 2),
  tcard boolean not null default false,
  n smallint not null check (n between 0 and 10),        -- 사진 수
  ready boolean not null default false,                  -- 사진까지 다 올라감. 그 전엔 남에게 안 보인다
  ts timestamptz not null default now(),
  edited_at timestamptz
);
create index on private.posts(ts desc) where ready;
create index on private.posts(uid,ts desc);
create table private.likes(pid uuid not null references private.posts(id) on delete cascade, uid uuid not null references public.profiles(id) on delete cascade, at timestamptz not null default now(), primary key(pid,uid));
create index on private.likes(uid);
create table private.cmts(id uuid primary key, pid uuid not null references private.posts(id) on delete cascade, uid uuid not null references public.profiles(id) on delete cascade,
  txt text not null check (char_length(txt) between 1 and 500), at timestamptz not null default now());
create index on private.cmts(pid,at);
create index on private.cmts(uid,at);
alter table private.posts enable row level security; alter table private.likes enable row level security; alter table private.cmts enable row level security;
revoke all on private.posts, private.likes, private.cmts from public, anon, authenticated;

create function private.is_member(p uuid) returns boolean language sql stable security definer set search_path='' as $$ select p is not null and exists(select 1 from public.profiles where id=p) $$;
create function private.can_see(p_viewer uuid, p private.posts) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p.ready and private.is_member(p_viewer) and (p.uid=p_viewer or (
      not private.is_blocked(p_viewer,p.uid)
      and (p.kind<>'moment' or p.ts>now()-interval '24 hours')
      and (p.vis='all' and not (select is_private from public.profiles where id=p.uid) or p.vis in ('all','followers') and private.is_follower(p_viewer,p.uid)))),false) $$;

create function private.add_post(p jsonb) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); pl text := nullif(btrim(coalesce(p->>'place','')),''); t text := btrim(coalesce(p->>'txt','')); k int := (p->>'n')::int; old private.posts; r private.posts; w text[];
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return 'none'; end if;
  select array_agg(x) into w from (select x from jsonb_array_elements_text(case jsonb_typeof(p->'with') when 'array' then p->'with' else '[]' end) x where x ~ '^d[0-9]{1,2}$' limit 10) q;   -- 함께한 사람: 아직은 데모 사람만(진짜 사람은 그 사람이 허락하는 길이 생긴 뒤)
  if t='' and k=0 then return 'bad'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,3));
  select * into old from private.posts where id=(p->>'id')::uuid;
  if old.id is not null and (old.uid<>u) then return 'bad'; end if;
  if old.ready then return 'ok'; end if;                -- 다시 보낸 것
  if old.id is null and (select count(*) from private.posts where uid=u and ts>now()-interval '1 day')>=50 then return 'many'; end if;
  begin
    insert into private.posts(id,uid,kind,txt,lat,lng,place,place_id,fuzzy,area,here,vis,with_ids,ir,tcard,n)
    values((p->>'id')::uuid,u,p->>'kind',t,(p->>'lat')::float8,(p->>'lng')::float8,pl,nullif(p->>'place_id',''),
      coalesce((p->>'fuzzy')::boolean,true) or coalesce(pl ~ '^(서울|인천|부산|대구|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)\S*\s+\S*(시|군|구|읍|면|동|로|길)(\s|$)',false),
      nullif(btrim(p->>'area'),''),coalesce((p->>'here')::boolean,false),p->>'vis',coalesce(w,'{}'),(p->>'ir')::real,coalesce((p->>'tcard')::boolean,false),k)
    on conflict(id) do update set txt=excluded.txt, vis=excluded.vis, n=excluded.n;
  exception when check_violation or not_null_violation then return 'bad'; end;
  return 'ok';
end $$;

-- 사진이 다 올라갔는지 서버가 세어 본 뒤에야 보이게 한다. 올린 시각 = 이때
create function private.done_post(p_id uuid) returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); r private.posts;
begin
  if u is null then raise exception 'login'; end if;
  select * into r from private.posts where id=p_id and uid=u for update;
  if r.id is null then return 0; end if;
  if not r.ready then
    if (select count(*) from storage.objects where bucket_id='posts' and name like u||'/'||p_id||'/%')<r.n then return -1; end if;
    update private.posts set ready=true, ts=now() where id=p_id returning * into r;
  end if;
  return (extract(epoch from r.ts)*1000)::bigint;
end $$;

create function private.edit_post(p_id uuid,p_txt text,p_here_off boolean) returns text language plpgsql security definer set search_path='' as $$
declare t text := btrim(p_txt);
begin
  if auth.uid() is null then raise exception 'login'; end if;
  if char_length(t)>1000 then return 'bad'; end if;
  update private.posts set txt=coalesce(t,txt), here=here and not coalesce(p_here_off,false), edited_at=case when t is null then edited_at else now() end
    where id=p_id and uid=auth.uid() and (t is null or t<>'' or n>0);
  return case when found then 'ok' else 'none' end;
end $$;
create function private.del_post(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; delete from private.posts where id=p_id and uid=auth.uid(); return case when found then 'ok' else 'none' end; end $$;

create function private.like_post(p_id uuid,p_on boolean) returns integer language plpgsql security definer set search_path='' as $$
declare r private.posts;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  select * into r from private.posts where id=p_id;
  if not private.can_see(auth.uid(),r) then return -1; end if;
  if p_on then insert into private.likes(pid,uid) values(p_id,auth.uid()) on conflict do nothing; else delete from private.likes where pid=p_id and uid=auth.uid(); end if;
  return (select count(*)::int from private.likes where pid=p_id);
end $$;
create function private.add_cmt(p_id uuid,p_pid uuid,p_txt text) returns text language plpgsql security definer set search_path='' as $$
declare r private.posts; t text := btrim(p_txt); u uuid := auth.uid();
begin
  if u is null then raise exception 'login'; end if;
  select * into r from private.posts where id=p_pid;
  if not private.can_see(u,r) then return 'none'; end if;
  if t is null or char_length(t) not between 1 and 500 then return 'bad'; end if;
  if exists(select 1 from private.cmts where id=p_id) then return case when exists(select 1 from private.cmts where id=p_id and uid=u) then 'ok' else 'bad' end; end if;
  if (select count(*) from private.cmts where uid=u and at>now()-interval '1 day')>=300 then return 'many'; end if;
  insert into private.cmts(id,pid,uid,txt) values(p_id,p_pid,u,t); return 'ok';
end $$;
create function private.del_cmt(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; delete from private.cmts where id=p_id and uid=auth.uid(); return case when found then 'ok' else 'none' end; end $$;

-- 내가 볼 수 있는 최근 글(내 글은 따로 100개까지 — 남의 글에 밀려 사라지지 않게)
create function private.feed() returns jsonb language sql stable security definer set search_path='' as $$
  with v as (select auth.uid() u),
  pick as (select p.* from v, private.posts p where p.ready and p.uid=v.u order by p.ts desc limit 100),
  oth as (select p.* from v, private.posts p where p.ready and p.uid<>v.u and private.can_see(v.u,p) order by p.ts desc limit 300),
  a as (select * from pick union all select * from oth)
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'uid',a.uid,'me',a.uid=v.u,'nick',o.nick,'kind',a.kind,'txt',a.txt,
      'lat',case when h.f then round(a.lat::numeric,2) else a.lat::numeric end,'lng',case when h.f then round(a.lng::numeric,2) else a.lng::numeric end,
      'place',case when h.f then null else a.place end,'place_id',case when h.f then null else a.place_id end,'area',case when h.f then a.area end,
      'here',a.here,'vis',case when a.uid=v.u then a.vis end,'with',a.with_ids,'ir',a.ir,'tcard',a.tcard,'n',a.n,
      'ts',(extract(epoch from a.ts)*1000)::bigint,'edited',(extract(epoch from a.edited_at)*1000)::bigint,
      'likes',(select count(*) from private.likes l where l.pid=a.id),'liked',exists(select 1 from private.likes l where l.pid=a.id and l.uid=v.u),
      'cmts',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'uid',c.uid,'me',c.uid=v.u,'nick',c.nick,'txt',c.txt,'ts',(extract(epoch from c.at)*1000)::bigint) order by c.at),'[]')
         from (select c.*, w.nick from private.cmts c join public.profiles w on w.id=c.uid where c.pid=a.id and not private.is_blocked(v.u,c.uid) order by c.at desc limit 100) c)
    ) order by a.ts desc),'[]')
  from v, a join public.profiles o on o.id=a.uid cross join lateral (select a.fuzzy and a.uid<>(select u from v) as f) h
  where private.is_member(v.u) $$;
create function private.my_files() returns setof text language sql stable security definer set search_path='' as $$ select name from storage.objects where auth.uid() is not null and bucket_id='posts' and name like auth.uid()||'/%' $$;

-- 사진 창고: 사람/글/순서.jpg. 받기 = 그 글을 볼 수 있는 사람만, 넣기 = 내 아직 안 끝난 글에만, 지우기 = 내 것만
create function private.file_see(p_name text) returns boolean language sql stable security definer set search_path='' as $$
  select case when p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]\.jpg$' or auth.uid() is null then false when split_part(p_name,'/',1)=auth.uid()::text then true
    else coalesce((select private.can_see(auth.uid(),p) from private.posts p where p.id::text=split_part(p_name,'/',2) and p.uid::text=split_part(p_name,'/',1)),false) end $$;
create function private.file_put(p_name text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]\.jpg$' and split_part(p_name,'/',1)=auth.uid()::text
    and exists(select 1 from private.posts p where p.id::text=split_part(p_name,'/',2) and p.uid=auth.uid() and not p.ready and split_part(split_part(p_name,'/',3),'.',1)::int<p.n),false) $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('posts','posts',false,2097152,array['image/jpeg']);
create policy "글을 볼 수 있으면 사진도" on storage.objects for select to authenticated using (bucket_id='posts' and private.file_see(name));
create policy "내 올리는 중인 글에만" on storage.objects for insert to authenticated with check (bucket_id='posts' and private.file_put(name));
create policy "내 사진만 지운다" on storage.objects for delete to authenticated using (bucket_id='posts' and split_part(name,'/',1)=(select auth.uid())::text);

create function public.feed() returns jsonb language sql stable security invoker set search_path='' as $$ select private.feed() $$;
create function public.add_post(p jsonb) returns text language sql security invoker set search_path='' as $$ select private.add_post(p) $$;
create function public.done_post(p_id uuid) returns bigint language sql security invoker set search_path='' as $$ select private.done_post(p_id) $$;
create function public.edit_post(p_id uuid,p_txt text,p_here_off boolean) returns text language sql security invoker set search_path='' as $$ select private.edit_post(p_id,p_txt,p_here_off) $$;
create function public.del_post(p_id uuid) returns text language sql security invoker set search_path='' as $$ select private.del_post(p_id) $$;
create function public.like_post(p_id uuid,p_on boolean) returns integer language sql security invoker set search_path='' as $$ select private.like_post(p_id,p_on) $$;
create function public.add_cmt(p_id uuid,p_pid uuid,p_txt text) returns text language sql security invoker set search_path='' as $$ select private.add_cmt(p_id,p_pid,p_txt) $$;
create function public.del_cmt(p_id uuid) returns text language sql security invoker set search_path='' as $$ select private.del_cmt(p_id) $$;
create function public.my_files() returns setof text language sql stable security invoker set search_path='' as $$ select private.my_files() $$;

revoke execute on function private.is_follower(uuid,uuid), private.is_blocked(uuid,uuid), private.is_member(uuid), private.can_see(uuid,private.posts), private.file_see(text), private.file_put(text),
  private.feed(), private.add_post(jsonb), private.done_post(uuid), private.edit_post(uuid,text,boolean), private.del_post(uuid), private.like_post(uuid,boolean), private.add_cmt(uuid,uuid,text), private.del_cmt(uuid), private.my_files(),
  public.feed(), public.add_post(jsonb), public.done_post(uuid), public.edit_post(uuid,text,boolean), public.del_post(uuid), public.like_post(uuid,boolean), public.add_cmt(uuid,uuid,text), public.del_cmt(uuid), public.my_files() from public, anon, authenticated;
grant execute on function private.file_see(text), private.file_put(text),
  private.feed(), private.add_post(jsonb), private.done_post(uuid), private.edit_post(uuid,text,boolean), private.del_post(uuid), private.like_post(uuid,boolean), private.add_cmt(uuid,uuid,text), private.del_cmt(uuid), private.my_files(),
  public.feed(), public.add_post(jsonb), public.done_post(uuid), public.edit_post(uuid,text,boolean), public.del_post(uuid), public.like_post(uuid,boolean), public.add_cmt(uuid,uuid,text), public.del_cmt(uuid), public.my_files() to authenticated;
