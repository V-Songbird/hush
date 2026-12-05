<div align="center">
  <img src="assets/banner-light.png#gh-light-mode-only" alt="Hush" width="900" />
  <img src="assets/banner-dark.png#gh-dark-mode-only" alt="Hush" width="900" />
  <h1>Hush</h1>
  <p><strong>Clear, scannable answers at your chosen length, with quieter long chats.</strong></p>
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

Hush is an add-on for Claude Code, the AI assistant that writes code for you. Long replies turn into walls of text that waste tokens.

Prompts ask for brief answers, but rarely stick. Hush delivers one scannable answer at your chosen length: bold result, file links, blockers, and `Next:`.

In Claude Desktop, it folds intermediate steps to keep chats quiet, and trims noisy output without hiding errors.

<p align="center"><img src="assets/mascot.svg" alt="Ember types under three progress messages and a log. Hush folds the messages into one line, a card offers the shape of the answer, and Ember answers calmly." width="700"></p>

*Ember is the mascot of the Foundry plugins. The scene is an illustration, not a measurement.*

**You ask:** "The login test fails. Fix it."

**You get:** one message:

<p align="center"><img src="assets/example.svg" alt="A chat with Claude when Hush is on. You write: The login test fails. Fix it. Claude answers. In bold: The login test passes again. The token check compared text with a number. Then: verifyToken read the expiry as text, so every token looked expired. I changed one line, the link auth.js:58, to read it as a number. npm test passes: 212 passed, 0 failed, 0 skipped. I did not try a real login in the browser. Last: Next: open the link auth.js:58 and read the one-line change." width="700"></p>

*Illustration, not a recording.*

<details>
<summary>See three <code>/hush:config</code> presets (<code>minimal</code>, <code>standard</code>, <code>explainer</code>)</summary>

<p align="center"><img src="assets/presets.svg" alt="One answer under three Hush presets. Minimal uses 22 words, standard uses 103 words with file cards, and explainer uses 118 words." width="700"></p>

*Sample from the configurator, not a recorded session.*

</details>

## Install

You need Claude Code 2.1.323 or later, and Node.js 22 or later. Node.js runs Hush locally; get it from [the Node.js website](https://nodejs.org).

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

## Does it work?

In recorded test sessions (Claude Code, November 30, 2026), Opus 5.5 and Sonnet 5.5 ran 180 jobs against no plugin, Chisle, ponytail and caveman. Automatic checks graded each job, and blind reader sessions tested clarity.

On Opus 5.5, Hush passed 18 of 18 jobs, wrote 199 words (314 to 439 elsewhere) and cut bills ($0.260 vs $0.271). It led blind reader tests (100.0% and 94.4%) and linked files in 94% to 100% of answers (0% elsewhere).

**Chisle cost less on Opus 5.5 ($0.225), and ponytail passed 18 of 18 at $0.097 on Sonnet 5.5 (Hush: 17 of 18, $0.100). Shorter answers kept 77.8% to 79.2% of detail items.**

<p align="center"><img src="assets/hero.svg" alt="180 Claude Code sessions on Opus 5.5 and Sonnet 5.5. Compares Hush with ponytail, No plugin, Chisle and caveman on file links, clarity, words and cost." width="700"></p>

Results vary between runs. [Hush benchmarks](docs/knowledge/benchmarks.md) holds every batch, method and loss.

## Good to know

- **Token savings come from busy chats.** Heavy output lowers Opus 5.5 bills; short, quiet chats cost slightly more.
- **Short answers skip secondary details.** Ask for depth when needed, or open linked files.
- **Shape is requested, not forced.** The assistant follows it most times; folding runs in Claude Desktop only.
- **It takes the one style slot.** Disable Hush for another style.

[Hush limits](docs/knowledge/limits.md) lists every limit in full.

## Learn more

[How Hush works](docs/knowledge/how-it-works.md) · [Install and update](docs/knowledge/install.md) · [Hush settings](docs/knowledge/settings.md) · [Hush limits](docs/knowledge/limits.md) · [Hush benchmarks](docs/knowledge/benchmarks.md)

Release notes are on the [Hush releases page](https://github.com/V-Songbird/hush/releases). Report a bug on [Hush's issue tracker](https://github.com/V-Songbird/hush/issues), a vulnerability as [SECURITY.md](SECURITY.md) says. To change Hush, read [CONTRIBUTING.md](CONTRIBUTING.md). [Foundry](https://github.com/V-Songbird/foundry) lists the whole family.

## License

MIT, see [LICENSE](LICENSE).
