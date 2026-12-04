-- 176: "From the bay", a board of his own lines on Lot Lookout, shown on the read-only page (2026-12-04,
-- docs/ticket-bay-board-replaces-whiteboard.md). Aaron: *"over in lot lookout i can use it to relay messages to the
-- read-only, like: issues from the bay - washbay entrance broken, pressure washure not useable / 1 driver pulled to drop
-- off to regent / gone for the day or when it comes "merry christmas""*. It replaces the My Shift whiteboard as the place
-- he writes for others (whiteboard_notes: 6 rows ever, the last in July; kept, untouched).
--
-- Each line lasts 'today' (gone at the shift-day cutover, by its shift_day, with no one clearing it) or 'cleared' (until
-- he clears it; the read-only shows the day it went up, so a fixed problem never reads as current). His words, no name,
-- no time: the read-only link's standing rules. Lot posture, like 153: anyone reads, only api/lot.ts (signed in, service
-- role) writes. Additive.

create table if not exists public.lot_bay_board (
  id          bigint      generated always as identity primary key,
  body        text        not null check (char_length(body) between 1 and 80),
  lasts       text        not null check (lasts in ('today', 'cleared')),
  shift_day   date        not null,
  created_at  timestamptz not null default now(),
  cleared_at  timestamptz
);
comment on table public.lot_bay_board is
  'From the bay: his own lines for the read-only page. lasts=today ends with its shift_day; lasts=cleared until cleared_at. Written ONLY by api/lot.ts. Aaron 2026-12-04.';

alter table public.lot_bay_board enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'lot_bay_board' and policyname = 'lot_bay_board_read') then
    create policy lot_bay_board_read on public.lot_bay_board for select using (true);
  end if;
end $$;

revoke insert, update, delete, truncate on public.lot_bay_board from anon, authenticated;
grant select on public.lot_bay_board to anon, authenticated;
grant all on public.lot_bay_board to service_role;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lot_bay_board') then
    alter publication supabase_realtime add table public.lot_bay_board;
  end if;
end $$;
