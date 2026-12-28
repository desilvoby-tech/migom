#!/usr/bin/env python3
"""Страницы «услуга + город» и страницы всех городов Беларуси /uslugi/v-<город> (28.12.2026).

Для каждой услуги каталога и каждого населённого пункта из geo.js создаёт страницу услуги.
Сохраняет существующие адреса, в том числе страницы отдельных видов работ.

Создаёт только страницы, которых ещё нет или которые сделал сам (метка <!--xt-city-->); старые городские страницы не меняет.
Без исполнителей в городе страница получает noindex: его снимает и ставит tools/gen_masters.py каждый час. Туда же, в sitemap-masters.xml,
попадают открытые для поиска городские страницы. Ещё добавляет meta keywords всем страницам /uslugi/, где их нет, и ссылки на города на странице услуги.
Порядок запуска из корня: gen_uslugi_extra.py, gen_uslugi_goroda.py, gen_uslugi_ceny.py. Повторный запуск безопасен.
"""
import glob, html, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_uslugi_extra as X
import gen_uslugi_ceny as P
from urllib.parse import quote

E, num, rd, wr = X.E, X.num, X.rd, X.wr
import goroda as G
ALL = G.cities()
CITIES = [x[:3] for x in ALL if x[1] in G.BIG]
OLD7 = {x[0] for x in ALL if x[1] in G.MAIN}


def fold(items, n=10):
    """Первые n ссылок и остальные под «Смотреть ещё»."""
    if len(items) <= n + 2:
        return X.chips(items)
    return X.chips(items[:n]) + '<details class="more"><summary>Смотреть ещё (%d)</summary>%s</details>' % (len(items) - n, X.chips(items[n:]))


def masters():
    """Исполнители из базы; без доступа к ней (локальный запуск) — None."""
    try:
        import gen_masters as M
        return [m for m in M.fetch_masters(*M.cfg()) if m.get("name")]
    except Exception as e:
        print("база недоступна, малые города без страниц услуг:", type(e).__name__)
        return None


low = lambda s: s if len(s) > 1 and (s[1].isupper() or s[1].isdigit()) else s[0].lower() + s[1:]


def bases():
    works = {d["slug"]: d for d in X.load()}
    out = {}
    for f in sorted(glob.glob(os.path.join(X.U, "*.html"))):
        s = os.path.basename(f)[:-5]
        t = rd("uslugi/%s.html" % s)
        m = re.search(r'data-svc="([^"]*)" data-city=""', t)
        if not m:
            continue
        name = re.sub(r" в Беларуси$", "", html.unescape(re.search(r"<h1>(.*?)</h1>", t)[1]))
        hero = html.unescape(re.sub(r"<[^>]+>", "", re.search(r'<section class="hero">.*?<p[^>]*>(.*?)</p>', t, re.S)[1]))
        hero = re.split(r"\s*(?:Найдите исполнителя рядом|Опишите задачу)", hero)[0].strip()
        b = re.search(r"<h2>Похожие (?:услуги|работы)[^<]*</h2><p class=\"links\">(.*?)</p>", t, re.S)
        near = re.findall(r'href="/uslugi/([^"]+)"', b[1]) if b else []
        sec = re.search(r'href="/uslugi/(r-[^"]+)">([^<]+)</a> ›', t) or re.search(r'href="/uslugi/(r-[^"]+)">([^<]+)</a>', t)
        w = works.get(s)
        out[s] = {"svc": html.unescape(m[1]), "name": name, "hero": hero, "near": near, "sec": sec and (sec[1], html.unescape(sec[2])),
                  "work": w if w and not w["cat"] else None}
    return out


def rows_of(s, prices, works):
    r = prices.get(s) or [(a, v) for a, v in (works[s]["P"] if s in works else [])]
    if not r and s in X.KEPLER:
        r = X.KEPLER[s][1]
    return [(a, v) for a, v in r if v]


def primary_services(bases, catalog):
    """По одному основному адресу на услугу каталога."""
    primary = {}
    for slug, base in bases.items():
        service = base["svc"]
        if service not in catalog or base["work"]:
            continue
        if service not in primary or base["name"] == service:
            primary[service] = slug
    missing = catalog.keys() - primary.keys()
    if missing:
        raise ValueError("Нет основной страницы услуг: " + ", ".join(sorted(missing)))
    return primary


