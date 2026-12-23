/* BB0106-R1 — current-day scoped attendance through verified server API.
 * Authoritative attendance record and audit retained; no direct client mutation. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import { getFirestore, doc, onSnapshot, getDoc, getDocFromServer } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';
const $ = id => document.getElementById(id);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const str = s => String(s??'').trim();
const sim123Page=new URLSearchParams(location.search).get('sim123')==='1';
const sim123Context=()=>sim123Page?window.parent.FiSimulation123?.context():null;
const dateMY = () => {
 if(sim123Page)return sim123Context()?.date||'';
  const p = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const x = Object.fromEntries(p.filter(z=>z.type!=='literal').map(z=>[z.type,z.value]));
  return `${x.year}-${x.month}-${x.day}`;
};
const dateValid = s => /^\d{4}-\d{2}-\d{2}$/.test(str(s));
let fbApp,auth,db,user=null,teacher=null,index=null,selected=null,roster=null,record=null;
let stopIndex=null,stopRoster=null,stopRecord=null;
let rosterReady=false,recordReady=false,loadSeq=0,statusSeq=0,saving=false,ack=false,dirty=false,absent=new Set();
let combinedClass=null,combinedUntil=0;
let r4Draft=null,r4DraftTimer=null;
function r4DraftClear(){clearTimeout(r4DraftTimer);r4DraftTimer=null;r4Draft=null;}
let r124LiveView=false,r124ViewAt=0;
function r124StopView(){r124LiveView=false;r124ViewAt=0;if(stopRoster){stopRoster();stopRoster=null;}}
function r124WatchView(date,id,seq,epoch){
 r124StopView();if(sim123Page||!fastSelected||!fastIds.has(id)||performance.now()>=fastDeadline)return;
 const current=()=>seq===loadSeq&&epoch===attEpoch&&selected?.docId===id&&date===dateValue()&&fastSelected&&performance.now()<fastDeadline;
 stopRoster=onSnapshot(doc(db,'semakmur_att_r4_view',date+'__'+id),{includeMetadataChanges:true},snap=>{
  if(!current())return;
  if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){r124LiveView=false;return;}
  const v=snap.exists()&&globalThis.FiOperationalReadCore?.view(snap.data(),date,id,selected.idKelas);
  if(!v){fastExpire();return;}if(saving){r124LiveView=false;return;}r124LiveView=true;r124ViewAt=performance.now();
  const changed=roster?.revision!==v.roster.revision||(record?.version||0)!==(v.record?.version||0);
  if(!changed)return;if(dirty){fastExpire();return;}
  roster=v.roster;record=v.record;rosterReady=recordReady=true;ack=false;absent=new Set(record?.absentIds||[]);
  cache.set('status:'+date+':'+id,record?{state:'done',present:record.present,total:record.total}:{state:'missing'});ready();
 },()=>{if(current())fastExpire();});
}
let attEpoch=0,fastIds=new Set(),fastDeadline=0,fastTimer=null,fastSelected=false;
function fastClear(){r124StopView();r4DraftClear();combinedClass=null;combinedUntil=0;clearTimeout(fastTimer);fastTimer=null;fastIds.clear();fastDeadline=0;fastSelected=false;}
function fastExpire(){r124StopView();fastIds.clear();fastDeadline=0;if(!fastSelected)return;if(saving){fastTimer=setTimeout(fastExpire,1000);return;}fastSelected=false;const keep=dirty&&selected&&rosterReady&&recordReady&&roster?.revision;r4DraftClear();if(keep){r4Draft={epoch:attEpoch,date:dateValue(),id:selected.docId,revision:roster.revision,version:record?.version||0,ids:[...absent],until:performance.now()+90000};r4DraftTimer=setTimeout(r4DraftClear,90000);}++loadSeq;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();render();message(keep?'Akses tamat. Pilih kelas yang sama untuk sambung draf dalam 90 saat; data akan disahkan semula.':'Tempoh akses tamat. Pilih kelas semula untuk pembaharuan.',true);}
let r7AttAttempt=null;
async function r7AttContinue(){
 if(!fastSelected||!dirty||saving||!selected||!rosterReady||!recordReady||document.hidden||!user||!fastDeadline||performance.now()>=fastDeadline||fastDeadline-performance.now()>35000)return false;
 const seq=loadSeq,epoch=attEpoch,date=dateValue(),id=selected.docId,uid=user.uid,revision=roster.revision,version=record?.version||0,source=JSON.stringify(roster.murid.map(m=>[m.idMurid,m.namaMurid]).sort((a,b)=>a[0].localeCompare(b[0]))),oldAbsent=JSON.stringify([...(record?.absentIds||[])].sort()),key=epoch+'|'+seq;
 if(r7AttAttempt===key)return false;r7AttAttempt=key;const start=performance.now();let outcome='HOLD';
 try{const r=await attApi('attRead',{date,classDocId:id,fastR4:false});
  const current=()=>epoch===attEpoch&&uid===user?.uid&&date===dateValue()&&date===dateMY()&&selected?.docId===id&&!saving&&!document.hidden;
  if(!current()||loadSeq!==seq&&!(loadSeq===seq+1&&r4Draft?.epoch===epoch&&r4Draft.id===id))return false;
  const v=globalThis.FiOperationalReadCore?.view({date,classDocId:id,idKelas:selected.idKelas,roster:r.roster,record:r.record},date,id,selected.idKelas);
  if(!v||v.roster.revision!==revision||(v.record?.version||0)!==version||JSON.stringify(v.roster.murid.map(m=>[m.idMurid,m.namaMurid]).sort((a,b)=>a[0].localeCompare(b[0])))!==source||JSON.stringify([...(v.record?.absentIds||[])].sort())!==oldAbsent)return false;
  const held=loadSeq!==seq,ids=held?r4Draft.ids:[...absent];if(held&&(performance.now()>=r4Draft.until||r4Draft.revision!==revision||r4Draft.version!==version)||!held&&(!dirty||!recordReady||!rosterReady)||ids.some(i=>!v.roster.murid.some(m=>m.idMurid===i)))return false;
  r4DraftClear();fastSelected=false;roster=v.roster;record=v.record;rosterReady=recordReady=true;dirty=true;ack=false;absent=new Set(ids);render();message('Akses disahkan semula. Draf dikekalkan. Sila sahkan sebelum menyimpan.');outcome='OFFICIAL_CONTINUITY_READY';return true;
 }catch(_){return false;}finally{attPerf('continuity',outcome,start);}
}
function attPerf(op,source,start){console.info('[ATT-PERF-R4]',JSON.stringify({op,source,ms:Math.round(performance.now()-start)}));}
async function fastRead(date,id){if(!fastIds.has(id)||performance.now()>=fastDeadline)return null;try{let timer;const snap=await Promise.race([getDocFromServer(doc(db,'semakmur_att_r4_view',date+'__'+id)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('DIRECT_TIMEOUT')),2500);})]).finally(()=>clearTimeout(timer));if(!snap.exists()||performance.now()>=fastDeadline)return null;const d=snap.data(),c=classes().find(x=>x.docId===id);return c&&globalThis.FiOperationalReadCore?.view(d,date,id,c.idKelas)||null;}catch(_){return null;}}

let r4Renewing=null;
function r4Arm(ids,ttl,classesForGrant){
 clearTimeout(fastTimer);fastTimer=null;fastIds=new Set(ids.filter(id=>classesForGrant.some(c=>c.docId===id)));fastDeadline=performance.now()+Math.max(0,ttl);
 if(fastIds.size&&ttl>0)fastTimer=setTimeout(fastExpire,ttl);
}
async function read125Attendance(date){
 if(sim123Page||!user||date!==dateMY())return null;
 const uid=user.uid,epoch=attEpoch,at=performance.now();let timer;
 try{
  const snap=await Promise.race([getDocFromServer(doc(db,'semakmur_read125',uid+'__att')),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('READ125_TIMEOUT')),2200);})]);
  if(epoch!==attEpoch||uid!==user?.uid||!snap.exists()||snap.metadata?.fromCache)return null;
  const x=snap.data(),p=x.payload,end=x.expiresAt?.toMillis?.(),ttl=end-Date.now()-Math.ceil(performance.now()-at)-1000;
  if(x.schema!=='BB0124-R2'||x.ownerUid!==uid||x.ownerEmail!==user.email||x.kind!=='att'||x.date!==date||p?.today!==date||!Number.isFinite(ttl)||ttl<=0||!Array.isArray(p.classes)||!Array.isArray(p.classIds)||p.classes.length!==p.classIds.length||p.classes.length>24||p.classes.some((c,i)=>c.docId!==p.classIds[i]||!/^c_[a-f0-9]{32}$/.test(c.docId)))return null;
  return {classes:p.classes,today:date,writeEnabled:p.writeEnabled===true,fastR4:true,fastClassIds:p.classIds,fastTtlMs:ttl,fromGrant:true,read125:true};
 }catch(_){return null;}finally{clearTimeout(timer);}
}
async function r4OwnGrant(date){
 const t=performance.now(),uid=user?.uid,epoch=attEpoch;if(!uid||date!==dateMY())return null;
 try{let timer;const snap=await Promise.race([getDocFromServer(doc(db,'semakmur_att_r4_grant',uid)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('GRANT_GET_TIMEOUT')),2500);})]).finally(()=>clearTimeout(timer));
 if(epoch!==attEpoch||uid!==user?.uid||!snap.exists())return null;const g=snap.data(),end=g.expiresAt?.toMillis?.(),issued=g.issuedAt?.toMillis?.();
 const ttl=Math.min(120000,end-Date.now(),end-issued)-Math.ceil(performance.now()-t)-1000;
 if(g.uid!==uid||g.email!==user.email||g.date!==date||!['UAT','READ_ONLY'].includes(g.mode)||!Number.isFinite(ttl)||ttl<=0||!Array.isArray(g.classes)||!Array.isArray(g.classIds)||g.classes.length!==g.classIds.length||g.classes.length>24||!g.classes.every((c,i)=>c.docId===g.classIds[i]&&/^c_[a-f0-9]{32}$/.test(c.docId)&&typeof c.namaKelas==='string'))return null;
 return {classes:g.classes,today:date,writeEnabled:g.mode==='UAT',fastR4:true,fastClassIds:g.classIds,fastTtlMs:ttl,fromGrant:true};
 }catch(_){return null;}
}
async function r4Renew(date,seq,epoch){
 if(r4Renewing)return r4Renewing;
 const work=(async()=>{const start=performance.now();try{const res=await read125Attendance(date)||await attApi('attList',{date,fastPilot:false,fastR4:true,includeOwnClass:false});if(epoch!==attEpoch||seq!==loadSeq||date!==dateValue())return false;if(!res.fastR4){index={classes:res.classes,writeEnabled:res.writeEnabled===true,r4:false};guruKelas=resolveGuruClass();updateReviewAccess();drawClasses();return false;}
 const ttl=Math.min(res.read125?1200000:120000,Number(res.fastTtlMs)||0)-Math.ceil(performance.now()-start);if(ttl<=0||!Array.isArray(res.fastClassIds))return false;
 index={classes:res.classes,writeEnabled:res.writeEnabled===true,r4:true};r4Arm(res.fastClassIds,ttl,res.classes);guruKelas=resolveGuruClass();updateReviewAccess();drawClasses();attPerf('renew','GRANT_READY',start);return true;
 }catch(_){return false;}})();r4Renewing=work;try{return await work;}finally{if(r4Renewing===work)r4Renewing=null;}
}

let mode='rekod',guruKelas=null,parentReport=null,stopParent=null,canReview=false;
const nameKey=v=>str(v).toLocaleUpperCase('ms').replace(/\s+/g,' ');
const humanDate=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?`${m[3]}/${m[2]}/${m[1]}`:s;};
async function attApi(operation,params={}){
 if(sim123Page){if(!sim123Context()||!user?.uid)throw Error('Konteks ujian tidak sah.');return window.parent.FiDashboard.sim123Attendance(operation,params,user.uid,window);}
 const current=auth?.currentUser,epoch=attEpoch,session=()=>epoch===attEpoch&&!!current&&auth?.currentUser?.uid===current.uid&&current.uid===user?.uid&&auth.currentUser.emailVerified===true&&String(auth.currentUser.email||'').toLowerCase()===String(user?.email||'').toLowerCase();if(!session())throw Error('SESI_TAMAT');
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))throw Error('URL_API_TIDAK_SAH');
 const idToken=await current.getIdToken(),nonce=crypto.randomUUID();if(!session())throw Error('SESI_BERUBAH');
 return new Promise((resolve,reject)=>{const frame=document.createElement('iframe');frame.name='att106-'+nonce;frame.hidden=true;frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');
 const form=document.createElement('form');form.method='POST';form.action=url;form.target=frame.name;form.hidden=true;
 const input=document.createElement('input');input.name='payload';input.type='hidden';input.value=JSON.stringify({action:'fiRecovery106',operation,nonce,idToken,...params});form.append(input);
 let done=false;const finish=()=>{clearTimeout(timer);window.removeEventListener('message',receive);input.value='';form.remove();frame.remove();};
 const valid=e=>{try{const u=new URL(e.origin),h=u.hostname; if(u.protocol!=='https:'||u.port||u.username||u.password||!(h==='script.google.com'||h==='script.googleusercontent.com'||h.endsWith('.script.googleusercontent.com')||h.endsWith('-script.googleusercontent.com')))return false;let w=e.source;for(let i=0;w&&i<6;i++){if(w===frame.contentWindow)return true;const parent=w.parent;if(parent===w)break;w=parent;}return false;}catch(_){return false;}};
 function receive(e){if(done||e.data?.nonce!==nonce||e.data?.channel!=='semakmur-fi-doc-v1'||!valid(e))return;done=true;finish();if(!session())return reject(Error('SESI_BERUBAH'));if(e.data.ok&&['BB0106-R3','BB0106-R4'].includes(e.data.recoveryPerf?.build))console.info('[ATT-RECOVERY-'+(e.data.recoveryPerf.build==='BB0106-R4'?'R4':'R3')+']',JSON.stringify(e.data.recoveryPerf));e.data.ok?resolve(e.data):reject(Error(e.data.error||'API_GAGAL'));}
 const timer=setTimeout(()=>{if(done)return;done=true;finish();reject(Error('TIADA_RESPONS_SEMAK_REKOD_SEBELUM_ULANG'));},90000);
 window.addEventListener('message',receive);document.body.append(frame,form);try{form.submit();}catch(_){done=true;finish();reject(Error('PERMINTAAN_GAGAL_DIHANTAR'));}});
}

function teacherClass(){
 const roles=Array.isArray(teacher?.peranan)?teacher.peranan:[];
 const found=roles.find(r=>nameKey(r.peranan)==='GURU KELAS' && nameKey(r.jawatankuasa).includes('PENGURUSAN KELAS') && str(r.skop));
 // Tiada fallback guruKelas lama: pelantikan rasmi aktif daripada Fi-Sync diperlukan.
 return str(found?.skop);
}
function resolveGuruClass(){const a=classes().filter(c=>c.review===true);return a.length===1?a[0]:null;}
function reportAttendanceSection(){
 const title=mode==='semakan'?'Semakan Kehadiran':(selected?.namaKelas||'Kehadiran Kelas');
 const ownHeader=$('fi-v6-attendance-header-title');if(ownHeader)ownHeader.textContent=title;
 if(window.parent!==window)window.parent.postMessage({type:'semakmur-fi-attendance-section',section:mode,title},location.origin);
}
function updateReviewAccess(){
 const c=resolveGuruClass();
 // Kelayakan ikut Peranan_Staf *dan* guruKelas terselaras yang dibaca Firestore Rules V8.
 canReview=!!c;
 $('fi-attendance-tabs').hidden=!canReview;
 $('tab-semakan').hidden=!canReview;
 if(!canReview&&mode==='semakan')tabSelect('rekod');
}
function tabSelect(next){
 if(saving)return;if(dirty&&!confirm('Perubahan belum disimpan. Tukar tab?'))return;
 if(next==='semakan'&&!canReview)return;
 mode=next; selected=null; if(stopRoster)stopRoster();if(stopRecord)stopRecord();if(stopParent)stopParent();
 stopRoster=stopRecord=stopParent=null; ++loadSeq;recordReady=rosterReady=false;dirty=false;ack=false;absent.clear();mobileStudents(false);
 $('tab-rekod').classList.toggle('active',next==='rekod');$('tab-semakan').classList.toggle('active',next==='semakan');
 $('tab-rekod').setAttribute('aria-selected',String(next==='rekod'));$('tab-semakan').setAttribute('aria-selected',String(next==='semakan'));
 $('fi-rekod-panel').hidden=next!=='rekod';$('fi-semakan-panel').hidden=next!=='semakan';
 $('fi-rekod-panel').style.display=next==='rekod'?'':'none';$('fi-semakan-panel').style.display=next==='semakan'?'':'none';
 reportAttendanceSection();
 // Pindah terus ke bahagian atas, bukan scroll ke seksyen semakan di bawah.
 const root=document.scrollingElement||document.documentElement;root.scrollTop=0;
 if(next==='semakan')renderParentReview(); else {drawClasses();render();}
}
async function renderParentReview(){
 const el=$('fi-semakan-content'),c=resolveGuruClass();
 if(!canReview||!c){el.innerHTML='<div class="empty">Tiada kelas untuk disemak.</div>';return;}
 const date=dateValue(),key=date+'__'+c.docId;
 el.innerHTML=`<div class="review-heading"><strong>${esc(c.namaKelas)}</strong><span>${esc(humanDate(date))}</span></div><div class="empty">Memeriksa kehadiran dan laporan penjaga…</div>`;
 try{
   const seq=loadSeq,epoch=attEpoch,res=await attApi('attReview',{date,classDocId:c.docId});
   if(mode!=='semakan'||date!==dateValue()||seq!==loadSeq||epoch!==attEpoch)return;
   if(!res.record){el.innerHTML='<div class="empty">Kehadiran kelas ini belum direkodkan.</div>';return;}
   const absentIds=res.record.absentIds||[],map=new Map(res.roster.murid.map(m=>[m.idMurid,m.namaMurid])),report=res.parent;
   const flags=report?.sebabById||{};
   const list=absentIds.map((id,i)=>{
     const known=Boolean(report?.syncReady),info=flags[id];
     const title= !known?'Status penjaga belum diselaraskan':info?.sebabDiberi?'Sebab telah dilaporkan':info?.adaLaporan?'Laporan diterima, sebab belum lengkap':'Belum ada sebab daripada penjaga';
     const cls=!known?'pending':info?.sebabDiberi?'complete':'waiting';
     return `<div class="review-pupil"><span class="student-number">${i+1}</span><strong>${esc(map.get(id)||id)}</strong><span class="review-status ${cls}">${esc(title)}</span></div>`;
   }).join('');
   el.innerHTML=`<div class="review-heading"><strong>${esc(c.namaKelas)}</strong><span>${esc(humanDate(date))}</span></div><div class="review-summary">${absentIds.length} murid tidak hadir</div>${!report?.syncReady?'<p class="review-warning">Laporan penjaga belum diselaraskan ke Firebase. Status di bawah bukan pengesahan bahawa penjaga sudah atau belum melapor.</p>':''}${list||'<div class="empty">Tiada murid tidak hadir direkodkan untuk kelas ini.</div>'}`;
 }catch(e){if(mode==='semakan'&&date===dateValue())el.innerHTML='<div class="empty">Tidak dapat membaca data semakan. '+esc(e.code||e.message||'')+'</div>';}
}

const cache=new Map();
function message(s='',error=false){const x=$('message');x.textContent=s;x.classList.toggle('error',error);x.hidden=!s;}
function loading(on,title='Membaca Kehadiran',detail='Menyediakan maklumat kelas dan murid…'){
 const x=$('fi-load-overlay');if(!x)return;x.hidden=!on || document.documentElement.classList.contains('fi-embedded');
 $('fi-load-title').textContent=title;$('fi-load-message').textContent=detail;
}
function popup(name,count,total){
 $('fi-confirm-message').textContent=`${name}: ${total-count} hadir, ${count} tidak hadir. ${sim123Page?'Rekod disimpan dalam sesi ujian.':'Rekod telah disimpan dalam Firebase.'}`;
 $('fi-confirm-dialog').hidden=false;$('fi-confirm-close').focus();
}
function notifyParent(type){if(window.parent&&window.parent!==window)window.parent.postMessage({type},location.origin);}
function closeListeners(){for(const f of [stopIndex,stopRoster,stopRecord,stopParent])if(f)f();stopIndex=stopRoster=stopRecord=stopParent=null;}
function mobileStudents(on){
 document.body.classList.toggle('fi-view-students',!!on);
 const topBack=$('fi-v6-top-back'),topTitle=$('fi-v6-attendance-header-title');
 if(topBack)topBack.hidden=!on;
 if(topTitle)topTitle.textContent=on?(selected?.namaKelas||'Kehadiran Murid'):(mode==='semakan'?'Semakan Kehadiran':'Kehadiran Kelas');
 if(window.parent && window.parent!==window){
   window.parent.postMessage({type:'semakmur-fi-attendance-screen',screen:on?'students':'classes',className:on?(selected?.namaKelas||'Kehadiran Murid'):''},location.origin);
 }
}
// Firestore Rules V4 membenarkan GET dokumen harian, bukan LIST; baca status setiap kelas terus.
async function refreshClassStatuses(){
 // Status authoritative only when selected class is loaded; no per-class scan.
 drawClasses();
}

function loggedOut(s='Sila masuk menggunakan Fi-LoginSession.'){
 notifyParent('semakmur-fi-attendance-error');
 loading(false);message(s,true);$('account').textContent='Belum login';
 $('classes').innerHTML='<div class="empty"><a href="../../Fi-LoginSession.html" target="_top">Buka Fi-LoginSession</a></div>';
 $('details').innerHTML='<div class="empty">Sila log masuk dahulu.</div>';
}
const classes=()=>Array.isArray(index?.classes)?index.classes:[];
function stateLabel(c){
 const x=cache.get('status:'+dateValue()+':'+c.docId);
 if(selected?.docId===c.docId && recordReady){
   if(record)return {label:`${Number(record.present)}/${Number(record.total)}`,type:'done',detail:''};
   return {label:'Tiada Rekod',type:'missing',detail:''};
 }
 if(!x || x.state==='loading')return {label:'Pilih untuk semak',type:'loading',detail:''};
 if(x.state==='error')return {label:'Gagal semak',type:'error',detail:''};
 if(x.state==='done')return {label:`${Number(x.present)}/${Number(x.total)}`,type:'done',detail:''};
 return {label:'Tiada Rekod',type:'missing',detail:''};
}
function dateValue(){return $('date').value;}
function drawClasses(){
 const all=classes(),term=str($('class-search')?.value).toLocaleLowerCase('ms');
 $('total').textContent=all.length+' kelas';
 const filtered=all.filter(c=>str(c.namaKelas).toLocaleLowerCase('ms').includes(term));
 $('classes').innerHTML=filtered.map(c=>{
   const isSel=selected?.docId===c.docId,status=stateLabel(c);
   const cls=status.type==='done'?'done':status.type==='missing'?'missing':status.type;
   return `<button class="class${isSel?' selected':''}" type="button" data-id="${esc(c.docId)}"><div class="fi-v6-class-name"><strong>${esc(c.namaKelas)}</strong><small>${Number.isInteger(c.jumlahMurid)?c.jumlahMurid+' orang':'—'}</small></div><div class="fi-v6-class-status"><span class="pill ${cls}">${esc(status.label)}</span>${status.detail?`<small>${esc(status.detail)}</small>`:''}</div><span class="fi-v6-class-arrow" aria-hidden="true">›</span></button>`;
 }).join('')||'<div class="empty">Tiada kelas sepadan.</div>';
 $('classes').querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.id)));
}
function render(){
 if(!selected){$('student-title').textContent='Kehadiran Kelas';$('details').innerHTML='<div class="empty">Pilih kelas untuk memaparkan senarai murid.</div>';return;}
 $('student-title').textContent=selected.namaKelas;
 if(!rosterReady||!recordReady){$('details').innerHTML='<div class="empty">Menyediakan senarai murid dan rekod kehadiran…</div>';return;}
 const students=Array.isArray(roster?.murid)?roster.murid:[];
 const n=students.length,k=absent.size;
 const editor=record?.updatedByEmail||'',version=record?.version||0;
 const editorDisplay=(str(teacher?.profile?.email).toLowerCase()===str(editor).toLowerCase() ? (teacher?.profile?.namaPenuh||teacher?.profile?.namaSamaran||'Guru').split(/\s+/)[0].toLocaleLowerCase('ms').replace(/^./,c=>c.toLocaleUpperCase('ms')) : editor.replace(/^g-[^@]+@.*/, 'guru lain')); 
 const status=record?`Rekod dikemas kini oleh ${esc(editorDisplay)}.`:'Belum direkod. Murid dianggap hadir hanya selepas pengesahan disimpan.';
 const metrics=`<div class="metrics" data-fi-layout-stats="auto"><div class="metric" data-fi-stat-item><strong>${n}</strong>Jumlah Murid</div><div class="metric" data-fi-stat-item><strong id="metric-present">${n-k}</strong>Anggaran Hadir</div><div class="metric" data-fi-stat-item><strong id="metric-absent">${k}</strong>Tidak Hadir</div></div>`;
 const list=students.map((m,i)=>`<label class="student ${absent.has(m.idMurid)?'missing':''}" data-name="${esc(str(m.namaMurid).toLocaleLowerCase('ms'))}"><input type="checkbox" data-pupil="${esc(m.idMurid)}" ${absent.has(m.idMurid)?'checked':''} ${saving?'disabled':''}><span class="student-number">${i+1}</span><div><div class="name">${esc(m.namaMurid)}</div></div></label>`).join('');
 $('details').innerHTML=`<div class="muted fi-attendance-status-notice ${record?'is-saved':'is-unrecorded'}">${esc(status)}${roster?.fixture?' · 30 murid rekaan (ujian sahaja)':''}</div>${metrics}<input class="search" id="pupil-search" placeholder="Cari nama murid" aria-label="Cari murid"><div class="student-list">${list}</div><div class="footer"><label class="ack"><input id="confirm" type="checkbox" ${ack?'checked':''} ${saving?'disabled':''}> Saya mengesahkan kehadiran kelas ini untuk ${esc(humanDate(dateValue()))}.</label><button class="btn primary" id="save" type="button" ${ack&&!saving&&index?.writeEnabled!==false?'':'disabled'}>${index?.writeEnabled===false?'Mod Bacaan Sahaja':record?'Simpan Pembetulan':'Sahkan Kehadiran'}</button></div>`;
 $('details').querySelectorAll('[data-pupil]').forEach(i=>i.addEventListener('change',()=>{
   i.checked?absent.add(i.dataset.pupil):absent.delete(i.dataset.pupil);dirty=true;
   i.closest('.student').classList.toggle('missing',i.checked);
   // Warna baris dan tanda semak sudah mencukupi; tiada label status berulang.
   $('metric-present').textContent=n-absent.size;$('metric-absent').textContent=absent.size;
 }));
 $('pupil-search').addEventListener('input',e=>{const q=str(e.target.value).toLocaleLowerCase('ms');$('details').querySelectorAll('[data-name]').forEach(el=>{el.hidden=!el.dataset.name.includes(q);});});
 $('confirm').addEventListener('change',e=>{ack=e.target.checked;$('save').disabled=!ack||saving||index?.writeEnabled===false;});
 $('save').addEventListener('click',save);
}
function ready(){
 if(rosterReady&&recordReady){loading(false);drawClasses();render();}
}
async function choose(id,forceAPI=false){
 if(saving)return;if(!forceAPI&&!dirty&&fastSelected&&r124LiveView&&performance.now()-r124ViewAt<15000&&fastDeadline>performance.now()&&selected?.docId===id&&rosterReady&&recordReady){mobileStudents(true);attPerf('choose','SCOPED_LISTENER_READY',performance.now());return;}if(!forceAPI&&!dirty&&combinedClass===id&&performance.now()<combinedUntil&&selected?.docId===id&&rosterReady&&recordReady){combinedClass=null;combinedUntil=0;mobileStudents(true);return;}combinedClass=null;combinedUntil=0;if(dirty&&!confirm('Perubahan belum disimpan. Buka semula kelas?'))return;
 const c=classes().find(x=>x.docId===id);if(!c)return;if(r4Draft&&r4Draft.id!==id){if(!confirm('Draf kelas terdahulu belum disimpan. Tukar kelas?'))return;r4DraftClear();}if(forceAPI){const draft=r4Draft;fastClear();if(draft&&draft.id===id&&draft.until>performance.now()){r4Draft=draft;r4DraftTimer=setTimeout(r4DraftClear,Math.max(0,draft.until-performance.now()));}}
 r124StopView();const t0=performance.now(),seq=++loadSeq,epoch=attEpoch,date=dateValue();fastSelected=false;selected=c;roster=null;record=null;rosterReady=recordReady=false;dirty=false;ack=false;absent.clear();mobileStudents(true);drawClasses();render();
 loading(true,'Membuka '+c.namaKelas,'Mengesahkan skop kelas dan rekod…');message('');
 try{let r=null;if(!sim123Page&&!forceAPI){if(index?.r4!==false&&(!fastIds.size||performance.now()>=fastDeadline)){await r4Renew(date,seq,epoch);if(seq!==loadSeq||epoch!==attEpoch||date!==dateValue())return;if(!classes().some(x=>x.docId===id))throw Error('SKOP_KELAS_BERUBAH');}r=await fastRead(date,id);}let direct=!!r;if(!direct&&index?.r4===true)attPerf('choose','DIRECT_HOLD',t0);if(seq!==loadSeq||epoch!==attEpoch||date!==dateValue())return;if(!r){const repair=fastIds.has(id)&&performance.now()<fastDeadline;r=await attApi('attRead',{date,classDocId:id,fastR4:true,repairR4:repair});}if(seq!==loadSeq||epoch!==attEpoch||date!==dateValue())return;if(direct&&performance.now()>=fastDeadline)throw Error('GRANT_TAMAT');fastSelected=direct;attPerf('choose',direct?'FIRESTORE_DIRECT':'API',t0);
 roster=r.roster;record=r.record;absent=new Set(record?.absentIds||[]);rosterReady=recordReady=true;
 if(r4Draft){const d=r4Draft;r4DraftClear();if(d.epoch===attEpoch&&d.date===date&&d.id===id&&d.until>performance.now()&&d.revision===roster.revision&&d.version===(record?.version||0)&&d.ids.every(x=>roster.murid.some(m=>m.idMurid===x))){absent=new Set(d.ids);dirty=true;ack=false;message('Draf dipulihkan selepas pengesahan akses. Sila semak dan sahkan semula.');}else message('Draf tamat atau rekod berubah. Semak semula kehadiran sebelum menyimpan.',true);}
 cache.set('status:'+date+':'+id,record?{state:'done',present:record.present,total:record.total}:{state:'missing'});ready();if(direct)r124WatchView(date,id,seq,epoch);
 }catch(e){if(seq!==loadSeq||epoch!==attEpoch)return;loading(false);message('Kelas belum dapat dibuka: '+e.message,true);$('details').textContent='Sila muat semula. Jangan anggap kehadiran sudah direkod.';}
}
async function save(){
 if(saving||!ack||!rosterReady||!recordReady||!teacher||!selected||index?.writeEnabled===false)return;if(fastSelected&&performance.now()>=fastDeadline){fastExpire();return;}
 const c=selected,date=dateValue(),epoch=attEpoch,seq=loadSeq,ids=[...absent].sort(),expectedVersion=sim123Page?(roster?.simRevision||0):(record?.version||0);
 if(date!==dateMY()){message('Pemulihan hanya hari semasa.',true);return;}
 const tSave=performance.now();saving=true;render();loading(true,'Menyimpan Kehadiran','Pengesahan rasmi dan audit…');
 try{const r=await attApi('attSave',{date,classDocId:c.docId,absentIds:ids,expectedVersion,rosterRevision:roster.revision,confirm:true,fastR4:true});
 if(epoch!==attEpoch||seq!==loadSeq||date!==dateValue())return;
 if(r.record?.version!==expectedVersion+1||r.record.total!==roster.murid.length||(!sim123Page&&(!Array.isArray(r.record.absentIds)||JSON.stringify([...r.record.absentIds].sort())!==JSON.stringify(ids)||r.record.present!==roster.murid.length-ids.length||r.rosterRevision!==roster.revision)))throw Error('RESPONS_TIDAK_SEPADAN_SEMAK_REKOD');
 attPerf('save','API_CONFIRMED',tSave);record=r.record;if(sim123Page)roster=r.roster;dirty=false;ack=false;absent=new Set(record.absentIds);cache.set('status:'+date+':'+c.docId,{state:'done',present:record.present,total:record.total});drawClasses();message('');popup(c.namaKelas,record.absentIds.length,record.total);
 }catch(e){if(epoch===attEpoch&&seq===loadSeq){attPerf('save','API_HOLD',tSave);r124StopView();ack=false;if(e.message==='BB0106_BUSY_BEFORE_WRITE'){message('Fi-Sync sedang sibuk. Tiada simpanan dibuat; pilihan murid dikekalkan. Sahkan semula untuk mencuba lagi.',true);}else if(e.message==='BB0106_RECOVERY_HOLD'){index.writeEnabled=false;message('Mod bacaan sahaja. Simpanan belum diaktifkan.',true);}else{recordReady=false;message('Simpanan belum disahkan. Muat semula rekod sebelum mencuba lagi. '+e.message,true);}}}
 finally{if(epoch===attEpoch&&seq===loadSeq){saving=false;loading(false);render();}}
}

