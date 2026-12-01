# desilvo (02.12.2026): сообщения Telegram-бота в формате redsale, везде «исполнитель».
# Запускается из tools/tg-format-patch.sh на сервере: python3 tg-format-patch.py /opt/sb-desilvo/volumes/functions/tg/index.ts
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
if "dsFmt (02.12.2026)" in s:
    print("уже установлено"); sys.exit(0)

def rep(a, b, name):
    global s
    if a not in s:
        print("НЕ НАЙДЕНО:", name); sys.exit(1)
    s = s.replace(a, b, 1)

HELPERS = r'''
// ================= dsFmt (02.12.2026): сообщения как у redsale =================
const dsFirst = (n?: string | null) => (n || "").trim().split(/\s+/)[0] || "Исполнитель";
function dsAgo(iso: string): string {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "только что"; if (m < 60) return m + " мин назад";
  const h = Math.round(m / 60); if (h < 24) return h + " ч назад";
  return Math.round(h / 24) + " дн назад";
}
function dsUsual(r: any, m: any): string | null {
  const p = (m?.prices || []).find((x: any) => x && x.s === r.service);
  if (p && (p.f || p.t)) return p.f && p.t && p.f !== p.t ? p.f + "–" + p.t + " руб." : (p.f || p.t) + " руб.";
  return r.budget ? "до " + r.budget + " руб." : null;
}
function dsNewOrder(r: any, m: any) {
  const L: string[] = [];
  L.push("📋 " + esc(dsFirst(m?.name)) + ", <b>новый заказ</b> №" + r.id + " · " + esc(r.service));
  L.push("📍 " + esc([r.city, r.address].filter(Boolean).join(", ") || "Беларусь"));
  const pr = dsUsual(r, m); if (pr) L.push("💵 Обычно " + esc(pr));
  L.push("⏱ Заказ создан " + dsAgo(r.created_at || new Date().toISOString()), "");
  const wish: string[] = [];
  for (const line of String(r.description || "").split(/\n+/)) {
    const t = line.trim(); if (!t) continue;
    const k = t.match(/^([^:]{2,40}):\s*(.+)$/);
    if (k) L.push("<b>" + esc(k[1]) + "</b> - " + esc(k[2])); else wish.push(t);
  }
  if (wish.length) L.push("<b>Пожелания</b> - " + esc(wish.join(" ").slice(0, 400)));
  if (r.when_text) L.push("<b>Когда</b> - " + esc(r.when_text));
  if (r.budget) L.push("<b>Бюджет клиента</b> - до " + esc(r.budget) + " руб.");
  L.push("<b>Адрес встречи</b> - " + esc(["Беларусь", r.city, r.address].filter(Boolean).join(", ")));
  L.push("", "💰 <b>Комиссия за заказ</b> - только после выполнения");
  return { text: L.join("\n"), parse_mode: "HTML", disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: "⏰ Напомнить позже", callback_data: "rem:" + r.id }, { text: "✅ Откликнуться", url: SITE + "/app.html#pro" }]] } };
}
function dsChatMsg(r: any, fromWho: string, body: string, toMaster: boolean) {
  const link = SITE + "/app.html#" + (toMaster ? "pro" : "me");
  return { text: "✉️ Сообщение от " + fromWho + " по заказу №" + r.id + ", " + esc(String(r.service || "").toLowerCase()) + ".\n<b>сообщение:</b> " + esc(String(body).slice(0, 1500)) + "\n\n<i>↩️ Ответьте на это сообщение — текст уйдёт в чат.</i>",
    parse_mode: "HTML", disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: "Открыть заказ", url: link }, { text: "Написать в чате", url: link }]] } };
}
const DS_CLOSED = "\n\n🔒 <b>Исполнитель на этот заказ уже найден.</b>\nОткликаться больше не нужно.\n\nПодходящие заказы продолжат приходить автоматически 👍";
async function dsSendOrder(c: number, r: any, m: any) {
  const res: any = await tg("sendMessage", { chat_id: c, ...dsNewOrder(r, m) });
  if (res?.ok) await sb.from("tg_sent").insert({ request_id: r.id, chat_id: c, message_id: res.result.message_id, master_id: m?.id ?? null });
}
async function dsCloseOrder(rid: number, keepMaster: string | null) {
  const { data: rows } = await sb.from("tg_sent").select("chat_id,message_id,master_id").eq("request_id", rid).eq("closed", false);
  const { data: r } = await sb.from("requests").select("*").eq("id", rid).maybeSingle();
  for (const x of rows || []) {
    if (keepMaster && x.master_id === keepMaster) continue;
    const { data: m } = x.master_id ? await sb.from("masters").select("id,name,prices").eq("id", x.master_id).maybeSingle() : { data: null };
    const base = r ? dsNewOrder(r, m).text : "📋 Заказ №" + rid;
    await tg("editMessageText", { chat_id: x.chat_id, message_id: x.message_id, text: base + DS_CLOSED, parse_mode: "HTML", disable_web_page_preview: true });
  }
  await sb.from("tg_sent").update({ closed: true }).eq("request_id", rid);
}
async function dsReminders() {
  const { data: due } = await sb.from("tg_remind").select("id,request_id,chat_id").eq("done", false).lte("due_at", new Date().toISOString()).limit(20);
  for (const x of due || []) {
    await sb.from("tg_remind").update({ done: true }).eq("id", x.id);
    const { data: r } = await sb.from("requests").select("*").eq("id", x.request_id).maybeSingle();
    if (!r || ["assigned", "done", "cancelled", "canceled", "closed", "archived"].includes(r.status)) continue;
    const { data: m } = await sb.from("masters").select("id,name,prices").eq("telegram_chat_id", x.chat_id).maybeSingle();
    await tg("sendMessage", { chat_id: x.chat_id, ...dsNewOrder(r, m), text: "⏰ <b>Напоминание</b>\n\n" + dsNewOrder(r, m).text });
  }
}
async function dsRemCallback(q: any) {
  const rid = Number(String(q.data).slice(4));
  const chat = q.message?.chat?.id;
  if (rid && chat) await sb.from("tg_remind").insert({ request_id: rid, chat_id: chat, due_at: new Date(Date.now() + 2 * 3600e3).toISOString() });
  await tg("answerCallbackQuery", { callback_query_id: q.id, text: "✅ Принято. Напомним через 2 часа." });
}
'''
rep("Deno.serve(async (req) => {", HELPERS + "\nDeno.serve(async (req) => {", "Deno.serve")

