-- ============================================================================
-- AMIGO SECRETO NAVIDEÑO (Múltiples Listas Privadas + Perfil Administrador)
-- Esquema completo para Supabase con RLS, bcrypt y Protocolo de Emergencia
-- ============================================================================
-- 1. Las familias NO pueden ver ni descubrir que existen otras listas.
-- 2. El Perfil Administrador gestiona todas las listas familiares.
-- 3. Por seguridad, NI SIQUIERA el administrador ve los emparejamientos del
--    sorteo en condiciones normales; solo puede activar el Protocolo de
--    Emergencia cuando exista un riesgo real para el evento (dejando registro
--    permanente en auditoría).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. TABLAS PRINCIPALES
-- ----------------------------------------------------------------------------

create table if not exists public.santa_admin_config (
  id int primary key check (id = 1),
  admin_name text not null default 'Administrador',
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.santa_lists (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  family_name text not null,
  description text not null default '',
  event_date date,
  budget_amount numeric(12, 2),
  budget_currency text not null default 'COP',
  prevent_same_household boolean not null default true,
  theme_color text not null default 'pine' check (theme_color in ('pine', 'cranberry', 'gold', 'midnight')),
  status text not null default 'open' check (status in ('open', 'drawn')),
  admin_pin text not null default 'MASTER',
  drawn_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.santa_participants (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.santa_lists(id) on delete cascade,
  full_name text not null,
  household text not null default '',
  contact text not null default '',
  access_token text not null unique,
  pin_code text not null,
  gift_profile jsonb not null default '{}'::jsonb,
  dessert_profile jsonb not null default '{}'::jsonb,
  has_revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (list_id, pin_code)
);

create table if not exists public.santa_exclusions (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.santa_lists(id) on delete cascade,
  giver_id uuid not null references public.santa_participants(id) on delete cascade,
  excluded_receiver_id uuid not null references public.santa_participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (list_id, giver_id, excluded_receiver_id),
  check (giver_id <> excluded_receiver_id)
);

create table if not exists public.santa_assignments (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.santa_lists(id) on delete cascade,
  giver_id uuid not null references public.santa_participants(id) on delete cascade,
  receiver_id uuid not null references public.santa_participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (list_id, giver_id),
  unique (list_id, receiver_id),
  check (giver_id <> receiver_id)
);

create table if not exists public.santa_emergency_audit (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.santa_lists(id) on delete cascade,
  admin_name text not null,
  reason text not null,
  scope text not null check (scope in ('single', 'all')),
  target_participant_name text,
  activated_at timestamptz not null default now()
);

create index if not exists idx_santa_participants_list on public.santa_participants(list_id);
create index if not exists idx_santa_exclusions_list on public.santa_exclusions(list_id);
create index if not exists idx_santa_assignments_list on public.santa_assignments(list_id);
create index if not exists idx_santa_emergency_audit_list on public.santa_emergency_audit(list_id);

-- 2. SEGURIDAD (ROW LEVEL SECURITY)
-- ----------------------------------------------------------------------------

alter table public.santa_admin_config enable row level security;
alter table public.santa_lists enable row level security;
alter table public.santa_participants enable row level security;
alter table public.santa_exclusions enable row level security;
alter table public.santa_assignments enable row level security;
alter table public.santa_emergency_audit enable row level security;

revoke all on public.santa_admin_config from anon, authenticated;
revoke all on public.santa_lists from anon, authenticated;
revoke all on public.santa_participants from anon, authenticated;
revoke all on public.santa_exclusions from anon, authenticated;
revoke all on public.santa_assignments from anon, authenticated;
revoke all on public.santa_emergency_audit from anon, authenticated;

-- Eliminar función pública antigua si existía (las familias NO deben ver otras listas)
drop function if exists public.get_all_santa_lists();

-- 3. UTILIDADES INTERNAS
-- ----------------------------------------------------------------------------

create or replace function public._verify_master_admin(p_password text)
returns public.santa_admin_config
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cfg public.santa_admin_config;
begin
  select * into v_cfg from public.santa_admin_config where id = 1;
  if not found then
    raise exception 'El perfil administrador aún no ha sido configurado.';
  end if;

  if crypt(coalesce(p_password, ''), v_cfg.password_hash) <> v_cfg.password_hash then
    raise exception 'Contraseña de administrador incorrecta.';
  end if;

  return v_cfg;
end;
$$;

create or replace function public._generate_slug(p_base text)
returns text
language plpgsql
set search_path = public, extensions
as $$
declare
  v_clean text;
  v_suffix text;
  v_candidate text;
begin
  v_clean := lower(regexp_replace(coalesce(p_base, 'navidad'), '[^a-zA-Z0-9]+', '-', 'g'));
  v_clean := trim(both '-' from v_clean);
  if length(v_clean) < 3 then
    v_clean := 'navidad';
  end if;
  v_clean := left(v_clean, 28);

  loop
    v_suffix := substr(encode(gen_random_bytes(3), 'hex'), 1, 4);
    v_candidate := v_clean || '-' || v_suffix;
    exit when not exists (select 1 from public.santa_lists where slug = v_candidate);
  end loop;

  return v_candidate;
end;
$$;

create or replace function public._generate_pin(p_prefix text default 'NOEL')
returns text
language plpgsql
set search_path = public, extensions
as $$
declare
  v_chars text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_result text := '';
  v_i int;
  v_idx int;
begin
  for v_i in 1..4 loop
    v_idx := 1 + floor(random() * length(v_chars))::int;
    v_result := v_result || substr(v_chars, v_idx, 1);
  end loop;
  return upper(p_prefix) || '-' || v_result;
end;
$$;

-- 4. AUTENTICACIÓN DEL PERFIL ADMINISTRADOR
-- ----------------------------------------------------------------------------

create or replace function public.admin_is_configured()
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (select 1 from public.santa_admin_config where id = 1);
$$;

create or replace function public.admin_setup_profile(
  p_admin_name text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if exists (select 1 from public.santa_admin_config where id = 1) then
    raise exception 'El perfil administrador ya fue configurado previamente.';
  end if;

  if length(trim(coalesce(p_password, ''))) < 6 then
    raise exception 'La contraseña de administrador debe tener al menos 6 caracteres.';
  end if;

  insert into public.santa_admin_config (id, admin_name, password_hash)
  values (
    1,
    coalesce(nullif(trim(p_admin_name), ''), 'Administrador'),
    crypt(p_password, gen_salt('bf'))
  );

  return jsonb_build_object(
    'ok', true,
    'admin_name', coalesce(nullif(trim(p_admin_name), ''), 'Administrador')
  );
end;
$$;

create or replace function public.admin_login(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cfg public.santa_admin_config;
begin
  v_cfg := public._verify_master_admin(p_password);
  return jsonb_build_object('ok', true, 'admin_name', v_cfg.admin_name);
end;
$$;

-- 5. FUNCIONES PRIVADAS PARA FAMILIAS (SOLO VEN SU PROPIA LISTA)
-- ----------------------------------------------------------------------------

create or replace function public.get_santa_list_public(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
  v_participants jsonb;
begin
  select * into v_list
  from public.santa_lists
  where lower(slug) = lower(trim(p_slug));

  if not found then
    raise exception 'No encontramos ninguna lista familiar con ese código.';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'full_name', p.full_name,
        'household', p.household,
        'has_revealed', p.has_revealed,
        'gift_completed', (jsonb_typeof(p.gift_profile) = 'object' and p.gift_profile <> '{}'::jsonb),
        'dessert_completed', (jsonb_typeof(p.dessert_profile) = 'object' and p.dessert_profile <> '{}'::jsonb),
        'created_at', p.created_at
      )
      order by p.created_at asc
    ),
    '[]'::jsonb
  )
  into v_participants
  from public.santa_participants p
  where p.list_id = v_list.id;

  return jsonb_build_object(
    'list', jsonb_build_object(
      'id', v_list.id,
      'slug', v_list.slug,
      'name', v_list.name,
      'family_name', v_list.family_name,
      'description', v_list.description,
      'event_date', v_list.event_date,
      'budget_amount', v_list.budget_amount,
      'budget_currency', v_list.budget_currency,
      'prevent_same_household', v_list.prevent_same_household,
      'theme_color', v_list.theme_color,
      'status', v_list.status,
      'drawn_at', v_list.drawn_at,
      'created_at', v_list.created_at,
      'participant_count', jsonb_array_length(v_participants)
    ),
    'participants', v_participants
  );
end;
$$;

drop function if exists public.register_participant(text, text, text, text, jsonb, jsonb);

create or replace function public.register_participant(
  p_slug text,
  p_full_name text,
  p_household text default '',
  p_contact text default '',
  p_gift_profile jsonb default '{}'::jsonb,
  p_dessert_profile jsonb default '{}'::jsonb,
  p_same_household_as_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
  v_pin text;
  v_token text;
  v_household text := trim(coalesce(p_household, ''));
  v_partner public.santa_participants;
  v_participant public.santa_participants;
begin
  select * into v_list
  from public.santa_lists
  where lower(slug) = lower(trim(p_slug));

  if not found then
    raise exception 'Lista familiar no encontrada.';
  end if;

  if v_list.status <> 'open' then
    raise exception 'Esta lista ya realizó el sorteo. Contacta al administrador si necesitas unirte.';
  end if;

  if trim(coalesce(p_full_name, '')) = '' then
    raise exception 'Debes ingresar tu nombre.';
  end if;

  -- Si seleccionó una persona ya registrada como pareja/hogar, sincronizar el mismo hogar
  if p_same_household_as_id is not null then
    select * into v_partner
    from public.santa_participants
    where id = p_same_household_as_id and list_id = v_list.id;

    if found then
      if trim(coalesce(v_partner.household, '')) <> '' then
        v_household := trim(v_partner.household);
      else
        if v_household = '' then
          v_household := 'Hogar de ' || v_partner.full_name;
        end if;
        update public.santa_participants
        set household = v_household, updated_at = now()
        where id = v_partner.id;
      end if;
    end if;
  end if;

  loop
    v_pin := public._generate_pin('NOEL');
    exit when not exists (
      select 1 from public.santa_participants where list_id = v_list.id and pin_code = v_pin
    );
  end loop;

  v_token := encode(gen_random_bytes(16), 'hex');

  insert into public.santa_participants (
    list_id, full_name, household, contact, access_token, pin_code,
    gift_profile, dessert_profile
  )
  values (
    v_list.id,
    trim(p_full_name),
    v_household,
    trim(coalesce(p_contact, '')),
    v_token,
    v_pin,
    coalesce(p_gift_profile, '{}'::jsonb),
    coalesce(p_dessert_profile, '{}'::jsonb)
  )
  returning * into v_participant;

  return jsonb_build_object(
    'id', v_participant.id,
    'slug', v_list.slug,
    'full_name', v_participant.full_name,
    'household', v_participant.household,
    'pin_code', v_participant.pin_code,
    'access_token', v_participant.access_token
  );
end;
$$;

create or replace function public.get_participant_by_access(
  p_slug text,
  p_access_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
  v_participant public.santa_participants;
  v_code text := trim(coalesce(p_access_code, ''));
begin
  select * into v_list
  from public.santa_lists
  where lower(slug) = lower(trim(p_slug));

  if not found then
    raise exception 'Lista familiar no encontrada.';
  end if;

  select * into v_participant
  from public.santa_participants
  where list_id = v_list.id
    and (access_token = v_code or upper(pin_code) = upper(v_code));

  if not found then
    raise exception 'Código PIN o enlace personal inválido para esta lista.';
  end if;

  return jsonb_build_object(
    'list', jsonb_build_object(
      'id', v_list.id,
      'slug', v_list.slug,
      'name', v_list.name,
      'family_name', v_list.family_name,
      'event_date', v_list.event_date,
      'budget_amount', v_list.budget_amount,
      'budget_currency', v_list.budget_currency,
      'theme_color', v_list.theme_color,
      'status', v_list.status,
      'drawn_at', v_list.drawn_at
    ),
    'participant', jsonb_build_object(
      'id', v_participant.id,
      'full_name', v_participant.full_name,
      'household', v_participant.household,
      'contact', v_participant.contact,
      'pin_code', v_participant.pin_code,
      'access_token', v_participant.access_token,
      'gift_profile', v_participant.gift_profile,
      'dessert_profile', v_participant.dessert_profile,
      'has_revealed', v_participant.has_revealed
    )
  );
end;
$$;

create or replace function public.update_participant_profile(
  p_slug text,
  p_access_code text,
  p_full_name text,
  p_household text default '',
  p_contact text default '',
  p_gift_profile jsonb default '{}'::jsonb,
  p_dessert_profile jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
  v_participant public.santa_participants;
  v_code text := trim(coalesce(p_access_code, ''));
begin
  select * into v_list
  from public.santa_lists
  where lower(slug) = lower(trim(p_slug));

  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  update public.santa_participants
  set
    full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
    household = trim(coalesce(p_household, '')),
    contact = trim(coalesce(p_contact, '')),
    gift_profile = coalesce(p_gift_profile, gift_profile),
    dessert_profile = coalesce(p_dessert_profile, dessert_profile),
    updated_at = now()
  where list_id = v_list.id
    and (access_token = v_code or upper(pin_code) = upper(v_code))
  returning * into v_participant;

  if not found then
    raise exception 'Código PIN o enlace inválido.';
  end if;

  return jsonb_build_object(
    'id', v_participant.id,
    'full_name', v_participant.full_name,
    'household', v_participant.household,
    'contact', v_participant.contact,
    'pin_code', v_participant.pin_code,
    'access_token', v_participant.access_token,
    'gift_profile', v_participant.gift_profile,
    'dessert_profile', v_participant.dessert_profile
  );
end;
$$;

create or replace function public.reveal_secret_santa(
  p_slug text,
  p_access_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
  v_giver public.santa_participants;
  v_receiver public.santa_participants;
  v_code text := trim(coalesce(p_access_code, ''));
begin
  select * into v_list
  from public.santa_lists
  where lower(slug) = lower(trim(p_slug));

  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  select * into v_giver
  from public.santa_participants
  where list_id = v_list.id
    and (access_token = v_code or upper(pin_code) = upper(v_code));

  if not found then
    raise exception 'Código PIN o enlace personal incorrecto.';
  end if;

  if v_list.status <> 'drawn' then
    return jsonb_build_object(
      'drawn', false,
      'giver', jsonb_build_object(
        'id', v_giver.id,
        'full_name', v_giver.full_name,
        'pin_code', v_giver.pin_code,
        'access_token', v_giver.access_token
      ),
      'receiver', null
    );
  end if;

  select r.* into v_receiver
  from public.santa_assignments a
  join public.santa_participants r on r.id = a.receiver_id
  where a.list_id = v_list.id and a.giver_id = v_giver.id;

  if not found then
    raise exception 'No tienes asignación en este sorteo.';
  end if;

  update public.santa_participants
  set has_revealed = true
  where id = v_giver.id;

  return jsonb_build_object(
    'drawn', true,
    'list', jsonb_build_object(
      'slug', v_list.slug,
      'name', v_list.name,
      'family_name', v_list.family_name,
      'event_date', v_list.event_date,
      'budget_amount', v_list.budget_amount,
      'budget_currency', v_list.budget_currency,
      'theme_color', v_list.theme_color
    ),
    'giver', jsonb_build_object(
      'id', v_giver.id,
      'full_name', v_giver.full_name,
      'pin_code', v_giver.pin_code,
      'access_token', v_giver.access_token
    ),
    'receiver', jsonb_build_object(
      'id', v_receiver.id,
      'full_name', v_receiver.full_name,
      'household', v_receiver.household,
      'gift_profile', v_receiver.gift_profile,
      'dessert_profile', v_receiver.dessert_profile
    )
  );
end;
$$;

-- 6. PANEL DEL PERFIL ADMINISTRADOR (SOLO CON CONTRASEÑA MAESTRA)
-- ----------------------------------------------------------------------------

create or replace function public.master_get_all_lists(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_result jsonb;
begin
  perform public._verify_master_admin(p_password);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', l.id,
        'slug', l.slug,
        'name', l.name,
        'family_name', l.family_name,
        'description', l.description,
        'event_date', l.event_date,
        'budget_amount', l.budget_amount,
        'budget_currency', l.budget_currency,
        'prevent_same_household', l.prevent_same_household,
        'theme_color', l.theme_color,
        'status', l.status,
        'drawn_at', l.drawn_at,
        'created_at', l.created_at,
        'participant_count', (select count(*) from public.santa_participants p where p.list_id = l.id),
        'emergency_count', (select count(*) from public.santa_emergency_audit a where a.list_id = l.id)
      )
      order by l.created_at desc
    ),
    '[]'::jsonb
  ) into v_result
  from public.santa_lists l;

  return v_result;
end;
$$;

create or replace function public.master_create_list(
  p_password text,
  p_name text,
  p_family_name text,
  p_description text default '',
  p_event_date date default null,
  p_budget_amount numeric default null,
  p_budget_currency text default 'COP',
  p_prevent_same_household boolean default true,
  p_theme_color text default 'pine'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_slug text;
  v_list public.santa_lists;
begin
  perform public._verify_master_admin(p_password);

  if trim(coalesce(p_name, '')) = '' or trim(coalesce(p_family_name, '')) = '' then
    raise exception 'El nombre de la lista y la familia son obligatorios.';
  end if;

  v_slug := public._generate_slug(p_family_name || '-' || p_name);

  insert into public.santa_lists (
    slug, name, family_name, description, event_date,
    budget_amount, budget_currency, prevent_same_household, theme_color
  )
  values (
    v_slug,
    trim(p_name),
    trim(p_family_name),
    trim(coalesce(p_description, '')),
    p_event_date,
    p_budget_amount,
    coalesce(nullif(trim(p_budget_currency), ''), 'COP'),
    coalesce(p_prevent_same_household, true),
    case when p_theme_color in ('pine', 'cranberry', 'gold', 'midnight') then p_theme_color else 'pine' end
  )
  returning * into v_list;

  return jsonb_build_object(
    'id', v_list.id,
    'slug', v_list.slug,
    'name', v_list.name,
    'family_name', v_list.family_name,
    'description', v_list.description,
    'event_date', v_list.event_date,
    'budget_amount', v_list.budget_amount,
    'budget_currency', v_list.budget_currency,
    'prevent_same_household', v_list.prevent_same_household,
    'theme_color', v_list.theme_color,
    'status', v_list.status,
    'drawn_at', v_list.drawn_at,
    'created_at', v_list.created_at,
    'participant_count', 0,
    'emergency_count', 0
  );
end;
$$;

-- Dashboard de una lista para el Administrador (NUNCA devuelve los emparejamientos)
create or replace function public.master_get_list_dashboard(
  p_password text,
  p_slug text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
  v_participants jsonb;
  v_exclusions jsonb;
  v_audit jsonb;
begin
  perform public._verify_master_admin(p_password);

  select * into v_list
  from public.santa_lists
  where lower(slug) = lower(trim(p_slug));

  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'full_name', p.full_name,
        'household', p.household,
        'contact', p.contact,
        'pin_code', p.pin_code,
        'access_token', p.access_token,
        'has_revealed', p.has_revealed,
        'gift_completed', (jsonb_typeof(p.gift_profile) = 'object' and p.gift_profile <> '{}'::jsonb),
        'dessert_completed', (jsonb_typeof(p.dessert_profile) = 'object' and p.dessert_profile <> '{}'::jsonb),
        'created_at', p.created_at
      )
      order by p.created_at asc
    ),
    '[]'::jsonb
  ) into v_participants
  from public.santa_participants p
  where p.list_id = v_list.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', e.id,
        'giver_id', e.giver_id,
        'excluded_receiver_id', e.excluded_receiver_id
      )
    ),
    '[]'::jsonb
  ) into v_exclusions
  from public.santa_exclusions e
  where e.list_id = v_list.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'admin_name', a.admin_name,
        'reason', a.reason,
        'scope', a.scope,
        'target_participant_name', a.target_participant_name,
        'activated_at', a.activated_at
      )
      order by a.activated_at desc
    ),
    '[]'::jsonb
  ) into v_audit
  from public.santa_emergency_audit a
  where a.list_id = v_list.id;

  return jsonb_build_object(
    'list', jsonb_build_object(
      'id', v_list.id,
      'slug', v_list.slug,
      'name', v_list.name,
      'family_name', v_list.family_name,
      'description', v_list.description,
      'event_date', v_list.event_date,
      'budget_amount', v_list.budget_amount,
      'budget_currency', v_list.budget_currency,
      'prevent_same_household', v_list.prevent_same_household,
      'theme_color', v_list.theme_color,
      'status', v_list.status,
      'drawn_at', v_list.drawn_at,
      'created_at', v_list.created_at,
      'participant_count', jsonb_array_length(v_participants),
      'emergency_count', jsonb_array_length(v_audit)
    ),
    'participants', v_participants,
    'exclusions', v_exclusions,
    'emergency_logs', v_audit
  );
