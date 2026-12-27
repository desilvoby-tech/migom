#!/usr/bin/env python3
"""Страницы «услуга + город» для всех услуг и страницы городов /uslugi/v-<город> (28.12.2026).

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
CITIES = [("minsk", "Минск", "Минске"), ("gomel", "Гомель", "Гомеле"), ("brest", "Брест", "Бресте"), ("vitebsk", "Витебск", "Витебске"),
          ("grodno", "Гродно", "Гродно"), ("mogilev", "Могилёв", "Могилёве"), ("bobruisk", "Бобруйск", "Бобруйске")]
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
    h += "<h2>%s в других городах</h2>" % E(name) + X.chips([("%s-%s" % (s, k), "%s в %s" % (name, i)) for k, _, i in CITIES if k != c]) + "\n"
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
    B, prices, works = bases(), P.load(), {d["slug"]: d for d in X.load()}
    n = made = 0
    for s, b in B.items():
        rows = rows_of(s, prices, works)
        for city in CITIES:
            f = "uslugi/%s-%s.html" % (s, city[0])
            ex = os.path.exists(os.path.join(X.ROOT, f))
            if ex and "<!--xt-city-->" not in rd(f):
                continue
            made += 1
            n += wr(f, page(s, b, city, B, rows, ex))
        # ссылки на города на странице услуги
        t = rd("uslugi/%s.html" % s)
        if " по городам</h2>" not in re.sub(r"<!--xt-gor-->.*?<!--/xt-gor-->", "", t, flags=re.S):
            blk = "<h2>%s по городам</h2>" % E(b["name"]) + X.chips([("%s-%s" % (s, k), "%s в %s" % (b["name"], i)) for k, _, i in CITIES])
            n += wr("uslugi/%s.html" % s, X.put(t, "gor", blk, ["<h2>Похожие ", '<p><a href="/uslugi/r-', "</main>"]))
    # страницы городов
    secs = {}
    for s, b in B.items():
        secs.setdefault(b["sec"] or ("", "Другие услуги"), []).append((s, b["name"]))
    sm = rd("sitemap.xml")
    for c, cn, ci in CITIES:
        url = "v-" + c
        title = "Услуги в %s: мастера и частные исполнители, цены | desilvo" % ci
        desc = "Все услуги в %s: ремонт, сантехник, электрик, уборка, красота, репетиторы, перевозки. Создайте задание бесплатно и сравните цены исполнителей." % ci
        h = X.head(title, desc, url, [X.crumbs([("Главная", "/"), ("Услуги", "/uslugi/"), ("Услуги в " + ci, "/uslugi/" + url)])]).replace(
            '<link rel="canonical"', '<meta name="keywords" content="%s"><link rel="canonical"' % E("услуги %s, мастера %s, частные мастера %s, услуги в %s цены, найти мастера %s, исполнители %s, desilvo" % (cn, cn, cn, ci, cn, cn)), 1)
        h += '<!--xt-city--><nav class="bc"><a href="/">Главная</a> › <a href="/uslugi/">Услуги</a> › Услуги в %s</nav>\n' % ci
        h += ('<section class="hero"><h1>Услуги в %s</h1><p>Мастера, репетиторы, уборка, перевозки, красота и другие исполнители в %s. Опишите задачу — они ответят с ценой и сроком.</p>'
              '<a class="btn big" href="/app.html#new">Создать задание</a></section>\n' % (ci, ci))
        for (k, sn), xs in sorted(secs.items(), key=lambda x: x[0][1]):
            h += "<h2>%s в %s</h2>" % (E(sn), ci) + X.chips([("%s-%s" % (s, c), nm) for s, nm in xs]) + "\n"
        h += "<h2>Другие города</h2>" + X.chips([("v-" + k, "Услуги в " + i) for k, _, i in CITIES if k != c]) + "\n" + X.FOOT
        n += wr("uslugi/%s.html" % url, h)
        u = "%s/uslugi/%s" % (X.SITE, url)
        if "<loc>%s</loc>" % u not in sm:
            sm = sm.replace("</urlset>", "<url><loc>%s</loc><lastmod>2026-12-28</lastmod></url>\n</urlset>" % u)
    n += wr("sitemap.xml", sm)
    n += wr("uslugi/index.html", X.put(rd("uslugi/index.html"), "goroda", "<h2>Услуги по городам</h2>" + X.chips([("v-" + k, "Услуги в " + i) for k, _, i in CITIES]), ["<!--xt-hub-->", "<h2>Популярные услуги по городам</h2>"]))
    # keywords, где их нет
    kwn = 0
    for f in sorted(glob.glob(os.path.join(X.U, "*.html"))):
        f = "uslugi/" + os.path.basename(f)
        t = rd(f)
        if 'name="keywords"' in t:
            continue
        nm = low(re.sub(r" в Беларуси$", "", html.unescape(re.sub(r"<[^>]+>", "", re.search(r"<h1[^>]*>(.*?)</h1>", t, re.S)[1]))))
        kw = "%s, %s цена, %s стоимость, %s Минск, %s Гомель, %s Беларусь, заказать %s, частные исполнители, desilvo" % ((nm,) * 7)
        kwn += wr(f, re.sub(r'(<meta name="description" content="[^"]*">)', lambda m: m[1] + '<meta name="keywords" content="%s">' % E(kw), t, count=1))
    print("услуг:", len(B), "городских страниц:", made, "изменено файлов:", n, "добавлены keywords:", kwn)


if __name__ == "__main__":
    main()
