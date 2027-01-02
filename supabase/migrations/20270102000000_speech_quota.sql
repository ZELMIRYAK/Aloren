-- Дневной лимит озвучки: 20 на пользователя. Выполнить в Supabase SQL Editor.
-- Снимаем проверку списка kind, если она есть: список проверяет сама функция.
alter table public.usage_daily drop constraint if exists usage_daily_kind_check;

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
    when 'speech' then 20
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
