(function(){var h=document.head;[["icon","/favicon.svg","image/svg+xml"],["icon","/favicon-32.png","image/png"],["apple-touch-icon","/apple-touch-icon.png",""]].forEach(function(a){var l=document.createElement("link");l.rel=a[0];l.href=a[1];if(a[2])l.type=a[2];h.appendChild(l)});var lg=document.querySelector("header .logo");if(lg&&!lg.querySelector("img")){var i=document.createElement("img");i.src="/logo.svg";i.alt="";i.width=32;i.height=32;lg.prepend(i)}})();
(function () {
  const list = document.getElementById("ml");
  const config = window.MIGOM;
  if (!list || !config) return;

  const {svc: service, city} = list.dataset;
  const featuredId = city === "Гомель" && service ? "301eee82-0bfa-471b-bac9-7471eb6a58e7" : "";
  const isFeatured = master => !!featuredId && master.id === featuredId;
  const preliminaryLabel = "Участие не подтверждено";
  const source = "Яндекс Исполнители";
  const columns = "id,name,services,rating,reviews_count,price_from,photo_url,verified_phone,verified_passport,legal_status,verified_tax,ext_rating,ext_reviews_count";
  const escape = value => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const order = "/app.html#new/" + encodeURIComponent(service) + (city ? "/" + encodeURIComponent(city) : "");
  const catalogue = "/app.html#masters/" + encodeURIComponent(service) + (city ? "/" + encodeURIComponent(city) : "");
  const note = text => '<div class="empty" style="grid-column:1/-1">' + text + '</div>';

  async function load(preliminary) {
    const params = new URLSearchParams({
      select: preliminary ? columns : columns + ",ext_source,prices", approved: "eq.true", blocked: "eq.false", is_demo: "eq.false",
      order: preliminary ? "ext_rating.desc.nullslast,ext_reviews_count.desc.nullslast,id.asc" : "rating.desc.nullslast,reviews_count.desc.nullslast,id.asc",
      limit: preliminary ? 12 : 100
    });
    const category = "{" + JSON.stringify(service) + "}";
    const profileType = preliminary
      ? "(name.eq." + preliminaryLabel + ",and(imported.eq.true,ext_source.eq." + source + "))"
      : "(imported.eq.false,imported.is.null,ext_source.is.null,ext_source.neq." + source + ")";
    if (!preliminary) params.set("name", "neq." + preliminaryLabel);
    if (city) params.set("cities", "cs.{" + JSON.stringify(city) + "}");
    if (city) {
      const priceEntries = [[{source: "yandex", items: [{s: service}]}]];
      if (!preliminary) priceEntries.push([{s: service}], [{source: "yandex", profile: {}}]);
      const matches = ["services.cs." + JSON.stringify(category),
        ...priceEntries.map(entry => "prices.cs." + JSON.stringify(JSON.stringify(entry)))];
      params.set("and", "(or" + profileType + ",or(" + matches.join(",") + "))");
    } else {
      params.set("services", "cs." + category);
      params.set("or", profileType);
    }
    const response = await fetch(config.url + "/rest/v1/masters?" + params, {
      headers: {apikey: config.key, Authorization: "Bearer " + config.key}
    });
    if (!response.ok) throw Error("Не удалось загрузить список");
    const profiles = await response.json();
    if (preliminary || !city) return profiles;
    const normalize = value => String(value || "").replace(/\s+/gu, " ").trim().toLowerCase();
    const requested = normalize(service);
    return profiles.filter(master => (master.services || []).some(name => normalize(name) === requested)
      || (master.prices || []).some(entry => normalize(entry.s) === requested ||
        (entry.source === "yandex" && (entry.items || []).some(item => normalize(item.s) === requested))));

  }

  function combinedSourceRating(master){
    if(String(master.ext_source||"").toLowerCase()!=="redsale")return null;
    const yandex=(master.prices||[]).find(entry=>entry.source==="yandex")?.profile;
    const ratings=[[Number(master.ext_rating),Number(master.ext_reviews_count)],[Number(yandex?.rating),Number(yandex?.count)]];
    if(!ratings.every(([rating,count])=>rating>0&&rating<=5&&Number.isInteger(count)&&count>0))return null;
    const count=ratings.reduce((sum,[,n])=>sum+n,0);
    return {count,rating:ratings.reduce((sum,[r,n])=>sum+r*n,0)/count};
  }

  function card(master, preliminary) {
    const combined = preliminary ? null : combinedSourceRating(master);
    const rating = combined?.rating ?? Number(preliminary ? master.ext_rating : master.rating);
    const reviews = combined?.count ?? Number(preliminary ? master.ext_reviews_count : master.reviews_count);
    const ratingText = rating > 0 && reviews > 0
      ? '<div class="small"><span class="stars">★</span> ' + (combined ? rating.toFixed(2).replace(".", ",") : rating.toFixed(1)) + ' · Оценок ' + reviews + (preliminary ? ' · ' + source : combined ? ' · Redsale и Яндекс' : '') + '</div>'
      : '';
    const photo = !preliminary && master.photo_url
      ? '<img src="' + escape(master.photo_url) + '" alt="" loading="lazy">' : '';
    const name = preliminary && master.name === preliminaryLabel ? service : master.name;
    const services = Array.from(new Set(city ? [service, ...(master.services || [])] : (master.services || [])))
      .slice(0, 4).map(escape).join(", ");
    const featuredMark = !preliminary && isFeatured(master) ? '<span class="chip">Закреплён</span>' : "";
    const marks = preliminary ? '<span class="chip">' + preliminaryLabel + '</span>'
      : (master.verified_phone ? '<span class="chip">Телефон подтверждён</span>' : '')
        + (master.verified_passport ? '<span class="chip">Документы проверены</span>' : '')
        + (master.legal_status && master.verified_tax ? '<span class="chip">' + escape(master.legal_status) + ' ✓</span>' : '');
    const amount = Number(master.price_from);
    const price = !preliminary && !list.dataset.work && amount > 0
      ? '<b>от ' + amount.toLocaleString("ru-RU") + ' ƃ</b>' : '';
    return '<a class="card" href="/app.html#m-' + encodeURIComponent(master.id) + '"><div class="top">' + photo
      + '<div><b>' + escape(name) + '</b>' + ratingText + '</div></div>' + price
      + '<div class="small">' + services + '</div><div>' + featuredMark + marks + '</div></a>';
  }

  Promise.allSettled(city ? [load(false), load(true)] : [load(false)]).then(([regular, preliminary]) => {
    const confirmedCards = regular.value || [];
    if (featuredId) confirmedCards.sort((a, b) => Number(isFeatured(b)) - Number(isFeatured(a)));
    const candidateCards = preliminary?.value || [];
    if (!confirmedCards.length && !candidateCards.length) {
      if (regular.status === "rejected" || preliminary?.status === "rejected") {
        if (!list.querySelector("a.card")) list.innerHTML = note('Не удалось загрузить исполнителей. <a href="' + catalogue + '">Открыть каталог</a>');
        return;
      }
      list.innerHTML = note((city ? "В этом городе пока нет анкет по этой услуге. " : "Пока нет анкет по этой услуге. ")
        + '<a href="' + order + '">Создайте задание</a>, чтобы исполнители могли откликнуться.');
      return;
    }
    const main = regular.status === "fulfilled" ? confirmedCards.map(master => card(master, false)).join("")
      : Array.from(list.querySelectorAll("a.card"), entry => entry.outerHTML).join("");
    const candidates = candidateCards.length
      ? note("<strong>Предварительные анкеты</strong><br>Desilvo уточнит, готов ли специалист принять заказ.")
        + candidateCards.map(master => card(master, true)).join("")
      : "";
    const partial = regular.status === "rejected" || preliminary?.status === "rejected"
      ? note('Часть списка недоступна. <a href="' + catalogue + '">Открыть каталог</a>') : "";
    list.innerHTML = main + candidates + partial;
  });
})();
/* Реквизиты и cookie-баннер (12.11.2026) */
(function(){
var REQ="ИП Купцов Д. И., УНП 491544930. 246003, г. Гомель, ул. Рогачёвская, 13, офис 2. ";
function add(){var f=document.querySelector("footer");var r=document.createElement("div");r.className="site-req";r.style.cssText="font-size:12px;opacity:.75;margin-top:8px;padding:0 16px 8px;text-align:inherit";r.innerHTML=REQ+'<a href="/rekvizity">Реквизиты</a> · <a href="/politika">Политика обработки персональных данных</a>';if(f){(f.querySelector(".wrap")||f).appendChild(r)}else{r.style.cssText+=";text-align:center;padding:24px 16px";document.body.appendChild(r)}
return;
var d=document.createElement("div");d.className="ckb";d.setAttribute("role","region");d.setAttribute("aria-label","Уведомление о cookie");
d.innerHTML='<p>Мы используем cookie и локальное хранилище браузера для работы сайта (вход в аккаунт, черновики, настройки) и для обезличенной статистики посещений (Яндекс.Метрика). Рекламные cookie не используем. Подробнее — в <a href="/politika">Политике обработки персональных данных</a>.</p><button type="button">Понятно</button>';
d.querySelector("button").onclick=function(){try{localStorage.setItem("ck_ok",String(Date.now()))}catch(_){}d.remove()};
var st=document.createElement("style");st.textContent=".ckb{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:760px;margin:0 auto;background:#141B2D;color:#eef2f7;border-radius:14px;padding:14px 16px;display:flex;gap:14px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.25);font:14px/1.45 BYN,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}.ckb p{margin:0;flex:1}.ckb a{color:#9BE07E}.ckb button{flex:none;border:0;border-radius:10px;padding:10px 18px;font-weight:700;cursor:pointer;background:#4BAE2F;color:#fff}@media(max-width:560px){.ckb{flex-direction:column;align-items:stretch}}";
document.head.appendChild(st);document.body.appendChild(d)}
if(document.body)add();else document.addEventListener("DOMContentLoaded",add)})();
(function(){var l=document.createElement("link");l.rel="manifest";l.href="/manifest.webmanifest";document.head.appendChild(l);if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(function(){})})();
;(function(){if(document.querySelector('script[src="/ym.js"]'))return;var y=document.createElement("script");y.src="/ym.js";y.defer=true;document.head.appendChild(y)})();
