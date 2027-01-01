from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import time,threading,json,mimetypes
from urllib.parse import urlsplit,unquote
from build import root
leases={};mutex=threading.Lock()
def reserve(id,session,action,now):
 with mutex:
  owner,until,done=leases.get(id,('',0,False))
  if until<=now:
   if action!='start':return False
  elif owner!=session or done:return False
  if action=='release':leases.pop(id,None)
  elif action in ('renew','start','finish'):leases[id]=(session,now+(900 if action=='finish' else 180),action=='finish')
  else:return False
  return True
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=unquote(urlsplit(self.path).path)
  folder=(root/'dist').resolve()
  if path in ['/shared','/']:file=folder/'index.html'
  elif path=='/config.js':file=folder/'config.js'
  else:return self.send_error(404)
  self.send_response(200);self.send_header('Content-Type',(mimetypes.guess_type(file)[0] or 'application/octet-stream'));self.end_headers();self.wfile.write(file.read_bytes())
 def do_POST(self):
  try:
   if self.path!='/lease' or self.headers.get('Content-Type')!='application/json' or self.headers.get('Origin')!='http://'+self.headers['Host']:return self.send_error(403)
   size=int(self.headers['Content-Length'])
   if not 0<size<512:return self.send_error(400)
   p=json.loads(self.rfile.read(size))
   ok=reserve(p['id'],p['session'],p['action'],time.monotonic())
  except Exception:return self.send_error(400)
  self.send_response(200 if ok else 409);self.end_headers()
if __name__=='__main__':
 print('http://127.0.0.1:8765/shared',flush=True)
 ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
