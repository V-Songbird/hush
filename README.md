> [!IMPORTANT]
> **Archived — Superseded by [Foundry 2.0](https://github.com/V-Songbird/foundry).** Standalone Foundry 1.x `hush` has been compiled into **[Foundry 2.0](https://github.com/V-Songbird/foundry)** (`foundry@2.0.0`), a single zero-dependency 3-host plugin and unified CLI. The Foundry 1.x marketplace snapshot is preserved at tag [`archive/marketplace-v1`](https://github.com/V-Songbird/foundry/tree/archive/marketplace-v1), and Claude Desktop UI mod tooling now lives in standalone **[Mod Kit](https://github.com/V-Songbird/mod-kit)**.
>
> **Upgrade from Foundry 1.x (Claude Code):**
> ```shell
> claude plugin uninstall hush@foundry
> claude plugin marketplace update foundry
> claude plugin install foundry@foundry
> ```

<div align="center">
  <img src="assets/banner-light.png#gh-light-mode-only" alt="Hush" width="900" />
  <img src="assets/banner-dark.png#gh-dark-mode-only" alt="Hush" width="900" />
  <h1>Hush</h1>
  <p><strong>Turn walls of Claude Code text into one scannable answer with clickable file links.</strong></p>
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

Ask Claude Code one question and back comes a 400-word essay with buried file names and no clear next step. Long logs burn tokens while you hunt for what changed.

Prompts ask for brief replies, then fade. Hush shapes one scannable answer at your chosen length: bold result, clickable file links, gaps, and `Next:`.

In Claude Desktop, it folds progress steps into one bar and trims noisy output without hiding errors.

<p align="center"><img src="assets/mascot.svg" alt="An AI bot unrolls noisy chatter blocks up to a 426-word wall. Ember holds the Hush line and stamps one linked reply." width="700"></p>

*Ember and the Foundry workbench. Illustration, not a timing measurement.*

<p align="center"><img src="assets/example.svg" alt="Visual preview of Claude with Hush active. Four progress steps fold into one bar above a clear reply card linking auth.js:58." width="700"></p>

<details>
<summary>See three <code>/hush:config</code> presets (<code>minimal</code>, <code>standard</code>, <code>explainer</code>)</summary>

<p align="center"><img src="assets/presets.svg" alt="One answer under three Hush presets. Minimal uses 22 words, standard uses 103 words with file cards, and explainer uses 118 words." width="700"></p>

*Sample from the configurator, not a recorded session.*

</details>

## Install

You need Claude Code 2.1.323 or later and [Node.js](https://nodejs.org) 22 or later (runs Hush locally).

1. Open Claude Code.
2. Type these two lines, one at a time:

   ```text
   /plugin marketplace add V-Songbird/foundry
   /plugin install hush@foundry
   ```

3. Start a new session.

To check that it worked, type `/hush:config`. Hush asks how you want your answers shaped. To get a new version, follow [Update](docs/knowledge/install.md#update).

## How to use it

- **Do nothing.** Hush works from your next session.
- **`/hush:config`** picks your reply shape, from `minimal` to `explainer`.
- **`/hush:config only the result and the next step`** sets it in plain words.
- **Say "explain this in depth"** whenever you want one full walkthrough.
- **Send `hush off`** to pause it for one chat, and `hush on` to bring it back.

Most people never change a setting. No setting removes blockers, pending approvals, unverified claims or anything left unchecked. [Hush settings](docs/knowledge/settings.md) lists every switch.

**Optional for Claude Desktop:** paste this prompt to hide thinking notes Hush cannot fold (**you cannot reopen them later**; see [limits and undo](docs/knowledge/settings.md#hide-the-notes-hush-cannot-fold)):

```text
In my user settings file, ~/.claude/settings.json, set
CLAUDE_CODE_THINKING_DISPLAY_UPDATES to "0" inside "env".
Create the file or "env" if it is missing, and keep everything else.
Show me only this change and wait for my yes before you save it.
Do not print other values from the file.
Then tell me how to undo it and to start a new session.
```

## Does it work?

In recorded test sessions (Claude Code, November 30, 2026), Opus 5.5 and Sonnet 5.5 ran 180 isolated jobs against bare Claude, Chisle, ponytail and caveman. Automatic checks graded the work, and blind reader judges tested clarity.

Hush cut Opus 5.5 reply length by 53% (199 words vs 314 to 439 on every rival). It ranked first on blind-reader clarity (100.0% and 94.4%) and linked files in 94.4% to 100% of answers versus 0% elsewhere.

<p align="center"><img src="assets/hero.svg" alt="180 Claude Code sessions comparing Hush against Chisle, ponytail, No plugin and caveman. Hush wrote 199 words with 100% file links." width="700"></p>

**Chisle cost less on Opus 5.5 ($0.225 vs $0.260), and ponytail passed 18 of 18 at $0.097 on Sonnet 5.5 (Hush: 17 of 18, $0.100). Shorter replies kept 77.8% to 79.2% of secondary detail items.**

Results vary between runs. [Hush benchmarks](docs/knowledge/benchmarks.md) holds every batch, method and loss.

## Good to know

- **Token savings come from noisy chats.** Heavy logs lower Opus 5.5 bills; tiny quiet chats cost slightly more.
- **Short replies move detail to files.** Ask for depth anytime, or click the linked files.
- **Shape is requested, not forced.** Step folding runs in Claude Desktop only.
- **Uses the output-style slot.** Pause Hush if you load another output style.

[Hush limits](docs/knowledge/limits.md) lists every limit in full.

**Next on the Foundry workbench:** Pair Hush with [Razor](https://github.com/V-Songbird/razor) to stop code bloat and fake packages, or try [Flint](https://github.com/V-Songbird/flint) for plain-text rules with zero install.

## Learn more

[How Hush works](docs/knowledge/how-it-works.md) · [Install and update](docs/knowledge/install.md) · [Hush settings](docs/knowledge/settings.md) · [Hush limits](docs/knowledge/limits.md) · [Hush benchmarks](docs/knowledge/benchmarks.md)

Release notes are on the [Hush releases page](https://github.com/V-Songbird/hush/releases). Report a bug on [Hush's issue tracker](https://github.com/V-Songbird/hush/issues), a vulnerability as [SECURITY.md](SECURITY.md) says. To change Hush, read [CONTRIBUTING.md](CONTRIBUTING.md). [Foundry](https://github.com/V-Songbird/foundry) lists the whole family.

## License

MIT, see [LICENSE](LICENSE).
