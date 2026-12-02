import { isIdea, type Idea, type SparkContext, type Topic } from './spark';

export type SparkRequest = { topic: Topic; cursor?: number; context?: SparkContext };

export class SparkRequestError extends Error {
  constructor(public readonly kind: string, message: string, public readonly status?: number) {
    super(message);
  }
}

const backendMessages: Record<string, string> = {
  configuration: 'Spark’s backend is missing its AI configuration. Restart the server after setting the LLM variables.',
  provider_auth: 'The AI provider rejected the backend credentials. Check the server’s API key.',
  provider_model: 'The configured AI model is unavailable. Check the server’s model setting.',
  provider_limit: 'The AI provider is at its limit. Try again in a minute.',
  provider_failure: 'The AI provider could not generate an idea. Try again.',
  provider_network: 'The backend could not reach the AI provider. Try again.',
  timeout: 'The AI provider took too long. Try again.',
  empty_response: 'The AI returned an empty response. Try again for an idea.',
  invalid_response: 'The AI returned an incomplete or unreadable response. Try again.',
  repeated_response: 'The AI repeated your last idea. Try again for a fresh one.',
};

export async function fetchSparkIdea(request: SparkRequest, signal: AbortSignal): Promise<Idea> {
  let response: Response;
  try {
    response = await fetch('/api/ideas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request), signal,
    });
  } catch {
    throw new SparkRequestError(signal.aborted ? 'timeout' : 'network', signal.aborted
      ? 'The request took too long. Check your connection and try again.'
      : 'Couldn’t reach Spark’s backend. Check your connection and that the server is running.');
  }
  let data;
  try { data = await response.json(); } catch {
    if (signal.aborted) throw new SparkRequestError('timeout', 'The request took too long. Check your connection and try again.');
    throw new SparkRequestError('backend', 'Spark’s backend returned an unreadable response. Check the API server and try again.', response.status);
  }
  if (!response.ok) {
    if (response.status === 429) throw new SparkRequestError('rate_limit', 'Spark is taking a breather. Try again in a minute.', 429);
    const code = typeof data?.code === 'string' ? data.code : 'backend';
    throw new SparkRequestError(code, backendMessages[code] ?? `Spark’s backend could not complete the request (HTTP ${response.status}). Try again.`, response.status);
  }
  if (typeof data?.idea === 'string' && !data.idea.trim()) {
    throw new SparkRequestError('empty_response', backendMessages.empty_response, response.status);
  }
  if (!isIdea(data)) throw new SparkRequestError('invalid_response', backendMessages.invalid_response, response.status);
  return { ...data, idea: data.idea.trim() };
}
