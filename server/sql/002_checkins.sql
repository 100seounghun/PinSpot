-- 체크인 표(12-28, 코드 수정 대화). 001_members.sql 다음에 넣는다. 정한 것: CLAUDE.md '체크인 공개'·'체크인 숫자'.
--  · 표는 아무도 직접 못 본다 — 아래 함수가 볼 수 있는 것만 골라 준다. 시각은 서버가 적는다(휴대폰이 보낸 시각은 안 믿는다).
--  · 갈 때마다 한 줄씩 쌓고, 남에게는 '같은 곳에서 24시간이 지난 것 중 가장 새 것' 하나만 본다.
--    그래서 같은 곳에 다시 체크인해도 옛 기록이 24시간 동안 그대로 보여, 지금 거기 있다는 것이 드러나지 않는다.
create table private.checkins(
  id uuid primary key default gen_random_uuid(),
  uid uuid not null references public.profiles(id) on delete cascade,
  spot uuid not null,                                   -- 그 사람에게 '같은 곳'인 묶음
  lat double precision not null check (lat between 33 and 39),
  lng double precision not null check (lng between 124 and 132),
  place text not null default '' check (char_length(place)<=80),
  place_id text check (char_length(place_id)<=40),      -- 없으면 주소로 한 체크인
  area text check (char_length(area)<=40),              -- 동 이름(주소로 한 체크인을 남에게 보일 때)
  vis text not null check (vis in ('all','followers','me')),
  at timestamptz not null default now()
);
create index on private.checkins(uid,spot,at desc);
create index on private.checkins(place_id,at) where place_id is not null;
alter table private.checkins enable row level security;
revoke all on private.checkins from public, anon, authenticated;

create function private.dist_m(a double precision,b double precision,c double precision,d double precision) returns double precision language sql immutable set search_path='' as $$
  select 12742000*asin(sqrt(least(1,power(sin(radians(c-a)/2),2)+cos(radians(a))*cos(radians(c))*power(sin(radians(d-b)/2),2)))) $$;
-- 팔로우 표가 생기면 이 함수만 바꾼다(지금은 아무도 팔로워가 아니다 = 잠김)
create function private.is_follower(p_viewer uuid,p_owner uuid) returns boolean language sql stable set search_path='' as $$ select false $$;
-- 차단 표가 생기면 이 함수만 바꾼다. 붙이기 전에는 지인에게 열지 않는다
create function private.is_blocked(p_a uuid,p_b uuid) returns boolean language sql stable set search_path='' as $$ select false $$;

create function private.check_in(p_lat double precision,p_lng double precision,p_place text,p_place_id text,p_area text,p_vis text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); s uuid; n text := btrim(coalesce(p_place,''));
begin
  if u is null then raise exception 'login'; end if;
  if not exists(select 1 from public.profiles where id=u) then return 'none'; end if;
  if p_vis is null or p_vis not in ('all','me') then return 'vis'; end if;   -- 팔로우가 되면 'followers'를 더한다
  if p_lat is null or p_lng is null or p_lat not between 33 and 39 or p_lng not between 124 and 132 or char_length(n)>80 or char_length(p_place_id)>40 or char_length(p_area)>40 then return 'bad'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,7));
  if (select count(*) from private.checkins where uid=u and at>now()-interval '1 day')>=60 then return 'many'; end if;
  -- 같은 곳 = 같은 장소 번호, 또는 이름이 같고 300m 안, 또는 둘 다 주소로 한 체크인이고 50m 안. 한 건물의 카페와 병원은 다른 곳이다(병원을 '나만'으로 해도 카페 기록이 안 사라진다)
  select spot into s from private.checkins c where uid=u and (c.place_id=nullif(p_place_id,'')
      or (c.place_id is null and nullif(p_place_id,'') is null and private.dist_m(c.lat,c.lng,p_lat,p_lng)<=50)
      or (n<>'' and replace(c.place,' ','')=replace(n,' ','') and private.dist_m(c.lat,c.lng,p_lat,p_lng)<=300))
    order by (c.place_id is not distinct from nullif(p_place_id,'')) desc, at desc limit 1;
  s := coalesce(s,gen_random_uuid());
  insert into private.checkins(uid,spot,lat,lng,place,place_id,area,vis) values(u,s,p_lat,p_lng,n,nullif(p_place_id,''),nullif(btrim(p_area),''),p_vis);
  delete from private.checkins c where uid=u and spot=s and at < (select max(at) from private.checkins where uid=u and spot=s and at<=now()-interval '24 hours');   -- 이제 아무도 볼 일 없는 옛 줄
  return 'ok';
