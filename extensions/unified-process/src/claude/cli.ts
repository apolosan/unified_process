/**
 * Claude Code adapter — CLI facade (dist/up-cli.mjs) behind the plugin's
 * /unified-process:up* commands. Mirrors pi's commands.ts using the shared
 * texts in command-text.ts; interactive pi UI (input/select) is replaced by
 * instructions to Claude in commands/*.md.
 */

import { formatRecommendedNextStatus } from '../auto-transition.ts';
import {
  buildResumeFollowUp,
  buildStartFollowUp,
  formatAuditLines,
  formatAutoMode,
  formatHandoffLines,
  formatStatusMessage,
  getNoStateMessage,
} from '../command-text.ts';
import {
  clearRecommendedNextAction,
  createInitialState,
  getEffectiveNextCommand,
  getNextActivity,
  getRecommendedNextCommand,
  getStatusSummary,
  saveStateToProject,
} from '../state.ts';
import { deriveSystemNameFromVision, normalizeVisionText } from '../system-name.ts';
import { runTestQualityAudit } from '../test-quality/audit-tool.ts';
import { writeHandoffDocument } from '../test-quality/handoff-tool.ts';
import { loadProjectState } from './host.ts';
import { readClaudeSession, resolveProjectDir, setAutoTransition } from './session.ts';

export interface CliResult {
  stdout: string;
  code: number;
}

const USAGE =
  'Usage: up-cli <start|status|next|auto [on|off|toggle|status]|artifacts|audit [strict|report]|handoff|statusline>';

/** Rewrites canonical `/skill:up-X` references into Claude plugin skill names. */
export function claudeify(text: string): string {
  return text.replace(/\/skill:up-([a-z0-9-]+)/gi, (_m, skill: string) => `unified-process:up-${skill.toLowerCase()}`);
}

const ok = (...lines: string[]): CliResult => ({ stdout: `${lines.join('\n')}\n`, code: 0 });
const usage = (message = USAGE): CliResult => ({ stdout: `${message}\n`, code: 2 });

export async function runCli(argv: string[], cwd: string, stdin = ''): Promise<CliResult> {
  const [sub, arg = ''] = argv;
  const mode = arg.trim().toLowerCase();

  switch (sub) {
    case 'start': {
      const vision = normalizeVisionText(stdin || argv.slice(1).join(' '));
      if (vision) {
        const state = createInitialState(deriveSystemNameFromVision(vision), vision);
        await saveStateToProject(cwd, state);
        return ok(`🔄 UP process started: "${state.systemName}"`, '', claudeify(buildStartFollowUp(state)));
      }
      const state = await loadProjectState(cwd);
      if (!state) return ok('UP_NEEDS_VISION: no UP process exists in this project and no vision was given.');
      const next = getNextActivity(state);
      return ok(
        `📐 UP process resumed: "${state.systemName}"`,
        `Phase: ${state.currentPhase} | Iteration: ${state.currentIteration} | Next: ${next ?? 'COMPLETED'} | Artifacts: ${state.artifacts.length}`,
        '',
        claudeify(buildResumeFollowUp(state, next))
      );
    }

    case 'status': {
      const state = await loadProjectState(cwd);
      if (!state) return ok(getNoStateMessage());
      const { autoTransition } = await readClaudeSession(cwd);
      return ok(claudeify(formatStatusMessage(state, autoTransition)));
    }

    case 'next': {
      const state = await loadProjectState(cwd);
      if (!state) return ok(getNoStateMessage());
      const recommended = getRecommendedNextCommand(state);
      let effective = getEffectiveNextCommand(state);
      if (recommended) {
        const cleared = clearRecommendedNextAction(state);
        await saveStateToProject(cwd, cleared);
        if (effective === '/up-next') effective = getEffectiveNextCommand(cleared);
      }
      if (!effective) return ok('✅ Unified Process completed! All artifacts have been generated.');
      return ok(
        `▶️ Next UP activity: ${claudeify(effective)}`,
        `System: "${state.systemName}" | Phase: ${state.currentPhase}`,
        ...(recommended ? [`Recommendation rationale: ${state.recommendedNextReason || '(not provided)'}`] : [])
      );
    }

    case 'auto': {
      const session = await readClaudeSession(cwd);
      if (!mode || mode === 'toggle') {
        await setAutoTransition(cwd, !session.autoTransition);
        return ok(`🤖 UP auto-transition: ${formatAutoMode(!session.autoTransition)}`);
      }
      if (mode === 'status') return ok(`🤖 UP auto-transition: ${formatAutoMode(session.autoTransition)}`);
      if (mode === 'on' || mode === 'off') {
        await setAutoTransition(cwd, mode === 'on');
        return ok(`🤖 UP auto-transition: ${formatAutoMode(mode === 'on')}`);
      }
      return usage('Usage: /unified-process:up-auto [on|off|status]');
    }

    case 'artifacts': {
      const state = await loadProjectState(cwd);
      if (!state?.artifacts.length) return ok('No UP artifacts generated yet. Use /unified-process:up or /unified-process:up-next to start the process.');
      return ok(
        ...state.artifacts
          .slice()
          .sort((a, b) => a.generated - b.generated)
          .map((a) => `docs/up/${a.path} — ${a.title} [${a.phase}]`)
      );
    }

    case 'audit': {
      if (mode && mode !== 'strict' && mode !== 'report') return usage('Usage: /unified-process:up-audit [strict|report]');
      const auditMode = mode === 'report' ? 'report' : 'strict';
      try {
        return ok(...formatAuditLines(await runTestQualityAudit({ cwd, mode: auditMode }), auditMode));
      } catch (error) {
        return ok(`📊 UP audit (${auditMode}) — BLOCKED: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    case 'handoff': {
      const state = await loadProjectState(cwd);
      if (!state) return ok(getNoStateMessage());
      const auditReport = await runTestQualityAudit({ cwd, mode: 'report' });
      return ok(...formatHandoffLines(await writeHandoffDocument({ cwd, state, auditReport })));
    }

    case 'statusline': {
      let dir = cwd;
      try {
        dir = JSON.parse(stdin)?.workspace?.current_dir || cwd;
      } catch {}
      const state = await loadProjectState(dir);
      if (!state) return ok('');
      const { autoTransition } = await readClaudeSession(dir);
      return ok(`${getStatusSummary(state)} | ${claudeify(formatRecommendedNextStatus(state))} | 🤖 ${autoTransition ? 'AUTO' : 'MANUAL'}`);
    }

    default:
      return usage();
  }
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return '';
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

export async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const stdin = ['start', 'statusline'].includes(argv[0] ?? '') ? await readStdin() : '';
  const result = await runCli(argv, resolveProjectDir(), stdin);
  process.stdout.write(result.stdout);
  process.exitCode = result.code;
}
