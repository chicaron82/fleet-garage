// THE KEY-TAG READ, as a function — so the HTTP endpoint and Effie's overflow tool are the SAME
// reader.
//
// ⭐⭐ WHY THIS FILE EXISTS. Aaron, 2026-09-08, on logging a stack of tags through the chat and
// finding the record still empty: *"anything that reads keytags shouldn't be tossing out valuable
// info"*. The fix needed the chat path to read a tag properly — and the obvious shortcut was to let
// the chat model transcribe the tag itself, since it already sees the photo. He rejected that:
// *"b properly. season it right take your time with the cook."*
//
// ⭐⭐⭐ HE WAS RIGHT, AND THE REASON IS IN THIS FILE'S OWN NUMBERS. The read is not "ask a model
// what the tag says" — it is a two-tier escalation measured on 40 real tags, a fleet-corroboration
// check that decides whether to escalate, a spend ledger, the curated codex, the taught codex, and
// rental-class learn/infer with a human pin outranking the tag. A second reader would have had none
// of it while writing the same table.
//
// ⚠️ It lived inside the HTTP handler, which is why it could not be reused and why
// `api/keytag-read.ts` had grown to 378 lines against a 330 cap. Extracted 2026-09-09: the endpoint
// keeps auth, parsing and status codes; everything that IS the read lives here.
import Anthropic from '@anthropic-ai/sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { shouldEscalate, corroborates, hasIdentityKey, plateKey, unitDigits } from './keytagEscalation.js';
import { normalizeOwning } from '../../shared/owningArea.js';
import { normalizeVinLast9 } from '../../shared/vinLast9.js';
import { lookupVehicleClass, normalizeClassCode, classCodeFromRead, isAmbiguousClassCode, isTeachableClassCode, hybridFromRentalClass, hybridFromModel } from '../../shared/vehicleClassCodex.js';
import { resolveRentalClass, isCodeShapedClass } from '../../shared/classPin.js';
import type { KeytagRead } from '../../shared/keytagRead.js';
import { priceUsage } from './apiSpend.js';
import { recordSpend } from './recordSpend.js';
import { normalizeTagColour } from './tagColour.js';

// ── Two-tier reading ────────────────────────────────────────────────────────────────────────────
// FIRST pass is cheap. Only a read FG can't check against the fleet pays for the strong model.
// Measured on 40 of Aaron's real tags (2026-08-18, see api/_lib/keytagEscalation.ts for the full
// numbers): haiku resolves to the right car 97.5% of the time, but is only 87.5% on the plate —
// and opus was perfect on all 13 tags haiku found hard, 13-0. So the strong model IS better; it
// just isn't worth 5.4x on a scan whose answer the fleet already knows.
const FAST_MODEL   = 'claude-haiku-4-5';
const STRONG_MODEL = 'claude-opus-4-8'; // a smudged/angled tag → the strong vision model.

// ⭐ AVAILABILITY IS A DIFFERENT REASON TO CHANGE MODEL THAN QUALITY, and FG only had the second one.
// Aaron, 2026-08-27, after a shift of it: *"the scanner was down… that was happening a lot for me
// today"* — and the message he named was "the scanner is busy right now", which has exactly one
// source: this file returning 503 on a transient Anthropic failure. Not a bad photo, not his network.
// The fast model was saturated.
//
// ⚠️ AND HE HAD ALREADY BEEN RETRIED FIFTEEN TIMES. The SDK does 4 with backoff, the client does 3 on
// top. More retrying was never the fix — it would only make him wait longer for the same answer. But
// a DIFFERENT MODEL IS A DIFFERENT CAPACITY POOL, and the escalation path was sitting in this very
// file, gated on whether the read corroborated against the fleet — a branch a thrown call never
// reaches.
//
// ⚠️ NOT the strong model for this. Opus on the availability path puts the most expensive model on
// the branch that fires most often, which is [[feedback_shared_budget_is_a_shared_resource]] waiting
// to happen. Sonnet is what this codebase already names FALLBACK_VISION_MODEL in
// api/_lib/scheduleVisionRequest.ts, for precisely this job.
const FALLBACK_MODEL = 'claude-sonnet-5';

