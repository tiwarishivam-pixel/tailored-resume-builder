# Round 1: Security and production hardening

Baseline: `9df83e9`. Do these items in order. Tick an item only after its fix, tests, and commit.

## Critical

- [x] 1. Stop magic-link and reset preview leaks
  - Approach: Return the same `{ ok: true }` whether or not the email exists. Include a mailbox preview only when `NODE_ENV` is not production and `ALLOW_AUTH_PREVIEW=true`. In production, never return the link. If SMTP is unset in production, fail closed with 503 and do not issue a usable public preview.
  - Files: `src/lib/auth/mail.ts`, `src/app/api/account/magic/route.ts`, `src/app/api/account/reset/route.ts`, signup/verify callers if they also return preview, `.env.example`, `README.md`
  - Test: preview is omitted unless the dev flag is on; missing and existing emails get the same JSON shape; production path does not include the token.

- [x] 2. Reject invalid bearer tokens instead of falling back to the cookie session
  - Approach: If an `Authorization` header is present, CSRF may skip cookie checks only after the bearer token is validated. An invalid bearer returns 401 and never uses the session cookie. Confirmed live bug: `POST /api/applications` with `Authorization: Bearer invalid` returned 200.
  - Files: `src/lib/auth/csrf.ts`, `src/lib/auth.ts`
  - Test: regression that an invalid bearer plus a valid session cookie is 401 on a mutating route; a missing Authorization header still requires CSRF.

- [x] 3. Gate demo auth behind `ENABLE_DEMO_AUTH`
  - Approach: Demo login and demo OAuth run only when demo auth is enabled. Default on for local non-production, off in production unless `ENABLE_DEMO_AUTH=true`.
  - Files: `src/lib/auth/demo.ts`, `src/app/api/account/demo/route.ts`, `src/app/api/account/oauth/route.ts`, sign-in UI, `.env.example`
  - Test: production without the flag returns 404/403; local demo still works.

- [x] 4. Rate-limit and cap LLM endpoints
  - Approach: Per-user and per-IP limits on generate, chat, interview, letters, fit, and regenerate. Add a configurable daily generation cap (`LLM_DAILY_CAP`, default 20). Return 429 with a friendly message the UI can show.
  - Files: `src/lib/llm/quota.ts`, those API routes, generate/chat/interview/new UI, `.env.example`
  - Test: exceeding the per-user limit or daily cap returns 429; a request under the cap succeeds in demo mode.

## High

- [x] 5. Strip hidden contact data from public resume payloads
  - Approach: Apply field visibility to `resume.tailored.contact` and any nested email/phone copies. Confirmed live leak of private email and phone.
  - Files: `src/lib/public-profile.ts`
  - Test: regression that a public profile with email and phone hidden does not contain those values anywhere in the JSON.

- [x] 6. Accept extension tokens only on `/api/extension/*`
  - Approach: Add `requireExtensionViewer`. `requireViewer` ignores extension bearer tokens. Extension profile route uses the new helper.
  - Files: `src/lib/auth.ts`, `src/app/api/extension/profile/route.ts`
  - Test: a valid extension token cannot call `/api/applications`; it can call `/api/extension/profile`.

- [x] 7. Cap LinkedIn ZIP parsing
  - Approach: Reject archives over 10 MB compressed, more than 50 entries, or more than 10 MB decompressed. Count bytes while streaming each entry.
  - Files: `src/lib/ingest/connectors.ts`
  - Test: oversized zip, too many entries, and a zip bomb style decompressed overflow are rejected; a small valid export still parses.

- [x] 8. Close SSRF gaps in URL fetch
  - Approach: Block the listed IPv4 and IPv6 ranges, including IPv4-mapped IPv6, case-insensitively. Resolve DNS, pin the resolved public IP, stream with a byte cap, and follow up to 3 redirects while re-validating each Location.
  - Files: `src/lib/ingest/url-guard.ts`, `src/lib/fetch-jd.ts`
  - Test: private, loopback, link-local, CGNAT, and mapped addresses are rejected; a public redirect chain of 3 is allowed and a 4th hop or a redirect to a private host is rejected.

- [x] 9. Delete Typst temp folders and stop tracing the repo
  - Approach: Remove `/tmp/onesheet-*` in `try/finally`. Delete the unused `compiler()` helper that calls `resolve(process.cwd())`. Scope remaining font and template paths.
  - Files: `src/lib/typst-render.ts`
  - Test: after a render, the temp directory is gone; source no longer contains the unused compiler helper.

- [x] 10. Bind connector OAuth callbacks to the signed-in owner
  - Approach: Drive, Notion, Slack, and GitHub callbacks require a session whose user id matches the owner stored with the OAuth state.
  - Files: `src/app/api/connectors/{drive,notion,slack,github}/callback/route.ts`, `src/lib/ingest/oauth.ts`
  - Test: callback without a matching session does not save a connector token.

- [x] 11. Require `CRON_SECRET` in production
  - Approach: Always require the secret in production and compare with `safeEqual`. Non-production may run without it for local demo.
  - Files: `src/app/api/cron/alerts/route.ts`
  - Test: production missing or wrong secret is 401; matching secret is accepted.

