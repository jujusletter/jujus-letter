-- 로그인(카카오·네이버), 내 정보 저장, 결제 기록. 기존 표는 건드리지 않고 더하기만 한다. 다시 돌려도 안전.
-- Cloudflare Worker(worker/api.js)만 secret 키로 부른다. 브라우저(anon)는 표도 함수도 못 쓴다.
-- 접속 표시(쿠키) 값은 그대로 저장하지 않고 sha256만 저장한다.

create table if not exists public.member (
  id         uuid primary key default gen_random_uuid(),
  provider   text not null check (provider in ('kakao', 'naver')),
  uid        text not null,                      -- 카카오·네이버가 우리 앱에만 주는 회원 번호
  nick       text not null default '',
  tester     boolean not null default false,     -- 테스트 결제를 볼 수 있는 사람 (우리만)
  agreed_at  timestamptz not null default now(), -- 약관·개인정보·만 14세 이상 동의
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now(),
  unique (provider, uid)
);
create table if not exists public.member_session (
  token_hash text primary key,
  member_id  uuid not null references public.member (id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists member_session_member on public.member_session (member_id);

-- 저장한 사람(나, 친구). 한 사람당 10명까지
create table if not exists public.member_person (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.member (id) on delete cascade,
  info       jsonb not null,                     -- {name, birth, cal, late, time, gender, char}
  created_at timestamptz not null default now()
);
create index if not exists member_person_member on public.member_person (member_id);

-- 결제. 전자상거래법 때문에 탈퇴해도 결제 기록은 5년 남긴다(그때 member_id와 person은 지운다)
create table if not exists public.pay_order (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid references public.member (id) on delete set null,
  buyer       uuid not null,                     -- 결제사에 보낸 회원 번호(무작위 값). 승인 때 같은 값이 필요
  item        text not null,
  item_name   text not null,
  amount      integer not null check (amount > 0),
  person      jsonb,                             -- 편지를 쓸 사람. 저장 목록에서 지워도 산 편지는 열리게 복사
  person_key  text not null default '',          -- 같은 편지를 두 번 사는 것 막기
  test        boolean not null default false,
  status      text not null default 'new'
              check (status in ('new', 'ready', 'approving', 'paid', 'refunding', 'canceled', 'failed')),
  tid         text,
  aid         text,
  method      text,
  agreed_at   timestamptz not null default now(), -- '연 뒤에는 단순 변심 환불 불가' 동의
  created_at  timestamptz not null default now(),
  changed_at  timestamptz not null default now(),
  paid_at     timestamptz,
  opened_at   timestamptz,
  canceled_at timestamptz
);
create index if not exists pay_order_member on public.pay_order (member_id, created_at desc);

alter table public.member         enable row level security;
alter table public.member_session enable row level security;
alter table public.member_person  enable row level security;
alter table public.pay_order      enable row level security;
revoke all on public.member, public.member_session, public.member_person, public.pay_order from anon, authenticated;
grant select, insert, update, delete on public.member, public.member_session, public.member_person, public.pay_order to service_role;

create or replace function public.member_of(p_token text) returns uuid
language sql stable set search_path = '' as $$
  select member_id from public.member_session where token_hash = p_token and expires_at > now();
$$;

create or replace function public.member_login(p_provider text, p_uid text, p_nick text, p_token text, p_days integer)
returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.member as m (provider, uid, nick) values (p_provider, p_uid, left(coalesce(p_nick, ''), 40))
  on conflict (provider, uid) do update set nick = excluded.nick, seen_at = now()
  returning m.id into v_id;
  insert into public.member_session (token_hash, member_id, expires_at) values (p_token, v_id, now() + make_interval(days => p_days));
  return v_id;
end; $$;

create or replace function public.order_json(o public.pay_order) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'item', o.item, 'item_name', o.item_name, 'amount', o.amount, 'person', o.person,
    'status', o.status, 'test', o.test, 'method', o.method, 'paid_at', o.paid_at, 'opened_at', o.opened_at, 'canceled_at', o.canceled_at,
    'refundable', o.status = 'paid' and o.opened_at is null and o.paid_at > now() - interval '7 days');
$$;

create or replace function public.member_me(p_token text) returns jsonb
language plpgsql stable set search_path = '' as $$
declare v_id uuid := public.member_of(p_token);
begin
  if v_id is null then return jsonb_build_object('member', null); end if;
  return jsonb_build_object(
    'member', (select jsonb_build_object('nick', nick, 'provider', provider, 'tester', tester) from public.member where id = v_id),
    'people', coalesce((select jsonb_agg(info || jsonb_build_object('id', id) order by created_at, id) from public.member_person where member_id = v_id), '[]'::jsonb),
    'orders', coalesce((select jsonb_agg(public.order_json(o) order by o.created_at desc) from public.pay_order o
                        where o.member_id = v_id and o.status in ('approving', 'paid', 'refunding', 'canceled')), '[]'::jsonb));
end; $$;

-- p_id가 있으면 고치기, 없으면 더하기. 같은 사람(이름·생일·달력)이 이미 있으면 그 줄을 고친다
create or replace function public.person_save(p_token text, p_id uuid, p_info jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare v_m uuid := public.member_of(p_token); v_id uuid := p_id;
begin
  if v_m is null then return jsonb_build_object('error', 'login'); end if;
  perform 1 from public.member where id = v_m for update;
  if v_id is null then
    select id into v_id from public.member_person where member_id = v_m
      and info ->> 'name' = p_info ->> 'name' and info ->> 'birth' = p_info ->> 'birth' and info ->> 'cal' = p_info ->> 'cal' limit 1;
    -- 일간 찾기에서 저장하면 성별·시간이 비어 있다. 전에 적어 둔 값을 지우지 않는다
    if v_id is not null then
      update public.member_person set info = info || jsonb_strip_nulls(p_info) where id = v_id;
      return jsonb_build_object('id', v_id);
    end if;
    if (select count(*) from public.member_person where member_id = v_m) >= 10 then return jsonb_build_object('error', 'full'); end if;
    insert into public.member_person (member_id, info) values (v_m, p_info) returning id into v_id;
  else
    update public.member_person set info = p_info where id = v_id and member_id = v_m;
    if not found then return jsonb_build_object('error', 'gone'); end if;
  end if;
  return jsonb_build_object('id', v_id);
end; $$;

create or replace function public.person_delete(p_token text, p_id uuid) returns void
language sql set search_path = '' as $$
  delete from public.member_person where id = p_id and member_id = public.member_of(p_token);
$$;

create or replace function public.member_logout(p_token text) returns void
language sql set search_path = '' as $$ delete from public.member_session where token_hash = p_token; $$;

-- 탈퇴: 저장한 정보·로그인은 바로 지우고, 결제 기록에서는 누구 것인지와 생일을 지운다.
-- 결제·환불이 처리되는 중이면 끝난 뒤에 탈퇴하게 한다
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
  update public.pay_order set person = null, person_key = '' where member_id = v_m;
  delete from public.member where id = v_m;
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.order_new(p_token text, p_item text, p_item_name text, p_amount integer, p_person uuid, p_test boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare v_m uuid := public.member_of(p_token); v_info jsonb; v_key text; v_id uuid; v_tester boolean;
begin
  if v_m is null then return jsonb_build_object('error', 'login'); end if;
  select tester into v_tester from public.member where id = v_m for update;
  if p_test and not v_tester then return jsonb_build_object('error', 'closed'); end if;
  select info into v_info from public.member_person where id = p_person and member_id = v_m;
  if v_info is null then return jsonb_build_object('error', 'person'); end if;
  if v_info ->> 'gender' is null then return jsonb_build_object('error', 'gender'); end if;
  v_key := concat_ws('|', v_info ->> 'name', v_info ->> 'birth', v_info ->> 'cal', v_info ->> 'time', v_info ->> 'late', v_info ->> 'gender');
  select id into v_id from public.pay_order where member_id = v_m and item = p_item and person_key = v_key and test = p_test
    and status in ('approving', 'paid', 'refunding') limit 1;
  if v_id is not null then return jsonb_build_object('error', 'have', 'id', v_id); end if;
  if (select count(*) from public.pay_order where member_id = v_m and created_at > now() - interval '1 hour' and status <> 'paid') >= 20 then
    return jsonb_build_object('error', 'many');
  end if;
  insert into public.pay_order (member_id, buyer, item, item_name, amount, person, person_key, test)
  values (v_m, v_m, p_item, p_item_name, p_amount, v_info, v_key, p_test) returning id into v_id;
  return jsonb_build_object('id', v_id, 'buyer', v_m);
end; $$;

create or replace function public.order_ready(p_id uuid, p_tid text) returns void
language sql set search_path = '' as $$
  update public.pay_order set status = 'ready', tid = p_tid, changed_at = now() where id = p_id and status = 'new';
$$;

-- 승인 요청은 한 번만 나가게 'ready → approving'을 먼저 잡은 쪽만 진행한다
create or replace function public.order_claim(p_id uuid) returns jsonb
language sql set search_path = '' as $$
  update public.pay_order set status = 'approving', changed_at = now() where id = p_id and status = 'ready'
  returning jsonb_build_object('id', id, 'tid', tid, 'buyer', buyer, 'amount', amount, 'test', test);
$$;

-- 결제사 답을 적는다. 지금 상태가 p_from일 때만
create or replace function public.order_settle(p_id uuid, p_from text, p_to text, p_aid text, p_method text) returns void
language sql set search_path = '' as $$
  update public.pay_order set status = p_to, changed_at = now(),
    aid = coalesce(p_aid, aid), method = coalesce(p_method, method),
    paid_at = case when p_to = 'paid' then coalesce(paid_at, now()) else paid_at end,
    canceled_at = case when p_to = 'canceled' then now() else canceled_at end
  where id = p_id and status = p_from;
$$;

-- 답을 못 받은 결제·환불(1분 넘게 처리 중). Worker가 결제사에 다시 물어보고 정리한다
create or replace function public.order_stuck() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'tid', tid, 'status', status, 'test', test, 'amount', amount,
    'old', changed_at < now() - interval '30 minutes')), '[]'::jsonb)
  from (select * from public.pay_order where status in ('approving', 'refunding') and changed_at < now() - interval '1 minute'
        order by changed_at limit 20) o;