end $$;

-- 내 것: 곳마다 가장 새 것 하나, 바로
create function private.my_checkins() returns table(id uuid,lat double precision,lng double precision,place text,place_id text,vis text,at timestamptz) language sql stable security definer set search_path='' as $$
  select x.id,x.lat,x.lng,x.place,x.place_id,x.vis,x.at from (select distinct on (spot) * from private.checkins where uid=auth.uid() order by spot,at desc) x order by x.at desc $$;

-- 남의 것: 24시간이 지난 것 중 가장 새 것을 먼저 고르고, 그것을 내가 볼 수 있을 때만. 시각 대신 날짜, 주소로 한 것은 동 이름과 흐린 자리(1km쯤)만
create function private.checkins_of(p_uid uuid) returns table(lat double precision,lng double precision,place text,place_id text,day date) language sql stable security definer set search_path='' as $$
  select case when x.place_id is null then round(x.lat::numeric,2)::double precision else x.lat end,
         case when x.place_id is null then round(x.lng::numeric,2)::double precision else x.lng end,
         case when x.place_id is null then coalesce(x.area||' 근처','') else x.place end, x.place_id, (x.at at time zone 'Asia/Seoul')::date
  from (select distinct on (spot) * from private.checkins where uid=p_uid and at<=now()-interval '24 hours' order by spot,at desc) x
  join public.profiles o on o.id=x.uid
  where auth.uid() is not null and exists(select 1 from public.profiles where id=auth.uid()) and not private.is_blocked(auth.uid(),p_uid)
    and (x.vis='all' and not o.is_private or x.vis in ('all','followers') and private.is_follower(auth.uid(),p_uid))
  order by x.at desc $$;

-- 장소의 '체크인 n명': 나만까지 세되 24시간이 지난 뒤에
create function private.checkin_count(p_place_id text) returns integer language sql stable security definer set search_path='' as $$
  select count(distinct uid)::int from private.checkins where auth.uid() is not null and place_id=p_place_id and at<=now()-interval '24 hours' $$;

-- 지우기: 그곳의 내 기록을 모두(옛 줄이 남아 남에게 계속 보이지 않게)
create function private.del_checkin(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'login'; end if;
  delete from private.checkins where uid=auth.uid() and spot=(select spot from private.checkins where id=p_id and uid=auth.uid());
  return case when found then 'ok' else 'none' end;
end $$;

create function public.check_in(p_lat double precision,p_lng double precision,p_place text,p_place_id text,p_area text,p_vis text) returns text language sql security invoker set search_path='' as $$ select private.check_in(p_lat,p_lng,p_place,p_place_id,p_area,p_vis) $$;
create function public.my_checkins() returns table(id uuid,lat double precision,lng double precision,place text,place_id text,vis text,at timestamptz) language sql stable security invoker set search_path='' as $$ select * from private.my_checkins() $$;
create function public.checkins_of(p_uid uuid) returns table(lat double precision,lng double precision,place text,place_id text,day date) language sql stable security invoker set search_path='' as $$ select * from private.checkins_of(p_uid) $$;
create function public.checkin_count(p_place_id text) returns integer language sql stable security invoker set search_path='' as $$ select private.checkin_count(p_place_id) $$;
create function public.del_checkin(p_id uuid) returns text language sql security invoker set search_path='' as $$ select private.del_checkin(p_id) $$;

revoke execute on function private.dist_m(double precision,double precision,double precision,double precision), private.is_follower(uuid,uuid), private.is_blocked(uuid,uuid),
  private.check_in(double precision,double precision,text,text,text,text), private.my_checkins(), private.checkins_of(uuid), private.checkin_count(text), private.del_checkin(uuid),
  public.check_in(double precision,double precision,text,text,text,text), public.my_checkins(), public.checkins_of(uuid), public.checkin_count(text), public.del_checkin(uuid) from public, anon, authenticated;
grant execute on function private.check_in(double precision,double precision,text,text,text,text), private.my_checkins(), private.checkins_of(uuid), private.checkin_count(text), private.del_checkin(uuid),
  public.check_in(double precision,double precision,text,text,text,text), public.my_checkins(), public.checkins_of(uuid), public.checkin_count(text), public.del_checkin(uuid) to authenticated;
