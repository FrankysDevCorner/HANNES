async ()=>{
const {dispatchEvaluation}=await import('/src/editor/evaluation/dispatch.js')
const {resetScriptExecutionPermission:reset}=await import('/src/editor/evaluation/script-execution-permission.js')
const {importScript,scriptPresetParameters}=await import('/src/editor/library/script-library.js')
const {executeScriptHeightmap:execute}=await import('/src/engine/script/script-heightmap-client.js')
let workers=[], prompts=0, allow=false
window.Worker=class extends Worker{constructor(url,o){super(url,o);workers.push(url.pathname.split('/').pop())}}
new MutationObserver(()=>{let d=document.querySelector('dialog[open].script-execution-permission');if(d){prompts++;d.querySelector(allow?'button.hannes-action-primary':'footer button').click()}}).observe(document.body,{childList:true})
const job=(n,kind,seed,parameters={source:'return height;'})=>{
 const nodes=[{id:'a',type:'noise',parameters:{resolution:n,seed}},{id:'o',type:'output',parameters:{}}]
 if(kind!=='plain')nodes.push({id:'s',type:'script-heightmap',parameters})
 const path=kind==='plain'||kind==='detached'?['a','o']:['a','s','o']
 return {expanded:true,key:kind,outputNodeId:'o',graph:{nodes,connections:path.slice(1).map((node,i)=>({from:{node:path[i],output:'heightmap'},to:{node,input:'heightmap'}}))}}
}
const run=jobs=>new Promise(resolve=>dispatchEvaluation(jobs,(r,worker)=>resolve({r,worker})))
window.test=async k=>{
 if(k==='reset'||k==='detached')reset()
 allow=!['deny','reset','detached'].includes(k)
 let params={source:k==='edit'?'return 0.25;':'return height;'}
 if(k==='import')params=scriptPresetParameters(importScript({format:'hannes-script',version:1,title:'Example',description:'',source:'return 0.75;',parameters:{scriptInputMode:'legacy',scriptResolution:256}},'new'))
 let before=prompts;workers=[]
 let {r,worker}=await run([job(256,k,42,params),...(k==='mixed'?[job(256,'plain',43)]:[])])
 return {dialogs:prompts-before,workers,worker,results:r.map(a=>[a.error,a.result?.data[0],a.cacheDiagnostics?.hits])}
}
let baseline
window.bench=async(n,k,i,repeat)=>{
 workers=[]
 let j=job(n,k,100+i),start=performance.now(),lag
 const tick=new Promise(resolve=>setTimeout(()=>{lag=performance.now()-start;resolve()},0))
 let {r:[a],worker}=await run([j]),ms=performance.now()-start
 await tick
 if(a.error)throw Error(a.error)
 if(a.result.data.length!==n*n)throw Error("size")
 if(!repeat&&((i%2===0)===(k==='plain')))baseline=a.result.data
 window.verify=()=>a.result.data.every((v,l)=>v===baseline[l])
 return {ms,lag,worker,workers,hits:a.cacheDiagnostics?.hits,misses:a.cacheDiagnostics?.misses}
}
window.pixel=async(n,k)=>{
 const field={width:n,height:n,data:new Float32Array(n*n).fill(.25)}
 const src={math:'return Math.sin(height+x*y);',count:'const d=params.prev===inputs?0:1;params.prev=inputs;return d;',heavy:'let v=height;for(let i=0;i<180;i++)v=Math.sin(v+x+y);return v;'}
 let start=performance.now()
 try{
 let r=await execute(field,src[k==='extended'?'heavy':k]||'return height;',{},k==='extra'?{extraFields:{terrainB:field}}:k==='extended'?{timeoutMs:20000}:{})
 return {ms:performance.now()-start,first:r.data[0],count:k==='count'?r.data.reduce((a,b)=>a+b,0):undefined}
 }catch(e){return {ms:performance.now()-start,error:e.message}}
}
}
