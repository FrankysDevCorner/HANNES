"""Measure the shipped Script Node at the normal timeout. No external traffic."""
import json
from naming_browser import NamingUpgrade as Server

if __name__ == '__main__':
    Server.setUpClass()
    try:
        page=Server.browser.new_page()
        page.goto(Server.url+'docs/PRIVACY.html')
        print(json.dumps({'chromium':Server.browser.version}),flush=True)
        for size in [256,512,1024,2048]:
            for kind in ['identity','sine']:
                for i in range(3):
                    result=page.evaluate("""async ([n,kind])=>{
                      const {executeScriptHeightmap:run}=await import('/src/engine/script/script-heightmap-client.js');
                      const f={width:n,height:n,data:new Float32Array(n*n).fill(.25)};
                      const code=kind==='identity'?'return height;':'return Math.sin(height+x*y);';
                      const start=performance.now();
                      try {
                        const out=await run(f,code);
                        return {ms:performance.now()-start,last:out.data.at(-1)};
                      } catch(e) {return {ms:performance.now()-start,error:e.message}}
                    }""",[size,kind])
                    print(json.dumps(dict(size=size,kind=kind,i=i,**result)),flush=True)
    finally:
        Server.doClassCleanups()