/** Is this the model being unavailable, rather than the photo being unreadable? */
function isTransient(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  return status === 529 || status === 503 || status === 429 || /overload/i.test(msg);
}

// ⭐ EXPORTED so a probe can measure the REAL read. A script that copies this prompt measures a
// copy, and the first time the two drift the measurement quietly becomes fiction — which is the
// whole reason Aaron's "how much API would this cost" question needed a number from the ledger
// rather than an estimate.
export const PROMPT = `You are reading a photo of a Hertz vehicle KEY TAG. It may be PRINTED or HANDWRITTEN — read whichever fields are present and report them exactly as shown. Never guess or invent; leave a field empty if it isn't there or isn't legible. Handwritten tags vary a lot and often carry FEWER fields, in any order or style — read the ones you find and blank the rest. A missing field is normal, not a failure.

⚠️ THE TAG MAY BE ROTATED. Photographed on a bench or in a lap, the label often lands sideways or upside down — its text running vertically up or down the frame, or inverted. Read it in ITS OWN orientation: turn the label mentally until the printed lines read left-to-right, then read them. A rotated tag is an ordinary tag, not an unreadable one, and it is the NORMAL case for a photo taken from a camera roll rather than held up to the lens.

Fields the tag MAY carry (read the ones present):
- OWNING CITY + OWNING AREA + RENTAL CLASS — the top line carries all three, report them separately:
  • OWNING CITY: the branch's CITY NAME printed above or beside the number ("WINNIPEG", "CALGARY", "HALIFAX", "VAN DTG"). Report it exactly as shown, even partially — if it is cropped or cut off, report the letters you can actually see and nothing more. Never complete it from the number, and never infer a city you cannot read.
  • OWNING AREA: the 4–5 digit branch number that owns the vehicle ("08199", "8193"). Report the digits.
  • RENTAL CLASS: the short 1–3 char size/type group beside it ("Q4", "P4", "T", "L2", "B").
  Printed: "WINNIPEG / 08199  Q4" → owningCity "WINNIPEG", owningArea "08199", rentalClass "Q4". Handwritten: "8199  B" → owningArea "8199", rentalClass "B", owningCity "". Do NOT put the branch number in rentalClass, and do NOT put the city in either.
  ⚠️ LABELLED tags are different. Some printed tags (US cars, older branches) have NO city header and instead list each field under a heading — "Own Area", "Veh #", "Lic #", "Model", "Color-YR", "Last9vin", "Class". On these, the single letter printed after the owning number ("01198  O") is a REGION MARKER, never the rental class — ignore it. The rental class is the value on the "Class" line ("Class  Q4" → rentalClass "Q4"). Example: "Own Area 01198 O … Class Q4" → owningArea "01198", rentalClass "Q4", owningCity "".
- UNIT NUMBER: the vehicle number. Printed labels it "Veh #"; handwritten is often a bare ~7-digit number in digit groups. Join the groups (e.g. "542 4882" → "5424882").
- LAST 9 OF THE VIN: printed tags label it "Last9vin:" and print exactly NINE characters (shaped like "0XX111111" — a check digit, a year letter, then seven more). Report those nine EXACTLY as shown, with no spaces. It is the last nine of the VIN, never the whole VIN — do not pad it, extend it, or infer the missing characters. VINs never contain the letters I, O or Q, so a character that looks like one is a 1 or a 0. Handwritten tags rarely carry it; leave it empty when absent. ⚠️ The shape above is an ILLUSTRATION, never a value to output. If you cannot read the nine characters on THIS tag, return an empty string. An empty field is correct; a remembered example is a fabricated vehicle identity.
- LICENSE PLATE: printed as "Lic Plate"; handwritten is often just the plate itself (letters+digits, e.g. "LUR243").
- MAKE / MODEL — the real difference between the formats:
  • PRINTED tags with a city header do NOT write the make/model — they print a 4-char CLASS CODE ("CCVL", "CVRS") resolved to a model elsewhere. Report it as classCode; leave make/model empty. ⚠️ A class code CAN CONTAIN A DIGIT: "CM3L 22" (a Tesla Model 3) is a class code and a year, exactly like "CCSE 26". A digit inside the four characters does not make them a model name, a year or an option; report all four as classCode.
  • LABELLED tags print the model NAME on the "Model" line ("TUCSON", "Model Y", "COMPASS") and carry NO class code. Report it as model, exactly as printed; leave classCode empty — a model name is never a class code.
  • HANDWRITTEN tags usually write the MODEL directly ("versa", "Elantra") with NO 4-char code. Report model as written, and make only when it's unambiguous from that model (Versa→Nissan, Elantra→Hyundai, Camry→Toyota); leave classCode empty.
- MODEL YEAR: printed on the class line ("CCVL 25" → 2025); handwritten a 2-digit year by the model ("25 versa" → 2025).
- COLOUR: printed tags use the FIRST THREE LETTERS of the colour word — WHI→White, BLA→Black, GRA→Gray, GRE→Green, SIL→Silver, BLU→Blue, RED→Red, BRO→Brown, ORA→Orange, PLU = Blue (it is Kia's "Pluton Blue" — the code is the first three letters of the MANUFACTURER'S name for the colour, which is why it is not Plum). ⚠️ An unlisted 3-letter code: report it AS-IS, unexpanded — do NOT guess a colour from the letters. PLU is the proof: expanding it "by the rule" gives Plum and the car is blue. Handwritten tags write a plain word ("Blue"). GRA/GRE and BLA/BLU differ by a single character, so READ the code — never infer a colour from the car, and never from the KEYS or FOB in the photo (an orange fob beside a tag printed BLA was read as Orange). Report the colour name.
- BODY STYLE: e.g. "4DR", if present. Ignore other scribbles (options like "AC L1", stall/location notes).

Push through an angled, low-contrast, handwritten, or partial tag and read what you can. Only if the image is NOT a key tag at all, call report_keytag with everything empty. Call report_keytag with what you read.`;

