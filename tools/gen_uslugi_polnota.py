#!/usr/bin/env python3
"""Наполнение страниц /uslugi/: частые неисправности, марки, расширенные «Частые вопросы» (28.12.2026).

Данные - tools/uslugi_polnota.txt и строки N (неисправности) и B (марки) в tools/uslugi_extra.txt.
Блоки попадают на страницу услуги и на все её городские страницы. Отзывы и рейтинги здесь не создаются: их показывают анкеты.
Вызывается в конце gen_uslugi_ceny.py, поэтому работает и в ежечасной сборке. Отдельный запуск из корня: python3 tools/gen_uslugi_polnota.py
Повторный запуск безопасен: блок стоит между <!--xt-full--> … <!--/xt-full-->, повторные вопросы не добавляются.
"""
import glob, html, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_uslugi_extra as X
import goroda

E, rd, wr = X.E, X.rd, X.wr
CITY = re.compile(r"-(?:%s|bobruisk)$" % "|".join(sorted((x[0] for x in goroda.cities()), key=len, reverse=True)))
FAQ = "<h2>Частые вопросы</h2>"
AREA = '<p class="links"><a href="/uslugi/'
BLOCK = re.compile(r"<!--xt-full-->.*?<!--/xt-full-->\n?", re.S)
SCHEMA = re.compile(r'<script type="application/ld\+json">(\{"@context".*?)</script>', re.S)
PAY = ("Когда и как платить исполнителю?", "Напрямую исполнителю, обычно после выполненной работы: наличными, переводом или по счёту, если он работает с договором. Способ оплаты согласуйте до начала. Не вносите полную предоплату.")
REPAIR = [
    ("Сколько времени занимает ремонт?", "Простую поломку часто устраняют в день обращения. Если нужно заказать деталь или везти технику в мастерскую, срок составит несколько дней. Исполнитель назовёт его после диагностики."),
    ("Можно ли отремонтировать на дому?", "Крупную технику обычно чинят на месте, мелкую удобнее отвезти в мастерскую. Напишите в задании, какой вариант вам подходит, и отметьте, нужен ли выезд."),
    ("Будет ли гарантия на ремонт?", "Условия зависят от исполнителя. До начала работ спросите срок гарантии отдельно на работу и на деталь и попросите указать его в чеке или акте."),
]
OTHER = [
    ("Как быстро откликнутся исполнители?", "Это зависит от города, услуги и времени суток. Чем точнее описание, фото и сроки, тем проще исполнителю назвать цену и ответить."),
    ("Что указать в задании?", "Что нужно сделать, город и район, желаемый срок, бюджет и важные детали. Приложите фото, если они помогут оценить объём. Телефон в описании не пишите."),
]


def load():
    out = {}
    for d in X.load():
        if d.get("N"):
            out[d["slug"]] = (split(d["N"]), split(d.get("B", "")))
    for l in rd("tools/uslugi_polnota.txt").splitlines():
        if l.strip() and l[0] != "#":
            s, n, b = l.split("|")
            out[s] = (split(n), split(b))
    return out


def split(s):
    return [x.strip() for x in s.split(";") if x.strip()]


def ul(xs, cls, n):
    li = lambda a: '<ul class="%s">%s</ul>' % (cls, "".join("<li>%s</li>" % E(x) for x in a))
    if len(xs) <= n + 2:
        return li(xs)
    return li(xs[:n]) + '<details class="more"><summary>Смотреть ещё (%d)</summary>%s</details>' % (len(xs) - n, li(xs[n:]))


def block(data, order):
    faults, brands = data
    h = "<h2>Частые неисправности</h2>" + ul(faults, "xt-n", 10)
    h += '<p class="small">Нет вашей поломки в списке? <a href="%s">Опишите её в задании</a> — исполнители ответят с ценой и сроком.</p>' % order
    if brands:
        h += "<h2>Какие марки ремонтируют</h2>" + ul(brands, "xt-b", 12)
        h += '<p class="small">Это популярные марки, а не полный список. Если вашей нет, укажите её и модель в задании.</p>'
    return h


def add_faq(t, qa):
    """Дописать вопросы в видимый список и в разметку FAQPage."""
    i = t.find(FAQ)
    if i < 0:
        return t
    tail = re.compile(r"(?:\s*<details><summary>[^<]*</summary><p>[^<]*</p></details>)+").match(t, i + len(FAQ))
    if not tail:
        return t
    qa = [(q, a) for q, a in qa if "<summary>%s</summary>" % E(q) not in tail[0]]
    if not qa:
        return t
    t = t[:tail.end()] + "".join("<details><summary>%s</summary><p>%s</p></details>" % (E(q), E(a)) for q, a in qa) + t[tail.end():]

    def schema(m):
        try:
            g = json.loads(m[1])
        except ValueError:
            return m[0]
        page = next((x for x in g.get("@graph", []) if x.get("@type") == "FAQPage"), None)
        if not page:
            return m[0]
        page["mainEntity"] += [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qa]
        return '<script type="application/ld+json">' + json.dumps(g, ensure_ascii=False, separators=(", ", ": ") if '": ' in m[1][:30] else (",", ":")).replace("</", "<\\/") + "</script>"
    return SCHEMA.sub(schema, t, count=1)


def main():
    data, n, blocks, faqs = load(), 0, 0, 0
    for p in sorted(glob.glob(os.path.join(X.U, "*.html"))):
        f = "uslugi/" + os.path.basename(p)
        s = os.path.basename(p)[:-5]
        if s == "index" or s.startswith(("r-", "v-")):
            continue
        t = rd(f)
        if 'id="ml"' not in t:
            continue
        o = BLOCK.sub("", t)
        d = data.get(s) or data.get(CITY.sub("", s))
        order = re.search(r'<a class="btn big" href="([^"]+)"', o)
        if d:
            place = FAQ if FAQ in o else AREA if AREA in o else None
            if not place:
                raise SystemExit("нет места: " + s)
            # на страницах малых городов блок ссылок стоит последним
            i = o.find(place) if place == FAQ else o.rfind(place)
            o = o[:i] + "<!--xt-full-->" + block(d, order[1] if order else "/app.html#new") + "<!--/xt-full-->\n" + o[i:]
            blocks += 1
        new = add_faq(o, [PAY] + (REPAIR if d else OTHER))
        faqs += new != o
        n += wr(f, new) if new != t else 0
    print("полнота: страниц с неисправностями:", blocks, "дополнены вопросы:", faqs, "изменено файлов:", n)


if __name__ == "__main__":
    main()
