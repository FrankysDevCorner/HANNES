import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { crc32 } from '../src/editor/export/shared/zip-export.js';
import { godotChunkTextures } from '../src/editor/export/godot/chunk-textures.js';
import { buildWorldZip } from '../src/editor/export/world/world-package.js';

export function encodePNG(w,h,rgba) {
    const chunk=(type,data)=>{
        const id=Buffer.from(type), out=Buffer.alloc(data.length+12);
        out.writeUInt32BE(data.length); id.copy(out,4); Buffer.from(data).copy(out,8);
        out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4); return out;
    };
    const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h,4); ihdr[8]=8; ihdr[9]=6;
    const scan=Buffer.alloc(h*(w*4+1));
    for(let y=0;y<h;y++) {
        const row=y*(w*4+1); scan[row]=1;
        for(let x=0;x<w*4;x++)scan[row+1+x]=rgba[y*w*4+x]-(x>=4?rgba[y*w*4+x-4]:0);
    }
    return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);
}
export function raster(w,h,fn) {
    const rgba=new Uint8Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)rgba.set(fn(x,y),(y*w+x)*4);
    return {width:w,height:h,rgba};
}
export async function makeFixture(path,{chunkGrid=8,textureResolution=512,lowPolyCells=0}={}) {
    const width=37,height=41;
    const terrain={width,height,data:Float32Array.from({length:width*height},(_,i)=>.5+.03*Math.sin(i%width/5)*Math.cos(Math.floor(i/width)/6)),metadata:{
        sourceColorImage:raster(17,19,(x,y)=>[40+x*10,60+y*8,80,255]),
        terrainOutputPbr:{normal:raster(2,2,()=>[128,128,255,255]),roughness:raster(17,19,(x,y)=>[80+x*9,80+x*9,80+x*9,255])}
    }};
    const manifest={format:'hannes-game-world',version:2,geometry:'glb',name:'Chunk Texture Test',spawn:[.5,.5],spawn_yaw:0,buildings:[],bridges:[],rivers:[],water_bodies:[]};
    if(lowPolyCells)terrain.metadata.lowPolyCells=lowPolyCells;
    const options={size:100,chunkGrid,textureResolution};
    const chunkTextures=await godotChunkTextures(terrain,options,{encode:encodePNG,yieldTile:async()=>{}});
    const zip=buildWorldZip({terrain,manifest},{...options,chunkTextures});
    writeFileSync(path,new Uint8Array(await zip.arrayBuffer()));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await makeFixture(process.argv[2]);
