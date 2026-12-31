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

- [x] 14. Tighten LLM retries and set `maxDuration`
  - Approach: Retry at most twice, only on 429 or 5xx, with backoff. Do not fall back on permanent errors. Export `maxDuration` on LLM routes.
  - Files: `src/lib/llm/provider.ts`, LLM route files
  - Test: 400 is not retried; 429 is retried at most twice.

- [x] 15. Require a real `TOKEN_ENCRYPTION_KEY` in production
  - Approach: Accept 64-char hex or base64 that decodes to 32 bytes. Require the env key in production. Never write a generated key into the database.
  - Files: `src/lib/ingest/crypto.ts`, `.env.example`
  - Test: base64 32-byte key works; production without a key throws; no `app_secrets` insert.

- [x] 16. Harden the ATS route
  - Approach: Non-multipart, non-JSON requests return 400. Also accept JSON `{ resumeText, jdText }`.
  - Files: `src/app/api/ats/route.ts`, ATS page if needed
  - Test: plain text body is 400; JSON text returns a score.

- [x] 17. Validate regenerate section IDs
  - Approach: Parse `section` with `z.enum(SECTION_IDS)`.
  - Files: `src/app/api/resumes/[id]/regenerate/route.ts`, `src/lib/schema.ts`
  - Test: unknown section is 400.

- [x] 18. Rate-limit passkey login and hide account existence
  - Approach: Rate-limit login-options and login. Return the same options shape whether or not the email exists.
  - Files: `src/app/api/account/passkey/route.ts`
  - Test: unknown email and known email without credentials return the same public shape; repeated attempts 429.

- [x] 19. Trust only configured proxy headers for IP and HTTPS
  - Approach: Read client IP from `x-vercel-forwarded-for` or `TRUSTED_PROXY_HEADER`. Set Secure cookies from the request HTTPS protocol or `x-forwarded-proto`.
  - Files: `src/lib/auth/request.ts`, `.env.example`
  - Test: untrusted `x-forwarded-for` is ignored; `x-forwarded-proto: https` marks cookies Secure.

- [x] 20. Scope extension host permissions
  - Approach: Required hosts are the OneSheet origin plus Greenhouse, Lever, Ashby, and Workday. Other hosts use `optional_host_permissions`.
  - Files: `extension/manifest.json`, `extension/popup.js`, `tests/features.test.ts`
  - Test: manifest has no `https://*/*` required permission and still lists the four job sites.

- [x] 21. Consolidate CSP with nonces
  - Approach: One CSP source. Use nonces for scripts. Drop `unsafe-eval` in production. Treat `CURSOR_APP_ID` separately from `VERCEL` in `src/proxy.ts`.
  - Files: `src/proxy.ts`, `next.config.ts`, `src/app/layout.tsx`
  - Test: production CSP has a nonce and no `unsafe-eval`; published Cursor identity is not enabled by `VERCEL` alone.

- [x] 22. Upgrade audited auth and mail packages
  - Approach: Upgrade `nodemailer`, `next-auth` / `@auth/core`, and `@simplewebauthn/server` to versions that clear `npm audit --omit=dev`. Adjust APIs if the major versions change.
  - Files: `package.json`, `package-lock.json`, passkey and auth call sites
  - Test: `npm audit --omit=dev` is clean; existing auth and passkey tests still pass.

- [x] 23. Validate env at startup and add structured error logging
  - Approach: Zod env schema, strict in production and relaxed in demo. Log errors as JSON. Send to Sentry only when `SENTRY_DSN` is set.
  - Files: `src/lib/env.ts`, `src/lib/log.ts`, startup path, `.env.example`
  - Test: production missing `AUTH_SECRET` fails validation; demo without keys passes; logger redacts secrets.

## Low

