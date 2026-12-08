# Unified Process for pi and Claude Code

**Version:** `1.4.0`

This repository brings the Object-Oriented Unified Process (UP) to two coding agents. In the [pi coding agent](https://github.com/badlogic/pi-mono) it installs as an extension. In Claude Code it installs as a plugin. Both agents use the same 18 skills, the same 8 tools and the same files on disk. You can start a process in one agent and continue it in the other.

You describe the system you want in a few sentences: the System Vision. The agent then works through the UP activities in order. Each activity writes its artifacts as Markdown under `docs/up/`: vision, requirements, use cases, diagrams, contracts, test plan, design, code, deploy and documentation. The process state lives in `.pi/unified-process/state.json`, so the work survives new sessions.

> **Repository renamed.** In version 1.4.0 the GitHub repository changed from `apolosan/unified_process_pi_extension` to `apolosan/unified_process`, because it is no longer pi-only. GitHub redirects links that use the old name. The npm package name, `@apolosan/unified-process`, did not change.

## Who it is for

- Developers who want the agent to follow a documented OO process, not jump from a prompt straight to code.
- Teams that need traceability from requirements and use cases to contracts, tests and code.
- Students and teachers of OO analysis and design. The workflow follows the book *Analysis and Design of Object-Oriented Information Systems*: use cases, system sequence diagrams, conceptual model, OCL contracts, GRASP object design, interfaces and ORM mapping.

## How a process runs

The UP has four phases. The skills cover them in this order:

| Phase | Activities (one skill each) | Main artifacts in `docs/up/` |
|-------|-----------------------------|------------------------------|
| Inception | `vision`, `requirements` | `01-vision.md`, `02-requirements.md`, `02-use-case-list.md` |
| Elaboration | `use-cases`, `sequence-diagrams`, `conceptual-model`, `contracts` | `03-use-cases/`, `04-dss/`, `05-conceptual-model.md`, `06-contracts/` |
| Construction | `tech-stack`, `tdd`, `design-patterns`, `object-design`, `interface-design`, `design-system`, `data-mapping`, `implementation` | `11-tech-stack.md`, `10-tdd-plan.md`, `12-design-patterns.md`, `07-dcp.md`, `08-interface-design.md`, `13-design-system.md`, `09-data-model.md`, `14-implementation/` |
| Transition | `deploy`, `documentation` | `15-deploy/`, `16-documentation/` |

Two more skills work in every phase. `up-orchestrator` keeps the master plan (`00-process-plan.md`) and decides the next step. `up-5w2h` runs a 5W2H analysis at the start of each activity.

These rules apply during the whole process:

- The `tech-stack` activity locks the stack after the contracts and before the tests.
- The full test battery comes before any implementation. A quality audit rejects trivial tests and checks that each requirement has a test (see [Test-quality enforcement](#test-quality-enforcement)).
- Deploy readiness needs recorded smoke and integration evidence with exit code 0.
- If implementation finds a design gap, the orchestrator sends the process back to the upstream activity that must change.

By default the agent moves to the next activity on its own after each step that saved an artifact or updated the state. You can turn this off and advance by hand.

## Quick start

In pi:

```bash
pi install npm:@apolosan/unified-process
```

```text
/up Inventory control system for small businesses. Employees register product inflows and outflows, manage suppliers and customers, and managers see movement reports and low-stock alerts.
```

In Claude Code:

```text
/plugin marketplace add apolosan/unified_process
/plugin install unified-process@unified-process
/unified-process:up Inventory control system for small businesses. Employees register product inflows and outflows, manage suppliers and customers, and managers see movement reports and low-stock alerts.
```

Use `/up-status` (pi) or `/unified-process:up-status` (Claude Code) to see the phase, the completed activities and the next step.

## Repository layout

The repository is a pi package and a Claude Code plugin at the same time:

- `extensions/unified-process/`: pi extension entrypoint and source. The shared core (state, context, auto-transition, test-quality audit) lives in `src/`.
- `extensions/unified-process/src/claude/`: Claude Code adapter (MCP tool host, hooks, command CLI).
- `skills/up-*/`: the 18 UP skills, used by both agents.
- `.claude-plugin/`: Claude Code plugin manifest and marketplace manifest.
- `commands/`, `hooks/`: Claude Code slash commands and hooks.
- `dist/`: bundled Claude Code adapter, built with `npm run build:claude`.
- `resources/`: dependency manifests and MCP templates.
- `scripts/`: dependency scanning, bootstrap, build and release helpers.

For local pi development, a project-local `.pi/extensions/...` copy works. For sharing, install the package from npm or GitHub.

## Installation in pi

From npm (recommended):

```bash
pi install npm:@apolosan/unified-process
```

From GitHub:

```bash
pi install git:github.com/apolosan/unified_process
```

## Claude Code plugin

The repository root is a Claude Code plugin and a single-plugin marketplace. Install it from inside Claude Code:

```text
/plugin marketplace add apolosan/unified_process
/plugin install unified-process@unified-process
```

With Claude Code 2.1.275 or later, one command does both steps:

```text
/plugin install unified-process --marketplace apolosan/unified_process
```

To try a local checkout without installing it, run `claude --plugin-dir /path/to/unified_process`.

The pi features map to Claude Code like this:

| pi | Claude Code |
|----|-------------|
| `/skill:up-vision` … (18 skills) | `/unified-process:up-vision` …, or the model invokes them with the Skill tool |
| `/up`, `/up-status`, `/up-next`, `/up-auto`, `/up-artifacts`, `/up-audit`, `/up-handoff` | `/unified-process:up`, `/unified-process:up-status`, … |
| tools `up_save_artifact`, `up_update_state`, … (8) | MCP server `up`: `mcp__plugin_unified-process_up__up_save_artifact`, … |
| UP context in the system prompt + RF-21 quality gate | `SessionStart` and `UserPromptSubmit` hooks |
| auto-transition between activities | `Stop` hook: after a step that saved progress, Claude continues with the next `unified-process:up-*` skill |

Notes:

- Both agents read and write `.pi/unified-process/state.json` and `docs/up/`. A process started in one agent can continue in the other. Claude-only session data lives in `.pi/unified-process/claude-session.json`.
- Auto-transition is ON by default. Turn it off with `/unified-process:up-auto off`. It does not continue after a step that saved nothing. It does not repeat the step that just ran. It pauses after 30 automatic steps without a human prompt.
- Claude Code shows each automatic continuation as a "Stop hook blocking error" or "stop hook problem" notice. This is how Claude Code labels a Stop hook that keeps Claude working. It is not a failure.
- Claude Code has no equivalent for pi's status widgets or the `ctrl+shift+y/n/t` shortcuts. For an optional status line, add this to your Claude Code `settings.json` and point it at the plugin's install or checkout folder:

  ```json
  { "statusLine": { "type": "command", "command": "node <plugin-root>/dist/up-cli.mjs statusline" } }
  ```

- Some skills use external MCP servers (design-patterns, shadcn, radix, flyonui). `npm run deps:mcp-template -- --claude` writes `resources/unified-process.claude.mcp.example.json` in the Claude Code `.mcp.json` format.
- The plugin needs no `npm install`. The files `dist/*.mjs` are self-contained bundles for Node 20 or later.
- If you change anything under `extensions/unified-process/src/`, run `npm run build:claude`. `npm run check` fails while `dist/` is out of date.
- Keep `package-lock.json` out of git. Claude Code runs `npm install` for plugins that ship a lockfile.

## Package contents

### Extension

Main extension entrypoint:

- `extensions/unified-process/index.ts`

Registered commands:
- `/up`
- `/up-status`
- `/up-next`
- `/up-auto`
- `/up-artifacts`
- `/up-audit`
- `/up-handoff`

The extension footer/status now also shows the effective next UP command in real time (`up:next`). When the orchestrator persists an explicit recommendation, the extension also renders a compact widget above the editor with the recommended command and rationale, varying the label by recommendation type (forward progression, refinement, jump, coordination, risk-aware).

**Integration verification (v1.3.0):** before declaring implementation or deploy ready, the agent receives a mandatory integration checklist. Run stack/API/smoke/Tier 1 e2e commands, then record evidence with `up_record_integration_check`. The tool writes structured JSONL records to `docs/up/14-implementation/smoke.log` and deploy readiness requires all four check types (`stack_up`, `api_health`, `smoke`, `tier1_integrated_e2e`) with `exit_code: 0`.

Registered tools:
- `up_save_artifact`
- `up_load_artifact`
- `up_update_state`
- `up_list_artifacts`
- `up_record_integration_check` — record check type, command, exit code, and timestamp to `smoke.log`
- `up_require_paths` — validate required integration paths (API, tests, matrix, operations, env template)
- `up_test_quality_audit` — audit the test battery against the anti-mediocre rules (P1), RF/RNF traceability, the UP test surface (use cases, flows, contracts, operations) and the test-type matrix; `mode="strict"` blocks the phase
- `up_generate_handoff` — write `docs/up/15-handoff/HANDOFF-iter-{N}-{ISO}.md` with completion status, uncovered requirements, uncovered surface and the last smoke evidence

### Test-quality enforcement

`up_test_quality_audit` (and `/up-audit`) enforces four axes over the battery:

1. **Anti-mediocre** (P1) — rejects `toBeDefined`-only, trivial names, vendor-targeting and blind-snapshot tests. Fixtures embedded in string literals are not mistaken for tests.
2. **Traceability** — every `RF-NN` / `RNF-NN` of `docs/up/02-requirements.md` must be referenced by an `@rf` / `@rnf` marker (ranges like `RF-09..12` are supported).
3. **Surface coverage** — every use case, use-case flow, system operation, contract post-condition and contract exception must be claimed by a `@surface` marker on a non-mediocre test; the TDD plan can justify an exclusion.
4. **Type matrix** — the `@type` slots must cover the taxonomy committed in `docs/up/10-tdd-plan.md`; the audit reports `planned vs delivered` per type.

### Skills

Included UP skills:

- `up-orchestrator`
- `up-5w2h`
- `up-vision`
- `up-requirements`
- `up-use-cases`
- `up-sequence-diagrams`
- `up-conceptual-model`
- `up-contracts`
- `up-tech-stack`
- `up-tdd`
- `up-design-patterns`
- `up-object-design`
- `up-interface-design`
- `up-design-system`
- `up-data-mapping`
- `up-implementation`
- `up-deploy`
- `up-documentation`

## External dependencies referenced by the skills

The extension and the plugin work without extra services. Several skills, however, call external MCP servers and CLIs.

### MCP servers

Required/recommended MCPs referenced by the skills:
- `design-patterns`
- `shadcn`
- `radix-mcp-server`
- `flyonui`

#### Design Patterns MCP (concrete source + config)

The `design-patterns` MCP expected by `up-design-patterns` is the public repository:
- `https://github.com/apolosan/design_patterns_mcp`

Manual install:

```bash
git clone https://github.com/apolosan/design_patterns_mcp.git .up-tools/design_patterns_mcp
cd .up-tools/design_patterns_mcp
bun install
bun run db:setup
```

Recommended MCP config:

```json
{
  "mcpServers": {
    "design-patterns": {
      "command": "node",
      "args": ["dist/src/mcp-server.js"],
      "cwd": "<INSTALL_PREFIX>/design_patterns_mcp",
      "directTools": true,
      "env": {
        "LOG_LEVEL": "info",
        "DATABASE_PATH": "./data/design-patterns.db",
        "ENABLE_HYBRID_SEARCH": "true",
        "ENABLE_GRAPH_AUGMENTATION": "true",
        "EMBEDDING_COMPRESSION": "true",
        "ENABLE_FUZZY_LOGIC": "true",
        "ENABLE_TELEMETRY": "true",
        "ENABLE_MULTI_LEVEL_CACHE": "true"
      }
    }
  }
}
```

Example MCP configuration template:
- `resources/unified-process.mcp.example.json`

### Companion pi skills

Referenced support skills (pi only; in Claude Code the built-in web search and web fetch tools do this work):
- `context7`
- `brave-search`
- `web-search`
- `web-fetch`

### CLI/tooling

Core CLI/tooling referenced directly by the skills:
- `npm`
- `npx`
- `mmdc` (`@mermaid-js/mermaid-cli`)
- `docker`
- `docker-compose`

Conditional toolchain candidates also referenced by the skills are listed in:
- `resources/unified-process-dependencies.json`

That file includes the broader optional ecosystem mentioned in `up-tech-stack`, such as `jest`, `pytest`, `playwright`, `cypress`, `k6`, `locust`, `semgrep`, `snyk`, `trivy`, `lighthouse`, `pa11y`, `stryker`, `mutmut`, and others.

## Automated dependency procedure

This repository includes an explicit automation layer to **check**, **bootstrap**, and **template** the MCP/CLI dependencies mentioned by the skills.

### Check dependency status

```bash
npm run deps:check
```

or, after global install:

```bash
up-deps check
```

### Scan skill references against the dependency catalog

```bash
npm run deps:scan
npm run check   # dependency scan + extension syntax + Claude bundle freshness + unit tests
npm test        # extension unit tests only
```

## Runtime guarantees

| Capability | The workflow requires | The extension verifies automatically |
|------------|-----------------------|--------------------------------------|
| Artifact I/O boundary | Artifacts stay under `docs/up/` | Yes: save/load reject traversal, absolute paths, encoded traversal, and mixed separator escapes |
| State updates | Only known UP state fields are persisted | Yes: malformed JSON, arrays/primitives, oversized payloads, and unknown fields are rejected |
| Activity completion | Activities advance only from sufficient artifacts | Partially: recovered state uses explicit completion rules and minimum artifact size; semantic completeness remains a skill/reviewer responsibility |
| Integration evidence | Stack/API/smoke/Tier 1 e2e evidence before deploy readiness | Partially: structured JSONL is parsed and all four check types are required, but commands are still executed outside the recording tool |
| Typecheck | Static TypeScript validation | Not yet: `typescript` is not installed in this package, so `npx tsc --noEmit` is a dependency/setup task |

### Install known auto-installable dependencies

```bash
npm run deps:install
```

This now also bootstraps the public `design_patterns_mcp` server automatically when `git` and `bun` are available, then regenerates the MCP template.

To also include supported conditional npm/pip-based tools:

```bash
node ./scripts/setup-dependencies.mjs install-known --include-conditional
```

### Generate an MCP template

```bash
npm run deps:mcp-template              # pi format (.pi/mcp.json)
npm run deps:mcp-template -- --claude  # Claude Code format (.mcp.json)
```

## Notes on automation scope

Not every dependency can be installed safely or universally in a single cross-platform script.

For that reason the automation has two groups:
- Auto-installable dependencies: portable npm/pip packages, plus the git+bun bootstrap for `design_patterns_mcp`.
- System or manual dependencies: tools such as Docker, and OS-level or security-sensitive tools that depend on the platform, credentials or private infrastructure.

## Publishing notes

npm package:
- `@apolosan/unified-process`

GitHub repository (also the Claude Code marketplace source):
- `apolosan/unified_process`

The npm release and the Claude Code plugin share one version number. A test fails if `package.json` and `.claude-plugin/plugin.json` disagree. Claude Code users get a new version when the release is pushed to GitHub. npm users get it after `npm publish`.

### Release script

```bash
NPM_TOKEN=<automation token with write access to the @apolosan scope> \
  node scripts/publish-release.mjs
```

`scripts/publish-release.mjs` (also available as `npm run release:publish`) refuses to
publish unless every pre-flight condition holds: the version in `package.json` is a
plain semver, the tracked tree matches `HEAD` (override with `--allow-dirty`), the
target version is not already on the registry, `npm run check` passes, and the token
authenticates. The token is read from `$NPM_TOKEN`, never printed, and kept only in a
temporary `0600` npmrc that is deleted when the process exits. After a successful
publish the script re-reads the registry to confirm the new version is live.

The script publishes the **tarball** from a neutral working directory: npm gives the
project `.npmrc` (the one next to `package.json`) a higher precedence than any user
config, so a stale `//registry…:_authToken` line there would otherwise silently
shadow `$NPM_TOKEN`. When the repository has such a line the script says so and
ignores it on purpose.

Useful flags: `--dry-run` (validate and build the tarball without publishing, no token
needed), `--otp <code>` (two-factor code), `--registry <url>` (alternative registry),
`--skip-check`, `--provenance` (only honoured by GitHub Actions / GitLab CI).

## License

MIT