export const REPORT_TOOL: Anthropic.Tool = {
  name: 'report_keytag',
  description: 'Report the fields read off the vehicle key tag.',
  input_schema: {
    type: 'object',
    properties: {
      plate: { type: 'string', description: 'License plate ("Lic Plate"), exactly as printed. "" if not legible.' },
      unitNumber: { type: 'string', description: 'Unit number ("Veh #"), digit groups joined. "" if not legible.' },
      vinLast9: { type: 'string', description: 'The NINE characters printed after "Last9vin:", exactly as shown, no spaces. Never the full VIN and never padded. "" if not present or not legible.' },
      classCode: { type: 'string', description: 'The class-line letters, e.g. "CCVL". "" if not legible, and "" on a LABELLED tag, which prints a model name instead.' },
      rentalClass: { type: 'string', description: 'The rental class beside the branch number up top, e.g. "Q4", "P4", "T", "B" — or, on a LABELLED tag, the value on the "Class" line (the letter after its owning number is a region marker, not the class). "" if not legible.' },
      owningArea: { type: 'string', description: 'The 4–5 digit OWNING branch number on that same top line, e.g. "08199", "8193". Digits only. "" if not legible.' },
      owningCity: { type: 'string', description: 'The branch CITY printed on that same top line, e.g. "WINNIPEG", "CALGARY", "HALIFAX", "VAN DTG". Exactly as shown — report a partial reading if it is cropped, and never complete or infer it from the number. "" if absent or not legible.' },
      make: { type: 'string', description: 'Make — ONLY when written on the tag (handwritten) or unambiguous from a written model (Versa→Nissan). "" on a printed tag (make is derived from the class code downstream).' },
      model: { type: 'string', description: 'Model — when written DIRECTLY on the tag: handwritten (e.g. "Versa") or the "Model" line of a LABELLED tag (e.g. "TUCSON"). "" on a tag that prints a class code (derived from it).' },
      year: { type: 'integer', description: 'Model year from the class line (e.g. 2025). 0 if not legible.' },
      color: { type: 'string', description: 'Colour name mapped from the code (WHI→White…). "" if not legible.' },
      bodyStyle: { type: 'string', description: 'Body style from the colour/body line (e.g. "4DR"). "" if none.' },
    },
    required: [],
  },
};

