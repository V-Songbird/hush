---
type: knowledge
summary: "Every current limit of Hush and what it means for a user: where cost savings apply, short answers, a requested shape, progress notes, the output style slot, temporary saved output and the optional desktop mod."
related_files:
  - README.md
  - output-styles/hush.md
---

# Hush limits

This page lists every current limit of Hush and what it means for you. The README names the four that matter most, under [Good to know](../../README.md#good-to-know).

| Limit | What it means for you |
| --- | --- |
| Token savings come from busy chats | On Claude Opus 5.5 with desktop tools, Hush lowered the average bill by 6.9% because trimming heavy command output and long history saved 12% to 32%. On short, quiet chats and on Claude Sonnet 5.5, the voice text still makes a session cost slightly more than no plugin; [Hush benchmarks](benchmarks.md#where-hush-loses) gives each batch's model, date and size. |
| A short answer can leave out a detail | Correctness comes before brevity. Ask for depth when you need it, and check the result before you act on it. |
| The shape is asked for, not enforced | The assistant follows the voice most of the time, not always. [Hush benchmarks](benchmarks.md) says how often. |
| Progress notes still appear in a terminal | Earlier voices asked for silence between steps. The current voice does not, so expect short progress notes in a terminal. In the Claude desktop app, the fold hides them, except [some rows that stay drawn](how-it-works.md#the-desktop-mod). You can [hide the notes it cannot fold](settings.md#hide-the-notes-hush-cannot-fold), but not open them later. |
| The voice takes the one output style slot | To use another output style in Claude Code, disable or uninstall Hush. |
| Saved output is temporary | Hush deletes it when the session ends. On Windows, treat the saved files as readable by anything that runs as you. |
| The desktop mod is optional | It draws only in the Claude desktop app. Automated mod tests and light and dark preview checks verify its layout and contrast, while live rendering follows your Claude desktop version. |
