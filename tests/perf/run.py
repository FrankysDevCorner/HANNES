import os,sys,threading,json,platform,functools
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class H(SimpleHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/blank':
   self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length','13');self.end_headers();self.wfile.write(b'<body></body>')
  elif self.path.startswith(('/src/','/vendor/')):super().do_GET()
  else:self.send_error(404)
s=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=sys.argv[1]))
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
 p=b.new_page()
 p.on('pageerror',lambda e: print('ERROR',e,file=sys.stderr))
 p.goto('http://127.0.0.1:%s/blank'%s.server_port)
 session=p.context.new_cdp_session(p);session.send('Performance.enable')
 def task():return next(m['value'] for m in session.send('Performance.getMetrics')['metrics'] if m['name']=='TaskDuration')
 def log(**k):print(json.dumps(k),flush=True)
 log(version=b.version,platform=platform.system())
 p.evaluate(open(os.path.join(os.path.dirname(__file__),'setup.js')).read())
 for kind in ['deny','allow','edit','import','detached','mixed','reset','reapprove']:
  log(case=kind,result=p.evaluate('k=>test(k)',kind))
 for n in [256,512,1024]:
  for i in range(6):
   for kind in (['plain','script'] if i%2==0 else ['script','plain']):
    for repeat in [0,1]:
     t=task(); r=p.evaluate('a=>bench(...a)',[n,kind,i,repeat]); cpu=task()-t
     assert p.evaluate('verify()')
     log(n=n,i=i,case=kind,repeat=repeat,main_ms=round(cpu*1000,2),**r)
 if '--graph-only' in sys.argv:
  b.close()
  sys.exit(0)
 for kind in ['plain','script']:
  for repeat in [0,1]:
   t=task(); r=p.evaluate('a=>bench(...a)',[2048,kind,0,repeat]); cpu=task()-t
   assert p.evaluate('verify()')
   log(n=2048,i=0,case=kind,repeat=repeat,main_ms=round(cpu*1000,2),**r)
 for n in [256,512,1024]:
  for i in range(5):
   for k in ['identity','extra','math']:
    log(n=n,i=i,case=k,result=p.evaluate('a=>pixel(...a)',[n,k]))
 for k in ['count','heavy','extended','identity']:
  log(n=1024,case=k,result=p.evaluate('k=>pixel(1024,k)',k))
 b.close()
