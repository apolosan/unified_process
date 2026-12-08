/**
 * Repository hygiene — nothing about the developer's machine may be committed
 * (AGENTS.md guardrail: no absolute local paths, no machine data). Generated
 * files such as .agent/agents-md-manifest.json once leaked home paths.
 *
 * @rnf RNF-SEC-01 tracked files carry no absolute home paths or the local hostname
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function trackedFiles(): string[] | null {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  } catch {
    return null; // not a git checkout (e.g. npm tarball): nothing to guard
  }
}

/** Absolute home paths (Linux, macOS, Windows) and the root home. */
const MACHINE_PATH = /(?:\/home\/[^/\s"'`]+\/|\/Users\/[^/\s"'`]+\/|[A-Za-z]:\\Users\\[^\\\s"'`]+\\|\/root\/)/;

export function findMachineLeaks(files: string[], read: (file: string) => string, host = hostname()): string[] {
  const hostPattern = host && host.length >= 4 && host !== 'localhost' ? host.toLowerCase() : null;
  const leaks: string[] = [];
  for (const file of files) {
    const text = read(file);
    if (text.includes('\0')) continue; // binary
    text.split('\n').forEach((line, i) => {
      if (MACHINE_PATH.test(line) || (hostPattern && line.toLowerCase().includes(hostPattern))) {
        leaks.push(`${file}:${i + 1}`);
      }
    });
  }
  return leaks;
}

describe('repository hygiene — RNF-SEC-01', () => {
  /**
   * @rnf RNF-SEC-01
   */
  it('RNF-SEC-01: no tracked file contains an absolute home path or this machine hostname', (t) => {
    const files = trackedFiles();
    if (!files) return t.skip('not a git checkout');
    const leaks = findMachineLeaks(files, (f) => {
      try {
        return readFileSync(resolve(root, f), 'utf8');
      } catch {
        return ''; // tracked but deleted in the working tree
      }
    });
    assert.deepEqual(leaks, [], `machine data in tracked files:\n${leaks.join('\n')}`);
  });

  /**
   * @rnf RNF-SEC-01
   */
  it('RNF-SEC-01: the detector flags home paths on every OS and the hostname, but not relative or generic paths', () => {
    // fixtures are concatenated so this file does not trip the tracked-file scan
    const files: Record<string, string> = {
      'a.json': '{"project_root": "/ho' + 'me/alice/projects/x"}',
      'b.md': 'see /Us' + 'ers/bob/dev/readme',
      'c.txt': 'C:\\Us' + 'ers\\carol\\repo',
      'd.ts': "const p = '/ro" + "ot/.config/app';",
      'e.md': 'built on devbox-42 yesterday',
      'ok.md': 'docs/up/01-vision.md and ./scripts/build.mjs and C:\\Windows\\System32 and PROJECT_ROOT/src',
    };
    const leaks = findMachineLeaks(Object.keys(files), (f) => files[f]!, 'devbox-42');
    assert.deepEqual(leaks.map((l) => l.split(':')[0]), ['a.json', 'b.md', 'c.txt', 'd.ts', 'e.md']);
  });
});
