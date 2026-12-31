create table if not exists public.chat_history (
  user_id text not null,
  chat_id text not null,
  chat jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, chat_id)
);

alter table public.chat_history enable row level security;

drop policy if exists "Users can read their own chat history" on public.chat_history;
create policy "Users can read their own chat history"
  on public.chat_history for select to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id);

drop policy if exists "Users can insert their own chat history" on public.chat_history;
create policy "Users can insert their own chat history"
  on public.chat_history for insert to authenticated
  with check ((select auth.jwt() ->> 'sub') = user_id);

drop policy if exists "Users can update their own chat history" on public.chat_history;
create policy "Users can update their own chat history"
  on public.chat_history for update to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id)
  with check ((select auth.jwt() ->> 'sub') = user_id);

grant select, insert, update on public.chat_history to authenticated;

create or replace function public.take_quota(p_user text, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  max_used integer := case p_kind
    when 'image' then 30
    when 'chat' then 60
    when 'search' then 25
    when 'file' then 20
  end;
  today date := (now() at time zone 'utc')::date;
begin
  if max_used is null then
    return false;
  end if;
  insert into public.usage_daily as u (user_id, day, kind, used)
  values (p_user, today, p_kind, 1)
  on conflict (user_id, day, kind)
  do update set used = u.used + 1 where u.used < max_used;
  return found;
end;
$$;

drop policy if exists "Users can delete their own chat history" on public.chat_history;
create policy "Users can delete their own chat history"
  on public.chat_history for delete to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id);
grant delete on public.chat_history to authenticated;

create or replace function public.refund_quota(p_user text, p_kind text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.jwt() ->> 'sub' is distinct from p_user then return; end if;
  update public.usage_daily set used = used - 1
  where user_id = p_user and kind = p_kind and used > 0
    and day = (now() at time zone 'utc')::date;
end;
$$;
revoke execute on function public.take_quota(text, text) from public, anon;
revoke execute on function public.refund_quota(text, text) from public, anon;
grant execute on function public.take_quota(text, text) to authenticated;
grant execute on function public.refund_quota(text, text) to authenticated;
