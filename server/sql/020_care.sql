-- 돌보기(1-1, 로그인·서버 대화) — 019 다음에 넣는다. 새는지 시험 = 020_care.test.mjs. 네 가지:
--  ① 나쁜 말 거르기: 글·댓글·닉네임·이름·소개에 private.badwords의 낱말이 들어 있으면 서버가 받지 않는다(표에 걸어 둔 문지기라 어느 길로 넣어도 막힌다).
--     띄어쓰기·기호를 빼고 견준다. 사진 속 글자와 메시지(두 사람만 보는 것)는 거르지 않는다 — 그쪽은 신고로.
--  ② 고장 기록: 앱에서 난 오류를 같은 것끼리 모아 센다. 로그인한 사람 것만, 한 사람 하루 30번까지. 30일 지나면 밤 청소가 지운다. 운영자만 본다.
--  ③ 다시 여는 사람 세기: 회원이 앱을 연 '날짜'만 하루 한 줄(어디 있었는지·몇 번 열었는지는 안 남긴다). 180일 지나면 지운다. 운영자는 합친 숫자만 본다.
--  ④ 새 약관 다시 동의: 동의한 판을 my_state가 알려 주고, agree_again으로 새 판에 동의한다.
create table private.badwords(word text primary key check(word=lower(word) and char_length(word) between 1 and 20));
create table private.errs(key text primary key, msg text not null, src text not null default '', ver text not null default '', ua text not null default '', n int not null default 1, first_at timestamptz not null default now(), last_at timestamptz not null default now());
create table private.err_quota(uid uuid not null, day date not null, n int not null default 1, primary key(uid,day));
create table private.seen(uid uuid not null references public.profiles(id) on delete cascade, day date not null, primary key(uid,day));
alter table private.badwords enable row level security; alter table private.errs enable row level security; alter table private.err_quota enable row level security; alter table private.seen enable row level security;
revoke all on private.badwords, private.errs, private.err_quota, private.seen from public, anon, authenticated;

-- ① 나쁜 말
insert into private.badwords(word) values ('씨발'),('시발'),('씨팔'),('씨바'),('씹새'),('씹년'),('씹놈'),('좆'),('병신'),('개새끼'),('개새기'),('개색기'),('개년'),('창녀'),('걸레년'),('니애미'),('느금마'),('엠창'),('짱깨'),('쪽바리'),('깜둥이'),('한남충'),('김치녀'),('조건만남'),('섹파'),('fuck'),('nigger');
create function private.bw_key(p text) returns text language sql immutable set search_path='' as $$ select lower(regexp_replace(normalize(coalesce(p,''),NFC),'[^0-9A-Za-z가-힣]','','g')) $$;
create function private.bad_text(p text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p,'')<>'' and exists(select 1 from private.badwords w where position(w.word in private.bw_key(p))>0) $$;
create function private.bw_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='posts' then
    if (tg_op='INSERT' or new.txt is distinct from old.txt) and private.bad_text(new.txt) then raise exception 'badword' using errcode='P0001'; end if;
  elsif tg_table_name='cmts' then
    if (tg_op='INSERT' or new.txt is distinct from old.txt) and private.bad_text(new.txt) then raise exception 'badword' using errcode='P0001'; end if;
  elsif tg_table_name='profiles' then
    if (tg_op='INSERT' or new.nick is distinct from old.nick or new.name is distinct from old.name or new.bio is distinct from old.bio) and private.bad_text(new.nick||' / '||coalesce(new.name,'')||' / '||coalesce(new.bio,'')) then raise exception 'badword' using errcode='P0001'; end if;
  end if;
  return new;
end $$;
create trigger bw_guard before insert or update on private.posts for each row execute function private.bw_guard();
create trigger bw_guard before insert or update on private.cmts for each row execute function private.bw_guard();
create trigger bw_guard before insert or update on public.profiles for each row execute function private.bw_guard();
create function private.badwords() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; return (select coalesce(jsonb_agg(word order by word),'[]') from private.badwords); end $$;
create function public.badwords() returns jsonb language sql stable security invoker set search_path='' as $$ select private.badwords() $$;

-- ② 고장 기록
create function private.err_add(p_msg text, p_src text, p_ver text, p_ua text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); d date := (now() at time zone 'Asia/Seoul')::date; m text := left(btrim(coalesce(p_msg,'')),300); s text := left(btrim(coalesce(p_src,'')),120); v text := left(btrim(coalesce(p_ver,'')),20); q int;
begin
  if u is null then raise exception 'login'; end if;
  if m='' or not exists(select 1 from public.profiles where id=u) then return 'none'; end if;
  insert into private.err_quota(uid,day) values(u,d) on conflict(uid,day) do update set n=private.err_quota.n+1 returning n into q;
  if q>30 then return 'many'; end if;
  insert into private.errs(key,msg,src,ver,ua) values(md5(m||'|'||s||'|'||v),m,s,v,left(btrim(coalesce(p_ua,'')),160))
    on conflict(key) do update set n=private.errs.n+1, last_at=now(), ua=excluded.ua;
  return 'ok';
end $$;
create function public.err_add(p_msg text, p_src text, p_ver text, p_ua text) returns text language sql security invoker set search_path='' as $$ select private.err_add(p_msg,p_src,p_ver,p_ua) $$;

-- ③ 연 날짜
create function private.hello() returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'login'; end if;
  if not private.is_member(u) then return 'none'; end if;
  insert into private.seen(uid,day) values(u,(now() at time zone 'Asia/Seoul')::date) on conflict do nothing;
  return 'ok';
