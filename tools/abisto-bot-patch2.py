# abisto (02.12.2026, v2): подключённый бот = сразу запрос номера; номер из Telegram становится телефоном профиля.
import sys
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
if "abMsg2" in s: print("уже установлено"); sys.exit(0)
if "abMsg (02.12.2026)" not in s: print("НЕТ первой части — сначала abisto-phone-chat-patch.sh"); sys.exit(1)
def rep(a,b,name):
    global s
    if a not in s: print("НЕ НАЙДЕНО:",name); sys.exit(1)
    s=s.replace(a,b,1)
# 1) номер из Telegram записываем и как телефон профиля
rep('await sb.from("profiles").update({ phone_verified: true, verified_phone: phone }).eq("id", uid);',
    'await sb.from("profiles").update({ phone_verified: true, verified_phone: phone, phone }).eq("id", uid); // abMsg2',"contact")
# 2) verify_start: если бот уже подключён — бот сам присылает кнопку «Поделиться номером»
rep('''    if (pr?.phone_verified) return json({ status: "ok" });
    const code = crypto.randomUUID().replace(/-/g, "");''','''    if (pr?.phone_verified) return json({ status: "ok" });
    const code = crypto.randomUUID().replace(/-/g, "");
    { const ch = await abChatOf(ud.user.id);
      if (ch) { await sb.from("login_codes").insert({ code, pv_user: ud.user.id, chat_id: ch });
        await abAskPhone(ch, "📱 Подтвердите номер телефона для Абисто — нажмите кнопку «Поделиться номером» ниже. Номер должен совпадать с номером в Telegram.");
        return json({ status: "sent", link: "https://t.me/" + BOT }); } }''',"verify_start")
# 3) при подключении бота сразу просим номер (после сообщения «Telegram подключён»)
rep('Нажмите «Подключить Telegram» на сайте ещё раз.");','''Нажмите «Подключить Telegram» на сайте ещё раз.");
      if (ok) { const { data: pv0 } = await sb.from("profiles").select("phone_verified").eq("id", lc.link_user).maybeSingle();
        if (!pv0?.phone_verified) { await sb.from("login_codes").insert({ code: crypto.randomUUID().replace(/-/g, ""), pv_user: lc.link_user, chat_id: chat });
          await abAskPhone(chat, "📱 И подтвердите номер телефона — нажмите «Поделиться номером». Без этого на Абисто нельзя писать сообщения."); } }''',"link")
open(p,"w",encoding="utf-8").write(s); print("установлено")
