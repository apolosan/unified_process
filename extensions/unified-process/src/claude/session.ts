/**
 * Claude Code adapter — per-project session file replacing pi's session
 * entries (`up-auto-mode`, in-memory activeAutoTransition). Hooks, CLI and
 * MCP server are separate processes, so everything lives on disk.
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const CLAUDE_SESSION_RELATIVE_PATH = '.pi/unified-process/claude-session.json';
const MAX_TRACKED_SESSIONS = 10;

export interface ClaudeTurn {
  /** Canonical `/skill:up-X` command running in this session, or null when disarmed. */
  command: string | null;
  progress: boolean;
  /** Automatic Stop-hook continuations since the last human prompt. */
  chain: number;
  updated: number;
}

export interface ClaudeSessionFile {
  autoTransition: boolean;
  sessions: Record<string, ClaudeTurn>;
}

/** Project root: explicit hook cwd → UP_PROJECT_DIR → CLAUDE_PROJECT_DIR → process cwd. */
export function resolveProjectDir(cwd?: unknown): string {
  if (typeof cwd === 'string' && cwd) return cwd;
  return process.env.UP_PROJECT_DIR || process.env.CLAUDE_PROJECT_DIR || process.cwd();
}

export async function readClaudeSession(cwd: string): Promise<ClaudeSessionFile> {
  try {
    const raw = JSON.parse(await readFile(join(cwd, CLAUDE_SESSION_RELATIVE_PATH), 'utf8'));
    return {
      autoTransition: raw?.autoTransition !== false,
      sessions: raw?.sessions && typeof raw.sessions === 'object' ? raw.sessions : {},
    };
  } catch {
    return { autoTransition: true, sessions: {} };
  }
}

export async function writeClaudeSession(cwd: string, data: ClaudeSessionFile): Promise<void> {
  const sessions = Object.entries(data.sessions)
    .sort(([, a], [, b]) => b.updated - a.updated)
    .slice(0, MAX_TRACKED_SESSIONS);
  const path = join(cwd, CLAUDE_SESSION_RELATIVE_PATH);
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify({ ...data, sessions: Object.fromEntries(sessions) }, null, 2)}\n`, 'utf8');
  await rename(tmp, path);
}

export async function setAutoTransition(cwd: string, enabled: boolean): Promise<void> {
  const data = await readClaudeSession(cwd);
  await writeClaudeSession(cwd, { ...data, autoTransition: enabled });
}
