/*! Smart e-Jejak V1.1 UAT: camera lifecycle. QR decoding uses local jsQR 1.4.0 (Apache-2.0). */
(function(root,factory){const create=factory();if(typeof module==='object'&&module.exports)module.exports=create;else root.SeMAKMURJejakCamera=create;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const stopTracks=stream=>{try{stream?.getTracks().forEach(t=>t.stop());}catch(_e){}};
const errors=e=>({
 NotAllowedError:'Akses kamera tidak dibenarkan. Benarkan Kamera pada tetapan laman/telefon, kemudian cuba lagi.',
 PermissionDeniedError:'Akses kamera tidak dibenarkan. Semak kebenaran kamera.',
 NotFoundError:'Tiada kamera yang tersedia pada peranti ini.',
 NotReadableError:'Kamera sedang digunakan oleh aplikasi lain. Tutup aplikasi tersebut dan cuba semula.',
 OverconstrainedError:'Tetapan kamera tidak disokong. Cuba semula.',
 SecurityError:'Kamera tidak dibenarkan pada konteks ini. Gunakan HTTPS.',
 AbortError:'Kamera dihentikan oleh peranti. Cuba semula.'
})[e?.name]||'Kamera tidak dapat dimulakan. Semak akses peranti dan cuba semula.';
return function create({video,canvas,mediaDevices,decode,onState=()=>{},onResult=()=>{},setTimer=setTimeout,clearTimer=clearTimeout,secure=true,interval=125,timeout=90000}){
 let generation=0,stream=null,timer=null,deadline=null,status='idle';
 const publish=(phase,message)=>{status=phase;onState({phase,message});};
 const clear=()=>{if(timer!==null)clearTimer(timer);if(deadline!==null)clearTimer(deadline);timer=deadline=null;};
 function stop(message='Kamera dihentikan.',phase='idle'){
  generation++;clear();stopTracks(stream);stream=null;
  try{video.pause();video.srcObject=null;}catch(_e){}
  publish(phase,message);
 }
 function fail(e){stop(errors(e),'error');}
 function schedule(curr){timer=setTimer(()=>{timer=null;tick(curr);},interval);}
 function tick(curr){
  if(curr!==generation||status!=='scanning')return;
  try{
   const w=video.videoWidth,h=video.videoHeight;
   if(video.readyState>=2&&w>0&&h>0){
    // Full frame, bounded resolution; no image or camera data leaves the device.
    const scale=Math.min(1,720/Math.max(w,h)),cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
    if(canvas.width!==cw)canvas.width=cw;if(canvas.height!==ch)canvas.height=ch;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
    ctx.drawImage(video,0,0,cw,ch);
    const image=ctx.getImageData(0,0,cw,ch);
    const result=decode(image.data,cw,ch,{inversionAttempts:'attemptBoth'});
    if(result&&typeof result.data==='string'&&result.data.length){
     const payload=result.data;
     stop('Kod QR dikesan. Kamera dihentikan.','detected');
     onResult(payload);
     return;
    }
   }
  }catch(_e){stop('Pengimbas tidak dapat membaca imej kamera. Cuba semula.','error');return;}
  schedule(curr);
 }
 async function start(){
  if(status==='requesting'||status==='scanning')return false;
  if(!secure){stop('Kamera memerlukan laman HTTPS (atau localhost). Buka PWA melalui alamat HTTPS.','error');return false;}
  if(!mediaDevices||typeof mediaDevices.getUserMedia!=='function'){stop('Browser ini tidak menyediakan akses kamera. Gunakan Safari/Chrome terkini.','error');return false;}
  if(typeof decode!=='function'){stop('Pustaka pengimbas QR tidak dapat dimuatkan. Muat semula halaman dan cuba semula.','error');return false;}
  stop('', 'idle');const curr=generation;
  publish('requesting','Menunggu kebenaran kamera…');
  deadline=setTimer(()=>{if(curr===generation)stop('Masa imbasan tamat. Tekan Buka kamera untuk cuba lagi.','error');},timeout);
  let acquired;
  try{
   const constraints={audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}};
   acquired=await mediaDevices.getUserMedia(constraints);
   if(curr!==generation){stopTracks(acquired);return false;}
   stream=acquired;video.srcObject=stream;video.muted=true;video.playsInline=true;
   stream.getVideoTracks?.().forEach(t=>{t.addEventListener?.('ended',()=>{if(curr===generation)stop('Kamera terputus. Buka kamera semula.','error');},{once:true});});
   await video.play();
   if(curr!==generation)return false;
   publish('scanning','Halakan kamera ke QR kelas atau bilik khas. Imbasan dihantar secara automatik.');
   schedule(curr);return true;
  }catch(e){if(curr!==generation){stopTracks(acquired);return false;}fail(e);return false;}
 }
 return {start,stop,get phase(){return status;}};
};
});

// BB0082: read-only, in-memory preview. A local hash match is NOT proof of attendance.
// Only current server-produced projection is accepted, never persist token or preview.
;(function(root){
 'use strict';
 function clock(){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return {date:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute,stamp:p.hour+':'+p.minute+':'+p.second};}
 function valid(m,c=clock()){
  const age=Date.now()-Number(m?.capturedAtMs);
  return m?.schemaVersion===2&&m.date===c.date&&m.officialEnabled===true&&m.attendanceRecorded===false&&Number.isFinite(age)&&age>=-30000&&age<=600000&&m.previewIndex&&typeof m.previewIndex==='object'&&!Array.isArray(m.previewIndex)&&typeof m.timelineJson==='string';
 }
 async function resolve(qr,m,c=clock()){
  if(!valid(m,c)||!/^SMJ1[.][0-9A-F]{32}$/.test(qr)||!root.crypto?.subtle)return null;
  try{
   const bytes=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode('SMJ-PREVIEW-BB0082|'+c.date+'|'+qr));
   const key=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
   if(!valid(m)||!Object.prototype.hasOwnProperty.call(m.previewIndex,key))return null;
   const id=m.previewIndex[key],timeline=JSON.parse(m.timelineJson);
   if(!Array.isArray(timeline)||timeline.length>64)return null;
   const v=timeline.find(t=>t.from<=c.time&&c.time<t.to);
   const row=Array.isArray(v?.rows)?v.rows.find(x=>x.id===id):null;
   if(!row||typeof row.name!=='string')return null;
   const norm=x=>String(x||'').trim().toUpperCase().replace(/\s+/g,' ');
   const own=norm(m.previewTeacherName);
   // The own current class comes from CLASS rows, not the scanned room's other lessons.
   const candidates=own?v.rows.filter(x=>x.category==='Kelas'&&x.status==='Belum direkod').flatMap(x=>(x.details||[]).filter(d=>norm(d.name)===own&&d.currentFrom<=c.time&&c.time<d.currentTo).map(d=>({...d,classId:x.id}))):[];
   const match=candidates.length===1?candidates[0]:null;
   const eligible=match&&(row.category==='Bilik khas'||row.id===match.classId);
   return {location:row.name,className:eligible?match.className:'',subject:eligible?match.subject:'',from:eligible?match.from:'',to:eligible?match.to:'',time:c.stamp};
  }catch(e){return null;}
 }
 root.SeMAKMURJejakPreview={clock,valid,resolve};
})(typeof globalThis==='object'?globalThis:this);
