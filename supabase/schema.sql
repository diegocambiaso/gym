-- ============================================================================
-- VitalGym — Esquema SQL gratuito para Supabase (Free Tier $0)
-- Pega y ejecuta este archivo una sola vez en Supabase -> SQL Editor -> Run
-- ============================================================================

create table if not exists public.vital_profiles (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.vital_sessions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id text not null,
  performed_at timestamptz not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.vital_health_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id text not null,
  recorded_at timestamptz not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.vital_profiles enable row level security;
alter table public.vital_sessions enable row level security;
alter table public.vital_health_logs enable row level security;

create policy "Los usuarios gestionan solo sus perfiles"
  on public.vital_profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Los usuarios gestionan solo sus sesiones"
  on public.vital_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Los usuarios gestionan solo sus métricas de salud"
  on public.vital_health_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_vital_sessions_user on public.vital_sessions(user_id, performed_at desc);
create index if not exists idx_vital_health_user on public.vital_health_logs(user_id, recorded_at desc);
