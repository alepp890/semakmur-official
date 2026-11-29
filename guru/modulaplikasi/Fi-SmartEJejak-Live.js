/* V1.5B — LIVE default, admin-only read-only monitor and explicit QR registry provisioning. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),embedded=window.parent!==window,send=(v)=>window.parent.postMessage(v,location.origin);
 let gate=false,mode='dummy',tab='monitor',camera=null,pending=null,clockTimer=null,monitorRows=[],qrRows=[],selected=new Set(),history=[];
 const txt=(id,v)=>{$(id).textContent=String(v??'');};
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const tone=s=>['Rehat','Tiada kelas','Perhimpunan'].includes(s)?'idle':s==='Belum direkod'?'partial':s==='SEDIA'?'good':'danger';
 const badge=(s,t=tone(s))=>el('span',s,'pill '+t);
 function detail(title,items){
  txt('jejak-detail-title',title);const dest=$('jejak-detail-body');dest.replaceChildren();
  items.forEach(x=>{const box=el('div',undefined,'live-item'),d=el('div');d.append(el('strong',x.title||''),el('small',x.text||''));box.append(d);dest.append(box);});
  const dlg=$('jejak-detail-dialog');if(!dlg.open)dlg.showModal();
 }
 function stopCamera(){if(camera&&['requesting','scanning'].includes(camera.phase))camera.stop();}
 function cancel(){if(!pending)return;const old=pending;pending=null;clearTimeout(old.timer);if(embedded)send({type:'SEMAKMUR_JEJAK_LIVE_CANCEL',nonce:old.nonce});old.reject(Error('Semakan dibatalkan.'));}
 function request(query){return new Promise((resolve,reject)=>{
  if(!gate||mode!=='live'||!embedded){reject(Error('Akses LIVE belum tersedia.'));return;}
  if(pending){reject(Error('Semakan sedang berlangsung.'));return;}
  const nonce='live-'+crypto.randomUUID();
  const timer=setTimeout(()=>{if(pending?.nonce===nonce){cancel();}},50000);
  pending={nonce,query,resolve,reject,timer};send({type:'SEMAKMUR_JEJAK_LIVE_CHECK',nonce,query});
 });}
 function setTab(next){
  if(!gate||mode!=='live')return;
  if(next!==tab){stopCamera();cancel();}
  tab=next;
  document.querySelectorAll('[data-live-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.liveTab===tab)));
  for(const k of ['monitor','history','qr','scan'])$('live-tab-'+k).hidden=tab!==k;
  if(tab==='monitor')loadMonitor();if(tab==='qr')loadQR();if(tab==='history'){send({type:'SEMAKMUR_JEJAK_HISTORY_REQUEST'});drawHistory();}
 }
 function setMode(next){
  if(next==='live'&&!gate)return;
  stopCamera();cancel();window.fiJejakDummySuspend?.();if($('jejak-detail-dialog').open)$('jejak-detail-dialog').close();mode=next;
  $('jejak-dummy-stage').hidden=mode==='live';$('jejak-live-panel').hidden=mode!=='live';
  $('jejak-mode-switch').setAttribute('aria-checked',String(mode==='dummy'));txt('jejak-header-mode',mode==='dummy'?'SIMULASI PENTADBIR':'LIVE · UJIAN');
  $('jejak-mode-switch').setAttribute('aria-label',mode==='dummy'?'Matikan simulasi pentadbir':'Hidupkan Mod Ujian Pentadbir');
  if(mode==='live')setTab('monitor');
 }
 function qrBadge(n){document.querySelector('[data-live-tab=qr]').textContent=Number.isInteger(n)&&n>0?'Kad QR · '+n+' baharu':'Kad QR';}
 function drawMonitor(){
  const q=$('live-search').value.trim().toLowerCase(),kind=$('live-kind').value,body=$('live-monitor-body');body.replaceChildren();
  const filtered=monitorRows.filter(r=>(!kind||r.category===kind)&&(!q||[r.name,r.status,...r.teachers.flatMap(t=>[t.name,t.subject,t.role])].join(' ').toLowerCase().includes(q)));
  for(const r of filtered){const tr=el('tr'),c1=el('td'),c2=el('td'),c3=el('td'),b=el('button',r.name);b.type='button';b.onclick=()=>detail(r.name,[{title:r.status,text:r.location?'Lokasi dijadualkan: '+r.location:r.category},...r.details.map(d=>({title:d.name+' · '+d.role,text:[d.className,d.subject,d.from+' – '+d.to,d.periods.map(n=>'W'+n).join(', '),d.location].join(' · ')}))]);tr.style.cursor='pointer';tr.onclick=e=>{if(e.target!==b)b.click()};c1.append(b);c2.append(badge(r.status));if(r.teachers.length)r.teachers.forEach(t=>{const p=el('span',t.name,'compact-teacher');p.append(el('small',t.role+' · '+t.subject));c3.append(p)});else c3.textContent='—';tr.append(c1,c2,c3);body.append(tr);}
  if(!filtered.length){const tr=el('tr'),td=el('td',monitorRows.length?'Tiada lokasi sepadan.':'Tiada data tersedia.');td.colSpan=3;tr.append(td);body.append(tr);}
 }
 async function loadMonitor(){
  if(tab!=='monitor'||mode!=='live'||pending)return;
  $('live-monitor-refresh').disabled=true;txt('live-monitor-error','Menyemak jadual dan agihan semasa…');
  try{const r=await request({operation:'monitor'});if(mode!=='live'||tab!=='monitor')return;
   if(!Array.isArray(r.rows)){monitorRows=[];drawMonitor();txt('live-monitor-time','Snapshot tidak tersedia');txt('live-monitor-error',r.message||r.code||'Semakan belum tersedia.');return;}
   monitorRows=r.rows;qrBadge(r.qrMissing);txt('live-monitor-time',r.date+' · '+r.time+' · '+r.calendar);txt('live-monitor-error',r.status==='SEDIA'?'Data jadual LIVE · Baca sahaja':r.status);drawMonitor();
  }catch(e){if(mode==='live'&&tab==='monitor'){txt('live-monitor-error','Semakan tidak berjaya. '+e.message+' Paparan lama, jika ada, bukan data semasa.');}}finally{$('live-monitor-refresh').disabled=false;}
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
  if(tab!=='qr'||mode!=='live'||pending)return;
  $('live-qr-refresh').disabled=true;$('live-qr-generate').disabled=true;$('live-qr-print').disabled=true;$('live-qr-all').disabled=true;
  txt('live-qr-message',op==='qrGenerate'?'Menjana QR lokasi baharu…':'Menyemak Master_Kelas_Bilik…');
  try{const r=await request(op==='qrGenerate'?{operation:op,confirm:true}:{operation:op});if(mode!=='live'||tab!=='qr')return;
   if(!Array.isArray(r.items)){qrRows=[];selected.clear();$('live-qr-list').replaceChildren();txt('live-qr-message',(r.message||'Semakan belum tersedia.')+' '+(r.code||''));return;}
   drawQR(r);if(op==='qrGenerate')txt('live-qr-message',r.added+' kad QR baharu berjaya dijana. Kad sedia ada tidak berubah.');
  }catch(e){if(mode==='live'&&tab==='qr')txt('live-qr-message','Semakan tidak berjaya. '+e.message+' Muat semula sebelum meneruskan.');}finally{$('live-qr-refresh').disabled=false;}
 }
 async function printQR(all){
  if(pending||!gate||tab!=='qr')return;
  const q={operation:'qrPrint'};if(!all){q.ids=[...selected];if(!q.ids.length)return;}
  $('live-qr-generate').disabled=true;$('live-qr-print').disabled=true;$('live-qr-all').disabled=true;$('live-qr-refresh').disabled=true;txt('live-qr-message','Menyediakan fail cetakan…');
  try{const r=await request(q);if(mode!=='live'||tab!=='qr')return;
   if(typeof r.html!=='string'||!r.html.startsWith('<!doctype html>'))throw Error(r.code||'Fail cetakan belum tersedia.');
   const url=URL.createObjectURL(new Blob([r.html],{type:'text/html;charset=utf-8'})),a=el('a');a.href=url;a.download='SeMAKMUR_Kad_QR_'+new Date().toISOString().slice(0,10)+'.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
   txt('live-qr-message','Fail kad QR disediakan. Buka fail HTML dan cetak A4 (skala 100%).');
  }catch(e){if(mode==='live'&&tab==='qr')txt('live-qr-message','Cetakan tidak berjaya. '+e.message);}
  finally{$('live-qr-refresh').disabled=false;if(tab==='qr'&&mode==='live'){$('live-qr-generate').disabled=!qrRows.some(x=>x.status==='BELUM DIJANA');$('live-qr-all').disabled=!qrRows.some(x=>x.status==='SEDIA');$('live-qr-print').disabled=!selected.size;}}
 }
 function drawHistory(){const list=$('live-history-list');list.replaceChildren();if(!history.length){list.append(el('p','Belum ada imbasan LIVE dalam sesi ini.','muted'));return;}history.forEach(r=>{const row=el('div',undefined,'live-item'),d=el('div');d.append(el('strong',r.location||'Lokasi'),el('small',[r.teacher,r.date,r.time,r.block?r.block.from+' – '+r.block.to:''].filter(Boolean).join(' · ')));row.append(d,badge(r.status,r.status==='PADAN UNTUK UJIAN'?'good':'idle'));list.append(row);});}
 function showScan(r){txt('live-result-title',r.matched?'Padan untuk ujian':r.qrValid?'QR sah · '+r.status:'Semakan tidak lengkap');txt('live-result-message',r.message||r.status);const d=$('live-result-detail');d.replaceChildren();
  [['Lokasi',r.location?.name],['Guru',r.teacher],['Masa pelayan',r.time],['Takwim',r.calendar],['Kelas',r.block?.className],['Subjek',r.block?.subject],['Peranan',r.block?.role],['Blok PdPc',r.block?r.block.from+' – '+r.block.to:null],['Kod',r.code]].forEach(([k,v])=>{if(v){const x=el('div');x.append(el('small',k),el('strong',String(v)));d.append(x);}});d.hidden=!d.children.length;
 }
 async function scan(qr){if(!gate||mode!=='live'||tab!=='scan'||pending)return;
  if(!/^SMJ1\.[0-9A-F]{32}$/.test(qr)){showScan({status:'QR TIDAK SAH',message:'Gunakan kad lokasi sebenar V1.4.'});return;}
  $('live-camera-start').disabled=true;txt('live-result-title','Menyemak LIVE…');txt('live-result-message','Pengesahan QR dan jadual…');$('live-result-detail').hidden=true;
  try{const r=await request({operation:'scan',qr});if(mode==='live'&&tab==='scan')showScan(r);}
  catch(e){if(mode==='live'&&tab==='scan')showScan({message:e.message});}finally{$('live-camera-start').disabled=false;}
 }
 function startCamera(){if(!gate||mode!=='live'||tab!=='scan'||pending)return;try{
  if(!camera)camera=window.SeMAKMURJejakCamera({video:$('live-video'),canvas:$('live-canvas'),mediaDevices:navigator.mediaDevices,decode:window.jsQR,secure:window.isSecureContext===true,onState:e=>{txt('live-camera-status',e.message);$('live-camera-preview').hidden=e.phase!=='scanning';$('live-camera-stop').hidden=!['requesting','scanning'].includes(e.phase);$('live-camera-start').disabled=['requesting','scanning'].includes(e.phase)||!!pending;},onResult:scan});camera.start();
 }catch(e){showScan({message:'Pustaka kamera belum tersedia.'});}}
 $('jejak-mode-switch').onclick=()=>setMode(mode==='live'?'dummy':'live');
 document.querySelectorAll('[data-live-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.liveTab));
 $('live-search').oninput=drawMonitor;$('live-kind').onchange=drawMonitor;$('live-monitor-refresh').onclick=loadMonitor;
 $('live-qr-refresh').onclick=()=>loadQR();$('live-qr-generate').onclick=()=>loadQR('qrGenerate');$('live-qr-print').onclick=()=>printQR(false);$('live-qr-all').onclick=()=>printQR(true);
 $('live-camera-start').onclick=startCamera;$('live-camera-stop').onclick=stopCamera;
 if(embedded){window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==window.parent)return;const d=e.data;
  if(d?.type==='SEMAKMUR_JEJAK_UAT_ACCESS'){
   const was=gate;gate=d.allowed===true&&d.liveAvailable===true;$('jejak-mode-switch').hidden=!gate;
   if(gate&&!was)setMode('live');else if(!gate){stopCamera();cancel();if($('jejak-detail-dialog').open)$('jejak-detail-dialog').close();mode='dummy';txt('jejak-header-mode','SIMULASI PENTADBIR');$('jejak-live-panel').hidden=true;$('jejak-dummy-stage').hidden=false;history=[];monitorRows=[];qrRows=[];selected.clear();$('live-monitor-body').replaceChildren();$('live-qr-list').replaceChildren();$('live-history-list').replaceChildren();}
  }else if(d?.type==='SEMAKMUR_JEJAK_SUSPEND_CAMERA'){stopCamera();window.fiJejakDummySuspend?.();if(pending?.query.operation==='scan')cancel();}
  else if(d?.type==='SEMAKMUR_JEJAK_HISTORY'&&gate&&Array.isArray(d.records)){history=d.records;drawHistory();}
  else if(d?.type==='SEMAKMUR_JEJAK_LIVE_RESULT'&&gate&&mode==='live'&&pending&&d.nonce===pending.nonce){const p=pending;pending=null;clearTimeout(p.timer);const r=d.result;if(!r||r.officialEnabled!==false||r.attendanceRecorded!==false){p.reject(Error('Respons LIVE tidak sah.'));return;}p.resolve(r);}
 });send({type:'SEMAKMUR_JEJAK_UAT_REQUEST'});}
 else txt('jejak-header-mode','SIMULASI PENTADBIR');
 clockTimer=setInterval(()=>{if(gate&&mode==='live'&&!document.hidden&&!pending){if(tab==='monitor')loadMonitor();else if(tab==='qr')loadQR();}},90000);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCamera();cancel();}else if(gate&&mode==='live'){if(tab==='monitor')loadMonitor();else if(tab==='qr')loadQR();}});
 window.addEventListener('pagehide',()=>{stopCamera();cancel();clearInterval(clockTimer);});
})();
