#!/usr/bin/env python3
"""Дополнительные страницы /uslugi/ (27.12.2026): услуги каталога без страницы, отдельные мелкие работы, недостающие разделы, ориентиры цен.

Данные - tools/uslugi_extra.txt. Формат: «@@slug|название|услуга|раздел» - услуга каталога (cats.js), «@slug|название|родительская услуга|раздел» -
отдельная работа внутри услуги (заявка и исполнители - от родительской). L - вводный текст, P - цены «от» (BYN), F - от чего зависит цена, T - совет, Q - вопрос|ответ.
Запуск из корня: python3 tools/gen_uslugi_extra.py. Повторный запуск безопасен: блоки в чужих страницах стоят между метками <!--xt-…-->.
"""
from hashlib import sha256
import html, json, os, re
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = os.path.join(ROOT, "uslugi")
SITE = "https://desilvo.by"
DATE = "2026-12-27"
E = lambda s: html.escape(str(s), quote=True)
NOTE = ("Цены «от», в белорусских рублях, за работу без материалов. Это ориентир по открытым прайсам исполнителей в Гомеле на декабрь 2026 года, "
        "в других городах цены могут отличаться. Точную цену исполнитель назовёт в отклике.")
# цены сервисного центра Кеплер-Центр (kepler.by, Гомель), 27.12.2026
KEPLER = {
    "remont-telefona": ("https://kepler.by/remont-telefonov/", [("Замена экрана", 72), ("Замена аккумулятора", 72), ("Разъём зарядки", 27), ("Телефон после воды", 24)]),
    "remont-noutbuka": ("https://kepler.by/remont-noutbukov/", [("Чистка и термопаста", 93), ("Установка Windows", 40), ("Замена аккумулятора", 81), ("Разъём питания без пайки", 99), ("Замена матрицы", 123)]),
    "remont-kompyutera": ("https://kepler.by/remont-kompyuterov/", [("Чистка от пыли", 93), ("Установка Windows", 40), ("Ремонт или замена блока питания", 36), ("Ремонт или замена видеокарты", 57)]),
    "remont-plansheta": ("https://kepler.by/remont-planshetov/", [("Замена экрана", 120), ("Замена стекла", 90), ("Замена аккумулятора", 72), ("Разъём зарядки", 72)]),
    "remont-stiralnoy-mashiny": ("https://kepler.by/remont-stiralnyh-mashin/", [("Не сливает воду", 21), ("Не греет воду", 33), ("Шумит, вибрирует", 63), ("Замена ремня", 21)]),
    "remont-posudomoechnoy-mashiny": ("https://kepler.by/remont-posudomoechnyh-mashin/", [("Не запускается", 21), ("Не греет воду", 27), ("Засор в сливе", 21), ("Замена уплотнителя", 18)]),
    "remont-televizora": ("https://kepler.by/remont-televizorov/", [("Нет изображения", 30), ("Потемнела часть экрана", 36), ("Зависает на заставке", 33)]),
    "remont-kofemashiny": ("https://kepler.by/remont-kofemashin/", [("Не подаёт воду", 63), ("Не включается", 34.2), ("Не мелет кофе", 48), ("Замена датчика уровня воды", 30)]),
    "remont-monitorov": ("https://kepler.by/remont-monitorov/", [("Отключается через время", 18), ("Включается и гаснет", 21), ("Ремонт блока питания", 36)]),
    "remont-printerov": ("https://kepler.by/remont-printerov/", [("Печатает с полосами", 21), ("Не захватывает бумагу", 24), ("Горит ошибка", 18)]),
}


def num(v):
    v = float(v)
    return str(int(v)) if v.is_integer() else ("%.2f" % v).replace(".", ",")


COMPLEX = {"remont-vannoy", "remont-kuhni"}   # цены только на составные работы - цены «за всё» нет


def main_price(d):
    """Цена основной работы (первая строка P) с единицей: «от 55 BYN», «от 16 BYN за м²»."""
    if not d["P"] or d["slug"] in COMPLEX:
        return ""
    n, v = d["P"][0]
    m = re.search(r"за (погонный метр|м²|метр)", n)
    return "от %s BYN%s" % (num(v), " " + m[0] if m else "")


def rd(name):
    return open(os.path.join(ROOT, name), encoding="utf-8").read()


def wr(name, s):
    p = os.path.join(ROOT, name)
    if os.path.exists(p) and open(p, encoding="utf-8").read() == s:
        return 0
    open(p, "w", encoding="utf-8").write(s)
    return 1


