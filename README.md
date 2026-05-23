# Say It In Therapy 🪞

**"Say it about therapy? Say it in therapy."**

A Devvit app that gently reminds users to bring their feelings about therapy back into the therapeutic relationship. Not a clinical intervention — a knowing nudge from a bot that gets it.

## What It Does

When someone in your subreddit posts something like *"I can't tell my therapist I'm angry at her"* or *"I lied to my therapist about how much I've been drinking,"* this bot replies with a brief, warm, normalizing message that encourages them to bring those feelings into session.

It does **not**:
- Interpret anyone's psychology
- Analyze transference, attachment styles, or resistance
- Engage in follow-up conversation
- Nudge the same person more than once per configurable cooldown period

## How Detection Works

The bot requires **both** conditions to be true:

1. **Therapy relationship reference** — the user mentions a specific therapeutic relationship ("my therapist," "my counselor," "in session," etc.)
2. **Outsourcing signal** — the user is processing feelings *about* that relationship outside of it (withholding, lying, frustration, considering quitting, feeling unheard, etc.)

Posts that are just asking general therapy questions, celebrating progress, or looking for a new therapist are **not** triggered.

### Red Flag Filter

If the bot detects any of the following, it **does not nudge**:

- Therapist sexual boundary violations
- Therapist abuse, coercion, or exploitation
- Active suicidal ideation or self-harm intent
- A minor describing an inappropriate therapeutic relationship

Depending on your settings, it either stays silent or replies with crisis/ethics resources.

### Optional: LLM Classification

If you provide a Gemini API key, the bot will use Gemini 2.5 Flash to classify ambiguous posts more accurately. This catches implicit patterns that keywords miss (e.g., *"I just don't think she gets it"*). Without an API key, the bot uses keyword matching only.

## Installation

### Prerequisites

- [Node.js](https://nodejs.org/) v22+
- [Devvit CLI](https://developers.reddit.com/docs/get-started): `npm install -g devvit`
- A Reddit account
- A subreddit you moderate (for testing)

### Setup

```bash
# Clone or download this project
cd say-it-in-therapy

# Install dependencies
npm install

# Login to Reddit via Devvit
devvit login

# Upload the app (you'll name it, confirm NSFW status, and complete a CAPTCHA)
devvit upload

# Playtest on your test subreddit (creates hot-reloading dev session)
devvit playtest r/<your-test-subreddit>

# Once ready for other mods to find and install:
devvit publish
```

### Configure

After installation, configure the app at:
`https://developers.reddit.com/r/<your-subreddit>/apps/sayitintherapy`

## Mod Settings

| Setting | Default | Description |
|---------|---------|-------------|
| Monitor new posts | ✅ | Scan new posts for therapy-related content |
| Monitor new comments | ✅ | Scan new comments for therapy-related content |
| Per-user cooldown (days) | 30 | Days before the bot can nudge the same user again |
| Post crisis resources on red-flag content | ❌ | Reply with crisis resources when abuse/crisis is detected (if disabled, bot stays silent) |
| Gemini API key | — | Optional. Enables LLM-powered classification for better accuracy |

### Setting the Gemini API Key (Optional)

The API key is stored as an app-level secret (encrypted, never in source code):

```bash
devvit settings set gemini-api-key
```

## Mod Menu Actions

Moderators get a right-click menu item on any post or comment: **"Test Say It In Therapy detection"**. This runs the keyword classifier and shows the result (nudge / red-flag / skip) without posting a reply. Useful for tuning expectations.

## Architecture

```
PostSubmit / CommentSubmit trigger
        │
        ▼
  Content too short? ──→ skip
        │
        ▼
  Content type monitored? ──→ skip
        │
        ▼
  User on cooldown? ──→ skip
        │
        ▼
  Thread already nudged? ──→ skip
        │
        ▼
  ┌─────────────────────┐
  │   CLASSIFY TEXT      │
  │                      │
  │  API key set?        │
  │  ├─ Yes → LLM+kw    │
  │  └─ No  → kw only   │
  └──────────┬──────────┘
             │
     ┌───────┼───────┐
     ▼       ▼       ▼
   skip   red-flag  nudge
     │       │       │
     │       │       ▼
     │       │    Reply with
     │       │    random nudge
     │       │    + bot footer
     │       ▼
     │    Crisis resources
     │    (if setting enabled)
     ▼
   (silence)
```

## Response Examples

The bot randomly selects from multiple response templates to avoid Reddit's spam detection for substantially similar content. All responses follow the same structure:

1. **Normalize** — acknowledge that processing online makes sense
2. **Reframe gently** — note that the feelings about the relationship are the work
3. **Leave the door open** — don't prescribe, just plant the seed

Each response ends with a bot disclosure footer per Reddit's Responsible Builder Policy.

## Rate Limiting

- **Per-user**: Configurable cooldown (default 30 days). Stored in Redis with 90-day TTL.
- **Per-thread**: One nudge per post thread (7-day TTL). Prevents pile-ons in active threads.
- **Reddit API**: Devvit handles Reddit API rate limiting automatically.

## Design Philosophy

This bot is a **Clinical Mirror, not a Clinical Map**. It reflects the feeling back without interpreting *why* the user feels it. The interpretation is for their therapist.

Read the full prompt spec: [say-it-in-therapy-prompt-spec.md](./docs/prompt-spec.md)

## License

MIT

## Credits

Conceptualized as a psychoeducation tool grounded in the principle: *"Anything said about therapy should be said in therapy."*
