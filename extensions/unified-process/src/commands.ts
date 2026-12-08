/**
 * Unified Process (UP) Extension — Slash Commands Registration
 * Registers the 7 slash commands: /up, /up-status, /up-next, /up-auto, /up-artifacts, /up-audit, /up-handoff
 */

import type { ExtensionAPI, ExtensionCommandContext } from '@mariozechner/pi-coding-agent';
import {
  clearRecommendedNextAction,
  createInitialState,
  getEffectiveNextCommand,
  getNextActivity,
  getRecommendedNextCommand,
  type UPState,
} from './state.ts';
import { deriveSystemNameFromVision, normalizeVisionText } from './system-name.ts';
import { runTestQualityAudit } from './test-quality/audit-tool.ts';
import { writeHandoffDocument } from './test-quality/handoff-tool.ts';
import {
  buildResumeFollowUp,
  buildStartFollowUp,
  formatAuditLines,
  formatAutoMode,
  formatHandoffLines,
  formatStatusMessage,
  getNoStateMessage,
} from './command-text.ts';

async function consumeRecommendedNextCommandIfNeeded(
  ctx: ExtensionCommandContext,
  state: UPState,
  commitState: (cwd: string, state: UPState) => Promise<void>
): Promise<UPState> {
  if (!getRecommendedNextCommand(state)) return state;

  const cleared = clearRecommendedNextAction(state);
  await commitState(ctx.cwd, cleared);
  return cleared;
}

