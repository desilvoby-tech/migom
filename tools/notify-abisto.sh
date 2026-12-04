#!/bin/bash
# abisto.by (04.12.2026, ЗАМ): письма на почту о новых сообщениях в чате объявлений + письма входа через Brevo от noreply@abisto.by.
#   • Продавцу/покупателю приходит письмо, когда ему написали в чате (не чаще 1 письма на переписку в 15 мин).
#   • В каждом письме ссылка «Отписаться». Telegram-уведомления не меняются.
# Запуск на сервере (под root):
#   curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/notify-abisto.sh | bash
# Выключить письма (ничего не удаляя):
#   curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/notify-abisto.sh | bash -s off
# Данные Brevo по умолчанию берутся из настроек desilvo на этом же сервере (Enter); ключ не показывается и не пишется в журналы.
# Порядок: проверка Brevo → копии → .env → функция mail-notify → проверка → база (одной транзакцией) → связь из базы → тестовое письмо.
# Ошибка на любом шаге — откат.
set -u
MODE=${1:-on}
D=/opt/sb-abisto
RAW=https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/notify
API=https://api.abisto.by
DB=${AB_DB:-abisto-db}
TS=$(date +%Y%m%d_%H%M%S); BK=/root/backup_notify_channels/$TS
T=$(mktemp -d); chmod 700 "$T"; trap 'rm -rf "$T"' EXIT
# q — без stdin (иначе при «curl | bash» съест остаток скрипта); qf — SQL со stdin
q() { docker exec "$DB" psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@" </dev/null; }
qf() { docker exec -i "$DB" psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
say() { echo "== $*"; }
die() { echo "ИТОГ: ОШИБКА — $*"; exit 1; }

docker ps --format '{{.Names}}' | grep -qx "$DB" || die "не найден контейнер базы $DB (укажите AB_DB=<имя>). Ничего не изменено."

if [ "$MODE" = "off" ]; then
  q -c "update mailn.cfg set enabled = false" && echo "ИТОГ: ГОТОВО — письма выключены (Telegram работает как раньше). Включить: запустить скрипт без off."
  exit 0
fi

ENVF=$D/.env
[ -f "$ENVF" ] || die "нет файла $ENVF. Ничего не изменено."
FC=$(docker ps --format '{{.Names}}' | grep -i abisto | grep -i -E 'func|edge' | head -1)
[ -n "$FC" ] || die "не найден контейнер функций abisto. Ничего не изменено."
SVC=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$FC")
WD=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$FC"); [ -n "$WD" ] || WD=$D
DCF=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.config_files"}}' "$FC" | cut -d, -f1); [ -n "$DCF" ] || DCF=$WD/docker-compose.yml
AC=$(docker ps --format '{{.Names}}' | grep -i abisto | grep -i auth | head -1)
ASVC=""; [ -n "$AC" ] && ASVC=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$AC")
if docker compose version >/dev/null 2>&1; then DC="docker compose"; else DC="docker-compose"; fi
FN=$D/volumes/functions/mail-notify
[ -d "$D/volumes/functions" ] || die "нет папки $D/volumes/functions. Ничего не изменено."
say "функции: $FC (сервис $SVC), auth: ${AC:-—}, compose: $DCF"

get() { grep -E "^$1=" "$ENVF" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"; }
ANON=$(get ANON_KEY); SRK=$(get SERVICE_ROLE_KEY)
[ -n "$SRK" ] || die "в .env нет SERVICE_ROLE_KEY. Ничего не изменено."
echo "  проверка подписи функций (FUNCTIONS_VERIFY_JWT): $(get FUNCTIONS_VERIFY_JWT)"
[ "$(get FUNCTIONS_VERIFY_JWT)" = "false" ] || echo "  внимание: FUNCTIONS_VERIFY_JWT не false — ссылка «Отписаться» в письмах может не открываться (письма при этом идут)"

# ---------- 1. ключ Brevo ----------
CUR_HOST=$(get SMTP_HOST); CUR_PASS=$(get SMTP_PASS); CUR_USER=$(get SMTP_USER)
NU=""; NK=""
if echo "$CUR_HOST" | grep -qi brevo && [ -n "$CUR_PASS" ] && ! echo "$CUR_PASS" | grep -qi fake; then
  echo "На сервере уже есть настройки Brevo (логин $CUR_USER)."
  read -r -p "Enter — оставить их, или вставьте новый SMTP Login: " NU </dev/tty
  [ -n "$NU" ] && { read -r -s -p "SMTP-ключ Brevo (не отображается): " NK </dev/tty; echo; }
elif DSU=$(grep -E '^SMTP_USER=' /opt/sb-desilvo/.env 2>/dev/null | tail -1 | cut -d= -f2-) && grep -E '^SMTP_HOST=' /opt/sb-desilvo/.env 2>/dev/null | tail -1 | grep -qi brevo && [ -n "$DSU" ]; then
  echo "На сервере есть настройки Brevo сайта desilvo (логин $DSU)."
  read -r -p "Enter — использовать их и для abisto, или вставьте другой SMTP Login: " NU </dev/tty
  if [ -z "$NU" ]; then
    NU=$DSU; NK=$(grep -E '^SMTP_PASS=' /opt/sb-desilvo/.env | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//')
  else read -r -s -p "SMTP-ключ Brevo (не отображается): " NK </dev/tty; echo; fi
else
  echo "Нужны данные Brevo: brevo.com → справа вверху имя → SMTP & API → вкладка SMTP (Login и SMTP key)."
  read -r -p "SMTP Login Brevo: " NU </dev/tty
  read -r -s -p "SMTP-ключ Brevo (не отображается): " NK </dev/tty; echo
  [ -n "$NU" ] && [ -n "$NK" ] || die "логин или ключ не введены. Ничего не изменено."
fi

# ---------- 1б. проверка логина и ключа ДО изменений (ошибка — ничего не меняем, остаётся как было) ----------
if [ -n "$NU" ]; then
  NU=$(printf '%s' "$NU" | tr -d '[:space:][:cntrl:]')
  NK=$(printf '%s' "$NK" | tr -cd 'A-Za-z0-9_-')   # убираем пробелы, переносы и невидимые символы от вставки
  echo "  ключ: вставлено ${#NK} символов, начало: ${NK:0:9}…"
  case "$NK" in
    xsmtpsib-*) ;;
    xkeysib-*) die "это ключ API (xkeysib-), а нужен SMTP key (xsmtpsib-): Brevo → SMTP & API → вкладка SMTP → Generate SMTP key. Ничего не изменено." ;;
    *) die "ключ должен начинаться с xsmtpsib- (вставлено ${#NK} символов). Вставляйте правой кнопкой мыши. Ничего не изменено." ;;
  esac
  export NU NK
  R=$(python3 - <<'PY2'
import os, smtplib, ssl
try:
    s = smtplib.SMTP("smtp-relay.brevo.com", 587, timeout=20); s.ehlo(); s.starttls(context=ssl.create_default_context()); s.ehlo()
    s.login(os.environ["NU"], os.environ["NK"]); s.quit(); print("OK")
except smtplib.SMTPAuthenticationError as e:
    print("AUTH " + str(e.smtp_code) + " " + e.smtp_error.decode("utf-8", "ignore")[:200])
except Exception as e:
    print("ERR " + str(e)[:200])
PY2
)
  echo "  проверка входа в Brevo: $R"
  [ "$R" = "OK" ] || die "Brevo не принял логин/ключ ($R). Проверьте Login на вкладке SMTP и создайте новый SMTP key. Почта осталась как была. Ничего не изменено."
fi

# ---------- 2. копии ----------
mkdir -p "$BK"; chmod 700 "$BK"
cp -p "$ENVF" "$BK/env"; cp -p "$DCF" "$BK/docker-compose.yml"
[ -d "$FN" ] && cp -rp "$FN" "$BK/mail-notify.dir"
{ docker exec "$DB" pg_dump -U postgres -d postgres -n public > "$BK/public.sql" 2>"$BK/pg_dump.err" || docker exec "$DB" pg_dump -U supabase_admin -d postgres -n public > "$BK/public.sql" 2>>"$BK/pg_dump.err"; } || die "не удалась копия базы (см. $BK/pg_dump.err). Ничего не изменено."
say "копии: $BK"

code_tg() { curl -s -o /dev/null -w '%{http_code}' --max-time 15 -X POST -H 'Content-Type: application/json' -d '{}' "$API/functions/v1/tg"; }
code_auth() { curl -s -o /dev/null -w '%{http_code}' --max-time 15 -H "apikey: $ANON" "$API/auth/v1/health"; }
B_TG=$(code_tg); B_AU=$(code_auth)
echo "  до изменений: бот tg=$B_TG, вход auth=$B_AU"

rollback() {
  echo "!! ОТКАТ: $*"
  cp -p "$BK/env" "$ENVF"; cp -p "$BK/docker-compose.yml" "$DCF"
  rm -rf "$FN"; [ -d "$BK/mail-notify.dir" ] && cp -rp "$BK/mail-notify.dir" "$FN"
  q -c "update mailn.cfg set enabled = false" >/dev/null 2>&1
  (cd "$WD" && $DC up -d --no-deps $SVC $ASVC >/dev/null 2>&1); sleep 8
  echo "  после отката: бот tg=$(code_tg) (было $B_TG), вход auth=$(code_auth) (было $B_AU)"
  echo "ИТОГ: ОШИБКА — $* (всё возвращено как было, копии в $BK)"; exit 1
}

# ---------- 3. .env ----------
SEC=$(get MAIL_NOTIFY_SECRET); [ -n "$SEC" ] || SEC=$(openssl rand -hex 24)
OLD_SMTP=$(grep -E '^SMTP_' "$ENVF" | md5sum)
export NU NK SEC ENVF
python3 - <<'PY' || rollback "не удалось записать .env"
import os, re
p = os.environ["ENVF"]; s = open(p, encoding="utf-8").read().split("\n")
kv = {"MAIL_SITE": "abisto", "MAIL_FROM": "noreply@abisto.by", "MAIL_NOTIFY_SECRET": os.environ["SEC"],
      "MAIL_FN_URL": "https://api.abisto.by/functions/v1/mail-notify"}
if os.environ.get("NU"):
    kv.update({"SMTP_HOST": "smtp-relay.brevo.com", "SMTP_PORT": "587", "SMTP_USER": os.environ["NU"], "SMTP_PASS": os.environ["NK"],
               "SMTP_ADMIN_EMAIL": "noreply@abisto.by", "SMTP_SENDER_NAME": "abisto.by"})
done = set()
for i, l in enumerate(s):
    m = re.match(r"^([A-Z0-9_]+)=", l)
    if m and m.group(1) in kv: s[i] = m.group(1) + "=" + kv[m.group(1)]; done.add(m.group(1))
if s and s[-1] == "": s.pop()
s += ["# почтовые уведомления (notify-abisto, 04.12.2026)"] if any(k not in done for k in kv) else []
s += [k + "=" + v for k, v in kv.items() if k not in done]
open(p, "w", encoding="utf-8").write("\n".join(s) + "\n")
PY
unset NU NK
chmod 600 "$ENVF" 2>/dev/null
NEW_SMTP=$(grep -E '^SMTP_' "$ENVF" | md5sum)
say ".env обновлён (ключ не выводится)"

# ---------- 4. docker-compose: переменные в контейнер функций ----------
curl -sfL "$RAW/notify-compose.py" -o "$T/c.py" || rollback "не скачался notify-compose.py"
python3 "$T/c.py" "$DCF" "$SVC" || rollback "не удалось дописать docker-compose.yml"
(cd "$WD" && $DC config -q) || rollback "docker-compose.yml не проходит проверку"

# ---------- 5. функция mail-notify ----------
mkdir -p "$FN"
curl -sfL "$RAW/mail-notify/index.ts" -o "$T/index.ts" && grep -q 'mail-notify" v3' "$T/index.ts" || rollback "не скачался код функции"
cp "$T/index.ts" "$FN/index.ts"
RESTART="$SVC"; [ "$OLD_SMTP" != "$NEW_SMTP" ] && [ -n "$ASVC" ] && RESTART="$SVC $ASVC"
say "перезапуск: $RESTART"
(cd "$WD" && $DC up -d --no-deps $RESTART) || rollback "не перезапустились контейнеры"
sleep 10

printf 'x-notify-secret: %s\nAuthorization: Bearer %s\nContent-Type: application/json\n' "$SEC" "$SRK" > "$T/h"; chmod 600 "$T/h"
call() { curl -s --max-time 40 -X POST -H @"$T/h" -d "$1" "$API/functions/v1/mail-notify"; }
P=""; for i in 1 2 3 4 5 6; do P=$(call '{"ping":1}'); echo "$P" | grep -q pong && break; sleep 5; done
echo "  функция: $P"
echo "$P" | grep -q '"v":3' || rollback "функция mail-notify не отвечает"
A_TG=$(code_tg); A_AU=$(code_auth)
echo "  после: бот tg=$A_TG (было $B_TG), вход auth=$A_AU (было $B_AU)"
[ "$A_TG" = "$B_TG" ] || rollback "бот Telegram стал отвечать иначе"
[ "$A_AU" = "$B_AU" ] || rollback "вход (auth) стал отвечать иначе"

# ---------- 6. база: настройки каналов, триггеры ----------
curl -sfL "$RAW/notify-abisto.sql" -o "$T/n.sql" || rollback "не скачался SQL"
try_url() {  # проверка связи база → функция; печатает ответ
  { printf "\\set u '%s'\n\\set s '%s'\n\\set a '%s'\n" "$1" "$SEC" "$SRK"
    echo "select net.http_post(url := :'u', headers := jsonb_build_object('Content-Type','application/json','x-notify-secret',:'s','Authorization','Bearer '||:'a'), body := '{\"ping\":1}'::jsonb) as rid \\gset"
    echo "select pg_sleep(4);"
    echo "select coalesce(content::text, error_msg, 'нет ответа') from net._http_response where id = :rid;"; } | qf -t -A 2>&1 | tail -1
}
for U in "http://kong:8000/functions/v1/mail-notify" "http://$SVC:9000/mail-notify" "http://$FC:9000/mail-notify"; do
  { printf "\\set fn_url '%s'\n\\set secret '%s'\n\\set auth '%s'\n" "$U" "$SEC" "$SRK"; cat "$T/n.sql"; } > "$T/run.sql"
  qf -1 -f - < "$T/run.sql" >"$T/sql.log" 2>&1 || { sed 's/eyJ[A-Za-z0-9._-]*/***/g' "$T/sql.log" | tail -5; rollback "ошибка SQL (база не изменена — одна транзакция)"; }
  R=$(try_url "$U"); echo "  база → $U: $R"
  echo "$R" | grep -q pong && { OKU=$U; break; }
done
rm -f "$T/run.sql"
[ -n "${OKU:-}" ] || rollback "база не достучалась до функции mail-notify"
say "база: каналы и триггеры установлены (адрес $OKU)"

# ---------- 7. тестовое письмо ----------
read -r -p "Адрес для тестового письма (Enter — пропустить): " TE </dev/tty
if [ -n "$TE" ]; then
  R=$(call "{\"test\":\"$(echo "$TE" | tr -d '"\\ ')\"}"); echo "  тест: $R"
  echo "$R" | grep -q '"sent"' || echo "  письмо не ушло — проверьте логин/ключ Brevo и отправителя noreply@abisto.by в Brevo; повторный запуск скрипта спросит ключ заново"
fi
echo "ИТОГ: ГОТОВО (abisto). Письма о новых сообщениях в чате — на почту; письма входа — через Brevo от noreply@abisto.by. Копии: $BK"
echo "Выключить письма о сообщениях: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/notify-abisto.sh | bash -s off"
