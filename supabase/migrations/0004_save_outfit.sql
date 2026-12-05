-- 0004: RPC save_outfit.
-- Раньше клиент сохранял аутфит как upsert outfits, затем delete лишних и upsert
-- outfit_items отдельными запросами: сбой посередине оставлял аутфит с неполным
-- составом. Теперь всё делается одним вызовом функции, то есть в одной транзакции:
-- любая ошибка (42501 из триггера assert_same_owner, 23503, 23505) откатывает всё.
-- Клиент передаёт уникальные id (переключатель в конструкторе это гарантирует);
-- дубликаты в p_item_ids откатывают вызов (ошибка 21000). null вместо списка = пустой состав.
-- security invoker: RLS и триггеры работают от имени вызывающего пользователя.
create or replace function public.save_outfit(p_id uuid, p_name text, p_notes text default null, p_item_ids uuid[] default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_ids uuid[] := coalesce(p_item_ids, '{}'::uuid[]);
begin
  insert into public.outfits (id, name, notes) values (p_id, p_name, p_notes)
  on conflict (id) do update set name = excluded.name, notes = excluded.notes;

  delete from public.outfit_items
  where outfit_id = p_id and not (item_id = any(v_ids));

  insert into public.outfit_items (outfit_id, item_id, sort_order)
  select p_id, u.id, (u.ord - 1)::int
  from unnest(v_ids) with ordinality as u(id, ord)
  on conflict (outfit_id, item_id) do update set sort_order = excluded.sort_order;
end $$;
revoke all on function public.save_outfit(uuid, text, text, uuid[]) from public, anon;
grant execute on function public.save_outfit(uuid, text, text, uuid[]) to authenticated;
