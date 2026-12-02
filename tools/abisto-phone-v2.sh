#!/bin/bash
# abisto (02.12.2026, v2): подключённый бот сам просит номер; номер из Telegram = телефон профиля;
# если телефон в профиле поменяли на другой — подтверждение снимается (номера должны совпадать).
set -e
DB=abisto-db
docker exec -i $DB psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
create or replace function public.ab_phone_match() returns trigger language plpgsql as $$
begin
  if new.phone is distinct from old.phone and new.phone_verified
     and regexp_replace(coalesce(new.phone,''),'\D','','g') <> regexp_replace(coalesce(new.verified_phone,''),'\D','','g') then
    new.phone_verified := false;
  end if;
  return new;
end $$;
drop trigger if exists ab_phone_match on public.profiles;
create trigger ab_phone_match before update on public.profiles for each row execute function public.ab_phone_match();
update public.profiles set phone=verified_phone where phone_verified and verified_phone is not null and phone is distinct from verified_phone;
notify pgrst, 'reload schema';
SQL
echo "проверка совпадения номеров: включена"
F=/opt/sb-abisto/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S); cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.abisto.by/functions/v1/tg)
curl -sL "https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/abisto-bot-patch2.py?$(date +%s)" -o /tmp/abisto-bot-patch2.py
python3 /tmp/abisto-bot-patch2.py "$F"
C=$(docker ps --format '{{.Names}}' | grep -i abisto | grep -i -E 'func|edge' | head -1); [ -n "$C" ] && docker restart "$C" >/dev/null; sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.abisto.by/functions/v1/tg)
echo "функция: было $BASE, стало $code"
if [ "$code" != "$BASE" ]; then echo "ОШИБКА — возвращаю старую версию бота"; cp "$B" "$F"; [ -n "$C" ] && docker restart "$C" >/dev/null; else echo "ГОТОВО"; fi
