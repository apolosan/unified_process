/**
 * Claude Code adapter — MCP stdio server exposing the 8 `up_*` tools.
 * Bundled to dist/up-mcp.mjs (see scripts/build-claude-plugin.mjs).
 *
 * The low-level `Server` is used on purpose: the TypeBox schemas already are
 * JSON Schema and are served as `inputSchema` without conversion.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { callTool, collectTools } from './host.ts';
import { resolveProjectDir } from './session.ts';

// injected by scripts/build-claude-plugin.mjs (esbuild define)
declare const __UP_VERSION__: string | undefined;

const tools = collectTools();
const server = new Server(
  { name: 'unified-process', version: typeof __UP_VERSION__ === 'string' ? __UP_VERSION__ : '0.0.0-dev' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [...tools.values()].map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: JSON.parse(JSON.stringify(tool.parameters)),
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request, extra) =>
  callTool(resolveProjectDir(), request.params.name, request.params.arguments, extra.signal)
);

await server.connect(new StdioServerTransport());