def area_page(slug, base, city, catalog, texts):
    city_slug, city_name, city_where = city
    service = base["svc"]
    title = f"{base['name']} в {city_where}"
    url = f"/uslugi/{slug}-{city_slug}"
    city_url = f"/uslugi/v-{city_slug}"
    category, tasks = catalog[service]
    group = texts["groups"].get(category, {})
    article = texts["services"].get(service, {})
    order = f"/app.html#new/{quote(service, safe='')}/{quote(city_name, safe='')}"
    catalogue = f"/app.html#masters/{quote(service, safe='')}/{quote(city_name, safe='')}"
    work_list = "".join(f"<li>{E(task)}</li>" for task in dict.fromkeys(tasks))
    details = f"<h3>Что можно заказать</h3><ul>{work_list}</ul>" if work_list else ""
    advice = "".join(f"<p>{E(tip)}</p>" for tip in dict.fromkeys(filter(None, (
        article.get("brief") or group.get("brief"), article.get("ask") or group.get("ask"),
    ))))
    intro = base["hero"] or f"Сравните анкеты и оставьте заявку на услугу «{service}»."
    return (
        '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="robots" content="noindex,follow">'
        f'<title>{E(title)} | desilvo</title>'
        f'<meta name="description" content="{E(X.cut(title + ". " + intro, 165))}">'
        f'<link rel="canonical" href="{X.SITE}{url}">'
        '<link rel="stylesheet" href="/uslugi/s.css"></head><body><!--area-service-->'
        '<header><a class="logo" href="/">desilvo</a><nav><a href="/uslugi/">Услуги</a>'
        f'<a href="{catalogue}">Исполнители</a></nav></header><main>'
        f'<nav class="bc"><a href="/uslugi/">Услуги</a> › <a href="{city_url}">{E(city_name)}</a></nav>'
        f'<section class="hero"><h1>{E(title)}</h1><p>{E(intro)}</p>'
        f'<a class="btn big" href="{order}">Создать задание</a></section>'
        f'<h2 id="specialists">Исполнители в {E(city_where)}</h2>'
        f'<div id="ml" class="grid" data-svc="{E(service)}" data-city="{E(city_name)}">'
        '<div class="empty">Загрузка исполнителей…</div></div>'
        f'<p><a href="{catalogue}">Открыть список в каталоге →</a></p>'
        f'<article class="seo-text"><h2>Как выбрать исполнителя в {E(city_where)}</h2>'
        f'{details}{advice}<p>Сравните, какие работы входят в предложение, сроки и условия оплаты. '
        f'Уточните, входят ли в стоимость выезд и материалы, если они понадобятся.</p></article>'
        f'<p class="links"><a href="/uslugi/{slug}">{E(base["name"])} в других городах</a>'
        f'<a href="{city_url}">Другие услуги в {E(city_where)}</a></p>\n' + X.FOOT
    )


def add_area_pages(bases, primary, catalog, cities):
    import seo_text_uslugi as SEO

    texts = json.loads(rd("tools/seo_texts_uslugi.json"))
    existing = {}
    for entry in os.scandir(X.U):
        if not entry.name.endswith(".html"):
            continue
        marker = SEO.MARK_RE.search(rd("uslugi/" + entry.name))
        if marker and marker[2]:
            key = tuple(html.unescape(value) for value in marker.groups())
            existing.setdefault(key, []).append(entry.name[:-5])

    routes = {}
    created = 0
    for service, slug in primary.items():
        for city_slug, city_name, city_where, _ in cities:
            key = service, city_name
            expected = f"{slug}-{city_slug}"
            old = existing.get(key, [])
            if old:
                # Сохраняем существующий адрес, даже если его суффикс отличается.
                routes[key] = expected if expected in old else min(old)
                continue
            filename = f"uslugi/{expected}.html"
            if os.path.exists(os.path.join(X.ROOT, filename)):
                raise ValueError("Совпали адреса услуг: " + expected)
            created += wr(filename, area_page(slug, bases[slug], (city_slug, city_name, city_where), catalog, texts))
            routes[key] = expected
    return routes, created


