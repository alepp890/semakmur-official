/* ===== MERGED: Fi-KeberadaanGuru-V61.js ===== */
/* Integrated lab UI, no direct Firestore writes. Real identity always checked by backend. */
// V6.2A: label paparan sahaja. Nilai Firestore, API, pilihan borang dan CSV tidak diubah.
function krLabel(value){
 const labels={PAIRING_DITERUSKAN:'GURU PASANGAN KEKAL',PECAH_PAIRING:'GURU PASANGAN DIALIHKAN',
  PAIRING_TERHENTI:'GURU PASANGAN TIDAK LAGI KEKAL',JADUAL_ASAL_DIPULIHKAN:'RELIEF DIBATALKAN',
  DIBATALKAN_GPK:'RELIEF DIBATALKAN OLEH GPK',
  DIBATALKAN_SIM:'RELIEF DIBATALKAN',TIADA_GANTI:'TIADA GURU GANTI',
  ADMIN_SISTEM:'ADMIN SISTEM',RELIEF_PEMANTAU:'PEMANTAU RELIEF'};
 const s=String(value??'');
 const key=s.trim().toUpperCase().replace(/ +/g,'_');
 if(Object.prototype.hasOwnProperty.call(labels,key))return labels[key];
 return s.replace(/_/g,' ');
}
function krMessage(value){
 // Format kod status dalam mesej, bukan URL, nama fail atau nilai borang.
 return String(value??'').replace(/(^|[^\w./-])([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)(?![\w/-]|\.[A-Za-z0-9])/g,(_,prefix,code)=>prefix+krLabel(code));
}
function krRowLabel(r){
 if(r.status==='DIBATALKAN')return 'RELIEF DIBATALKAN';
 if(r.status==='PAIRING_DITERUSKAN'||r.status==='JADUAL_ASAL_DIPULIHKAN'||
    ['DIBATALKAN_GPK','DIBATALKAN_SIM'].includes(r.status))return krLabel(r.status);
 if(r.status==='DIAGIH'&&r.assignmentMode==='PECAH_PAIRING')return krLabel(r.assignmentMode);
 return krLabel(r.status||r.assignmentMode||'—');
}

(()=>{'use strict';
 const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),bridge=()=>window.KB61Bridge;
 let state=null,busy=false,serial=0,officialBusy=false;
 const names={TIDAK_HADIR:'MIA — Tidak Hadir Tanpa Makluman',MIA:'MIA — Tidak Hadir Tanpa Makluman',KELUAR:'Kebenaran keluar',RASMI:'Urusan rasmi',KECEMASAN:'Kecemasan / keluar',MC:'MC',CRK:'CRK',CTR:'CTR'};
 function text(id,s,error=false){const n=$(id);n.textContent=krMessage(s);n.classList.toggle('kb61-error',error);}
 function options(rows){return rows.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} · ${esc(krLabel(s.category))}</option>`).join('');}
 function eventAt(){return $('kb61-clock').value==='CUSTOM'?$('kb61-clock-custom').value:$('kb61-clock').value;}
 function fillSelect(id,items,selected){const n=$(id),old=selected||n.value;n.innerHTML=items.map(x=>`<option value="${esc(x.value)}">${esc(x.label)}</option>`).join('');if(items.some(x=>x.value===old))n.value=old;}
 function times(res){
  const slots=res.slots||[],start=new Map(),end=new Map();
  const record=(map,t,s)=>{if(!map.has(t))map.set(t,new Set());for(const n of s.periodNos||[s.periodNo])if(n)map.get(t).add(n);};
  for(const s of slots){record(start,s.from,s);record(end,s.to,s);}
  const label=set=>[...set].sort((a,b)=>a-b).map(n=>'W'+n).join(' / ');
  const entries=(map,suffix)=>[...map].sort((a,b)=>a[0].localeCompare(b[0])).map(([value,set])=>({value,label:value+' · '+suffix+' '+label(set)}));
  const starts=entries(start,'Mula'),ends=entries(end,'Tamat'),last=ends.at(-1)?.value||'';
  const newDay=$('kb61-from').dataset.date!==res.date;
  fillSelect('kb61-from',starts,newDay?starts[0]?.value:$('kb61-from').value);
  fillSelect('kb61-to',ends,newDay?last:$('kb61-to').value);
  $('kb61-from').dataset.date=res.date;
  const events=new Map([['07:25','07:25 · Agihan utama']]);
  for(const [t,set] of start)if(t!=='07:25')events.set(t,t+' · Mula '+label(set)+(end.has(t)?' / Tamat '+label(end.get(t)):''));
  for(const [t,set] of end)if(!events.has(t))events.set(t,t+' · Tamat '+label(set));
  const items=[...events].filter(([v])=>v>='07:25').sort((a,b)=>a[0].localeCompare(b[0])).map(([value,label])=>({value,label}));
  items.push({value:'CUSTOM',label:'Masa lain…'});
  fillSelect('kb61-clock',items,newDay?res.lastAt||'07:25':$('kb61-clock').value||'07:25');
  const custom=$('kb61-clock-custom');custom.max='23:59';if(newDay)custom.value=res.lastAt||'07:25';
  if(res.lastAt&&eventAt()<res.lastAt){if(items.some(x=>x.value===res.lastAt))$('kb61-clock').value=res.lastAt;else{$('kb61-clock').value='CUSTOM';custom.value=res.lastAt;}}
  $('kb61-clock-custom-row').hidden=$('kb61-clock').value!=='CUSTOM';
 }
 function showNotice(message,error=false){const n=$('kb61-notice');n.hidden=!message;n.textContent=krMessage(message);n.classList.toggle('kb61-notice-ok',!error);n.classList.toggle('kb61-notice-error',error);}
 function role(){return $('kb61-role').value;}
 function ready(){return bridge()?.roles().includes('ADMIN_SISTEM');}
 function date(){return $('kb61-date').value;}
 function sync(){const t=$('kb61-type').value,ras=t==='RASMI',inside=ras&&$('kb61-scope').value==='DALAM',half=!['CRK','CTR','MC'].includes(t)&&$('kb61-period').value==='SEPARUH';
  $('kb61-scope-row').hidden=!ras;$('kb61-task-row').hidden=!inside;$('kb61-emergency-row').hidden=t!=='KECEMASAN';$('kb61-period-row').hidden=['CRK','CTR','MC'].includes(t);$('kb61-from-row').hidden=$('kb61-to-row').hidden=!half;
  $('kb61-type').querySelector('[value=MIA]').disabled=role()!=='GPK';for(const option of $('kb61-type').options){if(option.value!=='MIA')option.disabled=role()!=='GURU';}$('kb61-add').querySelector('button[type=submit]').disabled=role()==='GB'||!!state?.sourceError||!!state?.archived||!state?.slots?.length;if(role()!=='GB'&&$('kb61-type').selectedOptions[0]?.disabled){$('kb61-type').value=role()==='GPK'?'MIA':'CRK';return sync();}actions();}
 function actions(){const records=state?.records||[],r=records.find(x=>x.key===$('kb61-target').value),opts=[];if(r&&r.lifecycle==='AKTIF'){
  if(role()==='GURU'){if(r.registeredByRole==='GURU'){if(r.policySchema===1?['REQUIRED','OPTIONAL'].includes(r.docPolicy):true)opts.push(['BUKTI','Tandakan bukti dimuat naik (ujian)']);if(!state?.lastAt)opts.push(['BATAL','Batalkan sebelum jadual dijana']);else opts.push(['PULANG_AWAL','Kembali awal / program tamat awal → pulihkan jadual']);}if(['MIA','TIDAK_HADIR'].includes(r.type))opts.push(['PENJELASAN','Beri penjelasan']);}
  else if(role()==='GPK'){if(r.docMock&&!r.docReviewed)opts.push(['SEMAK_BUKTI','Semak bukti']);if(['MC','KECEMASAN','KELUAR','MIA','TIDAK_HADIR'].includes(r.type)||r.type==='RASMI'&&r.scope==='DALAM')opts.push(['SOKONG','Sokong / sahkan'],['TOLAK','Tidak sokong']);if(r.type==='KECEMASAN'&&r.task==='UMUM')opts.push(['KATEGORI','Tentukan kategori akhir']);if(['MIA','TIDAK_HADIR'].includes(r.type))opts.push(['BATAL','Betulkan / Batal MIA']);}else opts.push(['BATAL_GB','GB · Batal keberadaan']);}
  const prev=$('kb61-action').value;$('kb61-action').innerHTML=opts.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('');if(opts.some(x=>x[0]===prev))$('kb61-action').value=prev;$('kb61-final-row').hidden=$('kb61-action').value!=='KATEGORI';$('kb61-act').querySelector('button').disabled=!opts.length||busy||!!state?.sourceError||!!state?.archived;}
 function render(res){state=res;times(res);showNotice(res.sourceError|| (res.archived?'Snapshot ujian lama. Simpan eksport jika perlu dan kosongkan tarikh ujian untuk jana dengan LIVE.':res.notice||''),!!res.sourceError||!!res.archived);if(!$('kb61-end-date').value||$('kb61-end-date').value<date())$('kb61-end-date').value=date();const st=$('kb61-staff'),old=st.value;st.innerHTML=options(res.staff||[]);if([...st.options].some(o=>o.value===old))st.value=old;
  const records=res.records||[],active=records.filter(r=>r.lifecycle==='AKTIF');const target=$('kb61-target'),prev=target.value;target.innerHTML=active.map(r=>`<option value="${esc(r.key)}">${esc(r.name)} · ${esc(names[r.type]||krLabel(r.type))} · ${esc(r.from)}</option>`).join('');if(active.some(r=>r.key===prev))target.value=prev;$('kb61-act').hidden=!active.length;
  $('kb61-records').innerHTML=records.length?`<table class="kb61-table"><thead><tr><th>Guru / Kategori</th><th>Pematuhan</th><th>Kesan</th></tr></thead><tbody>${records.map(r=>`<tr><td><strong>${esc(r.name)}</strong><small>${esc(names[r.finalType||r.type]||krLabel(r.type))} · ${esc(r.from)}–${esc(r.to)} · ${esc(krLabel(r.registeredByRole))}${r.seriesDays>1?` · Siri ${esc(r.seriesStart)} → ${esc(r.seriesEnd)}`:''}</small></td><td>${esc(krLabel(r.compliance))}${r.docMock?'<small>Bukti simulasi '+(r.docReviewed?'disemak':'ada')+'</small>':''}</td><td>${r.lifecycle==='TAMAT_AWAL'?(r.type==='RASMI'&&r.scope==='DALAM'&&r.task==='SEKAT_CALON'?`Tugas tamat ${esc(r.returnAt)} · Sekatan calon ditarik balik`:`Kembali awal ${esc(r.returnAt)} · Waktu seterusnya dipulihkan`):r.lifecycle==='DIBATALKAN'?(r.gbKeepRelief?'Tidak sah · Relief diterbitkan kekal':'Dibatalkan · Tidak aktif'):r.effect==='MENUNGGU_GPK'?'Menunggu pengesahan / bukti · Relief belum dicetuskan':r.effect==='SEKAT_CALON'?'Sekat calon':'Relief diperlukan'}${r.actions?.length?`<details><summary>Log (${r.actions.length})</summary>${r.actions.map(a=>`<small>${esc(krLabel(a.asRole))} · ${esc(krLabel(a.kind))} · ${esc(krMessage(a.note))}</small>`).join('')}</details>`:''}</td></tr>`).join('')}</tbody></table>`:'<p>Tiada rekod ujian. Boleh jana hari tanpa ketidakhadiran.</p>';
  const pending=res.revision!==res.appliedRevision;
  text('kb61-state',res.conflict?'Tarikh ini sudah dijana dalam Makmal e-Relief biasa. Reset minggu/tarikh di modul tersebut dahulu.':`${active.length} rekod aktif · ${active.filter(r=>r.compliance!=='LENGKAP').length} belum lengkap · ${res.lastAt?'Agihan terakhir '+res.lastAt:'Belum jana 7.25 pagi'}${pending?' · Ada perubahan belum diterapkan':''} · ${res.timetableVersion?'LIVE '+res.timetableVersion:'Jadual LIVE tidak tersedia'}`);
  if(!res.lastAt&&$('kb61-clock').value!=='CUSTOM')$('kb61-clock').value='07:25';$('kb61-run').disabled=res.conflict||busy||!!res.sourceError||!!res.archived||!res.slots?.length;
  const s=res.summary,o=res.optimization;const rs=res.rows||[];
  $('kb61-result').innerHTML=s?`<p><strong>${Number(s.diagih||0)} diagih · ${Number(s.tiada||0)} kosong · ${Number(s.pairingDiteruskan||0)} guru pasangan kekal · ${Number(s.handover||0)} serah tugas · ${Number(s.dipulihkan||0)} dipulihkan</strong></p>${o?`<p>${esc(o.solver||'Reshuffle')}: ${esc(o.before)} → ${esc(o.after)} · ${o.provenMaximum?'Optimum model':'Optimum belum dibuktikan'}${o.emergencyAuto?' · Kecemasan auto: '+(o.emergencyTeachers||[]).length+' guru relief ketiga':''}</p>`:''}<div class="kb61-scroll"><table class="kb61-table"><thead><tr><th>Waktu</th><th>Kelas / subjek</th><th>Guru ganti / penerus</th><th>Status</th></tr></thead><tbody>${rs.map(r=>`<tr><td>W${esc(r.periodNo||'—')}<small>${esc(r.from)}–${esc(r.to)}</small></td><td>${esc(r.className||r.classId)} · ${esc(r.subject)}<small>${esc((r.originalNames||[]).join(' / '))}</small></td><td>${esc(r.replacementName||(r.continuingNames||[]).join(' / ')||'—')}</td><td>${esc(r.manualBackup?'MANUAL '+r.manualTier:r.emergencyAuto?'KECEMASAN AUTO':krRowLabel(r))}</td></tr>`).join('')}</tbody></table></div>${(res.historyRows||[]).length?`<div class="kb61-restored"><h4>Jadual asal dipulihkan · ${res.historyRows.length} slot</h4><div class="kb61-scroll"><table class="kb61-table"><thead><tr><th>Waktu</th><th>Kelas / Subjek</th><th>Guru hakiki kembali</th><th>Status</th></tr></thead><tbody>${res.historyRows.map(r=>`<tr><td>W${esc(r.periodNo)} · ${esc(r.from)}–${esc(r.to)}</td><td>${esc(r.className||r.classId)} · ${esc(r.subject)}</td><td>${esc((r.originalNames||[]).join(' / '))}</td><td>RELIEF DIBATALKAN</td></tr>`).join('')}</tbody></table></div></div>`:''}`:'<p>Belum ada hasil agihan integrasi.</p>';actions();}
 async function call(action,payload={},label='Menyimpan rekod ujian…'){if(busy||!ready())return;busy=true;const my=++serial,day=date();const panel=$('panel-makmal');const disabled=[...panel.querySelectorAll('button,input,select')].map(n=>[n,n.disabled]);disabled.forEach(([n])=>n.disabled=true);$('kb61-loading').hidden=false;$('kb61-loading').textContent=label;
  try{const result=await bridge().api(action,{date:day,revision:state?.revision??0,...payload});if(my===serial&&ready()&&day===date()){render(result);return result;}return null;}
  catch(e){if(my===serial){text('kb61-state',e.message||String(e),true);showNotice(e.message||String(e),true);}return null;}
  finally{if(my===serial){busy=false;$('kb61-loading').hidden=true;disabled.forEach(([n,v])=>n.disabled=v);sync();$('kb61-run').disabled=!!state?.conflict||!!state?.sourceError||!!state?.archived||!state?.slots?.length;}}}
 function open(){if(!ready())return;if(!date()){const d=new Date(bridge().today()+'T12:00:00Z');while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);$('kb61-date').value=d.toISOString().slice(0,10);}return call('kb61Get',{},'Membaca Makmal…');}
 async function official(){if(officialBusy||!bridge()?.roles().includes('GPK'))return;officialBusy=true;$('kb61-official-form').hidden=true;text('kb61-official-state','Menyemak akses rasmi…');try{const result=await bridge().api('kb61OfficialStaff');if(!bridge()?.roles().includes('GPK'))return;$('kb61-official-staff').innerHTML=options(result.staff||[]);$('kb61-official-date').value=bridge().today();$('kb61-official-from').value=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());$('kb61-official-form').hidden=!result.enabled;text('kb61-official-state',result.enabled?'Pendaftaran MIA diaktifkan untuk GPK sahaja. Nyatakan pemerhatian, bukan keputusan tatatertib.':'Pendaftaran rasmi masih dikunci. Gunakan Makmal Admin dahulu.');}catch(e){text('kb61-official-state',e.message||String(e),true);}finally{officialBusy=false;}}
 function clear(){serial++;busy=false;state=null;for(const n of $('panel-makmal').querySelectorAll('button,input,select'))n.disabled=false;$('kb61-records').textContent='';$('kb61-result').textContent='';$('kb61-staff').innerHTML='';$('kb61-target').innerHTML='';$('kb61-act').hidden=true;$('kb61-loading').hidden=true;$('kb61-official-form').hidden=true;$('panel-makmal').hidden=true;$('panel-daftar').hidden=true;for(const id of ['makmal','daftar'])document.querySelector(`[data-tab=${id}]`).hidden=true;}
 window.KB61={open,official,clear};
 for(const id of ['kb61-role','kb61-type','kb61-scope','kb61-period','kb61-target','kb61-action'])$(id).addEventListener('change',sync);
 $('kb61-next-day').addEventListener('click',()=>{const d=new Date(date()+'T12:00:00Z');do{d.setUTCDate(d.getUTCDate()+1);}while([0,6].includes(d.getUTCDay()));$('kb61-date').value=d.toISOString().slice(0,10);$('kb61-end-date').value=$('kb61-date').value;state=null;showNotice('');open();});
 $('kb61-date').addEventListener('change',()=>{state=null;$('kb61-end-date').value=date();showNotice('');open();});$('kb61-clock').addEventListener('change',()=>{$('kb61-clock-custom-row').hidden=$('kb61-clock').value!=='CUSTOM';});$('kb61-from').addEventListener('change',()=>{if($('kb61-to').value<=$('kb61-from').value){const to=[...$('kb61-to').options].find(o=>o.value>$('kb61-from').value);if(to)$('kb61-to').value=to.value;}});$('kb61-refresh').addEventListener('click',open);
 $('kb61-add').addEventListener('submit',async e=>{e.preventDefault();const r=await call('kb61Add',{asRole:role(),staffId:$('kb61-staff').value,endDate:$('kb61-end-date').value||date(),type:$('kb61-type').value,scope:$('kb61-scope').value,task:$('kb61-type').value==='KECEMASAN'?$('kb61-emergency').value:$('kb61-task').value,period:$('kb61-period').value,from:$('kb61-from').value,to:$('kb61-to').value,note:$('kb61-note').value});if(r)$('kb61-note').value='';});
 $('kb61-act').addEventListener('submit',async e=>{e.preventDefault();if(['BATAL','BATAL_GB','PENJELASAN','PULANG_AWAL'].includes($('kb61-action').value)&&$('kb61-act-note').value.trim().length<6){text('kb61-state','Masukkan catatan sekurang-kurangnya 6 aksara.',true);return;}const r=await call('kb61Act',{key:$('kb61-target').value,asRole:role(),kind:$('kb61-action').value,at:eventAt(),finalType:$('kb61-final').value,note:$('kb61-act-note').value});if(r)$('kb61-act-note').value='';});
 $('kb61-run').addEventListener('click',()=>call('kb61Run',{at:eventAt()},'Menjana relief V6.2 · membaca keberadaan, mengoptimumkan agihan dan menyimpan audit… Jangan tekan berulang kali.'));
 $('kb61-reset').addEventListener('click',()=>{const t=prompt('Padam Makmal keberadaan dan snapshot integrasi bagi tarikh ini sahaja? Tiada data rasmi diubah. Taip KOSONGKAN MAKMAL');if(t==='KOSONGKAN MAKMAL')call('kb61Reset',{confirmToken:t},'Mengosongkan tarikh ujian…');});
 $('kb61-official-refresh').addEventListener('click',official);$('kb61-official-form').addEventListener('submit',async e=>{e.preventDefault();if(officialBusy)return;officialBusy=true;const btn=e.target.querySelector('button');btn.disabled=true;try{const res=await bridge().api('kb61OfficialRegister',{staffId:$('kb61-official-staff').value,date:$('kb61-official-date').value,from:$('kb61-official-from').value,to:$('kb61-official-to').value,note:$('kb61-official-note').value,confirmToken:$('kb61-official-confirm').value});text('kb61-official-state',res.note||'Direkod rasmi.');$('kb61-official-confirm').value='';$('kb61-official-note').value='';}catch(err){text('kb61-official-state',err.message||String(err),true);}finally{officialBusy=false;btn.disabled=false;}});sync();
})();

;

/* ===== MERGED: Fi-KeberadaanGuru.js ===== */
/* SeMAKMUR Fi V5.0 — Keberadaan + Relief Automatik; tanpa Penyelaras wajib. */
/* SeMAKMUR Fi e-Keberadaan V6.7-SPARK: frontend UI refinements and atomic audit. Firebase Storage is DISABLED (Spark plan).
   Real Firebase data and role-based views; no role-switching demo. */
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const str=x=>String(x??'').trim(), localDay=()=>{if(kb123Mode)return kb123Ctx().date;const x=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(new Date()).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));return `${x.year}-${x.month}-${x.day}`};
const kb123Mode=new URLSearchParams(location.search).get('sim123')==='1';
function kb123Ctx(){if(!kb123Mode)return null;try{const x=parent.FiSimulation123?.context();if(x)return x;}catch(_){}throw Error('Konteks ujian tidak tersedia. Buka semula dari Mod Ujian.');}
function kb123Api(op,p={}){kb123Ctx();return parent.FiDashboard.sim123KR('keberadaan',op,p,window);}
async function kb123Reload(){const b=await kb123Api('kbBoot');user={uid:b.uid,email:b.email,name:b.profile.namaPenuh};profile={profile:b.profile};roles=realRoles=b.roles||[];myRecords=b.mine||[];records=isAdmin()?b.records||[]:myRecords;todayReliefRows=b.relief||[];myRelief=todayReliefRows.filter(r=>r.replacementUid===user.uid);kb107Options=b.options;kb107Verified=true;kb106AdminReady=statsLoaded=kbR5OwnReady=kbR5ReliefReady=true;$('user-label').textContent=user.name;$('mode-label').textContent='UJIAN';kb107Types();syncForm();draw();}
const niceDay=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)?x.split('-').reverse().join('/'):str(x);
const TYPE={CRK:'CRK',CTR:'CTR',MC:'Cuti Sakit (MC)',RASMI:'Urusan Rasmi / Bengkel / LDP / PLC',KECEMASAN:'Kecemasan',TIDAK_HADIR:'MIA — Tidak Hadir Tanpa Makluman',MIA:'MIA — Tidak Hadir Tanpa Makluman'};
let statsLoaded=false,user=null,roles=[],realRoles=[],profile=null,records=[],myRecords=[],reliefQueue=[],myRelief=[],reliefStaff=[],todayReliefRows=null,tab='borang',busy=false,db=null,fns=null,unsubs=[];
let kb106Epoch=0,kb106ListSeq=0,kb106AdminReady=false,kb106PendingId='';
let kbR5ListTask=null,kbR5OwnReady=false,kbR5ReliefReady=false,kbR5Uid, kbR5PendingBody='';
function kbR5Log(op,source,start){console.info('[KB-PERF-R5]',JSON.stringify({op,source,ms:Math.round(performance.now()-start)}));}
function kbR5MonitorTab(){return tab==='tindakan';}
function kbR5MaybeMonitor(){if(FI_EMBED&&parent.FiH05ModuleActive&&!parent.FiH05ModuleActive(window))return;if(isAdmin()&&kbR5MonitorTab()&&!kb106AdminReady&&!kbR5ListTask)void kb106Refresh();}
function kbR5Clear(){kb107Close();kb107Reset();++kb106Epoch;++kb106ListSeq;unsubs.forEach(fn=>fn());unsubs=[];kb82Clear();records=[];myRecords=[];myRelief=[];reliefQueue=[];todayReliefRows=null;kb106AdminReady=statsLoaded=kbR5OwnReady=kbR5ReliefReady=false;user=null;roles=[];realRoles=[];profile=null;kbR5ListTask=null;}

const has=r=>roles.includes(r);
function kb106Refresh(force=false){
 if(kb123Mode)return kb123Reload();
 if(!user||!isAdmin())return Promise.resolve();
 if(kbR5ListTask&&force!==true)return kbR5ListTask;
 const epoch=kb106Epoch,seq=++kb106ListSeq,uid=user.uid,started=performance.now();kb106AdminReady=false;statsLoaded=false;records=[];draw();
 const task=(async()=>{try{const r=await transportDoc('fiRecovery106','',null,{operation:'kbList'});if(epoch!==kb106Epoch||seq!==kb106ListSeq||uid!==user?.uid||!isAdmin())return;
 if(!Array.isArray(r.records))throw Error('BB0106_READ_HOLD');records=r.records;$('kb107-live').textContent='';kb106AdminReady=statsLoaded=true;draw();kbR5Log('monitor','API',started);
 showMessage('');
 }catch(e){if(epoch!==kb106Epoch||seq!==kb106ListSeq)return;records=[];kb106AdminReady=statsLoaded=false;draw();kbR5Log('monitor','HOLD',started);showMessage('Pemantauan belum disahkan: '+e.message,'error');}})();
 kbR5ListTask=task;void task.finally(()=>{if(kbR5ListTask===task)kbR5ListTask=null;});return task;
}

const isAdmin=()=>roles.some(r=>['ADMIN_SISTEM','GPK','GB'].includes(r));
const isReliefViewer=()=>roles.some(r=>['ADMIN_SISTEM','GPK','GB','RELIEF_PEMANTAU'].includes(r));
const docRequired=r=>r.policySchema===1?r.docPolicy==='REQUIRED':['CRK','CTR','CUTI'].includes(r.finalType||r.type)||(r.type==='RASMI'&&r.scope==='LUAR');
const docAllowed=r=>r.policySchema===1?['REQUIRED','OPTIONAL'].includes(r.docPolicy):docRequired(r);
const kb107ProofReady=r=>r.policySchema===1?(!docRequired(r)||r.docReviewed===true)&&(!r.gpkRequired||r.gpkStatus==='disahkan'):(r.type==='MC'?r.gpkStatus==='disahkan':r.docReviewed===true);
const reliefLabel=r=>(r.type==='RASMI'&&r.scope==='LUAR'&&r.docPath&&r.relief==='belum'?'Menunggu Semakan Surat':r.type==='RASMI'&&r.scope==='DALAM'&&r.task==='SEKAT_CALON'?'Tidak Boleh Diberi Relief':({belum:'Belum Relief',sah:'Relief Dengan Pengesahan',tanpa:'Relief Tanpa Sokongan',sementara:'Relief Direkod (legacy)',tiada:'Tiada Relief',dikecualikan:'Tidak Boleh Diberi Relief'}[r.relief]||'Belum Relief'));
const reliefTone=r=>r.relief==='sah'||r.relief==='dikecualikan'?'success':r.relief==='tanpa'||r.relief==='sementara'?'warning':'neutral';
function status(r){
 if(r.lifecycle==='TAMAT_AWAL')return ['Kembali Awal · Jadual Dikemas Kini','success'];
 if(r.lifecycle==='DIBATALKAN')return [r.gbCancelled?'Dibatalkan GB · Tidak Sah':'Dibatalkan',r.gbCancelled?'danger':'neutral'];
 if(r.gpkStatus==='ditolak')return ['Tidak Disokong','danger'];
 if(r.registeredByAdmin&&!r.finalType)return [r.teacherExplanation?'Menunggu Kategori':'Menunggu Penjelasan','warning'];
 if(docRequired(r)&&!r.docPath)return ['Dokumen Belum Lengkap','warning'];
 if(requireGpk(r)&&r.gpkStatus==='menunggu')return ['Menunggu GPK','warning'];
 if(docRequired(r)&&r.docPath&&!r.docReviewed)return ['Menunggu Semakan Bukti','warning'];
 if(r.gpkStatus==='disahkan')return ['Disokong GPK','success'];
 if(r.docReviewed===true)return ['Bukti Disemak','success'];
 return ['Direkodkan','success'];
}
function completed(r){ if(r.lifecycle==='DIBATALKAN')return true;
 return !(r.registeredByAdmin&&!r.finalType||docRequired(r)&&!r.docPath || requireGpk(r)&&r.gpkStatus==='menunggu' || docRequired(r)&&r.docPath&&!r.docReviewed);
}
function needAttention(r){return r.lifecycle!=='DIBATALKAN'&&(!completed(r)||r.gpkStatus==='ditolak'||r.rphPolicy==='EXEMPT'&&!r.leaveVerified);}
const requireGpk=r=>r.policySchema===1?r.gpkRequired===true:['TIDAK_HADIR','MIA'].includes(r.type)||r.type==='MC'||r.type==='KECEMASAN'||r.type==='RASMI'&&r.scope==='DALAM';
function needsCompliance(r){return r.lifecycle!=='DIBATALKAN'&&docRequired(r)&&(!r.docPath||!r.docReviewed);}
function needActionForRole(r){
 if(r.testMode===true||r.lifecycle==='DIBATALKAN')return false;
 if(kb107Allowed()&&r.masterVersion>0&&r.rphPolicy==='EXEMPT'&&!r.leaveVerified&&r.ownerUid!==user?.uid&&r.gpkStatus!=='ditolak')return true;
 return (has('GPK')||has('GB')&&r.registeredByAdmin)&&(r.registeredByAdmin&&!r.finalType||requireGpk(r)&&r.gpkStatus==='menunggu'||needsCompliance(r));
}
function needsTeacherAction(r){return r.lifecycle!=='DIBATALKAN'&&r.ownerUid===user?.uid&&(docRequired(r)&&!r.docPath||r.registeredByAdmin&&!r.teacherExplanation);}
function showMessage(msg='',kind='info'){const a=$('alert');a.hidden=!msg;a.textContent=krMessage(msg);a.style.background=kind==='error'?'#fff0f1':'#fff5e7';a.style.color=kind==='error'?'#a2454e':'#855815';}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;setTimeout(()=>{$('toast').hidden=true},3600)}
function showActionError(error){
 const message=String(error?.message||error||'Tindakan gagal.');
 if(!$('dialog').hidden){
  let node=document.getElementById('fi-action-error');
  if(!node){node=document.createElement('div');node.id='fi-action-error';node.setAttribute('role','alert');
   node.style.cssText='margin:10px 0;padding:12px 14px;border:1px solid #eab3b3;border-radius:10px;background:#fff0f1;color:#9f2935;font-size:13px;line-height:1.6;white-space:pre-wrap;';
   $('dialog-content').prepend(node);}
  node.textContent='Tindakan belum berjaya: '+krMessage(message);
  node.scrollIntoView({block:'nearest'});
 }else showMessage('Tindakan belum berjaya: '+message,'error');
 console.error('Fi e-Keberadaan:',message);
}
// BB0107 Master Cuti V2.0.
const kb107Seed={"groups":{"PERKHIDMATAN":"Perkhidmatan","KELUARGA":"Peribadi, keluarga dan kecemasan","AGAMA":"Keagamaan dan kebudayaan","KESIHATAN":"Perubatan dan penjagaan orang sakit","PERTUBUHAN":"Pertubuhan, kesatuan dan kemasyarakatan","LAIN":"Urusan lain","CTR_KELOMPOK":"CTR Kelompok","LEGASI":"Kod legasi"},"entries":[{"code":"CR","name":"Cuti Rehat Tahunan","group":"PERKHIDMATAN","reference":"SR.5.1.1","active":true,"rph":"REQUIRED"},{"code":"CSG","name":"Cuti Separuh Gaji","group":"PERKHIDMATAN","reference":"SR.5.1.2","active":true,"rph":"EXEMPT"},{"code":"CTG","name":"Cuti Tanpa Gaji","group":"PERKHIDMATAN","reference":"SR.5.1.3","active":true,"rph":"EXEMPT"},{"code":"CTG_PASANGAN","name":"Cuti Tanpa Gaji Mengikut Pasangan","group":"PERKHIDMATAN","reference":"SR.5.1.4","active":true,"rph":"EXEMPT"},{"code":"CRK","name":"Cuti Rehat Khas","group":"PERKHIDMATAN","reference":"SR.5.1.5","active":true,"rph":"REQUIRED"},{"code":"CR_KURSUS","name":"Cuti Rehat / CRK selepas berkursus melebihi 12 bulan","group":"PERKHIDMATAN","reference":"SR.5.1.7","active":true,"rph":"REQUIRED"},{"code":"BELAJAR","name":"Cuti Belajar","group":"PERKHIDMATAN","reference":"SR.5.1.8","active":true,"rph":"EXEMPT"},{"code":"JAGA_ANAK","name":"Cuti Menjaga Anak","group":"KELUARGA","reference":"SR.5.2.2","active":true,"rph":"EXEMPT"},{"code":"CTR_PENGAJIAN","name":"CTR Pengajian Separuh Masa","group":"KELUARGA","reference":"SR.5.2.5","active":true,"rph":"REQUIRED"},{"code":"HAJI","name":"Cuti Haji","group":"AGAMA","reference":"SR.5.3.1","active":true,"rph":"REQUIRED"},{"code":"CTR_KAAMATAN_GAWAI","name":"CTR Pesta Kaamatan / Hari Gawai","group":"AGAMA","reference":"SR.5.3.4","active":true,"rph":"REQUIRED"},{"code":"CTR_VAISAKHI","name":"CTR Vaisakhi","group":"AGAMA","reference":"SR.5.3.5","active":true,"rph":"REQUIRED"},{"code":"CTR_SONGKRAN","name":"CTR Songkran","group":"AGAMA","reference":"SR.5.3.8","active":true,"rph":"REQUIRED"},{"code":"BERSALIN","name":"Cuti Bersalin","group":"KESIHATAN","reference":"SR.5.4.1","active":true,"rph":"EXEMPT"},{"code":"CTR_ORGAN","name":"CTR Menderma Organ","group":"KESIHATAN","reference":"SR.5.4.3","active":true,"rph":"REQUIRED"},{"code":"KUARANTIN_ANAK","name":"Cuti Menjaga Anak Kuarantin / Pengasingan","group":"KESIHATAN","reference":"SR.5.4.4","active":true,"rph":"REQUIRED"},{"code":"SAKIT_TKB","name":"Cuti Sakit Tibi, Kusta dan Barah","group":"KESIHATAN","reference":"SR.5.4.7","active":true,"rph":"REQUIRED"},{"code":"SAKIT_LANJUTAN","name":"Cuti Sakit Lanjutan","group":"KESIHATAN","reference":"SR.5.4.8","active":true,"rph":"REQUIRED"},{"code":"MC","name":"Cuti Sakit (MC)","group":"KESIHATAN","reference":"SR.5.4.9","active":true,"rph":"REQUIRED"},{"code":"KECEDERAAN","name":"Cuti Kecederaan","group":"KESIHATAN","reference":"SR.5.4.10","active":true,"rph":"REQUIRED"},{"code":"CTR_SUKAN","name":"CTR Pertandingan Sukan","group":"PERTUBUHAN","reference":"SR.5.5.1","active":true,"rph":"REQUIRED"},{"code":"LATIHAN_SUKARELA","name":"Cuti Latihan Pasukan Sukarela","group":"PERTUBUHAN","reference":"SR.5.5.2","active":true,"rph":"REQUIRED"},{"code":"CTR_PERSATUAN","name":"CTR Aktiviti Pertubuhan / Persatuan","group":"PERTUBUHAN","reference":"SR.5.5.3","active":true,"rph":"REQUIRED"},{"code":"CTR_KEPIMPINAN","name":"CTR Kursus Kepimpinan Belia / Kesatuan Sekerja","group":"PERTUBUHAN","reference":"SR.5.5.8","active":true,"rph":"REQUIRED"},{"code":"CTR_MESYUARAT_IKHTISAS","name":"CTR Mesyuarat Agung Persatuan Ikhtisas","group":"PERTUBUHAN","reference":"SR.5.5.9","active":true,"rph":"REQUIRED"},{"code":"GANTIAN","name":"Cuti Gantian","group":"LAIN","reference":"SR.5.6.1","active":true,"rph":"REQUIRED"},{"code":"CTR_ISTERI_BERSALIN","name":"CTR — Isteri Bersalin","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"EXEMPT"},{"code":"CTR_KEMATIAN","name":"CTR — Kematian Ahli Keluarga Terdekat","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_JAGA_KELUARGA","name":"CTR — Menjaga Ahli Keluarga Sakit","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_UMRAH","name":"CTR — Umrah","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_AGAMA","name":"CTR — Keagamaan","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_PEPERIKSAAN","name":"CTR — Mengambil Peperiksaan","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_MAHKAMAH","name":"CTR — Hadir Mahkamah Luar Ibu Pejabat","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_KOPERASI","name":"CTR — Aktiviti Koperasi","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_LAWATAN","name":"CTR — Lawatan Kebudayaan Luar Negeri","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_MUSABAQAH","name":"CTR — Musabaqah Al-Quran","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_PLKN","name":"CTR — Jurulatih PLKN","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_KHIDMAT","name":"CTR — Khidmat Masyarakat","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_ILMU","name":"CTR — Sumbangan Ilmu Antarabangsa","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_PERTUKARAN","name":"CTR — Program Pertukaran Antarabangsa","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_MBK","name":"CTR — Mesyuarat / Bengkel / Seminar MBK","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_UNDI","name":"CTR — Hari Mengundi","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_HEMODIALISIS","name":"CTR — Rawatan Hemodialisis","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR_PERAYAAN","name":"CTR — Perayaan","group":"CTR_KELOMPOK","reference":"SR.5.7.1","active":true,"rph":"REQUIRED"},{"code":"CTR","name":"Cuti Tanpa Rekod (rekod legasi)","group":"LEGASI","reference":"LEGASI","active":true,"rph":"REQUIRED"}]};
let kb107WatchEpoch=0,kb107Stop=null,kb107Catalog=null,kb107Draft=null,kb107Base=null,kb107Dirty=false,kb107Conflict=false,kb107Busy=false,kb107Fresh=false;
function kb107Allowed(){if(kb123Mode)return false;return realRoles.includes('ADMIN_SISTEM')||realRoles.includes('GB')||realRoles.includes('GPK')&&['GPK PENTADBIRAN','PENOLONG KANAN PENTADBIRAN'].includes(String(profile?.profile?.jawatan||'').trim().toUpperCase());}
function kb107Close(){++kb107WatchEpoch;if(kb107Stop)kb107Stop();kb107Stop=null;kb107Catalog=kb107Draft=kb107Base=null;kb107Dirty=kb107Conflict=kb107Busy=kb107Fresh=false;const el=$('kb107-items');if(el)el.replaceChildren();$('kb107-metrics').textContent='';$('kb107-status').textContent='';$('kb107-save').disabled=$('kb107-add').disabled=$('kb107-effective').disabled=$('kb107-migrate').disabled=true;}
function kb107Tomorrow(){return new Date(Date.parse(localDay()+'T00:00:00Z')+86400000).toISOString().slice(0,10);}
function kb107Msg(s){$('kb107-status').textContent=s;}
function kb107R4Policy(row){
 const immediate=['MC','KUARANTIN_ANAK'].includes(row.code);
 return {docPolicy:row.docPolicy??'REQUIRED',gpkRequired:row.gpkRequired??immediate,reliefGate:row.reliefGate??(immediate?'IMMEDIATE':'AFTER_APPROVAL')};
}
function kb107Adopt(c){
 const v=c.versions.slice(-1)[0];
 kb107Catalog=c;kb107Base=c.revision;kb107Draft=JSON.parse(JSON.stringify(v?.entries||kb107Seed.entries)).map(r=>({...r,...kb107R4Policy(r)}));kb107Dirty=false;kb107Conflict=false;
 $('kb107-effective').value=v?.effectiveFrom>localDay()?v.effectiveFrom:kb107Tomorrow();
 kb107Render();
}
let kb107Mode='jenis';
$('kb107-mode').onclick=e=>{
 const target=e.target.closest('button[data-mode]');if(!target||!kb107Allowed())return;
 kb107Mode=target.dataset.mode;kb107Render();
};
function kb107Metrics(){
 const active=kb107Draft.filter(x=>x.active),ex=active.filter(x=>x.rph==='EXEMPT').length;
 $('kb107-metrics').textContent='Draf · '+active.length+' aktif daripada '+kb107Draft.length+' jenis · '+(active.length-ex)+' wajib RPH · '+ex+' dikecualikan';
}
function kb107Render(){
 const root=$('kb107-items');root.replaceChildren();
 const policy=kb107Mode!=='jenis';
 document.querySelectorAll('#kb107-mode button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===kb107Mode)));
 $('kb107-add').hidden=policy;
 $('kb107-effective').disabled=$('kb107-migrate').disabled=!kb107Fresh||kb107Busy||kb107Conflict||!kb107Draft;
 $('kb107-reload').disabled=kb107Busy;
 $('kb107-metrics').textContent='';
 if(kb107Draft)kb107Metrics();
 $('kb107-save').disabled=!kb107Fresh||kb107Busy||kb107Conflict||!kb107Draft;
 $('kb107-add').disabled=!kb107Fresh||kb107Busy||kb107Conflict||!kb107Draft;
 if(!kb107Draft)return;
 const out=document.createDocumentFragment(), filter=$('kb107-search').value.trim().toLowerCase();
 for(const [group,label] of Object.entries(kb107Seed.groups)){
  const entries=kb107Draft.filter(x=>x.group===group&&(!filter||(x.name+' '+x.code).toLowerCase().includes(filter)));
  if(!entries.length)continue;
  const section=document.createElement('section'),heading=document.createElement('h3');heading.textContent=label;section.append(heading);
  for(const r of entries){
   const block=document.createElement('div');block.className=policy?'item policy':'item';const title=document.createElement('strong');title.textContent=policy?r.name+' · '+r.code+(r.active?'':' (Tidak aktif)'):r.code;block.append(title);
   const field=(caption,control)=>{const l=document.createElement('label');l.className='fieldrow';const span=document.createElement('span');span.textContent=caption;l.append(span,control);block.append(l);};
   if(kb107Mode==='operasi'){
   const choice=(caption,key,values)=>{const select=document.createElement('select');for(const [value,label] of values)select.append(new Option(label,value));select.value=String(r[key]);select.onchange=()=>{r[key]=key==='gpkRequired'?select.value==='true':select.value;kb107Dirty=true;};field(caption,select);};
   choice('Dokumen','docPolicy',[['REQUIRED','Wajib'],['OPTIONAL','Pilihan'],['NONE','Tidak perlu']]);
   choice('Pengesahan / sokongan GPK','gpkRequired',[['true','Perlu'],['false','Tidak perlu']]);
   choice('Relief','reliefGate',[['IMMEDIATE','Automatik · tidak tunggu sokongan'],['AFTER_APPROVAL','Selepas pengesahan / semakan bukti']]);
   }else if(policy){
   const sel=document.createElement('select');for(const [value,label] of [['REQUIRED','Perlu RPH'],['EXEMPT','Dikecualikan RPH']])sel.append(new Option(label,value));sel.value=r.rph;sel.onchange=()=>{r.rph=sel.value;kb107Metrics();kb107Dirty=true;};field('Ketetapan RPH',sel);
   }else{
   const input=document.createElement('input');input.maxLength=110;input.value=r.name;input.oninput=()=>{r.name=input.value;kb107Dirty=true;};field('Nama cuti',input);
   const reference=document.createElement('input');reference.maxLength=80;reference.value=r.reference;reference.oninput=()=>{r.reference=reference.value;kb107Dirty=true;};field('Rujukan',reference);
   const active=document.createElement('select');active.append(new Option('Aktif','true'),new Option('Nyahaktif','false'));active.value=String(r.active);active.onchange=()=>{r.active=active.value==='true';kb107Metrics();kb107Dirty=true;};field('Status',active);
   const cat=document.createElement('select');for(const [key,name] of Object.entries(kb107Seed.groups))cat.append(new Option(name,key));cat.value=r.group;cat.onchange=()=>{r.group=cat.value;kb107Dirty=true;kb107Render();};field('Kategori',cat);
   }
   for(const el of block.querySelectorAll('input,select'))el.disabled=!kb107Fresh||kb107Busy||kb107Conflict;
   section.append(block);
  }
  out.append(section);
 }
 root.append(out);if(!root.childElementCount)root.textContent='Tiada jenis cuti sepadan.';
}
function kb107Error(error){
 const code=String(error?.code||error?.message||'').replace(/^firestore\//,'');
 if(code==='permission-denied')return 'Akses ditolak (permission-denied). Semak sesi, peranan dan Rules BB0107.';
 if(code==='unauthenticated')return 'Sesi tidak sah. Log masuk semula.';
 if(code==='unavailable'||code==='deadline-exceeded')return 'Pelayan belum dapat dihubungi. Semak rangkaian.';
 if(code==='invalid-data')return 'Format data tidak sah. Semak versi master.';
 return 'Sambungan gagal. Cuba sambung semula.';
}
function kb107Watch(){
 if(!kb107Allowed()||!user||!db||!fns||tab!=='mastercuti'){kb107Close();return;}
 if(kb107Stop)return;
 const watchEpoch=++kb107WatchEpoch,epoch=kb106Epoch,uid=user.uid;kb107Msg('Menunggu data Master Cuti daripada Firestore…');
 kb107Stop=fns.onSnapshot(fns.doc(db,'semakmur_kb107_master','catalog01'),{includeMetadataChanges:true},s=>{
  if(watchEpoch!==kb107WatchEpoch||epoch!==kb106Epoch||uid!==user?.uid||!kb107Allowed()||tab!=='mastercuti')return;
  kb107Fresh=!s.metadata.fromCache&&!s.metadata.hasPendingWrites;if(!kb107Fresh){kb107Msg('Data belum disahkan oleh server. Simpan dikunci.');kb107Render();return;}
  const c=s.exists()?s.data():{schema:1,revision:0,versions:[]};
  if(c.schema!==1||!Number.isSafeInteger(c.revision)||!Array.isArray(c.versions)){kb107Fresh=false;kb107Msg('Struktur master tidak sah.');kb107Render();return;}
  if(kb107Dirty&&kb107Base!==c.revision){kb107Conflict=true;kb107Catalog=c;kb107Msg('Master telah berubah. Salin pindaan anda sebelum muat semula.');kb107Render();return;}
  if(!kb107Dirty)kb107Adopt(c);else kb107Render();
  const latest=c.versions.at(-1);
  kb107Msg(!latest?'Belum ada versi sekolah. Pilihan asas CRK, CTR dan MC kekal sehingga tarikh kuat kuasa versi pertama.':
    'Versi '+c.revision+' · '+(latest.effectiveFrom>localDay()?'Berjadual mulai '+latest.effectiveFrom+'. Simpan versi akan menggantikan jadual ini.':'Berkuat kuasa sejak '+latest.effectiveFrom+'.'));
 },e=>{if(watchEpoch!==kb107WatchEpoch||epoch!==kb106Epoch||uid!==user?.uid)return;kb107Fresh=false;kb107Msg('Master · '+kb107Error(e)+' Tekan Muat semula dalam tab ini.');kb107Render();});
}
$('kb107-effective').min=kb107Tomorrow();$('kb107-effective').onchange=()=>{kb107Dirty=true;};
$('kb107-search').oninput=kb107Render;
$('kb107-reload').onclick=()=>{if(kb107Dirty&&!confirm('Buang pindaan master yang belum disimpan?'))return;kb107Close();kb107Watch();};
$('kb107-add').onclick=()=>{
 if(!kb107Allowed()||!kb107Fresh||kb107Busy||kb107Conflict||!kb107Draft)return;
 const code=prompt('Kod unik jenis cuti (A–Z, 0–9, garis bawah)')?.trim().toUpperCase();
 if(!code)return;if(!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)||kb107Draft.some(x=>x.code===code)){kb107Msg('Kod tidak sah atau sudah digunakan.');return;}
 const name=prompt('Nama jenis cuti')?.trim();if(!name||name.length>110)return;
 kb107Draft.push({code,name,group:'LAIN',reference:'SEKOLAH',active:false,rph:'REQUIRED',...kb107R4Policy({code})});kb107Dirty=true;$('kb107-search').value=code;kb107Render();kb107Msg('Jenis baharu belum aktif. Semak status, kategori dan tanggungjawab RPH sebelum simpan.');
};
$('kb107-save').onclick=async()=>{
 if(!kb107Allowed()||!kb107Fresh||kb107Busy||kb107Conflict||!kb107Draft)return;
 if(kb107Draft.some(r=>r.reliefGate==='AFTER_APPROVAL'&&!r.gpkRequired&&r.docPolicy!=='REQUIRED')){kb107Msg('Relief selepas pengesahan memerlukan sokongan GPK atau dokumen wajib. Semak tetapan.');return;}
 if(!confirm('Simpan versi Master Cuti berkuat kuasa '+$('kb107-effective').value+'?'))return;
 const epoch=kb106Epoch,uid=user.uid,expected=kb107Base;kb107Busy=true;kb107Dirty=true;kb107Render();
 try{
  const r=await transportDoc('fiRecovery106','',null,{operation:'kbMasterSave',expectedVersion:expected,effectiveFrom:$('kb107-effective').value,entries:kb107Draft});
  if(epoch!==kb106Epoch||uid!==user?.uid||tab!=='mastercuti')return;
  if(r.status!=='SAVED'||!r.catalog||r.catalog.revision!==expected+1)throw Error('Respons simpanan tidak lengkap.');
  // Await authoritative listener/readback; response alone does not unlock stale editor.
  kb107Dirty=false;kb107Conflict=false;kb107Fresh=false;kb107Adopt(r.catalog);kb107Msg('Simpanan diakui. Menunggu bacaan server.');
  ++kb107WatchEpoch;if(kb107Stop)kb107Stop();kb107Stop=null;kb107Watch();
 }catch(e){if(epoch===kb106Epoch&&uid===user?.uid&&tab==='mastercuti'){kb107Fresh=false;kb107Msg('Simpanan belum disahkan. Muat semula sebelum cuba lagi. '+e.message);}}
 finally{if(epoch===kb106Epoch&&uid===user?.uid){kb107Busy=false;if(tab==='mastercuti')kb107Render();}}
};

const kb107Desktop=()=>matchMedia('(min-width:900px)').matches&&!matchMedia('(display-mode:standalone)').matches;
function setRoleUI(){
 $('tabs').querySelector('[data-tab=mastercuti]').hidden=!kb107Allowed()||!kb107Desktop();if(tab==='mastercuti'&&(!kb107Allowed()||!kb107Desktop()))tab='borang';
 const personal=roles.filter(r=>['GB','GPK','ADMIN_SISTEM','RELIEF_PEMANTAU'].includes(r)).map(r=>r==='ADMIN_SISTEM'?'Admin Sistem':r==='RELIEF_PEMANTAU'?'Pemantau Relief':r);
 $('role-label').textContent=personal.join(' / ')||'Guru';$('kb106-refresh').hidden=!isAdmin();
 $('tabs').querySelector('[data-tab=tindakan]').hidden=!isReliefViewer();
 $('relief-box').hidden=!isReliefViewer();
 $('tabs').querySelector('[data-tab=makmal]').hidden=kb123Mode||!has('ADMIN_SISTEM')||!kb107Desktop();
 $('kb107-aux').querySelector('[data-tab=daftar]').hidden=kb123Mode||!has('GPK');
 if(tab==='makmal'&&(!has('ADMIN_SISTEM')||!kb107Desktop())||tab==='daftar'&&!has('GPK'))tab='borang';
 if(tab==='tindakan'&&!isReliefViewer())tab='borang';if(tab==='peringatan')tab='borang';
}
// Badge merah = tugasan tertunggak, bukan bilangan rekod dan bukan masa terakhir tab dibuka.
function renderUnread(){
 const counts={
   status:myRecords.filter(needsTeacherAction).length,
   tindakan:records.filter(needActionForRole).length
 };
 for(const [name,id] of [['status','my-count'],['tindakan','work-count']]){
   const node=$(id),n=counts[name];if(!node)continue;
   node.hidden=n===0;node.textContent=n>99?'99+':String(n);
   node.setAttribute('aria-label',n+' tindakan masih tertunggak');
 }
}
let kb107PublicStop=null;
function kb107PublicScope(){
 if(kb123Mode)return;
 const want=!!user&&!!db&&!!fns&&kb107Desktop()&&isAdmin()&&tab==='tindakan';
 if(!want){if(kb107PublicStop){kb107PublicStop();kb107PublicStop=null;}todayReliefRows=null;return;}
 if(kb107PublicStop)return;
 const epoch=kb106Epoch,uid=user.uid;
 const stop=fns.onSnapshot(fns.doc(db,'semakmur_fi_relief_public_harian',localDay()),{includeMetadataChanges:true},snap=>{
  if(epoch!==kb106Epoch||uid!==user?.uid||tab!=='tindakan')return;
  const row=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites&&snap.exists()?snap.data():null;
  todayReliefRows=row?.published===true&&Array.isArray(row.rows)?row.rows:null;renderStats();renderReliefQueue();
 },()=>{if(epoch===kb106Epoch){todayReliefRows=null;renderStats();}});
 kb107PublicStop=stop;unsubs.push(()=>{if(kb107PublicStop===stop){stop();kb107PublicStop=null;}});
}
function renderStats(){
  const visible=kb107Desktop()&&isAdmin()&&tab==='tindakan';$('kb107-stats').hidden=!visible;if(!visible)return;
  const source=isAdmin()?records:myRecords;
  const value=(id,n)=>{const el=$(id);if(el)el.textContent=statsLoaded?String(n):'—';};
  value('kb-stat-total',source.length+kb82Rows(false).length);
  value('kb-stat-pending',source.filter(needAttention).length);
  value('kb-stat-docs',source.filter(r=>docRequired(r)&&!r.docPath&&!r.docName).length);
  // V5.1.1: jangan gabungkan relief V5.0 sejarah dengan jadual rasmi V5.1 hari ini.
  // Tidak diterbitkan => '—', bukannya 0 atau nombor dari enjin lama.
  const published=Array.isArray(todayReliefRows);
  const current=published?todayReliefRows.filter(r=>r.status==='DIAGIH'):[];
  value('kb-stat-relief',published?(isAdmin()?current.length:current.filter(r=>r.replacementUid===user?.uid).length):'—');
  const reliefLabel=$('kb-stat-relief')?.previousElementSibling;
  if(reliefLabel)reliefLabel.textContent=isAdmin()?'Relief Aktif Hari Ini':'Relief Saya Hari Ini';
  const desc=$('kb-stat-scope');
  if(desc)desc.textContent=has('ADMIN_SISTEM')?'Semua rekod rasmi':isAdmin()?'Rekod dibenarkan mengikut peranan':'Permohonan saya';
  const note=$('kb-stat-updated');
  if(note)note.textContent=statsLoaded?'Berdasarkan rekod yang berjaya dibaca · maks. 100 rekod':isAdmin()?'Buka Tindakan & Makluman untuk statistik rasmi.':'Menunggu pengesahan data Firestore';
}
const listFilterValue={status:'SEMUA',tindakan:'SEMUA'};
function draw(){
 setRoleUI();kb107PublicScope();
 document.querySelectorAll('#tabs [data-tab],#kb107-aux [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab||b.dataset.tab==='tindakan'&&tab==='daftar'));
 ['borang','status','tindakan','makmal','daftar','mastercuti'].forEach(k=>$('panel-'+k).hidden=k!==tab);
 $('kb107-aux').hidden=!isAdmin()||!['tindakan','daftar'].includes(tab);
 $('kb-filter-top').hidden=!['status','tindakan'].includes(tab);
 $('list-status-filter').disabled=['borang','makmal','daftar','mastercuti'].includes(tab);
 $('list-status-filter').value=tab==='borang'?'SEMUA':(listFilterValue[tab]||'SEMUA');
 // Badge dikira daripada keadaan semasa setiap rekod, bukan masa dibaca.
 renderUnread();
 if(tab==='mastercuti')kb107Watch();else if(kb107Stop)kb107Close();
 if(tab==='status'){renderMine();renderMyRelief();}
 if(tab==='tindakan'){renderActions();renderReliefQueue();}
 if(tab!=='tindakan')kb82Clear();
 renderStats();
}
// Kad ringkas, tidak memaparkan ID teknikal atau status relief.
function cardStatus(r){
 if(r.lifecycle==='DIBATALKAN')return [r.gbCancelled?'Dibatalkan GB · Tidak Sah':'Dibatalkan',r.gbCancelled?'danger':'neutral'];
 if(r.registeredByAdmin&&!r.finalType)return status(r);
 if(requireGpk(r)&&r.gpkStatus==='menunggu')return ['Tindakan GPK','warning'];
 return status(r);
}
function recordDateText(r){
 const dates=niceDay(r.start)+(r.end!==r.start?' – '+niceDay(r.end):'');
 return dates+(r.period==='SEPARUH'&&r.from&&r.to?' · '+r.from+' – '+r.to:'');
}
function compact(r,context){
 const [label,tone]=cardStatus(r);
 const category=r.leaveName||TYPE[r.finalType||r.type]||r.type;
 const intent=r.lifecycle==='DIBATALKAN'?(r.gbKeepReliefDate?'Tidak sah · Jadual relief diterbitkan kekal':'Dibatalkan'):r.reliefStopAt?'Relief dihentikan':r.reliefGate==='AFTER_APPROVAL'&&!r.reliefApproved&&!kb107ProofReady(r)?'Menunggu pengesahan relief':r.type==='RASMI'&&r.scope==='DALAM'&&r.task==='SEKAT_CALON'?'Sekat calon relief':'Keperluan relief direkod';
 const subtitle=context==='mine'?'':`<div class="item-owner">${esc(r.ownerName||'Guru')}</div>`;
 return `<div class="item"><button class="record-card" data-card-id="${esc(r.id)}" data-context="${esc(context)}" type="button" aria-label="Lihat butiran ${esc(category)}"><span class="item-main"><span class="item-heading"><strong class="item-title">${esc(category)}</strong><span class="pill ${tone}">${esc(label)}</span></span><span class="item-date-new">${esc(recordDateText(r))} · ${esc(intent)}</span>${subtitle}</span><span class="chevron" aria-hidden="true">›</span></button></div>`;
}
function requestExplanation(r){
 const label=cardStatus(r)[0];
 if(r.lifecycle==='DIBATALKAN')return ['Permohonan dibatalkan','Rekod ini telah dibatalkan. Relief bagi waktu yang belum bermula akan dibatalkan secara automatik.'];
 if(r.gpkStatus==='ditolak')return ['Permohonan tidak disokong','Sila rujuk catatan pentadbir. Status pematuhan tidak membatalkan keperluan relief selagi ketidakhadiran masih aktif.'];
 if(r.lifecycle==='TAMAT_AWAL')return ['Kembali awal telah direkod','Slot yang belum bermula akan dipulihkan. Jadual yang sudah berlangsung kekal sebagai sejarah.'];
 if(r.registeredByAdmin&&!r.finalType)return ['Rekod ketidakhadiran oleh pentadbir','Ini rekod pemerhatian, bukan keputusan tatatertib. Guru perlu memberi penjelasan; GPK/GB menentukan kategori. Relief diproses berasingan.'];
 if(docRequired(r)&&!r.docPath&&!r.docName)return ['Dokumen sokongan diperlukan','Permohonan ini belum mempunyai dokumen kelulusan atau surat sokongan yang direkodkan. Sila kemukakan dokumen melalui saluran rasmi sekolah. Gunakan butang Muat Naik Dokumen untuk melengkapkan bukti melalui storan Google Drive sekolah.'];
 if(requireGpk(r)&&r.gpkStatus==='menunggu')return ['Menunggu tindakan GPK','Permohonan ini sedang menunggu semakan atau sokongan Guru Penolong Kanan. Status belum bermaksud kelulusan cuti rasmi.'];
 if(r.relief==='sementara')return ['Relief sementara direkodkan','Perlindungan kelas sementara telah direkodkan untuk operasi sekolah. Ia bukan bukti kelulusan cuti rasmi; dokumen dan keputusan akhir masih perlu disemak.'];
 if(r.relief==='tanpa')return ['Relief tanpa sokongan lengkap','Kelas boleh dilindungi sementara, tetapi dokumen atau pengesahan masih belum lengkap. Permohonan perlu tindakan susulan mengikut prosedur sekolah.'];
 if(r.gpkStatus==='disahkan')return ['Pengesahan direkodkan','Sokongan GPK telah direkodkan. Semak kategori permohonan dan dokumen bagi memastikan semua syarat dipenuhi sebelum rekod dianggap selesai.'];
 if(r.docReviewed===true)return ['Dokumen telah disemak','Dokumen sokongan telah ditandakan sebagai disemak. Semak status tindakan dan rekod rasmi sebelum menganggap urusan selesai.'];
 return ['Status permohonan: '+label,'Permohonan telah direkodkan dan sedang melalui proses semakan. Sila lihat sejarah tindakan.'];
}
let kbR4PopupSeq=0;
function kbR4MayChange(r){
 const today=localDay();
 if(!r.end||r.end<today)return false;
 if(r.end>today)return true;
 return typeof r.kbR4Until==='number'&&r.kbR4Until>Date.now();
}
function openRecord(r,context){
 const [label,tone]=cardStatus(r);
 const category=r.leaveName||TYPE[r.finalType||r.type]||r.type;
 const [summaryTitle,summaryText]=requestExplanation(r);
 const bits=[
   `<div class="record-summary"><span class="pill ${tone}">${esc(label)}</span></div>`,
   `<section class="kb-popup-status-explanation" role="status"><strong>${esc(summaryTitle)}</strong><p>${esc(summaryText)}</p></section>`,
   `<div class="popup-field"><span>Nama Guru</span><strong>${esc(r.ownerName||user?.name||'Guru')}</strong></div>`,
   `<div class="popup-field"><span>Kategori</span><strong>${esc(category)}</strong></div>`,
   `<div class="popup-field"><span>Tarikh / Masa</span><strong>${esc(recordDateText(r))}</strong></div>`,
   r.scope?`<div class="popup-field"><span>Lokasi</span><strong>${esc(r.scope==='LUAR'?'Luar sekolah':'Dalam sekolah')}</strong></div>`:'',
   r.note?`<div class="popup-field"><span>Tujuan / Catatan</span><strong>${esc(r.note)}</strong></div>`:'',
   r.registeredByAdmin?`<div class="popup-field"><span>Sumber</span><strong>Daftar oleh pentadbir</strong></div>`:'',
   r.teacherExplanation?`<div class="popup-field"><span>Penjelasan guru</span><strong>${esc(r.teacherExplanation)}</strong></div>`:'',
   r.adminNote?`<div class="popup-field"><span>Catatan Pentadbir</span><strong>${esc(r.adminNote)}</strong></div>`:'',
   r.docName?`<div class="popup-field"><span>Dokumen</span><button class="doclink" data-open-doc="${esc(r.id)}" type="button">${esc(r.docName)}</button></div>`:'',
   '<div id="kb-r4-popup-actions">'+actionButtons(r,context)+'</div>'
 ];
 openDialog(category,bits.filter(Boolean).join(''));
 const seq=kbR4PopupSeq,uid=user?.uid;
 if(r.end===localDay()&&r.lifecycle!=='DIBATALKAN'&&(r.ownerUid===uid||context==='action'&&(has('GB')||has('GPK')&&r.registeredByAdmin))){
  const node=$('kb-r4-popup-actions');
  transportDoc('fiRecovery106',r.id,null,{operation:'kbActionWindow'}).then(result=>{
   if(seq!==kbR4PopupSeq||uid!==user?.uid||!node.isConnected||result.revision!==r.revision)return;
   node.innerHTML=actionButtons({...r,kbR4Until:result.until},context);
   if(result.until>Date.now())setTimeout(()=>{if(seq===kbR4PopupSeq&&node.isConnected)node.innerHTML=actionButtons(r,context);},Math.min(2147483647,result.until-Date.now()+20));
  }).catch(()=>{}); // Fail closed; documents and compliance remain accessible.
 }
}
function actionButtons(r,context){
 let buttons=[];const b=(action,label,cls='secondary')=>`<button class="${cls} mini" data-do="${action}" data-id="${esc(r.id)}" type="button">${label}</button>`;
 if(r.lifecycle!=='DIBATALKAN'){
  if(r.ownerUid===user?.uid){
    if(r.registeredByAdmin)buttons.push(b('kb61Explain','Beri Penjelasan'));
    if(docAllowed(r)&&!r.docPath)buttons.push(b('upload','Muat Naik Dokumen'));
    if(!r.registeredByAdmin&&r.lifecycle!=='TAMAT_AWAL'&&kbR4MayChange(r)){buttons.push(b('cancelRequest','Batalkan Permohonan','danger'));
    if(!r.reliefStopAt&&r.start<=localDay())buttons.push(b('kb64ReturnEarly','Kembali Awal · Pulihkan Jadual','success'));}
  }
  if(context==='action'&&r.registeredByAdmin&&(has('GPK')||has('GB'))){
    if(has('GPK')&&r.lifecycle!=='TAMAT_AWAL'&&kbR4MayChange(r))buttons.push(b('kb61Cancel','Betulkan MIA','danger'));
    if(has('GPK')&&r.gpkStatus==='menunggu')buttons.push(b('kb61Support','Semak MIA','success'),b('kb61Reject','Tidak Sokong','danger'));
    if(has('GPK')&&r.ownerUid!==user.uid&&docAllowed(r)&&r.docPath&&!r.docReviewed)buttons.push(b('reviewProof','Tanda Bukti Disemak','success'));
  }else if(context==='action'&&has('GPK')){
    if(r.ownerUid!==user.uid&&requireGpk(r)&&r.gpkStatus==='menunggu')buttons.push(b('support',r.reliefGate==='AFTER_APPROVAL'&&(!docRequired(r)||r.docReviewed)?'Sahkan · Aktifkan Relief':'Sokong / Sahkan','success'),b('reject','Tidak Sokong','danger'));
    if(r.ownerUid!==user.uid&&r.type==='KECEMASAN'&&r.task==='UMUM'&&r.gpkStatus==='disahkan'&&!r.finalType)buttons.push(b('final','Tentukan Jenis Cuti'));
    if(r.ownerUid!==user.uid&&docAllowed(r)&&r.docPath&&!r.docReviewed)buttons.push(b('reviewProof','Tanda Bukti Disemak','success'));
  }
 }
 if(context==='action'&&kb107Allowed()&&r.masterVersion>0&&(r.rphPolicy==='EXEMPT'||r.leaveVerified)&&r.ownerUid!==user.uid&&r.lifecycle!=='DIBATALKAN'&&r.gpkStatus!=='ditolak'&&(r.leaveVerified||kb107ProofReady(r)))buttons.push(b(r.leaveVerified?'revokeLeave':'verifyLeave',r.leaveVerified?'Tarik Pengesahan Cuti':'Sahkan Kelulusan Luar',r.leaveVerified?'danger':'success'));
 if(context==='action'&&has('GB')&&r.lifecycle!=='DIBATALKAN'&&kbR4MayChange(r))buttons.push(b('kb62GbCancel','GB · Batal Keberadaan','danger'));
 return buttons.length?`<div class="actions">${buttons.join('')}</div>`:'';
}
function showList(id,rows,context){$(id).innerHTML=rows.length?rows.map(r=>compact(r,context)).join(''):'<div class="empty">Tiada rekod.</div>';}
function renderMine(){
 const filter=listFilterValue.status;
 const x=myRecords.filter(r=>filter==='SEMUA'||(filter==='AKTIF'?needAttention(r):completed(r))).sort((a,b)=>b.createdMs-a.createdMs);
 if(!kbR5OwnReady){$('status-total').textContent='—';$('my-list').textContent='Rekod sendiri belum disahkan oleh Firestore.';return;}
 $('status-total').textContent=x.length+' rekod';showList('my-list',x,'mine');
}
// Independent projection from the existing read-only daily staffing document.
let kb82Unsub=null,kb82Scope='',kb82Data=null,kb82Date='';
function kb82Clear(){if(kb82Unsub)kb82Unsub();kb82Unsub=null;kb82Scope='';kb82Data=null;kb82Date='';}
function kb82Rows(filtered=true){
 const data=kb82Data;
 if(!isAdmin()||filtered&&listFilterValue.tindakan==='AKTIF'||!data||data.departureSchema!==1||data.date!==localDay()||data.departureStatus==='PERLU SEMAKAN')return [];
 return (Array.isArray(data.departures)?data.departures:[]).filter(x=>x.category==='GURU_PINDAH'&&x.source==='MASTER_STAF_LIVE'&&typeof x.name==='string'&&Number.isInteger(x.slots)&&x.slots>0);
}
function kb82Cards(a){
 return a.map(x=>'<div class="item"><div class="item-main"><div class="item-heading"><strong class="item-title">Guru berpindah</strong><span class="pill success">Automatik · Tiada tindakan</span></div><div class="item-date-new">'+esc(niceDay(kb82Date)+' · '+x.slots+' waktu LIVE')+'</div><div class="item-owner">'+esc(x.name)+'</div></div></div>').join('');
}
function kb82Draw(){if(tab==='tindakan'){renderActions(false);renderStats();}}
function kb82Watch(){
 if(kb123Mode)return;
 if(!isAdmin()||!user||!db||!fns){kb82Clear();return;}
 const date=localDay(),uid=user.uid,scope=uid+'|'+date;
 if(scope===kb82Scope)return;
 if(kb82Unsub)kb82Unsub();kb82Scope=scope;kb82Date=date;kb82Data=null;
 kb82Draw();
 kb82Unsub=fns.onSnapshot(fns.doc(db,'semakmur_fi_keberadaan_hari_ini',date),{includeMetadataChanges:true},snap=>{
   if(kb82Scope!==scope||user?.uid!==uid||!isAdmin())return;
   kb82Data=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites&&snap.exists()?snap.data():null;kb82Draw();
 },()=>{if(kb82Scope===scope){kb82Data=null;kb82Draw();}});
}

function renderActions(watch=true){
 if(watch)kb82Watch();
 const filt=listFilterValue.tindakan;
 let x=[...records];
 if(filt==='AKTIF')x=x.filter(r=>has('GB')?r.lifecycle!=='DIBATALKAN':needActionForRole(r));
 if(filt==='SELESAI')x=x.filter(completed);
 x.sort((a,b)=>b.createdMs-a.createdMs);
 $('action-title').textContent=has('GPK')?'Tindakan GPK':has('GB')?'Pemantauan & Pembatalan GB':has('ADMIN_SISTEM')?'Pemantauan Admin Sistem':'Pemantauan e-Relief';
 const departed=kb82Rows();
 $('action-total').textContent=kb106AdminReady?(x.length+departed.length)+' rekod':'—';if(kb106AdminReady){$('action-list').innerHTML=x.length||departed.length?x.map(r=>compact(r,'action')).join('')+kb82Cards(departed):'<div class="empty">Tiada rekod.</div>';}else $('action-list').textContent='Pemantauan rasmi belum disahkan. Klik Muat Semula Rekod.';
}
function reliefTag(r){if(r.status==='DIAGIH'&&r.assignmentMode==='PECAH_PAIRING')return 'Guru Pasangan Dialihkan';return ({DIAGIH:'Guru Ganti Ditugaskan',TIADA_GANTI:'Tiada Guru Ganti',DIBATALKAN:'Relief Dibatalkan',DIBATALKAN_GPK:'Relief Dibatalkan oleh GPK',PAIRING_DITERUSKAN:'Guru Pasangan Kekal',JADUAL_ASAL_DIPULIHKAN:'Relief Dibatalkan',PERLU_SERAH_TUGAS:'Perlu Serah Tugas'})[r.status]||krLabel(r.status)||'Belum Agih';}
function reliefItem(r,admin=false){
 const tone=r.status==='DIAGIH'?'success':r.status==='TIADA_GANTI'||r.status==='PERLU_SERAH_TUGAS'?'warning':'neutral';
 const controls=admin&&has('GPK')&&['DIAGIH','TIADA_GANTI','DIBATALKAN_GPK'].includes(r.status)?`<div class="actions"><button class="secondary mini" type="button" data-relief-action="replaceSlot" data-relief-id="${esc(r.id)}">Tukar / Pilih Guru</button><button class="danger mini" type="button" data-relief-action="cancelSlot" data-relief-id="${esc(r.id)}">Batalkan Relief</button></div>`:'';
 return `<div class="item" style="padding:11px"><div class="detail-line"><strong>${esc(r.teacherName||'Guru asal')}</strong> · ${esc(niceDay(r.date))} · ${esc(r.from||'')}–${esc(r.to||'')}</div><div class="detail-line">${esc(r.className||r.classId||'Kelas')} · ${esc(r.subject||'')} <span class="pill ${tone}">${esc(reliefTag(r))}</span></div>${r.replacementName?`<div class="detail-line">Guru ganti: <strong>${esc(r.replacementName)}</strong></div>`:''}${r.notes?`<div class="detail-line">${esc(krMessage(r.notes))}</div>`:''}${controls}</div>`;
}
function renderReliefQueue(){
 const q=$('relief-queue');if(!q)return;
 const x=Array.isArray(todayReliefRows)?todayReliefRows.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.from||'').localeCompare(b.from||'')):[];
 $('relief-total').textContent=String(x.filter(r=>['DIAGIH','TIADA_GANTI','PERLU_SERAH_TUGAS'].includes(r.status)).length);
 q.innerHTML=x.length?x.map(r=>reliefItem(r,false)).join(''):'<div class="empty">Jadual relief belum diterbitkan atau belum tersedia. Gunakan modul Smart e-Relief untuk tindakan rasmi.</div>';if(!Array.isArray(todayReliefRows))$('relief-total').textContent='—';
 const pending=x.filter(r=>r.status==='TIADA_GANTI'||r.status==='PERLU_SERAH_TUGAS').length;
 const btn=$('relief-alert-count');if(btn){btn.hidden=!pending;btn.textContent=String(pending);}
}
function renderMyRelief(){
 const list=$('my-relief-list');if(!list)return;
 if(!kbR5ReliefReady){list.textContent='Tugasan relief belum disahkan oleh Firestore.';return;}
 const x=myRelief.filter(r=>r.engineVersion===3&&r.status==='DIAGIH');
 list.innerHTML=x.length?x.map(r=>reliefItem(r,false)).join(''):'<div class="empty">Tiada tugasan relief untuk anda.</div>';
}
// Live staff projection. No master history or inactive rows are read by the form.
let kb107Options=null,kb107Timer=null;
function kb107ForDate(date){
 return kb107Options?.versions.filter(v=>v.effectiveFrom<=date).at(-1)||
  {version:0,entries:kb107Options?kb107Seed.entries.filter(r=>['CRK','CTR','MC'].includes(r.code)).map(r=>({...r,rph:'REQUIRED'})):[]};
}
let kb107Group='CUTI',kb107Verified=false,kb107Reconnect=null;
function kbR4Category(row){
 if(row.code==='MC')return 'MC';
 if(row.code==='KUARANTIN_ANAK')return 'KUARANTIN';
 if(row.code==='CTR'||row.code.startsWith('CTR_')||row.group==='CTR_KELOMPOK')return 'CTR';
 return 'PERKHIDMATAN';
}
function kb107Types(){
 const el=$('type'),previous=el.value,v=kb107ForDate($('start').value||localDay()),cat=$('kb107-category').value;
 const leave=kb107Group==='CUTI',single=['MC','KUARANTIN'].includes(cat);
 document.querySelectorAll('#kb107-groups button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===kb107Group)));
 $('kb107-category-row').hidden=!leave;$('kb107-category').required=leave;
 $('kb107-leave').hidden=!leave||!cat||single;el.required=leave&&!!cat&&!single;
 if(!leave){el.replaceChildren(new Option(kb107Group,kb107Group,true,true));return;}
 const rows=v.entries.filter(x=>kbR4Category(x)===cat);
 el.replaceChildren(new Option('Pilih cuti',''));
 if(single){const row=rows[0];if(row)el.replaceChildren(new Option(row.name,row.code,true,true));return;}
 if(cat==='PERKHIDMATAN'){
  for(const [key,label] of [['PERKHIDMATAN','Cuti Perkhidmatan'],['LAIN','Kemudahan cuti lain']]){
   const list=rows.filter(x=>(x.group==='PERKHIDMATAN')===(key==='PERKHIDMATAN'));
   if(list.length){const g=document.createElement('optgroup');g.label=label;list.forEach(x=>g.append(new Option(x.name,x.code)));el.append(g);}
  }
 }else rows.forEach(x=>el.append(new Option(x.name,x.code)));
 el.value=previous;if(!el.value)el.value='';
}
$('kb107-category').onchange=()=>{kb107Types();syncForm();};
$('kb107-groups').onclick=e=>{
 const b=e.target.closest('button[data-group]');
 if(!b||busy||b.dataset.group===kb107Group)return;
 kb107Group=b.dataset.group;$('form-status').textContent='';kb107Types();syncForm();
};
function kb107Hint(){
 const date=$('start').value,hint=$('kb107-hint');
 $('end').max=date?new Date(Date.parse(date)+365*86400000).toISOString().slice(0,10):'';
 hint.dataset.policy='';
 hint.textContent=kb107Group==='CUTI'&&!kb107Verified?'Menunggu pengesahan pilihan cuti. Penghantaran dikunci sementara.':kb107Group==='CUTI'&&$('kb107-category').value&&['MC','KUARANTIN'].includes($('kb107-category').value)&&!$('type').value?'Jenis cuti tidak aktif pada tarikh ini.':'';
}
function kb107Reset(){
 $('kb107-category').value='';clearTimeout(kb107Timer);kb107Options=null;kb107Verified=false;kb107Group='CUTI';kb107Reconnect=null;
 kb107Types();kb107Hint();$('kb107-live').textContent='';$('kb107-retry').hidden=true;
 $('kb107-connection').textContent='Menyambung…';$('kb107-connection').dataset.state='';
}
function kb107Listen(epoch,uid){
 const valid=()=>epoch===kb106Epoch&&user?.uid===uid;
 const admin=isAdmin(),states={options:'wait'},names={options:'Pilihan cuti',signal:'Makluman pentadbir'};
 if(admin)states.signal='wait';
 let stops=[],generation=0,seen,delay=null,disposed=false;
 function paint(){
  const label=$('kb107-connection'),retry=$('kb107-retry');
  const errors=Object.keys(states).filter(k=>!['ok','wait'].includes(states[k]));
  const pending=Object.values(states).includes('wait');
  label.dataset.state=errors.length?'err':pending?'wait':'ok';
  label.textContent=errors.length?errors.map(k=>names[k]+' · '+states[k]).join(' '):pending?
   (navigator.onLine?'Menunggu pengesahan pelayan…':'Luar talian · menunggu rangkaian'):(admin?'Kemas kini langsung aktif':'Pilihan cuti disahkan');
  $('kb107-band').hidden=!errors.length;retry.hidden=!errors.length;
  clearTimeout(delay);
  if(pending&&!errors.length)delay=setTimeout(()=>{if(valid()&&!disposed){$('kb107-band').hidden=false;retry.hidden=false;}},8000);
 }
 function refresh(){
  if(!valid()||disposed||!isAdmin()||!kbR5MonitorTab()||(FI_EMBED&&parent.FiH05ModuleActive&&!parent.FiH05ModuleActive(window)))return;
  if(kbR5ListTask||busy){kb107Timer=setTimeout(refresh,600);return;}
  void kb106Refresh();
 }
 function start(){
  if(!valid()||disposed)return;
  const g=++generation;
  stops.splice(0).forEach(stop=>stop());clearTimeout(kb107Timer);
  kb107Verified=false;kb107Hint();Object.keys(states).forEach(k=>states[k]='wait');paint();
  function watch(key,col,id,apply){
   let ended=false;
   const current=()=>!ended&&!disposed&&valid()&&g===generation;
   function fail(e){
    if(!current())return;
    ended=true;states[key]=kb107Error(e);
    if(key==='options'){kb107Verified=false;kb107Hint();}
    if(key==='signal'){
     clearTimeout(kb107Timer);kb106AdminReady=statsLoaded=false;
     if(/permission-denied|unauthenticated/.test(e?.code||'')){records=[];++kb106ListSeq;kbR5ListTask=null;closeDialog();}
     draw();
    }
    paint();
   }
   try{
    const stop=fns.onSnapshot(fns.doc(db,col,id),{includeMetadataChanges:true},snap=>{
     if(!current())return;
     if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){
      states[key]='wait';
      if(key==='options'){kb107Verified=false;kb107Hint();}
      paint();return;
     }
     states[key]='ok';apply(snap.exists()?snap.data():null);paint();
    },fail);
    stops.push(stop);
   }catch(e){fail(e);}
  }
  watch('options','semakmur_kb107_options','active01',data=>{
   if(data&&(data.schema!==1||!Array.isArray(data.versions)||data.versions.some(v=>!v||!Array.isArray(v.entries)||typeof v.effectiveFrom!=='string'||v.entries.some(x=>!x||!kb107Seed.groups[x.group]||!x.code||!x.name||!['EXEMPT','REQUIRED'].includes(x.rph))))){
    states.options=kb107Error({code:'invalid-data'});kb107Verified=false;kb107Hint();return;
   }
   kb107Verified=true;kb107Options=data||{versions:[]};kb107Types();syncForm();
  });
  let rejoining=g>1;
  if(admin)watch('signal','semakmur_kb107_signal','monitor01',data=>{
   const stamp=data?.changedAt,token=stamp?stamp.seconds+'-'+stamp.nanoseconds:'0';
   const first=seen===undefined,changed=seen!==token;
   seen=token;
   const retry=rejoining;rejoining=false;
   if(!retry&&(first||!changed))return;
   if(retry&&!changed&&!kbR5MonitorTab())return;
   kb106AdminReady=statsLoaded=false;
   $('kb107-live').textContent='Ada perubahan keberadaan. Buka Tindakan / Makluman untuk rekod terkini.';
   clearTimeout(kb107Timer);kb107Timer=setTimeout(refresh,1000);
  });
 }
 const online=()=>{if(Object.values(states).some(s=>s!=='ok'&&s!=='wait'&&!s.includes('permission-denied')))start();};
 kb107Reconnect=start;window.addEventListener('online',online);
 unsubs.push(()=>{disposed=true;++generation;clearTimeout(delay);clearTimeout(kb107Timer);stops.splice(0).forEach(fn=>fn());window.removeEventListener('online',online);if(kb107Reconnect===start)kb107Reconnect=null;});
 start();
}
$('kb107-retry').onclick=()=>{kb107Reconnect?.();};
async function kb107Migration(){
 if(!kb107Allowed()||!kb107Fresh||kb107Dirty||kb107Busy)return;
 const epoch=kb106Epoch,uid=user.uid;
 let after='',changed=0,skipped=0;
 kb107Busy=true;kb107Render();
 try{
  do{
   const op={operation:'kbMigrate',after};
   const dry=await transportDoc('fiRecovery106','',null,op);
   if(epoch!==kb106Epoch||uid!==user?.uid)return;
   let result=dry;
   if(dry.matched){
    if(!confirm('Tambah medan V2 pada '+dry.matched+' rekod lama dalam kelompok ini? Tiada pengecualian RPH diberikan.'))break;
    result=await transportDoc('fiRecovery106','',null,{...op,apply:true});
    if(epoch!==kb106Epoch||uid!==user?.uid)return;
    changed+=result.changed;
   }
   skipped+=result.skipped;after=result.after;
   kb107Msg('Migrasi · '+changed+' dikemas kini, '+skipped+' perlu semakan.');
  }while(after);
 }catch(e){kb107Msg('Migrasi terhenti. Boleh semak semula tanpa menggandakan rekod. '+e.message);}
 finally{if(epoch===kb106Epoch&&uid===user?.uid){kb107Busy=false;kb107Render();}}
}
$('kb107-migrate').onclick=kb107Migration;

function syncForm(){const type=$('type').value,scope=$('scope').value,period=$('period').value;
 const scopeVisible=type==='RASMI',taskVisible=scopeVisible&&scope==='DALAM',emergencyVisible=type==='KECEMASAN',periodVisible=type==='RASMI'||emergencyVisible,timeVisible=periodVisible&&period==='SEPARUH',fileVisible=kb107Group==='CUTI'?!!type&&kb107R4Policy(kb107ForDate($('start').value).entries.find(x=>x.code===type)||{code:type}).docPolicy!=='NONE':scopeVisible&&scope==='LUAR';
 $('scope-row').hidden=!scopeVisible;$('task-row').hidden=!taskVisible;$('emergency-row').hidden=!emergencyVisible;$('period-row').hidden=!periodVisible;$('time-row').hidden=!timeVisible;$('file-row').hidden=!fileVisible;
 $('scope').required=scopeVisible;$('task').required=taskVisible;$('emergency').required=emergencyVisible;$('period').required=periodVisible;$('from').required=timeVisible;$('to').required=timeVisible;
 $('from').disabled=!timeVisible;$('to').disabled=!timeVisible;
 const row=kb107ForDate($('start').value).entries.find(x=>x.code===type);
 $('file-row').querySelector('label').textContent='Dokumen sokongan'+(fileVisible&&(row?kb107R4Policy(row).docPolicy==='REQUIRED':true)?' (wajib dilengkapkan, boleh kemudian)':' (pilihan)');
 if(!fileVisible){$('document').value='';$('document-status').textContent='Pilih PDF, JPG atau PNG (maksimum 5 MB). Fail disimpan secara persendirian di Google Drive sekolah.';}
 $('end').min=$('start').value||localDay();if($('end').value<$('start').value)$('end').value=$('start').value;kb107Hint();
}
function validateFile(file){if(!file)return;const okay=['application/pdf','image/jpeg','image/png'].includes(file.type)&&/\.(pdf|jpe?g|png)$/i.test(file.name);if(!okay)throw Error('Hanya PDF, JPG atau PNG dibenarkan.');if(file.size>5*1024*1024)throw Error('Fail melebihi 5 MB.');}
function payload(){const type=$('type').value,scope=type==='RASMI'?$('scope').value:'',task=type==='RASMI'&&scope==='DALAM'?$('task').value:type==='KECEMASAN'?$('emergency').value:'',start=$('start').value,end=$('end').value;
 if(!type||!start||!end||start<localDay()||end<start)throw Error('Sila semak kategori dan tarikh (hari ini atau akan datang).');if(type==='RASMI'&&!scope||type==='RASMI'&&scope==='DALAM'&&!task||type==='KECEMASAN'&&!task)throw Error('Pilih lokasi dan tujuan urusan yang berkaitan.');
 const period=['RASMI','KECEMASAN'].includes(type)?$('period').value:'PENUH',from=period==='SEPARUH'?$('from').value:'',to=period==='SEPARUH'?$('to').value:'';
 if(period==='SEPARUH'&&(!from||!to||from>=to||start!==end))throw Error('Separuh hari memerlukan satu tarikh dan masa mula/tamat yang sah.');const note=str($('note').value);if(!note||note.length>240)throw Error('Masukkan tujuan ringkas.');
 const file=$('file-row').hidden?null:($('document').files[0]||null);if(file)validateFile(file);
 if(Date.parse(end)-Date.parse(start)>365*86400000)throw Error('Maksimum 366 hari bagi satu rekod.');
 const base={type,scope,task,start,end,period,from,to,note,file};
 if(['RASMI','KECEMASAN'].includes(type))return base;
 const v=kb107ForDate(start);
 if(!kb107Verified||!kb107Options||!v.entries.some(e=>e.code===type))throw Error('Semak semula pilihan cuti untuk tarikh ini.');
 return {...base,type:['CRK','MC','CTR'].includes(type)?type:'CUTI',leaveCode:type,masterVersion:v.version};}
let lastPopupFocus=null;
function closeDialog(){++kbR4PopupSeq;$('dialog').hidden=true;$('dialog-content').innerHTML='';if(lastPopupFocus?.isConnected)lastPopupFocus.focus();lastPopupFocus=null;}
function openDialog(title,html){++kbR4PopupSeq;lastPopupFocus=document.activeElement;$('dialog-title').textContent=title;$('dialog-content').innerHTML=html;$('dialog').hidden=false;$('dialog-close').focus();}
function confirmAction(r,action){
 const titles={verifyLeave:'Saya telah menyemak kelulusan cuti rasmi',revokeLeave:'Tarik pengesahan cuti untuk RPH',kb64ReturnEarly:'Saya Kembali Bertugas · Pulihkan Jadual',cancelRequest:'Batalkan Permohonan Keberadaan',cancelMyRelief:'Saya Boleh Mengajar — Batalkan Relief',reviewProof:'Semak Dokumen',support:'Sokong Keberadaan',reject:'Tidak Sokong',final:'Tentukan Jenis Cuti',upload:'Muat Naik Dokumen',remind:'Rekod Peringatan',kb61Explain:'Penjelasan Guru',kb61Classify:'Tentukan Kategori',kb61Cancel:'Batalkan Rekod Pentadbir',kb61Support:'Sahkan Rekod',kb61Reject:'Tidak Sokong',kb62GbCancel:'Guru Besar · Batalkan Keberadaan'};
 let body=`<p><strong>${esc(r.ownerName||'Guru')}</strong> · ${esc(r.leaveName||TYPE[r.type]||krLabel(r.type))} · ${esc(niceDay(r.start))}</p>`;
 if(action==='upload')body+='<div class="fieldrow"><label for="add-file">Pilih PDF/JPG/PNG</label><input id="add-file" type="file" accept=".pdf,.jpg,.jpeg,.png"></div>';
 if(action==='final'||action==='kb61Classify')body+='<div class="fieldrow"><label for="final-type">Jenis cuti akhir</label><select id="final-type"><option value="CRK">CRK</option><option value="CTR">CTR</option><option value="MC">MC</option><option value="KECEMASAN">Kekal Kecemasan</option></select></div>';
 if(['verifyLeave','revokeLeave'].includes(action))body+='<p>Semak kelulusan melalui saluran rasmi sekolah. Tindakan ini mengemas kini status pengesahan untuk e-RPH.</p>';
 else if(action!=='upload'&&action!=='final')body+='<div class="fieldrow"><label for="admin-note">'+(['cancelRequest','cancelMyRelief','reviewProof'].includes(action)?'Sebab tindakan (wajib)':'Catatan ringkas')+'</label><textarea id="admin-note" rows="2" maxlength="200"></textarea></div>';
 if(action==='cancelRequest')body+='<p>Relief yang belum bermula akan dibatalkan secara automatik. Ini tidak membatalkan cuti dalam HRMIS atau saluran rasmi.</p>';
 if(action==='kb62GbCancel')body+='<p><strong>Pembatalan oleh GB:</strong> jika relief hari ini sudah diterbitkan, jadual sedia ada akan kekal; rekod keberadaan ditandakan tidak sah. Relief hari berikutnya tidak akan dijana daripada rekod ini.</p>';
 if(action==='kb64ReturnEarly')body+='<p>Waktu sudah bermula kekal dalam sejarah. Jadual hakiki bagi kelas yang belum bermula dipulihkan. Kelas sedang berlangsung perlu serah tugas.</p>';
 if(action==='cancelMyRelief')body+='<p>Rekod Keberadaan kekal. Relief yang belum bermula akan dihentikan, manakala waktu berlangsung memerlukan serah tugas.</p>';
 body+=`<div class="actions" style="margin-top:15px;justify-content:flex-end"><button class="secondary mini" id="cancel-action" type="button">Kembali</button><button class="primary mini" id="confirm-action" data-action="${esc(action)}" data-id="${esc(r.id)}" type="button">Sahkan</button></div>`;
 openDialog(titles[action]||'Tindakan',body);
}
async function applyAction(id,act){
 const r=records.find(x=>x.id===id)||myRecords.find(x=>x.id===id);
 if(!r)throw Error('Rekod tidak ditemui.');if(r.testMode===true)throw Error('Rekod ujian lama tidak boleh diubah.');
 if(busy)return;
 const note=str($('admin-note')?.value),fType=$('final-type')?.value;
 if(['verifyLeave','revokeLeave'].includes(act)){
  busy=true;try{await transportDoc('fiRecovery106',id,null,{operation:'kbVerifyLeave',verified:act==='verifyLeave',expectedVersion:r.revision});closeDialog();await kb106Refresh(true);}finally{busy=false;}return;
 }
 if(act.startsWith('kb61')||act==='kb62GbCancel'||act==='kb64ReturnEarly'){const kinds={kb64ReturnEarly:'PULANG_AWAL',kb61Explain:'PENJELASAN',kb61Classify:'KATEGORI',kb61Cancel:'BATAL',kb61Support:'SOKONG',kb61Reject:'TOLAK',kb62GbCancel:'GB_BATAL'};busy=true;try{await transportDoc('kb61OfficialAction',id,null,{kind:kinds[act],note,finalType:fType});closeDialog();toast(act==='kb64ReturnEarly'?'Kembali awal direkod. Semak jadual relief yang dikemas kini.':'Tindakan rasmi direkodkan.');if(isAdmin())await kb106Refresh(true);}finally{busy=false;}return;}
 if(['cancelRequest','cancelMyRelief','reviewProof'].includes(act)){
  if(note.length<6)throw Error('Sila masukkan sebab sekurang-kurangnya 6 aksara.');
  busy=true;try{const result=await transportDoc(act,id,null,{reason:note});closeDialog();toast('Tindakan berjaya direkodkan. '+(result.sync||''));if(isAdmin())await kb106Refresh(true);}
  finally{busy=false;}return;
 }
 if(act==='upload'){
  if(r.ownerUid!==user?.uid)throw Error('Hanya pemohon boleh muat naik.');
  const file=$('add-file')?.files[0];if(!file)throw Error('Pilih dokumen.');validateFile(file);
  busy=true;try{await uploadProof(id,file);closeDialog();toast('Dokumen telah disimpan di Google Drive.');}finally{busy=false;}return;
 }
 if(!has('GPK'))throw Error('Akses GPK diperlukan.');
 busy=true;try{await transportDoc('fiRecovery106',id,null,{operation:'kbReview',kind:act,note,finalType:fType||'',expectedVersion:r.revision});closeDialog();toast('Tindakan direkodkan.');await kb106Refresh(true);}finally{busy=false;}
}
function confirmReliefAction(r,action){
 let body=`<p><strong>${esc(r.className||r.classId||'Kelas')}</strong> · ${esc(niceDay(r.date))} · ${esc(r.from)}–${esc(r.to)}</p>`;
 if(action==='replaceSlot'){
  const opts=reliefStaff.map(x=>`<option value="${esc(x.idStaf)}">${esc(x.name||x.idStaf)}</option>`).join('');
  body+=`<div class="fieldrow"><label for="relief-staff">Guru ganti</label><select id="relief-staff"><option value="">Pilih guru</option>${opts}</select></div>`;
 }
 body+='<div class="fieldrow"><label for="relief-reason">Sebab (wajib)</label><textarea id="relief-reason" rows="2" maxlength="200"></textarea></div>';
 body+=`<div class="actions"><button class="secondary mini" id="cancel-action" type="button">Kembali</button><button class="primary mini" id="confirm-relief" data-relief-action="${esc(action)}" data-relief-id="${esc(r.id)}" type="button">Sahkan</button></div>`;
 openDialog(action==='cancelSlot'?'GPK — Batalkan Relief':'GPK — Tukar Guru Relief',body);
}
async function applyReliefAction(id,action){
 const reason=str($('relief-reason')?.value),staffId=str($('relief-staff')?.value);
 if(reason.length<6)throw Error('Isi sebab sekurang-kurangnya 6 aksara.');
 if(action==='replaceSlot'&&!staffId)throw Error('Pilih guru ganti.');
 busy=true;try{await transportDoc(action,'',null,{reliefId:id,reason,staffId});closeDialog();toast('Perubahan jadual relief direkodkan.');}
 finally{busy=false;}
}
// Every update atomically creates an immutable audit row. A transaction prevents lost writes.
// Browser direct mutation removed (RC9).
// Google Drive via Apps Script Web App. Form POST to isolated iframe avoids Apps Script CORS redirects.
// Never put a service-account key or Drive folder ID in frontend. Endpoint is public, requests require Firebase ID token.
function docEndpoint(){
 const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'').trim();
 if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))
   throw Error('URL Web App Fi-Sync tidak sah. Semak satu fail: Fi-APIConfig.js.');
 return url;
}
function fileBase64(file){return new Promise((resolve,reject)=>{
 const rd=new FileReader();rd.onerror=()=>reject(Error('Fail tidak dapat dibaca.'));
 rd.onload=()=>resolve(String(rd.result).split(',')[1]||'');rd.readAsDataURL(file);
});}
function trustedKbOrigin(origin){try{const u=new URL(origin),h=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&(h==='script.google.com'||h==='script.googleusercontent.com'||h.endsWith('.script.googleusercontent.com')||h.endsWith('-script.googleusercontent.com'));}catch{return false;}}
async function transportDoc(action,id,file,extra={}){
 if(kb123Mode){
  const op=action==='fiRecovery106'?extra.operation:({upload:'kbProof',reviewProof:'kbReviewProof',cancelRequest:'kbCancel',cancelMyRelief:'kbStopRelief'})[action];
  if(!op)throw Error('Tindakan tiada dalam adapter simulasi. Tiada panggilan LIVE.');
  if(action==='upload'){const result=await kb123Api(op,{requestId:id,name:file.name});await kb123Reload();return {...result,fileName:file.name};}
  const {operation:ignored,...clean}=extra;const result=await kb123Api(op,{...clean,requestId:id});if(op!=='kbActionWindow')await kb123Reload();return result;
 }

 if(!user)throw Error('Sesi MOE tidak tersedia.');
 const url=docEndpoint();
 const app=(await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js')).getApps().find(a=>a.name==='semakmur-fi-dashboard');
 if(!app)throw Error('Firebase belum disambungkan.');
 const auth=(await import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js')).getAuth(app);
 if(!auth.currentUser)throw Error('Sila log masuk semula.');
 const epoch=kb106Epoch,uid=user.uid,idToken=await auth.currentUser.getIdToken(true);if(epoch!==kb106Epoch||uid!==user?.uid||auth.currentUser?.uid!==uid)throw Error('Sesi berubah.');
 const nonce=(crypto.randomUUID?.()||String(Date.now())+Math.random().toString(36));
 const body={action,requestId:id,idToken,nonce,...extra};
 if(file){body.fileName=file.name;body.mimeType=file.type;body.base64=await fileBase64(file);}
 return new Promise((resolve,reject)=>{
  const iframe=document.createElement('iframe');iframe.name='fi-doc-'+nonce;iframe.hidden=true;
  iframe.setAttribute('aria-hidden','true');iframe.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');
  const form=document.createElement('form');form.method='POST';form.action=url;form.target=iframe.name;form.hidden=true;
  const f=document.createElement('input');f.name='payload';f.type='hidden';f.value=JSON.stringify(body);form.appendChild(f);
    if(location.origin==='http://localhost:5500'||location.origin==='http://127.0.0.1:5500'){const h01=document.createElement('input');h01.type='hidden';h01.name='fiV5H01ReplyOrigin';h01.value=location.origin;form.appendChild(h01);}
  let ended=false;
  function cleanup(){window.clearTimeout(watchdog);window.removeEventListener('message',onMessage);form.remove();iframe.remove();}
  function onMessage(ev){
   if(!trustedKbOrigin(ev.origin))return;try{let w=ev.source,matched=false;for(let i=0;w&&i<6;i++){if(w===iframe.contentWindow){matched=true;break;}const parent=w.parent;if(parent===w)break;w=parent;}if(!matched)return;}catch(_){return;}
   const data=ev.data;if(data?.channel!=='semakmur-fi-doc-v1'||data.nonce!==nonce)return;
   if(ended)return;ended=true;cleanup();if(epoch!==kb106Epoch||uid!==user?.uid)return reject(Error('Sesi berubah.'));data.ok?resolve(data):reject(Error(data.error||'Operasi dokumen gagal.'));
  }
  const watchdog=window.setTimeout(()=>{if(ended)return;ended=true;cleanup();reject(Error('Tiada respons Apps Script. Semak deployment dan sambungan internet.'));},90000);
  window.addEventListener('message',onMessage);document.body.append(iframe,form);form.submit();
 });
}
async function uploadProof(id,file){
 validateFile(file);
 const result=await transportDoc('upload',id,file);
 if(!result.fileName)throw Error('Respons backend tidak mengesahkan nama fail.');
 return result;
}
async function showDocument(id){
 if(kb123Mode){toast('DOKUMEN UJIAN: hanya metadata lampiran disimpan, bukan fail rasmi.');return;}
 const result=await transportDoc('view',id,null);
 if(!result.base64||!result.mimeType)throw Error('Dokumen tidak dapat dibuka.');
 const binary=atob(result.base64),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const blob=new Blob([bytes],{type:result.mimeType}),u=URL.createObjectURL(blob);
 // Buka dalam tab baru; fallback muat turun jika popup disekat.
 const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';
 a.download=String(result.fileName||'dokumen').replace(/[\/\\]/g,'_');document.body.appendChild(a);a.click();a.remove();
 window.setTimeout(()=>URL.revokeObjectURL(u),30000);
}
async function submit(ev){ev.preventDefault();if(busy)return;let d;try{d=payload();}catch(e){$('form-status').textContent=e.message;return;}

 busy=true;$('submit').disabled=true;$('form-status').textContent='Menyimpan…';try{docEndpoint();const {file,...request}=d;
 const saveAt=performance.now();const fingerprint=JSON.stringify(request);if(kb106PendingId&&kbR5PendingBody!==fingerprint)throw Error('Permohonan terdahulu belum disahkan. Semak Status Saya dan jangan ubah butiran sebelum pengesahan.');
 const id=kb106PendingId||(kb106PendingId='kb106_'+crypto.randomUUID().replace(/-/g,''));kbR5PendingBody=fingerprint;
 const result=await transportDoc('fiRecovery106',id,null,{operation:'kbCreate',request});if(!['CREATED','ALREADY_CREATED'].includes(result.status)||result.id!==id)throw Error('BB0106_COMMIT_UNCERTAIN_REFRESH');kb106PendingId='';kbR5PendingBody='';kbR5Log('save','API',saveAt);

 if(d.file){$('form-status').textContent='Rekod disimpan. Memuat naik lampiran ke Google Drive…';try{await uploadProof(id,d.file);}catch(uploadError){$('form-status').textContent='Permohonan telah direkodkan tetapi fail belum disimpan: '+(uploadError.message||uploadError);tab='status';draw();return;}}
 $('apply-form').reset();kb107Group='CUTI';$('start').value=localDay();$('end').value=localDay();kb107Types();syncForm();tab='status';draw();toast('Rekod keberadaan dihantar.');if(isAdmin()){++kb106ListSeq;kbR5ListTask=null;kb106AdminReady=statsLoaded=false;records=[];draw();}
 }catch(e){if(/^BB0106_(KB107_RELOAD|KB107_INACTIVE|INPUT_INVALID|BUSY_BEFORE_WRITE)$/.test(e.message)){
 kb106PendingId='';kbR5PendingBody='';$('form-status').textContent='Belum disimpan. Semak semula versi cuti dan tarikh, kemudian cuba lagi.';return;}
 $('form-status').textContent='Simpanan belum disahkan. Semak Status Saya sebelum mengulang. '+krMessage(e.code||e.message||e);}finally{busy=false;$('submit').disabled=false;if($('form-status').textContent==='Menyimpan…')$('form-status').textContent='';}}

const FI_EMBED=new URLSearchParams(location.search).get('embed')==='1';
function tellDashboard(type,message=''){
 if(!FI_EMBED||window.parent===window)return;
 try{window.parent.postMessage({type,message},location.origin);}catch(_){}
}
function handlers(){document.addEventListener('click',ev=>{
 const reliefLink=ev.target.closest('a.fi51-relief-link');
 if(reliefLink&&FI_EMBED&&window.parent!==window){
  ev.preventDefault();
  tellDashboard('semakmur-fi-kb-open-relief');
  return;
 }
 const tabBtn=ev.target.closest('#tabs [data-tab],#kb107-aux [data-tab]');if(tabBtn){if(tabBtn.hidden)return;if(tab==='mastercuti'&&tabBtn.dataset.tab!=='mastercuti'&&(kb107Busy||kb107Dirty&&!confirm('Tinggalkan pindaan Master Cuti yang belum disimpan?')))return;tab=tabBtn.dataset.tab;draw();if(tab==='makmal')window.KB61?.open();if(tab==='daftar')window.KB61?.official();kbR5MaybeMonitor();return;}const card=ev.target.closest('[data-card-id]');if(card){const rec=card.dataset.context==='mine'?myRecords.find(r=>r.id===card.dataset.cardId):records.find(r=>r.id===card.dataset.cardId);if(rec)openRecord(rec,card.dataset.context||'mine');return;}const confirmRel=ev.target.closest('#confirm-relief');if(confirmRel){applyReliefAction(confirmRel.dataset.reliefId,confirmRel.dataset.reliefAction).catch(showActionError);return;}
 const ra=ev.target.closest('[data-relief-action]');if(ra){const r=reliefQueue.find(x=>x.id===ra.dataset.reliefId);if(r)confirmReliefAction(r,ra.dataset.reliefAction);return;}
 const x=ev.target.closest('[data-do]');if(x){const r=records.find(r=>r.id===x.dataset.id)||myRecords.find(r=>r.id===x.dataset.id);if(r)confirmAction(r,x.dataset.do);return;}const o=ev.target.closest('[data-open-doc]');if(o){showDocument(o.dataset.openDoc).catch(e=>toast(e.message||String(e)));return;}if(ev.target.id==='dialog-close'||ev.target.id==='cancel-action'){closeDialog();return;}const c=ev.target.closest('#confirm-action');if(c){applyAction(c.dataset.id,c.dataset.action).catch(showActionError);return;}});
 $('document').addEventListener('change',()=>{const file=$('document').files[0];try{if(file)validateFile(file);$('document-status').textContent=file?('Sedia dimuat naik: '+file.name):'Tiada dokumen dipilih.';}catch(e){$('document').value='';$('document-status').textContent=e.message;}});
 $('apply-form').addEventListener('submit',submit);$('start').addEventListener('change',kb107Types);['type','scope','period','start','end'].forEach(id=>$(id).addEventListener('change',syncForm));$('list-status-filter').addEventListener('change',e=>{if(tab!=='borang'){listFilterValue[tab]=e.target.value;draw();}});$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))closeDialog()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog').hidden)closeDialog();});

}
async function init(){handlers();if(kb123Mode){try{kb123Ctx();}catch(e){tellDashboard('semakmur-fi-kb-error',e.message);return;}}$('kb106-refresh').addEventListener('click',()=>kb106Refresh());$('start').min=localDay();$('end').min=localDay();$('start').value=localDay();$('end').value=localDay();kb107Types();syncForm();
 if(kb123Mode){try{await kb123Reload();tellDashboard('semakmur-fi-kb-ready');}catch(e){showMessage(e.message,'error');tellDashboard('semakmur-fi-kb-error',e.message);}return;}
 try{const cfg=window.SeMAKMURFirebasePilotConfig;if(!cfg?.projectId)throw Error('Konfigurasi Firebase tidak tersedia.');const [app,authlib,dbLib]=await Promise.all([import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js')]);
 const fb=app.getApps().find(a=>a.name==='semakmur-fi-dashboard')||app.initializeApp(cfg,'semakmur-fi-dashboard');const auth=authlib.getAuth(fb);db=dbLib.getFirestore(fb);const h05=FI_EMBED&&parent.FiH05ListenerScope?parent.FiH05ListenerScope(dbLib.onSnapshot,window):null;fns={...dbLib,...(h05?{onSnapshot:h05.listen}:{})};
 authlib.onAuthStateChanged(auth,async u=>{const next=u?.uid||'';if(kbR5Uid!==undefined&&kbR5Uid!==next){kbR5Clear();document.body.hidden=true;location.reload();return;}kbR5Uid=next;kb107Close();kb107Reset();const started=performance.now();const epoch=++kb106Epoch;++kb106ListSeq;kb106PendingId='';kbR5PendingBody='';kbR5ListTask=null;kbR5OwnReady=kbR5ReliefReady=false;kb106AdminReady=false;kb82Clear();unsubs.forEach(fn=>fn());unsubs=[];user=null;roles=[];realRoles=[];window.KB61?.clear();records=[];myRecords=[];myRelief=[];reliefQueue=[];todayReliefRows=null;statsLoaded=false;renderStats();if(!u){$('user-label').textContent='Belum log masuk';showMessage('Sila log masuk melalui Fi-LoginSession.html.','error');tellDashboard('semakmur-fi-kb-error','Sesi log masuk tidak tersedia.');return;}try{const [staff,roleSnap]=(FI_EMBED&&parent.FiIntelligentCore?.proofSnapshots(u.uid,window))||await Promise.all([dbLib.getDocFromServer(dbLib.doc(db,'semakmur_dashboard_fi',u.uid)),dbLib.getDocFromServer(dbLib.doc(db,'semakmur_fi_keberadaan_roles',u.uid)).catch(()=>null)]);if(epoch!==kb106Epoch)return;const raw=staff.data();if(!staff.exists()||raw?.active!==true||str(raw.ownerEmail).toLowerCase()!==str(u.email).toLowerCase()||raw.profile?.email?.toLowerCase()!==u.email.toLowerCase())throw Error('Akaun guru tidak sah atau belum aktif.');user={uid:u.uid,email:u.email,name:str(raw.profile?.namaPenuh)||u.displayName||'Guru'};profile=raw;$('user-label').textContent=user.name;
 try{if(epoch!==kb106Epoch)return;const roleData=roleSnap?.data();realRoles=roleSnap?.exists()&&roleData.active===true&&roleData.ownerEmail===u.email&&Array.isArray(roleData.roles)?roleData.roles:[];}catch{realRoles=[];}
 roles=realRoles.filter(r=>['GB','GPK','ADMIN_SISTEM','RELIEF_PEMANTAU'].includes(r));
 $('mode-label').textContent='RASMI';
 setRoleUI();kb107Listen(epoch,u.uid);
 const coll=dbLib.collection(db,'semakmur_fi_keberadaan');
 unsubs.push(fns.onSnapshot(dbLib.query(coll,dbLib.where('ownerUid','==',u.uid),dbLib.where('ownerEmail','==',u.email),dbLib.limit(100)),{includeMetadataChanges:true},s=>{
   if(epoch!==kb106Epoch)return;if(s.metadata.fromCache||s.metadata.hasPendingWrites){myRecords=[];kbR5OwnReady=false;if(!isAdmin()){statsLoaded=false;records=[];}draw();return;}const first=!kbR5OwnReady;kbR5OwnReady=true;if(first)kbR5Log('own-records','FIRESTORE_DIRECT',started);myRecords=s.docs.map(x=>x.data()).filter(r=>r.testMode===false&&r.ownerUid===u.uid&&r.ownerEmail===u.email);if(!isAdmin())statsLoaded=true;
   // Keep the request ID until a verified acknowledgement; no auto duplicate after timeout.
   if(!isAdmin())records=[...myRecords];
   draw();
 },e=>{if(epoch!==kb106Epoch)return;myRecords=[];kbR5OwnReady=false;if(!isAdmin()){records=[];statsLoaded=false;}draw();showMessage('Gagal membaca rekod sendiri: '+(e.code||e.message),'error');}));
 kbR5MaybeMonitor();
 // Ringkasan relief untuk hari ini perlu menggunakan jadual rasmi V5.1 yang diterbitkan.

 // Tugasan relief yang ditujukan kepada guru ini, dibaca terus daripada Firestore.
 unsubs.push(fns.onSnapshot(dbLib.query(dbLib.collection(db,'semakmur_fi_relief_harian'),dbLib.where('replacementUid','==',u.uid),dbLib.limit(100)),{includeMetadataChanges:true},snap=>{
   if(epoch!==kb106Epoch)return;kbR5ReliefReady=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;myRelief=kbR5ReliefReady?snap.docs.map(x=>({id:x.id,...x.data()})).filter(r=>r.engineVersion===3&&r.replacementUid===u.uid):[];renderMyRelief();
 },e=>{if(epoch!==kb106Epoch)return;kbR5ReliefReady=false;myRelief=[];renderMyRelief();console.warn('Relief guru tidak dapat dibaca:',e.code||e.message);}));
 if(epoch!==kb106Epoch)return;draw();kbR5Log('open','PROFILE_READY',started);tellDashboard('semakmur-fi-kb-ready');}catch(e){if(epoch!==kb106Epoch)return;kbR5Clear();draw();$('user-label').textContent='Semakan akaun gagal';tellDashboard('semakmur-fi-kb-error',String(e.code||e.message||e));showMessage('Semakan akaun gagal: '+(e.code||e.message||e),'error');}}
 ,e=>{$('user-label').textContent='Pengesahan gagal';showMessage('Pengesahan Firebase gagal: '+(e.code||e.message||e),'error');tellDashboard('semakmur-fi-kb-error',String(e.code||e.message||e));}
 );
 }catch(e){$('user-label').textContent='Sambungan gagal';showMessage('Modul belum dapat disambungkan: '+(e.code||e.message||e),'error');tellDashboard('semakmur-fi-kb-error',String(e.code||e.message||e));}
}
window.addEventListener('message',e=>{if(!FI_EMBED||e.origin!==location.origin||e.source!==window.parent)return;if(e.data?.type==='semakmur-fi-kb-request-state'&&user)tellDashboard('semakmur-fi-kb-ready');if(e.data?.type==='semakmur-fi-kb-show-relief'&&isReliefViewer()){tab='tindakan';draw();kbR5MaybeMonitor();$('relief-box').open=true;}});
window.addEventListener('resize',()=>{if(user)draw();});
init();

window.addEventListener('pagehide',()=>{kbR5Clear();});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
window.KB61Bridge={api:(action,body={})=>transportDoc(action,'',null,body),roles:()=>user?roles.slice():[],today:localDay,esc};

;

// SICA-P02: fail closed and discard old role-dependent UI on CORE revocation.
window.addEventListener("message",e=>{if(e.origin===location.origin&&e.source===window.parent&&e.data?.type==="semakmur-fi-core-invalidate"&&user?.uid===e.data.uid){document.body.hidden=true;location.reload();}});
