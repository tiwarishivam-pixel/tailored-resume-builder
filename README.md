# OneSheet

OneSheet is a chat-first resume agent. It stores a verified profile, finds jobs from public boards, and turns a chosen job into a one-page, ATS-friendly resume.

The model only selects and rewrites content into a validated schema. Layout comes from deterministic Typst templates. The model never writes HTML, CSS, or page layout.

## Architecture

1. **Ingestion** — resume upload, GitHub OAuth, LinkedIn Save-to-PDF or data-export ZIP, portfolio URL, public profile pages, Notion OAuth with user-selected pages, Google Drive/Docs picker, and an optional Slack connector. Slack stays off until you consent. It can import only your own Slack profile and channels you explicitly select.
2. **Review** — extracted facts keep provenance (source and confidence). Duplicates are merged, conflicts are shown, and a short interview fills gaps. Only verified facts are used to write a resume.
3. **Staged pipeline**
   - JD guard and structured JD analysis
   - Evidence mapping from JD requirements to profile item IDs
   - Planning: template, section order, selected items, one-page budget
   - Writing: rewrite only selected items; every bullet keeps source evidence IDs
   - Deterministic gates: schema, no-fabrication, JD alignment, AI-tell lint, grammar/tense, one-page render, ATS parse
   - Recruiter critic and a short repair loop
   - Fail-safe: if gates still fail, ship a conservative resume in the user's original wording
4. **Templates** — 16 polished layouts plus a variant catalog (fonts, accents, headers) for 50+ templates. All single-column, real text.
5. **Render** — Typst via `@myriaddreamin/typst-ts-node-compiler`, with bundled fonts. PDF and DOCX export.
6. **Apply** — opens the original job URL. No auto-apply and no job-site login.

## Model provider

Anthropic Claude is the default and primary provider. The official Anthropic SDK uses tool use and structured JSON for JD analysis, extraction, evidence mapping, writing, and the judge.

- `ANTHROPIC_API_KEY` is the main key
- `ANTHROPIC_MODEL_STRONG` defaults to `claude-sonnet-5-6` for writing and the judge
- `ANTHROPIC_MODEL_FAST` defaults to `claude-haiku-5-5` for extraction, JD analysis, and lint repairs
- When `ANTHROPIC_API_KEY` is set, startup checks those model IDs against the Anthropic Models API and fails fast on 400, 401, 403, or 404
- Large system prompts and the profile are sent with prompt caching
- Requests retry with backoff

OpenAI-compatible providers stay optional through `OPENAI_API_KEY` or `GROQ_API_KEY`, plus optional `OPENAI_BASE_URL` and `OPENAI_MODEL`.

## Auth and storage

OneSheet uses Auth.js (NextAuth v5) with database sessions. Passwords are hashed with Argon2id. Sessions live in httpOnly, SameSite=Lax cookies and rotate on login. Published private or team apps can still map a Grok Bot viewer onto an account. Locally, PGlite is used when `DATABASE_URL` is unset.

Sign in with email and password, a magic link, Google, GitHub, LinkedIn, or a passkey. New passwords are checked with the Have I Been Pwned (HIBP) Pwned Passwords k-anonymity range API at `https://api.pwnedpasswords.com/range/{first5sha1}`. Only the first five characters of the SHA-1 hash are sent. Demo mode still works without OAuth, SMTP, or model keys: use Continue with the demo account. Without SMTP, verification, reset, magic-link, and digest messages are stored in the in-app mailbox. API responses include those links only outside production when `ALLOW_AUTH_PREVIEW=true`. Production fails closed if SMTP is unset.

Connector tokens are encrypted at rest with AES-256-GCM. Set `TOKEN_ENCRYPTION_KEY` in production. Revoke or disconnect a source from Settings.

Copy `.env.example` and fill the values you have. The app runs without those keys.

Needed environment variables:

