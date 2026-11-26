# Toggle Wars submission draft (Track 2: Agents and Tools)

Working draft for the submission form and demo video. Review before use;
submitting is a manual step.

## Elevator pitch (short description)

FlagPilot turns a plain-English sentence into a complete, running Flagsmith
experiment: feature flag, variants, metric, and experiment object, created
through the Flagsmith API in one confirmed step. It removes the click-through
setup work that stands between an idea and a tested change.

## Description (long form, mapped to the judge's scorecard)

**The problem.** Every team says "we should test that", and then nobody does,
because setting up an experiment means creating a flag, adding multivariate
options, defining a metric, wiring an experiment, and only then touching the
app. The setup friction kills the experiment, not the idea.

**What FlagPilot does.** You type: "run a 50/50 experiment on the new checkout
button for web visitors, measure click-through rate". FlagPilot parses the
sentence (Gemini free tier, with a fully offline rule-based parser as
fallback), shows you the exact plan, and only after you type `yes` does it
create everything in Flagsmith through the Management API: the flag, the
variant split, the metric, and the experiment linking them. A zero-dependency
demo app then evaluates the flag through the Flagsmith Edge API and shows each
visitor their variant live.

**Use of Flagsmith.** Flagsmith is not decoration here; it is the whole
product. FlagPilot drives the Management API (flags, mv-options,
experiment-metrics, experiments with rollouts) and the demo app evaluates
through the Edge API. The experiment object it creates is the real thing,
visible and manageable in the Flagsmith dashboard.

**Impact.** Any developer who can write a sentence can now start an
experiment in under a minute. The approval gate means it is safe to point at
a production project: nothing is written without an explicit human "yes".

**Creativity.** Natural language in, governed infrastructure out. The
fallback parser means the tool still works with no LLM key and no network to
the model provider, which also makes every test in the repo fully offline.

**Honesty.** Flagsmith Experimentation is in beta; statistical results are
computed from a connected warehouse, so FlagPilot sets the experiment up and
records demo events locally rather than pretending to read back win
probabilities.

## Demo video script (~3 minutes)

1. (0:00-0:20) The problem: show an empty Flagsmith project. "One sentence to
   a running experiment."
2. (0:20-1:00) Run `node src/cli.js "run a 50/50 experiment on the new
   checkout button for web visitors, measure click-through rate"`. Show the
   parsed plan preview. Point out the approval gate.
3. (1:00-1:30) Type `yes`. Show flag, variants, metric, experiment being
   created one by one.
4. (1:30-2:00) Switch to the Flagsmith dashboard: the experiment is there,
   with the linked flag, 50/50 variations, and the primary metric.
5. (2:00-2:30) Run `npm run demo`, open the page twice (or in two browsers):
   one visitor sees control, another sees treatment. Click the button; show
   the event landing in `demo-app/events.log`.
6. (2:30-3:00) Close on the repo: zero dependencies, offline test suite
   (`npm test`, 13 tests), free tiers only.

## Checklist before submitting

- [ ] Repo is public (visibility change is a manual step by the owner)
- [ ] Demo video recorded and linked
- [ ] README screenshot(s) current
- [ ] Submission form filled from this draft and submitted before
      8:00 PM IST, Nov 29, 2026
