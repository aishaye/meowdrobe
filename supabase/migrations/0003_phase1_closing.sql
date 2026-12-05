-- Закрытие фазы 1: имена мест уникальны без учёта регистра (memory-репозиторий и UI так и считали).
alter table public.locations drop constraint if exists locations_owner_id_name_key;
create unique index locations_owner_lower_name_key on public.locations (owner_id, lower(name));
