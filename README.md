# Lettertray

**A property manager's shared inbox, sorted and answered in minutes.**

Lettertray reads the agency's `info@` inbox. Plain rules catch emergencies (gas, burst pipes, no power, a home that can't be locked) before any AI runs. Every email is then filed, matched to its tenant and property, and routed to the right person with a reply timer. Each gets a draft reply that quotes the agency's own policy, with every quote checked. A person edits the reply and sends it. Nothing is ever sent automatically.

It's built for small residential property managers: the front desk, maintenance coordinator and property managers who share one inbox and can't afford to miss the email about water coming through a ceiling.

**Live demo:** https://lettertray-inbox-assistant.vercel.app

![Lettertray: the demo inbox with an emergency escalated](screenshots/cover.png)

## What it does

- **Emergency rules first.** Plain pattern rules for dangers: gas, burst pipes and flooding, no power or live wires, a home that can't be secured, fire, structural damage, and someone stuck in a lift. Separate rules cover the other emergency repairs on the s 214 list in the Queensland tenancy Act. The rules handle:
  - negation ("no smell of gas", "can't smell gas")
  - figures of speech ("flooded with emails", "the fire alarm test")
  - repairs already done ("it's fixed now")

  A danger escalates at once, to the property manager in business hours and to on call after hours. The rules are published, with a live tester, at `/rules`.
- **Filing.** Seven queues: urgent repair, routine repair, rent, lease, complaint, spam and other. With the AI off, weighted keywords decide and the page shows the words that did it. With it on, Claude decides through a strict tool schema. An emergency repair is always urgent, whatever either says.
- **Who and where.** The sender is looked up in the tenancy register (tenants, then owners). If they aren't on it, the property is found from the text, such as an address, "unit 3", or a suburb if only one property matches.
- **Routing and reply timers.** Mail goes to the right person under the agency's own service levels. Timers count Brisbane business hours (UTC+10 all year, 2027 Queensland holidays skipped). An emergency runs on the clock, day or night.
- **Drafts that cite the policy.** Each draft comes from the agency's templates, or from Claude when it's on, and quotes the sample policy. Every quote is matched word for word against the policy text. The draft and every edit are checked live for:
  - money offers
  - admissions of fault
  - legal claims
  - promised times
  - leftover placeholders
  - other people's contact details
- **A person sends it.** The demo marks a reply as sent and stops. On a real mailbox, the approved reply is saved as a draft in Gmail or Outlook and sent from there.

### What the sample inbox shows

These numbers come from a real run: `scripts/sample-run.ts`, run on 24 Dec 2026. It parsed the 33 sample emails from their `.eml` files and ran the rules pipeline on each, with no AI. **We wrote the emails, our label for each and the rules**, and some emails were written to trip the rules up. So this shows the rules handle the cases we designed. It is not a measure of accuracy on a real agency's mail.

| | Result |
|---|---|
| Dangerous emails escalated | 3 of 3, no false alarms |
| Other emergency repairs sent to the urgent queue | 6 |
| Filed as we labelled them | 31 of 33 |
| Property found | 29 of 29 (2 from the text, sender not on file) |
| Draft citations found word for word in the policy | 46 of 46 |
| Time to triage one email | median 0.08 ms (Node 24 on a MacBook) |

The two misses are left in, not tuned away:

- **"Gas bill doubled".** A tenant asks for the gas hot water system to be checked. Only one weak repair word scores, so the rules file it as other mail; we'd call it a routine repair. Their "can't smell gas" is correctly not escalated.
- **"Fwd: Water meter replacement".** An owner forwards a utility's notice. "Replacement" counts as a repair word, so the rules call it a routine repair; it's only information.

## How it's built

```
Next.js 16 · React 19 · TypeScript strict · react-bootstrap 2.10 (Bootstrap 5.3 from Sass) · Tailwind v4
postal-mime (MIME parsing) · ImapFlow (IMAP adapter) · @anthropic-ai/sdk (optional path) · zod

src/engine/   pure TypeScript, runs in the browser, on the server and in tests
  parse.ts        .eml → text, attachments, Reply-To; quoted replies dropped, forwards kept
  emergency.ts    the emergency rules, negation and "already fixed" handling
  classify.ts     weighted keywords, the complaint and spam rules
  extract.ts      tenant, owner, property and the issue in one line
  route.ts        routing table and service levels
  time.ts         Brisbane business time and 2027 Queensland holidays
  templates.ts    the agency's reply templates, each citing the policy
  citations.ts    word-for-word citation checks
  draft-check.ts  money, fault, legal, promise, placeholder and privacy flags
src/lib/
  claude.ts       Claude path: strict tool, low effort, server-side fallback, one re-prompt
  sources.ts      IMAP, Gmail and Outlook readers; Gmail/Outlook draft saving; alert webhook
  guard.ts        per-IP rate limits and the admin token check
src/content/    the fictional agency, tenancy register, policy, holidays and sources
scripts/        make-samples.ts (writes the 33 .eml files), sample-run.ts, shots.ts
```

