#!/bin/bash
# desilvo (27.12.2026): после одобрения анкеты или получения её по коду исполнителю один раз приходят открытые заявки (до 5).
# Запуск на сервере под root:  bash welcome-tasks.sh        Выключить:  bash welcome-tasks.sh off
# Уже одобренным исполнителям ничего не отправляется. При ошибке возвращается прежняя функция, триггер не ставится.
set -u
RAW=https://raw.githubusercontent.com/desilvoby-tech/migom/${REF:-main}/tools/notify
D=/opt/sb-desilvo; FN=$D/volumes/functions/mail-notify; API=https://api.desilvo.by; DB=desilvo-db
q() { docker exec -i "$DB" psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
die() { echo "ИТОГ: ОШИБКА — $*"; exit 1; }
if [ "${1:-on}" = "off" ]; then
  q -c "drop trigger if exists master_welcome on public.masters" </dev/null || die "триггер не удалён"
  echo "ИТОГ: ГОТОВО — отправка выключена."; exit 0
fi
[ -f "$FN/index.ts" ] || die "функция mail-notify не установлена. Ничего не изменено."
# на сервере должна быть известная версия функции (v3, стоит с 04.12.2026) или уже эта — чужие правки не затираем
OLDSUM=02727933f0e29ee4df710a44ee720af4469cbca02d806df535e612b0db889075
[ "$(sha256sum "$FN/index.ts" | cut -d' ' -f1)" = "$OLDSUM" ] || grep -q 'desilvoWelcome' "$FN/index.ts" || die "функция на сервере отличается от репозитория. Ничего не изменено."
T=$(mktemp -d); chmod 700 "$T"; trap 'rm -rf "$T"' EXIT
curl -sfL "$RAW/mail-notify-desilvo/index.ts" -o "$T/index.ts" && grep -q 'desilvoWelcome' "$T/index.ts" || die "не скачалась функция. Ничего не изменено."
curl -sfL "$RAW/welcome-tasks.sql" -o "$T/w.sql" && grep -q 'master_welcome' "$T/w.sql" || die "не скачался SQL. Ничего не изменено."
FC=$(docker ps --format '{{.Names}}' | grep -i desilvo | grep -i -E 'func|edge' | head -1)
[ -n "$FC" ] || die "нет контейнера функций. Ничего не изменено."
SVC=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$FC")
WD=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$FC"); [ -n "$WD" ] || WD=$D
BK=/root/backup_notify_channels/welcome_$(date +%Y%m%d_%H%M%S); mkdir -p "$BK"; chmod 700 "$BK"
cp -p "$FN/index.ts" "$BK/index.ts" || die "нет копии. Ничего не изменено."
val() { grep -E "^$1=" "$D/.env" | tail -1 | cut -d= -f2- | tr -d '"'; }
printf 'x-notify-secret: %s\nAuthorization: Bearer %s\nContent-Type: application/json\n' "$(val MAIL_NOTIFY_SECRET)" "$(val SERVICE_ROLE_KEY)" > "$T/h"; chmod 600 "$T/h"
ping() { curl -s --max-time 30 -X POST -H @"$T/h" -d '{"ping":1}' "$API/functions/v1/mail-notify"; }
restart() { (cd "$WD" && docker compose up -d --no-deps --force-recreate "$SVC" >/dev/null 2>&1); }
back() { cp -p "$BK/index.ts" "$FN/index.ts"; restart; sleep 10; echo "после возврата: $(ping)"; die "$1. Возвращена прежняя функция, копия: $BK"; }
cp "$T/index.ts" "$FN/index.ts"; restart
P=""; for i in 1 2 3 4 5 6 7 8; do sleep 5; P=$(ping); echo "$P" | grep -q pong && break; done
echo "$P" | grep -q '"welcome":true' || back "новая функция не готова (ответ: $P)"
q -1 < "$T/w.sql" || back "триггер не установлен"
echo "ИТОГ: ГОТОВО. Копия: $BK. Выключить: bash welcome-tasks.sh off"
