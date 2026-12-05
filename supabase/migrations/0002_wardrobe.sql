-- Гардероб: таблицы фазы 1, RLS по владельцу, приватный Storage, удаление аккаунта.

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- locations ----------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 60),
  kind text not null check (kind in ('wardrobe','suitcase','room','storage','other')),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, name)
);
create trigger locations_updated_at before update on public.locations for each row execute function public.set_updated_at();

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  onboarding_completed_at timestamptz,
  current_location_id uuid references public.locations on delete set null,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- snapshots ----------
create table public.snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  location_id uuid not null references public.locations on delete cascade,
  storage_path text not null unique
    constraint snapshots_storage_path_owner check (split_part(storage_path, '/', 1) = owner_id::text),
  width int, height int,
  note text,
  created_at timestamptz not null default now()
);
create index snapshots_owner_location_idx on public.snapshots (owner_id, location_id);

-- ---------- items ----------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  location_id uuid references public.locations on delete set null,
  name text not null default '',
  category text not null check (category in ('tops','bottoms','dresses','outerwear','shoes','bags','accessories','other')),
  subcategory text,
  primary_color text,
  colors text[] not null default '{}',
  seasons text[] not null default '{}',
  material text,
  brand text,
  availability text not null default 'available' check (availability in ('available','packed','left_behind','unavailable')),
  source text not null default 'photo' check (source in ('photo','gallery','batch','snapshot','shopping','manual')),
  source_snapshot_id uuid references public.snapshots on delete set null,
  purchased_on date,
  notes text,
  tags text[] not null default '{}',
  favorite boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_owner_location_idx on public.items (owner_id, location_id);
create index items_owner_category_idx on public.items (owner_id, category);
create index items_owner_created_idx on public.items (owner_id, created_at desc);
create trigger items_updated_at before update on public.items for each row execute function public.set_updated_at();

-- ---------- item_images ----------
create table public.item_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  storage_path text not null unique
    constraint item_images_storage_path_owner check (split_part(storage_path, '/', 1) = owner_id::text),
  width int, height int,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index item_images_item_idx on public.item_images (item_id, sort_order);

-- ---------- outfits ----------
create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default '',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger outfits_updated_at before update on public.outfits for each row execute function public.set_updated_at();

create table public.outfit_items (
  outfit_id uuid not null references public.outfits on delete cascade,
  item_id uuid not null references public.items on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  sort_order int not null default 0,
  primary key (outfit_id, item_id)
);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.locations enable row level security;
alter table public.snapshots enable row level security;
alter table public.items enable row level security;
alter table public.item_images enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

create policy "profiles: own" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "locations: own" on public.locations for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "snapshots: own" on public.snapshots for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "items: own" on public.items for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "item_images: own" on public.item_images for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "outfits: own" on public.outfits for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "outfit_items: own" on public.outfit_items for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------- Ссылки только на свои строки ----------
-- Проверка внешнего ключа идёт с правами владельца таблицы и обходит RLS, поэтому
-- без этого триггера пользователь мог бы сослаться на чужое место, вещь или аутфит.
-- Функция security invoker: select внутри неё работает под RLS текущего пользователя,
-- чужая строка просто не находится, и мы отвечаем 42501.
create or replace function public.assert_same_owner() returns trigger
language plpgsql as $$
declare
  v_ok boolean;
  v_insert boolean := (tg_op = 'INSERT');
begin
  -- Колонку проверяем, только если она непустая и менялась (или менялся владелец).
  -- Иначе RI-действие on delete set null (UPDATE items после каскадного удаления
  -- снимка/места) перепроверяло бы ссылку, которая уже не разрешается.
  if tg_table_name = 'items' then
    if new.location_id is not null
       and (v_insert or new.location_id is distinct from old.location_id or new.owner_id is distinct from old.owner_id) then
      select (l.owner_id = new.owner_id) into v_ok from public.locations l where l.id = new.location_id;
      if not coalesce(v_ok, false) then raise exception 'location does not belong to you' using errcode = '42501'; end if;
    end if;
    if new.source_snapshot_id is not null
       and (v_insert or new.source_snapshot_id is distinct from old.source_snapshot_id or new.owner_id is distinct from old.owner_id) then
      select (s.owner_id = new.owner_id) into v_ok from public.snapshots s where s.id = new.source_snapshot_id;
      if not coalesce(v_ok, false) then raise exception 'snapshot does not belong to you' using errcode = '42501'; end if;
    end if;
  elsif tg_table_name = 'snapshots' then
    if v_insert or new.location_id is distinct from old.location_id or new.owner_id is distinct from old.owner_id then
      select (l.owner_id = new.owner_id) into v_ok from public.locations l where l.id = new.location_id;
      if not coalesce(v_ok, false) then raise exception 'location does not belong to you' using errcode = '42501'; end if;
    end if;
  elsif tg_table_name = 'item_images' then
    if v_insert or new.item_id is distinct from old.item_id or new.owner_id is distinct from old.owner_id then
      select (i.owner_id = new.owner_id) into v_ok from public.items i where i.id = new.item_id;
      if not coalesce(v_ok, false) then raise exception 'item does not belong to you' using errcode = '42501'; end if;
    end if;
  elsif tg_table_name = 'outfit_items' then
    if v_insert or new.outfit_id is distinct from old.outfit_id or new.owner_id is distinct from old.owner_id then
      select (o.owner_id = new.owner_id) into v_ok from public.outfits o where o.id = new.outfit_id;
      if not coalesce(v_ok, false) then raise exception 'outfit does not belong to you' using errcode = '42501'; end if;
    end if;
    if v_insert or new.item_id is distinct from old.item_id or new.owner_id is distinct from old.owner_id then
      select (i.owner_id = new.owner_id) into v_ok from public.items i where i.id = new.item_id;
      if not coalesce(v_ok, false) then raise exception 'item does not belong to you' using errcode = '42501'; end if;
    end if;
  elsif tg_table_name = 'profiles' then
    if new.current_location_id is not null
       and (v_insert or new.current_location_id is distinct from old.current_location_id or new.id is distinct from old.id) then
      select (l.owner_id = new.id) into v_ok from public.locations l where l.id = new.current_location_id;
      if not coalesce(v_ok, false) then raise exception 'location does not belong to you' using errcode = '42501'; end if;
    end if;
  end if;
  return new;
end $$;

create trigger items_same_owner before insert or update of location_id, source_snapshot_id, owner_id on public.items
  for each row execute function public.assert_same_owner();
create trigger snapshots_same_owner before insert or update of location_id, owner_id on public.snapshots
  for each row execute function public.assert_same_owner();
create trigger item_images_same_owner before insert or update of item_id, owner_id on public.item_images
  for each row execute function public.assert_same_owner();
create trigger outfit_items_same_owner before insert or update of outfit_id, item_id, owner_id on public.outfit_items
  for each row execute function public.assert_same_owner();
create trigger profiles_same_owner before insert or update of current_location_id on public.profiles
  for each row execute function public.assert_same_owner();

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on public.profiles, public.locations, public.snapshots, public.items, public.item_images, public.outfits, public.outfit_items to authenticated;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "wardrobe: read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe: write own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe: update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe: delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Удаление аккаунта ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
