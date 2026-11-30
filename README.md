<div align="center">
  <img src="assets/banner-light.png#gh-light-mode-only" alt="Hush" width="900" />
  <img src="assets/banner-dark.png#gh-dark-mode-only" alt="Hush" width="900" />
  <h1>Hush</h1>
  <p><strong>One clear, clickable answer at the end: what changed, why, and what to do next.</strong></p>
</div>

<p align="center"><strong>Available on</strong></p>
<table align="center">
  <tr>
    <td align="center"><a href="#install"><img src="assets/edition-claude.svg" alt="" width="80" height="80" /><br />Claude Code</a></td>
  </tr>
</table>
<p align="center">Hush works in Claude Code only.</p>

<p align="center"><a href="#install"><strong>Install</strong></a> · <a href="#how-to-use-it">How to use it</a> · <a href="#does-it-work">Does it work?</a> · <a href="#learn-more">Learn more</a></p>

## What does it do?

Hush is an add-on for Claude Code, the AI assistant that writes code for you. It cuts noisy logs while working and finishes every turn with one clear answer.

Without it, the answer hides inside progress notes, test logs and long paragraphs.

With Hush, the desktop app folds progress notes into one line. Every answer puts the bold result first, then the cause, clickable file links and one next step.

<p align="center"><img src="assets/mascot.svg" alt="Ember types under three progress messages and a log. Hush folds the messages into one line, a card offers the shape of the answer, and Ember answers calmly." width="700"></p>

*Ember is the mascot of the Foundry plugins. The scene is an illustration, not a measurement.*

**You ask:** "The login test fails. Fix it."

**You get:** one message, like this:

```text
**The login test passes again. The token check compared text with a number.**

---

`verifyToken` read the expiry as text, so every token looked expired.
I changed one line, auth.js:58, to read it as a number.

`npm test` passes: 212 passed, 0 failed, 0 skipped.
I did not try a real login in the browser.

---

**Next:** open auth.js:58 and read the one-line change.
```

## Install

You need Claude Code 2.1.323 or later, and Node.js 22 or later. Node.js is a free program that runs Hush's helpers; get it from [the Node.js website](https://nodejs.org).

1. Open Claude Code.
2. Type these two lines, one at a time:

   ```text
   /plugin marketplace add V-Songbird/foundry
   /plugin install hush@foundry
   ```

3. Start a new session.

To check that it worked, type `/hush:config`. Hush asks how you want your answers shaped.

To get a new version, follow [Update](docs/knowledge/install.md#update).

## How to use it

- **Do nothing.** Hush works on its own from the next session.
- **`/hush:config`** picks how much you read, from `minimal` to `explainer`.
- **`/hush:config only the result and the next step`** sets it in your own words.
- **Say "explain this in depth"** for one long answer when you need it.
- **Send `hush off`** to pause it for this session, and `hush on` to bring it back.

Most people never change a setting. No setting removes a blocker, a pending approval, an unverified claim or anything left unchecked. [Hush settings](docs/knowledge/settings.md) lists all of them.

## Does it work?

In recorded test sessions on November 29, 2026, Claude Opus 5.5 ran nine jobs three times each in Claude Code. Hush passed all 27 jobs, cut answers 43% (195 words against 344), and cut the average bill 6.9% ($0.326 against $0.350). File links appeared in 78% of sessions (93% with line numbers) against 0% alone.

Every change clears four gates: isolated job checks, cap meters, 44 Sonnet 5.5 setting checks, and two blind AI judges. One paraphrases answers without copying past four words; another answers three cold-read questions from it (96.3% survival; a 92.6% draft was discarded).

**Quiet jobs still cost more.** Small jobs cost $0.003 to $0.059 more; log-heavy jobs saved 12% to 32%. On Sonnet 5.5, [Hush 2.9.0](https://github.com/V-Songbird/hush/releases/tag/v2.9.0) cost 10.7% more.

Opus 5.5 chart on [Hush 1.13.0](https://github.com/V-Songbird/hush/releases/tag/v1.13.0) (September 28, 2026):

<p align="center"><img src="assets/hero.svg" alt="Words of play-by-play before the answer, one spike per session. Without Hush, 36 sessions average 15.4 words. With Hush, 36 sessions average 1.0 word." width="700"></p>

Results vary between runs. [Hush benchmarks](docs/knowledge/benchmarks.md) holds every batch, method and loss.

## Good to know

- **Savings come from noisy jobs.** Log trims cut Opus 5.5 bills 6.9%; quiet jobs and Sonnet 5.5 pay more.
- **Short can skip a detail.** Ask for depth when needed, and check results first.
- **The shape is requested, not forced.** The assistant follows it most times.
- **It takes the one style slot.** Turn Hush off for another style.

[Hush limits](docs/knowledge/limits.md) lists every limit in full.

## Learn more

[How Hush works](docs/knowledge/how-it-works.md) · [Install and update](docs/knowledge/install.md) · [Hush settings](docs/knowledge/settings.md) · [Hush limits](docs/knowledge/limits.md) · [Hush benchmarks](docs/knowledge/benchmarks.md)

Release notes are on the [Hush releases page](https://github.com/V-Songbird/hush/releases). Report a bug on [Hush's issue tracker](https://github.com/V-Songbird/hush/issues), a vulnerability as [SECURITY.md](SECURITY.md) says. To change Hush, read [CONTRIBUTING.md](CONTRIBUTING.md). [Foundry](https://github.com/V-Songbird/foundry) lists the whole family.

## License

MIT, see [LICENSE](LICENSE).
