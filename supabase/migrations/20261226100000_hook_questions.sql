-- 일간 결과 아래 후킹 질문: 질문마다 하루에 몇 명이 보고 몇 명이 눌렀나. 사람을 알아볼 값은 없다.
-- 다시 돌려도 안전하게 썼다.
create table if not exists public.hook_daily (
  day     date    not null,          -- 한국 날짜
  item    text    not null,          -- 질문 id (hooks.js의 LIST) 또는 step_land, step_ilgan
  seen    integer not null default 0,
  clicked integer not null default 0,
  primary key (day, item)
);
alter table public.hook_daily enable row level security;
revoke all on public.hook_daily from anon, authenticated;
grant select, insert, update, delete on public.hook_daily to service_role;

-- 1씩 더하기. 아무 이름이나 넣어 표를 불리지 못하게 이름 모양과 하루 가짓수(60)를 막는다.
create or replace function public.hook_hit(p_day date, p_seen text[], p_clicked text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_day is distinct from (now() at time zone 'Asia/Seoul')::date
     or coalesce(cardinality(p_seen), 0) + coalesce(cardinality(p_clicked), 0) not between 1 and 12 then
    return;
  end if;
  insert into public.hook_daily as h (day, item, seen, clicked)
  select p_day, i, bool_or(s)::int, bool_or(not s)::int
  from (select unnest(p_seen) as i, true as s union all select unnest(p_clicked), false) x
  where i ~ '^[a-z][a-z0-9_]{1,31}$'
    and (exists (select 1 from public.hook_daily d where d.day = p_day and d.item = i)
         or (select count(*) from public.hook_daily d where d.day = p_day) < 60)
  group by i
  order by i
  on conflict (day, item) do update set seen = h.seen + excluded.seen, clicked = h.clicked + excluded.clicked;
end;
$$;

-- 순위 화면(stats.html)이 읽는 합계. 코드가 맞아야 준다. 여기 적힌 건 코드의 sha256이라 코드를 알아낼 수 없다.
create or replace function public.hook_stats(p_code text, p_day date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when encode(sha256(convert_to(coalesce(p_code, ''), 'UTF8')), 'hex')
                   = '4f69a0833d7f6ab333695ec40d719ce6cd99f034b8261a7056fd8100ea7d6372'
  then coalesce((
    select jsonb_agg(t) from (
      select item, sum(seen)::int as seen, sum(clicked)::int as clicked,
             coalesce(sum(seen) filter (where day > p_day - 7), 0)::int as seen7,
             coalesce(sum(clicked) filter (where day > p_day - 7), 0)::int as clicked7,
             min(day) as since
      from public.hook_daily group by item) t), '[]'::jsonb)
  end;
$$;

revoke execute on function public.hook_hit(date, text[], text[]) from public, authenticated;
revoke execute on function public.hook_stats(text, date) from public, authenticated;
grant execute on function public.hook_hit(date, text[], text[]) to anon, service_role;
grant execute on function public.hook_stats(text, date) to anon, service_role;

-- Supabase Table Editor에서 바로 보는 순위
create or replace view public.hook_rank
with (security_invoker = true) as
select item, sum(seen) as seen, sum(clicked) as clicked,
       round(100.0 * sum(clicked) / nullif(sum(seen), 0), 1) as click_rate
from public.hook_daily
where item not like 'step\_%'
group by item
order by click_rate desc nulls last;
revoke all on public.hook_rank from anon, authenticated;
grant select on public.hook_rank to service_role;

notify pgrst, 'reload schema';
