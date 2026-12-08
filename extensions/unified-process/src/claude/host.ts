/**
 * Claude Code adapter — tool host.
 *
 * Adapter (design-patterns MCP: `adapter`) over the subset of pi's
 * ExtensionAPI that `registerTools()` uses, plus a Registry (Map) of the
 * captured definitions. The 8 `up_*` tools are reused verbatim: same names,
 * TypeBox schemas (plain JSON Schema) and `execute()` bodies.
 *
 * Stateless by design: every call re-reads state from disk because the MCP
 * server, hooks and CLI are separate processes sharing state.json.
 */

import { Value } from '@sinclair/typebox/value';
import { registerTools } from '../tools.ts';
import { restoreStateForProject, saveStateToProject, type UPState } from '../state.ts';

export interface HostedTool {
  name: string;
  description: string;
  parameters: { type: string; required?: string[]; [key: string]: unknown };
  execute: (
    toolCallId: string,
    params: any,
    signal: AbortSignal | undefined,
    onUpdate: unknown,
    ctx: { cwd: string }
  ) => Promise<{ content: Array<{ type: 'text'; text: string }>; details?: unknown }>;
}

export interface ToolCallResult {
  content: Array<{ type: 'text'; text: string }>;
  isError?: true;
}

/** Restores (file → inferred from docs/up) and persists the project's UP state. */
export async function loadProjectState(cwd: string): Promise<UPState | null> {
  const state = await restoreStateForProject(cwd, []);
  if (state) await saveStateToProject(cwd, state);
  return state;
}

export function collectTools(): Map<string, HostedTool> {
  const tools = new Map<string, HostedTool>();
  const host = { registerTool: (def: HostedTool) => tools.set(def.name, def) };
  registerTools(
    host as any,
    () => null,
    () => {},
    loadProjectState,
    saveStateToProject
  );
  return tools;
}

let registry: Map<string, HostedTool> | null = null;

export async function callTool(
  cwd: string,
  name: string,
  args: unknown,
  signal?: AbortSignal
): Promise<ToolCallResult> {
  registry ??= collectTools();
  const tool = registry.get(name);
  if (!tool) return errorResult(`Unknown tool: ${name}`);

  const params = args ?? {};
  if (!Value.Check(tool.parameters as any, params)) {
    const issues = [...Value.Errors(tool.parameters as any, params)]
      .slice(0, 5)
      .map((e) => `${e.path || '/'}: ${e.message}`);
    return errorResult(`Invalid arguments for ${name}: ${issues.join('; ')}`);
  }

  try {
    const result = await tool.execute(`claude-${Date.now()}`, params, signal, undefined, { cwd });
    return { content: result.content };
  } catch (error) {
    return errorResult(error instanceof Error ? error.message : String(error));
  }
}

function errorResult(text: string): ToolCallResult {
  return { content: [{ type: 'text', text }], isError: true };
}
