import {generateClassic} from '../src/remix.js';
import {generateMixed} from '../src/mixed.js';

self.onmessage=({data})=>{
  try{
    const generate=data.style==='classic'?generateClassic:generateMixed;
    const {course}=generate(data);
    self.postMessage({course});
  }
  catch(error){self.postMessage({error:error.message})}
};
