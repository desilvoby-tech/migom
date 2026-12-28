"""Publish compact articles and search metadata for the public service directory."""

import html
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

import gen_uslugi_extra as seo
import goroda
from seo_text_uslugi import BLOCK_RE, MARK_RE, load_cats


ROOT = Path(seo.ROOT)
DIRECTORY = ROOT / "uslugi"
ARTICLE = re.compile(r"<!--service-guide-->.*?<!--/service-guide-->", re.S)
LEGACY_ARTICLE = re.compile(r'<article class="seo-text">.*?</article>', re.S)
SPECIALISTS_START = '<!--service-specialists--><details class="service-list"><summary>Показать специалистов</summary>'
SPECIALISTS_END = "</details><!--/service-specialists-->"
LINKS_START = re.compile(r'<!--service-links--><details class="service-list"><summary>[^<]+</summary>')
LINKS_END = "</details><!--/service-links-->"
SECTION = re.compile(r'<section class="hero">.*?</section>', re.S)
LINK_LIST = re.compile(r'(<h2>[^<]+</h2>\s*)(<p class="links">.*?</p>(?:\s*<details class="more"[^>]*>.*?</details>)?)', re.S)
WORKS = {d["t"]: "; ".join(w.strip()[:1].lower() + w.strip()[1:] for w in d["W"].split(";")) for d in seo.load() if d.get("W")}
EXAMPLES = {
    "Замена вентилятора холодильника": {
        "intro": "Если холодильник сильнее шумит или хуже охлаждает, проверьте с мастером, связан ли сбой с вентилятором. По одному симптому причину определить сложно.",
        "brief": "Перед заявкой запишите марку и модель с заводской наклейки, какой отсек плохо охлаждается, когда появляется шум и есть ли код ошибки. Укажите, относится ли модель к No Frost. Эти сведения помогут подобрать совместимую деталь и решить, стоит ли везти её на выезд.",
        "ask": "Спросите, входит ли в цену проверка вентилятора, узлов оттайки и питания, отдельно ли оплачиваются деталь и выезд. После замены согласуйте проверку шума и циркуляции воздуха, а также условия гарантии на установленную деталь и работу.",
        "extra": "Иней рядом с крыльчаткой может мешать ей вращаться даже при исправном моторе. На диагностике имеет смысл уточнить, из-за чего появился лёд или остановился вентилятор, чтобы та же неисправность не возникла снова.",
        "terms": ["вентилятор No Frost", "диагностика холодильника", "замена вентилятора морозильной камеры"],
    },
}


def plain(text):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", text)).split())


def tag_value(page, pattern, default=""):
    match = re.search(pattern, page, re.S)
    return plain(match[1]) if match else default


