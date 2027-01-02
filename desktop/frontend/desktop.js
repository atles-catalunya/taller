/* Only desktop-specific UI and native commands. Core editing stays in the published app. */
(() => {
 const api=globalThis.__TAURI__, mac=!!api?.core?.invoke, $d=id=>document.getElementById(id);
 const create=(tag,attrs={},text='')=>{const d=document.createElement(tag);for(const [key,value] of Object.entries(attrs)){if(key==='class')d.className=value;else d.setAttribute(key,value)}d.textContent=text;return d};
 const header=document.querySelector('header'), doc=$d('docname'), landing=$d('landing');
 if(!header||!landing||!doc)return;
 if(!mac)document.documentElement.classList.add('desktop-preview');
 const brand=header.querySelector('.row');brand.classList.add('mac-brand');
 const openBtn=create('button',{id:'desktopOpen',type:'button',title:'Obre una fitxa (⌘O)','aria-label':'Obre una fitxa'},'Obre');
 doc.after(openBtn);
 doc.setAttribute('data-tauri-drag-region','');
 header.querySelector('.grow')?.setAttribute('data-tauri-drag-region','');
 const title=()=>doc.textContent.trim()||'Taller';
 const nativeWindow=api?.window?.getCurrentWindow?.();
 const updateTitle=()=>nativeWindow?.setTitle(title()==='Taller'?'Taller':title()+' — Taller').catch(()=>{});
 new MutationObserver(updateTitle).observe(doc,{childList:true,characterData:true,subtree:true});updateTitle();
 for(const [id,t] of [['undo','Desfés (⌘Z)'],['redo','Refés (⇧⌘Z)']])$d(id).title=t;
 // Landing state: direct access to any published record, with no browser handoff required.
 const originalHeading=landing.querySelector('h2'), originalP=landing.querySelector('p'), back=$d('landingBack');
 const badge=create('div',{class:'mac-landing-icon','aria-hidden':'true'});for(let i=0;i<4;i++)badge.append(create('i'));
 landing.prepend(badge);
 const landingOpen=create('button',{id:'desktopLandingOpen',class:'primary',type:'button'},'Obre una fitxa…');
 back.before(landingOpen);
 const recent=create('section',{id:'desktopRecent','aria-label':'Fitxes recents'});
 landing.append(recent);
 if(originalHeading.textContent==='Obre una fitxa del catàleg'){
  originalHeading.textContent='Taller';
  originalP.textContent='Obre una obra del catàleg per editar-la.';
 }
 const recentKey='atles-mac-recent-v1';
 const readRecent=()=>{try{return JSON.parse(localStorage.getItem(recentKey)||'[]').filter(x=>/^\d{20}$/.test(x.code)).slice(0,6)}catch{return []}};
 function remember(record){
  try{localStorage.setItem(recentKey,JSON.stringify([{code:record.code,title:record.title,year:record.year},...readRecent().filter(x=>x.code!==record.code)].slice(0,6)))}catch{}
  refreshRecent();
 }
 function refreshRecent(){
  recent.replaceChildren();
  const list=readRecent();if(!list.length)return;
  recent.append(create('h3',{},'Recents'));
  for(const record of list){
   const b=create('button',{type:'button',class:'recent-record'});
   b.append(create('span',{},record.title),create('small',{},String(record.year||record.code)));b.onclick=()=>openSheet(record.code);recent.append(b);
  }
 }
 refreshRecent();
 const dialog=create('dialog',{id:'desktopPicker','aria-labelledby':'desktopPickerTitle'});
 const form=create('form',{id:'desktopPickerForm'});
 const head=create('div',{class:'mac-picker-head'}), heading=create('h2',{id:'desktopPickerTitle'},'Obre una fitxa');
 const close=create('button',{type:'button',class:'mac-picker-close','aria-label':'Tanca'},'×');head.append(heading,close);
 const input=create('input',{id:'desktopQuery',type:'search',placeholder:'Títol, codi Atles o enllaç…',autocomplete:'off','aria-label':'Cerca al catàleg'});
 const status=create('p',{id:'desktopPickerStatus',role:'status','aria-live':'polite'},'');
 const list=create('div',{id:'desktopResults',role:'list','aria-label':'Resultats del catàleg'});
 const foot=create('div',{class:'mac-picker-foot'}), cancel=create('button',{type:'button'},'Cancel·la'), submit=create('button',{type:'submit',class:'primary'},'Obre');
 submit.disabled=true;foot.append(cancel,submit);
 form.append(head,input,status,list,foot);dialog.append(form);document.body.append(dialog);
 let rows=[],loadPromise=null,selected=null,working=false;
 const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function parseCode(value) {
  const raw=String(value).trim(),compact=raw.replace(/[.\s]/g,'');
  if(/^\d{20}$/.test(compact))return compact;
  try{
   const u=new URL(raw);
   if(!['atles.es','www.atles.es','taller.atles.es'].includes(u.hostname)||!/^https?:$/.test(u.protocol))return null;
   const code=u.searchParams.get('record')||u.pathname.match(/\/exemplar\/(\d{20})(?:\/|$)/)?.[1]||u.hash.slice(1);
   return /^\d{20}$/.test(code)?code:null;
  }catch{return null}
 }
 async function loadIndex(){
  if(rows.length)return rows;
  if(!loadPromise)loadPromise=(async()=>{
   const res=await fetch(new URL('iiif/catalogue.json',catalogue),{cache:'no-cache'});
   if(!res.ok)throw Error('HTTP '+res.status);
   const data=await res.json();
   if(!Array.isArray(data.records))throw Error('Catàleg no vàlid');
   return rows=data.records.filter(d=>/^\d{20}$/.test(d.code)).map(d=>({...d,needle:norm([d.title,d.year,d.author,d.provider,d.code,d.typeCa].join(' '))}));
  })().catch(e=>{loadPromise=null;throw e});
  return loadPromise;
 }
 function showPicker(){
  if(working||dialog.open)return;
  if(typeof exportPanel!=='undefined'&&exportPanel.open){alert('Tanca la finestra d’exportació abans d’obrir una altra fitxa.');return}
  dialog.showModal();input.value='';selected=null;renderResults();input.focus();
  if(!rows.length){status.textContent='Carregant el catàleg…';loadIndex().then(()=>{if(dialog.open&&!working)renderResults()}).catch(()=>{if(dialog.open&&!working){status.textContent='No s’ha pogut carregar el catàleg. Encara pots introduir un codi o enllaç.';renderResults(true)}})}
 }
 function renderResults(failed=false){
  selected=null;list.replaceChildren();const q=input.value.trim(),code=parseCode(q);
  if(code){selected=code;status.textContent='Codi de fitxa vàlid';submit.disabled=false;return}
  submit.disabled=true;
  const tokens=norm(q).split(/\s+/).filter(Boolean);
  const matched=q?rows.filter(d=>tokens.every(t=>d.needle.includes(t))):[];
  let show=q?matched.slice(0,35):readRecent();
  if(!failed)status.textContent=!q?'Cerca una obra del catàleg o enganxa-hi el seu enllaç.':rows.length?matched.length+' resultats'+(matched.length>35?' · primers 35':''):'Carregant el catàleg…';
  for(const d of show){
   const row=create('button',{type:'button',class:'mac-result','aria-selected':'false'});
   row.append(create('strong',{},d.title||d.code),create('small',{},[d.year,d.typeCa,d.code].filter(Boolean).join(' · ')));
   row.onclick=()=>{list.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected','false'));row.setAttribute('aria-selected','true');selected=d.code;submit.disabled=false};
   row.ondblclick=()=>openSheet(d.code);
   list.append(row);
  }
 }
 async function openSheet(code){
  if(working||!/^\d{20}$/.test(code))return;
  if(typeof exportPanel!=='undefined'&&exportPanel.open)return;
  if(typeof pendingGeo!=='undefined'&&pendingGeo&&!confirm('Vols sortir sense desar la previsualització?'))return;
  if(!dialog.open)dialog.showModal();
  working=true;input.disabled=true;status.textContent='Obrint la fitxa…';submit.disabled=true;close.disabled=true;cancel.disabled=true;list.inert=true;
  try{
   const response=await fetch(new URL('data/taller/'+code+'.json',catalogue),{cache:'no-cache'});
   if(!response.ok)throw Error('No es pot obtenir la fitxa ('+response.status+').');
   const payload=await response.json();
   if(!payload.id||payload.record?.code!==code)throw Error('La fitxa no correspon al codi sol·licitat.');
   data[payload.id]=payload.record;await openRecord(payload.id,true);remember(payload.record);
   const url=new URL(location.href);url.searchParams.set('record',code);try{history.replaceState(null,'',url.href)}catch{}
   dialog.close();
  }catch(e){status.textContent=e.message||String(e);submit.disabled=!selected}
  finally{working=false;input.disabled=false;close.disabled=false;cancel.disabled=false;list.inert=false;submit.disabled=!selected}
 }
 input.oninput=()=>renderResults();
 form.onsubmit=e=>{e.preventDefault();if(selected)void openSheet(selected)};
 close.onclick=cancel.onclick=()=>{if(!working)dialog.close()};
 dialog.addEventListener('cancel',e=>{if(working)e.preventDefault()});
 openBtn.onclick=landingOpen.onclick=showPicker;
 // Capture native menu events; the same actions remain available through the original web toolbar.
 const click=id=>{const b=$d(id);if(b&&!b.disabled&&!b.hidden)b.click()};
 const menu=id=>{
  switch(id){
   case 'open-record':showPicker();break;
   case 'catalogue':{const a=$d('workspace').hidden?back:$d('back');a.click();break}
   case 'save':{
    if($d('workspace').hidden||dialog.open||exportPanel.open||!edit)break;
    const contour=$d('contourSave');
    if(contour&&!contour.disabled&&contour.getClientRects().length)contour.click();
    else save('',false);
    break;
   }
   case 'import':if(!$d('workspace').hidden)click('importBtn');break;
   case 'export':if(!$d('workspace').hidden)click('send');break;
   case 'undo':if(!dialog.open)click('undo');break;
   case 'redo':if(!dialog.open)click('redo');break;
   case 'inspector':if(!$d('workspace').hidden)click('rightToggle');break;
   case 'fit':if(!$d('workspace').hidden)[...$d('tools').querySelectorAll('button')].find(b=>b.textContent==='Enquadra')?.click();break;
  }
 };
 api?.event?.listen('desktop-menu',e=>menu(e.payload)).catch(e=>console.warn('Menu',e));
 // Browser preview shortcuts for the desktop layer; native menu owns them in the actual app.
 if(!mac)document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='o'){e.preventDefault();showPicker()}
 });
 // Record opened by the website code (e.g. a development URL) should also appear in Recents.
 new MutationObserver(()=>{if(!$d('workspace').hidden&&typeof r!=='undefined'&&r?.code)remember(r)})
  .observe($d('workspace'),{attributes:true,attributeFilter:['hidden']});
})();
