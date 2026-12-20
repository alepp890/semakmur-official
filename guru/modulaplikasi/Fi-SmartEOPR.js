(function(){
'use strict';
const BUILD='OPR-V2.2-RASMI', UNIT={
 'Kurikulum':{review:'GPK Pentadbiran',folders:['Panitia Bahasa Melayu','Panitia Bahasa Inggeris','Panitia Matematik','Panitia Sains','Panitia Pendidikan Islam','Prasekolah'],colors:['#1e5593','#147987','#514883']},
 'HEM':{review:'GPK HEM',folders:['Disiplin','Bimbingan dan Kaunseling','Kehadiran','Keselamatan','Kesihatan'],colors:['#16724f','#2e6b90','#906a27']},
 'Kokurikulum':{review:'GPK Kokurikulum',folders:['Sukan dan Permainan','Kelab dan Persatuan','Unit Beruniform'],colors:['#824740','#275b77','#436f39']},
 'Pentadbiran':{review:'GPK Pentadbiran',folders:['Pengurusan Sekolah','Latihan Profesional','Mesyuarat'],colors:['#314a86','#715480','#256a70']}
};
const SOURCE={'MANUAL':'Program semasa / manual','TAKWIM':'Takwim rasmi','LUAR':'e-Keberadaan (Urusan rasmi luar)'};
const STATUS={draft:'Draf',gpk:'Menunggu semakan GPK',gb:'Menunggu pengesahan GB',returned:'Dikembalikan',approved:'Disahkan GB'};
const CANVA_ID='Kurikulum-Canva-01',CURRENT_REV='4',VISITOR_CATEGORIES=['KPM','JPN','PPD','LAIN-LAIN'];
let actor=null,year=new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Kuala_Lumpur'}).format(new Date()),catalog=[],reports=[],programs=[],view='borang',draft=null,detail=null,dirty=false,busy=false,allowed=false,epoch=0,refreshPending=false,stopWatch=null,modalResolve=null,toastTimer=0,drawSeq=0,previewTimer=0,starting=false;
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opt=(v,label,sel)=>'<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(label)+'</option>';
const uid=prefix=>prefix+'-'+crypto.randomUUID();
const fail=msg=>{throw Error(msg)};
function templates(unit,includeId=''){const list=['Eksekutif','Editorial','Galeri Moden'].map((label,i)=>({id:unit+'-'+i,label,color:UNIT[unit].colors[i],layout:i}));if(unit==='Kurikulum')list.push({id:CANVA_ID,label:'Kurikulum · Canva',color:'#18357d',layout:'canva'});return list.concat(catalog.filter(t=>t.unit===unit&&(t.active||t.id===includeId)).map(t=>({...t,layout:'upload',color:'#18357d'})));}
// New reports may use only active uploaded templates. The legacy renderer
// registry above remains for historical reports, never as new choices.
function selectableTemplates(r){
 const list=catalog.filter(t=>t.unit===r.unit&&t.active).map(t=>({...t,layout:'upload',color:'#18357d'}));
 if(Number(r.revision)>0&&r.template&&!list.some(t=>t.id===r.template)){
  const existing=templates(r.unit,r.template).find(t=>t.id===r.template);
  if(existing)list.unshift({...existing,legacySelection:true});
 }
 return list;
}
const defaultTemplate=unit=>catalog.find(t=>t.unit===unit&&t.active)?.id||'';
function ensureTemplateChoice(r){
 if(r&&!Number(r.revision)&&!selectableTemplates(r).some(t=>t.id===r.template))r.template=defaultTemplate(r.unit);
 return r?.template||'';
}
function templateEmptyMessage(unit){return 'Tiada templat muat naik aktif untuk unit '+unit+'. Hubungi Admin Sistem atau pilih unit yang mempunyai templat.';}
function workflowTimes(r){
 const out={reported:null,reviewed:null,approved:null};
 for(const h of r.history||[]){
   if(h.action==='Dihantar untuk semakan'){out.reported=h;out.reviewed=null;out.approved=null;}
   else if(h.action==='Dikembalikan'){out.reviewed=null;out.approved=null;}
   else if(h.action==='Disemak GPK'&&out.reported)out.reviewed=h;
   else if(h.action==='Disahkan GB'&&out.reviewed)out.approved=h;
 }
 return out;
}
function formatStamp(h){
 if(!h||!Number.isFinite(Date.parse(h.at)))return 'Belum';
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(h.at)).map(x=>[x.type,x.value]));
 return p.day+'/'+p.month+'/'+p.year+' · '+p.hour+':'+p.minute;
}
const displayDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?d.split('-').reverse().join('/'):'';

const day=date=>{const d=new Date(date+'T12:00:00Z');return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('ms-MY',{weekday:'long',timeZone:'UTC'}).format(d):''};

