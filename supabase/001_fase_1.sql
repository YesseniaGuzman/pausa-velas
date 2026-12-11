-- Pausa | Catálogo y pedidos de prueba
-- Ejecutar una sola vez en SQL Editor de un proyecto nuevo de Supabase.
-- Mantener pausa_private fuera de los esquemas expuestos en la Data API.
-- Las tarifas y el inventario iniciales son ilustrativos. Ninguna operación cobra dinero.

begin;

create schema pausa_private;
revoke all on schema pausa_private from public, anon, authenticated, service_role;
grant usage on schema pausa_private to anon, authenticated;

create table pausa_private.staff (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.products (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null check (length(trim(description)) between 1 and 1800),
  fragrance text not null check (length(trim(fragrance)) between 1 and 160),
  wax text not null check (length(trim(wax)) between 1 and 160),
  price_cents integer not null check (price_cents between 100 and 999999),
  stock integer not null check (stock >= 0),
  image_url text check (
    image_url is null or (
      length(image_url) between 1 and 1500
      and image_url ~ '^(https://[^[:space:]]+|/assets/[^[:space:]]+)$'
    )
  ),
  active boolean not null default true
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  request_id uuid not null,
  request_payload jsonb not null,
  status text not null default 'test_ordered' check (
    status in ('test_ordered', 'test_preparing', 'test_ready', 'test_delivered', 'test_cancelled')
  ),
  currency text not null default 'USD' check (currency = 'USD'),
  subtotal_cents integer not null check (subtotal_cents > 0),
  shipping_cents integer not null check (shipping_cents >= 0),
  total_cents integer generated always as (subtotal_cents + shipping_cents) stored,
  delivery_method text not null check (delivery_method in ('scheduled', 'uber')),
  delivery_zone text,
  available_from timestamptz not null,
  created_at timestamptz not null default now(),
  status_updated_at timestamptz not null default now(),
  unique (user_id, request_id),
  check (
    (delivery_method = 'scheduled' and delivery_zone is not null
      and delivery_zone in ('santa-tecla', 'antiguo-cuscatlan', 'santa-elena', 'escalon'))
    or (delivery_method = 'uber' and delivery_zone is null)
  )
);

create table public.order_items (
  order_id uuid not null references public.orders(id) on delete cascade,
  position integer not null check (position between 1 and 12),
  product_slug text references public.products(slug) on delete restrict,
  name text not null,
  quantity integer not null check (quantity between 1 and 12),
  unit_price_cents integer not null check (unit_price_cents between 100 and 999999),
  custom jsonb,
  primary key (order_id, position),
  check ((product_slug is not null and custom is null) or (product_slug is null and custom is not null))
);

create index order_items_product_slug_idx on public.order_items(product_slug) where product_slug is not null;
create index orders_user_created_at_idx on public.orders(user_id, created_at desc);

create table public.newsletter_subscribers (
  email text primary key,
  consented_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);

revoke all on table pausa_private.staff from public, anon, authenticated, service_role;
revoke all on table public.products, public.orders, public.order_items, public.newsletter_subscribers
  from public, anon, authenticated, service_role;

alter table pausa_private.staff enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.newsletter_subscribers enable row level security;

create function pausa_private.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from pausa_private.staff as staff
    join auth.users as account on account.id = staff.user_id
    where staff.user_id = (select auth.uid())
      and account.email_confirmed_at is not null
  );
$$;

revoke all on function pausa_private.is_staff() from public, anon, authenticated, service_role;
grant execute on function pausa_private.is_staff() to authenticated;

grant select on public.products to anon, authenticated;
grant insert (slug, name, description, fragrance, wax, price_cents, stock, image_url, active)
  on public.products to authenticated;
grant update (name, description, fragrance, wax, price_cents, stock, image_url, active)
  on public.products to authenticated;
grant select on public.orders, public.order_items, public.newsletter_subscribers to authenticated;

create policy products_read_catalog on public.products for select to anon, authenticated
  using (active);
create policy products_read_admin on public.products for select to authenticated
  using ((select pausa_private.is_staff()));
create policy products_create_admin on public.products for insert to authenticated
  with check ((select pausa_private.is_staff()));
