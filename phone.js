/* phone.js (30.11.2026): поля телефона — любой ввод приводится к +375 (XX) XXX-XX-XX,
   неверный номер подсвечивается, и форма/шаг не отправляется, пока номер не исправлен.
   Поле входа по телефону (.lg-f) не трогаем — у него своя логика. */
(function () {
  var CODES = ["25", "29", "33", "44", "15", "16", "17", "21", "22", "23"];
  function nat(v) {
    var d = String(v || "").replace(/\D/g, "");
    while (d.indexOf("375") === 0) d = d.slice(3);
    d = d.replace(/^[08]+/, ""); // 8 029…, 80 29…, 029… — коды РБ не начинаются с 0 и 8
    return d.slice(0, 9);
  }
  function fmt(n) {
    if (!n) return "";
    var s = "+375 (" + n.slice(0, 2);
    if (n.length >= 2) s += ")";
    if (n.length > 2) s += " " + n.slice(2, 5);
    if (n.length > 5) s += "-" + n.slice(5, 7);
    if (n.length > 7) s += "-" + n.slice(7, 9);
    return s;
  }
  function valid(v) { var n = nat(v); return n.length === 9 && CODES.indexOf(n.slice(0, 2)) >= 0; }
  function skip(el) { return !el || el.type !== "tel" || el.closest(".lg-f") || el.hasAttribute("data-nomask"); }
  function msg(el, text) {
    var id = (el.id || "tel") + "-pherr", m = document.getElementById(id);
    if (!text) { if (m) m.remove(); el.style.borderColor = ""; el.removeAttribute("aria-invalid"); return; }
    if (!m) { m = document.createElement("div"); m.id = id; m.className = "err small"; m.style.cssText = "color:#c0392b;font-size:.85rem;margin-top:4px"; el.insertAdjacentElement("afterend", m); }
    m.textContent = text; el.style.borderColor = "#c0392b"; el.setAttribute("aria-invalid", "true");
  }
  function check(el, strict) {
    var raw = el.value.trim();
    if (!raw) { msg(el, el.required && strict ? "Укажите номер телефона" : ""); return !(el.required && strict); }
    if (!valid(raw)) { msg(el, "Неверный номер. Пример: +375 (29) 123-45-67 — код 25, 29, 33, 44 или код города"); return false; }
    el.value = fmt(nat(raw)); msg(el, ""); return true;
  }
  window.dsPhone = { normalize: function (v) { return valid(v) ? fmt(nat(v)) : null; }, valid: valid, check: check };

  document.addEventListener("input", function (e) {
    var el = e.target; if (skip(el)) return;
    var n = nat(el.value);
    var del = e.inputType && e.inputType.indexOf("delete") === 0;
    if (!n) { if (del) el.value = ""; else if (/375/.test(el.value.replace(/\D/g, ""))) el.value = "+375 ("; msg(el, ""); return; }
    var f = fmt(n);
    if (e.inputType && e.inputType.indexOf("delete") === 0 && f.length > el.value.length) return; // не мешаем стирать
    el.value = f;
    if (n.length === 9) check(el); else msg(el, "");
  }, true);
  document.addEventListener("focusin", function (e) { var el = e.target; if (skip(el)) return; if (!el.value) el.placeholder = "+375 (29) 123-45-67"; }, true);
  document.addEventListener("focusout", function (e) { var el = e.target; if (skip(el)) return; check(el, false); }, true);
  function scope(el) { return el.closest("form") || el.closest(".card") || document; }
  function guard(e, root) {
    var bad = null;
    root.querySelectorAll('input[type="tel"]').forEach(function (el) { if (skip(el) || el.offsetParent === null) return; if (!check(el, true) && !bad) bad = el; });
    if (bad) { e.preventDefault(); e.stopImmediatePropagation(); bad.focus(); return false; }
    return true;
  }
  document.addEventListener("submit", function (e) { guard(e, e.target); }, true);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#wgo,#wnext,button[type=submit],form button:not([type])");
    if (!b || b.closest(".lg-f")) return;
    if (b.closest("form") && b.id !== "wgo" && b.id !== "wnext") return; // формы ловит submit
    guard(e, scope(b));
  }, true);
})();
