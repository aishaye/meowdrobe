begin;
select plan(45);

-- Два пользователя. Триггер on_auth_user_created создаст им профили.
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test', '{}', '{}', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test', '{}', '{}', now(), now());

select is((select count(*) from public.profiles where id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222')), 2::bigint, 'профили созданы триггером');

-- Пользователь A
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into public.locations (id, name, kind) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Berlin apartment', 'wardrobe');
select is((select owner_id from public.locations where id = 'aaaaaaaa-0000-0000-0000-000000000001'), '11111111-1111-1111-1111-111111111111'::uuid, 'owner_id выставлен по умолчанию из auth.uid()');

select throws_ok(
  $$insert into public.locations (name, kind) values ('Berlin apartment', 'wardrobe')$$,
  '23505', null, 'повтор имени места у одного владельца отклонён');

select throws_ok(
  $$insert into public.locations (name, kind) values ('BERLIN APARTMENT', 'wardrobe')$$,
  '23505', null, 'повтор имени места без учёта регистра отклонён');

insert into public.items (id, location_id, name, category) values ('aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'Black coat', 'outerwear');
insert into public.item_images (item_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111/items/aaaaaaaa-0000-0000-0000-000000000002/1.jpg');
insert into public.snapshots (id, location_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111/snapshots/1.jpg');
insert into public.outfits (id, name) values ('aaaaaaaa-0000-0000-0000-000000000003', 'Monday');
insert into public.outfit_items (outfit_id, item_id) values ('aaaaaaaa-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000002');

select is((select count(*) from public.items), 1::bigint, 'A видит свою вещь');
select is((select count(*) from public.profiles), 1::bigint, 'A видит только свой профиль');
insert into storage.objects (bucket_id, name, owner, owner_id) values ('wardrobe', '11111111-1111-1111-1111-111111111111/items/aaaaaaaa-0000-0000-0000-000000000002/1.jpg', '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111');
select is((select count(*) from storage.objects where bucket_id = 'wardrobe'), 1::bigint, 'A видит свой объект в Storage');

-- Каскады: удаление места/снимка не должно ломаться об assert_same_owner
insert into public.locations (id, name, kind) values ('aaaaaaaa-0000-0000-0000-000000000011', 'Second place', 'room');
insert into public.snapshots (id, location_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000012', 'aaaaaaaa-0000-0000-0000-000000000011', '11111111-1111-1111-1111-111111111111/snapshots/2.jpg');
insert into public.items (id, location_id, source_snapshot_id, name, category) values ('aaaaaaaa-0000-0000-0000-000000000013', 'aaaaaaaa-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000012', 'Derived', 'tops');
select lives_ok($$delete from public.locations where id = 'aaaaaaaa-0000-0000-0000-000000000011'$$, 'удаление места со снимком и вещью из него проходит');
select is((select count(*) from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000013' and location_id is null and source_snapshot_id is null), 1::bigint, 'вещь осталась, location_id и source_snapshot_id обнулены');

insert into public.snapshots (id, location_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111/snapshots/3.jpg');
insert into public.items (id, location_id, source_snapshot_id, name, category) values ('aaaaaaaa-0000-0000-0000-000000000023', 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000022', 'Derived 2', 'tops');
select lives_ok($$delete from public.snapshots where id = 'aaaaaaaa-0000-0000-0000-000000000022'$$, 'удаление снимка с вещью из него проходит');
select is((select source_snapshot_id from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000023'), null::uuid, 'source_snapshot_id вещи обнулён');

-- Пользователь B
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*) from public.locations), 0::bigint, 'B не видит места A');
select is((select count(*) from public.items), 0::bigint, 'B не видит вещи A');
select is((select count(*) from public.item_images), 0::bigint, 'B не видит картинки A');
select is((select count(*) from public.snapshots), 0::bigint, 'B не видит снимки A');
select is((select count(*) from public.outfit_items), 0::bigint, 'B не видит аутфиты A');

update public.items set name = 'Hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
delete from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select name from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'Black coat', 'update и delete от B не прошли');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into public.locations (name, kind) values ('Berlin apartment', 'wardrobe');
select is((select count(*) from public.locations), 1::bigint, 'B может создать место с тем же именем, что у A');

select throws_ok(
  $$insert into public.items (location_id, name, category) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Sneak', 'shoes')$$,
  '42501', null, 'B не может положить вещь в место A');

-- Триггер assert_same_owner на всех таблицах: B ссылается на строки A
insert into public.items (id, name, category) values ('bbbbbbbb-0000-0000-0000-000000000001', 'B item', 'tops');
insert into public.outfits (id, name) values ('bbbbbbbb-0000-0000-0000-000000000002', 'B outfit');

select throws_ok(
  $$insert into public.item_images (item_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222/items/x.jpg')$$,
  '42501', null, 'B не может добавить картинку к вещи A');
select throws_ok(
  $$insert into public.snapshots (location_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222/snapshots/x.jpg')$$,
  '42501', null, 'B не может добавить снимок в место A');
select throws_ok(
  $$insert into public.outfit_items (outfit_id, item_id) values ('aaaaaaaa-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
  '42501', null, 'B не может добавить свою вещь в аутфит A');
select throws_ok(
  $$insert into public.outfit_items (outfit_id, item_id) values ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  '42501', null, 'B не может добавить вещь A в свой аутфит');
select throws_ok(
  $$insert into public.items (source_snapshot_id, name, category) values ('aaaaaaaa-0000-0000-0000-000000000004', 'Sneak', 'tops')$$,
  '42501', null, 'B не может сослаться на снимок A');
select throws_ok(
  $$update public.profiles set current_location_id = 'aaaaaaaa-0000-0000-0000-000000000001' where id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', null, 'B не может сделать текущим место A');
select throws_ok(
  $$update public.items set location_id = 'aaaaaaaa-0000-0000-0000-000000000001' where id = 'bbbbbbbb-0000-0000-0000-000000000001'$$,
  '42501', null, 'B не может перенести свою вещь в место A (UPDATE)');
select throws_ok(
  $$insert into public.item_images (item_id, storage_path) values ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111/items/hack.jpg')$$,
  '23514', null, 'storage_path вне папки владельца отклонён');

-- Storage: B. Прямой delete из storage.objects блокирует триггер storage.protect_delete (только Storage API),
-- поэтому политику delete через SQL проверить нельзя; проверяем select/insert/update.
select is((select count(*) from storage.objects where bucket_id = 'wardrobe'), 0::bigint, 'B не видит объекты A в Storage');

select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id) values ('wardrobe', '11111111-1111-1111-1111-111111111111/items/hack.jpg', '22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'B не может писать в папку A в Storage');

update storage.objects set name = '11111111-1111-1111-1111-111111111111/items/renamed.jpg' where bucket_id = 'wardrobe' and name = '11111111-1111-1111-1111-111111111111/items/aaaaaaaa-0000-0000-0000-000000000002/1.jpg';
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select name from storage.objects where bucket_id = 'wardrobe'), '11111111-1111-1111-1111-111111111111/items/aaaaaaaa-0000-0000-0000-000000000002/1.jpg', 'update объекта A от B не прошёл');

-- save_outfit: атомарно (под A)
select lives_ok($$select public.save_outfit('aaaaaaaa-0000-0000-0000-000000000031', 'Trip', null, array['aaaaaaaa-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000013']::uuid[])$$, 'save_outfit создаёт аутфит с составом');
select is((select array_agg(item_id order by sort_order) from public.outfit_items where outfit_id = 'aaaaaaaa-0000-0000-0000-000000000031'), array['aaaaaaaa-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000013']::uuid[], 'состав в порядке p_item_ids');
select lives_ok($$select public.save_outfit('aaaaaaaa-0000-0000-0000-000000000031', 'Trip 2', 'rain', array['aaaaaaaa-0000-0000-0000-000000000013']::uuid[])$$, 'повтор с тем же id обновляет имя и заменяет состав');
select is((select name || '|' || coalesce(notes,'') || '|' || (select count(*) from public.outfit_items where outfit_id = 'aaaaaaaa-0000-0000-0000-000000000031')::text from public.outfits where id = 'aaaaaaaa-0000-0000-0000-000000000031'), 'Trip 2|rain|1', 'имя, заметка и состав заменены');
select throws_ok($$select public.save_outfit('aaaaaaaa-0000-0000-0000-000000000032', 'Bad', null, array['aaaaaaaa-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000001']::uuid[])$$, '42501', null, 'чужая вещь в составе отклоняется');
select is((select count(*) from public.outfits where id = 'aaaaaaaa-0000-0000-0000-000000000032'), 0::bigint, 'при отказе аутфит не создан (атомарно)');
select lives_ok($$select public.save_outfit('aaaaaaaa-0000-0000-0000-000000000031', 'Trip 2', 'rain', '{}'::uuid[])$$, 'пустой состав очищает аутфит');
select is((select count(*) from public.outfit_items where outfit_id = 'aaaaaaaa-0000-0000-0000-000000000031'), 0::bigint, 'после пустого состава строк outfit_items нет');
select throws_ok($$select public.save_outfit('bbbbbbbb-0000-0000-0000-000000000002', 'Hijack', null, '{}'::uuid[])$$, '42501', null, 'чужой аутфит перезаписать нельзя');

-- upsert снимка по id (под A)
select lives_ok($$insert into public.snapshots (id, location_id, storage_path, note) values ('aaaaaaaa-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111/snapshots/1.jpg', 'edited') on conflict (id) do update set location_id = excluded.location_id, note = excluded.note, width = excluded.width, height = excluded.height$$, 'upsert снимка по id проходит под RLS');
select is((select note from public.snapshots where id = 'aaaaaaaa-0000-0000-0000-000000000004'), 'edited', 'upsert снимка обновил заметку');

-- delete_my_account (в конце: уничтожает данные A)
set local role anon;
select throws_ok($$select public.delete_my_account()$$, '42501', null, 'anon не может вызвать delete_my_account');
select throws_ok($$select public.save_outfit(gen_random_uuid(), 'x', null, '{}'::uuid[])$$, '42501', null, 'anon не может вызвать save_outfit');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.delete_my_account();
reset role;
select is((select count(*) from auth.users where id = '11111111-1111-1111-1111-111111111111'), 0::bigint, 'delete_my_account удалил пользователя A');
select is((select count(*) from public.items where owner_id = '11111111-1111-1111-1111-111111111111'), 0::bigint, 'вещи A удалены каскадом');

select * from finish();
rollback;
