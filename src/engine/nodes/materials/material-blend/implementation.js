import {requireInput} from '../../shared/adapters/require-input.js';
import {mergeMaterialData} from '../material-merge/implementation.js';
const clamp = x => Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
export function execute(inputs, params={}) {
 const a=requireInput(inputs,'a'), b=requireInput(inputs,'b'), mask=inputs.mask;
 if(a.kind!=='material'||b.kind!=='material') throw new TypeError('Material Blend requires distribution materials; use Material Merge for PBR bundles');
 if(a.width!==b.width||a.height!==b.height) throw new RangeError('material blend resolution must match');
 const size=a.width*a.height;
 if(mask && (mask.width!==a.width||mask.height!==a.height||mask.data?.length!==size)) throw new RangeError('material blend mask resolution must match');
 const mode=params.mode??'Linear', threshold=clamp(Number(params.threshold??.5)), strength=clamp(Number(params.strength??1));
 if(!['Linear','Smooth','Hard'].includes(mode)) throw new RangeError('unknown material blend mode');
 const transform = value => {let t=clamp(value); if(params.invert==='Yes') t=1-t; if(mode==='Smooth') t=t*t*(3-2*t); if(mode==='Hard') t=t>=threshold?1:0; return t;};
 if(!mask) return mergeMaterialData(a,b,null,{blend:strength*transform(.5)});
 const data=Float32Array.from(mask.data,transform);
 return mergeMaterialData(a,b,{width:a.width,height:a.height,data},{blend:strength});
}
