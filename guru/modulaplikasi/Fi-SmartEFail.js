(function(){
'use strict';
const BUILD='EFAIL-V1.0-UAT',CLIENT='637460698521-djt73cs1emsa5n5m7p2q8s4feohmhnuh.apps.googleusercontent.com',SCOPE='https://www.googleapis.com/auth/drive.metadata.readonly';
const UNITS={pentadbiran:['Pentadbiran','▦'],kurikulum:['Kurikulum','▤'],hem:['Hal Ehwal Murid','♙'],kokurikulum:['Kokurikulum','♜']};
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let allowed=false,starting=false,epoch=0,actor=null,revision=0,nodes=[],unit='pentadbiran',folder=unit,grid=false,busy=false,editNode=null,selected=null;
let token='',tokenExpiry=0,authVersion=0,drivePath=[],driveItems=[],pageToken='',driveLoading=false,driveGeneration=0,driveError='';
const validId=x=>typeof x==='string'&&/^[\w-]{10,180}$/.test(x),validKey=x=>typeof x==='string'&&/^[\w-]{1,150}$/.test(x);
function note(s='',err=false){$('notice').textContent=s;$('notice').hidden=!s;$('notice').classList.toggle('error',err);}
function node(id){return nodes.find(x=>x.id===id);}
function pathFor(id){let p=id,arr=[],limit=0;while(p&&!UNITS[p]&&limit++<24){const n=node(p);if(!n)break;arr.unshift(n);p=n.parent;}return {root:UNITS[p]?p:unit,arr};}
function labelFor(id){const a=pathFor(id);return [UNITS[a.root][0],...a.arr.map(x=>x.title)].join(' / ');}
function audience(n){return n.audience==='admin'?'Admin sahaja':n.audience==='lead'?'GB / GPK / Admin':'Semua guru aktif';}
function activeToken(){if(token&&Date.now()+15000<tokenExpiry)return token;token='';tokenExpiry=0;updateDriveButton();return '';}
function updateDriveButton(){$('drive-connect').hidden=!!token;$('drive-disconnect').hidden=!token;}
function suffix(n){return validKey(n.resourceKey)?'?resourcekey='+encodeURIComponent(n.resourceKey):'';}
function fileUrl(n,preview=false){
 if(!validId(n.driveId))return '';
 const id=encodeURIComponent(n.driveId),key=suffix(n);
 if(n.kind==='driveFolder')return 'https://drive.google.com/drive/folders/'+id+key;
 if(n.driveType==='forms')return preview?'':'https://docs.google.com/forms/d/'+id+'/edit'+key;
 if(['document','spreadsheets','presentation','drawings'].includes(n.driveType))return 'https://docs.google.com/'+n.driveType+'/d/'+id+'/'+(preview?'preview':'edit')+key;
 return 'https://drive.google.com/file/d/'+id+'/'+(preview?'preview':'view')+key;
}
function icon(n){if(n.kind==='folder'||n.kind==='driveFolder')return ['folder','▰'];
 const m=String(n.mimeType||'').toLowerCase(),t=String(n.title||'').toLowerCase();
 if(m.includes('pdf')||t.endsWith('.pdf'))return ['pdf','PDF'];
 if(n.driveType==='spreadsheets'||m.includes('spreadsheet')||/\.xlsx?$/.test(t))return ['sheet','▦'];
 if(n.driveType==='document'||m.includes('word')||/\.docx?$/.test(t))return ['doc','▤'];
 if(m.startsWith('image/')||m.startsWith('video/')||m.startsWith('audio/')||/\.(png|jpe?g|mp4|mp3)$/.test(t))return ['media','▷'];
 return ['doc','▤'];
}
function meta(n){return n.kind==='folder'?'Folder maya':n.kind==='driveFolder'?'Folder Google Drive':n.mimeType?({document:'Google Docs',spreadsheets:'Google Sheets',presentation:'Google Slides',drawings:'Google Drawings',forms:'Google Forms'}[n.driveType]||n.mimeType.split('/').pop()):'Pautan fail Google Drive';}
async function request(operation,body={}){
 const gen=epoch,u=parent.FiAuthenticatedUser?.uid;
 if(!u||typeof parent.FiDashboard?.oprRequest!=='function')throw Error('Buka Smart e-Fail melalui Dashboard Guru terkini.');
 let r;try{r=await parent.FiDashboard.oprRequest({operation,...body},u,window);}catch(e){if(/tidak disokong/i.test(String(e.message)))throw Error('Fi-Sync Smart e-Fail belum deploy. Semak FiEFail10Semak dan Manage deployments.');throw e;}
 if(gen!==epoch||parent.FiAuthenticatedUser?.uid!==u)throw Error('Sesi berubah.');
 if(r?.build!==BUILD||!Array.isArray(r.nodes)||!Number.isInteger(r.revision))throw Error('Fi-Sync Smart e-Fail belum dikemas kini/deploy.');
 return r;
}
function apply(r){actor=r.actor;revision=r.revision;nodes=r.nodes;$('add').hidden=!actor.admin;if(folder!==unit&&!node(folder))folder=unit;}
async function refresh(){
 if(busy||!allowed)return;busy=true;$('refresh').disabled=true;
 try{apply(await request('efailBootstrap'));if(allowed){leaveDrive();selected=null;closePreview();render();note('Direktori dikemas kini.');}}
 catch(e){if(allowed)note(e.message,true);}finally{busy=false;$('refresh').disabled=false;}
}
function leaveDrive(){driveGeneration++;driveLoading=false;drivePath=[];driveItems=[];pageToken='';driveError='';}
function changeUnit(id){unit=id;folder=id;leaveDrive();$('search').value='';closePreview();render();}
function openFolder(n){
 const p=pathFor(n.id);unit=p.root;folder=n.id;leaveDrive();$('search').value='';closePreview();render();
}
function openDrive(n){
 const p=pathFor(n.parent);unit=p.root;folder=n.parent;leaveDrive();drivePath=[n];$('search').value='';closePreview();render();if(activeToken())readFolder();
}
function openSub(n){drivePath.push(n);driveGeneration++;driveLoading=false;driveItems=[];pageToken='';driveError='';$('search').value='';closePreview();render();if(activeToken())readFolder();}
function goUp(){
 if(drivePath.length>1){drivePath.pop();driveGeneration++;driveLoading=false;driveItems=[];pageToken='';driveError='';$('search').value='';closePreview();render();if(activeToken())readFolder();return;}
 if(drivePath.length){leaveDrive();closePreview();render();return;}
 if(folder!==unit){folder=node(folder)?.parent||unit;$('search').value='';closePreview();render();}
}
function renderUnits(){
 $('units').innerHTML=Object.entries(UNITS).map(([id,[name,sym]])=>'<button class="unit '+(unit===id?'active':'')+'" data-unit="'+id+'"><span class="unit-icon">'+sym+'</span><span><strong>'+esc(name)+'</strong><small>'+nodes.filter(n=>pathFor(n.id).root===id).length+' entri direktori</small></span></button>').join('');
}
function rowHtml(n,drive=false,search=false){
 const [color,sym]=icon(n);const name=esc(n.title),id=esc(n.id);
 const desc=search&&!drive?labelFor(n.parent):[meta(n),n.description||'',n.audience&&actor.admin?audience(n):''].filter(Boolean).join(' · ');
 return '<article class="item"><button class="item-main" data-'+(drive?'drive':'node')+'="'+id+'"><span class="file-icon '+color+'">'+esc(sym)+'</span><span><strong>'+name+'</strong><small>'+esc(desc)+'</small></span></button>'+(!drive&&actor.admin?'<div class="item-actions"><button class="secondary" data-edit="'+id+'">Edit</button><button class="secondary" data-remove="'+id+'">Buang</button></div>':'')+'</article>';
}
function renderDirectory(){
 if(!actor)return;
 const path=pathFor(folder),query=$('search').value.trim().toLowerCase(),inDrive=drivePath.length>0;
 $('breadcrumbs').innerHTML='<button data-path="'+path.root+'">'+esc(UNITS[path.root][0])+'</button>'+path.arr.map(n=>'<span>›</span><button data-path="'+esc(n.id)+'">'+esc(n.title)+'</button>').join('')+(inDrive?drivePath.map((n,i)=>'<span>›</span><button data-drive-path="'+i+'">'+esc(n.title)+'</button>').join(''):'');
 $('heading').textContent=inDrive?drivePath.at(-1).title:query?'Hasil carian direktori':node(folder)?.title||UNITS[unit][0];$('up').hidden=!inDrive&&folder===unit;
 $('add').hidden=!actor.admin||inDrive;$('items').classList.toggle('grid',grid);
 if(inDrive){
  const n=drivePath.at(-1);
  $('subheading').textContent='Kandungan Drive · akses akaun sendiri'+(query?' · carian pada halaman dimuatkan':'');
  const found=driveItems.filter(n=>n.title.toLowerCase().includes(query));
  if(!activeToken()&&!driveLoading)$('items').innerHTML='<div class="empty"><strong>Sambungkan akaun Drive sekolah</strong><p>Benarkan bacaan metadata untuk menyemak kandungan folder. Fail asal tidak diubah.</p><p style="margin-top:12px"><button data-action="connect">Sambung Drive</button> <a class="link-button" target="_blank" rel="noopener noreferrer" href="'+esc(fileUrl(n))+'">Buka folder asal ↗</a></p></div>';
  else if(driveError)$('items').innerHTML='<div class="empty"><strong>'+esc(driveError)+'</strong><p style="margin-top:12px"><button data-action="retry">Cuba semula</button> <a class="link-button" target="_blank" rel="noopener noreferrer" href="'+esc(fileUrl(n))+'">Buka Drive asal ↗</a></p></div>';
  else $('items').innerHTML=found.map(x=>rowHtml(x,true)).join('')+(driveLoading?'<p class="empty">Memuatkan kandungan Google Drive...</p>':found.length?'':'<p class="empty">Tiada fail dalam senarai ini.</p>');
  $('more').hidden=!pageToken||driveLoading||!!driveError||!token;return;
 }
 const found=(query?nodes.filter(n=>(n.title+' '+n.description+' '+labelFor(n.parent)).toLowerCase().includes(query)):nodes.filter(n=>n.parent===folder)).sort((a,b)=>(a.kind==='driveFile')-(b.kind==='driveFile')||a.title.localeCompare(b.title,'ms'));
 $('subheading').textContent=found.length+' entri'+(query?' · merentas direktori yang dibenarkan':' · pilih folder atau fail untuk membuka');
 $('items').innerHTML=found.length?found.map(x=>rowHtml(x,false,!!query)).join(''):'<div class="empty"><strong>'+ (query?'Tiada hasil carian':'Direktori belum mempunyai entri')+'</strong><p>'+(actor.admin&&!query?'Tekan Tambah entri untuk mendaftarkan folder atau fail.':'Hubungi Admin Sistem jika dokumen belum didaftarkan.')+'</p></div>';
 $('more').hidden=true;
}
function render(){if(!allowed||!actor)return;renderUnits();renderDirectory();updateDriveButton();}
function closePreview(){selected=null;$('preview').classList.remove('expanded');$('expand').textContent='Besarkan';$('preview-title').textContent='Pilih dokumen';$('close-preview').hidden=true;$('preview-actions').hidden=true;$('preview-body').innerHTML='<div class="empty-preview"><span aria-hidden="true">▤</span><strong>Belum ada fail dipilih</strong><p>Pilih fail daripada direktori untuk melihat pratonton.</p></div>';$('open-original').removeAttribute('href');}
function showFile(n){
 const original=fileUrl(n),preview=fileUrl(n,true);if(!original){note('Pautan fail tidak sah.',true);return;}
 selected=n;$('preview-title').textContent=n.title;$('close-preview').hidden=false;$('preview-actions').hidden=false;$('open-original').href=original;$('preview-body').replaceChildren();
 if(preview){const f=document.createElement('iframe');f.title='Pratonton '+n.title;f.src=preview;f.referrerPolicy='no-referrer';f.setAttribute('allowfullscreen','');$('preview-body').append(f);}
 else $('preview-body').innerHTML='<div class="empty-preview"><strong>Pratonton terbenam tidak tersedia</strong><p>Gunakan Buka Drive asal untuk membuka fail ini.</p></div>';
 if(matchMedia('(max-width:900px)').matches)$('preview').scrollIntoView({block:'start',behavior:'smooth'});
}
function selectNode(n){if(!n)return;if(n.kind==='folder')openFolder(n);else if(n.kind==='driveFolder')openDrive(n);else showFile(n);}
async function connectDrive(){
 if(!allowed)return;
 if(typeof google==='undefined'||!google.accounts?.oauth2){note('Google Identity Services belum tersedia. Muat semula atau buka Drive asal.',true);return;}
 const gen=epoch,v=++authVersion,expected=String(parent.FiAuthenticatedUser?.email||'').toLowerCase();
 if(!expected){note('Identiti Google belum tersedia.',true);return;}
 const client=google.accounts.oauth2.initTokenClient({client_id:CLIENT,scope:'openid email '+SCOPE,include_granted_scopes:false,login_hint:expected,callback:async response=>{
  if(!allowed||gen!==epoch||v!==authVersion)return;
  try{
   if(response.error||!response.access_token||!google.accounts.oauth2.hasGrantedAllScopes(response,SCOPE))throw Error('Kebenaran baca metadata Drive tidak diberikan.');
   const r=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+response.access_token},cache:'no-store'});
   if(!r.ok)throw Error('Identiti akaun Drive tidak dapat disemak.');
   const u=await r.json();if(String(u.email||'').toLowerCase()!==expected||u.email_verified!==true)throw Error('Gunakan akaun MOE yang sama seperti Dashboard Guru.');
   if(!allowed||gen!==epoch||v!==authVersion)return;
   token=response.access_token;tokenExpiry=Date.now()+Number(response.expires_in||3600)*1000;updateDriveButton();note('Drive disambung menggunakan akaun Google anda.');
   if(drivePath.length)await readFolder();
  }catch(e){if(allowed&&gen===epoch&&v===authVersion){token='';tokenExpiry=0;updateDriveButton();renderDirectory();note(e.message,true);}}
 },error_callback:()=>{if(allowed&&gen===epoch&&v===authVersion)note('Sambungan Drive dibatalkan atau popup disekat.',true);}});
 try{client.requestAccessToken({prompt:'select_account'});}catch(e){note('Popup Google tidak dapat dibuka. Gunakan pautan Drive asal.',true);}
}
function disconnectDrive(){authVersion++;token='';tokenExpiry=0;driveGeneration++;driveLoading=false;driveItems=[];pageToken='';driveError='';closePreview();updateDriveButton();renderDirectory();note('Sambungan metadata Drive ditamatkan pada modul ini.');}
function driveNode(f){
 if(!validId(f.id))return null;
 const m=String(f.mimeType||''),kind=m==='application/vnd.google-apps.folder'?'driveFolder':'driveFile';
 const type={'application/vnd.google-apps.document':'document','application/vnd.google-apps.spreadsheet':'spreadsheets','application/vnd.google-apps.presentation':'presentation','application/vnd.google-apps.drawing':'drawings','application/vnd.google-apps.form':'forms'}[m]||'file';
 return {id:f.id,driveId:f.id,kind,title:String(f.name||'Fail tanpa nama').slice(0,500),mimeType:m,driveType:type,resourceKey:validKey(f.resourceKey)?f.resourceKey:''};
}
async function readFolder(more=false){
 const bearer=activeToken(),n=drivePath.at(-1);if(!allowed||!n||!bearer||!validId(n.driveId)||driveLoading)return;
 const gen=++driveGeneration,session=epoch;driveLoading=true;driveError='';if(!more){driveItems=[];pageToken='';}renderDirectory();
 try{
  const params=new URLSearchParams({q:"'"+n.driveId+"' in parents and trashed = false",fields:'nextPageToken,files(id,name,mimeType,resourceKey),incompleteSearch',pageSize:'100',orderBy:'folder,name',supportsAllDrives:'true',includeItemsFromAllDrives:'true'});
  if(more&&pageToken)params.set('pageToken',pageToken);
  const headers={Authorization:'Bearer '+bearer};if(validKey(n.resourceKey))headers['X-Goog-Drive-Resource-Keys']=n.driveId+'/'+n.resourceKey;
  const res=await fetch('https://www.googleapis.com/drive/v3/files?'+params,{headers,cache:'no-store'});
  if(gen!==driveGeneration||session!==epoch||!allowed)return;
  if(res.status===401){token='';tokenExpiry=0;throw Error('Sesi Google Drive tamat. Sambung semula.');}
  if(!res.ok)throw Error(res.status===403||res.status===404?'Folder tidak tersedia kepada akaun ini / API Drive belum diluluskan.':'Drive belum dapat memberikan senarai.');
  const data=await res.json();if(gen!==driveGeneration||session!==epoch||!allowed)return;
  const rows=(data.files||[]).map(driveNode).filter(Boolean);const map=new Map([...driveItems,...rows].map(x=>[x.id,x]));driveItems=[...map.values()];pageToken=String(data.nextPageToken||'');if(data.incompleteSearch)note('Senarai Drive mungkin belum lengkap. Semak folder asal.');
 }catch(e){if(gen===driveGeneration&&session===epoch&&allowed)driveError=e.message;}
 finally{if(gen===driveGeneration&&session===epoch&&allowed){driveLoading=false;renderDirectory();}}
}
function editType(){const isFolder=$('entry-kind').value==='folder';$('url-label').hidden=isFolder;$('entry-url').required=!isFolder;}
function startEdit(n=null){
 if(!actor?.admin||busy||drivePath.length)return;
 editNode=n;$('edit-dialog').querySelector('.form-error')?.remove();$('edit-title').textContent=n?'Edit entri':'Tambah entri';$('entry-name').value=n?.title||'';$('entry-kind').value=n?.kind||'folder';$('entry-kind').disabled=!!n;$('entry-url').value=n?.url||'';$('entry-description').value=n?.description||'';$('entry-audience').value=n?.audience||'all';
 const allowedParents=[...Object.entries(UNITS).map(([id,[name]])=>[id,name]),...nodes.filter(x=>x.kind==='folder'&&x.id!==n?.id&&!pathFor(x.id).arr.some(p=>p.id===n?.id)).map(x=>[x.id,labelFor(x.id)])];
 $('entry-parent').innerHTML=allowedParents.map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('');$('entry-parent').value=n?.parent||folder;editType();$('edit-dialog').showModal();
}
$('entry-kind').onchange=editType;$('cancel-edit').onclick=()=>{$('edit-dialog').close();editNode=null;};
$('edit-form').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!actor?.admin)return;busy=true;$('save-entry').disabled=true;
 try{const input={id:editNode?.id||'EF-'+crypto.randomUUID(),kind:$('entry-kind').value,title:$('entry-name').value,parent:$('entry-parent').value,audience:$('entry-audience').value,description:$('entry-description').value,url:$('entry-url').value};apply(await request('efailPut',{node:input,expectedRevision:revision}));if(!allowed)return;$('edit-dialog').close();editNode=null;render();note('Entri direktori disimpan.');}
 catch(e){if(allowed)note(e.message,true);if($('edit-dialog').open){let err=$('edit-dialog').querySelector('.form-error');if(!err){err=document.createElement('p');err.className='notice error form-error';$('edit-form').prepend(err);}err.textContent=e.message;}}
 finally{busy=false;$('save-entry').disabled=false;}
});
async function remove(n){
 if(!n||!actor?.admin||busy)return;
 $('remove-description').textContent=n.title;$('remove-dialog').returnValue='cancel';$('remove-dialog').showModal();
 const choice=await new Promise(r=>$('remove-dialog').addEventListener('close',()=>r($('remove-dialog').returnValue),{once:true}));
 if(choice!=='confirm'||!allowed||busy)return;busy=true;try{apply(await request('efailRemove',{id:n.id,expectedRevision:revision}));if(allowed){if(selected?.id===n.id)closePreview();render();note('Entri dibuang daripada direktori; Drive asal kekal.');}}
 catch(e){if(allowed)note(e.message,true);}finally{busy=false;}
}
$('units').onclick=e=>{const b=e.target.closest('[data-unit]');if(b&&!busy)changeUnit(b.dataset.unit);};
$('search').oninput=renderDirectory;
$('items').onclick=e=>{const b=e.target.closest('button');if(!b||busy)return;
 if(b.dataset.node)selectNode(node(b.dataset.node));
 if(b.dataset.drive){const n=driveItems.find(x=>x.id===b.dataset.drive);if(n)n.kind==='driveFolder'?openSub(n):showFile(n);}
 if(b.dataset.edit)startEdit(node(b.dataset.edit));if(b.dataset.remove)remove(node(b.dataset.remove));
 if(b.dataset.action==='connect')connectDrive();if(b.dataset.action==='retry')readFolder();};
