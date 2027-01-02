/* BB0106-R1 — current-day scoped attendance through verified server API.
 * Authoritative attendance record and audit retained; no direct client mutation. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import { getFirestore, doc, onSnapshot as nativeSnapshot, getDoc, getDocFromServer } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';
const h05Scope=window.parent!==window&&parent.FiH05ListenerScope?parent.FiH05ListenerScope(nativeSnapshot,window):null;
const onSnapshot=h05Scope?h05Scope.listen:nativeSnapshot;
const h05Active=()=>!h05Scope||h05Scope.active();
const $ = id => document.getElementById(id);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const str = s => String(s??'').trim();
const sim123Page=new URLSearchParams(location.search).get('sim123')==='1';
const sim123Context=()=>sim123Page?window.parent.FiSimulation123?.context():null;
const dateMY = () => {
 if(sim123Page)return sim123Context()?.date||'';
 if(window.parent!==window&&window.parent.FiIntelligentCore?.clock)return window.parent.FiIntelligentCore.clock.date(Date.now());
  const p = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const x = Object.fromEntries(p.filter(z=>z.type!=='literal').map(z=>[z.type,z.value]));
  return `${x.year}-${x.month}-${x.day}`;
};
async function p06r41Confirm(text){const ep=attEpoch,seq=loadSeq,owner=user?.uid,date=dateValue();const ok=await window.FiDialogCore?.confirm(text,{title:'Sahkan tindakan'});return ok===true&&ep===attEpoch&&seq===loadSeq&&owner===user?.uid&&date===dateValue()&&!saving&&h05Active();}
// UI clock is advisory only; backend is authoritative. Simulation is isolated.
let p06r41Clock=null;
function p06r41Now(){return p06r41Clock?.epoch===attEpoch?new Date(p06r41Clock.ms+Math.max(0,performance.now()-p06r41Clock.at)):new Date();}
function p06r41Countdown(now){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);const v=Object.fromEntries(parts.map(x=>[x.type,x.value]));const left=Math.max(0,25200-(Number(v.hour)*3600+Number(v.minute)*60+Number(v.second)));return [Math.floor(left/3600),Math.floor(left%3600/60),left%60].map(x=>String(x).padStart(2,'0')).join(':');}
function p06r41Locked(){if(sim123Page||dateValue()!==dateMY())return false;const now=p06r41Now();return window.parent!==window&&window.parent.FiIntelligentCore?.clock?window.parent.FiIntelligentCore.clock.beforeSeven(now.getTime()):new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',hourCycle:'h23'}).format(now)<'07';}
// SICA time gate runs BEFORE any attendance query. Historical Admin is separate.
function sicaGate(){return !sim123Page&&p06r41Locked();}
function sicaGatePaint(){const closed=sicaGate(),el=$('sica-time-gate');if(el){const changed=el.hidden===closed;el.hidden=!closed;document.body.classList.toggle('sica-time-gated',closed);if(closed){const c=$('sica-countdown');if(c)c.textContent=p06r41Countdown(p06r41Now());loading(false);if(changed&&h05Active())notifyParent('semakmur-fi-attendance-ready');}}return closed;}
function sicaGateClose(){++loadSeq;++r42IndexGeneration;h05IndexTask=false;r42AttemptKey='';p06r4EvidenceClear();p06r4NoticeClear();p06r3ResetAdmin();r43ClearCache();closeListeners();fastClear();index=null;selected=null;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();cache.clear();$('fi-semakan-content').textContent='';mobileStudents(false);drawClasses();render();}
function sicaEmbedded(){return window.parent!==window&&typeof window.parent.FiDashboard?.identityRead==='function';}
let sicaScopeVersion=null;
function sicaInstallIdentity(ctx){
 if(!ctx||ctx.uid!==user?.uid||ctx.email!==user?.email||ctx.until<=Date.now())return false;
 if(sicaScopeVersion!==null&&sicaScopeVersion!==ctx.scopeVersion&&teacher){r43Invalidate();return false;}sicaScopeVersion=ctx.scopeVersion;
 const convert=x=>({...x,securityCheckedAt:{toMillis:()=>x.checkedAt},securityValidUntil:{toMillis:()=>x.validUntil}});
 teacher=convert(ctx.profile);r42Role=convert(ctx.role);p06r2Admin=p06r3Local()&&r42Role.roles.some(x=>['ADMIN_SISTEM','GPK','GB'].includes(x));p06r4RoleGpk=p06r3Local()&&r42Role.roles.includes('GPK');return true;
}
async function sicaIdentity(){return r43RefreshIdentity();}
function sicaIdentityCurrent(){if(!sicaEmbedded())return !!teacher&&r43IdentityUntil()>Date.now();return sicaInstallIdentity(window.parent.FiDashboard.identityCurrent(user.uid,window));}
const dateValid = s => /^\d{4}-\d{2}-\d{2}$/.test(str(s));
let p06r2Admin=false,p06r2AdminSeq=0,p06r2AdminTimer=0;
// R4.3: navigation is not a new session. All snapshots are memory-only, absolute expiry, same auth/date.
const r43AdminCache=new Map(),r43ApiTasks=new Map(),r43NoticeAttempts=new Set();
let r43IdentityTask=null,r43ClassTask=null,r43Active=null,r43IndexUntil=0,r43ClassUntil=0,r43ScopeTimer=0,r43AdminUntil=0,r43AdminAt=0;
const r43Visible=()=>h05Active()&&!document.hidden;
function r43Session(){return !!user&&auth?.currentUser?.uid===user.uid&&auth.currentUser.emailVerified===true&&auth.currentUser.email===user.email;}
function r43IdentityUntil(){if(sim123Page)return Infinity;return Math.min(teacher?.securityValidUntil?.toMillis?.()||0,r42Role?.securityValidUntil?.toMillis?.()||0);}
function r43Key(id){return attEpoch+'|'+dateValue()+'|'+id;}
function r43Diag(op,source){attPerf(op,source,performance.now());}
function r43ClearCache(){r43IdentityTask=null;r43AdminCache.clear();r43NoticeAttempts.clear();r43ClassTask=null;r43IndexUntil=r43ClassUntil=r43AdminUntil=r43AdminAt=0;clearTimeout(r43ScopeTimer);r43ScopeTimer=0;}
function r43AdminEntry(id){const key=r43Key(id),e=r43AdminCache.get(key);if(!e)return null;if(!r43Session()||!p06r2Admin||e.until<=Date.now()||e.until>r43IdentityUntil()||!p06r3AdminList||p06r3AdminList.leaseUntil<=Date.now()){r43AdminCache.delete(key);return null;}return e;}
function r43ScopeValid(){return !!index&&(sim123Page||r43Session()&&r43IdentityUntil()>Date.now()&&(index.authority42?fastDeadline>performance.now():r43IndexUntil>Date.now()));}
function r43ClassValid(){return !!selected&&rosterReady&&recordReady&&(sim123Page||(r43Session()&&(p06r3Readonly?r43AdminUntil>Date.now()&&r43AdminUntil<=r43IdentityUntil():fastSelected?fastDeadline>performance.now():r43ClassUntil>Date.now()&&r43ScopeValid())));}
function r43ExpireScope(){if(sim123Page||saving)return;if(index&&!r43ScopeValid()){
 index=null;cache.clear();r43IndexUntil=0;if(!p06r3Readonly){r43KeepDraft();fastExpire();r42StopNotice();r124StopView();++loadSeq;selected=null;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();mobileStudents(false);render();}drawClasses();updateReviewAccess();message('Tempoh pengesahan kelas tamat. Tekan Muat Semula untuk mengesahkan akses.',true);
 }else if(selected&&!p06r3Readonly&&!fastSelected&&r43ClassUntil&&r43ClassUntil<=Date.now()){r43KeepDraft();++loadSeq;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();r43ClassUntil=0;p06r4NoticeClear();render();message('Tempoh semakan kelas tamat. Muat Semula sebelum mengisi.',true);}}
function r43KeepDraft(){if(!fastSelected&&dirty&&selected&&rosterReady&&recordReady&&roster?.revision){r4DraftClear();r4Draft={epoch:attEpoch,date:dateValue(),id:selected.docId,revision:roster.revision,version:record?.version||0,ids:[...absent],until:performance.now()+90000};r4DraftTimer=setTimeout(r4DraftClear,90000);}}
function r43ArmScope(){clearTimeout(r43ScopeTimer);const at=Math.min(...[r43IndexUntil,r43ClassUntil].filter(x=>x>Date.now()));if(Number.isFinite(at))r43ScopeTimer=setTimeout(()=>{r43ExpireScope();r43ArmScope();},Math.max(1,at-Date.now()));}
function r43StatusNotice(readOnly=false){if(sim123Page)return '';const past=dateValue()!==dateMY(),calendar=p06r3AdminList?.calendarState||index?.calendarState;
 if(calendar==='NON_SCHOOL')return '<div class="notice" role="status">Bukan Hari Persekolahan. Pengisian tidak diperlukan.</div>';
 if(calendar==='UNKNOWN')return '<div class="notice" role="status">Takwim belum dapat disahkan.</div>';
 if(!past&&p06r41Locked())return '<div class="notice" role="status"><strong>Pengisian Kehadiran Belum Dibuka</strong><p>Pengisian rasmi dibuka mulai 7.00 pagi (MYT). Baki masa: <span id="p06r41-countdown" aria-label="Baki masa">'+p06r41Countdown(p06r41Now())+'</span>. Makluman penjaga masih boleh diterima.</p></div>';
 if(readOnly)return '<div class="notice" role="status">'+(past?'Rekod sejarah · Bacaan sahaja':h05IndexTask?'Skop pengisian sedang disahkan.':'Akses Bacaan Sahaja · Pengisian tertakluk kepada pelantikan dan autoriti rasmi.')+'</div>';
 if(index?.writeEnabled===false)return '<div class="notice" role="status">Mod Bacaan Sahaja · Pengisian belum diaktifkan.</div>';
 if(!r43ClassValid()||fastSelected&&!r124LiveView)return '<div class="notice" role="status">Mengesahkan autoriti dan rekod semasa.</div>';
 return '<div class="notice" role="status">Pengisian Kehadiran Dibuka · Tertakluk kepada pengesahan rasmi.</div>';
}
let p06r41Declarations=null;
let p06r3AdminList=null,p06r3Readonly=false,p06r3Summary=null,p06r3SummaryTask=null,p06r3SummaryTimer=0;
const p06r3Local=()=>['https://alepp890.github.io','http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin); // L2: feature availability; H01 transport unchanged
const p06r3Past=()=>dateValue()!==dateMY();
function p06r3Min(){const d=new Date(dateMY()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-365);return d.toISOString().slice(0,10);}
function p06r3SummaryClear(){clearTimeout(p06r3SummaryTimer);p06r3Summary=null;p06r3SummaryTask=null;}
function p06r3ResetAdmin(){p06r2AdminClear();p06r3AdminList=null;p06r3Readonly=false;p06r3SummaryClear();}
function p06r2AdminClear(keepLease=false){p06r41Declarations=null;r43AdminUntil=r43AdminAt=0;if(!keepLease){clearTimeout(p06r2AdminTimer);r43AdminCache.clear();}++p06r2AdminSeq;if(p06r3Readonly){p06r3Readonly=false;selected=null;roster=record=null;rosterReady=recordReady=false;mobileStudents(false);render();} }
function r43AdminSweep(){
 const now=Date.now();for(const [k,e] of r43AdminCache)if(e.until<=now)r43AdminCache.delete(k);
 if(p06r3AdminList&&(!r43Session()||Math.min(p06r3AdminList.leaseUntil,r43IdentityUntil())<=now)){p06r2AdminClear();p06r3AdminList=null;p06r3SummaryClear();cache.clear();drawClasses();if(mode==='semakan'&&p06r2Admin&&r43Visible())message('Akses ringkasan Admin tamat. Muat Semula untuk mengesahkan akses.',true);return;}
 if(p06r3Readonly&&r43AdminUntil&&r43AdminUntil<=now){p06r2AdminClear(true);message('Tempoh semakan kelas tamat. Pilih kelas semula.',true);}
 if(p06r3AdminList)p06r2AdminLease(p06r3AdminList);
}
function p06r2AdminLease(r){const until=Math.min(Number(r.leaseUntil),r43IdentityUntil());const ttl=until-Date.now();if(!Number.isFinite(ttl)||ttl<=0||ttl>300000)throw Error('Akses tamat');clearTimeout(p06r2AdminTimer);const next=Math.min(until,...[...r43AdminCache.values()].map(e=>e.until),...(r43AdminUntil?[r43AdminUntil]:[]));p06r2AdminTimer=setTimeout(r43AdminSweep,Math.max(1,next-Date.now()));}
let fbApp,auth,db,user=null,teacher=null,index=null,selected=null,roster=null,record=null;
let stopIndex=null,stopRoster=null,stopRecord=null;
let rosterReady=false,recordReady=false,loadSeq=0,statusSeq=0,saving=false,ack=false,dirty=false,absent=new Set();
let combinedClass=null,combinedUntil=0;
let r4Draft=null,r4DraftTimer=null;
function r4DraftClear(){clearTimeout(r4DraftTimer);r4DraftTimer=null;r4Draft=null;}
let r124LiveView=false,r124ViewAt=0;
function r124StopView(){r124LiveView=false;r124ViewAt=0;if(stopRoster){stopRoster();stopRoster=null;}}
function r124WatchView(date,id,seq,epoch,first=null){
 r124StopView();if(sim123Page||!fastSelected||!fastIds.has(id)||performance.now()>=fastDeadline){if(first)first(null);return;}
 const current=()=>seq===loadSeq&&epoch===attEpoch&&selected?.docId===id&&date===dateValue()&&fastSelected&&performance.now()<fastDeadline;
 const initial=v=>{if(!first)return false;const f=first;first=null;f(v);return true;};
 stopRoster=onSnapshot(doc(db,'semakmur_att_r4_view',date+'__'+id),{includeMetadataChanges:true},snap=>{
  if(!current())return;if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){r124LiveView=false;return;}
  const v=snap.exists()&&globalThis.FiOperationalReadCore?.view(snap.data(),date,id,selected.idKelas);
  if(!v){r43Diag('choose','DIRECT_VIEW_INVALID_OR_MISSING');if(!initial(null))fastExpire();return;}
  if(initial(v)){r124LiveView=true;r124ViewAt=performance.now();return;}
  if(saving){r124LiveView=false;return;}const wasLive=r124LiveView;r124LiveView=true;r124ViewAt=performance.now();
  if(p06r4Auto()&&((v.record?.version||0)<(record?.version||0)||roster?.revision!==v.roster.revision&&(!Number.isFinite(Date.parse(v.roster.revision))||!Number.isFinite(Date.parse(roster?.revision))||Date.parse(v.roster.revision)<Date.parse(roster.revision))))return;
  const changed=roster?.revision!==v.roster.revision||(record?.version||0)!==(v.record?.version||0);
  if(!changed){if(!wasLive)render();return;}if(dirty){fastExpire();return;}
  roster=v.roster;record=v.record;rosterReady=recordReady=true;ack=false;absent=new Set(record?.absentIds||[]);if(p06r4Auto()&&!record){const p=p06r4NoticeCurrent();for(const x of p?.items.values()||[])if(x.type==='ABSENT'&&roster.murid.some(m=>m.idMurid===x.id))absent.add(x.id);}
  p06r3SetStatus(date,id,record);ready();
 },e=>{if(current()){r43Diag('choose',sicaDirectError(e));if(!initial(null))fastExpire();}});
}
let attEpoch=0,fastIds=new Set(),fastDeadline=0,fastTimer=null,fastSelected=false;
function fastClear(){r42StopNotice();r124StopView();r4DraftClear();combinedClass=null;combinedUntil=0;clearTimeout(fastTimer);fastTimer=null;fastIds.clear();fastDeadline=0;fastSelected=false;}
function fastExpire(){r42StopNotice();r124StopView();cache.clear();fastIds.clear();fastDeadline=0;if(index?.p04Summaries){index.p04Summaries=null;drawClasses();}if(!fastSelected)return;if(saving){fastTimer=setTimeout(fastExpire,1000);return;}fastSelected=false;p06r4NoticeClear();const keep=dirty&&selected&&rosterReady&&recordReady&&roster?.revision;r4DraftClear();if(keep){r4Draft={epoch:attEpoch,date:dateValue(),id:selected.docId,revision:roster.revision,version:record?.version||0,ids:[...absent],until:performance.now()+90000};r4DraftTimer=setTimeout(r4DraftClear,90000);}++loadSeq;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();render();message(keep?'Akses tamat. Pilih kelas yang sama untuk sambung draf dalam 90 saat; data akan disahkan semula.':'Autoriti atau data semasa perlu disahkan. Pilih kelas semula.',true);}
function attPerf(op,source,start){const ms=Math.max(0,Math.round(performance.now()-start));console.info('[ATT-PERF-R4]',JSON.stringify({op,source,ms}));if(!sim123Page&&sicaEmbedded())window.parent.FiIntelligentCore?.metric(user?.uid,window,op,source,ms);}
async function fastRead(date,id){
 if(!fastIds.has(id)||performance.now()>=fastDeadline)return null;
 const seq=loadSeq,epoch=attEpoch;let timer;
 fastSelected=true;
 try{const v=await new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2500);r124WatchView(date,id,seq,epoch,resolve);});
  if(seq!==loadSeq||epoch!==attEpoch||date!==dateValue())return null;
  if(!v){r43Diag('choose','DIRECT_VIEW_NOT_READY');fastSelected=false;r124StopView();}return v;
 }catch(_){if(seq===loadSeq&&epoch===attEpoch){fastSelected=false;r124StopView();}return null;}finally{clearTimeout(timer);}
}

function r4Arm(ids,ttl,classesForGrant){
 clearTimeout(fastTimer);fastTimer=null;fastIds=new Set(ids.filter(id=>classesForGrant.some(c=>c.docId===id)));fastDeadline=performance.now()+Math.max(0,ttl);
 if(ttl>0)fastTimer=setTimeout(()=>{fastExpire();r43ExpireScope();},ttl);
}
let r42Role=null,r42AttemptKey='',r42NoticeOff=null,r42NoticeReadTask=null,r42NoticePending=false,r42NoticeVersion=0,r42NoticeTimer=0,r42ScopeRenewedAt=0,r42ScopeRenewTask=null;
function r42StopNotice(){if(r42NoticeOff)r42NoticeOff();r42NoticeOff=null;r42NoticeReadTask=null;clearTimeout(r42NoticeTimer);r42NoticeTimer=0;r42NoticePending=false;++r42NoticeVersion;}
function r42Key(){return attEpoch+'|'+dateValue();}
function r42IdentityEnd(x){const p=teacher?.securityValidUntil?.toMillis?.(),r=r42Role?.securityValidUntil?.toMillis?.(),checked=x.checkedAt?.toMillis?.(),expiry=x.expiresAt?.toMillis?.();return Math.min(Number.isFinite(p)?p:0,Number.isFinite(r)?r:0,Number.isFinite(checked)?checked+2700000:0,Number.isFinite(expiry)?expiry:0);}
function sicaAdminOverview(p,date,end){const a=p?.adminOverview;if(!p06r2Admin||!a||typeof a.epoch!=='string'||!r42ValidClasses(a.classes,100)||!a.classes.length||!Array.isArray(a.classIds)||a.classIds.length!==a.classes.length||a.classes.some((c,i)=>c.docId!==a.classIds[i])||a.calendarState!=='SCHOOL'||!Number.isSafeInteger(a.summaryAt)||a.summaryAt>Date.now()+5000||Date.now()-a.summaryAt>=300000||!Array.isArray(a.classSummaries))return null;const leaseUntil=Math.min(end,a.summaryAt+300000);if(leaseUntil<=Date.now())return null;return {date,calendarState:'SCHOOL',classes:a.classes,leaseUntil,summaryAt:a.summaryAt,classSummaries:a.classSummaries,writeEnabled:false,sicaDirect:true};}
// SICA-P02: exact server scope, same original expiry. Never trust browser roles alone.
// A successful server GET is mandatory; no cached/pending snapshot is accepted.
function sicaRead125Reason(x,p,uid,email,date,profile,role,now){
 const ms=v=>v?.toMillis?.(),ck=ms(x?.checkedAt),issued=ms(x?.issuedAt),expires=ms(x?.expiresAt),pc=ms(profile?.securityCheckedAt),rc=ms(role?.securityCheckedAt),pe=ms(profile?.securityValidUntil),re=ms(role?.securityValidUntil);
 if(!x||x.schema!=='BB0124-R2'||x.kind!=='att'||x.year!==''||x.week!=='')return 'SCOPE_SCHEMA';
 if(x.ownerUid!==uid||x.ownerEmail!==email||profile?.active!==true||role?.active!==true||profile.ownerEmail!==email||role.ownerEmail!==email||profile.profile?.email!==email)return 'SCOPE_OWNER_OR_INACTIVE';
 if(!Array.isArray(x.roles)||!Array.isArray(role.roles)||JSON.stringify(x.roles)!==JSON.stringify(role.roles)||x.category!==profile.profile?.jawatan)return 'SCOPE_ROLE_CHANGED';
 if(![ck,issued,expires,pc,rc,pe,re].every(Number.isSafeInteger)||pc!==rc||pc>now||Math.min(pe,re)<=now||Math.max(pe,re)>pc+2700000)return 'IDENTITY_LEASE';
 if(ck>pc||ck>issued||issued>now||expires<=now||expires>Math.min(issued+1200000,ck+2700000,pe,re))return 'SCOPE_LEASE';
 if(x.date!==date||p?.today!==date)return 'SCOPE_DATE';
 if(typeof p.writeEnabled!=='boolean'||!r42ValidClasses(p.classes,24)||!Array.isArray(p.classIds)||p.classes.length!==p.classIds.length||p.classes.some((c,i)=>c.docId!==p.classIds[i]))return 'SCOPE_CLASS_SHAPE';
 if(p.calendarState!==undefined&&(!['SCHOOL','NON_SCHOOL'].includes(p.calendarState)||p.calendarState==='NON_SCHOOL'&&(p.classes.length||p.writeEnabled)))return 'SCOPE_CALENDAR';
 return null;
}
function sicaDirectError(e){const code=String(e?.code||e?.message||'');return code==='READ125_TIMEOUT'||code==='DIRECT_TIMEOUT'?'DIRECT_TIMEOUT':code==='permission-denied'||code==='firestore/permission-denied'?'RULES_DENIED':code==='unavailable'||code==='firestore/unavailable'?'SERVER_UNAVAILABLE':'DIRECT_ERROR';}
async function read125Attendance(date){
 if(sim123Page||!user||date!==dateMY()||sicaGate())return null;
 const at=performance.now(),miss=reason=>{attPerf('authority',reason,at);return null;};
 if(sicaEmbedded()&&!sicaIdentityCurrent())return miss('CORE_IDENTITY_UNAVAILABLE');
 const uid=user.uid,epoch=attEpoch;let timer;
 try{
  const snap=await Promise.race([getDocFromServer(doc(db,'semakmur_read125',uid+'__att')),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('READ125_TIMEOUT')),3500);})]);
  if(epoch!==attEpoch||uid!==user?.uid||!r43Session()||date!==dateValue()||sicaGate())return miss('SCOPE_CONTEXT_CHANGED');
  if(sicaEmbedded()&&!sicaIdentityCurrent())return miss('CORE_IDENTITY_UNAVAILABLE');
  if(!snap.exists())return miss('SCOPE_MISSING');if(snap.metadata?.fromCache||snap.metadata?.hasPendingWrites)return miss('SCOPE_NOT_SERVER');
  const x=snap.data(),p=x?.payload,now=Date.now(),reason=sicaRead125Reason(x,p,uid,user.email,date,teacher,r42Role,now);
  if(reason)return miss(reason);if(p06r3Local()&&!p.classes.every(c=>typeof c.teaching==='boolean'&&typeof c.review==='boolean'&&typeof c.reviewWrite==='boolean'))return miss('SCOPE_PURPOSE_METADATA_PENDING');
  const end=r42IdentityEnd(x),authorityUntil=end-1000,ttl=authorityUntil-now;
  if(!Number.isFinite(ttl)||ttl<=0)return miss('SCOPE_LEASE');
  const adminOverview=mode==='semakan'?sicaAdminOverview(p,date,Math.min(end,(x.issuedAt?.toMillis?.()||0)+300000)):null;
  attPerf('authority',x.checkedAt.toMillis()===teacher.securityCheckedAt.toMillis()?'SCOPE_DIRECT_OK':'SCOPE_RENEWAL_OK',at);
  if(mode==='semakan'&&p06r2Admin&&!adminOverview)attPerf('authority','ADMIN_OVERVIEW_NOT_READY',at);
  return {classes:p.classes,today:date,writeEnabled:p.writeEnabled===true,calendarState:p.calendarState,fastR4:true,fastClassIds:p.classIds,fastTtlMs:ttl,authorityUntil,fromGrant:false,read125:true,authority42:true,classSummaries:p.classSummaries,summaryAt:p.summaryAt,adminOverview};
 }catch(e){return miss(sicaDirectError(e));}finally{clearTimeout(timer);}
}

async function r42RenewScope(){
 if(sicaGate()||!index?.authority42||!fastDeadline||!h05Active()||document.hidden||saving||!user||r42ScopeRenewTask||fastDeadline-performance.now()>35000||fastDeadline<=performance.now()||r42ScopeRenewedAt===fastDeadline)return;
 const ep=attEpoch,date=dateValue(),deadline=fastDeadline,idx=index;r42ScopeRenewedAt=deadline;
 const work=(async()=>{const result=await read125Attendance(date);if(ep!==attEpoch||idx!==index||date!==dateValue()||deadline!==fastDeadline||!h05Active()||document.hidden||!result?.authority42||result.fastTtlMs<=Math.max(0,deadline-performance.now())+5000)return;
  // Keep current UI/draft only if the selected class remains authorized. Role/roster/write checks stay server-side.
  if(selected&&!result.fastClassIds.includes(selected.docId)){fastExpire();return;}
  index={...index,classes:result.classes,writeEnabled:result.writeEnabled===true,p04Summaries:p04Summaries(result,date)};r4Arm(result.fastClassIds,result.fastTtlMs,result.classes);guruKelas=resolveGuruClass();updateReviewAccess();drawClasses();if(selected&&rosterReady&&recordReady&&!saving)render();
 })();r42ScopeRenewTask=work;try{await work;}finally{if(r42ScopeRenewTask===work)r42ScopeRenewTask=null;}
}

let mode='rekod',guruKelas=null,parentReport=null,stopParent=null,canReview=false;
let p06r4NoticeTask=null,p06r4LastNoticeAttempt=0;
let p06r4Notice=null,p06r4RoleGpk=false,p06r4EvidenceSeq=0,p06r4EvidenceTimer=0,p06r4EvidenceCache=null;
const p06r4Auto=()=>p06r3Local()&&!sim123Page;
function p06r4NoticeClear(){p06r4Notice=null;}
function p06r4NoticeApply(r,allowPrefill){p06r4NoticeClear();if(!p06r4Auto())return;const v=r.parentDeclarations;const ids=new Set(roster?.murid.map(m=>m.idMurid)||[]);if(!v||v.unavailable||v.enabled!==true||!Array.isArray(v.types)||v.types.some(x=>!ids.has(x.id)||!['ABSENT','LATE'].includes(x.type)||typeof x.label!=='string'||x.label.length>100)||new Set(v.types.map(x=>x.id)).size!==v.types.length){p06r4Notice={date:dateValue(),id:selected?.docId,unavailable:!v||v.enabled!==false,at:Date.now(),items:new Map()};return;}p06r4Notice={date:dateValue(),id:selected?.docId,enabled:true,at:Date.now(),items:new Map(v.types.map(x=>[x.id,x]))};if(allowPrefill&&!record&&!dirty)for(const x of v.types)if(x.type==='ABSENT')absent.add(x.id);}
function r42NoticeDecode(d,date,id){
 if(!d||Object.keys(d).length!==6||d.date!==date||d.classDocId!==id||!['READY','DISABLED','HOLD'].includes(d.state)||!Array.isArray(d.absentIds)||!Array.isArray(d.lateIds))return null;
 const stamp=d.updatedAt?.toMillis?.(),ids=[...d.absentIds,...d.lateIds],allowed=new Set(roster?.murid.map(m=>m.idMurid)||[]);
 if(!Number.isFinite(stamp)||stamp>Date.now()+60000||Date.now()-stamp>900000||ids.length>100||new Set(ids).size!==ids.length||ids.some(x=>!allowed.has(x))||d.state!=='READY'&&ids.length)return null;
 if(d.state==='HOLD')return null;
 return {parentDeclarations:{enabled:d.state==='READY',types:[...d.absentIds.map(id=>({id,type:'ABSENT',label:'Makluman tidak hadir'})),...d.lateIds.map(id=>({id,type:'LATE',label:'Lewat'}))]}};
}
function r42ApplyNotice(r){
 const protect=dirty||ack||!!record,previous=new Set(absent),prior=[...absent].sort().join('|'),oldNotice=[...(p06r4NoticeCurrent()?.items||[])].map(([id,x])=>id+':'+x.type).sort().join('|');
 if(!protect&&typeof r?.parentDeclarations?.enabled==='boolean'&&!r.parentDeclarations.unavailable){absent.clear();p06r4NoticeApply(r,true);if(p06r4NoticeCurrent()?.unavailable)absent=previous;}else p06r4NoticeApply(r,false);
 const newNotice=[...(p06r4NoticeCurrent()?.items||[])].map(([id,x])=>id+':'+x.type).sort().join('|');if(prior!==[...absent].sort().join('|')||oldNotice!==newNotice||p06r4NoticeCurrent()?.unavailable)ack=false;render();drawClasses();
}
async function r42NoticeFallback(date,id,seq,epoch,explicit=false,enrich=false){
 if(r42NoticeReadTask)return r42NoticeReadTask;
 const version=r42NoticeVersion;
 const current=()=>seq===loadSeq&&epoch===attEpoch&&date===dateValue()&&selected?.docId===id&&h05Active()&&!document.hidden&&rosterReady&&recordReady&&!saving;
 const task=(async()=>{try{const r=await attApi('attRead',{date,classDocId:id,p04Attendance:true,p06R4Auto:true,p06R42Seed:!explicit,fastR4:false});if(!current()||version!==r42NoticeVersion)return;
  if(r.roster?.revision!==roster?.revision||(r.record?.version||0)!==(record?.version||0)){ack=false;recordReady=false;render();message('Rekod rasmi berubah. Muat semula kelas sebelum menyimpan.',true);return;}
  if(enrich&&(!r.parentDeclarations?.enabled||r.parentDeclarations.unavailable))return;r42NoticePending=false;r42ApplyNotice(r);
 }catch(_){if(!enrich&&current()&&version===r42NoticeVersion){r42NoticePending=false;ack=false;p06r4NoticeApply({parentDeclarations:{enabled:true,unavailable:true}},false);render();}}})();
 r42NoticeReadTask=task;try{await task;}finally{if(r42NoticeReadTask===task)r42NoticeReadTask=null;}
}
function r42WatchNotice(date,id,seq,epoch){
 r42StopNotice();if(!p06r4Auto()||!index?.authority42||!h05Active()||document.hidden)return;
 const current=()=>seq===loadSeq&&epoch===attEpoch&&date===dateValue()&&selected?.docId===id&&rosterReady&&recordReady&&!saving&&h05Active()&&!document.hidden;
 let attempted=false,lastMarker='';
 const fallback=(reason)=>{if(!current()||attempted)return;attPerf('parent',typeof reason==='string'?reason:reason?.code?sicaDirectError(reason):'MARKER_TIMEOUT',performance.now());attempted=true;clearTimeout(r42NoticeTimer);r42NoticeTimer=0;const key=r43Key(id);if(r43NoticeAttempts.has(key)){r42NoticePending=false;ack=false;p06r4NoticeApply({parentDeclarations:{enabled:true,unavailable:true}},false);render();return;}r43NoticeAttempts.add(key);void r42NoticeFallback(date,id,seq,epoch);};
 r42NoticePending=true;render();r42NoticeTimer=setTimeout(()=>fallback('MARKER_TIMEOUT'),2500);
 r42NoticeOff=onSnapshot(doc(db,'semakmur_att_r42_notice',date+'__'+id),{includeMetadataChanges:true},snap=>{
  if(!current()||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  const d=snap.exists()?snap.data():null,r=r42NoticeDecode(d,date,id);
  if(!r){if(d?.state==='HOLD'){++r42NoticeVersion;clearTimeout(r42NoticeTimer);r42NoticeTimer=0;r42NoticePending=false;ack=false;p06r4NoticeApply({parentDeclarations:{enabled:true,unavailable:true}},false);render();return;}fallback(d?'MARKER_INVALID_OR_STALE':'MARKER_MISSING');return;}
  const fingerprint=JSON.stringify([d.state,d.updatedAt?.toMillis?.(),d.absentIds,d.lateIds]);if(fingerprint===lastMarker)return;lastMarker=fingerprint;
  ++r42NoticeVersion;clearTimeout(r42NoticeTimer);r42NoticeTimer=0;r42NoticePending=false;r42ApplyNotice(r);
  // Roster and autocheck render first. Fetch permitted reason labels only if an absence report exists. Never fetch evidence bytes automatically.
  if(d.absentIds.length)void r42NoticeFallback(date,id,seq,epoch,true,true);
 },fallback);
}
async function r42Details(){if(!selected||!p06r4Auto()||saving||!rosterReady||!recordReady)return;await r42NoticeFallback(dateValue(),selected.docId,loadSeq,attEpoch,true);}
function p06r4NoticeCurrent(){return p06r4Notice?.date===dateValue()&&p06r4Notice?.id===selected?.docId?p06r4Notice:null;}
function p06r4CanEvidence(){return p06r4Auto()&&(p06r2Admin||!!resolveGuruClass());}
const nameKey=v=>str(v).toLocaleUpperCase('ms').replace(/\s+/g,' ');
const humanDate=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?`${m[3]}/${m[2]}/${m[1]}`:s;};
function attApi(operation,params={}){
 if(p06r3Local()&&!sim123Page&&['attRead','attSave'].includes(operation))params={...params,attendanceTab:mode};
 if(sicaGate()&&params.date===dateMY()&&['attList','attAdminList','attAdminRead','attSummary','attRead','attReview'].includes(operation))return Promise.reject(Error('PENGISIAN_BELUM_DIBUKA'));
 const share=!sim123Page&&['attList','attAdminList','attAdminRead','attSummary','attRead','attReview'].includes(operation)&&params.p04EvidenceId===undefined;
 if(!share)return r43ApiTransport(operation,params);
 const key=attEpoch+'|'+user?.uid+'|'+operation+'|'+JSON.stringify(Object.entries(params).sort(([a],[b])=>a.localeCompare(b)));
 const old=r43ApiTasks.get(key);if(old){r43Diag(operation,'INFLIGHT_HIT');return old;}
 const task=r43ApiTransport(operation,params);r43ApiTasks.set(key,task);const clear=()=>{if(r43ApiTasks.get(key)===task)r43ApiTasks.delete(key);};task.then(clear,clear);return task;
}
async function r43ApiTransport(operation,params={}){
 if(sim123Page){if(!sim123Context()||!user?.uid)throw Error('Konteks ujian tidak sah.');return window.parent.FiDashboard.sim123Attendance(operation,params,user.uid,window);}
 if(sicaEmbedded()&&typeof window.parent.FiDashboard.attendanceTransport==='function'){const epoch=attEpoch,t=performance.now(),r=await window.parent.FiDashboard.attendanceTransport(operation,params,user.uid,window);if(epoch!==attEpoch||!r43Session())throw Error('SESI_BERUBAH');if(['BB0106-R3','BB0106-R4'].includes(r.recoveryPerf?.build))console.info('[ATT-RECOVERY-R3]',JSON.stringify(r.recoveryPerf));if(Number.isFinite(r.serverNowMs))p06r41Clock={epoch,ms:r.serverNowMs,at:performance.now()};attPerf(operation,'CORE_TRANSPORT',t);return r;}
 const current=auth?.currentUser,epoch=attEpoch,session=()=>epoch===attEpoch&&!!current&&auth?.currentUser?.uid===current.uid&&current.uid===user?.uid&&auth.currentUser.emailVerified===true&&String(auth.currentUser.email||'').toLowerCase()===String(user?.email||'').toLowerCase();if(!session())throw Error('SESI_TAMAT');
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))throw Error('URL_API_TIDAK_SAH');
 const tokenStart=performance.now(),idToken=await current.getIdToken(),nonce=crypto.randomUUID();attPerf(operation,'TOKEN',tokenStart);const transportStart=performance.now();if(!session())throw Error('SESI_BERUBAH');
 return new Promise((resolve,reject)=>{const frame=document.createElement('iframe');frame.name='att106-'+nonce;frame.hidden=true;frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');
 const form=document.createElement('form');form.method='POST';form.action=url;form.target=frame.name;form.hidden=true;
 const input=document.createElement('input');input.name='payload';input.type='hidden';input.value=JSON.stringify({action:'fiRecovery106',operation,nonce,idToken,...params,...(p06r3Local()&&operation.startsWith('att')?{p04Attendance:true}:{})});form.append(input);
    if(location.origin==='http://localhost:5500'||location.origin==='http://127.0.0.1:5500'){const h01=document.createElement('input');h01.type='hidden';h01.name='fiV5H01ReplyOrigin';h01.value=location.origin;form.appendChild(h01);}
 let done=false;const finish=()=>{clearTimeout(timer);window.removeEventListener('message',receive);input.value='';form.remove();frame.remove();};
 const valid=e=>{try{const u=new URL(e.origin),h=u.hostname; if(u.protocol!=='https:'||u.port||u.username||u.password||!(h==='script.google.com'||h==='script.googleusercontent.com'||h.endsWith('.script.googleusercontent.com')||h.endsWith('-script.googleusercontent.com')))return false;let w=e.source;for(let i=0;w&&i<6;i++){if(w===frame.contentWindow)return true;const parent=w.parent;if(parent===w)break;w=parent;}return false;}catch(_){return false;}};
 function receive(e){if(done||e.data?.nonce!==nonce||e.data?.channel!=='semakmur-fi-doc-v1'||!valid(e))return;done=true;finish();if(!session())return reject(Error('SESI_BERUBAH'));if(e.data.ok&&['BB0106-R3','BB0106-R4'].includes(e.data.recoveryPerf?.build))console.info('[ATT-RECOVERY-'+(e.data.recoveryPerf.build==='BB0106-R4'?'R4':'R3')+']',JSON.stringify(e.data.recoveryPerf));if(e.data.ok&&Number.isFinite(e.data.serverNowMs))p06r41Clock={epoch,ms:e.data.serverNowMs,at:performance.now()};attPerf(operation,'TRANSPORT',transportStart);e.data.ok?resolve(e.data):reject(Error(e.data.error||'API_GAGAL'));}
 const timer=setTimeout(()=>{if(done)return;done=true;finish();reject(Error('TIADA_RESPONS_SEMAK_REKOD_SEBELUM_ULANG'));},['attList','attRead','attReview','attAdminList','attAdminRead','attSummary'].includes(operation)?25000:90000);
 window.addEventListener('message',receive);document.body.append(frame,form);try{form.submit();}catch(_){done=true;finish();reject(Error('PERMINTAAN_GAGAL_DIHANTAR'));}});
}

function teacherClass(){
 const roles=Array.isArray(teacher?.peranan)?teacher.peranan:[];
 const found=roles.find(r=>nameKey(r.peranan)==='GURU KELAS' && nameKey(r.jawatankuasa).includes('PENGURUSAN KELAS') && str(r.skop));
 // Tiada fallback guruKelas lama: pelantikan rasmi aktif daripada Fi-Sync diperlukan.
 return str(found?.skop);
}
function resolveGuruClass(){const a=(index?.classes||[]).filter(c=>c.review===true);return a.length===1?a[0]:null;}
function reportAttendanceSection(){
 const title=mode==='bukti'?'Dokumen Bukti':mode==='semakan'?'Semakan Kehadiran':(selected?.namaKelas||'Kehadiran Kelas');
 const ownHeader=$('fi-v6-attendance-header-title');if(ownHeader)ownHeader.textContent=title;
 if(window.parent!==window)window.parent.postMessage({type:'semakmur-fi-attendance-section',section:mode,title},location.origin);
}
function updateReviewAccess(){
 const c=resolveGuruClass();
 // Kelayakan ikut Peranan_Staf *dan* guruKelas terselaras yang dibaca Firestore Rules V8.
 canReview=!!c||p06r2Admin||!!(index?.calendarState==='NON_SCHOOL'&&index.guruClassNavigation===true&&r43ScopeValid());
 $('fi-attendance-tabs').hidden=!canReview&&!p06r4CanEvidence();
 $('tab-semakan').hidden=!canReview;
 $('tab-bukti').hidden=!p06r4CanEvidence();
 if(!canReview&&mode==='semakan'||!p06r4CanEvidence()&&mode==='bukti')tabSelect('rekod');
}
async function tabSelect(next){
 if(saving||next===mode)return;if(dirty&&!await p06r41Confirm('Perubahan belum disimpan. Tukar tab?'))return;
 if(next==='semakan'&&!canReview||next==='bukti'&&!p06r4CanEvidence())return;
 p06r4EvidenceClear();p06r4NoticeClear();r42StopNotice();
 ++r42IndexGeneration;h05IndexTask=false;r42AttemptKey='';p06r2AdminClear(true);mode=next; selected=null;fastSelected=false;r43ClassUntil=0; if(stopRoster)stopRoster();if(stopRecord)stopRecord();if(stopParent)stopParent();
 stopRoster=stopRecord=stopParent=null;roster=record=null; ++loadSeq;recordReady=rosterReady=false;dirty=false;ack=false;absent.clear();mobileStudents(false);
 $('tab-rekod').classList.toggle('active',next==='rekod');$('tab-semakan').classList.toggle('active',next==='semakan');
 $('tab-bukti').classList.toggle('active',next==='bukti');$('tab-bukti').setAttribute('aria-selected',String(next==='bukti'));$('tab-rekod').setAttribute('aria-selected',String(next==='rekod'));$('tab-semakan').setAttribute('aria-selected',String(next==='semakan'));
 $('fi-rekod-panel').hidden=next==='bukti';$('fi-semakan-panel').hidden=true;
 $('fi-rekod-panel').style.display=next!=='bukti'?'':'none';$('fi-bukti-panel').hidden=next!=='bukti';$('fi-semakan-panel').style.display='none';document.body.classList.toggle('sica2-own-review',next==='semakan'&&!p06r2Admin);$('date').min=next==='semakan'&&mode==='semakan'&&p06r2Admin?p06r3Min():dateMY();
 reportAttendanceSection();
 // Pindah terus ke bahagian atas, bukan scroll ke seksyen semakan di bawah.
 const root=document.scrollingElement||document.documentElement;root.scrollTop=0;
 if(next==='bukti'){sica2EvidenceClass='';sica2EvidenceClassScope=null;void p06r4EvidenceLoad();return;}
 if(next==='rekod'&&dateValue()!==dateMY()){$('date').value=dateMY();void setDate();return;}if(next==='semakan'&&p06r2Admin){drawClasses();render();if(p06r3AdminList?.date===dateValue()&&p06r3AdminList.leaseUntil>Date.now())p06r2AdminLease(p06r3AdminList);else void startIndex(true);}else if(next==='semakan'){drawClasses();render();if(index?.calendarState==='NON_SCHOOL'&&r43ScopeValid())return;const c=resolveGuruClass();if(c&&r43ScopeValid())void choose(c.docId);else void startIndex(true);}else {p06r3SummaryClear();drawClasses();render();if(!r43ScopeValid())void startIndex(true);}
}

const cache=new Map();
function p06r3SetStatus(date,id,r){
 const row=r?{state:'done',present:r.present,total:r.total}:{state:'missing'};cache.set('status:'+date+':'+id,{...row,until:Date.now()+120000});
 for(const source of [p06r3Summary,index?.p04Summaries]){const old=source?.list.get(id);if(old&&date===dateValue()){const total=r?.total||old.total;if(Number.isSafeInteger(total)&&total>0)source.list.set(id,r?{classDocId:id,state:'RECORDED',total,present:r.present,revision:r.version}:{classDocId:id,state:'MISSING',total});}}
}
function message(s='',error=false){const x=$('message');x.textContent=s;x.classList.toggle('error',error);x.hidden=!s;}
function loading(on,title='Membaca Kehadiran',detail='Menyediakan maklumat kelas dan murid…'){
 const x=$('fi-load-overlay');if(!x)return;x.hidden=!on || document.documentElement.classList.contains('fi-embedded') || (!saving&&mode==='rekod'&&!!sica3ScheduleNames()?.length);
 $('fi-load-title').textContent=on?'Memuatkan…':title;$('fi-load-message').textContent=on?'Sila tunggu sebentar.':detail;
}
function popup(name,count,total){
 const detail=`${name}: ${total-count} hadir, ${count} tidak hadir. ${sim123Page?'Rekod disimpan dalam sesi ujian.':'Rekod telah disimpan dalam Firebase.'}`;if(window.FiDialogCore?.result){void window.FiDialogCore.result('success','Kehadiran Berjaya Disimpan',detail);return;}
 $('fi-confirm-message').textContent=detail;
 $('fi-confirm-dialog').hidden=false;$('fi-confirm-close').focus();
}
function notifyParent(type){if(window.parent&&window.parent!==window)window.parent.postMessage({type},location.origin);}
function closeListeners(){for(const f of [stopIndex,stopRoster,stopRecord,stopParent])if(f)f();stopIndex=stopRoster=stopRecord=stopParent=null;}
function mobileStudents(on){
 document.body.classList.toggle('fi-view-students',!!on);
 const topBack=$('fi-v6-top-back'),topTitle=$('fi-v6-attendance-header-title');
 if(topBack)topBack.hidden=!on;
 if(topTitle)topTitle.textContent=on?(selected?.namaKelas||'Kehadiran Murid'):(mode==='bukti'?'Dokumen Bukti':mode==='semakan'?'Semakan Kehadiran':'Kehadiran Kelas');
 if(window.parent && window.parent!==window){
   window.parent.postMessage({type:'semakmur-fi-attendance-screen',screen:on?'students':'classes',className:on?(selected?.namaKelas||'Kehadiran Murid'):''},location.origin);
 }
}
// Firestore Rules V4 membenarkan GET dokumen harian, bukan LIST; baca status setiap kelas terus.

function loggedOut(s='Sila masuk menggunakan Fi-LoginSession.'){
 notifyParent('semakmur-fi-attendance-error');
 loading(false);message(s,true);$('account').textContent='Belum login';
 $('classes').innerHTML='<div class="empty"><a href="../../Fi-LoginSession.html" target="_top">Buka Fi-LoginSession</a></div>';
 $('details').innerHTML='<div class="empty">Sila log masuk dahulu.</div>';
}
const classes=()=>mode==='semakan'&&p06r2Admin&&p06r3AdminList&&p06r3AdminList.date===dateValue()&&Math.min(p06r3AdminList.leaseUntil,r43IdentityUntil())>Date.now()?p06r3AdminList.classes.map(c=>({...c,...(index?.classes||[]).find(x=>x.docId===c.docId)})):Array.isArray(index?.classes)?index.classes.filter(c=>sim123Page||!p06r3Local()||(mode==='rekod'?c.teaching===true:c.review===true)):[];
// P04: bounded class-level snapshot from already verified Read125 or attList.
function p04Summaries(res,date){
 if(sim123Page||res?.today!==date||date!==dateMY()||!res.fastR4||!Array.isArray(res.classSummaries)||res.classSummaries.length>24||
 !Number.isSafeInteger(res.summaryAt)||res.summaryAt>Date.now()+5000||Date.now()-res.summaryAt>1200000)return null;
 const allowed=new Set(res.classes.map(c=>c.docId)),list=new Map();
 for(const x of res.classSummaries){
  if(!x||!allowed.has(x.classDocId)||list.has(x.classDocId)||!Number.isSafeInteger(x.total)||x.total<1||x.total>100||
  !['RECORDED','MISSING'].includes(x.state)||x.state==='RECORDED'&&(!Number.isSafeInteger(x.present)||x.present<0||x.present>x.total||!Number.isSafeInteger(x.revision)||x.revision<1))return null;
  list.set(x.classDocId,x);
 }
 return {at:res.summaryAt,list};
}
function p04ClassSummary(c){
 const p=index?.p04Summaries;
 if(!p||dateValue()!==dateMY()||!fastIds.has(c.docId)||performance.now()>=fastDeadline||Date.now()-p.at>1200000)return null;
 return p.list.get(c.docId)||null;
}
function p06r3ApplySummary(r,date,allowed){
 if(r.date!==date||!Number.isFinite(r.leaseUntil)||r.leaseUntil<=Date.now()||r.leaseUntil>Date.now()+300000||!Number.isSafeInteger(r.summaryAt)||r.summaryAt>Date.now()+5000||Date.now()-r.summaryAt>300000||!Array.isArray(r.classSummaries)||r.classSummaries.length!==allowed.length)throw Error('Ringkasan tidak sah');
 const ids=new Set(allowed.map(c=>c.docId)),list=new Map();for(const x of r.classSummaries){if(!ids.has(x.classDocId)||list.has(x.classDocId)||!['RECORDED','MISSING','UNKNOWN','NON_SCHOOL'].includes(x.state)||['RECORDED','MISSING'].includes(x.state)&&(!Number.isSafeInteger(x.total)||x.total<1||x.total>100)||x.state==='RECORDED'&&(!Number.isSafeInteger(x.present)||x.present<0||x.present>x.total||!Number.isSafeInteger(x.revision)||x.revision<1))throw Error('Ringkasan tidak sah');list.set(x.classDocId,x);}
 if(p06r3Summary?.date===date&&p06r3Summary.until>Date.now())for(const [id,x] of p06r3Summary.list)if(!list.has(id))list.set(id,x);const until=Math.min(r.leaseUntil,p06r3Summary?.date===date&&p06r3Summary.until>Date.now()?p06r3Summary.until:r.leaseUntil);clearTimeout(p06r3SummaryTimer);p06r3Summary={date,at:r.summaryAt,until,list};p06r3SummaryTimer=setTimeout(()=>{p06r3Summary=null;cache.clear();drawClasses();},until-Date.now());
}
function p06r3Row(c){return p06r3Summary?.date===dateValue()&&Date.now()<p06r3Summary.until?p06r3Summary.list.get(c.docId):null;}
const p06r3Pct=(p,t)=>t>0?' · '+(100*p/t).toFixed(1)+'%':'';
function stateLabel(c){
 const cached=cache.get('status:'+dateValue()+':'+c.docId),x=cached&&cached.until>Date.now()?cached:null;
 if(selected?.docId===c.docId && recordReady){
   if(record)return {label:`${Number(record.present)}/${Number(record.total)}${p06r3Pct(record.present,record.total)}`,type:'done',detail:''};
   if(rosterReady&&p06r4NoticeCurrent()?.enabled===true&&!p06r4NoticeCurrent().unavailable)return {label:'Anggaran '+(roster.murid.length-absent.size)+'/'+roster.murid.length,type:'missing',detail:'Belum disahkan Guru'};
   return {label:'Tiada Rekod',type:'missing',detail:''};
 }
 if(!x || x.state==='loading'){
   const v=p06r3Row(c)||p04ClassSummary(c);
   if(v?.state==='UNKNOWN')return {label:'Belum dapat disahkan',type:'error',detail:''};
   if(v?.state==='NON_SCHOOL')return {label:'Bukan Hari Persekolahan',type:'loading',detail:''};
   if(v)return {label:v.state==='MISSING'?'Tiada Rekod':v.present+'/'+v.total+p06r3Pct(v.present,v.total),type:v.state==='MISSING'?'missing':'done',detail:'Setakat semakan '+new Date(p06r3Row(c)?p06r3Summary.at:index.p04Summaries.at).toLocaleTimeString('ms-MY',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kuala_Lumpur'})};
   return {label:p06r3SummaryTask?'Memuatkan…':'Belum dapat disahkan',type:'loading',detail:''};
 }
 if(x.state==='error')return {label:'Gagal semak',type:'error',detail:''};
 if(x.state==='done')return {label:`${Number(x.present)}/${Number(x.total)}${p06r3Pct(x.present,x.total)}`,type:'done',detail:''};
 return {label:'Tiada Rekod',type:'missing',detail:''};
}
function dateValue(){return $('date').value;}
function sica3Spinner(label='Memuatkan…'){return '<div class="sica3-loading" role="status"><span class="sica3-spin" aria-hidden="true"></span><span>'+esc(label)+'</span></div>';}
function sica3ScheduleNames(){
 if(sim123Page||mode!=='rekod'||sicaGate()||!teacher||!r43Session()||!sicaEmbedded())return null;
 const c=window.parent.FiIntelligentCore?.contextCurrent(user.uid,window),date=dateValue();
 if(!c||c.uid!==user.uid||c.date!==date||c.until<=Date.now()||c.calendar?.date!==date||!c.scheduleReady&&!c.reliefReady||!Array.isArray(c.classes))return null;
 if(c.calendar.school!==true)return [];
 const names=new Map();for(const n of c.classes){if(typeof n!=='string'||!n.trim()||n.length>150)continue;const key=nameKey(n);if(!names.has(key))names.set(key,n.trim());}return [...names.values()];
}
let sica3PickSeq=0;
async function sica3ChooseScheduled(name){
 const names=sica3ScheduleNames();if(!names?.some(x=>nameKey(x)===nameKey(name))||saving||!r43Visible())return;
 const pick=++sica3PickSeq,ep=attEpoch,date=dateValue(),uid=user.uid;
 $('student-title').textContent=name;$('details').innerHTML=sica3Spinner();message('');
 if(!r43ScopeValid()){const task=startIndex(true,true);$('student-title').textContent=name;$('details').innerHTML=sica3Spinner();await task;}
 if(pick!==sica3PickSeq||ep!==attEpoch||date!==dateValue()||uid!==user?.uid||mode!=='rekod'||!r43Visible()||sicaGate())return;
 const matches=classes().filter(c=>nameKey(c.namaKelas)===nameKey(name));
 if(!r43ScopeValid()||matches.length!==1){render();message('Kelas belum dapat dibuka. Sila muat semula.',true);return;}
 return choose(matches[0].docId);
}
function drawClasses(){
 if(mode==='semakan'&&!p06r2Admin&&index?.calendarState==='NON_SCHOOL'&&index.guruClassNavigation===true&&r43ScopeValid()){ $('total').textContent='—';$('classes').innerHTML='<div class="empty">Bukan Hari Persekolahan. Tiada pengisian diperlukan.</div>';return;}
 const all=classes(),term=str($('class-search')?.value).toLocaleLowerCase('ms');
 $('total').textContent=!index&&!all.length?'—':all.length+' kelas';
 const filtered=all.filter(c=>str(c.namaKelas).toLocaleLowerCase('ms').includes(term));
 if(!index&&!all.length&&mode==='rekod'&&!sicaGate()){
  const names=sica3ScheduleNames();if(names?.length){$('total').textContent=names.length+' kelas';$('classes').innerHTML=names.filter(n=>n.toLocaleLowerCase('ms').includes(term)).map(n=>'<button type="button" class="class" data-sica3-name="'+esc(n)+'"><div class="fi-v6-class-name"><strong>'+esc(n)+'</strong><small>Jadual hari ini</small></div><span class="fi-v6-class-arrow" aria-hidden="true">›</span></button>').join('')||'<div class="empty">Tiada kelas sepadan.</div>';
   $('classes').querySelectorAll('[data-sica3-name]').forEach(b=>b.addEventListener('click',()=>void sica3ChooseScheduled(b.dataset.sica3Name)));if(h05IndexTask)notifyParent('semakmur-fi-attendance-ready');return;}
 }
 if(!all.length&&(h05IndexTask||!teacher&&user)){ $('classes').innerHTML=sica3Spinner();return;}
 $('classes').innerHTML=filtered.map(c=>{
   const isSel=selected?.docId===c.docId,status=stateLabel(c);
   const cls=status.type==='done'?'done':status.type==='missing'?'missing':status.type;
   return `<button class="class${isSel?' selected':''}" type="button" data-id="${esc(c.docId)}"><div class="fi-v6-class-name"><strong>${esc(c.namaKelas)}</strong><small>${Number.isInteger(c.jumlahMurid)?c.jumlahMurid+' orang':(p06r3Row(c)||p04ClassSummary(c))?.total?((p06r3Row(c)||p04ClassSummary(c)).total+' orang'):'—'}</small></div><div class="fi-v6-class-status"><span class="pill ${cls}">${esc(status.label)}</span>${status.detail?`<small>${esc(status.detail)}</small>`:''}</div><span class="fi-v6-class-arrow" aria-hidden="true">›</span></button>`;
 }).join('')||'<div class="empty">Tiada kelas sepadan.</div>';
 $('classes').querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.id)));
}
function render(){
 if(p06r3Readonly){p06r3RenderReadOnly();return;}
 if(!selected&&mode==='semakan'&&index?.calendarState==='NON_SCHOOL'&&index.guruClassNavigation===true&&r43ScopeValid()){$('student-title').textContent='Semakan Kehadiran';$('details').innerHTML='<div class="empty">Pelantikan Guru Kelas disahkan. Semakan harian dibuka pada hari persekolahan.</div>';return;}
 if(!selected){$('student-title').textContent='Kehadiran Kelas';$('details').innerHTML='<div class="empty">Pilih kelas untuk memaparkan senarai murid.</div>';return;}
 $('student-title').textContent=selected.namaKelas;
 if(!rosterReady||!recordReady){$('details').innerHTML=sica3Spinner();return;}
 const students=Array.isArray(roster?.murid)?roster.murid:[];
 const n=students.length,k=absent.size,locked=p06r41Locked()||!r43ClassValid()||fastSelected&&!r124LiveView;
 const editor=record?.updatedByEmail||'',version=record?.version||0;
 const editorDisplay=(str(teacher?.profile?.email).toLowerCase()===str(editor).toLowerCase() ? (teacher?.profile?.namaPenuh||teacher?.profile?.namaSamaran||'Guru').split(/\s+/)[0].toLocaleLowerCase('ms').replace(/^./,c=>c.toLocaleUpperCase('ms')) : editor.replace(/^g-[^@]+@.*/, 'guru lain')); 
 const status=record?`Rekod dikemas kini oleh ${esc(editorDisplay)}.`:'Belum direkod. Murid dianggap hadir hanya selepas pengesahan disimpan.';
 const metrics=`<div class="metrics" data-fi-layout-stats="auto"><div class="metric" data-fi-stat-item><strong>${n}</strong>Jumlah Murid</div><div class="metric" data-fi-stat-item><strong id="metric-present">${n-k}</strong>Anggaran Hadir</div><div class="metric" data-fi-stat-item><strong id="metric-absent">${k}</strong>Tidak Hadir</div></div>`;
 const declaration=p06r4NoticeCurrent();
 const list=students.map((m,i)=>`<label class="student ${absent.has(m.idMurid)?'missing':''}" data-name="${esc(str(m.namaMurid).toLocaleLowerCase('ms'))}"><input type="checkbox" data-pupil="${esc(m.idMurid)}" ${absent.has(m.idMurid)?'checked':''} ${saving||locked||index?.writeEnabled===false?'disabled':''}><span class="student-number">${i+1}</span><div><div class="name">${esc(m.namaMurid)}</div>${declaration?.items.has(m.idMurid)?`<small class="p06r4-parent-label">${esc(declaration.items.get(m.idMurid).label)}${declaration.items.get(m.idMurid).type==='ABSENT'?(declaration.items.get(m.idMurid).hasEvidence===true?' · Dokumen diterima':declaration.items.get(m.idMurid).hasEvidence===false?' · Tiada dokumen dilampirkan':' · Status bukti belum disemak'):''}${record&&!record.absentIds.includes(m.idMurid)&&declaration.items.get(m.idMurid).type==='ABSENT'?' · Makluman, rekod rasmi kekal':''}</small>`:''}</div></label>`).join('');
 $('details').innerHTML=`<div class="muted fi-attendance-status-notice ${record?'is-saved':'is-unrecorded'}">${esc(status)}${roster?.fixture?' · 30 murid rekaan (ujian sahaja)':''}</div>${r43StatusNotice()}${metrics}${r42NoticePending?'<p class="muted" role="status">Makluman Parent sedang disemak…</p>':''}${declaration?.unavailable?'<p class="muted">Makluman Parent belum dapat disahkan. Sahkan keadaan murid secara manual atau Muat Semula kelas.</p>':''}<input class="search" id="pupil-search" placeholder="Cari nama murid" aria-label="Cari murid"><div class="student-list">${list}</div>${declaration?.items.size?'<div class="p06r41-parent-files">'+(index?.authority42?'<button class="btn" type="button" id="r42-parent-details">Semak makluman / bukti</button>':'')+students.filter(m=>declaration.items.get(m.idMurid)?.hasEvidence===true&&Number.isSafeInteger(declaration.items.get(m.idMurid)?.revision)).map(m=>'<button class="btn" type="button" data-parent-file="'+esc(m.idMurid)+'">Muat turun '+(declaration.items.get(m.idMurid).evidenceKind==='SURAT'?'surat':'bukti')+' · '+esc(m.namaMurid)+'</button>').join('')+'</div>':''}<div class="footer"><label class="ack"><input id="confirm" type="checkbox" ${ack?'checked':''} ${saving||locked||r42NoticePending||index?.writeEnabled===false?'disabled':''}> Saya mengesahkan kehadiran kelas ini untuk ${esc(humanDate(dateValue()))}.</label><button class="btn primary" id="save" type="button" ${ack&&!saving&&!locked&&!r42NoticePending&&index?.writeEnabled!==false?'':'disabled'}>${p06r41Locked()?'Dibuka 7.00 pagi':locked?'Sahkan semula akses':index?.writeEnabled===false?'Mod Bacaan Sahaja':record?'Simpan Pembetulan':'Sahkan Kehadiran'}</button></div>`;
 $('details').querySelectorAll('[data-pupil]').forEach(i=>i.addEventListener('change',()=>{
   i.checked?absent.add(i.dataset.pupil):absent.delete(i.dataset.pupil);dirty=true;
   i.closest('.student').classList.toggle('missing',i.checked);
   // Warna baris dan tanda semak sudah mencukupi; tiada label status berulang.
   $('metric-present').textContent=n-absent.size;$('metric-absent').textContent=absent.size;drawClasses();
 }));
 $('pupil-search').addEventListener('input',e=>{const q=str(e.target.value).toLocaleLowerCase('ms');$('details').querySelectorAll('[data-name]').forEach(el=>{el.hidden=!el.dataset.name.includes(q);});});
 $('confirm').addEventListener('change',e=>{ack=e.target.checked;$('save').disabled=!ack||saving||r42NoticePending||p06r41Locked()||!r43ClassValid()||fastSelected&&!r124LiveView||index?.writeEnabled===false;});
 $('save').addEventListener('click',save);
 $('details').querySelectorAll('[data-parent-file]').forEach(b=>b.onclick=()=>p06r41ParentFile(b));$('r42-parent-details')?.addEventListener('click',r42Details);
}
async function p06r41ParentFile(btn){const id=btn.dataset.parentFile,item=p06r4NoticeCurrent()?.items.get(id),date=dateValue(),classDocId=selected?.docId,ep=attEpoch,seq=loadSeq;if(!item?.hasEvidence||!Number.isSafeInteger(item.revision)||!p06r4Auto()||!classDocId)return;const current=()=>ep===attEpoch&&seq===loadSeq&&date===dateValue()&&selected?.docId===classDocId&&!document.hidden&&h05Active()&&!p06r3Readonly;btn.disabled=true;try{const r=await attApi('attRead',{date,classDocId,p04Attendance:true,p06R4Auto:true,p04EvidenceId:id}),f=r.parentDeclarations?.file;if(!current())return;if(f?.id!==id||f.revision!==item.revision||!['application/pdf','image/jpeg'].includes(f.mime)||typeof f.data!=='string'||f.data.length>120000||!/^[A-Za-z0-9+/]+={0,2}$/.test(f.data))throw Error('Bukti berubah. Muat semula kelas.');const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data),x=>x.charCodeAt(0))],{type:f.mime})),a=document.createElement('a');a.href=url;a.download=(f.kind==='SURAT'?'Surat-Penjaga':'Bukti')+'-'+date+(f.mime==='application/pdf'?'.pdf':'.jpg');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){if(current())message('Dokumen belum dapat disahkan. '+e.message,true);}finally{if(btn.isConnected)btn.disabled=false;}}
function ready(){
 if(rosterReady&&recordReady){loading(false);drawClasses();render();}
}
function choose(id,forceAPI=false){
 const key=r43Key(id)+'|'+mode;if(r43ClassTask?.key===key){r43Diag('choose','INFLIGHT_HIT');return r43ClassTask.task;}
 const task=r43ChooseCore(id,forceAPI);r43ClassTask={key,task};const clear=()=>{if(r43ClassTask?.task===task)r43ClassTask=null;};task.then(clear,clear);return task;
}
async function r43ChooseCore(id,forceAPI=false){
 if(saving||sicaGatePaint())return;if(!sim123Page&&sicaEmbedded()&&!sicaIdentityCurrent()){r43Invalidate();return;}r43ExpireScope();if(h05IndexTask){message('Skop kelas sedang disahkan. Cuba semula selepas senarai siap.');return;}if(mode==='semakan'&&p06r2Admin&&(p06r3Past()||!(index?.classes||[]).some(c=>c.docId===id&&(c.review===true||c.reviewWrite===true))))return p06r3AdminChoose(id,forceAPI);if(!classes().some(c=>c.docId===id))return;if(!r43ScopeValid()){message('Skop kelas perlu disahkan. Tekan Muat Semula.',true);return;}if(!forceAPI&&!p06r3Readonly&&selected?.docId===id&&r43ClassValid()){mobileStudents(true);r43Diag('choose','CLASS_CACHE_HIT');return;}p06r3Readonly=false;if(!forceAPI&&!dirty&&fastSelected&&r124LiveView&&performance.now()-r124ViewAt<15000&&fastDeadline>performance.now()&&selected?.docId===id&&rosterReady&&recordReady){mobileStudents(true);attPerf('choose','SCOPED_LISTENER_READY',performance.now());return;}if(!forceAPI&&!dirty&&combinedClass===id&&performance.now()<combinedUntil&&selected?.docId===id&&rosterReady&&recordReady){combinedClass=null;combinedUntil=0;mobileStudents(true);return;}combinedClass=null;combinedUntil=0;if(dirty&&!await p06r41Confirm('Perubahan belum disimpan. Buka semula kelas?'))return;
 const c=classes().find(x=>x.docId===id);if(!c)return;if(r4Draft&&r4Draft.id!==id){if(!await p06r41Confirm('Draf kelas terdahulu belum disimpan. Tukar kelas?'))return;r4DraftClear();}if(forceAPI){r43NoticeAttempts.delete(r43Key(id));r42StopNotice();r124StopView();}
 r42StopNotice();r124StopView();const t0=performance.now(),seq=++loadSeq,epoch=attEpoch,date=dateValue();r43ClassUntil=0;fastSelected=false;p06r4NoticeClear();selected=c;roster=null;record=null;rosterReady=recordReady=false;dirty=false;ack=false;absent.clear();mobileStudents(true);drawClasses();render();
 loading(true,'Membuka '+c.namaKelas,'Mengesahkan skop kelas dan rekod…');message('');
 try{let r=null;if(!sim123Page&&index?.authority42&&fastIds.has(id)&&performance.now()<fastDeadline)r=await fastRead(date,id);
 let direct=!!r;if(seq!==loadSeq||epoch!==attEpoch||date!==dateValue())return;
 if(!r&&!r43Visible()){loading(false);$('details').innerHTML='<div class="empty">Pengesahan kelas ditangguhkan semasa beralih paparan. Tekan Muat Semula untuk meneruskan.</div>';message('Kelas belum disahkan. Muat Semula untuk meneruskan.');return;}if(!r)r=await attApi('attRead',{date,classDocId:id,fastR4:false,p04Attendance:p06r4Auto(),p06R4Auto:p06r4Auto(),p06R42Seed:p06r4Auto(),sicaRecovery:!sim123Page&&p06r4Auto()});
 if(seq!==loadSeq||epoch!==attEpoch||date!==dateValue())return;if(direct&&performance.now()>=fastDeadline)throw Error('AUTORITI_TAMAT');fastSelected=direct;attPerf('choose',direct?'FIRESTORE_AUTHORITY':'API_FALLBACK',t0);if(!direct&&['PUBLISHED','REUSED','HOLD'].includes(r.viewRecovery))attPerf('recovery','VIEW_'+r.viewRecovery,t0);
 if(!direct&&!sim123Page){r43ClassUntil=Math.min(Math.min(Date.now(),Number(r.serverNowMs)||Date.now())+300000,r43IdentityUntil(),index.authority42?Date.now()+Math.max(0,fastDeadline-performance.now()):r43IndexUntil);if(r43ClassUntil<=Date.now())throw Error('AUTORITI_TAMAT');r43ArmScope();}roster=r.roster;record=r.record;absent=new Set(record?.absentIds||[]);rosterReady=recordReady=true;r42NoticePending=direct&&p06r4Auto();if(!direct)p06r4NoticeApply(r,!r4Draft);
 if(r4Draft){const d=r4Draft;r4DraftClear();if(d.epoch===attEpoch&&d.date===date&&d.id===id&&d.until>performance.now()&&d.revision===roster.revision&&d.version===(record?.version||0)&&d.ids.every(x=>roster.murid.some(m=>m.idMurid===x))){absent=new Set(d.ids);dirty=true;ack=false;message('Draf dipulihkan selepas pengesahan akses. Sila semak dan sahkan semula.');}else message('Draf tamat atau rekod berubah. Semak semula kehadiran sebelum menyimpan.',true);}
 p06r3SetStatus(date,id,record);ready();if(fastSelected){if(!stopRoster)r124WatchView(date,id,seq,epoch);r42WatchNotice(date,id,seq,epoch);}
 }catch(e){if(seq!==loadSeq||epoch!==attEpoch)return;loading(false);attPerf('choose','CLASS_HOLD',t0);message('Kelas belum dapat dibuka. Sila muat semula.',true);$('details').textContent='Sila muat semula. Jangan anggap kehadiran sudah direkod.';}
}
async function save(){
 if(p06r41Locked()){message("Pengisian dibuka pada pukul 7.00 pagi (MYT).",true);return;}
 if(p06r3Readonly||p06r3Past()||saving||r42NoticePending||!r43ClassValid()||fastSelected&&!r124LiveView||!ack||!rosterReady||!recordReady||!teacher||!selected||index?.writeEnabled===false)return;if(fastSelected&&performance.now()>=fastDeadline){fastExpire();return;}
 const c=selected,date=dateValue(),epoch=attEpoch,seq=loadSeq,ids=[...absent].sort(),expectedVersion=sim123Page?(roster?.simRevision||0):(record?.version||0);
 if(date!==dateMY()){message('Pemulihan hanya hari semasa.',true);return;}
 const tSave=performance.now();saving=true;render();loading(true,'Menyimpan Kehadiran','Pengesahan rasmi dan audit…');
 try{const r=await attApi('attSave',{date,classDocId:c.docId,absentIds:ids,expectedVersion,rosterRevision:roster.revision,confirm:true,fastR4:true});
 if(epoch!==attEpoch||seq!==loadSeq||date!==dateValue())return;
 if(r.record?.version!==expectedVersion+1||r.record.total!==roster.murid.length||(!sim123Page&&(!Array.isArray(r.record.absentIds)||JSON.stringify([...r.record.absentIds].sort())!==JSON.stringify(ids)||r.record.present!==roster.murid.length-ids.length||r.rosterRevision!==roster.revision)))throw Error('RESPONS_TIDAK_SEPADAN_SEMAK_REKOD');
 attPerf('save','API_CONFIRMED',tSave);p06r4EvidenceClear();record=r.record;if(sim123Page)roster=r.roster;dirty=false;ack=false;absent=new Set(record.absentIds);p06r3SetStatus(date,c.docId,record);drawClasses();message('');popup(c.namaKelas,record.absentIds.length,record.total);
 }catch(e){if(epoch===attEpoch&&seq===loadSeq){attPerf('save','API_HOLD',tSave);r124StopView();ack=false;if(e.message==='BB0106_ATT_BEFORE_0700'){message('Pengisian dibuka pada pukul 7.00 pagi (MYT).',true);}else if(e.message==='BB0106_BUSY_BEFORE_WRITE'){message('Fi-Sync sedang sibuk. Tiada simpanan dibuat; pilihan murid dikekalkan. Sahkan semula untuk mencuba lagi.',true);}else if(e.message==='BB0106_RECOVERY_HOLD'){index.writeEnabled=false;message('Mod bacaan sahaja. Simpanan belum diaktifkan.',true);}else{recordReady=false;message('Simpanan belum disahkan. Muat semula rekod sebelum mencuba lagi. '+e.message,true);}}}
 finally{if(epoch===attEpoch&&seq===loadSeq){saving=false;loading(false);render();}}
}

