// Edge Function "mail-notify" v3.1 (04.12.2026, ЗАМ) — уведомления desilvo.by и abisto.by на почту.
// v3.2 (27.12.2026): masters:welcome — анкету одобрили или забрали по коду → исполнителю один раз приходит список
//   открытых заявок (до 5) по его услугам и городам: в Telegram, а если он не подключён — на почту.
// v3.1 (решение владельца 04.12.2026, 14:30): Telegram не подключён → уведомления на почту;
//   Telegram подключён → на почту только важное (urgent): «Вас выбрали исполнителем» с контактами клиента.
//   MAIL_ALWAYS="1" — вернуть v3 (писать на почту всем, и с Telegram тоже).
// Основа — v2 (Nout-4 / Nout-5, 03.12.2026). Что нового в v3 (решение владельца 04.12.2026):
//   • Telegram не подключён → уведомления приходят на почту.
//   • Telegram подключён → и на почту, и в Telegram (раньше почта таким не писалась).
//   • Куда присылать, человек выбирает сам в настройках сайта:
//       исполнитель — по каждому событию столбец «Почта» (master_settings.email_new / email_chat / email_reviews),
//                     столбец «Telegram» — как раньше (notify_new / notify_chat / notify_reviews);
//       клиент — общий переключатель «Уведомления на почту» (mail_prefs.enabled; та же галочка, что ссылка «Отписаться»).
//   • Новые письма: отклик исполнителя (клиенту), «Вас выбрали исполнителем» с контактами клиента (исполнителю), новый отзыв (исполнителю).
// Ставится скриптом tools/notify-channels.sh (репозиторий migom).
//
// Переменные окружения контейнера functions (скрипт вписывает их сам):
//   MAIL_SITE=desilvo, SMTP_HOST/PORT/USER/PASS (Brevo), MAIL_FROM, SMTP_SENDER_NAME, MAIL_NOTIFY_SECRET, MAIL_FN_URL
//   MAIL_SKIP_IF_TG="1" — не писать тем, у кого есть Telegram, даже важное
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY — уже есть в контейнере.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import nodemailer from "npm:nodemailer@6.9.16";

const env = (k: string, d = "") => Deno.env.get(k) || d;
const SITE = env("MAIL_SITE", env("SITE", "desilvo")).toLowerCase() === "abisto" ? "abisto" : "desilvo";
const SITE_URL = SITE === "desilvo" ? "https://desilvo.by" : "https://abisto.by";
const SITE_NAME = SITE === "desilvo" ? "desilvo" : "Абисто";
const SMTP_PORT = +env("SMTP_PORT", "587");
const mailer = nodemailer.createTransport({
  host: env("SMTP_HOST"),
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  requireTLS: SMTP_PORT !== 465,
  auth: { user: env("SMTP_USER"), pass: env("SMTP_PASS") },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 30000,
});
const FROM_EMAIL = env("MAIL_FROM") || env("SMTP_ADMIN_EMAIL");
const FROM_NAME = env("SMTP_SENDER_NAME") || env("MAIL_FROM_NAME") || SITE_NAME;
const SECRET = env("MAIL_NOTIFY_SECRET") || env("NOTIFY_SECRET");
const FN_URL = env("MAIL_FN_URL") || env("PUBLIC_FN_URL");
const SKIP_IF_TG = env("MAIL_SKIP_IF_TG") === "1";
const MAIL_ALWAYS = env("MAIL_ALWAYS") === "1";
const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const cut = (s: unknown, n = 300) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const page = (body: string, status = 200) => new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(SITE_NAME)}</title><body style="font-family:Arial,sans-serif;max-width:520px;margin:40px auto;padding:0 16px;color:#222">${body}<p style="margin-top:28px"><a href="${SITE_URL}">${SITE_URL.replace("https://", "")}</a></p></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
const btn = (t: string) => `<button type="submit" style="background:#4BAE2F;color:#fff;border:0;padding:10px 18px;border-radius:8px;font-size:15px;cursor:pointer">${t}</button>`;
const tel = (ph: unknown) => {
  const d = String(ph ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("375")) return "+" + d;
  if (d.length === 11 && d.startsWith("80")) return "+375" + d.slice(2);
  if (d.length === 9) return "+375" + d;
  return String(ph ?? "").trim();
};

