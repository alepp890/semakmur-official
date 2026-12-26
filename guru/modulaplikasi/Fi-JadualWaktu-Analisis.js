/* BB0112 — read-only local summaries and print report for a saved LIVE snapshot.
 * No transport, write, solver, Firestore, or persistent cache. */
(function(){
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAYS=['Isnin','Selasa','Rabu','Khamis','Jumaat'];
const fmt=v=>v===null||v===undefined||!Number.isFinite(Number(v))?'—':String(v);
const group=(ls,k)=>{const m=new Map();for(const x of ls){const key=k(x);if(!m.has(key))m.set(key,[]);m.get(key).push(x);}return m;};
const sum=(ls,f)=>ls.reduce((n,x)=>n+f(x),0);
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
const countBy=(ls,key,value)=>{const m=new Map();for(const v of ls){const k=key(v);m.set(k,(m.get(k)||0)+value(v));}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ms'));};
const textDate=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('ms-MY',{timeZone:'Asia/Kuala_Lumpur',dateStyle:'long',timeStyle:'short'}):'Tidak direkod';
const activeSession=()=>!!(fiJWAuthContext?.uid&&fiJWAuthContext.auth?.currentUser?.uid===fiJWAuthContext.uid&&fiJWServerStatus?.success===true&&!fiJWServerStatus.praOnly&&JW_BOOT_READY&&!JW_BOOT_BUSY);
function assertReady(){if(!activeSession())throw Error('Sesi pengurusan Jadual Waktu belum disahkan. Buka semula modul.');}
const table=(headers,rows,cls='')=>`<div class="jw112-table-wrap"><table class="jw112-table ${E(cls)}"><thead><tr>${headers.map(h=>'<th>'+E(h)+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const cells=arr=>arr.map(x=>'<td>'+E(x)+'</td>').join('');
function buildAgihan(){
 if(!JW_AGIHAN_CORE.loaded||JW_AGIHAN_CORE.loading||!JW_AGIHAN_CORE.subjectSet?.id)throw Error('Agihan dan Tetapan Subjek belum sedia.');
 document.activeElement?.blur();
 const core=JW_AGIHAN_CORE,teachers=jwR3AllTeachers(),choices=new Map(jwAgihanSubjectIndex().map(x=>[x.id,x])),classes=new Map(core.classes.map(x=>[x.id,x.name]));
 const ids=new Map(teachers.map(t=>[t.id,t.name])), issues=jwR5ConflictMap();
 const data=teachers.map((t,i)=>{
  const rows=jwAgihanRowsFor(t.id).map(r=>{
   const est=jwAgihanEstimate(r),w=typeof est==='number'&&Number.isFinite(est)?est:null,c=choices.get(r.choiceId),pair=r.relation?core.rows.find(q=>q.id!==r.id&&q.relation?.id===r.relation.id):null;
   return {label:c?.label||r.code||r.choiceId||'Belum pilih',code:c?.code||r.code||'—',co:!!r.coTeaching,scope:jwAgihanScopeLabel(r.scope),count:r.count,mode:r.strategy==='TETAP'?'Tetap':r.strategy==='AUTO'?'Auto':r.strategy||'—',classNames:(r.fixedClassIds||[]).map(id=>classes.get(id)||id).join(', '),quota:Object.entries(r.yearQuota||{}).map(([y,n])=>jwYearLabel(y)+': '+n).join(', '),w,relation:r.relation?(r.relation.type==='PAIR'?'Pasangan: ':'Pautan: ')+(pair?ids.get(pair.teacherId)||pair.teacherId:'Belum lengkap'):r.coTeaching?'Pasangan fleksibel / belum ditetapkan':'',note:r.note||''};
  });
  const unknown=rows.some(x=>x.w===null),known=sum(rows,x=>x.w??0);
  return {i:i+1,id:t.id,name:t.name,role:t.role||'',rows,known,unknown,issues:[...(issues.get(t.id)||[])]};
 });
 const label=core.dirty?'Draf kerja — belum disimpan':core.needsResave?'Set kerja perlu disemak / disimpan':core.currentId&&core.currentId===core.selected?.id?'Set aktif dimuat':'Set kerja / versi dibuka';
 const name=document.getElementById('jwAgihanSetName')?.value||'Tanpa nama';
 const header=`${label} · ${name} · ${core.currentId||'Tiada ID versi'} · Subjek ${core.subjectSet.id}`;
 const totals=sum(data,t=>t.known),unknown=data.filter(t=>t.unknown).length;
 const html=`<div class="jw112-meta">${E(header)}</div><div class="jw112-metrics"><div><small>Guru dalam senarai</small><strong>${data.length}</strong></div><div><small>Jumlah waktu diketahui</small><strong>${totals}${unknown?'+':''}</strong></div><div><small>Guru dengan anggaran belum pasti</small><strong>${unknown}</strong></div><div><small>Guru perlu semakan agihan</small><strong>${data.filter(t=>t.issues.length).length}</strong></div></div><p class="jw112-subnote">Anggaran berdasarkan kuota dan Tetapan Subjek kerja. Bukan jadual waktu sebenar. Klik Buka untuk menyunting guru dalam editor asal.</p><label class="jw112-details-toggle"><input type="checkbox" data-jw112-details> Papar pecahan kelas, skop dan kuota</label><label class="jw112-search">Cari nama, subjek atau ID <input type="search" data-jw112-search placeholder="Cari dalam semua guru"></label>`+
 table(['Bil.','Guru','Agihan subjek / kelas / kuota','Jumlah waktu anggaran','Tindakan'],data.map(t=>{
  const compact=[...group(t.rows,r=>r.code)].map(([code,rs])=>code+' '+sum(rs,r=>r.w??0)+(rs.some(r=>r.w===null)?'+?':'')).join(' · ')||'Tiada agihan';
  const detail=t.rows.length?t.rows.map(r=>`<div class="jw112-detail"><b>${E(r.label)}</b> · ${E(r.scope)} · ${E(r.count)} kelas · ${E(r.mode)} · <strong>${r.w===null?'Belum pasti':E(r.w)+' w'}</strong>${r.classNames?'<small>Kelas: '+E(r.classNames)+'</small>':''}${r.quota?'<small>Kuota: '+E(r.quota)+'</small>':''}${r.relation?'<small>'+E(r.relation)+'</small>':''}${r.note?'<small>'+E(r.note)+'</small>':''}</div>`).join(''):'Tiada agihan';
  return `<tr data-jw112-filter="1"><td>${t.i}</td><td><b>${E(t.name)}</b><small>${E(t.id)} · ${E(t.role)}</small>${t.issues.length?'<div class="jw112-alert">'+t.issues.map(E).join('<br>')+'</div>':''}</td><td><div class="jw112-compact">${E(compact)}</div><div class="jw112-agihan-detail" hidden>${detail}</div></td><td class="jw112-num">${t.known}${t.unknown?'+':''}</td><td><button type="button" class="jw-agihan-btn jw-agihan-btn-light" data-jw112-teacher="${t.i-1}">Buka</button></td></tr>`;
 }));
 const csv=[['Set',header],['Bil','Nama guru','ID','Peranan','Subjek','Skop','Kelas','Strategi','Kuota','Waktu anggaran','Pautan','Jumlah guru diketahui','Belum pasti','Semakan'],...data.flatMap(t=>(t.rows.length?t.rows:[{}]).map(r=>[t.i,t.name,t.id,t.role,r.label,r.scope,r.classNames||r.count,r.mode,r.quota,r.w??(r.label?'Belum pasti':''),r.relation,t.known,t.unknown?'Ya':'Tidak',t.issues.join(' | ')]))];
 return {html,csv,teachers:data.map(t=>t.id),filename:'SeMAKMUR_Agihan_Keseluruhan.csv'};
}
function buildConstraints(){
 if(!JW_CON_F1.loaded||JW_CON_F1.loading||!JW_CON_F1.data)throw Error('Constraints belum sedia.');
 document.activeElement?.blur();
 const d=JW_CON_F1.data,c=d.choices||{},r=jwConRules(),label=JW_CON_F1.dirty?'Draf kerja — belum disimpan':JW_CON_F1.id&&JW_CON_F1.id===d.active?.id?'Set aktif dimuat':'Set kerja / versi dibuka';
 const header=`${label} · ${document.getElementById('jwConName')?.value||'Tanpa nama'} · ${JW_CON_F1.id||'Tiada ID versi'}`;
 const look=(ls,id)=>ls?.find(x=>String(x.id)===String(id))?.label||ls?.find(x=>String(x.id)===String(id))?.name||String(id??'');
 const general=[['Maksimum waktu sehari',r.maxDaily===0?'Tiada had':r.maxDaily],['Maksimum waktu berturut-turut',r.maxConsecutive],['Minimum senggang (waktu)',r.minGapPeriods],['Seimbangkan beban harian',r.balanceDaily?'Ya':'Tidak'],['Liputan hari mengajar',r.coverEveryDay?'Ya':'Tidak'],['Liputan hari wajib',r.strictCoverEveryDay?'Ya':'Tidak'],['Pautan PJ–PK',r.linkPJPK?'Ya':'Tidak']];
 const names={target:'Sasaran',targets:'Guru',choiceIds:'Subjek / agihan',classIds:'Kelas',days:'Hari',mode:'Kaedah masa',start:'Mula',end:'Tamat',blockPeriods:'Saiz blok',beforeOwnRecess:'Sebelum rehat sendiri',targetType:'Skop',maxDaily:'Maks. sehari',maxConsecutive:'Maks. berturut',minGapPeriods:'Min. senggang',minDays:'Min. hari',day:'Hari',locationId:'Lokasi',capacity:'Kapasiti serentak',choiceId:'Subjek',classId:'Kelas',year:'Kohort',referenceScope:'Grid rujukan',exact:'Blok terakhir sebelum rehat',displayStart:'Mula paparan',displayEnd:'Tamat paparan',mainChoiceId:'Guru utama (single)',linkedChoiceIds:'Komponen co-teaching',pairMode:'Guru kedua'};
 const modes={ALLOW:'Had dalam julat',BLOCK:'Larangan masa',PREFER:'Utamakan masa',LOCK:'Kunci sesi',SAME:'Pasangan mesti sama',FLEXIBLE:'Pasangan fleksibel',STAFF:'Individu',ROLE:'Kategori staf'};
 const val=(q,k,v)=>{
  const f=z=>{if(k==='days'||k==='day')return DAYS[Number(z)-1]||z;if(k==='year')return Number(z)===-1?'Semua kohort':jwYearLabel(z);if(['choiceIds','choiceId','mainChoiceId','linkedChoiceIds'].includes(k))return look(c.subjects,z);if(['classId','classIds'].includes(k))return look(c.classes,z);if(k==='locationId')return look(c.locations,z);if(k==='targets')return look(c.staff,z);if(k==='target'){if(['TEACHER_LIMIT','TEACHER_BLOCK','LOCK_SESSION','ALLOC_TIME'].includes(q.type))return look(c.staff,z);if(q.type==='ROOM_BLOCK')return look(c.locations,z);return look(c.subjects,z);}if(k==='blockPeriods'&&Number(z)===0)return 'Ikut Tetapan Subjek';if(k==='maxDaily'&&Number(z)===0)return 'Tiada had';if(k==='minDays'&&z==='')return 'Ikut umum';if(typeof z==='boolean')return z?'Ya':'Tidak';return modes[z]||String(z??'');};
  return Array.isArray(v)?v.length?v.map(f).join(', '):'Semua / tidak ditetapkan':f(v);
 };
 const rows=r.specific.map((q,i)=>({i:i+1,type:JW_F2_TYPES.find(x=>x[0]===q.type)?.[1]||q.type,strength:q.strength==='HARD'?'Wajib':q.strength==='SOFT'?'Keutamaan':q.strength||'—',fields:Object.entries(q).filter(([k,v])=>!['type','strength','note'].includes(k)&&v!==null&&v!==undefined).map(([k,v])=>[names[k]||k,val(q,k,v)]),note:q.note||''}));
 const locked=d.locked||[];
 const lockedText=[...document.querySelectorAll('#jwConLocked .jw-con-locked-item span')].map(x=>x.textContent);
 const refs=`Grid: ${d.gridSetId||c.gridSetId||'—'} · Subjek: ${d.subjectSetId||c.subjectSetId||'—'} · Agihan: ${d.agihanSetId||c.agihanSetId||'—'}`;
 const html=`<div class="jw112-meta">${E(header)}<small>${E(refs)}</small></div><h3>Tetapan umum guru</h3><div class="jw112-general">${general.map(([k,v])=>`<div><small>${E(k)}</small><b>${E(v)}</b></div>`).join('')}</div><h3>Kekangan CORE (dikunci)</h3><ul class="jw112-locked">${(lockedText.length?lockedText:locked).map(x=>'<li>'+E(x)+'</li>').join('')}</ul><h3>Peraturan khusus (${rows.length})</h3><label class="jw112-search">Cari peraturan <input type="search" data-jw112-search placeholder="Guru, kelas, subjek atau kekangan"></label>`+
 table(['Bil.','Jenis peraturan','Ketetapan','Skop & nilai','Catatan','Tindakan'],rows.map(q=>`<tr data-jw112-filter="1"><td>${q.i}</td><td><b>${E(q.type)}</b></td><td><span class="jw112-badge ${q.strength==='Wajib'?'hard':'soft'}">${E(q.strength)}</span></td><td>${q.fields.map(([k,v])=>`<div><b>${E(k)}:</b> ${E(v)}</div>`).join('')}</td><td>${E(q.note)}</td><td><button type="button" class="jw-agihan-btn jw-agihan-btn-light" data-jw112-rule="${q.i-1}">Buka</button></td></tr>`));
 return {html,csv:[['Set',header],['Rujukan',refs],['Tetapan umum','Nilai'],...general,['Kekangan CORE'],...(lockedText.length?lockedText:locked).map(x=>[x]),['Bil','Jenis','Ketetapan','Skop / nilai','Catatan'],...rows.map(q=>[q.i,q.type,q.strength,q.fields.map(([k,v])=>k+': '+v).join(' | '),q.note])],filename:'SeMAKMUR_Constraints_Keseluruhan.csv'};
}
const subjectCode=s=>Number(s.year)===0&&s.code==='PI'?'PI Pra':String(s.code||'—');
const classShort=s=>Number(s.year)===0?'PRA':String(s.className||s.classId).replace(/ IRIS$/i,'I').replace(/ LAVENDER$/i,'L').replace(/ VIOLET$/i,'V');
const COLORS={SEJ:'#f2f5f6',MT:'#d4e8ed',PI:'#f2e8d7','PI-T':'#f2e8d7',SN:'#ddeedc',RBT:'#f2f5f6',PJ:'#fff0d6',PK:'#fff0d6',BI:'#e8f0fc',PEMK:'#fcebd7',PMZ:'#e7e4f3',AM:'#dbecea',BM:'#e7f0fa',PSV:'#f1e5f5',BA:'#f2f5f6','PI Pra':'#d7eadf'};
const LABELS={BM:'Bahasa Melayu',PI:'Pendidikan Islam',BI:'Bahasa Inggeris',MT:'Matematik','PI-T':'Tasmik',BA:'Bahasa Arab',SN:'Sains',PJ:'Pendidikan Jasmani',PSV:'Pendidikan Seni Visual',AM:'Alam Manusia',RBT:'Reka Bentuk & Teknologi',SEJ:'Sejarah',PMZ:'Pendidikan Muzik',PK:'Pendidikan Kesihatan','PI Pra':'Pendidikan Islam Pra'};
function model(r,activeId,staff=[]){
 if(!r?.liveVersion?.Jadual_ID||r.liveVersion.Status==='DIPADAM'||!Array.isArray(r.sessions)||!r.sessions.length||!Array.isArray(r.teacherStats)||!Array.isArray(r.classStats)||!r.stats)throw Error('Buka versi jadual yang telah disimpan dan lulus audit dahulu.');
 const st=r.stats,ss=r.sessions,ks=r.karakterSessions||[],all=ss.concat(ks),staffMap=new Map(staff.map(x=>[x.id,x])), names=new Map(),classes=new Map(),ts=new Map(),classDays=new Map(),teacherDays=new Map();
 for(const s of all){
  if(!Number.isInteger(s.day)||s.day<1||s.day>5||!s.classId||!Array.isArray(s.teachers)||!Array.isArray(s.teacherNames)||s.teachers.length!==s.teacherNames.length||s.teachers.length!==(s.coTeaching?2:1)||new Set(s.teachers).size!==s.teachers.length||!Number.isInteger(s.periods)||s.periods<0||s.start>=s.end||!/^\d\d:\d\d$/.test(s.start)||!/^\d\d:\d\d$/.test(s.end))throw Error('Sesi snapshot tidak sah.');
  if(ss.includes(s)&&s.periods<=0||ks.includes(s)&&(s.periods!==0||!Number.isFinite(s.minutes)||s.minutes<=0))throw Error('Jenis sesi snapshot tidak sah.');
  if(classes.has(s.classId)&&classes.get(s.classId)!==s.className)throw Error('Nama kelas tidak sepadan.');
  classes.set(s.classId,s.className);
  const ckey=JSON.stringify([s.classId,s.day]);if(!classDays.has(ckey))classDays.set(ckey,[]);classDays.get(ckey).push(s);
  s.teachers.forEach((t,i)=>{if(!t||!s.teacherNames[i]||names.has(t)&&names.get(t)!==s.teacherNames[i])throw Error('Identiti guru snapshot tidak sepadan.');names.set(t,s.teacherNames[i]);if(!ts.has(t))ts.set(t,[]);ts.get(t).push(s);const key=JSON.stringify([t,s.day]);if(!teacherDays.has(key))teacherDays.set(key,[]);teacherDays.get(key).push(s);});
 }
 const overlaps=m=>[...m.values()].some(a=>{const z=[...a].sort((x,y)=>x.start.localeCompare(y.start));return z.some((x,i)=>i>0&&z[i-1].end>x.start);});
 if(overlaps(classDays)||overlaps(teacherDays))throw Error('Pertindihan guru atau kelas dalam snapshot.');
 const pdpc=sum(ss,s=>s.periods),teacherPeriods=sum(ss,s=>s.periods*s.teachers.length),co=sum(ss.filter(s=>s.coTeaching),s=>s.periods),kc=sum(ks,s=>s.minutes);
 if(pdpc!==st.scheduledPeriods||pdpc!==st.expectedPeriods||teacherPeriods!==st.teacherPeriods||teacherPeriods!==st.expectedTeacherPeriods||co!==st.scheduledCoPeriods||co!==st.expectedCoPeriods||st.errors!==0)throw Error('Jumlah snapshot tidak sepadan dengan audit pelayan.');
 if(new Set(r.teacherStats.map(t=>t.id)).size!==r.teacherStats.length||[...names.keys()].some(id=>!r.teacherStats.some(t=>t.id===id)))throw Error('Senarai guru snapshot tidak lengkap.');
 const rank=x=>/guru besar|^gb$/i.test(x.role)?0:/pentadbiran/i.test(x.role)?1:/hal ehwal murid|\bhem\b/i.test(x.role)?2:/ko\s*kurikulum/i.test(x.role)?3:/gpk|penolong kanan/i.test(x.role)?4:5;
 const teachers=r.teacherStats.map(t=>{
  const list=ts.get(t.id)||[],days=DAYS.map((_,i)=>sum(list.filter(s=>s.day===i+1),s=>s.periods)),total=sum(days,n=>n),character=sum(list.filter(s=>s.periods===0),s=>s.minutes);
  if(total!==t.scheduled||total!==t.required||!Array.isArray(t.days)||days.some((v,i)=>v!==t.days[i])||character!==(t.karakterMinutes??0)||names.has(t.id)&&names.get(t.id)!==t.name)throw Error('Jumlah guru tidak sepadan: '+t.name);
  const role=staffMap.get(t.id)?.role||'';return {id:t.id,name:t.name,role,total,days,character,pemkPeriods:character/30,totalWithPemk:total+character/30,list,currentRosterOnly:!!t.currentRosterOnly,subs:countBy(list,subjectCode,s=>s.periods||s.minutes/30)};
 }).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'ms'));
 if(sum(teachers,t=>t.total)!==teacherPeriods)throw Error('Jumlah guru tidak lengkap.');
 for(const c of r.classStats){const n=sum(ss.filter(s=>s.classId===c.id),s=>s.periods);if(n!==c.expected||n!==c.scheduled||classes.get(c.id)!==c.name)throw Error('Jumlah kelas tidak sepadan.');}
 if(new Set(r.classStats.map(c=>c.id)).size!==classes.size||r.classStats.length!==classes.size)throw Error('Senarai kelas snapshot tidak lengkap.');
 const byday=DAYS.map((_,i)=>sum(teachers,t=>t.days[i])),sub=countBy(all,subjectCode,s=>(s.periods||s.minutes/30)*s.teachers.length),pj=DAYS.map((_,i)=>sum(ss.filter(s=>s.code==='PJ'&&s.day===i+1),s=>s.periods));
 const v=r.liveVersion,status=v.Jadual_ID===activeId&&v.Status==='DITERBITKAN'?'Rasmi aktif':v.Status==='DRAF'?'Draf tersimpan':'Versi diterbitkan / bukan aktif';
 return {r,st,v,status,teachers,byday,sub,pj,pdpc,teacherPeriods,co,kc,classes:classes.size,academicClasses:new Set(ss.filter(s=>Number(s.year)>0).map(s=>s.classId)).size,hasPra:ss.some(s=>Number(s.year)===0),days7:sum(teachers,t=>t.days.filter(d=>d===7).length),teachers7:teachers.filter(t=>t.days.includes(7)).length,maxDaily:Math.max(0,...teachers.flatMap(t=>t.days)),days5:teachers.filter(t=>t.days.filter(Boolean).length===5).length};
}
const bar=(v,max)=>`<span class="jw112-bar"><i style="width:${max?Math.max(0,Math.min(100,v/max*100)):0}%"></i></span>`;
const stat=(k,v,n)=>`<div><small>${E(k)}</small><strong>${E(v)}</strong><span>${E(n)}</span></div>`;
const fmtAudit=(st,keys,word)=>keys.every(k=>Number.isFinite(st[k]))?sum(keys,k=>st[k])+' '+word:'Tidak direkod sepenuhnya';
function renderReport(m){
 const {r,st,v,teachers,byday,sub,pj,pdpc,teacherPeriods,co,kc}=m;
 const pages=[];
 const add=(section,title,subtitle,body)=>pages.push({section,title,subtitle,body});
 const label=v.Nama||v.Jadual_ID,year=r.sets?.year||v.Tahun||'';
 const subtitle=`Pembentangan kepada Guru Besar | ${label} | ${m.status} | ${textDate(r.generatedAt)}`;
 const mx=Math.max(...teachers.map(t=>t.total),0),totalGP=teachers.length;
 const bins=[[6,20],[21,24],[25,27],[28,30]];
 if(teachers.some(t=>t.total<6))bins.unshift([0,5]);if(mx>30)bins.push([31,mx]);
 const activity=group(teachers,t=>t.days.filter(Boolean).length);
 const otherDays=[...activity].sort((a,b)=>b[0]-a[0]).map(([d,x])=>x.length+' guru '+d+' hari').join('; ');
 const source=`Sumber: ${v.Jadual_ID} · ${label} · ${m.status} · Kuat kuasa: ${v.Tarikh_Kuat_Kuasa||'belum ditetapkan'}. Grid ${r.sets?.grid||'—'} · Subjek ${r.sets?.subject||'—'} · Agihan ${r.sets?.agihan||'—'} · Constraints ${r.sets?.constraint||'—'}. Audit pelayan pada versi tersimpan; bukan semakan terhadap set aktif semasa.`;
 add('01 / RINGKASAN EKSEKUTIF','Analisis Jadual Waktu Guru '+year,subtitle,
 `<div class="jw112-kpis">${stat('Guru',totalGP,'Guru dalam snapshot + direktori semasa tanpa agihan')}${stat('Waktu guru',teacherPeriods+' / '+st.expectedTeacherPeriods,'100% kuota dipenuhi')}${stat('Waktu kelas',pdpc+' / '+st.expectedPeriods,m.academicClasses+' kelas'+(m.hasPra?' + Prasekolah':''))}${stat('Konflik',fmtAudit(st,['teacherClashes','classClashes'],'').trim(),'Guru dan kelas')}</div><div class="jw112-report-columns"><div><h3>Beban mengajar mengikut hari</h3>${DAYS.map((d,i)=>`<div class="jw112-chartrow"><b>${d}</b>${bar(byday[i],Math.max(...byday))}<strong>${byday[i]}</strong></div>`).join('')}</div><div><h3>Taburan beban mingguan</h3>${bins.map(([lo,hi])=>{const n=teachers.filter(t=>t.total>=lo&&t.total<=hi).length;return `<div class="jw112-chartrow jw112-range"><b>${lo}–${hi} waktu</b>${bar(n,totalGP)}<strong>${n} guru</strong></div>`;}).join('')}</div></div><div class="jw112-exec-note"><h3>Rumusan untuk keputusan pengurusan</h3><div>Semua kuota PdPc lengkap; ${co}/${st.expectedCoPeriods} waktu co-teaching. Pautan guru utama: ${fmt(st.linkedClasses)} kelas; ${fmtAudit(st,['linkedMismatch'],'ketidakpadanan')}.</div><div>${E(otherDays)}. Maksimum ${m.maxDaily} waktu sehari (${m.days7} kejadian 7 waktu, ${m.teachers7} guru).</div><div>${(r.karakterSessions||[]).length} sesi Pembentukan Karakter (${kc/30} waktu) direkod berasingan; PdPc ${teacherPeriods} waktu, jumlah PdPc + PEMK ${teacherPeriods+kc/30} waktu.</div><div>Status: ${E(m.status)}. ${Number(st.unpairedRows)>0?'Pasangan co-teaching automatik tertakluk kepada pengesahan pengurusan.':'Lihat audit versi tersimpan.'}</div></div><p class="jw112-source">${E(source)}</p>`);
 const tgroups=chunks(teachers,21);
 tgroups.forEach((list,page)=>add('02 / RINGKASAN SEMUA GURU',`Agihan waktu semua guru (${page+1}/${tgroups.length})`,'Hari: PdP sahaja. Jumlah: PdP + PEMK. Perhimpunan tidak dikira.',`<table class="jw112-report-table"><colgroup><col style="width:4%"><col style="width:35%"><col style="width:28%">${DAYS.map(()=>'<col style="width:5.4%">').join('')}<col style="width:6%"></colgroup><thead><tr>${['Bil','Nama guru','Subjek (waktu)','Isn','Sel','Rab','Kha','Jum','Jumlah'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${list.map((t,i)=>`<tr><td>${page*21+i+1}</td><td><b>${E(t.name)}${t.currentRosterOnly?' (Tiada agihan · direktori semasa)':''}</b></td><td>${E([...t.subs].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,n])=>k+' '+n).join('  '))}</td>${t.days.map(n=>`<td>${n===7?'<span class="jw112-seven">7</span>':n}</td>`).join('')}<td><b class="jw112-teal">${t.totalWithPemk}</b></td></tr>`).join('')}</tbody></table><p class="jw112-report-total">Jumlah PdP + PEMK: ${teacherPeriods+kc/30} waktu | PdP: ${teacherPeriods} | Purata PdP: ${(teacherPeriods/Math.max(1,totalGP)).toFixed(2)} waktu/guru | Beban PdP tertinggi: ${mx} waktu (${teachers.filter(t=>t.total===mx).length} guru)</p><p class="jw112-source">Warna kuning menandakan hari dengan 7 waktu. 0 waktu menunjukkan tiada PdPc pada hari tersebut.</p>`));
 const classLoads=r.classStats.map(c=>{const pemk=sum((r.karakterSessions||[]).filter(s=>s.classId===c.id),s=>s.minutes)/30;return [c.name,c.scheduled,pemk,c.scheduled+pemk];});
 chunks(classLoads,21).forEach((ls,i)=>add('02B / RINGKASAN KELAS','Agihan waktu kelas '+(i+1),'PdP dan PEMK berasingan; perhimpunan tidak dikira.',`<table class="jw112-report-table"><thead><tr><th>Kelas</th><th>PdP</th><th>PEMK</th><th>Jumlah</th></tr></thead><tbody>${ls.map(row=>'<tr>'+row.map(x=>'<td>'+E(x)+'</td>').join('')+'</tr>').join('')}</tbody></table>`));
 const pairs=(r.linkedAudit||[]).map(x=>(x.components||[]).filter(y=>y.partnerId)).filter(ls=>ls.length>=2);
 const same=pairs.filter(ls=>new Set(ls.map(x=>x.partnerId)).size===1).length;
 const pra=ssPra(r);
 const audits=[['Kuota kelas dan guru',pdpc+'/'+st.expectedPeriods+' | '+teacherPeriods+'/'+st.expectedTeacherPeriods],['Konflik guru, kelas dan bilik',fmtAudit(st,['teacherClashes','classClashes','roomClashes'],'').trim()],['Kapasiti subjek serentak',fmtAudit(st,['subjectCapacityViolations'],'pelanggaran')],['Had harian, berturut dan senggang',fmtAudit(st,['dailyViolations','consecutiveViolations','gapViolations'],'pelanggaran')],['Liputan hari mengajar',fmtAudit(st,['coverageViolations'],'pelanggaran')],['Pautan dan blok subjek',fmtAudit(st,['linkMismatch','blockMismatch','linkedMismatch'],'ketidakpadanan')],['Prasekolah',pra]];
 const subjectGroups=chunks(sub,15);
 subjectGroups.forEach((sg,i)=>add('03 / ANALISIS PELAKSANAAN',subjectGroups.length>1?`Liputan subjek dan kekangan (${i+1}/${subjectGroups.length})`:'Liputan subjek dan kekangan','Ringkasan audit pelayan untuk versi tersimpan yang sedang dibuka.',`<div class="jw112-report-columns jw112-subject-analysis"><div><h3>Jumlah waktu guru mengikut subjek</h3>${sg.map(([k,n])=>`<div class="jw112-subrow"><b>${E(k)}</b><span>${E(LABELS[k]||k)}</span>${bar(n,Math.max(...sub.map(x=>x[1])))}<strong>${n}</strong></div>`).join('')}</div><div><h3>Pematuhan dan perkara untuk perhatian</h3>${audits.map(([k,val])=>`<div class="jw112-auditrow"><b>${E(k)}</b><span>${E(val)}</span></div>`).join('')}<div class="jw112-pairnote"><h4>Pengesahan pasangan co-teaching</h4><p>${E(fmt(st.unpairedRows))} baris agihan tanpa pasangan tetap (audit snapshot). ${pairs.length?E(same+' kelas pasangan sama, '+(pairs.length-same)+' kelas pasangan berlainan bagi pautan co-teaching.'):'Tiada statistik pasangan berpaut dalam snapshot.'}</p></div></div></div><div class="jw112-pj"><h3>PJ: ${sum(pj,x=>x)} waktu seminggu</h3><div class="jw112-kpis">${DAYS.map((d,i)=>stat(d,pj[i]+' waktu','')).join('')}</div></div>`));
 // Two profiles per page. If an unusual configuration has more sessions or subject
 // lines than a card can hold, generate continuation cards; never omit a session.
 const cards=[];
 teachers.forEach((t,i)=>{
  const lists=DAYS.map((_,d)=>t.list.filter(s=>s.day===d+1).sort((a,b)=>a.start.localeCompare(b.start)));
  const summary=[];
  for(const [code,ls] of group(t.list,subjectCode)){
   const items=countBy(ls,classShort,s=>s.periods||s.minutes/30).sort((a,b)=>a[0].localeCompare(b[0],'ms',{numeric:true})).map(([c,n])=>c+' ('+n+')');
   for(const [index,part] of chunks(items,10).entries())summary.push({code:code+(index?' (samb.)':''),total:sum(ls,s=>s.periods||s.minutes/30),text:part.join(' ')});
  }
  summary.sort((a,b)=>b.total-a.total||a.code.localeCompare(b.code,'ms'));
  const subparts=chunks(summary,5);const n=Math.max(1,subparts.length,...lists.map(ls=>Math.ceil(ls.length/6)));
  for(let part=0;part<n;part++)cards.push({t,i:i+1,part,n,subs:subparts[part]||[],lists:lists.map(ls=>ls.slice(part*6,part*6+6))});
 });
 chunks(cards,2).forEach(list=>add('04 / PROFIL INDIVIDU',`Profil jadual guru  ${String(list[0].i).padStart(2,'0')}–${String(list.at(-1).i).padStart(2,'0')}`,'Setiap sesi mengikut masa sebenar. * = co-teaching. I = Iris, L = Lavender, V = Violet, PRA = Prasekolah.',`<div class="jw112-profiles">${list.map(profile).join('')}</div>`));
 return pages.map((p,i)=>`<section class="jw112-page" data-report-page="${i+1}"><div class="jw112-page-line"></div><header class="jw112-page-head"><span>SEMAKMUR / PENGURUSAN KURIKULUM</span><span>${E(p.section)}</span></header><h2>${E(p.title)}</h2><p class="jw112-page-sub">${E(p.subtitle)}</p><div class="jw112-page-content">${p.body}</div><footer class="jw112-page-foot"><span>SK SEGAMBUT MAKMUR • JADUAL ${E(year)} • ${E(m.status.toUpperCase())} • ${E(v.Jadual_ID)}</span><span>${String(i+1).padStart(2,'0')} / ${String(pages.length).padStart(2,'0')}</span></footer></section>`).join('');
}
function ssPra(r){const list=r.sessions.filter(s=>Number(s.year)===0);if(!list.length)return 'Tiada sesi';return sum(list,s=>s.periods)+' waktu · '+list.map(s=>DAYS[s.day-1]+' '+s.start+'–'+s.end).join('; ');}
function profile(x){const {t,i,part,n,subs,lists}=x;return `<article class="jw112-profile"><div class="jw112-profile-head"><span>${String(i).padStart(2,'0')}</span><b>${E(t.name)}${t.currentRosterOnly?' (Tiada agihan)':''}${n>1?' · '+(part+1)+'/'+n:''}</b><strong>${t.totalWithPemk} WAKTU</strong></div><div class="jw112-profile-body"><div class="jw112-profile-subs"><h4>SUBJEK / KELAS (WAKTU)</h4>${subs.map(s=>`<div class="jw112-profile-sub"><b>${E(s.code)}</b><strong>${s.total}</strong><small>${E(s.text)}</small></div>`).join('')}<div class="jw112-profile-notes">${/guru besar|^gb$|gpk|penolong kanan/i.test(t.role)?'<div>'+E(t.role)+' (rujukan semasa)</div>':''}<div>PdP: ${t.total} waktu · PEMK: ${t.pemkPeriods} waktu</div></div></div>${DAYS.map((d,j)=>`<div class="jw112-profile-day"><div class="jw112-dayhead ${t.days[j]===7?'seven':''}"><b>${d}</b><strong>${t.days[j]} w</strong></div>${lists[j].length?lists[j].map(s=>`<div class="jw112-session" style="background:${COLORS[subjectCode(s)]||'#f2f5f6'}"><small>${E(s.start)}–${E(s.end)} <b>${s.periods?s.periods+'w':(s.minutes/30)+'w'}</b></small><b>${E(subjectCode(s))}  ${E(classShort(s))}${s.coTeaching?' *':''}</b></div>`).join(''):'<small class="jw112-nopdpc">'+(part?'—':'Tiada PdPc')+'</small>'}</div>`).join('')}</div></article>`;}
let dlg=null,printRoot=null;
function closeDialog(){if(dlg?.open)dlg.close();}
function csvFile(report){
 assertReady();
 const quote=v=>{let s=String(v??'');if(/^[\s]*[=+@\-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const blob=new Blob(['\ufeff',report.csv.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=report.filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function printAnalysis(body){
 assertReady();if(printRoot)return;
 const root=document.createElement('div');root.id='jw112PrintRoot';root.innerHTML=body;document.body.appendChild(root);printRoot=root;
 const cleanup=()=>{root.remove();document.body.classList.remove('jw112-printing');printRoot=null;window.removeEventListener('afterprint',cleanup);};
 document.body.classList.add('jw112-printing');window.addEventListener('afterprint',cleanup,{once:true});
 try{window.print();}catch(e){cleanup();throw e;}
}
function show(kind,title,report){
 if(dlg?.open)dlg.close();
 const node=document.createElement('dialog');dlg=node;node.className='jw112-dialog'+(kind==='analysis'?' jw112-analysis-dialog':'');node.setAttribute('aria-label',title);
 node.innerHTML=`<header class="jw112-dialog-head"><h2>${E(title)}</h2><div><button type="button" class="jw-agihan-btn jw-agihan-btn-outline" data-jw112-action="${kind==='analysis'?'print':'csv'}">${kind==='analysis'?'Cetak / Simpan PDF':'Muat turun CSV'}</button><button type="button" class="jw-agihan-btn jw-agihan-btn-light" data-jw112-action="close" aria-label="Tutup">Tutup</button></div></header><div class="jw112-dialog-body ${kind==='analysis'?'jw112-preview':''}">${report.html}</div>`;
 document.body.appendChild(node);node.addEventListener('close',()=>{node.remove();if(dlg===node)dlg=null;},{once:true});
 node.addEventListener('input',e=>{if(e.target.matches('[data-jw112-details]')){node.querySelectorAll('.jw112-agihan-detail').forEach(el=>el.hidden=!e.target.checked);return;}if(!e.target.matches('[data-jw112-search]'))return;const q=e.target.value.toLowerCase().trim();node.querySelectorAll('[data-jw112-filter]').forEach(tr=>tr.hidden=!tr.textContent.toLowerCase().includes(q));});
 node.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  try{if(b.dataset.jw112Action==='close'){closeDialog();return;}assertReady();
   if(b.dataset.jw112Action==='csv')csvFile(report);
   if(b.dataset.jw112Action==='print'){
    // Refuse stale preview if another version was opened since snapshot.
    const current=jwLiveViewed();if(current!==report.source||current.liveVersion?.Jadual_ID!==report.id)throw Error('Versi jadual berubah. Buka semula analisis.');
    b.disabled=true;try{if(document.fonts?.ready)await document.fonts.ready;assertReady();if(!node.open)return;if(jwLiveViewed()!==report.source)throw Error('Versi jadual berubah. Buka semula analisis.');printAnalysis(report.html);}finally{b.disabled=false;}
   }
   if(b.dataset.jw112Teacher!==undefined){const id=report.teachers[Number(b.dataset.jw112Teacher)];closeDialog();jwR3OpenTeacher(id);}
   if(b.dataset.jw112Rule!==undefined){const i=Number(b.dataset.jw112Rule);closeDialog();jwConTab('edit');const el=document.querySelectorAll('#jwF2Specific .jw-con-specific-row')[i];if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.querySelector('select,input')?.focus({preventScroll:true});}}
  }catch(err){closeDialog();Swal.fire('Tindakan tidak dapat dilaksanakan',err.message,'warning');}
 });
 node.showModal();
}
window.jw112Open=function(kind){
 try{assertReady();
  if(kind==='agihan')show(kind,'Keseluruhan agihan guru',buildAgihan());
  else if(kind==='constraints')show(kind,'Keseluruhan kekangan & peraturan',buildConstraints());
  else if(kind==='analysis'){
   if(JW3_BUSY||JW_LIVE_BUSY)throw Error('Tunggu operasi jadual selesai.');
   const r=jwLiveViewed();if(!r?.liveVersion?.Jadual_ID)throw Error('Simpan Versi atau buka versi tersimpan melalui Sejarah & Panggil Semula.');
   jw3SlotRows(r);
   const m=model({...r,teacherStats:jw3DisplayTeacherStats(r)},JW_LIVE_ACTIVE_ID,JW_AGIHAN_CORE.staff||[]);
   show(kind,'Analisis Jadual Waktu',{html:renderReport(m),id:r.liveVersion.Jadual_ID,source:r});
  }
 }catch(err){Swal.fire('Paparan belum sedia',err.message,'warning');}
};
// Test harness evaluates the same pure report code; no server/API entry point is exposed.
})();
