-- 카카오가 준 이름·주소·자리를 글·체크인·저장에 남기지 않는다(1-2, 로그인·서버 대화 · 024 다음)
--  카카오 장소를 고른 줄 = 장소 번호(place_id)만. 이름은 비우고, 자리는 그 사람 휴대폰 자리를 1km쯤(소수 둘째 자리)으로 뭉갠 것이거나 비어 있다. 이름과 정확한 자리는 화면이 볼 때 서버 함수 place로 받는다.
--  · 우리 목록(직접 고른 명소)에 있는 곳은 우리 이름·자리를 그대로 적는다(own:true).
--  · 다시 찾는 열쇠(024)가 없는 번호는 받지 않는다('key') — 이름을 영영 못 찾는 글이 생기지 않게.
--  · 이미 적힌 줄은 건드리지 않는다. 고칠 때도 장소를 안 바꿨으면(keep:true) 그대로 둔다.
alter table private.posts alter column lat drop not null, alter column lng drop not null, add constraint posts_where check ((lat is null)=(lng is null) and (lat is not null or place_id is not null));
create function private.kp_ok(p_id text) returns boolean language sql stable set search_path='' as $$ select exists(select 1 from private.kplaces k where k.pid=p_id) $$;
revoke execute on function private.kp_ok(text) from public, anon, authenticated, service_role;

create or replace function private.add_post(p jsonb) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); pl text := nullif(btrim(coalesce(p->>'place','')),''); pi text := nullif(p->>'place_id',''); la float8 := (p->>'lat')::float8; ln float8 := (p->>'lng')::float8; kp boolean;
  t text := btrim(coalesce(p->>'txt','')); k int := (p->>'n')::int; old private.posts; w text[];
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return 'none'; end if;
  select array_agg(x) into w from (select x from jsonb_array_elements_text(case jsonb_typeof(p->'with') when 'array' then p->'with' else '[]' end) x where x ~ '^d[0-9]{1,2}$' limit 10) q;
  if t='' and k=0 then return 'bad'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,3));
  select * into old from private.posts where id=(p->>'id')::uuid;
  if old.id is not null and (old.uid<>u) then return 'bad'; end if;
  if old.ready then return 'ok'; end if;
  if old.id is null and (select count(*) from private.posts where uid=u and ts>now()-interval '1 day')>=50 then return 'many'; end if;
  kp := pi is not null and not coalesce((p->>'own')::boolean,false);
  if kp then if not private.kp_ok(pi) then return 'key'; end if; pl := null; la := round(la::numeric,2); ln := round(ln::numeric,2); end if;
  begin
    insert into private.posts(id,uid,kind,txt,lat,lng,place,place_id,fuzzy,area,here,vis,with_ids,ir,tcard,n)
    values((p->>'id')::uuid,u,p->>'kind',t,la,ln,pl,pi,
      not kp and (coalesce((p->>'fuzzy')::boolean,true) or coalesce(pl ~ '^(서울|인천|부산|대구|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)\S*\s+\S*(시|군|구|읍|면|동|로|길)(\s|$)',false)),
      case when not kp then nullif(btrim(p->>'area'),'') end,coalesce((p->>'here')::boolean,false),p->>'vis',coalesce(w,'{}'),(p->>'ir')::real,coalesce((p->>'tcard')::boolean,false),k)
    on conflict(id) do update set txt=excluded.txt, vis=excluded.vis, n=excluded.n;
  exception when check_violation or not_null_violation then return 'bad'; end;
  return 'ok';
end $$;

create or replace function private.edit_apply(p_id uuid,p jsonb,p_rev smallint,p_n smallint) returns boolean language plpgsql security definer set search_path='' as $$
declare pl text := nullif(btrim(coalesce(p->>'place','')),''); pi text := nullif(p->>'place_id',''); la float8 := (p->>'lat')::float8; ln float8 := (p->>'lng')::float8; w text[]; kp boolean;
  keep boolean := coalesce((p->>'keep')::boolean,false);   -- 장소를 안 바꿈: 적힌 그대로
begin
  select array_agg(x) into w from (select x from jsonb_array_elements_text(case jsonb_typeof(p->'with') when 'array' then p->'with' else '[]' end) x where x ~ '^d[0-9]{1,2}$' limit 10) q;
  if btrim(coalesce(p->>'txt',''))='' and p_n=0 then return false; end if;
  kp := not keep and pi is not null and not coalesce((p->>'own')::boolean,false);
  if kp then if not private.kp_ok(pi) then return false; end if; pl := null; la := round(la::numeric,2); ln := round(ln::numeric,2); end if;
  update private.posts set txt=btrim(coalesce(p->>'txt','')), lat=case when keep then lat else la end, lng=case when keep then lng else ln end, place=case when keep then place else pl end, place_id=case when keep then place_id else pi end,
    fuzzy=case when keep then fuzzy else not kp and (coalesce((p->>'fuzzy')::boolean,true) or coalesce(pl ~ '^(서울|인천|부산|대구|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)\S*\s+\S*(시|군|구|읍|면|동|로|길)(\s|$)',false)) end,
    area=case when keep then area when kp then null else nullif(btrim(p->>'area'),'') end,
    here=coalesce((p->>'here')::boolean,false), vis=p->>'vis', with_ids=coalesce(w,'{}'), ir=(p->>'ir')::real, rev=p_rev, n=p_n, edited_at=now() where id=p_id;
  return true;
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then return false; end $$;