let p06r3LastDate='';
async function setDate(){
 const next=$('date').value,old=p06r3LastDate||dateMY();if(saving||dirty&&!await p06r41Confirm('Perubahan belum disimpan. Tukar tarikh?')){$('date').value=old;return;}
 if(mode==='bukti'){$('date').value=old;return;}
 const date=mode==='semakan'&&p06r2Admin&&dateValid(next)&&next>=p06r3Min()&&next<=dateMY()?next:dateMY();$('date').value=date;$('date').min=mode==='semakan'&&p06r2Admin?p06r3Min():dateMY();$('date').max=dateMY();p06r3LastDate=date;
 p06r3ResetAdmin();r43ClearCache();cache.clear();fastClear();++r42IndexGeneration;h05IndexTask=false;r42AttemptKey='';++loadSeq;selected=null;roster=null;record=null;rosterReady=recordReady=false;dirty=false;ack=false;absent.clear();mobileStudents(false);index=null;drawClasses();render();sicaGatePaint();void startIndex();
}
let h05IndexTask=false,r42IndexGeneration=0;let sica3IndexTask=null;
function r42ValidClasses(a,max){return Array.isArray(a)&&a.length<=max&&new Set(a.map(c=>c.docId)).size===a.length&&a.every(c=>/^c_[a-f0-9]{32}$/.test(c.docId)&&typeof c.namaKelas==='string'&&typeof c.idKelas==='string');}
function startIndex(force=false,identityFresh=false){
 const key=r42Key()+'|'+mode;if(sica3IndexTask?.key===key&&h05IndexTask&&sica3IndexTask.generation===r42IndexGeneration)return sica3IndexTask.task;
 const task=sica3StartIndexCore(force,identityFresh);const generation=r42IndexGeneration;sica3IndexTask={key,generation,task};const clear=()=>{if(sica3IndexTask?.task===task)sica3IndexTask=null;};task.then(clear,clear);return task;
}
async function sica3StartIndexCore(force=false,identityFresh=false){
 if(sicaGatePaint())return;
 if(!user||!teacher||saving||!h05Active()||document.hidden||h05IndexTask)return;
 const key=r42Key();if(!force&&r42AttemptKey===key){r43Diag('list','SCOPE_CACHE_OR_ATTEMPT_HIT');return;}r42AttemptKey=key;h05IndexTask=true;
 const recover=r4Draft&&r4Draft.epoch===attEpoch&&r4Draft.date===dateValue()&&r4Draft.until>performance.now()?r4Draft:null;fastClear();if(recover){r4Draft=recover;r4DraftTimer=setTimeout(r4DraftClear,Math.max(1,recover.until-performance.now()));}p06r2AdminClear();r43ClearCache();p06r3Readonly=false;p06r3SummaryClear();p06r3AdminList=null;cache.clear();const t0=performance.now(),epoch=attEpoch,date=dateValue(),generation=++r42IndexGeneration;
 ++loadSeq;index=null;selected=null;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();render();drawClasses();loading(true,'Menyediakan Senarai Kelas','Mengesahkan jadual dan pelantikan hari ini…');
 const current=()=>epoch===attEpoch&&generation===r42IndexGeneration&&date===dateValue();
 const usable=()=>current()&&(sim123Page||r43Session());
 let finished=false;const finish=()=>{finished=true;loading(false);notifyParent('semakmur-fi-attendance-ready');};
 try{
  // Manual refresh re-reads own identity proof; ordinary module open reuses the verified profile/role.
  if(!sim123Page){if(force&&!identityFresh||!sicaIdentityCurrent()){if(!await sicaIdentity()||!usable())throw Error('AUTORITI_BELUM_DISAHKAN');}if(!p06r2Admin&&date!==dateMY())throw Error('AUTORITI_TARIK_BALIK');}
  // One direct authority read. Admin overview is independent and may appear first.
  const ownTask=!sim123Page&&date===dateMY()?read125Attendance(date):Promise.resolve(null);
  let combinedOwn=null;
  if(mode==='semakan'&&p06r2Admin){const own=await ownTask;if(!usable())return;let ar=own?.adminOverview;
   if(ar){try{p06r3ApplySummary(ar,date,ar.classes);}catch(_){ar=null;}}
   if(!ar)ar=await attApi('attAdminList',{date,p04Attendance:true,sicaOwnScope:!own&&date===dateMY(),metadataOnly:true});if(!usable())return;
   if(ar.date!==date||ar.writeEnabled!==false||!r42ValidClasses(ar.classes,100))throw Error('Senarai Admin tidak sah');
   p06r3ApplySummary(ar,date,ar.classes);p06r3AdminList=ar;p06r2AdminLease(ar);if(!own&&ar.ownScope?.today===date&&ar.ownScope.calendarState===ar.calendarState&&typeof ar.ownScope.writeEnabled==='boolean'&&r42ValidClasses(ar.ownScope.classes,100)&&ar.ownScope.classes.every(c=>ar.classes.some(a=>a.docId===c.docId&&a.idKelas===c.idKelas))){combinedOwn=ar.ownScope;}drawClasses();attPerf('list',ar.sicaDirect?'ADMIN_DIRECT_SCOPE':'ADMIN_SCOPE_READY',t0);finish();message('Senarai kelas tersedia. Skop pengisian sedang disahkan.');
   if(date!==dateMY()||ar.calendarState!=='SCHOOL'){index={classes:[],writeEnabled:false,r4:false,calendarState:ar.calendarState};r43IndexUntil=ar.leaseUntil;r43ArmScope();updateReviewAccess();message(ar.calendarState==='NON_SCHOOL'?'Bukan Hari Persekolahan':ar.calendarState==='UNKNOWN'?'Takwim belum disahkan':'Rekod sejarah · Bacaan sahaja');return;}
  }
  let res=await ownTask;if(!usable())return;if(res?.calendarState==='NON_SCHOOL'&&!p06r2Admin)res=null;if(!res&&combinedOwn){res=combinedOwn;attPerf('list','COMBINED_SERVER_SCOPE',t0);}
  if(!res){res=await attApi('attList',{date,fastPilot:false,fastR4:false,includeOwnClass:false,p04Attendance:p06r3Local(),p06R4Auto:p06r4Auto(),sicaRecovery:!sim123Page&&['http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin)});
   if(!usable())return;if(['PUBLISHED','REUSED','HOLD'].includes(res.scopeRecovery))attPerf('recovery','SCOPE_'+res.scopeRecovery,t0);if(['PUBLISHED','REUSED'].includes(res.scopeRecovery)&&date===dateMY()&&r43Visible()){const repaired=await read125Attendance(date);if(!usable())return;if(repaired?.authority42){res=repaired;attPerf('recovery','SCOPE_RESTORED',t0);}else attPerf('recovery','SCOPE_STILL_HOLD',t0);}
  }
  if(!usable())return;if(!sim123Page&&!r42ValidClasses(res.classes,100)||sim123Page&&!Array.isArray(res.classes))throw Error('Senarai kelas tidak sah');if(!sim123Page&&p06r3Local()&&!res.classes.every(c=>typeof c.teaching==='boolean'&&typeof c.review==='boolean'&&typeof c.reviewWrite==='boolean'))throw Error('SCOPE_PURPOSE_METADATA_PENDING');
  const ttl=Number.isFinite(res.authorityUntil)?Math.min(1200000,res.authorityUntil-Date.now()):Math.min(1200000,Number(res.fastTtlMs)||0)-Math.ceil(performance.now()-t0);
  index={classes:res.classes,writeEnabled:res.writeEnabled===true,r4:res.authority42===true,authority42:res.authority42===true&&ttl>0,calendarState:res.calendarState||p06r3AdminList?.calendarState,guruClassNavigation:res.calendarState==='NON_SCHOOL'&&res.guruClassNavigation===true,p04Summaries:p04Summaries(res,date)};if(!index.authority42&&!sim123Page){r43IndexUntil=Math.min(Math.min(Date.now(),Number(res.serverNowMs)||Date.now())+300000,r43IdentityUntil());if(r43IndexUntil<=Date.now()){index=null;throw Error('AUTORITI_TAMAT');}r43ArmScope();}
  if(index.authority42&&Array.isArray(res.fastClassIds))r4Arm(res.fastClassIds,ttl,res.classes);
  attPerf('list',index.authority42?'FIRESTORE_AUTHORITY':combinedOwn?'COMBINED_SCOPE_READY':'API_FALLBACK',t0);guruKelas=resolveGuruClass();updateReviewAccess();drawClasses();finish();
  message(res.calendarState==='NON_SCHOOL'?'Bukan Hari Persekolahan':classes().length?(sim123Page?'MOD UJIAN · Tarikh daripada Dashboard Guru.':''):'Tiada kelas yang layak untuk operasi ini pada tarikh tersebut.');
 if(!p06r3Local()&&!selected&&mode==='rekod'&&res.today===date&&date===dateMY()&&res.initial){const x=res.initial,c=classes().find(k=>k.docId===x.classDocId&&k.review===true);
  if(c&&Array.isArray(x.roster?.murid)&&typeof x.roster.revision==='string'&&(x.record===null||Number.isSafeInteger(x.record?.version))){selected=c;roster=x.roster;record=x.record;r43ClassUntil=Math.min(Date.now()+300000,r43IndexUntil);r43ArmScope();combinedClass=c.docId;combinedUntil=performance.now()+15000;rosterReady=recordReady=true;dirty=ack=false;absent=new Set(record?.absentIds||[]);p06r3SetStatus(date,c.docId,record);ready();attPerf('initial','COMBINED_OWN_CLASS',t0);}}
  if(mode==='semakan'&&!p06r2Admin&&r43Visible()){const c=resolveGuruClass();if(c){h05IndexTask=false;void choose(c.docId);}}
  // Summary from the warm scope is used without an extra API. Otherwise one bounded request, outside initial loading.
  // No automatic summary request: load selected class only.
 }catch(e){if(!current())return;loading(false);notifyParent('semakmur-fi-attendance-error');attPerf('list','SCOPE_HOLD',t0);message('Senarai kelas belum dapat disahkan. Sila muat semula.',true);}
 finally{if(generation===r42IndexGeneration){h05IndexTask=false;drawClasses();if(current()&&!finished&&!index){loading(false);notifyParent('semakmur-fi-attendance-error');}if(current()&&p06r3Readonly&&rosterReady&&recordReady)render();}}
}

function r43Invalidate(){
 if(sim123Page||!user)return;
 sica2EvidenceClass='';sica2EvidenceClassScope=null;sicaScopeVersion=null;++attEpoch;++loadSeq;++r42IndexGeneration;h05IndexTask=false;r42AttemptKey=r42Key();p06r4EvidenceClear();p06r4NoticeClear();p06r3ResetAdmin();r43ClearCache();r43ApiTasks.clear();closeListeners();fastClear();index=null;selected=null;roster=record=null;rosterReady=recordReady=dirty=ack=saving=false;absent.clear();cache.clear();teacher=null;r42Role=null;p06r2Admin=p06r4RoleGpk=false;canReview=false;$('fi-semakan-content').textContent='';$('fi-attendance-tabs').hidden=true;mobileStudents(false);drawClasses();render();loading(false);message('Autoriti akaun berubah atau belum dapat disahkan. Muat Semula untuk mengesahkan akses.',true);
}
function r43RefreshIdentity(){if(r43IdentityTask)return r43IdentityTask;const task=r43RefreshIdentityCore();r43IdentityTask=task;const clear=()=>{if(r43IdentityTask===task)r43IdentityTask=null;};task.then(clear,clear);return task;}
async function r43RefreshIdentityCore(){
 if(!user||!r43Session()||sim123Page)return false;
 const ep=attEpoch,uid=user.uid;try{if(sicaEmbedded()){const ctx=await window.parent.FiDashboard.identityRead(uid,window);return ep===attEpoch&&uid===user?.uid&&r43Session()&&sicaInstallIdentity(ctx);}const [p,r]=await Promise.all([getDocFromServer(doc(db,'semakmur_dashboard_fi',uid)),getDocFromServer(doc(db,'semakmur_fi_keberadaan_roles',uid))]);if(ep!==attEpoch||uid!==user?.uid||!r43Session())return false;const pd=p.data(),rd=r.data();if(!p.exists()||pd.active!==true||pd.ownerEmail!==user.email||pd.profile?.email!==user.email||!r.exists()||rd.active!==true||rd.ownerEmail!==user.email||!Array.isArray(rd.roles))throw Error('AUTORITI_TAMAT');const checked=pd.securityCheckedAt?.toMillis?.(),rc=rd.securityCheckedAt?.toMillis?.(),pe=pd.securityValidUntil?.toMillis?.(),re=rd.securityValidUntil?.toMillis?.(),now=Date.now();if(![checked,rc,pe,re].every(Number.isSafeInteger)||checked!==rc||checked>now||Math.min(pe,re)<=now||Math.max(pe,re)>checked+2700000)throw Error('AUTORITI_TAMAT');teacher=pd;r42Role=rd;p06r2Admin=p06r3Local()&&rd.roles.some(x=>['ADMIN_SISTEM','GPK','GB'].includes(x));p06r4RoleGpk=p06r3Local()&&rd.roles.includes('GPK');return true;}catch(_){if(ep===attEpoch)message('Autoriti belum dapat disahkan.',true);return false;}
}
let sicaResumeEpoch=-1;
async function sicaResume(){if(sicaGate()||!r43Visible()||!user||saving)return;if(!teacher){if(sicaResumeEpoch===attEpoch)return;sicaResumeEpoch=attEpoch;const ep=attEpoch;if(!await r43RefreshIdentity()||ep!==attEpoch)return;$('date').min=mode==='semakan'&&p06r2Admin?p06r3Min():dateMY();if(!p06r2Admin)$('date').value=dateMY();}if(!sicaGatePaint()&&!index&&!(mode==='semakan'&&p06r3AdminList)&&!h05IndexTask){r42AttemptKey='';void startIndex();}}
function r43Navigation(){
 const active=r43Visible();if(active===r43Active)return;r43Active=active;
 if(!active){p06r4EvidenceClear();r42StopNotice();r124StopView();ack=false;if(!saving&&selected&&rosterReady&&recordReady&&!p06r3Readonly)render();return;}
 if(sicaGatePaint()||!user)return;if(!teacher){if(!sim123Page)void sicaResume();return;}
 if(!sim123Page&&sicaEmbedded()&&!sicaIdentityCurrent()){r43Invalidate();return;}
 r43AdminSweep();r43ExpireScope();
 if(mode==='bukti'){void p06r4EvidenceLoad();return;}
 if(!index&&!(mode==='semakan'&&p06r3AdminList)&&!h05IndexTask&&!saving){if(!r42AttemptKey)void startIndex();return;}
 if(selected&&r43ClassValid()){r43Diag('resume','CLASS_CACHE_HIT');if(fastSelected&&!stopRoster){r124WatchView(dateValue(),selected.docId,loadSeq,attEpoch);r42WatchNotice(dateValue(),selected.docId,loadSeq,attEpoch);}render();}
 else r43Diag('resume',r43ScopeValid()||p06r3AdminList?.leaseUntil>Date.now()?'SCOPE_CACHE_HIT':h05IndexTask?'SCOPE_INFLIGHT':'SCOPE_NOT_READY');
 if(!p06r3Readonly&&!fastSelected&&r43ClassValid())void p06r4ForegroundNotices();
 notifyParent('semakmur-fi-attendance-ready');reportAttendanceSection();mobileStudents(document.body.classList.contains('fi-view-students')&&!!selected);
}
function init(){
 $('date').value=dateMY();p06r3LastDate=dateMY();$('date').min=dateMY();$('date').max=dateMY();$('date').addEventListener('change',setDate);sicaGatePaint();
 $('tab-rekod').addEventListener('click',()=>tabSelect('rekod'));$('tab-semakan').addEventListener('click',()=>tabSelect('semakan'));$('tab-bukti').addEventListener('click',()=>tabSelect('bukti'));$('p06r4-evidence-date').addEventListener('change',()=>{p06r4EvidenceClear();void p06r4EvidenceLoad();});$('p06r4-evidence-window').addEventListener('change',()=>{p06r4EvidenceClear();void p06r4EvidenceLoad();});$('p06r4-evidence-refresh').addEventListener('click',()=>{p06r4EvidenceClear();void p06r4EvidenceLoad();});
 $('fi-v6-top-back')?.addEventListener('click',()=>mobileStudents(false));
 window.addEventListener('message',e=>{
   if(e.origin!==location.origin||e.source!==window.parent)return;
   if(e.data?.type==='semakmur-fi-attendance-invalidate'&&e.data.uid===user?.uid){r43Invalidate();return;}
   if(e.data?.type==='semakmur-fi-back-to-classes')mobileStudents(false);
   if(e.data?.type==='semakmur-fi-back-to-record'&&mode==='semakan')tabSelect('rekod');
   if(e.data?.type==='semakmur-fi-request-screen'){reportAttendanceSection();mobileStudents(document.body.classList.contains('fi-view-students')&&!!selected);}
 });
 $('fi-confirm-close').addEventListener('click',()=>{$('fi-confirm-dialog').hidden=true;});
 $('refresh').addEventListener('click',async()=>{if(sicaGatePaint())return;if(!teacher){if(await r43RefreshIdentity()){r42AttemptKey='';$('date').min=mode==='semakan'&&p06r2Admin?p06r3Min():dateMY();if(!p06r2Admin)$('date').value=dateMY();await startIndex(true,true);}return;}if(dirty&&!await p06r41Confirm('Perubahan belum disimpan. Muat semula?'))return;if(mode==='semakan'&&p06r2Admin&&!p06r3AdminList||!p06r3Readonly&&!r43ScopeValid())startIndex(true);else if(selected&&(index||p06r3AdminList))choose(selected.docId,true);else startIndex(true);});
 $('class-search')?.addEventListener('input',drawClasses);
 if(!window.SeMAKMURFirebasePilotConfig?.projectId){loggedOut('Konfigurasi Firebase tiada.');return;}
 fbApp=initializeApp(window.SeMAKMURFirebasePilotConfig,'semakmur-fi-dashboard');auth=getAuth(fbApp);db=getFirestore(fbApp);
 loading(true,'Memuatkan…','Sila tunggu sebentar.');
 onAuthStateChanged(auth,async u=>{
   sica2EvidenceClass='';sica2EvidenceClassScope=null;sicaScopeVersion=null;p06r4EvidenceClear();p06r4NoticeClear();p06r4RoleGpk=false;$('fi-bukti-panel').hidden=true;$('tab-bukti').hidden=true;p06r3ResetAdmin();r43ClearCache();r43ApiTasks.clear();p06r2Admin=false;r42Role=null;r42AttemptKey='';++r42IndexGeneration;h05IndexTask=false;$('date').value=dateMY();$('date').min=dateMY();p06r3LastDate=dateMY();closeListeners();fastClear();++attEpoch;++loadSeq;++statusSeq;saving=false;roster=null;record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();user=u;teacher=null;index=null;selected=null;canReview=false;cache.clear();render();drawClasses();$('fi-attendance-tabs').hidden=true;
   mode='rekod';document.body.classList.remove('sica2-own-review');$('fi-rekod-panel').hidden=false;$('fi-rekod-panel').style.display='';$('fi-semakan-panel').hidden=true;$('fi-semakan-panel').style.display='none';$('fi-semakan-content').textContent='';
   if(!u){loggedOut();return;}
   if(sim123Page){const c=sim123Context();if(!c){loggedOut('Konteks ujian tidak aktif.');return;}teacher={profile:{namaPenuh:'Staf ujian',email:''}};$('account').textContent='MOD UJIAN';startIndex();return;}
   try{
     const epoch=attEpoch;if(!await r43RefreshIdentity()||epoch!==attEpoch||u.uid!==user?.uid){if(epoch===attEpoch)loggedOut('Akaun atau autoriti staf belum dapat disahkan. Muat Semula Dashboard.');return;}
     $('date').min=mode==='semakan'&&p06r2Admin?p06r3Min():dateMY();$('account').textContent=teacher.profile?.namaSamaran||u.email||'Guru';$('fi-attendance-tabs').hidden=true;canReview=false;updateReviewAccess();if(!sicaGatePaint())startIndex();

   }catch(e){loading(false);notifyParent('semakmur-fi-attendance-error');message('Akaun belum dapat disahkan. Sila muat semula.',true);}
 },e=>loggedOut('Sesi belum dapat disahkan. Sila log masuk semula.'));
 // Both visibility and workspace mutations feed one edge-triggered controller.
 document.addEventListener('visibilitychange',r43Navigation);
 window.addEventListener('pagehide',()=>{p06r4EvidenceClear();p06r4NoticeClear();p06r3ResetAdmin();r43ClearCache();r43ApiTasks.clear();fastClear();++attEpoch;++loadSeq;roster=record=null;cache.clear();absent.clear();});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
 setInterval(()=>{r43ExpireScope();void r42RenewScope();},1000);
 if(h05Scope){const node=window.frameElement?.closest('[id$="-workspace"]');const observer=new parent.MutationObserver(r43Navigation);if(node)observer.observe(node,{attributes:true,attributeFilter:['hidden','class']});window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});}
 r43Navigation();
 let lastLock=sicaGate();setInterval(()=>{const locked=sicaGatePaint();if(lastLock!==locked){lastLock=locked;if(locked&&!saving)sicaGateClose();else if(!locked&&dateValue()===dateMY()&&r43Visible()&&!saving){void sicaResume();}}},1000);
 let today=dateMY();setInterval(()=>{const next=dateMY();if(h05Active()&&next!==today){const old=today;today=next;$('date').max=next;$('date').min=mode==='semakan'&&p06r2Admin?p06r3Min():next;if(mode==='rekod'||!p06r2Admin||$('date').value===old){$('date').value=next;setDate();}}},30000);
}
init();

/** P06-R3: use the existing class list and detail pane. Historical and review never write. */
function p06r3RenderReadOnly(){
 $('student-title').textContent=selected?.namaKelas||'Kehadiran Kelas';
 if(!recordReady){$('details').innerHTML=r43StatusNotice(true)+'<div class="empty">Memuatkan rekod rasmi…</div>';return;}
 if(!roster){$('details').innerHTML=r43StatusNotice(true)+'<div class="empty">Tiada rekod rasmi sejarah untuk disahkan.</div>';return;}
 const p=p06r41Declarations,items=new Map((p?.items||[]).map(x=>[x.id,x.type])),direct=r43AdminCache.get(r43Key(selected?.docId))?.response?.sicaDirect;
 const summary=record?record.present+'/'+record.total+' hadir'+p06r3Pct(record.present,record.total):roster.murid.length+' murid · Belum direkodkan';
 $('details').innerHTML=r43StatusNotice(true)+(r43AdminAt?'<p class="muted">Setakat semakan '+esc(new Date(r43AdminAt).toLocaleTimeString('ms-MY',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',minute:'2-digit'}))+' · Muat Semula untuk status terkini.</p>':'')+'<div class="review-summary">'+esc(summary)+' · Bacaan sahaja</div>'+(direct?'<p class="muted">'+(!p||p.unavailable?'Makluman penjaga belum dapat disahkan.':p.enabled?items.size+' makluman penjaga diterima.':'Makluman penjaga tidak diaktifkan.')+' Status dokumen belum disemak. <button class="btn" id="sica-admin-parent" type="button">Semak makluman dan dokumen</button></p>':p?.unavailable?'<p class="muted">Makluman penjaga belum dapat disahkan.</p>':p?.enabled?'<p class="muted">'+items.size+' makluman penjaga diterima · '+(p.items||[]).filter(x=>x.hasEvidence===true).length+' mempunyai dokumen</p>':'')+roster.murid.map((m,i)=>'<div class="review-pupil"><span class="student-number">'+(i+1)+'</span><strong>'+esc(m.namaMurid)+(items.has(m.idMurid)?'<small class="p06r4-parent-label">'+(items.get(m.idMurid)==='LATE'?'Makluman Lewat':'Makluman Tidak Hadir')+((p.items||[]).find(x=>x.id===m.idMurid)?.hasEvidence===true?' · Dokumen diterima':'')+'</small>':'')+'</strong><span class="review-status">'+(record?(record.absentIds.includes(m.idMurid)?'Tidak Hadir':'Hadir'):'Belum direkodkan')+'</span></div>').join('');
 $('sica-admin-parent')?.addEventListener('click',()=>choose(selected.docId,true));
}
async function sicaAdminRead(date,c,force){
 if(force||date!==dateMY()||!p06r3AdminList?.sicaDirect||!p06r3AdminList.classes.some(x=>x.docId===c.docId))return null;
 const until=Math.min(p06r3AdminList.leaseUntil,r43IdentityUntil());if(until<=Date.now())return null;
 const t0=performance.now();let timer;try{const snap=await Promise.race([getDocFromServer(doc(db,'semakmur_att_r4_view',date+'__'+c.docId)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('DIRECT_TIMEOUT')),3500);})]);
  if(!snap.exists()||snap.metadata.fromCache||snap.metadata.hasPendingWrites||Date.now()>=until){attPerf('attAdminRead','DIRECT_VIEW_NOT_READY',t0);return null;}
  const v=globalThis.FiOperationalReadCore?.view(snap.data(),date,c.docId,c.idKelas);if(!v){attPerf('attAdminRead','DIRECT_VIEW_INVALID',t0);return null;}
  attPerf('attAdminRead','ADMIN_DIRECT_VIEW',t0);return {date,classDocId:c.docId,writeEnabled:false,leaseUntil:until,roster:v.roster,record:v.record,declarations:null,sicaDirect:true};
 }catch(e){attPerf('attAdminRead',sicaDirectError(e),t0);return null;}finally{clearTimeout(timer);}
}
async function sicaAdminNotice(date,id,key,current){
 let timer;try{const snap=await Promise.race([getDocFromServer(doc(db,'semakmur_att_r42_notice',date+'__'+id)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('NOTICE_TIMEOUT')),3500);})]);if(!current()||!r43ClassValid())return;
 const r=snap.exists()&&!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites?r42NoticeDecode(snap.data(),date,id):null;
 const v=r?.parentDeclarations,p=v?{enabled:v.enabled,items:v.types.map(x=>({id:x.id,type:x.type})),evidenceUnknown:true}:{enabled:true,unavailable:true,items:[],evidenceUnknown:true};
 const entry=r43AdminCache.get(key);if(!entry?.response?.sicaDirect)return;entry.response.declarations=p;p06r41Declarations=p;render();
 }catch(_){/* Unknown is not zero. Manual authorized detail remains available. */}finally{clearTimeout(timer);}
}
async function p06r3AdminChoose(id,force=false){
 if(sicaGatePaint())return;
 if(!p06r2Admin||!r43Session()||saving||dirty&&!await p06r41Confirm('Perubahan belum disimpan. Buka rekod?'))return;
 const c=classes().find(x=>x.docId===id),date=dateValue();if(!c||!p06r3AdminList||p06r3AdminList.leaseUntil<=Date.now())return;
 if(p06r3AdminList.calendarState!=='SCHOOL'){message(p06r3AdminList.calendarState==='NON_SCHOOL'?'Bukan Hari Persekolahan':'Takwim belum disahkan',true);return;}
 const key=r43Key(id);if(force)r43AdminCache.delete(key);const hit=!force&&r43AdminEntry(id);if(hit&&p06r3Readonly&&selected?.docId===id&&r43ClassValid()){mobileStudents(true);r43Diag('attAdminRead','CLASS_CACHE_HIT');return;}r42StopNotice();r124StopView();fastSelected=false;r43ClassUntil=0;combinedClass=null;combinedUntil=0;r4DraftClear();++loadSeq;const seq=loadSeq,ep=attEpoch;selected=c;p06r3Readonly=true;r43AdminUntil=r43AdminAt=0;p06r41Declarations=null;roster=record=null;rosterReady=recordReady=dirty=ack=false;absent.clear();mobileStudents(true);drawClasses();render();
 const current=()=>ep===attEpoch&&seq===loadSeq&&p06r3Readonly&&p06r2Admin&&r43Session()&&selected?.docId===id&&dateValue()===date&&p06r3AdminList?.leaseUntil>Date.now();
 try{let r=hit?hit.response:await sicaAdminRead(date,c,force);if(!current())return;if(!r)r=await attApi('attAdminRead',{date,classDocId:id,p04Attendance:true});if(!current())return;if(r.date!==date||r.classDocId!==id||r.writeEnabled!==false||!Number.isFinite(r.leaseUntil)||r.leaseUntil<=Date.now()||r.leaseUntil>Date.now()+300000||(r.roster!==null&&!Array.isArray(r.roster?.murid)||r.record!==null&&(!Array.isArray(r.roster?.murid)||!Array.isArray(r.record?.absentIds))))throw Error('Respons rekod tidak sah');
 const until=Math.min(r.leaseUntil,p06r3AdminList.leaseUntil,r43IdentityUntil());if(until<=Date.now())throw Error('Akses tamat');r43AdminUntil=until;r43AdminAt=hit?hit.at:Date.now();if(!hit){while(r43AdminCache.size>=4)r43AdminCache.delete(r43AdminCache.keys().next().value);r43AdminCache.set(key,{response:r,until,at:r43AdminAt});}r43Diag('attAdminRead',hit?'CLASS_CACHE_HIT':'CLASS_CACHE_MISS');p06r2AdminLease(p06r3AdminList);record=r.record;roster=r.roster;p06r41Declarations=r.declarations;rosterReady=recordReady=true;p06r3SetStatus(date,id,record);drawClasses();render();if(r.sicaDirect&&!r.declarations&&r43Visible()&&!r43AdminCache.get(key)?.noticeAttempted){const entry=r43AdminCache.get(key);if(entry){entry.noticeAttempted=true;void sicaAdminNotice(date,id,key,current);}}
 }catch(e){if(current()){$('details').textContent='Rekod belum dapat disahkan: '+e.message;const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.textContent='Cuba semula';retry.onclick=()=>choose(id,true);$('details').append(retry);}}
}


