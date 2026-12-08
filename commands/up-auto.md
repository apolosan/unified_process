---
description: Turn automatic UP stage transitions on, off, show the status, or toggle
argument-hint: "[on|off|status]"
allowed-tools: Bash(node:*)
---
Requested mode: `$ARGUMENTS`

Run `node "${CLAUDE_PLUGIN_ROOT}/dist/up-cli.mjs" auto <mode>` where `<mode>` is exactly one of `on`, `off`, `status` or `toggle` (use `toggle` when the requested mode is empty; for anything else, show the usage `/unified-process:up-auto [on|off|status]` and do not run the command). Report the output in one line.
