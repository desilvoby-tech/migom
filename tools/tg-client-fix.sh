#!/bin/bash
# desilvo (01.12.2026): клиенту, вошедшему через Telegram, не приходили сообщения из чата в бот.
# Причина (проверяется ниже): у такого клиента в профиле пустой tg_chat_id — бот не знает, куда писать.
# Исправление: для входа через Telegram (почта <id>@telegram.desilvo.by) tg_chat_id = id Telegram,
# сейчас для всех и автоматически для новых (только при создании профиля — кнопка «Отключить» продолжает работать).
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-client-fix.sh | bash
PSQL="docker exec desilvo-db psql -U postgres -d postgres"          # без -i: иначе psql съедает остаток скрипта при запуске через curl | bash
PSQLI="docker exec -i desilvo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1"
echo "=== ДО: заявка №19 — клиент и его Telegram"
$PSQL -c "select r.id, r.status, u.email, p.tg_chat_id from public.requests r left join auth.users u on u.id=r.client_id left join public.profiles p on p.id=r.client_id where r.id=19"
echo "=== триггеры на сообщениях"
$PSQL -tA -c "select tgname||' -> '||p.proname from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.messages'::regclass and not t.tgisinternal"
$PSQLI <<'SQL'
do $$
declare t text;
begin
  select format_type(a.atttypid, a.atttypmod) into t from pg_attribute a where a.attrelid='public.profiles'::regclass and a.attname='tg_chat_id';
  execute format($f$
    update public.profiles p set tg_chat_id = regexp_replace(split_part(u.email,'@',1),'^tg','')::%s
      from auth.users u
     where u.id=p.id and p.tg_chat_id is null and u.email ~ '^(tg)?[0-9]+@telegram\.desilvo\.by$'$f$, t);
  execute format($f$
    create or replace function public.ds_tg_from_login() returns trigger language plpgsql security definer set search_path=public as $b$
    declare e text;
    begin
      if new.tg_chat_id is null then
        select email into e from auth.users where id=new.id;
        if e ~ '^(tg)?[0-9]+@telegram\.desilvo\.by$' then new.tg_chat_id := regexp_replace(split_part(e,'@',1),'^tg','')::%s; end if;
      end if;
      return new;
    end $b$;$f$, t);
end $$;
drop trigger if exists ds_tg_from_login on public.profiles;
create trigger ds_tg_from_login before insert on public.profiles for each row execute function public.ds_tg_from_login();
SQL
echo "=== как сообщение доходит до клиента (строки функций триггеров с client/tg_chat_id)"
for f in $($PSQL -tA -c "select distinct p.oid from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.messages'::regclass and not t.tgisinternal"); do
  $PSQL -tA -c "select pg_get_functiondef($f)" | grep -n -i -E "function|client|tg_chat|notify|net\.http|functions/v1" | cut -c1-160
done
echo "=== последние ответы Telegram/функций (ошибки доставки)"
$PSQL -tA -c "select id, status_code, left(regexp_replace(coalesce(content,''),'\s+',' ','g'),140) from net._http_response order by id desc limit 8" 2>/dev/null || echo "(pg_net ответов нет)"
echo "=== ПОСЛЕ: заявка №19"
$PSQL -c "select r.id, u.email, p.tg_chat_id from public.requests r left join auth.users u on u.id=r.client_id left join public.profiles p on p.id=r.client_id where r.id=19"
echo "ГОТОВО"
