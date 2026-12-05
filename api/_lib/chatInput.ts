// Pure input validation + sanitization for POST /api/fg-chat.
//
// Long shifts routinely run past 60 in-memory turns (the saved thread trims to 40,
// while the live thread in useFgAssistant.ts grows uninterrupted). Rejecting at 60
// would break Effie mid-shift, so we TRIM to the most recent MAX_CHAT_MESSAGES
// (dropping any leading assistant turns so the conversation still starts with a
// user turn as Anthropic requires) and only 400 on truly malformed payloads.
import type Anthropic from '@anthropic-ai/sdk';

export const MAX_CHAT_MESSAGES = 60;
export const MAX_CHAT_IMAGES = 20;
export const MAX_CALL_SIGN_LEN = 32;

export type ValidatedMessages =
  | { messages: Anthropic.MessageParam[] }
  | { error: string };

/**
 * Validate message array shape/roles, then trim long threads to the latest
 * MAX_CHAT_MESSAGES starting on a `user` turn.
 */
export function validateChatMessages(raw: unknown): ValidatedMessages {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { error: 'No messages provided.' };
  }
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      return { error: 'Invalid message format.' };
    }
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (role !== 'user' && role !== 'assistant') {
      return { error: 'Invalid message role.' };
    }
    if (typeof content !== 'string' && !Array.isArray(content)) {
      return { error: 'Invalid message content.' };
    }
  }
  const all = raw as Anthropic.MessageParam[];
  const trimmed = all.length > MAX_CHAT_MESSAGES ? all.slice(-MAX_CHAT_MESSAGES) : all.slice();
  while (trimmed.length > 0 && trimmed[0].role !== 'user') {
    trimmed.shift();
  }
  if (trimmed.length === 0) {
    return { error: 'No user message provided.' };
  }
  return { messages: trimmed };
}

/**
 * Clean a user-supplied call sign before interpolating it into the system prompt.
 * Strips control characters, newlines, quotes, backslashes, and angle brackets,
 * collapses spaces, and caps length to MAX_CALL_SIGN_LEN.
 */
export function sanitizeCallSign(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\p{Cc}\p{Cf}"'`\\<>]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CALL_SIGN_LEN)
    .trim();
}
