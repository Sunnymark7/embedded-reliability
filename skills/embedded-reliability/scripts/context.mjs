import { inspectProject, parseArgs, printError } from './lib/project.mjs';

try {
  const args = parseArgs(process.argv.slice(2), { values: ['root', 'target', 'compile-db'] });
  if (args.positionals.length) throw new Error('Usage: context.mjs [--root directory] [--target path] [--compile-db file]');
  process.stdout.write(`${JSON.stringify(inspectProject(args.root, args.target, { compileDb: args['compile-db'] }), null, 2)}\n`);
} catch (error) { printError(error); }
