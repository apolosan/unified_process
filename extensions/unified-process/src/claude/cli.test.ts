/**
 * Claude Code adapter — CLI facade behind the /unified-process:up* commands.
 *
 * @rf RF-CC-06
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { runCli } from './cli.ts';
import { readClaudeSession } from './session.ts';
import { createInitialState, getProjectStatePath, normalizeState, saveStateToProject } from '../state.ts';

let cwd: string;
beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'up-claude-cli-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});
const readState = async () => JSON.parse(await readFile(getProjectStatePath(cwd), 'utf8'));

describe('up-cli — RF-CC-06', () => {
  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: start reads the vision from stdin, persists a new process and hands off to the orchestrator', async () => {
    const out = await runCli(['start'], cwd, 'Library management system for small public libraries.\n');
    assert.equal(out.code, 0);
    const state = await readState();
    assert.match(state.vision, /Library management system/);
    assert.notEqual(state.systemName, 'Unnamed System');
    assert.match(out.stdout, /unified-process:up-orchestrator/);
  });

  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: start with an empty vision and no process asks for the vision instead of creating state', async () => {
    const out = await runCli(['start'], cwd, '   ');
    assert.match(out.stdout, /UP_NEEDS_VISION/);
    await assert.rejects(readFile(getProjectStatePath(cwd), 'utf8'));
  });

  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: start with an empty vision resumes an existing process using its recommended command', async () => {
    await saveStateToProject(cwd, normalizeState({ ...createInitialState('Library', 'v'), completedActivities: ['vision'], recommendedNextCommand: '/skill:up-contracts' }));
    const out = await runCli(['start'], cwd, '');
    assert.match(out.stdout, /UP process resumed: "Library"/);
    assert.match(out.stdout, /unified-process:up-contracts/);
  });

  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: auto off/on persists the project flag that the Stop hook reads', async () => {
    await runCli(['auto', 'off'], cwd);
    assert.equal((await readClaudeSession(cwd)).autoTransition, false);
    assert.match((await runCli(['auto', 'status'], cwd)).stdout, /OFF/);
    await runCli(['auto', 'toggle'], cwd);
    assert.equal((await readClaudeSession(cwd)).autoTransition, true);
    assert.equal((await runCli(['auto', 'sideways'], cwd)).code, 2);
  });

  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: next consumes an explicit recommendation and names the Claude skill to run', async () => {
    await saveStateToProject(cwd, normalizeState({ ...createInitialState('Library', 'v'), completedActivities: ['vision'], recommendedNextCommand: '/skill:up-contracts', recommendedNextReason: 'gap' }));
    const out = await runCli(['next'], cwd);
    assert.match(out.stdout, /unified-process:up-contracts/);
    assert.match(out.stdout, /gap/);
    assert.equal((await readState()).recommendedNextCommand, null);
  });

  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: status and next report the missing process instead of failing', async () => {
    for (const sub of ['status', 'next', 'handoff']) {
      const out = await runCli([sub], cwd);
      assert.equal(out.code, 0);
      assert.match(out.stdout, /No active or recoverable UP process/);
    }
  });

  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: status shows phase, auto mode and artifacts; statusline is a single line', async () => {
    await saveStateToProject(cwd, normalizeState({ ...createInitialState('Library', 'v'), completedActivities: ['vision'] }));
    const status = await runCli(['status'], cwd);
    assert.match(status.stdout, /Unified Process: "Library"/);
    assert.match(status.stdout, /Auto-transition: ON/);
    const line = (await runCli(['statusline'], cwd, JSON.stringify({ workspace: { current_dir: cwd } }))).stdout.trim();
    assert.equal(line.split('\n').length, 1);
    assert.match(line, /requirements/);
  });

  /**
   * @rf RF-CC-06
   */
  it('RF-CC-06: audit rejects unknown modes and unknown subcommands exit with usage', async () => {
    assert.equal((await runCli(['audit', 'lenient'], cwd)).code, 2);
    const unknown = await runCli(['frobnicate'], cwd);
    assert.equal(unknown.code, 2);
    assert.match(unknown.stdout, /Usage/);
  });
});
