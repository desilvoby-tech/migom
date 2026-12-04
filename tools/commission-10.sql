-- desilvo: комиссия исполнителя = 10% от суммы выполненной работы (решение владельца 04.12.2026, ЗАМ).
-- Считается автоматически, когда заказ отмечен «выполнено» (status = 'done') или меняется итоговая цена.
-- Оплаченные счета (commission_paid = true) не пересчитываются. Изменить ставку: поменять 0.10 в ds_commission_rate().
create or replace function public.ds_commission_rate() returns numeric
language sql immutable as $$ select 0.10::numeric $$;

create or replace function public.ds_commission_calc() returns trigger
language plpgsql as $$
declare v numeric;
begin
  if new.status = 'done' and new.price_final is not null and not coalesce(new.commission_paid, false)
     and (tg_op = 'INSERT' or old.status is distinct from new.status or old.price_final is distinct from new.price_final) then
    begin
      v := nullif(replace(regexp_replace(new.price_final::text, '[^0-9,.]', '', 'g'), ',', '.'), '')::numeric;
    exception when others then v := null;
    end;
    if v is not null and v >= 0 then new.commission := round(v * public.ds_commission_rate(), 2); end if;
  end if;
  return new;
end $$;

drop trigger if exists ds_commission_10 on public.requests;
create trigger ds_commission_10 before insert or update of status, price_final on public.requests
  for each row execute function public.ds_commission_calc();
