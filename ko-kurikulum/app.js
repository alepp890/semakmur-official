'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>new Intl.NumberFormat('ms-MY').format(Number(x)||0),pct=x=>x==null||!Number.isFinite(Number(x))?'—':Number(x).toFixed(2)+'%',f2=x=>Number(x).toFixed(2);
let api={},state={week:'ALL',grade:'ALL',unit:'ALL',cls:'ALL',date:'ALL',category:'ALL',sort:'desc'},loading={};
const routes={ringkasan:['PAPARAN UTAMA','Ringkasan Kokurikulum','Ringkasan eksekutif dan maklumat untuk tindakan mesyuarat'],perjumpaan:['12 SESI','Perbandingan 12 Perjumpaan','Trend, matriks semua unit dan pecahan aliran mengikut perjumpaan'],semuaunit:['21 UNIT','Analisis Semua Unit','Bandingan seluruh unit tanpa mengira kategori'],uniform:['BADAN BERUNIFORM','Analisis Badan Beruniform','Perbandingan unit beruniform bagi semua perjumpaan'],sukan:['SUKAN DAN PERMAINAN','Analisis Sukan & Permainan','Perbandingan sukan/permainan sepanjang 12 sesi'],kelab:['KELAB DAN PERSATUAN','Analisis Kelab & Persatuan','Bandingan semua kelab/persatuan sepanjang 12 sesi'],aliran:['ALIRAN','Analisis Tahun 4, 5 & 6','Bandingan aliran dan perjumpaan secara dinamik'],kelas:['KELAS','Analisis 9 Kelas','Kehadiran mengikut kelas berdasarkan rekod individu koko'],silang:['AUDIT PAGI','Semakan Silang Kehadiran Pagi','Padanan pagi dengan rekod kokurikulum mengikut tarikh dan kelas'],laporan:['DOKUMENTASI','Laporan & Audit','Status penyediaan dan pengesahan laporan aktiviti'],pajsk:['PAJSK','Analisis PAJSK 2025–2026','GPS, gred dan perbandingan mengikut tahun persekolahan'],pajskunit:['PAJSK UNIT','Analisis Mengikut Unit PAJSK','Perbandingan GPA, CGPA dan peratus gred A mengikut unit dan kategori'],tagging:['AUDIT TAGGING','Semakan Keahlian vs PAJSK','Hanya bilangan ralat dipaparkan; nama disemak di Google Sheets terhad']};
const round=(n)=>n==null?'—':Number(n).toFixed(2),weighted=rows=>{let t=0,n=0;rows.forEach(x=>{t+=Number(x.present)||0;n+=Number(x.possible)||0});return n?100*t/n:null};
const arr=x=>Array.isArray(x)?x:[],groups=()=>arr(api.breakdown?.byGroup),units=()=>arr(api.summary?.byUnit),weeks=()=>arr(api.summary?.byWeek),classes=()=>arr(api.summary?.byClass);
const categories=['BADAN BERUNIFORM','SUKAN & PERMAINAN','KELAB & PERSATUAN'];
const unique=items=>[...new Set(items)].filter(Boolean).sort((a,b)=>String(a).localeCompare(String(b),'ms',{numeric:true}));
function cards(items){return `<div class="cards">${items.map(([a,b,c])=>`<div class="card"><small>${esc(a)}</small><strong>${esc(b)}</strong><em>${esc(c||'')}</em></div>`).join('')}</div>`}
function panel(title,caption,body){return `<section class="panel"><div class="panel-header"><div><h2>${esc(title)}</h2><p>${esc(caption||'')}</p></div></div>${body}</section>`}
function table(head,rows,options={}){
 const statusCol=options.statusHtmlColumn;
 const rowClasses=options.rowClasses||[];
 const allowedClasses=new Set(['audit-row-critical','audit-row-notice','audit-row-weekend','audit-row-missing','audit-row-ambiguous']);
 return `<div class="table-wrap"><table><thead><tr>${head.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r,i)=>{
  const rowClass=allowedClasses.has(rowClasses[i])?rowClasses[i]:'';
  return `<tr class="${rowClass}">${r.map((c,j)=>`<td>${j===statusCol?c:esc(c)}</td>`).join('')}</tr>`;
 }).join('')}</tbody></table></div>`;
}
function bars(rows,max=100,p=true){return `<div class="chart">${rows.map(r=>{let v=Number(r.v),good=Number.isFinite(v),width=good?Math.max(0,Math.min(100,(v/max)*100)):0;return `<div class="bar"><span class="bar-name" title="${esc(r.n)}">${esc(r.n)}</span><div class="track"><div class="fill ${p&&v<95?'warn':''}" style="width:${width}%"></div></div><span class="bar-num">${good?p?pct(v):f2(v):'—'}</span></div>`}).join('')||'<p>Tiada data untuk pilihan ini.</p>'}</div>`}
function sel(id,title,options,current,all='Semua'){return `<label class="filter">${esc(title)}<select id="${id}"><option value="ALL">${esc(all)}</option>${options.map(v=>`<option ${String(v)===String(current)?'selected':''} value="${esc(v)}">${esc(v)}</option>`).join('')}</select></label>`}
function calc(rows,fn){let m=new Map();rows.forEach(r=>{let k=fn(r),x=m.get(k)||{n:k,present:0,possible:0,records:0};x.present+=Number(r.present)||0;x.possible+=Number(r.possible)||0;x.records++;m.set(k,x)});return [...m.values()].map(v=>({...v,pct:v.possible?v.present*100/v.possible:null}))}
function note(s){return `<div class="insight">${s}</div>`}
function matrix(rows,dimension='unit'){let labs=unique(rows.map(r=>dimension==='grade'?'Tahun '+r.grade:r.unit)),html='<div class="table-wrap matrix"><table><thead><tr><th>'+ (dimension==='grade'?'Aliran':'Unit') +'</th>'+Array.from({length:12},(_,i)=>'<th>M'+(i+1)+'</th>').join('')+'<th>Keseluruhan</th></tr></thead><tbody>';
 for(let lab of labs){let rs=rows.filter(r=>(dimension==='grade'?'Tahun '+r.grade:r.unit)===lab);html+='<tr><td>'+esc(lab)+'</td>';for(let w=1;w<=12;w++){let v=weighted(rs.filter(r=>Number(r.week)===w));html+=`<td class="${v===null?'empty':v<95?'bad':'good'}">${pct(v)}</td>`}html+='<td><b>'+pct(weighted(rs))+'</b></td></tr>'}return html+'</tbody></table></div>'}
