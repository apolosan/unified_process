---
description: Advance to the next Unified Process activity
allowed-tools: Bash(node:*), Skill
---
!`node "${CLAUDE_PLUGIN_ROOT}/dist/up-cli.mjs" next`

If the output says the process is completed or that no process exists, tell the user and stop. Otherwise invoke the `unified-process:up-*` skill named on the "Next UP activity" line with the Skill tool and carry out that activity, taking the rationale into account.