def load():
    out = []
    for ln in rd("tools/uslugi_extra.txt").splitlines():
        if ln.startswith("@"):
            a = ln.lstrip("@").split("|")
            out.append({"cat": ln.startswith("@@"), "slug": a[0], "t": a[1], "svc": a[2], "sec": a[3], "P": [], "Q": []})
        elif ln.strip():
            k, v = ln[0], ln[2:].strip()
            if k == "P":
                out[-1]["P"] = [(x.rsplit("|", 1)[0].strip(), float(x.rsplit("|", 1)[1])) for x in v.split(";")]
            elif k == "Q":
                out[-1]["Q"].append(tuple(v.split("|", 1)))
            else:
                out[-1][k] = v
    return out


def cats():
    t = rd("cats.js")
    i = t.index("window.DCAT=")
    return json.loads(t[i + 12:t.index("];", i) + 1])


def put(t, name, block, before):
    """Вставить или обновить свой блок в чужой странице перед первым найденным якорем."""
    a, b = "<!--xt-%s-->" % name, "<!--/xt-%s-->" % name
    t = re.sub(re.escape(a) + r".*?" + re.escape(b) + r"\n?", "", t, flags=re.S)
    if not block:
        return t
    for x in before:
        if x in t:
            return t.replace(x, a + block + b + "\n" + x, 1)
    raise SystemExit("нет места для блока " + name)


def ptab(rows, note):
    return ('<div style="overflow-x:auto"><table class="xt-p" style="border-collapse:collapse;width:100%;max-width:640px">'
            + "".join('<tr><td style="padding:8px 10px;border-bottom:1px solid var(--ln)">%s</td><td style="padding:8px 10px;border-bottom:1px solid var(--ln);white-space:nowrap;text-align:right"><b>от %s BYN</b></td></tr>'
                      % (E(n), num(v)) for n, v in rows) + '</table></div><p class="small">%s</p>' % note)


def chips(xs):
    return '<p class="links">' + "".join('<a href="/uslugi/%s">%s</a>' % (s, E(t)) for s, t in xs) + "</p>"


def head(title, desc, slug, graph):
    url = "%s/uslugi/%s" % (SITE, slug)
    return ('<!doctype html>\n<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
            '<title>%s</title><meta name="description" content="%s">\n<link rel="canonical" href="%s"><meta name="robots" content="index,follow">\n'
            '<meta property="og:type" content="website"><meta property="og:site_name" content="desilvo"><meta property="og:locale" content="ru_BY">\n'
            '<meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s"><meta property="og:image" content="%s/og.png">\n'
            '<link rel="stylesheet" href="/uslugi/s.css">\n<script type="application/ld+json">%s</script>\n</head><body>\n'
            '<header><a class="logo" href="/">desilvo</a><nav><a href="/uslugi/">Услуги</a><a href="/app.html#masters">Исполнители</a><a class="btn" href="/app.html#new">Создать задание</a></nav></header>\n<main>\n'
            % (E(title), E(desc), url, E(title), E(desc), url, SITE, json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False).replace("</", "<\\/")))


PJS_SOURCE = rd("uslugi/p.js")
PJS_REVISION = sha256(PJS_SOURCE.encode("utf-8")).hexdigest()[:16]
PJS = f"/uslugi/p-{PJS_REVISION}.js"

def publish_client_script():
    return wr(PJS.lstrip("/"), PJS_SOURCE)

FOOT = ('</main>\n<footer><a href="/">desilvo</a> — исполнители по всей Беларуси · <a href="/uslugi/">Все услуги</a> · <a href="/ceny">Цены</a> · '
        f'<a href="/app.html#reg">Стать исполнителем</a></footer>\n<script src="/config.js"></script><script src="{PJS}"></script>\n</body></html>\n')
STEPS = ('<ol class="steps"><li><b>Опишите задачу</b> — что сделать, когда и где. Это займёт пару минут.</li><li><b>Получите отклики</b> — исполнители предложат цену и сроки.</li>'
         '<li><b>Выберите исполнителя</b> по рейтингу, отзывам и фото работ. Контакты откроются после выбора.</li><li><b>Оставьте отзыв</b> — оценку можно поставить только после выполненного заказа.</li></ol>')


def crumbs(xs):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(xs)]}


def cut(s, n=155):
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0].rstrip(" ,;:—") + "…"