The demo inbox fetches the `.eml` files and triages them in the browser with the same engine the API uses. Replies and edits live in `localStorage`. The API stores nothing.

## Run it locally

```bash
pnpm install                 # needs pnpm 12
pnpm build && pnpm start     # http://localhost:3000
pnpm samples                 # regenerate the sample .eml files (optional; they're committed)
pnpm sample-run              # re-measure the sample inbox into src/content/sample-run.json
```

`pnpm build` first compiles the Bootstrap subset from Sass (`pnpm css`). Sass is pinned to 1.x because Dart Sass 2.3 fails on Bootstrap 5.3.9.

## Environment variables

All optional. With none set, the demo runs on rules and templates.

| Variable | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Turns on the Claude path for filing and drafting |
| `LETTERTRAY_MODEL` | Claude model, default `claude-opus-5-5` |
| `LETTERTRAY_ADMIN_TOKEN` | At least 16 characters. Required for the live inbox and draft routes |
| `LETTERTRAY_IMAP_HOST`, `_PORT`, `_USER`, `_PASS` | Any IMAP inbox (an app password, not the account password) |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` | Gmail API (scopes `gmail.readonly` and `gmail.compose`) |
| `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_TENANT_ID`, `MS_REFRESH_TOKEN` | Microsoft Graph (`Mail.ReadWrite`, which can't send) |
| `LETTERTRAY_ALERT_WEBHOOK_URL` | Slack or Teams incoming webhook for danger alerts from a live inbox |

Secrets go in Vercel environment variables. Nothing is committed.

## API

| Route | Access | What it does |
|---|---|---|
| `GET /api/status` | public | Which paths are on (true/false and the model name, never a secret) |
| `POST /api/triage` | public, 120/hour per IP | `{ raw }` or `{ from, name, subject, body }`, plus `ai: true` to ask Claude (20/day per IP). 200 KB limit |
| `POST /api/sources/{imap,gmail,outlook}` | admin token, 30/hour | Reads the newest messages, triages them, and sends an alert for each danger. Returns 503 when the source isn't configured |
| `POST /api/drafts` | admin token, 30/hour | Saves an approved reply as a Gmail draft or Outlook reply draft. Needs `approvedBy`. Always returns `sent: false` |

## Adapters

| Adapter | Status |
|---|---|
| Sample inbox, rules, routing, timers, templates | **Tested**: 95 unit tests, plus Playwright locally and live |
| Claude (filing and drafts) | **Unverified**: no API key on this deployment. Built to the documented API: low effort, server-side fallback, a strict tool with auto tool choice, and one re-prompt if no tool call comes back. Tested against a fake client: request shape, unverified citations, an emergency it can't clear, an emergency it raises, flags on its draft, the re-prompt, a refusal, and spam |
| IMAP (ImapFlow) | **Unverified**: needs a mailbox and app password. Tested against a fake client (locks INBOX, fetches the newest sources, releases the lock) |
| Gmail API | **Unverified**: needs a Google Cloud OAuth app. `gmail.compose` is a restricted scope, so a public app needs Google's verification. Tested with a fake `fetch`: token refresh, inbox list, raw decode and `drafts.create` |
| Outlook (Microsoft Graph) | **Unverified**: needs a Microsoft Entra app. Tested with a fake `fetch`: inbox list, `$value` MIME and `createReply` |
| On-call alert webhook | **Unverified**: needs a Slack or Teams webhook. Off unless set |

## Guardrails

- **Nothing is sent by Lettertray.** Approved replies become drafts in the mailbox, and the demo sends nothing at all. The send button says so ("Sandbox: nothing is sent").
- **Emergencies are never left to the AI.** The rules run first. Claude can raise a possible emergency the rules missed, labelled as Claude's, but it can't clear one the rules found.
- **Citations are checked**, word for word (ignoring case and punctuation). A quote that isn't in the policy is shown as not found.
- **Drafts are checked, not blocked.** Flags tell the person what to look at before sending.
- **Rate limits, per IP, kept in memory per instance:**
  - triage: 120 an hour
  - Claude: 20 a day (past that, the rules result)
  - live inbox and draft routes: 30 an hour, and admin token only
- **Nothing is kept.** Pasted emails are triaged in memory and not logged.
- **Fictional data.** Phone numbers come from the ranges ACMA reserves for fiction, and email addresses use `example.com`, `example.net` and `example.org`.

## Limits

- The rules are English-only and were tuned on emails we wrote. Expect misses on a real inbox until they're tuned on its mail.
- Whether a repair is "serious" enough to count as an emergency is a judgment call. The rules lean towards a person looking at it.
- Holidays are loaded for 2027 only, for the Brisbane area.
- Attachments are listed but not read.
- The tenancy register is a file in the code. A real agency would sync it from its property management system.
- The sample policy is not legal advice. Statements about Queensland law stick to what we checked on official sources.

## Sources

Read on 24 Dec 2026. Each is also listed on `/how-it-works#sources`.