// Почта получателя, если ему можно и нужно писать; иначе null.
async function recipient(userId: string | null | undefined, urgent = false) {
  if (!userId) return null;
  const { data, error } = await sb.auth.admin.getUserById(userId);
  const u = data?.user;
  if (error || !u?.email || !(u.email_confirmed_at || (u as { confirmed_at?: string }).confirmed_at)) return null;
  if (/@telegram\./i.test(u.email)) return null; // технический адрес входа через Telegram — писать некуда
  if (SKIP_IF_TG || (!MAIL_ALWAYS && !urgent)) { // есть Telegram → письмо только важное
    const { data: p } = await sb.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (p && (p.tg_chat_id || p.notify_chat_id)) return null;
    if (SITE === "desilvo") {
      const { data: m } = await sb.from("masters").select("telegram_chat_id").eq("id", userId).maybeSingle();
      if (m?.telegram_chat_id) return null;
    }
  }
  let { data: pref } = await sb.from("mail_prefs").select("enabled,token").eq("user_id", userId).maybeSingle();
  if (!pref) {
    await sb.from("mail_prefs").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
    ({ data: pref } = await sb.from("mail_prefs").select("enabled,token").eq("user_id", userId).maybeSingle());
  }
  if (!pref || !pref.enabled) return null;
  return { email: u.email, token: pref.token as string };
}

// Настройки исполнителя: столбец «Почта» в таблице уведомлений. Нет строки/колонки — значит включено.
async function masterEmailOn(id: string, key: "email_new" | "email_chat" | "email_reviews") {
  const { data: s } = await sb.from("master_settings").select("*").eq("id", id).maybeSingle();
  if (!s) return true;
  if (key === "email_new" && s.paused === true) return false;
  return s[key] !== false;
}

async function claim(userId: string, thread: string, minutes = 15) {
  const { data, error } = await sb.rpc("mail_claim", { p_user: userId, p_thread: thread, p_minutes: minutes });
  if (error) console.error("mail_claim", error.message);
  return !error && data === true;
}
async function unclaim(userId: string, thread: string) {
  await sb.from("mail_sent").delete().eq("user_id", userId).eq("thread", thread);
}

// "" — отправлено; иначе текст ошибки
async function send(to: string, token: string | null, subject: string, lines: string[], btnText: string, btnUrl: string): Promise<string> {
  const unsub = token && FN_URL ? `${FN_URL}?unsub=${token}` : "";
  const htmlContent = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:560px">
${lines.filter(Boolean).map((l) => `<p style="margin:0 0 12px">${l}</p>`).join("\n")}
<p style="margin:20px 0"><a href="${btnUrl}" style="background:#4BAE2F;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">${esc(btnText)}</a></p>
<p style="font-size:12px;color:#888;margin-top:28px">Письмо отправлено автоматически сайтом ${esc(SITE_NAME)} (${SITE_URL.replace("https://", "")}).${SITE === "desilvo" ? " Если подключить Telegram, уведомления будут приходить туда, а на почту — только важные." : ""}${unsub ? `<br>
Не хотите получать письма? <a href="${unsub}" style="color:#888">Отписаться</a>.` : ""}</p></div>`;
  const text = htmlContent.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").replace(/\n[ \t]+/g, "\n").replace(/\n{3,}/g, "\n\n").trim() + `\n\n${btnText}: ${btnUrl}` + (unsub ? `\nОтписаться: ${unsub}` : "");
  try {
    await mailer.sendMail({
      from: { name: FROM_NAME, address: FROM_EMAIL },
      to, subject, text, html: htmlContent,
      headers: unsub ? { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {},
    });
    return "";
  } catch (e) {
    const msg = String((e as Error)?.message || e).replace(/\s+/g, " ").slice(0, 300);
    console.error("smtp", msg);
    return msg || "smtp error";
  }
}

// ---------- abisto.by: сообщение в чате объявления (оставлено из v2, на desilvo не используется) ----------
async function abistoMessage(id: number) {
  const { data: m } = await sb.from("messages").select("id,conversation_id,sender_id,body").eq("id", id).maybeSingle();
  if (!m) return "no message";
  const { data: c } = await sb.from("conversations").select("id,ad_id,ad_title,buyer_id,seller_id").eq("id", m.conversation_id).maybeSingle();
  if (!c) return "no conversation";
  const to = m.sender_id === c.seller_id ? c.buyer_id : c.seller_id;
  if (!to || to === m.sender_id) return "skip self";
  const isSeller = to === c.seller_id;
  const rc = await recipient(to);
  if (!rc) return "skip recipient";
  const th = "conv:" + c.id;
  if (!(await claim(to, th))) return "throttled";
  const title = c.ad_title || "объявление";
  const err = await send(rc.email, rc.token,
    isSeller ? `Новое сообщение по объявлению «${cut(title, 60)}»` : `Ответ продавца: «${cut(title, 60)}»`,
    [isSeller ? `Покупатель написал вам на Абисто по объявлению <b>«${esc(cut(title, 120))}»</b>:` : `Продавец ответил вам на Абисто по объявлению <b>«${esc(cut(title, 120))}»</b>:`,
     `<i>${esc(cut(m.body))}</i>`, "Ответить можно на сайте — войдите тем же адресом почты и откройте «Сообщения»."],
    "Открыть переписку", `${SITE_URL}/#chat/${c.id}`);
  if (err) { await unclaim(to, th); return "send failed: " + err; }
  return "sent";
}

