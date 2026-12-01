#!/bin/bash
# CRM crm.kepler.by: найти процесс на порту 8081 и устройство проекта (только чтение)
clear
P=$(ss -ltnp 2>/dev/null | grep ':8081 ' | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
echo "pid: $P"
[ -z "$P" ] && { docker ps --format '{{.Names}} {{.Ports}}' | grep 8081; exit; }
D=$(readlink /proc/$P/cwd); echo "каталог: $D"; tr '\0' ' ' < /proc/$P/cmdline; echo
cd "$D"; ls | tr '\n' ' '; echo
[ -f package.json ] && python3 -c "import json;p=json.load(open('package.json'));print('name:',p.get('name'),'| scripts:',list((p.get('scripts') or {}).keys()));d={**p.get('dependencies',{}),**p.get('devDependencies',{})};print('deps:',' '.join(k for k in d if not k.startswith('@types')))"
git remote -v 2>/dev/null | head -1; git log --oneline -2 2>/dev/null; git status -s 2>/dev/null | head -5
echo "env-ключи:"; for e in .env .env.production; do [ -f $e ] && cut -d= -f1 $e | tr '\n' ' '; done; echo
echo "запуск: $(systemctl list-units --type=service --no-pager 2>/dev/null | grep -iE 'crm|servis|kepler' | awk '{print $1}' | tr '\n' ' ') pm2: $(command -v pm2 >/dev/null && pm2 jlist 2>/dev/null | grep -o '"name":"[^"]*"' | tr '\n' ' ')"
echo "исходники: $(find . -path ./node_modules -prune -o -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.js' \) -print 2>/dev/null | grep -v dist | wc -l) файлов, размер без node_modules: $(du -sh --exclude=node_modules . 2>/dev/null | cut -f1)"
echo "календарь/доставка:"; grep -rlsiE "calendar|ics|caldav|googleapis" --include=*.ts --include=*.tsx --include=*.js . 2>/dev/null | grep -vE "node_modules|dist/" | head -8
grep -rlsiE "courier|delivery|доставк" --include=*.ts --include=*.tsx . 2>/dev/null | grep -vE "node_modules|dist/" | head -6
echo "база: $(ls *.db *.sqlite* data/*.db 2>/dev/null | head -3 | tr '\n' ' ')"
