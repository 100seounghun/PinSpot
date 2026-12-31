-- 신고 기록은 처리한 뒤 1년까지만(12-31 사용자 '응', 로그인·서버 대화). 016 다음에 넣는다. 시험 = 017_report_year.test.mjs
--  · 밤 청소(sweep)가 매일 치운다: 처리한 지 1년이 지난 신고와, 1년이 지난 운영자 처리 기록(ops_log). 아직 처리 안 한 신고는 아무리 오래돼도 안 지운다.
--  · 지금도 멈춰 둔 계정이나 가려 둔 글·댓글의 신고는 1년이 지나도 남긴다 — 신고함의 [처리한 신고]가 그것을 푸는 유일한 자리라, 지우면 풀 길이 없어진다. 풀고 나면 다음 밤에 지워진다.
-- 지금도 멈춰 두었거나 가려 둔 것인가
create function private.still_held(p_kind text,p_target uuid,p_uid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.stops where uid=p_uid) or p_kind='post' and exists(select 1 from private.posts where id=p_target and hidden_at is not null) or p_kind='comment' and exists(select 1 from private.cmts where id=p_target and hidden_at is not null) $$;
revoke execute on function private.still_held(text,uuid,uuid) from public, anon, authenticated, service_role;
create or replace function private.sweep() returns int language plpgsql security definer set search_path='' as $$
declare k int; m int; o int;
begin
  delete from private.gone where at<now()-interval '6 months'; get diagnostics k=row_count;
  delete from private.reports r where r.done_at<now()-interval '1 year' and not private.still_held(r.kind,r.target,r.target_uid); get diagnostics m=row_count;
  delete from private.ops_log l where l.at<now()-interval '1 year' and not private.still_held(l.kind,l.target,l.target_uid)
    and not exists(select 1 from private.reports r where r.kind=l.kind and r.target=l.target); get diagnostics o=row_count;   -- 남아 있는 신고의 처리 기록은 같이 남긴다
  return k+m+o;
end $$;
