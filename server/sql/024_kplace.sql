-- 024 카카오 장소를 '다시 찾는 열쇠'(1-2 14:23·14:38 사용자 — 카카오가 준 장소 이름·주소·위치는 저장하지 않는다. 로그인·서버 대화)
--  · 무엇을 두나: 카카오 장소 번호 하나에 '그 장소가 실제로 나왔던 찾는 법' 한 줄 — 사람이 친 검색어(q) 또는 가게 종류(cat) + 찾을 때 기준이 된 휴대폰 자리(blat·blng).
--    카카오가 준 이름·주소·좌표는 어디에도 없다. 이름은 볼 때마다 서버 함수(functions/place)가 이 열쇠로 카카오에 다시 물어 건네주고 버린다.
--  · 누가 보나: 아무도. 열쇠(검색어·휴대폰 자리)는 회원에게도 내주지 않는다 — 읽고 쓰는 것은 서버 함수(service_role)뿐이고, 회원은 서버 함수가 건네는 이름만 받는다.
--  · 누구 것인지 적지 않는다(uid 없음). 장소마다 한 줄이라 누가 처음 찾았는지 남지 않는다.
--  · 하루 한도: 한 사람이 하루에 이름을 물을 수 있는 장소 수(카카오 무료 한도 하루 10만 번을 한 사람이 다 쓰지 못하게).
create table private.kplaces(
  pid text primary key check (pid ~ '^[0-9]{1,20}$'),
  q text check (q is null or char_length(q) between 1 and 60),
  cat text check (cat is null or cat ~ '^[A-Z]{2}[0-9]$'),
  blat double precision not null check (blat between 33 and 39),
  blng double precision not null check (blng between 124 and 132),
  rad int not null default 0 check (rad between 0 and 20000),     -- 0 = 반경 없이(검색어로 찾을 때 기준 자리만)
  home boolean not null default false,                            -- 집(아파트 단지 등): 남에게 줄 자리를 더 흐리게 할 때 본다
  at timestamptz not null default now(),
  check (q is not null or cat is not null));
create table private.kp_quota(uid uuid not null, day date not null, n int not null default 0, primary key(uid,day));
alter table private.kplaces enable row level security; alter table private.kp_quota enable row level security;
revoke all on private.kplaces, private.kp_quota from public, anon, authenticated, service_role;

-- 이름을 물을 장소들의 열쇠를 서버 함수에 건넨다. 회원이 아니거나(멈춘 계정 포함) 하루 한도를 넘으면 열쇠를 주지 않는다.
create function private.kp_get(p_uid uuid, p_ids text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare k int := coalesce(cardinality(p_ids),0); q int;
begin
  if not private.is_member(p_uid) then return jsonb_build_object('no','member'); end if;
  if k=0 then return jsonb_build_object('keys','{}'::jsonb); end if;
  if k>40 then return jsonb_build_object('no','many'); end if;
  delete from private.kp_quota where day<current_date-1;
  insert into private.kp_quota(uid,day,n) values(p_uid,current_date,k) on conflict(uid,day) do update set n=private.kp_quota.n+k returning n into q;
  if q>3000 then return jsonb_build_object('no','quota'); end if;
  return jsonb_build_object('keys',coalesce((select jsonb_object_agg(x.pid,jsonb_strip_nulls(jsonb_build_object('q',x.q,'cat',x.cat,'la',x.blat,'lo',x.blng,'r',x.rad)))
    from private.kplaces x where x.pid=any(p_ids)),'{}'::jsonb));
end $$;
-- 열쇠를 적는다. 서버 함수가 카카오에 물어 '이 열쇠로 그 번호가 정말 나온다'를 확인한 뒤에만 부른다.
--  이미 있으면 그대로 둔다(p_fix=true = 있던 열쇠로는 더 안 나와서 새 열쇠로 바꿈 — 그것도 서버 함수가 확인한 뒤).
create function private.kp_put(p_uid uuid, p_pid text, p_q text, p_cat text, p_lat double precision, p_lng double precision, p_rad int, p_home boolean, p_fix boolean)
returns text language plpgsql security definer set search_path='' as $$
begin
  if not private.is_member(p_uid) then return 'member'; end if;
  if p_fix then
    insert into private.kplaces(pid,q,cat,blat,blng,rad,home) values(p_pid,nullif(btrim(p_q),''),p_cat,p_lat,p_lng,coalesce(p_rad,0),coalesce(p_home,false))
      on conflict(pid) do update set q=excluded.q, cat=excluded.cat, blat=excluded.blat, blng=excluded.blng, rad=excluded.rad, home=private.kplaces.home or excluded.home, at=now();
  else
    insert into private.kplaces(pid,q,cat,blat,blng,rad,home) values(p_pid,nullif(btrim(p_q),''),p_cat,p_lat,p_lng,coalesce(p_rad,0),coalesce(p_home,false))
      on conflict(pid) do update set home=private.kplaces.home or excluded.home;
  end if;
  return 'ok';
end $$;
-- 열쇠가 있는 번호인가(회원이 물을 수 있다 — 번호만 알려 주고 열쇠는 안 준다)
create function private.kp_has(p_ids text[]) returns text[] language sql stable security definer set search_path='' as $$
  select case when private.is_member(auth.uid()) and coalesce(cardinality(p_ids),0)<=100 then coalesce((select array_agg(x.pid) from private.kplaces x where x.pid=any(p_ids)),'{}') else '{}'::text[] end $$;

create function public.srv_kp_get(p_uid uuid, p_ids text[]) returns jsonb language sql security invoker set search_path='' as $$ select private.kp_get(p_uid,p_ids) $$;
create function public.srv_kp_put(p_uid uuid, p_pid text, p_q text, p_cat text, p_lat double precision, p_lng double precision, p_rad int, p_home boolean, p_fix boolean) returns text language sql security invoker set search_path='' as $$ select private.kp_put(p_uid,p_pid,p_q,p_cat,p_lat,p_lng,p_rad,p_home,p_fix) $$;
create function public.kp_has(p_ids text[]) returns text[] language sql stable security invoker set search_path='' as $$ select private.kp_has(p_ids) $$;
revoke execute on function private.kp_get(uuid,text[]), private.kp_put(uuid,text,text,text,double precision,double precision,int,boolean,boolean), private.kp_has(text[]),
  public.srv_kp_get(uuid,text[]), public.srv_kp_put(uuid,text,text,text,double precision,double precision,int,boolean,boolean), public.kp_has(text[]) from public, anon, authenticated, service_role;
grant execute on function private.kp_get(uuid,text[]), private.kp_put(uuid,text,text,text,double precision,double precision,int,boolean,boolean),
  public.srv_kp_get(uuid,text[]), public.srv_kp_put(uuid,text,text,text,double precision,double precision,int,boolean,boolean) to service_role;
grant execute on function private.kp_has(text[]), public.kp_has(text[]) to authenticated;

-- 백업에 넣는다(열쇠가 없어지면 이름을 다시 찾을 수 없다). 하루 한도 표는 넣지 않는다(날마다 새로 센다).
do $do$ declare d text := pg_get_functiondef('private.dump_all()'::regprocedure); m text := $m$) as d$m$; begin
  if position(m in d)=0 or position('private.kplaces' in d)>0 then raise exception 'dump_all'; end if;
  execute replace(d,m,$m$,'private.kplaces',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.kplaces x)$m$||m); end $do$;