- `AUTH_SECRET` for Auth.js
- `TOKEN_ENCRYPTION_KEY` for connector token encryption
- `CRON_SECRET` for the daily job-alert route
- `DATABASE_URL` in production
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` for outbound email
- `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`, `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`, `AUTH_LINKEDIN_ID` / `AUTH_LINKEDIN_SECRET` for live sign-in OAuth
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`, `NOTION_CLIENT_ID` / `NOTION_CLIENT_SECRET`, `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` for profile imports
- `ANTHROPIC_API_KEY` for live model calls
- `ADMIN_EMAILS` for the internal metrics page at `/admin/metrics`

## Chat agent

The home feed opens the product. The agent chat lives at `/chat`. It can find jobs, read a pasted job link or description, tailor a one-page resume, and follow up with requests such as shorten, swap template, cover letter, or similar jobs. Tool progress is shown in the chat. Apply opens the original job URL. The user submits the application.

The interface uses a light theme and a dark theme. The default follows the system setting, and Settings can pin light or dark.

After sign-in, the product also includes a fit score before generation, cover letters and recruiter notes, an application tracker, interview prep, job alerts, resume versions, an ATS checker, and a public profile at `/u/[username]`. The Chrome extension in `extension/` fills Greenhouse, Lever, Ashby, and Workday forms and never submits them.

Job search uses public Greenhouse, Lever, and Ashby board APIs. Adzuna and JSearch are optional aggregators behind `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, and `JSEARCH_API_KEY`. LinkedIn, Naukri, and Internshala are not scraped. A pasted job URL is fetched once.

## Demo mode

If `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `GROQ_API_KEY` are unset, the app uses deterministic sample model responses, mock connectors, and mock jobs. The full chat flow still works.

## Connector secrets

Add these in App Secrets when you want live imports:

- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` for GitHub OAuth
- `NOTION_CLIENT_ID` / `NOTION_CLIENT_SECRET` for Notion OAuth
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` for Drive and Docs
- `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` for Slack, which remains off until the user consents

## Privacy

- LinkedIn is never scraped. Only a user-uploaded PDF or export ZIP is read.
- Notion and Drive import only the pages or files you select.
- Slack is off by default because workspace chat can contain other people's private messages.
- Raw uploaded files are not kept after extraction. Tokens can be disconnected, and Delete my data removes profile, sources, and history.

## Setup

```bash
npm install
npm test
npm run dev
```

Open http://localhost:3000.

```bash
npm run build
npm start
```

## Generation pipeline and evals

OneSheet plans before it writes. The planner picks the 3 or 4 real roles and projects that best match the job, with a reason for each. You can swap an item before writing starts. Supported job terms are mirrored only when the profile already has them. Every bullet, summary, and skill keeps source fact IDs, and a hover on the resume shows that source. If the page overflows, the lowest-relevance bullets drop first, then wording tightens, then type and margins move only within the template limits. Parsed profiles, job analyses, and embeddings are cached per user by content hash. Anthropic system prompts stay cacheable.

`npm run eval` runs the full pipeline on 50 profile and job pairs in `/evals`. Demo mode needs no keys. With `ANTHROPIC_API_KEY`, or with `OPENAI_API_KEY` or `GROQ_API_KEY`, the same command uses the live writer. An optional second-model judge grades the result when a different provider key is set. The scorecard writes `evals/reports/latest.json`, `evals/reports/latest.html`, and a history line in `evals/reports/history.jsonl`. GitHub Actions runs the mock eval and fails if scores drop below `evals/thresholds.json`.

```bash
npm run eval
```

Admins listed in `ADMIN_EMAILS` can open `/admin/metrics` to see tokens, stage latency, repair counts, gate failures, and final scores.

## Tests

- Schema validation
- No-fabrication check
- AI-tell lint
- One-page fit loop
- Ingestion merge, provenance, and LinkedIn CSV parsing
- Ten profile+JD fixtures that must pass every quality gate with zero fabrication
- Agent tools and a demo path from job search to a tailored resume and apply link
- Auth helpers, including the HIBP Pwned Passwords range check, fit and gap mapping, letters, interview prep, resume diffs, ATS parsing, public-profile privacy, and the Chrome extension never-submit rule

## Limits

- Job URL fetch is best-effort and falls back to paste. Private hosts are blocked.
- Demo mode does not call a live model.
- DOCX export is a clean single-column document, not a pixel match of the PDF.
- Typst rendering needs the Node compiler native addon on the host.
