-- Starting and deciding a review can produce two transitions in one transaction.
-- Record insertion time so the existing portal timeline sorts these in lifecycle order.
alter table public.status_history alter column created_at set default clock_timestamp();
alter table public.notifications alter column created_at set default clock_timestamp();
