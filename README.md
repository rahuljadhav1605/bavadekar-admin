# Bavadekar Admin

Separate Angular admin application for Bavadekar Water Park bookings.

## Setup

1. Run `npm install`.
2. Create a Supabase project.
3. Add the project URL and anon/publishable key in `src/app/environment.ts`.
4. Run the SQL below in Supabase SQL Editor.
5. Create at least one admin user in Supabase Authentication.
6. Start the app with `npm start`.

The app uses a separate URL on port `4300`.

## Supabase SQL

```sql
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

create policy "Admins can view bookings"
on public.bookings for select
using (auth.role() = 'authenticated');

create policy "Admins can update bookings"
on public.bookings for update
using (auth.role() = 'authenticated');

create policy "Public can create bookings"
on public.bookings for insert
with check (true);
```

Create admin accounts through Supabase Authentication > Users. The setup SQL also creates a public `payment-proofs` storage bucket for optional screenshots.
