# FoundrReach India

A frugal, end-to-end cold-outreach assignment tool for Indian startups. It uploads/pastes a CV, extracts grounded profile facts, ranks curated startup founders, generates editable personalised emails, supports confirmed SMTP outreach and scheduled delivery, and tracks outreach in Google Calendar.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3001

## Production build

```bash
npm run build
npm start
```

Open http://localhost:3001 after building.

## Core flow

1. Upload PDF/DOCX/TXT or use a sample persona.
2. Review extracted education, companies, skills, interests, city, and target roles.
3. Rank founders with deterministic weighted signals.
4. Inspect startup/founder profiles and email-pattern/DNS evidence.
5. Review individualized messages and recipient addresses; explicitly confirm before sending a batch.
6. Optionally schedule an individual message and track it in Google Calendar.
7. Track SMTP acceptance/failures and manually update replies or later bounces.

## Output visualization

The illustration below shows the kinds of results the app produces: ranked matches, an editable personalized draft, and outreach status tracking. Names and content are fictional examples; actual matches and scores depend on the profile.

![Illustrative FoundrReach results showing ranked matches, an email draft, and outreach tracking](./docs/outreach-output.svg)

See [METHODOLOGY.md](./METHODOLOGY.md) for the matching, extraction, email-finding, and safety methodology.

## Data

The curated database is in `server/data/startups.ts`. It contains startup and founder records sourced from public company pages, portfolio announcements, conference talks, and public bios. Public facts should be revalidated before live outreach.

## Email-finding and verification approach

- Build name/domain candidates from public founder names and startup domains.
- Check syntax, MX, SPF, and mail-provider clues locally with Node DNS.
- Permutations include `first@domain`, `first.last@domain`, `flast@domain`, and `firstlast@domain`.
- The tool does not claim deliverability. Test sends block known startup domains; explicitly confirmed live outreach can send to real addresses when SMTP is configured.
- Scale estimate for 1,000 founders: approximately `$0-$1.50` for a DIY DNS and SMTP-validation waterfall, `$8-$18` hybrid with limited commercial verification credits, or `$35-$90+` for a commercial API-first approach.

## Test-send safety

Default test sending uses Ethereal's temporary sandbox and returns an inspectable preview URL. The Send screen can also submit a reviewed batch to Ethereal using one sandbox account and up to four concurrent SMTP connections; every message goes to the test inbox and appears as a separate preview in Tracker. Ethereal does not deliver these messages to real inboxes. If sandbox SMTP is unavailable, individual test sends record a local sandbox entry. Real startup domains are blocked by `assertSafeTestRecipient`.

## Live sending and Calendar setup

Copy `.env.example` to `.env` and configure SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM`). Gmail SMTP generally requires an app password. Keep credentials local and never commit `.env`.

To connect Google Calendar, create a Google OAuth client for a Web application, add `http://localhost:3001/api/google-calendar/callback` as an authorized redirect URI, and set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALENDAR_REDIRECT_URI` in `.env`. Then restart the API and use **Connect Google Calendar** in Send. The refresh token is stored locally in the ignored `data/google-calendar-token.json`.

Batch sends require review and confirmation of each recipient address and message, then one final authorization. Each message is sent separately. Scheduled emails are processed by the API while it is running and are added to the primary Google Calendar; overdue jobs are processed after a restart. The Tracker records SMTP acceptance, not guaranteed final delivery. SMTP does not provide later bounce or reply events, so mark those manually in the Tracker. If hosting on a non-local origin, add it to the comma-separated `APP_ORIGIN` allowlist.

### Credential-free demo mode

For testing without sending email or accessing Google, set `DEMO_MODE=true` in `.env` and restart the API. Batch sends, test sends, scheduled delivery, and Calendar entries will be simulated and clearly labeled **Demo Sent**; no messages or real Calendar events are created. Set `DEMO_MODE=false` and configure your real credentials before live outreach.
