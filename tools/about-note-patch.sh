#!/bin/bash
# desilvo (01.12.2026): фраза «Анкета перенесена с … с согласия мастера <ссылка>» убирается из «О себе»
# в отдельное поле ext_note (на сайте показывается мелко внизу профиля). Новые импорты переносятся автоматически.
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/about-note-patch.sh | bash
docker exec -i desilvo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
alter table public.masters add column if not exists ext_note text;
create or replace function public.ds_split_about() returns trigger language plpgsql as $$
declare m text;
begin
  if new.about ~* 'анкета перенесена' then
    m := substring(new.about from '(?is)(анкета перенесена.*)$');
    new.ext_note := trim(m);
    new.about := trim(regexp_replace(new.about, '(?is)\s*анкета перенесена.*$', ''));
  end if;
  return new;
end $$;
drop trigger if exists ds_split_about on public.masters;
create trigger ds_split_about before insert or update of about on public.masters for each row execute function public.ds_split_about();
update public.masters set about = about where about ~* 'анкета перенесена';
notify pgrst, 'reload schema';
SQL
echo "Анкет с пометкой о переносе: $(docker exec desilvo-db psql -U postgres -d postgres -tAc "select count(*) from public.masters where ext_note is not null")"
echo "Осталось в «О себе»: $(docker exec desilvo-db psql -U postgres -d postgres -tAc "select count(*) from public.masters where about ~* 'анкета перенесена'")"
echo "ГОТОВО"
