// Syntax-checks the inline <script type="module"> of index.html and editor.html (no browser needed).
// Usage: node scripts/check-html.js        (exit code 1 on a syntax error)
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
let bad=0;
for(const f of ['index.html','editor.html']){
  const html=readFileSync(join(root,f),'utf8'),m=[...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
  if(!m.length){console.log(`FAIL ${f}: no inline module script found`);bad++;continue}
  m.forEach((x,i)=>{const p=join(mkdtempSync(join(tmpdir(),'plcheck-')),`${f}.${i}.mjs`);writeFileSync(p,x[1]);
    const r=spawnSync(process.execPath,['--check',p],{encoding:'utf8'});
    if(r.status===0)console.log(`PASS ${f} script ${i+1}: syntax ok`);else{console.log(`FAIL ${f} script ${i+1}:\n${r.stderr}`);bad++}});
}
process.exit(bad?1:0);