const empty=()=>({designRevision:CURRENT_REV,id:uid('OPR'),revision:0,programId:'',sourceKind:'MANUAL',sourceId:'',sourceYear:year,unit:'Kurikulum',folder:UNIT.Kurikulum.folders[0],template:defaultTemplate('Kurikulum'),title:'',date:'',start:'',end:'',location:'',target:'',visitor:'Tiada',visitorCategory:'',visitorName:'',objective:'',strength:'',improve:'',images:[],photoAdjustments:[],owner:actor?.name||'',status:'draft',history:[]});
function notify(msg,error=false){const t=$('toast');t.textContent=msg;t.classList.toggle('error',error);t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,5000);}
function modal(title,body,label='Teruskan',reason=false){
 if(modalResolve)finishModal(null);
 $('modal-title').textContent=title;$('modal-body').innerHTML='<p>'+esc(body)+'</p>'+(reason?'<label>Sebab pemulangan<textarea id="return-reason" maxlength="500" required rows="4"></textarea></label>':'');
 $('modal-ok').textContent=label;$('modal').showModal();return new Promise(resolve=>modalResolve=resolve);
}
function finishModal(result){if(!modalResolve)return;const cb=modalResolve;modalResolve=null;$('modal').close();cb(result);}
$('modal-form').addEventListener('submit',e=>{e.preventDefault();finishModal($('return-reason')?.value||true)});
$('modal-cancel').onclick=()=>finishModal(null);$('modal').addEventListener('cancel',e=>{e.preventDefault();finishModal(null)});
async function call(operation,body={}){
 const generation=epoch,u=parent.FiAuthenticatedUser?.uid;if(!u||typeof parent.FiDashboard?.oprRequest!=='function')fail('Buka Smart e-OPR melalui Dashboard Guru versi terkini.');
 const result=await parent.FiDashboard.oprRequest({operation,...body},u,window);
 if(epoch!==generation||parent.FiAuthenticatedUser?.uid!==u)fail('Sesi telah berubah.');return result;
}
function setBusy(v,button){busy=v;$('app').classList.toggle('is-saving',v);if(button){button.disabled=v;if(v){button.dataset.oldLabel=button.textContent;button.textContent='Memproses…';}else if(button.dataset.oldLabel)button.textContent=button.dataset.oldLabel;}}
function applyList(data){actor=data.actor;year=data.year;catalog=data.templates;reports=data.reports;for(const u of Object.keys(UNIT))if(Array.isArray(data.folders?.[u])&&data.folders[u].length)UNIT[u].folders=data.folders[u].slice();}
async function reloadList(silent=false){
 if(!allowed)return;if(busy||dirty||view==='templates'||view==='detail'){refreshPending=true;return;}
 try{const y=year,answer=await call('list',{year:y});if(!allowed||busy||dirty||year!==y||view==='templates'||view==='detail'){refreshPending=true;return;}applyList(answer);if(allowed)render();refreshPending=false;}catch(e){if(!silent)notify(e.message,true);}
}
function watch(){stopWatch?.();stopWatch=null;try{stopWatch=parent.FiDashboard.oprWatch(year,parent.FiAuthenticatedUser.uid,window,()=>{refreshPending=true;clearTimeout(watchTimer);watchTimer=setTimeout(()=>reloadList(true),700);});}catch(e){}}
let watchTimer;
function merge(r){const i=reports.findIndex(x=>x.id===r.id);if(r.year!==year){if(i>=0)reports.splice(i,1);return;}const entry={...r,images:undefined};if(i<0)reports.unshift(entry);else reports[i]=entry;}
const sourceCache=new Map();let sourceGeneration=0,sourceState='idle';
function fetchSources(kind,y,force=false){
 const key=parent.FiAuthenticatedUser?.uid+'|'+y+'|'+kind,old=sourceCache.get(key);
 if(!force&&old?.promise)return old.promise;
 if(!force&&old?.expires>Date.now())return Promise.resolve(old.rows);
 const entry={};entry.promise=call('sources',{kind,year:y,force}).then(rows=>{if(sourceCache.get(key)===entry){entry.rows=rows;entry.expires=Date.now()+(kind==='TAKWIM'?300000:60000);entry.promise=null;}return rows;},err=>{if(sourceCache.get(key)===entry)sourceCache.delete(key);throw err;});sourceCache.set(key,entry);return entry.promise;
}
function sourceOptions(){
 const first=sourceState==='loading'?'Memuatkan program…':sourceState==='error'?'Senarai belum tersedia':programs.length?'Pilih program rasmi':'Tiada program dalam tahun ini';
 const values=[['',first],...programs.map(s=>[s.id,s.title+' · '+s.date])];
 if(draft.sourceId&&!values.some(x=>x[0]===draft.sourceId))values.push([draft.sourceId,'Rujukan asal · '+(draft.title||draft.sourceId)]);
 return values;
}
function updateSourceOptions(){
 const s=$('app').querySelector('[data-field="sourceId"]');if(!s||view!=='borang')return;
 s.innerHTML=sourceOptions().map(([v,l])=>opt(v,l,draft.sourceId)).join('');
 const locked=draft.history?.some(h=>h.action==='Dihantar untuk semakan');
 s.disabled=!!locked||sourceState==='loading'||sourceState==='error';const refresh=$('app').querySelector('[data-action="source-refresh"]');if(refresh)refresh.disabled=!!locked||sourceState==='loading';
}
async function loadSources(kind,force=false){
 const seq=++sourceGeneration,d=draft,y=d.sourceYear||year;
 programs=[];sourceState=kind==='MANUAL'?'idle':'loading';updateSourceOptions();
 if(kind==='MANUAL')return;
 try{const rows=await fetchSources(kind,y,force);if(!allowed||seq!==sourceGeneration||draft!==d||d.sourceKind!==kind||view!=='borang')return;programs=rows;sourceState='ready';updateSourceOptions();}
 catch(err){if(allowed&&seq===sourceGeneration&&draft===d&&view==='borang'){sourceState='error';updateSourceOptions();notify('Sumber belum dapat dimuatkan. Tekan Muat semula sumber.',true);}}
}
function prefetchSources(){const y=year,session=epoch;fetchSources('TAKWIM',y).catch(()=>{}).then(()=>{if(allowed&&epoch===session&&year===y&&view==='borang')fetchSources('LUAR',y).catch(()=>{});});}
const pointKeys=['objective','strength','improve'],pointState=new WeakMap();
function pointLines(value){return String(value||'').split(/\r?\n/).map(x=>x.replace(/^\s*(?:\d+[.)](?:\s+|$)|[•●▪]\s*|[-–]\s+)/,'').trim()).filter(Boolean);}
function numbered(lines){return lines.map(x=>x.trim()).filter(Boolean).map((x,i)=>(i+1)+'. '+x).join('\n');}
function points(key){let all=pointState.get(draft);if(!all){all={};pointState.set(draft,all);}if(!all[key]){all[key]=pointLines(draft[key]);while(all[key].length<3)all[key].push('');}return all[key];}
function syncPoints(key,lines){draft[key]=numbered(lines);const counter=$('app').querySelector('[data-point-count="'+key+'"]');if(counter){counter.textContent=draft[key].length+'/330 aksara';counter.classList.toggle('point-over',draft[key].length>330);}changed();}
function pointMarkup(key){return points(key).map((x,i)=>'<label class="point-row"><span>'+(i+1)+'.</span><textarea rows="1" maxlength="330" aria-label="'+key+' poin '+(i+1)+'" data-point="'+key+'" data-point-index="'+i+'">'+esc(x)+'</textarea></label>').join('');}
function updatePointRows(key,focus){const el=$('app').querySelector('[data-point-rows="'+key+'"]');if(!el)return;el.innerHTML=pointMarkup(key);const b=$('app').querySelector('[data-point-add="'+key+'"]');if(b)b.disabled=points(key).length>=7;if(focus!==undefined)el.querySelector('[data-point-index="'+focus+'"]')?.focus();}
function addPoint(key){const arr=points(key);if(arr.length<7){arr.push('');updatePointRows(key,arr.length-1);}}
const photoDefault=()=>({mode:'fit',zoom:1,x:0,y:0});
function ensurePhotoAdjustments(r){r.photoAdjustments=r.images.map((_,i)=>r.photoAdjustments?.[i]||{...photoDefault(),mode:r.designRevision==='4'?'fit':'legacy'});}
function photoControls(i){const a=draft.photoAdjustments?.[i]||photoDefault();return '<details class="photo-adjust"><summary>Laraskan gambar</summary><label>Cara muat<select data-photo-adjust="mode" data-index="'+i+'">'+[['fit','Muat penuh'],['fill','Isi bingkai'],...(a.mode==='legacy'?[['legacy','Asal']]:[])].map(([v,l])=>opt(v,l,a.mode)).join('')+'</select></label>'+[['zoom','Zum',.5,2.5,.05],['x','Kiri / kanan',-1,1,.05],['y','Atas / bawah',-1,1,.05]].map(([k,l,min,max,step])=>'<label>'+l+'<input data-photo-adjust="'+k+'" data-index="'+i+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+a[k]+'"></label>').join('')+'<button type="button" class="secondary small" data-photo-reset="'+i+'">Set semula</button></details>';}

function validate(r,complete){
 if(!UNIT[r.unit]||!UNIT[r.unit].folders.includes(r.folder))fail('Semak unit dan folder.');
 if(!r.template||!selectableTemplates(r).some(t=>t.id===r.template))fail(!selectableTemplates(r).length?templateEmptyMessage(r.unit):'Pilih templat muat naik yang aktif.');
 if(r.sourceKind!=='MANUAL'&&!r.sourceId)fail('Pilih rekod program.');
 for(const k of pointKeys)if(r[k].length>330||pointLines(r[k]).length>7)fail('Maksimum 330 aksara dan 7 poin bagi setiap rumusan.');
 if(!complete)return;
 for(const [key,label] of Object.entries({title:'tajuk',date:'tarikh',start:'masa mula',end:'masa tamat',location:'lokasi',target:'sasaran',objective:'objektif',strength:'kekuatan',improve:'cadangan'}))if(!String(r[key]||'').trim())fail('Lengkapkan '+label+'.');
 if(r.end<=r.start)fail('Masa tamat mesti selepas masa mula.');
 if(r.visitor==='Ada'&&(!VISITOR_CATEGORIES.includes(r.visitorCategory)||!r.visitorName.trim()))fail('Lengkapkan kategori dan nama pelawat.');
 if(r.images.length!==4)fail('Empat gambar wajib sebelum dihantar.');
 for(const k of ['objective','strength','improve'])if(r[k].split(/\n/).filter(x=>x.trim()).length>7)fail('Maksimum 7 baris bagi setiap rumusan.');
}
const canEdit=r=>!!r?.canEdit,canDownload=r=>r?.status==='approved'&&r.canDownload===true;
function field(label,key,type='text',max=100){return '<label>'+label+'<input type="'+type+'" data-field="'+key+'" '+(type==='text'?'maxlength="'+max+'"':'')+' value="'+esc(draft[key])+'"></label>';}
function area(label,key){return '<div class="point-editor"><div class="point-heading"><strong>'+label+'</strong><small data-point-count="'+key+'">'+draft[key].length+'/330 aksara</small></div><div data-point-rows="'+key+'">'+pointMarkup(key)+'</div><button type="button" class="secondary small" data-point-add="'+key+'" '+(points(key).length>=7?'disabled':'')+'>+ Tambah poin</button></div>';}
function select(label,key,arr){return '<label>'+label+'<select data-field="'+key+'">'+arr.map(([v,l])=>opt(v,l,draft[key])).join('')+'</select></label>';}
const chip=r=>'<span class="badge '+esc(r.status)+'">'+esc(STATUS[r.status])+'</span>';
function rows(reports){return reports.length?reports.map(r=>'<article class="record"><div><strong>'+esc(r.title||'Draf tanpa tajuk')+'</strong><div class="muted">'+esc(r.unit)+' · '+esc(r.folder)+' · '+esc(r.date||'Belum ditetapkan')+'</div></div><div class="record-actions">'+chip(r)+'<button class="secondary" data-action="open" data-id="'+esc(r.id)+'">Buka</button></div></article>').join(''):'<div class="empty">Tiada rekod.</div>';}

