-- Дневной лимит озвучки: 20 на пользователя (уже применено к проекту aloren).
create or replace function public.take_quota(p_user text, p_kind text)
returns boolean language plpgsql security definer set search_path to 'public'
as $function$
declare
  max_used integer := case p_kind when 'image' then 30 when 'chat' then 60 when 'search' then 25 when 'file' then 20 when 'speech' then 20 end;
  today date := (now() at time zone 'utc')::date;
begin
  -- сервер (service_role) может считать за любого, пользователь только за себя
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and auth.jwt() ->> 'sub' is distinct from p_user then return false; end if;
  if max_used is null then return false; end if;
  insert into public.usage_daily as u (user_id, day, kind, used)
  values (p_user, today, p_kind, 1)
  on conflict (user_id, day, kind)
  do update set used = u.used + 1 where u.used < max_used;
  return found;
end;
$function$;
