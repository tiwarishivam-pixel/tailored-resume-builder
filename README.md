# OneSheet

OneSheet turns a master profile into a job-description-tailored, one-page, ATS-friendly resume.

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
- Large system prompts and the profile are sent with prompt caching
- Requests retry with backoff

OpenAI-compatible providers stay optional through `OPENAI_API_KEY` or `GROQ_API_KEY`, plus optional `OPENAI_BASE_URL` and `OPENAI_MODEL`.

## Auth and storage

Published private or team apps use Grok Bot sign-in. The app reads the viewer from `cursor/identity.ts` and stores each person's profile, sources, and resume history in the app Postgres database (`cursor-app.json`). Locally, PGlite is used when `DATABASE_URL` is unset, and the identity helper simulates a development viewer.

Connector tokens are encrypted at rest. Disconnect a source or delete your data from the Sources page.

## Demo mode

If `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `GROQ_API_KEY` are unset, the app uses deterministic sample model responses. Mock connectors stand in for GitHub, Notion, Drive, Slack, and public profiles. The full flow still works.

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

## Tests

- Schema validation
- No-fabrication check
- AI-tell lint
- One-page fit loop
- Ingestion merge, provenance, and LinkedIn CSV parsing
- Ten profile+JD fixtures that must pass every quality gate with zero fabrication

## Limits

- Job URL fetch is best-effort and falls back to paste. Private hosts are blocked.
- Demo mode does not call a live model.
- DOCX export is a clean single-column document, not a pixel match of the PDF.
- Typst rendering needs the Node compiler native addon on the host.
