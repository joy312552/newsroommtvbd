-- Supabase > SQL Editor-এ পুরোটা পেস্ট করে একবার Run করুন
create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null,
  value jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.user_data enable row level security;
drop policy if exists "own rows" on public.user_data;
create policy "own rows" on public.user_data for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.user_data to authenticated;
