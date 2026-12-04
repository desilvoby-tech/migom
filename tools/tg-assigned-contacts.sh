#!/bin/bash
# desilvo (04.12.2026, ЗАМ): исполнителю, которого выбрали, бот сразу присылает контакты клиента — как у redsale:
#   «✅ Вас выбрали исполнителем по заказу №… · Услуга» + «📞 Контакты клиента по заказу №…, Услуга. Имя, телефон. Позвоните клиенту…»
# Запуск на сервере: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-assigned-contacts.sh | bash
# Откат: скрипт сам возвращает старую версию, если функция перестала отвечать. Вручную — скопировать файл .bak_… обратно и перезапустить контейнер функций.
set -e
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
[ -f "$F" ] || { echo "НЕТ ФАЙЛА $F"; exit 1; }
B=$F.bak_$(date +%Y%m%d_%H%M%S)
cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "до изменений функция отвечает: $BASE"
curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-assigned-contacts.py -o /tmp/tg-assigned-contacts.py
python3 /tmp/tg-assigned-contacts.py "$F"
if cmp -s "$F" "$B"; then echo "ИЗМЕНЕНИЙ НЕТ (уже было установлено). ГОТОВО"; rm -f "$B"; exit 0; fi
C=$(docker ps --format '{{.Names}}' | grep -i -E 'func|edge' | grep -i desilvo | head -1)
[ -z "$C" ] && C=$(docker ps --format '{{.Names}}' | grep -i -E 'func|edge' | head -1)
echo "контейнер функций: $C"
[ -n "$C" ] && docker restart "$C" >/dev/null
sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "после изменений: $code (должно совпасть с $BASE)"
if [ "$code" != "$BASE" ]; then
  echo "ОШИБКА — возвращаю старую версию"; cp "$B" "$F"; [ -n "$C" ] && docker restart "$C" >/dev/null; sleep 4
  echo "после отката: $(curl -s -o /dev/null -w '%{http_code}' -X POST -d '{}' https://api.desilvo.by/functions/v1/tg)"
else
  echo "ГОТОВО (desilvo). Резервная копия: $B"
fi
