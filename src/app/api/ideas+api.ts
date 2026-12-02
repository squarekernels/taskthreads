import { SparkError } from '../../server/spark-error';
import { generateIdea } from '../../server/spark-generator';
import { isCursor, isIdea, isTopic, isSparkContext } from '../../utils/spark';

let resetAt = 0;
let used = 0;

function json(data: unknown, status: number, headers?: Record<string, string>) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export async function POST(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'Send a JSON topic.' }, 415);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON.' }, 400);
  }
  if (!body || typeof body !== 'object' || !isTopic(body.topic) ||
      Object.keys(body).some(key => key !== 'topic' && key !== 'cursor' && key !== 'context') ||
      ('cursor' in body && !isCursor(body.cursor)) ||
      ('context' in body && !isSparkContext(body.context))) {
    return json({ error: 'Choose one of the three Spark topics.' }, 400);
  }

  const now = Date.now();
  if (now >= resetAt) {
    resetAt = now + 60_000;
    used = 0;
  }
  if (used >= 20) {
    return json({ error: 'Try again in a minute.' }, 429, { 'Retry-After': String(Math.ceil((resetAt - now) / 1000)) });
  }
  used++;
  try {
    const idea = await generateIdea(body.topic, body.cursor, body.context);
    if (isIdea(idea)) return json(idea, 200);
    throw new SparkError('invalid_response');
  } catch (error) {
    const failure = error instanceof SparkError ? error : new SparkError('provider_failure');
    if (process.env.NODE_ENV !== 'production') {
      // Never log raw errors, provider bodies, request context or credentials.
      console.warn('[Spark API]', {
        topic: body.topic, code: failure.code, upstreamStatus: failure.upstreamStatus,
        baseConfigured: Boolean(process.env.LLM_BASE_URL),
        modelConfigured: Boolean(process.env.LLM_MODEL), keyConfigured: Boolean(process.env.LLM_API_KEY),
      });
    }
    return json({ error: failure.message, code: failure.code }, failure.status);
  }
}
