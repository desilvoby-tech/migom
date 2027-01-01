# desilvo (01.01.2027): сообщение исполнителю от администратора через @desilvo_bot; ответ исполнителя приходит администраторам.
import sys
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
if "dsAdminMsg" in s: print("уже установлено"); sys.exit(0)
def rep(a,b,name):
    global s
    if s.count(a)!=1: print("НЕ НАЙДЕНО (или не одно):",name,s.count(a)); sys.exit(1)
    s=s.replace(a,b,1)
# 1) отправка с сайта: только вошедший администратор
rep('  if (body.action === "phone_start") {','''  // dsAdminMsg (01.01.2027): сообщение исполнителю из админки
  if (body.action === "admin_message") {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "");
    const { data: ud } = await sb.auth.getUser(jwt);
    const uid = ud?.user?.id;
    if (!uid) return Response.json({ status: "need_login" }, { status: 401, headers: CORS });
    const { data: me } = await sb.from("profiles").select("role").eq("id", uid).maybeSingle();
    if (me?.role !== "admin") return Response.json({ status: "forbidden" }, { status: 403, headers: CORS });
    const text = String(body.text || "").trim();
    if (!text || text.length > 3000) return Response.json({ status: "bad_text" }, { headers: CORS });
    const to = await chatOf(String(body.user_id || ""));
    if (!to) return Response.json({ status: "no_bot" }, { headers: CORS });
    const r = await tg("sendMessage", { chat_id: to, text: ADMIN_MSG_HEAD + "\\n\\n" + text, disable_web_page_preview: true, reply_markup: { force_reply: true, input_field_placeholder: "Ваш ответ" } });
    return Response.json(r?.ok ? { status: "sent" } : { status: "error", message: r?.description || "" }, { headers: CORS });
  }
  if (body.action === "phone_start") {''',"phone_start")
# сайт передаёт вход в заголовке authorization — браузеру нужно явное разрешение
s=s.replace('"Access-Control-Allow-Headers": "content-type"','"Access-Control-Allow-Headers": "authorization, content-type"')
# 2) ответ исполнителя на такое сообщение — администраторам
rep('Deno.serve(async (req) => {','''const ADMIN_MSG_HEAD = "✉️ Сообщение от администратора desilvo.by";
async function dsAdminReply(m: any): Promise<boolean> {
  const rt = m?.reply_to_message;
  if (!m?.text || !rt?.from?.is_bot || !String(rt.text || "").startsWith(ADMIN_MSG_HEAD)) return false;
  const { data: pr } = await sb.from("profiles").select("name,phone").eq("tg_chat_id", m.chat.id).limit(1).maybeSingle();
  const { data: ad } = await sb.from("profiles").select("tg_chat_id").eq("role", "admin").not("tg_chat_id", "is", null);
  const nick = m.from?.username ? " · @" + m.from.username : "";
  let ok = false;
  for (const c of new Set((ad || []).map((x: any) => x.tg_chat_id))) {
    const r = await send(c as number, "💬 <b>Ответ исполнителя</b> " + esc(pr?.name || m.from?.first_name || "") + (pr?.phone ? " · " + esc(pr.phone) : "") + esc(nick) + "\\n\\n" + esc(String(m.text).slice(0, 3000)));
    ok = ok || !!r?.ok;
  }
  await send(m.chat.id, ok ? "✅ Ответ передан администратору desilvo.by." : "Не получилось передать ответ. Напишите, пожалуйста, через " + SITE);
  return true;
}

Deno.serve(async (req) => {''',"Deno.serve")
# ссылку на анкету после передачи администратору обрабатывает прежний перенос анкет
rep('    const m = body.message;\n','    const m = body.message;\n    if (m && await dsAdminReply(m)) {\n      const al = parseLink(String(m.text));\n      if (al) await rsStart(m.chat.id, m.from, al.src, al.id);\n      return new Response("ok");\n    }\n',"const m")
open(p,"w",encoding="utf-8").write(s); print("установлено")
