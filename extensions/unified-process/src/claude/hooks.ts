/**
 * Claude Code adapter — hook handlers (dist/up-hook.mjs <Event>).
 *
 * pi event              → Claude Code hook
 *   session_start        → SessionStart      (full UP context + harness note)
 *   before_agent_start   → UserPromptSubmit  (context + RF-21 quality gate)
 *   input                → UserPromptSubmit / PostToolUse(Skill)  (arm transition)
 *   tool_execution_end   → PostToolUse(up_save_artifact|up_update_state) (progress)
 *   agent_end            → Stop              (decision:block = auto-advance)
 *
 * Policy is shared with pi via decideNextTransition (auto-transition.ts).
 * Failures never block the user (RNF-CC-02): the entry point swallows errors.
 */

import { buildQualityGateReminder, buildUPAgentContext } from '../agent-context.ts';
import {
  decideNextTransition,
  extractActivityFromUPCommand,
  fromClaudeSkillRef,
  toClaudeSkillRef,
} from '../auto-transition.ts';
import {
  clearRecommendedNextAction,
  getEffectiveNextCommand,
  getNextActivity,
  getStatusSummary,
  saveStateToProject,
  type UPState,
} from '../state.ts';
import { loadProjectState } from './host.ts';
import { readClaudeSession, resolveProjectDir, writeClaudeSession, type ClaudeTurn } from './session.ts';

export const MAX_AUTO_CHAIN = 30;
export const MCP_TOOL_PREFIX = 'mcp__plugin_unified-process_up__';

export interface HookInput {
  session_id?: string;
  cwd?: string;
  prompt?: string;
  tool_name?: string;
  tool_input?: any;
  tool_response?: any;
  [key: string]: unknown;
}

export const HARNESS_NOTE = [
  '## Unified Process plugin — Claude Code name mapping',
  '- UP skills written as `/skill:up-X` are the Claude Code skills `unified-process:up-X` (invoke with the Skill tool).',
  `- UP tools written as \`up_*\` (e.g. up_save_artifact) are the MCP tools \`${MCP_TOOL_PREFIX}up_*\`.`,
  '- `/up-next`, `/up-status`, `/up-auto` are the slash commands `/unified-process:up-next` etc.',
  '- External MCP servers named in skills (shadcn, radix, flyonui, design-patterns) appear as `mcp__<server>__<tool>` when configured.',
].join('\n');

function contextOutput(hookEventName: string, additionalContext: string) {
  return { hookSpecificOutput: { hookEventName, additionalContext } };
}

function compactStatus(state: UPState, autoTransition: boolean): string {
  return [
    `[Unified Process] ${getStatusSummary(state)} | next: ${getNextActivity(state) ?? 'COMPLETED'} | auto-transition: ${autoTransition ? 'ON' : 'OFF'}`,
    'Full UP context: /unified-process:up-status.',
  ].join('\n');
}

function fullContext(state: UPState, autoTransition: boolean): string {
  return [HARNESS_NOTE, buildUPAgentContext(state, { autoTransitionEnabled: autoTransition })].join('\n');
}

function freshTurn(command: string | null, chain = 0): ClaudeTurn {
  return { command, progress: false, chain, updated: Date.now() };
}

function isToolError(response: any): boolean {
  return Boolean(response && typeof response === 'object' && (response.isError === true || response.is_error === true));
}

export async function handleHook(event: string, input: HookInput): Promise<object | null> {
  const cwd = resolveProjectDir(input.cwd);
  const sid = input.session_id || 'default';

  if (event === 'SessionStart') {
    const state = await loadProjectState(cwd);
    if (!state) return null;
    const { autoTransition } = await readClaudeSession(cwd);
    return contextOutput('SessionStart', fullContext(state, autoTransition) + buildQualityGateReminder(state));
  }

  if (event === 'UserPromptSubmit') {
    const session = await readClaudeSession(cwd);
    const command = fromClaudeSkillRef(input.prompt ?? '');
    // a human prompt arms (UP skill) or disarms (anything else) and resets the chain
    session.sessions[sid] = freshTurn(command);
    await writeClaudeSession(cwd, session);

    const state = await loadProjectState(cwd);
    if (!state) return null;
    const isUPInvocation = /^\s*\/unified-process:/i.test(input.prompt ?? '');
    const context = isUPInvocation ? fullContext(state, session.autoTransition) : compactStatus(state, session.autoTransition);
    return contextOutput('UserPromptSubmit', context + buildQualityGateReminder(state));
  }

  if (event === 'PostToolUse') {
    const tool = input.tool_name ?? '';
    const session = await readClaudeSession(cwd);
    const turn = session.sessions[sid] ?? freshTurn(null);

    if (tool === 'Skill') {
      const command = fromClaudeSkillRef(String(input.tool_input?.skill ?? ''));
      if (!command) return null;
      turn.command = command;
    } else if (/(^|__)up_(save_artifact|update_state)$/.test(tool)) {
      if (isToolError(input.tool_response)) return null;
      turn.progress = true;
    } else {
      return null;
    }
    session.sessions[sid] = { ...turn, updated: Date.now() };
    await writeClaudeSession(cwd, session);
    return null;
  }

  if (event === 'Stop') {
    const session = await readClaudeSession(cwd);
    const turn = session.sessions[sid];
    if (!session.autoTransition || !turn?.command) return null;

    // disarm first: whatever happens below, the finished turn is consumed
    session.sessions[sid] = freshTurn(null, turn.chain);
    await writeClaudeSession(cwd, session);

    if (turn.chain >= MAX_AUTO_CHAIN) {
      return { systemMessage: `🤖 UP auto-transition paused: ${MAX_AUTO_CHAIN} automatic steps in a row. Send any prompt or /unified-process:up-next to continue.` };
    }

    const state = turn.progress ? await loadProjectState(cwd) : null;
    const decision = decideNextTransition(state, {
      command: turn.command,
      skillName: extractActivityFromUPCommand(turn.command) ?? '',
      progressDetected: turn.progress,
    });
    if (!decision) return null;
    if (decision.kind !== 'dispatch') return { systemMessage: decision.message };

    let command = decision.command;
    if (decision.clearRecommendation && state) {
      const cleared = clearRecommendedNextAction(state);
      await saveStateToProject(cwd, cleared);
      if (command === '/up-next') command = getEffectiveNextCommand(cleared) ?? '';
    }
    const skill = toClaudeSkillRef(command);
    if (!skill) return { systemMessage: '🤖 UP auto-transition: process completed.' };

    session.sessions[sid] = freshTurn(command, turn.chain + 1);
    await writeClaudeSession(cwd, session);
    return {
      decision: 'block',
      reason: `${decision.message}. Invoke the skill \`${skill}\` now with the Skill tool and complete that UP activity, persisting results with ${MCP_TOOL_PREFIX}up_save_artifact / up_update_state.`,
    };
  }

  return null;
}

/** CLI entry: `node up-hook.mjs <Event>` with the hook JSON on stdin. */
export async function runHookCli(event: string | undefined, stdin: string): Promise<string> {
  try {
    const input = JSON.parse(stdin) as HookInput;
    if (!event || !input || typeof input !== 'object') return '';
    const output = await handleHook(event, input);
    return output ? JSON.stringify(output) : '';
  } catch {
    return '';
  }
}
