import {readFileSync} from 'node:fs';

// DOM-free tests execute selected functions from the same modules as the browser.
export function browserSource(...modules){
 return modules.map(name=>readFileSync(new URL(name==='html'?'../index.html':'../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
}
