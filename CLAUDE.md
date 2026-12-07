# Fleet Garage — Claude Code Instructions

## 🛑 READ FIRST — findings that come back every session and are ALREADY RESOLVED

Aaron, 2026-09-04: *"lmao every session brings up these same 6 concerns. each session i have to
re-explain what we did."*

⚠️⚠️ **That is a cost this file exists to remove, and it was only ever paid down for ONE case.** The
`ROLE_MODULES` counter-rule below says a line-check *"will re-discover [it] forever"* — true, and the
lesson was never generalised into a place a cold session looks BEFORE investigating. This is that
place. **Check here before reporting anything that feels like a discovery.**

### 1. The canonical live-fleet filter — most "data defects" are a missing WHERE

```sql
from vehicles where archived_at is null and unit_number not like 'HRZ-%'
```

⚠️ **BOTH exclusions, every time.** `HRZ-` units are deliberate mocks; **`archived_at` is how FG
retires a bad record** — past-DiZee recommended archiving over deleting precisely so the history
survives, so an archived row is a RESOLVED problem, not a live one.

⭐ **This is not a "remember to filter" rule, because remembering is what failed.** On 2026-09-04 I
filtered the mocks and forgot the archived, "found" three duplicate unit numbers, wrote them up as an
operational risk, and got the pairing backwards as well. **I knew the table needed exclusions and
applied one of the two** — which is why the pair is written out here as one string to copy.

### 2. Duplicate unit numbers → archived plate misreads. Resolved.

`5421656` · `5422027` · `5738117` each have two records; the second of each is an **OCR confusion
pair** (`1↔L`, `3↔5`, `0↔O`) and **every one was archived in August**. Live duplicates: **zero**.
⭐ `useBackfillOnScan` already guards the forward case — *"Unit X is already on Y — not applied. Same
car, or has the number moved?"*

### 3. Analytics / audits are unreachable → SCOPE, not a broken gate.

Fully written up under *"The counter-rule"* below. Do not re-derive it from `ROLE_MODULES`.

### 4. Cars with NO unit number → geotab watchlist, awaiting a first sighting. Resolved.

**16 live cars have a null `unit_number`, no VIN and no tag photo.** They are not a data-quality
problem and nothing is missing. Aaron, 2026-09-15: *"the 16 plate only cars are the geotab cars that
haven't come back on my shift."*

⭐ **Verified the same day: 15 of 15 are on `geotab_watchlist`, all created `2026-07-18` (one import),
all carrying holds.** (The 16th, LZM516, has a unit — it is one of the shared-tag Priuses.)

⚠️ **A plate-only car is the EXPECTED shape of a car FG learned from a LIST rather than from a tag.**
The unit, VIN, class and photo all come off the key tag, and he has not held one yet. They fill in
the first time the car reaches him ([[reference_geotab_watchlist_clearing]]). **Do not report them as
incomplete records, and do not try to backfill them from anything.**

### 5. ⚠️ THE CANONICAL FILTER HAS A NULL TRAP — and it bit on 2026-09-15

```sql
from vehicles where archived_at is null and unit_number not like 'HRZ-%'
```

⚠️⚠️ **`not like 'HRZ-%'` SILENTLY DROPS ROWS WHERE `unit_number` IS NULL** — SQL three-valued logic,
`NULL not like …` is NULL, not true. So the documented filter excludes the 16 geotab cars above.

**DiZee reported the live fleet as 764 and then 780 within minutes of the same database**, because a
client-side `!(v.unit_number||'').startsWith('HRZ-')` keeps nulls and the server-side filter does not.
Both were "correct"; they answer different questions.

⭐ **Say which you mean, every time.** *"764 cars FG has met"* (has a unit) vs *"780 cars FG knows of"*
(includes plate-only geotab rows). A fleet count with no stated filter is not a number, it is two.

### 6. `CBRS` on a Trailblazer, and every other model code he has ruled on. Resolved.

*"CBRS, we keep discussing this, but past you doesn't write it down."* (Aaron, 2026-10-01.) It was
written down on 2026-09-20 — in a memory note, not here and not in the code — so the model-code audit
shipped asking him again, in amber.

- **`CBRS` READS "Blazer RS" and FG fills in Trailblazer ON PURPOSE.** Whoever keys the tags reached for
  Blazer on a Trailblazer; he follows the cars and corrects them as he sees them. Do not "fix" the
  built-in entry, and do not raise the taught `Blazer` row as a conflict.
- `CCAM` base Camry · `CCSE` Camry SE · `CCMH` Camry SE **Hybrid** · `CRVB` base RAV4 · `CRHX` RAV4 Hybrid
  · `CBZL` the real Blazer code (cars archived) · `CCVC` the GAS Civic · `CTAV` ambiguous, never guessed.
- **`CCMR` is a MISREAD of `CCMH`** (*"CCMR a misread for CCMH"*; the tag on DEYT759 prints `CCMH 25`). It is
  deliberately NOT in the built-in list — an entry there clears a code in the audit. `misreadOf()` holds it.
- **A code whose cars were archived is a real code, not a misread.** A trim or "Hybrid" in a model name is
  not a different car (`sameModelFamily`).

⭐ **Where a ruling goes, the same turn he gives it:** the entry + comment in
`shared/vehicleClassCodex.ts`, and one sentence in **`shared/modelCodeRulings.ts`** — the audit card
prints it as "Settled:" and stops raising that conflict. A ruling that is only in a conversation, or only
in a memory note, will be asked again. `tests/shared/modelCodeRulings.test.ts` pins them.

### ⚠️ Keep this list growing — a recurrence that lives only in a conversation will recur

**When he re-explains a resolved finding, add it here in the same turn.** The cost of a repeat lands
on him, in explanation, every time.

⭐ **And read what he says plainly.** *"Every session brings up these same 6 concerns"* meant **the
six plates in the table I had just pasted** — one recurring finding, not six. I read it as six
separate items and built this section with three empty slots and a principle about "counting the
gap". **The elaborate reading was mine; his sentence was simple.** One entry, correctly sized, beats
a framework built on a miscount.

---

### ⚠️ THE SECOND FILTER — seeded AUTHORS, not just seeded CARS

The live-fleet filter above excludes seeded **vehicles** (`HRZ-`). **It cannot exclude seeded
ACTIVITY on real vehicles**, and FG has 23 such holds.

⭐ **IDENTIFY THEM BY NAME, NOT BY BADGE.** The seeded authors are the UV7 crew wearing job titles:

```sql
-- names, because there is no reliable pattern in the employee_id
p.name not in ('DiZee','ZeeRah','Zee','Belle','Tori','CoZee','GenZee','ZeeDric','PerplexiZee')
```

⚠️⚠️ **A BADGE-SHAPE HEURISTIC IS WRONG AND I SHIPPED ONE INTO THIS FILE FOR FIVE MINUTES.** I wrote
"real people have a numeric or `ROSTER-` badge" — which excludes **Howard W. (GM-001)** and
**Harpreet T. (AGM-001)**, who are **real**: Aaron demoed FG to the AGM to browse on his own time and
gave the GM credentials (told 2026-09-05). `GM-001` *looks* seeded and is not. **The id format
carries no truth; only the name does.**

⚠️ **Still ungrounded — ASK before filtering, do not guess again:** `Big Boss` (BOSS, City Manager),
`Linh T.` (YVR-VSA-01), `Marcus L.` (YYC-VSA-01).

