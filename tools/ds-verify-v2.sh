#!/bin/bash
# desilvo (02.12.2026, v2): Telegram-бот и подтверждение номера — одним шагом; номера должны совпадать.
set -e
DB=desilvo-db
docker exec -i $DB psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
create or replace function public.ds_phone_sync() returns trigger language plpgsql security definer set search_path=public as $$
declare tp text;
begin
  if new.tg_chat_id is not null then select phone into tp from public.tg_phones where chat_id=new.tg_chat_id limit 1; end if;
  -- бот подключили, а номер этого Telegram уже известен — сразу подтверждён
  if new.tg_chat_id is not null and new.tg_chat_id is distinct from old.tg_chat_id and not coalesce(new.phone_verified,false) and tp is not null then
    new.phone := '+'||regexp_replace(tp,'\D','','g'); new.phone_verified := true;
  end if;
  -- телефон в профиле поменяли на номер, не совпадающий с Telegram — подтверждение снимается
  if new.phone is distinct from old.phone and coalesce(old.phone_verified,false) and coalesce(new.phone_verified,false)
     and regexp_replace(coalesce(new.phone,''),'\D','','g') <> regexp_replace(coalesce(tp,''),'\D','','g') then
    new.phone_verified := false;
  end if;
  return new;
end $$;
drop trigger if exists ds_phone_sync on public.profiles;
create trigger ds_phone_sync before update on public.profiles for each row execute function public.ds_phone_sync();
-- у кого бот уже подключён и номер Telegram известен — подтверждаем сразу
update public.profiles p set phone='+'||regexp_replace(t.phone,'\D','','g'), phone_verified=true
  from public.tg_phones t where t.chat_id=p.tg_chat_id and not coalesce(p.phone_verified,false);
notify pgrst, 'reload schema';
SQL
echo "синхронизация бота и номера: включена"
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S); cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
curl -sL "https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/ds-verify-v2.py?$(date +%s)" -o /tmp/ds-verify-v2.py
python3 /tmp/ds-verify-v2.py "$F"
docker restart desilvo-edge-functions >/dev/null; sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "функция: было $BASE, стало $code"
if [ "$code" != "$BASE" ]; then echo "ОШИБКА — возвращаю старую версию бота"; cp "$B" "$F"; docker restart desilvo-edge-functions >/dev/null; else echo "ГОТОВО"; fi
