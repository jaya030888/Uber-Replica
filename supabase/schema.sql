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
  matched_driver_id uuid references public.drivers (user_id),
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
  scheduled_pickup_at timestamptz,
  requested_at timestamptz not null default now(),
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rides_assigned_driver_status_check
    check (status not in ('ACCEPTED', 'ARRIVING', 'IN_PROGRESS', 'COMPLETED') or driver_id is not null),
  constraint rides_completed_fare_check
    check (status <> 'COMPLETED' or final_fare is not null),
  constraint rides_matched_driver_check
    check (driver_id is null or driver_id = matched_driver_id)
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

create unique index rides_one_active_per_driver_idx
  on public.rides (driver_id)
  where driver_id is not null
    and status in ('ACCEPTED', 'ARRIVING', 'IN_PROGRESS');

create function public.enforce_ride_lifecycle()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status = 'REQUESTED' and new.status in ('MATCHING', 'CANCELLED', 'REJECTED', 'EXPIRED'))
      or (old.status = 'MATCHING' and new.status in ('ACCEPTED', 'CANCELLED', 'REJECTED', 'EXPIRED'))
      or (old.status = 'ACCEPTED' and new.status in ('ARRIVING', 'CANCELLED'))
      or (old.status = 'ARRIVING' and new.status in ('IN_PROGRESS', 'CANCELLED'))
      or (old.status = 'IN_PROGRESS' and new.status = 'COMPLETED')
    ) then
      raise exception 'Invalid ride status transition: % -> %', old.status, new.status;
    end if;

    new.updated_at := now();
    if new.status = 'ACCEPTED' then new.accepted_at := now(); end if;
    if new.status = 'IN_PROGRESS' then new.started_at := now(); end if;
    if new.status = 'COMPLETED' then new.completed_at := now(); end if;
  end if;

  if new.status in ('ACCEPTED', 'ARRIVING', 'IN_PROGRESS', 'COMPLETED') and new.driver_id is null then
    raise exception 'An assigned driver is required for this ride status.';
  end if;
  if new.status = 'COMPLETED' and new.final_fare is null then
    raise exception 'A final fare is required to complete a ride.';
  end if;

  return new;
end;
$$;

create trigger rides_enforce_lifecycle
before update on public.rides
for each row execute function public.enforce_ride_lifecycle();
