---
description: Show the current Unified Process state (phase, activities, artifacts, auto-transition)
allowed-tools: Bash(node:*)
---
!`node "${CLAUDE_PLUGIN_ROOT}/dist/up-cli.mjs" status`

Show the status above to the user as-is. Do not start any UP activity.
