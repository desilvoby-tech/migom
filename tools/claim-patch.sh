#!/bin/bash
# desilvo (01.12.2026): задание, созданное без входа, после входа (Telegram, Google, почта…) появляется в кабинете клиента.
#  Сайт при создании без входа кладёт в заявку случайный ключ claim_token и запоминает его в браузере.
#  После входа сайт вызывает claim_requests(ключи) — заявки с этими ключами привязываются к аккаунту.
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/claim-patch.sh | bash
set -e
docker exec -i desilvo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
alter table public.requests add column if not exists claim_token uuid;
create index if not exists requests_claim_token_idx on public.requests(claim_token) where claim_token is not null;
create or replace function public.claim_requests(p_tokens uuid[]) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null or p_tokens is null then return 0; end if;
  insert into public.profiles(id) values (auth.uid()) on conflict (id) do nothing;
  update public.requests set client_id = auth.uid(), claim_token = null
   where client_id is null and claim_token = any(p_tokens);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.claim_requests(uuid[]) from public;
grant execute on function public.claim_requests(uuid[]) to authenticated;
notify pgrst, 'reload schema';
SQL
echo "--- проверка: ключ не виден в публичной ленте заданий"
docker exec -i desilvo-db psql -U postgres -d postgres -tAc "select count(*) from information_schema.columns where table_schema='public' and table_name='public_tasks' and column_name='claim_token'" | sed 's/^0$/OK: не виден/;s/^[1-9].*/ВНИМАНИЕ: виден в public_tasks/'
echo "ГОТОВО"