create policy products_edit_admin on public.products for update to authenticated
  using ((select pausa_private.is_staff()))
  with check ((select pausa_private.is_staff()));

create policy orders_read_owner_or_admin on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select pausa_private.is_staff()));
create policy order_items_read_visible_order on public.order_items for select to authenticated
  using (exists (select 1 from public.orders where orders.id = order_items.order_id));
create policy subscribers_read_admin on public.newsletter_subscribers for select to authenticated
  using ((select pausa_private.is_staff()));

insert into public.products (slug, name, description, fragrance, wax, price_cents, stock)
values
  ('stillness', 'Stillness', 'Lavanda suave para acompañar una pausa al final del día.', 'Lavanda', 'Cera de soya', 2400, 32),
  ('grounded', 'Grounded', 'Sándalo de fondo amaderado para un ritual sencillo al volver a casa.', 'Sándalo', 'Cera de coco', 2800, 18),
  ('soft-moments', 'Soft Moments', 'Vainilla y ámbar para las tardes de lectura y luz tenue.', 'Vainilla y ámbar', 'Cera de soya', 2600, 4),
  ('renewal', 'Renewal', 'Bergamota y eucalipto para acompañar los primeros momentos de la mañana.', 'Bergamota y eucalipto', 'Cera de coco', 2900, 71);

