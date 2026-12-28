-- 카카오톡 봇의 '우리 방' 기록. 생일은 저장하지 않는다. day = 태어난 날의 60갑자 번호(0~59).
create table if not exists public.bot_member (
  room text not null check (length(room) = 64),
  user_key text not null check (length(user_key) between 4 and 200),
  day smallint not null check (day between 0 and 59),
  at timestamptz not null default now(),
  primary key (room, user_key)
);
alter table public.bot_member enable row level security;
revoke all on public.bot_member from anon, authenticated;

create or replace function public.bot_put(p_room text, p_user text, p_day int) returns void
language sql security invoker set search_path = '' as $$
  insert into public.bot_member (room, user_key, day) values (p_room, p_user, p_day)
  on conflict (room, user_key) do update set day = excluded.day, at = now();
$$;
create or replace function public.bot_drop(p_room text, p_user text) returns void
language sql security invoker set search_path = '' as $$
  delete from public.bot_member where room = p_room and user_key = p_user;
$$;
create or replace function public.bot_leave(p_room text) returns void
language sql security invoker set search_path = '' as $$
  delete from public.bot_member where room = p_room;
$$;
-- 방 하나의 최근 40명. 부를 때마다 방 전체의 at을 새로 적어서, 쓰는 방은 청소에 안 걸린다.
create or replace function public.bot_room(p_room text) returns table ("user" text, day int)
language sql security invoker set search_path = '' as $$
  with touched as (update public.bot_member set at = now() where room = p_room and at < now() - interval '1 day')
  select user_key, day::int from public.bot_member where room = p_room order by at desc, user_key limit 40;
$$;
create or replace function public.bot_cleanup() returns void
language sql security invoker set search_path = '' as $$
  delete from public.bot_member where at < now() - interval '180 days';
$$;
revoke all on function public.bot_put(text, text, int), public.bot_drop(text, text), public.bot_leave(text), public.bot_room(text), public.bot_cleanup() from public, anon, authenticated;
grant select, insert, update, delete on public.bot_member to service_role;
grant execute on function public.bot_put(text, text, int), public.bot_drop(text, text), public.bot_leave(text), public.bot_room(text), public.bot_cleanup() to service_role;