let folderUnit='Kurikulum',folderFilter='',lastView='rekod';
const menuTabs=()=>[['borang','Borang OPR'],['rekod','Rekod Saya'],['semakan','Semakan'],['direktori','Direktori OPR'],['efail','Smart e-Fail'],...(actor?.admin?[['templates','Templat OPR']]:[])];
function render(){
 if(!allowed)return;
 if(view!=='borang')thumbGeneration++;
 $('app').innerHTML='<section class="toolbar" data-fi-layout-head="toolbar"><div class="fi-ml-title fi-ml-desktop-only" ><span class="fi-ml-mark" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h7"/></svg></span><div class="fi-ml-copy"><h1>Smart e-OPR</h1><p>Laporan program rasmi</p></div></div><div data-fi-layout-legacy-identity><strong>'+esc(actor.name)+'</strong><div class="muted">Smart e-OPR · Rasmi V2.2.1</div></div><label class="role">Tahun<select id="report-year">'+Array.from({length:11},(_,i)=>Number(year)+i-5).map(y=>opt(String(y),String(y),year)).join('')+'</select></label><button class="secondary small" data-action="refresh">Muat semula</button></section>'+
 '<nav class="tabs" data-fi-layout-tabs aria-label="Menu e-OPR">'+menuTabs().map(([id,label])=>'<button data-tab="'+id+'" class="'+(view===id?'active':'')+'" aria-selected="'+(view===id)+'">'+label+'</button>').join('')+'</nav><section id="content"></section>';
 const c=$('content');
 if(view==='borang')renderForm(c);
 if(view==='rekod')c.innerHTML='<section class="panel"><div class="section-head"><h2>Rekod Saya</h2><button data-action="new">OPR baharu</button></div>'+rows(reports.filter(r=>r.ownerUid===actor.uid))+'</section>';
 if(view==='semakan')c.innerHTML='<section class="panel"><h2>Menunggu tindakan anda</h2>'+rows(reports.filter(r=>r.canReview))+'</section><section class="panel"><h2>Sejarah semakan</h2>'+rows(reports.filter(r=>r.history?.some(h=>h.byUid===actor.uid&&['Disemak GPK','Disahkan GB','Dikembalikan'].includes(h.action))))+'</section>';
 if(view==='direktori')c.innerHTML='<section class="panel"><h2>Direktori OPR disahkan</h2>'+Object.keys(UNIT).map(u=>'<div class="directory-group"><h3>'+esc(u)+'</h3>'+rows(reports.filter(r=>r.unit===u&&r.status==='approved'))+'</div>').join('')+'</section>';
 if(view==='efail')c.innerHTML='<section class="panel"><h2>Smart e-Fail</h2><div class="unit-tabs" data-fi-layout-tabs>'+Object.keys(UNIT).map(u=>'<button class="'+(u===folderUnit?'active':'secondary')+'" data-unit="'+esc(u)+'">'+esc(u)+'</button>').join('')+'</div><div class="folders">'+UNIT[folderUnit].folders.map(f=>'<button class="folder '+(folderFilter===f?'selected':'')+'" data-folder="'+esc(f)+'"><span class="folder-icon">▰</span><strong>'+esc(f)+'</strong><small>'+reports.filter(r=>r.status==='approved'&&r.unit===folderUnit&&r.folder===f).length+' OPR</small></button>').join('')+'</div></section>'+(folderFilter?'<section class="panel"><h2>'+esc(folderFilter)+'</h2><div class="file-types"><b>OPR</b><span>Kertas kerja · Akan datang</span><span>Surat · Akan datang</span><span>Minit · Akan datang</span></div>'+rows(reports.filter(r=>r.status==='approved'&&r.unit===folderUnit&&r.folder===folderFilter))+'</section>':'');
 if(view==='detail')renderDetail(c);
 if(view==='templates'&&actor.admin)renderTemplateManager(c);
}
function renderForm(c){
 ensureTemplateChoice(draft);
 const fixtureOptions=sourceOptions(),choices=selectableTemplates(draft);
 c.innerHTML='<div class="form-layout"><div><section class="panel"><div class="section-head"><h2>'+(draft.revision?'Sunting OPR':'OPR Baharu')+'</h2>'+(draft.revision?chip(draft):'')+'</div><div class="fields">'+select('Unit','unit',Object.keys(UNIT).map(u=>[u,u]))+select('Sumber program','sourceKind',Object.entries(SOURCE))+(draft.sourceKind!=='MANUAL'?select('Rekod program','sourceId',fixtureOptions)+'<button class="secondary small source-refresh" data-action="source-refresh">Muat semula sumber</button>':'')+select('Panitia / Jawatankuasa','folder',UNIT[draft.unit].folders.map(f=>[f,f]))+'</div><h3>Templat OPR <span class="badge">Reka bentuk terkunci</span></h3><div class="templates">'+choices.map(t=>'<button class="template '+(draft.template===t.id?'selected':'')+'" data-template="'+esc(t.id)+'" type="button"><canvas class="locked-template-thumbnail" data-locked-template="'+esc(t.id)+'" aria-label="Contoh templat '+esc(t.label)+'"></canvas><strong>'+esc(t.label)+'</strong>'+(t.legacySelection?'<span class="muted">Templat asal laporan lama</span>':'')+'</button>').join('')+'</div>'+(!choices.length?'<p class="muted" role="status">'+esc(templateEmptyMessage(draft.unit))+'</p>':'')+'</section>'+
 '<section class="panel"><h2>Maklumat program</h2><div class="fields">'+field('Tajuk program','title','text',130)+field('Tarikh','date','date')+'<label>Hari<input readonly id="day" value="'+esc(day(draft.date))+'"></label>'+field('Masa mula','start','time')+field('Masa tamat','end','time')+field('Lokasi','location')+field('Sasaran','target','text',110)+select('Kehadiran pelawat','visitor',[['Tiada','TIADA'],['Ada','ADA']])+(draft.visitor==='Ada'?select('Kategori pelawat','visitorCategory',[['','Pilih kategori'],...VISITOR_CATEGORIES.map(v=>[v,v])])+field('Nama pelawat','visitorName'):'')+'</div></section>'+
 '<section class="panel"><h2>Rumusan program</h2><p class="muted">Maksimum 330 aksara setiap bahagian. Nombor diisi secara automatik. Tekan Enter untuk poin berikutnya; maksimum 7 poin.</p>'+area('Objektif','objective')+area('Kekuatan program','strength')+area('Cadangan penambahbaikan','improve')+'</section>'+
 '<section class="panel"><div class="section-head"><h2>Gambar program</h2><span class="badge">'+draft.images.length+'/4</span></div><div class="photo-grid">'+[0,1,2,3].map(i=>'<div class="photo"><div class="photo-view">'+(draft.images[i]?'<img alt="Gambar '+(i+1)+'" src="'+esc(draft.images[i])+'"><canvas hidden data-photo-preview="'+i+'" aria-label="Pratonton bingkai gambar '+(i+1)+'"></canvas>':'<span>Gambar '+(i+1)+'</span>')+'</div><label class="upload">'+(draft.images[i]?'Tukar':'Pilih gambar')+'<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="'+i+'"></label>'+(draft.images[i]?'<button class="secondary small" data-remove="'+i+'">Buang</button>'+photoControls(i):'')+'</div>').join('')+'</div><p class="muted">4 gambar wajib · Maksimum 5 MB setiap gambar. Muat penuh mengekalkan gambar; Isi bingkai memenuhi ruang. Semak pratonton A4.</p></section>'+
 '<section class="panel"><h2>Pengesahan</h2><div class="signature-grid"><div><small>Guru Pelapor</small><strong>'+esc(actor.name)+'</strong></div><div><small>Disemak oleh</small><strong>'+esc(UNIT[draft.unit].review)+'</strong></div><div><small>Disahkan oleh</small><strong>Guru Besar</strong></div></div><div class="actions"><button class="secondary" data-action="save" '+(!draft.template?'disabled':'')+'>Simpan draf</button><button data-action="submit" '+(!draft.template?'disabled':'')+'>Hantar kepada GPK</button></div></section></div>'+
 '<aside class="preview-column"><section class="panel preview-panel"><div class="section-head"><h2>Pratonton A4</h2><span class="badge">Rasmi</span></div><canvas id="preview" aria-label="Pratonton laporan"></canvas><p class="muted">Muat turun hanya selepas pengesahan GB. Draf dan laporan belum disahkan ditanda jelas.</p></section></aside></div>';
 if(draft.history?.some(h=>h.action==='Dihantar untuk semakan')){for(const k of ['sourceKind','sourceId','unit','folder'])c.querySelector('[data-field="'+k+'"]')?.setAttribute('disabled','');}
 updateSourceOptions();renderTemplateThumbs();preview(draft);
}
function renderDetail(c){
 const r=detail;
 if(!r){view='rekod';render();return;}
 const review=r.canReview;
 c.innerHTML='<div class="form-layout"><div><section class="panel"><div class="section-head"><h2>'+esc(r.title||'Draf')+'</h2>'+chip(r)+'</div><p class="muted">'+esc(r.unit)+' · '+esc(r.folder)+'</p><dl><dt>Program</dt><dd>'+esc(r.programId)+'</dd><dt>Sumber</dt><dd>'+esc(SOURCE[r.sourceKind])+'</dd><dt>Tarikh</dt><dd>'+esc(r.date)+' · '+esc(day(r.date))+'</dd><dt>Pelapor</dt><dd>'+esc(r.owner)+'</dd><dt>Penyelia</dt><dd>'+esc(r.reviewer)+'</dd>'+(r.approvalHash?'<dt>Rujukan pengesahan</dt><dd>'+esc(r.id)+' · Revisi '+r.revision+' · '+esc(r.approvalHash.slice(0,16))+'</dd>':'')+'</dl><div class="actions">'+(canEdit(r)?'<button data-action="edit">Sunting</button>':'')+(review?'<button class="secondary" data-action="return">Pulangkan</button><button data-action="approve">'+(r.status==='gpk'?'Sahkan semakan GPK':'Sahkan OPR sebagai GB')+'</button>':'')+(canDownload(r)?'<button data-action="download">Muat turun PDF</button>':'')+'<button class="secondary" data-action="back">Senarai laporan</button></div></section><section class="panel"><h2>Sejarah tindakan</h2>'+r.history.map(h=>'<div class="timeline"><strong>'+esc(h.action)+'</strong><p>'+esc(h.by)+' · '+esc(new Date(h.at).toLocaleString('ms-MY',{timeZone:'Asia/Kuala_Lumpur'}))+'</p>'+(h.reason?'<p class="reason">'+esc(h.reason)+'</p>':'')+'</div>').join('')+'</section></div><aside class="preview-column"><section class="panel preview-panel"><h2>Pratonton A4</h2><canvas id="preview"></canvas></section></aside></div>';
 preview(r);
}

