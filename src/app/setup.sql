create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  booking_id text not null,
  package_name text not null,
  visit_date date not null,
  full_name text not null,
  phone text not null,
  email text,
  guests integer not null default 1,
  adults integer not null default 0,
  children integer not null default 0,
  school_category text,
  payment_mode text check (payment_mode in ('offline', 'online')) not null,
  payment_status text check (payment_status in ('pending', 'verified', 'rejected')) not null default 'pending',
  payment_screenshot_url text,
  total_amount numeric not null,
  status text check (status in ('pending', 'confirmed', 'cancelled')) not null default 'pending'
);

alter table public.bookings enable row level security;

create policy "Admins can view bookings" on public.bookings for select using (auth.role() = 'authenticated');
create policy "Admins can update bookings" on public.bookings for update using (auth.role() = 'authenticated');
create policy "Public can create bookings" on public.bookings for insert with check (true);

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', true)
on conflict (id) do update set public = true;

create policy "Public can upload payment proofs"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'payment-proofs');
