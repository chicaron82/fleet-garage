-- 174: last night's Available cars carry into the morning's bay log, each with a ✈ Sent (2026-11-30,
-- docs/ticket-clopen-carryover.md). Aaron, on his clopen: *"on my clopens, is it possible to carryover the available to
-- the next day's log? maybe separate them. they'll be on the lot tomorrow morning. and i could mark them up as sent when
-- the drivers take them tomorrow morning"*, and *"yes it should take off a clean"*.
--
-- The list IS the closing inventory's archive (146): status 'A' rows of the business day before. Marking one sent is a
-- stamp on that row, written by api/lot.ts with the service role (alongside the cleans −1 it moves). Null = still on
-- the lot. The archive's own writer (the sheet) never names these columns, so its upserts leave them alone.
alter table public.closing_inventory_entries
  add column if not exists sent_up_at timestamptz,
  add column if not exists sent_up_by text;