// ---------- desilvo: сообщение в чате заявки → исполнителю или клиенту ----------
async function desilvoMessage(id: number) {
  const { data: m } = await sb.from("messages").select("id,request_id,master_id,sender_id,body").eq("id", id).maybeSingle();
  if (!m) return "no message";
  const { data: r } = await sb.from("requests").select("id,client_id,service,city").eq("id", m.request_id).maybeSingle();
  if (!r) return "no request";
  const toMaster = m.sender_id !== m.master_id;
  const to = toMaster ? m.master_id : r.client_id;
  if (!to || to === m.sender_id) return "skip self";
  if (toMaster && !(await masterEmailOn(to, "email_chat"))) return "master email off";
  const rc = await recipient(to);
  if (!rc) return "skip recipient";
  const th = `req:${r.id}:${m.master_id}`;
  if (!(await claim(to, th))) return "throttled";
  const err = await send(rc.email, rc.token,
    toMaster ? `Сообщение клиента по заказу №${r.id}: ${cut(r.service, 60)}` : `Ответ исполнителя по заявке №${r.id}: ${cut(r.service, 60)}`,
    [toMaster ? `✉️ Клиент написал вам по заказу №${r.id} <b>«${esc(cut(r.service, 100))}»</b>${r.city ? ", " + esc(r.city) : ""}:` : `✉️ Исполнитель ответил вам по заявке №${r.id} <b>«${esc(cut(r.service, 100))}»</b>:`,
     `<i>${esc(cut(m.body))}</i>`, "Ответить можно на сайте — войдите тем же адресом почты."],
    "Открыть сообщения", toMaster ? `${SITE_URL}/app.html#pro/msgs` : `${SITE_URL}/app.html#me`);
  if (err) { await unclaim(to, th); return "send failed: " + err; }
  return "sent";
}

