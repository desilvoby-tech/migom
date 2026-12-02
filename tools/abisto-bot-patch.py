# abisto (02.12.2026): сообщения покупателей/продавцов в Telegram с ответом прямо из бота + подтверждение номера («Поделиться номером»).
import sys
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
if "abMsg (02.12.2026)" in s: print("уже установлено"); sys.exit(0)
def rep(a,b,name):
    global s
    if a not in s: print("НЕ НАЙДЕНО:",name); sys.exit(1)
    s=s.replace(a,b,1)
H=r'''
// ================= abMsg (02.12.2026): чат через бота и подтверждение номера =================
const AB_MARK = "чат №";
async function abChatOf(uid: string) {
  const { data } = await sb.from("profiles").select("tg_chat_id,notify_chat_id").eq("id", uid).maybeSingle();
  return data?.notify_chat_id || data?.tg_chat_id || null;
}
async function abMsgNew(id: number) {
  const { data: m } = await sb.from("messages").select("*").eq("id", id).maybeSingle();
  if (!m) return json({ status: "skip" });
  const { data: c } = await sb.from("conversations").select("*").eq("id", m.conversation_id).maybeSingle();
  if (!c) return json({ status: "skip" });
  const to = m.sender_id === c.buyer_id ? c.seller_id : c.buyer_id;
  const chat = await abChatOf(to);
  if (!chat) return json({ status: "no_chat" });
  const { error: dup } = await sb.from("notify_log").insert({ key: "msg:" + id });
  if (dup) return json({ status: "dup" });
  const { data: fr } = await sb.from("profiles").select("name,shop_name").eq("id", m.sender_id).maybeSingle();
  const who = (fr?.shop_name || fr?.name || "Пользователь");
  const role = m.sender_id === c.buyer_id ? "покупателя" : "продавца";
  await tg("sendMessage", { chat_id: chat, parse_mode: "HTML", disable_web_page_preview: true,
    text: "✉️ Сообщение от " + role + " <b>" + esc(who) + "</b>\nпо объявлению «" + esc(c.ad_title || "") + "», " + AB_MARK + c.id + "\n\n" + esc(String(m.body).slice(0, 1500)) + "\n\n<i>↩️ Ответьте на это сообщение — текст уйдёт в чат на сайте.</i>",
    reply_markup: { inline_keyboard: [[{ text: "Открыть чат", url: SITE + "/#chat/" + c.id }, { text: "Объявление", url: SITE + "/#ad/" + c.ad_id }]] } });
  return json({ status: "ok" });
}
async function abReply(m: any) {
  const rt = String(m.reply_to_message?.text || "");
  const cid = Number((rt.match(/чат №(\d+)/) || [])[1]);
  if (!cid) return false;
  const chat = m.chat.id;
  const { data: c } = await sb.from("conversations").select("*").eq("id", cid).maybeSingle();
  if (!c) { await send(chat, "Чат не найден."); return true; }
  const { data: ps } = await sb.from("profiles").select("id").in("id", [c.buyer_id, c.seller_id]).or("tg_chat_id.eq." + chat + ",notify_chat_id.eq." + chat);
  const me = (ps || [])[0];
  if (!me) { await send(chat, "Этот Telegram не привязан к участнику чата. Ответьте на сайте: " + SITE + "/#chat/" + cid); return true; }
  const { data: pv } = await sb.from("profiles").select("phone_verified").eq("id", me.id).maybeSingle();
  if (pv && pv.phone_verified === false) { await abAskPhone(chat, "Чтобы писать сообщения, подтвердите номер телефона кнопкой ниже, затем ответьте ещё раз."); await sb.from("login_codes").insert({ code: crypto.randomUUID().replace(/-/g, ""), pv_user: me.id, chat_id: chat }); return true; }
  const { error } = await sb.from("messages").insert({ conversation_id: cid, sender_id: me.id, body: String(m.text).slice(0, 2000) });
  await send(chat, error ? "Не удалось отправить: " + esc(error.message) : "✅ Отправлено в чат.");
  return true;
}
async function abAskPhone(chat: number, text: string) {
  await tg("sendMessage", { chat_id: chat, text, reply_markup: { keyboard: [[{ text: "📱 Поделиться номером", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
}
async function abContact(m: any) {
  const chat = m.chat.id;
  if (m.contact.user_id !== m.from?.id) { await send(chat, "Отправьте, пожалуйста, свой номер кнопкой «📱 Поделиться номером»."); return; }
  const phone = "+" + String(m.contact.phone_number).replace(/\D/g, "");
  const { data: pv } = await sb.from("login_codes").select("code,pv_user").eq("chat_id", chat).not("pv_user", "is", null).or("used.is.null,used.eq.false").gte("created_at", new Date(Date.now() - 30 * 60e3).toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  let uid = pv?.pv_user;
  if (!uid) { const { data: pr } = await sb.from("profiles").select("id").or("tg_chat_id.eq." + chat + ",notify_chat_id.eq." + chat).limit(1).maybeSingle(); uid = pr?.id; }
  if (!uid) { await tg("sendMessage", { chat_id: chat, text: "Не нашли ваш аккаунт Абисто. Нажмите «Подтвердить через Telegram» в чате на сайте " + SITE, reply_markup: { remove_keyboard: true } }); return; }
  await sb.from("profiles").update({ phone_verified: true, verified_phone: phone }).eq("id", uid);
  if (pv) await sb.from("login_codes").update({ used: true }).eq("code", pv.code);
  await tg("sendMessage", { chat_id: chat, text: "✅ Номер " + phone + " подтверждён. Вернитесь на abisto.by — теперь можно писать сообщения.", reply_markup: { remove_keyboard: true } });
}
'''
rep("Deno.serve(async (req) => {", H + "\nDeno.serve(async (req) => {", "serve")
rep('  // 2b. новое объявление → уведомления по сохранённым поискам','''  // abMsg: новое сообщение в чате → в Telegram получателю
  if (body.event === "msg_new") return abMsgNew(Number(body.id));
  // abMsg: подтверждение номера для сообщений
  if (body.action === "verify_start") {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "");
    const { data: ud } = await sb.auth.getUser(jwt);
    if (!ud?.user) return json({ status: "error", message: "not signed in" }, 401);
    const { data: pr } = await sb.from("profiles").select("phone_verified").eq("id", ud.user.id).maybeSingle();
    if (pr?.phone_verified) return json({ status: "ok" });
    const code = crypto.randomUUID().replace(/-/g, "");
    const { error } = await sb.from("login_codes").insert({ code, pv_user: ud.user.id });
    if (error) return json({ status: "error", message: error.message }, 500);
    return json({ status: "link", link: "https://t.me/" + BOT + "?start=pv_" + code });
  }

  // 2b. новое объявление → уведомления по сохранённым поискам''',"event ad_new")
rep('''    const m = body.message;
    if (!m?.text) return new Response("ok");''','''    const m = body.message;
    if (m?.contact) { await abContact(m); return new Response("ok"); }
    if (m?.text && m.reply_to_message && !String(m.text).startsWith("/") && await abReply(m)) return new Response("ok");
    if (!m?.text) return new Response("ok");''',"message")
rep('''    if (cmd === "/start" && arg && arg.startsWith("login_")) {''','''    if (cmd === "/start" && arg && arg.startsWith("pv_")) {
      const { data } = await sb.from("login_codes").update({ chat_id: chat, tg_user: m.from }).eq("code", arg.slice(3)).not("pv_user", "is", null).select("code").maybeSingle();
      if (data) await abAskPhone(chat, "📱 Чтобы подтвердить номер телефона для Абисто, нажмите кнопку «Поделиться номером» ниже.");
      else await send(chat, "Ссылка устарела. Нажмите «Подтвердить через Telegram» на сайте ещё раз.");
      return new Response("ok");
    }
    if (cmd === "/start" && arg && arg.startsWith("login_")) {''',"start login")
open(p,"w",encoding="utf-8").write(s); print("установлено")
