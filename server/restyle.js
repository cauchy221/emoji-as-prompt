import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'node:fs';

// Each method has its own prompt in server/prompts/. The "How to rewrite" rules are
// the same in all three, so the only difference is how the tone is given.
const METHODS = ['emoji', 'list', 'typed'];

const READINGS = {
  type: 'array',
  items: {
    type: 'object',
    properties: { emoji: { type: 'string' }, meaning: { type: 'string' } },
    required: ['emoji', 'meaning'],
    additionalProperties: false,
  },
};

// The shape of Claude's answer, enforced by the API (structured outputs).
// The emoji method first says how it read each emoji, then rewrites.
function answerSchema(method) {
  const properties =
    method === 'emoji' ? { readings: READINGS, rewrite: { type: 'string' } } : { rewrite: { type: 'string' } };
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

// Fills the {{placeholders}} in the method's prompt. Read on every call, so edits
// to a prompt take effect without restarting the server.
export function buildPrompt({ method, profile, messages, draft, start, end, picks, tone, instruction }) {
  if (!METHODS.includes(method)) throw new Error(`Unknown method: ${method}`);
  const meanings = Object.entries(profile?.meanings ?? {});
  const values = {
    age: profile?.age,
    language: profile?.language,
    meanings: meanings.length ? meanings.map(([emoji, meaning]) => `${emoji} = ${meaning}`).join(', ') : 'none',
    conversation: messages.map((m) => `${m.from === 'me' ? 'Me' : 'Them'}: ${m.text}`).join('\n'),
    draft: `${draft.slice(0, start)}<restyle>${draft.slice(start, end)}</restyle>${draft.slice(end)}`,
    emoji: picks?.map((p) => `${p.emoji} picked ${p.count} time${p.count > 1 ? 's' : ''}`).join('\n'),
    tone,
    instruction,
  };
  let prompt = readFileSync(`server/prompts/${method}.md`, 'utf8');
  for (const [key, value] of Object.entries(values)) {
    prompt = prompt.replaceAll(`{{${key}}}`, () => value); // a function, so a "$" in a message stays as typed
  }
  return prompt;
}

// Returns { rewrite }, plus readings: [{ emoji, meaning }] for the emoji method.
export async function restyle(input) {
  const client = new Anthropic(); // uses ANTHROPIC_API_KEY
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: answerSchema(input.method) } },
    // If Claude declines (rare), the API retries on a fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: buildPrompt(input) }],
  });
  if (response.stop_reason === 'refusal') throw new Error('Claude declined to restyle this text.');
  const text = response.content.find((block) => block.type === 'text').text;
  return JSON.parse(text);
}
