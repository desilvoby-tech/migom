#!/bin/bash
# desilvo (01.12.2026): фото исполнителей, которые ссылаются на static.redsale.by (там не открываются),
# скачиваются на сервер и кладутся в хранилище desilvo (бакет works/avatars). Ссылки в анкетах заменяются.
# Страницы /master/* обновятся сами в течение часа (генератор берёт данные из базы).
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/redsale-photos.sh | bash
set -u
API="https://api.desilvo.by"
KEY=""
for f in /opt/sb-desilvo/.env /opt/sb-desilvo/docker/.env /opt/sb-desilvo/supabase/docker/.env; do
  [ -f "$f" ] && KEY=$(grep -E '^SERVICE_ROLE_KEY=' "$f" | head -1 | cut -d= -f2- | tr -d '"'"'"' ') && [ -n "$KEY" ] && break
done
[ -z "$KEY" ] && { echo "Не нашёл SERVICE_ROLE_KEY в /opt/sb-desilvo/.env"; exit 1; }
PSQL="docker exec -i desilvo-db psql -U postgres -d postgres -tA -v ON_ERROR_STOP=1"
PT=$($PSQL -c "select data_type from information_schema.columns where table_schema='public' and table_name='masters' and column_name='photos'")
TMP=$(mktemp -d); ok=0; bad=0
LIST=$($PSQL -F'|' -c "select id, photo_url from public.masters where photo_url ilike '%redsale.by%'
  union all select id, u from public.masters, jsonb_array_elements_text(coalesce(to_jsonb(photos),'[]'::jsonb)) u where u ilike '%redsale.by%'")
[ -z "$LIST" ] && { echo "Ссылок на redsale.by нет — переносить нечего"; echo "ГОТОВО"; exit 0; }
while IFS='|' read -r ID URL; do
  [ -z "$ID" ] && continue
  F="$TMP/img"; rm -f "$F"
  CT=$(curl -sfL --max-time 30 -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" -e "https://redsale.by/" -o "$F" -w '%{content_type}' "$URL") || CT=""
  SZ=$(stat -c %s "$F" 2>/dev/null || echo 0)
  if [[ "$CT" != image/* ]] || [ "$SZ" -lt 500 ]; then echo "✗ $ID: не скачалось ($CT, $SZ байт)"; bad=$((bad+1)); continue; fi
  EXT=${CT#image/}; EXT=${EXT%%;*}; [ "$EXT" = "jpeg" ] && EXT=jpg
  NAME="avatars/${ID}-$(echo -n "$URL" | md5sum | cut -c1-8).${EXT}"
  CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$API/storage/v1/object/works/$NAME" \
    -H "Authorization: Bearer $KEY" -H "apikey: $KEY" -H "x-upsert: true" -H "Content-Type: $CT" --data-binary @"$F")
  if [ "$CODE" != "200" ]; then echo "✗ $ID: загрузка в хранилище — код $CODE"; bad=$((bad+1)); continue; fi
  NEW="$API/storage/v1/object/public/works/$NAME"
  O=${URL//\'/\'\'}; N=${NEW//\'/\'\'}
  $PSQL -c "update public.masters set photo_url='$N' where id='$ID' and photo_url='$O'" >/dev/null
  if [ "$PT" = "ARRAY" ]; then $PSQL -c "update public.masters set photos=array_replace(photos,'$O','$N') where id='$ID'" >/dev/null
  elif [ "$PT" = "jsonb" ] || [ "$PT" = "json" ]; then $PSQL -c "update public.masters set photos=replace(photos::text,'$O','$N')::$PT where id='$ID'" >/dev/null; fi
  echo "✓ $ID"; ok=$((ok+1))
done <<< "$LIST"
rm -rf "$TMP"
echo "Перенесено: $ok, не получилось: $bad"
echo "Осталось ссылок на redsale: $($PSQL -c "select count(*) from public.masters where photo_url ilike '%redsale.by%' or coalesce(to_jsonb(photos)::text,'') ilike '%redsale.by%'")"
echo "ГОТОВО"
