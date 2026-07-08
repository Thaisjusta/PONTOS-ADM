-- MIGRATION: 20260708000000_init.sql
-- Description: Base database schema for PONTOS ADM
-- Target Database: Supabase (PostgreSQL)

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. EMPLOYEES (Funcionários)
create table if not exists public.employees (
    id uuid default gen_random_uuid() primary key,
    nome text not null,
    cpf text unique not null,
    cargo text not null,
    data_admissao date not null,
    carga_horaria_semana integer not null default 44,
    jornada_diaria text not null default '08:00',
    intervalo_padrao text not null default '01:00',
    situacao text not null default 'Ativo' check (situacao in ('Ativo', 'Afastado', 'Inativo')),
    observacoes text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Index for searching employees by situation and cpf
create index if not exists idx_employees_situacao on public.employees(situacao);
create index if not exists idx_employees_cpf on public.employees(cpf);

-- 2. TIME RECORDS (Registro Manual de Ponto)
create table if not exists public.time_records (
    id uuid default gen_random_uuid() primary key,
    employee_id uuid references public.employees(id) on delete cascade not null,
    data date not null,
    entrada text, -- e.g., '08:00'
    saida_almoco text, -- e.g., '12:00'
    retorno_almoco text, -- e.g., '13:00'
    saida text, -- e.g., '17:00'
    observacoes text,
    atestado boolean default false not null,
    declaracao boolean default false not null,
    falta boolean default false not null,
    folga boolean default false not null,
    feriado boolean default false not null,
    licenca boolean default false not null,
    horas_trabalhadas_minutos integer default 0 not null,
    saldo_minutos integer default 0 not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    -- Ensure an employee has only one record per date
    constraint unique_employee_date unique (employee_id, data)
);

-- Index for querying records by date ranges and employee
create index if not exists idx_time_records_employee_date on public.time_records(employee_id, data);
create index if not exists idx_time_records_data on public.time_records(data);

-- 3. MONTHLY CLOSINGS (Fechamento Mensal de Competência)
create table if not exists public.monthly_closings (
    id uuid default gen_random_uuid() primary key,
    competencia text not null, -- format 'YYYY-MM' e.g., '2026-07'
    employee_id uuid references public.employees(id) on delete cascade not null,
    total_horas_minutos integer default 0 not null,
    total_extras_minutos integer default 0 not null,
    total_negativas_minutos integer default 0 not null,
    banco_horas_acumulado_minutos integer default 0 not null,
    quantidade_atrasos integer default 0 not null,
    quantidade_faltas integer default 0 not null,
    bloqueado boolean default true not null,
    fechado_em timestamp with time zone default timezone('utc'::text, now()) not null,
    fechado_por text default 'Administrador' not null,
    constraint unique_employee_competencia unique (employee_id, competencia)
);

-- Index for querying closings by competency
create index if not exists idx_monthly_closings_competencia on public.monthly_closings(competencia);
create index if not exists idx_monthly_closings_employee_competencia on public.monthly_closings(employee_id, competencia);

-- 4. CHANGE HISTORY (Histórico de Alterações)
create table if not exists public.change_history (
    id uuid default gen_random_uuid() primary key,
    data_hora timestamp with time zone default timezone('utc'::text, now()) not null,
    registro_alterado text not null, -- e.g., "Registro de Ponto de Carlos - 2026-07-08"
    valor_anterior jsonb,
    valor_novo jsonb,
    motivo text not null,
    usuario_responsavel text default 'Administrador' not null
);

-- Index for history
create index if not exists idx_change_history_data on public.change_history(data_hora);

-- 5. ADMIN CREDENTIALS (for single administrator login)
create table if not exists public.admin_users (
    username text primary key,
    password_hash text not null, -- bcrypt or simple secure SHA-256
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row Level Security (RLS) on all tables to prevent public anonymous access
alter table public.employees enable row level security;
alter table public.time_records enable row level security;
alter table public.monthly_closings enable row level security;
alter table public.change_history enable row level security;
alter table public.admin_users enable row level security;

-- Create Security Policies (For single admin, allow authenticated actions or specific keys)
-- In a simple admin setup, policies can be configured to check auth.uid() or standard roles.
-- For a highly secure system, we allow the service_role or authenticated users access.
create policy "Allow all operations for authenticated administrators"
    on public.employees
    for all
    to authenticated
    using (true)
    with check (true);

create policy "Allow all operations for authenticated administrators"
    on public.time_records
    for all
    to authenticated
    using (true)
    with check (true);

create policy "Allow all operations for authenticated administrators"
    on public.monthly_closings
    for all
    to authenticated
    using (true)
    with check (true);

create policy "Allow all operations for authenticated administrators"
    on public.change_history
    for all
    to authenticated
    using (true)
    with check (true);

create policy "Allow all operations for authenticated administrators"
    on public.admin_users
    for all
    to authenticated
    using (true)
    with check (true);

-- Seed Initial Administrator (Default user 'admin', password needs to be set or will match standard config)
insert into public.admin_users (username, password_hash)
values ('admin', 'admin123') -- This will be overridden or updated securely via UI/server on first boot
on conflict (username) do nothing;
