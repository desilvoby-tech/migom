-- desilvo (27.12.2026): анкету одобрили или забрали по коду → mail-notify один раз присылает исполнителю открытые заявки.
-- Нужны mailn.cfg и функция mail-notify (v3 + welcome). Ставится скриптом tools/welcome-tasks.sh.
create or replace function public.master_welcome_hook() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare c record; h jsonb;
begin
  select fn_url, secret, auth, enabled into c from mailn.cfg where id = 1;
  if c.fn_url is null or not coalesce(c.enabled, false) then return new; end if;
  h := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', c.secret);
  if coalesce(c.auth, '') <> '' then h := h || jsonb_build_object('Authorization', 'Bearer ' || c.auth); end if;
  perform net.http_post(url := c.fn_url, headers := h,
    body := jsonb_build_object('table', 'masters', 'op', 'WELCOME', 'id', new.id));
  return new;
exception when others then
  return new; -- ошибка уведомления не мешает одобрить или забрать анкету
end $$;
revoke all on function public.master_welcome_hook() from public, anon, authenticated;

drop trigger if exists master_welcome on public.masters;
create trigger master_welcome after update on public.masters for each row
  when (new.approved is true and new.blocked is not true and new.imported is not true and new.is_demo is not true
    and (old.approved is not true or old.imported is true or old.id is distinct from new.id))
  execute function public.master_welcome_hook();
