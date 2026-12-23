-- desilvo: бонусный баланс у всех исполнителей (решение владельца 12.12.2026).
-- Пока реальных пополнений нет, каждому исполнителю один раз начисляется бонус; комиссия 10% списывается с баланса
-- (баланс = пополнения/бонусы минус комиссии выполненных заказов, см. mBalance в app.html).
-- Новым исполнителям бонус начисляется автоматически при создании анкеты. Повторный запуск безопасен.
-- Размер бонуса: поменять число в ds_bonus_amount() и запустить скрипт ещё раз (новым — новая сумма, старым не добавляется).
create or replace function public.ds_bonus_amount() returns numeric
language sql immutable as $$ select 50.00::numeric $$;

-- Сериализуем установку триггера и начисление в одной транзакции.
lock table public.masters in share row exclusive mode;
-- Исполнители, у которых бонуса ещё не было (демо-анкеты пропускаются).
insert into public.balance_ops(master_id, amount, kind, method, ref)
select m.id, public.ds_bonus_amount(), 'bonus', 'bonus', 'Бонусный баланс'
  from public.masters m
 where not coalesce(m.is_demo, false)
   and not exists (select 1 from public.balance_ops o where o.master_id = m.id and o.kind = 'bonus');

-- Новая анкета исполнителя — сразу бонус.
create or replace function public.ds_bonus_new_master() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(new.is_demo, false)
     and not exists (select 1 from public.balance_ops o where o.master_id = new.id and o.kind = 'bonus') then
    insert into public.balance_ops(master_id, amount, kind, method, ref)
    values (new.id, public.ds_bonus_amount(), 'bonus', 'bonus', 'Бонусный баланс');
  end if;
  return new;
end $$;

drop trigger if exists ds_bonus_master on public.masters;
create trigger ds_bonus_master after insert on public.masters
  for each row execute function public.ds_bonus_new_master();
