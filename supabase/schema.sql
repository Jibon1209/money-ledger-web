create table profiles(user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 currency text not null default 'BDT' check(currency in ('BDT','USD','EUR','GBP')));
create table categories(user_id uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null check(length(name) between 1 and 30), primary key(user_id,name));
create table budgets(user_id uuid not null default auth.uid() references auth.users on delete cascade,
 category text not null, month text not null check(month ~ '^\d{4}-\d{2}$'),
 amount numeric(14,2) not null check(amount>=0), primary key(user_id,category,month));
create table transactions(id bigint generated always as identity primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 category text not null, type text not null check(type in ('income','expense')),
 date date not null, amount numeric(14,2) not null check(amount>0), note text not null default '');
create table savings_goals(user_id uuid not null default auth.uid() references auth.users on delete cascade,
 month text not null, target numeric(14,2) not null check(target>=0), primary key(user_id,month));
do $$ declare t text; begin
 foreach t in array array['profiles','categories','budgets','transactions','savings_goals'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy own on %I for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid())',t);
  execute format('grant select,insert,update,delete on %I to authenticated',t);
 end loop; end $$;
create function delete_account() returns void language sql security definer set search_path='' as
$$ delete from auth.users where id=auth.uid() $$;
revoke execute on function delete_account() from public, anon;
grant execute on function delete_account() to authenticated;
