-- 내 명소에 아파트·주소로 한 체크인도 넣을 수 있게(1-2 01:56 사용자 '내 명소는 들어갈 수 있게 해줘', 로그인·서버 대화) — 022 다음에 넣는다. 새는지 시험 = 023_mine_any.test.mjs
--  · 012는 집(아파트·오피스텔…)과 주소로 한 체크인을 막았다. 이제 체크인한 곳이면 다 넣을 수 있다.
--  · 남에게는 그 체크인과 똑같이: 주소로 한 체크인은 동 이름과 흐린 자리(소수 둘째 자리 = 1km쯤)만 나간다 — checkins_of와 같게. 언제·누구에게는 021 그대로.
--  · 몇 명이 넣었는지(mine_counts)는 아파트 같은 집도 센다(1-2 02:05 사용자 '숫자는 세되 POPULAR에는 안 보이게' — 장소 화면은 어디든 같게). 주소로 한 체크인만 안 센다(그 주소를 물어 누가 사는지 짐작할 수 있어서).
--    모두의 명소(POPULAR)에서 집을 빼는 일은 앱이 한다(_plKind).
create or replace function private.set_mine(p_place_id text,p_name text,p_lat double precision,p_lng double precision,p_r double precision,p_on boolean) returns text language plpgsql security definer set search_path='' as $$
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
  select * into c from private.checkins x where x.uid=u and x.place<>'' and private.mine_same(x.place_id,x.place,x.lat,x.lng,k,p_name,p_lat,p_lng,p_r) order by x.at desc limit 1;
  if c.id is null then return 'none'; end if;
  insert into private.mine(uid,spot) values(u,c.spot) on conflict do nothing;
  return 'ok';
end $$;

create or replace function private.mine_of(p_uid uuid) returns table(place text,place_id text,lat double precision,lng double precision) language sql stable security definer set search_path='' as $$
  select case when x.place_id is null then coalesce(x.area||' 근처','') else x.place end, x.place_id,
         case when x.place_id is null then round(x.lat::numeric,2)::double precision else x.lat end,
         case when x.place_id is null then round(x.lng::numeric,2)::double precision else x.lng end
  from private.mine m join public.profiles o on o.id=m.uid
    join lateral (select * from private.checkins c where c.uid=m.uid and c.spot=m.spot and private.ck_open(c.at,c.wait) order by c.at desc limit 1) x on true
  where m.uid=p_uid and private.mine_open(m.uid,m.spot,m.at) and private.is_member(auth.uid()) and private.is_member(p_uid) and not private.is_blocked(auth.uid(),p_uid)
    and (x.vis='all' and not o.is_private or x.vis in ('all','followers') and private.is_follower(auth.uid(),p_uid))
  order by m.at desc $$;

create or replace function private.mine_counts(p_q jsonb) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(coalesce(c.n,0) order by q.i),'[]') from (select (e.ordinality)::int i, nullif(e.value->>'id','') id, e.value->>'name' nm, (e.value->>'lat')::double precision lat, (e.value->>'lng')::double precision lng, (e.value->>'r')::double precision r
      from jsonb_array_elements(case when jsonb_typeof(p_q)='array' then p_q else '[]' end) with ordinality e where e.ordinality<=100) q
    left join lateral (select count(distinct m.uid) n from private.mine m join private.checkins x on x.uid=m.uid and x.spot=m.spot and private.ck_open(x.at,x.wait)
      where private.is_member(auth.uid()) and m.uid<>auth.uid() and private.is_member(m.uid) and private.mine_open(m.uid,m.spot,m.at) and x.place_id is not null
        and private.mine_same(x.place_id,x.place,x.lat,x.lng,q.id,q.nm,q.lat,q.lng,q.r)) c on true $$;
