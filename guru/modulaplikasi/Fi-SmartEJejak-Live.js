/* V1.7 — official scans and shared Firestore evidence. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),embedded=window.parent!==window,send=(v)=>window.parent.postMessage(v,location.origin);
 let gate=false,admin=false,records=false,mode='dummy',tab='monitor',camera=null,pending=null,clockTimer=null,monitorRows=[],snapshot=null,qrRows=[],selected=new Set(),history=[];
 let presence=null,presenceLoaded=false,historyDate="",historyLoaded=false;
 let scanPreview=null,previewNonce='',previewAt=0,activeScan=null;
 function clearPreview(){scanPreview=null;previewNonce='';previewAt=0;activeScan=null; $('live-camera-start').disabled=false;}
 function preloadPreview(){
  if(!gate||mode!=='live'||tab!=='scan')return;
  if(Date.now()-previewAt<15000&&previewNonce)return;
  previewAt=Date.now();previewNonce='preview-'+crypto.randomUUID();send({type:'SEMAKMUR_JEJAK_PREVIEW_REQUEST',nonce:previewNonce});
 }
 function displayPreview(p){if(!activeScan||!pending||mode!=='live'||tab!=='scan'||!p)return;
  txt('live-result-title','QR dibaca');txt('live-result-message',p.location?'Pratonton jadual · menunggu pengesahan rasmi.':'Pengesahan rasmi sedang dibuat.');
  $('live-scan-confirmation').hidden=true;
  const d=$('live-result-detail');d.replaceChildren();
  [['Masa peranti',p.time],['Lokasi (pratonton)',p.location],['Kelas dijadualkan',p.className],['Subjek dijadualkan',p.subject],['Waktu jadual',p.from&&p.to?p.from+' – '+p.to:null]].forEach(([k,v])=>{if(v){const x=el('div');x.append(el('small',k),el('strong',String(v)));d.append(x);}});d.hidden=!d.children.length;
 }
 function tryPreview(){
  const task=activeScan,m=scanPreview;if(!task||!m||!window.SeMAKMURJejakPreview)return;
  window.SeMAKMURJejakPreview.resolve(task.qr,m).then(p=>{if(activeScan===task&&p)displayPreview(p);}).catch(()=>{});
 }
 let mirror=null,watchDate="",fallbackTimer=null,lastFallback=0,monitorEpoch=0,renderKey="";
 const mobile=matchMedia("(max-width:767px)");
 const UI=window.SeMAKMURJejakMonitorUI;
 const txt=(id,v)=>{$(id).textContent=String(v??'');};
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const tone=s=>['Rehat','Tiada kelas','Tiada Kelas','Perhimpunan'].includes(s)?'idle':s==='Belum direkod'||s==='Tiada Guru'?'danger':/^Ada Guru$/.test(s)||s==='SEDIA'?'good':/^Ada Guru /.test(s)||/Menunggu|Semak|Belum Sedia|belum tersedia|berubah/.test(s)?'partial':'danger';
 const badge=(s,t=tone(s))=>el('span',s,'pill '+t);
 function detail(title,items){
  txt('jejak-detail-title',title);const dest=$('jejak-detail-body');dest.replaceChildren();
  items.forEach(x=>{const box=el('div',undefined,'live-item'),d=el('div');d.append(el('strong',x.title||''),el('small',x.text||''));box.append(d);dest.append(box);});
  const dlg=$('jejak-detail-dialog');if(!dlg.open)dlg.showModal();
 }
 function stopCamera(){if(camera&&['requesting','scanning'].includes(camera.phase))camera.stop();}
 function cancel(){if(!pending)return;const old=pending;pending=null;clearTimeout(old.timer);if(embedded)send({type:'SEMAKMUR_JEJAK_LIVE_CANCEL',nonce:old.nonce});old.reject(Error('Semakan dibatalkan.'));}
 function request(query){return new Promise((resolve,reject)=>{
  if(!gate||mode!=='live'||!embedded||(!admin&&['qrStatus','qrGenerate','qrPrint'].includes(query.operation))){reject(Error('Akses LIVE belum tersedia.'));return;}
  if(pending){reject(Error('Semakan sedang berlangsung.'));return;}
  const nonce='live-'+crypto.randomUUID();
  const timer=setTimeout(()=>{if(pending?.nonce===nonce){cancel();}},95000);
  pending={nonce,query,resolve,reject,timer};send({type:'SEMAKMUR_JEJAK_LIVE_CHECK',nonce,query});
 });}
 function notice(message){txt('live-monitor-error',message);$('live-monitor-error').hidden=!message;}
 function loading(show){$('live-loading').hidden=!show;}
 function localClock(){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
  return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute,stamp:parts.hour+':'+parts.minute+':'+parts.second};
 }
 function stopMonitor(){
  monitorEpoch++;clearTimeout(fallbackTimer);fallbackTimer=null;watchDate='';mirror=null;renderKey='';presence=null;presenceLoaded=false;historyDate='';history=[];historyLoaded=false;
  if(embedded)send({type:'SEMAKMUR_JEJAK_MONITOR_UNSUBSCRIBE'});
  loading(false);
 }
 function adminUI(){
  document.querySelectorAll('[data-admin-only]').forEach(b=>b.hidden=!admin);
  document.querySelectorAll('[data-records-only]').forEach(b=>b.hidden=!records);
  $('jejak-mode-switch').hidden=!admin;
  document.querySelectorAll('[data-mobile-scan]').forEach(b=>b.hidden=!admin&&!mobile.matches);
 }
 function modeState(){if(embedded)send({type:'SEMAKMUR_JEJAK_MODE_STATE',mode,admin});}
 function setTab(next){
  if(!gate||mode!=='live'||!['monitor','scan','history','qr'].includes(next))return;
  if((next==='history'&&!records)||(next==='qr'&&!admin)||(next==='scan'&&!admin&&!mobile.matches))next='monitor';
  if(next!==tab){stopCamera();cancel();stopMonitor();clearPreview();}
  tab=next;
  document.querySelectorAll('[data-live-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.liveTab===tab)));
  for(const k of ['monitor','history','qr','scan'])$('live-tab-'+k).hidden=tab!==k;
  if(tab==='monitor')startMonitor();
  if(tab==='scan')preloadPreview();
  if(tab==='qr')loadQR();if(tab==='history'){const input=$('live-history-date');input.max=localClock().date;if(!input.value||input.value>input.max)input.value=input.max;startHistory();}
 }
 function setMode(next,view='monitor'){
  if(!gate||!['live','dummy'].includes(next)||(next==='dummy'&&!admin))return;
  stopCamera();cancel();stopMonitor();clearPreview();snapshot=null;monitorRows=[];window.fiJejakDummySuspend?.();if($('jejak-detail-dialog').open)$('jejak-detail-dialog').close();mode=next;
  $('jejak-dummy-stage').hidden=mode==='live';$('jejak-dummy-nav').hidden=mode==='live';$('jejak-live-panel').hidden=mode!=='live';$('jejak-live-nav').hidden=mode!=='live';
  $('jejak-mode-switch').setAttribute('aria-checked',String(mode==='dummy'));txt('jejak-header-mode',mode==='dummy'?'Simulasi · Ujian':'Rasmi');
  $('jejak-mode-switch').setAttribute('aria-label',mode==='dummy'?'Matikan simulasi pentadbir':'Hidupkan Mod Ujian Pentadbir');
  modeState();if(mode==='live')setTab(view==='scan'?'scan':'monitor');
 }
 function qrBadge(n){document.querySelector('[data-live-tab=qr]').textContent=Number.isInteger(n)&&n>0?'Kad QR · '+n+' baharu':'Kad QR';}
 function evidence(d){
  if(!snapshot||!d.scanKey||!gate||!presence||snapshot.date!==localClock().date)return null;
  const h=presence.get(d.scanKey),now=localClock();
  return h&&h.official===true&&h.date===snapshot.date&&h.version===snapshot.version&&h.from===d.from&&h.to===d.to&&
   typeof h.time==='string'&&h.time.slice(0,5)>=d.from&&h.time.slice(0,5)<d.to&&h.time<=now.stamp&&now.time>=d.from&&now.time<d.to?h:null;
 }
 // BB0083: class rows retain the scheduled class. A confirmed marker supplies
 // the physical QR location; no movement is inferred from an unconfirmed preview.
 function fi83Location(h,d,rows=monitorRows){
  return (h?.locationId&&rows.find(r=>r.id===h.locationId)?.name)||d.location||'';
 }
 function fi83MonitorRows(rows){
  const classes=rows.filter(r=>r.category==='Kelas'&&r.status==='Belum direkod');
  const actual=new Map();
  for(const r of classes)for(const d of r.details||[]){
   const h=evidence(d);if(!h?.locationId||h.locationId===r.id)continue;
   if(!actual.has(h.locationId))actual.set(h.locationId,[]);
   actual.get(h.locationId).push(d);
  }
  return rows.map(r=>{
   if(r.category!=='Bilik khas')return r;
   const arrived=actual.get(r.id)||[];
   // No official status change when presence is unavailable/stale.
   if(!arrived.length)return r;
   const old=r.status==='Belum direkod'?(r.details||[]):[];
   const extra=arrived.filter(d=>!old.some(x=>x.scanKey===d.scanKey));
   if(!extra.length)return r;
   const details=[...old,...extra];
   return {...r,status:'Belum direkod',details,teachers:details.map(d=>({name:d.name,shortName:d.shortName,role:d.role,subject:d.subject})),from:details[0]?.from,to:details[0]?.to};
  });
 }
 function displayRow(r){
  const details=Array.isArray(r.details)?r.details:[],teachers=Array.isArray(r.teachers)?r.teachers:[];
  const confirmations=r.status==='Belum direkod'?details.map(d=>{const h=evidence(d);return r.category==='Bilik khas'&&h?.locationId&&h.locationId!==r.id?null:h;}):details.map(()=>null),count=confirmations.filter(Boolean).length;
  const current=details.length>0&&details.some(d=>d.from<=localClock().time&&localClock().time<d.to);
  const status=r.status==='Belum direkod'?(!current?'Perlu semakan':!presence?'Rekod belum tersedia':count===0?'Tiada Guru':count===details.length?'Ada Guru':'Ada Guru '+count+'/'+details.length):r.status;
  const names=teachers.map(t=>[t.shortName||t.name,/Relief|Dialihkan/i.test(t.role)?'(Relief)':''].filter(Boolean).join(' ')).join(' / ');
  const subjects=[...new Set(teachers.map(t=>UI.subjectLabel(t.subject)).filter(Boolean))].join(' / ');
  const locs=[...new Set(details.map((d,i)=>confirmations[i]?fi83Location(confirmations[i],d):'').filter(x=>x&&x!==r.name))];
  const classes=r.category==='Bilik khas'?[...new Set(details.map(d=>d.className).filter(Boolean))].join(' / '):'';
  return {status,tone:tone(status),time:UI.timeLabel(r.from||details[0]?.from,r.to||details[0]?.to),summary:[subjects,names,classes,locs.length?'@ '+locs.join(' / '):''].filter(Boolean).join(' - ')||'—',details,confirmations};
 }
 function drawMonitor(){
  const q=$('live-search').value.trim().toLowerCase(),kind=$('live-kind').value,body=$('live-monitor-body');body.replaceChildren();
  const filtered=fi83MonitorRows(monitorRows).filter(r=>(!kind||r.category===kind)&&(!q||[r.name,r.status,...(r.teachers||[]).flatMap(t=>[t.name,t.shortName,t.subject,UI.subjectLabel(t.subject),t.role])].join(' ').toLowerCase().includes(q))).sort(UI.sortLocations);
  for(const r of filtered){const v=displayRow(r);
   body.append(UI.monitorCard({name:r.name,time:v.time,summary:v.summary,status:v.status,tone:v.tone},()=>detail(UI.locationName(r.name),[
    {title:UI.displayStatus(v.status),text:[r.category,v.time==='—'?null:v.time,r.location?'Lokasi dijadualkan: '+r.location:null,r.status==='Belum direkod'?'Status berdasarkan imbasan QR rasmi untuk blok semasa.':null].filter(Boolean).join(' · ')},
    ...v.details.map((d,i)=>({title:d.name+' · '+d.role,text:[d.className,UI.subjectLabel(d.subject),UI.timeLabel(d.from,d.to),(d.periods||[]).map(n=>'W'+String(n).replace(/^W/i,'')).join(', '),d.currentFrom&&d.currentTo?'Waktu semasa: '+UI.timeLabel(d.currentFrom,d.currentTo):null,v.confirmations[i]?'Lokasi direkod: '+fi83Location(v.confirmations[i],d):'Lokasi jadual: '+d.location,'Masa imbasan: '+(v.confirmations[i]?.time||'Belum diimbas di lokasi ini')].filter(Boolean).join(' · ')}))
   ])));
  }
  if(!filtered.length){const p=el('p',monitorRows.length?'Tiada lokasi sepadan.':snapshot?'Tiada lokasi tersedia.':'Tiada data untuk dipaparkan.','jejak-empty');body.append(p);}
 }
 function applyView(r,key){
  if(!Array.isArray(r.rows))return false;
  snapshot=r;monitorRows=r.rows;qrBadge(r.qrMissing);notice('');
  txt('live-monitor-time',String(r.date||'').split('-').reverse().join('/')+' · '+String(r.time||'').slice(0,5));
  if(renderKey!==key){drawMonitor();renderKey=key;}
  loading(!presenceLoaded);return true;
 }
 function validMirror(d,clock){
  if(!d||d.schemaVersion!==2||d.date!==clock.date||d.officialEnabled!==true||d.attendanceRecorded!==false)return false;
  const age=Date.now()-Number(d.capturedAtMs);
  return Number.isFinite(age)&&age>=-30000&&age<=600000;
 }
 function showMirror(){
  const c=localClock();if(!validMirror(mirror,c))return false;
  const v=mirror.timeline.find(x=>x.from<=c.time&&c.time<x.to);
  if(!v||!Array.isArray(v.rows))return false;
  return applyView({...v,date:c.date,time:c.stamp,calendar:mirror.calendar,version:mirror.version,qrMissing:mirror.qrMissing},'mirror:'+mirror.generatedAtMs+':'+v.from);
 }
 function scheduleFallback(ms=5000){
  if(fallbackTimer!==null)return;
  fallbackTimer=setTimeout(()=>{fallbackTimer=null;if(gate&&mode==='live'&&tab==='monitor'&&!document.hidden&&!showMirror())loadMonitor();},ms);
 }
 function startMonitor(){
  if(!gate||mode!=='live'||tab!=='monitor')return;
  const c=localClock();
  if(watchDate===c.date&&showMirror())return;
  if(watchDate!==c.date){
   stopMonitor();snapshot=null;monitorRows=[];notice('');lastFallback=0;loading(true);
   watchDate=c.date;send({type:'SEMAKMUR_JEJAK_MONITOR_SUBSCRIBE',date:c.date});
   setTimeout(()=>{if(gate&&tab==='monitor'&&mode==='live'&&watchDate===c.date&&!presenceLoaded){presenceLoaded=true;presence=null;if(snapshot){drawMonitor();loading(false);}}},12000);
  }
  if(!snapshot)loading(true);
  scheduleFallback(3500);
 }
 function acceptMirror(m){
  if(!gate||mode!=='live'||tab!=='monitor'||m.date!==watchDate)return;
  if(validMirror(m.data,localClock())){
   try{
    const timeline=JSON.parse(m.data.timelineJson);
    if(!Array.isArray(timeline)||!timeline.length||timeline.length>64||timeline[0].from!=='00:00'||timeline.at(-1).to!=='24:00'||timeline.some((v,i)=>!Array.isArray(v.rows)||v.rows.length>150||v.from>=v.to||(i&&timeline[i-1].to!==v.from)))throw Error('Invalid timeline');
    mirror={...m.data,timeline};clearTimeout(fallbackTimer);fallbackTimer=null;
    if(pending?.query.operation==='monitor'){monitorEpoch++;cancel();}
    if(showMirror())return;
   }catch(e){mirror=null;}
  }
  mirror=null;renderKey='';
  if(snapshot){monitorRows=monitorRows.map(r=>r.status==='Belum direkod'?{...r,status:'Perlu semakan'}:r);drawMonitor();}
  // Allow the worker a short grace period after relief changes; do not poll while healthy.
  if(m.reason==='RELIEF_CHANGED'&&snapshot){scheduleFallback(8000);return;}
  scheduleFallback(m.reason==='MIRROR_MISSING'||m.reason==='FIRESTORE_UNAVAILABLE'?300:3500);
 }
 async function loadMonitor(force=false){
  if(tab!=='monitor'||mode!=='live'||pending)return;
  if(!force&&showMirror())return;
  const epoch=++monitorEpoch;lastFallback=Date.now();$('live-monitor-refresh').disabled=true;
  if(!snapshot)loading(true);notice('');
  try{
   const r=await request({operation:'monitor'});
   if(epoch!==monitorEpoch||mode!=='live'||tab!=='monitor')return;
   if(!applyView(r,'fallback:'+Date.now())){snapshot=null;monitorRows=[];drawMonitor();notice('Data belum tersedia. Tekan Muat Semula.');}
  }catch(e){
   if(epoch===monitorEpoch&&mode==='live'&&tab==='monitor'){snapshot=null;monitorRows=[];drawMonitor();notice('Data belum tersedia. Tekan Muat Semula.');}
  }finally{
   $('live-monitor-refresh').disabled=false;
   if(epoch===monitorEpoch)loading(false);
  }
 }
 function drawQR(r){
  qrRows=r.items;qrBadge(r.missing);const old=selected;selected=new Set(qrRows.filter(x=>x.status==='SEDIA'&&old.has(x.id)).map(x=>x.id));
  txt('qr-class-count',r.classes+'/'+r.classTotal);txt('qr-room-count',r.rooms+'/'+r.roomTotal);txt('qr-missing-count',r.missing);
  const cls=qrRows.filter(x=>x.category==='Kelas'&&x.status==='BELUM DIJANA').length,room=qrRows.filter(x=>x.category==='Bilik khas'&&x.status==='BELUM DIJANA').length;
  txt('live-qr-message',r.missing?[cls?cls+' kelas baharu':null,room?room+' bilik khas baharu':null].filter(Boolean).join(' dan ')+' belum mempunyai kad QR. Jana kad baharu tanpa mengubah QR sedia ada.':r.disabled?r.disabled+' lokasi dinyahaktifkan. Tiada lokasi baharu menunggu QR.':'Semua lokasi aktif telah mempunyai kad QR.');
  $('live-qr-generate').disabled=!r.missing;$('live-qr-all').disabled=!r.active;
  const list=$('live-qr-list');list.replaceChildren();
  qrRows.forEach(x=>{const row=el('label',undefined,'live-item'),cb=el('input'),name=el('div');cb.type='checkbox';cb.checked=selected.has(x.id);cb.disabled=x.status!=='SEDIA';cb.setAttribute('aria-label','Pilih '+x.name);cb.onchange=()=>{if(cb.checked)selected.add(x.id);else selected.delete(x.id);$('live-qr-print').disabled=!selected.size||!!pending;};name.append(el('strong',x.name),el('small',x.category));row.append(cb,name,badge(x.status,x.status==='SEDIA'?'good':'partial'));list.append(row);});
  $('live-qr-print').disabled=!selected.size;
 }
 async function loadQR(op='qrStatus'){
  if(!admin||tab!=='qr'||mode!=='live'||pending)return;
  $('live-qr-refresh').disabled=true;$('live-qr-generate').disabled=true;$('live-qr-print').disabled=true;$('live-qr-all').disabled=true;
  if(!qrRows.length)loading(true);
  try{const r=await request(op==='qrGenerate'?{operation:op,confirm:true}:{operation:op});if(mode!=='live'||tab!=='qr')return;
   if(!Array.isArray(r.items)){qrRows=[];selected.clear();$('live-qr-list').replaceChildren();txt('live-qr-message',(r.message||'Semakan belum tersedia.')+' '+(r.code||''));return;}
   drawQR(r);if(op==='qrGenerate')txt('live-qr-message',r.added+' kad QR baharu berjaya dijana. Kad sedia ada tidak berubah.');
  }catch(e){if(mode==='live'&&tab==='qr')txt('live-qr-message','Semakan tidak berjaya. '+e.message+' Muat semula sebelum meneruskan.');}finally{$('live-qr-refresh').disabled=false;if(tab==='qr')loading(false);}
 }
 async function printQR(all){
  if(pending||!gate||!admin||tab!=='qr')return;
  const q={operation:'qrPrint'};if(!all){q.ids=[...selected];if(!q.ids.length)return;}
  $('live-qr-generate').disabled=true;$('live-qr-print').disabled=true;$('live-qr-all').disabled=true;$('live-qr-refresh').disabled=true;
  try{const r=await request(q);if(mode!=='live'||tab!=='qr')return;
   if(typeof r.html!=='string'||!r.html.startsWith('<!doctype html>'))throw Error(r.code||'Fail cetakan belum tersedia.');
   const url=URL.createObjectURL(new Blob([r.html],{type:'text/html;charset=utf-8'})),a=el('a');a.href=url;a.download='SeMAKMUR_Kad_QR_'+new Date().toISOString().slice(0,10)+'.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
   txt('live-qr-message','Fail kad QR disediakan. Buka fail HTML dan cetak A4 (skala 100%).');
  }catch(e){if(mode==='live'&&tab==='qr')txt('live-qr-message','Cetakan tidak berjaya. '+e.message);}
  finally{$('live-qr-refresh').disabled=false;if(tab==='qr'&&mode==='live'){$('live-qr-generate').disabled=!qrRows.some(x=>x.status==='BELUM DIJANA');$('live-qr-all').disabled=!qrRows.some(x=>x.status==='SEDIA');$('live-qr-print').disabled=!selected.size;}}
 }
 function startHistory(){
  if(!gate||!records||tab!=='history'||mode!=='live')return;
  const date=$('live-history-date').value;
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(date)||date>localClock().date)return;
  stopMonitor();historyDate=date;historyLoaded=false;history=[];drawHistory();
  send({type:'SEMAKMUR_JEJAK_HISTORY_REQUEST',date});
 }
 function drawHistory(){
  const list=$('live-history-list');list.replaceChildren();
  if(!historyLoaded){list.append(el('p','Memuatkan rekod…','muted'));return;}
  if(!history){list.append(el('p','Rekod belum tersedia. Pilih semula tarikh.','muted'));return;}
  if(!history.length){list.append(el('p','Belum ada imbasan rasmi pada tarikh ini.','muted'));return;}
  [...history].sort((a,b)=>b.time.localeCompare(a.time)).forEach(r=>{
   const row=el('div',undefined,'live-item'),d=el('div');d.append(el('strong',r.teacher+' · '+r.className),el('small',[r.time,r.location,UI.subjectLabel(r.subject),r.role,r.from+' – '+r.to].filter(Boolean).join(' · ')));
   row.append(d,badge('Direkod','good'));list.append(row);
  });
 }
 function acceptPresence(d){
  if(!gate||mode!=='live'||tab!=='monitor'||d.date!==watchDate)return;
  presenceLoaded=true;presence=null;
  if(d.reason==='READY'&&Array.isArray(d.data)){
   presence=new Map(d.data.filter(x=>x?.official===true&&x.date===watchDate&&/^[0-9a-f]{64}$/.test(x.key)&&typeof x.time==='string').map(x=>[x.key,x]));
  }
  if(snapshot){drawMonitor();loading(false);}
 }
 function showScan(r){txt('live-result-title',r.attendanceRecorded===true?(r.status==='SUDAH DIREKOD'?'Sudah direkod':'Imbasan berjaya'):r.status==='SIMPANAN BELUM DISAHKAN'?'Simpanan belum disahkan':'Imbasan tidak berjaya');txt('live-result-message',r.message||r.status);$('live-scan-confirmation').hidden=r.attendanceRecorded!==true;const d=$('live-result-detail');d.replaceChildren();
  [['Lokasi QR',r.location?.name],['Lokasi direkod',r.recordedLocation!==r.location?.name?r.recordedLocation:null],['Guru',r.teacher],['Masa imbasan',r.scanTime||r.time],['Takwim',r.calendar],['Kelas',r.block?.className],['Subjek',r.block?.subject],['Peranan',r.block?.role],['Blok PdPc',r.block?r.block.from+' – '+r.block.to:null],['Kod',r.code]].forEach(([k,v])=>{if(v){const x=el('div');x.append(el('small',k),el('strong',String(v)));d.append(x);}});d.hidden=!d.children.length;
 }
 async function scan(qr){if(!gate||mode!=='live'||tab!=='scan'||pending)return;
  if(!/^SMJ1\.[0-9A-F]{32}$/.test(qr)){showScan({status:'QR TIDAK SAH',message:'Gunakan kad lokasi sebenar V1.4.'});return;}
  $('live-camera-start').disabled=true;txt('live-result-title','QR dibaca');txt('live-result-message','Pengesahan rasmi sedang dibuat.');$('live-scan-confirmation').hidden=true;$('live-result-detail').replaceChildren();$('live-result-detail').hidden=true;
  const task={qr};activeScan=task;
  try{
   const verification=request({operation:'scan',qr});
   displayPreview({time:window.SeMAKMURJejakPreview?.clock().stamp||localClock().stamp});tryPreview();preloadPreview();
   const r=await verification;if(activeScan===task&&mode==='live'&&tab==='scan')showScan(r);
  }
  catch(e){if(activeScan===task&&mode==='live'&&tab==='scan')showScan({message:e.message});}finally{if(activeScan===task){activeScan=null;$('live-camera-start').disabled=false;}}
 }
 function startCamera(){if(!gate||mode!=='live'||tab!=='scan'||pending)return;preloadPreview();try{
  if(!camera)camera=window.SeMAKMURJejakCamera({video:$('live-video'),canvas:$('live-canvas'),mediaDevices:navigator.mediaDevices,decode:window.jsQR,secure:window.isSecureContext===true,onState:e=>{txt('live-camera-status',e.message);$('live-camera-preview').hidden=e.phase!=='scanning';$('live-camera-stop').hidden=!['requesting','scanning'].includes(e.phase);$('live-camera-start').disabled=['requesting','scanning'].includes(e.phase)||!!pending;},onResult:scan});camera.start();
 }catch(e){showScan({message:'Pustaka kamera belum tersedia.'});}}
 $('jejak-mode-switch').onclick=()=>{if(admin)setMode(mode==='live'?'dummy':'live');};
 document.querySelectorAll('[data-live-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.liveTab));
 $('live-search').oninput=drawMonitor;$('live-kind').onchange=drawMonitor;$('live-monitor-refresh').onclick=()=>{if(!showMirror())loadMonitor(true);};
 document.querySelectorAll('[data-live-kind]').forEach(b=>b.onclick=()=>{$('live-kind').value=b.dataset.liveKind;document.querySelectorAll('[data-live-kind]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));drawMonitor();});
 $('live-qr-refresh').onclick=()=>loadQR();$('live-qr-generate').onclick=()=>loadQR('qrGenerate');$('live-qr-print').onclick=()=>printQR(false);$('live-qr-all').onclick=()=>printQR(true);
 $('live-history-date').onchange=startHistory;
 $('live-camera-start').onclick=startCamera;$('live-camera-stop').onclick=stopCamera;
 if(embedded){window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==window.parent)return;const d=e.data;
  if(d?.type==='SEMAKMUR_JEJAK_UAT_ACCESS'){
   const was=gate,oldAdmin=admin,oldRecords=records;gate=d.allowed===true&&d.liveAvailable===true;admin=gate&&d.admin===true;records=gate&&(admin||d.records===true);
   document.documentElement.classList.toggle('jejak-parent-header',d.headerToggle===true);
   adminUI();
   if(gate&&!was){setMode('live',d.view);send({type:'SEMAKMUR_JEJAK_UI_READY'});}
   else if(gate&&((oldAdmin&&!admin)||(oldRecords&&!records))){history=[];qrRows=[];selected.clear();$('live-qr-list').replaceChildren();$('live-history-list').replaceChildren();setMode('live');}
   else if(!gate){stopCamera();cancel();stopMonitor();clearPreview();if($('jejak-detail-dialog').open)$('jejak-detail-dialog').close();mode='dummy';$('jejak-live-panel').hidden=true;$('jejak-dummy-stage').hidden=true;$('jejak-live-nav').hidden=true;$('jejak-dummy-nav').hidden=true;history=[];snapshot=null;monitorRows=[];qrRows=[];selected.clear();$('live-monitor-body').replaceChildren();$('live-qr-list').replaceChildren();$('live-history-list').replaceChildren();modeState();}
  }else if(d?.type==='SEMAKMUR_JEJAK_UI_MODE'&&gate&&admin)setMode(d.mode==='dummy'?'dummy':'live');
  else if(d?.type==='SEMAKMUR_JEJAK_UAT_VIEW'&&gate&&mode==='live')setTab(d.view==='scan'?'scan':'monitor');
  else if(d?.type==='SEMAKMUR_JEJAK_SUSPEND_CAMERA'){stopCamera();window.fiJejakDummySuspend?.();if(pending?.query.operation==='scan')cancel();}
  else if(d?.type==='SEMAKMUR_JEJAK_PREVIEW'&&gate&&mode==='live'&&tab==='scan'&&d.nonce===previewNonce){scanPreview=window.SeMAKMURJejakPreview?.valid(d.data)?d.data:null;tryPreview();}
  else if(d?.type==='SEMAKMUR_JEJAK_MONITOR_SNAPSHOT')acceptMirror(d);
  else if(d?.type==='SEMAKMUR_JEJAK_PRESENCE_SNAPSHOT')acceptPresence(d);
  else if(d?.type==='SEMAKMUR_JEJAK_HISTORY'&&gate&&records&&mode==='live'&&tab==='history'&&d.date===historyDate){historyLoaded=true;history=d.reason==='READY'&&Array.isArray(d.records)?d.records.filter(r=>r.official===true&&r.date===historyDate&&typeof r.time==='string'):null;drawHistory();}
  else if(d?.type==='SEMAKMUR_JEJAK_LIVE_RESULT'&&gate&&mode==='live'&&pending&&d.nonce===pending.nonce){const p=pending;pending=null;clearTimeout(p.timer);const r=d.result;if(!r||r.build!=='JEJAK-V1.7-OFFICIAL'||r.officialEnabled!==true||typeof r.attendanceRecorded!=='boolean'){p.reject(Error(r?.message||'Respons LIVE tidak sah.'));return;}p.resolve(r);}
 });send({type:'SEMAKMUR_JEJAK_UAT_REQUEST'});}
 else txt('jejak-header-mode','Simulasi · Ujian');
 clockTimer=setInterval(()=>{
  if(!gate||mode!=='live'||document.hidden||tab!=='monitor')return;
  if(watchDate!==localClock().date){startMonitor();return;}
  if(!showMirror()){
   if(mirror&&!validMirror(mirror,localClock())){mirror=null;renderKey='';monitorRows=monitorRows.map(r=>r.status==='Belum direkod'?{...r,status:'Perlu semakan'}:r);drawMonitor();}
   else if(!mirror&&snapshot)drawMonitor();
   if(!pending&&Date.now()-lastFallback>60000)scheduleFallback(0);
  }
 },5000);
 mobile.addEventListener?.('change',()=>{adminUI();if(!admin&&!mobile.matches&&tab==='scan')setTab('monitor');});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCamera();cancel();stopMonitor();}else if(gate&&mode==='live'){if(tab==='monitor')startMonitor();else if(tab==='history')startHistory();}});
 window.addEventListener('pagehide',()=>{stopCamera();cancel();stopMonitor();clearInterval(clockTimer);});
})();
