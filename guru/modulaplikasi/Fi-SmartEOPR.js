(function(){
'use strict';
const BUILD='OPR-V1.0-UAT', UNIT={
 'Kurikulum':{review:'GPK Pentadbiran',folders:['Panitia Bahasa Melayu','Panitia Bahasa Inggeris','Panitia Matematik','Panitia Sains','Panitia Pendidikan Islam','Prasekolah'],colors:['#1e5593','#147987','#514883']},
 'HEM':{review:'GPK HEM',folders:['Disiplin','Bimbingan dan Kaunseling','Kehadiran','Keselamatan','Kesihatan'],colors:['#16724f','#2e6b90','#906a27']},
 'Kokurikulum':{review:'GPK Kokurikulum',folders:['Sukan dan Permainan','Kelab dan Persatuan','Unit Beruniform'],colors:['#824740','#275b77','#436f39']},
 'Pentadbiran':{review:'GPK Pentadbiran',folders:['Pengurusan Sekolah','Latihan Profesional','Mesyuarat'],colors:['#314a86','#715480','#256a70']}
};
const SOURCE={'SURAT':'Smart e-Surat','TAKWIM':'Takwim','LUAR':'e-Keberadaan (Urusan rasmi luar)','PENYERTAAN':'Smart e-Penyertaan','MANUAL':'Program semasa / manual'};
const PEOPLE=['Guru Ujian A','Guru Ujian B','GPK Pentadbiran','GPK HEM','GPK Kokurikulum','Guru Besar','Admin Ujian'];
const STATUS={draft:'Draf',gpk:'Menunggu semakan GPK',gb:'Menunggu pengesahan GB',returned:'Dikembalikan',approved:'Disahkan GB'};
const FIXTURES=[
 {kind:'SURAT',id:'SURAT-U01',title:'Bengkel Pemerkasaan Bahasa Melayu',unit:'Kurikulum',folder:'Panitia Bahasa Melayu',date:'2026-11-30',start:'09:00',end:'11:00',location:'Bilik Mesyuarat',target:'Guru Bahasa Melayu'},
 {kind:'TAKWIM',id:'TAKWIM-U01',title:'Program Keselamatan Murid',unit:'HEM',folder:'Keselamatan',date:'2026-12-01',start:'08:00',end:'09:00',location:'Dewan',target:'Semua murid'},
 {kind:'LUAR',id:'LUAR-U01',owner:'Guru Ujian A',title:'Taklimat Pentaksiran Bilik Darjah',unit:'Kurikulum',folder:'Panitia Bahasa Melayu',date:'2026-12-02',start:'',end:'',location:'',target:''},
 {kind:'PENYERTAAN',id:'SERTAI-U01',title:'Pertandingan Bola Jaring Peringkat Daerah',unit:'Kokurikulum',folder:'Sukan dan Permainan',date:'2026-12-03',start:'08:00',end:'12:00',location:'Gelanggang pertandingan',target:'Pasukan sekolah'}
];
const uid=(prefix)=>prefix+'-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
const fresh=()=>({schema:1,programs:[],reports:[]});
const templates=unit=>['Klasik','Editorial','Modern'].map((label,i)=>({id:unit+'-'+i,label,color:UNIT[unit].colors[i],layout:i}));
const day=date=>{const d=new Date(date+'T12:00:00Z');return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('ms-MY',{weekday:'long',timeZone:'UTC'}).format(d):''};
const timeNow=()=>new Date().toISOString();
const sources=(kind,actor)=>FIXTURES.filter(x=>x.kind===kind&&(!x.owner||x.owner===actor));
const empty=(actor)=>({id:'',programId:'',sourceKind:'MANUAL',sourceId:'',unit:'Kurikulum',folder:'Panitia Bahasa Melayu',template:templates('Kurikulum')[0].id,title:'',date:'',start:'',end:'',location:'',target:'',visitor:'Tiada',visitorName:'',objective:'',strength:'',improve:'',images:[],owner:actor,status:'draft',history:[]});
const fail=msg=>{throw Error(msg)};
function validData(r,complete){
 if(!UNIT[r.unit]||!UNIT[r.unit].folders.includes(r.folder)||!templates(r.unit).some(t=>t.id===r.template))fail('Semak unit, fail dan templat.');
 if(!SOURCE[r.sourceKind])fail('Sumber tidak sah.');
 if(r.sourceKind!=='MANUAL'&&!sources(r.sourceKind,r.owner).some(s=>s.id===r.sourceId))fail('Pilih rekod sumber program yang sah.');
 if(!['Ada','Tiada'].includes(r.visitor))fail('Pilihan pelawat tidak sah.');
 const limits={title:130,location:100,target:110,visitorName:100,objective:330,strength:330,improve:330};
 for(const [key,limit] of Object.entries(limits))if(typeof r[key]!=='string'||r[key].length>limit)fail('Isi '+key+' dalam had aksara.');
 if(!Array.isArray(r.images)||r.images.length>4||r.images.some(x=>typeof x!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x)||x.length>7200000))fail('Gambar mesti JPEG, PNG atau WebP yang sah.');
 if(!complete)return;
 for(const k of ['objective','strength','improve'])if(r[k].split(/\n/).filter(x=>x.trim()).length>7)fail('Gunakan maksimum 7 baris teks bagi setiap rumusan untuk memastikan A4 boleh dibaca.');
 for(const [key,label] of Object.entries({title:'tajuk',date:'tarikh',start:'masa mula',end:'masa tamat',location:'lokasi',target:'sasaran',objective:'objektif',strength:'kekuatan',improve:'cadangan'}))if(!String(r[key]||'').trim())fail('Lengkapkan '+label+'.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!day(r.date)||new Date(r.date+'T12:00:00Z').toISOString().slice(0,10)!==r.date)fail('Tarikh tidak sah.');
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.end)||r.end<=r.start)fail('Masa tamat mesti selepas masa mula.');
 if(r.visitor==='Ada'&&!r.visitorName.trim())fail('Isi nama / butiran pelawat.');
 if(r.images.length!==4)fail('Empat gambar wajib sebelum dihantar.');
}
function canEdit(r,actor){return !!r&&r.owner===actor&&['draft','returned'].includes(r.status)}
function save(state,input,actor,submit=false){
 if(!['Guru Ujian A','Guru Ujian B'].includes(actor))fail('Pilih Guru Ujian A atau B untuk peranan pelapor.');
 const old=state.reports.find(r=>r.id===input.id);
 if(input.id&&!old)fail('Rekod tidak ditemui.');
 if(old&&!canEdit(old,actor))fail('Rekod dikunci atau bukan milik anda.');
 const r={...empty(actor),...input,owner:actor,id:old?.id||uid('OPR-UAT'),history:old?.history.slice()||[],status:old?.status||'draft'};
 // Source identity is immutable only after submission; return allows correction.
 validData(r,submit);
 let program;
 if(r.sourceKind!=='MANUAL'){
   program=state.programs.find(p=>p.refs.some(x=>x.kind===r.sourceKind&&x.id===r.sourceId));
 }else if(old?.sourceKind==='MANUAL'&&r.programId===old.programId){
   program=state.programs.find(p=>p.id===r.programId);
 }
 if(!program)program={id:uid('PROGRAM-UAT'),title:r.title,refs:r.sourceKind==='MANUAL'?[]:[{kind:r.sourceKind,id:r.sourceId}]};
 if(state.reports.some(x=>x.id!==r.id&&x.programId===program.id&&x.unit===r.unit&&x.folder===r.folder))fail('OPR untuk program dan fail ini sudah wujud. Gunakan rekod sedia ada.');
 if(!state.programs.some(p=>p.id===program.id))state.programs.push(program);
 r.programId=program.id; r.reviewer=UNIT[r.unit].review;r.approver='Guru Besar';r.visitorName=r.visitor==='Ada'?r.visitorName:'';
 if(submit){r.status='gpk';r.history.push({by:actor,action:'Dihantar untuk semakan',at:timeNow()});}
 else if(!old)r.history.push({by:actor,action:'Draf diwujudkan',at:timeNow()});
 r.updated=timeNow();
 if(old)state.reports[state.reports.indexOf(old)]=r;else state.reports.push(r);
 return r;
}
function transition(state,id,actor,action,reason=''){
 const r=state.reports.find(x=>x.id===id);if(!r)fail('Rekod tiada.');
 const reviewer=r.reviewer===actor&&r.status==='gpk'&&actor!==r.owner;
 const approver=actor==='Guru Besar'&&r.status==='gb'&&actor!==r.owner;
 if(!reviewer&&!approver)fail('Anda tidak dibenarkan membuat tindakan ini.');
 if(!['approve','return'].includes(action))fail('Tindakan tidak sah.');
 if(action==='return'&&!reason.trim())fail('Nyatakan sebab pemulangan.');
 if(reason.length>500)fail('Sebab maksimum 500 aksara.');
 r.status=action==='return'?'returned':reviewer?'gb':'approved';
 r.history.push({by:actor,action:action==='return'?'Dikembalikan':reviewer?'Disemak GPK':'Disahkan GB',reason:action==='return'?reason.trim():'',at:timeNow()});
 r.updated=timeNow();return r;
}
const canView=(r,actor)=>r.owner===actor||r.reviewer===actor||actor==='Guru Besar'||actor==='Admin Ujian'||r.status==='approved';
const canDownload=(r,actor)=>r?.status==='approved'&&canView(r,actor);
const api={BUILD,UNIT,SOURCE,PEOPLE,STATUS,FIXTURES,templates,day,sources,fresh,empty,validData,save,transition,canEdit,canView,canDownload};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opt=(v,label,sel)=>'<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(label)+'</option>';
let state=fresh(),actor='Guru Ujian A',view='borang',draft=empty(actor),dirty=false,folderUnit='Kurikulum',folderFilter='',allowed=false,db=null,saving=Promise.resolve(),busy=false,toastTimer=0,modalResolve=null,accessEpoch=0;
const embedded=parent!==window,local=location.protocol==='file:'||['localhost','127.0.0.1','::1'].includes(location.hostname);
function notify(msg,error=false){const t=$('toast');t.textContent=msg;t.classList.toggle('error',error);t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,4300);}
function modal(title,body,label='Teruskan',reason=false){
 if(modalResolve)modalResolve(null);
 $('modal-title').textContent=title;$('modal-body').innerHTML='<p>'+esc(body)+'</p>'+(reason?'<label>Sebab pemulangan<textarea id="return-reason" maxlength="500" required rows="4"></textarea></label>':'');
 $('modal-ok').textContent=label;$('modal').showModal();
 return new Promise(resolve=>{modalResolve=resolve;});
}
function finishModal(result){if(!modalResolve)return;const cb=modalResolve;modalResolve=null;$('modal').close();cb(result);}
$('modal-form').addEventListener('submit',e=>{e.preventDefault();finishModal($('return-reason')?.value||true)});
$('modal-cancel').onclick=() =>finishModal(null);
$('modal').addEventListener('cancel',e=>{e.preventDefault();finishModal(null)});
function idb(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('SEMAKMUR_OPR_UAT_V1',1);req.onupgradeneeded=()=>req.result.createObjectStore('uat');
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
function readLocal(){return new Promise((resolve,reject)=>{const q=db.transaction('uat').objectStore('uat').get('state');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});}
function persist(next){
 if(!db)return Promise.reject(Error('Storan ujian tidak tersedia.'));
 const copy=structuredClone(next);const currentDb=db;
 const job=saving.catch(()=>{}).then(()=>new Promise((resolve,reject)=>{const tx=currentDb.transaction('uat','readwrite');tx.objectStore('uat').put(copy,'state');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Simpanan dibatalkan.'));}));
 saving=job;return job;
}
async function commit(next,epoch=accessEpoch){await persist(next);if(!allowed||epoch!==accessEpoch)fail('Sesi ujian tamat.');state=next;}
function field(label,key,type='text',max=100){return '<label>'+label+'<input type="'+type+'" data-field="'+key+'" '+(type==='text'?'maxlength="'+max+'"':'')+' value="'+esc(draft[key])+'"></label>';}
function area(label,key){return '<label>'+label+'<textarea data-field="'+key+'" maxlength="330" rows="3">'+esc(draft[key])+'</textarea></label>';}
function select(label,key,arr){return '<label>'+label+'<select data-field="'+key+'">'+arr.map(([v,l])=>opt(v,l,draft[key])).join('')+'</select></label>';}
const chip=r=>'<span class="badge '+esc(r.status)+'">'+esc(STATUS[r.status])+'</span>';
function rows(reports){return reports.length?reports.map(r=>'<article class="record"><div><strong>'+esc(r.title||'Draf tanpa tajuk')+'</strong><div class="muted">'+esc(r.unit)+' · '+esc(r.folder)+' · '+esc(r.date||'Belum ditetapkan')+'</div></div><div class="record-actions">'+chip(r)+'<button class="secondary" data-action="open" data-id="'+esc(r.id)+'">Buka</button></div></article>').join(''):'<div class="empty">Tiada rekod.</div>';}
function render(){
 if(!allowed)return;
 $('app').innerHTML='<section class="toolbar"><div class="test-badge"><span></span> Mod Ujian Pentadbir</div><label class="role">Peranan ujian<select id="actor">'+PEOPLE.map(p=>opt(p,p,actor)).join('')+'</select></label>'+(actor==='Admin Ujian'?'<button class="secondary small" data-action="reset">Reset data ujian</button>':'')+'</section>'+
 '<nav class="tabs" aria-label="Menu e-OPR">'+[['borang','Borang OPR'],['rekod','Rekod Saya'],['semakan','Semakan'],['direktori','Direktori OPR'],['efail','Smart e-Fail']].map(([id,label])=>'<button data-tab="'+id+'" class="'+(view===id?'active':'')+'" aria-selected="'+(view===id)+'">'+label+'</button>').join('')+'</nav><section id="content"></section>';
 const content=$('content');
 if(view==='borang'){if(!['Guru Ujian A','Guru Ujian B'].includes(actor))content.innerHTML='<section class="panel"><h2>Peranan semakan</h2><p>Gunakan Guru Ujian A atau B untuk menyediakan laporan. Pilih Semakan untuk tindakan GPK atau GB.</p></section>';else renderForm(content);}
 if(view==='rekod')content.innerHTML='<section class="panel"><div class="section-head"><h2>Rekod Saya</h2><button data-action="new">OPR baharu</button></div>'+rows(state.reports.filter(r=>r.owner===actor))+'</section>';
 if(view==='semakan')content.innerHTML='<section class="panel"><h2>Menunggu tindakan anda</h2>'+rows(state.reports.filter(r=>(r.status==='gpk'&&r.reviewer===actor&&r.owner!==actor)||(r.status==='gb'&&actor==='Guru Besar'&&r.owner!==actor)))+'</section><section class="panel"><h2>Sejarah semakan</h2>'+rows(state.reports.filter(r=>r.history.some(h=>h.by===actor&&['Disemak GPK','Disahkan GB','Dikembalikan'].includes(h.action))))+'</section>';
 if(view==='direktori')content.innerHTML='<section class="panel"><h2>Direktori OPR disahkan</h2>'+Object.keys(UNIT).map(u=>'<div class="directory-group"><h3>'+esc(u)+'</h3>'+rows(state.reports.filter(r=>r.unit===u&&r.status==='approved'))+'</div>').join('')+'</section>';
 if(view==='efail')content.innerHTML='<section class="panel"><h2>Smart e-Fail <span class="badge">Contoh katalog</span></h2><div class="unit-tabs">'+Object.keys(UNIT).map(u=>'<button class="'+(u===folderUnit?'active':'secondary')+'" data-unit="'+esc(u)+'">'+esc(u)+'</button>').join('')+'</div><div class="folders">'+UNIT[folderUnit].folders.map(f=>'<button class="folder '+(folderFilter===f?'selected':'')+'" data-folder="'+esc(f)+'"><span class="folder-icon">▰</span><strong>'+esc(f)+'</strong><small>'+state.reports.filter(r=>r.status==='approved'&&r.unit===folderUnit&&r.folder===f).length+' OPR</small></button>').join('')+'</div></section>'+(folderFilter?'<section class="panel"><h2>'+esc(folderFilter)+'</h2><div class="file-types"><b>OPR</b><span>Kertas kerja · Akan datang</span><span>Surat · Akan datang</span><span>Minit · Akan datang</span><span>Evidens · Akan datang</span></div>'+rows(state.reports.filter(r=>r.status==='approved'&&r.unit===folderUnit&&r.folder===folderFilter))+'</section>':'');
 if(view==='detail')renderDetail(content);
}
function renderForm(c){
 const fixtureOptions=[['','Pilih program contoh'],...sources(draft.sourceKind,actor).map(s=>[s.id,s.title])];
 c.innerHTML='<div class="form-layout"><div><section class="panel"><div class="section-head"><h2>'+(draft.id?'Sunting OPR':'OPR Baharu')+'</h2>'+(draft.id?chip(draft):'')+'</div><div class="fields">'+select('Sumber program','sourceKind',Object.entries(SOURCE))+(draft.sourceKind!=='MANUAL'?select('Rekod program (contoh ujian)','sourceId',fixtureOptions):'')+select('Unit','unit',Object.keys(UNIT).map(u=>[u,u]))+select('Panitia / Jawatankuasa','folder',UNIT[draft.unit].folders.map(f=>[f,f]))+'</div><h3>Templat OPR</h3><div class="templates">'+templates(draft.unit).map(t=>'<button class="template '+(draft.template===t.id?'selected':'')+'" data-template="'+esc(t.id)+'" type="button"><div class="template-mini layout-'+t.layout+'" style="--accent:'+t.color+'"><i></i><b></b><em></em><em></em><span></span><span></span></div><strong>'+esc(t.label)+'</strong></button>').join('')+'</div></section>'+
 '<section class="panel"><h2>Maklumat program</h2><div class="fields">'+field('Tajuk program','title','text',130)+field('Tarikh','date','date')+'<label>Hari<input readonly id="day" value="'+esc(day(draft.date))+'"></label>'+field('Masa mula','start','time')+field('Masa tamat','end','time')+field('Lokasi','location')+field('Sasaran','target','text',110)+select('Kehadiran pelawat','visitor',[['Tiada','Tiada'],['Ada','Ada']])+(draft.visitor==='Ada'?field('Nama / butiran pelawat','visitorName'):'')+'</div></section>'+
 '<section class="panel"><h2>Rumusan program</h2>'+area('Objektif','objective')+area('Kekuatan program','strength')+area('Cadangan penambahbaikan','improve')+'</section>'+
 '<section class="panel"><div class="section-head"><h2>Gambar program</h2><span class="badge">'+draft.images.length+'/4</span></div><div class="photo-grid">'+[0,1,2,3].map(i=>'<div class="photo"><div class="photo-view">'+(draft.images[i]?'<img alt="Gambar '+(i+1)+'" src="'+esc(draft.images[i])+'">':'<span>Gambar '+(i+1)+'</span>')+'</div><label class="upload">'+(draft.images[i]?'Tukar':'Pilih gambar')+'<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="'+i+'"></label>'+(draft.images[i]?'<button class="secondary small" data-remove="'+i+'">Buang</button>':'')+'</div>').join('')+'</div><p class="muted">4 gambar wajib · JPEG, PNG atau WebP · Maksimum 5 MB setiap gambar.</p></section>'+
 '<section class="panel"><h2>Pengesahan</h2><div class="signature-grid"><div><small>Guru Pelapor</small><strong>'+esc(actor)+'</strong></div><div><small>Disemak oleh</small><strong>'+esc(UNIT[draft.unit].review)+'</strong></div><div><small>Disahkan oleh</small><strong>Guru Besar</strong></div></div><div class="actions"><button class="secondary" data-action="save">Simpan draf</button><button data-action="submit">Hantar kepada GPK</button></div></section></div>'+
 '<aside class="preview-column"><section class="panel preview-panel"><div class="section-head"><h2>Pratonton A4</h2><span class="badge">Ujian</span></div><canvas id="preview" aria-label="Pratonton laporan"></canvas><p class="muted">Muat turun hanya selepas pengesahan GB. Semua dokumen ujian ditanda simulasi.</p></section></aside></div>';
 preview(draft);
}
function renderDetail(c){
 const r=state.reports.find(r=>r.id===detailId);
 if(!r||!canView(r,actor)){view='rekod';render();return;}
 const review=(r.status==='gpk'&&r.reviewer===actor||r.status==='gb'&&actor==='Guru Besar')&&r.owner!==actor;
 c.innerHTML='<div class="form-layout"><div><section class="panel"><div class="section-head"><h2>'+esc(r.title||'Draf')+'</h2>'+chip(r)+'</div><p class="muted">'+esc(r.unit)+' · '+esc(r.folder)+'</p><dl><dt>Program</dt><dd>'+esc(r.programId)+'</dd><dt>Sumber</dt><dd>'+esc(SOURCE[r.sourceKind])+'</dd><dt>Tarikh</dt><dd>'+esc(r.date)+' · '+esc(day(r.date))+'</dd><dt>Pelapor</dt><dd>'+esc(r.owner)+'</dd><dt>Penyelia</dt><dd>'+esc(r.reviewer)+'</dd></dl><div class="actions">'+(canEdit(r,actor)?'<button data-action="edit">Sunting</button>':'')+(review?'<button class="secondary" data-action="return">Pulangkan</button><button data-action="approve">'+(r.status==='gpk'?'Sahkan semakan GPK':'Sahkan OPR sebagai GB')+'</button>':'')+(canDownload(r,actor)?'<button data-action="download">Muat turun PDF ujian</button>':'')+'<button class="secondary" data-action="back">Kembali</button></div></section><section class="panel"><h2>Sejarah tindakan</h2>'+r.history.map(h=>'<div class="timeline"><strong>'+esc(h.action)+'</strong><p>'+esc(h.by)+' · '+esc(new Date(h.at).toLocaleString('ms-MY',{timeZone:'Asia/Kuala_Lumpur'}))+'</p>'+(h.reason?'<p class="reason">'+esc(h.reason)+'</p>':'')+'</div>').join('')+'</section></div><aside class="preview-column"><section class="panel preview-panel"><h2>Pratonton A4</h2><canvas id="preview"></canvas></section></aside></div>';
 preview(r);
}
let detailId='',lastView='rekod',drawSeq=0,previewTimer=0;
function changed(){dirty=true;clearTimeout(previewTimer);previewTimer=setTimeout(()=>preview(draft),100);}
function applySource(kind,id){
 const f=sources(kind,actor).find(s=>s.id===id);if(!f)return;
 for(const k of ['title','unit','folder','date','start','end','location','target'])draft[k]=f[k];
 draft.template=templates(draft.unit)[0].id;draft.programId='';
}
$('app').addEventListener('input',e=>{
 const key=e.target.dataset.field;if(!key||e.target.tagName==='SELECT'||view!=='borang')return;
 draft[key]=e.target.value;if(key==='date')$('day').value=day(draft.date);changed();
});
$('app').addEventListener('change',async e=>{
 if(busy||!allowed)return;
 const el=e.target;
 if(el.id==='actor'){
  const next=el.value;if(!PEOPLE.includes(next))return;el.value=actor;
  if(!await leaveDraft())return;actor=next;draft=empty(actor);dirty=false;view='rekod';render();return;
 }
 if(view!=='borang')return;
 const k=el.dataset.field;
 if(k&&el.tagName==='SELECT'){
  draft[k]=el.value;
  if(k==='sourceKind'){draft.sourceId='';draft.programId='';}
  if(k==='sourceId')applySource(draft.sourceKind,draft.sourceId);
  if(k==='unit'){draft.folder=UNIT[draft.unit].folders[0];draft.template=templates(draft.unit)[0].id;}
  if(k==='visitor'&&draft.visitor==='Tiada')draft.visitorName='';
  dirty=true;render();return;
 }
 if(el.dataset.photo!==undefined&&el.files[0]){
  const image=el.files[0],index=Number(el.dataset.photo),current=draft,epoch=accessEpoch;busy=true;
  try{
   if(draft.images.length<index)fail('Isi gambar secara berturutan.');
   if(!['image/jpeg','image/png','image/webp'].includes(image.type)||image.size>5*1024*1024)fail('Pilih JPEG, PNG atau WebP maksimum 5 MB.');
   const file=await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result);rd.onerror=()=>reject(rd.error);rd.readAsDataURL(image);});
   await loadImg(file);
   if(!allowed||epoch!==accessEpoch||view!=='borang'||current!==draft)return;
   draft.images[index]=file;dirty=true;render();
  }catch(err){notify(err.message||'Gambar tidak dapat dibaca.',true);el.value='';}finally{busy=false;}
 }
});
async function leaveDraft(){return !dirty||!!(await modal('Perubahan belum disimpan','Perubahan borang ini akan dibuang. Simpan draf dahulu jika mahu menyimpannya.','Buang perubahan'));}
$('app').addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||busy||!allowed)return;
 const a=b.dataset.action;
 try{
  if(b.dataset.tab){if(view===b.dataset.tab)return;if(!await leaveDraft())return;dirty=false;draft=empty(actor);view=b.dataset.tab;render();return;}
  if(b.dataset.template){draft.template=b.dataset.template;dirty=true;render();return;}
  if(b.dataset.remove!==undefined){draft.images.splice(+b.dataset.remove,1);dirty=true;render();return;}
  if(b.dataset.unit){folderUnit=b.dataset.unit;folderFilter='';render();return;}
  if(b.dataset.folder){folderFilter=b.dataset.folder;render();return;}
  if(a==='reset'){if(actor!=='Admin Ujian')fail('Akses reset ujian terhad.');busy=true;const epoch=accessEpoch;if(!await modal('Reset data ujian','Semua draf dan laporan contoh pada pelayar ini akan dipadam. Data rasmi tidak terlibat.','Reset ujian'))return;if(!allowed||epoch!==accessEpoch)return;await commit(fresh(),epoch);draft=empty(actor);dirty=false;view='rekod';render();notify('Data ujian telah direset.');return;}
  if(a==='new'){draft=empty(actor);dirty=false;view='borang';render();return;}
  if(a==='open'){detailId=b.dataset.id;lastView=view;view='detail';render();return;}
  if(a==='back'){view=lastView;render();return;}
  if(a==='edit'){const r=state.reports.find(r=>r.id===detailId);if(!canEdit(r,actor))fail('Rekod dikunci.');draft=structuredClone(r);dirty=false;view='borang';render();return;}
  if(a==='save'||a==='submit'){
   busy=true;const epoch=accessEpoch;
   const next=structuredClone(state),r=save(next,draft,actor,a==='submit');
   if(a==='submit'&&!await modal('Hantar kepada '+r.reviewer,'Laporan dikunci untuk semakan. Jika dipulangkan, anda boleh membetulkannya.','Hantar'))return;
   if(!allowed||epoch!==accessEpoch)return;await commit(next,epoch);draft=structuredClone(r);dirty=false;
   if(a==='submit'){lastView='rekod';detailId=r.id;view='detail';}
   render();notify(a==='submit'?'Laporan dihantar untuk semakan.':'Draf disimpan setempat.');return;
  }
  if(a==='approve'||a==='return'){
   busy=true;const epoch=accessEpoch,r=state.reports.find(x=>x.id===detailId),answer=await modal(a==='return'?'Pulangkan laporan':'Sahkan tindakan',a==='return'?'Nyatakan pembetulan yang diperlukan.':r.status==='gpk'?'Hantar laporan yang disemak kepada GB.':'Laporan akan dikunci dan PDF ujian tersedia.',a==='return'?'Pulangkan':'Sahkan',a==='return');
   if(!answer||!allowed||epoch!==accessEpoch)return;
   const next=structuredClone(state);transition(next,detailId,actor,a,typeof answer==='string'?answer:'');await commit(next,epoch);render();notify('Tindakan direkodkan.');return;
  }
  if(a==='download'){busy=true;const r=state.reports.find(x=>x.id===detailId);if(!canDownload(r,actor))fail('PDF belum dibenarkan.');const epoch=accessEpoch;await download(r,epoch);notify('PDF ujian disediakan.');}
 }catch(err){notify(err.message||'Tindakan gagal.',true);}finally{busy=false;}
});
function loadImg(src){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>im.naturalWidth&&im.naturalHeight?res(im):rej(Error('Gambar tidak sah.'));im.onerror=()=>rej(Error('Gambar tidak dapat dibaca.'));im.src=src;});}
function textLines(ctx,text,x,y,w,lineH,max=8,measure=false){
 let lines=[];for(const para of String(text||'—').split(/\n/)){
  let line='';for(const word of para.split(/\s+/)){
   const parts=[];let part='';for(const ch of word){if(part&&ctx.measureText(part+ch).width>w){parts.push(part);part=ch;}else part+=ch;}if(part)parts.push(part);
   for(const p of parts){const s=line?line+' '+p:p;if(line&&ctx.measureText(s).width>w){lines.push(line);line=p;}else line=s;}
  }lines.push(line);}
 if(measure)return lines.length;
 if(lines.length>max){lines=lines.slice(0,max);let l=lines[max-1];while(l&&ctx.measureText(l+'…').width>w)l=l.slice(0,-1);lines[max-1]=l+'…';}
 lines.forEach((l,i)=>ctx.fillText(l,x,y+i*lineH));return y+lines.length*lineH;
}
async function makeCanvas(r){
 const c=document.createElement('canvas');c.width=1240;c.height=1754;
 const x=c.getContext('2d'),t=(templates(r.unit)||[]).find(t=>t.id===r.template)||templates('Kurikulum')[0],color=t.color;
 const rect=(a,b,w,h,fill)=>{x.fillStyle=fill;x.fillRect(a,b,w,h)};
 const txt=(val,a,b,size=24,weight=400,fill='#17334d',w=1140,lines=1)=>{x.font=weight+' '+size+'px Arial, sans-serif';x.fillStyle=fill;const maxH=size*1.23*lines;let n=textLines(x,val,a,b,w,size*1.23,lines,true);while(n*size*1.23>maxH&&size>12){size--;x.font=weight+' '+size+'px Arial, sans-serif';n=textLines(x,val,a,b,w,size*1.23,lines,true);}return textLines(x,val,a,b,w,size*1.23,Math.floor(maxH/(size*1.23)+1e-6));};
 rect(0,0,1240,1754,'#fff');rect(0,0,1240,18,color);
 if(t.layout===0){rect(54,52,1132,200,color);txt('SeMAKMUR  |  SMART e-OPR',84,96,27,700,'#fff');txt(r.title||'Tajuk program',84,145,38,700,'#fff',1068,2);}
 if(t.layout===1){rect(54,52,12,200,color);txt('SeMAKMUR  /  SMART e-OPR',88,100,24,700,color);txt(r.title||'Tajuk program',88,151,38,700,color,1070,2);rect(54,240,1132,4,color);}
 if(t.layout===2){rect(54,52,1132,200,'#eef3f8');rect(54,52,1132,46,color);txt('SeMAKMUR  ·  SMART e-OPR',74,85,25,700,'#fff');txt(r.title||'Tajuk program',78,153,38,700,color,1080,2);}
 txt(r.unit+'  /  '+r.folder,60,285,23,700,color,1110,1);
 const info=[['Tarikh / Hari',(r.date||'—')+' · '+day(r.date)],['Masa',(r.start||'—')+' – '+(r.end||'—')],['Lokasi',r.location],['Sasaran',r.target],['Pelawat',r.visitor==='Ada'?r.visitorName:'Tiada']];
 info.forEach(([a,b],i)=>{const y=322+i*48;txt(a,60,y,21,700,color,200);txt(b||'—',270,y,21,400,'#17334d',910,2);});
 const sections=[['Objektif',r.objective],['Kekuatan program',r.strength],['Cadangan penambahbaikan',r.improve]];
 sections.forEach(([a,b],i)=>{const yy=572+i*151;rect(54,yy-26,1132,35,'#edf2f7');txt(a,68,yy,23,700,color);txt((b||'—').replace(/\n/g,' · '),65,yy+38,20,400,'#17334d',1100,4);});
 const ims=await Promise.all(Array.from({length:4},(_,i)=>r.images[i]?loadImg(r.images[i]).catch(()=>null):null));
 ims.forEach((im,i)=>{const ox=54+(i%2)*576,oy=1034+Math.floor(i/2)*233,w=556,h=214;rect(ox,oy,w,h,'#eef2f6');if(im){const scale=Math.min(w/im.width,h/im.height),ww=im.width*scale,hh=im.height*scale;x.drawImage(im,ox+(w-ww)/2,oy+(h-hh)/2,ww,hh);}else txt('Gambar '+(i+1),ox+20,oy+110,24,400,'#71849a');});
 rect(54,1515,1132,3,color);
 [['Guru Pelapor',r.owner],['Disemak oleh',UNIT[r.unit].review],['Disahkan oleh','Guru Besar']].forEach(([a,b],i)=>{const xx=60+i*380;txt(a,xx,1553,20,400,color,350);txt(b,xx,1590,23,700,'#17334d',350,2);});
 txt('STATUS: '+STATUS[r.status].toUpperCase(),60,1660,22,700,color);
 rect(54,1682,1132,42,'#f3e6e4');txt(r.status==='approved'?'SIMULASI · BUKAN DOKUMEN RASMI':'BELUM DISAHKAN · UJIAN',74,1711,26,700,'#912f24');
 return c;
}
async function preview(r){const seq=++drawSeq;const target=$('preview');if(!target)return;try{const c=await makeCanvas(structuredClone(r));if(seq!==drawSeq||target!==$('preview'))return;target.width=c.width;target.height=c.height;target.getContext('2d').drawImage(c,0,0);}catch(err){notify('Pratonton tidak dapat disediakan.',true);}}
function pdfBytes(jpeg,w,h){
 const enc=new TextEncoder(),chunks=[],offset=[0];let len=0;
 const add=v=>{const a=typeof v==='string'?enc.encode(v):v;chunks.push(a);len+=a.length};
 const obj=(id,body)=>{offset[id]=len;add(id+' 0 obj\n');add(body);add('\nendobj\n')};
 add('%PDF-1.4\n% UAT\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I0 4 0 R >> >> /Contents 5 0 R >>');offset[4]=len;
 add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');add(jpeg);add('\nendstream\nendobj\n');
 const cmds='q\n595.28 0 0 841.89 0 0 cm\n/I0 Do\nQ\n';obj(5,'<< /Length '+enc.encode(cmds).length+' >>\nstream\n'+cmds+'endstream');
 const start=len;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offset[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
async function download(r,epoch){
 if(!allowed||!canDownload(r,actor))fail('Akses PDF belum dibenarkan.');
 const c=await makeCanvas(r);const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',0.94));if(!blob)fail('PDF tidak dapat dibina.');
 const bytes=new Uint8Array(await blob.arrayBuffer());
 if(!allowed||epoch!==accessEpoch||!canDownload(state.reports.find(x=>x.id===r.id),actor))fail('Akses PDF telah tamat.');
 const url=URL.createObjectURL(pdfBytes(bytes,c.width,c.height));const a=document.createElement('a');a.href=url;a.download='UJIAN-'+r.id+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
let starting=false;
async function start(){
 if(starting||allowed)return;starting=true;const epoch=++accessEpoch;
 try{const opened=await idb();if(epoch!==accessEpoch){opened.close();return;}db=opened;const saved=await readLocal();if(epoch!==accessEpoch)return;state=saved?.schema===1?saved:fresh();allowed=true;draft=empty(actor);$('gate').hidden=true;$('app').hidden=false;render();}
 catch(e){$('gate').textContent='Storan setempat tidak tersedia. Benarkan storan pelayar untuk ujian.';}
 finally{starting=false;}
}
function revoke(){accessEpoch++;allowed=false;state=fresh();draft=empty(actor);actor='Guru Ujian A';dirty=false;if(db){db.close();db=null;}if(modalResolve)finishModal(null);$('app').hidden=true;$('app').textContent='';$('gate').hidden=false;$('gate').textContent='Mod Ujian hanya melalui Dashboard Admin Sistem.';}
window.addEventListener('message',e=>{if(!embedded||e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_OPR_UAT_ACCESS')return;if(e.data.allowed===true)start();else revoke();});
if(embedded){parent.postMessage({type:'SEMAKMUR_OPR_UAT_REQUEST'},location.origin);setTimeout(()=>{if(!allowed&&!starting)$('gate').textContent='Akses Mod Ujian belum disahkan. Buka semula dari Dashboard Admin Sistem.';},8000);}else if(local)start();else revoke();
})();
