# Say It In Therapy — Project Memory

A Devvit (Reddit) app that gently nudges users posting about their therapist to bring feelings back into session. Keyword matcher + optional LLM classifier for ambiguous cases. Careful red-flag filter for abuse / crisis / minors.

## Tagline
*"Say it about therapy? Say it in therapy."*

## Stack
- **Runtime:** Devvit (Reddit apps platform)
- **Language:** TypeScript (ESM, `"type": "module"`)
- **Devvit SDK:** `@devvit/public-api` 0.12.13
- **Entry:** `main.ts`
- **Build:** `npm run build` (wraps `devvit build`)

## Prerequisites
- Node.js ≥ 22
- `npm install -g devvit`
- A Reddit account + a subreddit you mod (for testing)

## Detection Model
Bot nudges **only if both** are true:
1. User references a specific therapeutic relationship ("my therapist", "my counselor", "in session", …)
2. User is **outsourcing** feelings about that relationship (withholding, lying, frustration, considering quitting, feeling unheard, …)

General therapy questions, progress celebrations, or "looking for a therapist" posts do **not** trigger.

## Red-Flag Filter (never nudge; optionally reply with resources)
- Therapist sexual boundary violations
- Therapist abuse / coercion / exploitation
- Active suicidal ideation or self-harm intent
- Minor describing an inappropriate therapeutic relationship

## LLM Classifier
Uses Google Gemini 2.5 Flash via the `gemini-api-key` setting, which is stored as a secret app setting. The manifest `devvit.yaml` properly whitelists `generativelanguage.googleapis.com`.

## Key Files
- `main.ts` — Devvit app entry, settings, handlers
- `patterns.md` — documented matcher rules (source of truth for phrase patterns)
- `mine-patterns.mjs` — script for discovering new patterns from real posts
- `test-classify.mjs`, `test-eval.mjs` — offline classifier harnesses
- `README.md` — install + behavior docs
- `devvit.yaml` — Devvit manifest and HTTP domain allowlist

## Typical Commands
```bash
npm install            # one-time
npm run build          # compile via Devvit
devvit upload          # publish a new version
devvit playtest <sub>  # live-test in a subreddit
```

## Cooldown / Config
Per-user cooldown is mod-configurable. The bot never nudges the same user twice within the cooldown window.

## Gotchas
- Without an API key the classifier silently falls back to keyword-only — tests should cover both paths
- Devvit's Redis and Reddit API are `Devvit.configure`d at the top of `main.ts`; adding new capabilities requires updating both the `configure` call and `devvit.yaml`
- This bot is clinical-adjacent but **not** a clinical intervention — tone is "knowing friend," never "analyst"
