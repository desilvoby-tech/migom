#!/bin/bash
# desilvo + abisto (04.12.2026, ЗАМ): обновление функции mail-notify до v3.1.
#   Telegram не подключён → уведомления на почту.
#   Telegram подключён → на почту только важное («Вас выбрали исполнителем» с контактами клиента). Остальное — только в Telegram.
#   Письма входа на сайт (коды, ссылки) приходят на почту всегда — это отдельный сервис, его скрипт не трогает.
# Запуск на сервере: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/notify-update.sh | bash
# Ключи не нужны. Ошибка — возврат прежней версии функции.
set -u
RAW=https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/notify
TS=$(date +%Y%m%d_%H%M%S); BK=/root/backup_notify_channels/upd_$TS; mkdir -p "$BK"; chmod 700 "$BK"
T=$(mktemp -d); chmod 700 "$T"; trap 'rm -rf "$T"' EXIT
if docker compose version >/dev/null 2>&1; then DC="docker compose"; else DC="docker-compose"; fi
curl -sfL "$RAW/mail-notify/index.ts" -o "$T/index.ts" && grep -q 'mail-notify" v3.1' "$T/index.ts" || { echo "ИТОГ: ОШИБКА — не скачалась новая версия (подождите 5 минут и повторите). Ничего не изменено."; exit 1; }
OK=""; BAD=""
for S in desilvo abisto; do
  D=/opt/sb-$S; FN=$D/volumes/functions/mail-notify; API=https://api.$S.by
  if [ ! -f "$FN/index.ts" ]; then echo "== $S: функция mail-notify не установлена — пропуск"; continue; fi
  FC=$(docker ps --format '{{.Names}}' | grep -i "$S" | grep -i -E 'func|edge' | head -1)
  [ -n "$FC" ] || { echo "== $S: нет контейнера функций — пропуск"; BAD="$BAD $S"; continue; }
  SVC=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$FC")
  WD=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$FC"); [ -n "$WD" ] || WD=$D
  SEC=$(grep -E '^MAIL_NOTIFY_SECRET=' "$D/.env" | tail -1 | cut -d= -f2-)
  SRK=$(grep -E '^SERVICE_ROLE_KEY=' "$D/.env" | tail -1 | cut -d= -f2- | tr -d '"')
  printf 'x-notify-secret: %s\nAuthorization: Bearer %s\nContent-Type: application/json\n' "$SEC" "$SRK" > "$T/h"; chmod 600 "$T/h"
  ping() { curl -s --max-time 30 -X POST -H @"$T/h" -d '{"ping":1}' "$API/functions/v1/mail-notify"; }
  cp -p "$FN/index.ts" "$BK/$S.index.ts"
  cp "$T/index.ts" "$FN/index.ts"
  (cd "$WD" && $DC up -d --no-deps --force-recreate "$SVC" >/dev/null 2>&1)
  P=""; for i in 1 2 3 4 5 6 7 8; do sleep 5; P=$(ping); echo "$P" | grep -q '"tg":"urgent"' && break; done
  if echo "$P" | grep -q '"tg":"urgent"'; then
    echo "== $S: обновлено — $P"; OK="$OK $S"
  else
    echo "!! $S: новая версия не ответила ($P) — возвращаю прежнюю"
    cp -p "$BK/$S.index.ts" "$FN/index.ts"; (cd "$WD" && $DC up -d --no-deps --force-recreate "$SVC" >/dev/null 2>&1); sleep 10
    echo "   после возврата: $(ping)"; BAD="$BAD $S"
  fi
done
rm -f "$T/h"
if [ -z "$BAD" ] && [ -n "$OK" ]; then
  echo "ИТОГ: ГОТОВО ($OK ). Без Telegram — письма на почту; с Telegram — на почту только важное. Копии: $BK"
else
  echo "ИТОГ: ОШИБКА на:$BAD (там осталась прежняя версия). Обновлено:${OK:- ничего}. Копии: $BK"
fi
