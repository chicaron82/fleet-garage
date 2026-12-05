// Shared auth + cost-gate middleware for the Anthropic-backed Vercel endpoints
// (api/fg-chat.ts, api/keytag-read.ts, api/fg-schedule-parse.ts).
//
// All three run on a personal Anthropic key and read Supabase as the signed-in
// crew member (RLS-scoped JWT, never service-role). Centralising the method,
// env, Bearer JWT verification, and allowlist check here keeps all three doors
// identical and removes ~30 lines of copy-pasted boilerplate per handler.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isAllowed } from './assistantAccess.js';

// Minimal shapes of the Vercel Node serverless req/res — only what the assistant
// handlers touch. Hand-typed instead of depending on @vercel/node, whose transitive
// deps carried CVEs into the committed lockfile for what is purely build-time typing.
export interface AssistantHttpRequest<Body = Record<string, unknown>> {
  method?: string;
  headers: { authorization?: string };
  body?: Body;
}

export interface AssistantHttpResponse {
  headersSent?: boolean;
  writableEnded?: boolean;
  setHeader(name: string, value: string): void;
  status(code: number): AssistantHttpResponse;
  json(body: unknown): void;
  end?(chunk?: string): void;
}

export type AssistantAuthResult =
  | { ok: true; apiKey: string; supabase: SupabaseClient; userId: string; employeeId: string }
  | { ok: false };

/**
 * Validate HTTP POST, required env vars, Supabase Bearer JWT, and allowlist.
 * On failure, writes the appropriate 405/500/401/403 JSON response and returns `{ ok: false }`.
 */
export async function authenticateAssistant(
  req: AssistantHttpRequest<unknown>,
  res: AssistantHttpResponse,
): Promise<AssistantAuthResult> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return { ok: false };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!apiKey || !supabaseUrl || !supabaseAnonKey) {
    res.status(500).json({ error: 'Assistant is not configured.' });
    return { ok: false };
  }

  // Require the caller's Supabase session — reads run as this crew member (RLS).
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Not authenticated.' });
    return { ok: false };
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Verify JWT signature (a forged token can't reach a billable Claude call) and check
  // the employee ID (before @fleet-garage.internal) against the fail-closed allowlist.
  const { data: userData, error: userErr } = await supabase.auth.getUser(authHeader.slice(7));
  if (userErr || !userData.user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return { ok: false };
  }

  const employeeId = (userData.user.email ?? '').split('@')[0];
  if (!isAllowed(employeeId, process.env.VITE_FG_ASSISTANT_ALLOWED_EMPLOYEE_IDS)) {
    res.status(403).json({ error: "The assistant isn't enabled for this account." });
    return { ok: false };
  }

  return { ok: true, apiKey, supabase, userId: userData.user.id, employeeId };
}
