#!/bin/bash
# CRM: показать папку и создать ключ, с которым сервер сможет отправлять код CRM в приватный репозиторий GitHub kepler-crm
clear
P=$(ss -ltnp 2>/dev/null | grep ':8081 ' | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
D=$(readlink /proc/$P/cwd); echo "папка CRM: $D"
echo "файлы: $(cd "$D" && ls -p | grep -vE 'bak|broken' | tr '\n' ' ')"
echo "размер: server.js $(wc -c < "$D/server.js") б, index.html $(wc -c < "$D/index.html" 2>/dev/null) б, store: $(du -sh "$D/store" 2>/dev/null | cut -f1)"
K=/root/.ssh/kepler_crm_deploy
[ -f $K ] || ssh-keygen -q -t ed25519 -N "" -C "crm-deploy" -f $K
echo; echo "КЛЮЧ (его добавим в GitHub):"; cat $K.pub
