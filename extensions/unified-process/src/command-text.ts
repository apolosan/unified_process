/**
 * Harness-neutral command texts — follow-up prompts and report formatters
 * shared by the pi slash commands (commands.ts) and the Claude Code CLI
 * (claude/cli.ts). Pure: no I/O, no harness API.
 */

import {
  getNextActivity,
  getRecommendedNextCommand,
  type UPState,
} from './state.ts';
import type { runTestQualityAudit } from './test-quality/audit-tool.ts';
import type { writeHandoffDocument } from './test-quality/handoff-tool.ts';

export function buildStartFollowUp(state: UPState): string {
  return [
    'Execute /skill:up-orchestrator to create or refresh the Unified Process master plan.',
    `Provisional system name candidate: "${state.systemName}"`,
    'MANDATORY FIRST STEP: read the COMPLETE system vision below, establish the canonical systemName for the project, and immediately persist it with up_update_state before generating or updating any artifact.',
    'MANDATORY ORCHESTRATION STEP: after deciding what should happen next, persist the exact recommendedNextCommand and recommendedNextReason with up_update_state before continuing.',
    'Use the COMPLETE system vision below as the authoritative baseline for scope, actors, requirements, constraints, and business rules.',
    '',
    'Complete system vision:',
    state.vision,
  ].join('\n');
}

export function buildResumeFollowUp(state: UPState, next: ReturnType<typeof getNextActivity>): string {
  const recommendedNext = getRecommendedNextCommand(state);
  const resumeCommand = recommendedNext ?? '/skill:up-orchestrator';

  return [
    `Resume the Unified Process by executing ${resumeCommand}.`,
    `Current systemName: "${state.systemName}"`,
    'Before proceeding, validate whether the current systemName still matches the authoritative vision. If a better canonical name is evident, persist it immediately with up_update_state.',
    'Persist the next explicit orchestration decision with recommendedNextCommand and recommendedNextReason before continuing, especially if refinement of an upstream stage is required.',
    `Current phase: ${state.currentPhase}`,
    `Next activity: ${next ?? 'COMPLETED'}`,
    `Recommended next command: ${recommendedNext ?? '(none)'}`,
    ...(state.recommendedNextReason
      ? [`Recommendation rationale: ${state.recommendedNextReason}`]
      : []),
    `Known artifacts: ${state.artifacts.length}`,
    '',
    'Authoritative system vision:',
    state.vision || '(vision not stored in state)',
  ].join('\n');
}

export function getNoStateMessage(): string {
  return 'No active or recoverable UP process found in this project. Use /up [system vision] to start one.';
}

export function formatAutoMode(enabled: boolean): string {
  return enabled ? 'ON' : 'OFF';
}

export function formatStatusMessage(state: UPState, autoTransitionEnabled: boolean): string {
  const next = getNextActivity(state);
  const artifacts = state.artifacts.length
    ? state.artifacts.map((artifact) => `  • ${artifact.path}: ${artifact.title}`).join('\n')
    : '  (no artifacts generated yet)';

  const recommendedNext = getRecommendedNextCommand(state);
  return [
    `📋 Unified Process: "${state.systemName}"`,
    `Auto-transition: ${formatAutoMode(autoTransitionEnabled)}`,
    `Phase: ${state.currentPhase} | Iteration: ${state.currentIteration}`,
    `Completed activities: ${state.completedActivities.join(', ') || '(none)'}`,
    `Next activity: ${next ?? '✅ COMPLETED'}`,
    `Recommended next command: ${recommendedNext ?? '(none)'}`,
    ...(state.recommendedNextReason
      ? [`Recommendation rationale: ${state.recommendedNextReason}`]
      : []),
    `Generated artifacts (${state.artifacts.length}):`,
    artifacts,
  ].join('\n');
}

export function formatAuditLines(
  audit: Awaited<ReturnType<typeof runTestQualityAudit>>,
  mode: 'report' | 'strict'
): string[] {
  const lines = [
    `📊 UP audit (${mode}) — passed: ${audit.passed ? 'yes' : 'no'}`,
    `Files: ${audit.totals.files}  Tests: ${audit.totals.tests}`,
    `Mediocre: ${audit.totals.mediocre}  Uncovered RF: ${audit.totals.uncoveredRf}  Uncovered RNF: ${audit.totals.uncoveredRnf}`,
    `Surface: ${audit.totals.surfaceItems} items  Uncovered surface: ${audit.totals.uncoveredSurface}  Exempted: ${audit.totals.exemptedSurface}`,
    `Test types: ${audit.surface.types.declared.join(', ') || '(none)'}`,
    ...(audit.surface.types.shortfall.length
      ? [
          `Planned vs delivered: ${audit.surface.types.shortfall
            .map((s) => `${s.type} ${s.actual}/${s.planned}`)
            .join(', ')}`,
        ]
      : []),
  ];
  if (audit.issues.length) {
    lines.push('Issues:');
    for (const i of audit.issues.slice(0, 30)) {
      lines.push(`  [${i.type}] ${i.file.split('/').slice(-2).join('/')}:${i.line}  ${i.testName} — ${i.message}`);
    }
  }
  if (audit.surface.uncovered.length) {
    lines.push('Uncovered surface:');
    for (const s of audit.surface.uncovered.slice(0, 30)) {
      lines.push(`  ${s.id} [${s.kind}] ${s.file.split('/').slice(-2).join('/')} — ${s.title}`);
    }
  }
  if (audit.surface.types.missingMandatory.length) {
    lines.push(`Missing mandatory test types: ${audit.surface.types.missingMandatory.join(', ')}`);
  }
  return lines;
}

export function formatHandoffLines(result: Awaited<ReturnType<typeof writeHandoffDocument>>): string[] {
  return [
    `📦 Handoff written: ${result.path}`,
    `Bytes: ${result.bytes}`,
    ...(result.warnings.length ? ['Warnings:', ...result.warnings.map((w) => `  - ${w}`)] : []),
  ];
}
