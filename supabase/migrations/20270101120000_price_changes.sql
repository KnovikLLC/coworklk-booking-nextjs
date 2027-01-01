-- History of space price changes made from Admin → Settings → Space prices
-- (app/api/admin/pricing). A row is written before anything changes, and
-- applied_at is filled in once both Zoho and pricing.price are updated, so
-- old prices can always be restored.
create table if not exists price_changes (
  id uuid primary key default gen_random_uuid(),
  pricing_id uuid not null references pricing(id) on delete cascade,
  zoho_item_id text not null,
  old_price numeric(10,2) not null,
  new_price numeric(10,2) not null check (new_price > 0),
  changed_by uuid references users(id),
  created_at timestamp with time zone not null default now(),
  applied_at timestamp with time zone
);

create index if not exists idx_price_changes_pricing on price_changes(pricing_id, created_at desc);

-- Service role only, same posture as discount_verifications.
alter table price_changes enable row level security;
grant all on price_changes to service_role;
