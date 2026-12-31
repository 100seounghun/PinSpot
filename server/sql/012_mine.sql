-- 내 명소를 서버로(12-31, 총괄 대화가 씀 — 사용자 '너가 지금 해줘'). 011 다음에 넣는다. 새는지 시험 = 012_mine.test.mjs
--  · 명소는 내 체크인 묶음(spot)에 붙는 표시 한 줄이다. 그래서 체크인한 사람만 넣을 수 있고, 이름과 자리도 휴대폰이 보낸 것이 아니라 체크인에 적힌 것을 쓴다.
--  · 남에게는 넣은 지 24시간이 지나고, 그 체크인을 그 사람이 볼 수 있을 때만(모두·팔로워만·나만, 비공개 계정, 차단은 checkins_of와 똑같이). 넣은 시각은 알리지 않는다.
--    넣은 시각도 24시간을 기다리는 까닭: 전에 간 곳에 다시 가서 명소로 넣으면 바로 보일 때 '지금 거기 있다'가 드러난다.
--  · 몇 명이 넣었는지는 '나만' 체크인까지 세되(장소의 체크인 수와 같게) 24시간이 지난 뒤에. 이름은 안 나간다. 나는 빼고 센다(내 것은 휴대폰이 더한다).
--  · 주소로 한 체크인과 집(아파트·오피스텔…)은 못 넣는다. 체크인을 지우면 명소에서도 빠진다.
create table private.mine(uid uuid not null references public.profiles(id) on delete cascade, spot uuid not null, at timestamptz not null default now(), primary key(uid,spot));
create index on private.mine(spot);
alter table private.mine enable row level security; revoke all on private.mine from public, anon, authenticated;

-- 같은 곳인가: 장소 번호가 같거나, 한쪽에 번호가 없을 땐 이름이 같고 300m(넓은 명소는 그 반경, 3km까지) 안 — 앱의 _mpSame과 같게
create function private.mine_same(a_id text,a_nm text,a_lat double precision,a_lng double precision,b_id text,b_nm text,b_lat double precision,b_lng double precision,p_r double precision) returns boolean language sql immutable set search_path='' as $$
  select case when a_id is not null and b_id is not null then a_id=b_id else coalesce(private.nm_key(a_nm)=private.nm_key(b_nm) and private.near_m(a_lat,a_lng,b_lat,b_lng)<=greatest(300,least(3000,coalesce(p_r,0))),false) end $$;

-- 넣기·빼기. 되면 ok, 체크인한 적이 없으면 none, 집·주소면 home, 이상한 값이면 bad
create function private.set_mine(p_place_id text,p_name text,p_lat double precision,p_lng double precision,p_r double precision,p_on boolean) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); c private.checkins; k text := nullif(p_place_id,'');
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return 'none'; end if;
  if p_on is null or p_lat is null or p_lng is null or p_lat not between 33 and 39 or p_lng not between 124 and 132 or char_length(p_name)>80 or char_length(k)>40 then return 'bad'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,7));   -- 체크인하기·지우기와 겹치지 않게
  if not p_on then
    delete from private.mine m where m.uid=u and exists(select 1 from private.checkins x where x.uid=u and x.spot=m.spot and private.mine_same(x.place_id,x.place,x.lat,x.lng,k,p_name,p_lat,p_lng,p_r));
    return 'ok';
  end if;
  select * into c from private.checkins x where x.uid=u and x.place_id is not null and private.mine_same(x.place_id,x.place,x.lat,x.lng,k,p_name,p_lat,p_lng,p_r) order by x.at desc limit 1;
  if c.id is null then return 'none'; end if;
  if c.place='' or c.place ~ '(아파트|오피스텔|주공|기숙사|고시원|고시텔)(\s*[0-9]+\s*(단지|차))?$|[0-9]{3,4}동$' then return 'home'; end if;
  insert into private.mine(uid,spot) values(u,c.spot) on conflict do nothing;
  return 'ok';
end $$;

-- 내 것: 바로
create function private.my_mine() returns table(id uuid,place text,place_id text,lat double precision,lng double precision,at timestamptz) language sql stable security definer set search_path='' as $$
  select m.spot,x.place,x.place_id,x.lat,x.lng,m.at from private.mine m join lateral (select * from private.checkins c where c.uid=m.uid and c.spot=m.spot order by c.at desc limit 1) x on true where m.uid=auth.uid() order by m.at desc $$;

