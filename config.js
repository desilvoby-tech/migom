// Настройки подключения к Supabase.
// Вставьте в key ключ "anon public" (или "publishable") из Supabase: Project Settings -> API Keys.
window.MIGOM = {
  url: "https://api.desilvo.by",
  key: "sb_publishable_DlHP4iYq9B2nmeEo-IU-LY_stINl2i2",
  yandex: true,   // включить после настройки функции oauth
  mailru: true
};
/* qa-fix (27.11.2026): замечания проверки. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/qa-fix.js?v=2";document.head.appendChild(s)});
/* profile-ext (29.11.2026): перенесённые поля анкеты. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/profile-ext.js?v=2";document.head.appendChild(s)});
/* bbar (30.11.2026): нижние кнопки на телефоне, как на onliner. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/bbar.js?v=5";document.head.appendChild(s)});
/* mhead (30.11.2026): шапка на телефоне — значок профиля и ☰ меню. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/mhead.js?v=10";document.head.appendChild(s)});
/* combo (30.11.2026): списки — подсказки при наборе и выбор из всего списка. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/combo.js?v=3";document.head.appendChild(s)});
/* phone + addr (30.11.2026): телефон приводится к +375 (XX) XXX-XX-XX с проверкой; подсказки района и улицы под город. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){["/phone.js?v=2","/addr.js?v=1"].forEach(function(u){var s=document.createElement("script");s.src=u;document.head.appendChild(s)})});
/* yd (01.12.2026): ровный вид кабинета как у youdo.com / s.onliner.by. Чтобы отключить — удалить этот блок. */
(function(){var l=document.createElement("link");l.rel="stylesheet";l.href="/yd.css?v=26";document.head.appendChild(l)})();
/* ydcat (01.12.2026): каталог на телефоне как на youdo — разделы → группы → услуги. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){if(!document.getElementById("cats"))return;var s=document.createElement("script");s.src="/ydcat.js?v=2";document.head.appendChild(s)});
/* шрифт Fira Sans (01.12.2026) — как у redsale. Чтобы вернуть прежний — удалить этот блок и правило «шрифт везде» в yd.css */
(function(){var p=document.createElement("link");p.rel="preconnect";p.href="https://fonts.gstatic.com";p.crossOrigin="";document.head.appendChild(p);var l=document.createElement("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Fira+Sans:wght@400;500;600;700&display=swap";document.head.appendChild(l)})();
