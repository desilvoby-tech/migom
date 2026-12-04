# desilvo (04.12.2026, ЗАМ): «Вас выбрали исполнителем» — как у redsale: сразу второе сообщение
# «📞 Контакты клиента по заказу №…» с именем и телефоном клиента (раньше было «Контакты клиента — в кабинете»).
# Запуск из tools/tg-assigned-contacts.sh: python3 tg-assigned-contacts.py /opt/sb-desilvo/volumes/functions/tg/index.ts
import re, sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
if "dsAssigned (04.12.2026)" in s:
    print("уже установлено"); sys.exit(0)

HELPERS = r'''
// ================= dsAssigned (04.12.2026): контакты клиента исполнителю, как у redsale =================
function dsTel(ph: string): string {
  const d = String(ph || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("375")) return "+" + d;
  if (d.length === 11 && d.startsWith("80")) return "+375" + d.slice(2);
  if (d.length === 9) return "+375" + d;
  return String(ph || "").trim();
}
async function dsAssigned(c: number, rid: number, r0: any) {
  let r: any = r0;
  try {
    if (!r || r.contact_phone === undefined) {
      const { data } = await sb.from("requests").select("*").eq("id", rid).maybeSingle();
      if (data) r = data;
    }
  } catch (_) {}
  const svc = esc(r?.service || "");
  const kb = { inline_keyboard: [[{ text: "Открыть заказ", url: SITE + "/app.html#pro" }, { text: "Написать в чате", url: SITE + "/app.html#pro" }]] };
  await tg("sendMessage", { chat_id: c, parse_mode: "HTML", disable_web_page_preview: true,
    text: "✅ <b>Вас выбрали исполнителем</b> по заказу №" + rid + " · " + svc + (r?.city ? "\n📍 " + esc(r.city) : "") });
  const ph = dsTel(r?.contact_phone || "");
  const L: string[] = ["📞 <b>Контакты клиента</b> по заказу №" + rid + ", " + svc + "."];
  if (r?.contact_name) L.push("👤 " + esc(r.contact_name));
  if (ph) {
    L.push(esc(ph));
    L.push("Позвоните клиенту и договоритесь о выполнении услуги.");
    L.push("После звонка напишите в чате заказа на сайте, о чём договорились.");
  } else {
    L.push("Клиент не указал телефон — напишите ему в чате заказа на сайте.");
  }
  if (r?.address || r?.city) L.push("", "<b>Адрес встречи</b> - " + esc(["Беларусь", r?.city, r?.address].filter(Boolean).join(", ")));
  await tg("sendMessage", { chat_id: c, parse_mode: "HTML", disable_web_page_preview: true, text: L.join("\n"), reply_markup: kb });
}
'''

pat = re.compile(r'if \(c\) await tg\("sendMessage", \{[^\n]*?Вас выбрали исполнителем[^\n]*?Контакты клиента — в кабинете\.[^\n]*?\}\]\] \} \}\);')
m = pat.search(s)
if not m:
    pat2 = re.compile(r'if \(c\) await send\(c, "✅ Вас выбрали исполнителем[^\n]*?\);')
    m = pat2.search(s)
if not m:
    print("НЕ НАЙДЕНО: сообщение «Вас выбрали исполнителем»"); sys.exit(1)
# переменная номера заказа в этом месте
idvar = "id"
if "№\" + id " not in m.group(0) and "№\" + id+" not in m.group(0):
    mm = re.search(r'№" \+ ([A-Za-z_][\w.?]*)', m.group(0))
    if mm: idvar = mm.group(1)
s = s[:m.start()] + 'if (c) await dsAssigned(c, Number(' + idvar + '), r);' + s[m.end():]
if "Deno.serve(async (req) => {" not in s:
    print("НЕ НАЙДЕНО: Deno.serve"); sys.exit(1)
s = s.replace("Deno.serve(async (req) => {", HELPERS + "\nDeno.serve(async (req) => {", 1)
open(p, "w", encoding="utf-8").write(s)
print("установлено (номер заказа: " + idvar + ")")
