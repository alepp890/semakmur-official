'use strict';
console.info('[ERPH-V4-CHECKPOINT] V4.0-RC2 / H06 FINAL R2 + P04 SAVE | Direct view + targeted recovery + fenced save | P05-R3');
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),labels={draft:'Draf',submitted:'Dihantar',complete:'Lengkap',approved:'Disahkan',returned:'Dipulangkan',missing:'Belum hantar',locked:'Belum dibuka',ready:'Boleh diisi',late:'Belum hantar · lewat'},fields={objective:'Objektif pembelajaran',success:'Kriteria kejayaan',induction:'Set induksi',activities:'Aktiviti PdPc',closure:'Rumusan'};
let clockAnchor=null;
const sim123Page=new URLSearchParams(location.search).get('sim123')==='1';
// BB-0089: foreground-only forms; do not queue speculative reads.
let formGeneration=0;
function clearForms(){formGeneration++;h06LockedRAM.clear();h06FinalBankRAM.clear();}
function copyForm(v){return JSON.parse(JSON.stringify(v));}

// Cache held only in this authenticated iframe/session, never in persistent browser storage.
let scopeData='',summaryDay='',dirDay='',pdfCache=new Map(),preview91Cache=new Map(),reliefCache=new Map(),inflight=new Map(),cacheVersion=0,reviewDay='';
const fmtDate=v=>String(v??'').replace(/\b(20\d\d)-(\d\d)-(\d\d)\b/g,'$3-$2-$1');
const dayName=d=>['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'][new Date(d+'T12:00:00Z').getUTCDay()]||'';
const dayLabel=d=>dayName(d)+' · '+fmtDate(d);
const readScope=()=>tab==='review'?'review':'own',weekKey=(sc=readScope(),w=week)=>year+'|'+w+'|'+sc;
function clearPdf(){for(const x of pdfCache.values())URL.revokeObjectURL(x.url);pdfCache.clear();preview91Cache.clear();}
function effectiveClock(){if(test?.clockMode==='manual'||!clockAnchor)return boot?.context?.clock||{};const n=new Date(clockAnchor.server+Date.now()-clockAnchor.local+8*3600000).toISOString();return {date:n.slice(0,10),time:n.slice(11,16)};}
function updateTimings(r){const c=effectiveClock(),now=c.date+' '+c.time;for(const d of r?.days||[])for(const b of d.lessons||[]){const t=b.timing;if(t?.earliest&&t.start&&t.end&&t.reflect){t.canSubmit=now>=t.earliest;t.canReflect=now>=t.reflect;t.canComplete=now>=t.end;t.late=now>=t.start;}}}
function summaryDefault(){const today=effectiveClock().date;return data?.days.some(d=>d.date===today)?'near':'';}
function shownDays(){const ds=data?.days||[],today=effectiveClock().date;if(summaryDay==='near'){const tomorrow=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);return ds.filter(d=>d.date===today||d.date===tomorrow);}return summaryDay?ds.filter(d=>d.date===summaryDay):ds;}

let allowed=false,uid='',epoch=0,test=null,boot=null,year='',week='',data=null,tab='summary',lesson=null,busy=false,cache=new Map(),bankRows=[],config=null,staffSearch='',requestSeq=0,reviewFilter='',attendanceView=null,attendancePick={date:'',classId:''},runSerial=0,pendingView=null,pick={day:'',key:''};
const tag=s=>'<span class="tag '+esc(s)+'">'+esc(labels[s]||s)+'</span>',opt=(v,n,sel)=>'<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(n)+'</option>',button=(label,act,cls='')=>'<button class="'+cls+'" data-action="'+esc(act)+'">'+esc(label)+'</button>';
let fiP03BSuspended=false,fiP03BUntil=0;
function valid(){return !fiP03BSuspended&&allowed&&uid&&parent.FiAuthenticatedUser?.uid===uid;}
function r42Mobile(){try{if(parent!==window&&typeof parent.matchMedia==='function')return parent.matchMedia('(max-width:767px)').matches;}catch(e){}return typeof matchMedia==='function'&&matchMedia('(max-width:767px)').matches;}
let r43FooterObserver=null;
function r43Confirm(message){
 if(!valid())return Promise.resolve(false);
 const gen=epoch,actor=uid,x=lesson;
 return Promise.resolve(window.FiDialogCore?.confirm(message)||false).then(ok=>ok===true&&gen===epoch&&actor===uid&&x===lesson&&valid());
}
function status(msg='',kind=''){ $('status').className=kind;$('status').textContent=fmtDate(msg);if(kind==='error'&&!busy&&valid())processState('error','Perlu perhatian',msg); }
const er110ReadInflight=new Map();
async function api(operation,p={}){
 const gen=epoch,started=Date.now(),read=['erphBoot','erphWeek','erphLesson','erphRelief','erphBank','erphConfig','erphHistory'].includes(operation)&&!test&&p.freshRoster!==true,key=read?JSON.stringify([gen,uid,year,week,scopeData,cacheVersion,er110PolicyGeneration,operation,p]):null;let ok=false;
 try{
  if(!valid())throw Error('Akses portal tamat.');
  if(key&&er110ReadInflight.has(key)){const r=copyForm(await er110ReadInflight.get(key));if(gen!==epoch||!valid())throw Error('Konteks sesi berubah.');read125Published(operation,p,r);ok=true;return copyForm(r);}
  const task=parent.FiDashboard.oprRequest({operation,year,...p,test},uid,window);if(key)er110ReadInflight.set(key,task);
  try{const r=await task;if(gen!==epoch||!valid())throw Error('Konteks sesi berubah.');read125Published(operation,p,r);ok=true;return r;}finally{if(key&&er110ReadInflight.get(key)===task)er110ReadInflight.delete(key);}
 }finally{console.info('[ERPH-API-BB0124-R2]',JSON.stringify({release:'BB0124-R2',clientBuild:'V4.0-RC2-H06-FINAL',engine:'BB0091',source:'BACKEND',operation,...(operation==='erphWeek'?{kind:p.kb107PolicyOnly?'WEEK_POLICY':p.rc2Recover?'WEEK_RECOVERY_REQUEST':'WEEK_FULL'}:{}),ok,ms:Date.now()-started}));}
}

let er124Workspace=null;
function reset(){erP05ImportState=null;erP05Selected.clear();h05AbortReads();if(er124Workspace){$('dialogBody').textContent='';if($('dialog').open)$('dialog').close();}er124Workspace=null;er127LessonError=null;window.FiDialogCore?.cancel();r43FooterObserver?.disconnect();r43FooterObserver=null;er110StopPolicyWatch();er110ReadInflight.clear();er110ClearPolicy();er109Notes.clear();er109Pending.clear();er109BankState=null;er121BankState=null;er122Stage=null;er122Pending=null;er122BankName='';er122ScheduleId='';er122BankTab='edit';er121BankDay='';er109BankTab='academic';er109PiState=null;er109PiRosterData=null;read90Reset();clearForms();clockAnchor=null;epoch++;runSerial++;busy=false;processClose();unlockControls();attendanceView=null;attendancePick={date:'',classId:''};pick={day:'',key:''};cache.clear();inflight.clear();cacheVersion++;clearPdf();reliefCache.clear();scopeData='';summaryDay='';dirDay='';reviewDay='';reviewFilter='';data=null;lesson=null;bankRows=[];config=null;tab='summary';syncSummaryToolbar();$('view').innerHTML='';}
// BB-0090: read from Firebase with the SAME named app/persisted auth as the dashboard.
// This iframe does not sign in again, read browser token storage, or use service credentials.
let read90Grant=null,read90Auth=null,read90Bank=new Map(),read90RetryAt=0,read90QuotaUntil=0,read90BankDeniedUntil=0;
// BB0105-P01: RC9-compatible read paths; independent read cooldowns.
const read105Retry=new Map();
// BB0091: shared subject/year cache, bounded and held only in this authenticated session.
let bank91AdminCache=new Map(),bank91Selection=null;
const read90Base='https://firestore.googleapis.com/v1/projects/semakmur-official/databases/(default)/documents';
function read90Reset(){h06ClearContexts();h06DirectFailures.clear();er108GrantRetryAt=0;read97Weeks.clear();read97Retry.clear();read90Grant=null;read90Auth=null;read90RetryAt=0;read90BankDeniedUntil=0;read105Retry.clear();read90Bank.clear();bank91AdminCache.clear();bank91Selection=null;}
function read90Clock(ms=Date.now()){const d=new Date(ms+8*3600000).toISOString();return {date:d.slice(0,10),time:d.slice(11,16)};}
function read90Check(gen){if(gen!==epoch||!valid()||test)throw Error('Konteks bacaan rasmi berubah.');}
async function read90Token(gen){
 read90Check(gen);
 if(typeof parent.FiDashboard?.erphReadToken==='function'){const t=await parent.FiDashboard.erphReadToken(uid,window);read90Check(gen);return t;}
 if(!read90Auth){const config=parent.SeMAKMURFirebasePilotConfig;if(config?.projectId!=='semakmur-official')throw Error('Firebase portal belum tersedia.');
  read90Auth=(async()=>{const [appSdk,authSdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js')]);const app=appSdk.getApps().find(x=>x.name==='semakmur-fi-dashboard')||appSdk.initializeApp(config,'semakmur-fi-dashboard');if(app.options.projectId!==config.projectId)throw Error('Projek Firebase tidak sepadan.');const a=authSdk.getAuth(app);await a.authStateReady();return a;})();
 }
 const pending=read90Auth;let a;try{a=await pending;}catch(e){if(read90Auth===pending)read90Auth=null;throw e;}read90Check(gen);const u=a.currentUser;
 if(!u||u.uid!==uid||String(u.email||'').toLowerCase()!==String(parent.FiAuthenticatedUser.email||'').toLowerCase()||u.emailVerified!==true)throw Error('Sesi Firebase iframe belum sepadan.');
 const token=await u.getIdToken();read90Check(gen);return token;
}
function read90Decode(v){if(!v||Object.hasOwn(v,'nullValue'))return null;if(Object.hasOwn(v,'stringValue'))return v.stringValue;if(Object.hasOwn(v,'timestampValue'))return v.timestampValue;if(Object.hasOwn(v,'booleanValue'))return v.booleanValue;if(Object.hasOwn(v,'integerValue'))return Number(v.integerValue);if(Object.hasOwn(v,'doubleValue'))return Number(v.doubleValue);if(v.arrayValue)return (v.arrayValue.values||[]).map(read90Decode);if(v.mapValue)return read90Fields(v.mapValue.fields);throw Error('Jenis Firestore tidak disokong.');}
function read90Fields(fields){return Object.fromEntries(Object.entries(fields||{}).map(([k,v])=>[k,read90Decode(v)]));}
async function read90Fetch(token,path,signal,body,missing=false){if(Date.now()<read90QuotaUntil)throw Error('QUOTA_COOLDOWN');const res=await fetch(read90Base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},cache:'no-store',signal,...(body?{body:JSON.stringify(body)}:{})});if(res.status===429)read90QuotaUntil=Math.max(read90QuotaUntil,Date.now()+120000);if(missing&&res.status===404)return null;if(!res.ok)throw Error('Firestore read HTTP '+res.status);return res.json();}
async function read90Get(token,col,id,signal,missing=false){const raw=await read90Fetch(token,'/'+encodeURIComponent(col)+'/'+encodeURIComponent(id),signal,null,missing);return raw?read90Fields(raw.fields):null;}
async function read90Query(token,query,signal){const raw=await read90Fetch(token,':runQuery',signal,{structuredQuery:query});if(!Array.isArray(raw))throw Error('Respons query tidak sah.');const bankQuery=query.from?.length===1&&query.from[0].collectionId==='semakmur_erph_bank';const rows=raw.filter(x=>x.document).map(x=>{const r=read90Fields(x.document.fields);if(bankQuery&&(!/^[A-Za-z0-9_-]{8,120}$/.test(r.id||'')||x.document.name!== 'projects/semakmur-official/databases/(default)/documents/semakmur_erph_bank/'+r.id))throw Error('ID dokumen bank tidak sepadan.');return r;});const clockMs=Date.parse(raw.find(x=>x.readTime)?.readTime||'');const complete=Number.isFinite(clockMs)&&raw.every(x=>x&&typeof x==='object'&&!x.error&&(x.document||typeof x.readTime==='string')&&(x.skippedResults===undefined||x.skippedResults===0));return {rows,clockMs,complete};}
// Strict deadline for read-only operations. Abort network on deadline; no write is attempted here.
const h05ReadControllers=new Set();
function h05AbortReads(){for(const c of h05ReadControllers)c.abort();h05ReadControllers.clear();}
async function read90Try(label,fn,optional=false){
 if(test||!valid()||typeof AbortController==='undefined'||parent.SeMAKMURFirebasePilotConfig?.projectId!=='semakmur-official')return null;
 if(Date.now()<read90QuotaUntil||Date.now()<read90RetryAt||Date.now()<(read105Retry.get(label)||0)){if(label==='boot')console.info('[ERPH-PERF-P01]',JSON.stringify({op:label,source:'BACKEND_FALLBACK',reason:'DIRECT_COOLDOWN',ms:0}));return null;}
 const gen=epoch,controller=new AbortController(),at=Date.now();let timer;h05ReadControllers.add(controller);
 try{const value=await Promise.race([(async()=>{const token=await read90Token(gen);return fn(token,controller.signal,gen);})(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Had masa bacaan langsung'));},optional?1400:label==='boot'||label.startsWith('read125-')?2200:4500);})]);read90Check(gen);if(controller.signal.aborted)throw Error('Bacaan dibatalkan.');if(label.startsWith('read125-'))h06DirectFailures.delete(label);console.info('[ERPH-PERF-P01]',JSON.stringify({op:label,source:'FIRESTORE_DIRECT',...(label==='rc2-attendance'?{result:value===null?'NULL_RESULT':'VALUE'}:{}),ms:Date.now()-at}));return value;}
 catch(e){if(gen===epoch&&valid()){const msg=String(e.message||e);if(label.startsWith('read125-')){h06DirectFailures.set(label,/HTTP 403/.test(msg)?'RULES_DENIED':'OTHER');h06ClearContexts();while(h06DirectFailures.size>24)h06DirectFailures.delete(h06DirectFailures.keys().next().value);}if(/HTTP 401|Sesi Firebase|Firebase portal|imported module/i.test(msg))read90RetryAt=Date.now()+60000;else if(/HTTP 403|HTTP 400|Had masa|Failed to fetch|Snapshot belum/i.test(msg)){read105Retry.set(label,Date.now()+(optional&&/Had masa/.test(msg)?5000:60000));while(read105Retry.size>24)read105Retry.delete(read105Retry.keys().next().value);}}console.info('[ERPH-PERF-P01]',JSON.stringify({op:label,source:optional?'OPTIONAL_UNAVAILABLE':'BACKEND_FALLBACK',reason:/HTTP 429|QUOTA_COOLDOWN/.test(String(e.message||e))?'QUOTA_429':/HTTP 403/.test(String(e.message||e))?'RULES_DENIED':/HTTP 401/.test(String(e.message||e))?'AUTH':/HTTP 400/.test(String(e.message||e))?'QUERY':/Had masa|dibatalkan/.test(String(e.message||e))?'TIMEOUT':/GRANT_MISSING|GRANT_EXPIRED|GRANT_DATE_MISMATCH|GRANT_INVALID|NON_SCHOOL_DAY|WEEK_NOT_DIRECT_SAFE/.test(String(e.message||e))?String(e.message||e).match(/GRANT_MISSING|GRANT_EXPIRED|GRANT_DATE_MISMATCH|GRANT_INVALID|NON_SCHOOL_DAY|WEEK_NOT_DIRECT_SAFE/)[0]:/Snapshot belum/.test(String(e.message||e))?'SNAPSHOT': 'OTHER',ms:Date.now()-at}));return null;}
 finally{clearTimeout(timer);h05ReadControllers.delete(controller);controller.abort();}
}
function read90GrantValid(g){return !!g&&[1,2].includes(g.schema)&&g.ownerUid===uid&&g.ownerEmail===String(parent.FiAuthenticatedUser?.email||'').toLowerCase()&&typeof g.staffId==='string'&&Date.parse(g.expiresAt)>Date.now()&&g.boot?.context?.viewer?.id===g.staffId&&g.boot.context.test===false&&(!g.boot.context.clock?.date||g.boot.context.clock.date===read90Clock().date)&&g.boot.weekData?.viewScope==='own'&&g.boot.year===g.year&&g.boot.selectedWeek===g.weekId&&Array.isArray(g.keys);}
async function read90Index(token,signal,gen,fresh){if(!fresh&&read90GrantValid(read90Grant))return read90Grant;const admin=parent.FiDashboard?.erphAdminReadHint?.(uid,window)===true;const g=await read90Get(token,admin?'semakmur_erph_own_p04':'semakmur_erph_read90',uid,signal,true);if(!g)throw Error('Snapshot belum tersedia: GRANT_MISSING');if(admin&&(!g||g.boot?.context?.admin!==true||g.boot?.staff?.length!==0))throw Error('Snapshot belum sedia.');read90Check(gen);if(signal.aborted)throw Error('Bacaan dibatalkan.');if(!read90GrantValid(g))throw Error('Snapshot belum sedia: '+(Date.parse(g?.expiresAt)<=Date.now()?'GRANT_EXPIRED':g?.boot?.context?.clock?.date&&g.boot.context.clock.date!==read90Clock().date?'GRANT_DATE_MISMATCH':'GRANT_INVALID'));read90Grant=g;return g;}
function read90Lite(r){return {id:r.id,status:r.status,revision:r.revision,lesson:r.lesson,submittedAt:r.submittedAt||'',completedAt:r.completedAt||'',reflectionState:r.reflectionState||reflectionState(r),pdpcState:r.pdpcState||r.pdpc?.state||'',review:r.review||null,archive:r.archive||null};}
function read90WeekData(g,rows,serverMs){const v=copyForm(g.boot.weekData),own=rows.filter(r=>r.scope==='official'&&r.year===g.year&&r.lesson?.teachers?.includes(g.staffId)&&r.teacherWeekKeys?.includes(g.teacherWeekKey));if(own.length!==rows.length)throw Error('Skop rekod tidak sepadan.');const map=new Map(own.map(r=>[r.lesson.key,read90Lite(r)])),keys=new Set();for(const d of v.days)for(const b of d.lessons){if(!b.teachers.includes(g.staffId))throw Error('Jadual bukan milik guru.');keys.add(b.key);b.record=map.get(b.key)||null;}v.history=own.filter(r=>!keys.has(r.lesson.key)).map(read90Lite);v.records=own.map(read90Lite);v.clockMs=serverMs;v.clock=read90Clock(serverMs);v.readSource='FIRESTORE_DIRECT';return v;}
// Only a new, current-week, server-produced grant may restore fast cold boot.
function er108GrantSafe(g){
 const d=read90Clock().date,v=g?.boot?.weekData;
 // Mutable timetable must be validated by backend; old grants cannot attest new swaps.
 if(!Array.isArray(v?.days)||v.days.some(x=>x.date>=d))return false;
 return ['ERPH-BB0108-R3','ERPH-BB0108-R4'].includes(g?.boot?.build)&&g.boot.directWeekSafe===true&&typeof g.boot.operations108==='boolean'&&
  v?.week?.tarikhMula<=d&&d<=v.week?.tarikhTamat&&Array.isArray(v.days)&&v.days.some(x=>x.date===d&&x.status==='SEKOLAH')&&v.days.every(x=>x.status!=='SUMBER BELUM SEDIA'&&!(x.excluded||[]).some(z=>z.mineSlotCount>0)&&Array.isArray(x.lessons)&&x.lessons.every(b=>!b.pra&&!b.special&&!b.coPI&&!(b.teachers?.length===2&&String(b.subjectCode).toUpperCase()==='PI')));
}
// BB0124-R2: exact server-published read view, one Firestore GET, no grant
// negotiation. Clock and session proof are independent from data authority.
function read125Label(kind,y='',w=''){return 'read125-'+JSON.stringify([kind,y,w]);}
function read125Published(operation,p,r){
 // Authenticated backend response proves a view was published, not a permission grant.
 // Only clear the corresponding resource cooldown; leave auth and other denials alone.
 if(operation==='erphBoot'){
  const route=r?.rc2Published||r?.weekData?.r25Prepared;
  if(route==='boot')read105Retry.delete(read125Label('boot'));
  else if(route==='datedBoot'&&r.year&&r.selectedWeek)read105Retry.delete(read125Label('boot',r.year,r.selectedWeek));
 }else if(operation==='erphWeek'&&['own','review'].includes(p.viewScope)&&r?.week?.idTakwim&&(r.rc2Published===p.viewScope||!r.rc2Recovery&&p.viewScope==='own'&&r.r25Prepared==='own'))read105Retry.delete(read125Label(p.viewScope,p.year||year,r.week.idTakwim));
}
const h05ViewInflight=new Map(),v6BankInflight=new Map();
let v6BankGeneration=0;
function v6ForgetBank(){v6BankGeneration++;v6BankInflight.clear();h06FinalBankRAM.clear();read90Bank.clear();}
// H06: one verified RAM copy per exact projection. Every reuse still performs a fresh
// authenticated Firestore GET and Rules evaluation. No localStorage, IndexedDB or service worker.
const h06WeekRAM=new Map(),h06LockedRAM=new Map(),h06DirectFailures=new Map(),h06FinalBankRAM=new Map();
const h06MetaFields=['schema','ownerUid','ownerEmail','roles','category','checkedAt','issuedAt','expiresAt','date','kind','year','week','sourceEpoch','rphEpoch','reviewEpoch','staffId','staffEpoch'];
function h06Meta(x){return JSON.stringify(h06MetaFields.map(k=>x?.[k]));}
function h06Version(raw,x){return typeof raw?.updateTime==='string'&&raw.updateTime&&h06MetaFields.every(k=>Object.hasOwn(x,k))?JSON.stringify([raw.updateTime,h06Meta(x)]):'';}
function h06ClearContexts(){h06WeekRAM.clear();h06LockedRAM.clear();v6ForgetBank();}
function h06DirectFailure(kind,y='',w=''){return h06DirectFailures.get(read125Label(kind,y,w))==='RULES_DENIED'?'RULES_DENIED':undefined;}
async function h06Projection(token,signal,id,gen){
 const k=JSON.stringify([uid,epoch,id]),old=h06WeekRAM.get(k),path='/semakmur_read125/'+encodeURIComponent(id);
 const raw=await read90Fetch(token,path+(old?'?'+h06MetaFields.map(f=>'mask.fieldPaths='+encodeURIComponent(f)).join('&'):''),signal,null,true);
 if(!raw){h06WeekRAM.delete(k);return null;}
 const fields=read90Fields(raw.fields),version=h06Version(raw,fields);
 if(old&&version&&old.version===version){read90Check(gen);if(signal.aborted)throw Error('Bacaan dibatalkan.');console.info('[SEMAKMUR-H06]',JSON.stringify({op:'weekly-context',result:'VERIFIED_RAM',payloadBytes:0}));return copyForm(old.data);}
 // Re-fetch the full projection only if the exact Firestore updateTime/metadata changed.
 // The second request is also independently authorized. Never use the old data on error.
 h06WeekRAM.delete(k);
 const full=old?await read90Fetch(token,path,signal,null,true):raw;
 if(!full)return null;
 const x=read90Fields(full.fields),stamp=h06Version(full,x);
 read90Check(gen);
 if(!signal.aborted&&stamp&&x.payload){h06WeekRAM.set(k,{version:stamp,data:copyForm(x)});while(h06WeekRAM.size>4)h06WeekRAM.delete(h06WeekRAM.keys().next().value);}
 console.info('[SEMAKMUR-H06]',JSON.stringify({op:'weekly-context',result:'FRESH_PROJECTION',metadataChanged:!!old}));
 return x;
}

function read125View(kind,y='',w=''){
 const key=()=>JSON.stringify([uid,epoch,cacheVersion,er110PolicyGeneration,kind,y,w]),k=key();
 let job=h05ViewInflight.get(k);
 if(!job){
  job=h05Read125View(kind,y,w).finally(()=>{if(h05ViewInflight.get(k)===job)h05ViewInflight.delete(k);});
  h05ViewInflight.set(k,job);
 }
 return job.then(v=>v===null||!valid()||document.hidden||k!==key()?null:copyForm(v));
}
async function h05Read125View(kind,y='',w=''){
 if(test||sim123Page||!valid()||document.hidden)return null;
 const n=uid+'__'+kind+(y?'__'+y+'__'+w:'');
 return read90Try(read125Label(kind,y,w),async(t,s,g)=>{
  const x=await h06Projection(t,s,n,g);
  const now=Date.now(),date=read90Clock(now).date;
  if(!x||x.schema!=='BB0124-R2'||x.ownerUid!==uid||x.ownerEmail!==String(parent.FiAuthenticatedUser?.email||'').toLowerCase()||x.kind!==kind||x.year!==y||x.week!==w||x.date!==date||!(Date.parse(x.expiresAt)>now)||!(Date.parse(x.issuedAt)<=now)||!x.payload)throw Error('Snapshot belum tersedia: READ125');
  const p=copyForm(x.payload),v=kind==='boot'?p.weekData:p;
  if(kind==='boot'&&(p.context?.test!==false||p.context?.viewer?.id!==x.staffId||!Array.isArray(p.weeks)||p.selectedWeek!==v?.week?.idTakwim))throw Error('READ125_CONTEXT');
  if(!v||v.viewScope!==(kind==='review'?'review':'own')||!Array.isArray(v.days)||v.days.some(d=>d.status==='SUMBER BELUM SEDIA'||!Array.isArray(d.lessons))||w&&v.week?.idTakwim!==w)throw Error('READ125_SHAPE');
  if(kind!=='review'&&v.days.some(d=>d.lessons.some(b=>!b.teachers?.includes(x.staffId))))throw Error('READ125_SCOPE');
  // Only display. This projection must never activate old P07/direct-plan gates.
  v.clock=read90Clock(now);v.clockMs=now;v.readSource='FIRESTORE_DIRECT';v.read125Display=true;
  if(kind!=='review'&&v.ownPolicy?.schema===2&&Array.isArray(v.ownPolicy.sessions)){v.r25Prepared=kind==='own'?'own':y?'datedBoot':'boot';v.r25ExpiresAt=Date.parse(x.expiresAt);v.v4BankEpoch=x.rphEpoch;v.h06ScopeStamp=h06Meta(x);v.h06FinalBinding={uid:x.ownerUid,ownerEmail:x.ownerEmail,category:x.category,roleSet:JSON.stringify(x.roles.slice().sort()),staffId:x.staffId,sourceEpoch:x.sourceEpoch,rphEpoch:x.rphEpoch,staffEpoch:x.staffEpoch};}
  if(v.ownPolicy){v.ownPolicy={...v.ownPolicy,checkedAt:now,uiOnly:true};}
  if(kind==='boot'){p.context.clock=v.clock;p.context.realClock=v.clock;p.directWeekSafe=false;p.perf124Display=false;}
  read90Check(g);return p;
 });
}
async function read90Boot(){if(year&&!week&&year!==read90Clock().date.slice(0,4))return null;return read125View('boot',year&&week?year:'',year&&week?week:'');}
async function read90WeekCurrent(w,sc){
 if(!year||!w||!['own','review'].includes(sc))return null;
 const preferred=cache.get(weekKey(sc,w))?.value?.r25Prepared||(boot?.year===year&&boot?.selectedWeek===w?boot.weekData?.r25Prepared:'');
 const b=sc==='own'&&boot?.year===year&&boot?.selectedWeek===w&&preferred!=='own'?await read125View('boot',preferred==='datedBoot'?year:'',preferred==='datedBoot'?w:''):null;
 if(b&&b.year===year&&b.selectedWeek===w)return b.weekData;
 return read125View(sc,year,w);
}
async function read90ClassId(id){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(String(id).trim().toUpperCase())));return 'c_'+Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);}
function read90Attendance(b,c,a,classDocId){const key=b.date+'__'+classDocId;if(!c||c.active!==true||c.idKelas!==b.classId||!Array.isArray(c.murid)||!Array.isArray(c.pupilIds)||c.jumlahMurid!==c.murid.length||!c.murid.length||c.murid.length>100)throw Error('Roster cermin belum tersedia.');const pupils=c.murid.map(p=>({id:String(p.idMurid||'').trim(),name:String(p.namaMurid||'').trim()})).sort((x,y)=>x.name.localeCompare(y.name,'ms')),ids=pupils.map(p=>p.id);if(pupils.some(p=>!p.id||!p.name)||new Set(ids).size!==ids.length||JSON.stringify([...ids].sort())!==JSON.stringify([...c.pupilIds].sort()))throw Error('Roster cermin tidak sepadan.');const absent=new Set(Array.isArray(a?.absentIds)?a.absentIds:[]),ok=!!a&&a.key===key&&a.date===b.date&&a.idKelas===b.classId&&a.classDocId===classDocId&&Number.isInteger(a.version)&&a.version>0&&Array.isArray(a.absentIds)&&a.absentIds.length===absent.size&&a.total===pupils.length&&a.present===pupils.length-absent.size&&[...absent].every(x=>ids.includes(x));return {pupils,source:'Firestore Fi · roster cermin (semakan rasmi semasa simpan)',attendance:ok?'DISAHKAN':'BELUM_DISAHKAN_ATAU_ROSTER_BERBEZA',attendanceVersion:ok?a.version:0,attendanceKey:ok?key:'',absent:ok?[...absent]:[]};}
async function read90Roster(token,signal,b){const id=await read90ClassId(b.classId);const [c,a]=await Promise.all([read90Get(token,'semakmur_fi_kelas',id,signal),read90Get(token,'semakmur_fi_kehadiran_harian',b.date+'__'+id,signal,true)]);return read90Attendance(b,c,a,id);}
const READ90_PMZ4_ORDER=["Not Berbunyi", "Kenali Notasi Muzik", "Kek Cawan Comel", "Nama dan Simbol Muzik", "Beg Cantik Menawan", "Lagu Pusingan — Beg Cantik Menawan", "Perkusi Ceria", "Legato dan Staccato", "Bunyi Corak Irama", "Bentuk Lagu", "Ensembel Tagunggu", "Pergerakan Gemalai", "Projek Kesenian Penggal 1 — Perancangan dan Persediaan", "Projek Kesenian Penggal 1 — Pembahagian Kumpulan dan Peranan", "Projek Kesenian Penggal 1 — Pemilihan Bahan dan Susunan Muzik", "Projek Kesenian Penggal 1 — Penyediaan Prop dan Bahan", "Projek Kesenian Penggal 1 — Latihan Mengikut Bahagian", "Projek Kesenian Penggal 1 — Raptai dan Penambahbaikan", "Projek Kesenian Penggal 1 — Persembahan Muzik", "Not C’", "Meter", "Tapak Sulaiman", "Permainan Susun Notasi", "Not D’", "Perkusi Berbunyi", "Kamu Tanya, Saya Jawab", "Desaku Tercinta", "Irama Perkusi", "Lagu Pusingan — Tapak Sulaiman", "Kolattam", "Bergerak Ikut Tempo", "Projek Kesenian Penggal 2 — Perancangan dan Persediaan", "Projek Kesenian Penggal 2 — Pembahagian Kumpulan dan Peranan", "Projek Kesenian Penggal 2 — Pemilihan Bahan dan Susunan Muzik", "Projek Kesenian Penggal 2 — Penyediaan Prop dan Bahan", "Projek Kesenian Penggal 2 — Latihan Mengikut Bahagian", "Projek Kesenian Penggal 2 — Raptai dan Penambahbaikan", "Projek Kesenian Penggal 2 — Persembahan Muzik"];
function read90Order(r){if(Number.isInteger(r.sequence)&&r.sequence>0)return r.sequence;if(r.subjectId==='SUB012'&&r.classYear===4&&r.model==='KSSR'){const i=READ90_PMZ4_ORDER.indexOf(r.topic);if(i>=0)return i+1;}const page=String(r.textbookRef||'').match(/(?:hlm\.?|halaman|muka surat)\s*(\d+)/i);return page?10000+Number(page[1]):Number.MAX_SAFE_INTEGER;}
async function read91ActiveBank(token,signal,subjectId,classYear,gen,bankEpoch='',freshIfNoModel=''){
 const generation=v6BankGeneration,k=bankEpoch?JSON.stringify([uid,epoch,subjectId,Number(classYear),bankEpoch]):[subjectId,Number(classYear)].join('|'),hit=read90Bank.get(k);
 if(hit&&Date.now()>=hit.at&&Date.now()-hit.at<(bankEpoch&&freshIfNoModel?(hit.rows.some(x=>x.model===freshIfNoModel)?300000:60000):120000)&&(!freshIfNoModel||!!bankEpoch&&hit.complete===true)){read90Check(gen);return copyForm(hit.rows);}
 const eq=(fieldPath,value)=>({fieldFilter:{field:{fieldPath},op:'EQUAL',value}});
 const r=await read90Query(token,{from:[{collectionId:'semakmur_erph_bank'}],where:{compositeFilter:{op:'AND',filters:[eq('active',{booleanValue:true}),eq('subjectId',{stringValue:subjectId}),eq('classYear',{integerValue:String(classYear)})]}},limit:250},signal);
 if(r.rows.length>=250||r.rows.some(x=>x.active!==true||x.subjectId!==subjectId||x.classYear!==Number(classYear))||(freshIfNoModel&&!r.complete))throw Error('Had atau skop bacaan bank.');
 const rows=r.rows.sort((a,b)=>read90Order(a)-read90Order(b)||a.topic.localeCompare(b.topic,'ms',{numeric:true}));read90Check(gen);if(generation!==v6BankGeneration)throw Error('Konteks bank berubah.');if(!signal.aborted){read90Bank.set(k,{at:Date.now(),rows:copyForm(rows),complete:r.complete===true});while(read90Bank.size>16)read90Bank.delete(read90Bank.keys().next().value);}return rows;
}
async function read90BankRows(token,signal,b,model,gen,bankEpoch='',freshIfEmpty=false){return (await read91ActiveBank(token,signal,b.subjectId,b.classYear,gen,bankEpoch,freshIfEmpty?model:'')).filter(x=>x.model===model);}
async function load91Bank(includeInactive=false,force=false){
 const subjectId=$('bankSubject').value,classYear=Number($('bankYear').value),gen=epoch;
 if(test||!boot?.context?.admin||!boot.subjects.some(s=>s.id===subjectId)||!Number.isInteger(classYear)||classYear<1||classYear>6)throw Error('Pilihan bank tidak sah.');
 const key=[subjectId,classYear,includeInactive].join('|'),hit=bank91AdminCache.get(key);let rows;
 if(!force&&hit&&Date.now()-hit.at<120000)rows=copyForm(hit.rows);
 else{if(force)read90Bank.delete([subjectId,classYear].join('|'));
  // RC9 denies direct admin boot GET, but active bank query has its own server Rules.
  // The existing admin UI gate above remains; Firestore still evaluates er90Own().
  if(!includeInactive)rows=await read90Try('bank-admin-active',(t,s,g)=>read91ActiveBank(t,s,subjectId,classYear,g));
  if(!rows){rows=await api('erphBank',{subjectId,classYear});if(!includeInactive)rows=rows.filter(r=>r.active===true);}
  if(gen!==epoch||!valid())return;bank91AdminCache.set(key,{at:Date.now(),rows:copyForm(rows)});while(bank91AdminCache.size>12)bank91AdminCache.delete(bank91AdminCache.keys().next().value);
 }
 if(gen!==epoch||!valid())return;erP05Selected.clear();bank91Selection={subjectId,classYear,includeInactive};bankRows=rows;bankList();
}

function read90Model(b){if(!Number.isInteger(b.classYear)||b.classYear<1||b.classYear>6||Number(b.year)>2027)throw Error('Model kurikulum belum disahkan.');return b.year==='2027'&&b.classYear===1?'KP2027':'KSSR';}
function read90Form(b,r,actual,bank,model,purpose){const timing=copyForm(b.timing),locked=!!r&&['approved','complete'].includes(r.status),reflectionOnly=!!r?.bank&&purpose==='reflection'&&timing.canReflect&&['submitted','returned'].includes(r.status),compact=locked||reflectionOnly;
 if(r&&(!r.bank||!r.roster||!Array.isArray(r.roster.pupils)))throw Error('Rekod RPH tidak lengkap.');
 const roster=locked?r.roster:r?{...r.roster,attendance:actual.pupils.map(x=>x.id).sort().join('|')===r.roster.pupils.map(x=>x.id).sort().join('|')?actual.attendance:'ROSTER_BERBEZA',absent:actual.absent,attendanceVersion:actual.attendanceVersion,attendanceKey:actual.attendanceKey,source:actual.source,testAttendance:false}:actual;
 return {record:r,lesson:b,editable:timing.canSubmit&&!locked,timing,roster,bank:compact?[r.bank]:bank,topicProgress:{used:[],latest:'',available:false},model,reflectionOnly,readSource:'FIRESTORE_DIRECT'};
}
async function read90LessonCurrent(b,purpose){return read90Try('lesson',async(token,signal,gen)=>{const g=await read90Index(token,signal,gen,false);if(g.year!==year||g.weekId!==week||g.staffId!==boot.context.viewer.id)throw Error('Snapshot bukan minggu guru.');const official=g.boot.weekData.days.flatMap(d=>d.lessons).find(x=>x.key===b.key);if(!official||official.date!==b.date||official.version!==b.version||official.hash!==b.hash||!official.teachers.includes(g.staffId))throw Error('Jadual berubah.');const model=read90Model(b);const rec=await read90Get(token,'semakmur_erph_records',b.key,signal,true);if(rec&&(rec.scope!=='official'||rec.id!==b.key||rec.lesson?.key!==b.key||!rec.lesson.teachers.includes(g.staffId)||rec.year!==year)||!rec&&b.record)throw Error('Rekod rasmi tidak sepadan.');const locked=!!rec&&['approved','complete'].includes(rec.status),compact=locked||!!rec?.bank&&purpose==='reflection'&&b.timing.canReflect&&['submitted','returned'].includes(rec.status);if(!locked)throw Error('Status berubah; gunakan backend rasmi.');const [roster,bank]=await Promise.all([locked?Promise.resolve(null):read90Roster(token,signal,b),compact?Promise.resolve([]):read90BankRows(token,signal,b,model,gen)]);read90Check(gen);return read90Form(b,rec,roster,bank,model,purpose);});}


// BB-0097: historical reads use a separate circuit; never set read90RetryAt.
const read97Weeks=new Map(),read97Retry=new Map();
function read97Other(w){if(test||!boot||!w)return false;if(read90GrantValid(read90Grant)&&read90Grant.year===year)return read90Grant.weekId!==w;const date=effectiveClock().date;if(!date)return false;const current=boot.weeks?.find(x=>x.tarikhMula<=date&&date<=x.tarikhTamat)||boot.weeks?.find(x=>x.tarikhMula>date)||boot.weeks?.at(-1);return year!==date.slice(0,4)||!!current&&current.idTakwim!==w;}
async function read97Try(label,w,fn){if(test||!valid()||typeof AbortController==='undefined'||parent.SeMAKMURFirebasePilotConfig?.projectId!=='semakmur-official')return null;const y=year,k=[y,w,label].join('|');if(Date.now()<(read97Retry.get(k)||0))return null;const gen=epoch,controller=new AbortController(),at=Date.now();let timer;try{const value=await Promise.race([(async()=>fn(await read90Token(gen),controller.signal,gen,y))(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Had masa sejarah'));},4500);})]);read90Check(gen);if(signalAborted97(controller))throw Error('Bacaan dibatalkan.');console.info('[ERPH-READ-BB0098]',JSON.stringify({op:label,source:'FIRESTORE_DIRECT',ms:Date.now()-at}));return value;}catch(e){if(!/Snapshot minggu belum tersedia/i.test(String(e.message||e)))read97Retry.set(k,Date.now()+15000);while(read97Retry.size>32)read97Retry.delete(read97Retry.keys().next().value);console.info('[ERPH-READ-BB0098]',JSON.stringify({op:label,source:'BACKEND_FALLBACK',ms:Date.now()-at,reason:String(e.message||e).slice(0,120)}));return null;}finally{clearTimeout(timer);controller.abort();}}
function signalAborted97(controller){return controller.signal.aborted;}
function read97Valid(g,current,w,y){return !!g&&g.schema===1&&g.ownerUid===uid&&g.ownerEmail===current.ownerEmail&&g.staffId===current.staffId&&g.year===y&&g.weekId===w&&g.boot?.year===y&&g.boot?.selectedWeek===w&&g.boot?.weekData?.week?.idTakwim===w&&g.boot?.weekData?.viewScope==='own'&&Array.isArray(g.boot.weekData.days)&&g.boot.weekData.days.every(d=>d.status!=='SUMBER BELUM SEDIA'&&Array.isArray(d.lessons)&&d.lessons.every(b=>b.teachers.includes(g.staffId)&&b.date===d.date))&&typeof g.teacherWeekKey==='string'&&Number.isFinite(Date.parse(g.endAt))&&(g.archived===true&&Date.now()>Date.parse(g.endAt)||g.archived===false&&Date.now()<=Date.parse(g.endAt)&&Date.now()<Date.parse(g.expiresAt));}
async function read97Grant(token,signal,gen,w,y,fresh){const current=await read90Index(token,signal,gen,false);if(current.staffId!==boot.context.viewer.id)throw Error('Akaun snapshot berubah.');const k=y+'|'+w,hit=read97Weeks.get(k);if(!fresh&&read97Valid(hit,current,w,y))return hit;const g=await read90Get(token,'semakmur_erph_week97',uid+'__'+w,signal,true);read90Check(gen);if(!read97Valid(g,current,w,y))throw Error('Snapshot minggu belum tersedia atau tamat.');if(!signal.aborted){read97Weeks.set(k,g);while(read97Weeks.size>8)read97Weeks.delete(read97Weeks.keys().next().value);}return g;}
function read97QuerySpec(g,rid,fields){const f=(fieldPath,op,value)=>({fieldFilter:{field:{fieldPath},op,value}}),filters=[f('scope','EQUAL',{stringValue:'official'}),f('weekId','EQUAL',{stringValue:g.weekId}),f('lesson.teachers','ARRAY_CONTAINS',{stringValue:g.staffId})];if(rid)filters.push(f('__name__','EQUAL',{referenceValue:'projects/semakmur-official/databases/(default)/documents/semakmur_erph_records/'+rid}));return {from:[{collectionId:'semakmur_erph_records'}],where:{compositeFilter:{op:'AND',filters}},...(fields?{select:{fields:fields.map(fieldPath=>({fieldPath}))}}:{}),limit:rid?1:250};}
function read97RecordOK(r,g){return r.scope==='official'&&r.weekId===g.weekId&&r.year===g.year&&r.lesson?.teachers?.includes(g.staffId)&&r.teacherWeekKeys?.includes(g.teacherWeekKey);}
async function read90Week(w,sc){if(test||sim123Page||!valid()||!['own','review'].includes(sc))return null;
 // READ125 display authorization is independent of the legacy direct-plan gate.
 return read90WeekCurrent(w,sc); }
// BB-0098: the exact __name__ query produced a production 403 for some forms.
// Use the same successful weekly query shape for missing records; exact GET only for an existing record.
async function read98HistoricalRecord(t,s,g,b){
 let known=!!b.record;
 if(!known){const fields=['id','scope','weekId','year','lesson','teacherWeekKeys'],q=await read90Query(t,read97QuerySpec(g,null,fields),s);if(q.rows.length>=250||!Number.isFinite(q.clockMs)||q.rows.some(r=>!read97RecordOK(r,g)))throw Error('Skop atau had semakan rekod sejarah.');const matches=q.rows.filter(r=>r.id===b.key&&r.lesson.key===b.key);if(matches.length>1)throw Error('Rekod sejarah bertindih.');known=matches.length===1;}
 if(!known)return null;
 const r=await read90Get(t,'semakmur_erph_records',b.key,s,true);if(!r||!read97RecordOK(r,g)||r.id!==b.key||r.lesson.key!==b.key)throw Error('Rekod sejarah berubah.');return r;
}
async function read98Part(label,fn){try{return await fn();}catch(e){throw Error(label+': '+String(e.message||e).slice(0,100));}}
async function read97Lesson(b,purpose){const w=week;return read97Try('lesson',w,async(t,s,gen,y)=>{const g=await read97Grant(t,s,gen,w,y,false),official=g.boot.weekData.days.flatMap(d=>d.lessons).find(x=>x.key===b.key);if(!official||official.date!==b.date||official.version!==b.version||official.hash!==b.hash||!official.teachers.includes(g.staffId))throw Error('Jadual sejarah berubah.');const model=read90Model(b),rec=await read98Part('record',()=>read98HistoricalRecord(t,s,g,b));const locked=!!rec&&['approved','complete'].includes(rec.status),compact=locked||!!rec?.bank&&purpose==='reflection'&&b.timing.canReflect&&['submitted','returned'].includes(rec.status);if(!locked)throw Error('Status berubah; gunakan backend rasmi.');const [roster,bank]=await Promise.all([locked?Promise.resolve(null):read98Part('roster',()=>read90Roster(t,s,b)),compact?Promise.resolve([]):read98Part('bank',()=>read90BankRows(t,s,b,model,gen))]);read90Check(gen);return read90Form(b,rec,roster,bank,model,purpose);});}
// RC9 denies direct class roster and daily attendance. Editable forms use the
// authorised backend once, including the existing compact reflection path.
async function read90Lesson(b,purpose){if(boot?.operations108&&!boot?.directWeekSafe||b?.pra||b?.special||b?.coPI||b?.teachers?.length===2&&b.subjectCode==='PI')return null;
 if(!['approved','complete'].includes(b.record?.status))return null;
 // Only a read-only own record already known in the weekly data; no roster GET or privilege expansion.
 const exact=await read105OwnRecord(b.record.id);
 if(exact){const r=exact.record;if(['approved','complete'].includes(r.status)&&r.revision===b.record.revision&&r.lesson?.date===b.date&&r.lesson?.version===b.version&&r.lesson?.hash===b.hash&&r.lesson?.key===b.key&&r.roster&&Array.isArray(r.roster.pupils))return read90Form(b,r,null,[r.bank],read90Model(b),purpose);}
 if(parent.FiDashboard?.erphAdminReadHint?.(uid,window)===true)return null;
 return read97Other(week)?read97Lesson(b,purpose):read90LessonCurrent(b,purpose);
}
async function read91Daily(date,d,rows){
 const y=year,w=week,staff=boot?.context?.viewer?.id;
 if(test||!valid()||scopeData!=='own'||!staff||!data?.days?.some(x=>x.date===date)||data.week?.idTakwim!==w)return null;
 if(d.status==='CUTI')return {date,holiday:d.title||'Cuti sekolah',records:[]};
 if(!rows.length||rows.length>12||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>!/^rph-[0-9a-f]{64}$/.test(r.id)||!r.lesson?.teachers?.includes(staff)||r.lesson.date!==date||r.status==='draft'))return null;
 return read90Try('directory-content',async(token,signal,gen)=>{
  const records=await Promise.all(rows.map(r=>read90Get(token,'semakmur_erph_records',r.id,signal,true)));read90Check(gen);
  if(year!==y||week!==w||scopeData!=='own'||records.some((r,i)=>!r||r.id!==rows[i].id||r.lesson?.key!==r.id||r.scope!=='official'||r.year!==y||r.weekId!==w||r.revision!==rows[i].revision||r.status!==rows[i].status||r.lesson?.date!==date||!r.lesson.teachers?.includes(staff)||!Array.isArray(r.bank?.sp)||!r.content))throw Error('Kandungan dokumen berubah.');
  return {date,records:records.sort((a,b)=>a.lesson.start.localeCompare(b.lesson.start))};
 });
}

function mount(){if(fiP03BSuspended||valid())return;uid=parent.FiAuthenticatedUser?.uid||'';if(!uid)return;allowed=true;test=null;year='';week='';if(sim123Page){const c=parent.FiSimulation123?.context();if(!c){allowed=false;status('Konteks ujian tidak tersedia.','error');return;}test={staffId:c.staffId,role:c.role,date:c.date,time:c.time,runId:c.runId,clockMode:'manual'};year=c.date.slice(0,4);}reset();$('gate').hidden=true;$('app').hidden=false;loadBoot();}
function revoke(){fiP03BSuspended=false;fiP03BUntil=0;allowed=false;uid='';test=null;boot=null;reset();$('testControls').hidden=true;$('testbar').hidden=true;$('app').hidden=true;$('gate').hidden=false;if($('dialog').open)$('dialog').close();}
window.addEventListener('message',e=>{if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='SEMAKMUR_ERPH_ACCESS')return;e.data.allowed?mount():revoke();});
if(parent!==window)parent.postMessage({type:'SEMAKMUR_ERPH_REQUEST'},location.origin);
// Preserve only an authorised, projected own summary in the existing iframe. No private forms, review or test state.
window.FiERPHWorkspace={
 suspend(){
  const reject=reason=>{console.info('[ERPH-PERF-P03B]',JSON.stringify({op:'park',reason}));return null;};
  if(!valid()||test||busy||lesson||inflight.size||tab!=='summary'||scopeData!=='own'||!boot||!data||$('dialog').open||$('processDialog').open)return reject('UNSAFE_CONTEXT');
  const hit=cache.get(weekKey('own'));const now=Date.now();if(!hit||hit.value!==data||now-hit.at>=45000||now<hit.at)return reject('STALE_WEEK');
  let projected;try{const raw=parent.FiDashboard?.erphWorkspaceProjection?.(uid,window,{...boot,selectedWeek:week,weekData:data});if(!raw)return reject('PROJECTION_REJECTED');projected=JSON.parse(raw);}catch(e){return reject('PROJECTION_ERROR');}
  if(!projected?.context?.viewer?.name||!projected.context.viewer.category||projected.weekData?.viewScope!=='own')return null;
  const until=Math.min(now+45000,hit.at+45000),selectedDay=summaryDay,savedClock=clockAnchor;
  const prior=er107Policies.get(data);
  const keep=er110PolicyFresh(prior)&&!prior.pending&&!prior.message&&parent.FiDashboard?.erphPolicyStamp?.(uid,window)===true?{at:prior.at,states:new Map(prior.states),policies:new Map([...prior.policies].map(([k,v])=>[k,{state:v.state,rph:v.rph,reasonCode:v.reasonCode||''}])),pdpcAvailable:prior.pdpcAvailable===true}:null;
  // Invalidate in-flight work and clear all form/record/review/preview/roster caches and DOM.
  reset();pendingView=null;staffSearch='';boot=projected;year=projected.year;week=projected.selectedWeek;data=projected.weekData;data.readSource='SESSION_MEMORY';scopeData='own';summaryDay=selectedDay;
  clockAnchor=savedClock||{server:data.clockMs,local:now};cache.set(weekKey('own'),{value:data,at:hit.at});
  if(keep){const ui={...keep,generation:er110PolicyGeneration,uiOnly:true,pending:false,message:''};er107Policies.set(data,ui);er110PolicyRAM.set(er110PolicyKey(data),ui);}
  $('dialogBody').innerHTML='';$('processMessage').textContent='';$('status').textContent='';$('testControls').innerHTML='';$('testbar').textContent='';$('identity').textContent='';$('tabs').innerHTML='';$('year').innerHTML='';$('week').innerHTML='';$('app').hidden=true;fiP03BSuspended=true;fiP03BUntil=until;
  return {until,name:projected.context.viewer.name,category:projected.context.viewer.category};
 },
 resume(){
  if(!fiP03BSuspended||Date.now()>=fiP03BUntil||!allowed||!uid||parent.FiAuthenticatedUser?.uid!==uid||document.hidden||!boot||!data)return false;
  fiP03BSuspended=false;fiP03BUntil=0;er110StartPolicyWatch();boot.context.clock=effectiveClock();boot.context.realClock=boot.context.clock;header();render();$('gate').hidden=true;$('app').hidden=false;status('');return true;
 }
};
// BB-0086: native modal, explicit state, real disabled controls, no optimistic success.
let processDisabled=[],processStarted=0,processTimer=null,er122Process=null;
function lockControls(){processDisabled=[...document.querySelectorAll('#app button:not(:disabled),#app select:not(:disabled),#app input:not(:disabled),#app textarea:not(:disabled),#dialog button:not(:disabled),#dialog select:not(:disabled),#dialog input:not(:disabled),#dialog textarea:not(:disabled)')];for(const el of processDisabled)el.disabled=true;$('app').inert=true;$('dialog').inert=true;$('app').setAttribute?.('aria-busy','true');}
function unlockControls(){for(const el of processDisabled)el.disabled=false;processDisabled=[];$('app').inert=false;$('dialog').inert=false;$('app').setAttribute?.('aria-busy','false');}
function processClose(){er122Process?.close();er122Process=null;if(processTimer!==null){clearInterval(processTimer);processTimer=null;}const d=$('processDialog');if(d?.open)d.close?.();}
function processState(kind,title,message){if(kind==='loading'&&tab==='bank'&&er109BankTab==='transisi'&&window.FiDialogCore?.progress){if(er122Process)er122Process.update(message);else er122Process=window.FiDialogCore.progress(message);return;}er122Process?.close();er122Process=null;const d=$('processDialog');if(!d)return;d.dataset&&(d.dataset.state=kind);$('processIcon').textContent=kind==='success'?'✓':kind==='error'?'!':'';$('processTitle').textContent=title;$('processMessage').textContent=fmtDate(message);$('processSpinner').hidden=kind!=='loading';$('processClose').hidden=kind==='loading';$('processClose').disabled=kind==='loading';$('processTime').hidden=kind!=='loading';if(!d.open)d.showModal?.();}
function processStep(message){if(busy){status(message,'loading');processState('loading','Sedang diproses',message);}}
function processStart(){processStarted=Date.now();processClose();processState('loading','Sedang diproses','Sila tunggu. Sistem sedang membaca sumber rasmi.');$('processTime').textContent='0 saat';if(typeof setInterval==='function')processTimer=setInterval(()=>{$('processTime').textContent=Math.floor((Date.now()-processStarted)/1000)+' saat';},1000);}
async function run(fn,deferProgress=false){if(busy)return;const serial=++runSerial,gen=epoch,perfAt=Date.now(),perfTab=tab;let perfOk=false,perfError='';busy=true;status(deferProgress?'':'Memproses…',deferProgress?'':'loading');lockControls();if(!deferProgress)processStart();try{await fn();if(gen===epoch&&serial===runSerial){const st=$('status');perfOk=st.className!=='error';if(st.className==='info')processState('success','Berjaya',st.textContent);else if(st.className==='error')processState('error','Perlu perhatian',st.textContent);else{status();processClose();}}}catch(e){perfError=/BB0105_BUDGET_(?:BUSY|CONFLICT)_BELUM_PROSES/i.test(String(e?.message||e))?'API_BUDGET_HOLD':/ERPH(?:99)?_SIBUK_BELUM_SIMPAN/i.test(String(e?.message||e))?'SCRIPT_LOCK_HOLD':/akses|sesi|permission|denied/i.test(String(e?.message||e))?'ACCESS':/rangkaian|network|respons|timeout/i.test(String(e?.message||e))?'NETWORK':/versi|berubah|rekod/i.test(String(e?.message||e))?'CONFLICT':/sahkan|pilih|lengkap|belum|tindakan/i.test(String(e?.message||e))?'VALIDATION':'OTHER';if(gen===epoch&&serial===runSerial){status(e.message,'error');processState('error','Tindakan belum selesai',e.message);}}finally{console.info('[ERPH-PERF-P01]',JSON.stringify({op:'ui-action',tab:perfTab,ok:perfOk,ms:Date.now()-perfAt,...(!perfOk?{reason:perfError||'UI_STATUS'}:{})}));if(serial===runSerial){busy=false;unlockControls();if(lesson?.p07State==='HOLD'&&!document.hidden)p07RenderStatus(lesson);if(lesson&&tab==='fill'&&(lesson.r42ApplyPolicy||er108Mode(lesson)==='auto')&&!document.hidden){delete lesson.r42ApplyPolicy;er108RefreshMode(lesson);}r42MaybeEnrich(lesson);if(processTimer!==null){clearInterval(processTimer);processTimer=null;}}}}
$('processDialog').addEventListener?.('cancel',e=>{if(busy)e.preventDefault();});
$('processClose').onclick=()=>{if(!busy)processClose();};
function er29Busy(msg){return /^(?:(?:e-RPH:\s*)?ERPH(?:99)?_SIBUK_BELUM_SIMPAN|BB0105_BUDGET_(?:BUSY|CONFLICT)_BELUM_PROSES)(?::|\s|$)/.test(msg);}
async function writeWithRetry(operation,p){
 if(operation==='erphSave'&&p.key&&p.action!=='reliefNote'&&!test)return er109SaveConfirmed(p);
 if(!valid())throw Error('Konteks sesi berubah.');
 processStep('Mengesahkan dan menyimpan rekod rasmi…');
 try{return await api(operation,p);}catch(e){const msg=String(e?.message||e);
 if(er29Busy(msg))throw Error('Fi-Sync sedang sibuk. Tiada simpanan dibuat dalam percubaan ini. Borang dikekalkan; cuba lagi selepas proses lain selesai.');
 if(/timeout|tiada respons|belum memberi respons|network|rangkaian|fetch|failed to fetch|gagal.*respons/i.test(msg))throw Error(msg+' Status simpanan belum dapat dipastikan. Gunakan Muat semula untuk semak rekod rasmi sebelum menghantar semula.');
 throw e;}
}
async function loadBoot(){const ticket=++requestSeq,bootAt=Date.now();return run(async()=>{const sessionEligible=!test&&!year&&!week;let sessionTicket=null,b=null;if(sessionEligible)try{sessionTicket=parent.FiDashboard?.erphSessionTicket?.(uid,window);}catch(e){}if(b?.perf124Display!==true&&b?.weekData?.days?.some(d=>d.date>=read90Clock().date))b=null;const reused=!!b;let bootSource=reused?'SESSION_MEMORY':'';if(!b){b=await read90Boot();bootSource=b?'FIRESTORE_DIRECT':'BACKEND';if(!b)b=await api('erphBoot',{...(year?{year}:{}),includeWeek:true,weekId:week,viewScope:'own',fastOwn:!test,fastSnapshot:!test,...(!test?{deferPolicy117:false,h06DirectFailure:h06DirectFailure('boot',year&&week?year:'',year&&week?week:'')}:{})});}if(/^GURU\s+PRA\s*SEKOLAH$/i.test(b?.context?.viewer?.category||'')&&!['ERPH-BB0108','ERPH-BB0108-R3','ERPH-BB0108-R4'].includes(b?.build))b=await api('erphBoot',{...(year?{year}:{}),includeWeek:true,weekId:week,viewScope:'own',fastOwn:true,fastSnapshot:false});if(b?.weekData?.readSource!=='FIRESTORE_DIRECT'&&!reused&&bootSource==='FIRESTORE_DIRECT')bootSource='BACKEND';if(ticket!==requestSeq||!valid())return;if(sessionEligible&&!reused&&(b?.directWeekSafe===true||b?.perf124Display===true)&&sessionTicket!==null&&sessionTicket!==undefined)try{parent.FiDashboard?.erphSessionRemember?.(uid,window,b,sessionTicket);}catch(e){/* optional RAM cache must never block boot */}boot=b;er110StartPolicyWatch();year=b.year;const current=b.weeks.find(w=>w.tarikhMula<=b.context.clock.date&&b.context.clock.date<=w.tarikhTamat);week=b.weeks.some(w=>w.idTakwim===week)?week:(current||b.weeks.find(w=>w.tarikhMula>b.context.clock.date)||b.weeks.at(-1))?.idTakwim||'';if(b.selectedWeek!==undefined)week=b.selectedWeek;header();if(b.weekData){if(b.weekData.viewScope!=='own')throw Error('Backend BB-0081 belum tersedia.');adoptWeek(b.weekData,'own');if(reused){const hit=cache.get(weekKey('own'));if(hit)hit.at=Date.now()-Math.max(0,Number(b.perf124AgeMs)||0);}summaryDay=summaryDefault();render();if(bootSource==='FIRESTORE_DIRECT')h04RenewOnUse(b.weekData);console.info('[ERPH-BOOT-BB0124-R2]',JSON.stringify({source:bootSource,weekSource:b.weekData.readSource||bootSource,policyDeferred:b.weekData.policyDeferred117===true,ms:Date.now()-bootAt}));}else if(b.weekError){data=null;render();status(b.weekError,'error');}else await loadWeek();const resume=pendingView;pendingView=null;if(resume&&test&&data){if(resume.tab==='fill'&&resume.lessonKey&&lookup(resume.lessonKey)&&allowOpen(lookup(resume.lessonKey))){await openLesson(resume.lessonKey);restoreTestDraft(resume.draft);}else if(resume.tab==='attendance'){tab='attendance';attendancePick=resume.attendancePick;render();if(attendancePick.classId)await attendanceLoad();}}});}
// H04: a successful DIRECT boot nearing expiry can request one fresh, authorized
// renewal AFTER UI paint. Not a poll, not a new API, and never a cached authority.
const h04Renewed=new Set();
function h04RenewOnUse(v){
 const expiry=v?.r25ExpiresAt,remaining=expiry-Date.now(),route=v?.r25Prepared;
 if(test||!valid()||document.hidden||v?.read125Display!==true||!['boot','datedBoot','own'].includes(route)||!Number.isFinite(expiry)||remaining<=0||remaining>4*60000||Date.now()<read90QuotaUntil)return;
 const g=epoch,u=uid,y=year,w=week,context=r25Context(),k=JSON.stringify([g,u,y,w,route,expiry]);
 if(h04Renewed.has(k))return;
 setTimeout(()=>{if(g!==epoch||u!==uid||!valid()||document.hidden||busy||tab!=='summary'||context!==r25Context()||Date.now()>=expiry||Date.now()<read90QuotaUntil||h04Renewed.has(k))return;
  h04Renewed.add(k);while(h04Renewed.size>12)h04Renewed.delete(h04Renewed.values().next().value);
  void (route==='own'?api('erphWeek',{year:y,weekId:w,viewScope:'own',fastSnapshot:false,deferPolicy117:false}):api('erphBoot',{year:y,includeWeek:true,weekId:w,viewScope:'own',fastOwn:true,fastSnapshot:true,deferPolicy117:false})).then(r=>console.info('[SEMAKMUR-H04]',JSON.stringify({op:'foreground-renew',published:!!r?.rc2Published}))).catch(()=>console.info('[SEMAKMUR-H04]',JSON.stringify({op:'foreground-renew',published:false})));
 },0);
}
document.addEventListener('pointerup',()=>{if(valid()&&!busy&&tab==='summary'&&scopeData==='own')h04RenewOnUse(data);},{passive:true});
function header(){const c=boot.context;if(sim123Page){$('year').disabled=true;}const h=$('fi-ml-erph-context');if(h)h.textContent='Sesi '+year+' · '+String(c.role||'Guru').toUpperCase()+' · '+(c.test?'Mod ujian':'Rasmi');const years=[...new Set([String(Number(c.clock.date.slice(0,4))-1),c.clock.date.slice(0,4),String(Number(c.clock.date.slice(0,4))+1),year])].sort();$('year').innerHTML=years.map(y=>opt(y,y,year)).join('');$('week').innerHTML=boot.weeks.map(w=>opt(w.idTakwim,'Minggu '+w.mingguKe,week)).join('')||opt('','Tiada minggu rasmi','');$('identity').textContent=c.viewer.name+' · '+c.role.toUpperCase()+' · '+fmtDate(c.clock.date)+(c.test?' '+c.clock.time:'');$('test').hidden=sim123Page||!!parent.FiSimulation123||!c.realAdmin||!!test;$('testbar').hidden=!c.test;$('testbar').textContent=c.test?'UJIAN · '+c.role.toUpperCase()+' | '+fmtDate(c.clock.date)+' '+c.clock.time+' · Data rasmi; kehadiran/RPH ujian terasing':'';renderTestControls();tabs();}
function tabs(){const t=[['summary','Ringkasan'],['fill','Isi RPH'],['directory','Direktori'],...(sim123Page?[]:[['relief','Relief']])];if(boot.context.test&&!sim123Page)t.push(['attendance','Kehadiran ujian']);if(boot.context.gpk||boot.context.gb||boot.context.admin)t.push(['review','Semakan']);if(boot.context.admin&&!boot.context.test)t.push(['bank','Bank RPH']);if(!test&&(boot.context.admin||boot.context.gb||boot.context.gpk||(data?.days||[]).some(d=>d.lessons?.some(b=>b.coPI||String(b.subjectCode).toUpperCase()==='PI'&&b.teachers?.length>1))))t.push(['settings','Tetapan']);const visible=r42Mobile()&&!test?t.filter(([id])=>['summary','fill','relief','review'].includes(id)):t;$('tabs').innerHTML=visible.map(([id,n])=>'<button data-tab="'+id+'" class="'+(tab===id?'active':'')+'">'+n+'</button>').join('');}
function adoptWeek(r,sc=readScope(),fresh=true,notify=true){
 if(fresh){if(Number.isFinite(r.clockMs))clockAnchor={server:r.clockMs,local:Date.now()};if(r.clock)boot.context.clock=r.clock;cache.set(weekKey(sc),{value:r,at:Date.now()});}
 data=r;scopeData=sc;if(r.supervision)boot.supervision=r.supervision;updateTimings(r);
 const c=effectiveClock();if(c.date){boot.context.clock=c;$('identity').textContent=boot.context.viewer.name+' · '+boot.context.role.toUpperCase()+' · '+fmtDate(c.date)+(test?' '+c.time:'')+(r.readSource==='FIRESTORE_DIRECT'?' · Firestore langsung':r.readSource==='SESSION_MEMORY'?' · Paparan sesi terakhir':'');if(test){if(test.clockMode==='real'){const dt=$('testDate'),tm=$('testTime');if(dt)dt.value=c.date;if(tm)tm.value=c.time;} $('testbar').textContent='UJIAN · '+boot.context.role.toUpperCase()+' | '+fmtDate(c.date)+' '+c.time+' · Data rasmi; kehadiran/RPH ujian terasing';const clock=$('effectiveClock');if(clock)clock.textContent=fmtDate(c.date)+' '+c.time+' MYT';}}
 if(notify)render();
}
async function fetchWeek(sc,w,key,force=false){
 if(inflight.has(key))return inflight.get(key);
 const gen=epoch,version=cacheVersion;
 const promise=(async()=>{const r=(!force?await read90Week(w,sc):null)||await api('erphWeek',{weekId:w,viewScope:sc,fastSnapshot:!force&&!test,...(!test?{deferPolicy117:false,rc2Recover:!force,h06DirectFailure:h06DirectFailure(sc,year,w)}:{})});if(gen!==epoch||version!==cacheVersion)return null;
 console.info('[ERPH-V4-RC2-WEEK]',JSON.stringify({scope:sc,level:r.rc2Recovery==='TARGETED_RECORDS'?'TARGETED_RECOVERY':r.readSource==='FIRESTORE_DIRECT'?'DIRECT':'EMERGENCY_FULL'}));
 if(r.viewScope!==sc)throw Error('Skop data tidak sepadan. Muat semula portal.');
 cache.set(key,{value:r,at:Date.now()});
 if(weekKey()===key){if(!lesson&&!busy)adoptWeek(r,sc,true);else if(!lesson)adoptWeek(r,sc,true,false);}
 return r;})();
 inflight.set(key,promise);try{return await promise;}finally{if(inflight.get(key)===promise)inflight.delete(key);}
}
async function loadWeek(force=false){
 if(!week){data=null;render();return;}
 const sc=readScope(),w=week,key=weekKey(sc,w),hit=cache.get(key);
 if(!force&&hit&&Date.now()>=hit.at&&Date.now()-hit.at<(test?180000:45000)){adoptWeek(hit.value,sc,false);return;}
 const r=await fetchWeek(sc,w,key,force);if(r&&weekKey()===key)adoptWeek(r,sc,true);
}
async function changeWeek(w){if(lesson&&!await fillMayLeave()){$('week').value=week;return;}clearForms();week=w;lesson=null;pick={day:'',key:''};dirDay='';reviewDay='';summaryDay='';attendanceView=null;attendancePick={date:'',classId:''};if(tab==='relief'){render();return;}const hit=cache.get(weekKey());if(hit&&Date.now()>=hit.at&&Date.now()-hit.at<(test?180000:45000)){console.info('[ERPH-PERF-R4.1]',JSON.stringify({op:'WEEK_CACHE',week:w,ageMs:Date.now()-hit.at}));adoptWeek(hit.value,readScope(),false,false);summaryDay=summaryDefault();render();if(Date.now()-hit.at>180000)fetchWeek(readScope(),week,weekKey()).catch(()=>{});}else{data=null;scopeData='';syncSummaryToolbar();$('view').innerHTML='<div class="panel muted">Memuatkan minggu dipilih…</div>';run(async()=>{await loadWeek();summaryDay=summaryDefault();render();});}}
async function switchTab(next){if(r42Mobile()&&!test&&!['summary','fill','relief','review'].includes(next))return;if(next==='review'&&!(boot?.context?.admin||boot?.context?.gb||boot?.context?.gpk))return;if(lesson&&!await fillMayLeave())return;tab=next;lesson=null;if(next==='fill')pick.key='';if(['bank','settings','relief'].includes(tab)){render();return;}const hit=cache.get(weekKey());if(hit&&Date.now()>=hit.at&&Date.now()-hit.at<(test?180000:45000)){adoptWeek(hit.value,readScope(),false,false);render();}else if(['summary','fill','directory','review','attendance','relief'].includes(tab)){data=null;scopeData='';syncSummaryToolbar();$('view').innerHTML='<div class="panel muted">Memuatkan paparan…</div>';run(()=>loadWeek());}else render();
 if(tab==='attendance'&&attendancePick.classId&&!attendanceView&&!busy)run(attendanceLoad);
}
// One request per loaded weekly snapshot. The verified result stays in session RAM.
const er107Policies=new WeakMap(),er110PolicyRAM=new Map();
const ER110_POLICY_TTL=90000; // unchanged direct planning proof
const R42_POLICY_UI_TTL=300000; // advisory only, bounded on explicit navigation
let r42Passive=false,r42DayRefresh='';
function r42UiPolicyFresh(s){return !!s&&s.generation===er110PolicyGeneration&&Number.isFinite(s.at)&&Date.now()>=s.at&&Date.now()-s.at<(s.message||s.uiOnly?ER110_POLICY_TTL:R42_POLICY_UI_TTL);}
function r42PassiveRender(){const old=r42Passive;r42Passive=true;try{render();}finally{r42Passive=old;}}

let er110PolicyGeneration=0,er110PolicyInvalidatedAt=0;
function er110PolicyKey(v){return JSON.stringify([epoch,er110PolicyGeneration,uid,year,week,(v?.days||[]).flatMap(d=>d.lessons||[]).filter(b=>b.mine).map(b=>[b.key,b.date,b.start,b.end,b.version,b.hash,b.teachers])]);}
function er110PolicyFresh(s){return !!s&&!s.uiOnly&&s.generation===er110PolicyGeneration&&Number.isFinite(s.at)&&Date.now()>=s.at&&Date.now()-s.at<ER110_POLICY_TTL;}
function er110ClearPolicy(){h06ClearContexts();er110PolicyGeneration++;er110PolicyInvalidatedAt=Date.now();er110PolicyRAM.clear();if(data)er107Policies.delete(data);if(data?.ownPolicy)delete data.ownPolicy;}

function er107Status(b){
 const p=er107Policies.get(data);return !test&&scopeData==='own'&&(p?.generation===undefined||p.generation===er110PolicyGeneration)&&p?.states?.get(b.key);
}
function er108WeekPolicy(b){
 const p=er107Policies.get(data);return !test&&scopeData==='own'&&(p?.generation===undefined||p.generation===er110PolicyGeneration)?p?.policies?.get(b?.key):null;
}
function er108AutoReason(b,p=er108WeekPolicy(b)){
 return b?.teachers?.length===1&&p?.rph==='REQUIRED'&&['REPORTED','CONFIRMED'].includes(p.state)?({CUTI:'Guru bercuti',RASMI:'Urusan rasmi',KECEMASAN:'Kecemasan'}[p.reasonCode]||''):'';
}
function er107Waiting(){return !test&&scopeData==='own'&&er107Policies.get(data)?.pending===true;}
function er107Exempt(b){return b?.rphExempt===true||er107Status(b)==='EXEMPT';}
function er107ReadWeek(){
 if(r42Passive||test||!valid()||scopeData!=='own'||!data||!['summary','fill'].includes(tab))return;
 const snapshot=data,gen=epoch,key=er110PolicyKey(snapshot),prior=er110PolicyRAM.get(key),current=er107Policies.get(snapshot);
 const incoming=snapshot.ownPolicy?.checkedAt||snapshot.clockMs||0,hasNew=!!snapshot.ownPolicy&&incoming>=er110PolicyInvalidatedAt&&incoming>(prior?.at||0);
 if(!hasNew&&current?.generation===er110PolicyGeneration&&(current.pending||r42UiPolicyFresh(current)))return;
 if(!hasNew&&(prior?.pending||r42UiPolicyFresh(prior))){er107Policies.set(snapshot,prior);return;}
 const lessons=snapshot.days.flatMap(d=>d.lessons).filter(b=>b.mine);
 const state={message:'',pending:true,states:new Map(),policies:new Map(),at:0,generation:er110PolicyGeneration};
 er107Policies.set(snapshot,state);er110PolicyRAM.set(key,state);while(er110PolicyRAM.size>12)er110PolicyRAM.delete(er110PolicyRAM.keys().next().value);
 if(!lessons.length){state.pending=false;state.at=Date.now();return;}
 const accept=result=>{
  if(result.schema!==2||!Array.isArray(result.sessions)||result.sessions.length!==lessons.length)throw Error('POLICY_SHAPE');
  const states=new Map(),policies=new Map();
  result.sessions.forEach((policy,i)=>{
    if(policy.key!==undefined&&policy.key!==lessons[i].key)throw Error('POLICY_SCOPE');
    const stateCode=policy.state==='CONFIRMED'&&policy.rph==='EXEMPT'?'EXEMPT':policy.state==='UNCONFIRMED'?'HOLD':policy.rph==='REQUIRED'&&['NO_MATCH','REPORTED','CONFIRMED'].includes(policy.state)?'REQUIRED':'HOLD';
    states.set(lessons[i].key,stateCode);policies.set(lessons[i].key,policy);
  });
  state.states=states;state.policies=policies;state.pdpcAvailable=result.pdpcAvailable===true;state.message='';state.pending=false;state.at=Date.now();
 };
 const checked=snapshot.ownPolicy?.checkedAt||snapshot.clockMs;
 if(snapshot.ownPolicy&&Number.isFinite(checked)&&checked>=er110PolicyInvalidatedAt&&Date.now()-checked<ER110_POLICY_TTL&&Date.now()>=checked){try{accept(snapshot.ownPolicy);state.at=checked;state.uiOnly=snapshot.ownPolicy.uiOnly===true;delete snapshot.ownPolicy;return;}catch(e){delete snapshot.ownPolicy;}}
 const slots=lessons.map(b=>({date:b.date,from:b.start,to:b.end})),start=slots.map(s=>s.date).sort()[0];
 (async()=>{if(snapshot.read125Display===true){const v=await read90WeekCurrent(snapshot.week.idTakwim,'own');if(v?.ownPolicy&&er110PolicyKey(v)===key)return v.ownPolicy;}
 return api('erphWeek',{viewScope:'own',weekId:week,kb107PolicyOnly:true,start,slots});})().then(result=>{if(valid()&&epoch===gen){accept(result);state.uiOnly=result.uiOnly===true;}}).catch(()=>{state.message='Ketetapan keberadaan belum disahkan. Tekan Muat semula untuk menyemak semula.';state.states=new Map(lessons.map(b=>[b.key,'HOLD']));state.at=Date.now();})
 .finally(()=>{state.pending=false;if(valid()&&epoch===gen&&scopeData==='own'&&er110PolicyKey(data)===key&&er110PolicyRAM.get(key)===state){er107Policies.set(data,state);if(tab==='summary'||tab==='fill'&&!lesson)render();else if(tab==='fill'&&lesson){lesson.policy=state.policies.get(lesson.lesson.key)||null;lesson.r4PolicyPending=false;if(!busy)er108RefreshMode(lesson);else lesson.r42ApplyPolicy=true;}}});
}
function er107Badge(b){
 return er107Exempt(b)?'<span class="tag complete">Dikecualikan RPH</span>':tag(lessonStatus(b))+(er107Waiting()?'<small class="ref-time">Ketetapan sedang disemak</small>':er107Status(b)==='HOLD'?'<small class="ref-time">Ketetapan belum disahkan</small>':'');
}
function er107ReviewBadge(b){if(b.rphExempt)return '<span class="tag complete">Dikecualikan RPH</span>';
 if(test||b.kb107Primary==='REQUIRED')return tag(lessonStatus(b));
 if(b.kb107Primary==='EXEMPT')return '<span class="tag complete">Dikecualikan RPH</span>';
 return b.record?tag(b.record.status)+'<small class="ref-time">Ketetapan belum disahkan</small>':'Ketetapan belum disahkan';
}
function er107ReviewRow(id,name,lessons){
 const rows=lessons.filter(b=>!b.mine&&b.teachers[0]===id);
 const official=!test;
 const count=(policy)=>rows.filter(b=>b.kb107Primary===policy).length;
 const eligible=official?rows.filter(b=>b.kb107Primary==='REQUIRED'):rows;
 const held=rows.length-count('REQUIRED')-count('EXEMPT');
 return '<tr><td>'+esc(name)+'</td><td>'+rows.length+'</td>'+
 (official?'<td>'+count('EXEMPT')+'</td><td>'+held+'</td>':'<td>—</td><td>—</td>')+
 ['missing','submitted','complete','approved'].map(st=>'<td>'+eligible.filter(b=>(b.record?.status||'missing')===st).length+'</td>').join('')+'</tr>';
}

function lessonStatus(b){if(b.record)return b.record.status;if(b.timing&&!b.timing.canSubmit)return 'locked';if(b.timing)return b.timing.late?'late':'ready';return 'missing';}
function allowOpen(b){return !!b&&(!!b.record||b.timing?.canSubmit===true);}
function canFill(b){return !er107Exempt(b)&&b.mine&&b.timing?.canSubmit===true&&!['complete','approved'].includes(b.record?.status);}
function reflectionState(r){return r?.reflectionState||(['complete','approved'].includes(r?.status)||r?.completedAt&&r?.reflection?'complete':r?.pi?.parts?.length||r?.reflection&&Object.keys(r.reflection).length?'draft':'none');}
function reflectionHtml(b){if(er107Exempt(b))return '—';const state=reflectionState(b.record),t=b.timing;if(b.record?.pdpcState==='NOT_CONDUCTED')return '<span class="tag complete">PdPc tidak dilaksanakan</span>';if(state==='complete')return '<span class="tag complete">Lengkap</span>';const cause=er108AutoReason(b)||(tab==='review'&&b.kb107Reason?({CUTI:'Guru bercuti',RASMI:'Urusan rasmi',KECEMASAN:'Kecemasan'}[b.kb107Reason]||''):'');if(cause)return '<span class="tag draft">'+esc(cause)+'</span><small class="ref-time">'+(t?.canComplete?'Catatan diperlukan':'Catatan selepas sesi')+'</small>';if(state==='draft')return '<span class="tag draft">Draf refleksi</span>';if(t?.canReflect)return '<span class="tag missing">Belum diisi</span>';if(t)return '<span class="tag locked">Belum dibuka</span><small class="ref-time">'+esc(fmtDate(t.reflect))+'</small>';return '<span class="tag missing">Belum diisi</span>';}
function lessonButton(b,label){return allowOpen(b)?button(label,'lesson:'+b.key,'primary'):'<button disabled title="Dibuka '+esc(fmtDate(b.timing?.earliest||'—'))+'">Terkunci</button>';}
function rowActions(b){
 if(er107Exempt(b))return '';
 const r=b.record,t=b.timing||{},cause=er108AutoReason(b);
 if(!b.mine)return r?button('Semak','record:'+r.id):'—';
 if(!r)return lessonButton(b,'Isi RPH');
 if(['complete','approved'].includes(r.status))return button('Buka RPH','record:'+r.id,'primary');
 if(!t.canSubmit)return button('Buka RPH','record:'+r.id);
 if(r.status==='draft')return lessonButton(b,'Sambung RPH');
 if(cause&&t.canComplete)return button('Isi catatan','reflect:'+b.key,'primary');
 if(!cause&&t.canReflect&&reflectionState(r)!=='complete')return button(reflectionState(r)==='draft'?'Sambung refleksi':'Isi refleksi','reflect:'+b.key,'primary');
 return lessonButton(b,r.status==='returned'?'Betulkan RPH':'Buka RPH');
}
// BB0107: show only open, editable own sessions; keep a read-only session opened from Ringkasan.
function fillDays(){return (data?.days||[]).filter(d=>d.status==='SEKOLAH'&&d.lessons.some(b=>canFill(b)||lesson?.lesson?.key===b.key&&b.mine&&allowOpen(b)));}
function fillSlots(d){return (d?.lessons||[]).filter(b=>canFill(b)||lesson?.lesson?.key===b.key&&b.mine&&allowOpen(b)).sort((a,b)=>a.start.localeCompare(b.start)||a.className.localeCompare(b.className));}
function er126ActivityLabel(b){return b?.special?.programme==='TRANSISI'?b.special.activity:(b?.subjectCode||b?.subjectName||'');}
function selectorHtml(){const days=fillDays();if(!days.some(d=>d.date===pick.day)){pick.day=days.find(d=>d.date===effectiveClock().date)?.date||days[0]?.date||'';pick.key='';}const slots=fillSlots(days.find(d=>d.date===pick.day));if(!slots.some(b=>b.key===pick.key))pick.key='';return '<div class="fill-selectors form-grid"><label class="field">Hari / tarikh<select id="pickDay" '+(!days.length?'disabled':'')+'>'+(!days.length?opt('','Tiada sesi dibuka',''):days.map(d=>opt(d.date,dayLabel(d.date),pick.day)).join(''))+'</select></label><label class="field">Aktiviti / Subjek · Kelas · Waktu<select id="pickSlot" '+(!slots.length?'disabled':'')+'>'+opt('','Pilih sesi',pick.key)+slots.map(b=>opt(b.key,er126ActivityLabel(b)+' · '+b.className+' · '+b.start+' – '+b.end,pick.key)).join('')+'</select></label></div>';}
function fillSection(n,title,extra=''){return '<div class="fill-section-head"><h2><span class="fill-step">'+n+'</span>'+title+'</h2>'+extra+'</div>';}
function basicValue(label,value){return '<div class="fill-value"><span>'+esc(label)+'</span><b>'+esc(value??'—')+'</b></div>';}
let er127LessonError=null;
function fillBasic(x){const selectors=selectorHtml(),b=x?.lesson||lookup(pick.key),r=x?.record;
 if(b?.special?.programme==='TRANSISI'){
  const sp=b.special,roster=x?.roster;
  return '<section class="panel fill-section" id="basicPanel">'+fillSection(1,'Maklumat Asas',tag(r?.status||lessonStatus(b)))+selectors+'<div class="fill-meta">'+basicValue('Program','Transisi Tahun 1')+basicValue('Kelas',b.className)+basicValue('Waktu',b.start+' – '+b.end)+basicValue('Komponen',sp.component||sp.activity.split(' — ')[0])+basicValue('Tema',sp.theme)+basicValue('Aktiviti',sp.activity)+basicValue('Kod aktiviti',sp.activityCode||'—')+basicValue('Guru bertugas',(b.teacherNames||[]).join(' / '))+basicValue('Bilangan murid',roster?roster.pupils?.length:er127LessonError?.key===b.key?'Belum tersedia':'Belum dimuatkan')+basicValue('Bank RPH',r?'Rekod tersimpan':sp.bankState==='MANUAL'?'Isi manual':'Aktif')+(roster?basicValue('Sumber murid',roster.source):'')+'</div>'+(!x&&pick.key?'<div class="warn">'+esc(er127LessonError?.key===b.key?er127LessonError.message:'Sesi belum dimuatkan.')+' '+button('Cuba semula','lesson:'+b.key)+'</div>':'')+(x?.reflectionOnly&&x.editable?'<div class="actions fill-basic-actions">'+button('Edit rancangan','editPlan:'+b.key)+button('Semak kehadiran terkini','refreshRoster:'+b.key)+'</div>':'')+'</section>';
 }
return '<section class="panel fill-section" id="basicPanel">'+fillSection(1,'Maklumat Asas',b?tag(r?.status||lessonStatus(b)):'')+selectors+'<div class="fill-meta">'+basicValue('Kelas',b?.className)+basicValue('Subjek',b?.subjectName)+basicValue('Waktu PdPc',b?b.start+' – '+b.end:null)+basicValue('Bilangan murid',er108Mode(x)||x?.roster?.attendance==='TIDAK_BERKENAAN'?'Tidak berkenaan':x?.p07State||x?.roster?.attendance==='BELUM_DIBACA'?'Belum dibaca':x?.roster?.pupils?.length)+basicValue('Model',x?.model)+ (b?.teachers?.length>1?basicValue('Pengajaran','Bersama'): '')+'</div>'+(x?'<div class="actions fill-basic-actions">'+(p07Pending(x)?'':button('Sejarah kelas / subjek','history'))+(x.reflectionOnly&&x.editable?button('Edit rancangan / tukar tajuk','editPlan:'+b.key)+(er108Mode(x)?'':button('Semak kehadiran terkini','refreshRoster:'+b.key)):'')+'</div>':pick.key?'<div class="actions fill-basic-actions">'+button('Buka semula','lesson:'+pick.key)+'</div>':'')+'</section>';}
function bankMeta(bank,key,local){if(typeof bank?.[key]==='string'&&bank[key].trim())return bank[key];const ref=String(bank?.textbookRef||'');const re=new RegExp('(?:^|[\\n;·|])\\s*'+local+'\\s*:\\s*([^\\n;·|]+)','i');return ref.match(re)?.[1]?.trim()||'—';}
function numberField(k,n,value,locked){return '<label class="field fill-number-field '+(['objective','success'].includes(k)?'':'wide')+'">'+esc(n)+'<div class="number-editor"><div class="number-gutter" aria-hidden="true"></div><textarea id="content-'+k+'" '+(locked?'readonly':'')+'>'+esc(value||'')+'</textarea></div></label>';}
function fillContent(x){const bank=x?.selected,locked=!x?.editable||x?.reflectionOnly===true;
 if(x?.lesson?.special?.programme==='TRANSISI'){
  return '<section class="panel fill-section" id="contentPanel">'+fillSection(2,'Kandungan RPH')+(!x.record&&x.lesson.special.bankState==='MANUAL'?'<p class="muted">Bank belum aktif. Isi rancangan aktiviti secara manual.</p>':'')+'<div class="form-grid fill-content-grid">'+Object.entries(fields).map(([k,n])=>numberField(k,n,x.content?.[k],locked||!bank)).join('')+'</div></section>';
 }
 const variantIndex=bank?.variants?.findIndex(v=>Object.keys(fields).every(k=>(v[k]||'')===(x.content?.[k]||'')))??-1,variantValue=variantIndex<0?'':String(variantIndex);return '<section class="panel fill-section" id="contentPanel">'+fillSection(2,'Kandungan RPH')+(x?.lesson?.special?.bankState==='MANUAL'?'<p class="muted">Bank Transisi belum aktif. Kandungan panduan sementara boleh dipinda dan mesti disemak sebelum dihantar.</p>':'')+'<div class="form-grid fill-content-grid">'+(x?topicDropdown(x,bank,locked):'<div class="field"><b>Tajuk buku teks / kurikulum</b><select disabled><option>Pilih sesi dahulu</option></select></div>')+'<label class="field">Variasi RPH<select id="variant" '+(locked||!bank?'disabled':'')+'>'+opt('','Kandungan semasa',variantValue)+(bank?.variants||[]).map((v,i)=>opt(String(i),'Variasi '+(i+1),variantValue)).join('')+'</select></label><div class="fill-meta fill-book wide">'+basicValue('Tema',bankMeta(bank,'theme','Tema'))+basicValue('Unit',bankMeta(bank,'unit','Unit'))+basicValue('Tajuk',bankMeta(bank,'title','Tajuk'))+basicValue('Rujukan buku teks',bank?.textbookRef||'—')+'</div><div class="fill-standard"><b>Standard Kandungan (SK)</b><div class="standard-value">'+(r42Mobile()&&!test?String(bank?.sk||'—').split(/\r?\n|;(?=\s*\d)/).map(v=>v.trim()).filter(Boolean).map(v=>'<div class="standard-item">'+esc(v)+'</div>').join(''):esc(bank?.sk||'—'))+'</div></div><div class="fill-standard"><b>Standard Pembelajaran (SP)</b><div class="standard-value">'+(bank?.sp?.length?bank.sp.map(v=>'<div class="standard-item">'+esc(v.code+' · '+v.text)+(v.maxTP?' <span class="tag">TP'+esc(v.maxTP)+'</span>':'')+'</div>').join(''):'—')+'</div></div>'+Object.entries(fields).map(([k,n])=>numberField(k,n,x?.content?.[k],locked||!bank)).join('')+'</div>'+(bank?.source?'<details class="fill-provenance"><summary>Sumber kurikulum</summary><span>'+esc(bank.source)+' · Versi '+esc(bank.revision)+'</span></details>':'')+ (x&&!bank&&!x.bank?.length?'<div class="warn fill-notice">Bank RPH belum tersedia.</div>':'')+'</section>';}
function r43AttendanceBlocked(x){return !!x&&x.timing?.canReflect===true&&(!!x.p07State||x.roster?.attendance!=='DISAHKAN');}
function r43AttendanceButton(x){const act=x.roster?.attendance==='ROSTER_BERBEZA'?'rebaseRoster':'refreshRoster:'+x.lesson.key;return '<div class="r43-attendance-action">'+button(x.roster?.attendance==='ROSTER_BERBEZA'?'Gunakan roster rasmi terkini':'Semak kehadiran',act)+'</div>';}
function fillReflection(x){if(x?.editable&&er108Mode(x))return '<section class="panel fill-section" id="reflectionPanel" hidden></section>';if(x?.lesson?.coPI&&x.timing?.canReflect&&!x.pi?.ready)return '<section class="panel fill-section" id="reflectionPanel"><h3>Refleksi PI</h3><p class="warn">'+esc(x.pi?.message||'Agihan PI belum ditetapkan.')+'</p></section>';if(r42Mobile()&&!test&&r43AttendanceBlocked(x)){return '<section class="panel fill-section" id="reflectionPanel">'+fillSection(3,'Refleksi','<span class="tag locked">Kehadiran belum disahkan</span>')+(x.editable?r43AttendanceButton(x):'')+'</section>';}if(x?.p07State){const pending=p07Pending(x),note=x.p07State==='HOLD'?'Pengesahan rasmi belum selesai. Kandungan anda dikekalkan.':pending?'Kehadiran rasmi sedang disemak. Anda boleh mengisi kandungan sementara menunggu.':'Refleksi dibuka '+fmtDate(x.timing.reflect)+'. Senarai murid akan dibaca apabila diperlukan.';return '<section class="panel fill-section" id="reflectionPanel">'+fillSection(3,'Refleksi','<span class="tag locked">'+(pending?'Belum disahkan':'Belum dibuka')+'</span>')+'<div class="info">'+esc(note)+'</div>'+(x.p07State==='HOLD'?button('Semak kehadiran terkini','refreshRoster:'+x.lesson.key):'')+'</section>';}const bank=x?.selected,t=x?.timing||{},roster=x?.roster,r=x?.record,b=x?.lesson;const label=!x||!t.canReflect&&!r?.reflection?'Belum dibuka':!x.editable?'Baca sahaja':roster.attendance!=='DISAHKAN'?'Kehadiran belum disahkan':'Dibuka';let html='<section class="panel fill-section" id="reflectionPanel">'+fillSection(3,'Refleksi','<span class="tag '+(label==='Dibuka'?'ready':'locked')+'">'+esc(label)+'</span>');if(x&&!t.canReflect&&!r?.reflection&&t.reflect)html+='<div class="fill-lock-note">Dibuka '+esc(fmtDate(t.reflect))+'</div>';if(bank){if(t.canReflect&&x.editable&&roster.attendance!=='DISAHKAN')html+='<div class="warn fill-notice">Kehadiran belum disahkan. '+button('Semak kehadiran terkini','refreshRoster:'+b.key)+'</div>';if(t.canReflect&&roster.attendance==='ROSTER_BERBEZA'&&x.editable)html+=button('Gunakan roster rasmi terkini','rebaseRoster');for(const [i,v] of bank.sp.entries())html+='<div class="reflect fill-reflect" id="refpanel-'+i+'">'+refPanel(i)+'</div>';}else{html+='<div class="reflect fill-reflect"><h3>Standard Pembelajaran</h3><div class="ref-groups">'+Object.values(refGroups).map(n=>'<label class="field">'+esc(n)+'<select disabled><option>Pilih nama murid</option></select></label>').join('')+'</div><label class="fill-confirm"><input type="checkbox" disabled> Sahkan baki murid mencapai objektif.</label></div>';}return html+'</section>';}
function renderFillEmpty(){ const excluded=(data?.days||[]).flatMap(d=>(d.excluded||[]).filter(x=>x.mineSlotCount>0)); $('view').innerHTML='<div class="fill-workspace r4-empty-fill">'+fillBasic(null)+fillContent(null)+fillReflection(null)+(excluded.length?'<div class="warn">Model kurikulum belum tersedia: '+[...new Set(excluded.map(x=>x.className))].map(esc).join(' / ')+'</div>':'')+'</div>';syncNumberFields();}
// Numbers are display-only. The original textarea value and save payload are unchanged.
function syncNumberFields(target){
 for(const el of target?.matches?.('.number-editor textarea')?[target]:document.querySelectorAll('.number-editor textarea')){
  const g=el.previousElementSibling;if(!g||!el.clientWidth)continue;
  const st=getComputedStyle(el);for(const prop of ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','wordSpacing','paddingTop','paddingRight','paddingBottom','paddingLeft','whiteSpace','overflowWrap','wordBreak','tabSize'])g.style[prop]=st[prop];
  el.style.height='auto';el.style.height=Math.max(74,el.scrollHeight+2)+'px';g.style.width=el.clientWidth+'px';let i=0;
  g.innerHTML=el.value.split(/\r?\n/).map((line,j)=>{const marker=line.trim()||j===0&&el.value===''?++i+'.':'';const own=marker&&new RegExp('^\\s*'+i+'[.)]\\s+').test(line);return '<div class="number-line"><span class="number-marker">'+(own?'':marker)+'</span><span class="number-mirror">'+esc(line||'\u00a0')+'</span></div>';}).join('');
 }
}

window.addEventListener('resize',syncNumberFields);document.fonts?.ready.then(()=>syncNumberFields());document.addEventListener('input',e=>{if(e.target.matches('.number-editor textarea'))syncNumberFields(e.target);});
function fillRefSignature(v){return JSON.stringify(Object.fromEntries(Object.entries(v||{}).filter(([k,x])=>x?.confirm||Object.keys(refGroups).some(g=>x?.[g]?.length)).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,{confirm:!!x.confirm,...Object.fromEntries(Object.keys(refGroups).map(g=>[g,[...(x[g]||[])].sort()]))}])));}
async function fillMayLeave(){if(lesson?.lesson?.pra&&lesson.editable){const p=er110PraDraft(lesson),r=lesson.record?.praContent||{},dirty=p.theme!==(r.theme||'')||p.subtheme!==(r.subtheme||'')||p.dailyReflection!==(r.dailyReflection||'')||p.blocks.some((b,i)=>Object.keys(b).some(k=>b[k]!==(r.blocks?.[i]?.[k]||'')))||!!lesson.pdpcNote||lesson.pdpcConfirm;return !dirty||await r43Confirm('Tukar sesi tanpa menyimpan pindaan RPH Pra?');}if(lesson?.r6Held&&Date.now()<lesson.r6Held.r6HeldUntil&&Object.keys(lesson.r6Held.reflection||{}).length)return await r43Confirm('Tukar sesi tanpa menyimpan draf refleksi ini?');if(!lesson?.editable||!lesson.selected)return true;const r=lesson.record;const dirty=!!lesson.pdpcNote||lesson.pdpcConfirm===true||lesson.selected.id!==r?.bank?.id||Object.keys(fields).some(k=>(readContent()[k]||'')!==(r?.content?.[k]||''))||fillRefSignature(lesson.reflection)!==fillRefSignature(r?.reflection);return !dirty||await r43Confirm('Tukar sesi tanpa menyimpan pindaan RPH ini?');}
async function changeFillDay(el){const next=el.value;if(!await fillMayLeave()){el.value=pick.day;return;}lesson=null;pick={day:next,key:''};render();}
async function changeFillSlot(el){const k=el.value;if(k===lesson?.lesson?.key)return;if(!await fillMayLeave()){el.value=pick.key;return;}const b=lookup(k);lesson=null;pick.key=k&&b&&canFill(b)?k:'';render();if(pick.key)run(()=>openLesson(pick.key));}

function preschoolNote(d){
 const own=tab!=='review';
 const pending=(d.excluded||[]).map(x=>({...x,n:own?x.mineSlotCount:tab==='review'?x.slotCount-x.mineSlotCount:x.slotCount})).filter(x=>x.n>0);
 if(!pending.length)return '';
 return '<p class="muted" style="margin:8px 0"><span class="tag draft">Model belum tersedia</span> '+pending.map(x=>esc(x.className)+' · '+esc(x.n)+' slot').join(' / ')+' — Pra Sekolah belum disokong dalam bank e-RPH Tahun 1–6. Slot ini tidak dikira sebagai belum hantar RPH.</p>';
}
function vacancyNote(d){if(tab!=='review'||!d.vacancies?.length)return '';return '<p class="muted" style="margin:8px 0"><span class="tag draft">Tiada guru tetap</span> '+esc(d.vacancies.length)+' slot · '+[...new Set(d.vacancies.map(x=>x.className+' · '+x.subjectName))].map(esc).join(' / ')+' — Tidak dikira sebagai RPH belum hantar. Rujuk e-Relief.</p>';}
// BB0105: presentation only; reuse existing status, reflection and action functions.
function r42Status(b,review=false){
 if(er107Exempt(b)||review&&b.kb107Primary==='EXEMPT')return '<span class="tag complete">Dikecualikan RPH</span>';
 const r=b.record,t=b.timing||{},cause=er108AutoReason(b)||(review&&b.kb107Reason);
 if(r&&['complete','approved'].includes(r.status))return tag(r.status);
 if(r?.status==='returned')return tag('returned');
 if(r?.status==='draft')return tag('draft');
 if(review&&!r&&b.kb107Primary!=='REQUIRED')return '<span class="tag locked">Belum disahkan</span>';
 if(!r)return tag(t.canSubmit?'missing':'locked');
 if(cause&&t.canComplete)return '<span class="tag draft">Belum catatan</span>';
 if(!cause&&t.canReflect&&reflectionState(r)!=='complete')return '<span class="tag draft">'+(reflectionState(r)==='draft'?'Draf refleksi':'Belum refleksi')+'</span>';
 return tag(r.status);
}
function h05DayPolicy(ls){
 const labels={CUTI:'Cuti',RASMI:'Urusan rasmi',KECEMASAN:'Kecemasan',CRK:'CRK',CTR:'CTR',MC:'MC'};
 const matched=ls.map(b=>er108WeekPolicy(b)).filter(p=>p&&['REPORTED','CONFIRMED'].includes(p.state)&&Object.hasOwn(labels,p.leaveKind||p.reasonCode));
 const values=[...new Set(matched.map(p=>labels[p.leaveKind||p.reasonCode]+(p.leavePeriod==='SEPARUH'?' (separuh hari)':'')))];
 return values.length?'<span class="tag draft">'+esc(values.join(' / ')+(matched.length<ls.length?' · '+matched.length+'/'+ls.length+' sesi':''))+'</span>':'';
}
function r42CardRows(d,ls,review=false){
 return '<section class="panel schedule-panel"><div class="panel-head schedule-head"><h3>'+esc(dayLabel(d.date))+'</h3>'+(!review?h05DayPolicy(ls):'')+'<span class="schedule-count">'+ls.length+' sesi</span></div>'+preschoolNote(d)+(ls.length?ls.map(b=>'<article class="r42-session"><div class="r42-session-detail"><span class="schedule-time">'+esc(b.start+' – '+b.end)+'</span><b>'+esc(b.className)+'</b><span class="schedule-subject">'+esc(b.subjectName)+(b.temporarySwap?' · Jadual swap':'')+'</span>'+(b.special?.programme==='TRANSISI'?'<span class="schedule-subject">'+esc(b.special.activity||'')+'</span>':'')+(review?'<span class="schedule-subject">'+esc(b.teacherNames.join(' / '))+'</span>':'')+'</div><div class="r42-session-action">'+r42Status(b,review)+(review&&b.kb107Primary==='EXEMPT'?'':rowActions(b))+'</div></article>').join(''):'<div class="schedule-empty muted">Tiada PdPc dalam skop paparan.</div>')+'</section>';
}
function summaryScheduleHtml(d,ls){
 if(r42Mobile()&&!test)return r42CardRows(d,ls);
 const rows=ls.map(b=>'<tr><td class="schedule-time nowrap">'+esc(b.start+' – '+b.end)+'</td><td class="schedule-class"><b>'+esc(b.className)+'</b><span class="schedule-subject">'+esc(b.subjectName)+(b.temporarySwap?' · Jadual swap':'')+'</span>'+(b.special?.programme==='TRANSISI'?'<small class="muted">'+esc(b.special.activity||'')+'</small>':'')+'</td><td class="schedule-status"><span class="mobile-label" aria-hidden="true">RPH</span>'+er107Badge(b)+'</td><td class="schedule-reflection"><span class="mobile-label" aria-hidden="true">Refleksi</span>'+reflectionHtml(b)+'</td><td class="schedule-actions" data-fi-layout-action-cell>'+rowActions(b)+'</td></tr>').join('');
 return '<section class="panel schedule-panel"><div class="panel-head schedule-head"><h3>'+esc(dayLabel(d.date))+'</h3>'+h05DayPolicy(ls)+'<span class="schedule-count">'+ls.length+' sesi</span></div>'+preschoolNote(d)+(ls.length?'<div class="table schedule-table"><table aria-label="Jadual RPH '+esc(dayLabel(d.date))+'"><thead><tr><th scope="col">Masa</th><th scope="col">Kelas / Subjek</th><th scope="col">Status RPH</th><th scope="col">Refleksi</th><th scope="col">Tindakan</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="schedule-empty muted">Tiada PdPc dalam skop paparan.</div>')+'</section>';
}
// BB0106: persistent toolbar keeps the original refresh button and handler.
function syncSummaryToolbar(){
 const active=tab==='summary'&&!!data;
 document.body?.classList.toggle('r43-summary',active&&r42Mobile()&&!test);
 $('summaryToolbar').hidden=!active;
 const target=active&&r42Mobile()?$('summaryTools'):$('globalControls');
 if($('refresh').parentElement!==target)target.appendChild($('refresh'));
 if(r42Mobile()&&!test){
  const weekLabel=$('week').parentElement,slot=active?$('summaryTools'):$('globalControls');
  if(weekLabel&&weekLabel.parentElement!==slot)slot.prepend(weekLabel);
 }else{const weekLabel=$('week').parentElement;if(weekLabel&&weekLabel.parentElement!==$('globalControls'))$('globalControls').insertBefore(weekLabel,$('test'));}
 if(active)$('summaryDay').innerHTML=opt('','Semua hari',summaryDay)+opt('near','Hari ini & esok',summaryDay)+data.days.map(d=>opt(d.date,dayLabel(d.date),summaryDay)).join('');
}
function render(){
 if(!lesson){r43FooterObserver?.disconnect();r43FooterObserver=null;}
 if(r42Mobile()&&!test&&!['summary','fill','relief','review'].includes(tab))tab='summary';
 document.body?.classList.toggle('r42-pwa',r42Mobile()&&!test);
 document.body?.classList.toggle('r42-wizard',r42Mobile()&&!test&&tab==='fill'&&!!lesson);
 er107ReadWeek();
 syncSummaryToolbar();tabs();if(tab==='attendance'){renderAttendance();return;}if(tab==='relief'){renderRelief();return;}if(tab==='bank'){renderBank();return;}if(tab==='settings'){renderSettings();return;}if(tab==='fill'&&lesson){renderLesson();return;}
 if(!data){if(tab==='fill'){renderFillEmpty();return;}$('view').innerHTML='<div class="empty">Tiada minggu persekolahan rasmi atau data belum tersedia.</div>';return;}
 updateTimings(data);
 if(tab==='directory'){renderDirectory();return;}
 if(tab==='fill'){renderFillEmpty();return;}
 const lessons=data.days.flatMap(d=>d.lessons);
 const reviewTeachers=[...new Map(lessons.filter(b=>!b.mine).map(b=>[b.teachers[0],b.teacherNames[0]])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'ms'));
 let html=tab==='summary'&&er107Waiting()?'<p class="muted" role="status">Ringkasan tersedia. Ketetapan keberadaan sedang disemak…</p>':'';
 if(tab==='review'){if(!r42Mobile()&&!test&&data.kb107Review!=='READY')html+='<p class="muted">Ketetapan cuti belum disahkan. Sesi berkenaan berada dalam lajur Belum disahkan. Tekan Muat semula untuk bacaan terkini.</p>';html+='<div class="panel"><div class="panel-head"><div><h2>Semakan guru seliaan</h2><p class="muted">Paparan pada masa bacaan · gunakan Muat semula untuk status terkini.</p><p class="muted">Penyelia daripada Manual Pengurusan · '+esc(fmtDate(data.supervision?.asOf||boot.supervision?.asOf||'—'))+'</p>'+((data.supervision||boot.supervision)?.ready===false?'<p class="muted">Sumber penyelia belum tersedia. Tiada akses penyelia diberikan.</p>':boot.context.gpk&&!(data.supervision||boot.supervision)?.assignedToViewer?'<p class="muted">Tiada guru seliaan aktif dalam sesi ini.</p>':'<p class="muted">Hanya GPK yang dilantik boleh membuat semakan.</p>')+'</div><select id="reviewFilter">'+opt('','Semua guru',reviewFilter)+reviewTeachers.map(([id,name])=>opt(id,name,reviewFilter)).join('')+'</select>'+'<select id="reviewDay">'+opt('','Pilih hari',reviewDay)+data.days.map(d=>opt(d.date,dayLabel(d.date),reviewDay)).join('')+'</select>'+button('PDF harian','reviewPdf')+(!test&&boot.context.gpk?button('Semak RPH harian','review124Open','primary'):'')+'</div><div class="table"><table><thead><tr><th>Guru utama</th><th>Sesi</th><th>Dikecualikan</th><th>Belum disahkan</th><th>Belum hantar</th><th>Dihantar</th><th>Lengkap</th><th>Disahkan</th></tr></thead><tbody>'+reviewTeachers.filter(([id])=>!reviewFilter||id===reviewFilter).map(([id,name])=>er107ReviewRow(id,name,reviewDay?lessons.filter(b=>b.date===reviewDay):lessons)).join('')+'</tbody></table></div></div>';}

 const days=tab==='summary'?shownDays():tab==='review'&&reviewDay?data.days.filter(d=>d.date===reviewDay):data.days;
 for(const d of days){const ls=d.lessons.filter(b=>tab==='summary'?b.mine:!b.mine&&(!reviewFilter||b.teachers.includes(reviewFilter)));if(d.status!=='SEKOLAH'){html+='<div class="panel"><div class="row"><b>'+esc(dayLabel(d.date))+'</b>'+tag(d.status)+'</div><p class="muted">'+esc(fmtDate(d.title))+'</p></div>';continue;}
 if(tab==='summary'){html+=summaryScheduleHtml(d,ls);continue;}if(r42Mobile()&&!test){html+=r42CardRows(d,ls,true);continue;}
 html+='<div class="panel"><div class="panel-head"><h3>'+esc(dayLabel(d.date))+'</h3><span class="muted">'+ls.length+' sesi</span></div>'+preschoolNote(d)+vacancyNote(d)+(!ls.length?'<div class="muted">Tiada PdPc dalam skop paparan.</div>':'<div class="table"><table><thead><tr><th>Masa</th><th>Kelas / Subjek</th>'+(tab==='review'?'<th>Guru</th>':'')+'<th>Status RPH</th><th>Refleksi</th><th></th></tr></thead><tbody>'+ls.map(b=>'<tr><td class="nowrap">'+esc(b.start+' – '+b.end)+'</td><td><b>'+esc(b.className)+'</b><br>'+esc(b.subjectName)+'</td>'+(tab==='review'?'<td>'+esc(b.teacherNames.join(' / '))+'</td>':'')+'<td>'+er107ReviewBadge(b)+'</td><td>'+(b.kb107Primary==='EXEMPT'?'Dikecualikan RPH':reflectionHtml(b))+'</td><td>'+(b.kb107Primary==='EXEMPT'?'':rowActions(b))+'</td></tr>').join('')+'</tbody></table></div>')+'</div>';}
 const visibleHistory=data.history.filter(r=>tab==='summary'?r.lesson.teachers.includes(boot.context.viewer.id)&&days.some(d=>d.date===r.lesson.date):!r.lesson.teachers.includes(boot.context.viewer.id)&&(!reviewFilter||r.lesson.teachers.includes(reviewFilter))&&(!reviewDay||r.lesson.date===reviewDay));
 if(visibleHistory.length)html+='<div class="panel"><h2>Rekod sejarah / versi jadual terdahulu</h2>'+visibleHistory.map(r=>'<div class="row" style="margin-top:8px">'+esc(fmtDate(r.lesson.date)+' '+r.lesson.className+' '+r.lesson.subjectName)+' '+tag(r.status)+' '+button('Lihat','record:'+r.id)+'</div>').join('')+'</div>';
 if(!days.length)html+='<div class="empty">Tiada hari dipilih dalam minggu ini.</div>';
 $('view').innerHTML=html;
}
function dailyRecords(date){const id=boot.context.viewer.id;return [...new Map((data?.records||[]).concat(data?.days.flatMap(d=>d.lessons.map(b=>b.record).filter(Boolean))||[],data?.history||[]).filter(r=>r.lesson?.date===date&&r.lesson.teachers?.includes(id)&&r.status!=='draft').map(r=>[r.id,r])).values()];}
function printable(d){return d.status==='CUTI'||dailyRecords(d.date).length>0;}
function pdfKey(date){return weekKey('own')+'|'+date+'|'+dailyRecords(date).map(r=>r.id+':'+r.revision+':'+r.status).sort().join(',')+'|'+(data?.days.find(d=>d.date===date)?.title||'');}
function renderDirectory(){
 const today=effectiveClock().date,ws=[...boot.weeks].sort((a,b)=>Number(b.tarikhMula<=today&&today<=b.tarikhTamat)-Number(a.tarikhMula<=today&&today<=a.tarikhTamat)||b.tarikhMula.localeCompare(a.tarikhMula));
 const folder=ws.map(w=>'<div class="dir-folder"><button class="dir-week '+(week===w.idTakwim?'selected':'')+'" data-action="dirWeek:'+esc(w.idTakwim)+'"><span class="dir-icon" aria-hidden="true">'+(week===w.idTakwim?'▾':'▸')+' ▰</span><span><b>Minggu '+esc(w.mingguKe)+'</b><small>'+esc(fmtDate(w.tarikhMula)+' – '+fmtDate(w.tarikhTamat))+'</small></span></button>'+(week===w.idTakwim?(data?.days||[]).filter(d=>[1,2,3,4,5].includes(new Date(d.date+'T12:00:00Z').getUTCDay())||printable(d)).map(d=>{const n=dailyRecords(d.date).length,available=printable(d);return '<button class="dir-file '+(dirDay===d.date?'selected':'')+'" data-action="dirDay:'+esc(d.date)+'" '+(available?'':'disabled')+'><span class="file-icon" aria-hidden="true">▤</span><span><b>'+esc(dayName(d.date))+' · '+esc(fmtDate(d.date))+'</b><small>'+(d.status==='CUTI'?'Cuti · PDF':n?n+' RPH · PDF':esc(d.status==='SEKOLAH'?'Belum tersedia':d.status))+'</small></span></button>';}).join(''):'')+'</div>').join('');
 const hit=dirDay?pdfCache.get(pdfKey(dirDay)):null,preview=dirDay?preview91Cache.get(pdfKey(dirDay)):null;
 $('view').innerHTML='<div class="directory-layout"><div class="panel directory-tree"><h2>Direktori RPH</h2><p class="muted">Minggu · satu PDF setiap hari</p><div class="dir-list">'+folder+'</div></div><div class="panel directory-preview"><div class="panel-head"><div><h2>Pratonton dokumen</h2><p class="muted">'+(dirDay?esc(dayLabel(dirDay)):'Pilih fail harian di direktori')+'</p></div>'+(hit?'<div class="actions"><a class="pdf-link" href="'+esc(hit.url)+'" target="_blank" rel="noopener">Buka PDF</a><a class="pdf-link primary" href="'+esc(hit.url)+'" download="'+esc(hit.name)+'">Muat turun</a></div>':'')+'</div>'+(hit?'<iframe class="pdf-frame" title="Pratonton RPH harian" src="'+esc(hit.url)+'"></iframe><p class="small muted">Jika peranti tidak menyokong pratonton lengkap, gunakan Buka PDF.</p>':preview?'<div class="info">Pratonton kandungan · PDF sebenar dijana apabila diminta.</div><div class="actions">'+button('Jana PDF rasmi','dirPdf','primary')+'</div>'+preview91Html(preview):dirDay?'<div class="empty">Pilih semula untuk muatkan dokumen.</div>':'<div class="empty">Tiada fail dipilih.</div>')+'</div></div>';
}
function er128DocSections_(r){
 const b=r.lesson,p=r.content||{},bank=r.bank||{},pra=r.praContent;
 const status=({draft:'Draf',submitted:'Dihantar',complete:'Lengkap',approved:'Disahkan',returned:'Dipulangkan'})[r.status]||r.status||'—';
 const count=Number.isSafeInteger(r.pupilCount)?r.pupilCount:Array.isArray(r.pi?.groups)&&r.pi.groups.length?r.pi.groups.reduce((n,g)=>n+(g.pupilIds||[]).length,0):Array.isArray(r.roster?.pupils)?r.roster.pupils.length:'—';
 const basic=[['Tarikh',String(b.date||'').replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3-$2-$1')],['Kelas',b.className],['Mata pelajaran / program',b.subjectName],['Masa',b.start+' – '+b.end],['Guru',(b.teacherNames||[]).join(' / ')],['Bilangan murid',count],['Status',status]];
 const content=pra?[['Tema',pra.theme],['Subtema',pra.subtheme],...(pra.blocks||[]).map(x=>[x.start+' – '+x.end+' · '+x.label,x.editable?['Standard: '+(x.standard||''),'Objektif: '+(x.objective||''),'Aktiviti: '+(x.activities||''),'Kompetensi: '+(x.competency||''),'Bahan: '+(x.materials||''),'Impak: '+(x.impact||''),'Catatan: '+(x.remarks||'')].join('\n'):x.code==='REHAT'?'Rehat':'Guru Pendidikan Islam — RPH berasingan'])]:[['Tajuk',bank.topic],...(bank.textbookRef?[['Rujukan buku teks',bank.textbookRef]]:[]),['SK',bank.sk],['SP',(bank.sp||[]).map(x=>x.code+' '+x.text).join('\n')],['Objektif pembelajaran',p.objective,true],['Kriteria kejayaan',p.success,true],['Set induksi',p.induction,true],['Aktiviti PdPc',p.activities,true],['Rumusan',p.closure,true]];
 const reflection=r.pdpc?.state==='NOT_CONDUCTED'?'PdPc tidak dilaksanakan — '+r.pdpc.reason+(r.pdpc.note?'\nCatatan: '+r.pdpc.note:''):pra?pra.dailyReflection||'Belum lengkap':r.reflection?Object.entries(r.reflection).map(([code,x])=>code+': '+['achieved','guided','notAchieved','absent','noPdpc'].map((k,i)=>(x?.[k]||[]).length+' '+['mencapai','dengan bimbingan','belum mencapai','tidak hadir','tiada PdPc'][i]).join(' · ')).join('\n')||'Belum lengkap':'Belum lengkap';
 return [ ['Maklumat asas',basic],['Kandungan RPH',content],['Refleksi & semakan',[['Refleksi',reflection],['Semakan',r.review?(r.review.name||'')+' — '+(r.review.comment||''):'Belum disemak']]] ];
}
function er128DocTable_(rows,e){
 const value=(v,number)=>{if(v===null||v===undefined||v==='')return '—';if(!number)return e(v);const lines=String(v).split(/\r?\n/).filter(x=>x.trim());return lines.length?'<ol class="er-doc-list">'+lines.map((x,i)=>'<li>'+e(x.replace(new RegExp('^\\s*'+(i+1)+'[.)]\\s+'),''))+'</li>').join('')+'</ol>':'—';};
 return '<table class="er-doc-table"><tbody>'+rows.map(([k,v,n])=>'<tr><th scope="row">'+e(k)+'</th><td>'+value(v,n)+'</td></tr>').join('')+'</tbody></table>';
}
function preview91Html(v){
 const section=(name,rs)=>'<div class="er-doc-group"><h3>'+esc(name)+'</h3>'+er128DocTable_(rs,esc)+'</div>';
 const body=v.holiday?'<section class="er-doc-record"><h2>'+esc(dayLabel(v.date))+'</h2>'+section('Cuti sekolah',[['Catatan',v.holiday]])+'</section>':(v.records||[]).map(r=>'<section class="er-doc-record"><h2>'+esc(r.lesson.className+' · '+r.lesson.subjectName)+'</h2>'+er128DocSections_(r).map(x=>section(...x)).join('')+'</section>').join('');
 return '<article class="document-preview er-doc">'+(sim123Page?'<p><b>DOKUMEN UJIAN</b></p>':'')+'<header class="er-doc-head"><img src="../../assets/branding/logo-sekolah.png" alt="Logo sekolah"><div><p><b>SK SEGAMBUT MAKMUR</b></p><h1>Rancangan Pengajaran Harian</h1><p>'+esc(dayLabel(v.date))+'</p></div></header>'+(test?'<div class="er-doc-test">MOD UJIAN · Bukan dokumen rasmi</div>':'')+body+'<footer class="er-doc-foot"><img src="../../assets/branding/logo-slogan.jpg" alt="Logo slogan sekolah"><span>Smart e-RPH · '+(test?'Rekod simulasi sahaja':'Dokumen berdasarkan rekod tersimpan')+'</span></footer></article>';
}
async function selectDaily(date,generate=false){const d=data?.days.find(x=>x.date===date);if(!d||!printable(d))return;dirDay=date;renderDirectory();const key=pdfKey(date);if(pdfCache.has(key))return;const gen=epoch,w=week;
 if(!generate){if(preview91Cache.has(key))return;const v=await read91Daily(date,d,dailyRecords(date))||await api('erphPdf',{weekId:w,date,previewOnly:true});if(gen!==epoch||week!==w||tab!=='directory'||dirDay!==date||key!==pdfKey(date))return;if(v&&v.date===date&&Array.isArray(v.records)&&(v.holiday||v.records.every(r=>r.lesson?.date===date&&r.lesson.teachers?.includes(boot.context.viewer.id)&&Array.isArray(r.bank?.sp)&&r.content))){preview91Cache.set(key,v);while(preview91Cache.size>8)preview91Cache.delete(preview91Cache.keys().next().value);renderDirectory();return;}throw Error('Pratonton belum tersedia. Semak deployment BB0105-P02R.');}
 const r=await api('erphPdf',{weekId:w,date});if(gen!==epoch||week!==w||tab!=='directory'||dirDay!==date||key!==pdfKey(date))return;const bytes=Uint8Array.from(atob(r.pdf),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));pdfCache.set(key,{url,name:r.name});while(pdfCache.size>8){const k=pdfCache.keys().next().value;URL.revokeObjectURL(pdfCache.get(k).url);pdfCache.delete(k);}renderDirectory();}
// BB0091: read published daily relief mirrors only; no scans of historical RPH on tab open.
function relief91Rows(docs,dates,staffId,ownerUid){
 const out=[];for(let i=0;i<dates.length;i++){const doc=docs[i],date=dates[i];if(doc===null)continue;
  if(doc.date!==date||doc.published!==true||!Array.isArray(doc.rows))throw Error('Cermin relief belum sah.');
  for(const r of doc.rows){if(r.status!=='DIAGIH'||r.replacementId!==staffId)continue;
   if(r.date!==date||(r.replacementUid&&r.replacementUid!==ownerUid)||!r.classId||!r.from||!r.to)throw Error('Padanan relief perlu disahkan.');
   out.push({date,classId:r.classId,className:r.className||r.classId,subjectName:r.subject||'',from:r.from,to:r.to,periodNo:r.periodNo||0,status:'DIAGIH',last:null,mirror:true});
  }
 }return out.sort((a,b)=>a.date.localeCompare(b.date)||a.from.localeCompare(b.from));
}
async function read91Relief(w){
 const y=year,staff=boot?.context?.viewer?.id,own=scopeData==='own'&&data?.week?.idTakwim===w?data:cache.get(weekKey('own',w))?.value;
 if(test||!valid()||!staff||own?.viewScope!=='own'||own.week?.idTakwim!==w||!Array.isArray(own.days))return null;
 const dates=own.days.filter(d=>d.status==='SEKOLAH').map(d=>d.date);
 if(dates.length>7||new Set(dates).size!==dates.length||dates.some(d=>!/^20\d{2}-\d{2}-\d{2}$/.test(d)))return null;
 return read90Try('relief-published',async(token,signal,gen)=>{
  const docs=await Promise.all(dates.map(d=>read90Get(token,'semakmur_fi_relief_public_harian',d,signal,true)));read90Check(gen);
  if(year!==y||week!==w)throw Error('Minggu relief berubah.');const rows=relief91Rows(docs,dates,staff,uid);rows.mirrorMissing=dates.filter((d,i)=>docs[i]===null);return rows;
 });
}
// BB-0098: historical daily publication uses the authenticated historical timetable, not the current grant's dates.
// The review route has its own failure circuit, uses only server-produced minimal records, current week only.
function renderRelief(){const key=weekKey('own'),hit=reliefCache.get(key);$('view').innerHTML='<div class="panel"><div class="panel-head"><div><h2>Relief rasmi</h2><p class="muted">Agihan diterbitkan untuk guru ini. Semak padanan LIVE dan sejarah PdPc apabila diperlukan.</p></div><div class="actions">'+button('Muat semula','reliefLoad')+button('Semak rasmi & topik terdahulu','reliefHistory')+'</div></div><div id="reliefResults"></div></div>';if(hit){showRelief(hit.value);if(Date.now()-hit.at>180000)loadRelief().catch(()=>{});}else{$('reliefResults').innerHTML='<div class="muted">Memuatkan agihan…</div>';loadRelief().catch(e=>{if(valid()&&tab==='relief'&&weekKey('own')===key&&$('reliefResults'))$('reliefResults').textContent=e.message;});}}
function showRelief(rs){if(!$('reliefResults'))return;$('reliefResults').innerHTML=(rs.mirrorMissing?.length?'<p class="muted">Dokumen terbitan tidak ditemui: '+esc(rs.mirrorMissing.map(fmtDate).join(', '))+'. Paparan ini mungkin tidak lengkap; gunakan Semak rasmi &amp; topik terdahulu untuk pengesahan.</p>':'')+(rs.length?rs.map(x=>'<div class="sp"><b>'+esc(fmtDate(x.date)+' · '+(x.periodNo?'W'+x.periodNo+' · ':'')+x.from+' – '+x.to+' · '+(x.className||x.classId||'')+' '+(x.subjectName||''))+'</b><p>'+esc(x.status)+(x.mirror?' · Paparan agihan diterbitkan':'')+'</p><p>'+esc(x.mirror?'Padanan LIVE dan topik terdahulu belum disemak.':x.last?'Topik terakhir: '+x.last.topic+' ('+fmtDate(x.last.date)+')':'Belum ada topik terdahulu dalam modul ini.')+'</p>'+(x.last?x.last.sp.map(s=>'<p>'+esc(s.code+' '+s.text)+'</p>').join(''):'')+(x.reference?'<details><summary>RPH guru asal (panduan)</summary><b>'+esc(x.reference.topic)+'</b>'+Object.entries(x.reference.content||{}).map(([k,v])=>'<p><b>'+esc(fields[k]||k)+'</b><br>'+esc(v)+'</p>').join('')+'</details>':'')+(x.reliefId?'<label class="field">Catatan guru relief<textarea maxlength="1500" id="reliefNote-'+esc(x.reliefId)+'" '+(x.canNote?'':'disabled')+'>'+esc(x.note||'')+'</textarea></label>'+(x.canNote?button('Simpan catatan','reliefNote:'+esc(x.reliefId)):''):'')+'</div>').join(''):'<div class="empty">Tiada agihan dalam paparan ini. Gunakan Semak rasmi & topik terdahulu jika perlu.</div>');}
async function loadRelief(force=false,history=false){const key=weekKey('own'),gen=epoch,w=week;const hit=reliefCache.get(key);if(!force&&hit&&Date.now()-hit.at<180000){if(tab==='relief')showRelief(hit.value);return;}const ik='relief|'+key;if(inflight.has(ik)){await inflight.get(ik);if(gen!==epoch||week!==w||tab!=='relief'||!valid())return;if(!history)return;}
 const task=(async()=>{let rs=!history&&!force?await read91Relief(w):null;if(rs===null)rs=await api('erphRelief',{weekId:w,history:history===true}); /* Published mirror is display only; missing days remain explicitly unverified. Manual refresh/history retains authoritative backend. */if(gen!==epoch||!valid())return;reliefCache.set(key,{value:rs,at:Date.now()});if(tab==='relief'&&weekKey('own')===key)showRelief(rs);})();inflight.set(ik,task);try{await task;}finally{if(inflight.get(ik)===task)inflight.delete(ik);}}
function lookup(k){return data?.days.flatMap(d=>d.lessons).find(b=>b.key===k);}
// BB0105-P07: reuse the authorized timetable and bank for planning only.
// No new roster permissions; official reflection/attendance still uses LIVE API.
function p07SameLesson(a,b,staff){return !!a&&!!b&&['key','date','year','version','hash','classId','classYear','subjectId','start','end'].every(k=>a[k]!==undefined&&a[k]===b[k])&&Array.isArray(a.teachers)&&Array.isArray(b.teachers)&&a.teachers.includes(staff)&&JSON.stringify(a.teachers)===JSON.stringify(b.teachers);}
function p07Timing(b,now){const t=copyForm(b.timing||{});if(!Number.isFinite(now)||!['earliest','start','end','reflect'].every(k=>typeof t[k]==='string'&&/^20\d\d-\d\d-\d\d \d\d:\d\d$/.test(t[k])))throw Error('P07_TIMING');const stamp=k=>Date.parse(t[k].replace(' ','T')+':00+08:00'),e=stamp('earliest'),a=stamp('start'),z=stamp('end'),r=stamp('reflect');if(![e,a,z,r].every(Number.isFinite)||e>a||a>z||r<a||r>z)throw Error('P07_TIMING');return {...t,canSubmit:now>=e,canReflect:now>=r,canComplete:now>=z,late:now>=a};}
function p07Clock(maxAge=180000){const n=clockAnchor?.server+Date.now()-clockAnchor?.local;return Number.isFinite(n)&&Date.now()>=clockAnchor.local&&Date.now()-clockAnchor.local<=maxAge? n:NaN;}
function p07RecordOK(r,b,g){return !!r&&r.scope==='official'&&r.id===b.key&&r.year===g.year&&r.weekId===g.weekId&&r.teacherWeekKeys?.includes(g.teacherWeekKey)&&p07SameLesson(r.lesson,b,g.staffId)&&['draft','submitted','returned'].includes(r.status)&&Number.isInteger(r.revision)&&r.revision>0&&r.revision===b.record?.revision&&r.status===b.record?.status&&r.bank&&Array.isArray(r.bank.sp)&&Array.isArray(r.bank.variants)&&r.content&&(!r.reflection||Object.keys(r.reflection).length===0);}
function p07BankOK(x,b,model){return !!x&&typeof x.id==='string'&&x.id.length>0&&Number.isInteger(x.revision)&&x.revision>0&&x.subjectId===b.subjectId&&x.classYear===b.classYear&&x.model===model&&typeof x.topic==='string'&&Array.isArray(x.sp)&&x.sp.length>0&&Array.isArray(x.variants)&&x.variants.length>0;}
async function p07DirectPlan(b,purpose='planning'){if(b?.date>=read90Clock().date)return null;if(boot?.operations108&&!boot?.directWeekSafe||b?.pra||b?.special||b?.coPI||b?.teachers?.length===2&&String(b.subjectCode).toUpperCase()==='PI')return null;
 try{if(new URLSearchParams(parent.location.search).get('p07off')==='1')return null;}catch(e){/* existing same-origin access gate remains mandatory */}
 if(test||!valid()||scopeData!=='own'||data?.viewScope!=='own'||!b?.mine||!b.timing?.canSubmit||['approved','complete'].includes(b.record?.status)||!Number.isFinite(p07Clock()))return null;
 if(boot?.operations108&&!er110PolicyFresh(er107Policies.get(data)))return null;
 const y=year,w=week,staff=boot?.context?.viewer?.id;
 return read90Try('p07-plan',async(t,s,gen)=>{
  const g=await read90Index(t,s,gen,true); // fresh server permission check, never RAM-only authority
  if(boot?.operations108&&!er108GrantSafe(g)||g.schema!==2||g.year!==y||g.weekId!==w||g.staffId!==staff||!g.keys.includes(b.key)||g.boot.context.test!==false)throw Error('P07_GRANT');
  const matches=g.boot.weekData.days.filter(d=>d.status==='SEKOLAH'&&d.date===b.date).flatMap(d=>d.lessons).filter(x=>x.key===b.key);
  if(matches.length!==1||!p07SameLesson(matches[0],b,staff))throw Error('P07_LESSON');
  const official=matches[0],model=read90Model(official),timing=p07Timing(official,p07Clock());
  if(!timing.canSubmit)throw Error('P07_TIMING');
  // The direct record path already exists in RC9; this does not read class/attendance collections.
  const [r,bank]=await Promise.all([read90Get(t,'semakmur_erph_records',b.key,s,true),official.record||purpose==='reflection'?Promise.resolve([]):read90BankRows(t,s,official,model,gen)]);
  read90Check(gen);if(s.aborted||year!==y||week!==w||scopeData!=='own'||Date.parse(g.expiresAt)<=Date.now()||!Number.isFinite(p07Clock()))throw Error('P07_CONTEXT');
  if(r?!p07RecordOK(r,b,g):!!b.record)throw Error('P07_RECORD');
  if(!Array.isArray(bank)||bank.some(x=>x.active!==true||!p07BankOK(x,official,model))||new Set(bank.map(x=>x.id)).size!==bank.length||r&&!p07BankOK(r.bank,official,model))throw Error('P07_BANK');
  const now=p07Clock(),freshTiming=p07Timing(official,now),reflect=Date.parse(freshTiming.reflect.replace(' ','T')+':00+08:00');
  if(!freshTiming.canSubmit)throw Error('P07_TIMING');
  const needAttendance=now>=reflect-60000;
  const policy=(!boot?.operations108||er110PolicyFresh(er107Policies.get(data)))?er108WeekPolicy(b):null,cause=er108AutoReason(b,policy);if(cause&&(boot?.pdpcAvailable===true||er107Policies.get(data)?.pdpcAvailable===true))return {record:r,lesson:{...official,mine:true},editable:true,timing:freshTiming,roster:{pupils:[],absent:[],attendance:'TIDAK_BERKENAAN',attendanceVersion:0,attendanceKey:'',source:'PdPc tidak dilaksanakan'},bank:purpose==='reflection'&&r?[r.bank]:bank,topicProgress:{used:[],latest:'',available:false,deferred:true},model,reflectionOnly:purpose==='reflection'&&!!r,pdpcAvailable:true,policy,readSource:'FIRESTORE_DIRECT'};
  if(purpose==='reflection'&&needAttendance&&freshTiming.canReflect&&r&&['submitted','returned'].includes(r.status)){
   const direct=await r6SharedReflection(t,s,gen,g,official,r,bank,model,freshTiming,purpose,y,w);
   if(direct)return direct;
  }
  if(purpose==='reflection'){
   if(!r||!freshTiming.canReflect)throw Error('R6_OFFICIAL_FALLBACK');
   return {record:r,lesson:{...official,mine:true},editable:true,timing:freshTiming,roster:{pupils:[],absent:[],attendance:'BELUM_DIBACA',attendanceVersion:0,attendanceKey:'',source:'Kehadiran belum dibaca'},bank:[r.bank],topicProgress:{used:[],latest:'',available:false,deferred:true},model,reflectionOnly:true,policy,pdpcAvailable:boot?.pdpcAvailable===true,readSource:'FIRESTORE_DIRECT',p07State:'PENDING',p07GrantUntil:Date.parse(g.expiresAt)};
  }
  // Empty roster here is explicitly UNKNOWN, not zero pupils / all present.
  return {record:r,lesson:{...official,mine:true},editable:true,timing:freshTiming,roster:{pupils:[],absent:[],attendance:'BELUM_DIBACA',attendanceVersion:0,attendanceKey:'',source:'P07 · belum dibaca'},bank,topicProgress:{used:[],latest:'',available:false,deferred:true},model,reflectionOnly:false,readSource:'FIRESTORE_DIRECT',p07State:needAttendance?'PENDING':'PLAN',p07GrantUntil:Date.parse(g.expiresAt)};
 });
}
// A recent, authenticated own-week result may supply planning metadata only.
// Firestore still enforces exact own record + active bank reads; roster uses official path.
// No permission is granted by RAM and all writes still revalidate LIVE on the server.
async function er110OwnPlan(b,purpose){
 if(test||!valid()||scopeData!=='own'||data?.viewScope!=='own'||!b?.mine||b.pra||b.special||b.remedial||b.coPI||b.teachers.length!==1||!b.timing?.canSubmit||['complete','approved'].includes(b.record?.status)||!Number.isFinite(p07Clock(90000)))return null;
 const state=er107Policies.get(data);if(!er110PolicyFresh(state)||state.pending||!state.policies?.has(b.key)||er107Exempt(b))return null;
 const policy=state.policies.get(b.key),staff=boot.context.viewer.id,w=week,y=year,gen=epoch;
 if(state.states.get(b.key)!=='REQUIRED'||policy.rph!=='REQUIRED'||!['NO_MATCH','REPORTED','CONFIRMED'].includes(policy.state)||!b.teachers.includes(staff))return null;
 return read90Try('r4-own-plan',async(t,signal,g)=>{
  const model=read90Model(b),timing=p07Timing(b,p07Clock(90000));if(!timing.canSubmit)throw Error('R4_TIMING');
  const [r,bank]=await Promise.all([read90Get(t,'semakmur_erph_records',b.key,signal,true),b.record||purpose==='reflection'?Promise.resolve([]):read90BankRows(t,signal,b,model,g)]);
  read90Check(g);if(epoch!==gen||week!==w||year!==y||scopeData!=='own'||signal.aborted||!er110PolicyFresh(state))throw Error('R4_CONTEXT');
  if(r?(!p07SameLesson(r.lesson,b,staff)||r.id!==b.key||r.scope!=='official'||r.weekId!==w||r.year!==y||r.revision!==b.record?.revision||!['draft','submitted','returned'].includes(r.status)||!p07BankOK(r.bank,b,model)):!!b.record)throw Error('R4_RECORD');
  if(!bank.every(x=>x.active===true&&p07BankOK(x,b,model)))throw Error('R4_BANK');
  if(purpose==='reflection'&&!r)return null;
  const cause=er108AutoReason(b,policy),reflectionOnly=purpose==='reflection'&&!!r,rows=reflectionOnly?[r.bank]:bank;
  const roster={pupils:[],absent:[],attendance:cause?'TIDAK_BERKENAAN':'BELUM_DIBACA',attendanceVersion:0,attendanceKey:'',source:cause?'PdPc tidak dilaksanakan':'Kehadiran belum dibaca'};
  return {record:r,lesson:b,editable:true,timing,roster,bank:rows,topicProgress:{used:[],latest:'',available:false,deferred:true},model,reflectionOnly,pdpcAvailable:state.pdpcAvailable,policy,readSource:'FIRESTORE_DIRECT',...(!cause?{p07State:timing.canReflect||reflectionOnly?'PENDING':'PLAN',p07GrantUntil:Math.min(state.at+ER110_POLICY_TTL,Date.now()+90000)}:{})};
 });
}

// R6 consumes an existing R4 grant only. Never publishes, renews, lists or reads private source collections.
let er108GrantRetryAt=0;
async function r6SharedReflection(t,s,gen,g,b,r,bank,model,timing,purpose,y,w){
 const at=Date.now();let outcome='HOLD';try{
  if(Date.now()<er108GrantRetryAt||new URLSearchParams(parent.location?.search||'').get('r6off')==='1')return null;
  const core=globalThis.FiOperationalReadCore;if(!core||test||document.hidden||!Number.isFinite(p07Clock())||read90Clock(p07Clock()).date!==b.date)return null;
  const id=await read90ClassId(b.classId),ag=await read90Get(t,'semakmur_att_r4_grant',uid,s,true);
  const email=String(parent.FiAuthenticatedUser?.email||'').toLowerCase(),now=p07Clock(),proof=core.grant(ag,{uid,email,date:b.date,id,now});
  if(!proof)return null;
  const d=await read90Get(t,'semakmur_att_r4_view',b.date+'__'+id,s),v=core.view(d,b.date,id,b.classId),actual=core.reflection(v,b.date,id);
  read90Check(gen);const end=Math.min(proof.until,Date.parse(g.expiresAt)),remaining=end-p07Clock()-1000;
  if(!actual||!Number.isFinite(remaining)||remaining<15000||s.aborted||year!==y||week!==w||scopeData!=='own'||document.hidden||!Array.isArray(r.roster?.pupils))return null;
  const sig=p=>JSON.stringify(p.map(x=>[x.id,x.name]).sort((a,b)=>a[0].localeCompare(b[0])));
  if(sig(r.roster.pupils)!==sig(actual.pupils))return null;
  const x=read90Form({...b,mine:true,timing},r,actual,bank,model,purpose);
  if(x.roster.attendance!=='DISAHKAN')return null;
  x.r6Until=Date.now()+remaining;x.r6Version=actual.attendanceVersion;outcome='SHARED_ATTENDANCE_READY';return x;
 }catch(e){if(/HTTP 403|HTTP 401/.test(String(e?.message||e)))er108GrantRetryAt=Date.now()+60000;return null;}finally{console.info('[ERPH-PERF-R6]',JSON.stringify({op:'reflection',result:outcome,ms:Date.now()-at}));}
}
// Expiry removes the live roster from the form. Hold only the teacher's own edits for a short revalidation window.
function r6Expire(){const x=lesson;if(!x?.r6Until||Date.now()<x.r6Until||busy)return false;
 if(!valid()||tab!=='fill'){lesson=null;return true;}
 const draft=saveTestDraft();if(draft){draft.r6Version=x.r6Version;draft.r6HeldUntil=Date.now()+90000;}
 x.r6Held=draft;x.r6Until=0;x.r6Version=0;x.roster={pupils:[],absent:[],attendance:'BELUM_DIBACA',attendanceVersion:0,attendanceKey:'',source:'Akses tamat'};x.reflection={};x.p07State='HOLD';p07RenderStatus(x);return true;
}
// R7: one verified handoff for an edited reflection; do not renew a 120s grant in a loop.
function r7RosterSig(r){return JSON.stringify((r?.pupils||[]).map(p=>[p.id,p.name]).sort((a,b)=>a[0].localeCompare(b[0])));}
function r7SameReflection(x,r,proof){return !!r&&r.editable===true&&r.reflectionOnly===true&&p07SameLesson(r.lesson,x.lesson,boot.context.viewer.id)&&r.model===x.model&&r.record?.revision===proof.rev&&r.record?.status===proof.status&&r.record?.bank?.id===proof.bank&&r.record?.bank?.revision===proof.bankRev&&r.timing?.canReflect===true&&['earliest','start','end','reflect'].every(k=>r.timing[k]===x.timing[k])&&r.roster?.attendance==='DISAHKAN'&&r.roster.attendanceKey===proof.key&&r.roster.attendanceVersion===proof.version&&Array.isArray(r.roster.pupils)&&Array.isArray(r.roster.absent)&&r7RosterSig(r.roster)===proof.pupils&&JSON.stringify([...r.roster.absent].sort())===proof.absent;}
async function r7ContinueReflection(x){
 if(er108Mode(x)||!x?.r6Until||x.r7Attempted||!x.reflectionOnly||!x.selected||busy||document.hidden||!p07Active(x,epoch)||Date.now()>=x.r6Until||x.r6Until-Date.now()>35000)return false;
 const draft=saveTestDraft();if(!draft||!fillRefSignature(draft.reflection)||fillRefSignature(draft.reflection)===fillRefSignature(x.record?.reflection))return false;
 const gen=epoch,at=Date.now(),proof={rev:x.record?.revision,status:x.record?.status,bank:x.selected.id,bankRev:x.selected.revision,key:x.roster.attendanceKey,version:x.roster.attendanceVersion,pupils:r7RosterSig(x.roster),absent:JSON.stringify([...x.roster.absent].sort())};
 x.r7Attempted=true;let result='HOLD';try{
  const r=await api('erphLesson',{key:x.lesson.key,date:x.lesson.date,purpose:'reflection',freshRoster:true,topicHistory:'defer'});
  if(!p07Active(x,gen)||busy||document.hidden||!r7SameReflection(x,r,proof)||x.selected?.id!==proof.bank||x.selected?.revision!==proof.bankRev)return false;
  // If expiry ran during the request, the only recoverable draft is the bounded RAM hold.
  if(!x.r6Until&&(!x.r6Held||Date.now()>=x.r6Held.r6HeldUntil))return false;
  const latest=saveTestDraft();if(!latest||latest.revision!==proof.rev||latest.r6Version!==proof.version)return false;
  x.record=r.record;x.roster=r.roster;x.timing=r.timing;x.reflection=copyForm(latest.reflection);delete x.r6Until;delete x.r6Version;delete x.r6Held;delete x.p07State;delete x.p07GrantUntil;
  p07RenderStatus(x);result='OFFICIAL_CONTINUITY_READY';return true;
 }catch(_){return false;}finally{console.info('[ERPH-PERF-R7]',JSON.stringify({op:'reflection-continuity',result,ms:Date.now()-at}));}
}
function r6Sweep(){if(lesson?.r6Held&&Date.now()>=lesson.r6Held.r6HeldUntil)delete lesson.r6Held;if(!r6Expire()&&lesson?.r6Until)void r7ContinueReflection(lesson);}

function p07Pending(x){return x?.p07State==='PENDING'||x?.p07State==='HOLD';}
function p07CanSave(x,action,now){if(!x?.p07State)return true;if(x.p07State!=='PLAN'||!['draft','submit'].includes(action)||!Number.isFinite(now))return false;try{return p07Timing(x.lesson,now).canSubmit&&!p07Timing(x.lesson,now).canReflect&&now<Date.parse(x.timing.reflect.replace(' ','T')+':00+08:00')-60000;}catch(e){return false;}}
function p07Active(x,gen){return gen===epoch&&valid()&&!test&&tab==='fill'&&lesson===x&&scopeData==='own';}
function p07BankSignature(rows){return JSON.stringify(rows.map(b=>[b.id,b.revision]).sort((a,b)=>a[0].localeCompare(b[0])));}
function p07EnrichOK(x,r,staff){return !!r&&r.editable===true&&p07SameLesson(r.lesson,x.lesson,staff)&&r.model===x.model&&(r.record?.revision||0)===(x.record?.revision||0)&&(r.record?.status||'')===(x.record?.status||'')&&r.roster&&Array.isArray(r.roster.pupils)&&Array.isArray(r.roster.absent)&&r.timing?.canSubmit===true&&['earliest','start','end','reflect'].every(k=>r.timing[k]===x.timing[k])&&(r.attendanceOnly===true||Array.isArray(r.bank)&&p07BankSignature(r.bank)===p07BankSignature(x.bank)&&(!x.selected||r.bank.some(b=>b.id===x.selected.id&&b.revision===x.selected.revision)||r.record?.bank?.id===x.selected.id&&r.record.bank.revision===x.selected.revision));}
function p07RenderStatus(x){if(lesson!==x||tab!=='fill'||!valid())return;const basic=$('basicPanel'),reflection=$('reflectionPanel'),actions=$('p07Actions');if(basic)basic.outerHTML=fillBasic(x);if(reflection)reflection.outerHTML=fillReflection(x);if(actions)er108ToggleActions(x);er110Wizard(x);}
async function p07Enrich(x){
 const gen=epoch,at=Date.now();let outcome='HOLD';
 try{
  const r=await api('erphLesson',{key:x.lesson.key,date:x.lesson.date,purpose:x.reflectionOnly?'reflection':'planning',attendanceOnly:true,topicHistory:'defer'});
  if(!p07Active(x,gen))return;
  if(document.hidden||busy||!p07EnrichOK(x,r,boot.context.viewer.id))throw Error('P07_REFRESH_REQUIRED');
  // Keep the live content DOM untouched; only reconcile verified roster and timing.
  x.record=r.record;x.roster=r.roster;x.timing=r.timing;x.editable=r.editable;x.policy=r.policy||x.policy;x.pdpcAvailable=r.pdpcAvailable===true||x.pdpcAvailable===true;delete x.p07State;delete x.p07GrantUntil;
  er108RefreshMode(x);p07RenderStatus(x);const topic=$('topic')?.closest('.field');if(topic)topic.outerHTML=topicDropdown(x,x.selected,false);outcome='READY';
 }catch(e){if(p07Active(x,gen)){x.p07State='HOLD';if(!busy&&!document.hidden)p07RenderStatus(x);}}
 finally{console.info('[ERPH-PERF-P07]',JSON.stringify({op:'attendance-enrichment',result:outcome,ms:Date.now()-at}));}
}

// BB0124-R2.8: projected academic planning. Reuse R2.4's in-flight sharing,
// but no speculative erphLesson, no personal form cache and no background confirmation call.
const r25Reads=new Map();
function r25Context(){return JSON.stringify([uid,epoch,year,week,cacheVersion,er110PolicyGeneration,boot?.context?.viewer?.id]);}
function h05SharedPlan(b){return !!b&&b.record===null&&Array.isArray(b.teachers)&&b.teachers.length===2&&new Set(b.teachers).size===2&&b.teachers.includes(boot?.context?.viewer?.id)&&typeof b.subjectCode==='string'&&b.subjectCode.trim().toUpperCase()!=='PI'&&!b.coPI&&!b.special&&!b.pra&&!b.remedial&&!b.temporarySwap&&!b.originalTeachers;}
function r25Slot(b){
 return !!b&&b.mine===true&&b.year===year&&/^rph-[a-f0-9]{64}$/.test(b.key||'')&&Number.isInteger(b.classYear)&&b.classYear>=1&&b.classYear<=6&&typeof b.subjectId==='string'&&!!b.subjectId&&(b.record===null||['draft','submitted'].includes(b.record?.status)&&Number.isInteger(b.record.revision)&&b.record.revision>0&&b.record.id===b.key)&&(Array.isArray(b.teachers)&&b.teachers.length===1&&b.teachers[0]===boot?.context?.viewer?.id||h05SharedPlan(b))&&
  !b.special&&!b.pra&&!b.coPI&&!b.remedial&&!b.rphExempt&&!b.temporarySwap&&!b.originalTeachers&&!b.timing?.warning;
}
function h06RegularSlot(b){
 if(r25Slot(b))return true;
 // H06 historical ordinary AM: use identical existing reflection algorithm, full-class
 // attendance, exact two-teacher membership and original record revision fence. PI is distinct.
 return !!b&&Array.isArray(b.teachers)&&b.teachers.length===2&&new Set(b.teachers).size===2&&b.teachers.includes(boot?.context?.viewer?.id)&&typeof b.subjectCode==='string'&&b.subjectCode.trim().toUpperCase()!=='PI'&&!b.coPI&&r25Slot({...b,teachers:[boot.context.viewer.id]});
}
function h06HistoryAllowed(v,b,id){
 const h=v?.h06HistoricalAttendance;
 return v?.r25Prepared==='boot'&&h?.schema===1&&Array.isArray(h.keys)&&h.keys.length<=80&&h.keys.includes(b.date+'__'+id)&&read90Clock().date>b.date;
}
function h06ComplexLocked(b){
 return !!b?.mine&&['complete','approved'].includes(b.record?.status)&&Number.isInteger(b.record?.revision)&&b.record.revision>0&&b.record.id===b.key&&Array.isArray(b.teachers)&&b.teachers.includes(boot?.context?.viewer?.id)&&(!b.special||b.special.programme==='TRANSISI')&&!b.remedial&&!b.pra;
}
function h06LockedKey(b,purpose){return JSON.stringify([uid,epoch,year,week,b.key,b.date,b.version,b.hash,b.record?.revision,b.record?.status,purpose,formGeneration,er110PolicyGeneration]);}
function h06Canonical(x){if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(h06Canonical).join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+h06Canonical(x[k])).join(',')+'}';}
function h06ExactSlot(v,b){
 if(v?.read125Display!==true||v.viewScope!=='own'||v.week?.idTakwim!==week||!v.h06ScopeStamp||!Number.isFinite(v.r25ExpiresAt)||v.r25ExpiresAt<=Date.now()+1000||v.ownPolicy?.schema!==2||!Array.isArray(v.days)||!Array.isArray(v.ownPolicy.sessions))return null;
 const matches=v.days.filter(d=>d.status==='SEKOLAH'&&d.date===b.date).flatMap(d=>d.lessons||[]).filter(x=>x.key===b.key);
 const policies=v.ownPolicy.sessions.filter(p=>p.key===b.key),x=matches[0];
 if(matches.length!==1||policies.length!==1||policies[0].rph==='EXEMPT'||!p07SameLesson(x,b,boot.context.viewer.id)||(x.record?.revision||0)!==(b.record?.revision||0)||(x.record?.status||'')!==(b.record?.status||''))return null;
 return {slot:x,policy:policies[0],stamp:v.h06ScopeStamp,until:v.r25ExpiresAt};
}
function h06RememberLocked(v,b,purpose,form){
 const p=h06ExactSlot(v,b);
 if(!p||!h06ComplexLocked(b)||!form||form.pdpcAvailable!==(v.ownPolicy.pdpcAvailable===true)||!form.policy||['state','rph','reasonCode','sourceKey','leaveKind','leavePeriod'].some(k=>(form.policy[k]||'')!==(p.policy[k]||''))||form.editable!==false||!form.record||form.record.status!==b.record.status||form.record.revision!==b.record.revision||!p07SameLesson(form.lesson,b,boot.context.viewer.id)||!p07SameLesson(form.record.lesson,b,boot.context.viewer.id)||form.record.scope!=='official'||form.record.year!==year||form.record.weekId!==week||!Array.isArray(form.record.roster?.pupils)||!Array.isArray(form.bank)||form.rc2Reflection||form.rc2LatePlan||form.r25Plan)return;
 // The cached object is an exact already-authorized original response, never a generated PI or
 // Transisi form. Its immutable record and all source epochs are re-checked on every reopen.
 const k=h06LockedKey(b,purpose);h06LockedRAM.set(k,{stamp:p.stamp,until:Math.min(p.until,Date.now()+90000),value:copyForm(form)});while(h06LockedRAM.size>12)h06LockedRAM.delete(h06LockedRAM.keys().next().value);
}
async function h06LockedForm(v,b,purpose){
 const p=h06ExactSlot(v,b),k=h06LockedKey(b,purpose),hit=h06LockedRAM.get(k);
 if(!p||!hit||!h06ComplexLocked(b)||hit.stamp!==p.stamp||Date.now()>=hit.until){h06LockedRAM.delete(k);return null;}
 const r=await read90Try('h06-locked-record',(t,s)=>read90Get(t,'semakmur_erph_records',b.key,s,true));
 if(!r||r.id!==b.key||r.revision!==b.record.revision||r.status!==b.record.status||h06Canonical(r)!==h06Canonical(hit.value.record)||Date.now()>=Math.min(hit.until,p.until)){h06LockedRAM.delete(k);return null;}
 const x=copyForm(hit.value);x.timing=p07Timing(p.slot,Date.now());x.h06LockedReuse=true;return x;
}
function r25Route(b,purpose='planning'){
 if(test||sim123Page||!valid()||document.hidden||scopeData!=='own'||data?.viewScope!=='own'||data.week?.idTakwim!==week||er110PolicyDirty||(!h06RegularSlot(b?.record&&['draft','submitted','returned','complete','approved'].includes(b.record.status)?{...b,record:{...b.record,status:'submitted'}}:b)&&!h06ComplexLocked(b))||er107Exempt(b))return '';
 try{const t=p07Timing(b,Date.now());if(!t.canSubmit||(purpose==='reflection'?(!t.canReflect||!['submitted','returned','complete','approved'].includes(b.record?.status)):(!t.canReflect&&Date.now()>=Date.parse(t.reflect.replace(' ','T')+':00+08:00')-60000)))return '';}catch(_){return '';}
 // Shared AM and locked PI/Transisi may use H06 scoped paths. The original backend remains fallback.
 const route=data.r25Prepared;
 if(!['boot','datedBoot','own'].includes(route))return '';
 // V4: no secondary planning slot-list authority. Revalidate the exact own view below.
 return route;
}
function r25Read(route){
 const key=JSON.stringify([r25Context(),route]);
 if(r25Reads.has(key))return r25Reads.get(key);
 const w=week,y=year,job=(route==='boot'?read125View('boot'):route==='datedBoot'?read125View('boot',y,w):read125View('own',y,w))
 .then(p=>route==='own'?p:p?.weekData||null).finally(()=>{if(r25Reads.get(key)===job)r25Reads.delete(key);});
 r25Reads.set(key,job);return job;
}
function r25Same(a,b){return h06RegularSlot(a)&&p07SameLesson(a,b,boot.context.viewer.id);}

function h06FinalBankKey(v,b,model){
 const proof=v?.h06FinalBinding;
 if(!v?.read125Display||v.viewScope!=='own'||!v.h06ScopeStamp||!proof||proof.uid!==uid||proof.staffId!==boot?.context?.viewer?.id||
    !['ownerEmail','category','roleSet','sourceEpoch','rphEpoch','staffEpoch'].every(k=>typeof proof[k]==='string'&&proof[k])||
    proof.rphEpoch!==v.v4BankEpoch||!Number.isFinite(v.r25ExpiresAt)||Date.now()>=v.r25ExpiresAt-1000||
    !b?.mine||!b.teachers?.includes(proof.staffId)||b.year!==year||v.week?.idTakwim!==week)return '';
 return JSON.stringify([uid,epoch,year,week,proof.staffId,proof.ownerEmail,proof.category,proof.roleSet,proof.sourceEpoch,proof.rphEpoch,proof.staffEpoch,b.subjectId,b.classYear,model]);
}
function h06FinalBankRowsOK(rows,b,model){return Array.isArray(rows)&&rows.length<=249&&new Set(rows.map(r=>r?.id)).size===rows.length&&rows.every(r=>r?.active===true&&p07BankOK(r,b,model));}
function h06FinalRememberBank(v,b,form){
 const model=form?.model,receipt=form?.h06FinalBankProof,k=h06FinalBankKey(v,b,model),src=v?.h06FinalBinding,now=Date.now();
 if(!k||!receipt||receipt.schema!==1||model!==read90Model(b)||!(form.rc2LatePlan||form.r25Plan)||form.reflectionOnly||!p07SameLesson(form.lesson,b,src.staffId)||
    !['uid','ownerEmail','category','roleSet','staffId','sourceEpoch','rphEpoch','staffEpoch'].every(x=>receipt[x]===src[x])||
    receipt.subjectId!==b.subjectId||receipt.classYear!==b.classYear||receipt.model!==model||
    !h06FinalBankRowsOK(form.bank,b,model)||receipt.rows!==form.bank.length||!Number.isFinite(receipt.until)||
    receipt.until<=now||receipt.until>now+(form.bank.length?300000:60000))return;
 h06FinalBankRAM.set(k,{until:Math.min(v.r25ExpiresAt,receipt.until),rows:copyForm(form.bank)});
 while(h06FinalBankRAM.size>16)h06FinalBankRAM.delete(h06FinalBankRAM.keys().next().value);
 console.info('[SEMAKMUR-H06-FINAL]',JSON.stringify({op:'bank-context',result:'AUTHORIZED_RECEIPT',rows:form.bank.length}));
}
async function h06FinalReadBank(v,b,model,label){
 const k=h06FinalBankKey(v,b,model),hit=k?h06FinalBankRAM.get(k):null;
 if(hit&&Date.now()<hit.until&&h06FinalBankRowsOK(hit.rows,b,model)){
  console.info('[SEMAKMUR-H06-FINAL]',JSON.stringify({op:'bank-context',result:'VERIFIED_RAM',rows:hit.rows.length}));return copyForm(hit.rows);
 }
 if(k)h06FinalBankRAM.delete(k);
 // On cache miss retain original Firestore authorization and indexed bank query.
 if(Date.now()<read90BankDeniedUntil){
  console.info('[SEMAKMUR-V6-CORE]',JSON.stringify({op:label,result:'BANK_GRANT_COOLDOWN'}));return null;
 }
 // All three callers share the same READ90 Rules grant. A denial is never
 // a verified empty bank; retry only after the existing one-minute cooldown.
 const generation=v6BankGeneration;
 let job=k&&v6BankInflight.get(k);
 if(!job){
  job=read90Try(label,async(t,s,g)=>{
   try{return await read90BankRows(t,s,b,model,g,v.v4BankEpoch||'',true);}
   catch(error){
    if(g===epoch&&valid()&&generation===v6BankGeneration&&/HTTP 403/.test(String(error.message||error))){
     v6ForgetBank();read90BankDeniedUntil=Date.now()+60000;
    }
    throw error;
   }
  },label!=='h05-note-bank').finally(()=>{if(k&&v6BankInflight.get(k)===job)v6BankInflight.delete(k);});
  if(k)v6BankInflight.set(k,job);
 }
 const rows=await job;
 if(rows===null||!valid()||generation!==v6BankGeneration||k&&k!==h06FinalBankKey(v,b,model))return null;
 return copyForm(rows);
}

function r25RecordOK(r,b){
 return !!r&&r.id===b.key&&r.scope==='official'&&r.year===year&&r.weekId===week&&r.revision===b.record?.revision&&r.status===b.record?.status&&['draft','submitted'].includes(r.status)&&p07SameLesson(r.lesson,b,boot.context.viewer.id)&&p07BankOK(r.bank,b,read90Model(b))&&r.content&&!r.pdpc&&!r.pi&&!r.praContent&&!Object.keys(r.reflection||{}).length;
}
async function r25Form(v,b){
 const reject=reason=>{console.info('[ERPH-PERF-R29]',JSON.stringify({op:'prepared-rejected',reason}));return null;};
 const staff=boot.context.viewer.id;
 if(v?.read125Display!==true||v.viewScope!=='own'||v.week?.idTakwim!==week||v.ownPolicy?.schema!==2||!Array.isArray(v.days)||!Array.isArray(v.ownPolicy.sessions))return reject('VIEW_SCOPE');
 const slots=v.days.filter(d=>d.status==='SEKOLAH'&&d.date===b.date).flatMap(d=>d.lessons).filter(x=>x.key===b.key),ps=v.ownPolicy.sessions.filter(p=>p.key===b.key);
 if(slots.length!==1||!r25Same(slots[0],b)||ps.length!==1||ps[0].state!=='NO_MATCH'||ps[0].rph!=='REQUIRED')return reject('SLOT_OR_POLICY');
 const official=slots[0],model=read90Model(official);
 const now=Date.now(),timing=p07Timing(official,now),until=Math.min(v.r25ExpiresAt,Date.parse(timing.reflect.replace(' ','T')+':00+08:00')-60000);
 if(!timing.canSubmit||timing.canReflect||!Number.isFinite(until)||until<=now)return reject('TIMING_OR_EXPIRY');
 if((official.record?.revision||0)!==(b.record?.revision||0)||(official.record?.status||'')!==(b.record?.status||''))return reject('SUMMARY_REVISION');
 // Independent authorized reads, started only after all local slot/policy/timing checks.
 const [rows,record]=await Promise.all([
  official.record?Promise.resolve([]):h06FinalReadBank(v,official,model,'r26-bank'),
  official.record?read90Try('r25-record',async(t,s,g)=>{const r=await read90Get(t,'semakmur_erph_records',official.key,s,true);read90Check(g);return r;}):null
 ]);
 // P05-R1: null is an unavailable optional read, NOT a verified empty bank.
 const bankUnavailable=rows===null;
 if(!bankUnavailable&&!Array.isArray(rows))return reject('BANK_CONTRACT');
 const bankRows=bankUnavailable?[]:rows,emptyBank=!bankUnavailable&&bankRows.length===0;
 // H01: only a new regular before-reflection plan, no existing record.
 if(emptyBank&&!record&&(typeof v.v4BankEpoch!=='string'||!v.v4BankEpoch))return reject('BANK_EMPTY');
 if(bankRows.length>249)return reject('BANK_LIMIT');
 if(new Set(bankRows.map(r=>r.id)).size!==bankRows.length)return reject('BANK_DUPLICATE');
 if(!bankRows.every(r=>r.active===true&&p07BankOK(r,b,model)))return reject('BANK_CONTRACT');
 if(official.record&&!r25RecordOK(record,official))return reject('RECORD_CONTRACT');
 if(Date.now()>=until)return reject('EXPIRED_AFTER_READ');
 const pending=!record&&bankUnavailable?'UNAVAILABLE':'';
 if(pending)console.info('[SEMAKMUR-P05-R1]',JSON.stringify({op:'plan-open',bank:pending,attendance:'NOT_REQUIRED'}));
 return {record,lesson:official,editable:!pending,timing,model,bank:copyForm(bankRows),policy:ps[0],pdpcAvailable:v.ownPolicy.pdpcAvailable===true,reflectionOnly:false,
  roster:{pupils:[],absent:[],attendance:'BELUM_DIBACA',attendanceVersion:0,attendanceKey:'',source:'Rancangan sahaja — kehadiran belum dibaca'},topicProgress:{used:[],latest:'',available:false,deferred:true},r25Plan:true,r25Until:until,...(pending?{p05R1BankPending:pending}:emptyBank&&!record?{r25EmptyBank:true}:{}),readSource:'FIRESTORE_DIRECT'};
}
// RC2 reflection: exact own record + already authorized scoped attendance view.
 // Never request the raw attendance/roster collections which RC8B denies.
function rc2ReflectionRecordOK(r,b){
 return !!r&&r.id===b.key&&r.scope==='official'&&r.year===year&&r.weekId===week&&r.revision===b.record?.revision&&r.status===b.record?.status&&['draft','submitted','returned','complete','approved'].includes(r.status)&&p07SameLesson(r.lesson,b,boot.context.viewer.id)&&p07BankOK(r.bank,b,read90Model(b))&&r.content&&!r.pdpc&&!r.pi&&!r.praContent&&Array.isArray(r.roster?.pupils);
}
// H06 FINAL R2: Rules-approved exact attendance projection may have record:null.
// The same backend status is valid for planning, but NEVER claims all present,
// never grants reflection and never replaces the existing authoritative save.
function h06R2AttendanceContract(core,d,b,id,purpose){
 const log=result=>console.info('[SEMAKMUR-H06-R2]',JSON.stringify({op:'attendance-contract',result}));
 const v=core.view(d,b.date,id,b.classId);
 if(!v){log(d===null?'PROJECTION_MISSING':'PROJECTION_CONTRACT_INVALID');return null;}
 if(v.record!==null){const actual=core.reflection(v,b.date,id);log(actual?'CONFIRMED':'CONFIRMED_CONTRACT_INVALID');return actual;}
 if(purpose!=='planning'){log('REFLECTION_REQUIRES_CONFIRMED');return null;}
 // Keep the same status, version, key and roster shape as erP05AttendancePair_.
 // No assumption of presence: absent=[] is not a confirmation.
 log('UNCONFIRMED_PLANNING');
 return {pupils:v.roster.murid.map(m=>({id:m.idMurid.trim(),name:m.namaMurid.trim()})).sort((a,b)=>a.name.localeCompare(b.name,'ms')),source:'Firestore Fi · roster cermin (semakan rasmi semasa simpan)',attendance:'BELUM_DISAHKAN_ATAU_ROSTER_BERBEZA',attendanceVersion:0,attendanceKey:'',absent:[]};
}
async function rc2ReflectionForm(v,b,purpose='reflection'){
 const staff=boot.context.viewer.id;
 const reject=reason=>{console.info('[SEMAKMUR-H06-R2]',JSON.stringify({op:'late-plan-rejected',reason}));return null;};
 if(v?.read125Display!==true||v.viewScope!=='own'||v.week?.idTakwim!==week||v.ownPolicy?.schema!==2||!Array.isArray(v.days)||!Array.isArray(v.ownPolicy.sessions))return reject('VIEW_SCOPE');
 const slots=v.days.filter(d=>d.status==='SEKOLAH'&&d.date===b.date).flatMap(d=>d.lessons).filter(x=>x.key===b.key),ps=v.ownPolicy.sessions.filter(p=>p.key===b.key),official=slots[0];
 if(slots.length!==1||!h06RegularSlot({...official,record:official.record?{...official.record,status:'submitted'}:null})||!p07SameLesson(official,b,staff)||ps.length!==1||ps[0].state!=='NO_MATCH'||ps[0].rph!=='REQUIRED'||official.record?.revision!==b.record?.revision||official.record?.status!==b.record?.status)return reject('SLOT_POLICY_OR_REVISION');
 const now=Date.now(),timing=p07Timing(official,now),reflection=purpose==='reflection',locked=['complete','approved'].includes(official.record?.status),core=globalThis.FiOperationalReadCore;
 // H04: editable late plan may use the same existing current-day scoped attendance grant.
 // Historical / unavailable attendance remains on the official authenticated route.
 const optional=purpose==='planning'&&!locked,attendanceScope=!!core&&(read90Clock(now).date===official.date||!!v.h06HistoricalAttendance);
 if(!timing.canReflect||!Number.isFinite(v.r25ExpiresAt)||v.r25ExpiresAt<=now+15000||!locked&&!optional&&!attendanceScope)return reject('TIMING_EXPIRY_OR_SCOPE');
 // Independent GETs; the school's existing Rules authorize both, or deny.
 const recordTask=official.record?read90Try('rc2-record',(t,s)=>read90Get(t,'semakmur_erph_records',official.key,s,true)):Promise.resolve(null);
 const attendanceTask=locked||!attendanceScope?Promise.resolve(null):read90Try('rc2-attendance',async(t,s)=>{const id=await read90ClassId(official.classId);if(read90Clock().date!==official.date&&!h06HistoryAllowed(v,official,id))throw Error('HISTORICAL_SCOPE_HOLD');const d=await read90Get(t,'semakmur_att_r4_view',official.date+'__'+id,s,true);return h06R2AttendanceContract(core,d,official,id,purpose);},optional);
 const bankTask=!official.record&&!reflection&&!locked?h06FinalReadBank(v,official,read90Model(official),'h04-late-bank'):Promise.resolve([]);
 const [record,actual,bank]=await Promise.all([recordTask,attendanceTask,bankTask]);
 if(official.record?!rc2ReflectionRecordOK(record,official):record!==null)return reject('RECORD_CONTRACT');
 if(reflection&&!record)return reject('REFLECTION_RECORD_REQUIRED');
 if(!locked&&!actual&&!optional)return reject('ATTENDANCE_UNAVAILABLE_OR_REJECTED');
 if(!locked&&actual&&record&&r7RosterSig(record.roster)!==r7RosterSig(actual))return reject('ROSTER_MISMATCH');
 if(Date.now()>=v.r25ExpiresAt-1000)return reject('VIEW_EXPIRED_AFTER_READ');
 const model=read90Model(official);
 const bankUnavailable=optional&&bank===null;
 if(!bankUnavailable&&!Array.isArray(bank))return reject('BANK_CONTRACT');
 const rows=bankUnavailable?[]:bank;
 if(rows.length>249||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>r.active!==true||!p07BankOK(r,official,model)))return reject('BANK_CONTRACT');
 const pending=optional&&!record&&bankUnavailable?'UNAVAILABLE':'';
 const noAttendance=optional&&!actual;
 const unknown={pupils:[],absent:[],attendance:'BELUM_DIBACA',attendanceVersion:0,attendanceKey:'',source:'Kehadiran belum dibaca — rancangan sahaja'};
 // Existing record is independently authorized; never represent its saved roster as current attendance.
 const x=read90Form({...official,timing},record,noAttendance?unknown:actual,rows,model,purpose);
 if(noAttendance)x.roster=unknown;
 if(optional){x.topicProgress.deferred=true;if(pending){x.p05R1BankPending=pending;x.editable=false;}else if(!rows.length&&!record)x.r25EmptyBank=true;if(noAttendance)x.p05R1AttendancePending=true;}
 console.info('[SEMAKMUR-H06-R2]',JSON.stringify({op:'late-plan-contract',result:locked?'LOCKED':actual?.attendance==='DISAHKAN'?'CONFIRMED':noAttendance?'ATTENDANCE_PENDING':'UNCONFIRMED_PLANNING',purpose}));
 if(optional&&(pending||noAttendance))console.info('[SEMAKMUR-P05-R1]',JSON.stringify({op:'plan-open',bank:pending||'VERIFIED',attendance:noAttendance?'UNAVAILABLE':'AVAILABLE'}));
 return {...x,policy:ps[0],pdpcAvailable:v.ownPolicy.pdpcAvailable===true,...(reflection?{rc2Reflection:true}:{rc2LatePlan:true}),...(!locked?{r6Until:Math.min(v.r25ExpiresAt,Date.now()+120000),r6Version:actual?.attendanceVersion||0}: {})};
}
async function h05NoteForm(v,b,purpose){
 const staff=boot.context.viewer.id;
 if(v?.read125Display!==true||v.viewScope!=='own'||v.week?.idTakwim!==week||v.ownPolicy?.schema!==2||v.ownPolicy.pdpcAvailable!==true||!Array.isArray(v.days)||!Array.isArray(v.ownPolicy.sessions))return null;
 const ls=v.days.filter(d=>d.status==='SEKOLAH'&&d.date===b.date).flatMap(d=>d.lessons).filter(x=>x.key===b.key),official=ls[0],ps=v.ownPolicy.sessions.filter(p=>p.key===b.key);
 if(ls.length!==1||ps.length!==1||!official||official.teachers?.length!==1||!r25Slot({...official,record:official.record?{...official.record,status:'submitted'}:null})||!p07SameLesson(official,b,staff)||!er108AutoReason(official,ps[0])||ps[0].rph!=='REQUIRED'||!ps[0].sourceKey||official.record?.revision!==b.record?.revision||official.record?.status!==b.record?.status)return null;
 const now=Date.now(),timing=p07Timing(official,now),until=v.r25ExpiresAt;
 if(!timing.canSubmit||!Number.isFinite(until)||until<=now+1000||official.record&&!['draft','submitted','returned'].includes(official.record.status))return null;
 const model=read90Model(official),recordTask=official.record?read90Try('h05-note-record',(t,s)=>read90Get(t,'semakmur_erph_records',official.key,s,true)):Promise.resolve(null);
 const compact=purpose==='reflection'&&['submitted','returned'].includes(official.record?.status)&&(timing.canReflect||timing.canComplete);
 const bankTask=official.record||compact?Promise.resolve([]):h06FinalReadBank(v,official,model,'h05-note-bank');
 const [record,bank]=await Promise.all([recordTask,bankTask]);
 if(official.record?!rc2ReflectionRecordOK(record,official):record!==null)return null;
 if(!Array.isArray(bank)||bank.length>249||new Set(bank.map(x=>x.id)).size!==bank.length||bank.some(x=>x.active!==true||!p07BankOK(x,official,model))||Date.now()>=until)return null;
 const roster={pupils:record?.roster?.pupils||[],source:record?.roster?.source||'Tidak berkenaan — PdPc tidak dilaksanakan',attendance:'TIDAK_BERKENAAN',attendanceVersion:0,attendanceKey:'',absent:[]};
 return {record,lesson:official,editable:true,timing,model,bank:compact?[record.bank]:bank,policy:ps[0],pdpcAvailable:true,reflectionOnly:compact,roster,topicProgress:{used:[],latest:'',available:false,deferred:!compact},h05Note:true,h05NoteUntil:until,readSource:'FIRESTORE_DIRECT'};
}

async function h06FinalForeground(check){
 if(!check())throw Error('Sesi berubah. Muat semula Ringkasan.');
 if(!document.hidden)return;
 await new Promise(resolve=>{let timer;const done=()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',watch);resolve();};const watch=()=>{if(!document.hidden||!check())done();};document.addEventListener('visibilitychange',watch);timer=setTimeout(done,30000);watch();});
 if(!check())throw Error('Sesi berubah. Muat semula Ringkasan.');
 if(document.hidden)throw Error('Tetingkap masih di latar belakang. Kembali ke e-RPH dan cuba semula.');
}

async function r25Open(b,params,route){
 const context=r25Context(),snapshot=data,at=Date.now(),identity=JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id]);
 const sameSession=()=>valid()&&identity===JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id])&&scopeData==='own'&&data?.viewScope==='own'&&data?.week?.idTakwim===week;
 const requireSession=()=>{if(!sameSession()){console.warn('[SEMAKMUR-H06-SESSION]',JSON.stringify({valid:!!valid(),identityMatch:identity===JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id]),ownScope:scopeData==='own'&&data?.viewScope==='own',weekMatch:data?.week?.idTakwim===week,hidden:document.hidden}));throw Error('Sesi berubah. Muat semula Ringkasan.');}};
 const foreground=async()=>{requireSession();await h06FinalForeground(sameSession);requireSession();};
 const stable=()=>sameSession()&&context===r25Context()&&snapshot===data&&!er110PolicyDirty;
 let form=null,viewVerified=false,view=null;
 try{const v=await r25Read(route);view=v;viewVerified=v?.read125Display===true;await foreground();if(!stable()||!r25Route(b,params.purpose))throw Error('R25_CONTEXT');form=await h06LockedForm(v,b,params.purpose);if(!form&&h06RegularSlot(b.record?{...b,record:{...b.record,status:'submitted'}}:b)){form=await h05NoteForm(v,b,params.purpose);if(!form)form=params.purpose==='reflection'||p07Timing(b,Date.now()).canReflect?await rc2ReflectionForm(v,b,params.purpose):await r25Form(v,b);}}catch(_){console.info('[ERPH-PERF-R29]',JSON.stringify({op:'prepared-rejected',reason:'READ_OR_CONTEXT'}));}
 await foreground();
 // Do not use a prepared result after any source/policy/context invalidation.
 // The caller uses the original authenticated path instead, with its own policy gates.
 if(er110PolicyDirty)return null;
 if(!stable()){console.info('[ERPH-PERF-R29]',JSON.stringify({op:'prepared-rejected',reason:'SUMMARY_INVALIDATED'}));return null;}
 const direct=!!form;if(!form)form=await api('erphLesson',viewVerified&&b.teachers?.length===1&&r25Slot(b.record?{...b,record:{...b.record,status:'submitted'}}:b)?{...params,r25Plan:true,r25Route:route,weekId:week,savedRecordOnly:!!b.record}:params);
 await foreground();
 if(er110PolicyDirty||!stable())throw Error('Konteks berubah ketika membuka RPH. Muat semula Ringkasan sebelum meneruskan.');
 if(direct&&(!Number.isFinite(view?.r25ExpiresAt)||Date.now()>=view.r25ExpiresAt-1000))return null;
 const pendingBank=direct&&['UNAVAILABLE','EMPTY_EXISTING'].includes(form.p05R1BankPending)&&form.editable===false&&Array.isArray(form.bank)&&form.bank.length===0;
 if(form.rc2LatePlan&&(!p07SameLesson(form.lesson,b,boot.context.viewer.id)||(b.record?!rc2ReflectionRecordOK(form.record,b):form.record!==null)||!form.timing?.canReflect||form.policy?.state!=='NO_MATCH'||form.policy?.rph!=='REQUIRED'||!Array.isArray(form.roster?.pupils)||!Array.isArray(form.roster?.absent)||!Array.isArray(form.bank)||(!form.bank.length&&!form.record&&b.record!==null&&!pendingBank)))throw Error('Konteks rancangan berubah. Muat semula.');
 if(form.rc2Reflection&&(!p07SameLesson(form.lesson,b,boot.context.viewer.id)||!rc2ReflectionRecordOK(form.record,b)||!form.timing?.canReflect||form.policy?.state!=='NO_MATCH'||form.policy?.rph!=='REQUIRED'||!Array.isArray(form.roster?.pupils)||!Array.isArray(form.roster?.absent)))throw Error('Konteks refleksi berubah. Muat semula.');
 if(!direct&&view)h06RememberLocked(view,b,params.purpose,form);
 if(form.h05Note)form={...form,h05NoteContext:context};
 if(form.r25Plan){
  if(!r25Same(form.lesson,b)||(b.record?!r25RecordOK(form.record,b):form.record!==null)||form.policy?.state!=='NO_MATCH'||form.policy.rph!=='REQUIRED'||!Number.isFinite(form.r25Until)||form.r25Until<=Date.now()||!Array.isArray(form.bank)||(!form.bank.length&&!form.record&&!pendingBank&&!(form.r25EmptyBank===true&&form.record===null&&b.record===null))||(form.r25EmptyBank===true&&(form.bank.length!==0||form.record!==null||b.record!==null))||!form.bank.every(r=>r.active===true&&p07BankOK(r,b,form.model)))throw Error('Konteks rancangan berubah. Muat semula.');
  form={...form,p07State:'PLAN',p07GrantUntil:form.r25Until,r25Context:context};
 }
 if(!direct&&form.h06R1History==='REPAIRED'){read105Retry.delete('rc2-attendance');console.info('[SEMAKMUR-H06-R1]',JSON.stringify({op:'history-repair',result:'REPAIRED'}));}
 if(!direct&&view)try{h06FinalRememberBank(view,b,form);}catch(_){/* advisory academic cache only */}
 console.info('[ERPH-PERF-R25]',JSON.stringify({op:'lesson-open',source:form.h06LockedReuse?'H06_LOCKED_AUTHORIZED_REUSE':form.h05Note?'CATATAN_DIRECT':form.rc2LatePlan?(direct?'LATE_PLAN_DIRECT':'TARGETED_LATE_PLAN'):form.rc2Reflection?(direct?'REFLECTION_DIRECT':'TARGETED_REFLECTION'):form.r25Plan?(direct?(form.r25EmptyBank?'PREPARED_DIRECT_BANK_EMPTY':'PREPARED_DIRECT'):'PREPARED_API'):'OFFICIAL_FALLBACK',ms:Date.now()-at,backendCalls:direct?0:1}));
 return form;
}
function r25SaveOK(x){
 if(!x?.r25Plan)return true;
 try{return valid()&&!test&&!document.hidden&&!er110PolicyDirty&&!x.r4PolicyPending&&!er107Exempt(x.lesson)&&x.r25Context===r25Context()&&Number.isFinite(x.r25Until)&&Date.now()<x.r25Until&&p07Timing(x.lesson,Date.now()).canSubmit&&!p07Timing(x.lesson,Date.now()).canReflect;}catch(_){return false;}
}

async function openLesson(k,focusReflection=false,preserve=false,freshRoster=false,piGroup=''){
 const gen=epoch;er127LessonError=null;
 try{return await er127OpenLesson(k,focusReflection,preserve,freshRoster,piGroup);}
 catch(e){if(gen===epoch&&valid()){er127LessonError={key:k,message:e?.message||'Sesi belum dapat dimuatkan.'};if(!lesson&&tab==='fill'&&pick.key===k)renderFillEmpty();}throw e;}
}
async function er127OpenLesson(k,focusReflection=false,preserve=false,freshRoster=false,piGroup=''){const openIdentity=JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id]);const sameOpen=()=>valid()&&openIdentity===JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id]);updateTimings(data);const b=lookup(k);if(!b)return;if(er107Exempt(b))throw Error('Sesi ini dikecualikan RPH.');if(!allowOpen(b))throw Error('RPH belum dibuka.');const pending=preserve&&lesson?.lesson?.key===k?saveTestDraft():null;processStep(focusReflection?'Membaca RPH sedia ada dan kehadiran kelas…':'Memuatkan sesi, bank RPH dan rekod…');const purpose=focusReflection?'reflection':'planning';
 const route=!preserve&&!freshRoster&&!piGroup?r25Route(b,purpose):'';
 if(!route)console.info('[ERPH-PERF-R26]',JSON.stringify({op:'route-rejected',purpose,prepared:!!data?.r25Prepared,routeReason:!data?.r25Prepared?'VIEW_UNPREPARED':er110PolicyDirty?'POLICY_DIRTY':preserve||freshRoster||piGroup?'EXPLICIT_REFRESH_OR_SPECIAL':'TIMING_OR_SCOPE',slotScope:r25Slot(b),policyDirty:!!er110PolicyDirty,exempt:!!er107Exempt(b),preserve:!!preserve,freshRoster:!!freshRoster,piGroup:!!piGroup}));
 let r=route?await r25Open(b,{key:k,date:b.date,purpose,freshRoster,pdpcPreview:er108PolicyNeeded(b),topicHistory:'defer'},route):null;
 if(route&&!r){
  // A real policy event while opening a lesson may invalidate the prepared view.
  // Discard that result and request the original LIVE form ONCE; never clear an
  // invalidation occurring during the later request, and never cross identity.
  await h06FinalForeground(sameOpen);if(!p07SameLesson(lookup(k),b,boot.context.viewer.id))throw Error('Jadual atau ketetapan berubah. Muat semula Ringkasan.');
  if(er110PolicyDirty){er110PolicyDirty=false;er110ClearPolicy();}
  const freshContext=r25Context(),freshData=data;
  r=await api('erphLesson',{key:k,date:b.date,purpose,freshRoster:true,pdpcPreview:er108PolicyNeeded(b),topicHistory:'defer'});
  await h06FinalForeground(sameOpen);if(er110PolicyDirty||freshContext!==r25Context()||freshData!==data||r?.lesson?.key!==k||r.lesson.date!==b.date||!r.lesson.teachers?.includes(boot.context.viewer.id))throw Error('Jadual atau ketetapan berubah. Muat semula Ringkasan.');
 }
 if(!r&&!route)r=!b.special&&!preserve&&!freshRoster&&er108AutoReason(b)?await er110OwnPlan(b,purpose):null;if(!b.special&&!r&&!preserve&&!freshRoster)r=await p07DirectPlan(b,purpose);
 if(!b.special&&!r&&!preserve&&!freshRoster)r=await er110OwnPlan(b,purpose);
 if(!b.special&&!r)r=!test&&!freshRoster&&(!preserve||read97Other(week))?await read90Lesson(b,purpose):null;
 // Never serve a cached personal form after a denied/expired direct read.
 if(!r){r=await api('erphLesson',{key:k,date:b.date,purpose,freshRoster,pdpcPreview:er108PolicyNeeded(b),...(piGroup?{piGroup}:{}),...(!test?{topicHistory:'defer'}:{})});}
 await h06FinalForeground(sameOpen);
 if(b.special?.programme==='TRANSISI'&&(r.lesson?.key!==b.key||r.lesson?.date!==b.date||!r.lesson?.teachers?.includes(boot.context.viewer.id)))throw Error('Sesi berubah. Muat semula Ringkasan sebelum mengisi RPH.');
 if(pending&&pending.revision!==(r.record?.revision||0)&&(lesson?.p07State||!['complete','approved'].includes(r.record?.status))){status('Rekod telah berubah. Salin pindaan yang belum disimpan sebelum muat semula.','error');return;}
 if(pending&&lesson?.p07State&&(!r.editable||!r.bank?.some(v=>v.id===pending.bank.id&&v.revision===pending.bank.revision)&&!(r.record?.bank?.id===pending.bank.id&&r.record.bank.revision===pending.bank.revision))){status('Bank atau status rekod berubah. Salin kandungan yang belum disimpan sebelum memuat semula.','error');return;}
 if(r.record&&r.record.revision!==b.record?.revision)applySaved(r.record);
 // P01: do not store full personal forms for fallback after access failure.
 lesson={...r,r4Step:0,pdpcMode:pending?.pdpcMode||(r.record?.status==='returned'&&r.record.pdpc?.source==='MANUAL'?'manual':''),pdpcNote:pending?.pdpcNote??(r.record?.status==='returned'?(r.record.pdpc?.note||(r.record.pdpc?.source==='MANUAL'?r.record.pdpc.reason:'')||'') : ''),pdpcConfirm:pending?.pdpcConfirm===true,selected:r.record?.bank||((r.lesson?.pra||r.lesson?.special)?r.bank[0]:null),content:r.record?.content||(r.lesson?.special&&r.bank?.[0]?.variants?.[0]?{...r.bank[0].variants[0]}:{}),reflection:r.piReflection||r.record?.reflection||{}};if(r.record?.reflection&&JSON.stringify([...(r.record.roster?.absent||[])].sort())!==JSON.stringify([...r.roster.absent].sort()))for(const v of Object.values(lesson.reflection))v.confirm=false;const suggest=!pending&&!r.record?.pdpc&&er108Cause(lesson);pick={day:b.date,key:b.key};tab='fill';render();if(pending&&pending.revision===(r.record?.revision||0))restoreTestDraft(pending);if(suggest){const x=lesson;void er109SuggestNote(x).then(()=>{if(lesson===x&&!busy)er108RefreshMode(x);}).catch(()=>{});}if(focusReflection)$('reflectionPanel')?.scrollIntoView?.({behavior:'smooth',block:'start'});if(r.p07State){console.info('[ERPH-PERF-P07]',JSON.stringify({op:'planning',result:r.p07State,source:'FIRESTORE_DIRECT'}));if(r.p07State==='PENDING'&&!r42Mobile()){const x=lesson;void p07Enrich(x);}}}

function selectedBank(){return lesson.selected;}
function readContent(){const o={};for(const k of Object.keys(fields)){const el=$('content-'+k);if(el)o[k]=el.value;else if(lesson?.content?.[k]!==undefined)o[k]=lesson.content[k];}return o;}
function topicDropdown(x,bank,readonly){
 if(!test&&x.record&&!x.lesson?.pra&&!x.lesson?.special&&!x.reflectionOnly&&!readonly&&!x.p05R3TopicsLoaded)return '<div class="field" id="p05R3SavedTopic"><b>Tajuk RPH tersimpan</b><div class="topic-display">'+esc(bank?.topic||'—')+'</div>'+button('Tukar tajuk / pilih bank terkini','p05R3Topics')+(!p07Pending(x)&&x.topicProgress?.available===false?button('Semak status tajuk rasmi','topicProgress'):'')+'</div>';
 if(x.reflectionOnly)return '<div class="field"><b>Tajuk RPH sedia ada</b><div class="topic-display">'+esc(bank?.topic||'—')+'</div></div>';
 const rows=[...(x.bank||[])],used=new Set(x.topicProgress?.used||[]),latest=x.topicProgress?.latest||'';
 if(bank&&!rows.some(v=>v.id===bank.id&&v.revision===bank.revision))rows.push(bank);
 const value=v=>v.id+'~'+v.revision;
 if(r42Mobile()&&!test&&!readonly)return '<label class="field">Tajuk buku teks / kurikulum<select id="topic">'+opt('','Pilih tajuk rasmi',bank?value(bank):'')+rows.map(v=>opt(value(v),v.topic+(x.record?.bank?.id===v.id&&x.record?.bank?.revision===v.revision?' · tersimpan':''),bank?value(bank):'')).join('')+'</select></label>';
 const dot=v=>'<span class="topic-dot '+(v?.id===latest&&latest?'latest':used.has(v?.id)?'used':'unused')+'" aria-hidden="true"></span>';
 const state=v=>x.topicProgress?.available===false?'Belum disemak':v?.id===latest&&latest?'Tajuk terakhir':used.has(v?.id)?'Pernah dihantar':'Belum dihantar';
 return '<div class="field"><b>Tajuk buku teks / kurikulum</b>'+(!p07Pending(x)&&x.topicProgress?.available===false&&(x.topicProgress.deferred===true||x.readSource==='FIRESTORE_DIRECT')&&!readonly?'<div class="topic-history-action">'+button('Semak status tajuk rasmi','topicProgress')+'</div>':'')+(readonly?'<div class="topic-display">'+dot(bank)+esc(bank?.topic||'—')+'</div>':'<details class="topic-dropdown" id="topic"><summary>'+dot(bank)+'<span>'+esc(bank?.topic||'Pilih tajuk rasmi')+'</span></summary><div class="topic-options" role="group" aria-label="Tajuk mengikut urutan buku teks">'+rows.map(v=>'<button type="button" class="topic-option '+(bank?.id===v.id&&bank?.revision===v.revision?'selected':'')+'" data-action="topicPick:'+esc(value(v))+'" aria-label="'+esc(v.topic+' · '+state(v))+'">'+dot(v)+'<span>'+esc(v.topic+(x.record?.bank?.id===v.id&&x.record?.bank?.revision===v.revision?' · tersimpan':''))+'</span></button>').join('')+'</div></details>')+'</div>';
}
// BB-0085: separate planning from reflection; never send a plan-only action as reflection.
function r43SubmitLabel(x){return r42Mobile()&&!test?(x.record&&['submitted','returned'].includes(x.record.status)?'Kemaskini RPH':'Hantar RPH'):'Hantar RPH sahaja';}
function lessonSaveActions(x){
 if(x?.p05R1BankPending)return '';
 if(x?.r25Plan&&!r25SaveOK(x))return '<div class="info">Semak semula sesi sebelum menyimpan. Kandungan dikekalkan.</div>';
 if(er108Mode(x)){if(!x.editable||!x.timing?.canSubmit)return '';const t=x.timing,r=x.record;let a='';if(!t.canComplete){if(!r||r.status==='draft')a+=button('Simpan draf','save:draft');a+=button(r43SubmitLabel(x),'save:submit','primary');}else a=er108FinalButton(x);return '<div class="sticky-actions actions">'+a+'</div>'; }
 if(p07Pending(x)){const plan=x.p07GrantUntil>Date.now()&&!x.reflectionOnly&&!x.r6Held&&x.timing?.canSubmit;return (r42Mobile()&&!test?'':'<div class="info">Kehadiran sedang disahkan. '+(plan?'Rancangan boleh disimpan dahulu.':'Kandungan dikekalkan.')+'</div>')+(plan?'<div class="sticky-actions actions">'+button('Simpan draf','save:draft')+button(r43SubmitLabel(x),'save:submit','primary')+'</div>':'');}
 const t=x.timing||{},r=x.record,confirmed=x.roster?.attendance==='DISAHKAN';
 if(!x.editable||!t.canSubmit)return '';
 
 let actions='',notice='';
 if(x.lesson?.coPI&&t.canReflect){
  if(x.pi?.ready&&confirmed&&t.canComplete&&!x.pi.done)actions=button('Hantar refleksi kumpulan PI','save:complete','primary');
  else if(!r?.pi?.parts?.length&&(!x.pi?.ready||!confirmed))actions=button(r43SubmitLabel(x),'save:submit','primary');
  notice=x.pi?.done?'Kumpulan ini sudah lengkap. Pilih kumpulan lain jika pengambilalihan disahkan.':x.pi?.message||'Refleksi PI perlu dimuktamadkan bagi kedua-dua kumpulan.';
  return '<div class="info">'+esc(notice)+'</div><div class="sticky-actions actions">'+actions+'</div>';
 }
 if(t.canReflect&&confirmed){
  actions=button('Simpan draf refleksi','save:reflectionDraft',t.canComplete?'':'primary');
  if(t.canComplete){actions+=button('Hantar RPH lengkap + refleksi','save:complete','primary');notice='Sahkan baki murid bagi setiap SP.';}
  else notice='Hantar lengkap selepas tamat PdPc.';
 }else{
  if(t.canReflect&&(!r42Mobile()||test))notice='Kehadiran belum disahkan. Simpan rancangan sahaja.';
  if(!['submitted','returned'].includes(r?.status))actions+=button('Simpan draf','save:draft');
  actions+=button(r42Mobile()&&!test?r43SubmitLabel(x):r?.status==='submitted'?'Kemas kini RPH sahaja':t.late?'Hantar RPH sahaja (lewat)':'Hantar RPH sahaja','save:submit','primary');
 }
 return (notice?'<div class="info">'+esc(notice)+'</div>':'')+'<div class="sticky-actions actions">'+actions+'</div>';
}
function renderLesson(){
 const x=lesson,b=x.lesson,r=x.record,bank=selectedBank(),t=x.timing||{};
 if(b.pra){er108RenderPra(x);return;}
 let html='<div class="fill-workspace">'+fillBasic(x);
 if(x.p04SavedReceipt)html+='<div class="panel" role="status"><b>Rekod telah disimpan</b><p>Ini kandungan rasmi yang disahkan. Pilih Sambung sunting untuk menyemak akses dan versi terkini.</p>'+button('Sambung sunting','lesson:'+b.key,'primary')+'</div>';
 if(x.p05R1BankPending)html+='<div class="warn" role="status">'+(x.p05R1BankPending==='UNAVAILABLE'?'Bank RPH belum dapat dibaca.':'Tiada tajuk aktif disahkan untuk rekod ini.')+' Sesi dibuka untuk semakan; simpanan ditahan sehingga Bank RPH dapat disahkan. '+button('Muat Bank RPH melalui laluan rasmi','refreshRoster:'+b.key)+'</div>';
 if(x.p05R1AttendancePending)html+='<div class="info" role="status">Kehadiran belum dapat dibaca. Rancangan boleh diurus jika Bank RPH sah; refleksi memerlukan kehadiran disahkan.</div>';
 if(x.r25EmptyBank===true)html+='<div class="warn">Tiada tajuk Bank RPH aktif untuk subjek, tahun dan model ini. Sesi telah dimuatkan; pengisian dan simpanan memerlukan tajuk rasmi. Buka semula selepas bank dikemas kini.</div>';
 if(t.canSubmit===false)html+='<div class="warn">RPH belum boleh diisi. Dibuka '+esc(fmtDate(t.earliest))+'.</div>';if(t.warning)html+='<div class="warn">'+esc(t.warning)+'</div>';
 html+=fillContent(x);
 if(x.pi?.ready&&t.canReflect)html+='<section class="panel fill-section"><label class="field">Kumpulan refleksi PI<select id="er108PIGroup">'+x.pi.options.map(g=>opt(g.id,g.name+(g.done?' · Lengkap':''),x.pi.selected)).join('')+'</select></label><span class="muted">'+esc(x.pi.parts+' / 2 kumpulan lengkap')+'</span></section>';
 html+=er108PdpcHtml(x)+fillReflection(x);
 html+='<div id="p07Actions">'+(bank&&x.editable?lessonSaveActions(x):'')+'</div>';
 if(r?.review)html+='<div class="panel"><b>Ulasan penyelia</b><p>'+esc(r.review.name+' · '+r.review.comment)+'</p></div>';
 if(r?.status==='approved'&&!r.archive&&!boot.context.test)html+=button('Cuba arkib e-Fail','archive:'+r.id);
 $('view').innerHTML=html+'</div>';syncNumberFields();countRef();er108ToggleActions(x);er110Wizard(x);
}
const refGroups={notAchieved:'Tidak mencapai objektif',guided:'Mencapai dengan bimbingan',noPdpc:'Tidak menjalani PdPc'};
function refState(i){const s=lesson.selected.sp[i];const v=lesson.reflection[s.code]||{};const absent=new Set(lesson.roster.absent),validIds=new Set(lesson.roster.pupils.map(p=>p.id));for(const k of Object.keys(refGroups))v[k]=(v[k]||[]).filter(id=>validIds.has(id)&&!absent.has(id));v.confirm=v.confirm===true;lesson.reflection[s.code]=v;return v;}
function canEditReflection(){return !er108Mode(lesson)&&(!lesson?.lesson?.coPI||lesson?.pi?.ready&&!lesson?.pi?.done)&&(!lesson?.r6Until||Date.now()<lesson.r6Until)&&!lesson?.p07State&&!!lesson?.editable&&lesson.timing?.canReflect===true&&lesson.roster?.attendance==='DISAHKAN';}
function refPanel(i){const s=lesson.selected.sp[i],v=refState(i),roster=lesson.roster,absent=new Set(roster.absent),used=new Set([...Object.keys(refGroups).flatMap(k=>v[k]),...absent]),names=new Map(roster.pupils.map(p=>[p.id,p.name])),available=roster.pupils.filter(p=>!used.has(p.id)),readonly=!canEditReflection();
 const stat=(name,num,balance=false)=>'<div'+(balance?' data-ref-balance':'')+'><span>'+esc(name)+'</span><b>'+esc(num)+'</b></div>';
 return '<h3>'+esc(s.code+' · '+s.text)+'</h3><div class="ref-groups">'+Object.entries(refGroups).map(([k,n])=>'<div><label class="field"><span class="ref-label">'+esc(n)+' <span class="tag">'+v[k].length+'</span></span><select data-refpick="'+i+'" data-group="'+k+'" '+(readonly?'disabled':'')+'>'+opt('','Pilih nama murid','')+(readonly?'':available.map(p=>opt(p.id,p.name,'')).join(''))+'</select></label><div class="chips">'+v[k].map(id=>'<span class="chip">'+esc(names.get(id))+(readonly?'':' <button class="chip-remove" data-action="removePupil:'+i+':'+k+':'+esc(encodeURIComponent(id))+'" aria-label="Buang '+esc(names.get(id))+'">×</button>')+'</span>').join('')+'</div></div>').join('')+'</div><div class="fill-ref-stats">'+stat(v.confirm?'Mencapai':'Baki belum disahkan',available.length,true)+stat('Bimbingan',v.guided.length)+stat('Tidak mencapai',v.notAchieved.length)+stat('Tidak hadir',absent.size)+stat('Tiada PdPc',v.noPdpc.length)+'</div>'+(absent.size&&(lesson.timing?.canReflect||lesson.record?.reflection)?'<div class="fill-absent"><b>Tidak hadir:</b> '+esc([...absent].map(id=>names.get(id)||id).join(', '))+'</div>':'')+'<label class="fill-confirm"><input data-confirm="'+i+'" type="checkbox" '+(v.confirm?'checked ':'')+(readonly?'disabled':'')+'> Sahkan baki murid mencapai objektif bagi SP ini.</label>';
}
function countRef(){}
function refreshRefBalance(i){const v=refState(i),el=$('refpanel-'+i)?.querySelector('[data-ref-balance] span');if(el)el.textContent=v.confirm?'Mencapai':'Baki belum disahkan';}
function readReflection(){if(r42Mobile()&&!test&&r43AttendanceBlocked(lesson))return copyForm(lesson.reflection||{});const out={};lesson.selected.sp.forEach((s,i)=>{const v=refState(i);v.confirm=!!document.querySelector('[data-confirm="'+i+'"]')?.checked;out[s.code]={guided:[...v.guided],notAchieved:[...v.notAchieved],noPdpc:[...v.noPdpc],confirm:v.confirm};});return out;}
function applySaved(r){
 clearForms();
 if(!data||!r||!r.lesson)return false;
 const lite={id:r.id,status:r.status,revision:r.revision,lesson:r.lesson,submittedAt:r.submittedAt||'',completedAt:r.completedAt||'',reflectionState:r.reflectionState||reflectionState(r),pdpcState:r.pdpcState||r.pdpc?.state||'',review:r.review||null,archive:r.archive||null};
 cacheVersion++;inflight.clear();read105Retry.delete(read125Label('boot'));read105Retry.delete(read125Label('boot',year,week));read105Retry.delete(read125Label('own',year,week));read105Retry.delete(read125Label('review',year,week));let matched=false;
 for(const sc of ['own','review']){const key=weekKey(sc),entry=cache.get(key);if(!entry)continue;const v=entry.value,b=v.days.flatMap(d=>d.lessons).find(b=>b.key===r.lesson.key);if(!b){if(sc===scopeData)cache.delete(key);continue;}b.record=lite;v.records=(v.records||[]).filter(x=>x.id!==r.id).concat(lite);if(sc===scopeData)matched=true;}
 const b=data.days.flatMap(d=>d.lessons).find(b=>b.key===r.lesson.key);if(b){b.record=lite;data.records=(data.records||[]).filter(x=>x.id!==r.id).concat(lite);cache.set(weekKey(),{value:data,at:cache.get(weekKey())?.at||Date.now()});matched=true;}
 clearPdf();return matched;
}
function p04SavedLesson(x,r,p,context){
 // Called only after existing fenced save/receipt verification. Never promotes
 // a planning grant, and never restores edits after principal/context changes.
 if(test||!valid()||document.hidden||lesson!==x||context!==JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id])||
 !['draft','submit'].includes(p.action)||x.lesson.pra||x.lesson.coPI||!r||
 r.scope!=='official'||r.id!==p.key||r.lesson?.key!==p.key||r.lesson?.date!==p.date||
 r.year!==year||r.weekId!==week||r.revision!==p.expectedRevision+1||
 r.saveReceipt?.uid!==uid||r.saveReceipt?.action!==p.action||
 !r.lesson?.teachers?.includes(boot.context.viewer.id)||!r.bank||!r.content||typeof r.content!=='object')return null;
 return {...x,record:r,selected:copyForm(r.bank),content:copyForm(r.content),reflection:copyForm(r.reflection||{}),editable:false,p04SavedReceipt:true};
}
async function save(action){
 if(lesson?.p05R1BankPending)throw Error('Bank RPH belum disahkan. Buka semula sesi sebelum simpan.');
 if(lesson?.p05R1AttendancePending&&!['draft','submit'].includes(action))throw Error('Kehadiran belum disahkan. Semak kehadiran sebelum tindakan ini.');
 if(lesson?.h05Note&&(!valid()||er110PolicyDirty||lesson.h05NoteContext!==r25Context()||Date.now()>=lesson.h05NoteUntil||!er108AutoReason(lesson.lesson,lesson.policy)))throw Error('Ketetapan keberadaan berubah atau tamat. Muat semula RPH; tiada simpanan dibuat.');
 if(lesson?.r25EmptyBank===true)throw Error('Tiada tajuk Bank RPH aktif. Buka semula selepas bank dikemas kini.');
 if(lesson?.r28BankRejected)throw Error('Bank RPH perlu dibaca semula. Kandungan dikekalkan; buka semula sesi dan pilih bank terkini sebelum menyimpan.');
 if(lesson?.r25Plan&&(!['draft','submit'].includes(action)||!r25SaveOK(lesson)))throw Error('Muat semula RPH untuk semakan rasmi. Kandungan dikekalkan; tiada simpanan dibuat.');
 const x=lesson;if(x?.lesson?.pra){await er108SavePra(action);return;}if(action==='notConducted'){await er108SaveNoPdpc(x);return;}if(x?.r6Until&&Date.now()>=x.r6Until)throw Error('Akses kehadiran tamat. Semak kehadiran terkini sebelum simpan.');if(x?.p07State&&!(['draft','submit'].includes(action)&&!x.r6Held&&!x.reflectionOnly&&x.timing?.canSubmit&&x.p07GrantUntil>Date.now())&&!p07CanSave(x,action,p07Clock(1200000))){if(x.p07State==='PENDING')throw Error('Pengesahan kehadiran sedang berjalan. Kandungan dikekalkan.');await openLesson(x.lesson.key,false,true,true);if($('status').className!=='error')status('Semak semula borang sebelum menghantar. Tiada simpanan dibuat.','info');return;}
 if(er108Mode(x)&&['complete','reflectionDraft','rebaseRoster'].includes(action))throw Error('Gunakan Hantar PdPc tidak dilaksanakan atau semak status.');
 const bank=x.selected,t=x.timing||{},isReflection=['complete','reflectionDraft'].includes(action);
 if(!x.editable||!t.canSubmit)throw Error('RPH belum boleh dikemas kini.');
 if(!er108Mode(x)&&!x.lesson.coPI&&['draft','submit'].includes(action)&&t.canReflect&&x.roster.attendance==='DISAHKAN')throw Error('Refleksi telah dibuka. Gunakan Simpan draf refleksi atau Hantar RPH lengkap + refleksi.');
 if(isReflection&&(!t.canReflect||x.roster.attendance!=='DISAHKAN'))throw Error('Refleksi belum tersedia atau kehadiran belum disahkan.');
 if(action==='complete'&&!t.canComplete)throw Error('Hantar lengkap selepas tamat waktu PdPc.');
 const reflection=isReflection?readReflection():null;
 if(action==='complete'&&bank.sp.some(s=>reflection[s.code]?.confirm!==true))throw Error('Sahkan refleksi bagi setiap SP terlebih dahulu.');
 const payload={date:x.lesson.date,key:x.lesson.key,expectedRevision:x.record?.revision||0,action,...(!test&&['draft','submit','complete','reflectionDraft'].includes(action)&&x.lesson.teachers?.length===1&&!x.lesson.special&&!x.lesson.pra&&!x.lesson.coPI&&!x.lesson.remedial&&!x.lesson.temporarySwap&&!x.lesson.originalTeachers?{r27Write:true}:{}),confirmRoster:action==='rebaseRoster',bankId:bank.id,bankRevision:bank.revision,content:readContent(),reflection,...(x.pi?.selected?{piGroup:x.pi.selected}:{}),...(isReflection&&Number.isInteger(x.roster.attendanceVersion)?{expectedAttendanceVersion:x.roster.attendanceVersion,expectedAttendanceKey:x.roster.attendanceKey}:{})};
 const p04SaveContext=JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id]);
 clearForms();const r=await writeWithRetry('erphSave',payload);
 if(!test&&(!valid()||document.hidden||p04SaveContext!==JSON.stringify([uid,epoch,year,week,boot?.context?.viewer?.id])||lesson!==x))return;
 if(isReflection&&(!r||(x.lesson.coPI?!r.pi?.parts?.some(p=>p.groupTeacherId===x.pi?.selected):action==='complete'&&r.status!=='complete'||bank.sp.some(s=>!r.reflection?.[s.code])))){throw Error('Respons simpanan belum mengesahkan refleksi. Muat semula untuk semak rekod rasmi sebelum mencuba lagi.');}
 if(action==='submit'&&r?.status!=='submitted')throw Error('Respons belum mengesahkan penghantaran RPH. Muat semula untuk semak rekod rasmi.');
 const p04Saved=p04SavedLesson(x,r,payload,p04SaveContext);
 const p04Matched=applySaved(r);
 if(p04Saved&&p04Matched){
  lesson=p04Saved;pick={day:x.lesson.date,key:x.lesson.key};tab='fill';render();
 }else{
  lesson=null;pick.key='';
  if(action==='complete'||action==='reflectionDraft'){tab='summary';summaryDay=x.lesson.date;}
  if(p04Matched)render();else{cache.clear();await loadWeek(true);}
 }
 status(action==='complete'&&r.status==='submitted'?'Berjaya: Refleksi satu kumpulan PI disimpan; kumpulan kedua masih diperlukan.':action==='complete'?'Berjaya: RPH dan refleksi lengkap. Sedia untuk semakan GPK.':action==='reflectionDraft'?'Berjaya: Draf refleksi disimpan. Belum dimuktamadkan.':action==='submit'?'Berjaya: RPH dihantar. Refleksi tidak dihantar melalui tindakan ini.':'Berjaya: '+labels[r.status],'info');
}

function dialog(html){$('dialogBody').innerHTML=html;if(!$('dialog').open)$('dialog').showModal();}
async function read105OwnRecord(id){
 if(test||!valid()||readScope()!=='own'||scopeData!=='own'||data?.viewScope!=='own'||!/^rph-[0-9a-f]{64}$/.test(id)||!boot?.context?.viewer?.id)return null;
 const staffId=boot.context.viewer.id,w=week,y=year;
 const known=[...(data?.records||[]),...(data?.history||[]),...(data?.days||[]).flatMap(d=>(d.lessons||[]).map(b=>b.record).filter(Boolean))].find(r=>r.id===id&&r.lesson?.teachers?.includes(staffId));if(!known){console.info('[ERPH-PERF-P03B]',JSON.stringify({op:'record-own',source:'BACKEND_REQUIRED',reason:'UNKNOWN_OWN_RECORD'}));return null;}
 // Exact GET is authorised by existing RC9 Rules; historical metadata grant is not needed for this known own record.
 return read90Try('record-own',async(t,signal,gen)=>{const r=await read90Get(t,'semakmur_erph_records',id,signal,true);read90Check(gen);
 if(week!==w||year!==y||!r||r.scope!=='official'||r.id!==id||r.lesson?.key!==id||r.year!==y||r.weekId!==w||!r.lesson.teachers?.includes(staffId)||!Array.isArray(r.bank?.sp)||!r.content)throw Error('Rekod rasmi tidak sepadan.');
 return {record:r,lesson:r.lesson,canReview:false};});
}
// BB0124: group one teacher/day, fetch up to six previews in one scoped request.
function er124WorkspaceClear(){er124Workspace=null;}
function er124WorkspaceRender(){
 const w=er124Workspace;if(!w||w.epoch!==epoch||!valid()||Date.now()-w.at>300000){er124WorkspaceClear();throw Error('Paparan semakan tamat. Buka semula.');}
 const r=w.items[w.index],ready=w.items.filter(x=>x.status==='complete').length;
 const nav='<div class="actions" style="position:static;flex-wrap:wrap;gap:8px">'+w.items.map((x,i)=>button(String(i+1)+' · '+x.label,'review124Pick:'+i,i===w.index?'primary':'')).join('')+'</div>';
 dialog('<h2>Semakan RPH harian</h2><p class="muted">'+esc(w.date)+' · '+w.items.length+' RPH'+(w.remaining?' · '+w.remaining+' lagi selepas kumpulan ini':'')+' · '+(w.index+1)+' / '+w.items.length+'</p>'+nav+'<div class="panel" style="margin:12px 0"><label class="field">Ulasan untuk semua RPH (pilihan)<textarea id="review124Comment">'+esc(w.comment||'')+'</textarea></label><div class="actions" style="position:static;flex-wrap:wrap">'+(ready?button('Sahkan '+(ready===w.items.length?'semua ':'')+ready+' RPH lengkap','review124Approve','primary'):'<p class="muted">Tiada RPH lengkap untuk disahkan.</p>')+'</div></div><div class="er-doc"><h3>'+esc(r.label)+'</h3>'+tag(r.status)+r.sections.map(([title,rows])=>'<h3>'+esc(title)+'</h3>'+er128DocTable_(rows,esc)).join('')+'</div>');
}
async function er124WorkspaceOpen(){
 if(test||!boot.context.gpk||!reviewFilter||!reviewDay)throw Error('Pilih seorang guru seliaan dan hari terlebih dahulu.');
 const chosen=[...new Map((data?.days||[]).filter(d=>d.date===reviewDay).flatMap(d=>d.lessons).filter(b=>!b.mine&&b.teachers[0]===reviewFilter&&b.record&&['submitted','complete'].includes(b.record.status)).map(b=>[b.record.id,b.record])).values()];
 if(!chosen.length)throw Error('Tiada RPH dihantar atau lengkap bagi guru dan hari ini.');
 const gen=epoch,staffId=reviewFilter,date=reviewDay,ids=chosen.sort((a,b)=>Number(b.status==='complete')-Number(a.status==='complete')).slice(0,6).map(r=>r.id),v=await api('erphLesson',{reviewIds:ids,staffId,date});
 if(!valid()||epoch!==gen||v.build!=='BB0124'||!Array.isArray(v.items)||v.items.length!==ids.length||v.items.some((x,i)=>x.id!==ids[i]||!Array.isArray(x.sections)))throw Error('Paparan semakan tidak disahkan. Muat semula.');
 er124Workspace={epoch:gen,staffId,date,items:v.items,index:0,at:Date.now(),comment:'',remaining:Math.max(0,chosen.length-6)};er124WorkspaceRender();
}
async function er124WorkspaceApprove(){
 const w=er124Workspace;if(!w||w.epoch!==epoch||!valid()||Date.now()-w.at>300000 )throw Error('Semakan tamat atau RPH belum lengkap.');
 const ready=w.items.filter(x=>x.status==='complete');if(!ready.length)throw Error('Tiada RPH lengkap.');
 if(!await r43Confirm('Sahkan '+ready.length+' RPH lengkap guru ini bagi '+w.date+'?'))return;
 const comment=$('review124Comment')?.value||'';
 // No automatic retry: an uncertain commit must be checked against the official record.
 let v;try{v=await api('erphReview',{action:'approve',reviewBatch:ready.map(x=>({id:x.id,revision:x.revision})),staffId:w.staffId,date:w.date,comment});}catch(e){er124WorkspaceClear();$('dialog').close();$('dialogBody').textContent='';throw Error(String(e.message||e)+' · Muat semula rekod rasmi sebelum mencuba lagi.');}
 if(!valid()||epoch!==w.epoch||v?.build!=='BB0124'||v.items?.length!==ready.length||v.items.some((x,i)=>x.id!==ready[i].id||x.status!=='approved'||x.revision!==ready[i].revision+1))throw Error('Status simpanan belum disahkan. Muat semula rekod sebelum mencuba lagi.');
 er124WorkspaceClear();$('dialog').close();$('dialogBody').textContent='';let matched=true;for(const r of v.items)if(!applySaved(r))matched=false;if(matched)render();else await loadWeek(true);
 status(v.items.length+' RPH disahkan.'+(v.items.some(r=>r.archiveError)?' Sebahagian arkib belum selesai; boleh cuba arkib melalui rekod.':''),'info');
}
$('dialog').addEventListener('close',()=>{if(er124Workspace){er124WorkspaceClear();$('dialogBody').textContent='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&er124Workspace){er124WorkspaceClear();$('dialogBody').textContent='';if($('dialog').open)$('dialog').close();}});
async function openRecord(id){const x=await read105OwnRecord(id)||await api('erphLesson',{id}),r=x.record,b=r.lesson;
 if(r.praContent){er108OpenPraRecord(x);return;}
 dialog('<h2>'+esc(b.className+' · '+b.subjectName)+'</h2><p>'+esc(fmtDate(b.date)+' | '+b.start+' – '+b.end+' | '+b.teacherNames.join(' / '))+'</p>'+tag(r.status)+'<div class="sp"><b>'+esc(r.bank.topic)+'</b><p>'+esc(r.bank.sk)+'</p>'+r.bank.sp.map(s=>'<p>'+esc(s.code+' '+s.text)+'</p>').join('')+'</div>'+Object.entries(fields).map(([k,n])=>'<div class="sp"><b>'+n+'</b><p>'+esc(r.content[k])+'</p></div>').join('')+(r.pdpc?.state==='NOT_CONDUCTED'?'<div class="info">'+esc('PdPc tidak dilaksanakan — '+r.pdpc.reason+(r.pdpc.note?' · Catatan: '+r.pdpc.note:''))+'</div>':'')+(r.pi&&!r.reflection?'<p>Kumpulan PI: '+r.pi.parts.length+' / 2 lengkap</p>':'')+(r.reflection?Object.entries(r.reflection).map(([code,v])=>'<p>'+esc(code)+': '+v.achieved.length+' mencapai · '+v.guided.length+' bimbingan · '+v.notAchieved.length+' tidak mencapai · '+v.absent.length+' tidak hadir · '+v.noPdpc.length+' tiada PdPc</p>').join(''):'')+(r.review?'<div class="info">'+esc(r.review.name+' · '+r.review.comment)+'</div>':'')+(x.canReview&&['submitted','complete'].includes(r.status)?'<label class="field">Ulasan<textarea id="reviewComment"></textarea></label><div class="actions">'+button('Ulas','review:comment:'+id+':'+r.revision)+button('Pulangkan','review:return:'+id+':'+r.revision)+(r.status==='complete'?button('Sahkan','review:approve:'+id+':'+r.revision,'primary'):'')+'</div>':'')+(r.status==='approved'&&!r.archive&&!boot.context.test?button('Cuba arkib e-Fail','archive:'+r.id):''));
}
// P05 — desktop Bank RPH academic workspace. Keep the authorised existing routes.
let erP05ImportState=null,erP05Selected=new Set();
function erP05BankAllowed(){return valid()&&boot?.context?.admin&&!test&&!boot.context.test&&!r42Mobile();}
function renderAcademicBank(){
 const b=boot.subjects,sel=bank91Selection;
 $('view').innerHTML='<section class="p05-bank-workspace"><div class="p05-bank-menubar"><h2>Bank RPH Akademik</h2>'+button('Muat semula','bankRefresh')+'</div><div class="p05-bank-toolbar" data-fi-layout-filter><div class="p05-bank-fields"><label>Subjek<select id="bankSubject">'+b.map(s=>opt(s.id,s.name,sel?.subjectId||'')).join('')+'</select></label><label>Tahun<select id="bankYear">'+[1,2,3,4,5,6].map(n=>opt(String(n),'Tahun '+n,String(sel?.classYear||1))).join('')+'</select></label></div><div class="p05-bank-actions">'+button('Muatkan senarai','bankLoadAll')+button('Muat Baharu','bankImport:ADD','primary')+button('Kemas Kini','bankImport:UPSERT')+button('Tambah entri','bankAdd')+button('Eksport JSON','p05BankExport')+'</div></div><div id="bankResults"></div></section>';bankList();
}
function bankList(){
 if(!$('bankResults'))return;
 erP05Selected=new Set([...erP05Selected].filter(id=>bankRows.some(r=>r.id===id)));
 const count=bankRows.filter(r=>r.active).length;
 $('bankResults').innerHTML='<div class="p05-bank-status"><div><small>Senarai sedang dilihat</small><strong>'+esc(bank91Selection?boot.subjects.find(s=>s.id===bank91Selection.subjectId)?.name||bank91Selection.subjectId:'Belum dimuatkan')+(bank91Selection?' · Tahun '+bank91Selection.classYear:'')+'</strong></div><div><small>Aktif / Jumlah dipaparkan</small><strong>'+count+' / '+bankRows.length+'</strong></div></div>'+
 (bankRows.length?'<div class="p05-bank-actions"><span id="p05BankCount">'+erP05Selected.size+' dipilih</span>'+button('Padam pilihan','p05BankBulk:DELETE')+'</div><div class="table"><table><thead><tr><th><input type="checkbox" id="p05BankAll" aria-label="Pilih semua rekod dipaparkan" '+(erP05Selected.size===bankRows.length?'checked':'')+'></th><th>Tajuk</th><th>Model</th><th>SP / Variasi</th><th>Versi</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>'+bankRows.map((r,i)=>'<tr><td><input type="checkbox" data-p05-bank-index="'+i+'" aria-label="Pilih '+esc(r.topic)+'" '+(erP05Selected.has(r.id)?'checked':'')+'></td><td>'+esc(r.topic)+'</td><td>'+esc(r.model)+'</td><td>'+r.sp.length+' / '+r.variants.length+'</td><td>'+r.revision+'</td><td>'+esc(r.active?'Aktif':'Nyahaktif')+'</td><td><div class="p05-bank-actions">'+button('Edit','bankEdit:'+i)+button('Padam','p05BankOne:DELETE:'+i)+'</div></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Pilih subjek dan tahun, kemudian muatkan senarai bank.</div>');
}
function erP05BankDownload(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function erP05InvalidateBank(rows){
 v6BankGeneration++;v6BankInflight.clear();
 // Match only affected subject/year; preserve cached locked historical RPH.
 const scopes=new Set(rows.filter(Boolean).map(r=>r.subjectId+'|'+Number(r.classYear)));
 for(const k of bank91AdminCache.keys())if(scopes.has(k.split('|').slice(0,2).join('|')))bank91AdminCache.delete(k);
 for(const k of read90Bank.keys()){let key=k;try{const v=JSON.parse(k);if(Array.isArray(v))key=v[2]+'|'+v[3];}catch(_){}if(scopes.has(key))read90Bank.delete(k);}
 for(const k of h06FinalBankRAM.keys()){try{const v=JSON.parse(k);if(scopes.has(v[11]+'|'+v[12]))h06FinalBankRAM.delete(k);}catch(_){}}
}
function erP05MergeBankResults(results){
 const sel=bank91Selection,original=new Map(bankRows.map(r=>[r.id,r]));
 erP05InvalidateBank(results.flatMap(r=>[r.entry,original.get(r.id),r.status==='DELETED'?r:null]));
 if(!sel)return;
 for(const r of results){
  if(r.status==='DELETED'){bankRows=bankRows.filter(x=>x.id!==r.id);erP05Selected.delete(r.id);}
  if(r.entry){bankRows=bankRows.filter(x=>x.id!==r.id);if(r.entry.subjectId===sel.subjectId&&r.entry.classYear===sel.classYear&&(r.entry.active||sel.includeInactive))bankRows.push(r.entry);}
 }
 bankRows.sort((a,b)=>read90Order(a)-read90Order(b)||a.topic.localeCompare(b.topic,'ms',{numeric:true}));bankList();
}
async function erP05BankManage(action,rows){
 if(!erP05BankAllowed()||!rows.length)throw Error('Pilih sekurang-kurangnya satu rekod bank rasmi.');
 if(!['ACTIVATE','DEACTIVATE','DELETE'].includes(action))throw Error('Tindakan tidak sah.');
 const label={ACTIVATE:'Aktifkan',DEACTIVATE:'Nyahaktifkan',DELETE:'Padam'}[action];
 if(!await r43Confirm(label+' '+rows.length+' rekod? '+(action==='DELETE'?'Entri dikeluarkan daripada bank. Rekod RPH guru tidak diubah; entri yang dirujuk dilindungi dalam arkib dalaman.':'RPH guru terdahulu tidak diubah.')))return;
 const proof=await api('erphBank',{bankAction:'R3_STATUS',subjectId:rows[0].subjectId,classYear:rows[0].classYear});if(proof?.build!=='P05-R3'||proof.bankManagement!==true)throw Error('Backend P05-R3 belum disahkan. Tiada pemadaman.');
 const out=[];let failure='';
 for(let i=0;i<rows.length;i+=10){const batch=rows.slice(i,i+10);processStep(label+' '+(i+1)+'–'+(i+batch.length)+' / '+rows.length);
  try{const r=await api('erphBankSave',{bankAction:action,simpleVersion:'P05-R3',bankScope:{subjectId:rows[0].subjectId,classYear:rows[0].classYear},items:batch.map(x=>({id:x.id,revision:x.revision}))});
   if(r?.build!=='P05-R3'||!Array.isArray(r?.results)||r.results.length!==batch.length||r.results.some((x,j)=>x.id!==batch[j].id||!['SAVED','UNCHANGED','DELETED','STAGED','BLOCKED'].includes(x.status)))throw Error('Respons kelompok tidak lengkap.');
   out.push(...r.results);erP05MergeBankResults(r.results);
  }catch(e){erP05InvalidateBank(batch);failure=String(e.message||e);break;}
 }
 const blocked=out.filter(x=>x.status==='BLOCKED'),staged=out.filter(x=>x.status==='STAGED'),done=out.length-blocked.length-staged.length;
 status(done+' selesai; '+staged.length+' belum dipadam (semak versi backend); '+blocked.length+' disekat; '+(rows.length-out.length)+' belum disahkan.'+(blocked.length?' '+blocked.slice(0,4).map(x=>(rows.find(y=>y.id===x.id)?.topic||x.id)+': '+x.reason).join(' | '):'')+(failure?' '+failure+' Muat semula sebelum mengulangi.':''),blocked.length||failure?'error':'info');
}
function erP05ImportDialog(mode){
 if(!erP05BankAllowed()||!['ADD','UPSERT'].includes(mode))return;
 const scope={subjectId:$('bankSubject').value,classYear:Number($('bankYear').value)};
 erP05ImportState={mode,scope};
 dialog('<h2>'+(mode==='ADD'?'Muat Baharu':'Kemas Kini')+' Bank RPH Akademik</h2><div class="p05-bank-upload"><label class="field">Fail JSON<input id="p05BankFile" type="file" accept=".json,application/json"></label><p id="p05BankFilename" class="muted">Tiada fail dipilih.</p><p class="muted">'+esc(boot.subjects.find(s=>s.id===scope.subjectId)?.name||scope.subjectId)+' · Tahun '+scope.classYear+'</p><div class="p05-bank-actions">'+button('Muat naik','p05ImportCommit','primary')+'</div></div>');
}
function erP05ImportIdentity(p){return JSON.stringify([p?.subjectId,p?.classYear,p?.model,typeof p?.topic==='string'?p.topic.trim():'',typeof p?.source==='string'?p.source.trim():'']);}
function erP05R3Batches(entries){
 const out=[];let batch=[],bytes=0;for(const p of entries){const size=new Blob([JSON.stringify(p)]).size;if(size>512*1024)throw Error('Saiz satu entri terlalu besar.');if(batch.length&&(batch.length>=10||bytes+size>512*1024)){out.push(batch);batch=[];bytes=0;}batch.push(p);bytes+=size;}if(batch.length)out.push(batch);return out;
}
async function erP05ImportCommit(){
 const d=erP05ImportState;if(!d||!erP05BankAllowed())throw Error('Akses tidak dibenarkan.');
 const file=$('p05BankFile').files?.[0];if(!file)throw Error('Pilih fail JSON.');
 const entries=JSON.parse(await file.text());if(!Array.isArray(entries)||!entries.length)throw Error('Gunakan array JSON yang mempunyai entri.');
 const keys=new Set(),ids=new Set();for(let i=0;i<entries.length;i++){const x=entries[i];if(!x||typeof x!=='object'||Array.isArray(x)||x.subjectId!==d.scope.subjectId||x.classYear!==d.scope.classYear)throw Error('Entri '+(i+1)+': Subjek/tahun tidak sepadan.');const k=erP05ImportIdentity(x);if(keys.has(k)||x.id&&ids.has(x.id))throw Error('Entri '+(i+1)+': Identiti berulang dalam fail.');keys.add(k);if(x.id)ids.add(x.id);}
 const batches=erP05R3Batches(entries),plans=[];let checked=0,done=0,saved=0,unchanged=0;
 const context=JSON.stringify([uid,epoch,year,week]);const verify=()=>{if(!erP05BankAllowed()||erP05ImportState!==d||context!==JSON.stringify([uid,epoch,year,week]))throw Error('Sesi berubah.');};
 const call=async(op,batch,extra={})=>{verify();const r=await api(op,{bankAction:op==='erphBank'?'PREVIEW':'IMPORT',simpleVersion:'P05-R3',importMode:d.mode,bankScope:d.scope,entries:batch,...extra});verify();if(r?.build!=='P05-R3'||!Array.isArray(r.results)||r.results.length!==batch.length||r.results.some((x,j)=>x.index!==j))throw Error('Backend P05-R3 belum disahkan. Semak deployment UAT.');return r.results;};
 // Validate entire file before first write. No user-facing preview or second confirmation.
 for(const batch of batches){processStep('Memeriksa fail '+checked+' / '+entries.length);const results=await call('erphBank',batch);const bad=results.find(x=>!['VALID','UPDATE','EXISTS'].includes(x.status)||!x.token);if(bad)throw Error('Entri '+(checked+bad.index+1)+': '+(bad.reason||'Tidak sah.'));plans.push(results.map(x=>x.token));checked+=batch.length;}
 try{for(let i=0;i<batches.length;i++){const batch=batches[i];processStep('Muat naik '+done+' / '+entries.length);const results=await call('erphBankSave',batch,{expectedTokens:plans[i]});const good=results.filter(x=>['SAVED','EXISTS'].includes(x.status));saved+=good.filter(x=>x.status==='SAVED').length;unchanged+=good.filter(x=>x.status==='EXISTS').length;done+=good.length;erP05MergeBankResults(good);if(good.length!==batch.length)throw Error(results.find(x=>!['SAVED','EXISTS'].includes(x.status))?.reason||'Simpanan tidak lengkap.');}}
 catch(e){erP05InvalidateBank(entries);throw Error(done+' / '+entries.length+' disahkan. '+String(e.message||e)+' Muat naik semula fail yang sama untuk menyambung; rekod sama tidak ditulis semula.');}
 erP05ImportState=null;if($('dialog').open)$('dialog').close();
 status('Muat naik berjaya — '+entries.length+' entri: '+saved+' disimpan, '+unchanged+' kekal sama.','info');
 // Reload only the chosen scope after commit, never the whole projection.
 if($('bankSubject')?.value===d.scope.subjectId&&Number($('bankYear')?.value)===d.scope.classYear)try{await load91Bank(true,true);}catch(e){status('Muat naik berjaya — '+entries.length+' entri. Senarai belum dimuat semula; klik Muat semula.','info');}
}

function spEditor(s={},i){return '<div class="reflect" data-spedit><div class="row"><b>SP '+(i+1)+'</b>'+button('Buang','removeRow')+'</div><div class="form-grid"><label class="field">Kod SP<input data-spcode value="'+esc(s.code||'')+'"></label><label class="field">Had TP (jika disahkan)<select data-spmax>'+opt('','Belum ditetapkan',String(s.maxTP||''))+[1,2,3,4,5,6].map(n=>opt(String(n),'TP'+n,String(s.maxTP||''))).join('')+'</select></label><label class="field wide">Standard pembelajaran<textarea data-sptext>'+esc(s.text||'')+'</textarea></label></div></div>';}
function variantEditor(v={},i){return '<div class="reflect" data-vedit><div class="row"><b>Variasi '+(i+1)+'</b>'+button('Buang','removeRow')+'</div><div class="form-grid">'+Object.entries(fields).map(([k,n])=>'<label class="field '+(k==='activities'?'wide':'')+'">'+n+'<textarea data-vfield="'+k+'">'+esc(v[k]||'')+'</textarea></label>').join('')+'</div></div>';}
function bankEditor(r){dialog('<h2>'+(r?'Edit entri rasmi':'Tambah entri rasmi')+'</h2><div class="stack"><label class="field">Subjek<select id="beSubject">'+boot.subjects.map(s=>opt(s.id,s.name,r?.subjectId||$('bankSubject').value)).join('')+'</select></label><div class="row"><label>Tahun <select id="beYear">'+[1,2,3,4,5,6].map(y=>opt(String(y),String(y),String(r?.classYear||$('bankYear').value))).join('')+'</select></label><label>Model <select id="beModel">'+['KSSR','KP2027'].map(v=>opt(v,v,r?.model||'KSSR')).join('')+'</select></label></div><label class="field">Tajuk kecil buku teks<input id="beTopic" value="'+esc(r?.topic||'')+'"></label>'+[['theme','Tema'],['unit','Unit'],['title','Tajuk'],['subtopic','Tajuk kecil (pilihan)']].map(([k,n])=>'<label class="field">'+n+'<input id="beMeta-'+k+'" value="'+esc(r?.[k]||'')+'"></label>').join('')+'<label class="field">Sumber / versi DSKP<input id="beSource" value="'+esc(r?.source||'')+'"></label><label class="field">Rujukan buku teks (pilihan)<input id="beTextbook" value="'+esc(r?.textbookRef||'')+'"></label><label class="field">Urutan buku teks (pilihan)<input type="number" min="1" max="9999" id="beSequence" value="'+esc(r?.sequence||'')+'"></label><label class="field">Minggu cadangan RPT (pilihan; pisah koma)<input id="beRpt" value="'+esc((r?.rptWeeks||[]).join(','))+'"></label><label class="field">SK<textarea id="beSk">'+esc(r?.sk||'')+'</textarea></label><div><h3>Standard pembelajaran</h3><div id="spEditor">'+(r?.sp||[{}]).map(spEditor).join('')+'</div>'+button('Tambah SP','addSp')+'</div><div><h3>Variasi RPH</h3><div id="vEditor">'+(r?.variants||[{}]).map(variantEditor).join('')+'</div>'+button('Tambah variasi','addVariant')+'</div><input id="beActive" type="checkbox" checked hidden>'+button('Simpan entri','bankSave:'+(r?bankRows.indexOf(r):-1),'primary')+'</div>');}
function readBankSP(){return [...document.querySelectorAll('[data-spedit]')].map(row=>({code:row.querySelector('[data-spcode]').value,text:row.querySelector('[data-sptext]').value,maxTP:row.querySelector('[data-spmax]').value?Number(row.querySelector('[data-spmax]').value):null}));}
function readBankVariants(){return [...document.querySelectorAll('[data-vedit]')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-vfield]')].map(el=>[el.dataset.vfield,el.value])));}
async function p04Settings(){if(boot?.context?.admin&&boot.staff.length===0){const m=await api('erphBoot',{includeWeek:false,viewScope:'own',fastOwn:true});if(!m?.context?.admin||m.context.viewer.id!==boot.context.viewer.id||!Array.isArray(m.staff))throw Error('Tetapan admin tidak tersedia.');boot.staff=m.staff;}config=await api('erphConfig');renderSettings();}
function renderAcademicSettings(){
 const v=$('view');if(!config){v.innerHTML='<div class="panel">'+button('Muat tetapan rasmi','configLoad','primary')+'</div>';return;}
 const cfg=config.config,s=cfg.supervision,staff=boot.staff,byId=new Map(staff.map(t=>[t.id,t]));
 const rows=staff.filter(t=>!/^GB$|^Guru Besar$/i.test(t.category)).map(t=>{const reviewer=cfg.supervisors[t.id],issue=s?.issues?.find(x=>x.teacherId===t.id);return '<tr><td>'+esc(t.short+' · '+t.category)+'</td><td>'+esc(!s?.ready?'Sumber belum tersedia':issue?'Perlu semak Manual: '+issue.reason:reviewer?(byId.get(reviewer)?.short||reviewer):'Belum dilantik')+'</td></tr>';}).join('');
 v.innerHTML='<div class="panel"><h2>Laluan e-Fail</h2><p class="muted">Pilih folder Kurikulum untuk arkib PDF rasmi.</p><select class="selectwide" id="folder">'+opt('','Belum ditetapkan',cfg.folderId)+config.folders.map(f=>opt(f.id,f.title,cfg.folderId)).join('')+'</select><div class="actions" style="margin-top:12px">'+button('Simpan laluan e-Fail','configSave','primary')+'</div></div><div class="panel"><div class="panel-head"><div><h2>Guru seliaan GPK</h2><p class="muted">Manual Pengurusan · Pengurusan Sekolah · Penghantaran e-RPH · Penyemak RPH</p><p class="muted">Sesi '+esc(year)+' · Berkuat kuasa '+esc(fmtDate(s?.asOf||'—'))+' · '+esc(s?.ready?Object.keys(cfg.supervisors).length+' guru dipetakan':'Sumber belum tersedia')+'</p></div>'+button('Muat semula penyelia','configLoad')+'</div><p class="muted">Pindaan penyelia dibuat dalam Manual Pengurusan sahaja.</p><div class="table"><table><thead><tr><th>Guru</th><th>Penyelia rasmi</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
}
function roleStaff(role){return (boot?.staff||[]).filter(s=>role==='gpk'?/^GPK(?: |$)|^Penolong Kanan/i.test(s.category):role==='gb'?/^(GB|Guru Besar)$/i.test(s.category):role==='admin'?s.id===realStaffId:true);}
let realStaffId='',testDraft=null;
function er126Options(from,to,selected){return Array.from({length:to-from+1},(_,i)=>String(from+i).padStart(2,'0')).map(v=>opt(v,v,selected)).join('');}
function renderTestControls(){
 const el=$('testControls');if(sim123Page){el.hidden=true;return;}el.hidden=!test;if(!test){testDraft=null;return;}
 const t=testDraft||test,staff=roleStaff(t.role),real=boot?.context?.realClock||boot?.context?.clock||test,day=t.clockMode==='real'?real.date:t.date,time=t.clockMode==='real'?real.time:t.time;
 const [y,m,d]=day.split('-'),[hh,mm]=time.split(':'),disabled=t.clockMode==='real'?'disabled':'';
 const max=new Date(Date.UTC(Number(y),Number(m),0)).getUTCDate();
 const sel=(id,values)=>'<select id="'+id+'" '+disabled+'>'+values+'</select>';
 el.innerHTML='<div class="test-heading"><div><h2>Mod Ujian <span class="tag test-label">UJIAN SAHAJA</span></h2><p class="muted">Ubah pilihan, kemudian tekan Terapkan Simulasi. Data rasmi tidak diubah.</p></div><div class="actions">'+button('Mulakan ujian baharu','newTest')+button('Keluar Mod Ujian','exitTest')+'</div></div><div class="test-fields"><label class="field">Peranan<select id="testRole">'+[['guru','Guru'],['gpk','GPK'],['gb','GB'],['admin','Admin Sistem']].map(([v,n])=>opt(v,n,t.role)).join('')+'</select></label><label class="field">Nama guru<select id="testStaff">'+staff.map(v=>opt(v.id,v.name+' · '+v.category,t.staffId)).join('')+'</select></label><label class="field">Jam sistem<select id="testClockMode">'+opt('real','Tarikh & masa semasa',t.clockMode)+opt('manual','Tarikh & masa pilihan',t.clockMode)+'</select></label><label class="field">Tahun'+sel('testYear',er126Options(2025,2030,y))+'</label><label class="field">Bulan'+sel('testMonth',er126Options(1,12,m))+'</label><label class="field">Hari'+sel('testDay',er126Options(1,max,d))+'</label><label class="field">Jam'+sel('testHour',er126Options(0,23,hh))+'</label><label class="field">Minit'+sel('testMinute',er126Options(0,59,mm))+'</label></div><div class="actions" style="margin-top:12px">'+button('Terapkan Simulasi','applySimulation','primary')+'<span class="muted" id="effectiveClock">Aktif: '+esc(fmtDate(test.clockMode==='real'?real.date:test.date)+' '+(test.clockMode==='real'?real.time:test.time))+' MYT</span></div>';
}
function showTest(){if(busy||!boot?.context?.realAdmin||test)return;const clock=boot.context.realClock||boot.context.clock;realStaffId=boot.context.viewer.id;test={staffId:realStaffId,role:'guru',clockMode:'real',date:clock.date,time:clock.time,runId:crypto.randomUUID()};$('test').hidden=true;changeContext();}
function saveTestDraft(){if(!lesson?.editable||!lesson.selected)return null;if(lesson.lesson.pra)return {revision:lesson.record?.revision||0,bank:lesson.selected,pra:er110PraDraft(lesson),praBankPlan:lesson.praBankPlan,praThemePick:lesson.praThemePick,praSubthemePick:lesson.praSubthemePick,r4Step:lesson.r4Step,pdpcMode:er108Mode(lesson),pdpcNote:lesson.pdpcNote||'',pdpcConfirm:lesson.pdpcConfirm===true,absent:[...(lesson.roster.absent||[])]};if(lesson.r6Held&&Date.now()<lesson.r6Held.r6HeldUntil)return {...lesson.r6Held,content:readContent()};return {revision:lesson.record?.revision||0,bank:lesson.selected,r4Step:lesson.r4Step,content:readContent(),pdpcMode:er108Mode(lesson),pdpcNote:lesson.pdpcNote||'',pdpcConfirm:lesson.pdpcConfirm===true,reflection:!er108Mode(lesson)&&!lesson.p07State&&lesson.timing?.canReflect?readReflection():copyForm(lesson.reflection||{}),absent:[...lesson.roster.absent],...(lesson.r6Until?{r6Version:lesson.r6Version,r6PupilIds:lesson.roster.pupils.map(p=>p.id).sort()}:{})};}
function restoreTestDraft(d){if(!d||!lesson?.editable)return;if(d.revision!==(lesson.record?.revision||0)){status('Rekod telah berubah sejak draf paparan. Sila semak kandungan terkini.','error');return;}const candidate=lesson.bank.find(b=>b.id===d.bank.id&&b.revision===d.bank.revision)|| (lesson.record?.bank?.id===d.bank.id&&lesson.record.bank.revision===d.bank.revision?lesson.record.bank:null);if(!candidate)return;lesson.selected=candidate;lesson.r4Step=d.r4Step||0;if(lesson.lesson.pra&&d.pra){lesson.praDraft=d.pra;lesson.praBankPlan=d.praBankPlan;lesson.praThemePick=d.praThemePick;lesson.praSubthemePick=d.praSubthemePick;renderLesson();return;}lesson.content=d.content;const r6Changed=d.r6Version!==undefined&&(d.r6Version!==lesson.roster.attendanceVersion||JSON.stringify(d.r6PupilIds)!==JSON.stringify(lesson.roster.pupils.map(p=>p.id).sort()));lesson.reflection=r6Changed?{}:(d.reflection||{});if(lesson.roster?.attendance!=='DISAHKAN')for(const v of Object.values(lesson.reflection))v.confirm=false;if(r6Changed)status('Kehadiran atau roster berubah. Pilih semula refleksi sebelum simpan.','info');if(JSON.stringify([...d.absent].sort())!==JSON.stringify([...lesson.roster.absent].sort()))for(const v of Object.values(lesson.reflection))v.confirm=false;renderLesson();}
function changeContext(resume=false){pendingView=resume?{tab,lessonKey:lesson?.lesson?.key,draft:saveTestDraft(),attendancePick:{...attendancePick}}:null;if($('dialog').open)$('dialog').close();reset();$('testbar').hidden=!test;$('testbar').textContent=test?'UJIAN · konteks sedang disahkan':'';renderTestControls();$('tabs').innerHTML='';$('view').innerHTML='<div class="panel muted">Memuatkan jadual mengikut konteks dipilih…</div>';loadBoot();}
function applyTestChange(el){
 if(!test)return;const t={...(testDraft||test)},v=el.value;
 if(el.id==='testRole'){const staff=roleStaff(v);if(!staff.length){renderTestControls();return;}t.role=v;t.staffId=staff.some(s=>s.id===t.staffId)?t.staffId:staff[0].id;}
 else if(el.id==='testStaff')t.staffId=v;
 else if(el.id==='testClockMode'){const real=boot.context.realClock||boot.context.clock;t.clockMode=v;if(v==='manual'){t.date=real.date;t.time=real.time;}}
 else{
  let [y,m,d]=t.date.split('-'),[hh,mm]=t.time.split(':');
  if(el.id==='testYear')y=v;if(el.id==='testMonth')m=v;if(el.id==='testDay')d=v;if(el.id==='testHour')hh=v;if(el.id==='testMinute')mm=v;
  d=String(Math.min(Number(d),new Date(Date.UTC(Number(y),Number(m),0)).getUTCDate())).padStart(2,'0');t.date=[y,m,d].join('-');t.time=hh+':'+mm;
 }
 testDraft=t;renderTestControls();
}
function er126ApplySimulation(){
 if(!test||!testDraft)return;
 const next=testDraft;testDraft=null;
 const chosen=next.clockMode==='manual'?next.date:boot.context.realClock.date;
 if(chosen.slice(0,4)!==year||next.date!==test.date||next.clockMode!==test.clockMode){year=chosen.slice(0,4);week='';}
 test=next;changeContext();
}
function attendanceDates(){return (data?.days||[]).filter(d=>d.status==='SEKOLAH'&&d.lessons.some(b=>b.mine));}
function attendanceClasses(){return [...new Map((attendanceDates().find(d=>d.date===attendancePick.date)?.lessons||[]).filter(b=>b.mine).map(b=>[b.classId,{id:b.classId,name:b.className}])).values()].sort((a,b)=>a.name.localeCompare(b.name,'ms'));}
function renderAttendance(){
 const ds=attendanceDates();if(!test||!ds.length){$('view').innerHTML='<div class="empty">Tiada kelas LIVE guru terpilih dalam minggu ini.</div>';return;}
 if(!ds.some(d=>d.date===attendancePick.date))attendancePick.date=ds.find(d=>d.date===boot.context.clock.date)?.date||ds[0].date;
 const cs=attendanceClasses();if(!cs.some(c=>c.id===attendancePick.classId))attendancePick.classId=cs[0]?.id||'';
 const a=attendanceView,matched=a&&a.date===attendancePick.date&&a.classId===attendancePick.classId;
 let h='<div class="panel"><div class="panel-head"><div><h2>Kehadiran ujian</h2><p class="muted">Roster sesi sebenar jika tersedia; jika tiada, Transisi Tahun 1 boleh menggunakan 30 murid rekaan. Tiada kemas kini Smart e-Kehadiran rasmi.</p></div><span class="tag test-label">UJIAN</span></div><div class="form-grid"><label class="field">Tarikh<select id="attendanceDate">'+ds.map(d=>opt(d.date,dayLabel(d.date),attendancePick.date)).join('')+'</select></label><label class="field">Kelas<select id="attendanceClass">'+cs.map(c=>opt(c.id,c.name,attendancePick.classId)).join('')+'</select></label></div><div class="actions" style="margin-top:12px">'+button('Muatkan senarai murid','attendanceLoad','primary')+'</div></div>';
 if(matched){const confirmed=a.attendance==='DISAHKAN',absent=new Set(a.absent);h+='<div class="panel"><div class="panel-head"><div><h2>'+esc(a.className+' · '+fmtDate(a.date))+'</h2><p class="muted">Sumber berkuat kuasa: '+esc(a.source||'Roster rasmi')+' · '+(a.override?'Kehadiran ujian':'Belum dioverride')+' · '+esc(a.attendance)+'</p></div><span class="tag">Rasmi: '+esc(a.officialAttendance)+'</span></div>'+(!a.canEdit?'<div class="warn">Tarikh ini selepas jam ujian. Ubah tarikh ujian dahulu untuk menyimpan kehadiran.</div>':'')+'<div class="actions">'+(a.canEdit?button('Semua hadir','attendanceAll')+button('Semua tidak hadir','attendanceNone'):'')+'</div><div class="table"><table><thead><tr><th>Bil.</th><th>Nama murid</th><th>Kehadiran</th></tr></thead><tbody>'+a.pupils.map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(p.name)+'</td><td><select data-att-id="'+esc(p.id)+'" '+(!a.canEdit?'disabled':'')+'>'+opt('','Belum ditanda',confirmed?(absent.has(p.id)?'absent':'present'):'')+opt('present','Hadir',confirmed?(absent.has(p.id)?'absent':'present'):'')+opt('absent','Tidak hadir',confirmed?(absent.has(p.id)?'absent':'present'):'')+'</select></td></tr>').join('')+'</tbody></table></div><p class="info" id="attendanceCounts"></p>'+(a.canEdit?'<div class="sticky-actions actions">'+button('Simpan kehadiran ujian','attendanceSave','primary')+button('Guna semula kehadiran rasmi','attendanceOfficial')+'</div>':'')+'</div>';}
 $('view').innerHTML=h;if(matched)attendanceCounts();
}
function attendanceCounts(){const els=[...document.querySelectorAll('[data-att-id]')],n=$('attendanceCounts');if(n)n.textContent='Hadir '+els.filter(e=>e.value==='present').length+' · Tidak hadir '+els.filter(e=>e.value==='absent').length+' · Belum ditanda '+els.filter(e=>!e.value).length;}
async function attendanceLoad(){attendanceView=await api('erphTestAttendance',{date:attendancePick.date,classId:attendancePick.classId});renderAttendance();}
async function attendanceSave(action){const a=attendanceView;if(!a?.canEdit)throw Error('Kehadiran ujian belum boleh diisi.');const els=[...document.querySelectorAll('[data-att-id]')];if(action==='override'&&els.some(e=>!['present','absent'].includes(e.value)))throw Error('Tandakan semua murid terlebih dahulu.');attendanceView=await api('erphTestAttendanceSave',{date:a.date,classId:a.classId,expectedRevision:a.revision,action,pupilIds:els.map(e=>e.dataset.attId),absent:els.filter(e=>e.value==='absent').map(e=>e.dataset.attId),confirm:true});cache.clear();renderAttendance();status(action==='override'?'Kehadiran ujian disimpan. Refleksi dalam run ini menggunakan rekod ujian.':'Kehadiran rasmi kembali menjadi sumber.','info');}
document.addEventListener('change',async e=>{if(busy||window.FiDialogCore?.active())return;const el=e.target; if(el.id==='p05BankAll'||el.hasAttribute('data-p05-bank-index')){
  if(el.id==='p05BankAll'){erP05Selected=new Set(el.checked?bankRows.map(x=>x.id):[]);for(const c of document.querySelectorAll('[data-p05-bank-index]'))c.checked=el.checked;}
  else{const r=bankRows[Number(el.dataset.p05BankIndex)];if(r){if(el.checked)erP05Selected.add(r.id);else erP05Selected.delete(r.id);}}
  if($('p05BankCount'))$('p05BankCount').textContent=erP05Selected.size+' dipilih';if($('p05BankAll')){$('p05BankAll').checked=erP05Selected.size===bankRows.length;$('p05BankAll').indeterminate=erP05Selected.size>0&&erP05Selected.size<bankRows.length;}
 }
 if(el.id==='p05BankFile'){if($('p05BankFilename'))$('p05BankFilename').textContent=el.files?.[0]?.name||'Tiada fail dipilih.';return;}
if(['testRole','testStaff','testClockMode','testYear','testMonth','testDay','testHour','testMinute'].includes(el.id)){applyTestChange(el);return;}if(el.id==='attendanceDate'||el.id==='attendanceClass'){if(busy)return;if(el.id==='attendanceDate'){attendancePick.date=el.value;attendancePick.classId='';}else attendancePick.classId=el.value;attendanceView=null;renderAttendance();run(attendanceLoad);return;}if(el.dataset.attId!==undefined){attendanceCounts();return;}if(el.id==='er122Schedule'){er122ScheduleId=el.value;return;}if(el.id==='er122BankName'){er122BankName=el.value;return;}if(el.id==='er121BankDay'){er121BankDay=el.value;renderBank();return;}if(el.id==='bankSubject'||el.id==='bankYear'){bankRows=[];bank91Selection=null;bankList();return;}if(el.id==='year'){if(busy){el.value=year;return;}const nextYear=el.value;if(lesson&&!await fillMayLeave()){el.value=year;return;}year=nextYear;week='';pendingView=null;reset();loadBoot();}else if(el.id==='week'){if(busy){el.value=week;return;}changeWeek(el.value);}else if(el.id==='summaryDay'){summaryDay=el.value;render();}else if(el.id==='reviewDay'){reviewDay=el.value;render();}else if(el.id==='pickDay'){changeFillDay(el);}else if(el.id==='pickSlot'){changeFillSlot(el);}else if(el.id==='reviewFilter'){reviewFilter=el.value;render();}else if(el.id==='topic'&&lesson?.editable){const b=[...lesson.bank,lesson.record?.bank].filter(Boolean).find(x=>x.id+'~'+x.revision===el.value);if(b?.id===lesson.selected?.id&&b?.revision===lesson.selected?.revision)return;if(fillRefSignature(lesson.reflection)!=='{}'&&!await r43Confirm('Tukar tajuk RPH? Refleksi bagi standard yang berbeza perlu diisi semula.')){el.value=lesson.selected?lesson.selected.id+'~'+lesson.selected.revision:'';return;}lesson.selected=b||null;lesson.content=b?{...b.variants[0]}:{};lesson.reflection={};renderLesson();}else if(el.id==='variant'&&el.value!==''&&lesson?.editable){lesson.content={...lesson.selected.variants[Number(el.value)]};if(canEditReflection())lesson.reflection=readReflection();renderLesson();}else if(el.dataset.refpick!==undefined&&el.value&&canEditReflection()){const i=Number(el.dataset.refpick),v=refState(i);v[el.dataset.group].push(el.value);v.confirm=false;$('refpanel-'+i).innerHTML=refPanel(i);}else if(el.dataset.confirm!==undefined&&canEditReflection()){const i=Number(el.dataset.confirm);refState(i).confirm=el.checked;refreshRefBalance(i);}});
$('refresh').onclick=()=>{er110ClearPolicy();if(lesson?.p07State==='PENDING'&&(!r42Mobile()||lesson.r42EnrichStarted))return;return run(async()=>{parent.FiDashboard?.erphSessionClear?.(uid,window);const oldBankSelection=bank91Selection;read90Reset();clearForms();const old=lesson?.lesson?.key;if(old&&lookup(old)&&allowOpen(lookup(old))){await openLesson(old,lesson.reflectionOnly===true,true,true);return;}if(tab==='relief'){await loadRelief(true);return;}if(tab==='bank'&&er109BankTab==='transisi'){await er121BankLoad();return;}if(tab==='bank'&&er109BankTab==='pra'){await er109BankLoad();return;}if(tab==='bank'&&er109BankTab==='remedial'){renderBank();return;}if(tab==='bank'){await load91Bank(!!oldBankSelection?.includeInactive,true);return;}if(tab==='settings'){await p04Settings();return;}await loadWeek(true);if(tab==='directory'&&dirDay){await selectDaily(dirDay);return;}if(tab==='attendance'&&attendancePick.classId)await attendanceLoad();});};$('test').onclick=showTest;
document.addEventListener('click',async e=>{if(busy||window.FiDialogCore?.active()){e.preventDefault?.();return;}const el=e.target.closest('button');if(!el||el.classList.contains('close'))return;if(el.dataset.tab){if(busy||tab===el.dataset.tab)return;switchTab(el.dataset.tab);return;}const [act,a,b,c]=String(el.dataset.action||'').split(':');if(!act)return;
 if(act==='review124Open'){run(er124WorkspaceOpen);return;}
 if(act==='review124Pick'){if(busy||!er124Workspace)return;try{er124Workspace.comment=$('review124Comment')?.value||'';er124Workspace.index=Number(a);if(!er124Workspace.items[Number(a)])throw Error('Pilihan tidak sah.');er124WorkspaceRender();}catch(e){status(e.message,'error');}return;}
 if(act==='review124Approve'){run(er124WorkspaceApprove);return;}
 if(act==='r4WizardPrev'||act==='r4WizardNext'||act==='r4WizardLast'){
  if(!lesson)return;const x=lesson,i=x.r4Step||0;
  if(act==='r4WizardPrev'&&i===0&&r42Mobile()&&!test){r42Back();return;}
  if(act==='r4WizardNext'&&!er110WizardValidate(x,i)){status('Lengkapkan medan wajib dalam seksyen ini.','error');return;}
  if(act==='r4WizardLast'&&!er108ContentReady(x)){status('Lengkapkan rancangan dahulu.','error');return;}
  er110WizardGo(act==='r4WizardPrev'?i-1:act==='r4WizardNext'?i+1:er110WizardSteps(x).length-1);status('');return;
 }
 if(act==='r4PraSmart'){run(er110PraSmart);return;}
 if(act==='r4PiView'){run(er110PiView);return;}
 if(act==='bankSub'){if(!['academic','pra','remedial','transisi'].includes(a))return;er109BankTab=a;renderBank();if(a==='pra')run(er109BankLoad);if(a==='transisi')run(er121BankLoad);return;}
 if(act==='transBankLoad'){run(er121BankLoad);return;}
 if(act==='transBankTab'){if(['edit','history'].includes(a)){if($('er122BankName'))er122BankName=$('er122BankName').value.trim();if($('er122Schedule'))er122ScheduleId=$('er122Schedule').value;er122BankTab=a;renderBank();}return;}
 if(act==='transBankCommit'){run(er122BankCommit,true);return;}
 if(act==='transBankActivate'){run(er125BankActivate,true);return;}
 if(act==='transBankPreviewSchedule'){run(er125BankPreview);return;}
 if(act==='transBankArchive'){run(er122BankArchive);return;}
 if(act==='transBankImport'){run(er121BankImport);return;}
 if(act==='transBankHistory'){run(er122BankRecall);return;}
 if(act==='transBankPublished'){run(()=>er122BankRecall(a));return;}
 if(act==='transBankLatest'){run(()=>er121BankLoad(false));return;}
 if(act==='transBankExport'){try{er121BankExport();}catch(err){status(err.message,'error');}return;}
 if(act==='transBankEdit'){er121BankEditor(Number(a));return;}
 if(act==='transBankSave'){try{await er121BankSaveEdit(Number(a));}catch(e){status(e.message,'error');}return;}
 if(act==='praBankLoad'){run(er109BankLoad);return;}
 if(act==='p05PraPreview'){run(erP05PraPreview);return;}
 if(act==='p05PraExport'){run(async()=>{const r=await api('erphBank',{praBank:true,praAction:'EXPORT',version:a});erP05BankDownload(r,'SeMAKMUR_Pra_Bank_'+year+'_'+a+'.json');status('Eksport versi '+a+' tersedia.','info');});return;}
 if(act==='praBankImport'||act==='praBankMerge'){run(()=>er109BankImport(act==='praBankMerge'));return;}
 if(act==='praBankActivate'){run(()=>er109BankActivate(a));return;}
 if(act==='praBankApply'){er109ApplyPra(Number(a));return;}
 if(act==='praBankTheme'){er109ApplyPraTheme();return;}
 if(act==='piSettings'){run(er109PiLoad);return;}
 if(act==='piRoster'){run(er109PiRoster);return;}
 if(act==='piSave'){run(er109PiSave);return;}
 if(act==='piActivate'){run(er109PiActivate);return;}
 if(act==='dirWeek'){if(!busy&&week!==a){$('week').value=a;changeWeek(a);}return;}
 if(act==='dirDay'){if(!busy){if(pdfCache.has(pdfKey(a))||preview91Cache.has(pdfKey(a))){dirDay=a;renderDirectory();}else run(()=>selectDaily(a));}return;}
 if(act==='topicPick'){if(busy||!lesson?.editable)return;const chosen=[...lesson.bank,lesson.record?.bank].filter(Boolean).find(x=>x.id+'~'+x.revision===a);if(!chosen)return;if(lesson.selected?.id===chosen.id&&lesson.selected?.revision===chosen.revision){$('topic').open=false;return;}lesson.selected=chosen||null;lesson.content=chosen?{...chosen.variants[0]}:{};lesson.reflection={};renderLesson();return;}
 if(act==='newTest'){testDraft=null;if(busy)return;if(!await r43Confirm('Mulakan run ujian baharu? Rekod run lama kekal tetapi tidak dipaparkan dalam run baharu.'))return;test={...test,runId:crypto.randomUUID()};changeContext();return;}
 if(act==='applySimulation'){er126ApplySimulation();return;}
 if(act==='exitTest'){testDraft=null;test=null;year='';week='';changeContext();return;}
 if(act==='attendanceAll'||act==='attendanceNone'){if(busy)return;for(const el of document.querySelectorAll('[data-att-id]'))if(!el.disabled)el.value=act==='attendanceAll'?'present':'absent';attendanceCounts();return;}
 if(act==='removePupil'){if(!canEditReflection())return;const i=Number(a),v=refState(i);v[b]=v[b].filter(id=>id!==decodeURIComponent(c));v.confirm=false;$('refpanel-'+i).innerHTML=refPanel(i);return;}if(act==='rebaseRoster'){if(await r43Confirm('Pinda snapshot murid menggunakan Master Murid rasmi terkini? Senarai asal disimpan dalam audit dan refleksi perlu dipilih semula.'))run(()=>save('rebaseRoster'));return;}if(act==='addSp'){const div=$('spEditor');if(div.children.length<12)div.insertAdjacentHTML('beforeend',spEditor({},div.children.length));return;}if(act==='addVariant'){const div=$('vEditor');if(div.children.length<3)div.insertAdjacentHTML('beforeend',variantEditor({},div.children.length));return;}if(act==='removeRow'){el.closest('.reflect').remove();return;}if(act==='back'){if(await fillMayLeave()){lesson=null;render();}return;}if(act==='bankAdd'){bankEditor();return;}if(act==='bankEdit'){bankEditor(bankRows[Number(a)]);return;}if(act==='bankImport'){erP05ImportDialog(a);return;}
 if(act==='p05BankOne'||act==='p05BankBulk'){const rows=act==='p05BankOne'?[bankRows[Number(b)]].filter(Boolean):bankRows.filter(r=>erP05Selected.has(r.id));run(()=>erP05BankManage(a,rows));return;}
 if(act==='p05BankExport'){if(erP05BankAllowed()&&bankRows.length)erP05BankDownload(bankRows,'SeMAKMUR_Bank_RPH_'+bank91Selection?.subjectId+'_T'+bank91Selection?.classYear+'.json');return;}
 if(act==='p05ImportCommit'){run(erP05ImportCommit);return;}
 run(async()=>{
  if(act==='attendanceLoad')await attendanceLoad();else if(act==='attendanceSave')await attendanceSave('override');else if(act==='attendanceOfficial')await attendanceSave('official');else if(act==='lesson'||act==='reflect')await openLesson(a,act==='reflect');else if(act==='editPlan'){await openLesson(a,false,true);if(lesson?.lesson?.key===a&&!lesson.reflectionOnly&&r42Mobile()&&!test)er110WizardGo(1);}else if(act==='refreshRoster')await openLesson(a,lesson?.reflectionOnly===true,true,true);else if(act==='record')await openRecord(a);else if(act==='save')await save(a);
  else if(act==='p05R3Topics'){
   const x=lesson,b=x?.lesson;if(!x?.record||!x.editable||x.reflectionOnly||test||b.pra||b.special)throw Error('Tajuk tidak boleh ditukar.');
   const identity=JSON.stringify([uid,epoch,year,week]);const r=await api('erphLesson',{key:b.key,date:b.date,purpose:'planning',bankTopics:true,expectedRevision:x.record.revision,topicHistory:'defer'});
   if(!valid()||lesson!==x||identity!==JSON.stringify([uid,epoch,year,week])||r?.build!=='P05-R3'||r.lessonKey!==b.key||r.revision!==x.record.revision||!Array.isArray(r.bank)||r.bank.some(v=>v.active!==true||!p07BankOK(v,b,x.model)))throw Error('Bank atau sesi belum disahkan. Kandungan tersimpan dikekalkan.');
   x.bank=r.bank;x.p05R3TopicsLoaded=true;const host=$('p05R3SavedTopic');if(host)host.outerHTML=topicDropdown(x,x.selected,false);else throw Error('Paparan berubah. Buka semula RPH.');
  }
  else if(act==='topicProgress'){const x=lesson,b=x.lesson;const r=await api('erphLesson',{key:b.key,date:b.date,purpose:'planning',...(!test?{topicHistory:'only'}:{})});if(lesson!==x||(Number.isInteger(r.revision)?r.revision:r.record?.revision||0)!==(x.record?.revision||0))throw Error('Rekod berubah. Muat semula sebelum menyemak sejarah.');x.topicProgress=r.topicProgress;const el=$('p05R3SavedTopic')||$('topic')?.closest('.field');if(el)el.outerHTML=topicDropdown(x,x.selected,false);}
  else if(act==='history'){const x=lesson.lesson,rs=await api('erphHistory',{date:x.date,key:x.key});dialog('<h2>Sejarah kelas / subjek</h2>'+(!rs.length?'<p>Tiada sejarah rasmi dalam modul ini.</p>':rs.map(r=>'<div class="sp"><b>'+esc(fmtDate(r.lesson.date)+' · '+r.topic)+'</b><p>'+esc(r.lesson.teacherNames.join(' / '))+'</p>'+r.sp.map(s=>{const v=r.reflection?.[s.code];return '<p>'+esc(s.code+' '+s.text)+'</p>'+(v?'<p>Mencapai '+v.achieved.length+' · Bimbingan '+v.guided.length+' · Belum mencapai '+v.notAchieved.length+'</p><p class="muted">'+esc(r.roster.filter(p=>v.notAchieved.includes(p.id)||v.noPdpc.includes(p.id)||v.absent.includes(p.id)).map(p=>p.name).join(', '))+'</p>':'');}).join('')+'</div>').join('')));}
  else if(act==='review'){const r=await writeWithRetry('erphReview',{action:a,id:b,expectedRevision:Number(c),comment:$('reviewComment').value});$('dialog').close();if(applySaved(r))render();else{cache.clear();await loadWeek(true);}status(r.archiveError?'Disahkan; arkib belum berjaya: '+r.archiveError:'Semakan disimpan.','info');}
  else if(act==='archive'){await api('erphArchive',{id:a});if($('dialog').open)$('dialog').close();cache.clear();cacheVersion++;inflight.clear();clearPdf();lesson=null;await loadWeek(true);status('Arkib tersedia.','info');}
  else if(act==='dirPdf'){await selectDaily(dirDay,true);}
  else if(act==='pdf'||act==='reviewPdf'){if(act==='reviewPdf'&&(!reviewFilter||!reviewDay))throw Error('Pilih guru dan hari dahulu.');const cached=act==='pdf'&&dirDay?pdfCache.get(pdfKey(dirDay)):null;if(cached){const link=document.createElement('a');link.href=cached.url;link.download=cached.name;link.click();return;}const r=await api('erphPdf',{weekId:week,...(act==='reviewPdf'?{staffId:reviewFilter,date:reviewDay}:{date:dirDay})});const bytes=Uint8Array.from(atob(r.pdf),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),link=document.createElement('a');link.href=url;link.download=r.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  else if(act==='reliefLoad'){await loadRelief(true);}
  else if(act==='reliefHistory'){await loadRelief(true,true);}
  else if(act==='reliefNote'){const row=reliefCache.get(weekKey('own'))?.value?.find(x=>x.reliefId===a);if(!row?.canNote)throw Error('Agihan tidak sah.');const note=$('reliefNote-'+a)?.value.trim();if(!note)throw Error('Isi catatan dahulu.');const r=await writeWithRetry('erphSave',{action:'reliefNote',reliefId:a,date:row.date,note,expectedRevision:row.noteRevision});if(!r?.success)throw Error('Simpanan belum disahkan.');row.note=r.note;row.noteRevision=r.revision;showRelief(reliefCache.get(weekKey('own')).value);status('Catatan relief disimpan.','info');}
  else if(act==='bankLoad'||act==='bankLoadAll'||act==='bankRefresh'){await load91Bank(true,act==='bankRefresh');}
  else if(act==='bankSave'){const r=bankRows[Number(a)],entry={...(r?{id:r.id,expectedRevision:r.revision}:{}),subjectId:$('beSubject').value,classYear:Number($('beYear').value),model:$('beModel').value,topic:$('beTopic').value,...Object.fromEntries(['theme','unit','title','subtopic'].map(k=>[k,$('beMeta-'+k)?.value||''])),source:$('beSource').value,textbookRef:$('beTextbook').value,sequence:$('beSequence').value?Number($('beSequence').value):null,rptWeeks:$('beRpt').value.trim()?$('beRpt').value.split(',').map(v=>Number(v.trim())):[],sk:$('beSk').value,sp:readBankSP(),variants:readBankVariants(),active:$('beActive').checked};const result=await api('erphBankSave',{entries:[entry]});erP05InvalidateBank([entry,r]);er110BankSaved(entry,result);$('dialog').close();status('Entri bank disimpan.','info');}
  else if(act==='configLoad'){await p04Settings();}
  else if(act==='configSave'){config.config=await api('erphConfigSave',{expectedRevision:config.config.revision,folderId:$('folder').value});renderSettings();status('Laluan e-Fail disimpan.','info');}
 });
});

// Revalidate stale cache on foreground; never interrupt an active RPH form.
document.addEventListener('visibilitychange',()=>{
 if(document.hidden||!valid())return;
 r6Expire(); // do not renew grants due to foreground event
 if(!busy&&lesson?.p07State==='HOLD')p07RenderStatus(lesson);
 if(!busy&&!lesson&&week&&data&&['summary','fill','review'].includes(tab)){updateTimings(data);r42PassiveRender();const day=effectiveClock().date,prior=data.clock?.date;if(prior&&day&&prior!==day){const k=uid+'|'+week+'|'+day;if(r42DayRefresh!==k){r42DayRefresh=k;fetchWeek(readScope(),week,weekKey()).catch(()=>{});}}}
});
// Refresh real-clock status while viewing the test summary; never interrupt editing.
if(typeof setInterval==='function'){
 setInterval(r6Sweep,1000);
 setInterval(()=>{if(document.hidden||!valid()||busy||lesson||!week||test&&test.clockMode==='manual')return;if(['summary','review','fill'].includes(tab)&&data){updateTimings(data);r42PassiveRender();}},60000);
 // Advance only at an actual boundary; do not poll or redraw an active form every minute.
 setInterval(()=>{if(document.hidden||!valid()||busy||p07Pending(lesson)||!lesson?.editable||!clockAnchor||test&&test.clockMode!=='real')return;const t=lesson.timing;if(!t)return;
  const now=clockAnchor.server+(Date.now()-clockAnchor.local),due=v=>typeof v==='string'&&Date.parse(v.replace(' ','T')+':00+08:00')<=now;
  if(er108Mode(lesson)){const was=t.canComplete;t.canReflect=due(t.reflect);t.canComplete=due(t.end);if(was!==t.canComplete)er108RefreshMode(lesson);return;}if(!t.canReflect&&due(t.reflect)||!t.canComplete&&due(t.end))run(()=>openLesson(lesson.lesson.key,lesson.reflectionOnly===true,true));
 },15000);
}

// BB0108: new fields are enabled only by server capability; no client persistence.
function er108PolicyNeeded(b){const p=er110PolicyFresh(er107Policies.get(data))?er108WeekPolicy(b):null;return !p||p.state!=='NO_MATCH';}
function er108PdpcAvailable(x){return !x?.r25Plan&&!x?.record?.pi?.parts?.length&&!!x?.editable&&(typeof x.pdpcAvailable==='boolean'?x.pdpcAvailable:typeof er107Policies.get(data)?.pdpcAvailable==='boolean'?er107Policies.get(data).pdpcAvailable:boot?.pdpcAvailable===true);}
function er108Cause(x){if(!x)return '';return er108AutoReason(x.lesson,x.policy?.state?x.policy:er108WeekPolicy(x.lesson));}
function er108Mode(x){if(!er108PdpcAvailable(x))return '';if(er108Cause(x))return 'auto';return x.pdpcMode==='manual'?'manual':'';}
function er108ContentReady(x){
 if(!x?.lesson||!x.selected&&!x.lesson.pra)return false;
 if(x.lesson.pra){return !!$('praTheme')?.value.trim()&&!!$('praSubtheme')?.value.trim()&&x.lesson.pra.blocks.every((b,i)=>!b.editable||['standard','objective','activities','competency','materials'].every(k=>!!$('pra-'+i+'-'+k)?.value.trim()));}
 return Object.keys(fields).every(k=>!!($('content-'+k)?.value??x.content?.[k]??'').trim());
}
function er108FinalButton(x){return button('Hantar PdPc tidak dilaksanakan','save:notConducted','primary');}
function er108PdpcHtml(x){
 if(x?.record?.pdpc?.state==='NOT_CONDUCTED'&&!x.editable)return '<div class="panel info">'+esc('PdPc tidak dilaksanakan — '+x.record.pdpc.reason+(x.record.pdpc.note?' · Catatan: '+x.record.pdpc.note:''))+'</div>';
 if(!er108PdpcAvailable(x)||(!x.timing?.canComplete&&!er108Cause(x))){
  return r42Mobile()&&!test&&x?.reflectionOnly&&x.editable&&!x.lesson.pra&&!x.pi?.done&&!(x.record?.pi?.parts?.length)?'<section class="panel fill-section" id="er108PdpcPanel"><div class="r43-edit-link"><button type="button" class="r43-text-link" data-action="editPlan:'+esc(x.lesson.key)+'">Pinda rancangan RPH <span aria-hidden="true">→</span></button></div></section>':'';
 }
 const cause=er108Cause(x),mode=er108Mode(x),end=x.timing?.canComplete===true;
 const editLink=r42Mobile()&&!test&&x.reflectionOnly&&x.editable&&!x.lesson.pra&&!x.pi?.done&&!(x.record?.pi?.parts?.length)?'<div class="r43-edit-link"><button type="button" class="r43-text-link" data-action="editPlan:'+esc(x.lesson.key)+'">Pinda rancangan RPH <span aria-hidden="true">→</span></button></div>':'';
 return '<section class="panel fill-section" id="er108PdpcPanel"><h3>Pelaksanaan PdPc</h3><label class="field">Status<select id="er108Pdpc" '+(cause?'disabled':'')+'>'+(cause?opt('auto','PdPc tidak dilaksanakan — '+cause,'auto'):opt('','PdPc dilaksanakan',mode)+opt('manual','PdPc tidak dilaksanakan',mode))+'</select></label>'+editLink+'<div id="er108ReasonBox" '+(mode?'':'hidden')+'>'+(x.pdpcReused?'<p class="muted">Catatan sesi terdahulu dicadangkan. Semak dan sahkan sesi ini.</p>':'')+'<label class="field">'+(cause?'Catatan tambahan (jika ada)':'Catatan / sebab PdPc tidak dilaksanakan')+'<textarea id="er108Reason" maxlength="500" '+(end?'':'disabled')+'>'+esc(x.pdpcNote||'')+'</textarea></label></div><label id="er108ConfirmBox" '+(mode&&end?'':'hidden')+' class="fill-confirm"><input type="checkbox" id="er108Confirm" '+(x.pdpcConfirm?'checked':'')+'> Sahkan keseluruhan sesi PdPc ini tidak dilaksanakan.</label>'+(!end?'<p class="muted">Hantar RPH dahulu. Catatan boleh dihantar selepas tamat sesi.</p>':'')+'</section>';
}
function er108ReadPdpc(){
 const mode=$('er108Pdpc')?.value;if(!mode||!$('er108Confirm')?.checked)throw Error('Pilih PdPc tidak dilaksanakan dan sahkan sebab.');
 const reason=$('er108Reason')?.value.trim()||'';if(mode==='manual'&&!reason)throw Error('Nyatakan sebab.');
 return {state:'NOT_CONDUCTED',source:mode==='auto'?'KEBERADAAN':'MANUAL',reason,confirm:true};
}
function er108ToggleActions(x){
 if(x?.lesson?.pra)for(const el of document.querySelectorAll('[data-pra-reflect]')){el.hidden=!!er108Mode(x);el.style.display=el.hidden?'none':'';}
 const box=$('p07Actions');if(x?.r4PolicyPending){if(box)box.innerHTML='<div class="info">Semakan keberadaan sedang dibuat. Pindaan RPH dikekalkan.</div>';return;}if(er107Exempt(x?.lesson)){if(box)box.innerHTML='<div class="info">Dikecualikan RPH — tiada penghantaran diperlukan.</div>';return;}if(box)box.innerHTML=(x.selected||x.lesson.pra)&&x.editable?(x.lesson.pra?er108PraActions(x):lessonSaveActions(x)):'';
 const btn=box?.querySelector?.('[data-action="save:notConducted"]');if(btn){btn.hidden=!er108ContentReady(x);btn.style.display=btn.hidden?'none':'';}
}
function er108RefreshMode(x){
 if(!x||lesson!==x||tab!=='fill')return;
 const panel=$('er108PdpcPanel');if(panel)panel.outerHTML=er108PdpcHtml(x);
 else if(er108Mode(x)&&$('reflectionPanel'))$('reflectionPanel').insertAdjacentHTML?.('beforebegin',er108PdpcHtml(x));
 const ref=$('reflectionPanel');if(ref){if(!x.lesson.pra&&!er108Mode(x)&&ref.hidden&&!x.p07State)ref.outerHTML=fillReflection(x);else ref.hidden=!!er108Mode(x);}
 er108ToggleActions(x);er110Wizard(x);
}
document.addEventListener('change',e=>{const id=e.target.id;if(!['er108Pdpc','er108Confirm','er108Reason'].includes(id))return;
 const x=lesson,mode=$('er108Pdpc')?.value||'';
 if(id==='er108Pdpc'){
  if(x){x.pdpcMode=mode;x.pdpcConfirm=false;}
  if($('er108ReasonBox'))$('er108ReasonBox').hidden=!mode;
  if($('er108ConfirmBox'))$('er108ConfirmBox').hidden=!mode||!x?.timing?.canComplete;
  if($('reflectionPanel')){if(!mode&&x&&!x.lesson.pra&&$('reflectionPanel').hidden&&!x.p07State)$('reflectionPanel').outerHTML=fillReflection(x);else $('reflectionPanel').hidden=!!mode;}
  if($('er108Confirm'))$('er108Confirm').checked=false;
  // Switching back to normal reflection after an attendance-free direct form
  // requires a fresh authorized backend read; no empty roster is assumed present.
  if(x&&!mode&&!x.lesson.pra&&x.roster?.attendance==='TIDAK_BERKENAAN')void run(()=>openLesson(x.lesson.key,false,true,true));
 }else if(x){x.pdpcNote=$('er108Reason')?.value||'';x.pdpcConfirm=$('er108Confirm')?.checked===true;}
 if(x){er108ToggleActions(x);er110Wizard(x);}
});
document.addEventListener('input',e=>{if(!lesson)return;if(e.target.id==='er108Reason')lesson.pdpcNote=e.target.value;if(e.target.id?.startsWith('content-')||e.target.id?.startsWith('pra')){const b=$('p07Actions')?.querySelector?.('[data-action="save:notConducted"]');if(b){b.hidden=!er108ContentReady(lesson);b.style.display=b.hidden?'none':'';}}});
async function er108SaveNoPdpc(x){
 if(!er108PdpcAvailable(x)||!x.timing?.canComplete||!er108ContentReady(x)||!er108Mode(x))throw Error('Lengkapkan rancangan dan catatan dahulu.');
 const payload={date:x.lesson.date,key:x.lesson.key,expectedRevision:x.record?.revision||0,action:'complete',bankId:x.selected.id,bankRevision:x.selected.revision,content:readContent(),pdpc:er108ReadPdpc()};
 const r=await writeWithRetry('erphSave',payload);
 if(r?.status!=='complete'||r.pdpc?.state!=='NOT_CONDUCTED')throw Error('Simpanan belum disahkan. Muat semula rekod.');
 er109RememberNote(r);clearForms();lesson=null;pick.key='';tab='summary';summaryDay=x.lesson.date;if(applySaved(r))render();else{cache.clear();await loadWeek(true);}status('RPH lengkap — PdPc tidak dilaksanakan.','info');
}
const er108PraFields={standard:'Standard pembelajaran',objective:'Objektif',activities:'Aktiviti guru / murid',competency:'Kompetensi',materials:'Bahan / alatan',impact:'Impak sebenar',remarks:'Catatan pencapaian'};
function er108PraActions(x){
 if(!x?.editable||!x.timing?.canSubmit)return '';
 if(er108Mode(x)&&x.timing.canComplete)return '<div class="sticky-actions actions">'+er108FinalButton(x)+'</div>';
 return '<div class="sticky-actions actions">'+button('Simpan draf','save:draft')+button(r42Mobile()&&!test?r43SubmitLabel(x):'Hantar RPH','save:submit')+(x.timing.canComplete&&!er108Mode(x)?button('Hantar RPH lengkap','save:complete','primary'):'')+'</div>';
}
function er108RenderPra(x){
 const r=x.record,p=x.praDraft||r?.praContent||{},t=x.timing,disabled=!x.editable?'disabled':'';
 const field=(id,label,val,dis=disabled)=>'<label class="field"'+(/-(?:impact|remarks)$/.test(id)?' data-pra-reflect':x.reflectionOnly&&id!=='praDaily'?' data-r4-plan':'')+'>'+esc(label)+'<textarea id="'+id+'" maxlength="2500" '+dis+'>'+esc(val||'')+'</textarea></label>';
 let html='<div class="fill-workspace">'+fillBasic(x)+'<section class="panel fill-section" id="r4PraBasic"><h2>RPH Harian Prasekolah</h2>'+er109PraChooser(x)+'<div class="form-grid">'+field('praTheme','Tema',p.theme)+field('praSubtheme','Subtema',p.subtheme)+'</div></section>';
 for(const [i,b] of x.lesson.pra.blocks.entries()){
  html+='<section class="panel fill-section" data-pra-index="'+i+'"><h3>'+esc(b.start+' – '+b.end+' · '+b.label)+'</h3>';
  if(!b.editable)html+='<p class="muted">'+(b.code==='REHAT'?'Rehat':'Tanggungjawab guru Pendidikan Islam')+'</p>';
  else{html+=er109PraBlockChooser(x,i)+'<div class="form-grid">'+Object.entries(er108PraFields).map(([k,n])=>field('pra-'+i+'-'+k,n,p.blocks?.[i]?.[k],!t.canComplete&&['impact','remarks'].includes(k)||x.reflectionOnly&&!['impact','remarks'].includes(k)?'disabled':disabled)).join('')+'</div>';}
  html+='</section>';
 }
 html+=er108PdpcHtml(x)+'<section class="panel fill-section" id="reflectionPanel" '+(er108Mode(x)?'hidden':'')+'>'+field('praDaily','Refleksi harian',p.dailyReflection,t.canComplete?disabled:'disabled')+'</section>';
 html+='<div id="p07Actions">'+er108PraActions(x)+'</div>';
 $('view').innerHTML=html+'</div>';er108ToggleActions(x);er110Wizard(x);
}
async function er108SavePra(action){
 const x=lesson;if(!x.editable||!x.timing.canSubmit||!['draft','submit','complete','notConducted'].includes(action))throw Error('Tindakan Pra tidak tersedia.');
 if(action==='complete'&&er108Mode(x))throw Error('Gunakan Hantar PdPc tidak dilaksanakan.');if(action==='notConducted'&&(!er108Mode(x)||!er108ContentReady(x)))throw Error('Lengkapkan rancangan dan catatan.');
 const complete=['complete','notConducted'].includes(action);if(complete&&!x.timing.canComplete)throw Error('Tunggu sehingga tamat sesi.');
 const p=er110PraDraft(x);
 const payload={date:x.lesson.date,key:x.lesson.key,expectedRevision:x.record?.revision||0,action:complete?'complete':action,bankId:x.selected.id,bankRevision:x.selected.revision,pra:p,...(action==='complete'&&x.roster?.attendance==='DISAHKAN'?{expectedAttendanceVersion:x.roster.attendanceVersion,expectedAttendanceKey:x.roster.attendanceKey}:{}),...(action==='notConducted'?{pdpc:er108ReadPdpc()}:{})};
 const r=await writeWithRetry('erphSave',payload);if(!r?.praContent||complete&&r.status!=='complete'||action==='notConducted'&&r.pdpc?.state!=='NOT_CONDUCTED')throw Error('Simpanan Pra belum disahkan.');
 er109RememberNote(r);lesson=null;pick.key='';tab='summary';summaryDay=x.lesson.date;if(applySaved(r))render();else{cache.clear();await loadWeek(true);}status('Rekod Pra disimpan.','info');
}
function er108PraRecord(r,line){const p=r.praContent;return line('Tema',p.theme)+line('Subtema',p.subtheme)+p.blocks.map(b=>line(b.start+' – '+b.end+' · '+b.label,b.editable?Object.entries(er108PraFields).map(([k,n])=>n+': '+(b[k]||'')).join('\n'):'Slot berasingan / Rehat')).join('');}
function er108OpenPraRecord(x){const r=x.record,id=r.id,line=(n,v)=>'<p><b>'+esc(n)+'</b></p><p style="white-space:pre-wrap">'+esc(v)+'</p>';dialog('<h2>'+esc(r.lesson.subjectName)+'</h2>'+tag(r.status)+er108PraRecord(r,line)+line('Refleksi',r.pdpc?.state==='NOT_CONDUCTED'?'PdPc tidak dilaksanakan — '+r.pdpc.reason+(r.pdpc.note?' · Catatan: '+r.pdpc.note:''):r.praContent.dailyReflection)+(r.review?line('Semakan',r.review.comment):'')+(x.canReview&&['submitted','complete'].includes(r.status)?'<label class="field">Ulasan<textarea id="reviewComment"></textarea></label><div class="actions">'+button('Ulas','review:comment:'+id+':'+r.revision)+button('Pulangkan','review:return:'+id+':'+r.revision)+(r.status==='complete'?button('Sahkan','review:approve:'+id+':'+r.revision,'primary'):'')+'</div>':''));}

document.addEventListener('change',async e=>{if(e.target.id!=='er108PIGroup'||!lesson)return;const x=lesson,g=e.target.value;if(g===x.pi?.selected)return;if(!await r43Confirm('Tukar kumpulan refleksi? Pindaan belum disimpan akan dibuang.')){e.target.value=x.pi.selected;return;}run(()=>openLesson(x.lesson.key,true,false,true,g));});

// BB0108 R3 — own record transaction receipt. Never resend an uncertain write.
// All proof reads are exact own record IDs under the existing RC9 Rules.
const er109Pending=new Map(),er109Notes=new Map();
function er109Proof(r,p,owner,staff,y,w){
 return !!r&&r.id===p.key&&r.scope==='official'&&r.year===y&&r.weekId===w&&r.lesson?.key===p.key&&r.lesson?.date===p.date&&r.lesson?.teachers?.includes(staff)&&r.revision===p.expectedRevision+1&&r.saveReceipt?.token===p.saveToken&&r.saveReceipt.uid===owner&&r.saveReceipt.action===p.action;
}
async function er109ReceiptRead(p,ctx,backend=false){
 if(!valid()||ctx.gen!==epoch||ctx.owner!==uid||ctx.y!==year||ctx.w!==week)return null;
 const validProof=r=>ctx.gen===epoch&&valid()&&er109Proof(r,p,ctx.owner,ctx.staff,ctx.y,ctx.w)?r:null;
 if(backend){try{return validProof((await api('erphLesson',{id:p.key})).record);}catch(e){return null;}}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
 try{const token=await read90Token(ctx.gen),r=await read90Get(token,'semakmur_erph_records',p.key,controller.signal,true);return validProof(r);}catch(e){return null;}finally{clearTimeout(timer);}
}
function er28BankRejected(msg){return /^e-RPH:\s*(?:Bank RPH berubah; pilih semula\.|Bank RPH tidak sah atau berubah\. Pilih semula\.)$/i.test(msg);}
function er28RejectBank(p,ctx){
 if(!valid()||ctx.gen!==epoch||ctx.owner!==uid||ctx.y!==year||ctx.w!==week)return;
 // Clear only e-RPH bank/form caches. Keep the open form and typed contents.
 if(typeof read90Bank!=='undefined')read90Bank.clear();
 if(typeof bank91AdminCache!=='undefined')bank91AdminCache.clear();
 if(typeof clearForms==='function')clearForms();
 if(typeof lesson!=='undefined'&&lesson?.lesson?.key===p.key)lesson.r28BankRejected=true;
 console.info('[ERPH-PERF-R28]',JSON.stringify({op:'save-rejected',reason:'BANK_CONFLICT',retry:false}));
}
async function er109SaveConfirmed(payload){
 const ctx={gen:epoch,owner:uid,staff:boot.context.viewer.id,y:year,w:week},k=ctx.y+'|'+payload.key+'|'+payload.expectedRevision;
 if(typeof lesson!=='undefined'&&lesson?.lesson?.key===payload.key&&lesson.r28BankRejected)throw Error('Bank RPH perlu dibaca semula. Buka semula sesi dan pilih bank terkini.');
 let old=er109Pending.get(k);
 if(old){
  const found=await er109ReceiptRead(old,ctx)||await er109ReceiptRead(old,ctx,true);
  if(found){er109Pending.delete(k);const {saveToken,...previous}=old;if(JSON.stringify(previous)!==JSON.stringify(payload))throw Error('Simpanan terdahulu telah disahkan tetapi pindaan baharu belum disimpan. Salin pindaan sebelum memuat semula rekod.');return found;}
  throw Error('Status transaksi terdahulu belum pasti. Tiada penghantaran semula dibuat. Semak rekod rasmi atau hubungi pentadbir.');
 }
 const p={...payload,saveToken:crypto.randomUUID()};er109Pending.set(k,p);
 let finished=false,timer=null;
 const pause=ms=>new Promise(resolve=>timer=setTimeout(resolve,ms));
 const request=(async()=>{
  for(let i=0;i<1;i++){
   if(finished||!valid()||ctx.gen!==epoch)throw Error('Sesi berubah atau transaksi sudah disahkan.');
   try{const r=await api('erphSave',p);if(!er109Proof(r,p,ctx.owner,ctx.staff,ctx.y,ctx.w))throw Error('Respons simpanan belum mengesahkan transaksi.');return r;}
   catch(e){if(finished)throw e;const msg=String(e?.message||e);
    // Definitive pre-write busy: never re-authenticate and queue the same operation again.
    if(/^(?:(?:e-RPH:\s*)?ERPH(?:99)?_SIBUK_BELUM_SIMPAN|BB0105_BUDGET_(?:BUSY|CONFLICT)_BELUM_PROSES)(?::|\s|$)/.test(msg)){er109Pending.delete(k);console.info('[ERPH-V4]',JSON.stringify({op:'save-rejected',reason:/BB0105_BUDGET/.test(msg)?'API_BUDGET_HOLD':'SCRIPT_LOCK_HOLD',retry:false}));throw e;}
    if(er28BankRejected(msg)){er109Pending.delete(k);er28RejectBank(p,ctx);throw e;}
    if(/^e-RPH:\s/i.test(msg)&&!/respons|rangkaian|network|timeout|commit|belum pasti/i.test(msg)){er109Pending.delete(k);throw e;}
    const direct=await er109ReceiptRead(p,ctx);if(direct)return direct;if(finished)throw e;const r=await er109ReceiptRead(p,ctx,true);if(r)return r;throw Error('Status simpanan belum pasti. Borang dikekalkan. Semak rekod rasmi sebelum menghantar semula.');
   }
  }
 })();
 const proof=(async()=>{await pause(15000);for(let i=0;i<3&&!finished&&valid()&&ctx.gen===epoch;i++){
  const r=await er109ReceiptRead(p,ctx);if(finished)return new Promise(()=>{});if(r){console.info('[ERPH-PERF-R3]',JSON.stringify({op:'save-recovery',result:'COMMITTED_RECEIPT'}));return r;}
  if(i<2&&!finished)await pause(5000);
 }if(!finished&&valid()&&ctx.gen===epoch)console.info('[ERPH-PERF-R27]',JSON.stringify({op:'save-recovery',result:'WAITING_OFFICIAL_RESPONSE_NO_SPECULATIVE_API'}));return new Promise(()=>{});})();
 try{const r=await Promise.race([request,proof]);er109Pending.delete(k);return r;}finally{finished=true;clearTimeout(timer);}
}
function er109RememberNote(r){
 const p=r?.pdpc;if(p?.source==='KEBERADAAN'&&p.sourceKey&&p.confirmedBy===boot?.context?.viewer?.id&&p.note&&['complete','approved'].includes(r.status))er109Notes.set(p.sourceKey,{note:p.note,owner:uid});
}
async function er109SuggestNote(x){
 const p=x.policy?.sourceKey?x.policy:er108WeekPolicy(x.lesson);if(!p?.sourceKey)return;
 let n=er109Notes.get(p.sourceKey);
 if(!n&&scopeData==='own'&&data?.viewScope==='own'){
  const last=(data.records||[]).filter(r=>r.id!==x.lesson.key&&r.lesson?.date===x.lesson.date&&r.lesson.teachers?.includes(boot.context.viewer.id)&&r.pdpcState==='NOT_CONDUCTED'&&['complete','approved'].includes(r.status)).sort((a,b)=>b.lesson.start.localeCompare(a.lesson.start))[0];
  if(last){const v=await read105OwnRecord(last.id);if(v?.record)er109RememberNote(v.record);n=er109Notes.get(p.sourceKey);}
 }
 if(n?.owner===uid&&valid()&&lesson===x&&!x.pdpcNote&&!x.pdpcConfirm){x.pdpcNote=n.note;x.pdpcReused=true;x.pdpcConfirm=false;}
}

// Bank: academic interface remains exactly the original; Pra imports separate versions.
let er109BankTab='academic',er109BankState=null,er109PiState=null,er109PiRosterData=null;
function er109BankTabs(){return '<nav class="er121-bank-tabs" role="tablist" aria-label="Kategori Bank RPH" data-fi-layout-tabs>'+[['academic','Akademik'],['transisi','Transisi'],['pra','Prasekolah'],['remedial','Pemulihan']].map(([k,n])=>'<button type="button" role="tab" aria-selected="'+(er109BankTab===k)+'" class="'+(er109BankTab===k?'active':'')+'" data-action="bankSub:'+k+'">'+n+'</button>').join('')+'</nav>';}
function renderBank(){
 if(er109BankTab==='transisi'){render121Bank();return;}
 if(er109BankTab==='academic'){renderAcademicBank();$('view').insertAdjacentHTML('afterbegin',er109BankTabs());return;}
 let h=er109BankTabs()+'<section class="p05-bank-workspace"><div class="p05-bank-menubar"><h2>Bank RPH '+(er109BankTab==='pra'?'Prasekolah':'Pemulihan')+'</h2>'+(er109BankTab==='pra'?button('Muat semula','praBankLoad'):'')+'</div>';
 if(er109BankTab==='remedial'){h+='<div class="empty">Bank Pemulihan belum mempunyai skema atau penyimpanan rasmi dalam baseline. Tiada rekod akademik dipindahkan.</div></section>';$('view').innerHTML=h;return;}
 const d=er109BankState;
 h+='<div class="p05-bank-status"><div><small>Versi aktif</small><strong>'+esc(d?.active||'Belum diaktifkan')+'</strong></div><div><small>Draf terkini</small><strong>'+esc(d?.draft||'Tiada')+'</strong></div><div><small>Sejarah versi</small><strong>'+String(d?.versions?.length||0)+'</strong></div></div>';
 h+='<div class="p05-bank-toolbar" data-fi-layout-filter><div class="p05-bank-fields"><label>Muat naik JSON<input id="praBankFile" type="file" accept=".json,application/json"></label></div><div class="p05-bank-actions">'+button('Muat Baharu','praBankImport','primary')+(d?.draft||d?.active?button('Kemas Kini','praBankMerge'):'')+'</div></div><div id="p05PraPreview"></div>';
 if(d){h+='<div class="p05-bank-submenu"><strong>Sejarah &amp; Panggil Semula</strong></div>'+d.versions.slice().reverse().map(v=>'<details class="sp"><summary>'+esc(v.id+' · '+v.days.length+' hari'+(d.active===v.id?' · Aktif':''))+'</summary><div class="p05-bank-actions">'+(d.active!==v.id?button('Aktifkan versi','praBankActivate:'+v.id,'primary'):'')+button('Eksport JSON','p05PraExport:'+v.id)+'</div><div class="table"><table><thead><tr><th>Minggu / Hari</th><th>Tema</th><th>Subtema</th><th>Aktiviti</th></tr></thead><tbody>'+v.days.map(p=>'<tr><td>'+esc(p.week+' / '+['','Isnin','Selasa','Rabu','Khamis','Jumaat'][p.day])+'</td><td>'+esc(p.theme)+'</td><td>'+esc(p.subtheme)+'</td><td>'+esc(p.blocks)+'</td></tr>').join('')+'</tbody></table></div></details>').join('');}
 else h+='<p class="muted">Muatkan versi bank rasmi.</p>';
 $('view').innerHTML=h+'</section>';
}
async function erP05PraPreview(){
 const f=$('praBankFile')?.files?.[0];if(!f||f.size>1000000)throw Error('Pilih JSON bank Pra (maksimum 1 MB).');
 const source=JSON.parse(await f.text()),r=await api('erphBank',{praBank:true,praAction:'PREVIEW',source});
 $('p05PraPreview').innerHTML='<div class="p05-bank-status"><div><small>Fail</small><strong>'+esc(f.name)+'</strong></div><div><small>Hari sah</small><strong>'+r.days.length+'</strong></div></div><div class="table p05-import-preview"><table><thead><tr><th>Minggu / Hari</th><th>Tema</th><th>Subtema</th><th>Blok</th></tr></thead><tbody>'+r.days.map(x=>'<tr><td>'+x.week+' / '+x.day+'</td><td>'+esc(x.theme)+'</td><td>'+esc(x.subtheme)+'</td><td>'+x.blocks+'</td></tr>').join('')+'</tbody></table></div>';
}
async function er109BankLoad(){er109BankState=await api('erphBank',{praBank:true});if(tab==='bank'&&er109BankTab==='pra')renderBank();}
async function er109BankImport(merge=false){
 if(!er109BankState)throw Error('Muatkan bank rasmi terlebih dahulu.');
 const f=$('praBankFile')?.files?.[0];if(!f||f.size>1000000)throw Error('Pilih fail JSON bank Pra (maksimum 1 MB).');
 const source=JSON.parse(await f.text());if(!Array.isArray(source.dailyPlans))throw Error('Format bank Pra tidak sah.');
 const base=er109BankState.draft||er109BankState.active;if(merge&&!base)throw Error('Tiada versi asas untuk digabung.');
 er109BankState=await api('erphBankSave',{praBank:true,praAction:merge?'MERGE':'IMPORT',...(merge?{baseVersion:base}:{}),expectedRevision:er109BankState.revision,source});renderBank();status('Muat naik berjaya — draf Bank Pra disimpan. Pengaktifan kekal berasingan.','info');
}
async function er109BankActivate(id){
 if(!er109BankState?.versions.some(v=>v.id===id)||!await r43Confirm('Aktifkan versi '+id+' sebagai pilihan rancangan guru? Rekod RPH sedia ada kekal.'))return;
 er109BankState=await api('erphBankSave',{praBank:true,praAction:'ACTIVATE',expectedRevision:er109BankState.revision,version:id});renderBank();status('Versi bank Pra aktif.','info');
}
function er109PraChooser(x){return er110PraChooseHtml(x);}
function er109PraBlockChooser(x,i){return er110PraBlockHtml(x,i);}
function er109ApplyPraTheme(){return run(er110PraSmart);}
function er109ApplyPra(i){return er110PraApply(i);}
// PI configuration uses the exact existing operations manager route, not new client writes.
function renderSettings(){if(boot?.context?.admin&&!test)renderAcademicSettings();else $('view').innerHTML='';if(!test)$('view').insertAdjacentHTML('beforeend','<div class="panel"><h2>Co-teaching PI · Pembahagian murid</h2>'+button('Lihat agihan aktif','r4PiView')+(er110PiManagerUI()?button('Tetapan kumpulan PI','piSettings','primary'):'')+'</div>');}
function er109PiDialog(){
 const d=er109PiState;if(!d)return;
 dialog('<h2>Co-teaching PI</h2><p>Agihan kumpulan disimpan dalam draf jadual operasi dan diaktifkan pada Ahad.</p><label class="field">Kelas<select id="piCfgClass">'+d.classes.map(x=>opt(x.id,x.name,er109PiRosterData?.classId||'')).join('')+'</select></label>'+button('Muat roster PI','piRoster')+'<div id="piCfgBody"></div><div id="piCfgVersions">'+d.versions.map(v=>'<p>'+esc(v.effective+' · v'+v.revision)+'</p>').join('')+'</div><label class="field">Tarikh kuat kuasa<input type="date" id="piCfgEffective"></label>'+button('Aktifkan agihan PI','piActivate'));
}
async function er109PiLoad(){er109PiState=await api('erphConfig',{piOps:'GET'});er109PiRosterData=null;er109PiDialog();}
async function er109PiRoster(){
 const classId=$('piCfgClass').value,r=await api('erphConfig',{piOps:'ROSTER',classId});er109PiRosterData={...r,classId};
 const d=er109PiState,prior=d.draft.pi.filter(p=>p.classId===classId).sort((a,b)=>b.from.localeCompare(a.from))[0],staff=d.staff;
 $('piCfgBody').innerHTML='<div class="form-grid"><label class="field">Guru A<select id="piCfgA">'+staff.map(t=>opt(t.id,t.name,prior?.teacherIds[0]||'')).join('')+'</select></label><label class="field">Guru B<select id="piCfgB">'+staff.map(t=>opt(t.id,t.name,prior?.teacherIds[1]||'')).join('')+'</select></label><label class="field">Mulai<input id="piCfgFrom" type="date" value="'+esc(prior?.from||'')+'"></label></div><div class="table"><table><thead><tr><th>Murid</th><th>Kumpulan</th></tr></thead><tbody>'+r.pupils.map(p=>'<tr><td>'+esc(p.name)+'</td><td><select data-pi-pupil="'+esc(p.id)+'">'+opt('','Tidak termasuk','')+opt('A','Guru A',prior?.groups[0]?.pupilIds.includes(p.id)?'A':'')+opt('B','Guru B',prior?.groups[1]?.pupilIds.includes(p.id)?'B':'')+'</select></td></tr>').join('')+'</tbody></table></div><label><input type="checkbox" id="piCfgConfirm"> Sahkan senarai murid PI dan kedua-dua kumpulan.</label>'+button('Simpan agihan ke draf','piSave','primary');
}
async function er109PiSave(){
 const d=er109PiState,r=er109PiRosterData,a=$('piCfgA').value,b=$('piCfgB').value,from=$('piCfgFrom').value;
 if(!r||r.classId!==$('piCfgClass').value||a===b||!from||!$('piCfgConfirm').checked)throw Error('Sahkan guru, tarikh dan senarai murid.');
 const xs=[...document.querySelectorAll('[data-pi-pupil]')],groups=[{teacherId:a,pupilIds:xs.filter(x=>x.value==='A').map(x=>x.dataset.piPupil)},{teacherId:b,pupilIds:xs.filter(x=>x.value==='B').map(x=>x.dataset.piPupil)}];
 if(groups.some(g=>!g.pupilIds.length))throw Error('Kedua-dua kumpulan mesti mempunyai murid.');
 const plan={...d.draft,pi:[...d.draft.pi.filter(p=>!(p.classId===r.classId&&p.from===from&&p.teacherIds.slice().sort().join('|')===[a,b].sort().join('|'))),{classId:r.classId,from,teacherIds:[a,b],eligiblePupilIds:groups.flatMap(g=>g.pupilIds),groups,confirmEligible:true}]};
 const v=await api('erphConfigSave',{piOps:'SAVE',expectedRevision:d.revision,piPlan:plan.pi});er109PiState={...d,...v};er109PiRosterData=null;er109PiDialog();status('Agihan PI disimpan ke draf.','info');
}
async function er109PiActivate(){
 const effective=$('piCfgEffective').value;if(!effective||!await r43Confirm('Aktifkan agihan PI sahaja?'))return;
 const v=await api('erphConfigSave',{piOps:'ACTIVATE',expectedRevision:er109PiState.revision,effective});er109PiState={...er109PiState,...v};er109PiDialog();status('Agihan PI diaktifkan.','info');
}

// BB0108 R4 — merged local bank list after confirmed CAS response; no extra forced API.
function er110BankSaved(entry,rs){
 if(!Array.isArray(rs)||rs.length!==1||!rs[0]?.id||rs[0].subjectId!==entry.subjectId||rs[0].classYear!==entry.classYear||(!Number.isInteger(rs[0].revision)||rs[0].revision<1||(entry.expectedRevision>0&&rs[0].revision!==entry.expectedRevision+1)))throw Error('Simpanan bank belum disahkan. Muat semula senarai rasmi.');
 const same=bank91Selection?.subjectId===entry.subjectId&&bank91Selection?.classYear===entry.classYear;
 const includeInactive=same&&bank91Selection.includeInactive===true;const next=rs[0];
 // Do not pretend a partial list is complete if selection changed while editing.
 bankRows=(same?bankRows:[]).filter(x=>x.id!==next.id);
 if(next.active||includeInactive)bankRows.push(next);
 bankRows.sort((a,b)=>read90Order(a)-read90Order(b)||a.topic.localeCompare(b.topic,'ms',{numeric:true}));
 $('bankSubject').value=entry.subjectId;$('bankYear').value=String(entry.classYear);
 bank91Selection={subjectId:entry.subjectId,classYear:entry.classYear,includeInactive};
 bankList();
 if(!same&&$('bankResults'))$('bankResults').insertAdjacentHTML('afterbegin','<p class="muted">Entri yang baru disimpan. Pilih Muatkan senarai untuk senarai penuh.</p>');
}

// Pra: source choice uses year/version/week/day-group, not lesson date. No impact copied.
function er110PraChoices(x){
 return (x.praCatalog||[]).flatMap(v=>v.choices.map(c=>({...c,year:v.year,version:v.version,key:[v.year,v.version,c.week,c.day].join('|')})));
}
function er110PraChooseHtml(x){
 if(!x.editable||x.reflectionOnly||x.lesson.subjectCode!=='PRA')return '';
 const cs=er110PraChoices(x),themes=[...new Set(cs.map(c=>c.displayTheme||c.theme))],theme=x.praThemePick||'',rows=cs.filter(c=>(c.displayTheme||c.theme)===theme);
 if(!themes.length)return '<p class="muted">Tiada bank Pra aktif bagi sesi ini atau sesi berikutnya. Isi secara manual.</p>';
 return '<div class="form-grid r4-pra-pickers"><label class="field">Tema bank<select id="r4PraTheme">'+opt('','Pilih tema','')+themes.map(t=>opt(t,t,theme)).join('')+'</select></label><label class="field">Subtema bank<select id="r4PraSubtheme" '+(!rows.length?'disabled':'')+'>'+opt('','Pilih subtema','')+rows.map(c=>opt(c.key,(c.displaySubtheme||c.subtheme)+' · '+c.year+' M'+String(c.week).padStart(2,'0')+' ('+c.days+' hari)',x.praSubthemePick||'')).join('')+'</select></label></div><div class="actions">'+button('Smart Isi RPH Harian','r4PraSmart','primary')+'</div>'+(x.praReport?'<p class="muted">'+esc(x.praReport)+'</p>':'');
}
const ER110_PRA_PLAN=['standard','objective','activities','competency','materials'];
function er110PraDraft(x){
 const prev=x.praDraft||x.record?.praContent||{};
 const val=(id,fallback='')=>$(id)?.value??fallback;
 return {theme:val('praTheme',prev.theme),subtheme:val('praSubtheme',prev.subtheme),blocks:x.lesson.pra.blocks.map((b,i)=>b.editable?Object.fromEntries(Object.keys(er108PraFields).map(k=>[k,val('pra-'+i+'-'+k,prev.blocks?.[i]?.[k]||'')])):{}),dailyReflection:val('praDaily',prev.dailyReflection)};
}
function er110PraCandidates(plan,slot,day){
 const code=slot.code==='PI'?'PAI':slot.code;if(!slot.editable||['REHAT','PAI'].includes(code))return [];
 return (plan?.blocks||[]).filter(b=>b.kind===code).sort((a,b)=>Number(b.day===day)-Number(a.day===day)||a.day-b.day||a.id.localeCompare(b.id));
}
function er110PraMap(plan,slots,date){
 const day=new Date(date+'T12:00:00Z').getUTCDay(),used=new Set();
 return slots.map(slot=>{
  const b=er110PraCandidates(plan,slot,day).find(x=>!used.has(x.id));if(!b)return null;used.add(b.id);return b;
 });
}
function er110PraPlanning(b){return Object.fromEntries(ER110_PRA_PLAN.map(k=>[k,b?.[k]||'']));}
async function er110PraSmart(){
 const x=lesson,c=er110PraChoices(x).find(v=>v.key===x.praSubthemePick);
 if(!x?.editable||x.reflectionOnly||!c)throw Error('Pilih tema dan subtema terlebih dahulu.');
 const before=er110PraDraft(x);
 if((before.theme||before.subtheme||before.blocks.some(b=>ER110_PRA_PLAN.some(k=>b[k])))&&!await r43Confirm('Ganti tema dan aktiviti yang sepadan? Blok tanpa padanan dan catatan sebenar dikekalkan.'))return;
 const result=await api('erphLesson',{key:x.lesson.key,date:x.lesson.date,praChoice:{year:c.year,version:c.version,week:c.week,day:c.day},purpose:'planning'});
 if(!valid()||lesson!==x||result.year!==c.year||result.version!==c.version||result.week!==c.week||result.theme!==c.theme||result.subtheme!==c.subtheme||!Array.isArray(result.blocks))throw Error('Pilihan bank berubah. Muat semula.');
 const mapped=er110PraMap(result,x.lesson.pra.blocks,x.lesson.date);
 const filled=mapped.filter(Boolean).length,total=x.lesson.pra.blocks.filter(b=>b.editable).length;
 x.praBankPlan=result;x.praDraft={...before,theme:c.displayTheme||c.theme,subtheme:c.displaySubtheme||c.subtheme,blocks:before.blocks.map((b,i)=>mapped[i]?{...b,...er110PraPlanning(mapped[i])}:b)};
 x.praReport=filled+' / '+total+' blok mempunyai padanan aktiviti. Semak kandungan dan lengkapkan medan yang masih kosong.';
 // Keep the timing and ownership from LIVE; never copy date, duration, attendance, impact, remarks or reflection.
 x.r4Step=0;renderLesson();if(er108ContentReady(x)&&!r42Mobile())er110WizardGo(er110WizardSteps(x).length-1);
}
function er110PraBlockHtml(x,i){
 const slot=x.lesson.pra.blocks[i],p=x.praBankPlan;if(!x.editable||x.reflectionOnly||!p)return '';
 const candidates=er110PraCandidates(p,slot,new Date(x.lesson.date+'T12:00:00Z').getUTCDay());
 if(!candidates.length)return '<p class="muted">Tiada padanan bank khusus untuk blok ini. Isi sendiri.</p>';
 return '<div class="filters" data-fi-layout-filter><select id="praBankChoice-'+i+'">'+opt('','Pilih aktiviti lain','')+candidates.map(b=>opt(b.id,[b.title||b.domain,'Hari sumber '+b.day,b.sourceTime].filter(Boolean).join(' · ').slice(0,240),'')).join('')+'</select>'+button('Ganti aktiviti','praBankApply:'+i)+'</div>';
}
async function er110PraApply(i){
 const x=lesson,slot=x?.lesson?.pra?.blocks[i];if(!x?.editable||!slot?.editable||x.reflectionOnly)return;
 const b=er110PraCandidates(x.praBankPlan,slot,new Date(x.lesson.date+'T12:00:00Z').getUTCDay()).find(v=>v.id===$('praBankChoice-'+i)?.value);
 if(!b)return;const p=er110PraDraft(x);if(ER110_PRA_PLAN.some(k=>p.blocks[i][k])&&!await r43Confirm('Ganti rancangan blok ini? Impak dan catatan dikekalkan.'))return;
 for(const k of ER110_PRA_PLAN)if($('pra-'+i+'-'+k))$('pra-'+i+'-'+k).value=b[k]||'';
 x.praDraft=er110PraDraft(x);er108ToggleActions(x);
}

// Wizard: same live DOM and save payload, no round trips when moving sections.
// Desktop layout stays full-form; mobile navigation is a presentation layer.
function er110WizardSteps(x){
 if(x?.reflectionOnly&&(!x.lesson.pra||r42Mobile()&&!test))return [er108Mode(x)?'Catatan':'Refleksi'];
 if(x?.lesson?.special?.programme==='TRANSISI')return ['Maklumat asas','Objektif & kriteria','Aktiviti','Semak & hantar'];
 if(x?.lesson?.pra){const editable=x.lesson.pra.blocks.filter(b=>b.editable);
  if(x.reflectionOnly&&er108Mode(x))return ['Catatan'];
  return ['Maklumat asas',...editable.map(b=>b.label),r42Mobile()&&!test?(x.timing?.canComplete?'Refleksi / catatan':'Penghantaran'):'Semakan & hantar'];
 }
 if(r42Mobile()&&!test)return ['Maklumat asas','Kandungan RPH','Standard kurikulum','Objektif & kriteria','Aktiviti PdPc',x.timing?.canReflect?'Refleksi / catatan':'Penghantaran'];
 return ['Maklumat asas','Standard kurikulum','Objektif & kriteria','Aktiviti PdPc','Semakan & hantar'];
}
function er110WizardGo(n){const x=lesson;if(!x)return;const steps=er110WizardSteps(x);x.r4Step=Math.max(0,Math.min(steps.length-1,n));er110Wizard(x);if(r42Mobile())$('r4WizardNav')?.scrollIntoView?.({block:'start'});}
function er110WizardValidate(x,i){
 if(x.reflectionOnly)return true;
 if(x.lesson.special?.programme==='TRANSISI'){if(i===0)return !!x.selected;if(i===1)return ['objective','success'].every(k=>!!$('content-'+k)?.value.trim());if(i===2)return ['induction','activities','closure'].every(k=>!!$('content-'+k)?.value.trim());return true;}
 if(x.lesson.pra){
  if(i===0)return !!$('praTheme')?.value.trim()&&!!$('praSubtheme')?.value.trim();
  const index=x.lesson.pra.blocks.map((b,j)=>b.editable?j:-1).filter(j=>j>=0)[i-1];
  return index===undefined||ER110_PRA_PLAN.every(k=>!!$('pra-'+index+'-'+k)?.value.trim());
 }
 if(r42Mobile()&&!test){if(i===0)return true;if(i===1)return !!x.selected;if(i===2)return !!x.selected?.sk&&!!x.selected?.sp?.length;if(i===3)return ['objective','success'].every(k=>!!$('content-'+k)?.value.trim());if(i===4)return ['induction','activities','closure'].every(k=>!!$('content-'+k)?.value.trim());return true;}
 if(i>3)return true;
 if(i===0)return !!x.selected;
 if(i===1)return !!x.selected?.sk&&!!x.selected?.sp?.length;
 if(i===2)return ['objective','success'].every(k=>!!$('content-'+k)?.value.trim());
 return ['induction','activities','closure'].every(k=>!!$('content-'+k)?.value.trim());
}
function r43WizardFieldStep(field,isStandard,mobile){
 return mobile?(field?(['objective','success'].includes(field)?3:4):isStandard?2:1):field?(['objective','success'].includes(field)?2:3):isStandard?1:0;
}
function er110Wizard(x){
 if(!x||lesson!==x||!document.querySelector)return;
 document.body?.classList.toggle('r42-pwa',r42Mobile()&&!test);
 document.body?.classList.toggle('r42-wizard',r42Mobile()&&!test);
 const ws=document.querySelector('#view .fill-workspace');if(!ws)return;
 r43FooterObserver?.disconnect();r43FooterObserver=null;
 const previous=$('r4WizardFooter'),p07=$('p07Actions');if(previous&&p07&&previous.contains(p07))ws.insertBefore(p07,previous);$('r4WizardNav')?.remove();previous?.remove();$('r4WizardReview')?.remove();ws.querySelector('.r42-ref-tools')?.remove();
 const steps=er110WizardSteps(x),last=steps.length-1,step=x.r4Step=Math.min(last,Math.max(0,x.r4Step||0));
 const mark=(el,n)=>{if(el){el.dataset.r4Step=String(n);el.classList.toggle('r4-step-hidden',n!==step);}};
 for(const el of ws.querySelectorAll('[data-r4-step]')){delete el.dataset.r4Step;el.classList.remove('r4-step-hidden');}
 mark($('basicPanel'),0);
 if(x.lesson.pra){
  const panels=[...ws.querySelectorAll('[data-pra-index]')];let n=1;
  mark($('r4PraBasic'),0);
  for(const el of panels){const b=x.lesson.pra.blocks[Number(el.dataset.praIndex)];if(x.reflectionOnly&&er108Mode(x))el.classList.add('r4-hide-plan');else mark(el,x.reflectionOnly&&r42Mobile()&&!test?(b.editable?0:-1):b.editable?n++:0);}
  if(x.reflectionOnly&&er108Mode(x))$('r4PraBasic')?.classList.add('r4-hide-plan');if(x.reflectionOnly&&r42Mobile()&&!test){mark($('r4PraBasic'),-1);mark($('basicPanel'),-1);}
 }else{
  const content=$('contentPanel');
  if(x.reflectionOnly){content?.classList.add('r4-hide-plan');if(r42Mobile()&&!test)mark($('basicPanel'),-1);}
  else if(content){
   const grid=content.querySelector('.fill-content-grid');
   for(const el of grid?.children||[]){const field=el.querySelector?.('textarea[id^=content-]')?.id?.replace('content-','');mark(el,x.lesson.special?.programme==='TRANSISI'?(['objective','success'].includes(field)?1:2):r43WizardFieldStep(field,el.classList.contains('fill-standard'),r42Mobile()&&!test));}
   if(grid)content.classList.toggle('r4-step-hidden',step===last||(r42Mobile()&&!test||x.lesson.special?.programme==='TRANSISI')&&step===0);
   const h=content.querySelector('.fill-section-head h2');if(h&&r42Mobile()&&!test&&step>=1&&step<last)h.innerHTML='<span class="fill-step">'+(step+1)+'</span>'+esc(steps[step]);
   for(const el of content.querySelectorAll('.fill-provenance,.fill-notice'))mark(el,r42Mobile()&&!test?1:0);
  }
 }
 mark($('reflectionPanel'),last);mark($('er108PdpcPanel'),last);mark($('p07Actions'),last);
 const pi=$('er108PIGroup')?.closest('section');mark(pi,last);
 const nav=document.createElement('div');nav.id='r4WizardNav';nav.className='r4-wizard-nav';
 nav.innerHTML='<b>'+esc(steps[step])+'</b><span>'+String(step+1)+' / '+steps.length+'</span><progress max="'+steps.length+'" value="'+(step+1)+'" aria-label="Kemajuan pengisian"></progress>';
 ws.prepend(nav);
 if(!x.reflectionOnly&&!r42Mobile()){
  const review=document.createElement('div');review.id='r4WizardReview';review.className='panel r4-wizard-review';review.innerHTML='<h3>Semak sebelum hantar</h3><p>'+esc(x.lesson.className+' · '+x.lesson.subjectName+' · '+dayLabel(x.lesson.date))+'</p><p>'+esc(x.lesson.pra?($('praTheme')?.value||'')+' / '+($('praSubtheme')?.value||''):x.selected?.topic||'Tajuk belum dipilih')+'</p><p class="muted">'+(er108ContentReady(x)?'Medan rancangan lengkap. Sahkan pelaksanaan sebenar jika berkenaan.':'Rancangan belum lengkap. Kembali ke seksyen berkenaan.')+'</p>';
  mark(review,last);ws.insertBefore(review,$('p07Actions')||null);
 }
 if(steps.length>1||r42Mobile()&&!test){
  const footer=document.createElement('div');footer.className='r4-wizard-footer';footer.id='r4WizardFooter';
  footer.innerHTML=(r42Mobile()&&!test?button('Kembali','r4WizardPrev'):step>0?button('Sebelumnya','r4WizardPrev'):'<span></span>')+'<div class="actions">'+(step<last&&!r42Mobile()&&er108ContentReady(x)?button('Semak & hantar','r4WizardLast'):'')+(step<last?button('Seterusnya','r4WizardNext','primary'):'')+'</div>';
  if(r42Mobile()&&!test&&step===last){footer.classList.add('r42-final');const a=$('p07Actions');if(a)footer.querySelector('.actions').replaceWith(a);}
  ws.append(footer);
  if(r42Mobile()&&!test){
   const size=()=>{if(footer.isConnected&&ws.isConnected)ws.style.setProperty('--r43-footer-height',Math.ceil(footer.getBoundingClientRect().height)+'px');};
   size();if(typeof ResizeObserver==='function'){r43FooterObserver=new ResizeObserver(size);r43FooterObserver.observe(footer);}
  }
 }
 // Existing textarea auto-height was measured before hidden sections changed.
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>syncNumberFields());
 r42MaybeEnrich(x);
}
async function er110PiView(){
 const r=await api('erphConfig',{piOps:'VIEW'});
 dialog('<h2>Agihan murid Co-teaching PI</h2><p class="muted">Agihan aktif · '+esc(fmtDate(r.date))+'</p>'+(!r.groups.length?'<p>Tiada kumpulan PI aktif dalam skop akaun ini.</p>':r.groups.map(p=>'<section class="sp"><b>'+esc(p.className)+'</b>'+p.groups.map(g=>'<h3>'+esc(g.teacherName)+'</h3><p>'+g.pupils.length+' murid</p><ol>'+g.pupils.map(x=>'<li>'+esc(x.name)+'</li>').join('')+'</ol>').join('')+'</section>').join('')));
}
function er110PiManagerUI(){return !!boot?.context&&!test&&(boot.context.admin||boot.context.gpk&&/^GPK Pentadbiran$/i.test(boot.context.viewer.category));}

document.addEventListener('change',e=>{
 if(busy||!lesson?.lesson?.pra||!['r4PraTheme','r4PraSubtheme'].includes(e.target.id))return;
 const x=lesson;x.praDraft=er110PraDraft(x);
 if(e.target.id==='r4PraTheme'){x.praThemePick=e.target.value;x.praSubthemePick='';renderLesson();}
 else x.praSubthemePick=e.target.value;
});

// Listener invalidates only own policy, with no record payload crossing iframe boundary.
let er110PolicyOff=null,er110PolicyWatchGen=0,er110PolicyDebounce=null,er110PolicyDirty=false,er110PolicyStarting=false;
function er110StopPolicyWatch(){er110PolicyWatchGen++;er110PolicyStarting=false;if(er110PolicyOff)er110PolicyOff();er110PolicyOff=null;clearTimeout(er110PolicyDebounce);er110PolicyDebounce=null;er110PolicyDirty=false;}
function er110StartPolicyWatch(){
 if(test||!valid()||er110PolicyOff||er110PolicyStarting||document.hidden||!parent.FiDashboard?.erphPolicyWatch)return;
 const gen=++er110PolicyWatchGen;er110PolicyStarting=true;
 Promise.resolve(parent.FiDashboard.erphPolicyWatch(uid,window,()=>{if(gen!==er110PolicyWatchGen||!valid())return;er110PolicyDirty=true;clearTimeout(er110PolicyDebounce);er110PolicyDebounce=setTimeout(er110PolicyFlush,700);})).then(off=>{if(typeof off!=='function')return;if(gen!==er110PolicyWatchGen||!valid())off();else er110PolicyOff=off;}).catch(()=>{}).finally(()=>{if(gen===er110PolicyWatchGen)er110PolicyStarting=false;});
}
function er110PolicyFlush(){
 if(!er110PolicyDirty||!valid()||busy||document.hidden)return;
 er110PolicyDirty=false;er110ClearPolicy();
 if(lesson){lesson.r4PolicyPending=true;er108ToggleActions(lesson);}
 if(['summary','fill'].includes(tab)&&scopeData==='own')renderPolicyOnly();
}
function renderPolicyOnly(){if(tab==='summary'||tab==='fill'&&!lesson)render();else er107ReadWeek();}
if(typeof setInterval==='function')setInterval(er110PolicyFlush,2000);

document.addEventListener('visibilitychange',()=>{
 if(document.hidden)return;
 if(valid()&&!test){er110StartPolicyWatch();er110PolicyFlush();}
});

function r42Back(){
 if(!valid())return false;
 if(window.FiDialogCore?.active()){window.FiDialogCore.cancel();return true;}
 if(busy)return true;
 if($('processDialog')?.open){processClose();return true;}
 if($('dialog')?.open){$('dialog').close();return true;}
 if(lesson){
  if((lesson.r4Step||0)>0){er110WizardGo(lesson.r4Step-1);return true;}
  const x=lesson;void Promise.resolve(fillMayLeave()).then(ok=>{if(ok&&valid()&&!busy&&lesson===x){lesson=null;pick.key='';tab='summary';render();}});return true;
 }
 if(tab!=='summary'){switchTab('summary');return true;}
 return false;
}
window.FiERPHWorkspace.back=r42Back;
window.FiERPHWorkspace.canLeave=()=>!valid()?Promise.resolve(true):busy||window.FiDialogCore?.active()?Promise.resolve(false):fillMayLeave();
window.FiERPHWorkspace.summary=()=>!busy&&valid()&&tab!=='summary'?switchTab('summary'):false;
window.FiERPHWorkspace.refresh=()=>{if(!valid()||busy)return false;$('refresh').click();return true;};
if(typeof matchMedia==='function')matchMedia('(max-width:767px)').addEventListener?.('change',()=>{if(valid()&&!busy){if(lesson){document.body.classList.toggle('r42-pwa',r42Mobile()&&!test);document.body.classList.toggle('r42-wizard',r42Mobile()&&!test);syncSummaryToolbar();tabs();er110Wizard(lesson);}else r42PassiveRender();}});

// Deferred PWA enrichment runs once on entering reflection, not on focus or screen wake.
function r42MaybeEnrich(x){
 if(!r42Mobile()||test||busy||document.hidden||!x||x!==lesson||!valid()||x.p07State!=='PENDING'||x.r42EnrichStarted||er108Mode(x))return;
 if(!x.reflectionOnly&&(x.r4Step||0)!==er110WizardSteps(x).length-1)return;
 x.r42EnrichStarted=true;const button=$('reflectionPanel')?.querySelector?.('.r43-attendance-action button');if(button){button.disabled=true;button.textContent='Sedang menyemak…';}void p07Enrich(x);
}

// BB0121-R4 | Bank Transisi: server-managed content, authoring only on desktop.
// Persist through the existing authorised ERPH bridge; no browser storage.
let er121BankState=null,er121BankDay='',er122Stage=null,er122BankTab='edit',er122Pending=null,er122BankName='',er122ScheduleId='',er125SchedulePreview=false;
function er122BankRead(r){
 if(r?.release!=='BB0122-R1'||!Number.isSafeInteger(r.revision))throw Error('Backend BB0122-R1 belum aktif.');
 const old=er122Stage;er122Stage={...r,schedules:r.schedules||old?.schedules||[],activations:r.activations||old?.activations||null,source125:r.source125||old?.source125||null};
 return {revision:r.revision,rows:(r.payload?.phases||[]).flatMap(p=>p.rows.map(a=>({...a,phase:p.phaseId})))};
}
function er122BankMeta(){return er122Stage?.history?.find(x=>x.digest===er122Stage.digest);}
function erR4Matching(payload,rows=er122Stage?.schedules||[]){return payload?rows.filter(x=>x.packageId===payload.packageId&&x.baseId===payload.baseId):rows;}
function erR4Options(){return er122Pending?erR4Matching(er122Pending):er122Stage?.schedules||[];}
function erR4ReadVersion(r){
 er121BankState=er122BankRead(r);er122Pending=null;er125SchedulePreview=false;const m=er122BankMeta();er122BankName=m?.name||'';er122ScheduleId=m?m.scheduleDigest||'':(er122Stage.source125?.upcoming?.at(-1)||er122Stage.source125?.current)?.refs?.JADUAL?.digest||'';
 if(!er121BankState.rows.some(r=>r.date===er121BankDay))er121BankDay=er121BankState.rows[0]?.date||'';
}
function erR4Remember(){if($('er122BankName'))er122BankName=$('er122BankName').value.trim();if($('er122Schedule'))er122ScheduleId=$('er122Schedule').value;}

function er122Selection(){
 if($('er122BankName'))er122BankName=$('er122BankName').value.trim();
 if($('er122Schedule'))er122ScheduleId=$('er122Schedule').value;
 if(er122BankName.length<2||er122BankName.length>100)throw Error('Masukkan nama versi bank (2–100 aksara).');
 if(er122ScheduleId&&!erR4Matching(er122Pending||er122Stage?.payload).some(x=>x.digest===er122ScheduleId))throw Error('Jadual rujukan tidak sepadan dengan pakej dan jadual rasmi Bank RPH ini. Semak pilihan atau muat semula katalog.');
}
async function er122BankWrite(payload){
 er122Selection();const name=er122BankName,scheduleDigest=er122ScheduleId;
 try{
  processStep('Menyimpan versi Bank RPH…');
  const r=await api('erphBankSave',{transisiBank:true,stage122:{op:'SAVE',expectedRevision:er122Stage.revision,payload,name,scheduleDigest,compact:true}});
  er121BankState=er122BankRead({...r,payload});er122Pending=null;er125SchedulePreview=false;
 }catch(e){
  if(/respons|network|rangkaian|rekod sebelum|timeout/i.test(String(e.message||e)))throw Error('Status simpanan belum pasti. Muat semula dan semak sejarah versi. Jika belum tersimpan, cuba simpan semula dengan nama dan jadual rujukan yang sama.');
  throw e;
 }
 if(!er121BankState.rows.some(r=>r.date===er121BankDay))er121BankDay=er121BankState.rows[0]?.date||'';
 renderBank();status('Versi bank disimpan. Versi aktif kekal.','info');
}
const er121Fields={objective:'Objektif',success:'Kriteria kejayaan',induction:'Set induksi',activities:'Aktiviti',closure:'Penutup'};
function er121BankAllowed(){return valid()&&boot?.context?.admin&&!test&&!boot.context.test&&!r42Mobile();}
function er121BankKey(r){return JSON.stringify(r.bankScope==='SUBJECT'?[r.date,r.start,r.end,r.theme,r.activity]:[r.date,r.start,r.end]);}
function er121BankProjection(r){return {date:r.date,start:r.start,end:r.end,theme:r.theme,activity:r.activity,...(r.bankScope==='SUBJECT'?{bankScope:'SUBJECT'}:{}),content:Object.fromEntries(Object.keys(er121Fields).map(k=>[k,r.content?.[k]]))};}
function er121BankAssertResponse(r){
 if(!['BB0121-R4','BB0121-R5'].includes(r?.build)||!Number.isSafeInteger(r.revision)||!Array.isArray(r.rows))throw Error('Backend Bank Transisi belum dikemas kini.');
 return r;
}
async function er121BankLoad(preserve=true){
 if(!er121BankAllowed())throw Error('Akses Bank Transisi tidak dibenarkan.');
 erR4Remember();
 if(!preserve&&er122Pending&&!await r43Confirm('Buka versi bank terakhir? Pratonton belum disimpan akan ditinggalkan.'))return;
 if(preserve&&er122Pending){
  const r=await api('erphBank',{transisiBank:true,stage122:{op:'GET',...(er122Stage?.digest?{digest:er122Stage.digest}:{})}});
  if(r?.release!=='BB0122-R1'||!Number.isSafeInteger(r.revision))throw Error('Respons Bank Transisi tidak sah.');
  er122Stage={...er122Stage,revision:r.revision,history:r.history,latestDigest:r.latestDigest,schedules:r.schedules||er122Stage.schedules,activations:r.activations||er122Stage.activations,source125:r.source125||er122Stage.source125};renderBank();return;
 }
 const digest=preserve?er122Stage?.digest:'',name=er122BankName,reference=er122ScheduleId;
 const r=await api('erphBank',{transisiBank:true,stage122:{op:'GET',...(digest?{digest}:{})}});
 erR4ReadVersion(r);if(preserve&&digest){er122BankName=name||er122BankName;if(erR4Options().some(x=>x.digest===reference))er122ScheduleId=reference;}
 if(tab==='bank'&&er109BankTab==='transisi')renderBank();
}
function render121Bank(){
 const d=er121BankState;
 let h=er109BankTabs()+'<section class="p05-bank-workspace er121-bank-panel"><div class="p05-bank-menubar"><div><h2>Bank RPH Transisi</h2></div>'+button('Muat semula','transBankLoad')+'</div>';
 if(!er121BankAllowed()){$('view').innerHTML=h+'<p class="muted">Akses pentadbir dalam mod rasmi diperlukan.</p></section>';return;}
 if(!d){$('view').innerHTML=h+'<div class="empty">Muatkan versi Transisi.</div></section>';return;}
 h+='<div class="p05-bank-submenu er122-tabs">'+button('Pengurusan Bank RPH','transBankTab:edit',er122BankTab==='edit'?'primary':'')+button('Sejarah & Panggil Semula','transBankTab:history',er122BankTab==='history'?'primary':'')+'</div>';
 if(er122BankTab==='history'){
  h+='<div class="er121-bank-tools"><label>Sejarah versi <select id="er122BankHistory">'+(er122Stage?.history||[]).map(x=>opt(x.digest,(x.name||x.packageId)+' · '+x.at.slice(0,10),er122Stage.digest)).join('')+'</select></label>'+button('Panggil Semula','transBankHistory')+button('Muat arkib','transBankArchive')+'</div><div class="table"><table><thead><tr><th>Nama versi</th><th>Tarikh simpan</th><th>Jadual rujukan</th></tr></thead><tbody>'+er122Stage.history.map(x=>'<tr><td>'+esc(x.name||x.packageId)+'</td><td>'+esc(x.at.slice(0,10))+'</td><td>'+esc(er122Stage.schedules.find(v=>v.digest===x.scheduleDigest)?.name||'Belum dipautkan — pilih rujukan sebelum penggunaan')+'</td></tr>').join('')+'</tbody></table></div>';
  $('view').innerHTML=h+'</section>';return;
 }
 const dates=[...new Set(d.rows.map(r=>r.date))],filled=d.rows.filter(r=>r.content&&!r.conflict).length,m=er122BankMeta(),act=er122Stage.activations,current=act?.current?.refs?.BANK_RPH,upcoming=act?.upcoming||[];
 h+='<div class="er121-bank-tools"><span>Aktif: '+esc(current?.name?(current.name+(act.current.programStatus==='TAMAT'?' · Tamat':act.current.programStatus==='MENUNGGU_PROGRAM'?' · Menunggu program':'')):(act?.current?.legacy?'Jadual lama':'Tiada'))+'</span><span>Akan datang: '+esc(upcoming.map(x=>x.refs?.BANK_RPH?.name?x.refs.BANK_RPH.name+' · '+x.effective:'').filter(Boolean).join(' | ')||'Tiada')+'</span></div>';
 const selectedName=er125SchedulePreview?'Pratonton aktiviti Jadual Transisi':er122Pending?'Pratonton JSON belum disimpan':m?.name||'Tiada versi dibuka';
 const published=[...(current?[{...act.current,bank:current}]:[]),...upcoming.filter(x=>x.refs?.BANK_RPH).map(x=>({...x,bank:x.refs.BANK_RPH}))];
 h+='<div class="er121-bank-tools"><strong>Sedang dilihat: '+esc(selectedName)+'</strong>'+button('Versi terakhir','transBankLatest')+published.map(x=>button((x.effective===act?.current?.effective?'Lihat bank semasa: ':'Lihat bank akan datang: ')+x.bank.name,'transBankPublished:'+x.bank.digest)).join('')+'</div>';
 const src=er122Stage.source125,source=src?.history?.filter(x=>x.refs?.JADUAL?.digest===m?.scheduleDigest).at(-1);
 h+='<p class="muted">Jadual rujukan: '+esc((src?.upcoming?.at(-1)||src?.current)?.name||'Tiada')+' · Bank boleh diaktifkan berasingan. Pratonton tidak mengubah rekod guru.</p>';
 h+='<div class="er121-bank-tools"><label>Jadual Transisi Rujukan <select id="er122Schedule"><option value="">Tanpa pautan (draf bank)</option>'+erR4Options().map(x=>opt(x.digest,(x.name||x.packageId)+' · '+(x.from||x.at.slice(0,10)),er122ScheduleId)).join('')+'</select></label>'+button('Pratonton Aktiviti Jadual','transBankPreviewSchedule')+'<label>Nama versi bank <input id="er122BankName" maxlength="100" value="'+esc(er122BankName)+'" placeholder="Nama bank"></label></div>';
 h+='<div class="er121-bank-tools"><label for="er121BankDay">Tarikh <select id="er121BankDay">'+dates.map(v=>opt(v,dayLabel(v),er121BankDay)).join('')+'</select></label><span class="muted">'+filled+' / '+d.rows.length+' blok berkandungan</span><div class="er121-bank-file"><input id="er121BankFile" type="file" accept=".json,application/json">'+button('Muat Baharu','transBankImport','primary')+button('Simpan Kemas Kini','transBankCommit')+(!er122Pending&&!er125SchedulePreview&&m?.digest&&source?button('Aktifkan Bank','transBankActivate','primary'):'')+button('Eksport JSON','transBankExport')+'</div></div><p class="muted">'+esc(er122Pending?'Pratonton belum disimpan.':m?.scheduleDigest?'Versi disimpan. Aktifkan Bank untuk jadual induk yang sepadan.':'Bank boleh disimpan tanpa jadual rujukan. Pautkan versi yang sepadan sebelum penggunaan.')+'</p>';
 h+='<div class="table"><table><thead><tr><th>Masa</th><th>Aktiviti / Tema</th><th>Kandungan</th><th>Tindakan</th></tr></thead><tbody>'+d.rows.map((r,i)=>r.date!==er121BankDay?'':'<tr><td class="nowrap">'+esc(r.start+' – '+r.end)+'</td><td><b>'+esc(r.activity)+'</b><div class="muted">'+esc(r.theme)+'</div><small>'+esc(r.phase)+(r.classIds?.length?' · '+esc(r.classIds.join(', ')):'')+'</small></td><td>'+ (r.conflict?'<span class="warn">Blok bercanggah</span>':r.content?'Lengkap':'Belum diisi')+'</td><td>'+(er125SchedulePreview?'Pratonton sahaja':r.conflict?'Betulkan Jadual Khas':button(r.content?'Lihat / Edit':'Isi','transBankEdit:'+i))+'</td></tr>').join('')+'</tbody></table></div></section>';
 $('view').innerHTML=h;
}
function er121BankEditor(i){
 if(!er121BankAllowed()||er125SchedulePreview)return;
 const r=er121BankState?.rows[i];if(!r||r.conflict)return;
 dialog('<h2>Kandungan RPH Transisi</h2><p class="muted">'+esc(dayLabel(r.date)+' · '+r.start+' – '+r.end)+'</p><p><b>'+esc(r.activity)+'</b><br>'+esc(r.theme)+'</p><div class="stack">'+Object.entries(er121Fields).map(([k,n])=>'<label class="field">'+esc(n)+'<textarea id="er121Field-'+k+'" maxlength="800" rows="3" required>'+esc(r.content?.[k]||'')+'</textarea></label>').join('')+'</div><div class="actions">'+button('Simpan kandungan draf','transBankSave:'+i,'primary')+'</div>');
}
async function er121BankSaveEdit(i){
 if(!er121BankAllowed())throw Error('Akses Bank Transisi tidak dibenarkan.');
 const r=er121BankState?.rows[i];if(!r||r.conflict)throw Error('Blok draf tidak sah.');
 const content=Object.fromEntries(Object.keys(er121Fields).map(k=>[k,$('er121Field-'+k)?.value.trim()||'']));
 if(Object.values(content).some(v=>!v||v.length>800))throw Error('Lengkapkan semua medan (maksimum 800 aksara setiap medan).');
 if(!er122Pending&&!er122Stage?.payload)throw Error('Import bank dahulu.');const p=structuredClone(er122Pending||er122Stage.payload);for(const phase of p.phases)for(const a of phase.rows)if(a.activityId===r.activityId)a.content=content;er122Pending=p;er125SchedulePreview=false;er121BankState={revision:er122Stage.revision,rows:p.phases.flatMap(phase=>phase.rows.map(a=>({...a,phase:phase.phaseId})))}; $('dialog').close();renderBank();status('Draf kandungan dikemas kini. Tekan Simpan Versi untuk menyimpan ke server.','');
}
async function er122BankRecall(explicit=''){if(!er121BankAllowed()||!er122Stage)throw Error('Muatkan versi dahulu.');const digest=explicit||$('er122BankHistory')?.value;if(!digest)return;
 if(er122Pending&&!await r43Confirm('Panggil semula versi bank? Pratonton belum disimpan akan ditinggalkan. Jadual aktif kekal.'))return;
 const r=await api('erphBank',{transisiBank:true,stage122:{op:'GET',digest}});erR4ReadVersion(r);
 er122BankTab='edit';renderBank();
}
async function er121BankImport(){
 if(!er121BankAllowed()||!er121BankState)throw Error('Muatkan versi Transisi terlebih dahulu.');
 const f=$('er121BankFile')?.files?.[0];if(!f||f.size>450000)throw Error('Pilih Bank RPH Transisi JSON (maksimum 450 KB).');
 const p=JSON.parse(await f.text());if(p.schema!==2||p.part!=='BANK_RPH'||!Array.isArray(p.phases)||p.phases.some(x=>!Array.isArray(x.rows)))throw Error('Pilih JSON Bank RPH BB0122.');
 const choices=erR4Matching(p),chosen=$('er122Schedule')?.value||'';er122ScheduleId=choices.some(x=>x.digest===chosen)?chosen:choices.length===1?choices[0].digest:'';const typed=$('er122BankName')?.value.trim();er122BankName=typed&&typed!==er122BankMeta()?.name?typed:f.name.replace(/\.json$/i,'').slice(0,100);
 er125SchedulePreview=false;er122Pending=p;er121BankState={revision:er122Stage.revision,rows:p.phases.flatMap(q=>q.rows.map(r=>({...r,phase:q.phaseId})))};er121BankDay=er121BankState.rows[0]?.date||'';renderBank();er122Selection();await er122BankWrite(p);
}
async function er122BankCommit(){
 if(!er121BankAllowed()||!er122Stage)throw Error('Muatkan versi dahulu.');const p=er122Pending||(!er125SchedulePreview&&er122Stage.payload);if(!p)throw Error('Pratonton Bank JSON dahulu.');
 er122Selection();if(!await r43Confirm('Simpan versi '+er122BankName+'? Versi aktif dan rekod RPH kekal.'))return;await er122BankWrite(p);
}
async function er122BankArchive(){erR4Remember();const r=await api('erphBank',{transisiBank:true,stage122:{op:'GET',archive:true,catalogOnly:true}});er122Stage={...er122Stage,history:r.history,schedules:r.schedules||er122Stage.schedules,activations:r.activations||er122Stage.activations,source125:r.source125||er122Stage.source125};renderBank();}
function er121BankExport(){
 if(!er121BankAllowed()||!er121BankState)throw Error('Muatkan draf Transisi dahulu.');
 const rows=er121BankState.rows.filter(r=>r.content&&!r.conflict).map(er121BankProjection);
 if(!rows.length)throw Error('Tiada kandungan bank untuk dieksport.');
 const url=URL.createObjectURL(new Blob([JSON.stringify(er122Pending||er122Stage.payload,null,2)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='Bank_RPH_Transisi_Draf.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

async function er125BankPreview(){
 if(!er121BankAllowed())throw Error('Akses tidak dibenarkan.');
 if(!er122Stage?.source125)throw Error('Backend BB0122-R5 belum aktif.');
 erR4Remember();if(!er122ScheduleId)throw Error('Pilih Jadual Transisi.');
 if(er122Pending&&!await r43Confirm('Tinggalkan pratonton bank yang belum disimpan?'))return;
 const r=await api('erphBank',{transisiBank:true,stage122:{op:'PREVIEW',scheduleDigest:er122ScheduleId}});
 er122Pending=null;er125SchedulePreview=true;er121BankState={revision:er122Stage.revision,rows:r.preview||[]};er121BankDay=er121BankState.rows[0]?.date||'';renderBank();
}
async function er125BankActivate(){
 if(!er121BankAllowed()||er122Pending||er125SchedulePreview)throw Error('Simpan bank dahulu.');
 erR4Remember();const m=er122BankMeta(),src=er122Stage.source125,source=src?.history?.filter(x=>x.refs?.JADUAL?.digest===m?.scheduleDigest).at(-1);
 if(!source||er122ScheduleId!==m.scheduleDigest||er122BankName!==m.name)throw Error('Simpan bank dahulu dan pilih versi jadual yang sah untuk penggunaan operasi.');
 if(!await r43Confirm('Aktifkan bank '+m.name+' untuk '+source.name+'? Rekod RPH tersimpan tidak ditulis ganti.'))return;
 processStep('Mengaktifkan Bank RPH…');
 const r=await api('erphBankSave',{transisiBank:true,stage122:{op:'ACTIVATE',expectedRevision:src.revision,digest:m.digest,scheduleDigest:m.scheduleDigest,effective:source.effective<effectiveClock().date?effectiveClock().date:source.effective}});
 er122Stage={...er122Stage,source125:r.source125,activations:r.specialVersions?.TRANSISI};renderBank();
 status(source.operational?'Bank RPH diaktifkan.':'Bank dipautkan kepada versi jadual. Semak status operasi jadual.','info');
 
}
