-- desilvo: каналы уведомлений (почта / Telegram), 04.12.2026, ЗАМ. Выполняется скриптом notify-channels.sh одной транзакцией.
-- Переменные psql: :'fn_url' :'secret' :'auth'
create extension if not exists pg_net;

create schema if not exists mailn;
revoke all on schema mailn from public, anon, authenticated;
create table if not exists mailn.cfg(
  id int primary key default 1 check (id = 1),
  fn_url text not null,
  secret text not null);
alter table mailn.cfg add column if not exists auth text;
alter table mailn.cfg add column if not exists enabled boolean not null default true;
insert into mailn.cfg(id, fn_url, secret, auth, enabled) values (1, :'fn_url', :'secret', :'auth', true)
on conflict (id) do update set fn_url = excluded.fn_url, secret = excluded.secret, auth = excluded.auth, enabled = true;
revoke all on mailn.cfg from public, anon, authenticated;

-- Почта вкл/выкл (enabled) + токен для ссылки «Отписаться»
create table if not exists public.mail_prefs(
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  token uuid not null default gen_random_uuid() unique,
  updated_at timestamptz not null default now());
alter table public.mail_prefs enable row level security;
grant select, insert, update on public.mail_prefs to authenticated;
drop policy if exists mail_prefs_own_select on public.mail_prefs;
create policy mail_prefs_own_select on public.mail_prefs for select to authenticated using (user_id = auth.uid());
drop policy if exists mail_prefs_own_update on public.mail_prefs;
create policy mail_prefs_own_update on public.mail_prefs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists mail_prefs_own_insert on public.mail_prefs;
create policy mail_prefs_own_insert on public.mail_prefs for insert to authenticated with check (user_id = auth.uid());

create table if not exists public.mail_sent(
  user_id uuid not null,
  thread text not null,
  last_sent_at timestamptz not null default now(),
  primary key (user_id, thread));
alter table public.mail_sent enable row level security;

create or replace function public.mail_claim(p_user uuid, p_thread text, p_minutes int default 15)
returns boolean language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  insert into public.mail_sent(user_id, thread, last_sent_at) values (p_user, p_thread, now())
  on conflict (user_id, thread) do update set last_sent_at = now()
    where public.mail_sent.last_sent_at < now() - make_interval(mins => p_minutes)
  returning true into ok;
  return coalesce(ok, false);
end $$;
revoke all on function public.mail_claim(uuid, text, int) from public, anon, authenticated;
grant execute on function public.mail_claim(uuid, text, int) to service_role;

-- Столбец «Почта» в таблице уведомлений исполнителя (столбец «Telegram» — прежние notify_new / notify_chat / notify_reviews)
alter table public.master_settings add column if not exists email_new boolean not null default true;
alter table public.master_settings add column if not exists email_chat boolean not null default true;
alter table public.master_settings add column if not exists email_reviews boolean not null default true;

-- Триггер → функция mail-notify (асинхронно через pg_net; ошибка не мешает сохранению данных)
create or replace function public.mail_notify_hook() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare c record; h jsonb;
begin
  select fn_url, secret, auth, enabled into c from mailn.cfg where id = 1;
  if c.fn_url is null or not coalesce(c.enabled, false) then return new; end if;
  h := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', c.secret);
  if coalesce(c.auth, '') <> '' then h := h || jsonb_build_object('Authorization', 'Bearer ' || c.auth); end if;
  perform net.http_post(url := c.fn_url, headers := h,
    body := jsonb_build_object('table', TG_TABLE_NAME, 'op', TG_OP, 'id', new.id));
  return new;
exception when others then
  return new;
end $$;
revoke all on function public.mail_notify_hook() from public, anon, authenticated;

drop trigger if exists mail_notify_msg on public.messages;
create trigger mail_notify_msg after insert on public.messages for each row execute function public.mail_notify_hook();
drop trigger if exists mail_notify_req on public.requests;
create trigger mail_notify_req after insert on public.requests for each row execute function public.mail_notify_hook();
drop trigger if exists mail_notify_req_asg on public.requests;
create trigger mail_notify_req_asg after update of master_id, status on public.requests for each row
  when (new.master_id is not null and new.status = 'assigned' and (old.master_id is distinct from new.master_id or old.status is distinct from new.status))
  execute function public.mail_notify_hook();
drop trigger if exists mail_notify_offer on public.offers;
create trigger mail_notify_offer after insert on public.offers for each row execute function public.mail_notify_hook();
drop trigger if exists mail_notify_review on public.reviews;
create trigger mail_notify_review after insert on public.reviews for each row execute function public.mail_notify_hook();
