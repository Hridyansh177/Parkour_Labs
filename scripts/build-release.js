import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const source=new URL('../',import.meta.url),out=new URL('release/',import.meta.url);
function content(file){
  if(file.startsWith('audio/')||file==='dockside.mp4'||file.endsWith('.jpg'))return readFileSync(new URL(file,source));
  const text=readFileSync(new URL(file,source),'utf8');
  return file==='src/game-state.js'?text.replace(/\/\/ dev-only:start[\s\S]*?\/\/ dev-only:end/,'const DEV=false,DEV_COURSES=[];'):text;
}

// Follow this project's literal imports, including the worker's own module graph.
export function graph(entries,initial=false){
  const files=new Map();
  function visit(file){
    if(files.has(file))return;
    if(!/^(?:src\/[\w-]+\.js|scripts\/mixed-worker\.js|multiplayer\/(?:(?:lobby|view|client|protocol|prediction|simulation|preview|course|remotes)\.js|lobby\.css)|audio\/(?:(?:daybreak|(?:smooth-)?(?:stride|dusk))\.mp3|(?:pixel|cues)\.wav)|landing\.html|landing\/(?:campaign|remix|trials|share)\.jpg|mobile\.html|dockside\.(?:jpg|mp4)|index\.html|editor\.html|(?:icon|wordmark)\.svg|launch\.css)$/.test(file))throw Error('Unexpected public file '+file);
    const data=content(file);
    files.set(file,data);
    if(Buffer.isBuffer(data))return;
    if(file==='index.html'&&!initial){
      visit('mobile.html');
      visit('landing.html');
      for(const name of ['daybreak.mp3','stride.mp3','dusk.mp3','smooth-dusk.mp3','smooth-stride.mp3','pixel.wav','cues.wav'])visit('audio/'+name);
    }
    if(file==='landing.html')for(const image of ['campaign','remix','trials','share'])visit('landing/'+image+'.jpg');
    if(file==='mobile.html'){visit('dockside.mp4');visit('dockside.jpg')}
    if(file==='multiplayer/lobby.js')visit('multiplayer/lobby.css');
    const url=new URL(file,source);
    for(const [,kind,path] of data.matchAll(/\b(from\s+|import\s+|import\s*\(\s*|new Worker\(\s*|href=|src=)['"]((?:\.\.?\/)[\w./-]+\.js|(?:icon|wordmark)\.svg|launch\.css)['"]/g)){
      if(initial&&kind.includes('(')&&path!=='./src/game.js')continue;
      // Workers and markup use the page URL. Module imports use the importing file.
      const dep=new URL(path,kind.startsWith('new Worker')||kind==='src='||kind==='href='?source:url);
      if(!dep.href.startsWith(source.href))throw Error(path);
      visit(dep.href.slice(source.href.length));
    }
  }
  entries.forEach(visit);
  return files;
}

export function build(){
  const files=graph(['index.html','editor.html']);
  const manifest='scripts/assets.json';
  if(existsSync(out)&&!existsSync(new URL(manifest,out)))throw Error('Unrecognized release directory');
  function write(file,data){
    const url=new URL(file,out);
    mkdirSync(new URL('.',url),{recursive:true});
    writeFileSync(url,data);
  }
  write(manifest,JSON.stringify([...files.keys()].sort(),null,2));
  for(const [file,data] of files)write(file,data);
  for(const file of ['scripts/boards.js','scripts/clip.js','scripts/verify-run.js','scripts/serve.js'])write(file,content(file));
  const {name,version,type}=JSON.parse(content('package.json'));
  write('package.json',JSON.stringify({name,version,type,private:true,scripts:{start:'node scripts/serve.js'}},null,2));
  return out;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log('Built',build().href);
