-- 프로필 사진을 서버로(12-31, 로그인·서버 대화 — 사용자 '응'). 012 다음에 넣는다. 새는지 시험 = 013_avatar.test.mjs
--  · 사진 창고(storage)가 아니라 표에 둔다: 200×200 한 장이 10~20KB라 작고, 내주는 문이 avatars() 하나뿐이라 샐 곳이 적고, 매일 받는 백업(dump_all)에 저절로 들어가고, 탈퇴하면 같이 지워진다.
--    회원이 1만 명쯤 되면(표가 200MB쯤) 사진 창고로 옮길지 다시 본다.
--  · 누가 보나: 로그인한 회원. 비공개 계정의 사진도 닉네임처럼 보인다(누군지 알아야 요청할 수 있다). 차단한 사이와 멈춘 계정은 없는 것과 똑같다.
--  · 받는 것은 JPEG뿐이고, 사진에 숨은 위치 정보(Exif)가 들어 있으면 안 받는다(앱은 늘 다시 그려서 보내므로 걸리지 않는다).
--  · v = 바꾼 시각. 휴대폰이 가진 v와 같으면 사진은 다시 안 보내고 번호만 답한다. 사진을 지워도 줄은 남겨 하루에 바꾼 횟수(30번까지)를 이어서 센다.
create table private.avatars(uid uuid primary key references public.profiles(id) on delete cascade, img text check (char_length(img)<=90000), v bigint not null, day date not null default current_date, n int not null default 1);
alter table private.avatars enable row level security; revoke all on private.avatars from public, anon, authenticated;

-- 내 사진 바꾸기(null = 지우기). 0보다 크면 새 번호, 0 = 지움, -1 = 받을 수 없는 사진, -2 = 오늘은 너무 많이 바꿈, -3 = 회원이 아님
create function private.set_avatar(p_img text) returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); b bytea; a private.avatars; w bigint := (extract(epoch from clock_timestamp())*1000)::bigint;
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return -3; end if;
  if p_img is null then update private.avatars set img=null, v=greatest(w,v+1) where uid=u; return 0; end if;
  if char_length(p_img) not between 200 and 90000 or p_img !~ '^[A-Za-z0-9+/]+={0,2}$' or char_length(p_img)%4<>0 then return -1; end if;
  b := decode(p_img,'base64');
  if substring(b from 1 for 3)<>'\xffd8ff'::bytea or position('\x45786966'::bytea in b)>0 then return -1; end if;
  select * into a from private.avatars where uid=u for update;
  if a.uid is not null and a.day=current_date and a.n>=30 then return -2; end if;
  insert into private.avatars as t(uid,img,v) values(u,p_img,w) on conflict(uid) do update set img=excluded.img, v=greatest(excluded.v,t.v+1), n=case when t.day=current_date then t.n+1 else 1 end, day=current_date returning * into a;
  return a.v;
end $$;

-- 사진 받기: {사람 번호: 휴대폰이 가진 v} → 볼 수 있는 사람만 [{uid,v,img}]. 답에 없으면 사진이 없거나 볼 수 없는 사람이다(둘을 구분해 주지 않는다). 한 번에 60명까지
create function private.avatars(p_q jsonb) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('uid',a.uid,'v',a.v,'img',case when q.v is distinct from a.v::text then a.img end)),'[]')
  from (select case when e.key ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then e.key::uuid end id, e.value v from jsonb_each_text(case when jsonb_typeof(p_q)='object' then p_q else '{}' end) e limit 60) q
    join private.avatars a on a.uid=q.id
  where a.img is not null and private.is_member(auth.uid()) and private.is_member(a.uid) and not private.is_blocked(auth.uid(),a.uid) $$;

create function public.set_avatar(p_img text) returns bigint language sql security invoker set search_path='' as $$ select private.set_avatar(p_img) $$;
create function public.avatars(p_q jsonb) returns jsonb language sql stable security invoker set search_path='' as $$ select private.avatars(p_q) $$;
revoke execute on function private.set_avatar(text), private.avatars(jsonb), public.set_avatar(text), public.avatars(jsonb) from public, anon, authenticated;
grant execute on function private.set_avatar(text), private.avatars(jsonb), public.set_avatar(text), public.avatars(jsonb) to authenticated;

-- 백업에 새 표를 더한다(012와 같은 방법). backup.mjs의 TABLES에도 있다
do $do$ declare d text := pg_get_functiondef('private.dump_all()'::regprocedure); m text := $m$,'private.saves',($m$; begin
  if position(m in d)=0 or position('private.avatars' in d)>0 then raise exception 'dump_all'; end if;
  execute replace(d,m,$m$,'private.avatars',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.avatars x)$m$||m); end $do$;