function setDate(){
 if(saving){$('date').value=dateMY();return;}fastClear();
 $('date').value=dateMY();$('date').min=dateMY();$('date').max=dateMY();
 ++loadSeq;selected=null;roster=null;record=null;rosterReady=recordReady=false;dirty=false;ack=false;absent.clear();mobileStudents(false);startIndex();
}
async function startIndex(){
 if(!user||saving)return;fastClear();const t0=performance.now(),epoch=attEpoch,seq=++loadSeq,date=dateValue();index=null;selected=null;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();render();drawClasses();loading(true,'Menyediakan Senarai Kelas','Mengesahkan jadual dan pelantikan hari ini…');
 try{let res=sim123Page?null:await read125Attendance(date);if(!res&&!sim123Page)res=await r4OwnGrant(date);if(epoch!==attEpoch||seq!==loadSeq)return;if(!res)res=await attApi('attList',{date,fastPilot:false,fastR4:true,includeOwnClass:true});if(epoch!==attEpoch||seq!==loadSeq)return;
 index={classes:res.classes,writeEnabled:res.writeEnabled===true,r4:res.fastR4===true};const ttl=Math.min(res.read125?1200000:120000,Number(res.fastTtlMs)||0)-(res.fromGrant?0:Math.ceil(performance.now()-t0));if(res.fastR4===true&&ttl>0&&Array.isArray(res.fastClassIds))r4Arm(res.fastClassIds,ttl,res.classes);attPerf('list',res.read125?'FIRESTORE_SCOPE':res.fromGrant?'FIRESTORE_DIRECT':fastIds.size?'GRANT_READY':'API',t0);guruKelas=resolveGuruClass();updateReviewAccess();drawClasses();loading(false);notifyParent('semakmur-fi-attendance-ready');message(res.classes.length?(sim123Page?'MOD UJIAN · Tarikh daripada Dashboard Guru.':'Pemulihan: rekod hari semasa sahaja.'):'Tiada skop kelas disahkan / bukan hari sekolah.');
 if(mode==='rekod'&&res.today===date&&date===dateMY()&&res.initial){const x=res.initial,c=classes().find(k=>k.docId===x.classDocId&&k.review===true);
  if(c&&Array.isArray(x.roster?.murid)&&typeof x.roster.revision==='string'&&(x.record===null||Number.isSafeInteger(x.record?.version))){selected=c;roster=x.roster;record=x.record;combinedClass=c.docId;combinedUntil=performance.now()+15000;rosterReady=recordReady=true;dirty=ack=false;absent=new Set(record?.absentIds||[]);cache.set('status:'+date+':'+c.docId,record?{state:'done',present:record.present,total:record.total}:{state:'missing'});ready();attPerf('initial','COMBINED_OWN_CLASS',t0);}}
 if(mode==='semakan')renderParentReview();
 }catch(e){if(epoch!==attEpoch||seq!==loadSeq)return;loading(false);notifyParent('semakmur-fi-attendance-error');message('Skop kehadiran belum dapat disahkan: '+e.message,true);}
}

