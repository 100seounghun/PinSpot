-- 오래된 글 더 불러오기(12-31, 로그인·서버 대화 — 사용자 '오케이'). 015 다음에 넣는다. 새는지 시험 = 016_more.test.mjs
--  · feed()는 최근 것만(내 글 100개·남의 글 300개) 준다. 그 너머는 사람·장소·범위·전국·글 번호로 물어 60개씩 받는다.
--  · 볼 수 있나는 전과 똑같이 can_see 하나가 정한다. 글의 모양을 만드는 곳도 post_rows 하나로 모았다 — feed와 more가 같이 쓴다. 앞으로 글에 칸을 더할 땐 post_rows만 고친다.
--  · ⚠️ 범위로 찾을 때 흐린 글(주소로 올린 글)은 남에게 보이는 흐린 자리로만 견준다. 진짜 자리로 견주면 범위를 좁혀 가며 물어 집을 찾아낼 수 있다. 장소 이름·번호로도 흐린 글은 안 걸린다.
create index if not exists posts_lat_idx on private.posts(lat) where ready;

-- 글 번호들 → 화면에 보낼 모양. 볼 수 없는 글은 빠진다(007의 feed에 있던 것 그대로)
create function private.post_rows(p_ids uuid[]) returns jsonb language sql stable security definer set search_path='' as $$
  with v as (select auth.uid() u)
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'uid',a.uid,'me',a.uid=v.u,'nick',o.nick,'kind',a.kind,'txt',a.txt,
      'lat',case when h.f then round(a.lat::numeric,2) else a.lat::numeric end,'lng',case when h.f then round(a.lng::numeric,2) else a.lng::numeric end,
      'place',case when h.f then null else a.place end,'place_id',case when h.f then null else a.place_id end,'area',case when h.f then a.area end,
      'here',a.here,'vis',case when a.uid=v.u then a.vis end,'with',a.with_ids,'ir',a.ir,'tcard',a.tcard,'n',a.n,'rev',a.rev,'fz',case when a.uid=v.u then a.fuzzy end,
      'ts',(extract(epoch from a.ts)*1000)::bigint,'edited',(extract(epoch from a.edited_at)*1000)::bigint,
      'likes',(select count(*) from private.likes l where l.pid=a.id and not private.is_blocked(a.uid,l.uid)),'liked',exists(select 1 from private.likes l where l.pid=a.id and l.uid=v.u),
      'cmts',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'uid',c.uid,'me',c.uid=v.u,'nick',c.nick,'txt',c.txt,'ts',(extract(epoch from c.at)*1000)::bigint) order by c.at),'[]')
         from (select c.*, w.nick from private.cmts c join public.profiles w on w.id=c.uid where c.pid=a.id and (c.hidden_at is null or c.uid=v.u) and not private.is_blocked(v.u,c.uid) and not private.is_blocked(a.uid,c.uid) order by c.at desc limit 100) c)
    ) order by a.ts desc),'[]')
  from v, private.posts a join public.profiles o on o.id=a.uid cross join lateral (select a.fuzzy and a.uid<>(select u from v) as f) h
  where a.id=any(p_ids) and private.is_member(v.u) and private.can_see(v.u,a) $$;

create or replace function private.feed() returns jsonb language sql stable security definer set search_path='' as $$
  select private.post_rows(array(select p.id from private.posts p where p.ready and p.uid=auth.uid() order by p.ts desc limit 100)
    || array(select p.id from private.posts p where p.ready and p.uid<>auth.uid() and private.can_see(auth.uid(),p) order by p.ts desc limit 300)) $$;

-- 더 받기. p = {ids:[글 번호 200개까지]} | {uid} | {lat,lng,r[,name,pid]} | {} + before(이 시각보다 앞의 것, ms)
--  답 = {rows, more(뒤에 더 있음), n(사람으로 물었을 때 볼 수 있는 글 수)}
create function private.posts_more(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid := auth.uid(); l uuid[]; w uuid; b timestamptz; la double precision; ln double precision; r double precision; nm text; pd text; total bigint; k constant int := 60;
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) or jsonb_typeof(p) is distinct from 'object' then return jsonb_build_object('rows','[]'::jsonb,'more',false); end if;
  if jsonb_typeof(p->'ids')='array' then
    select array_agg(x::uuid) into l from (select x from jsonb_array_elements_text(p->'ids') x where x ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' limit 200) q;
    return jsonb_build_object('rows',private.post_rows(coalesce(l,'{}')),'more',false);
  end if;
  if p->>'before' ~ '^[0-9]{12,14}$' then b := to_timestamp(((p->>'before')::bigint+1)/1000.0); end if;   -- 같은 천분의 1초에 올라온 글이 빠지지 않게 그 시각까지 넣는다(겹치는 것은 휴대폰이 뺀다)
  if p->>'uid' is not null then
    if p->>'uid' !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then return jsonb_build_object('rows','[]'::jsonb,'more',false); end if;
    w := (p->>'uid')::uuid;
    select count(*) into total from private.posts x where x.uid=w and x.ready and private.can_see(u,x);
    l := array(select x.id from private.posts x where x.uid=w and x.ready and (b is null or x.ts<b) and private.can_see(u,x) order by x.ts desc limit k+1);
  elsif p->>'lat' is not null then
    if jsonb_typeof(p->'lat')<>'number' or jsonb_typeof(p->'lng') is distinct from 'number' or jsonb_typeof(p->'r') is distinct from 'number' then return jsonb_build_object('rows','[]'::jsonb,'more',false); end if;
    la := (p->>'lat')::double precision; ln := (p->>'lng')::double precision; r := least(greatest((p->>'r')::double precision,10),60000);
    nm := nullif(private.nm_key(left(p->>'name',80)),''); pd := nullif(left(p->>'pid',40),'');
    l := array(select x.id from private.posts x cross join lateral (select x.fuzzy and x.uid<>u f) h
        cross join lateral (select case when h.f then round(x.lat::numeric,2)::double precision else x.lat end a, case when h.f then round(x.lng::numeric,2)::double precision else x.lng end o) s
      where x.ready and (b is null or x.ts<b)
        and (not h.f and (pd is not null and x.place_id=pd or nm is not null and private.nm_key(x.place)=nm)
          or (nm is null or h.f or x.place is null or x.uid=u and x.fuzzy) and x.lat between la-r/110000-0.006 and la+r/110000+0.006
            and private.near_m(s.a,s.o,la,ln)<=r)
        and private.can_see(u,x) order by x.ts desc limit k+1);
  else
    l := array(select x.id from private.posts x where x.ready and (b is null or x.ts<b) and private.can_see(u,x) order by x.ts desc limit k+1);
  end if;
  return jsonb_build_object('rows',private.post_rows(l[1:k]),'more',cardinality(l)>k,'n',total);
end $$;
create function public.posts_more(p jsonb) returns jsonb language sql stable security invoker set search_path='' as $$ select private.posts_more(p) $$;
revoke execute on function private.post_rows(uuid[]), private.posts_more(jsonb), public.posts_more(jsonb) from public, anon, authenticated, service_role;
grant execute on function private.posts_more(jsonb), public.posts_more(jsonb) to authenticated;
