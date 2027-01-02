"""Optional same-origin editorial service. Serve behind HTTPS with a persistent data directory."""
import os,sqlite3,json,time,base64,re,secrets,getpass,sys
from pathlib import Path
from flask import Flask,request,session,abort,redirect,render_template_string,jsonify,g
from werkzeug.security import generate_password_hash,check_password_hash
from urllib.request import Request,urlopen
from urllib.error import URLError
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
if __name__=='__main__' and sys.argv[1:]==['hash']:
 print(generate_password_hash(getpass.getpass('Contrasenya: ')));sys.exit()
app=Flask(__name__,static_folder=None)
root=Path(__file__).parent
app.config.update(SECRET_KEY=os.environ['ATLES_SECRET'],SESSION_COOKIE_SECURE=True,SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SAMESITE='Lax',MAX_CONTENT_LENGTH=2000000,PERMANENT_SESSION_LIFETIME=28800)
accounts=json.loads(os.environ['ATLES_USERS'])
origin=os.environ['ATLES_ORIGIN'].rstrip('/')
limiter=Limiter(get_remote_address,app=app,storage_uri=os.getenv('ATLES_LIMITS','memory://'))
def db():
 if 'db' not in g:
  g.db=sqlite3.connect(os.environ['ATLES_DB'],timeout=10,isolation_level=None)
  g.db.row_factory=sqlite3.Row
 return g.db
@app.teardown_appcontext
def close(exc):
 if 'db' in g:g.db.close()
with app.app_context():
 db().executescript('''CREATE TABLE IF NOT EXISTS locks(code TEXT PRIMARY KEY,owner TEXT,sid TEXT,expires INTEGER,done INTEGER);
 CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,creator TEXT,stamp INTEGER,payload TEXT,state TEXT,reviewer TEXT,reason TEXT);''')
@app.before_request
def guard():
 if request.method=='POST' and request.headers.get('Origin')!=origin:abort(403)
 if request.path=='/login':return
 if session.get('user') not in accounts:
  if request.path.startswith('/api/'):abort(401)
  return redirect('/login?record='+re.sub('[^0-9]','',request.args.get('record',''))[:20])
 g.user=session['user']
