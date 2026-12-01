#!/bin/bash
# CRM /opt/masterplan -> закрытый репозиторий desilvoby-tech/kepler-crm (без данных store/, data/ и резервных копий)
set -e
cd /opt/masterplan
K=/root/.ssh/kepler_crm_deploy
echo "ключ: $(ssh-keygen -lf $K.pub)"
[ -d .git ] || git init -q -b main
cat > .gitignore <<'EOF'
store/
data/
node_modules/
.env*
*.bak*
*bak_*
*.broken*
*-before-*
EOF
git config user.name "crm-server"; git config user.email "crm@kepler.by"
git config core.sshCommand "ssh -i $K -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
git remote get-url origin >/dev/null 2>&1 || git remote add origin git@github.com:desilvoby-tech/kepler-crm.git
git add -A
git commit -q -m "CRM с сервера $(date '+%d.%m.%Y %H:%M')" || echo "(изменений нет)"
echo "в репозитории: $(git ls-files | tr '\n' ' ')"
git push -u origin main 2>&1 | tail -3
echo "ГОТОВО"