function changed(){dirty=true;clearTimeout(previewTimer);previewTimer=setTimeout(()=>preview(draft),150);}
function applySource(id){const f=programs.find(s=>s.id===id);if(!f)return;
 for(const k of ['title','date','start','end','location','target'])draft[k]=f[k]||'';
 if(!f.units.includes(draft.unit)){draft.unit=f.units[0]||'Kurikulum';draft.folder=UNIT[draft.unit].folders[0];draft.template=defaultTemplate(draft.unit);}
}
async function photoData(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)fail('Pilih JPEG, PNG atau WebP maksimum 5 MB.');
 const tmp=URL.createObjectURL(file);try{const im=await loadImg(tmp);if(im.width*im.height>40000000)fail('Dimensi gambar terlalu besar.');
 const c=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
 let data='';for(let q=.91;q>=.39;q-=.1){data=c.toDataURL('image/jpeg',q);if(data.length<=450000)return data;}fail('Gambar masih terlalu besar; pilih gambar lain.');
 }finally{URL.revokeObjectURL(tmp);}
}
$('app').addEventListener('keydown',e=>{const el=e.target,k=el.dataset.point;if(view!=='borang'||!k||e.key!=='Enter'||e.isComposing)return;e.preventDefault();const i=+el.dataset.pointIndex,arr=points(k);if(i+1<arr.length)$('app').querySelector('[data-point="'+k+'"][data-point-index="'+(i+1)+'"]')?.focus();else addPoint(k);});
$('app').addEventListener('paste',e=>{const el=e.target,k=el.dataset.point;if(view!=='borang'||!k)return;const raw=e.clipboardData?.getData('text/plain')||'';if(!/[\r\n]/.test(raw))return;e.preventDefault();const arr=points(k),i=+el.dataset.pointIndex,lines=pointLines(raw);if(!lines.length)return;if(arr.filter((x,j)=>j>i&&x.trim()).length||el.value.trim()){notify('Tampal senarai pada poin kosong selepas poin terakhir.',true);return;}if(i+lines.length>7){notify('Maksimum 7 poin; ringkaskan senarai.',true);return;}lines.forEach((x,j)=>arr[i+j]=x);syncPoints(k,arr);updatePointRows(k,i+lines.length-1);});
$('app').addEventListener('input',e=>{if(view!=='borang'||busy)return;const el=e.target,k=el.dataset.point;if(k){const arr=points(k);arr[+el.dataset.pointIndex]=el.value.replace(/[\r\n]+/g,' ');syncPoints(k,arr);return;}if(el.dataset.photoAdjust&&el.tagName!=='SELECT'){ensurePhotoAdjustments(draft);draft.photoAdjustments[+el.dataset.index][el.dataset.photoAdjust]=Number(el.value);changed();return;}const key=el.dataset.field;if(!key||e.target.tagName==='SELECT'||view!=='borang')return;draft[key]=e.target.value;if(key==='date')$('day').value=day(draft.date);changed();});
$('app').addEventListener('change',async e=>{
 if(busy||!allowed)return;const el=e.target;
 try{
 if(el.id==='report-year'){const y=el.value;if(!await leaveDraft()){el.value=year;return;}setBusy(true);applyList(await call('list',{year:y}));draft=empty();dirty=false;view='rekod';watch();render();prefetchSources();return;}
 if(view!=='borang')return;
 if(el.dataset.photoAdjust&&el.tagName==='SELECT'){ensurePhotoAdjustments(draft);draft.photoAdjustments[+el.dataset.index].mode=el.value;changed();return;}
 const k=el.dataset.field;if(k&&el.tagName==='SELECT'){draft[k]=el.value;
  if(k==='sourceKind'){draft.sourceId='';draft.sourceYear=year;programs=[];sourceState=draft.sourceKind==='MANUAL'?'idle':'loading';dirty=true;render();loadSources(draft.sourceKind);return;}
  if(k==='sourceId')applySource(draft.sourceId);
  if(k==='unit'){draft.folder=UNIT[draft.unit].folders[0];draft.template=defaultTemplate(draft.unit);if(draft.sourceId&&!programs.find(f=>f.id===draft.sourceId)?.units.includes(draft.unit))draft.sourceId='';}
  if(k==='visitor'&&draft.visitor==='Tiada'){draft.visitorName='';draft.visitorCategory='';}
  dirty=true;render();return;
 }
 if(el.dataset.photo!==undefined&&el.files[0]){
  const index=Number(el.dataset.photo);if(draft.images.length<index)fail('Isi gambar secara berturutan.');setBusy(true);
  const d=draft,data=await photoData(el.files[0]);if(!allowed||draft!==d)return;ensurePhotoAdjustments(d);d.images[index]=data;d.photoAdjustments[index]=photoDefault();dirty=true;render();
 }
 }catch(err){notify(err.message,true);}finally{setBusy(false);}
});
async function leaveDraft(){return !dirty||!!(await modal('Perubahan belum disimpan','Simpan draf dahulu jika mahu mengekalkannya.','Buang perubahan'));}
$('app').addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||busy||!allowed)return;const a=b.dataset.action;
 try{
  if(b.dataset.tab){if(view===b.dataset.tab)return;if(!await leaveDraft())return;dirty=false;draft=empty();programs=[];view=b.dataset.tab;render();if(refreshPending&&view!=='templates')await reloadList(true);return;}
  if(b.dataset.template){if(!selectableTemplates(draft).some(t=>t.id===b.dataset.template))return;draft.template=b.dataset.template;dirty=true;render();return;}
  if(b.dataset.pointAdd){addPoint(b.dataset.pointAdd);return;}
  if(b.dataset.photoReset!==undefined){ensurePhotoAdjustments(draft);draft.photoAdjustments[+b.dataset.photoReset]=photoDefault();dirty=true;render();return;}
  if(b.dataset.remove!==undefined){ensurePhotoAdjustments(draft);draft.images.splice(+b.dataset.remove,1);draft.photoAdjustments.splice(+b.dataset.remove,1);dirty=true;render();return;}
  if(a==='source-refresh'){if(draft.sourceKind!=='MANUAL')loadSources(draft.sourceKind,true);return;}
  if(b.dataset.unit){folderUnit=b.dataset.unit;folderFilter='';render();return;}
  if(b.dataset.folder){folderFilter=b.dataset.folder;render();return;}
  if(a==='refresh'){if(!await leaveDraft())return;sourceCache.clear();setBusy(true,b);applyList(await call('list',{year}));draft=empty();dirty=false;detail=null;if(view==='detail')view='rekod';render();return;}
  if(a==='new'){draft=empty();dirty=false;programs=[];view='borang';render();return;}
  if(a==='open'){setBusy(true,b);const r=await call('get',{id:b.dataset.id});if(!allowed)return;detail=r;lastView=view;merge(r);view='detail';render();return;}
  if(a==='back'){view=lastView;detail=null;render();if(refreshPending)await reloadList(true);return;}
  if(a==='edit'){if(!canEdit(detail))fail('Rekod dikunci.');draft={...empty(),...structuredClone(detail)};ensurePhotoAdjustments(draft);draft.designRevision=CURRENT_REV;for(const k of pointKeys)draft[k]=numbered(pointLines(draft[k]));programs=[];sourceState=draft.sourceKind==='MANUAL'||draft.history.some(h=>h.action==='Dihantar untuk semakan')?'idle':'loading';dirty=false;view='borang';render();if(draft.sourceKind!=='MANUAL'&&!draft.history.some(h=>h.action==='Dihantar untuk semakan'))loadSources(draft.sourceKind);return;}
  if(a==='save'||a==='submit'){
   const submit=a==='submit';validate(draft,submit);if(submit&&!await modal('Hantar kepada '+UNIT[draft.unit].review,'Laporan rasmi dikunci untuk semakan GPK.','Hantar'))return;
   setBusy(true,b);if(submit){const projected={...draft,status:'gpk',history:[...draft.history,{action:'Dihantar untuk semakan',by:actor.name,at:new Date().toISOString()}]};await makeCanvas(projected);}
   const r=await call('save',{report:draft,expectedRevision:draft.revision||0,requestId:uid('REQ'),submit});
   if(!allowed)return;merge(r);draft=structuredClone(r);dirty=false;
   if(r.year!==year){year=r.year;reports=[];merge(r);try{applyList(await call('list',{year}));}catch(err){refreshPending=true;}watch();}
   if(submit){lastView='rekod';detail=r;view='detail';}
   render();notify(submit?'Laporan rasmi dihantar untuk semakan.':'Draf rasmi disimpan.');return;
  }
  if(a==='approve'||a==='return'){
   if(!detail?.canReview)fail('Akses semakan ditolak.');
   const ans=await modal(a==='return'?'Pulangkan laporan':'Sahkan tindakan',a==='return'?'Nyatakan pembetulan yang diperlukan.':detail.status==='gpk'?'Hantar laporan yang disemak kepada GB.':'Laporan akan dikunci dan PDF rasmi tersedia.',a==='return'?'Pulangkan':'Sahkan',a==='return');
   if(!ans)return;setBusy(true,b);
   if(a==='approve'){const projected={...detail,status:detail.status==='gpk'?'gb':'approved',history:[...detail.history,{action:detail.status==='gpk'?'Disemak GPK':'Disahkan GB',by:actor.name,at:new Date().toISOString()}]};await makeCanvas(projected);}
   detail=await call('transition',{id:detail.id,expectedRevision:detail.revision,requestId:uid('REQ'),decision:a,reason:typeof ans==='string'?ans:''});merge(detail);render();notify('Tindakan rasmi direkodkan.');return;
  }
  if(a==='download'){setBusy(true,b);if(!canDownload(detail))fail('PDF belum dibenarkan.');const r=await call('download',{id:detail.id});if(!canDownload(r)||!r.approvalHash)fail('PDF belum disahkan.');await download(r,epoch);notify('PDF disediakan.');return;}
  if(a==='template-delete'||a==='template-enable'){
   if(!actor.admin)return;const del=a==='template-delete';if(!await modal(del?'Padam templat':'Aktifkan templat',del?'Padam templat muat naik ini beserta asetnya? Hanya templat yang tidak pernah digunakan boleh dipadam. Templat laporan lama dilindungi.':'Templat tersedia semula untuk laporan baharu.',del?'Padam':'Aktifkan'))return;
   setBusy(true,b);await call(del?'templateDelete':'templateEnable',{id:b.dataset.id});forgetAsset(b.dataset.id);catalog=del?catalog.filter(t=>t.id!==b.dataset.id):catalog.map(t=>t.id===b.dataset.id?{...t,active:true}:t);render();notify(del?'Templat dipadam.':'Templat diaktifkan.');return;
  }
  if(a==='template-disable'){if(!actor.admin||!await modal('Nyahaktif templat','Templat tidak lagi dipilih untuk laporan baharu. Laporan sedia ada kekal.','Nyahaktif'))return;setBusy(true,b);await call('templateDisable',{id:b.dataset.id});catalog=catalog.map(t=>t.id===b.dataset.id?{...t,active:false}:t);render();notify('Templat dinyahaktifkan.');return;}
 }catch(err){notify(err.message||'Tindakan gagal.',true);}finally{setBusy(false,b);if(refreshPending&&!dirty&&['rekod','semakan','direktori','efail'].includes(view))reloadList(true);}
});
function loadImg(src){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>im.naturalWidth&&im.naturalHeight?res(im):rej(Error('Gambar tidak sah.'));im.onerror=()=>rej(Error('Gambar tidak dapat dibaca.'));im.src=src;});}
// TEMPLATE ART V2: immutable A4 artwork and field map, independent from data values.
// Geometry is in logical 1240 x 1754 coordinates; preview and print share the map.
const ART_REV='2',PAGE_W=1240,PAGE_H=1754;
const INFO_LABELS=[['date','Tarikh / Hari'],['time','Masa'],['location','Lokasi'],['target','Sasaran'],['visitor','Pelawat']];
const SUMMARY_LABELS=[['objective','Objektif'],['strength','Kekuatan program'],['improve','Cadangan penambahbaikan']];
const SIGN_LABELS=[['owner','Guru Pelapor'],['reviewer','Disemak oleh'],['approver','Disahkan oleh']];
const box=(x,y,w,h)=>({x,y,w,h});
const fieldBox=(key,label,x,y,w,h)=>({...box(x,y,w,h),key,label});
const immutable=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(immutable);Object.freeze(x);}return x;};
const LAYOUTS=immutable([
 {name:'Eksekutif',header:box(58,109,1124,112),folder:box(58,234,1124,33),
  info:INFO_LABELS.map(([k,l],i)=>fieldBox(k,l,i===4?58:58+(i%2)*570,i===4?496:288+Math.floor(i/2)*104,i===4?1124:554,i===4?80:94)),
  summary:SUMMARY_LABELS.map(([k,l],i)=>fieldBox(k,l,58,628+i*132,1124,121)),
  gallery:box(58,1034,1124,28),photos:Array.from({length:4},(_,i)=>box(58+i%2*570,1069+Math.floor(i/2)*225,554,211))},
 {name:'Editorial',header:box(58,103,1124,112),folder:box(58,234,1124,33),
  info:INFO_LABELS.map(([k,l],i)=>fieldBox(k,l,58,292+i*137,316,125)),
  summary:SUMMARY_LABELS.map(([k,l],i)=>fieldBox(k,l,393,292+i*229,789,216)),
  gallery:box(58,1007,1124,28),photos:Array.from({length:4},(_,i)=>box(58+i%2*570,1043+Math.floor(i/2)*235,554,222))},
 {name:'Galeri Moden',header:box(58,109,1124,112),folder:box(58,234,1124,33),
  info:INFO_LABELS.map(([k,l],i)=>fieldBox(k,l,i<3?58+i*380:58+(i-3)*570,i<3?288:410,i<3?364:554,i<3?110:103)),
  summary:SUMMARY_LABELS.map(([k,l],i)=>fieldBox(k,l,58,586+i*307,554,290)),
  gallery:box(628,550,554,30),photos:Array.from({length:4},(_,i)=>box(628,586+i*229,554,213))}
]);
function colorMix(a,b,t){
 const hex=s=>s.replace('#',''),h=hex(a),j=hex(b);
 return '#'+[0,2,4].map(i=>Math.round(parseInt(h.slice(i,i+2),16)*(1-t)+parseInt(j.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}
function pathRound(c,b,r=12){
 const {x,y,w,h}=b;r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
}
function fillBox(c,b,color,r=0){c.fillStyle=color;if(r){pathRound(c,b,r);c.fill();}else c.fillRect(b.x,b.y,b.w,b.h);}
function strokeBox(c,b,color,r=0){c.strokeStyle=color;c.lineWidth=1.5;if(r){pathRound(c,b,r);c.stroke();}else c.strokeRect(b.x,b.y,b.w,b.h);}
function staticText(c,s,x,y,size=20,color='#19344f',weight=700){
 c.font=weight+' '+size+'px Arial, sans-serif';c.fillStyle=color;c.textBaseline='top';c.fillText(s,x,y);
}
function line(c,x,y,w,color){c.fillStyle=color;c.fillRect(x,y,w,1.5);}
function clipBox(c,b,r=0){if(r)pathRound(c,b,r);else{c.beginPath();c.rect(b.x,b.y,b.w,b.h);}c.clip();}
function wrapText(c,value,width){
 const out=[];let current='';
 for(const word of String(value).trim().split(/\s+/)){
   let parts=[],part='';
   for(const ch of Array.from(word)){if(part&&c.measureText(part+ch).width>width){parts.push(part);part=ch;}else part+=ch;}if(part)parts.push(part);
   for(const segment of parts){const candidate=current?current+' '+segment:segment;if(current&&c.measureText(candidate).width>width){out.push(current);current=segment;}else current=candidate;}
 }
 if(current||!out.length)out.push(current);
 return out;
}
// No ellipsis/truncation in V2. Shrink within the box, and reject actual overflow.
function fitBox(c,raw,b,{max=23,min=13,color='#19344f',weight=400,placeholder='—',align='left'}={}){
 const value=String(raw??'').trim().replace(/\s+/g,' ')||placeholder;
 c.textBaseline='top';
 for(let size=max;size>=min;size--){
   c.font=weight+' '+size+'px Arial, sans-serif';
   const rows=wrapText(c,value,b.w),lh=Math.ceil(size*1.19);
   if(rows.length*lh<=b.h&&rows.every(s=>c.measureText(s).width<=b.w+0.01)){
     c.fillStyle=color;
     rows.forEach((s,i)=>c.fillText(s,align==='center'?b.x+(b.w-c.measureText(s).width)/2:b.x,b.y+i*lh));
     return {size,rows:rows.length,height:rows.length*lh};
   }
 }
 throw Error('Kandungan melebihi ruang templat A4. Pendekkan teks.');
}
function artPalette(t){return {accent:t.color,deep:colorMix(t.color,'#101C32',.60),pale:colorMix(t.color,'#FFFFFF',.93),line:colorMix(t.color,'#FFFFFF',.77),muted:'#5C6F80',ink:'#142D46',white:'#fff'};}
function footerArt(c,p){
 line(c,58,1517,1124,p.line);
 staticText(c,'PENGESAHAN LAPORAN',58,1532,17,p.accent,700);
 SIGN_LABELS.forEach(([k,label],i)=>{
   const b=box(58+i*380,1559,364,92);fillBox(c,b,p.pale,9);strokeBox(c,b,p.line,9);
   staticText(c,label,b.x+14,b.y+13,17,p.muted,700);
 });
 fillBox(c,box(0,1686,PAGE_W,68),p.deep);
 staticText(c,'SeMAKMUR  /  SMART e-OPR',58,1711,17,'#D7E5F0',700);
}
function paintTemplateArt(c,t){
 const g=LAYOUTS[t.layout],p=artPalette(t),i=t.layout;
 fillBox(c,box(0,0,PAGE_W,PAGE_H),p.white);
 if(i===0){
   const grad=c.createLinearGradient(0,0,1240,290);grad.addColorStop(0,p.deep);grad.addColorStop(1,p.accent);
   fillBox(c,box(0,0,1240,278),grad);
   c.save();c.globalAlpha=.10;fillBox(c,box(1010,-40,300,360),'#fff');c.translate(1130,30);c.rotate(Math.PI/6);fillBox(c,box(-75,-145,145,350),'#fff');c.restore();
   fillBox(c,box(58,50,7,35),'#fff',3);
   staticText(c,'SK SEGAMBUT MAKMUR',80,49,21,'#fff',700);
   staticText(c,'ONE PAGE REPORT',930,52,18,'#fff',700);
 }else if(i===1){
   fillBox(c,box(0,0,PAGE_W,12),p.accent);
   fillBox(c,box(58,43,6,49),p.accent);
   staticText(c,'SK SEGAMBUT MAKMUR',80,44,22,p.deep,700);
   staticText(c,'ONE PAGE REPORT',930,47,17,p.accent,700);
   fillBox(c,box(58,93,1124,136),p.deep,8);
   // opaque title carrier in the actual field map, fixed size
   fillBox(c,box(58,230,1124,42),p.pale,6);
 }else{
   fillBox(c,box(0,0,PAGE_W,12),p.accent);
   c.save();c.globalAlpha=.14;c.fillStyle=p.accent;c.beginPath();c.arc(1190,-5,155,0,Math.PI*2);c.fill();c.beginPath();c.arc(1095,58,110,0,Math.PI*2);c.fill();c.restore();
   staticText(c,'SK SEGAMBUT MAKMUR',58,43,21,p.deep,700);
   staticText(c,'ONE PAGE REPORT',58,75,16,p.accent,700);
   fillBox(c,box(58,229,1124,42),p.pale,8);
   fillBox(c,box(58,225,84,4),p.accent);
 }
 g.info.forEach(b=>{
   fillBox(c,b,i===1?p.pale:'#F8FAFC',10);strokeBox(c,b,p.line,10);
   staticText(c,b.label.toUpperCase(),b.x+16,b.y+13,16,p.accent,700);
 });
 if(i!==1){staticText(c,'RUMUSAN PROGRAM',58,i===0?598:550,19,p.deep,700);}
 g.summary.forEach((b,n)=>{
   fillBox(c,b,'#fff',10);strokeBox(c,b,p.line,10);
   fillBox(c,box(b.x,b.y,b.w,34),p.pale,8);
   fillBox(c,box(b.x+1,b.y+2,5,30),p.accent,2);
   staticText(c,String(n+1).padStart(2,'0'),b.x+16,b.y+8,16,p.accent,700);
   staticText(c,b.label.toUpperCase(),b.x+54,b.y+8,18,p.deep,700);
 });
 staticText(c,'GALERI PROGRAM  /  4 GAMBAR',g.gallery.x,g.gallery.y,19,p.deep,700);
 g.photos.forEach((b,n)=>{
   fillBox(c,b,'#fff',10);strokeBox(c,b,p.line,10);
   fillBox(c,box(b.x+7,b.y+7,b.w-14,b.h-39),p.pale,5);
   fillBox(c,box(b.x+7,b.y+b.h-28,36,20),p.accent,3);
   staticText(c,String(n+1).padStart(2,'0'),b.x+14,b.y+b.h-26,14,'#fff',700);
   staticText(c,'Gambar '+(n+1),b.x+53,b.y+b.h-26,14,p.muted,700);
 });
 footerArt(c,p);
 return {g,p};
}
// Preserve existing revisions' fit/cover. New photos default to contain.
function photoGeometry(im,b,a,legacy='fill',shape='rect'){
 a=a||{mode:'legacy',zoom:1,x:0,y:0};
 const mode=a.mode==='legacy'?legacy:a.mode;
 let scale=(mode==='fit'?Math.min:Math.max)(b.w/im.width,b.h/im.height);
 if(mode==='fit'&&a.mode!=='legacy'){
  const nx=im.width*scale/b.w,ny=im.height*scale/b.h;
  if(shape==='circle')scale*=Math.min(1,1/Math.hypot(nx,ny));
  else if(shape==='hexagon')scale*=Math.min(1,2/(nx+2*ny));
  else if(shape==='octagon')scale*=Math.min(1,1.414/(nx+ny));
 }
 scale*=a.zoom;const w=im.width*scale,h=im.height*scale;
 return {x:b.x+(b.w-w)/2+(a.x||0)*Math.abs(b.w-w)/2,y:b.y+(b.h-h)/2+(a.y||0)*Math.abs(b.h-h)/2,w,h};
}
function drawFittedPhoto(c,im,b,a,legacy,shape){const g=photoGeometry(im,b,a,legacy,shape);c.drawImage(im,g.x,g.y,g.w,g.h);}
function paintReportFields(c,r,t,images=[],thumb=false){
 const {g,p}=paintTemplateArt(c,t);
 const title=r.title||'Tajuk program';
 const hb=t.layout===1?box(78,g.header.y+3,1084,g.header.h-8):g.header;
 fitBox(c,title,hb,{max:43,min:20,weight:700,color:t.layout===2?p.deep:'#fff',placeholder:'Tajuk program'});
 const fb=t.layout===0?g.folder:box(72,g.folder.y+7,1096,g.folder.h-4);
 fitBox(c,r.unit+'  /  '+r.folder,fb,{max:22,min:14,weight:700,color:t.layout===0?'#fff':p.deep});
 const info={date:r.date?r.date+' · '+day(r.date):'',time:r.start&&r.end?r.start+' – '+r.end:'',location:r.location,target:r.target,visitor:r.visitor==='Ada'?(r.designRevision!==ART_REV?[r.visitorCategory,r.visitorName].filter(Boolean).join(' · ')||'Ada':r.visitorName||'Ada'):r.visitor||'Tiada'};
 const fits={};
 g.info.forEach(b=>{fits[b.key]=fitBox(c,info[b.key],box(b.x+16,b.y+36,b.w-32,b.h-45),{max:22,min:13,color:p.ink,placeholder:'—'});});
 g.summary.forEach(b=>{fits[b.key]=fitBox(c,r[b.key],box(b.x+16,b.y+45,b.w-32,b.h-54),{max:22,min:13,color:p.ink,placeholder:'—'});});
 g.photos.forEach((b,n)=>{
   const frame=box(b.x+7,b.y+7,b.w-14,b.h-39),im=images[n];
   if(im){c.save();clipBox(c,frame,5);drawFittedPhoto(c,im,frame,r.photoAdjustments?.[n],'fit');c.restore();}
   else{const s=thumb?'FOTO '+(n+1):'Ruang gambar '+(n+1);
     const yy=frame.y+frame.h/2-10;fitBox(c,s,box(frame.x,yy,frame.w,26),{max:18,weight:700,color:p.muted,align:'center'});
   }
 });
 const sign={owner:r.owner,reviewer:r.reviewer||UNIT[r.unit].review,approver:r.approver||'Guru Besar'};
 if(r.designRevision!==ART_REV){
   const t=workflowTimes(r),stamps=[t.reported,t.reviewed,t.approved];
   SIGN_LABELS.forEach(([k],i)=>{
     fitBox(c,stamps[i]?.by||sign[k],box(72+i*380,1596,336,25),{max:19,min:13,weight:700,color:p.ink});
     fitBox(c,formatStamp(stamps[i]),box(72+i*380,1623,336,24),{max:17,min:12,color:p.muted});
   });
 }else SIGN_LABELS.forEach(([k],i)=>fitBox(c,sign[k],box(72+i*380,1596,336,47),{max:22,min:14,weight:700,color:p.ink}));
 staticText(c,'STATUS: '+(STATUS[r.status]||STATUS.draft).toUpperCase(),58,1663,17,p.accent,700);
 const msg=r.status==='approved'?'DISAHKAN GB':'BELUM DISAHKAN GB';
 fitBox(c,msg,box(475,1707,707,35),{max:21,min:14,weight:700,color:'#fff'});
 return fits;
}
// Canva Kurikulum r1 — artwork from the supplied blank A4 PDF, with only
// the white interiors of the four frames made transparent. Coordinates in PDF points.
const CANVA_W=595.5,CANVA_H=842.25;
const CANVA_PHOTOS=FiOPRBuiltin.polygons;
let canvaArtPromise;
function loadCanvaArt(){
 if(!canvaArtPromise)canvaArtPromise=loadImg(FiOPRBuiltin.art).catch(e=>{canvaArtPromise=null;throw Error('Templat Canva belum tersedia. Semak fail PNG templat.');});
 return canvaArtPromise;
}
function canvaFit(c,key,raw,b,{max=10.5,min=8,color='#292929',weight=700,align='left',centerY=false,valign,lineLimit=99,placeholder='—'}={}){
 const value=String(raw??'').trim()||placeholder;
 const paras=value.split(/\r?\n/);
 c.textBaseline='top';c.textAlign='left';
 for(let size=max;size>=min-0.001;size-=.25){
  c.font=weight+' '+size+'px Arial, sans-serif';
  const rows=paras.flatMap(p=>p.trim()?wrapText(c,p,b.w):['']);
  const lh=size*1.18;
  if(rows.length<=lineLimit&&rows.length*lh<=b.h+.001&&rows.every(r=>c.measureText(r).width<=b.w+.001)){
   c.fillStyle=color;const vertical=['top','middle','bottom'].includes(valign)?valign:centerY?'middle':'top',space=Math.max(0,b.h-rows.length*lh);const y=b.y+(vertical==='middle'?space/2:vertical==='bottom'?space:0);
   rows.forEach((r,i)=>{const w=c.measureText(r).width;const x=align==='right'?b.x+b.w-w:align==='center'?b.x+(b.w-w)/2:b.x;c.fillText(r,x,y+i*lh);});
   return {size,rows:rows.length};
  }
 }
 throw Error('Medan '+key+' terlalu panjang untuk templat Canva. Ringkaskan teks tanpa menghilangkan maklumat penting.');
}
function photoBounds(points){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return box(Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));}
function paintCanva(c,r,images,art,thumb=false){
 c.save();
 try{
 c.scale(PAGE_W/CANVA_W,PAGE_H/CANVA_H);
 c.fillStyle='#fff';c.fillRect(0,0,CANVA_W,CANVA_H);
 CANVA_PHOTOS.forEach((points,n)=>{
   const b=photoBounds(points),im=images[n];if(!im)return;
   // Clip to each hexagon. The static artwork overlay preserves the gold
   // border, occluding text card and the right edge of the original page.
   c.save();c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
   drawFittedPhoto(c,im,b,r.photoAdjustments?.[n],'fill','hexagon');c.restore();
 });
 c.drawImage(art,0,0,CANVA_W,CANVA_H);
 const fits=paintMappedFields(c,r,FiOPRBuiltin.fields);
 CANVA_PHOTOS.forEach((points,n)=>{if(images[n])return;const b=photoBounds(points);canvaFit(c,'Foto '+(n+1),'Gambar '+(n+1),box(b.x+6,b.y+b.h/2-8,Math.min(b.w,CANVA_W-b.x)-12,17),{max:11,min:9,color:'#65758b',weight:400,align:'center'});});
 return fits;
 }finally{c.restore();}
}

function reportTemplate(r){const t=templates(r.unit,r.template).find(t=>t.id===r.template);if(!t)fail('Templat asal tidak tersedia.');return t;}
// Upload thumbnails are rendered automatically; small cached canvases avoid
// repeated drawing. Limit concurrent asset reads and abandon stale DOM work.
let thumbGeneration=0;
function renderTemplateThumbs(){
 const generation=++thumbGeneration,current=draft,choices=selectableTemplates(current);
 const jobs=Array.from(document.querySelectorAll('canvas[data-locked-template]')).map(canvas=>({canvas,t:choices.find(t=>t.id===canvas.dataset.lockedTemplate)})).filter(j=>j.t);
 jobs.sort((a,b)=>Number(b.t.id===current.template)-Number(a.t.id===current.template));
 const w=248,h=Math.round(w*PAGE_H/PAGE_W);
 const sample={...empty(),unit:current.unit,folder:current.folder,title:'Tajuk program',date:'2026-11-30',start:'08:00',end:'10:00',location:'Lokasi program',target:'Sasaran program',objective:'Ringkasan objektif program.',strength:'Kekuatan program.',improve:'Cadangan penambahbaikan.'};
 const live=canvas=>allowed&&generation===thumbGeneration&&canvas.isConnected&&draft===current;
 function copy(canvas,small){canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(small,0,0);canvas.title='';}
 const pending=[];
 for(const {canvas,t} of jobs){
  canvas.width=w;canvas.height=h;
  if(thumbCache.has(t.id)){copy(canvas,thumbCache.get(t.id));continue;}
  const ctx=canvas.getContext('2d');ctx.fillStyle='#edf3fa';ctx.fillRect(0,0,w,h);ctx.fillStyle='#526b85';ctx.font='13px Arial';ctx.textAlign='center';ctx.fillText('Memuatkan templat…',w/2,h/2);
  pending.push({canvas,t});
 }
 let cursor=0;
 async function worker(){
  while(allowed&&generation===thumbGeneration&&cursor<pending.length){
   const {canvas,t}=pending[cursor++];if(!live(canvas))continue;
   try{
    const small=document.createElement('canvas');small.width=w;small.height=h;const x=small.getContext('2d');x.scale(w/PAGE_W,h/PAGE_H);
    if(t.layout==='upload'){
     const v=await loadUploaded(t.id);if(!live(canvas))continue;
     // If an example field overflows, show the actual blank artwork instead
     // of a generic icon; the selected report's full preview is unchanged.
     try{paintUploaded(x,sample,[],v);}catch(e){x.drawImage(v.image,0,0,PAGE_W,PAGE_H);}
    }else if(t.id===CANVA_ID){const art=await loadCanvaArt();if(!live(canvas))continue;paintCanva(x,sample,[],art,true);}
    else paintReportFields(x,sample,t,[],true);
    if(!live(canvas))continue;thumbCache.set(t.id,small);copy(canvas,small);
   }catch(e){
    if(!live(canvas))continue;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);ctx.fillStyle='#edf3fa';ctx.fillRect(0,0,w,h);ctx.fillStyle='#9f1239';ctx.font='13px Arial';ctx.textAlign='center';ctx.fillText('Templat belum tersedia',w/2,h/2);canvas.title='Muat semula untuk cuba lagi';
   }
  }
 }
 return Promise.all([worker(),worker()]);
}
async function makeCanvas(r,scale=1){
 // Existing submitted/finalized V1.0 samples preserve their original appearance.
 if(r.designRevision!==ART_REV&&r.designRevision!=='3'&&r.designRevision!==CURRENT_REV)fail('Versi templat tidak disokong.');
 const t=reportTemplate(r),c=document.createElement('canvas');
 c.width=PAGE_W*scale;c.height=PAGE_H*scale;const ctx=c.getContext('2d');
 ctx.scale(scale,scale);
 const ims=await Promise.all(Array.from({length:4},(_,i)=>r.images[i]?loadImg(r.images[i]):null));
 if(t.id===CANVA_ID)paintCanva(ctx,r,ims,await loadCanvaArt());else if(t.layout==='upload')paintUploaded(ctx,r,ims,await loadUploaded(t.id));else paintReportFields(ctx,r,t,ims);if(r.status==='approved'&&r.approvalHash){ctx.save();ctx.fillStyle='#fff';ctx.fillRect(0,PAGE_H-14,PAGE_W,14);ctx.font='10px Arial';ctx.fillStyle='#394e66';ctx.textBaseline='top';ctx.textAlign='center';ctx.fillText(r.id+' · Revisi '+r.revision+' · '+r.approvalHash.slice(0,16),PAGE_W/2,PAGE_H-12);ctx.restore();}return c;
}

async function updatePhotoThumbnails(r,page,seq){
 if(view!=='borang')return;const t=reportTemplate(r);let frames;
 if(t.id===CANVA_ID)frames=CANVA_PHOTOS.map(photoBounds).map(b=>box(b.x*PAGE_W/CANVA_W,b.y*PAGE_H/CANVA_H,b.w*PAGE_W/CANVA_W,b.h*PAGE_H/CANVA_H));
 else if(t.layout==='upload')frames=(await loadUploaded(t.id)).map.photos.map(b=>box(b.x*PAGE_W/CANVA_W,b.y*PAGE_H/CANVA_H,b.w*PAGE_W/CANVA_W,b.h*PAGE_H/CANVA_H));
 else frames=LAYOUTS[t.layout].photos.map(b=>box(b.x+7,b.y+7,b.w-14,b.h-39));
 if(view!=='borang'||seq!==drawSeq||r!==draft)return;
 frames.forEach((b,i)=>{const target=$('app').querySelector('[data-photo-preview="'+i+'"]');if(!target)return;const w=Math.min(b.w,PAGE_W-b.x),h=Math.min(b.h,PAGE_H-b.y);if(w<=0||h<=0)return;target.width=Math.round(w);target.height=Math.round(h);target.getContext('2d').drawImage(page,b.x,b.y,w,h,0,0,target.width,target.height);target.hidden=false;const old=target.parentNode.querySelector('img');if(old)old.hidden=true;});
}
async function preview(r){const seq=++drawSeq;const target=$('preview');if(!target)return;
 if(!r?.template&&view==='borang'){
  target.width=620;target.height=877;const x=target.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,620,877);x.fillStyle='#526b85';x.font='18px Arial';x.textAlign='center';x.fillText('Belum ada templat aktif untuk unit ini.',310,85);x.fillText('Pilih unit lain atau hubungi Admin Sistem.',310,115);return;
 }
 try{const c=await makeCanvas(structuredClone(r));if(seq!==drawSeq||target!==$('preview'))return;target.width=c.width;target.height=c.height;target.getContext('2d').drawImage(c,0,0);updatePhotoThumbnails(r,c,seq).catch(()=>{});}catch(err){if(seq!==drawSeq||target!==$('preview'))return;target.width=620;target.height=877;const x=target.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,620,877);x.fillStyle='#9f1239';x.font='18px Arial';x.textAlign='center';x.fillText('Semak semula kandungan laporan.',310,70);notify(err.message||'Pratonton tidak dapat disediakan.',true);}}
