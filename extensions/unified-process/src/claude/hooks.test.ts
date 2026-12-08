/**
 * Claude Code adapter — hooks that replace pi's before_agent_start, input,
 * tool_execution_end and agent_end handlers.
 *
 * @rf RF-CC-03
 * @rf RF-CC-04
 * @rf RF-CC-05
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { handleHook, MAX_AUTO_CHAIN } from './hooks.ts';
import { setAutoTransition } from './session.ts';
import { ACTIVITY_ORDER, createInitialState, getProjectStatePath, normalizeState, saveStateToProject, type UPState } from '../state.ts';

let cwd: string;
const sid = 'session-1';
beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'up-claude-hooks-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

async function withState(patch: Partial<UPState> = {}) {
  await saveStateToProject(cwd, normalizeState({ ...createInitialState('Library', 'A library system'), ...patch }));
}
const prompt = (text: string) => handleHook('UserPromptSubmit', { session_id: sid, cwd, prompt: text });
const toolUse = (tool_name: string, tool_input: unknown = {}, tool_response: unknown = {}) =>
  handleHook('PostToolUse', { session_id: sid, cwd, tool_name, tool_input, tool_response });
const stop = () => handleHook('Stop', { session_id: sid, cwd, stop_hook_active: false }) as Promise<any>;
const SAVE = 'mcp__plugin_unified-process_up__up_save_artifact';

describe('context injection — RF-CC-03', () => {
  /**
   * @rf RF-CC-03
   */
  it('RF-CC-03: SessionStart injects the UP context plus the pi→Claude name mapping when a process exists', async () => {
    await withState({ completedActivities: ['vision'] });
    const out: any = await handleHook('SessionStart', { session_id: sid, cwd, source: 'startup' });
    const ctx = out.hookSpecificOutput.additionalContext as string;
    assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
    assert.match(ctx, /\*\*System:\*\* Library/);
    assert.match(ctx, /\/skill:up-X.*unified-process:up-X/);
    assert.match(ctx, /mcp__plugin_unified-process_up__up_/);
  });

  /**
   * @rf RF-CC-03
   */
  it('RF-CC-03: stays silent on SessionStart and plain prompts when no UP process exists', async () => {
    assert.equal(await handleHook('SessionStart', { session_id: sid, cwd, source: 'startup' }), null);
    assert.equal(await prompt('hello'), null);
  });

  /**
   * @rf RF-CC-03
   * @rf RF-21
   */
  it('RF-CC-03: UserPromptSubmit carries the RF-21 quality gate when the next activity writes tests', async () => {
    await withState({ completedActivities: ACTIVITY_ORDER.slice(0, ACTIVITY_ORDER.indexOf('tdd')) });
    const out: any = await prompt('continue');
    assert.match(out.hookSpecificOutput.additionalContext, /Mandatory Quality Gate \(RF-21\)/);
  });

  /**
   * @rf RF-CC-03
   */
  it('RF-CC-03: a plain prompt gets a compact status, a UP skill prompt gets the full context', async () => {
    await withState({ completedActivities: ['vision'] });
    const plain: any = await prompt('what now?');
    const skill: any = await prompt('/unified-process:up-requirements');
    assert.ok(plain.hookSpecificOutput.additionalContext.length < 600);
    assert.match(skill.hookSpecificOutput.additionalContext, /Generated artifacts/);
  });
});

describe('auto-transition via Stop — RF-CC-04 / RF-CC-05', () => {
  /**
   * @rf RF-CC-04
   */
  it('RF-CC-04: after a UP skill persisted an artifact, Stop blocks and routes Claude to the orchestrator skill', async () => {
    await withState({ completedActivities: ['vision'] });
    await prompt('/unified-process:up-vision');
    await toolUse(SAVE, { path: '01-vision.md' }, { content: [{ type: 'text', text: 'ok' }] });
    const out = await stop();
    assert.equal(out.decision, 'block');
    assert.match(out.reason, /unified-process:up-orchestrator/);
  });

  /**
   * @rf RF-CC-04
   */
  it('RF-CC-04: an orchestrator run started through the Skill tool continues with the next canonical activity', async () => {
    await withState({ completedActivities: ['vision'] });
    await prompt('please orchestrate');
    await toolUse('Skill', { skill: 'unified-process:up-orchestrator' });
    await toolUse('mcp__plugin_unified-process_up__up_update_state');
    const out = await stop();
    assert.match(out.reason, /unified-process:up-requirements/);
  });

  /**
   * @rf RF-CC-05
   */
  it('RF-CC-05: without persisted progress Stop does not block and tells the user why it paused', async () => {
    await withState({ completedActivities: ['vision'] });
    await prompt('/unified-process:up-requirements');
    const out = await stop();
    assert.equal(out.decision, undefined);
    assert.match(out.systemMessage, /paused/);
  });

  /**
   * @rf RF-CC-05
   */
  it('RF-CC-05: a failed artifact save is not progress', async () => {
    await withState({ completedActivities: ['vision'] });
    await prompt('/unified-process:up-requirements');
    await toolUse(SAVE, {}, { isError: true, content: [{ type: 'text', text: 'Invalid path' }] });
    assert.equal((await stop()).decision, undefined);
  });

  /**
   * @rf RF-CC-05
   */
  it('RF-CC-05: /up-auto off disables the Stop continuation', async () => {
    await withState({ completedActivities: ['vision'] });
    await setAutoTransition(cwd, false);
    await prompt('/unified-process:up-vision');
    await toolUse(SAVE);
    assert.equal(await stop(), null);
  });

  /**
   * @rf RF-CC-05
   */
  it('RF-CC-05: stops chaining after MAX_AUTO_CHAIN automatic continuations without a human prompt', async () => {
    await withState({ completedActivities: ['vision'] });
    await prompt('/unified-process:up-vision');
    let blocks = 0;
    for (let i = 0; i < MAX_AUTO_CHAIN + 3; i++) {
      await toolUse(SAVE);
      if ((await stop())?.decision === 'block') blocks++;
    }
    assert.equal(blocks, MAX_AUTO_CHAIN);
  });

  /**
   * @rf RF-CC-04
   */
  it('RF-CC-04: dispatching an explicit recommendation clears it from state.json so it is not replayed', async () => {
    await withState({ completedActivities: ['vision'], recommendedNextCommand: '/skill:up-contracts', recommendedNextReason: 'gap' });
    await prompt('/unified-process:up-orchestrator');
    await toolUse(SAVE);
    const out = await stop();
    assert.match(out.reason, /unified-process:up-contracts/);
    const state = JSON.parse(await readFile(getProjectStatePath(cwd), 'utf8'));
    assert.equal(state.recommendedNextCommand, null);
  });

  /**
   * @rf RF-CC-04
   */
  it('RF-CC-04: a /up-next recommendation resolves to the next canonical activity skill', async () => {
    await withState({ completedActivities: ['vision', 'requirements'], recommendedNextCommand: '/up-next' });
    await prompt('/unified-process:up-orchestrator');
    await toolUse(SAVE);
    assert.match((await stop()).reason, /unified-process:up-use-cases/);
  });

  /**
   * @rf RF-CC-05
   */
  it('RF-CC-05: a non-UP prompt disarms a previously armed transition', async () => {
    await withState({ completedActivities: ['vision'] });
    await prompt('/unified-process:up-vision');
    await prompt('unrelated question');
    await toolUse(SAVE);
    assert.equal(await stop(), null);
  });
});
