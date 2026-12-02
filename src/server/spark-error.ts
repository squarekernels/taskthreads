export type SparkErrorCode =
  | 'configuration' | 'provider_auth' | 'provider_model' | 'provider_limit'
  | 'provider_failure' | 'provider_network' | 'timeout'
  | 'empty_response' | 'invalid_response' | 'repeated_response';

const messages: Record<SparkErrorCode, string> = {
  configuration: 'Spark’s backend is not configured. Please check the server configuration.',
  provider_auth: 'The AI provider rejected the server credentials. Please check the backend configuration.',
  provider_model: 'The configured AI model is unavailable. Please check the backend configuration.',
  provider_limit: 'The AI provider is at its limit. Please try again in a minute.',
  provider_failure: 'The AI provider could not complete this request. Please try again.',
  provider_network: 'The backend could not reach the AI provider. Please try again.',
  timeout: 'The AI provider took too long to respond. Please try again.',
  empty_response: 'The AI returned an empty idea. Please try again.',
  invalid_response: 'The AI returned an incomplete or unreadable idea. Please try again.',
  repeated_response: 'The AI repeated the previous idea. Please try again for a fresh one.',
};

export class SparkError extends Error {
  constructor(public readonly code: SparkErrorCode, public readonly upstreamStatus?: number) {
    super(messages[code]);
  }

  get status() {
    if (this.code === 'configuration') return 503;
    if (this.code === 'timeout') return 504;
    return 502;
  }
}