/** Evidence tab: no prefetch, scoped date/class list, short-lived memory only. */
const p06r4EvidenceLabels={NO_REASON:'Belum maklum sebab',NO_EVIDENCE:'Tiada dokumen',PENDING:'Menunggu semakan',VERIFIED:'Disahkan',CORRECTION:'Perlu pembetulan'};
function p06r4EvidenceClear(){++p06r4EvidenceSeq;clearTimeout(p06r4EvidenceTimer);p06r4EvidenceCache=null;const e=$('p06r4-evidence-content');if(e)e.textContent='';}
let sica2EvidenceClass='',sica2EvidenceClassScope=null;
function sica2EvidenceWeeks(){const ctx=sicaEmbedded()?window.parent.FiIntelligentCore?.contextCurrent(user?.uid,window):null;const cal=ctx?.calendar;if(!cal||cal.date!==dateMY()||!Array.isArray(cal.weeks))return [];return cal.weeks.filter(x=>typeof x.id==='string'&&x.id&&dateValid(x.from)&&dateValid(x.to)&&x.from<=dateMY()&&x.from<=x.to&&x.to>=p06r3Min()&&Date.parse(x.to)-Date.parse(x.from)<=6*86400000);}
function sica2EvidenceWeek(){const el=$('p06r4-evidence-window'),weeks=sica2EvidenceWeeks();if(!weeks.length)return null;const old=el.value;if(el.dataset.weeks!==JSON.stringify(weeks)){el.replaceChildren();for(const x of weeks){const opt=document.createElement('option');opt.value=x.id;opt.textContent=/minggu/i.test(x.label)?x.label:'Minggu '+x.label;el.append(opt);}el.dataset.weeks=JSON.stringify(weeks);el.value=weeks.some(x=>x.id===old)?old:(weeks.find(x=>x.from<=dateMY()&&x.to>=dateMY())||weeks[weeks.length-1]).id;}return weeks.find(x=>x.id===el.value)||null;}
function p06r4EvidenceDate(){const wk=sica2EvidenceWeek();if(wk)return wk.to<dateMY()?wk.to:dateMY();return ''; }
function p06r4EvidenceWindow(){const wk=sica2EvidenceWeek(),date=p06r4EvidenceDate();return wk&&date?1+Math.round((Date.parse(date)-Date.parse(wk.from))/86400000):0;}
function p06r4EvidenceCurrent(seq,ep,date){return mode==='bukti'&&seq===p06r4EvidenceSeq&&ep===attEpoch&&r43Session()&&r43IdentityUntil()>Date.now()&&p06r4CanEvidence()&&!document.hidden&&h05Active()&&p06r4EvidenceDate()===date;}
function p06r4EvidenceLease(r){const ttl=Number(r.leaseUntil)-Date.now();if(!Number.isFinite(ttl)||ttl<=0||ttl>60000)throw Error('Akses dokumen tamat.');clearTimeout(p06r4EvidenceTimer);p06r4EvidenceTimer=setTimeout(()=>{p06r4EvidenceClear();if(mode==='bukti')$('p06r4-evidence-content').textContent='Akses semakan tamat. Tekan Muat Semula.';},ttl);}
async function p06r4EvidenceLoad(){
 if(sicaGate()||!p06r4CanEvidence()||mode!=='bukti'||document.hidden||!h05Active())return;
 const wk=sica2EvidenceWeek(),date=p06r4EvidenceDate(),ep=attEpoch,seq=++p06r4EvidenceSeq,el=$('p06r4-evidence-content'),weekEl=$('p06r4-evidence-week-wrap');
 if(!wk||!date){el.textContent='Minggu rasmi Takwim belum tersedia di CORE. Muat semula Dashboard.';return;}
 if(!p06r2Admin){const c=resolveGuruClass();if(!c){el.textContent='Kelas jagaan belum disahkan.';return;}weekEl.hidden=false;sica2EvidenceClass=c.docId;return p06r4EvidenceDetail(c.docId);}
 const key=user.uid+'|'+ep,old=sica2EvidenceClassScope;
 try{let r=old?.key===key&&old.until>Date.now()?old.data:null;
 if(!r){el.textContent='Memuatkan senarai kelas…';r=await attApi('attEvidenceList',{date,windowDays:p06r4EvidenceWindow(),weekId:wk.id,classOnly:true,p04Attendance:true});if(!p06r4EvidenceCurrent(seq,ep,date))return;if(r.enabled===false){el.textContent='Modul belum diaktifkan.';return;}if(r.date!==date||!Array.isArray(r.classes)||r.classes.length>100||r.classes.some(c=>!/^c_[a-f0-9]{32}$/.test(c.classDocId)||typeof c.name!=='string')||!Number.isFinite(r.leaseUntil)||r.leaseUntil<=Date.now()||r.leaseUntil>Date.now()+60000)throw Error('Senarai kelas tidak sah');sica2EvidenceClassScope={key,until:Math.min(r.leaseUntil,r43IdentityUntil()),data:r};}
 if(sica2EvidenceClass&&r.classes.some(c=>c.classDocId===sica2EvidenceClass)){weekEl.hidden=false;return p06r4EvidenceDetail(sica2EvidenceClass);}
 sica2EvidenceClass='';weekEl.hidden=true;el.innerHTML='<div class="class-list">'+r.classes.map(c=>'<button class="class" type="button" data-evidence-class="'+esc(c.classDocId)+'"><strong>'+esc(c.name)+'</strong></button>').join('')+'</div>';for(const b of el.querySelectorAll('[data-evidence-class]'))b.onclick=()=>{sica2EvidenceClass=b.dataset.evidenceClass;weekEl.hidden=false;void p06r4EvidenceDetail(sica2EvidenceClass);};
 }catch(e){if(p06r4EvidenceCurrent(seq,ep,date))el.textContent='Senarai kelas belum disahkan. '+e.message;}
}
async function p06r4EvidenceDetail(id){const date=p06r4EvidenceDate(),ep=attEpoch,seq=++p06r4EvidenceSeq,el=$('p06r4-evidence-content');el.textContent='Memuatkan murid kelas…';try{const r=await attApi('attEvidenceDetail',{date,windowDays:p06r4EvidenceWindow(),weekId:sica2EvidenceWeek()?.id,incompleteOnly:true,classDocId:id,p04Attendance:true});if(!p06r4EvidenceCurrent(seq,ep,date))return;if(r.date===date&&['MISSING','UNKNOWN','NON_SCHOOL'].includes(r.state||r.calendarState)){el.textContent=r.state==='MISSING'?'Kehadiran belum direkodkan.':(r.state||r.calendarState)==='NON_SCHOOL'?'Tiada hari persekolahan dalam tempoh ini.':'Rekod belum dapat disahkan.';return;}if(r.date!==date||r.classDocId!==id||r.windowDays!==p06r4EvidenceWindow()||!['RECORDED','PARTIAL'].includes(r.state)||!Array.isArray(r.cases)||r.cases.length>700||r.cases.some(c=>!dateValid(c.date)||c.date>date||c.date<r.from||!/^M[0-9]{1,10}$/.test(c.id)||typeof c.name!=='string'||!p06r4EvidenceLabels[c.state]))throw Error('Butiran belum disahkan.');p06r4EvidenceLease(r);el.innerHTML=`${p06r2Admin?'<button type="button" class="btn" id="p06r4-evidence-back">← Senarai kelas</button>':''}<p class="muted">${esc(humanDate(r.from||date))} – ${esc(humanDate(date))} · ${r.cases.length} rekod ketidakhadiran${r.state==='PARTIAL'?' · Sebahagian hari belum tersedia':''}</p><div class="student-list">${r.cases.filter(c=>c.state!=='VERIFIED').map(c=>`<article class="review-pupil p06r4-evidence-case"><div><strong>${esc(c.name)}</strong><p>${esc(humanDate(c.date))} · ${esc(c.label||'Sebab belum diterima')}</p>${c.reason?`<details><summary>Keterangan</summary><p>${esc(c.reason)}</p></details>`:''}<small>${esc(p06r4EvidenceLabels[c.state])}${c.age7&&c.state!=='VERIFIED'?' · Lebih 7 hari':''}</small></div>${c.hasEvidence&&c.canOpen!==false?`<div><button class="btn" type="button" data-evidence-file="${esc(c.date+'|'+c.id)}">Buka bukti</button></div>`:''}</article>`).join('')||'<p>Tiada bukti belum lengkap dalam rekod yang dapat disahkan.</p>'}</div>`;if($('p06r4-evidence-back'))$('p06r4-evidence-back').onclick=()=>{sica2EvidenceClass='';void p06r4EvidenceLoad();};for(const b of el.querySelectorAll('[data-evidence-file]'))b.onclick=()=>p06r4EvidenceFile(id,r.cases.find(c=>c.date+'|'+c.id===b.dataset.evidenceFile),b,seq,ep,date);
 }catch(e){if(p06r4EvidenceCurrent(seq,ep,date))el.textContent='Butiran belum dapat disahkan. Tekan Muat Semula. '+e.message;}}
