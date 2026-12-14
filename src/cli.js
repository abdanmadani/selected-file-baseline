#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { init, snapshot, check, format } from './core.js';
const usage = `Selected File Baseline 0.1.0 — selected-file baseline verification

Usage (from the project root):
  selected-file-baseline init [file ...]
  selected-file-baseline snapshot [--force]
  selected-file-baseline check
  selected-file-baseline report [--format markdown|json]
  selected-file-baseline --help
  selected-file-baseline --version

Exit codes: 0 success/unchanged, 1 drift detected, 2 invalid input or operational error.`;
try {
  const [command, ...args] = process.argv.slice(2);
  const root = process.cwd();
  if ((!command || command === '--help') && !args.length) console.log(usage);
  else if (command === '--version' && !args.length) console.log('0.1.0');
  else if (command === 'init') {
    const {positionals} = parseArgs({args,allowPositionals:true});
    const cfg = init(root,positionals);
    console.log(`Created selected-file-baseline.json with ${cfg.files.length} tracked path(s). Review before snapshot.`);
  } else if (command === 'snapshot') {
    const {values} = parseArgs({args,options:{force:{type:'boolean'}}});
    console.log(`Recorded baseline for ${snapshot(root,values.force)} file(s).`);
  } else if (command === 'check' || command === 'report') {
    const {values} = parseArgs({args,options:command === 'report' ? {format:{type:'string'}} : {}});
    const style = command === 'check' ? 'text' : values.format ?? 'markdown';
    if (command === 'report' && !['markdown','json'].includes(style)) throw new Error('Report format must be markdown or json');
    const result = check(root);
    console.log(format(result,style));
    process.exitCode = result.ok ? 0 : 1;
  } else throw new Error('Unknown command or arguments; see --help');
} catch (e) { console.error(`Selected File Baseline: ${e.message}`); process.exitCode = 2; }
