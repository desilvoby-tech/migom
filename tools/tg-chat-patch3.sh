#!/bin/bash
# desilvo (01.12.2026), версия 3:
#  1) в базе: номера телефонов в чате заменяются на «[номер скрыт]» (сайт и Telegram);
#  2) в боте: текст собеседника в уведомлении выделен — 💬 «…», и подсказка, если номер скрыт.
# Запуск: curl -s https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-chat-patch3.sh | bash
set -e
docker exec -i desilvo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
create or replace function public.ds_mask_phones(t text) returns text language plpgsql immutable as $$
declare m text; r text := t;
begin
  for m in select (regexp_matches(t, '\+?\d[\d\s\-().]{5,}\d', 'g'))[1] loop
    if length(regexp_replace(m, '\D', '', 'g')) >= 7 then r := replace(r, m, '[номер скрыт]'); end if;
  end loop;
  return r;
end $$;
create or replace function public.ds_msg_mask() returns trigger language plpgsql as $$
begin new.body := public.ds_mask_phones(new.body); return new; end $$;
drop trigger if exists ds_msg_mask on public.messages;
create trigger ds_msg_mask before insert or update of body on public.messages for each row execute function public.ds_msg_mask();
select public.ds_mask_phones('звони 8 029 123-45-67 или +375291234567, цена 1500 р') as proverka;
SQL
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S)
cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
python3 - "$F" <<'PY'
import re, sys
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
# подсказка отправителю в Telegram, если номер скрыт
a = 'const { error } = await sb.from("messages").insert({ request_id: rid, master_id: master, sender_id: sender, body: text });\n  await send(error ? "Не отправлено: " + error.message : "✅ Отправлено в чат заявки №" + rid);'
b = 'const { data: ins, error } = await sb.from("messages").insert({ request_id: rid, master_id: master, sender_id: sender, body: text }).select("body").maybeSingle();\n  await send(error ? "Не отправлено: " + error.message : "✅ Отправлено в чат заявки №" + rid + (ins && ins.body !== text ? "\\n⚠️ Номер телефона скрыт: обмен контактами в чате запрещён. Контакты откроются, когда клиент выберет мастера." : ""));'
if a in s: s = s.replace(a, b); print("подсказка о скрытом номере: да")
# выделить текст собеседника
i = s.find("Сообщение по заявке")
if i < 0: print("НЕ НАЙДЕНО: «Сообщение по заявке»"); sys.exit(0)
seg = s[i:i+500]
if "💬" in seg: print("выделение уже есть")
else:
    m = re.search(r"\$\{([^}]*\bbody\b[^}]*)\}", seg)
    if m:
        new = "💬 «${" + m.group(1) + "}»"
        s = s[:i+m.start()] + new + s[i+m.end():]
        print("выделение: да (шаблонная строка)")
    else:
        m = re.search(r"([A-Za-z_$][\w$]*(?:\??\.[\w$]+)*\??\.body\b)", seg)
        if m:
            s = s[:i+m.start()] + '"💬 «" + ' + m.group(1) + ' + "»"' + s[i+m.end():]
            print("выделение: да (сложение строк)")
        else:
            print("НЕ НАЙДЕНО место текста сообщения. Фрагмент:"); print(seg[:400])
open(p, "w", encoding="utf-8").write(s)
PY
C=$(docker ps --format '{{.Names}}' | grep -i -E 'func|edge' | head -1)
[ -n "$C" ] && docker restart "$C" >/dev/null
sleep 6
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "бот: до $BASE, после $code"
if [ "$code" != "$BASE" ]; then
  echo "ОШИБКА — возвращаю старую версию бота"; cp "$B" "$F"; [ -n "$C" ] && docker restart "$C" >/dev/null
else
  echo "ГОТОВО. Резервная копия: $B"
fi