// ---------- desilvo: новая заявка → исполнителю (лично ему или подходящим по услуге и городу). Телефон клиента НЕ отправляется ----------
async function desilvoRequest(id: number) {
  const { data: r } = await sb.from("requests").select("id,client_id,service,description,city,master_id,status,budget,when_text").eq("id", id).maybeSingle();
  if (!r) return "no request";
  let ids: string[] = [];
  if (r.master_id) ids = [r.master_id];
  else {
    if (r.status && r.status !== "new") return "not new";
    if (!r.service || !r.city) return "no service/city";
    const { data: ms } = await sb.from("masters").select("id").eq("approved", true).eq("blocked", false).eq("is_demo", false)
      .contains("services", [r.service]).contains("cities", [r.city]).limit(50);
    ids = (ms || []).map((x: { id: string }) => x.id);
  }
  let sent = 0;
  for (const mid of ids) {
    if (mid === r.client_id) continue;
    if (!(await masterEmailOn(mid, "email_new"))) continue;
    const rc = await recipient(mid);
    if (!rc) continue;
    const th = r.master_id ? `req:${r.id}:${mid}` : "feed";
    if (!(await claim(mid, th))) continue;
    const err = await send(rc.email, rc.token, `Новый заказ №${r.id}: ${cut(r.service, 60)}${r.city ? ", " + cut(r.city, 30) : ""}`,
      [r.master_id ? "📋 Клиент отправил заказ лично вам:" : "📋 Новый заказ по вашим услугам и городу:",
       `<b>${esc(cut(r.service, 120))}</b>${r.city ? " — " + esc(r.city) : ""}`,
       r.description ? `<i>${esc(cut(r.description))}</i>` : "",
       [r.when_text ? "Когда: " + esc(r.when_text) : "", r.budget ? "Бюджет: " + esc(r.budget) + " р." : ""].filter(Boolean).join(" · "),
       "Контакты клиента придут, когда клиент выберет вас исполнителем. Откликнуться можно на сайте."],
      "Откликнуться", `${SITE_URL}/app.html#pro/feed`);
    if (err) await unclaim(mid, th); else sent++;
  }
  return `sent ${sent}`;
}

// ---------- desilvo: клиент выбрал исполнителя → исполнителю письмо с контактами клиента (как в Telegram) ----------
async function desilvoAssigned(id: number) {
  const { data: r } = await sb.from("requests").select("*").eq("id", id).maybeSingle();
  if (!r) return "no request";
  if (!r.master_id || (r.status && r.status !== "assigned")) return "not assigned";
  const mid = r.master_id as string;
  const rc = await recipient(mid, true); // важное: письмо и при подключённом Telegram
  if (!rc) return "skip recipient";
  const th = `asg:${r.id}:${mid}`;
  if (!(await claim(mid, th, 60 * 24 * 365))) return "already sent";
  const ph = tel(r.contact_phone);
  const addr = ["Беларусь", r.city, r.address].filter(Boolean).join(", ");
  const err = await send(rc.email, rc.token, `✅ Вас выбрали исполнителем — заказ №${r.id}: ${cut(r.service, 60)}`,
    [`✅ <b>Вас выбрали исполнителем</b> по заказу №${r.id} · ${esc(cut(r.service, 120))}${r.city ? "<br>📍 " + esc(r.city) : ""}`,
     `📞 <b>Контакты клиента:</b>${r.contact_name ? "<br>👤 " + esc(r.contact_name) : ""}${ph ? `<br><a href="tel:${esc(ph)}">${esc(ph)}</a>` : "<br>Клиент не указал телефон — напишите ему в чате заказа."}`,
     ph ? "Позвоните клиенту и договоритесь о выполнении услуги. После звонка напишите в чате заказа на сайте, о чём договорились." : "",
     addr ? `<b>Адрес встречи</b> — ${esc(addr)}` : ""],
    "Открыть заказ", `${SITE_URL}/app.html#pro`);
  if (err) { await unclaim(mid, th); return "send failed: " + err; }
  return "sent";
}

