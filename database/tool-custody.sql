-- Additive module. No changes to existing equipment, inventory or profiles.
create schema if not exists tool_store;
revoke all on schema tool_store from public, anon, authenticated;
grant usage on schema tool_store to authenticated;
create table tool_store.members (user_id uuid primary key references auth.users(id), access text not null check(access in ('facilities','supervisor','viewer')));
-- Protected role snapshot: existing profiles policies permit user edits, so never use them for authorization here.
insert into tool_store.members select id,case when rol in ('admin','supervisor') then 'facilities' when rol='supervisor_zona' then 'supervisor' else 'viewer' end from public.profiles where activo is true and rol in ('admin','supervisor','supervisor_zona','gerencia');
create table tool_store.types(id uuid primary key default gen_random_uuid(), name text unique not null check(length(trim(name)) between 1 and 100));
insert into tool_store.types(name) values ('Taladro inalámbrico'),('Rotomartillo'),('Atornillador de impacto'),('Esmeril 4½ pulgadas'),('Sierra circular'),('Sierra de inglete'),('Lijadora'),('Batería'),('Cargador');
create table tool_store.assets(id uuid primary key default gen_random_uuid(), code text unique not null, type_id uuid not null references tool_store.types, brand text not null default '', model text not null default '', serial text not null default '', condition text not null default 'Operativa', status text not null default 'Disponible' check(status in ('Disponible','Reservada','Prestada','Reparación','Baja')), location text not null default 'Resguardo Facilities');
create table tool_store.carts(id uuid primary key default gen_random_uuid(), code text unique not null, description text not null default '');
create table tool_store.requests(id uuid primary key default gen_random_uuid(), folio bigint generated always as identity unique, owner_id uuid not null references auth.users, area text not null, needed date not null, due date not null, purpose text not null, status text not null default 'Solicitado', cart_id uuid references tool_store.carts, receiver text, receipt text, created_at timestamptz not null default now());
create table tool_store.lines(id uuid primary key default gen_random_uuid(), request_id uuid not null references tool_store.requests, type_id uuid not null references tool_store.types, qty integer not null check(qty between 1 and 100), unique(request_id,type_id));
create table tool_store.allocations(id uuid primary key default gen_random_uuid(), request_id uuid not null references tool_store.requests, asset_id uuid not null references tool_store.assets, active boolean not null default true, returned_at timestamptz, return_condition text);
create unique index one_active_tool_assignment on tool_store.allocations(asset_id) where active;
create unique index one_active_cart on tool_store.requests(cart_id) where status in ('En preparación','Listo','Entregado');
create table tool_store.events(id bigint generated always as identity primary key, request_id uuid references tool_store.requests, actor uuid not null, action text not null, detail jsonb not null, created_at timestamptz not null default now());
alter table tool_store.members enable row level security;
alter table tool_store.types enable row level security;
alter table tool_store.assets enable row level security;
alter table tool_store.carts enable row level security;
alter table tool_store.requests enable row level security;
alter table tool_store.lines enable row level security;
alter table tool_store.allocations enable row level security;
alter table tool_store.events enable row level security;
revoke all on all tables in schema tool_store from public,anon,authenticated;
-- Only this checked, transactional service may mutate custody records.
create function tool_store.service(action text, payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); permission text; rid uuid; req tool_store.requests; item jsonb; aid uuid; asset_row tool_store.assets; n integer; requested integer; result jsonb;
begin
 select access into permission from tool_store.members where user_id=uid;
 if uid is null or permission is null then raise exception 'Sin acceso al módulo de herramientas'; end if;
 if action='read' then
  return jsonb_build_object('access',permission,'types',(select coalesce(jsonb_agg(t order by name),'[]') from tool_store.types t),
  'assets',(select coalesce(jsonb_agg(a order by code),'[]') from tool_store.assets a where permission in ('facilities','viewer')),
  'carts',(select coalesce(jsonb_agg(c order by code),'[]') from tool_store.carts c where permission in ('facilities','viewer')),
  'requests',(select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('owner_name',p.nombre,'cart_code',(select c.code from tool_store.carts c where c.id=r.cart_id)) order by r.created_at desc),'[]') from tool_store.requests r left join public.profiles p on p.id=r.owner_id where permission in ('facilities','viewer') or r.owner_id=uid),
  'lines',(select coalesce(jsonb_agg(l),'[]') from tool_store.lines l join tool_store.requests r on r.id=l.request_id where permission in ('facilities','viewer') or r.owner_id=uid),
  'allocations',(select coalesce(jsonb_agg(to_jsonb(x)||jsonb_build_object('code',a.code,'brand',a.brand,'model',a.model,'serial',a.serial,'type_id',a.type_id)),'[]') from tool_store.allocations x join tool_store.requests r on r.id=x.request_id join tool_store.assets a on a.id=x.asset_id where permission in ('facilities','viewer') or r.owner_id=uid),
  'events',(select coalesce(jsonb_agg(e order by e.created_at desc),'[]') from tool_store.events e join tool_store.requests r on r.id=e.request_id where permission in ('facilities','viewer') or r.owner_id=uid));
 end if;
 if permission='viewer' then raise exception 'Acceso de consulta'; end if;
 -- Serialize short mutations to prevent conflicting assignments and duplicate quantities.
 perform pg_advisory_xact_lock(817642);
 if action='request' then
  if length(trim(coalesce(payload->>'area','')))=0 or length(trim(coalesce(payload->>'purpose','')))=0 or (payload->>'due')::date < (payload->>'needed')::date then raise exception 'Completa área, trabajo y fechas válidas'; end if;
  if jsonb_typeof(payload->'lines') is distinct from 'array' then raise exception 'Agrega herramientas al vale'; end if;
  if coalesce(jsonb_array_length(payload->'lines'),0) not between 1 and 100 then raise exception 'Agrega herramientas al vale'; end if;
  insert into tool_store.requests(owner_id,area,needed,due,purpose) values(uid,trim(payload->>'area'),(payload->>'needed')::date,(payload->>'due')::date,trim(payload->>'purpose')) returning id into rid;
  for item in select value from jsonb_array_elements(payload->'lines') loop
   -- Una línea puede traer type_id (tipo existente) o name (herramienta que no está en la lista: se crea el tipo).
   if nullif(item->>'type_id','') is null and length(trim(coalesce(item->>'name',''))) between 1 and 100 then
    select id into aid from tool_store.types where lower(name)=lower(trim(item->>'name')) limit 1;
    if aid is null then insert into tool_store.types(name) values(trim(item->>'name')) returning id into aid; end if;
   else aid:=(item->>'type_id')::uuid; end if;
   insert into tool_store.lines(request_id,type_id,qty) values(rid,aid,(item->>'qty')::integer)
    on conflict(request_id,type_id) do update set qty=least(100,tool_store.lines.qty+excluded.qty);
  end loop;
 elsif action='cancel' then
  rid:=(payload->>'request_id')::uuid;
  select * into strict req from tool_store.requests where id=rid for update;
  if permission<>'facilities' and req.owner_id<>uid then raise exception 'Vale ajeno'; end if;
  if req.status not in ('Solicitado','En preparación','Listo','Pendiente por faltantes') then raise exception 'No se puede cancelar'; end if;
  update tool_store.assets set status='Disponible',location='Resguardo Facilities' where id in(select asset_id from tool_store.allocations where request_id=rid and active);
  update tool_store.allocations set active=false where request_id=rid and active;
  update tool_store.requests set status='Cancelado',cart_id=null where id=rid;
 else
  if permission<>'facilities' then raise exception 'Solo Facilities puede administrar herramientas'; end if;
  if action='asset' then
   if length(trim(coalesce(payload->>'code','')))=0 then raise exception 'Identificador requerido'; end if;
   insert into tool_store.assets(code,type_id,brand,model,serial) values(trim(payload->>'code'),(payload->>'type_id')::uuid,coalesce(payload->>'brand',''),coalesce(payload->>'model',''),coalesce(payload->>'serial',''));
  elsif action='type' then insert into tool_store.types(name) values(trim(payload->>'name'));
  elsif action='cart' then
   if length(trim(coalesce(payload->>'code','')))=0 then raise exception 'Identificador requerido'; end if;
   insert into tool_store.carts(code,description) values(trim(payload->>'code'),coalesce(payload->>'description',''));
  elsif action='asset_status' then
   aid:=(payload->>'asset_id')::uuid;
   select * into strict asset_row from tool_store.assets where id=aid for update;
   if asset_row.status in ('Prestada','Reservada') or payload->>'status' not in ('Disponible','Reparación','Baja') or length(trim(coalesce(payload->>'condition','')))=0 then raise exception 'Estado o condición no válidos'; end if;
   update tool_store.assets set status=payload->>'status',condition=payload->>'condition',location='Resguardo Facilities' where id=aid;
  else
   rid:=(payload->>'request_id')::uuid;
   select * into strict req from tool_store.requests where id=rid for update;
   if action='prepare' then
    if nullif(payload->>'cart_id','') is null then raise exception 'Selecciona un carrito'; end if;
    if req.status not in ('Solicitado','Pendiente por faltantes','En preparación') then raise exception 'El vale no admite preparación'; end if;
    update tool_store.requests set status='En preparación',cart_id=(payload->>'cart_id')::uuid where id=rid;
   elsif action='assign' then
    if req.status<>'En preparación' or req.cart_id is null then raise exception 'Selecciona un carrito primero'; end if;
    aid:=(payload->>'asset_id')::uuid;
    select * into strict asset_row from tool_store.assets where id=aid for update;
    if asset_row.status<>'Disponible' then raise exception 'La herramienta ya no está disponible'; end if;
    select qty into requested from tool_store.lines where request_id=rid and type_id=asset_row.type_id;
    select count(*) into n from tool_store.allocations x join tool_store.assets b on b.id=x.asset_id where x.request_id=rid and x.active and b.type_id=asset_row.type_id;
    if requested is null or n>=requested then raise exception 'Tipo no solicitado o cantidad completa'; end if;
    insert into tool_store.allocations(request_id,asset_id) values(rid,aid);
    update tool_store.assets set status='Reservada',location='Preparación Facilities' where id=aid;
   elsif action='unassign' then
    if req.status<>'En preparación' then raise exception 'Solo durante preparación'; end if;
    aid:=(payload->>'asset_id')::uuid;
    update tool_store.allocations set active=false where request_id=rid and asset_id=aid and active;
    if not found then raise exception 'Asignación no encontrada'; end if;
    update tool_store.assets set status='Disponible',location='Resguardo Facilities' where id=aid;
   elsif action in ('ready','shortage') then
    if req.status not in ('Solicitado','En preparación','Pendiente por faltantes') then raise exception 'Estado no válido'; end if;
    if action='ready' and (req.cart_id is null or exists(select 1 from tool_store.lines l where request_id=rid and qty<>(select count(*) from tool_store.allocations x join tool_store.assets a on a.id=x.asset_id where x.request_id=rid and x.active and a.type_id=l.type_id))) then raise exception 'Faltan herramientas o carrito'; end if;
    if action='shortage' and exists(select 1 from tool_store.allocations where request_id=rid and active) then raise exception 'Retira las reservas antes de marcar faltantes'; end if;
    update tool_store.requests set status=case action when 'ready' then 'Listo' else 'Pendiente por faltantes' end,cart_id=case action when 'shortage' then null else cart_id end where id=rid;
   elsif action='deliver' then
    if req.status<>'Listo' or length(trim(coalesce(payload->>'receiver','')))=0 or length(trim(coalesce(payload->>'receipt','')))=0 then raise exception 'Requiere vale listo, receptor y acuse'; end if;
    update tool_store.requests set status='Entregado',receiver=trim(payload->>'receiver'),receipt=trim(payload->>'receipt') where id=rid;
    update tool_store.assets set status='Prestada',location=req.area where id in(select asset_id from tool_store.allocations where request_id=rid and active);
   elsif action='return' then
    if req.status<>'Entregado' or payload->>'condition' not in ('Operativa','Dañada') then raise exception 'Devolución no válida'; end if;
    aid:=(payload->>'asset_id')::uuid;
    update tool_store.allocations set active=false,returned_at=now(),return_condition=payload->>'condition' where request_id=rid and asset_id=aid and active;
    if not found then raise exception 'Herramienta no pendiente de devolución'; end if;
    update tool_store.assets set status=case payload->>'condition' when 'Operativa' then 'Disponible' else 'Reparación' end,condition=payload->>'condition',location='Resguardo Facilities' where id=aid;
    if not exists(select 1 from tool_store.allocations where request_id=rid and active) then update tool_store.requests set status='Devuelto' where id=rid; end if;
   elsif action='note' then
    if length(trim(coalesce(payload->>'note','')))=0 then raise exception 'Escribe una observación'; end if;
   else raise exception 'Operación desconocida'; end if;
  end if;
 end if;
 insert into tool_store.events(request_id,actor,action,detail) values(rid,uid,action,payload);
 return jsonb_build_object('ok',true,'request_id',rid);
end $$;
revoke all on function tool_store.service(text,jsonb) from public,anon;
grant execute on function tool_store.service(text,jsonb) to authenticated;
create function public.tool_custody(action text,payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$ select tool_store.service(action,payload); $$;
revoke all on function public.tool_custody(text,jsonb) from public,anon;
grant execute on function public.tool_custody(text,jsonb) to authenticated;