-- 체크인. 마지막 칸 p_own = 우리 목록의 이름·자리
drop function public.check_in(double precision,double precision,text,text,text,text,int);
drop function private.check_in(double precision,double precision,text,text,text,text,int);
create function private.check_in(p_lat double precision,p_lng double precision,p_place text,p_place_id text,p_area text,p_vis text,p_wait int,p_own boolean) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); s uuid; k uuid; n text := btrim(coalesce(p_place,'')); pi text := nullif(p_place_id,''); ar text := nullif(btrim(p_area),'');
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return 'none'; end if;
  if p_vis is null or p_vis not in ('all','followers','me') then return 'vis'; end if;
  if p_wait is null or p_wait not in (0,60,1440) then return 'wait'; end if;
  if p_lat is null or p_lng is null or p_lat not between 33 and 39 or p_lng not between 124 and 132 or char_length(n)>80 or char_length(pi)>40 or char_length(ar)>40 then return 'bad'; end if;
  if pi is not null and not coalesce(p_own,false) then if not private.kp_ok(pi) then return 'key'; end if; n := ''; ar := null; p_lat := round(p_lat::numeric,2); p_lng := round(p_lng::numeric,2); end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,7));
  if (select count(*) from private.checkins where uid=u and at>now()-interval '1 day')>=60 then return 'many'; end if;
  select spot into s from private.checkins c where uid=u and (c.place_id=pi
      or (c.place_id is null and pi is null and private.dist_m(c.lat,c.lng,p_lat,p_lng)<=50)
      or (n<>'' and replace(c.place,' ','')=replace(n,' ','') and private.dist_m(c.lat,c.lng,p_lat,p_lng)<=300))
    order by (c.place_id is not distinct from pi) desc, at desc limit 1;
  s := coalesce(s,gen_random_uuid());
  insert into private.checkins(uid,spot,lat,lng,place,place_id,area,vis,wait) values(u,s,p_lat,p_lng,n,pi,ar,p_vis,case when p_vis='me' then 1440 else p_wait end) returning id into k;
  delete from private.checkins c where uid=u and spot=s and at < (select max(at) from private.checkins where uid=u and spot=s and private.ck_open(at,wait));
  return k::text;
end $$;
create function public.check_in(p_lat double precision,p_lng double precision,p_place text,p_place_id text,p_area text,p_vis text,p_wait int default 1440,p_own boolean default false) returns text language sql security invoker set search_path='' as $$ select private.check_in(p_lat,p_lng,p_place,p_place_id,p_area,p_vis,p_wait,p_own) $$;
revoke execute on function private.check_in(double precision,double precision,text,text,text,text,int,boolean), public.check_in(double precision,double precision,text,text,text,text,int,boolean) from public, anon, authenticated;
grant execute on function private.check_in(double precision,double precision,text,text,text,text,int,boolean), public.check_in(double precision,double precision,text,text,text,text,int,boolean) to authenticated;

-- 핀마크: kp:1 인 줄은 번호만 남긴다
create or replace function private.sync_saves(p_put jsonb,p_del text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); x record; o jsonb; st text := 'ok'; c int; kp boolean;
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return jsonb_build_object('st','none','rows','[]'::jsonb); end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,6));
  if p_del is not null then delete from private.saves where uid=u and k=any(p_del[1:4000]); end if;
  if jsonb_typeof(p_put)='object' then
    select count(*) into c from private.saves where uid=u;
    for x in select key,value from jsonb_each(p_put) limit 4000 loop
      o := x.value;
      if x.key !~ '^[pslh]:.{1,90}$' or jsonb_typeof(o)<>'object' or octet_length(o::text)>1000 then st := 'bad'; continue; end if;
      kp := x.key like 's:%' and o->'kp'='1'::jsonb;
      if kp then if not private.kp_ok(o->>'placeId') then st := 'bad'; continue; end if; o := o-'name'-'lat'-'lng'-'cat'; end if;
      if not kp and x.key like 's:%' and (jsonb_typeof(o->'lat') is distinct from 'number' or jsonb_typeof(o->'lng') is distinct from 'number' or (o->>'lat')::numeric not between -90 and 90 or (o->>'lng')::numeric not between -180 and 180) then st := 'bad'; continue; end if;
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

do $do$
declare r record; d text;
begin
  for r in select * from (values
    -- 핀마크한 사람 수: 번호만 있는 줄은 번호로 센다
    ('private.pin_counts(jsonb)', $a$and s.nm is not null and s.nm !~ '(로|길|동|리|읍|면)[0-9-]+(번지|호|동)?$' and s.nm !~ '근처$'$a$, $a$and (s.nm is not null and s.nm !~ '(로|길|동|리|읍|면)[0-9-]+(번지|호|동)?$' and s.nm !~ '근처$' or s.nm is null and s.place_id is not null)$a$),
    ('private.set_mine(text,text,double precision,double precision,double precision,boolean)', $a$x.place<>''$a$, $a$(x.place<>'' or x.place_id is not null)$a$),
    -- 둘레로 묻기: 자리가 1km쯤 뭉개진 글은 그만큼 넉넉히, 자리가 없는 글은 모두 준다(화면이 진짜 자리로 거른다)
    ('private.posts_more(jsonb)', 'and private.near_m(s.a,s.o,la,ln)<=r)', $a$and private.near_m(s.a,s.o,la,ln)<=r
          or not h.f and x.place is null and x.place_id is not null and pd is null and (x.lat is null or private.near_m(x.lat,x.lng,la,ln)<=r+1700))$a$),
    ('private.report(text,uuid,text)', $a$r.place end,'ts',r.ts)$a$, $a$r.place end,'place_id',case when not r.fuzzy then r.place_id end,'ts',r.ts)$a$)
  ) v(f,a,b) loop
    d := pg_get_functiondef(r.f::regprocedure); if position(r.a in d)=0 then raise exception '% : %',r.f,r.a; end if; execute replace(d,r.a,r.b);
  end loop;
end $do$;
