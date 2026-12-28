#!/usr/bin/env python3
"""Таблицы «Виды работ и цены» на страницах /uslugi/, где таблицы цен ещё нет (27.12.2026).

Цены - tools/uslugi_ceny.txt (ориентиры «от» по Гомелю). Для ремонта техники по городам - цены Кеплер-Центра (KEPLER из gen_uslugi_extra.py).
Без цены строка получает «по запросу» и ссылку на заявку. На страницах разделов (r-*) - таблица услуг раздела.
Повторный запуск безопасен: свой блок стоит между <!--xt-tab--> … <!--/xt-tab-->. Запуск из корня: python3 tools/gen_uslugi_ceny.py
"""
import glob, html, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_uslugi_extra as X
from urllib.parse import quote

E, num, rd, wr = X.E, X.num, X.rd, X.wr
BLOCK = re.compile(r"<!--xt-tab-->.*?<!--/xt-tab-->\n?", re.S)
import goroda
BYCITY = re.compile(r"-(?:%s|bobruisk)$" % "|".join(sorted((x[0] for x in goroda.cities()), key=len, reverse=True)))
TD = 'style="padding:8px 10px;border-bottom:1px solid var(--ln)%s"'
PARTS = {"remont-holodilnika", "remont-mikrovolnovki", "remont-pylesosa", "remont-plity-i-duhovki"}   # цены вместе с деталями
ANCHORS = ["<h2>Частые вопросы</h2>", "<!--seo-text-->", "<h2>Как это работает</h2>"]


def load():
    d = {}
    for l in open(os.path.join(X.ROOT, "tools/uslugi_ceny.txt"), encoding="utf-8"):
        l = l.strip()
        if l and l[0] != "#":
            s, r = l.split("|", 1)
            if s in d:
                raise SystemExit("повтор: " + s)
            d[s] = [(a, float(b) if b else None) for a, b in (x.rsplit("=", 1) for x in r.split(";"))]
    for w in X.load():   # виды работ без цены из uslugi_extra.txt
        if w.get("W") and w["slug"] not in d:
            d[w["slug"]] = [(a.strip(), None) for a in w["W"].split(";")]
    return d


def table(rows, href, head, note):
    """rows: (html-название, цена или None)"""
    tr = ['<tr><td %s>%s</td><td %s>%s</td></tr>' % (TD % "", a, TD % ";white-space:nowrap;text-align:right",
          ("<b>%s</b>" % v) if v else '<a href="%s">по запросу</a>' % href) for a, v in rows]
    tab = lambda x: '<div style="overflow-x:auto"><table class="xt-p" style="border-collapse:collapse;width:100%;max-width:640px">' + "".join(x) + "</table></div>"
    n = 6 if len(tr) > 8 else len(tr)
    more = '<details class="more"><summary>Смотреть ещё (%d)</summary>%s</details>' % (len(tr) - n, tab(tr[n:])) if len(tr) > n else ""
    return '<h2>%s</h2>%s%s<p class="small">%s</p>' % (head, tab(tr[:n]), more, note)


def main():
    prices, n, priced, asked, skipped = load(), 0, 0, [], 0
    files = [os.path.relpath(p, X.ROOT) for p in sorted(glob.glob(os.path.join(X.U, "*.html")))]
    slugs = {os.path.basename(f)[:-5] for f in files}
    for s in list(prices):
        if s not in slugs:
            raise SystemExit("нет страницы " + s)
    # минимальная цена услуги - для таблиц разделов
    low, works = {}, {d["slug"]: d["P"] for d in X.load()}
    for d in X.load():
        if d["P"] and d["slug"] not in X.COMPLEX:
            low[d["slug"]] = min(v for _, v in d["P"])
    for s, r in prices.items():
        v = [(p, a) for a, p in r if p]
        if v:
            p, a = min(v, key=lambda x: x[0])
            u = re.search(r", (за [^,]+)$", a)
            low[s] = (p, u[1] if u else "")
    for s, (_, r) in X.KEPLER.items():
        low[s] = min(v for _, v in r)
    for f in files:
        s = os.path.basename(f)[:-5]
        t = rd(f)
        if "<!--area-service-->" in t:
            continue
        o = BLOCK.sub("", t)
        if s == "index" or s.startswith("v-") or "xt-p\"" in o or "<table" in o:
            skipped += 1
            if o != t:
                n += wr(f, o)
            continue
        if s.startswith("r-"):
            m = re.search(r'<h2>Услуги</h2>(<p class="links">.*?</p>)', o, re.S)
            rows = []
            for k, a in re.findall(r'href="/uslugi/([^"]+)">([^<]+)</a>', m[1]):
                v = low.get(k)
                v, u = v if isinstance(v, tuple) else (v, "")
                rows.append(('<a href="/uslugi/%s">%s</a>' % (k, a), "от %s BYN%s" % (num(v), " " + u if u else "") if v else None))
            blk = table(rows, "/app.html#new", "Цены на услуги раздела", "Самая низкая цена «от» среди работ услуги, в белорусских рублях, без материалов. Ориентир по открытым прайсам, в основном в Гомеле.")
        else:
            base = BYCITY.sub("", s)
            href = re.search(r'href="(/app\.html#new-[^"]+)"', o)
            href = href[1] if href else "/app.html#new"
            if base in X.KEPLER:
                url, r = X.KEPLER[base]
                rows = [(E(a), "от %s BYN" % num(v)) for a, v in r]
                note = 'Пример: сервисный центр <a href="%s">Кеплер-Центр</a> в Гомеле, декабрь 2026 года. У других исполнителей цены могут отличаться, точную стоимость называют после диагностики.' % url
            else:
                r = prices.get(base) or works.get(base)
                if not r:
                    src = o if base == s else rd("uslugi/%s.html" % base)
                    m = re.search(r'<h2>Что входит</h2><p class="links">(.*?)</p>', src, re.S) or re.search(r'<!--xt-tab-->.*?</table>', src, re.S)
                    r = [(html.unescape(a), None) for a in (re.findall(r">([^<]+)</a>", m[1]) if m.lastindex else re.findall(r"<tr><td[^>]*>([^<]+)</td>", m[0]))] if m else []
                if not r:
                    raise SystemExit("нет строк для " + s)
                rows = [(E(a), "от %s BYN" % num(v) if v else None) for a, v in r]
                note = E(X.NOTE.replace("за работу без материалов", "за работу вместе с деталями") if base in PARTS else X.NOTE) if any(v for _, v in r) else "Цену назовёт исполнитель: опишите задачу, и он ответит с суммой и сроком. Заявка бесплатная."
            if any(v for _, v in rows):
                priced += 1
            else:
                asked.append(s)
            blk = table(rows, href, "Виды работ и цены", note)
        for a in ANCHORS:
            if a in o:
                o = o.replace(a, "<!--xt-tab-->" + blk + "<!--/xt-tab-->\n" + a, 1)
                break
        else:
            raise SystemExit("нет места: " + s)
        n += wr(f, o)
    print("изменено файлов:", n, "с ценами:", priced, "по запросу:", len(asked), "уже были:", skipped)
    print(" ".join(asked))
    import gen_uslugi_polnota
    gen_uslugi_polnota.main()


if __name__ == "__main__":
    main()
