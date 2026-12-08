---
description: Run the UP test quality audit (mediocre tests, RF/RNF and surface coverage)
argument-hint: "[strict|report]"
allowed-tools: Bash(node:*)
---
Requested mode: `$ARGUMENTS`

Run `node "${CLAUDE_PLUGIN_ROOT}/dist/up-cli.mjs" audit <mode>` where `<mode>` is `report` if the requested mode is "report", otherwise `strict`. Show the report. If it did not pass, summarize what must be fixed first.
