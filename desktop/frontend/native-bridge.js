/* The web application stays unmodified. This bridge is loaded only in the desktop bundle. */
(() => {
 const api=globalThis.__TAURI__;
 if(!api?.core?.invoke)return;
 const invoke=api.core.invoke, nativeFetch=globalThis.fetch.bind(globalThis);
 function allowedCatalogue(url) {
  return url.protocol==='https:' && url.hostname==='atles.es' && !url.port &&
    !url.username && !url.password && !url.search &&
    (/^\/data\/taller\/\d{20}\.json$/.test(url.pathname) ||
    ['/iiif/catalogue.json','/edificis.json','/data/edificis-referencies.json','/data/editorial.json','/data/edificis.json'].includes(url.pathname));
 }
 // First use normal web networking. Fall back to a bounded native read only if CORS/network fails.
 globalThis.fetch=async function(input,options) {
  try{return await nativeFetch(input,options)}catch(error){
   let url;try{url=new URL(input instanceof Request?input.url:input,location.href)}catch{throw error}
   const method=String(options?.method||(input instanceof Request?input.method:'GET')).toUpperCase();
   const signal=options?.signal||(input instanceof Request?input.signal:undefined);
   if(method!=='GET'||!allowedCatalogue(url)||signal?.aborted)throw error;
   let abort;
   const promise=invoke('catalogue_json',{path:url.pathname});
   const result=signal?await Promise.race([promise,new Promise((_,reject)=>{
    abort=()=>reject(new DOMException('Avortat','AbortError'));
    signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
   })]).finally(()=>signal.removeEventListener('abort',abort)):await promise;
   return new Response(result,{headers:{'content-type':'application/json; charset=utf-8'}});
  }
 };
 const extern=async url=>{try{await invoke('open_external',{url})}catch(err){alert(String(err))}};
 const canOpen=url=>/^https?:\/\//i.test(url);
 document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||!canOpen(a.href))return;
  e.preventDefault();e.stopImmediatePropagation();void extern(a.href);
 },true);
 const nativeOpen=globalThis.open;
 globalThis.open=function(url,...rest){if(typeof url==='string'&&canOpen(url)){void extern(url);return null}return nativeOpen.call(globalThis,url,...rest)};
 let saving=false;
 async function saveAnchor(a) {
  if(saving)return;
  saving=true;
  try{
   const response=await nativeFetch(a.href);if(!response.ok)throw Error('No es pot obtenir el JSON');
   const contents=await response.text();
   if(await invoke('save_json',{filename:a.download,contents})){
    if(a.id==='exDownload'||a.id==='altSave'){
     a.onclick?.();if(typeof message==='function')message('JSON desat. Ja pots pujar-lo a GitHub.');
     if(typeof info==='function')info('Proposta desada · Pendent de pujar a GitHub');
    }
   }
  }catch(error){alert('No s’ha pogut desar el JSON: '+String(error))}
  finally{saving=false}
 }
 const jsonDownload=a=>a instanceof HTMLAnchorElement&&/\.json$/i.test(a.download)&&/^(blob:|data:application\/json)/i.test(a.href);
 document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[download]');if(!jsonDownload(a))return;
  e.preventDefault();e.stopImmediatePropagation();void saveAnchor(a);
 },true);
 // Conflict backup anchors in the existing editor are sometimes clicked before insertion in the DOM.
 const click=HTMLAnchorElement.prototype.click;
 HTMLAnchorElement.prototype.click=function(){if(!this.isConnected&&jsonDownload(this)){void saveAnchor(this);return}return click.apply(this,arguments)};
})();
