#!/bin/bash
# desilvo (01.01.2027): кнопка админки «Написать в Telegram» — отправка через @desilvo_bot.
# Запуск на сервере: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-admin-msg.sh | bash
set -e
U=https://api.desilvo.by/functions/v1/tg
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S); cp "$F" "$B"
code(){ curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d "$1" $U || true; }
BASE=$(code '{}')
P=$(mktemp); curl -fsSL "https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-admin-msg.py?$(date +%s)" -o "$P"
python3 "$P" "$F"
docker restart desilvo-edge-functions >/dev/null; sleep 8
NEW=$(code '{}'); ADM=$(code '{"action":"admin_message"}')
echo "функция: было $BASE, стало $NEW; без входа администратора: $ADM (должно быть 401)"
if [ "$NEW" != "$BASE" ] || [ "$ADM" != 401 ]; then echo "ОШИБКА — возвращаю старую версию бота"; cp "$B" "$F"; docker restart desilvo-edge-functions >/dev/null; else echo "ГОТОВО"; fi
