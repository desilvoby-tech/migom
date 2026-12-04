#!/bin/bash
# desilvo (04.12.2026, ЗАМ): комиссия у всех исполнителей — 10% от суммы выполненной работы.
# Запуск на сервере: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/commission-10.sh | bash
# Новые выполненные заказы считаются автоматически. Уже выставленные НЕОПЛАЧЕННЫЕ счета скрипт покажет и пересчитает только с вашего «да».
# Оплаченные счета не трогаются. Откат: копия схемы в /root/backup_commission/, триггер убирается командой
#   docker exec -i desilvo-db psql -U postgres -c "drop trigger ds_commission_10 on public.requests"
set -u
DB=${DS_DB:-desilvo-db}
RAW=https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools
# q — без чтения stdin (иначе при запуске через «curl | bash» docker exec -i съедает остаток скрипта); qf — SQL из файла
q() { docker exec "$DB" psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@" </dev/null; }
qf() { docker exec -i "$DB" psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
docker ps --format '{{.Names}}' | grep -qx "$DB" || { echo "ИТОГ: ОШИБКА — нет контейнера базы $DB. Ничего не изменено."; exit 1; }
BK=/root/backup_commission; mkdir -p "$BK"; F=$BK/requests_$(date +%Y%m%d_%H%M%S).sql
docker exec "$DB" pg_dump -U postgres -d postgres -t public.requests > "$F" 2>/dev/null || { echo "ИТОГ: ОШИБКА — не удалась копия таблицы заказов. Ничего не изменено."; exit 1; }
echo "== копия заказов: $F"
S=$(mktemp); curl -sfL "$RAW/commission-10.sql" -o "$S" || { echo "ИТОГ: ОШИБКА — не скачался SQL"; exit 1; }
qf -1 -f - < "$S" || { echo "ИТОГ: ОШИБКА — SQL не применился (база не изменена)"; rm -f "$S"; exit 1; }
rm -f "$S"
echo "== проверка расчёта (без записи): 1000 р. → комиссия $(q -t -A -c "select round(1000 * public.ds_commission_rate(), 2)") р."
echo "== неоплаченные счета, где комиссия не 10%:"
LIST="select id, price_final, commission, round(nullif(replace(regexp_replace(price_final::text,'[^0-9,.]','','g'),',','.'),'')::numeric * 0.10, 2) as new
  from public.requests where status = 'done' and not coalesce(commission_paid, false) and price_final is not null"
q -c "select id as \"заказ\", price_final as \"сумма\", commission as \"было\", new as \"станет\" from ($LIST) x where new is distinct from commission order by id"
N=$(q -t -A -c "select count(*) from ($LIST) x where new is distinct from commission")
if [ "${N:-0}" -gt 0 ]; then
  read -r -p "Пересчитать эти $N неоплаченных счетов на 10%? (да/нет): " A </dev/tty
  if [ "$A" = "да" ] || [ "$A" = "yes" ] || [ "$A" = "lf" ]; then
    q -c "update public.requests r set commission = x.new from ($LIST) x where r.id = x.id and x.new is distinct from r.commission" && echo "== пересчитано: $N"
  else echo "== старые счета оставлены как есть"; fi
fi
echo "ИТОГ: ГОТОВО (desilvo) — комиссия 10% от суммы выполненной работы для всех исполнителей."
