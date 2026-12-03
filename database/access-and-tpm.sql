-- Samara Facilities: acceso en el servidor, estado Cancelada y TPM.
-- Ejecutar UNA vez en el SQL Editor de Supabase (rol de servicio). No va en el cliente.
-- Reemplaza las políticas de las tablas de abajo. Las cuentas con profiles.activo = false
-- dejan de leer y escribir. El rol se lee de profiles, no de la interfaz.
-- Después de aplicarlo, display.html (anon, sin sesión) deja de ver órdenes hasta que
-- se use una sesión activa. La clave service_role sigue pudiendo operar desde el editor.

create or replace function public.profile_row(uid uuid)
returns public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = uid
$$;

create or replace function public.profile_activo(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(activo, true) from public.profiles where id = uid
$$;

create or replace function public.profile_rol(uid uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select rol from public.profiles where id = uid
$$;

create or replace function public.profile_zona(uid uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select zona from public.profiles where id = uid
$$;

revoke all on function public.profile_row(uuid) from public, anon;
revoke all on function public.profile_activo(uuid) from public, anon;
revoke all on function public.profile_rol(uuid) from public, anon;
revoke all on function public.profile_zona(uuid) from public, anon;
grant execute on function public.profile_activo(uuid) to authenticated;
grant execute on function public.profile_rol(uuid) to authenticated;
grant execute on function public.profile_zona(uuid) to authenticated;

alter table public.ordenes_trabajo add column if not exists motivo_cancelacion text;
alter table public.ordenes_trabajo add column if not exists cancelada_en timestamptz;
alter table public.ordenes_trabajo add column if not exists serie_id uuid;
alter table public.ordenes_trabajo add column if not exists frecuencia text;
alter table public.ordenes_trabajo add column if not exists fecha_fin_serie date;
alter table public.equipos add column if not exists grupo text;
alter table public.equipos add column if not exists color_grupo text;

create table if not exists public.pm_actividades (
  id bigint generated always as identity primary key,
  equipo_id bigint not null,
  nombre text not null,
  intervalo_horas numeric not null check (intervalo_horas > 0),
  horas_acumuladas numeric not null default 0,
  activa boolean not null default true
);

create or replace function public.puede_ver_ot(equipo bigint, tecnico uuid, creador uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare r text := public.profile_rol(auth.uid());
begin
  if auth.uid() is null or public.profile_activo(auth.uid()) is distinct from true then
    return false;
  end if;
  if r in ('admin','supervisor','gerencia') then return true; end if;
  if r = 'tecnico' then return tecnico = auth.uid() or tecnico is null; end if;
  if r = 'supervisor_zona' then
    return creador = auth.uid()
      or equipo in (select id from public.equipos e where e.area = public.profile_zona(auth.uid()));
  end if;
  if r in ('ingeniero','ehs') then return creador = auth.uid(); end if;
  return false;
end;
$$;

create or replace function public.puede_escribir_ot(equipo bigint, tecnico uuid, creador uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare r text := public.profile_rol(auth.uid());
begin
  if auth.uid() is null or public.profile_activo(auth.uid()) is distinct from true then
    return false;
  end if;
  if r in ('admin','supervisor') then return true; end if;
  if r = 'tecnico' then return tecnico = auth.uid() or tecnico is null; end if;
  if r = 'supervisor_zona' then
    return creador = auth.uid()
      or equipo in (select id from public.equipos e where e.area = public.profile_zona(auth.uid()));
  end if;
  if r in ('ingeniero','ehs') then return creador = auth.uid(); end if;
  return false;
end;
$$;

revoke all on function public.puede_ver_ot(bigint, uuid, uuid) from public, anon;
revoke all on function public.puede_escribir_ot(bigint, uuid, uuid) from public, anon;
grant execute on function public.puede_ver_ot(bigint, uuid, uuid) to authenticated;
grant execute on function public.puede_escribir_ot(bigint, uuid, uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nombre, email, username, rol, activo)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    new.email,
    split_part(coalesce(new.email, 'usuario'), '@', 1),
    'tecnico',
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Quita políticas anteriores de estas tablas (varias eran permisivas).
do $$
declare r record;
begin
  for r in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'ordenes_trabajo','equipos','profiles','refacciones','ordenes_compra',
        'equipo_refacciones','checklist_plantillas','respuestas_checklist',
        'bitacoras','bitacora_campos','bitacora_registros','proyectos',
        'proyecto_gastos','pendientes','pm_actividades','push_subscriptions'
      )
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.ordenes_trabajo enable row level security;
alter table public.equipos enable row level security;
alter table public.profiles enable row level security;
alter table public.refacciones enable row level security;
alter table public.ordenes_compra enable row level security;
alter table public.equipo_refacciones enable row level security;
alter table public.checklist_plantillas enable row level security;
alter table public.respuestas_checklist enable row level security;
alter table public.bitacoras enable row level security;
alter table public.bitacora_campos enable row level security;
alter table public.bitacora_registros enable row level security;
alter table public.proyectos enable row level security;
alter table public.proyecto_gastos enable row level security;
alter table public.pendientes enable row level security;
alter table public.pm_actividades enable row level security;
alter table public.push_subscriptions enable row level security;

grant select, insert, update, delete on public.ordenes_trabajo to authenticated;
grant select, insert, update, delete on public.equipos to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.refacciones to authenticated;
grant select, insert, update, delete on public.ordenes_compra to authenticated;
grant select, insert, update, delete on public.equipo_refacciones to authenticated;
grant select, insert, update, delete on public.checklist_plantillas to authenticated;
grant select, insert, update, delete on public.respuestas_checklist to authenticated;
grant select, insert, update, delete on public.bitacoras to authenticated;
grant select, insert, update, delete on public.bitacora_campos to authenticated;
grant select, insert, update, delete on public.bitacora_registros to authenticated;
grant select, insert, update, delete on public.proyectos to authenticated;
grant select, insert, update, delete on public.proyecto_gastos to authenticated;
grant select, insert, update, delete on public.pendientes to authenticated;
grant select, insert, update, delete on public.pm_actividades to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- anon no entra a estas tablas
revoke all on public.ordenes_trabajo from anon;
revoke all on public.equipos from anon;
revoke all on public.profiles from anon;
revoke all on public.refacciones from anon;
revoke all on public.ordenes_compra from anon;
revoke all on public.pm_actividades from anon;

create policy ot_select on public.ordenes_trabajo
  for select to authenticated
  using (public.puede_ver_ot(equipo_id, tecnico_id, creado_por));
create policy ot_insert on public.ordenes_trabajo
  for insert to authenticated
  with check (public.puede_escribir_ot(equipo_id, tecnico_id, creado_por));
create policy ot_update on public.ordenes_trabajo
  for update to authenticated
  using (public.puede_escribir_ot(equipo_id, tecnico_id, creado_por))
  with check (public.puede_escribir_ot(equipo_id, tecnico_id, creado_por));
create policy ot_delete on public.ordenes_trabajo
  for delete to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin');

create policy eq_select on public.equipos
  for select to authenticated
  using (public.profile_activo(auth.uid()));
create policy eq_write on public.equipos
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'));

create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.profile_activo(auth.uid()));
create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (
    (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin')
    or (id = auth.uid() and rol = 'tecnico' and activo is not true)
  );
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid() or (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin'))
  with check (
    (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin')
    or (
      id = auth.uid()
      and rol is not distinct from public.profile_rol(auth.uid())
      and coalesce(activo, true) is not distinct from public.profile_activo(auth.uid())
    )
  );
create policy profiles_delete on public.profiles
  for delete to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin');

create policy ref_select on public.refacciones
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy ref_write on public.refacciones
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'));

create policy oc_all on public.ordenes_compra
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin')
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin');

create policy eqr_select on public.equipo_refacciones
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy eqr_write on public.equipo_refacciones
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'));

create policy cl_select on public.checklist_plantillas
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy cl_write on public.checklist_plantillas
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin')
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) = 'admin');

create policy ra_select on public.respuestas_checklist
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy ra_insert on public.respuestas_checklist
  for insert to authenticated
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor','tecnico'));

create policy bt_select on public.bitacoras
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy bt_write on public.bitacoras
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor','tecnico','supervisor_zona'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor','tecnico','supervisor_zona'));

create policy bc_select on public.bitacora_campos
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy bc_write on public.bitacora_campos
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor','tecnico','supervisor_zona'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor','tecnico','supervisor_zona'));

create policy br_select on public.bitacora_registros
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy br_write on public.bitacora_registros
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor','tecnico','supervisor_zona','ingeniero'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor','tecnico','supervisor_zona','ingeniero'));

create policy py_all on public.proyectos
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'));
create policy pg_all on public.proyecto_gastos
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'));
create policy pe_all on public.pendientes
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'));

create policy pma_select on public.pm_actividades
  for select to authenticated using (public.profile_activo(auth.uid()));
create policy pma_write on public.pm_actividades
  for all to authenticated
  using (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'))
  with check (public.profile_activo(auth.uid()) and public.profile_rol(auth.uid()) in ('admin','supervisor'));

create policy push_own on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid() and public.profile_activo(auth.uid()))
  with check (user_id = auth.uid() and public.profile_activo(auth.uid()));
