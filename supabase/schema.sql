create extension if not exists pgcrypto;

create type public.ride_status as enum (
  'REQUESTED',
  'MATCHING',
  'ACCEPTED',
  'ARRIVING',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
  'EXPIRED'
);

create type public.vehicle_type as enum ('Economy', 'Comfort', 'Premium');

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.riders (
  user_id uuid primary key references public.users (id) on delete cascade,
  rating numeric(3, 2) not null default 5.00 check (rating between 0 and 5),
  created_at timestamptz not null default now()
);

create table public.drivers (
  user_id uuid primary key references public.users (id) on delete cascade,
  rating numeric(3, 2) not null default 5.00 check (rating between 0 and 5),
  is_available boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers (user_id) on delete cascade,
  vehicle_type public.vehicle_type not null,
  make text not null,
  model text not null,
  color text not null,
  license_plate text not null unique,
  created_at timestamptz not null default now()
);

create table public.rides (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.riders (user_id),
  driver_id uuid references public.drivers (user_id),
  vehicle_id uuid references public.vehicles (id),
  pickup_address text not null,
  pickup_latitude double precision not null check (pickup_latitude between -90 and 90),
  pickup_longitude double precision not null check (pickup_longitude between -180 and 180),
  destination_address text not null,
  destination_latitude double precision not null check (destination_latitude between -90 and 90),
  destination_longitude double precision not null check (destination_longitude between -180 and 180),
  vehicle_type public.vehicle_type not null,
  estimated_fare numeric(10, 2) not null check (estimated_fare >= 0),
  final_fare numeric(10, 2) check (final_fare >= 0),
  distance_km numeric(8, 2) not null check (distance_km >= 0),
  status public.ride_status not null default 'REQUESTED',
  requested_at timestamptz not null default now(),
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.fare_estimates (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.riders (user_id),
  ride_id uuid references public.rides (id) on delete set null,
  vehicle_type public.vehicle_type not null,
  distance_km numeric(8, 2) not null check (distance_km >= 0),
  duration_minutes integer not null check (duration_minutes >= 0),
  estimated_fare numeric(10, 2) not null check (estimated_fare >= 0),
  currency text not null default 'INR',
  created_at timestamptz not null default now()
);

create table public.driver_locations (
  id bigint generated always as identity primary key,
  driver_id uuid not null references public.drivers (user_id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  recorded_at timestamptz not null default now()
);

create index rides_rider_created_idx on public.rides (rider_id, created_at desc);
create index rides_driver_status_idx on public.rides (driver_id, status);
create index rides_matching_idx on public.rides (status, requested_at) where status in ('REQUESTED', 'MATCHING');
create index driver_locations_latest_idx on public.driver_locations (driver_id, recorded_at desc);
create index fare_estimates_rider_created_idx on public.fare_estimates (rider_id, created_at desc);
