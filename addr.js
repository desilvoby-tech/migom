/* addr.js (30.11.2026): подсказки «Район, улица» под выбранный город —
   районы города из списка ниже + улицы из OpenStreetMap (Nominatim). Работает на всех
   полях адреса: мастер заявки (#waddr ↔ #wcity), форма на главной (#o-addr ↔ #o-area)
   и любые input[data-addr="<id поля города>"]. */
(function () {
  var D = {
    "Минск": ["Заводской район", "Ленинский район", "Московский район", "Октябрьский район", "Партизанский район", "Первомайский район", "Советский район", "Фрунзенский район", "Центральный район", "Малиновка", "Каменная Горка", "Уручье", "Серебрянка", "Шабаны", "Лошица", "Сухарево", "Чижовка", "Зелёный Луг", "Восток", "Кунцевщина"],
    "Гомель": ["Железнодорожный район", "Новобелицкий район", "Советский район", "Центральный район", "104-й микрорайон (Южный)", "Волотова", "Шведская Горка", "Мельников Луг", "Сельмаш", "Костюковка", "Новобелица", "Прудок", "Хутор", "Энергетиков", "Кленковский"],
    "Брест": ["Ленинский район", "Московский район", "Восток", "Ковалёво", "Вулька", "Южный", "Дубровка", "Катин Бор"],
    "Витебск": ["Железнодорожный район", "Октябрьский район", "Первомайский район", "Билево", "Медгородок", "Тарный", "Лучёса"],
    "Гродно": ["Ленинский район", "Октябрьский район", "Девятовка", "Вишнёвец", "Ольшанка", "Южный", "Форты"],
    "Могилёв": ["Ленинский район", "Октябрьский район", "Казимировка", "Юбилейный", "Броды", "Мир", "Карабановка"],
    "Бобруйск": ["Ленинский район", "Первомайский район", "Киселевичи", "Восточный"],
    "Барановичи": ["Боровки", "Тексер", "Южный городок"],
    "Борисов": ["Лядище", "Гривы", "Северный городок"],
    "Пинск": ["Пина", "Северный", "Южный"],
    "Орша": ["Задорожье", "Луговая Слобода"],
    "Мозырь": ["Новый город", "Старый город", "ДОК"],
    "Солигорск": ["Старый город", "Новый город"],
    "Новополоцк": ["Боровуха", "Междуречье"],
    "Лида": ["Молодёжный", "Южный городок"],
    "Молодечно": ["Олехновичи", "Ляховщина"],
    "Полоцк": ["Задвинье", "Боровуха"],
    "Жлобин": ["Лебедёвка", "Солнечный"],
    "Светлогорск": ["Первомайский", "Молодёжный"],
    "Речица": ["Мелиораторов", "Солнечный"]
  };
  window.dsDistricts = D;
  var MAP = { waddr: "wcity", "o-addr": "o-area" };
  var cache = {}, t = null, box = null, cur = null;
  function cityFor(el) { var id = el.getAttribute("data-addr") || MAP[el.id]; var c = id && document.getElementById(id); return c ? (c.value || "").trim() : ""; }
  function norm(s) { return String(s || "").toLowerCase().replace(/ё/g, "е"); }
  function ensureBox() {
    if (box) return box;
    box = document.createElement("div");
    box.style.cssText = "position:absolute;z-index:50;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);max-height:260px;overflow:auto;display:none;font-size:.95rem";
    document.body.appendChild(box);
    box.addEventListener("mousedown", function (e) { var it = e.target.closest("[data-v]"); if (!it || !cur) return; e.preventDefault(); cur.value = it.getAttribute("data-v"); cur.dispatchEvent(new Event("input", { bubbles: true })); cur.dispatchEvent(new Event("change", { bubbles: true })); hide(); });
    return box;
  }
  function hide() { if (box) box.style.display = "none"; }
  function show(el, items, note) {
    var b = ensureBox(), r = el.getBoundingClientRect();
    b.style.left = (r.left + window.scrollX) + "px"; b.style.top = (r.bottom + window.scrollY + 4) + "px"; b.style.width = r.width + "px";
    var h = items.map(function (x) { return '<div data-v="' + x.v.replace(/"/g, "&quot;") + '" style="padding:8px 12px;cursor:pointer;border-bottom:1px solid var(--line,#eee)"><b>' + x.v.replace(/</g, "&lt;") + '</b>' + (x.s ? ' <span style="opacity:.6;font-size:.85em">' + x.s + '</span>' : '') + '</div>'; }).join("");
    if (note) h += '<div style="padding:8px 12px;opacity:.6;font-size:.85em">' + note + '</div>';
    if (!h) return hide();
    b.innerHTML = h; b.style.display = "block";
  }
  /* 02.12.2026: район по улице. OSM часто ставит неверный «suburb» (жилой массив по соседству),
     поэтому показываем административный район (city_district) и микрорайон, только если он
     прямо назван микрорайоном; известные улицы — из своей таблицы FIX (проверено вручную). */
  var FIX = {
    "Гомель": { "улица Оськина": "104-й микрорайон (Южный), Новобелицкий район" }
  };
  function areaOf(city, road, ad) {
    var f = FIX[city] && FIX[city][road]; if (f) return f;
    var mk = [ad.neighbourhood, ad.quarter, ad.residential, ad.suburb].filter(function (x) { return x && /микрорайон|мкр/i.test(x); })[0] || "";
    var cd = ad.city_district || "";
    return [mk, cd].filter(Boolean).join(", ");
  }
  function streets(city, q, done) {
    var k = city + "|" + q; if (cache[k]) return done(cache[k]);
    var u = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=10&countrycodes=by&accept-language=ru&street=" + encodeURIComponent(q) + "&city=" + encodeURIComponent(city);
    fetch(u).then(function (r) { return r.json(); }).then(function (a) {
      var seen = {}, out = [];
      (a || []).forEach(function (x) {
        var ad = x.address || {}, n = ad.road || ad.pedestrian || ad.square || ad.suburb || ad.neighbourhood || x.name;
        if (!n || seen[n]) return; seen[n] = 1; out.push({ v: n, s: areaOf(city, n, ad) });
      });
      cache[k] = out; done(out);
    }).catch(function () { done([]); });
  }
  function update(el) {
    cur = el; var city = cityFor(el), q = el.value.trim(), nq = norm(q);
    var ds = (D[city] || []).filter(function (d) { return !nq || norm(d).indexOf(nq) >= 0; }).slice(0, 8).map(function (d) { return { v: d, s: "район" }; });
    if (!city) return show(el, [], "Сначала выберите город");
    if (q.length < 3) return show(el, ds, ds.length ? "" : "Начните вводить улицу");
    show(el, ds, "Ищем улицы…");
    clearTimeout(t);
    t = setTimeout(function () {
      streets(city, q, function (ss) {
        if (cur !== el || document.activeElement !== el) return;
        var list = ds.concat(ss.filter(function (s) { return !ds.some(function (d) { return d.v === s.v; }); })).slice(0, 10);
        show(el, list, list.length ? "" : "Ничего не нашли — напишите как есть");
      });
    }, 500);
  }
  function isAddr(el) { return el && el.tagName === "INPUT" && (MAP[el.id] || el.hasAttribute("data-addr")); }
  document.addEventListener("focusin", function (e) { if (isAddr(e.target)) { e.target.setAttribute("autocomplete", "off"); if (!e.target.value) e.target.placeholder = "Район или улица (необязательно)"; update(e.target); } }, true);
  document.addEventListener("input", function (e) { if (isAddr(e.target)) update(e.target); }, true);
  document.addEventListener("focusout", function (e) { if (isAddr(e.target)) setTimeout(hide, 150); }, true);
  document.addEventListener("change", function (e) { // сменили город — сбрасываем район, который к нему не относится
    for (var a in MAP) if (e.target.id === MAP[a]) { var el = document.getElementById(a); if (el && el.value && (D[e.target.value] || []).indexOf(el.value) < 0 && Object.keys(D).some(function (c) { return (D[c] || []).indexOf(el.value) >= 0; })) el.value = ""; }
  }, true);
  window.addEventListener("scroll", function () { if (box && box.style.display === "block" && cur) { var r = cur.getBoundingClientRect(); box.style.top = (r.bottom + window.scrollY + 4) + "px"; } }, { passive: true });
})();
