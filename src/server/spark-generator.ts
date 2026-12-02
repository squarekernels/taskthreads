import { isIdea, type Idea, type Topic } from '../utils/spark';

const prompts: Record<Topic, string> = {
  learn: 'Suggest one useful technical topic a solo developer can learn, with a small hands-on exercise to start.',
  build: 'Suggest one small, practical project a solo developer can build, with a concrete first step.',
  smarter: 'Suggest one practical way a solo developer can improve their workflow, with a concrete action to try.',
};

function completionsEndpoint(base: string): string {
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Invalid LLM configuration.');
  }
  const path = url.pathname.replace(/\/+$/, '');
  if (!path.endsWith('/chat/completions')) {
    url.pathname = `${path || '/v1'}/chat/completions`;
  } else {
    url.pathname = path;
  }
  return url.toString();
}

// A bounded fingerprint preserves the existing opaque cursor contract without
// storing generated ideas in a worker or sending thread data to the provider.
function ideaCursor(idea: string): number {
  let hash = 2166136261;
  for (const character of idea.toLowerCase().replace(/\s+/g, ' ')) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return hash & 65535;
}

export async function generateIdea(topic: Topic, previous?: number): Promise<Idea> {
  const base = process.env.LLM_BASE_URL?.trim();
  const model = process.env.LLM_MODEL?.trim();
  const key = process.env.LLM_API_KEY?.trim();
  if (!base || !model || !key) throw new Error('Missing LLM configuration.');

  const endpoint = completionsEndpoint(base);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'You generate Spark ideas for a personal continuity app. Return only a JSON object with one "idea" string. Give exactly one specific action in one or two short sentences, at most 280 characters. No Markdown, lists, or extra fields. Vary your suggestions.',
          },
          { role: 'user', content: prompts[topic] },
        ],
        response_format: { type: 'json_object' },
        max_completion_tokens: 2048,
      }),
    });
    if (!response.ok) throw new Error('LLM request failed.');
    const completion = await response.json();
    const choice = completion?.choices?.[0];
    if (choice?.finish_reason !== 'stop' || typeof choice?.message?.content !== 'string') {
      throw new Error('Invalid LLM completion.');
    }
    const content = JSON.parse(choice.message.content);
    if (typeof content?.idea !== 'string') throw new Error('Invalid LLM idea.');
    const idea = content.idea.trim();
    const result = { idea, cursor: ideaCursor(idea) };
    if (!isIdea(result) || result.cursor === previous) throw new Error('Invalid or repeated LLM idea.');
    return result;
  } finally {
    clearTimeout(timeout);
  }
}
