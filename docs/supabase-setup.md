# Supabase setup

## Variables necesarias

Crea un archivo `.env.local` en la raíz del proyecto con:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_public_key
```

En Supabase se encuentran en:

1. Entra en tu proyecto de Supabase.
2. Ve a `Project Settings`.
3. Abre `API`.
4. Copia `Project URL` como `NEXT_PUBLIC_SUPABASE_URL`.
5. Copia `anon public` como `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

No uses la `service_role key` en el frontend. Esa clave solo debe vivir en servidor para tareas administrativas avanzadas.

## Crear usuarios internos

Para esta primera versión simple, crea usuarios desde Supabase:

1. Ve a `Authentication`.
2. Abre `Users`.
3. Pulsa `Add user`.
4. Usa email y contraseña temporal.
5. El usuario podrá entrar en `/login` y cambiar su contraseña desde `Mi perfil`.

## Esquema actual para esta fase

Ejecuta el contenido completo de `supabase-schema.sql` en el SQL Editor de Supabase para habilitar perfil, rutinas, seguimiento y RLS.

El modelo actual guarda cada rutina como JSONB para poder iterar rápido con días, ejercicios y series dinámicas.

```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  weight numeric,
  height numeric,
  quadriceps numeric,
  hip numeric,
  waist numeric,
  chest numeric,
  arms numeric,
  neck numeric,
  role text not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  name text not null,
  days jsonb not null default '[]'::jsonb,
  tracking_duration_months integer not null default 3,
  tracking_start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tracking_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null references public.routines(id) on delete cascade,
  routine_name text not null,
  duration_months integer not null default 3,
  start_date date not null default current_date,
  completed_dates jsonb not null default '[]'::jsonb,
  workout_logs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

El archivo `supabase-schema.sql` incluye también las políticas RLS para que cada usuario lea y escriba solo sus propios datos.

Si aparece el error `Could not find the table 'public.tracking_plans' in the schema cache`, ese proyecto de Supabase todavía no tiene aplicada la parte del seguimiento.
