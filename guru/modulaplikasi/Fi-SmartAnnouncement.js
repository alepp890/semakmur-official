/* P04 NEXT R1 — actual authenticated same-origin workspace. No direct DB access. */
(()=>{'use strict';
const BUILD='P04-NEXT-R4',MAX_INPUT=25*1024*1024,MAX_PIXELS=40000000,MAX_JPEG=108000;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const $=id=>document.getElementById(id),body=$('ann-body'),tabs=$('ann-tabs'),banner=$('ann-pending'),toast=$('status');
const types={TEXT:'Teks sahaja',POSTER_ONLY:'Poster sahaja',POSTER_TEXT:'Poster + maklumat'},audiences={PARENT:'Penjaga',GURU:'Guru',BOTH:'Guru dan penjaga'},frequencies={OPEN:'Setiap kali aplikasi dibuka',ONCE:'Sekali',DAILY:'Setiap hari',INTERVAL:'Setiap beberapa hari'};
function infer(a){return a.kind||(!a.poster?'TEXT':a.title||a.body?'POSTER_TEXT':'POSTER_ONLY');}
function status(a,day=today()){return a.status!=='PUBLISHED'?'ended':a.end&&a.end<day?'ended':a.start>day?'upcoming':'active';}
const statuses={active:'Aktif',upcoming:'Akan datang',ended:'Tamat / ditarik'};
const label=a=>a.title||a.body?.slice(0,65)||'Poster tanpa tajuk';
const fmt=n=>n>=1048576?(n/1048576).toFixed(2)+' MB':(n/1024).toFixed(1)+' KB';
const opt=(m,v)=>Object.entries(m).map(([k,n])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(n)+'</option>').join('');
function asData(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(Error('Poster gagal dibaca.'));r.onload=()=>resolve(String(r.result).split(',')[1]);r.readAsDataURL(blob);});}
function encode(canvas,q){return new Promise((resolve,reject)=>{canvas.toBlob(b=>b?resolve(b):reject(Error('Poster gagal diproses.')),'image/jpeg',q);});}
async function jpeg(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>MAX_INPUT)throw Error('Pilih JPG/JPEG, PNG atau WEBP; maksimum 25 MB.');
 let bitmap;try{bitmap=await createImageBitmap(file);}catch(_){throw Error('Fail imej rosak atau format tidak disokong.');}
 const canvas=document.createElement('canvas');
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>MAX_PIXELS)throw Error('Dimensi poster melebihi 40 megapiksel.');
  const long=Math.max(bitmap.width,bitmap.height),bounds=[1600,1400,1200,1000,850,700,600,480,360];
  let previous=0;
  for(const bound of bounds){
   const side=Math.min(long,bound);if(side===previous)continue;previous=side;
   const scale=side/long;canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const c=canvas.getContext('2d',{alpha:false});if(!c)throw Error('Pemproses imej tidak tersedia.');
   c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(bitmap,0,0,canvas.width,canvas.height);
   // Prefer readable dimensions/quality; reduce dimensions as well as quality if needed.
   for(const quality of [.9,.82,.74,.66,.58,.5]){
    const blob=await encode(canvas,quality);if(blob.size>MAX_JPEG||blob.type!=='image/jpeg')continue;
    const base64=await asData(blob);
    if(base64.length<=144000&&/^[A-Za-z0-9+/]+={0,2}$/.test(base64))return {base64,bytes:blob.size,originalBytes:file.size,width:canvas.width,height:canvas.height,originalWidth:bitmap.width,originalHeight:bitmap.height};
   }
  }
  throw Error('Poster tidak dapat dipadatkan dalam had storan. Cuba imej lain.');
 }finally{bitmap.close();canvas.width=1;canvas.height=1;}
}
let uid='',ctl=null,busy=false,access=false,loaded=false,tab='all',items=[],classes=[],feed=[],events=[],editing=null,poster=null,uploadError=false,pending=null,pendingPayload=null,toastTimer=null;
const KEY='semakmur-p04-ann-pending-r1';
function active(){try{return access&&ctl&&!ctl.signal.aborted&&parent.FiDashboard?.announcementScope?.(uid,window)===true;}catch(_){return false;}}
function api(op,d={},rid,options={}){if(!active())throw Error('Sesi berubah. Buka semula modul.');return parent.FiDashboard.announcementRequest(op,d,rid,ctl.signal,uid,window,options);}
let progress=null;
 function stopProgress(){progress?.close();progress=null;}
 function message(s,kind=''){
  stopProgress();toast.hidden=true;
  if(!s)return;
  if(kind==='pending'){progress=window.FiDialogCore.progress(s);return;}
  if(kind==='error'||kind==='success'){void window.FiDialogCore.result(kind,kind==='success'?'Berjaya':'Tindakan belum selesai',s);return;}
  // Neutral information stays in the workspace, not a success toast.
  toast.textContent=s;toast.className='ann-inline-info';toast.hidden=false;
 }
 async function confirmAction(s){
  stopProgress();const confirmed=await window.FiDialogCore.confirm(s,{title:'Pengesahan tindakan',confirmLabel:'Sahkan'});
  if(confirmed&&active())message('Menghantar permintaan…','pending');
  return confirmed&&active();
 }
