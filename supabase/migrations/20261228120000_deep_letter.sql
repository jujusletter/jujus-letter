-- 산 편지 아래 'AI 깊은 풀이'(12/28 영은 선택). 결제 줄에 받은 글과 받은 횟수를 더한다. 다시 돌려도 안전.
-- members_pay.sql 다음에 넣는다. Worker(worker/api.js)만 secret 키로 부른다.
alter table public.pay_order add column if not exists deep text;                          -- 받은 풀이
alter table public.pay_order add column if not exists deep_tries smallint not null default 0;
alter table public.pay_order add column if not exists deep_at timestamptz;                -- 마지막으로 쓰기 시작한 때

-- 쓰기 전에 부른다. 이미 받았으면 그 글을, 아니면 한 번을 세고 ok를 돌려준다
create or replace function public.deep_take(p_token text, p_id uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare o public.pay_order;
begin
  select * into o from public.pay_order
  where id = p_id and status = 'paid' and opened_at is not null and member_id = public.member_of(p_token) for update;
  if o.id is null then return jsonb_build_object('error', 'gone'); end if;
  if o.deep is not null then return jsonb_build_object('text', o.deep); end if;
  if o.deep_at > now() - interval '1 minute' then return jsonb_build_object('error', 'wait'); end if;
  if o.deep_tries >= 3 then return jsonb_build_object('error', 'used'); end if;
  update public.pay_order set deep_tries = deep_tries + 1, deep_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'item', o.item);
end; $$;

-- 한 글자도 못 받았을 때 횟수 돌려주기
create or replace function public.deep_undo(p_id uuid) returns void
language sql set search_path = '' as $$
  update public.pay_order set deep_tries = greatest(deep_tries - 1, 0), deep_at = null where id = p_id and deep is null;
$$;

create or replace function public.deep_save(p_token text, p_id uuid, p_text text) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.pay_order set deep = left(p_text, 6000)
  where id = p_id and status = 'paid' and deep is null and deep_tries > 0 and member_id = public.member_of(p_token);
  return found;
end; $$;

-- 열 때 받아 둔 풀이도 같이 준다
create or replace function public.order_open(p_token text, p_id uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare o public.pay_order;
begin
  update public.pay_order set opened_at = coalesce(opened_at, now())
  where id = p_id and status = 'paid' and member_id = public.member_of(p_token) returning * into o;
  if o.id is null then return jsonb_build_object('error', 'gone'); end if;
  return public.order_json(o) || jsonb_build_object('deep', o.deep);
end; $$;

-- 탈퇴할 때 풀이도 지운다
create or replace function public.member_leave(p_token text) returns jsonb
language plpgsql set search_path = '' as $$
declare v_m uuid := public.member_of(p_token);
begin
  if v_m is null then return jsonb_build_object('error', 'login'); end if;
  perform 1 from public.member where id = v_m for update;
  if exists (select 1 from public.pay_order where member_id = v_m and status in ('approving', 'refunding')) then
    return jsonb_build_object('error', 'busy');
  end if;
  delete from public.pay_order where member_id = v_m and status in ('new', 'ready', 'failed');
  update public.pay_order set person = null, person_key = '', deep = null where member_id = v_m;
  delete from public.member where id = v_m;
  return jsonb_build_object('ok', true);
end; $$;

revoke execute on function public.deep_take(text, uuid), public.deep_undo(uuid), public.deep_save(text, uuid, text) from public, anon, authenticated;
grant execute on function public.deep_take(text, uuid), public.deep_undo(uuid), public.deep_save(text, uuid, text) to service_role;

notify pgrst, 'reload schema';
