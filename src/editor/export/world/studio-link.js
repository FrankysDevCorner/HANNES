// Fixed local Developer endpoint. No service discovery or external URL, no
// token in the URL or persisted preferences, no arbitrary file transfer.
export const STUDIO_LINK_URL='ws://127.0.0.1:47628/play-world';
export const STUDIO_LINK_PROTOCOL='hannes-play-world-v1';
export const CHUNK_BYTES=256*1024;
export const MAX_WORLD_BYTES=128*1024*1024;

export function localStudio(location=globalThis.location) {
  return location?.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
}

export class StudioLinkError extends Error {
  constructor(message,code='link') {super(message);this.name='StudioLinkError';this.code=code;}
}

// Sequential acknowledgements bound the browser and Godot socket buffers.
// The server accepts one exact announced ZIP and acknowledges only after
// validating/importing the actual world, not just receipt of the bytes.
export async function connectStudioLink(code,{WebSocketImpl=globalThis.WebSocket}={}) {
  if(typeof code!=='string'||!/^[a-f0-9]{32}$/.test(code))
    throw new StudioLinkError('Copy a valid link code from HANNES Game.','code');
  const socket=new WebSocketImpl(STUDIO_LINK_URL,STUDIO_LINK_PROTOCOL);
  let failed=null, waiter=null;
  const queue=[];
  const fail=error=>{
    failed??=error;
    if(waiter) {const w=waiter;waiter=null;w.reject(failed);}
  };
  const lost=()=>fail(new StudioLinkError('Local Game connection closed. Enable Studio link in HANNES Game and try again.'));
  socket.addEventListener('error',lost);
  socket.addEventListener('close',lost);
  socket.addEventListener('message',({data})=>{
    if(typeof data!=='string'||data.length>4096) {
      fail(new StudioLinkError('Invalid reply from Game.'));socket.close();return;
    }
    let message;
    try{message=JSON.parse(data);}catch{fail(new StudioLinkError('Invalid reply from Game.'));socket.close();return;}
    if(!message||typeof message!=='object'||Array.isArray(message)) {
      fail(new StudioLinkError('Invalid reply from Game.'));socket.close();return;
    }
    if(waiter){const w=waiter;waiter=null;w.resolve(message);}
    else if(queue.length<4)queue.push(message);
    else{fail(new StudioLinkError('Unexpected replies from Game.'));socket.close();}
  });
  const next=timeout=>{
    if(queue.length)return Promise.resolve(queue.shift());
    if(failed)return Promise.reject(failed);
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{
        waiter=null;reject(new StudioLinkError('Game did not respond in time.'));
      },timeout);
      waiter={resolve:m=>{clearTimeout(timer);resolve(m);},reject:e=>{clearTimeout(timer);reject(e);}};
    });
  };
  const open=()=>new Promise((resolve,reject)=>{
    const done=()=>{clearTimeout(timer);resolve();};
    const no=()=>{clearTimeout(timer);reject(new StudioLinkError('Cannot connect to local Game. Start HANNES Game and enable Studio link.'));};
    const timer=setTimeout(no,5000);
    socket.addEventListener('open',done,{once:true});
    socket.addEventListener('error',no,{once:true});
    socket.addEventListener('close',no,{once:true});
  });
  const send=message=>{
    if(failed)throw failed;
    if(socket.readyState!==1)throw new StudioLinkError('Game connection is not open.');
    socket.send(message);
  };
  const expect=async(type,timeout=15000)=>{
    const message=await next(timeout);
    if(message.type==='error')throw new StudioLinkError(String(message.message||'Game rejected the transfer.'),type==='ready'?'code':'link');
    if(message.type!==type)throw new StudioLinkError('Unexpected reply from Game.');
    return message;
  };
  try{
    await open();
    if(socket.protocol!==STUDIO_LINK_PROTOCOL)throw new StudioLinkError('Unsupported Game link protocol.');
    send(JSON.stringify({type:'hello',version:1,token:code}));
    const ready=await expect('ready',5000);
    if(ready.version!==1)throw new StudioLinkError('Unsupported Game link version.');
    return {
      async play(blob,onProgress=()=>{}) {
        if(!(blob instanceof Blob)||blob.size<22||blob.size>MAX_WORLD_BYTES)throw new StudioLinkError('World ZIP exceeds the 128 MiB transfer limit.');
        send(JSON.stringify({type:'begin',size:blob.size}));
        if((await expect('ack')).received!==0)throw new StudioLinkError('Invalid upload acknowledgement.');
        for(let sent=0;sent<blob.size;) {
          const chunk=blob.slice(sent,sent+CHUNK_BYTES);
          send(await chunk.arrayBuffer());
          sent+=chunk.size;
          if((await expect('ack')).received!==sent)throw new StudioLinkError('Invalid upload acknowledgement.');
          onProgress(sent,blob.size);
        }
        const result=await expect('result',180000);
        if(result.ok!==true)throw new StudioLinkError(String(result.message||'Game could not import the world.'));
        return String(result.message||'World is playing in HANNES Game.');
      },
      close(){socket.close();}
    };
  }catch(error){socket.close();throw error;}
}