export function registerCommands(
  pi: ExtensionAPI,
  getState: () => UPState | null,
  _setState: (s: UPState) => void,
  ensureState: (cwd: string, entries?: any[]) => Promise<UPState | null>,
  commitState: (cwd: string, state: UPState) => Promise<void>,
  isAutoTransitionEnabled: () => boolean,
  setAutoTransitionEnabled: (ctx: ExtensionCommandContext, enabled: boolean) => void,
  toggleAutoTransition: (ctx: ExtensionCommandContext) => boolean,
  dispatchUPCommand: (command: string, ctx: ExtensionCommandContext, reason?: string) => void,
  refreshUPUI: (ctx: ExtensionCommandContext, state?: UPState | null) => void
): void {
  pi.registerCommand('up', {
    description: 'Start a new Unified Process or intelligently resume one from the current project.',
    handler: async (args, ctx) => {
      const visionFromArgs = normalizeVisionText(args);

      if (visionFromArgs) {
        const state = createInitialState(
          deriveSystemNameFromVision(visionFromArgs),
          visionFromArgs
        );
        await commitState(ctx.cwd, state);
        refreshUPUI(ctx, state);
        ctx.ui.notify(`🔄 UP process started: "${state.systemName}"`, 'success');
        if (isAutoTransitionEnabled()) {
          dispatchUPCommand('/skill:up-orchestrator', ctx, 'UP auto-transition started');
        } else {
          pi.sendUserMessage(buildStartFollowUp(state), { deliverAs: 'followUp' });
        }
        return;
      }

      const state =
        getState() ??
        (await ensureState(ctx.cwd, (ctx.sessionManager?.getEntries?.() as any[]) ?? []));

      if (state) {
        const next = getNextActivity(state);
        refreshUPUI(ctx, state);
        ctx.ui.notify(
          `📐 UP process resumed: "${state.systemName}"
Phase: ${state.currentPhase} | Iteration: ${state.currentIteration}
Next: ${next ?? 'COMPLETED'}
Artifacts found: ${state.artifacts.length}`,
          'info'
        );
        const effectiveResumeCommand = getEffectiveNextCommand(state) ?? '/skill:up-orchestrator';
        if (isAutoTransitionEnabled()) {
          if (getRecommendedNextCommand(state)) {
            const clearedState = await consumeRecommendedNextCommandIfNeeded(ctx, state, commitState);
            refreshUPUI(ctx, clearedState);
          }
          dispatchUPCommand(effectiveResumeCommand, ctx, 'UP auto-transition resumed');
        } else {
          pi.sendUserMessage(buildResumeFollowUp(state, next), { deliverAs: 'followUp' });
        }
        return;
      }

      const vision = await ctx.ui.input(
        'Unified Process OO',
        'Describe the system to be developed (System Vision):'
      );

      const normalizedVision = normalizeVisionText(vision ?? '');
      if (!normalizedVision) return;

      const newState = createInitialState(
        deriveSystemNameFromVision(normalizedVision),
        normalizedVision
      );
      await commitState(ctx.cwd, newState);
      refreshUPUI(ctx, newState);
      ctx.ui.notify(`🔄 UP process started: "${newState.systemName}"`, 'success');
      if (isAutoTransitionEnabled()) {
        dispatchUPCommand('/skill:up-orchestrator', ctx, 'UP auto-transition started');
      } else {
        pi.sendUserMessage(buildStartFollowUp(newState), { deliverAs: 'followUp' });
      }
    },
  });

  pi.registerCommand('up-status', {
    description: 'Display the current Unified Process state',
    handler: async (_args, ctx) => {
      const state =
        getState() ??
        (await ensureState(ctx.cwd, (ctx.sessionManager?.getEntries?.() as any[]) ?? []));

      if (!state) {
        ctx.ui.notify(getNoStateMessage(), 'warning');
        return;
      }

      const message = formatStatusMessage(state, isAutoTransitionEnabled());

      refreshUPUI(ctx, state);
      ctx.ui.notify(message, 'info');
    },
  });

  pi.registerCommand('up-next', {
    description: 'Advance to the next Unified Process activity',
    handler: async (_args, ctx) => {
      const state =
        getState() ??
        (await ensureState(ctx.cwd, (ctx.sessionManager?.getEntries?.() as any[]) ?? []));

      if (!state) {
        ctx.ui.notify(getNoStateMessage(), 'warning');
        return;
      }

      const recommendedNext = getRecommendedNextCommand(state);
      const effectiveNextCommand = getEffectiveNextCommand(state);
      if (!effectiveNextCommand) {
        ctx.ui.notify('✅ Unified Process completed! All artifacts have been generated.', 'success');
        return;
      }

      refreshUPUI(ctx, state);
      ctx.ui.notify(
        `▶️ Starting UP activity: ${recommendedNext ?? effectiveNextCommand}`,
        'info'
      );
      if (isAutoTransitionEnabled()) {
        if (recommendedNext) {
          const clearedState = await consumeRecommendedNextCommandIfNeeded(ctx, state, commitState);
          refreshUPUI(ctx, clearedState);
        }
        dispatchUPCommand(effectiveNextCommand, ctx, `UP auto-transition → ${effectiveNextCommand}`);
      } else {
        pi.sendUserMessage(
          [
            `Execute the Unified Process next command: ${effectiveNextCommand}`,
            `System: "${state.systemName}"`,
            `Current phase: ${state.currentPhase}`,
            ...(recommendedNext ? [`Recommendation rationale: ${state.recommendedNextReason || '(not provided)'}`] : []),
          ].join('\n'),
          { deliverAs: 'followUp' }
        );
      }
    },
  });

  pi.registerCommand('up-auto', {
    description: 'Toggle automatic UP stage transitions (usage: /up-auto [on|off|status])',
    handler: async (args, ctx) => {
      const normalized = args.trim().toLowerCase();

      if (!normalized || normalized === 'toggle') {
        const enabled = toggleAutoTransition(ctx);
        ctx.ui.notify(`🤖 UP auto-transition: ${formatAutoMode(enabled)}`, 'info');
        return;
      }

      if (normalized === 'status') {
        ctx.ui.notify(`🤖 UP auto-transition: ${formatAutoMode(isAutoTransitionEnabled())}`, 'info');
        return;
      }

      if (normalized === 'on' || normalized === 'off') {
        const enabled = normalized === 'on';
        setAutoTransitionEnabled(ctx, enabled);
        ctx.ui.notify(`🤖 UP auto-transition: ${formatAutoMode(enabled)}`, 'info');
        return;
      }

      ctx.ui.notify('Usage: /up-auto [on|off|status]', 'warning');
    },
  });

  pi.registerCommand('up-artifacts', {
    description: 'List and browse generated UP artifacts',
    handler: async (_args, ctx) => {
      const state =
        getState() ??
        (await ensureState(ctx.cwd, (ctx.sessionManager?.getEntries?.() as any[]) ?? []));

      if (!state || !state.artifacts.length) {
        ctx.ui.notify('No UP artifacts generated yet. Use /up or /up-next to start the process.', 'info');
        return;
      }

      const items = state.artifacts
        .slice()
        .sort((a, b) => a.generated - b.generated)
        .map((artifact) => `${artifact.path} — ${artifact.title} [${artifact.phase}]`);

      const selected = await ctx.ui.select('UP Artifacts — Select one to view', items);
      if (!selected) return;

      const selectedPath = selected.split(' — ')[0];
      pi.sendUserMessage(`Read and display the full contents of the file: docs/up/${selectedPath}`, {
        deliverAs: 'followUp',
      });
    },
  });

  pi.registerCommand('up-audit', {
    description:
      'Run UP test quality audit. Usage: /up-audit [strict|report]. Defaults to strict during TDD/Implementation phases.',
    handler: async (args, ctx) => {
      const normalized = args.trim().toLowerCase();
      const mode: 'report' | 'strict' =
        normalized === 'report' ? 'report' : 'strict';
      let audit: Awaited<ReturnType<typeof runTestQualityAudit>>;
      try {
        audit = await runTestQualityAudit({ cwd: ctx.cwd, mode });
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        ctx.ui.notify(`📊 UP audit (${mode}) — BLOCKED: ${reason}`, 'warning');
        return;
      }
      const lines = formatAuditLines(audit, mode);
      if (!audit.passed && mode === 'strict') {
        ctx.ui.notify(lines.join('\n'), 'warning');
        return;
      }
      ctx.ui.notify(lines.join('\n'), audit.passed ? 'success' : 'info');
    },
  });

  pi.registerCommand('up-handoff', {
    description:
      'Generate a handoff document under docs/up/15-handoff/ when the current UP iteration cannot deliver its full deliverable set.',
    handler: async (_args, ctx) => {
      const state =
        getState() ??
        (await ensureState(ctx.cwd, (ctx.sessionManager?.getEntries?.() as any[]) ?? []));
      if (!state) {
        ctx.ui.notify(getNoStateMessage(), 'warning');
        return;
      }
      const auditReport = await runTestQualityAudit({ cwd: ctx.cwd, mode: 'report' });
      const result = await writeHandoffDocument({
        cwd: ctx.cwd,
        state,
        auditReport,
      });
      const lines = formatHandoffLines(result);
      ctx.ui.notify(lines.join('\n'), result.warnings.length ? 'warning' : 'info');
    },
  });
}
