#!/bin/bash
# abisto: почему сообщение из чата не пришло в Telegram (только чтение + один повторный вызов уведомления)
DB=abisto-db; Q="docker exec $DB psql -U postgres -d postgres -tA -c"
echo "--- последние сообщения:"; $Q "select m.id, to_char(m.created_at,'HH24:MI'), c.id conv, (m.sender_id=c.buyer_id) from_buyer from messages m join conversations c on c.id=m.conversation_id order by m.id desc limit 3"
ID=$($Q "select id from messages order by id desc limit 1")
echo "--- получатель последнего сообщения (бот подключён?):"; $Q "select p.name, (p.tg_chat_id is not null) tg, (p.notify_chat_id is not null) notify from messages m join conversations c on c.id=m.conversation_id join profiles p on p.id = case when m.sender_id=c.buyer_id then c.seller_id else c.buyer_id end where m.id=$ID"
echo "--- триггеры на messages:"; $Q "select tgname from pg_trigger where tgrelid='public.messages'::regclass and not tgisinternal"
echo "--- функция уведомления:"; $Q "select pg_get_functiondef('public.ab_msg_notify'::regproc)" | grep -i -E "http_post|url|msg_new" | sed 's/Bearer [A-Za-z0-9._-]*/Bearer ***/'
echo "--- ответы pg_net (последние 5):"; $Q "select id, status_code, left(coalesce(content::text,error_msg,''),160) from net._http_response order by id desc limit 5" 2>&1
echo "--- журнал уведомлений:"; $Q "select key from notify_log where key like 'msg:%' order by 1 desc limit 5"
echo "--- прямой вызов уведомления для сообщения $ID:"
curl -s -X POST -H 'Content-Type: application/json' -d "{\"event\":\"msg_new\",\"id\":$ID}" https://api.abisto.by/functions/v1/tg; echo
echo "--- логи функции:"; docker logs --since 15m $(docker ps --format '{{.Names}}' | grep -i abisto | grep -i -E 'func|edge' | head -1) 2>&1 | tail -15
