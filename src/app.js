'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),clone=structuredClone,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fields={title:'Títol',year:'Any o interval',author:'Autoria o atribució',kind:'Tipologia',provider:'Institució',url:'Fitxa institucional',rights:'Drets declarats',qid:'Wikidata · QID de l’obra',notes:'Observacions',orig:'Transcripció original',ca:'Traducció al català',place:'Indret',role:'Funció',point:'Posició',zones:'Edificis',corners:'Ajust del plànol'};
const data=DB.records||{}, catalogue=new URL(window.ATLES_CATALOGUE_URL||'https://atles.es/'), key='atles-taller-01-', session=crypto.randomUUID?.()||String(Math.random()),shared=location.pathname==='/shared',stored=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
let zoneIndex=null,undoStack=[],redoStack=[],lastState=null,lastGroup='',lastTime=0,viewMemory=null;
let id,r,base,edit=false,tab=0,map,layer,photo,pts=[],draft,epoch='1700',opacity=.52,handles=[],last,locked=false,dirty=false;
const info=t=>$('status').textContent=t,msg=t=>$('msg').textContent=t;
function changed(){return Object.keys(fields).filter(k=>!eq(r[k],base[k]))}
function snapshot(){return clone({record:r,pts,evidence:draft.evidence||{},name:draft.name||'',qid:draft.qid||'',zoneIndex})}
function buttons(){ $('undo').disabled=!edit||!undoStack.length;$('redo').disabled=!edit||!redoStack.length }
function save(group='',track=true){
 if(!edit)return;
 let now=snapshot(),t=Date.now();
 if(track&&lastState&&!eq(lastState,now)){
  if(!group||group!==lastGroup||t-lastTime>750){undoStack.push(lastState);if(undoStack.length>180)undoStack.shift()}
  redoStack=[];lastGroup=group;lastTime=t;
 }
 lastState=now;draft.record=r;draft.pts=pts;draft.zoneIndex=zoneIndex;dirty=true;
 try{localStorage.setItem(key+id,JSON.stringify(draft));info((shared?'Reserva activa':'Esborrany local')+' · '+changed().length+' camps modificats')}catch{info('Sense emmagatzematge local. Exporta abans de sortir.')}
 $('docname').textContent=r.title;buttons()
}
function step(back){
 if(!edit)return;let from=back?undoStack:redoStack,to=back?redoStack:undoStack;if(!from.length)return;
 to.push(snapshot());let v=from.pop();r=v.record;pts=v.pts;draft.evidence=v.evidence;draft.name=v.name;draft.qid=v.qid;zoneIndex=v.zoneIndex;lastGroup='';lastState=snapshot();save('',false);render()
}
$('undo').onclick=()=>step(true);$('redo').onclick=()=>step(false);
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;let k=e.key.toLowerCase();if(k==='z'||k==='y'){e.preventDefault();step(k==='z'&&!e.shiftKey)}});
async function lease(action){
 if(!shared)return true;
 try{const res=await fetch('/lease',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,session,action})});return res.ok}catch{return false}
}
setInterval(async()=>{if(edit&&shared&&!await lease('renew')){edit=false;render();info('Reserva perduda. Esborrany local conservat. Torna a entrar.')}},45000);
async function openRecord(k,want=false){
 if(edit&&shared)await lease('release');
 id=k;base=data[id];edit=want&&await lease('start');
 draft=edit&&stored(key+id)||{record:clone(base),pts:[],evidence:{},origin:clone(base)};
 if(!eq(draft.origin,base)){
 let next=clone(base),conflicts=[];
 for(let k of Object.keys(fields))if(!eq(draft.record[k],draft.origin[k])&&!eq(draft.record[k],base[k])){
 if(!eq(draft.origin[k],base[k])||(['zones','corners'].includes(k)&&draft.origin.image!==base.image))conflicts.push(fields[k]);else next[k]=draft.record[k]}
 if(conflicts.length){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(draft)],{type:'application/json'}));a.download=id+'-copia.json';a.click();
 if(!confirm('Conflicte · '+conflicts.join(', ')+'. S’ha sol·licitat una còpia local. Vols recuperar els valors publicats dels camps en conflicte?')){await lease('release');edit=false;draft={record:clone(base)}}
 }
 if(edit){draft.origin=clone(base);draft.record=next}
 }
 r=draft.record;pts=draft.pts||[];zoneIndex=draft.zoneIndex??null;undoStack=[];redoStack=[];lastGroup='';lastState=snapshot();viewMemory=null;tab=0;dirty=false;epoch=+base.year>1750?'1903':'1700';$('landing').hidden=true;$('workspace').hidden=false;document.querySelector('footer').hidden=false;$('back').href=new URL('#'+r.code,catalogue).href;render();buttons();
 info(edit?(shared?'Reserva activa · 15 min després d’exportar':'Edició local · Només es publica després de revisar la proposta'):want?'Fitxa reservada o servei no disponible · Només lectura':'Consulta pública · Versió publicada');
}
function button(box,text,fn,cls=''){let b=document.createElement('button');b.textContent=text;b.onclick=fn;b.className=cls;$(box).append(b);return b}
function link(url,label){return /^https?:\/\//.test(url||'')?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+'</a>':esc(label)}
function field(k,rows=0){
 const el=document.createElement('label');el.textContent=fields[k];let input=document.createElement(rows?'textarea':'input');if(rows)input.rows=rows;input.value=r[k];input.id='f-'+k;input.oninput=()=>{r[k]=input.value;save('field-'+k);proof()};el.append(input);$('form').append(el)
}
function proof(){
 $('proof').replaceChildren();if(!edit||!changed().length)return;
 $('proof').innerHTML='<hr><b>Fonts dels canvis</b><p>Indica una signatura, una pàgina, un enllaç o una observació precisa de la làmina.</p>';
 for(const k of changed()){
 let label=document.createElement('label');label.textContent=fields[k];let i=document.createElement('input');i.value=draft.evidence[k]||'';i.placeholder='Justifica aquest canvi';i.oninput=()=>{draft.evidence[k]=i.value;save('source-'+k)};label.append(i);$('proof').append(label)}
 button('proof','Aplica la primera font als camps buits',()=>{let s=draft.evidence[changed()[0]];if(s)for(let k of changed())draft.evidence[k]||=s;save();proof()})
}
function render(){
 $('editState').textContent=edit?'Edició':'Lectura';$('title').textContent=r.title;$('code').textContent=id+' · '+r.code;$('docname').textContent=r.title;
 for(let k of ['send','importBtn'])$(k).hidden=!edit;
 $('tabs').replaceChildren();['Fitxa','Edificis','Indret','Superposició','Text','Historial'].forEach((t,i)=>{
 let b=button('tabs',t,()=>{tab=i;render()},tab===i?'active':'');b.setAttribute('aria-pressed',String(tab===i));
 const paths=['M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h8','M4 10l8-6 8 6v10H4z M9 20v-7h6v7','M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12z M12 7a2 2 0 1 0 0 4 2 2 0 1 0 0-4','M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4','M4 5h16 M12 5v14 M8 19h8','M3 12a9 9 0 1 0 3-7 M3 4v6h6 M12 7v6l4 2'];
 let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');let path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[i]);svg.append(path);b.prepend(svg);
 });
 $('form').replaceChildren();$('tools').replaceChildren();msg('');
 $('credit').innerHTML=link(r.url,r.provider||'Font')+' · '+link(r.rights,r.rights?'Drets de la font':'Drets per revisar')+' · '+esc(r.year||'Sense data');
 if(tab===0||tab===4)for(let k of tab===0?Object.keys(fields).slice(0,9):['orig','ca']){
 if(edit)field(k,k==='notes'?3:tab===4?10:k==='title'?2:0);
 else if(r[k])$('form').innerHTML+='<label>'+fields[k]+'</label><div style="white-space:pre-wrap;overflow-wrap:anywhere">'+(k==='qid'&&/^Q\d+$/.test(r[k])?link('https://www.wikidata.org/wiki/'+r[k],r[k]):esc(r[k]))+'</div>'
 }
 if(tab===4&&!$('form').children.length)$('form').textContent='Pendent de transcripció';
 if(tab===5){$('form').textContent='Registre inicial del catàleg';for(const h of r.history||[]){let d=document.createElement('details');d.innerHTML='<summary>'+esc(h.date)+' · '+esc(h.author)+'</summary>';for(let c of h.changes)d.innerHTML+='<p>'+fields[c.key]+' · '+esc(c.source)+'</p><small style="overflow-wrap:anywhere">'+esc(JSON.stringify(c.before))+' → '+esc(JSON.stringify(c.after))+'</small>';$('form').prepend(d)}}
 if(map){if(map.options.crs===L.CRS.Simple&&map._loaded)viewMemory={center:map.getCenter(),zoom:map.getZoom()};map.remove()}photo=null;handles=[];layer=null;
 if(tab===2||tab===3)ground();else scan();
 if(tab===0&&edit){let a=document.createElement('a');a.href='https://www.wikidata.org/wiki/Special:Search?search='+encodeURIComponent(r.title);a.target='_blank';a.rel='noopener';a.textContent='Cerca l’obra a Wikidata ↗';$('form').append(a)}
 proof();$('inspector').scrollTop=0;buttons();
}
const icon=()=>L.divIcon({className:'handle',iconSize:[16,16]});
function scan(){
 map=L.map('map',{crs:L.CRS.Simple,minZoom:-6,maxZoom:5,zoomSnap:.1,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,attributionControl:false});
 if(!r.image){msg('Sense digitalització disponible. Pots revisar les metadades.');if(tab===1)$('form').textContent='Cal una digitalització per editar contorns.';return}
 const [w,h]=r.size,bounds=[[-h,0],[0,w]];map.fitBounds(bounds,{padding:[10,10]});if(viewMemory)map.setView(viewMemory.center,viewMemory.zoom,{animate:false});
 photo=L.imageOverlay(assets[id]||r.image,bounds).addTo(map);photo.on('error',()=>msg('No s’ha pogut obrir la digitalització.'));
 layer=L.layerGroup().addTo(map);button('tools','Enquadra',()=>map.fitBounds(bounds));button('tools','Mostra o amaga àrees',()=>map.hasLayer(layer)?map.removeLayer(layer):layer.addTo(map));
 if(tab===1){
 $('form').innerHTML='<b>Contorns de la làmina</b>';
 if(edit){
 $('form').insertAdjacentHTML('beforeend','<p class="zone-help">Fes doble clic sobre un contorn per editar-lo. Per dibuixar-ne un de nou, prem «Nou contorn».</p><div id="zoneList"></div><div id="zoneEditor"></div>');
 zones();zoneEditor();
 map.on('click',e=>{if(zoneIndex===null||e.originalEvent?.target?.closest?.('.handle'))return;let [w,h]=r.size,x=Math.round(e.latlng.lng),y=-Math.round(e.latlng.lat);if(x>=0&&x<=w&&y>=0&&y<=h&&!eq(pts.at(-1),[x,y])){pts.push([x,y]);save();draw()}});map.doubleClickZoom.disable()
 }else{$('form').insertAdjacentHTML('beforeend','<div id="zoneList"></div>');zones()}
 }
 draw()
}
function valid(p){
 const cross=([a,b],[c,d],[x,y])=>(c-a)*(y-b)-(d-b)*(x-a),n=p.length;
 if(Math.abs(p.reduce((v,a,i)=>v+cross([0,0],a,p[(i+1)%n]),0))<2)return false;
 for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(!i&&j===n-1)continue;let a=p[i],b=p[i+1],c=p[j],d=p[(j+1)%n];if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0&&[0,1].every(k=>Math.max(a[k],b[k])>=Math.min(c[k],d[k])&&Math.max(c[k],d[k])>=Math.min(a[k],b[k])))return false}return true
}
const ll=([x,y])=>[-y,x];
function zoneEditor(){
 let host=$('zoneEditor');if(!host)return;host.replaceChildren();if(zoneIndex===null)return;
 host.innerHTML='<hr><label>Edifici<input id="building" list="names" placeholder="Nom de l’edifici"></label><label>Wikidata (opcional)<input id="buildingQ" placeholder="Q…"></label><div class="row" id="actions"></div><p class="zone-help">Clic per afegir vèrtexs. Arrossega un punt per moure’l. Doble clic sobre un vèrtex per treure’l.</p>';
 $('building').value=draft.name||'';$('buildingQ').value=draft.qid||'';
 for(let k of ['building','buildingQ'])$(k).oninput=()=>{draft[k==='building'?'name':'qid']=$(k).value;save('zone-'+k)};
 button('actions','Desa el contorn',()=>{let name=draft.name.trim(),qid=draft.qid.trim();if(!name||pts.length<3||!valid(pts)||qid&&!/^Q[1-9]\d*$/.test(qid))return msg('Comprova el nom i el polígon sense creuaments.');
 let z={...(zoneIndex>=0?r.zones[zoneIndex]:{}),name,qid,points:clone(pts)};if(zoneIndex>=0)r.zones[zoneIndex]=z;else r.zones.push(z);
 pts=[];zoneIndex=null;draft.name='';draft.qid='';save();zones();zoneEditor();draw();proof();msg('Contorn desat.')},'primary');
 button('actions','Cancel·la',()=>{zoneIndex=null;pts=[];draft.name='';draft.qid='';save();zones();zoneEditor();draw()});
}
function selectZone(i,name=''){
 if(!edit)return;if(zoneIndex===i&&i>=0)return;
 if(zoneIndex!==null&&pts.length&&!confirm('Vols abandonar el contorn que estàs ajustant?'))return;
 let z=i>=0?r.zones[i]:null;zoneIndex=i;pts=clone(z?.points||[]);draft.name=z?.name||name;draft.qid=z?.qid||'';save();
 if(tab!==1){tab=1;render()}else{zones();zoneEditor();draw()}
}
function zones(){
 let host=$('zoneList');if(!host)return;host.replaceChildren();
 if(edit)button('zoneList','＋ Nou contorn',()=>selectZone(-1),'primary');
 r.zones.forEach((z,i)=>{
  let row=document.createElement('div');row.className='zone-row'+(zoneIndex===i?' active':'');let b=document.createElement('button');b.textContent=z.name;b.title='Edita el contorn';b.onclick=()=>{selectZone(i);if(z.points.length)map.fitBounds(z.points.map(ll),{padding:[60,60],maxZoom:2,animate:false})};row.append(b);
  if(edit){let del=document.createElement('button');del.textContent='×';del.title='Elimina el contorn';del.setAttribute('aria-label','Elimina '+z.name);del.onclick=()=>{if(!confirm('Elimina el contorn?'))return;r.zones.splice(i,1);if(zoneIndex===i){zoneIndex=null;pts=[];draft.name='';draft.qid=''}else if(zoneIndex!==null&&zoneIndex>i)zoneIndex--;save();zones();zoneEditor();draw();proof()};row.append(del)}host.append(row)
 });
 for(let x of r.legacy)if(!r.zones.some(z=>z.name===x.name)&&!x.box)button('zoneList',x.name+' · sense contorn',()=>selectZone(-1,x.name),'item')
}
function draw(){
 if(!layer)return;layer.clearLayers();let style={color:'#e08163',weight:2,fillOpacity:.13,bubblingMouseEvents:false};
 r.zones.forEach((z,i)=>{if(tab===1&&zoneIndex===i)return;let t=document.createElement('span');t.textContent=z.name;let shape=L.polygon(z.points.map(ll),style).addTo(layer).bindTooltip(t);shape.on('dblclick',e=>{L.DomEvent.stopPropagation(e);selectZone(i);if(zoneIndex===i){map.fitBounds(z.points.map(ll),{padding:[70,70],maxZoom:2,animate:false});msg('Arrossega els vèrtexs del contorn.')}});shape.on('click',()=>{if(tab===1&&zoneIndex===null)msg('Doble clic per editar '+z.name)})});
 if(tab!==1||!edit||zoneIndex===null)return;
 L.polygon(pts.map(ll),{...style,color:'#fff0cd',interactive:false}).addTo(layer);
 pts.forEach((p,i)=>L.marker(ll(p),{icon:icon(),draggable:true,bubblingMouseEvents:false}).addTo(layer).on('click',e=>L.DomEvent.stopPropagation(e.originalEvent)).on('dragend',e=>{let a=e.target.getLatLng();pts[i]=[a.lng,-a.lat].map((v,k)=>Math.max(0,Math.min(r.size[k],Math.round(v))));save();draw()}).on('dblclick',e=>{L.DomEvent.stopPropagation(e.originalEvent);if(pts.length>3||zoneIndex<0){pts.splice(i,1);save();draw()}}))
}
function ground(){
 map=L.map('map',{zoomAnimation:false,maxZoom:20}).setView((r.point||[2.176,41.383]).slice().reverse(),14);
 $('tools').innerHTML='<select style="width:auto" id="epoch"><option>1700</option><option>1750</option><option>1903</option><option>OpenStreetMap</option></select>';
 let bg;function backdrop(){if(bg)bg.remove();bg=assets[epoch]?L.imageOverlay(assets[epoch],[map.unproject([8289*256,6117*256],14),map.unproject([8293*256,6121*256],14)],{attribution:'Carta Històrica · MUHBA · CC BY-NC-SA 4.0'}):L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxNativeZoom:19,maxZoom:20,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});bg.on('tileerror error',()=>msg('Mapa no disponible. Tria una altra base.')).addTo(map).bringToBack()}
 $('epoch').value=epoch;$('epoch').onchange=e=>{epoch=e.target.value;msg('');backdrop()};backdrop();
 if(tab===2){
 let pin;function set(p){if(pin)pin.remove();if(!p)return;pin=L.marker(p.slice().reverse(),{icon:icon(),draggable:edit}).addTo(map).on('dragend',()=>change(pin.getLatLng()))}
 function change(p){r.point=[p.lng,p.lat];set(r.point);save();proof()}
 set(r.point);
 if(edit){$('form').innerHTML='<p>Fes clic al mapa o arrossega el marcador.</p><label>Funció<select id="role"><option value="viewpoint">Punt de vista</option><option value="scene">Escena</option><option value="subject">Indret representat</option><option value="coverage">Àmbit general</option><option value="control">Punt de control</option></select></label>';$('role').value=r.role;$('role').onchange=e=>{r.role=e.target.value;save();proof()};field('place');map.on('click',e=>change(e.latlng));button('tools','Treu el punt',()=>{r.point=null;set(null);save();proof()})}
 else $('form').textContent=r.place||'Sense localitzar';return
 }
 if(!r.image){msg('Cal una digitalització per superposar-la.');return}
 $('form').innerHTML='<label>Opacitat<input type="range" id="alpha" min="0" max="1" step=".01"></label><p>Ajust visual provisional. Les cantonades corresponen al full sencer, inclosos els marges.</p>';
 if(!r.corners.length&&!edit){msg('Sense ajust publicat');return}
 let img=document.createElement('img');img.id='warp';img.src=assets[id]||r.image;img.width=img.height=1000;img.style.opacity=opacity;img.onerror=()=>msg('No s’ha pogut obrir el full.');map.getPane('mapPane').append(img);
 $('alpha').value=opacity;$('alpha').oninput=e=>img.style.opacity=opacity=e.target.value;
 function init(){let s=map.getSize(),w=Math.min(s.x*.36,s.y*.36*r.size[0]/r.size[1]),h=w*r.size[1]/r.size[0];return [[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>map.containerPointToLatLng([s.x/2+x,s.y/2+y]))}
 let corners=r.corners.length?r.corners.map(([x,y])=>L.latLng(y,x)):init();
 if(r.corners.length)map.fitBounds(corners,{padding:[32,32]});
 function paint(){
 let p=corners.map(c=>map.latLngToLayerPoint(c)),[a,b,c,d]=p,u=b.subtract(c),v=d.subtract(c),s=a.subtract(b).add(c).subtract(d),det=u.x*v.y-u.y*v.x;
 if(!det)return;let g=(s.x*v.y-s.y*v.x)/det,h=(u.x*s.y-u.y*s.x)/det;
 img.style.transform='matrix3d('+[(b.x-a.x+g*b.x)/1000,(b.y-a.y+g*b.y)/1000,0,g/1000,(d.x-a.x+h*d.x)/1000,(d.y-a.y+h*d.y)/1000,0,h/1000,0,0,1,0,a.x,a.y,0,1]+')'
 }
 function commit(){r.corners=corners.map(p=>[p.lng,p.lat]);save();proof()}
 function update(){handles.forEach((m,i)=>m.setLatLng(corners[i]));paint()}
 if(edit){
 $('form').insertAdjacentHTML('afterbegin','<p>Arrossega les quatre cantonades. Mou el mapa per navegar. El botó de centrat torna a situar el full a la finestra.</p>');
 handles=corners.map((p,i)=>L.marker(p,{icon:icon(),draggable:true}).addTo(map).on('drag',e=>{let test=corners.slice();test[i]=e.target.getLatLng();let a=test.map(x=>map.project(x));if(a.every((x,j)=>{let y=a[(j+1)%4].subtract(x),z=a[(j+2)%4].subtract(x);return y.x*z.y-y.y*z.x>1})){corners=test;paint()}}).on('dragend',()=>{update();commit()}));
 button('tools','Centra el full',()=>{corners=init();update();commit()});button('tools','Gira 90°',()=>{corners.push(corners.shift());update();commit()});button('form','Desa l’ajust',commit)
 }
 map.on('zoomend viewreset moveend resize',paint);paint()
}
$('names').innerHTML=DB.names.map(n=>'<option value="'+esc(n)+'">').join('');
$('send').onclick=async()=>{
 if(zoneIndex!==null)return alert('Desa o cancel·la el contorn obert.');
 let changes=changed().map(key=>({key,before:base[key],after:r[key],source:draft.evidence[key]||''}));
 if(!changes.length||changes.some(c=>c.source.trim().length<4))return alert('Cal un canvi i una font per a cada camp modificat.');
 if(r.qid&&!/^Q[1-9]\d*$/.test(r.qid))return alert('Revisa el QID.');
 let author=prompt('Nom o pseudònim públic',draft.author||'');if(!author?.trim())return;
 draft.author=author;save();
 let patch={format:'atles-1',id,code:r.code,image:r.image,author,date:new Date().toISOString(),changes};
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(patch,null,2)],{type:'application/json'}));a.download=id+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 let ok=await lease('finish');if(shared){edit=false;render()}info('Proposta exportada · Pendent de revisió'+(shared&&ok?' · Reserva de 15 minuts':''))
};
$('importBtn').onclick=()=>$('file').click();$('file').onchange=async e=>{
 try{let p=JSON.parse(await e.target.files[0].text());if(p.id!==id||p.format!=='atles-1'||p.image!==base.image||p.code!==base.code)throw Error('Obre la fitxa de la mateixa digitalització.');
 let proposed=clone(r);for(let c of p.changes){let k=c.key;if(!Object.hasOwn(fields,k)||!eq(proposed[k],c.before)&&!eq(proposed[k],c.after))throw Error('Conflicte al camp '+k+'. Es conserva la versió local.');
 if(['zones','point','corners'].includes(k)){let pair=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite);if(!(k==='point'?c.after===null||pair(c.after):Array.isArray(c.after)&&(k==='zones'?c.after.every(z=>typeof z.name==='string'&&Array.isArray(z.points)&&z.points.every(pair)&&valid(z.points)):([0,4].includes(c.after.length)&&c.after.every(pair)))))throw Error('Geometria incorrecta')}else if(typeof c.after!=='string')throw Error('Valor incorrecte');proposed[k]=c.after}
 r=proposed;for(let c of p.changes)draft.evidence[c.key]=String(c.source||'');save();render();info('Proposta incorporada a l’esborrany local.')
 }catch(err){alert(err.message)}finally{e.target.value=''}
};
for(let side of ['right']){
 let toggle=$(side+'Toggle'),grip=$(side+'Grip'),ws=$('workspace');
 let onresize=()=>requestAnimationFrame(()=>map?.invalidateSize({pan:false}));
 toggle.onclick=()=>{let hide=ws.classList.toggle('hide-'+side);toggle.setAttribute('aria-pressed',String(!hide));onresize()};
 let set=w=>{let max=side==='left'?Math.min(360,ws.clientWidth*.35):Math.min(520,ws.clientWidth*.45);ws.style.setProperty('--'+side,Math.max(side==='left'?145:240,Math.min(max,w))+'px');onresize()};
 grip.addEventListener('pointerdown',e=>{e.preventDefault();grip.setPointerCapture(e.pointerId)});
 grip.addEventListener('pointermove',e=>{if(!grip.hasPointerCapture(e.pointerId))return;let b=ws.getBoundingClientRect();set(side==='left'?e.clientX-b.left:b.right-e.clientX)});
 grip.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();set($(side==='left'?'leftPanel':'inspector').clientWidth+(e.key==='ArrowRight'?1:-1)*(side==='left'?1:-1)*15)});
}
async function start(){
 $('landingBack').href=catalogue.href;
 try{
  let code=new URLSearchParams(location.search).get('record');
  if(!code&&DB.demo){let k=Object.keys(data)[0];return await openRecord(k,true)}
  if(!code)return;
  if(!/^\d{20}$/.test(code))throw Error('Codi de fitxa no vàlid.');
  let url=new URL('data/taller/'+code+'.json',catalogue);
  let res=await fetch(url,{cache:'no-cache'});if(!res.ok)throw Error('No es pot obtenir la fitxa ('+res.status+').');
  let payload=await res.json();if(!payload.id||payload.record?.code!==code)throw Error('La fitxa no correspon al codi sol·licitat.');
  data[payload.id]=payload.record;await openRecord(payload.id,true);
 }catch(e){$('landing').querySelector('h2').textContent='No s’ha pogut obrir la fitxa';$('landing').querySelector('p').textContent=e.message+' Comprova la configuració del catàleg i torna-ho a provar.'}
}
start();
