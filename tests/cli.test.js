import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const cli = fileURLToPath(new URL('../src/cli.js',import.meta.url));
function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'selected-file-baseline-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const put=(file,data)=>fs.writeFileSync(path.join(root,file),data);
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8'});
  const config=files=>put('selected-file-baseline.json',JSON.stringify({version:1,files}));
  const baseline=()=>fs.readFileSync(path.join(root,'.selected-file-baseline-baseline.json'),'utf8');
  return {root,put,run,config,baseline};
}
test('initialise, snapshot and check unchanged bytes; deterministic baseline',t=>{
  const f=fixture(t); f.put('z.md','hello'); f.put('a.md','world');
  assert.equal(f.run('init','z.md','a.md').status,0);
  assert.equal(f.run('snapshot').status,0); const first=f.baseline();
  assert.equal(f.run('check').status,0); assert.match(f.run('check').stdout,/2 unchanged/);
  assert.equal(f.run('snapshot','--force').status,0); assert.equal(f.baseline(),first);
  assert.deepEqual(JSON.parse(first).entries.map(e=>e.path),['a.md','z.md']);
});
test('modified, missing, unchanged and JSON/Markdown reporting',t=>{
  const f=fixture(t); for(const p of ['a.md','b.md','c.md']) f.put(p,'original');
  f.run('init','a.md','b.md','c.md'); f.run('snapshot'); f.put('a.md','new'); fs.unlinkSync(path.join(f.root,'b.md'));
  const report=f.run('report','--format','json'); assert.equal(report.status,1);
  const data=JSON.parse(report.stdout); assert.deepEqual(data.counts,{unchanged:1,modified:1,missing:1,added:0,removed:0});
  assert.equal(f.run('check').status,1); assert.match(f.run('report').stdout,/^# Selected File Baseline/);
});
test('configuration drift identifies additions and removals',t=>{
  const f=fixture(t); f.put('a.md','a');f.put('b.md','b'); f.run('init','a.md');f.run('snapshot');f.config(['b.md']);
  const r=f.run('report','--format','json');assert.equal(r.status,1);assert.deepEqual(JSON.parse(r.stdout).entries,[{path:'a.md',status:'removed'},{path:'b.md',status:'added'}]);
});
test('no accidental config or baseline overwrite; missing file snapshot fails',t=>{
  const f=fixture(t);f.put('a.md','a');f.run('init','a.md');assert.equal(f.run('init','b.md').status,2);
  f.run('snapshot');const before=f.baseline();f.put('a.md','b');assert.equal(f.run('snapshot').status,2);assert.equal(f.baseline(),before);
  f.config(['missing.md']);assert.equal(f.run('snapshot','--force').status,2);assert.equal(f.baseline(),before);
});
test('invalid config and baseline schemas, duplicates and unsafe paths',t=>{
  const f=fixture(t);f.put('a.md','a');
  for(const files of [[],['../x'],['/etc/passwd'],['C:\\x'],['a.md','a.md'],['.git/config'],['selected-file-baseline.json'],['.selected-file-baseline-baseline.json'],['a\n.md'],['foo//bar']]) {f.config(files);assert.equal(f.run('snapshot').status,2,JSON.stringify(files));}
  f.put('selected-file-baseline.json','invalid');assert.equal(f.run('check').status,2);
  f.config(['a.md']);assert.equal(f.run('snapshot').status,0);f.put('.selected-file-baseline-baseline.json','{"version":1,"entries":[{"path":"a.md","sha256":"bad"}]}');assert.equal(f.run('check').status,2);
});
test('directories and symlinks are rejected, including state-file symlinks',t=>{
  const f=fixture(t);fs.mkdirSync(path.join(f.root,'dir')); f.put('a.md','a');
  f.config(['dir']); assert.equal(f.run('snapshot').status,2);
  fs.symlinkSync('a.md',path.join(f.root,'link.md'));f.config(['link.md']);assert.equal(f.run('snapshot').status,2);
  f.config(['a.md']);fs.symlinkSync('a.md',path.join(f.root,'.selected-file-baseline-baseline.json'));assert.equal(f.run('snapshot','--force').status,2);assert.equal(fs.readFileSync(path.join(f.root,'a.md'),'utf8'),'a');
});
test('CLI help/version and invalid arguments; operational errors return 2',t=>{
  const f=fixture(t); assert.match(f.run('--help').stdout,/Usage/);assert.equal(f.run('--version').stdout.trim(),'0.1.0');
  for(const args of [['check'],['report','--format','xml'],['unknown'],['check','extra'],['snapshot','--bad']])assert.equal(f.run(...args).status,2);
});