async function p06r4EvidenceFile(classDocId,c,btn,seq,ep,date){if(!c?.hasEvidence||!p06r4EvidenceCurrent(seq,ep,date))return;btn.disabled=true;try{const r=await attApi('attEvidenceFile',{date:c.date,classDocId,pupilId:c.id,revision:c.revision,p04Attendance:true});if(!p06r4EvidenceCurrent(seq,ep,date))return;const f=r.file;if(r.date!==c.date||r.classDocId!==classDocId||r.id!==c.id||r.revision!==c.revision||!['image/jpeg','application/pdf'].includes(f?.mime)||typeof f.data!=='string'||f.data.length>128000||!/^[A-Za-z0-9+/]+={0,2}$/.test(f.data))throw Error('Bukti tidak sah.');const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data),x=>x.charCodeAt(0))],{type:f.mime})),link=document.createElement('a');link.href=url;link.download='Bukti-'+c.date+(f.mime==='application/pdf'?'.pdf':'.jpg');link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 if(['PENDING','CORRECTION'].includes(c.state)&&!btn.parentElement.querySelector('[data-review-action]'))for(const [state,label] of [['VERIFIED','Sahkan bukti'],['CORRECTION','Perlu pembetulan']]){if(state===c.state)continue;const b=document.createElement('button');b.className='btn';b.type='button';b.dataset.reviewAction=state;b.textContent=label;b.onclick=async()=>{if(!p06r4EvidenceCurrent(seq,ep,date)||!await p06r41Confirm(label+'? Rekod rasmi kehadiran tidak berubah.')||!p06r4EvidenceCurrent(seq,ep,date))return;b.disabled=true;try{const res=await attApi('attEvidenceReview',{date:c.date,classDocId,pupilId:c.id,revision:c.revision,state,expectedState:c.state,requestId:crypto.randomUUID(),p04Attendance:true});if(!p06r4EvidenceCurrent(seq,ep,date))return;if(res.saved!==true||res.date!==c.date||res.classDocId!==classDocId||res.state!==state||res.id!==c.id||res.revision!==c.revision)throw Error('Simpanan belum disahkan.');p06r4EvidenceCache=null;void p06r4EvidenceDetail(classDocId);}catch(e){if(p06r4EvidenceCurrent(seq,ep,date)){message('Semakan belum disahkan. Muat semula sebelum mengulang.',true);p06r4EvidenceClear();}}};btn.parentElement.append(b);}
 }catch(e){if(p06r4EvidenceCurrent(seq,ep,date))message('Bukti belum dapat disahkan. '+e.message,true);}finally{if(btn.isConnected)btn.disabled=false;}}