- [x] 24. Contrast, upload magic bytes, lint warnings, and Vitest config
  - Approach: Raise dark-mode `--success` to WCAG AA against the dark card. Accept PDF/DOCX only when magic bytes are `%PDF-` or `PK`. Replace the four `window.location.assign` warnings with `router.push`. Rename or convert `vitest.config.ts` so the ESM warning goes away.
  - Files: `src/app/globals.css`, upload parsers, settings/signin/app-shell, `vitest.config.ts`
  - Test: contrast helper meets 4.5:1; a renamed text file is rejected; lint has 0 warnings; `npm test` prints no ESM config warning.

## Done when

`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `npm audit --omit=dev` are green, then the commits are pushed to GitHub `main` from the Windows checkout.

# Round 2: User experience and product

Baseline: `15378c5`. Do these items in order. Tick an item only after its code, tests, and commit. Keep copy human. Do not use em dashes.

## Product

- [x] 1. Public landing page at `/`
  - Approach: Make `/` a public marketing page with a hero that shows a real before and after resume preview, a 3-step how it works section, template gallery previews, a trust and privacy section, FAQ, and a sign-up call to action. Move the signed-in dashboard to `/home`. Treat `/` as public in `proxy.ts`. Signed-in users who open `/` can still read the landing page, with a clear path into `/home`.
  - Files: `src/app/page.tsx`, `src/app/home/page.tsx`, `src/proxy.ts`, `src/components/app-shell.tsx`, `src/app/signin/2fa/page.tsx`, landing styles
  - Test: `/` is public; the landing copy includes the hero, steps, templates, privacy, FAQ, and sign-up CTA; the old dashboard lives at `/home`.

- [x] 2. 60-second try-it-free sandbox
  - Approach: Add public `/try`. Accept a PDF or DOCX upload, or pasted resume text, plus a JD or job link. Run the existing parse, tailor, and one-page render path without an account. Return a watermarked one-page preview and a limited download. Prompt the visitor to sign up and save. Rate-limit by IP with the Round 1 LLM and auth limits. Keep SSRF checks on job links.
  - Files: `src/app/try/page.tsx`, `src/app/api/try/route.ts`, watermark helper, `src/proxy.ts`, upload parsers
  - Test: unauthenticated try returns a preview; a sixth rapid request from the same IP is limited; a private job URL is rejected; the PDF is watermarked.

- [x] 3. Pre-seed the demo account
  - Approach: When the demo user is created or still has an empty profile, save a realistic verified sample profile so demo users can generate immediately. Mark imported facts verified.
  - Files: `src/lib/auth/users.ts`, `src/app/api/account/demo/route.ts`, profile store, `src/lib/samples.ts`
  - Test: a fresh demo login has a named, verified profile with experience or projects, and generate no longer fails for a missing name.

- [x] 4. Quick Start onboarding
  - Approach: Add `/start` as one screen: upload a resume, paste a JD, generate. Show extracted facts inline for confirm or edit instead of a separate long review. Move GitHub, Notion, Drive, Slack, and LinkedIn export into an optional Import more step. Each connector gets a plain-English read-only scope note and a one-click disconnect.
  - Files: `src/app/start/page.tsx`, `src/app/sources/page.tsx`, connector disconnect routes, onboarding redirect from empty profiles
  - Test: Quick Start extracts and verifies facts on one screen; Import more lists read-only notes; disconnect removes the connector token.

- [x] 5. Student Boost
  - Approach: If a profile has fewer than 2 experience or project items, ask 3 or 4 short questions about coursework, hackathons, capstone or college projects with metrics, certifications, and leadership. Save only answers the user confirms, marked verified.
  - Files: `src/lib/student-boost.ts`, `src/app/api/student-boost/route.ts`, Quick Start and profile UI
  - Test: a thin profile is offered the questions; confirmed answers land on the profile; skipped questions add nothing.

- [x] 6. Role track at onboarding
  - Approach: Ask for Tech, Product and Design, Business and Ops, or Student or Fresher. Store the track on the profile. Use it to pick chat prompts, sample profiles, template recommendations, and job source filters.
  - Files: profile schema, `src/lib/role-track.ts`, `/start`, chat, templates, jobs search
  - Test: each track returns its own sample, template hint, chat prompt, and job filter.

- [x] 7. Job sources, location filters, and aggregator badges
  - Approach: Expand `PUBLIC_BOARDS` to 100 or more Greenhouse, Lever, and Ashby boards that currently return jobs. Include India companies only when a public board exists and returns openings, plus global remote and non-tech boards. Add India city and remote filters. Show a clear badge when Adzuna or JSearch keys are off. Do not scrape Naukri, Internshala, or LinkedIn.
  - Files: `src/lib/jobs/boards.ts`, `src/lib/jobs/search.ts`, `src/app/jobs/page.tsx`, `src/app/api/jobs/route.ts`
  - Test: board list length is at least 100; India and remote filters work; missing aggregator keys surface a badge; blocked hosts stay blocked.

- [x] 8. Unified fit score
  - Approach: One `scoreFit` function used by `/fit`, generate, jobs, and chat. Match on word boundaries. Whitelist short skills such as Go, C, R, AI, ML, and SQL. Multi-word requirements match on majority token overlap. Return a breakdown like "6 of 8 must-have skills matched" with matched and missing lists. Fix demo JD analysis so a long first line does not become the whole title.
  - Files: `src/lib/fit-score.ts`, `src/lib/fit-gaps.ts`, `src/lib/mock-llm.ts`, fit/generate/jobs/chat callers
  - Test: Go and C match as whole words; "machine learning" needs majority overlap; the breakdown counts must-haves; a one-paragraph JD yields a short title.

- [x] 9. Click a gap to fill it
  - Approach: Clicking a missing skill opens one question about real experience. A confirmed answer updates the profile and re-scores. If the user has none, mark it as a true gap and suggest a learning resource. Never invent the skill.
  - Files: `src/app/api/gaps/route.ts`, fit UI on `/new` and jobs, profile store
  - Test: a confirmed skill is added and the score rises; "I have none" records a true gap and returns a resource; an empty answer does not add a claim.

- [x] 10. Inline fact-locked bullet coach
  - Approach: In the resume viewer, click a bullet to add a metric, tighten to one line, align to the JD, or rephrase. Check every suggestion against profile facts and the AI-style lint. The user accepts or rejects it. Rejected suggestions leave the bullet unchanged.
  - Files: `src/lib/bullet-coach.ts`, `src/app/api/resumes/[id]/coach/route.ts`, `src/app/r/[id]/page.tsx`
  - Test: a coached bullet that invents a metric is rejected; a fact-safe tighten can be accepted; reject keeps the original text.

- [x] 11. A4 or US Letter
  - Approach: Add a paper-size toggle. Auto-detect US Letter from a US job location and A4 otherwise. Pass the size into Typst and the one-page check.
  - Files: `templates/resume.typ`, `src/lib/typst-render.ts`, `src/lib/fit.ts`, generate and resume viewer, paper helper
  - Test: a US location selects Letter; an India location selects A4; render and the one-page check use the chosen size.

- [x] 12. Streaming generate progress
  - Approach: Stream steps on `/new` and generate: Reading job, Picking your best projects, Writing, Checking facts, Fitting to one page, Rendering, with time estimates. Keep form state on errors. Show friendly retry and recovery options.
  - Files: `src/app/api/generate/route.ts`, `src/lib/pipeline/run.ts`, `src/app/new/page.tsx`, start and chat generate flows
  - Test: the stream emits the six steps in order; a failed generate keeps the JD text and offers retry.

- [x] 13. Six-second recruiter scan
  - Approach: Score whether the top third of page 1 shows the target role, the strongest matching skills, and concrete proof. Return a score and specific fixes.
  - Files: `src/lib/recruiter-scan.ts`, resume viewer, generate result
  - Test: a resume whose header names the role, matching skills, and a metric scores higher than a vague header; fixes name the missing piece.

- [x] 14. Outcome feedback loop
  - Approach: In the tracker, record callback, interview, offer, rejected, or no reply. Show which templates and resume versions earn callbacks. Offer a 7-day follow-up email draft the user copies and sends themselves. Do not send mail.
  - Files: `src/lib/applications.ts`, migration for outcome, `src/app/applications/page.tsx`, follow-up draft helper
  - Test: outcomes persist; callback stats group by template and version; the draft is returned and no send API is called.

- [x] 15. Mobile navigation and tracker
  - Approach: Bottom nav focuses on Chat, Jobs, Resumes, and Tracker. Tracker on small screens uses a list and tap-to-move instead of drag. Resume preview supports pinch zoom. Tap targets stay large.
  - Files: `src/components/app-shell.tsx`, `src/app/applications/page.tsx`, `src/app/r/[id]/page.tsx`, CSS
  - Test: mobile nav lists the four destinations; tracker exposes move buttons; preview markup includes zoom controls.

- [x] 16. Empty states, skeletons, hints, and accessibility
  - Approach: Add empty states, skeletons, and first-run hints on every main page. Keyboard navigation, visible focus rings, aria labels, and contrast meet the existing LinkedIn-style UI.
  - Files: main pages, `src/app/globals.css`, shared empty and skeleton components
  - Test: main pages include empty or hint copy; interactive controls have labels; focus styles exist; contrast helper still meets 4.5:1.

## Done when

`npm test`, `npm run lint` with 0 warnings, `npx tsc --noEmit`, `npm run build`, and `npm audit --omit=dev` are green. Main flows are checked in light and dark mode on desktop and mobile widths. Work is pushed to Origin, and to GitHub `main` from the Windows PC when that machine is online.

# Round 3: Generation pipeline and evaluation

Baseline: `505fe9c`. Do these items in order. Tick an item only after its code, tests, and commit. Keep copy human. Do not use em dashes.

## Pipeline

- [x] 1. Plan, then write
  - Approach: Before any writing, pick the 3 or 4 real roles and projects that best match the job, with a reason for each. Show that plan on `/new` and Quick Start. The user can swap an item for another profile item. Generate uses the confirmed selection.
  - Files: `src/lib/pipeline/plan.ts`, `src/lib/pipeline/types.ts`, `src/app/api/plan/route.ts`, `src/app/new/page.tsx`, `src/app/start/page.tsx`, generate route
  - Test: the plan returns 3 or 4 items with reasons; a swapped id is kept; writing does not start until the plan exists.

- [x] 2. JD vocabulary mirroring
  - Approach: Where the profile already supports a skill or tool, rewrite the matching bullet or skill label to the job description's exact term. Never insert a term the profile does not support.
  - Files: `src/lib/pipeline/mirror.ts`, pipeline run, mock tailor
  - Test: a supported synonym becomes the JD term; an unsupported JD term is not added.

- [x] 3. Per-bullet provenance
  - Approach: Every bullet, summary line, and skill carries source fact ids. The fabrication check covers tech and tool names inside bullets and the summary. Unsupported claims are repaired or dropped. The resume viewer shows the source on hover.
  - Files: `src/lib/schema.ts`, `src/lib/fabrication.ts`, `src/lib/pipeline/gates.ts`, mock tailor, `src/app/r/[id]/page.tsx`
  - Test: a bullet that names an unsupported tool fails; repair drops or rewrites it; hover markup includes the source id.

- [x] 4. Priority-based page fitting
  - Approach: When the page overflows, drop the lowest-relevance bullets and sections first, then tighten wording, and change font size or margins only within the template safe limits. The loop always stops.
  - Files: `src/lib/fit.ts`, `src/lib/typst-render.ts`, template catalog
  - Test: an overflowing resume drops a low-relevance bullet before shrinking type; the loop ends within the guard; body size stays at or above the minimum.

- [x] 5. Per-user caching
  - Approach: Cache parsed profile, JD analysis, and embeddings per user, keyed by content hash. Regenerating the same inputs reuses the cache. Static Anthropic system prompts keep prompt caching.
  - Files: `src/lib/pipeline/cache.ts`, migration, llm analyze and parse callers, provider
  - Test: the same JD hash returns the cached analysis; a changed JD misses; Anthropic requests still mark the system prompt cacheable.

## Evaluation

- [x] 6. Golden eval set
  - Approach: Store 50 realistic profile and JD pairs in `/evals`, covering student or fresher, mid-level, senior, marketing, finance, ops, design, career switchers, and India and US jobs. Add `npm run eval` that runs the full pipeline in demo mode and with real keys.
  - Files: `evals/golden.json`, `evals/run.ts`, `package.json`
  - Test: the set has 50 pairs and the required role mix; `npm run eval` completes in demo mode.

- [x] 7. Scorecard and CI
  - Approach: Score factual grounding, must-have coverage, keyword coverage, measurable results, readability, one page, AI-style lint, ATS parse, and the six-second scan. Write a JSON report and an HTML summary, and keep a history. Run the mock eval in GitHub Actions and fail below thresholds.
  - Files: `evals/scorecard.ts`, `evals/thresholds.json`, `.github/workflows/eval.yml`
  - Test: a grounded one-page resume scores above the thresholds; a fabricated claim fails grounding; the workflow file runs `npm run eval`.

- [x] 8. Cross-model judge
  - Approach: Optional second judge uses OpenAI or Groq when those keys are set, otherwise a different Claude model with a strict rubric. Demo mode uses a deterministic rubric grade.
  - Files: `src/lib/pipeline/cross-judge.ts`, eval runner
  - Test: demo judge returns rubric scores; the judge model differs from the writer when a second provider is configured.

- [x] 9. Real ATS parsing check
  - Approach: Extract PDF text and parse name, email, phone, titles, dates, and skills with a structured parser. Fail the check when a required field does not come out.
  - Files: `src/lib/pipeline/ats-structured.ts`, gates, eval scorecard
  - Test: a rendered sample PDF yields the name, email, phone, a title, a date, and a skill.

- [ ] 10. Human-likeness checks
  - Approach: Flag repeated sentence structures, overused verbs, bullets that start with the same word, buzzword density, and uniform bullet lengths. Feed those flags into the repair loop.
  - Files: `src/lib/human-likeness.ts`, pipeline run, gates
  - Test: repeated openers and spearheaded or leveraged are flagged; a repaired resume clears the flag.

- [ ] 11. Learn from outcomes
  - Approach: Use tracker outcomes to weight template and bullet-style choices toward what earned callbacks for that role track. Show a short insight on the resume or templates page.
  - Files: `src/lib/outcome-learn.ts`, template recommendation, resume viewer
  - Test: a template with callbacks ranks above one with none for the same track; the insight names the winning template.

- [ ] 12. Telemetry and admin metrics
  - Approach: Log tokens, stage latency, repair count, gate failures, and final scores for each generation. Show them at `/admin/metrics`, limited to emails in `ADMIN_EMAILS`.
  - Files: migration, `src/lib/telemetry.ts`, generate route, `src/app/admin/metrics/page.tsx`, `src/app/api/admin/metrics/route.ts`
  - Test: a generation writes a metrics row; a non-admin gets 403; an admin email can read the page data.

## Done when

`npm test`, `npm run lint` with 0 warnings, `npx tsc --noEmit`, `npm run build`, `npm audit --omit=dev`, and `npm run eval` are green. README explains the pipeline and how to run evals. Work is pushed to Origin, and to GitHub `main` from the Windows PC when that machine is online.