end;
$$;

create or replace function public.master_update_list(
  p_password text,
  p_slug text,
  p_name text,
  p_family_name text,
  p_description text,
  p_event_date date,
  p_budget_amount numeric,
  p_budget_currency text,
  p_prevent_same_household boolean,
  p_theme_color text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._verify_master_admin(p_password);

  update public.santa_lists
  set
    name = coalesce(nullif(trim(p_name), ''), name),
    family_name = coalesce(nullif(trim(p_family_name), ''), family_name),
    description = trim(coalesce(p_description, '')),
    event_date = p_event_date,
    budget_amount = p_budget_amount,
    budget_currency = coalesce(nullif(trim(p_budget_currency), ''), budget_currency),
    prevent_same_household = coalesce(p_prevent_same_household, prevent_same_household),
    theme_color = case when p_theme_color in ('pine', 'cranberry', 'gold', 'midnight') then p_theme_color else theme_color end
  where lower(slug) = lower(trim(p_slug));

  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  return public.master_get_list_dashboard(p_password, p_slug);
end;
$$;

create or replace function public.master_add_exclusion(
  p_password text,
  p_slug text,
  p_giver_id uuid,
  p_excluded_receiver_id uuid,
  p_bidirectional boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
begin
  perform public._verify_master_admin(p_password);

  select * into v_list from public.santa_lists where lower(slug) = lower(trim(p_slug));
  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  if p_giver_id = p_excluded_receiver_id then
    raise exception 'Una persona ya está excluida de sacarse a sí misma.';
  end if;

  insert into public.santa_exclusions (list_id, giver_id, excluded_receiver_id)
  values (v_list.id, p_giver_id, p_excluded_receiver_id)
  on conflict do nothing;

  if coalesce(p_bidirectional, true) then
    insert into public.santa_exclusions (list_id, giver_id, excluded_receiver_id)
    values (v_list.id, p_excluded_receiver_id, p_giver_id)
    on conflict do nothing;
  end if;

  return public.master_get_list_dashboard(p_password, p_slug);
end;
$$;

create or replace function public.master_remove_exclusion(
  p_password text,
  p_slug text,
  p_exclusion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
begin
  perform public._verify_master_admin(p_password);

  select * into v_list from public.santa_lists where lower(slug) = lower(trim(p_slug));
  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  delete from public.santa_exclusions where id = p_exclusion_id and list_id = v_list.id;
  return public.master_get_list_dashboard(p_password, p_slug);
end;
$$;

create or replace function public.master_delete_participant(
  p_password text,
  p_slug text,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
begin
  perform public._verify_master_admin(p_password);

  select * into v_list from public.santa_lists where lower(slug) = lower(trim(p_slug));
  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  if v_list.status = 'drawn' then
    raise exception 'Reinicia el sorteo antes de eliminar participantes.';
  end if;

  delete from public.santa_participants where id = p_participant_id and list_id = v_list.id;
  return public.master_get_list_dashboard(p_password, p_slug);
end;
$$;

-- Algoritmo de emparejamiento bipartito aleatorio (Kuhn)
drop function if exists public._kuhn_dfs(int, int, boolean[], int[], int[], boolean[]);

create or replace function public._kuhn_dfs(
  p_u int,
  p_n int,
  p_adj boolean[],
  p_order int[],
  inout p_match_r int[],
  inout p_visited boolean[],
  out p_ok boolean
)
language plpgsql
set search_path = public, extensions
as $$
declare
  v_k int;
  v_v int;
  v_prev int;
  v_res boolean;
begin
  p_ok := false;
  for v_k in 1..p_n loop
    v_v := p_order[(p_u - 1) * p_n + v_k];
    if p_adj[(p_u - 1) * p_n + v_v] and not p_visited[v_v] then
      p_visited[v_v] := true;
      v_prev := p_match_r[v_v];
      if v_prev = 0 then
        p_match_r[v_v] := p_u;
        p_ok := true;
        return;
      else
        select r.p_match_r, r.p_visited, r.p_ok
        into p_match_r, p_visited, v_res
        from public._kuhn_dfs(v_prev, p_n, p_adj, p_order, p_match_r, p_visited) r;
        if v_res then
          p_match_r[v_v] := p_u;
          p_ok := true;
          return;
        end if;
      end if;
    end if;
  end loop;
end;
$$;

create or replace function public.master_run_draw(
  p_password text,
  p_slug text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
  v_ids uuid[];
  v_households text[];
  v_n int;
  v_adj boolean[];
  v_order int[];
  v_match_r int[];
  v_visited boolean[];
  v_i int;
  v_j int;
  v_row_perm int[];
  v_matched int := 0;
  v_ok boolean;
  v_is_excluded boolean;
begin
  perform public._verify_master_admin(p_password);

  select * into v_list from public.santa_lists where lower(slug) = lower(trim(p_slug));
  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  select array_agg(id), array_agg(lower(trim(household)))
  into v_ids, v_households
  from (
    select id, household
    from public.santa_participants
    where list_id = v_list.id
    order by random()
  ) s;

  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n < 2 then
    raise exception 'Se necesitan al menos 2 participantes para realizar el sorteo.';
  end if;

  v_adj := array_fill(false, array[v_n * v_n]);
  v_order := array_fill(0, array[v_n * v_n]);
  v_match_r := array_fill(0, array[v_n]);

  for v_i in 1..v_n loop
    select array_agg(x order by random()) into v_row_perm from generate_series(1, v_n) x;

    for v_j in 1..v_n loop
      v_order[(v_i - 1) * v_n + v_j] := v_row_perm[v_j];

      if v_i = v_j then
        v_adj[(v_i - 1) * v_n + v_j] := false;
      elsif v_list.prevent_same_household
        and v_households[v_i] <> ''
        and v_households[v_i] = v_households[v_j] then
        v_adj[(v_i - 1) * v_n + v_j] := false;
      else
        select exists (
          select 1 from public.santa_exclusions
          where list_id = v_list.id
            and giver_id = v_ids[v_i]
            and excluded_receiver_id = v_ids[v_j]
        ) into v_is_excluded;

        v_adj[(v_i - 1) * v_n + v_j] := not v_is_excluded;
      end if;
    end loop;
  end loop;

  for v_i in 1..v_n loop
    v_visited := array_fill(false, array[v_n]);
    select r.p_match_r, r.p_visited, r.p_ok
    into v_match_r, v_visited, v_ok
    from public._kuhn_dfs(v_i, v_n, v_adj, v_order, v_match_r, v_visited) r;
    if v_ok then
      v_matched := v_matched + 1;
    end if;
  end loop;

  if v_matched < v_n then
    raise exception 'No fue posible completar el sorteo con las reglas actuales (hogares o exclusiones demasiado restrictivas).';
  end if;

  delete from public.santa_assignments where list_id = v_list.id;

  for v_j in 1..v_n loop
    insert into public.santa_assignments (list_id, giver_id, receiver_id)
    values (v_list.id, v_ids[v_match_r[v_j]], v_ids[v_j]);
  end loop;

  update public.santa_participants set has_revealed = false where list_id = v_list.id;
  update public.santa_lists set status = 'drawn', drawn_at = now() where id = v_list.id;

  return public.master_get_list_dashboard(p_password, p_slug);
end;
$$;

create or replace function public.master_reset_draw(
  p_password text,
  p_slug text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_list public.santa_lists;
begin
  perform public._verify_master_admin(p_password);

  select * into v_list from public.santa_lists where lower(slug) = lower(trim(p_slug));
  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  delete from public.santa_assignments where list_id = v_list.id;
  update public.santa_participants set has_revealed = false where list_id = v_list.id;
  update public.santa_lists set status = 'open', drawn_at = null where id = v_list.id;

  return public.master_get_list_dashboard(p_password, p_slug);
end;
$$;

create or replace function public.master_delete_list(
  p_password text,
  p_slug text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_deleted int;
begin
  perform public._verify_master_admin(p_password);

  delete from public.santa_lists where lower(slug) = lower(trim(p_slug));
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'Lista no encontrada.';
  end if;

  return true;
end;
$$;

-- 7. PROTOCOLO DE EMERGENCIA / RIESGO DEL EVENTO (BREAK-GLASS AUDITADO)
-- ----------------------------------------------------------------------------
-- Solo se usa si ocurre un riesgo real para el evento (baja de última hora,
-- enfermedad, conflicto grave, pérdida total de acceso). Registra auditoría
-- permanente y permite consultar solo a 1 participante o a toda la lista.

create or replace function public.master_activate_emergency_reveal(
  p_password text,
  p_slug text,
  p_reason text,
  p_target_giver_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cfg public.santa_admin_config;
  v_list public.santa_lists;
  v_target_name text := null;
  v_pairs jsonb;
begin
  v_cfg := public._verify_master_admin(p_password);

  if length(trim(coalesce(p_reason, ''))) < 10 then
    raise exception 'Debes explicar el motivo de riesgo para el evento (mínimo 10 caracteres).';
  end if;

  select * into v_list from public.santa_lists where lower(slug) = lower(trim(p_slug));
  if not found then
    raise exception 'Lista no encontrada.';
  end if;

  if v_list.status <> 'drawn' then
    raise exception 'Esta lista aún no ha realizado el sorteo.';
  end if;

  if p_target_giver_id is not null then
    select full_name into v_target_name
    from public.santa_participants
    where id = p_target_giver_id and list_id = v_list.id;

    if not found then
      raise exception 'Participante no encontrado en esta lista.';
    end if;
  end if;

  insert into public.santa_emergency_audit (
    list_id, admin_name, reason, scope, target_participant_name
  )
  values (
    v_list.id,
    v_cfg.admin_name,
    trim(p_reason),
    case when p_target_giver_id is not null then 'single' else 'all' end,
    v_target_name
  );

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'giver_id', g.id,
        'giver_name', g.full_name,
        'giver_household', g.household,
        'receiver_id', r.id,
        'receiver_name', r.full_name,
        'receiver_household', r.household
      )
      order by g.full_name asc
    ),
    '[]'::jsonb
  ) into v_pairs
  from public.santa_assignments a
  join public.santa_participants g on g.id = a.giver_id
  join public.santa_participants r on r.id = a.receiver_id
  where a.list_id = v_list.id
    and (p_target_giver_id is null or a.giver_id = p_target_giver_id);

  return jsonb_build_object(
    'scope', case when p_target_giver_id is not null then 'single' else 'all' end,
    'reason', trim(p_reason),
    'activated_at', now(),
    'assignments', v_pairs
  );
end;
$$;

-- 8. PERMISOS DE EJECUCIÓN PARA EL CLIENTE FRONTEND
-- ----------------------------------------------------------------------------

grant execute on function public.admin_is_configured() to anon, authenticated;
grant execute on function public.admin_setup_profile(text, text) to anon, authenticated;
grant execute on function public.admin_login(text) to anon, authenticated;

grant execute on function public.get_santa_list_public(text) to anon, authenticated;
grant execute on function public.register_participant(text, text, text, text, jsonb, jsonb, uuid) to anon, authenticated;
grant execute on function public.get_participant_by_access(text, text) to anon, authenticated;
grant execute on function public.update_participant_profile(text, text, text, text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.reveal_secret_santa(text, text) to anon, authenticated;

grant execute on function public.master_get_all_lists(text) to anon, authenticated;
grant execute on function public.master_create_list(text, text, text, text, date, numeric, text, boolean, text) to anon, authenticated;
grant execute on function public.master_get_list_dashboard(text, text) to anon, authenticated;
grant execute on function public.master_update_list(text, text, text, text, text, date, numeric, text, boolean, text) to anon, authenticated;
grant execute on function public.master_add_exclusion(text, text, uuid, uuid, boolean) to anon, authenticated;
grant execute on function public.master_remove_exclusion(text, text, uuid) to anon, authenticated;
grant execute on function public.master_delete_participant(text, text, uuid) to anon, authenticated;
grant execute on function public.master_run_draw(text, text) to anon, authenticated;
grant execute on function public.master_reset_draw(text, text) to anon, authenticated;
grant execute on function public.master_delete_list(text, text) to anon, authenticated;
grant execute on function public.master_activate_emergency_reveal(text, text, text, uuid) to anon, authenticated;
