window.ATLES_CATALOGUE_URL = "https://atles.es/";

// Taller 0.4 · Visual comparisons. Read-only, independent of proposal data.
document.addEventListener('DOMContentLoaded',()=>{
 const get=k=>document.getElementById(k), panel=get('inspector');
 if(!panel)return;
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
 document.head.append(node('style',`
 #examples{padding:12px 14px;border-bottom:1px solid var(--line);background:#202220}
 #examples strong{display:block;overflow-wrap:anywhere;font-size:14px}
 #examples small{display:block;color:#c1c5bf;font-size:11px;margin:4px 0;line-height:1.4}
 #examples .choices{display:flex;gap:6px;margin:9px 0}
 #examples select{min-width:0;flex:1;background:#323532;color:#eee;border:1px solid #535753;padding:5px;border-radius:4px;font:12px system-ui}
 #examples select:last-child{flex:0 0 88px}
 #examples .strip{display:flex;gap:7px;overflow-x:auto;scroll-snap-type:x proximity}
 #examples a{flex:0 0 104px;scroll-snap-align:start;color:#eee;text-decoration:none;padding:3px;border:1px solid transparent;border-radius:4px;font-size:13px}
 #examples a:hover,#examples a:focus-visible{border-color:#aeb7ae;background:#333633}
 #examples .cut{display:block;position:relative;overflow:hidden;aspect-ratio:11/8;background:#161816;border-radius:3px;margin-bottom:5px}
 #examples img{display:block;width:100%;height:100%;object-fit:cover;max-width:none;max-height:none}
 #examples a small{margin:1px 0}
 #examples button{font-size:12px}
 `));
 const box=node('section');box.id='examples';box.hidden=true;box.setAttribute('aria-label','Referències visuals');
 panel.querySelector('.panel-head').after(box);
 const heading=node('strong'),options=node('div','','choices'),view=node('select'),period=node('select'),strip=node('div','','strip'),status=node('small');
 status.setAttribute('aria-live','polite');options.append(view,period);box.append(heading,options,strip,status);
 const labels={port:'Des del port',hill:'Montjuïc',inland:'Des de terra',pano:'Panoràmica',bird:'Vista aèria',street:'Vista de carrer',plan:'Plànol urbà',harbour:'Plànol del port',map:'Mapa regional',mixed:'Plànol amb vistes',other:'Altres vistes'};
 view.setAttribute('aria-label','Punt de vista de referència');period.setAttribute('aria-label','Interval de comparació');
 for(const [k,v] of Object.entries(labels))view.add(new Option(v,k));
 for(const n of [25,50,100,0])period.add(new Option(n?'± '+n+' anys':'Tots els anys',n));
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 function perspective(d,local){
  const g=d.group;
  const fixed={'City plans':'plan','Harbour plans':'harbour','Regional maps':'map','Plans with views':'mixed','Bird’s-eye views':'bird','Street scenes':'street','Buildings':'street'};
  if(fixed[g])return fixed[g];
  const vp=d.navPlace?.features?.find(f=>f.properties?.role==='viewpoint');
  const place=norm(local?.role==='viewpoint'?local.place:vp?.properties.label);
  if(/montjuic|miramar/.test(place))return 'hill';
  if(/horta|bigues|sarria|collserola|gracia/.test(place))return 'inland';
  if(/harbou?r|mediterran|muralla de mar|passeig de colom|\b(port|moll|mar|bocana)\b/.test(place))return 'port';
  if(g==='Harbour views')return 'port';
  return g==='Panoramas'?'pano':'other';
 }
 const dates=s=>{let a=String(s||'').match(/\b[12]\d{3}\b/g)?.map(Number)||[];return a.length?[Math.min(...a),Math.max(...a)]:null};
 const baseURL=new URL(window.ATLES_CATALOGUE_URL);
 let cache,seq=0,previous='',timer;
 async function load(){
  const fetchJSON=async path=>{let res=await fetch(new URL(path,baseURL),{cache:'no-cache'});if(!res.ok)throw Error(path);return res.json()};
  const [cat,reg]=await Promise.all([fetchJSON('iiif/catalogue.json'),fetchJSON('edificis.json')]);
  const entries=Array.isArray(reg.landmarks)?reg.landmarks.map(v=>[v.id,v]):Object.entries(reg.landmarks);
  return {records:cat.records,entries};
 }
 function thumbnail(frame,a){
  const {image,width:W,height:H,xywh:[x,y,w,h]}=a;
  const ratio=11/8, cw=Math.min(W,ratio*H,1.45*Math.max(w,h*ratio)),ch=cw/ratio;
  const left=Math.max(0,Math.min(W-cw,x+w/2-cw/2)),top=Math.max(0,Math.min(H-ch,y+h/2-ch/2));
  const img=new Image();img.alt='';img.loading='lazy';frame.append(img);
  const fail=()=>frame.replaceChildren(node('small','Imatge no disponible'));
  const full=()=>{
   img.onerror=fail;img.onload=()=>{
    if(Math.abs(img.naturalWidth/img.naturalHeight*H/W-1)>.012)return fail();
    Object.assign(img.style,{position:'absolute',width:100*W/cw+'%',height:100*H/ch+'%',left:-100*left/cw+'%',top:-100*top/ch+'%',objectFit:'fill'});
   };img.src=image;
  };
  if(!/\/iiif\/(2|3)\/.+\/full\/(?:full|max)\/0\/default\.jpg$/.test(image))return full();
  img.onerror=full;img.onload=()=>{if(Math.abs(img.naturalWidth/img.naturalHeight-ratio)>.06)full()};
  img.src=image.replace(/\/full\/[^/]+\/0\//,'/'+[left,top,cw,ch].map(Math.floor).join(',')+'/'+Math.min(360,Math.floor(cw)) + ',/0/');
 }
 // Fit a geographic-to-pixel transform. Four sheet corners use projective
 // mapping, independent landmarks use least squares affine registration.
 function project(pairs,quad){
  if(pairs.length<3)return;
  const origin=pairs[0][0],local=([x,y])=>[(x-origin[0])*100,(y-origin[1])*100];
  const rows=[];
  for(const [geo,[u,v]] of pairs){
   const [x,y]=local(geo);
   rows.push([x,y,1,0,0,0,...(quad?[-u*x,-u*y]:[]),u],[0,0,0,x,y,1,...(quad?[-v*x,-v*y]:[]),v]);
  }
  const n=rows[0].length-1;
  const A=Array.from({length:n},(_,i)=>rows[0].map((_,j)=>rows.reduce((s,row)=>s+row[i]*row[j],0)));
  for(let i=0;i<n;i++){
   let k=i;
   for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;
   if(Math.abs(A[k][i])<1e-10)return;
   [A[i],A[k]]=[A[k],A[i]];
   const div=A[i][i];A[i]=A[i].map(v=>v/div);
   for(let j=0;j<n;j++)if(j!==i)A[j]=A[j].map((v,h)=>v-A[j][i]*A[i][h]);
  }
  const [a,b,c,d,e,f,g=0,h=0]=A.map(row=>row[n]);
  return pt=>{const [x,y]=local(pt),z=1+g*x+h*y;return [(a*x+b*y+c)/z,(d*x+e*y+f)/z]};
 }
 const suggestions=node('section');suggestions.id='candidates';suggestions.hidden=true;
 box.before(suggestions);
 document.head.append(node('style',`
 #candidates{margin:0 14px;padding:12px 0;border-bottom:1px solid #494c49}
 #candidates strong{font-size:14px}#candidates small{display:block;font:12px/1.4 system-ui;color:#bbc2ba}
 #candidates button{display:flex;align-items:center;gap:8px;width:100%;padding:7px;margin-top:6px;text-align:left;white-space:normal;background:#303430;border:1px solid #484e48}
 #candidates button:hover,#candidates button:focus-visible{border-color:#e08163}
 #candidates .cut{position:relative;width:66px;flex:none;aspect-ratio:11/8;overflow:hidden}
 #candidates img{width:100%;height:100%;object-fit:cover;max-width:none;max-height:none}
 `));
 const centre=ps=>[0,1].map(k=>{const v=ps.map(p=>p[k]);return (Math.max(...v)+Math.min(...v))/2});
 let revision=0;
 async function recommend(){
  const ticket=++revision;
  suggestions.hidden=!get('building')||!!draft?.selection||!!get('building')?.value.trim();
  if(suggestions.hidden)return;
  suggestions.replaceChildren(node('strong','Possibles edificis'),node('small',pts.length?'Consultant el catàleg…':'Marca la zona per veure suggeriments.'));
  if(!pts.length)return;
  try{
   const {records,entries}=await(cache??=load());if(ticket!==revision)return;
   const current=records.find(d=>d.code===r.code);
   if(!current)throw Error('sheet');
   const [W,H]=r.size,[x,y]=centre(pts),diag=Math.hypot(W,H);
   const radius=Math.max(diag*.009,...pts.map(([a,b])=>Math.hypot(a-x,b-y)));
   const allowed=new Set(cityGroups().flat()),known=new Map(entries),when=dates(r.year);
   const mode=perspective(current,r),mapped=isMap()&&mode!=='mixed';
   const corners=r.corners?.length===4,control=current.canvas?.image===r.image?(current.points||[]).filter(p=>p.coordinates&&p.pixel):[];
   const ties=corners?r.corners.map((g,i)=>[g,[[0,0],[W,0],[W,H],[0,H]][i]]):control.map(p=>[p.coordinates,p.pixel]);
   const geometric=mapped?project(ties,corners):null;
   const anchors=new Map(r.zones.filter(z=>z.points?.length).map(z=>[z.name,centre(z.points)]));
   const ranking=[];
   for(const [key,v] of entries){
    if(!allowed.has(v.name)||anchors.has(v.name))continue;
    let score=0,why='',reference=null,year='',support=0;
    function position(pt,reason,weight){
     if(!pt||pt[0]<0||pt[0]>W||pt[1]<0||pt[1]>H)return;
     const distance=Math.hypot(pt[0]-x,pt[1]-y);
     const value=weight/(1+(distance/radius)**2);
     if(value>score&&distance<=radius*2.5){score=value;why=reason}
    }
    if(mapped&&geometric&&v.coordinates)position(geometric(v.coordinates),'Posició al plànol',95);
    if(mapped&&!corners)for(const p of control)if(norm(p.label)===norm(v.name))position(p.pixel,'Punt de control',120);
    const tag=current.landmarks?.find(l=>l.landmark===key);
    if(tag?.region?.image===r.image){const [a,b,w,h]=tag.region.xywh;position([a+w/2,b+h/2],'Regió publicada',120)}
    for(const d of records){
     if(d.code===r.code||d.canvas?.image===r.image||perspective(d)!==mode||!d.manifest)continue;
     const region=d.landmarks?.find(l=>l.landmark===key)?.region;
     if(!region?.xywh||region.image!==d.canvas?.image)continue;
     const years=dates(d.dateLabel||d.year);
     const gap=years&&when?Math.max(0,years[0]-when[1],when[0]-years[1]):null;
     const proximity=gap===null ? 0.18 : 1/(1+gap/35);
     if(proximity>support){support=proximity;reference=region;year=d.dateLabel||d.year||'Sense data'}
     // Compare positions only if two common landmarks establish the scale.
     const common=[];
     for(const l of d.landmarks){
      const name=known.get(l.landmark)?.name;
      if(!anchors.has(name)||!l.region?.xywh||l.region.image!==region.image)continue;
      const [a,b,w,h]=l.region.xywh;
      common.push([[a+w/2,b+h/2],anchors.get(name)]);
     }
     const [a,b,w,h]=region.xywh;
     if(mapped&&!geometric&&common.length>=3){
      const align=project(common,false);
      if(align)position(align([a+w/2,b+h/2]),'Plànol amb punts comuns',55*proximity);
     }else if(!mapped&&['port','hill','inland','pano'].includes(mode)&&common.length>=2){
      common.sort((a,b)=>a[0][0]-b[0][0]);
      const [[u,v0],[m,n]]=common[0],[[s,t],[i,j]]=common.at(-1);
      if(s-u<region.width*.04||i-m<W*.04)continue;
      const ratio=(a+w/2-u)/(s-u);
      if(ratio<-.35||ratio>1.35)continue;
      position([m+ratio*(i-m),n+ratio*(j-n)+(b+h/2-v0-ratio*(t-v0))*(i-m)/(s-u)],'Posició relativa en una altra vista',60*proximity);
     }
    }
    if(!score&&tag&&!tag.region){score=8;why='Esmentat a la fitxa · sense posició'}
    if(!score&&support>=.4&&!geometric){score=4;why='Tipus i època similars · sense posició'}
    if(score)ranking.push({name:v.name,score:score+12*support,why,reference,year});
   }
   ranking.sort((a,b)=>b.score-a.score);
   suggestions.replaceChildren(node('strong','Possibles edificis'),node('small',ranking.length?'Indicis per revisar · '+cityOfSheet():'Sense indicis suficients. Cerca a la llista.'));
   for(const item of ranking.slice(0,3)){
    const b=node('button'),caption=node('span',item.name);b.type='button';
    if(item.reference){const cut=node('span','','cut');thumbnail(cut,item.reference);b.append(cut)}
    caption.append(node('small',item.why+(item.year?' · Ref. '+item.year:'')));b.append(caption);
    b.onclick=()=>{const input=get('building');input.value=item.name;input.dispatchEvent(new Event('input',{bubbles:true}));Array.from(get('branches').querySelectorAll('button')).find(v=>v.textContent===item.name)?.click()};
    suggestions.append(b);
   }
  }catch(e){if(ticket===revision){cache=null;suggestions.textContent='No s’han pogut obtenir les referències.'}}
 }
 document.addEventListener('atles-contour',recommend);
 panel.addEventListener('input',e=>{if(e.target.id==='building')recommend()});

 async function update(){
  const token=++seq,input=get('building'),name=input?.value.trim(),q=get('buildingQ')?.value.trim();
  strip.replaceChildren();box.hidden=!input||(!name&&!q);if(box.hidden)return;
  heading.textContent=name||q;status.textContent='Cercant referències…';
  try{
   const {records,entries}=await(cache??=load());if(token!==seq)return;
   const current=records.find(d=>d.code===r.code);if(!current){status.textContent='Fitxa absent de l’índex públic.';return}
   const when=dates(r.year),key=r.code;
   if(previous!==key){view.value=perspective(current,r);period.value=when?'25':'0';previous=key}
   period.disabled=!when;
   const matches=entries.filter(([k,v])=>q&&(q===k||q===v.qid));
   const ids=new Set((matches.length?matches:entries.filter(([k,v])=>name&&[k,v.name,...(v.aliases||[])].some(t=>norm(t)===norm(name)))).map(([k])=>k));
   const list=[],used=new Set([r.image]),limit=Number(period.value);
   for(const d of records){
    if(d.code===key||!d.manifest||perspective(d)!==view.value)continue;
    const years=dates(d.dateLabel||d.year),delta=years&&when?Math.max(0,years[0]-when[1],when[0]-years[1]):Infinity;
    if(limit&&delta>limit)continue;
    for(const link of d.landmarks||[]){
     const a=link.region;
     if(!ids.has(link.landmark)||!a?.xywh||!/^https?:\/\//.test(a.image)||used.has(a.image)||a.image!==d.canvas?.image)continue;
     const [x,y,w,h]=a.xywh;
     if(!(x>=0&&y>=0&&w>0&&h>0&&x+w<=a.width&&y+h<=a.height))continue;
     list.push({d,a,delta,link});used.add(a.image);
    }
   }
   list.sort((a,b)=>a.delta-b.delta||Number(b.link.confidence==='documentat')-Number(a.link.confidence==='documentat'));
   for(const {d,a,link} of list.slice(0,10)){
    const card=node('a'),frame=node('span','','cut');card.href=new URL('#'+d.code,baseURL).href;card.target='_blank';card.rel='noopener';
    card.title=[d.title,d.provider,link.confidence].filter(Boolean).join(' · ');
    thumbnail(frame,a);card.append(frame,node('b',String(d.dateLabel||d.year||'Sense data')),node('small',d.provider||'Atles'));
    if(view.value==='port'&&!d.navPlace?.features?.some(f=>f.properties?.role==='viewpoint'))card.append(node('small','Vista portuària · angle incert'));
    if(link.confidence!=='documentat')card.append(node('small','Provisional'));
    strip.append(card);
   }
   status.textContent=(!when?'Fitxa sense data. ':'')+(list.length?'Referències · '+Math.min(10,list.length)+' de '+list.length+' · Obre la fitxa ↗':!ids.size?'Tria un edifici del registre.':'Cap altre detall amb aquests filtres. Prova un altre interval o punt de vista.');
  }catch(e){if(token!==seq)return;cache=null;status.textContent='No s’ha pogut consultar el catàleg. ';const retry=node('button','Torna-ho a provar');retry.onclick=update;status.append(retry)}
 }
 view.onchange=period.onchange=update;
 panel.addEventListener('input',e=>{if(['building','buildingQ'].includes(e.target.id)){clearTimeout(timer);timer=setTimeout(update,180)}});
 const form=get('form');
 new MutationObserver(changes=>{
  if(changes.some(c=>c.target===form||c.target.id==='zoneEditor')){
   clearTimeout(timer);recommend();update();if(get('building'))panel.scrollTop=0;
  }
 }).observe(form,{childList:true,subtree:true});
 update();
});
