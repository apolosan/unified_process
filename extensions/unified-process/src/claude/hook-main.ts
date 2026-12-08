/** Entry for dist/up-hook.mjs: `node up-hook.mjs <Event>`, hook JSON on stdin. Never fails (RNF-CC-02). */
import { runHookCli } from './hooks.ts';

let stdin = '';
try {
  for await (const chunk of process.stdin) stdin += chunk;
  process.stdout.write(await runHookCli(process.argv[2], stdin));
} catch {}
process.exitCode = 0;