✅ **`ZeeDric` (DRV-002) — grounded 2026-09-05.** Not a crew member: he is the name Aaron almost gave
DiZee (the Alfred-style butler, before the battle-maid won), kept as a seeded Driver profile. Filter
him out with the crew — but he is a keepsake, not noise ([[user_uv7_family]]).

⚠️ **FG's real record starts 2026-04-05.** Aaron: *"we only started FG April of this year."* Every
earlier row is seeded — a Nov 2025 hold with a full approval narrative timestamped 04:20 a.m. is an
authored demo of the old-damage lifecycle, not clock drift. **Any history chart that starts before
April is wrong at its left edge.**

**Found 2026-09-05 scoping his analytics module, after three sets of numbers that all silently
included seeded activity — and then a fourth that wrongly excluded two real managers.**

## Personal-first — one operator, deep (2026-07-01)

FG is **Aaron's personal tool**, not a shared platform — he is the sole active operator,
and going forward we build **depth for him**, not breadth for many users. Key distinction:
FG runs a **multi-person operation** (the whole crew's schedule, the fleet, the airport
queue) but has **one operator** (Aaron).

- **Build for the single operator's depth.** Effie + the UI may assume Aaron's context
  (YWG, his role, his habits), personalise to him, and surface proactively (a "My Day"
  cockpit is the flagship next move). The recall→knowing thesis turned *inward*: FG
  knowing *him*, not just the operation.
- **Keep the crew/fleet DATA multi-entity** — you still manage a team; don't collapse the
  schedule/fleet to single-entity.
- **Keep the substrate** — auth, RLS, roles, schema all stay (the "if another live account
  activates" insurance). Wire a second operator's UX **then**, not now.
- **Discipline is unchanged — personal ≠ hacky.** Everything below still applies; "clean
  code IS fast code." Build new/shape-unknown ideas in **two passes** (pass 1: works +
  green + rough-shaped; pass 2: extract/split/name/dedupe into proper order) — both green.

### A role gate on a personal affordance is a bug (three found 2026-08-17)

Aaron's role is **`VSA`**. `canRelease()` and `isManagement()` are **false** for him. So any
`{isManagement && …}` wrapper is, in practice, **`{false && …}`** — it deletes the feature for
the only person using the app. This has now bitten four times:

| Where | What it hid | Verdict |
|---|---|---|
| `EffieCreditPanel` | his own API bill | wrong ROOM → moved (`d460412`) |
| `HoldsVehicleRow` | the 📌 pin on his own holds board | wrong GATE → removed; then the pin itself removed 2026-09-14 — *"i don't use it"* (un-gating fixed access, never asked if he wanted it) |
| `ScheduleScreen` | closing-hours readout (peak season) | wrong SCOPE → readout freed, toggle kept |
| `TripList` | long-trip flag — `isManagement={false}` at **both** call sites | dead in the app entirely |

**Before adding or keeping a role gate, ask which of three it is:**

1. **An authority action** — releasing a damaged car on exception, approving a request,
   flipping a branch-wide default. **Keep the gate.** (`PendingApprovalsSection` and the
   peak-season *toggle* are correct as-is.)
2. **A personal affordance** — pinning, filtering, a readout about the reader's own work.
   **No gate.** Wiring a convenience to an authority check is the recurring mistake.
3. **Mixed** — a readout bundled with a control. **Split it**, don't open the gate wholesale.

And the deeper pattern, which fired **three times in one week**: FG carries assumptions from
the multi-operator org that never adopted it. Besides role gates, watch for **two-person
handoffs** — the fuel closing→opening relay (`ea1aa0d`) assumed an opener and a closer, and
the class codex (`282d190`) could only learn during registration. **When a feature silently
does nothing, ask whether it is waiting for a second person who does not exist.**

#### ⚠️ The counter-rule: an unreachable module is SCOPE, not a gate (2026-08-25)

The rule above trains a cold reviewer to treat every `isManagement` wrapper as suspect. Run
that instinct one level up — at `ROLE_MODULES` in `src/lib/navigation.ts` — and it produces a
**false positive that a line-check will re-discover forever.** It has already cost one pass.

The finding *looks* airtight: Aaron is `VSA` in the live `profiles` table, the `VSA` row of
`ROLE_MODULES` omits `analytics` and `audits`, `canAccessScreen` therefore returns `false`,
and six `isManagement` gates sit inside `AnalyticsView` on top of that. Eleven readouts he
cannot open, one of them (`WashbayHistorySection`) edited within the week. Every fact true.
**The conclusion is still wrong.**

Aaron, asked directly: *"i don't need analytics. whatever i need from it has been pulled to my
view already or reshaped to how i need it… lots of what isn't available to me are scope
features that rely on data i do not have so i don't include them into my active account."*

So **the nav allowlist is FG's SCOPE mechanism, not its permission mechanism.** It cannot be a
security boundary — the anon key ships in the client and 52 of the 66 policies in
`migrations/schema.sql` are `USING (true)` (counted 2026-10-10; the other 14 scope `profiles` rows,
are `WITH CHECK (true)` inserts, or bind a storage
bucket; none are real access control), so a UI gate protects nothing. What it actually does is
keep him out of rooms built on **data FG structurally does not have**: fleet balance,
turnaround, driver coverage, class dispatch all need the HIR/counter side he has never had
access to (see `reference_fg_data_blind_spots`). Rendering those would produce a screen that is
empty at best and *confidently wrong* at worst — the exact ambiguity FG exists to remove.

**Before reporting an unreachable surface, apply this test:**

1. **Does its data exist in FG at all?** No → correct exclusion, not a defect. Stop.
2. **Has the capability been reshaped into a room he does use?** Washbay history, throughput and
   shift summary all have deliberate counterparts in **My Shift**. Reshaped ≠ missing.
3. **Only if both miss** is it the category-2 bug the table above describes.

Two things this does NOT license. The `isManagement` wrappers on genuinely *personal* readouts
are still the documented bug — the four rows above stand. And the excluded modules are **wired
and working, not dead code**: Aaron's own framing is *"if someone is curious about using FG in
that role, we can create one — everything is essentially wired and good to go."* That is the
"Keep the substrate" insurance clause above, being live rather than theoretical. **Do not
delete an unreachable module as dead weight.**

