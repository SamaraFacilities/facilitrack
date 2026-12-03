-- Espejo del diseño de Facilities: folio, planta, departamento, espera, historial, comentarios y materiales.
-- Corre en el SQL Editor, DESPUÉS de database/access-and-tpm.sql.
-- Si se corre otra vez, no debería romper nada. No lo corre la app.

do $$ begin
  if to_regprocedure('public.puede_ver_ot(bigint,uuid,uuid)') is null
     or to_regprocedure('public.puede_escribir_ot(bigint,uuid,uuid)') is null then
    raise exception 'Primero corre database/access-and-tpm.sql y después este archivo.';
  end if;
end $$;

alter table public.ordenes_trabajo add column if not exists folio text;
alter table public.ordenes_trabajo add column if not exists departamento text;
alter table public.ordenes_trabajo add column if not exists planta text;

create unique index if not exists ordenes_folio_uk on public.ordenes_trabajo (folio);

create table if not exists public.ot_folio_seq (
  periodo text primary key,
  ultimo integer not null default 0
);

create or replace function public.ot_folio_periodo(ts timestamptz)
returns text
language sql
immutable
as $$
  select to_char(coalesce(ts, now()) at time zone 'America/Tijuana', 'YY')
    || 'Q'
    || extract(quarter from coalesce(ts, now()) at time zone 'America/Tijuana')::int::text
$$;

create or replace function public.ot_tomar_folio(ts timestamptz)
returns text
language plpgsql
as $$
declare per text; n integer;
begin
  per := public.ot_folio_periodo(ts);
  insert into public.ot_folio_seq (periodo, ultimo) values (per, 1)
    on conflict (periodo) do update set ultimo = public.ot_folio_seq.ultimo + 1
    returning ultimo into n;
  return 'OT-' || per || '-' || lpad(n::text, 4, '0');
end;
$$;

create or replace function public.ot_asignar_folio()
returns trigger
language plpgsql
as $$
begin
  if new.folio is null or btrim(new.folio) = '' then
    new.folio := public.ot_tomar_folio(coalesce(new.fecha_creacion, now()));
  end if;
  if new.estado = 'Bloqueada' then
    new.estado := 'En espera';
  end if;
  return new;
end;
$$;

drop trigger if exists ot_folio_bi on public.ordenes_trabajo;
create trigger ot_folio_bi
  before insert on public.ordenes_trabajo
  for each row execute function public.ot_asignar_folio();

-- Folio para las órdenes que ya existen, en el orden en que se crearon.
do $$
declare r record;
begin
  for r in
    select id, coalesce(fecha_creacion, now()) as fc
    from public.ordenes_trabajo
    where folio is null or btrim(folio) = ''
    order by fecha_creacion nulls last, id
  loop
    update public.ordenes_trabajo
      set folio = public.ot_tomar_folio(r.fc)
      where id = r.id;
  end loop;
end $$;

insert into public.ot_folio_seq (periodo, ultimo)
select substring(folio from 4 for 4), max(substring(folio from 9)::int)
from public.ordenes_trabajo
where folio ~ '^OT-[0-9]{2}Q[1-4]-[0-9]+$'
group by 1
on conflict (periodo) do update
  set ultimo = greatest(public.ot_folio_seq.ultimo, excluded.ultimo);

update public.ordenes_trabajo set estado = 'En espera' where estado = 'Bloqueada';

create table if not exists public.ot_eventos (
  id bigint generated always as identity primary key,
  ot_id bigint not null references public.ordenes_trabajo(id) on delete cascade,
  tipo text not null,
  titulo text not null,
  detalle text,
  actor_id uuid,
  creado_en timestamptz not null default now()
);

create table if not exists public.ot_comentarios (
  id bigint generated always as identity primary key,
  ot_id bigint not null references public.ordenes_trabajo(id) on delete cascade,
  autor_id uuid,
  texto text not null,
  creado_en timestamptz not null default now()
);

create table if not exists public.ot_refacciones (
  id bigint generated always as identity primary key,
  ot_id bigint not null references public.ordenes_trabajo(id) on delete cascade,
  refaccion_id bigint,
  nombre text not null,
  cantidad numeric not null default 1,
  unidad text not null default 'Pieza',
  vale_folio text
);

create index if not exists ot_eventos_ot_idx on public.ot_eventos (ot_id, creado_en desc);
create index if not exists ot_comentarios_ot_idx on public.ot_comentarios (ot_id, creado_en);
create index if not exists ot_refacciones_ot_idx on public.ot_refacciones (ot_id);