// ---------- desilvo: отклик исполнителя → клиенту ----------
async function desilvoOffer(id: number) {
  const { data: o } = await sb.from("offers").select("id,request_id,master_id,price,message").eq("id", id).maybeSingle();
  if (!o) return "no offer";
  const { data: r } = await sb.from("requests").select("id,client_id,service,city,status").eq("id", o.request_id).maybeSingle();
  if (!r || !r.client_id) return "no request";
  if (r.client_id === o.master_id) return "skip self";
  const { data: m } = await sb.from("masters").select("name,rating,reviews_count").eq("id", o.master_id).maybeSingle();
  const rc = await recipient(r.client_id);
  if (!rc) return "skip recipient";
  const th = `offers:${r.id}`;
  if (!(await claim(r.client_id, th))) return "throttled";
  const err = await send(rc.email, rc.token, `Новый отклик на вашу заявку №${r.id}: ${cut(r.service, 60)}`,
    [`🙋 На вашу заявку №${r.id} <b>«${esc(cut(r.service, 100))}»</b> откликнулся исполнитель${m?.name ? " <b>" + esc(cut(m.name, 60)) + "</b>" : ""}${(m?.reviews_count || 0) > 0 ? ` (★ ${(+m!.rating || 0).toFixed(1)}, отзывов: ${m!.reviews_count})` : ""}.`,
     o.price ? `Цена: <b>${esc(cut(o.price, 40))}</b>${/\d$/.test(String(o.price)) ? " р." : ""}` : "",
     o.message ? `<i>${esc(cut(o.message))}</i>` : "",
     "Сравните отклики и выберите исполнителя на сайте. Ваш телефон исполнитель увидит только после того, как вы его выберете."],
    "Посмотреть отклики", `${SITE_URL}/app.html#me`);
  if (err) { await unclaim(r.client_id, th); return "send failed: " + err; }
  return "sent";
}

// ---------- desilvo: новый отзыв → исполнителю ----------
async function desilvoReview(id: number) {
  const { data: v } = await sb.from("reviews").select("id,request_id,master_id,rating,text").eq("id", id).maybeSingle();
  if (!v || !v.master_id) return "no review";
  if (!(await masterEmailOn(v.master_id, "email_reviews"))) return "master email off";
  const rc = await recipient(v.master_id);
  if (!rc) return "skip recipient";
  const th = `rev:${v.id}`;
  if (!(await claim(v.master_id, th, 60 * 24 * 365))) return "already sent";
  const n = Math.max(0, Math.min(5, Math.round(+v.rating || 0)));
  const err = await send(rc.email, rc.token, `Новый отзыв клиента: ${"★".repeat(n)}${"☆".repeat(5 - n)}`,
    [`⭐ Клиент оставил отзыв по заказу №${esc(v.request_id)}: <b>${"★".repeat(n)}${"☆".repeat(5 - n)}</b>`,
     v.text ? `<i>${esc(cut(v.text))}</i>` : "", "Ответить на отзыв можно в кабинете исполнителя."],
    "Открыть отзывы", `${SITE_URL}/app.html#pro`);
  if (err) { await unclaim(v.master_id, th); return "send failed: " + err; }
  return "sent";
}

// ---------- desilvo: анкету одобрили / забрали по коду → уже открытые заявки одним сообщением (один раз) ----------
const TG_TOKEN = env("TELEGRAM_BOT_TOKEN");
const WELCOME_MAX = 5, WELCOME_DAYS = 30;

// true — сейчас можно писать по расписанию исполнителя (master_settings.schedule; null — в любое время)
// deno-lint-ignore no-explicit-any
function inSchedule(sc: any, now = new Date()) {
  if (!sc?.days) return true;
  const t = new Date(now.getTime() + 3 * 3600e3); // Минск, UTC+3 без перехода на летнее время
  const d = sc.days[(t.getUTCDay() + 6) % 7]; // 0 — понедельник
  if (!d) return true;
  const hm = t.toISOString().slice(11, 16);
  return d.on !== false && hm >= (d.from || "00:00") && hm < (d.to || "24:00");
}

// услуга → группа каталога, как в боте (cats.js). Не загрузилось — сравниваем только точное название.
async function serviceGroups(): Promise<Record<string, string>> {
  const g: Record<string, string> = {};
  try {
    const t = await (await fetch(SITE_URL + "/cats.js", { signal: AbortSignal.timeout(10000) })).text();
    for (const s of JSON.parse(t.slice(t.indexOf("=") + 1, t.lastIndexOf(";")))) for (const c of s.c) for (const x of c.s) g[x.t] = c.t;
  } catch (e) { console.error("cats.js", String(e).slice(0, 200)); }
  return g;
}

