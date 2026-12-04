# Добавляет переменные почты в environment сервиса функций в docker-compose.yml (desilvo, 04.12.2026, ЗАМ).
# python3 notify-compose.py <docker-compose.yml> <имя сервиса>
# Значения не вписываются — только ссылки ${ИМЯ}; сами значения лежат в .env.
import re, sys
path, svc = sys.argv[1], sys.argv[2]
KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_ADMIN_EMAIL", "SMTP_SENDER_NAME",
        "MAIL_SITE", "MAIL_FROM", "MAIL_NOTIFY_SECRET", "MAIL_FN_URL"]
lines = open(path, encoding="utf-8").read().split("\n")

def indent(l): return len(l) - len(l.lstrip(" "))

# 1) найти блок services: → <svc>:
i_srv = next((i for i, l in enumerate(lines) if re.match(r"^services:\s*$", l)), None)
if i_srv is None: print("НЕ НАЙДЕНО: services:"); sys.exit(1)
i_svc = None; svc_ind = None
for i in range(i_srv + 1, len(lines)):
    l = lines[i]
    if l.strip() and indent(l) == 0: break
    m = re.match(r"^(\s+)" + re.escape(svc) + r":\s*$", l)
    if m and (svc_ind is None or len(m.group(1)) == svc_ind):
        i_svc = i; svc_ind = len(m.group(1)); break
if i_svc is None: print("НЕ НАЙДЕН сервис " + svc); sys.exit(1)
# конец блока сервиса
end = len(lines)
for i in range(i_svc + 1, len(lines)):
    l = lines[i]
    if l.strip() and not l.lstrip().startswith("#") and indent(l) <= svc_ind: end = i; break
# 2) environment:
i_env = None
for i in range(i_svc + 1, end):
    if re.match(r"^\s+environment:\s*$", lines[i]) and indent(lines[i]) > svc_ind:
        i_env = i; break
if i_env is None: print("НЕ НАЙДЕНО: environment у сервиса " + svc); sys.exit(1)
env_ind = indent(lines[i_env])
items = []; last = i_env
for i in range(i_env + 1, end):
    l = lines[i]
    if not l.strip() or l.lstrip().startswith("#"): continue
    if indent(l) <= env_ind: break
    items.append(l); last = i
if not items: print("ПУСТОЙ environment"); sys.exit(1)
item_ind = indent(items[0]); listy = items[0].lstrip().startswith("- ")
have = set()
for l in items:
    t = l.strip()
    if t.startswith("- "): t = t[2:].strip().strip('"\'')
    k = re.split(r"[:=]", t, maxsplit=1)[0].strip()
    have.add(k)
add = [k for k in KEYS if k not in have]
if not add: print("уже есть все переменные"); sys.exit(0)
pad = " " * item_ind
new = [(pad + "- " + k + "=${" + k + "}") if listy else (pad + k + ": ${" + k + "}") for k in add]
lines[last + 1:last + 1] = new
open(path, "w", encoding="utf-8").write("\n".join(lines))
print("добавлено в environment: " + ", ".join(add))