-- 남의 것: 24시간이 지난 체크인 중 가장 새 것을 먼저 고르고, 그것을 내가 볼 수 있을 때만
create function private.mine_of(p_uid uuid) returns table(place text,place_id text,lat double precision,lng double precision) language sql stable security definer set search_path='' as $$
  select x.place,x.place_id,x.lat,x.lng from private.mine m join public.profiles o on o.id=m.uid
    join lateral (select * from private.checkins c where c.uid=m.uid and c.spot=m.spot and c.at<=now()-interval '24 hours' order by c.at desc limit 1) x on true
  where m.uid=p_uid and m.at<=now()-interval '24 hours' and x.place_id is not null and private.is_member(auth.uid()) and private.is_member(p_uid) and not private.is_blocked(auth.uid(),p_uid)
    and (x.vis='all' and not o.is_private or x.vis in ('all','followers') and private.is_follower(auth.uid(),p_uid))
  order by m.at desc $$;

-- 장소마다 몇 명이 넣었나(나는 빼고): 물어본 장소만, 한 번에 100곳까지
create function private.mine_counts(p_q jsonb) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(coalesce(c.n,0) order by q.i),'[]') from (select (e.ordinality)::int i, nullif(e.value->>'id','') id, e.value->>'name' nm, (e.value->>'lat')::double precision lat, (e.value->>'lng')::double precision lng, (e.value->>'r')::double precision r
      from jsonb_array_elements(case when jsonb_typeof(p_q)='array' then p_q else '[]' end) with ordinality e where e.ordinality<=100) q
    left join lateral (select count(distinct m.uid) n from private.mine m join private.checkins x on x.uid=m.uid and x.spot=m.spot and x.at<=now()-interval '24 hours'
      where private.is_member(auth.uid()) and m.uid<>auth.uid() and private.is_member(m.uid) and m.at<=now()-interval '24 hours' and x.place_id is not null and private.mine_same(x.place_id,x.place,x.lat,x.lng,q.id,q.nm,q.lat,q.lng,q.r)) c on true $$;

-- 002의 체크인 지우기를 다시: 그곳의 명소 표시도 같이
create or replace function private.del_checkin(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
declare s uuid;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,7));
  select spot into s from private.checkins where id=p_id and uid=auth.uid();
  if s is null then return 'none'; end if;
  delete from private.mine where uid=auth.uid() and spot=s;
  delete from private.checkins where uid=auth.uid() and spot=s;
  return 'ok';
end $$;

create function public.set_mine(p_place_id text,p_name text,p_lat double precision,p_lng double precision,p_r double precision,p_on boolean) returns text language sql security invoker set search_path='' as $$ select private.set_mine(p_place_id,p_name,p_lat,p_lng,p_r,p_on) $$;
create function public.my_mine() returns table(id uuid,place text,place_id text,lat double precision,lng double precision,at timestamptz) language sql stable security invoker set search_path='' as $$ select * from private.my_mine() $$;
create function public.mine_of(p_uid uuid) returns table(place text,place_id text,lat double precision,lng double precision) language sql stable security invoker set search_path='' as $$ select * from private.mine_of(p_uid) $$;
create function public.mine_counts(p_q jsonb) returns jsonb language sql stable security invoker set search_path='' as $$ select private.mine_counts(p_q) $$;
revoke execute on function private.mine_same(text,text,double precision,double precision,text,text,double precision,double precision,double precision), private.set_mine(text,text,double precision,double precision,double precision,boolean), private.my_mine(), private.mine_of(uuid), private.mine_counts(jsonb),
  public.set_mine(text,text,double precision,double precision,double precision,boolean), public.my_mine(), public.mine_of(uuid), public.mine_counts(jsonb) from public, anon, authenticated;
grant execute on function private.set_mine(text,text,double precision,double precision,double precision,boolean), private.my_mine(), private.mine_of(uuid), private.mine_counts(jsonb),
  public.set_mine(text,text,double precision,double precision,double precision,boolean), public.my_mine(), public.mine_of(uuid), public.mine_counts(jsonb) to authenticated;

-- 백업(009)에 새 표를 더한다: 지금 서버에 있는 글에서 체크인 표 다음에 한 칸만 끼운다. backup.mjs의 TABLES와 차례가 같아야 한다
do $do$ declare d text := pg_get_functiondef('private.dump_all()'::regprocedure); m text := $m$,'private.saves',($m$; begin
  if position(m in d)=0 or position('private.mine' in d)>0 then raise exception 'dump_all'; end if;
  execute replace(d,m,$m$,'private.mine',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.mine x)$m$||m); end $do$;