async function desilvoWelcome(mid: string) {
  const { data: m } = await sb.from("masters").select("id,services,cities,approved,blocked,is_demo,imported").eq("id", mid).maybeSingle();
  if (!m) return "no master";
  if (!m.approved || m.blocked || m.is_demo || m.imported) return "not active";
  const services: string[] = m.services || [], cities: string[] = m.cities || [];
  if (!services.length || !cities.length) return "no services/cities";
  const { data: st, error: stErr } = await sb.from("master_settings").select("*").eq("id", mid).maybeSingle();
  if (stErr) return "settings error";
  if (st?.paused) return "paused";

  const g = await serviceGroups();
  const { data: p } = await sb.from("profiles").select("tg_chat_id,phone").eq("id", mid).maybeSingle();
  const own = tel(p?.phone); // заявку, которую исполнитель оставил сам без входа, ему не предлагаем
  const { data: of } = await sb.from("offers").select("request_id").eq("master_id", mid);

  // Заявки читаем последними, прямо перед отправкой: только те, где исполнителя ещё ищут (status = new, master_id пуст).
  const now = Date.now();
  const today = new Date(now + 3 * 3600e3).toISOString().slice(0, 10);
  const { data: rq, error } = await sb.from("requests").select("id,client_id,service,city,when_text,budget,contact_phone")
    .eq("status", "new").is("master_id", null).in("city", cities)
    .gte("created_at", new Date(now - WELCOME_DAYS * 864e5).toISOString())
    .or(`deadline.is.null,deadline.gte.${today}`)
    .order("created_at", { ascending: false }).limit(200);
  if (error) return "requests error: " + error.message;
  const answered = new Set((of || []).map((o: { request_id: number }) => o.request_id));
  const groups = new Set(services.map((x) => g[x]).filter(Boolean));
  const fits = (rq || []).filter((r) => r.client_id !== mid && !(own && tel(r.contact_phone) === own) && !answered.has(r.id) && (services.includes(r.service) || groups.has(g[r.service])));
  if (!fits.length) return "no open requests";
  const list = fits.slice(0, WELCOME_MAX);
  // адрес, имя и телефон клиента не отправляем — они открываются после выбора исполнителя
  const line = (r: typeof list[number]) => `<b>№${r.id} · ${esc(cut(r.service, 80))}</b> — ${esc(r.city)}` +
    [r.when_text ? esc(cut(r.when_text, 60)) : "", r.budget ? "до " + esc(r.budget) + " р." : ""].filter(Boolean).map((x) => " · " + x).join("");
  const more = fits.length > list.length ? `И ещё ${fits.length - list.length} — в ленте заданий.` : "";
  const head = "Ваша анкета на desilvo.by работает. Уже есть открытые заявки по вашим услугам и городам:";

  if (p?.tg_chat_id) {
    if (st?.notify_new === false) return "telegram off";
    if (!inSchedule(st?.schedule)) return "outside schedule";
    if (!TG_TOKEN) return "no bot token";
    if (!(await claim(mid, "welcome", 60 * 24 * 3650))) return "already sent";
    let ok = false, why = "";
    try {
      const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ chat_id: p.tg_chat_id, parse_mode: "HTML", disable_web_page_preview: true,
          text: ["📋 " + head, "", ...list.map(line), ...(more ? ["", more] : [])].join("\n"),
          reply_markup: { inline_keyboard: [[{ text: "✅ Посмотреть и откликнуться", url: SITE_URL + "/app.html#pro/feed" }]] } }),
      });
      const j = await r.json(); ok = !!j.ok; why = String(j.description || "").slice(0, 200);
    } catch (_) { why = "network"; } // текст ошибки не пишем: в адресе запроса токен
    if (!ok) { await unclaim(mid, "welcome"); return "telegram failed: " + why; }
    return "sent";
  }

  if (!(await masterEmailOn(mid, "email_new"))) return "master email off";
  const rc = await recipient(mid);
  if (!rc) return "skip recipient";
  if (!(await claim(mid, "welcome", 60 * 24 * 3650))) return "already sent";
  const err = await send(rc.email, rc.token, "Для вас есть открытые заявки на desilvo.by",
    [head, ...list.map(line), more, "Откликнуться можно на сайте."], "Посмотреть и откликнуться", `${SITE_URL}/app.html#pro/feed`);
  if (err) { await unclaim(mid, "welcome"); return "send failed: " + err; }
  return "sent";
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // Отписка / возврат писем. GET — страница с кнопкой, POST — действие.
  const tok = url.searchParams.get("unsub") || url.searchParams.get("resub");
  if (tok !== null) {
    const resub = !url.searchParams.get("unsub");
    if (!/^[0-9a-f-]{36}$/i.test(tok)) return page("<p>Неверная ссылка.</p>", 400);
    if (req.method === "GET") {
      return page(resub
        ? `<h2>Вернуть письма?</h2><form method="post" action="?resub=${tok}">${btn("Да, присылать письма")}</form>`
        : `<h2>Отписаться от писем ${esc(SITE_NAME)}?</h2><p>Уведомления больше не будут приходить на почту. Если подключён Telegram — они продолжат приходить туда. Вернуть письма можно в настройках на сайте.</p><form method="post" action="?unsub=${tok}">${btn("Отписаться")}</form>`);
    }
    const { data } = await sb.from("mail_prefs").update({ enabled: resub, updated_at: new Date().toISOString() }).eq("token", tok).select("user_id");
    if (!data || !data.length) return page("<p>Ссылка устарела.</p>", 404);
    return page(resub
      ? "<h2>Готово</h2><p>Уведомления снова будут приходить на почту.</p>"
      : `<h2>Вы отписались</h2><p>Письма ${esc(SITE_NAME)} больше не придут.</p><form method="post" action="?resub=${tok}">${btn("Вернуть письма")}</form>`);
  }

  if (req.method !== "POST" || !SECRET || req.headers.get("x-notify-secret") !== SECRET) return new Response("forbidden", { status: 403 });
  let p: { table?: string; op?: string; id?: number | string; ping?: unknown; test?: string };
  try { p = await req.json(); } catch { return json({ result: "bad json" }, 400); }

  if (p.ping) return json({ result: "pong", site: SITE, v: 3, welcome: SITE === "desilvo" && !!TG_TOKEN, tg: MAIL_ALWAYS ? "always" : "urgent" });
  if (typeof p.test === "string") {
    if (!/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(p.test)) return json({ result: "bad address" }, 400);
    const err = await send(p.test, null, `Тест: уведомления ${SITE_NAME} на почту работают`,
      [`Это тестовое письмо сайта ${esc(SITE_NAME)}.`, `Если вы его видите — уведомления будут приходить на почту тем, у кого не подключён Telegram; тем, у кого подключён, — только важные (отправитель ${esc(FROM_EMAIL)}).`],
      "Открыть сайт", SITE_URL);
    return json({ result: err ? "send failed: " + err : "sent", from: FROM_EMAIL });
  }

  let res = "ignored";
  try {
    const id = Number(p.id);
    const op = String(p.op || "INSERT").toUpperCase();
    if (SITE === "desilvo" && p.table === "masters" && op === "WELCOME") {
      res = /^[0-9a-f-]{36}$/i.test(String(p.id)) ? await desilvoWelcome(String(p.id)) : "bad id";
    } else if (!Number.isFinite(id)) res = "bad id";
    else if (SITE === "abisto" && p.table === "messages") res = await abistoMessage(id);
    else if (SITE === "desilvo" && p.table === "messages") res = await desilvoMessage(id);
    else if (SITE === "desilvo" && p.table === "requests") res = op === "UPDATE" ? await desilvoAssigned(id) : await desilvoRequest(id);
    else if (SITE === "desilvo" && p.table === "offers") res = await desilvoOffer(id);
    else if (SITE === "desilvo" && p.table === "reviews") res = await desilvoReview(id);
  } catch (e) { console.error(e); res = "error"; }
  if (res !== "sent" && !res.startsWith("sent ")) console.log("mail-notify", SITE, p.table, p.op, p.id, res);
  return json({ result: res });
});
