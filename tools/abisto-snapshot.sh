#!/bin/bash
# abisto (02.12.2026): найти Supabase сайта abisto.by на этом сервере и сохранить копию кода бота (ключи замаскированы)
# в приватный репозиторий kepler-crm, ветка abisto-tg-snapshot. Ничего не меняет.
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/abisto-snapshot.sh | bash
echo "--- контейнеры:"; docker ps --format '{{.Names}}' | grep -i -E 'abisto|zis|baraholk' || echo "(нет контейнеров abisto)"
echo "--- папки функций:"; find / -xdev -path '*functions/tg/index.ts' 2>/dev/null | grep -v desilvo | head
F=$(ls /opt/sb-abisto/volumes/functions/tg/index.ts 2>/dev/null || find / -xdev -path '*functions/tg/index.ts' 2>/dev/null | grep -v desilvo | head -1)
DB=$(docker ps --format '{{.Names}}' | grep -i -E 'abisto|zis' | grep -i db | head -1)
echo "--- api.abisto.by указывает на: $(getent ahostsv4 api.abisto.by | awk 'NR==1{print $1}'), этот сервер: $(curl -s4 --max-time 5 https://api.ipify.org)"
[ -z "$F" ] && { echo "Код бота abisto на этом сервере не найден — пришлите этот вывод."; exit 0; }
SSHC=$(git -C /opt/masterplan config core.sshCommand || true)
[ -z "$SSHC" ] && { echo "Нет ключа репозитория kepler-crm"; exit 1; }
T=$(mktemp -d); cd "$T"
GIT_SSH_COMMAND="$SSHC" git clone -q --depth 1 git@github.com:desilvoby-tech/kepler-crm.git kc && cd kc
git checkout -q -B abisto-tg-snapshot; git rm -rq . >/dev/null 2>&1 || true; mkdir -p tg
cp "$(dirname "$F")"/*.ts tg/ 2>/dev/null
echo "$F" > tg/path.txt; echo "$DB" > tg/db.txt
if [ -n "$DB" ]; then
  docker exec "$DB" psql -U postgres -d postgres -tAc "select table_name||'.'||column_name from information_schema.columns where table_schema='public' and table_name in ('profiles','messages','conversations','login_codes') order by 1" > tg/columns.txt
  docker exec "$DB" psql -U postgres -d postgres -tAc "select c.relname||' '||t.tgname||' -> '||p.proname from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace join pg_proc p on p.oid=t.tgfoid where not t.tgisinternal and n.nspname='public'" > tg/triggers.txt
  docker exec "$DB" psql -U postgres -d postgres -tAc "select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (p.proname ilike '%notify%' or p.proname ilike '%tg%' or p.proname ilike '%msg%' or p.proname ilike '%chat%')" > tg/sql_functions.sql
fi
python3 - tg <<'PY'
import re,sys,glob
for f in glob.glob(sys.argv[1]+'/*'):
    s=open(f,encoding='utf-8',errors='replace').read()
    s=re.sub(r'\b\d{8,10}:[A-Za-z0-9_-]{30,}\b','***BOT_TOKEN***',s)
    s=re.sub(r'eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}','***JWT***',s)
    open(f,'w',encoding='utf-8').write(s)
PY
git add -A; git -c user.name=server -c user.email=server@abisto.by commit -qm "снимок бота abisto $(date +%F_%T)"
GIT_SSH_COMMAND="$SSHC" git push -qf origin abisto-tg-snapshot
ls tg; cd /; rm -rf "$T"; echo "ГОТОВО"
