-- 175: an archived closing-inventory row never changes its day (2026-11-30, docs/ticket-closing-inventory-day-rollover.md).
-- His PC tab, open on the sheet since Thursday, saved Thursday's 7 cars as Monday's once the business day changed, and the
-- archive's upsert-by-id MOVED those rows to Monday. e316d094 fixed the page; this fixes the record against any tab still
-- running older code (a fix ships to a tab only when it reloads). The morning carryover (174) reads "last night's" rows by
-- day, so a re-dated row would also vanish from it.
-- A different day on an existing id keeps the row's own day; every other column still updates (a status changed the
-- same night is still that night's).
create or replace function public.closing_inventory_keep_day() returns trigger
  language plpgsql set search_path = public as $$
begin
  if new.day is distinct from old.day then
    new.day := old.day;
  end if;
  return new;
end $$;

drop trigger if exists closing_inventory_keep_day on public.closing_inventory_entries;
create trigger closing_inventory_keep_day
  before update on public.closing_inventory_entries
  for each row execute function public.closing_inventory_keep_day();