create function pausa_private.subscribe_newsletter(p_email text, p_consent boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  normalized_email text := lower(trim(p_email));
begin
  if p_consent is not true then
    raise exception 'La suscripción requiere tu consentimiento.' using errcode = '22023';
  end if;

  if normalized_email is null or length(normalized_email) > 254
    or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Escribe un correo válido.' using errcode = '22023';
  end if;

  -- Se registra la solicitud. El proveedor de boletines confirma el correo antes de enviar.
  insert into public.newsletter_subscribers (email) values (normalized_email)
  on conflict (email) do nothing;
end;
$$;

create function pausa_private.place_test_order(
  p_request_id uuid,
  p_items jsonb,
  p_delivery_method text,
  p_delivery_zone text,
  p_newsletter_opt_in boolean
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  customer_id uuid := auth.uid();
  customer_email text;
  saved_order public.orders%rowtype;
  payload jsonb;
  item jsonb;
  config jsonb;
  line_items jsonb := '[]'::jsonb;
  requested_product record;
  product public.products%rowtype;
  quantity integer;
  unit_count integer := 0;
  unit_price integer;
  item_name text;
  product_slug text;
  has_custom boolean := false;
  subtotal integer := 0;
  shipping integer;
begin
  select account.email into customer_email
  from auth.users as account
  where account.id = customer_id and account.email_confirmed_at is not null;

  if customer_email is null then
    raise exception 'Accede con una cuenta cuyo correo esté verificado.' using errcode = '42501';
  end if;

  if p_request_id is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'El pedido requiere una referencia y una lista de productos.' using errcode = '22023';
  end if;

  if jsonb_array_length(p_items) not between 1 and 12 or pg_column_size(p_items) > 16000 then
    raise exception 'El pedido de prueba admite entre 1 y 12 unidades.' using errcode = '22023';
  end if;

  if p_delivery_method is null or p_delivery_method not in ('scheduled', 'uber') then
    raise exception 'Selecciona un método de entrega.' using errcode = '22023';
  end if;

  if p_delivery_method = 'scheduled' and (
    p_delivery_zone is null or p_delivery_zone not in ('santa-tecla', 'antiguo-cuscatlan', 'santa-elena', 'escalon')
  ) then
    raise exception 'Selecciona una zona habilitada para la entrega programada.' using errcode = '22023';
  end if;

  if p_delivery_method = 'uber' and p_delivery_zone is not null then
    raise exception 'La zona programada solo aplica a la entrega programada.' using errcode = '22023';
  end if;

  payload := jsonb_build_object('items', p_items, 'delivery_method', p_delivery_method,
    'delivery_zone', p_delivery_zone, 'newsletter_opt_in', coalesce(p_newsletter_opt_in, false));
  perform pg_advisory_xact_lock(hashtextextended('pausa:' || customer_id::text || ':' || p_request_id::text, 0));

  select * into saved_order from public.orders
  where user_id = customer_id and request_id = p_request_id;

  if found then
    if saved_order.request_payload is distinct from payload then
      raise exception 'La referencia ya pertenece a otro pedido de prueba.' using errcode = '22023';
    end if;
    return to_jsonb(saved_order) - 'request_payload' - 'request_id' - 'user_id';
  end if;

  for item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(item) is distinct from 'object'
      or jsonb_typeof(item->'quantity') is distinct from 'number'
      or item->>'quantity' !~ '^([1-9]|1[0-2])$'
      or ((item ? 'product_slug') = (item ? 'custom'))
      or (item - 'product_slug' - 'custom' - 'quantity') <> '{}'::jsonb then
      raise exception 'Cada línea requiere una vela y una cantidad de 1 a 12.' using errcode = '22023';
    end if;

    unit_count := unit_count + (item->>'quantity')::integer;
    if unit_count > 12 then
      raise exception 'El pedido de prueba admite hasta 12 unidades.' using errcode = '22023';
    end if;

    if item ? 'product_slug' then
      if jsonb_typeof(item->'product_slug') is distinct from 'string'
        or length(item->>'product_slug') > 80
        or item->>'product_slug' !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
        raise exception 'La vela seleccionada no está disponible.' using errcode = '22023';
      end if;
    else
      config := item->'custom';
      if jsonb_typeof(config) is distinct from 'object'
        or (config - 'wax' - 'fragrance' - 'vessel') <> '{}'::jsonb
        or coalesce(config->>'wax', '') not in ('beeswax', 'coconut', 'soy')
        or coalesce(config->>'fragrance', '') not in (
          'lavender', 'sandalwood', 'vanilla', 'bergamot', 'amber', 'fig',
          'jasmine', 'eucalyptus', 'rose-oud', 'white-tea'
        )
        or coalesce(config->>'vessel', '') not in ('ceramic', 'amber-glass', 'white-marble', 'black-gold-glass') then
        raise exception 'Elige una cera, una fragancia y un recipiente disponibles.' using errcode = '22023';
      end if;
      has_custom := true;
    end if;
  end loop;

  -- Reservar existencias en un orden fijo y sumar las líneas duplicadas.
  for requested_product in
    select value->>'product_slug' as slug, sum((value->>'quantity')::integer)::integer as units
    from jsonb_array_elements(p_items)
    where value ? 'product_slug'
    group by value->>'product_slug'
    order by value->>'product_slug'
  loop
    update public.products
    set stock = stock - requested_product.units
    where slug = requested_product.slug and active and stock >= requested_product.units;

    if not found then
      raise exception 'Una vela seleccionada cambió de disponibilidad. Revisa el carrito.' using errcode = '22023';
    end if;
  end loop;

  for item in select value from jsonb_array_elements(p_items) loop
    product_slug := item->>'product_slug';
    config := item->'custom';
    quantity := (item->>'quantity')::integer;

    if product_slug is not null then
      select * into strict product from public.products where slug = product_slug;
      unit_price := product.price_cents;
      item_name := product.name;
    else
      unit_price := 3200
        + case config->>'wax' when 'beeswax' then 300 when 'coconut' then 100 else 0 end
        + case config->>'vessel' when 'amber-glass' then 200 when 'white-marble' then 800
          when 'black-gold-glass' then 500 else 0 end;
      item_name := 'Vela personalizada';
    end if;

    subtotal := subtotal + (unit_price * quantity);
    line_items := line_items || jsonb_build_array(jsonb_build_object('product_slug', product_slug,
      'name', item_name, 'quantity', quantity, 'unit_price_cents', unit_price, 'custom', config));
  end loop;

  -- Uber se cotiza y paga aparte. Los plazos son estimaciones; aquí no se reserva una cita.
  shipping := case when p_delivery_method = 'scheduled' then 450 else 0 end;

  insert into public.orders (user_id, request_id, request_payload, subtotal_cents,
    shipping_cents, delivery_method, delivery_zone, available_from)
  values (customer_id, p_request_id, payload, subtotal, shipping, p_delivery_method,
    p_delivery_zone, now() + case when has_custom then interval '7 days' else interval '0 days' end)
  returning * into saved_order;

  insert into public.order_items (order_id, position, product_slug, name, quantity, unit_price_cents, custom)
  select saved_order.id, ordinality::integer, value->>'product_slug', value->>'name',
    (value->>'quantity')::integer, (value->>'unit_price_cents')::integer, nullif(value->'custom', 'null'::jsonb)
  from jsonb_array_elements(line_items) with ordinality;

  if p_newsletter_opt_in is true then
    perform pausa_private.subscribe_newsletter(customer_email, true);
  end if;

  return to_jsonb(saved_order) - 'request_payload' - 'request_id' - 'user_id';
end;
$$;

create function pausa_private.set_test_order_status(p_order_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved_order public.orders%rowtype;
  returned_product record;
begin
  if not pausa_private.is_staff() then
    raise exception 'Se necesita acceso administrativo.' using errcode = '42501';
  end if;

  select * into saved_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pedido de prueba no encontrado.' using errcode = '22023';
  end if;

  if saved_order.status = p_status then
    return to_jsonb(saved_order) - 'request_payload' - 'request_id' - 'user_id';
  end if;

  if p_status is null or not (
    (saved_order.status = 'test_ordered' and p_status in ('test_preparing', 'test_cancelled'))
    or (saved_order.status = 'test_preparing' and p_status in ('test_ready', 'test_cancelled'))
    or (saved_order.status = 'test_ready' and p_status in ('test_delivered', 'test_cancelled'))
  ) then
    raise exception 'Ese cambio de estado no está permitido.' using errcode = '22023';
  end if;

  if p_status = 'test_cancelled' then
    for returned_product in
      select product_slug as slug, sum(quantity)::integer as units
      from public.order_items where order_id = p_order_id and product_slug is not null
      group by product_slug
      order by product_slug
    loop
      update public.products set stock = stock + returned_product.units where slug = returned_product.slug;
    end loop;
  end if;

  update public.orders set status = p_status, status_updated_at = now() where id = p_order_id
  returning * into saved_order;

  return to_jsonb(saved_order) - 'request_payload' - 'request_id' - 'user_id';
end;
$$;

-- La Data API invoca funciones de entrada con privilegios del solicitante.
-- El código privilegiado y la tabla de administradores viven en el esquema privado.
create function public.pausa_is_staff() returns boolean
language sql stable security invoker set search_path = ''
as $$ select pausa_private.is_staff(); $$;

create function public.subscribe_newsletter(p_email text, p_consent boolean) returns void
language sql security invoker set search_path = ''
as $$ select pausa_private.subscribe_newsletter(p_email, p_consent); $$;

create function public.place_test_order(
  p_request_id uuid,
  p_items jsonb,
  p_delivery_method text,
  p_delivery_zone text default null,
  p_newsletter_opt_in boolean default false
) returns jsonb
language sql security invoker set search_path = ''
as $$ select pausa_private.place_test_order(p_request_id, p_items, p_delivery_method, p_delivery_zone, p_newsletter_opt_in); $$;

create function public.set_test_order_status(p_order_id uuid, p_status text) returns jsonb
language sql security invoker set search_path = ''
as $$ select pausa_private.set_test_order_status(p_order_id, p_status); $$;

revoke all on function
  pausa_private.subscribe_newsletter(text, boolean), pausa_private.place_test_order(uuid, jsonb, text, text, boolean),
  pausa_private.set_test_order_status(uuid, text), public.pausa_is_staff(), public.subscribe_newsletter(text, boolean),
  public.place_test_order(uuid, jsonb, text, text, boolean), public.set_test_order_status(uuid, text)
from public, anon, authenticated, service_role;

grant execute on function pausa_private.subscribe_newsletter(text, boolean), public.subscribe_newsletter(text, boolean)
to anon, authenticated;
grant execute on function
  pausa_private.place_test_order(uuid, jsonb, text, text, boolean), pausa_private.set_test_order_status(uuid, text),
  public.pausa_is_staff(), public.place_test_order(uuid, jsonb, text, text, boolean), public.set_test_order_status(uuid, text)
to authenticated;

notify pgrst, 'reload schema';
commit;