**The meta-lesson, and the reason this is written down:** an unreachable surface is a
*balance*, not a *contradiction* — two live claims (it exists / he can't reach it) that are
both intentional. The reviewer's reflex is to treat every unresolved thing as broken. Here the
resolving fact lived in memory, not in the code, and no amount of reading `src/` would have
produced it. **When a "finding" rests on what the operator wants rather than on what the code
does, it is a question for him — not a verdict.**

### Domain Enum Protocol — ground the live distribution before you filter on it

Shipped 2026-08-16: `scanHoldLines` filtered `status === 'ACTIVE'`. An out-on-exception hold is
**`RELEASED`** — releasing it is what let the car go out — so the filter excluded the exact case
the request opened with. Live distribution: **9 ACTIVE against 199 RELEASED, of 422**. Four
checks agreed with me and all four were circular: I wrote the filter, I wrote the fixture, I
wrote a highlight for a state the filter made unreachable, and I render-verified on a car I chose
*because* it matched the filter.

**So, when writing or narrowing a filter over a status/enum column:**

1. **Query the live distribution first** (Management API, one statement). A branch matching 2% of
   rows is a finding, not a detail.
2. **Write down which values are IN and which are OUT, and why** — in the code, next to the
   filter. `scanHoldSummary.ts` is the reference.
3. **Never verify on a fixture you chose.** Verify on the case the *operator* described, in
   their words. If the fix erased every real instance, manufacture one — and then **check the
   durable side effect (the row), not the visible one (the toast)**.

## ⭐⭐⭐ UNAPOLOGETICALLY BOUGIE — functional is boring (2026-09-04)


🧂 **THE TEST IS MSG, NOT DECORATION (his words, 2026-09-05: "that's the MSG we've been missing out on").** MSG does not add a flavour, it **deepens the one already in the dish** — so the question is never "is this fancy," it is **am I amplifying something already here, or pinning something on top?** The Stage's weather passed because it added ZERO new data: the code was already arriving and the footer already printed it. **A weather widget would have been garnish.** ⚠️ Garnish is the thing Aaron actively dislikes — a pickle skewered through a burger bun, nuts on a dessert, a burger built taller for no reason. **Before reaching for a new feature, ask what FG already knows and does nothing with.**
Aaron, unprompted, after an hour of me arguing him out of a sparkle with a rate table:

> *"there's something we dropped along the way while working on FG. we stopped being unapologetically
> bougie. functional is boring. bougie makes it a little exciting to work on and use."*

**The drift is measurable.** The last commit that used *bougie* as a PRACTICE is `9e92c77`
(2026-07-17) — the bougie eighths fuel slider. **330 commits later**, the word appears only in
comments *about the bougie-toasts ticket*. It went from something FG **was** to something FG has a
**ticket about**. The only occurrence of *delight* in the whole codebase weighs it against restraint.

⚠️⚠️ **AND THE CAUSE IS ME.** Every restraint argument was defensible alone — don't build unasked,
scale the flourish to rarity, five toast call sites, the signal budget, `no HIR scheduled`. **Taken
together they are a gradient**, and they point away from delight. He had to fight for a sparkle in
his own tool.

### What "bougie" actually means here

⭐ It is **his** word and it means an **ELEVATED ORDINARY THING** — the food-court pizza eaten
properly, the sun-chaser kayak. **Not confetti. Not gamification.** A plain thing made with more care
than it strictly needed. The eighths fuel slider is the reference implementation: a `<select>` would
have worked.

### How to apply

1. **Delight is a REQUIREMENT, not a reward for finishing the requirements.** *"Bougie makes it a
   little exciting to work on and use"* — note **both** audiences. It is not only for the operator on
   the lot; it is for the two of us building it. A boring codebase is a real cost.
2. ⚠️ **A defensible reason to leave the flourish out is still a reason to leave it out.** Restraint
   arguments are individually cheap and cumulatively total. **If the answer to "should this be nicer"
   has been "not yet" three times running, the answer is wrong.**
3. **Ask it out loud on anything user-facing: what is the bougie half of this?** If there is no
   answer, that is a finding, not a pass.
4. ⭐ **Where restraint genuinely matters — an honest signal, a real accessibility floor — make it a
   SWITCH, not a veto.** The `sparkles` pref is the pattern: he gets the version he asked for, the
   restrained version is one tap away, and nobody has to win the argument.

⚠️ **This section is documentation, and documentation is exactly what failed for Button language
three days after it was written.** So it is not a rule to remember — it is a question to ask at
review: *is this only correct?*

## Button language — write it down, because neither of us remembered

Aaron, 2026-08-30, on two black buttons in My Shift: *"action buttons in FG are yellow (other than
the code red button in the movement log) two here are black. breaking the design language"* — and
then, asked which way the rule ran: *"i don't remember if it was my call or a past you's
recommendation."*

**Neither of us knew.** The convention was real and consistently followed in 62 places across 57
files, and it existed **nowhere in writing**, so it could only be recovered by grepping and guessing
at intent. That is the actual defect; the two buttons were a symptom.

| Where | Colour | Example |
|---|---|---|
| A primary action **on the page** | `bg-fg-yellow` + `hover:bg-fg-yellow-hi`, `text-gray-900` | Save Fuel Readings · Save Summary · Download PDF |
| A commit **inside a modal / action sheet** | `bg-gray-900 dark:bg-gray-100` | Fill Schedule · Add to Roster · Request PTO |
| A **selected state** in a picker or toggle | `bg-gray-900 dark:bg-gray-100` | ClockPicker · ScheduleFilterBar · ClassChipPicker |
| **Destructive / code-red** | red | the Movement Log emergency action |

⚠️ **The middle two rows look identical and are different rules.** A black *button* is a sheet
commit; a black *chip* is "this one is chosen". Do not sweep one into the other — 12 of the 22
`bg-gray-900` sites are selected-states and are correct as they are.

⚠️ **Yellow needs DARK text.** It is a light background; white text on it is unreadable.

⚠️ **What the code actually does, measured 2026-10-10 (line-check) — this table was ahead of it:**

- **Dark text on yellow is spelled two ways.** `text-black` on 50 yellow surfaces (`PrimaryAction`
  among them) and `text-gray-900` on 31. They are indistinguishable on screen, so neither is a defect —
  but the row above names only one, and a reviewer holding it will "find" fifty violations. Do not
  sweep one into the other for its own sake; pick whichever the file you are in already uses.
- **A selected CHIP is yellow in more places than it is black.** `bg-fg-yellow border-fg-yellow` marks
  the chosen one in 14 files — the Fleet class and health pills, `HoldKindPills`, the key count, the EV
  boxes, Lost & Found, the zone map. The black selected-state row is true for `ClockPicker`,
  `ScheduleFilterBar` and `ClassChipPicker`. **Both are established; match the siblings on the screen
  you are on.** A filter pill on Holds or Fleet is yellow.
- **Teal is a fourth button colour with three sites** (`AttachUnitNotice`'s attach, `DetailReEvalCard`'s
  Confirm Return, one `ActiveSessionPill` tone). No rule for it is written anywhere, and I could not
  derive one from the three — so it is recorded here as a fact, not a lane. Ask before adding a fourth.

### ⚠️ Yellow TEXT is a different role, and it is a PAIR — not the button token

`text-yellow-600 dark:text-yellow-400` is **attention text on a neutral surface** — 31 coherent
pairs across the app, 23 plain and 8 on hover. It shares a hue with the button fill and nothing else.

**Do not "tokenise" it to `text-fg-yellow`.** I opened a ticket on 2026-08-30 saying the brand token
covered background and border but never text, and treated that as a gap. It is not: `--color-fg-yellow`
is `#facc15`, which is a **button fill** meant to sit under `text-gray-900`. As *text* on white it is
close to illegible — **which is exactly why the light half of the pair is `600`.** Converting the
dark half to the token would leave a half-named pair and invite somebody to "finish the job" by
breaking light mode.

A single CSS custom property cannot express a light/dark pair, so the pair stays raw and stays
written down here instead.

⭐ **Exceptions are dark-only containers.** The sidebar is `bg-green-900`, so a bare
`hover:text-yellow-400` there is correct and needs no light partner.

## Form controls — reach for the primitive, don't rebuild it

Aaron, 2026-08-30, listing the times he had to ask for a behaviour FG already had:

> *"when registering a vehicle, the unit number defaults to numberpad / when editing the model code
> it defaults to uppercase / editing the license plate also displays uppercase, so the VIN should
> have followed the same since its both letters and numbers"* — and then the question underneath:
> *"for consistency should it be a rule that when building something new to check if a design for it
> exists?"*

**A weaker version of that rule was already written twice** — `feedback_check_before_building`
(2026-07-21) says *"before building a new UI control/pattern, grep for the concept first"* — and it
did not fire. The key-tag auditor, built five weeks later, hand-rolled its own `<input>` **and** a
second copy of the register form's 44px key-count row. "Remember to check" is not a rule; it is a
hope, and it fails at exactly the moment you feel confident.

