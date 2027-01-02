// Build an isolated desktop frontend from the exact website commit.
// Never writes to index.html, config.js, src/app.js, or the public site.
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const desktop=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root=path.dirname(desktop), dist=path.join(desktop,'dist');
const html=await readFile(path.join(root,'index.html'),'utf8');
const required=['id="workspace"','id="landing"','id="docname"','id="inspector"','id="send"','<script src="config.js">'];
for(const marker of required) if(!html.includes(marker)) throw new Error('Taller source incompatible: '+marker);
if(!/<header(?:\s|>)/.test(html))throw Error('Missing header');
await rm(dist,{recursive:true,force:true});
await mkdir(dist,{recursive:true});
// Apply desktop styling after existing runtime styles; preload the native bridge before catalogue requests.
let built=html.replace(/<html\b/, '<html data-platform="macos"')
  .replace(/<header(?:\s[^>]*?)?>/, '<header data-tauri-drag-region>')
  .replace('<script src="config.js">','<script src="native-bridge.js"></script><script src="config.js">');
const skin='\n<link rel="stylesheet" href="mac.css">\n<script src="desktop.js"></script>\n';
built=/<\/body>/i.test(built)?built.replace(/<\/body>/i,skin+'</body>'):built.replace(/<\/html>/i,skin+'</html>');
await writeFile(path.join(dist,'index.html'),built);
await copyFile(path.join(root,'config.js'),path.join(dist,'config.js'));
for(const file of ['desktop.js','native-bridge.js','mac.css'])await copyFile(path.join(desktop,'frontend',file),path.join(dist,file));
console.log('Desktop frontend ready; website unchanged.');
