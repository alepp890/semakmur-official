/* ===== MERGED: Fi-DashboardGuru.js ===== */
'use strict';
console.info('[SEMAKMUR-CORE] V5.0-UAT-H06-FINAL');
// H05 — visibility-scoped native listeners. No persistent data, tokens or new query grants.
// R4: one foreground native subscription to today's published relief per authenticated tab.
let fiR4ReliefBroker_=null;
// R2: a calendar projection is a display hint, never authorization or a
// substitute for explicit historical/special-day module access.
let fiQ03CalendarHint_=null;
function fiQ03Holiday_(raw,date){
 const c=raw?.takwimCore,t=raw?.takwim;
 return c?.disahkan===true&&c.active===true&&c.asOfDate===date&&c.day?.school===false&&['CUTI','HUJUNG MINGGU'].includes(c.day.status)&&
  t?.disahkan===true&&typeof t.from==='string'&&typeof t.to==='string'&&t.from<=date&&t.to>=date&&Array.isArray(t.senarai)&&t.senarai.every(e=>typeof e?.tarikhMula==='string'&&typeof e?.tarikhTamat==='string'&&typeof e?.jenis==='string')&&!t.senarai.some(e=>e.tarikhMula<=date&&e.tarikhTamat>=date&&e.jenis!=='CUTI');
}
function fiQ03HolidayToday_(uid,date){return fiQ03CalendarHint_?.uid===uid&&fiQ03CalendarHint_.date===date&&fiQ03CalendarHint_.holiday===true;}
function fiQ03SetCalendar_(uid,date,raw){const next={uid,date,holiday:fiQ03Holiday_(raw,date)},old=fiQ03CalendarHint_;fiQ03CalendarHint_=next;if(!old||old.uid!==uid||old.date!==date||old.holiday!==next.holiday)window.dispatchEvent(new Event('semakmur-q03-calendar'));}

function fiR4MakeReliefBroker_(native,identity,visible,day){
 let stop=null,snapshot=null,scope='',generation=0,failed=false;
 const entries=new Set();
 const current=()=>{const uid=identity();return uid&&visible()?uid+'|'+day():'';};
 function off(){generation++;const fn=stop;stop=null;snapshot=null;failed=false;if(fn)fn();}
 function reconcile(){
  const key=current();
  if(key!==scope){off();scope=key;for(const e of entries)if(e.key!==key&&e.key!==identity()+'|'+day())entries.delete(e);}
  if(!key||stop||failed||![...entries].some(e=>e.key===key))return;
  const g=++generation;
  try{const unsub=native(day(),snap=>{
   if(g!==generation||current()!==key)return;
   snapshot=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites?snap:null;
   for(const e of [...entries])if(e.key===key){try{e.next(snap);}catch(_){console.warn('[RELIEF-R4] CALLBACK_HOLD');}}
  },err=>{
   if(g!==generation||current()!==key)return;
   off();failed=true;
   for(const e of [...entries])if(e.key===key){try{e.error?.(err);}catch(_){}}
  });if(g!==generation)unsub();else stop=unsub;}catch(err){off();failed=true;for(const e of [...entries])if(e.key===key)e.error?.(err);}
 }
 function subscribe(next,error){
  const e={key:identity()+'|'+day(),next,error};entries.add(e);if(failed&&current())failed=false;
  const replay=!!snapshot&&current()===scope&&scope===e.key;
  reconcile();if(replay&&snapshot)next(snapshot);
  return ()=>{entries.delete(e);if(!entries.size)off();};
 }
 return {reconcile,subscribe,active:()=>!!current(),date:day,dispose:()=>{entries.clear();scope='';off();}};
}
function fiR4ReliefNative_(native,...args){
 const broker=fiR4ReliefBroker_,ref=args[0],opt=args[1];
 if(broker?.active()&&ref?.path==='semakmur_fi_relief_public_harian/'+broker.date()&&opt?.includeMetadataChanges===true&&typeof args[2]==='function')return broker.subscribe(args[2],args[3]);
 return native(...args);
}

function fiH05ListenerScope_(native,active,owner=window){
 const entries=new Set();let disposed=false;
 const live=()=>!disposed&&active();
 function detach(e){e.generation++;const stop=e.stop;e.stop=null;if(stop)stop();}
 function attach(e){
  if(!live()||e.closed||e.stop)return;
  const generation=++e.generation;
  const callback=(fn,terminal=false)=>(...args)=>{
   if(!live()||e.closed||generation!==e.generation)return;
   if(terminal){e.closed=true;entries.delete(e);detach(e);}
   if(typeof fn==='function')fn(...args);
  };
  try{const off=native(...e.args,callback(e.next),callback(e.error,true));if(e.closed||generation!==e.generation)off();else e.stop=off;}
  catch(error){e.closed=true;entries.delete(e);if(typeof e.error==='function')e.error(error);else throw error;}
 }
 function reconcile(){for(const e of entries){if(live())attach(e);else detach(e);}}
 function listen(...args){
  const callbackIndex=args.findIndex(a=>typeof a==='function');
  if(callbackIndex<1)throw Error('H05 snapshot callback shape not supported');
  const e={args:args.slice(0,callbackIndex),next:args[callbackIndex],error:args[callbackIndex+1],stop:null,closed:false,generation:0};entries.add(e);attach(e);
  return ()=>{if(e.closed)return;e.closed=true;entries.delete(e);detach(e);};
 }
 const observer=new MutationObserver(reconcile);const node=owner===window?document.getElementById('page-scroll'):owner.frameElement?.closest('[id$="-workspace"]');
 if(node)observer.observe(node,{attributes:true,attributeFilter:['hidden','class']});
 document.addEventListener('visibilitychange',reconcile);
 const dispose=()=>{if(disposed)return;disposed=true;observer.disconnect();document.removeEventListener('visibilitychange',reconcile);for(const e of entries){e.closed=true;detach(e);}entries.clear();};
 owner.addEventListener('pagehide',dispose,{once:true});
 return {listen,active:live,reconcile,dispose};
}
function fiH05PaneActive_(source){
 try{const frame=source.frameElement,pane=frame?.closest('[id$="-workspace"]');return !document.hidden&&!!pane&&!pane.hidden&&frame.contentWindow===source;}catch(_){return false;}
}
function fiH05WidgetActive_(){return !document.hidden&&!document.getElementById('page-scroll')?.classList.contains('hidden');}
window.FiH05ModuleActive=fiH05PaneActive_;
window.FiH05ListenerScope=(native,source)=>{
 if(!source||source===window||source.parent!==window||source.location.origin!==location.origin||!['kehadiran-workspace-frame','keberadaan-workspace-frame','relief-workspace-frame'].includes(source.frameElement?.id))throw Error('H05 workspace scope invalid');
 return fiH05ListenerScope_((...args)=>fiR4ReliefNative_(native,...args),()=>fiH05PaneActive_(source),source);
};

/* SeMAKMUR Fi Bestari V4.4.0 — fail JS tunggal.
 * Script induk asal kekal dalam skop classic untuk onclick HTML.
 * Modul Firebase dan statistik dijalankan sebagai IIFE async tersendiri.
 * Firestore dan logik fungsi asal tidak diubah.
 */
window.FiBridgeReady = new Promise((resolve,reject)=>{window.fiBridgeResolve=resolve;window.fiBridgeReject=reject;});

// BB0123 pilot: central control, active in this dashboard tab only.
// No tokens or personnel cache in sessionStorage. Server holds context.
const fi123Marker='semakmur-bb0123-resume';
let fi123State=null,fi123Info=null,fi123Pending=false,fi123Busy=false,fi123Restoring=false,fi123Owner='',fi123Module='';
function fi123Marked(){try{return sessionStorage.getItem(fi123Marker)||'';}catch(_){return '';}}
function fi123Mark(uid){try{uid?sessionStorage.setItem(fi123Marker,uid):sessionStorage.removeItem(fi123Marker);}catch(_){}}
function fi123Locked(){return !!(fi123State?.active||fi123Pending||fi123Marked()&&(!window.FiAuthenticatedUser?.uid||fi123Marked()===window.FiAuthenticatedUser.uid));}
function fi123Admin(){return fiJejakCanOpen()&&fiJejakAdminAllowed===true;}
function fi123GuardNav_(kind){
 if(!fi123Locked())return false;
 if(!fi123Pending&&fi123State?.active&&['erph','kehadiran','keberadaan','relief','tugasan','pengurusan_murid','koku_murid','personalSchedule','koku'].includes(kind)){fi123Module=kind;return false;}
 if(fi123Admin())void fi123DialogOpen();
 return true;
}
function fi123Buttons(){
 const a=fi123Admin(),active=fi123Locked();
 for(const id of ['fi123-desktop','fi123-mobile']){const b=document.getElementById(id);if(b){b.hidden=!a;b.setAttribute('aria-checked',String(active));if(id==='fi123-desktop')b.textContent=active?'Ujian: ON'+(fi123State?' · '+fi123State.date:''):'Mod Ujian';b.title=active&&fi123State?fi123State.date+' '+fi123State.time+' MYT — '+(fi123Info?.staff?.find(t=>t.id===fi123State.staffId)?.name||fi123State.role.toUpperCase()):'Mod Ujian';}}
 document.body.classList.toggle('fi123-active',active);
}
function fi123DiscardFrames(){
 closeOprWorkspace(true,true);closeJejakWorkspace(true);closeErphWorkspace(true);closeKehadiranWorkspace(true);closeKeberadaanWorkspace(true);closeReliefWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);closePengurusanMuridWorkspace(true);
 if(fiV6ScheduleOpen)fiV6CloseSchedule();
 for(const id of ['kehadiran-workspace-frame','keberadaan-workspace-frame','relief-workspace-frame','tugasan-workspace-frame','fi-jadual-workspace-frame','pengurusan-murid-workspace-frame','jejak-workspace-frame','erph-workspace-frame','opr-workspace-frame','opr-erph-keepalive-frame']){
  const f=document.getElementById(id);if(f){f.removeAttribute('src');delete f.dataset.fiReady;delete f.dataset.fiDomLoaded;}
 }
 fiP03BDrop_();fiP03Drop_();
}
function fi123Launch(kind){
 if(!fi123State?.active||fi123Pending||!fi123Admin()||!['erph','kehadiran','keberadaan','relief','tugasan','pengurusan_murid','koku_murid','personalSchedule','koku'].includes(kind))return;
 fi123DiscardFrames();fi123Module=kind;document.getElementById('fi123-dialog').close();
 if(kind==='erph')openOprWorkspace('erph');else if(kind==='kehadiran')openKehadiranWorkspace();else if(kind==='keberadaan')openKeberadaanWorkspace();else if(kind==='relief')openReliefWorkspace();else if(kind==='tugasan')openTugasanWorkspace();else if(kind==='pengurusan_murid')openPengurusanMuridWorkspace();else if(kind==='koku_murid')openOprWorkspace('koku_murid');else if(kind==='personalSchedule')fiV6OpenSchedule();else if(kind==='koku')openOprWorkspace('koku');
}
function fi123Context(){
 return fi123Admin()&&!fi123Pending&&fi123State?.active&&fi123Owner===window.FiAuthenticatedUser?.uid?{...fi123State}:null;
}
window.FiSimulation123={context:fi123Context,locked:fi123Locked};
function fi123Render(){
 const g=id=>document.getElementById(id),d=g('fi123-dialog'),s=fi123Info?.context,staff=fi123Info?.staff||[];
 if(!d)return;
 g('fi123-staff').replaceChildren(...staff.map(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.name+' · '+t.category;return o;}));
 if(s&&staff.some(t=>t.id===s.staffId))g('fi123-staff').value=s.staffId;
 g('fi123-date').value=s?.date||fi123Info?.clock?.date||'';
 g('fi123-time').value=s?.time||fi123Info?.clock?.time||'';
 g('fi123-context').textContent=s?.active?'Sesi aktif · '+(staff.find(t=>t.id===s.staffId)?.name||s.role)+' · '+s.date+' '+s.time+' MYT':s?'Sesi tersimpan · sambung tanpa reset':'Belum ada sesi ujian';
 g('fi123-exit').hidden=!s?.active&&!fi123Locked();g('fi123-new').hidden=!s;
 g('fi123-erph').hidden=!fi123Context();g('fi123-att').hidden=!fi123Context();for(const id of ['fi123-kb','fi123-relief','fi123-tm','fi123-hem','fi123-km','fi123-schedule','fi123-koku'])g(id).hidden=!fi123Context();
 g('fi123-apply').textContent=s?.active?'Terapkan Simulasi':s?'Sambung / Terapkan Simulasi':'Terapkan Simulasi';
}
function fi123Loading(on,msg=''){
 fi123Busy=on;const d=document.getElementById('fi123-dialog');if(!d)return;
 for(const e of d.querySelectorAll('button,select,input'))e.disabled=on;
 document.getElementById('fi123-feedback').textContent=msg;
 document.getElementById('fi123-progress').hidden=!on;
}
async function fi123DialogOpen(){
 if(!fi123Admin()||fi123Busy)return;
 const d=document.getElementById('fi123-dialog');if(!d)return;
 if(!d.open)d.showModal();
 fi123Loading(true,'Memeriksa konteks ujian…');
 try{
  const uid=window.FiAuthenticatedUser.uid,r=await window.FiDashboard.sim123Request('status',{});
  if(uid!==window.FiAuthenticatedUser?.uid||!fi123Admin())throw Error('Sesi berubah.');
  fi123Info=r;fi123Owner=uid;
  if(fi123Locked()&&r.context?.active){fi123State=r.context;fi123Pending=false;fi123Mark(uid);}
  else if(fi123Locked()&&!r.context?.active){fi123State=null;fi123Pending=false;fi123Mark('');}
  fi123Render();fi123Loading(false);fi123Buttons();
 }catch(e){fi123Loading(false,'Konteks tidak dapat disahkan. '+e.message);document.getElementById('fi123-apply').disabled=true;document.getElementById('fi123-new').disabled=true;for(const id of ['fi123-erph','fi123-att','fi123-kb','fi123-relief','fi123-tm','fi123-hem','fi123-km','fi123-schedule','fi123-koku']) document.getElementById(id).hidden=true;}
}
async function fi123Action(op){
 if(!fi123Admin()||fi123Busy||!fi123Info)return;
 const g=id=>document.getElementById(id),uid=window.FiAuthenticatedUser.uid;
 if(op==='new'&&!confirm('Mulakan sesi baharu? Rekod ujian terdahulu kekal tetapi tidak muncul dalam sesi baharu.'))return;
 if(op!=='exit'&&(!g('fi123-date').value||!g('fi123-time').value||!g('fi123-staff').value))return fi123Loading(false,'Lengkapkan pengguna, tarikh dan masa.');
 // Disconnect existing workspaces before switching; never reuse an official iframe.
 fi123Pending=true;fi123Mark(uid);fi123Buttons();fi123DiscardFrames();
 fi123Loading(true,op==='exit'?'Menutup konteks ujian…':'Menerapkan simulasi…');
 try{
  const r=await window.FiDashboard.sim123Request(op,{expectedRevision:fi123Info.context?.revision||0,staffId:g('fi123-staff').value,date:g('fi123-date').value,time:g('fi123-time').value,confirm:op==='new'});
  if(uid!==window.FiAuthenticatedUser?.uid||!fi123Admin())throw Error('Sesi berubah.');
  fi123State=r.context;fi123Info.context=r.context;fi123Owner=uid;fi123Pending=false;
  if(op==='exit'){fi123State=null;fi123Module='';fi123Mark('');fi123Buttons();location.replace(location.pathname+location.search);return;}
  fi123Mark(uid);fi123Buttons();fi123Render();fi123Loading(false,'Sesi disahkan. Pilih modul untuk diuji.');
 }catch(e){fi123Loading(false,'Konteks belum dapat disahkan. Tiada fallback ke LIVE. '+e.message);g('fi123-apply').disabled=true;g('fi123-new').disabled=true;for(const id of ['fi123-erph','fi123-att','fi123-kb','fi123-relief','fi123-tm','fi123-hem','fi123-km','fi123-schedule','fi123-koku'])g(id).hidden=true;}
}
function fi123AccessChanged(){
 fi123Buttons();
 const uid=window.FiAuthenticatedUser?.uid||'';
 if(fi123Owner&&fi123Owner!==uid){fi123State=null;fi123Info=null;fi123Owner='';fi123Pending=false;fi123Module='';}
 if(uid&&fi123Marked()&&fi123Marked()!==uid)fi123Mark('');
 if(!fi123Admin()){if(fi123State?.active||fi123Pending){fi123State=null;fi123Pending=true;fi123DiscardFrames();}return;}
 if(fi123Marked()===uid&&!fi123State&&!fi123Restoring){fi123Restoring=true;fi123Pending=true;fi123DiscardFrames();window.FiBridgeReady.then(()=>fi123DialogOpen()).finally(()=>{fi123Restoring=false;});}
}
document.addEventListener('DOMContentLoaded',()=>{
 for(const id of ['fi123-desktop','fi123-mobile','fi123-retry'])document.getElementById(id)?.addEventListener('click',fi123DialogOpen);
 for(const [id,op] of [['fi123-apply','apply'],['fi123-new','new'],['fi123-exit','exit']])document.getElementById(id)?.addEventListener('click',()=>void fi123Action(op));
 document.getElementById('fi123-erph')?.addEventListener('click',()=>fi123Launch('erph'));
 document.getElementById('fi123-kb')?.addEventListener('click',()=>fi123Launch('keberadaan'));
 document.getElementById('fi123-relief')?.addEventListener('click',()=>fi123Launch('relief'));
 document.getElementById('fi123-tm')?.addEventListener('click',()=>fi123Launch('tugasan'));
 document.getElementById('fi123-hem')?.addEventListener('click',()=>fi123Launch('pengurusan_murid'));
 document.getElementById('fi123-km')?.addEventListener('click',()=>fi123Launch('koku_murid'));
 document.getElementById('fi123-schedule')?.addEventListener('click',()=>fi123Launch('personalSchedule'));
 document.getElementById('fi123-koku')?.addEventListener('click',()=>fi123Launch('koku'));
 document.getElementById('fi123-att')?.addEventListener('click',()=>fi123Launch('kehadiran'));
 document.getElementById('fi123-cancel')?.addEventListener('click',()=>document.getElementById('fi123-dialog').close());
 fi123Buttons();
});
 // Block ordinary portal navigation while the pilot is active. Only dedicated
 // server routes accept simulation transactions; ordinary LIVE tabs remain separate.
