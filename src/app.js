'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),clone=structuredClone,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fields={title:'Títol',year:'Any o interval',author:'Autoria o atribució',kind:'Tipologia',provider:'Institució',url:'Fitxa institucional',rights:'Drets declarats',qid:'Wikidata · QID de l’obra',notes:'Observacions',orig:'Transcripció original',ca:'Traducció al català',place:'Indret',role:'Funció',point:'Posició',zones:'Edificis',corners:'Ajust del plànol',genealogy:'Genealogia'};
const data=DB.records||{}, catalogue=new URL(window.ATLES_CATALOGUE_URL||'https://atles.es/'), key='atles-taller-01-', session=crypto.randomUUID?.()||String(Math.random()),shared=location.pathname==='/shared',stored=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
let zoneIndex=null,undoStack=[],redoStack=[],lastState=null,lastGroup='',lastTime=0,viewMemory=null;
let id,r,base,edit=false,tab=0,map,layer,photo,pts=[],draft,epoch='1700',opacity=.52,handles=[],last,locked=false,dirty=false;
const info=t=>$('status').textContent=t,msg=t=>$('msg').textContent=t;
function changed(){return Object.keys(fields).filter(k=>!eq(r[k],base[k]))}
function snapshot(){return clone({record:r,pts,evidence:draft.evidence||{},name:draft.name||'',selection:draft.selection||'',qid:draft.qid||'',zoneIndex})}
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
 to.push(snapshot());let v=from.pop();r=v.record;pts=v.pts;draft.evidence=v.evidence;draft.name=v.name;draft.selection=v.selection;draft.qid=v.qid;zoneIndex=v.zoneIndex;lastGroup='';lastState=snapshot();save('',false);render()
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
 id=k;base=data[id];base.genealogy??=[];edit=want&&await lease('start');
 draft=edit&&stored(key+id)||{record:clone(base),pts:[],evidence:{},origin:clone(base)};
 draft.origin.genealogy??=[];draft.record.genealogy??=[];if(!eq(draft.origin,base)){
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
 closeFamily();
 hideLens();if(tab===3&&!isMap())tab=0;
 $('editState').textContent=edit?'Edició':'Lectura';$('title').textContent=r.title;$('code').textContent=id+' · '+r.code;$('docname').textContent=r.title;
 for(let k of ['send','importBtn'])$(k).hidden=!edit;
 $('tabs').replaceChildren();['Fitxa','Edificis','Indret','Superposició','Text','Historial','Genealogia'].forEach((t,i)=>{
 if(i===3&&!isMap())return;
 let b=button('tabs',t,()=>{tab=i;render()},tab===i?'active':'');b.setAttribute('aria-pressed',String(tab===i));
 const paths=['M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h8','M4 10l8-6 8 6v10H4z M9 20v-7h6v7','M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12z M12 7a2 2 0 1 0 0 4 2 2 0 1 0 0-4','M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4','M4 5h16 M12 5v14 M8 19h8','M3 12a9 9 0 1 0 3-7 M3 4v6h6 M12 7v6l4 2'];
 let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');let path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[i]||'M9 3h6v5H9z M12 8v5 M5 16v-3h14v3 M2 16h6v5H2z M16 16h6v5h-6z');svg.append(path);b.prepend(svg);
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
 if(tab===6){map=null;family()}else if(tab===2||tab===3)ground();else scan();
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
 const zoom=button('tools','Lupa · '+(magnify?magnify+'×':'No'),()=>{magnify=({0:2,2:4,4:8,8:0})[magnify];hideLens();zoom.textContent='Lupa · '+(magnify?magnify+'×':'No')});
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
 hideLens();let host=$('zoneEditor');if(!host)return;host.replaceChildren();if(zoneIndex===null)return;
 host.innerHTML='<hr><label>Edifici<input id="building" placeholder="Nom de l’edifici"></label><label>Wikidata (opcional)<input id="buildingQ" placeholder="Q…"></label><div class="row" id="actions"></div><p class="zone-help">Clic per afegir vèrtexs. Arrossega un punt per moure’l. Doble clic sobre un vèrtex per treure’l.</p>';
 $('building').value=draft.name||'';$('buildingQ').value=draft.qid||'';
 for(let k of ['building','buildingQ'])$(k).oninput=()=>{draft[k==='building'?'name':'qid']=$(k).value;save('zone-'+k)};
 button('actions','Desa el contorn',()=>{let name=draft.name.trim(),qid=draft.qid.trim();if(name!==draft.selection||!cityGroups().flat().includes(name))return msg('Selecciona un edifici de la llista.');if(!name||pts.length<3||!valid(pts)||qid&&!/^Q[1-9]\d*$/.test(qid))return msg('Comprova el nom i el polígon sense creuaments.');
 let z={...(zoneIndex>=0?r.zones[zoneIndex]:{}),name,qid,...(cityOfSheet()?{city:cityOfSheet()}:{}),points:clone(pts)};if(zoneIndex>=0)r.zones[zoneIndex]=z;else r.zones.push(z);
 pts=[];zoneIndex=null;draft.name='';draft.qid='';save();zones();zoneEditor();draw();proof();msg('Contorn desat.')},'primary');
 picker();
 button('actions','Cancel·la',()=>{zoneIndex=null;pts=[];draft.name='';draft.qid='';save();zones();zoneEditor();draw()});
}
function selectZone(i,name=''){
 if(!edit)return;if(zoneIndex===i&&i>=0)return;
 if(zoneIndex!==null&&pts.length&&!confirm('Vols abandonar el contorn que estàs ajustant?'))return;
 let z=i>=0?r.zones[i]:null;zoneIndex=i;pts=clone(z?.points||[]);draft.name=z?.name||name;draft.selection=z?.name||'';draft.qid=z?.qid||'';save();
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
 document.dispatchEvent(new Event('atles-contour'));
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
const uploadURL='https://github.com/atles-catalunya/atles/upload/main/propostes';
const exportPanel=document.createElement('dialog');
exportPanel.id='exportPanel';
exportPanel.innerHTML=`<div class="row"><strong class="grow">Exporta els canvis</strong><button id="dismissExport">Tanca</button></div>
<p id="exState" role="status"></p><form id="exForm"><label>Nom o pseudònim públic<input id="exName" required maxlength="150"></label>
<div id="exSources"></div><button type="submit" class="primary">Prepara el JSON</button></form>
<div id="exReady" hidden><p id="exFilename"></p><div class="row"><a id="exDownload">Descarrega el JSON</a><a id="exGit" target="_blank" rel="noopener noreferrer">Obre GitHub ↗</a></div>
<p>Si la descàrrega no comença, torna a prémer el botó o desa l’enllaç. Arrossega el fitxer a la carpeta propostes i confirma els canvis.</p>
<a id="altSave">Descàrrega alternativa</a><details><summary>Mostra el JSON per copiar-lo</summary><textarea readonly rows="7" id="exRaw"></textarea></details></div>`;
document.body.append(exportPanel);
const exStyle=document.createElement('style');exStyle.textContent=`
#exportPanel{width:min(430px,90vw);max-height:85dvh;overflow:auto;color:#eee;background:#242624;border:1px solid #555954;border-radius:10px;padding:20px;font:14px/1.5 system-ui}
#exportPanel::backdrop{background:#0009}#exportPanel a{display:inline-block;color:white;text-decoration:none;padding:9px 12px;background:#414541;border-radius:5px}
#exportPanel #exDownload{background:#f1e7d9;color:#211f1d;font-weight:650}
#exportPanel p{overflow-wrap:anywhere}#exportPanel #exState{color:#ffce9c}#exportPanel label{display:block;margin:10px 0}#exportPanel input,#exportPanel textarea{width:100%;box-sizing:border-box}#exportPanel [hidden]{display:none!important}`;
document.head.append(exStyle);
$('dismissExport').onclick=()=>exportPanel.close();
$('exGit').href=uploadURL;
const gitLink=$('exGit').cloneNode(true);gitLink.id='exFooter';gitLink.textContent='Puja a GitHub ↗';$('send').after(gitLink);
let previousBlob;
$('send').onclick=()=>{
 $('exForm').hidden=$('exReady').hidden=true;
 $('exSources').replaceChildren();
 exportPanel.showModal();
 const message=t=>$('exState').textContent=t;
 if(document.querySelector('#pair .current small')?.textContent==='Prem la línia')return message('Prem la línia i desa la relació pendent abans d’exportar.');
 if(zoneIndex!==null)return message('Hi ha un contorn obert. A Edificis, prem «Desa el contorn» o «Cancel·la» abans d’exportar.');
 const keys=changed();
 if(!keys.length)return message('No hi ha canvis desats per exportar. Desa primer el contorn o la relació.');
 if(r.qid&&!/^Q[1-9]\d*$/.test(r.qid))return message('Revisa el QID de la fitxa.');
 if(keys.includes('zones')&&r.zones.some(z=>!base.zones.some(old=>eq(z,old))&&!cityGroups().flat().includes(z.name)))return message('Selecciona cada edifici modificat a la llista de la ciutat.');
 $('exName').value=draft.author||'';
 draft.evidence??={};
 for(const k of keys){
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=fields[k]+' · Font o justificació';
  input.placeholder='Indica la font o descriu l’indici';input.required=true;input.value=draft.evidence[k]||'';
  input.oninput=()=>{draft.evidence[k]=input.value;save('source-'+k);proof()};
  label.append(input);$('exSources').append(label)
 }
 $('exForm').hidden=false;
 message('Revisa els camps i indica una font per a cada canvi.');
 $('exForm').onsubmit=e=>{
  e.preventDefault();
  try{
   const author=$('exName').value.trim();
   if(!author)return message('Escriu un nom o pseudònim.');
   const changes=keys.map((key,i)=>({key,before:base[key],after:r[key],source:$('exSources').querySelectorAll('input')[i].value.trim()}));
   const missing=changes.find(c=>c.source.length<4);
   if(missing)return message('Calen almenys quatre caràcters a la font de «'+fields[missing.key]+'».');
   for(const c of changes)draft.evidence[c.key]=c.source;
   draft.author=author;save();
   const raw=JSON.stringify({format:'atles-1',id,code:r.code,image:r.image,author,date:new Date().toISOString(),changes},null,2);
   const link=$('exDownload');if(previousBlob)URL.revokeObjectURL(previousBlob);
   link.href=previousBlob=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
   link.download=id+'-'+Date.now()+'.json';
   $('exFilename').textContent=link.download;$('exRaw').value=raw;
   $('exForm').hidden=true;$('exReady').hidden=false;message('Fitxer preparat. Descarrega’l i puja’l quan vulguis.');
   let first=true;
   link.onclick=()=>{
    if(!first)return;first=false;
    message('Descàrrega sol·licitada. Si cal, pots tornar a descarregar el mateix fitxer.');
    link.textContent='Torna a descarregar';
    
    if(shared)lease('finish').then(()=>{edit=false;render()});
    info('Proposta preparada · Pendent de pujar a GitHub');
   };
   link.textContent='Descarrega el JSON';
   $('altSave').href='data:application/json;charset=utf-8,'+encodeURIComponent(raw);
   $('altSave').download=link.download;
   link.focus();
  }catch(err){message('Error en preparar la proposta · '+err.message)}
 };
};
$('importBtn').onclick=()=>$('file').click();$('file').onchange=async e=>{
 try{let p=JSON.parse(await e.target.files[0].text());if(p.id!==id||p.format!=='atles-1'||p.image!==base.image||p.code!==base.code)throw Error('Obre la fitxa de la mateixa digitalització.');
 let proposed=clone(r);for(let c of p.changes){let k=c.key;if(!Object.hasOwn(fields,k)||!eq(proposed[k],c.before)&&!eq(proposed[k],c.after))throw Error('Conflicte al camp '+k+'. Es conserva la versió local.');
 if(k==='genealogy'){if(!Array.isArray(c.after)||!c.after.every(x=>x&&/^\d{20}$/.test(x.peer)&&Object.hasOwn(modes,x.mode)&&levels.includes(x.level)&&typeof x.note==='string'))throw Error('Genealogia incorrecta')}else if(['zones','point','corners'].includes(k)){let pair=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite);if(!(k==='point'?c.after===null||pair(c.after):Array.isArray(c.after)&&(k==='zones'?c.after.every(z=>typeof z.name==='string'&&Array.isArray(z.points)&&z.points.every(pair)&&valid(z.points)):([0,4].includes(c.after.length)&&c.after.every(pair)))))throw Error('Geometria incorrecta')}else if(typeof c.after!=='string')throw Error('Valor incorrecte');proposed[k]=c.after}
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
const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const isMap=()=>/^(planol|mapa|plan\b|city plan|harbour plan|regional map|map\b)/.test(clean(r.kind));
let magnify=4;
function cityOfSheet(){
 const r=base;
 const explicit=r.depictedCity||r.municipality;
 if(explicit)return Object.keys(cities).find(c=>clean(c)===clean(explicit))||explicit;
 if(r.code.startsWith('308019'))return 'Barcelona';

 const title=clean(r.title),place=clean(r.place);
 if(/territorial|regional/.test(clean(r.kind)))return '';
 for(const s of [title,place]){
  const t=/\btarrag(on|o)|\btarraco/.test(s),b=/\bbarcelon|\bbarcino/.test(s);
  if(t&&b)return '';
  if(t)return 'Tarragona';if(b)return 'Barcelona';
 }
 return r.code.startsWith('308019')?'Barcelona':'';
}
const types=['Esglésies i capelles','Convents i monestirs','Edificis civils i palaus','Arquitectura militar','Cultura i espectacles','Comerç i infraestructures','Monuments i espais públics','Altres edificis'];
const cities={
 Barcelona:[[0,1,2,7,8,11,31],[3,4,5,6,9,10],[16,17,18,20,29,30],[21,22,27],[12,13],[14,15,19,26,28],[23,24,25]].map(group=>group.map(i=>DB.names[i]).filter(Boolean)),
 Tarragona:[['Catedral de Tarragona','Església de Sant Fructuós','Església de Sant Llorenç','Església de Sant Miquel del Pla'],['Convent de Sant Francesc de Tarragona','Convent de Sant Domènec de Tarragona'],['Palau Arquebisbal de Tarragona','Casa de la Ciutat de Tarragona','Casa Castellarnau'],['Muralles de Tarragona','Fortí de la Reina','Fortí de Sant Jordi','Torre de les Monges'],['Teatre Metropol','Teatre romà de Tarragona'],['Port de Tarragona','Aqüeducte de les Ferreres','Mercat Central de Tarragona'],['Amfiteatre de Tarragona','Circ romà de Tarragona','Fòrum de la Colònia de Tarragona']]
};
function cityGroups(){
 const city=cityOfSheet();
 const groups=Object.hasOwn(cities,city)?cities[city].map(g=>g.slice()):[];
 const known=new Set(groups.flat().map(clean));
 for(const z of base.zones||[]){
  if(city&&z.name&&(z.city===city||(!z.city&&city==='Barcelona'))&&!known.has(clean(z.name))){
   (groups[7]??=[]).push(z.name);known.add(clean(z.name));
  }
 }
 return groups;
}
function picker(){
 const input=$('building'),city=cityOfSheet(),groups=cityGroups();
 const label=input.parentElement,wrap=document.createElement('div');
 wrap.id='cityPicker';label.after(wrap);
 const saveButton=$('actions').querySelector('button');
 input.autocomplete='off';input.placeholder='Cerca i selecciona un edifici';
 input.setAttribute('aria-controls','branches');
 wrap.innerHTML='<small id="placeInfo"></small><div id="branches" hidden></div>';
 const list=$('branches'),hint=$('placeInfo');
 const values=groups.flat();
 const ready=()=>values.includes(input.value)&&draft.selection===input.value;
 function check(){
  saveButton.disabled=!ready();
  hint.textContent=!city?'No consta una ciutat única a la fitxa.':!values.length?'No hi ha cap llista per a '+city+'.':city+' · '+(ready()?'Edifici seleccionat':'Selecciona un resultat de la llista');
 }
 function close(){list.hidden=true;input.setAttribute('aria-expanded','false')}
 function show(term=''){
  list.replaceChildren();list.hidden=false;input.setAttribute('aria-expanded','true');
  const q=clean(term);
  groups.forEach((g,i)=>{
   const names=g.filter(v=>clean(v).includes(q)).sort((a,b)=>a.localeCompare(b,'ca'));
   if(!names.length)return;
   const branch=document.createElement('details'),head=document.createElement('summary');
   head.textContent=types[i]+' · '+names.length;branch.append(head);branch.open=!!q||names.includes(input.value);
   for(const value of names){
    const b=document.createElement('button');b.type='button';b.textContent=value;
    b.onclick=()=>{
     const known=base.zones.find(z=>z.name===value);
     input.value=draft.name=draft.selection=value;
     $('buildingQ').value=draft.qid=known?.qid||'';
     close();check();save();input.focus();close();document.dispatchEvent(new Event('atles-contour'));
     $('buildingQ').dispatchEvent(new Event('input',{bubbles:true}));
    };branch.append(b)
   }list.append(branch)
  });
  if(!list.children.length)list.textContent='Cap coincidència';
 }
 if(!values.length)input.disabled=true;
 input.onfocus=()=>show(ready()?'':input.value);
 input.onclick=()=>{if(list.hidden)show()};
 input.oninput=()=>{
  draft.name=input.value;draft.selection='';$('buildingQ').value=draft.qid='';
  save('zone-name');check();show(input.value);
 };
 input.onkeydown=e=>{
  if(e.key==='Escape')close();
  if(e.key==='ArrowDown'||e.key==='Enter'){
   e.preventDefault();if(list.hidden)show(input.value);
   const results=list.querySelectorAll('details[open] button');
   if(e.key==='Enter'&&results.length===1)results[0].click();
   else (results[0]||list.querySelector('summary'))?.focus();
  }
 };
 list.onkeydown=e=>{if(e.key==='Escape'){input.focus();close()}};
 $('zoneEditor').onfocusout=e=>{if(e.relatedTarget&&!wrap.contains(e.relatedTarget)&&e.relatedTarget!==input)close()};
 check();close();
}
const lens=document.createElement('canvas');lens.id='loupe';lens.width=lens.height=320;lens.hidden=true;lens.setAttribute('aria-hidden','true');document.body.append(lens);
const hideLens=()=>lens.hidden=true;
function loupe(e){
 if(!magnify||tab!==1||zoneIndex===null||!photo||!edit)return hideLens();
 showLoupe(e,photo.getElement())
}
function showLoupe(e,im){if(!magnify||!im?.naturalWidth)return hideLens();
 const rect=im.getBoundingClientRect(),x=e.clientX,y=e.clientY;
 if(x<rect.left||y<rect.top||x>rect.right||y>rect.bottom)return hideLens();
 const c=lens.getContext('2d'),z=2*magnify;
 c.fillStyle='#202120';c.fillRect(0,0,320,320);
 c.drawImage(im,160+(rect.left-x)*z,160+(rect.top-y)*z,rect.width*z,rect.height*z);
 c.beginPath();for(const a of [-1,1]){c.moveTo(160+6*a,160);c.lineTo(160+32*a,160);c.moveTo(160,160+6*a);c.lineTo(160,160+32*a)}
 c.lineWidth=6;c.strokeStyle='white';c.stroke();c.lineWidth=3;c.strokeStyle='#981619';c.stroke();
 lens.style.left=Math.max(3,Math.min(innerWidth-168,x-82))+'px';
 lens.style.top=(y>190?y-186:y+22)+'px';lens.hidden=false;
}
$('map').addEventListener('pointermove',loupe);
for(const ev of ['pointerleave','pointercancel','wheel'])$('map').addEventListener(ev,hideLens);
window.addEventListener('blur',hideLens);
const extra=document.createElement('style');extra.textContent=`
#branches summary{display:block;box-sizing:border-box;width:100%;padding:8px;background:#303330;color:#eee;border:1px solid #505450;border-radius:5px;font:13px system-ui;cursor:pointer}
#branches summary:before{content:'▸  '}#branches details[open]>summary:before{content:'▾  '}
#branches summary::-webkit-details-marker{display:none}
#branches{max-height:245px;overflow:auto;font-size:12px}
#branches summary{background:transparent;border:0;border-radius:0;border-bottom:1px solid #414441}
#branches button{display:block;width:100%;text-align:left;padding:6px 8px 6px 20px;white-space:normal;border:0;background:transparent}
#branches button:hover,#branches button:focus-visible{background:#484c48}
#loupe{position:fixed;width:160px;height:160px;border:2px solid white;border-radius:50%;pointer-events:none;z-index:99999;background:#222}
#loupe[hidden]{display:none!important}
`;document.head.append(extra);

const modes={from:'B → A · B inspira A',to:'A → B · A inspira B',similar:'A ↔ B · Afinitat visual',common:'A ↔ B · Possible model comú'};
const levels=['Possible','Probable','Documentada'];
let panes=[],catalogueRows,sessionNo=0;
function closeFamily(){
 sessionNo++;panes.forEach(m=>m.remove());panes=[];$('pair')?.remove();$('map').style.display='';
}
const familyCSS=document.createElement('style');
familyCSS.textContent=`
#pair{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;gap:2px;background:#414440;container-type:inline-size}
#pair.vertical{grid-template-columns:1fr;grid-template-rows:1fr 1fr}
#pair section{display:flex;flex-direction:column;min-width:0;min-height:0;background:#1b1d1b}
#pair .scan{flex:1;min-height:0;background:#111312}
#pair header{display:block;height:auto;padding:8px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px}
#pair .row{padding:5px;flex-wrap:wrap}
#pair button,#family button{font-size:12px;padding:6px}
#pair button.on{border-color:#e2ae76;color:#ffd79e}
#family select{width:100%;color:inherit;background:#303330;border:1px solid #505450;padding:8px;border-radius:4px}
#family .results{overflow:auto;max-height:155px}
#family .results button,#family .edge{display:block;width:100%;white-space:normal;text-align:left;overflow-wrap:anywhere;margin:4px 0}
#family .edge{padding:9px;border:1px solid #494d49;border-radius:5px;font-size:12px}
#family .edge a{display:block;color:#ebc59a}
#family small{display:block;margin:6px 0;color:#bbc2bb}
#family #warn{color:#fac689}
#tabs{overflow:auto;max-height:100%}
#pair{display:block;background-color:#191c1c;background-image:radial-gradient(#373b3b 1px,transparent 1px);background-size:18px 18px}
#pair>section{position:absolute;inset:0;transition:none;background:transparent}
#pair.linked>section{right:clamp(126px,25%,210px)}
#pair .scan{background:transparent}
#pair header{background:#212424}
#wires{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4}
#wires .wire{pointer-events:stroke;cursor:pointer}
#wires .wire:hover{stroke:#ffda993f}
#nodes{position:absolute;right:0;top:0;bottom:0;width:clamp(114px,22%,190px);overflow:auto;padding:12px 6px;z-index:5;display:flex;flex-direction:column;gap:14px;box-sizing:border-box}
#pair #nodes button,#pair .freeNode{width:100%;flex:none;text-align:left;background:#242929;border:1px solid #548981;white-space:normal;padding:6px;border-radius:7px}
#pair #nodes button.current{border-color:#ffd49c}
#nodes img,.freeNode img{width:100%;height:85px;object-fit:contain;background:#161818}
#nodes span,.freeNode span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#nodes small,.freeNode small{color:#91d7ce;display:block;margin-top:4px}
#nodes button,.freeNode{position:relative;z-index:6}
#nodes button b,.freeNode b{position:absolute;right:4px;top:4px;background:#202525;color:#eee;cursor:grab;padding:2px 6px;font-size:18px;border-radius:4px;touch-action:none}
#pair .freeNode.current{border-color:#ffd49c}
.scan{isolation:isolate}
.scan .gpoint,.scan .gmid{border-radius:50%;background:#fff;border:2px solid #31291e;box-sizing:border-box;cursor:grab}
.scan .gmid{background:#ffbd72;cursor:copy}
#finder{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:2000;display:flex;flex-direction:column;}
#finder[hidden]{display:none}
#finder{width:min(375px,96%);max-height:75%;overflow:auto;padding:10px;box-sizing:border-box;border:1px solid #737975;border-radius:9px;background:#282c2b}
#finder label{margin:0;padding:0;font-size:12px}#finder>button{position:absolute;right:6px;top:3px;border:none;background:none}
#finder .results{max-height:190px;overflow:auto}
#finder .results button{display:flex;width:100%;gap:9px;align-items:center;text-align:left;white-space:normal;background:none;border:0;border-top:1px solid #404544}
#finder .results button:hover{background:#414846}
#finder img{width:74px;height:52px;object-fit:contain;flex:none}
#edgeEditor section header{display:none}#edgeEditor .scan{height:205px;background:#151716}
#edgeEditor .row{flex-wrap:wrap}#edgeEditor .on{color:#ffcf97}
#family hr{margin:10px 0}
#pair [hidden],#family [hidden]{display:none!important}
#exFooter{color:#d0dedb;font-size:12px;text-decoration:underline;text-underline-offset:3px}

`;
document.head.append(familyCSS);
async function family(){
 const serial=sessionNo;
 $('map').style.display='none';
 const pair=document.createElement('div');pair.id='pair';$('view').append(pair);
 button('tools','Nou fragment',()=>$('barA').children[1].click());
 $('form').innerHTML='<div id="family"><b>Nodes de genealogia</b><label>B · Cerca una altra estampa<input id="lookup" type="search" placeholder="Títol, any, institució o codi"></label><div class="results" id="hits"></div><small id="chosen">Carregant el catàleg…</small><label>Relació<select id="direction"></select></label><label>Certesa<select id="certainty"></select></label><label>Indici visual o referència<textarea id="basis" rows="3" placeholder="Ex. Mateixa successió de torres i lletres de la llegenda"></textarea></label><small id="warn" role="status"></small><div id="commitEdge"></div><hr><div id="edges"></div></div>';
 for(const [v,t] of Object.entries(modes))$('direction').add(new Option(t,v));$('direction').value='similar';
 levels.forEach(v=>$('certainty').add(new Option(v,v)));
 let A={code:r.code,title:r.title,year:r.year,image:r.image,size:r.size},B,rows=[],editID;
 const zoom=button('tools','Lupa · '+(magnify?magnify+'×':'No'),()=>{magnify=({0:2,2:4,4:8,8:0})[magnify];hideLens();zoom.textContent='Lupa · '+(magnify?magnify+'×':'No')});
 function vertices(v){
  if(Array.isArray(v[0]))return v;
  const [x,y,w,h]=v;return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
 }
 function side(letter){
  const section=document.createElement('section');pair.append(section);
  section.innerHTML='<header></header><div class="scan"></div><div class="row" id="bar'+letter+'"></div>';
  const head=section.firstChild,area=section.children[1],bar='bar'+letter;
  const m=L.map(area,{crs:L.CRS.Simple,minZoom:-8,maxZoom:6,zoomSnap:.1,attributionControl:false,doubleClickZoom:false});panes.push(m);
  let record,bounds,first,box,region=null,drawing=false,loaded=false;
  const fit=()=>{if(bounds)m.fitBounds(bounds,{padding:[6,6],animate:false})};
  const whole=button(bar,'Full sencer',()=>set(null)),part=button(bar,'Fragment',()=>{set(null);drawing=true;part.classList.add('on');whole.classList.remove('on');area.style.cursor='crosshair';$('warn').textContent=letter+' · Marca dues cantonades oposades.'});
  button(bar,'Enquadra',fit);
  function paint(a,b){box?.remove();box=L.rectangle([[-a[1],a[0]],[-b[1],b[0]]],{interactive:false,color:letter==='A'?'#ffb15c':'#72deda',weight:2,fillOpacity:.12}).addTo(m)}
  const handles=L.layerGroup().addTo(m);
  const inspect=e=>showLoupe(e,area.querySelector('img.leaflet-image-layer'));
  area.addEventListener('pointermove',e=>{if(edit&&(drawing||region))inspect(e)});
  for(const ev of ['pointerleave','pointercancel','wheel','pointerup'])area.addEventListener(ev,hideLens);
  function set(v){
   hideLens();handles.clearLayers();handles.addTo(m);
   first=null;drawing=false;area.style.cursor='';region=v;box?.remove();box=null;
   whole.classList.toggle('on',!v);part.classList.toggle('on',!!v);
   part.textContent=v?'Fragment · '+v[2]+' × '+v[3]:'Fragment';
   if(!v)return;
   const pts=clone(vertices(v)),color=letter==='A'?'#ffb15c':'#72deda';
   if(Array.isArray(v[0]))part.textContent='Fragment · '+pts.length+' punts';
   box=L.polygon(pts.map(ll),{interactive:false,color,weight:2,fillOpacity:.12}).addTo(m);
   if(!edit)return;
   function update(next){
    const good=next.length>=3&&next.length<=512&&valid(next)&&new Set(next.map(String)).size===next.length;
    $('warn').textContent=good?'':'Contorn invàlid. Evita els creuaments i els punts repetits.';
    set(good?next:region);drawGraph()
   }
   function mark(p,mid){
    const size=mid?10:14;
    return L.marker(ll(p),{draggable:!mid,autoPan:false,zIndexOffset:mid?0:500,
     title:mid?'Afegeix un punt':'Arrossega per moure · Doble clic per eliminar',
     icon:L.divIcon({className:mid?'gmid':'gpoint',iconSize:[size,size]})}).addTo(handles)
   }
   pts.forEach((p,i)=>{
    const q=pts[(i+1)%pts.length],mid=p.map((n,k)=>Math.round((n+q[k])/2));
    mark(mid,true).on('click',()=>{const a=pts.slice();a.splice(i+1,0,mid);update(a)});
    const pin=mark(p,false);
    pin.on('dblclick',()=>update(pts.filter((_,j)=>i!==j)));
    pin.on('drag',()=>{
     const latlng=pin.getLatLng(),pos=m.latLngToContainerPoint(latlng),r=area.getBoundingClientRect();
     inspect({clientX:r.left+pos.x,clientY:r.top+pos.y});
     pts[i]=point({latlng});box.setLatLngs(pts.map(ll))
    });
    pin.on('dragend',()=>update(pts))
   })
  }
  function point(e){return [Math.round(e.latlng.lng),Math.round(-e.latlng.lat)].map((v,i)=>Math.max(0,Math.min(v,record.size[i])))}
  m.on('mousemove',e=>{if(first)paint(first,point(e))});
  m.on('click',e=>{
   if(!drawing||!loaded)return;
   const p=point(e);
   if(!first){first=p;$('warn').textContent='Marca la cantonada oposada.';return}
   const w=Math.abs(first[0]-p[0]),h=Math.abs(first[1]-p[1]);if(!w||!h)return;
   set([Math.min(first[0],p[0]),Math.min(first[1],p[1]),w,h]);$('warn').textContent='';if(letter==='A'){if(!B)finder();else drawGraph()}
  });
  const ro=new ResizeObserver(()=>m.invalidateSize());ro.observe(area);m.on('unload',()=>ro.disconnect());
  return {drag(a,b,end){
   const rect=area.getBoundingClientRect(),convert=([x,y])=>point({latlng:m.containerPointToLatLng([x-rect.left,y-rect.top])});
   const [x,y]=convert(a),[u,v]=convert(b);
   if(!end){paint([x,y],[u,v]);return}
   if(x!==u&&y!==v){set([Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)]);$('warn').textContent='';if(!B)finder();else drawGraph()}
  },load(d,v=null){
   m.eachLayer(l=>l.remove());record=d;loaded=false;bounds=null;set(null);part.disabled=true;
   head.title=head.textContent=letter+' · '+(d?[d.year,d.title].filter(Boolean).join(' · '):'Tria una estampa a l’inspector');
   if(!d?.image||!d.size){if(d)head.textContent+=' · Sense imatge';return}
   const [w,h]=d.size;bounds=[[-h,0],[0,w]];fit();
   L.imageOverlay(d.image,bounds).on('load',()=>{if(record===d){loaded=true;part.disabled=false}}).on('error',()=>{if(record===d)head.textContent+=' · Imatge no disponible'}).addTo(m);
   set(v);
  },get region(){return region},get pending(){return drawing}};
 }
 const left=side('A'),right=side('B');left.load(A);right.load(null);
 const svgNS='http://www.w3.org/2000/svg';
 const wires=document.createElementNS(svgNS,'svg');wires.id='wires';
 const rail=document.createElement('div');rail.id='nodes';
 const pop=document.createElement('div');pop.id='finder';pop.hidden=true;
 pop.append($('lookup').parentElement,$('hits'));
 pair.append(wires,rail,pop);
 const mapA=panes[0],area=pair.querySelector('.scan');if(!mapA._loaded)mapA.setView([0,0],0);
 const editor=document.createElement('div');editor.id='edgeEditor';
 const peer=$('barB').parentElement;
 $('family').insertBefore(editor,$('chosen'));
 editor.append($('chosen'),peer,$('direction').parentElement,$('certainty').parentElement,$('basis').parentElement,$('commitEdge'));
 editor.hidden=true;
 const guide=document.createElement('p');guide.textContent='Tria un fragment de la làmina o el full sencer. Cerca una estampa i prem la línia per concretar la relació.';
 editor.before(guide);
 const reveal=()=>{
  editor.hidden=false;guide.hidden=true;$('workspace').classList.remove('hide-right');$('inspector').scrollTop=0;
  requestAnimationFrame(()=>{panes[1]?.invalidateSize();$('barB').lastChild.click()});
 };
 function preview(b,d){
  const pic=document.createElement('img');pic.alt='';pic.loading='lazy';pic.referrerPolicy='no-referrer';
  const image=d?.image;
  if(image&&/^https?:/.test(image)){
   pic.onerror=()=>{if(pic.src!==image)pic.src=image;else pic.remove()};
   pic.src=image.replace(/\/full\/[^/]+\/0\/default.jpg$/,'/full/300,/0/default.jpg');b.prepend(pic)
  }
 }
 function loc(rect){
  const a=area.getBoundingClientRect(),p=pair.getBoundingClientRect();
  if(!A.size)return [a.width/2,a.height/2,0,0];
  if(Array.isArray(rect?.[0])){
   const xs=rect.map(p=>p[0]),ys=rect.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
   rect=[x,y,Math.max(...xs)-x,Math.max(...ys)-y]
  }
  const [x,y,w,h]=rect||[0,0,...A.size],pt=mapA.latLngToContainerPoint([-y,x]),s=mapA.getZoomScale(mapA.getZoom(),0);
  return [pt.x+a.left-p.left,pt.y+a.top-p.top,w*s,h*s]
 }
 function finder(){
  if(!edit)return;
  if(B){if(!editID&&$('basis').value&&!confirm('Descarta la relació pendent?'))return;
   editID=null;B=null;right.load(null);$('basis').value='';$('direction').value='similar';$('certainty').value='Possible';add.disabled=false;add.textContent='Desa la relació';editor.hidden=true;guide.hidden=false;graph()}
  pop.hidden=false;$('lookup').value='';$('hits').replaceChildren();drawGraph();$('lookup').focus({preventScroll:true})
 }
 let links=[];
 const positions=new Map();
 function movable(btn,key){
  const grip=document.createElement('b');grip.textContent='⠿';grip.title='Arrossega el node';btn.prepend(grip);
  const place=([x,y])=>{
   btn.style.position='absolute';btn.style.width=Math.min(170,pair.clientWidth*.28)+'px';
   btn.style.left=Math.max(6,Math.min(x,pair.clientWidth-btn.offsetWidth-8))+'px';
   btn.style.top=Math.max(6,Math.min(y,pair.clientHeight-btn.offsetHeight-8))+'px';
  };
  function detach(){if(btn.parentNode===rail){btn.classList.add('freeNode');pair.append(btn)}}
  if(positions.has(key)){detach();place(positions.get(key))}
  let start;
  grip.onpointerdown=e=>{
   e.stopPropagation();e.preventDefault();const rect=btn.getBoundingClientRect();
   start=[e.clientX-rect.left,e.clientY-rect.top];detach();const p=pair.getBoundingClientRect();place([rect.left-p.left,rect.top-p.top]);grip.setPointerCapture(e.pointerId)
  };
  grip.onpointermove=e=>{
   if(!start)return;const p=pair.getBoundingClientRect(),pos=[e.clientX-start[0]-p.left,e.clientY-start[1]-p.top];positions.set(key,pos);place(pos);drawGraph()
  };
  grip.onpointerup=grip.onpointercancel=()=>start=null;
  grip.onclick=e=>e.stopPropagation()
 }
 button('tools','Ordena nodes',()=>{positions.clear();graph()});
 function graph(){
  pair.querySelectorAll('.freeNode').forEach(el=>el.remove());rail.replaceChildren();links=[];
  const all=[...$('edges').querySelectorAll('.edge')];
  if(B&&!editID)all.unshift(null);
  for(const div of all){
   const d=div?rows.find(t=>t.code===div.dataset.peer):B;
   if(!d)continue;
   const rect=div?JSON.parse(div.dataset.rect):left.region;
   const active=div?div.dataset.uid===editID:true;
   const btn=button('nodes','',()=>{if(div){div.querySelector('button')?.click()}else reveal()});
   btn.classList.toggle('current',active);
   const title=document.createElement('span');title.textContent=(d.year||'s/d')+' · '+d.title;btn.title=title.textContent;
   btn.append(title);preview(btn,d);
   const cap=document.createElement('small');cap.textContent=div?modes[div.dataset.mode]:'Prem la línia';btn.append(cap);
   movable(btn,div?.dataset.uid||"pending");
   links.push({btn,rect,active,mode:div?.dataset.mode||'pending'});
  }
  pair.classList.toggle('linked',!!links.length);
  requestAnimationFrame(()=>{if(serial===sessionNo){mapA.invalidateSize();drawGraph()}})
 }
 function drawGraph(){
  if(serial!==sessionNo||!area.isConnected)return;
  const p=pair.getBoundingClientRect();
  wires.replaceChildren();
  const make=(tag,props)=>{const e=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(props))e.setAttribute(k,v);wires.append(e);return e};
  for(const {btn,rect:saved,active,mode} of links){
   const rect=active?left.region:saved;
   const b=btn.getBoundingClientRect(),u=(b.left-p.left<loc(rect)[0]?b.right:b.left)-p.left,v=b.top-p.top+b.height/2;
   if(v<0||v>p.height)continue;
   const [x,y,w,h]=loc(rect),a=Math.max(8,Math.min(p.width-8,u<x+w/2?x:x+w)),c=Math.max(38,Math.min(p.height-46,y+h/2));
   const color=active?'#ffd49c':'#76c7bd';
   if(rect&&!active)make('polygon',{points:vertices(rect).map(([x,y])=>loc([x,y,0,0]).slice(0,2).join(',')).join(' '),fill:color,'fill-opacity':.09,stroke:color,'stroke-width':1.7});
   const mid=(a+u)/2,d='M'+a+','+c+' C'+mid+','+c+' '+mid+','+v+' '+u+','+v;
   make('path',{d,fill:'none',stroke:'#101414','stroke-width':5,opacity:.65});
   make('path',{d,fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':mode==='pending'?'6 4':'none'});
   make('circle',{cx:a,cy:c,r:4,fill:color});
   if(['from','to'].includes(mode)){
    const [X,Y,S]=mode==='to'?[u,v,1]:[a,c,-1];
    make('path',{d:'M'+X+' '+Y+'l'+(-10*S)+' -6v12z',fill:color})
   }
   const hit=make('path',{d,fill:'none',stroke:'transparent','stroke-width':20,class:'wire'});
   hit.onclick=()=>btn.click();
  }

 }
 mapA.on('move zoom resize',drawGraph);rail.onscroll=drawGraph;
 const watch=new ResizeObserver(drawGraph);watch.observe(pop);mapA.on('unload',()=>watch.disconnect());
 button('tools','Cerca una estampa',finder);
 $('barA').firstChild.addEventListener('click',()=>{if(!B)finder();else drawGraph()});
 $('barA').children[1].addEventListener('click',()=>{pop.hidden=true});
 pop.onkeydown=e=>{if(e.key==='Escape')pop.hidden=true};
 const dismiss=document.createElement('button');dismiss.textContent='×';dismiss.setAttribute('aria-label','Tanca la cerca');dismiss.onclick=()=>pop.hidden=true;pop.append(dismiss);
 // Drag a rectangle, or mark two corners with separate clicks.
 let drag;
 area.addEventListener('pointerdown',e=>{
  if(e.button||!left.pending||e.target.closest('.leaflet-control'))return;
  drag=[e.clientX,e.clientY];mapA.dragging.disable();area.setPointerCapture(e.pointerId);
 },true);
 area.addEventListener('pointermove',e=>{
  if(!drag||Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5)return;
  left.drag(drag,[e.clientX,e.clientY],false)
 });
 area.addEventListener('pointerup',e=>{
  if(!drag)return;
  const start=drag;drag=null;mapA.dragging.enable();
  if(Math.hypot(e.clientX-start[0],e.clientY-start[1])>=5)left.drag(start,[e.clientX,e.clientY],true)
 });
 area.addEventListener('pointercancel',()=>{drag=null;mapA.dragging.enable()});

 function choose(d,v=null){
  pop.hidden=true;
  B=d;right.load(d,v);$('hits').replaceChildren();$('lookup').value='';$('chosen').textContent='B · '+d.title+' · '+d.code;
 }
 function list(){
  const host=$('edges');host.replaceChildren();
  const local=r.genealogy||[];
  const incoming=rows.flatMap(d=>(d.genealogy||[]).filter(e=>e.peer===r.code).map(e=>({...e,peer:d.code,incoming:true})));
  host.textContent='Relacions · '+(local.length+incoming.length);
  for(const e of [...local,...incoming]){
   const d=rows.find(x=>x.code===e.peer),div=document.createElement('div');div.className='edge';host.append(div);
   const mode=e.incoming?({to:'from',from:'to'}[e.mode]||e.mode):e.mode;
   Object.assign(div.dataset,{peer:e.peer,uid:e.id,mode,rect:JSON.stringify((e.incoming?e.other:e.here)||null)});
   const a=document.createElement('a');a.href=new URL('#'+e.peer,catalogue);a.target='_blank';a.rel='noopener';a.textContent='B · '+(d?.title||e.peer)+' ↗';
   div.append(a,document.createTextNode(modes[mode]+' · '+e.level+' · '+e.note));
   const act=(txt,fn)=>{const b=document.createElement('button');b.textContent=txt;b.onclick=fn;div.append(b)};
   if(d)act(e.incoming?'Compara':'Revisa',()=>{
    left.load(A,e.incoming?e.other:e.here);choose(d,e.incoming?e.here:e.other);
    $('direction').value=mode;$('certainty').value=e.level;$('basis').value=e.note;editID=e.id;reveal();graph();
    add.disabled=e.incoming||!edit;add.textContent=e.incoming?'Edita des de la fitxa B':'Actualitza la relació';$('inspector').scrollTop=0;
   });
   if(!e.incoming&&edit)act('Elimina',()=>{if(confirm('Elimina aquesta relació?')){r.genealogy=local.filter(v=>v.id!==e.id);persist('Eliminació · '+e.note)}});
  }
  graph();
 }
 function reset(){editor.hidden=true;guide.hidden=false;pop.hidden=true;editID=null;B=null;left.load(A);right.load(null);$('chosen').textContent='Tria una estampa.';$('basis').value='';$('direction').value='similar';$('certainty').value=levels[0];add.disabled=!edit;add.textContent='Desa la relació';$('warn').textContent='';$('lookup').value='';$('hits').replaceChildren()}
 function persist(reason){draft.evidence.genealogy=reason;save();proof();reset();list()}
 const add=button('commitEdge','Desa la relació',()=>{
  const warn=t=>$('warn').textContent=t;
  if(!B||left.pending||right.pending)return warn('Tria B i completa els dos àmbits.');
  const mode=$('direction').value,note=$('basis').value.trim(),level=$('certainty').value;
  if(note.length<4)return warn('Descriu els indicis que justifiquen la relació.');
  const edge={id:editID||crypto.randomUUID(),peer:B.code,here:left.region,other:right.region,peerImage:B.image||null,peerSize:B.size||null,mode,note,level};
  const rest=(r.genealogy||[]).filter(v=>v.id!==editID);
  if(rest.some(v=>v.peer===edge.peer&&eq(v.here,edge.here)&&eq(v.other,edge.other)))return warn('Ja existeix aquesta relació. Prem Revisa.');
  if((mode==='from'&&+B.year>+A.year||mode==='to'&&+A.year>+B.year)&&+A.year&&+B.year&&!confirm('El model sembla posterior. Vols mantenir la direcció?'))return;
  if(!editID&&positions.has('pending'))positions.set(edge.id,positions.get('pending'));positions.delete('pending');
  r.genealogy=[...rest,edge];persist(note);
 },'primary');add.disabled=!edit;
 button('commitEdge','Nova relació',()=>{reset();graph()});$('direction').onchange=drawGraph;
 list();
 try{
  const res=await fetch(new URL('iiif/catalogue.json',catalogue),{cache:'no-cache'});if(!res.ok)throw Error();
  const db=await res.json();if(serial!==sessionNo)return;
  rows=db.records.filter(d=>d.code!==A.code).map(d=>({...d,image:d.canvas?.image,size:d.canvas?[d.canvas.width,d.canvas.height]:null,search:clean([d.title,d.year,d.provider,d.code,d.id,d.typeCa].join(' '))}));
  $('chosen').textContent=rows.length+' estampes disponibles';list();
  const search=()=>{
   const q=clean($('lookup').value).replace(/(\d)\.(?=\d)/g,'$1').trim();$('hits').replaceChildren();if(!q)return;
   const hits=rows.filter(d=>q.split(/\s+/).every(t=>d.search.includes(t)));
   for(const d of hits.slice(0,50)){
    const btn=button('hits',[d.year,d.title,d.code].filter(Boolean).join(' · '),()=>{choose(d);graph();guide.textContent='Prem la línia discontínua per definir la relació i desar-la.';rail.scrollTop=0;});
    preview(btn,d)
   }
   if(!hits.length)$('hits').textContent='Cap resultat';
   if(hits.length>50)$('chosen').textContent='Primers 50 resultats. Afina la cerca.';
  };$('lookup').oninput=search;search();
 }catch{if(serial===sessionNo)$('chosen').textContent='No s’ha pogut carregar el catàleg. Torna a obrir Genealogia.'}
}

start();