$$;

create or replace function public.order_open(p_token text, p_id uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare o public.pay_order;
begin
  update public.pay_order set opened_at = coalesce(opened_at, now())
  where id = p_id and status = 'paid' and member_id = public.member_of(p_token) returning * into o;
  if o.id is null then return jsonb_build_object('error', 'gone'); end if;
  return public.order_json(o);
end; $$;

-- 열기 전 + 7일 안이면 스스로 환불. 먼저 'refunding'으로 잡아서 그 사이에 열지 못하게 한다
create or replace function public.order_refund(p_token text, p_id uuid) returns jsonb
language sql set search_path = '' as $$
  update public.pay_order set status = 'refunding', changed_at = now()
  where id = p_id and member_id = public.member_of(p_token) and status = 'paid' and opened_at is null and paid_at > now() - interval '7 days'
  returning jsonb_build_object('id', id, 'tid', tid, 'amount', amount, 'test', test);
$$;

-- 6시간마다: 끝난 로그인, 결제하다 만 줄(이틀), 5년 지난 결제 기록 정리
create or replace function public.member_cleanup() returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.member_session where expires_at < now();
  delete from public.pay_order where status in ('new', 'ready', 'failed') and created_at < now() - interval '2 days';
  delete from public.pay_order where created_at < now() - interval '5 years';
end; $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('member_of', 'member_login', 'order_json', 'member_me', 'person_save', 'person_delete',
      'member_logout', 'member_leave', 'order_new', 'order_ready', 'order_claim', 'order_settle', 'order_stuck', 'order_open', 'order_refund', 'member_cleanup')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end; $$;

notify pgrst, 'reload schema';
