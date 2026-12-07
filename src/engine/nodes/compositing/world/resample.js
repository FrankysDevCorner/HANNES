// Area averaging for reduction, pixel-centred linear interpolation for enlargement.
// Separable passes preserve signed heights and avoid aliasing on reduction.
function axisWeights(from,to){
 return Array.from({length:to},(_,i)=>{
  if(from>to){const a=i*from/to,b=(i+1)*from/to,w=[];for(let j=Math.floor(a);j<Math.ceil(b)&&j<from;j++)w.push([j,Math.max(0,Math.min(b,j+1)-Math.max(a,j))/(b-a)]);return w;}
  const p=Math.max(0,Math.min(from-1,(i+.5)*from/to-.5)),j=Math.floor(p),f=p-j;return [[j,1-f],[Math.min(from-1,j+1),f]];
 });
}
export function resampleWorldTile(source,size){
 const {width,height,data}=source;
 if(!Number.isInteger(size)||size<1||size>4096||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length!==width*height)throw new Error('Invalid tile dimensions');
 const metadata={nativeWidth:width,nativeHeight:height};
 if(width===size&&height===size)return {width,height,data,metadata};
 const xs=axisWeights(width,size),ys=axisWeights(height,size),tmp=new Float32Array(size*height),out=new Float32Array(size*size);
 for(let y=0;y<height;y++)for(let x=0;x<size;x++){let v=0;for(const [j,w] of xs[x])v+=data[y*width+j]*w;tmp[y*size+x]=v;}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let v=0;for(const [j,w] of ys[y])v+=tmp[j*size+x]*w;out[y*size+x]=v;}
 return {width:size,height:size,data:out,metadata};
}
