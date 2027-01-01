-- 초대 링크로만 가입(1-1, 로그인·서버 대화) — 018 다음에 넣는다. 새는지 시험 = 019_invite.test.mjs
--  · 문(private.gate에 줄이 있으면 켜짐)이 켜져 있으면 쓸 수 있는 초대 코드가 있어야 가입된다. 꺼져 있으면 예전처럼 누구나(코드가 있으면 센다).
--  · 이 파일은 문을 '꺼진 채'로 만든다(앞의 시험들이 그대로 돌게). 서버에서는 운영자가 설정 › 운영자 › 초대에서 켠다.
--  · 이미 가입한 사람은 문과 상관없다. 탈퇴했다가 다시 오려면 초대가 다시 필요하다. 쓴 자리는 탈퇴해도 돌아오지 않는다.
--  · 초대 만들기·목록·끝내기·문 켜고 끄기는 운영자만. 코드가 맞는지 묻는 것은 로그인한 사람만(로그인 안 한 사람이 부를 수 있는 것은 여전히 fest 하나).
create table private.gate(is_on boolean primary key default true check(is_on));   -- 줄이 있으면 켜짐, 없으면 꺼짐(백업을 되살릴 때 부딪치지 않게)
create table private.invites(code text primary key, made_by uuid, made_at timestamptz not null default now(), max int not null check(max between 1 and 500), used int not null default 0, ends_at timestamptz, memo text not null default '' check(char_length(memo)<=40));
create table private.invite_uses(uid uuid primary key references public.profiles(id) on delete cascade, code text not null references private.invites(code) on delete cascade, at timestamptz not null default now());
alter table private.gate enable row level security; alter table private.invites enable row level security; alter table private.invite_uses enable row level security;
revoke all on private.gate, private.invites, private.invite_uses from public, anon, authenticated;

create function private.inv_key(p text) returns text language sql immutable set search_path='' as $$ select upper(regexp_replace(coalesce(p,''),'[^0-9A-Za-z]','','g')) $$;
-- open = 문이 열려 있음 / ok = 쓸 수 있는 초대 / none = 없는 코드 / old = 끝난 초대 / full = 자리가 다 참
create function private.inv_check(p_code text) returns text language sql stable security definer set search_path='' as $$
  select case when not exists(select 1 from private.gate) then 'open' when i.code is null then 'none' when i.ends_at is not null and i.ends_at<=now() then 'old' when i.used>=i.max then 'full' else 'ok' end
  from (select 1) z left join private.invites i on i.code=private.inv_key(p_code) $$;
create function private.invite_state(p_code text) returns text language plpgsql stable security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; return private.inv_check(p_code); end $$;

-- 가입: 문이 켜져 있으면 초대부터 본다. 닉네임이 겹치는 등으로 가입이 안 되면 자리는 줄지 않는다.
create function private.sign_up(p_nick text, p_name text, p_agreed text[], p_ver text, p_inv text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); c text := private.inv_key(p_inv); r text; has boolean;
begin
  if u is null then raise exception 'login'; end if;
  if exists(select 1 from public.profiles where id=u) then return 'exists'; end if;
  perform 1 from private.invites where code=c for update;   -- 같은 코드로 둘이 동시에 들어와도 자리 수를 넘지 않게
  if exists(select 1 from private.gate) and private.inv_check(c)<>'ok' then return 'invite'; end if;
  r := private.sign_up(p_nick,p_name,p_agreed,p_ver);
  if r='ok' then
    select exists(select 1 from private.invites i where i.code=c and (i.ends_at is null or i.ends_at>now()) and i.used<i.max) into has;
    if has then update private.invites set used=used+1 where code=c; insert into private.invite_uses(uid,code) values(u,c); end if;
  end if;
  return r;
end $$;
create or replace function public.sign_up(p_nick text, p_name text, p_agreed text[], p_ver text) returns text language sql security invoker set search_path='' as $$ select private.sign_up(p_nick,p_name,p_agreed,p_ver,null) $$;
create function public.sign_up(p_nick text, p_name text, p_agreed text[], p_ver text, p_inv text) returns text language sql security invoker set search_path='' as $$ select private.sign_up(p_nick,p_name,p_agreed,p_ver,p_inv) $$;
create function public.invite_state(p_code text) returns text language sql stable security invoker set search_path='' as $$ select private.invite_state(p_code) $$;

