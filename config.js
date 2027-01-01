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
   clearTimeout(timer);update();if(get('building'))panel.scrollTop=0;
  }
 }).observe(form,{childList:true,subtree:true});
 update();
});
