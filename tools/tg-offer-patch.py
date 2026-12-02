# desilvo (02.12.2026): отклик на заказ прямо в Telegram-боте — «✅ Откликнуться» → цена/комментарий → отклик клиенту.
import sys
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
if "dsOffer (02.12.2026)" in s: print("уже установлено"); sys.exit(0)
def rep(a,b,name):
    global s
    if a not in s: print("НЕ НАЙДЕНО:",name); sys.exit(1)
    s=s.replace(a,b,1)
rep('{ text: "✅ Откликнуться", url: SITE + "/app.html#pro" }','{ text: "✅ Откликнуться", callback_data: "of:" + r.id }',"button")
H=r'''
// ================= dsOffer (02.12.2026): отклик из бота =================
const DS_OF_MARK = "💬 Отклик на заказ №";
async function dsOfMaster(chat: number) {
  const { data } = await sb.from("masters").select("id,name").eq("telegram_chat_id", chat).limit(1).maybeSingle();
  return data;
}
async function dsOfCallback(q: any) {
  const d = String(q.data), chat = q.message?.chat?.id, quick = d.startsWith("ofq:");
  const rid = Number(d.split(":")[1]);
  const ans = (t: string) => tg("answerCallbackQuery", { callback_query_id: q.id, text: t, show_alert: t.length > 60 });
  const ms = await dsOfMaster(chat);
  if (!ms) return ans("Профиль исполнителя не привязан к этому Telegram. Откликнитесь на сайте: " + SITE + "/app.html#pro");
  const { data: r } = await sb.from("requests").select("id,service,status,master_id").eq("id", rid).maybeSingle();
  if (!r || r.master_id) return ans("🔒 Исполнитель на этот заказ уже найден.");
  const { data: ex } = await sb.from("offers").select("id").eq("request_id", rid).eq("master_id", ms.id).limit(1);
  if (ex && ex.length) return ans("Вы уже откликнулись на этот заказ.");
  if (quick) return dsOfSave(chat, ms, r, null, null, q.id);
  await tg("answerCallbackQuery", { callback_query_id: q.id });
  await tg("sendMessage", { chat_id: chat, parse_mode: "HTML", text: DS_OF_MARK + rid + " · " + esc(r.service) + "\n\nНапишите ответом на это сообщение <b>цену</b> и, если нужно, комментарий. Например:\n<i>50 руб. Могу сегодня после 18:00</i>",
    reply_markup: { force_reply: true, input_field_placeholder: "Цена и комментарий" } });
  await tg("sendMessage", { chat_id: chat, text: "Или отправьте отклик без цены:", reply_markup: { inline_keyboard: [[{ text: "Откликнуться — цена договорная", callback_data: "ofq:" + rid }]] } });
}
async function dsOfSave(chat: number, ms: any, r: any, price: string | null, msg: string | null, cbId?: string) {
  const { error } = await sb.from("offers").insert({ request_id: r.id, master_id: ms.id, price, message: msg });
  const t = error ? "Не удалось отправить отклик: " + error.message : "✅ Отклик на заказ №" + r.id + " отправлен клиенту." + (price ? " Цена: " + price + "." : "") + "\nКогда клиент ответит или выберет вас — сообщение придёт сюда.";
  if (cbId) await tg("answerCallbackQuery", { callback_query_id: cbId, text: error ? "Ошибка" : "Отклик отправлен" });
  await send(chat, esc(t));
}
async function dsOfReply(m: any) {
  const rt = String(m.reply_to_message?.text || "");
  if (!rt.startsWith(DS_OF_MARK)) return false;
  const rid = Number((rt.match(/№(\d+)/) || [])[1]);
  const ms = await dsOfMaster(m.chat.id);
  if (!ms) { await send(m.chat.id, "Профиль исполнителя не привязан к этому Telegram."); return true; }
  const { data: r } = await sb.from("requests").select("id,service,master_id").eq("id", rid).maybeSingle();
  if (!r || r.master_id) { await send(m.chat.id, "🔒 Исполнитель на этот заказ уже найден."); return true; }
  const { data: ex } = await sb.from("offers").select("id").eq("request_id", rid).eq("master_id", ms.id).limit(1);
  if (ex && ex.length) { await send(m.chat.id, "Вы уже откликнулись на этот заказ."); return true; }
  const t = String(m.text).trim();
  const pm = t.match(/^(от\s*)?\d[\d\s.,]*\s*(р(уб)?\.?|byn|б)?/i);
  const price = pm ? pm[0].trim().replace(/\s+/g, " ") : null;
  const msg = (pm ? t.slice(pm[0].length) : t).replace(/^[\s.,;:-]+/, "").trim() || null;
  await dsOfSave(m.chat.id, ms, r, price, msg);
  return true;
}
'''
rep("Deno.serve(async (req) => {", H + "\nDeno.serve(async (req) => {", "serve")
rep('if (String(body.callback_query.data || "").startsWith("rem:")) await dsRemCallback(body.callback_query);',
    'if (/^ofq?:/.test(String(body.callback_query.data || ""))) await dsOfCallback(body.callback_query);\n      else if (String(body.callback_query.data || "").startsWith("rem:")) await dsRemCallback(body.callback_query);',"callback")
rep('if (m && m.text && !String(m.text).startsWith("/") && await dsReply(m)) return new Response("ok");',
    'if (m && m.text && !String(m.text).startsWith("/") && await dsOfReply(m)) return new Response("ok");\n    if (m && m.text && !String(m.text).startsWith("/") && await dsReply(m)) return new Response("ok");',"reply")
open(p,"w",encoding="utf-8").write(s); print("установлено")