@app.after_request
def headers(r):
 r.headers.update({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'})
 return r
layout='''<!doctype html><html lang="ca"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atles · Taller</title><style>body{font:15px/1.5 system-ui;background:#202221;color:#f7f6f1;margin:5vh auto;padding:16px;max-width:920px}input,button,a{background:#373938;color:white;border:1px solid #555;padding:10px;border-radius:6px}button{cursor:pointer}article{border-top:1px solid #555;padding:20px 0}pre{overflow:auto;max-height:45vh;background:#141615;padding:16px;white-space:pre-wrap;overflow-wrap:anywhere}form{display:flex;flex-wrap:wrap;gap:12px}</style><h1>atles · Taller</h1>'''
@app.route('/login',methods=['GET','POST'])
@limiter.limit('10 per minute',methods=['POST'])
def login():
 if request.method=='POST':
  name=request.form.get('name','')
  if name in accounts and check_password_hash(accounts[name]['hash'],request.form.get('password','')):
   session.clear();session['user']=name;session.permanent=True
   return redirect('/?record='+re.sub('[^0-9]','',request.args.get('record',''))[:20])
 return render_template_string(layout+'''<form method="post"><input name="name" required placeholder="Usuari"><input name="password" type="password" required placeholder="Contrasenya"><button>Entra</button></form>{% if fail %}Credencials incorrectes{% endif %}''',fail=request.method=='POST')
@app.post('/logout')
def logout():session.clear();return redirect('/login')
@app.get('/')
def home():return (root/'index.html').read_text()
@app.get('/config.js')
def config():return app.response_class('window.ATLES_TEAM=true;\n'+(root/'config.js').read_text(),mimetype='application/javascript')
def reserve(code,sid,action):
 if not re.fullmatch('[0-9]{20}',code) or not isinstance(sid,str) or not 1<=len(sid)<=128:abort(400)
 now=int(time.time());row=db().execute('SELECT * FROM locks WHERE code=?',(code,)).fetchone()
 if row and row['expires']>now:
  if row['owner']!=g.user or row['sid']!=sid or row['done']:return False
 elif action!='start':return False
 done=action in ('finish','release')
 db().execute('INSERT OR REPLACE INTO locks VALUES(?,?,?,?,?)',(code,g.user,sid,now+(900 if done else 180),int(done)))
 return True
@app.post('/api/lease')
def lease():
 p=request.get_json()
 if p.get('action') not in ['start','renew','release']:abort(400)
 db().execute('BEGIN IMMEDIATE')
 ok=reserve(p['code'],p['session'],p['action']);db().commit()
 return jsonify(ok=ok),200 if ok else 409
@app.post('/api/submit')
def submit():
 body=request.get_json();p=body['proposal']
 if p.get('format')!='atles-1' or not p.get('changes') or not isinstance(p['changes'],list) or not p.get('author','').strip():abort(400)
 db().execute('BEGIN IMMEDIATE')
 if not reserve(p['code'],body['session'],'finish'):return jsonify(error='Reserva perduda'),409
 key=secrets.token_hex(14)
 db().execute("INSERT INTO jobs VALUES(?,?,?,?,'pendent','','')",(key,g.user,int(time.time()),json.dumps(p,ensure_ascii=False)))
 db().commit();return jsonify(id=key)
@app.get('/revisio')
def queue():
 allowed=accounts[g.user].get('reviewer',False)
 jobs=db().execute('SELECT * FROM jobs WHERE creator=? OR ? ORDER BY stamp DESC',(g.user,allowed)).fetchall()
 return render_template_string(layout+'''<form action="/logout" method="post"><a href="/">Taller</a><button>Surt · {{name}}</button></form><h2>Propostes</h2>{% for j in jobs %}<article>{{j.creator}} · {{j.state}} · {{j.reviewer}} {{j.reason}}<pre>{{pretty(j.payload)}}</pre>{% if allowed and j.creator!=name and j.state=='pendent' %}<form action="/decideix/{{j.id}}" method="post"><input name="reason" placeholder="Observacions"><button name="decision" value="return">Retorna</button><button name="decision" value="ok">Aprova i envia a GitHub</button></form>{% endif %}</article>{% else %}<p>Cap proposta pendent.</p>{% endfor %}''',name=g.user,jobs=jobs,allowed=allowed,pretty=lambda s:json.dumps(json.loads(s),ensure_ascii=False,indent=2))
def publish(key,payload):
 repo=os.environ['ATLES_REPO']
 if not re.fullmatch(r'[\w.-]+/[\w.-]+',repo):abort(500)
 url='https://api.github.com/repos/'+repo+'/contents/propostes/'+key+'.json'
 data={'message':'Atles · Proposta revisada '+key,'branch':'main','content':base64.b64encode(payload.encode()).decode()}
 req=Request(url,method='PUT',data=json.dumps(data).encode(),headers={'Authorization':'Bearer '+os.environ['ATLES_TOKEN'],'Content-Type':'application/json','User-Agent':'Atles-Taller'})
 with urlopen(req,timeout=7) as res:
  if res.status!=201:abort(502)
@app.post('/decideix/<key>')
def decide(key):
 if not accounts[g.user].get('reviewer'):abort(403)
 db().execute('BEGIN IMMEDIATE')
 j=db().execute('SELECT * FROM jobs WHERE id=?',(key,)).fetchone()
 if not j or j['creator']==g.user or j['state']!='pendent':abort(409)
 status='retornada'
 if request.form['decision']=='ok':
  try:publish(key,j['payload'])
  except (URLError,TimeoutError,KeyError):return 'No s’ha confirmat l’enviament. Verifica el repositori abans de repetir-lo.',502
  status='enviada a validació'
 db().execute('UPDATE jobs SET state=?,reviewer=?,reason=? WHERE id=?',(status,g.user,request.form.get('reason','')[:2000],key));db().commit()
 return redirect('/revisio')
