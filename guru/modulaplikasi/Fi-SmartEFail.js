(function(){
'use strict';
const BUILD='EFAIL-V2.0-UAT',ROOTS={pentadbiran:'Pentadbiran',kurikulum:'Kurikulum',hem:'Hal Ehwal Murid',kokurikulum:'Kokurikulum'};
const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const folderIcon='<svg class="folder-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 6a2 2 0 0 1 2-2h6l2 2h8a2 2 0 0 1 2 2v1H2z"/><path d="M2 10h20v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>';
const extOf=n=>String(n.title||'').split('.').pop().toLowerCase();
const fileIcon=n=>{if(n.kind==='folder')return folderIcon;const e=extOf(n),cls=e==='pdf'?'pdf':/^doc/.test(e)?'word':/^xls/.test(e)?'excel':/^ppt/.test(e)?'slide':n.mime?.startsWith('image/')?'image':'';return '<span class="doc-icon '+cls+'">'+esc(e.slice(0,5).toUpperCase())+'</span>';};
const fmtDate=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('ms-MY',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Kuala_Lumpur'});};
const fmtSize=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1)+' MB';
let allowed=false,starting=false,epoch=0,actor=null,system=null,max=8388608,part=393216,batch=4,allFolders=new Map(),expanded=new Set(),folder='pentadbiran',entries=[],cursor='',selected=null,previewURL='',previewBlob=null,previewSeq=0,listSeq=0,grid=false,globalSearch=false,searchTerm='',busy=false,editNode=null,focusMenu=null,previewVisible=true;
let uploadQueue=[],uploadDestination='',uploadActive=false,fastUpload=false,listLoading=false,cacheUid='';
let scopedRevision=null,scopedDirectory=false,scopedTimer=0,scopedBusy=false,pdfTask=null,pdfRender=null;
let annualEnabled=false,annualView='',annualYearList=[],annualVersionView=false,annualRootMemo=null;
let indexSupported=false,indexComplete=false,indexAt=0,indexRevision=0,indexPromise=null,indexTimer=0,readBatch=4,indexRetryAt=0;
let indexNodes=new Map(),indexFolders=new Map(),indexFiles=new Map(),serverIndexVersion=null,serverIndexScope=null;
let layoutReady=false,previewLoading=false,downloadBusy=false;
const r7LayoutCache=new Map(),R7_LAYOUT_TTL=30000;
let previewLoads=new Map(),fileVersions=new Map(),accessEpoch=0;
const localConfirmed=new Map();
function confirmedRows(id){const out=[];for(const [k,c] of localConfirmed){if(Date.now()>=c.until){localConfirmed.delete(k);continue;}if(c.node.parent===id)out.push(c.node);}return out;}
function bumpFile(id){fileVersions.set(id,(fileVersions.get(id)||0)+1);}
function revokeBytes(){r7LayoutCache.clear();accessEpoch++;blobCache.clear();previewLoads.clear();fileVersions.clear();localConfirmed.clear();clearPreview();}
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
function clearIndex(){r7LayoutCache.clear();indexComplete=false;indexAt=0;indexRetryAt=0;serverIndexVersion=null;serverIndexScope=null;indexNodes.clear();indexFolders.clear();indexFiles.clear();indexRevision++;indexPromise=null;clearInterval(indexTimer);indexTimer=0;previewLoads.clear();fileVersions.clear();localConfirmed.clear();accessEpoch++;}
function indexApply(map){r7LayoutCache.clear();
 indexNodes=map;rebuildIndex();allFolders=new Map([...map].filter(([,n])=>n.kind==='folder'));indexComplete=true;indexAt=Date.now();directoryCache.clear();localConfirmed.clear();
 if(!root(folder)&&!allFolders.has(folder))folder='pentadbiran';annualFixFolder();annualToolbar();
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
  if(serverIndexScope&&serverIndexScope!==scope){revokeBytes();resetSupplement();}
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
 annualFixFolder();annualToolbar();entries=annualVersionView&&annualView==='archive'?[...indexNodes.values()].filter(n=>annualIn(n)):globalSearch&&searchTerm?[...indexNodes.values()].filter(n=>n.title.toLowerCase().includes(searchTerm.toLowerCase())&&annualIn(n)):indexRows(folder).filter(n=>annualIn(n));
 renderTree();renderPath();renderEntries();return true;
}
function startIndexSync(){
 clearInterval(indexTimer);indexTimer=setInterval(async()=>{
  if(!sessionValid()){revoke();return;}
  if(!indexSupported||busy||uploadActive||document.hidden||Date.now()<indexRetryAt||Date.now()-indexAt<INDEX_SYNC)return;
  try{if(await syncIndex())paintIndex();}catch(e){
   if(!indexFresh()&&sessionValid()){
    // A metadata revision conflict is not the same as revoked access. A file just
    // read/uploaded has its own verified timestamp; keep it until its own TTL.
    if(selected&&previewBlob&&!getBlob(selected))clearPreview();
    if(!listLoading&&!busy&&!uploadActive){
     const c=cachedDir(folder);entries=globalSearch&&searchTerm?[]:mergeRows(c?.rows||[],confirmedRows(folder)).filter(n=>n.parent===folder);cursor=c?.next||'';renderEntries();
     loadList(false,true).catch(err=>note(err.message,true));
    }
   }
  }
 },15000);
}

const DIRECTORY_TTL=120000,MAX_DIRECTORY=100,MAX_CACHE_ROWS=10000,MAX_BLOB=64*1024*1024;
const directoryCache=new Map(),blobCache=new Map();
function sessionValid(){return allowed&&!!cacheUid&&parent.FiAuthenticatedUser?.uid===cacheUid;}
function resetCaches(){r7LayoutCache.clear();directoryCache.clear();blobCache.clear();}
function cachedDir(id){const c=directoryCache.get(id);if(!c||!sessionValid()||Date.now()>=c.expires){directoryCache.delete(id);return null;}directoryCache.delete(id);directoryCache.set(id,c);return c;}
function saveDir(id,rows,next,expires=Date.now()+DIRECTORY_TTL){
 directoryCache.delete(id);if(rows.length>MAX_CACHE_ROWS)return;
 directoryCache.set(id,{rows:[...rows],next,expires});
 let count=[...directoryCache.values()].reduce((n,c)=>n+c.rows.length,0);
 while(directoryCache.size>MAX_DIRECTORY||count>MAX_CACHE_ROWS){const k=directoryCache.keys().next().value;count-=directoryCache.get(k).rows.length;directoryCache.delete(k);}
}
function mergeRows(...lists){return [...new Map(lists.flat().map(n=>[n.id,n])).values()];}
function blobKey(n){return [n.id,n.updatedAt,n.size,n.parts,n.mime,n.layoutHash||''].join('|');}
function getBlob(n){const k=blobKey(n),c=blobCache.get(k);if(!c||!sessionValid()||(indexFresh()&&(!indexNodes.has(n.id)||blobKey(indexNodes.get(n.id))!==k))||(!indexFresh()&&Date.now()-c.checkedAt>=INDEX_TTL)){blobCache.delete(k);return null;}blobCache.delete(k);blobCache.set(k,c);return c.blob;}
function putBlob(n,blob){if(!sessionValid()||blob.size!==n.size||blob.size>MAX_BLOB)return;const k=blobKey(n);blobCache.delete(k);blobCache.set(k,{blob,checkedAt:Date.now()});let bytes=[...blobCache.values()].reduce((t,c)=>t+c.blob.size,0);while(blobCache.size>40||bytes>MAX_BLOB){const key=blobCache.keys().next().value;bytes-=blobCache.get(key).blob.size;blobCache.delete(key);}}
function forgetBlob(id){bumpFile(id);for(const k of blobCache.keys())if(k.startsWith(id+'|'))blobCache.delete(k);for(const k of previewLoads.keys())if(k.startsWith(id+'|'))previewLoads.delete(k);}
function changeNode(n,old=null,removed=false){
 if(!sessionValid()||!n?.id||!n.kind)return;
 // Invalidate any in-flight listing so late results cannot undo a confirmed mutation.
 const wasLoading=listLoading;listSeq++;listLoading=false;indexRevision++;if(removed)localConfirmed.delete(n.id);else localConfirmed.set(n.id,{node:n,until:Date.now()+INDEX_TTL});
 if(indexComplete){
  if(removed)indexNodes.delete(n.id);else indexNodes.set(n.id,n);
  rebuildIndex();
 }
 if(n.kind==='folder'){if(removed)allFolders.delete(n.id);else allFolders.set(n.id,n);if(!removed)expanded.add(n.parent);}
 forgetBlob(n.id);
 const parents=new Set([old?.parent,n.parent].filter(Boolean));
 for(const id of parents){const c=cachedDir(id);if(c){const rows=c.rows.filter(x=>x.id!==n.id);if(!removed&&n.parent===id)rows.push(n);saveDir(id,rows,c.next,c.expires);}}
 if(!globalSearch||!searchTerm){const rows=entries.filter(x=>x.parent===folder&&x.id!==n.id);if(!removed&&n.parent===folder)rows.push(n);entries=mergeRows(children(folder),rows);}
 else{entries=entries.filter(x=>x.id!==n.id);if(!removed&&n.title.toLowerCase().includes(searchTerm.toLowerCase()))entries.push(n);}
 if(selected?.id===n.id)clearPreview();if(paintIndex())return;renderTree();renderPath();renderEntries();if(wasLoading&&!globalSearch&&!uploadActive)loadList(false,true).catch(e=>note(e.message,true));
}

function note(s='',error=false){$('notice').textContent=s;$('notice').hidden=!s;$('notice').classList.toggle('error',error);}
function annualRoots(){
 if(annualRootMemo&&annualRootMemo.map===allFolders&&annualRootMemo.size===allFolders.size&&annualRootMemo.view===annualView&&annualRootMemo.enabled===annualEnabled)return annualRootMemo.value;
 const rows=[...allFolders.values()].filter(n=>n.annualRoot&&ROOTS[n.annualRoot]&&Number.isInteger(n.annualYear));
 annualYearList=[...new Set(rows.map(n=>n.annualYear))].sort((a,b)=>b-a);
 const memo=value=>{annualRootMemo={map:allFolders,size:allFolders.size,view:annualView,enabled:annualEnabled,value};return value;};if(!annualEnabled)return memo(ROOTS);
 if(!annualView)annualView=String(annualYearList[0]||'legacy');
 if(annualView==='legacy')return memo(ROOTS);
 if(annualView==='archive')return memo(Object.fromEntries([...rows.filter(n=>!annualYearList.slice(0,2).includes(n.annualYear)).map(n=>[n.id,n.annualYear+' · '+ROOTS[n.annualRoot]]),...[...allFolders.values()].filter(n=>n.annualArchive||n.audience==='staffArchive').map(n=>[n.id,(n.annualArchiveType==='manual'?'Arkib Fail Manual · '+(ROOTS[n.annualArchiveUnit]||''):'Arkib Guru Tidak Aktif')+(n.annualYear?' · '+n.annualYear:' · Lama')])]));
 return memo(Object.fromEntries(rows.filter(n=>String(n.annualYear)===annualView).sort((a,b)=>Object.keys(ROOTS).indexOf(a.annualRoot)-Object.keys(ROOTS).indexOf(b.annualRoot)).map(n=>[n.id,ROOTS[n.annualRoot]])));
}
function annualIn(n,roots=annualRoots()){
 if(!annualEnabled)return true;
 if(annualVersionView&&annualView==='archive')return n.kind==='file'&&(annualVersionView==='inactive'?n.staffInactive===true:n.superseded===true);
 if(n.staffInactive&&annualView!=='archive')return false;
 if(n.superseded&&annualView!=='archive')return false;
 let p=n,seen=new Set();while(p&&!seen.has(p.id)){seen.add(p.id);if(hasOwn(roots,p.id))return true;if(p.annualArchive||p.audience==='staffArchive'||p.annualRoot)return false;if(root(p.parent))return annualView==='legacy';p=allFolders.get(p.parent);}return false;
}
function annualToolbar(){const el=$('annual-nav');el.hidden=!annualEnabled;if(!annualEnabled)return;annualRoots();el.replaceChildren();const navLabel=document.createElement('span');navLabel.className='annual-nav-label';navLabel.textContent='Tahun pengurusan';el.append(navLabel);for(const [v,label] of [...annualYearList.slice(0,2).map(y=>[String(y),String(y)]),['archive','Arkib Fail']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(annualView===v&&!annualVersionView));b.onclick=()=>switchAnnual(v);el.append(b);}if(annualView==='archive'){const b=document.createElement('button');b.type='button';b.textContent='Sejarah versi';b.setAttribute('aria-pressed',String(annualVersionView===true));b.onclick=()=>switchAnnual('archive',annualVersionView===true?false:true);el.append(b);const g=document.createElement('button');g.type='button';g.textContent='Arkib guru tidak aktif';g.setAttribute('aria-pressed',String(annualVersionView==='inactive'));g.onclick=()=>switchAnnual('archive',annualVersionView==='inactive'?false:'inactive');el.append(g);}}
function annualFixFolder(){if(!annualEnabled)return;const r=annualRoots();if(!['archive','legacy',...annualYearList.slice(0,2).map(String)].includes(annualView)){annualView=String(annualYearList[0]||'legacy');return annualFixFolder();}if(!hasOwn(r,folder)&&!annualIn(allFolders.get(folder)||{id:folder},r))folder=Object.keys(r)[0]||'';}
function switchAnnual(v,versions=false){if(busy||uploadActive||!sessionValid())return;annualView=v;annualVersionView=versions;folder=Object.keys(annualRoots())[0]||'';globalSearch=false;searchTerm='';$('search').value='';clearPreview();entries=[];expanded=new Set(folder?[folder]:[]);listSeq++;listLoading=false;annualToolbar();renderTree();renderPath();if(annualVersionView){if(!paintIndex()){entries=[];renderEntries();syncIndex().then(ok=>{if(ok&&sessionValid())paintIndex();}).catch(e=>note(e.message,true));}return;}if(!folder){renderEntries();return;}loadList().catch(e=>note(e.message,true));}
function root(id){return Object.prototype.hasOwnProperty.call(ROOTS,id);}
function path(id){const virtual=annualRoots();const arr=[],seen=new Set();let p=id;while(p&&!root(p)&&!seen.has(p)){if(annualEnabled&&hasOwn(virtual,p)){arr.unshift({id:p,title:virtual[p],kind:'folder'});return arr;}seen.add(p);const n=allFolders.get(p);if(!n)break;arr.unshift(n);p=n.parent;}if(root(p))arr.unshift({id:p,title:ROOTS[p],kind:'folder'});return arr;}
function label(id){return path(id).map(n=>n.title).join(' / ')||'Direktori';}
function active(n){return visibleEntries().find(x=>x.id===n);}
function guard(g){if(!sessionValid()||g!==epoch)throw Error('Sesi berubah.');}
async function request(operation,body={}){
 const gen=epoch,u=parent.FiAuthenticatedUser?.uid;
 if(!u||typeof parent.FiDashboard?.oprRequest!=='function')throw Error('Buka melalui Dashboard Guru terkini.');
 let r;try{r=await parent.FiDashboard.oprRequest({operation,...body},u,window);}catch(e){if(gen===epoch&&/Sesi guru tidak sah|Akaun bukan guru aktif|Ruang kerja OPR ditutup|Akses modul tidak sah/i.test(String(e.message))&&typeof revoke==='function')revoke();if(/tidak disokong/i.test(String(e.message)))throw Error('Smart e-Fail belum deploy. Semak pemasangan versi rasmi.');throw e;}
 if(gen!==epoch||parent.FiAuthenticatedUser?.uid!==u)throw Error('Sesi berubah.');
 if(r?.build!==BUILD||r.revision!=='BB-0103-R7')throw Error('Fi-Sync belum menggunakan BB0103 R7.');return r;
}
async function loadFolders(){
 let next='',map=new Map(),pages=0;
 do{const r=await request('efailFolders',{cursor:next});if(!Array.isArray(r.nodes)||++pages>200)throw Error('Direktori terlalu besar untuk dibuka dalam satu sesi.');r.nodes.forEach(n=>map.set(n.id,n));next=r.next||'';}while(next);
 allFolders=map;
 if(!root(folder)&&!allFolders.has(folder)){folder='pentadbiran';}
 annualFixFolder();annualToolbar();path(folder).forEach(n=>expanded.add(n.id));renderTree();
}
function nameSort(a,b){const date=n=>/^\d{2}\/\d{2}\/\d{4}$/.test(n.title)?n.title.split('/').reverse().join('-'):'';const ad=date(a),bd=date(b);return ad&&bd?bd.localeCompare(ad):a.title.localeCompare(b.title,'ms',{numeric:true,sensitivity:'base'});}
function children(id){return (indexFresh()?[...(indexFolders.get(id)?.values()||[])]:[...allFolders.values()].filter(n=>n.parent===id)).filter(n=>annualIn(n)).sort(nameSort);}
function renderTree(){
 const walk=(n,depth,seen)=>{if(depth>24||seen.has(n.id))return '';const c=children(n.id),open=expanded.has(n.id),isRoot=root(n.id),indent=Math.min(depth,12)*14,branch=new Set([...seen,n.id]);
 return '<div class="tree-row '+(folder===n.id?'active':'')+'" style="padding-left:'+indent+'px"><button class="tree-expander" data-expand="'+esc(n.id)+'" aria-expanded="'+open+'" aria-label="'+(open?'Tutup':'Buka')+' cabang" '+(c.length?'':'disabled')+'>'+(c.length?(open?'⌄':'›'):'')+'</button><button class="node-label" data-folder="'+esc(n.id)+'" title="'+esc(n.title)+'">'+folderIcon+'<span>'+esc(n.title)+'</span></button></div>'+(open?c.map(x=>walk(x,depth+1,branch)).join(''):'');
 };
 $('tree').innerHTML=Object.entries(annualRoots()).map(([id,title])=>walk({id,title},0,new Set())).join('');
}
function renderPath(){
 const items=path(folder);
 $('breadcrumbs').innerHTML=(annualEnabled?'<span class="annual-crumb">'+esc(annualView==='archive'?'Arkib Fail':annualView==='legacy'?'Semakan fail lama':annualView)+'</span><span class="crumb-arrow">›</span>':'')+items.map((n,i)=>(i?'<span class="crumb-arrow">›</span>':'')+'<button data-path="'+esc(n.id)+'" title="'+esc(n.title)+'">'+esc(n.title)+'</button>').join('');
 $('up').disabled=items.length<2||busy||uploadActive;document.querySelectorAll('.admin').forEach(x=>x.disabled=busy||uploadActive||Boolean(globalSearch&&searchTerm)||(annualEnabled&&(annualView==='archive'||annualView==='legacy')));$('routes-open').hidden=annualEnabled||!actor?.admin;$('annual-open').hidden=!annualEnabled||!actor?.admin;$('annual-open').disabled=busy||uploadActive;
 $('folder-title').textContent=globalSearch&&searchTerm?'Hasil carian semua direktori':(items.at(-1)?.title||'Direktori');
 $('search-scope').textContent=globalSearch?'Semua ✓':'Semua';$('search-scope').setAttribute('aria-pressed',String(globalSearch));
 $('search').placeholder=globalSearch?'Cari semua direktori…':'Cari dalam folder…';
}
function visibleEntries(){const q=(!globalSearch?$('search').value:'').trim().toLowerCase();return entries.filter(n=>annualIn(n)&&(annualVersionView||globalSearch&&searchTerm||n.parent===folder)&&(!q||n.title.toLowerCase().includes(q))).sort((a,b)=>Number(b.kind==='folder')-Number(a.kind==='folder')||nameSort(a,b)||String(b.createdAt).localeCompare(String(a.createdAt)));}
function entryInfo(n){if(n.kind==='folder')return 'Folder';if(n.documentMode==='layout')return 'Dokumen sistem · '+(n.version||'')+(n.restricted?' · Terhad':'');if(n.source==='jadual')return n.archiveStatus==='DITERBITKAN'?'PDF · Rasmi':'PDF · Draf';if(n.source==='biodata'||n.source==='profile')return 'PDF · '+n.version+(n.restricted?' · Terhad':'');return extOf(n).toUpperCase()+' · '+fmtSize(n.size);}
function renderEntries(){
 const rows=visibleEntries(),searching=globalSearch&&searchTerm;
 $('folder-count').textContent=rows.length+' item'+(cursor?' · lebih banyak tersedia':'');
 $('status').textContent=(searching?'Carian semua direktori':label(folder))+' · '+rows.length+' item'+(indexFresh()?' · Sedia':listLoading?' · menyemak fail…':'');
 $('more-wrap').hidden=!cursor;
 if(!rows.length&&listLoading){$('files').innerHTML='<div class="empty-files">Membaca fail dalam folder…</div>';return;}
 if(!rows.length){$('files').innerHTML='<div class="empty-files">'+folderIcon+'<b>'+(searching||$('search').value?'Tiada hasil dalam halaman ini':'Folder ini kosong')+'</b><span>'+(searching||$('search').value?'Cuba kata kunci lain atau Muat lagi.':actor?.admin?'Tambah folder atau muat naik fail.':'Fail akan dipaparkan selepas didaftarkan.')+'</span></div>';return;}
 const sub=n=>n.source==='jadual'||n.source==='biodata'||n.source==='profile'?entryInfo(n):searching?label(n.parent):n.kind==='file'?'Fail sekolah':'';
 const menu=n=>actor?.admin&&!n.locked&&(!annualEnabled||/^\d{4}$/.test(annualView))?'<button class="edit-entry" data-menu="'+esc(n.id)+'" title="Tindakan '+esc(n.title)+'" aria-label="Tindakan">⋯</button>':'';
 if(grid)$('files').innerHTML='<div class="grid-files">'+rows.map(n=>'<div tabindex="0" role="button" class="grid-entry '+(selected?.id===n.id?'selected':'')+'" data-id="'+esc(n.id)+'">'+fileIcon(n)+'<b title="'+esc(n.title)+'">'+esc(n.title)+'</b><small>'+esc(entryInfo(n))+'</small>'+menu(n)+'</div>').join('')+'</div>';
 else $('files').innerHTML='<table class="list"><thead><tr><th class="name">Nama</th><th class="kind">Jenis</th><th class="date">Diubah</th><th class="more-col"></th></tr></thead><tbody>'+rows.map(n=>'<tr tabindex="0" data-id="'+esc(n.id)+'" class="'+(selected?.id===n.id?'selected':'')+'"><td class="name"><div class="file-label">'+fileIcon(n)+'<div><b title="'+esc(n.title)+'">'+esc(n.title)+'</b>'+(sub(n)?'<small>'+esc(sub(n))+'</small>':'')+'</div></div></td><td class="kind" title="'+esc(entryInfo(n))+'">'+esc(n.kind==='folder'?'Folder':n.documentMode==='layout'?'Layout':extOf(n).toUpperCase())+'</td><td class="date">'+esc(fmtDate(n.updatedAt))+'</td><td class="more-col">'+menu(n)+'</td></tr>').join('')+'</tbody></table>';
}
function clearPreview(){previewSeq++;layoutReady=false;previewLoading=false;$('download').textContent='↓ Muat turun';if(pdfRender){try{pdfRender.cancel();}catch(_){}pdfRender=null;}if(pdfTask){try{Promise.resolve(pdfTask.destroy()).catch(()=>{});}catch(_){}pdfTask=null;}if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';previewBlob=null;selected=null;$('preview-content').replaceChildren();const d=document.createElement('div');d.className='empty-preview';d.innerHTML='<span>▤</span><strong>Pilih satu dokumen</strong><small>Pratonton fail akan dipaparkan di sini.</small>';$('preview-content').append(d);$('preview-actions').hidden=true;$('download').disabled=true;$('explorer').classList.remove('mobile-preview');$('preview-pane').classList.remove('expanded');}
function setPreview(on){previewVisible=on;$('explorer').classList.toggle('no-preview',!on);$('toggle-preview').setAttribute('aria-pressed',String(on));if(!on)$('explorer').classList.remove('mobile-preview');}
async function loadList(append=false,force=false){if(annualEnabled&&(!folder||annualVersionView)){if(indexFresh())paintIndex();else{entries=[];renderEntries();}return;}
 if(!sessionValid())return;
 if(!append&&!force&&paintIndex())return;
 const seq=++listSeq,loc=folder,term=searchTerm,search=Boolean(globalSearch&&term),cur=append?cursor:'';
 const live=()=>seq===listSeq&&sessionValid()&&folder===loc&&Boolean(globalSearch&&searchTerm)===search&&searchTerm===term;
 if(!append&&!search&&!force){const c=cachedDir(loc);if(c){entries=mergeRows(children(loc),c.rows.filter(n=>n.parent===loc),confirmedRows(loc));cursor=c.next;listLoading=false;renderPath();renderEntries();return;}}
 // Clear former-folder rows synchronously. Retain only verified same-folder rows while checking.
 if(!append){const own=(!search?entries.filter(n=>n.parent===loc):[]);entries=search?[]:mergeRows(children(loc),own,confirmedRows(loc));cursor='';}
 listLoading=true;renderPath();renderEntries();
 // Never await an entire metadata refresh before switching the list. Query just this folder on cache miss.
 if(indexSupported&&!append&&!force&&Date.now()>=indexRetryAt&&!indexPromise){
  syncIndex().then(ok=>{if(ok&&sessionValid())paintIndex();}).catch(()=>{});
 }
 try{
  const r=await request(search?'efailSearch':'efailList',search?{term,cursor:cur}:{parent:loc,cursor:cur});
  if(!live())return;
  if(!Array.isArray(r.nodes))throw Error('Respons direktori tidak sah.');
  if(!search&&r.nodes.some(n=>n.parent!==loc))throw Error('Respons direktori tidak sepadan dengan folder dipilih.');
  if(!search){
   if(!append&&!r.next){const known=new Set(r.nodes.filter(n=>n.kind==='folder').map(n=>n.id));let gone=children(loc).filter(n=>!known.has(n.id)).map(n=>n.id);
    while(gone.length){const id=gone.pop();gone.push(...children(id).map(n=>n.id));allFolders.delete(id);expanded.delete(id);directoryCache.delete(id);}
   }
   for(const n of r.nodes)if(n.kind==='folder')allFolders.set(n.id,n);
  }
  entries=mergeRows(append?entries:[],search?[]:children(loc),r.nodes);if(!search)entries=entries.filter(n=>n.parent===loc);cursor=r.next||'';listLoading=false;
  if(!search){if(!r.next)for(const [id,c] of localConfirmed)if(c.node.parent===loc)localConfirmed.delete(id);saveDir(loc,entries,cursor);}renderTree();renderPath();renderEntries();
 }catch(e){if(live()){listLoading=false;cursor='';renderEntries();throw e;}}
}
async function navigate(id){if(annualEnabled&&(annualVersionView||(!hasOwn(annualRoots(),id)&&!annualIn(allFolders.get(id)||{id}))))return;if(!sessionValid()){revoke();return;}if(busy||uploadActive||(!root(id)&&!allFolders.has(id)))return;listSeq++;folder=id;entries=[];cursor='';listLoading=false;closeMenu();note('');$('files').scrollTop=0;searchTerm='';globalSearch=false;$('search').value='';path(id).forEach(n=>expanded.add(n.id));clearPreview();$('explorer').classList.remove('tree-open');renderTree();renderPath();try{await loadList();}catch(e){if(allowed)note(e.message,true);}}
async function refresh(){if(!sessionValid()){revoke();return;}if(busy||uploadActive)return;busy=true;listSeq++;resetCaches();localConfirmed.clear();clearPreview();entries=[];cursor='';listLoading=true;renderEntries();try{note('');if(indexSupported){indexRevision++;indexComplete=false;indexAt=0;indexPromise=null;try{if(await syncIndex()&&paintIndex())return;}catch(_){indexComplete=false;}}await loadFolders();await loadList(false,true);}catch(e){if(allowed)note(e.message,true);}finally{busy=false;renderPath();}}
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
 guard(gen);const access=accessEpoch,version=fileVersions.get(n.id)||0,hit=getBlob(n);if(hit){await verifyFile(n,gen);return hit;}
 const key=blobKey(n),existing=previewLoads.get(key);if(existing)return existing;
 const task=(async()=>{
  let pos=0,parts=[],total=0;
  do{
   guard(gen);
   let r;
   try{r=await request('efailRead',{id:n.id,start:pos,...(readBatch>4&&n.source!=='upload'?{bulk:true}:{})});}
   catch(e){guard(gen);if(readBatch<=4||/akses|tidak tersedia|sesi|checksum|tidak sah/i.test(String(e.message)))throw e;readBatch=4;r=await request('efailRead',{id:n.id,start:pos});}
   guard(gen);
   if(r.id!==n.id||r.mime!==n.mime||r.total!==n.parts||r.size!==n.size||!Array.isArray(r.parts)||r.next<=pos||r.next>n.parts||r.next!==pos+r.parts.length)throw Error('Respons fail tidak sepadan.');
   for(const p of r.parts){const b=binary(p);parts.push(b);total+=b.length;if(total>n.size)throw Error('Saiz fail tidak sepadan.');}
   pos=r.next;
  }while(pos<n.parts);
  if(total!==n.size)throw Error('Saiz fail tidak sepadan.');
  const blob=new Blob(parts,{type:n.mime});guard(gen);if(access!==accessEpoch||(fileVersions.get(n.id)||0)!==version)throw Error('Fail atau akses telah berubah. Sila buka semula.');
  if(indexFresh()&&(!indexNodes.has(n.id)||blobKey(indexNodes.get(n.id))!==key))throw Error('Fail telah berubah. Muat semula.');
  if(!n.restricted)putBlob(n,blob);return blob;
 })();previewLoads.set(key,task);
 try{return await task;}finally{if(previewLoads.get(key)===task)previewLoads.delete(key);}
}
async function verifyFile(n,gen){const r=await request('efailRead',{id:n.id,metaOnly:true,pathHint:r7PathHint(n)});guard(gen);if(!r.node||blobKey(r.node)!==blobKey(n))throw Error('Fail atau akses telah berubah. Sila buka semula.');return r.node;}
function startScopedSync(){clearInterval(scopedTimer);scopedTimer=setInterval(async()=>{if(!sessionValid()){revoke();return;}if(document.hidden||busy||uploadActive||listLoading||scopedBusy)return;scopedBusy=true;const gen=epoch,seq=previewSeq,n=selected;try{let r;try{r=await request('efailBootstrap',{index:true});}catch(e){if(!/Indeks berubah/.test(String(e.message)))throw e;r=await request('efailBootstrap',{});}guard(gen);const before=JSON.stringify(actor);actor=r.actor;document.querySelectorAll('.admin').forEach(x=>x.hidden=!actor.admin);if(before!==JSON.stringify(actor)){revokeBytes();resetSupplement();}if(n&&seq===previewSeq)try{await verifyFile(n,gen);}catch(e){if(seq===previewSeq){forgetBlob(n.id);clearPreview();note(e.message,true);}}if(before!==JSON.stringify(actor)||scopedRevision!==r.structureRevision){directoryCache.clear();await loadFolders();guard(gen);await loadList(false,true);scopedRevision=r.structureRevision;}}catch(e){if(gen===epoch&&allowed){revokeBytes();note('Semakan akses gagal. Muat semula direktori.',true);}}finally{if(gen===epoch)scopedBusy=false;}},90000);}
// Optional self-hosted PDF.js. No CDN, no third-party viewer or document transfer.
async function renderPdf103(n,seq){
 const area=$('preview-content'),alive=()=>seq===previewSeq&&sessionValid();
 const fallback=()=>{if(!alive())return;const link=document.createElement('a');link.href=previewURL;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Buka PDF dalam pelayar';link.className='pdf-open-link';area.append(link);const obj=document.createElement('object');obj.type='application/pdf';obj.data=previewURL;const msg=document.createElement('p');msg.textContent='Jika paparan kosong, cuba Buka PDF dalam pelayar atau Muat turun.';obj.append(msg);area.append(obj);};
 let lib;try{lib=await import('./vendor/pdfjs/build/pdf.mjs');}catch(_){fallback();return;}if(!alive())return;
 try{lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/build/pdf.worker.mjs',location.href).href;const data=new Uint8Array(await previewBlob.arrayBuffer());if(!alive())return;const task=lib.getDocument({data,isEvalSupported:false,enableXfa:false,disableFontFace:false, cMapUrl:new URL('./vendor/pdfjs/cmaps/',location.href).href,cMapPacked:true,standardFontDataUrl:new URL('./vendor/pdfjs/standard_fonts/',location.href).href,wasmUrl:new URL('./vendor/pdfjs/wasm/',location.href).href});pdfTask=task;const doc=await task.promise;if(!alive())return;let pageNum=1,zoom=1,rendering=false;const bar=document.createElement('div');bar.className='pdf-tools';const btn=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;bar.append(b);return b;};const status=document.createElement('span');status.textContent='1 / '+doc.numPages;const wrap=document.createElement('div');wrap.className='pdf-canvas-wrap';const canvas=document.createElement('canvas');wrap.append(canvas);const update=async()=>{if(!alive()||rendering)return;rendering=true;try{const page=await doc.getPage(pageNum);if(!alive())return;const base=page.getViewport({scale:1}),scale=Math.min(2,Math.max(.3,(wrap.clientWidth||300)/base.width))*zoom,ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(4000000/(base.width*base.height*scale*scale)));const vp=page.getViewport({scale:scale*ratio});canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);canvas.style.width=Math.ceil(base.width*scale)+'px';canvas.style.height='auto';pdfRender=page.render({canvasContext:canvas.getContext('2d'),viewport:vp});await pdfRender.promise;if(alive())status.textContent=pageNum+' / '+doc.numPages;}catch(e){if(alive())status.textContent='Halaman gagal dipaparkan';}finally{rendering=false;}};btn('‹',()=>{if(pageNum>1&&!rendering){pageNum--;update();}});bar.append(status);btn('›',()=>{if(pageNum<doc.numPages&&!rendering){pageNum++;update();}});btn('−',()=>{if(!rendering){zoom=Math.max(.6,zoom-.2);update();}});btn('+',()=>{if(!rendering){zoom=Math.min(2,zoom+.2);update();}});area.append(bar,wrap);await update();}catch(e){if(alive()){if(pdfTask){try{await pdfTask.destroy();}catch(_){}pdfTask=null;}fallback();}}
}

function r7PathHint(n){return path(n.parent).map(x=>x.id).filter(x=>/^EF-[\w-]{8,88}$/.test(x));}
function r7Cacheable(n){if(!indexFresh()||n.restricted||n.audience!=='all'||!indexNodes.has(n.id)||blobKey(indexNodes.get(n.id))!==blobKey(n))return false;let id=n.parent,seen=new Set();while(!root(id)){if(seen.has(id)||seen.size>=24)return false;seen.add(id);const p=indexNodes.get(id);if(!p||p.audience!=='all'||p.kind!=='folder')return false;id=p.parent;}return true;}
async function r7Snapshot(n){const key=[cacheUid,serverIndexScope,serverIndexVersion,blobKey(n),n.templateVersion].join('|'),hit=r7LayoutCache.get(key);if(hit&&r7Cacheable(n)&&Date.now()-hit.at<R7_LAYOUT_TTL)return hit.result;r7LayoutCache.delete(key);const gen=epoch,access=accessEpoch,started=performance.now();const result=await request('efailRead',{id:n.id,documentAction:'layout',pathHint:r7PathHint(n)});guard(gen);if(access!==accessEpoch||!sessionValid())throw Error('Skop akses berubah.');if(result.id!==n.id||!result.snapshot||result.snapshot.schema!==1||result.templateVersion!==n.templateVersion||result.hash!==n.layoutHash)throw Error('Snapshot dokumen tidak sepadan.');if(r7Cacheable(n)){r7LayoutCache.set(key,{result,at:Date.now()});while(r7LayoutCache.size>40)r7LayoutCache.delete(r7LayoutCache.keys().next().value);}console.debug('e-Fail snapshot read ms',Math.round(performance.now()-started));return result;}
const r7Brand={school:new URL('../../assets/branding/v1/logo-sekolah.png',document.baseURI).href,slogan:new URL('../../assets/branding/v1/logo-slogan.jpg',document.baseURI).href};
async function showFile(n){
 if(!sessionValid()){revoke();return;}
 if(selected&&blobKey(selected)===blobKey(n)&&(previewLoading||layoutReady||previewBlob)){setPreview(true);$('explorer').classList.add('mobile-preview');return;}
 clearPreview();selected=n;previewLoading=true;setPreview(true);$('explorer').classList.add('mobile-preview');renderEntries();const seq=++previewSeq;
 $('preview-content').innerHTML='<div class="empty-preview">Memuatkan '+esc(n.title)+'…</div>';$('preview-actions').hidden=false;$('preview-meta').textContent=entryInfo(n);$('download').disabled=true;
 try{if(n.documentMode==='layout'){const r=await r7Snapshot(n);if(seq!==previewSeq||!sessionValid())return;if(typeof ef103RenderDocumentV1!=='function')throw Error('Template R7 belum dipasang.');const html=ef103RenderDocumentV1(r.snapshot,r7Brand);const frame=document.createElement('iframe');frame.className='layout-frame';frame.title=n.title;frame.setAttribute('sandbox','');frame.setAttribute('referrerpolicy','no-referrer');frame.srcdoc=html.replace('<head>',`<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: ${new URL('.',r7Brand.school).href}; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`);$('preview-content').replaceChildren(frame);layoutReady=true;$('download').textContent='↓ Simpan PDF';$('download').disabled=false;return;}const cached=await fetchPreviewBlob(n);if(seq!==previewSeq||!sessionValid())return;previewBlob=cached;previewURL=URL.createObjectURL(previewBlob);
 $('preview-content').replaceChildren();const heading=document.createElement('h3');heading.textContent=n.title;$('preview-content').append(heading);$('download').disabled=false;
 const ext=extOf(n);
 if(n.mime==='application/pdf'){await renderPdf103(n,seq);}
 else if(['image/png','image/jpeg','image/gif','image/webp'].includes(n.mime)){const img=document.createElement('img');img.alt=n.title;img.onerror=()=>{if(seq===previewSeq)hint('Imej tidak dapat dirender. Gunakan Muat turun fail asal.');};img.src=previewURL;$('preview-content').append(img);}
 else if(n.mime==='text/plain'||n.mime==='text/csv'){const s=await previewBlob.slice(0,300000).text();if(seq!==previewSeq)return;pre(s);if(n.size>300000)hint('Pratonton terhad kepada bahagian pertama.');}
 else if(/^audio\//.test(n.mime)||/^video\//.test(n.mime)){const media=document.createElement(n.mime.startsWith('audio')?'audio':'video');media.controls=true;media.src=previewURL;media.style.maxWidth='100%';$('preview-content').append(media);}
 else if(['docx','xlsx','pptx','odt','ods','odp'].includes(ext)){hint('Pratonton ringkas teks/jadual; susun atur sebenar tersedia dalam fail asal.');try{const t=await officeText(previewBlob,ext);if(seq===previewSeq)pre(t.slice(0,60000)||'Tiada teks untuk dipaparkan.');}catch(e){if(seq===previewSeq)hint('Pratonton format ini tidak tersedia. Muat turun fail asal.');}}
 else hint('Format ini boleh dimuat turun. Pratonton penuh tidak tersedia pada pelayar.');
 }catch(e){if(seq===previewSeq&&allowed){forgetBlob(n.id);$('preview-content').replaceChildren();hint(e.message);}}finally{if(seq===previewSeq)previewLoading=false;}
}
async function download(){if(!sessionValid()){revoke();return;}if(!selected||downloadBusy)return;const n=selected,seq=previewSeq;if(n.documentMode==='layout'){if(!layoutReady)return;downloadBusy=true;$('download').disabled=true;$('download').textContent='Menjana PDF…';try{const r=await request('efailRead',{id:n.id,documentAction:'pdf',pathHint:r7PathHint(n)});if(seq!==previewSeq||!sessionValid())return;if(r.id!==n.id||r.mime!=='application/pdf'||typeof r.pdf!=='string')throw Error('PDF tidak sah.');const raw=binary(r.pdf);if(raw.length!==r.size||raw.length>max||String.fromCharCode(...raw.slice(0,5))!=='%PDF-')throw Error('PDF tidak lengkap.');const url=URL.createObjectURL(new Blob([raw],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=n.title;a.rel='noopener';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){if(seq===previewSeq)note(e.message,true);}finally{downloadBusy=false;if(seq===previewSeq&&sessionValid()){$('download').disabled=false;$('download').textContent='↓ Simpan PDF';}}return;}if(!previewBlob||!previewURL)return;downloadBusy=true;try{await verifyFile(n,epoch);if(seq!==previewSeq||!sessionValid())return;const a=document.createElement('a');a.href=previewURL;a.download=n.title;a.rel='noopener';document.body.append(a);a.click();a.remove();}catch(e){if(seq===previewSeq){forgetBlob(n.id);clearPreview();note(e.message,true);}}finally{downloadBusy=false;}}
function closeMenu(){focusMenu?.remove();focusMenu=null;}
function edit(n=null){
 if(!actor?.admin||busy||uploadActive||!n&&globalSearch&&searchTerm)return;closeMenu();editNode=n;$('edit-heading').textContent=n?'Tukar nama / pindah':'Folder baharu';$('edit-location').textContent='Dalam: '+label(n?.parent||folder);$('edit-name').value=n?.title||'';$('edit-parent-label').hidden=!n;$('edit-parent').hidden=!n;$('edit-error').hidden=true;
 if(n){const options=[...Object.keys(annualRoots()).map(id=>({id,title:annualRoots()[id]})),...allFolders.values()].filter(x=>!annualEnabled||hasOwn(annualRoots(),x.id)||annualIn(x)).filter(x=>x.id!==n.id&&!path(x.id).some(p=>p.id===n.id));$('edit-parent').innerHTML=options.map(x=>'<option value="'+esc(x.id)+'">'+esc(label(x.id))+'</option>').join('');$('edit-parent').value=n.parent;}
 $('edit-dialog').showModal();$('edit-name').focus();
}
async function archive(n){closeMenu();if(!actor?.admin||busy||uploadActive||!confirm('Arkibkan '+n.title+'? Fail asal dan sejarah tidak dipadam. Folder kosong sahaja boleh diarkibkan.'))return;busy=true;try{const r=await request('efailArchive',{id:n.id,expectedUpdatedAt:n.updatedAt});if(annualEnabled)changeNode(r,n);else changeNode(n,n,true);note('Entri diarkibkan tanpa memadam kandungan.');}catch(e){if(allowed)note(e.message,true);}finally{busy=false;renderPath();}}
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
 if(fastUpload&&count<=batch){const parts=await encode(0,count);guard(gen);$('progress').removeAttribute('value');$('upload-detail').textContent='Menghantar '+fmtSize(file.size)+' · menunggu pengesahan simpanan…';const result=await retry('efailUploadBegin',{...q,parts});if(!result.done||!result.node)throw Error('Pengesahan muat naik pantas tidak lengkap.');publish(result.node);return;}
 $('upload-detail').textContent='Mendaftarkan fail…';const state=await retry('efailUploadBegin',q);
 if(state.done){publish(await retry('efailUploadFinish',{id:item.id}));return;}
 let start=state.received;while(start<state.count){guard(gen);const b64=await encode(start,Math.min(state.count,start+batch));guard(gen);
 $('upload-detail').textContent='Menghantar bahagian '+(start+1)+' / '+state.count+'…';const r=await retry('efailUploadParts',{id:item.id,start,parts:b64});if(!Number.isInteger(r.received)||r.received<=start||r.received>state.count)throw Error('Turutan muat naik tidak sepadan.');start=r.received;
 $('progress').value=((index+start/state.count)/total)*100;$('upload-detail').textContent=fmtSize(Math.min(file.size,start*part))+' / '+fmtSize(file.size);
 }
 $('upload-detail').textContent='Mengesahkan dan menyimpan…';publish(await retry('efailUploadFinish',{id:item.id}));
}
async function uploadFiles(files,folderMode=false){
 if(!actor?.admin||uploadActive||busy||!allowed||!files.length||annualEnabled&&!/^\d{4}$/.test(annualView))return;if(globalSearch&&searchTerm){note('Pilih folder sebenar sebelum memuat naik.',true);return;}
 const gen=epoch,dest=folder;
 if(files.length>300){note('Pilih maksimum 300 fail setiap kumpulan.',true);return;}
 uploadActive=true;uploadDestination=dest;uploadQueue=Array.from(files).map(file=>({file,id:'EF-'+crypto.randomUUID(),path:folderMode?(file.webkitRelativePath||'').split('/').slice(0,-1):[]}));
 const map=new Map(),errors=[];let ok=0;
 $('upload-progress').hidden=false;$('progress').value=0;document.querySelectorAll('.admin').forEach(x=>x.disabled=true);renderPath();
 try{for(const [i,item] of uploadQueue.entries()){guard(gen);$('upload-title').textContent='Muat naik '+(i+1)+' / '+uploadQueue.length+' · '+item.file.name;$('upload-detail').textContent='Menyediakan fail…';try{await uploadOne(item,dest,map,gen,i,uploadQueue.length);ok++;}catch(e){if(!allowed||gen!==epoch)throw e;errors.push(item.file.name+': '+e.message);}$('progress').value=(i+1)/uploadQueue.length*100;}
 if(gen!==epoch||!allowed)return;note(ok+' fail berjaya dimuat naik ke '+label(dest)+(errors.length?'\n'+errors.length+' gagal:\n'+errors.slice(0,8).join('\n'):'')+(errors.length>8?'\n… dan '+(errors.length-8)+' yang lain.':''),!!errors.length);
 }catch(e){if(gen===epoch&&allowed)note(e.message,true);}finally{if(gen===epoch){uploadQueue=[];uploadDestination='';uploadActive=false;$('upload-progress').hidden=true;document.querySelectorAll('.admin').forEach(x=>x.disabled=false);renderPath();}}
}
let routeState=null,suppBusy=false;
function resetSupplement(){r5State=null;r5Audit=null;r5Busy=false;if($('r5-dialog')?.open)$('r5-dialog').close();$('r5-body')?.replaceChildren();annualState=null;annualSource=null;annualBusy=false;if($('annual-dialog')?.open)$('annual-dialog').close();$('annual-body').replaceChildren();msg('annual-message','');routeState=null;suppBusy=false;if($('routes-dialog')?.open)$('routes-dialog').close();$('routes-body').replaceChildren();}
function msg(id,s,error=false){$(id).textContent=s;$(id).classList.toggle('error',error);}
async function openRoutes(){
 if(!sessionValid()||!actor?.admin||suppBusy)return;
 $('routes-dialog').showModal();$('routes-body').textContent='Memuatkan tetapan…';$('routes-save').disabled=true;
 try{const r=await request('efailRouteGet');if(!$('routes-dialog').open||!sessionValid())return;routeState=r;
 const folders=[...Object.keys(annualRoots()).map(id=>({id,title:annualRoots()[id]})),...allFolders.values()].filter(n=>!annualEnabled||hasOwn(annualRoots(),n.id)||annualIn(n)).filter(n=>!['jadual','biodata','profile'].includes(n.source)).sort((a,b)=>label(a.id).localeCompare(label(b.id),'ms'));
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
// R4 annual administration; existing authenticated OPR route, no new public endpoint.
let annualState=null,annualSource=null,annualBusy=false;
const annualChecks=[['staff','Master Staf disahkan'],['timetable','Jadual Waktu Rasmi disahkan'],['committees','Pengisian jawatankuasa dimuktamadkan'],['specialDuties','Tugas khas dimuktamadkan'],['approval','Pengesahan pentadbir selesai']];
function annualDialogRender(){const st=annualState;if(!st)return;const body=$('annual-body');
 body.innerHTML='<div class="annual-section"><h3>Pengurusan '+esc(st.year)+'</h3><div class="annual-status">'+(st.published?'Penerbitan automatik aktif':'Persediaan · Biodata ditahan')+'</div>'+(st.publishedAt?'<p class="subtle">Penerbitan terakhir: '+esc(fmtDate(st.publishedAt))+'</p>':'')+'<p>Jadual Perdana dan Pra memerlukan pengesahan berasingan. Worker menyediakan snapshot layout; PDF dijana hanya apabila diminta.</p></div>'+
 '<div class="annual-section"><h3>Pengesahan biodata</h3><label>Folder destinasi biodata</label><select id="annual-dest"><option value="">Pilih folder destinasi</option>'+ (st.folders||[]).map(f=>'<option value="'+esc(f.id)+'">'+esc(f.path)+'</option>').join('')+'</select><button id="annual-verify" type="button">Semak sumber</button><div class="annual-source" id="annual-source"></div>'+(st.published?'<p>Fail sedia ada kekal. Tahan penerbitan jika pengisian sedang disusun semula.</p><div class="annual-buttons"><button id="annual-hold" type="button">Tahan penerbitan</button></div>':'<div class="annual-checks">'+annualChecks.map(([k,t])=>'<label><input type="checkbox" data-annual-check="'+k+'">'+esc(t)+'</label>').join('')+'</div><div class="annual-buttons"><button id="annual-publish" type="button" class="primary" disabled>Muktamadkan &amp; Terbitkan</button></div>')+'</div>'+
 (st.nextYear?'<div class="annual-section"><h3>Buka tahun pengurusan '+esc(st.nextYear)+'</h3><p>Tahun yang lebih lama berpindah ke paparan arkib. Fail asal tidak dipadam. Biodata tahun baharu bermula dalam status Persediaan.</p><div class="annual-buttons"><button id="annual-next" type="button">Buka '+esc(st.nextYear)+'</button></div></div>':'');
 if($('annual-dest')){$('annual-dest').value=st.folderId||'';$('annual-dest').disabled=st.published;$('annual-dest').onchange=annualButtons;} $('annual-verify').onclick=annualVerify;if($('annual-hold'))$('annual-hold').onclick=()=>annualMutate('hold');if($('annual-publish'))$('annual-publish').onclick=()=>annualMutate('publish');if($('annual-next'))$('annual-next').onclick=()=>annualMutate('openNext');
 body.querySelectorAll('[data-annual-check]').forEach(x=>x.onchange=annualButtons);annualRenderSource();annualButtons();}
function annualRenderSource(){const el=$('annual-source');if(!el)return;el.replaceChildren();if(!annualSource){el.textContent='Semak sumber sebelum penerbitan.';return;}for(const v of [annualSource.verified?'Sumber dapat disahkan.':'Sumber belum lengkap.',annualSource.jwStatus,annualSource.manualStatus,'Guru layak: '+annualSource.eligible]){const p=document.createElement('p');p.textContent=v;el.append(p);}}
function annualButtons(){const busyNow=annualBusy;for(const id of ['annual-verify','annual-hold','annual-next','annual-close'])if($(id))$(id).disabled=busyNow;const p=$('annual-publish');if(p)p.disabled=busyNow||!$('annual-dest')?.value||annualSource?.verified!==true||!annualChecks.every(([k])=>$('annual-body').querySelector('[data-annual-check="'+k+'"]').checked);$('annual-body').querySelectorAll('[data-annual-check]').forEach(x=>x.disabled=busyNow);}
async function openAnnual(){if(!sessionValid()||!actor?.admin||!annualEnabled||annualBusy||busy||uploadActive)return;annualState=null;annualSource=null;$('annual-dialog').showModal();$('annual-body').textContent='Memuatkan tetapan…';msg('annual-message','');annualBusy=true;annualButtons();try{const r=await request('efailRouteGet',{annualAction:'status'});if(!$('annual-dialog').open||!sessionValid())return;annualState=r;annualDialogRender();}catch(e){if(sessionValid())msg('annual-message',e.message,true);}finally{annualBusy=false;annualButtons();}}
async function annualVerify(){if(annualBusy||!annualState||!actor?.admin||!sessionValid())return;annualBusy=true;annualSource=null;annualButtons();annualRenderSource();msg('annual-message','Menyemak sumber…');try{const r=await request('efailRouteGet',{annualAction:'verify',year:annualState.year});if(!$('annual-dialog').open||!sessionValid())return;if(r.publicationRevision!==annualState.publicationRevision||r.published!==annualState.published){annualState=r;annualSource=null;annualDialogRender();msg('annual-message','Status berubah. Semak semula.',true);return;}annualSource=r.source;annualRenderSource();msg('annual-message',annualSource.verified?'Semakan sumber berjaya.':'Sumber belum lengkap.',!annualSource.verified);}catch(e){if(sessionValid())msg('annual-message',e.message,true);}finally{annualBusy=false;annualButtons();}}
async function annualMutate(action){if(annualBusy||!annualState||!actor?.admin||!sessionValid()||busy||uploadActive)return;const st=annualState,checks=Object.fromEntries(annualChecks.map(([k])=>[k,$('annual-body').querySelector('[data-annual-check="'+k+'"]')?.checked===true]));if(action==='publish'&&(!annualSource?.verified||Object.values(checks).some(x=>!x)))return;const dest=st.folders?.find(f=>f.id===$('annual-dest')?.value),crossYear=!!dest&&dest.year!==st.year;const text=action==='publish'?'Muktamadkan biodata '+st.year+' ke '+(dest?.path||'')+'?'+(crossYear?' Tahun destinasi berbeza; tahun sumber kekal.':''):action==='hold'?'Tahan penjanaan biodata baharu? Fail sedia ada kekal.':'Buka tahun '+st.nextYear+'? Tahun yang lebih lama akan dipaparkan dalam arkib.';if(!confirm(text))return;
 annualBusy=true;annualButtons();msg('annual-message','Menyimpan pengesahan…');try{const r=await request('efailRouteSave',{annualAction:action,year:action==='openNext'?st.nextYear:st.year,expectedLatest:st.year,expectedPublicationRevision:st.publicationRevision,checks,folderId:$('annual-dest')?.value||'',crossYear,confirm:true});if(!$('annual-dialog').open||!sessionValid())return;annualState=r;annualSource=null;annualDialogRender();msg('annual-message',action==='publish'?'Disahkan. Worker akan menyediakan snapshot biodata secara berperingkat.':action==='hold'?'Penerbitan ditahan.':'Tahun baharu dibuka. Direktori dikemas kini.');if(action==='openNext'){await refresh();if(sessionValid())switchAnnual(String(r.year));}}catch(e){if(sessionValid())msg('annual-message',e.message,true);}finally{annualBusy=false;annualButtons();}}
$('annual-open').onclick=openAnnual;$('annual-close').onclick=()=>{if(!annualBusy)$('annual-dialog').close();};$('annual-dialog').addEventListener('cancel',e=>{if(annualBusy)e.preventDefault();});
// R5 admin-only UI. No client decisions about eligible records or write authority.
let r5Busy=false,r5State=null,r5Audit=null;
function r5Message(t,error=false){msg('r5-message',t,error);}
function r5ButtonState(){const d=$('r5-dialog');d.querySelectorAll('button,input,select').forEach(x=>x.disabled=r5Busy);if(!r5Busy&&$('r5-approve')){const x=r5State?.choices?.find(x=>x.key===$('r5-choice').value),f=r5State?.folders?.find(f=>f.id===$('r5-dest').value);$('r5-approve').disabled=!r5State?.resetComplete||!x||x.approved||!f;if($('r7-destination-note'))$('r7-destination-note').textContent=x&&f?(x.year!==f.year?'Tahun sumber '+x.year+' berbeza daripada destinasi '+f.year+'. Tahun asal kekal. ':'')+f.path+(x.approved?' · Sudah disahkan ke '+x.destination:''):'';}}
function r5Render(){const st=r5State,body=$('r5-body');if(!st)return;body.innerHTML='<div class="annual-section"><h3>01 · Sumber rasmi</h3><p>Semua versi rasmi tersedia. Pilih jadual tanpa mengira tahun folder.</p><label>Versi sumber</label><select id="r5-choice">'+st.choices.map(x=>'<option value="'+esc(x.key)+'">'+esc(x.label+' · '+x.date+' · Sumber '+x.year+(x.approved?' · Disahkan':''))+'</option>').join('')+'</select></div><div class="annual-section"><h3>02 · Destinasi</h3><label>Tahun destinasi</label><select id="r5-year">'+st.years.map(y=>'<option value="'+esc(y)+'">'+esc(y)+'</option>').join('')+'</select><label>Folder sebenar</label><select id="r5-dest"></select><p id="r7-destination-note"></p><button class="primary" id="r5-approve">Sahkan &amp; terbitkan jadual</button></div><div class="annual-section"><h3>03 · Template bersama</h3><p>Logo sekolah dan slogan daripada GitHub Assets. Snapshot JSON, template v1. PDF hanya dijana apabila diminta.</p></div>';
 const yr=$('r5-year'),choice=$('r5-choice'),dest=$('r5-dest');const selectYear=()=>{const xs=st.folders.filter(f=>f.year===Number(yr.value));dest.innerHTML='<option value="">Pilih folder destinasi</option>'+xs.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.path)+'</option>').join('');r5ButtonState();};yr.onchange=selectYear;choice.onchange=r5ButtonState;dest.onchange=r5ButtonState;yr.value=st.years.map(String).includes(annualView)?annualView:String(Math.max(...st.years));$('r5-approve').onclick=r5Approve;selectYear();}
async function r5Load(){r5State=await request('efailRouteGet',{annualAction:'r5Choices'});r5Render();}
async function r5Open(){if(!sessionValid()||!actor?.admin||r5Busy||busy||uploadActive)return;const gen=epoch;$('r5-dialog').showModal();$('r5-body').textContent='Memuatkan tetapan…';r5Message('');r5Busy=true;try{await r5Load();guard(gen);}catch(e){if(sessionValid())r5Message(e.message,true);}finally{r5Busy=false;r5ButtonState();}}
async function r5Approve(){if(r5Busy||!sessionValid()||!actor?.admin)return;const x=r5State.choices.find(x=>x.key===$('r5-choice').value),f=r5State.folders.find(f=>f.id===$('r5-dest').value);if(!x||!f||x.approved)return;const cross=x.year!==f.year;if(!confirm('Sahkan '+x.label+' (sumber '+x.year+') ke '+f.path+'?'+(cross?' Tahun sumber tidak diubah.':'')))return;r5Busy=true;r5ButtonState();const gen=epoch;try{await request('efailRouteSave',{annualAction:'r5Approve',key:x.key,year:f.year,folderId:f.id,generation:r5State.generation,crossYear:cross,confirm:true});guard(gen);await r5Load();guard(gen);r5Message('Disahkan. Worker akan menerbitkan snapshot JSON ke folder pilihan.');}catch(e){if(sessionValid())r5Message(e.message,true);}finally{r5Busy=false;r5ButtonState();}}
$('r5-open').onclick=r5Open;$('r5-close').onclick=()=>{if(!r5Busy)$('r5-dialog').close();};$('r5-dialog').addEventListener('cancel',e=>{if(r5Busy)e.preventDefault();});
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
$('routes-dialog').addEventListener?.('cancel',e=>{if(suppBusy)e.preventDefault();});
async function start(){if(starting||allowed)return;starting=true;const gen=++epoch;$('gate').textContent='Menyediakan direktori Explorer…';try{let r;try{r=await request('efailBootstrap',{index:true});}catch(e){if(!/Indeks berubah/.test(String(e.message)))throw e;r=await request('efailBootstrap',{});}if(gen!==epoch)return;actor=r.actor;system=r.system;annualEnabled=!!r.annual;annualView=annualEnabled?String(r.annual.latest):'';annualVersionView=false;max=r.max;part=r.part;batch=r.batch;fastUpload=r.fastUpload===true;scopedDirectory=r.scopedDirectory===true;scopedRevision=r.structureRevision??null;indexSupported=r.indexSupported===true;readBatch=r.readBatch===8?8:4;cacheUid=parent.FiAuthenticatedUser?.uid||'';resetCaches();allowed=true;folder='pentadbiran';expanded=new Set(['pentadbiran']);document.querySelectorAll('.admin').forEach(x=>x.hidden=!actor.admin);$('gate').hidden=true;$('app').hidden=false;busy=true;renderPath();$('files').textContent='Menyediakan metadata direktori…';let indexed=false;if(indexSupported){try{indexed=await syncIndex(Array.isArray(r.indexNodes)?r:null);}catch(_){indexComplete=false;}}
 if(!indexed)await loadFolders();if(gen!==epoch)return;busy=false;$('gate').hidden=true;$('app').hidden=false;renderPath();if(!indexed||!paintIndex()){if(folder)await loadList(false,true);else renderEntries();}if(indexSupported)startIndexSync();else if(scopedDirectory)startScopedSync();}catch(e){if(gen===epoch){allowed=false;busy=false;clearIndex();resetCaches();allFolders.clear();entries=[];$('app').hidden=true;$('gate').hidden=false;$('gate').textContent=e.message;const btn=document.createElement('button');btn.textContent='Cuba semula';btn.onclick=start;$('gate').append(' ',btn);}}finally{if(gen===epoch)starting=false;}}
function revoke(){clearInterval(scopedTimer);scopedTimer=0;scopedRevision=null;scopedBusy=false;scopedDirectory=false;epoch++;allowed=false;starting=false;listSeq++;listLoading=false;cacheUid='';fastUpload=false;indexSupported=false;readBatch=4;clearIndex();resetCaches();clearPreview();closeMenu();allFolders.clear();entries=[];actor=null;system=null;annualEnabled=false;annualView='';annualYearList=[];annualVersionView=false;annualRootMemo=null;busy=false;uploadQueue=[];uploadActive=false;uploadDestination='';$('upload-progress').hidden=true;$('file-input').value='';$('folder-input').value='';$('search').value='';$('app').hidden=true;$('gate').hidden=false;$('gate').textContent='Buka melalui Dashboard Guru dengan akaun MOE aktif.';if($('edit-dialog').open)$('edit-dialog').close();resetSupplement();}
window.addEventListener('message',e=>{if(parent===window||e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_EFAIL_ACCESS')return;if(e.data.allowed===true){if(allowed&&!sessionValid())revoke();start();}else revoke();});
if(parent!==window){parent.postMessage({type:'SEMAKMUR_EFAIL_REQUEST'},location.origin);setTimeout(()=>{if(!allowed&&!starting)$('gate').textContent='Akses belum disahkan. Buka semula melalui Dashboard Guru.';},9000);}else revoke();
})();