function init(){
 $('date').value=dateMY();$('date').min=dateMY();$('date').max=dateMY();$('date').addEventListener('change',setDate);
 $('tab-rekod').addEventListener('click',()=>tabSelect('rekod'));$('tab-semakan').addEventListener('click',()=>tabSelect('semakan'));
 $('fi-v6-top-back')?.addEventListener('click',()=>mobileStudents(false));
 window.addEventListener('message',e=>{
   if(e.origin!==location.origin||e.source!==window.parent)return;
   if(e.data?.type==='semakmur-fi-back-to-classes')mobileStudents(false);
   if(e.data?.type==='semakmur-fi-back-to-record'&&mode==='semakan')tabSelect('rekod');
   if(e.data?.type==='semakmur-fi-request-screen')mobileStudents(document.body.classList.contains('fi-view-students'));
 });
 $('fi-confirm-close').addEventListener('click',()=>{$('fi-confirm-dialog').hidden=true;});
 $('refresh').addEventListener('click',()=>{if(selected)choose(selected.docId,true);else startIndex();});
 $('class-search')?.addEventListener('input',drawClasses);
 if(!window.SeMAKMURFirebasePilotConfig?.projectId){loggedOut('Konfigurasi Firebase tiada.');return;}
 fbApp=initializeApp(window.SeMAKMURFirebasePilotConfig,'semakmur-fi-dashboard');auth=getAuth(fbApp);db=getFirestore(fbApp);
 loading(true,'Menyemak Akaun Guru','Mengesahkan akses Firebase anda…');
 onAuthStateChanged(auth,async u=>{
   closeListeners();fastClear();++attEpoch;++loadSeq;++statusSeq;saving=false;roster=null;record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();user=u;teacher=null;index=null;selected=null;canReview=false;cache.clear();render();drawClasses();$('fi-attendance-tabs').hidden=true;
   mode='rekod';$('fi-rekod-panel').hidden=false;$('fi-rekod-panel').style.display='';$('fi-semakan-panel').hidden=true;$('fi-semakan-panel').style.display='none';$('fi-semakan-content').textContent='';
   if(!u){loggedOut();return;}
   if(sim123Page){const c=sim123Context();if(!c){loggedOut('Konteks ujian tidak aktif.');return;}teacher={profile:{namaPenuh:'Staf ujian',email:''}};$('account').textContent='MOD UJIAN';startIndex();return;}
   try{
     const epoch=attEpoch,r=await getDocFromServer(doc(db,'semakmur_dashboard_fi',u.uid));if(epoch!==attEpoch)return;
     if(!r.exists()||r.data().active!==true||str(r.data().ownerEmail).toLowerCase()!==str(u.email).toLowerCase()){
       loggedOut('Akaun ini belum diberikan akses staf aktif.');return;
     }
     teacher=r.data();$('account').textContent=teacher.profile?.namaSamaran||u.email||'Guru';$('fi-attendance-tabs').hidden=true;canReview=false;startIndex();
   }catch(e){loading(false);message('Tidak dapat mengesahkan staf: '+(e.code||e.message),true);}
 },e=>loggedOut('Firebase Auth gagal: '+e.message));
 document.addEventListener('visibilitychange',()=>{if(document.hidden){r124StopView();return;}if(fastDeadline&&performance.now()>=fastDeadline)fastExpire();else if(fastSelected&&selected)r124WatchView(dateValue(),selected.docId,loadSeq,attEpoch);});
 window.addEventListener('pagehide',()=>{fastClear();++attEpoch;++loadSeq;roster=record=null;cache.clear();absent.clear();});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
 setInterval(()=>{void r7AttContinue();},1000);
 let today=dateMY();setInterval(()=>{const next=dateMY();if(next!==today){today=next;$('date').max=next;if($('date').value!==next){$('date').value=next;setDate();}}},30000);
}
init();
