/** Standards-compliant ZIP (stored entries, no compression). No third-party dependencies. */
const encoder = new TextEncoder();
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function u16(v) {
  return [v & 255, (v >>> 8) & 255];
}
function u32(v) {
  return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
}
export function zipFiles(entries) {
  if (!Array.isArray(entries) || !entries.length) throw new Error("ZIP requires at least one file");
  const chunks = [],
    directory = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name),
      data = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
    if (!name.length || name.length > 65535 || data.length > 0xffffffff)
      throw new Error("Invalid ZIP entry");
    const crc = crc32(data),
      size = data.length;
    const local = new Uint8Array([
      ...u32(0x04034b50),
      ...u16(20),
      ...u16(0x0800),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(crc),
      ...u32(size),
      ...u32(size),
      ...u16(name.length),
      ...u16(0),
      ...name,
    ]);
    chunks.push(local, data);
    directory.push(
      new Uint8Array([
        ...u32(0x02014b50),
        ...u16(20),
        ...u16(20),
        ...u16(0x0800),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(name.length),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u32(0),
        ...u32(offset),
        ...name,
      ]),
    );
    offset += local.length + data.length;
  }
  const dirSize = directory.reduce((n, b) => n + b.length, 0);
  const end = new Uint8Array([
    ...u32(0x06054b50),
    ...u16(0),
    ...u16(0),
    ...u16(entries.length),
    ...u16(entries.length),
    ...u32(dirSize),
    ...u32(offset),
    ...u16(0),
  ]);
  return new Blob([...chunks, ...directory, end], { type: "application/zip" });
}

/** Read safe, ordinary ZIP files (stored or deflated) for portable asset imports. */
export async function readZipFiles(input, { maxFiles = 256, maxFileBytes = 64 * 1024 * 1024, maxTotalBytes = 128 * 1024 * 1024 } = {}) {
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
  if(bytes.length<22||bytes.length>maxTotalBytes+2*1024*1024)throw new Error("Invalid ZIP size.");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
  const fail=message=>{throw new Error(message);};
  const min=Math.max(0,bytes.length-65557);let end=-1;
  for(let p=bytes.length-22;p>=min;p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){end=p;break;}
  if(end<0||u16(end+4)!==0||u16(end+6)!==0||u16(end+8)!==u16(end+10))fail("Unsupported ZIP directory.");
  const count=u16(end+10),directorySize=u32(end+12),directoryStart=u32(end+16);
  if(count>maxFiles||directoryStart+directorySize!==end)fail("Invalid ZIP directory size.");
  const decoder=new TextDecoder("utf-8",{fatal:true}),files=new Map(),seen=new Set();let cursor=directoryStart,total=0;
  for(let i=0;i<count;i++){
    if(cursor+46>end||u32(cursor)!==0x02014b50)fail("Invalid ZIP directory entry.");
    const flags=u16(cursor+8),method=u16(cursor+10),crc=u32(cursor+16),compressedSize=u32(cursor+20),size=u32(cursor+24);
    const nameLength=u16(cursor+28),extraLength=u16(cursor+30),commentLength=u16(cursor+32),disk=u16(cursor+34),localOffset=u32(cursor+42);
    const entryEnd=cursor+46+nameLength+extraLength+commentLength;
    if(entryEnd>end||disk!==0||(flags&1)||(flags&8)||![0,8].includes(method)||size>maxFileBytes||compressedSize>maxFileBytes)fail("Unsupported or oversized ZIP entry.");
    const name=decoder.decode(bytes.subarray(cursor+46,cursor+46+nameLength));
    if(!name||name.startsWith("/")||name.includes("\\")||name.split("/").some(part=>!part||part==="."||part==="..")||seen.has(name))fail("Unsafe or duplicate ZIP path.");
    seen.add(name);total+=size;if(total>maxTotalBytes)fail("ZIP contents are too large.");
    if(localOffset+30>directoryStart||u32(localOffset)!==0x04034b50)fail("Invalid ZIP file header.");
    const localFlags=u16(localOffset+6),localMethod=u16(localOffset+8),localCrc=u32(localOffset+14),localCompressed=u32(localOffset+18),localSize=u32(localOffset+22);
    const localNameLength=u16(localOffset+26),localExtraLength=u16(localOffset+28),dataStart=localOffset+30+localNameLength+localExtraLength;
    const localName=decoder.decode(bytes.subarray(localOffset+30,localOffset+30+localNameLength));
    if(localFlags!==flags||localMethod!==method||localCrc!==crc||localCompressed!==compressedSize||localSize!==size||localName!==name||dataStart+compressedSize>directoryStart)fail("ZIP headers do not match.");
    const compressed=bytes.subarray(dataStart,dataStart+compressedSize);let data;
    if(method===0)data=compressed.slice();
    else {
      if(typeof DecompressionStream!=="function")fail("This browser cannot decompress ZIP entries.");
      try{const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));data=new Uint8Array(await new Response(stream).arrayBuffer());}
      catch{fail("Invalid or unsupported compressed ZIP entry.");}
    }
    if(data.length!==size||crc32(data)!==crc)fail("ZIP entry checksum failed.");
    files.set(name,data);cursor=entryEnd;
  }
  if(cursor!==end)fail("Invalid ZIP directory boundary.");
  return files;
}