- Residential Tenancies and Rooming Accommodation Act 2008 (Qld), version in force from 17 Aug 2026. Covers s 214 (emergency repairs), s 216 (nominated repairer), ss 218–219 (tenant-arranged repairs: up to 4 weeks' rent, 7 days' notice), s 193 (48-hour entry notice) and s 195 (entry hours): https://www.legislation.qld.gov.au/view/whole/html/inforce/current/act-2008-073
- RTA: emergency repairs (smoke alarms included), routine repairs, minimum housing standards, the 1 May 2025 changes and rental bonds: https://www.rta.qld.gov.au
- Queensland public holidays 2027 (page last updated 16 Jan 2026): https://www.qld.gov.au/recreation/travel/holidays/public
- Standard Time Act 1894 (Qld) s 3, which puts Queensland at UTC+10.
- Queensland gas safety: https://www.qld.gov.au/emergency/safety/home/gas/gas-safety
- Energex fallen powerlines (stay 10 m away; 13 19 62), read from an archived copy.
- ACMA numbers for use in fiction, read from an archived copy.
- OAIC APP 11, read from an archived copy.
- Gmail API scopes and messages, Microsoft Graph `createReply` and mail permissions, and the ImapFlow docs.

## Sample data

Brushbox Property Management (Brisbane) is fictional, as are its staff, tenants, owners and repairers. The 33 sample emails are generated by `scripts/make-samples.ts`. They are:

- quoted-printable
- one HTML-only
- one with a Reply-To mismatch
- one with a photo attached
- one reply in a thread
- three that arrive while you watch

## Testing

```bash
pnpm lint && pnpm typecheck
pnpm test:unit                                                     # 95 passed
pnpm test:e2e                                                      # 41 passed, 5 skipped locally (starts the site)
BASE_URL=https://lettertray-inbox-assistant.vercel.app pnpm test:e2e   # 41 passed, 5 skipped live (24 Dec 2026)
```

**Unit (95)** covers:

- 60 emergency-rule cases, including negation, hedges ("not sure if it's gas"), figures of speech and repairs already done
- Brisbane business time across nights, weekends and holidays
- MIME parsing, including HTML-only mail, attachments and quoted replies
- the sample inbox against our labels
- routing and timers
- citation and draft checks
- the Claude, IMAP, Gmail, Outlook and webhook adapters against fakes
- the API's validation, size and rate limits, and the admin guard

**Playwright** runs on desktop (1440px) and Pixel 7 emulation at 360px. It covers:

- axe WCAG 2.2 AA on every page, the try-page result and the send dialog
- no sideways scrolling, and 44px tap targets
- the live gas email arriving and escalating
- a reply edited, flagged, confirmed as a sandbox send and meeting its timer, which persists until reset
- queue filters, spam and the handled history
- the phone layout
- citation links into the policy
- the rules tester, the try page (written, phishing and raw `.eml`)
- the API guards, robots and sitemap

The 5 skips are by design: the API checks run once (desktop), and the phone-layout test runs on mobile only.

**Lighthouse** (mobile, live site, 24 Dec 2026): 100 / 100 / 100 / 100 for performance, accessibility, best practices and SEO on all six pages (`/`, `/inbox`, `/try`, `/rules`, `/policy`, `/how-it-works`). Largest contentful paint 0.9–1.0 s, no layout shift.

---

Lettertray is a Boolean Works product · [booleanworks.com](https://booleanworks.com). Business details shown are sample content.
