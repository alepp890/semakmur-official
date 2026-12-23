/* BB0111 R5 UI / backend R3 — same-origin Dashboard bridge. No own token, Firestore client write, or persistent sensitive cache. */
(()=>{'use strict';
const $=id=>document.getElementById(id),root=$('koku'),C=['BB','KP','SP'],L={BB:'Badan Beruniform',KP:'Kelab & Persatuan',SP:'Sukan & Permainan'};
const S={UNMAPPED:'Semak pemetaan',UPCOMING:'Akan datang',NO_ATTENDANCE:'Belum isi kehadiran',NO_REPORT:'Belum isi laporan',DRAFT:'Draf',REVIEW:'Menunggu semakan',RETURNED:'Perlu pembetulan',APPROVAL:'Menunggu pengesahan',APPROVED:'Disahkan'};
const SECTIONS=[['objective','Objektif'],['activity','Pelaksanaan Aktiviti'],['strength','Kekuatan'],['improve','Penambahbaikan'],['materials','Alatan dan bahan']];
const sim123Mode=new URLSearchParams(location.search).get('sim123')==='1';
let year=(sim123Mode?parent.FiSimulation123?.context?.()?.date?.slice(0,4):null)||new Date().toLocaleString('en',{timeZone:'Asia/Kuala_Lumpur',year:'numeric'}),boot=null,unit=null,comp='',page='home',originPage='home',originTab='Ringkasan',tab='Ringkasan',detail=null,recordEdit=null,att=null,config=null,roster=null,rosterComp='BB',rosterClass='',setupTab='Unit',planUnit='',busy=false,allowed=false,epoch=0,dirty=false,timer=null,dialogResolve=null;
let planN=1,sessionUid='',monitorDue=0,clockAnchor=null,preview=null,workToken=0;
let deskReturnTab="Ringkasan",deskTab="Ringkasan",deskComp="ALL",deskMeeting="ALL",deskStatus="ALL",deskListMode="Unit",deskFillUnit="";
let dirOpen=new Set(),dirData=null,dirMobile=false,detailHasImages=false,reviewReason='';
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])),i2=n=>String(n).padStart(2,'0'),opt=(v,t,selected)=>'<option value="'+esc(v)+'"'+(String(v)===String(selected)?' selected':'')+'>'+esc(t)+'</option>';
const action=(name,label,cls='',attrs='')=>'<button data-act="'+name+'" class="'+cls+'" '+attrs+'>'+esc(label)+'</button>';
const badge=s=>'<span class="badge '+(s==='APPROVED'?'green':['NO_REPORT','NO_ATTENDANCE','RETURNED'].includes(s)?'red':['REVIEW','APPROVAL','DRAFT'].includes(s)?'amber':'')+'">'+esc(S[s]||s)+'</span>';
const req=()=>crypto.randomUUID(),getUnit=id=>boot?.units.find(u=>u.id===id);
const P_FIELDS=[['objectives','Objektif'],['activities','Aktiviti'],['materials','Alatan dan bahan']];
const PREVIEW_LABEL={ADMIN_SISTEM:'Admin Sistem',GPK_KO:'GPK Kokurikulum',GURU:'Guru biasa',PENYELARAS:'Penyelaras komponen',GB:'Guru Besar'};
function previewFixture(role,{year:y}){
 const now={date:y+'-02-17',time:'14:30'},monitor=['ADMIN_SISTEM','GPK_KO','GB'].includes(role),manage=['ADMIN_SISTEM','GPK_KO'].includes(role);
 const actor={name:'Pengguna contoh',admin:role==='ADMIN_SISTEM',gpk:role==='GPK_KO',gb:role==='GB',manage,monitor,components:role==='PENYELARAS'?['BB']:[]};
 const catalog=[{id:'DEMO_BB',name:'Pengakap'},{id:'DEMO_KP',name:'Kelab STEM'},{id:'DEMO_SP',name:'Bola Baling'}];
 const plan={title:'Aktiviti kemahiran asas',objectives:['Menerangkan kemahiran asas.','Mengamalkan kerjasama.'],activities:['Demonstrasi guru.','Latihan berkumpulan.'],materials:['Kad panduan'],notes:'Data contoh.'};
 const units=catalog.map((u,i)=>({...u,component:C[i],adviser:(!monitor||role==='ADMIN_SISTEM')&&!(role==='PENYELARAS'&&i===0),review:role==='PENYELARAS'&&i===0,teachers:[{staffId:'DEMO_T',name:'Guru contoh',role:'AJK',planned:false}],assignedCount:2,meetings:Array.from({length:12},(_,k)=>{
  const d=new Date(y+'-01-20T12:00:00Z');d.setUTCDate(d.getUTCDate()+14*k);const date=d.toISOString().slice(0,10),status=k===0?'APPROVED':k===1?'NO_REPORT':k===2?(role==='GPK_KO'?'APPROVAL':monitor||role==='PENYELARAS'&&i===0?'REVIEW':'NO_ATTENDANCE'):'UPCOMING';
  return {n:k+1,snapshot:{unitName:u.name,component:C[i],year:y,n:k+1,plan:plan.title,event:{id:'DEMO_'+i+'_'+k,date,endDate:date,start:'14:00',end:'16:00',location:'Lokasi contoh',status:'Aktif'}},status,revision:['APPROVED','NO_REPORT','REVIEW','APPROVAL'].includes(status)?1:0,attendance:['APPROVED','NO_REPORT','REVIEW','APPROVAL'].includes(status),stats:['APPROVED','NO_REPORT','REVIEW','APPROVAL'].includes(status)?{total:2,hadir:1,tidak:1,percent:50}:null};
 })}));
 const pupil=[{id:'DEMO_P1',name:'Murid contoh A',className:'4 Iris',classId:'DEMO_CLASS',status:'H'},{id:'DEMO_P2',name:'Murid contoh B',className:'4 Iris',classId:'DEMO_CLASS',status:'TH'}];
 return (op,q)=>{
  if(op==='kokuBoot')return {operationalVersion:'BB0111-R3',year:y,now,actor,units,coordinators:[],labels:L};
  if(op==='kokuConfig'&&manage)return {config:{year:y,revision:0,units:units.map(u=>({id:u.id,component:u.component})),coordinators:{},map:{BB:{},KP:{},SP:{}},plans:Object.fromEntries(units.map(u=>[u.id,{1:plan.title}])),planDetails:Object.fromEntries(units.map(u=>[u.id,{1:plan}]))},catalog,events:[],suggestions:{BB:{},KP:{},SP:{}},classes:[{id:'DEMO_CLASS',name:'4 Iris'}],coverage:Object.fromEntries(C.map(c=>[c,{total:2,assigned:2}]))};
  if(op==='kokuRoster'&&manage)return {revision:0,pupils:pupil.map(p=>({...p,unit:units.find(u=>u.component===q.component)?.id||''})),units:units.filter(u=>u.component===q.component)};
  const u=units.find(u=>u.id===q.unit);if(!u)throw Error('Unit contoh tidak tersedia.');
  if(op==='kokuUnit')return u;
  if(op==='kokuDetail'){
   const m=u.meetings.find(x=>x.n===q.n);if(!m)throw Error('Perjumpaan contoh tidak tersedia.');
   const canEdit=u.adviser&&['NO_ATTENDANCE','NO_REPORT'].includes(m.status),hasReport=['REVIEW','APPROVAL','APPROVED'].includes(m.status);
   return {...m,snapshot:{...m.snapshot,planDetail:plan},teachers:u.teachers,canEdit,canReview:u.review&&m.status==='REVIEW',canApprove:actor.gpk&&m.status==='APPROVAL',canReopen:actor.gpk&&m.status==='APPROVED',roster:m.attendance?pupil:canEdit?pupil.map(x=>({...x,status:''})):[],history:[],report:hasReport?{actual:plan.title,objective:plan.objectives,activity:plan.activities,materials:plan.materials,notes:plan.notes,strength:['Penglibatan aktif.'],improve:['Perkukuh latihan.'],photos:[null,null,null,null]}:null,images:[]};
  }throw Error('Tindakan contoh tidak tersedia.');
 };
}
function previewActive(){return preview?.active()===true;}
function initPreview(){if(!preview&&window.FiRolePreviewCore)preview=window.FiRolePreviewCore.create({readOps:['kokuBoot','kokuUnit','kokuDetail','kokuConfig','kokuRoster'],fixtureFactory:previewFixture});}
function resetView(){clearDirectory(true);detailHasImages=false;unit=detail=recordEdit=att=config=roster=null;dirty=false;page='home';tab=deskTab='Ringkasan';deskComp=deskMeeting=deskStatus='ALL';deskFillUnit=planUnit='';planN=1;}
async function switchPreview(role){const gen=epoch;initPreview();if(!preview||(!previewActive()&&!boot?.actor.admin))throw Error('Pratonton tidak tersedia.');
 if(dirty&&!(await pop('Buang pindaan belum disimpan?','Perhatian',true)))return;
 assertSession(gen);if(role==='REAL'){preview.stop();}else{if(previewActive())throw Error('Kembali ke paparan asal dahulu.');preview.start({actor:boot.actor,uid:sessionUid,role,context:{year}});}
 epoch++;resetView();boot=null;await loadBoot();
}
function previewBar(){return previewActive()?'<div class="preview-notice no-print"><b>Pratonton · '+esc(PREVIEW_LABEL[preview.role()])+'</b><small>Data contoh sahaja · Tiada simpanan rasmi</small>'+action('previewRole','Kembali ke paparan asal','secondary','data-value="REAL"')+'</div>':'';}
function planText(snapshot){return snapshot?.plan||'';}
function planDraft(n){const x=config.config,title=x.plans?.[planUnit]?.[n]||'',v=x.planDetails?.[planUnit]?.[n];return v&&v.title===title?v:{title,objectives:[],activities:[],materials:[],notes:''};}
function putPlan(n,v){const x=config.config;(x.plans[planUnit]||={})[n]=v.title;(x.planDetails||={});(x.planDetails[planUnit]||={})[n]=v;dirty=true;}
function dropPlan(n){const x=config.config;delete x.plans?.[planUnit]?.[n];delete x.planDetails?.[planUnit]?.[n];dirty=true;}
function validText(v,max,required=false){if(typeof v!=='string'||v.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v)||required&&!v.trim())throw Error('Medan rancangan tidak sah.');return v.trim();}
function validList(v,required=false){if(!Array.isArray(v)||v.length>12)throw Error('Maksimum 12 isi setiap medan.');const a=v.map(x=>validText(x,500)).filter(Boolean);if(required&&!a.length)throw Error('Objektif dan aktiviti wajib lengkap.');return a;}
function normalPlan(v){return {title:validText(v.title,300,true),objectives:validList(v.objectives,true),activities:validList(v.activities,true),materials:validList(v.materials),notes:validText(v.notes||'',500)};}
function parseAnnual(raw,selected,y){
 const j=JSON.parse(raw);
 if(!j||j.documentType!=='SMART_E_KOKU_ANNUAL_PLAN'||!['1.0-proposed','1.0'].includes(j.schemaVersion)||String(j.academicYear)!==String(y)||j.unit?.component!==selected.component||typeof j.unit?.name!=='string'||j.unit.name.trim().toLowerCase()!==selected.name.trim().toLowerCase()||j.meetingCount!==12||!Array.isArray(j.meetings)||j.meetings.length!==12)throw Error('JSON mesti mempunyai 12 perjumpaan dan sepadan dengan sesi, nama unit serta komponen terpilih.');
 if(j.unit.id&&j.unit.id!==selected.id)throw Error('ID unit tidak sepadan.');
 const plans={},details={};for(const m of j.meetings){if(!m||!Number.isInteger(m.meetingNo)||m.meetingNo<1||m.meetingNo>12||details[m.meetingNo])throw Error('Nombor perjumpaan tidak sah atau berulang.');const v=normalPlan(m);plans[m.meetingNo]=v.title;details[m.meetingNo]=v;}
 return {plans,details};
}
function selectedPlan(){const u=config.config.units.find(u=>u.id===planUnit),j=config.catalog.find(x=>x.id===planUnit);return u&&j?{...u,name:j.name}:null;}
function annualJSON(){const u=selectedPlan();if(!u)throw Error('Pilih unit dahulu.');return {schemaVersion:'1.0',documentType:'SMART_E_KOKU_ANNUAL_PLAN',academicYear:Number(year),unit:{id:u.id,name:u.name,component:u.component},meetingCount:12,schedule:{source:'TAKWIM',startTime:'14:00',endTime:'16:00'},meetings:Array.from({length:12},(_,i)=>({meetingNo:i+1,...normalPlan(planDraft(i+1))}))};}
function downloadPlan(){if(previewActive()||sim123Mode)throw Error('Eksport rasmi tidak tersedia dalam Mod Ujian. Cetak pratonton bertanda ujian.');const j=annualJSON(),url=URL.createObjectURL(new Blob([JSON.stringify(j,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='SeMAKMUR_eKOKU_'+planUnit+'_'+year+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function numberedList(v){return v?.length?'<ol>'+v.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'<p class="muted">—</p>';}
function annualPrint(){const u=selectedPlan();if(!u)return empty('Pilih unit.');return '<div class="no-print toolbar between">'+action('back','‹ Kembali','secondary')+action('print','Cetak / Save as PDF')+'</div><article class="print-paper annual-paper"><header class="print-head"><img src="../../assets/branding/logo-sekolah.png" alt="Logo sekolah"><div><b>SK SEGAMBUT MAKMUR</b><h1>RANCANGAN TAHUNAN KOKURIKULUM '+esc(year)+'</h1><p>'+esc(u.name)+' · '+esc(L[u.component])+'</p></div></header>'+((dirty||previewActive()||sim123Mode)?'<div class="print-draft">'+((previewActive()||sim123Mode)?'MOD UJIAN — BUKAN RASMI':'DRAF — PINDAAN BELUM DISIMPAN')+'</div>':'')+Array.from({length:12},(_,i)=>{const n=i+1,v=planDraft(n),e=config.events.find(z=>z.id===config.config.map[u.component]?.[n]);return '<section class="print-section annual-section"><h3>PERJUMPAAN '+i2(n)+' · '+esc(v.title||'Belum ditetapkan')+'</h3><div class="annual-body"><p>'+when(e)+'</p>'+P_FIELDS.map(([k,label])=>'<b>'+label+'</b>'+numberedList(v[k])).join('')+(v.notes?'<b>Catatan</b><p>'+esc(v.notes)+'</p>':'')+'</div></section>';}).join('')+'<footer class="print-footer"><img src="../../assets/branding/logo-slogan.jpg" alt="Logo slogan rasmi"><small>Smart e-KOKU | SeMAKMUR I-System</small></footer></article>';}
async function pop(msg,title='Perhatian',confirm=false){const gen=epoch;if(confirm&&window.FiDialogCore){const yes=await window.FiDialogCore.confirm(msg,{title,confirmLabel:'Teruskan'});return yes&&gen===epoch&&allowed;}$('dialogTitle').textContent=title;$('dialogText').textContent=msg;$('dialogCancel').hidden=!confirm;$('dialogOK').textContent=confirm?'Teruskan':'OK';$('kokuDialog').showModal();const yes=await new Promise(resolve=>dialogResolve=resolve);return yes&&gen===epoch&&allowed;}
$('dialogOK').onclick=()=>{$('kokuDialog').close();const f=dialogResolve;dialogResolve=null;f?.(true);};$('dialogCancel').onclick=()=>{$('kokuDialog').close();const f=dialogResolve;dialogResolve=null;f?.(false);};$('kokuDialog').addEventListener('cancel',e=>{e.preventDefault();$('dialogCancel').click();});
async function api(operation,payload={}){const gen=epoch,uid=parent.FiAuthenticatedUser?.uid;if(!allowed||!uid||sessionUid!==uid||typeof parent.FiDashboard?.oprRequest!=='function')throw Error('Buka Smart e-KOKU melalui Dashboard Guru.');const r=previewActive()?await preview.request(uid,operation,{year,...payload}):await parent.FiDashboard.oprRequest({operation,year,...payload},uid,window);if(gen!==epoch||!allowed||uid!==parent.FiAuthenticatedUser?.uid)throw Error('Sesi berubah.');return r;}
function assertSession(gen){if(gen!==epoch||!allowed||sessionUid!==parent.FiAuthenticatedUser?.uid)throw Error('Sesi berubah.');}
async function work(fn){if(busy)return;const token=++workToken;busy=true;root.classList.add('loading');try{await fn();}catch(e){if(allowed&&token===workToken)await pop(String(e.message||e));}finally{if(token===workToken){busy=false;root.classList.remove('loading');}}}
function stamp(s){if(!s)return'—';const d=new Date(s);return Number.isNaN(+d)?'—':d.toLocaleString('ms-MY',{timeZone:'Asia/Kuala_Lumpur',dateStyle:'short',timeStyle:'short'});}
function dateParts(e){
 const d=new Date((e?.date||'')+'T12:00:00Z');if(!e||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==e.date)return {day:'—',date:'—'};
 const days=['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'],months=['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];
 return {day:days[d.getUTCDay()],date:d.getUTCDate()+' '+months[d.getUTCMonth()]+' '+d.getUTCFullYear()};
}
function dateOnly(e){const d=dateParts(e);return d.day==='—'?'Tarikh belum dipetakan':d.day+', '+d.date;}
function clockText(t){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(t||''))return '—';const [h,m]=t.split(':').map(Number);return (h%12||12)+'.'+String(m).padStart(2,'0')+' '+(h<12?'pagi':h===12?'tengah hari':h<19?'petang':'malam');}
function when(e){return e?esc(dateOnly(e))+' · '+esc(clockText(e.start))+'–'+esc(clockText(e.end)):'Tarikh belum dipetakan';}
function current(m){const e=m.snapshot.event;return m.status!=='UNMAPPED'&&e?.date===boot.now.date&&e.start<=boot.now.time&&boot.now.time<e.end?'Semasa':'';}
function visibleMeetings(u){return u.meetings.filter(m=>m.revision||m.snapshot.event&&m.snapshot.event.date<=boot.now.date||m.snapshot.event&&week(m.snapshot.event.date)===week(boot.now.date));}
function week(x){let d=new Date(x+'T12:00:00Z');if(!Number.isFinite(+d))return '';d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}
function next(u){return u.meetings.filter(m=>m.status!=='UNMAPPED'&&m.status!=='APPROVED'&&m.snapshot.event&&(m.snapshot.event.date>boot.now.date||m.snapshot.event.date===boot.now.date&&m.snapshot.event.end>boot.now.time)&&String(m.snapshot.event.status).toLowerCase()==='aktif').sort((a,b)=>a.snapshot.event.date.localeCompare(b.snapshot.event.date)||a.snapshot.event.start.localeCompare(b.snapshot.event.start))[0]||null;}
function stats(a){const n=a?.length||0,h=(a||[]).filter(x=>x.status==='H').length,no=(a||[]).filter(x=>x.status==='TH').length;return {total:n,hadir:h,tidak:no,percent:n?Math.round(h/n*10000)/100:0};}
function statHtml(s){return '<div class="stats">'+[['Jumlah ahli',s?.total??0],['Hadir',s?.hadir??0],['Tidak hadir',s?.tidak??0],['Kehadiran',(s?.percent??0)+'%']].map(x=>'<div><b>'+esc(x[1])+'</b><small>'+x[0]+'</small></div>').join('')+'</div>';}
function bar(){return '<div class="toolbar no-print between" data-fi-layout-head="toolbar"><div class="row fi-ml-title">'+(page==='home'?'':action('back','‹ Kembali','secondary'))+'<h1>'+esc(page==='home'?'Smart e-KOKU':page==='setup'?'Pengurusan Kokurikulum':page==='monitor'?'Pemantauan Kokurikulum':page==='component'?L[comp]:unit?.name||'Smart e-KOKU')+'</h1></div><div class="row" data-fi-layout-tools>'+(page==='home'&&boot?.actor.manage&&!previewActive()?'<select id="year" aria-label="Sesi">'+[-1,0,1,2].map(d=>opt(String(Number(new Date().toLocaleString('en',{timeZone:'Asia/Kuala_Lumpur',year:'numeric'}))+d),Number(new Date().toLocaleString('en',{timeZone:'Asia/Kuala_Lumpur',year:'numeric'}))+d,year)).join('')+'</select>':'')+action('refresh','↻ Muat semula','secondary')+'</div></div>';}
function tabNav(list,t,act='tab',mobile=false){
 const items=list.map(v=>({value:v,label:v==='Tindakan & Makluman'?'Tindakan':v,icon:({'Ringkasan':'dashboard','Isi Laporan':'file','Direktori':'folder','Tindakan & Makluman':'check'})[v]}));
 if(mobile&&items.every(x=>x.icon)&&window.FiPWANavigationCore)return window.FiPWANavigationCore.render(items,t,act);
 return '<nav class="tabs '+(act==='mainTab'?'main-tabs ':'')+'no-print" data-fi-layout-tabs aria-label="Navigasi modul">'+list.map(v=>action(act,v,t===v?'on':'','data-value="'+esc(v)+'" '+(t===v?'aria-current="page"':''))).join('')+'</nav>';
}
function tabs(list,t){return tabNav(list,t,'tab',!desktop()&&page!=='setup');}
function home(){const own=ownUnits().slice().sort((a,b)=>C.indexOf(a.component)-C.indexOf(b.component)||a.name.localeCompare(b.name));let html='<div class="cards unit-picker">';
 for(const u of own){const m=next(u),e=m?.snapshot.event;html+='<button class="unit-card" data-act="unit" data-value="'+esc(u.id)+'"><div class="unit-title-row"><div class="unit-icon '+esc(u.component)+'" aria-hidden="true">'+({BB:'⚑',KP:'✦',SP:'◉'}[u.component])+'</div><div class="grow"><div class="kind">'+esc(L[u.component])+'</div><div class="unit-name">'+esc(u.name)+'</div><small>'+esc(u.teachers?.filter(t=>!t.planned&&t.name===boot.actor.name).map(t=>t.role).join(', ')||'Guru penasihat')+'</small></div><span aria-hidden="true" class="unit-chevron">›</span></div><div class="unit-next"><div class="row between"><small>Perjumpaan seterusnya</small><b>'+(m?'Perjumpaan '+i2(m.n):'—')+'</b></div><small>'+dateOnly(e)+'</small></div></button>';}
 html+='</div>';
 if(!own.length)html+=empty('Tiada pelantikan unit aktif.');
 
 return html;}
const desktop=()=>window.matchMedia?.('(min-width:768px)')?.matches===true;
const oversight=()=>!!(boot?.actor.monitor||boot?.actor.components?.length);
const mainUI=()=>desktop()||oversight();
const ownUnit=u=>!!(u?.adviser||u?.ownPlanned)&&!boot.actor.gpk&&!boot.actor.gb;
const ownUnits=()=>boot.units.filter(ownUnit);
const plannedNotice=u=>u?.ownPlanned&&!u.adviser?empty("Pelantikan sesi ini belum berkuat kuasa: "+u.ownEffective+". Kehadiran dan laporan dikunci sehingga tarikh kuat kuasa dan perjumpaan bermula."):"";
const managementUnits=()=>boot.actor.monitor?boot.units:boot.units.filter(u=>u.review&&boot.actor.components.includes(u.component));
const personalMode=()=>canFill()&&ownUnits().length>0;
const activeUnits=()=>deskTab==='Tindakan & Makluman'?managementUnits():personalMode()?ownUnits():managementUnits();
const canFill=()=>!boot.actor.gpk&&!boot.actor.gb&&ownUnits().length>0;
const mainTabs=()=>['Ringkasan',...(canFill()?['Isi Laporan']:[]),'Direktori',...(oversight()?['Tindakan & Makluman']:[]),...(desktop()&&boot.actor.manage?['Tetapan']:[])];
const started=['NO_ATTENDANCE','NO_REPORT','DRAFT','RETURNED','REVIEW','APPROVAL','APPROVED'];
const pending=['NO_ATTENDANCE','NO_REPORT','DRAFT','RETURNED','REVIEW','APPROVAL'];
function scopeUnits(){return activeUnits().filter(u=>deskComp==='ALL'||u.component===deskComp);}
function rowsFor(units=scopeUnits()){return units.flatMap(u=>u.meetings.filter(m=>deskMeeting==='ALL'||String(m.n)===deskMeeting).map(m=>({u,m})));}
function table(headers,rows,extra=''){return '<div class="tablewrap '+extra+'"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';}
function empty(msg){return '<div class="empty">'+esc(msg)+'</div>';}
function dashHeader(){
 const y=Number(new Date().toLocaleString('en',{timeZone:'Asia/Kuala_Lumpur',year:'numeric'})),years=[...new Set([y-1,y,y+1,y+2,Number(year)])].sort();
 const nav=tabNav(mainTabs(),deskTab,'mainTab',!desktop());
 const controls='<div class="row koku-top-actions" data-fi-layout-tools>'+(!previewActive()&&(page==='home'||page==='setup')&&desktop()?'<label class="fi-ml-inline">Sesi<select id="year" aria-label="Sesi">'+years.map(n=>opt(n,n,year)).join('')+'</select></label>':'')+action('refresh','↻ Muat semula','secondary')+'</div>';
 return desktop()?'<div class="koku-top no-print" data-fi-layout-stack><div data-fi-layout-head><div class="fi-ml-title fi-ml-desktop-only" ><span class="fi-ml-mark" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4ZM7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></svg></span><div class="fi-ml-copy"><h1>Smart e-KOKU</h1><p>Sesi '+esc(year)+'</p></div></div>'+controls+'</div>'+nav+'</div>':nav+'<div class="koku-mobile-tools no-print" data-fi-layout-filter>'+controls+'</div>';
}
function filters(withStatus=false){return '<div class="row koku-filters" data-fi-layout-filter><label>Komponen<select id="deskComp">'+opt('ALL','Semua komponen',deskComp)+C.filter(c=>activeUnits().some(u=>u.component===c)).map(c=>opt(c,L[c],deskComp)).join('')+'</select></label><label>Perjumpaan<select id="deskMeeting">'+opt('ALL','Semua perjumpaan',deskMeeting)+Array.from({length:12},(_,i)=>opt(i+1,'Perjumpaan '+i2(i+1),deskMeeting)).join('')+'</select></label>'+(withStatus?'<label>Status<select id="deskStatus">'+opt('ALL','Semua status',deskStatus)+(deskTab==='Direktori'?['APPROVED']:['STARTED','INCOMPLETE','ATT','NO_ATTENDANCE','NO_REPORT','DRAFT','RETURNED','REVIEW','APPROVAL','UNMAPPED','APPROVED']).map(s=>opt(s,s==='STARTED'?'Perjumpaan bermula':s==='INCOMPLETE'?'Belum lengkap':s==='ATT'?'Kehadiran lengkap':S[s],deskStatus)).join('')+'</select></label>':'')+'</div>';}
function metrics(rows=rowsFor()){const eligible=rows.filter(x=>started.includes(x.m.status)),completed=eligible.filter(x=>x.m.status==='APPROVED').length,att=eligible.filter(x=>x.m.attendance&&x.m.stats&&x.m.stats.total>0),total=att.reduce((s,x)=>s+x.m.stats.total,0),present=att.reduce((s,x)=>s+x.m.stats.hadir,0);const blocks=[['Perjumpaan bermula',eligible.length,'STARTED'],['Kehadiran lengkap',att.length+' / '+eligible.length,'ATT'],['Laporan disahkan',completed+' / '+eligible.length,'APPROVED'],['Belum lengkap',eligible.filter(x=>['NO_ATTENDANCE','NO_REPORT','DRAFT','RETURNED'].includes(x.m.status)).length,'INCOMPLETE'],['Menunggu semakan',eligible.filter(x=>x.m.status==='REVIEW').length,'REVIEW'],['Menunggu pengesahan',eligible.filter(x=>x.m.status==='APPROVAL').length,'APPROVAL'],['Kehadiran murid',total?((present/total*100).toFixed(1)+'%'):'—','ATT']];return '<div class="koku-metrics" data-fi-layout-stats="7">'+blocks.map(([label,value,key])=>'<button type="button" class="koku-metric" data-fi-stat-item aria-label="Tapis: '+esc(label)+'" data-act="metric" data-value="'+key+'"><small>'+label+'</small><b>'+esc(value)+'</b></button>').join('')+'</div>';}
function staffLabel(t){return esc(t.name)+(t.role?' <small>· '+esc(t.role)+'</small>':'')+(t.planned?' <span class="badge amber">Belum berkuat kuasa · '+esc(t.effective)+'</span>':'');}
function structure(){const us=scopeUnits(),coords=(boot.coordinators||[]).filter(c=>us.some(u=>u.component===c.component));let html='<section class="card koku-structure"><div class="row between"><h3>Struktur unit</h3><div class="row koku-segment">'+action('listMode','Mengikut unit',deskListMode==='Unit'?'on':'secondary','data-value="Unit"')+action('listMode','Mengikut guru',deskListMode==='Guru'?'on':'secondary','data-value="Guru"')+'</div></div>';
 if(coords.length)html+='<div class="koku-coords">'+coords.map(c=>'<div><small>Penyelaras '+esc(L[c.component])+'</small><div>'+ (c.teachers.length?c.teachers.map(staffLabel).join('<br>'):'—')+'</div></div>').join('')+'</div>';
 if(!us.length)return html+empty('Tiada unit dalam skop ini.')+'</section>';
 if(us.some(u=>!Array.isArray(u.teachers)))return html+empty('Data pelantikan belum tersedia. Semak versi backend.')+'</section>';
 if(deskListMode==='Guru'){const by=new Map();for(const u of us)for(const t of u.teachers){if(!by.has(t.staffId))by.set(t.staffId,{name:t.name,units:[]});by.get(t.staffId).units.push({u,t});}for(const c of coords)for(const t of c.teachers){if(!by.has(t.staffId))by.set(t.staffId,{name:t.name,units:[]});by.get(t.staffId).units.push({u:{component:c.component,name:'Penyelaras komponen'},t});}const rows=[...by.values()].sort((a,b)=>a.name.localeCompare(b.name));html+=rows.length?table(['Guru',...C.map(c=>L[c])],rows.map(r=>'<tr><td><b>'+esc(r.name)+'</b></td>'+C.map(c=>'<td>'+ (r.units.filter(x=>x.u.component===c).map(({u,t})=>esc(u.name)+' <small>· '+esc(t.role)+(t.planned?' · Belum berkuat kuasa ('+esc(t.effective)+')':'')+'</small>').join('<br>')||'—')+'</td>').join('')+'</tr>')):empty('Tiada padanan guru dalam unit yang dipaparkan.');}
 else html+=categoryGroups(us,u=>u.component,list=>table(['Unit','Guru penasihat','Agihan ahli'],list.map(u=>'<tr><td><b>'+esc(u.name)+'</b></td><td>'+ (u.teachers.length?u.teachers.map(staffLabel).join('<br>'):'Tiada pelantikan sepadan')+'</td><td>'+esc(u.assignedCount??'—')+'</td></tr>')));
 return html+'</section>';}
function categoryGroups(items,key,body){
 if(!items.length)return empty('Tiada rekod untuk paparan ini.');
 return C.map(c=>{const list=items.filter(x=>key(x)===c);return list.length?'<section class="koku-category" data-component="'+c+'"><h4 class="category-heading">'+esc(L[c])+'</h4>'+body(list)+'</section>':'';}).join('');
}
function groupedMeetings(rows){return categoryGroups(rows,x=>x.u.component,list=>meetingTable(list,true));}
function meetingTable(rows,grouped=false){if(!rows.length)return empty('Tiada rekod untuk paparan ini.');return table(['Unit','Perjumpaan / Tarikh','Aktiviti','Kehadiran','Status','Tindakan'],rows.slice().sort((a,b)=>(b.m.snapshot.event?.date||'').localeCompare(a.m.snapshot.event?.date||'')||b.m.n-a.m.n||a.u.name.localeCompare(b.u.name)).map(({u,m})=>'<tr><td><b>'+esc(u.name)+'</b>'+(grouped?'':'<br><small>'+esc(L[u.component])+'</small>')+'</td><td><b>Perjumpaan '+i2(m.n)+'</b>'+ (current(m)?' <span class="badge">Semasa</span>':'')+'<br><small>'+dateOnly(m.snapshot.event)+'</small></td><td>'+esc(m.snapshot.plan||'—')+'</td><td>'+ (m.attendance&&m.stats?esc(m.stats.hadir+'/'+m.stats.total+' ('+m.stats.percent+'%)'):'—')+'</td><td>'+badge(m.status)+'</td><td>'+action('meeting',m.status==='APPROVED'?'Lihat laporan':m.status==='REVIEW'&&u.review?'Semak':m.status==='APPROVAL'&&boot.actor.gpk?'Sahkan':'Buka','secondary','data-unit="'+esc(u.id)+'" data-value="'+m.n+'"'+(u.ownPlanned&&!u.adviser&&deskTab!=='Tindakan & Makluman'?' disabled':''))+'</td></tr>'),'koku-meeting-table');}
function ownPicker(){
 const own=ownUnits();if(!own.length)return null;
 if(!own.some(u=>u.id===deskFillUnit))deskFillUnit=own[0].id;
 return own.find(u=>u.id===deskFillUnit);
}
function unitOptions(units,selected){return C.map(c=>{const list=units.filter(u=>u.component===c);return list.length?'<optgroup label="'+esc(L[c])+'">'+list.map(u=>opt(u.id,u.name,selected)).join('')+'</optgroup>':'';}).join('');}
function ownPickerHtml(u){return '<div class="koku-personal-pick no-print"><label for="personalUnit">Unit saya</label><select id="personalUnit">'+unitOptions(ownUnits(),u.id)+'</select></div>';}
function fillPicker(units,selected,selectId='deskFillUnit',meetingId='deskFillMeeting'){
 const u=units.find(x=>x.id===selected);
 return '<section class="card"><h3>Pilih perjumpaan</h3><div class="koku-filters row" data-fi-layout-filter>'+(selectId==='deskFillUnit'?'<label>Unit<select id="'+selectId+'">'+opt('','Pilih unit',selected)+unitOptions(units,selected)+'</select></label>':'')+'<label>Perjumpaan<select id="'+meetingId+'" '+(!u||u.ownPlanned&&!u.adviser?'disabled':'')+'>'+opt('','Pilih perjumpaan','')+(u?.meetings||[]).filter(m=>m.status!=='UNMAPPED').map(m=>opt(m.n,'Perjumpaan '+i2(m.n)+' · '+S[m.status],'')).join('')+'</select></label></div>'+plannedNotice(u)+'</section>';
}
function componentMetrics(units){
 return C.map(c=>{const list=units.filter(u=>u.component===c),rows=list.flatMap(u=>u.meetings.map(m=>({u,m}))).filter(x=>started.includes(x.m.status)),n=rows.length,done=rows.filter(x=>x.m.status==='APPROVED').length;
 const ratio=n?Math.round(done/n*100):0;
 return '<section class="koku-category" data-component="'+c+'"><h4 class="category-heading">'+esc(L[c])+'</h4><div class="koku-component-progress"><div class="row between"><b>'+done+' / '+n+' laporan disahkan</b><b>'+(n?ratio+'%':'—')+'</b></div><progress max="100" value="'+ratio+'" aria-label="Laporan disahkan"></progress></div></section>';}).join('');
}
function actionRows(rows){
 rows=rows.filter(x=>pending.includes(x.m.status)||x.m.status==='UNMAPPED'||['STARTED','APPROVED','ATT'].includes(deskStatus));
 if(deskStatus==='STARTED')return rows.filter(x=>started.includes(x.m.status));
 if(deskStatus==='ATT')return rows.filter(x=>x.m.attendance&&x.m.stats?.total>0);
 if(deskStatus==='INCOMPLETE')return rows.filter(x=>['NO_ATTENDANCE','NO_REPORT','DRAFT','RETURNED'].includes(x.m.status));
 return deskStatus==='ALL'?rows:rows.filter(x=>x.m.status===deskStatus);
}
function dashHome(){
 const mobile=!desktop(),personal=personalMode(),all=activeUnits();
 if(mobile&&personal&&deskTab!=='Tindakan & Makluman'){
  const u=ownPicker();if(!u)return empty('Tiada pelantikan unit aktif.');
  const picker=ownPickerHtml(u);
  if(deskTab==='Ringkasan')return picker+personalMeetings(u);
  if(deskTab==='Isi Laporan')return picker+fillPicker([u],u.id,'personalUnit','deskFillMeeting')+personalMeetings(u);
  if(deskTab==='Direktori')return (dirMobile?'':picker)+directoryView([u]);
 }
 if(deskTab==='Isi Laporan'){
  const units=ownUnits();if(!units.length)return empty('Tiada pelantikan unit aktif.');
  return fillPicker(units,deskFillUnit)+(deskFillUnit?'<section class="card">'+meetingTable(rowsFor(units.filter(u=>u.id===deskFillUnit)).filter(({m,u})=>visibleMeetings(u).includes(m)))+'</section>':'');
 }
 if(deskTab==='Direktori')return directoryView(scopeUnits());
 if(deskTab==='Ringkasan'){
  if(!personal&&oversight())return '<section class="koku-metrics-overview"><h3>Statistik keseluruhan</h3>'+metrics(all.flatMap(u=>u.meetings.map(m=>({u,m}))))+'</section><section class="card"><h3>Statistik mengikut komponen</h3>'+componentMetrics(all)+'</section>'+(desktop()?structure():'');
  return filters()+'<section class="card"><h3>Ringkasan perjumpaan</h3>'+groupedMeetings(rowsFor().filter(({u,m})=>visibleMeetings(u).includes(m)))+'</section>'+structure();
 }
 const rows=actionRows(rowsFor()),statsHtml=personal&&oversight()?metrics():'';
 return filters(true)+statsHtml+'<section class="'+(mobile?'koku-action-list':'card')+'"><h3>Tindakan & Makluman</h3>'+(mobile?categoryGroups(rows,x=>x.u.component,list=>list.slice().sort((a,b)=>b.m.n-a.m.n).map(({u,m})=>meetingCard(m,u,false,true)).join('')):groupedMeetings(rows))+'</section>'+(desktop()?structure():'');
}
function personalMeetings(u){
 const list=visibleMeetings(u).slice().sort((a,b)=>(b.snapshot.event?.date||'').localeCompare(a.snapshot.event?.date||'')||b.n-a.n);
 return list.length?list.map(m=>meetingCard(m,u,true)).join(''):empty('Belum ada perjumpaan dalam minggu ini.');
}
async function goMain(t){
 if(!mainTabs().includes(t))return;
 if(dirty&&!(await pop('Pindaan belum disimpan. Keluar tanpa menyimpan?','Perhatian',true)))return;
 if(t==='Tetapan'){const fresh=await api('kokuConfig');config=fresh;roster=null;setupTab='Unit';page='setup';}
 else{page='home';detail=unit=recordEdit=att=config=roster=null;}
 clearDirectory();dirty=false;deskTab=t;deskStatus=deskComp=deskMeeting='ALL';render();
}
function restrictDetail(){if(detail&&(boot.actor.gpk||boot.actor.gb))detail.canEdit=false;}

function meetingCard(m,u=unit,own=false,management=false){
 const e=m.snapshot.event,personal=(own||page==='unit'&&u.id===unit?.id)&&!management&&u.adviser&&!boot.actor.gpk&&!boot.actor.gb;
 const attrs='data-unit="'+esc(u.id)+'" data-value="'+m.n+'"',editable=['NO_ATTENDANCE','NO_REPORT','DRAFT','RETURNED'].includes(m.status),canAttend=editable||m.attendance;
 let buttons=u.ownPlanned&&!u.adviser&&!management?plannedNotice(u):personal?(m.status==='APPROVED'?action('meetingReport','Lihat laporan','secondary',attrs):'<div class="two">'+action('meetingAtt',m.attendance?'Kehadiran':'Isi kehadiran','secondary',attrs+(!canAttend?' disabled':''))+action('meetingReport','Laporan','',attrs+(!m.attendance?' disabled':''))+'</div>'):action('meeting',m.status==='REVIEW'&&u.review?'Semak':m.status==='APPROVAL'&&boot.actor.gpk?'Sahkan':m.status==='APPROVED'?'Lihat laporan':'Buka','secondary',attrs);
 const active=current(m);
 return '<div class="card meeting meeting-v3'+(active?' meeting-current':'')+'"><div class="row between"><h3>Perjumpaan '+i2(m.n)+(active?' · Semasa':'')+'</h3>'+badge(m.status)+'</div>'+(management?'<b class="koku-unit-label">'+esc(u.name)+'</b>':'')+'<div><p>'+dateOnly(e)+'</p>'+(planText(m.snapshot)?'<p class="muted">'+esc(planText(m.snapshot))+'</p>':'')+'</div><div class="row between meeting-att"><small>Kehadiran</small><b>'+(m.stats?esc(m.stats.hadir+'/'+m.stats.total+' ('+m.stats.percent+'%)'):'Belum diisi')+'</b></div>'+buttons+'</div>';
}
function unitView(){
 const u=unit;if(!u)return empty('Pilih unit.');
 const html=tabs(['Ringkasan','Isi Laporan','Direktori'],tab);
 if(tab==='Ringkasan')return html+personalMeetings(u);
 if(tab==='Direktori')return html+directoryView([u]);
 if(!detail)return html+fillPicker([u],u.id,'personalUnit','pickMeeting');
 return html+detailView();
}
function detailView(){return desktopDetailView();}
function attendanceView(){return panel('1. Maklumat Asas',meetingInfo(detail))+'<div class="card"><h2>Kehadiran · Perjumpaan '+i2(detail.n)+'</h2>'+statHtml(stats(att))+(detail.canEdit?action('all','Tandakan Semua Hadir','secondary'):'')+'</div><div class="card">'+att.map((p,i)=>(i===0||p.className!==att[i-1].className?'<h3 class="class-group">'+esc(p.className)+'</h3>':'')+'<div class="line att-line"><div><b>'+esc(p.name)+'</b><br><small>'+esc(p.className)+'</small></div><div class="toggle">'+action('attH','Hadir',p.status==='H'?'h':'','data-value="'+i+'" '+(!detail.canEdit?'disabled':''))+action('attTH','TH',p.status==='TH'?'th':'','data-value="'+i+'" '+(!detail.canEdit?'disabled':''))+'</div></div>').join('')+'</div><div class="footer-actions">'+action('back','Kembali','secondary')+(detail.canEdit?action('saveAtt','Simpan Kehadiran','',''+(!att.length||att.some(p=>!p.status)?'disabled':'')):'')+'</div>';}
function panel(title,content,extra=''){return '<section class="card koku-panel '+extra+'"><div class="koku-panel-head"><h3>'+esc(title)+'</h3></div>'+content+'</section>';}
function infoField(label,value){return '<div class="koku-info-field"><small>'+esc(label)+'</small><b>'+value+'</b></div>';}
function meetingInfo(d){
 const e=d.snapshot.event,v=dateParts(e),total=d.stats?.total??(d.roster?.length||getUnit(unit?.id)?.assignedCount||0);
 return '<div class="koku-info-grid">'+infoField('Unit',esc(d.snapshot.unitName))+infoField('Komponen',esc(L[d.snapshot.component]))+infoField('Perjumpaan',i2(d.n)+' / 12')+infoField('Hari',esc(v.day))+infoField('Tarikh',esc(v.date))+infoField('Masa',e?esc(clockText(e.start))+' – '+esc(clockText(e.end)):'—')+infoField('Lokasi',esc(e?.location||'—'))+infoField('Bilangan ahli',esc(total))+infoField('Guru penasihat',esc((d.teachers||[]).map(x=>x.name).join(', ')||'—'))+'</div>'+infoField('Aktiviti daripada Rancangan Tahunan',esc(d.snapshot.plan||'Belum ditetapkan'));
}
function desktopDetailView(){
 const d=detail;
 const notice=d.snapshot.calendarChanged?'<p class="notice">Rekod sejarah dikekalkan. Takwim telah berubah.</p>':d.snapshot.conflict?'<p class="notice">Perjumpaan bertindih. Hubungi pentadbir.</p>':'';
 const actions='<div class="'+(desktop()?'koku-inline-actions':'two')+'">'+action('attendance',d.attendance?'Lihat Kehadiran':'Kehadiran','secondary',!(d.canEdit||d.attendance)?'disabled':'')+action('report',d.report?'Buka Laporan':'Laporan','',!d.attendance||!d.canEdit&&!d.report?'disabled':'')+'</div>';
 const history='<div class="koku-info-grid">'+[['Kehadiran',d.attendanceBy],['Pelapor',d.submittedBy],['Penyemak',d.reviewedBy],['Pengesah',d.approvedBy]].map(([l,x])=>infoField(l,esc(x?.by||'—')+'<br><small>'+stamp(x?.at)+'</small>')).join('')+'</div>'+d.history.filter(x=>['RETURN','REOPEN'].includes(x.action)).slice(-1).map(x=>'<p class="notice">'+esc(x.reason)+'</p>').join('');
 return '<div class="koku-desktop-form"><div class="koku-form-heading row between"><h2>Perjumpaan '+i2(d.n)+' · '+esc(d.snapshot.unitName)+'</h2>'+badge(d.status)+'</div>'+panel('1. Maklumat Asas',meetingInfo(d)+notice)+panel('2. Kehadiran Ahli',statHtml(d.stats||{total:d.roster.length,hadir:0,tidak:0,percent:0})+actions)+panel('Status Pemprosesan',history)+'</div>';
}
function reportList(r,k,l,disabled){
 return '<div class="koku-report-field"><h3>'+esc(l)+'</h3><div class="section">'+(r[k]||[]).map((v,i)=>'<div class="numbered"><span>'+(i+1)+'.</span><textarea aria-label="'+esc(l)+' '+(i+1)+'" data-list="'+k+'" data-index="'+i+'" maxlength="500" '+(disabled?'disabled':'')+'>'+esc(v)+'</textarea>'+(disabled?'':action('removeLine','×','secondary','data-key="'+k+'" data-value="'+i+'" aria-label="Padam isi"'))+'</div>').join('')+'</div>'+(disabled?'':action('addLine','+ Tambah isi','secondary','data-key="'+k+'" '+((r[k]||[]).length>=12?'disabled':'')))+'</div>';
}
function reportTitle(r,disabled){return '<div class="field"><label for="reportActual">Tajuk / aktiviti sebenar</label><input id="reportActual" data-field="actual" maxlength="300" value="'+esc(r.actual)+'" '+(disabled?'disabled':'')+'></div>';}
function reportNotes(r,disabled){return '<div'+(desktop()?' class="field"':'')+'><label for="reportNotes">Catatan</label><textarea id="reportNotes" data-field="notes" maxlength="500" '+(disabled?'disabled':'')+'>'+esc(r.notes||'')+'</textarea></div>';}
function reportPhotos(r,disabled){return r.photos.map((p,i)=>'<div class="photo"><small>Gambar '+(i+1)+'</small>'+(p?.data?'<img alt="Gambar aktiviti" src="'+esc(p.data)+'">':'')+(!disabled?'<input type="file" accept="image/*" data-photo="'+i+'" aria-label="Pilih gambar '+(i+1)+'">'+(p?action('removePhoto','Padam','secondary','data-value="'+i+'"'):''):'')+'<label for="caption'+i+'">Kapsyen</label><input id="caption'+i+'" maxlength="160" data-caption="'+i+'" value="'+esc(p?.caption||'')+'" '+(disabled||!p?'disabled':'')+'></div>').join('');}
function reportReview(){
 if(!detail.canReview&&!detail.canApprove&&!detail.canReopen)return '';
 const title=detail.canReopen?'Buka semula laporan rasmi':detail.canReview?'Semakan penyelaras':'Pengesahan GPK Kokurikulum';
 const body='<label for="reason">Catatan pembetulan / sebab buka semula</label><textarea id="reason" maxlength="500">'+esc(reviewReason)+'</textarea><div class="'+(desktop()?'koku-inline-actions':'two section')+'">'+(detail.canReopen?action('reopen','Buka semula','secondary'):action('return','Kembalikan','secondary')+action('accept',detail.canReview?'Sahkan semakan':'Sahkan laporan'))+'</div>';
 return desktop()?panel(title,body):'<div class="card"><h3>'+title+'</h3>'+body+'</div>';
}
function validateReportForSubmit(r,d){
 if(!d?.canEdit||!d.attendance)throw Error('Laporan dikunci atau kehadiran belum lengkap.');
 if(!r.actual?.trim()&&!d.snapshot.plan)throw Error('Isi tajuk aktiviti sebenar.');
 for(const [k,l] of SECTIONS){if(k!=='materials'&&!(r[k]||[]).some(x=>x.trim()))throw Error('Lengkapkan '+l+'.');}
 if(!Array.isArray(r.photos)||r.photos.length!==4||r.photos.some(p=>!p||!p.caption?.trim()))throw Error('Lengkapkan empat gambar dan kapsyen.');
}
function reportFooter(disabled){return '<div class="footer-actions">'+action('back','Kembali','secondary')+(disabled?action('preview','Lihat cetakan'):action('draft','Simpan Draf','secondary')+action('submit','Hantar Laporan'))+'</div>';}
function reportView(){
 const r=recordEdit,disabled=!detail.canEdit,fields=keys=>SECTIONS.filter(([k])=>keys.includes(k)).map(([k,l])=>reportList(r,k,l,disabled)).join('');
 const note=disabled?'<p class="muted koku-readonly">Paparan baca sahaja · '+esc(S[detail.status])+'</p>':'';
 const attButton=!disabled?'<div class="'+(desktop()?'koku-inline-actions':'row')+'">'+action('attendance','Pinda kehadiran','secondary')+'</div>':'';
 return '<div class="koku-desktop-form"><div class="koku-form-heading row between"><h2>Perjumpaan '+i2(detail.n)+' · '+esc(detail.snapshot.unitName)+'</h2>'+badge(detail.status)+'</div>'+note+panel('1. Maklumat Asas',meetingInfo(detail))+panel('2. Kehadiran Ahli',statHtml(detail.stats)+attButton)+panel('3. Kandungan Laporan',reportTitle(r,disabled)+fields(['objective','activity','materials']))+panel('4. Penilaian',fields(['strength','improve'])+reportNotes(r,disabled))+panel('5. Dokumentasi bergambar','<div class="'+(desktop()?'koku-photo-grid':'two section')+'">'+reportPhotos(r,disabled)+'</div>')+reportReview()+reportFooter(disabled)+'</div>';
}
function monitoring(componentOnly=false){const list=boot.units.filter(u=>!componentOnly||u.component===comp),review=tab==='Semakan'||tab==='Pengesahan';const actionTab=tab==='Tindakan & Makluman',desktop=window.matchMedia?.('(min-width:768px)')?.matches===true;let html=tabs(componentOnly?['Ringkasan','Direktori','Semakan']:['Ringkasan','Direktori','Pengesahan',...(desktop?['Tindakan & Makluman']:[])],tab);for(const u of list){let rows=visibleMeetings(u).filter(m=>review?(componentOnly?m.status==='REVIEW':m.status==='APPROVAL'):tab==='Direktori'?m.status==='APPROVED':actionTab?['NO_ATTENDANCE','NO_REPORT','DRAFT','REVIEW','RETURNED','APPROVAL'].includes(m.status):true).reverse();if(rows.length)html+='<h3 class="section">'+esc(u.name)+'</h3>'+rows.map(m=>meetingCard(m,u)).join('');}return html+(html.includes('class="meeting')||html.includes('card meeting')?'':'<div class="empty">Tiada rekod untuk paparan ini.</div>');}
function setupView(){const x=config.config,ts=['Unit','Pemetaan Takwim','Rancangan Tahunan','Keahlian',...(boot.actor.admin&&!sim123Mode&&!parent.FiSimulation123&&!previewActive()?['Pratonton Peranan']:[])];let html=tabs(ts,setupTab);if(setupTab==='Unit'){
 html+='<div class="card"><h3>Unit dan penyelaras daripada Manual Pengurusan</h3><small>Pilih peranan JK mengikut komponen. Pelantikan guru tidak diubah di sini.</small>';for(const c of C)html+='<div class="field"><label>JK penyelaras '+L[c]+'</label><select data-coord="'+c+'">'+opt('','Pilih JK penyelaras',x.coordinators[c])+config.catalog.map(j=>opt(j.id,j.name,x.coordinators[c])).join('')+'</select></div>';html+='</div><div class="card"><h3>Unit kokurikulum</h3>';const row=j=>'<div class="line row between"><div class="grow"><b>'+esc(j.name)+'</b><br><small>'+esc(j.section)+'</small></div><select data-unit-config="'+esc(j.id)+'" style="max-width:220px">'+opt('','Bukan unit',x.units.find(u=>u.id===j.id)?.component)+C.map(c=>opt(c,L[c],x.units.find(u=>u.id===j.id)?.component)).join('')+'</select></div>';const grouping=j=>x.units.find(u=>u.id===j.id)?.component;html+=C.map(c=>{const a=config.catalog.filter(j=>grouping(j)===c);return a.length?'<section class="koku-category" data-component="'+c+'"><h4 class="category-heading">'+L[c]+'</h4>'+a.map(row).join('')+'</section>':'';}).join('');const others=config.catalog.filter(j=>!C.includes(grouping(j)));if(others.length)html+='<section><h4 class="category-heading">Belum ditetapkan sebagai unit</h4>'+others.map(row).join('')+'</section>';html+='</div>';
 }else if(setupTab==='Pemetaan Takwim'){html+='<div class="card row between"><h3>Pilih acara daripada Takwim Manual Pengurusan</h3>'+action('suggest','Isi cadangan automatik','secondary')+'</div>';for(const c of C)html+='<div class="card"><h3>'+L[c]+'</h3>'+Array.from({length:12},(_,i)=>{let n=i+1,id=x.map[c]?.[n],e=config.events.find(z=>z.id===id);return'<div class="line"><label>Perjumpaan '+i2(n)+'</label><select data-map="'+c+':'+n+'">'+opt('','Belum dipetakan',id)+config.events.map(z=>opt(z.id,z.title+' · '+z.date+' '+(z.start||'Tiada masa')+' ['+z.status+']',id)).join('')+'</select><small>'+when(e)+'</small></div>';}).join('')+'</div>';
 }else if(setupTab==='Rancangan Tahunan'){
  html+='<div class="card"><div class="row between"><h3>Rancangan Tahunan</h3><span class="badge">'+esc(year)+'</span></div><div class="field"><label>Unit</label><select id="planUnit">'+opt('','Pilih unit',planUnit)+unitOptions(x.units.map(u=>({...u,name:config.catalog.find(j=>j.id===u.id)?.name||u.id})),planUnit)+'</select></div>';
  if(planUnit&&selectedPlan()){
   const complete=Array.from({length:12},(_,i)=>{try{normalPlan(planDraft(i+1));return 1;}catch(_){return 0;}}).reduce((a,b)=>a+b,0);
   html+='<div class="row annual-tools"><b>'+complete+' / 12 lengkap</b><label class="import-file secondary">Import JSON<input type="file" id="planImport" accept=".json,application/json"></label>'+action('exportPlan','Eksport JSON','secondary')+action('annualPrint','Cetak','secondary')+'</div></div><div class="plan-layout"><div class="card plan-list">'+Array.from({length:12},(_,i)=>{const n=i+1,v=planDraft(n);return '<button class="plan-row '+(n===planN?'on':'')+'" data-act="planPick" data-value="'+n+'"><b>Perjumpaan '+i2(n)+'</b><small>'+esc(v.title||'Belum diisi')+'</small></button>';}).join('')+'</div>';
   const v=planDraft(planN),e=config.events.find(z=>z.id===x.map[selectedPlan().component]?.[planN]);
   html+='<div class="card plan-editor"><div class="row between"><h3>Perjumpaan '+i2(planN)+'</h3>'+action('clearPlan','Kosongkan','secondary')+'</div><small>'+when(e)+'</small><div class="field"><label>Tajuk</label><input data-pfield="title" maxlength="300" value="'+esc(v.title)+'"></div>'+P_FIELDS.map(([k,l])=>'<div class="field"><label>'+l+'</label><textarea data-pfield="'+k+'" rows="4" placeholder="Satu isi satu baris">'+esc(v[k].join('\n'))+'</textarea></div>').join('')+'<div class="field"><label>Catatan</label><textarea data-pfield="notes" maxlength="500">'+esc(v.notes)+'</textarea></div></div></div>';
  }else html+='</div>';
 }else if(setupTab==='Pratonton Peranan'&&boot.actor.admin&&!sim123Mode&&!parent.FiSimulation123&&!previewActive()){
   return html+'<div class="card"><h3>Pratonton Peranan</h3><p class="section">Data contoh sahaja. Akses sebenar tidak berubah dan semua simpanan disekat.</p><div class="preview-grid">'+Object.entries(PREVIEW_LABEL).map(([k,l])=>action('previewRole',l,'secondary','data-value="'+k+'"')).join('')+'</div></div>';
 }else {return html+'<div class="card"><h3>Agihan keahlian</h3>'+C.map(c=>'<div class="line row between"><span>'+L[c]+'</span><b>'+esc(config.coverage?.[c]?.assigned??0)+' / '+esc(config.coverage?.[c]?.total??0)+'</b></div>').join('')+'<p>Keahlian diuruskan oleh SU KO, Naib SU KO dan Admin melalui Kokurikulum → Pengurusan Kokurikulum Murid. Paparan ini untuk semakan sahaja.</p></div>';}

 return html+'<div class="footer-actions">'+action('saveConfig','Simpan konfigurasi')+'</div>';}
function printPaper(d,r){let e=d.snapshot.event;const long=SECTIONS.reduce((n,[k])=>n+(r[k]||[]).join(' ').length,0)>2200||r.strength.join(' ').length>600||r.improve.join(' ').length>600;const p=(label,x)=>'<div><small>'+label+'</small><b>'+esc(x?.by||'—')+'</b><br><small>'+stamp(x?.at)+'</small></div>';
 return '<article class="print-paper'+(long?' print-long':'')+'"><header class="print-head"><img src="../../assets/branding/logo-sekolah.png" alt="Logo sekolah"><div><b>SK SEGAMBUT MAKMUR</b><h1>LAPORAN PERJUMPAAN KOKURIKULUM</h1></div><div class="print-count">Perjumpaan<strong>'+i2(d.n)+'</strong> / 12</div></header>'+((previewActive()||sim123Mode)?'<div class="print-draft">MOD UJIAN — BUKAN RASMI</div>':d.status!=='APPROVED'?'<div class="print-draft">BELUM DISAHKAN — '+esc(S[d.status])+'</div>':'')+'<div class="print-info">'+[['Unit',d.snapshot.unitName],['Komponen',L[d.snapshot.component]],['Tarikh / masa',e?dateOnly(e)+' '+clockText(e.start)+'–'+clockText(e.end):'—'],['Lokasi',e?.location],['Aktiviti',r.actual||d.snapshot.plan]].map(x=>'<div><small>'+x[0]+'</small><b>'+esc(x[1])+'</b></div>').join('')+'</div>'+statHtml(d.stats)+SECTIONS.slice(0,2).map(([k,l])=>'<section class="print-section"><h3>'+l.toUpperCase()+'</h3><ol>'+(r[k]||[]).filter(x=>x.trim()).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol></section>').join('')+'<div class="two">'+SECTIONS.slice(2).filter(([k])=>k!=='materials'||r[k]?.some(v=>v.trim())).map(([k,l])=>'<section class="print-section"><h3>'+l.toUpperCase()+'</h3><ol>'+(r[k]||[]).filter(x=>x.trim()).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol></section>').join('')+'</div>'+(r.notes?'<section class="print-section"><h3>CATATAN</h3><p class="annual-body">'+esc(r.notes)+'</p></section>':'')+'<section class="print-section"><h3>DOKUMENTASI BERGAMBAR</h3><div class="print-photos">'+r.photos.map((x,i)=>'<figure>'+(x?.data?'<img src="'+esc(x.data)+'" alt="Gambar '+(i+1)+'">':'<div class="print-placeholder"></div>')+'<figcaption>'+esc(x?.caption||'')+'</figcaption></figure>').join('')+'</div></section><div class="print-approval">'+p('Disediakan oleh',d.submittedBy)+p('Disemak oleh',d.reviewedBy)+p('Disahkan oleh',d.approvedBy)+'</div><footer class="print-footer"><img src="../../assets/branding/logo-slogan.jpg" alt="Logo slogan rasmi"><small>Smart e-KOKU | SeMAKMUR I-System</small></footer></article>';}
function printView(){return '<div class="no-print toolbar between">'+action('back','‹ Kembali','secondary')+action('print','Cetak / Save as PDF')+'</div>'+printPaper(detail,recordEdit);}
function clearDirectory(reset=false){dirData=null;dirMobile=false;if(reset)dirOpen=new Set();}
function directoryUnits(){return mainUI()?deskTab==='Direktori'?(desktop()||!personalMode()?scopeUnits():[ownPicker()].filter(Boolean)):[]:page==='unit'&&tab==='Direktori'&&unit?[getUnit(unit.id)].filter(Boolean):[];}
function directoryMatch(id,n,revision){const u=directoryUnits().find(x=>x.id===id),m=u?.meetings.find(x=>x.n===n&&x.status==='APPROVED');return m&&(revision===undefined||m.revision===revision)?{u,m}:null;}
function directoryView(units){
 const tree=C.map(c=>{
  const list=units.filter(u=>u.component===c).sort((a,b)=>a.name.localeCompare(b.name));if(!list.length)return '';
  const key='c:'+c,open=dirOpen.has(key);
  return '<div class="dir-category">'+action('dirToggle', (open?'▾ ':'▸ ')+L[c],'dir-folder dir-component','data-key="'+key+'" aria-expanded="'+open+'"')+(open?list.map(u=>{
   const k='u:'+u.id,on=dirOpen.has(k),ms=u.meetings.filter(m=>m.status==='APPROVED').sort((a,b)=>b.n-a.n);
   return '<div class="dir-unit">'+action('dirToggle',(on?'▾ ':'▸ ')+u.name+' ('+ms.length+')','dir-folder','data-key="'+esc(k)+'" aria-expanded="'+on+'"')+(on?(ms.length?ms.map(m=>'<button class="dir-file'+(dirData?.id===u.id&&dirData.n===m.n?' on':'')+'" data-act="dirSelect" data-unit="'+esc(u.id)+'" data-value="'+m.n+'"><span>Perjumpaan '+i2(m.n)+'</span><small>'+dateOnly(m.snapshot.event)+'</small>'+badge(m.status)+'</button>').join(''):empty('Belum ada laporan disahkan.')):'')+'</div>';
  }).join(''):'')+'</div>';
 }).join('');
 const valid=dirData&&units.some(u=>u.id===dirData.id&&u.meetings.some(m=>m.n===dirData.n&&m.status==='APPROVED'&&m.revision===dirData.d.revision));
 if(!valid)dirData=null;
 const preview=dirData?'<div class="no-print row between dir-preview-toolbar">'+(!desktop()?action('dirBack','‹ Direktori','secondary'):'<b>Pratonton laporan</b>')+action('dirPrint','Cetak / Save as PDF','secondary')+(boot.actor.gpk&&dirData.d.canReopen?action('dirReopen','Buka semula laporan','secondary'):'')+'</div>'+printPaper(dirData.d,dirData.r):empty('Pilih laporan yang telah disahkan.');
 return '<div class="directory-layout koku-dir'+(!desktop()&&dirMobile&&dirData?' dir-mobile-preview':'')+'"><aside class="card directory-tree no-print"><h3>Direktori Laporan</h3><div class="dir-list">'+(tree||empty('Tiada unit dalam skop ini.'))+'</div></aside><section class="directory-preview">'+preview+'</section></div>';
}
function reportFrom(d){
 const r=d.report||null,p=d.snapshot.planDetail||{},from={objective:p.objectives,activity:p.activities,materials:p.materials};
 return {actual:r?r.actual||'':p.title||d.snapshot.plan||'',notes:r?r.notes||'':p.notes||'',...Object.fromEntries(SECTIONS.map(([k])=>[k,r?(r[k]?.length?r[k].slice():['']):(from[k]?.length?from[k].slice():[''])])),photos:Array.from({length:4},(_,i)=>r?.photos?.[i]?{...r.photos[i],data:d.images?.[i]||''}:null)};
}
async function selectDirectory(id,n,force=false){
 const match=directoryMatch(id,n);if(!match)throw Error('Laporan tidak tersedia dalam direktori ini.');
 if(!force&&dirData?.id===id&&dirData.n===n&&dirData.d.revision===match.m.revision){dirMobile=!desktop();render();return;}
 clearDirectory();render();const d=await api('kokuDetail',{unit:id,n,images:true});
 if(!directoryMatch(id,n))throw Error('Skop direktori berubah.');
 syncMeeting(match.u,d);
 if(d.status!=='APPROVED'||!d.report||!d.attendance){render();throw Error('Laporan tidak lagi dalam status Disahkan.');}
 dirData={id,n,d,r:reportFrom(d)};dirOpen.add('c:'+match.u.component);dirOpen.add('u:'+id);dirMobile=!desktop();render();
}
function render(){
 document.body?.classList.toggle('preview-active',previewActive());
 if(!allowed||!boot){root.innerHTML='<div class="empty">Akses e-KOKU belum tersedia. '+(allowed?action('refresh','Cuba semula','secondary'):'')+'</div>';return;}
 const printing=['print','annualPrint'].includes(page),m=mainUI();
 let html=page==='home'?(m?dashHome():home()):page==='unit'?(m&&detail?detailView():unitView()):page==='attendance'?attendanceView():page==='report'?reportView():page==='print'?printView():page==='annualPrint'?annualPrint():page==='monitor'?monitoring():page==='component'?monitoring(true):page==='setup'?setupView():'';
 if(m&&!printing){
  if(page==='unit'&&detail)html='<div class="row koku-detail-back">'+action('back','‹ Kembali','secondary')+'</div>'+html;
  root.innerHTML='<div data-fi-layout-root="workspace" class="shell '+(desktop()?'desk-workspace':'pwa-workspace main-workspace')+'">'+previewBar()+dashHeader()+html+'</div>';
 }else root.innerHTML='<div '+(printing?'':'data-fi-layout-root="workspace" ')+'class="shell '+(desktop()?'desk-workspace':'pwa-workspace')+'">'+previewBar()+((['print','annualPrint'].includes(page)||page==='home'&&!desktop())?'':bar())+(!m&&['attendance','report'].includes(page)?tabs(['Ringkasan','Isi Laporan','Direktori'],'Isi Laporan'):'')+html+(page==='home'&&!desktop()?'<div class="row no-print home-refresh">'+action('refresh','↻ Muat semula','secondary')+'</div>':'')+'</div>';
}
async function loadBoot(){
 const fresh=await api('kokuBoot');if(fresh.operationalVersion!=='BB0111-R3')throw Error('Backend BB0111 R3 belum aktif. Pasang backend dahulu.');
 boot=fresh;clockAnchor={server:Date.parse(boot.now.date+'T'+boot.now.time+':00+08:00'),local:Date.now()};monitorDue=Date.now()+180000;
 if(!mainTabs().includes(deskTab)){deskTab='Ringkasan';page='home';config=roster=detail=unit=recordEdit=att=null;dirty=false;}
 if(deskFillUnit&&!ownUnits().some(u=>u.id===deskFillUnit))deskFillUnit='';
 if(unit&&!getUnit(unit.id)){unit=detail=recordEdit=att=null;page='home';tab=deskTab='Ringkasan';dirty=false;}
 else if(unit){unit=getUnit(unit.id);if(!mainUI()&&!ownUnit(unit)){unit=detail=recordEdit=att=null;page='home';tab=deskTab='Ringkasan';dirty=false;}}
 if(dirData&&!directoryMatch(dirData.id,dirData.n,dirData.d.revision))clearDirectory();
 render();
}
// Estimate display clock from authenticated server time. No permission rests on this estimate.
function tickClock(){
 if(!boot||!clockAnchor||!Number.isFinite(clockAnchor.server)||previewActive()||dirty||busy)return;
 const local=new Date(clockAnchor.server+Math.max(0,Date.now()-clockAnchor.local)+8*3600000).toISOString();
 const now={date:local.slice(0,10),time:local.slice(11,16)},old=boot.now;let changed=now.date!==old.date;
 const nextBefore=boot.units.map(u=>next(u)?.n);boot.now=now;
 if(boot.units.some((u,i)=>next(u)?.n!==nextBefore[i]))changed=true;
 for(const u of boot.units)for(const m of u.meetings){const e=m.snapshot.event;if(m.status==='UPCOMING'&&e&&(e.date<now.date||e.date===now.date&&e.start<=now.time)){m.status='NO_ATTENDANCE';changed=true;}}
 if(changed&&(page==='home'||page==='unit'&&tab==='Ringkasan'||page==='component'||page==='monitor'))render();
}
function syncUnit(u){const i=boot.units.findIndex(x=>x.id===u.id);if(i>=0)boot.units[i]=u;return u;}
async function openUnit(id,force=false){
 if(!ownUnits().some(u=>u.id===id))throw Error('Unit penasihat tidak tersedia.');
 if(page==='home'||page==='component'||page==='monitor'){originPage=page;originTab=tab;}
 const fresh=(!force&&getUnit(id))||await api('kokuUnit',{unit:id});if(!ownUnit(fresh))throw Error('Pelantikan unit tidak tersedia dalam sesi ini.');
 unit=syncUnit(fresh);page='unit';tab='Ringkasan';detail=recordEdit=att=null;detailHasImages=false;clearDirectory();render();
}
function syncMeeting(u,d){
 const {n,snapshot:full,status,revision,attendance,stats,updated}=d;const {planDetail,...snapshot}=full;
 u.meetings=u.meetings.map(m=>m.n===n?{n,snapshot,status,revision,attendance,stats,updated}:m);syncUnit(u);
}
async function openMeeting(id,n,images=false){
 const selected=getUnit(id);if(!selected)throw Error('Unit tidak tersedia dalam skop.');
 if(selected.ownPlanned&&!selected.adviser&&deskTab!=='Tindakan & Makluman')throw Error('Pelantikan belum berkuat kuasa: '+selected.ownEffective);
 const fresh=await api('kokuDetail',{unit:id,n,images});
 if(['home','component','monitor'].includes(page)){originPage=page;originTab=tab;}
 unit=selected;detail=fresh;reviewReason='';detailHasImages=images;recordEdit=att=null;restrictDetail();
 if(mainUI()&&page==='home'){deskReturnTab=deskTab;if(canFill()&&unit.adviser&&['Ringkasan','Isi Laporan'].includes(deskTab)){deskTab='Isi Laporan';deskFillUnit=id;}}
 syncMeeting(unit,detail);page='unit';tab='Isi Laporan';render();
}
async function enterMeeting(id,n,mode='auto'){
 const u=getUnit(id),m=u?.meetings.find(x=>x.n===n);if(!m)throw Error('Perjumpaan tidak tersedia.');
 const direct=mode==='report'||mode==='auto'&&(desktop()||deskTab==='Tindakan & Makluman')&&m.attendance&&(['DRAFT','RETURNED','REVIEW','APPROVAL','APPROVED'].includes(m.status));
 await openMeeting(id,n,direct);
 if(mode==='attendance'||mode==='auto'&&desktop()&&!detail.attendance&&detail.canEdit){if(detail.canEdit||detail.attendance){att=detail.roster.map(x=>({...x}));page='attendance';render();}return;}
 if((mode==='report'||mode==='auto'&&(desktop()||deskTab==='Tindakan & Makluman'))&&detail.attendance&&(detail.report||detail.canEdit))await loadReport();
}
async function loadReport(){
 if(!detail?.attendance)throw Error('Lengkapkan kehadiran dahulu.');
 if(!detail.canEdit&&!detail.report)throw Error('Laporan belum tersedia atau akses sunting tidak dibenarkan.');
 if(detail.report&&!detailHasImages){const fresh=await api('kokuDetail',{unit:unit.id,n:detail.n,images:true});detail=fresh;detailHasImages=true;restrictDetail();syncMeeting(unit,detail);}
 if(!detail.attendance||!detail.canEdit&&!detail.report)throw Error('Laporan atau autoriti telah berubah.');
 recordEdit=reportFrom(detail);page='report';dirty=false;render();
}
async function refresh(){
 if(dirty&&!(await pop('Pindaan belum disimpan. Muat semula akan membuang pindaan.','Perhatian',true)))return;dirty=false;
 if(dirData&&directoryMatch(dirData.id,dirData.n)){const {id,n}=dirData;await selectDirectory(id,n,true);return;}
 if(page==='setup'){config=await api('kokuConfig');roster=null;render();return;}
 if(['attendance','report','print'].includes(page)){const mode=page==='attendance'?'attendance':'report';await enterMeeting(unit.id,detail.n,mode);return;}
 if(page==='unit'&&mainUI()&&detail){await enterMeeting(unit.id,detail.n);return;}
 if(page==='unit'){const t=tab,n=detail?.n;await openUnit(unit.id,true);tab=t;if(n&&t==='Isi Laporan')await openMeeting(unit.id,n);render();return;}
 await loadBoot();
}
async function back(){
 if(page==='annualPrint'){page='setup';render();return;}
 if(!desktop()&&dirMobile&&dirData&&directoryMatch(dirData.id,dirData.n)){dirMobile=false;render();return;}
 if(dirty&&!(await pop('Pindaan belum disimpan. Keluar tanpa menyimpan?','Perhatian',true)))return;
 dirty=false;if(page==='print')page='report';
 else if(mainUI()&&['unit','setup','attendance','report'].includes(page)){deskTab=page==='setup'?'Ringkasan':deskReturnTab;page='home';detail=unit=recordEdit=att=config=roster=null;}
 else if(['attendance','report'].includes(page)){page='unit';tab='Isi Laporan';recordEdit=att=null;}
 else if(page==='unit'&&tab!=='Ringkasan'){tab='Ringkasan';detail=recordEdit=att=null;}
 else if(page==='unit'){page=originPage;tab=originTab;detail=unit=recordEdit=att=null;}
 else{page='home';tab='Ringkasan';detail=unit=recordEdit=att=null;}
 clearDirectory();render();
}
window.FiKokuWorkspace={back(){if(!desktop()&&dirMobile&&dirData&&directoryMatch(dirData.id,dirData.n)){if(!busy)void work(back);return true;}if(page==='home'){if(mainUI()&&deskTab!=='Ringkasan'){if(!busy)void work(()=>goMain('Ringkasan'));return true;}return false;}if(!busy)void work(back);return true;},async canLeave(){if(busy)return false;const gen=epoch;if(!dirty)return true;return await pop('Pindaan belum disimpan. Keluar tanpa menyimpan?','Perhatian',true)&&allowed&&epoch===gen;}};
async function afterSave(){
 dirty=false;const id=unit.id,n=detail.n,was=page;
 if(was==='report'&&deskTab==='Tindakan & Makluman'){await openMeeting(id,n);page='home';unit=detail=recordEdit=att=null;render();return;}
 await openMeeting(id,n);
 if(desktop()&&was==='attendance'&&detail.attendance&&detail.canEdit)await loadReport();
 if(desktop()&&was==='report'&&detail.attendance&&detail.canEdit)await loadReport();
}
async function imageFile(file){if(!file||!file.type.startsWith('image/')||file.size>15*1024*1024)throw Error('Pilih gambar maksimum 15 MB.');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const can=document.createElement('canvas');let scale=Math.min(1,1100/Math.max(img.width,img.height));for(let i=0;i<5;i++){can.width=Math.max(1,Math.round(img.width*scale));can.height=Math.max(1,Math.round(img.height*scale));const ctx=can.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,can.width,can.height);ctx.drawImage(img,0,0,can.width,can.height);for(let q=.82;q>=.45;q-=.12){const v=can.toDataURL('image/jpeg',q);if(v.length<=220000)return v;}scale*=.73;}throw Error('Gambar terlalu besar untuk dimampatkan.');}finally{URL.revokeObjectURL(url);}}
root.addEventListener('input',e=>{const d=e.target.dataset;if(e.target.id==='reason'&&page==='report'&&(detail?.canReview||detail?.canApprove||detail?.canReopen)){reviewReason=e.target.value;dirty=true;}if(d.field&&recordEdit&&detail?.canEdit&&page==='report'){recordEdit[d.field]=e.target.value;dirty=true;}if(d.list&&recordEdit&&detail?.canEdit&&page==='report'){recordEdit[d.list][+d.index]=e.target.value;dirty=true;}if(d.caption!==undefined&&recordEdit&&detail?.canEdit&&page==='report'){let p=recordEdit.photos[+d.caption];if(p)p.caption=e.target.value;dirty=true;}if(d.pfield&&config&&planUnit){const v={...planDraft(planN)};v[d.pfield]=['title','notes'].includes(d.pfield)?e.target.value:e.target.value.split(/\r?\n/);putPlan(planN,v);}});
root.addEventListener('change',e=>{let el=e.target,d=el.dataset;if(el.id==='year'){const y=el.value;void work(async()=>{if(dirty&&!(await pop('Pindaan belum disimpan. Tukar sesi?','Perhatian',true))){render();return;}year=y;clearDirectory(true);detailHasImages=false;boot=null;unit=detail=recordEdit=att=config=roster=null;dirty=false;deskTab='Ringkasan';deskComp=deskMeeting=deskStatus='ALL';deskFillUnit=planUnit='';planN=1;page='home';render();await loadBoot();});}else if(el.id==='personalUnit'){if(ownUnits().some(u=>u.id===el.value)){deskFillUnit=el.value;clearDirectory();render();}}else if(['deskComp','deskMeeting','deskStatus','deskFillUnit'].includes(el.id)){clearDirectory();if(el.id==='deskComp')deskComp=el.value;else if(el.id==='deskMeeting')deskMeeting=el.value;else if(el.id==='deskStatus')deskStatus=el.value;else deskFillUnit=el.value;render();}else if(el.id==='deskFillMeeting'&&el.value)void work(()=>enterMeeting(deskFillUnit,+el.value));else if(el.id==='pickMeeting'&&el.value)void work(()=>enterMeeting(unit.id,+el.value));else if(el.id==='planUnit'){planUnit=el.value;planN=1;render();}else if(el.id==='planImport'){const file=el.files?.[0];if(file)void work(async()=>{if(file.size>250000)throw Error('JSON terlalu besar.');const u=selectedPlan();if(!u)throw Error('Pilih unit dahulu.');const gen=epoch,raw=await file.text();assertSession(gen);const parsed=parseAnnual(raw,u,year);if(!(await pop('Gantikan draf 12 perjumpaan unit '+u.name+'? Simpan konfigurasi untuk mengaktifkan.','Import JSON',true)))return;assertSession(gen);config.config.plans[planUnit]=parsed.plans;(config.config.planDetails||={})[planUnit]=parsed.details;dirty=true;planN=1;render();});}else if(el.id==='rosterComp'||el.id==='rosterClass'){const key=el.id,val=el.value;void work(async()=>{if(dirty&&!(await pop('Buang pindaan keahlian belum disimpan?','Perhatian',true))){render();return;}if(key==='rosterComp')rosterComp=val;else rosterClass=val;dirty=false;roster=null;render();});}else if(d.photo!==undefined){if(page!=='report'||!detail?.canEdit)return;const i=+d.photo;if(el.files[0])void work(async()=>{const gen=epoch,data=await imageFile(el.files[0]);assertSession(gen);recordEdit.photos[i]={data,caption:recordEdit.photos[i]?.caption||''};dirty=true;render();});}else if(d.coord){config.config.coordinators[d.coord]=el.value;dirty=true;}else if(d.unitConfig){let x=config.config;x.units=x.units.filter(u=>u.id!==d.unitConfig);if(el.value)x.units.push({id:d.unitConfig,component:el.value});else{delete x.plans?.[d.unitConfig];delete x.planDetails?.[d.unitConfig];}dirty=true;render();}else if(d.map){let [c,n]=d.map.split(':');config.config.map[c][n]=el.value;dirty=true;render();}else if(d.member!==undefined){roster.pupils[+d.member].unit=el.value;dirty=true;}});
root.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(!b||b.disabled||busy)return;let d=b.dataset,a=d.act,v=d.value;
 if(a==='attH'||a==='attTH'){att[+v].status=a==='attH'?'H':'TH';dirty=true;render();return;}if(a==='all'){att.forEach(x=>x.status='H');dirty=true;render();return;}if(a==='addLine'||a==='removeLine'){if(page!=='report'||!detail?.canEdit||!recordEdit||!SECTIONS.some(([k])=>k===d.key))return;const list=recordEdit[d.key]||=[];if(a==='addLine'){if(list.length>=12)return;list.push('');}else{if(!Number.isInteger(+v)||+v<0||+v>=list.length)return;list.splice(+v,1);}dirty=true;render();if(a==='addLine')root.querySelector?.('[data-list="'+d.key+'"][data-index="'+(list.length-1)+'"]')?.focus();return;}if(a==='removePhoto'){if(page!=='report'||!detail?.canEdit||!recordEdit)return;recordEdit.photos[+v]=null;dirty=true;render();return;}
 if(a==='dirToggle'){if(dirOpen.has(d.key))dirOpen.delete(d.key);else dirOpen.add(d.key);render();return;}if(a==='dirBack'){dirMobile=false;render();return;}if(a==='dirPrint'){if(dirData&&directoryMatch(dirData.id,dirData.n,dirData.d.revision))window.print();return;}if(a==='planPick'){planN=+v;render();return;}if(a==='mainTab'){void work(()=>goMain(v));return;}if(a==='listMode'){deskListMode=v;render();return;}if(a==='metric'){if(!oversight())return;clearDirectory();deskTab='Tindakan & Makluman';deskStatus=v;render();return;}if(a==='print'){window.print();return;}if(a==='tab'){if(page==='setup'){if(dirty&&((setupTab==='Keahlian')!==(v==='Keahlian'))){void work(async()=>{if(await pop('Buang pindaan yang belum disimpan?','Perhatian',true)){config=await api('kokuConfig');roster=null;dirty=false;setupTab=v;render();}});}else{setupTab=v;render();}}else{void work(async()=>{if(dirty&&!(await pop('Buang pindaan yang belum disimpan?','Perhatian',true)))return;dirty=false;detail=recordEdit=att=null;clearDirectory();page='unit';tab=v;render();});}return;}
 if(a==='suggest'){for(const c of C)for(const [n,id] of Object.entries(config.suggestions[c]||{}))if(!config.config.map[c][n]&&!Object.values(config.config.map[c]).includes(id))config.config.map[c][n]=id;dirty=true;render();return;}
 void work(async()=>{switch(a){
 case'refresh':await refresh();break;case'back':await back();break;
 case'unit':await openUnit(v);break;case'meeting':await enterMeeting(d.unit,+v);break;
 case'dirSelect':await selectDirectory(d.unit,+v);break;
 case'dirReopen':if(dirData&&directoryMatch(dirData.id,dirData.n,dirData.d.revision)&&boot.actor.gpk&&dirData.d.canReopen){const {id,n}=dirData;clearDirectory();await enterMeeting(id,n,'report');}break;
 case'meetingAtt':await enterMeeting(d.unit,+v,'attendance');break;
 case'meetingReport':await enterMeeting(d.unit,+v,'report');break;
 case'previewRole':await switchPreview(v);break;
 case'exportPlan':downloadPlan();break;
 case'annualPrint':page='annualPrint';render();break;
 case'clearPlan':if(await pop('Kosongkan draf perjumpaan ini?','Perhatian',true)){dropPlan(planN);render();}break;
 case'component':comp=v;page='component';tab='Ringkasan';render();break;case'monitor':page='monitor';tab='Ringkasan';render();break;
 case'setup':config=await api('kokuConfig');page='setup';setupTab='Unit';dirty=false;render();break;
 case'attendance':if(!detail.canEdit&&!detail.attendance)break;if(dirty&&!(await pop('Buang pindaan laporan belum disimpan?','Perhatian',true)))break;dirty=false;att=detail.roster.map(x=>({...x}));page='attendance';render();break;
 case'report':await loadReport();break;case'preview':page='print';render();break;
 case'saveAtt':await api('kokuAttendance',{unit:unit.id,n:detail.n,revision:detail.revision,requestId:req(),attendance:att.map(x=>({id:x.id,status:x.status}))});await afterSave();break;
 case'draft':case'submit':{const submit=a==='submit';if(!detail?.canEdit||!detail.attendance)throw Error('Laporan dikunci atau kehadiran belum lengkap.');if(submit)validateReportForSubmit(recordEdit,detail);if(submit&&!(await pop('Hantar untuk semakan penyelaras?','Pengesahan',true)))return;const report={...recordEdit,photos:recordEdit.photos.map(p=>p?(p.id?{id:p.id,caption:p.caption}:{data:p.data,caption:p.caption}):null)};await api('kokuReport',{unit:unit.id,n:detail.n,revision:detail.revision,requestId:req(),report,submit});await afterSave();break;}
 case'reopen':case'return':case'accept':{const reason=$('reason')?.value||'';if(!(await pop(a==='reopen'?'Buka semula laporan rasmi? Rekod sejarah dikekalkan.':a==='return'?'Kembalikan laporan kepada guru?':'Sahkan tindakan ini?','Pengesahan',true)))return;await api('kokuReview',{unit:unit.id,n:detail.n,revision:detail.revision,requestId:req(),decision:a==='reopen'?'reopen':a==='return'?'return':'accept',reason});await afterSave();break;}
 case'saveConfig':for(const rows of Object.values(config.config.planDetails||{}))for(const n of Object.keys(rows))rows[n]=normalPlan(rows[n]);await api('kokuConfigSave',{revision:config.config.revision,requestId:req(),config:{units:config.config.units,coordinators:config.config.coordinators,map:config.config.map,plans:config.config.plans,planDetails:config.config.planDetails||{}}});config=await api('kokuConfig');dirty=false;await loadBoot();await pop('Konfigurasi berjaya disimpan.','Makluman');break;
 case'loadRoster':if(dirty&&!(await pop('Buang pindaan yang belum disimpan?','Perhatian',true)))return;if(dirty)config=await api('kokuConfig');roster=await api('kokuRoster',{component:rosterComp,classId:rosterClass});dirty=false;render();break;
 case'saveRoster':await api('kokuRosterSave',{component:rosterComp,classId:rosterClass,revision:roster.revision,requestId:req(),entries:roster.pupils.map(p=>({id:p.id,unit:p.unit}))});roster=await api('kokuRoster',{component:rosterComp,classId:rosterClass});config=await api('kokuConfig');dirty=false;render();break;
 }});
});
function purge(){clearDirectory(true);detailHasImages=false;epoch++;workToken++;busy=false;root.classList.remove('loading');allowed=false;sessionUid='';clockAnchor=null;preview?.stop();clearInterval(timer);timer=null;window.FiDialogCore?.cancel?.();if($('kokuDialog').open){$('kokuDialog').close();dialogResolve?.(false);dialogResolve=null;}boot=unit=detail=recordEdit=att=config=roster=null;dirty=false;page='home';deskTab='Ringkasan';deskComp=deskMeeting=deskStatus='ALL';deskListMode='Unit';deskFillUnit='';render();}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_KOKU_ACCESS')return;
 const uid=parent.FiAuthenticatedUser?.uid;
 if(!e.data.allowed||!uid){purge();return;}
 if(allowed&&sessionUid===uid)return;
 if(allowed)purge();sessionUid=uid;allowed=true;initPreview();
 void work(loadBoot);monitorDue=Date.now()+180000;
 // No reads on focus / visibilitychange. Monitor only polls on a bounded active workspace.
 timer=setInterval(()=>{if(allowed&&sessionUid!==parent.FiAuthenticatedUser?.uid){purge();return;}
  if(!allowed||previewActive()||document.hidden||busy||dirty)return;tickClock();if(Date.now()<monitorDue)return;
  if(['monitor','component'].includes(page)||(page==='home'&&mainUI()&&oversight())){monitorDue=Date.now()+180000;void work(loadBoot);}
 },15000);
});
if(parent!==window){parent.postMessage({type:'SEMAKMUR_KOKU_REQUEST'},location.origin);}else root.innerHTML='<div class="empty">Buka Smart e-KOKU melalui Dashboard Guru.</div>';
})();
