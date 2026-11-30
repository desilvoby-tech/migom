// Шаблоны Telegram-сообщений мастеру в формате «как у redsale» (30.11.2026).
// Подключение: скопировать в /opt/sb-desilvo/volumes/functions/tg/ рядом с index.ts,
// импортировать в index.ts и вызывать там, где сейчас уходят уведомления мастерам
// (событие requests:insert — newOrder, messages:insert — chatMessage, выбор другого мастера — orderClosed).
// Все тексты — HTML (parse_mode: "HTML").

const SITE = "https://desilvo.by";
// Ставка комиссии. Поставьте ту же, что в SQL-функции mark_done.
const COMMISSION_TEXT = "10% от стоимости работ";

type Req = {
  id: number; service: string; city?: string | null; address?: string | null;
  when_text?: string | null; deadline?: string | null; budget?: number | null;
  description?: string | null; answers?: Record<string, string> | null; created_at: string;
};
type Master = { name?: string | null; prices?: { s: string; f?: number; t?: number }[] | null };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!));
const first = (n?: string | null) => (n || "").trim().split(/\s+/)[0] || "Мастер";
const orderLink = (id: number) => `<a href="${SITE}/app.html#tasks">№${id}</a>`;

function ago(iso: string): string {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "только что";
  if (m < 60) return `${m} мин назад`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ч назад`;
  return `${Math.round(h / 24)} дн назад`;
}

// Обычная цена: из анкеты мастера по этой услуге, иначе бюджет клиента.
function usualPrice(r: Req, m: Master): string | null {
  const p = (m.prices || []).find(x => x.s === r.service);
  if (p && (p.f || p.t)) return p.f && p.t && p.f !== p.t ? `${p.f}–${p.t} BYN` : `${p.f || p.t} BYN`;
  return r.budget ? `до ${r.budget} BYN` : null;
}

/** 📋 Дмитрий, новый заказ №… · Услуга */
export function newOrder(r: Req, m: Master) {
  const lines = [
    `📋 ${esc(first(m.name))}, <b>новый заказ</b> ${orderLink(r.id)} · ${esc(r.service)}`,
    `📍 ${esc([r.city, r.address].filter(Boolean).join(" · ") || "Беларусь")}`,
  ];
  const price = usualPrice(r, m);
  if (price) lines.push(`💵 Обычно ${esc(price)}`);
  lines.push(`⏱ Заказ создан ${ago(r.created_at)}`, "");
  const det: [string, string | null | undefined][] = [
    ...Object.entries(r.answers || {}),
    ["Пожелания", r.description],
    ["Когда", r.when_text || (r.deadline ? "до " + new Date(r.deadline).toLocaleDateString("ru-RU") : null)],
    ["Адрес встречи", ["Беларусь", r.city, r.address].filter(Boolean).join(", ")],
  ];
  for (const [k, v] of det) if (v && String(v).trim()) lines.push(`<b>${esc(k)}</b> - ${esc(v)}`);
  lines.push("", `💰 <b>Комиссия за заказ</b> - ${esc(COMMISSION_TEXT)}`);
  return {
    text: lines.join("\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[
      { text: "⏰ Напомнить позже", callback_data: `rem:${r.id}` },
      { text: "✅ Откликнуться", url: `${SITE}/app.html#tasks` },
    ]] },
  };
}

/** ✉️ Сообщение от клиента / менеджера по заказу №… */
export function chatMessage(r: Pick<Req, "id" | "service">, from: "client" | "manager", body: string) {
  return {
    text: `✉️ Сообщение от ${from === "client" ? "клиента" : "менеджера"} по заказу ${orderLink(r.id)}, ${esc(r.service.toLowerCase())}.\n<b>сообщение:</b> ${esc(body)}`,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[
      { text: "Открыть заказ", url: `${SITE}/app.html#me` },
      { text: "Написать в чате", url: `${SITE}/app.html#me` },
    ]] },
  };
}

/** Дописка к уже отправленному «новому заказу», когда клиент выбрал другого мастера (editMessageText). */
export function orderClosed(originalText: string) {
  return {
    text: `${originalText}\n\n🔒 Исполнитель на этот заказ уже найден.\nОткликаться больше не нужно.\n\nПодходящие заказы продолжат приходить автоматически 👍`,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [] },
  };
}

/** Ответ на кнопку «⏰ Напомнить позже». Напоминание через час требует таблицы tg_reminders
 *  (chat_id, request_id, remind_at) и pg_cron, который раз в 5 минут вызывает функцию tg с ?remind=1. */
export function remindAck() {
  return { text: "✅ Принято. Напомню через час, если заказ будет ещё открыт." };
}