def tags_for(page, path, title, description, keywords, city, topic):
    canonical = tag_value(page, r'<link rel="canonical" href="([^"]*)"')
    if not canonical:
        canonical = seo.SITE + path
        page = page.replace("</head>", f'<link rel="canonical" href="{seo.E(canonical)}"></head>', 1)
    page = re.sub(r"<title>.*?</title>", "", page, count=1, flags=re.S)
    page = re.sub(
        r'<meta (?:name|property)="(?:description|keywords|og:[^"]+|twitter:[^"]+)"[^>]*>\s*',
        "", page,
    )
    meta = {
        "description": description, "keywords": ", ".join(keywords),
        "og:type": "website", "og:locale": "ru_BY", "og:site_name": "Desilvo",
        "og:title": title, "og:description": description, "og:url": canonical,
        "og:image": seo.SITE + "/og.png", "twitter:card": "summary_large_image",
        "twitter:title": title, "twitter:description": description,
        "twitter:image": seo.SITE + "/og.png",
    }
    heading = f"<title>{seo.E(title)}</title>\n"
    heading += "".join(
        f'<meta {"property" if key.startswith("og:") else "name"}="{key}" content="{seo.E(value)}">\n'
        for key, value in meta.items()
    )
    page = re.sub(r'<!--service-schema-->.*?<!--/service-schema-->\s*', "", page, flags=re.S)
    graph = [{
        "@context": "https://schema.org", "@type": "WebPage", "name": title,
        "description": description, "url": canonical, "inLanguage": "ru-BY",
    }]
    if '"BreadcrumbList"' not in page:
        crumbs = [("Главная", "/"), ("Услуги", "/uslugi/")]
        if city:
            crumbs.append((city, "/uslugi/v-" + goroda.slug(city)))
        if canonical != seo.SITE + "/uslugi/":
            crumbs.append((topic, urlsplit(canonical).path))
        graph.append({"@context": "https://schema.org", **seo.crumbs(crumbs)})
    if city and 'id="ml"' in page and '"Service"' not in page:
        graph[0]["mainEntity"] = {"@type": "Service", "name": topic, "areaServed": {"@type": "Place", "name": city}}
    data = json.dumps(graph, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    heading += '<!--service-schema--><script type="application/ld+json">' + data + '</script><!--/service-schema-->\n'
    return page.replace("</head>", heading + "</head>", 1), canonical


def guide(topic, title, city, parent, catalog, texts, original_intro, previous, directory):
    category, tasks = catalog.get(topic, catalog.get(parent, ("", [])))
    group = texts["groups"].get(category, {})
    custom = texts["services"].get(topic, texts["services"].get(parent, {}))
    if topic in WORKS and topic not in texts["services"]:   # у отдельной работы свой текст, а не текст родительской услуги
        custom = {"about": f"Что обычно заказывают: {WORKS[topic]}. Напишите в задании, что нужно именно вам: исполнители назовут цену и срок."}
    example = EXAMPLES.get(topic, {})
    if directory:
        intro = f"Выберите нужную услугу в разделе «{title}». Сравните условия работы в анкетах и уточните цену перед заказом."
        brief = "Укажите, что нужно сделать, в каком городе и к какому сроку. Для работ с выездом добавьте район. Если задача состоит из нескольких этапов, перечислите их отдельно."
        ask = "Сравните в откликах объём работы, сроки и условия оплаты. Уточните, входят ли в стоимость выезд и материалы, и какие расходы могут измениться после уточнения задачи."
        tasks = []
    else:
        intro = example.get("intro") or custom.get("about") or original_intro or f"Сравните предложения по услуге «{topic}» и узнайте, что входит в работу перед заказом."
        brief = example.get("brief") or custom.get("brief") or group.get("brief") or f"Для заявки на услугу «{topic}» опишите задачу, желаемый результат и сроки. Приложите фото или пример, если они помогут оценить объём."
        ask = example.get("ask") or custom.get("ask") or group.get("ask") or "Уточните, какие этапы входят в предложение, согласованы ли сроки, требуется ли выезд, кто предоставляет материалы и как рассчитываются дополнительные работы."
    intro = seo.cut(intro, 295)
    subheading = "Что уточнить при выборе специалиста"
    subsection = f"<h3>{subheading}</h3><p>{seo.E(ask)}</p>"
    if example.get("extra"):
        subsection += f"<p>{seo.E(example['extra'])}</p>"
    if tasks and topic in catalog:
        options = "".join(f"<li>{seo.E(task)}</li>" for task in list(dict.fromkeys(tasks))[:8])
        subsection += f'<details class="service-list"><summary>Варианты работ по услуге</summary><ul>{options}</ul></details>'
    if previous and parent != topic and not example and not group:
        subsection += f"<p>{seo.E(previous)}</p>"
    closing = "Сравнивайте предложения с одинаковым объёмом работ. Согласуйте, какой результат принимает заказчик и как исполнитель сообщит об изменениях цены или срока."
    content = (
        '<!--service-guide--><article class="seo-text" id="service-article">'
        f'<h2>{seo.E("Как выбрать специалиста" if directory else topic + " — что важно знать")}</h2><p>{seo.E(intro)}</p>'
        f'<details class="service-list"><summary>Читать статью</summary><h3>Как подготовить заявку</h3><p>{seo.E(brief)}</p>'
        + subsection + f"<p>{closing}</p></details></article><!--/service-guide-->"
    )
    terms = example.get("terms") or (list(dict.fromkeys(tasks))[:3] if topic in catalog else [])
    keywords = [topic, f"{topic} {city}" if city else f"{topic} Беларусь", f"{topic} цена",
                f"заказать {topic[:1].lower() + topic[1:]}", *terms, "Desilvo"]
    description = seo.cut(f"{title}. " + intro, 165)
    return content, description, list(dict.fromkeys(keywords))


def div_end(page, start):
    depth = 0
    for token in re.finditer(r"</?div\b[^>]*>", page[start:], re.I):
        depth += -1 if token[0].startswith("</") else 1
        if depth == 0:
            return start + token.end()
    raise ValueError("Unclosed list of specialists")


def compact_lists(page):
    page = page.replace(SPECIALISTS_START, "").replace(SPECIALISTS_END, "")
    page = LINKS_START.sub("", page).replace(LINKS_END, "")
    match = re.search(r'<div id="ml"(?=\s|>)', page)
    if match:
        start = match.start()
        before = re.search(r"<h2\b[^>]*>[^<]*</h2>\s*$", page[:start])
        stop = div_end(page, start)
        if following := re.match(r'\s*<p><a href="/app\.html#masters[^"]*">[^<]*</a></p>', page[stop:]):
            stop += following.end()
        insert_at = before.start() if before else start
        page = page[:insert_at] + SPECIALISTS_START + page[insert_at:stop] + SPECIALISTS_END + page[stop:]
    page = re.sub(r'(<details class="more")\s+open(?=[\s>])', r"\1", page)
    page = re.sub(
        r'<!--xt-tab-->(<h2>([^<]+)</h2>)(.*?)(<!--/xt-tab-->)',
        lambda m: '<!--xt-tab--><details class="service-list"><summary>' + m[2] + '</summary>' + m[3] + '</details>' + m[4],
        page, flags=re.S,
    )
    def collapse(match):
        heading = plain(match[1])
        return f'<!--service-links--><details class="service-list"><summary>{seo.E(heading)}</summary>{match[0]}{LINKS_END}'
    return LINK_LIST.sub(collapse, page)


def update(file, catalog, texts, cities):
    page = file.read_text(encoding="utf-8")
    title = tag_value(page, r"<h1\b[^>]*>(.*?)</h1>")
    if not title:
        raise ValueError(f"No public heading in {file}")
    path = "/uslugi/" + file.relative_to(DIRECTORY).with_suffix("").as_posix()
    if path == "/uslugi/index":
        path = "/uslugi/"
    mark = MARK_RE.search(page)
    parent, city = (html.unescape(mark[1]), html.unescape(mark[2])) if mark else ("", "")
    parent = tag_value(page, r'data-parent="([^"]*)"') or parent
    if not city and file.stem.startswith("v-"):
        city = cities.get(file.stem[2:], "")
    suffix = " в " + goroda.where(city) if city and mark else ""
    topic = title.removesuffix(suffix) if suffix else title.removesuffix(" в Беларуси")
    previous = tag_value(page, r'<article class="seo-text">.*?<p>(.*?)</p>')
    hero = SECTION.search(page)
    original_intro = tag_value(hero[0], r"<p\b[^>]*>(.*?)</p>") if hero and mark and 'data-work="1"' not in page else ""
    article, description, keywords = guide(topic, title, city, parent, catalog, texts, original_intro, previous, not mark)
    page = ARTICLE.sub("", page)
    page = BLOCK_RE.sub("", page)
    page = LEGACY_ARTICLE.sub("", page)
    hero = SECTION.search(page)
    after_heading = re.search(r"<h1\b[^>]*>.*?</h1>", page, re.S)
    insert_at = hero.end() if hero else after_heading.end()
    page = page[:insert_at] + article + page[insert_at:]
    page = compact_lists(page)
    title_tag = f"{title} | Desilvo"
    page, canonical = tags_for(page, path, title_tag, description, keywords, city, topic)
    seo.wr(file.relative_to(ROOT).as_posix(), page)
    robots = re.search(r'<meta name="robots" content="([^"]*)"', page)
    return canonical if not robots or "noindex" not in robots[1] else None


def main():
    catalog = load_cats()
    texts = json.loads((ROOT / "tools/seo_texts_uslugi.json").read_text(encoding="utf-8"))
    cities = {slug: name for slug, name, _, _ in goroda.cities()}
    files = sorted(DIRECTORY.rglob("*.html"))
    links = {url for file in files if (url := update(file, catalog, texts, cities))}
    managed = {ROOT / filename for filename in ("sitemap.xml", "sitemap-masters.xml")}
    already_listed = {
        html.unescape(url) for file in managed for url in re.findall(r"<loc>(.*?)</loc>", file.read_text(encoding="utf-8"))
    }
    sitemap = (ROOT / "sitemap-services.xml").name
    urls = sorted(links - already_listed)
    if len(urls) > 50000:
        raise ValueError("Service sitemap exceeds its URL limit")
    seo.wr(sitemap, '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + "".join(f"<url><loc>{seo.E(url)}</loc></url>\n" for url in urls) + "</urlset>\n")
    robots = seo.rd("robots.txt")
    directive = f"Sitemap: {seo.SITE}/{sitemap}"
    if directive not in robots.splitlines():
        seo.wr("robots.txt", robots.rstrip() + "\n" + directive + "\n")
    print("service SEO pages:", len(files), "indexable:", len(links), "additional sitemap URLs:", len(urls))


if __name__ == "__main__":
    main()
