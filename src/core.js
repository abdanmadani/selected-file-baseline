import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const CONFIG = 'selected-file-baseline.json';
export const BASELINE = '.selected-file-baseline-baseline.json';
const reserved = new Set([CONFIG, BASELINE, '.git']);
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const fail = msg => { throw new Error(msg); };

export function validatePaths(files) {
  if (!Array.isArray(files) || files.length === 0) fail('files must be a non-empty array');
  const seen = new Set();
  for (const file of files) {
    if (typeof file !== 'string' || !file || /[\\:\x00-\x1f\x7f]/.test(file) || path.posix.isAbsolute(file) || file.split('/').some(p => !p || p === '.' || p === '..' || reserved.has(p) || p.startsWith(`${BASELINE}.`))) fail('Invalid or reserved project-relative path');
    if (seen.has(file)) fail(`Duplicate tracked path: ${file}`);
    seen.add(file);
  }
  return [...seen].sort(compare);
}

// Reject all symlinks, not only links escaping the root. The project must be
// trusted and quiescent while running; this is not a hostile-filesystem sandbox.
function inspect(root, relative) {
  let current = root;
  const parts = relative.split('/');
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    let st;
    try { st = fs.lstatSync(current); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    if (st.isSymbolicLink()) fail(`Symlinks are not supported: ${relative}`);
    if (i < parts.length - 1 && !st.isDirectory()) fail(`Invalid parent directory: ${relative}`);
    if (i === parts.length - 1 && !st.isFile()) fail(`Not a regular file: ${relative}`);
  }
  return current;
}
function readJson(root, file) {
  const located = inspect(root, file);
  if (!located) fail(`Missing ${file}`);
  try { return JSON.parse(fs.readFileSync(located, 'utf8')); }
  catch { fail(`Cannot read valid JSON from ${file}`); }
}
function writeNew(root, file, data) {
  fs.writeFileSync(path.join(root, file), JSON.stringify(data, null, 2) + '\n', {flag:'wx'});
}
export function init(root, files) {
  const config = {version:1, files:validatePaths(files.length ? files : ['README.md'])};
  writeNew(root, CONFIG, config);
  return config;
}
function configPaths(root) {
  const data = readJson(root, CONFIG);
  if (!object(data) || data.version !== 1 || Object.keys(data).some(k => !['version','files'].includes(k))) fail('Unsupported configuration schema');
  return validatePaths(data.files);
}
function digest(root, file) {
  const located = inspect(root, file);
  return located ? createHash('sha256').update(fs.readFileSync(located)).digest('hex') : null;
}
function readBaseline(root) {
  const data = readJson(root, BASELINE);
  if (!object(data) || data.version !== 1 || Object.keys(data).some(k => !['version','entries'].includes(k)) || !Array.isArray(data.entries)) fail('Unsupported baseline schema');
  for (const row of data.entries) if (!object(row) || Object.keys(row).some(k => !['path','sha256'].includes(k)) || typeof row.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(row.sha256)) fail('Invalid baseline entry');
  validatePaths(data.entries.map(x => x.path));
  return new Map(data.entries.map(x => [x.path,x.sha256]));
}
export function snapshot(root, force = false) {
  const entries = configPaths(root).map(file => {
    const sha256 = digest(root,file);
    if (!sha256) fail(`Cannot snapshot missing file: ${file}`);
    return {path:file,sha256};
  });
  const baseline = {version:1,entries};
  const existing = inspect(root, BASELINE);
  if (!existing) writeNew(root, BASELINE, baseline);
  else {
    if (!force) fail('Baseline already exists; use snapshot --force to replace it explicitly');
    const temp = `${BASELINE}.${randomUUID()}.tmp`;
    try { writeNew(root,temp,baseline); fs.renameSync(path.join(root,temp),path.join(root,BASELINE)); }
    finally { try { fs.unlinkSync(path.join(root,temp)); } catch(e) { if(e.code !== 'ENOENT') throw e; } }
  }
  return entries.length;
}
export function check(root) {
  const paths = configPaths(root);
  const selected = new Set(paths);
  const baseline = readBaseline(root);
  const entries = [...new Set([...paths,...baseline.keys()])].sort(compare).map(file => {
    if (!selected.has(file)) return {path:file,status:'removed'};
    const actual = digest(root,file);
    if (!baseline.has(file)) return {path:file,status:'added'};
    return {path:file,status:actual === null ? 'missing' : actual === baseline.get(file) ? 'unchanged' : 'modified'};
  });
  const counts = {unchanged:0,modified:0,missing:0,added:0,removed:0};
  for (const row of entries) counts[row.status]++;
  return {ok: entries.every(row => row.status === 'unchanged'), entries, counts};
}
export function format(result, format = 'text') {
  if (format === 'json') return JSON.stringify(result,null,2);
  const heading = format === 'markdown' ? '# Selected File Baseline baseline check' : 'Selected File Baseline — Baseline check';
  const lines = result.entries.map(row => format === 'markdown' ? `- **${row.status.toUpperCase()}** — ${row.path.replace(/[\\`*_[\]<>|&]/g,'\\$&')}` : `${row.status.toUpperCase().padEnd(10)} ${row.path}`);
  return [heading,'',...lines,'',Object.entries(result.counts).map(([status,count])=>`${count} ${status}`).join(', '),'',`Baseline verification: ${result.ok ? 'PASSED' : 'DRIFT DETECTED'}`].join('\n');
}
