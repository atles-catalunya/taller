import json,base64,re,sys,math,shutil
from pathlib import Path
root=Path(__file__).resolve().parent
src=root/'src'
def js(obj):return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def build():
 names=json.loads((src/'names.json').read_text())
 out=root/'dist';out.mkdir(exist_ok=True)
 shutil.copy2(root/'config.js',out/'config.js')
 def render(demo=None):
  records=json.loads((src/('demo-'+demo+'.json')).read_text()) if demo else {}
  assets={p.stem:'data:image/'+('jpeg' if p.suffix=='.jpg' else 'svg+xml')+';base64,'+base64.b64encode(p.read_bytes()).decode() for p in src.iterdir() if p.suffix=='.svg' or demo and p.stem==demo and p.suffix=='.jpg'}
  parts={'CSS':(src/'leaflet.css').read_text(),'LEAF':(src/'leaflet.js').read_text(),'DATA':js({'records':records,'names':names,'demo':bool(demo)}),'ASSETS':js(assets),'JS':(src/'app.js').read_text(),'CONFIG':'<script src="config.js"></script>' if not demo else ''}
  return re.sub('__(CSS|LEAF|DATA|ASSETS|JS|CONFIG)__',lambda m:parts[m[1]],(src/'page.html').read_text())
 (out/'index.html').write_text(render())
 demo_dir=root/'demos';demo_dir.mkdir(exist_ok=True)
 for demo in ['C10001','C10225']:
  (demo_dir/(demo+'.html')).write_text(render(demo))
  (out/(demo+'.html')).unlink(missing_ok=True)
 print('Taller: entrada per codi i dues demostracions independents')
if __name__=='__main__':build()
