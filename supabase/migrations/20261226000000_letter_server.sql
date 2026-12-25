-- 주주스 레터 편지 서버용 표 (Supabase Postgres)
-- 편지 서버(Cloudflare Worker)만 secret 키로 읽고 쓴다. 브라우저에서는 못 본다.
-- 이름, 생일, 질문, 편지 내용은 여기에 저장하지 않는다.
-- 다시 돌려도 안전하게 썼다(Supabase 대시보드 SQL Editor에 통째로 붙여넣어도 됨).

-- 하루 무료 횟수. who = 'd:<기기 해시>' | 'i:<IP 해시>' | 'all'(전체 합계)
-- 해시는 날마다 바뀌는 값이라 다음 날 같은 사람인지 알 수 없다.
create table if not exists public.letter_quota (
  day  date    not null,
  who  text    not null,
  used integer not null default 0,
  primary key (day, who)
);

-- 편지 한 통마다 한 줄. 운영 숫자(몇 통, 얼마나 걸렸나, 비용)만.
create table if not exists public.letter_log (
  id            bigint generated always as identity primary key,
  at            timestamptz not null default now(),
  day           date not null,        -- 한국 날짜
  who           text,                 -- 그날의 기기 해시
  tier          text not null,        -- quick | default | complex
  model         text,
  kind          text,                 -- 편지 종류 (life, match, today, chat ...)
  status        text not null,        -- ok | truncated | refused | error
  input_tokens  integer,
  output_tokens integer,
  first_ms      integer,              -- 첫 글자가 나오기까지
  total_ms      integer               -- 편지가 끝나기까지
);
create index if not exists letter_log_day on public.letter_log (day);

alter table public.letter_quota enable row level security;
alter table public.letter_log   enable row level security;
revoke all on public.letter_quota, public.letter_log from anon, authenticated;
grant select, insert, update, delete on public.letter_quota, public.letter_log to service_role;

-- 편지 한 통 쓰기 전에 부른다. 한도 안이면 세 군데(기기, IP, 전체)를 한꺼번에 올린다.
-- 돌려주는 값: {ok, why, used, limit}. why = device | ip | all
create or replace function public.take_letter(
  p_day date, p_dev text, p_ip text,
  p_dev_limit integer, p_ip_limit integer, p_all_limit integer
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_all integer; v_dev integer; v_ip integer;
begin
  insert into public.letter_quota (day, who) values (p_day, 'all') on conflict do nothing;
  -- 전체 합계 줄을 잠가서 동시에 온 요청이 한 줄로 서게 한다.
  select used into v_all from public.letter_quota where day = p_day and who = 'all' for update;
  select coalesce(max(used), 0) into v_dev from public.letter_quota where day = p_day and who = p_dev;
  select coalesce(max(used), 0) into v_ip  from public.letter_quota where day = p_day and who = p_ip;

  if p_all_limit > 0 and v_all >= p_all_limit then
    return jsonb_build_object('ok', false, 'why', 'all', 'used', v_dev, 'limit', p_dev_limit);
  end if;
  if v_dev >= p_dev_limit then
    return jsonb_build_object('ok', false, 'why', 'device', 'used', v_dev, 'limit', p_dev_limit);
  end if;
  if p_ip <> p_dev and v_ip >= p_ip_limit then
    return jsonb_build_object('ok', false, 'why', 'ip', 'used', v_dev, 'limit', p_dev_limit);
  end if;

  insert into public.letter_quota as q (day, who, used)
  select p_day, w, 1 from (select distinct unnest(array['all', p_dev, p_ip]) as w) s
  on conflict (day, who) do update set used = q.used + 1;

  return jsonb_build_object('ok', true, 'used', v_dev + 1, 'limit', p_dev_limit);
end;
$$;

-- 편지가 한 글자도 못 나가고 실패했을 때 횟수를 돌려준다.
create or replace function public.refund_letter(p_day date, p_dev text, p_ip text)
returns void
language sql
set search_path = ''
as $$
  update public.letter_quota set used = greatest(used - 1, 0)
  where day = p_day and who in ('all', p_dev, p_ip);
$$;

-- 여섯 시간마다 편지 서버가 부른다. 지난 횟수 줄을 지운다.
-- (무료 Supabase는 일주일 동안 요청이 뜸하면 멈추는데, 이 호출이 그걸 막아 준다.)
create or replace function public.letter_cleanup(p_day date)
returns integer
language plpgsql
set search_path = ''
as $$
declare n integer;
begin
  delete from public.letter_quota where day < p_day - 1;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.take_letter(date, text, text, integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.refund_letter(date, text, text) from public, anon, authenticated;
revoke execute on function public.letter_cleanup(date) from public, anon, authenticated;
grant execute on function public.take_letter(date, text, text, integer, integer, integer) to service_role;
grant execute on function public.refund_letter(date, text, text) to service_role;
grant execute on function public.letter_cleanup(date) to service_role;

-- 하루 요약. Supabase 대시보드 Table Editor에서 letter_daily를 열면 보인다.
-- usd는 어림값(100만 토큰당 Sonnet 입력 $2·출력 $10, Haiku 입력 $0.1·출력 $0.5).
create or replace view public.letter_daily
with (security_invoker = true) as
select
  day,
  count(*)                                        as letters,
  count(distinct who)                             as people,
  count(*) filter (where status = 'ok')           as ok,
  count(*) filter (where status = 'error')        as errors,
  count(*) filter (where tier = 'quick')          as quick,
  count(*) filter (where tier = 'default')        as chat,
  count(*) filter (where tier = 'complex')        as long_letters,
  round(avg(first_ms) filter (where status <> 'error') / 1000.0, 1) as first_sec,
  round(avg(total_ms) filter (where status <> 'error') / 1000.0, 1) as total_sec,
  coalesce(sum(input_tokens), 0)                  as input_tokens,
  coalesce(sum(output_tokens), 0)                 as output_tokens,
  round(sum(
    case when model like '%haiku%'
      then coalesce(input_tokens, 0) * 0.1 + coalesce(output_tokens, 0) * 0.5
      else coalesce(input_tokens, 0) * 2.0 + coalesce(output_tokens, 0) * 10.0
    end) / 1000000.0, 2)                          as usd
from public.letter_log
group by day
order by day desc;

revoke all on public.letter_daily from anon, authenticated;
grant select on public.letter_daily to service_role;

-- 새 함수와 표를 API가 바로 알아보게 한다.
notify pgrst, 'reload schema';