function summaryPage(){let s=api.summary?.summary||{},w=weeks(),u=units(),min=w.length?[...w].sort((a,b)=>a.percent-b.percent)[0]:null;
return cards([['Kehadiran Kokurikulum',pct(s.overallPercent),'Daripada rekod kumpulan yang tersedia'],['Perjumpaan',num(s.sessions),'Bilangan siri perjumpaan'],['Semua Unit',num(s.units),'3 kategori'],['Laporan Aktiviti',num(s.reports),num(s.verifiedReports)+' disahkan']]) +note(`Kehadiran terendah: <b>Perjumpaan ${min?.week||'—'} (${pct(min?.percent)})</b>. Jumlah isu audit rekod: <b>${num(s.issues)}</b>. Sila gunakan halaman khusus untuk perbandingan terperinci.`) +panel('Kehadiran mengikut 12 Perjumpaan','Peratus berdasarkan rekod kumpulan yang wujud.',bars(w.map(r=>({n:'Perjumpaan '+r.week,v:r.percent}))))+panel('Semua Unit — Kedudukan Kehadiran','Pilih menu Semua Unit untuk perbandingan 21 unit.',bars(u.sort((a,b)=>a.percent-b.percent).slice(0,10).map(r=>({n:r.unit,v:r.percent}))));}
function filterGroups(){return groups().filter(r=>(state.week==='ALL'||String(r.week)===state.week)&&(state.grade==='ALL'||String(r.grade)===state.grade)&&(state.unit==='ALL'||r.unit===state.unit)&&(state.category==='ALL'||r.category===state.category));}
function sessionsPage(){if(!api.breakdown)return '<p>Memuatkan data pecahan perjumpaan…</p>';let opts=unique(groups().map(r=>r.unit)),f=filterGroups(),x=calc(f,r=>'M'+r.week).sort((a,b)=>Number(a.n.slice(1))-Number(b.n.slice(1)));
return `<div class="filters">${sel('week','Perjumpaan',Array.from({length:12},(_,i)=>i+1),state.week,'Semua 12')}${sel('grade','Aliran',[4,5,6],state.grade,'Tahun 4–6')}${sel('category','Kategori',categories,state.category)}${sel('unit','Unit',opts,state.unit)}</div>`+cards([['Kadar Hadir',pct(weighted(f)),'Kiraan berwajaran'],['Rekod Kumpulan',num(f.length),'Berdasarkan pilihan'],['Peluang Hadir',num(f.reduce((n,r)=>n+(Number(r.possible)||0),0)),'Jumlah rekod'],['Kehadiran',num(f.reduce((n,r)=>n+(Number(r.present)||0),0)),'Jumlah hadir']])+panel('Graf perbandingan perjumpaan','M1 hingga M12',bars(x.map(r=>({n:r.n,v:r.pct}))))+panel('Matriks Unit × 12 Perjumpaan','Klik penapis untuk mengubah skop perbandingan.',matrix(f))+panel('Perbandingan Aliran','Tahun 4, 5 dan 6',bars(calc(f,r=>'Tahun '+r.grade).map(r=>({n:r.n,v:r.pct}))));}
function categoryPage(which){if(!api.breakdown)return '<p>Memuatkan pecahan unit…</p>';let all=groups(),category=which==='uniform'?'BADAN BERUNIFORM':which==='sukan'?'SUKAN & PERMAINAN':which==='kelab'?'KELAB & PERSATUAN':null;let rows=category?all.filter(r=>r.category===category):all;
let validUnits=unique(rows.map(x=>x.unit));let chosen=validUnits.includes(state.unit)?state.unit:'ALL';rows=rows.filter(r=>(state.grade==='ALL'||String(r.grade)===state.grade)&&(chosen==='ALL'||r.unit===chosen));let agg=calc(rows,r=>r.unit).sort((a,b)=>state.sort==='asc'?a.pct-b.pct:b.pct-a.pct),week=calc(rows,r=>'M'+r.week).sort((a,b)=>Number(a.n.slice(1))-Number(b.n.slice(1)));
return `<div class="filters">${sel('unit','Unit',validUnits,chosen)}${sel('grade','Aliran',[4,5,6],state.grade)}<label class="filter">Susunan<select id="sort"><option value="desc" ${state.sort==='desc'?'selected':''}>Tertinggi</option><option value="asc" ${state.sort==='asc'?'selected':''}>Terendah</option></select></label></div>`+cards([['Bilangan Unit',num(validUnits.length),'Dalam kategori'],['Kehadiran',pct(weighted(rows)),'Berwajaran'],['Kumpulan Direkod',num(rows.length),'Unit × aliran × minggu'],['Perjumpaan','12','M1–M12']])+panel('Graf Perbandingan Unit','Tertinggi/terendah mengikut pilihan penapis',bars(agg.map(x=>({n:x.n,v:x.pct}))))+panel('Trend 12 Perjumpaan','Berdasarkan unit yang dipilih.',bars(week.map(x=>({n:x.n,v:x.pct}))))+panel('Matriks unit dan perjumpaan','Banding semua unit dalam kategori yang dipilih.',matrix(rows))+panel('Perbandingan mengikut Aliran','Tahun 4, 5 dan 6',bars(calc(rows,r=>'Tahun '+r.grade).map(x=>({n:x.n,v:x.pct}))));}
function gradePage(){if(!api.breakdown)return '<p>Memuatkan aliran…</p>';let rows=groups().filter(r=>state.category==='ALL'||r.category===state.category);
return `<div class="filters">${sel('category','Kategori',categories,state.category)}</div>`+panel('Perbandingan Tahun 4, 5, 6','Kiraan berwajaran daripada rekod koko.',bars(calc(rows,r=>'Tahun '+r.grade).map(x=>({n:x.n,v:x.pct}))))+panel('Matriks Aliran × 12 Perjumpaan','Setiap sel ialah kadar kehadiran aliran dan perjumpaan.',matrix(rows,'grade'))+panel('Perbandingan aliran mengikut kategori','Analisis semua kategori bagi setiap aliran',table(['Kategori','Tahun 4','Tahun 5','Tahun 6'],categories.map(c=>[c,...[4,5,6].map(g=>pct(weighted(groups().filter(x=>x.category===c&&Number(x.grade)===g))))])));}
function classPage(){let rows=classes();return panel('Perbandingan Sembilan Kelas','Agregat kelas daripada data kehadiran kokurikulum.',bars(rows.map(x=>({n:x.class,v:x.percent}))))+panel('Butiran Kehadiran Kelas','Jumlah peluang hadir tidak sama dengan bilangan murid unik.',table(['Kelas','Hadir','Peluang Hadir','Peratus'],rows.map(x=>[x.class,num(x.present),num(x.possible),pct(x.percent)])));}
function morningPage(){
 let d=api.morning;if(!d)return '<p>Memuatkan audit pagi…</p>';
 if(d.error)return note('Audit: '+esc(d.error));
 const rows=arr(d.byUnitDateClass),unitsOpt=unique(rows.map(r=>r.unit)),dates=unique(rows.map(r=>r.date)),cl=unique(rows.map(r=>r.class));
 const f=rows.filter(r=>(state.unit==='ALL'||r.unit===state.unit)&&(state.date==='ALL'||r.date===state.date)&&(state.cls==='ALL'||r.class===state.cls));
 const bad=f.filter(r=>r.status!=='SEPADAN');
 const sum=key=>f.reduce((t,r)=>t+(Number(r[key])||0),0);
 const sorted=bad.slice().sort((a,b)=>((b.critical>0)-(a.critical>0))||((b.weekend>0)-(a.weekend>0))||((b.missing>0)-(a.missing>0))||String(a.unit).localeCompare(String(b.unit),'ms'));
 const clsStatus=r=>r.critical?'<span class="audit-flag critical">MERAH · PERLU SEMAKAN SEGERA</span>':
   r.weekend?'<span class="audit-flag weekend">TARIKH HUJUNG MINGGU</span>':
   r.missing?'<span class="audit-flag absent">TIADA DATA KEHADIRAN PAGI</span>':
   r.ambiguous?'<span class="audit-flag absent">DATA TIDAK LENGKAP</span>':
   r.notice?'<span class="audit-flag notice">KUNING · MUNGKIN TIDAK HADIR PETANG</span>':'<span class="audit-flag good">SEPADAN</span>';
 const showPagi=r=>r.weekend?'SEMAK TARIKH':r.missing?'TIADA DATA':r.morningValid!==r.compared?'DATA SEPARA':r.morningPresent+'/'+r.compared;
 return `<div class="filters">${sel('unit','Unit',unitsOpt,state.unit)}${sel('date','Tarikh',dates,state.date)}${sel('cls','Kelas',cl,state.cls)}</div>`+
 cards([['Merah · Kritikal',num(sum('critical')),'Pagi tidak hadir → koko hadir'],['Kuning · Pemerhatian',num(sum('notice')),'Pagi hadir → koko tidak hadir'],['Tiada Data Pagi',num(sum('missing')),'Jangan anggap hadir'],['Tarikh Hujung Minggu',num(sum('weekend')),'Semak tarikh rekod']])+
 note('<b>Kaedah semakan:</b> merah hanya apabila rekod murid pagi tidak hadir tetapi kokurikulum hadir. Kuning apabila pagi hadir tetapi kokurikulum tidak hadir; bukan terus kesalahan. Tarikh Sabtu/Ahad ditandakan untuk semakan dan tidak dibandingkan. Bandingan berdasarkan murid ahli unit berkenaan, bukan keseluruhan kelas.')+
 panel('Audit Mengikut Unit, Tarikh dan Kelas','Hanya baris dengan isu dipaparkan, merah diutamakan.',
   table(['Tarikh','Unit','Kelas','Pagi','Koko','Merah','Kuning','Status'],
    sorted.map(r=>[r.date,r.unit,r.class,showPagi(r),r.kokoPresent+'/'+r.compared,r.critical||'—',r.notice||'—',clsStatus(r)]),
    {statusHtmlColumn:7,rowClasses:sorted.map(r=>r.critical?'audit-row-critical':r.weekend?'audit-row-weekend':r.missing?'audit-row-missing':r.ambiguous?'audit-row-ambiguous':r.notice?'audit-row-notice':'')}
   ))+
 panel('Perbandingan Isu Mengikut Unit','Jumlah rekod merah, kuning, tiada data dan tarikh hujung minggu. ',
  table(['Unit','Merah','Kuning','Tiada data pagi','Hujung minggu'],
   unique(f.map(r=>r.unit)).map(u=>{const rr=f.filter(r=>r.unit===u),count=k=>rr.reduce((a,r)=>a+(Number(r[k])||0),0);return [u,count('critical'),count('notice'),count('missing'),count('weekend')]})));
}
function reportsPage(){let s=api.summary?.summary||{},w=weeks(),st=api.summary?.reportStatuses||{};return cards([['Jumlah Laporan',num(s.reports),'Dihantar'],['Disahkan',num(st.Disahkan),'Laporan'],['Semakan Penyelaras',num(st['Semakan Penyelaras']),'Memerlukan pengesahan'],['Isu Audit',num(s.issues),'Bukan semestinya kesalahan']])+panel('Status laporan','Bilangan laporan mengikut status.',bars(Object.entries(st).map(([n,v])=>({n,v})),Math.max(1,...Object.values(st)),false))+panel('Laporan Aktiviti setiap Perjumpaan','Banding bilangan dihantar daripada M1 hingga M12.',bars(w.map(x=>({n:'M'+x.week,v:x.reports})),Math.max(1,...w.map(x=>x.reports)),false))+panel('Rekod Mengikut Perjumpaan','Pisahkan laporan aktiviti daripada kehadiran murid.',table(['Perjumpaan','Bilangan laporan','Kehadiran'],w.map(x=>['M'+x.week,x.reports,pct(x.percent)])));}
function officialRow(year,scope,cat){let p=api.pajsk||{},rows=arr(p.official).filter(r=>Number(r.Tahun)===year&&r.Skop===scope&&r.Kategori===cat);return rows.sort((a,b)=>String(b.Tarikh_Kemas_Kini).localeCompare(String(a.Tarikh_Kemas_Kini)))[0];}
function pajskNotice(p){
 const n=Number(p?.analytics?.imported)||0, y=arr(p?.officialByYear);
 if(n===0)return `<div class="pajsk-empty"><strong>Rekod individu PAJSK belum ditemui dalam Google Sheets.</strong><p>API tersambung tetapi tab <code>PAJSK_Individu_2026</code> mempunyai <b>0 rekod 2026 yang dapat dibaca</b>. Graf unit dan kelas memerlukan data individu PAJSK, bukan keahlian dalam Data Induk. Jalankan <code>kokoUjiPAJSK()</code> dan import rekod ke tab tersebut. Statistik rasmi dalam Sheets masih boleh dipaparkan di bawah.</p></div>`;
 if(n!==286)return `<div class="pajsk-empty"><strong>Import PAJSK belum lengkap: ${num(n)} daripada 286 rekod.</strong><p>Graf unit dan kelas adalah <b>separa</b>. Jangan anggap peratus atau GPS individu ini sebagai keputusan rasmi keseluruhan sekolah sehingga 286 rekod telah diaudit.</p></div>`;
 return `<div class="pajsk-ok">286 rekod individu ditemui. Sila pastikan jumlah gred sepadan dengan laporan rasmi 2026 (92 A, 193 B, 1 C).</div>`;
}
function pajskTable(head,rows,empty){return rows.length?table(head,rows):`<div class="pajsk-empty small"><strong>Tiada data untuk jadual ini.</strong><p>${esc(empty)}</p></div>`;}
function pajskSummaryStatus(n){
 return n===286?'286 rekod individu tersedia — tertakluk audit gred.':`Data individu: ${num(n)} / 286. Paparan rasmi di bawah menggunakan tab ringkasan Sheets; bukan analisis individu lengkap.`;
}
function pajskPage(){
 const p=api.pajsk;
 if(!p)return '<p>Memuatkan PAJSK daripada Google Sheets…</p>';
 if(p.error)return `<div class="error">PAJSK API: ${esc(p.error)}</div>`;
 const off=arr(p.latestOfficial),official=(sc,cat)=>off.find(x=>x.Skop===sc&&x.Kategori===cat),overall=official('KESELURUHAN','SEMUA')||{};
 const a=p.analytics||{},individualYear=arr(a.byYear),individualClass=arr(a.byClass),individualCat=arr(a.byCategory),n=Number(a.imported)||0;
 const yearRows=arr(p.officialByYear).filter(x=>Number(x.Tahun)===2026).sort((x,y)=>Number(x.Aliran)-Number(y.Aliran));
 const classRows=arr(p.classes).filter(x=>Number(x.Tahun)===2026).sort((x,y)=>String(x.Kelas).localeCompare(String(y.Kelas),'ms',{numeric:true}));
 const componentLabels=['BADAN BERUNIFORM','KELAB & PERSATUAN','SUKAN & PERMAINAN'];
 const components=componentLabels.map(label=>({label,...(official('KOMPONEN',label)||{})}));
 const gradeSum=x=>['A','B','C','D','E'].reduce((s,g)=>s+(Number(x['Gred_'+g])||0),0);
 const rate=x=>{const n=Number(x.Jumlah_Murid)||gradeSum(x);return n?100*(Number(x.Gred_A)||0)/n:null};
 const classStats=classRows.map(x=>{const gradeCount=gradeSum(x),m=Number(x.Jumlah_Murid)||0;return {...x,gradeCount,rateA:rate(x),gpsEstimate:gradeCount?(['A','B','C','D','E'].reduce((s,g,i)=>s+(i+1)*(Number(x['Gred_'+g])||0),0)/gradeCount):null};});
 const officialYearTable=yearRows.map(x=>['TAHUN '+x.Aliran,x.Jumlah_Murid,x.Gred_A,x.Gred_B,x.Gred_C,pct(100*Number(x.Gred_A)/Number(x.Jumlah_Murid)),round(x.GPS),pct(x.Peratus_GPS)]);
 const officialClassTable=classStats.map(x=>[x.Kelas,x.Jumlah_Murid,x.Gred_A,x.Gred_B,x.Gred_C,pct(x.rateA),round(x.gpsEstimate),x.gradeCount===Number(x.Jumlah_Murid)?'Ringkasan belum diaudit':'BILANGAN TIDAK SEPADAN']);
 const yearsDisplay=yearRows.length?officialYearTable:individualYear.map(x=>[x.label,x.n,x.A,x.B,x.C,pct(x.percentA),round(x.gpsFromGrade),'Individu separa']);
 const classDisplay=classRows.length?officialClassTable:individualClass.map(x=>[x.label,x.n,x.A,x.B,x.C,pct(x.percentA),round(x.gpsFromGrade),'Individu separa']);
 const mismatch=classStats.length && (classStats.reduce((s,x)=>s+(Number(x.Gred_A)||0),0)!==Number(overall.Gred_A)||classStats.reduce((s,x)=>s+(Number(x.Gred_B)||0),0)!==Number(overall.Gred_B));
 const summaryNote=mismatch?note('<b>Semakan data kelas:</b> jumlah A/B dalam tab ringkasan kelas belum sama dengan tab rasmi sekolah. Semak khususnya kelas 6 VIOLET; jangan gunakan GPS anggaran kelas sebagai GPS rasmi.'):'';
 return cards([
  ['GPS Rasmi 2026',round(overall.GPS),'Daripada tab GPS rasmi Sheets'],
  ['GPS 2025',round(officialRow(2025,'KESELURUHAN','SEMUA')?.GPS),'Rujukan tahun sebelumnya'],
  ['Gred A rasmi',overall.Gred_A??'—',pct(rate(overall))+' daripada '+num(overall.Jumlah_Murid)+' murid'],
  ['Individu dalam Sheets',num(n)+'/286',n===286?'Semak keselarasan':'Import perlu dilengkapkan']
 ])+note(`<b>${esc(pajskSummaryStatus(n))}</b> Nama unit PAJSK asal dikekalkan. Statistik aliran/kelas diambil daripada tab rasmi atau ringkasan, bukannya keahlian Data Induk.`)+
 panel('GPS Rasmi Mengikut Komponen','Dibaca daripada PAJSK_GPS_Rasmi. GPS lebih rendah bermaksud pencapaian lebih baik.',bars(components.map(x=>({n:x.label,v:x.GPS})),3,false))+
 panel('Peratus Gred A — Tiga Komponen PAJSK','Kiraan daripada bilangan Gred A dan jumlah murid dalam laporan rasmi 2026; bukan import individu.',bars(components.filter(x=>x.Jumlah_Murid).map(x=>({n:x.label,v:rate(x)}))))+
 panel('Taburan Gred Rasmi Mengikut Komponen','Data langsung dalam tab PAJSK_GPS_Rasmi.',pajskTable(['Komponen','Murid','A','B','C','D','E','% A','GPS','% GPS'],components.filter(x=>x.Jumlah_Murid).map(x=>[x.label,x.Jumlah_Murid,x.Gred_A,x.Gred_B,x.Gred_C,x.Gred_D,x.Gred_E,pct(rate(x)),round(x.GPS),pct(x.Peratus_GPS)]),'Jalankan kokoKemaskiniGPS2026() sekali.'))+
 panel('Analisis Mengikut Aliran — Data Rasmi','Jumlah, taburan gred, peratus A dan GPS daripada tab PAJSK_Aliran_Rasmi.',pajskTable(['Aliran','Murid','A','B','C','% A','GPS','% GPS / Sumber'],yearsDisplay,'Jalankan kokoSetupPAJSKAliran2026() untuk mengisi statistik rasmi.'))+
 panel('Analisis Mengikut Kelas — Ringkasan Data','Sembilan kelas daripada PAJSK_Kelas_Ringkasan; GPS kelas ialah anggaran daripada gred, bukan GPS rasmi yang disahkan.',pajskTable(['Kelas','Murid','A','B','C','% A','GPS Gred (anggaran)','Semakan'],classDisplay,'Jalankan kokoSetupPAJSK() untuk mengisi ringkasan sembilan kelas.'))+summaryNote+
 (n?panel('Analisis Individu Mengikut Aliran','Hanya rekod individu yang benar-benar dibaca daripada PAJSK_Individu_2026.',pajskTable(['Aliran','Rekod','A','B','C','% A','Purata GPA','Purata CGPA'],individualYear.map(x=>[x.label,x.n,x.A,x.B,x.C,pct(x.percentA),round(x.avgGpa),round(x.avgCgpa)]),'Tiada rekod individu.')):'')+
 (n?panel('Analisis Individu Mengikut Kelas','Paparan individu (boleh berbeza daripada laporan rasmi jika import belum lengkap).',pajskTable(['Kelas','Rekod','A','B','C','% A','Purata GPA','Purata CGPA'],individualClass.map(x=>[x.label,x.n,x.A,x.B,x.C,pct(x.percentA),round(x.avgGpa),round(x.avgCgpa)]),'Tiada rekod individu.')):'');
}
function pajskUnitPage(){let p=api.pajsk;if(!p)return '<p>Memuatkan PAJSK daripada Sheets…</p>';if(p.error)return `<div class="error">PAJSK API: ${esc(p.error)}</div>`;
 let catOpts=['BADAN BERUNIFORM','KELAB & PERSATUAN','SUKAN & PERMAINAN'],rows=arr(p.analytics?.byUnit),detail=arr(p.analytics?.byUnitClass);
 let cats=state.category==='ALL'?rows:rows.filter(x=>x.category===state.category),options=unique(cats.map(x=>x.unit));
 let chosen=options.includes(state.unit)?state.unit:'ALL';
 let f=cats.filter(x=>chosen==='ALL'||x.unit===chosen),ds=detail.filter(x=>(state.category==='ALL'||x.category===state.category)&&(chosen==='ALL'||x.unit===chosen)&&(state.grade==='ALL'||String(x.year)===state.grade));
 return `<div class="filters">${sel('category','Kategori',catOpts,state.category)}${sel('unit','Unit',options,chosen)}${sel('grade','Aliran',[4,5,6],state.grade)}</div>`+
 cards([['Unit dalam analisis',num(f.length),'Nama asal dalam PAJSK'],['Individu diimport',num(p.analytics?.imported)+'/286','Dibaca terus dari Sheets'],['Isu tagging',num(p.tagAudit?.summary?.tagIssues),'Audit keahlian sahaja'],['GPS rasmi 2026',round(arr(p.latestOfficial).find(x=>x.Skop==='KESELURUHAN')?.GPS),'Rujukan keseluruhan']])+pajskNotice(p)+
 panel('Peratus Gred A Mengikut Unit','Hanya menggunakan nama unit asal daripada rekod PAJSK.',f.length?bars(f.map(x=>({n:x.label+' · '+x.category,v:x.percentA}))):'<div class="pajsk-empty small">Tiada rekod individu PAJSK untuk unit pilihan. Tidak boleh mengira graf unit daripada PDF agregat.</div>')+
 panel('Analisis Lengkap Semua Unit','Peratus gred dan purata GPA/CGPA hanya daripada rekod individu PAJSK.',pajskTable(['Kategori','Unit','Murid','A','B','C','D','E','% A','GPA Purata','CGPA Purata'],f.map(x=>[x.category,x.unit,x.n,x.A,x.B,x.C,x.D,x.E,pct(x.percentA),round(x.avgGpa),round(x.avgCgpa)]),'Import PAJSK_Individu_2026 dahulu. Nama unit sekolah tidak digunakan untuk menjana analisis PAJSK.'))+
 panel('Pecahan Unit Mengikut Kelas','Sumber: unit PAJSK dalam rekod setiap murid.',pajskTable(['Kategori','Unit','Kelas','Murid','A','B','C','% A'],ds.map(x=>[x.category,x.unit,x.class,x.n,x.A,x.B,x.C,pct(x.percentA)]),'Tiada rekod unit × kelas yang dapat dibaca.'));
}
function taggingPage(){let p=api.pajsk;if(!p)return '<p>Memuatkan audit tagging…</p>';if(p.error)return note(esc(p.error));let a=p.tagAudit||{},s=a.summary||{};
return cards([['PAJSK Disemak',num(s.pajskRows),'Rekod import'],['Tag dibandingkan',num(s.checked),'3 kategori'],['Tag Berbeza',num(s.tagIssues),'Perlu pengesahan'],['Tidak Dapat Dipadankan',num(s.unmatched),'Profil/keahlian tiada']])+
 note('Audit hanya membandingkan <b>unit utama PAJSK</b> dengan keahlian rasmi Data Induk, bukan kehadiran. Nama dan ID murid yang bermasalah hanya terdapat dalam tab terhad <b>Audit_Tagging_PAJSK</b> selepas pentadbir menjalankan fungsi audit.')+
 panel('Ralat Mengikut Kategori','Bilangan ketidakpadanan, bukan jumlah murid unik.',bars(arr(a.byCategory).map(x=>({n:x.category,v:x.count})),Math.max(1,...arr(a.byCategory).map(x=>x.count)),false))+
 panel('Unit Yang Mempunyai Isu','Untuk tindakan penyelaras unit.',table(['Kategori','Unit Data Induk','Bilangan Ralat'],arr(a.byMasterUnit).map(x=>[x.category,x.unit,x.count])));}
