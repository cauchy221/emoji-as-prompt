import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'node:fs';

// The shape of Claude's answer, enforced by the API (structured outputs).
const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    readings: {
      type: 'array',
      items: {
        type: 'object',
        properties: { emoji: { type: 'string' }, meaning: { type: 'string' } },
        required: ['emoji', 'meaning'],
        additionalProperties: false,
      },
    },
    rewrite: { type: 'string' },
  },
  required: ['readings', 'rewrite'],
  additionalProperties: false,
};

// Fills the {{placeholders}} in prompt.md. Read on every call, so edits to the
// prompt take effect without restarting the server.
export function buildPrompt({ profile, messages, draft, start, end, picks }) {
  const meanings = Object.entries(profile.meanings ?? {});
  const values = {
    age: profile.age,
    language: profile.language,
    meanings: meanings.length ? meanings.map(([emoji, meaning]) => `${emoji} = ${meaning}`).join(', ') : 'none',
    conversation: messages.map((m) => `${m.from === 'me' ? 'Me' : 'Them'}: ${m.text}`).join('\n'),
    draft: `${draft.slice(0, start)}<restyle>${draft.slice(start, end)}</restyle>${draft.slice(end)}`,
    emoji: picks.map((p) => `${p.emoji} picked ${p.count} time${p.count > 1 ? 's' : ''}`).join('\n'),
  };
  const template = readFileSync('server/prompt.md', 'utf8');
  return template.replace(/{{(\w+)}}/g, (_, key) => values[key]);
}

// Returns { readings: [{ emoji, meaning }], rewrite }.
export async function restyle(input) {
  const client = new Anthropic(); // uses ANTHROPIC_API_KEY
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
    // If Claude declines (rare), the API retries on a fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: buildPrompt(input) }],
  });
  if (response.stop_reason === 'refusal') throw new Error('Claude declined to restyle this text.');
  const text = response.content.find((block) => block.type === 'text').text;
  return JSON.parse(text);
}