end $$;
create function public.hello() returns text language sql security invoker set search_path='' as $$ select private.hello() $$;

-- 운영자가 보는 숫자와 고장(사람을 알아볼 수 있는 것은 내주지 않는다)
create function private.ops_care() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  return jsonb_build_object(
    'members',(select count(*) from public.profiles),
    'days',(select jsonb_agg(jsonb_build_object('d',g.d,'open',(select count(*) from private.seen s where s.day=g.d),'join',(select count(*) from public.profiles p where (p.created_at at time zone 'Asia/Seoul')::date=g.d),
        'posts',(select count(*) from private.posts p where p.ready and (p.ts at time zone 'Asia/Seoul')::date=g.d)) order by g.d desc) from (select (t-i)::date d from generate_series(0,13) i) g),
    -- 다음 날 다시 연 사람: 가입한 지 하루가 지난 사람 가운데 가입 다음 날 연 사람
    'next',(select jsonb_build_object('of',count(*),'n',count(*) filter (where exists(select 1 from private.seen s where s.uid=p.id and s.day=(p.created_at at time zone 'Asia/Seoul')::date+1))) from public.profiles p where (p.created_at at time zone 'Asia/Seoul')::date<t),
    -- 한 주 뒤에도 여는 사람: 가입한 지 7일이 지난 사람 가운데 최근 7일 안에 연 사람
    'week',(select jsonb_build_object('of',count(*),'n',count(*) filter (where exists(select 1 from private.seen s where s.uid=p.id and s.day>t-7))) from public.profiles p where (p.created_at at time zone 'Asia/Seoul')::date<=t-7),
    'errs',(select coalesce(jsonb_agg(jsonb_build_object('msg',e.msg,'src',e.src,'ver',e.ver,'ua',e.ua,'n',e.n,'first',e.first_at,'last',e.last_at) order by e.last_at desc),'[]') from (select * from private.errs order by last_at desc limit 40) e),
    'err_new',(select count(*) from private.errs where last_at>now()-interval '1 day'));
end $$;
create function public.ops_care() returns jsonb language sql stable security invoker set search_path='' as $$ select private.ops_care() $$;

-- ④ 새 약관 다시 동의
create function private.agree_again(p_agreed text[], p_ver text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'login'; end if;
  if not exists(select 1 from public.profiles where id=u) then return 'none'; end if;
  if not (coalesce(p_agreed,'{}') @> array['age','terms','privacy','location']) or coalesce(p_ver,'') !~ '^[0-9.-]{1,20}$' then return 'agree'; end if;
  insert into private.consents(uid,item,ver) select u,x,p_ver from unnest(array['age','terms','privacy','location']) x on conflict do nothing;
  return 'ok';
end $$;
create function public.agree_again(p_agreed text[], p_ver text) returns text language sql security invoker set search_path='' as $$ select private.agree_again(p_agreed,p_ver) $$;
-- my_state에 내가 동의한 가장 새 판을 더한다(지금 서버에 있는 글에서 한 칸만 끼운다)
do $do$ declare d text := pg_get_functiondef('private.my_state()'::regprocedure); m text := $m$'staff',private.is_staff(auth.uid())$m$; begin
  if position(m in d)=0 or position($m$'ver',$m$ in d)>0 then raise exception 'my_state'; end if;
  execute replace(d,m,$m$'ver',(select max(c.ver) from private.consents c where c.uid=auth.uid()),$m$||m); end $do$;

-- 밤 청소에 오래된 고장 기록과 연 날짜 지우기를 더한다
create function private.sweep_care() returns int language plpgsql security definer set search_path='' as $$
declare a int; b int; c int;
begin
  delete from private.errs where last_at<now()-interval '30 days'; get diagnostics a=row_count;
  delete from private.err_quota where day<(now() at time zone 'Asia/Seoul')::date-2; get diagnostics b=row_count;
  delete from private.seen where day<(now() at time zone 'Asia/Seoul')::date-180; get diagnostics c=row_count;
  return a+b+c;
end $$;
do $do$ declare d text := pg_get_functiondef('private.sweep()'::regprocedure); e text; begin
  e := regexp_replace(d,'return ([^;]+);(\s*end)','return (\1)+private.sweep_care();\2');   -- 017을 안 넣은 곳(옛 시험)에서도 되게 글자를 고정하지 않는다
  if e=d or position('sweep_care' in d)>0 then raise exception 'sweep'; end if;
  execute e; end $do$;

revoke execute on function private.bw_key(text), private.bad_text(text), private.bw_guard(), private.badwords(), private.err_add(text,text,text,text), private.hello(), private.ops_care(), private.agree_again(text[],text), private.sweep_care(),
  public.badwords(), public.err_add(text,text,text,text), public.hello(), public.ops_care(), public.agree_again(text[],text) from public, anon, authenticated;
grant execute on function private.badwords(), private.err_add(text,text,text,text), private.hello(), private.ops_care(), private.agree_again(text[],text),
  public.badwords(), public.err_add(text,text,text,text), public.hello(), public.ops_care(), public.agree_again(text[],text) to authenticated;

-- 백업(009)에 연 날짜 표를 더한다(고장 기록·나쁜 말 표는 언제든 다시 생기는 것이라 일부러 뺀다)
do $do$ declare d text := pg_get_functiondef('private.dump_all()'::regprocedure); m text := $m$) as d$m$; begin
  if position(m in d)=0 or position('private.seen' in d)>0 then raise exception 'dump_all'; end if;
  execute replace(d,m,$m$,'private.seen',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.seen x)$m$||m); end $do$;
