create table private.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  constraint household_invites_expiration_after_creation check (expires_at > created_at),
  constraint household_invites_acceptance_timestamp check (accepted_by is null or accepted_at is not null)
);

create index household_invites_household_pending_idx
  on private.household_invites (household_id, expires_at)
  where accepted_at is null;
