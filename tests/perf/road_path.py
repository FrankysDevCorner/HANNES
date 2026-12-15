"""Run from the developer root with Playwright Chromium installed. Columns are cold, cached and edited worker times in ms, followed by hit counts."""
from playwright.sync_api import sync_playwright
import http.server,threading,statistics
http.server.SimpleHTTPRequestHandler.log_message=lambda *x:None
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page()
 p.goto('http://127.0.0.1:%s/docs/PRIVACY.html'%s.server_port)
 for size in [256,512,1024]:
  for mode in ['noise','road-path']:
   values=p.evaluate("""async ([resolution,mode])=>{
    const {evaluateGraph}=await import('/src/engine/core/graph.js');
    const worker=new Worker('/src/editor/evaluation/evaluation-worker.js',{type:'module'});
    let id=0;
    const run=async graph=>{
      const r=await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data.results[0]);worker.onerror=e=>reject(Error(e.message));
        worker.postMessage({id:++id,jobs:[{graph,outputNodeId:'o',key:'main'}]});
      });
      if(r.error)throw Error(r.error);
      const ref=evaluateGraph(graph).result.data;
      if(ref.length!==r.result.data.length||!ref.every((v,i)=>v===r.result.data[i]))throw Error('Result mismatch');
      return [r.profile.totalMs,r.profile.cacheHits];
    };
    const pairs=[];
    for(let i=0;i<4;i++){
      const n={id:'n',type:'noise',parameters:{seed:40+i,resolution}},o={id:'o',type:'output',parameters:{}};
      const mid={id:'p',type:mode,parameters:mode==='road-path'?{points:[[.12,.7],[.32,.56],[.28,.34],[.51,.27],[.71,.42],[.61,.64],[.83,.77]].map(([x,y])=>({x,y})),profile:'Grade between points',width:5,shoulder:4}:{}};
      const edge=(a,b)=>({from:{node:a,output:'heightmap'},to:{node:b,input:'heightmap'}});
      const g=mode==='noise'?{nodes:[n,o],connections:[edge('n','o')]}:{nodes:[n,mid,o],connections:[edge('n','p'),edge('p','o')]};
      const cold=await run(g),warm=await run(g);
      if(mode==='noise')n.parameters.scale=6;
      else mid.parameters.points[1].x=.37;
      const edit=await run(g);
      pairs.push([cold,warm,edit]);
    }
    worker.terminate();return pairs.slice(1);
   }""",[size,mode])
   print(size,mode,[round(statistics.median(r[i][0] for r in values),2) for i in range(3)],'hits', [v[1] for v in values[-1]],flush=True)
