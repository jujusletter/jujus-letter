-- 후킹 질문 숫자를 들어온 콘텐츠별로도 나눠 센다. src = 'instagram.story.ep03_soltal' 같은 링크 이름표, 없으면 ''.
-- 기존 표·함수는 건드리지 않고 더하기만 한다(hook_daily = 질문별 합계 그대로, hook_src_daily = 콘텐츠별). 다시 돌려도 안전.
create table if not exists public.hook_src_daily (
  day date not null,
  item text not null,
  src text not null default '',
  seen integer not null default 0,
  clicked integer not null default 0,
  primary key (day, item, src)
);
alter table public.hook_src_daily enable row level security;
revoke all on public.hook_src_daily from anon, authenticated;
grant select, insert, update on public.hook_src_daily to service_role;

-- 이름표까지 받는 hook_hit (인자 4개). 합계는 예전 함수(인자 3개)가 그대로 센다.
create or replace function public.hook_hit(p_day date, p_seen text[], p_clicked text[], p_src text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_src text := coalesce(p_src, '');
begin
  if p_day is distinct from (now() at time zone 'Asia/Seoul')::date
     or coalesce(cardinality(p_seen), 0) + coalesce(cardinality(p_clicked), 0) not between 1 and 12 then
    return;
  end if;
  perform public.hook_hit(p_day, p_seen, p_clicked);
  if v_src !~ '^[a-z0-9가-힣_.-]{0,130}$' then v_src := ''; end if;
  -- 하루에 이름표 300가지, 줄 3000개까지만 (아무 값이나 넣어 표를 불리지 못하게)
  if v_src <> '' and not exists (select 1 from public.hook_src_daily d where d.day = p_day and d.src = v_src)
     and (select count(distinct d.src) from public.hook_src_daily d where d.day = p_day) >= 300 then
    v_src := '';
  end if;
  insert into public.hook_src_daily as h (day, item, src, seen, clicked)
  select p_day, i, v_src, bool_or(s)::int, bool_or(not s)::int
  from (select unnest(p_seen) as i, true as s union all select unnest(p_clicked), false) x
  where exists (select 1 from public.hook_daily d where d.day = p_day and d.item = i)
    and (select count(*) from public.hook_src_daily d where d.day = p_day) < 3000
  group by i
  order by i
  on conflict (day, item, src) do update set seen = h.seen + excluded.seen, clicked = h.clicked + excluded.clicked;
end;
$$;

-- 순위 화면용: 질문·이름표별 합계. 이름표 표가 생기기 전에 쌓인 숫자는 이름표 ''로 같이 나온다.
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
      select item, src, sum(seen)::int as seen, sum(clicked)::int as clicked,
             coalesce(sum(seen) filter (where day > p_day - 7), 0)::int as seen7,
             coalesce(sum(clicked) filter (where day > p_day - 7), 0)::int as clicked7
      from (
        select day, item, src, seen, clicked from public.hook_src_daily
        union all
        select d.day, d.item, '', greatest(d.seen - coalesce(s.seen, 0), 0), greatest(d.clicked - coalesce(s.clicked, 0), 0)
        from public.hook_daily d
        left join (select day, item, sum(seen) as seen, sum(clicked) as clicked from public.hook_src_daily group by day, item) s
          on s.day = d.day and s.item = d.item
        where d.seen > coalesce(s.seen, 0) or d.clicked > coalesce(s.clicked, 0)
      ) u group by item, src) t), '[]'::jsonb)
  end;
$$;

revoke execute on function public.hook_hit(date, text[], text[], text) from public, authenticated;
grant execute on function public.hook_hit(date, text[], text[], text) to anon, service_role;

notify pgrst, 'reload schema';
