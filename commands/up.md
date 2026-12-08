---
description: Start a new Unified Process from a system vision, or resume the one in this project
argument-hint: "[system vision]"
allowed-tools: Bash(node:*), Skill
---
System vision given by the user (may be empty):

<vision>
$ARGUMENTS
</vision>

1. If the vision above is not empty, start a new UP process with this Bash command, putting the vision text verbatim inside the heredoc:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/dist/up-cli.mjs" start <<'UP_VISION'
   <the vision text>
   UP_VISION
   ```

   If the vision is empty, resume instead: `node "${CLAUDE_PLUGIN_ROOT}/dist/up-cli.mjs" start </dev/null`
2. If the output contains `UP_NEEDS_VISION`, ask the user to describe the system to be developed (the System Vision) and stop. When they answer, run step 1 with their text.
3. Otherwise follow the instructions printed by the command: invoke the `unified-process:up-*` skill it names with the Skill tool and carry out that UP activity.
