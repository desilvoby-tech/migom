"""Страницы отдельных работ из действующих анкет и указанных в них городов."""

from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

import gen_masters as masters
import gen_uslugi_extra as seo
import goroda


CONTACT = re.compile(r"https?://|www\.|t\.me/|\S+@\S+\.\S+|(?:\+?\d[\s().-]*){7,}", re.I)


def public_profiles():
    url, key = masters.cfg()
    limit = 250
    for offset in range(0, 100000, limit):
        query = urlencode({
            "select": "services,cities,prices",
            "approved": "eq.true", "blocked": "eq.false", "is_demo": "eq.false",
            "order": "id.asc", "limit": limit, "offset": offset,
        })
        req = Request(f"{url}/rest/v1/masters?{query}", headers={
            "apikey": key, "Authorization": "Bearer " + key, "User-Agent": "desilvo-bot/1.0",
        })
        with urlopen(req, timeout=60) as response:
            rows = json.load(response)
        yield from rows
        if len(rows) < limit:
            return
    raise ValueError("Не удалось прочитать все действующие анкеты")


def service_names(row):
    for name in row.get("services") or []:
        yield name
    for entry in row.get("prices") or []:
        if entry.get("source") == "yandex":
            yield from (item.get("s") for item in entry.get("items") or [])
        elif not entry.get("source"):
            yield entry.get("s")


def local_works(profiles, cities):
    index = defaultdict(dict)
    for row in profiles:
        parents = set(row.get("services") or [])
        for work in set(service_names(row)):
            if not isinstance(work, str) or work != work.strip() or not 1 < len(work) <= 180 or CONTACT.search(work):
                continue
            for city in row.get("cities") or []:
                if city not in cities:
                    continue
                index[city].setdefault(work, set()).update(parents)
    return index


def work_slug(name):
    readable = goroda.slug(name)[:64].rstrip("-") or "rabota"
    return readable + "-" + sha256(name.encode("utf-8")).hexdigest()[:16]


def page(name, city, path, parents, catalog, texts, hub):
    _, city_name, where, _ = city
    heading = f"{name} в {where}"
    query = quote(name, safe="") + "/" + quote(city_name, safe="")
    order = "/app.html#new/" + query
    details = []
    related = ""
    for parent in sorted(parents):
        if parent == name or parent not in catalog:
            continue
        group = texts["groups"].get(catalog[parent][0], {})
        specific = texts["services"].get(parent, {})
        tip = specific.get("ask") or group.get("ask")
        if tip:
            details.append(tip)
            related = parent
        if len(details) == 1:
            break
    e = seo.E
    content = (
        f'<nav class="bc"><a href="/uslugi/">Услуги</a> › <a href="{hub}">Работы в {e(where)}</a></nav>'
        f'<section class="hero"><h1>{e(heading)}</h1>'
        f'<p>Сравните анкеты специалистов, которые указали эту работу и город {e(city_name)}.</p>'
        f'<a class="btn big" href="{order}">Создать задание</a></section>'
        f'<h2>Исполнители в {e(where)}</h2>'
        f'<div id="ml" class="grid" data-svc="{e(name)}" data-city="{e(city_name)}" data-work="1" data-parent="{e(related)}">'
        '<div class="empty">Загрузка исполнителей…</div></div>'
        f'<article class="seo-text"><h2>Как заказать эту работу в {e(where)}</h2>'
        '<p>Опишите, что нужно сделать, какой результат вы хотите получить и к какому сроку. '
        'Уточните у исполнителя, какие работы входят в цену и как оплачиваются материалы или выезд.</p>'
        + "".join(f"<p>{e(tip)}</p>" for tip in details)
        + f'</article><p><a href="{hub}">Другие работы в {e(where)} →</a></p>'
    )
    return shell(heading, path, content, noindex=False)


def shell(title, path, content, noindex):
    robots = '<meta name="robots" content="noindex,follow">' if noindex else ""
    return (
        '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        f'{robots}<title>{seo.E(title)} | desilvo</title>'
        f'<link rel="canonical" href="{seo.SITE}{path}"><link rel="stylesheet" href="/uslugi/s.css">'
        '</head><body><header><a class="logo" href="/">desilvo</a><nav><a href="/uslugi/">Услуги</a>'
        '</nav></header><main>' + content + seo.FOOT
    )


def generate(cities, routes, catalog):
    city_names = {city[1]: city for city in cities}
    data = local_works(public_profiles(), city_names)
    texts = json.loads(seo.rd("tools/seo_texts_uslugi.json"))
    directory = Path(seo.U, "raboty")
    directory.mkdir(exist_ok=True)
    hubs = {}
    generated = reused = 0
    active = set()
    for city_name, works in sorted(data.items()):
        city = city_names[city_name]
        city_slug, _, where, _ = city
        hub = f"/uslugi/raboty/v-{city_slug}"
        sections = defaultdict(list)
        for name, parents in sorted(works.items(), key=lambda entry: (entry[0].casefold(), entry[0])):
            existing = routes.get((name, city_name))
            if existing:
                path = "/uslugi/" + existing
                reused += 1
            else:
                slug = work_slug(name) + "-" + city_slug
                path = "/uslugi/raboty/" + slug
                file = path.lstrip("/") + ".html"
                active.add(Path(file).name)
                generated += seo.wr(file, page(name, city, path, parents, catalog, texts, hub))
            categories = sorted({catalog[p][0] for p in parents if p in catalog})
            sections[categories[0] if categories else "Другие работы"].append(
                f'<a href="{path}">{seo.E(name)}</a>'
            )
        title = f"Работы из анкет исполнителей в {where}"
        content = (
            f'<nav class="bc"><a href="/uslugi/v-{city_slug}">Услуги в {seo.E(where)}</a></nav>'
            f'<h1>{seo.E(title)}</h1><p>Выберите работу, чтобы посмотреть анкеты специалистов в этом городе.</p>'
            + "".join(f'<details><summary>{seo.E(category)} ({len(links)})</summary>'
                      f'<p class="links">{"".join(links)}</p></details>' for category, links in sorted(sections.items()))
        )
        seo.wr(hub.lstrip("/") + ".html", shell(title, hub, content, noindex=True))
        hubs[city_name] = hub
    for file in directory.glob("*.html"):
        if file.name in active or file.stem.startswith("v-"):
            continue
        old = file.read_text(encoding="utf-8")
        if 'name="robots"' not in old:
            seo.wr(file.relative_to(seo.ROOT).as_posix(), old.replace(
                "</head>", '<meta name="robots" content="noindex,follow"></head>', 1
            ))
    print("Работы из анкет:", sum(map(len, data.values())), "обновлено страниц:", generated,
          "существующих адресов:", reused, "городских списков:", len(hubs))
    return hubs
