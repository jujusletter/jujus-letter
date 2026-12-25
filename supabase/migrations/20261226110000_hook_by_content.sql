-- 후킹 질문 숫자를 들어온 콘텐츠별로도 나눠 센다. src = 'instagram.story.ep03_soltal' 같은 링크 이름표, 없으면 ''.
-- 다시 돌려도 안전하게 썼다.
alter table public.hook_daily add column if not exists src text not null default '';
alter table public.hook_daily drop constraint if exists hook_daily_pkey;
alter table public.hook_daily add primary key (day, item, src);

drop function if exists public.hook_hit(date, text[], text[]);
create or replace function public.hook_hit(p_day date, p_seen text[], p_clicked text[], p_src text default '')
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
  if v_src !~ '^[a-z0-9가-힣_.-]{0,130}$' then v_src := ''; end if;
  -- 하루에 이름표 300가지, 줄 3000개까지만 (아무 값이나 넣어 표를 불리지 못하게)
  if v_src <> '' and not exists (select 1 from public.hook_daily d where d.day = p_day and d.src = v_src)
     and (select count(distinct d.src) from public.hook_daily d where d.day = p_day) >= 300 then
    v_src := '';
  end if;
  insert into public.hook_daily as h (day, item, src, seen, clicked)
  select p_day, i, v_src, bool_or(s)::int, bool_or(not s)::int
  from (select unnest(p_seen) as i, true as s union all select unnest(p_clicked), false) x
  where i ~ '^[a-z][a-z0-9_]{1,31}$'
    and (exists (select 1 from public.hook_daily d where d.day = p_day and d.item = i)
         or (select count(distinct d.item) from public.hook_daily d where d.day = p_day) < 60)
    and (select count(*) from public.hook_daily d where d.day = p_day) < 3000
  group by i
  order by i
  on conflict (day, item, src) do update set seen = h.seen + excluded.seen, clicked = h.clicked + excluded.clicked;
end;
$$;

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
      from public.hook_daily group by item, src) t), '[]'::jsonb)
  end;
$$;

revoke execute on function public.hook_hit(date, text[], text[], text) from public, authenticated;
grant execute on function public.hook_hit(date, text[], text[], text) to anon, service_role;

notify pgrst, 'reload schema';