function saveMarker(v){
 pending=v;
 try{if(v)sessionStorage.setItem(KEY,JSON.stringify({owner:uid,...v}));else sessionStorage.removeItem(KEY);}catch(_){}
 showPending();
}
function readMarker(){
 try{const m=JSON.parse(sessionStorage.getItem(KEY)||'null');if(m?.owner===uid&&/^ANN-[\w-]{16,80}$/.test(m.id)&&/^[\w-]{16,100}$/.test(m.rid)&&['annSave','annWithdraw'].includes(m.operation)&&Number.isSafeInteger(m.revision)&&m.revision>=0)return {id:m.id,rid:m.rid,revision:m.revision,operation:m.operation};sessionStorage.removeItem(KEY);}catch(_){}return null;
}
function showPending(){
 banner.hidden=!pending;if(!pending){banner.replaceChildren();return;}
 banner.innerHTML='<h3>Permintaan belum disahkan</h3><p>Semak resit untuk rekod yang sama. Jangan cipta salinan baharu sebelum status dikenal pasti.</p><div class="ann-actions"><button type="button" data-act="status">Semak resit</button>'+(pendingPayload?'<button type="button" data-act="retry">Hantar semula permintaan sama</button>':'<button type="button" data-act="reconstruct" '+(loaded?'':'disabled')+'>Sediakan semula rekod sama</button>')+'</div>';
}
function setBusy(v){busy=v;body.inert=v;tabs.inert=v;banner.inert=v;$('ann-reload').disabled=v||!access;body.setAttribute('aria-busy',String(v));}
async function run(title,fn){if(busy||!active())return;setBusy(true);message(title,'pending');try{await fn();}catch(e){if(active())message(e.message||'Operasi belum disahkan.','error');}finally{stopProgress();if(active())setBusy(false);}}
function applyTab(){
 for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-current',b.dataset.act==='tab:'+tab||tab==='form'&&b.dataset.act==='new'?'page':'false');
}
function summary(){return '<div class="ann-summary">'+[['all','Semua rekod',items.length],...['active','upcoming','ended'].map(s=>[s,statuses[s],items.filter(a=>status(a)===s).length])].map(([k,l,n])=>'<div class="ann-card"><small>'+esc(l)+'</small><strong>'+n+'</strong></div>').join('')+'</div>';}
function targetName(a){const t=a.target||{};return t.kind==='CLASS'?classes.find(c=>c.id===t.value)?.name||'Kelas':t.kind==='YEAR'?(t.value==='PRA'?'Prasekolah':'Tahun '+t.value):t.kind==='TAHAP'?'Tahap '+t.value:'Semua';}
function list(){
 tab=tab==='form'?'all':tab;editing=null;poster=null;uploadError=false;applyTab();
 if(tab==='feed'){
  const rows=items.filter(a=>status(a)==='active'&&['GURU','BOTH'].includes(a.audience)&&a.target?.kind==='ALL'&&infer(a)!=='POSTER_ONLY');
  body.innerHTML='<div class="ann-card"><div class="ann-section-head"><h2>Pengumuman untuk Guru</h2></div>'+ (rows.length?rows.map(a=>'<article class="ann-card"><h3>'+esc(label(a))+'</h3><small>'+esc(a.eventDate||a.start)+'</small><p style="white-space:pre-wrap">'+esc(a.body)+'</p></article>').join(''):'<p class="ann-empty">Tiada pengumuman teks aktif.</p>')+'</div>';return;
 }
 const rows=items.filter(a=>tab==='all'||status(a)===tab).sort((a,b)=>String(b.updated).localeCompare(String(a.updated)));
 body.innerHTML=summary()+'<section class="ann-card ann-records"><div class="ann-section-head"><h2>'+esc(tab==='all'?'Senarai pengumuman':statuses[tab])+'</h2><small>'+rows.length+' rekod</small></div>'+
 (rows.length?'<div class="ann-table-wrap"><table class="ann-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col">Pengumuman / jenis</th><th scope="col">Penerima</th><th scope="col">Tarikh paparan</th><th scope="col">Status</th><th scope="col">Tindakan</th></tr></thead><tbody role="rowgroup">'+rows.map(a=>'<tr role="row"><td role="cell" class="ann-record-title"><strong>'+esc(label(a))+'</strong><br><small>'+esc(types[infer(a)])+'</small></td><td role="cell"><span class="ann-mobile-label">Penerima / sasaran</span>'+esc(audiences[a.audience])+'<br><small>'+esc(targetName(a))+'</small></td><td role="cell"><span class="ann-mobile-label">Tarikh paparan</span>'+esc(a.start)+'<br><small>'+esc(a.end?'hingga '+a.end:'Tiada tarikh tamat')+'</small></td><td role="cell" class="ann-record-status"><span class="ann-mobile-label">Status</span><span class="ann-badge '+status(a)+'">'+esc(a.status==='WITHDRAWN'?'Ditarik balik':statuses[status(a)])+'</span></td><td role="cell" class="ann-record-actions"><div class="ann-actions"><button type="button" data-act="edit" data-id="'+esc(a.id)+'">Edit / Pratonton</button>'+(a.status==='PUBLISHED'?'<button type="button" class="danger" data-act="withdraw" data-id="'+esc(a.id)+'">Tarik balik</button>':'')+'</div></td></tr>').join('')+'</tbody></table></div>':'<p class="ann-empty">Tiada pengumuman dalam kategori ini.</p>')+'</section>';
}
async function load(force=false){
 const r=await api('annList',{},undefined,{refresh:force});if(!active())return;
 if(!r.canManage||!Array.isArray(r.items)||!Array.isArray(r.classes))throw Error('Akses pengurusan belum disahkan.');
 items=r.items;classes=r.classes;feed=r.feed||[];loaded=true;tabs.hidden=false;showPending();tab='all';list();
 message('');
}
function fresh(id= 'ANN-'+crypto.randomUUID()){return {id,revision:0,kind:'TEXT',title:'',body:'',start:today(),end:today(),eventDate:'',noEnd:false,audience:'PARENT',target:{kind:'ALL',value:''},frequency:'DAILY',every:1,poster:false};}
function form(a){
 tab='form';applyTab();editing=a||fresh();const v=editing;poster=null;uploadError=false;events=[];
 const rawY=+today().slice(0,4),sourceY=+(v.source?.date||v.eventDate||v.start).slice(0,4),years=[...new Set([rawY-1,rawY,rawY+1,rawY+2,sourceY])].sort((a,b)=>a-b);
 const yearOptions=years.map(y=>'<option value="'+y+'" '+(y===sourceY?'selected':'')+'>'+y+'</option>').join('');
 body.innerHTML='<div class="ann-form-layout"><div><section class="ann-card"><div class="ann-section-head"><h2>'+ (v.revision?'Edit pengumuman':'Pengumuman baharu')+'</h2><button type="button" data-act="tab:all">Senarai rekod</button></div><div class="ann-grid"><label>Jenis pengumuman<select id="ann-kind">'+opt(types,infer(v))+'</select></label><label>Sumber<select id="ann-source">'+opt({'':'Manual','TAKWIM':'Takwim'},v.source?'TAKWIM':'')+'</select></label><div id="ann-cal" class="ann-wide ann-grid" '+(v.source?'':'hidden')+'><div class="ann-input-group"><label>Tahun<select id="ann-year">'+yearOptions+'</select></label><button type="button" data-act="calendar">Ambil Takwim</button></div><label>Program<select id="ann-event">'+(v.source?'<option value="'+esc(v.source.id)+'">'+esc(v.source.title)+'</option>':'<option value="">Pilih program</option>')+'</select></label></div><div id="ann-details" class="ann-wide ann-fields"><label>Tajuk (pilihan jika maklumat diisi)<input id="ann-title" maxlength="180" value="'+esc(v.title)+'"></label><label>Maklumat (pilihan jika tajuk diisi)<textarea id="ann-text" rows="5" maxlength="2000">'+esc(v.body)+'</textarea></label></div></div></section><section class="ann-card"><h2>Jadual paparan</h2><div class="ann-grid" style="margin-top:12px"><label>Tarikh mula<input type="date" id="ann-start" value="'+esc(v.start)+'"></label><label id="ann-date-label">Tarikh tamat program (pilihan)<input type="date" id="ann-date" value="'+esc(v.eventDate||'')+'"></label><label id="ann-end-label">Tarikh tamat paparan<input type="date" id="ann-end" value="'+esc(v.end||'')+'"></label><label class="ann-check"><input type="checkbox" id="ann-noend" '+(v.noEnd||!v.end?'checked':'')+'> Tiada tarikh tamat paparan</label><small class="ann-wide" id="ann-date-help"></small><label>Penerima<select id="ann-audience">'+opt(audiences,v.audience)+'</select></label><label>Sasaran<select id="ann-target">'+opt({ALL:'Semua',TAHAP:'Tahap',YEAR:'Tahun',CLASS:'Kelas'},v.target.kind)+'</select></label><label id="ann-scope-label">Pilihan sasaran<select id="ann-scope"></select></label><div id="ann-frequency" class="ann-wide ann-grid"><label>Kekerapan poster<select id="ann-freq">'+opt(frequencies,v.frequency)+'</select></label><label id="ann-every-label">Selang hari (1–30)<input type="number" id="ann-every" min="1" max="30" step="1" value="'+esc(v.every||1)+'"></label></div></div></section><section id="ann-upload" class="ann-card"><h2>Fail poster</h2><div class="ann-fields" style="margin-top:12px"><label>Pilih imej<input type="file" id="ann-file" accept="image/jpeg,image/png,image/webp"></label><small>JPG/JPEG, PNG atau WEBP · maksimum 25 MB asal, 40 MP. Dipadatkan secara automatik kepada JPEG maksimum 108,000 bait (lebih kurang 105 KB). Nisbah asal dikekalkan.</small><label class="ann-check"><input type="checkbox" id="ann-keep" '+(v.poster?'checked':' disabled')+'> Kekalkan poster sedia ada</label><button type="button" data-act="remove">Buang pilihan fail</button><small id="ann-file-info">Tiada fail baharu dipilih.</small></div></section><div class="ann-actions"><button type="button" data-act="preview">Pratonton</button><button type="button" class="primary" data-act="save">Terbitkan (UAT)</button></div></div><section class="ann-card ann-preview"><h2>Pratonton</h2><div id="ann-preview" class="ann-preview"><p>Pratonton selepas memilih fail atau mengisi maklumat.</p></div></section></div>';
 targets(v.target.value);fields();
}
function targets(value=''){
 const a=$('ann-audience').value,k=$('ann-target');if(a!=='PARENT')k.value='ALL';k.disabled=a!=='PARENT';
 const opts=k.value==='TAHAP'?{'1':'Tahap 1','2':'Tahap 2'}:k.value==='YEAR'?{PRA:'Prasekolah',1:'Tahun 1',2:'Tahun 2',3:'Tahun 3',4:'Tahun 4',5:'Tahun 5',6:'Tahun 6'}:k.value==='CLASS'?Object.fromEntries(classes.map(c=>[c.id,c.name])):{'':'Semua'};
 $('ann-scope').innerHTML=opt(opts,value);$('ann-scope-label').hidden=k.value==='ALL';
}
function fields(){
 const kind=$('ann-kind').value,calendar=$('ann-source').value==='TAKWIM',isPoster=kind!=='TEXT',posterOnly=kind==='POSTER_ONLY';
 $('ann-details').hidden=posterOnly;$('ann-upload').hidden=!isPoster;$('ann-frequency').hidden=!isPoster;$('ann-cal').hidden=!calendar;
 $('ann-date-label').hidden=posterOnly&&!calendar;
 if(posterOnly&&!calendar)$('ann-date').value='';
 const event=$('ann-date').value,noEnd=$('ann-noend');
 if(event&&noEnd.checked){noEnd.checked=false;$('ann-end').value=event;}
 noEnd.disabled=!!event;$('ann-date').readOnly=calendar;
 $('ann-end-label').hidden=noEnd.checked;$('ann-date-help').textContent=event?'Paparan mesti tamat selewat-lewatnya pada tarikh tamat program.':'Jika tiada tarikh tamat paparan, pengumuman kekal sehingga ditarik balik.';
 $('ann-every-label').hidden=$('ann-freq').value!=='INTERVAL';$('ann-every').disabled=$('ann-every-label').hidden;
}
function data(){
 const kind=$('ann-kind').value,isPoster=kind!=='TEXT',source=$('ann-source').value==='TAKWIM',noEnd=$('ann-noend').checked;
 const d={id:editing.id,revision:editing.revision,kind,title:kind==='POSTER_ONLY'?'':$('ann-title').value.trim(),body:kind==='POSTER_ONLY'?'':$('ann-text').value.trim(),start:$('ann-start').value,end:noEnd?'':$('ann-end').value,eventDate:$('ann-date').value,noEnd,audience:$('ann-audience').value,target:{kind:$('ann-target').value,value:$('ann-scope').value},frequency:isPoster?$('ann-freq').value:'DAILY',every:isPoster&&$('ann-freq').value==='INTERVAL'?Number($('ann-every').value):1,sourceId:source?$('ann-event').value:'',sourceYear:$('ann-year').value,jpeg:isPoster?poster?.base64||'':'',keepPoster:isPoster&&!poster&&$('ann-keep').checked};
 if(source&&!d.sourceId)throw Error('Pilih program Takwim.');
 if(kind!=='POSTER_ONLY'&&!d.title&&!d.body)throw Error('Isi tajuk atau maklumat pengumuman.');
 if(isPoster&&uploadError)throw Error('Fail terakhir tidak sah. Pilih semula atau buang fail.');
 if(isPoster&&!d.jpeg&&!d.keepPoster)throw Error('Pilih poster atau kekalkan poster sedia ada.');
 if(!d.start||!noEnd&&(!d.end||d.end<d.start))throw Error('Semak tarikh mula dan tamat paparan.');
 if(d.eventDate&&(d.end>d.eventDate||d.start>d.eventDate))throw Error('Tarikh paparan tidak boleh melebihi tarikh tamat program.');
 if(!Number.isInteger(d.every)||d.every<1||d.every>30)throw Error('Selang hari mesti nombor bulat 1 hingga 30.');
 if(d.target.kind!=='ALL'&&!d.target.value)throw Error('Pilih sasaran.');
 return d;
}
function showImage(d,img){
 $('ann-preview').innerHTML=(d.title?'<h3>'+esc(d.title)+'</h3>':'')+(d.body?'<p>'+esc(d.body)+'</p>':'')+(img&&/^[A-Za-z0-9+/]+={0,2}$/.test(img)?'<img alt="Pratonton poster" src="data:image/jpeg;base64,'+img+'">':'');
}
function upsert(item){if(!item)return;items=items.filter(a=>a.id!==item.id);items.push(item);}
async function submit(p,d,priorUncertain){
 pendingPayload=d;saveMarker(p);
 try{
  const r=await api(p.operation,d,p.rid);
  if(!active())return;
  if(r.received!==true||r.id!==p.id||r.revision!==p.revision+1)throw Error('Resit belum sepadan. Semak status.');
  upsert(r.item);pendingPayload=null;saveMarker(null);tab='all';list();message('Pengumuman '+(p.operation==='annSave'?'berjaya disimpan.':'telah ditarik balik.'),'success');
 }catch(e){
  if(!active())return;
  // Only an explicit, verified non-commit response to the FIRST attempt clears the fence.
  if(e.announcementOutcome==='REJECTED'&&!priorUncertain){pendingPayload=null;saveMarker(null);}
  throw e;
 }
}
function newPending(operation,d){return {operation,id:d.id,revision:d.revision,rid:crypto.randomUUID()};}
async function checkReceipt(){
 if(!pending)return;
 const p=pending,r=await api('annStatus',{id:p.id,revision:p.revision,operation:p.operation,requestId:p.rid});
 if(!active()||pending!==p)return;
 if(r.status==='COMMITTED'&&r.id===p.id&&r.revision===p.revision+1){pendingPayload=null;saveMarker(null);try{await load(true);message('Resit mengesahkan transaksi berjaya.','success');}catch(_){message('Resit mengesahkan transaksi berjaya. Muat semula senarai.','error');}return;}
 if(r.status==='NOT_CONFIRMED'){message('Belum ada resit. Ini bukan bukti transaksi gagal. Cuba semula rekod sama sahaja.','error');return;}
 throw Error('Resit tidak sah.');
}
document.addEventListener('change',e=>{
 if(!active()||busy||!editing)return;const id=e.target.id;
 if(id==='ann-audience'||id==='ann-target')targets();
 if(id==='ann-kind'){
  if($('ann-kind').value==='POSTER_ONLY'&&!editing.revision&&$('ann-source').value!=='TAKWIM'){$('ann-date').value='';$('ann-noend').checked=true;}
  fields();
 }
 if(id==='ann-source'){$('ann-event').innerHTML='<option value="">Pilih program</option>';events=[];if(e.target.value!=='TAKWIM')$('ann-date').value='';fields();}
 if(id==='ann-year'){$('ann-event').innerHTML='<option value="">Pilih program</option>';events=[];}
 if(['ann-date','ann-noend','ann-freq'].includes(id))fields();
 if(id==='ann-event'){const v=events.find(y=>y.id===e.target.value);if(v){$('ann-title').value=v.title;$('ann-date').value=v.end;$('ann-start').value=v.date;$('ann-end').value=v.end;$('ann-noend').checked=false;$('ann-text').value=[v.date,v.time,v.location].filter(Boolean).join(' · ');fields();}}
 if(id==='ann-file'){
  poster=null;uploadError=false;$('ann-preview').replaceChildren();$('ann-file-info').textContent='Tiada fail baharu dipilih.';
  if(!e.target.files?.length)return;
  $('ann-keep').checked=false;uploadError=true;
  void run('Mengoptimumkan poster…',async()=>{const v=await jpeg(e.target.files[0]);if(!active())return;poster=v;uploadError=false;$('ann-file-info').textContent=fmt(v.originalBytes)+' → '+fmt(v.bytes)+' · '+v.width+' × '+v.height+' px · JPEG';showImage({title:'',body:''},v.base64);message('Poster dioptimumkan: '+fmt(v.bytes)+'.','success');});
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const op=b.dataset.act;
 if(op==='close'){try{parent.postMessage({type:'SEMAKMUR_ANN_CLOSE'},location.origin);}catch(_){}return;}
 if(!active()||busy)return;
 if(op==='reload')return void run('Menyemak senarai pengumuman…',()=>load(true));
 if(op==='status')return void run('Menyemak resit…',checkReceipt);
 if(op==='retry'&&pending&&pendingPayload)return void run('Menghantar semula ID yang sama…',()=>submit(pending,pendingPayload,true));
 if(op==='reconstruct'&&pending&&!pendingPayload){
  if(pending.operation==='annWithdraw'){pendingPayload={id:pending.id,revision:pending.revision};showPending();return message('Permintaan asal tersedia untuk dihantar semula.');}
  const a=items.find(x=>x.id===pending.id);
  if(a&&a.revision!==pending.revision)return message('Revisi rekod berubah. Semak resit dahulu.','error');
  if(!a&&pending.revision!==0)return message('Rekod asal belum tersedia. Muat semula senarai.','error');
  form(a||fresh(pending.id));return message('Isi semula maklumat untuk ID asal. Sistem tidak akan mencipta ID baharu.');
 }
 if(!loaded)return;
 if(op.startsWith('tab:')){tab=op.slice(4);return list();}
 if(op==='new'){if(pending)return message('Semak permintaan tertunggak dahulu.','error');return form();}
 if(op==='edit'){if(pending)return message('Semak permintaan tertunggak dahulu.','error');const a=items.find(x=>x.id===b.dataset.id);if(a)form(a);return;}
 if(op==='remove'){poster=null;uploadError=false;$('ann-file').value='';$('ann-file-info').textContent='Tiada fail baharu dipilih.';$('ann-preview').replaceChildren();return;}
 if(op==='calendar')return void run('Mengambil Takwim…',async()=>{const r=await api('annCalendar',{year:$('ann-year').value});if(!active())return;events=r.items||[];$('ann-event').innerHTML='<option value="">Pilih program</option>'+events.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.date)+' · '+esc(v.title)+'</option>').join('');message('Pilih program daripada Takwim.');});
 if(op==='preview')return void run('Menyediakan pratonton…',async()=>{const d=data();let img=d.jpeg;if(d.keepPoster)img=(await api('annPreview',{id:d.id,revision:d.revision})).jpeg;if(!active())return;showImage(d,img);message('Pratonton sahaja.');});
 if(op==='save')return void run('Menyimpan pengumuman…',async()=>{
  const d=data();if(pending&&(pending.operation!=='annSave'||pending.id!==d.id||pending.revision!==d.revision))throw Error('Selesaikan permintaan asal terlebih dahulu.');
  if(pending&&pendingPayload&&JSON.stringify(pendingPayload)!==JSON.stringify(d))throw Error('Permintaan terdahulu belum disahkan. Gunakan butang hantar semula permintaan sama.');
  if(!await confirmAction('Terbitkan pengumuman untuk kumpulan UAT yang dipilih?'))return message('Dibatalkan.');
  await submit(pending||newPending('annSave',d),d,!!pending);
 });
 if(op==='withdraw')return void run('Menarik balik pengumuman…',async()=>{
  if(pending)throw Error('Semak permintaan tertunggak dahulu.');const a=items.find(x=>x.id===b.dataset.id);if(!a||!await confirmAction('Tarik balik pengumuman ini?'))return message('Dibatalkan.');
  const d={id:a.id,revision:a.revision};await submit(newPending('annWithdraw',d),d,false);
 });
});
function revoke(){window.FiDialogCore.cancel();stopProgress();access=false;ctl?.abort();ctl=null;uid='';loaded=false;items=[];classes=[];feed=[];events=[];poster=null;editing=null;pending=null;pendingPayload=null;setBusy(false);tabs.hidden=true;banner.hidden=true;banner.replaceChildren();body.innerHTML='<div class="ann-empty">Akses modul tidak tersedia. Kembali ke Dashboard.</div>';message('');}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_ANN_ACCESS')return;
 if(e.data.allowed!==true){revoke();return;}
 const owner=parent.FiAuthenticatedUser?.uid;
 if(access&&uid===owner&&active())return;
 revoke();uid=owner||'';ctl=new AbortController();access=true;
 if(!active()){revoke();return;}
 pending=readMarker();showPending();void run('Menyemak rekod pengumuman…',load);
});
window.addEventListener('pagehide',revoke);
// Visibility changes and switching windows do not close this workspace.
// The parent still revokes access on account/role change or actual navigation.
try{if(parent!==window&&parent.location.origin===location.origin)parent.postMessage({type:'SEMAKMUR_ANN_REQUEST'},location.origin);else revoke();}catch(_){revoke();}
window.FiAnnouncementWorkspace=Object.freeze({refresh:()=>{if(active()&&!busy&&!window.FiDialogCore.active())void run('Menyemak senarai pengumuman…',()=>load(true));}});
console.info('[SMART-ANNOUNCEMENT] '+BUILD);
})();
