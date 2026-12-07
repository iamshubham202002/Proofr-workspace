# Methodology

## Approach

The problem was treated as a focused, zero-key proof of a consumer cold-outreach workflow: ingest a candidate background, find relevant startup people, explain why they fit, create a truthful email, and track the next step. The product uses a deterministic local-first pipeline so it remains usable without paid APIs. The five-screen flow is background, ranked people, profile, composer, and tracker.

## Data sourcing

The database is a hand-curated sample of Indian startups across AI, DevTools, SaaS, fintech, climate, deeptech, quick-commerce, and health. Records are sourced from public company websites, public founder bios, accelerator/VC portfolio pages, press releases, public talks, and public GitHub profiles. Startups were chosen for clear public information, Indian engineering relevance, founder accessibility, and reasonable variety. Public facts are retained alongside source attribution in the in-app profiles.

The database count is exposed by `GET /api/health` and can be extended incrementally.

## Email-finding method

For each founder, the tool combines a known public domain with name-pattern permutations and ranks candidates. DNS MX and TXT/SPF checks confirm that a domain accepts mail and help identify Google Workspace, Microsoft 365, Zoho, or custom providers. These checks establish domain plausibility only: they do not verify that one exact mailbox exists.

Credible scale approaches should start with public source discovery, then MX/SPF filtering, then selective SMTP catch-all or verification checks. Estimated cost per 1,000 founders is `$0-$1.50` DIY, `$8-$18` hybrid, or `$35-$90+` commercial API-first.

## Matching and personalisation

Matching is a capped weighted score: shared alma mater, past-company overlap, skill/stack overlap, domain interest, city/stage fit, and target-role fit. The UI shows the exact match signals and the email generator uses only shared facts or explicitly public profile facts. Optional Ollama polishing is constrained to preserve facts and falls back to deterministic generation if unavailable.

## Tools and AI used

- React, TypeScript, Vite, Express, and Node.js
- PDF, DOCX, and TXT parsers
- Node DNS for MX/SPF checks
- Nodemailer for test-email transport
- Optional local Ollama for free open-source drafting polish
- Ethereal as a sandbox test mail preview

No paid AI provider or API key is required.

## Tech stack and architecture

The React app calls an Express API. CV parsing and profile updates run in services, matching is deterministic and shared between API/UI, the founder/startup database is static, and outreach state persists in local JSON. This is deliberately simple, cheap, and portable for an assignment; replacing static storage with PostgreSQL and a job queue is the natural production step.

## Costs

Local development costs `$0`. DNS lookup and deterministic matching use no paid requests. Optional Ollama uses local compute. Ethereal test SMTP is free. At a modest hosted scale, a low-cost VPS/container and object/SQL storage are the main cost. Paid sender and commercial enrichment providers should remain waterfall tools invoked only after qualification.

## Limitations and trade-offs

The CV parser is dictionary/heuristic based rather than an academic-grade resume parser. Founder records are curated rather than continuously scraped. Email patterns are hypotheses, not verified identities. DNS checks cannot prove mailbox existence. Outreach is deliberately prevented from reaching real startup domains. State is file-backed and unsuitable for concurrent multi-user deployment.

## Beyond the product

A production direction would add consented profile imports, source freshness, verification waterfall auditing, opt-out suppression, CRM events, follow-up scheduling, reply classification, team workspaces, and attribution for generated claims. It should move to PostgreSQL/Redis, queue enrichment and verification jobs, and keep live sending behind verified sender domains and explicit user confirmation.
