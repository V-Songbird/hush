---
type: knowledge
summary: "Hush is retired: how to load the last version from a copy, and how to remove an older install."
related_files:
  - README.md
  - .claude-plugin/plugin.json
---

# Install or remove Hush

Hush is retired. It gets no updates, and the marketplace that installed it is no longer available.

Hush works in Claude Code only. It has no Codex package and no Antigravity package.

## Claude Code

You need Claude Code 2.1.323 or later, Node.js 22 or later, and Git to download the copy.

In a terminal, run:

```shell
git clone https://github.com/V-Songbird/hush.git
claude --plugin-dir ./hush
```

This loads Hush for that session only. To check that it worked, run `claude --plugin-dir ./hush plugin list`. The list names `hush@inline`.

## Update

There are no more versions.

## Remove an older install

If you installed Hush from the Foundry marketplace in Claude Code, run this in a terminal:

```shell
claude plugin uninstall hush@foundry
```
