-- 회원 표(12-28, 로그인·서버 대화). 원칙: 처음엔 아무에게도 안 보이고, 필요한 것만 연다.
--  · 표를 직접 고칠 수 있는 사람은 없다 — 가입·고치기·탈퇴는 아래 함수로만(규칙을 서버가 검사).
--  · 실제 일을 하는 함수는 밖에서 부를 수 없는 private에 두고, public에는 넘겨주는 얇은 함수만 둔다.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- 앞으로 만드는 표·함수도 저절로 열리지 않게
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- 닉네임: 한글(완성된 글자)·영어·숫자 2~20자, 띄어쓰기·특수기호·이모지 없음, 운영자로 헷갈릴 말 없음
create function private.nick_bad(p text) returns boolean language sql immutable set search_path='' as $$
  select p is null or p !~ '^[0-9A-Za-z\uAC00-\uD7A3]{2,20}$' or p ~* '(핀스팟|pinspot|운영자|관리자|admin)' $$;
-- 이름: 실명이든 활동명이든 1~20자. 글자·숫자·가운데 띄어쓰기와 . - ' · 만
create function private.name_bad(p text) returns boolean language sql immutable set search_path='' as $$
  select p is null or char_length(p) not between 1 and 20 or p <> btrim(p) or p !~ '^[[:alnum:] .''·-]+$' or p !~ '[[:alnum:]]'
      or replace(p,' ','') ~* '(핀스팟|pinspot|운영자|관리자)' $$;

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  nick text not null check (not private.nick_bad(nick)),
  nick_key text generated always as (lower(nick)) stored unique,   -- Minji와 minji는 같은 닉네임
  name text not null check (not private.name_bad(name)),
  bio text not null default '' check (char_length(bio)<=80),
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
create policy "내 것만 본다" on public.profiles for select to authenticated using ((select auth.uid())=id);

-- 동의 기록: 누가, 무엇에, 어느 판에, 언제. 밖에서는 아예 못 본다
create table private.consents(
  uid uuid not null references auth.users(id) on delete cascade,
  item text not null check (item in ('age','terms','privacy','location')),
  ver text not null check (ver ~ '^[0-9.-]{1,20}$'),
  agreed_at timestamptz not null default now(),
  primary key(uid,item,ver)
);
alter table private.consents enable row level security;

create function private.nick_state(p_nick text) returns text language plpgsql stable security definer set search_path='' as $$
declare n text := normalize(btrim(p_nick),NFC);
begin
  if auth.uid() is null then raise exception 'login'; end if;
  if private.nick_bad(n) then return 'bad'; end if;
  if exists(select 1 from public.profiles where nick_key=lower(n) and id<>auth.uid()) then return 'taken'; end if;
  return 'ok';
end $$;

create function private.sign_up(p_nick text, p_name text, p_agreed text[], p_ver text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); n text := normalize(btrim(p_nick),NFC); m text := normalize(btrim(p_name),NFC);
begin
  if u is null then raise exception 'login'; end if;
  if exists(select 1 from public.profiles where id=u) then return 'exists'; end if;
  if not (coalesce(p_agreed,'{}') @> array['age','terms','privacy','location']) then return 'agree'; end if;
  if private.nick_bad(n) then return 'bad'; end if;
  if private.name_bad(m) then return 'badname'; end if;
  begin insert into public.profiles(id,nick,name) values(u,n,m);
  exception when unique_violation then return 'taken'; end;
  insert into private.consents(uid,item,ver) select u,x,p_ver from unnest(array['age','terms','privacy','location']) x;
  return 'ok';
end $$;

create function private.save_profile(p_nick text, p_name text, p_bio text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); n text := normalize(btrim(p_nick),NFC); m text := normalize(btrim(p_name),NFC);
begin
  if u is null then raise exception 'login'; end if;
  if private.nick_bad(n) then return 'bad'; end if;
  if private.name_bad(m) then return 'badname'; end if;
  begin update public.profiles set nick=n, name=m, bio=left(btrim(coalesce(p_bio,'')),80), updated_at=now() where id=u;
  exception when unique_violation then return 'taken'; end;
  return case when found then 'ok' else 'none' end;
end $$;

-- 탈퇴: 로그인 계정을 지우면 딸린 표도 같이 지워진다
create function private.delete_me() returns void language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'login'; end if; delete from auth.users where id=auth.uid(); end $$;

create function public.nick_state(p_nick text) returns text language sql stable security invoker set search_path='' as $$ select private.nick_state(p_nick) $$;
create function public.sign_up(p_nick text, p_name text, p_agreed text[], p_ver text) returns text language sql security invoker set search_path='' as $$ select private.sign_up(p_nick,p_name,p_agreed,p_ver) $$;
create function public.save_profile(p_nick text, p_name text, p_bio text) returns text language sql security invoker set search_path='' as $$ select private.save_profile(p_nick,p_name,p_bio) $$;
create function public.delete_me() returns void language sql security invoker set search_path='' as $$ select private.delete_me() $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.nick_state(text), public.sign_up(text,text,text[],text), public.save_profile(text,text,text), public.delete_me() from public, anon;
grant execute on function private.nick_state(text), private.sign_up(text,text,text[],text), private.save_profile(text,text,text), private.delete_me() to authenticated;
grant execute on function public.nick_state(text), public.sign_up(text,text,text[],text), public.save_profile(text,text,text), public.delete_me() to authenticated;
