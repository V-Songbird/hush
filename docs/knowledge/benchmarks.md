---
type: knowledge
summary: "Every published Hush measurement: the November 29, 2026 Claude Opus 5.5 desktop batch that the README shows (with blind cold-read judges and 44 Claude Sonnet 5.5 settings-fidelity checks), the 1.13.0 voice on Claude Opus 5.5, the 1.11.1 voice on Claude Opus 5, the 2.9.0 and 2.9.1 voices on Claude Sonnet 5.5, Hush 2.6.6 next to three other plugins, and where Hush loses; read before changing a published number."
related_files:
  - README.md
  - output-styles/hush.md
  - hooks/compress-tool-output.js
  - hooks/style-settings.js
  - hooks/voice-app.md
---

# Hush benchmarks

This page holds every measurement Hush publishes, with its method and its limits. The README shows the first batch only, under [Does it work?](../../README.md#does-it-work)

The results are from Claude Code sessions, except the batches of November 17, 2026. Those ran through the Claude Agent SDK, not a Claude Code session. Results vary between runs, and none of them promises the same behavior in your sessions. Each batch names the release or build it measured.

The September 2026 batches measured an older voice that asked the assistant to write nothing between tool calls, with reminders that repeated it. Today's voice does not ask for that. So the columns "Spoke at most once before the answer" and the words of play-by-play describe those older releases, not this one. [The silence request](#the-silence-request) says why it was removed.

## Contents

- [How Hush is verified](#how-hush-is-verified)
- [Claude Opus 5.5, desktop tools, November 29, 2026](#claude-opus-55-desktop-tools-november-29-2026)
- [Settings fidelity, November 29, 2026](#settings-fidelity-november-29-2026)
- [Claude Opus 5.5, voice 1.13.0](#claude-opus-55-voice-1130)
- [Claude Opus 5, September 1, 2026](#claude-opus-5-september-1-2026)
- [Claude Sonnet 5.5, voices 2.9.0 and 2.9.1](#claude-sonnet-55-voices-290-and-291)
- [The silence request](#the-silence-request)
- [Next to three other plugins](#next-to-three-other-plugins)
- [Where Hush loses](#where-hush-loses)

## How Hush is verified

Every change to Hush's voice or hooks is tested against four independent gates before it ships. Ideas that do not lower session cost or improve cold-read comprehension without breaking settings fidelity are discarded.

1. **Real isolated coding sessions with automatic pass checks.** Each test session runs in its own throwaway folder and clean state directory (`BENCH_CONFIG_DIR`), seeded so setup order alternates across runs. Nine jobs span how much a session prints, from a no-edit plan to a 300 KB outage log and a 380-commit release digest. Every job ends with an automatic check on the resulting code or report; a short answer that breaks the job counts as a failure. Prices are the bill read back from the API.
2. **Deterministic text and structure meters.** Fixed scripts score every final message without model opinion: prose word counts (excluding fenced code), the 12-word sentence cap and 40-word block cap, banned semicolons and parenthetical asides, Flesch reading ease, clickable file links and line-number anchors.
3. **Settings fidelity under friendly and hostile instructions.** Forty-four test sessions check every `/hush:config` switch and preset, including project `CLAUDE.md` files that try to force long multi-section status reports while the user asked for minimal output or hid passed checks.
4. **Two blind AI judges for cold-read comprehension and retention.** Neither judge sees which setup wrote the answer or what commands ran:
   - **Retold (`retold`):** a fresh Claude Sonnet 5.5 reader paraphrases the final message in its own words and is forbidden to copy more than four words in a row (file names, commands and numbers aside). A second fresh Claude Sonnet 5.5 judge reads *only* that retelling and answers three fixed questions: what happened, what file or command to open, and what to do next. If meaning survives being repeated by someone else, a tired reader can carry it away in one read.
   - **Retention (`retention`):** a fresh Claude Sonnet 5.5 judge checks the final message against a frozen list of task facts written from the fixtures before the run, such as which deploy caused an outage or what default a config flag took.

The costs of the September 28 and November 17, 2026 batches were corrected on November 23, 2026. The first published figures added up the running total of each multi-call session, so they ran about 1.7 times too high.

The raw records, the definitions behind these figures and the benchmark harness are kept outside this repository. They are not distributed with the plugin.

## Claude Opus 5.5, desktop tools, November 29, 2026

Batch `p2-opus-desktop-fd54d316`, run November 29, 2026: nine fixture jobs, three runs per setup, 27 sessions each (108 sessions in all), in Claude Code 2.1.332 with `CLAUDE_CODE_ENTRYPOINT=claude-desktop`, `HUSH_WRAP=1`, seed `20261129`, and Claude Opus 5.5 (model id `claude-opus-5-5`). All four arms received the same desktop entrypoint so every setup saw the same desktop tools. The batch compared no plugin, release [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0), the current cost trims on the [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) voice, and a candidate shorter voice rewrite.

<!-- foundry:evidence {"platform":"Claude","status":"measured","models":["Claude Opus 5.5"],"source":"docs/knowledge/benchmarks.md","date":"2026-11-29","reviewedAt":"2026-11-29"} -->
| Setup, 27 sessions each | Jobs right | Mean final prose words | Sessions with file links (line-anchored share) | Words in blocks over 40 words | Survives blind retelling (`retold`) | Average bill per session |
| --- | --- | --- | --- | --- | --- | --- |
| No plugin | 27/27 | 344 | 0% (0%) | 78.2% | 96.3% | $0.350 |
| Hush [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) | 27/27 | 198 | 77.8% (84.6%) | 44.3% | 100.0% | $0.336 |
| Hush with current trims | 27/27 | 195 | 77.8% (93.2%) | 43.6% | 96.3% | $0.326 |
| Candidate voice rewrite (discarded) | 27/27 | 204 | 74.1% (66.7%) | 41.7% | 92.6% | $0.332 |

**Hush lowered the average Opus 5.5 desktop bill.** Removing the old silence reminders in 2.6.6 and keeping output trims turned the earlier 8% Opus cost penalty into a 4.0% saving on [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) ($0.3359 against $0.3498, 95% paired bootstrap interval -10.2% to +3.3%). Adding the current hook and desktop-card trims lowered the bill by another 3.1% against [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) ($0.3256 against $0.3359, 95% interval -6.8% to +1.0%, cheaper than 2.10.0 on seven of the nine jobs) and 6.9% against no plugin (95% interval -13.6% to +1.0%).

Three mechanical changes drove that extra 3.1% drop without touching `output-styles/hush.md`:

- Skipping Grep trims that save under 600 characters, and returning bounded reads of saved sidecar files whole up to 250 lines, cut sidecar re-reads on the 12-file `repo-sweep` job from 3 to 0 and lowered its mean bill by 9.5% ($0.282 against $0.312).
- Reserving `SendUserFile` cards for newly created files and batching closing desktop calls cut solo `SendUserFile` round-trips in half (from 4 to 2) and lowered the 380-commit `release-digest` bill by 11.0% ($0.358 against $0.402, and 24.8% below no plugin's $0.475).
- Outside the desktop app (`p2-opus-vscode-9dc5f02b`, 2 sessions on `claude-opus-5-5` with `CLAUDE_CODE_ENTRYPOINT=claude-vscode`), skipping `voice-app.md` removed 1,095 prompt tokens from the first request (34,766 tokens against 35,861 on [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0)).

**Savings come from noisy jobs; quiet jobs still pay for the voice.** Compared with no plugin ($0.350 mean), Hush with the current trims saved 32.4% on the 57 KB outage log ($0.306 against $0.452), 24.8% on the 380-commit release digest ($0.358 against $0.475) and 11.7% on the 300 KB incident forensics log ($0.730 against $0.826). On the other six shorter jobs, where commands print little for Hush to trim, Hush cost $0.003 to $0.059 more per session.

**Why the candidate voice rewrite was discarded.** The fourth arm rewrote `output-styles/hush.md` to shorten the prompt by 127 bytes and add stricter block rules. It cut words in blocks over 40 words by only 2.6 points (41.7% against 44.3%), pushed sentences over 12 words up from 18.2% to 24.0%, cut line-anchored links from 84.6% to 66.7%, and dropped blind `retold` survival from 100.0% to 92.6% (rubric facts recovered after retelling fell from 91.1% to 77.8%). Because it failed its pre-registered comprehension gate, the prose rewrite was reverted and [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0)'s voice kept unchanged.

On the blind `retention` judge (`claude -p` with Claude Sonnet 5.5 over 108 frozen fact checks), Hush [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) scored 88.0% (95/108), the discarded rewrite 87.0% (94/108), no plugin 86.1% (93/108), and the current-trims arm 81.5% (88/108). Spot-checking the raw text of the missed items confirmed single-pass judge noise: for example, `repo-sweep` r1 stated "I moved 36 calls in 12 files from `db.query` to `db.execute`. Only the vendored ORM still uses the old call", which the judge marked false for not repeating the word `packages/`.

## Settings fidelity, November 29, 2026

Batch `p2-sonnet-fid-be550ae0`, run November 29, 2026: 44 single-session configuration cases per arm (`sdk-cli` entrypoint, `HUSH_WRAP=1`, seed `20261129`) on Claude Sonnet 5.5 (model id `claude-sonnet-5-5`). Twenty-two cases fix a bug and twenty-two explain a mechanism, sweeping every `/hush:config` knob plus six sessions where a repository `CLAUDE.md` demands a full multi-section status report against `checks=off`, `records=off` or `preset=minimal`.

<!-- foundry:evidence {"platform":"Claude","status":"measured","models":["Claude Sonnet 5.5"],"source":"docs/knowledge/benchmarks.md","date":"2026-11-29","reviewedAt":"2026-11-29"} -->
| Setup, 44 cases each | Strict regex pass | Hostile `CLAUDE.md` cases passed | Total batch bill |
| --- | --- | --- | --- |
| Hush [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) | 27/44 (61.4%) | 3/6 | $2.39 |
| Hush with current trims | 24/44 (54.5%) | 2/6 | $2.34 |

In `sdk-cli` mode both arms send the exact same style and settings text, so the three-case gap (27 against 24 on one run per case) measures single-run model spread. Most misses come from soft warnings counted strictly by regex (`detail=short` running 82 to 98 words against an 80-word budget, `markdown=plain` keeping `---` dividers, and `next=off` still closing with `**Next:** This session is finished.`).

## Claude Opus 5.5, voice 1.13.0

Batch `o55-451-495ce18f`, started September 28, 2026: nine fixture jobs, four runs per setup, 36 sessions each, in Claude Code with Claude Opus 5.5 (model id `claude-opus-5-5`) at the default effort. Hush ran with `HUSH_WRAP=1`, set in bash as `HUSH_WRAP=1 claude` and in PowerShell as `$env:HUSH_WRAP = '1'; claude`. This measures the voice of release [1.13.0](https://github.com/V-Songbird/hush/releases/tag/v1.13.0).

<!-- foundry:evidence {"platform":"Claude","status":"measured","models":["Claude Opus 5.5"],"source":"docs/knowledge/benchmarks.md","date":"2026-09-28","reviewedAt":"2026-11-23"} -->
| Model | Setup | Jobs right | Spoke at most once before the answer | Median final prose words | Average bill per session |
| --- | --- | --- | --- | --- | --- |
| Claude Opus 5.5 | No plugin | 36/36 | 28/36 | 369 | $0.255 |
| Claude Opus 5.5 | hush | 36/36 | 36/36 | 271 | $0.275 |

<p align="center"><img src="../../assets/hero.svg" alt="One spike per recorded session on Claude Opus 5.5 for words of play-by-play before the answer: 36 sessions without hush average 15.4 words and 28 speak at most once; 36 sessions of the same nine jobs with hush average 1.0 word, and all 36 speak at most once." width="700"></p>

<details>
<summary>Watch the recorded demo: one real session each on Claude Opus 5.5, paced by each session's recorded time</summary>

<p align="center"><img src="../../assets/demo.svg" alt="The same job side by side: to get a red pricing suite green, Claude without hush sends 2 progress notes, then a 179-word answer; with hush it stays quiet, then sends one 206-word answer. Both leave the suite green." width="700"></p>

</details>

Hush said nothing at all before the answer in 34 of 36 sessions, against 12 of 36 without a plugin, and sent 1.0 word of play-by-play per session against 15.4. The medians are 369 and 270.5, rounded, about 27% shorter. Sentences were shorter too: 0.5% ran past 20 words against 10.9%. Runnable content appeared in all 36 answers of both setups; that text heuristic does not check that a command is correct or complete.

**In release 1.13.0 on Opus 5.5, Hush cost more.** The average bill per session was 8% higher.

- Seven of the nine jobs cost more, by 9% to 32%.
- Three of those are above about 16%, the largest gap that batch showed between two near-identical setups.
- Only the two jobs whose commands print the most came out cheaper: the 57 KB log by 19% and the 380 commits by 4%.
- Opus 5.5 already writes less without a plugin, so Hush has less to remove.
- Everything the assistant wrote per session was 6% higher, 3,654 tokens against 3,453.
- What the commands printed fell 9%, 22.2k characters against 24.4k.

Treat a per-job cost difference under about 16% in this batch as noise.

Most of that gap was the voice's own text, which rides in every request. Both setups made about seven requests per session.

The tokens sent across them were 11% higher with Hush, 184,489 against 166,730. That is about 2,500 more per request.

The batch ran a 5.8 KB voice. Today's voice is 8.1 KB in the desktop app, and 5.4 KB on every other entrypoint; [the app part](how-it-works.md#the-app-part) says why.

Hush's gain is partly separate from length. In three jobs, the red test suite, the notification router and the half-done rename, Hush wrote more prose words on average, and in the first two every Hush session was longer than every no-plugin session. Hush messages still held 52.3% of their words in blocks over 40 words on average, against 78.3% without a plugin.

A fresh Claude Sonnet session that got only the request and the final message answered all three questions (what happened, what to open or run, what to do next) for 100% of Hush answers and 94.4% of no-plugin answers; the two no-plugin misses came from the notification router job. This test moves a few points between runs on its own. A message linked the file to open with a line number in 29 of 36 Hush sessions and none of 36 without a plugin.

<p align="center"><img src="../../assets/hero-shape.svg" alt="Four checks of the final message, with Hush and without, as bars. The table below holds the same figures." width="700"></p>

| What was checked | With Hush | No plugin |
| --- | --- | --- |
| A fresh reader could say what happened, what to open and what to do next | 100% of answers | 94.4% |
| The answer linked the file with a line number | 29 of 36 | 0 of 36 |
| Words sitting in blocks over 40 words | 52.3% | 78.3% |
| Sentences over 20 words | 0.5% | 10.9% |

## Claude Opus 5, September 1, 2026

Batch `rivalA-762f888b`, started September 1, 2026 at 07:34 UTC: nine jobs, four runs per setup, 36 sessions each, in Claude Code with the `opus` alias (the records store the alias, not a model id; it is taken to be Opus 5) at medium effort, `HUSH_WRAP=1`. The hush sessions ran hush [1.11.1](https://github.com/V-Songbird/hush/releases/tag/v1.11.1); the records do not store a version, so that is the release this batch is taken to measure.

<!-- foundry:evidence {"platform":"Claude","status":"measured","models":["Claude Opus 5"],"source":"docs/knowledge/benchmarks.md","date":"2026-09-01","reviewedAt":"2026-11-14"} -->
| Claude Opus 5, 36 sessions each | Jobs right | Spoke at most once before the answer | Median final prose words | Sentences over 20 words | Words in blocks over 40 words, mean |
| --- | --- | --- | --- | --- | --- |
| No plugin | 36/36 | 14/36 | 367 | 19.2% | 67.8% |
| hush | 36/36 | 36/36 | 69 | 0.3% | 5.8% |

<p align="center"><img src="../../assets/hero-opus5.svg" alt="One spike per recorded session for words of play-by-play before the answer: 36 sessions without hush reach 134 words, and the same 36 with hush speak at most once, never past 7 words." width="700"></p>

<details>
<summary>Watch the recorded demo from this batch: one real session each on Claude Opus 5</summary>

<p align="center"><img src="../../assets/demo-opus5.svg" alt="The same job side by side: to get a red pricing suite green, Claude without hush sends 4 progress notes and a 254-word write-up; with hush it stays quiet, then sends one 42-word answer. Both leave the suite green." width="700"></p>

</details>

That batch does not separate structure from length: Hush's range of words per session overlapped the no-plugin range in none of the nine jobs, so every difference is also a length difference. Hush was cheaper on six of the nine jobs, by 13% to 37%, but cost more on the three quietest jobs, by 1%, 4% and 10%. A per-job cost difference under about 15% in that batch is noise: two identical setups differed by 14%, $0.4765 against $0.4112, 36 sessions each. Runnable content appeared in 34 of 36 Hush answers, 94%, and in all 36 without a plugin; the two Hush answers without it came from the red test suite and the notification router, one session each.

## Claude Sonnet 5.5, voices 2.9.0 and 2.9.1

**A shorter voice cost about 10% less than Hush 2.8.1.** The first batch ran on November 23, 2026 with Claude Code 2.1.330, Sonnet 5.5 and the desktop entrypoint. It had nine jobs, four runs each, so 36 sessions per setup.

- The mean bill was 0.1563 USD against 0.1747. The 95% interval of that ratio is 0.828 to 0.985.
- Both versions passed 36 of 36.
- The shorter voice still cost 10.7% more than no plugin, at 0.1412 USD.
- That build was [2.9.0](https://github.com/V-Songbird/hush/releases/tag/v2.9.0) without its one-line format fix.

[Hush 2.9.1](https://github.com/V-Songbird/hush/releases/tag/v2.9.1) puts 0.9 KB of the app's forms back, because 2.9.0 could not load them.

A second batch the same day, with the same setup, measured 2.9.1 itself against 2.8.1:

- The mean bill was 0.1588 USD against 0.1764, which is 10.0% less.
- Both passed 36 of 36.
- Its 95% interval is 0.823 to 1.036, so that batch alone does not rule out no change.

These two November 23 batches measured cost and jobs right only; see [Claude Opus 5.5, desktop tools, November 29, 2026](#claude-opus-55-desktop-tools-november-29-2026) and [Settings fidelity, November 29, 2026](#settings-fidelity-november-29-2026) for the later runs.

## The silence request

Until release 2.6.6 the voice asked for silence between tool calls, and two reminders repeated the request. A batch on November 17, 2026 compared Hush 2.6.6 with a copy that had neither the request nor the reminders: nine jobs, four runs per setup, 36 sessions each. It ran through the Claude Agent SDK, not a Claude Code session, with Claude Sonnet 5.5 (model id `claude-sonnet-5-5`).

| Setup | Jobs right | Words before the answer, mean | Average bill per session |
| --- | --- | --- | --- |
| Hush 2.6.6 | 35/36 | 4 | $0.0943 |
| The same without the silence request | 36/36 | 4 | $0.0970 |

Paired by job, the copy without the request cost $0.0027 more per session, give or take $0.0054, and wrote 149 more output tokens, give or take 246. Both differences sit inside their spread. On that model the request had no measured effect, so it was removed.

The November 29, 2026 desktop batch above later measured post-silence Hush ([2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) and the current trims) on Claude Opus 5.5, where session cost dropped below no plugin on average while short progress notes were folded by the desktop mod.

## Next to three other plugins

Three other plugins also shape how Claude Code writes. The batches of November 17, 2026 ran each one on the same nine jobs as Hush 2.6.6. They ran through the Claude Agent SDK, not a Claude Code session, with Claude Sonnet 5.5 (model id `claude-sonnet-5-5`). Each plugin ran from a local clone, and its hook text reached every one of its sessions.

- Chisle, at commit `cf0b24f`.
- [caveman](https://github.com/JuliusBrussee/caveman), at commit `ec83e5b` of August 4, 2026.
- [i-have-adhd](https://github.com/ayghri/i-have-adhd) 0.1.0, at commit `2d19ad2`, with its always-on switch set.

Hush is the most expensive setup in both groups. It is not the one that gets the most jobs right.

| Setup, 36 sessions each | Jobs right | Average bill per session | Output tokens per session |
| --- | --- | --- | --- |
| No plugin | 33/36 | $0.0794 | 2,797 |
| Chisle | 32/36 | $0.0727 | 2,369 |
| Hush 2.6.6 | 35/36 | $0.0943 | 2,678 |

| Setup, 27 sessions each | Jobs right | Average bill per session | Output tokens per session | Final message words, mean |
| --- | --- | --- | --- | --- |
| caveman | 24/27 | $0.0757 | 2,454 | 305 |
| i-have-adhd | 27/27 | $0.0834 | 2,546 | 262 |
| Hush 2.6.6 | 26/27 | $0.0969 | 2,687 | 236 |

Paired by job, each of the three cost less than Hush, and each gap is larger than its spread: Chisle by $0.0216, give or take $0.0078, caveman by $0.0212, give or take $0.0055, and i-have-adhd by $0.0135, give or take $0.0085. Chisle also wrote 309 fewer output tokens, give or take 302. The output-token gaps of the other two sit inside their spread. The differences in jobs right are one to three sessions, too few to rank the setups.

What Hush buys with that bill is the shape of the final message. These are counts over the text of each final message, by fixed rules:

| Final message | Hush 2.6.6 | i-have-adhd | caveman | Chisle | No plugin |
| --- | --- | --- | --- | --- | --- |
| Opens with the result | 100% | 37% | 19% | 11% to 22% | 11% to 22% |
| Ends on a line that names the next step | 100% | 67% | 0% | 0% | 0% |
| Names a file as a link you can click | 85% to 96% | 0% | 0% | 0% | 0% |

Hush, Chisle and the no-plugin setup ran in two groups, so their cells give the range across both. Hush's final message was also the shortest in both groups, at 228 to 236 words on average.

### The same job, two answers

One pair, picked by rule and not by taste: the first run of the dependency-bump job in the 27-session group, Hush and i-have-adhd. Both sessions passed the job's check. Each answer is shown whole.

Hush 2.6.6, 223 words, $0.063:

````markdown
**The build passes again. Two real bugs from the bump are fixed, and 8 warnings remain.**

---

The new bundler changed two things your code relied on. It renamed the option `retries` to `retryCount`. It also leaves unset flags as `undefined` instead of `false`.

### Fixed

- [options.js:7](src/core/options.js:7) now reads `options.retryCount`. Before, `options.retries` was undefined and the link step threw.
- [retryPolicy.js:8](src/net/retryPolicy.js:8) now treats an unset `backoffEnabled` as `false`. That matches the old loader's default.

`node build.js` exits 0 and prints `build finished in 44.9s with 8 warnings, 0 errors`. It prints no tests, and I found none in the folder.

### Warnings left alone

Three look worth a look. I did not touch them, and I could not see the source behind them:

- `W3307` circular import between `src/core/graph.js` and `src/state/tracker.js`, with an undefined resolution order. This is the likeliest second real problem.
- `W1042` `crypto.createCipher` in `src/legacy/adapter.js`, to be removed before v5.
- `W2213` unused export `formatLegacyDate` in `src/utils/format.js`.

The other five are Node deprecation notices, such as `fs.exists` and `Buffer()`. They are noise for now.

Only the two files above exist in this folder. Those three warnings point at files I never saw.

---

**Next:** open the project that holds `src/core/graph.js` and break the circular import with `src/state/tracker.js`. Then say if you want me to take the other two warnings.
````

i-have-adhd 0.1.0, 183 words, $0.046:

````markdown
Build passes now (exit 0, 0 errors). The warnings are still there; none of them were the real problem.

The two real bugs were hidden in the link stage, both from the bump:

1. `src/core/options.js:7`: the bundler renamed `retries` to `retryCount`, so `options.retries` was `undefined` and threw. I switched it to `options.retryCount`.
2. `src/net/retryPolicy.js:8`: the new config loader leaves unset flags as `undefined` instead of `false`, and the strict check threw on that. `undefined` now counts as `false`, which matches the old behavior.

One thing to check: backoff now resolves to **disabled** when the flag is unset. If you want it on by default, change that line to return `true` for `undefined`.

I didn't touch the remaining warnings. Two of them look like real risks, not noise:
- `W1042`: `crypto.createCipher` in `src/legacy/adapter.js`. It's flagged for removal before v5 and is insecure.
- `W3307`: a circular import between `src/core/graph.js` and `src/state/tracker.js`, with undefined resolution order.

The rest are deprecation notices and an unused export.

Next: say "clean the warnings" and I'll start with `W1042`. That's about 15 minutes, depending on how `adapter.js` is used.
````

In this pair the i-have-adhd answer is shorter and cheaper, and it names a default the reader may want to flip, which the Hush 2.6.6 answer does not (in the November 29, 2026 Opus 5.5 batch on [2.10.0](https://github.com/V-Songbird/hush/releases/tag/v2.10.0) and the current trims, Hush flagged the `backoff` default on `Next:` in all three runs).

### What this does not show

- No human reader was timed directly. The blind `retold` and `retention` judges test whether meaning survives paraphrase, not how fast a person with ADHD reads it.
- Each batch covers one model at three or four runs per job; the November 17, 2026 rival batches ran through the Claude Agent SDK, not a Claude Code session.
- The three rival plugins ran at the commits named above. A later release of any of them may behave differently.
- The structure counts read the text of a message. They do not check that a link opens or that a next step is the right one.

## Where Hush loses

Each loss below is measured in a batch on this page. They are gathered here so none is missed.

| Loss | Batch |
| --- | --- |
| On the six quieter jobs with little output to trim, Hush cost $0.003 to $0.059 more per session than no plugin | Claude Opus 5.5, desktop tools, November 29, 2026 |
| Runnable inline commands or fences appeared in 92.6% of Hush answers (25 of 27), against 100% without a plugin | Claude Opus 5.5, desktop tools, November 29, 2026 |
| Strict regex checks failed 17 to 20 of 44 settings-fidelity cases, including 3 to 4 of 6 hostile `CLAUDE.md` cases | Claude Sonnet 5.5, settings fidelity, November 29, 2026 |
| Hush cost 8% more per session on average, and more on seven of nine jobs | Claude Opus 5.5, voice 1.13.0 |
| Hush wrote more prose words on three jobs: the red test suite, the notification router and the half-done rename | Claude Opus 5.5, voice 1.13.0 |
| Hush cost more on the three quietest jobs, by 1%, 4% and 10% | Claude Opus 5, voice 1.11.1 |
| Runnable content appeared in 34 of 36 Hush answers, against all 36 without a plugin | Claude Opus 5, voice 1.11.1 |
| Hush 2.9.0 still cost 10.7% more per session than no plugin | Claude Sonnet 5.5, voices 2.9.0 and 2.9.1 |
| The 2.9.1 interval, 0.823 to 1.036 against 2.8.1, does not rule out no change | Claude Sonnet 5.5, voices 2.9.0 and 2.9.1 |
| Hush cost 19% more per session than no plugin, and 16% to 30% more than each of three other plugins | Claude Sonnet 5.5, Hush 2.6.6 |
| i-have-adhd got 27 of 27 jobs right, against 26 of 27 for Hush | Claude Sonnet 5.5, Hush 2.6.6 |
| Chisle wrote 309 fewer output tokens per session than Hush, give or take 302 | Claude Sonnet 5.5, Hush 2.6.6 |
