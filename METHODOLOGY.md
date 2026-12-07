# FoundrReach Methodology

## Purpose and design principles

FoundrReach demonstrates a local-first workflow for finding relevant Indian startup founders, preparing fact-grounded outreach, and tracking what happens next. The implementation prioritizes explainable matching, editable messages, explicit sending confirmation, and a safe sandbox path. It does not claim that a guessed email address is valid or that SMTP acceptance guarantees inbox delivery.

The five main areas are Background, People, Profile, Send, and Tracker. The sample interface in [the README output visualization](./docs/outreach-output.svg) uses fictional data and is illustrative; actual results depend on the profile and curated records.

## Workflow

1. **Build a candidate profile.** A user uploads a PDF, DOCX, or text file, pastes resume text, or selects a sample profile. Parsers extract text locally. Heuristic dictionaries and patterns identify education, known employers, skills, interests, city, and roles. Users can inspect and edit extracted facts before matching.
2. **Rank curated founders.** Each founder is compared with the candidate profile using deterministic, explainable signals described below.
3. **Review a person and contact hypothesis.** Founder and startup records include public context and an expected email pattern. The app presents this as a guess, not a confirmed mailbox.
4. **Draft and review outreach.** The deterministic generator creates an editable message from overlaps and public profile facts. Users review recipients and copy before any send action.
5. **Send safely and track.** Test sends use a sandbox or local demo mode. Live SMTP sending requires configured credentials and explicit recipient/message confirmation. The Tracker records the outcome and exposes sandbox preview links where available.

## Dataset and sourcing

The application currently contains 28 curated startup records and 34 founder records, maintained in [`server/data/startups.ts`](./server/data/startups.ts). The data spans sectors such as AI, developer infrastructure, fintech, SaaS, climate, deep tech, consumer services, and health. Records include company context, founder biographies, skills/interests, locations, and source-attribution notes.

Records are manually curated from public company pages, founder biographies, portfolio pages, press releases, talks, and public profiles. The application does not continuously scrape or refresh these sources. Information can become stale, so public facts and contact hypotheses should be rechecked before use.

## Profile extraction

PDF, DOCX, and text inputs are converted to text locally by [`server/services/cvParser.ts`](./server/services/cvParser.ts). Education and employer extraction use known-name dictionaries; skills and interests use keyword lists; names and locations use lightweight heuristics. This approach is inexpensive and transparent, but it can miss unfamiliar terminology or misclassify ambiguous text. The extracted facts are editable and should be reviewed before they are used for matching or personalization.

## Matching and ranking

[`rankFoundersForProfile`](./server/services/matcher.ts) computes a deterministic score from profile-to-founder/startup overlaps:

| Signal | Maximum points | Method |
| --- | ---: | --- |
| Exact shared institution | 30 | Normalized institution match |
| Broader IIT alumni network | 14 | IIT match when no exact institution matches |
| Shared past company | 25 | 18 points for the first overlap, +5 for each additional overlap, capped at 25 |
| Shared skills or technology | 24 | 6 points per overlap, capped at 24 |
| Domain or interest alignment | 15 | 9 points for the first overlap, +4 per additional overlap, capped at 15 |
| City, stage, and target-role fit | 12 | 5 for city, 4 for stage, and 3 for a hiring-role match |

The final displayed score is `raw points + 8`, bounded from 18 to 99. Results are ordered by score, with startup name as a deterministic tie-breaker. The score is a relative ranking aid, not a probability of hiring or response. The UI shows the contributing signals so users can understand why a match ranked.

## Email address discovery and domain checks

Each curated founder record has a likely email pattern. The app formats a guessed address and can generate alternatives such as `first@domain`, `first.last@domain`, `flast@domain`, and `firstlast@domain`. Likelihood labels are heuristic and may use the curated preferred pattern; they do not establish that a mailbox exists.

The verifier checks domain syntax and performs local DNS MX and TXT lookups. MX records indicate mail-routing configuration; SPF records and MX hostnames provide limited provider clues. These checks do **not** validate a specific mailbox or guarantee deliverability. The verifier does not send SMTP probes to founder addresses. See [`server/services/emailVerifier.ts`](./server/services/emailVerifier.ts).

## Message generation

[`server/services/emailGenerator.ts`](./server/services/emailGenerator.ts) creates one of three editable tones: warm common ground, builder pitch, or concise direct. The deterministic draft uses shared education/company/skill facts and curated founder/startup context. It includes a list of grounded facts for transparency.

Optional local Ollama polishing can tighten the draft while being instructed not to add facts. If the local model is unavailable, the deterministic draft is retained. The model path is opt-in; no paid AI service or API key is required.

## Sending, safety, and tracking

- **Ethereal sandbox:** Test messages are captured by Ethereal and exposed as individual preview URLs. Ethereal does not deliver them to the entered real inbox. Batch mode reuses one test account and submits up to four messages concurrently.
- **Demo mode:** With `DEMO_MODE=true`, sends and calendar operations are simulated locally; no email is transmitted and no real calendar event is created.
- **Live SMTP:** With demo mode off and SMTP configured, the live outreach flow requires confirmation of each recipient and message. Live sending can reach real addresses; the test-send safeguards should not be confused with a block on confirmed live outreach. For live batch sending, the app also requires Google Calendar access to track the outreach.
- **Test-send restrictions:** Safe test sending blocks domains present in the curated startup data. Use an inbox you control for tests.
- **Tracker:** Outreach status and message metadata are stored locally in `data/outreach-state.json`. SMTP acceptance indicates the SMTP server accepted a message, not that it reached the recipient's inbox. Replies and later bounces are recorded manually.

Keep SMTP and OAuth credentials in a local, ignored `.env` file. Do not commit credentials or personal resume data.

## Architecture and tools

The React and TypeScript frontend calls an Express API. The API uses local parser and matching services, a static TypeScript dataset, Nodemailer for test/live transport, Node DNS for domain checks, and JSON-file persistence. Optional Ollama polishing is local. The small, dependency-light architecture is suitable for a local assignment/demo, not concurrent multi-user production workloads.

## Validation and limitations

Focused automated tests in [`server/__tests__/core.test.ts`](./server/__tests__/core.test.ts) cover CV extraction, ranking, grounded generation, test-recipient restrictions, demo behavior, and related service logic. Build and tests should be run with:

```bash
npm run build
npm test
```

Key limitations:

- The curated dataset and its public-source notes require manual freshness checks.
- Parsing and matching are rule-based; imperfect or sparse profile data affects results.
- Email patterns and DNS signals cannot prove mailbox ownership or deliverability.
- Local JSON storage is not designed for concurrent writes or multiple users.
- Reply and bounce events are not automatically synchronized from SMTP.

For production, add source-freshness tracking, consent and opt-out controls, mailbox verification with audit trails, durable database storage, queued jobs, and authenticated team access. Keep live outreach behind verified sender configuration and clear user confirmation.
