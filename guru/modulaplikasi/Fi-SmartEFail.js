(function(){
'use strict';
const BUILD='EFAIL-V2.0-UAT',ROOTS={pentadbiran:'Pentadbiran',kurikulum:'Kurikulum',hem:'Hal Ehwal Murid',kokurikulum:'Kokurikulum'};
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const folderIcon='<svg class="folder-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 6a2 2 0 0 1 2-2h6l2 2h8a2 2 0 0 1 2 2v1H2z"/><path d="M2 10h20v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>';
const extOf=n=>String(n.title||'').split('.').pop().toLowerCase();
const fileIcon=n=>{if(n.kind==='folder')return folderIcon;const e=extOf(n),cls=e==='pdf'?'pdf':/^doc/.test(e)?'word':/^xls/.test(e)?'excel':/^ppt/.test(e)?'slide':n.mime?.startsWith('image/')?'image':'';return '<span class="doc-icon '+cls+'">'+esc(e.slice(0,5).toUpperCase())+'</span>';};
const fmtDate=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('ms-MY',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Kuala_Lumpur'});};
const fmtSize=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1)+' MB';
let allowed=false,starting=false,epoch=0,actor=null,system=null,max=8388608,part=393216,batch=4,allFolders=new Map(),expanded=new Set(),folder='pentadbiran',entries=[],cursor='',selected=null,previewURL='',previewBlob=null,previewSeq=0,listSeq=0,grid=false,globalSearch=false,searchTerm='',busy=false,editNode=null,focusMenu=null,previewVisible=true;
let uploadQueue=[],uploadDestination='',uploadActive=false,fastUpload=false,listLoading=false,cacheUid='';
let indexSupported=false,indexComplete=false,indexAt=0,indexRevision=0,indexPromise=null,indexTimer=0,readBatch=4,indexRetryAt=0;
let indexNodes=new Map(),indexFolders=new Map(),indexFiles=new Map(),serverIndexVersion=null,serverIndexScope=null;
let previewLoads=new Map();
const INDEX_TTL=120000,INDEX_SYNC=90000,INDEX_PAGE_CAP=20;
function indexFresh(){return indexComplete&&sessionValid()&&Date.now()-indexAt<INDEX_TTL;}
function rebuildIndex(){
 indexFolders=new Map();indexFiles=new Map();
 for(const n of indexNodes.values()){
  const map=n.kind==='folder'?indexFolders:indexFiles;
  if(!map.has(n.parent))map.set(n.parent,new Map());
  map.get(n.parent).set(n.id,n);
 }
}
function indexRows(id){return [...(indexFolders.get(id)?.values()||[]),...(indexFiles.get(id)?.values()||[])];}
function clearIndex(){indexComplete=false;indexAt=0;indexRetryAt=0;serverIndexVersion=null;serverIndexScope=null;indexNodes.clear();indexFolders.clear();indexFiles.clear();indexRevision++;indexPromise=null;clearInterval(indexTimer);indexTimer=0;previewLoads.clear();}
function indexApply(map){
 indexNodes=map;rebuildIndex();allFolders=new Map([...map].filter(([,n])=>n.kind==='folder'));indexComplete=true;indexAt=Date.now();directoryCache.clear();
 if(!root(folder)&&!allFolders.has(folder))folder='pentadbiran';
 path(folder).forEach(n=>expanded.add(n.id));
 // Remove cached bytes when record disappeared or its immutable identity changed.
 const keys=new Set([...map.values()].filter(n=>n.kind==='file').map(blobKey));for(const k of blobCache.keys())if(!keys.has(k))blobCache.delete(k);
 if(selected&&(!map.has(selected.id)||blobKey(map.get(selected.id))!==blobKey(selected)))clearPreview();
}
async function syncIndex(first=null){
 if(indexPromise)return indexPromise;
 const gen=epoch,revision=indexRevision;
 const task=(async()=>{
  const map=new Map();let page=first||await request('efailFolders',{index:true,...(indexComplete&&serverIndexVersion!==null?{knownIndexVersion:serverIndexVersion,knownIndexScope:serverIndexScope}:{})}),pages=0;
  guard(gen);if(revision!==indexRevision)return false;
  if(page.indexUnchanged===true){
   if(!indexComplete||page.indexVersion!==serverIndexVersion||page.indexScope!==serverIndexScope)throw Error('Semakan indeks tidak sepadan.');
   indexAt=Date.now();return true;
  }
  const version=page.indexVersion,scope=page.indexScope,admin=page.indexAdmin;
  if(!Number.isSafeInteger(version)||!['admin','gb','lead','all'].includes(scope)||typeof admin!=='boolean')throw Error('Versi indeks tidak sah.');
  while(true){
   guard(gen);if(page.indexVersion!==version||page.indexScope!==scope||page.indexAdmin!==admin)throw Error('Direktori berubah semasa penyelarasan.');if(!Array.isArray(page.indexNodes)||++pages>INDEX_PAGE_CAP)throw Error('Indeks terlalu besar atau tidak lengkap.');
   for(const n of page.indexNodes)if(n?.id&&(n.kind==='file'||n.kind==='folder'))map.set(n.id,n);else throw Error('Rekod indeks tidak sah.');
   if(!page.indexNext)break;
   page=await request('efailFolders',{index:true,cursor:page.indexNext});
  }
  guard(gen);if(revision!==indexRevision)return false;
  if(serverIndexScope&&serverIndexScope!==scope){blobCache.clear();clearPreview();resetSupplement();}
  serverIndexVersion=version;serverIndexScope=scope;
  if(actor){actor.admin=admin;document.querySelectorAll('.admin').forEach(x=>x.hidden=!admin);}
  indexApply(map);return true;
 })();
 indexPromise=task;
 try{const ok=await task;if(ok)indexRetryAt=0;return ok;}catch(e){if(gen===epoch&&revision===indexRevision)indexRetryAt=Date.now()+30000;throw e;}finally{if(indexPromise===task)indexPromise=null;}
}
function paintIndex(){
 if(!indexFresh())return false;
 listSeq++;listLoading=false;cursor='';
 entries=globalSearch&&searchTerm?[...indexNodes.values()].filter(n=>n.title.toLowerCase().includes(searchTerm.toLowerCase())):indexRows(folder);
 renderTree();renderPath();renderEntries();return true;
}
function startIndexSync(){
 clearInterval(indexTimer);indexTimer=setInterval(async()=>{
  if(!sessionValid()){revoke();return;}
  if(!indexSupported||busy||uploadActive||document.hidden||Date.now()<indexRetryAt||Date.now()-indexAt<INDEX_SYNC)return;
  try{if(await syncIndex())paintIndex();}catch(e){if(!indexFresh()){indexComplete=false;directoryCache.clear();blobCache.clear();clearPreview();resetSupplement();loadList(false,true).catch(err=>note(err.message,true));}}
 },15000);
}

const DIRECTORY_TTL=120000,MAX_DIRECTORY=100,MAX_CACHE_ROWS=10000,MAX_BLOB=64*1024*1024;
const directoryCache=new Map(),blobCache=new Map();
function sessionValid(){return allowed&&!!cacheUid&&parent.FiAuthenticatedUser?.uid===cacheUid;}
function resetCaches(){directoryCache.clear();blobCache.clear();}
function cachedDir(id){const c=directoryCache.get(id);if(!c||!sessionValid()||Date.now()>=c.expires){directoryCache.delete(id);return null;}directoryCache.delete(id);directoryCache.set(id,c);return c;}
function saveDir(id,rows,next,expires=Date.now()+DIRECTORY_TTL){
 directoryCache.delete(id);if(rows.length>MAX_CACHE_ROWS)return;
 directoryCache.set(id,{rows:[...rows],next,expires});
 let count=[...directoryCache.values()].reduce((n,c)=>n+c.rows.length,0);
 while(directoryCache.size>MAX_DIRECTORY||count>MAX_CACHE_ROWS){const k=directoryCache.keys().next().value;count-=directoryCache.get(k).rows.length;directoryCache.delete(k);}
}
function mergeRows(...lists){return [...new Map(lists.flat().map(n=>[n.id,n])).values()];}
function blobKey(n){return [n.id,n.updatedAt,n.size,n.parts,n.mime].join('|');}
function getBlob(n){const k=blobKey(n),c=blobCache.get(k);if(!c||!sessionValid()||(indexComplete&&!indexFresh())){blobCache.delete(k);return null;}blobCache.delete(k);blobCache.set(k,c);return c.blob;}
function putBlob(n,blob){if(!sessionValid()||blob.size!==n.size||blob.size>MAX_BLOB)return;const k=blobKey(n);blobCache.delete(k);blobCache.set(k,{blob});let bytes=[...blobCache.values()].reduce((t,c)=>t+c.blob.size,0);while(blobCache.size>40||bytes>MAX_BLOB){const key=blobCache.keys().next().value;bytes-=blobCache.get(key).blob.size;blobCache.delete(key);}}
function forgetBlob(id){for(const k of blobCache.keys())if(k.startsWith(id+'|'))blobCache.delete(k);}
function changeNode(n,old=null,removed=false){
 if(!sessionValid()||!n?.id||!n.kind)return;
 // Invalidate any in-flight listing so late results cannot undo a confirmed mutation.
 const wasLoading=listLoading;listSeq++;listLoading=false;indexRevision++;
 if(indexComplete){
  if(removed)indexNodes.delete(n.id);else indexNodes.set(n.id,n);
  rebuildIndex();
 }
 if(n.kind==='folder'){if(removed)allFolders.delete(n.id);else allFolders.set(n.id,n);if(!removed)expanded.add(n.parent);}
 forgetBlob(n.id);
 const parents=new Set([old?.parent,n.parent].filter(Boolean));
 for(const id of parents){const c=cachedDir(id);if(c){const rows=c.rows.filter(x=>x.id!==n.id);if(!removed&&n.parent===id)rows.push(n);saveDir(id,rows,c.next,c.expires);}}
 if(!globalSearch||!searchTerm){const rows=entries.filter(x=>x.id!==n.id);if(!removed&&n.parent===folder)rows.push(n);entries=mergeRows(children(folder),rows);}
 else{entries=entries.filter(x=>x.id!==n.id);if(!removed&&n.title.toLowerCase().includes(searchTerm.toLowerCase()))entries.push(n);}
 if(selected?.id===n.id)clearPreview();if(paintIndex())return;renderTree();renderPath();renderEntries();if(wasLoading&&!globalSearch)loadList(false,true).catch(e=>note(e.message,true));
}

function note(s='',error=false){$('notice').textContent=s;$('notice').hidden=!s;$('notice').classList.toggle('error',error);}
function root(id){return Object.prototype.hasOwnProperty.call(ROOTS,id);}
function path(id){const arr=[],seen=new Set();let p=id;while(p&&!root(p)&&!seen.has(p)){seen.add(p);const n=allFolders.get(p);if(!n)break;arr.unshift(n);p=n.parent;}if(root(p))arr.unshift({id:p,title:ROOTS[p],kind:'folder'});return arr;}
function label(id){return path(id).map(n=>n.title).join(' / ')||'Direktori';}
function active(n){return allFolders.get(n)||entries.find(x=>x.id===n);}
function guard(g){if(!sessionValid()||g!==epoch)throw Error('Sesi berubah.');}
async function request(operation,body={}){
 const gen=epoch,u=parent.FiAuthenticatedUser?.uid;
 if(!u||typeof parent.FiDashboard?.oprRequest!=='function')throw Error('Buka melalui Dashboard Guru terkini.');
 let r;try{r=await parent.FiDashboard.oprRequest({operation,...body},u,window);}catch(e){if(gen===epoch&&/Sesi guru tidak sah|Akaun bukan guru aktif|Ruang kerja OPR ditutup|Akses modul tidak sah/i.test(String(e.message))&&typeof revoke==='function')revoke();if(/tidak disokong/i.test(String(e.message)))throw Error('Smart e-Fail belum deploy. Semak pemasangan versi rasmi.');throw e;}
 if(gen!==epoch||parent.FiAuthenticatedUser?.uid!==u)throw Error('Sesi berubah.');
 if(r?.build!==BUILD)throw Error('Fi-Sync belum menggunakan protokol Smart e-Fail.');return r;
}
async function loadFolders(){
 let next='',map=new Map(),pages=0;
 do{const r=await request('efailFolders',{cursor:next});if(!Array.isArray(r.nodes)||++pages>200)throw Error('Direktori terlalu besar untuk dibuka dalam satu sesi.');r.nodes.forEach(n=>map.set(n.id,n));next=r.next||'';}while(next);
 allFolders=map;
 if(!root(folder)&&!allFolders.has(folder)){folder='pentadbiran';}
 path(folder).forEach(n=>expanded.add(n.id));renderTree();
}
function nameSort(a,b){const date=n=>/^\d{2}\/\d{2}\/\d{4}$/.test(n.title)?n.title.split('/').reverse().join('-'):'';const ad=date(a),bd=date(b);return ad&&bd?bd.localeCompare(ad):a.title.localeCompare(b.title,'ms',{numeric:true,sensitivity:'base'});}
function children(id){return (indexFresh()?[...(indexFolders.get(id)?.values()||[])]:[...allFolders.values()].filter(n=>n.parent===id)).sort(nameSort);}
function renderTree(){
 const walk=(n,depth,seen)=>{if(depth>24||seen.has(n.id))return '';const c=children(n.id),open=expanded.has(n.id),isRoot=root(n.id),indent=Math.min(depth,12)*14,branch=new Set([...seen,n.id]);
 return '<div class="tree-row '+(folder===n.id?'active':'')+'" style="padding-left:'+indent+'px"><button class="tree-expander" data-expand="'+esc(n.id)+'" aria-expanded="'+open+'" aria-label="'+(open?'Tutup':'Buka')+' cabang" '+(c.length?'':'disabled')+'>'+(c.length?(open?'⌄':'›'):'')+'</button><button class="node-label" data-folder="'+esc(n.id)+'" title="'+esc(n.title)+'">'+folderIcon+'<span>'+esc(n.title)+'</span></button></div>'+(open?c.map(x=>walk(x,depth+1,branch)).join(''):'');
 };
 $('tree').innerHTML=Object.entries(ROOTS).map(([id,title])=>walk({id,title},0,new Set())).join('');
}
function renderPath(){
 const items=path(folder);
 $('breadcrumbs').innerHTML=items.map((n,i)=>(i?'<span class="crumb-arrow">›</span>':'')+'<button data-path="'+esc(n.id)+'" title="'+esc(n.title)+'">'+esc(n.title)+'</button>').join('');
 $('up').disabled=items.length<2||busy||uploadActive;document.querySelectorAll('.admin').forEach(x=>x.disabled=busy||uploadActive||Boolean(globalSearch&&searchTerm));
 $('folder-title').textContent=globalSearch&&searchTerm?'Hasil carian semua direktori':(items.at(-1)?.title||'Direktori');
 $('search-scope').textContent=globalSearch?'Semua ✓':'Semua';$('search-scope').setAttribute('aria-pressed',String(globalSearch));
 $('search').placeholder=globalSearch?'Cari semua direktori…':'Cari dalam folder…';
}
function visibleEntries(){const q=(!globalSearch?$('search').value:'').trim().toLowerCase();return entries.filter(n=>!q||n.title.toLowerCase().includes(q)).sort((a,b)=>Number(b.kind==='folder')-Number(a.kind==='folder')||nameSort(a,b)||String(b.createdAt).localeCompare(String(a.createdAt)));}
function entryInfo(n){if(n.kind==='folder')return 'Folder';if(n.source==='jadual')return n.archiveStatus==='DITERBITKAN'?'PDF · Rasmi':'PDF · Draf';if(n.source==='biodata'||n.source==='profile')return 'PDF · '+n.version+(n.restricted?' · Terhad':'');return extOf(n).toUpperCase()+' · '+fmtSize(n.size);}
function renderEntries(){
 const rows=visibleEntries(),searching=globalSearch&&searchTerm;
 $('folder-count').textContent=rows.length+' item'+(cursor?' · lebih banyak tersedia':'');
 $('status').textContent=(searching?'Carian semua direktori':label(folder))+' · '+rows.length+' item'+(indexFresh()?' · Sedia':listLoading?' · menyemak fail…':'');
 $('more-wrap').hidden=!cursor;
 if(!rows.length&&listLoading){$('files').innerHTML='<div class="empty-files">Membaca fail dalam folder…</div>';return;}
 if(!rows.length){$('files').innerHTML='<div class="empty-files">'+folderIcon+'<b>'+(searching||$('search').value?'Tiada hasil dalam halaman ini':'Folder ini kosong')+'</b><span>'+(searching||$('search').value?'Cuba kata kunci lain atau Muat lagi.':actor?.admin?'Tambah folder atau muat naik fail.':'Fail akan dipaparkan selepas didaftarkan.')+'</span></div>';return;}
 const sub=n=>n.source==='jadual'||n.source==='biodata'||n.source==='profile'?entryInfo(n):searching?label(n.parent):n.kind==='file'?'Fail sekolah':'';
 const menu=n=>actor?.admin&&!n.locked?'<button class="edit-entry" data-menu="'+esc(n.id)+'" title="Tindakan '+esc(n.title)+'" aria-label="Tindakan">⋯</button>':'';
 if(grid)$('files').innerHTML='<div class="grid-files">'+rows.map(n=>'<div tabindex="0" role="button" class="grid-entry '+(selected?.id===n.id?'selected':'')+'" data-id="'+esc(n.id)+'">'+fileIcon(n)+'<b title="'+esc(n.title)+'">'+esc(n.title)+'</b><small>'+esc(entryInfo(n))+'</small>'+menu(n)+'</div>').join('')+'</div>';
 else $('files').innerHTML='<table class="list"><thead><tr><th class="name">Nama</th><th class="kind">Jenis</th><th class="date">Diubah</th><th class="more-col"></th></tr></thead><tbody>'+rows.map(n=>'<tr tabindex="0" data-id="'+esc(n.id)+'" class="'+(selected?.id===n.id?'selected':'')+'"><td class="name"><div class="file-label">'+fileIcon(n)+'<div><b title="'+esc(n.title)+'">'+esc(n.title)+'</b>'+(sub(n)?'<small>'+esc(sub(n))+'</small>':'')+'</div></div></td><td class="kind" title="'+esc(entryInfo(n))+'">'+esc(n.kind==='folder'?'Folder':extOf(n).toUpperCase())+'</td><td class="date">'+esc(fmtDate(n.updatedAt))+'</td><td class="more-col">'+menu(n)+'</td></tr>').join('')+'</tbody></table>';
}
function clearPreview(){previewSeq++;if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';previewBlob=null;selected=null;$('preview-content').replaceChildren();const d=document.createElement('div');d.className='empty-preview';d.innerHTML='<span>▤</span><strong>Pilih satu dokumen</strong><small>Pratonton fail akan dipaparkan di sini.</small>';$('preview-content').append(d);$('preview-actions').hidden=true;$('download').disabled=true;$('explorer').classList.remove('mobile-preview');$('preview-pane').classList.remove('expanded');}
function setPreview(on){previewVisible=on;$('explorer').classList.toggle('no-preview',!on);$('toggle-preview').setAttribute('aria-pressed',String(on));if(!on)$('explorer').classList.remove('mobile-preview');}
async function loadList(append=false,force=false){
 if(!sessionValid())return;
 if(indexSupported&&!append&&!force){
  if(paintIndex())return;
  if(Date.now()>=indexRetryAt)try{if(await syncIndex()&&paintIndex())return;}catch(e){if(!sessionValid())return;indexComplete=false;}
 }
 if(!sessionValid())return;const seq=++listSeq,cur=append?cursor:'',search=globalSearch&&searchTerm,loc=folder;
 if(!append&&!search&&!force){const cached=cachedDir(loc);if(cached){entries=mergeRows(children(loc),cached.rows);cursor=cached.next;listLoading=false;renderPath();renderEntries();return;}}
 if(!append){entries=search?[]:children(loc);cursor='';}
 listLoading=true;renderPath();renderEntries();
 try{
 const r=await request(search?'efailSearch':'efailList',search?{term:searchTerm,cursor:cur}:{parent:loc,cursor:cur});
 if(seq!==listSeq||!sessionValid())return;
 if(!Array.isArray(r.nodes))throw Error('Respons direktori tidak sah.');
 if(!search){
  if(!append&&!r.next){const known=new Set(r.nodes.filter(n=>n.kind==='folder').map(n=>n.id));let gone=children(loc).filter(n=>!known.has(n.id)).map(n=>n.id);
   while(gone.length){const id=gone.pop();gone.push(...children(id).map(n=>n.id));allFolders.delete(id);expanded.delete(id);directoryCache.delete(id);}
  }
  for(const n of r.nodes)if(n.kind==='folder')allFolders.set(n.id,n);
 }
 entries=mergeRows(append?entries:[],search?[]:children(loc),r.nodes);cursor=r.next||'';listLoading=false;
 if(!search)saveDir(loc,entries,cursor);renderTree();renderPath();renderEntries();
 }catch(e){if(seq===listSeq){listLoading=false;directoryCache.delete(loc);entries=[];cursor='';renderEntries();throw e;}}
}
async function navigate(id){if(!sessionValid()){revoke();return;}if(busy||uploadActive||(!root(id)&&!allFolders.has(id)))return;folder=id;searchTerm='';globalSearch=false;$('search').value='';path(id).forEach(n=>expanded.add(n.id));clearPreview();$('explorer').classList.remove('tree-open');renderTree();renderPath();try{await loadList();}catch(e){if(allowed)note(e.message,true);}}
async function refresh(){if(!sessionValid()){revoke();return;}if(busy||uploadActive)return;busy=true;listSeq++;resetCaches();clearPreview();try{note('');if(indexSupported){indexRevision++;indexComplete=false;indexAt=0;indexPromise=null;try{if(await syncIndex()&&paintIndex())return;}catch(_){indexComplete=false;}}await loadFolders();await loadList(false,true);}catch(e){if(allowed)note(e.message,true);}finally{busy=false;renderPath();}}
const bytesB64=buf=>{const u=new Uint8Array(buf);let s='';for(let x=0;x<u.length;x+=8192)s+=String.fromCharCode(...u.subarray(x,x+8192));return btoa(s);};
const binary=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
function hint(s){const p=document.createElement('p');p.className='preview-hint';p.textContent=s;$('preview-content').append(p);}
function pre(s){const p=document.createElement('pre');p.className='text-preview';p.textContent=s;$('preview-content').append(p);}
async function officeText(blob,ext){
 // Read standard ZIP central directory, never execute markup/links/macros.
 // Bounded simple extraction for modern Office/ODF formats, not a full fidelity renderer.
 const raw=new Uint8Array(await blob.arrayBuffer()),dv=new DataView(raw.buffer);
 const u16=o=>dv.getUint16(o,true),u32=o=>dv.getUint32(o,true);
 let end=-1;for(let p=raw.length-22;p>=Math.max(0,raw.length-65557);p--)if(u32(p)===0x06054b50){end=p;break;}
 if(end<0)throw Error('Format arkib tidak dikenali.');
 const count=u16(end+10),start=u32(end+16);if(count>1500||start>=raw.length)throw Error('Struktur dokumen terlalu besar.');
 const files=new Map(),dec=new TextDecoder();let p=start;
 for(let i=0;i<count;i++){if(p+46>raw.length||u32(p)!==0x02014b50)throw Error('Struktur arkib tidak sah.');const n=u16(p+28),extra=u16(p+30),comment=u16(p+32),name=dec.decode(raw.subarray(p+46,p+46+n));files.set(name,{flag:u16(p+8),method:u16(p+10),size:u32(p+20),uncompressed:u32(p+24),offset:u32(p+42)});p+=46+n+extra+comment;}
 let total=0;
 async function read(name){const f=files.get(name);if(!f)return '';if((f.flag&1)||f.uncompressed>2000000||(total+=f.uncompressed)>6000000)throw Error('Pratonton dokumen terlalu kompleks.');const o=f.offset;if(o+30>raw.length||u32(o)!==0x04034b50)throw Error('Arkib tidak sah.');const a=o+30+u16(o+26)+u16(o+28);if(a+f.size>raw.length)throw Error('Arkib tidak lengkap.');let bytes=raw.subarray(a,a+f.size);if(f.method===8){const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],len=0;while(true){const r=await reader.read();if(r.done)break;len+=r.value.length;if(len>2000000){await reader.cancel();throw Error('Pratonton melebihi had.');}parts.push(r.value);}bytes=new Uint8Array(await new Blob(parts).arrayBuffer());}else if(f.method!==0)throw Error('Format pemampatan tidak disokong.');if(bytes.length!==f.uncompressed)throw Error('Saiz dokumen tidak sepadan.');return dec.decode(bytes);}
 const xml=s=>{if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('Format XML tidak disokong.');const doc=new DOMParser().parseFromString(s,'application/xml');if(doc.querySelector('parsererror'))throw Error('XML dokumen tidak sah.');return doc;};
 const tags=(doc,t)=>[...doc.getElementsByTagNameNS('*',t)];
 if(ext==='docx'){const doc=xml(await read('word/document.xml'));return tags(doc,'p').map(p=>tags(p,'t').map(t=>t.textContent).join('')).join('\n');}
 if(ext==='pptx'){const names=[...files.keys()].filter(x=>/^ppt\/slides\/slide\d+\.xml$/.test(x)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).slice(0,50),out=[];for(const [i,n] of names.entries())out.push('Slaid '+(i+1)+'\n'+tags(xml(await read(n)),'t').map(x=>x.textContent).join('\n'));return out.join('\n\n');}
 if(ext==='xlsx'){const shared=await read('xl/sharedStrings.xml'),ss=shared?tags(xml(shared),'si').map(si=>tags(si,'t').map(t=>t.textContent).join('')):[],names=[...files.keys()].filter(x=>/^xl\/worksheets\/sheet\d+\.xml$/.test(x)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).slice(0,20),out=[];for(const [i,n] of names.entries()){const doc=xml(await read(n));out.push('Helaian '+(i+1)+'\n'+tags(doc,'row').slice(0,200).map(r=>tags(r,'c').slice(0,40).map(c=>{const v=tags(c,'v')[0]?.textContent||'';return c.getAttribute('t')==='s'?(ss[Number(v)]||''):c.getAttribute('t')==='inlineStr'?tags(c,'t').map(t=>t.textContent).join(''):v;}).join(' | ')).join('\n'));}return out.join('\n\n');}
 const doc=xml(await read('content.xml'));return tags(doc,'p').slice(0,1000).map(x=>x.textContent).join('\n');
}
async function fetchPreviewBlob(n,gen=epoch){
 guard(gen);const revision=indexRevision,hit=getBlob(n);if(hit)return hit;
 const key=blobKey(n),existing=previewLoads.get(key);if(existing)return existing;
 const task=(async()=>{
  let pos=0,parts=[],total=0;
  do{
   guard(gen);
   let r;
   try{r=await request('efailRead',{id:n.id,start:pos,...(readBatch>4?{bulk:true}:{})});}
   catch(e){guard(gen);if(readBatch<=4||/akses|tidak tersedia|sesi|checksum|tidak sah/i.test(String(e.message)))throw e;readBatch=4;r=await request('efailRead',{id:n.id,start:pos});}
   guard(gen);
   if(r.id!==n.id||r.mime!==n.mime||r.total!==n.parts||r.size!==n.size||!Array.isArray(r.parts)||r.next<=pos||r.next>n.parts||r.next!==pos+r.parts.length)throw Error('Respons fail tidak sepadan.');
   for(const p of r.parts){const b=binary(p);parts.push(b);total+=b.length;if(total>n.size)throw Error('Saiz fail tidak sepadan.');}
   pos=r.next;
  }while(pos<n.parts);
  if(total!==n.size)throw Error('Saiz fail tidak sepadan.');
  const blob=new Blob(parts,{type:n.mime});guard(gen);if(revision!==indexRevision)throw Error('Direktori telah berubah. Sila buka fail semula.');
  if(indexFresh()&&(!indexNodes.has(n.id)||blobKey(indexNodes.get(n.id))!==key))throw Error('Fail telah berubah. Muat semula.');
  putBlob(n,blob);return blob;
 })();previewLoads.set(key,task);
 try{return await task;}finally{if(previewLoads.get(key)===task)previewLoads.delete(key);}
}
async function showFile(n){
 if(!sessionValid()){revoke();return;}
 clearPreview();selected=n;setPreview(true);$('explorer').classList.add('mobile-preview');renderEntries();const seq=++previewSeq;
 $('preview-content').innerHTML='<div class="empty-preview">Memuatkan '+esc(n.title)+'…</div>';$('preview-actions').hidden=false;$('preview-meta').textContent=entryInfo(n);$('download').disabled=true;
 try{const cached=await fetchPreviewBlob(n);if(seq!==previewSeq||!sessionValid())return;previewBlob=cached;previewURL=URL.createObjectURL(previewBlob);
 $('preview-content').replaceChildren();const heading=document.createElement('h3');heading.textContent=n.title;$('preview-content').append(heading);$('download').disabled=false;
 const ext=extOf(n);
 if(n.mime==='application/pdf'){const obj=document.createElement('object');obj.type='application/pdf';obj.data=previewURL;const fall=document.createElement('p');fall.textContent='Pratonton PDF tidak disokong oleh pelayar ini. Gunakan Muat turun.';obj.append(fall);$('preview-content').append(obj);}
 else if(['image/png','image/jpeg','image/gif','image/webp'].includes(n.mime)){const img=document.createElement('img');img.src=previewURL;img.alt=n.title;$('preview-content').append(img);}
 else if(n.mime==='text/plain'||n.mime==='text/csv'){const s=await previewBlob.slice(0,300000).text();if(seq!==previewSeq)return;pre(s);if(n.size>300000)hint('Pratonton terhad kepada bahagian pertama.');}
 else if(/^audio\//.test(n.mime)||/^video\//.test(n.mime)){const media=document.createElement(n.mime.startsWith('audio')?'audio':'video');media.controls=true;media.src=previewURL;media.style.maxWidth='100%';$('preview-content').append(media);}
 else if(['docx','xlsx','pptx','odt','ods','odp'].includes(ext)){hint('Pratonton ringkas teks/jadual; susun atur sebenar tersedia dalam fail asal.');try{const t=await officeText(previewBlob,ext);if(seq===previewSeq)pre(t.slice(0,60000)||'Tiada teks untuk dipaparkan.');}catch(e){if(seq===previewSeq)hint('Pratonton format ini tidak tersedia. Muat turun fail asal.');}}
 else hint('Format ini boleh dimuat turun. Pratonton penuh tidak tersedia pada pelayar.');
 }catch(e){if(seq===previewSeq&&allowed){forgetBlob(n.id);$('preview-content').replaceChildren();hint(e.message);}}
}
function download(){if(!sessionValid()){revoke();return;}if(!previewBlob||!previewURL||!selected)return;const a=document.createElement('a');a.href=previewURL;a.download=selected.title;a.rel='noopener';document.body.append(a);a.click();a.remove();}
function closeMenu(){focusMenu?.remove();focusMenu=null;}
function edit(n=null){
 if(!actor?.admin||busy||uploadActive||!n&&globalSearch&&searchTerm)return;closeMenu();editNode=n;$('edit-heading').textContent=n?'Tukar nama / pindah':'Folder baharu';$('edit-location').textContent='Dalam: '+label(n?.parent||folder);$('edit-name').value=n?.title||'';$('edit-parent-label').hidden=!n;$('edit-parent').hidden=!n;$('edit-error').hidden=true;
 if(n){const options=[...Object.keys(ROOTS).map(id=>({id,title:ROOTS[id]})),...allFolders.values()].filter(x=>x.id!==n.id&&!path(x.id).some(p=>p.id===n.id));$('edit-parent').innerHTML=options.map(x=>'<option value="'+esc(x.id)+'">'+esc(label(x.id))+'</option>').join('');$('edit-parent').value=n.parent;}
 $('edit-dialog').showModal();$('edit-name').focus();
}
async function archive(n){closeMenu();if(!actor?.admin||busy||uploadActive||!confirm('Arkibkan '+n.title+'? Fail asal dan sejarah tidak dipadam. Folder kosong sahaja boleh diarkibkan.'))return;busy=true;try{await request('efailArchive',{id:n.id,expectedUpdatedAt:n.updatedAt});changeNode(n,n,true);note('Entri diarkibkan tanpa memadam kandungan.');}catch(e){if(allowed)note(e.message,true);}finally{busy=false;renderPath();}}
function menu(n,btn){if(!n||n.locked||!actor?.admin)return;closeMenu();const b=btn.getBoundingClientRect(),el=document.createElement('div');el.className='entry-menu';el.innerHTML='<button data-act="edit">Tukar nama / pindah</button><button class="danger" data-act="archive">Arkibkan entri</button>';el.style.top=Math.min(b.bottom,window.innerHeight-100)+'px';el.style.left=Math.max(5,Math.min(b.left,window.innerWidth-180))+'px';el.onclick=e=>{e.stopPropagation();if(e.target.dataset.act==='edit')edit(n);if(e.target.dataset.act==='archive')archive(n);};document.body.append(el);focusMenu=el;}
async function retry(op,q){try{return await request(op,q);}catch(e){if(!allowed||/sesi berubah|akses|tidak sah|jenis kandungan|had percubaan|admin/i.test(e.message))throw e;return await request(op,q);}}
async function uploadOne(item,base,folderMap,gen,index,total){
 const file=item.file;let dest=base;
 if(item.path.length){
  for(const name of item.path){guard(gen);if(!name||name==='.'||name==='..'||name.length>160)throw Error('Nama folder tidak sah.');
   const key=dest+'|'+name.toLowerCase();
   if(!folderMap.has(key)){const found=children(dest).find(n=>n.title.toLowerCase()===name.toLowerCase());if(found)folderMap.set(key,found.id);else{const id='EF-'+crypto.randomUUID(),out=await retry('efailNewFolder',{id,parent:dest,title:name});changeNode(out);folderMap.set(key,out.id);}}dest=folderMap.get(key);
  }
 }
 if(file.size>max||!file.size)throw Error('Saiz mesti antara 1 bait dan 8 MiB.');
 const q={id:item.id,parent:dest,name:file.name,size:file.size},count=Math.ceil(file.size/part);
 const encode=async(start,end)=>Promise.all(Array.from({length:end-start},(_,j)=>file.slice((start+j)*part,Math.min(file.size,(start+j+1)*part)).arrayBuffer().then(bytesB64)));
 const publish=n=>{guard(gen);if(n?.kind==='file'){changeNode(n);putBlob(n,new Blob([file],{type:n.mime}));}};
 if(fastUpload&&count<=batch){const parts=await encode(0,count);guard(gen);const result=await retry('efailUploadBegin',{...q,parts});if(!result.done||!result.node)throw Error('Pengesahan muat naik pantas tidak lengkap.');publish(result.node);return;}
 const state=await retry('efailUploadBegin',q);
 if(state.done){publish(await retry('efailUploadFinish',{id:item.id}));return;}
 let start=state.received;while(start<state.count){guard(gen);const b64=await encode(start,Math.min(state.count,start+batch));guard(gen);
 const r=await retry('efailUploadParts',{id:item.id,start,parts:b64});if(!Number.isInteger(r.received)||r.received<=start||r.received>state.count)throw Error('Turutan muat naik tidak sepadan.');start=r.received;
 $('progress').value=((index+start/state.count)/total)*100;$('upload-detail').textContent=fmtSize(Math.min(file.size,start*part))+' / '+fmtSize(file.size);
 }
 publish(await retry('efailUploadFinish',{id:item.id}));
}
async function uploadFiles(files,folderMode=false){
 if(!actor?.admin||uploadActive||busy||!allowed||!files.length)return;if(globalSearch&&searchTerm){note('Pilih folder sebenar sebelum memuat naik.',true);return;}
 const gen=epoch,dest=folder;
 if(files.length>300){note('Pilih maksimum 300 fail setiap kumpulan.',true);return;}
 uploadActive=true;uploadDestination=dest;uploadQueue=Array.from(files).map(file=>({file,id:'EF-'+crypto.randomUUID(),path:folderMode?(file.webkitRelativePath||'').split('/').slice(0,-1):[]}));
 const map=new Map(),errors=[];let ok=0;
 $('upload-progress').hidden=false;$('progress').value=0;document.querySelectorAll('.admin').forEach(x=>x.disabled=true);renderPath();
 try{for(const [i,item] of uploadQueue.entries()){guard(gen);$('upload-title').textContent='Muat naik '+(i+1)+' / '+uploadQueue.length+' · '+item.file.name;$('upload-detail').textContent='Menyediakan fail…';try{await uploadOne(item,dest,map,gen,i,uploadQueue.length);ok++;}catch(e){if(!allowed||gen!==epoch)throw e;errors.push(item.file.name+': '+e.message);}$('progress').value=(i+1)/uploadQueue.length*100;}
 if(gen!==epoch||!allowed)return;note(ok+' fail berjaya dimuat naik ke '+label(dest)+(errors.length?'\n'+errors.length+' gagal:\n'+errors.slice(0,8).join('\n'):'')+(errors.length>8?'\n… dan '+(errors.length-8)+' yang lain.':''),!!errors.length);
 }catch(e){if(gen===epoch&&allowed)note(e.message,true);}finally{if(gen===epoch){uploadQueue=[];uploadDestination='';uploadActive=false;$('upload-progress').hidden=true;document.querySelectorAll('.admin').forEach(x=>x.disabled=false);renderPath();}}
}
let routeState=null,profileState=null,profilePhoto='',profileSeq=0,suppBusy=false;
function resetSupplement(){profileSeq++;routeState=null;profileState=null;profilePhoto='';suppBusy=false;for(const id of ['profile-dialog','routes-dialog'])if($(id)?.open)$(id).close();for(const id of ['profile-body','profile-roster','routes-body']){if(id==='profile-roster'){$('profile-person').replaceChildren();$(id).hidden=true;}else $(id).replaceChildren();}$('profile-actions').hidden=true;}
function msg(id,s,error=false){$(id).textContent=s;$(id).classList.toggle('error',error);}
async function openRoutes(){
 if(!sessionValid()||!actor?.admin||suppBusy)return;
 $('routes-dialog').showModal();$('routes-body').textContent='Memuatkan tetapan…';$('routes-save').disabled=true;
 try{const r=await request('efailRouteGet');if(!$('routes-dialog').open||!sessionValid())return;routeState=r;
 const folders=[...Object.keys(ROOTS).map(id=>({id,title:ROOTS[id]})),...allFolders.values()].filter(n=>!['jadual','biodata','profile'].includes(n.source)).sort((a,b)=>label(a.id).localeCompare(label(b.id),'ms'));
 const options=(id)=>'<option value="">Pilih folder</option>'+folders.map(f=>'<option value="'+esc(f.id)+'"'+(f.id===id?' selected':'')+'>'+esc(label(f.id))+'</option>').join('');
 $('routes-body').innerHTML=r.modules.map(m=>'<div class="route-row"><div><b>'+esc(m.title)+'</b><small>'+(!m.supported?'Integrasi belum disambungkan':'Pengarkiban automatik')+'</small></div>'+(m.supported?'<label><input type="checkbox" data-route-active="'+esc(m.key)+'"'+(m.enabled?' checked':'')+'> Aktif</label><select data-route-folder="'+esc(m.key)+'">'+options(m.folderId)+'</select>':'<span class="profile-chip">Belum disambung</span>')+'</div>').join('');
 msg('routes-message',r.ready?'':'Sila jalankan migrasi Apps Script dahulu.');$('routes-save').disabled=!r.ready;
 }catch(e){msg('routes-message',e.message,true);}
}
async function saveRoutes(){
 if(!routeState?.ready||suppBusy||!actor?.admin)return;suppBusy=true;$('routes-save').disabled=true;
 try{const routes=routeState.modules.filter(x=>x.supported).map(x=>({key:x.key,enabled:$('routes-body').querySelector('[data-route-active="'+x.key+'"]').checked,folderId:$('routes-body').querySelector('[data-route-folder="'+x.key+'"]').value}));
 routeState=await request('efailRouteSave',{routes,expectedRevision:routeState.revision});msg('routes-message','Tetapan disimpan. Dokumen baharu menggunakan destinasi ini.');
 }catch(e){msg('routes-message',e.message,true);}finally{suppBusy=false;$('routes-save').disabled=false;}
}
const P_TABLE={experience:{title:'Pengalaman mengajar',cols:[['subject','Mata pelajaran'],['type','Opsyen / elektif'],['duration','Tempoh']]},resource:{title:'Kakitangan sumber',cols:[['subject','Mata pelajaran'],['duration','Tahun / tempoh']]},exam:{title:'Pemeriksa kertas peperiksaan',cols:[['subject','Mata pelajaran'],['duration','Tempoh']]},courses:{title:'Kursus dan latihan',cols:[['name','Nama kursus'],['date','Tarikh'],['duration','Tempoh'],['place','Tempat']]}};
function pField(key,label,value,type='text'){return '<label class="profile-field">'+esc(label)+'<input data-pfield="'+esc(key)+'" type="'+type+'" maxlength="500" value="'+esc(value||'')+'"></label>';}
function pRows(key,rows,editable){const def=P_TABLE[key];return '<section class="profile-section"><h3>'+esc(def.title)+'</h3><div data-prows="'+key+'">'+rows.map(row=>pRow(key,row,editable)).join('')+'</div>'+(editable?'<button type="button" data-padd="'+key+'">＋ Tambah rekod</button>':'')+'</section>';}
function pRow(key,row,editable){return '<div class="profile-repeat">'+P_TABLE[key].cols.map(([k,l])=>'<label>'+esc(l)+'<input type="'+(k==='date'?'date':'text')+'" data-col="'+k+'" maxlength="160" value="'+esc(row[k]||'')+'"></label>').join('')+(editable?'<button type="button" data-premove aria-label="Buang baris">×</button>':'')+'</div>';}
function pChoices(key,choices,values){return '<div class="profile-choices">'+choices.map(v=>'<label><input type="checkbox" data-choice="'+key+'" value="'+esc(v)+'"'+(values.includes(v)?' checked':'')+'> '+esc(v)+'</label>').join('')+'</div>';}
function renderProfile(r){
 profileState=r;profilePhoto=r.form.photo||'';const a=r.auto,f=r.form;
 const autoRows=[['Nama penuh',a.name],['ID Staf',a.id],['No. kad pengenalan',a.ic],['Kategori',a.category],['Gred',a.grade],['Opsyen utama',a.option],['Tarikh masuk sekolah',a.schoolSince]];
 const list=(title,rows,cols)=>'<section class="profile-section"><h3>'+esc(title)+'</h3><div class="profile-table"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c[1])+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(row=>'<tr>'+cols.map(c=>'<td>'+esc(Array.isArray(row[c[0]])?row[c[0]].join(', '):row[c[0]]??'')+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+cols.length+'">Tiada rekod / belum tersedia</td></tr>')+'</tbody></table></div></section>';
 $('profile-body').innerHTML='<section class="profile-section profile-main"><div><h3>Butiran diri · Master Staf</h3><div class="profile-readonly">'+autoRows.map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v||'—')+'</b></div>').join('')+'</div></div><div class="profile-photo"><div id="profile-image"></div>'+(r.editable?'<label>Gambar JPEG / PNG (maks. 160 KiB)<input type="file" id="profile-photo-input" accept="image/jpeg,image/png"></label><button type="button" id="profile-photo-remove">Buang gambar</button>':'')+'</div></section>'+
 '<section class="profile-section"><h3>Maklumat perkhidmatan</h3><div class="profile-fields"><label class="profile-field">Jantina<select data-pfield="gender">'+['','Lelaki','Perempuan'].map(x=>'<option value="'+x+'"'+(f.gender===x?' selected':'')+'>'+ (x||'Pilih')+'</option>').join('')+'</select></label>'+pField('birth','Tarikh lahir',f.birth,'date')+pField('appointed','Tarikh lantikan',f.appointed,'date')+pField('confirmed','Tarikh pengesahan jawatan',f.confirmed,'date')+pField('primary','Pengalaman sekolah rendah',f.primary)+pField('secondary','Pengalaman sekolah menengah',f.secondary)+'</div></section>'+
 '<section class="profile-section"><h3>Kelulusan akademik</h3>'+pChoices('academic',r.academic,f.academic)+'<h3>Kelulusan ikhtisas</h3>'+pChoices('professional',r.professional,f.professional)+pField('qualification','Butiran kelulusan (program / institusi)',f.qualification)+'</section>'+
 Object.keys(P_TABLE).map(k=>pRows(k,f[k]||[],r.editable)).join('')+
 '<p class="subtle">'+esc(a.jwStatus)+'</p>'+list('Pengajaran · automatik',a.teaching,[['subject','Subjek'],['classes','Kelas'],['periods','Waktu']])+
 '<p class="subtle">'+esc(a.manualStatus)+'</p>'+list('Jawatan sekolah · automatik',a.duties,[['unit','Unit'],['role','Jawatan'],['committee','Jawatankuasa'],['portfolio','Portfolio']])+
 (r.editable?'<label class="profile-confirm"><input id="profile-confirm" type="checkbox"> Saya mengaku maklumat yang diberikan adalah benar.</label>':'');
 $('profile-actions').hidden=!r.editable;
 if(!r.editable)$('profile-body').querySelectorAll('input,select,button').forEach(x=>x.disabled=true);
 paintPhoto();
 msg('profile-message',r.submittedAt?'Profil dimuktamadkan: '+fmtDate(r.submittedAt):'Belum dimuktamadkan. Profil lengkap dijana selepas pengesahan guru.');
}
function paintPhoto(){const e=$('profile-image');if(!e)return;e.replaceChildren();if(!profilePhoto){e.textContent='Gambar guru';return;}const img=document.createElement('img');img.alt='Gambar profil';img.src='data:image/'+(profilePhoto.startsWith('iVBOR')?'png':'jpeg')+';base64,'+profilePhoto;e.append(img);}
async function loadProfile(id=''){
 const seq=++profileSeq;profileState=null;profilePhoto='';$('profile-body').textContent='Memuatkan profil…';$('profile-actions').hidden=true;
 try{const r=await request('efailProfileGet',id?{staffId:id}:{});if(seq!==profileSeq||!$('profile-dialog').open)return;renderProfile(r);if(r.canReview&&!id){const list=await request('efailProfileRoster');if(seq!==profileSeq||!$('profile-dialog').open)return;$('profile-person').innerHTML='<option value="">Profil saya</option>'+list.teachers.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('');$('profile-roster').hidden=false;}}catch(e){if(seq===profileSeq)msg('profile-message',e.message,true);}
}
async function openProfile(){if(!sessionValid()||suppBusy||$('profile-dialog').open)return;$('profile-roster').hidden=true;$('profile-dialog').showModal();await loadProfile();}
function collectProfile(){const form={photo:profilePhoto};$('profile-body').querySelectorAll('[data-pfield]').forEach(x=>form[x.dataset.pfield]=x.value);for(const k of ['academic','professional'])form[k]=[...$('profile-body').querySelectorAll('[data-choice="'+k+'"]:checked')].map(x=>x.value);for(const k of Object.keys(P_TABLE))form[k]=[...$('profile-body').querySelectorAll('[data-prows="'+k+'"] .profile-repeat')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-col]')].map(e=>[e.dataset.col,e.value])));return form;}
async function saveProfile(mode){
 if(!profileState?.editable||suppBusy)return;const confirm=!!$('profile-confirm')?.checked;if(mode==='submit'&&!confirm){msg('profile-message','Sila tandakan pengakuan maklumat benar.',true);return;}
 suppBusy=true;const seq=profileSeq;$('profile-submit').disabled=$('profile-draft').disabled=true;
 try{const r=await request('efailProfileSave',{mode,confirm,form:collectProfile(),expectedRevision:profileState.revision});
 if(seq!==profileSeq)return;Object.assign(profileState,r);msg('profile-message',mode==='submit'?'Profil dimuktamadkan. PDF versi baharu akan dijana oleh pengarkiban automatik.':'Draf disimpan. Dokumen rasmi belum berubah.');
 }catch(e){if(seq===profileSeq)msg('profile-message',e.message,true);}finally{suppBusy=false;$('profile-submit').disabled=$('profile-draft').disabled=false;}
}
$('tree').onclick=e=>{const exp=e.target.closest('[data-expand]'),f=e.target.closest('[data-folder]');if(exp){const id=exp.dataset.expand;expanded.has(id)?expanded.delete(id):expanded.add(id);renderTree();}else if(f)navigate(f.dataset.folder);};
$('breadcrumbs').onclick=e=>{const b=e.target.closest('[data-path]');if(b)navigate(b.dataset.path);};
$('collapse-tree').onclick=()=>{expanded.clear();renderTree();};$('tree-toggle').onclick=()=>$('explorer').classList.toggle('tree-open');
$('up').onclick=()=>{const p=path(folder);if(p.length>1)navigate(p.at(-2).id);};
$('files').onclick=e=>{const b=e.target.closest('[data-menu]');if(b){e.stopPropagation();menu(active(b.dataset.menu),b);return;}const row=e.target.closest('[data-id]'),n=row&&active(row.dataset.id);if(!n||busy||uploadActive)return;if(n.kind==='folder')navigate(n.id);else showFile(n);};
$('files').onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('[data-id]'))e.target.click();};
$('layout').onclick=()=>{grid=!grid;$('layout').textContent=grid?'☷ Senarai':'▦ Grid';$('layout').setAttribute('aria-pressed',String(grid));renderEntries();};
$('refresh').onclick=refresh;$('more').onclick=async()=>{try{await loadList(true);}catch(e){note(e.message,true);}};
$('search-scope').onclick=()=>{globalSearch=!globalSearch;searchTerm='';renderPath();if(!globalSearch){clearPreview();loadList().catch(e=>note(e.message,true));}};
$('search').oninput=()=>{if(!globalSearch)renderEntries();};
$('search-form').onsubmit=async e=>{e.preventDefault();if(uploadActive||busy)return;searchTerm=$('search').value.trim().slice(0,100);clearPreview();if(!globalSearch){renderEntries();return;}try{await loadList();}catch(e){note(e.message,true);}};
$('new-folder').onclick=()=>edit();$('cancel').onclick=()=>$('edit-dialog').close();
$('edit-form').onsubmit=async e=>{e.preventDefault();if(busy||uploadActive)return;busy=true;$('save').disabled=true;try{const title=$('edit-name').value;if(editNode){const n=await request('efailEdit',{id:editNode.id,title,parent:$('edit-parent').value,expectedUpdatedAt:editNode.updatedAt});changeNode(n,editNode);}else{const n=await request('efailNewFolder',{id:'EF-'+crypto.randomUUID(),parent:folder,title});changeNode(n);}$('edit-dialog').close();editNode=null;note('Direktori dikemas kini.');}catch(e){if(allowed){$('edit-error').hidden=false;$('edit-error').textContent=e.message;}}finally{busy=false;$('save').disabled=false;renderPath();}};
$('upload').onclick=()=>$('file-input').click();$('upload-folder').onclick=()=>$('folder-input').click();
$('file-input').onchange=e=>{const files=[...e.target.files];e.target.value='';uploadFiles(files);};$('folder-input').onchange=e=>{const files=[...e.target.files];e.target.value='';uploadFiles(files,true);};
$('drop-zone').ondragover=e=>{if(actor?.admin&&!busy&&!uploadActive&&Array.from(e.dataTransfer.types).includes('Files')){e.preventDefault();$('drop-message').hidden=false;}};
$('drop-zone').ondragleave=e=>{if(!$('drop-zone').contains(e.relatedTarget))$('drop-message').hidden=true;};$('drop-zone').ondrop=e=>{e.preventDefault();$('drop-message').hidden=true;if(actor?.admin&&!busy&&!uploadActive)uploadFiles([...e.dataTransfer.files]);};
$('toggle-preview').onclick=()=>{setPreview(!previewVisible);if(previewVisible&&selected)$('explorer').classList.add('mobile-preview');};$('close-preview').onclick=()=>{clearPreview();setPreview(false);renderEntries();};$('expand').onclick=()=>$('preview-pane').classList.toggle('expanded');$('download').onclick=download;
document.addEventListener('click',e=>{if(focusMenu&&!focusMenu.contains(e.target)&&!e.target.closest('[data-menu]'))closeMenu();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();$('preview-pane').classList.remove('expanded');$('explorer').classList.remove('mobile-preview','tree-open');}});
$('routes-open').onclick=openRoutes;$('routes-close').onclick=()=>{if(!suppBusy)$('routes-dialog').close();};$('routes-save').onclick=saveRoutes;
$('profile-open').onclick=openProfile;$('profile-close').onclick=()=>{if(!suppBusy)$('profile-dialog').close();};$('profile-person').onchange=()=>loadProfile($('profile-person').value);
$('profile-dialog').addEventListener?.('close',()=>{profileSeq++;profileState=null;profilePhoto='';$('profile-body').replaceChildren();$('profile-person').replaceChildren();$('profile-actions').hidden=true;});
$('profile-dialog').addEventListener?.('cancel',e=>{if(suppBusy)e.preventDefault();});
$('routes-dialog').addEventListener?.('cancel',e=>{if(suppBusy)e.preventDefault();});
$('profile-body').onclick=e=>{if(!profileState?.editable||suppBusy)return;const add=e.target.closest('[data-padd]'),remove=e.target.closest('[data-premove]');if(add){const k=add.dataset.padd,box=$('profile-body').querySelector('[data-prows="'+k+'"]');if(box.children.length<(k==='courses'?80:40))box.insertAdjacentHTML('beforeend',pRow(k,{},true));}else if(remove)remove.closest('.profile-repeat').remove();else if(e.target.id==='profile-photo-remove'){profilePhoto='';paintPhoto();}};
$('profile-body').onchange=async e=>{if(e.target.id!=='profile-photo-input'||!profileState?.editable)return;const file=e.target.files?.[0];if(!file)return;const seq=profileSeq;if(file.size>163840||!['image/jpeg','image/png'].includes(file.type)){msg('profile-message','Gambar JPEG/PNG maksimum 160 KiB.',true);return;}const b64=bytesB64(await file.arrayBuffer());if(seq!==profileSeq)return;profilePhoto=b64;paintPhoto();};
$('profile-draft').onclick=()=>saveProfile('draft');$('profile-submit').onclick=()=>saveProfile('submit');
async function start(){if(starting||allowed)return;starting=true;const gen=++epoch;$('gate').textContent='Menyediakan direktori Explorer…';try{const r=await request('efailBootstrap',{index:true});if(gen!==epoch)return;actor=r.actor;system=r.system;max=r.max;part=r.part;batch=r.batch;fastUpload=r.fastUpload===true;indexSupported=r.indexSupported===true;readBatch=r.readBatch===8?8:4;cacheUid=parent.FiAuthenticatedUser?.uid||'';resetCaches();allowed=true;folder='pentadbiran';expanded=new Set(['pentadbiran']);document.querySelectorAll('.admin').forEach(x=>x.hidden=!actor.admin);let indexed=false;if(indexSupported){try{indexed=await syncIndex(r);}catch(_){indexComplete=false;}}
 if(!indexed)await loadFolders();if(gen!==epoch)return;$('gate').hidden=true;$('app').hidden=false;renderPath();if(!indexed||!paintIndex())await loadList(false,true);if(indexSupported)startIndexSync();if(typeof location!=='undefined'&&typeof URLSearchParams!=='undefined'&&new URLSearchParams(location.search||'').get('profile')==='1')openProfile().catch(e=>note(e.message,true));}catch(e){if(gen===epoch){allowed=false;clearIndex();resetCaches();allFolders.clear();entries=[];$('app').hidden=true;$('gate').hidden=false;$('gate').textContent=e.message;const btn=document.createElement('button');btn.textContent='Cuba semula';btn.onclick=start;$('gate').append(' ',btn);}}finally{if(gen===epoch)starting=false;}}
function revoke(){epoch++;allowed=false;starting=false;listSeq++;listLoading=false;cacheUid='';fastUpload=false;indexSupported=false;readBatch=4;clearIndex();resetCaches();clearPreview();closeMenu();allFolders.clear();entries=[];actor=null;system=null;busy=false;uploadQueue=[];uploadActive=false;uploadDestination='';$('upload-progress').hidden=true;$('file-input').value='';$('folder-input').value='';$('search').value='';$('app').hidden=true;$('gate').hidden=false;$('gate').textContent='Buka melalui Dashboard Guru dengan akaun MOE aktif.';if($('edit-dialog').open)$('edit-dialog').close();resetSupplement();}
window.addEventListener('message',e=>{if(parent===window||e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_EFAIL_ACCESS')return;if(e.data.allowed===true){if(allowed&&!sessionValid())revoke();start();}else revoke();});
if(parent!==window){parent.postMessage({type:'SEMAKMUR_EFAIL_REQUEST'},location.origin);setTimeout(()=>{if(!allowed&&!starting)$('gate').textContent='Akses belum disahkan. Buka semula melalui Dashboard Guru.';},9000);}else revoke();
})();