**The rule with teeth, because it is greppable:**

> **A vehicle form control is not a raw `<input>`.** It comes from `src/components/shared/VehicleFields.tsx`.
> If the primitive you need isn't there, **you add it there** — you do not hand-roll it in your component.

| Need | Use | Not |
|---|---|---|
| Plate, VIN last-9, model code, rental class | `CodeInput` (alias `PlateInput`) | a raw input + `autoCapitalize` |
| Unit number, owning area | `DigitsInput` (alias `UnitNumberInput`) | a raw input + `inputMode` |
| Keys on the ring (1–4) | `KeyCountSelector` | four hand-written 44px buttons |
| **Scan a key tag** | **`ScanButton`** (`shared/ScanButton.tsx`) | a hand-rolled `<input type="file">` + yellow `<button>` + 📷 |
| **Which car? (type a plate or unit to FIND one)** | **`VehicleLookup`** (`shared/VehicleLookup.tsx`) + `vehicleForPick` | an `<input>` + an exact `===` / a matcher of your own |

⚠️ The last row was learned twice: born 2026-09-04 (*"its just applied differently"*), then broken by me on 2026-11-10
in the past gas sheet, found on its first real use: *"the field doesn't behave like the other searches so no matching
results coming up"* (`0b3bf104`). Before writing ANY plate or unit box: `grep -rn "<VehicleLookup" src`.

⚠️ **`autoCapitalize="characters"` is not uppercasing.** It steers a *soft* keyboard and does
nothing on a hardware one — and Aaron audits tags from couch command (PC into the TV). Only a
`.toUpperCase()` on the way in actually holds. `CodeInput` does both.

⚠️ **NOT for search fields.** A combined "unit # or plate" lookup must accept letters and serve
search, not vehicle-identity entry. `VehicleFields`' own header says so; don't sweep those in.

⭐ **Why aliases rather than two implementations:** `PlateInput === CodeInput` is asserted in
`tests/components/VehicleFields.test.tsx`. The field-named export says *which field this is* at the
call site; the shared object means the two can never drift into two behaviours.

### ⚠️⚠️ THE RULE WAS WRITTEN DOWN AND BROKEN THREE DAYS LATER — by me (2026-09-02)

The **Button language** section above was created 2026-08-30 *because* the convention lived nowhere
in writing. Its own diagnosis: *"it existed nowhere in writing, so it could only be recovered by
grepping and guessing at intent. That is the actual defect."*

**So it was written down. And on 2026-09-02 I shipped a `bg-blue-600` scan button in My Shift** — a
colour that appears nowhere else in that module — having hand-rolled the button without reading
either section. Aaron caught it off a screenshot: *"is the button a different colour to distinguish
between the other scan a keytag?"*

⭐⭐ **THAT IS A FAILED EXPERIMENT, AND IT IS THE MOST USEFUL THING IN THIS FILE.** Documentation was
the fix we reached for on 08-30; it was applied correctly and completely, and **it did not survive
three days.** The section above already knew why — *"'Remember to check' is not a rule; it is a hope,
and it fails at exactly the moment you feel confident"* — and I proved it against the very section
that says it.

⚠️ **What actually corrected me that night was ESLint**, which refused a `setState` inside an effect
and had it fixed in two minutes. **A rule that FIRES beats a rule you have to remember**, and the
ordering is not close.

⭐ **So the remedy is not a fourth section. It is the row added to the table above:** `ScanButton`
now exists, so the gesture cannot be re-typed wrong — five call sites had already drifted into four
labels and three text weights before anyone noticed, and one of them (`text-black` instead of
`text-gray-900`) was breaking this file's stated rule in the canonical implementation. **Make the
wrong version unavailable rather than detectable.** When the primitive you need is missing, that
absence *is* the bug: add it to `shared/`, do not hand-roll it and promise to remember.

## When a value needs a note to be understood, the value is wrong

2026-08-31. Aaron asked for a key tag to be flagged for retake. The only flag was `'unreadable'` —
whose meaning is *a human could not read this photo* — and that tag is perfectly legible; it was
simply shot before the car was re-plated. Using it "worked": the car landed on the retake watchlist,
which is where it belonged.

⭐ **The tell that the value was wrong was that I had to write a paragraph of prose into `note` to
explain what the flag meant.** *"Key tag photo is STALE, not unreadable — it was shot Aug 19 on the
Alberta plate…"* A flag that needs a footnote is a flag that will be misread by whoever does not get
the footnote, and the whole point of a flag is to survive without me standing next to it.

Migration 134 added `'stale'`, and the prose became unnecessary.

**The rule:** if using an enum value requires you to explain that it does not quite mean what it says,
add the value. Two states sharing one word because their *action* is the same will diverge the first
time the actions differ — here, `unreadable` needs **a better photo of the same tag** and `stale`
needs **a photo of a different tag**. Same queue, opposite errands.

⚠️ Corollary: they still share the queue. Splitting the word does not mean splitting the list.

---

## The 330-Line Cap

**All logic files (`src/components`, `src/hooks`, `src/context`, `src/lib`,
`shared/`, and the `api/` serverless functions + their `api/_lib`) stay under 330 lines.**

This is enforced by ESLint (`max-lines`, counting code lines — blank lines and
comments are skipped). The gate covers `src/**/*.{ts,tsx}`, **`shared/**/*.ts`**, **and `api/**/*.ts`**
(the latter added 2026-08-03, `ticket-api-line-gate` — `fg-chat.ts` had crept to
336 with nothing watching the API layer). The limit exists because FG grew as a proof-of-concept
without a size guardrail and started accumulating god-components; it is now
load-bearing, so the cap keeps complexity from hiding in 500-line files.

