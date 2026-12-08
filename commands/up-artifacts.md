---
description: List the generated UP artifacts and open one
argument-hint: "[artifact path or name]"
allowed-tools: Bash(node:*), Read
---
!`node "${CLAUDE_PLUGIN_ROOT}/dist/up-cli.mjs" artifacts`

Artifact requested by the user (may be empty): `$ARGUMENTS`

If an artifact was requested, read the matching file from the list above with the Read tool and show its full contents. Otherwise show the list and ask the user which artifact to open.
