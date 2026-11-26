# FlagPilot

**Talk to your feature flags.** FlagPilot turns a plain-English request like

> "Run a 50/50 experiment on the new checkout button color for web users, measure click-through rate"

into a reviewed, approved, live Flagsmith experiment: flag + variants + metric + experiment, plus a tiny demo app that shows the experiment running.

Built for **Toggle Wars (WeMakeDevs x Flagsmith hackathon), Track 2: AI Agents and Feature Flags**.

## Why

Setting up an A/B experiment in a feature-flag platform means creating a flag, adding multivariate variants, defining a metric, and wiring an experiment. It is mechanical but easy to get wrong. FlagPilot lets an AI agent do the mechanics while a human keeps the decision: the agent proposes, a human reads the plan in plain language, and only an explicit "yes" writes anything.

## How it works

```
your request (plain English)
        |
        v
  parser ---- Gemini (free tier) when GEMINI_API_KEY is set
        |---- built-in rule parser otherwise (works fully offline)
        v
   plan object (JSON you can read)
        |
        v
  human-readable preview
        |
        v
  approval gate  <- you type "yes", otherwise nothing happens
        |
        v
  Flagsmith Management API: flag -> variants -> metric -> experiment
        |
        v
  demo app: evaluates the flag per visitor, records impression + click events
```

Flagsmith's own MCP server covers flags, segments and multivariate options but
[cannot start experiments](https://docs.flagsmith.com/integrating-with-flagsmith/mcp-server).
FlagPilot therefore talks to the [Management REST API](https://docs.flagsmith.com/clients/rest)
for metrics and experiments, which is exactly the gap an agent has to fill.

## Quick start

Requires **Node 22+** and nothing else. No dependencies to install.

```bash
cp .env.example .env   # fill in FLAGSMITH_API_KEY and FLAGSMITH_PROJECT_ID (GEMINI_API_KEY optional)

# See a plan without touching Flagsmith:
node src/cli.js --dry-run "run a 50/50 experiment on the new checkout button for web users, measure click-through rate"

# Review and apply (asks you to type "yes" before any write):
node src/cli.js "run a 50/50 experiment on the new checkout button for web users, measure click-through rate"

# Watch the experiment run:
npm run demo          # then open http://localhost:8080
```

## Getting the Flagsmith inputs

1. Create a free Flagsmith account and project.
2. Organisation Settings -> API Keys -> create an **organisation API key** -> `FLAGSMITH_API_KEY`.
3. Copy the numeric project id from the project settings URL -> `FLAGSMITH_PROJECT_ID`.
4. Copy the **client-side environment key** (Environments -> keys) -> `FLAGSMITH_ENV_KEY` for the demo app.

## Getting the Gemini key (optional)

Create a free key at <https://aistudio.google.com/>. No card is required for the free tier.
Without a key, FlagPilot uses its built-in rule parser, which handles the common experiment
phrasings offline. Set `FLAGPILOT_NO_LLM=1` to force the offline parser.

Free-tier note: content sent to the Gemini free tier may be used to improve Google products.
FlagPilot only ever sends your experiment request text - never account data, secrets, or
personal information.

## Tests

```bash
npm test     # 13 tests: plan validation, rule parser, Flagsmith client (mocked)
```

## What the demo shows

`demo-app/server.js` serves a one-page checkout. Every visitor gets a variant from the
Flagsmith Edge API, the button changes accordingly, and impressions/clicks are recorded to
`demo-app/events.log` so you can watch experiment data arrive in real time.

## Honest engineering notes

- **AI used:** Google Gemini Developer API, model `gemini-4-hydrogen` (free tier), for natural-language
  parsing only. An AI coding assistant was used during development; every line was reviewed,
  tested and is explainable by the author (hackathon rules require this).
- **No paid services:** Flagsmith free tier, Gemini free tier, zero npm dependencies.
- **The approval gate is real:** there is no flag, config value, or CLI switch that bypasses
  the human "yes" before writes.
- **Errors are honest:** if the Flagsmith API rejects a call, the server's own message is
  shown verbatim instead of being swallowed.
- **Limitations:** Flagsmith experimentation is in beta and its win-probability results are
  computed from a connected warehouse; FlagPilot sets the experiment up and records local
  demo events. The results endpoint (`GET /environments/{key}/experiments/{id}/results/`)
  is reachable through the client but returns empty results until a warehouse is connected.
