-- 체크인을 언제부터 보여 줄지 고르기(2027-01-01 사용자 결정, 코드 수정 대화). 020 다음에 넣는다. 새는지 시험 = 021_ck_when.test.mjs
--  · 지금(0분)·1시간 뒤(60)·24시간 뒤(1440, 처음 값). '나만'은 언제나 24시간(장소의 체크인 수에만 더해지므로).
--  · 남에게는 '같은 곳에서 이미 열린 것 중 가장 새 것' 하나 — 새 것이 아직 안 열렸으면 그동안 옛 것이 그대로 보인다(002와 같은 까닭).
--  · 명소도 체크인을 따라간다: 명소로 넣기 전에 한 그곳의 체크인이 모두 열린 뒤에 보이고 세어진다. 이미 열린 곳을 나중에 넣으면 바로.
--  · p_wait를 안 보내는 옛 앱은 24시간으로 친다.
alter table private.checkins add column wait int not null default 1440 check (wait in (0,60,1440));
create function private.ck_open(p_at timestamptz,p_wait int) returns boolean language sql stable set search_path='' as $$ select p_at+make_interval(mins=>p_wait)<=now() $$;

drop function public.check_in(double precision,double precision,text,text,text,text);
drop function private.check_in(double precision,double precision,text,text,text,text);
create function private.check_in(p_lat double precision,p_lng double precision,p_place text,p_place_id text,p_area text,p_vis text,p_wait int) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); s uuid; k uuid; n text := btrim(coalesce(p_place,''));
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return 'none'; end if;
  if p_vis is null or p_vis not in ('all','followers','me') then return 'vis'; end if;
  if p_wait is null or p_wait not in (0,60,1440) then return 'wait'; end if;
  if p_lat is null or p_lng is null or p_lat not between 33 and 39 or p_lng not between 124 and 132 or char_length(n)>80 or char_length(p_place_id)>40 or char_length(p_area)>40 then return 'bad'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,7));
  if (select count(*) from private.checkins where uid=u and at>now()-interval '1 day')>=60 then return 'many'; end if;
  -- 같은 곳 찾기는 002와 같다
  select spot into s from private.checkins c where uid=u and (c.place_id=nullif(p_place_id,'')
      or (c.place_id is null and nullif(p_place_id,'') is null and private.dist_m(c.lat,c.lng,p_lat,p_lng)<=50)
      or (n<>'' and replace(c.place,' ','')=replace(n,' ','') and private.dist_m(c.lat,c.lng,p_lat,p_lng)<=300))
    order by (c.place_id is not distinct from nullif(p_place_id,'')) desc, at desc limit 1;
  s := coalesce(s,gen_random_uuid());
  insert into private.checkins(uid,spot,lat,lng,place,place_id,area,vis,wait) values(u,s,p_lat,p_lng,n,nullif(p_place_id,''),nullif(btrim(p_area),''),p_vis,case when p_vis='me' then 1440 else p_wait end) returning id into k;
  delete from private.checkins c where uid=u and spot=s and at < (select max(at) from private.checkins where uid=u and spot=s and private.ck_open(at,wait));   -- 이제 아무도 볼 일 없는 옛 줄
  return k::text;
end $$;
create function public.check_in(p_lat double precision,p_lng double precision,p_place text,p_place_id text,p_area text,p_vis text,p_wait int default 1440) returns text language sql security invoker set search_path='' as $$ select private.check_in(p_lat,p_lng,p_place,p_place_id,p_area,p_vis,p_wait) $$;

-- 내 것: 언제 열리는지도 같이
drop function public.my_checkins(); drop function private.my_checkins();
create function private.my_checkins() returns table(id uuid,lat double precision,lng double precision,place text,place_id text,vis text,at timestamptz,wait int) language sql stable security definer set search_path='' as $$
  select x.id,x.lat,x.lng,x.place,x.place_id,x.vis,x.at,x.wait from (select distinct on (spot) * from private.checkins where uid=auth.uid() order by spot,at desc) x order by x.at desc $$;