def main():
    publish_client_script()
    data, C = load(), cats()
    names, own = {}, {}                      # раздел -> название; услуга -> её страница
    for f in sorted(os.listdir(U)):
        if not f.endswith(".html"):
            continue
        t = rd("uslugi/" + f)
        m = re.search(r'data-svc="([^"]*)" data-city=""', t)
        if m and "xt-page" not in t:
            own[html.unescape(m[1])] = f[:-5]
        if f.startswith("r-"):
            names[f[:-5]] = html.unescape(re.search(r"<h1>(.*?)</h1>", t)[1]).replace(" в Беларуси", "")
    for d in data:
        if d["cat"]:
            own[d["svc"]] = d["slug"]
    sec_svcs, sec_group = {}, {}
    for g in C:
        for c in g["c"]:
            for d in data:
                if d["cat"] and any(s["t"] == d["svc"] for s in c.get("s", [])):
                    sec_svcs[d["sec"]] = [(own[s["t"]], s["t"]) for s in c["s"] if s["t"] in own]
                    sec_group[d["sec"]] = g["t"]
                    names[d["sec"]] = c["t"]
    known = {s["t"] for g in C for c in g["c"] for s in c.get("s", [])}
    n = 0
    for d in data:
        assert d["svc"] in known, d["svc"]
        assert d["sec"] in names, d["sec"]
        assert d["cat"] or d["svc"] in own, d["svc"]
        assert len(d["Q"]) == 2 and d["L"] and d["F"] and d["T"], d["slug"]
        t, sec = d["t"], names[d["sec"]]
        title = "%s: цены и мастера в Беларуси | desilvo" % t if d["P"] else "%s в Беларуси: исполнители и цены | desilvo" % t
        desc = cut((t + " " + main_price(d)).strip() + ". " + d["L"])
        order = "/app.html#new-" + quote(d["svc"])
        trail = [("Главная", "/"), ("Услуги", "/uslugi/"), (sec, "/uslugi/" + d["sec"])]
        if not d["cat"]:
            trail.append((d["svc"], "/uslugi/" + own[d["svc"]]))
        graph = [crumbs(trail + [(t, "/uslugi/" + d["slug"])]),
                 {"@type": "Service", "serviceType": t, "name": t + " в Беларуси", "areaServed": {"@type": "Country", "name": "Беларусь"},
                  "provider": {"@type": "Organization", "name": "desilvo", "url": SITE}},
                 {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in d["Q"]]}]
        same = [(x["slug"], x["t"]) for x in data if x is not d and x["sec"] == d["sec"]][:10]
        h = head(title, desc, d["slug"], graph) + "<!--xt-page-->"
        h += '<nav class="bc">' + " › ".join('<a href="%s">%s</a>' % (u, E(x)) for x, u in trail) + " › " + E(t) + "</nav>\n"
        h += ('<section class="hero"><h1>%s в Беларуси</h1>\n<p>%s</p>\n<a class="btn big" href="%s">Создать задание</a>\n'
              '<p class="small">Бесплатно. Оплата напрямую исполнителю, без скрытых платежей.</p></section>\n' % (E(t), E(d["L"]), order))
        if d["P"]:
            h += "<h2>Сколько стоит</h2>" + ptab(d["P"], NOTE) + "\n"
        h += "<h2>От чего зависит цена</h2><p>%s</p>\n<h2>Что учесть заранее</h2><p>%s</p>\n" % (E(d["F"]), E(d["T"]))
        h += ('<h2>Исполнители: %s</h2><div id="ml" class="grid" data-svc="%s" data-city=""><div class="empty">Загрузка исполнителей…</div></div>\n'
              '<p><a href="/app.html#masters/%s">Все исполнители в каталоге →</a></p>\n' % (E(d["svc"][0].lower() + d["svc"][1:]) if d["svc"] not in ("Программирование 1С",) else E(d["svc"]), E(d["svc"]), quote(d["svc"])))
        # у отдельных работ другой заголовок: иначе seo_text_uslugi.py вставит сюда текст родительской услуги
        h += ("<h2>Как это работает</h2>" if d["cat"] else "<h2>Как заказать</h2>") + STEPS + "\n"
        h += "<h2>Частые вопросы</h2>" + "".join("<details><summary>%s</summary><p>%s</p></details>" % (E(q), E(a)) for q, a in d["Q"]) + "\n"
        if same:
            h += "<h2>Похожие работы</h2>" + chips(same) + "\n"
        h += '<p><a href="/uslugi/%s">Все услуги раздела «%s» →</a></p>\n' % (d["sec"], E(sec)) + FOOT
        p = "uslugi/%s.html" % d["slug"]
        if os.path.exists(os.path.join(ROOT, p)):   # сохранить то, что уже вставили gen_masters.py и seo_text_uslugi.py
            o = rd(p)
            m = re.search(r"<!--ssr-->.*?<!--/ssr-->", o, re.S)
            if m:
                h = h.replace('<div class="empty">Загрузка исполнителей…</div>', m[0], 1)
            m = re.search(r"<!--seo-text-->.*?<!--/seo-text--> ?", o, re.S)
            if m and d["cat"]:
                h = h.replace("<h2>Как это работает</h2>", m[0] + "<h2>Как это работает</h2>", 1)
        n += wr(p, h)
    # разделы, которых не было
    new_secs = []
    for s in sorted(sec_svcs):
        p = "uslugi/%s.html" % s
        if os.path.exists(os.path.join(ROOT, p)) and "xt-page" not in rd(p):
            continue
        new_secs.append(s)
        nm, xs = names[s], sec_svcs[s]
        low = ", ".join(x[1][0].lower() + x[1][1:] for x in xs)
        g = head("%s в Беларуси: услуги и исполнители | desilvo" % nm, cut("%s: %s. Опишите задачу бесплатно и сравните предложения исполнителей." % (nm, low)), s,
                 [crumbs([("Главная", "/"), ("Услуги", "/uslugi/"), (nm, "/uslugi/" + s)])]) + "<!--xt-page-->"
        g += ('<nav class="bc"><a href="/">Главная</a> › <a href="/uslugi/">Услуги</a> › %s</nav>\n<section class="hero"><h1>%s в Беларуси</h1><p>%s. Опишите задачу — исполнители сами предложат цену.</p>'
              '<a class="btn big" href="/app.html#new">Создать задание</a></section>\n<h2>Услуги</h2>%s\n<h2>Как это работает</h2>%s\n' % (E(nm), E(nm), E(nm + ": " + low), chips(xs), STEPS)) + FOOT
        n += wr(p, g)
    # ссылки: раздел -> мелкие работы, услуга -> её мелкие работы
    subs = [d for d in data if not d["cat"]]
    for s in sorted({d["sec"] for d in subs}):
        p = "uslugi/%s.html" % s
        blk = "<h2>Отдельные работы</h2>" + chips([(d["slug"], d["t"]) for d in subs if d["sec"] == s])
        n += wr(p, put(rd(p), "sec", blk, ["<h2>Как это работает</h2>"]))
    for svc in sorted({d["svc"] for d in subs}):
        p = "uslugi/%s.html" % own[svc]
        rows = "".join('<a href="/uslugi/%s">%s%s</a>' % (d["slug"], E(d["t"]), " — " + main_price(d) if main_price(d) else "") for d in subs if d["svc"] == svc)
        n += wr(p, put(rd(p), "sub", '<h2>Отдельные работы и цены</h2><p class="links">%s</p>' % rows, ["<h2>Частые вопросы</h2>"]))
    # ремонт техники: пример цен сервисного центра
    for s, (url, rows) in KEPLER.items():
        p = "uslugi/%s.html" % s
        note = 'Пример: сервисный центр <a href="%s">Кеплер-Центр</a> в Гомеле, декабрь 2026 года. Цены «от», в белорусских рублях. У других исполнителей они могут отличаться, точную стоимость называют после диагностики.' % url
        n += wr(p, put(rd(p), "kepler", "<h2>Сколько стоит ремонт</h2>" + ptab(rows, note), ["<h2>Частые вопросы</h2>"]))
    # список всех услуг
    blk = "".join("<h3>%s</h3>%s" % (('<a href="/uslugi/%s">%s</a>' % (s, E(names[s]))), chips(sec_svcs[s] if s in new_secs else [(d["slug"], d["t"]) for d in data if d["sec"] == s and d["cat"]]))
                  for s in sorted(sec_svcs, key=lambda x: (sec_group[x], names[x])))
    blk = "<h2>Отдельные работы</h2>" + chips([(d["slug"], d["t"]) for d in subs]) + "<h2>Ещё услуги</h2>" + blk
    n += wr("uslugi/index.html", put(rd("uslugi/index.html"), "hub", blk, ["<h2>Популярные услуги по городам</h2>"]))
    # страница цен
    rows = "".join('<tr><td><a href="/uslugi/%s">%s</a></td><td class="p">%s</td></tr>' % (d["slug"], E(d["t"]), main_price(d)) for d in data if main_price(d))
    blk = '<h2>Ориентиры цен по отдельным работам</h2><p>%s</p><div class="cat"><table class="ptab"><tr><th>Работа</th><th>Цена</th></tr>%s</table></div>' % (E(NOTE), rows)
    n += wr("ceny.html", put(rd("ceny.html"), "ceny", blk, ["<h2>Почему цены отличаются</h2>"]))
    # карта сайта
    sm = rd("sitemap.xml")
    for s in [d["slug"] for d in data] + new_secs:
        u = "%s/uslugi/%s" % (SITE, s)
        if "<loc>%s</loc>" % u not in sm:
            sm = sm.replace("</urlset>", "<url><loc>%s</loc><lastmod>%s</lastmod></url>\n</urlset>" % (u, DATE))
    n += wr("sitemap.xml", sm)
    print("страниц услуг:", len(data), "разделов:", len(new_secs), new_secs, "изменено файлов:", n)


if __name__ == "__main__":
    main()
