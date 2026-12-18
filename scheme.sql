-- Apartment Ledger: run this once in Supabase > SQL Editor > New query > Run

create table if not exists flats (
  id         bigint generated always as identity primary key,
  flat       text not null unique,
  owner      text not null,
  rate       numeric not null check (rate >= 0),
  created_at timestamptz not null default now()
);

create table if not exists dues (
  id     bigint generated always as identity primary key,
  flat   text not null,
  owner  text not null,
  month  text not null check (month ~ '^\d{4}-\d{2}$'),
  amount numeric not null check (amount >= 0),
  status text not null default 'Pending' check (status in ('Pending', 'Paid')),
  mode   text not null default '-',
  unique (flat, month)
);

create table if not exists expenses (
  id       bigint generated always as identity primary key,
  date     date not null,
  category text not null,
  descr    text not null,
  amount   numeric not null check (amount >= 0)
);

-- Security: everyone can READ, only the logged-in admin can ADD / CHANGE / DELETE
alter table flats    enable row level security;
alter table dues     enable row level security;
alter table expenses enable row level security;

create policy "anyone can read flats"    on flats    for select using (true);
create policy "anyone can read dues"     on dues     for select using (true);
create policy "anyone can read expenses" on expenses for select using (true);

create policy "admin can change flats"    on flats    for all to authenticated using (true) with check (true);
create policy "admin can change dues"     on dues     for all to authenticated using (true) with check (true);
create policy "admin can change expenses" on expenses for all to authenticated using (true) with check (true);

grant select on flats, dues, expenses to anon;
grant select, insert, update, delete on flats, dues, expenses to authenticated;

-- PRIVATE VERSION (optional): if only logged-in people should see the data,
-- delete the three "anyone can read" policies above and use this instead:
--   create policy "logged-in can read flats"    on flats    for select to authenticated using (true);
--   create policy "logged-in can read dues"     on dues     for select to authenticated using (true);
--   create policy "logged-in can read expenses" on expenses for select to authenticated using (true);
