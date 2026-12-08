/**
 * Claude Code adapter — tool host (Adapter over pi's registerTool contract).
 *
 * @rf RF-CC-02
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { callTool, collectTools } from './host.ts';
import { createInitialState, saveStateToProject, getProjectStatePath } from '../state.ts';

const EXPECTED_TOOLS = [
  'up_save_artifact',
  'up_load_artifact',
  'up_update_state',
  'up_list_artifacts',
  'up_record_integration_check',
  'up_require_paths',
  'up_test_quality_audit',
  'up_generate_handoff',
];

let cwd: string;
beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'up-claude-host-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

describe('collectTools — RF-CC-02', () => {
  /**
   * @rf RF-CC-02
   */
  it('RF-CC-02: captures every pi-registered UP tool with a JSON-Schema object input', () => {
    const tools = collectTools();
    assert.deepEqual([...tools.keys()].sort(), [...EXPECTED_TOOLS].sort());
    const save = tools.get('up_save_artifact')!;
    assert.equal(save.parameters.type, 'object');
    assert.deepEqual([...save.parameters.required].sort(), ['content', 'path']);
  });
});

describe('callTool — RF-CC-02', () => {
  /**
   * @rf RF-CC-02
   */
  it('RF-CC-02: up_save_artifact writes under docs/up and persists the inferred activity to state.json', async () => {
    await saveStateToProject(cwd, createInitialState('Library', 'A library system'));
    const result = await callTool(cwd, 'up_save_artifact', { path: '01-vision.md', content: '# Vision\n\nLibrary.' });
    assert.equal(result.isError, undefined);
    assert.equal(await readFile(join(cwd, 'docs/up/01-vision.md'), 'utf8'), '# Vision\n\nLibrary.');
    const state = JSON.parse(await readFile(getProjectStatePath(cwd), 'utf8'));
    assert.ok(state.artifacts.some((a: { path: string }) => a.path === '01-vision.md'));
  });

  /**
   * @rf RF-CC-02
   */
  it('RF-CC-02: re-reads state from disk on every call, so changes made by hooks/CLI are never overwritten', async () => {
    await saveStateToProject(cwd, createInitialState('Library', 'v'));
    await callTool(cwd, 'up_update_state', { updates: JSON.stringify({ systemName: 'Library Hub' }) });
    // another process (CLI) rewrites the state between tool calls
    await saveStateToProject(cwd, { ...createInitialState('Library Hub', 'v'), currentIteration: 3 });
    await callTool(cwd, 'up_update_state', { updates: JSON.stringify({ recommendedNextReason: 'x' }) });
    const state = JSON.parse(await readFile(getProjectStatePath(cwd), 'utf8'));
    assert.equal(state.currentIteration, 3);
  });

  /**
   * @rf RF-CC-02
   */
  it('RF-CC-02: path traversal is reported as an MCP error and writes nothing outside docs/up', async () => {
    const result = await callTool(cwd, 'up_save_artifact', { path: '../../escape.md', content: 'x' });
    assert.equal(result.isError, true);
    await assert.rejects(stat(join(cwd, '..', 'escape.md')));
  });

  /**
   * @rf RF-CC-02
   */
  it('RF-CC-02: unknown tools and schema-violating input are errors, not crashes', async () => {
    assert.equal((await callTool(cwd, 'up_nope', {})).isError, true);
    const missing = await callTool(cwd, 'up_load_artifact', {});
    assert.equal(missing.isError, true);
    assert.match(missing.content[0]!.text, /path/);
  });
});
