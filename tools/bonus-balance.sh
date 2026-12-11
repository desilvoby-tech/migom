#!/bin/bash
# desilvo (12.12.2026): бонусный баланс у всех исполнителей. Комиссия 10% уже считается (commission-10.sh).
# Запуск на сервере: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/bonus-balance.sh | bash
# Делает копию balance_ops, применяет SQL одной транзакцией, показывает, сколько исполнителей получили бонус.
# Откат: docker exec -i desilvo-db psql -U postgres -c "delete from public.balance_ops where kind='bonus'; drop trigger ds_bonus_master on public.masters"
set -u
DB=${DS_DB:-desilvo-db}
RAW=https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools
q() { docker exec "$DB" psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@" </dev/null; }
qf() { docker exec -i "$DB" psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
docker ps --format '{{.Names}}' | grep -qx "$DB" || { echo "ИТОГ: ОШИБКА — нет контейнера базы $DB. Ничего не изменено."; exit 1; }
q -t -A -c "select to_regclass('public.balance_ops')" | grep -q balance_ops || { echo "ИТОГ: ОШИБКА — нет таблицы balance_ops (сначала balance-patch.sh). Ничего не изменено."; exit 1; }
BK=/root/backup_bonus; mkdir -p "$BK"; F=$BK/balance_ops_$(date +%Y%m%d_%H%M%S).sql
docker exec "$DB" pg_dump -U postgres -d postgres -t public.balance_ops > "$F" 2>/dev/null || { echo "ИТОГ: ОШИБКА — не удалась копия balance_ops. Ничего не изменено."; exit 1; }
echo "== копия: $F"
S=$(mktemp); curl -sfL "$RAW/bonus-balance.sql" -o "$S" || { echo "ИТОГ: ОШИБКА — не скачался SQL"; exit 1; }
qf -1 -f - < "$S" || { echo "ИТОГ: ОШИБКА — SQL не применился (база не изменена)"; rm -f "$S"; exit 1; }
rm -f "$S"
echo "== бонус: $(q -t -A -c "select public.ds_bonus_amount()") р. · исполнителей с бонусом: $(q -t -A -c "select count(distinct master_id) from public.balance_ops where kind='bonus'")"
echo "ИТОГ: ГОТОВО (desilvo) — бонусный баланс начислен, новым исполнителям начисляется автоматически."
