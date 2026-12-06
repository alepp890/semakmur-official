(function(){
'use strict';
const BUILD='EFAIL-V2.0-UAT',ROOTS={pentadbiran:'Pentadbiran',kurikulum:'Kurikulum',hem:'Hal Ehwal Murid',kokurikulum:'Kokurikulum'};
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const folderIcon='<svg class="folder-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 6a2 2 0 0 1 2-2h6l2 2h8a2 2 0 0 1 2 2v1H2z"/><path d="M2 10h20v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>';
const extOf=n=>String(n.title||'').split('.').pop().toLowerCase();
const fileIcon=n=>{if(n.kind==='folder')return folderIcon;const e=extOf(n),cls=e==='pdf'?'pdf':/^doc/.test(e)?'word':/^xls/.test(e)?'excel':/^ppt/.test(e)?'slide':n.mime?.startsWith('image/')?'image':'';return '<span class="doc-icon '+cls+'">'+esc(e.slice(0,5).toUpperCase())+'</span>';};
const fmtDate=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('ms-MY',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Kuala_Lumpur'});};
const fmtSize=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1)+' MB';
let allowed=false,starting=false,epoch=0,actor=null,system=null,max=8388608,part=393216,batch=4,allFolders=new Map(),expanded=new Set(),folder='kurikulum',entries=[],cursor='',selected=null,previewURL='',previewBlob=null,previewSeq=0,listSeq=0,grid=false,globalSearch=false,searchTerm='',busy=false,editNode=null,focusMenu=null,previewVisible=true;
let uploadQueue=[],uploadDestination='',uploadActive=false;
function note(s='',error=false){$('notice').textContent=s;$('notice').hidden=!s;$('notice').classList.toggle('error',error);}
function root(id){return Object.prototype.hasOwnProperty.call(ROOTS,id);}
function path(id){const arr=[],seen=new Set();let p=id;while(p&&!root(p)&&!seen.has(p)){seen.add(p);const n=allFolders.get(p);if(!n)break;arr.unshift(n);p=n.parent;}if(root(p))arr.unshift({id:p,title:ROOTS[p],kind:'folder'});return arr;}
function label(id){return path(id).map(n=>n.title).join(' / ')||'Direktori';}
function active(n){return allFolders.get(n)||entries.find(x=>x.id===n);}
function guard(g){if(!allowed||g!==epoch)throw Error('Sesi berubah.');}
async function request(operation,body={}){
 const gen=epoch,u=parent.FiAuthenticatedUser?.uid;
 if(!u||typeof parent.FiDashboard?.oprRequest!=='function')throw Error('Buka melalui Dashboard Guru terkini.');
 let r;try{r=await parent.FiDashboard.oprRequest({operation,...body},u,window);}catch(e){if(/tidak disokong/i.test(String(e.message)))throw Error('Smart e-Fail V2.0 belum deploy. Jalankan FiEFail20Setup dan deploy versi baharu.');throw e;}
 if(gen!==epoch||parent.FiAuthenticatedUser?.uid!==u)throw Error('Sesi berubah.');
 if(r?.build!==BUILD)throw Error('Fi-Sync belum menggunakan Smart e-Fail V2.0.');return r;
}
async function loadFolders(){
 let next='',map=new Map(),pages=0;
 do{const r=await request('efailFolders',{cursor:next});if(!Array.isArray(r.nodes)||++pages>200)throw Error('Direktori terlalu besar untuk dibuka dalam satu sesi.');r.nodes.forEach(n=>map.set(n.id,n));next=r.next||'';}while(next);
 allFolders=map;
 if(!root(folder)&&!allFolders.has(folder)){folder=system?.panitia&&allFolders.has(system.panitia)?system.panitia:'kurikulum';}
 path(folder).forEach(n=>expanded.add(n.id));renderTree();
}
function nameSort(a,b){const date=n=>/^\d{2}\/\d{2}\/\d{4}$/.test(n.title)?n.title.split('/').reverse().join('-'):'';const ad=date(a),bd=date(b);return ad&&bd?bd.localeCompare(ad):a.title.localeCompare(b.title,'ms',{numeric:true,sensitivity:'base'});}
function children(id){return [...allFolders.values()].filter(n=>n.parent===id).sort(nameSort);}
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
function entryInfo(n){if(n.kind==='folder')return 'Folder';if(n.source==='jadual')return n.archiveStatus==='DITERBITKAN'?'PDF · Rasmi':'PDF · Draf';if(n.source==='biodata')return 'PDF · '+n.version;return extOf(n).toUpperCase()+' · '+fmtSize(n.size);}
function renderEntries(){
 const rows=visibleEntries(),searching=globalSearch&&searchTerm;
 $('folder-count').textContent=rows.length+' item'+(cursor?' · lebih banyak tersedia':'');
 $('status').textContent=(searching?'Carian semua direktori':label(folder))+' · '+rows.length+' item';
 $('more-wrap').hidden=!cursor;
 if(!rows.length){$('files').innerHTML='<div class="empty-files">'+folderIcon+'<b>'+(searching||$('search').value?'Tiada hasil dalam halaman ini':'Folder ini kosong')+'</b><span>'+(searching||$('search').value?'Cuba kata kunci lain atau Muat lagi.':actor?.admin?'Tambah folder atau muat naik fail.':'Fail akan dipaparkan selepas didaftarkan.')+'</span></div>';return;}
 const sub=n=>n.source==='jadual'||n.source==='biodata'?entryInfo(n):searching?label(n.parent):n.kind==='file'?'Fail sekolah':'';
 const menu=n=>actor?.admin&&!n.locked?'<button class="edit-entry" data-menu="'+esc(n.id)+'" title="Tindakan '+esc(n.title)+'" aria-label="Tindakan">⋯</button>':'';
 if(grid)$('files').innerHTML='<div class="grid-files">'+rows.map(n=>'<div tabindex="0" role="button" class="grid-entry '+(selected?.id===n.id?'selected':'')+'" data-id="'+esc(n.id)+'">'+fileIcon(n)+'<b title="'+esc(n.title)+'">'+esc(n.title)+'</b><small>'+esc(entryInfo(n))+'</small>'+menu(n)+'</div>').join('')+'</div>';
 else $('files').innerHTML='<table class="list"><thead><tr><th class="name">Nama</th><th class="kind">Jenis</th><th class="date">Diubah</th><th class="more-col"></th></tr></thead><tbody>'+rows.map(n=>'<tr tabindex="0" data-id="'+esc(n.id)+'" class="'+(selected?.id===n.id?'selected':'')+'"><td class="name"><div class="file-label">'+fileIcon(n)+'<div><b title="'+esc(n.title)+'">'+esc(n.title)+'</b>'+(sub(n)?'<small>'+esc(sub(n))+'</small>':'')+'</div></div></td><td class="kind" title="'+esc(entryInfo(n))+'">'+esc(n.kind==='folder'?'Folder':extOf(n).toUpperCase())+'</td><td class="date">'+esc(fmtDate(n.updatedAt))+'</td><td class="more-col">'+menu(n)+'</td></tr>').join('')+'</tbody></table>';
}
function clearPreview(){previewSeq++;if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';previewBlob=null;selected=null;$('preview-content').replaceChildren();const d=document.createElement('div');d.className='empty-preview';d.innerHTML='<span>▤</span><strong>Pilih satu dokumen</strong><small>Pratonton fail akan dipaparkan di sini.</small>';$('preview-content').append(d);$('preview-actions').hidden=true;$('download').disabled=true;$('explorer').classList.remove('mobile-preview');$('preview-pane').classList.remove('expanded');}
function setPreview(on){previewVisible=on;$('explorer').classList.toggle('no-preview',!on);$('toggle-preview').setAttribute('aria-pressed',String(on));if(!on)$('explorer').classList.remove('mobile-preview');}
async function loadList(append=false){
 const seq=++listSeq,cur=append?cursor:'',search=globalSearch&&searchTerm,loc=folder;
 if(!append){entries=[];cursor='';$('files').innerHTML='<div class="empty-files">Membaca direktori…</div>';$('more-wrap').hidden=true;}
 const r=await request(search?'efailSearch':'efailList',search?{term:searchTerm,cursor:cur}:{parent:loc,cursor:cur});
 if(seq!==listSeq||!allowed)return;entries=append?[...entries,...r.nodes.filter(n=>!entries.some(x=>x.id===n.id))]:r.nodes;cursor=r.next||'';renderPath();renderEntries();
}
async function navigate(id){if(busy||uploadActive||(!root(id)&&!allFolders.has(id)))return;folder=id;searchTerm='';globalSearch=false;$('search').value='';path(id).forEach(n=>expanded.add(n.id));clearPreview();$('explorer').classList.remove('tree-open');renderTree();renderPath();try{await loadList();}catch(e){if(allowed)note(e.message,true);}}
async function refresh(){if(busy||uploadActive)return;try{note('');await loadFolders();await loadList();}catch(e){if(allowed)note(e.message,true);}}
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
async function showFile(n){
 clearPreview();selected=n;setPreview(true);$('explorer').classList.add('mobile-preview');renderEntries();const seq=++previewSeq;
 $('preview-content').innerHTML='<div class="empty-preview">Memuatkan '+esc(n.title)+'…</div>';$('preview-actions').hidden=false;$('preview-meta').textContent=entryInfo(n);$('download').disabled=true;
 try{let pos=0,parts=[],total=0;do{const r=await request('efailRead',{id:n.id,start:pos});if(seq!==previewSeq||!allowed)return;if(r.id!==n.id||r.mime!==n.mime||r.total!==n.parts||r.size!==n.size||!Array.isArray(r.parts)||r.next<=pos||r.next!==pos+r.parts.length)throw Error('Respons fail tidak sepadan.');for(const p of r.parts){const b=binary(p);parts.push(b);total+=b.length;}pos=r.next;}while(pos<n.parts);
 if(total!==n.size)throw Error('Saiz fail tidak sepadan.');previewBlob=new Blob(parts,{type:n.mime});previewURL=URL.createObjectURL(previewBlob);
 $('preview-content').replaceChildren();const heading=document.createElement('h3');heading.textContent=n.title;$('preview-content').append(heading);$('download').disabled=false;
 const ext=extOf(n);
 if(n.mime==='application/pdf'){const obj=document.createElement('object');obj.type='application/pdf';obj.data=previewURL;const fall=document.createElement('p');fall.textContent='Pratonton PDF tidak disokong oleh pelayar ini. Gunakan Muat turun.';obj.append(fall);$('preview-content').append(obj);}
 else if(['image/png','image/jpeg','image/gif','image/webp'].includes(n.mime)){const img=document.createElement('img');img.src=previewURL;img.alt=n.title;$('preview-content').append(img);}
 else if(n.mime==='text/plain'||n.mime==='text/csv'){const s=await previewBlob.slice(0,300000).text();if(seq!==previewSeq)return;pre(s);if(n.size>300000)hint('Pratonton terhad kepada bahagian pertama.');}
 else if(/^audio\//.test(n.mime)||/^video\//.test(n.mime)){const media=document.createElement(n.mime.startsWith('audio')?'audio':'video');media.controls=true;media.src=previewURL;media.style.maxWidth='100%';$('preview-content').append(media);}
 else if(['docx','xlsx','pptx','odt','ods','odp'].includes(ext)){hint('Pratonton ringkas teks/jadual; susun atur sebenar tersedia dalam fail asal.');try{const t=await officeText(previewBlob,ext);if(seq===previewSeq)pre(t.slice(0,60000)||'Tiada teks untuk dipaparkan.');}catch(e){if(seq===previewSeq)hint('Pratonton format ini tidak tersedia. Muat turun fail asal.');}}
 else hint('Format ini boleh dimuat turun. Pratonton penuh tidak tersedia pada pelayar.');
 }catch(e){if(seq===previewSeq&&allowed){$('preview-content').replaceChildren();hint(e.message);}}
}
function download(){if(!previewBlob||!previewURL||!selected)return;const a=document.createElement('a');a.href=previewURL;a.download=selected.title;a.rel='noopener';document.body.append(a);a.click();a.remove();}
function closeMenu(){focusMenu?.remove();focusMenu=null;}
function edit(n=null){
 if(!actor?.admin||busy||uploadActive||!n&&globalSearch&&searchTerm)return;closeMenu();editNode=n;$('edit-heading').textContent=n?'Tukar nama / pindah':'Folder baharu';$('edit-location').textContent='Dalam: '+label(n?.parent||folder);$('edit-name').value=n?.title||'';$('edit-parent-label').hidden=!n;$('edit-parent').hidden=!n;$('edit-error').hidden=true;
 if(n){const options=[...Object.keys(ROOTS).map(id=>({id,title:ROOTS[id]})),...allFolders.values()].filter(x=>x.id!==n.id&&!path(x.id).some(p=>p.id===n.id));$('edit-parent').innerHTML=options.map(x=>'<option value="'+esc(x.id)+'">'+esc(label(x.id))+'</option>').join('');$('edit-parent').value=n.parent;}
 $('edit-dialog').showModal();$('edit-name').focus();
}
async function archive(n){closeMenu();if(!actor?.admin||busy||uploadActive||!confirm('Arkibkan '+n.title+'? Fail asal dan sejarah tidak dipadam. Folder kosong sahaja boleh diarkibkan.'))return;busy=true;try{await request('efailArchive',{id:n.id,expectedUpdatedAt:n.updatedAt});if(selected?.id===n.id)clearPreview();await loadFolders();await loadList();note('Entri diarkibkan tanpa memadam kandungan.');}catch(e){if(allowed)note(e.message,true);}finally{busy=false;renderPath();}}
function menu(n,btn){if(!n||n.locked||!actor?.admin)return;closeMenu();const b=btn.getBoundingClientRect(),el=document.createElement('div');el.className='entry-menu';el.innerHTML='<button data-act="edit">Tukar nama / pindah</button><button class="danger" data-act="archive">Arkibkan entri</button>';el.style.top=Math.min(b.bottom,window.innerHeight-100)+'px';el.style.left=Math.max(5,Math.min(b.left,window.innerWidth-180))+'px';el.onclick=e=>{e.stopPropagation();if(e.target.dataset.act==='edit')edit(n);if(e.target.dataset.act==='archive')archive(n);};document.body.append(el);focusMenu=el;}
async function retry(op,q){try{return await request(op,q);}catch(e){if(!allowed||/sesi berubah|akses|tidak sah|jenis kandungan|had percubaan|admin/i.test(e.message))throw e;return await request(op,q);}}
async function uploadOne(item,base,folderMap,gen,index,total){
 const file=item.file;let dest=base;
 if(item.path.length){
  for(const name of item.path){guard(gen);if(!name||name==='.'||name==='..'||name.length>160)throw Error('Nama folder tidak sah.');
   const key=dest+'|'+name.toLowerCase();
   if(!folderMap.has(key)){const found=children(dest).find(n=>n.title.toLowerCase()===name.toLowerCase());if(found)folderMap.set(key,found.id);else{const id='EF-'+crypto.randomUUID(),out=await retry('efailNewFolder',{id,parent:dest,title:name});allFolders.set(out.id,out);folderMap.set(key,out.id);}}dest=folderMap.get(key);
  }
 }
 if(file.size>max||!file.size)throw Error('Saiz mesti antara 1 bait dan 8 MiB.');
 const q={id:item.id,parent:dest,name:file.name,size:file.size},state=await retry('efailUploadBegin',q);
 if(state.done)return;
 let start=state.received;while(start<state.count){guard(gen);let b64=[];for(let i=start;i<Math.min(state.count,start+batch);i++)b64.push(bytesB64(await file.slice(i*part,Math.min(file.size,(i+1)*part)).arrayBuffer()));
 const r=await retry('efailUploadParts',{id:item.id,start,parts:b64});if(!Number.isInteger(r.received)||r.received<=start||r.received>state.count)throw Error('Turutan muat naik tidak sepadan.');start=r.received;
 $('progress').value=((index+start/state.count)/total)*100;$('upload-detail').textContent=fmtSize(Math.min(file.size,start*part))+' / '+fmtSize(file.size);
 }
 await retry('efailUploadFinish',{id:item.id});
}
async function uploadFiles(files,folderMode=false){
 if(!actor?.admin||uploadActive||busy||!allowed||!files.length)return;if(globalSearch&&searchTerm){note('Pilih folder sebenar sebelum memuat naik.',true);return;}
 const gen=epoch,dest=folder;
 if(files.length>300){note('Pilih maksimum 300 fail setiap kumpulan percubaan.',true);return;}
 uploadActive=true;uploadDestination=dest;uploadQueue=Array.from(files).map(file=>({file,id:'EF-'+crypto.randomUUID(),path:folderMode?(file.webkitRelativePath||'').split('/').slice(0,-1):[]}));
 const map=new Map(),errors=[];let ok=0;
 $('upload-progress').hidden=false;$('progress').value=0;document.querySelectorAll('.admin').forEach(x=>x.disabled=true);renderPath();
 try{for(const [i,item] of uploadQueue.entries()){guard(gen);$('upload-title').textContent='Muat naik '+(i+1)+' / '+uploadQueue.length+' · '+item.file.name;$('upload-detail').textContent='Menyediakan fail…';try{await uploadOne(item,dest,map,gen,i,uploadQueue.length);ok++;}catch(e){if(!allowed||gen!==epoch)throw e;errors.push(item.file.name+': '+e.message);}$('progress').value=(i+1)/uploadQueue.length*100;}
 if(gen!==epoch||!allowed)return;await loadFolders();await loadList();note(ok+' fail berjaya dimuat naik ke '+label(dest)+(errors.length?'\n'+errors.length+' gagal:\n'+errors.slice(0,8).join('\n'):'')+(errors.length>8?'\n… dan '+(errors.length-8)+' yang lain.':''),!!errors.length);
 }catch(e){if(gen===epoch&&allowed)note(e.message,true);}finally{if(gen===epoch){uploadQueue=[];uploadDestination='';uploadActive=false;$('upload-progress').hidden=true;document.querySelectorAll('.admin').forEach(x=>x.disabled=false);renderPath();}}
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
$('search-form').onsubmit=async e=>{e.preventDefault();if(uploadActive||busy)return;searchTerm=$('search').value.trim().slice(0,100);clearPreview();try{await loadList();}catch(e){note(e.message,true);}};
$('new-folder').onclick=()=>edit();$('cancel').onclick=()=>$('edit-dialog').close();
$('edit-form').onsubmit=async e=>{e.preventDefault();if(busy||uploadActive)return;busy=true;$('save').disabled=true;try{const title=$('edit-name').value;if(editNode){await request('efailEdit',{id:editNode.id,title,parent:$('edit-parent').value,expectedUpdatedAt:editNode.updatedAt});}else{const n=await request('efailNewFolder',{id:'EF-'+crypto.randomUUID(),parent:folder,title});allFolders.set(n.id,n);expanded.add(folder);}$('edit-dialog').close();editNode=null;await loadFolders();await loadList();note('Direktori dikemas kini.');}catch(e){if(allowed){$('edit-error').hidden=false;$('edit-error').textContent=e.message;}}finally{busy=false;$('save').disabled=false;renderPath();}};
$('upload').onclick=()=>$('file-input').click();$('upload-folder').onclick=()=>$('folder-input').click();
$('file-input').onchange=e=>{const files=[...e.target.files];e.target.value='';uploadFiles(files);};$('folder-input').onchange=e=>{const files=[...e.target.files];e.target.value='';uploadFiles(files,true);};
$('drop-zone').ondragover=e=>{if(actor?.admin&&!busy&&!uploadActive&&Array.from(e.dataTransfer.types).includes('Files')){e.preventDefault();$('drop-message').hidden=false;}};
$('drop-zone').ondragleave=e=>{if(!$('drop-zone').contains(e.relatedTarget))$('drop-message').hidden=true;};$('drop-zone').ondrop=e=>{e.preventDefault();$('drop-message').hidden=true;if(actor?.admin&&!busy&&!uploadActive)uploadFiles([...e.dataTransfer.files]);};
$('toggle-preview').onclick=()=>{setPreview(!previewVisible);if(previewVisible&&selected)$('explorer').classList.add('mobile-preview');};$('close-preview').onclick=()=>{clearPreview();setPreview(false);renderEntries();};$('expand').onclick=()=>$('preview-pane').classList.toggle('expanded');$('download').onclick=download;
document.addEventListener('click',e=>{if(focusMenu&&!focusMenu.contains(e.target)&&!e.target.closest('[data-menu]'))closeMenu();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();$('preview-pane').classList.remove('expanded');$('explorer').classList.remove('mobile-preview','tree-open');}});
async function start(){if(starting||allowed)return;starting=true;const gen=++epoch;$('gate').textContent='Menyediakan direktori Explorer…';try{const r=await request('efailBootstrap');if(gen!==epoch)return;actor=r.actor;system=r.system;max=r.max;part=r.part;batch=r.batch;allowed=true;folder=system.panitia;expanded=new Set(['kurikulum',system.induk,system.panitia]);document.querySelectorAll('.admin').forEach(x=>x.hidden=!actor.admin);await loadFolders();if(gen!==epoch)return;$('gate').hidden=true;$('app').hidden=false;renderPath();await loadList();}catch(e){if(gen===epoch){allowed=false;$('app').hidden=true;$('gate').hidden=false;$('gate').textContent=e.message;const btn=document.createElement('button');btn.textContent='Cuba semula';btn.onclick=start;$('gate').append(' ',btn);}}finally{if(gen===epoch)starting=false;}}
function revoke(){epoch++;allowed=false;starting=false;listSeq++;clearPreview();closeMenu();allFolders.clear();entries=[];actor=null;system=null;busy=false;uploadQueue=[];uploadActive=false;uploadDestination='';$('upload-progress').hidden=true;$('file-input').value='';$('folder-input').value='';$('search').value='';$('app').hidden=true;$('gate').hidden=false;$('gate').textContent='Buka melalui Dashboard Guru dengan akaun MOE aktif.';if($('edit-dialog').open)$('edit-dialog').close();}
window.addEventListener('message',e=>{if(parent===window||e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_EFAIL_ACCESS')return;e.data.allowed===true?start():revoke();});
if(parent!==window){parent.postMessage({type:'SEMAKMUR_EFAIL_REQUEST'},location.origin);setTimeout(()=>{if(!allowed&&!starting)$('gate').textContent='Akses belum disahkan. Buka semula melalui Dashboard Guru.';},9000);}else revoke();
})();