// One foreground revalidation, not a polling loop. Manual choices and official records remain unchanged.
async function p06r4ForegroundNotices(){if(index?.authority42&&fastSelected||!p06r4Auto()||!['rekod','semakan'].includes(mode)||!selected||!rosterReady||!recordReady||saving||document.hidden||!h05Active()||p06r3Readonly||p06r4NoticeTask||Date.now()-Math.max(p06r4NoticeCurrent()?.at||0,p06r4LastNoticeAttempt)<60000)return;const date=dateValue(),id=selected.docId,ep=attEpoch,seq=loadSeq,revision=roster.revision,version=record?.version||0;const task=attApi('attRead',{date,classDocId:id,p04Attendance:true,p06R4Auto:true,fastR4:false});p06r4NoticeTask=task;p06r4LastNoticeAttempt=Date.now();try{const r=await task;if(seq!==loadSeq||ep!==attEpoch||id!==selected?.docId||date!==dateValue()||!h05Active()||document.hidden||saving||!rosterReady||!recordReady||revision!==roster.revision||version!==(record?.version||0))return;if(r.roster?.revision!==revision||(r.record?.version||0)!==version){message('Rekod rasmi atau senarai murid telah berubah. Muat semula kelas sebelum menyimpan.',true);ack=false;render();return;}const protect=dirty||ack||!!record;const old=[...absent].sort().join('|');if(!protect&&r.parentDeclarations?.enabled===true&&!r.parentDeclarations.unavailable){const before=new Set(absent);absent.clear();p06r4NoticeApply(r,true);if(p06r4NoticeCurrent()?.unavailable)absent=before;}else p06r4NoticeApply(r,false);if(old!==[...absent].sort().join('|'))ack=false;render();drawClasses();if(protect)message('Makluman Parent disemak; pilihan Guru dan rekod rasmi dikekalkan.');}catch(_){if(seq===loadSeq&&ep===attEpoch)message('Makluman Parent belum dapat disahkan. Pilihan Guru dikekalkan.',true);}finally{if(p06r4NoticeTask===task)p06r4NoticeTask=null;}}
