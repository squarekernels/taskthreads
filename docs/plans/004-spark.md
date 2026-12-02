# 004 Spark

Status: in progress. The first release uses a server-side idea stub. Live generation and production deployment are manual follow-ups.

Open Spark from the Threads header, pick a topic, and read one action a solo developer can try. “Give me another one” stays on the topic. Spark keeps the last result for each topic during the visit. It never reads the local database.

## Steps

1. [x] **Plan the boundary.** Record the API contract, stub behavior and production hookup below. Verify the SDK 58 router supports API routes, server web output and a native production origin. SDK 58 enables API routes by default with `web.output: "server"`; the native production client requires the Router plugin `origin` to be set to the deployed HTTPS server URL. Development resolves relative fetches from the Expo CLI origin. This project uses server output. ([SDK 58 Router reference](https://docs.expo.dev/versions/v58.0.0/sdk/router.md#configurable-properties) · [API Routes](https://docs.expo.dev/router/web/api-routes/)) The production alias does not exist yet, so configure `origin` after Hosting deployment.
2. [ ] **Implement and check.** Add the Spark stack screen and POST /api/ideas. Use fixed server-side sample ideas, strict input and output checks, bounded calls and a temporary per-instance limit. Run route checks, export the API routes, run lint and typecheck. On the phone, open Spark from Home, try all three topics and ask twice for another idea. Check rapid taps, offline retry, navigation back and the existing Threads screen.
3. [ ] **Manual follow-up.** Connect the chosen model and deploy to the existing Expo Hosting project using the steps below. Verify a request on the production alias and in the native app.

## Manual provider and hosting hookup

1. Identify the provider and exact model. Check its chat-completions documentation for the endpoint path and output-token parameter for that model. Record the parameter and source in the decision before enabling paid calls.
2. In the server-only generator, replace the stub with one fetch to the provider’s chat-completions endpoint derived from LLM_BASE_URL. Read LLM_MODEL and LLM_API_KEY from the server environment. Send the key in the Authorization Bearer header. Select prompts by the validated topic. Request exactly one JSON idea with a concrete first action in one or two sentences. Set a hard output cap (start at 128 tokens using the verified parameter), a short timeout and a single upstream attempt. Validate the completion content against Spark’s idea contract. Return a generic retryable error for invalid, repeated or failed completions. Keep the cursor opaque to the client when changing the generator.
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