interface RawKeytag {
  plate?: string;
  owningArea?: string;
  owningCity?: string;
  unitNumber?: string;
  vinLast9?: string;
  classCode?: string;
  rentalClass?: string;
  make?: string;
  model?: string;
  year?: number;
  color?: string;
  bodyStyle?: string;
}

/** Normalize the tool output → KeytagRead: empty strings → undefined, 2-digit year → 4-digit. */
/**
 * ⚠️⚠️ EVERY LITERAL THIS PROMPT SHOWS THE MODEL AS AN EXAMPLE.
 *
 * On 2026-08-29 a 158-photo VIN backfill wrote `9TR289777` onto THREE different cars, and a check
 * for duplicate VINs is the only reason anyone noticed. That string is the sample value printed in
 * this file's own LAST 9 OF THE VIN instruction: when the model could not read the field, it echoed
 * the example. `8NF258345` — the other sample — had been sitting on LJF679 since 2026-08-25 from an
 * earlier backfill, so the pathway had been writing fiction into the fleet for four days.
 *
 * ⭐ The prompt now says not to echo an example, and that instruction is a WISH. This set is the
 * MECHANISM: a read equal to a documented sample is treated as unread, whatever the prompt says and
 * whatever a future model does with it. A value that appears in the instructions can never be
 * evidence, because the model was shown it.
 *
 * ⚠️ VIN values only, deliberately. The other examples are drawn from REAL cars — unit `5424882` is
 * LUR243's actual number — so blanking those would discard true readings. That is also precisely why
 * an echoed example is so hard to spot: it looks exactly like fleet data.
 */
const PROMPT_EXAMPLE_VINS: ReadonlySet<string> = new Set(['9TR289777', '8NF258345']);

export function toKeytagRead(input: unknown): KeytagRead {
  const r = (input ?? {}) as RawKeytag;
  const s = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);
  let year: number | undefined;
  if (typeof r.year === 'number' && r.year > 0) year = r.year < 100 ? 2000 + r.year : r.year;
  const rawClass = s(r.rentalClass)?.toUpperCase();
  // A known code the reader filed under MODEL is still the code (0AN391's "CM3L", 2026-09-25) — and
  // so is one it filed under the RENTAL CLASS (0EZ443's "CK4L", scanned 2026-09-29, found 10-01).
  const classCode = classCodeFromRead(s(r.classCode), s(r.model)) ?? classCodeFromRead(undefined, rawClass);
  // ⚠️ A model code in the class slot is NOT a class: it is dropped here so it can never be stored on
  // the car or taught to `class_code_rental_class` (it was: `CK4L → CK4L`). Nothing is lost — the
  // value is the model code, and it is kept as one on the line above. See classPin.isCodeShapedClass.
  const rentalClass = isCodeShapedClass(rawClass, classCode) ? undefined : rawClass;
  // Resolve the class code → make/model here (the codex is server-side). An unknown code
  // leaves make/model empty — the caller then asks, exactly as Effie does in chat.
  const vc = lookupVehicleClass(classCode);
  return {
    plate: s(r.plate),
    unitNumber: s(r.unitNumber),
    // Normalized to the write's own rule, so an unusable partial never leaves this function
    // wearing the shape of an identity key. '' → undefined.
    // ⚠️ An echoed example is not a reading — see PROMPT_EXAMPLE_VINS above.
    vinLast9: (() => {
      const v = normalizeVinLast9(r.vinLast9) || undefined;
      return v && PROMPT_EXAMPLE_VINS.has(v) ? undefined : v;
    })(),
    classCode,
    rentalClass,
    // Normalized here (leading zero stripped) so the stored value is one shape regardless of
    // whether the tag printed "08199" or "8199".
    owningArea: normalizeOwning(r.owningArea) || undefined,
    // ⚠️ RAW, and deliberately NOT normalised against the number. The city's whole job is to be
    // INDEPENDENT evidence for the owning area — reconciling them here would destroy the one thing
    // that makes it useful. `checkOwningCity` compares them and a person decides.
    owningCity: s(r.owningCity),
    // Printed tag: make/model DERIVED from the class code (codex wins). Handwritten tag: no code,
    // but the model is written directly — fall back to the read's own make/model.
    make: vc?.make ?? s(r.make),
    model: vc?.model ?? s(r.model),
    // Codex hint first (it names the exact variant); rental class as the fallback that catches a
    // code the codex doesn't know AND a tag printed with the wrong code. One-way: never un-checks.
    // ⭐ MODEL FIRST, then the code, then the class. A model that is only ever a hybrid is a fact
    // about the car; a code is a fact about a printed label, and labels are wrong often enough that
    // Aaron corrects them by hand rather than chase a reprint. All three are one-way — none can
    // ever un-check the box.
    isHybrid: hybridFromModel(vc?.model ?? s(r.model)) ?? vc?.isHybrid ?? hybridFromRentalClass(rentalClass),
    year,
    // ⚠️ The schema asks the model to map the code to a word; 31 live cars proved it does not always
    // comply, so the expansion is enforced HERE rather than hoped for. See `tagColour`.
    color: normalizeTagColour(s(r.color)),
    bodyStyle: s(r.bodyStyle),
  };
}


