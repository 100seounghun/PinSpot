-- 축제 목록을 서버가 대신 받아 나눠 주기(12-31, 로그인·서버 대화 — 사용자 '오케이'). 013 다음에 넣는다. 시험 = 014_fest.test.mjs, 예약 = 014_fest_cron.sql
--  · 지금까지는 휴대폰마다 관광공사에 직접 물어서, 사람이 늘면 모두가 같이 쓰는 하루 요청 수를 넘겨 축제가 안 뜬다. 이제 서버 함수(fest)가 하루 네 번 받아 여기 한 줄에 두고 앱은 이것을 받는다.
--  · 누가 보나: 로그인 안 한 사람도(둘러보기). 관광공사가 공개한 자료뿐이고 회원에 관한 것은 하나도 없다. 쓰는 것은 서버 함수(service_role)만.
--  · v = 내용이 바뀐 시각. 휴대폰이 가진 v와 같으면 목록은 다시 안 보내고 번호만 답한다(하루 데이터 양을 아낀다).
--  · 언제든 다시 받을 수 있는 자료라 백업에는 일부러 넣지 않는다.
create table private.fest(id int primary key default 1 check(id=1), v bigint not null, at timestamptz not null default now(), list jsonb not null);
alter table private.fest enable row level security; revoke all on private.fest from public, anon, authenticated, service_role;

-- 새로 받은 목록 넣기. 빈 목록은 안 받는다(관광공사가 고장 난 날 있던 것까지 지워지지 않게)
create function private.fest_put(p_list jsonb) returns bigint language plpgsql security definer set search_path='' as $$
declare r bigint; w bigint := (extract(epoch from clock_timestamp())*1000)::bigint;
begin
  if jsonb_typeof(p_list) is distinct from 'array' or jsonb_array_length(p_list) not between 1 and 1000 or pg_column_size(p_list)>3000000 then raise exception 'list'; end if;
  if exists(select 1 from jsonb_array_elements(p_list) e where coalesce(e->>'contentid','') !~ '^[0-9]{1,12}$' or coalesce(e->>'title','')='') then raise exception 'item'; end if;
  insert into private.fest as t(id,v,list) values(1,w,p_list) on conflict(id) do update set list=excluded.list, at=now(), v=case when t.list=excluded.list then t.v else greatest(w,t.v+1) end returning t.v into r;
  return r;
end $$;

-- 받아 가기. 로그인 안 한 사람에게 여는 문은 이것 하나뿐이다: 그 사람들에게 private 서랍을 통째로 열지 않으려고, 이 함수만 주인 권한으로 이 표 한 줄을 읽는다
create function public.fest(p_v bigint default 0) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('v',f.v,'at',(extract(epoch from f.at)*1000)::bigint,'list',case when f.v is distinct from p_v then f.list end) from private.fest f $$;
create function public.srv_fest_put(p_list jsonb) returns bigint language sql security invoker set search_path='' as $$ select private.fest_put(p_list) $$;
revoke execute on function private.fest_put(jsonb), public.fest(bigint), public.srv_fest_put(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.fest(bigint) to anon, authenticated, service_role;
grant execute on function private.fest_put(jsonb), public.srv_fest_put(jsonb) to service_role;
