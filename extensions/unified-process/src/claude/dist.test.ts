/**
 * Claude Code adapter — end-to-end checks against the committed bundles in
 * dist/ (what Claude Code actually runs). `npm run check:claude` guarantees
 * dist/ matches the sources.
 *
 * @rf RF-CC-02
 * @rnf RNF-CC-01
 * @rnf RNF-CC-02
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createInitialState, saveStateToProject } from '../state.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const dist = (name: string) => join(root, 'dist', name);
const run = promisify(execFile);

let cwd: string;
beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'up-claude-dist-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

describe('dist/up-mcp.mjs over stdio — RF-CC-02', () => {
  /**
   * @rf RF-CC-02
   * @rnf RNF-CC-01
   */
  it('RF-CC-02: lists the 8 UP tools and saves an artifact into the project it was started in', async () => {
    await saveStateToProject(cwd, createInitialState('Library', 'v'));
    const transport = new StdioClientTransport({ command: process.execPath, args: [dist('up-mcp.mjs')], cwd, stderr: 'ignore' });
    const client = new Client({ name: 'test', version: '0' });
    await client.connect(transport);
    try {
      const { tools } = await client.listTools();
      assert.equal(tools.length, 8);
      assert.deepEqual(tools.find((t) => t.name === 'up_record_integration_check')?.inputSchema.required, ['command', 'exitCode']);

      const saved = await client.callTool({ name: 'up_save_artifact', arguments: { path: '02-requirements.md', content: '# Req' } });
      assert.equal(saved.isError, undefined);
      assert.equal(await readFile(join(cwd, 'docs/up/02-requirements.md'), 'utf8'), '# Req');

      const bad = await client.callTool({ name: 'up_record_integration_check', arguments: { command: 'x', exitCode: 'zero' } });
      assert.equal(bad.isError, true);
    } finally {
      await client.close();
    }
  });
});

describe('dist/up-hook.mjs process contract — RNF-CC-02', () => {
  /**
   * @rnf RNF-CC-02
   */
  it('RNF-CC-02: malformed hook input exits 0 with no output so the user is never blocked', async () => {
    const child = run(process.execPath, [dist('up-hook.mjs'), 'Stop'], { cwd });
    child.child.stdin!.end('{not json');
    const { stdout } = await child;
    assert.equal(stdout, '');
  });

  /**
   * @rf RF-CC-03
   */
  it('RF-CC-03: SessionStart from the bundle emits hook JSON with the UP context for the hook cwd', async () => {
    await saveStateToProject(cwd, createInitialState('Library', 'v'));
    const child = run(process.execPath, [dist('up-hook.mjs'), 'SessionStart'], { cwd: tmpdir() });
    child.child.stdin!.end(JSON.stringify({ session_id: 's', cwd, source: 'startup' }));
    const out = JSON.parse((await child).stdout);
    assert.match(out.hookSpecificOutput.additionalContext, /\*\*System:\*\* Library/);
  });
});