function pdfBytes(jpeg,w,h){
 const enc=new TextEncoder(),chunks=[],offset=[0];let len=0;
 const add=v=>{const a=typeof v==='string'?enc.encode(v):v;chunks.push(a);len+=a.length};
 const obj=(id,body)=>{offset[id]=len;add(id+' 0 obj\n');add(body);add('\nendobj\n')};
 add('%PDF-1.4\n% SeMAKMUR\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I0 4 0 R >> >> /Contents 5 0 R >>');offset[4]=len;
 add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');add(jpeg);add('\nendstream\nendobj\n');
 const cmds='q\n595.28 0 0 841.89 0 0 cm\n/I0 Do\nQ\n';obj(5,'<< /Length '+enc.encode(cmds).length+' >>\nstream\n'+cmds+'endstream');
 const start=len;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offset[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
async function download(r,generation){
 if(!allowed||!canDownload(r))fail('Akses PDF belum dibenarkan.');
 const c=await makeCanvas(r,2);const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',0.94));if(!blob)fail('PDF tidak dapat dibina.');
 const bytes=new Uint8Array(await blob.arrayBuffer());
 if(!allowed||generation!==epoch||!canDownload(r))fail('Akses PDF telah tamat.');
 const url=URL.createObjectURL(pdfBytes(bytes,c.width,c.height));const a=document.createElement('a');a.href=url;a.download=r.id+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}

const assetCache=new Map(),readyAssets=new Set(),thumbCache=new Map();
function forgetAsset(id){assetCache.delete(id);readyAssets.delete(id);thumbCache.delete(id);}
function trimAssets(){
 // Keep the small thumbnails but bound the decoded full-sized artwork cache.
 while(readyAssets.size>12){
  const key=[...assetCache.keys()].find(k=>readyAssets.has(k)&&k!==draft?.template&&k!==detail?.template);
  if(!key)break;assetCache.delete(key);readyAssets.delete(key);
 }
}
async function loadUploaded(id){
 const hit=assetCache.get(id);if(hit){assetCache.delete(id);assetCache.set(id,hit);return hit;}
 const p=call('templateGet',{id}).then(async v=>({...v,image:await loadImg(v.art)})).then(v=>{if(assetCache.get(id)===p){readyAssets.add(id);trimAssets();}return v;},e=>{if(assetCache.get(id)===p){assetCache.delete(id);readyAssets.delete(id);}throw e;});
 assetCache.set(id,p);return p;
}
function fieldValues(r){const t=workflowTimes(r);return {title:r.title,date:displayDate(r.date),day:day(r.date),time:r.start&&r.end?r.start+' – '+r.end:'',location:r.location,target:r.target,visitor:(r.visitor||'Tiada').toUpperCase(),visitorCategory:r.visitor==='Ada'?r.visitorCategory:'—',visitorName:r.visitor==='Ada'?r.visitorName:'—',objective:r.objective,strength:r.strength,improve:r.improve,owner:t.reported?.by||r.owner,reported:formatStamp(t.reported),reviewer:t.reviewed?.by||r.reviewer||UNIT[r.unit].review,reviewed:formatStamp(t.reviewed),approver:t.approved?.by||'Guru Besar',approved:formatStamp(t.approved),status:r.status==='approved'?'DISAHKAN GB':'BELUM DISAHKAN GB'};}
function paintMappedFields(c,r,fields){const vals=fieldValues(r),out={};for(const f of fields){out[f.key]=canvaFit(c,f.label||f.key,vals[f.key],f,{...f});}return out;}
function framePath(c,b){const {x,y,w,h,shape}=b;c.beginPath();if(shape==='circle'){c.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);return;}const pts=shape==='hexagon'?[[.5,0],[1,.25],[1,.75],[.5,1],[0,.75],[0,.25]]:shape==='octagon'?[[.293,0],[.707,0],[1,.293],[1,.707],[.707,1],[.293,1],[0,.707],[0,.293]]:[[0,0],[1,0],[1,1],[0,1]];pts.forEach(([a,d],i)=>i?c.lineTo(x+a*w,y+d*h):c.moveTo(x+a*w,y+d*h));c.closePath();}
function paintUploaded(c,r,images,t){c.save();try{c.scale(PAGE_W/CANVA_W,PAGE_H/CANVA_H);c.drawImage(t.image,0,0,CANVA_W,CANVA_H);t.map.photos.forEach((b,i)=>{const im=images[i];if(im){c.save();framePath(c,b);c.clip();drawFittedPhoto(c,im,b,r.photoAdjustments?.[i],'fill',b.shape);c.restore();}else canvaFit(c,'Foto '+(i+1),'Gambar '+(i+1),box(b.x+3,b.y+b.h/2-6,b.w-6,14),{max:10,min:7,color:'#60738b',align:'center'});});return paintMappedFields(c,r,t.map.fields);}finally{c.restore();}}

function renderTemplateManager(c){window.FiOPRTemplateEditor.render(c,{catalog,units:Object.keys(UNIT),esc,notify,modal,uid,call,loadImg,paintUploaded,empty,canvasW:PAGE_W,canvasH:PAGE_H,busy:()=>busy,setBusy,published:t=>{forgetAsset(t.id);catalog=[t,...catalog.filter(x=>x.id!==t.id).map(x=>x.id===t.supersedes?{...x,active:false,supersededBy:t.id}:x)];render();}});}
async function start(){
 if(starting||allowed)return;starting=true;const g=++epoch;$('gate').innerHTML='<div class="spinner"></div><p>Menyediakan ruang kerja rasmi…</p>';
 try{applyList(await call('bootstrap',{year}));if(g!==epoch)return;allowed=true;draft=empty();$('gate').hidden=true;$('app').hidden=false;render();watch();prefetchSources();}
 catch(e){if(g!==epoch)return;$('gate').textContent='Smart e-OPR belum tersedia. '+e.message;const b=document.createElement('button');b.textContent='Cuba semula';b.onclick=start;$('gate').append(b);}
 finally{starting=false;}
}
function revoke(){window.FiOPRTemplateEditor?.reset();epoch++;allowed=false;starting=false;stopWatch?.();stopWatch=null;clearTimeout(watchTimer);assetCache.clear();readyAssets.clear();thumbCache.clear();thumbGeneration++;sourceCache.clear();sourceGeneration++;sourceState='idle';actor=null;reports=[];catalog=[];draft=null;detail=null;programs=[];dirty=false;if(modalResolve)finishModal(null);$('app').hidden=true;$('app').textContent='';$('gate').hidden=false;$('gate').textContent='Buka melalui Dashboard Guru dengan akaun aktif.';}
window.addEventListener('message',e=>{if(parent===window||e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_OPR_ACCESS')return;if(e.data.allowed===true)start();else revoke();});
if(parent!==window){parent.postMessage({type:'SEMAKMUR_OPR_REQUEST'},location.origin);setTimeout(()=>{if(!allowed&&!starting)$('gate').textContent='Akses rasmi belum disahkan. Buka semula melalui Dashboard Guru.';},8000);}else revoke();
})();
