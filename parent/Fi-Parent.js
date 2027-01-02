import {initializeApp,getApps} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import {getAuth,onAuthStateChanged,getRedirectResult,signOut,setPersistence,browserLocalPersistence} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
window.P117_UI_STARTED=true;console.info('[PARENT-CORE] P06-R3');
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusMap={PENDING:'Menunggu pengesahan sekolah',INVITED:'Jemputan penjaga tersedia',REJECTED:'Permohonan tidak disahkan',REVOKED:'Akses telah ditarik balik',INACTIVE:'Anak tidak tersedia untuk sesi ini',SUBMITTED:'Pilihan dihantar',REVIEWED:'Pilihan telah disemak sekolah',RETURNED:'Sila semak dan hantar pilihan semula'};
let user=null,boot=null,auth,busy=false,epoch=0,mode=false,step=1,draft=null,activeChoice=null,uncertain=false,slow=null,sessionAbort=new AbortController(),bootAt=0,bootMono=0,bootExpiry=null,p04ResumeSchedule=false,p04RecoveryAt=0,p04ExpiredWhileBusy=false,proofBlocked=false,proofRetry=null,proofScroll=0,noticeTab='all',lastInteraction=0;
const api=(op,extra={})=>window.FiParentBridge.request(user,op,extra,{signal:sessionAbort.signal});
function msg(s,error=false){if(s&&error&&window.FiDialogCore){void window.FiDialogCore.result('error','Tindakan belum selesai',s);} $('notice').hidden=!s||!!error;$('notice').textContent=s;$('notice').classList.toggle('error',error);if(s&&!error)$('notice').scrollIntoView?.({block:'nearest',behavior:'auto'});}
let parentProcess=null;
function loading(on,title='',detail=''){
 busy=on;document.body.classList.toggle('p13ui-reading',on&&/^(Memuatkan|Menyemak|Menyediakan)/i.test(title));clearTimeout(slow);if($('p04-proof-retry'))$('p04-proof-retry').disabled=on;$('view').inert=on||proofBlocked;$('view').setAttribute('aria-busy',String(on));
 const header=$('p04-header');if(header)header.inert=on;
 parentProcess?.close();parentProcess=null;
 const splash=on&&(!boot||!user||proofBlocked);
 $('loading').hidden=!splash;$('logout').disabled=false;
 if(splash){$('loading-title').textContent='SeMAKMUR';$('loading-detail').textContent='Menyelaraskan data...';}
 else if(on&&!proofBlocked&&window.FiDialogCore)parentProcess=window.FiDialogCore.progress(title);
}
async function run(title,fn){if(busy)return;const e=epoch;msg('');loading(true,title);try{await fn(e)}catch(err){if(e===epoch){if(/Terlalu banyak percubaan kod/.test(err?.message||"")){await signOut(auth);msg("Akses kod sementara disekat selama 15 minit. Hubungi Guru Kelas jika perlu.",true);return;}if(!$('view').innerHTML.trim())$('view').innerHTML='<section class="panel"><h1>Data belum tersedia</h1>'+button('Cuba semula','refresh')+'</section>';msg(err?.message||'Proses belum berjaya. Cuba semula.',true);}}finally{if(e===epoch){loading(false);if(p04ExpiredWhileBusy||boot&&p04Expired()){p04ExpiredWhileBusy=false;if(boot){draft=null;activeChoice=null;expireDashboard();}else{draft=null;activeChoice=null;if(!proofBlocked)p04Locked();}}else if(p04ResumeSchedule){p04ResumeSchedule=false;if(boot?.children?.length&&parentPage==='schedule')void p03Open();}else if(p06ResumeAtt){p06ResumeAtt=false;if(p06Approved(boot)&&parentPage==='attendance'&&p06Att!=='history'&&!document.hidden)void p04aRead();}else {p06r2HomeSchedule();p06r3HomeAttendance();}}}}
function button(label,action,klass='primary'){return '<button type="button" class="'+klass+'" data-act="'+esc(action)+'">'+esc(label)+'</button>'}
function guest(){$('p04-proof').hidden=true;p04Header();const intro=mode?'<p>Daftar seorang penjaga dahulu untuk seluruh keluarga. Tiada nombor IC, telefon atau alamat penjaga diperlukan.</p>':'<p>Log masuk menggunakan akaun Google yang didaftarkan untuk membuka portal.</p>';$('view').innerHTML='<div class="welcome"><h1>Selamat datang</h1><p>SK Segambut Makmur</p></div><section class="panel"><h2>'+(mode?'Pendaftaran keluarga':'Log masuk penjaga')+'</h2>'+intro+button('Log masuk dengan Google','login')+'<p class="small">Gunakan e-mel Google sendiri. Tiada kata laluan diminta oleh sekolah.</p></section>'+(mode?'<section class="panel"><h2>Bagaimana cara mendaftar?</h2><ol><li>Log masuk Google.</li><li>Masukkan kod kelas daripada Guru Kelas dan pilih nama anak.</li><li>Tunggu pengesahan Guru Kelas atau pihak sekolah.</li></ol></section>':'');}
// Shared Firebase session; no separate Parent OAuth entry.
const p06LoginUrl=()=>new URL('../Fi-LoginSession.html',location.href).href;
function login(){if(!busy)location.replace(p06LoginUrl());}
let p06SigningOut=false,p06AwaitingDecision=false,p06RenewTimer=null,p06Renewing=false,p06HiddenAt=0,p06RenewAttemptAt=-1;
const P06_IDLE_MS=30*60*1000;
function p06Approved(v){return v?.ready===true&&Array.isArray(v.children)&&v.children.length>0;}
function p06Waiting(v){return v?.ready===true&&!p06Approved(v)&&Array.isArray(v.pending)&&v.pending.some(r=>r.status==='PENDING');}
// P04: one bounded display proof. The five-minute limit is unchanged.
// Never persist child, guardian, timetable or token data.
const BOOT_DISPLAY_MAX_MS=5*60*1000;
const P04N_CACHE='semakmur-p04-next-class-v1',P04N_OWNER='semakmur-p04-next-owner',P04N_FREQ='semakmur-p04-next-frequency-v1',P04N_READ='semakmur-p04-next-read-v2',P04N_SUPPRESS='semakmur-p04-next-suppress-v1';
let annRequest=null,annShown=false,annDialog=null;
function p04nHints(){
 const out=[];for(const [k,date] of Object.entries(p04nFrequency()).slice(-200)){const m=/^(ANN-[\w-]{16,80}):(\d+)$/.exec(k);if(m&&typeof date==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(date)&&Number.isSafeInteger(+m[2])&&+m[2]>0&&Number.isFinite(Date.parse(date+'T12:00:00Z'))&&new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date)out.push({id:m[1],revision:+m[2],date});}return out;
}
function p04ReadSeen(uid){try{if(localStorage.getItem(P04N_OWNER)===uid){const v=JSON.parse(localStorage.getItem(P04N_READ)||'[]');if(Array.isArray(v))seen=new Set(v.filter(k=>typeof k==='string'&&/^school:ANN-[\w-]{16,80}:\d+$/.test(k)).slice(-200));}}catch(_){}}
function p04SaveSeen(){try{if(p04nLocal()&&localStorage.getItem(P04N_OWNER)===user?.uid)localStorage.setItem(P04N_READ,JSON.stringify([...seen].slice(-200)));}catch(_){}}

const p04nLocal=()=>['http://localhost:5500','http://127.0.0.1:5500'].includes(location.origin);
function p04nPurge(){try{for(const k of [P04N_CACHE,P04N_OWNER,P04N_FREQ,P04N_READ,P04N_SUPPRESS])localStorage.removeItem(k);}catch(_){}}
function p04nOwner(uid){try{if(localStorage.getItem(P04N_OWNER)!==uid)p04nPurge();localStorage.setItem(P04N_OWNER,uid);}catch(_){}}
function p04nRead(uid){try{if(!p04nLocal()||localStorage.getItem(P04N_OWNER)!==uid)return null;const o=JSON.parse(localStorage.getItem(P04N_CACHE)||'null');if(o&&/^[a-f0-9]{64}$/.test(o.version)&&Array.isArray(o.records)&&o.records.length<=32&&Date.now()>=o.at&&Date.now()-o.at<7*86400000)return o;}catch(_){}return null;}
async function p04nDigest(monday,records){const bytes=new TextEncoder().encode(JSON.stringify([monday,records]));const digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');}
async function p04nAccept(r,cached,uid,e){
 if(!r||r.unavailable||!r.version)return null;
 if(!/^[a-f0-9]{64}$/.test(r.version))throw Error('Versi jadual tidak sah.');
 const records=r.unchanged===true&&cached?.version===r.version&&cached.monday===r.monday?cached.records:r.records;
 if(!Array.isArray(records)||await p04nDigest(r.monday,records)!==r.version)throw Error('Cache jadual tidak sepadan. Semak jadual terkini.');
 if(e!==epoch||user?.uid!==uid||p04Expired())return null;
 const week=p03Check({...r,records});
 // Only shared class records, no child IDs, guardian, login token or boot payload.
 try{if(p04nLocal()&&localStorage.getItem(P04N_OWNER)===uid)localStorage.setItem(P04N_CACHE,JSON.stringify({version:r.version,monday:r.monday,records,at:Date.now()}));}catch(_){}
 return week;
}
let p04nPosterExpiry=null;
function p04nClosePoster(){clearTimeout(p04nPosterExpiry);p04nPosterExpiry=null;annDialog?.close?.();annDialog?.remove();annDialog=null;if(annRequest){annRequest.abort();annRequest=null;}}
function p04nDate(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function p04nItems(){const day=p04nDate();return (boot?.notifications?.enabled===true&&Array.isArray(boot.notifications.items)?boot.notifications.items:[]).filter(a=>a?.type==='ANNOUNCEMENT'&&a.start<=day&&(a.end===''?a.noEnd===true&&!a.date:a.end>=day));}
function p04nFrequency(){try{return JSON.parse(localStorage.getItem(P04N_FREQ)||'{}')||{};}catch(_){return {};}}
function p04nSuppressed(){try{if(localStorage.getItem(P04N_OWNER)!==user?.uid)return [];const v=JSON.parse(localStorage.getItem(P04N_SUPPRESS)||'[]');return Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&/^ANN-[\w-]{16,80}$/.test(x)))].slice(-200):[];}catch(_){return [];}}
function p04nSuppress(id){try{if(localStorage.getItem(P04N_OWNER)===user?.uid)localStorage.setItem(P04N_SUPPRESS,JSON.stringify([...new Set([...p04nSuppressed(),id])].slice(-200)));}catch(_){}}
function p04nDue(a,store,today){if(p04nSuppressed().includes(a.id))return false;if(a.frequency==='OPEN')return true;const last=store[a.id+':'+a.revision];if(!last||last>today)return true;if(a.frequency==='ONCE')return false;const days=(Date.parse(today+'T12:00:00Z')-Date.parse(last+'T12:00:00Z'))/86400000;return Number.isFinite(days)&&days>=(a.frequency==='DAILY'?1:a.every);}
function p04nSeenPoster(a){try{if(localStorage.getItem(P04N_OWNER)!==user?.uid)return;const state=p04nFrequency();state[a.id+':'+a.revision]=p04nDate();const keep=Object.fromEntries(Object.entries(state).slice(-200));localStorage.setItem(P04N_FREQ,JSON.stringify(keep));}catch(_){}}
async function p04nMaybePoster(){
 if(!p04nLocal()||annShown||annRequest||annDialog||parentPage!=='home'||p04Expired())return;
 // One entry gate. Never defer a poster until after the dashboard becomes interactive.
 annShown=true;
 const all=p04nItems().filter(a=>a.poster&&p04nDue(a,p04nFrequency(),p04nDate())).slice(0,6);const offset=all.length?Math.floor(Date.parse(p04nDate()+'T12:00:00Z')/86400000)%all.length:0;const eligible=all.slice(offset).concat(all.slice(0,offset));
 if(!eligible.length){console.info('[PARENT-P04-R4]',JSON.stringify({op:'poster-entry',result:'NOT_DUE',count:0}));return;}
 const ctl=new AbortController(),uid=user.uid,e=epoch,proof=boot;annRequest=ctl;
 const current=()=>e===epoch&&user?.uid===uid&&boot===proof&&!p04Expired()&&!ctl.signal.aborted;
 try{
  const inline=boot.posterDelivery&&!boot.posterDelivery.unavailable;
  const r=inline?boot.posterDelivery:await window.FiParentBridge.request(user,'parentPosters',{data:{ids:eligible.map(a=>({id:a.id,revision:a.revision}))}},{signal:ctl.signal});
  if(!current()||parentPage!=='home')return;
  console.info('[PARENT-P04-R2]',JSON.stringify({op:'poster-entry',source:inline?'BOOT_INLINE':'AUTHORIZED_FALLBACK',count:r.items?.length||0,backendCalls:inline?0:1}));
  let entries=eligible.filter(a=>p04nItems().some(x=>x.id===a.id&&x.revision===a.revision)).map(a=>({...a,jpeg:r.items?.find(x=>x.id===a.id&&x.revision===a.revision)?.jpeg})).filter(a=>typeof a.jpeg==='string'&&a.jpeg.length<=144000&&/^[A-Za-z0-9+/]+={0,2}$/.test(a.jpeg));
  if(!entries.length){console.warn('[PARENT-P04-R4] poster-entry NO_VERIFIED_IMAGE');return;}
  annShown=true;
  const dlg=document.createElement('dialog');dlg.className='p04n-poster';dlg.setAttribute('aria-label','Pengumuman sekolah');annDialog=dlg;
  let index=0,touch=0;const render=()=>{if(!current()||!p04nItems().some(x=>x.id===entries[index].id&&x.revision===entries[index].revision)){p04nClosePoster();return;}const a=entries[index];dlg.dataset.annId=a.id;dlg.dataset.annRev=String(a.revision);dlg.innerHTML='<button class="p04n-close" type="button" aria-label="Tutup"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>'+(a.title?'<h2>'+esc(a.title)+'</h2>':'')+'<img alt="'+esc(a.title||'Poster pengumuman sekolah')+'" src="data:image/jpeg;base64,'+a.jpeg+'"><div class="p04n-pager"><button type="button" data-ann="-1" '+(entries.length<2?'disabled':'')+'>‹</button><span>'+(index+1)+' / '+entries.length+'</span><button type="button" data-ann="1" '+(entries.length<2?'disabled':'')+'>›</button></div><button type="button" class="p04n-suppress">Hentikan pengumuman untuk poster ini</button>';if(dlg.open&&!document.hidden)p04nSeenPoster(a);};
  const move=d=>{index=(index+d+entries.length)%entries.length;render();};
  dlg.addEventListener('click',ev=>{if(ev.target.closest('.p04n-close'))p04nClosePoster();else if(ev.target.closest('.p04n-suppress')){p04nSuppress(entries[index].id);entries.splice(index,1);if(!entries.length)p04nClosePoster();else{index%=entries.length;render();}}else if(ev.target.closest('[data-ann]'))move(Number(ev.target.closest('[data-ann]').dataset.ann));});
  dlg.addEventListener('touchstart',ev=>{touch=ev.changedTouches[0].clientX;},{passive:true});
  dlg.addEventListener('touchend',ev=>{const dx=ev.changedTouches[0].clientX-touch;if(Math.abs(dx)>50)move(dx<0?1:-1);},{passive:true});
  dlg.addEventListener('cancel',ev=>{ev.preventDefault();p04nClosePoster();});
  document.body.append(dlg);render();if(annDialog===dlg){dlg.showModal();if(!document.hidden)p04nSeenPoster(entries[index]);p04nPosterExpiry=setTimeout(p04nClosePoster,86400000-((Date.now()+8*3600000)%86400000));}
 }catch(_){/* Independent optional function; no auto retry or duplicate poster requests. */ p04nClosePoster();annShown=true;}
 finally{if(annRequest===ctl)annRequest=null;}
}