-- 운영자
create function private.inv_make(p_max int, p_memo text, p_days int) returns text language plpgsql security definer set search_path='' as $$
declare c text;
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  if p_max is null or p_max not between 1 and 500 or coalesce(p_days,1) not between 1 and 365 or char_length(coalesce(p_memo,''))>40 then return null; end if;
  if (select count(*) from private.invites where made_at>now()-interval '1 day')>=100 then return null; end if;
  c := upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into private.invites(code,made_by,max,ends_at,memo) values(c,auth.uid(),p_max,case when p_days is null then null else now()+make_interval(days=>p_days) end,btrim(coalesce(p_memo,'')));
  return c;
end $$;
create function private.inv_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  return jsonb_build_object('only',exists(select 1 from private.gate),'list',(select coalesce(jsonb_agg(jsonb_build_object('code',i.code,'memo',i.memo,'max',i.max,'used',i.used,'at',i.made_at,'ends',i.ends_at,'over',i.ends_at is not null and i.ends_at<=now(),
    'who',(select coalesce(jsonb_agg(p.nick order by x.at),'[]') from private.invite_uses x join public.profiles p on p.id=x.uid where x.code=i.code)) order by i.made_at desc),'[]') from private.invites i));
end $$;
create function private.inv_end(p_code text) returns text language plpgsql security definer set search_path='' as $$
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  update private.invites set ends_at=now() where code=private.inv_key(p_code) and (ends_at is null or ends_at>now());
  return case when found then 'ok' else 'none' end;
end $$;
create function private.gate_set(p_on boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not private.is_staff(auth.uid()) then raise exception 'staff'; end if;
  if coalesce(p_on,false) then insert into private.gate default values on conflict do nothing; else delete from private.gate; end if; return coalesce(p_on,false);
end $$;
create function public.inv_make(p_max int, p_memo text, p_days int) returns text language sql security invoker set search_path='' as $$ select private.inv_make(p_max,p_memo,p_days) $$;
create function public.inv_list() returns jsonb language sql stable security invoker set search_path='' as $$ select private.inv_list() $$;
create function public.inv_end(p_code text) returns text language sql security invoker set search_path='' as $$ select private.inv_end(p_code) $$;
create function public.gate_set(p_on boolean) returns boolean language sql security invoker set search_path='' as $$ select private.gate_set(p_on) $$;

revoke execute on function private.inv_key(text), private.inv_check(text), private.invite_state(text), private.sign_up(text,text,text[],text,text), private.inv_make(int,text,int), private.inv_list(), private.inv_end(text), private.gate_set(boolean),
  public.sign_up(text,text,text[],text,text), public.invite_state(text), public.inv_make(int,text,int), public.inv_list(), public.inv_end(text), public.gate_set(boolean) from public, anon, authenticated;
revoke execute on function private.sign_up(text,text,text[],text) from public, anon, authenticated;   -- 예전 가입 길은 새 길을 거쳐서만
grant execute on function private.invite_state(text), private.sign_up(text,text,text[],text,text), private.inv_make(int,text,int), private.inv_list(), private.inv_end(text), private.gate_set(boolean),
  public.sign_up(text,text,text[],text,text), public.invite_state(text), public.inv_make(int,text,int), public.inv_list(), public.inv_end(text), public.gate_set(boolean) to authenticated;

-- 백업(009)에 새 표 셋을 맨 뒤에 더한다. backup.mjs의 TABLES와 차례가 같아야 한다
do $do$ declare d text := pg_get_functiondef('private.dump_all()'::regprocedure); m text := $m$) as d$m$; begin
  if position(m in d)=0 or position('private.invites' in d)>0 then raise exception 'dump_all'; end if;
  execute replace(d,m,$m$,'private.gate',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.gate x),'private.invites',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.invites x),'private.invite_uses',(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from private.invite_uses x)$m$||m); end $do$;
