-- 운영자 숫자 더하기(1-1 저녁, 로그인·서버 대화) — 021_ck_when 다음에 넣는다. 새는지 시험 = 022_care_more.test.mjs.
--  이미 있는 자료를 세기만 한다(새로 받는 정보 없음). 사람을 알아볼 수 있는 것은 내주지 않고 합친 수만 준다.
--   did  = 회원 가운데 글을 쓴 사람 / 체크인한 사람 / 누군가를 팔로우한 사람 수
--   week = 최근 7일에 글 쓴 사람 수, 핀·모먼트 수
--   react= 다 올라간 글 가운데 남에게서 하트나 댓글을 하나라도 받은 글
--   half = 로그인만 하고 가입(약관·닉네임)을 못 끝낸 사람 수
create function private.ops_more() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  return jsonb_build_object(
    'did',jsonb_build_object('members',(select count(*) from public.profiles),
      'post',(select count(distinct uid) from private.posts where ready),
      'ck',(select count(distinct uid) from private.checkins),
      'fw',(select count(distinct uid) from private.follows)),
    'week',(select jsonb_build_object('who',count(distinct uid),'pin',count(*) filter (where kind='pin'),'moment',count(*) filter (where kind='moment')) from private.posts where ready and ts>now()-interval '7 days'),
    'react',(select jsonb_build_object('of',count(*),'n',count(*) filter (where exists(select 1 from private.likes l where l.pid=p.id and l.uid<>p.uid) or exists(select 1 from private.cmts c where c.pid=p.id and c.uid<>p.uid))) from private.posts p where p.ready),
    'half',(select count(*) from auth.users u where not exists(select 1 from public.profiles p where p.id=u.id)));
end $$;
create function public.ops_more() returns jsonb language sql stable security invoker set search_path='' as $$ select private.ops_more() $$;
revoke execute on function private.ops_more(), public.ops_more() from public, anon, authenticated;
grant execute on function private.ops_more(), public.ops_more() to authenticated;
