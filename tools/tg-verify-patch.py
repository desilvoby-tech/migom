# desilvo (02.12.2026): подтверждение номера через Telegram-бота для отправки сообщений.
import sys
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
if "dsVerify (02.12.2026)" in s: print("уже установлено"); sys.exit(0)
def rep(a,b,name):
    global s
    if a not in s: print("НЕ НАЙДЕНО:",name); sys.exit(1)
    s=s.replace(a,b,1)
# 1) старт подтверждения с сайта (нужен вход пользователя)
rep('  if (body.action === "phone_start") {','''  // dsVerify (02.12.2026): подтверждение номера для сообщений
  if (body.action === "verify_start") {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "");
    const { data: ud } = await sb.auth.getUser(jwt);
    const uid = ud?.user?.id;
    if (!uid) return Response.json({ status: "need_login" }, { status: 401, headers: CORS });
    const { data: pr } = await sb.from("profiles").select("phone_verified,tg_chat_id").eq("id", uid).maybeSingle();
    if (pr?.phone_verified) return Response.json({ status: "ok" }, { headers: CORS });
    if (pr?.tg_chat_id) {
      const { data: tp } = await sb.from("tg_phones").select("phone").eq("chat_id", pr.tg_chat_id).maybeSingle();
      if (tp) { await sb.from("profiles").update({ phone_verified: true, phone: "+" + tp.phone }).eq("id", uid); return Response.json({ status: "ok" }, { headers: CORS }); }
    }
    const code = crypto.randomUUID().replace(/-/g, "");
    await sb.from("login_codes").insert({ code, pv_user: uid });
    return Response.json({ status: "link", link: "https://t.me/desilvo_bot?start=pv_" + code }, { headers: CORS });
  }
  if (body.action === "phone_start") {''',"verify_start")
# 2) /start pv_…
rep('    if (cmd === "/start" && code && code.startsWith("login_")) {','''    if (cmd === "/start" && code && code.startsWith("pv_")) {
      const { data } = await sb.from("login_codes").update({ chat_id: chat, tg_user: m.from }).eq("code", code.slice(3)).not("pv_user", "is", null).select("code").maybeSingle();
      if (!data) { await send(chat, "Ссылка устарела. Нажмите «Подтвердить через Telegram» на сайте ещё раз."); return new Response("ok"); }
      await tg("sendMessage", { chat_id: chat, text: "📱 Чтобы подтвердить номер телефона для desilvo.by, нажмите кнопку «Поделиться номером» ниже.", reply_markup: { keyboard: [[{ text: "📱 Поделиться номером", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
      return new Response("ok");
    }
    if (cmd === "/start" && code && code.startsWith("login_")) {''',"start pv")
# 3) контакт — подтверждаем номер пользователя сайта
rep('      await sb.from("tg_phones").upsert({ phone, chat_id: m.chat.id, tg_user: m.from, updated_at: new Date().toISOString() });','''      await sb.from("tg_phones").upsert({ phone, chat_id: m.chat.id, tg_user: m.from, updated_at: new Date().toISOString() });
      const { data: pv } = await sb.from("login_codes").select("code,pv_user").eq("chat_id", m.chat.id).not("pv_user", "is", null).or("used.is.null,used.eq.false").gte("created_at", new Date(Date.now() - 30 * 60e3).toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (pv) {
        await sb.from("profiles").update({ phone: "+" + phone, phone_verified: true }).eq("id", pv.pv_user);
        await sb.from("login_codes").update({ used: true }).eq("code", pv.code);
        await tg("sendMessage", { chat_id: m.chat.id, text: "✅ Номер +" + phone + " подтверждён. Вернитесь на desilvo.by — теперь можно писать сообщения.", reply_markup: { remove_keyboard: true } });
        return new Response("ok");
      }''',"contact")
open(p,"w",encoding="utf-8").write(s); print("установлено")
