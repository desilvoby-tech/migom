/* notify-prefs.js (04.12.2026, ЗАМ; v2 14:40 — с Telegram на почту только важное) — каналы уведомлений desilvo: почта и/или Telegram.
   Исполнитель: в таблице «Уведомления» (Настройки) оживает столбец «Почта» — master_settings.email_new / email_chat / email_reviews.
   Клиент: в настройках появляется блок «Уведомления» с переключателем «На почту» — mail_prefs.enabled.
   Письма отправляет функция mail-notify на сервере (tools/notify-channels.sh). Отключить: убрать строку загрузки в config.js. */
(function () {
  "use strict";
  var KEYS = ["email_new", "email_chat", "email_reviews"];
  var mp = null, mpUid = null, ms = null, msUid = null, busy = false;
  // переменные приложения app.html (объявлены через let в общем глобальном окружении скриптов)
  function g(n) {
    try {
      if (n === "sb") return typeof sb !== "undefined" ? sb : undefined;
      if (n === "session") return typeof session !== "undefined" ? session : undefined;
      if (n === "profile") return typeof profile !== "undefined" ? profile : undefined;
      if (n === "master") return typeof master !== "undefined" ? master : undefined;
      if (n === "MSET") return typeof MSET !== "undefined" ? MSET : undefined;
    } catch (e) {}
    return undefined;
  }
  function client() { return g("sb"); }
  function me() { var s = g("session"); return s && s.user ? s.user : null; }
  function mailOf(u) { var e = u && u.email || ""; return /@telegram\./i.test(e) ? "" : e; }
  function escH(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(t) {
    var d = document.createElement("div"); d.textContent = t;
    d.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1f2937;color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;z-index:9999;max-width:90vw;box-shadow:0 6px 20px rgba(0,0,0,.2)";
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2200);
  }
  function tgl(attr, on, dis) { return '<label class="tgl' + (dis ? " dis" : "") + '"><input type="checkbox" ' + attr + (on ? " checked" : "") + (dis ? " disabled" : "") + '><span></span></label>'; }

  async function loadMp(u) {
    if (mp && mpUid === u.id) return mp;
    var r = await client().from("mail_prefs").select("enabled").eq("user_id", u.id).maybeSingle();
    mp = { enabled: !(r && r.data && r.data.enabled === false), missing: !!(r && r.error) }; mpUid = u.id; return mp;
  }
  async function saveMp(u, on) {
    var r = await client().from("mail_prefs").upsert({ user_id: u.id, enabled: on, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (r.error) { toast("Не удалось сохранить: " + r.error.message); return false; }
    mp = { enabled: on }; mpUid = u.id; toast(on ? "Уведомления на почту включены" : "Уведомления на почту выключены"); return true;
  }
  async function loadMs(u) {
    if (ms && msUid === u.id) return ms;
    var r = await client().from("master_settings").select("*").eq("id", u.id).maybeSingle();
    var d = (r && r.data) || {}; ms = {}; KEYS.forEach(function (k) { ms[k] = d[k] !== false; }); ms._row = !!r.data; ms._cols = !r.data || ("email_new" in d); msUid = u.id; return ms;
  }
  async function saveMs(u, k, on) {
    var patch = {}; patch[k] = on; patch.updated_at = new Date().toISOString();
    var c = client(), r = await c.from("master_settings").update(patch).eq("id", u.id).select("id");
    if (!r.error && (!r.data || !r.data.length)) {
      var M = g("MSET") || {}; var row = { id: u.id, paused: !!M.paused, notify_new: M.notify_new !== false, notify_chat: M.notify_chat !== false, notify_reviews: M.notify_reviews !== false, templates: M.templates || [] };
      Object.assign(row, patch); r = await c.from("master_settings").upsert(row);
    }
    if (r.error) { toast("Не удалось сохранить: " + r.error.message); return false; }
    ms[k] = on; try { var M2 = g("MSET"); if (M2) M2[k] = on; } catch (e) {}
    toast("Сохранено"); return true;
  }

  // ---------- исполнитель: столбец «Почта» ----------
  async function master(table) {
    var u = me(); if (!u) return;
    table.setAttribute("data-np", "1");
    var s = await loadMs(u), p = await loadMp(u), em = mailOf(u);
    var rows = table.querySelectorAll("tbody tr");
    for (var i = 0; i < rows.length; i++) {
      var td = rows[i].children[1]; if (!td) continue;
      td.removeAttribute("title");
      if (i < KEYS.length) td.innerHTML = tgl('data-em="' + KEYS[i] + '"', s[KEYS[i]] && p.enabled && !!em, !em || !p.enabled || !s._cols);
      else { td.innerHTML = tgl("", true, true); td.title = "Системные письма (вход, восстановление доступа) приходят всегда"; }
    }
    var card = table.closest(".card") || table.parentNode;
    var note = card.querySelector("p.small.muted:last-of-type");
    if (note && /появятся позже/.test(note.textContent)) note.textContent = "Системные сообщения (вход, проверка анкеты, блокировка) приходят всегда.";
    var info = document.createElement("p"); info.className = "small"; info.setAttribute("data-np-info", "1");
    if (!em) info.innerHTML = "📧 Почта не указана — письма приходить не будут. Уведомления придут в Telegram, если он подключён.";
    else if (!s._cols) info.innerHTML = "📧 Уведомления на почту скоро заработают.";
    else if (!p.enabled) info.innerHTML = '📧 Письма на <b>' + escH(em) + '</b> выключены. <a href="#" data-np-on="1">Включить письма</a>';
    else {
      var pr0 = g("profile") || {}, M0 = g("master") || {}, tg0 = !!(pr0.tg_chat_id || M0.telegram_chat_id);
      info.innerHTML = "📧 Письма приходят на <b>" + escH(em) + "</b>. " + (tg0 ? "Telegram подключён — уведомления приходят в Telegram, а на почту только важные (вас выбрали исполнителем — с контактами клиента)." : "Telegram не подключён — уведомления приходят на почту.") + " Выберите, что куда присылать:";
    }
    table.parentNode.insertBefore(info, table);
    var on = info.querySelector("[data-np-on]");
    if (on) on.onclick = async function (e) { e.preventDefault(); if (await saveMp(u, true)) { table.removeAttribute("data-np"); info.remove(); master(table); } };
    table.querySelectorAll("[data-em]").forEach(function (c) {
      c.onchange = async function () { c.disabled = true; var ok = await saveMs(u, c.dataset.em, c.checked); if (!ok) c.checked = !c.checked; c.disabled = false; };
    });
  }

  // ---------- клиент: блок «Уведомления» ----------
  async function clientBlock(anchor) {
    var u = me(); if (!u) return;
    anchor.setAttribute("data-np", "1");
    var old = document.querySelector("[data-np-box]"); if (old && old.isConnected) return; // #am перерисовали — блок уже есть
    var p = await loadMp(u), em = mailOf(u), pr = g("profile") || {}, M = g("master") || {};
    var tg = !!(pr.tg_chat_id || M.telegram_chat_id);
    var box = document.createElement("div"); box.className = "item small"; box.setAttribute("data-np-box", "1");
    box.innerHTML = '<div><b>Уведомления</b> <span class="muted">— отклики исполнителей, сообщения в чате, статус заявки</span></div>'
      + '<table class="ntf" style="margin-top:6px"><tbody>'
      + '<tr><td>📧 На почту' + (em ? ' <span class="muted">' + escH(em) + '</span>' : ' <span class="muted">— почта не указана</span>') + '</td><td>' + tgl('data-np-mail="1"', em && p.enabled, !em || p.missing) + '</td></tr>'
      + '<tr><td>✈️ В Telegram <span class="muted">' + (tg ? "подключён" : "— не подключён (кнопка «Подключить Telegram» выше)") + '</span></td><td>' + tgl("", tg, true) + '</td></tr>'
      + '</tbody></table>'
      + '<p class="small muted" style="margin:6px 0 0">' + (tg ? "Telegram подключён — уведомления приходят в Telegram и на почту не дублируются. Если отключить Telegram, они снова будут приходить на почту (если переключатель включён)." : "Telegram не подключён — уведомления приходят на почту.") + '</p>';
    var nx = anchor.nextElementSibling, ref = nx && /Telegram/.test(nx.textContent) ? nx : anchor; // после блока Telegram
    ref.parentNode.insertBefore(box, ref.nextSibling);
    var c = box.querySelector("[data-np-mail]");
    if (c) c.onchange = async function () {
      if (!c.checked && !tg && !confirmOff()) { c.checked = true; return; }
      c.disabled = true; var ok = await saveMp(u, c.checked); if (!ok) c.checked = !c.checked; c.disabled = false;
    };
  }
  function confirmOff() { return window.confirm("Telegram не подключён. Если выключить письма, об откликах и сообщениях вы узнаете только на сайте. Выключить?"); }

  // ---------- подтверждение номера: одна кнопка «Подключить Telegram и подтвердить номер» + подсказка ----------
  function fixVerify() {
    var am = document.getElementById("am"); if (!am || am.hasAttribute("data-npv")) return;
    am.setAttribute("data-npv", "1");
    var pr = g("profile") || {}, b = am.querySelector("#pvGo");
    var green = document.querySelector('a.btn[href^="https://t.me/desilvo_bot?start="]');
    if (green) {
      var hint = green.parentNode.querySelector("span.small.muted");
      if (hint && !hint.hasAttribute("data-npv")) { hint.setAttribute("data-npv", "1"); hint.textContent = "Откроется бот @desilvo_bot: нажмите в нём «Старт», затем «📱 Поделиться номером». Номер подтвердится, уведомления начнут приходить в Telegram, а статус здесь обновится сам."; }
      if (/start=$/.test(green.getAttribute("href")) && client() && me()) // нет кода привязки — берём из профиля
        client().from("profiles").select("tg_code").eq("id", me().id).maybeSingle().then(function (r) { if (r && r.data && r.data.tg_code) green.href = "https://t.me/desilvo_bot?start=" + encodeURIComponent(r.data.tg_code); });
    }
    if (!b || pr.tg_chat_id || !green) return; // Telegram уже подключён — синяя кнопка нужна
    b.style.display = "none";
    var d = document.createElement("div"); d.className = "small"; d.style.cssText = "margin-top:6px;width:100%";
    d.innerHTML = '📱 Номер подтверждается через Telegram: нажмите <a href="#" data-npv-go="1"><b>«Подключить Telegram и подтвердить номер»</b></a> ниже — бот попросит «Поделиться номером». Заодно включатся уведомления в Telegram.';
    b.parentNode.appendChild(d);
    d.querySelector("[data-npv-go]").onclick = function (e) { e.preventDefault(); green.scrollIntoView({ behavior: "smooth", block: "center" }); green.style.outline = "3px solid #F2A93B"; setTimeout(function () { green.style.outline = ""; }, 2500); };
  }

  function scan() {
    try { fixVerify(); } catch (e) { console.warn("notify-prefs", e); }
    if (busy || !client() || !me()) return;
    var t = document.querySelector("table.ntf:not([data-np]):not([style])");
    if (t && /Почта/.test(t.textContent)) { busy = true; master(t).catch(function (e) { console.warn("notify-prefs", e); }).finally(function () { busy = false; }); return; }
    var a = document.getElementById("am");
    if (a && !a.hasAttribute("data-np") && !document.querySelector("table.ntf[data-np]")) {
      busy = true; clientBlock(a).catch(function (e) { console.warn("notify-prefs", e); }).finally(function () { busy = false; });
    }
  }
  var q = 0;
  new MutationObserver(function () { if (!q) q = requestAnimationFrame(function () { q = 0; scan(); }); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("hashchange", function () { mp = null; ms = null; });
  scan();
})();