function p04Expired(){return !boot||!user||Date.now()<bootAt||performance.now()<bootMono||Date.now()-bootAt>=BOOT_DISPLAY_MAX_MS||performance.now()-bootMono>=BOOT_DISPLAY_MAX_MS;}
function p04Nav(){return [['home','house','Utama'],['notices','bell','Pengumuman'],['menu','grip','Menu']].map(([k,i,t])=>'<button data-act="p01:'+k+'" class="'+(parentPage===k?'active':'')+'"><i class="fa-solid fa-'+i+'"></i><span>'+t+'</span></button>').join('');}
function p04Side(open){
 const drawer=$('p04-drawer'),bg=$('p04-backdrop');if(!drawer||!bg)return;
 if(open&&(p04Expired()||proofBlocked||!boot?.children?.length))return;
 if(open){drawer.querySelector('#p04-drawer-user').textContent=boot.name||'Penjaga';drawer.querySelector('#p04-drawer-nav').innerHTML=modules.filter(([k])=>['schedule','links','notices'].includes(k)||k==='ko'&&boot.children.some(c=>c.koEligible||c.choice)).map(([k,t,i])=>'<button type="button" data-act="p01:'+k+'" class="'+(parentPage===k?'active':'')+'"><i class="fa-solid fa-'+i+'"></i><span>'+esc(t)+'</span></button>').join('');}
 drawer.hidden=!open;bg.hidden=!open;if(document.querySelector){const main=document.querySelector('main');if(main)main.inert=open;$('p04-header').inert=open||busy;}if(!open){drawer.querySelector('#p04-drawer-user').textContent='';drawer.querySelector('#p04-drawer-nav').innerHTML='';}else $('p04-drawer-close')?.focus?.();
}
function p04Locked(){if(!p06Approved(boot)){$('view').hidden=false;$('view').innerHTML='<section class="panel"><h2>Semakan akses diperlukan</h2><p>Sila semak status permohonan.</p>'+button('Semak semula','refresh')+'</section>';p04Header();return;}const nav=p04Nav();$('view').hidden=false;$('view').innerHTML='<div class="p01 dashboard-v6"><div class="p01-layout"><nav class="p01-side">'+nav+'</nav><div class="p01-content"><section class="panel"><h2>Semakan akses diperlukan</h2><p>Sesi Google anda boleh dipulihkan tanpa log masuk semula jika akses masih sah.</p>'+button('Semak semula','refresh')+'</section></div></div><nav class="p01-bottom">'+nav+'</nav></div>';p04Header();}
function p04Header(){
 const n=$('p04-notifications');if(!n)return;
 const modern=!!(p06Approved(boot)&&(proofBlocked||!p04Expired())),inModule=modern&&(parentPage!=='home'||draft||activeChoice);
 document.body.classList.toggle('p04-modern',modern);
 const links=$('p04-links');if(links)links.hidden=!user;
 n.hidden=!user;n.disabled=!modern||proofBlocked||!!draft||!!activeChoice;
 const badge=$('p04-unread');if(badge)badge.textContent=modern&&!proofBlocked?String(parentNotices().filter(x=>!seen.has(x.key)).length||''):'';
 const back=$('p04-back'),reload=$('p04-reload'),profile=$('p04-profile'),display=$('p04-display'),title=$('p04-title');
 document.body.classList.toggle('p13ui-schedule-page',modern&&parentPage==='schedule'&&!draft&&!activeChoice);
 if(back)back.hidden=!inModule;
 if(reload){reload.hidden=!inModule||!!draft||!!activeChoice;reload.disabled=!!p03Request||!!p12Request||proofBlocked;}
 if(profile)profile.hidden=!!inModule&&!draft&&!activeChoice;
 if(display)display.hidden=!modern||!!inModule;
 if(title)title.textContent=modern?(draft?'Pendaftaran keluarga':activeChoice?'Kokurikulum':parentPage==='home'?'SeMAKMUR I-System':parentPage==='menu'?'Menu':modules.find(m=>m[0]===parentPage)?.[1]||'Portal Penjaga'):'SeMAKMUR';
 const sub=$('p04-subtitle');if(sub)sub.hidden=modern;
}
// R3: expiry is a privacy boundary, not a navigation reset. RAM is a quarantined
// candidate until the backend verifies the current relationship and exact schedule version.
function p04Quarantine(){
 p06r41Letter=null;p06r3AttError.clear();p06r3Edit='';p04aState=null;p06Month=null;
 if(!p04nLocal()||!p06Approved(boot)){p06r3AttCache.clear();p14MonthCache.clear();p04aPendingRequest=null;}
 if(!p06Approved(boot)){$('view').hidden=false;$('view').innerHTML='<section class="panel"><h2>Semakan status permohonan</h2><p>Akses dashboard hanya selepas pengesahan sekolah.</p></section>';$('p04-proof').hidden=false;return;}
 $('view').hidden=false;$('view').innerHTML='<div class="p01 dashboard-v6"><div class="p01-layout"><nav class="p01-side" inert>'+p04Nav()+'</nav><div class="p01-content" aria-busy="true"></div></div><nav class="p01-bottom" inert>'+p04Nav()+'</nav></div>';
 $('p04-proof').hidden=false;
}
function expireDashboard(){
 if(!user)return false;if(!boot)return true;if(!p04Expired())return false;
 if(!proofBlocked){proofScroll=window.scrollY||0;proofBlocked=true;window.FiDialogCore?.cancel();$('p04-display-dialog')?.close();p04Side(false);p04nClosePoster();clearTimeout(bootExpiry);bootExpiry=null;
  p13Ram.clear();p12Request?.abort();p12Request=null;p12Proof=null;p03Request?.abort();p03Request=null;p03Progress?.close();p03Progress=null;
  // Drafts may contain expired class leases / permissions. Discard, never replay.
  if(!busy){draft=null;activeChoice=null;}else p04ExpiredWhileBusy=true;
  p04Quarantine();p04Header();
 }
 $('p04-proof').hidden=false;return true;
}
function p04Recover(){
 if(!user||busy||document.hidden||(!proofBlocked&&!p04Expired())||proofRetry||p06Renewing)return;
 if(p04RecoveryAt&&Date.now()-p04RecoveryAt<30000)return;
 p04RecoveryAt=Date.now();proofRetry=true;
 const e=epoch;document.body.classList.add('p13ui-recovering');void run('Menyemak akses…',async()=>{try{await refresh(e,true);}finally{if(e===epoch){proofRetry=null;document.body.classList.remove('p13ui-recovering');}}});
}
async function refresh(e=epoch,targeted=false,silent=false){
 const old=targeted?boot:null,ram=targeted?p03Week:null,uid=user?.uid;
 const wasApproved=p06Approved(boot),wasBlocked=proofBlocked;
 const previousAttendance=p04aState,previousDate=p04aSelectedDate,previousMonth=JSON.stringify(p06Month);
 if(!uid)return;
 if(!silent){p04nClosePoster();clearTimeout(bootExpiry);bootExpiry=null;clearTimeout(p06RenewTimer);}
 if(targeted&&!silent){proofBlocked=true;p04Quarantine();p04Header();}
 else if(!targeted){p03Clear();boot=null;bootAt=0;bootMono=0;activeChoice=null;draft=null;p04ExpiredWhileBusy=false;p04ResumeSchedule=false;proofBlocked=false;p04Locked();}
 const at=Date.now(),mono=performance.now();
 const disk=p04nLocal()?null:p04nRead(uid),cached=p04nLocal()?null:ram&&ram.version?ram:disk;
 if(p04nLocal())try{localStorage.removeItem(P04N_CACHE);}catch(_){}
 const wantedYear=parentPage==='schedule'?(p13Year||p04nDate().slice(0,4)):p04nDate().slice(0,4);
 const data=p04nLocal()?{r13ui2:true,r13ui3:true,r13ui4:true,r13Year:wantedYear,...(targeted&&parentPage==='attendance'&&p06Att==='report'&&p04aSelectedDate&&p04aSelectedDate!==p04nDate()?{r13AttDate:p04aSelectedDate}:{}),...(p12Digest&&p12State?.year===wantedYear&&p12State.today===p04nDate()?{r13Digest:p12Digest}:{}),...(!annShown&&!targeted?{posterHints:p04nHints(),suppressedPosterIds:p04nSuppressed()}: {})}:null;
 if(data?.posterHints){while(JSON.stringify(data).length>22000&&data.posterHints.length)data.posterHints.shift();}
 console.info('[PARENT-P04-R4]',JSON.stringify({op:targeted?'targeted-access':'bootstrap-cache',result:cached?'CANDIDATE':'NO_CACHE'}));
 let res;try{try{res=await api('parentBoot',data?{data}:{});}catch(err){if(!silent&&data?.r13ui2&&e===epoch&&user?.uid===uid&&/Respons mengambil masa terlalu lama/.test(String(err?.message||''))){const {r13ui2,r13ui3,r13ui4,r13AttDate,r13Year,r13Digest,...light}=data;res=await api('parentBoot',{data:light});}else throw err;}}catch(err){if(silent&&!p04Expired()&&!/^(PARENT-AUTH(?:-TEMPORARY)?:|PARENT-UAT:|PARENT-SECURITY:|PARENT-MAINTENANCE:|Tiada anak jagaan)/.test(String(err?.message||'')))return;if(e===epoch&&user?.uid===uid){p04nPurge();p03Clear();p04aClear();boot=null;bootAt=0;bootMono=0;draft=null;activeChoice=null;selectedChild='';proofBlocked=true;$('view').innerHTML='';$('p04-proof').hidden=false;p04Header();}throw err;}
 if(e!==epoch||user?.uid!==uid)return;
 if(silent&&(boot!==old||busy||proofRetry||draft||activeChoice||p03Request||p12Request||annRequest||annDialog||(parentPage==='schedule'?(p13Year||p04nDate().slice(0,4)):p04nDate().slice(0,4))!==wantedYear)){if(boot===old&&!p04Expired()){p06RenewAttemptAt=-1;p06ArmRenew(Math.max(0,BOOT_DISPLAY_MAX_MS-(Date.now()-bootAt)),e);}return;}
 const priorSchedule=p12State,priorDigest=p12Digest;
 const unchanged=silent&&JSON.stringify([old?.r13Profile,old?.ready,old?.year,old?.name,old?.children,old?.pending,old?.familyChildren,old?.koOpen,old?.onboarding,old?.catalog,old?.notifications])===JSON.stringify([res?.r13Profile,res?.ready,res?.year,res?.name,res?.children,res?.pending,res?.familyChildren,res?.koOpen,res?.onboarding,res?.catalog,res?.notifications]);
 clearTimeout(bootExpiry);clearTimeout(p06RenewTimer);boot=res;bootAt=at;bootMono=mono;if(p04nLocal()&&p12Request&&p12Request.proof!==boot){p12Request.abort();p12Request=null;}p04nOwner(uid);p04ReadSeen(uid);p03Week=null;
 const signature=x=>JSON.stringify([x?.year,(x?.children||[]).map(c=>[c.id,c.classId]).sort((a,b)=>a[0].localeCompare(b[0]))]);
 const same=old&&signature(old)===signature(boot),becameApproved=!wasApproved&&p06Approved(boot);
 if(silent&&(!same||!p06Approved(boot))){proofBlocked=true;p04Quarantine();p04Header();}
 p06AwaitingDecision=p06Waiting(boot);if(becameApproved)parentPage='home';
 if(!boot.children?.length||old&&!same){p12Clear();p04aClear();p06Month=null;p04nPurge();p04nOwner(uid);selectedChild='';draft=null;activeChoice=null;if(!boot.children?.length)parentPage='home';}
 if(boot.scheduleReceipt){try{const verifiedWeek=await p04nAccept(boot.scheduleReceipt,cached,uid,e);if(e!==epoch||user?.uid!==uid||boot!==res)return;p03Week=verifiedWeek;console.info('[PARENT-P04-R4]',JSON.stringify({op:'bootstrap-receipt',result:p03Week?(boot.scheduleReceipt.unchanged?'VERIFIED_PERSISTENT':'UPDATED'):'UNAVAILABLE'}));}catch(_){if(e===epoch&&user?.uid===uid){p03Week=null;try{localStorage.removeItem(P04N_CACHE);}catch(__){}}}}
 if(e!==epoch||user?.uid!==uid||boot!==res)return;
 if(p04Expired()){p04aClear();boot=null;proofBlocked=true;$('view').hidden=true;$('view').innerHTML='';$('p04-proof').hidden=false;throw Error('Pengesahan mengambil masa terlalu lama. Semak akses semula.');}
 uncertain=false;proofBlocked=false;p04ExpiredWhileBusy=false;p04RecoveryAt=0;
 let scheduleChanged=false;
 if(p04nLocal()){
  try{scheduleChanged=p12AcceptBoot(res.r13Receipt,same?priorSchedule:null,same?priorDigest:'',wantedYear);}
  catch(_){p12State=null;p12Proof=null;p12Digest='';p03Error='Jadual belum dapat disahkan.';scheduleChanged=true;}
  // Inline boot is the single schedule request. A failed projection remains an explicit empty state.
  if(res.r13Receipt)p06r2ScheduleAttempt=String(epoch)+'|'+bootAt+'|'+p04nDate();
 }
 if(p04nLocal()&&p06Approved(boot)){
  p06r3AttPending.clear();
  if(same&&res.r13Attendance?.enabled===true&&p13AttendanceValid(res.r13Attendance,p04nDate()))p14RebindAttendance(old,res.r13Attendance);else{p06r3AttCache.clear();p14MonthCache.clear();}
  p13AcceptAttendance(res.r13Attendance,p04nDate());
  if(data?.r13AttDate&&res.r13Attendance?.enabled===true)p13AcceptAttendance(res.r13SelectedAttendance,data.r13AttDate);
  if(parentPage==='attendance'&&p06Att!=='history'){
   if(p06Att==='today')p04aSelectedDate=p04nDate();
   p04aState=p06r3Cached(p04aSelectedDate||p04nDate());
  }else if(parentPage==='attendance'&&p06Att==='history')p06Month=p14MonthCache.get(p14MonthKey(p14MonthSelected,selectedChild))?.value||null;
 }
 $('p04-proof').hidden=true;
 const left=Math.max(0,BOOT_DISPLAY_MAX_MS-Math.max(Date.now()-at,performance.now()-mono));
 bootExpiry=setTimeout(()=>{if(e===epoch){expireDashboard();if(!document.hidden&&!busy&&(p06AwaitingDecision||p06Waiting(boot)||p06Approved(boot)))p04Recover();}},left);
 $('view').hidden=false;
 if(!unchanged||!same||wasBlocked||scheduleChanged&&parentPage==='schedule'||parentPage==='attendance'&&(p06Att!=='history'&&JSON.stringify(previousAttendance)!==JSON.stringify(p04aState)||p06Att==='history'&&previousMonth!==JSON.stringify(p06Month))||proofBlocked||!(p04nLocal()?p12Valid():p04WeekValid())&&parentPage==='schedule'||(ram?.version||'')!==(p03Week?.version||'')){const formDraft=same&&!wasBlocked&&previousDate===p04aSelectedDate?p14CaptureForm():null;dashboard();p14RestoreForm(formDraft);}else p04Header();
 if(parentPage==='home'&&p04nLocal()){p06r2UpdateToday();queueMicrotask(p06r2HomeSchedule);}else if(parentPage==='schedule'&&p04nLocal()&&!busy)p12MaybeNotice();
 if(targeted&&same&&!silent)window.scrollTo?.(0,proofScroll);
 p06ArmRenew(left,e);
 if((!targeted||becameApproved)&&!annShown&&parentPage==='home'&&p06Approved(boot)){$('loading').hidden=true;await p04nMaybePoster();if(e!==epoch||user?.uid!==uid)return;}
 p06ResumeAtt=!silent&&parentPage==='attendance'&&p06Att!=='history'&&(!p04aState||p04aPendingRequest)&&p06Approved(boot);
 if(silent&&parentPage==='attendance'&&p06Att!=='history'&&!p04aState&&!p06r3AttError.has(p06r3AttKey(p04aSelectedDate))&&!busy)void p04aRead(false);
 p04ResumeSchedule=parentPage==='schedule'&&!!boot?.children?.length&&!(p04nLocal()?p12Valid():p04WeekValid())&&!res.r13Receipt;if(silent&&p04ResumeSchedule&&!busy){p04ResumeSchedule=false;void p03Open();}
 console.info('[PARENT-P04-R4]',JSON.stringify({op:targeted?'targeted-access':'boot',result:p04WeekValid()?'VERIFIED_SCHEDULE':'AUTHORIZED',ms:Math.round(performance.now()-mono),schedule:res.r13Receipt?.unchanged?'UNCHANGED':res.r13Receipt?.schedule?'FULL':'HOLD',attendance:res.r13Attendance&&!res.r13Attendance.unavailable?'INLINE':'HOLD'}));
}
function guardianSummary(){const children=family().filter(c=>c.guardians?.length);if(!children.length)return '';return '<section class="panel"><h2>Penjaga tambahan yang anda daftarkan</h2>'+children.map(c=>'<div class="child"><strong>'+esc(c.name)+'</strong>'+c.guardians.map(g=>'<p class="small">'+esc(g.name)+' · '+esc(g.email)+'<br>'+esc(g.status==='APPROVED'?(g.activated?'Akaun aktif':'Menunggu penerimaan Google'):statusMap[g.status]||g.status)+'</p>').join('')+'</div>').join('')+'</section>';}
function legacyDashboard(){if(!user){guest();return;}if(!boot?.ready){$('view').innerHTML='<section class="panel"><h1>Portal belum dibuka</h1><p>Pihak sekolah sedang menyediakan sesi pendaftaran. Sila cuba semula kemudian.</p>'+button('Semak semula','refresh')+'</section>';return;}
 const children=boot.children||[],pending=boot.pending||[],invited=pending.filter(r=>r.status==='INVITED');
 $('view').innerHTML='<div class="welcome"><h1>Selamat datang'+(boot.name?', '+esc(boot.name):'')+'</h1><p>Sesi '+esc(boot.year)+' · '+esc(user.email)+'</p></div>'+(!children.length&&!pending.length&&boot.onboarding?'<section class="panel"><h2>Daftar anak jagaan</h2><p>Seorang penjaga sahaja mengisi borang keluarga. Penjaga kedua boleh menggunakan akaun Google sendiri selepas pengesahan.</p>'+button('Mulakan pendaftaran','register')+'</section>':'')+
 (children.length?'<section><div class="row"><h2>Anak jagaan</h2>'+(boot.onboarding?button('Tambah anak','register','secondary'):'')+button('Tambah penjaga','addguardian','secondary')+'</div>'+children.map(c=>'<article class="child"><div class="row"><div><div class="child-name">'+esc(c.name)+'</div><p>'+esc(c.className)+'</p></div><span class="badge">Disahkan</span></div>'+(c.koEligible||c.choice?'<div class="row"><span>'+esc(c.choice?statusMap[c.choice.status]||'Pilihan dihantar':boot.koOpen?'Pendaftaran kokurikulum dibuka':'Pendaftaran kokurikulum belum dibuka')+'</span>'+(boot.koOpen&&c.koEligible&&c.choice?.status!=='REVIEWED'?button(c.choice?'Semak / ubah pilihan':'Daftar kokurikulum','choice:'+c.id):c.choice?button('Lihat pilihan','choice:'+c.id,'secondary'):'')+'</div>':'')+'</article>').join('')+'</section>':'')+
 (pending.length?'<section class="panel"><h2>Status permohonan</h2>'+pending.map(r=>'<div class="child"><strong>'+esc(r.label||'Permohonan penjaga')+'</strong><p>'+esc(statusMap[r.status]||'Menunggu semakan')+'</p>'+(r.status==='INVITED'?button('Terima akses penjaga','accept:'+r.id):'')+'</div>').join('')+'<div class="actions">'+button('Semak status semula','refresh','secondary')+(boot.onboarding?button('Daftar anak lain','register','secondary'):'')+((boot.familyChildren||[]).length&&!children.length?button('Tambah penjaga','addguardian','secondary'):'')+'</div></section>':'')+
 guardianSummary()+(!children.length&&!pending.length&&!boot.onboarding?'<section class="panel"><h2>Pendaftaran ditutup</h2><p>Hubungi Guru Kelas untuk bantuan.</p></section>':'')+'<section class="panel"><h2>Pemasangan aplikasi</h2><p class="small">Buka menu Chrome atau Safari dan pilih Tambah ke Skrin Utama / Pasang aplikasi.</p><p class="small">Jika e-mel Google berubah, daftar dengan akaun baharu dan minta Guru Kelas menyemak serta menarik balik akses akaun lama.</p></section>';
}

