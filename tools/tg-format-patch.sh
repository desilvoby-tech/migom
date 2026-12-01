#!/bin/bash
# desilvo (02.12.2026): сообщения Telegram-бота как у redsale и везде «исполнитель».
#  • новый заказ: «📋 Имя, новый заказ №… · Услуга», 📍 адрес, 💵 обычная цена, ⏱ когда создан, детали жирным, 💰 комиссия,
#    кнопки «⏰ Напомнить позже» и «✅ Откликнуться»; выбрали другого — сообщение дописывается «🔒 Исполнитель на этот заказ уже найден»;
#  • сообщение в чате: «✉️ Сообщение от клиента по заказу №…», кнопки «Открыть заказ» / «Написать в чате».
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-format-patch.sh | bash
set -e
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S)
cp "$F" "$B"
docker exec desilvo-db psql -U postgres -d postgres -q -c "create table if not exists public.tg_sent(id bigserial primary key, request_id bigint not null, chat_id bigint not null, message_id bigint not null, master_id uuid, closed boolean not null default false, created_at timestamptz default now()); create index if not exists tg_sent_req on public.tg_sent(request_id); alter table public.tg_sent enable row level security; create table if not exists public.tg_remind(id bigserial primary key, request_id bigint not null, chat_id bigint not null, due_at timestamptz not null, done boolean not null default false); alter table public.tg_remind enable row level security; notify pgrst, 'reload schema';"
echo "таблицы готовы"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "до изменений функция отвечает: $BASE"
curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-format-patch.py -o /tmp/tg-format-patch.py
python3 /tmp/tg-format-patch.py "$F"
C=$(docker ps --format '{{.Names}}' | grep -i -E 'func|edge' | head -1)
echo "контейнер функций: $C"
[ -n "$C" ] && docker restart "$C" >/dev/null
sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "после изменений: $code (должно совпасть с $BASE)"
if [ "$code" != "$BASE" ]; then
  echo "ОШИБКА — возвращаю старую версию"; cp "$B" "$F"; [ -n "$C" ] && docker restart "$C" >/dev/null; sleep 4
  echo "после отката: $(curl -s -o /dev/null -w '%{http_code}' -X POST -d '{}' https://api.desilvo.by/functions/v1/tg)"
else
  echo "ГОТОВО. Резервная копия: $B"
fi
