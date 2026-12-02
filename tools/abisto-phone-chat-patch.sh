#!/bin/bash
# abisto (02.12.2026): 1) сообщения в чате приходят в Telegram-бота, ответ прямо из бота уходит в чат;
# 2) писать сообщения можно только с подтверждённым номером (кнопка «Поделиться номером» в боте). Контакты в чатах не скрываются.
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/abisto-phone-chat-patch.sh | bash
set -e
DB=abisto-db
PSQL="docker exec -i $DB psql -U postgres -d postgres -v ON_ERROR_STOP=1"
$PSQL <<'SQL'
alter table public.profiles add column if not exists phone_verified boolean not null default false;
alter table public.profiles add column if not exists verified_phone text;
alter table public.login_codes add column if not exists pv_user uuid;
create or replace function public.my_phone_ok() returns boolean language sql stable security definer set search_path=public as $$
  select coalesce((select phone_verified from public.profiles where id=auth.uid()), false) $$;
grant execute on function public.my_phone_ok() to authenticated;
create or replace function public.ab_msg_phone_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not coalesce((select phone_verified from public.profiles where id=auth.uid()), false) then
    raise exception 'PHONE_NOT_VERIFIED: подтвердите номер телефона, чтобы писать сообщения';
  end if;
  return new;
end $$;
drop trigger if exists ab_msg_phone_guard on public.messages;
create trigger ab_msg_phone_guard before insert on public.messages for each row execute function public.ab_msg_phone_guard();
SQL
echo "проверка номера: включена"
# уведомление о новом сообщении — тем же способом, что и о новом объявлении (pg_net → функция tg)
FN=$(docker exec $DB psql -U postgres -d postgres -tAc "select p.oid::regprocedure from pg_trigger t join pg_proc p on p.oid=t.tgfoid join pg_class c on c.oid=t.tgrelid where c.relname='ads' and not t.tgisinternal and pg_get_functiondef(p.oid) ilike '%http_post%' limit 1")
echo "функция уведомлений объявлений: ${FN:-не найдена}"
if [ -n "$FN" ]; then
  docker exec $DB psql -U postgres -d postgres -tAc "select pg_get_functiondef('$FN'::regprocedure)" > /tmp/ab_adnotify.sql
  python3 - <<'PY' > /tmp/ab_msgnotify.sql
import re
s=open('/tmp/ab_adnotify.sql').read()
i=s.lower().find('net.http_post(')
if i<0: raise SystemExit("-- нет net.http_post")
d=0;j=i
for k in range(i+len('net.http_post'),len(s)):
    if s[k]=='(': d+=1
    elif s[k]==')':
        d-=1
        if d==0: j=k+1;break
call=s[i:j]
call=re.sub(r"'ad_new'","'msg_new'",call)
if "msg_new" not in call: raise SystemExit("-- в вызове нет ad_new")
print("create or replace function public.ab_msg_notify() returns trigger language plpgsql security definer set search_path=public, extensions, net as $f$\nbegin\n  perform "+call+";\n  return new;\nexception when others then return new;\nend $f$;")
print("drop trigger if exists ab_msg_notify on public.messages;")
print("create trigger ab_msg_notify after insert on public.messages for each row execute function public.ab_msg_notify();")
PY
  if grep -q "create or replace" /tmp/ab_msgnotify.sql; then $PSQL < /tmp/ab_msgnotify.sql && echo "уведомления о сообщениях: включены"; else echo "НЕ удалось собрать уведомление о сообщениях:"; cat /tmp/ab_msgnotify.sql; cat /tmp/ab_adnotify.sql | head -30; fi
fi
docker exec $DB psql -U postgres -d postgres -tAc "notify pgrst, 'reload schema'" >/dev/null
# бот
F=/opt/sb-abisto/volumes/functions/tg/index.ts
echo "файл бота: $(wc -l < $F) строк"
B=$F.bak_$(date +%Y%m%d_%H%M%S); cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.abisto.by/functions/v1/tg)
curl -sL "https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/abisto-bot-patch.py?$(date +%s)" -o /tmp/abisto-bot-patch.py
python3 /tmp/abisto-bot-patch.py "$F"
C=$(docker ps --format '{{.Names}}' | grep -i abisto | grep -i -E 'func|edge' | head -1); [ -n "$C" ] && docker restart "$C" >/dev/null; sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.abisto.by/functions/v1/tg)
echo "функция: было $BASE, стало $code"
if [ "$code" != "$BASE" ]; then echo "ОШИБКА — возвращаю старую версию бота"; cp "$B" "$F"; [ -n "$C" ] && docker restart "$C" >/dev/null; else echo "ГОТОВО"; fi