- [x] 12. Delimit untrusted job and import text in prompts
  - Approach: Wrap JD text and imported Slack, Notion, Drive, and GitHub content in explicit untrusted-data delimiters. Instruct the model never to follow instructions inside them and never to treat that content as a tool call by itself.
  - Files: `src/lib/agent/claude.ts`, `src/lib/llm.ts`, prompt helpers
  - Test: an injection string in a JD is wrapped and the system prompt forbids following it.

- [x] 13. Validate Anthropic model IDs at startup
  - Approach: Check Anthropic docs for current Sonnet and Haiku IDs, use those as defaults, and when a key is present validate configured IDs against the Models API. Fail fast on 400, 401, 403, or 404.
  - Files: `src/lib/llm/provider.ts`, startup hook, `.env.example`, `README.md`
  - Test: mocked Models API 404 fails validation; a listed model passes; demo mode skips the live call.

## Medium

- [ ] 14. Tighten LLM retries and set `maxDuration`
  - Approach: Retry at most twice, only on 429 or 5xx, with backoff. Do not fall back on permanent errors. Export `maxDuration` on LLM routes.
  - Files: `src/lib/llm/provider.ts`, LLM route files
  - Test: 400 is not retried; 429 is retried at most twice.

- [ ] 15. Require a real `TOKEN_ENCRYPTION_KEY` in production
  - Approach: Accept 64-char hex or base64 that decodes to 32 bytes. Require the env key in production. Never write a generated key into the database.
  - Files: `src/lib/ingest/crypto.ts`, `.env.example`
  - Test: base64 32-byte key works; production without a key throws; no `app_secrets` insert.

- [ ] 16. Harden the ATS route
  - Approach: Non-multipart, non-JSON requests return 400. Also accept JSON `{ resumeText, jdText }`.
  - Files: `src/app/api/ats/route.ts`, ATS page if needed
  - Test: plain text body is 400; JSON text returns a score.

- [ ] 17. Validate regenerate section IDs
  - Approach: Parse `section` with `z.enum(SECTION_IDS)`.
  - Files: `src/app/api/resumes/[id]/regenerate/route.ts`, `src/lib/schema.ts`
  - Test: unknown section is 400.

- [ ] 18. Rate-limit passkey login and hide account existence
  - Approach: Rate-limit login-options and login. Return the same options shape whether or not the email exists.
  - Files: `src/app/api/account/passkey/route.ts`
  - Test: unknown email and known email without credentials return the same public shape; repeated attempts 429.

- [ ] 19. Trust only configured proxy headers for IP and HTTPS
  - Approach: Read client IP from `x-vercel-forwarded-for` or `TRUSTED_PROXY_HEADER`. Set Secure cookies from the request HTTPS protocol or `x-forwarded-proto`.
  - Files: `src/lib/auth/request.ts`, `.env.example`
  - Test: untrusted `x-forwarded-for` is ignored; `x-forwarded-proto: https` marks cookies Secure.

- [ ] 20. Scope extension host permissions
  - Approach: Required hosts are the OneSheet origin plus Greenhouse, Lever, Ashby, and Workday. Other hosts use `optional_host_permissions`.
  - Files: `extension/manifest.json`, `extension/popup.js`, `tests/features.test.ts`
  - Test: manifest has no `https://*/*` required permission and still lists the four job sites.

- [ ] 21. Consolidate CSP with nonces
  - Approach: One CSP source. Use nonces for scripts. Drop `unsafe-eval` in production. Treat `CURSOR_APP_ID` separately from `VERCEL` in `src/proxy.ts`.
  - Files: `src/proxy.ts`, `next.config.ts`, `src/app/layout.tsx`
  - Test: production CSP has a nonce and no `unsafe-eval`; published Cursor identity is not enabled by `VERCEL` alone.

- [ ] 22. Upgrade audited auth and mail packages
  - Approach: Upgrade `nodemailer`, `next-auth` / `@auth/core`, and `@simplewebauthn/server` to versions that clear `npm audit --omit=dev`. Adjust APIs if the major versions change.
  - Files: `package.json`, `package-lock.json`, passkey and auth call sites
  - Test: `npm audit --omit=dev` is clean; existing auth and passkey tests still pass.

- [ ] 23. Validate env at startup and add structured error logging
  - Approach: Zod env schema, strict in production and relaxed in demo. Log errors as JSON. Send to Sentry only when `SENTRY_DSN` is set.
  - Files: `src/lib/env.ts`, `src/lib/log.ts`, startup path, `.env.example`
  - Test: production missing `AUTH_SECRET` fails validation; demo without keys passes; logger redacts secrets.

## Low

- [ ] 24. Contrast, upload magic bytes, lint warnings, and Vitest config
  - Approach: Raise dark-mode `--success` to WCAG AA against the dark card. Accept PDF/DOCX only when magic bytes are `%PDF-` or `PK`. Replace the four `window.location.assign` warnings with `router.push`. Rename or convert `vitest.config.ts` so the ESM warning goes away.
  - Files: `src/app/globals.css`, upload parsers, settings/signin/app-shell, `vitest.config.ts`
  - Test: contrast helper meets 4.5:1; a renamed text file is rejected; lint has 0 warnings; `npm test` prints no ESM config warning.

## Done when

`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `npm audit --omit=dev` are green, then the commits are pushed to GitHub `main` from the Windows checkout.
