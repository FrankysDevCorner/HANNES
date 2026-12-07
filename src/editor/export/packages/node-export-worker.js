import { evaluateNodeExport } from './node-export-evaluation.js';
import { buildNodePackage } from './typed-node-package.js';
self.onmessage=async({data:plan})=>{
  try{const outputs=await evaluateNodeExport(plan);self.postMessage(buildNodePackage({...plan,outputs}));}
  catch(error){self.postMessage({error:error?.message??String(error)});}
};
