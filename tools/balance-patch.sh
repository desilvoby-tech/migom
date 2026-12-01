#!/bin/bash
# desilvo (01.12.2026): баланс исполнителя (как на oni.by), отмена заказа исполнителем, расписание уведомлений.
#  - balance_ops: пополнения (+) и ручные списания; комиссия с выполненных заказов считается из requests.
#  - уже отмеченные оплаченными комиссии переносятся как пополнения — баланс сходится с прежней «Оплатой».
#  - master_cancel(id): исполнитель отказывается от заказа «в работе» — заказ снова ищет мастера.
#  - master_settings.schedule: когда присылать уведомления (null = в любое время).
# Запуск: curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/balance-patch.sh | bash
set -e
docker exec -i desilvo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
create table if not exists public.balance_ops(
  id bigserial primary key,
  master_id uuid not null references public.masters(id) on delete cascade,
  amount numeric(12,2) not null,
  kind text not null default 'topup',      -- topup | correction
  method text,                              -- erip | card | manual
  ref text,                                 -- номер платежа / комментарий
  created_at timestamptz not null default now(),
  created_by uuid);
create index if not exists balance_ops_master_idx on public.balance_ops(master_id, created_at desc);
alter table public.balance_ops enable row level security;
drop policy if exists bo_read on public.balance_ops;
create policy bo_read on public.balance_ops for select using (master_id = auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists bo_admin on public.balance_ops;
create policy bo_admin on public.balance_ops for insert with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
grant select, insert on public.balance_ops to authenticated;
grant usage on sequence public.balance_ops_id_seq to authenticated;

insert into public.balance_ops(master_id, amount, kind, method, ref, created_at)
select r.master_id, r.commission, 'topup', 'manual', 'Оплата комиссии по заявке №'||r.id, r.created_at
  from public.requests r
 where r.status='done' and r.commission_paid and coalesce(r.commission,0)>0 and r.master_id is not null
   and not exists(select 1 from public.balance_ops b where b.master_id=r.master_id and b.ref='Оплата комиссии по заявке №'||r.id);

create or replace function public.master_cancel(p_request bigint) returns integer
language plpgsql security definer set search_path=public as $$
declare n integer;
begin
  update public.requests set status='new', master_id=null where id=p_request and master_id=auth.uid() and status='assigned';
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.master_cancel(bigint) from public;
grant execute on function public.master_cancel(bigint) to authenticated;

alter table public.master_settings add column if not exists schedule jsonb;
notify pgrst, 'reload schema';
SQL
echo "Пополнений перенесено: $(docker exec -i desilvo-db psql -U postgres -d postgres -tAc "select count(*) from public.balance_ops")"
echo "ГОТОВО"