document.addEventListener('click',e=>{
 if(!fi123Locked())return;
 if(e.target.closest('#fi123-dialog,#fi123-desktop,#fi123-mobile,#opr-workspace,#erph-workspace,#kehadiran-workspace,#keberadaan-workspace,#relief-workspace,#tugasan-workspace,#pengurusan-murid-workspace,#fi-v6-schedule-screen'))return;
 e.preventDefault();e.stopImmediatePropagation();if(fi123Admin())void fi123DialogOpen();
},true);


  'use strict';
  const DAY_NAMES=['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'];
  const DAYS=['Isnin','Selasa','Rabu','Khamis','Jumaat'];
  const MENUS={
    laman_utama:{title:'Laman Utama'},
    pentadbiran:{title:'Pentadbiran',subtitle:'Urusan pengurusan, surat, laporan dan tugasan rasmi yang melibatkan anda.'},
    kurikulum:{title:'Kurikulum',subtitle:'Pengajaran, jadual, rekod pengajaran dan pentaksiran mengikut kelas serta mata pelajaran.'},
    hem:{title:'Hal Ehwal Murid',subtitle:'Kehadiran, kebajikan, disiplin dan tanggungjawab guru kelas mengikut kebenaran.'},
    kokurikulum:{title:'Kokurikulum',subtitle:'Unit beruniform, kelab, persatuan, sukan dan aktiviti kokurikulum yang anda selia.'},
    lain_lain:{title:'Lain-lain',subtitle:'Kemudahan sekolah, dokumen sokongan dan pautan perkhidmatan tambahan.'}
  };
  const MODULES={
    announcement:{title:'Smart Pengumuman',icon:'fa-bullhorn',tone:'purple',url:'modulaplikasi/Fi-SmartAnnouncement.html?embed=1&v=P04-NEXT-R3'},
    permission:{title:'Peranan & Hak Akses',icon:'fa-shield-halved',tone:'green',url:'modulaplikasi/Fi-Permission.html?v=BB0117'},
    koku_murid:{title:'Pengurusan Kokurikulum Murid',icon:'fa-users',tone:'green',url:'modulaplikasi/Fi-KokuMurid.html?v=BB0123-R2'},
    koku:{title:'Smart e-KOKU',icon:'fa-trophy',tone:'green',url:'modulaplikasi/Fi-SmartKoku.html?v=BB0115&pfm=BB0116-R2'},
    erph:{title:'Smart e-RPH',icon:'fa-book-open',tone:'green',url:'modulaplikasi/Fi-SmartERPH.html?v=V4.0-RC2&pfm=BB0116-R2&core=H06'},
    manual:{title:'e-Manual Pengurusan',icon:'fa-book-bookmark',tone:'blue',url:'modulaplikasi/e-ManualPengurusan.html?v=R14-HF2'},
    jadual:{title:'Fi-JadualWaktu',icon:'fa-calendar-days',tone:'green',url:'modulaplikasi/Fi-JadualWaktu.html?v=BB0122-R5&pfm=BB0116-R2'},
    jejak:{title:'Smart e-Jejak PdPc',icon:'fa-qrcode',tone:'blue',url:'modulaplikasi/Fi-SmartEJejak.html?pfm=BB0116-R2'},
    ssdm:{title:'SSDM Disiplin',icon:'fa-shield-halved',tone:'orange',url:'https://ssdm.moe.gov.my'},
    splkpm:{title:'SPLKPM Latihan',icon:'fa-graduation-cap',tone:'purple',url:'https://splkpm.moe.gov.my'},
    pajsk:{title:'PAJSK Kokurikulum',icon:'fa-trophy',tone:'green',url:null},
    hrmis:{title:'HRMIS / CRK',icon:'fa-id-card',tone:'rose',url:'https://hrmis2.ecomponent.my'},
    eminit:{title:'e-Minit & Tindakan',icon:'fa-envelope-open-text',tone:'blue',url:null},
    eprogram:{title:'e-Program',icon:'fa-calendar-check',tone:'green',url:null},
    profil:{title:'Profil Saya',icon:'fa-id-card',tone:'blue',url:'modulaplikasi/Fi-ProfilGuru.html?embed=1&v=3.2-bb0064&pfm=BB0116-R2'},
    efail:{title:'Smart e-Fail',icon:'fa-folder-open',tone:'blue',url:'modulaplikasi/Fi-SmartEFail.html?embed=1&v=3.1-bb0063&pfm=BB0116-R2'},
    eopr:{title:'Smart e-OPR',icon:'fa-file-lines',tone:'purple',url:'modulaplikasi/Fi-SmartEOPR.html?embed=1&v=2.2&pfm=BB0116-R2'},
    bertugas:{title:'Smart Tugasan Mingguan',icon:'fa-clipboard-check',tone:'green',url:'modulaplikasi/Fi-TugasanMingguan.html?v=V4.0-RC2-TM-H1'},
    relief:{title:'e-Relief',icon:'fa-person-circle-check',tone:'green',url:'modulaplikasi/Fi-eReliefGuru.html?v=BB0122-R5&pfm=BB0116-R2'},
    epbd:{title:'e-PBD',icon:'fa-chart-column',tone:'blue',url:null},
    tmk:{title:'PdPc Modul TMK',icon:'fa-computer',tone:'purple',url:null},
    kehadiran:{title:'Kehadiran Murid',icon:'fa-user-check',tone:'green',url:'modulaplikasi/Fi-KehadiranMurid.html?v=V4.0-RC1&pfm=BB0116-R2'},
    pengurusan_murid:{title:'Pengurusan Murid',icon:'fa-users-gear',tone:'green',url:'modulaplikasi/Fi-PendaftaranMurid.html?v=BB0117R2&pfm=BB0116-R2'},
    keberadaan:{title:'e-Keberadaan',icon:'fa-clipboard-user',tone:'blue',url:'modulaplikasi/Fi-KeberadaanGuru.html?pfm=BB0116-R2'},
    apdm:{title:'APDM',icon:'fa-users',tone:'blue',url:'https://apdm.moe.gov.my'},
    spbt:{title:'SPBT',icon:'fa-book',tone:'orange',url:null},
    rmt:{title:'RMT & Kesihatan',icon:'fa-heart-pulse',tone:'rose',url:null},
    beruniform:{title:'Unit Beruniform',icon:'fa-campground',tone:'green',url:null},
    kelab:{title:'Kelab & Persatuan',icon:'fa-icons',tone:'purple',url:null},
    sukan:{title:'Sukan & Permainan',icon:'fa-futbol',tone:'orange',url:null},
    bilik:{title:'Tempahan Bilik Khas',icon:'fa-door-open',tone:'blue',url:null},
    dokumen:{title:'Dokumen & Borang',icon:'fa-folder-open',tone:'blue',url:null}
  };
  const CATEGORY_MODULES={
    pentadbiran:['permission','keberadaan','manual','eminit','eprogram','eopr','efail','bertugas','hrmis'],
    kurikulum:['erph','jadual','jejak','epbd','tmk','relief','splkpm','eopr','efail'],
    hem:['pengurusan_murid','kehadiran','apdm','ssdm','spbt','rmt','eopr','efail'],
    kokurikulum:['koku_murid','koku','pajsk','eprogram','eopr','efail'],
    lain_lain:['bilik','dokumen','manual','splkpm']
  };
  const CATEGORY_BLURB={
    pentadbiran:'Lihat pelantikan, urusan rasmi dan laporan. Rekod tugasan akan muncul apabila modul berkaitan disambungkan.',
    kurikulum:'Semak jadual mingguan dan buka e-RPH untuk urusan pengajaran. Status pentaksiran akan disambungkan kemudian.',
    hem:'Urus tugas guru kelas dan kebajikan murid berdasarkan tanggungjawab yang ditetapkan.',
    kokurikulum:'Semak pelantikan dan akses modul pengurusan aktiviti sukan, kelab, persatuan serta unit beruniform.',
    lain_lain:'Pautan kepada sumber digital dan kemudahan sekolah yang merentas bidang.'
  };
  let fiManualAccessAllowed=false;
  const fiManualNavAllowed=()=>fiManualAccessAllowed||fiOprCanOpen(); // Navigation only; backend authorizes each action.
  const fiManualDesktop=()=>window.matchMedia('(min-width:768px)').matches;
  function fiManualSetAccess(value){
    const allowed=Boolean(value);
    if(fiManualAccessAllowed===allowed)return;
    fiManualAccessAllowed=allowed;
    document.body.classList.toggle('fi-manual-access',allowed);
    if(document.getElementById('home-modules'))renderShortcuts(activePage);
  }
  window.fiManualSetAccess=fiManualSetAccess;
  // Smart e-Jejak V1.7: LIVE rasmi for authenticated, active teachers, GB and GPK.
  // Separate privileges: QR/simulation are Admin only; history tab is GB/GPK/Admin.
  let fiJejakAllowed=false,fiJejakAdminAllowed=false,fiJejakRecordsAllowed=false,fiJejakAccessUid='',fiJejakRoleSnapshot=null;
  // BB-0064: cache RAM sahaja, dipisahkan mengikut identiti + peranan aktif.
  const fiProfileCacheRefresh=90000;
  let fiProfileCacheKey='',fiProfileCacheEpoch=0,fiProfileCacheWrite=0;
  const fiProfileCache=new Map();
  const fiAnnCache=window.FiModuleCacheCore?.create({ttl:90000})||{clear(){},get(){return null;},set(){return false;},async read(key,until,fetch,scope){if(!scope())throw Error('Sesi berubah.');const value=await fetch();if(!scope())throw Error('Sesi berubah.');return {value,source:'BACKEND'};}};
  function fiAnnCacheProof_(){
   const r=fiJejakRoleSnapshot,now=Date.now(),at=r?.checkedAt,until=r?.validUntil,key=fiProfileCacheIdentity_();
   if(!key||!fiJejakAdminAllowed||!Number.isSafeInteger(at)||!Number.isSafeInteger(until)||at>now||until<=now||until>at+45*60000)return null;
   return {key:key+'|'+String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'')+'|'+at+'|'+until,until};
  }
  // BB0105-P03A: short-lived RAM cache of the already authorised own boot/weekly summary.
  // Never a permission grant. Restore requires fresh server proof of both RC12H lease documents.
  const fiP03BootTTL=45000,fiP03BootMax=600000;
  let r42PolicyStamp=null;
  let fiP03BootEntry=null,fiP03BootEpoch=0,fiP03BootTimer=null;
  function fiP03Drop_(){fiP03BootEntry=null;fiP03BootEpoch++;if(fiP03BootTimer!==null){clearTimeout(fiP03BootTimer);fiP03BootTimer=null;}}
  function fiP03Date_(ms=Date.now()){return new Date(ms+8*3600000).toISOString().slice(0,10);}
  function fiP03Millis_(v){return typeof v?.toMillis==='function'?v.toMillis():NaN;}
  function fiP03Roles_(v){return Array.isArray(v)?JSON.stringify([...new Set(v)].sort()):'';}
  function fiP03Proof_(p,r,u,roles,now){
    const norm=v=>String(v||'').trim().toLowerCase();
    if(!u?.uid||!norm(u.email)||u.emailVerified!==true||p?.active!==true||r?.active!==true||norm(p.ownerEmail)!==norm(u.email)||norm(p.profile?.email)!==norm(u.email)||norm(r.ownerEmail)!==norm(u.email)||!fiJejakTeacherCategory(p.profile?.jawatan)||!roles||fiP03Roles_(r.roles)!==roles)return false;
    const a=fiP03Millis_(p.securityCheckedAt),b=fiP03Millis_(r.securityCheckedAt),x=fiP03Millis_(p.securityValidUntil),y=fiP03Millis_(r.securityValidUntil);
    return [a,b,x,y].every(Number.isSafeInteger)&&a===b&&a<=now&&x>now&&y>now&&x<=a+45*60000&&y<=a+45*60000;
  }
  function fiP03SafeBoot_(b){
    const fail=reason=>{console.info('[ERPH-PERF-P03B]',JSON.stringify({op:'summary-projection',reason}));return null;};
    const c=b?.context,v=b?.weekData,id=c?.viewer?.id;
    const display=b?.perf124Display===true&&c?.realAdmin!==true;
    if(!['ERPH-BB0108-R3','ERPH-BB0108-R4'].includes(b?.build)||(!display&&b.directWeekSafe!==true)||v?.days?.some(d=>d.status==='SUMBER BELUM SEDIA'||(d.lessons||[]).some(x=>x.pra||x.coPI||x.remedial||(!display&&(x.special||x.rphExempt))||(x.special&&x.special.programme!=='TRANSISI'))))return fail('DYNAMIC_WEEK');
    if(!id||typeof id!=='string'||c.test!==false||v?.viewScope!=='own'||!/^20\d{2}$/.test(b.year)||!b.selectedWeek||!Array.isArray(b.weeks)||!Array.isArray(v.days)||!Array.isArray(v.records)||!Array.isArray(v.history)||v.days.length>7||v.records.length>=250||v.history.length>=250||!Number.isFinite(v.clockMs)||b.weekError)return fail('STRUCTURE');
    const own=x=>Array.isArray(x?.teachers)&&x.teachers.includes(id);
    if(v.days.some(d=>!Array.isArray(d.lessons)||d.lessons.some(x=>!own(x)||x.mine!==true||x.record&&!own(x.record.lesson)))||[...v.records,...v.history].some(r=>!own(r.lesson)))return fail('OWNERSHIP');
    // Only the default boot week (current, next, or final school week on holidays).
    const today=fiP03Date_(),w=b.weeks.find(x=>x.tarikhMula<=today&&today<=x.tarikhTamat)||b.weeks.find(x=>x.tarikhMula>today)||b.weeks.at(-1);if(b.year!==today.slice(0,4)||!w||w.idTakwim!==b.selectedWeek||v.week?.idTakwim!==b.selectedWeek)return fail('DEFAULT_WEEK');
    try{
      const raw=JSON.stringify({...b,staff:[]},(key,value)=>{
        if(key==='review'||key==='archive')return undefined; // not needed by own summary; fetch exact record on demand
        if(/^(?:roster|pupils|pupilIds|murid|absentIds|reflection|content|audit|idToken|token|telefon|phone|noTelefon|noIc|ic|mykid|nric|kadPengenalan|alamat|address)$/i.test(key.replace(/[_ -]/g,'')))throw Error('PRIVATE_SHAPE');
        // Avoid caching likely IC/phone values in free-text fields. Not a substitute for a server projection.
        if(typeof value==='string'&&!/^(?:rph-)?[a-f0-9]{64}$/.test(value)&&/(?:^|[^0-9])(?:\d{6}[- ]?\d{2}[- ]?\d{4}|(?:\+?60|0)1\d[- ]?\d{7,8})(?:$|[^0-9])/.test(value))throw Error('PRIVATE_VALUE');
        return value;
      });
      if(raw.length>fiP03BootMax)return fail('SIZE');
      // Explicit allowlist for the RAM copy. Unknown fields are never carried across iframe lifetimes.
      const q=JSON.parse(raw),pick=(o,keys)=>Object.fromEntries(keys.split(' ').filter(k=>o&&Object.hasOwn(o,k)&&(o[k]===null||['string','number','boolean'].includes(typeof o[k]))).map(k=>[k,o[k]]));
      const strs=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'):[];
      const staff=o=>pick(o,'id name short category'),clock=o=>pick(o,'date time'),week=o=>({...pick(o,'idTakwim mingguKe tarikhMula tarikhTamat kumpulan'),days:(o?.days||[]).map(d=>pick(d,'date school status'))});
      const supervision=o=>o?pick(o,'source year asOf ready assignedToViewer myReviewer myReviewerName mapped'):null;
      const lesson=o=>({...pick(o,'date year version hash classId className classYear subjectId subjectName subjectCode start end key temporarySwap rphExempt'),...(o?.special?{special:pick(o.special,'mode theme activity programme component activityCode bankState')}:{}),teachers:strs(o?.teachers),teacherNames:strs(o?.teacherNames),...(Array.isArray(o?.originalTeachers)?{originalTeachers:strs(o.originalTeachers)}:{})});
      const lite=o=>o?{...pick(o,'id status revision submittedAt completedAt reflectionState pdpcState'),lesson:lesson(o.lesson)}:null;
      const day=o=>({...pick(o,'date status title'),excluded:(o.excluded||[]).map(x=>pick(x,'classId className reason slotCount mineSlotCount')),lessons:o.lessons.map(x=>({...lesson(x),mine:true,record:lite(x.record),timing:pick(x.timing,'earliest start end reflect canSubmit canReflect canComplete late warning')}))});
      const v=q.weekData;
      const projected={...pick(q,'build year selectedWeek myReviewer folderConfigured directWeekSafe operations108 pdpcAvailable perf124Display'),context:{...pick(q.context,'role test realAdmin clockMode admin gpk gb'),viewer:staff(q.context.viewer),clock:clock(q.context.clock),realClock:clock(q.context.realClock)},weeks:q.weeks.map(week),staff:(q.staff||[]).map(staff),subjects:(q.subjects||[]).map(x=>pick(x,'id name')),supervision:supervision(q.supervision),weekData:{...pick(v,'viewScope clockMs readSource policyDeferred117'),clock:clock(v.clock),week:week(v.week),supervision:supervision(v.supervision),days:v.days.map(day),records:v.records.map(lite),history:v.history.map(lite)}};
      return JSON.stringify(projected);
    }catch(e){return fail(['PRIVATE_SHAPE','PRIVATE_VALUE'].includes(e?.message)?e.message:'INVALID_SHAPE');}
  }
  function fiP03Remember_(b,key,epoch){
    if(!key||epoch!==fiP03BootEpoch||document.hidden)return false;
    let raw;try{raw=fiP03SafeBoot_(b);}catch(e){return false;}if(!raw){console.info('[ERPH-PERF-P03B]',JSON.stringify({op:'summary-cache',result:'REJECTED_SHAPE'}));return false;}
    if(fiP03BootTimer!==null)clearTimeout(fiP03BootTimer);
    const entry={key,at:Date.now(),date:fiP03Date_(),raw};fiP03BootEntry=entry;
    fiP03BootTimer=setTimeout(()=>{if(fiP03BootEntry===entry)fiP03Drop_();},fiP03BootTTL);return true;
  }
  function fiP03Hit_(key,now=Date.now()){
    const e=fiP03BootEntry;if(!e)return null;
    if(!key||e.key!==key||e.date!==fiP03Date_(now)||now<e.at||now-e.at>=fiP03BootTTL||document.hidden){fiP03Drop_();return null;}return e;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)fiP03Drop_();});
  window.addEventListener('pagehide',fiP03Drop_);
  function fiProfileCacheClear_(){fiAnnCache.clear();r42PolicyStamp=null;fiP03BInvalidate_();fiP03Drop_();fiProfileCache.clear();fiProfileCacheKey='';fiProfileCacheEpoch++;fiProfileCacheWrite++;}
  function fiProfileCacheIdentity_(){
    const u=window.FiAuthenticatedUser,d=fiJejakRoleSnapshot,norm=v=>String(v||'').trim().toLowerCase();
    if(!fiOprCanOpen()||!u?.uid||!norm(u.email)||d?.uid!==u.uid||norm(d.email)!==norm(u.email)||!Array.isArray(d.roles))return '';
    return JSON.stringify([u.uid,norm(u.email),[...new Set(d.roles)].sort()]);
  }
  function fiProfileCacheSync_(){
    const key=fiProfileCacheIdentity_();
    if(key!==fiProfileCacheKey){fiProfileCacheClear_();fiProfileCacheKey=key;}
    return key;
  }
  window.addEventListener('pagehide',fiProfileCacheClear_);
  let fiJejakView='monitor',fiJejakLivePending=null,fiJejakQuickCamera=null,fiJejakQuickPending=null,fiJejakMode='live',fiJejakFrameTimer=null;
  const fiJejakTeacherCategory=value=>/^(?:Guru (?:Besar|Akademik|BNK|Pemulihan|Pra ?Sekolah|Praktikal)|GB|GPK(?: (?:Pentadbiran|Hal Ehwal Murid|HEM|Ko ?kurikulum))?)$/i.test(String(value||'').trim());
  const fiJejakCanOpen=()=>fiJejakAllowed&&dashboardAuthenticated&&!!window.FiAuthenticatedUser&&fiJejakAccessUid===window.FiAuthenticatedUser.uid;
  const fiOprCanOpen=()=>fiJejakCanOpen();
  function fiJejakRefreshNav(){
    const allowed=fiJejakCanOpen(),button=$('fi-bottom-jejak');
    if(button)button.hidden=!allowed;
    document.body?.classList.toggle('fi-jejak-uat-access',allowed);
  }
  function fiJejakSetAccess(value,admin=false,records=false){
    const allow=Boolean(value),uid=allow?window.FiAuthenticatedUser?.uid||'':'';
    admin=allow&&Boolean(admin);records=allow&&(Boolean(records)||admin);
    const changed=fiJejakAllowed!==allow||fiJejakAccessUid!==uid||fiJejakAdminAllowed!==admin||fiJejakRecordsAllowed!==records;
    if(!allow||changed){
      if(changed||!allow)window.fiHemInvalidate?.();
      if(!allow||fiJejakAccessUid!==uid){r14CancelEntry();if(['manual','timetable'].includes($('fi-jadual-workspace-frame')?.dataset.r14Mode))closeFiJadualWorkspace(true);}
      fiProfileCacheClear_();
      fiJejakCloseQuick();closeOprWorkspace(true,true);closeJejakWorkspace(true);
      
    }
    fiJejakAllowed=allow;fiJejakAccessUid=uid;fiJejakAdminAllowed=admin;fiJejakRecordsAllowed=records;
    const previousProfileKey=fiProfileCacheKey;
    const nextProfileKey=fiProfileCacheSync_();
    if(previousProfileKey&&previousProfileKey!==nextProfileKey&&oprWorkspaceMode==='profil')closeOprWorkspace(true);
    fiJejakRefreshNav();
    fi123AccessChanged();
    if(changed&&document.getElementById('home-modules')){renderShortcuts(activePage);if(activePage!=='laman_utama')renderCategories(activePage);}
  }
  // The role and dashboard listeners can arrive in either order. Require both
  // for the SAME Firebase UID/email and only use the synced teacher category.
  function fiJejakSyncAccess(){
    const u=window.FiAuthenticatedUser,d=fiJejakRoleSnapshot,p=dashboardData?.profile;
    const norm=v=>String(v||'').trim().toLowerCase();
    const ok=Boolean(dashboardAuthenticated&&u&&d&&d.uid===u.uid&&norm(d.email)===norm(u.email)&&norm(p?.email)===norm(u.email)&&fiJejakTeacherCategory(p?.jawatan));
    const rs=ok?d.roles:[];
    fiJejakSetAccess(ok,rs.includes('ADMIN_SISTEM'),rs.some(x=>['GB','GPK','ADMIN_SISTEM'].includes(x)));
  }
  window.fiJejakSetRoleAccess=(u,doc)=>{
    const ready=Boolean(u?.uid&&u.email&&doc?.active===true&&String(doc.ownerEmail||'').trim().toLowerCase()===String(u.email).trim().toLowerCase()&&Array.isArray(doc.roles));
    if(!ready||fiJejakRoleSnapshot?.uid!==u.uid||fiP03Roles_(fiJejakRoleSnapshot?.roles)!==fiP03Roles_(doc.roles)||!Number.isFinite(fiP03Millis_(doc.securityValidUntil))||fiP03Millis_(doc.securityValidUntil)<=Date.now()){fiP03Drop_();fiP03BInvalidate_();}
    const nextChecked=fiP03Millis_(doc?.securityCheckedAt),nextUntil=fiP03Millis_(doc?.securityValidUntil);
    if(!ready||fiJejakRoleSnapshot?.checkedAt!==nextChecked||fiJejakRoleSnapshot?.validUntil!==nextUntil||fiP03Roles_(fiJejakRoleSnapshot?.roles)!==fiP03Roles_(doc?.roles))fiAnnCache.clear();
    fiJejakRoleSnapshot=ready?{uid:u.uid,email:u.email,roles:doc.roles.slice(),checkedAt:nextChecked,validUntil:nextUntil}:null;
    fiJejakSyncAccess();
  };
  window.fiJejakSetAccess=fiJejakSetAccess;
  window.matchMedia('(min-width:768px)').addEventListener?.('change',()=>{fiJejakRefreshNav();if(document.getElementById('home-modules'))renderShortcuts(activePage);fiV6Header();});

  let currentUser=null, dashboardData=null, activePage='laman_utama', activeDay=null, toastTimer=null;
  let dashboardAuthenticated=false, dashboardRequestPending=false;
  let resumeDone=false;
  const WORKSPACE_RESUME_KEY='SEMAKMUR_LAST_WORKSPACE_V2';
  function rememberWorkspace(kind){
    try{if(!dashboardAuthenticated||!currentUser?.email)return;localStorage.setItem(WORKSPACE_RESUME_KEY,JSON.stringify({email:String(currentUser.email).toLowerCase(),kind,at:Date.now()}));}catch(_e){}
  }
  function resumeLastWorkspace(){resumeDone=true;} // Fi: jangan buka modul sensitif secara automatik.
  // Utiliti asas yang dikongsi oleh semua fungsi Dashboard Fi.
  // Tidak tersedia dalam skop skrip HTML kerana Fi-DashboardGuru.js ialah ES module.
  const $=id=>document.getElementById(id);
  const escapeHtml=v=>String(v===null||v===undefined?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function nowMsia(){return new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kuala_Lumpur'}));}
  function dateText(d){return new Intl.DateTimeFormat('ms-MY',{weekday:'long',year:'numeric',month:'long',day:'numeric',timeZone:'Asia/Kuala_Lumpur'}).format(d);}
  function todayDay(){return DAY_NAMES[nowMsia().getDay()];}
  function showInfo(text){const el=$('toast');el.textContent=text;el.classList.remove('hidden');if(toastTimer) clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.add('hidden'),4800);}
  function setNotice(text){const el=$('service-notice');if(!text){el.classList.add('hidden');return;}el.textContent=text;el.classList.remove('hidden');}
  function fitName(){const el=$('header-user-name');if(!el)return;let size=window.innerWidth<768?21:26;el.style.fontSize=size+'px';while(el.scrollWidth>el.clientWidth+1 && size>13){size--;el.style.fontSize=size+'px';} }
  function initials(name){const parts=String(name||'G').trim().split(/\s+/).filter(Boolean);return (parts[0]?parts[0][0]:'G').toUpperCase();}
  function applyProfile(){
    const p=dashboardData?.profile||{};
    const name=p.namaPenuh||currentUser?.name||'Guru SeMAKMUR';
    const nick=p.namaSamaran||name;
    $('header-user-name').textContent=name;
    $('header-user-name').title=name;
    if($('opr-workspace')?.hidden===false)oprDesktopHeading(true,name);
    $('user-display-name').textContent=nick;
    $('user-email-display').textContent=p.email||currentUser?.email||'Akaun MOE';
    $('user-email-display').title=p.email||currentUser?.email||'';
    $('sidebar-avatar-initial').textContent=initials(nick);
    $('mobile-avatar-initial').textContent=initials(nick);
    const photo=String(p.gambarProfil||p.fotoUrl||currentUser?.picture||currentUser?.photoUrl||'').trim();
    // Foto pilihan hanya dimuatkan dari URL HTTPS, tanpa imej rekaan.
    const safePhoto=/^https:\/\/[^\s<>"']+$/i.test(photo)?photo:'';
    [['sidebar-avatar-photo','sidebar-avatar-initial'],['mobile-avatar-photo','mobile-avatar-initial']].forEach(pair=>{
      const img=$(pair[0]),fallback=$(pair[1]);
      img.hidden=true; fallback.hidden=false;
      if(safePhoto){img.onload=()=>{img.hidden=false;fallback.hidden=true;};img.onerror=()=>{img.hidden=true;fallback.hidden=false;};img.src=safePhoto;}
      else img.removeAttribute('src');
    });
    $('profile-fullname').value=name;
    $('profile-nickname').value=p.namaSamaran||'';
    $('profile-phone').value=p.telefon||'';
    $('profile-email').value=p.email||currentUser?.email||'';
    const roles=dashboardData?.peranan||[];
    $('profile-role-summary').textContent=roles.length?roles.length+' pelantikan berkaitan anda.':'Tiada pelantikan aktif yang dipaparkan.';
    requestAnimationFrame(fitName);
  }
  function bolehUrusJadual(){
    // Tiada sesi Apps Script untuk Fi.
    if(fiManualAccessAllowed || (currentUser && currentUser.is_admin===true))return true;
    // Navigation only; the server independently enforces the exact Pra/Pemulihan assignment.
    const p=dashboardData?.profile,u=window.FiAuthenticatedUser;if(dashboardAuthenticated&&u?.uid&&u.email&&String(p?.email||'').trim().toLowerCase()===String(u.email).trim().toLowerCase()&&/^GURU\s+(?:PRASEKOLAH|PEMULIHAN)$/i.test(String(p?.jawatan||'').trim()))return true;
    const roles=dashboardData?.peranan||[];
    return roles.some(r=>/penyelaras\s+jadual\s+waktu/i.test([r.peranan,r.jawatankuasa,r.skop].filter(Boolean).join(' ')));
  }
  function openErphWorkspace(){if(fi123GuardNav_('other'))return;
    showInfo('e-RPH masih menggunakan platform lama dan belum dimasukkan ke Fi V4.');
  }
  function closeErphWorkspace(keepHash) {
    const pane=$('erph-workspace');
    if (!pane || pane.hidden) return;
    pane.hidden=true;
    pane.classList.remove('is-open');
    skhDesktopHeading(false);
    $('page-scroll').classList.remove('hidden');
    if (!keepHash)rememberWorkspace('laman_utama');
    if (!keepHash && location.hash==='#erph' && history.replaceState) history.replaceState(null,'',location.pathname+location.search);
  }
  // V4.2: hanya header Desktop bertukar apabila modul Kehadiran dibuka.
  let skhDesktopHeadingBefore=null;
  function skhDesktopHeading(active){
    if(window.matchMedia('(max-width:767px)').matches)return;
    const a=$('greeting-text'),b=$('header-user-name');if(!a||!b)return;
    if(active){
      if(!skhDesktopHeadingBefore)skhDesktopHeadingBefore={greeting:a.textContent,name:b.textContent,title:b.title};
      a.textContent='Hal Ehwal Murid';b.textContent=fiV8AttendanceSection==='semakan'?'Semakan Kehadiran':'Smart Kehadiran Murid';b.title=b.textContent;
    } else if(skhDesktopHeadingBefore){
      a.textContent=skhDesktopHeadingBefore.greeting;
      b.textContent=skhDesktopHeadingBefore.name;
      b.title=skhDesktopHeadingBefore.title;
      skhDesktopHeadingBefore=null;
    }
  }
  // Butang breadcrumb dalam iframe: buka halaman utama melalui kawalan dashboard.
  window.addEventListener('message',function(e){
    if(e.origin!==location.origin || e.source!==$('kehadiran-workspace-frame')?.contentWindow)return;
    if(e.data?.type==='SEMAKMUR_ATTENDANCE_BACK'){
      closeKehadiranWorkspace();switchMainMenu('laman_utama');
    }
  });
  // Fi V2.1: pantulkan klik dengan segera, kemudian sahkan sesi rasmi tanpa menyekat UI.
  // iframe hanya dimuatkan selepas pengesahan rasmi berjaya; backend masih menyemak setiap simpanan.
  let fiKehadiranOpenSerial=0;
  // R4.3: reuse existing Dashboard listeners; no extra reads to invalidate attendance RAM.
  // SICA: reuse the server-confirmed Dashboard identity pair. Never copy student data or tokens.
  let fiSicaVerifiedUser_=()=>null;
  const fiSicaProof=new Map(),fiSicaMetrics=new Map();let sica2Relief=null;let fiSicaOwner='',fiSicaVersion=0,fiSicaScopeVersion=0,fiSicaTimer=0;
  const fiSicaMs=v=>typeof v?.toMillis==='function'?v.toMillis():NaN;
  function fiSicaInvalidate(uid){$('kehadiran-workspace-frame')?.contentWindow?.postMessage({type:'semakmur-fi-attendance-invalidate',uid},location.origin);for(const id of ['keberadaan','relief'])$(id+'-workspace-frame')?.contentWindow?.postMessage({type:'semakmur-fi-core-invalidate',uid},location.origin);}
  function fiSicaClear(){const uid=fiSicaOwner;fiSicaOwner='';sica2Relief=null;fiSicaProof.clear();fiSicaMetrics.clear();++fiSicaVersion;++fiSicaScopeVersion;clearTimeout(fiSicaTimer);if(uid)fiSicaInvalidate(uid);}
  function fiSicaPair(uid,email){
    if(fiSicaOwner!==uid||window.FiAuthenticatedUser?.uid!==uid||window.FiAuthenticatedUser?.email!==email)return null;
    const p=fiSicaProof.get('profile')?.value,r=fiSicaProof.get('role')?.value,now=Date.now();
    if(!p||!r||p.ownerEmail!==email||r.ownerEmail!==email||p.checkedAt!==r.checkedAt||p.checkedAt>now||Math.min(p.validUntil,r.validUntil)<=now)return null;
    return {uid,email,scopeVersion:fiSicaScopeVersion,profile:JSON.parse(JSON.stringify(p)),role:JSON.parse(JSON.stringify(r)),until:Math.min(p.validUntil,r.validUntil)};
  }
  function fiSicaSchedule(){clearTimeout(fiSicaTimer);const p=fiSicaProof.get('profile')?.value,r=fiSicaProof.get('role')?.value;
    const end=Math.min(p?.validUntil||Infinity,r?.validUntil||Infinity);if(Number.isFinite(end))fiSicaTimer=setTimeout(()=>{if(end<=Date.now())fiSicaClear();else fiSicaSchedule();},Math.max(1,end-Date.now()));}
  window.fiAtt43ProofUpdate=function(kind,uid,data){
    if(!['profile','role'].includes(kind)||!uid||window.FiAuthenticatedUser?.uid!==uid)return;
    if(fiSicaOwner!==uid){fiSicaClear();fiSicaOwner=uid;}
    const email=window.FiAuthenticatedUser.email,checked=fiSicaMs(data?.securityCheckedAt),until=fiSicaMs(data?.securityValidUntil),now=Date.now();
    const valid=data?.active===true&&data.ownerEmail===email&&Number.isSafeInteger(checked)&&Number.isSafeInteger(until)&&checked<=now&&until>now&&until<=checked+2700000&&(kind==='role'?Array.isArray(data.roles)&&data.roles.every(x=>typeof x==='string'):data.profile?.email===email&&typeof data.profile.jawatan==='string');
    const old=fiSicaProof.get(kind),signature=valid?JSON.stringify(kind==='role'?{roles:data.roles.slice().sort()}:{category:data.profile.jawatan,day:data.dayKey,peranan:data.peranan||[],jadual:data.jadual||[],jadualTersedia:data.jadualTersedia===true,cuti:data.cutiHariIni||null,takwim:data.takwimCore||null}):'DENIED';
    const value=!valid?null:kind==='role'?{active:true,ownerEmail:email,checkedAt:checked,validUntil:until,roles:data.roles.slice()}:{active:true,ownerEmail:email,checkedAt:checked,validUntil:until,profile:{email,jawatan:data.profile.jawatan,namaPenuh:String(data.profile.namaPenuh||''),namaSamaran:String(data.profile.namaSamaran||'')},peranan:(Array.isArray(data.peranan)?data.peranan:[]).map(x=>({peranan:String(x.peranan||''),jawatankuasa:String(x.jawatankuasa||''),skop:String(x.skop||'')})),scheduleAvailable:data.jadualTersedia===true,schedule:(Array.isArray(data.jadual)?data.jadual:[]).slice(0,150).map(x=>({hari:String(x.hari||''),kelas:String(x.kelas||''),mula:String(x.mula||''),tamat:String(x.tamat||'')})),calendar:data.takwimCore?.disahkan===true?{date:data.takwimCore.asOfDate,school:data.takwimCore.day?.school===true,weeks:(Array.isArray(data.takwimCore.weeks)?data.takwimCore.weeks:[]).slice(0,60).map(x=>({id:String(x.idTakwim||''),label:String(x.mingguKe||''),from:x.tarikhMula,to:x.tarikhTamat}))}:null};
    fiSicaProof.set(kind,{signature,value});++fiSicaVersion;fiSicaSchedule();
    if((old&&old.signature!==signature)||!valid&&old?.signature!=='DENIED'){++fiSicaScopeVersion;fiSicaInvalidate(uid);}
  };
  function fiSicaFrame(uid,source){try{return !!uid&&uid===window.FiAuthenticatedUser?.uid&&source?.parent===window&&source.location.origin===location.origin&&$('kehadiran-workspace-frame')?.contentWindow===source;}catch(_){return false;}}
  // Context for registered same-origin module frames. Read-only UI hints, not grants.
  function sica2ModuleFrame(uid,source){try{return !!uid&&uid===window.FiAuthenticatedUser?.uid&&source?.parent===window&&source.location.origin===location.origin&&['kehadiran','keberadaan','relief','tugasan','fi-jadual','pengurusan-murid','jejak','erph','opr','opr-erph-keepalive'].some(id=>$(id+'-workspace-frame')?.contentWindow===source||id==='opr-erph-keepalive'&&$('opr-erph-keepalive-frame')?.contentWindow===source);}catch(_){return false;}}
  function sica2ContextCurrent(uid,source){const u=fiSicaVerifiedUser_();if(!sica2ModuleFrame(uid,source)||u?.uid!==uid||u.emailVerified!==true)return null;const c=fiSicaPair(uid,u.email);if(!c)return null;const date=fiSicaClock.date(Date.now()),day=['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'][new Date(date+'T12:00:00Z').getUTCDay()];
   const p=c.profile,cal=p.calendar,classes=p.scheduleAvailable&&cal?.date===date&&cal.school?p.schedule.filter(x=>x.hari.trim().toLowerCase()===day.toLowerCase()).map(x=>x.kelas):[];
   if(cal?.date===date&&cal.school&&sica2Relief?.uid===uid&&sica2Relief.date===date)classes.push(...sica2Relief.classes);
   return {uid,date,until:c.until,scopeVersion:c.scopeVersion,roles:c.role.roles,appointments:p.peranan,calendar:cal,classes:[...new Set(classes.map(x=>String(x).trim()).filter(Boolean))],scheduleReady:p.scheduleAvailable&&cal?.date===date,reliefReady:sica2Relief?.uid===uid&&sica2Relief.date===date};
  }
  function sica2ProofSnapshots(uid,source){const u=fiSicaVerifiedUser_();if(!sica2ModuleFrame(uid,source)||u?.uid!==uid||u.emailVerified!==true)return null;const c=fiSicaPair(uid,u.email);if(!c)return null;const wrap=d=>{const v={...d,securityCheckedAt:{toMillis:()=>d.checkedAt},securityValidUntil:{toMillis:()=>d.validUntil}};return {exists:()=>true,metadata:{fromCache:false,hasPendingWrites:false},data:()=>v};};return [wrap(c.profile),wrap(c.role)];}
  // Existing public relief subscription feeds the same memory-only context.
  window.fiSica2ReliefUpdate=(uid,date,rows)=>{if(uid!==window.FiAuthenticatedUser?.uid)return;sica2Relief=Array.isArray(rows)?{uid,date,classes:rows.filter(r=>r?.replacementUid===uid&&r.status==='DIAGIH').map(r=>String(r.className||r.classId||''))}:null;};
  // CORE clock is a UI policy only. All official writes retain server-side time checks.
  const fiSicaClock=Object.freeze({date:ms=>new Date(ms+28800000).toISOString().slice(0,10),beforeSeven:ms=>new Date(ms+28800000).getUTCHours()<7});
  window.FiIntelligentCore=Object.freeze({version:'SICA-P02',clock:fiSicaClock,contextCurrent:sica2ContextCurrent,proofSnapshots:sica2ProofSnapshots,metric(uid,source,op,kind,ms){if(!fiSicaFrame(uid,source)||typeof op!=='string'||typeof kind!=='string'||!Number.isFinite(ms)||ms<0)return;const key=op+'|'+kind;if(key.length>100||!fiSicaMetrics.has(key)&&fiSicaMetrics.size>=128)return;const prev=fiSicaMetrics.get(key)||{count:0,ms:0};fiSicaMetrics.set(key,{count:prev.count+1,ms:prev.ms+ms});},metrics:()=>Object.fromEntries([...fiSicaMetrics].map(([k,v])=>[k,{...v}]))});
  let fiOfficialWarmStarted=false;
  function fiKehadiranStatus(title,message,isError=false){
    const overlay=$('fi-kehadiran-loading'); if(!overlay)return;
    overlay.hidden=false;
    overlay.classList.toggle('is-error',Boolean(isError));
    $('fi-kehadiran-loading-title').textContent=title;
    $('fi-kehadiran-loading-message').textContent=message;
    $('fi-kehadiran-retry').hidden=!isError;
  }
  function fiKehadiranFrameReady(){
    const pane=$('kehadiran-workspace'),frame=$('kehadiran-workspace-frame');
    if(!pane||!frame||!frame.getAttribute('src'))return;
    frame.dataset.fiDomLoaded='1';
    frame.contentWindow?.postMessage({type:'semakmur-fi-request-screen'},location.origin);
    // R4.2: never trap teacher behind the shell overlay. Child owns its own loading/error states.
    if(!pane.hidden)$('fi-kehadiran-loading').hidden=true;
  }
  function fiKehadiranMuatkan(serial){
    const pane=$('kehadiran-workspace'),frame=$('kehadiran-workspace-frame');
    if(!pane||!frame||pane.hidden||serial!==fiKehadiranOpenSerial)return;
    if(frame.dataset.fiReady==='1'){
      $('fi-kehadiran-loading').hidden=true;
      return;
    }
    fiKehadiranStatus('Memuatkan…','Sila tunggu sebentar.');
    if(!frame.getAttribute('src')){
      frame.setAttribute('src','modulaplikasi/Fi-KehadiranMurid.html?embed=1&v=LIVE-L2&pfm=BB0116-R2'+(fi123Locked()?'&sim123=1':''));
    }
  }
  function fiKehadiranSesiLatar(){ /* Fi V4: Firebase Auth sudah menyediakan sesi; tiada Apps Script. */ }
  function openKehadiranWorkspace(){if(fi123GuardNav_('kehadiran'))return;
    closeOprWorkspace(true);closeJejakWorkspace(true);
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    if(!dashboardAuthenticated || !window.FiAuthenticatedUser){
      showInfo('Akses Dashboard sedang disahkan. Sila cuba sebentar lagi.');return;
    }
    closeErphWorkspace(true);
    closeKeberadaanWorkspace(true);closeReliefWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);closePengurusanMuridWorkspace(true);
    closeMobileMenu();
    const pane=$('kehadiran-workspace'),frame=$('kehadiran-workspace-frame');
    if(!pane||!frame)return;
    const serial=++fiKehadiranOpenSerial;
    // Synchronous: tunjuk ruang serta-merta sebelum membuat apa-apa permintaan rangkaian.
    $('page-scroll').classList.add('hidden');
    pane.hidden=false;
    pane.classList.add('is-open');
    skhDesktopHeading(true);
    rememberWorkspace('kehadiran');
    if(history.replaceState)history.replaceState(null,'',location.pathname+location.search+'#kehadiran');
    fiKehadiranStatus('Membuka Smart Kehadiran…','Memaparkan kelas dan murid daripada Firebase.');
    // Fi V4: Firebase-only, mula iframe serta-merta; Firestore Rules melindungi rekod.
    fiKehadiranMuatkan(serial);fiV6AttendanceDetail=false;fiV8AttendanceSection='rekod';fiV6Header();
    if(frame.dataset.fiReady==='1')frame.contentWindow?.postMessage({type:'semakmur-fi-request-screen'},location.origin);
  }
  function closeKehadiranWorkspace(keepHash){
    ++fiKehadiranOpenSerial; // Batalkan sambungan UI jika pengguna sudah menekan Kembali.
    const pane=$('kehadiran-workspace');
    if(!pane||pane.hidden)return;
    pane.hidden=true;
    pane.classList.remove('is-open');
    skhDesktopHeading(false);
    $('page-scroll').classList.remove('hidden');
    if(!keepHash)rememberWorkspace('laman_utama');
    if(!keepHash && location.hash==='#kehadiran' && history.replaceState)history.replaceState(null,'',location.pathname+location.search);
    fiV6AttendanceDetail=false;fiV8AttendanceSection='rekod';fiV6Header();
  }
  // V6.5 e-Keberadaan: dashboard owns navigation, app iframe owns Firestore logic.
  let kbDesktopHeadingBefore=null;
  function kbDesktopHeading(active){
    if(window.matchMedia('(max-width:767px)').matches)return;
    const a=$('greeting-text'),b=$('header-user-name');if(!a||!b)return;
    if(active){
      if(!kbDesktopHeadingBefore)kbDesktopHeadingBefore={greeting:a.textContent,name:b.textContent,title:b.title};
      a.textContent='Pentadbiran';b.textContent='Smart Keberadaan';b.title='Smart Keberadaan';
    }else if(kbDesktopHeadingBefore){
      a.textContent=kbDesktopHeadingBefore.greeting;b.textContent=kbDesktopHeadingBefore.name;
      b.title=kbDesktopHeadingBefore.title;kbDesktopHeadingBefore=null;
    }
  }
  function kbWorkspaceStatus(title,message,isError=false){
    const overlay=$('fi-keberadaan-loading');if(!overlay)return;
    overlay.hidden=false;overlay.classList.toggle('is-error',isError);
    $('fi-keberadaan-loading-title').textContent=title;
    $('fi-keberadaan-loading-message').textContent=message;
    $('fi-keberadaan-retry').hidden=!isError;
  }
  function openCurrentMobileModule(){
    if(!$('fi-jadual-workspace').hidden)return;
    if(r42ErphActive()){if(!fiP03BPending)try{oprActiveFrame_()?.contentWindow?.FiERPHWorkspace?.summary?.();}catch(_){}return;}
    if(!$('opr-workspace').hidden){openOprWorkspace(oprWorkspaceMode);return;}
    if(!$('keberadaan-workspace').hidden)openKeberadaanWorkspace();
    else openKehadiranWorkspace();
  }
  function openKeberadaanWorkspace(){if(fi123GuardNav_('keberadaan'))return;
    closeOprWorkspace(true);closeJejakWorkspace(true);
    if(!dashboardAuthenticated||!window.FiAuthenticatedUser){
      showInfo('Akses Dashboard sedang disahkan. Sila cuba sebentar lagi.');return;
    }
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    closeErphWorkspace(true);closeKehadiranWorkspace(true);closeReliefWorkspace(true);closePengurusanMuridWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);closeMobileMenu();
    const pane=$('keberadaan-workspace'),frame=$('keberadaan-workspace-frame');
    if(!pane||!frame)return;
    $('page-scroll').classList.add('hidden');pane.hidden=false;pane.classList.add('is-open');
    kbDesktopHeading(true);rememberWorkspace('keberadaan');
    if(history.replaceState)history.replaceState(null,'',location.pathname+location.search+'#keberadaan');
    if(frame.dataset.fiReady==='1'){
      $('fi-keberadaan-loading').hidden=true;
    }else{
      kbWorkspaceStatus('Membuka e-Keberadaan…','Menyediakan borang dan status akaun MOE.');
      if(!frame.getAttribute('src'))frame.setAttribute('src',('modulaplikasi/Fi-KeberadaanGuru.html?embed=1&v=BB0123-R2&pfm=BB0116-R2'+(fi123Locked()?'&sim123=1':'')));
    }
    fiV6Header();
  }
  function retryKeberadaanWorkspace(){
    const frame=$('keberadaan-workspace-frame');if(!frame)return;
    frame.dataset.fiReady='0';kbWorkspaceStatus('Memuat semula e-Keberadaan…','Menjalankan semula semakan Firebase.');
    frame.setAttribute('src','modulaplikasi/Fi-KeberadaanGuru.html?embed=1&v=BB0123-R2&pfm=BB0116-R2&retry='+Date.now()+(fi123Locked()?'&sim123=1':''));
  }
  function closeKeberadaanWorkspace(keepHash){
    const pane=$('keberadaan-workspace');if(!pane||pane.hidden)return;
    pane.hidden=true;pane.classList.remove('is-open');kbDesktopHeading(false);
    $('page-scroll').classList.remove('hidden');
    if(!keepHash){rememberWorkspace('laman_utama');
      if(location.hash==='#keberadaan'&&history.replaceState)history.replaceState(null,'',location.pathname+location.search);}
    fiV6Header();
  }
  function reliefWorkspaceStatus(title,message,error=false){
    const overlay=$('fi-relief-loading');if(!overlay)return;
    overlay.hidden=false;overlay.classList.toggle('is-error',error);
    $('fi-relief-loading-title').textContent=title;
    $('fi-relief-loading-message').textContent=message;
    $('fi-relief-retry').hidden=!error;
  }
  function retryReliefWorkspace(){
    const frame=$('relief-workspace-frame');if(!frame)return;
    frame.dataset.fiReady='0';
    reliefWorkspaceStatus('Memuat semula e-Relief…','Menyemak semula sesi dan jadual.');
    frame.src='modulaplikasi/Fi-eReliefGuru.html?embed=1&pfm=BB0116-R2&retry='+Date.now()+(fi123Locked()?'&sim123=1':'');
  }
  window.retryReliefWorkspace=retryReliefWorkspace;
  function openReliefWorkspace(){if(fi123GuardNav_('relief'))return;
    closeOprWorkspace(true);closeJejakWorkspace(true);
    if(!dashboardAuthenticated||!window.FiAuthenticatedUser){showInfo('Akses Dashboard belum disahkan.');return;}
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    closeErphWorkspace(true);closeKehadiranWorkspace(true);closeKeberadaanWorkspace(true);closePengurusanMuridWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);closeMobileMenu();
    const pane=$('relief-workspace'),frame=$('relief-workspace-frame');if(!pane||!frame)return;
    $('page-scroll').classList.add('hidden');pane.hidden=false;pane.classList.add('is-open');
    rememberWorkspace('relief');
    if(history.replaceState)history.replaceState(null,'',location.pathname+location.search+'#relief');
    if(frame.dataset.fiReady==='1')$('fi-relief-loading').hidden=true;
    else reliefWorkspaceStatus('Membuka Smart e-Relief…','Menyemak akaun dan memuatkan jadual relief.');
    if(!frame.getAttribute('src'))frame.src='modulaplikasi/Fi-eReliefGuru.html?embed=1&v=BB0123-R2&pfm=BB0116-R2'+(fi123Locked()?'&sim123=1':'');
    fiV6Header();
  }
  function closeReliefWorkspace(keepHash){
    const pane=$('relief-workspace');if(!pane||pane.hidden)return;
    pane.hidden=true;pane.classList.remove('is-open');$('page-scroll').classList.remove('hidden');
    if(!keepHash&&location.hash==='#relief'&&history.replaceState)history.replaceState(null,'',location.pathname+location.search);
    fiV6Header();
  }
  window.closeReliefWorkspace=closeReliefWorkspace;
  // V5.3.4: e-Tugasan Mingguan menggunakan iframe Dashboard seperti e-Relief.
  let tmH1Watchdog=null;
  function tmH1Stop(){clearTimeout(tmH1Watchdog);tmH1Watchdog=null;}
  function tmH1Watch(){tmH1Stop();tmH1Watchdog=setTimeout(()=>{const pane=$('tugasan-workspace'),frame=$('tugasan-workspace-frame');if(pane?.hidden||frame?.dataset.fiReady==='1')return;console.warn('[TM-RC2-H1] workspace-timeout');tugasanWorkspaceStatus('Tugasan Mingguan belum bersedia','Modul belum menghantar pengesahan siap. Cuba muat semula atau semak Console TM-RC2-H1.',true);},35000);}
  function tugasanWorkspaceStatus(title,message,isError=false){
    const overlay=$('fi-tugasan-loading');if(!overlay)return;
    overlay.hidden=false;overlay.classList.toggle('is-error',isError);
    $('fi-tugasan-loading-title').textContent=title;
    $('fi-tugasan-loading-message').textContent=message;
    $('fi-tugasan-retry').hidden=!isError;
  }
  function openTugasanWorkspace(){if(fi123GuardNav_('tugasan'))return;
    closeOprWorkspace(true);closeJejakWorkspace(true);
    if(!dashboardAuthenticated||!window.FiAuthenticatedUser){showInfo('Akses Dashboard belum disahkan.');return;}
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    closeErphWorkspace(true);closeKehadiranWorkspace(true);closeKeberadaanWorkspace(true);
    closeReliefWorkspace(true);closePengurusanMuridWorkspace(true);closeFiJadualWorkspace(true);closeMobileMenu();
    const pane=$('tugasan-workspace'),frame=$('tugasan-workspace-frame');if(!pane||!frame)return;
    if(fiV6Mobile()&&!fi123Locked()){const year=String(nowMsia().getFullYear());if(frame.dataset.tmOfficialYear!==year){frame.dataset.fiReady='0';frame.removeAttribute('src');frame.dataset.tmOfficialYear=year;}}
    $('page-scroll').classList.add('hidden');pane.hidden=false;pane.classList.add('is-open');
    rememberWorkspace('bertugas');
    if(history.replaceState)history.replaceState(null,'',location.pathname+location.search+'#bertugas');
    if(frame.dataset.fiReady==='1')$('fi-tugasan-loading').hidden=true;
    else tugasanWorkspaceStatus('Membuka e-Tugasan Mingguan…','Mengesahkan akaun MOE dan memuatkan minggu bertugas.');
    if(frame.dataset.fiReady!=='1')tmH1Watch();
    if(!frame.getAttribute('src'))frame.src='modulaplikasi/Fi-TugasanMingguan.html?embed=1&v=R14-HF2'+(fi123Context()?'&sim123=1':'');
    fiV6Header();
  }
  function closeTugasanWorkspace(keepHash){tmH1Stop();
    const pane=$('tugasan-workspace');if(!pane||pane.hidden)return;
    pane.hidden=true;pane.classList.remove('is-open');$('page-scroll').classList.remove('hidden');
    if(!keepHash){rememberWorkspace('laman_utama');
      if(location.hash==='#bertugas'&&history.replaceState)history.replaceState(null,'',location.pathname+location.search);}
    fiV6Header();
  }
  function retryTugasanWorkspace(){
    const frame=$('tugasan-workspace-frame');if(!frame)return;
    frame.dataset.fiReady='0';tugasanWorkspaceStatus('Memuat semula e-Tugasan Mingguan…','Mengesahkan sesi semula.');
    tmH1Watch();frame.src='modulaplikasi/Fi-TugasanMingguan.html?embed=1&v=R14-HF2&refresh='+Date.now()+(fi123Context()?'&sim123=1':'');
  }
  window.closeTugasanWorkspace=closeTugasanWorkspace;
  window.retryTugasanWorkspace=retryTugasanWorkspace;
  // Fi-JadualWaktu — navigasi selaras e-Tugasan, tanpa tab baharu.
  let fiJadualWatchdog=null;
  function fiJadualStopWatchdog(){if(fiJadualWatchdog){clearTimeout(fiJadualWatchdog);fiJadualWatchdog=null;}}
  let r14EntryPending=null,r14Initial=null;
  function r14ModuleTitle(mode){return mode==='manual'?'e-Manual Pengurusan':'Jadual Waktu';}
  function r14Popup(message){const msg=String(message||'Akses modul belum disahkan.').slice(0,260);if(window.FiDialogCore?.result)void window.FiDialogCore.result('error','Akses modul',msg);else showInfo(msg);}
  function r14CancelEntry(){r14EntryPending=null;r14Initial=null;}
  function r14ActorOk(uid){return !!(dashboardAuthenticated&&fiOprCanOpen()&&auth?.currentUser?.uid===uid&&window.FiAuthenticatedUser?.uid===uid&&auth.currentUser.emailVerified===true&&!fi123Locked());}
  function r14FrameScope(kind,uid,source){const pane=$('fi-jadual-workspace'),f=$('fi-jadual-workspace-frame');return !!(r14ActorOk(uid)&&pane&&!pane.hidden&&f?.contentWindow===source&&f.dataset.r14Mode===kind&&f.dataset.r14Uid===uid);}
  function r14TakeInitial(kind,uid,source){const x=r14Initial;if(!x||x.kind!==kind||x.uid!==uid||!r14FrameScope(kind,uid,source))return null;r14Initial=null;return x.data;}
  function r14Local(){return ['http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin);}
  async function r14OpenRead(kind){
    const uid=window.FiAuthenticatedUser?.uid;
    if(!r14ActorOk(uid)){r14Popup('Akses staf belum disahkan.');return;}
    const activeFrame=$('fi-jadual-workspace-frame');if(!$('fi-jadual-workspace')?.hidden&&activeFrame?.dataset.r14Mode===kind&&activeFrame.dataset.r14Uid===uid&&activeFrame.dataset.fiReady==='1')return;
    if(r14EntryPending?.kind===kind&&r14EntryPending.uid===uid)return;
    const intent={kind,uid};r14EntryPending=intent;r14Initial=null;
    const scope=()=>r14EntryPending===intent&&r14ActorOk(uid);
    // Keep dashboard visible; fetch the actual first projection (not a second authorization request).
    showInfo('Menyemak akses '+r14ModuleTitle(kind)+'…');
    try{const data=await fiR14ReadWire_(kind,kind==='manual'?{}:{mode:'current'},uid,scope);if(!scope())return;
      r14EntryPending=null;openFiJadualWorkspace(kind,data);
    }catch(e){if(scope())r14Popup(e.message);}
    finally{if(r14EntryPending===intent)r14EntryPending=null;}
  }
  function fiJadualStartWatchdog(){
    fiJadualStopWatchdog();
    fiJadualWatchdog=setTimeout(()=>{
      const pane=$('fi-jadual-workspace'),frame=$('fi-jadual-workspace-frame');
      if(pane?.hidden||frame?.dataset.fiReady==='1')return;
      fiJadualWorkspaceStatus(r14ModuleTitle(frame?.dataset.r14Mode)+' belum dapat dibuka',
        'Modul tidak menghantar pengesahan siap. Semak sambungan Fi-Sync atau cuba muat semula.',true);
    },['manual','timetable'].includes($('fi-jadual-workspace-frame')?.dataset.r14Mode)?65000:390000); // retain generator timeout; bound read-only startup
  }
  function fiJadualWorkspaceStatus(title,msg,isError=false){
    const overlay=$('fi-jadual-loading');if(!overlay)return;
    overlay.hidden=false;overlay.classList.toggle('is-error',isError);
    $('fi-jadual-loading-title').textContent=title;
    $('fi-jadual-loading-message').textContent=msg;
    $('fi-jadual-retry').hidden=!isError;
  }
  function openFiJadualWorkspace(readMode='',initial=null){if(fi123GuardNav_('other'))return;
    if(!dashboardAuthenticated||!window.FiAuthenticatedUser){r14Popup('Akses Fi belum disahkan.');return;}
    if(!readMode&&(!bolehUrusJadual()||r14Local()&&!fiJejakAdminAllowed))readMode='timetable';
    if(readMode&&!initial){void r14OpenRead(readMode);return;}
    if(readMode&&!r14ActorOk(window.FiAuthenticatedUser.uid)){r14Popup('Akses staf belum disahkan.');return;}
    closeOprWorkspace(true);closeJejakWorkspace(true);
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    closeErphWorkspace(true);closeKehadiranWorkspace(true);closeKeberadaanWorkspace(true);
    closeReliefWorkspace(true);closeTugasanWorkspace(true);closePengurusanMuridWorkspace(true);closeMobileMenu();
    const pane=$('fi-jadual-workspace'),frame=$('fi-jadual-workspace-frame');if(!pane||!frame)return;
    const mode=readMode||'manager',uid=window.FiAuthenticatedUser.uid,title=r14ModuleTitle(mode);
    const manual=mode==='manual';pane.dataset.r14Mode=mode;pane.setAttribute('aria-label','Ruang kerja '+title);frame.title=title;
    $('page-scroll').classList.add('hidden');pane.hidden=false;pane.classList.add('is-open');
    rememberWorkspace(manual?'manual':'jadual');
    if(history.replaceState)history.replaceState(null,'',location.pathname+location.search+(manual?'#fi-manual':'#fi-jadual'));
    if(readMode){r14Initial={kind:mode,uid,data:initial};frame.dataset.fiReady='0';frame.dataset.r14Mode=mode;frame.dataset.r14Uid=uid;
      frame.src='modulaplikasi/Fi-R14TeacherRead.html?mode='+mode+'&v=R14-HF1';
    }else if(frame.dataset.r14Mode!==mode||frame.dataset.r14Uid!==uid||!frame.getAttribute('src')){
      frame.dataset.fiReady='0';frame.dataset.r14Mode=mode;frame.dataset.r14Uid=uid;frame.src='modulaplikasi/Fi-JadualWaktu.html?embed=1&v=BB0122-R5&pfm=BB0116-R2';
    }
    if(frame.dataset.fiReady==='1')$('fi-jadual-loading').hidden=true;
    else {fiJadualWorkspaceStatus('Membuka '+title+'…','Menyediakan paparan.');fiJadualStartWatchdog();}
    fiV6Header();
  }
  function closeFiJadualWorkspace(keepHash){
    r14CancelEntry();const pane=$('fi-jadual-workspace'),frame=$('fi-jadual-workspace-frame');if(!pane||pane.hidden)return;
    fiJadualStopWatchdog();pane.hidden=true;pane.classList.remove('is-open');$('page-scroll').classList.remove('hidden');
    if(['manual','timetable'].includes(frame?.dataset.r14Mode)){frame.src='about:blank';frame.dataset.fiReady='0';delete frame.dataset.r14Mode;delete frame.dataset.r14Uid;}
    delete pane.dataset.r14Mode;
    if(!keepHash){rememberWorkspace('laman_utama');if(['#fi-jadual','#fi-manual'].includes(location.hash)&&history.replaceState)history.replaceState(null,'',location.pathname+location.search);}
    fiV6Header();
  }
  function retryFiJadualWorkspace(){
    const frame=$('fi-jadual-workspace-frame');if(!frame)return;
    const mode=frame.dataset.r14Mode;if(['manual','timetable'].includes(mode)){closeFiJadualWorkspace();void r14OpenRead(mode);return;}
    frame.dataset.fiReady='0';fiJadualWorkspaceStatus('Muat semula Jadual Waktu…','Menyemak sesi pentadbir Fi.');fiJadualStartWatchdog();
    frame.src='modulaplikasi/Fi-JadualWaktu.html?embed=1&v=BB0122-R5&pfm=BB0116-R2&retry='+Date.now();
  }
  window.closeFiJadualWorkspace=closeFiJadualWorkspace;
  window.retryFiJadualWorkspace=retryFiJadualWorkspace;
  // HEM V2: iframe same-origin dalam Dashboard, tidak membuka tab baharu.
  let hemEntryDone=null,hemEntryTimer=null,hemParkTimer=null;
  function hemIdentityKey(){const u=window.FiAuthenticatedUser;return dashboardAuthenticated&&u?.uid&&window.FiDashboard?.hemIdentityCurrent(u.uid)&&!fi123Locked()?u.uid+'|'+u.email+'|'+nowMsia().getFullYear():'';}
  function hemDiscard(){clearTimeout(hemParkTimer);hemParkTimer=null;hemEntryClear();const f=$('pengurusan-murid-workspace-frame');if(f){f.removeAttribute('src');delete f.dataset.hemKey;delete f.dataset.fiReady;}}
  window.fiHemIdentityCurrent=uid=>!!hemIdentityKey()&&window.FiAuthenticatedUser?.uid===uid;
  window.fiHemWorkspaceVisible=child=>{const p=$('pengurusan-murid-workspace'),f=$('pengurusan-murid-workspace-frame');return !!(p&&!p.hidden&&f?.contentWindow===child&&dashboardAuthenticated);};
  window.fiHemInvalidate=()=>closePengurusanMuridWorkspace(true,true);
  function hemEntryClear(){clearTimeout(hemEntryTimer);hemEntryDone?.();hemEntryDone=null;}
  function openPengurusanMuridWorkspace(){if(fi123GuardNav_('pengurusan_murid'))return;
    closeOprWorkspace(true);closeJejakWorkspace(true);
    const pane=$('pengurusan-murid-workspace'),frame=$('pengurusan-murid-workspace-frame');
    if(!pane||!frame){showInfo('Ruang Pengurusan Murid belum dipasang dalam HTML Dashboard.');return;}
    if(!pane.hidden&&frame.getAttribute('src'))return;
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    closeErphWorkspace(true);closeKehadiranWorkspace(true);closeKeberadaanWorkspace(true);closeReliefWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);closeMobileMenu();
    $('page-scroll').classList.add('hidden');pane.hidden=false;pane.classList.add('is-open');
    rememberWorkspace('pengurusan_murid');
    if(history.replaceState)history.replaceState(null,'',location.pathname+location.search+'#pengurusan-murid');
    clearTimeout(hemParkTimer);hemParkTimer=null;
    const key=hemIdentityKey();let reused=false;
    if(frame.getAttribute('src')&&frame.dataset.fiReady==='1'&&key&&frame.dataset.hemKey===key){try{reused=frame.contentWindow.hemL2Resume?.()===true;}catch(_){}}
    if(!reused){hemDiscard();const host=frame.parentElement;host.style.position='relative';hemEntryDone=window.FiMasterDesktopLoading?.show(host,'solid','Membuka Pengurusan Murid…');hemEntryTimer=setTimeout(()=>{closePengurusanMuridWorkspace(false,true);showInfo('Pengurusan Murid belum selesai dimuatkan. Buka semula untuk cuba lagi.');},65000);frame.dataset.hemKey=key;frame.src='modulaplikasi/Fi-PendaftaranMurid.html?embed=1&v=LIVE-L2&pfm=BB0116-R2'+(fi123Locked()?'&sim123=1':'');}

    fiV6Header();
  }
  function closePengurusanMuridWorkspace(keepHash,force=false){
    const pane=$('pengurusan-murid-workspace');if(!pane||pane.hidden){if(force)hemDiscard();return;}
    const frame=$('pengurusan-murid-workspace-frame');let until=0;
    if(!force&&frame?.dataset.fiReady==='1'&&hemIdentityKey()&&frame.dataset.hemKey===hemIdentityKey()){try{until=frame.contentWindow.hemL2Park?.()||0;}catch(_){}}
    pane.hidden=true;pane.classList.remove('is-open');$('page-scroll').classList.remove('hidden');
    hemEntryClear();if(until>Date.now()){clearTimeout(hemParkTimer);hemParkTimer=setTimeout(hemDiscard,Math.max(0,until-Date.now()));}else hemDiscard();
    if(!keepHash){rememberWorkspace('laman_utama');
      if(location.hash==='#pengurusan-murid'&&history.replaceState)history.replaceState(null,'',location.pathname+location.search);}
    fiV6Header();
  }
  window.closePengurusanMuridWorkspace=closePengurusanMuridWorkspace;
  window.fiHemLoadingReady=(child,ok)=>{const frame=$('pengurusan-murid-workspace-frame');if(frame?.contentWindow===child&&window.fiHemWorkspaceVisible(child)){frame.dataset.fiReady=ok?'1':'0';hemEntryClear();}};
  function fiJejakQueryValid(q){
    if(!q||typeof q!=='object'||Array.isArray(q))return false;
    const allowed={scan:['operation','qr'],monitor:['operation'],qrStatus:['operation'],qrGenerate:['operation','confirm'],qrPrint:['operation','ids']}[q.operation];
    if(!Array.isArray(allowed)||Object.keys(q).some(k=>!allowed.includes(k)))return false;
    if(q.operation==='scan')return typeof q.qr==='string'&&/^SMJ1\.[0-9A-F]{32}$/.test(q.qr);
    if(q.operation==='qrGenerate')return q.confirm===true;
    if(q.operation==='qrPrint'&&q.ids!==undefined)return Array.isArray(q.ids)&&q.ids.length>0&&q.ids.length<=150&&q.ids.every(id=>typeof id==='string'&&id.length<=64);
    return true;
  }
  function fiJejakCloseQuick(){
    if(fiJejakQuickPending){fiJejakQuickPending.abort();fiJejakQuickPending=null;}
    if(fiJejakQuickCamera){fiJejakQuickCamera.stop();fiJejakQuickCamera=null;}
    const dlg=$('fi-jejak-quick-dialog');if(dlg?.open)dlg.close();
    if($('jq-detail')){$('jq-detail').replaceChildren();$('jq-detail').hidden=true;}
  }
  function fiJejak83QuickState(state,title,message){
    const d=$('fi-jejak-quick-dialog');d.dataset.state=state;
    $('jq-symbol').textContent=({ready:'⌖',pending:'…',success:'✓',error:'!',warning:'!'})[state]||'⌖';
    $('jq-outcome').textContent=title;$('jq-status').textContent=message||'';
    $('jq-done').textContent=state==='success'?'Selesai':'Tutup';
  }
  function fiJejak83QuickDetails(values){
    const detail=$('jq-detail');detail.replaceChildren();
    for(const [label,value] of values)if(value){const line=document.createElement('div'),k=document.createElement('span'),v=document.createElement('strong');line.className='jq-field';k.textContent=label;v.textContent=String(value);line.append(k,v);detail.append(line);}
    detail.hidden=!detail.children.length;
  }
  function fiJejakOpenQuick(){
    if(!fiJejakCanOpen()){showInfo('Akses guru aktif belum disahkan.');return;}
    // The PWA bottom button opens a camera overlay on the current screen, no module navigation.
    fiJejakCloseQuick();
    const frame=$('jejak-workspace-frame');if(!$('jejak-workspace').hidden)frame?.contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_SUSPEND_CAMERA'},location.origin);
    const dlg=$('fi-jejak-quick-dialog'),status=$('jq-status'),video=$('jq-video'),detail=$('jq-detail'),retry=$('jq-retry');
    dlg.showModal();fiJejak83QuickState('ready','Imbas kad lokasi','Membuka kamera…');retry.disabled=true;video.hidden=true;
    const previewUid=window.FiAuthenticatedUser?.uid;
    const preview=Promise.resolve(window.FiDashboard?.jejakPreviewRead?.(previewUid)).catch(()=>null);
    const qrResult=async qr=>{
      if(!dlg.open)return;video.hidden=true;
      if(!fiJejakQueryValid({operation:'scan',qr})){fiJejak83QuickState('error','QR tidak sah','Gunakan kad QR lokasi rasmi sekolah.');retry.disabled=false;return;}
      const ctl=new AbortController(),uid=window.FiAuthenticatedUser.uid;fiJejakQuickPending=ctl;
      fiJejak83QuickState('pending','QR dibaca','Pengesahan rasmi sedang dibuat…');retry.disabled=true;
      const showPreview=(p)=>{if(fiJejakQuickPending!==ctl||!dlg.open||window.FiAuthenticatedUser?.uid!==uid||!fiJejakCanOpen())return;
       fiJejak83QuickDetails([['Kelas / Lokasi (pratonton)',[p?.className,p?.location].filter(Boolean).join(' / ')],['Subjek',p?.subject],['Waktu',p?.from&&p?.to?p.from+' – '+p.to:''],['Masa peranti',p?.time||window.SeMAKMURJejakPreview?.clock().stamp]]);
      };
      showPreview(null);
      preview.then(m=>uid===previewUid?window.SeMAKMURJejakPreview?.resolve(qr,m):null).then(p=>{if(p)showPreview(p);}).catch(()=>{});
      try{const r=await window.FiDashboard.jejakLiveCheck({operation:'scan',qr},ctl.signal,uid);
        if(fiJejakQuickPending!==ctl||!dlg.open||!fiJejakCanOpen()||window.FiAuthenticatedUser?.uid!==uid)return;
        const saved=r.attendanceRecorded===true&&['DIREKOD','SUDAH DIREKOD'].includes(r.status);
        const uncertain=r.status==='SIMPANAN BELUM DISAHKAN';
        const title=saved?(r.status==='SUDAH DIREKOD'?'Sudah direkod':'Imbasan berjaya'):uncertain?'Simpanan belum disahkan':'Imbasan tidak berjaya';
        fiJejak83QuickState(saved?'success':uncertain?'warning':'error',title,r.message||r.status);
        const prior=saved&&r.recordedLocation&&r.recordedLocation!==r.location?.name;
        fiJejak83QuickDetails([['Kelas / Lokasi',[r.block?.className||r.expectedClass,r.location?.name].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' / ')],['Lokasi direkod',prior?r.recordedLocation:null],['Subjek',r.block?.subject],['Waktu PdPc',r.block?r.block.from+' – '+r.block.to:''],['Guru',r.teacher],['Peranan',r.block?.role],['Masa imbasan',r.scanTime||r.time],['Kod',!saved?r.code:null]]);
      }catch(e){if(fiJejakQuickPending===ctl&&!ctl.signal.aborted){fiJejak83QuickState('warning','Semakan belum disahkan',e.message||'Semak sambungan dan cuba semula.');}}
      finally{if(fiJejakQuickPending===ctl){fiJejakQuickPending=null;retry.disabled=false;}}
    };
    try{fiJejakQuickCamera=window.SeMAKMURJejakCamera({video,canvas:$('jq-canvas'),mediaDevices:navigator.mediaDevices,decode:window.jsQR,secure:window.isSecureContext,onState:e=>{if(!dlg.open||fiJejakQuickPending)return;if(e.phase==='detected')return;fiJejak83QuickState(e.phase==='error'?'error':'ready',e.phase==='error'?'Kamera tidak tersedia':'Imbas kad lokasi',e.message||'Membuka kamera…');video.hidden=e.phase!=='scanning';retry.disabled=['requesting','scanning'].includes(e.phase)||!!fiJejakQuickPending;},onResult:qrResult});fiJejakQuickCamera.start();}
    catch(e){fiJejak83QuickState('error','Kamera tidak tersedia','Pengimbas kamera belum tersedia.');retry.disabled=false;}
  }
  let fiJejakMonitorUnsub=null,fiJejakMonitorGeneration=0;
  function fiJejakMonitorStop(){fiJejakMonitorGeneration++;if(fiJejakMonitorUnsub)fiJejakMonitorUnsub();fiJejakMonitorUnsub=null;}
  function fiJejakMonitorSubscribe(frame,pane,date){
    fiJejakMonitorStop();
    const uid=window.FiAuthenticatedUser?.uid,gen=fiJejakMonitorGeneration;
    const valid=()=>gen===fiJejakMonitorGeneration&&!pane.hidden&&fiJejakCanOpen()&&window.FiAuthenticatedUser?.uid===uid;
    const reply=(data,reason)=>{if(valid())frame.contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_MONITOR_SNAPSHOT',date,data,reason},location.origin);};
    const presence=(data,reason)=>{if(valid())frame.contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_PRESENCE_SNAPSHOT',date,data,reason},location.origin);};
    if(!window.FiDashboard?.jejakMonitorWatch){reply(null,'FIRESTORE_UNAVAILABLE');presence(null,'FIRESTORE_UNAVAILABLE');return;}
    try{fiJejakMonitorUnsub=window.FiDashboard.jejakMonitorWatch(date,uid,reply,presence);}catch(e){reply(null,'FIRESTORE_UNAVAILABLE');presence(null,'FIRESTORE_UNAVAILABLE');}
  }
  function fiJejakStopFrameTimer(){if(fiJejakFrameTimer){clearTimeout(fiJejakFrameTimer);fiJejakFrameTimer=null;}}
  function fiJejakFrameStatus(message,error=false){
    const overlay=$('fi-jejak-frame-loading');if(!overlay)return;
    overlay.hidden=false;$('fi-jejak-frame-message').textContent=message;$('fi-jejak-frame-retry').hidden=!error;
    overlay.classList.toggle('is-error',error);
  }
  function fiJejakSendAccess(){
    const frame=$('jejak-workspace-frame'),pane=$('jejak-workspace');
    if(!frame||!pane||pane.hidden)return;
    frame.contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_UAT_ACCESS',allowed:fiJejakCanOpen(),admin:fiJejakAdminAllowed,records:fiJejakRecordsAllowed,view:fiJejakView,liveAvailable:true,headerToggle:true},location.origin);
  }
  function fiJejakFrameReady(){
    fiJejakStopFrameTimer();const loading=$('fi-jejak-frame-loading');if(loading)loading.hidden=true;
  }
  function fiJejakHeaderMode(){
    const b=$('fi-jejak-header-toggle'),pane=$('jejak-workspace');if(!b)return;
    b.hidden=!pane||pane.hidden||!fiJejakCanOpen()||!fiJejakAdminAllowed;
    b.disabled=!!fiJejakFrameTimer;b.setAttribute('aria-checked',String(fiJejakMode==='dummy'));
    b.setAttribute('aria-label',fiJejakMode==='dummy'?'Matikan Mod Ujian Pentadbir':'Hidupkan Mod Ujian Pentadbir');
    b.title=fiJejakMode==='dummy'?'Simulasi aktif':'LIVE Rasmi';
  }
  function fiJejakStartFrame(retry=false){
    const frame=$('jejak-workspace-frame'),pane=$('jejak-workspace');if(!frame||!pane||pane.hidden||!fiJejakCanOpen())return;
    if(fiJejakLivePending){fiJejakLivePending.controller.abort();fiJejakLivePending=null;}
    fiJejakMonitorStop();fiJejakStopFrameTimer();fiJejakMode='live';fiJejakFrameStatus('Memuatkan Smart e-Jejak');
    fiJejakFrameTimer=setTimeout(()=>{fiJejakFrameTimer=null;if(!pane.hidden)fiJejakFrameStatus('Modul belum memberi respons. Cuba buka semula.',true);fiJejakHeaderMode();},25000);
    frame.src=MODULES.jejak.url+'?embed=1&v=bb0083&pfm=BB0116-R2'+(retry?'&retry='+Date.now():'');
    fiJejakHeaderMode();
  }
  window.retryJejakWorkspace=()=>fiJejakStartFrame(true);
  function openJejakWorkspace(view='monitor'){if(fi123GuardNav_('other'))return;
    if(!fiJejakCanOpen()){showInfo('Akses Smart e-Jejak memerlukan akaun guru aktif yang telah disahkan.');return;}
    closeOprWorkspace(true);fiJejakCloseQuick();
    fiJejakView=view==='scan'?'scan':'monitor';
    const existing=$('jejak-workspace');if(existing&&!existing.hidden){$('jejak-workspace-frame').contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_UAT_VIEW',view:fiJejakView},location.origin);return;}
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    closeErphWorkspace(true);closeKehadiranWorkspace(true);closeKeberadaanWorkspace(true);
    closeReliefWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);closePengurusanMuridWorkspace(true);closeMobileMenu();
    const pane=$('jejak-workspace'),frame=$('jejak-workspace-frame');if(!pane||!frame)return;
    $('page-scroll').classList.add('hidden');pane.hidden=false;pane.classList.add('is-open');
    rememberWorkspace('jejak');
    if(history.replaceState)history.replaceState(null,'',location.pathname+location.search+'#jejak');
    fiJejakStartFrame();
    fiV6Header();
  }
  function closeJejakWorkspace(keepHash){
    const pane=$('jejak-workspace'),frame=$('jejak-workspace-frame');if(!pane||pane.hidden)return;
    if(fiJejakLivePending){fiJejakLivePending.controller.abort();fiJejakLivePending=null;}
    // End the previous iframe and release listeners and retain no browser-only attendance state.
    fiJejakMonitorStop();fiJejakStopFrameTimer();fiJejakMode='live';pane.hidden=true;
    frame?.contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_UAT_ACCESS',allowed:false},location.origin);
    if(frame)frame.src='about:blank';pane.classList.remove('is-open');$('page-scroll').classList.remove('hidden');fiJejakHeaderMode();
    if(!keepHash)rememberWorkspace('laman_utama');
    if(location.hash==='#jejak'&&history.replaceState)history.replaceState(null,'',location.pathname+location.search);
    fiV6Header();
  }
  window.closeJejakWorkspace=closeJejakWorkspace;
  window.addEventListener('message',e=>{
    const frame=$('jejak-workspace-frame'),pane=$('jejak-workspace');
    if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow)return;
    if(e.data?.type==='SEMAKMUR_JEJAK_UAT_REQUEST'){if(pane&&!pane.hidden&&fiJejakCanOpen()){fiJejakSendAccess();}else frame.contentWindow.postMessage({type:'SEMAKMUR_JEJAK_UAT_ACCESS',allowed:false},location.origin);}
    else if(e.data?.type==='SEMAKMUR_JEJAK_UI_READY'&&pane&&!pane.hidden&&fiJejakCanOpen()){fiJejakFrameReady();fiJejakHeaderMode();}
    else if(e.data?.type==='SEMAKMUR_JEJAK_MODE_STATE'&&pane&&!pane.hidden&&fiJejakCanOpen()){fiJejakMode=fiJejakAdminAllowed&&e.data.mode==='dummy'?'dummy':'live';fiJejakHeaderMode();}
    else if(e.data?.type==='SEMAKMUR_JEJAK_UAT_BACK')closeJejakWorkspace();
    else if(e.data?.type==='SEMAKMUR_JEJAK_MONITOR_UNSUBSCRIBE'){fiJejakMonitorStop();}
    else if(e.data?.type==='SEMAKMUR_JEJAK_PREVIEW_REQUEST'&&pane&&!pane.hidden&&fiJejakCanOpen()){
      const uid=window.FiAuthenticatedUser?.uid,nonce=e.data.nonce;if(typeof nonce!=='string'||!/^preview-[0-9a-f-]{36}$/.test(nonce))return;
      Promise.resolve(window.FiDashboard?.jejakPreviewRead?.(uid)).then(data=>{
       if(!pane.hidden&&frame.contentWindow===e.source&&fiJejakCanOpen()&&window.FiAuthenticatedUser?.uid===uid)frame.contentWindow.postMessage({type:'SEMAKMUR_JEJAK_PREVIEW',nonce,data},location.origin);
      }).catch(()=>{});
    }
    else if(e.data?.type==='SEMAKMUR_JEJAK_MONITOR_SUBSCRIBE'&&pane&&!pane.hidden&&fiJejakCanOpen()&&typeof e.data.date==='string'){fiJejakMonitorSubscribe(frame,pane,e.data.date);}
    else if(e.data?.type==='SEMAKMUR_JEJAK_HISTORY_REQUEST'&&fiJejakCanOpen()&&fiJejakRecordsAllowed&&pane&&!pane.hidden&&typeof e.data.date==='string'){
      fiJejakMonitorStop();const date=e.data.date,gen=fiJejakMonitorGeneration,uid=window.FiAuthenticatedUser?.uid;
      const reply=(data,reason)=>{if(gen===fiJejakMonitorGeneration&&!pane.hidden&&fiJejakCanOpen()&&fiJejakRecordsAllowed&&window.FiAuthenticatedUser?.uid===uid)frame.contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_HISTORY',date,records:data,reason},location.origin);};
      try{fiJejakMonitorUnsub=window.FiDashboard.jejakHistoryWatch(date,uid,reply);}catch(err){reply(null,'FIRESTORE_UNAVAILABLE');}
    }
    else if(e.data?.type==='SEMAKMUR_JEJAK_LIVE_CANCEL'){
      if(fiJejakLivePending&&fiJejakLivePending.nonce===e.data.nonce){fiJejakLivePending.controller.abort();fiJejakLivePending=null;}
    }else if(e.data?.type==='SEMAKMUR_JEJAK_LIVE_CHECK'){
      const nonce=e.data.nonce,query=e.data.query||{operation:'scan',qr:e.data.qr};
      if(!pane||pane.hidden||!fiJejakCanOpen()||typeof nonce!=='string'||!/^live-[0-9a-f-]{36}$/.test(nonce)||!fiJejakQueryValid(query))return;
      if(['qrStatus','qrGenerate','qrPrint'].includes(query.operation)&&!fiJejakAdminAllowed){frame.contentWindow.postMessage({type:'SEMAKMUR_JEJAK_LIVE_RESULT',nonce,result:{status:'AKSES TERHAD',message:'Kad QR hanya untuk Admin Sistem.',officialEnabled:false,attendanceRecorded:false}},location.origin);return;}
      const reply=(result)=>{if(!pane.hidden&&fiJejakCanOpen()&&frame.contentWindow===e.source)frame.contentWindow.postMessage({type:'SEMAKMUR_JEJAK_LIVE_RESULT',nonce,result},location.origin);};
      if(fiJejakLivePending){reply({status:'SIBUK',message:'Semakan masih berlangsung. Cuba semula.',matched:false,officialEnabled:false,attendanceRecorded:false});return;}
      const req={nonce,controller:new AbortController(),uid:window.FiAuthenticatedUser.uid};fiJejakLivePending=req;
      Promise.resolve().then(()=>window.FiDashboard.jejakLiveCheck(query,req.controller.signal,req.uid)).then(result=>{
        if(fiJejakLivePending===req&&window.FiAuthenticatedUser?.uid===req.uid){reply(result);}
      }).catch(err=>{
        if(fiJejakLivePending===req&&!req.controller.signal.aborted)reply({status:'PERLU SEMAKAN',message:String(err?.message||'Sambungan LIVE gagal.'),matched:false,officialEnabled:false,attendanceRecorded:false});
      }).finally(()=>{if(fiJejakLivePending===req)fiJejakLivePending=null;});
    }
  });
  // Smart e-OPR V2.2: official active-teacher workspace.
  let oprHeadingBefore=null,oprWorkspaceMode='eopr',oprWorkspaceEpoch=0;
  // P03B: a dedicated e-RPH frame remains in the same DOM position. Never move/reparent a live iframe.
  const fiP03BMaxAge=45000;
  let fiP03BParked=null,fiP03BPending=null,fiP03BTimer=null;
  const oprActiveFrame_=()=>$(oprWorkspaceMode==='erph'?'opr-erph-keepalive-frame':'opr-workspace-frame');
  function fiP03BLog_(result,ms){console.info('[ERPH-PERF-P03B]',JSON.stringify({op:'workspace',result,...(Number.isFinite(ms)?{ms}:{})}));}
  function fiP03BDrop_(){
    if(fiP03BTimer!==null){clearTimeout(fiP03BTimer);fiP03BTimer=null;}
    const held=fiP03BParked||fiP03BPending;fiP03BParked=null;fiP03BPending=null;
    if(held){const f=$('opr-erph-keepalive-frame');if(f){f.style.display='none';f.src='about:blank';}}
  }
  function fiP03BInvalidate_(){
    const pending=!!fiP03BPending;fiP03BDrop_();
    if(pending&&oprWorkspaceMode==='erph'&&!$('opr-workspace')?.hidden)closeOprWorkspace(true,true);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)fiP03BInvalidate_();});
  window.addEventListener('pagehide',fiP03BInvalidate_);
  function fiP03BPark_(f){
    const key=fiProfileCacheIdentity_();if(!key||document.hidden||!f?.contentWindow)return false;
    try{
      const info=f.contentWindow.FiERPHWorkspace?.suspend?.();
      if(!info||!Number.isFinite(info.until)||info.until<=Date.now()||typeof info.name!=='string'||typeof info.category!=='string'){fiP03BLog_('NOT_PARKED');return false;}
      const entry={key,uid:window.FiAuthenticatedUser.uid,at:Date.now(),until:Math.min(info.until,Date.now()+fiP03BMaxAge),name:info.name,category:info.category};
      fiP03BParked=entry;fiP03BTimer=setTimeout(()=>{if(fiP03BParked===entry||fiP03BPending===entry)fiP03BInvalidate_();},Math.max(0,entry.until-Date.now()));
      fiP03BLog_('PARKED');return true;
    }catch(e){fiP03BLog_('PARK_FAILED');return false;}
  }
  async function fiP03BOpen_(f){
    const at=Date.now(),entry=fiP03BParked,generation=oprWorkspaceEpoch;
    const current=()=>oprWorkspaceMode==='erph'&&oprWorkspaceEpoch===generation&&!$('opr-workspace')?.hidden&&oprActiveFrame_()===f;
    const waiting=$('opr-erph-resume-status');
    if(entry&&entry.key===fiProfileCacheIdentity_()&&entry.until>at&&!document.hidden){
      fiP03BPending=entry;fiP03BParked=null;f.style.display='none';waiting.hidden=false;
      let ok=false;try{ok=await window.FiDashboard?.erphWorkspaceProof?.(entry.uid,f.contentWindow,entry)===true;}catch(e){}
      if(!current()||fiP03BPending!==entry)return;
      if(ok&&entry.until>Date.now()&&entry.key===fiProfileCacheIdentity_()&&!document.hidden){
        try{ok=f.contentWindow.FiERPHWorkspace?.resume?.()===true;}catch(e){ok=false;}
        if(ok){fiP03BPending=null;clearTimeout(fiP03BTimer);fiP03BTimer=null;waiting.hidden=true;f.style.display='block';fiP03BLog_('KEEP_ALIVE',Date.now()-at);r42ErphArm();return;}
      }
      fiP03BLog_('RESUME_REJECTED',Date.now()-at);fiP03BDrop_();fiP03Drop_(); // no second lease proof after rejected resume
    }else if(entry){fiP03BDrop_();fiP03Drop_();}
    if(!current())return;waiting.hidden=true;f.style.display='block';f.src=MODULES.erph.url;fiP03BLog_('COLD_BOOT');
  }
  const oprWorkspaceTitle=()=>oprWorkspaceMode==='announcement'?'Smart Pengumuman':oprWorkspaceMode==='permission'?'Peranan & Hak Akses':oprWorkspaceMode==='koku_murid'?'Pengurusan Kokurikulum Murid':oprWorkspaceMode==='koku'?'Smart e-KOKU':oprWorkspaceMode==='profil'?'Profil Guru':oprWorkspaceMode==='efail'?'Smart e-Fail':oprWorkspaceMode==='erph'?'Smart e-RPH':'Smart e-OPR';
  const oprAccessChannel=()=>oprWorkspaceMode==='announcement'?'SEMAKMUR_ANN':oprWorkspaceMode==='permission'?'SEMAKMUR_RB116':oprWorkspaceMode==='koku_murid'?'SEMAKMUR_KM115':oprWorkspaceMode==='koku'?'SEMAKMUR_KOKU':oprWorkspaceMode==='profil'?'SEMAKMUR_PROFILE':oprWorkspaceMode==='efail'?'SEMAKMUR_EFAIL':oprWorkspaceMode==='erph'?'SEMAKMUR_ERPH':'SEMAKMUR_OPR';
  function oprDesktopHeading(active,profileName){
    const a=$('greeting-text'),b=$('header-user-name');if(!a||!b)return;
    if(active){
      if(!oprHeadingBefore)oprHeadingBefore={greeting:a.textContent,name:b.textContent,title:b.title};
      if(profileName){oprHeadingBefore.name=profileName;oprHeadingBefore.title=profileName;}
      a.textContent='Modul';b.textContent=oprWorkspaceTitle();b.title=oprWorkspaceTitle();
    }else if(oprHeadingBefore){
      a.textContent=oprHeadingBefore.greeting;b.textContent=oprHeadingBefore.name;b.title=oprHeadingBefore.title;oprHeadingBefore=null;
    }else return;
    requestAnimationFrame(fitName);
  }
  function oprSendAccess(){
    const p=$('opr-workspace'),f=oprActiveFrame_();
    if(f&&p&&!p.hidden&&!fiP03BPending)f.contentWindow?.postMessage({type:oprAccessChannel()+'_ACCESS',allowed:fiOprCanOpen()&&(!['permission','announcement'].includes(oprWorkspaceMode)||fiJejakAdminAllowed)&&(oprWorkspaceMode!=='announcement'||['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin))},location.origin);
  }
  function openOprWorkspace(mode='eopr'){if(fi123GuardNav_(mode))return;
    if(!['eopr','efail','profil','erph','koku','koku_murid','permission','announcement'].includes(mode))return;
    if(!fiOprCanOpen()||['permission','announcement'].includes(mode)&&!fiJejakAdminAllowed||mode==='announcement'&&(!['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin)||fi123Locked())){showInfo('Modul memerlukan akses yang sah.');return;}
    const pane=$('opr-workspace');if(!pane)return;
    if(!pane.hidden){if(oprWorkspaceMode===mode)return;closeOprWorkspace();}
    oprWorkspaceMode=mode;oprWorkspaceEpoch++;const frame=oprActiveFrame_();if(!frame)return;
    if(fiV6ScheduleOpen)fiV6CloseSchedule();
    fiJejakCloseQuick();closeJejakWorkspace(true);closeErphWorkspace(true);closeKehadiranWorkspace(true);closeKeberadaanWorkspace(true);closeReliefWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);closePengurusanMuridWorkspace(true);closeMobileMenu();
    $('page-scroll').classList.add('hidden');pane.hidden=false;pane.classList.add('is-open');
    pane.dataset.workspaceMode=mode;r43ShellSync();pane.setAttribute('aria-label','Ruang kerja '+oprWorkspaceTitle());frame.title=oprWorkspaceTitle();$('opr-workspace-frame').style.display=mode==='erph'?'none':'block';$('opr-erph-keepalive-frame').style.display='none';$('opr-erph-resume-status').hidden=true;if(mode==='erph'&&fi123Locked()){fiP03BDrop_();frame.style.display='block';frame.src=MODULES.erph.url+'&sim123=1';}else if(mode==='erph')void fiP03BOpen_(frame);else frame.src=MODULES[mode].url+(fi123Locked()?'&sim123=1':'');fiV6Header();
  }
  function closeOprWorkspace(keepHash,forceDiscard=false){
    const pane=$('opr-workspace'),frame=oprActiveFrame_();if(!pane||pane.hidden)return;
    const parked=!fi123Locked()&&!forceDiscard&&oprWorkspaceMode==='erph'&&!fiP03BPending&&fiP03BPark_(frame);
    if(oprWorkspaceMode==='erph')r42ErphDisarm();oprWorkspaceEpoch++;pane.hidden=true;pane.classList.remove('is-open');delete pane.dataset.workspaceMode;r43ShellSync();$('opr-erph-resume-status').hidden=true;
    if(!parked){if(oprWorkspaceMode==='erph')fiP03BDrop_();frame?.contentWindow?.postMessage({type:oprAccessChannel()+'_ACCESS',allowed:false},location.origin);if(frame)frame.src='about:blank';}
    if(frame)frame.style.display='none';$('page-scroll').classList.remove('hidden');fiV6Header();
  }
  window.closeOprWorkspace=closeOprWorkspace;
  window.addEventListener('message',e=>{
    const f=oprActiveFrame_();if(e.origin!==location.origin||!f||e.source!==f.contentWindow)return;
    if(e.data?.type===(oprAccessChannel()+'_REQUEST'))oprSendAccess();
    if(e.data?.type==='SEMAKMUR_ANN_CLOSE'&&oprWorkspaceMode==='announcement'&&!$('opr-workspace').hidden)closeOprWorkspace();
  });
  function r14EntryDenial(id){
    if(!MODULES[id]?.url)return 'Modul ini belum tersedia.';
    if(['ssdm','splkpm','hrmis','apdm'].includes(id))return '';
    if(!dashboardAuthenticated||!window.FiAuthenticatedUser)return 'Akses Fi belum disahkan. Sila log masuk semula jika perlu.';
    if(['permission','announcement'].includes(id)&&!fiJejakAdminAllowed)return 'Modul ini terhad kepada Admin Sistem.';
    if(id==='announcement'&&!['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin))return 'Modul ini belum tersedia.';
    if(id==='manual'&&(!fiManualDesktop()||!fiManualNavAllowed()))return 'Manual Pengurusan memerlukan akses staf aktif pada desktop.';
    if(id==='jadual'&&!bolehUrusJadual()&&!fiOprCanOpen())return 'Akses staf belum disahkan.';
    if(id==='jejak'&&!fiJejakCanOpen()||['eopr','efail','profil','erph','koku','koku_murid'].includes(id)&&!fiOprCanOpen())return 'Akses modul belum disahkan.';
    // Existing H01 HEM manager/mutation routes remain admin-only on localhost.
    if(id==='pengurusan_murid'&&r14Local()&&!fiJejakAdminAllowed&&!fi123Locked())return 'Pengurusan Murid UAT masih terhad kepada Admin Sistem (H01).';
    return '';
  }
  async function openModule(id){if(fi123GuardNav_(id))return;const m=MODULES[id];if(!m)return;
    if(r14EntryPending?.kind!==(id==='jadual'?'timetable':id))r14CancelEntry();
    const denial=r14EntryDenial(id);if(denial){r14Popup(denial);return;}

    if(id==='announcement'){openOprWorkspace('announcement');return;}
    if(id==='jejak'){openJejakWorkspace();return;}
    if(id==='permission'){openOprWorkspace(id);return;}
    if(id==='eopr'||id==='efail'||id==='profil'||id==='erph'||(id==='koku'||id==='koku_murid')){openOprWorkspace(id);return;}
    if(id==='manual'&&(!fiManualAccessAllowed&&!window.FiAuthenticatedUser?.is_admin||r14Local()&&!fiJejakAdminAllowed)){void r14OpenRead('manual');return;}
    if(id==='jadual'&&(!bolehUrusJadual()||r14Local()&&!fiJejakAdminAllowed)){void r14OpenRead('timetable');return;}
    closeOprWorkspace(true);closeJejakWorkspace(true);
    if(id==='jadual'){openFiJadualWorkspace();return;}
    // Kehadiran dibuka serta-merta. Jangan tunggu ensureOfficial() sebelum memaparkan ruang.
    if(id==='kehadiran'){openKehadiranWorkspace();return;}
    if(id==='keberadaan'){openKeberadaanWorkspace();return;}
    if(id==='relief'){openReliefWorkspace();return;}
    if(id==='manual'){
      if(!fiManualDesktop()||!fiManualNavAllowed()){showInfo('e-Manual Pengurusan memerlukan akaun aktif pada desktop. Akses sebenar disahkan oleh backend.');return;}
      if(!dashboardAuthenticated){showInfo('Akses Fi masih disemak.');return;}
      if((fiManualAccessAllowed||window.FiAuthenticatedUser?.is_admin)&&(!r14Local()||fiJejakAdminAllowed))window.open(m.url,'_blank','noopener');else void r14OpenRead('manual');return;
    }
    if(id==='pengurusan_murid'){
      if(!dashboardAuthenticated){showInfo('Sila sahkan sesi akaun Google MOE terlebih dahulu.');return;}
      openPengurusanMuridWorkspace();return;
    }
    if(id==='bertugas'){
      // Semua peranti: kekalkan Smart Tugasan Mingguan dalam iframe Dashboard Guru.
      // Sama seperti e-Keberadaan dan e-Relief; jangan buka tab baharu pada desktop.
      openTugasanWorkspace();
      return;
    }
    if(!await window.FiDashboard?.ensureOfficial()){showInfo('Modul ini masih menggunakan sistem lama dan belum dipindahkan ke Fi.');return;}
    if(!dashboardAuthenticated){showInfo('Akses sedang disahkan. Sila cuba sebentar lagi.');return;}
    if(id==='jadual'){if(!bolehUrusJadual()){showInfo('Akses pengurusan atau Jadual Tambahan belum disahkan.');return;}openFiJadualWorkspace();return;}
    if(!m.url)return;
    if(id==='erph'){openErphWorkspace();return;}
    window.open(m.url,'_blank','noopener');
  }
  // SVG Lucide-style inline: crisp and also works when external icon CDN is unavailable.
  const QUICK_ICONS={
    attendance:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/><path d="M9 7h6M9 11h6"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="m9 15 2 2 4-4"/>',
    chart:'<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx=".5"/><rect x="12" y="8" width="3" height="10" rx=".5"/><rect x="17" y="5" width="3" height="13" rx=".5"/>',
    report:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/>',
    settings:'<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m19.4 15 .1.1 1.7 1.3-2 3.5-2-.8a8.7 8.7 0 0 1-2.2 1.2l-.3 2.1h-4l-.3-2.1a8.7 8.7 0 0 1-2.2-1.2l-2 .8-2-3.5 1.7-1.3a8.2 8.2 0 0 1 0-2.6l-1.7-1.3 2-3.5 2 .8a8.7 8.7 0 0 1 2.2-1.2l.3-2.1h4l.3 2.1a8.7 8.7 0 0 1 2.2 1.2l2-.8 2 3.5-1.7 1.3a8.2 8.2 0 0 1 0 2.6Z"/>',
    graduation:'<path d="m2 10 10-5 10 5-10 5-10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5M22 10v6"/>'
  };
  function qIcon(type){return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${QUICK_ICONS[type]||QUICK_ICONS.book}</svg>`;}
  function shortcutCard(id,idx){const m=MODULES[id];if(id==='permission'&&!fiJejakAdminAllowed)return '';if(!m||(id==='manual'&&(!fiManualDesktop()||!fiManualNavAllowed()))||(id==='jejak'&&!fiJejakCanOpen())||((id==='eopr'||id==='efail'||id==='profil'||id==='erph'||(id==='koku'||id==='koku_murid'))&&!fiOprCanOpen()))return '';
    const details={jejak:['Smart e-Jejak','Pemantauan PdPc','calendar'],pengurusan_murid:['Pengurusan Murid','Daftar & Pindah Murid','attendance'],kehadiran:['Kehadiran','Rekod & Analisis','attendance'],erph:['e-RPH','Rancangan Pengajaran','book'],jadual:['Jadual Waktu','Kelas & Tugasan','calendar'],splkpm:['Latihan','Pembangunan Guru','graduation'],epbd:['PBD','Pentaksiran Murid','chart'],eopr:['Smart e-OPR','Laporan Program Rasmi','report'],efail:['Smart e-Fail','Direktori & Pratonton Fail','book'],profil:['Profil Saya','Maklumat Profesional Guru','settings'],eminit:['Surat','Surat & Tindakan','mail'],manual:['Pengurusan','Manual Sekolah','settings'],keberadaan:['e-Keberadaan','Permohonan & Rekod','report'],bertugas:['Tugasan Mingguan','Tugas & Laporan','report']};
    const iconMap={hrmis:'settings',ssdm:'attendance',splkpm:'graduation',pajsk:'chart',apdm:'attendance',bilik:'calendar',kehadiran:'attendance',eprogram:'calendar',eopr:'report',bertugas:'report',beruniform:'attendance',kelab:'attendance',sukan:'chart',epbd:'chart',tmk:'book',relief:'calendar'};
    const data=details[id]||[m.title,'Aplikasi SeMAKMUR',iconMap[id]||'book'];
    return `<button class="shortcut-card shortcut-tone-${idx%7} ${m.url?'':'shortcut-inactive'}" type="button" data-module="${escapeHtml(id)}" ${m.url?'':'disabled'} title="${escapeHtml(data[0])}"><span class="shortcut-icon">${qIcon(data[2])}</span><span class="shortcut-title">${escapeHtml(data[0])}</span><span class="shortcut-description">${escapeHtml(data[1])}</span><span class="shortcut-arrow" aria-hidden="true">→</span></button>`;
  }
  function quickShortcutIds(page=activePage){
    if(page==='laman_utama'){
      const links=[...(['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin)&&fiJejakAdminAllowed&&fiOprCanOpen()?['announcement']:[]),'kehadiran','erph','koku','keberadaan','bertugas','jadual','epbd','eopr','efail','eminit'];
      if(fiManualDesktop()&&fiManualNavAllowed())links.push('manual');
      if(fiJejakCanOpen())links.push('jejak');if(fiJejakAdminAllowed)links.push('permission');
      return links.filter(id=>!['eopr','efail','profil','koku','koku_murid'].includes(id)||fiOprCanOpen());
    }
    return (CATEGORY_MODULES[page]||[])
      .filter(id=>(id!=='jadual'||fiV6Mobile()||bolehUrusJadual()||fiOprCanOpen()) && (id!=='manual'||fiManualDesktop()&&fiManualNavAllowed()) && (id!=='jejak'||fiJejakCanOpen()) && (!['eopr','efail','profil','koku','koku_murid'].includes(id)||fiOprCanOpen()))
      ;
  }
  function renderShortcuts(page=activePage){
    const label=page==='laman_utama'?'Pautan Pantas':'Pautan Pantas · '+MENUS[page].title;
    $('home-modules-title').lastChild.textContent=label;
    $('home-modules').innerHTML=quickShortcutIds(page).map((id,i)=>shortcutCard(id,i)).join('');
    const cat=$('fi-v15-mobile-category'),category=page!=='laman_utama';if(cat){cat.hidden=!category;document.body.classList.toggle('fi-v15-category',category);if(category){$('fi-v15-category-title').textContent=MENUS[page].title;$('fi-v15-category-grid').innerHTML=quickShortcutIds(page).map((id,i)=>shortcutCard(id,i)).join('');}}
  }
  const SUBJEK_PENUH={
    BM:'Bahasa Melayu',BI:'Bahasa Inggeris',MT:'Matematik',MAT:'Matematik',
    SN:'Sains',SEJ:'Sejarah',PI:'Pendidikan Islam',PM:'Pendidikan Moral',
    PMZ:'Pendidikan Muzik',MZ:'Pendidikan Muzik',MUS:'Pendidikan Muzik',
    BA:'Bahasa Arab',PJ:'Pendidikan Jasmani',PJK:'Pendidikan Jasmani dan Kesihatan',
    PK:'Pendidikan Kesihatan',PSV:'Pendidikan Seni Visual',RBT:'Reka Bentuk dan Teknologi',
    PI_T:'Pendidikan Islam',PIT:'Pendidikan Islam'
  };
  function namaSubjek(kod){
    const value=String(kod||'').trim();
    const key=value.toUpperCase().replace(/[-\s]/g,'_');
    return SUBJEK_PENUH[key]||SUBJEK_PENUH[key.split('_')[0]]||value||'Mata pelajaran belum dinyatakan';
  }
  function masaKeMinit(time){
    const s=String(time||'').trim();
    const m=s.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if(!m)return null;
    let h=+m[1], minute=+m[2];if(minute>59)return null;
    if(m[3]){if(h<1||h>12)return null;h=h%12+(m[3].toUpperCase()==='PM'?12:0);}else if(h>23)return null;
    return 60*h+minute;
  }
  function masaPaparan(t){const n=masaKeMinit(t);if(n===null)return String(t||'—');return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
  function blokBergabung(hari){
    const raw=(dashboardData?.jadual||[]).filter(s=>String(s.hari||'').toLowerCase()===hari.toLowerCase())
      .map(s=>({...s,subjek:namaSubjek(s.subjek),startMin:masaKeMinit(s.mula),endMin:masaKeMinit(s.tamat)}))
      .filter(s=>s.startMin!==null&&s.endMin!==null&&s.endMin>s.startMin)
      .sort((a,b)=>a.startMin-b.startMin||a.endMin-b.endMin);
    const result=[];
    for(const s of raw){
      const prev=result[result.length-1];
      // Gabung hanya masa yang BENAR-BENAR berturutan dan subjek/kelas yang sama.
      if(prev&&prev.endMin===s.startMin&&prev.subjek===s.subjek&&prev.kelas===s.kelas&&prev.pairing===s.pairing){
        prev.endMin=s.endMin;prev.tamat=s.tamat;prev.bilWaktu+=1;
      } else result.push({...s,bilWaktu:1});
    }
    return result;
  }
  // Ringkasan padat: paparan kod subjek sahaja pada kad ini.
  // Widget jadual harian di sebelah kanan kekal memaparkan nama penuh subjek.
  const KOD_SUBJEK_KAD={
    'Bahasa Melayu':'BM','Bahasa Inggeris':'BI','Matematik':'MT',
    'Sains':'SN','Sejarah':'SEJ','Pendidikan Islam':'PI',
    'Pendidikan Moral':'PM','Pendidikan Muzik':'PMZ',
    'Bahasa Arab':'BA','Pendidikan Jasmani':'PJ',
    'Pendidikan Jasmani dan Kesihatan':'PJK','Pendidikan Kesihatan':'PK',
    'Pendidikan Seni Visual':'PSV','Reka Bentuk dan Teknologi':'RBT'
  };
  function kodSubjekKad(subjek){const full=namaSubjek(subjek);return KOD_SUBJEK_KAD[full]||full;}
  function fiTakwimTodayDashboard_(){
    const c=dashboardData?.takwimCore;
    if(!c||c.active===false)return null; // Backward compatibility before V7.1 sync.
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    if(c.disahkan!==true||c.asOfDate!==today||!c.day)return {school:false,status:'BELUM DISELARASKAN',nama:'Takwim rasmi belum diselaraskan.'};
    return c.day;
  }
  function fiTakwimStatusLabel_(){
    const d=fiTakwimTodayDashboard_();if(!d||d.school)return '';
    return d.status==='CUTI'?(d.nama||'Cuti sekolah'):d.status==='HUJUNG MINGGU'?'Hari minggu':d.status==='KESEDIAAN'?'Minggu kesediaan':d.status==='BELUM DITETAPKAN'?'Hari sekolah belum ditetapkan':'Takwim rasmi belum diselaraskan';
  }
  function waktuKiniDanSeterusnya(){
    const block=fiTakwimStatusLabel_();if(block)return '<div class="status-copy">'+escapeHtml(block)+'</div>';
    const day=todayDay(),now=nowMsia(),minute=now.getHours()*60+now.getMinutes();
    const available=Boolean(dashboardData?.jadualTersedia);
    const list=available?blokBergabung(day):[];
    const current=list.find(s=>s.startMin<=minute&&minute<s.endMin);
    const next=list.find(s=>s.startMin>minute);
    function tile(label,s,isCurrent){
      const absent=available?(isCurrent?'Tiada kelas sekarang':'Tiada kelas selepas ini'):'Belum tersedia';
      return `<div class="class-mini ${isCurrent?'class-mini-now':'class-mini-next'}"><div class="class-mini-label"><span class="class-mini-dot"></span>${label}</div>`+
        (s?`<strong class="class-mini-subject" title="${escapeHtml(s.subjek)}">${escapeHtml(kodSubjekKad(s.subjek))}</strong><span class="class-mini-class">${escapeHtml(s.kelas||'Kelas tidak dinyatakan')}</span><span class="class-mini-time">${escapeHtml(masaPaparan(s.mula))} – ${escapeHtml(masaPaparan(s.tamat))}</span>`:
        `<span class="class-mini-absent">${absent}</span>`)+`</div>`;
    }
    return `<div class="class-mini-pair">${tile('Sekarang',current,true)}${tile('Selepas',next,false)}</div>`;
  }
  function tugasHariIni(){if(typeof window.fiTM534DutyWidgetHtml==='string')return window.fiTM534DutyWidgetHtml;const x=dashboardData?.tugasBertugas;
    if(x?.disahkan===true){if(x.bertugas===false)return `<div class="status-copy">Kumpulan anda tidak bertugas minggu ini.</div>`;
    if(x.bertugas===true)return `<div class="highlight-copy">${escapeHtml(x.kumpulan||'Guru Bertugas')}</div><div class="status-copy">${escapeHtml(x.catatan||'Sila semak tugasan anda.')}</div>`;}
    return `<div class="status-copy">Maklumat tugas hari ini belum tersedia.</div>`;}
  // Privasi V5.1: Jangan papar bilangan sekolah daripada dashboardData.reliefHariIni.
  // Sumber tunggal: dokumen awam jadual dan tapis replacementUid === auth.uid.
  function reliefHariIni(){return window.fi51ReliefWidgetHtml||
    '<div class="status-copy">Menyemak tugasan relief saya…</div>';}
  function tindakanSaya(){const t=dashboardData?.tindakanSaya;
    if(t?.disahkan===true&&Number.isFinite(t.jumlah))return `<span class="big-metric">${t.jumlah}</span><span class="status-copy">${t.jumlah?'Tindakan memerlukan perhatian':'Tiada tindakan tertunggak'}</span>`;
    return `<div class="status-copy">Maklumat tindakan hari ini belum tersedia.</div>`;}
  function summaryWidget(kind,title,content,icon){return `<article class="card-coligo summary-widget theme-${kind}"><div class="summary-head"><div class="summary-icon">${qIcon(icon)}</div><h3>${escapeHtml(title)}</h3></div><div class="summary-content">${content}</div></article>`;}
  // Fi V6: susunan mobile milik dashboard sendiri, tanpa skrip mobile V4 yang menulis semula navigasi.
  let fiV6ScheduleOpen=false,fiV6AttendanceDetail=false,fiV6SelectedClassName='',fiV8AttendanceSection='rekod';
  function fiV6Mobile(){return window.matchMedia('(max-width:767px)').matches;}
  function fiV6Header(){
    r43ShellSync();
    fiJejakRefreshNav();
    const jejak=!$('jejak-workspace').hidden,opr=!$('opr-workspace').hidden;fiJejakHeaderMode();oprDesktopHeading(opr);
    document.body.classList.toggle('fi-v6-on-opr',opr);document.body.classList.toggle('p04r2-ann-open',opr&&oprWorkspaceMode==='announcement');
    const attendance=!$('kehadiran-workspace').hidden;
    const keberadaan=!$('keberadaan-workspace').hidden;
    const relief=!$('relief-workspace').hidden;
    const tugasan=!$('tugasan-workspace').hidden;
    const fiJadual=!$('fi-jadual-workspace').hidden;
    const hemMurid=!$('pengurusan-murid-workspace').hidden;
    const back=$('v4-back');
    if(!fiV6Mobile()){back.hidden=true;return;}
    // Read-only Manual/Jadual workspace participates in normal PWA Back.
    back.hidden=!(fiV6ScheduleOpen||attendance||keberadaan||relief||tugasan||fiJadual||hemMurid||jejak||opr||activePage!=='laman_utama');
    $('v4-header-title').textContent=opr?oprWorkspaceTitle():jejak?'Smart e-Jejak':fiV6ScheduleOpen?'Jadual Waktu':attendance?(fiV6AttendanceDetail?fiV6SelectedClassName||'Kehadiran Murid':fiV8AttendanceSection==='semakan'?'Semakan Kehadiran':'Kehadiran Kelas'):keberadaan?'e-Keberadaan':relief?'e-Relief':tugasan?'e-Tugasan Mingguan':fiJadual?r14ModuleTitle($('fi-jadual-workspace-frame').dataset.r14Mode):hemMurid?'Pengurusan Murid':activePage!=='laman_utama'?MENUS[activePage].title:'SeMAKMUR Smart System';
    document.body.classList.toggle('fi-v6-on-jejak',jejak);
    document.body.classList.toggle('fi-v6-on-schedule',fiV6ScheduleOpen);
    document.body.classList.toggle('fi-v6-on-attendance',attendance);
    document.body.classList.toggle('fi-v6-on-keberadaan',keberadaan);
    document.body.classList.toggle('fi-v6-on-relief',relief);
    document.body.classList.toggle('fi-v6-on-tugasan',tugasan);
    document.body.classList.toggle('fi-v6-on-hem-murid',hemMurid);
    document.body.classList.toggle('v4-on-home',!attendance&&!keberadaan&&!relief&&!tugasan&&!fiJadual&&!hemMurid&&!fiV6ScheduleOpen&&!jejak&&!opr);
    document.querySelectorAll('#mobile-bottom-nav .bottom-btn').forEach(b=>b.classList.remove('active'));
    const current=$('fi-bottom-current-module');
    if(current){
      current.querySelector('span').textContent=opr?(oprWorkspaceMode==='announcement'?'Pengumuman':oprWorkspaceMode==='profil'?'Profil':oprWorkspaceMode==='efail'?'e-Fail':oprWorkspaceMode==='erph'?'e-RPH':oprWorkspaceMode==='koku_murid'?'Keahlian KO':oprWorkspaceMode==='koku'?'e-KOKU':'e-OPR'):fiJadual?r14ModuleTitle($('fi-jadual-workspace-frame').dataset.r14Mode):tugasan?'e-Tugasan':relief?'e-Relief':keberadaan?'Keberadaan':'Kehadiran';
      current.querySelector('i').className=opr?(oprWorkspaceMode==='announcement'?'fa-solid fa-bullhorn':oprWorkspaceMode==='profil'?'fa-solid fa-id-card':oprWorkspaceMode==='efail'?'fa-solid fa-folder-open':'fa-solid fa-file-lines'):fiJadual?($('fi-jadual-workspace-frame').dataset.r14Mode==='manual'?'fa-solid fa-book-bookmark':'fa-solid fa-calendar-days'):tugasan?'fa-solid fa-clipboard-check':relief?'fa-solid fa-person-chalkboard':keberadaan?'fa-solid fa-clipboard-check':'fa-solid fa-clipboard-user';
      current.setAttribute('aria-label',opr?'Modul '+oprWorkspaceTitle():fiJadual?'Modul '+r14ModuleTitle($('fi-jadual-workspace-frame').dataset.r14Mode):tugasan?'Modul e-Tugasan Mingguan':relief?'Modul e-Relief':keberadaan?'Modul e-Keberadaan':'Modul Kehadiran');
    }
    const active=opr?'.fi-v5-bottom-attendance':jejak?'.fi-v5-bottom-jejak':attendance||keberadaan||relief||tugasan||fiJadual||hemMurid?'.fi-v5-bottom-attendance':'.fi-v5-bottom-home';
    $("mobile-bottom-nav").querySelector(active)?.classList.add('active');
  }
  function fiV6OpenSchedule(){r14CancelEntry();if(fi123GuardNav_('personalSchedule'))return;
    closeOprWorkspace(true);closeJejakWorkspace(true);
    if(!dashboardAuthenticated){showInfo('Dashboard sedang menyediakan data.');return;}
    fiV6ScheduleOpen=true;
    closeKehadiranWorkspace(true);
    closeKeberadaanWorkspace(true);closeReliefWorkspace(true);closePengurusanMuridWorkspace(true);closeTugasanWorkspace(true);closeFiJadualWorkspace(true);
    $('page-scroll').classList.remove('hidden');
    $('fi-v6-schedule-screen').hidden=false;
    const sim=fi123Context();const day=sim?new Date(sim.date+'T12:00:00Z').getUTCDay():0;
    $('fi-v6-day').value=sim?DAYS[Math.max(0,Math.min(4,day-1))]:(DAYS.includes(todayDay())?todayDay():'Isnin');
    fiV6RenderSchedule(); fiV6Header();
    $('page-scroll').scrollTo({top:0,behavior:'instant'});
  }
  function fiV6CloseSchedule(){document.getElementById('r12-own-mobile')?.remove();fi123ScheduleEpoch++;fi123ScheduleCache=null;fiV6ScheduleOpen=false;$('fi-v6-schedule-screen').hidden=true;fiV6Header();}
  function r43ShellSync(){
    const pane=$('opr-workspace'),active=!!pane&&!pane.hidden&&oprWorkspaceMode==='erph'&&fiV6Mobile();
    document.body.classList.toggle('r42-erph-pwa',active);
    const refresh=$('r42-erph-refresh');if(refresh){const ann=!!pane&&!pane.hidden&&oprWorkspaceMode==='announcement'&&fiV6Mobile();refresh.hidden=!(active||ann);refresh.setAttribute('aria-label',ann?'Muat semula pengumuman':'Muat semula e-RPH');}
    const title=$('v4-header-title');if(active&&title&&title.textContent!=='Smart e-RPH')title.textContent='Smart e-RPH';
    if(active){const bar=$('mobile-bottom-nav'),h=bar?.getBoundingClientRect?.().height;
      if(h>0)pane.style.setProperty('--r43-bottom-height',h+'px');
    }else pane?.style.removeProperty('--r43-bottom-height');
  }
  let r43ExitPending=false,r43ExitReplay=false;
  async function r43AllowExit(){
    const koku=r111KokuActive();if(!koku&&!r42ErphActive())return true;
    if(fiP03BPending||r43ExitPending)return false;
    const frame=oprActiveFrame_(),gen=oprWorkspaceEpoch;let ok=false;
    try{r43ExitPending=true;const w=koku?frame?.contentWindow?.FiKokuWorkspace:frame?.contentWindow?.FiERPHWorkspace;ok=w?.canLeave?await w.canLeave():false;}catch(_){}finally{r43ExitPending=false;}
    return ok===true&&gen===oprWorkspaceEpoch&&frame===oprActiveFrame_()&&(koku?r111KokuActive():r42ErphActive());
  }
  function r111KokuActive(){return ['koku','koku_murid'].includes(oprWorkspaceMode)&&!$('opr-workspace')?.hidden&&fiOprCanOpen();}
  function r42ErphActive(){return fiV6Mobile()&&oprWorkspaceMode==='erph'&&!$('opr-workspace')?.hidden&&fiOprCanOpen();}
  function r42ErphBack(){if(!r42ErphActive())return false;if(fiP03BPending)return true;try{return oprActiveFrame_()?.contentWindow?.FiERPHWorkspace?.back?.()===true;}catch(e){return true;}}
  function r42ErphArm(){if(!r42ErphActive()||history.state?.r42Erph===true)return;try{history.pushState({...history.state,r42Erph:true},'',location.href);}catch(e){}}
  function r42ErphDisarm(){if(history.state?.r42Erph!==true)return;try{const state={...history.state};delete state.r42Erph;history.replaceState(state,'',location.href);}catch(e){}}
  window.addEventListener('popstate',()=>{if(!r42ErphActive())return;if(r42ErphBack()){r42ErphArm();return;}closeOprWorkspace();});
  window.FiTMHeaderBackBuild='MASTER-UI-05';
  function fiV6Back(){r14CancelEntry();
    if(fiV6ScheduleOpen){fiV6CloseSchedule();return;}
    if(!$('kehadiran-workspace').hidden){
      if(fiV6AttendanceDetail){
        $('kehadiran-workspace-frame').contentWindow?.postMessage({type:'semakmur-fi-back-to-classes'},location.origin);
      }else if(fiV8AttendanceSection==='semakan') {
        $('kehadiran-workspace-frame').contentWindow?.postMessage({type:'semakmur-fi-back-to-record'},location.origin);
      }else closeKehadiranWorkspace();
      return;
    }
    if(!$('keberadaan-workspace').hidden){closeKeberadaanWorkspace();return;}
    if(!$('relief-workspace').hidden){closeReliefWorkspace();return;}
    if(!$('tugasan-workspace').hidden){try{if($('tugasan-workspace-frame')?.contentWindow?.SeMAKMUR_TM5_UI?.back?.()===true)return;}catch(e){showInfo('Navigasi modul belum tersedia. Sila cuba lagi.');return;}closeTugasanWorkspace();return;}
    if(!$('fi-jadual-workspace').hidden){closeFiJadualWorkspace();return;}
    if(!$('pengurusan-murid-workspace').hidden){closePengurusanMuridWorkspace();return;}
    if(!$('opr-workspace').hidden){if(r42ErphActive()&&r42ErphBack())return;if(['koku','koku_murid'].includes(oprWorkspaceMode)&&oprActiveFrame_()?.contentWindow?.FiKokuWorkspace?.back?.()===true)return;closeOprWorkspace();return;}
    if(!$('jejak-workspace').hidden){closeJejakWorkspace();return;}
    switchMainMenu('laman_utama');
  }
  let fi123ScheduleEpoch=0,fi123ScheduleCache=null;
  function fiR12OwnMount_(host,id,inside=false){
    if(!host||!['http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin)||fi123Locked()||!dashboardAuthenticated||document.getElementById(id))return;
    const wrap=document.createElement('section');wrap.id=id;wrap.className='space-y-2';
    const btn=document.createElement('button');btn.type='button';btn.className='fi-v6-day-picker';btn.textContent='Pratonton jadual rasmi saya';
    const content=document.createElement('div');content.setAttribute('role','status');wrap.append(btn,content);inside?host.prepend(wrap):host.before(wrap);
    let displayTimer=null;
    btn.onclick=async()=>{
      const u=auth?.currentUser,uid=u?.uid,scope=()=>wrap.isConnected&&dashboardAuthenticated&&!fi123Locked()&&!!uid&&auth.currentUser?.uid===uid&&auth.currentUser?.email===u.email&&auth.currentUser?.emailVerified===true&&window.FiAuthenticatedUser?.uid===uid;
      if(!scope()||btn.disabled)return;if(displayTimer!==null){clearInterval(displayTimer);displayTimer=null;}btn.disabled=true;content.textContent='Memuatkan jadual rasmi akan datang…';
      try{
        const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('URL API tidak sah.');
        const idToken=await u.getIdToken(),nonce=crypto.randomUUID();if(!scope())throw Error('Sesi berubah.');
        const result=await fiV5Bridge_({url,nonce,prefix:'fi-r12-own-',payload:JSON.stringify({action:'fiRecovery106',operation:'ttOwnPreview',idToken,nonce}),scope,timeout:60000,timeoutMessage:'Jadual belum dapat disahkan.',closedMessage:'Sesi berubah.',submitMessage:'Permintaan gagal dihantar.',validate:r=>{if(!scope()||r.ok!==true)throw Error(r.error||'Jadual belum disahkan.');return r.timetablePreview;}});
        if(!scope())return;
        const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x,clock=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
        const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
        if(result?.build!=='R12-OWN'||result.today!==today||typeof result.available!=='boolean'||!Array.isArray(result.days))throw Error('Respons jadual tidak sah.');
        if(!result.available){content.textContent='Tiada jadual rasmi akan datang yang disahkan.';return;}
        if(!date(result.monday)||!date(result.effective)||typeof result.preOpening!=='boolean'||result.days.length!==5||new Date(result.monday+'T12:00:00Z').getUTCDay()!==1||result.days.some((d,i)=>d.date!==new Date(Date.parse(result.monday+'T12:00:00Z')+i*86400000).toISOString().slice(0,10)||typeof d.school!=='boolean'||typeof d.pending!=='boolean'||!Array.isArray(d.rows)||d.rows.length>100||d.rows.some(s=>!clock(s.start)||!clock(s.end)||s.start>=s.end||typeof s.subject!=='string'||s.subject.length>240||typeof s.className!=='string'||s.className.length>160||!['','TRANSISI','KECERIAAN'].includes(s.programme))))throw Error('Respons jadual tidak sah.');
        content.replaceChildren();const note=document.createElement('p');note.textContent='Pratonton sahaja · Kuat kuasa '+result.effective+' · Minggu '+result.monday;content.append(note);
        for(const d of result.days){const line=document.createElement('details'),head=document.createElement('summary');head.textContent=d.date+(d.school?'':' · Bukan hari persekolahan');line.append(head);for(const s of d.rows){const row=document.createElement('div');row.className='slot-item';row.textContent=s.start+' – '+s.end+' · '+s.className+' · '+s.subject+(s.programme?' · '+s.programme:'');line.append(row);}if(d.pending||!d.rows.length){const m=document.createElement('p');m.textContent=d.pending?'Program khas belum disahkan; slot berkaitan tidak dipaparkan.':d.school?'Tiada waktu mengajar dalam pratonton.':'Tiada sesi sekolah.';line.append(m);}content.append(line);}
        // Never retain a projection beyond the active identity / short display lifetime.
        const until=Date.now()+5*60000;displayTimer=setInterval(()=>{if(!scope()||Date.now()>=until){clearInterval(displayTimer);displayTimer=null;content.replaceChildren();}},1000);
      }catch(e){if(scope())content.textContent=e.message||'Jadual belum dapat disahkan.';}finally{if(wrap.isConnected)btn.disabled=false;}
    };
  }
  function fiV6RenderSchedule(){
    const day=$('fi-v6-day').value;
    if(fi123Locked()){
     const c=fi123Context(),host=$('fi-v6-day-schedule-list'),key=c&&c.runId+'|'+c.revision+'|'+day;
     if(!c){host.textContent='Konteks ujian tidak aktif.';return;}
     if(fi123ScheduleCache?.key===key||fi123ScheduleCache?.pending===key)return;
     const epoch=++fi123ScheduleEpoch;fi123ScheduleCache={pending:key};host.textContent='Memuatkan jadual ujian…';
     fi123ModuleRequest_('personalSchedule',{day:DAYS.indexOf(day)+1}).then(r=>{
      if(epoch!==fi123ScheduleEpoch||!fiV6ScheduleOpen||fi123Context()?.revision!==c.revision)return;
      $('fi-v6-schedule-date').textContent=day+' · '+r.date+' · UJIAN';
      host.innerHTML=r.lessons.length?r.lessons.map(s=>'<div class="slot-item"><span class="time">'+escapeHtml(s.from)+' – '+escapeHtml(s.to)+'</span><div><strong>'+escapeHtml(s.title)+'</strong><div class="text-quiet">'+escapeHtml(s.className)+(s.absent?' · Cuti':s.relief?' · Relief':s.swap?' · Time Swap':'')+'</div></div></div>').join(''):'<div class="empty-info">'+escapeHtml(r.school?'Tiada waktu mengajar.':r.status||'Cuti sekolah')+'</div>';
      fi123ScheduleCache={key};
     }).catch(e=>{if(epoch===fi123ScheduleEpoch){host.textContent=e.message;fi123ScheduleCache=null;}});
     return;
    }
    $('fi-v6-schedule-date').textContent=day;
    $('fi-v6-day-schedule-list').innerHTML=scheduleDay(day);fiR12OwnMount_($('fi-v6-day-schedule-list'),'r12-own-mobile');
  }
  function fiV6MobileRefresh(){
    if(!fiV6Mobile())return;
    const p=dashboardData?.profile||{};
    const nick=p.namaPenuh||currentUser?.name||'Guru SeMAKMUR';
    $('fi-v6-profile-name').textContent=nick;
    $('fi-v8-profile-email').textContent=p.email||currentUser?.email||'Akaun MOE';
    $('fi-v6-profile-initial').textContent=initials(p.namaSamaran||nick);
    const img=$('fi-v6-profile-photo'),raw=String(p.gambarProfil||p.fotoUrl||'').trim();
    const url=/^https:\/\/[^\s<>"']+$/i.test(raw)?raw:'';
    if(url){if(img.src!==url)img.src=url;img.onload=()=>{img.hidden=false;$('fi-v6-profile-initial').hidden=true;};img.onerror=()=>{img.hidden=true;$('fi-v6-profile-initial').hidden=false;};}
    else {img.hidden=true;$('fi-v6-profile-initial').hidden=false;img.removeAttribute('src');}
    $('fi-v6-date-short').textContent=new Intl.DateTimeFormat('ms-MY',{day:'numeric',month:'short',timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
    $('fi-v6-now-pair').innerHTML=waktuKiniDanSeterusnya();
    $('fi-v6-relief-value').innerHTML=reliefHariIni();
    $('fi-v6-duty-value').innerHTML=tugasHariIni();
    $('fi-v6-actions-value').innerHTML=tindakanSaya();
    const root=$('fi-v6-home-schedule-list'),day=todayDay(),block=fiTakwimStatusLabel_(),slots=!block&&dashboardData?.jadualTersedia?blokBergabung(day):[];
    root.innerHTML=slots.length?slots.slice(0,5).map(s=>`<div class="fi-v6-slot"><span class="fi-v6-slot-time">${escapeHtml(masaPaparan(s.mula))} – ${escapeHtml(masaPaparan(s.tamat))}</span><div><strong>${escapeHtml(s.subjek)}</strong><small>${escapeHtml(s.kelas||'')}</small></div><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></div>`).join(''):
      `<div class="fi-v6-no-data">${escapeHtml(block||(!DAYS.includes(day)?'Tiada jadual pada hari minggu.':'Tiada jadual waktu tersedia untuk hari ini.'))}</div>`;
    if(fiV6ScheduleOpen)fiV6RenderSchedule();
  }
  // Ringkasan ketiadaan disediakan oleh FiKRSyncKetiadaanHariIni, bukan senarai cuti mentah.
  // Rekod mentah MC, alasan kesihatan dan dokumen tidak dihantar ke Dashboard umum.
  window.fiApplyKetiadaanHariIni=function(data){
    const host=$('fi-v45-absence-list'),note=$('fi-v45-absence-note');
    if(!host)return;
    if(!data){host.innerHTML='<div class="fi-v6-no-data">Maklumat keberadaan belum diselaraskan.</div>';return;}
    const names={CRK:'CRK',CTR:'CTR',URUSAN_RASMI:'Urusan Rasmi',CUTI_ATAU_URUSAN:'Cuti / Urusan'};
    const items=Array.isArray(data.items)?data.items:[];
    if(note)note.textContent='Rekod dengan sokongan atau tindakan relief · kemas kini berkala';
    host.innerHTML=items.length?items.map(x=>
      '<div class="fi-v45-absence-row"><span class="fi-v45-absence-icon"><i class="fa-solid fa-user-clock" aria-hidden="true"></i></span>'+
      '<span class="fi-v45-absence-details"><strong>'+escapeHtml(x.name||'Guru')+'</strong><small>'+escapeHtml(names[x.category]||'Keberadaan')+' · '+escapeHtml(x.period||'')+'</small></span></div>'
    ).join(''):'<div class="fi-v6-no-data">Tiada rekod ketiadaan yang telah disahkan untuk hari ini.</div>';
  };
  function applySummary(){
    renderShortcuts();
    $('home-summary').innerHTML=summaryWidget('blue','Kelas Sekarang',waktuKiniDanSeterusnya(),'calendar')+
      summaryWidget('amber','Relief Hari Ini',reliefHariIni(),'calendar')+
      summaryWidget('green','Tugasan',tugasHariIni(),'attendance')+
      summaryWidget('violet','Tindakan Saya',tindakanSaya(),'report');
    renderRightSide();fiV6MobileRefresh();
  }
  function scheduleDay(day,context){
    if(context!=='category'&&day===todayDay()&&fiTakwimStatusLabel_())return '<div class="empty-info">'+escapeHtml(fiTakwimStatusLabel_())+'</div>';
    if(!dashboardData?.jadualTersedia)return '<div class="empty-info">Jadual peribadi belum tersedia.</div>';
    const blocks=blokBergabung(day);
    if(!blocks.length)return '<div class="empty-info">Tiada waktu mengajar direkodkan.</div>';
    return blocks.map(s=>`<div class="slot-item"><span class="time">${escapeHtml(masaPaparan(s.mula))} – ${escapeHtml(masaPaparan(s.tamat))}</span><div><strong>${escapeHtml(s.subjek)}</strong><div class="text-quiet">${escapeHtml(s.kelas||'Kelas tidak dinyatakan')}</div></div></div>`).join('');
  }
  function rphForSlot(s){
    const records=dashboardData?.rphStatusHariIni||[];
    const match=records.find(r=>String(r.kelas||'').trim().toUpperCase()===String(s.kelas||'').trim().toUpperCase() && namaSubjek(r.subjek).toUpperCase()===namaSubjek(s.subjek).toUpperCase() && (
      (r.mula&&masaKeMinit(r.mula)===s.startMin) ||
      (r.mula&&r.tamat&&masaKeMinit(r.mula)>=s.startMin&&masaKeMinit(r.tamat)<=s.endMin) ||
      (!r.mula&&!r.tamat)
    ));
    return match?.status||'';
  }
  function rphBadge(s){
    const st=rphForSlot(s);
    const key=String(st).toLowerCase().trim();
    const display=key==='hantar'||key==='dihantar'?'Hantar':key==='draf'?'Draf':key.includes('refleksi')?'Menunggu refleksi':'';
    return `<span class="rph-status ${display?'rph-'+(display==='Hantar'?'sent':display==='Draf'?'draft':'reflect'):'rph-unknown'}" title="${display?'Status e-RPH: '+escapeHtml(display):'Status e-RPH belum diselaraskan'}">${display?escapeHtml(display):'RPH —'}</span>`;
  }
  function renderTimetable(){
    const root=$('right-schedule-list'),hint=$('schedule-context'),dayLabel=$('schedule-today-label');
    if(!root)return;
    const day=todayDay(),weekend=!DAYS.includes(day),holiday=dashboardData?.cutiHariIni;
    dayLabel.textContent=day;
    hint.textContent=day+', '+new Intl.DateTimeFormat('ms-MY',{day:'numeric',month:'long',timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
    if(weekend){root.innerHTML='<div class="schedule-empty"><strong>Tiada jadual waktu hari ini.</strong><span>Hari minggu — Sabtu dan Ahad.</span></div>';return;}
    const core=fiTakwimTodayDashboard_();
    if(core&&!core.school){root.innerHTML='<div class="schedule-empty"><strong>'+escapeHtml(fiTakwimStatusLabel_())+'</strong><span>Tiada kelas rasmi untuk hari ini.</span></div>';return;}
    if(core===null&&holiday?.disahkan===true&&holiday?.cuti===true){
      root.innerHTML='<div class="schedule-empty"><strong>Cuti sekolah hari ini.</strong><span>'+escapeHtml(holiday.nama||'Tiada sesi pengajaran dijadualkan.')+'</span></div>';return;
    }
    if(!dashboardData?.jadualTersedia){root.innerHTML='<div class="schedule-empty">Maklumat jadual waktu belum tersedia.</div>';return;}
    const all=blokBergabung(day);
    if(!all.length){root.innerHTML='<div class="schedule-empty">Tiada jadual waktu hari ini.</div>';return;}
    const n=nowMsia(),minute=n.getHours()*60+n.getMinutes();
    root.innerHTML=all.map(s=>{
      const active=s.startMin<=minute&&minute<s.endMin,ended=s.endMin<=minute;
      const state=active?'current':ended?'done':'upcoming';
      const label=active?'Sedang berlangsung':ended?'Selesai':'Akan datang';
      return `<div class="daily-schedule-card ${state}">
        <div class="schedule-time"><span>${escapeHtml(masaPaparan(s.mula))}</span><span class="schedule-range-dash">–</span><span>${escapeHtml(masaPaparan(s.tamat))}</span></div>
        <div class="schedule-subject"><strong>${escapeHtml(s.subjek)}</strong><span>${escapeHtml(s.kelas||'Kelas belum dinyatakan')}</span></div>
        ${rphBadge(s)}<span class="schedule-status-dot ${state}" aria-label="${label}" title="${label}"></span>
      </div>`;
    }).join('');
  }
  function renderRightSide(){if(!$('right-announcement-list'))return;
    const a=dashboardData?.pengumuman;
    if(a?.disahkan===true&&Array.isArray(a.senarai)&&a.senarai.length){$('right-announcement-list').innerHTML=a.senarai.slice(0,5).map(x=>`<div class="notice-item"><span class="notice-symbol">${qIcon('mail')}</span><div><strong>${escapeHtml(x.tajuk||'Makluman')}</strong><span>${escapeHtml(x.ringkasan||'')}</span></div></div>`).join('');}
    else $('right-announcement-list').innerHTML='<div class="info-placeholder">Tiada pengumuman yang telah diselaraskan untuk dipaparkan.</div>';
    const calendar=dashboardData?.takwimTerkini || dashboardData?.takwim;
    const host=$('right-calendar-list');
    if(host){
      if(calendar?.disahkan===true && Array.isArray(calendar.senarai) && calendar.senarai.length){
        host.innerHTML=calendar.senarai.slice(0,5).map(x=>`<div class="notice-item"><span class="notice-symbol">${qIcon('calendar')}</span><div><strong>${escapeHtml(x.tajuk||x.aktiviti||'Aktiviti')}</strong><span>${escapeHtml(x.tarikh||x.tarikhMula||'')}</span></div></div>`).join('');
      }else host.innerHTML='<div class="info-placeholder">'+(calendar?.disahkan===true?'Tiada aktiviti akan datang dalam takwim.':'Maklumat Takwim Terkini belum diselaraskan.')+'</div>';
    }
    renderTimetable();
  }
  let rightPanelHidden=false;
  function toggleRightPanel(){
    rightPanelHidden=!rightPanelHidden;
    const panel=$('right-panel'),left=$('main-left-column');
    panel.classList.toggle('hidden',rightPanelHidden);
    left.classList.toggle('xl:col-span-8',!rightPanelHidden);
    left.classList.toggle('xl:col-span-12',rightPanelHidden);
    $('toggle-right-text').textContent=rightPanelHidden?'Buka Panel Kanan':'Sorok Panel Kanan';
    $('btn-toggle-right').setAttribute('aria-expanded',String(!rightPanelHidden));
  }
  function renderRoleList(roles,limit=5){
    if(!roles?.length)return '<div class="empty-info">Tiada pelantikan aktif untuk ditunjukkan pada masa ini.</div>';
    return roles.slice(0,limit).map(r=>`<div class="border-b border-slate-100 pb-3 last:border-0 last:pb-0"><div class="font-extrabold text-[13px] text-slate-700">${escapeHtml(r.peranan||'Ahli Jawatankuasa')}</div><div class="text-[13px] text-slate-500 mt-0.5">${escapeHtml(r.jawatankuasa||'Tugasan sekolah')}</div></div>`).join('');
  }
  function categoryRoles(key){
    const roles=dashboardData?.peranan||[];
    const matches={pentadbiran:/pentadbiran|pengurusan|tugas|bertugas/i,kurikulum:/kurikulum|akademik|panitia/i,hem:/hem|hal ehwal murid|kebajikan|disiplin/i,kokurikulum:/kokurikulum|ko kurikulum|sukan|kelab/i,lain_lain:/lain/i}[key];
    return key==='lain_lain'?[]:roles.filter(r=>matches.test(r.kategori||''));
  }
  function fiV8SchoolSummaryHTML(){
    const s=window.FiSchoolSummary, n=v=>Number.isFinite(Number(v))?Number(v):null;
    const value=v=>n(v)===null?'—':`${v}%`;
    if(!s)return `<div class="fi-v8-hem-metrics"><div>Kehadiran Hari Ini<strong>—</strong><small>Ringkasan belum diselaraskan</small></div><div>Kehadiran Bulanan<strong>—</strong><small>Menunggu proses Auto Sync</small></div><div>Kelas Kehadiran Penuh<strong>—</strong><small>Menunggu data rasmi</small></div><div>Kelas Belum Direkod<strong>—</strong><small>Menunggu data rasmi</small></div></div>`;
    const full=Array.isArray(s.fullAttendanceClasses)?s.fullAttendanceClasses:[];
    return `<div class="fi-v8-hem-metrics"><div>Kehadiran Hari Ini<strong>${escapeHtml(value(s.todayRate))}</strong><small>${escapeHtml(s.recordedClasses)} kelas telah merekod</small></div><div>Kehadiran Bulanan<strong>${escapeHtml(value(s.monthlyRate))}</strong><small>Purata rekod tersedia, bukan kelas yang belum direkod</small></div><div>Kelas Kehadiran Penuh<strong>${escapeHtml(s.fullAttendanceCount ?? full.length)}</strong><small>${escapeHtml(full.slice(0,3).join(', ')||'Tiada kelas penuh')}</small></div><div>Kelas Belum Direkod<strong>${escapeHtml(s.unrecordedClasses)}</strong><small>Daripada ${escapeHtml(s.activeClasses)} kelas aktif</small></div></div>`;
  }
  window.fiApplySchoolSummary=function(data){window.FiSchoolSummary=data;if(activePage!=='laman_utama')renderCategories(activePage);};
  function renderCategories(key){
    const menu=MENUS[key];if(!menu)return;
    $('category-title').textContent=menu.title;
    $('category-desc').textContent=menu.subtitle;
    $('category-label').textContent='RUANG KERJA · '+menu.title.toUpperCase();
    const roles=categoryRoles(key);
    $('role-count').textContent=String(roles.length);
    $('category-roles').innerHTML=renderRoleList(roles,15);
    if(key==='kurikulum'){
      const all=dashboardData?.jadual||[];
      const count=all.length;
      $('category-overview').innerHTML=`<p class="text-[13px] text-slate-600">${dashboardData?.jadualTersedia?count+' waktu mingguan direkodkan dalam jadual peribadi anda.':'Jadual peribadi belum tersedia.'}</p><div id="weekly-timetable" class="mt-3 space-y-3">${DAYS.map(day=>`<div><div class="font-extrabold text-[13px] text-[#24789e] py-2">${day}</div><div class="space-y-2">${scheduleDay(day,'category')}</div></div>`).join('')}</div></div>`;
      fiR12OwnMount_($('category-overview'),'r12-own-desktop',true);
    } else if(key==='hem'){
      const guru=dashboardData?.profile?.guruKelas;
      $('category-overview').innerHTML=`<div class="fi-v8-hem-header">${guru?'Guru Kelas: '+escapeHtml(guru):'Ringkasan Kehadiran Sekolah'}</div>`+fiV8SchoolSummaryHTML();
      // Statistik HEM akan menggunakan dokumen ringkasan Firestore rasmi, bukan angka contoh.
      return;
    } else if(false&&key==='hem'&&dashboardData?.profile?.guruKelas){
      $('category-overview').innerHTML=`<div class="info-pill inline-block">Guru Kelas: ${escapeHtml(dashboardData.profile.guruKelas)}</div><p class="text-[13px] text-slate-500 mt-2">Rekod kehadiran dan tindakan kelas akan dipaparkan selepas modul HEM disambungkan.</p>`;
    } else {
      $('category-overview').innerHTML=`<div class="empty-info">${escapeHtml(CATEGORY_BLURB[key])}</div>`;
    }
    if(key!=='hem')$('category-overview').insertAdjacentHTML('beforeend','<div class="fi-v8-hem-header" style="margin-top:16px">Statistik Kehadiran Sekolah</div>'+fiV8SchoolSummaryHTML());
    // Pautan modul bidang telah dipindahkan ke bahagian atas, tanpa pendua di bawah.
  }
  function switchMainMenu(key){if(fi123GuardNav_('other'))return;if(!MENUS[key])return;fiJejakCloseQuick();closeOprWorkspace(true);closeJejakWorkspace(true);activePage=key;
    $('breadcrumb-text').textContent=MENUS[key].title;
    renderShortcuts(key);
    $('right-my-roles-panel').classList.toggle('hidden',key==='laman_utama');
    $('page-laman_utama').classList.toggle('hidden',key!=='laman_utama');

    $('page-category').classList.toggle('hidden',key==='laman_utama');
    if(key!=='laman_utama')renderCategories(key);
    document.querySelectorAll('[data-page]').forEach(btn=>{btn.classList.toggle('active',btn.dataset.page===key);});
    $('page-scroll').scrollTo({top:0,behavior:'instant'});
    closeMobileMenu();fiV6Header();
  }
  function toggleMobileMenu(){const side=$('sidebar-container');const open=side.classList.contains('-translate-x-full');
    side.classList.toggle('-translate-x-full',!open);$('sidebar-backdrop').classList.toggle('active',open);$('mobile-action-menu').setAttribute('aria-expanded',String(open));}
  function closeMobileMenu(){if(window.innerWidth>=768)return; $('sidebar-container').classList.add('-translate-x-full');$('sidebar-backdrop').classList.remove('active');$('mobile-action-menu').setAttribute('aria-expanded','false');}
  function openProfile(){if(fi123GuardNav_('other'))return;
    openOprWorkspace('profil');
  }
  window.openProfile=openProfile;
  function closeProfile(){$('profile-modal').classList.add('hidden');$('profile-modal').classList.remove('flex');}
  async function saveProfile(event){
    event.preventDefault();
    showInfo('Suntingan profil belum diaktifkan dalam Fi V4.');
  }
  async function handleLogout(){
    // Fi V4: log keluar hanya daripada Firebase Auth, tiada API Apps Script.
    dashboardAuthenticated=false;try{sessionStorage.removeItem('semakmur-p04-ann-pending-r1');}catch(_){}fiJejakSetAccess(false);
    try{await window.FiDashboard?.signOutOnly?.();}
    catch(e){location.replace('../Fi-LoginSession.html');}
  }
  function updateClock(){
    const d=nowMsia(),hour=d.getHours(),displayHour=hour%12||12;
    $('header-date').textContent=dateText(new Date());
    const period=hour<12?'pagi':hour<14?'tengah hari':hour<19?'petang':'malam';
    $('header-time').textContent=displayHour+':'+String(d.getMinutes()).padStart(2,'0')+' '+period;
    if(dashboardData){
      renderTimetable();fiV6MobileRefresh();
      const content=$('home-summary')?.querySelector('.summary-widget.theme-blue .summary-content');
      if(content)content.innerHTML=waktuKiniDanSeterusnya(); // kalkulasi setempat ikut jam
    }
  }
  // Paparkan kerangka dashboard segera. Tiada data pengguna digunakan sebelum backend mengesahkan sesi.
  function loadingLines(){return '<div class="sema-loading-row" aria-hidden="true"><div class="sema-loading-line long"></div><div class="sema-loading-line medium"></div><div class="sema-loading-line short"></div></div>';}
  function showInstantShell(){
    renderShortcuts();
    const mini='<div class="class-mini-pair">'+
      '<div class="class-mini class-mini-now"><div class="class-mini-label"><span class="class-mini-dot"></span>Sekarang</div>'+loadingLines()+'</div>'+ 
      '<div class="class-mini class-mini-next"><div class="class-mini-label"><span class="class-mini-dot"></span>Selepas</div>'+loadingLines()+'</div></div>';
    $('home-summary').innerHTML=
      summaryWidget('blue','Kelas Sekarang',mini,'calendar')+
      summaryWidget('amber','Relief Hari Ini',loadingLines(),'calendar')+
      summaryWidget('green','Tugasan',loadingLines(),'attendance')+
      summaryWidget('violet','Tindakan Saya',loadingLines(),'report');
    $('schedule-today-label').textContent=todayDay();
    $('schedule-context').textContent='';
    $('right-schedule-list').innerHTML='<div class="sema-loading-block" aria-label="Menyiapkan jadual">'+loadingLines()+'</div><div class="sema-loading-block">'+loadingLines()+'</div>';
    $('right-announcement-list').innerHTML='<div class="sema-loading-block">'+loadingLines()+'</div>';
    $('right-calendar-list').innerHTML='<div class="sema-loading-block">'+loadingLines()+'</div>';
  }
  // Fi V4: Identiti dipaparkan hanya selepas Firebase mengesahkan Firestore.
  function showRememberedGreeting(){return; /* tiada cache identiti sesi lama */

    try {
      const loggedIn=Boolean(localStorage.getItem('SEMAKMUR_PWA_REFRESH_TOKEN') || sessionStorage.getItem('SEMAKMUR_SESSION_TOKEN'));
      if(!loggedIn)return;
      const raw=sessionStorage.getItem('CURRENT_USER')||localStorage.getItem('SAVED_MOE_USER');
      if(!raw)return;
      const saved=JSON.parse(raw);
      if(!saved || !['guru','admin','admin_choice'].includes(String(saved.role||'')) && saved.is_admin!==true)return;
      const name=String(saved.name||saved.nama||saved.Nama_Penuh||'').trim();
      if(name && name.length<=130){$('header-user-name').textContent=name;$('header-user-name').title=name;}
      const nick=String(saved.Nama_Samaran||saved.namaSamaran||'').trim();
      if(nick&&nick.length<=50){$('user-display-name').textContent=nick;$('sidebar-avatar-initial').textContent=initials(nick);$('mobile-avatar-initial').textContent=initials(nick);}
      requestAnimationFrame(fitName);
    }catch(_e){ /* Paparan tetap berfungsi tanpa maklumat sebelumnya. */ }
  }
  function sendToLogin(){
    dashboardAuthenticated=false;try{sessionStorage.removeItem('semakmur-p04-ann-pending-r1');}catch(_){}fiJejakSetAccess(false);
    $('v4-launch-message').textContent='Sila log masuk menggunakan akaun Google anda.';
    window.FiDashboard?.showSignIn?.();
  }
  // Identiti dipadankan dengan respons backend yang telah mengesahkan sesi.
  function identityFromResponse(res){
    const fb=window.FiAuthenticatedUser;
    const email=String(res?.profile?.email||'').trim().toLowerCase();
    if(!fb||!email||String(fb.email||'').toLowerCase()!==email)return null;
    const matched=false, trusted=null; // Fi V4: jangan percayai role client untuk keizinan data.
    currentUser={
      email,name:res.profile.namaPenuh||'',role:'guru',
      // Firestore snapshot is NOT a source of permission or admin status.
      is_admin:matched && trusted.is_admin===true,
      guru_kelas:matched?trusted.guru_kelas||'':''
    };
    return currentUser;
  }
  function finishDashboard(res){
    if(!identityFromResponse(res)){sendToLogin();return false;}
    dashboardAuthenticated=true;
    dashboardData=res;
    fiJejakSyncAccess();
    applyProfile();applySummary();
    $('right-my-roles').innerHTML=renderRoleList(res.peranan);
    if(activePage!=='laman_utama')renderCategories(activePage);
    $('header-status').textContent='Data terkini';setNotice('');
    if(!resumeDone)requestAnimationFrame(resumeLastWorkspace);
    $('v4-launch').hidden=true;fiV6Header();
    fiKehadiranSesiLatar();
    return true;
  }
  function unavailableDashboard(err){
    console.warn('Penyegerakan dashboard belum selesai:',String(err?.message||err));
    $('header-status').textContent='Sambungan belum tersedia';
    setNotice('Maklumat belum dapat dikemas kini. Sila semak sambungan internet.');
    const btn=document.createElement('button');btn.type='button';btn.textContent='Cuba Lagi';
    btn.className='ml-3 font-extrabold underline underline-offset-2';
    btn.addEventListener('click',()=>{setNotice('');hydrateDashboard(true);});
    $('service-notice').appendChild(btn);
    // UI tidak kosong; tidak memaparkan cache peribadi jika belum disahkan.
    if(!dashboardAuthenticated){
      $('home-summary').innerHTML=
        summaryWidget('blue','Kelas Sekarang','<div class="status-copy">Sambungan diperlukan.</div>','calendar')+
        summaryWidget('green','Tugas Hari Ini','<div class="status-copy">Belum dapat disahkan.</div>','attendance')+
        summaryWidget('amber','Relief Hari Ini','<div class="status-copy">Belum dapat disahkan.</div>','calendar')+
        summaryWidget('violet','Tindakan Saya','<div class="status-copy">Belum dapat disahkan.</div>','report');
    }
  }
  // Fi: sumber bacaan Dashboard ialah Firestore peribadi. API asal hanya untuk import/refresh pilihan guru.
  async function hydrateDashboard(){
    if(dashboardRequestPending)return;
    dashboardRequestPending=true;
    try{
      const bridge=await Promise.race([
        window.FiBridgeReady,
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Sambungan data Fi belum sedia.')),18000))
      ]);
      await bridge.load();
    }catch(err){unavailableDashboard(err);}finally{dashboardRequestPending=false;}
  }
  window.fiApplyDashboard = function(res){ return finishDashboard(res); };
  function boot(){
    $('copyright-year').textContent=String(new Date().getFullYear());
    document.body.classList.add('v4-on-home');
    updateClock();setInterval(updateClock,30000);
    $('greeting-text').textContent='Selamat Datang';
    document.addEventListener('click',e=>{const module=e.target.closest('[data-module]');if(module){if(module.dataset.module==='jadual'){if(bolehUrusJadual())openModule('jadual');else if(fiV6Mobile())fiV6OpenSchedule();else openModule('jadual');return;}openModule(module.dataset.module);return;}
      const page=e.target.closest('[data-page]');if(page){r14CancelEntry();fiV6CloseSchedule();closeErphWorkspace();closeKehadiranWorkspace();closeKeberadaanWorkspace();closeReliefWorkspace();closeTugasanWorkspace();closePengurusanMuridWorkspace();closeFiJadualWorkspace();switchMainMenu(page.dataset.page);rememberWorkspace(page.dataset.page);return;}
      const day=e.target.closest('[data-day]');if(day){activeDay=day.dataset.day;renderTimetable();}
    });
    $('kehadiran-workspace-frame').addEventListener('load',fiKehadiranFrameReady);
    window.addEventListener('message',e=>{
      if(e.origin!==location.origin||e.source!==$('relief-workspace-frame')?.contentWindow)return;
      if(e.data?.type==='semakmur-fi-relief-ready'){
        $('relief-workspace-frame').dataset.fiReady='1';
        $('fi-relief-loading').hidden=true;
      }else if(e.data?.type==='semakmur-fi-relief-error'){
        reliefWorkspaceStatus('e-Relief belum dapat dibuka',String(e.data.message||'Semak sambungan Firebase.'),true);
      }
    });
    window.addEventListener('message',e=>{
      if(e.origin!==location.origin||e.source!==$('tugasan-workspace-frame')?.contentWindow)return;
      if(e.data?.type==='semakmur-tm-ready'){tmH1Stop();
        $('tugasan-workspace-frame').dataset.fiReady='1';
        $('fi-tugasan-loading').hidden=true;
      }else if(e.data?.type==='semakmur-tm-error'){tmH1Stop();
        tugasanWorkspaceStatus('e-Tugasan Mingguan belum dapat dibuka','Semak sesi dan sambungan Firebase.',true);
      }
    });
    window.addEventListener('message',e=>{
      if(e.origin!==location.origin||e.source!==$('fi-jadual-workspace-frame')?.contentWindow||$('fi-jadual-workspace')?.hidden)return;
      const mode=$('fi-jadual-workspace-frame').dataset.r14Mode;
      if(['manual','timetable'].includes(mode)&&e.data?.kind!==mode)return;
      if(e.data?.type==='semakmur-fi-jw-ready'){
        fiJadualStopWatchdog();
        $('fi-jadual-workspace-frame').dataset.fiReady='1';$('fi-jadual-loading').hidden=true;
      }else if(e.data?.type==='semakmur-fi-jw-progress'){
        const pane=$('fi-jadual-workspace'),frame=$('fi-jadual-workspace-frame');
        if(!pane||pane.hidden||!frame||frame.dataset.fiReady==='1')return;
        fiJadualWorkspaceStatus('Membuka Fi-JadualWaktu…',String(e.data.message||'Memuatkan data…'));
        fiJadualStartWatchdog();
      }else if(e.data?.type==='semakmur-fi-jw-error'){
        fiJadualStopWatchdog();
        if(['manual','timetable'].includes(mode)){const msg=String(e.data.message||'Akses bacaan belum disahkan.');closeFiJadualWorkspace();r14Popup(msg);return;}
        fiJadualWorkspaceStatus('Jadual Waktu belum tersedia',String(e.data.message||'Sila semak akses Fi-Sync.'),true);
      }
    });
    $('keberadaan-workspace-frame').addEventListener('load',()=>{
      // DOM loaded does not equal auth/data ready; child sends verified module state.
      $('keberadaan-workspace-frame').contentWindow?.postMessage({type:'semakmur-fi-kb-request-state'},location.origin);
    });
    window.addEventListener('message',e=>{
      if(e.origin!==location.origin||e.source!==$('keberadaan-workspace-frame')?.contentWindow)return;
      if(e.data?.type==='semakmur-fi-kb-ready'){
        $('keberadaan-workspace-frame').dataset.fiReady='1';
        $('fi-keberadaan-loading').hidden=true;
      }else if(e.data?.type==='semakmur-fi-kb-error'){
        kbWorkspaceStatus('Tidak dapat membuka e-Keberadaan',String(e.data.message||'Sila semak sambungan Firebase.'),true);
      }else if(e.data?.type==='semakmur-fi-kb-back'){
        closeKeberadaanWorkspace();switchMainMenu('laman_utama');
      }else if(e.data?.type==='semakmur-fi-kb-open-relief'){
        // Navigasi daripada iframe Keberadaan: buka workspace Relief di Dashboard,
        // bukan memuatkan Relief di dalam iframe Keberadaan.
        openReliefWorkspace();
      }
    });
    $('v4-back').addEventListener('click',fiV6Back);
    document.addEventListener('click',e=>{
      if(r43ExitReplay||!r42ErphActive()&&!r111KokuActive())return;
      const target=e.target.closest?.('[data-page],[data-module]');if(!target)return;
      // Current module is handled by its own button; sidebar destinations use the exact existing handler.
      if(target.dataset.module===oprWorkspaceMode)return;
      e.preventDefault();e.stopImmediatePropagation();
      void r43AllowExit().then(ok=>{if(!ok)return;r43ExitReplay=true;try{target.click();}finally{r43ExitReplay=false;}});
    },true);
    if(typeof ResizeObserver==='function'){const nav=$('mobile-bottom-nav');if(nav)new ResizeObserver(r43ShellSync).observe(nav);}
    window.addEventListener('resize',r43ShellSync);
    $('fi-bottom-jejak').addEventListener('click',fiJejakOpenQuick);
    $('jejak-workspace-frame').addEventListener('load',fiJejakSendAccess);
    for(const id of ['opr-workspace-frame','opr-erph-keepalive-frame'])$(id).addEventListener('load',e=>{if(e.target===oprActiveFrame_()){oprSendAccess();r43ShellSync();if(r42ErphActive()&&e.target.getAttribute('src')===MODULES.erph.url)r42ErphArm();}});
    $('r42-erph-refresh')?.addEventListener('click',()=>{if(oprWorkspaceMode==='announcement'&&!$('opr-workspace')?.hidden){try{oprActiveFrame_()?.contentWindow?.FiAnnouncementWorkspace?.refresh?.();}catch(_){}return;}if(!r42ErphActive()||fiP03BPending)return;try{oprActiveFrame_()?.contentWindow?.FiERPHWorkspace?.refresh?.();}catch(e){showInfo('Muat semula modul selepas sambungan dipulihkan.');}});
    $('fi-jejak-header-toggle').addEventListener('click',()=>{if(!fiJejakCanOpen()||!fiJejakAdminAllowed||$('jejak-workspace').hidden||fiJejakFrameTimer)return;$('jejak-workspace-frame').contentWindow?.postMessage({type:'SEMAKMUR_JEJAK_UI_MODE',mode:fiJejakMode==='live'?'dummy':'live'},location.origin);});
    $('fi-jejak-frame-retry').addEventListener('click',()=>fiJejakStartFrame(true));
    $('jq-close').addEventListener('click',fiJejakCloseQuick);$('jq-done').addEventListener('click',fiJejakCloseQuick);$('jq-retry').addEventListener('click',fiJejakOpenQuick);$('fi-jejak-quick-dialog').addEventListener('cancel',e=>{e.preventDefault();fiJejakCloseQuick();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)fiJejakCloseQuick();});window.addEventListener('pagehide',fiJejakCloseQuick);
    $('v4-profile').addEventListener('click',openProfile);
    $('v4-bell').addEventListener('click',()=>showInfo('Tiada notifikasi baharu yang disahkan.'));
    $('fi-v6-day').addEventListener('change',fiV6RenderSchedule);
    window.addEventListener('message',e=>{
      if(e.origin!==location.origin||e.source!==$('kehadiran-workspace-frame').contentWindow)return;
      if(e.data?.type==='semakmur-fi-attendance-ready'){
      $('kehadiran-workspace-frame').dataset.fiReady='1';
      $('fi-kehadiran-loading').hidden=true;
    }
    if(e.data?.type==='semakmur-fi-attendance-error'){
      $('kehadiran-workspace-frame').dataset.fiReady='0';$('fi-kehadiran-loading').hidden=true;
    }
    if(e.data?.type==='semakmur-fi-attendance-section'){
        fiV8AttendanceSection=e.data.section==='semakan'?'semakan':'rekod';
        fiV6AttendanceDetail=false;fiV6Header();
        if(!fiV6Mobile())skhDesktopHeading(true);
      }
      if(e.data?.type==='semakmur-fi-attendance-screen'){
        fiV6AttendanceDetail=e.data.screen==='students';
        fiV6SelectedClassName=String(e.data.className||'Kehadiran Murid').slice(0,80);
        fiV6Header();
      }
    });
    $('profile-form').addEventListener('submit',saveProfile);
    $('profile-modal').addEventListener('click',e=>{if(e.target===$('profile-modal'))closeProfile();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeOprWorkspace();closeJejakWorkspace();closeErphWorkspace();closeKehadiranWorkspace();closeKeberadaanWorkspace();closeReliefWorkspace();closeTugasanWorkspace();closePengurusanMuridWorkspace();closeFiJadualWorkspace();closeProfile();closeMobileMenu();}});
    window.addEventListener('resize',()=>{fitName();if(window.innerWidth>=768){$('sidebar-container').classList.remove('-translate-x-full');$('sidebar-backdrop').classList.remove('active');}else{$('sidebar-container').classList.add('-translate-x-full');}});
    showInstantShell();
    fiV6Header();
    showRememberedGreeting();
    // Fi V4: Firebase Authentication digunakan secara terus.
    // Biar browser cat UI dahulu; API dan pembacaan Google Sheets dilakukan secara async.
    requestAnimationFrame(()=>{hydrateDashboard();});
    if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost')){
      navigator.serviceWorker.register('../service-worker.js',{scope:'../'}).catch(()=>{});
    }
  }
  window.addEventListener('DOMContentLoaded',boot);

  // Bestari V4.1: calendar modal, no new backend reads or writes.
  (function installBestariCalendar(){
    const modal=document.getElementById('bestari-calendar-dialog');
    const trigger=document.getElementById('bestari-calendar-trigger');
    if(!modal||!trigger)return;
    let visibleMonth=new Date();visibleMonth.setDate(1);
    let lastFocus=null;
    const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    function eventDate(value){
      const raw=String(value||'').trim();
      let m=/^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
      if(m)return `${m[1]}-${m[2]}-${m[3]}`;
      m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(raw);
      return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:'';
    }
    function officialEvents(){
      const raw=dashboardData?.takwim||dashboardData?.takwimTerkini;
      return raw?.disahkan===true&&Array.isArray(raw?.senarai)?raw.senarai:[];
    }
    function renderCalendar(){
      const y=visibleMonth.getFullYear(),mo=visibleMonth.getMonth(), today=iso(new Date());
      document.getElementById('bestari-calendar-month').textContent=visibleMonth.toLocaleDateString('ms-MY',{month:'long',year:'numeric'});
      const grid=document.getElementById('bestari-calendar-days');
      const events=officialEvents(),range=x=>[eventDate(x.tarikhMula||x.tarikh),eventDate(x.tarikhTamat||x.tarikhMula||x.tarikh)],covers=(x,d)=>{const [a,b]=range(x);return a&&b&&a<=d&&d<=b;};
      const cells=[],pad=(new Date(y,mo,1).getDay()+6)%7,count=new Date(y,mo+1,0).getDate();
      for(let i=0;i<pad;i++)cells.push('<span class="blank" aria-hidden="true"></span>');
      for(let day=1;day<=count;day++){
        const d=iso(new Date(y,mo,day));
        const hit=events.some(x=>covers(x,d));const cls=[d===today?'today':'',hit?'has-event':''].filter(Boolean).join(' ');
        cells.push(`<span class="cal-day ${cls}" aria-label="${day} ${visibleMonth.toLocaleDateString('ms-MY',{month:'long'})} ${y}">${day}${hit?'<i aria-hidden="true"></i>':''}</span>`);
      }
      grid.innerHTML=cells.join('');
      const first=iso(new Date(y,mo,1)),last=iso(new Date(y,mo+1,0));
      const monthEvents=events.filter(x=>{const [a,b]=range(x);return a&&b&&a<=last&&b>=first;});
      document.getElementById('bestari-calendar-events').innerHTML=monthEvents.length
       ?monthEvents.map(x=>`<div class="cal-event"><strong>${escapeHtml(x.tajuk||x.aktiviti||'Aktiviti sekolah')}</strong><span>${escapeHtml(range(x)[0]===range(x)[1]?range(x)[0]:range(x).join(' – '))}</span></div>`).join('')
       :'<p class="cal-empty">Tiada aktiviti diselaraskan untuk bulan ini. Semak Takwim Rasmi apabila tersedia.</p>';
    }
    function close(){modal.hidden=true;document.body.classList.remove('bestari-calendar-open');lastFocus?.focus?.();}
    trigger.addEventListener('click',()=>{lastFocus=document.activeElement;renderCalendar();modal.hidden=false;document.body.classList.add('bestari-calendar-open');document.getElementById('bestari-calendar-close').focus();});
    document.getElementById('bestari-calendar-close').addEventListener('click',close);
    document.getElementById('bestari-calendar-prev').addEventListener('click',()=>{visibleMonth.setMonth(visibleMonth.getMonth()-1);renderCalendar();});
    document.getElementById('bestari-calendar-next').addEventListener('click',()=>{visibleMonth.setMonth(visibleMonth.getMonth()+1);renderCalendar();});
    modal.addEventListener('click',e=>{if(e.target===modal)close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)close();});
  })();
  

  /* Tema desktop V4: nama sambutan daripada label pengguna Fi yang telah disahkan.
     Iframe same-origin menerima CSS desktop; iframe Apps Script cross-origin tidak disentuh. */
  (function(){
    const marker = document.getElementById('header-user-name');
    const display = document.getElementById('bestari-hero-name');
    if(marker && display){
      const update = () => {
        const n = (marker.textContent || '').trim();
        if(n && !/^(dashboard guru|menyemak|selamat datang)/i.test(n)) display.textContent = n;
      };
      new MutationObserver(update).observe(marker,{childList:true,characterData:true,subtree:true});
      update();
    }
    /* Carian sebenar, khusus kad pautan yang sedang dipaparkan; tidak menyentuh data Fi. */
    const search = document.getElementById('bestari-search');
    const moduleGrid = document.getElementById('home-modules');
    if(search && moduleGrid){
      const filter = () => {
        const q = search.value.trim().toLocaleLowerCase('ms');
        moduleGrid.querySelectorAll('.shortcut-card').forEach(card => {
          const match = !q || (card.textContent || '').toLocaleLowerCase('ms').includes(q);
          if(match) card.style.removeProperty('display');
          else card.style.setProperty('display','none','important');
        });
      };
      search.addEventListener('input',filter);
      new MutationObserver(filter).observe(moduleGrid,{childList:true});
      document.addEventListener('keydown',e=>{
        if(!window.matchMedia('(min-width:768px)').matches) return;
        if((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k'){
          e.preventDefault();search.focus();search.select();
        }
      });
    }
    // V4.4: Fi iframe loads its own desktop CSS; no CSS injection needed.
  })();


/* ====== MODUL TERGABUNG: FiFirebaseDashboard ====== */
(async function FiFirebaseDashboard(){
  const {initializeApp} = await import("https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js");
  const {getAuth,onAuthStateChanged,signOut} = await import("https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js");
  const {getFirestore,doc,collection,onSnapshot,getDocFromServer} = await import("https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js");
/** SeMAKMUR Fi Dashboard V4 — Firebase sahaja untuk Fi Dashboard/Kehadiran. */



const $=id=>document.getElementById(id),norm=s=>String(s||'').trim().toLowerCase();
let auth=null,db=null,user=null,stop=null,schoolStop=null,absenceStop=null,schoolDate=null,schoolKey='',loaded=false,initial=false;
let q03LeaseProof=null,q03LeasePending=false,q03LeaseLast=0,q03LeaseUid='',q04LeaseTask=null;
function q03LeaseTick(force=false){
 const u=auth?.currentUser,now=Date.now();
 if(document.hidden||!u||u.emailVerified!==true||fi123Locked()||!q03LeaseProof||q03LeaseProof.uid!==u.uid)return;
 if(q03LeasePending)return q04LeaseTask;
 const role=fiJejakRoleSnapshot,until=Math.min(q03LeaseProof.until,role?.uid===u.uid&&Number.isFinite(role.validUntil)?role.validUntil:q03LeaseProof.until);
 if((force!==true&&until>now+12*60000)||q03LeaseUid===u.uid&&now-q03LeaseLast<120000)return;
 q03LeaseUid=u.uid;q03LeaseLast=now;q03LeasePending=true;
 const uid=u.uid,url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');
 if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url)){q03LeasePending=false;return;}
 const scope=()=>auth?.currentUser?.uid===uid&&user?.uid===uid&&!document.hidden;
 const renew=async()=>{
  if(!scope())return;const idToken=await u.getIdToken();if(!scope())return;
  const nonce='lease-'+crypto.randomUUID();
  const r=await fiV5Bridge_({url,nonce,prefix:'fi-lease-',payload:JSON.stringify({action:'fiLeaseRefresh',nonce,idToken}),scope,timeout:30000,timeoutMessage:'Semakan lease belum selesai.',closedMessage:'Sesi berubah.',submitMessage:'Semakan lease tidak dihantar.',validate:d=>{if(!d.ok||!['PUBLISHED','COMPAT_FULL','BUSY_RETRY'].includes(d.leaseRefresh?.status))throw Error('LEASE_NOT_READY');return d.leaseRefresh;}});
  if(scope()&&r.status==='COMPAT_FULL')q03LeaseLast=Date.now()+8*60000; // no polling old policy
  return scope()?r.status:null;
 };
 const task=navigator.locks?.request?navigator.locks.request('semakmur-q03-lease-'+uid,{ifAvailable:true},lock=>lock?renew():undefined):renew();
 q04LeaseTask=Promise.resolve(task).catch(()=>{if(scope())console.info('[SEMAKMUR-Q03] LEASE_PENDING');return null;}).finally(()=>{q03LeasePending=false;q04LeaseTask=null;});
 return q04LeaseTask;
}
document.addEventListener('visibilitychange',q03LeaseTick);window.addEventListener('focus',q03LeaseTick);setInterval(q03LeaseTick,60000);

// Private lexical bridge: read live Firebase identity, never expose token or auth object.
fiSicaVerifiedUser_=()=>{const u=auth?.currentUser;return u?.emailVerified===true?{uid:u.uid,email:u.email,emailVerified:true}:null;};
function note(t,m){
 $('fi-panel').hidden=false;$('fi-panel-title').textContent=t;$('fi-panel-message').textContent=m;
 $('fi-login-button').hidden=false;$('fi-refresh-button').hidden=true;$('fi-read-button').hidden=true;
 $('v4-launch-message').textContent=m;
}
function fail(e){fiP03Drop_();const raw=String(e?.message||e||'Sambungan gagal');console.error('Fi Dashboard:',raw);note('Dashboard belum tersedia',raw);}
function dateMY(){
 const p=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kuala_Lumpur'}).formatToParts(new Date());
 const d=Object.fromEntries(p.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return `${d.year}-${d.month}-${d.day}`;
}
function apply(raw){
 if(!raw||raw.active!==true||norm(raw.ownerEmail)!==norm(user?.email)||norm(raw.profile?.email)!==norm(user?.email))throw new Error('Profil staf Firebase tidak sepadan atau tidak aktif.');
 const today=raw.dayKey===dateMY();
 const data={success:true,profile:raw.profile||{},jadual:Array.isArray(raw.jadual)?raw.jadual:[],peranan:Array.isArray(raw.peranan)?raw.peranan:[],
 jadualTersedia:raw.jadualTersedia===true,rphStatusHariIni:today?(raw.rphStatusHariIni||[]):[],cutiHariIni:today?raw.cutiHariIni:{disahkan:false,cuti:false},takwimCore:raw.takwimCore||null,takwim:raw.takwim||null,takwimTerkini:raw.takwimTerkini||null,integrasi:raw.integrasi||{}};
 if(!window.fiApplyDashboard?.(data))throw new Error('Paparan Dashboard belum berjaya disahkan.');
 loaded=true;watchSchool();$('fi-panel').hidden=true;
 $('header-status').textContent='Data terselaras';
 $('v4-launch').hidden=true;
}
function watch(){
 if(stop){stop();stop=null;}
 if(!user)return;
 const uid=user.uid;
 let lastData=null;stop=onSnapshot(doc(db,'semakmur_dashboard_fi',uid),{includeMetadataChanges:true},snap=>{
   if(uid!==user?.uid)return;
   if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){q03LeaseProof=null;fiQ03SetCalendar_(uid,dateMY(),null);}
   else{
    const raw=snap.exists()?snap.data():null;
    window.fiAtt43ProofUpdate?.('profile',uid,raw);
    const own=raw?.active===true&&norm(raw.ownerEmail)===norm(user?.email)&&norm(raw.profile?.email)===norm(user?.email);
    fiQ03SetCalendar_(uid,dateMY(),own?raw:null);
    const until=fiP03Millis_(raw?.securityValidUntil);
    q03LeaseProof=own?{uid,until:Number.isFinite(until)?until:0}:null;
    q03LeaseTick();
   }
   if(!snap.exists()){lastData=null;note('Akses belum diselaraskan','Akaun ini belum tersedia dalam Firestore. Jalankan FiAutoSyncJalankan di penyelaras.');return;}
   try{const data=snap.data(),signature=JSON.stringify(data);if(signature!==lastData){lastData=signature;apply(data);}}catch(e){fail(e);}
 },err=>{q03LeaseProof=null;fiQ03SetCalendar_(uid,dateMY(),null);window.fiAtt43ProofUpdate?.('profile',uid,null);fail(err);});
}
function watchSchool(){
 if(!user||!db)return;
 const date=dateMY(),holiday=fiQ03HolidayToday_(user.uid,date),key=user.uid+'|'+date;
 if(schoolKey!==key||!absenceStop){if(absenceStop)absenceStop();schoolKey=key;
 absenceStop=onSnapshot(doc(db,'semakmur_fi_keberadaan_hari_ini',date),snap=>{
   window.fiApplyKetiadaanHariIni?.(snap.exists()?snap.data():null);
 },error=>{console.warn('Ringkasan keberadaan belum tersedia:',error.code||error.message);window.fiApplyKetiadaanHariIni?.(null);});}
 if(schoolDate!==date||holiday&&schoolStop){if(schoolStop)schoolStop();schoolStop=null;schoolDate=date;}
 if(holiday){window.fiApplySchoolSummary?.(null);return;}
 if(schoolStop)return;
 schoolStop=onSnapshot(doc(db,'semakmur_fi_ringkasan_sekolah',date),snap=>{
   window.fiApplySchoolSummary?.(snap.exists()?snap.data():null);
 },error=>{console.warn('Ringkasan Kehadiran belum tersedia:',error.code||error.message);window.fiApplySchoolSummary?.(null);});
}
window.addEventListener('semakmur-q03-calendar',watchSchool);
setInterval(()=>{if(user&&schoolDate!==dateMY())watchSchool();},60000);
async function logout(){fiSicaClear();fiProfileCacheClear_();if(stop)stop();if(schoolStop)schoolStop();if(absenceStop)absenceStop();stop=schoolStop=absenceStop=null;if(auth)await signOut(auth);user=null;window.FiAuthenticatedUser=null;location.replace('../Fi-LoginSession.html');}
function login(){location.replace('../Fi-LoginSession.html');}
// V1.5: authenticated request uses the existing Fi-Sync form/iframe protocol.
// The Firebase ID token stays in the Dashboard-to-backend form, not the Jejak iframe.
function fiJejak15Trusted_(origin){try{const u=new URL(origin),h=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.port&&(h==='script.google.com'||h==='script.googleusercontent.com'||h.endsWith('.script.googleusercontent.com')||h.endsWith('-script.googleusercontent.com'));}catch(e){return false;}}
function fiJejak15FromFrame_(source,frame){try{let w=source;for(let i=0;i<8&&w;i++){if(w===frame.contentWindow)return true;const p=w.parent;if(p===w)break;w=p;}}catch(e){}return false;}
// V5 shared POST bridge. Existing caller scopes and validators remain authoritative.
// One listener for pending requests; nonce + Google origin + exact frame ancestry.
const fiV5Pending_=new Map();
function fiV5Receive_(e){
 if(!fiJejak15Trusted_(e.origin)||e.data?.channel!=='semakmur-fi-doc-v1')return;
 const entry=fiV5Pending_.get(e.data.nonce);
 if(!entry||!fiJejak15FromFrame_(e.source,entry.frame))return;
 entry.receive(e.data);
}
function fiV5Bridge_({url,nonce,payload,prefix,aria=true,timeout=120000,scope,signal,
 timeoutMessage,closedMessage,submitMessage,abortMessage,onFinish,validate}){
 return new Promise((resolve,reject)=>{
  const iframe=document.createElement('iframe'),form=document.createElement('form'),field=document.createElement('input');
  iframe.name=prefix+nonce;iframe.hidden=true;if(aria)iframe.setAttribute('aria-hidden','true');
  iframe.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');
  form.method='POST';form.action=url;form.target=iframe.name;form.hidden=true;field.type='hidden';field.name='payload';field.value=payload;form.appendChild(field);
    if(location.origin==='http://localhost:5500'||location.origin==='http://127.0.0.1:5500'){const h01=document.createElement('input');h01.type='hidden';h01.name='fiV5H01ReplyOrigin';h01.value=location.origin;form.appendChild(h01);}
  let done=false,timer,scopeTimer;const bridgeAt=performance.now();let loadCount=0,firstLoadMs=null,submittedAt=null,receivedAt=null;
  const onLoad=()=>{if(done)return;loadCount++;if(firstLoadMs===null)firstLoadMs=Math.round(performance.now()-bridgeAt);};iframe.addEventListener('load',onLoad);
  const abort=()=>finish(Error(abortMessage||'Semakan dibatalkan.'));
  function finish(error,result){
   if(done)return;done=true;clearTimeout(timer);clearInterval(scopeTimer);
   fiV5Pending_.delete(nonce);if(!fiV5Pending_.size)window.removeEventListener('message',fiV5Receive_);
   signal?.removeEventListener('abort',abort);iframe.removeEventListener('load',onLoad);field.value='';form.remove();iframe.remove();
   console.info('[SEMAKMUR-H06-TRANSPORT]',JSON.stringify({op:prefix,result:error?'UNCONFIRMED':'VERIFIED',loadCount,firstLoadMs,submitMs:submittedAt===null?null:Math.round(submittedAt-bridgeAt),messageMs:receivedAt===null?null:Math.round(receivedAt-bridgeAt),totalMs:Math.round(performance.now()-bridgeAt)}));
   try{onFinish?.(error);}catch(_){}
   error?reject(error):resolve(result);
  }
  function receive(d){
   if(done)return;receivedAt=performance.now();
   try{finish(null,validate(d));}catch(error){finish(error instanceof Error?error:Error('Respons Fi-Sync tidak sah.'));}
  }
  if(fiV5Pending_.has(nonce)){field.value='';reject(Error('Permintaan bertindih.'));return;}
  if(!fiV5Pending_.size)window.addEventListener('message',fiV5Receive_);
  fiV5Pending_.set(nonce,{frame:iframe,receive});
  timer=setTimeout(()=>finish(Error(timeoutMessage)),timeout);
  if(scope)scopeTimer=setInterval(()=>{if(!scope())finish(Error(closedMessage));},1000);
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
  try{document.body.append(iframe,form);submittedAt=performance.now();form.submit();}catch(_){finish(Error(submitMessage));}
 });
}

async function fiJejak15Transport_(query,signal,uid){
 if(signal?.aborted)throw Error('Semakan dibatalkan.');
 const current=auth?.currentUser;if(!current||current.uid!==uid)throw Error('Sesi berubah. Buka semula Dashboard.');
 if(!fiJejakCanOpen()||window.FiAuthenticatedUser?.uid!==uid||!fiJejakQueryValid(query))throw Error('Permintaan Smart e-Jejak tidak sah.');
 if(['qrStatus','qrGenerate','qrPrint'].includes(query.operation)&&!fiJejakAdminAllowed)throw Error('Kad QR hanya untuk Admin Sistem.');
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'').trim();
 if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('Konfigurasi Fi-APIConfig.js tidak sah.');
 const idToken=await current.getIdToken();
 if(signal?.aborted||auth.currentUser?.uid!==uid)throw Error('Sesi berubah. Buka semula Dashboard.');
 const nonce='jejak-'+crypto.randomUUID();
 return fiV5Bridge_({url,nonce,prefix:'fi-jejak-',payload:JSON.stringify({action:'fiJejakLiveCheck',...query,idToken,nonce}),signal,timeout:90000,
  timeoutMessage:query.operation==='scan'?'Simpanan belum dapat disahkan. Semak Monitor/Rekod atau imbas semula dalam blok sama.':'Fi-Sync belum memberi respons. Semak deployment dan Executions.',
  submitMessage:'Permintaan tidak dapat dihantar.',abortMessage:'Semakan dibatalkan.',
  validate:d=>{
   if(d.ok!==true){const code=String(d.error||'');throw Error(/^JEJAK_[A-Z_]+$/.test(code)?code:'Backend menolak semakan. Semak akses atau deployment terbaru.');}
   const j=d.jejak;
   const recorded=j?.attendanceRecorded===true;
   const valid=j?.build==='JEJAK-V1.7-OFFICIAL'&&j.officialEnabled===true&&typeof j.attendanceRecorded==='boolean'&&
     (recorded?(query.operation==='scan'&&j.matched===true&&['DIREKOD','SUDAH DIREKOD'].includes(j.status)&&[0,2].includes(j.firestoreWrites)):
     (j.matched!==true&&(j.firestoreWrites===0||j.status==='SIMPANAN BELUM DISAHKAN'&&j.firestoreWrites===null)));
   if(!valid)throw Error('Respons Fi-Sync bukan versi rasmi V1.7. Semak deployment.');
   if(auth.currentUser?.uid!==uid)throw Error('Sesi berubah.');return d.jejak;
  }
 });
}
// Use the existing Firebase user and read the date-scoped teacher projection.
// Prefetch only the current official, read-only staff monitor as camera opens.
async function fiJejak82PreviewRead_(uid){
 if(!fiJejakCanOpen()||auth?.currentUser?.uid!==uid||window.FiAuthenticatedUser?.uid!==uid)return null;
 const date=dateMY();
 try{
  const snap=await getDocFromServer(doc(db,'semakmur_fi_jejak_monitor',date));
  if(!fiJejakCanOpen()||auth?.currentUser?.uid!==uid||window.FiAuthenticatedUser?.uid!==uid||date!==dateMY()||!snap.exists()||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return null;
  const d=snap.data();return window.SeMAKMURJejakPreview?.valid(d)?{...d,previewTeacherName:dashboardData?.profile?.namaPenuh||''}:null;
 }catch(e){return null;}
}
function fiJejakMonitorWatch(date,uid,callback,presenceCallback){
 if(!fiJejakCanOpen()||!auth?.currentUser||auth.currentUser.uid!==uid||date!==dateMY()){callback(null,'INVALID_SCOPE');presenceCallback(null,'INVALID_SCOPE');return ()=>{};}
 let stopped=false,mirror=null,reliefKnown=false,reliefMs=null;
 const emit=()=>{
  if(stopped||auth.currentUser?.uid!==uid)return;
  if(!mirror){callback(null,'MIRROR_MISSING');return;}
  if(mirror.calendar==='SEKOLAH'&&!reliefKnown){callback(null,'RELIEF_UNAVAILABLE');return;}
  if(mirror.calendar==='SEKOLAH'&&reliefKnown&&reliefMs!==null&&Date.parse(mirror.sourceReliefRevision||'')!==reliefMs){callback(null,'RELIEF_CHANGED');return;}
  callback(mirror,'READY');
 };
 const a=onSnapshot(doc(db,'semakmur_fi_jejak_monitor',date),{includeMetadataChanges:true},snap=>{
  if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){mirror=null;emit();return;}
  mirror=snap.exists()?snap.data():null;emit();
 },()=>{mirror=null;emit();});
 // Watch published relief for early invalidation between scheduled projection builds.
 const b=fiR4ReliefNative_(onSnapshot,doc(db,'semakmur_fi_relief_public_harian',date),{includeMetadataChanges:true},snap=>{
  if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){reliefKnown=false;emit();return;}
  reliefKnown=true;const ts=snap.exists()?snap.data()?.updatedAt:null;
  reliefMs=ts?.toMillis?ts.toMillis():ts?Date.parse(ts):null;emit();
 },()=>{reliefKnown=false;emit();});
 const c=onSnapshot(collection(db,'semakmur_fi_jejak_presence',date,'scans'),{includeMetadataChanges:true},snap=>{
  if(stopped||auth.currentUser?.uid!==uid)return;
  if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){presenceCallback(null,'CACHE_ONLY');return;}
  presenceCallback(snap.docs.map(d=>d.data()),'READY');
 },()=>{if(!stopped)presenceCallback(null,'FIRESTORE_UNAVAILABLE');});
 return ()=>{stopped=true;a();b();c();};
}
function fiJejakHistoryWatch(date,uid,callback){
 if(!fiJejakCanOpen()||!fiJejakRecordsAllowed||auth?.currentUser?.uid!==uid||!/^20\d{2}-\d{2}-\d{2}$/.test(date)||date>dateMY()){callback(null,'INVALID_SCOPE');return ()=>{};}
 let stopped=false;
 const unsub=onSnapshot(collection(db,'semakmur_fi_jejak_records',date,'scans'),{includeMetadataChanges:true},snap=>{
  if(stopped||!fiJejakRecordsAllowed||auth.currentUser?.uid!==uid)return;
  if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){callback(null,'CACHE_ONLY');return;}
  callback(snap.docs.map(d=>d.data()),'READY');
 },()=>{if(!stopped)callback(null,'FIRESTORE_UNAVAILABLE');});
 return ()=>{stopped=true;unsub();};
}
// OPR V2.0: the child calls this same-origin bridge; ID token stays in parent.
// Only the active OPR iframe can invoke this interface. Server independently
// validates every operation, role and record scope.
function fiOPRScope_(uid,source){
 const pane=$('opr-workspace'),frame=oprActiveFrame_();
 return !!(oprWorkspaceMode!=='announcement'&&pane&&!pane.hidden&&!fiP03BPending&&frame?.contentWindow===source&&fiOprCanOpen()&&(oprWorkspaceMode!=='permission'||fiJejakAdminAllowed)&&auth?.currentUser?.uid===uid&&window.FiAuthenticatedUser?.uid===uid&&auth.currentUser.emailVerified===true&&String(auth.currentUser.email||'').trim().toLowerCase()===String(window.FiAuthenticatedUser.email||'').trim().toLowerCase());
}
// Cache layer is only for own profile + authorised roster; other modules use the original transport.
async function fiOPRRequest_(query,uid,source){
 if(fi123Locked()){
  if(!fiOPRScope_(uid,source)||!fi123Context())throw Error('Konteks modul ujian tidak sah.');
  if(oprWorkspaceMode==='koku_murid'){const {operation,...p}=query;if(!/^km(Boot|Roster|History|ImportPreview|Import|GeneratePreview|Generate|Save|Activate)$/.test(operation))throw Error('Tindakan KO belum disepadukan.');return fi123ModuleRequest_(operation,p);}
  if(oprWorkspaceMode==='koku'){const {operation,...p}=query;if(!/^koku(Boot|Unit|Detail|Config|ConfigSave|Roster|Attendance|Report|Review)$/.test(operation))throw Error('Tindakan e-KOKU tidak sah.');return fi123ModuleRequest_(operation,p);}
  if(oprWorkspaceMode!=='erph')throw Error('Modul belum disepadukan.');
  const {operation,test,action,year,transport,...p}=query;
  return fi123ModuleRequest_(operation,{...p,...(action?{rphAction:action}:{})});
 }

 if(oprWorkspaceMode==='erph'&&fiOPRScope_(uid,source)&&['erphSave','erphReview','erphBankSave','erphConfigSave','erphArchive','erphTestAttendanceSave'].includes(query?.operation))fiP03Drop_();
 if(oprWorkspaceMode!=='profil')return fiOPRNetworkRequest_(query,uid,source);
 if(!fiOPRScope_(uid,source)||!query||!['efailProfileGet','efailProfileSave','efailProfileRoster'].includes(query.operation))throw Error('Akses modul tidak sah.');
 const key=fiProfileCacheSync_();
 if(!key||auth?.currentUser?.uid!==uid||String(auth.currentUser.email||'').trim().toLowerCase()!==String(window.FiAuthenticatedUser.email||'').trim().toLowerCase())throw Error('Sesi profil tidak sah.');
 const generation=oprWorkspaceEpoch,cacheEpoch=fiProfileCacheEpoch;
 const scope=()=>oprWorkspaceMode==='profil'&&oprWorkspaceEpoch===generation&&fiOPRScope_(uid,source)&&fiProfileCacheSync_()===key&&fiProfileCacheEpoch===cacheEpoch;
 const {forceFresh,...q}=query;
 const own=q.operation==='efailProfileGet'&&!q.staffId;
 const roster=q.operation==='efailProfileRoster';
 const slot=own?'own':roster?'roster':'';
 if(roster&&!fiJejakRoleSnapshot.roles.some(x=>['GB','ADMIN_SISTEM'].includes(x)))throw Error('Akses senarai guru ditolak.');
 const clone=v=>JSON.parse(JSON.stringify(v));
 const pack=(entry,cached)=>({...clone(entry.data),__profileCache:{cached,ageMs:Math.max(0,Date.now()-entry.at),refresh:!!entry.refresh||Date.now()-entry.at>=fiProfileCacheRefresh}});
 if(slot&&!forceFresh){
  const hit=fiProfileCache.get(slot);
  if(hit&&(!roster||Date.now()-hit.at<fiProfileCacheRefresh)&&scope())return pack(hit,true);
 }
 const isSave=q.operation==='efailProfileSave';
 const isOwnSave=isSave&&!q.staffId;
 const before=isOwnSave?fiProfileCache.get('own'):null;
 // A save is a write barrier: older reads may never overwrite a confirmed edit.
 if(isSave){fiProfileCacheWrite++;if(before)before.refresh=true;}
 const write=fiProfileCacheWrite;
 const r=await fiOPRNetworkRequest_(q,uid,source);
 if(!scope())throw Error('Sesi berubah.');
 if(r?.build!=='EFAIL-V2.0-UAT')return r;
 if(isSave){
  fiProfileCacheWrite++;
  if(isOwnSave&&before?.data?.revision===q.expectedRevision&&Number.isSafeInteger(r.revision)&&r.revision===q.expectedRevision+1){
   // The saved form is confirmed, but backend normalisation/automatic fields are revalidated later.
   const data={...before.data,form:clone(q.form),revision:r.revision,submittedRevision:r.submittedRevision,submittedAt:r.submittedAt};
   fiProfileCache.set('own',{data,at:Date.now(),refresh:true});
  }else fiProfileCache.delete('own');
  return r;
 }
 if(slot&&write===fiProfileCacheWrite&&(!own||r.editable===true)){
  const entry={data:clone(r),at:Date.now(),refresh:false};
  fiProfileCache.set(slot,entry);return pack(entry,false);
 }
 // If a write overtook this read, never return old own data over a newer profile.
 if(own&&write!==fiProfileCacheWrite)throw Error('Profil sedang dikemas kini. Cuba muat semula.');
 return r;
}
// BB-0071: reserve action for Fi-Sync routing; transmit the RPH command separately.
function fiOPRPayload_(query,mode,idToken,nonce){
 const rph=mode==='erph'&&['erphSave','erphReview','erphTestAttendanceSave'].includes(query.operation)?{rphAction:query.action}:{};
 return JSON.stringify({...query,...rph,action:'fiOPR',idToken,nonce});
}
// BB0105-P06 — explicit UAT opt-in, in-memory transport state only.
let fiP06TransportState_={generation:-1,uid:'',source:null,readOK:false,disabled:false};
function fiP06Perf_(mode,operation,reply){
 if(mode==='erph'&&reply.performance?.build==='BB0105-P05'){
    const p=reply.performance,validMs=n=>Number.isFinite(n)&&n>=0&&n<=600000;
    if(p.operation===operation&&validMs(p.totalMs)&&Array.isArray(p.phases))console.info('[ERPH-PERF-P05]',JSON.stringify({operation:p.operation,totalMs:p.totalMs,staffReuse:p.staffReuse===true,profileReuse:p.profileReuse===true,phases:p.phases.slice(0,32).filter(x=>x&&typeof x.phase==='string'&&/^[-a-zA-Z0-9]{1,64}$/.test(x.phase)&&validMs(x.ms)).map(x=>({phase:x.phase,ms:x.ms}))}));
   }
}
function fiP06Pilot_(query,uid,source,generation){
 if(!fiJejakAdminAllowed||query?.test||query?.preload!==undefined||!['erphLesson','erphWeek','erphSave'].includes(query?.operation))return null;
 let params;try{params=new URL(location.href).searchParams;}catch(e){return null;}
 if(params.get('p06json')!=='1'||typeof fetch!=='function'||typeof AbortController==='undefined')return null;
 if(fiP06TransportState_.generation!==generation||fiP06TransportState_.uid!==uid||fiP06TransportState_.source!==source)fiP06TransportState_={generation,uid,source,readOK:false,disabled:false};
 const state=fiP06TransportState_;
 // Writes explicitly opt in AND require successful read in same workspace.
 if(state.disabled||query.operation==='erphSave'&&(!state.readOK||params.get('p06save')!=='1'))return null;
 return state;
}
function fiP06Reply_(reply,nonce,operation){
 if(!reply||reply.transport!=='P06_JSON_V1'||reply.channel!=='semakmur-fi-doc-v1'||reply.nonce!==nonce||typeof reply.ok!=='boolean')throw Error('P06 respons tidak sah.');
 if(!reply.ok)throw Error(String(reply.error||'Akses ditolak.').slice(0,260));
 const d=reply.opr;if(!['OPR-V2.0-RASMI','OPR-V2.1-RASMI','OPR-V2.2-RASMI'].includes(d?.build)||d.operation!==operation||!Object.prototype.hasOwnProperty.call(d,'result'))throw Error('P06 respons modul tidak sah.');
 return d.result;
}
async function fiP06JsonRequest_(url,query,uid,source,generation,scope,idToken,state){
 const at=Date.now(),nonce='opr-'+crypto.randomUUID(),write=query.operation==='erphSave',controller=new AbortController();let reason='NETWORK',timer,scopeTimer,reply,dispatched=false;
 const trace=(result,reason)=>console.info('[ERPH-PERF-P06]',JSON.stringify({operation:query.operation,transport:'JSON',result,reason,ms:Date.now()-at}));
 try{
  if(!scope())throw Error(write&&dispatched?'Fi-Sync belum memberi respons sah. Semak rekod rasmi sebelum menghantar semula.':'Sesi berubah.');
  const payload=fiOPRPayload_({...query,transport:'P06_JSON_V1'},'erph',idToken,nonce);if(payload.length>3500000)throw Error('Muatan OPR terlalu besar.');
  timer=setTimeout(()=>{reason='TIMEOUT';controller.abort();},write?120000:30000);
  scopeTimer=setInterval(()=>{if(!scope()){reason='SCOPE_CHANGED';controller.abort();}},250);
  let response;
  try{dispatched=true;response=await fetch(url,{method:'POST',body:new URLSearchParams({payload}),credentials:'omit',mode:'cors',redirect:'follow',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});}
  catch(e){
   if(!scope())throw Error(write&&dispatched?'Fi-Sync belum memberi respons sah. Semak rekod rasmi sebelum menghantar semula.':'Sesi berubah.');
   // At most one fallback, only for a read and an early transport failure. Never retry an uncertain write.
   if(!write&&reason==='NETWORK'&&Date.now()-at<=5000&&e instanceof TypeError){state.disabled=true;trace('FALLBACK','EARLY_NETWORK');return {fallback:true};}
   state.disabled=true;throw Error(write?'Fi-Sync belum memberi respons. Semak rekod rasmi sebelum menghantar semula.':'Bacaan Fi-Sync gagal atau tamat masa. Cuba semula melalui laluan biasa.');
  }
  if(!scope())throw Error(write&&dispatched?'Fi-Sync belum memberi respons sah. Semak rekod rasmi sebelum menghantar semula.':'Sesi berubah.');
  if(!response.ok||!fiJejak15Trusted_(response.url)||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||'')){
   if(!write&&Date.now()-at<=5000){state.disabled=true;trace('FALLBACK','UNSUPPORTED_RESPONSE');return {fallback:true};}
   state.disabled=true;throw Error(write?'Fi-Sync belum memberi respons sah. Semak rekod rasmi sebelum menghantar semula.':'Respons bacaan tidak tersedia. Cuba semula melalui laluan biasa.');
  }
  reason='RESPONSE';
  try{reply=await response.json();}catch(e){state.disabled=true;throw Error(write?'Fi-Sync belum memberi respons sah. Semak rekod rasmi sebelum menghantar semula.':'Respons bacaan tidak sah. Cuba semula.');}
  if(!scope()||controller.signal.aborted)throw Error(write?'Fi-Sync belum memberi respons sah. Semak rekod rasmi sebelum menghantar semula.':'Sesi atau bacaan tamat.');
  let result;try{result=fiP06Reply_(reply,nonce,query.operation);}catch(e){if(reply?.transport!=='P06_JSON_V1'||reply?.nonce!==nonce||reply?.channel!=='semakmur-fi-doc-v1'||reply?.ok!==false){state.disabled=true;throw Error(write?'Fi-Sync belum memberi respons sah. Semak rekod rasmi sebelum menghantar semula.':'Respons bacaan tidak sah. Cuba semula.');}throw e;}
  if(!write)state.readOK=true;fiP06Perf_('erph',query.operation,reply);trace('OK','VERIFIED_RESPONSE');return {fallback:false,result};
 }catch(e){trace('ERROR',reason);throw e;}
 finally{clearTimeout(timer);clearInterval(scopeTimer);controller.abort();}
}
async function fiOPRNetworkRequest_(query,uid,source){
 const mode=oprWorkspaceMode,generation=oprWorkspaceEpoch,scope=()=>oprWorkspaceMode===mode&&oprWorkspaceEpoch===generation&&fiOPRScope_(uid,source);
 const operations=mode==='permission'?['rbBoot','rbGet','rbSave','rbHistory','rbRollback','rbSimulate']:mode==='koku_murid'?['kmBoot','kmRoster','kmHistory','kmImportPreview','kmImport','kmGeneratePreview','kmGenerate','kmSave','kmActivate','p117KoList','p117KoDecision']:mode==='koku'?['kokuBoot','kokuUnit','kokuDetail','kokuConfig','kokuConfigSave','kokuRoster','kokuRosterSave','kokuAttendance','kokuReport','kokuReview']:mode==='erph'?['erphBoot','erphWeek','erphLesson','erphSave','erphReview','erphBank','erphBankSave','erphConfig','erphConfigSave','erphHistory','erphArchive','erphPdf','erphRelief','erphTestAttendance','erphTestAttendanceSave']:mode==='profil'?['efailProfileGet','efailProfileSave','efailProfileRoster']:mode==='efail'?['efailBootstrap','efailFolders','efailList','efailSearch','efailRead','efailNewFolder','efailUploadBegin','efailUploadParts','efailUploadFinish','efailEdit','efailArchive','efailRouteGet','efailRouteSave']:['bootstrap','list','get','sources','save','transition','download','templateGet','templatePublish','templateRevise','templateDisable','templateEnable','templateDelete'];
 if(!scope()||!query||!operations.includes(query.operation)||['koku_murid','permission'].includes(mode)&&(window.FiAuthenticatedUser?.uid!==uid||auth?.currentUser?.emailVerified!==true)||mode==='permission'&&!fiJejakAdminAllowed)throw Error('Akses modul tidak sah.');
 if(['templatePublish','templateRevise','templateDisable','templateEnable','templateDelete','efailNewFolder','efailUploadBegin','efailUploadParts','efailUploadFinish','efailEdit','efailArchive','efailRouteGet','efailRouteSave'].includes(query.operation)&&!fiJejakAdminAllowed)throw Error(mode==='efail'?'Pengurusan direktori hanya untuk Admin Sistem.':'Pengurusan templat hanya untuk Admin Sistem.');
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'').trim();
 if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('Konfigurasi Fi-APIConfig.js tidak sah.');
 const tokenAt=Date.now(),idToken=await auth.currentUser.getIdToken(),tokenMs=Date.now()-tokenAt;if(!scope())throw Error('Sesi berubah.');
 const pilot=mode==='erph'?fiP06Pilot_(query,uid,source,generation):null;
 if(pilot){const direct=await fiP06JsonRequest_(url,query,uid,source,generation,scope,idToken,pilot);if(!direct.fallback)return direct.result;if(!scope())throw Error('Sesi berubah.');}
 // Strip transport marker from the original path. A fallback read has a fresh nonce.
 const {transport:ignoredTransport,...legacyQuery}=query;
 const nonce='opr-'+crypto.randomUUID(),payload=fiOPRPayload_(legacyQuery,mode,idToken,nonce);
 if(payload.length>3500000)throw Error('Muatan OPR terlalu besar.');
 const wireAt=Date.now();
 const h05Read=mode==='erph'&&['erphBoot','erphWeek','erphLesson','erphBank','erphHistory','erphConfig','erphRelief'].includes(query.operation)&&!query.test;
 return fiV5Bridge_({url,nonce,payload,prefix:'fi-opr-',scope,timeout:h05Read?30000:120000,
  timeoutMessage:h05Read?'Bacaan Fi-Sync tamat masa (30s), status HTTP tidak dapat disahkan. Buka URL UAT Fi-Sync (/exec) pada tab biasa dengan akaun Google MOE yang sama; semak akses / kuki, kemudian cuba Muat semula sekali. Jangan ulang simpanan.':'Fi-Sync belum memberi respons. Jika menyimpan, semak Rekod Saya dahulu sebelum cuba lagi.',
  closedMessage:'Ruang kerja OPR ditutup.',submitMessage:'Permintaan OPR gagal dihantar.',
  onFinish:error=>{if(mode==='erph')console.info('[ERPH-PERF-R4]',JSON.stringify({op:query.operation,transport:'IFRAME',ok:!error,tokenMs,wireMs:Date.now()-wireAt}));},
  validate:data=>{
   if(!scope())throw Error('Sesi berubah.');
   if(data.ok!==true)throw Error(String(data.error||'Akses OPR ditolak.').slice(0,260));
   const d=data.opr;if(!(mode==='permission'?d?.build==='BB0116-RBAC':mode==='koku_murid'?d?.build===(query.operation.startsWith('p117Ko')?'BB0117-PARENT':'BB0115-KM'):mode==='koku'?d?.build==='BB0111-KOKU':['OPR-V2.0-RASMI','OPR-V2.1-RASMI','OPR-V2.2-RASMI'].includes(d?.build))||d.operation!==query.operation)throw Error('Respons bukan Smart e-OPR V2.x. Semak deployment Fi-Sync.');
   fiP06Perf_(mode,query.operation,data);return d.result;
  }
 });
}
// BB0113: same-origin authenticated bridge; token remains in Dashboard.
async function fiR14TeacherReadRequest_(kind,data,uid,source){
 const scope=()=>r14FrameScope(kind,uid,source);
 return fiR14ReadWire_(kind,data,uid,scope);
}
async function fiR14ReadWire_(kind,data,uid,scope){
 if(!scope()||!['manual','timetable'].includes(kind)||!data||Object.keys(data).some(k=>kind==='manual'||!['mode','date'].includes(k)))throw Error('Akses bacaan tidak sah.');
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'').trim();if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('Konfigurasi API tidak sah.');
 const idToken=await auth.currentUser.getIdToken();if(!scope())throw Error('Sesi berubah.');
 const nonce='r14-'+crypto.randomUUID(),manual=kind==='manual',op=manual?'fiR14ManualRead':'fiR14TeacherRead',payload=JSON.stringify({action:manual?'fiManual':'fiJW',...(manual?{manualAction:op}:{jwAction:op}),request:{action:op,data},idToken,nonce});
 return fiV5Bridge_({url,nonce,payload,prefix:'fi-r14-',scope,timeout:60000,timeoutMessage:'Bacaan belum selesai.',closedMessage:'Sesi berubah.',submitMessage:'Permintaan gagal dihantar.',validate:d=>{if(!scope()||d.ok!==true||d.r14?.build!=='R14-READ'||d.r14.kind!==kind||!Array.isArray(d.r14.rows)||(kind==='manual'&&!Array.isArray(d.r14.sections)))throw Error(d.error||'Bacaan ditolak.');return d.r14;}});
}
async function fiHem113Request_(query,uid,source){
 const pane=$('pengurusan-murid-workspace'),child=$('pengurusan-murid-workspace-frame');
 const scope=()=>!!(window.fiHemWorkspaceVisible?.(source)&&pane&&!pane.hidden&&child?.contentWindow===source&&auth?.currentUser?.uid===uid&&window.FiAuthenticatedUser?.uid===uid&&auth.currentUser.emailVerified===true);
 const ops=['hemBoot','hemRoster','hemHistory','hemInit','hemGenerate','hemMove','hemRegister','hemImport','hemIdentity','hemExit','hemReactivate','hemActivate','hemRebase','hemSync','hemIntegrityPreview','hemIntegrityApply','p117StaffList','p117StaffDecision','p117StaffConfig'];
 if(!scope()||!query||!ops.includes(query.operation)||Object.keys(query).some(k=>!['operation','year','level','data','revision','requestId'].includes(k)))throw Error('Akses modul HEM tidak sah.');
 if(fi123Locked()){if(!fi123Context()||!query.operation.startsWith('hem'))throw Error('Konteks HEM ujian tidak sah.');const {operation,...p}=query;return fi123ModuleRequest_(operation,p);}
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'').trim();if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('Konfigurasi API tidak sah.');
 const idToken=await auth.currentUser.getIdToken();if(!scope())throw Error('Sesi berubah.');
 const nonce='hem-'+crypto.randomUUID(),payload=JSON.stringify({...query,action:'fiOPR',idToken,nonce});
 if(payload.length>250000)throw Error('Permintaan terlalu besar.');
 return fiV5Bridge_({url,nonce,payload,prefix:'fi-hem-',aria:false,scope,
  timeoutMessage:'Fi-Sync belum memberi respons. Muat semula sebelum mengulang tindakan simpan.',
  closedMessage:'Ruang kerja HEM ditutup.',submitMessage:'Permintaan gagal dihantar.',
  validate:data=>{
   if(!scope())throw Error('Sesi berubah.');
   if(data.ok!==true)throw Error(String(data.error||'Akses HEM ditolak.').slice(0,260));
   const r=data.opr;if(r?.build!==(query.operation.startsWith('p117Staff')?'BB0117-PARENT':'BB0113-HEM')||r.operation!==query.operation)throw Error('Backend BB0113 belum aktif.');
   return r.result;
  }
 });
}
function fiOPRWatch_(year,uid,source,callback){
 if(oprWorkspaceMode!=='eopr'||!fiOPRScope_(uid,source)||!/^20\d{2}$/.test(year))throw Error('Skop OPR tidak sah.');
 let closed=false;const off=[],generation=oprWorkspaceEpoch;
 for(const key of [year,'templates']){let first=true;off.push(onSnapshot(doc(db,'semakmur_opr_signal',key),snap=>{if(closed||oprWorkspaceMode!=='eopr'||oprWorkspaceEpoch!==generation||!fiOPRScope_(uid,source))return;if(first){first=false;return;}if(!snap.metadata.hasPendingWrites)callback();},()=>{/* manual refresh remains available */}));}
 return ()=>{closed=true;off.forEach(f=>f());};
}
// BB0105-P02: existing authenticated e-RPH iframe can reuse the same Firebase session.
async function fiP02ErphReadToken_(uid,source){
 if(fi123Locked())throw Error('Bacaan langsung LIVE disekat dalam Mod Ujian.');
 const generation=oprWorkspaceEpoch,scope=()=>oprWorkspaceMode==='erph'&&generation===oprWorkspaceEpoch&&fiOPRScope_(uid,source)&&window.FiAuthenticatedUser?.uid===uid&&auth?.currentUser?.emailVerified===true&&String(auth.currentUser.email||'').toLowerCase()===String(window.FiAuthenticatedUser?.email||'').toLowerCase();
 if(!scope())throw Error('Sesi bacaan e-RPH tidak sah.');const token=await auth.currentUser.getIdToken();if(!scope())throw Error('Sesi berubah.');return token;
}
// P03A: only the current own e-RPH iframe can use session memory; no new backend operation.
function fiP03Scope_(uid,source){return !fi123Locked()&&oprWorkspaceMode==='erph'&&fiOPRScope_(uid,source)&&auth?.currentUser?.emailVerified===true&&window.FiAuthenticatedUser?.uid===uid&&String(auth.currentUser.email||'').trim().toLowerCase()===String(window.FiAuthenticatedUser?.email||'').trim().toLowerCase();}
function fiP03Ticket_(uid,source){return fiP03Scope_(uid,source)?fiP03BootEpoch:null;}
function fiP03SaveBoot_(uid,source,b,ticket){return fiP03Scope_(uid,source)&&fiP03Remember_(b,fiProfileCacheIdentity_(),ticket);}
async function fiP03ReadBoot_(uid,source){
 const key=fiProfileCacheIdentity_(),entry=fiP03Scope_(uid,source)?fiP03Hit_(key):null;
 if(!entry){fiP03BLog_('SESSION_CACHE_MISS');return null;}
 const gen=oprWorkspaceEpoch,stamp=fiP03BootEpoch,at=Date.now(),u=auth.currentUser,roles=fiP03Roles_(fiJejakRoleSnapshot?.roles);let timer;
 const still=()=>fiP03Scope_(uid,source)&&oprWorkspaceEpoch===gen&&fiP03BootEpoch===stamp&&fiP03Hit_(fiProfileCacheIdentity_())===entry;
 try{
  const [p,r]=sica2ProofSnapshots(uid,source)||await Promise.race([Promise.all([getDocFromServer(doc(db,'semakmur_dashboard_fi',uid)),getDocFromServer(doc(db,'semakmur_fi_keberadaan_roles',uid))]),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PROOF_TIMEOUT')),1800);})]);
  if(!still())return null;
  if(!p.exists()||!r.exists()||p.metadata?.fromCache||r.metadata?.fromCache||p.metadata?.hasPendingWrites||r.metadata?.hasPendingWrites||!fiP03Proof_(p.data(),r.data(),u,roles,Date.now())){fiP03Drop_();return null;}
  const b=JSON.parse(entry.raw),pd=p.data();
  if(String(pd.profile?.namaPenuh||'').trim()!==String(b.context.viewer.name||'').trim()||String(pd.profile?.jawatan||'').trim()!==String(b.context.viewer.category||'').trim()){fiP03Drop_();return null;}
  // UI clock estimate only; all official actions still use server clock and LIVE validation.
  const elapsed=Date.now()-entry.at;b.weekData.clockMs+=elapsed;b.weekData.clock={date:fiP03Date_(b.weekData.clockMs),time:new Date(b.weekData.clockMs+8*3600000).toISOString().slice(11,16)};b.context.clock=b.weekData.clock;b.context.realClock=b.weekData.clock;b.weekData.readSource='SESSION_MEMORY';b.perf124AgeMs=elapsed;
  console.info('[ERPH-PERF-P03A]',JSON.stringify({op:'session-boot',source:'SESSION_MEMORY',ms:Date.now()-at,ageMs:elapsed}));return b;
 }catch(e){if(still())fiP03Drop_();return null;}finally{clearTimeout(timer);}
}
async function fiP03BProofRead_(uid,source,entry){
 const gen=oprWorkspaceEpoch,u=auth?.currentUser,roles=fiP03Roles_(fiJejakRoleSnapshot?.roles);
 const still=()=>fiP03BPending===entry&&entry.until>Date.now()&&oprWorkspaceMode==='erph'&&oprWorkspaceEpoch===gen&&!$('opr-workspace')?.hidden&&!document.hidden&&oprActiveFrame_()?.contentWindow===source&&fiOprCanOpen()&&(oprWorkspaceMode!=='permission'||fiJejakAdminAllowed)&&auth?.currentUser?.uid===uid&&window.FiAuthenticatedUser?.uid===uid&&entry.key===fiProfileCacheIdentity_()&&String(auth.currentUser.email||'').trim().toLowerCase()===String(window.FiAuthenticatedUser.email||'').trim().toLowerCase();
 if(!still()||u?.emailVerified!==true)return false;
 let timer;try{
  const [p,r]=sica2ProofSnapshots(uid,source)||await Promise.race([Promise.all([getDocFromServer(doc(db,'semakmur_dashboard_fi',uid)),getDocFromServer(doc(db,'semakmur_fi_keberadaan_roles',uid))]),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PROOF_TIMEOUT')),1800);})]);
  if(!still()||!p.exists()||!r.exists()||p.metadata?.fromCache||r.metadata?.fromCache||p.metadata?.hasPendingWrites||r.metadata?.hasPendingWrites||!fiP03Proof_(p.data(),r.data(),u,roles,Date.now())){fiP03BLog_('PROOF_REJECTED');return false;}
  const pd=p.data();return String(pd.profile?.namaPenuh||'').trim()===entry.name.trim()&&String(pd.profile?.jawatan||'').trim()===entry.category.trim();
 }catch(e){fiP03BLog_('PROOF_UNAVAILABLE');return false;}finally{clearTimeout(timer);}
}
// R4: existing owner-only Rules; listen solely for invalidation, not data delivery.
async function fiER110PolicyWatch_(uid,source,changed){
 const gen=oprWorkspaceEpoch,scope=()=>gen===oprWorkspaceEpoch&&fiP03Scope_(uid,source);
 if(!scope()||typeof changed!=='function')return ()=>{};
 const email=String(auth.currentUser.email||'').trim().toLowerCase(),f=await import("https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js");
 if(!scope())return ()=>{};
 const key=fiProfileCacheIdentity_(),now=Date.now();
 let previous=r42PolicyStamp?.key===key&&now-r42PolicyStamp.at<120000?r42PolicyStamp.sig:null,closed=false;
 const off=f.onSnapshot(f.query(f.collection(db,'semakmur_fi_keberadaan'),f.where('ownerUid','==',uid),f.where('ownerEmail','==',email),f.limit(100)),{includeMetadataChanges:true},snap=>{
  if(closed||!scope()||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  const sig=JSON.stringify(snap.docs.map(d=>{const r=d.data();if(r.ownerUid!==uid||r.ownerEmail!==email||r.testMode!==false)return null;return [d.id,r.revision,r.lifecycle,r.gpkStatus,r.leaveVerified];}).filter(Boolean).sort((a,b)=>a[0].localeCompare(b[0])));
  if(previous!==null&&previous!==sig){fiP03Drop_();changed();}previous=sig;r42PolicyStamp={key,sig,at:Date.now()};
 },()=>{/* Explicit refresh and bounded policy TTL remain the fallback. */});
 const timer=setInterval(()=>{if(!scope())stop();},1500);
 function stop(){if(closed)return;closed=true;clearInterval(timer);off();}
 return stop;
}

async function fi123Wire_(operation,params){
 const u=auth?.currentUser;
 if(!fi123Admin()||!u||u.uid!==window.FiAuthenticatedUser?.uid||u.emailVerified!==true)throw Error('Sesi Admin tidak sah.');
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');
 if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('Konfigurasi API tidak sah.');
 const idToken=await u.getIdToken(),nonce='sim123-'+crypto.randomUUID();
 if(auth.currentUser?.uid!==u.uid||!fi123Admin())throw Error('Sesi berubah.');
 return new Promise((resolve,reject)=>{
  const f=document.createElement('iframe'),form=document.createElement('form'),field=document.createElement('input');
  f.name=nonce;f.hidden=true;f.setAttribute('sandbox','allow-scripts allow-forms allow-same-origin');
  form.hidden=true;form.method='POST';form.action=url;form.target=f.name;
  field.type='hidden';field.name='payload';field.value=JSON.stringify({...params,operation,action:'fiSimulation123',nonce,idToken});form.append(field);
  let timer,done=false;
  function finish(err,value){if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',receive);field.value='';form.remove();f.remove();err?reject(err):resolve(value);}
  function receive(e){
   if(!fiJejak15Trusted_(e.origin)||!fiJejak15FromFrame_(e.source,f)||e.data?.channel!=='semakmur-fi-doc-v1'||e.data.nonce!==nonce)return;
   if(auth.currentUser?.uid!==u.uid||!fi123Admin())return finish(Error('Sesi berubah.'));
   if(e.data.ok!==true)return finish(Error(String(e.data.error||'Permintaan ujian ditolak.').slice(0,260)));
   const r=e.data.simulation;if(r?.build!=='BB0123-R2')return finish(Error('Backend BB0123 belum disahkan.'));
   finish(null,r);
  }
  timer=setTimeout(()=>finish(Error('Tiada respons. Semak sesi ujian sebelum mengulang.')),120000);
  window.addEventListener('message',receive);document.body.append(f,form);try{form.submit();}catch(e){finish(e);}
 });
}
async function fi123ModuleRequest_(operation,request){
 const c=fi123Context();if(!c)throw Error('Konteks ujian tidak aktif.');
 const result=await fi123Wire_(operation,{runId:c.runId,contextRevision:c.revision,request});
 const now=fi123Context();if(!now||now.runId!==c.runId||now.revision!==c.revision||result.contextRevision!==c.revision||result.operation!==operation)throw Error('Konteks ujian berubah.');
 return result.result;
}
let fiSicaIdentityTask=null;
async function fiSicaIdentityRead_(uid,source){
 const u=auth?.currentUser,scope=()=>fiSicaFrame(uid,source)&&auth?.currentUser?.uid===uid&&auth.currentUser.emailVerified===true&&auth.currentUser.email===u?.email;
 if(!scope())throw Error('SESI_CORE_TIDAK_SAH');
 const hit=fiSicaPair(uid,u.email);if(hit)return hit;
 if(fiSicaIdentityTask?.uid===uid&&fiSicaIdentityTask.email===u.email){
  await fiSicaIdentityTask.task;
  const current=scope()?fiSicaPair(uid,u.email):null;if(!current)throw Error('SESI_CORE_BERUBAH');return current;
 }
 const version=fiSicaVersion;
 const task=(async()=>{const [p,r]=await Promise.all([getDocFromServer(doc(db,'semakmur_dashboard_fi',uid)),getDocFromServer(doc(db,'semakmur_fi_keberadaan_roles',uid))]);if(!scope())throw Error('SESI_CORE_BERUBAH');
  // Never overwrite a newer listener update or revocation with an older response.
  if(version===fiSicaVersion){window.fiAtt43ProofUpdate('profile',uid,p.exists()&&!p.metadata.fromCache&&!p.metadata.hasPendingWrites?p.data():null);window.fiAtt43ProofUpdate('role',uid,r.exists()&&!r.metadata.fromCache&&!r.metadata.hasPendingWrites?r.data():null);}
  let result=fiSicaPair(uid,u.email);if(!result&&version!==fiSicaVersion){await new Promise(resolve=>setTimeout(resolve,350));if(!scope())throw Error('SESI_CORE_BERUBAH');result=fiSicaPair(uid,u.email);}
  if(!result&&typeof q03LeaseTick==='function'&&scope()){
   // The two documents were read from the server in this call. Only a current
   // active owner pair can request a forced cold refresh; a HOLD is not access.
   const pd=p.exists()&&!p.metadata.fromCache&&!p.metadata.hasPendingWrites?p.data():null,rd=r.exists()&&!r.metadata.fromCache&&!r.metadata.hasPendingWrites?r.data():null;
   const owned=pd?.active===true&&rd?.active===true&&pd.ownerEmail===u.email&&pd.profile?.email===u.email&&rd.ownerEmail===u.email&&Array.isArray(rd.roles);
   const status=owned?await q03LeaseTick(true):null;if(!scope())throw Error('SESI_CORE_BERUBAH');result=fiSicaPair(uid,u.email);
   if(!result&&status==='PUBLISHED'){
    const retryVersion=fiSicaVersion,[pp,rr]=await Promise.all([getDocFromServer(doc(db,'semakmur_dashboard_fi',uid)),getDocFromServer(doc(db,'semakmur_fi_keberadaan_roles',uid))]);
    if(!scope())throw Error('SESI_CORE_BERUBAH');
    if(retryVersion===fiSicaVersion){window.fiAtt43ProofUpdate('profile',uid,pp.exists()&&!pp.metadata.fromCache&&!pp.metadata.hasPendingWrites?pp.data():null);window.fiAtt43ProofUpdate('role',uid,rr.exists()&&!rr.metadata.fromCache&&!rr.metadata.hasPendingWrites?rr.data():null);}
    result=fiSicaPair(uid,u.email);
   }
  }
  if(!result)throw Error('AUTORITI_CORE_BELUM_SAH');return result;})();
 fiSicaIdentityTask={uid,email:u.email,task};try{await task;const current=scope()?fiSicaPair(uid,u.email):null;if(!current)throw Error('SESI_CORE_BERUBAH');return current;}finally{if(fiSicaIdentityTask?.task===task)fiSicaIdentityTask=null;}
}
async function fiSicaAttendanceTransport_(operation,params,uid,source){
 const u=auth?.currentUser,scope=()=>fiSicaFrame(uid,source)&&auth?.currentUser?.uid===uid&&auth.currentUser.emailVerified===true&&auth.currentUser.email===u?.email;
 const reads=['attList','attRead','attReview','attAdminList','attAdminRead','attSummary'];
 if(!scope()||fi123Locked()||!([...reads,'attSave','attEvidenceList','attEvidenceDetail','attEvidenceFile','attEvidenceReview'].includes(operation))||!params||typeof params!=='object'||Array.isArray(params))throw Error('CORE_TRANSPORT_DENIED');
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('URL_API_TIDAK_SAH');
 const started=performance.now(),idToken=await u.getIdToken(),nonce=crypto.randomUUID();console.info('[ATT-PERF-R4]',JSON.stringify({op:operation,source:'TOKEN',ms:Math.round(performance.now()-started)}));if(!scope())throw Error('SESI_BERUBAH');
 const feature=['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin),payload=JSON.stringify({...params,action:'fiRecovery106',operation,nonce,idToken,...(feature?{p04Attendance:true}:{})});
 return fiV5Bridge_({url,nonce,prefix:'fi-sica-att-',payload,aria:false,scope,timeout:reads.includes(operation)?25000:90000,timeoutMessage:'TIADA_RESPONS_SEMAK_REKOD_SEBELUM_ULANG',closedMessage:'SESI_BERUBAH',submitMessage:'PERMINTAAN_GAGAL_DIHANTAR',validate:d=>{if(!scope())throw Error('SESI_BERUBAH');if(!d.ok)throw Error(d.error||'API_GAGAL');return d;}});
}
window.FiDashboard={
 attendanceTransport:fiSicaAttendanceTransport_,
 identityRead:fiSicaIdentityRead_,
 identityCurrent:(uid,source)=>fiSicaFrame(uid,source)&&auth?.currentUser?.uid===uid&&auth.currentUser.emailVerified===true?fiSicaPair(uid,auth.currentUser.email):null,
 announcementScope:(uid,source)=>{
  return !!(oprWorkspaceMode==='announcement'&&!$('opr-workspace')?.hidden&&oprActiveFrame_()?.contentWindow===source&&fiOprCanOpen()&&fiJejakAdminAllowed&&!fi123Locked()&&auth?.currentUser?.uid===uid&&auth.currentUser.emailVerified===true&&window.FiAuthenticatedUser?.uid===uid&&String(auth.currentUser.email||'').toLowerCase()===String(window.FiAuthenticatedUser?.email||'').toLowerCase()&&['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin));
 },
 announcementRequest:async(operation,data,requestId,signal,uid,source,options={})=>{
  const generation=oprWorkspaceEpoch,scope=()=>!signal?.aborted&&oprWorkspaceEpoch===generation&&window.FiDashboard.announcementScope(uid,source);
  if(!scope()||!['annList','annCalendar','annSave','annWithdraw','annPreview','annStatus'].includes(operation))throw Error('Akses pengumuman UAT tidak sah.');
  const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('Konfigurasi API tidak sah.');
  const proof=fiAnnCacheProof_(),cacheScope=()=>scope()&&!!proof&&fiAnnCacheProof_()?.key===proof.key;
  const wire=async()=>{
  const idToken=await auth.currentUser.getIdToken(),nonce='ann-'+crypto.randomUUID();if(!scope())throw Error('Sesi berubah.');
  return fiV5Bridge_({url,nonce,payload:JSON.stringify({action:'fiOPR',operation,data,requestId,idToken,nonce}),prefix:'fi-ann-',scope,signal,timeout:60000,timeoutMessage:'Respons belum disahkan. Semak resit sebelum cuba lagi.',closedMessage:'Sesi berubah.',submitMessage:'Permintaan gagal dihantar.',validate:r=>{
   if(!scope())throw Error('Sesi berubah.');
   if(r.ok===false&&r.announcementFailure?.operation===operation&&['REJECTED','UNCONFIRMED'].includes(r.announcementFailure.outcome)){
     const e=Error(r.error||'Pengumuman belum disahkan.');e.announcementOutcome=r.announcementFailure.outcome;
     console.warn('[P04-NEXT-R2] '+JSON.stringify({operation,result:e.announcementOutcome}));throw e;
   }
   if(r.ok!==true||!r.announcement)throw Error(r.error||'Pengumuman belum disahkan.');
   console.info('[P04-NEXT-R2] '+JSON.stringify({operation,result:'VERIFIED_RESPONSE'}));return r.announcement;
  }});
  };
  if(operation==='annList'){
   if(!proof){fiAnnCache.clear();return wire();}
   const load=async()=>{const r=await wire();if(r.canManage!==true||!Array.isArray(r.items)||!Array.isArray(r.classes))throw Error('Akses pengurusan belum disahkan.');return r;};
   const r=await fiAnnCache.read(proof.key,proof.until,load,cacheScope,options.refresh===true,generation);
   console.info('[P04-NEXT-R2]',JSON.stringify({operation,result:r.source,backendCalls:r.source==='BACKEND'?1:0}));return r.value;
  }
  if(['annSave','annWithdraw','annStatus'].includes(operation)){
   // Preserve idempotency. Never reuse an uncertain mutation or its previous list.
   const previous=proof&&fiAnnCache.get(proof.key,proof.until);fiAnnCache.clear();
   const r=await wire();
   if(operation!=='annStatus'&&r.received===true&&r.id===data.id&&r.revision===data.revision+1&&r.item?.id===r.id&&r.item?.revision===r.revision&&previous&&cacheScope()){
    previous.items=previous.items.filter(a=>a.id!==r.id);previous.items.push(r.item);fiAnnCache.set(proof.key,proof.until,previous);
   }
   return r;
  }
  return wire();
 },
 sim123Request:fi123Wire_,
 sim123TM:(op,params,source)=>{
  if(!fi123Context()||fi123Module!=='tugasan'||!['tmBoot','tmRead','tmGenerate','tmRepair','tmReport','tmPublish'].includes(op)||source!==$('tugasan-workspace-frame')?.contentWindow||$('tugasan-workspace')?.hidden)throw Error('Konteks TM ujian tidak sah.');
  return fi123ModuleRequest_(op,params);
 },
 sim123KR:(module,op,params,source)=>{
  const allowed={keberadaan:['kbBoot','kbCreate','kbReview','kbVerifyLeave','kbActionWindow','kbProof','kbReviewProof','kbCancel','kbStopRelief'],relief:['reliefRead','reliefGenerate','reliefStats','reliefConfirm','reliefCancel']};
  if(!fi123Context()||fi123Module!==module||!allowed[module]?.includes(op)||source!==$(module+'-workspace-frame')?.contentWindow||$(module+'-workspace')?.hidden)throw Error('Konteks modul ujian tidak sah.');
  return fi123ModuleRequest_(op,params);
 },
 sim123Attendance:(op,params,uid,source)=>{
  if(!fi123Locked()||fi123Module!=='kehadiran'||!fi123Context()||uid!==auth.currentUser?.uid||source!==$('kehadiran-workspace-frame')?.contentWindow||$('kehadiran-workspace')?.hidden||!['attList','attRead','attSave'].includes(op))throw Error('Akses kehadiran ujian ditolak.');
  return fi123ModuleRequest_(op,params);
 },

 erphWorkspaceProof:fiP03BProofRead_,
 erphWorkspaceProjection:(uid,source,b)=>fiP03Scope_(uid,source)?fiP03SafeBoot_(b):null,
 erphSessionTicket:fiP03Ticket_,
 erphSessionRemember:fiP03SaveBoot_,
 erphSessionRead:fiP03ReadBoot_,
 erphSessionClear:(uid,source)=>{if(fiP03Scope_(uid,source))fiP03Drop_();},
 erphReadToken:fiP02ErphReadToken_,
 erphPolicyWatch:fiER110PolicyWatch_,
 erphPolicyStamp:(uid,source)=>fiP03Scope_(uid,source)&&r42PolicyStamp?.key===fiProfileCacheIdentity_()&&Date.now()-r42PolicyStamp.at<120000,
 erphAdminReadHint:(uid,source)=>oprWorkspaceMode==='erph'&&fiOPRScope_(uid,source)&&fiJejakAdminAllowed===true,
 hemIdentityCurrent:uid=>!!(uid&&auth?.currentUser?.uid===uid&&auth.currentUser.emailVerified===true&&window.FiAuthenticatedUser?.uid===uid&&auth.currentUser.email===window.FiAuthenticatedUser?.email),
 hemRequest:fiHem113Request_,
 r14ReadRequest:fiR14TeacherReadRequest_,
 r14TakeInitial,r14FrameScope,
 oprRequest:fiOPRRequest_,
 oprWatch:fiOPRWatch_,
 jejakMonitorWatch:fiJejakMonitorWatch,
 jejakHistoryWatch:fiJejakHistoryWatch,
 jejakLiveCheck:fiJejak15Transport_,
 jejakPreviewRead:fiJejak82PreviewRead_,
 load:async()=>{if(!auth)throw new Error('Firebase belum dimulakan.');await auth.authStateReady();if(!auth.currentUser){login();return;}user=auth.currentUser;window.FiAuthenticatedUser={uid:user.uid,email:user.email};if(!stop)watch();},
 read:async()=>{watch();},importData:async()=>{watch();},
 // Modul legacy boleh mengekalkan semakan pelayannya sendiri. Tiada panggilan Apps Script untuk Fi.
 ensureOfficial:async()=>false,signOutOnly:logout,showSignIn:login
};
$('fi-login-button').addEventListener('click',login);
$('fi-refresh-button').addEventListener('click',watch);
$('fi-read-button').addEventListener('click',watch);
try{
 const config=window.SeMAKMURFirebasePilotConfig;
 if(!config?.projectId)throw new Error('Konfigurasi firebase-pilot-config.js tiada.');
 const app=initializeApp(config,'semakmur-fi-dashboard');auth=getAuth(app);db=getFirestore(app);
 window.fiBridgeResolve?.(window.FiDashboard);
 onAuthStateChanged(auth,u=>{
   if(!u||u.uid!==user?.uid)window.fiHemInvalidate?.();
   if(!u){fiSicaClear();fiProfileCacheClear_();if(stop)stop();if(absenceStop)absenceStop();if(schoolStop)schoolStop();stop=absenceStop=schoolStop=null;schoolKey='';q03LeaseProof=null;fiQ03CalendarHint_=null;user=null;window.FiAuthenticatedUser=null;login();return;}
   if(u.uid!==user?.uid||!stop){if(u.uid!==user?.uid){fiSicaClear();fiProfileCacheClear_();if(absenceStop)absenceStop();if(schoolStop)schoolStop();absenceStop=schoolStop=null;schoolKey='';q03LeaseProof=null;fiQ03CalendarHint_=null;}user=u;window.FiAuthenticatedUser={uid:u.uid,email:u.email};watch();}
 },fail);
}catch(e){fail(e);window.fiBridgeReject?.(e);}

})().catch(e=>console.error("Fi bootstrap FiFirebaseDashboard:",e));

/* ====== MODUL TERGABUNG: FiWidgetKeberadaan ====== */
(async function FiWidgetKeberadaan(){
  const {getApps} = await import("https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js");
  const {getAuth,onAuthStateChanged} = await import("https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js");
  const {getFirestore,doc,getDoc,collection,query,where,limit,onSnapshot} = await import("https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js");
/** SeMAKMUR Fi V6.4: read-only authenticated Keberadaan widget for desktop dashboard.
 * No writes, no simulated stats, no impact on Kehadiran V8.
 * Counts are limited to 100 most recent self-owned requests, not school totals.
 */



const $=id=>document.getElementById(id);
const set=(id,x)=>{const el=$(id);if(el)el.textContent=String(x)};
const docRequired=r=>['CRK','CTR'].includes(r.finalType||r.type)||(r.type==='RASMI'&&r.scope==='LUAR');
const completed=r=>{
 if(r.gpkStatus==='ditolak')return true;
 if(docRequired(r)&&!r.docPath&&!r.docName)return false;
 if(r.lifecycle==='DIBATALKAN')return true; if(['CRK','CTR'].includes(r.type)||['CRK','CTR'].includes(r.finalType||''))return r.docReviewed===true;
 if(r.type==='RASMI'&&r.scope==='LUAR')return r.relief==='sah';
 if(r.type==='RASMI'&&r.scope==='DALAM'||r.type==='MC')return r.gpkStatus!=='menunggu'&&r.gpkStatus!=='';
 if(r.type==='KECEMASAN')return r.gpkStatus!=='menunggu'&&(r.task==='KELUAR'||Boolean(r.finalType))&&!['tanpa','sementara'].includes(r.relief);
 return false;
};
const pending=r=>r.lifecycle!=='DIBATALKAN'&&!completed(r);
let stop=null,authApp=null,authGeneration=0;const kbWidgetScope=fiH05ListenerScope_(onSnapshot,fiH05WidgetActive_);
let initTries=0;
function clear(){['kb-dash-total','kb-dash-pending','kb-dash-docs','kb-dash-relief'].forEach(k=>set(k,'—'));}
async function init(){
 const app=getApps().find(a=>a.name==='semakmur-fi-dashboard');
 if(!app){set('kb-dash-caption','Menunggu sambungan Dashboard Fi.');if(++initTries<25)setTimeout(init,250);return;}
 const db=getFirestore(app),auth=getAuth(app);authApp=auth;
 onAuthStateChanged(auth,async u=>{
  const generation=++authGeneration;if(stop){stop();stop=null;}clear();
  if(!u){set('kb-dash-caption','Log masuk untuk melihat statistik.');return;}
  try{
   // Require same verified school dashboard profile before displaying private figures.
   const p=await getDoc(doc(db,'semakmur_dashboard_fi',u.uid));
   if(!p.exists()||p.data().active!==true||p.data().ownerEmail!==u.email){set('kb-dash-caption','Akaun guru belum disahkan.');return;}
   const rr=await getDoc(doc(db,'semakmur_fi_keberadaan_roles',u.uid)).catch(()=>null);
   const isTest=!!(rr?.exists()&&rr.data().active===true&&rr.data().ownerEmail===u.email&&(rr.data().roles||[]).includes('ADMIN_UJIAN'));
   if(generation!==authGeneration||auth.currentUser?.uid!==u.uid)return;
   stop=kbWidgetScope.listen(query(collection(db,'semakmur_fi_keberadaan'),where('ownerUid','==',u.uid),limit(100)),{includeMetadataChanges:true},snap=>{
    if(generation!==authGeneration||auth.currentUser?.uid!==u.uid||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
    const rows=snap.docs.map(d=>d.data()).filter(d=>d.testMode===isTest);
    set('kb-dash-total',rows.length);set('kb-dash-pending',rows.filter(pending).length);
    set('kb-dash-docs',rows.filter(r=>(['CRK','CTR'].includes(r.finalType||r.type)||r.type==='RASMI'&&r.scope==='LUAR')&&!r.docPath&&!r.docName).length);
    set('kb-dash-relief',rows.filter(r=>r.lifecycle!=='DIBATALKAN'&&r.reliefStatus==='DIAGIH').length);
    set('kb-dash-caption',(isTest?'Mod UJIAN · ':'')+'Rekod saya (maksimum 100) · data Firestore');
   },e=>{clear();set('kb-dash-caption','Statistik belum dapat dibaca ('+(e.code||'sambungan')+').');});
  }catch(e){clear();set('kb-dash-caption','Statistik belum tersedia.');}
 });
}
// Wait for same Firebase app initialization from Fi-DashboardGuru.js (no second Firebase app).
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,0),{once:true});else setTimeout(init,0);

})().catch(e=>console.error("Fi bootstrap FiWidgetKeberadaan:",e));

;

/* ===== MERGED: Fi-ReliefWidget-V51.js ===== */
/* Dashboard Fi: ringkasan Relief Saya sahaja, dibaca daripada jadual awam yang telah diterbitkan. */
(async()=>{try{
 const {getApps}=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js');
 const {getAuth,onAuthStateChanged}=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js');
 const {getFirestore,doc,onSnapshot}=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js');
 const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 let stop=null,activeDay='',generation=0,calendarWait=null;
 function display(html){window.fi51ReliefWidgetHtml=html;const el=document.getElementById('fi-v6-relief-value');if(el)el.innerHTML=html;}
 function fi83ReliefHtml(rows,uid){
  const mine=rows.filter(r=>r?.replacementUid===uid&&r.status==='DIAGIH').sort((a,b)=>String(a.from||'').localeCompare(String(b.from||''))||String(a.className||'').localeCompare(String(b.className||'')));
  const line=r=>{
   const n=Number(r.periodNo),m=String(r.slotId||'').match(/(?:^W|[-_]SLOT[-_])0*(\d+)$/i);
   const w=Number.isInteger(n)&&n>0?'W'+n:m?'W'+Number(m[1]):'Waktu';
   const validTime=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
   const time=validTime(r.from)&&validTime(r.to)?' ('+r.from+' – '+r.to+')':'';
   const subject=String(r.subject||'').trim()||'Subjek belum tersedia';
   const cls=String(r.className||'').trim();
   const name=cls&&cls!==r.classId&&!/^LOK\d+$/i.test(cls)?cls:'Kelas belum tersedia';
   return '<span class="fi83-relief-line">'+esc(w+time+' - '+subject+' - '+name+(r.phase==='BACKUP'?' (Backup)':''))+'</span>';
  };
  return mine.length?'<strong>'+mine.length+' waktu relief saya</strong><div class="fi51-widget-small">'+mine.map(line).join('')+'</div>':'Tiada relief ditugaskan kepada saya.';
 }
 async function init(){const app=getApps().find(a=>a.name==='semakmur-fi-dashboard');if(!app){setTimeout(init,350);return;}
  const auth=getAuth(app),db=getFirestore(app);
  const broker=fiR4MakeReliefBroker_((date,next,error)=>onSnapshot(doc(db,'semakmur_fi_relief_public_harian',date),{includeMetadataChanges:true},next,error),()=>auth.currentUser?.uid||'',()=>!document.hidden,day);
  fiR4ReliefBroker_=broker;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)display('Menyemak tugasan relief…');broker.reconcile();});
  window.addEventListener('pagehide',e=>{if(!e.persisted)broker.dispose();else broker.reconcile();});window.addEventListener('pageshow',()=>broker.reconcile());
  const watchDay=u=>{
   if(calendarWait)clearTimeout(calendarWait);calendarWait=null;if(stop)stop();stop=null;broker.reconcile();const token=++generation;activeDay=day();
   if(!u){display('Sila log masuk.');return;}
   const uid=u.uid,date=activeDay;window.fiSica2ReliefUpdate?.(uid,date,null);
   if(fiQ03HolidayToday_(uid,date)){display('Bukan hari persekolahan.');return;}
   display('Menyemak tugasan relief…');
   const live=()=>generation===token&&auth.currentUser?.uid===uid&&activeDay===date;
   stop=broker.subscribe(snap=>{
    if(!live())return;if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){display('Menyemak tugasan relief…');return;}
    const data=snap.exists()?snap.data():null,rows=Array.isArray(data?.rows)?data.rows:[];
    window.fiSica2ReliefUpdate?.(uid,date,rows);display(fi83ReliefHtml(rows,uid));
   },()=>{if(live()){window.fiSica2ReliefUpdate?.(uid,date,null);display('Tugasan belum dapat disemak.');}});
  };
  onAuthStateChanged(auth,u=>{
   if(u&&fiQ03CalendarHint_?.uid!==u.uid){display('Menyemak takwim…');if(calendarWait)clearTimeout(calendarWait);calendarWait=setTimeout(()=>watchDay(auth.currentUser),2000);}
   else watchDay(u);
  });
  window.addEventListener('semakmur-q03-calendar',()=>{if(auth.currentUser)watchDay(auth.currentUser);});
  setInterval(()=>{if(auth.currentUser&&activeDay!==day())watchDay(auth.currentUser);},60000);
 }

 init();
}catch(e){console.warn('Widget e-Relief Fi:',e.message);}})();

;

/* ===== MERGED: Fi-DashboardGuru-OfficeDesktop.js ===== */
/* SeMAKMUR Fi Office Desktop V6.2.0
 * Desktop >=1024px sahaja. Widget asal dipindahkan, bukan diklon.
 * BB0114 R2: baca sahaja tema + susunan dashboard yang telah diterbitkan.
 * Tidak mengubah login, PWA, data modul, atau backend Apps Script.
 */
(()=>{
 'use strict';
 const mq=window.matchMedia('(min-width: 1024px)');
 const DS=window.FiDesignSystem,VS=window.FiVisualStudio,V2=window.FiStudioV2; // published-theme renderers only
 if(!DS||!VS){document.documentElement.removeAttribute('data-fi-design-pending');return;}
 const WIDGETS=[
  {id:'hero',title:'Banner Selamat Datang',width:12},
  {id:'quicklinks',title:'Pautan Pantas',width:12,element:'home-quicklinks'},
  {id:'summary',title:'Ringkasan Harian',width:12,element:'summary-section'},
  {id:'timetable',title:'Jadual Waktu Hari Ini',width:8,element:'right-timetable'},
  {id:'announcements',title:'Pengumuman Terkini',width:4,element:'right-announcements'},
  {id:'keberadaan',title:'Statistik e-Keberadaan',width:8,element:'right-keberadaan-stats'},
  {id:'calendar',title:'Takwim Terkini',width:4,element:'right-calendar-panel'}
 ];
 const KEYS=WIDGETS.map(w=>w.id);
 const THEME_LIST=[
  ['forest-executive','Forest Executive',['Forest','Sage','Olive','Copper','Ivory','White','Charcoal'],['#173C34','#7B9278','#B0AB75','#BF7854','#F7F4EC','#FFFFFF','#252B27']],
  ['burgundy-prestige','Burgundy Prestige',['Burgundy','Dusty Rose','Champagne','Taupe','Cream','White','Ink'],['#67283C','#B57985','#D9B88F','#AA978B','#F8F2EC','#FFFFFF','#2C2428']],
  ['terracotta-studio','Terracotta Studio',['Terracotta','Clay','Sand','Olive','Linen','White','Espresso'],['#B75F45','#DC9B7F','#E6C9A8','#838568','#FAF5ED','#FFFFFF','#392F2B']],
  ['olive-champagne','Olive & Champagne',['Deep Olive','Moss','Champagne','Stone','Porcelain','White','Graphite'],['#424C32','#7B8964','#D4BA88','#BFB7A8','#F7F6F0','#FFFFFF','#282C25']],
  ['plum-pearl','Plum & Pearl',['Deep Plum','Mauve','Lavender','Antique Gold','Pearl','White','Midnight Ink'],['#50304D','#96738F','#D8C6D8','#C6A46C','#F8F5F8','#FFFFFF','#29242D']],
  ['charcoal-copper','Charcoal & Copper',['Charcoal','Graphite','Copper','Warm Gold','Warm Gray','White','Black'],['#282B29','#555A55','#B76D47','#D5AA72','#EBE9E4','#FFFFFF','#1C1E1B']],
  ['emerald-luxe','Emerald Luxe',['Emerald','Jade','Mint','Gold','Mist','White','Deep Ink'],['#136E52','#4D9A79','#B9DDC9','#D2AC61','#F2F8F3','#FFFFFF','#25342D']],
  ['mocha-sand','Mocha & Sand',['Espresso','Mocha','Caramel','Sand','Oat','White','Dark Cocoa'],['#4B372D','#896B59','#BA9270','#D8C5AC','#F6F1E8','#FFFFFF','#2D2925']],
  ['rosewood-modern','Rosewood Modern',['Rosewood','Rose','Blush','Sage','Ivory','White','Dark Slate'],['#834C50','#C08A8E','#E9C7C5','#929B85','#FBF7F4','#FFFFFF','#302C2D']],
  ['nordic-moss','Nordic Moss',['Pine','Moss','Eucalyptus','Mustard','Snow','White','Graphite'],['#334D43','#799080','#AAC5B2','#C9A15F','#F7F8F4','#FFFFFF','#303833']],
  ['midnight-gold','Midnight Gold',['Midnight Navy','Ocean Blue','Solar Yellow','Coral','Frost','White','Dark Ink'],['#102A43','#1F5F8B','#FFD34D','#F77759','#F5F8FC','#FFFFFF','#17212D']],
  ['cobalt-tangerine','Cobalt Tangerine',['Royal Cobalt','Deep Royal','Tangerine','Aqua','Cloud','White','Graphite'],['#2454D3','#173DA5','#FF8B38','#4ED6C3','#F1F5FF','#FFFFFF','#202638']],
  ['electric-plum','Electric Plum',['Deep Plum','Orchid','Electric Lime','Hot Rose','Soft Ice','White','Plum Ink'],['#44205E','#8A3DAD','#D4F04F','#FF6C91','#FAF6FC','#FFFFFF','#241C2B']],
  ['teal-flame','Teal Flame',['Deep Teal','Bright Teal','Vivid Coral','Mango','Mint Mist','White','Deep Ink'],['#074B4C','#0C978B','#FF725E','#FFC45B','#F1FAF8','#FFFFFF','#173232']],
  ['crimson-citrus','Crimson Citrus',['Crimson','Raspberry','Citrus Yellow','Peach','Soft Blush','White','Berry Ink'],['#7D1D35','#CC3D5D','#F6D34B','#FF9B73','#FFF5F5','#FFFFFF','#2C2028']],
  ['emerald-spark','Emerald Spark',['Deep Emerald','Emerald','Lemon','Magenta','Dew','White','Charcoal'],['#075E41','#0AA678','#FDE047','#E75BA1','#F1FCF7','#FFFFFF','#1D2C27']],
  ['graphite-neon','Graphite Neon',['Graphite','Steel Slate','Electric Cyan','Neon Lime','Fog','White','Deep Black'],['#252A35','#485465','#30D9E8','#D5F65C','#F3F6F8','#FFFFFF','#161B23']],
  ['indigo-sunset','Indigo Sunset',['Midnight Indigo','Royal Indigo','Sunset Amber','Pink','Snow','White','Ink'],['#26265C','#5955C8','#FFB02E','#FC789D','#F5F4FE','#FFFFFF','#26243C']],
  ['chocolate-pop','Chocolate Pop',['Dark Cocoa','Mocha','Turquoise','Mango','Oat','White','Black'],['#382920','#80604C','#30CFBA','#FFA63D','#FBF6EF','#FFFFFF','#241F1D']],
  ['fuchsia-turquoise','Fuchsia Turquoise',['Deep Wine','Fuchsia','Aqua','Sunshine','Pearl','White','Ink'],['#64234C','#E6448B','#32CDBB','#FFD166','#FFF5FA','#FFFFFF','#2D2631']]
 ];
 const THEMES=Object.fromEntries(THEME_LIST.map(t=>[t[0],{name:t[1],labels:t[2],values:t[3],main:t[3][0],secondary:t[3][1],soft:t[3][2],accent:t[3][3],page:t[3][4],ink:t[3][6]}]));
 THEMES[DS.FAMILY]={name:'Family tersuai',values:['#173B64','#087E85','#30394F','#B8C7D9','#EDF3F9','#FFFFFF','#30394F']};
 const ROLE_ITEMS=[
  ['sidebar','Sidebar'],['text','Tulisan isi'],['heading','Tajuk / tulisan utama'],
  ['onDark','Tulisan atas warna gelap'],['border','Border'],['button','Butang'],
  ['accent','Aksen / ikon'],['surface','Latar kad'],['page','Latar halaman'],['hero','Latar banner']
 ];
 const EFFECT_ITEMS=[['sidebar','Sidebar'],['buttons','Butang'],['quicklinks','Pautan Pantas'],
  ['hero','Banner'],['statistics','Kad statistik'],['panels','Panel / kad']];
 const FONT_ITEMS=[['body','Teks biasa',12,19],['heading','Tajuk seksyen',14,26],
  ['metric','Nombor / statistik',20,38],['button','Tulisan butang',11,18]];
 const BASE={theme:'plum-pearl',style:'gradient',order:[...KEYS],
  widths:Object.fromEntries(WIDGETS.map(w=>[w.id,w.width])),hidden:[],
  effects:Object.fromEntries(EFFECT_ITEMS.map(v=>[v[0],'gradient'])),
  fontSizes:{body:13,heading:16,metric:26,button:12}};
 const $=id=>document.getElementById(id);
 let published=null;
 let mounted=false,auth=null,db=null,firestore=null;
 let unsubConfig=null,initAttempt=0;
 const holders=new Map(),tiles=new Map(),sectionActionRefs=[];
 let grid=null,categoryObserver=null;
 const clone=x=>JSON.parse(JSON.stringify(x));
 let startupState=null,bootTimer=null;
 function cacheRead(){try{return DS.readCache(window.localStorage);}catch(e){return null;}}
 function cacheWrite(c){try{DS.saveCache(window.localStorage,c);}catch(e){}}
 function releaseThemeGate(){clearTimeout(bootTimer);document.documentElement.removeAttribute('data-fi-design-pending');}
 function applyPublished(){DS.applyFamily(document,published);VS.apply(document,published.visual);V2?.apply(document,published);if(mounted)applyLayout(published);broadcastDesign();}
 function acceptPublication(result){
  if(!result.apply)return;
  published=clone(result.config);
  if(result.confirmed)cacheWrite(published);
  applyPublished();
  releaseThemeGate();
 }
 const HEX=/^#[0-9a-fA-F]{6}$/;
 const colorOK=x=>typeof x==='string'&&HEX.test(x);
 function defaultColors(name){
  if(name===DS.FAMILY)return DS.familyColors(['#173B64','#087E85','#30394F','#B8C7D9','#EDF3F9']);
  const t=THEMES[name]||THEMES[BASE.theme];const v=t.values;
  return {sidebar:v[0],text:v[6],heading:v[0],onDark:'#FFFFFF',border:v[2],
   button:v[0],accent:v[3],surface:v[5],page:v[4],hero:v[4]};
 }
 function normalize(data){
  const d=data&&typeof data==='object'?data:{};
  const theme=THEMES[d.theme]?d.theme:BASE.theme;
  const order=Array.isArray(d.order)?d.order.filter(k=>KEYS.includes(k)):[];
  const full=[...new Set(order),...KEYS.filter(k=>!order.includes(k))];
  const widths={};for(const w of WIDGETS){const v=Number(d.widths?.[w.id]);widths[w.id]=[4,6,8,12].includes(v)?v:w.width;}
  const hidden=[...new Set(Array.isArray(d.hidden)?d.hidden.filter(k=>KEYS.includes(k)):[])];
  const defaults=defaultColors(theme),colors={};
  for(const [k] of ROLE_ITEMS){colors[k]=colorOK(d.colors?.[k])?d.colors[k].toUpperCase():defaults[k];}
  if(theme===DS.FAMILY)Object.assign(colors,DS.familyColors(DS.familyValues(colors)));
  const style=['solid','gradient','mixed'].includes(d.style)?d.style:'gradient';
  const effects={};for(const [k] of EFFECT_ITEMS){effects[k]=['solid','gradient'].includes(d.effects?.[k])?d.effects[k]:'gradient';}
  const fontSizes={};for(const [k,_,min,max] of FONT_ITEMS){const v=Number(d.fontSizes?.[k]);fontSizes[k]=Number.isInteger(v)&&v>=min&&v<=max?v:BASE.fontSizes[k];}
  const out={theme,style,order:full,widths,hidden,colors,effects,fontSizes};
  if(d.visual?.schema===2)out.visual=VS.normalize(d.visual,DS.familyValues(colors));
  const studio=V2?.studio(d.studio);if(studio&&out.visual)out.studio=studio;
  return out;
 }
 startupState=DS.startup(cacheRead(),BASE,normalize);
 published=startupState.current();
 function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
 function luminance(hex){const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return c[0]*0.2126+c[1]*0.7152+c[2]*0.0722;}
 function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
 function legible(bg,preferred){return contrast(bg,preferred)>=4.5?preferred:(contrast(bg,'#FFFFFF')>=contrast(bg,'#17212D')?'#FFFFFF':'#17212D');}
 function applyTheme(config){
  if(!mounted)return;
  const c=normalize(config),r=c.colors,b=document.body;
  const family=c.theme===DS.FAMILY,t=family?DS.familyPalette(r):THEMES[c.theme];
  DS.applyFamily(document,c);VS.apply(document,c.visual);
  const mode=part=>c.style==='mixed'?c.effects[part]:c.style;
  const bg=(part,a,z)=>mode(part)==='solid'?a:`linear-gradient(127deg,${a} 0%,${z} 100%)`;
  const vars={
   '--of-main':t.main,'--of-secondary':t.secondary,'--of-soft':t.soft,
   '--of-accent':r.accent,'--of-page':r.page,'--of-ink':r.text,
   '--of-heading':r.heading,'--of-on-dark':r.onDark,'--of-surface':r.surface,'--of-border':r.border,
   '--of-rail':bg('sidebar',r.sidebar,t.ink),
   '--of-hero':mode('hero')==='solid'?r.hero:`linear-gradient(112deg,${r.surface},${r.hero} 67%,${t.soft})`,
   '--of-button':bg('buttons',r.button,t.secondary),
   '--of-feature':bg('panels',r.sidebar,t.ink),
   '--of-quick-1':bg('quicklinks',r.button,t.secondary),
   '--of-quick-2':bg('quicklinks',t.secondary,r.button),
   '--of-quick-3':bg('quicklinks',r.sidebar,t.ink),
   '--of-quick-4':bg('quicklinks',r.button,r.sidebar),
   '--of-stat-bg':bg('statistics',r.surface,r.hero),
   '--of-stat-bg-2':bg('statistics',r.surface,t.page),
   '--of-panel-bg':bg('panels',r.surface,r.hero),
   '--of-stat-icon-1':bg('statistics',r.button,t.secondary),
   '--of-stat-icon-2':bg('statistics',r.accent,r.button),
   '--of-stat-icon-3':bg('statistics',t.secondary,r.sidebar),
   '--of-stat-icon-4':bg('statistics',r.sidebar,t.ink),
   '--of-button-text':legible(r.button,r.onDark),
   '--of-shortcut-text':legible(r.button,r.onDark),
   '--of-sidebar-text':legible(r.sidebar,r.onDark),
   '--of-size-body':`${c.fontSizes.body}px`,
   '--of-size-heading':`${c.fontSizes.heading}px`,
   '--of-size-metric':`${c.fontSizes.metric}px`,
   '--of-size-button':`${c.fontSizes.button}px`
  };
  if(family){
   const fv=DS.familyVars(r);
   // Solid primary chrome; buttons use color 3, accents use color 2.
   Object.assign(vars,{'--of-rail':r.sidebar,'--of-heading':fv['--fi-ink'],'--of-ink':fv['--fi-ink'],'--of-button':DS.safeGradient(r.button,r.sidebar,mode('buttons')),'--of-button-text':fv['--fi-on-3'],'--of-sidebar-text':fv['--fi-on-1'],'--of-quick-1':fv['--fi-card-1'],'--of-quick-2':fv['--fi-card-2'],'--of-quick-3':fv['--fi-card-3'],'--of-quick-4':fv['--fi-card-4']});
   for(let n=1;n<=4;n++){
    vars['--of-stat-icon-'+n]=r.accent;
    vars['--of-quick-'+n]=DS.safeGradient(fv['--fi-card-'+n],n%2?r.accent:r.sidebar,mode('quicklinks'));
   }
  }
  Object.entries(vars).forEach(([k,v])=>b.style.setProperty(k,v));
  b.dataset.fiOfficeTheme=c.theme;b.dataset.fiOfficeStyle=c.style;
  b.dataset.fiOfficeHeroDark=String(luminance(r.hero)<0.22);
  V2?.apply(document,c);
 }
 function addHeader(){
  const head=document.querySelector('.dashboard-main-header');if(!head||$('fi-office-brand'))return;
  const brand=el('div','fi-office-header-brand');brand.id='fi-office-brand';
  brand.innerHTML='<span class="fi-office-brand-mark" aria-hidden="true"><img class="fi-brand-art" src="../assets/branding/symbol-semakmur.png?v=BB0118" alt="" aria-hidden="true" decoding="async"></span><span><strong>SeMAKMUR</strong><small>Digital Dashboard</small></span>';
  head.insertBefore(brand,head.firstChild);
  const userbtn=el('button','fi-office-user');userbtn.type='button';userbtn.id='fi-office-user';userbtn.title='Profil akaun guru';
  userbtn.innerHTML='<span class="fi-office-user-initial" id="fi-office-user-initial">G</span><span class="fi-office-user-name"><strong id="fi-office-user-name">Guru SeMAKMUR</strong><small>Portal Sekolah</small></span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';
  userbtn.addEventListener('click',()=>window.openProfile?.());
  head.querySelector('.header-tools')?.appendChild(userbtn);
  const source=$('user-display-name');
  if(source){const sync=()=>{let name=(source.textContent||'Guru SeMAKMUR').trim();$('fi-office-user-name').textContent=name;$('fi-office-user-initial').textContent=name[0]?.toUpperCase()||'G';syncHeroName();};new MutationObserver(sync).observe(source,{childList:true,subtree:true,characterData:true});sync();}
  const nav=$('desktop-nav');
  nav?.querySelectorAll('.nav-link').forEach(btn=>{const title=btn.querySelector('span')?.textContent||'';btn.title=title;btn.setAttribute('aria-label',title);});

 }
 function hero(){
  const h=el('section','fi-office-hero');h.id='fi-office-hero';h.setAttribute('aria-label','Selamat Datang ke Dashboard Guru');
  h.innerHTML=`<div class="fi-office-hero-copy"><div class="fi-office-eyebrow">SEMAKMUR DIGITAL <i aria-hidden="true"></i> DASHBOARD GURU</div><h2>Urus hari sekolah, <em>lebih lancar.</em></h2><p>Selamat datang, <strong id="fi-office-hero-name">Guru SeMAKMUR</strong>. Semak jadual, kehadiran dan tindakan harian dalam satu ruang kerja.</p><div class="fi-office-hero-badges"><span><i class="fa-solid fa-circle-check"></i> Portal Guru</span><span><i class="fa-solid fa-calendar-days"></i> <b id="fi-office-hero-day">Hari ini</b></span><span><i class="fa-solid fa-layer-group"></i> Modul Bersepadu</span></div></div><div class="fi-office-hero-art" aria-hidden="true"><div class="fi-office-hero-disc"></div><div class="fi-office-hero-arch"><span class="fi-office-plant-stem s1"></span><span class="fi-office-plant-stem s2"></span><span class="fi-office-plant-stem s3"></span><span class="fi-office-plant-leaf l1"></span><span class="fi-office-plant-leaf l2"></span><span class="fi-office-plant-leaf l3"></span><span class="fi-office-plant-leaf l4"></span></div></div>`;
  return h;
 }
 function syncHeroName(){if($('fi-office-hero-name'))$('fi-office-hero-name').textContent=$('user-display-name')?.textContent?.trim()||'Guru SeMAKMUR';}
 function createTile(w){
  const box=el('div','fi-office-tile');box.dataset.widget=w.id;box.dataset.span=w.width;box.draggable=false;
  const content=el('div','fi-office-tile-content');box.appendChild(content);
  if(w.id==='hero')content.appendChild(hero());
  else {
   const node=$(w.element);if(!node)return null;
   const placeholder=document.createComment(`fi-office-origin:${w.id}`);
   node.parentNode.insertBefore(placeholder,node);
   holders.set(w.id,{node,placeholder});content.appendChild(node);
  }
  return box;
 }
 function mount(){
  if(mounted||!mq.matches||!$('page-laman_utama'))return;
  mounted=true;document.body.classList.add('fi-office-desktop');addHeader();
  const home=$('page-laman_utama');grid=el('div','fi-office-grid');grid.id='fi-office-grid';
  home.insertBefore(grid,home.firstChild);
  for(const w of WIDGETS){const t=createTile(w);if(t){tiles.set(w.id,t);grid.appendChild(t);}}
  installSectionActions();applyLayout(published);observeCategory();updateHeroDay();
  window.FiOfficeDesk={isDesktop:true,getCurrent:()=>clone(published)};
 }
 function unmount(){
  if(!mounted)return;
  // Restore original action buttons before their desktop-only wrappers are removed.
  for(const item of sectionActionRefs){
   if(item.original && item.marker?.parentNode){
    item.marker.parentNode.replaceChild(item.button,item.marker);
    item.button.classList.remove('fi-office-section-action');
   }
   item.slot?.remove();
  }
  sectionActionRefs.length=0;
  for(const [,h] of holders){if(h.placeholder?.parentNode)h.placeholder.parentNode.replaceChild(h.node,h.placeholder);}
  holders.clear();tiles.clear();grid?.remove();grid=null;mounted=false;
  document.body.classList.remove('fi-office-desktop');
  document.body.removeAttribute('data-fi-office-theme');
  if(categoryObserver){categoryObserver.disconnect();categoryObserver=null;}
  // Keep ONE listener on desktop + PWA, even when the viewport changes.
  DS.applyFamily(document,published);VS.apply(document,published.visual);V2?.apply(document,published);
  window.FiOfficeDesk={isDesktop:false};
 }
 function moveQuicklinks(homeVisible){
  const h=holders.get('quicklinks');if(!h)return;
  const target=tiles.get('quicklinks')?.querySelector('.fi-office-tile-content');
  if(homeVisible){if(target&&h.node.parentNode!==target)target.appendChild(h.node);}
  else if(h.placeholder?.parentNode&&h.node.parentNode!==h.placeholder.parentNode){h.placeholder.parentNode.insertBefore(h.node,h.placeholder.nextSibling);}
 }
 function observeCategory(){
  const home=$('page-laman_utama');if(!home)return;
  if(categoryObserver)categoryObserver.disconnect();
  categoryObserver=new MutationObserver(()=>{if(!mounted)return;const onHome=!home.classList.contains('hidden');moveQuicklinks(onHome);});
  categoryObserver.observe(home,{attributes:true,attributeFilter:['class']});
 }
 function applyLayout(config){
  if(!mounted||!grid)return;
  const c=normalize(config);applyTheme(c);
  for(const key of c.order){const tile=tiles.get(key);if(!tile)continue;grid.appendChild(tile);tile.dataset.span=c.widths[key];tile.dataset.disabled=String(c.hidden.includes(key));tile.draggable=false;}
  moveQuicklinks(!$('page-laman_utama')?.classList.contains('hidden'));
 }
 function installSectionActions(){
  // Only working actions: original Keberadaan button, Firestore-backed modules,
  // and existing school calendar. Buttons do not create/fabricate data.
  const configs=[
   ['summary','e-Relief','relief'],
   ['timetable','Buka Takwim','calendar'],
   ['announcements','Besarkan','expand'],
   ['calendar','Buka Takwim','calendar'],
   ['quicklinks','Menu Modul','menu'],
   ['keberadaan','Buka e-Keberadaan','keberadaan']
  ];
  for(const [id,label,action] of configs){
   const tile=tiles.get(id);if(!tile)continue;
   const section=tile.querySelector('.fi-office-tile-content > :first-child');
   const head=section?.querySelector('.right-card-head,.quicklinks-topline,.home-summary-title');
   if(!head)continue;
   // Existing e-Keberadaan action keeps its data-module handler.
   let button=id==='keberadaan'?section.querySelector('.kb-dash-open'):null;
   let marker=null;
   if(button){marker=document.createComment('fi-office-original-section-action');button.parentNode.insertBefore(marker,button);}
   if(!button){button=el('button','fi-office-section-action');button.type='button';button.textContent=label;
     if(action==='relief')button.dataset.module='relief';
     else if(action==='keberadaan')button.dataset.module='keberadaan';
     else button.addEventListener('click',()=>{
      if(action==='calendar')$('bestari-calendar-trigger')?.click();
      if(action==='menu')document.querySelector('#desktop-nav .nav-link[data-page="lain_lain"]')?.click();
      if(action==='expand'){
        const active=tile.classList.toggle('fi-office-expanded');
        button.textContent=active?'Kecilkan':'Besarkan';button.setAttribute('aria-pressed',String(active));
      }
     });
   }
   button.classList.add('fi-office-section-action');
   const target=el('div','fi-office-action-slot');target.appendChild(button);head.appendChild(target);
   sectionActionRefs.push({button,slot:target,marker,original:!!marker});
  }
 }
 const THEME_FRAMES=['erph-workspace-frame','kehadiran-workspace-frame','relief-workspace-frame','tugasan-workspace-frame','jejak-workspace-frame','opr-workspace-frame','opr-erph-keepalive-frame','fi-jadual-workspace-frame','keberadaan-workspace-frame','pengurusan-murid-workspace-frame'];
 function sendDesign(frame){try{if(!frame?.contentWindow)return;const c=published,active=!!(c?.studio&&V2);const z=active?V2.tokens(c.visual.palette,V2.TM[c.studio.template]):null;
  frame.contentWindow.postMessage({type:'SEMAKMUR_DESIGN_THEME_V2',enabled:active,tokens:z?{primary:z.primary,accent:z.accent,button:z.button,onButton:DS.on(z.button),surface:z.surface,page:z.page,ink:z.ink,tint:z.tint,border:z.border}:null,fontSizes:c?.fontSizes||null,loader:c?.visual?.loader||'orbit'},location.origin);
 }catch(e){}}
 function broadcastDesign(){THEME_FRAMES.forEach(id=>sendDesign($(id)));}
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.data?.type!=='SEMAKMUR_DESIGN_REQUEST_V2')return;const frame=THEME_FRAMES.map(id=>$(id)).find(f=>f?.contentWindow===e.source);if(frame)sendDesign(frame);});
 function updateHeroDay(){
  const el=$('fi-office-hero-day');if(!el)return;
  el.textContent=new Intl.DateTimeFormat('ms-MY',{weekday:'long',day:'numeric',month:'short',timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
  syncHeroName();
 }
 async function startFirebase(){
  const attempt=++initAttempt;
  try{
   await Promise.race([window.FiBridgeReady,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Firebase Dashboard belum sedia')),18000))]);
   if(attempt!==initAttempt)return;
   const {getApps}=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js');
   const {getAuth,onAuthStateChanged}=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js');
   firestore=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js');
   const app=getApps().find(a=>a.name==='semakmur-fi-dashboard');
   if(!app)throw new Error('Aplikasi Firebase Fi tidak ditemui');
   auth=getAuth(app);db=firestore.getFirestore(app);
   onAuthStateChanged(auth,u=>{
    if(unsubConfig){unsubConfig();unsubConfig=null;}
    if(!u){acceptPublication(startupState.fallback());releaseThemeGate();return;}
    unsubConfig=firestore.onSnapshot(firestore.doc(db,'semakmur_fi_dashboard_config','desktop'),{includeMetadataChanges:true},snap=>{
     if(auth.currentUser?.uid!==u.uid||snap.metadata?.hasPendingWrites)return;
     acceptPublication(startupState.snapshot(snap.exists()?snap.data():null,!!snap.metadata?.fromCache));
    },err=>{console.warn('Fi Design: konfigurasi belum boleh dibaca',err.code||err.message);acceptPublication(startupState.fallback());releaseThemeGate();});

   });
  }catch(err){console.warn('Fi Design: sambungan belum sedia; kekalkan konfigurasi diketahui:',err?.message||err);acceptPublication(startupState.fallback());releaseThemeGate();}
 }
 function resize(){if(mq.matches)mount();else unmount();}
 mq.addEventListener?.('change',resize);
 window.addEventListener('resize',()=>{if(!('onchange' in mq))resize();});
 function initDesign(){
  VS.bindPublishedScroll(document);resize();applyPublished();
  if(!startupState.pending())releaseThemeGate();
  else bootTimer=setTimeout(()=>{acceptPublication(startupState.fallback());releaseThemeGate();},10000);
  startFirebase();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initDesign,{once:true});else initDesign();
})();

;

/* ===== MERGED: Fi-DashboardGuru-PWA-V65.js ===== */
/* SeMAKMUR Dashboard Guru PWA V6.5 – paparan sahaja.
   Tidak menukar struktur Firestore, URL backend, algorithma relief, atau rules.
   Data ringkasan ketiadaan hanya daripada semakmur_fi_keberadaan_hari_ini.
   Kategori khusus hanya dipaparkan apabila backend menghantar metadata jenis/scope/task.
*/
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize=s=>String(s==null?'':s).trim().toUpperCase().replace(/[\s-]+/g,'_');
  const dayLabel=()=>new Intl.DateTimeFormat('ms-MY',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
  const GROUPS=[
    {id:'cuti',label:'Cuti (CRK, CTR, MC)',icon:'fa-calendar-xmark'},
    {id:'dalam_tanpa',label:'Rasmi Dalam Sekolah · Tak Perlu Relief',icon:'fa-school'},
    {id:'dalam_sekat',label:'Rasmi Dalam Sekolah · Tak Boleh Direliefkan',icon:'fa-user-shield'},
    {id:'luar',label:'Rasmi Luar Sekolah · Perlu Relief',icon:'fa-briefcase'},
    {id:'pindah',label:'Guru Berpindah · Jadual LIVE',icon:'fa-user-clock'},
    {id:'lain',label:'Keberadaan Lain / Belum Diperincikan',icon:'fa-circle-info'}
  ];
  function groupFor(x){
    const type=normalize(x.category||x.type||x.jenis);
    const scope=normalize(x.scope||x.lokasi||x.location||x.tempat);
    const task=normalize(x.task||x.effect||x.tujuan||x.assignmentMode);
    if(type==='GURU_PINDAH')return 'pindah';
    if(['CRK','CTR','MC','CUTI_SAKIT','CUTI'].includes(type))return 'cuti';
    // Do NOT guess scope from 'URUSAN_RASMI' alone: that would mislabel teachers.
    const official=type.includes('RASMI')||type.includes('PROGRAM')||type.includes('TUGAS');
    if(official && (scope==='LUAR'||scope==='LUAR_SEKOLAH'||type.includes('RASMI_LUAR')))return 'luar';
    if(official && (scope==='DALAM'||scope==='DALAM_SEKOLAH'||type.includes('RASMI_DALAM'))){
      if(['SEKAT_CALON','TIDAK_LAYAK_RELIEF','TIDAK_BOLEH_DIRELIEF','TIDAK_BOLEH_DIRELIEFKAN'].includes(task))return 'dalam_sekat';
      if(['TIDAK_PERLU_RELIEF','TANPA_RELIEF','TIDAK_PERLU_GANTI','HAKIKI_KEKAL'].includes(task))return 'dalam_tanpa';
      return 'lain'; // Urusan dalam yang PERLU relief tidak boleh dilabel "Tak Perlu Relief".
    }
    return 'lain';
  }
  function categoryText(x){
    const type=normalize(x.category||x.type||x.jenis);
    if(type==='GURU_PINDAH')return 'Guru berpindah / tamat perkhidmatan';
    if(type==='CRK'||type==='CTR')return type;
    if(type==='MC'||type==='CUTI_SAKIT')return 'Cuti'; // Tidak dedah status kesihatan dalam dashboard umum.
    if(type.includes('RASMI')||type.includes('TUGAS')||type.includes('PROGRAM'))return 'Urusan rasmi';
    if(type==='MIA')return 'Tidak hadir tanpa makluman';
    if(type.includes('KECEMASAN'))return 'Kecemasan';
    return 'Keberadaan';
  }
  // Paparan status GPK sahaja. Rujukan: dokumen peranan yang diselaraskan oleh FiAutoSync.
  let isGpk=false, isGb=false, lastAbsence=null, stopGpkRole=null;
  const validGpkStatus=x=>{
    // Status tindakan mesti dihantar oleh backend; jangan simpulkan daripada kategori cuti/relief.
    const raw=normalize(x.gpkActionStatus||x.statusTindakanGpk||x.gpkStatus||'');
    if(['TINDAKAN','PERLU_TINDAKAN','MENUNGGU_GPK'].includes(raw))return ['Tindakan','action'];
    if(['SEMAKAN','PERLU_SEMAKAN','MINTA_SEMAKAN','DOKUMEN_TIDAK_LENGKAP'].includes(raw))return ['Semakan','review'];
    if(['DISOKONG','SOKONG','DISAHKAN_GPK'].includes(raw))return ['Disokong','supported'];
    return null;
  };
  async function watchGpkRole(){
    try{
      await window.FiBridgeReady;
      const [{getApps},{getAuth,onAuthStateChanged},fs]=await Promise.all([
        import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js')
      ]);
      const app=getApps().find(a=>a.name==='semakmur-fi-dashboard');
      if(!app)return;
      const auth=getAuth(app),db=fs.getFirestore(app);
      onAuthStateChanged(auth,u=>{
        if(stopGpkRole){stopGpkRole();stopGpkRole=null;}
        isGpk=false;isGb=false;
        window.fiManualSetAccess?.(false);
        window.fiJejakSetRoleAccess?.(null,null);
        if(lastAbsence)renderAbsence(lastAbsence);
        if(!u)return;
        stopGpkRole=fs.onSnapshot(fs.doc(db,'semakmur_fi_keberadaan_roles',u.uid),{includeMetadataChanges:true},snap=>{
          if(auth.currentUser?.uid!==u.uid)return;
          const d=snap.exists()?snap.data():null;
          const trusted=Boolean(d?.active===true && String(d.ownerEmail||'').trim().toLowerCase()===String(u.email||'').trim().toLowerCase());
          const rs=trusted&&Array.isArray(d.roles)?d.roles:[];
          isGpk=rs.includes('GPK');
          isGb=rs.includes('GB');
          window.fiManualSetAccess?.(rs.some(r=>['GPK','GB','ADMIN_SISTEM'].includes(r)));
          if(!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites){window.fiJejakSetRoleAccess?.(u,trusted?d:null);window.fiAtt43ProofUpdate?.('role',u.uid,trusted?d:null);}
          if(lastAbsence)renderAbsence(lastAbsence);
        },err=>{window.fiAtt43ProofUpdate?.('role',u.uid,null);isGpk=false;isGb=false;window.fiManualSetAccess?.(false);window.fiJejakSetRoleAccess?.(null,null);console.warn('Peranan GPK/GB tidak dapat dibaca',err?.code||err?.message);if(lastAbsence)renderAbsence(lastAbsence);});
      });
    }catch(err){console.warn('Status GPK tidak dapat disahkan:',err?.message||err);}
  }
  function renderAbsence(data){
    lastAbsence=data;
    const host=$('fi-v45-absence-list');if(!host)return;
    if(!data){
      host.innerHTML='<div class="fi-v6-no-data">Maklumat keberadaan belum tersedia.</div>';
      return;
    }
    const items=Array.isArray(data.items)?data.items:[];
    if(!items.length){host.innerHTML='<div class="fi-v6-no-data">Tiada rekod keberadaan untuk dipaparkan pada hari ini.</div>';return;}
    const grouped=Object.fromEntries(GROUPS.map(g=>[g.id,[]]));
    items.forEach(x=>{if(x&&typeof x==='object')grouped[groupFor(x)].push(x);});
    host.innerHTML=GROUPS.filter(g=>grouped[g.id].length).map(g=>{
      const rows=grouped[g.id].slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ms'))
        .map(x=>{
          const state=(isGpk||isGb)?validGpkStatus(x):null;
          const badge=state?'<span class="fi-v65-gpk-badge fi-v65-gpk-'+state[1]+'" aria-label="Status e-Keberadaan: '+esc(state[0])+'">'+esc(state[0])+'</span>':'';
          return '<div class="fi-v65-absence-person"><span class="fi-v65-person-mark" aria-hidden="true"><i class="fa-solid fa-user"></i></span><span class="fi-v65-person-meta"><strong>'+esc(x.name||'Guru')+'</strong><small>'+esc(categoryText(x))+(x.period?' · '+esc(x.period):'')+'</small></span>'+badge+'</div>';
        }).join('');
      return '<section class="fi-v65-absence-group" aria-label="'+esc(g.label)+'"><div class="fi-v65-group-title"><span><i class="fa-solid '+esc(g.icon)+'" aria-hidden="true"></i> '+esc(g.label)+'</span><span class="fi-v65-group-count">'+grouped[g.id].length+'</span></div><div class="fi-v65-person-list">'+rows+'</div></section>';
    }).join('');
  }
  function isHome(){return ['opr-workspace','jejak-workspace','tugasan-workspace','fi-jadual-workspace','pengurusan-murid-workspace','erph-workspace'].every(id=>!$(id)||$(id).hidden)&&!document.body.classList.contains('fi-v6-on-schedule') && !document.body.classList.contains('fi-v6-on-attendance') && !document.body.classList.contains('fi-v6-on-relief') && !document.body.classList.contains('fi-v6-on-keberadaan');}
  function syncStatic(){
    const title=$('v4-header-title'),pane=$('opr-workspace');
    const erph=!!pane&&!pane.hidden&&pane.dataset.workspaceMode==='erph';
    if(title&&erph&&title.textContent!=='Smart e-RPH')title.textContent='Smart e-RPH';
    else if(title&&!erph&&isHome()&&title.textContent!=='SeMAKMUR I-System')title.textContent='SeMAKMUR I-System';
    const date=$('fi-v6-date-short'),v=dayLabel();if(date&&date.textContent!==v)date.textContent=v;
    const relief=$('fi-v6-relief-value');
    if(relief&&relief.textContent.trim()==='Tiada relief ditugaskan kepada saya.')relief.textContent='Anda tidak mempunyai relief hari ini.';
    if(window.fi51ReliefWidgetHtml&&window.fi51ReliefWidgetHtml==='Tiada relief ditugaskan kepada saya.')window.fi51ReliefWidgetHtml='Anda tidak mempunyai relief hari ini.';
  }
  function init(){
    window.fiApplyKetiadaanHariIni=renderAbsence;
    // UI asal mengemas kini header pada navigasi; perhatikan elemen sahaja, bukan seluruh DOM.
    ['v4-header-title','fi-v6-date-short','fi-v6-relief-value'].forEach(id=>{
      const el=$(id);if(!el)return;
      const obs=new MutationObserver(syncStatic);obs.observe(el,{childList:true,characterData:true,subtree:true});
    });
    syncStatic();
    watchGpkRole();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncStatic();});
    // Firestore sync untuk senarai ketiadaan kekal dilaksanakan oleh dashboard asal.
  }
  window.SeMAKMURPWA65={groupFor,renderAbsence,categoryText}; // untuk ujian frontend sahaja
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

;


/* === TERGABUNG V5.3.4R: MINGGU BERTUGAS PWA (SATU JS DASHBOARD) === */
/* SeMAKMUR V5.3.4 — Ringkasan Tugasan Mingguan PWA (bacaan sahaja).
 * Gunakan Firestore rasmi yang sudah ada; tiada perubahan rules / Apps Script.
 * Seperti Relief Widget: hanya papar tugasan staf log masuk. */
(async function(){
  'use strict';
  const target=()=>document.getElementById('fi-v6-duty-value');
  const encode=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
  const dateLabel=s=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(s||'')))return '';
    return new Intl.DateTimeFormat('ms-MY',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kuala_Lumpur'})
      .format(new Date(s+'T12:00:00+08:00'));
  };
  const excluded=new Set(['DIGANTI','DIBATALKAN_CUTI','DIBATALKAN','PERLU_TINDAKAN']);
  let auth,db,doc,onSnapshot,onAuthStateChanged,scope,observer;
  let activeUser=null,staffId='',overview=null,schedule=null,weekId='',stopOverview=null,stopSchedule=null,stopStaff=null,generation=0;
  function show(html){
    window.fiTM534DutyWidgetHtml=String(html);
    const el=target();if(el)el.innerHTML=html;
  }
  function stopCurrent(){generation++;stopStaff?.();stopOverview?.();stopSchedule?.();stopStaff=stopOverview=stopSchedule=null;staffId='';overview=null;schedule=null;weekId='';}
  function memberIds(w){return (Array.isArray(w?.members)?w.members:[]).map(x=>String(x.id||x.staff||x.ID_Staf||'')).filter(Boolean);}
  function findWeek(){
    const d=today();return (overview?.weeks||[]).find(w=>String(w.Tempoh_Mula||'')<=d&&d<=String(w.Tempoh_Tamat||''))||null;
  }
  function groupLabel(w){
    if(w?.Nama_Kumpulan)return String(w.Nama_Kumpulan);
    return 'Kumpulan '+String(w?.ID_Kumpulan||w?.group||'—');
  }
  function render(){
    if(!activeUser){show('Sila log masuk untuk melihat tugasan.');return;}
    if(!staffId){show('Menyemak ID staf dan kumpulan bertugas…');return;}
    if(!overview){show('Menyemak giliran kumpulan minggu ini…');return;}
    const week=findWeek();
    if(!week){show('Tiada minggu persekolahan sedang berlangsung.');return;}
    const names=memberIds(schedule?.week).length?memberIds(schedule.week):memberIds(week);
    if(names.length&&!names.includes(staffId)){
      show('<span class="status-copy">Kumpulan Anda Tidak Bertugas minggu ini.</span>');return;
    }
    if(!names.length){show('Maklumat keahlian minggu ini belum tersedia.');return;}
    const key=String(week.ID_Minggu||'');
    if(!schedule||String(schedule.weekId)!==key||schedule.published!==true){
      show(`<div class="fi-tm534-duty-meta">${encode(groupLabel(week))} · ${encode(dateLabel(today()))}</div><span class="status-copy">Jadual tugasan rasmi belum diterbitkan.</span>`);return;
    }
    const tasks=(Array.isArray(schedule.assignments)?schedule.assignments:[])
      .filter(a=>String(a.staff||'')===staffId&&String(a.date||'')===today()&&!excluded.has(String(a.status||'')))
      .map(a=>String(a.taskName||a.task||'Tugasan').trim()).filter(Boolean);
    const unique=[...new Set(tasks)];
    const meta=`<div class="fi-tm534-duty-meta">${encode(dateLabel(today()))} · ${encode(groupLabel(week))}</div>`;
    if(!unique.length){show(meta+'<span class="status-copy">Tiada tugasan untuk anda hari ini.</span>');return;}
    show(meta+`<div class="fi-tm534-duty-count">Anda mempunyai ${unique.length} tugasan</div>`+
      `<ol class="fi-tm534-duty-tasks">${unique.map(t=>`<li>${encode(t)}</li>`).join('')}</ol>`);
  }
  function bindSchedule(week){
    const desired=week?String(week.ID_Minggu||''):'';
    if(weekId===desired&&stopSchedule)return;
    if(stopSchedule)stopSchedule();stopSchedule=null;schedule=null;weekId=desired;
    if(!desired||!overview||!activeUser){render();return;}
    const year=String(week.Tempoh_Mula||'').slice(0,4);
    if(!/^20\d{2}$/.test(year)||!/^[A-Za-z0-9_-]{1,120}$/.test(desired)){render();return;}
    const g=generation;
    stopSchedule=scope.listen(doc(db,'semakmur_fi_tm51_schedule',year+'_'+desired),{includeMetadataChanges:true},snapshot=>{
      if(g!==generation||weekId!==desired)return;
      if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){schedule=null;show('Menyemak jadual tugasan…');return;}
      const data=snapshot.exists()?snapshot.data():null;
      schedule=data?.published===true&&data.mode==='RASMI'&&data.year===year&&data.weekId===desired?data:null;render();
    },error=>{if(g!==generation||weekId!==desired)return;console.warn('[Tugasan PWA schedule]',error?.code||'ERROR');schedule=null;show('Jadual tugasan belum dapat disemak.');});
  }
  function bindWeek(){const w=findWeek();bindSchedule(w);render();}
  function bindUser(user){
    stopCurrent();activeUser=user;render();
    if(!user||!fiH05WidgetActive_())return;
    const g=generation,live=()=>g===generation&&activeUser?.uid===user.uid&&fiH05WidgetActive_();
    stopStaff=scope.listen(doc(db,'semakmur_fi_tm52_staff',String(user.uid)),{includeMetadataChanges:true},snap=>{
      if(!live())return;
      const data=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites&&snap.exists()?snap.data():null;
      const id=data?.active===true&&String(data.email||'').toLowerCase()===String(user.email||'').toLowerCase()?String(data.id||''):'';
      if(!id){staffId='';stopOverview?.();stopSchedule?.();stopOverview=stopSchedule=null;overview=schedule=null;weekId='';show('Maklumat staf belum dapat disemak.');return;}
      if(staffId===id&&stopOverview)return;
      staffId=id;stopOverview?.();stopSchedule?.();stopOverview=stopSchedule=null;overview=schedule=null;weekId='';
      const year=String(today()).slice(0,4);
      stopOverview=scope.listen(doc(db,'semakmur_fi_tm51_overview',year),{includeMetadataChanges:true},s=>{
        if(!live())return;
        if(s.metadata.fromCache||s.metadata.hasPendingWrites){overview=null;stopSchedule?.();stopSchedule=null;schedule=null;weekId='';show('Menyemak giliran kumpulan…');return;}
        const d=s.exists()?s.data():null;
        overview=d?.active===true&&d.year===year?d:null;bindWeek();
      },err=>{if(!live())return;overview=null;stopSchedule?.();stopSchedule=null;schedule=null;weekId='';show('Maklumat tugasan belum dapat disemak.');});
    },err=>{if(!live())return;staffId='';stopOverview?.();stopSchedule?.();stopOverview=stopSchedule=null;overview=schedule=null;weekId='';show('Maklumat staf belum dapat disemak.');});
  }
  async function init(){
    const {getApps}=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js');
    const a=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js');
    const f=await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js');
    ({doc,onSnapshot}=f);({onAuthStateChanged}=a);
    // Dashboard menggunakan app Firebase bernama semakmur-fi-dashboard.
    let app=getApps().find(x=>x.name==='semakmur-fi-dashboard');
    for(let retry=0;!app&&retry<45;retry++){
      await new Promise(resolve=>setTimeout(resolve,350));
      app=getApps().find(x=>x.name==='semakmur-fi-dashboard');
    }
    if(!app)throw Error('Sesi Firebase Dashboard belum tersedia.');
    auth=a.getAuth(app);db=f.getFirestore(app);
    scope=fiH05ListenerScope_(onSnapshot,fiH05WidgetActive_);
    let visible=fiH05WidgetActive_();
    const reconcile=()=>{const next=fiH05WidgetActive_();if(next===visible)return;visible=next;
      if(!next){stopCurrent();show('Menyemak tugasan apabila kembali…');}else bindUser(activeUser);};
    observer=new MutationObserver(reconcile);const page=document.getElementById('page-scroll');
    if(page)observer.observe(page,{attributes:true,attributeFilter:['class','hidden']});
    document.addEventListener('visibilitychange',reconcile);
    window.addEventListener('pagehide',()=>{observer.disconnect();document.removeEventListener('visibilitychange',reconcile);stopCurrent();},{once:true});
    onAuthStateChanged(auth,bindUser);
    // Jika malam bertukar hari / minggu, tukar pendengar jadual tanpa muat semula halaman.
    let previous=today();setInterval(()=>{const current=today();if(current!==previous){const prior=previous;previous=current;
      if(!fiH05WidgetActive_())return;
      if(activeUser&&String(current).slice(0,4)!==String(prior).slice(0,4))bindUser(activeUser);
      else bindWeek();}},60000);
  }
  try{await init();}catch(e){console.warn('[Tugasan PWA]',e?.message||e);show('Maklumat tugasan belum tersedia.');}
})();


if(['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin)){const e=document.getElementById('fi-p04n-ann-entry');if(e){e.hidden=false;e.style.removeProperty('display');}}
