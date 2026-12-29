-- 밤 청소 예약(12-29, 로그인·서버 대화). 매일 새벽 4시 17분(서버 시계로 19:17)에 서버 함수 night를 부른다. 진짜 서버에만 있는 기능이라 시험 파일은 없다.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('pinspot-night','17 19 * * *',$$select net.http_post(url:='https://gvdhlsuhnvwgbrirgodw.supabase.co/functions/v1/night',headers:=jsonb_build_object('Content-Type','application/json','x-key',(select val from private.keys where name='night')),body:='{}'::jsonb,timeout_milliseconds:=30000)$$);