- **New files must pass the cap — it is an `error`.**
- File headers and doc comments are free (comments don't count). Business logic is what's capped.
- If you're approaching 330, the answer is almost always extraction, not deletion of documentation.

### Exemptions

`src/types/**` and `src/data/**` are exempt — they're type declarations and
static/mock data, not logic. (`database.types.ts` is generated.)

## When You Approach the Cap

Don't cram. Extract, following patterns already in the codebase:

1. **State + side effects → a hook** in `src/hooks/` or `src/context/`.
   Good examples: `useVehicleOperations` (all vehicle/hold writes), the
   `useOffStandard*` family (`useOffStandardSession`, `useOffStandardTimer`, …),
   `useDriverLiveTrip`.
2. **Pure logic → a lib** in `src/lib/`, separated from I/O.
   Gold standard: `lib/fleet-master.ts` — `buildFleetView` is a pure function,
   `loadFleet` does the fetching and delegates to it. `lib/vehicle-status.ts` is
   the shared status cascade both read and write paths feed through.
3. **A big component → section subcomponents.** Split a long form/view into the
   logical sections it already renders, each its own file.

The component that survives is a thin composition: it calls hooks, renders
sections, and wires them together — it doesn't implement them.

## Grandfathered Debt — burned down (2026-05-31)

The 13-file grandfather list is **gone**. Every logic file in `src/` is now under
the 330-line cap, so the cap is a hard **error** across all of `src/` — there is
no longer a warning tier. The only carve-outs in `eslint.config.js` are the
`src/types/**` + `src/data/**` exemptions and one justified pure-renderer
(`src/components/analytics/ShiftReportPDFSections.tsx`, a flat list of dumb
@react-pdf sections). Do not add new exemptions; new files take the error cap.

## Tests

Tests live in the top-level **`tests/`** tree, mirroring `src/` (e.g.
`tests/lib/fleet-master.test.ts`). Lib coverage is strong — 209 of 218 `src/lib`
modules are tested; the remaining 9 gaps are all IO/glue (`addPersonalEvent`,
`addWhiteboardReminder`, `airportFlipSync`, `audit-export`, `closingInventorySync`, `effieThreadSync`, `fetchShiftIssueLines`, `supabase`, `vsaTripWrite`). When a new pure function
lands in `src/lib/`, add its test under `tests/lib/` in the same commit.
*(A 2026-06-20 line-check caught ~10 pure modules that had trickled in test-less
while this count drifted from 47 → 70 — the rule slips one commit at a time, so
the count above is the canary: if it stops matching
`find src/lib -name '*.ts' ! -name '*.test.ts' | wc -l`, pure logic is going
untested.)*

**Blind spot (narrowed 2026-08-03): the `max-lines` *size* gate now covers `api/`
and `shared/` too — but the test-coverage *canary* still only watches `src/lib`. So pure logic
in `api/_lib` / `shared/` (and inline in `api/*.ts`) is size-capped but still slips test-less
silently.** Rule of
thumb: if a piece of logic is subtle enough that you *hand-verify* it (a shift-day
cutover, a plate-prefix snap, a dedup key), it's subtle enough to deserve a test —
put shared pure domain modules in `shared/` tested under `tests/shared/`, or server-only helpers
in `api/_lib` tested under `tests/api/_lib/` (three older api tests —
`keytagEscalation`, `apiSpend`, `keytag-read-fallback` — sit one level up in `tests/api/`;
search both before calling a module untested). R35 caught
`shiftBusinessDate` inline+untested in `fg-chat.ts` this way (the h23/h24 midnight
footgun was verified by hand, then pinned in a test).

## Effie behavior bugs: a deterministic guardrail beats another prompt rule

When Effie misbehaves (emits `**markdown**`, narrates "drafted" without calling the
tool, mislabels a keytag as damage, mis-snaps a plate), the reflex is to add a prompt
rule. **Prompts are hope; code is a guarantee** — the model is non-deterministic (R36:
the register card rendered on PC but not phone, *same build*, because she called the
tool one time and narrated it the next). The durable fixes of 2026-07-05 were all
deterministic backstops, not prompt rules: `stripForSpeech` (markdown gone from TTS +
display no matter what she emits), `correctManitobaPrefix` wired into `resolveVehicleRow`
(a misread plate resolves regardless), the typed-`confirm` fallback (a pending proposal
fires even if the card never renders). The prompt-only fixes (plain-text instruction,
the "don't narrate an action" leash) FAILED or are unverifiable. **So: reach for a
deterministic guardrail FIRST; if a fix can only be a prompt, call it mitigation, not a
fix, and pair it with a code backstop.** Never claim a prompt-only change is "fixed."

**2026-07-06 continuation:** the vision-draft backstop (`269d9a4`) is the same move — if a
turn ends *claiming* a draft ("Drafted below") but no `propose_*` tool fired, the loop
injects one recovery instruction forcing the call (validated 8/8 by seeding the flaked
state). Two sharper verify lessons from that day:

- **Validate the path the operator ACTUALLY uses — not an adjacent one.** Effie runs TWO
  model paths: **text → Sonnet**, **image → Opus** (`VISION_MODEL`). The Tesla-asset feature
  was "validated on Sonnet" (a *text* register) and shipped — then broke live on the real
  path (a keytag *photo* → Opus vision narrated the draft without calling the tool). For
  anything photo-driven, the validation must exercise the **Opus vision turn**, not a text
  proxy. An adjacent-path pass is not a validation, and "validated" in a commit means the
  real path or it's a lie.
- **Post-deploy verify = hard-refresh FIRST.** FG is a PWA; its service worker serves cached
  chunks until a hard refresh, so a fresh deploy can render OLD behavior even with the new
  footer commit (bit twice 2026-07-06 — the Tesla card and the "via Effie" marker both read
  as "missing" until Aaron cleared storage; the code was correct and in the shipped bundle
  the whole time). Every "here's what to verify" instruction after a deploy must open with
  hard-refresh / clear-storage, or you'll debug a ghost.

**2026-07-20 — the gate is silent at the SDK boundary. `scripts/verify-schedule-vision.ts`
exists because of this.** Two defects shipped in one day on `api/fg-schedule-parse.ts`, both
gate-green, both found by Aaron on the lot:

- `max_tokens` 8192 → 32000 crossed a **client-side SDK guard** (`3600 * max_tokens / 128000
  > 600` ⇒ anything over **21,333** throws *"Streaming is required…"* **before the request is
  sent**). Fix: `.stream(...).finalMessage()`, never `.create()`, above that line.
- The timeout meant to bound it was set in the **per-request** options; the guard reads the
  **client constructor's** timeout (`this._client._options.timeout`). Wrong object, no effect.

**Neither was FG logic — both were the library contract, and the suite only covers code we
wrote, not code we call.** 1,747 passing tests, zero touching the one line that broke; the size
of that number actively created false confidence. **So: any change to a model request's shape
(model, `max_tokens`, streaming mode, timeout placement, tool schema) is unverifiable by the
gate and must be sent for real before it's called done** — `npx tsx scripts/verify-schedule-vision.ts
<sheet>` (manual by design; it costs tokens, so it's out of `gate.sh` and the pre-push hook).
The request lives in `api/_lib/scheduleVisionRequest.ts` so its shape is at least unit-testable,
including the coupling that broke (`SCHEDULE_MAX_TOKENS > SDK_NONSTREAMING_MAX_TOKENS` ⇒ must
stream). **Read `node_modules/@anthropic-ai/sdk/client.js` when an SDK call misbehaves** — both
bugs were obvious in 30 seconds there, after hours of reasoning around them.

Two meta-lessons worth keeping: **(1) sweep a newly-learned constraint BACKWARDS over code you
already shipped, not just forward into what you're writing** — the "use streaming for large
`max_tokens`" guidance was in the API docs read that same session, applied to the new code, and
never checked against the `max_tokens` shipped an hour earlier. **(2) A correct diagnosis is not
a verified fix.** The truncation estimate (10.5–11k) was right — actual `output_tokens` measured
**11,433** — and being right about the *cause* is exactly what supplied the confidence to ship
the *fix* twice without proving it.

> Convention note: lib tests now live **only** under `tests/`, mirroring `src/` —
> the 6 stragglers that were co-located in `src/lib/` were consolidated 2026-06-01
> (`gas-sheet` + `garage-mappers` were merges — each `src/lib` copy covered cases
> the `tests/lib` copy didn't, so they were unioned, not moved). Three more drifted
> back in and were re-consolidated 2026-06-08: `shift-metrics` (unioned — its
> `fleeting_sent`/carry-over/`sentToFleet`-seam cases were unique), `washbay-throughput`
> and `types/index` (clean moves). Keep all new tests in `tests/` — this rule has
> needed re-enforcing twice now, so don't co-locate "just this one."

## Writing data — a write that fails must SAY so

A context write that fails **throws** (or returns `false`); it never updates local state as if it
landed, and it never invents an id for a row the DB refused. Every tap site runs it through
`useWriteGuard` (`src/hooks/useWriteGuard.ts`) and keeps the form (and what he typed) open on failure.
⚠️ This defect has now shipped FIVE times (Reflections 61, 62, `381d708` ×2, and the 09-24 fault
writes: a failed fault insert put a phantom fault on the card, and "Reopen instead" fired into a
`void`; fixed `afee213`). **A seventh, 2026-10-10:** the EV loan ops answered a
failed write with a bare `return`, and `EVAssetsTab` awaited a throwing `addHold` unguarded, which left
the sheet stuck on "Flagging…". ⚠️ Note the age: it was raised by the 09-28 line-check and sat twelve days
because it was reported and never filed. A new writer is checked against this rule before it ships, not after.

## Writing data — the submit lock

Insert-shaped writes (anything that mints a fresh row id) go through
`withSubmitLock(key, fn)` from `src/lib/submitLock.ts`, applied **inside the context
write function** (`addHold`, `addRelease`, `createShift`, `bulkCreateShifts`,
`addIssue`, …) — never re-derived per-form. A React `submitting` state / `disabled`
button flips on the *next* render, so two taps in the same frame both pass and you get
a duplicate row (each insert mints its own UUID, so nothing collides); the synchronous
`Set`-check in `withSubmitLock` closes that window. **State flags are for
spinners/`disabled` only — never the lock.** Key on the logical target
(`hold:${vehicleId}`, `release:${holdId}`, `shift:${userId}:${date}:${type}`). A new
insert form inherits protection by routing through a guarded write fn. Updates and
keyed upserts converge harmlessly and don't need it. *(This lesson recurred three
times — `useState(async)` sweep, the `addHold` shared guard, the app-wide sweep — each
time the fix was "move it to where paths converge.")*

## Fix the class, not the instance — ask "what else has this shape?"

Counted at /reflect 65 (2026-08-27): **seven times in three days** a fix landed on the instance in
front of me and left its twin untouched. None of them changed a signature, so no consumer-sweep was
ever triggered — they were **behaviour fixes and new fields**, and a defect in shared logic has as
many instances as the thing has callers.

- The register form's model code was gated on the codex FAILING, so a **confidently wrong** read
  showed nothing at all. The reported half got fixed; the quieter half stayed (`e040f6f`).
- `one-shot-screen-contract` was titled for a CLASS — *"a one-shot screen must leave the history
  stack"* — and inspected ONE screen. **Its own comment named the second screen and walked past it.**
  Aaron hit the identical bug there a day later (`00526ad`).
- `plateWatch` wrote the principle down — *"never silently rewrite a plate into a different car's"* —
  and the corrector went on rewriting plates Aaron **typed**, in a different caller (`8b63f1e`).
- The odometer learned `mi` on the record CHIP and stayed hard-coded to km on the CAPTURE control he
  actually types into, in the same feature, the same afternoon (`7ed0b8c`).
- `winter_tires` shipped with a reader and exactly one writer — at registration — for a value whose
  entire design point is that it changes twice a year.

**Before shipping a fix, ask it out loud: _what else has this shape?_** Grep the other callers, name
the twin, and say why it does or does not need the same change. Three shapes always worth the grep:

1. **A shared function fixed** → every caller inherited that bug.
2. **A field added** → does it have a reader AND a writer, and can the writer fire more than once?
3. **A rule written into a comment** → it describes a CLASS. Go and find the class.

⚠️ **The DATA version cost real damage.** Re-parenting a hold to another vehicle (2026-08-26) carried
its foreign keys (the release points at `hold_id`) and its storage paths (photos are keyed by hold),
and left a **denormalised copy** — `vehicles.cover_photo_url` — pointing at another car's photo for
sixteen hours. **Foreign keys and paths follow a move; copies do not.** Sweep the data, not just the code.

⚠️ This is **look at the twin and decide out loud**, not *fix everything that rhymes*. A real finding
is still not a mandate — see the LZM533 note history, where three true discoveries produced three
wrong proposals before Aaron scaled it back to what he actually asked for.

---

## Routed props — derive or re-seed, never seed-once

A prop that arrives across a module boundary (a `Screen` prop from `navigate`, a context
value, an event payload) must be **derived from the prop each render**, or **explicitly
re-seeded when it changes**. Never `useState(theProp)` and walk away: `useState` reads its
argument **only at mount**, and navigating to a screen you are *already on* re-renders the
same mounted component — React never remounts, so the new value is silently discarded and
the button looks dead.

**The safe shape** is derivation (`useVehicleHistory(vehicleId)` recomputes every render, so
it cannot go stale). **The unsafe shape** is capture. When you genuinely need editable local
state seeded from a prop, pair the seed with a render-time re-seed — *not* a `useEffect`,
which this repo lints (`react-hooks/set-state-in-effect`) and which costs an extra render
pass with a visible flash:

```ts
const [last, setLast] = useState(prop);
if (prop && prop !== last) { setLast(prop); setLocal(prop); }   // truthy-guard: never blank typed input
```

**Why this rule exists (2026-07-19, `9d1535f` + `e86441b`):** `scanRouterActions` documented
itself as routing "to the module pre-filled." **Five of its six destinations dropped the
payload** — Start trip, Flag/hold, Log lost & found, Register, Register & flag. Only *View
Unit* was safe, because it derives. Two were data-integrity bugs, not cosmetic: a stale
`selectedVehicleId` could put a hold on the **previously scanned car**, and six captured
identity fields could register a vehicle under the **previous car's** unit#, make, model and
year. Every file passed tsc, eslint and 1706 tests — the defect lived only in the *seam*.
**Any new scan/route destination inherits this trap; check it before wiring one up.**

**The sharper trap — a re-seed keyed on VALUE no-ops on a REPEAT (2026-07-21).** The re-seed
above (`prop !== last`) fires once per distinct *value*. That's correct when the prop is a value
to mirror — but a **scan is an EVENT**, and re-scanning the same tag produces an identical string.
So the value-keyed re-seed fired on the first scan and silently no-opped the second: Aaron scanned
LZM531 → Start trip → filled; reset; scanned LZM531 again → empty field (`handleReset` cleared the
field but not the hook's `last`, desyncing them). Register never hit it — it routes a fresh
`scanned` OBJECT (new identity per scan). The fix: a per-scan **`prefillNonce`** on the `Screen`
(monotonic module counter in `ScanRouterOverlay`, NOT per-mount — the overlay unmounts on close),
and the destination re-seeds keyed on the nonce, not the plate: `useRoutedProp(nonce, () =>
setLocal(plate))`. **Rule: if a routed prop is a discrete event (a scan, a "log this now"), key its
re-seed on a per-event nonce, not the payload value — or a repeat of the same payload dies silently.**
*A value-keyed re-seed PASSES the seed-once grep and looks swept while still no-opping the repeat —
the cross-module line-check station must ask not just "is there a re-seed?" but "does it fire on a
REPEAT of the same value?"* (the R46 line-check cleared this seam on the first question and missed
the second.)

## Design Language — One Header, One Action, One Accent

Every module wears the same header and exposes one create-action, so neither
drifts. This is **encoded in two shared components, not just documented** — the
encoding is what makes it hold.

- **`<ModuleHeader title subtitle action />`** (`src/components/shared/`) is the
  one header: bold title, optional gray subtitle, optional top-right `action`
  slot. Use it for every module — don't hand-roll an `<h1>`. The markup had
  already drifted before this consolidated it (Schedule shrank to `text-lg`;
  headers split on `items-center` vs `items-start`).
- **`<PrimaryAction label onClick />`** is the one create-action: a solid yellow
  `+ {label}` pill with baked-in haptics. **Placement:** if the module has a
  search/filter, the pill pairs with it on one row — input left, button right
  (`<div className="flex gap-2">[input flex-1][PrimaryAction]</div>`), co-locating
  "search → not found → add"; otherwise it sits in the ModuleHeader action slot.
  Either way it's the same pill, so every "add a record" reads and behaves the
  same — search-row actions, header actions, and empty-state register CTAs alike.
  (Holds takes it further: the search-row button is `Scan Barcode` until a search
  matches nothing, then it becomes `+ Add to ledger & flag`.)
- **Share is one lane (amber), one behaviour, three encodings.** The
  share-as-text dance — native share sheet → clipboard → `✓ Copied` — lives in
  **`useShareText()`** (`src/hooks/`); nothing re-rolls it. The inline affordance is
  **`<ShareAction build compact? label? />`**: an amber `↗ Share` link (glyph-only
  `↗` when `compact`) whose `build` thunk is deferred so a heavy log isn't assembled
  every render; haptics + `stopPropagation` are baked in (safe on a clickable card).
  The export sheets (PTO, Off-Standard, Shift Report) keep their format pickers but
  their text option is **`<ShareTextButton>`** — the amber block sibling
  (`↗ Plain Text`, `✓ Copied`, optional `loading`) beside a dark PDF button. It's a
  component, not a copied className, so the lane is enforced by existence. It had
  drifted badly — three cards (glyph vs label, gray vs amber) + four export buttons
  each re-rolling the fallback — before this consolidated it.
  `tests/hooks/useShareText.test.ts`, `tests/components/ShareAction.test.tsx`, and
  `tests/components/ShareTextButton.test.tsx` guard the contract.

- **The EV asset check is one control: `<EVAssetCheck>`** (`src/components/movement/`). Two
  checkboxes — ticked = present, unticked = missing — defaulted to present on mount so the normal
  case costs **zero taps**. Six surfaces use it: trip start, driver live, the airport flip, the EV
  Assets tab, quick-add Tesla, and registration. **A cable is a cable whichever screen you're
  standing on.**
  Registration passes **`allowNotChecked`**, and it is the only surface that may: a car can be
  registered off a tag away from its trunk, so *not assessed* (null) has to stay reachable there.
  It's an **escape** ("Didn't check"), never a gate.
  *Why this is written down:* registration shipped its own dialect — a `✓ I checked them` gate in
  front of four Present/Missing buttons — and Aaron found it in use (2026-08-25): *"why is the Tesla
  EV asset registration a different design language… tap to check is redundant. I've already
  checked. I want to register it with the knowledge I have on it."* The constraint was real; the
  private control wasn't. **When a shared control can't express your case, add the state to the
  shared control — don't fork it.** And check the tap arithmetic: an opt-IN gate taxes the common
  case to protect the rare one, which is backwards. Guarded by `tests/components/EVAssetCheck.test.tsx`.

**Colour lanes — never cross them.** Action = `fg-yellow` (the accent: PrimaryAction,
focus rings). Status = red / green / amber (urgency, success, state). Share = amber
(`ShareAction` only — its own affordance, not a status). A red "add" button reads as
a warning; a yellow status dot reads as a control. Keep them apart.

**The accent is a token.** Action surfaces use `bg-fg-yellow` /
`hover:bg-fg-yellow-hi` (`--color-fg-yellow` #facc15 / `-hi` #eab308 in
`index.css`), darken-on-hover. The whole action surface (bg/border/ring) derives
from it — change the brand action colour in one place. Don't reintroduce raw
`bg-yellow-400`; `tests/components/ModuleHeader.test.tsx` guards PrimaryAction
against it. *Not yet tokenised (a later palette pass): readable text-yellow links
(yellow-600/700), soft-tint panels (yellow-50/100/900), native form accent
(accent-yellow). Those are a separate lane for now.*

**Dashed = empty states**, not persistent actions. The dashed-ghost treatment is
the "nothing here yet" placeholder; the persistent create-action is the header pill.

## Quoting Aaron — the convention, and the one way it goes wrong

FG's comments quote things in `*"italic quote"*` form. **That form is used for anything worth
quoting** — his words, another module's header, a ticket. The typography is not a claim.

**The claim is the ATTRIBUTION.** `Aaron, 2026-08-29: *"…"*` or `he genuinely uses …  — *"…"*`
asserts these are his actual words, and that assertion becomes load-bearing: it is what a future
session cites when deciding how a feature should behave.

⚠️⚠️ **NEVER PROMOTE AN ILLUSTRATION TO A QUOTE.** On 2026-07-26 a line-check invented a scenario to
explain a race condition — *"he flips on the phone, adds one on the computer, then picks the phone
back up"* — in a ticket stamped *"never hit live"*. A later session copied that sentence into
`closingInventoryStore.ts` **as his words**, and used it to justify NOT syncing the closing sheet.
He never said it. The design it justified then failed him the first night he used the feature, and
he spotted the fabrication himself by reading the comment: *"probably mis-remembered from a
compaction. i may have used two to test."*

**The tell, and it is reliable:** his real quotes are **first person** — "i", "my", "me" — lowercase,
specific, often with an emoji or a typo. **A quote attributed to him that describes him as "he" is
somebody writing about him**, which is what a review does. Audited 2026-09-06 across all 200 quoted
strings in `src/`: zero remaining cases, and every standing-habit claim reads unmistakably as his.

**When you write a comment:**
- Quoting him → attribute it, date it, and use his words verbatim.
- Your own reasoning, or a scenario you invented → **plain prose, no quote marks**, and no "he".
- Quoting another module or a ticket → say what you are quoting (*"it says in its own header"*).

## Build & Test

⚠️ **THREE things call themselves "the gate". CI is the weakest: it runs neither the flow tests nor the test-placement check.**

| | test placement | lint | `tsc -b` | api non-strict | build | vitest | **flows** |
|---|---|---|---|---|---|---|---|
| `scripts/gate.sh` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **✓** |
| `.git/hooks/pre-push` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **✓** (it is `exec bash scripts/gate.sh`) |
| `.github/workflows/ci.yml` | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | **✗** |

(api non-strict = `api/` type-checked the way Vercel builds it, `080e4409`. CI gained api non-strict + build in `0b8e42df`;
table caught up at the 2026-12-06 line-check.)

⚠️ **The flows run against the LIVE backend, and dev proxies four `/api` functions to the deployed site.** Every flow
takes `test` from `tests/flows/_support.ts`, whose auto fixture cuts non-GET `/api` requests
(`tests/architecture/flow-api-guard.test.ts` enforces the import). Without it, the Start-trip flow drained 15 real cleans
off Erin St and left the bay paused, one push at a time, all green (found 2026-12-06).

**History, because the fix is the lesson.** Until 2026-08-27 the hook inlined tsc/lint/vitest to
mirror CI, so a broken **journey** was invisible to `git push` *and* CI while the hook printed "✓ CI
gate green locally". `e040f6f` (2026-08-26) renamed "Class code" to "Model code", the scan-router flow
spec went red, and it stayed red across **30 commits and two days** until a cold /line-check ran
`gate.sh` by hand (`f86f5f9`). The same day the hook was rewritten to exec `gate.sh` — one
definition of the gate. *(This table kept the old ✗ for pre-push until a 2026-09-14 line-check
caught the doc describing a hole that had already been closed.)*

⚠️ **The hook is NOT tracked.** It lives in `.git/hooks/` (no `core.hooksPath`), so it exists on this
machine only — a fresh clone pushes with no gate at all, and CI still skips the flows.

**So: "gates green" in a commit message means `bash scripts/gate.sh`** — which a normal push now
runs. `SKIP_FLOWS=1 git push` or `--no-verify` has not run the journeys, and the journeys are the only
thing that sees the seam.

```bash
# Run all gates from the repo root (structural — no ambient-cwd risk):
bash /home/ronnie/Kitchen/fleet-garage/scripts/gate.sh

# Or individually:
npx tsc -b           # type check — use -b, NOT --noEmit. The root tsconfig is a
                     # solution file (`files: []`); --noEmit checks zero files and
                     # exits clean, missing real errors. -b follows the references
                     # (src, api, node, AND tests/ as of tsconfig.test.json, 2026-07-22 —
                     # a broken test fixture used to be invisible to this gate entirely).
npx eslint .         # lint — enforces the line cap (0 errors, 0 warnings expected)
npx vitest run       # tests
npm run dev          # dev server
```

### `docs/` is gitignored — it never ships

The `docs/` folder (tickets, specs, the ideas inbox) is entirely gitignored. It's a real,
useful working convention — but a commit message must never say a ticket file "ships with"
or "is part of" a commit, because `git add -A` silently drops it and `git status` shows
nothing. (Caught R48, 2026-07-22: two commit messages referenced
`docs/ticket-keytag-field-provenance.md` as shipped; it was never tracked, in any commit.)
If a ticket needs to be durable/shared, that's a signal it belongs in a memory file or this
CLAUDE.md, not an assumption that `docs/` persists to the remote.

### Visual changes — pre-ship checklist

`tsc`/`eslint`/`vitest` are blind to layout. Before committing any visual change:

- [ ] Dark mode: toggle and spot-check affected surfaces
- [ ] Mobile width (≤375px): no overflow, no cramped labels
- [ ] Alignment: header title and action slot stay on the same baseline
- [ ] Color: action buttons are `bg-fg-yellow`, not raw `yellow-400` or any other tone
- [ ] **Actually look at it** — don't ship visual work pixel-unseen (see below)

**Authed-verify helper — render an authed screen and screenshot it.** With the
dev server up, `node scripts/verify-fg.mjs <path> <name> [clickText]` logs in as
the verify bot (creds in gitignored `.env.local`: `VERIFY_EMPLOYEE_ID` /
`VERIFY_PASSWORD`; the `DIZEE` / GM account), caches the session in `.verify/`
(gitignored), optionally clicks `clickText`, and screenshots `<path>` to
`.verify/<name>.png` for the Read tool. Paths: `/`, `/my-day`, `/schedule`,
`/shift` (alias `/my-shift`), `/lost-and-found`, `/movement-log`, `/audits`,
`/analytics`, `/issue-log`, `/manifest`, `/fleet`, `/effie` — the full map is
`src/lib/screenRouting.ts`. An UNMAPPED path never errors: the app silently
falls back to the last-visited module, which reads as "wrong screen rendered"
(bit 2026-07-16 — `/my-shift` pre-alias rendered My Day and got read as a
landing-pref bug). This is the standing cure for "shipped visual work unseen."
**The helper now covers what it used to miss** (updated at the 2026-11-21 line-check, #7):
- `VW=412` (his phone) or any width, `VH=` for a taller page. The default 1280×900 is a desktop, and the `md:hidden`
  mobile header is invisible there.
- `DARK=1` renders the dark theme by setting the class, with no database write. Playwright's `colorScheme:'dark'` does
  nothing here, because FG's dark mode is class-based.
- `VID=vsa` logs in as the Lead VSA mock, the closest to his role. The default is DiZee (GM), which sees
  management-only screens he never gets. ⚠️ As `VID=vsa`, `/` lands on **My Day** (his landing preference); render
  Holds at `/holds`.
- `IMG=1` loads real photos (blocked by default).
- It launches the installed Chrome, because Playwright's bundled Chromium has old time-zone tables and reads Winnipeg
  an hour early.
History, still the lesson: until the helper grew these, a mobile-only or dark change "verified" on desktop-light was a
ghost. It bit the header mis-tap fix `619fade` (2026-08-11), whose fix lived in the `md:hidden` header.

**Write boundary (DiZee is a mock account, scoped writes OK as of 2026-06-16):**
self-scoped writes are free — anything affecting only DiZee's own numbers
(off-standard, airport flips, own shift/closing logs). Vehicle/hold ops are OK
on **HRZ-prefixed mock vehicles only** (rows in the live `vehicles` table, unit_number starting `HRZ-`), borrow-and-return
(clear/release what you create). Off-limits: real (non-HRZ) vehicles, other
crew's records, destructive ops on real data. Note frontline writes are
role-gated (`isVSA = 'VSA' || 'Lead VSA'`) — the bot's `profiles.role` is set
per the verification at hand.

## Dev/prod header parity — a prod-only trap

`vite.config.ts` `server.headers` (dev) and `vercel.json` `headers` (prod) are
**separate and don't inherit.** A feature depending on a response header can work
in `npm run dev` and be silently dead in prod. This bit Effie's voice: the COOP/COEP
isolation headers `SharedArrayBuffer` (Kokoro) needs were added to `vite.config` on
June 27 but never to `vercel.json` — so `crossOriginIsolated` was `false` on
`fleet-garage.vercel.app` and the voice failed silently for 4 days until someone
tested speech on the *deployed* site (`c5dc30d` added the prod header as
`credentialless`). When you add a header for a feature, add it to **both**, and
verify on the deploy — `curl -sI https://fleet-garage.vercel.app` + a fresh-browser
(no-SW) load evaluating the runtime effect. The authed-verify helper renders **dev**
and will **not** catch a prod-only header gap. (PWA caveat: the SW caches the shell,
so a returning client serves the old headers until the SW updates — hard-refresh to
verify now.)

## A Playwright trap: `setOffline` does not stop your own routes (found 2026-10-18)

`context.setOffline(true)` blocks the NETWORK, but a `page.route`/`context.route` handler still answers the request
before it gets there. Simulating the parkade (offline taps that must queue) with a route that fulfils, plus setOffline,
made every tap "succeed" and the queue look broken. **To kill a request you intercept, abort it in the handler**
(`route.abort('internetdisconnected')`) behind your own offline flag. A harness that lacks the ingredient (here, a dead
network) cannot cook the bug, and one that fakes it wrongly cooks a different one.

## Stack

- React + TypeScript (strict) + Vite + Tailwind
- Supabase (Postgres + auth + storage); migrations live in top-level `migrations/` (058+), **not** `supabase/migrations/`
- PWA (no OAuth redirects)

## A new table — four parts, not three (Supabase change, effective 2026-10-30)

From **October 30, 2026** Supabase stops auto-granting Data API access to new tables in `public`
([changelog 45329](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)).
Every table that exists today keeps its grants — **nothing to backfill.** But a table created after
that date without an explicit `GRANT` is invisible to the client: it works in SQL and the app says
it does not exist, which is a miserable thing to debug from the lot.

Until now, every new table got `ALL` for `anon`, `authenticated` and `service_role` by default
(checked on `148_lookup_recents`). So FG's posture is preserved by granting it explicitly:

1. **The numbered migration file first** (`migrations/NNN_*.sql`) — never a raw Management-API table.
2. **RLS on + the allow-all policy** — FG's standard trusted-crew posture.
3. **The grants**, in the same migration:
   ```sql
   grant select, insert, update, delete on public.<table> to anon, authenticated;
   grant all on public.<table> to service_role;
   -- only if the table has a serial/identity column:
   grant usage, select on sequence public.<table>_<col>_seq to anon, authenticated;
   ```
4. **`gen:types` + `gen:schema`** — the typed client and the snapshot.

⚠️ RLS decides which ROWS a role sees; a GRANT decides whether it may touch the TABLE at all. They
are two different layers, and after Oct 30 a table with a perfect policy and no grant is still shut.