/** A parsed data-URL image, as `parseImageDataUrl` returns it. */
export interface KeytagImage { mediaType: string; data: string }

/**
 * Read one key-tag photo, all the way through: two-tier model, fleet corroboration, the codices,
 * and rental-class learn/infer. Returns null when nothing usable came back.
 *
 * ⚠️ It WRITES two things and neither is the fleet: the spend ledger, and a learned
 * code→rental-class row. Both are deliberate and both are best-effort — the read must never fail
 * because bookkeeping did. Nothing here touches `vehicles`; deciding what a read means for a
 * vehicle record is the caller's job, through the shipped deciders.
 */
export async function readKeytagPhoto(
  image: KeytagImage,
  supabase: SupabaseClient,
  userId: string,
  apiKey: string,
): Promise<KeytagRead | null> {
  // maxRetries: the SDK backs off + retries transient failures (429 / 500+ / 529 "Overloaded",
  // connection blips) with jitter before giving up — so a busy-Anthropic moment self-heals here
  // instead of bubbling a scary error onto Aaron's shift screen. 4 tries covers a real spike.
  const anthropic = new Anthropic({ apiKey, maxRetries: 4 });
  const askModel = (model: string) => anthropic.messages.create({
    model,
    max_tokens: 1024,
    system: PROMPT,
    tools: [REPORT_TOOL],
    tool_choice: { type: 'tool', name: 'report_keytag' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Read this key tag.' },
          { type: 'image', source: { type: 'base64', media_type: image.mediaType as 'image/jpeg', data: image.data } },
        ],
      },
    ],
  });
  const toolInput = (m: Anthropic.Message) =>
    m.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')?.input;

  // ── Pass 1: the cheap read ──
  // ⚠️ Wrapped, because an OVERLOADED fast model is not an unreadable tag. A throw here used to
  // fall straight to the catch and tell him the scanner was busy, without the other model ever
  // being asked. If the fallback also fails, the original error is re-thrown so the caller still
  // reports honestly — "busy" stays exactly right when everything really is busy.
  let usedFallback = false;
  let fast: Anthropic.Message;
  try {
    fast = await askModel(FAST_MODEL);
  } catch (err) {
    if (!isTransient(err)) throw err;
    console.warn('[keytag-read] fast model unavailable — falling over to', FALLBACK_MODEL);
    fast = await askModel(FALLBACK_MODEL);   // a throw here reaches the caller, as it should
    usedFallback = true;
  }
  // Every call is logged the moment it returns, escalation or not — a failed parse still burned
  // the tokens, and the ledger has to be honest about spend the operator got nothing for.
  // ⚠️ Priced against the model that ACTUALLY ran. A fallback that spends invisibly is the exact
  // defect that drained the account and broke his scanner mid-shift once already.
  const firstModel = usedFallback ? FALLBACK_MODEL : FAST_MODEL;
  const spend = [priceUsage(firstModel, fast.usage)];
  let input = toolInput(fast);
  let read = input ? toKeytagRead(input) : null;

  // ── Can the fleet confirm it? ──
  // Not a confidence score — just "does this land on a car we already have". A matched read is
  // corroborated by an independent record, which beats a second opinion from a bigger model.
  let matched = false;
  if (hasIdentityKey(read)) {
    const plate = plateKey(read?.plate);
    const unit = unitDigits(read?.unitNumber);
    const ors = [plate && `license_plate.eq.${plate}`, unit && `unit_number.eq.${unit}`].filter(Boolean).join(',');
    const { data: hits } = await supabase
      .from('vehicles').select('id, license_plate, unit_number').is('archived_at', null).or(ors).limit(4);
    matched = corroborates(read, hits ?? []);
  }

  // ── Pass 2, only when nothing corroborates it ──
  if (shouldEscalate(read, matched)) {
    const strong = await askModel(STRONG_MODEL);
    spend.push(priceUsage(STRONG_MODEL, strong.usage));
    const strongInput = toolInput(strong);
    // Keep the cheap read only if the strong one returned nothing usable — never downgrade.
    if (strongInput) { input = strongInput; read = toKeytagRead(strongInput); }
  }

  await recordSpend(supabase, 'keytag-read', spend);
  if (!read) return null;

  // The curated codex is tried first (in toKeytagRead). Only when it MISSES do we consult the
  // codes Aaron has taught — so a taught row fills a gap and can never silently override a
  // vetted mapping.
  if (!read.make && read.classCode && !isAmbiguousClassCode(read.classCode)) {
    const key = normalizeClassCode(read.classCode);
    const { data: taught } = await supabase
      .from('vehicle_class_codex').select('make, model').eq('code', key).maybeSingle();
    if (taught?.make) { read.make = taught.make; read.model = taught.model; }
  }
  // Rental-class LEARN + INFER. ⭐⭐ A HUMAN PIN OUTRANKS THE TAG (migration 127) — the rule is a
  // pure function in classPin.ts, because a rule that only exists inline in a handler is a rule
  // nothing can test. Best-effort: learning must never break the read.
  // An ambiguous code (CTAV) names two cars, so it neither infers a class nor learns one. The tag's printed class stands.
  // ⚠️ AND ONLY A FOUR-CHARACTER CODE. A tag clipped by the perforation prints `⌐TXF` for `CTXF`, and
  // on 2026-09-08 that taught `TXF → B4` (FWC4510). Worse, it would re-teach it on every scan of that
  // tag, so the audit card's Forget could never stick. A code that is not code-shaped teaches nothing.
  if (read.classCode && isTeachableClassCode(read.classCode)) {
    const codeKey = normalizeClassCode(read.classCode);
    try {
      const { data: known } = codeKey
        ? await supabase.from('class_code_rental_class')
            .select('rental_class, pinned_at').eq('code', codeKey).maybeSingle()
        : { data: null };
      const decision = resolveRentalClass(known, read.rentalClass);
      if (decision.rentalClass) read.rentalClass = decision.rentalClass;
      if (decision.rentalClassOnTag) read.rentalClassOnTag = decision.rentalClassOnTag;
      if (decision.rentalClassPinned) read.rentalClassPinned = true;
      if (decision.rentalClassInferred) read.rentalClassInferred = true;
      if (codeKey && decision.teach && decision.rentalClass) {
        await supabase.from('class_code_rental_class').upsert(
          { code: codeKey, rental_class: decision.rentalClass, learned_by: userId, updated_at: new Date().toISOString() },
          { onConflict: 'code' },
        );
      }
    } catch { /* learning/inferring must never break the read */ }
  }
  return read;
}

/** Is this the model being unavailable, rather than the photo being unreadable? Re-exported for
 *  the endpoint's status-code choice. */
export { isTransient };