def page(s, b, city, B, rows, exists):
    c, cn, ci = city
    slug, name, n = "%s-%s" % (s, c), b["name"], low(b["name"])
    top = rows[0] if rows and s not in X.COMPLEX else None   # цена основной работы, а не самой дешёвой
    unit = re.search(r", (за [^,]+)$", top[0]) if top else None
    frm = "от %s BYN%s" % (num(top[1]), " " + unit[1] if unit else "") if top else ""
    title = "%s в %s: %s | desilvo" % (name, ci, "цены %s, исполнители" % frm if frm and c == "gomel" else "цены и исполнители")
    desc = X.cut("%s в %s. %s Создайте задание бесплатно — исполнители ответят с ценой и сроком." % (name, ci, b["hero"]), 180)
    kw = ", ".join(["%s %s" % (n, cn), "%s в %s" % (n, ci), "%s %s цена" % (n, cn), "%s недорого %s" % (n, cn), "%s отзывы" % n,
                    "заказать %s %s" % (n, cn), "частный мастер %s" % cn, "услуги %s" % cn, "desilvo"])
    if rows:
        ex = "; ".join("%s — от %s BYN" % (low(a), num(v)) for a, v in rows[:3])
        a1 = ("Ориентир по Гомелю: %s. " % ex) + ("Точную цену исполнитель назовёт в отклике." if c == "gomel" else "В %s цены могут отличаться, точную назовёт исполнитель в отклике." % ci)
    else:
        a1 = "Цена зависит от объёма и срока. Опишите задачу: исполнители ответят со своей ценой, а вы выберете подходящую."
    qa = [("Сколько стоит услуга «%s» в %s?" % (name, ci), a1),
          ("Как найти исполнителя в %s?" % ci, "Создайте задание, укажите город и адрес или район, приложите фото, если они помогут. Исполнители сами откликнутся, а вы сравните цены и отзывы."),
          ("Это платно для заказчика?", "Нет, создать задание и получить отклики можно бесплатно. Работу вы оплачиваете напрямую исполнителю.")]
    order = "/app.html#new-" + quote(b["svc"])
    graph = [X.crumbs([("Главная", "/"), ("Услуги", "/uslugi/"), ("Услуги в " + ci, "/uslugi/v-" + c), ("%s в %s" % (name, ci), "/uslugi/" + slug)]),
             {"@type": "Service", "serviceType": name, "name": "%s в %s" % (name, ci), "areaServed": {"@type": "City", "name": cn},
              "provider": {"@type": "Organization", "name": "desilvo", "url": X.SITE}},
             {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qa]}]
    h = X.head(title, desc, slug, graph)
    h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex,follow">', 1).replace('<meta name="robots" content="index,follow">', '<meta name="keywords" content="%s">' % E(kw), 1)
    h += '<!--xt-city--><nav class="bc"><a href="/">Главная</a> › <a href="/uslugi/">Услуги</a> › <a href="/uslugi/v-%s">Услуги в %s</a> › %s</nav>\n' % (c, ci, E(name))
    h += ('<section class="hero"><h1>%s в %s</h1><p>%s</p><a class="btn big" href="%s">Создать задание</a>'
          '<p class="small">Бесплатно. Исполнители сами откликнутся с ценой и сроками, оплата напрямую исполнителю.</p></section>\n' % (E(name), ci, E(b["hero"]), order))
    if b["work"]:
        h += "<h2>От чего зависит цена</h2><p>%s</p>\n" % E(b["work"]["F"])
    sv = b["svc"]
    h += ('<h2>Исполнители: %s в %s</h2><div id="ml" class="grid" data-svc="%s" data-city="%s"><div class="empty">Загрузка исполнителей…</div></div>'
          '<p><a href="/app.html#masters/%s/%s">Все исполнители в каталоге →</a></p>\n' % (E(low(sv)), ci, E(sv), cn, quote(sv), quote(cn)))
    h += ("<h2>Как заказать</h2>" if b["work"] else "<h2>Как это работает</h2>") + X.STEPS + "\n"
    h += "<h2>Частые вопросы</h2>" + "".join("<details><summary>%s</summary><p>%s</p></details>" % (E(q), E(a)) for q, a in qa) + "\n"
    h += "<h2>%s в других городах</h2>" % E(name) + fold([("%s-%s" % (s, k), "%s в %s" % (name, i)) for k, _, i in CITIES if k != c], 6) + "\n"
    near = [(x + "-" + c, B[x]["name"]) for x in b["near"] if x in B][:10]
    if near:
        h += "<h2>Другие услуги в %s</h2>" % ci + X.chips(near) + "\n"
    h += '<p><a href="/uslugi/%s">%s: общая страница услуги →</a></p>\n' % (s, E(name)) + X.FOOT
    if exists:   # сохранить вставленное другими скриптами
        o = rd("uslugi/%s.html" % slug)
        m = re.search(r"<!--ssr-->.*?<!--/ssr-->", o, re.S)
        if m:
            h = h.replace('<div class="empty">Загрузка исполнителей…</div>', m[0], 1).replace('<meta name="robots" content="noindex,follow">', "", 1)
        m = re.search(r"<!--seo-text-->.*?<!--/seo-text--> ?", o, re.S)
        if m:
            h = h.replace("<h2>Как это работает</h2>", m[0] + "<h2>Как это работает</h2>", 1)
        m = P.BLOCK.search(o)
        if m:
            h = h.replace("<h2>Частые вопросы</h2>", m[0] + "<h2>Частые вопросы</h2>", 1)
    return h


