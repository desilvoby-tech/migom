#!/bin/bash
# desilvo (02.12.2026): работа исполнителя через Telegram-бота — «✅ Откликнуться» в сообщении о заказе:
# бот спрашивает цену и комментарий (или «цена договорная») и отправляет отклик клиенту без захода на сайт.
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-offer-patch.sh | bash
set -e
echo "--- триггеры откликов:"; docker exec desilvo-db psql -U postgres -d postgres -tAc "select tgname||' -> '||p.proname from pg_trigger t join pg_proc p on p.oid=t.tgfoid where tgrelid='public.offers'::regclass and not tgisinternal" || true
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S); cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-offer-patch.py -o /tmp/tg-offer-patch.py
python3 /tmp/tg-offer-patch.py "$F"
C=$(docker ps --format '{{.Names}}' | grep -i -E 'func|edge' | head -1); [ -n "$C" ] && docker restart "$C" >/dev/null; sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "функция: было $BASE, стало $code"
if [ "$code" != "$BASE" ]; then echo "ОШИБКА — возвращаю старую версию бота"; cp "$B" "$F"; [ -n "$C" ] && docker restart "$C" >/dev/null; else echo "ГОТОВО"; fi
