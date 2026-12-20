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

-- ------------------------------------------------------------------
-- SEGURIDAD: impedir que un usuario cambie su propio rol desde el
-- cliente (la política RLS "Perfil propio" permite UPDATE de su fila,
-- incluida la columna role → escalada a admin).
-- Permite cambios desde el SQL Editor (auth.uid() nulo) y service_role.
-- ------------------------------------------------------------------
create or replace function public.prevent_role_change() returns trigger
language plpgsql security definer as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and coalesce(auth.jwt()->>'role', '') <> 'service_role' then
    new.role := old.role;
  end if;
  return new;
end $$;

drop trigger if exists trg_prevent_role_change on public.user_profiles;
create trigger trg_prevent_role_change
  before update on public.user_profiles
  for each row execute function public.prevent_role_change();

-- Verificar (con sesión de usuario normal, el rol no debe cambiar):
-- update public.user_profiles set role = 'admin' where id = auth.uid();
