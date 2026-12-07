import { requireInput } from "../../shared/adapters/require-input.js";
export function execute(inputs, parameters = {}) {
  const a=requireInput(inputs,"a"), b=requireInput(inputs,"b");
  if (!a || !b || !Number.isInteger(a.width) || !Number.isInteger(a.height) ||
      a.width<1 || a.height<1 || a.width!==b.width || a.height!==b.height ||
      !(a.data instanceof Float32Array) || !(b.data instanceof Float32Array) ||
      a.data.length!==a.width*a.height || b.data.length!==a.data.length)
    throw new RangeError("Field Interference requires two equally sized heightmaps");
  const {mode="interference",frequency=4,phase=0,mix=1,amplitude=0.5}=parameters;
  if (!["interference","beats","phase"].includes(mode) ||
      ![frequency,phase,mix,amplitude].every(Number.isFinite) ||
      frequency<0.1 || frequency>32 || phase< -180 || phase>180 ||
      mix<0 || mix>1 || amplitude<0 || amplitude>2)
    throw new RangeError("Invalid Field Interference parameters");
  const data=new Float32Array(a.data.length), shift=phase*Math.PI/180;
  for(let i=0;i<data.length;i++) {
    const av=a.data[i],bv=b.data[i];
    if(!Number.isFinite(av)||!Number.isFinite(bv)) throw new RangeError("Non-finite input field value");
    const wa=Math.sin(2*Math.PI*frequency*av);
    const wb=Math.sin(2*Math.PI*frequency*bv+shift);
    let signal;
    if(mode==="interference") signal=(wa+wb)*0.5;
    else if(mode==="beats") signal=wa*wb;
    else signal=Math.sin(2*Math.PI*frequency*av+2*Math.PI*bv+shift);
    data[i]=av*(1-mix)+mix*(0.5+0.5*amplitude*signal);
  }
  return {width:a.width,height:a.height,data,metadata:{operation:"field-interference",mode}};
}
