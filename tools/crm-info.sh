#!/bin/bash
# Где и как устроена CRM crm.kepler.by (только чтение, секреты не выводятся)
clear
echo "== nginx =="
f=$(grep -rl "crm.kepler.by" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null | head -1); echo "$f"
[ -n "$f" ] && grep -E "root |proxy_pass|server_name" "$f" | sort -u | head -6
echo "== docker =="
docker ps --format "{{.Names}} {{.Image}} {{.Ports}}" 2>/dev/null | grep -viE "supabase|desilvo-|kong|realtime|storage|imgproxy|meta|analytics|vector|pooler|studio|rest|auth" | head -8
echo "== процессы =="
ps -eo pid,user,cmd | grep -iE "crm|servis|gunicorn|uvicorn|node |php-fpm: pool|flask|django" | grep -v grep | cut -c1-140 | head -8
echo "== каталоги =="
R=$(grep -hE "^\s*root " "$f" 2>/dev/null | head -1 | awk '{print $2}' | tr -d ";"); for d in $R $(dirname "$R" 2>/dev/null) /opt/*crm* /var/www/*crm* /root/*crm* /home/*/*crm* /opt/servis* /var/www/servis*; do [ -d "$d" ] && echo "$d" && ls "$d" | head -20 | tr '\n' ' ' && echo && (cd "$d" && git remote -v 2>/dev/null | head -1; git log --oneline -1 2>/dev/null); done
echo "== systemd =="
grep -lsiE "crm|servis" /etc/systemd/system/*.service
echo "== календарь в коде =="
for d in $R /opt/*crm* /var/www/*crm* /root/*crm*; do [ -d "$d" ] && grep -rlsiE "calendar|caldav|ics" "$d" --include=*.py --include=*.js --include=*.php --exclude-dir=node_modules --exclude-dir=venv --exclude-dir=.venv | head -8; done