create or replace function public.ot_log_cambio()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.ot_eventos (ot_id, tipo, titulo, actor_id)
    values (new.id, 'creada', 'Orden creada', new.creado_por);
    return new;
  end if;
  if new.tecnico_id is distinct from old.tecnico_id and new.tecnico_id is not null then
    insert into public.ot_eventos (ot_id, tipo, titulo, detalle, actor_id)
    values (new.id, 'asignada', 'Asignada a técnico', new.tecnico_nombre, auth.uid());
  end if;
  if new.estado is distinct from old.estado then
    if new.estado = 'En progreso' then
      insert into public.ot_eventos (ot_id, tipo, titulo, actor_id)
      values (new.id, 'iniciada', 'Orden iniciada', auth.uid());
    elsif new.estado = 'En espera' then
      insert into public.ot_eventos (ot_id, tipo, titulo, actor_id)
      values (new.id, 'espera', 'Puesta en espera', auth.uid());
    elsif new.estado = 'Completada' then
      insert into public.ot_eventos (ot_id, tipo, titulo, actor_id)
      values (new.id, 'completada', 'Orden completada', auth.uid());
    elsif new.estado = 'Cancelada' then
      insert into public.ot_eventos (ot_id, tipo, titulo, detalle, actor_id)
      values (new.id, 'cancelada', 'Orden cancelada', new.motivo_cancelacion, auth.uid());
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ot_log_aiu on public.ordenes_trabajo;
create trigger ot_log_aiu
  after insert or update on public.ordenes_trabajo
  for each row execute function public.ot_log_cambio();

create or replace function public.ot_log_comentario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.ot_eventos (ot_id, tipo, titulo, detalle, actor_id)
  values (new.ot_id, 'comentario', 'Comentario', new.texto, coalesce(new.autor_id, auth.uid()));
  return new;
end;
$$;

drop trigger if exists ot_comentario_ai on public.ot_comentarios;
create trigger ot_comentario_ai
  after insert on public.ot_comentarios
  for each row execute function public.ot_log_comentario();

alter table public.ot_eventos enable row level security;
alter table public.ot_comentarios enable row level security;
alter table public.ot_refacciones enable row level security;
alter table public.ot_folio_seq enable row level security;

grant select, insert on public.ot_eventos to authenticated;
grant select, insert on public.ot_comentarios to authenticated;
grant select, insert, update, delete on public.ot_refacciones to authenticated;
revoke all on public.ot_eventos from anon;
revoke all on public.ot_comentarios from anon;
revoke all on public.ot_refacciones from anon;
revoke all on public.ot_folio_seq from anon, authenticated;

drop policy if exists ot_eventos_select on public.ot_eventos;
drop policy if exists ot_eventos_insert on public.ot_eventos;
drop policy if exists ot_comentarios_select on public.ot_comentarios;
drop policy if exists ot_comentarios_insert on public.ot_comentarios;
drop policy if exists ot_refacciones_select on public.ot_refacciones;
drop policy if exists ot_refacciones_write on public.ot_refacciones;

create policy ot_eventos_select on public.ot_eventos
  for select to authenticated
  using (exists (
    select 1 from public.ordenes_trabajo o
    where o.id = ot_id
      and public.puede_ver_ot(o.equipo_id, o.tecnico_id, o.creado_por)
  ));

create policy ot_eventos_insert on public.ot_eventos
  for insert to authenticated
  with check (exists (
    select 1 from public.ordenes_trabajo o
    where o.id = ot_id
      and public.puede_escribir_ot(o.equipo_id, o.tecnico_id, o.creado_por)
  ));

create policy ot_comentarios_select on public.ot_comentarios
  for select to authenticated
  using (exists (
    select 1 from public.ordenes_trabajo o
    where o.id = ot_id
      and public.puede_ver_ot(o.equipo_id, o.tecnico_id, o.creado_por)
  ));

create policy ot_comentarios_insert on public.ot_comentarios
  for insert to authenticated
  with check (exists (
    select 1 from public.ordenes_trabajo o
    where o.id = ot_id
      and public.puede_escribir_ot(o.equipo_id, o.tecnico_id, o.creado_por)
  ));

create policy ot_refacciones_select on public.ot_refacciones
  for select to authenticated
  using (exists (
    select 1 from public.ordenes_trabajo o
    where o.id = ot_id
      and public.puede_ver_ot(o.equipo_id, o.tecnico_id, o.creado_por)
  ));

create policy ot_refacciones_write on public.ot_refacciones
  for all to authenticated
  using (exists (
    select 1 from public.ordenes_trabajo o
    where o.id = ot_id
      and public.puede_escribir_ot(o.equipo_id, o.tecnico_id, o.creado_por)
  ))
  with check (exists (
    select 1 from public.ordenes_trabajo o
    where o.id = ot_id
      and public.puede_escribir_ot(o.equipo_id, o.tecnico_id, o.creado_por)
  ));
