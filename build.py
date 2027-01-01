import json,base64,re,sys,math,shutil
from pathlib import Path
root=Path(__file__).resolve().parent
src=root/'src'
def check(v,msg):
 if not v:raise ValueError(msg)
def pair(p):
 return isinstance(p,list) and len(p)==2 and all(type(x) in (float,int) and math.isfinite(x) for x in p)
def geo(p):return pair(p) and abs(p[0])<=180 and abs(p[1])<=90
def apply(db,p):
 r=db['records'][p['id']]
 check(p['format']=='atles-1' and p['code']==r['code'] and p['image']==r['image'],'Identitat incorrecta')
 check(p['author'].strip() and p['date'].strip() and p['changes'],'Proposta incompleta')
 seen=set()
 for c in p['changes']:
  k=c['key'];v=c['after']
  check(k in 'title year author kind provider url rights qid notes orig ca place role point zones corners'.split() and k not in seen,'Camp desconegut o repetit')
  seen.add(k)
  check(len(c['source'].strip())>=4,'Falta la font')
  check(r[k]==c['before'],f"Conflicte {p['id']} · {k}")
  if k=='point':check(v is None or geo(v),k)
  elif k=='corners':check(r['size'] and isinstance(v,list) and len(v) in (0,4) and all(map(geo,v)),k)
  elif k=='zones':
   check(r['size'] and isinstance(v,list),k)
   for z in v:
    pts=z['points']
    check(z['name'].strip() and re.fullmatch('(Q[1-9][0-9]*)?',z['qid']) and 3<=len(pts)<=5000 and all(pair(x) and all(0<=a<=b for a,b in zip(x,r['size'])) for x in pts),k)
    check(abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(pts,pts[1:]+pts[:1])))>=2,k)
  else:
   check(isinstance(v,str),k)
   if k=='qid':check(re.fullmatch('(Q[1-9][0-9]*)?',v),k)
   if k=='title':check(v.strip(),k)
 for c in p['changes']:r[c['key']]=c['after']
 r.setdefault('history',[]).append(p)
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