# кнопка «Напомнить позже»
rep('if (String(body.callback_query.data || "").startsWith("rs:")) await rsCallback(body.callback_query);',
    'if (String(body.callback_query.data || "").startsWith("rem:")) await dsRemCallback(body.callback_query);\n      else if (String(body.callback_query.data || "").startsWith("rs:")) await rsCallback(body.callback_query);',
    "callback")

# события: сначала — отложенные напоминания
rep('if (!(await once(event + ":" + id))) return new Response("duplicate");',
    'if (!(await once(event + ":" + id))) return new Response("duplicate");\n  try { await dsReminders(); } catch (_) {}',
    "once")

# новый заказ исполнителям
rep('sb.from("masters").select("id,services").eq("approved", true)', 'sb.from("masters").select("id,services,name,prices").eq("approved", true)', "select masters")
rep('if (c) await send(c, "🆕 <b>Новое задание: " + esc(r.service) + "</b>\\n" + info + "\\n\\nОткликнуться: " + SITE + "/app.html#me");',
    'if (c) await dsSendOrder(c, r, m);', "new order send")

# отклик — клиенту
rep('if (c) await send(c, "💬 Новый отклик на «" + esc(r?.service) + "»: " + esc(m?.name) + (o.price ? ", " + esc(o.price) : "") + "\\nПосмотреть и выбрать: " + SITE + "/app.html#me");',
    'if (c) await tg("sendMessage", { chat_id: c, parse_mode: "HTML", disable_web_page_preview: true, text: "💬 <b>Новый отклик</b> на заказ №" + o.request_id + " · " + esc(r?.service) + "\\n<b>Исполнитель</b> - " + esc(m?.name) + (o.price ? "\\n<b>Цена</b> - " + esc(o.price) : ""), reply_markup: { inline_keyboard: [[{ text: "Посмотреть отклики", url: SITE + "/app.html#me" }]] } });',
    "offer")

# сообщение в чате
rep('if (c) await send(c, "✉️ Сообщение по заявке №" + msg.request_id + " (" + esc(r?.service) + "):\\n" + esc(String(msg.body).slice(0, 500)) + "\\n\\n↩️ Ответьте здесь — текст уйдёт в чат.\\nОткрыть чат: " + SITE + "/app.html#me");',
    'if (c) { const toMaster = to === msg.master_id; await tg("sendMessage", { chat_id: c, ...dsChatMsg({ id: msg.request_id, service: r?.service }, toMaster ? "клиента" : "исполнителя", msg.body, toMaster) }); }',
    "chat message")

# выбран исполнитель — остальным «исполнитель уже найден»
rep('if (c) await send(c, "✅ Вас выбрали исполнителем: «" + esc(r?.service) + "», " + esc(r?.city) + ".\\nКонтакты клиента в кабинете: " + SITE + "/app.html#me");',
    'if (c) await tg("sendMessage", { chat_id: c, parse_mode: "HTML", disable_web_page_preview: true, text: "✅ <b>Вас выбрали исполнителем</b> по заказу №" + id + " · " + esc(r?.service) + "\\n📍 " + esc(r?.city) + "\\n\\nКонтакты клиента — в кабинете.", reply_markup: { inline_keyboard: [[{ text: "Открыть заказ", url: SITE + "/app.html#pro" }]] } });\n    try { await dsCloseOrder(Number(id), r?.master_id ?? null); } catch (_) {}',
    "assigned")

# слово «мастер» в текстах бота (кроме названия услуги «Мастер на час»)
import re
def fix(m):
    t = m.group(0)
    if "Мастер на час" in t or "мастер на час" in t: return t
    for a, b in [("мастерам", "исполнителям"), ("мастеров", "исполнителей"), ("мастеру", "исполнителю"), ("мастера", "исполнителя"), ("Мастер", "Исполнитель"), ("мастер", "исполнитель")]:
        t = re.sub(r"(?<![А-Яа-яЁё])" + a + r"(?![А-Яа-яЁё])", b, t)
    return t
s = "\n".join(l if ("stems(" in l or re.search(r"/[a-zа-я|^\\]+/i", l)) else re.sub(r'"[^"\n]*[Мм]астер[^"\n]*"', fix, l) for l in s.split("\n"))
open(p, "w", encoding="utf-8").write(s)
print("установлено")
