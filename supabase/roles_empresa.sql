-- Chiño AI · Roles de empresa para subagentes internos (Fase 2)
-- Ejecutar en: Supabase Dashboard → SQL Editor (pegar y Run).
-- Hasta que se ejecute, el servidor (/api/chat) acepta a cualquier usuario
-- AUTENTICADO para subagentes de empresa (fallback documentado).
-- Una vez creada la columna, solo pasan los roles listados abajo.

alter table public.user_profiles
  add column if not exists role text not null default 'aficionado';

alter table public.user_profiles
  drop constraint if exists user_profiles_role_check;

alter table public.user_profiles
  add constraint user_profiles_role_check
  check (role in ('aficionado', 'abonado', 'admin', 'empresa', 'directivo', 'staff', 'fundacion', 'proveedor'));

create index if not exists user_profiles_role_idx on public.user_profiles (role);

comment on column public.user_profiles.role is
  'Rol Chiño AI: aficionado (defecto) | admin/empresa/directivo/staff/fundacion/proveedor = acceso a subagentes de empresa en /api/chat';

-- Otorgarte admin a ti (sustituye por el email/username de tu usuario):
-- update public.user_profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'tu@email.com');

-- Verificar:
-- select id, username, role from public.user_profiles order by role, username;
