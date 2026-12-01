#!/bin/bash
# desilvo (01.12.2026): удаление демо-анкет исполнителей (masters.is_demo = true) вместе с их откликами, отзывами,
# сообщениями, избранным и настройками. Настоящие анкеты не трогаются. Всё в одной транзакции: при ошибке ничего не удалится.
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/remove-demo-masters.sh | bash
echo "=== Демо-анкеты, которые будут удалены:"
docker exec desilvo-db psql -U postgres -d postgres -c "select name, array_to_string(cities,', ') as cities from public.masters where is_demo order by name"
docker exec -i desilvo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
begin;
create temp table demo_ids on commit drop as select id from public.masters where is_demo;
do $$
declare t text;
begin
  foreach t in array array['offers','reviews','messages','fav_masters','master_settings','balance_ops'] loop
    if exists(select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name='master_id') then
      execute format('delete from public.%I where master_id in (select id from demo_ids)', t);
    end if;
  end loop;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='master_settings' and column_name='id') then
    delete from public.master_settings where id in (select id from demo_ids);
  end if;
  update public.requests set master_id=null where master_id in (select id from demo_ids);
end $$;
delete from public.masters where id in (select id from demo_ids);
commit;
SQL
echo "Осталось демо-анкет: $(docker exec desilvo-db psql -U postgres -d postgres -tAc 'select count(*) from public.masters where is_demo')"
echo "Всего анкет: $(docker exec desilvo-db psql -U postgres -d postgres -tAc 'select count(*) from public.masters')"
echo "ГОТОВО"
