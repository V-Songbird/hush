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

Hush is an add-on for Claude Code, the AI assistant that writes code for you. It folds progress chatter in the desktop app, trims noisy logs without losing errors, and delivers every answer in the shape you choose.

Generic terse prompts drop context, skip file links and break under project `CLAUDE.md` rules.

Each final answer opens with the bold outcome, links files and lines, keeps blockers visible, and ends with `Next:`.

<p align="center"><img src="assets/mascot.svg" alt="Ember types under three progress messages and a log. Hush folds the messages into one line, a card offers the shape of the answer, and Ember answers calmly." width="700"></p>

*Ember is the mascot of the Foundry plugins. The scene is an illustration, not a measurement.*

**You ask:** "The login test fails. Fix it."

**You get:** one message:

<p align="center"><img src="assets/example.svg" alt="A chat with Claude when Hush is on. You write: The login test fails. Fix it. Claude answers. In bold: The login test passes again. The token check compared text with a number. Then: verifyToken read the expiry as text, so every token looked expired. I changed one line, the link auth.js:58, to read it as a number. npm test passes: 212 passed, 0 failed, 0 skipped. I did not try a real login in the browser. Last: Next: open the link auth.js:58 and read the one-line change." width="700"></p>

*Illustration, not a recording.*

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

- **Do nothing.** Hush works from the next session.
- **`/hush:config`** picks how much you read, from `minimal` to `explainer`.
- **`/hush:config only the result and the next step`** sets it in your own words.
- **Say "explain this in depth"** for one long answer.
- **Send `hush off`** to pause it for this session, and `hush on` to bring it back.

Most people never change a setting. No setting removes a blocker, a pending approval, an unverified claim or anything left unchecked. [Hush settings](docs/knowledge/settings.md) lists all of them.

**Recommended for the desktop app:** this request hides notes Hush cannot fold, in every project. **You cannot open them later.** [Limits and undo](docs/knowledge/settings.md#hide-the-notes-hush-cannot-fold).

```text
In my user settings file, ~/.claude/settings.json, set
CLAUDE_CODE_THINKING_DISPLAY_UPDATES to "0" inside "env".
Create the file or "env" if it is missing, and keep everything else.
Show me only this change and wait for my yes before you save it.
Do not print other values from the file.
Then tell me how to undo it and to start a new session.
```

<details>
<summary>See three `/hush:config` presets (`minimal`, `standard`, `explainer`)</summary>

<p align="center"><img src="assets/presets.svg" alt="One answer under three Hush presets. Minimal uses 22 words, standard uses 103 words with file cards, and explainer uses 118 words." width="700"></p>

</details>

## Does it work?

In recorded test sessions (Claude Code, November 30, 2026), Opus 5.5 and Sonnet 5.5 ran 180 jobs against no plugin, Chisle, ponytail and caveman. Automatic checks graded each job, and blind reader sessions tested clarity.

On Opus 5.5, Hush passed 18 of 18 jobs, wrote 199 words (314 to 439 elsewhere) and cut bills ($0.260 vs $0.271). It led blind reader tests (100.0% and 94.4%) and linked files in 94% to 100% of answers (0% elsewhere).

**Chisle cost less on Opus 5.5 ($0.225), and ponytail passed 18 of 18 at $0.097 on Sonnet 5.5 (Hush: 17 of 18, $0.100). Shorter answers kept 77.8% to 79.2% of detail items.**

<p align="center"><img src="assets/hero.svg" alt="180 Claude Code sessions on Opus 5.5 and Sonnet 5.5. Compares Hush with ponytail, No plugin, Chisle and caveman on file links, clarity, words and cost." width="700"></p>

Results vary between runs. [Hush benchmarks](docs/knowledge/benchmarks.md) holds every batch, method and loss.

## Good to know

- **Savings come from noisy jobs.** Log trims lower Opus 5.5 bills, while quiet jobs pay a small voice cost.
- **Short can skip secondary details.** Ask for depth when needed, or open linked files.
- **The shape is requested, not forced.** The assistant follows it most times.
- **It takes the one style slot.** Turn Hush off for another style.

[Hush limits](docs/knowledge/limits.md) lists every limit in full.

## Learn more

[How Hush works](docs/knowledge/how-it-works.md) · [Install and update](docs/knowledge/install.md) · [Hush settings](docs/knowledge/settings.md) · [Hush limits](docs/knowledge/limits.md) · [Hush benchmarks](docs/knowledge/benchmarks.md)

Release notes are on the [Hush releases page](https://github.com/V-Songbird/hush/releases). Report a bug on [Hush's issue tracker](https://github.com/V-Songbird/hush/issues), a vulnerability as [SECURITY.md](SECURITY.md) says. To change Hush, read [CONTRIBUTING.md](CONTRIBUTING.md). [Foundry](https://github.com/V-Songbird/foundry) lists the whole family.

## License

MIT, see [LICENSE](LICENSE).
