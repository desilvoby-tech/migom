#!/bin/bash
# abisto: живая доставка сообщений (realtime) + кому ушли последние сообщения
DB=abisto-db; Q="docker exec $DB psql -U postgres -d postgres -tA -c"
$Q "do \$\$ begin if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='messages') then alter publication supabase_realtime add table public.messages; end if; end \$\$;" && echo "realtime для сообщений: включён"
$Q "alter table public.messages replica identity full" >/dev/null && echo "replica identity: ок"
echo "--- последние 5 сообщений: №, время, кому, бот у получателя, ответ бота:"
$Q "select m.id, to_char(m.created_at at time zone 'Europe/Minsk','DD.MM HH24:MI'), coalesce(p.shop_name,p.name), case when p.notify_chat_id is not null or p.tg_chat_id is not null then 'бот есть' else 'БОТА НЕТ' end from messages m join conversations c on c.id=m.conversation_id join profiles p on p.id = case when m.sender_id=c.buyer_id then c.seller_id else c.buyer_id end order by m.id desc limit 5"
echo "--- ответы pg_net:"; $Q "select id, status_code, left(coalesce(content::text,error_msg,''),80) from net._http_response order by id desc limit 5" 2>&1