$('breadcrumbs').onclick=e=>{const b=e.target.closest('button');if(!b||busy)return;
 if(b.dataset.path){const p=b.dataset.path;if(UNITS[p])changeUnit(p);else if(node(p))openFolder(node(p));}
 if(b.dataset.drivePath!==undefined){const i=Number(b.dataset.drivePath);if(Number.isInteger(i)&&i>=0&&i<drivePath.length){drivePath=drivePath.slice(0,i+1);driveGeneration++;driveLoading=false;driveItems=[];pageToken='';closePreview();render();readFolder();}}};
$('up').onclick=()=>{if(!busy)goUp();};$('refresh').onclick=refresh;$('add').onclick=()=>startEdit();$('drive-connect').onclick=connectDrive;$('drive-disconnect').onclick=disconnectDrive;$('more').onclick=()=>readFolder(true);$('close-preview').onclick=closePreview;
$('layout').onclick=()=>{grid=!grid;$('layout').textContent=grid?'Senarai':'Grid';$('layout').setAttribute('aria-pressed',String(grid));renderDirectory();};
$('expand').onclick=()=>{const on=$('preview').classList.toggle('expanded');$('expand').textContent=on?'Kecilkan':'Besarkan';};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('preview').classList.contains('expanded')){$('preview').classList.remove('expanded');$('expand').textContent='Besarkan';}});
async function start(){
 if(starting||allowed)return;starting=true;const gen=++epoch;$('gate').textContent='Menyediakan direktori rasmi UAT...';
 try{const r=await request('efailBootstrap');if(gen!==epoch)return;apply(r);allowed=true;$('gate').hidden=true;$('app').hidden=false;render();}
 catch(e){if(gen===epoch){$('gate').textContent=e.message;const b=document.createElement('button');b.textContent='Cuba semula';b.onclick=start;$('gate').append(' ',b);}}
 finally{if(gen===epoch)starting=false;}
}
function revoke(){epoch++;allowed=false;starting=false;authVersion++;token='';tokenExpiry=0;nodes=[];actor=null;busy=false;unit='pentadbiran';folder=unit;driveGeneration++;leaveDrive();closePreview();$('search').value='';$('app').hidden=true;$('gate').hidden=false;$('gate').textContent='Buka melalui Dashboard Guru dengan akaun MOE aktif.';if($('edit-dialog').open)$('edit-dialog').close();if($('remove-dialog').open)$('remove-dialog').close();}
window.addEventListener('message',e=>{if(parent===window||e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_EFAIL_ACCESS')return;e.data.allowed===true?start():revoke();});
if(parent!==window){parent.postMessage({type:'SEMAKMUR_EFAIL_REQUEST'},location.origin);setTimeout(()=>{if(!allowed&&!starting)$('gate').textContent='Akses belum disahkan. Buka semula melalui Dashboard Guru.';},9000);}else revoke();
})();