const pages={ringkasan:summaryPage,perjumpaan:sessionsPage,semuaunit:()=>categoryPage('all'),uniform:()=>categoryPage('uniform'),sukan:()=>categoryPage('sukan'),kelab:()=>categoryPage('kelab'),aliran:gradePage,kelas:classPage,silang:morningPage,laporan:reportsPage,pajsk:pajskPage,pajskunit:pajskUnitPage,tagging:taggingPage};
// V6.4.2 | API loader: satu permintaan pada satu masa, ikut menu aktif.
// Tiada perubahan pada config.js, data Sheets atau formula analisis.
const pageApis={ringkasan:'summary',kelas:'summary',laporan:'summary',
  perjumpaan:'breakdown',semuaunit:'breakdown',uniform:'breakdown',sukan:'breakdown',kelab:'breakdown',aliran:'breakdown',
  silang:'morning',pajsk:'pajsk',pajskunit:'pajsk',tagging:'pajsk'};
const apiLabels={summary:'Ringkasan',breakdown:'Pecahan perjumpaan',morning:'Audit pagi',pajsk:'PAJSK'};
const API_WAIT_MS=90000, API_RETRY_DELAY_MS=1000;
let loadGeneration=0, activeRequest=null, apiQueue=[], lastUpdated=null, requestSerial=0;
function currentPage(){
 const route=location.hash.substring(1);return Object.prototype.hasOwnProperty.call(routes,route)?route:'ringkasan';
}
function validApiPayload(action,data){
 if(!data||typeof data!=='object'||Array.isArray(data))return false;
 if(action==='summary')return !!(data.summary&&typeof data.summary==='object'&&Array.isArray(data.byUnit));
 if(action==='breakdown')return Array.isArray(data.byGroup);
 if(action==='morning')return !!(data.summary&&Array.isArray(data.byUnitDateClass));
 if(action==='pajsk')return !!(data.analytics&&data.tagAudit);
 return false;
}
function render(){
 const page=currentPage(),action=pageApis[page],data=api[action],r=routes[page];
 document.querySelectorAll('[data-page]').forEach(a=>a.classList.toggle('active',a.dataset.page===page));
 $('eyebrow').textContent=r[0];$('pageTitle').textContent=r[1];$('pageSub').textContent=r[2];
 // Paparkan masalah endpoint tertentu, bukan nilai sifar yang mengelirukan.
 $('pageContent').innerHTML=!data?'<div class="loading">Memuatkan '+esc(apiLabels[action])+'…</div>':
   data.error?note('<b>API '+esc(action)+':</b> '+esc(data.error)+'<p>Tekan Muat Semula untuk cuba lagi.</p>'):pages[page]();
 ['week','grade','category','unit','cls','date','sort'].forEach(k=>{const x=$(k);if(x)x.onchange=e=>{state[k]=e.target.value;render()}});
 const banner=$('error');
 banner.hidden=!(data&&data.error);
 banner.textContent=data&&data.error?'API '+action+': '+data.error:'';
 if(data&&data.error)$('status').textContent='Sambungan perlu disemak';
 else if(data)$('status').textContent='Google Sheets tersambung';
 else $('status').textContent='Memuatkan '+apiLabels[action]+'…';
 if(lastUpdated)$('updated').textContent='Data dijana: '+lastUpdated.toLocaleString('ms-MY');
}
function queuePage(){
 const action=pageApis[currentPage()];
 if(api[action]||activeRequest?.action===action){render();return;}
 // Menu terbaru diutamakan; tidak melancarkan keempat-empat API serentak.
 apiQueue=apiQueue.filter(a=>a!==action);apiQueue.unshift(action);
 render();pump();
}
function pump(){
 if(activeRequest)return;
 const action=apiQueue.shift();
 if(!action)return;
 if(api[action]){pump();return;}
 const gen=loadGeneration;
 const request={action,gen,attempt:0,cancel:()=>{}};
 activeRequest=request;loading[action]=true;
 function finish(data){
  if(activeRequest!==request||gen!==loadGeneration)return;
  api[action]=data;delete loading[action];activeRequest=null;
  if(!data.error&&data.generatedAt){
   const date=new Date(data.generatedAt);if(Number.isFinite(date.getTime()))lastUpdated=date;
  }
  render();pump();
 }
 function attempt(){
  if(activeRequest!==request||gen!==loadGeneration)return;
  request.attempt++;
  const raw=String(window.KOKO_API_URL||'').trim();
  let url;
  try{url=new URL(raw);if(url.protocol!=='https:')throw Error('HTTPS diperlukan');}
  catch(_){finish({error:'URL API belum sah. Semak KOKO_API_URL dalam config.js.'});return;}
  const cb='SeMAKMUR_'+action+'_'+Date.now()+'_'+(++requestSerial);
  url.searchParams.set('action',action);url.searchParams.set('callback',cb);
  const script=document.createElement('script');let timeout=null,retryTimer=null,settled=false;
  function cleanup(){
   clearTimeout(timeout);
   script.onerror=null;script.onload=null;
   try{delete window[cb]}catch(_){}
   script.remove();
  }
  request.cancel=()=>{settled=true;cleanup();clearTimeout(retryTimer);};
  function settle(data,retryable){
   if(settled)return;
   settled=true;cleanup();
   if(activeRequest!==request||gen!==loadGeneration)return;
   if(retryable&&request.attempt<2){retryTimer=setTimeout(attempt,API_RETRY_DELAY_MS);return;}
   finish(data);
  }
  window[cb]=data=>{
   if(data&&typeof data==='object'&&data.error){
    // Mesej daripada Apps Script, bukan sekadar ralat rangkaian.
    settle({error:'Apps Script: '+String(data.error).slice(0,400)},false);return;
   }
   if(!validApiPayload(action,data)){
    settle({error:'Respons API tidak lengkap atau versi endpoint tidak sepadan.'},false);return;
   }
   settle(data,false);
  };
  script.onerror=()=>settle({error:'Skrip API gagal dimuatkan selepas percubaan semula. Semak akses Web App dan log Executions; ralat ini bukan semestinya deployment.'},true);
  script.onload=()=>settle({error:'Respons diterima tanpa callback JSONP. Semak akses Web App dan URL /exec.'},true);
  timeout=setTimeout(()=>settle({error:'Masa respons API tamat (90 saat). Semak tempoh pelaksanaan Apps Script.'},true),API_WAIT_MS);
  script.async=true;script.src=url.toString();document.body.appendChild(script);
 }
 attempt();
}
function load(){
 // Muat semula membatalkan callback/permintaan sebelumnya agar respons lama tidak mengatasi yang baharu.
 loadGeneration++;if(activeRequest)activeRequest.cancel();activeRequest=null;
 apiQueue=[];api={};loading={};lastUpdated=null;
 $('updated').textContent='';$('error').hidden=true;
 render();queuePage();
}
window.addEventListener('hashchange',queuePage);
$('reload').onclick=load;$('print').onclick=()=>window.print();
if(!location.hash)location.hash='#ringkasan';
load();
