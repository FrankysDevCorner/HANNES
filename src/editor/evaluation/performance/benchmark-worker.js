import {runBenchmark} from './benchmark.js';
self.onmessage=({data})=>{try{const result=runBenchmark(data,(done,total)=>self.postMessage({done,total}));self.postMessage({result});}catch(error){self.postMessage({error:String(error.message??error)});}};
