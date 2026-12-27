// Check the exact public modules without executing DOM, audio or WebGL setup.
import {SourceTextModule} from 'node:vm';
import {graph} from '../scripts/build-release.js';

const files=graph(['index.html','editor.html']);
const modules=new Map();
for(const [file,code] of files){
 if(!file.endsWith('.js'))continue;
 const identifier=new URL(file,'https://game.invalid/').href;
 modules.set(identifier,new SourceTextModule(code,{identifier}));
}
function resolve(path,from){
 const target=modules.get(new URL(path,from.identifier).href);
 if(!target)throw Error('Missing release module '+path+' from '+from.identifier);
 return target;
}
// Each deferred mode and worker is an entry point in its own right.
for(const module of modules.values()){
 if(module.status==='unlinked')await module.link(resolve);
}
console.log('Linked',modules.size,'browser modules including deferred modes and workers');
