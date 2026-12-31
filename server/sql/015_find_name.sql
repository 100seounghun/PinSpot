-- 사람 찾기에 이름도(12-31 20:35 사용자 '이름으로도 찾게', 코드 수정 대화). 014 다음에 넣는다. 새는지 시험 = 015_find_name.test.mjs
--  닉네임이 같음 → 이름이 같음 → 닉네임이 그 글자로 시작 → 이름이 시작 → 들어 있음. 30명까지(예전 8명).
--  이름은 프로필에 들어가면 로그인한 회원 누구나 보던 것이라(person()) 새로 드러나는 것은 없다. 차단한 사이·멈춘 계정은 예전처럼 안 나온다.
create or replace function private.find_people(p_q text) returns jsonb language sql stable security definer set search_path='' as $$
  with q as (select lower(regexp_replace(normalize(coalesce(p_q,''),NFC),'[^0-9A-Za-z\uAC00-\uD7A3]','','g')) t),
  o as (select p.id,p.nick,p.name,p.nick_key k,lower(regexp_replace(normalize(p.name,NFC),'[^0-9A-Za-z\uAC00-\uD7A3]','','g')) n from public.profiles p)
  select coalesce(jsonb_agg(jsonb_build_object('uid',x.id,'nick',x.nick,'name',x.name) order by x.r,x.nick),'[]') from (select o.id,o.nick,o.name,case when o.k=q.t then 0 when o.n=q.t then 1 when starts_with(o.k,q.t) then 2 when starts_with(o.n,q.t) then 3 else 4 end r from q,o
    where private.is_member(auth.uid()) and char_length(q.t) between 1 and 20 and (strpos(o.k,q.t)>0 or strpos(o.n,q.t)>0) and o.id<>auth.uid() and not private.is_blocked(auth.uid(),o.id) order by 4,2 limit 30) x $$;
