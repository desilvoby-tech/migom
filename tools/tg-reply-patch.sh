#!/bin/bash
# desilvo (01.12.2026): ответ в чат заявки прямо из Telegram.
# Пользователь нажимает «Ответить» на сообщение бота с «№<заявка>» — текст уходит в чат заявки на сайте.
# Запуск на сервере: curl -s https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-reply-patch.sh | bash
set -e
F=/opt/sb-desilvo/volumes/functions/tg/index.ts
B=$F.bak_$(date +%Y%m%d_%H%M%S)
cp "$F" "$B"
BASE=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' https://api.desilvo.by/functions/v1/tg)
echo "до изменений функция отвечает: $BASE"
python3 - "$F" <<'PY'
import re, sys
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
if "dsReply(" in s:
    print("уже установлено"); sys.exit(0)
fn = r'''
// 01.12.2026: ответ в чат заявки из Telegram (reply на сообщение бота с «№<заявка>»)
async function dsReply(m: any): Promise<boolean> {
  const rt = m.reply_to_message;
  if (!rt || !rt.from || !rt.from.is_bot) return false;
  const src = String(rt.text || rt.caption || "");
  const mm = src.match(/(?:заявк[аеиу]|заказ[ау]?)\s*№\s*(\d+)/i) || src.match(/№\s*(\d+)/);
  if (!mm) return false;
  const rid = Number(mm[1]), chat = m.chat.id, text = String(m.text || "").trim().slice(0, 2000);
  const send = (t: string) => tg("sendMessage", { chat_id: chat, text: t });
  if (!text) return true;
  const { data: rq } = await sb.from("requests").select("id,client_id,master_id").eq("id", rid).maybeSingle();
  if (!rq) { await send("Заявка №" + rid + " не найдена."); return true; }
  const { data: pr } = await sb.from("profiles").select("id").eq("tg_chat_id", chat);
  const { data: ms } = await sb.from("masters").select("id").eq("telegram_chat_id", chat);
  const ids = new Set<string>([...(pr || []).map((x: any) => x.id), ...(ms || []).map((x: any) => x.id)]);
  let sender: string | null = null, master: string | null = null;
  if (rq.client_id && ids.has(rq.client_id)) {
    sender = rq.client_id; master = rq.master_id;
    if (!master) {
      const { data: last } = await sb.from("messages").select("master_id").eq("request_id", rid).neq("sender_id", rq.client_id).order("created_at", { ascending: false }).limit(1);
      master = last && last[0] ? last[0].master_id : null;
    }
  }
  if (!sender) {
    for (const id of ids) {
      const { data: of } = await sb.from("offers").select("id").eq("request_id", rid).eq("master_id", id).limit(1);
      if ((of && of.length) || rq.master_id === id) { sender = id; master = id; break; }
    }
  }
  if (!sender || !master) { await send("Не получилось отправить: этот Telegram не связан с заявкой №" + rid + ". Ответьте на сайте: https://desilvo.by/app.html#me"); return true; }
  const { error } = await sb.from("messages").insert({ request_id: rid, master_id: master, sender_id: sender, body: text });
  await send(error ? "Не отправлено: " + error.message : "✅ Отправлено в чат заявки №" + rid);
  return true;
}

'''
a = "Deno.serve(async (req) => {"
if s.count(a) != 1: print("НЕ НАЙДЕНО: Deno.serve"); sys.exit(1)
s = s.replace(a, fn + a)
m = re.search(r"\n([ \t]*)const m = body\.message;\n", s)
if not m: print("НЕ НАЙДЕНО: const m = body.message"); sys.exit(1)
ind = m.group(1)
s = s[:m.end()] + ind + 'if (m && m.text && m.reply_to_message && !String(m.text).startsWith("/") && await dsReply(m)) return new Response("ok");\n' + s[m.end():]
# подсказка в уведомлениях о сообщениях
n = s.count("Ответить: ")
s = s.replace("Ответить: ", "↩️ Ответьте на это сообщение — текст уйдёт в чат.\\nОткрыть чат: ")
open(p, "w", encoding="utf-8").write(s)
print("установлено, подсказок:", n)
PY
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
