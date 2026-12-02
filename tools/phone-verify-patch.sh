#!/bin/bash
# desilvo (02.12.2026): писать сообщения могут только пользователи с подтверждённым номером (через Telegram-бота).
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/phone-verify-patch.sh | bash
set -e
docker exec -i desilvo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
alter table public.profiles add column if not exists phone_verified boolean not null default false;
alter table public.profiles add column if not exists phone text;
alter table public.login_codes add column if not exists pv_user uuid;
create or replace function public.phone_ok(u uuid) returns boolean language sql stable security definer set search_path=public as $$
  select coalesce((select p.phone_verified or exists(select 1 from public.tg_phones t where t.chat_id=p.tg_chat_id) from public.profiles p where p.id=u), false) $$;
create or replace function public.my_phone_ok() returns boolean language sql stable security definer set search_path=public as $$ select public.phone_ok(auth.uid()) $$;
grant execute on function public.my_phone_ok() to authenticated;
create or replace function public.ds_msg_phone_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.phone_ok(auth.uid()) then
    raise exception 'PHONE_NOT_VERIFIED: подтвердите номер телефона, чтобы писать сообщения';
  end if;
  return new;
end $$;
drop trigger if exists ds_msg_phone_guard on public.messages;
create trigger ds_msg_phone_guard before insert on public.messages for each row execute function public.ds_msg_phone_guard();
update public.profiles p set phone_verified=true where not phone_verified and exists(select 1 from public.tg_phones t where t.chat_id=p.tg_chat_id);
notify pgrst, 'reload schema';
SQL
echo "С подтверждённым номером: $(docker exec desilvo-db psql -U postgres -d postgres -tAc "select count(*) from public.profiles where phone_verified")"
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S); cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-verify-patch.py -o /tmp/tg-verify-patch.py
python3 /tmp/tg-verify-patch.py "$F"
C=$(docker ps --format '{{.Names}}' | grep -i -E 'func|edge' | head -1); [ -n "$C" ] && docker restart "$C" >/dev/null; sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "функция: было $BASE, стало $code"
if [ "$code" != "$BASE" ]; then echo "ОШИБКА — возвращаю старую версию бота"; cp "$B" "$F"; [ -n "$C" ] && docker restart "$C" >/dev/null; else echo "ГОТОВО"; fi
