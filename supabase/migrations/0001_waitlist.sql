create sequence if not exists public.waitlist_position_seq;

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  position bigint not null unique default nextval('public.waitlist_position_seq'),
  email text not null unique,
  energy text not null check (energy in ('archival','minimal','techno','maximal')),
  lie text not null check (lie in ('nothing','later','remember')),
  priority text not null check (priority in ('styling','archive')),
  archetype text not null,
  batch smallint not null check (batch in (1,2)),
  consent_at timestamptz not null,
  source text,
  ip_hash text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists waitlist_ip_recent_idx on public.waitlist (ip_hash, created_at desc);
create index if not exists waitlist_batch_idx on public.waitlist (batch);

alter table public.waitlist enable row level security;
-- No policies on purpose: only the service role (which bypasses RLS) may touch this table.
-- Defense in depth: strip the default Supabase grants from the client roles as well.
revoke all on table public.waitlist from anon, authenticated;
revoke all on sequence public.waitlist_position_seq from anon, authenticated;
grant all on table public.waitlist to service_role;
grant usage, select on sequence public.waitlist_position_seq to service_role;

-- Atomic insert-or-get. Returns the row plus whether it was created now.
create or replace function public.waitlist_join(
  p_email text,
  p_energy text,
  p_lie text,
  p_priority text,
  p_archetype text,
  p_consent_at timestamptz,
  p_source text,
  p_ip_hash text,
  p_user_agent text,
  p_batch_size int
) returns table (
  created boolean,
  id uuid, "position" bigint, email text, energy text, lie text, priority text, archetype text,
  batch smallint, consent_at timestamptz, source text, ip_hash text, user_agent text, created_at timestamptz
)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare
  v_pos bigint;
  v_row public.waitlist%rowtype;
begin
  select * into v_row from public.waitlist w where w.email = p_email;
  if found then
    return query select false, v_row.id, v_row.position, v_row.email, v_row.energy, v_row.lie, v_row.priority, v_row.archetype,
      v_row.batch, v_row.consent_at, v_row.source, v_row.ip_hash, v_row.user_agent, v_row.created_at;
    return;
  end if;

  v_pos := nextval('public.waitlist_position_seq');
  insert into public.waitlist (position, email, energy, lie, priority, archetype, batch, consent_at, source, ip_hash, user_agent)
  values (v_pos, p_email, p_energy, p_lie, p_priority, p_archetype,
          case when v_pos <= p_batch_size then 1 else 2 end,
          p_consent_at, p_source, p_ip_hash, left(p_user_agent, 256))
  on conflict (email) do nothing
  returning * into v_row;

  if v_row.id is null then
    -- lost a race on the unique index: return the winner
    select * into v_row from public.waitlist w where w.email = p_email;
    return query select false, v_row.id, v_row.position, v_row.email, v_row.energy, v_row.lie, v_row.priority, v_row.archetype,
      v_row.batch, v_row.consent_at, v_row.source, v_row.ip_hash, v_row.user_agent, v_row.created_at;
    return;
  end if;

  return query select true, v_row.id, v_row.position, v_row.email, v_row.energy, v_row.lie, v_row.priority, v_row.archetype,
    v_row.batch, v_row.consent_at, v_row.source, v_row.ip_hash, v_row.user_agent, v_row.created_at;
end $$;

revoke all on function public.waitlist_join(text,text,text,text,text,timestamptz,text,text,text,int) from public, anon, authenticated;
grant execute on function public.waitlist_join(text,text,text,text,text,timestamptz,text,text,text,int) to service_role;
