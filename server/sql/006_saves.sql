-- 저장(글 북마크 · 장소 핀마크 · 저장 목록 · 관심 없음)을 서버로(12-29, 로그인·서버 대화). 005 다음 아무 때나.
--  · 무엇을 저장했는지는 나만 본다. 남에게 나가는 것은 '몇 명이 저장했나' 숫자뿐이다.
--  · 휴대폰이 바뀐 것만 보내고(p_put·p_del) 서버는 내 목록 전부를 돌려준다. 두 휴대폰에서 따로 바꿔도 한 줄씩 합쳐진다.
--  · 줄 이름(k): p:글번호:목록 / s:핀마크번호 / l:목록번호 / h:글번호. 내용(v)은 휴대폰이 쓰던 모양 그대로, 세는 데 필요한 것만 따로 뽑아 둔다.
create table private.saves(uid uuid not null references public.profiles(id) on delete cascade, k text not null check (k ~ '^[pslh]:.{1,90}$'), v jsonb not null check (jsonb_typeof(v)='object' and octet_length(v::text)<=1000),
  pid uuid, place_id text, nm text, lat double precision, lng double precision, at timestamptz not null default now(), primary key(uid,k));
create index on private.saves(pid) where pid is not null;
create index on private.saves(place_id) where place_id is not null;
create index on private.saves(nm) where nm is not null;
alter table private.saves enable row level security; revoke all on private.saves from public, anon, authenticated;
create function private.nm_key(t text) returns text language sql immutable set search_path='' as $$ select nullif(lower(regexp_replace(coalesce(t,''),'\s+','','g')),'') $$;
create function private.near_m(a double precision,b double precision,c double precision,d double precision) returns double precision language sql immutable set search_path='' as $$
  select 12742000*asin(sqrt(least(1,power(sin(radians(c-a)/2),2)+cos(radians(a))*cos(radians(c))*power(sin(radians(d-b)/2),2)))) $$;

create function private.sync_saves(p_put jsonb,p_del text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); x record; o jsonb; st text := 'ok'; c int;
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return jsonb_build_object('st','none','rows','[]'::jsonb); end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,6));
  if p_del is not null then delete from private.saves where uid=u and k=any(p_del[1:4000]); end if;
  if jsonb_typeof(p_put)='object' then
    select count(*) into c from private.saves where uid=u;
    for x in select key,value from jsonb_each(p_put) limit 4000 loop
      o := x.value;
      if x.key !~ '^[pslh]:.{1,90}$' or jsonb_typeof(o)<>'object' or octet_length(o::text)>1000 then st := 'bad'; continue; end if;   -- 이상한 줄 하나 때문에 나머지가 못 들어가지 않게
      if x.key like 's:%' and (jsonb_typeof(o->'lat') is distinct from 'number' or jsonb_typeof(o->'lng') is distinct from 'number' or (o->>'lat')::numeric not between -90 and 90 or (o->>'lng')::numeric not between -180 and 180) then st := 'bad'; continue; end if;
      if not exists(select 1 from private.saves where uid=u and k=x.key) then if c>=5000 then st := 'many'; continue; end if; c := c+1; end if;
      insert into private.saves(uid,k,v,pid,place_id,nm,lat,lng) values(u,x.key,o,
          case when x.key ~ '^p:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:' then substr(x.key,3,36)::uuid end,
          case when x.key like 's:%' then nullif(o->>'placeId','') end, case when x.key like 's:%' then private.nm_key(o->>'name') end,
          case when x.key like 's:%' then (o->>'lat')::double precision end, case when x.key like 's:%' then (o->>'lng')::double precision end)
        on conflict(uid,k) do update set v=excluded.v,pid=excluded.pid,place_id=excluded.place_id,nm=excluded.nm,lat=excluded.lat,lng=excluded.lng,at=now();
    end loop;
  end if;
  return jsonb_build_object('st',st,'rows',(select coalesce(jsonb_object_agg(s.k,s.v),'{}') from private.saves s where s.uid=u));
end $$;

-- 글을 저장한 사람 수(나는 빼고 — 내 것은 휴대폰이 더한다). 내가 볼 수 있는 글만
create function private.save_counts(p_ids uuid[]) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(x.pid,x.n),'{}') from (select s.pid,count(distinct s.uid) n from private.saves s join private.posts p on p.id=s.pid
    where private.is_member(auth.uid()) and s.pid=any(p_ids[1:500]) and s.uid<>auth.uid() and (p.uid=auth.uid() or private.can_see(auth.uid(),p)) group by s.pid) x $$;
-- 장소를 핀마크한 사람 수(나는 빼고): 물어본 장소만 답한다. 같은 장소 = 번호가 같거나, 한쪽에 번호가 없을 땐 이름이 같고 150m 안(앱의 _samePlaceSave와 같게).
--  주소로 저장한 곳은 '○명이 저장'만으로도 그 집에 누가 산다는 뜻이 될 수 있어 세지 않는다
create function private.pin_counts(p_q jsonb) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(coalesce(c.n,0) order by q.i),'[]') from (select (e.ordinality)::int i, nullif(e.value->>'id','') id, private.nm_key(e.value->>'name') nm, (e.value->>'lat')::double precision lat, (e.value->>'lng')::double precision lng
      from jsonb_array_elements(case when jsonb_typeof(p_q)='array' then p_q else '[]' end) with ordinality e where e.ordinality<=100) q
    left join lateral (select count(distinct s.uid) n from private.saves s where private.is_member(auth.uid()) and s.uid<>auth.uid() and s.nm is not null and s.nm !~ '(로|길|동|리|읍|면)[0-9-]+(번지|호|동)?$' and s.nm !~ '근처$'
      and (s.place_id=q.id or (s.nm=q.nm and (s.place_id is null or q.id is null) and private.near_m(s.lat,s.lng,q.lat,q.lng)<=150))) c on true $$;

create function public.sync_saves(p_put jsonb,p_del text[]) returns jsonb language sql security invoker set search_path='' as $$ select private.sync_saves(p_put,p_del) $$;
create function public.save_counts(p_ids uuid[]) returns jsonb language sql stable security invoker set search_path='' as $$ select private.save_counts(p_ids) $$;
create function public.pin_counts(p_q jsonb) returns jsonb language sql stable security invoker set search_path='' as $$ select private.pin_counts(p_q) $$;
revoke execute on function private.nm_key(text), private.near_m(double precision,double precision,double precision,double precision), private.sync_saves(jsonb,text[]), private.save_counts(uuid[]), private.pin_counts(jsonb), public.sync_saves(jsonb,text[]), public.save_counts(uuid[]), public.pin_counts(jsonb) from public, anon, authenticated;
grant execute on function private.sync_saves(jsonb,text[]), private.save_counts(uuid[]), private.pin_counts(jsonb), public.sync_saves(jsonb,text[]), public.save_counts(uuid[]), public.pin_counts(jsonb) to authenticated;
