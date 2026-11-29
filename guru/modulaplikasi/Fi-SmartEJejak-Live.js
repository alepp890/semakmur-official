/* Smart e-Jejak V1.5 — isolated read-only LIVE UAT.
 * No Firebase token, simulated teacher, browser clock, or QR token persistence.
 * Parent Dashboard authenticates the existing Fi-Sync request.
 */
(()=>{'use strict';
 const $=id=>document.getElementById(id),embedded=window.parent!==window;
 let gate=false,mode='dummy',camera=null,pending=null,deadline=null;
 const safeText=(id,v)=>{$(id).textContent=String(v??'');};
 function resetResult(title='Menunggu imbasan',message='Imbas kad rasmi untuk menyemak lokasi, identiti dan jadual.'){
  safeText('live-result-title',title);$('live-result-title').className='';safeText('live-result-message',message);$('live-result-detail').replaceChildren();$('live-result-detail').hidden=true;
 }
 function cancelPending(){
  if(pending&&embedded)window.parent.postMessage({type:'SEMAKMUR_JEJAK_LIVE_CANCEL',nonce:pending},location.origin);
  pending=null;clearTimeout(deadline);deadline=null;if($('live-camera-start'))$('live-camera-start').disabled=false;
 }
 function stopCamera(){if(camera&&['requesting','scanning'].includes(camera.phase))camera.stop();}
 function setMode(next){
  if(next==='live'&&!gate)return;stopCamera();cancelPending();window.fiJejakDummySuspend?.();mode=next;
  $('jejak-dummy-stage').hidden=mode==='live';$('jejak-live-panel').hidden=mode!=='live';
  for(const [id,on] of [['jejak-mode-dummy',mode==='dummy'],['jejak-mode-live',mode==='live']]){$(id).className='btn '+(on?'btn-primary':'outline');$(id).setAttribute('aria-pressed',String(on));}
  resetResult();
 }
 function showResult(r){
  const matched=r?.matched===true,valid=r?.qrValid===true;
  const title=matched?'Padan untuk ujian':valid?'QR sah · '+(r.status||'Semak jadual'):'Semakan tidak lengkap';
  safeText('live-result-title',title);$('live-result-title').className=matched?'live-good':valid?'live-warn':'live-bad';
  safeText('live-result-message',r?.message||'Tiada respons yang sah.');
  const values=[['Lokasi QR',r?.location?.name],['Kategori',r?.location?.category],['Guru',r?.teacher],['Tarikh pelayan',r?.date],['Masa pelayan',r?.time],['Takwim',r?.calendar],['Lokasi dijadualkan',r?.expectedLocation],
   ['Kelas',r?.block?.className||r?.expectedClass],['Subjek',r?.block?.subject],['Peranan',r?.block?.role],['Blok PdPc',r?.block?String(r.block.from)+' – '+String(r.block.to):null],['Waktu PdPc semasa',r?.block?String(r.block.currentFrom)+' – '+String(r.block.currentTo):null],['Slot',r?.block?.periods?.map(n=>'W'+n).join(', ')],['Kod semakan',r?.code]];
  const detail=$('live-result-detail');detail.replaceChildren();
  for(const [label,v] of values)if(v){const box=document.createElement('div'),small=document.createElement('small'),strong=document.createElement('strong');small.textContent=label;strong.textContent=String(v);box.append(small,strong);detail.append(box);}
  detail.hidden=!detail.childNodes.length;
 }
 function handleQR(payload){
  if(!gate||mode!=='live'||pending)return;
  if(!/^SMJ1\.[0-9A-F]{32}$/.test(payload)){showResult({status:'QR TIDAK SAH',message:'Ini bukan format QR rasmi Smart e-Jejak. Gunakan kad yang dijana V1.4.'});return;}
  pending='live-'+crypto.randomUUID();$('live-camera-start').disabled=true;resetResult('Menyemak LIVE…','Mengesahkan QR, akaun guru dan jadual melalui Fi-Sync. Sila tunggu.');
  window.parent.postMessage({type:'SEMAKMUR_JEJAK_LIVE_CHECK',nonce:pending,qr:payload},location.origin);
  deadline=setTimeout(()=>{cancelPending();showResult({status:'PERLU SEMAKAN',message:'Tiada respons pelayan. Tiada rekod rasmi ditulis. Cuba semula.'});},50000);
 }
 function initCamera(){
  if(camera)return;
  camera=window.SeMAKMURJejakCamera({video:$('live-video'),canvas:$('live-canvas'),mediaDevices:navigator.mediaDevices,decode:window.jsQR,secure:window.isSecureContext===true,onState:e=>{
   safeText('live-camera-status',e.message);const running=['requesting','scanning'].includes(e.phase);$('live-camera-preview').hidden=e.phase!=='scanning';$('live-camera-stop').hidden=!running;$('live-camera-start').disabled=running||!!pending;
  },onResult:handleQR});
 }
 $('jejak-mode-dummy').onclick=()=>setMode('dummy');$('jejak-mode-live').onclick=()=>setMode('live');
 $('live-camera-start').onclick=()=>{if(!gate||mode!=='live'||pending)return;try{initCamera();camera.start();}catch(e){showResult({message:'Pustaka kamera belum tersedia.'});}};
 $('live-camera-stop').onclick=stopCamera;
 if(embedded){
  window.addEventListener('message',e=>{
   if(e.origin!==location.origin||e.source!==window.parent)return;
   const d=e.data;
   if(d?.type==='SEMAKMUR_JEJAK_UAT_ACCESS'){
    gate=d.allowed===true&&d.liveAvailable===true;$('jejak-mode-switch').hidden=!gate;if(!gate)setMode('dummy');
   }else if(d?.type==='SEMAKMUR_JEJAK_LIVE_RESULT'&&gate&&mode==='live'&&pending&&d.nonce===pending){
    pending=null;clearTimeout(deadline);$('live-camera-start').disabled=false;
    const r=d.result;if(!r||r.officialEnabled!==false||r.attendanceRecorded!==false){showResult({message:'Respons LIVE tidak sah.'});return;}showResult(r);
   }
  });
  window.parent.postMessage({type:'SEMAKMUR_JEJAK_UAT_REQUEST'},location.origin);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCamera();if(pending){cancelPending();resetResult();}}});window.addEventListener('pagehide',()=>{stopCamera();cancelPending();});
})();
