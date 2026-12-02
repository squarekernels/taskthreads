# 004 Spark

Status: in progress. Live LLM generation is implemented in the existing server generator. Phone acceptance and deployment of this change remain pending.

Open Spark from the Threads header, pick a topic, and read one action a solo developer can try. “Give me another one” stays on the topic. Spark keeps the last result for each topic during the visit. It never reads the local database.

## Steps

1. [x] **Plan the boundary.** Record the API contract, stub behavior and production hookup below. Verify the SDK 58 router supports API routes, server web output and a native production origin. SDK 58 enables API routes by default with `web.output: "server"`; the native production client requires the Router plugin `origin` to be set to the deployed HTTPS server URL. Development resolves relative fetches from the Expo CLI origin. This project uses server output. ([SDK 58 Router reference](https://docs.expo.dev/versions/v58.0.0/sdk/router.md#configurable-properties) · [API Routes](https://docs.expo.dev/router/web/api-routes/)) The production alias does not exist yet, so configure `origin` after Hosting deployment.
2. [ ] **Implement and check.** Add the Spark stack screen and POST /api/ideas. Use strict input and output checks, bounded calls and a temporary per-instance limit. The initial sample generator is replaced by live generation in step 4. Run route checks, export the API routes, run lint and typecheck. On the phone, open Spark from Home, try all three topics and ask twice for another idea. Check rapid taps, offline retry, navigation back and the existing Threads screen.
3. [ ] **Production verification.** Deploy the updated API to the existing Expo Hosting project using the steps below. Verify a request on the production alias and in the native app.
4. [x] **Replace the stub with live generation.** Read the three server environment variables, normalize the chat-completions URL, and make one fetch per request with topic-specific prompts, JSON output, a 2,048-token cap and a 15-second timeout. Validate the idea and fingerprint it into the existing cursor. Reject repeated, malformed, truncated and failed completions through the existing generic 502 response. Automated provider and API checks, six live provider requests (two per topic), lint and typecheck pass. Phone check remains separate: try all topics and another idea on each.

## Manual provider and hosting hookup

1. The configured provider uses the OpenAI-compatible chat-completions contract. The generator uses `max_completion_tokens: 2048`, allowing room for model reasoning as well as the short visible idea. See the [provider reference](https://console.groq.com/docs/api-reference#chat-create) and the decision below. Recheck parameter compatibility when changing providers or models.
2. The existing server-only generator reads `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` at request time. A base such as `/openai/v1` gets `/chat/completions` appended; a complete endpoint is preserved, including query parameters. A bare origin defaults to `/v1/chat/completions`. It sends Bearer authorization, fixed topic prompts and JSON mode. There is one upstream attempt, a 15-second timeout and no sample fallback. Valid ideas contain 1–280 characters; the cursor is a bounded content fingerprint used to reject immediate repeats (rare fingerprint collisions also produce a retryable error).
3. Set those three unprefixed variables in ignored .env.local for development and in the project's EAS production environment for Hosting. Use a Hosting-supported server-side visibility (Sensitive for the key). Never prefix the key with EXPO_PUBLIC_ or put it in app config. Check the provider’s account spending controls before enabling a public endpoint. The in-memory limiter resets on cold starts and is independent per worker.
4. Run your dev server with `npx expo start`, scan its QR code in Expo Go, and request an idea. Relative fetches use the device-reachable Expo development origin. If offline, reconnect and tap Retry.
5. Log in with `npx eas-cli@latest login` and check `npx eas-cli@latest project:info`. If unlinked, run `npx eas-cli@latest init --id <existing-project-id>` using the ID from your Expo project settings. Verify the owner and slug.
6. Export and deploy from the project root:
   ```sh
   npx expo export --platform web --api-only
   npx eas-cli@latest deploy --prod --environment production
   ```
7. Copy the stable production https://…expo.app origin reported by Hosting. Set the expo-router plugin's `origin` option in app.json to that URL alongside `apiRoutes`. Build or republish the native JS/config as appropriate for your release. Verify the deployed route before distributing the client:
   ```sh
   curl -X POST 'https://YOUR-PRODUCTION-ALIAS.expo.app/api/ideas' \
     -H 'Content-Type: application/json' -d '{"topic":"learn"}'
   ```
   Expect a validated JSON idea. Repeat with an invalid topic and expect HTTP 400. On a release phone away from the dev server, check that Spark returns a different idea on the second tap.

[API and hosting decision](../decisions/2026-12-02-spark-api.md) · [Expo Router API routes](https://docs.expo.dev/router/web/api-routes/) · [Expo Hosting](https://docs.expo.dev/eas/hosting/get-started/)