let parentPage='home',selectedChild='',seen=new Set(),noticeFilter='all';
const modules=[['attendance','e-Kehadiran','users','green'],['academic','e-PBD','book-open','blue'],['exam','e-Peperiksaan','clipboard-list','purple'],['schedule','e-Jadual Waktu','calendar-days','orange'],['calendar','e-Takwim','calendar-check','pink'],['ko','Kokurikulum','person-running','cyan'],['teacher','Guru Kelas','user','blue'],['links','Pautan Anak','link','green'],['notices','Pengumuman','bell','purple']];
const P03_DAYS=['Isnin','Selasa','Rabu','Khamis','Jumaat'];
let p12State=null,p12Proof=null,p12Tab='current',p12Notice=false,p12Request=null,p13Year='',p13View='auto',p12Digest='',p12NoticeKey='';
const p13Ram=new Map();
let p03Week=null,p03Day=p03MalaysiaDay(),p03Request=null,p03Error='',p03Progress=null;
function p03Clear(){p12Clear();p03Progress?.close();p03Progress=null;if(p03Request)p03Request.abort();p03Request=null;p03Week=null;p03Error='';}
function p03MalaysiaDay(){const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const d=new Date(date+'T12:00:00Z').getUTCDay();return d>=1&&d<=5?d-1:0;}
function p03Check(r){
 const bad=()=>{throw Error('Struktur atau versi jadual belum disahkan.');};
 const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 const minute=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 if(r?.build!=='PARENT-P03-FINAL'||!Array.isArray(r.children)||!Array.isArray(r.records)||!date(r.today)||!date(r.monday)||new Date(r.monday+'T12:00:00Z').getUTCDay()!==1||r.today<r.monday||Date.parse(r.today)-Date.parse(r.monday)>6*86400000||r.children.length>32||r.records.length>32)bad();
 const approved=new Map((boot?.children||[]).map(c=>[c.id,c.classId]));
 if(!r.children.length||r.children.length!==approved.size||new Set(r.children.map(c=>c.childId)).size!==r.children.length||r.children.some(c=>!approved.has(c.childId)||approved.get(c.childId)!==c.classId)){const e=Error('Hubungan atau kelas anak berubah. Semak semula dashboard.');e.p03ContextChanged=true;throw e;}
 const keys=new Set(r.children.map(c=>c.classId));
 if(new Set(r.records.map(c=>c.classId)).size!==r.records.length||r.records.length!==keys.size)bad();
 for(const c of r.records){
  if(!keys.has(c.classId)||!Array.isArray(c.days)||c.days.length!==5)bad();
  for(let i=0;i<5;i++){const d=c.days[i],expected=new Date(Date.parse(r.monday+'T12:00:00Z')+i*86400000).toISOString().slice(0,10);
   if(!d||d.date!==expected||typeof d.status!=='string'||typeof d.school!=='boolean'||typeof d.available!=='boolean'||typeof d.version!=='string'||!Array.isArray(d.rows)||d.rows.length>80||(!d.available&&(d.rows.length||d.version))||(d.available&&!d.version))bad();
   if(d.rows.some(s=>!s||!minute(s.start)||!minute(s.end)||s.start>=s.end||typeof s.subject!=='string'||!s.subject||s.subject.length>240||!['LESSON','PROGRAMME','REHAT','PERHIMPUNAN'].includes(s.kind)||!Array.isArray(s.teachers)||s.teachers.length>2||s.teachers.some(t=>typeof t!=='string'||t.length>160)))bad();
  }
 }
 return r;
}
function p04WeekValid(){
 if(!p03Week||p04Expired())return false;
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const weekday=new Date(today+'T12:00:00Z').getUTCDay();
 const monday=new Date(Date.parse(today+'T12:00:00Z')-((weekday+6)%7)*86400000).toISOString().slice(0,10);
 return p03Week.monday===monday;
}
async function p03Open(force=false,keepHome=false){
 if(p04nLocal())return p12Open(force,keepHome);
 if(expireDashboard()||!boot?.children?.length||busy)return;
 if(!keepHome)parentPage='schedule';
 if(p03Request){if(!keepHome)dashboard();return;}
 if(!force&&p04WeekValid()){if(keepHome)p06r2UpdateToday();else dashboard();console.info('[PARENT-P04]',JSON.stringify({op:'weekly-schedule',status:'VERIFIED_RAM',backendCalls:0}));return;}
 const cached=p03Week?.version?p03Week:p04nRead(user?.uid);
 p03Clear();
 // Request bound to verified boot context and principal, NOT to current module.
 const request=new AbortController(),ep=epoch,uid=user?.uid,proof=boot;
 if(!uid)return;p03Request=request;if(keepHome)p06r2UpdateToday();else dashboard();p03Progress=keepHome?null:window.FiDialogCore?.progress('Memuatkan jadual mingguan…');
 const current=()=>p03Request===request&&!request.signal.aborted&&ep===epoch&&user?.uid===uid&&boot===proof;
 const at=performance.now();
 try{
  const r=await window.FiParentBridge.request(user,'parentSchedule',cached&&p04nLocal()?{data:{scheduleVersion:cached.version}}:{}, {signal:request.signal});
  if(!current()||expireDashboard())return;
  p03Week=r.version?await p04nAccept(r,cached,uid,ep):p03Check(r);
  if(!current())return;
  if(!p04WeekValid()){p03Week=null;throw Error('Minggu jadual telah berubah. Semak jadual terkini.');}
  if(!p03Week.children.some(c=>c.childId===selectedChild))selectedChild=p03Week.children[0].childId;
  console.info('[PARENT-P04]',JSON.stringify({op:'weekly-schedule',status:r.unchanged?'VERIFIED_PERSISTENT':'OK',days:5,ms:Math.round(performance.now()-at),backendCalls:1}));
 }catch(err){
  if(!current())return;
  p03Week=null;
  if(err?.p03ContextChanged||/^(PARENT-AUTH(?:-TEMPORARY)?:|PARENT-UAT:|PARENT-SECURITY:|PARENT-MAINTENANCE:|Tiada anak jagaan)/.test(String(err?.message||''))){
   p04nPurge();p04nOwner(uid);p03Clear();clearTimeout(bootExpiry);boot=null;bootAt=0;bootMono=0;selectedChild='';draft=null;activeChoice=null;proofBlocked=true;$('view').innerHTML='';$('view').hidden=true;$('p04-proof').hidden=false;p04Header();msg(err?.message||'Akses perlu disahkan semula.',true);return;
  }
  p03Error=String(err?.message||'Jadual belum dapat dimuatkan.');if(parentPage==='schedule'&&window.FiDialogCore)void window.FiDialogCore.result('error','Jadual belum tersedia',p03Error);
  console.info('[PARENT-P04]',JSON.stringify({op:'weekly-schedule',status:'ERROR',ms:Math.round(performance.now()-at),backendCalls:1}));
 }finally{if(current()){p03Progress?.close();p03Progress=null;p03Request=null;if(parentPage==='schedule')dashboard();else if(parentPage==='home')p06r2UpdateToday();}}
}
function p04TeacherName(t){return /^(cikgu|guru)\s/i.test(t)?t:'Cikgu '+t;}
function p03Html(c){
 if(p04nLocal())return p12Html(c);
 if(p03Week&&!p04WeekValid())p03Clear();
 const head='<section class="p03-schedule">';
 const allowed=new Set(p03Week?p03Week.children.map(x=>x.childId):boot.children.map(x=>x.id));
 const child=boot.children.find(x=>x.id===c.id&&allowed.has(x.id))||boot.children.find(x=>allowed.has(x.id));
 const binding=p03Week?.children.find(x=>x.childId===child?.id);
 const d=p03Week?.records.find(x=>x.classId===binding?.classId)?.days[p03Day];
 const pick='<div class="p03-picker"><label for="p03-child">Pilih Anak</label><select id="p03-child">'+boot.children.filter(x=>allowed.has(x.id)).map(x=>'<option value="'+esc(x.id)+'" '+(x.id===child?.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></div><div class="p06r1-schedule-card"><div class="p06r1-bluehead"><strong>Jadual Waktu</strong><label for="p03-day">Pilih Hari:</label><select id="p03-day">'+P03_DAYS.map((x,i)=>'<option value="'+i+'" '+(i===p03Day?'selected':'')+'>' +x+'</option>').join('')+'</select></div>';
 const note=d&&!d.school?'<p class="p03-date">'+esc(d.status)+' — jadual rujukan, bukan sesi persekolahan</p>':'';
 const empty=t=>'<div class="p03-empty" role="status">'+esc(t)+'</div>';
 const rows=p03Request?empty('Memuatkan jadual mingguan…'):p03Error?empty(p03Error):!d?empty('Jadual belum dimuatkan.'):!d.available?empty('Jadual rasmi belum tersedia bagi kelas ini.'):!d.rows.length?empty(d.school?'Tiada waktu dijadualkan.':'Tiada jadual rujukan untuk hari ini.'):d.rows.map(s=>'<div class="p03-slot"><span class="p03-time">'+esc(s.start)+' – '+esc(s.end)+'</span><div><strong>'+esc(s.subject)+'</strong>'+(s.kind==='REHAT'||s.kind==='PERHIMPUNAN'?'':'<small>'+esc(s.teachers.map(p04TeacherName).join(' · ')||'Nama guru tidak tersedia')+'</small>')+'</div></div>').join('');
 return head+pick+note+'<div class="p03-list" aria-busy="'+Boolean(p03Request)+'">'+rows+'</div></div></section>';
}
function parentNotices(){return p04nItems().filter(a=>a.kind!=='POSTER_ONLY'&&(a.title||a.body)).map(a=>({key:'school:'+a.id+':'+a.revision,type:'school',title:a.title||'Makluman sekolah',body:[a.date,a.body].filter(Boolean).join(' · ')}));}
// R4 attendance: on-demand, account-scoped RAM only; no background query.
let p06r41Letter=null;
let p04aState=null,p04aSelectedDate='',p04aPendingRequest=null;
const p04aDateShift=(n)=>{const d=new Date(p04nDate()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const p06r3AttCache=new Map(),p06r3AttPending=new Map(),p06r3AttError=new Map();
const p14MonthCache=new Map();let p14MonthSelected='',p14Mode='daily',p14EndDate='',p14ReportSelected='';
const p14MonthKey=(month,id)=>p06r3AttKey('MONTH:'+month)+'|'+id;
function p14RebindAttendance(old,fresh){
 for(const [k,v] of p06r3AttCache){if(v.proof!==old||k!==p06r3AttKey(v.value.date)||fresh&&JSON.stringify(v.value.reasons)!==JSON.stringify(fresh.reasons))p06r3AttCache.delete(k);else v.proof=boot;}
 for(const [k,v] of p14MonthCache){if(v.proof!==old||k!==p14MonthKey(v.value.month,v.value.id))p14MonthCache.delete(k);else v.proof=boot;}
}
function p14TrimAttendance(){while(p06r3AttCache.size>24){const key=[...p06r3AttCache.keys()].find(k=>k!==p06r3AttKey(p04nDate()));if(!key)break;p06r3AttCache.delete(key);}}
function p14StoreAttendance(r,date){const key=p06r3AttKey(date);p06r3AttError.delete(key);p06r3AttCache.set(key,{proof:boot,at:Date.now(),value:{...r,date}});p14TrimAttendance();
 if(r.enabled===true)for(const child of r.children){const m=p14MonthCache.get(p14MonthKey(date.slice(0,7),child.id));if(m?.proof===boot&&Array.isArray(m.value.days)){const own=Number.isSafeInteger(child.revision)&&child.revision>0;const day={date,official:child.official,reported:!!child.reported,own,...(own?{evidence:!!child.evidence,type:child.type,code:child.code,reason:child.reason}:{})};m.value.days=m.value.days.map(d=>d.date===date?day:d);}}
 return p06r3AttCache.get(key).value;}


let p06r3Edit='';
const p06r3AttKey=date=>epoch+'|'+user?.uid+'|'+(boot?.year||'')+'|'+date+'|'+JSON.stringify((boot?.children||[]).map(c=>[c.id,c.classId]).sort((a,b)=>a[0].localeCompare(b[0])));
function p13ProfileClass(c){
 if(!p04nLocal())return c.className;
 const profile=boot?.r13Profile,year=p04nDate().slice(0,4);
 if(profile?.year!==year||!Array.isArray(profile.children)||profile.children.length!==boot.children.length||new Set(profile.children.map(x=>x.childId)).size!==boot.children.length||profile.children.some(x=>!boot.children.some(b=>b.id===x.childId)))return 'Penempatan belum tersedia';
 const b=profile.children.find(x=>x.childId===c.id);
 return b?.placement==='READY'&&typeof b.classId==='string'&&b.classId&&typeof b.className==='string'&&b.className?b.className:'Penempatan belum tersedia';
}
function p13AttendanceValid(r,date){return !!r&&!r.unavailable&&(r.enabled===false||r.enabled===true&&Array.isArray(r.children)&&Array.isArray(r.reasons)&&r.date===date&&r.children.length===boot.children.length&&new Set(r.children.map(x=>x.id)).size===r.children.length&&typeof r.writable==='boolean'&&r.children.every(x=>boot.children.some(c=>c.id===x.id)));}
function p13AcceptAttendance(r,date){
 const key=p06r3AttKey(date);
 for(const [k,v] of p06r3AttCache)if(v.proof!==boot)p06r3AttCache.delete(k);
 if(!p13AttendanceValid(r,date)){p06r3AttCache.delete(key);p06r3AttError.set(key,true);return false;}
 p14StoreAttendance(r,date);
 return true;
}
function p06r3Cached(date){const x=p06r3AttCache.get(p06r3AttKey(date));return x&&x.proof===boot&&!p04Expired()?x.value:null;}
async function p06r3Fetch(date,force=false){
 const key=p06r3AttKey(date),proof=boot,ep=epoch,owner=user?.uid;
 if(!force){const cached=p06r3Cached(date);if(cached)return cached;}
 if(p06r3AttPending.has(key))return p06r3AttPending.get(key);
 const task=(async()=>{try{const r=await api('parentAttendanceRead',{data:{date}});
 if(ep!==epoch||owner!==user?.uid||proof!==boot||p04Expired())return null;
 if(r.enabled!==false&&(r.enabled!==true||!Array.isArray(r.children)||!Array.isArray(r.reasons)||r.date!==date||r.children.length!==boot.children.length||new Set(r.children.map(x=>x.id)).size!==r.children.length||typeof r.writable!=='boolean'||r.children.some(x=>!boot.children.some(c=>c.id===x.id))))throw Error('Respons kehadiran tidak sah.');
 return p14StoreAttendance(r,date);
 }catch(err){if(ep===epoch&&proof===boot){p06r3AttError.set(key,true);while(p06r3AttError.size>4)p06r3AttError.delete(p06r3AttError.keys().next().value);}throw err;}})();
 p06r3AttPending.set(key,task);try{return await task;}finally{if(p06r3AttPending.get(key)===task)p06r3AttPending.delete(key);}
}
const p06r3OfficialLabels={PRESENT:'Hadir',ABSENT:'Tidak Hadir',UNRECORDED:'Belum direkodkan oleh guru',UNKNOWN:'Belum dapat disahkan',NON_SCHOOL:'Bukan hari persekolahan',FUTURE:'Tarikh akan datang'};
function p06r41Icon(x){return x?.official==='PRESENT'?'circle-check':x?.official==='ABSENT'?'circle-xmark':x?.reported?'clock':'calendar-days';}
function p06r3Status(r,x){if(r?.enabled!==false&&x?.reported&&['UNRECORDED','FUTURE'].includes(x.official))return 'Menunggu Pengesahan Guru';if(r?.enabled!==false&&x?.reasonRequired)return 'Makluman Diperlukan';return r?.enabled===false?'Modul belum diaktifkan oleh sekolah.':p06r3OfficialLabels[x?.official]||'Status belum tersedia';}
function p06r3HomeHtml(c){const date=p04nDate(),entry=p06r3AttCache.get(p06r3AttKey(date)),r=p06r3Cached(date)||(!p04Expired()&&entry?.proof===boot?entry.value:null),x=r?.children?.find(x=>x.id===c.id),failed=p06r3AttError.has(p06r3AttKey(date));
 if(!r)return p06Empty('calendar-days',failed?'Status belum dapat disahkan.':'Status kehadiran belum tersedia.');
 const status=r?p06r3Status(r,x):'Status belum dapat disahkan';
 return '<button type="button" class="fi-v6-info-card p01-note" data-act="'+(p06r3Cached(date)&&(x?.reasonRequired||x?.official==='ABSENT'&&['NO_EVIDENCE','CORRECTION'].includes(x?.evidenceReview))&&x?.editable?'p06r4-reminder':'p01:attendance')+'"><span class="fi-v6-info-icon action p06r41-status-'+p06r41Icon(x)+'"><i class="fa-solid fa-'+p06r41Icon(x)+'" aria-hidden="true"></i></span><span><strong>'+esc(status)+'</strong><small>'+esc(p06r2Date(date))+(x?.reported?' · Makluman diterima'+(x.type==='LATE'?' (Lewat)':''):'')+(r?' · Setakat '+new Date(p06r3AttCache.get(p06r3AttKey(date)).at).toLocaleTimeString('ms-MY',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kuala_Lumpur'}):'')+'</small>'+(x?.reasonRequired?'<small><strong>'+ (x.editable?'Maklumkan sebab ketidakhadiran':'Hubungi sekolah untuk makluman sebab')+'</strong></small>':x?.official==='ABSENT'&&x?.evidenceReview==='CORRECTION'?'<small><strong>Dokumen perlu pembetulan</strong></small>':x?.official==='ABSENT'&&x?.evidenceReview==='NO_EVIDENCE'?'<small>Dokumen belum diterima (jika diperlukan)</small>':'')+'</span></button>';}
function p06r3HomeUpdate(){const el=$('p06r3-home-att'),c=boot?.children?.find(c=>c.id===selectedChild);if(el&&c&&parentPage==='home'&&!p04Expired())el.innerHTML=p06r3HomeHtml(c);}
function p06r3HomeAttendance(){if(busy||document.hidden||!p04nLocal()||!p06Approved(boot)||p04Expired()||parentPage!=='home'||draft||activeChoice)return;const date=p04nDate(),key=p06r3AttKey(date);if(p06r3Cached(date)||p06r3AttError.has(key)||p06r3AttPending.has(key))return;void p06r3Fetch(date).catch(()=>{}).finally(()=>{p06r3HomeUpdate();p06r2HomeSchedule();});}
function p04aClear(){p14MonthCache.clear();p14MonthSelected='';p14Mode='daily';p14EndDate='';p14ReportSelected='';p06r41Letter=null;p06r3AttCache.clear();p06r3AttPending.clear();p06r3AttError.clear();p06r3Edit='';p04aState=null;p04aSelectedDate='';p04aPendingRequest=null;p06AttAt=0;}
function p06r2Button(t,act,icon,cls='primary'){return '<button type="button" class="'+cls+' p06r2-action" data-act="'+esc(act)+'"><i class="fa-solid fa-'+icon+'" aria-hidden="true"></i> '+esc(t)+'</button>';}
function p06r2Head(t,right=''){return '<div class="p06r1-bluehead p06r2-head"><strong>'+esc(t)+'</strong>'+right+'</div>';}
function p06r2Card(t,body,right=''){return '<section class="p06r1-schedule-card p06r2-card">'+p06r2Head(t,right)+'<div class="p06r2-body">'+body+'</div></section>';}
function p06r2Right(t){return '<div class="p06r2-right">'+t+'</div>';}
function p06r2Date(d){return String(d).split('-').reverse().join('/');}
function p14DateControls(date){
 const advance=p14Mode==='advance',end=p14EndDate&&p14EndDate>=date?p14EndDate:date;
 return '<nav class="p04-module-tabs p14-mode" aria-label="Tempoh makluman">'+[['daily','Makluman Harian','calendar-day'],['advance','Makluman Awal','calendar-plus']].map(([k,t,i])=>'<button type="button" data-act="p14-mode:'+k+'" class="'+(p14Mode===k?'active':'')+'" aria-pressed="'+(p14Mode===k)+'"><i class="fa-solid fa-'+i+'"></i> '+t+'</button>').join('')+'</nav><label>'+(advance?'Tarikh mula':'Tarikh')+'<input type="date" id="p04a-date" value="'+esc(date)+'" min="'+p04aDateShift(advance?1:-7)+'" max="'+p04aDateShift(advance?7:0)+'"></label>'+(advance?'<label>Tarikh akhir<input type="date" id="p14-end" value="'+esc(end)+'" min="'+esc(date)+'" max="'+p04aDateShift(7)+'"></label>':'');
}
function p14CaptureForm(){
 if(parentPage!=='attendance'||p06Att!=='report'||!$('p06r2-type'))return null;
 const read=id=>$(id)?.value||'';return {date:read('p04a-date'),end:read('p14-end'),child:selectedChild,type:read('p06r2-type'),code:read('p04a-code'),reason:read('p04a-reason'),kind:read('p04a-kind'),confirmed:!!$('p06-att-confirm')?.checked,ids:[...$('view').querySelectorAll('input[name="p04a-child"]:checked')].map(x=>x.value),file:$('p04a-file')};
}
function p14RestoreForm(d){
 if(!d||parentPage!=='attendance'||p06Att!=='report'||d.child!==selectedChild||$('p04a-date')?.value!==d.date||!$('p06r2-type'))return;
 const set=(id,value)=>{const el=$(id);if(el)el.value=value;};
 if([...$('p06r2-type').options].some(o=>o.value===d.type))set('p06r2-type',d.type);
 if([...($('p04a-code')?.options||[])].some(o=>o.value===d.code)){set('p04a-code',d.code);set('p04a-reason',d.reason);$('p04a-code').dispatchEvent(new Event('change'));}
 set('p04a-kind',d.kind);if($('p06-att-confirm'))$('p06-att-confirm').checked=d.confirmed;
 for(const el of $('view').querySelectorAll('input[name="p04a-child"]'))el.checked=d.ids.includes(el.value);
 if(d.file?.files?.length&&$('p04a-file')&&$('p06r2-type').value!=='LATE'){$('p04a-file').replaceWith(d.file);p06r41FileState();}p06r4LateFields();p14FormControls();
}
function p14FormControls(){
 const pending=p06r3AttPending.has(p06r3AttKey(p04aSelectedDate||p04nDate()))||!p06r3Cached(p04aSelectedDate||p04nDate())||p04aState!==p06r3Cached(p04aSelectedDate||p04nDate()),range=p14Mode==='advance'&&p14EndDate>p04aSelectedDate;
 for(const a of ['p04a-save','p04a-letter']){const el=$('view').querySelector('button[data-act="'+a+'"]');if(el)el.disabled=pending||!!p04aPendingRequest||(a==='p04a-letter'&&range);}
 const letter=$('p06r4-letter');if(letter)letter.hidden=range||$('p06r2-type')?.value==='LATE';
}
function p14ReportDate(date){p14ReportSelected=date;p06r3Edit='';p04aSelectedDate=date;p14Mode=date>p04nDate()?'advance':'daily';p14EndDate=date;p04aState=p06r3Cached(date);dashboard();if(!p04aState)void p04aRead(false);}
function p14Provisional(date){const base=p06r3Cached(p04nDate());if(!base?.enabled||!Array.isArray(base.reasons))return null;return {enabled:true,date,calendarState:'PENDING',writable:true,provisional:true,reasons:base.reasons,children:boot.children.map(c=>({id:c.id,editable:true,official:'UNKNOWN',reported:false}))};}
function p14SnapshotStamp(date){const entry=p06r3AttCache.get(p06r3AttKey(date));return entry&&entry.proof===boot?'<p class="small">Setakat '+esc(new Date(entry.at).toLocaleString('ms-MY',{timeZone:'Asia/Kuala_Lumpur'}))+'</p>':'';}
function p04aHtml(){
 p06r41Letter=null;
 if(!p04nLocal())return p06Empty('calendar-days','Modul belum tersedia.');
 const date=p06Att==='today'?p04nDate():p04aSelectedDate||p04nDate(),verified=p06r3Cached(date),range=p06Att==='report'&&p14Mode==='advance'&&p14EndDate>date;
 const rangeHoliday=range&&verified?.enabled&&verified.calendarState==='NON_SCHOOL';
 const r=rangeHoliday?{...verified,writable:true,children:verified.children.map(c=>({...c,editable:!c.reported}))}:verified||(p06Att==='report'?p14Provisional(date):null);
 const tabs='<nav class="p04-module-tabs p06r1-att-tabs">'+[['today','Kehadiran','calendar-check'],['report','Makluman','file-lines'],['history','Rekod','folder-open']].map(([k,t,i])=>'<button type="button" data-act="p06-att:'+k+'" class="'+(p06Att===k?'active':'')+'" aria-pressed="'+(p06Att===k)+'"><i class="fa-solid fa-'+i+'" aria-hidden="true"></i> '+t+'</button>').join('')+'</nav>';
 if(p06Att==='history')return tabs+p06ChildPick()+p06MonthHtml();
 if(p06Att==='today'){const x=r?.date===p04nDate()?r.children?.find(x=>x.id===selectedChild):null;const labels={PRESENT:'Hadir',ABSENT:'Tidak hadir',UNRECORDED:'Belum disahkan',UNKNOWN:'Belum dapat disahkan',NON_SCHOOL:'Bukan hari persekolahan',FUTURE:'Tarikh akan datang'};return tabs+p06ChildPick()+p06r2Card('Kehadiran Hari Ini',p06Empty(p06r41Icon(x),x?p06r3Status(r,x):r?.enabled===false?'Modul belum diaktifkan oleh sekolah.':r?'Tiada rekod kehadiran.':p06r3AttError.has(p06r3AttKey(date))?'Status belum dapat disahkan.':'Memuatkan status kehadiran…')+(x?.reported?'<p class="small">Makluman diterima'+(x.type==='LATE'?' · Lewat':'')+'</p>':'')+p14SnapshotStamp(date)+p06r2Right(p06r2Button('Semak semula','p04a-read','rotate-right','secondary')+(r?.enabled?p06r2Button(x?.reported?'Lihat makluman':'Buat makluman','p06-att:report','file-lines'):' ')),'<span>'+esc(p06r2Date(p04nDate()))+'</span>');}
 const base=(p04aPendingRequest?p06r2Right(p06r2Button('Muat semula rekod','p04a-read','rotate-right','secondary')):'')+p14DateControls(date)+(verified&&p06r3AttError.has(p06r3AttKey(date))?p06Empty('circle-info','Semakan terkini belum berjaya.')+p06r2Right(p06r2Button('Cuba semula','p04a-read','rotate-right','secondary')):'');
 if(!r||!r.enabled||r.calendarState==='UNKNOWN'||r.calendarState==='NON_SCHOOL'&&!rangeHoliday)return tabs+p06ChildPick()+p06r2Card('Makluman Kehadiran',base+p06Empty('circle-info',!r?(p06r3AttError.has(p06r3AttKey(date))?'Status belum dapat disahkan.':'Polisi makluman belum tersedia.'):!r.enabled?'Modul belum diaktifkan oleh sekolah.':r.calendarState==='NON_SCHOOL'?'Bukan hari persekolahan.':r.calendarState==='UNKNOWN'?'Semakan Takwim belum dapat disahkan. Sila cuba semula.':'Tarikh di luar tempoh penghantaran yang dibenarkan.')+((!r&&p06r3AttError.has(p06r3AttKey(date))||r?.calendarState==='UNKNOWN')?p06r2Right(p06r2Button('Cuba semula','p04a-read','rotate-right','secondary')):''));
 const x=r.children.find(x=>x.id===selectedChild),available=x?.editable;
 const status=rangeHoliday?p06Empty('calendar-days','Hari bukan persekolahan dikecualikan daripada julat.'):r.provisional?(p06r3AttError.has(p06r3AttKey(date))?p06Empty('circle-info','Tarikh belum dapat disahkan.')+p06r2Right(p06r2Button('Cuba semula','p04a-read','rotate-right','secondary')):''):'<div class="fi-v6-info-card p01-note"><span class="fi-v6-info-icon action p06r41-status-'+p06r41Icon(x)+'"><i class="fa-solid fa-'+p06r41Icon(x)+'"></i></span><span><strong>'+esc(x?.reported&&!x.reasonRequired?'Makluman telah diisi':p06r3Status(r,x))+'</strong><small>'+esc(x?.reported?'Makluman diterima'+(x.type==='LATE'?' · Lewat':x.type==='ABSENT'?' · Tidak Hadir':'')+(['PRESENT','ABSENT'].includes(x.official)?' · Rekod guru: '+(x.official==='PRESENT'?'Hadir':'Tidak hadir'):''):'Tiada makluman penjaga')+'</small></span></div>';
 if((x?.reported&&!x.reasonRequired||x?.official==='PRESENT'||!r.writable)&&p06r3Edit!==date+'|'+selectedChild)return tabs+p06ChildPick()+p06r2Card('Makluman Kehadiran',base+status+p14SnapshotStamp(date)+(x?.evidenceReview?'<p class="small">Dokumen: '+esc(({VERIFIED:'Disahkan',CORRECTION:'Perlu pembetulan',PENDING:'Menunggu semakan',NO_EVIDENCE:'Tiada bukti'})[x.evidenceReview]||'Belum disahkan')+'</p>':'')+(x.reported?'<dl class="p06r41-detail"><dt>Jenis Makluman</dt><dd>'+esc(x.type==='LATE'?'Lewat':x.type==='ABSENT'?'Tidak Hadir':'Makluman diterima')+'</dd>'+(x.code?'<dt>Sebab</dt><dd>'+esc(r.reasons.find(y=>y.code===x.code)?.label||x.code)+'</dd>':'')+(x.reason?'<dt>Keterangan tambahan</dt><dd>'+esc(x.reason)+'</dd>':'')+'</dl>':'')+(x.generatedLetter?p06r2Right(p06r2Button('Muat turun surat PDF','p06r41-final','download','secondary')):'')+(available&&(x.reported||x.official!=='PRESENT')?p06r2Right(p06r2Button(x.reported?'Pinda / tambah bukti':'Buat makluman','p06r3-edit','file-lines','secondary')):p06Empty('circle-info','Hubungi sekolah untuk pindaan.')));

 if(!available)return tabs+p06ChildPick()+p06r2Card('Makluman Kehadiran',base+p06Empty('circle-info','Makluman tidak boleh dipinda. Hubungi sekolah.'));
 const children=r.children.filter(c=>c.editable&&(!c.reported||c.id===selectedChild&&(p06r3Edit===date+'|'+selectedChild||c.reasonRequired))).map(y=>{const c=boot.children.find(z=>z.id===y.id);return c?'<label class="p06r2-check"><input type="checkbox" name="p04a-child" value="'+esc(y.id)+'" '+(y.id===selectedChild?'checked':'')+'> '+esc(c.name)+'</label>':'';}).join('');
 return tabs+p06ChildPick()+p06r2Card('Makluman Kehadiran',base+status+'<fieldset id="p06r4-children" class="p06r2-fieldset"><legend>Anak terlibat</legend>'+children+'</fieldset><label>Jenis Makluman<select id="p06r2-type">'+(p14Mode==='advance'?'':'<option value="LATE" '+(x.type==='LATE'&&!x.reasonRequired?'selected':'')+'>Lewat</option>')+'<option value="ABSENT" '+(x.type!=='LATE'||x.reasonRequired?'selected':'')+'>Tidak Hadir</option></select></label><div id="p06r4-absent-fields" '+(x.type==='LATE'&&!x.reasonRequired?'hidden':'')+'><label>Sebab<select id="p04a-code"><option value="">Pilih sebab</option>'+r.reasons.map(v=>'<option value="'+esc(v.code)+'" '+(x.code===v.code?'selected':'')+'>'+esc(v.label)+'</option>').join('')+'</select></label><label id="p06r2-detail" '+(!x.code?'hidden':'')+'>Keterangan tambahan ('+(r.reasons.find(v=>v.code===x.code)?.detailRequired?'wajib':'pilihan')+')<textarea id="p04a-reason" maxlength="300" rows="3">'+esc(x.reason||'')+'</textarea></label><label>Jenis bukti<select id="p04a-kind"><option value="MC">Sijil sakit (MC)</option><option value="SURAT">Surat / bukti penjaga</option></select></label><div class="p06r41-upload"><label for="p04a-file">Muat naik dokumen bukti</label><input class="p06r41-file-input" id="p04a-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"><label class="p06r41-file-button" for="p04a-file"><i class="fa-solid fa-upload" aria-hidden="true"></i> Pilih fail</label><span id="p06r41-file-name" role="status">Tiada fail dipilih</span><button type="button" class="secondary" id="p06r41-file-clear" hidden>Buang fail</button></div><p class="small">PDF maksimum 90 KB; imej dikecilkan automatik. Bukti boleh dilengkapkan dalam tempoh polisi sekolah. Rekod rasmi disahkan oleh guru.</p><label class="p06r2-check"><input type="checkbox" id="p06-att-confirm"> Saya mengesahkan makluman ini benar.</label><div id="p06r41-letter-panel" hidden></div></div>'+p06r2Right('<span id="p06r4-letter" '+(x.type==='LATE'&&!x.reasonRequired?'hidden':'')+'>'+p06r2Button('Jana Surat Rasmi (Pilihan)','p04a-letter','file-lines','secondary')+'</span>'+p06r2Button('Hantar','p04a-save','paper-plane')));
}
function p06MonthHtml(){const m=p06Month,month=m?.month||p14MonthSelected||p04nDate().slice(0,7);const rows=m?.enabled&&m.id===selectedChild?m.days:null;const names={PRESENT:'Hadir',ABSENT:'Tidak hadir',UNRECORDED:'Belum disahkan',UNKNOWN:'Belum dapat disahkan',NON_SCHOOL:'Bukan hari persekolahan'};const count=k=>rows.filter(x=>x.official===k).length;return '<section class="p06r1-schedule-card p06r2-card">'+p06r2Head('Rekod Bulanan')+'<div class="p06r2-body"><label>Bulan<input type="month" id="p06-month" value="'+esc(month)+'" max="'+p04nDate().slice(0,7)+'"></label>'+p06r2Right(p06r2Button('Semak bulan','p06-month','calendar-check','secondary'))+(rows?.length?'<p class="small">Setakat '+esc(new Date(p14MonthCache.get(p14MonthKey(month,selectedChild))?.at||Date.now()).toLocaleString('ms-MY',{timeZone:'Asia/Kuala_Lumpur'}))+'</p><p>Hadir: '+count('PRESENT')+' · Tidak hadir: '+count('ABSENT')+' · Belum disahkan: '+(count('UNKNOWN')+count('UNRECORDED'))+'</p><div class="p06r1-linkrows">'+rows.map(x=>'<article><div><strong>'+esc(x.date)+'</strong><small>'+esc(names[x.official]||'Belum disahkan')+(x.reported?' · Makluman diterima':'')+(x.reported&&x.own?' · '+(x.evidence?'Bukti diterima':'Tiada bukti dilampirkan'):'')+'</small>'+(x.official==='ABSENT'&&!x.reported&&x.date>=p04aDateShift(-7)?p06r2Button('Maklumkan','p14-overdue:'+x.date,'file-lines','secondary'):'')+(x.own&&x.reason?'<details><summary>Butiran makluman</summary><p>'+esc(x.reason)+'</p></details>':'')+'</div></article>').join('')+'</div>':p06Empty('calendar-days',m?.enabled===false?'Modul belum diaktifkan oleh sekolah.':Array.isArray(rows)?'Tiada rekod bagi bulan ini.':'Pilih bulan untuk melihat rekod.'))+'</div></section>';}
async function p06MonthRead(){const month=$('p06-month')?.value,id=selectedChild;if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month||'')||month>p04nDate().slice(0,7)||!p06Approved(boot)||p04Expired())return msg('Bulan tidak sah.',true);p14MonthSelected=month;const key=p14MonthKey(month,id),cached=p14MonthCache.get(key);if(cached?.proof===boot){p06Month=cached.value;dashboard();return;}await run('Menyemak rekod bulanan…',async e=>{const proof=boot,r=await api('parentAttendanceRead',{data:{month,id}});if(e!==epoch||boot!==proof||p04Expired()||parentPage!=='attendance'||selectedChild!==id)return;if(r.enabled!==false&&(!r.enabled||r.month!==month||r.id!==id||!Array.isArray(r.days)||r.days.length>31||new Set(r.days.map(x=>x.date)).size!==r.days.length||r.days.some(x=>typeof x.date!=='string'||!x.date.startsWith(month+'-')||!['PRESENT','ABSENT','UNKNOWN','UNRECORDED','NON_SCHOOL'].includes(x.official)||!x.own&&('reason' in x||'evidence' in x))))throw Error('Respons rekod bulanan tidak sah.');p06Month={...r,month,id};p14MonthCache.set(key,{proof:boot,value:p06Month,at:Date.now()});while(p14MonthCache.size>6)p14MonthCache.delete(p14MonthCache.keys().next().value);dashboard();});}
async function p04aRead(force=true){
 const date=p06Att==='today'?p04nDate():p04aSelectedDate||p04nDate();if(!/^20\d{2}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date||date<p04aDateShift(-365)||date>p04aDateShift(7)||!p06Approved(boot)||p04Expired())return;
 force=force||!!p04aPendingRequest;const proof=boot,e=epoch,active=()=>e===epoch&&boot===proof&&!p04Expired()&&parentPage==='attendance'&&p06Att!=='history'&&(p06Att==='today'?p04nDate():p04aSelectedDate)===date;
 try{const task=p06r3Fetch(date,force);p14FormControls();const r=await task;if(!r||!active())return;if(!force&&p04aState===r&&!p04aPendingRequest)return;const keep=p14CaptureForm();p04aSelectedDate=date;p04aState=r;p06AttAt=Date.now();p04aPendingRequest=null;dashboard();p14RestoreForm(keep);}
 catch(_){if(active()){const keep=p14CaptureForm();p04aState=null;dashboard();p14RestoreForm(keep);}}
}

function p04aForm(){
 const date=$('p04a-date')?.value,verified=p04aState,rangeHoliday=p14Mode==='advance'&&p14EndDate>date&&verified?.calendarState==='NON_SCHOOL',r=rangeHoliday?{...verified,writable:true,children:verified.children.map(c=>({...c,editable:!c.reported}))}:verified,code=$('p04a-code')?.value,reason=$('p04a-reason')?.value.trim()||'',type=$('p06r2-type')?.value,ids=[...$('view').querySelectorAll('input[name="p04a-child"]:checked')].map(x=>x.value);
 if(!p06Approved(boot)||p04Expired()||verified!==p06r3Cached(date)||p06r3AttPending.has(p06r3AttKey(date))||!r?.enabled||r.writable!==true||r.date!==date||!ids.length||ids.length>8||!['LATE','ABSENT'].includes(type)||(type==='LATE'?ids.length!==1:!r.reasons.some(x=>x.code===code&&(ids.length===1||x.multi)&&(!x.detailRequired||reason))))throw Error('Semak tarikh, anak, sebab dan huraian. Sebab tertentu hanya untuk seorang anak.');
 const endDate=p14Mode==='advance'?(p14EndDate||date):date;
 if(endDate>date&&(type!=='ABSENT'||ids.length!==1||r.children.find(c=>c.id===ids[0])?.reported||endDate>p04aDateShift(7)))throw Error('Julat baharu hanya untuk seorang anak tanpa makluman bertindih.');
 return {date,...(endDate>date?{endDate}:{}),code:type==='LATE'?'':code,reason:type==='LATE'?'':reason,type,children:ids.map(id=>{const c=r.children.find(x=>x.id===id&&x.editable);if(!c)throw Error('Skop anak berubah. Semak semula.');return {id,revision:c.revision||0};})};
}
async function p04aFile(file,kind){
 if(!file)return null;
 if(file.size>20*1024*1024)throw Error('Fail asal melebihi 20 MB.');
 let blob=file,mime='application/pdf';
 if(file.type!=='application/pdf'){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Jenis fail tidak disokong.');
  const image=await createImageBitmap(file);try{let scale=Math.min(1,1400/Math.max(image.width,image.height)),c=document.createElement('canvas');
   for(let i=0;i<6;i++){c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(image,0,0,c.width,c.height);blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',Math.max(.45,.84-i*.07)));if(blob&&blob.size<=90000)break;scale*=.78;}
  }finally{image.close();}mime='image/jpeg';
 }
 if(!blob||blob.size>90000)throw Error('Bukti selepas pemprosesan melebihi 90 KB. Untuk PDF, kecilkan dahulu.');
 const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(',')[1]);reader.onerror=no;reader.readAsDataURL(blob);});
 return {kind,mime,data};
}
async function p04aSave(){
 if($('p06r2-type')?.value!=='LATE'&&!$('p06-att-confirm')?.checked)return msg('Sila sahkan makluman terlebih dahulu.',true);
 if(p04aPendingRequest)return msg('Penghantaran terdahulu belum disahkan. Guna Muat semula sebelum mengulang.',true);
 let data;try{data=p04aForm();}catch(e){return msg(e.message,true);}
 const file=data.type==='LATE'?null:$('p04a-file')?.files?.[0],kind=$('p04a-kind')?.value,owner=user?.uid,ep=epoch;
 const generated=p06r41Letter?.attached===true&&p06r41Letter.key===JSON.stringify(data)?p06r41Letter.relationships:null;
 if(p06r41Letter?.attached&&!generated)return msg('Maklumat berubah. Jana surat semula atau buang lampiran.',true);
 if(file&&generated)return msg('Pilih satu dokumen sahaja: surat rasmi atau fail sendiri.',true);
 if(file&&data.children.length>1)return msg('Bukti perlu dimuat naik seorang demi seorang.',true);
 if(!window.FiDialogCore||!await window.FiDialogCore.confirm('Makluman akan diterima untuk semakan guru.',{title:'Hantar makluman?'}))return;
 if(ep!==epoch||owner!==user?.uid||p04Expired()||busy)return;
 try{if(JSON.stringify(p04aForm())!==JSON.stringify(data)||generated&&p06r41Letter?.relationships!==generated||data.type!=='LATE'&&(!$('p06-att-confirm')?.checked||($('p04a-file')?.files?.[0]||null)!==(file||null)||$('p04a-kind')?.value!==kind))return msg('Maklumat berubah. Sahkan semula.',true);}catch(e){return msg(e.message,true);}
 await run('Menghantar makluman…',async e=>{const evidence=await p04aFile(file,kind);if(e!==epoch||p04Expired())return;
  const requestId=crypto.randomUUID();p04aPendingRequest=requestId;
  const r=await api('parentAttendanceSave',{requestId,data:{...data,evidence,...(generated?{letter:generated,letterConfirmed:true}:{})}});if(e!==epoch)return;
  if(data.endDate){
   if(r.saved!==true||r.date!==data.date||r.endDate!==data.endDate||!Array.isArray(r.dates)||!r.dates.length||r.dates.length>7||new Set(r.dates).size!==r.dates.length||r.dates.some(d=>typeof d!=='string'||d<data.date||d>data.endDate)||!Array.isArray(r.receipts)||r.receipts.length!==r.dates.length||r.dates.some(d=>!r.receipts.some(x=>x.date===d&&x.id===data.children[0].id&&x.revision===1)))throw Error('Simpanan julat belum disahkan. Semak rekod dahulu.');
   if(p04Expired())return;p04aPendingRequest=null;p06Month=null;
   for(const d of r.dates){const prior=p06r3Cached(d);if(prior?.enabled){const value={...prior,children:prior.children.map(c=>c.id===data.children[0].id?{...c,reported:true,revision:1,code:data.code,reason:data.reason,type:'ABSENT',evidence:evidence?{kind,mime:evidence.mime}:null,evidenceReview:evidence?'PENDING':'NO_EVIDENCE',reasonRequired:false}:c)};p14StoreAttendance(value,d);}else p06r3AttCache.delete(p06r3AttKey(d));}
   p14EndDate=r.dates[0];p14ReportSelected=r.dates[0];p04aSelectedDate=r.dates[0];p06r3Edit='';p04aState=p06r3Cached(p04aSelectedDate);dashboard();if(!p04aState)p06ResumeAtt=true;void window.FiDialogCore?.result('success','Makluman diterima',r.dates.length+' hari persekolahan. Rekod rasmi masih tertakluk kepada pengesahan guru.');return;
  }
  if(r.saved!==true||r.date!==data.date||!Array.isArray(r.receipts)||r.receipts.length!==data.children.length||data.children.some(c=>!r.receipts.some(x=>x.id===c.id&&x.revision===c.revision+1)))throw Error('Simpanan belum disahkan. Semak tarikh dahulu.');
  if(p04Expired())return;p04aPendingRequest=null;
  p04aState.children=p04aState.children.map(c=>{const v=r.receipts.find(x=>x.id===c.id);return v?{...c,reported:true,revision:v.revision,code:data.code,reason:data.reason,type:data.type,generatedLetter:!!generated||!evidence&&!!c.generatedLetter,evidence:generated?{kind:"SURAT",mime:"application/pdf"}:evidence?{kind,mime:evidence.mime}:c.evidence,reasonRequired:data.type==='LATE'&&c.official==='ABSENT',evidenceReview:data.type==='LATE'?undefined:generated||evidence||c.evidence?'PENDING':'NO_EVIDENCE'}:c;});
  p06r41Letter=null;p06Month=null;p06r3Edit='';p14StoreAttendance(p04aState,data.date);p04aState=p06r3Cached(data.date);p06AttAt=Date.now();dashboard();void window.FiDialogCore?.result('success','Makluman diterima','Rekod rasmi masih tertakluk kepada pengesahan guru.');
 });if(p04aPendingRequest&&ep===epoch&&parentPage==='attendance'&&!p04Expired())dashboard();
}
async function p06r41Final(){const x=p04aState?.children?.find(c=>c.id===selectedChild),date=p04aState?.date,proof=boot,id=selectedChild;if(!x?.generatedLetter||p04Expired())return;await run('Memuat turun surat rasmi…',async ep=>{const r=await api('parentAttendanceRead',{data:{date,letterFile:{id,revision:x.revision}}});if(ep!==epoch||proof!==boot||id!==selectedChild||p04Expired())return;if(r.id!==id||r.revision!==x.revision||r.evidence?.mime!=='application/pdf'||r.evidence?.kind!=='SURAT'||typeof r.evidence.data!=='string'||r.evidence.data.length>120000)throw Error('Surat belum dapat disahkan.');const bytes=Uint8Array.from(atob(r.evidence.data),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='Surat-Rasmi-Ketidakhadiran.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
async function p04aLetter(){
 if(p14Mode==='advance'&&p14EndDate>p04aSelectedDate)return msg('Surat jana automatik untuk satu tarikh sahaja. Pilih dokumen sendiri bagi julat.',true);
 let d;try{d=p04aForm();}catch(e){return msg(e.message,true);}
 if(d.type==='LATE')return;
 const panel=$('p06r41-letter-panel');if(!panel)return;
 p06r41Letter=null;panel.hidden=false;panel.innerHTML='<strong>Surat rasmi penjaga (pilihan)</strong><p class="small">Pilih hubungan sebenar bagi setiap anak. PDF draf boleh dimuat turun sebelum menghantar. Surat akhir dijana dengan masa pengesahan server apabila Hantar disahkan.</p>'+d.children.map(x=>{const c=boot.children.find(y=>y.id===x.id);return '<label>'+esc(c.name)+'<select data-letter-id="'+esc(x.id)+'"><option value="">Pilih hubungan</option><option value="IBU">Ibu</option><option value="BAPA">Bapa</option><option value="PENJAGA">Penjaga</option></select></label><button type="button" class="secondary" data-letter-download="'+esc(x.id)+'">Muat turun PDF draf</button>';}).join('')+'<div id="p06r41-preview"></div><button type="button" class="primary" id="p06r41-attach">Lampirkan Surat Ini</button><button type="button" class="secondary" id="p06r41-remove">Batal / Buang surat</button><p id="p06r41-letter-status" role="status"></p>';
 const key=JSON.stringify(d),ep=epoch,proof=boot;
 const current=()=>{try{return ep===epoch&&proof===boot&&!p04Expired()&&panel.isConnected&&JSON.stringify(p04aForm())===key;}catch(_){return false;}};
 const relations=()=>[...panel.querySelectorAll('[data-letter-id]')].map(e=>({id:e.dataset.letterId,relationship:e.value}));
 const preview=()=>{p06r41Letter=null;const p=$('p06r41-preview');p.textContent=relations().map(x=>{const c=boot.children.find(y=>y.id===x.id);return boot.name+'\nGuru Kelas '+c.className+', SK Segambut Makmur.\n\nTuan/Puan,\n\nMAKLUMAN KETIDAKHADIRAN MURID KE SEKOLAH\n\nDengan segala hormatnya, perkara di atas dirujuk.\n\n2. Saya, '+boot.name+', merupakan '+({IBU:'ibu',BAPA:'bapa',PENJAGA:'penjaga'}[x.relationship]||'[hubungan]')+' kepada '+c.name+' dari kelas '+c.className+', ingin memaklumkan bahawa anak jagaan saya tidak dapat hadir ke sekolah pada '+new Intl.DateTimeFormat('ms-MY',{weekday:'long',timeZone:'Asia/Kuala_Lumpur'}).format(new Date(d.date+'T12:00:00Z'))+', '+p06r2Date(d.date)+' atas sebab '+(p04aState.reasons.find(y=>y.code===d.code)?.label||d.code)+'. '+d.reason+'\n\n3. Sehubungan dengan itu, saya memohon agar pihak sekolah mengambil maklum mengenai ketidakhadiran anak jagaan saya pada tarikh tersebut.\n\n4. Saya mengesahkan bahawa maklumat yang dikemukakan adalah benar sepanjang pengetahuan saya.\n\nKerjasama dan perhatian pihak tuan/puan amat saya hargai.\n\nSekian, terima kasih.\n\nYang benar,\n'+boot.name+'\n\nPengesahan Penjaga: DRAF – tarikh, hari, masa MYT dan nombor rujukan ditetapkan selepas pengesahan penghantaran.\n\nSurat ini merupakan cetakan komputer dan tidak memerlukan tandatangan.';}).join('\n\n──────────\n\n');$('p06r41-letter-status').textContent='';p06r41FileState();};
 panel.querySelectorAll('[data-letter-id]').forEach(e=>e.addEventListener('change',preview));preview();
 $('p06r41-remove').onclick=()=>{p06r41Letter=null;panel.hidden=true;panel.textContent='';p06r41FileState();};
 $('p06r41-attach').onclick=async()=>{if(!current())return msg('Maklumat berubah. Jana semula surat.',true);const relationships=relations();if(relationships.some(x=>!x.relationship))return msg('Pilih hubungan setiap anak.',true);if(d.children.some(x=>p04aState.children.find(y=>y.id===x.id)?.evidence&&!p04aState.children.find(y=>y.id===x.id)?.generatedLetter))return msg('Dokumen sedia ada dikekalkan. Gunakan proses pindaan bukti biasa.',true);if($('p04a-file')?.files?.length)return msg('Buang fail sendiri sebelum melampirkan surat.',true);if(!await window.FiDialogCore?.confirm('Surat rasmi akan dijana dan dilampirkan selepas pengesahan penghantaran.',{title:'Lampirkan surat?'}))return;if(!current()||JSON.stringify(relationships)!==JSON.stringify(relations()))return;p06r41Letter={key,relationships,attached:true};$('p06r41-letter-status').textContent='Surat dipilih sebagai lampiran. Sahkan dan tekan Hantar.';p06r41FileState();};
 panel.querySelectorAll('[data-letter-download]').forEach(btn=>btn.onclick=async()=>{if(!current()||busy)return;const id=btn.dataset.letterDownload,relationship=relations().find(x=>x.id===id)?.relationship;if(!relationship)return msg('Pilih hubungan penjaga.',true);await run('Menjana PDF draf…',async()=>{const r=await api('parentAttendanceRead',{data:{date:d.date,letter:{id,revision:d.children.find(x=>x.id===id).revision,code:d.code,reason:d.reason,relationship}}});if(!current())return;if(r.draft!==true||r.id!==id||r.evidence?.kind!=='SURAT'||r.evidence.mime!=='application/pdf'||typeof r.evidence.data!=='string'||r.evidence.data.length>120000)throw Error('PDF belum dapat disahkan.');const bytes=Uint8Array.from(atob(r.evidence.data),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='Draf-Surat-Ketidakhadiran.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});});
}

// P06-R1: presentation only for approved dashboard; legacy pending portal unchanged.
let p06ToastTimer=null,p06Att='today',p06Month=null,p06ResumeAtt=false,p06AttAt=0;
function p13Loading(){return '<div class="p13ui-loading" role="status" aria-label="Memuatkan data"><div class="fi-r4-loader-mark" aria-hidden="true"></div><strong>SeMAKMUR</strong><span>Digital Dashboard</span><small>Menyelaraskan data...</small></div>';}
function p06Empty(icon,text){if(/^(Memuatkan|Sedang dimuatkan)/i.test(text))return p13Loading();return '<div class="p06r1-empty"><span><i class="fa-solid fa-'+icon+'" aria-hidden="true"></i></span><p>'+esc(text)+'</p></div>';}
function p06Toast(text){if(window.FiDialogCore?.toast){window.FiDialogCore.toast(text);return;}let el=$('p06r1-toast');if(!el){el=document.createElement('div');el.id='p06r1-toast';el.setAttribute('role','status');document.body.append(el);}el.textContent=text;el.hidden=false;clearTimeout(p06ToastTimer);p06ToastTimer=setTimeout(()=>{el.hidden=true;},3000);}
function p06ChildPick(){return '<label class="p06r1-childpick">Pilih anak<select id="p06-child">'+boot.children.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===selectedChild?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>';}
function p06Links(){const pending=boot.pending||[];return '<section class="fi-v6-info-section p06r1-guardian"><i class="fa-solid fa-circle-user" aria-hidden="true"></i><div><small>Profil penjaga</small><strong>'+esc(boot.name||'Penjaga')+'</strong><small>Sesi '+esc(boot.year)+'</small></div></section><section class="p06r1-schedule-card"><div class="p06r1-bluehead"><strong>Anak Jagaan</strong><span>'+boot.children.length+' anak</span></div><div class="p06r1-linkrows">'+boot.children.map(c=>'<article><i class="fa-solid fa-graduation-cap" aria-hidden="true"></i><div><strong>'+esc(c.name)+'</strong><small>'+esc(c.className)+'</small><small class="p06r1-verified"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Disahkan</small></div></article>').join('')+'</div></section><div class="actions p06r2-linkactions">'+(boot.onboarding?p06r2Button('Tambah Anak','register','user-plus'):'')+p06r2Button('Tambah Penjaga','addguardian','users','secondary')+'</div>'+(pending.length?'<section class="panel"><h2>Status permohonan</h2>'+pending.map(r=>'<div class="child"><strong>'+esc(r.label||'Permohonan penjaga')+'</strong><p>'+esc(statusMap[r.status]||'Menunggu semakan')+'</p>'+(r.status==='INVITED'?button('Terima akses penjaga','accept:'+r.id):'')+'</div>').join('')+button('Semak status semula','refresh','secondary')+'</section>':'')+guardianSummary()+'<p class="small">Semua permohonan tertakluk kepada pengesahan sekolah.</p>';}
function p06Ko(c){let text=c.choice?statusMap[c.choice.status]||'Pilihan dihantar':!c.koEligible?'Pendaftaran belum tersedia untuk murid ini.':!boot.koOpen?'Pendaftaran kokurikulum belum dibuka.':'Belum berdaftar dalam unit kokurikulum.';return p06ChildPick()+'<section class="fi-v6-info-section p06r1-ko">'+'<strong>'+esc(c.name)+'</strong><small>'+esc(c.className)+'</small>'+p06Empty('trophy',text)+(c.choice?button('Lihat pilihan','choice:'+c.id):boot.koOpen&&c.koEligible?button('Daftar','choice:'+c.id):'')+'</section>';}
function p06Navigate(next){p04Side(false);if(expireDashboard()){p04Recover();return;}if(!p06Approved(boot))return;if(['academic','exam','calendar','teacher'].includes(next)){parentPage=next;dashboard();return;}if(next==='attendance'&&!p04nLocal()){p06Toast('Modul ini belum tersedia.');return;}parentPage=next;if(next==='schedule'){p12Notice=true;p12NoticeKey='';p12Tab='current';p13Year='';p13View='auto';p03Day=p13DefaultDay();return p03Open();}if(next==='attendance'){p06Att=p04aPendingRequest?'report':'today';p06r3Edit='';p04aSelectedDate=p04aPendingRequest?p04aSelectedDate:p04nDate();p04aState=p06r3Cached(p04aSelectedDate);dashboard();if(!p04aState||p04aPendingRequest)return p04aRead(!!p04aPendingRequest);return;}dashboard();}
function p06Wizard(n){if(![1,2,3,4].includes(n)||p04Expired())return;const nodes=[...$('view').querySelectorAll('[data-p06-stage]')],cur=nodes.find(x=>!x.hidden);if(!cur||Math.abs(Number(cur.dataset.p06Stage)-n)>1)return;
 if(n>Number(cur.dataset.p06Stage)){try{const selected=[...$('view').querySelectorAll('input[name="p04a-child"]:checked')];if(!selected.length||$('p04a-date')?.value!==p04aState?.date)throw Error('Pilih anak dan semak tarikh terlebih dahulu.');if(n>=3){const d=p04aForm();if(n===4){const file=$('p04a-file')?.files?.[0];if(file&&d.children.length>1)throw Error('Bukti perlu dimuat naik seorang demi seorang.');$('p06-att-preview').textContent=d.date+' · '+d.children.map(x=>boot.children.find(c=>c.id===x.id)?.name||'').join(', ')+' · '+d.reason+(file?' · Dokumen dipilih':' · Tiada dokumen dilampirkan');$('p06-att-confirm').checked=false;}}}catch(e){return msg(e.message,true);}}
 for(const x of nodes)x.hidden=Number(x.dataset.p06Stage)!==n;$('p06-att-step').textContent='Langkah '+n+' / 4 · '+['','Pilih anak','Sebab','Dokumen','Semak dan hantar'][n];}
function p06AttTab(t){if(!['today','report','history'].includes(t)||busy)return;if(p04aPendingRequest&&t!=='report'){msg('Muat semula rekod Makluman dahulu.',true);return;}p06Att=t;p06r3Edit='';if(t==='today')p04aSelectedDate=p04nDate();else if(t==='report'){p04aSelectedDate=p14ReportSelected||p04nDate();p14Mode=p04aSelectedDate>p04nDate()?'advance':'daily';if(p14EndDate<p04aSelectedDate)p14EndDate=p04aSelectedDate;}if(t!=='history')p04aState=p06r3Cached(p04aSelectedDate);else p06Month=p14MonthCache.get(p14MonthKey(p14MonthSelected,selectedChild))?.value||null;dashboard();if(t!=='history'&&(!p04aState||p04aPendingRequest))return p04aRead(!!p04aPendingRequest);}

let p06r2ScheduleAttempt='';
function p06r2TodaySummary(c){
if(p04nLocal())return p13HomeSummary(c);
const today=p04nDate(),binding=p04WeekValid()?p03Week.children.find(x=>x.childId===c.id):null,dayRecord=binding?p03Week.records.find(x=>x.classId===binding.classId)?.days.find(x=>x.date===today):null;
const weekend=[0,6].includes(new Date(today+'T12:00:00Z').getUTCDay());
return dayRecord?.school===false?p06Empty('calendar-xmark',/BELUM|TAKWIM|PERTINDIHAN/i.test(dayRecord.status)?'Status persekolahan belum dapat disahkan.':/CUTI/i.test(dayRecord.status)?'Hari ini cuti sekolah.':'Hari ini bukan hari persekolahan.'):dayRecord?.available?dayRecord.rows.slice(0,3).map(r=>'<div class="p03-slot"><span class="p03-time">'+esc(r.start)+' – '+esc(r.end)+'</span><div><strong>'+esc(r.subject)+'</strong><small>'+esc(r.teachers.map(p04TeacherName).join(' · '))+'</small></div></div>').join('')||p06Empty('calendar-days','Tiada waktu dijadualkan.'):p06Empty('calendar-days',p03Request?'Memuatkan jadual…':p03Error?'Jadual waktu tidak dapat dimuatkan.':weekend?'Hari minggu. Semak Takwim bagi jadual ganti.':'Tiada jadual waktu tersedia.');
}
function p06r2UpdateToday(){const c=boot?.children?.find(x=>x.id===selectedChild),el=$('p06r2-today-slots');if(c&&el&&parentPage==='home'&&!p04Expired())el.innerHTML=p06r2TodaySummary(c);}
function p06r2HomeSchedule(){if(p04nLocal()){if(!busy&&!document.hidden&&p06Approved(boot)&&!p04Expired()&&parentPage==='home'&&!p12Request&&!draft&&!activeChoice&&(!p12Valid()||p12State.year!==p04nDate().slice(0,4))){const key=String(epoch)+'|'+bootAt+'|'+p04nDate();if(p06r2ScheduleAttempt!==key){p06r2ScheduleAttempt=key;void p12Open(false,true);}}return;}if(busy||document.hidden||!p06Approved(boot)||p04Expired()||parentPage!=='home'||(p04nLocal()&&!p06r3Cached(p04nDate())&&!p06r3AttError.has(p06r3AttKey(p04nDate())))||p04WeekValid()||p03Request||draft||activeChoice)return;const date=p04nDate(),weekday=new Date(date+'T12:00:00Z').getUTCDay();if(weekday===0||weekday===6)return;const key=String(epoch)+'|'+date+'|'+boot.children.map(c=>c.id+':'+c.classId).join('|');if(p06r2ScheduleAttempt===key)return;p06r2ScheduleAttempt=key;void p03Open(false,true);}
function dashboard(){if(!user)return guest();if(expireDashboard())return proofBlocked?undefined:p04Locked();p04Header();if(!p06Approved(boot))return legacyDashboard();const c=boot.children.find(x=>x.id===selectedChild)||boot.children[0];selectedChild=c.id;const notices=parentNotices();
const nav=p04Nav();
const displayClass=p13ProfileClass(c);
const scheduleSummary=p06r2TodaySummary(c);
const cards=modules.map(([k,t,i,col])=>`<button class="fi-v6-app-button app-${col}" data-act="p01:${k}"><i class="fa-solid fa-${i}"></i><span>${t}</span></button>`).join('');
const list=(items)=>items.length?items.map(n=>`<button class="fi-v6-info-card p01-note ${seen.has(n.key)?'':'unread'}" data-act="p01read:${esc(n.key)}"><span class="fi-v6-info-icon action"><i class="fa-solid fa-bell"></i></span><span><strong>${esc(n.title)}</strong><small class="p04n-note-body">${esc(n.body)}</small></span></button>`).join(''):p06Empty('bell','Tiada pengumuman terkini.');
let content='';if(parentPage==='menu'){content='<section class="p04-menu"><h2>Aplikasi</h2>'+modules.map(([k,t,i,col])=>'<button class="p04-menu-item" data-act="p01:'+k+'"><span class="p04-menu-icon app-'+col+'"><i class="fa-solid fa-'+i+'"></i></span><span>'+esc(t)+'</span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>').join('')+'</section>';}else if(parentPage==='home'){content=`<section class="fi-v6-hero"><div class="fi-v6-profile-card"><span class="fi-v6-profile-image"><i class="fa-solid fa-user"></i></span><div class="fi-v6-profile-text"><small>Profil anak · Pautan disahkan</small><strong>${esc(c.name)}</strong><em>${esc(displayClass)}</em></div></div><label class="p01-select">Pilih anak<select id="p01-child">${boot.children.map(x=>`<option value="${esc(x.id)}" ${x.id===c.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label></section>${p04nLocal()?'<section class="fi-v6-home-section fi-v6-info-section"><div class="fi-v6-section-line"><h2><i class="fa-solid fa-calendar-check"></i> Status Kehadiran</h2></div><div id="p06r3-home-att">'+p06r3HomeHtml(c)+'</div></section>':''}<section class="fi-v6-home-section fi-v6-shortcuts-section"><h2><i class="fa-solid fa-bolt"></i> Pautan Pantas</h2><div class="fi-v6-app-grid">${cards}</div></section><section class="fi-v6-home-section fi-v6-info-section"><div class="fi-v6-section-line"><h2><i class="fa-solid fa-bullhorn"></i> Pengumuman Terkini</h2>${button('Lihat semua','p01:notices','fi-v6-view-link')}</div>${list(notices.slice(0,3))}</section><section class="fi-v6-home-section fi-v6-info-section"><div class="fi-v6-section-line"><h2><i class="fa-solid fa-calendar-days"></i> Jadual Waktu Hari Ini</h2>${button('Lihat jadual','p01:schedule','fi-v6-view-link')}</div><div id="p06r2-today-slots">${scheduleSummary}</div></section>`;}
else if(parentPage==='links'){content=p06Links();}
else if(parentPage==='schedule'){content=p03Html(c);}
else if(parentPage==='attendance'){content=p04aHtml();}
else if(parentPage==='notices'){content=`<nav class="p04-module-tabs" aria-label="Penapis pengumuman">${['all','unread'].map(k=>`<button data-act="p04-tab:${k}" class="${noticeTab===k?'active':''}" aria-pressed="${noticeTab===k}"><i class="fa-solid fa-${k==='all'?'list':'envelope'}" aria-hidden="true"></i> ${k==='all'?'Semua':'Belum dibaca'}</button>`).join('')}</nav><section class="fi-v6-info-section">${list(noticeTab==='unread'?notices.filter(n=>!seen.has(n.key)):notices)}</section>`;}
else if(parentPage==='ko'){content=p06Ko(c);}
else{const mod=modules.find(m=>m[0]===parentPage);content=p06r2Card(mod?.[1]||'Maklumat',p06Empty(mod?.[2]||'circle-info','Maklumat belum tersedia.'));}

$('view').innerHTML=`<div class="p01 dashboard-v6"><div class="p01-layout"><nav class="p01-side" aria-label="Navigasi portal">${nav}</nav><div class="p01-content">${content}</div></div><nav class="p01-bottom" aria-label="Navigasi bawah">${nav}</nav></div>`;
$('p01-child')?.addEventListener('change',e=>{selectedChild=e.target.value;dashboard();});
$('p03-child')?.addEventListener('change',e=>{selectedChild=e.target.value;p13View='auto';dashboard();});
$('p13-year')?.addEventListener('change',e=>{if(!p12Valid()||!p12State.years.includes(e.target.value))return;p13Year=e.target.value;p13View='auto';p12Tab='current';p03Day=p13DefaultDay();void p12Open(true);});
$('p03-day')?.addEventListener('change',e=>{p03Day=Number(e.target.value);dashboard();});
$('p04a-date')?.addEventListener('change',()=>{const date=$('p04a-date')?.value;if(!date||p04aPendingRequest){if($('p04a-date'))$('p04a-date').value=p04aSelectedDate;return;}p14ReportDate(date);});
$('p14-end')?.addEventListener('change',e=>{p14EndDate=e.target.value||p04aSelectedDate;if(p14EndDate<p04aSelectedDate||p14EndDate>p04aDateShift(7))p14EndDate=p04aSelectedDate;e.target.value=p14EndDate;if(p06r3Cached(p04aSelectedDate)?.calendarState==='NON_SCHOOL'){const keep=p14CaptureForm();dashboard();p14RestoreForm(keep);}else p14FormControls();});

$('p06r2-type')?.addEventListener('change',()=>{p06r4LateFields();p14FormControls();});p06r4LateFields();p14FormControls();
$('p04a-code')?.addEventListener('change',e=>{const l=$('p06r2-detail');l.hidden=!e.target.value;if(l.firstChild?.nodeType===3)l.firstChild.textContent='Keterangan tambahan ('+(p04aState?.reasons?.find(x=>x.code===e.target.value)?.detailRequired?'wajib':'pilihan')+')';});
$('p06-child')?.addEventListener('change',e=>{if(!boot.children.some(c=>c.id===e.target.value))return;selectedChild=e.target.value;p06Month=p14MonthCache.get(p14MonthKey(p14MonthSelected,selectedChild))?.value||null;p06r3Edit='';dashboard();});if(parentPage==='home')queueMicrotask(()=>{p06r2HomeSchedule();p06r3HomeAttendance();});}

function receipt(title,detail){activeChoice=null;p04Header();if(window.FiDialogCore)void window.FiDialogCore.result('success',title,detail);window.scrollTo?.(0,0);$('view').innerHTML='<section class="panel"><h1>'+esc(title)+'</h1><p>'+esc(detail)+'</p>'+button('Lihat dashboard dan status','refresh')+'</section>';}
const family=()=>boot?.familyChildren||boot?.children||[];
function existingHtml(d){return family().map((c,i)=>'<label><input type="checkbox" id="existing-'+i+'" '+(d.existing.includes(c.id)?'checked':'')+'>'+esc(c.name)+' · '+esc(c.className)+(c.status==='PENDING'?' (menunggu pengesahan)':'')+'</label>').join('');}
function collect(){if(!draft)return;if(step===1){draft.name=$('pname')?.value||draft.name;draft.secondName=$('sname')?.value||'';draft.secondEmail=$('semail')?.value||'';if(!draft.secondEmail)draft.existing=[];}if(step===2){draft.existing=family().filter((c,i)=>$('existing-'+i)?.checked).map(c=>c.id);if(!draft.addGuardian)draft.groups.forEach((g,i)=>g.selected=g.selected.map((_,j)=>$('pick-'+i+'-'+j)?.value||''));}}
function selected(){const existing=draft.existing.map(id=>({id,name:family().find(c=>c.id===id)?.name,className:family().find(c=>c.id===id)?.className,existing:true}));if(draft.addGuardian)return existing;return [...existing,...draft.groups.flatMap(g=>g.selected.filter(Boolean).map(key=>({lease:g.lease,key,name:g.pupils.find(p=>p.key===key)?.name,className:g.className})))];}
function startForm(addGuardian=false){if(!addGuardian&&!boot.onboarding)return msg('Pendaftaran baharu ditutup. Hubungi Guru Kelas.',true);draft={name:boot.name||user.displayName||'',secondName:'',secondEmail:'',groups:[],existing:[],addGuardian,requestId:crypto.randomUUID()};step=1;form();}
function groupHtml(g,i){return '<div class="child"><div class="row"><h3>'+esc(g.className)+'</h3>'+button('Buang kelas','removegroup:'+i,'danger')+'</div><p class="small">Pilih semua anak di kelas ini sebelum hantar. Kod dibuka selama 30 minit sahaja.</p>'+g.selected.map((key,j)=>'<div class="row"><label style="flex:1">Nama anak '+(j+1)+'<select id="pick-'+i+'-'+j+'"><option value="">Pilih nama murid</option>'+g.pupils.map(p=>'<option value="'+esc(p.key)+'" '+(p.key===key?'selected':'')+(p.ambiguous?' disabled':'')+'>'+esc(p.name)+(p.ambiguous?' (hubungi Guru Kelas)':'')+'</option>').join('')+'</select></label>'+(g.selected.length>1?button('Buang','removepick:'+i+':'+j,'danger'):'')+'</div>').join('')+button('+ Anak lain dalam kelas ini','addpick:'+i,'secondary')+'</div>';}
function form(){p04Header();const d=draft;if(!d)return dashboard();$('view').innerHTML='<h1>'+(d.addGuardian?'Tambah penjaga':'Pendaftaran keluarga')+'</h1><p>Seorang penjaga mengisi borang. Kedua-dua penjaga menggunakan akaun Google sendiri.</p><div class="steps">'+['Penjaga','Anak jagaan','Semak'].map((x,i)=>'<span class="'+(step===i+1?'active':'')+'">'+(i+1)+'. '+x+'</span>').join('')+'</div><section class="step">'+
 (step===1?'<h2>Maklumat penjaga utama</h2><label>Nama penuh<input id="pname" maxlength="150" value="'+esc(d.name)+'" autocomplete="name"></label><label>E-mel Google yang disahkan<input value="'+esc(user.email)+'" readonly></label><h2>Penjaga kedua '+(d.addGuardian?'':'(pilihan)')+'</h2><p>'+(d.addGuardian?'Masukkan nama dan e-mel Google penjaga tambahan.':'Biarkan kosong jika hanya seorang penjaga ingin mendaftar.')+'</p><label>Nama penuh penjaga kedua<input id="sname" maxlength="150" value="'+esc(d.secondName)+'"></label><label>E-mel Google penjaga kedua<input id="semail" maxlength="254" type="email" value="'+esc(d.secondEmail)+'"></label>':
 step===2?(d.addGuardian?'<h2>Pilih anak yang ingin dipautkan</h2>'+existingHtml(d):'<h2>Pilih anak mengikut kod kelas</h2><p>Dapatkan kod daripada Guru Kelas. Jika anak lain di kelas berbeza, masukkan kod kelasnya juga sebelum menghantar.</p>'+(family().length?'<div class="child"><h3>Anak terdahulu</h3>'+(d.secondEmail?'<p>Pilih anak yang turut dijaga oleh penjaga kedua. Hubungan perlu pengesahan sekolah.</p>'+existingHtml(d):family().map(c=>'<p>'+esc(c.name)+' · '+esc(c.className)+'</p>').join(''))+'</div>':'')+d.groups.map(groupHtml).join('')+'<label>Kod kelas<input id="class-code" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Masukkan kod yang diterima"></label>'+button(d.groups.length?'Buka kelas lain':'Buka senarai kelas','unlock','secondary')):
 '<h2>Semak sebelum menghantar</h2><p><strong>'+esc(d.name)+'</strong><br>'+esc(user.email)+(d.secondEmail?'<br>'+esc(d.secondName)+' · '+esc(d.secondEmail):'')+'</p><ul>'+selected().map(c=>'<li>'+esc(c.name)+' — '+esc(c.className)+'</li>').join('')+'</ul><p>Guru Kelas akan menyemak hubungan penjaga. Penjaga kedua hanya boleh menerima akses melalui akaun Google miliknya selepas disahkan. Kod kelas tidak boleh digunakan semula selepas penghantaran.</p><label><input type="checkbox" id="consent">Saya mengesahkan maklumat ini benar dan penjaga tambahan bersetuju untuk didaftarkan.</label><p class="small"><a href="privasi.html" target="_blank" rel="noopener">Maklumat penggunaan data</a></p>')+
 '</section><div class="actions">'+button(step===1?'Batal':'Kembali','back','secondary')+(step<3?button('Seterusnya','next'):button('Hantar pendaftaran','submit'))+'</div>';}
function next(){collect();if(step===1&&(!draft.name.trim()||Boolean(draft.secondName.trim())!==Boolean(draft.secondEmail.trim())||draft.addGuardian&&!draft.secondEmail.trim()||draft.secondEmail&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.secondEmail)||draft.secondEmail.trim().toLowerCase()===user.email.toLowerCase())))return msg('Lengkapkan nama dan e-mel yang berbeza bagi penjaga kedua, atau biarkan kedua-duanya kosong jika tidak diperlukan.',true);if(step===2){const x=selected();if(!x.length||!draft.addGuardian&&!x.some(c=>!c.existing)||x.length>8||new Set(x.map(c=>c.id||c.key)).size!==x.length||!draft.addGuardian&&draft.groups.some(g=>g.selected.some(k=>!k)||g.expires<Date.now()))return msg('Pilih nama setiap anak sekali sahaja (maksimum 8). Jika kod telah tamat, hubungi Guru Kelas.',true);}msg('');step++;form();window.scrollTo?.(0,0);}
function choice(id){const c=boot.children.find(c=>c.id===id);if(!c)return;activeChoice=c;p04Header();const locked=!boot.koOpen||!c.koEligible||c.choice?.status==='REVIEWED';$('view').innerHTML='<h1>Pendaftaran kokurikulum</h1><p>'+esc(c.name)+' · '+esc(c.className)+' · Sesi '+esc(boot.year)+'</p><section class="panel"><h2>Pilih satu unit bagi setiap komponen</h2>'+[['BB','Badan Beruniform'],['KP','Kelab & Persatuan'],['SP','Sukan & Permainan']].map(([k,v])=>'<label>'+v+'<select id="unit-'+k+'" '+(locked?'disabled':'')+'><option value="">Pilih unit</option>'+boot.catalog.filter(x=>x.component===k).map(x=>'<option value="'+esc(x.id)+'" '+(c.choice?.[k]===x.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>').join('')+'<p>Ini pilihan permohonan. Pihak sekolah menentukan keahlian rasmi.</p><div class="actions">'+button('Kembali','home','secondary')+(!locked?button('Hantar pilihan','savechoice'):'')+'</div></section>';}
$('view').addEventListener('click',async e=>{const a=e.target.closest('button[data-act]')?.dataset.act;if(!a||busy)return;msg('');if(a.startsWith('p01:')){if(!user||draft||activeChoice)return;const nextPage=a.slice(4);if(!['home','menu',...modules.map(m=>m[0])].includes(nextPage))return;if(nextPage==='menu'){p04Side(true);return;}return p06Navigate(nextPage);}if(user&&a!=='refresh'&&expireDashboard()){p04Recover();return;}if(a.startsWith('p06-wizard:'))return p06Wizard(Number(a.slice(11)));if(a.startsWith('p06-att:'))return p06AttTab(a.slice(8));if(a.startsWith('p14-mode:')){if(p04aPendingRequest)return;return p14ReportDate(a.endsWith('advance')?p04aDateShift(1):p04nDate());}if(a.startsWith('p14-overdue:')){p06Att='report';return p14ReportDate(a.slice(12));}if(a==='p06-month')return p06MonthRead();if(a==='p06r4-reminder'){if(!p06Approved(boot)||p04Expired())return;parentPage='attendance';p06Att='report';p14Mode='daily';p14ReportSelected=p04nDate();p14EndDate=p04nDate();p04aSelectedDate=p04nDate();p04aState=p06r3Cached(p04aSelectedDate);p06r3Edit=p04aSelectedDate+'|'+selectedChild;dashboard();if(!p04aState)void p04aRead();return;}if(a==='p06r3-edit'){p06r3Edit=p04aSelectedDate+'|'+selectedChild;return dashboard();}if(a==='p04a-read')return p04aRead();if(a==='p04a-save')return p04aSave();if(a==='p04a-letter')return p04aLetter();if(a==='p06r41-final')return p06r41Final();if(a.startsWith('p04-tab:')){noticeTab=a.slice(8)==='unread'?'unread':'all';return dashboard();}if(a.startsWith('p01filter:')){noticeFilter=a.slice(10);return dashboard();}if(a.startsWith('p01read:')){seen.add(a.slice(8));p04SaveSeen();return dashboard();}if(a==='p01all'){parentNotices().forEach(n=>seen.add(n.key));p04SaveSeen();return dashboard();}if(a==='p13-programme'||a==='p13-official'){if(!p12Valid())return p12Open(true);p13View=a==='p13-official'?'official':'auto';return dashboard();}if(a==='p12-current'||a==='p12-upcoming'){if(!p12Valid())return p12Open(true);p12Tab=a.slice(4);p13View='auto';p03Day=p13DefaultDay();return dashboard();}if(a==='p03-refresh')return p03Open(true);if(a==='login')return login();if(a==='refresh'){if(proofBlocked||p04Expired()&&boot){p04RecoveryAt=0;p04Recover();return;}return void run('Menyemak status…',refresh);}if(a==='register'||a==='addguardian')return startForm(a==='addguardian');if(a==='home'){draft=null;activeChoice=null;if(uncertain)return void run('Menyemak status…',refresh);return dashboard();}if(a==='next')return next();if(a==='back'){collect();if(step===1){draft=null;if(uncertain)return void run('Menyemak status…',refresh);return dashboard();}step--;form();window.scrollTo?.(0,0);return;}if(a==='unlock'){collect();const code=$('class-code').value.trim();if(!code)return msg('Masukkan kod daripada Guru Kelas.',true);return void run('Mengesahkan kod kelas…',async ep=>{const g=await api('parentUnlock',{requestId:crypto.randomUUID(),data:{code}});if(ep!==epoch)return;if(draft.groups.some(x=>x.lease===g.lease)){msg('Kelas ini sudah dibuka. Pilih nama anak di atas.');return;}draft.groups.push({...g,selected:['']});form();});}if(a.startsWith('addpick:')){collect();if(draft.groups.reduce((n,g)=>n+g.selected.length,0)>=8)return msg('Maksimum 8 anak bagi satu penghantaran.',true);draft.groups[Number(a.split(':')[1])].selected.push('');return form();}if(a.startsWith('removepick:')){collect();const [,i,j]=a.split(':');draft.groups[+i].selected.splice(+j,1);return form();}if(a.startsWith('removegroup:')){collect();draft.groups.splice(Number(a.split(':')[1]),1);return form();}
 if(a==='submit'){if(!$('consent').checked)return msg('Sila tandakan pengesahan maklumat.',true);if(uncertain)return msg('Status penghantaran belum pasti. Guna Kembali dan Batal, kemudian semak status di dashboard sebelum mengulang.',true);return void run('Menghantar pendaftaran keluarga…',async(ep)=>{try{await api('parentRegister',{requestId:draft.requestId,data:{name:draft.name,secondName:draft.secondName,secondEmail:draft.secondEmail,children:selected().filter(c=>draft.addGuardian||!c.existing).map(c=>draft.addGuardian?{id:c.id}:{lease:c.lease,key:c.key}),...(draft.addGuardian||!draft.existing.length?{}:{existingChildren:draft.existing}),addGuardian:draft.addGuardian,consent:true}});}catch(e){uncertain=true;throw e;}if(ep!==epoch)return;draft=null;p06AwaitingDecision=true;receipt('Permohonan diterima','Pihak sekolah akan menyemak hubungan penjaga. Anda tidak perlu menghantar semula.');});}
 if(a.startsWith('accept:')){const owner=user?.uid,ep=epoch;if(!await window.FiDialogCore.confirm('Sahkan anda ialah penjaga sah dan bersetuju menggunakan portal ini?')||ep!==epoch||owner!==user?.uid||busy||expireDashboard())return;return void run('Mengaktifkan akses penjaga…',async(ep)=>{await api('parentAccept',{requestId:crypto.randomUUID(),data:{id:a.split(':')[1],consent:true}});if(ep===epoch)await refresh(ep,true);});}
 if(a.startsWith('choice:'))return choice(a.split(':')[1]);if(a==='savechoice'){if(uncertain)return msg('Semak pilihan terkini di dashboard sebelum menghantar semula.',true);const d={id:activeChoice.id,revision:activeChoice.choice?.revision||0};for(const k of ['BB','KP','SP'])d[k]=$('unit-'+k).value;if(!d.BB||!d.KP||!d.SP)return msg('Pilih ketiga-tiga komponen dahulu.',true);const owner=user?.uid,ep=epoch;if(!await window.FiDialogCore.confirm('Hantar pilihan kokurikulum untuk semakan sekolah?')||ep!==epoch||owner!==user?.uid||busy||expireDashboard())return;return void run('Menghantar pilihan kokurikulum…',async(ep)=>{try{await api('parentChoice',{requestId:crypto.randomUUID(),data:d});}catch(e){uncertain=true;throw e;}if(ep===epoch)receipt('Pilihan dihantar','Keahlian rasmi ditentukan oleh pihak sekolah.');});}});
function p04Theme(){const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('p117-theme',dark?'dark':'light')}catch(_){}};
try{if(localStorage.getItem('p117-theme')==='dark'){document.documentElement.dataset.theme='dark';}}catch(_){}
function clearSession(){document.body.classList.remove('p13ui-recovering','p13ui-reading');window.FiDialogCore?.clearToast?.();clearTimeout(p06RenewTimer);clearTimeout(p06ToastTimer);if($('p06r1-toast'))$('p06r1-toast').hidden=true;p06HiddenAt=0;p06RenewAttemptAt=-1;p06Att='today';p06Month=null;p06ResumeAtt=false;p06AwaitingDecision=false;p04aClear();p04Side(false);proofBlocked=false;proofRetry=null;proofScroll=0;noticeTab='all';$('p04-proof').hidden=true;p03Day=p03MalaysiaDay();window.FiDialogCore?.cancel();$('p04-display-dialog')?.close();p04nClosePoster();annShown=false;p03Clear();epoch++;clearTimeout(bootExpiry);bootAt=0;bootMono=0;p04ResumeSchedule=false;p04RecoveryAt=0;p04ExpiredWhileBusy=false;sessionAbort.abort();sessionAbort=new AbortController();parentPage='home';selectedChild='';seen.clear();noticeFilter='all';user=null;boot=null;draft=null;activeChoice=null;uncertain=false;loading(false);$('logout').hidden=true;$('view').hidden=false;$('view').innerHTML='';p04Header();msg('');}
function p06ArmRenew(left,e){clearTimeout(p06RenewTimer);if(!p06Approved(boot))return;const tick=()=>{if(e!==epoch||document.hidden||p04Expired())return;if(busy||draft||activeChoice||p03Request||p12Request||p06r3AttPending.size||annRequest||annDialog){p06RenewTimer=setTimeout(tick,5000);return;}void p06Renew();};p06RenewTimer=setTimeout(tick,Math.max(0,left-90000));}
async function p06Renew(){if(p06Renewing||p06RenewAttemptAt===bootAt||!user||document.hidden||p04Expired()||busy||draft||activeChoice||p03Request||p12Request||p06r3AttPending.size||annRequest||annDialog)return;p06RenewAttemptAt=bootAt;p06Renewing=true;try{await refresh(epoch,true,true);}catch(_){/* expiry still fail-closed */}finally{p06Renewing=false;if(user&&p06RenewAttemptAt===bootAt&&!p04Expired()&&!document.hidden&&BOOT_DISPLAY_MAX_MS-(Date.now()-bootAt)>20000){p06RenewAttemptAt=-1;clearTimeout(p06RenewTimer);p06RenewTimer=setTimeout(()=>void p06Renew(),15000);}if(p04Expired()&&user&&!document.hidden){expireDashboard();p04Recover();}else if(parentPage==='home'&&!p04Expired()){p06r3HomeUpdate();p06r3HomeAttendance();}}}
function p04Foreground(){if(document.hidden||!user)return;if(annDialog?.open&&!p04Expired()){const a=p04nItems().find(x=>x.id===annDialog.dataset.annId&&String(x.revision)===annDialog.dataset.annRev);if(a)p04nSeenPoster(a);}if(annDialog&&(!p04nItems().some(a=>a.id===annDialog.dataset.annId&&String(a.revision)===annDialog.dataset.annRev)||p04Expired()))p04nClosePoster();if(proofBlocked||expireDashboard()){p04Recover();}else if(parentPage==='schedule'&&p04nLocal()&&!p12Valid()){void p12Open();}else if(parentPage==='schedule'&&!p04nLocal()&&p03Week&&!p04WeekValid()){p03Clear();dashboard();void p03Open();}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){p06HiddenAt=Date.now();return;}if(!p04nLocal()&&p06HiddenAt&&Date.now()-p06HiddenAt>=P06_IDLE_MS){const prevDate=p04aSelectedDate;p04aClear();p06Month=null;if(!p04nLocal())p03Clear();if(parentPage==='attendance'&&p06Att!=='history')p04aSelectedDate=p06Att==='today'?p04nDate():prevDate||p04nDate();}p06HiddenAt=0;p04Foreground();if(parentPage==='home'){p06r2UpdateToday();p06r2HomeSchedule();p06r3HomeUpdate();p06r3HomeAttendance();}else if(parentPage==='attendance'&&p06Att!=='history'&&!busy&&!p04Expired()&&(p06Att==='today'&&p04aSelectedDate!==p04nDate()||!p04aState)){if(p06Att==='today')p04aSelectedDate=p04nDate();p04aState=p06r3Cached(p04aSelectedDate);dashboard();if(!p04aState)void p04aRead(false);}if(!proofBlocked&&!p04Expired()&&Date.now()-bootAt>BOOT_DISPLAY_MAX_MS-90000)void p06Renew();});
for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>{lastInteraction=Date.now();if(user&&(proofBlocked||p04Expired())){expireDashboard();p04Recover();}else if(p06Approved(boot)&&Date.now()-bootAt>=BOOT_DISPLAY_MAX_MS-90000)void p06Renew();},{passive:true});
window.addEventListener('pageshow',p04Foreground);
window.addEventListener('pagehide',()=>{if(user&&boot&&p04Expired())expireDashboard();});
// visibilitychange/pageshow are sufficient; focus alone is not a reload signal.
window.addEventListener('focus',()=>{if(!document.hidden&&user&&p04Expired())expireDashboard();});
$('p04-notifications')?.addEventListener('click',()=>{if(!user||busy||draft||activeChoice)return;parentPage='notices';if(expireDashboard()){p04Recover();}else dashboard();});
$('p04-links')?.addEventListener('click',()=>{if(!user||busy||draft||activeChoice)return;parentPage='links';if(expireDashboard()){p04Recover();}else dashboard();});

$('p04-back')?.addEventListener('click',()=>{if(busy)return;if(draft){$('view').querySelector('[data-act="back"]')?.click();return;}activeChoice=null;parentPage='home';if(expireDashboard()){p04Recover();}else dashboard();});
$('p04-reload')?.addEventListener('click',()=>{if(busy||!user)return;if(parentPage==='schedule'&&!p04Expired()&&p04nLocal()){if(!p06Renewing&&!p12Request){p06RenewAttemptAt=-1;void p06Renew();}}else if(parentPage==='schedule'&&!p04Expired())void p03Open(true);else if(parentPage==='attendance'&&!p04Expired()){if(p06Att==='history'){p14MonthCache.delete(p14MonthKey($('p06-month')?.value,selectedChild));void p06MonthRead();}else void p04aRead();}else if(boot){proofBlocked=true;void run('Menyemak akses…',e=>refresh(e,true));}else void run('Menyemak status…',refresh);});
$('p04-proof-retry')?.addEventListener('click',()=>{if(busy)return;p04RecoveryAt=0;p04Recover();});
$('p04-backdrop')?.addEventListener('click',()=>p04Side(false));
$('p04-drawer-close')?.addEventListener('click',()=>p04Side(false));
$('p04-drawer')?.addEventListener('click',e=>{const a=e.target.closest('[data-act]')?.dataset.act;if(!a)return;p04Side(false);if(busy||expireDashboard()){p04Recover();return;}void p06Navigate(a.slice(4));});
$('p04-drawer-logout')?.addEventListener('click',()=>$('logout').click());
document.addEventListener('keydown',e=>{const d=$('p04-drawer');if(!d||d.hidden)return;if(e.key==='Escape'){p04Side(false);return;}if(e.key==='Tab'){const a=[...d.querySelectorAll('button:not([disabled]),a[href]')];if(!a.length)return;const first=a[0],last=a.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
$('p04-display')?.addEventListener('click',()=>{if(busy)return;$('p04-display-dialog')?.showModal();});
$('p04-display-close')?.addEventListener('click',()=>$('p04-display-dialog')?.close());
$('p04-display-theme')?.addEventListener('click',()=>p04Theme());
$('p04-display-layout')?.addEventListener('change',e=>{document.documentElement.dataset.parentLayout=e.target.value;try{localStorage.setItem('p04-parent-layout',e.target.value);}catch(_){}});
try{const stored=localStorage.getItem('p04-parent-layout'),v=stored==='grid'?'visual':stored==='list'?'compact':stored;if(['visual','classic','standard','compact'].includes(v)){document.documentElement.dataset.parentLayout=v;$('p04-display-layout').value=v;}}catch(_){}
$('logout').onclick=async()=>{if(p06SigningOut)return;p06SigningOut=true;p04nPurge();clearSession();$('logout').hidden=false;$('logout').disabled=true;$('view').innerHTML='<section class="panel"><h2>Log keluar…</h2></section>';try{await signOut(auth);location.replace(p06LoginUrl());}catch(_){p06SigningOut=false;$('logout').hidden=false;$('logout').disabled=false;$('view').innerHTML='<section class="panel"><h2>Log keluar belum disahkan</h2><p>Tekan Log keluar untuk cuba semula.</p></section>';msg('Log keluar belum disahkan.',true);}};
try{const cfg=window.SeMAKMURFirebasePilotConfig;const app=getApps().find(a=>a.name==='semakmur-fi-dashboard')||initializeApp(cfg,'semakmur-fi-dashboard');auth=getAuth(app);await window.FiParentBridge.withDeadline(setPersistence(auth,browserLocalPersistence),15000,'Sesi belum dapat disediakan. Muat semula halaman.');loading(true,'Menyediakan portal…');getRedirectResult(auth).catch(()=>{});const initialAuthTimer=setTimeout(()=>{clearSession();guest();msg('Sesi belum dapat disahkan. Muat semula halaman.',true);},20000);onAuthStateChanged(auth,u=>{clearTimeout(initialAuthTimer);if(p06SigningOut)return;if(u&&user?.uid===u.uid)return;clearSession();if(u)p04nOwner(u.uid);else p04nPurge();user=u;$('logout').hidden=!u;if(u){void run('Menyemak akaun dan anak jagaan…',refresh);}else{if(new URLSearchParams(location.search).get('guest')!=='1'){location.replace(p06LoginUrl());return;}guest();window.FiParentBridge.publicMode().then(on=>{mode=on;if(!user&&!busy)guest();}).catch(()=>{mode=false;});}},()=>{clearTimeout(initialAuthTimer);clearSession();guest();msg('Sesi belum dapat disahkan. Muat semula halaman.',true);});if('serviceWorker' in navigator)navigator.serviceWorker.register('../service-worker.js').catch(()=>{});}catch(e){loading(false);guest();msg('Portal belum dapat disediakan. Hubungi sekolah.',true);}

function p06r41FileState(){const input=$('p04a-file'),name=$('p06r41-file-name'),clear=$('p06r41-file-clear');if(!input||!name||!clear)return;name.textContent=input.files?.[0]?.name||(p06r41Letter?.attached?'Surat rasmi dipilih (PDF)':'Tiada fail dipilih');clear.hidden=!input.files?.length;}
function p06r41AttachmentNotice(){if(!p06r41Letter?.attached)return;let changed=false;try{changed=p06r41Letter.key!==JSON.stringify(p04aForm())||!!$('p04a-file')?.files?.length;}catch(_){changed=true;}if(changed){const status=$('p06r41-letter-status');if(status)status.textContent='Maklumat berubah. Jana semula surat atau buang lampiran sebelum menghantar.';}}
$('view').addEventListener('change',e=>{if(e.target.id==='p04a-file')p06r41FileState();p06r41AttachmentNotice();});
$('view').addEventListener('input',e=>{if(e.target.id==='p04a-reason')p06r41AttachmentNotice();});
$('view').addEventListener('click',e=>{if(e.target.closest('#p06r41-file-clear')){const input=$('p04a-file');if(input)input.value='';p06r41FileState();}});
function p06r4LateFields(){const type=$('p06r2-type');if(!type)return;const late=type.value==='LATE';for(const id of ['p06r4-absent-fields','p06r4-letter','p06r4-children']){const e=$(id);if(e)e.hidden=late;}if(late){p06r41Letter=null;const panel=$("p06r41-letter-panel");if(panel){panel.hidden=true;panel.textContent="";}for(const e of $('view').querySelectorAll('input[name="p04a-child"]'))e.checked=e.value===selectedChild;const f=$('p04a-file');if(f)f.value='';p06r41FileState();const c=$('p06-att-confirm');if(c)c.checked=false;}for(const e of $('view').querySelectorAll('input[name="p04a-child"]'))e.disabled=late;}

// R13 Parent UAT: no persistent timetable or identity cache; year is a selector only.
// At most two year views, held only under the exact current display proof.
function p13RamPut(state,digest){if(!state||p04Expired()||state.today!==p04nDate())return;p13Ram.delete(state.year);p13Ram.set(state.year,{state,digest,proof:boot});while(p13Ram.size>2)p13Ram.delete(p13Ram.keys().next().value);}
function p13RamGet(year){const x=p13Ram.get(year);return x&&x.proof===boot&&!p04Expired()&&x.state.today===p04nDate()?x:null;}
function p12Clear(){p13Ram.clear();p12Request?.abort();p12Request=null;p12State=null;p12Proof=null;p12Digest='';p12NoticeKey='';p12Tab='current';p12Notice=false;p13Year='';p13View='auto';}
function p12AcceptBoot(receipt,candidate,digest,year){
 p13Ram.clear();
 if(!receipt||receipt.unavailable||!p06Approved(boot)){p12State=null;p12Proof=null;p12Digest='';p03Error=receipt?.unavailable?'Jadual belum dapat disahkan.':'';return !!candidate;}
 if(!/^[a-f0-9]{64}$/.test(receipt.digest||''))throw Error('Resit jadual tidak sah.');
 const value=receipt.unchanged===true&&digest===receipt.digest&&candidate?.year===year?candidate:receipt.schedule;
 const checked=p12Check(value);if(checked.year!==year)throw Error('Sesi jadual tidak sepadan.');
 const changed=checked!==candidate||digest!==receipt.digest;p12State=checked;p12Proof=boot;p12Digest=receipt.digest;p03Error='';p13RamPut(checked,receipt.digest);
 if(p12Tab==='upcoming'&&!checked.upcoming)p12Tab='current';
 return changed;
}
function p12Valid(){return !!p12State&&p12Proof===boot&&!p04Expired()&&p12State.today===p04nDate();}
function p12Check(r){
 const bad=()=>{throw Error('Paparan jadual R13 belum disahkan.');};
 const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 const year=v=>typeof v==='string'&&/^20\d{2}$/.test(v),now=p04nDate().slice(0,4);
 if(r?.build!=='PARENT-R13-YEAR'||r.today!==p04nDate()||!year(r.year)||!Array.isArray(r.years)||r.years[0]!==now||new Set(r.years).size!==r.years.length||r.years.some(y=>!year(y)||y>now)||!r.years.includes(r.year)||r.archive!==(r.year<now)||!Array.isArray(r.children)||!r.current||!['boolean'].includes(typeof r.future))bad();
 const approved=new Set(boot.children.map(c=>c.id)),ids=new Set(r.children.map(c=>c.childId));
 if(ids.size!==approved.size||r.children.length!==ids.size||[...ids].some(id=>!approved.has(id))){const e=Error('Hubungan anak berubah. Semak semula dashboard.');e.p03ContextChanged=true;throw e;}
 if(r.children.some(c=>!['READY','PENDING'].includes(c.placement)||typeof c.classId!=='string'||typeof c.className!=='string'||typeof c.provisional!=='boolean'||(c.classTeacher!==undefined&&(typeof c.classTeacher!=='string'||c.classTeacher.length>160||(!c.classId&&c.classTeacher)))||(c.placement==='READY')!==!!c.classId||(c.classId&&!['PRA','1','2','3','4','5','6'].includes(c.level))))bad();
 if(r.effective&&(!date(r.effective)||r.effective.slice(0,4)!==r.year)||r.preview&&(!date(r.preview)||r.preview<=r.today||Date.parse(r.preview)-Date.parse(r.today)>2*86400000)||r.future!==!!(!r.archive&&r.effective&&r.effective>r.today))bad();
 if(r.nextYearEffective&&(!date(r.nextYearEffective)||r.archive||r.nextYearEffective.slice(0,4)!==String(Number(now)+1)||!Array.isArray(r.nextYearNoticeChildIds)||!r.nextYearNoticeChildIds.length||new Set(r.nextYearNoticeChildIds).size!==r.nextYearNoticeChildIds.length||r.nextYearNoticeChildIds.some(id=>!approved.has(id))))bad();
 const classes=new Set(r.children.filter(c=>c.classId).map(c=>c.classId));
 const checkRows=rows=>Array.isArray(rows)&&rows.length<=80&&rows.every(s=>s&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.start)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.end)&&s.start<s.end&&typeof s.subject==='string'&&s.subject.length>0&&s.subject.length<=240&&['LESSON','PROGRAMME','REHAT','PERHIMPUNAN'].includes(s.kind)&&Array.isArray(s.teachers)&&s.teachers.length<=2&&s.teachers.every(t=>typeof t==='string'&&t.length<=160));
 const check=w=>{if(!date(w.monday)||new Date(w.monday+'T12:00:00Z').getUTCDay()!==1||!Array.isArray(w.records)||w.records.length!==classes.size||new Set(w.records.map(x=>x.classId)).size!==classes.size)bad();for(const rec of w.records){if(!classes.has(rec.classId)||!Array.isArray(rec.days)||rec.days.length!==5)bad();for(let i=0;i<5;i++){const d=rec.days[i],expected=new Date(Date.parse(w.monday+'T12:00:00Z')+i*86400000).toISOString().slice(0,10);if(!d||d.date!==expected||typeof d.school!=='boolean'||typeof d.available!=='boolean'||typeof d.officialAvailable!=='boolean'||typeof d.programmePending!=='boolean'||typeof d.status!=='string'||!['','TRANSISI','KECERIAAN'].includes(d.programme)||!checkRows(d.rows)||!checkRows(d.officialRows)||!d.available&&d.rows.length||!d.officialAvailable&&d.officialRows.length||d.available&&(!d.school||d.programmePending||!d.officialAvailable)||d.officialAvailable&&(!date(d.effective)||d.effective.slice(0,4)!==r.year||d.effective>d.date))bad();}}};
 check(r.current);if(r.upcoming){if(!r.preview||r.archive)bad();check(r.upcoming);}
 return r;
}
function p12MaybeNotice(){
 if(!p12Notice||!p12Valid()||parentPage!=='schedule'||p12Request||busy||document.hidden)return;
 const state=p12State,b=state.children.find(c=>c.childId===selectedChild);p12Notice=false;if(!b?.classId||state.archive)return;
 const effective=state.upcoming&&state.preview&&state.upcoming.records.find(r=>r.classId===b.classId)?.days.some(d=>d.officialAvailable)?state.preview:(state.nextYearNoticeChildIds?.includes(b.childId)?state.nextYearEffective||'':'');
 if(!effective||effective<=state.today)return;
 // A first published timetable of this calendar year is not a change notification.
 if(effective.slice(0,4)===state.year&&!state.upcoming)return;
 const key=state.year+'|'+effective+'|'+b.childId;if(p12NoticeKey===key)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!p12Valid()||p12State!==state||selectedChild!==b.childId||parentPage!=='schedule'||p12Request||busy||document.hidden||window.FiDialogCore?.active())return;p12NoticeKey=key;void window.FiDialogCore?.result('info','Perubahan Jadual Waktu','Jadual waktu baharu berkuat kuasa pada '+p13DateLabel(effective)+'. Sila ambil perhatian.');}));
}
async function p12Open(force=false,keepHome=false){
 if(expireDashboard()||!boot?.children?.length||busy)return;
 if(!keepHome)parentPage='schedule';
 const year=keepHome?p04nDate().slice(0,4):p13Year||p04nDate().slice(0,4);
 if(p12Request){if(p12Request.proof===boot&&p12Request.year===year){if(!keepHome)dashboard();return;}p12Request.abort();p12Request=null;}
 if(!force&&p12Valid()&&p12State.year===year){if(keepHome)p06r2UpdateToday();else{dashboard();p12MaybeNotice();}return;}
 const cached=!force?p13RamGet(year):null;
 if(cached){p12State=cached.state;p12Proof=boot;p12Digest=cached.digest;p12Tab='current';p13View='auto';p03Error='';if(keepHome)p06r2UpdateToday();else{dashboard();p12MaybeNotice();}return;}
 p13Ram.delete(year);p12State=null;p12Proof=null;p12Digest='';p12Tab='current';p13View='auto';p03Error='';
 const req=new AbortController(),proof=boot,ep=epoch,uid=user?.uid;req.proof=proof;req.year=year;p12Request=req;if(keepHome)p06r2UpdateToday();else dashboard();
 const current=()=>p12Request===req&&!req.signal.aborted&&boot===proof&&epoch===ep&&user?.uid===uid;
 try{const r=await window.FiParentBridge.request(user,'parentSchedule',{data:{lifecycle:'R13',year}},{signal:req.signal});if(!current()||expireDashboard())return;
  p12State=p12Check(r);p12Digest='';if(p12State.year!==year)throw Error('Tahun jadual tidak sepadan.');p12Proof=proof;p13RamPut(p12State,'');
 }catch(e){if(!current())return;p12State=null;p12Proof=null;p03Error=String(e?.message||'Jadual belum dapat disahkan.');
  if(e?.p03ContextChanged||/^(PARENT-AUTH(?:-TEMPORARY)?:|PARENT-UAT:|PARENT-SECURITY:|PARENT-MAINTENANCE:|Tiada anak jagaan)/.test(p03Error)){p04nPurge();p03Clear();clearTimeout(bootExpiry);boot=null;bootAt=0;bootMono=0;selectedChild='';proofBlocked=true;$('view').innerHTML='';$('view').hidden=true;$('p04-proof').hidden=false;p04Header();msg('Akses perlu disahkan semula.',true);}
 }finally{if(current()){p12Request=null;if(parentPage==='schedule'){dashboard();p12MaybeNotice();}else if(parentPage==='home')p06r2UpdateToday();}}
}
function p13Slots(rows){return rows.map(s=>'<div class="p03-slot"><span class="p03-time">'+esc(s.start)+' – '+esc(s.end)+'</span><div><strong>'+esc(s.subject)+'</strong>'+(s.kind==='REHAT'||s.kind==='PERHIMPUNAN'?'':'<small>'+esc(s.teachers.map(p04TeacherName).join(' · ')||'Nama guru tidak tersedia')+'</small>')+'</div></div>').join('');}
function p13HomeSummary(c){
 const state=p12Valid()&&p12State.year===p04nDate().slice(0,4)?p12State:null,b=state?.children.find(x=>x.childId===c.id),d=state?.current.records.find(x=>x.classId===b?.classId)?.days.find(x=>x.date===state.today);
 if(!state)return p12Request?p13Loading():p06Empty('calendar-days',p03Error?'Jadual belum dapat disahkan.':'Jadual belum tersedia.');
 if(!b?.classId)return p06Empty('calendar-days','Penempatan kelas sesi '+state.year+' sedang disediakan.');
 if(state.future||state.preOpening)return p06Empty('calendar-days','Jadual pembukaan sekolah '+state.year+' — sila rujuk modul Jadual Waktu.');
 if(!state.effective)return p06Empty('calendar-days','Jadual sesi '+state.year+' sedang disediakan.');
 if(d?.programmePending)return p06Empty('calendar-days','Jadual program belum disahkan.');
 return d?.available?p13Slots(d.rows.slice(0,3))||p06Empty('calendar-days','Tiada waktu dijadualkan.'):p06Empty('calendar-days',d&&!d.school?'Bukan hari persekolahan atau Takwim belum disahkan.':'Semak modul Jadual Waktu.');
}
function p13DefaultDay(){const d=new Date(p04nDate()+'T12:00:00Z').getUTCDay();return d>=1&&d<=5?d-1:-1;}
function p13DateLabel(date){return /^\d{4}-\d{2}-\d{2}$/.test(date||'')?date.split('-').reverse().join('/'):'';}
function p12Html(c){
 const state=p12Valid()?p12State:null,week=state&&(p12Tab==='upcoming'?state.upcoming:state.current),binding=state?.children.find(x=>x.childId===c.id),record=week?.records.find(x=>x.classId===binding?.classId);
 const year=state?.year||p13Year||p04nDate().slice(0,4),years=state?.years||[year];
 const special=record?.days.find(x=>x.programme)?.programme||'',hasProgramme=!!special||record?.days.some(x=>x.programmePending),official=!!state?.archive||p13View==='official'||!hasProgramme,baseReference=!!state?.archive||hasProgramme&&p13View==='official'||!hasProgramme&&(state?.future||state?.preOpening);
 const programmeLabel=special==='TRANSISI'?'Jadual Transisi':special==='KECERIAAN'?'Jadual Keceriaan':binding?.level==='1'?'Jadual Transisi':binding?.level&&binding.level!=='PRA'?'Jadual Keceriaan':'Jadual Program';
 const tab=(label,act,active,icon)=>'<button type="button" data-act="'+act+'" class="'+(active?'active':'')+'" aria-pressed="'+Boolean(active)+'"><i class="fa-solid '+icon+'" aria-hidden="true"></i><span>'+esc(label)+'</span></button>';
 const programmeTabs='<div class="p04-module-tabs p13ui-tabs" role="group" aria-label="Jenis jadual">'+tab('Jadual Rasmi','p13-official',official,'fa-calendar-days')+(!state?.archive&&hasProgramme?tab(programmeLabel,'p13-programme',!official,programmeLabel==='Jadual Transisi'?'fa-book-open':'fa-face-smile'):'')+'</div>';
 const pick='<div class="p03-picker p13ui-child"><label for="p03-child">Pilih Anak</label><select id="p03-child">'+boot.children.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===c.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></div><div class="p13ui-filters"><div class="p03-picker"><label for="p13-year">Sesi</label><select id="p13-year" '+(p12Request?'disabled':'')+'>'+years.map(y=>'<option value="'+esc(y)+'" '+(y===year?'selected':'')+'>'+esc(y)+(y<p04nDate().slice(0,4)?' (Arkib)':'')+'</option>').join('')+'</select></div><div class="p03-picker"><label for="p03-day">Hari</label><select id="p03-day"><option value="-1" '+(p03Day===-1?'selected':'')+'>Semua Hari</option>'+P03_DAYS.map((x,i)=>'<option value="'+i+'" '+(i===p03Day?'selected':'')+'>'+x+'</option>').join('')+'</select></div></div>';
 const tabs=state?.upcoming?'<div class="p04-module-tabs p13ui-tabs p13ui-versions" role="group" aria-label="Versi jadual">'+tab('Semasa','p12-current',p12Tab==='current','fa-calendar-check')+tab('Akan datang','p12-upcoming',p12Tab==='upcoming','fa-calendar-plus')+'</div>':'';
 const effective=p12Tab==='upcoming'?state?.preview:state?.effective;
 const caption=state?'<div class="p13ui-class"><strong>'+esc(binding?.className||'Penempatan belum disahkan')+'</strong><div>Guru Kelas: '+esc(binding?.classTeacher||'Belum disahkan')+'</div>'+(effective?'<div class="p13ui-effective">Tarikh kuat kuasa: '+esc(p13DateLabel(effective))+'</div>':'')+'</div>':'';
 const empty=t=>p06Empty('calendar-days',t);
 const rows=d=>p12Request?p13Loading():!state?empty(p03Error?'Jadual belum dapat disahkan.':'Jadual belum tersedia.'):!binding?.classId?empty('Penempatan kelas belum tersedia.'):!state.effective?empty('Jadual waktu sesi '+year+' belum diterbitkan.'):!d?empty('Jadual belum tersedia.'):baseReference?(d.officialAvailable?p13Slots(d.officialRows)||empty('Tiada waktu dijadualkan.'):empty('Jadual rasmi belum tersedia.')):!d.school?empty(/CUTI/i.test(d.status)?'Hari cuti.':'Bukan hari persekolahan atau Takwim belum disahkan.'):d.programmePending?empty('Jadual program belum disahkan.'):hasProgramme&&!d.programme?empty('Tiada program khas pada hari ini.'):!d.available?empty('Jadual program belum tersedia.'):p13Slots(d.rows)||empty('Tiada waktu dijadualkan.');
 const dayCard=i=>{const d=record?.days[i],date=d?.date||(week?.monday?new Date(Date.parse(week.monday+'T12:00:00Z')+i*86400000).toISOString().slice(0,10):'');return '<div class="p06r1-schedule-card p13ui-day"><div class="p06r1-bluehead"><strong>'+esc(P03_DAYS[i])+'</strong><span class="p13ui-day-date">'+esc(p13DateLabel(date))+'</span></div><div class="p03-list" aria-busy="'+Boolean(p12Request)+'">'+rows(d)+'</div></div>';};
 const cards=(p03Day===-1&&record?P03_DAYS.map((_,i)=>dayCard(i)).join(''):dayCard(p03Day>=0&&p03Day<5?p03Day:0));
 return '<section class="p03-schedule p13ui-schedule">'+programmeTabs+pick+caption+tabs+cards+'</section>';
}