create function public.my_checkins() returns table(id uuid,lat double precision,lng double precision,place text,place_id text,vis text,at timestamptz,wait int) language sql stable security invoker set search_path='' as $$ select * from private.my_checkins() $$;

create or replace function private.checkins_of(p_uid uuid) returns table(lat double precision,lng double precision,place text,place_id text,day date) language sql stable security definer set search_path='' as $$
  select case when x.place_id is null then round(x.lat::numeric,2)::double precision else x.lat end,
         case when x.place_id is null then round(x.lng::numeric,2)::double precision else x.lng end,
         case when x.place_id is null then coalesce(x.area||' 근처','') else x.place end, x.place_id, (x.at at time zone 'Asia/Seoul')::date
  from (select distinct on (spot) * from private.checkins where uid=p_uid and private.ck_open(at,wait) order by spot,at desc) x
  join public.profiles o on o.id=x.uid
  where private.is_member(auth.uid()) and not private.is_blocked(auth.uid(),p_uid)
    and (x.vis='all' and not o.is_private or x.vis in ('all','followers') and private.is_follower(auth.uid(),p_uid))
  order by x.at desc $$;

create or replace function private.checkin_count(p_place_id text) returns integer language sql stable security definer set search_path='' as $$
  select count(distinct uid)::int from private.checkins where private.is_member(auth.uid()) and place_id=p_place_id and private.ck_open(at,wait) $$;

-- 명소: 넣기 전에 한 그곳의 체크인이 모두 열렸나
create function private.mine_open(p_uid uuid,p_spot uuid,p_at timestamptz) returns boolean language sql stable set search_path='' as $$
  select not exists(select 1 from private.checkins c where c.uid=p_uid and c.spot=p_spot and c.at<=p_at and not private.ck_open(c.at,c.wait)) $$;
create or replace function private.mine_of(p_uid uuid) returns table(place text,place_id text,lat double precision,lng double precision) language sql stable security definer set search_path='' as $$
  select x.place,x.place_id,x.lat,x.lng from private.mine m join public.profiles o on o.id=m.uid
    join lateral (select * from private.checkins c where c.uid=m.uid and c.spot=m.spot and private.ck_open(c.at,c.wait) order by c.at desc limit 1) x on true
  where m.uid=p_uid and private.mine_open(m.uid,m.spot,m.at) and x.place_id is not null and private.is_member(auth.uid()) and private.is_member(p_uid) and not private.is_blocked(auth.uid(),p_uid)
    and (x.vis='all' and not o.is_private or x.vis in ('all','followers') and private.is_follower(auth.uid(),p_uid))
  order by m.at desc $$;
create or replace function private.mine_counts(p_q jsonb) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(coalesce(c.n,0) order by q.i),'[]') from (select (e.ordinality)::int i, nullif(e.value->>'id','') id, e.value->>'name' nm, (e.value->>'lat')::double precision lat, (e.value->>'lng')::double precision lng, (e.value->>'r')::double precision r
      from jsonb_array_elements(case when jsonb_typeof(p_q)='array' then p_q else '[]' end) with ordinality e where e.ordinality<=100) q
    left join lateral (select count(distinct m.uid) n from private.mine m join private.checkins x on x.uid=m.uid and x.spot=m.spot and private.ck_open(x.at,x.wait)
      where private.is_member(auth.uid()) and m.uid<>auth.uid() and private.is_member(m.uid) and private.mine_open(m.uid,m.spot,m.at) and x.place_id is not null and private.mine_same(x.place_id,x.place,x.lat,x.lng,q.id,q.nm,q.lat,q.lng,q.r)) c on true $$;

revoke execute on function private.ck_open(timestamptz,int), private.mine_open(uuid,uuid,timestamptz), private.check_in(double precision,double precision,text,text,text,text,int), private.my_checkins(), public.check_in(double precision,double precision,text,text,text,text,int), public.my_checkins() from public, anon, authenticated;
grant execute on function private.check_in(double precision,double precision,text,text,text,text,int), private.my_checkins(), public.check_in(double precision,double precision,text,text,text,text,int), public.my_checkins() to authenticated;
