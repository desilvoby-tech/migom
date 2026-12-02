# desilvo (02.12.2026, v2): подключение бота = сразу запрос номера; если бот уже подключён — кнопка приходит в бот.
import sys
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
if "dsVerify2" in s: print("уже установлено"); sys.exit(0)
if "dsVerify (02.12.2026)" not in s: print("НЕТ первой части подтверждения номера"); sys.exit(1)
def rep(a,b,name):
    global s
    if a not in s: print("НЕ НАЙДЕНО:",name); sys.exit(1)
    s=s.replace(a,b,1)
KB='reply_markup: { keyboard: [[{ text: "📱 Поделиться номером", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true }'
rep('''    const code = crypto.randomUUID().replace(/-/g, "");
    await sb.from("login_codes").insert({ code, pv_user: uid });''','''    const code = crypto.randomUUID().replace(/-/g, "");
    if (pr?.tg_chat_id) { // dsVerify2: бот уже подключён — кнопку присылает сам бот
      await sb.from("login_codes").insert({ code, pv_user: uid, chat_id: pr.tg_chat_id });
      await tg("sendMessage", { chat_id: pr.tg_chat_id, text: "📱 Подтвердите номер телефона для desilvo.by — нажмите «Поделиться номером» ниже. Номер должен совпадать с номером в Telegram.", '''+KB+''' });
      return Response.json({ status: "sent", link: "https://t.me/desilvo_bot" }, { headers: CORS });
    }
    await sb.from("login_codes").insert({ code, pv_user: uid });''',"verify_start")
rep('''      const { data } = await sb.from("profiles").update({ tg_chat_id: chat }).eq("tg_code", code).select("name").maybeSingle();
      await send(chat, data
        ? "Готово! Уведомления «desilvo» подключены" + (data.name ? ", " + esc(data.name) : "") + ".\\nОтключить: /stop"
        : "Ссылка не подошла. Откройте кабинет на " + SITE + " и нажмите «Подключить Telegram» ещё раз.");''','''      const { data } = await sb.from("profiles").update({ tg_chat_id: chat }).eq("tg_code", code).select("id,name,phone_verified").maybeSingle();
      await send(chat, data
        ? "Готово! Уведомления «desilvo» подключены" + (data.name ? ", " + esc(data.name) : "") + ".\\nОтключить: /stop"
        : "Ссылка не подошла. Откройте кабинет на " + SITE + " и нажмите «Подключить Telegram» ещё раз.");
      if (data && !data.phone_verified) {
        await sb.from("login_codes").insert({ code: crypto.randomUUID().replace(/-/g, ""), pv_user: data.id, chat_id: chat });
        await tg("sendMessage", { chat_id: chat, text: "📱 И подтвердите номер телефона — нажмите «Поделиться номером». Без этого на desilvo.by нельзя писать сообщения.", '''+KB+''' });
      }''',"link uuid")
open(p,"w",encoding="utf-8").write(s); print("установлено")
