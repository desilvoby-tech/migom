#!/bin/bash
# desilvo (01.12.2026): снимок кода Telegram-бота для доработки сообщений (как у redsale, «исполнитель»).
# Копирует functions/tg/*.ts и SQL-функции уведомлений в приватный репозиторий kepler-crm, ветка desilvo-tg-snapshot.
# Токены и ключи в копии ЗАМАСКИРОВАНЫ (***). Сам бот не меняется.
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-snapshot.sh | bash
set -e
SSHC=$(git -C /opt/masterplan config core.sshCommand || true)
[ -z "$SSHC" ] && { echo "Нет ключа репозитория kepler-crm (/opt/masterplan)"; exit 1; }
T=$(mktemp -d); cd "$T"
GIT_SSH_COMMAND="$SSHC" git clone -q --depth 1 git@github.com:desilvoby-tech/kepler-crm.git kc
cd kc; git checkout -q -B desilvo-tg-snapshot; git rm -rq . >/dev/null 2>&1 || true
mkdir -p tg
for f in /opt/sb-desilvo/volumes/functions/tg/*.ts; do cp "$f" tg/; done
docker exec desilvo-db psql -U postgres -d postgres -tAc "select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (p.proname like '%notify%' or p.proname like '%tg%' or p.proname like 'ds_%')" > tg/sql_functions.sql
docker exec desilvo-db psql -U postgres -d postgres -tAc "select tgrelid::regclass||' '||tgname||' -> '||p.proname from pg_trigger t join pg_proc p on p.oid=t.tgfoid where not t.tgisinternal and tgrelid::regclass::text like 'public.%'" > tg/triggers.txt
python3 - tg <<'PY'
import re,sys,glob
for f in glob.glob(sys.argv[1]+'/*'):
    s=open(f,encoding='utf-8',errors='replace').read()
    s=re.sub(r'\b\d{8,10}:[A-Za-z0-9_-]{30,}\b','***BOT_TOKEN***',s)
    s=re.sub(r'eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}','***JWT***',s)
    s=re.sub(r'sb_(secret|publishable)_[A-Za-z0-9_-]+','sb_***',s)
    s=re.sub(r'(?i)((secret|token|password|apikey|api_key|service_role)[^\n]{0,20}?[=:]\s*["\'])([^"\']{8,})(["\'])',r'\1***\4',s)
    open(f,'w',encoding='utf-8').write(s)
PY
git add -A; git -c user.name=server -c user.email=server@desilvo.by commit -qm "снимок бота desilvo $(date +%F_%T) (ключи замаскированы)"
GIT_SSH_COMMAND="$SSHC" git push -qf origin desilvo-tg-snapshot
echo "Файлов: $(ls tg | wc -l)"; ls tg
cd /; rm -rf "$T"
echo "ГОТОВО"
