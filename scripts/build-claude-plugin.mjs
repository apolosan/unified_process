#!/usr/bin/env node
/**
 * Bundles the Claude Code adapter into self-contained ESM files under dist/
 * (zero runtime dependencies, Node >= 20). dist/ is committed because Claude
 * Code installs plugins from git without running a build.
 *
 *   node scripts/build-claude-plugin.mjs          → write dist/
 *   node scripts/build-claude-plugin.mjs --check  → fail if dist/ is stale
 */
import { build } from 'esbuild';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'extensions/unified-process/src/claude');
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const ENTRIES = {
  'up-mcp': join(src, 'mcp-server.ts'),
  'up-hook': join(src, 'hook-main.ts'),
  'up-cli': join(src, 'cli-main.ts'),
};

async function bundle(outdir) {
  await build({
    entryPoints: ENTRIES,
    outdir,
    outExtension: { '.js': '.mjs' },
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    legalComments: 'none',
    define: { __UP_VERSION__: JSON.stringify(version) },
    logLevel: 'warning',
    // CJS deps bundled into ESM need a real `require` for node builtins
    banner: { js: "import { createRequire as __upCreateRequire } from 'node:module'; const require = __upCreateRequire(import.meta.url);" },
  });
}

if (process.argv.includes('--check')) {
  const tmp = await mkdtemp(join(tmpdir(), 'up-dist-'));
  try {
    await bundle(tmp);
    const stale = [];
    for (const name of Object.keys(ENTRIES)) {
      const fresh = await readFile(join(tmp, `${name}.mjs`), 'utf8');
      const committed = await readFile(join(root, 'dist', `${name}.mjs`), 'utf8').catch(() => null);
      if (fresh !== committed) stale.push(`dist/${name}.mjs`);
    }
    if (stale.length) {
      console.error(`Claude plugin bundle is stale: ${stale.join(', ')}. Run: npm run build:claude`);
      process.exit(1);
    }
    console.log('Claude plugin bundle is up to date.');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
} else {
  await bundle(join(root, 'dist'));
  console.log(`Built ${Object.keys(ENTRIES).map((n) => `dist/${n}.mjs`).join(', ')}`);
}
