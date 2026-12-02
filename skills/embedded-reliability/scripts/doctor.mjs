import fs from 'node:fs';
import path from 'node:path';
import { inspectProject, parseArgs, printError, skillRoot } from './lib/project.mjs';

try {
  const args = parseArgs(process.argv.slice(2), { values: ['root', 'target', 'compile-db'] });
  if (args.positionals.length) throw new Error('Usage: doctor.mjs [--root directory] [--target path] [--compile-db file]');
  const context = inspectProject(args.root, args.target, { compileDb: args['compile-db'] });
  const metadata = fs.readFileSync(path.join(skillRoot, 'agents/openai.yaml'), 'utf8');
  const hookFile = path.join(context.root, '.codex/hooks.json');
  const findings = [];
  if (!/allow_implicit_invocation:\s*true/.test(metadata)) findings.push('IMPLICIT_INVOCATION_NOT_EXPLICITLY_ENABLED');
  if (context.profiles.includes('mcu-rtos') && !context.candidates.length) findings.push('MCU_IDENTITY_NOT_DISCOVERED');
  findings.push(...context.identityConflicts.map(item => item.code), ...context.issues.map(item => item.code));
  if (context.candidates.length > 1) findings.push('MULTIPLE_FAMILIES_SELECT_TARGET_IF_NEEDED');
  if (!fs.existsSync(hookFile)) findings.push('NO_PROJECT_HOOK_MANIFEST_USER_HOOK_OR_MANUAL_CHECK_MAY_APPLY');
  findings.push('HOOK_TRUST_AND_LIVE_EXECUTION_CANNOT_BE_PROVEN_BY_FILE_PRESENCE');
  process.stdout.write(`${JSON.stringify({ schemaVersion: 1, mode: 'READ_ONLY', findings, context }, null, 2)}\n`);
} catch (error) { printError(error); }