def main():
    import gen_profile_works
    import seo_text_uslugi as SEO

    X.main()   # страницы из uslugi_extra.txt: новые услуги появляются без отдельного запуска
    B, prices, works = bases(), P.load(), {d["slug"]: d for d in X.load()}
    catalog = SEO.load_cats()
    primary = primary_services(B, catalog)
    ms = masters()
    n = made = 0
    names = {x[1]: x[:3] for x in ALL}
    active = {}                                     # город -> услуги, по которым есть исполнители
    for m in ms or []:
        for c in m.get("cities") or []:
            active.setdefault(c, set()).update(m.get("services") or [])
    big = {x[0] for x in CITIES}
    small = [names[c] for c in active if c in names and names[c][0] not in big]
    for s, b in B.items():
        rows = rows_of(s, prices, works)
        # в малых городах — только сами услуги, без отдельных работ
        extra = [c for c in small if b["svc"] in active[c[1]] and not b["work"]]
        for city in CITIES + extra:
            f = "uslugi/%s-%s.html" % (s, city[0])
            ex = os.path.exists(os.path.join(X.ROOT, f))
            if ex and "<!--xt-city-->" not in rd(f):
                continue
            made += 1
            n += wr(f, page(s, b, city, B, rows, ex))
    routes, added = add_area_pages(B, primary, catalog, ALL)
    work_routes = dict(routes)
    for slug, base in B.items():
        if not base["work"]:
            continue
        for city_slug, city_name, _, _ in ALL:
            local = f"{slug}-{city_slug}"
            if os.path.exists(os.path.join(X.U, local + ".html")):
                work_routes.setdefault((base["name"], city_name), local)
    work_hubs = gen_profile_works.generate(ALL, work_routes, catalog)
    for s, b in B.items():
        # Ссылки на города на основной странице услуги.
        t = rd("uslugi/%s.html" % s)
        old = " по городам</h2>" in re.sub(r"<!--xt-gor-->.*?<!--/xt-gor-->", "", t, flags=re.S)
        main_service = primary.get(b["svc"]) == s
        cs = [x[:3] for x in (ALL if main_service else CITIES) if not old or x[0] not in OLD7]
        links = [(routes[b["svc"], name] if main_service else f"{s}-{k}", f"{b['name']} в {i}") for k, name, i in cs]
        blk = "<h2>%s %s</h2>" % (E(b["name"]), "в других городах" if old else "по городам") + fold(links, 7)
        n += wr("uslugi/%s.html" % s, X.put(t, "gor", blk, ["<h2>Похожие ", '<p><a href="/uslugi/r-', "</main>"]))
    # страницы городов
    secs = {}
    for s, b in B.items():
        secs.setdefault(b["sec"] or ("", "Другие услуги"), []).append((s, b["name"]))
    sm = rd("sitemap.xml")
    for c, cn, ci, reg in ALL:
        url = "v-" + c
        title = "Услуги в %s: мастера и частные исполнители, цены | desilvo" % ci
        desc = "Все услуги в %s: ремонт, сантехник, электрик, уборка, красота, репетиторы, перевозки. Создайте задание бесплатно и сравните цены исполнителей." % ci
        h = X.head(title, desc, url, [X.crumbs([("Главная", "/"), ("Услуги", "/uslugi/"), ("Услуги в " + ci, "/uslugi/" + url)])]).replace(
            '<link rel="canonical"', '<meta name="keywords" content="%s"><link rel="canonical"' % E("услуги %s, мастера %s, частные мастера %s, услуги в %s цены, найти мастера %s, исполнители %s, desilvo" % (cn, cn, cn, ci, cn, cn)), 1)
        h += '<!--xt-city--><nav class="bc"><a href="/">Главная</a> › <a href="/uslugi/">Услуги</a> › Услуги в %s</nav>\n' % ci
        h += ('<section class="hero"><h1>Услуги в %s</h1><p>Мастера, репетиторы, уборка, перевозки, красота и другие исполнители в %s. Опишите задачу — они ответят с ценой и сроком.</p>'
              '<a class="btn big" href="/app.html#new">Создать задание</a></section>\n' % (ci, ci))
        has = os.path.exists
        def lk(s):
            service = B[s]["svc"]
            if primary.get(service) == s:
                return routes[service, cn]
            local = f"{s}-{c}"
            return local if has(os.path.join(X.U, local + ".html")) else s
        live = sorted(active.get(cn, ()))
        if live:
            h += "<h2>Сейчас в %s есть исполнители</h2>" % ci + fold([(lk(s), b["name"]) for s, b in B.items() if b["svc"] in live and not b["work"]], 12) + "\n"
        if cn in work_hubs:
            h += '<p><a href="%s">Посмотреть отдельные работы из анкет →</a></p>\n' % work_hubs[cn]
        for i, ((k, sn), xs) in enumerate(sorted(secs.items(), key=lambda x: x[0][1])):
            h += '<details class="more"%s><summary>%s в %s</summary>' % (" open" if i < 3 else "", E(sn), ci) + X.chips([(lk(s), nm) for s, nm in xs]) + "</details>\n"
        near = [x for x in ALL if x[0] != c and x[3] == reg and x[0] not in big] if c not in OLD7 else []
        if near:
            h += "<h2>Рядом: %s</h2>" % E(reg.replace("обл.", "область")) + fold([("v-" + x[0], x[1]) for x in near]) + "\n"
        h += "<h2>Крупные города</h2>" + fold([("v-" + k, "Услуги в " + i) for k, _, i in CITIES if k != c]) + "\n" + X.FOOT
        o = rd("uslugi/%s.html" % url) if has(os.path.join(X.U, url + ".html")) else ""
        closed = not (c in OLD7 or live) if ms is not None else (c not in OLD7 and (not o or "noindex" in o))
        if closed:                                  # пустая страница города закрыта от поиска, пока там нет исполнителей
            h = h.replace('<meta name="robots" content="index,follow">', '<meta name="robots" content="noindex,follow">', 1)
        n += wr("uslugi/%s.html" % url, h)
        u = "%s/uslugi/%s" % (X.SITE, url)
        if c in OLD7 and "<loc>%s</loc>" % u not in sm:
            sm = sm.replace("</urlset>", "<url><loc>%s</loc><lastmod>2026-12-28</lastmod></url>\n</urlset>" % u)
    n += wr("sitemap.xml", sm)
    n += wr("uslugi/index.html", X.put(rd("uslugi/index.html"), "goroda", "<h2>Услуги по городам</h2>" + fold([("v-" + x[0], x[1]) for x in ALL], 22), ["<!--xt-hub-->", "<h2>Популярные услуги по городам</h2>"]))
    # keywords, где их нет
    kwn = 0
    for f in sorted(glob.glob(os.path.join(X.U, "*.html"))):
        f = "uslugi/" + os.path.basename(f)
        t = rd(f)
        if 'id="ml"' in t:
            updated = re.sub(r'src="/uslugi/p\.js(?:\?[^"]*)?"', f'src="{X.PJS}"', t)
            if updated != t:
                n += wr(f, updated)
                t = updated
        if 'name="keywords"' in t or "<!--area-service-->" in t:
            continue
        nm = low(re.sub(r" в Беларуси$", "", html.unescape(re.sub(r"<[^>]+>", "", re.search(r"<h1[^>]*>(.*?)</h1>", t, re.S)[1]))))
        kw = "%s, %s цена, %s стоимость, %s Минск, %s Гомель, %s Беларусь, заказать %s, частные исполнители, desilvo" % ((nm,) * 7)
        kwn += wr(f, re.sub(r'(<meta name="description" content="[^"]*">)', lambda m: m[1] + '<meta name="keywords" content="%s">' % E(kw), t, count=1))
    print("услуг каталога:", len(primary), "городов:", len(ALL), "пар:", len(routes),
          "новых страниц:", added, "страниц прежнего шаблона:", made, "изменено файлов:", n, "добавлены keywords:", kwn)


if __name__ == "__main__":
    main()
