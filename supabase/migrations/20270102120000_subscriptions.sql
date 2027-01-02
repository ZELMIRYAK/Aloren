create table if not exists public.subscriptions (
  user_id text primary key,
  plan text not null check (plan in ('plus', 'pro')),
  expires_at timestamptz not null,
  payment_id text unique,
  updated_at timestamptz not null default now()
);
-- Без политик: читать и менять может только сервер (service_role)
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;

create or replace function public.take_quota(p_user text, p_kind text)
returns boolean language plpgsql security definer set search_path to 'public'
as $$
declare
  user_plan text;
  max_used integer;
  today date := (now() at time zone 'utc')::date;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and auth.jwt() ->> 'sub' is distinct from p_user then return false; end if;
  select plan into user_plan from public.subscriptions where user_id = p_user and expires_at > now();
  max_used := case coalesce(user_plan, 'free')
    when 'pro' then case p_kind when 'chat' then 500 when 'image' then 200 when 'search' then 200 when 'file' then 150 when 'speech' then 150 end
    when 'plus' then case p_kind when 'chat' then 200 when 'image' then 80 when 'search' then 80 when 'file' then 60 when 'speech' then 60 end
    else case p_kind when 'chat' then 60 when 'image' then 30 when 'search' then 25 when 'file' then 20 when 'speech' then 20 end
  end;
  if max_used is null then return false; end if;
  insert into public.usage_daily as u (user_id, day, kind, used)
  values (p_user, today, p_kind, 1)
  on conflict (user_id, day, kind)
  do update set used = u.used + 1 where u.used < max_used;
  return found;
end;
$$;

-- Возврат попытки только с сервера: иначе пользователь сам обнуляет свой счётчик
create or replace function public.refund_quota(p_user text, p_kind text)
returns void language sql security definer set search_path to 'public'
as $$
  update public.usage_daily set used = used - 1
  where user_id = p_user and kind = p_kind and used > 0
    and day = (now() at time zone 'utc')::date;
$$;
revoke execute on function public.refund_quota(text, text) from public, anon, authenticated;
grant execute on function public.refund_quota(text, text) to service_role;
