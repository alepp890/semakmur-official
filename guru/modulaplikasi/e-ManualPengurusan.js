/* V7.2 consolidated Manual Pengurusan — Tailwind settings + core + Guard + Impact + Perpindahan. */
if(typeof tailwind!=='undefined'){
  tailwind.config = {
      theme: {
        extend: {
          colors: {
            rose: {
              50: '#fff1f2', 100: '#ffe4e6', 500: '#f43f5e',
              600: '#e11d48', 700: '#be123c', 800: '#9f1239', 900: '#881337'
            }
          },
          fontFamily: {
            sans: ['Inter', 'sans-serif'],
            display: ['Outfit', 'sans-serif']
          }
        }
      }
    };
}
/* e-ManualPengurusan — FI integrated, Firebase authenticated + Fi-Sync backend.
 * Desktop access only. Backend enforces GB/GPK/ADMIN_SISTEM for EVERY action.
 * This script preserves the existing ManualPengurusan business logic.
 */
let fiManualAuthContext = null;
const FI_MANUAL_LOGIN = '../../Fi-LoginSession.html';

function fiManualDeny(error) {
  console.error('e-ManualPengurusan:', error && error.message || error);
  const label = document.getElementById('loader-text');
  if (label) label.textContent = String(error && error.message || 'Akses tidak dibenarkan.');
  document.getElementById('global-loader')?.setAttribute('aria-busy', 'false');
}
function fiManualDesktop() { return window.matchMedia('(min-width: 768px)').matches; }
async function fiManualEnsureAccess() {
  if (!fiManualDesktop()) throw new Error('e-Manual Pengurusan hanya tersedia pada paparan desktop.');
  const cfg = window.SeMAKMURFirebasePilotConfig;
  if (!cfg || !cfg.projectId) throw new Error('Konfigurasi Firebase Fi tidak tersedia.');
  const [{getApps,initializeApp},{getAuth},{getFirestore,doc,getDocFromServer}] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js')
  ]);
  const app = getApps().find(a=>a.name==='semakmur-fi-dashboard') || initializeApp(cfg,'semakmur-fi-dashboard');
  const auth = getAuth(app);
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || !user.email) { window.location.replace(FI_MANUAL_LOGIN); throw new Error('Sesi Fi tiada. Log masuk semula.'); }
  const db = getFirestore(app);
  const [profileSnap,roleSnap] = await Promise.all([
    getDocFromServer(doc(db,'semakmur_dashboard_fi',user.uid)),
    getDocFromServer(doc(db,'semakmur_fi_keberadaan_roles',user.uid))
  ]);
  const email = String(user.email).trim().toLowerCase();
  const profile = profileSnap.exists() ? profileSnap.data() : null;
  const role = roleSnap.exists() ? roleSnap.data() : null;
  const profileOk = profile?.active===true && String(profile.ownerEmail||'').trim().toLowerCase()===email &&
    String(profile.profile?.email||'').trim().toLowerCase()===email;
  const roleOk = role?.active===true && String(role.ownerEmail||'').trim().toLowerCase()===email &&
    Array.isArray(role.roles) && user.emailVerified===true;
  if (!profileOk || !roleOk) throw new Error('Akaun aktif tidak dapat disahkan. Akses fungsi ditentukan oleh backend.');
  fiManualAuthContext = { auth, uid:user.uid, email };
  return fiManualAuthContext;
}
function fiManualApiUrl() {
  const url=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'').trim();
  if (!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(url))
    throw new Error('Fi-APIConfig.js tidak mempunyai URL /exec yang sah.');
  return url;
}
function fiManualTrustedOrigin(origin) {
  try { const u=new URL(origin); const h=u.hostname.toLowerCase();
    return u.protocol==='https:' && !u.port &&
      (h==='script.google.com'||h==='script.googleusercontent.com'||h.endsWith('.script.googleusercontent.com')||h.endsWith('-script.googleusercontent.com'));
  } catch(_) { return false; }
}
async function fiManualRequest(request) {
  if(!fiManualDesktop()) throw new Error('Modul hanya boleh digunakan pada desktop.');
  if (!fiManualAuthContext) throw new Error('Sesi pengurusan belum disahkan.');
  const user=fiManualAuthContext.auth.currentUser;
  if(!user || user.uid!==fiManualAuthContext.uid) throw new Error('Sesi Fi berubah. Sila buka semula modul.');
  const idToken=await user.getIdToken();
  const nonce = 'manual-'+(window.crypto.randomUUID ? window.crypto.randomUUID() : String(Date.now())+'-'+Math.random().toString(36).slice(2));
  const body={action:'fiManual',manualAction:String(request.action||''),request,idToken,nonce};
  return new Promise((resolve,reject)=>{
    const iframe=document.createElement('iframe');iframe.name='fi-manual-'+nonce;iframe.hidden=true;
    iframe.setAttribute('aria-hidden','true');
    iframe.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');
    const form=document.createElement('form');form.method='POST';form.action=fiManualApiUrl();form.target=iframe.name;form.hidden=true;
    const field=document.createElement('input');field.type='hidden';field.name='payload';field.value=JSON.stringify(body);form.appendChild(field);
    if(location.origin==='http://localhost:5500'||location.origin==='http://127.0.0.1:5500'){const h01=document.createElement('input');h01.type='hidden';h01.name='fiV5H01ReplyOrigin';h01.value=location.origin;form.appendChild(h01);}
    let done=false;
    function cleanup(){clearTimeout(watchdog);window.removeEventListener('message',onMessage);iframe.remove();form.remove();}
    function settle(error,data){if(done)return;done=true;cleanup();error?reject(error):resolve(data);}
    function onMessage(event){
      if(!fiManualTrustedOrigin(event.origin))return;
      try{let w=event.source,matched=false;for(let i=0;w&&i<8;i++){if(w===iframe.contentWindow){matched=true;break;}const p=w.parent;if(p===w)break;w=p;}if(!matched)return;}catch(_){return;}
      const data=event.data;
      if(data?.channel!=='semakmur-fi-doc-v1'||data.nonce!==nonce)return;
      if(data.ok!==true)return settle(new Error(data.error||'Backend Fi menolak permintaan.'));
      settle(null,data);
    }
    const watchdog=setTimeout(()=>settle(new Error('Tiada respons daripada Apps Script Fi dalam 90 saat. Semak Executions, versi deployment dan status kebenaran. Rujukan permintaan: '+nonce.slice(-14))),90000);
    window.addEventListener('message',onMessage);
    document.body.append(iframe,form);form.submit();
  });
}


    let MANUAL73_LOADED_YEAR = '';
    let ALL_STAF = [];
    let ALL_LOKASI = [];
    let ALL_JAWATANKUASA = [];
    let ALL_PERANAN = [];
    let ALL_SUBJEK = [];
    let ALL_SEKSYEN = [];
    let MP_ARCHIVED_JK = [];
    let ALL_KUMPULAN = [];
    let ALL_TAKWIM = [];
    let ALL_DYNAMIC_GROUPS = [];
    let DG_SETUP = false;
    let DG_EDIT_ID = '';
    const DG_BULK_SELECTED=new Map();
    let DG_DELETE_BUSY=false;
    let DG_EXPECTED_TS = '';
    let DG_CATALOG={schema:0,core:false,subjects:[],classes:[]};
    let DG_TT={subjects:new Set(),years:new Set(),classes:new Set(),allSubjects:false,legacyWarning:''};
    let DG_JK={ids:new Set(),roles:new Map(),warning:''};
    let MANUAL_V4_EFFECTIVE_DATE = '';
    let MANUAL_V4_REASON = '';
    let MANUAL72A_SAVE_MODE = 'PENGAGIHAN';
    let MANUAL72A_EXPECTED_REVISIONS = [];


    let CURRENT_STAF_FILTER = 'Semua';
    let CURRENT_JK_FILTER = 'Semua';
    let currentDetailStafId = '';

    let statePengurusanKelas = {};
    // BB-0102: penyelaras tersimpan dipilih secara eksplisit; kosong = ikut guru kelas pertama.
    let statePenyelarasAliran = Object.create(null); 
    let stateBilikKhas = {};      
    let kumpulanBertugasState = {}; 
    let statePenghantaranRph = {};
    let statePencerapanPdp = {};
    let stateSemakanBuku = {};

    let activeCategoryInduk = 'Pentadbiran';
    let activeSubJkName = '';
    let MANUAL_V3_ACTIVE_MODULE = 'kelas';
    let MANUAL_V3_DIRTY = false;
    const manualCurrentYearMY=()=>new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
    let MANUAL_V3_CLEAN_YEAR = manualCurrentYearMY();
    function markManualV3Dirty(){ MANUAL_V3_DIRTY=true; const el=document.getElementById('manualUnsavedBadge'); if(el)el.classList.remove('hidden'); }
    function clearManualV3Dirty(){ MANUAL_V3_DIRTY=false; MANUAL_V3_CLEAN_YEAR=document.getElementById('selTahunAktif')?.value||manualCurrentYearMY(); const el=document.getElementById('manualUnsavedBadge'); if(el)el.classList.add('hidden'); }
    window.addEventListener('beforeunload',e=>{if(MANUAL_V3_DIRTY){e.preventDefault();e.returnValue='';}});


    // Diisi daripada Tetapan_Kumpulan_Dinamik (Google Sheets), bukan hardcoded.
    const SPECIAL_GROUPS = [];

    function populateDropdownTahunAuto() {
      const sel = document.getElementById('selTahunAktif');
      if (!sel) return;

      const currentYear = Number(manualCurrentYearMY());
      const baseYear = 2026;
      const targetMaxYear = Math.max(2027, currentYear + 1);

      let html = '';
      for (let y = baseYear; y <= targetMaxYear; y++) {
        html += `<option value="${y}" ${y === currentYear ? 'selected' : ''}>${y}</option>`;
      }
      sel.innerHTML = html;
      updateYearLabelsUI();
    }

    function updateYearLabelsUI() {
      const activeYear = document.getElementById('selTahunAktif')?.value || manualCurrentYearMY();
      const lblSidebar = document.getElementById('lblTahunSidebar');
      if (lblSidebar) lblSidebar.innerText = activeYear;

      document.querySelectorAll('.lblTahunSpan').forEach(el => el.innerText = activeYear);
    }

    async function onChangeTahunAktif() {
      const sel=document.getElementById('selTahunAktif');
      const proposed=sel.value,previous=MANUAL73_LOADED_YEAR||MANUAL_V3_CLEAN_YEAR;
      const oldJk=ALL_JAWATANKUASA.find(j=>j.Nama_Jawatankuasa===activeSubJkName),oldId=oldJk?.ID_Tugasan;
      const wasSub=!document.getElementById('viewSubJkDetail')?.classList.contains('hidden'),wasInduk=!document.getElementById('viewIndukOverview')?.classList.contains('hidden');
      if(MANUAL_V3_DIRTY){
        const ans=await Swal.fire({title:'Ada perubahan belum disimpan',text:'Tukar tahun akan membuang pengisian yang belum disimpan. Teruskan?',icon:'warning',showCancelButton:true,confirmButtonText:'Tukar tahun',cancelButtonText:'Batal'});
        if(!ans.isConfirmed){sel.value=MANUAL_V3_CLEAN_YEAR;return;}
      }
      closeModalJawatankuasa();
      sel.disabled=true;
      try{
        updateYearLabelsUI();
        if(!await fetchMasterStafData()){sel.value=previous;updateYearLabelsUI();return;}
        MANUAL_V3_CLEAN_YEAR=proposed;
        V4_ORDER_CATEGORY=''; V4_ORDER_DRAFT=[];
        if(wasSub||wasInduk){
          const next=ALL_JAWATANKUASA.find(j=>String(j.ID_Tugasan)===String(oldId));
          if(wasSub&&next){renderSidebarMenu('category',next.Kategori_Pengurusan);openSubJkDetail(next.Kategori_Pengurusan,next.Nama_Jawatankuasa);}
          else{renderSidebarMenu('category',activeCategoryInduk);openIndukOverview(activeCategoryInduk);}
        }else if(!document.getElementById('viewV4Order')?.classList.contains('hidden'))v4DrawOrder();
        else if(!document.getElementById('viewStatistikJawatan')?.classList.contains('hidden'))v737OpenStats();
        else if(!document.getElementById('viewMeritPelantikan')?.classList.contains('hidden'))v6OpenMerit();
      }finally{sel.disabled=false;}

    }

    function getNextStafID() {
      let maxNum = 0;
      ALL_STAF.forEach(s => {
        if (s.ID_Staf) {
          const match = s.ID_Staf.match(/^SKSM(\d+)$/i);
          if (match) {
            const num = parseInt(match[1], 10);
            if (num > maxNum) maxNum = num;
          }
        }
      });
      return 'SKSM' + String(maxNum + 1).padStart(3, '0');
    }

    function getNextJkID() {
      let maxNum = 0;
      ALL_JAWATANKUASA.forEach(j => {
        const id = j.ID_Tugasan || j.id_tugasan || j.ID_Jawatankuasa || '';
        const match = id.match(/^TGS(\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      return 'TGS'+window.crypto.randomUUID().replace(/-/g,'').slice(0,12).toUpperCase();
    }

    function getHierarchyRank(kategori) {
      const kat = (kategori || '').trim();
      if (kat === 'Guru Besar') return 1;
      if (kat === 'GPK Pentadbiran') return 2;
      if (kat === 'GPK Hal Ehwal Murid') return 3;
      if (kat === 'GPK Ko Kurikulum') return 4;
      if (kat === 'Guru Akademik') return 5;
      if (kat === 'Guru Praktikal') return 6;
      if (kat === 'AKP') return 7;
      return 8;
    }

    function sortStafList(stafArray) {
      return [...stafArray].sort((a, b) => {
        const rankA = getHierarchyRank(a.Kategori_Staf);
        const rankB = getHierarchyRank(b.Kategori_Staf);
        if (rankA !== rankB) return rankA - rankB;
        const namaA = (a.Nama_Penuh || '').toLowerCase();
        const namaB = (b.Nama_Penuh || '').toLowerCase();
        return namaA.localeCompare(namaB, 'ms');
      });
    }

    window.addEventListener('DOMContentLoaded', async () => {
      // Splash sudah kelihatan sejak awal; setiap semakan kekal di belakangnya.
      try { await fiManualEnsureAccess(); } catch (error) { fiManualDeny(error); return; }
      populateDropdownTahunAuto();
      renderSidebarMenu('main');
      fetchMasterStafData();
    });

    function showLoader(txt = "Memuatkan...") {
      document.getElementById('loader-text').innerText = txt;
      document.getElementById('global-loader').classList.remove('hidden');
    }

    function hideLoader() {
      document.getElementById('global-loader').classList.add('hidden');
    }

    async function postToBackend(payload) {
      const actions=['getManualV2Data','saveMasterJawatankuasaV2','deleteMasterJawatankuasaV2','saveManualV4Section','saveManualV4JkOrder','saveManualV5SectionOrder'];
      if(actions.includes(payload.action)){
        const session=manualV3Year();
        if(payload.action!=='getManualV2Data'&&MANUAL73_LOADED_YEAR!==session)throw Error('Sesi belum dimuatkan. Muat semula dahulu.');
        payload={...payload,data:{...(payload.data||{}),target_year:session}};
      }
      if(payload.action==='savePerananStafV2'&&String(payload.target_year)!==MANUAL73_LOADED_YEAR)throw Error('Sesi simpan tidak sepadan dengan sesi yang dimuatkan.');
      return fiManualRequest(payload);
    }

    // Papar punca sebenar (backend/auth/timeout), bukannya semua dilabel 'sambungan'.
    function manualV3ShowSaveError(err) {
      const reason=String(err?.message||err||'Ralat tidak diketahui.').slice(0,500);
      console.error('[e-Manual Pengurusan] Simpan gagal:',reason);
      return Swal.fire({title:'Gagal Menyimpan Data',text:reason,icon:'error',
        footer:'Jika masalah berulang, semak Apps Script → Executions pada masa simpanan.'});
    }

    // ======================== V3: PUSAT SEMAKAN INTELLIGENT ========================
    const MANUAL_V3_SCOPE_MAP={
      kelas:['Pengurusan Kelas','Pengurusan Aliran'],
      bilik:['Pengurusan Bilik Khas'],
      bertugas:['Kumpulan Bertugas Mingguan'],
      rph:['Penghantaran e-RPH'],
      pencerapan:['Pencerapan PdP'],
      semakan:['Semakan Buku Tulis']
    };
    const MANUAL_V3_ALL_SCHOOL_SCOPES=Object.values(MANUAL_V3_SCOPE_MAP).flat();
    function manualV3Escape(v){return String(v===undefined||v===null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    function manualV3LocalToday_(){
      const d=new Date(),p=n=>String(n).padStart(2,'0');
      return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
    }
    function manualV3Year(){return document.getElementById('selTahunAktif')?.value || manualCurrentYearMY();}
    function manualV3ScopeIds(scopes){return ALL_PERANAN.filter(p=>String(p.Tahun||'')===manualV3Year() && String(p.Status||'Aktif').toLowerCase()==='aktif' && scopes.includes(String(p.Nama_Jawatankuasa||''))).map(p=>String(p.ID_Peranan||'')).sort();}
    // Sama dengan tandatangan backend V7.2A; banding versi sebelum pindaan in-place.
    function manual72aDate(v){
      if(!v)return '';
      const t=String(v).trim();if(/^\d{4}-\d{2}-\d{2}$/.test(t))return t;
      const d=new Date(t);return isNaN(d)?'':new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
    }
    function manual72aRevision(r){
      if(typeof r.Revisi_Pelantikan==='string')return r.Revisi_Pelantikan;
      const str=v=>String(v??'').trim();
      return JSON.stringify(['ID_Peranan','ID_Staf','Kategori_Pengurusan','JK_Induk','Nama_Jawatankuasa','Peranan','Skop_Tugas_Kelas','Tahun','Status'].map(k=>str(r[k]))
        .concat([manual72aDate(r.Tarikh_Mula),manual72aDate(r.Tarikh_Tamat),str(r.Timestamp_Kemaskini)]));
    }
    function manual72aScope(r){
      return JSON.stringify(['ID_Staf','Kategori_Pengurusan','JK_Induk','Nama_Jawatankuasa','Tahun'].map(k=>String(r[k]??'').trim()));
    }
    function manualV3CurrentRoles(){return ALL_PERANAN.filter(p=>String(p.Tahun||'')===manualV3Year()&&String(p.Status||'Aktif').toLowerCase()==='aktif');}
    function manualV3ActiveStaff(){return ALL_STAF.filter(s=>String(s.Status||'').toLowerCase()==='aktif');}
    // Display-only formatting. IDs, source labels and stored matching keys remain untouched.
    function mpTitle(v){
      const acr=new Set('AJK JK PIBG HEM SPBT RMT PSS PBD PAK21 STEM ICT TMK PAJSK GB GPK AKP PdPc PdP SK SKSM KPM JPN PPD RPH RPT DSKP NILAM SSDM UPSR UASA PK KP SU SJK SJKC SJKT PPKI PPM LINUS MBMMBI HIP TS25 PLC PLCs PLC STEM PPDa PPDa PBS PBSM KRS TKRS PBSM 3K 3M'.toUpperCase().split(' '));
      const special={'PDPC':'PdPc','PDP':'PdP','PPDA':'PPDa','E-RPH':'e-RPH','E-OPERASI':'e-Operasi','E-FAIL':'e-Fail'};
      return String(v??'').replace(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu,w=>{const u=w.toUpperCase();return special[u]|| ((acr.has(u)||/^AJK\d+$/.test(u))?u:w.toLocaleLowerCase('ms').replace(/(^|-)\p{L}/gu,x=>x.toLocaleUpperCase('ms')));});
    }
    function mpName(v){return String(v??'').toLocaleUpperCase('ms');}
    function mpAjk(v){return /^(?:ajk(?:\d+)?|ahli jawatankuasa)(?:\s|$)/i.test(String(v||'').trim());}
    function mpDutyLabel(role,jk){
      const a=mpTitle(role).trim().split(/\s+/),b=mpTitle(jk).trim().split(/\s+/);let overlap=0;
      for(let n=Math.min(a.length,b.length);n>0;n--)if(a.slice(-n).join(' ').toLowerCase()===b.slice(0,n).join(' ').toLowerCase()){overlap=n;break;}
      return [...a,...b.slice(overlap)].join(' ');
    }
    function mpOfficialGroupLabel(row,report){
      const name=manualV3StaffName(row.ID_Staf);
      if(!/^GRP\d{3,}$/.test(String(row.ID_Staf))||!mpAjk(row.Peranan))return name;
      const item=report?.effectiveGroupMembers?.[String(row.ID_Peranan)];
      if(!item||item.id!==String(row.ID_Staf)||!item.complete)return name+' · Keahlian JK Belum Disahkan';
      return name+' · '+item.members.length+' AJK ('+(item.raw-item.members.length)+' Dikecualikan)'+(item.members.length?' — '+item.members.map(manualV3StaffName).join(', '):'');
    }
    function manualV3StaffName(id){ const g=ALL_STAF.find(s=>s.ID_Staf===id);const group=ALL_DYNAMIC_GROUPS.find(x=>x.ID_Kumpulan===id)||SPECIAL_GROUPS.find(s=>s.ID_Staf===id);return g?mpName(g.Nama_Penuh):group?mpTitle(group.Nama_Kumpulan||group.Nama_Penuh):id; }
    // BB-0048: report names from Master_Staf, not full personal names.
    function manual7310AuditName_(id){
      const key=String(id??'').trim();
      const st=ALL_STAF.find(x=>String(x.ID_Staf).trim()===key);
      if(st)return manual7310ReportAlias_(st);
      const group=ALL_DYNAMIC_GROUPS.find(x=>String(x.ID_Kumpulan)===key)||SPECIAL_GROUPS.find(x=>String(x.ID_Staf)===key);
      return group?mpTitle(group.Nama_Kumpulan||group.Nama_Penuh||key):key||'—';
    }
    function manualV3Audit(roles=manualV3CurrentRoles()){
      const issues=[]; const byStaf=new Map(ALL_STAF.map(s=>[s.ID_Staf,s]));
      const live=new Set(manualV3ActiveStaff().map(s=>s.ID_Staf));
      const byClass=new Map(), classForTeacher=new Map(), byGroup=new Map(), duplicate=new Set();
      const classes=ALL_LOKASI.filter(l=>String(l.Kategori||'').toLowerCase()==='kelas');
      const reviewers=new Map(); const observers=new Map();
      for(const p of roles){
        const id=String(p.ID_Staf||p.id_staf||'');
        const jk=String(p.Nama_Jawatankuasa||p.nama_jawatankuasa||'');
        const role=String(p.Peranan||p.peranan||'');
        const skop=String(p.Skop_Tugas_Kelas||p.skop_tugas_kelas||'');
        if(!byStaf.has(id)&&!ALL_DYNAMIC_GROUPS.some(g=>g.ID_Kumpulan===id))issues.push({level:'error',topic:'Rujukan staf',message:`ID ${id} tidak ditemui dalam Master_Staf (${jk}).`});
        else if(byStaf.has(id)&&!live.has(id))issues.push({level:'error',topic:'Staf tidak aktif',message:`${manual7310AuditName_(id)} masih memegang tugas ${role} — ${jk}.`});
        const key=[id,jk,role,skop].join('|').toLowerCase();
        if(duplicate.has(key))issues.push({level:'warning',topic:'Rekod berganda',message:`${manual7310AuditName_(id)} mempunyai rekod berulang dalam ${jk} / ${role}.`});
        duplicate.add(key);
        if(jk==='Pengurusan Kelas'&&role==='Guru Kelas'){
          if(!byClass.has(skop))byClass.set(skop,[]);
          byClass.get(skop).push(id);
          if(!classForTeacher.has(id))classForTeacher.set(id,[]);
          classForTeacher.get(id).push(skop);
        }
        if(jk==='Kumpulan Bertugas Mingguan'){
          if(!byGroup.has(id))byGroup.set(id,new Set());byGroup.get(id).add(skop);
        }
        if(jk==='Penghantaran e-RPH')reviewers.set(id,skop);
        if(jk==='Pencerapan PdP'){
          if(!observers.has(id))observers.set(id,{});
          observers.get(id)[role]=skop;
        }
      }
      for(const l of classes){
        const name=String(l.Nama_Lokasi||''); const assigned=byClass.get(name)||[];
        if(!assigned.length)issues.push({level:'warning',topic:'Guru kelas belum diisi',message:`Kelas ${name} belum mempunyai Guru Kelas.`});
        else if(assigned.length>1)issues.push({level:'error',topic:'Guru kelas bertindih',message:`Kelas ${name} mempunyai ${assigned.length} rekod Guru Kelas.`});
      }
      for(const [id,arr] of classForTeacher)if(arr.length>1)issues.push({level:'warning',topic:'Beban guru kelas',message:`${manual7310AuditName_(id)} ditugaskan sebagai Guru Kelas bagi ${arr.join(', ')}.`});
      for(const [id,groups] of byGroup)if(groups.size>1)issues.push({level:'error',topic:'Kumpulan bertugas bertindih',message:`${manual7310AuditName_(id)} berada dalam ${[...groups].join(', ')}.`});
      const checkGuru=manualV3ActiveStaff().filter(s=>!['AKP','Guru Praktikal','Guru Besar'].includes(String(s.Kategori_Staf||'')));
      for(const g of checkGuru){
        if(!reviewers.get(g.ID_Staf))issues.push({level:'warning',topic:'Penyemak RPH belum diisi',message:`${manual7310ReportAlias_(g)} belum ditetapkan pegawai penyemak e-RPH.`});
        if(reviewers.get(g.ID_Staf)===g.ID_Staf)issues.push({level:'error',topic:'Semak diri sendiri',message:`${manual7310ReportAlias_(g)} ditetapkan menyemak e-RPH sendiri.`});
      }
      for(const [id,p] of observers)if(p['Pencerapan 1']&&p['Pencerapan 1']===p['Pencerapan 2'])
        issues.push({level:'warning',topic:'Pencerap sama',message:`${manual7310AuditName_(id)} mempunyai pencerap PdP 1 dan 2 yang sama.`});
      return {issues,activeStaff:manualV3ActiveStaff().length,assignedClasses:classes.filter(c=>(byClass.get(c.Nama_Lokasi)||[]).length>0).length,totalClasses:classes.length,roles:roles.length,reviewers:reviewers.size};
    }
    function manualV3KpiCard(label,value,detail,icon,color='rose'){
      const iconColors={rose:'text-rose-600 bg-rose-50',emerald:'text-emerald-700 bg-emerald-50',amber:'text-amber-600 bg-amber-50',blue:'text-blue-700 bg-blue-50'};
      return `<div class="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex gap-3 items-center"><div class="rounded-xl p-2 ${iconColors[color]||iconColors.rose}"><i class="fa-solid ${icon} text-lg"></i></div><div><p class="text-[10px] font-semibold text-slate-500 uppercase">${manualV3Escape(label)}</p><p class="text-xl font-extrabold text-slate-900">${manualV3Escape(value)}</p><p class="text-[10px] text-slate-500">${manualV3Escape(detail)}</p></div></div>`;
    }
    function refreshManualV3CommandCenter(){
      const a=manualV3Audit();
      const cards=[manualV3KpiCard('Staf aktif',a.activeStaff,'Master_Staf','fa-users','blue'),
        manualV3KpiCard('Rekod tugasan',a.roles,`Sesi ${manualV3Year()}`,'fa-list-check','emerald'),
        manualV3KpiCard('Guru kelas',`${a.assignedClasses}/${a.totalClasses}`,'Kelas berpenyelaras','fa-chalkboard','amber'),
        manualV3KpiCard('Perkara perlu semak',a.issues.length,'Amaran & ralat','fa-triangle-exclamation','rose')].join('');
      for(const id of ['dashboardSmartMetrics','auditKpiCards']){
        const el=document.getElementById(id);if(el)el.innerHTML=cards;
      }
      return a;
    }
    function renderAuditPerananV3(){
      const a=refreshManualV3CommandCenter();
      const issueBox=document.getElementById('auditIssues');
      if(issueBox)issueBox.innerHTML=a.issues.length?a.issues.map(v=>`<div class="flex gap-3 p-3 border rounded-xl ${v.level==='error'?'bg-rose-50 border-rose-200':'bg-amber-50 border-amber-200'}"><i class="fa-solid ${v.level==='error'?'fa-circle-exclamation text-rose-600':'fa-triangle-exclamation text-amber-600'} mt-0.5"></i><div><p class="font-bold">${manualV3Escape(v.topic)}</p><p class="text-slate-600 mt-0.5">${manualV3Escape(v.message)}</p></div></div>`).join(''):'<div class="text-emerald-700 bg-emerald-50 p-4 rounded-xl font-bold">Tiada isu dalam semakan asas untuk tahun ini.</div>';
      const search=String(document.getElementById('auditSearchInput')?.value||'').trim().toLowerCase();
      const cat=String(document.getElementById('auditCategoryFilter')?.value||'');
      const rows=manualV3CurrentRoles().filter(p=>(!cat||p.Kategori_Pengurusan===cat) &&
        [manual7310AuditName_(p.ID_Staf),p.ID_Staf,p.Nama_Jawatankuasa,p.Peranan,p.Skop_Tugas_Kelas].some(x=>String(x||'').toLowerCase().includes(search)));
      const tbody=document.getElementById('auditPerananRows');
      if(tbody)tbody.innerHTML=rows.length?rows.map(p=>`<tr class="border-b border-slate-100 hover:bg-slate-50"><td class="p-3 font-semibold">${manualV3Escape(manual7310AuditName_(p.ID_Staf))}<br><small class="text-slate-500">${manualV3Escape(p.ID_Staf)}</small></td><td class="p-3">${manualV3Escape(mpTitle(p.Nama_Jawatankuasa))}</td><td class="p-3">${manualV3Escape(mpTitle(p.Peranan))}</td><td class="p-3">${manualV3Escape(p.Skop_Tugas_Kelas)}</td><td class="p-3">${manualV3Escape(p.Status)}</td></tr>`).join(''):'<tr><td colspan="5" class="p-5 text-center text-slate-400">Tiada padanan.</td></tr>';
      const cnt=document.getElementById('auditResultCount');if(cnt)cnt.innerText=`${rows.length} rekod dipaparkan daripada ${a.roles} tugasan aktif sesi ${manualV3Year()}.`;
      mpRenderAuditWorkload();
    }
    function mpRenderAuditWorkload(report){
      const work=document.getElementById('auditWorkloadRows');if(!work)return;
      const r=report||v8Stats();
      if(!r||r.roleExclusionSchema!==1||!r.lengkap){work.innerHTML='<tr><td colspan="3" class="p-4 text-center text-slate-400">Statistik rasmi belum lengkap. Muat semula Data.</td></tr>';return;}
      const rows=[...r.ranking,...(r.akpRanking||[])].filter(g=>g.jumlah>0).sort((a,b)=>b.jumlah-a.jumlah).slice(0,15);
      work.innerHTML=rows.length?rows.map(g=>`<tr class="border-b border-slate-100"><td class="p-3 font-semibold">${manualV3Escape(mpName(g.Nama_Penuh||g.Nama_Samaran))}<br><small class="text-slate-500">${manualV3Escape(g.ID_Staf)}</small></td><td class="p-3 font-bold">${g.jumlah}</td><td class="p-3 text-slate-600">${manualV3Escape([...new Set(g.peranan.map(d=>mpTitle(d.jawatankuasa)))].join(', '))}</td></tr>`).join(''):'<tr><td colspan="3" class="p-4 text-center text-slate-400">Tiada tugasan diisi lagi.</td></tr>';
    }
    function exportPerananCsvV3(){
      const all=manualV3CurrentRoles();
      const headers=['ID_Staf','Nama_Samaran','Nama_Jawatankuasa','Peranan','Skop_Tugas_Kelas','Tahun','Status'];
      const protect=v=>{let s=String(v===undefined||v===null?'':v);if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
      const csv='\uFEFF'+[headers.join(','),...all.map(p=>[p.ID_Staf,manual7310AuditName_(p.ID_Staf),p.Nama_Jawatankuasa,p.Peranan,p.Skop_Tugas_Kelas,p.Tahun,p.Status].map(protect).join(','))].join('\r\n');
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download=`SeMAKMUR_Peranan_${manualV3Year()}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
    async function loadManualV3History(){
      const box=document.getElementById('auditHistoryList');if(box)box.innerText='Membaca sejarah simpanan…';
      try{
        const res=await postToBackend({action:'getManualV3History',data:{tahun:manualV3Year()}});
        if(!res?.success)throw new Error(res?.error||'Gagal membaca sejarah.');
        if(box)box.innerHTML=res.data.length?res.data.map(v=>`<div class="border-b p-2 flex justify-between gap-3"><span><strong>${manualV3Escape(v.tarikh)}</strong><br>${manualV3Escape(v.skop)}</span><span class="text-slate-400">${manualV3Escape(v.tahun)}</span></div>`).join(''):'Tiada sejarah untuk tahun ini.';
      }catch(err){if(box)box.innerText='Tidak dapat membaca sejarah. Pastikan case getManualV3History telah ditambah dalam Code.gs. '+err.message;}
    }
    // Semakan dan kebenaran sebelum menulis semula satu skop tertentu.
    async function manualV3ConfirmSave(scopes, items, context){
      const year=manualV3Year();
      const kept=manualV3CurrentRoles().filter(p=>!scopes.includes(String(p.Nama_Jawatankuasa||'')));
      const fresh=items.map(p=>({ID_Staf:p.id_staf, Nama_Jawatankuasa:p.nama_jawatankuasa,Peranan:p.peranan,Skop_Tugas_Kelas:p.skop_tugas_kelas,Tahun:year,Status:'Aktif'}));
      const audit=manualV3Audit(kept.concat(fresh));
      const scopedOld=manualV3CurrentRoles().filter(p=>scopes.includes(String(p.Nama_Jawatankuasa||'')));
      const before=scopedOld.length;
      MANUAL72A_EXPECTED_REVISIONS=scopedOld.map(manual72aRevision).sort();
      const proposed=items.map(p=>({ID_Staf:p.id_staf,Kategori_Pengurusan:p.kategori_pengurusan||'Pentadbiran',JK_Induk:p.jk_induk,Nama_Jawatankuasa:p.nama_jawatankuasa,Peranan:p.peranan,Skop_Tugas_Kelas:p.skop_tugas_kelas,Tahun:year}));
      const sameScope=before>0&&JSON.stringify(scopedOld.map(manual72aScope).sort())===JSON.stringify(proposed.map(manual72aScope).sort());
      const starts=[...new Set(scopedOld.map(r=>r.Tarikh_Mula_Normal||manual72aDate(r.Tarikh_Mula)))];
      const changed=JSON.stringify(scopedOld.map(r=>JSON.stringify([manual72aScope(r),String(r.Peranan||'').trim(),String(r.Skop_Tugas_Kelas||'').trim()])).sort())!==JSON.stringify(proposed.map(r=>JSON.stringify([manual72aScope(r),String(r.Peranan||'').trim(),String(r.Skop_Tugas_Kelas||'').trim()])).sort());
      // BB-0042: before the original start date, a replacement holder of the same planned slot is not a term of service.
      const slot=r=>JSON.stringify(['Kategori_Pengurusan','JK_Induk','Nama_Jawatankuasa','Peranan','Skop_Tugas_Kelas','Tahun'].map(k=>String(r[k]??'').trim()));
      const key=r=>JSON.stringify([String(r.ID_Staf??'').trim(),slot(r)]);
      const removed=scopedOld.filter(r=>!proposed.some(p=>key(p)===key(r)));
      const added=proposed.filter(r=>!scopedOld.some(p=>key(p)===key(r)));
      const today=manualV3LocalToday_();
      const plannedStarts=[...new Set(removed.map(r=>r.Tarikh_Mula_Normal||manual72aDate(r.Tarikh_Mula)))];
      // BB-0044: pure removal is also safe on the original future start date.
      const futureMatches=[];
      if(removed.length&&plannedStarts.length===1&&plannedStarts[0]>today&&removed.every(r=>!r.Tarikh_Tamat)){
        for(const r of removed){
          const matches=added.filter(p=>slot(p)===slot(r)&&p.ID_Staf!==r.ID_Staf);
          if(matches.length===1&&removed.filter(x=>slot(x)===slot(matches[0])&&x.ID_Staf!==matches[0].ID_Staf).length===1)
            futureMatches.push({old:r,rec:matches[0]});
        }
      }
      const unmatchedAdd=added.filter(r=>!futureMatches.some(x=>x.rec===r));
      const unmatchedRemoved=removed.filter(r=>!futureMatches.some(x=>x.old===r));
      const plannedDate=removed.length&&plannedStarts.length===1&&plannedStarts[0]>today&&removed.every(r=>!r.Tarikh_Tamat)
        &&unmatchedRemoved.every(r=>!unmatchedAdd.some(p=>p.Nama_Jawatankuasa===r.Nama_Jawatankuasa&&String(p.Tahun)===String(r.Tahun)))?plannedStarts[0]:'';
      const plannedRemoval=plannedDate&&unmatchedRemoved.length>0;
      const suggestCorrection=!plannedDate&&sameScope&&changed&&starts.length===1&&!!starts[0];
      const initialDate=suggestCorrection?starts[0]:(plannedDate||(Number(year)>Number(today.slice(0,4))?year+'-01-01':today));
      const issues=audit.issues.filter(x=>x.level==='error');
      const plannedNote=plannedRemoval?'<p class="text-emerald-700 font-bold mt-2">Pelantikan belum bermula. '+unmatchedRemoved.length+' pelantikan akan dibatalkan pada tarikh asal '+manualV3Escape(plannedDate)+'. Rekod asal disimpan sebagai Tidak Aktif tanpa tarikh tamat. '+(futureMatches.length?'Pertukaran guru yang sepadan juga akan disimpan.':'')+'</p>':plannedDate?'<p class="text-emerald-700 font-bold mt-2">Pelantikan belum bermula. Pertukaran guru boleh berkuat kuasa pada tarikh asal '+manualV3Escape(plannedDate)+'. Guru lama direkod dalam sejarah.</p>':'';
      const warning=(items.length===0)?'<p class="text-rose-600 font-extrabold mt-3">Semua rekod dalam skop ini akan dikosongkan.</p>':'';
      const response=await Swal.fire({icon:items.length?'question':'warning',title:'Semak Sebelum Simpan',
        html:`<div class="text-left text-xs space-y-1"><p><strong>Bahagian:</strong> ${manualV3Escape(context)}</p><p><strong>Tahun:</strong> ${manualV3Escape(year)}</p><p><strong>Rekod lama dalam skop:</strong> ${before}</p><p><strong>Rekod baharu:</strong> ${items.length}</p><p><strong>Isu keseluruhan yang perlu semak:</strong> ${audit.issues.length} (${issues.length} kritikal)</p>${warning}${plannedNote}<div class="mt-3 border-t pt-3 space-y-2"><label class="block font-bold">Jenis simpanan</label><select id="v72aSaveMode" class="w-full p-2 border rounded-lg"><option value="PENGAGIHAN" ${suggestCorrection?'':'selected'}>Kemaskini Pengagihan</option><option value="PINDAAN_MAKLUMAT" ${suggestCorrection?'selected':''} ${before&&items.length?'':'disabled'}>Pindaan Maklumat / Ejaan</option></select><label class="block font-bold">Tarikh kuat kuasa</label><input id="v4Effective" type="date" value="${initialDate}" class="w-full p-2 border rounded-lg" required/><label class="block font-bold">Sebab perubahan</label><input id="v4Reason" type="text" value="${suggestCorrection?'Pembetulan maklumat / ejaan':'Kemaskini pengagihan'}" class="w-full p-2 border rounded-lg" maxlength="180" /></div><p class="text-slate-500 mt-3">Pindaan maklumat: gunakan tarikh mula asal. Staf, JK dan ID pelantikan kekal; pembetulan direkod dalam sejarah. Pertukaran guru: pilih Kemaskini Pengagihan. Jika tarikh mula asal masih belum tiba, guru bagi jawatan dan portfolio yang sama boleh ditukar pada tarikh asal (satu padanan unik). Untuk buang AJK yang belum mula, pilih Kemaskini Pengagihan pada tarikh mula asal; rekod dibatalkan, bukan dipadam kekal. Jika pelantikan sudah bermula, pilih tarikh selepas tarikh mula asal.</p></div>`,
        showCancelButton:true,confirmButtonText:items.length?'Sahkan & Simpan':'Ya, Kosongkan Skop',cancelButtonText:'Semak Semula',confirmButtonColor:items.length?'#047857':'#be123c',
        preConfirm:()=>{
          const date=document.getElementById('v4Effective')?.value||'';
          const reason=document.getElementById('v4Reason')?.value.trim()||'Kemaskini pengagihan';
          if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){Swal.showValidationMessage('Sila isi tarikh kuat kuasa.');return false;}
          const mode=document.getElementById('v72aSaveMode')?.value||'PENGAGIHAN';
          return {effective_date:date,change_reason:reason,save_mode:mode};
        }});
      if(response.isConfirmed){
        MANUAL_V4_EFFECTIVE_DATE=response.value?.effective_date||'';
        MANUAL_V4_REASON=response.value?.change_reason||'Kemaskini pengagihan';
        MANUAL72A_SAVE_MODE=response.value?.save_mode||'PENGAGIHAN';
        if(!/^\d{4}-\d{2}-\d{2}$/.test(MANUAL_V4_EFFECTIVE_DATE)){
          await Swal.fire('Tarikh diperlukan','Sila nyatakan tarikh kuat kuasa yang sah.','warning');return false;
        }
      }
      return response.isConfirmed;
    }

    function checkVacanciesReport() {
      const box=document.getElementById('boxVacancyAlerts');
      const badge=document.getElementById('badgeCountVacancies');
      if(!box||!badge)return;
      const year=document.getElementById('selTahunAktif')?.value || String(new Date().getFullYear());
      const today=v5Today();
      const date=String(year)===today.slice(0,4)?today:(String(year)<today.slice(0,4)?year+'-12-31':year+'-01-01');
      const byId=new Map(ALL_STAF.map(s=>[String(s.ID_Staf),s]));
      const k=r=>[r.Nama_Jawatankuasa,r.Peranan,r.Skop_Tugas_Kelas].map(v=>String(v||'').trim().toLowerCase()).join('|');
      const roles=ALL_PERANAN.filter(r=>String(r.Tahun||'')===String(year));
      const active=roles.filter(r=>{
        const st=byId.get(String(r.ID_Staf||''));
        if(String(r.Status||'Aktif').toLowerCase()!=='aktif')return false;
        const start=String(r.Tarikh_Mula||'').slice(0,10),end=String(r.Tarikh_Tamat||'').slice(0,10);
        const endStaff=String(st?.Tarikh_Keluar||'').slice(0,10);
        return (!start||start<=date)&&(!end||date<=end)&&(!endStaff||date<=endStaff)&&String(st?.Status||'Aktif').toLowerCase()==='aktif';
      });
      const vacancies=[];const seen=new Set();
      roles.forEach(r=>{
        // A cancelled planned appointment has never created an occupied post.
        if(String(r.Status||'').toLowerCase()==='tidak aktif'&&!r.Tarikh_Tamat&&String(r.Sebab_Perubahan||'').startsWith('Pembatalan sebelum kuat kuasa: '))return;
        const st=byId.get(String(r.ID_Staf||''));
        const end=String(r.Tarikh_Tamat||'').slice(0,10),endStaff=String(st?.Tarikh_Keluar||'').slice(0,10);
        const retired=String(r.Status||'Aktif').toLowerCase()!=='aktif'||String(st?.Status||'Aktif').toLowerCase()!=='aktif';
        if(!retired||(!end&&!endStaff))return; // legacy tidak lengkap: jangan buat dakwaan kosong palsu
        if(end&&end>=date)return;
        if(!end&&endStaff&&endStaff>=date)return;
        if(active.some(x=>k(x)===k(r)))return; // sudah ada penyandang aktif bagi jawatan/skop
        const key=k(r);
        if(seen.has(key))return;seen.add(key);
        vacancies.push({unit:r.Nama_Jawatankuasa||'—',peranan:r.Peranan||'—',skop:r.Skop_Tugas_Kelas||'',bekas:manual7310ReportAlias_(st||{ID_Staf:r.ID_Staf}),ajk:/^AJK/i.test(r.Peranan||'')});
      });
      badge.innerText=vacancies.length+' Kekosongan';
      if(!vacancies.length){
        box.innerHTML='<div class="p-3 bg-emerald-50 text-emerald-700 font-bold rounded-xl border border-emerald-200 flex items-center gap-2"><i class="fa-solid fa-circle-check text-emerald-600"></i><span>Tiada kekosongan dikenal pasti daripada rekod pelantikan yang telah tamat. Jawatan yang belum pernah diwujudkan tidak termasuk semakan ini.</span></div>';
        return;
      }
      box.innerHTML=vacancies.map(v=>'<div class="flex items-center justify-between gap-3 p-3 bg-rose-50 rounded-xl border border-rose-200"><div class="space-y-0.5"><p class="font-extrabold text-slate-800">'+manualV3Escape(v.unit)+' · <span class="text-rose-600">'+manualV3Escape(v.peranan)+'</span></p><p class="text-[10px] text-slate-600">'+manualV3Escape(v.skop)+' · Penyandang terdahulu: '+manualV3Escape(v.bekas)+'</p>'+(v.ajk?'<p class="text-[10px] text-amber-700">Semak bilangan ahli AJK; sistem belum mempunyai ID kerusi khusus bagi setiap ahli.</p>':'')+'</div><span class="px-2.5 py-1 text-[10px] bg-rose-600 text-white font-extrabold rounded-lg">Perlu Diisi</span></div>').join('');
    }

    function renderSidebarMenu(mode, katName = '') {
      const container = document.getElementById('sidebarMenuContainer');
      if (!container) return;

      if (mode === 'main') {
        container.innerHTML = `
          <button onclick="showView('viewDashboard', event)" id="sideDashboard" class="nav-btn active w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition">
            <i class="fa-solid fa-chart-pie w-4 text-center"></i>
            <span>Dashboard Utama</span>
          </button>

          <button onclick="showView('viewAuditPeranan', event)" id="sideAuditPeranan" class="nav-btn w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-shield-halved w-4 text-center text-emerald-400"></i><span>Pusat Semakan & Analitik</span>
          </button>
          <button onclick="v737OpenStats(event)" id="sideStatistikJawatan" class="nav-btn w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-chart-column w-4 text-center text-cyan-400"></i><span>Statistik Agihan Jawatan</span>
          </button>
          <button onclick="v6OpenMerit()" id="sideMeritPelantikan" class="nav-btn w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-scale-balanced w-4 text-center text-amber-400"></i><span>Mata Merit Pelantikan</span>
          </button>
          <button type="button" onclick="v6GuardOpen()" id="sideV6DataGuard" class="nav-btn w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-shield-heart w-4 text-center text-emerald-400"></i><span>Kesihatan Data & Mod Ujian</span>
          </button>
          <div class="pt-3 pb-1 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Data Induk</div>
          
          <button onclick="showView('viewProfilStaf', event)" id="sideProfilStaf" class="nav-btn w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-id-card-clip w-4 text-center text-rose-400"></i>
            <span>Profil Guru & AKP</span>
          </button>

          <button onclick="showView('viewPengurusanJawatankuasa', event)" id="sidePengurusanJawatankuasa" class="nav-btn w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-list-check w-4 text-center text-cyan-400"></i>
            <span>Pengurusan Master Jawatankuasa</span>
          </button>

          <button onclick="showView('viewDynamicGroups',event)" id="sideDynamicGroups" class="nav-btn w-full text-left flex gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800"><i class="fa-solid fa-users-gear w-4 text-center text-emerald-400"></i><span>Tetapan Kumpulan Dinamik</span></button>
          <button onclick="v4OpenCatalog('lokasi')" class="nav-btn w-full text-left flex gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800"><i class="fa-solid fa-sliders w-4 text-center text-cyan-400"></i><span>Tetapan Data Induk</span></button>
          <button onclick="v4OpenOrder()" class="nav-btn w-full text-left flex gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800"><i class="fa-solid fa-arrow-down-wide-short w-4 text-center text-amber-400"></i><span>Susunan JK & Seksyen</span></button>
          <div class="pt-3 pb-1 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pengurusan Operasi</div>

          <button onclick="showView('viewPengurusanSekolah', event)" id="sidePengurusanSekolah" class="nav-btn w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-briefcase w-4 text-center text-amber-400"></i>
            <span>Pengurusan Sekolah</span>
          </button>

          <button onclick="v4OpenCalendar()" class="nav-btn w-full text-left flex gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800"><i class="fa-solid fa-calendar-days w-4 text-center text-violet-400"></i><span>Takwim & Program</span></button>
          <button onclick="showView('viewV4Print')" class="nav-btn w-full text-left flex gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800"><i class="fa-solid fa-book-open w-4 text-center text-emerald-400"></i><span>Cetak Buku Manual</span></button>
          <button type="button" onclick="v82OpenTeacherPrint(event)" id="sideV82TeacherPrint" class="nav-btn w-full text-left flex gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800"><i class="fa-solid fa-user-tag w-4 text-center text-cyan-400"></i><span>Cetak Jawatan Guru</span></button>
          <button onclick="v65OpenBlankPrint()" class="nav-btn w-full text-left flex gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800"><i class="fa-solid fa-file-lines w-4 text-center text-amber-400"></i><span>Borang Agihan JK (Kosong)</span></button>
          <div class="pt-3 pb-1 px-3 text-[10px] font-bold text-rose-400 uppercase tracking-wider">Jawatankuasa Induk</div>

          <button onclick="openCategoryMenu('Pentadbiran')" class="nav-btn w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-sitemap w-4 text-center text-amber-400"></i>
            <span>JK Induk Pentadbiran</span>
          </button>

          <button onclick="openCategoryMenu('Kurikulum')" class="nav-btn w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-book-bookmark w-4 text-center text-emerald-400"></i>
            <span>JK Induk Kurikulum</span>
          </button>

          <button onclick="openCategoryMenu('Hal Ehwal Murid')" class="nav-btn w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-user-graduate w-4 text-center text-blue-400"></i>
            <span>JK Induk Hal Ehwal Murid</span>
          </button>

          <button onclick="openCategoryMenu('Kokurikulum')" class="nav-btn w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 transition">
            <i class="fa-solid fa-trophy w-4 text-center text-purple-400"></i>
            <span>JK Induk Kokurikulum</span>
          </button>
        `;
      } else if (mode === 'category') {
        activeCategoryInduk = katName;

        const subList = v4SortedJK(katName), counts = v7314SidebarCounts_();
        const groups = new Map();
        subList.forEach(item=>{
          const sec=String(item.Seksyen||katName).trim();
          if(!groups.has(sec))groups.set(sec,[]);
          groups.get(sec).push(item);
        });
        const sectionOrder=Array.from(groups.keys()).sort((a,b)=>v4SectionOrder(katName,a)-v4SectionOrder(katName,b)||a.localeCompare(b,'ms'));
        let subHtml='';
        sectionOrder.forEach(sec=>{
          subHtml+=`<div class="px-3 pt-3 pb-1 text-[10px] font-black uppercase text-rose-300 tracking-wide border-b border-white/10">${manualV3Escape(sec)}</div>`;
          groups.get(sec).forEach(item=>{
            const id=String(item.ID_Tugasan||item.id_tugasan||'');
            const count=counts===null?'—':counts.get(item.Nama_Jawatankuasa)||0;
            subHtml+=`<button data-jk-id="${manualV3Escape(id)}" onclick="v4OpenSubJkById(this.dataset.jkId)" class="sub-jk-btn w-full text-left px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 hover:text-white transition flex gap-2 items-start"><i class="fa-solid fa-angle-right mt-0.5 text-[10px] text-rose-400"></i><span class="min-w-0 flex-1 break-words">${manualV3Escape(item.Nama_Jawatankuasa||'')}</span><span data-jk-count class="shrink-0 min-w-[1.75rem] px-1.5 py-0.5 rounded-full bg-slate-700 text-cyan-100 text-center font-bold text-[10px] tabular-nums" title="Bilangan pengisian jawatan terkini (kumpulan = 1)" aria-label="${count} pengisian jawatan">${count}</span></button>`;
          });
        });

        container.innerHTML = `
          <button onclick="renderSidebarMenu('main'); showView('viewDashboard');" class="w-full text-left px-3 py-2 rounded-xl bg-slate-800 text-rose-400 font-extrabold flex items-center gap-2 mb-3 hover:bg-slate-700 transition">
            <i class="fa-solid fa-arrow-left"></i> Menu Utama
          </button>

          <div class="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Unit Pengurusan</div>

          <button onclick="openIndukOverview('${katName}')" class="nav-btn active w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold mb-2">
            <i class="fa-solid fa-sitemap w-4 text-center"></i>
            <span>JK Induk ${katName}</span>
          </button>

          <div class="pt-2 pb-1 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between gap-2"><span>Sub-Jawatankuasa</span><span class="normal-case tracking-normal text-slate-400">Jawatan</span></div>
          <div class="space-y-1 pl-1">
            ${subHtml || '<p class="text-[11px] text-slate-500 italic px-3 py-1">Tiada sub-jawatankuasa</p>'}
          </div>
        `;
      }
    }

    // BB-0052: count direct saved manual assignments, not expanded group members.
    function v7314SidebarCounts_(){
      if(MANUAL73_LOADED_YEAR!==manualV3Year())return null;
      const counts=new Map();
      for(const r of manualV3CurrentRoles()){
        const role=String(r.Peranan||'').trim(),id=String(r.ID_Staf||'').trim(),jk=r.Nama_Jawatankuasa;
        if(!jk||!role||!id||manual731AutoRole(role))continue;
        counts.set(jk,(counts.get(jk)||0)+1);
      }
      return counts;
    }
    function v7314RefreshSidebarCounts_(){
      const counts=v7314SidebarCounts_(),byId=new Map(ALL_JAWATANKUASA.map(j=>[String(j.ID_Tugasan||j.id_tugasan||''),j]));
      document.querySelectorAll('#sidebarMenuContainer [data-jk-id]').forEach(btn=>{
        const j=byId.get(String(btn.dataset.jkId)),badge=btn.querySelector('[data-jk-count]');
        if(!badge)return;
        const count=counts===null||!j?'—':counts.get(j.Nama_Jawatankuasa)||0;
        badge.textContent=String(count);
        badge.setAttribute('aria-label',count+' pengisian jawatan');
      });
    }
    function openCategoryMenu(katName) {
      renderSidebarMenu('category', katName);
      openIndukOverview(katName);
    }

    // ================= 5. OVERVIEW MAP: JK INDUK =================
    function openIndukOverview(katName) {
      activeCategoryInduk = katName;
      showView('viewIndukOverview');

      document.getElementById('txtIndukCategoryTitle').innerText = `JK Induk ${katName}`;
      
      const gb = v5AdminByCategory('Guru Besar');
      const gpk1 = v5AdminByCategory('GPK Pentadbiran');
      const gpkHem = v5AdminByCategory('GPK Hal Ehwal Murid');
      const gpkKoko = v5AdminByCategory('GPK Ko Kurikulum');

      const nameGb = gb ? `${mpName(gb.Nama_Penuh)} (Guru Besar)` : 'Guru Besar';
      const nameGpk1 = gpk1 ? `${mpName(gpk1.Nama_Penuh)} (GPK Pentadbiran)` : 'GPK Pentadbiran';
      const nameGpkHem = gpkHem ? `${mpName(gpkHem.Nama_Penuh)} (GPK HEM)` : 'GPK Hal Ehwal Murid';
      const nameGpkKoko = gpkKoko ? `${mpName(gpkKoko.Nama_Penuh)} (GPK Koko)` : 'GPK Kokurikulum';

      if (katName === 'Pentadbiran' || katName === 'Kurikulum') {
        document.getElementById('mapPengerusi').innerText = nameGb;
        document.getElementById('mapNaib1').innerText = nameGpk1;
        document.getElementById('mapNaib2').innerText = nameGpkHem;
        document.getElementById('mapNaib3').innerText = nameGpkKoko;
      } else if (katName === 'Hal Ehwal Murid') {
        document.getElementById('mapPengerusi').innerText = nameGb;
        document.getElementById('mapNaib1').innerText = nameGpkHem;
        document.getElementById('mapNaib2').innerText = nameGpk1;
        document.getElementById('mapNaib3').innerText = nameGpkKoko;
      } else if (katName === 'Kokurikulum') {
        document.getElementById('mapPengerusi').innerText = nameGb;
        document.getElementById('mapNaib1').innerText = nameGpkKoko;
        document.getElementById('mapNaib2').innerText = nameGpk1;
        document.getElementById('mapNaib3').innerText = nameGpkHem;
      }

      // Setiausaha (Tanpa Perkataan Induk)
      const suPeranan = ALL_PERANAN.find(p => String(p.Tahun || '') === manualV3Year() && 
        (String(p.Peranan || p.peranan || '').trim() === `Setiausaha ${katName}` || String(p.Peranan || p.peranan || '').trim() === `Setiausaha`) &&
        String(p.Nama_Jawatankuasa || p.nama_jawatankuasa || '').trim() === `JK Induk ${katName}` &&
        String(p.Status || 'Aktif').toLowerCase() === 'aktif'
      );
      document.getElementById('selSetiausahaInduk').value = suPeranan ? (suPeranan.ID_Staf || suPeranan.id_staf || '') : '';

      // Tampilkan Jawatan Pegawai Khas Dinamik di JK Induk
      const customIndukOfficers = ALL_PERANAN.filter(p => String(p.Tahun || '') === manualV3Year() && 
        String(p.Nama_Jawatankuasa || p.nama_jawatankuasa || '').trim() === `JK Induk ${katName}` &&
        !['pengerusi', 'naib pengerusi', 'setiausaha'].includes(String(p.Peranan || p.peranan || '').toLowerCase()) &&
        String(p.Status || 'Aktif').toLowerCase() === 'aktif'
      );

      const containerPegawai = document.getElementById('containerIndukCustomOfficers');
      containerPegawai.innerHTML = '';

      if (customIndukOfficers.length > 0) {
        customIndukOfficers.forEach(off => {
          tambahBarisPegawaiInduk(off.Peranan || off.peranan, off.ID_Staf || off.id_staf);
        });
      }

      renderMappingSubJkList(katName);
      v4SetIndukEditMode(false);
    }

    function tambahBarisPegawaiInduk(namaJawatan = '', selectedId = '') {
      const container = document.getElementById('containerIndukCustomOfficers');
      if (!container) return;

      const activeGuruOnly = ALL_STAF.filter(s => String(s.Status || 'Aktif').trim().toLowerCase() === 'aktif');
      const sortedGuru = sortStafList(activeGuruOnly);

      let options = '<option value="">-- Pilih Staf / Pegawai --</option>';
      sortedGuru.forEach(g => {
        options += `<option value="${g.ID_Staf}" ${g.ID_Staf === selectedId ? 'selected' : ''}>${manualV3Escape(mpName(g.Nama_Penuh))} (${g.Kategori_Staf})</option>`;
      });

      const rowId = 'indukOfficerRow_' + new Date().getTime() + Math.floor(Math.random() * 100);

      const div = document.createElement('div');
      div.id = rowId;
      div.className = "flex items-center gap-2 pt-1";
      div.innerHTML = `
        <input type="text" data-induk-officer-title="true" value="${manualV3Escape(mpTitle(namaJawatan))}" placeholder="Gelaran Jawatan (e.g. Setiausaha / Naib Setiausaha / Bendahari)" class="w-72 p-2 border border-slate-300 rounded-xl font-bold text-xs text-slate-800 focus:outline-none">
        <select data-induk-officer-select="true" class="select-guru-opt flex-1 p-2 bg-white border border-slate-300 rounded-xl font-bold text-xs text-slate-800 focus:outline-none">
          ${options}
        </select>
        <button onclick="padamBarisAjk('${rowId}')" class="px-2.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl transition shrink-0">
          <i class="fa-solid fa-trash"></i>
        </button>
      `;
      container.appendChild(div);
    }

    async function simpanSetiausahaInduk() {
      const suVal = document.getElementById('selSetiausahaInduk').value;
      const tahunAktif = document.getElementById('selTahunAktif')?.value || manualCurrentYearMY();


      const payloadBatch = [];

      if (suVal) {
        payloadBatch.push({
          kategori_pengurusan: activeCategoryInduk,
          jk_induk: `JK Induk ${activeCategoryInduk}`,
          nama_jawatankuasa: `JK Induk ${activeCategoryInduk}`,
          peranan: `Setiausaha`,
          skop_tugas_kelas: `JK Induk ${activeCategoryInduk}`,
          id_staf: suVal,
          tahun: tahunAktif,
          status: 'Aktif'
        });
      }

      const customOfficerRows = document.querySelectorAll('#containerIndukCustomOfficers > div');
      customOfficerRows.forEach(row => {
        const titleInp = row.querySelector('input[data-induk-officer-title="true"]');
        const selInp = row.querySelector('select[data-induk-officer-select="true"]');
        
        if (titleInp && selInp && titleInp.value.trim() && selInp.value) {
          payloadBatch.push({
            kategori_pengurusan: activeCategoryInduk,
            jk_induk: `JK Induk ${activeCategoryInduk}`,
            nama_jawatankuasa: `JK Induk ${activeCategoryInduk}`,
            peranan: titleInp.value.trim(),
            skop_tugas_kelas: `JK Induk ${activeCategoryInduk}`,
            id_staf: selInp.value,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
      });

      const scopes = [`JK Induk ${activeCategoryInduk}`];
      if (!await manualV3ConfirmSave(scopes,payloadBatch,`JK Induk ${activeCategoryInduk}`)) return;
      const payload = {
        action: 'savePerananStafV2',
        target_year: tahunAktif,
        allow_empty: payloadBatch.length === 0,
        effective_date:MANUAL_V4_EFFECTIVE_DATE,change_reason:MANUAL_V4_REASON,
        expected_scope_ids:manualV3ScopeIds(scopes),expected_scope_revisions:MANUAL72A_EXPECTED_REVISIONS,save_mode:MANUAL72A_SAVE_MODE,
        scopes_to_clear: scopes,
        data: payloadBatch
      };
      showLoader(`Menyimpan Pimpinan JK Induk ${activeCategoryInduk}...`);

      try {
        const res = await postToBackend(payload);
        hideLoader();
        if (res && res.success) {
          Swal.fire('Berjaya', `Pimpinan JK Induk ${activeCategoryInduk} berjaya dikemaskini!`, 'success');
          await v5RefreshIndukAfterSave(activeCategoryInduk);
        } else {
          Swal.fire('Ralat', res.error || 'Gagal menyimpan.', 'error');
        }
      } catch (err) {
        hideLoader();
        manualV3ShowSaveError(err);
      }
    }

    function renderMappingSubJkList(katName) { return v7312RenderIndukSubJk_(katName); }

    // ================= 6. DETAIL SUB-JAWATANKUASA =================
    function populatePentadbiranNaibDropdowns(selectedVal1 = '', selectedVal2 = '', selectedVal3 = '') {
      const el1 = document.getElementById('selSubNaib1');
      const el2 = document.getElementById('selSubNaib2');
      const el3 = document.getElementById('selSubNaib3');
      if (!el1 || !el2 || !el3) return;

      const currentVal1 = selectedVal1 || el1.value;
      const currentVal2 = selectedVal2 || el2.value;
      const currentVal3 = selectedVal3 || el3.value;

      const pentadbirList = ALL_STAF.filter(s => 
        ['GPK Pentadbiran', 'GPK Hal Ehwal Murid', 'GPK Ko Kurikulum', 'Guru Besar'].includes(s.Kategori_Staf) &&
        (s.Status || 'Aktif').trim().toLowerCase() === 'aktif'
      );
      const sorted = sortStafList(pentadbirList);

      function generateOptions(curVal, otherValA, otherValB) {
        let opt = '<option value="">-- Pilih Naib Pengerusi --</option>';
        sorted.forEach(p => {
          if (p.ID_Staf !== otherValA && p.ID_Staf !== otherValB) {
            opt += `<option value="${p.ID_Staf}" ${p.ID_Staf === curVal ? 'selected' : ''}>${manualV3Escape(mpName(p.Nama_Penuh))} (${p.Kategori_Staf})</option>`;
          }
        });
        return opt;
      }

      el1.innerHTML = generateOptions(currentVal1, currentVal2, currentVal3);
      el2.innerHTML = generateOptions(currentVal2, currentVal1, currentVal3);
      el3.innerHTML = generateOptions(currentVal3, currentVal1, currentVal2);

      el1.value = currentVal1;
      el2.value = currentVal2;
      el3.value = currentVal3;
    }

    function filterPentadbiranNaibDropdowns() {
      populatePentadbiranNaibDropdowns();
    }

    // BB-0039: automatic hierarchy is a display derived from official staff categories.
    // It is never created as a new appointment by saving the dynamic rows.
    function manual731AutoRole(title){
      return /^(pengerusi|naib pengerusi(?:\s*[123])?)$/i.test(String(title||'').trim());
    }
    function manual731ExistingRolePayload(r,year){
      return {kategori_pengurusan:r.Kategori_Pengurusan,jk_induk:r.JK_Induk,nama_jawatankuasa:r.Nama_Jawatankuasa,peranan:r.Peranan,skop_tugas_kelas:r.Skop_Tugas_Kelas||'',id_staf:r.ID_Staf,tahun:year,status:'Aktif'};
    }
    function manual731SubUnit(j,cat){
      return ['Kurikulum','Hal Ehwal Murid','Kokurikulum'].includes(j?.Unit_Penyelia)?j.Unit_Penyelia:(cat==='Pentadbiran'?'Kurikulum':cat);
    }
    function openSubJkDetail(katName,namaJk){
      activeCategoryInduk=katName;activeSubJkName=namaJk;
      showView('viewSubJkDetail');
      document.getElementById('txtSubJkDetailTitle').innerText=mpTitle(namaJk);
      const jk=ALL_JAWATANKUASA.find(j=>j.Nama_Jawatankuasa===namaJk);
      const lead=v5AdminByCategory('Guru Besar');
      document.getElementById('subMapPengerusi').textContent=lead?mpName(lead.Nama_Penuh)+' (Guru Besar)':'Guru Besar — Belum dilantik';
      const labels=v5SupervisorLabels(manual731SubUnit(jk,katName));
      labels.forEach((entry,i)=>{
        document.getElementById('wrapperNaib'+(i+1)).innerHTML='<span class="font-bold text-slate-800">'+manualV3Escape(mpName(entry.name))+' ('+manualV3Escape(entry.cat)+')</span>';
      });
      const officers=document.getElementById('containerCustomOfficers'),members=document.getElementById('containerAjkRows');
      officers.replaceChildren();members.replaceChildren();
      const rows=v5RowsForJk(namaJk);
      rows.filter(r=>!manual731AutoRole(r.Peranan)&&!/^ajk/i.test(r.Peranan)).forEach(r=>tambahBarisPegawaiKhas(r.Peranan,r.ID_Staf,r.Skop_Tugas_Kelas||'',r));
      rows.filter(r=>/^ajk/i.test(r.Peranan)).forEach(r=>{
        tambahBarisAjk(r.ID_Staf,r.Skop_Tugas_Kelas||'');
        if(members.lastElementChild)members.lastElementChild._manual731Original=r;
      });
      if(typeof v5FilterAjkChoices==='function')v5FilterAjkChoices();
      // Empty editor: do not impose a coordinator/secretary slot or create any automatic record.
      v5SetSubEditMode(false);
      const year=manualV3Year();v8Read('stats',year,v8Dates(year).stats).then(()=>{if(manualV3Year()===year&&activeSubJkName===namaJk&&v8Visible('viewSubJkDetail')&&!v8Context()?.edit){v5SetSubEditMode(false);v8ScheduleUI();}});
    }

    function tambahBarisPegawaiKhas(namaJawatan='',selectedId='',portfolio='',original=null){
      const box=document.getElementById('containerCustomOfficers');if(!box)return;
      const teachers=sortStafList(ALL_STAF.filter(s=>String(s.Status||'Aktif').trim().toLowerCase()==='aktif'));
      const choices=teachers.map(g=>({id:String(g.ID_Staf),name:mpName(g.Nama_Penuh)+' ('+mpTitle(g.Kategori_Staf)+')'}));
      SPECIAL_GROUPS.forEach(g=>{const id=String(g.ID_Staf||'');if(id&&!choices.some(x=>x.id===id))choices.push({id,name:mpTitle(g.Nama_Penuh||g.Nama_Kumpulan||id)});});
      if(selectedId&&!choices.some(x=>x.id===String(selectedId)))choices.push({id:String(selectedId),name:manualV3StaffName(selectedId)+' (rekod sedia ada)'});
      const row=document.createElement('div');
      row.id='officerRow_'+Date.now()+Math.floor(Math.random()*10000);row._manual731Original=original;
      row.className='flex flex-wrap items-center gap-2 pt-1';
      row._manual7314Choices=choices;
      row.innerHTML=`<input type="text" data-officer-title="true" maxlength="120" value="${manualV3Escape(mpTitle(namaJawatan))}" placeholder="Gelaran jawatan (cth. Penyelaras / Setiausaha)" class="w-48 p-2 border border-slate-300 rounded-xl font-bold text-xs text-slate-800">
        <select data-officer-select="true" onchange="v5FilterAjkChoices()" class="flex-1 min-w-[160px] p-2 bg-white border border-slate-300 rounded-xl font-bold text-xs"><option value="">-- Pilih Staf / Kumpulan --</option>${choices.map(g=>`<option value="${manualV3Escape(g.id)}" ${g.id===String(selectedId)?'selected':''}>${manualV3Escape(g.name)}</option>`).join('')}</select>
        <input type="text" data-officer-portfolio="true" maxlength="250" value="${manualV3Escape(portfolio)}" placeholder="Portfolio / Tugas Khas (pilihan)" class="flex-1 min-w-[140px] p-2 border border-slate-300 rounded-xl text-xs">
        <button type="button" onclick="padamBarisAjk('${row.id}');markManualV3Dirty()" class="px-2.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl" aria-label="Buang jawatan"><i class="fa-solid fa-trash"></i></button>`;
      box.appendChild(row);
      if(typeof v5FilterAjkChoices==='function')v5FilterAjkChoices();
    }

    // BB-0053: pilihan jawatan JK lain ialah snapshot, bukan pautan dinamik.
    // Salin ID penyandang dan cadangan portfolio; sekatan ID BB-0052 kekal.
    function v62AjkRoleMode(mode) {
      return ['penyelaras','setiausaha','ajk'].includes(mode);
    }
    function v62AjkRoleMatches(mode,title) {
      const role=String(title||'').trim().replace(/\s+/g,' ');
      if (mode==='penyelaras') return /^(penyelaras|ketua panitia)(\b|$)/i.test(role);
      if (mode==='setiausaha') return /^(?:(?:naib|penolong)\s+)?(?:setia\s*usaha|s\.?\s*u\.?)(?=\s|$)/i.test(role);
      if (mode==='ajk') return /^(?:ajk|ahli\s+jawatankuasa)(\b|$)/i.test(role);
      return false;
    }
    function v62AjkOptions(mode) {
      if (mode === 'kumpulan') return SPECIAL_GROUPS.map(g => ({
        id: String(g.ID_Staf || ''),
        label: mpTitle(g.Nama_Penuh || g.Nama_Kumpulan || ''),
        portfolio: ''
      })).filter(x => x.id);
      if (v62AjkRoleMode(mode)) {
        const seen = new Set();
        const current=String(activeSubJkName||'').trim().toLowerCase();
        // Katalog sesi digunakan untuk SU/AJK, termasuk JK Induk. Sumber
        // penyelaras lama dikekalkan untuk keserasian pelantikan sedia ada.
        const committees=new Set([
          ...ALL_JAWATANKUASA.map(j=>j.Nama_Jawatankuasa),
          ...['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'].map(c=>'JK Induk '+c)
        ].map(x=>String(x||'').trim().toLowerCase()));
        return manualV3CurrentRoles()
          .filter(r => {
            const jk=String(r.Nama_Jawatankuasa||'').trim().toLowerCase();
            return jk&&jk!==current&&v62AjkRoleMatches(mode,r.Peranan)&&(mode==='penyelaras'||committees.has(jk));
          })
          .map(r => {
            const id = String(r.ID_Staf || '').trim();
            const guru = ALL_STAF.find(s => String(s.ID_Staf) === id && String(s.Status || 'Aktif').toLowerCase() === 'aktif');
            const group = mode==='penyelaras'?null:SPECIAL_GROUPS.find(g=>String(g.ID_Staf)===id);
            const holder=guru||group;
            if(!id||!holder)return null;
            const jk = String(r.Nama_Jawatankuasa || '').trim();
            const role = String(r.Peranan || '').trim();
            const cleanJk = jk.replace(/^Jawatankuasa\s+/i, '').replace(/^JK\s+/i, '');
            return {
              id: id,
              label: `${mpTitle(role)} ${mpTitle(cleanJk)} — ${guru?mpName(holder.Nama_Penuh):mpTitle(holder.Nama_Penuh || holder.Nama_Kumpulan || id)}`,
              portfolio: `${role} ${cleanJk}`.trim(),
              key: id + '|' + jk + '|' + role
            };
          })
          .filter(Boolean)
          .filter(x => { if (seen.has(x.key)) return false; seen.add(x.key); return true; })
          .sort((a,b)=>a.label.localeCompare(b.label,'ms'));
      }
      return sortStafList(ALL_STAF.filter(s =>
        (mode !== 'guru' || String(s.Kategori_Staf || '').trim().toUpperCase() !== 'AKP') &&
        (mode !== 'akp' || String(s.Kategori_Staf || '').trim().toUpperCase() === 'AKP') &&
        String(s.Status || 'Aktif').trim().toLowerCase() === 'aktif'
      )).map(s=>({id:String(s.ID_Staf),label:`${mpName(s.Nama_Penuh)} (${mpTitle(s.Kategori_Staf)})`,portfolio:''}));
    }

    function v62AjkRefreshOptions(row) {
      if (!row) return;
      const mode = row.querySelector('[data-ajk-source]')?.value || 'staf';
      const search = String(row.querySelector('[data-ajk-search]')?.value || '').trim().toLocaleLowerCase('ms');
      const sel = row.querySelector('select[data-ajk-select="true"]');
      if (!sel) return;
      const current = String(sel.value || row.dataset.selectedId || '');
      const priorPortfolio=sel.selectedOptions[0]?.dataset?.portfolio;
      const used=v7314UsedIds_(sel);
      const data = v62AjkOptions(mode).filter(o=>o.id===current||!used.has(v7314StaffKey_(o.id)));
      // Yang sedang dipilih kekal walaupun carian lain ditaip.
      const matched = data.filter(o => !search || o.label.toLocaleLowerCase('ms').includes(search) || o.id.toLowerCase().includes(search) || o.id === current);
      sel.innerHTML = '<option value="">-- Pilih daripada senarai --</option>' +
        matched.map(o => `<option value="${manualV3Escape(o.id)}" data-portfolio="${manualV3Escape(o.portfolio)}" ${o.id === current ? 'selected' : ''}>${manualV3Escape(o.label)}</option>`).join('');
      if (current && !matched.some(o=>o.id === current)) {
        const opt = document.createElement('option');
        opt.value = current;
        opt.textContent = '⚠ Pilihan lama (' + current + ') — semak semula';
        sel.appendChild(opt);
        sel.value = current;
      }
      if(current&&priorPortfolio!==undefined){
        const index=[...sel.options].findIndex(o=>o.value===current&&o.dataset.portfolio===priorPortfolio);
        if(index>=0)sel.selectedIndex=index;
      }
      // Selepas render pertama, pilihan sebenar sentiasa diambil daripada select.
      delete row.dataset.selectedId;
      const hint = row.querySelector('[data-ajk-help]');
      if (hint) hint.textContent = v62AjkRoleMode(mode)
        ? 'Mengambil '+({penyelaras:'penyelaras/ketua panitia',setiausaha:'setiausaha/SU',ajk:'AJK'}[mode])+' JK lain yang aktif bagi sesi ini. Pilihan disalin sebagai AJK, bukan hubungan automatik.' 
        : mode === 'kumpulan' ? 'Pilih satu kumpulan dinamik yang berdaftar.'
        : 'Taip sebahagian nama untuk tapis senarai staf.';
    }

    function v62AjkSourceChanged(el) {
      const row = el.closest('[data-ajk-row]');
      if (!row) return;
      row.dataset.selectedId = '';
      const sel = row.querySelector('select[data-ajk-select="true"]');
      if (sel) sel.value = '';
      const task = row.querySelector('[data-ajk-tugas-khas="true"]');
      if (task) task.value = '';
      const search = row.querySelector('[data-ajk-search]');
      if (search) search.value = '';
      v62AjkRefreshOptions(row);
      if (typeof window.v5FilterAjkChoices === 'function') window.v5FilterAjkChoices();
    }

    function v62AjkSelected(el) {
      const row = el.closest('[data-ajk-row]');
      if (!row) return;
      if (v62AjkRoleMode(row.querySelector('[data-ajk-source]')?.value) && el.value) {
        const task = row.querySelector('[data-ajk-tugas-khas="true"]');
        const suggested = el.selectedOptions[0]?.dataset?.portfolio || '';
        if (task && suggested) task.value = suggested;
      }
      if (typeof window.v5FilterAjkChoices === 'function') window.v5FilterAjkChoices();
    }

    function tambahBarisAjk(selectedId = '', tugasKhasVal = '') {
      const container = document.getElementById('containerAjkRows');
      if (!container) return;
      const group = /^GRP\d+$/i.test(String(selectedId || ''));
      const rowId = 'ajkRow_' + Date.now() + Math.floor(Math.random() * 10000);
      const div = document.createElement('div');
      div.id = rowId;
      div.dataset.ajkRow = 'true';
      div.dataset.selectedId = String(selectedId || '');
      div.className = 'border border-slate-200 rounded-xl bg-slate-50/70 p-2.5 space-y-2';
      div.innerHTML = `
        <div class="flex flex-wrap gap-2 items-center">
          <select data-ajk-source="true" onchange="v62AjkSourceChanged(this)"
            aria-label="Sumber pilihan AJK" class="w-[200px] max-w-full p-2 bg-white border border-slate-300 rounded-xl font-bold text-xs text-slate-800">
            <option value="staf" ${!group?'selected':''}>Semua Staf</option>
            <option value="guru">Guru Individu</option>
            <option value="akp">AKP</option>
            <option value="kumpulan" ${group?'selected':''}>Kumpulan</option>
            <option value="penyelaras">Penyelaras JK Lain</option>
            <option value="setiausaha">Setiausaha JK Lain</option>
            <option value="ajk">AJK JK Lain</option>
          </select>
          <input data-ajk-search="true" type="search" oninput="v62AjkRefreshOptions(this.closest('[data-ajk-row]'))"
            placeholder="Cari nama / jawatankuasa…" aria-label="Cari pilihan AJK"
            class="min-w-[180px] flex-1 p-2 bg-white border border-slate-300 rounded-xl text-xs" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <select data-ajk-select="true" onchange="v62AjkSelected(this)"
            class="min-w-[200px] flex-[2] p-2 bg-white border border-slate-300 rounded-xl font-bold text-xs text-slate-800 focus:border-rose-600">
          </select>
          <input type="text" data-ajk-tugas-khas="true" value="${manualV3Escape(tugasKhasVal)}"
            placeholder="Portfolio / Tugas Khas" aria-label="Portfolio atau tugas khas AJK"
            class="min-w-[210px] flex-1 p-2 border border-slate-300 rounded-xl bg-white text-xs font-semibold" />
          <button type="button" onclick="padamBarisAjk('${rowId}')"
            class="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl shrink-0" aria-label="Buang baris AJK">
            <i class="fa-solid fa-trash" aria-hidden="true"></i>
          </button>
        </div>
        <p data-ajk-help class="text-[11px] text-slate-500"></p>
      `;
      container.appendChild(div);
      v62AjkRefreshOptions(div);
      if(typeof v5FilterAjkChoices==='function')v5FilterAjkChoices();
    }

    function padamBarisAjk(rowId) {
      const el = document.getElementById(rowId);
      if(el){const sub=!!el.closest('#viewSubJkDetail');el.remove();if(sub){markManualV3Dirty();if(typeof v5FilterAjkChoices==='function')v5FilterAjkChoices();}}
    }

    function simpanDetailSubJk(){return mpStageCurrent();}

    function hydrateStateFromPerananData() {
      statePengurusanKelas = {};
      statePenyelarasAliran = Object.create(null);
      stateBilikKhas = {};
      kumpulanBertugasState = Object.fromEntries(v4ActiveGroups().map(g=>[Number(g.Nombor_Kumpulan),[]]));
      statePenghantaranRph = {};
      statePencerapanPdp = {};
      stateSemakanBuku = {};

      if (!ALL_PERANAN || ALL_PERANAN.length === 0) return;

      const currentYear = document.getElementById('selTahunAktif')?.value || manualCurrentYearMY();

      ALL_PERANAN.forEach(p => {
        const jk = String(p.Nama_Jawatankuasa || p.nama_jawatankuasa || '').trim();
        const peranan = String(p.Peranan || p.peranan || '').trim();
        const skop = String(p.Skop_Tugas_Kelas || p.skop_tugas_kelas || '').trim();
        const idStaf = String(p.ID_Staf || p.id_staf || '').trim();
        const status = String(p.Status || p.status || 'Aktif').trim().toLowerCase();
        const thn = String(p.Tahun || p.tahun || '2027').trim();

        if (status !== 'aktif' || !idStaf || thn !== currentYear) return;

        if (jk === 'Pengurusan Kelas') {
          if (!statePengurusanKelas[skop]) statePengurusanKelas[skop] = { gk: '', gpk: '' };
          if (peranan === 'Guru Kelas') statePengurusanKelas[skop].gk = idStaf;
          if (peranan === 'Guru Pembantu') statePengurusanKelas[skop].gpk = idStaf;
        }

        if (jk === 'Pengurusan Aliran' && peranan === 'Penyelaras Aliran') {
          const match = skop.match(/^Aliran\s+(.+)$/i);
          if (match) statePenyelarasAliran[match[1].trim()] = idStaf;
        }

        if (jk === 'Pengurusan Bilik Khas') {
          stateBilikKhas[skop] = idStaf;
        }

        if (jk === 'Kumpulan Bertugas Mingguan') {
          const match = skop.match(/\d+/);
          if (match) {
            const grpNum = parseInt(match[0], 10);
            if (kumpulanBertugasState[grpNum] && !kumpulanBertugasState[grpNum].includes(idStaf)) {
              kumpulanBertugasState[grpNum].push(idStaf);
            }
          }
        }

        if (jk === 'Penghantaran e-RPH') {
          statePenghantaranRph[idStaf] = skop;
        }

        if (jk === 'Pencerapan PdP') {
          if (!statePencerapanPdp[idStaf]) statePencerapanPdp[idStaf] = { p1: '', p2: '' };
          if (peranan === 'Pencerapan 1') statePencerapanPdp[idStaf].p1 = skop;
          if (peranan === 'Pencerapan 2') statePencerapanPdp[idStaf].p2 = skop;
        }

        if (jk === 'Semakan Buku Tulis') {
          stateSemakanBuku[skop] = idStaf;
        }
      });
    }


    function dgEsc(v){return String(v===null||v===undefined?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    // V7.2 structured subject/year/class filters. Empty years/classes = all.
    function dgScheduleInit(raw=''){
      DG_TT={subjects:new Set(),years:new Set(),classes:new Set(),allSubjects:false,legacyWarning:''};
      const search=document.getElementById('dgSubjectSearch');if(search)search.value='';
      raw=String(raw||'').trim();if(!raw)return;
      if(raw.startsWith('{')){
        try{
          const f=JSON.parse(raw);
          if(f.v!==2||!Array.isArray(f.subjects)||!Array.isArray(f.years)||!Array.isArray(f.classes))throw Error('Penapis lama tidak sah');
          DG_TT.allSubjects=f.subjects.includes('*');
          DG_TT.subjects=new Set(f.subjects.filter(x=>x!=='*').map(String));
          DG_TT.years=new Set(f.years.filter(n=>Number.isInteger(n)&&n>=0&&n<=6));
          DG_TT.classes=new Set(f.classes.map(String));
        }catch(e){DG_TT.legacyWarning='Penapis lama tidak dapat dibaca. Pilih semula mata pelajaran sebelum menyimpan.';}
        return;
      }
      const codes=[...new Set(raw.split(/[|,;\n]/).map(x=>x.trim().toUpperCase()).filter(Boolean))];
      if(codes.includes('*')){DG_TT.allSubjects=true;return;}
      const mapped=[];
      for(const code of codes){
        const match=(DG_CATALOG.subjects||[]).filter(x=>String(x.code).trim().toUpperCase()===code);
        if(match.length!==1){DG_TT.legacyWarning='Ada kod subjek lama tidak ditemui atau tidak unik. Pilih mata pelajaran semula sebelum menyimpan.';return;}
        mapped.push(match[0].id);
      }
      DG_TT.subjects=new Set(mapped);
    }
    function dgScheduleCheckbox(kind,value,title,checked,sub=''){
      return '<label class="dg-check"><input type="checkbox" data-dg-filter="'+dgEsc(kind)+'" value="'+dgEsc(value)+'" '+(checked?'checked':'')+'><span>'+dgEsc(title)+(sub?'<small>'+dgEsc(sub)+'</small>':'')+'</span></label>';
    }
    function dgScheduleRender(){
      const el=id=>document.getElementById(id),f=DG_TT,subjects=DG_CATALOG.subjects||[],classes=DG_CATALOG.classes||[];
      if(!el('dgScheduleFilter'))return;
      el('dgAllSubjects').checked=f.allSubjects;
      el('dgAllYears').checked=!f.years.size;
      el('dgAllClasses').checked=!f.classes.size;
      const unknownSubjects=[...f.subjects].filter(id=>!subjects.some(x=>x.id===id));
      const q=dgJkNorm(el('dgSubjectSearch')?.value);
      el('dgSubjectChoices').innerHTML=subjects.filter(x=>!q||dgJkNorm(x.name+' '+x.code+' '+x.parent).includes(q)||f.subjects.has(x.id)).map(x=>dgScheduleCheckbox('subject',x.id,x.name+' ('+x.code+')',!f.allSubjects&&f.subjects.has(x.id),x.parent&&x.parent!==x.name?x.parent:'')).concat(unknownSubjects.map(id=>dgScheduleCheckbox('subject',id,id+' (tidak dalam Master)',true))).join('')||'<p class="dg-help">Tiada subjek aktif dalam Master_Subjek.</p>';
      const chosenSubject=subjects.find(x=>f.subjects.has(x.id));
      el('dgSubjectSummary').textContent=f.allSubjects?'Semua mata pelajaran':f.subjects.size===1?(chosenSubject?chosenSubject.name+' ('+chosenSubject.code+')':[...f.subjects][0]):f.subjects.size?f.subjects.size+' mata pelajaran dipilih':'Pilih mata pelajaran';
      el('dgYearChoices').innerHTML=[0,1,2,3,4,5,6].map(y=>dgScheduleCheckbox('year',y,y===0?'Prasekolah':'Tahun '+y,f.years.has(y))).join('');
      const visible=classes.filter(x=>!f.years.size||f.years.has(x.year)||f.classes.has(x.id));
      const unknownClasses=[...f.classes].filter(id=>!classes.some(x=>x.id===id));
      el('dgClassChoices').innerHTML=visible.map(x=>dgScheduleCheckbox('class',x.id,x.name,f.classes.has(x.id),(f.years.size&&!f.years.has(x.year)?'Di luar tahun dipilih · ':'')+(x.year===0?'Prasekolah':'Tahun '+x.year))).concat(unknownClasses.map(id=>dgScheduleCheckbox('class',id,id+' (tidak dalam Master)',true))).join('')||'<p class="dg-help">Tiada kelas khusus tersedia. Semua kelas mengikut tahun masih boleh digunakan.</p>';
      const chosenClass=classes.find(x=>f.classes.has(x.id));
      el('dgClassSummary').textContent=f.classes.size===1?(chosenClass?.name||[...f.classes][0]):f.classes.size?f.classes.size+' kelas dipilih':'Semua kelas dalam tahun dipilih';
      const note=el('dgScheduleNote');
      note.textContent=!DG_CATALOG.core?'Timetable Core belum disahkan oleh backend. Muat semula selepas backend V7.2 dipasang.':f.legacyWarning||((unknownSubjects.length||unknownClasses.length)?'Ada rujukan lama yang tiada dalam Master semasa. Kekalkan untuk rujukan sejarah atau ubah pilihan.':'');
      note.classList.toggle('dg-schedule-note',!!note.textContent);
    }
    window.dgScheduleChange=function(event){
      const t=event.target,kind=t?.dataset?.dgFilter;
      if(!kind)return;
      const f=DG_TT;
      const toggle=(set,key)=>{if(t.checked)set.add(key);else set.delete(key);};
      if(kind==='allSubjects'){f.allSubjects=t.checked;f.subjects.clear();f.legacyWarning='';}
      else if(kind==='subject'){f.allSubjects=false;toggle(f.subjects,t.value);f.legacyWarning='';}
      else if(kind==='allYears'){f.years.clear();}
      else if(kind==='stage'){f.years=new Set(t.value==='1'?[1,2,3]:t.value==='2'?[4,5,6]:[]);for(const id of [...f.classes]){const c=DG_CATALOG.classes.find(x=>x.id===id);if(c&&f.years.size&&!f.years.has(c.year))f.classes.delete(id);}}
      else if(kind==='year'){
        toggle(f.years,Number(t.value));
        for(const id of [...f.classes]){const c=(DG_CATALOG.classes||[]).find(x=>x.id===id);if(c&&f.years.size&&!f.years.has(c.year))f.classes.delete(id);}
      }else if(kind==='allClasses')f.classes.clear();
      else if(kind==='class')toggle(f.classes,t.value);
      dgScheduleRender();
    };
    function dgScheduleValue(){
      if(DG_CATALOG.schema!==2||!DG_CATALOG.core)throw Error('Timetable Core belum tersedia. Semak pemasangan backend V7.2.');
      if(DG_TT.legacyWarning||(!DG_TT.allSubjects&&!DG_TT.subjects.size))throw Error('Pilih sekurang-kurangnya satu mata pelajaran, atau Semua mata pelajaran.');
      if(DG_TT.years.size&&(DG_CATALOG.classes||[]).some(x=>DG_TT.classes.has(x.id)&&!DG_TT.years.has(x.year)))throw Error('Kelas khusus mesti berada dalam tahun yang dipilih.');
      return JSON.stringify({v:2,subjects:DG_TT.allSubjects?['*']:[...DG_TT.subjects].sort(),years:[...DG_TT.years].sort((a,b)=>a-b),classes:[...DG_TT.classes].sort()});
    }
    // BB-0043: structured multi-select on the session-specific committee catalog.
    let DG_PREVIEW_SEQ=0;
    let DG_ROLE={induk:'',committees:new Set(),roles:new Map(),years:new Set(),classes:new Set(),warning:'',legacy:''};
    function dgRoleInit(raw=''){
      DG_ROLE={induk:'',committees:new Set(),roles:new Map(),years:new Set(),classes:new Set(),warning:'',legacy:''};
      const search=document.getElementById('dgRoleSearch');if(search)search.value='';
      const text=String(raw||'').trim();if(!text)return;
      try{
        const r=text.startsWith('{')?JSON.parse(text):{v:1,roles:text.split(/[|,;\n]/).map(x=>x.trim()).filter(Boolean)};
        if(![1,3].includes(r.v)||!Array.isArray(r.roles))throw Error('format');
        if(r.v===3){if(!['induk','committees','years','classes'].every(k=>Array.isArray(r[k]))||r.induk.length>1)throw Error('format');DG_ROLE.induk=r.induk[0]||'';DG_ROLE.committees=new Set(r.committees);DG_ROLE.years=new Set(r.years);DG_ROLE.classes=new Set(r.classes);}else DG_ROLE.legacy=text;
        for(const title of r.roles){if(typeof title!=='string'||!title.trim())throw Error('format');DG_ROLE.roles.set(dgJkNorm(title),title);}
      }catch(e){DG_ROLE.warning='Penapis lama tidak dapat dibaca. Pilih semula peranan.';}
    }
    function dgRoleRender(){
      const el=id=>document.getElementById(id),f=DG_ROLE;if(!el('dgRoleFilter')||el('dgSource').value!=='PERANAN')return;
      const year=manualV3Year(),rows=ALL_PERANAN.filter(r=>String(r.Tahun)===year),norm=dgJkNorm;
      const sections=[...new Set(['Pengurusan Sekolah',...rows.map(r=>String(r.JK_Induk||'').trim()).filter(Boolean),f.induk].filter(Boolean))].sort();
      el('dgRoleInduk').innerHTML='<option value="">Semua bahagian</option>'+sections.map(x=>`<option value="${dgEsc(x)}">${dgEsc(x)}</option>`).join('');el('dgRoleInduk').value=f.induk;
      const sectionRows=rows.filter(r=>!f.induk||norm(r.JK_Induk)===norm(f.induk));
      const school=f.induk==='Pengurusan Sekolah';
      const committees=[...new Set([...sectionRows.map(r=>String(r.Nama_Jawatankuasa||'').trim()).filter(Boolean),...(school?['Pengurusan Kelas','Pengurusan Aliran']:[]),...f.committees])].sort();
      const check=(kind,value,title,checked)=>`<label class="dg-check"><input type="checkbox" data-dg-role-filter="${kind}" value="${dgEsc(value)}" ${checked?'checked':''}><span>${dgEsc(title)}</span></label>`;
      el('dgRoleCommitteeChoices').innerHTML=committees.map(x=>check('committee',x,x,f.committees.has(x))).join('')||'<p class="dg-help">Tiada bahagian kecil pada sesi ini.</p>';
      const roleRows=sectionRows.filter(r=>!f.committees.size||[...f.committees].some(x=>norm(x)===norm(r.Nama_Jawatankuasa)));
      const titles=new Map();const add=x=>{x=String(x||'').trim();if(x&&!titles.has(norm(x)))titles.set(norm(x),x);};
      roleRows.forEach(r=>add(r.Peranan));
      if(school&&(!f.committees.size||f.committees.has('Pengurusan Kelas'))) ['Guru Kelas','Guru Pembantu'].forEach(add);
      if(school&&(!f.committees.size||f.committees.has('Pengurusan Aliran')))add('Penyelaras Aliran');
      if(!f.induk)['Guru Kelas','Ketua Panitia'].forEach(add);
      f.roles.forEach(add);const q=norm(el('dgRoleSearch').value);
      el('dgRoleChoices').innerHTML=[...titles.entries()].sort((a,b)=>a[1].localeCompare(b[1],'ms')).filter(([k])=>!q||k.includes(q)||f.roles.has(k)).map(([k,x])=>check('role',x,x,f.roles.has(k))).join('')||'<p class="dg-help">Tiada peranan sepadan.</p>';
      el('dgRoleYearChoices').innerHTML=[0,1,2,3,4,5,6].map(y=>check('year',y,y===0?'Prasekolah':'Tahun '+y,f.years.has(y))).join('');
      const classes=DG_CATALOG.classes||[];el('dgRoleClassChoices').innerHTML=classes.filter(c=>!f.years.size||f.years.has(c.year)||f.classes.has(c.id)).map(c=>check('class',c.id,c.name,f.classes.has(c.id))).concat([...f.classes].filter(id=>!classes.some(c=>c.id===id)).map(id=>check('class',id,id+' (tiada dalam Master)',true))).join('');
      el('dgRoleScope').classList.toggle('hidden',!school&&!f.years.size&&!f.classes.size);
      el('dgRoleNote').textContent=f.warning||(el('dgSesi').value!=='SEMUA'&&el('dgSesi').value!==year?'Tukar sesi sekolah di header dahulu.':DG_CATALOG.roleFilter!==3?'Backend Manual Dynamic R2 belum disahkan.':'Gabungan pilihan: ATAU dalam senarai yang sama, DAN antara bahagian, peranan, tahun dan kelas.');
    }
    window.dgRoleChange=function(e){const t=e.target,k=t?.dataset?.dgRoleFilter,f=DG_ROLE;if(!k)return;
      f.legacy='';f.warning='';const toggle=(s,v)=>t.checked?s.add(v):s.delete(v);
      if(k==='induk'){f.induk=t.value;f.committees.clear();f.roles.clear();f.years.clear();f.classes.clear();}
      if(k==='committee'){toggle(f.committees,t.value);f.roles.clear();}
      if(k==='role'){if(t.checked)f.roles.set(dgJkNorm(t.value),t.value);else f.roles.delete(dgJkNorm(t.value));}
      if(k==='year')toggle(f.years,Number(t.value));
      if(k==='stage')f.years=new Set(t.value==='1'?[1,2,3]:t.value==='2'?[4,5,6]:[]);
      if(k==='class')toggle(f.classes,t.value);
      if(k==='allClasses')f.classes.clear();
      if(k==='year'||k==='stage')for(const id of [...f.classes]){const c=DG_CATALOG.classes.find(x=>x.id===id);if(c&&f.years.size&&!f.years.has(c.year))f.classes.delete(id);}
      dgRoleRender();
    };
    function dgRoleValue(){const f=DG_ROLE,session=document.getElementById('dgSesi').value;
      if(f.warning||!f.roles.size)throw Error('Pilih sekurang-kurangnya satu peranan.');
      if(f.legacy)return f.legacy;
      if(DG_CATALOG.roleFilter!==3)throw Error('Backend Manual Dynamic R2 belum tersedia.');
      if(session!=='SEMUA'&&session!==manualV3Year())throw Error('Tukar sesi sekolah dahulu.');
      if((f.years.size||f.classes.size)&&f.induk!=='Pengurusan Sekolah')throw Error('Penapis kelas dan tahun untuk Pengurusan Sekolah.');
      if(f.classes.size&&f.years.size&&DG_CATALOG.classes.some(c=>f.classes.has(c.id)&&!f.years.has(c.year)))throw Error('Kelas khusus mesti berada dalam tahun yang dipilih.');
      if(f.classes.size&&[...f.roles.keys()].includes('penyelaras aliran'))throw Error('Penyelaras Aliran hanya boleh ditapis mengikut tahun/tahap, bukan kelas khusus.');
      if(f.years.size||f.classes.size){if([...f.roles.keys()].some(x=>!['guru kelas','guru pembantu','penyelaras aliran'].includes(x)))throw Error('Penapis kelas/tahun hanya untuk Guru Kelas, Guru Pembantu dan Penyelaras Aliran.');}
      return JSON.stringify({v:3,induk:f.induk?[f.induk]:[],committees:[...f.committees],roles:[...f.roles.values()],years:[...f.years],classes:[...f.classes]});
    }
    function dgJkNorm(v){return String(v??'').trim().toLowerCase();}
    function dgJkInit(raw=''){
      DG_JK={ids:new Set(),roles:new Map(),warning:''};
      for(const id of ['dgJkCommitteeSearch','dgJkRoleSearch','dgJkRoleCustom']){
        const el=document.getElementById(id);if(el)el.value='';
      }
      if(!raw)return;
      try{
        const f=JSON.parse(raw);
        if(f.v!==1||!Array.isArray(f.committeeIds)||!Array.isArray(f.roles))throw Error('format');
        DG_JK.ids=new Set(f.committeeIds.map(x=>String(x).trim().toUpperCase()).filter(Boolean));
        for(const title of f.roles){if(typeof title!=='string'||!title.trim())throw Error('jawatan');DG_JK.roles.set(dgJkNorm(title),title.trim());}
      }catch(e){DG_JK={ids:new Set(),roles:new Map(),warning:'Penapis tidak dapat dibaca. Pilih semula JK dan jawatan sebelum menyimpan.'};}
    }
    function dgJkCatalog(){
      const map=new Map(),counts=new Map(),names=new Map();
      for(const j of ALL_JAWATANKUASA){
        const id=String(j.ID_Tugasan??'').trim().toUpperCase(),name=String(j.Nama_Jawatankuasa??'').trim();
        if(!/^TGS[A-Z0-9_-]{1,24}$/i.test(id)||!name)continue;
        counts.set(id,(counts.get(id)||0)+1);names.set(dgJkNorm(name),(names.get(dgJkNorm(name))||0)+1);
        if(!map.has(id))map.set(id,{id,name,category:String(j.Kategori_Pengurusan??'').trim()});
      }
      return [...map.values()].map(j=>({...j,ambiguous:counts.get(j.id)!==1||names.get(dgJkNorm(j.name))!==1})).sort((a,b)=>a.category.localeCompare(b.category,'ms')||a.name.localeCompare(b.name,'ms'));
    }
    function dgJkCheckbox(kind,value,title,checked,sub=''){
      return '<label class="dg-check"><input type="checkbox" data-dg-jk-filter="'+dgEsc(kind)+'" value="'+dgEsc(value)+'" '+(checked?'checked':'')+'><span>'+dgEsc(title)+(sub?'<small>'+dgEsc(sub)+'</small>':'')+'</span></label>';
    }
    function dgJkRender(){
      const el=id=>document.getElementById(id);
      if(!el('dgJkFilter')||el('dgSource')?.value!=='JAWATAN_JK')return;
      const year=manualV3Year(),session=el('dgSesi')?.value||year,mismatch=session!=='SEMUA'&&session!==year;
      const catalog=dgJkCatalog(),byId=new Map(catalog.map(j=>[j.id,j])),selected=[...DG_JK.ids];
      const chosen=new Set(selected.filter(id=>byId.has(id)&&!byId.get(id).ambiguous).map(id=>dgJkNorm(byId.get(id).name)));
      const cq=dgJkNorm(el('dgJkCommitteeSearch')?.value),rq=dgJkNorm(el('dgJkRoleSearch')?.value);
      const unknown=selected.filter(id=>!byId.has(id)||byId.get(id).ambiguous);
      const choices=catalog.filter(j=>!cq||dgJkNorm(j.name+' '+j.category+' '+j.id).includes(cq)||DG_JK.ids.has(j.id));
      el('dgJkCommitteeChoices').innerHTML=mismatch?'<p class="dg-help">Tukar Sesi Sekolah di header kepada '+dgEsc(session)+' untuk memilih JK sesi itu.</p>':choices.filter(j=>!j.ambiguous).map(j=>dgJkCheckbox('committee',j.id,j.name,DG_JK.ids.has(j.id),j.category+' · '+j.id)).concat(unknown.map(id=>dgJkCheckbox('committee',id,id+' (rujukan tidak sah dalam sesi ini)',true))).join('')||'<p class="dg-help">Tiada jawatankuasa yang sepadan.</p>';
      const titles=new Map();
      const add=(v)=>{const title=String(v??'').trim(),key=dgJkNorm(title);if(key&&!titles.has(key))titles.set(key,title);};
      // Read role labels from real assignments in the current session, including historical titles.
      for(const r of ALL_PERANAN)if(String(r.Tahun)===year&&chosen.has(dgJkNorm(r.Nama_Jawatankuasa)))add(r.Peranan);
      for(const [key,title] of DG_JK.roles)if(!titles.has(key))titles.set(key,title);
      const titlesSorted=[...titles.entries()].sort((a,b)=>a[1].localeCompare(b[1],'ms'));
      el('dgJkRoleChoices').innerHTML=titlesSorted.filter(([k,v])=>!rq||k.includes(rq)||DG_JK.roles.has(k)).map(([key,title])=>dgJkCheckbox('role',title,title,DG_JK.roles.has(key))).join('')||'<p class="dg-help">Pilih JK dahulu atau tambah nama jawatan tepat jika belum ada pelantikan.</p>';
      el('dgJkCommitteeSummary').textContent=selected.length?selected.length+' jawatankuasa dipilih':'Pilih jawatankuasa';
      el('dgJkRoleSummary').textContent=DG_JK.roles.size?DG_JK.roles.size+' jawatan dipilih':'Pilih jawatan';
      el('dgJkNote').textContent=mismatch?'Sesi borang tidak sepadan dengan katalog '+year+'. Tukar sesi sekolah dahulu.':DG_JK.warning||(unknown.length?'Ada pilihan JK tidak ditemui atau tidak unik dalam sesi '+year+'. Semak/pilih semula sebelum menyimpan.':session==='SEMUA'?'Pilihan menggunakan ID JK sesi '+year+'; hanya ID yang wujud dalam setiap sesi akan dipadankan.':'Sumber sesi '+year+' · tanpa jadual waktu.');
    }
    window.dgJkSessionChange=function(){dgJkRender();dgRoleRender();};
    window.dgJkChange=function(event){
      const target=event.target,kind=target?.dataset?.dgJkFilter;if(!kind)return;
      if(kind==='committee'){
        const id=String(target.value).trim().toUpperCase();
        if(target.checked)DG_JK.ids.add(id);else DG_JK.ids.delete(id);
      }else if(kind==='role'){
        const title=String(target.value).trim(),key=dgJkNorm(title);
        if(target.checked)DG_JK.roles.set(key,title);else DG_JK.roles.delete(key);
      }
      DG_JK.warning='';dgJkRender();
    };
    window.dgJkAddRole=function(){
      const input=document.getElementById('dgJkRoleCustom'),title=String(input?.value||'').trim();
      if(!title||title.length>120||title==='*'||/^[=+@-]|[<>\x00-\x1f]/.test(title)){Swal.fire('Nama jawatan tidak sah','Isi gelaran jawatan tepat, maksimum 120 aksara.','warning');return;}
      DG_JK.roles.set(dgJkNorm(title),title);input.value='';DG_JK.warning='';dgJkRender();
    };
    function dgJkValue(){
      const year=manualV3Year(),session=document.getElementById('dgSesi')?.value||year;
      if(session!=='SEMUA'&&session!==year)throw Error('Tukar Sesi Sekolah di header kepada '+session+' dahulu.');
      if(!DG_JK.ids.size||!DG_JK.roles.size)throw Error('Pilih sekurang-kurangnya satu jawatankuasa dan satu jawatan.');
      if(DG_JK.ids.size>250||DG_JK.roles.size>150)throw Error('Terlalu banyak pilihan jawatankuasa atau jawatan.');
      const valid=new Set(dgJkCatalog().filter(x=>!x.ambiguous).map(x=>x.id));
      if([...DG_JK.ids].some(id=>!valid.has(id)))throw Error('Ada ID jawatankuasa tidak sah dalam sesi '+year+'. Pilih semula.');
      return JSON.stringify({v:1,committeeIds:[...DG_JK.ids].sort(),roles:[...DG_JK.roles.values()].sort((a,b)=>a.localeCompare(b,'ms'))});
    }
    function dgSyncDropdownGroups(){
      SPECIAL_GROUPS.splice(0,SPECIAL_GROUPS.length,...ALL_DYNAMIC_GROUPS
        .filter(g=>String(g.Status||'').toLowerCase()==='aktif' && (g.Sesi==='SEMUA'||String(g.Sesi)===manualV3Year()))
        .map(g=>({ID_Staf:g.ID_Kumpulan,Nama_Penuh:g.Nama_Kumpulan})));
    }
    function dgSelected(el){return [...(el?.selectedOptions||[])].map(o=>o.value).filter(Boolean);}
    function dgSetSelected(id,values){const el=document.getElementById(id),wanted=new Set(String(values||'').split(/[|,;\n]/).map(x=>x.trim()));if(el)[...el.options].forEach(opt=>opt.selected=wanted.has(opt.value));}
    function dgOptions(){
      const id=DG_EDIT_ID;
      const groups=ALL_DYNAMIC_GROUPS.filter(g=>g.ID_Kumpulan!==id&&(g.Sesi==='SEMUA'||String(g.Sesi)===manualV3Year()));
      for(const key of ['dgRefs','dgExcludeRefs']){
        const el=document.getElementById(key);if(!el)continue;
        const selected=dgSelected(el);el.innerHTML=groups.map(g=>`<option value="${dgEsc(g.ID_Kumpulan)}">${dgEsc(mpTitle(g.Nama_Kumpulan))} (${dgEsc(g.ID_Kumpulan)})</option>`).join('');dgSetSelected(key,selected.join('|'));
      }
      const staf=ALL_STAF.filter(g=>String(g.Status||'').trim().toLowerCase()==='aktif').sort((a,b)=>String(a.Nama_Penuh||'').localeCompare(String(b.Nama_Penuh||''),'ms'));
      for(const key of ['dgManualAdd','dgManualExclude']){
        const el=document.getElementById(key);if(!el)continue;const selected=dgSelected(el);
        el.innerHTML=staf.map(g=>`<option value="${dgEsc(g.ID_Staf)}">${dgEsc(g.Nama_Penuh)} (${dgEsc(g.Kategori_Staf)})</option>`).join('');dgSetSelected(key,selected.join('|'));
      }
    }
    function dgRender(){
      const list=document.getElementById('dgGroupList');if(!list)return;
      document.getElementById('dgSetupBtn')?.classList.toggle('hidden',DG_SETUP);
      const deleteBtn=document.getElementById('dgDeleteBtn');
      if(deleteBtn){
        const selected=ALL_DYNAMIC_GROUPS.find(g=>g.ID_Kumpulan===DG_EDIT_ID);
        deleteBtn.hidden=!DG_SETUP||!selected||/^GRP00[1-6]$/.test(DG_EDIT_ID);
      }
      document.getElementById('dgSetupNote').textContent=DG_SETUP?
        'Definisi kumpulan disimpan dalam Tetapan_Kumpulan_Dinamik (Google Sheets).':
        'Sheet tetapan belum diwujudkan. Klik Sediakan Tetapan sebelum menyimpan.';
      dgSyncDropdownGroups();
      const all=ALL_DYNAMIC_GROUPS.filter(g=>g.Sesi==='SEMUA'||String(g.Sesi)===manualV3Year());
      const eligible=all.filter(g=>/^GRP\d{3,}$/.test(g.ID_Kumpulan)&&!/^GRP00[1-6]$/.test(g.ID_Kumpulan));
      for(const id of DG_BULK_SELECTED.keys())if(!eligible.some(g=>g.ID_Kumpulan===id))DG_BULK_SELECTED.delete(id);
      list.innerHTML=all.length?all.map(g=>`<div class="dg-compact-row ${g.ID_Kumpulan===DG_EDIT_ID?'dg-selected':''}">
        <input type="checkbox" aria-label="Pilih ${dgEsc(g.Nama_Kumpulan)}" data-dg-id="${dgEsc(g.ID_Kumpulan)}" ${DG_BULK_SELECTED.has(g.ID_Kumpulan)?'checked':''} ${!DG_SETUP||!eligible.includes(g)||DG_DELETE_BUSY?'disabled':''} onchange="dgBulkToggle(this)">
        <button type="button" class="dg-compact-name" data-dg-id="${dgEsc(g.ID_Kumpulan)}" onclick="dgEdit(this.dataset.dgId)"><span>${dgEsc(mpTitle(g.Nama_Kumpulan))}</span><small>${dgEsc(g.ID_Kumpulan)} · ${dgEsc(g.Status)}</small></button></div>`).join(''):
        '<p class="text-xs text-slate-500">Tiada kumpulan untuk sesi ini.</p>';
      dgBulkCount();
      dgOptions();dgJkRender();
      const date=document.getElementById('dgPreviewDate'), year=manualV3Year();
      if(date && (!date.value || date.value.slice(0,4)!==year)){
        date.value=v737StatsDate(year);
      }
    }
    window.dgNew=function(){
      ++DG_PREVIEW_SEQ;DG_EDIT_ID='';DG_EXPECTED_TS='';dgScheduleInit();dgJkInit();dgRoleInit();
      for(const k of ['Name','Condition','Start','End','ExcludeCategory'])document.getElementById('dg'+k).value='';
      document.getElementById('dgSesi').value=manualV3Year();
      document.getElementById('dgStatus').value='Aktif';document.getElementById('dgSource').value='SEMUA_GURU';
      for(const key of ['dgRefs','dgExcludeRefs','dgManualAdd','dgManualExclude'])dgSetSelected(key,'');
      document.getElementById('dgFormTitle').textContent='Cipta Kumpulan Baharu';
      document.getElementById('dgPreviewResult').textContent='Pilih kriteria dan klik Semak Ahli sebelum simpan.';
      dgSourceChange();dgRender();
    };
    window.dgEdit=function(id){
      const g=ALL_DYNAMIC_GROUPS.find(x=>x.ID_Kumpulan===id);if(!g)return;
      ++DG_PREVIEW_SEQ;document.getElementById('dgPreviewResult').textContent='Klik Semak Ahli untuk pratonton kriteria semasa.';
      DG_EDIT_ID=id;DG_EXPECTED_TS=String(g.Timestamp_Kemaskini||'');dgScheduleInit(g.Jenis_Sumber==='JADUAL_SUBJEK'?g.Nilai_Syarat:'');dgJkInit(g.Jenis_Sumber==='JAWATAN_JK'?g.Nilai_Syarat:'');dgRoleInit(g.Jenis_Sumber==='PERANAN'?g.Nilai_Syarat:'');
      const m={Name:mpTitle(g.Nama_Kumpulan),Condition:g.Jenis_Sumber==='JAWATAN_JK'?'':g.Nilai_Syarat,Start:g.Tarikh_Mula,End:g.Tarikh_Tamat,ExcludeCategory:g.Kecuali_Kategori,
        Sesi:g.Sesi,Status:g.Status,Source:g.Jenis_Sumber};
      Object.entries(m).forEach(([k,v])=>{const el=document.getElementById('dg'+k);if(el)el.value=String(v||'');});
      dgOptions();dgSetSelected('dgRefs',g.Kumpulan_Rujukan);dgSetSelected('dgExcludeRefs',g.Kumpulan_Dikecualikan);
      dgSetSelected('dgManualAdd',g.Tambah_ID_Staf);dgSetSelected('dgManualExclude',g.Kecuali_ID_Staf);
      document.getElementById('dgFormTitle').textContent='Kemaskini '+mpTitle(g.Nama_Kumpulan)+' · '+id;
      dgSourceChange();dgRender();
    };
    window.dgSourceChange=function(){
      const kind=document.getElementById('dgSource')?.value||'';
      const condition=document.getElementById('dgCondition');const wrap=document.getElementById('dgConditionWrap');
      if(!condition||!wrap)return;
      wrap.classList.toggle('hidden',['SEMUA_GURU','GABUNGAN','MANUAL','JADUAL_SUBJEK','JAWATAN_JK','PERANAN'].includes(kind));
      document.getElementById('dgScheduleFilter')?.classList.toggle('hidden',kind!=='JADUAL_SUBJEK');
      if(kind==='JADUAL_SUBJEK')dgScheduleRender();
      document.getElementById('dgJkFilter')?.classList.toggle('hidden',kind!=='JAWATAN_JK');
      if(kind==='JAWATAN_JK')dgJkRender();
      document.getElementById('dgRoleFilter')?.classList.toggle('hidden',kind!=='PERANAN');
      if(kind==='PERANAN')dgRoleRender();
      const hints=document.getElementById('dgConditionHints');
      let values=[];
      if(kind==='KATEGORI_STAF')values=[...new Set(ALL_STAF.map(x=>x.Kategori_Staf).filter(Boolean))];
      if(kind==='PERANAN')values=[];
      if(kind==='JAWATANKUASA')values=[...new Set(ALL_JAWATANKUASA.map(x=>x.Nama_Jawatankuasa).filter(Boolean)),'Pengurusan Kelas'];
      hints.innerHTML=values.map(v=>`<option value="${dgEsc(v)}"></option>`).join('');
      condition.placeholder=kind==='JADUAL_SUBJEK'?'Contoh: PMZ':kind==='PERANAN'?'Contoh: Guru Kelas':kind==='KATEGORI_STAF'?'Contoh: Guru Akademik | Guru BNK':'Contoh: Panitia Muzik';
    };
    window.dgSetup=async function(){
      const confirm=await Swal.fire({title:'Sediakan helaian kumpulan?',text:'Hanya dua sheet baharu akan disediakan. Enam kumpulan sedia ada dipindahkan sebagai definisi awal.',icon:'question',showCancelButton:true,confirmButtonText:'Sediakan',cancelButtonText:'Batal'});
      if(!confirm.isConfirmed)return;
      showLoader('Menyediakan kumpulan dinamik…');
      try{const r=await postToBackend({action:'fiDynamicSetup',data:{}});if(!r.success)throw Error(r.error||'Gagal');DG_SETUP=true;ALL_DYNAMIC_GROUPS=r.data||[];dgRender();dgNew();Swal.fire('Berjaya',r.message||'Kumpulan tersedia','success');}
      catch(err){Swal.fire('Ralat',String(err.message||err),'error');}finally{hideLoader();}
    };
    function dgCollect(){
      const get=k=>document.getElementById('dg'+k)?.value||'';
      const data={ID_Kumpulan:DG_EDIT_ID,Expected_Timestamp:DG_EXPECTED_TS,Nama_Kumpulan:get('Name').trim(),Sesi:get('Sesi'),Status:get('Status'),Jenis_Sumber:get('Source'),Nilai_Syarat:get('Condition').trim(),
        Tarikh_Mula:get('Start'),Tarikh_Tamat:get('End'),Kumpulan_Rujukan:dgSelected(document.getElementById('dgRefs')).join('|'),
        Kumpulan_Dikecualikan:dgSelected(document.getElementById('dgExcludeRefs')).join('|'),
        Tambah_ID_Staf:dgSelected(document.getElementById('dgManualAdd')).join('|'),
        Kecuali_ID_Staf:dgSelected(document.getElementById('dgManualExclude')).join('|'),Kecuali_Kategori:get('ExcludeCategory')};
      if(data.Jenis_Sumber==='JADUAL_SUBJEK')data.Nilai_Syarat=dgScheduleValue();
      if(data.Jenis_Sumber==='PERANAN')data.Nilai_Syarat=dgRoleValue();
      if(data.Jenis_Sumber==='JAWATAN_JK'){data.Nilai_Syarat=dgJkValue();data.Reference_Sesi=manualV3Year();}
      const prior=ALL_DYNAMIC_GROUPS.find(g=>g.ID_Kumpulan===DG_EDIT_ID);
      if(prior&&mpTitle(prior.Nama_Kumpulan)===mpTitle(data.Nama_Kumpulan))data.Nama_Kumpulan=prior.Nama_Kumpulan;
      if(!data.Nama_Kumpulan)throw Error('Sila isi nama kumpulan.');
      return data;
    }
    let DG_BULK_BUSY=false;
    window.dgBulkSubjects=async function(){
      if(DG_BULK_BUSY)return;
      if(!DG_SETUP||!DG_CATALOG.core){Swal.fire('Belum tersedia','Sediakan tetapan kumpulan dan jadual rasmi dahulu.','warning');return;}
      const year=manualV3Year(),date=document.getElementById('dgPreviewDate')?.value;
      if(!date||date.slice(0,4)!==year){Swal.fire('Semak tarikh','Pilih tarikh jadual rasmi dalam sesi ini.','warning');return;}
      DG_BULK_BUSY=true;const button=document.getElementById('dgBulkSubjectsBtn');if(button)button.disabled=true;
      let loading=false,committed=false;
      try{
        const c=await Swal.fire({title:'Jana semua kumpulan mata pelajaran?',text:'Jadual rasmi pada '+date+' · sesi '+year+'. Kumpulan sedia ada dilangkau. Draf borang kumpulan semasa tidak disimpan oleh operasi ini.',icon:'question',showCancelButton:true,confirmButtonText:'Jana dan Simpan',cancelButtonText:'Batal'});
        if(!c.isConfirmed||manualV3Year()!==year)return;
        showLoader('Menjana kumpulan mata pelajaran…');loading=true;
        const r=await postToBackend({action:'fiDynamicSave',data:{bulkSubjects:true,sesi:year,tarikh:date}});
        if(!r?.success||r.bulkSubjects!==true||!Array.isArray(r.data))throw Error(r?.error||'Respons tidak dapat disahkan. Semak senarai rasmi sebelum mencuba semula.');
        committed=true;
        if(manualV3Year()===year){ALL_DYNAMIC_GROUPS=r.data;DG_SETUP=true;dgRender();populateDropdownGuru();window.v8PreloadWorkspace(year,true).catch(e=>console.warn('[Manual Bulk]',e));}
        hideLoader();loading=false;
        await Swal.fire('Berjaya',r.created+' kumpulan baharu; '+r.skipped.length+' dilangkau (termasuk kumpulan sedia ada atau tidak aktif).','success');
      }catch(e){if(loading){hideLoader();loading=false;}await Swal.fire(committed?'Disimpan — semak paparan':'Semak status simpanan',String(e.message||e),'warning');}
      finally{if(loading)hideLoader();DG_BULK_BUSY=false;if(button)button.disabled=false;}
    };
    window.dgSave=async function(){
      if(!DG_SETUP){Swal.fire('Belum disediakan','Sila tekan Sediakan Tetapan dalam Sheets dahulu.','warning');return;}
      let data;try{data=dgCollect();}catch(e){Swal.fire('Semak tetapan',String(e.message||e),'warning');return;}
      const confirm=await Swal.fire({title:'Simpan kumpulan dinamik?',text:'Perubahan definisi akan mempengaruhi senarai ahli semasa apabila modul lain menggunakan kumpulan ini.',showCancelButton:true,icon:'warning',confirmButtonText:'Simpan',cancelButtonText:'Batal'});
      if(!confirm.isConfirmed)return;
      showLoader('Menyimpan tetapan kumpulan…');
      try{const r=await postToBackend({action:'fiDynamicSave',data});if(!r.success)throw Error(r.error||'Gagal menyimpan');
        const list=await postToBackend({action:'fiDynamicList',data:{}});if(!list.success)throw Error(list.error||'Gagal menyegarkan senarai');
        ALL_DYNAMIC_GROUPS=list.data||[];DG_SETUP=!!list.setup;dgEdit(r.id);dgSyncDropdownGroups();populateDropdownGuru();
        Swal.fire('Berjaya','Kumpulan disimpan. Keahlian dikira daripada sumber rasmi apabila diperlukan.','success');
      }catch(e){Swal.fire('Gagal Simpan',String(e.message||e),'error');}finally{hideLoader();}
    };
    function dgBulkCount(){const b=document.getElementById('dgBulkDeleteBtn');if(b){b.disabled=DG_DELETE_BUSY||!DG_SETUP||!DG_BULK_SELECTED.size;b.textContent='Padam Terpilih ('+DG_BULK_SELECTED.size+')';}}
    window.dgBulkToggle=function(el){const g=ALL_DYNAMIC_GROUPS.find(x=>x.ID_Kumpulan===el.dataset.dgId);if(!g||DG_DELETE_BUSY||!DG_SETUP||!/^GRP\d{3,}$/.test(g.ID_Kumpulan)||/^GRP00[1-6]$/.test(g.ID_Kumpulan))return;if(el.checked)DG_BULK_SELECTED.set(g.ID_Kumpulan,String(g.Timestamp_Kemaskini||''));else DG_BULK_SELECTED.delete(g.ID_Kumpulan);dgBulkCount();};
    window.dgBulkDelete=async function(){
      if(DG_DELETE_BUSY||!DG_SETUP||!DG_BULK_SELECTED.size)return;
      if(MP_DRAFTS.size||MP_REMOVALS.size||MP_EDIT)return Swal.fire('Simpan draf dahulu','Selesaikan draf jawatankuasa sebelum memadam kumpulan.','warning');
      DG_DELETE_BUSY=true;dgBulkCount();
      const selected=[...DG_BULK_SELECTED.entries()],done=[],blocked=[];let uncertain=false,refreshError='';
      try{
        const ans=await Swal.fire({title:'Padam '+selected.length+' kumpulan?',text:'Hanya kumpulan yang lulus semakan rekod rasmi boleh dipadam. Operasi tidak atomik; kumpulan yang disekat kekal.',icon:'warning',showCancelButton:true,confirmButtonText:'Padam Terpilih',cancelButtonText:'Batal'});
        if(!ans.isConfirmed)return;
        showLoader('Memadam kumpulan terpilih…');
        for(const [id,ts] of selected){
          try{const res=await postToBackend({action:'fiDynamicDelete',data:{ID_Kumpulan:id,Expected_Timestamp:ts,confirmed:true}});
            if(res?.success){done.push(id);DG_BULK_SELECTED.delete(id);ALL_DYNAMIC_GROUPS=ALL_DYNAMIC_GROUPS.filter(g=>g.ID_Kumpulan!==id);if(res.warning)blocked.push(id+': '+res.warning);}
            else if(res?.success===false){blocked.push(id+': '+(res.error||'Ditolak'));}
            else{uncertain=true;blocked.push(id+': Status tidak pasti.');break;}
          }catch(e){uncertain=true;blocked.push(id+': '+String(e.message||e));break;}
        }
        try{const list=await postToBackend({action:'fiDynamicList',data:{}});if(!list?.success)throw Error(list?.error||'Gagal muat semula');ALL_DYNAMIC_GROUPS=list.data||[];DG_SETUP=!!list.setup;}catch(e){refreshError=String(e.message||e);}
        DG_BULK_SELECTED.clear();if(!ALL_DYNAMIC_GROUPS.some(g=>g.ID_Kumpulan===DG_EDIT_ID))dgNew();else dgRender();populateDropdownGuru();
      }finally{DG_DELETE_BUSY=false;hideLoader();dgRender();}
      await Swal.fire({title:'Padam selesai: '+done.length+'/'+selected.length,text:[...blocked,uncertain?'Operasi dihentikan. Semak senarai sebelum cuba lagi.':'',refreshError?'Muat semula data: '+refreshError:''].filter(Boolean).join(' | ')||'Kumpulan terpilih dipadam.',icon:blocked.length||refreshError?'warning':'success'});
    };
    window.dgDelete=async function(){
      const group=ALL_DYNAMIC_GROUPS.find(g=>g.ID_Kumpulan===DG_EDIT_ID);
      if(!DG_SETUP||!group||/^GRP00[1-6]$/.test(group.ID_Kumpulan)){Swal.fire('Tidak boleh padam','Pilih kumpulan ciptaan sendiri yang sudah disimpan.','warning');return;}
      const id=String(group.ID_Kumpulan),timestamp=DG_EXPECTED_TS;
      const confirm=await Swal.fire({title:'Padam kumpulan?',text:group.Nama_Kumpulan+' ('+id+') akan dikeluarkan daripada senarai jika belum mempunyai pelantikan, sejarah atau rujukan lain. Definisi asal disimpan dalam log.',icon:'warning',showCancelButton:true,confirmButtonText:'Ya, Padam',cancelButtonText:'Batal',confirmButtonColor:'#be123c'});
      if(!confirm.isConfirmed||DG_EDIT_ID!==id)return;
      const button=document.getElementById('dgDeleteBtn');if(button)button.disabled=true;
      showLoader('Memadam tetapan kumpulan…');
      let deleted=false;
      try{
        const r=await postToBackend({action:'fiDynamicDelete',data:{ID_Kumpulan:id,Expected_Timestamp:timestamp,confirmed:true}});
        if(!r?.success)throw Error(r?.error||'Gagal padam.');
        deleted=true;
        ALL_DYNAMIC_GROUPS=ALL_DYNAMIC_GROUPS.filter(g=>g.ID_Kumpulan!==id);
        dgNew();dgSyncDropdownGroups();populateDropdownGuru();
        const list=await postToBackend({action:'fiDynamicList',data:{}});
        if(!list?.success)throw Error(list?.error||'Gagal menyegarkan senarai.');
        ALL_DYNAMIC_GROUPS=list.data||[];DG_SETUP=!!list.setup;dgRender();populateDropdownGuru();
        Swal.fire(r.warning?'Padam selesai dengan catatan':'Berjaya',r.warning||r.message||'Kumpulan dipadam.',r.warning?'warning':'success');
      }catch(e){Swal.fire(deleted?'Kumpulan dipadam — muat semula paparan':'Tidak dapat padam',String(e.message||e),'warning');}
      finally{if(button)button.disabled=false;hideLoader();}
    };
    window.dgPreview=async function(){
      let draft;try{draft=dgCollect();}catch(e){Swal.fire('Semak tetapan',String(e.message||e),'warning');return;}
      if(DG_CATALOG.roleFilter!==3){Swal.fire('Backend belum tersedia','Pasang backend Manual Dynamic R2 dahulu.','warning');return;}
      const requestId=++DG_PREVIEW_SEQ;const editId=DG_EDIT_ID;const signature=JSON.stringify(draft);
      const yr=manualV3Year(),date=document.getElementById('dgPreviewDate')?.value;
      if(!date||date.slice(0,4)!==yr){Swal.fire('Tarikh tidak sepadan','Tarikh pratonton mesti dalam sesi '+yr+'.','warning');return;}
      const box=document.getElementById('dgPreviewResult');box.textContent='Mendapatkan ahli…';
      try{
        const r=await postToBackend({action:'fiDynamicPreview',data:{id:editId,sesi:yr,tarikh:date,draft}});
        if(requestId!==DG_PREVIEW_SEQ||editId!==DG_EDIT_ID||yr!==manualV3Year())return;
        let same=false;try{same=date===document.getElementById('dgPreviewDate')?.value&&signature===JSON.stringify(dgCollect());}catch(e){}
        if(!same){box.textContent='Kriteria berubah. Klik Semak Ahli semula.';return;}
        if(!r.success)throw Error(r.error||'Gagal');
        if(r.rasmi!==false)throw Error('Backend tidak mengesahkan pratonton draf. Muat semula versi Manual Pengurusan.');
        const source=r.jadual?'<div class="dg-preview-source"><strong>Jadual waktu rasmi</strong> · '+dgEsc(r.jadual.version)+' · Berkuat kuasa '+dgEsc(r.jadual.effective)+'</div>':'';
        const note=(r.catatan||[]).map(x=>`<p class="dg-warning">${dgEsc(x)}</p>`).join('');
        box.innerHTML=`<p class="font-extrabold mb-3">${r.jumlah} ahli bagi ${dgEsc(date)} ${r.rasmi===false?'· PRATONTON BELUM RASMI':''}</p>${source}${note}`+
          (r.members?.length?`<div class="dg-member-grid">${r.members.map(m=>`<div class="dg-member"><b>${dgEsc(m.Nama_Penuh)}</b><small>${dgEsc(m.ID_Staf)} · ${dgEsc(m.Kategori_Staf)}</small></div>`).join('')}</div>`:'<p>Tiada ahli yang memenuhi syarat pada tarikh ini.</p>');
      }catch(e){if(requestId===DG_PREVIEW_SEQ&&editId===DG_EDIT_ID&&yr===manualV3Year())box.textContent=String(e.message||e);}
    };

    async function fetchMasterStafData(options) {
      showLoader('Menyediakan maklumat pengurusan terkini…');
      try {
        const year=manualV3Year();
        const res = await postToBackend({ action: 'getManualV2Data' });
        if(String(res?.sesiJk||'')!==year && res?.success)throw Error('Backend V7.3 belum diterbitkan atau sesi tidak sepadan.');
        if(manualV3Year()!==year)throw Error('Sesi telah berubah. Muat semula.');

        if (res && res.success) {
          MANUAL73_LOADED_YEAR=year;
          MP_BACKEND_READY=res.manualJkBatchBuild==='MP-JK-DRAF-R1';
          ALL_STAF = res.staf || [];
          ALL_LOKASI = res.lokasi || [];
          ALL_PERANAN = res.peranan || [];
          ALL_JAWATANKUASA = res.jawatankuasa || [];
          ALL_SUBJEK = res.subjek || [];
          ALL_SEKSYEN = res.seksyen || [];
          MP_ARCHIVED_JK = res.arkibJawatankuasa || [];
          ALL_KUMPULAN = res.kumpulan || [];
          ALL_TAKWIM = res.takwim || [];
          ALL_MINGGU = res.mingguSekolah || [];
          ALL_BUKU = res.kandunganBuku || [];
          ALL_DYNAMIC_GROUPS = res.kumpulanDinamik || [];
          DG_SETUP = res.kumpulanDinamikSiap === true;
          DG_CATALOG=res.kumpulanDinamikKatalog?.schema===2?res.kumpulanDinamikKatalog:{schema:0,core:false,subjects:[],classes:[]};
          V65_LABELS = Array.isArray(res.labelPaparanJk) ? res.labelPaparanJk : [];
          V66_LINKS = Array.isArray(res.rujukanSilangJk) ? res.rujukanSilangJk : [];
          dgSyncDropdownGroups();
          v4RenderCatalog();v4RenderCalendar();

        } else { throw new Error(res?.error || 'Backend tidak memulangkan data lengkap.'); }
      } catch (err) {
        hideLoader();
        await Swal.fire('Gagal Muat Data',String(err.message||err),'error');
        return false;
      }

      try {
      clearManualV3Dirty();
      refreshManualV3CommandCenter();
      renderAuditPerananV3();
      checkVacanciesReport();
      renderMasterStafTable();
      renderMasterJawatankuasaTable();
      populateDropdownGuru();
      
      hydrateStateFromPerananData();
      renderPengurusanSekolahTables();
      dgRender();
      if(options?.postSave===true && V8_AUX.year===manualV3Year() && V8_AUX.calendar===true && V8_AUX.images===true){
        // JK save does not mutate calendar or book assets. Official master is already loaded.
        // Existing epoch/cache guards protect asynchronous official analytics.
        window.v8PreloadWorkspace(manualV3Year(), true, false).catch(e=>console.warn('[Manual JK] Statistik latar belakang:',e));
      }else{
        showLoader('Menyediakan statistik, mata merit, takwim dan bahan buku…');
        await window.v8PreloadWorkspace(manualV3Year(), true, true);
      }
      return true;
      } finally { hideLoader(); }
    }

    function toggleMobileSidebar() {
      document.getElementById('sidebar').classList.toggle('hidden');
    }

    function showView(viewId, evt = null) {
      const views = ['viewDashboard', 'viewAuditPeranan', 'viewProfilStaf', 'viewPengurusanJawatankuasa', 'viewPengurusanSekolah', 'viewIndukOverview', 'viewSubJkDetail', 'viewV4Catalog', 'viewV4Order', 'viewV4Calendar', 'viewV4Print', 'viewV5BookEditor', 'viewDynamicGroups', 'viewStatistikJawatan', 'viewMeritPelantikan', 'viewV65Blank', 'viewV6DataGuard', 'viewV82TeacherPrint'];
      views.forEach(v => {
        const el = document.getElementById(v);
        if (el) el.classList.add('hidden');
      });

      document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));

      if (evt && evt.currentTarget) {
        evt.currentTarget.classList.add('active');
      }

      const activeView = document.getElementById(viewId);
      if (activeView) {
        activeView.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      const bTxt = document.getElementById('txtBreadcrumb');
      if (viewId === 'viewDashboard') bTxt.innerText = 'Dashboard Utama';
      else if (viewId === 'viewAuditPeranan') {bTxt.innerText = 'Pusat Semakan & Analitik'; renderAuditPerananV3();}
      else if (viewId === 'viewProfilStaf') bTxt.innerText = 'Profil Guru & AKP';
      else if (viewId === 'viewDynamicGroups') {bTxt.innerText='Tetapan Kumpulan Dinamik'; dgRender();dgSourceChange();}
      else if (viewId === 'viewStatistikJawatan') bTxt.innerText='Statistik Agihan Jawatan';
      else if (viewId === 'viewMeritPelantikan') bTxt.innerText='Mata Merit Pelantikan';
      else if (viewId === 'viewV82TeacherPrint') bTxt.innerText='Cetak Jawatan Guru';
      else if (viewId === 'viewV65Blank') bTxt.innerText='Borang Agihan JK (Kosong)';
      else if (viewId === 'viewV6DataGuard') bTxt.innerText='Kesihatan Data & Mod Ujian V6';
      else if (viewId === 'viewPengurusanJawatankuasa') bTxt.innerText = 'Pengurusan Master Jawatankuasa';
      else if (viewId === 'viewPengurusanSekolah') bTxt.innerText = 'Pengurusan Sekolah';
      else if (viewId === 'viewIndukOverview') bTxt.innerText = `JK Induk ${activeCategoryInduk}`;
      else if (viewId === 'viewSubJkDetail') bTxt.innerText = activeSubJkName;
      else if (viewId === 'viewV4Catalog') bTxt.innerText='Tetapan Data Induk';
      else if (viewId === 'viewV4Order') bTxt.innerText='Susunan Jawatankuasa';
      else if (viewId === 'viewV4Calendar') bTxt.innerText='Takwim';
      else if (viewId === 'viewV4Print') bTxt.innerText='Cetak Buku Manual';
      else if (viewId === 'viewV5BookEditor') bTxt.innerText='Editor Kandungan Buku';
    }

    function switchSubPengurusan(type, evt = null) {
      MANUAL_V3_ACTIVE_MODULE=type;
      ['subSecKelas', 'subSecBilik', 'subSecBertugas', 'subSecRph', 'subSecPencerapan', 'subSecSemakan'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });

      document.querySelectorAll('.sub-tab-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-rose-600', 'text-white');
        btn.classList.add('bg-slate-100', 'text-slate-700');
      });

      let targetBtn = evt ? evt.currentTarget : document.getElementById('subTab' + type.charAt(0).toUpperCase() + type.slice(1));
      if (targetBtn) {
        targetBtn.classList.add('active', 'bg-rose-600', 'text-white');
        targetBtn.classList.remove('bg-slate-100', 'text-slate-700');
      }

      const viewMap = {
        'kelas': 'subSecKelas',
        'bilik': 'subSecBilik',
        'bertugas': 'subSecBertugas',
        'rph': 'subSecRph',
        'pencerapan': 'subSecPencerapan',
        'semakan': 'subSecSemakan'
      };

      if (viewMap[type]) {
        document.getElementById(viewMap[type]).classList.remove('hidden');
      }
    }

    function renderPengurusanSekolahTables() {
      renderTableKelas();
      renderTableBilikKhas();
      renderKumpulanBertugasUI();
      renderTablePenghantaranRph();
      renderTablePencerapanPdp();
      renderTableSemakanBuku();
    }

    function getPentadbirList() {
      return ALL_STAF.filter(s => 
        ['Guru Besar', 'GPK Pentadbiran', 'GPK Hal Ehwal Murid', 'GPK Ko Kurikulum'].includes(s.Kategori_Staf) && 
        (s.Status || 'Aktif').trim().toLowerCase() === 'aktif'
      );
    }

    function getGuruTanpaPraktikalAKP() {
      const guru = ALL_STAF.filter(s => 
        s.Kategori_Staf !== 'AKP' && 
        s.Kategori_Staf !== 'Guru Praktikal' && 
        (s.Status || 'Aktif').trim().toLowerCase() === 'aktif'
      );
      return sortStafList(guru);
    }

    function renderTablePenghantaranRph() {
      const tbody = document.getElementById('tbodyPenghantaranRph');
      if (!tbody) return;

      const senaraiGuru = getGuruTanpaPraktikalAKP();
      const senaraiPentadbir = getPentadbirList();

      if (senaraiGuru.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" class="table-cell-std text-center text-slate-400 italic">Tiada rekod guru dijumpai.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      senaraiGuru.forEach((g, idx) => {
        const isGuruBesar = g.Kategori_Staf === 'Guru Besar';
        const currentPenyemak = statePenghantaranRph[g.ID_Staf] || '';

        let selectHtml = '';
        if (isGuruBesar) {
          selectHtml = `<input type="text" value="PPD (Pejabat Pendidikan Daerah)" disabled class="w-full p-2 bg-slate-200 border border-slate-300 rounded-xl font-bold text-slate-700 text-xs">`;
        } else {
          selectHtml = `<select onchange="updateStateRph('${g.ID_Staf}', this.value)" class="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold focus:border-purple-600 text-xs">`;
          selectHtml += `<option value="">-- Pilih Pentadbir Penyemak --</option>`;
          senaraiPentadbir.forEach(p => {
            selectHtml += `<option value="${p.ID_Staf}" ${p.ID_Staf === currentPenyemak ? 'selected' : ''}>${manualV3Escape(mpName(p.Nama_Penuh))} (${p.Kategori_Staf})</option>`;
          });
          selectHtml += `</select>`;
        }

        tbody.innerHTML += `
          <tr class="hover:bg-slate-50 transition">
            <td class="table-cell-std text-center font-bold text-slate-400">${idx + 1}</td>
            <td class="table-cell-std font-extrabold text-slate-800">${manualV3Escape(mpName(g.Nama_Penuh))} <span class="text-[10px] text-rose-500 font-semibold">(${g.Kategori_Staf})</span></td>
            <td class="p-2">${selectHtml}</td>
          </tr>
        `;
      });
    }

    function updateStateRph(idGuru, idPenyemak) {
      markManualV3Dirty();
      statePenghantaranRph[idGuru] = idPenyemak;
    }

    function renderTablePencerapanPdp() {
      const tbody = document.getElementById('tbodyPencerapanPdp');
      if (!tbody) return;

      const senaraiGuru = getGuruTanpaPraktikalAKP();
      const senaraiPentadbir = getPentadbirList();

      if (senaraiGuru.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="table-cell-std text-center text-slate-400 italic">Tiada rekod guru dijumpai.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      senaraiGuru.forEach((g, idx) => {
        const st = statePencerapanPdp[g.ID_Staf] || { p1: '', p2: '' };

        let opt1 = `<option value="">-- Pilih Pencerap 1 --</option>`;
        let opt2 = `<option value="">-- Pilih Pencerap 2 --</option>`;

        senaraiPentadbir.forEach(p => {
          opt1 += `<option value="${p.ID_Staf}" ${p.ID_Staf === st.p1 ? 'selected' : ''}>${manualV3Escape(mpName(p.Nama_Penuh))} (${p.Kategori_Staf})</option>`;
          opt2 += `<option value="${p.ID_Staf}" ${p.ID_Staf === st.p2 ? 'selected' : ''}>${manualV3Escape(mpName(p.Nama_Penuh))} (${p.Kategori_Staf})</option>`;
        });

        tbody.innerHTML += `
          <tr class="hover:bg-slate-50 transition">
            <td class="table-cell-std text-center font-bold text-slate-400">${idx + 1}</td>
            <td class="table-cell-std font-extrabold text-slate-800">${manualV3Escape(mpName(g.Nama_Penuh))} <span class="text-[10px] text-rose-500 font-semibold">(${g.Kategori_Staf})</span></td>
            <td class="p-2">
              <select onchange="updateStatePencerapan('${g.ID_Staf}', 'p1', this.value)" class="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold text-xs">
                ${opt1}
              </select>
            </td>
            <td class="p-2">
              <select onchange="updateStatePencerapan('${g.ID_Staf}', 'p2', this.value)" class="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold text-xs">
                ${opt2}
              </select>
            </td>
          </tr>
        `;
      });
    }

    function updateStatePencerapan(idGuru, field, idPencerap) {
      markManualV3Dirty();
      if (!statePencerapanPdp[idGuru]) statePencerapanPdp[idGuru] = { p1: '', p2: '' };
      statePencerapanPdp[idGuru][field] = idPencerap;
    }

    function v4EligibleYears(category){
      const t=String(category||'').toLowerCase().replace(/\s+/g,' ').trim();
      const years=[...t.matchAll(/tahun\s*([1-6])/g)].map(m=>Number(m[1]));
      if(years.length)return [...new Set(years)];
      if(t.includes('tahap 1')&&t.includes('tahap 2'))return [1,2,3,4,5,6];
      if(t.includes('tahap 1'))return [1,2,3];
      if(t.includes('tahap 2'))return [4,5,6];
      return [1,2,3,4,5,6];
    }
    function renderTableSemakanBuku(){
      const tbody=document.getElementById('tbodySemakanBuku');if(!tbody)return;
      const admins=getPentadbirList(),map=new Map();
      ALL_SUBJEK.filter(s=>String(s.Status||'Aktif').toLowerCase()==='aktif').forEach(s=>{
        const key=String(s.Subjek_Induk||s['Nama_Subjek / Komponen']||'').trim();if(!key)return;
        const code=String(s.Kod_Subjek||'').trim(),category=String(s.Kategori_Tahap||'').trim();
        if(!map.has(key))map.set(key,{name:key,code:code,years:new Set()});
        const entry=map.get(key);v4EligibleYears(category).forEach(y=>entry.years.add(y));
        if(entry.code.includes('-')&&!code.includes('-'))entry.code=code;
      });
      tbody.innerHTML=[...map.values()].map((sub,i)=>{
        const cells=Array.from({length:6},(_,x)=>{
          const year=x+1;if(!sub.years.has(year))return '<td class="p-1 text-center bg-slate-50"><span class="text-slate-400 text-[10px] font-bold">N/A</span></td>';
          const key=`${sub.code||sub.name}_Tahun${year}`,value=stateSemakanBuku[key]||'';
          const options=admins.map(a=>`<option value="${manualV3Escape(a.ID_Staf)}" ${a.ID_Staf===value?'selected':''}>${manualV3Escape(a.Nama_Samaran||a.Nama_Penuh)}</option>`).join('');
          return `<td class="p-1"><select data-key="${manualV3Escape(key)}" onchange="updateStateSemakanBuku(this.dataset.key,this.value)" class="w-full p-1.5 border rounded-lg text-[11px]"><option value="">-- Pilih --</option>${options}</select></td>`;
        }).join('');
        return `<tr class="border-b"><td class="table-cell-std text-center">${i+1}</td><td class="table-cell-std font-bold">${manualV3Escape(sub.name)} <span class="text-rose-600">(${manualV3Escape(sub.code)})</span></td>${cells}</tr>`;
      }).join('')||'<tr><td colspan="8" class="p-5 text-center text-slate-400">Tiada subjek aktif.</td></tr>';
    }

    function updateStateSemakanBuku(keySkop, idPenyemak) {
      markManualV3Dirty();
      stateSemakanBuku[keySkop] = idPenyemak;
    }

    let CURRENT_STAF_VIEW = 'aktif';
    function v51PrettyDate(value){
      if(!value)return '';
      const str=String(value);
      if(/^\d{4}-\d{2}-\d{2}/.test(str))return str.slice(8,10)+'/'+str.slice(5,7)+'/'+str.slice(0,4);
      return str;
    }
    function v51SwitchStafView(view){
      CURRENT_STAF_VIEW=view==='arkib'?'arkib':'aktif';
      ['aktif','arkib'].forEach(v=>{
        const btn=document.getElementById(v==='aktif'?'v51StaffTabActive':'v51StaffTabArchive');
        if(!btn)return;
        const selected=CURRENT_STAF_VIEW===v;
        btn.setAttribute('aria-selected',selected?'true':'false');
        btn.className='px-4 py-2 rounded-lg font-extrabold text-xs '+(selected?'bg-rose-600 text-white shadow-sm':'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100');
      });
      const hint=document.getElementById('v51StaffViewHint');
      if(hint)hint.textContent=CURRENT_STAF_VIEW==='arkib'?'Arkib hanya mengasingkan paparan. Rekod sejarah staf tetap disimpan.':'Hanya staf aktif ditunjukkan. Rekod arkib tidak dipadam.';
      CURRENT_STAF_FILTER='Semua';
      document.querySelectorAll('.btn-filter-staf').forEach((b,i)=>{
        b.className='btn-filter-staf px-3.5 py-1.5 rounded-xl font-bold text-xs '+(i===0?'bg-rose-600 text-white':'bg-slate-100 hover:bg-slate-200 text-slate-700');
      });
      renderMasterStafTable();
    }

    function renderMasterStafTable(filterKat = CURRENT_STAF_FILTER) {
      CURRENT_STAF_FILTER = filterKat;
      const tbody = document.getElementById('tbodyMasterStaf');
      if (!tbody) return;

      const sortedStaf = sortStafList(ALL_STAF);
      const activeStaf=sortedStaf.filter(s=>String(s.Status||'').trim().toLowerCase()==='aktif');
      const archiveStaf=sortedStaf.filter(s=>String(s.Status||'').trim().toLowerCase()!=='aktif');
      const countActive=document.getElementById('v51ActiveCount');if(countActive)countActive.textContent='('+activeStaf.length+')';
      const countArchive=document.getElementById('v51ArchiveCount');if(countArchive)countArchive.textContent='('+archiveStaf.length+')';
      const heading=document.getElementById('v51StaffListHeading');if(heading)heading.innerHTML='<i class="fa-solid '+(CURRENT_STAF_VIEW==='aktif'?'fa-users text-rose-600':'fa-box-archive text-slate-600')+' mr-2"></i> Senarai Staf '+(CURRENT_STAF_VIEW==='aktif'?'Aktif':'Arkib');
      let filteredData = CURRENT_STAF_VIEW==='aktif'?activeStaf:archiveStaf;

      if (filterKat === 'Pentadbir') {
        filteredData = filteredData.filter(s => ['Guru Besar', 'GPK Pentadbiran', 'GPK Hal Ehwal Murid', 'GPK Ko Kurikulum'].includes(s.Kategori_Staf));
      } else if (filterKat === 'Guru Akademik') {
        filteredData = filteredData.filter(s => s.Kategori_Staf === 'Guru Akademik');
      } else if (filterKat === 'Guru Praktikal') {
        filteredData = filteredData.filter(s => s.Kategori_Staf === 'Guru Praktikal');
      } else if (filterKat === 'AKP') {
        filteredData = filteredData.filter(s => s.Kategori_Staf === 'AKP');
      }

      const term=String(document.getElementById('stafSearchV3')?.value||'').trim().toLowerCase();
      if(term)filteredData=filteredData.filter(s=>[s.Nama_Penuh,s.Nama_Samaran,s.ID_Staf,s.Email_Delima].some(x=>String(x||'').toLowerCase().includes(term)));
      document.getElementById('txtCountStaf').innerText = `${filteredData.length} Staf`;

      if (filteredData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="table-cell-std text-center text-slate-400 italic">Tiada data staf dijumpai.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      filteredData.forEach((staf, idx) => {
        let badgeClass = 'bg-slate-100 text-slate-700';
        const kat = staf.Kategori_Staf || 'Guru Akademik';
        const isAktif = String(staf.Status || 'Aktif').trim().toLowerCase() === 'aktif';

        if (kat === 'Guru Besar') badgeClass = 'bg-rose-100 text-rose-800 font-extrabold';
        else if (kat.includes('GPK')) badgeClass = 'bg-amber-100 text-amber-800 font-extrabold';
        else if (kat === 'Guru Akademik') badgeClass = 'bg-emerald-100 text-emerald-800 font-bold';
        else if (kat === 'Guru Praktikal') badgeClass = 'bg-cyan-100 text-cyan-800 font-bold';
        else if (kat === 'AKP') badgeClass = 'bg-blue-100 text-blue-800 font-bold';

        const statusBadge = isAktif 
          ? `<span class="px-2 py-0.5 text-[10px] rounded-full font-bold bg-emerald-50 text-emerald-600 border border-emerald-200">Aktif</span>`
          : `<span class="px-2 py-0.5 text-[10px] rounded-full font-bold bg-rose-50 text-rose-600 border border-rose-200">Tidak Aktif</span>`;

        tbody.innerHTML += `
          <tr class="hover:bg-slate-50 transition">
            <td class="table-cell-std text-center font-bold text-slate-400">${idx + 1}</td>
            <td class="table-cell-std">
              <button onclick="openDetailGuruModal('${staf.ID_Staf}')" class="text-left font-extrabold text-slate-800 hover:text-rose-600 focus:outline-none underline decoration-rose-300 decoration-2 underline-offset-2 transition">
                ${manualV3Escape(mpName(staf.Nama_Penuh||'-'))}
              </button>
              <p class="text-[10px] text-rose-600 font-semibold">"${manualV3Escape(mpName(staf.Nama_Samaran||'-'))}"</p>
              ${CURRENT_STAF_VIEW==='arkib'?`<p class="text-[10px] text-slate-500 mt-1"><i class="fa-regular fa-calendar-xmark mr-1"></i> Tarikh keluar: ${manualV3Escape(v51PrettyDate(staf.Tarikh_Keluar)||'Tidak direkodkan')}</p>`:''}
            </td>
            <td class="table-cell-std"><span class="px-2 py-0.5 text-[10px] rounded-full ${badgeClass}">${kat}</span></td>
            <td class="table-cell-std font-bold text-slate-700">${staf.Gred_Jawatan || '-'}</td>
            <td class="table-cell-std text-slate-600">${staf.Opsyen_Utama || '-'}</td>
            <td class="table-cell-std text-center">${statusBadge}</td>
            <td class="table-cell-std text-center">
              <button onclick="openEditGuruModal('${staf.ID_Staf}')" title="Edit Profil & Status" class="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-lg transition border border-amber-200">
                <i class="fa-solid fa-pen-to-square"></i> Edit
              </button>
            </td>
          </tr>
        `;
      });
    }

    function filterStafTable(kat, evt = null) {
      document.querySelectorAll('.btn-filter-staf').forEach(btn => {
        btn.className = 'btn-filter-staf px-3.5 py-1.5 rounded-xl font-bold text-xs bg-slate-100 hover:bg-slate-200 text-slate-700';
      });
      if (evt && evt.currentTarget) {
        evt.currentTarget.className = 'btn-filter-staf active px-3.5 py-1.5 rounded-xl font-bold text-xs bg-rose-600 text-white shadow-xs';
      }
      renderMasterStafTable(kat);
    }

    // Pelantikan profil = individu + keahlian kumpulan yang DISAHKAN backend.
    // Date defaults to today for current session, otherwise early session date.
    let manualProfileRequestNo = 0;
    function manualProfileDate_(year){
      // A common default reference date (1 Jan for an upcoming session).
      return v8Defaults(String(year)).stats;
    }
    async function openDetailGuruModal(idStaf) {
      const seq=++manualProfileRequestNo;
      currentDetailStafId=idStaf;
      const staf=ALL_STAF.find(s=>s.ID_Staf===idStaf);
      if(!staf)return;
      document.getElementById('dtlNamaGuru').innerText=mpName(staf.Nama_Penuh);
      document.getElementById('dtlSubTitle').innerText=`${staf.ID_Staf} • ${staf.Kategori_Staf||'-'}`;
      document.getElementById('dtlGred').innerText=staf.Gred_Jawatan||'-';
      document.getElementById('dtlOpsyen').innerText=staf.Opsyen_Utama||'-';
      document.getElementById('dtlTelefon').innerText=staf.No_Telefon||'-';
      const aktif=String(staf.Status||'Aktif').trim().toLowerCase()==='aktif';
      const badge=document.getElementById('dtlStatusBadge');
      badge.className=aktif?
        'font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200':
        'font-extrabold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200';
      badge.innerText=aktif?'Aktif':'Tidak Aktif';
      const year=manualV3Year(),tarikh=manualProfileDate_(year);
      const direct=ALL_PERANAN.filter(p=>
        String(p.ID_Staf||p.id_staf||'')===idStaf&&
        String(p.Status||'Aktif').trim().toLowerCase()==='aktif'&&
        String(p.Tahun||'')===year);
      const tbody=document.getElementById('tbodyDetailPeranan');
      const esc=dgEsc;
      const key=p=>[p.Kategori_Pengurusan||'',p.JK_Induk||'',p.Nama_Jawatankuasa||p.nama_jawatankuasa||'',p.Peranan||p.peranan||'']
        .concat([p.Skop_Tugas_Kelas||'']).map(x=>String(x).trim().toLowerCase()).join('|');
      const existing=new Set();
      let count=0;
      tbody.innerHTML=direct.filter(p=>{const k=key(p);if(existing.has(k))return false;existing.add(k);return true;}).map(p=>{
        count++;
        const skop=String(p.Skop_Tugas_Kelas||'').trim();
        const tugas=skop&&skop!==String(p.Nama_Jawatankuasa||'').trim()?
          `<br><span class="text-[10px] font-bold text-rose-600"><i class="fa-solid fa-tag mr-1"></i>Tugas Khas: ${esc(skop)}</span>`:'';
        return `<tr class="hover:bg-slate-50 transition">
          <td class="table-cell-std text-center font-bold text-slate-400">${count}</td>
          <td class="table-cell-std font-extrabold text-slate-800">${esc(mpTitle(p.Nama_Jawatankuasa||p.nama_jawatankuasa||'-'))}</td>
          <td class="table-cell-std font-bold text-rose-600">${esc(mpTitle(p.Peranan||p.peranan||'-'))}${tugas}</td>
          <td class="table-cell-std"><span class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">Individu / Direct</span></td>
        </tr>`;
      }).join('');
      const loading=document.createElement('tr');
      loading.id='manualProfileGroupState';
      loading.innerHTML=`<td colspan="4" class="table-cell-std text-center text-slate-500 text-xs">Menyemak pelantikan kumpulan dinamik pada ${esc(tarikh)}…</td>`;
      tbody.appendChild(loading);
      document.getElementById('modal-detail-guru').classList.remove('hidden');
      try{
        const response=await postToBackend({action:'fiDynamicProfile',data:{idStaf,sesi:year,tarikh}});
        if(!response?.success||response.roleExclusionSchema!==1)throw Error(response?.error||'Backend keahlian baharu belum tersedia.');
        if(seq!==manualProfileRequestNo||currentDetailStafId!==idStaf||
          document.getElementById('modal-detail-guru').classList.contains('hidden'))return;
        loading.remove();
        let groupCount=0;
        (response.peranan||[]).forEach(p=>{
          if(existing.has(key(p)))return; // prevent double row/merit implication for same role
          existing.add(key(p));count++;groupCount++;
          const skop=String(p.Skop_Tugas_Kelas||'').trim();
          const tugas=skop&&skop!==String(p.Nama_Jawatankuasa||'').trim()?
            `<br><span class="text-[10px] font-bold text-purple-700">${esc(skop)}</span>`:'';
          const groups=(p.kumpulan||[]).map(g=>esc(mpTitle(g.nama||g.id))).join(', ');
          const notOfficial=(p.kumpulan||[]).some(g=>g.belumRasmi);
          const row=document.createElement('tr');row.className='hover:bg-slate-50 transition';
          row.innerHTML=`<td class="table-cell-std text-center font-bold text-slate-400">${count}</td>
            <td class="table-cell-std font-extrabold text-slate-800">${esc(mpTitle(p.Nama_Jawatankuasa||'-'))}</td>
            <td class="table-cell-std font-bold text-purple-700">${esc(mpTitle(p.Peranan||'-'))}${tugas}</td>
            <td class="table-cell-std"><span class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-purple-50 text-purple-700 border border-purple-200">Kumpulan Dinamik: ${groups}</span>
              ${notOfficial?'<div class="mt-1 text-[10px] text-amber-700">Jadual waktu: pratonton belum disahkan</div>':''}</td>`;
          tbody.appendChild(row);
        });
        const problems=response.pending||[],notes=response.catatan||[];
        if(!count){tbody.innerHTML=`<tr><td colspan="4" class="table-cell-std text-center text-slate-400 italic">Tiada peranan dijumpai untuk sesi ${esc(year)} pada ${esc(tarikh)}.</td></tr>`;}
        if(problems.length){
          const row=document.createElement('tr');row.innerHTML=`<td colspan="4" class="table-cell-std text-xs text-amber-700">Sebahagian kumpulan belum dapat disemak: ${problems.map(x=>esc(x.id)+': '+esc(x.error)).join('; ')}</td>`;tbody.appendChild(row);
        }
        if(groupCount && notes.length){
          const row=document.createElement('tr');row.innerHTML=`<td colspan="4" class="table-cell-std text-xs text-amber-700">${notes.map(esc).join(' · ')}</td>`;tbody.appendChild(row);
        }
      }catch(error){
        if(seq!==manualProfileRequestNo||currentDetailStafId!==idStaf)return;
        loading.innerHTML=`<td colspan="4" class="table-cell-std text-center text-amber-700 text-xs">Pelantikan individu dipaparkan. Semakan kumpulan belum berjaya: ${esc(error.message||error)}. Semak versi Apps Script Fi.</td>`;
      }
    }
    function closeDetailGuruModal(){
      manualProfileRequestNo++;currentDetailStafId='';
      document.getElementById('modal-detail-guru').classList.add('hidden');
    }

    function openEditGuruModalFromDetail() {
      closeDetailGuruModal();
      if (currentDetailStafId) {
        openEditGuruModal(currentDetailStafId);
      }
    }

    function openEditGuruModal(idStaf) {
      const staf = ALL_STAF.find(s => s.ID_Staf === idStaf);
      if (!staf) return;

      document.getElementById('modalStafTitle').innerHTML = '<i class="fa-solid fa-user-pen mr-2"></i>Kemaskini Profil Staf & Status';
      document.getElementById('inp_ID_Staf').value = staf.ID_Staf || '';
      document.getElementById('inp_Nama_Penuh').value = staf.Nama_Penuh || '';
      document.getElementById('inp_Nama_Samaran').value = staf.Nama_Samaran || '';
      document.getElementById('inp_No_KP').value = staf.No_KP || '';
      document.getElementById('inp_Kategori_Staf').value = staf.Kategori_Staf || 'Guru Akademik';
      document.getElementById('inp_Gred_Jawatan').value = staf.Gred_Jawatan || '';
      document.getElementById('inp_Opsyen_Utama').value = staf.Opsyen_Utama || '';
      document.getElementById('inp_Email_Delima').value = staf.Email_Delima || '';
      document.getElementById('inp_No_Telefon').value = staf.No_Telefon || '';
      document.getElementById('inp_Status').value = staf.Status || 'Aktif';
      document.getElementById('inp_Tarikh_Masuk').value = staf.Tarikh_Masuk || '';

      const activeGuruOnly = ALL_STAF.filter(s => s.Kategori_Staf !== 'AKP' && (s.Status || 'Aktif').trim().toLowerCase() === 'aktif');
      const sortedGuru = sortStafList(activeGuruOnly);

      let optMentor = '<option value="">-- Tiada Mentor / Pilih Mentor --</option>';
      sortedGuru.forEach(g => {
        optMentor += `<option value="${g.ID_Staf}" ${g.ID_Staf === staf.ID_Mentor ? 'selected' : ''}>${manualV3Escape(mpName(g.Nama_Penuh))} (${g.Kategori_Staf})</option>`;
      });

      const selMentor = document.getElementById('inp_ID_Mentor');
      if (selMentor) selMentor.innerHTML = optMentor;

      document.getElementById('modal-tambah-staf').classList.remove('hidden');
    }

    function openTambahGuruModal() {
      document.getElementById('modalStafTitle').innerHTML = '<i class="fa-solid fa-user-plus mr-2"></i>Tambah Rekod Staf Baharu';
      
      const nextId = getNextStafID();
      document.getElementById('inp_ID_Staf').value = nextId;
      document.getElementById('inp_ID_Staf').dataset.isNew='true';
      document.getElementById('inp_Nama_Penuh').value = '';
      document.getElementById('inp_Nama_Samaran').value = '';
      document.getElementById('inp_No_KP').value = '';
      document.getElementById('inp_Kategori_Staf').value = 'Guru Akademik';
      document.getElementById('inp_Gred_Jawatan').value = '';
      document.getElementById('inp_Opsyen_Utama').value = '';
      document.getElementById('inp_Email_Delima').value = '';
      document.getElementById('inp_No_Telefon').value = '';
      document.getElementById('inp_Status').value = 'Aktif';
      document.getElementById('inp_Tarikh_Masuk').value = '';

      const activeGuruOnly = ALL_STAF.filter(s => s.Kategori_Staf !== 'AKP' && (s.Status || 'Aktif').trim().toLowerCase() === 'aktif');
      const sortedGuru = sortStafList(activeGuruOnly);

      let optMentor = '<option value="">-- Tiada Mentor / Pilih Mentor --</option>';
      sortedGuru.forEach(g => {
        optMentor += `<option value="${g.ID_Staf}">${manualV3Escape(mpName(g.Nama_Penuh))} (${g.Kategori_Staf})</option>`;
      });

      const selMentor = document.getElementById('inp_ID_Mentor');
      if (selMentor) selMentor.innerHTML = optMentor;

      document.getElementById('modal-tambah-staf').classList.remove('hidden');
    }

    function closeTambahGuruModal() {
      document.getElementById('modal-tambah-staf').classList.add('hidden');
    }

    async function simpanStafBaharu(e) {
      e.preventDefault();
      const newStaf = {
        ID_Staf: document.getElementById('inp_ID_Staf').value.trim(),
        Email_Delima: document.getElementById('inp_Email_Delima').value.trim(),
        Nama_Penuh: document.getElementById('inp_Nama_Penuh').value.trim(),
        No_KP: document.getElementById('inp_No_KP').value.trim(),
        Nama_Samaran: document.getElementById('inp_Nama_Samaran').value.trim(),
        Kategori_Staf: document.getElementById('inp_Kategori_Staf').value,
        Gred_Jawatan: document.getElementById('inp_Gred_Jawatan').value.trim(),
        Opsyen_Utama: document.getElementById('inp_Opsyen_Utama').value.trim(),
        No_Telefon: document.getElementById('inp_No_Telefon').value.trim(),
        Tarikh_Masuk: document.getElementById('inp_Tarikh_Masuk').value,
        Tarikh_Keluar: document.getElementById('inp_Status').value==='Tidak Aktif' ? document.getElementById('inp_Tarikh_Keluar').value : '',
        Status: document.getElementById('inp_Status').value,
        ID_Mentor: document.getElementById('inp_ID_Mentor').value,
        is_new: document.getElementById('inp_ID_Staf').dataset.isNew==='true'
      };

      const previously=ALL_STAF.find(x=>x.ID_Staf===newStaf.ID_Staf);
      const isLeaving=previously && String(previously.Status||'Aktif').toLowerCase()==='aktif' && String(newStaf.Status||'').toLowerCase()!=='aktif';
      if(isLeaving){
        const roles=ALL_PERANAN.filter(x=>x.ID_Staf===newStaf.ID_Staf && String(x.Status||'Aktif').toLowerCase()==='aktif');
        if(roles.length){
          const year=manualV3Year();
          const defaultDate=newStaf.Tarikh_Keluar||v5Today();
          const names=roles.map(x=>`<li>${manualV3Escape(x.Tahun)} · ${manualV3Escape(x.Nama_Jawatankuasa)} — ${manualV3Escape(x.Peranan)}</li>`).join('');
          const ans=await Swal.fire({title:'Staf masih mempunyai pelantikan aktif',icon:'warning',width:620,
            html:`<p class="text-xs text-slate-600">Menukar staf kepada Tidak Aktif akan menamatkan <strong>${roles.length}</strong> pelantikan ini tanpa memadam sejarah.</p><ul class="text-left text-xs list-disc pl-6 my-3 max-h-40 overflow-auto">${names}</ul><p class="text-xs text-slate-600 mt-2 mb-2">Tarikh yang diisi ialah <strong>hari terakhir bertugas, termasuk hari tersebut</strong>. Semua pelantikan menjadi kosong mulai hari berikutnya. Sejarah dikekalkan dan pengganti tidak diwajibkan.</p><label class="block text-left text-xs font-bold">Tarikh akhir bertugas</label><input id="v4-staff-end" type="date" value="${defaultDate}" class="w-full p-2 border rounded-lg"/><label class="block text-left text-xs font-bold mt-2">Sebab</label><input id="v4-staff-reason" value="Berpindah / tamat perkhidmatan" class="w-full p-2 border rounded-lg"/>`,
            showCancelButton:true,confirmButtonText:'Tamatkan semua tugasan & simpan',cancelButtonText:'Batal',
            preConfirm:()=>{const date=document.getElementById('v4-staff-end')?.value,reason=document.getElementById('v4-staff-reason')?.value||'';if(!date){Swal.showValidationMessage('Tarikh diperlukan.');return false;}return {date,reason};}});
          if(!ans.isConfirmed)return;
          newStaf.close_active_roles=true;newStaf.Tarikh_Keluar=ans.value.date;newStaf.effective_date=ans.value.date;newStaf.change_reason=ans.value.reason;
        }
      }
      if(String(newStaf.Status).toLowerCase()!=='aktif'&&!newStaf.Tarikh_Keluar){Swal.fire('Tarikh Keluar wajib','Pilih Tarikh Keluar sebelum simpan.','warning');return;}
      if(String(newStaf.Status).toLowerCase()!=='aktif'&&newStaf.Tarikh_Keluar>=v5Today()){
        Swal.fire('Tarikh belum berlalu','Guru hanya boleh ditandakan Tidak Aktif selepas hari terakhir bertugas. Masukkan tarikh sebelum hari ini.','warning');return;
      }
      closeTambahGuruModal();
      showLoader('Menyimpan rekod Staf...');

      try {
        const res = await postToBackend({
          action: 'saveMasterStafV2',
          data: newStaf
        });
        hideLoader();

        if (res && res.success) {
          Swal.fire('Berjaya Saved!', res.message, 'success');
          fetchMasterStafData();
        } else {
          Swal.fire('Ralat', res.error || 'Gagal menyimpan staf.', 'error');
        }
      } catch (err) {
        hideLoader();
        manualV3ShowSaveError(err);
      }
    }

    function onCategoryChangeInModal() {
      const kat = document.getElementById('jk_Kategori_Pengurusan').value;
      document.getElementById('jk_JK_Induk').value = `JK Induk ${kat}`;
    }

    function openModalJawatankuasa() {
      document.getElementById('modalJkTitle').innerHTML = '<i class="fa-solid fa-list-check mr-2"></i>Tambah Jawatankuasa Baharu';
      document.getElementById('jk_ID_Tugasan').value = getNextJkID();
      document.getElementById('jk_Kategori_Pengurusan').value = 'Pentadbiran';
      document.getElementById('jk_Nama_Jawatankuasa').value = '';
      document.getElementById('jk_Seksyen_Baharu').value = '';
      document.getElementById('jk_ID_Tugasan').dataset.isNew='true';
      
      onCategoryChangeInModal();v4FillSeksyen();v66CrossFormInit('');
      document.getElementById('jk_Susunan').value=ALL_JAWATANKUASA.length+1;document.getElementById('jk_Unit_Penyelia').value='Pentadbiran';
      document.getElementById('modal-jawatankuasa').classList.remove('hidden');
    }

    function closeModalJawatankuasa() {
      document.getElementById('modal-jawatankuasa').classList.add('hidden');
    }

    function editMasterJawatankuasa(idTugasan) {
      const item = ALL_JAWATANKUASA.find(j => (j.ID_Tugasan || j.id_tugasan || j.ID_Jawatankuasa) === idTugasan);
      if (!item) return;

      document.getElementById('modalJkTitle').innerHTML = '<i class="fa-solid fa-pen-to-square mr-2"></i>Kemaskini Jawatankuasa';
      document.getElementById('jk_ID_Tugasan').value = idTugasan;
      document.getElementById('jk_ID_Tugasan').dataset.isNew='false';
      document.getElementById('jk_Seksyen_Baharu').value='';
      const kat = item.Kategori_Pengurusan || item.kategori_pengurusan || 'Pentadbiran';
      document.getElementById('jk_Kategori_Pengurusan').value = kat;
      document.getElementById('jk_Nama_Jawatankuasa').value = item.Nama_Jawatankuasa || item.nama_jawatankuasa || '';

      onCategoryChangeInModal();v4FillSeksyen(item.Seksyen||kat);
      document.getElementById('jk_Susunan').value=item.Susunan||1;
      document.getElementById('jk_Unit_Penyelia').value=item.Unit_Penyelia||kat;

      document.getElementById('modal-jawatankuasa').classList.remove('hidden');
      v66CrossFormInit(idTugasan);
    }

    async function simpanMasterJawatankuasa(e) {
      e.preventDefault();

      const payload = {
        id_tugasan: document.getElementById('jk_ID_Tugasan').value,
        kategori_pengurusan: document.getElementById('jk_Kategori_Pengurusan').value,
        jk_induk: document.getElementById('jk_JK_Induk').value,
        nama_jawatankuasa: document.getElementById('jk_Nama_Jawatankuasa').value.trim(),
        seksyen: document.getElementById('jk_Seksyen').value,
        susunan: Number(document.getElementById('jk_Susunan').value)||1,
        unit_penyelia: document.getElementById('jk_Unit_Penyelia').value,
        is_new: document.getElementById('jk_ID_Tugasan').dataset.isNew==='true'
      };

      let crossLinks;
      try{crossLinks=v66CrossPayload();}
      catch(ex){Swal.fire('Semak Paparan Induk Lain',String(ex.message||ex),'warning');return;}
      const newSection=document.getElementById('jk_Seksyen_Baharu').value.trim();
      if(newSection)payload.seksyen=newSection;
      closeModalJawatankuasa();
      showLoader('Menyimpan Master Jawatankuasa...');

      try {
        if(newSection&&!ALL_SEKSYEN.some(x=>x.Kategori_Pengurusan===payload.kategori_pengurusan&&x.Nama_Seksyen.toLowerCase()===newSection.toLowerCase())){
          const savedSection=await postToBackend({action:'saveManualV4Section',data:{Kategori_Pengurusan:payload.kategori_pengurusan,Nama_Seksyen:newSection,Status:'Aktif',Susunan:ALL_SEKSYEN.length+1}});
          if(!savedSection.success)throw Error(savedSection.error||'Tidak dapat mencipta seksyen baharu.');
        }
        const res = await postToBackend({ action: 'saveMasterJawatankuasaV2', data: payload });
        if (res && res.success) {
          const savedId=String(res.id||payload.id_tugasan);
          let linkRes;
          try{linkRes=await postToBackend({action:'manualV66CrossSave',data:{ID_Tugasan:savedId,Sesi:manualV3Year(),Paparan:crossLinks}});}
          catch(err){linkRes={success:false,error:String(err.message||err)};}
          await fetchMasterStafData();
          hideLoader();
          if(!linkRes?.success){
            Swal.fire('Jawatankuasa telah disimpan, tetapi rujukan silang gagal',String(linkRes?.error||'Ralat backend rujukan silang. Sila buka semula Edit dan cuba Simpan.'),'warning');
          }else{
            Swal.fire('Berjaya!',res.message+' Paparan induk tambahan turut dikemas kini.','success');
          }
        } else {
          hideLoader();
          Swal.fire('Ralat', res?.error || 'Gagal menyimpan.', 'error');
        }
      } catch (err) {
        hideLoader();
        manualV3ShowSaveError(err);
      }
    }

    async function deleteMasterJawatankuasa(idTugasan){return mpStageRemoval(idTugasan);}

    function filterJkTableBySearch() {
      const txt = (document.getElementById('searchJkInput').value || '').toLowerCase().trim();
      const tbody = document.getElementById('tbodyMasterJawatankuasa');
      if (!tbody) return;

      const filtered = ALL_JAWATANKUASA.filter(j => {
        const idT = (j.ID_Tugasan || j.id_tugasan || '').toLowerCase();
        const namaJk = (j.Nama_Jawatankuasa || j.nama_jawatankuasa || '').toLowerCase();
        const jkInduk = (j.JK_Induk || j.jk_induk || '').toLowerCase();
        return idT.includes(txt) || namaJk.includes(txt) || jkInduk.includes(txt);
      });

      document.getElementById('txtCountJk').innerText = `${filtered.length} Jawatankuasa`;

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="table-cell-std text-center text-slate-400 italic">Tiada carian yang sepadan.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      filtered.forEach((jk, idx) => {
        const idTugasan = jk.ID_Tugasan || jk.id_tugasan || jk.ID_Jawatankuasa || '-';
        const kat = jk.Kategori_Pengurusan || jk.kategori_pengurusan || '-';
        const jkInduk = jk.JK_Induk || jk.jk_induk || '-';
        const namaJk = jk.Nama_Jawatankuasa || jk.nama_jawatankuasa || '-';

        tbody.innerHTML += `
          <tr class="hover:bg-slate-50 transition">
            <td class="table-cell-std text-center font-bold text-slate-400">${idx + 1}</td>
            <td class="table-cell-std font-extrabold text-cyan-700">${idTugasan}</td>
            <td class="table-cell-std"><span class="px-2 py-0.5 rounded text-[10px] bg-slate-100 font-bold">${kat}</span></td>
            <td class="table-cell-std font-semibold text-slate-700">${manualV3Escape(mpTitle(jkInduk))}</td>
            <td class="table-cell-std font-extrabold text-slate-800">${manualV3Escape(mpTitle(namaJk))}${mpIsRemoved(idTugasan)?'<span class="ml-2 text-rose-700 text-[10px]">Draf gugur</span>':''}</td>
            <td class="table-cell-std text-center space-x-1">
              <button onclick="editMasterJawatankuasa('${idTugasan}')" class="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-lg transition"><i class="fa-solid fa-pen-to-square"></i></button>
              <button onclick="deleteMasterJawatankuasa('${idTugasan}')" title="${mpIsRemoved(idTugasan)?'Batal gugur':'Draf gugur'}" class="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg transition"><i class="fa-solid ${mpIsRemoved(idTugasan)?'fa-rotate-left':'fa-trash'}"></i></button>
            </td>
          </tr>
        `;
      });
    }

    function renderMasterJawatankuasaTable(filterKat = CURRENT_JK_FILTER) {
      CURRENT_JK_FILTER = filterKat;
      const tbody = document.getElementById('tbodyMasterJawatankuasa');
      if (!tbody) return;

      let filtered = ALL_JAWATANKUASA;
      if (filterKat !== 'Semua') {
        filtered = ALL_JAWATANKUASA.filter(j => String(j.Kategori_Pengurusan || j.kategori_pengurusan || '').toLowerCase() === filterKat.toLowerCase());
      }

      document.getElementById('txtCountJk').innerText = `${filtered.length} Jawatankuasa`;

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="table-cell-std text-center text-slate-400 italic">Tiada rekod jawatankuasa untuk kategori ini.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      filtered.forEach((jk, idx) => {
        const idTugasan = jk.ID_Tugasan || jk.id_tugasan || jk.ID_Jawatankuasa || '-';
        const kat = jk.Kategori_Pengurusan || jk.kategori_pengurusan || '-';
        const jkInduk = jk.JK_Induk || jk.jk_induk || '-';
        const namaJk = jk.Nama_Jawatankuasa || jk.nama_jawatankuasa || '-';

        tbody.innerHTML += `
          <tr class="hover:bg-slate-50 transition">
            <td class="table-cell-std text-center font-bold text-slate-400">${idx + 1}</td>
            <td class="table-cell-std font-extrabold text-cyan-700">${idTugasan}</td>
            <td class="table-cell-std"><span class="px-2 py-0.5 rounded text-[10px] bg-slate-100 font-bold">${kat}</span></td>
            <td class="table-cell-std font-semibold text-slate-700">${manualV3Escape(mpTitle(jkInduk))}</td>
            <td class="table-cell-std font-extrabold text-slate-800">${manualV3Escape(mpTitle(namaJk))}${mpIsRemoved(idTugasan)?'<span class="ml-2 text-rose-700 text-[10px]">Draf gugur</span>':''}</td>
            <td class="table-cell-std text-center space-x-1">
              <button onclick="editMasterJawatankuasa('${idTugasan}')" class="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-lg transition"><i class="fa-solid fa-pen-to-square"></i></button>
              <button onclick="deleteMasterJawatankuasa('${idTugasan}')" title="${mpIsRemoved(idTugasan)?'Batal gugur':'Draf gugur'}" class="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg transition"><i class="fa-solid ${mpIsRemoved(idTugasan)?'fa-rotate-left':'fa-trash'}"></i></button>
            </td>
          </tr>
        `;
      });
    }

    function filterJkTable(kat, evt = null) {
      document.querySelectorAll('.btn-filter-jk').forEach(btn => {
        btn.className = 'btn-filter-jk px-3.5 py-1.5 rounded-xl font-bold text-xs bg-slate-100 hover:bg-slate-200 text-slate-700';
      });
      if (evt && evt.currentTarget) {
        evt.currentTarget.className = 'btn-filter-jk active px-3.5 py-1.5 rounded-xl font-bold text-xs bg-cyan-600 text-white shadow-xs';
      }
      renderMasterJawatankuasaTable(kat);
    }

    function populateDropdownGuru() {
      const activeGuruOnly = ALL_STAF.filter(s => String(s.Status || 'Aktif').trim().toLowerCase() === 'aktif');
      const sortedGuru = sortStafList(activeGuruOnly);

      let optionsHtml = '<option value="">-- Tiada / Pilih Staf --</option>';

      optionsHtml += '<optgroup label="-- KUMPULAN KHAS --">';
      SPECIAL_GROUPS.forEach(g => {
        optionsHtml += `<option value="${g.ID_Staf}">${manualV3Escape(mpName(g.Nama_Penuh))}</option>`;
      });
      optionsHtml += '</optgroup>';

      optionsHtml += '<optgroup label="-- SENARAI STAF INDIVIDU --">';
      sortedGuru.forEach(g => {
        optionsHtml += `<option value="${g.ID_Staf}">${manualV3Escape(mpName(g.Nama_Penuh))} (${g.Kategori_Staf})</option>`;
      });
      optionsHtml += '</optgroup>';

      document.querySelectorAll('.select-guru-opt').forEach(sel => {
        sel.innerHTML = optionsHtml;
      });
    }

    function getStreamKey(namaKelas) {
      const match = String(namaKelas).trim().match(/^(\d+|\w+)/);
      return match ? match[1] : namaKelas;
    }

    /** V5.1: guru layak untuk Pengurusan Kelas dan Bilik Khas sahaja. */
    function v51AssignableTeachers(){
      const adminCats=new Set(['guru besar','gpk pentadbiran','gpk hal ehwal murid','gpk ko kurikulum','gpk kokurikulum']);
      return sortStafList(ALL_STAF.filter(s=>
        String(s.Status||'').trim().toLowerCase()==='aktif' &&
        !adminCats.has(String(s.Kategori_Staf||'').trim().toLowerCase()) &&
        !/^gpk\b/i.test(String(s.Kategori_Staf||'').trim()) &&
        String(s.Kategori_Staf||'').trim().toLowerCase()!=='akp'
      ));
    }

    // Gunakan susunan kelas asal, sama seperti auto sebelum BB-0102.
    function bb102StreamMap(classes){
      const map=Object.create(null);
      classes.forEach(k=>{const key=getStreamKey(k.Nama_Lokasi);(map[key]||(map[key]=[])).push(k.Nama_Lokasi);});
      return map;
    }
    function bb102StreamTeacher(key, firstClass){
      return statePenyelarasAliran[key] || (statePengurusanKelas[firstClass]||{}).gk || '';
    }
    function bb102UpdateStream(key,val){
      const classes=ALL_LOKASI.filter(l=>String(l.Kategori||'').toLowerCase()==='kelas'&&String(l.Status||'Aktif').toLowerCase()==='aktif');
      if(!Object.prototype.hasOwnProperty.call(bb102StreamMap(classes),key))return;
      if(val&&!v51AssignableTeachers().some(g=>g.ID_Staf===val)){
        Swal.fire('Guru tidak layak','Sila pilih guru aktif yang bukan pentadbir sekolah.','warning');renderTableKelas();return;
      }
      if((statePenyelarasAliran[key]||'')!==val){
        if(val)statePenyelarasAliran[key]=val;else delete statePenyelarasAliran[key];
        markManualV3Dirty();
      }
      renderTableKelas();
    }
    function bb102StreamOptions(key,firstClass,teachers){
      const saved=statePenyelarasAliran[key]||'';
      const autoId=(statePengurusanKelas[firstClass]||{}).gk||'';
      const autoTeacher=teachers.find(g=>g.ID_Staf===autoId);
      const autoLabel=autoTeacher?autoTeacher.Nama_Penuh:('Guru Kelas '+firstClass+' (belum diisi / perlu semak)');
      let opts=`<option value="" ${saved?'':'selected'}>Auto: ${manualV3Escape(autoLabel)}</option>`;
      teachers.forEach(g=>{opts+=`<option value="${manualV3Escape(g.ID_Staf)}" ${saved===g.ID_Staf?'selected':''}>${manualV3Escape(g.Nama_Penuh)}</option>`;});
      if(saved&&!teachers.some(g=>g.ID_Staf===saved))opts+=`<option selected value="${manualV3Escape(saved)}">⚠ ${manualV3Escape(manualV3StaffName(saved))} (perlu semak)</option>`;
      return `<select aria-label="Penyelaras Aliran ${manualV3Escape(key)}" data-stream="${manualV3Escape(key)}" onchange="bb102UpdateStream(this.dataset.stream,this.value)" class="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold text-xs text-slate-800">${opts}</select><div class="mt-1 text-[10px] font-medium ${saved?'text-rose-700':'text-slate-500'}">${saved?'Pilihan tersimpan / manual':'Auto · ikut guru kelas '+manualV3Escape(firstClass)}</div>`;
    }
    function bb102StreamPrintRows(classes){
      const map=bb102StreamMap(classes);
      return Object.keys(map).map(key=>{const id=bb102StreamTeacher(key,map[key][0]);return ['Aliran '+key,id?manualV3StaffName(id):'BELUM DIISI'];});
    }

    function v51ValidateAssignments(module){
      const allowed=new Set(v51AssignableTeachers().map(s=>s.ID_Staf));
      const problems=[];
      if(module==='semua'||module==='kelas'){
        const owners=new Map();
        ALL_LOKASI.filter(l=>String(l.Kategori||'').toLowerCase()==='kelas'&&String(l.Status||'Aktif').toLowerCase()==='aktif').forEach(l=>{
          const name=l.Nama_Lokasi,st=statePengurusanKelas[name]||{};
          if(st.gk && !allowed.has(st.gk))problems.push(name+': Guru Kelas bukan staf aktif yang layak.');
          if(st.gpk && !allowed.has(st.gpk))problems.push(name+': Guru Pembantu bukan staf aktif yang layak.');
          if(st.gk && st.gk===st.gpk)problems.push(name+': Guru Kelas dan Guru Pembantu tidak boleh sama.');
          if(st.gk){if(owners.has(st.gk))problems.push(name+': Guru Kelas sama seperti '+owners.get(st.gk)+'.');else owners.set(st.gk,name);}
        });
      }
      if(module==='semua'||module==='kelas'){
        const map=bb102StreamMap(ALL_LOKASI.filter(l=>String(l.Kategori||'').toLowerCase()==='kelas'&&String(l.Status||'Aktif').toLowerCase()==='aktif'));
        Object.keys(map).forEach(key=>{const id=bb102StreamTeacher(key,map[key][0]);if(id&&!allowed.has(id))problems.push('Aliran '+key+': Penyelaras bukan staf aktif yang layak.');});
      }
      if(module==='semua'||module==='bilik'){
        ALL_LOKASI.filter(l=>String(l.Kategori||'').toLowerCase()==='bilik khas'&&String(l.Status||'Aktif').toLowerCase()==='aktif').forEach(l=>{
          const id=stateBilikKhas[l.Nama_Lokasi];
          if(id&&!allowed.has(id))problems.push(l.Nama_Lokasi+': Penyelaras bukan staf aktif yang layak.');
        });
      }
      return problems;
    }

    function renderTableKelas() {
      const tbody = document.getElementById('tbodyPengurusanKelas');
      if (!tbody) return;

      const senaraiKelas = ALL_LOKASI.filter(l => String(l.Kategori || '').toLowerCase() === 'kelas' && String(l.Status||'Aktif').toLowerCase()==='aktif');
      const activeGuruOnly = v51AssignableTeachers();
      const sortedGuru = sortStafList(activeGuruOnly);

      if (senaraiKelas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="table-cell-std text-center text-slate-400 italic">Tiada senarai kelas dalam Master_Kelas_Bilik.</td></tr>`;
        return;
      }

      const streamMap = bb102StreamMap(senaraiKelas);

      tbody.innerHTML = '';
      senaraiKelas.forEach((k, idx) => {
        const namaKelas = k.Nama_Lokasi;
        const streamKey = getStreamKey(namaKelas);
        const kelasPertamaAliran = streamMap[streamKey][0];

        const namaPenyelarasAliran = namaKelas===kelasPertamaAliran ? bb102StreamOptions(streamKey,kelasPertamaAliran,sortedGuru) : '';

        const currentGk = (statePengurusanKelas[namaKelas] || {}).gk || '';
        const currentGpk = (statePengurusanKelas[namaKelas] || {}).gpk || '';

        let optGk = `<option value="">-- Pilih Guru Kelas --</option>`;
        let optGpk = `<option value="">-- Pilih Guru Pembantu --</option>`;

        const selectedElsewhere=new Set(Object.entries(statePengurusanKelas)
          .filter(([nama,st])=>nama!==namaKelas && st && st.gk).map(([nama,st])=>st.gk));
        sortedGuru.forEach(g => {
          if (!selectedElsewhere.has(g.ID_Staf)) {
            optGk += `<option value="${g.ID_Staf}" ${g.ID_Staf === currentGk ? 'selected' : ''}>${manualV3Escape(g.Nama_Penuh)}</option>`;
          }
          if (g.ID_Staf !== currentGk) {
            optGpk += `<option value="${g.ID_Staf}" ${g.ID_Staf === currentGpk ? 'selected' : ''}>${manualV3Escape(g.Nama_Penuh)}</option>`;
          }
        });
        // Rekod lama tidak dibuang secara senyap jika pelantikan asal tidak lagi layak.
        if(currentGk && !sortedGuru.some(g=>g.ID_Staf===currentGk && !selectedElsewhere.has(g.ID_Staf))) {
          optGk += `<option selected value="${manualV3Escape(currentGk)}">⚠ Perlu semak / ganti Guru Kelas</option>`;
        }
        if(currentGpk && !sortedGuru.some(g=>g.ID_Staf===currentGpk && g.ID_Staf!==currentGk)) {
          optGpk += `<option selected value="${manualV3Escape(currentGpk)}">⚠ Perlu semak / ganti Guru Pembantu</option>`;
        }

        tbody.innerHTML += `
          <tr class="hover:bg-slate-50 transition">
            <td class="table-cell-std text-center font-bold text-slate-400">${idx + 1}</td>
            <td class="table-cell-std font-extrabold text-slate-800">${namaKelas}</td>
            <td class="p-2">
              <select onchange="updateStateKelas('${namaKelas}', 'gk', this.value)" class="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold text-xs">
                ${optGk}
              </select>
            </td>
            <td class="p-2">
              <select onchange="updateStateKelas('${namaKelas}', 'gpk', this.value)" class="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold text-xs">
                ${optGpk}
              </select>
            </td>
            <td class="table-cell-std font-extrabold text-rose-700 bg-rose-50/40">
              ${namaKelas === kelasPertamaAliran ? namaPenyelarasAliran : '<span class="text-slate-300">—</span>'}
            </td>
          </tr>
        `;
      });
    }

    function updateStateKelas(namaKelas, field, val) {
      if (!statePengurusanKelas[namaKelas]) statePengurusanKelas[namaKelas] = { gk: '', gpk: '' };
      const st=statePengurusanKelas[namaKelas];
      if(val && !v51AssignableTeachers().some(g=>g.ID_Staf===val)) {
        Swal.fire('Guru tidak layak','Sila pilih guru aktif yang bukan pentadbir sekolah.','warning');
        renderTableKelas();return;
      }
      if (val && field==='gk' && Object.entries(statePengurusanKelas).some(([name,other])=>name!==namaKelas && other.gk===val)) {
        Swal.fire('Guru Kelas bertindih','Guru ini telah menjadi Guru Kelas bagi kelas lain.','warning');
        renderTableKelas();return;
      }
      if (val && ((field==='gk' && st.gpk===val) || (field==='gpk' && st.gk===val))) {
        Swal.fire('Guru berganda','Guru Kelas dan Guru Pembantu bagi kelas yang sama mesti berlainan orang.','warning');
        renderTableKelas();return;
      }
      if(st[field]!==val){st[field]=val;markManualV3Dirty();}
      renderTableKelas();
    }

    function renderTableBilikKhas() {
      const tbody = document.getElementById('tbodyBilikKhas');
      if (!tbody) return;

      const senaraiBilik = ALL_LOKASI.filter(l => String(l.Kategori || '').toLowerCase() === 'bilik khas' && String(l.Status||'Aktif').toLowerCase()==='aktif');
      const activeGuruOnly = v51AssignableTeachers();
      const sortedGuru = sortStafList(activeGuruOnly);

      if (senaraiBilik.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" class="table-cell-std text-center text-slate-400 italic">Tiada senarai bilik khas dalam Master_Kelas_Bilik.</td></tr>`;
        return;
      }

      tbody.innerHTML = '';
      senaraiBilik.forEach((b, idx) => {
        const namaBilik = b.Nama_Lokasi;
        const currentPenyelaras = stateBilikKhas[namaBilik] || '';

        let optP = `<option value="">-- Pilih Guru Penyelaras --</option>`;
        sortedGuru.forEach(g => {
          optP += `<option value="${g.ID_Staf}" ${g.ID_Staf === currentPenyelaras ? 'selected' : ''}>${manualV3Escape(g.Nama_Penuh)}</option>`;
        });
        if(currentPenyelaras && !sortedGuru.some(g=>g.ID_Staf===currentPenyelaras)) {
          optP += `<option selected value="${manualV3Escape(currentPenyelaras)}">⚠ Penyelaras tidak layak — sila ganti</option>`;
        }

        tbody.innerHTML += `
          <tr class="hover:bg-slate-50 transition">
            <td class="table-cell-std text-center font-bold text-slate-400">${idx + 1}</td>
            <td class="table-cell-std font-extrabold text-slate-800">${namaBilik}</td>
            <td class="p-2">
              <select onchange="updateStateBilik('${namaBilik}', this.value)" class="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold text-xs">
                ${optP}
              </select>
            </td>
          </tr>
        `;
      });
    }

    function updateStateBilik(namaBilik, val) {
      markManualV3Dirty();
      stateBilikKhas[namaBilik] = val;
    }

    function renderKumpulanBertugasUI() {
      const grid=document.getElementById('v4GroupGrid');if(!grid)return;
      const staf=sortStafList(ALL_STAF.filter(s=>s.Kategori_Staf!=='AKP'&&String(s.Status||'Aktif').toLowerCase()==='aktif'));
      const used=new Set(Object.values(kumpulanBertugasState).flat());
      grid.innerHTML=v4ActiveGroups().map(g=>{
        const n=Number(g.Nombor_Kumpulan),ids=kumpulanBertugasState[n]||[];
        const members=ids.map(id=>`<div class="p-2 border rounded-lg bg-slate-50 flex items-center justify-between"><span>${manualV3Escape(manualV3StaffName(id))}</span><button onclick="buangDariKumpulan(${n},'${id}')" class="text-rose-600" title="Buang"><i class="fa-solid fa-xmark"></i></button></div>`).join('');
        const opts=staf.filter(s=>!used.has(s.ID_Staf)).map(s=>`<option value="${manualV3Escape(s.ID_Staf)}">${manualV3Escape(s.Nama_Penuh)}</option>`).join('');
        return `<div class="bg-white p-4 rounded-xl border shadow-sm space-y-3 text-xs"><div class="flex justify-between font-bold border-b pb-2"><span>${manualV3Escape(g.Nama_Kumpulan||'Kumpulan '+n)}</span><span>${ids.length} guru</span></div><div class="space-y-1 min-h-16">${members||'<p class="text-slate-400 italic">Belum ada ahli</p>'}</div><div class="flex gap-2"><select id="selK${n}" class="border rounded-lg p-2 flex-1 min-w-0"><option value="">-- Pilih guru --</option>${opts}</select><button onclick="tambahKeKumpulan(${n})" class="bg-rose-600 text-white px-3 rounded-lg font-bold">Tambah</button></div></div>`;
      }).join('');
    }

    function tambahKeKumpulan(grp) {
      markManualV3Dirty();
      const sel = document.getElementById(`selK${grp}`);
      if (!sel || !sel.value) return;

      kumpulanBertugasState[grp].push(sel.value);
      renderKumpulanBertugasUI();
    }

    function buangDariKumpulan(grp, idStaf) {
      markManualV3Dirty();
      kumpulanBertugasState[grp] = kumpulanBertugasState[grp].filter(id => id !== idStaf);
      renderKumpulanBertugasUI();
    }

    async function simpanSemuaPengurusanSekolah(modulDipilih = 'semua') {
      let payloadBatch = [];
      const tahunAktif = document.getElementById('selTahunAktif')?.value || manualCurrentYearMY();

      const senaraiKelas = ALL_LOKASI.filter(l => String(l.Kategori || '').toLowerCase() === 'kelas' && String(l.Status||'Aktif').toLowerCase()==='aktif');
      const streamMap = bb102StreamMap(senaraiKelas);

      senaraiKelas.forEach(k => {
        const namaKelas = k.Nama_Lokasi;
        const st = statePengurusanKelas[namaKelas] || {};

        if (st.gk) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Pengurusan Kelas',
            peranan: 'Guru Kelas',
            skop_tugas_kelas: namaKelas,
            id_staf: st.gk,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }

        if (st.gpk) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Pengurusan Kelas',
            peranan: 'Guru Pembantu',
            skop_tugas_kelas: namaKelas,
            id_staf: st.gpk,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
      });

      Object.keys(streamMap).forEach(stKey => {
        const kelasPertama = streamMap[stKey][0];
        const idPenyelaras = bb102StreamTeacher(stKey,kelasPertama);
        if (idPenyelaras) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Pengurusan Aliran',
            peranan: 'Penyelaras Aliran',
            skop_tugas_kelas: `Aliran ${stKey}`,
            id_staf: idPenyelaras,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
      });

      Object.keys(stateBilikKhas).forEach(namaBilik => {
        const idG = stateBilikKhas[namaBilik];
        if (idG) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Pengurusan Bilik Khas',
            peranan: 'Guru Penyelaras',
            skop_tugas_kelas: namaBilik,
            id_staf: idG,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
      });

      v4ActiveGroups().map(g=>Number(g.Nombor_Kumpulan)).forEach(grp => {
        kumpulanBertugasState[grp].forEach(idG => {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Kumpulan Bertugas Mingguan',
            peranan: 'Ahli Bertugas',
            skop_tugas_kelas: `Kumpulan ${grp}`,
            id_staf: idG,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        });
      });

      Object.keys(statePenghantaranRph).forEach(idGuru => {
        const idPenyemak = statePenghantaranRph[idGuru];
        if (idPenyemak) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Penghantaran e-RPH',
            peranan: 'Penyemak RPH',
            skop_tugas_kelas: idPenyemak,
            id_staf: idGuru,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
      });

      Object.keys(statePencerapanPdp).forEach(idGuru => {
        const st = statePencerapanPdp[idGuru];
        if (st.p1) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Pencerapan PdP',
            peranan: 'Pencerapan 1',
            skop_tugas_kelas: st.p1,
            id_staf: idGuru,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
        if (st.p2) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Pencerapan PdP',
            peranan: 'Pencerapan 2',
            skop_tugas_kelas: st.p2,
            id_staf: idGuru,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
      });

      const allowedBookScopes=new Set();
      ALL_SUBJEK.filter(x=>String(x.Status||'Aktif').toLowerCase()==='aktif').forEach(sub=>{
        const code=String(sub.Kod_Subjek||'');
        v4EligibleYears(sub.Kategori_Tahap||'').forEach(y=>allowedBookScopes.add(code+'_Tahun'+y));
      });
      Object.keys(stateSemakanBuku).filter(key=>allowedBookScopes.has(key)).forEach(keySkop => {
        const idPenyemak = stateSemakanBuku[keySkop];
        if (idPenyemak) {
          payloadBatch.push({
            kategori_pengurusan: 'Pentadbiran',
            jk_induk: 'Pengurusan Sekolah',
            nama_jawatankuasa: 'Semakan Buku Tulis',
            peranan: 'Penyemak Buku',
            skop_tugas_kelas: keySkop,
            id_staf: idPenyemak,
            tahun: tahunAktif,
            status: 'Aktif'
          });
        }
      });

      const scopes = modulDipilih === 'semua' ? MANUAL_V3_ALL_SCHOOL_SCOPES : MANUAL_V3_SCOPE_MAP[modulDipilih];
      if (!scopes) { await Swal.fire('Modul Tidak Dikenali','Sila pilih tab pengurusan yang sah.','error');return; }
      payloadBatch = payloadBatch.filter(x=>scopes.includes(x.nama_jawatankuasa));
      if(['semua','kelas','bilik'].includes(modulDipilih)){
        const issues=v51ValidateAssignments(modulDipilih);
        if(issues.length){
          await Swal.fire({title:'Semakan Pengagihan Diperlukan',icon:'warning',html:'<div class="text-left text-xs max-h-72 overflow-y-auto"><p class="mb-2">Betulkan maklumat berikut sebelum menyimpan:</p><ul class="list-disc pl-4 space-y-1">'+issues.slice(0,12).map(x=>'<li>'+manualV3Escape(x)+'</li>').join('')+'</ul></div>',confirmButtonText:'Semak Pengagihan'});
          return;
        }
      }
      if(!await manualV3ConfirmSave(scopes,payloadBatch,modulDipilih==='semua'?'Semua Pengurusan Sekolah':modulDipilih.toUpperCase()))return;
      if(String(tahunAktif)!==manualV3Year()||String(tahunAktif)!==MANUAL73_LOADED_YEAR)return;
      const payload = {
        action: 'savePerananStafV2', target_year: tahunAktif,
        allow_empty: payloadBatch.length === 0,
        effective_date:MANUAL_V4_EFFECTIVE_DATE,change_reason:MANUAL_V4_REASON,
        expected_scope_ids:manualV3ScopeIds(scopes),expected_scope_revisions:MANUAL72A_EXPECTED_REVISIONS,save_mode:MANUAL72A_SAVE_MODE,
        scopes_to_clear: scopes,
        data: payloadBatch
      };
      showLoader('Menyimpan pengagihan tugas…');

      try {
        const res = await postToBackend(payload);
        hideLoader();

        if (res && res.success) {
          Swal.fire('Berjaya', res.message||`Rekod Pengurusan Sekolah Sesi ${tahunAktif} telah dikemas kini!`, 'success');
          fetchMasterStafData(); 
        } else {
          Swal.fire('Ralat', res.error || 'Gagal menyimpan rekod.', 'error');
        }
      } catch (err) {
        hideLoader();
        manualV3ShowSaveError(err);
      }
    }

    /* ========================================================================
       SeMAKMUR Manual Pengurusan V4 - UI dinamik, seksyen, takwim, cetakan
       ======================================================================== */
    function v4ActiveGroups(){
      return (ALL_KUMPULAN||[]).filter(g=>String(g.Status||'Aktif').toLowerCase()==='aktif')
        .sort((a,b)=>(Number(a.Susunan)||99)-(Number(b.Susunan)||99)||Number(a.Nombor_Kumpulan)-Number(b.Nombor_Kumpulan));
    }
    function v4SectionOrder(cat,sec){
      if(String(sec)===String(cat))return -1;
      const hit=ALL_SEKSYEN.find(s=>s.Kategori_Pengurusan===cat&&s.Nama_Seksyen===sec);
      return hit?Number(hit.Susunan)||999:999;
    }
    function v4SortedJK(cat){
      return ALL_JAWATANKUASA.filter(j=>String(j.Kategori_Pengurusan||'')===cat)
        .sort((a,b)=>v4SectionOrder(cat,a.Seksyen||cat)-v4SectionOrder(cat,b.Seksyen||cat)
          ||(Number(a.Susunan)||9999)-(Number(b.Susunan)||9999)
          ||String(a.Nama_Jawatankuasa||'').localeCompare(String(b.Nama_Jawatankuasa||''),'ms'));
    }
    function v4OpenSubJkById(id){
      const j=ALL_JAWATANKUASA.find(x=>String(x.ID_Tugasan)===String(id));
      if(j)openSubJkDetail(j.Kategori_Pengurusan,j.Nama_Jawatankuasa);
    }
    function v4FindSupervisor(unit){
      const names={'Pentadbiran':'GPK Pentadbiran','Kurikulum':'GPK Pentadbiran','Hal Ehwal Murid':'GPK Hal Ehwal Murid','Kokurikulum':'GPK Ko Kurikulum'};
      const category=names[unit]||'GPK Pentadbiran';
      return ALL_STAF.find(s=>s.Kategori_Staf===category&&String(s.Status||'Aktif').toLowerCase()==='aktif')?.ID_Staf||'';
    }
    function v4FillSeksyen(selected){
      const kat=document.getElementById('jk_Kategori_Pengurusan')?.value||'Pentadbiran',sel=document.getElementById('jk_Seksyen');if(!sel)return;
      const options=[kat,...ALL_SEKSYEN.filter(s=>s.Kategori_Pengurusan===kat&&String(s.Status||'Aktif').toLowerCase()==='aktif').map(s=>s.Nama_Seksyen)];
      if(selected&&!options.includes(selected))options.push(selected);
      sel.innerHTML=options.map(s=>`<option value="${manualV3Escape(s)}">${manualV3Escape(s)}</option>`).join('');
      sel.value=selected||kat;
      if(!selected){const u=document.getElementById('jk_Unit_Penyelia');if(u)u.value=kat;}
    }
    const V4_KINDS=[['lokasi','Kelas & Bilik'],['subjek','Mata Pelajaran'],['kumpulan','Kumpulan Bertugas'],['seksyen','Seksyen JK']];
    let V4_CATALOG_KIND='lokasi';
    function v4OpenCatalog(kind='lokasi'){V4_CATALOG_KIND=kind;showView('viewV4Catalog');v4RenderCatalog();}
    function v4RenderCatalog(){
      const tabs=document.getElementById('v4CatalogTabs'),box=document.getElementById('v4CatalogItems');if(!tabs||!box)return;
      tabs.innerHTML=V4_KINDS.map(([k,n])=>`<button onclick="v4OpenCatalog('${k}')" class="rounded-xl px-4 py-2 text-xs font-bold ${V4_CATALOG_KIND===k?'bg-rose-600 text-white':'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${n}</button>`).join('');
      const list=V4_CATALOG_KIND==='lokasi'?ALL_LOKASI:V4_CATALOG_KIND==='subjek'?ALL_SUBJEK:V4_CATALOG_KIND==='kumpulan'?ALL_KUMPULAN:ALL_SEKSYEN;
      box.innerHTML=list.map(o=>{
        const key=V4_CATALOG_KIND==='lokasi'?'ID_Lokasi':V4_CATALOG_KIND==='subjek'?'ID_Subjek':V4_CATALOG_KIND==='kumpulan'?'Nombor_Kumpulan':'ID_Seksyen';
        const id=String(o[key]||''),name=V4_CATALOG_KIND==='lokasi'?o.Nama_Lokasi:V4_CATALOG_KIND==='subjek'?o['Nama_Subjek / Komponen']:V4_CATALOG_KIND==='kumpulan'?o.Nama_Kumpulan:o.Nama_Seksyen;
        const desc=V4_CATALOG_KIND==='lokasi'?`${o.Kategori||''} ${o.Tahap_Blok||''}`:V4_CATALOG_KIND==='subjek'?`${o.Kod_Subjek||''} · ${o.Kategori_Tahap||''}`:V4_CATALOG_KIND==='kumpulan'?'Kumpulan '+id:`${o.Kategori_Pengurusan||''} · Susunan ${o.Susunan||''}`;
        const active=String(o.Status||'Aktif').toLowerCase()==='aktif';
        return `<div class="flex items-center gap-3 justify-between p-3 border rounded-xl ${active?'bg-white':'bg-slate-50 opacity-65'}"><div><p class="font-bold text-xs">${manualV3Escape(name)} <span class="font-normal text-slate-400">(${manualV3Escape(id)})</span></p><p class="text-[11px] text-slate-500 mt-1">${manualV3Escape(desc)} · ${active?'AKTIF':'TIDAK AKTIF'}</p></div><button data-id="${manualV3Escape(id)}" onclick="v4OpenCatalogEditor(this.dataset.id)" class="shrink-0 bg-slate-100 hover:bg-rose-50 border rounded-lg px-3 py-2 text-xs font-bold"><i class="fa-solid fa-pen"></i> Edit</button></div>`;
      }).join('')||'<div class="p-6 text-center text-slate-400 text-xs">Belum ada rekod. Klik Tambah Rekod.</div>';
    }
    async function v4OpenCatalogEditor(id=''){
      const kind=V4_CATALOG_KIND,source=kind==='lokasi'?ALL_LOKASI:kind==='subjek'?ALL_SUBJEK:kind==='kumpulan'?ALL_KUMPULAN:ALL_SEKSYEN;
      const key=kind==='lokasi'?'ID_Lokasi':kind==='subjek'?'ID_Subjek':kind==='kumpulan'?'Nombor_Kumpulan':'ID_Seksyen';
      const item=source.find(x=>String(x[key])===String(id))||{};
      const input=(key,label,defaultValue='',type='text')=>`<label class="block text-left text-xs font-bold mb-1 mt-3">${label}</label><input id="v4-${key}" type="${type}" value="${manualV3Escape(defaultValue)}" class="w-full p-2.5 border border-slate-300 rounded-xl text-sm"/>`;
      const select=(key,label,choices,selected)=>`<label class="block text-left text-xs font-bold mb-1 mt-3">${label}</label><select id="v4-${key}" class="w-full p-2.5 border border-slate-300 rounded-xl text-sm">${choices.map(v=>`<option ${String(v)===String(selected)?'selected':''}>${manualV3Escape(v)}</option>`).join('')}</select>`;
      let fields='';
      if(kind==='lokasi')fields=input('Nama_Lokasi','Nama kelas / bilik',item.Nama_Lokasi||'')+select('Kategori','Kategori',['Kelas','Bilik Khas'],item.Kategori||'Kelas')+input('Tahap_Blok','Tahap / Blok (pilihan)',item.Tahap_Blok||'');
      if(kind==='subjek')fields=input('Kod_Subjek','Kod subjek',item.Kod_Subjek||'')+input('Nama_Subjek','Nama subjek / komponen',item['Nama_Subjek / Komponen']||'')+input('Subjek_Induk','Subjek induk',item.Subjek_Induk||'')+select('Kategori_Tahap','Kategori / tahun',['Tahap 1 & 2','Tahap 1','Tahap 2','Tahun 1','Tahun 2','Tahun 3','Tahun 4','Tahun 5','Tahun 6'],item.Kategori_Tahap||'Tahap 1 & 2');
      if(kind==='kumpulan')fields=input('Nama_Kumpulan','Nama kumpulan',item.Nama_Kumpulan||'')+input('Susunan','Susunan',item.Susunan||id||1,'number');
      if(kind==='seksyen')fields=select('Kategori_Pengurusan','JK Induk',['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'],item.Kategori_Pengurusan||'Pentadbiran')+input('Nama_Seksyen','Nama seksyen',item.Nama_Seksyen||'')+input('Susunan','Susunan',item.Susunan||1,'number');
      fields+=select('Status','Status',['Aktif','Tidak Aktif'],item.Status||'Aktif');
      const ans=await Swal.fire({title:id?'Kemaskini Data Induk':'Tambah Rekod Baharu',width:510,html:`<div class="text-left max-h-[65vh] overflow-auto p-1">${fields}</div>`,showCancelButton:true,confirmButtonText:'Simpan',cancelButtonText:'Batal',preConfirm:()=>{
        const values={};['Nama_Lokasi','Kategori','Tahap_Blok','Kod_Subjek','Nama_Subjek','Subjek_Induk','Kategori_Tahap','Nama_Kumpulan','Susunan','Kategori_Pengurusan','Nama_Seksyen','Status'].forEach(k=>{const el=document.getElementById('v4-'+k);if(el)values[k]=el.value.trim();});
        if(kind==='lokasi'&&!values.Nama_Lokasi||kind==='subjek'&&(!values.Kod_Subjek||!values.Nama_Subjek)||kind==='seksyen'&&!values.Nama_Seksyen){Swal.showValidationMessage('Sila isi maklumat wajib.');return false;}
        return values;
      }});
      if(!ans.isConfirmed||!ans.value)return;
      const val=ans.value;let action='',payload={};
      if(kind==='lokasi'){action='saveManualV4Catalog';payload={kind:'lokasi',item:{ID_Lokasi:id,Nama_Lokasi:val.Nama_Lokasi,Kategori:val.Kategori,Tahap_Blok:val.Tahap_Blok,Status:val.Status}};}
      if(kind==='subjek'){action='saveManualV4Catalog';payload={kind:'subjek',item:{ID_Subjek:id,Kod_Subjek:val.Kod_Subjek,'Nama_Subjek / Komponen':val.Nama_Subjek,Subjek_Induk:val.Subjek_Induk,Kategori_Tahap:val.Kategori_Tahap,Status:val.Status}};}
      if(kind==='kumpulan'){action='saveManualV4Group';payload={Nombor_Kumpulan:id?Number(id):0,Nama_Kumpulan:val.Nama_Kumpulan,Susunan:val.Susunan,Status:val.Status};}
      if(kind==='seksyen'){action='saveManualV4Section';payload={ID_Seksyen:id,Kategori_Pengurusan:val.Kategori_Pengurusan,Nama_Seksyen:val.Nama_Seksyen,Susunan:val.Susunan,Status:val.Status};}
      showLoader('Menyimpan tetapan…');try{
        const res=await postToBackend({action:action,data:payload});hideLoader();if(!res.success)throw Error(res.error||'Gagal menyimpan');
        await Swal.fire('Berjaya',res.message||'Data disimpan.','success');await fetchMasterStafData();v4OpenCatalog(kind);
      }catch(e){hideLoader();await Swal.fire('Tidak berjaya',e.message,'error');}
    }
    let V4_ORDER_DRAFT=[],V4_ORDER_CATEGORY='';
    function v4OpenOrder(){showView('viewV4Order');V4_ORDER_CATEGORY='';v4DrawOrder();}
    function v4DrawOrder(){
      const kat=document.getElementById('v4OrderCategory')?.value||'Pentadbiran';
      if(kat!==V4_ORDER_CATEGORY){V4_ORDER_CATEGORY=kat;V4_ORDER_DRAFT=v4SortedJK(kat).map(j=>({...j}));}
      const box=document.getElementById('v4OrderList');if(!box)return;
      const secs=[kat,...ALL_SEKSYEN.filter(s=>s.Kategori_Pengurusan===kat&&String(s.Status||'Aktif').toLowerCase()==='aktif').map(s=>s.Nama_Seksyen)];
      box.innerHTML=V4_ORDER_DRAFT.map((j,i)=>{
        const options=[...new Set([...secs,j.Seksyen||kat])].map(s=>`<option value="${manualV3Escape(s)}" ${s===(j.Seksyen||kat)?'selected':''}>${manualV3Escape(s)}</option>`).join('');
        return `<div class="bg-white border rounded-xl p-3 flex gap-3 flex-wrap items-center"><span class="text-slate-400 font-bold text-xs w-7">${i+1}.</span><div class="flex-1 min-w-[180px]"><p class="font-bold text-xs">${manualV3Escape(mpTitle(j.Nama_Jawatankuasa))}</p><p class="text-[11px] text-slate-500">${manualV3Escape(j.ID_Tugasan)}</p></div><select onchange="v4ChangeJkSection(${i},this.value)" class="p-2 text-xs rounded-lg border">${options}</select><div class="flex gap-1"><button onclick="v4MoveJk(${i},-1)" class="border rounded-lg px-3 py-2 hover:bg-rose-50" title="Ke atas">↑</button><button onclick="v4MoveJk(${i},1)" class="border rounded-lg px-3 py-2 hover:bg-rose-50" title="Ke bawah">↓</button></div></div>`;
      }).join('')||'<p class="text-slate-500 p-5">Tiada jawatankuasa dalam induk ini.</p>';
    }
    function v4MoveJk(index,delta){const other=index+delta;if(other<0||other>=V4_ORDER_DRAFT.length)return;[V4_ORDER_DRAFT[index],V4_ORDER_DRAFT[other]]=[V4_ORDER_DRAFT[other],V4_ORDER_DRAFT[index]];v4DrawOrder();}
    function v4ChangeJkSection(index,sec){V4_ORDER_DRAFT[index].Seksyen=sec;v4DrawOrder();}
    async function v4SaveOrder(){
      if(!V4_ORDER_DRAFT.length)return;
      const items=V4_ORDER_DRAFT.map((j,i)=>({ID_Tugasan:j.ID_Tugasan,Seksyen:j.Seksyen||j.Kategori_Pengurusan,Susunan:i+1,Unit_Penyelia:j.Unit_Penyelia||j.Kategori_Pengurusan}));
      const ok=await Swal.fire({title:'Simpan susunan?',text:'Seksyen dan kedudukan jawatankuasa akan dikemas kini. Tugasan guru kekal.',icon:'question',showCancelButton:true,confirmButtonText:'Simpan'});if(!ok.isConfirmed)return;
      showLoader('Menyimpan susunan…');try{const r=await postToBackend({action:'saveManualV4JkOrder',data:{items}});hideLoader();if(!r.success)throw Error(r.error||'Gagal');await Swal.fire('Berjaya','Susunan disimpan.','success');await fetchMasterStafData();v4OpenOrder();}catch(e){hideLoader();Swal.fire('Ralat',e.message,'error');}
    }
    function v4OpenCalendar(){showView('viewV4Calendar');v4RenderCalendar();}
    function v4RenderCalendar(){
      const box=document.getElementById('v4CalendarItems');if(!box)return;
      const q=String(document.getElementById('v4CalendarSearch')?.value||'').toLowerCase(),type=document.getElementById('v4CalendarTypeFilter')?.value||'';
      const list=[...ALL_TAKWIM].filter(e=>!type||e.Jenis===type).filter(e=>[e.Tajuk,e.Maklumat,e.Unit,e.Minggu].some(x=>String(x||'').toLowerCase().includes(q)))
        .sort((a,b)=>String(a.Tarikh_Mula||'').localeCompare(String(b.Tarikh_Mula||'')));
      box.innerHTML=list.map(e=>`<div class="bg-white border rounded-xl p-4 flex gap-3 flex-wrap items-center justify-between"><div class="flex-1 min-w-[210px]"><div class="text-[10px] font-bold text-rose-700 uppercase">${manualV3Escape(e.Jenis)} ${e.Minggu?' · Minggu '+manualV3Escape(e.Minggu):''}</div><p class="text-xs font-extrabold mt-1">${manualV3Escape(e.Tajuk)}</p><p class="text-xs text-slate-500 mt-1">${manualV3Escape(e.Tarikh_Mula)}${e.Tarikh_Tamat&&e.Tarikh_Tamat!==e.Tarikh_Mula?' — '+manualV3Escape(e.Tarikh_Tamat):''} · ${manualV3Escape(e.Unit||'Semua unit')} · ${manualV3Escape(e.Status||'Aktif')}</p></div><button data-id="${manualV3Escape(e.ID_Acara)}" onclick="v4OpenCalendarEditor(this.dataset.id)" class="border bg-slate-50 rounded-lg px-3 py-2 text-xs font-bold">Edit</button></div>`).join('')||'<div class="bg-white border rounded-xl text-center p-8 text-xs text-slate-500">Tiada aktiviti. Klik Tambah Aktiviti untuk membina takwim.</div>';
    }
    async function v4OpenCalendarEditor(id=''){
      const o=ALL_TAKWIM.find(e=>String(e.ID_Acara)===String(id))||{};
      const input=(k,label,value='',type='text')=>`<label class="block text-left text-xs font-bold mt-3 mb-1">${label}</label><input id="v4cal-${k}" type="${type}" value="${manualV3Escape(value)}" class="w-full p-2.5 border rounded-xl text-xs"/>`;
      const select=(k,label,values,selected)=>`<label class="block text-left text-xs font-bold mt-3 mb-1">${label}</label><select id="v4cal-${k}" class="w-full p-2.5 border rounded-xl text-xs">${values.map(v=>`<option value="${manualV3Escape(v.value||v)}" ${String(v.value||v)===String(selected)?'selected':''}>${manualV3Escape(v.text||v)}</option>`).join('')}</select>`;
      const weeks=[''].concat(Array.from({length:52},(_,i)=>i+1));
      const groups=[''].concat(v4ActiveGroups().map(g=>({value:g.Nombor_Kumpulan,text:g.Nama_Kumpulan})));
      const committees=[''].concat(ALL_JAWATANKUASA.map(j=>j.Nama_Jawatankuasa));
      const html=`<div class="text-left max-h-[65vh] overflow-y-auto px-1">${input('Tajuk','Tajuk acara / aktiviti',o.Tajuk||'')}
        ${select('Jenis','Jenis takwim',['SEKOLAH','CUTI','MINGGU_RPH','MINGGU_BERTUGAS','PROGRAM','MESYUARAT'],o.Jenis||'PROGRAM')}
        <div class="grid grid-cols-2 gap-3">${input('Tarikh_Mula','Tarikh mula',o.Tarikh_Mula||'','date')}${input('Tarikh_Tamat','Tarikh tamat',o.Tarikh_Tamat||'','date')}</div>
        <div class="grid grid-cols-2 gap-3">${select('Minggu','Minggu (jika berkaitan)',weeks,o.Minggu||'')}${select('Kumpulan_Bertugas','Kumpulan Bertugas',groups,o.Kumpulan_Bertugas||'')}</div>
        ${select('ID_Jawatankuasa','Khusus JK (kosong = semua)',committees,o.ID_Jawatankuasa||'')}
        ${input('Unit','Unit / sasaran',o.Unit||'')}${input('Lokasi','Tempat',o.Lokasi||'')}${input('Maklumat','Ringkasan / agenda',o.Maklumat||'')}
        <div class="grid grid-cols-2 gap-3">${input('Notifikasi_Hari','Ingatkan berapa hari awal',o.Notifikasi_Hari||7,'number')}${select('Status','Status',['Aktif','Tidak Aktif'],o.Status||'Aktif')}</div></div>`;
      const ans=await Swal.fire({title:id?'Edit Aktiviti':'Tambah Aktiviti',html,width:700,showCancelButton:true,confirmButtonText:'Simpan',preConfirm:()=>{
        const result={ID_Acara:id};['Tajuk','Jenis','Tarikh_Mula','Tarikh_Tamat','Minggu','Kumpulan_Bertugas','ID_Jawatankuasa','Unit','Lokasi','Maklumat','Notifikasi_Hari','Status'].forEach(k=>result[k]=document.getElementById('v4cal-'+k)?.value||'');
        if(!result.Tajuk||!result.Tarikh_Mula){Swal.showValidationMessage('Tajuk dan Tarikh Mula diperlukan.');return false;}return result;
      }});if(!ans.isConfirmed||!ans.value)return;
      showLoader('Menyimpan takwim…');try{
        const r=await postToBackend({action:'saveManualV4Calendar',data:ans.value});hideLoader();if(!r.success)throw Error(r.error||'Gagal menyimpan');await Swal.fire('Berjaya',r.message||'Takwim disimpan','success');await fetchMasterStafData();v4OpenCalendar();
      }catch(e){hideLoader();Swal.fire('Ralat',e.message,'error');}
    }
    function v4SetIndukEditMode(edit){
      const select=document.getElementById('selSetiausahaInduk'),off=document.getElementById('containerIndukCustomOfficers'),add=document.getElementById('v4AddIndukOfficer'),save=document.getElementById('v4SaveIndukBtn'),editBtn=document.getElementById('v4EditIndukBtn'),read=document.getElementById('v4IndukReadOnly');
      if(!select||!read)return;
      select.classList.toggle('hidden',!edit);if(off)off.classList.toggle('hidden',!edit);if(add)add.classList.toggle('hidden',!edit);
      if(save)save.classList.toggle('hidden',!edit);if(editBtn)editBtn.classList.toggle('hidden',edit);read.classList.toggle('hidden',edit);
      if(!edit){
        const records=manualV3CurrentRoles().filter(p=>p.Nama_Jawatankuasa==='JK Induk '+activeCategoryInduk);
        read.innerHTML=records.length?records.map(p=>`<div class="flex justify-between gap-3 border-b py-2"><strong>${manualV3Escape(mpTitle(p.Peranan))}</strong><span class="text-right text-slate-700">${manualV3Escape(manualV3StaffName(p.ID_Staf))}</span></div>`).join(''):'<p class="text-slate-400 italic">Belum ada pelantikan JK Induk. Klik Edit Jawatan untuk mengisi.</p>';
      }
    }
    function v4PrintManualBook(){
      const year=manualV3Year();
      const active=manualV3CurrentRoles(),staff=sortStafList(ALL_STAF.filter(s=>String(s.Status||'Aktif').toLowerCase()==='aktif'));
      const esc=manualV3Escape;
      const pages=[];
      const add=(title,chapter,content)=>pages.push({title,chapter,content});
      add('Manual Pengurusan Sekolah','Muka Depan',`<div class="cover"><div class="cover-emblem">SeMAKMUR</div><h1>BUKU MANUAL<br>PENGURUSAN SEKOLAH</h1><div class="cover-year">SESI ${esc(year)}</div><h2>SEKOLAH KEBANGSAAN SEGAMBUT MAKMUR</h2><p>Dokumen Pengagihan Jawatankuasa, Pengurusan Staf, Operasi & Takwim</p></div>`);
      add('Isi Kandungan','Isi Kandungan','__TOC__');
      const bookSections=(ALL_BUKU||[]).filter(r=>String(r.Tahun)===year&&r.Status==='Lengkap').sort((a,b)=>Number(a.Susunan||99)-Number(b.Susunan||99));
      const textToHtml=(content)=>String(content||'').split('\n').map(line=>{const trimmed=line.trim();if(/^https:\/\/[^\s]+\.(png|jpg|jpeg|webp)(\?[^\s]*)?$/i.test(trimmed))return `<p style="text-align:center"><img src="${esc(trimmed)}" style="max-width:100%;max-height:150mm;object-fit:contain"></p>`;return `<p style="white-space:pre-wrap;font-size:10pt;line-height:1.6">${esc(line)||'&nbsp;'}</p>`;}).join('');
      for(const r of bookSections){if(r.Slug==='muka_depan'){pages[0].content=pages[0].content.replace(/<\/div>\s*$/,`<p>${esc(r.Kandungan||'')}</p></div>`);}else add(r.Tajuk,r.Tajuk,textToHtml(r.Kandungan));}

      const table=(columns,rows)=>`<table><thead><tr>${columns.map(x=>'<th>'+esc(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</tbody></table>`;
      const chunks=(arr,n)=>arr.length?Array.from({length:Math.ceil(arr.length/n)},(_,i)=>arr.slice(i*n,(i+1)*n)):[[]];
      chunks(staff,19).forEach((chunk,i)=>add('Direktori Staf'+(i?' (sambungan)':''),'Direktori Staf',table(['Bil','Nama Staf','Jawatan'],chunk.map((g,j)=>[String(i*19+j+1),g.Nama_Penuh,g.Kategori_Staf]))));
      ['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'].forEach(cat=>{
        const jks=v4SortedJK(cat);const sections=[...new Set(jks.map(j=>j.Seksyen||cat))];
        sections.forEach(sec=>{
          const selected=jks.filter(j=>(j.Seksyen||cat)===sec);
          selected.forEach(j=>{
            const ass=active.filter(p=>p.Nama_Jawatankuasa===j.Nama_Jawatankuasa);
            chunks(ass,17).forEach((chunk,i)=>add(j.Nama_Jawatankuasa+(i?' (sambungan)':''),`JK ${cat} · ${sec}`,
              `<p class="section-meta">${esc(cat)} / ${esc(sec)} · ${esc(j.Nama_Jawatankuasa)}</p>`+table(['Bil','Peranan','Penyandang','Skop / Tugas'],chunk.map((r,k)=>[String(i*17+k+1),r.Peranan,manualV3StaffName(r.ID_Staf),r.Skop_Tugas_Kelas]))));
          });
        });
      });
      const cl=ALL_LOKASI.filter(l=>String(l.Kategori||'').toLowerCase()==='kelas'&&String(l.Status||'Aktif').toLowerCase()==='aktif');
      chunks(cl,18).forEach((c,i)=>add('Pengurusan Kelas'+(i?' (sambungan)':''),'Pengurusan Kelas',table(['Kelas','Guru Kelas','Guru Pembantu'],c.map(x=>{const r=statePengurusanKelas[x.Nama_Lokasi]||{};return [x.Nama_Lokasi,r.gk?manualV3StaffName(r.gk):'BELUM DIISI',r.gpk?manualV3StaffName(r.gpk):'—'];}))));
      const events=ALL_TAKWIM.filter(e=>String(e.Status||'Aktif').toLowerCase()==='aktif'&&String(e.Tarikh_Mula||'').startsWith(year)).sort((a,b)=>String(a.Tarikh_Mula).localeCompare(String(b.Tarikh_Mula)));
      chunks(events,17).forEach((c,i)=>add('Takwim Persekolahan'+(i?' (sambungan)':''),'Takwim',table(['Tarikh','Jenis','Aktiviti','Unit'],c.map(e=>[e.Tarikh_Mula,e.Jenis,e.Tajuk,e.Unit]))));
      const toc=[];let previous='';pages.forEach((p,i)=>{if(p.chapter!==previous){toc.push([p.chapter,i+1]);previous=p.chapter;}});
      pages[1].content=`<div class="toc">${toc.map(x=>`<div><span>${esc(x[0])}</span><span>${x[1]}</span></div>`).join('')}</div>`;
      const html=`<!doctype html><html lang="ms"><head><meta charset="utf-8"><title>Buku Manual Pengurusan ${esc(year)}</title><style>
        @page{size:A4 portrait;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#18243a;background:#eef2f7}
        .toolbar{position:sticky;top:0;background:#101a2c;padding:12px;color:white;text-align:center;z-index:100}button{border:0;border-radius:7px;padding:9px 18px;background:#d91e4e;color:white;font-weight:bold;cursor:pointer}
        .page{width:210mm;height:297mm;background:white;margin:12px auto;position:relative;overflow:hidden;padding:21mm 17mm 21mm;box-shadow:0 4px 20px #0002;break-after:page;page-break-after:always}
        .page header{height:18mm;border-bottom:2px solid #173963;margin-bottom:8mm;display:flex;justify-content:space-between;align-items:center;font-size:9pt;color:#21466d}
        .page h2{font-size:16pt;margin:0 0 10mm}.page h3{font-size:12pt;margin:0 0 7mm}
        .page footer{position:absolute;bottom:13mm;left:17mm;right:17mm;border-top:1px solid #cbd5e1;padding-top:3mm;display:flex;justify-content:space-between;font-size:8pt;color:#64748b}
        table{width:100%;border-collapse:collapse;font-size:8pt;line-height:1.3}th{background:#e9f0f8;text-align:left;color:#173963;padding:7px 5px;border:1px solid #dce4ef}td{vertical-align:top;padding:5px;border:1px solid #e2e8f0;word-break:break-word}
        .section-meta{font-size:8pt;color:#64748b}.cover{text-align:center;padding-top:30mm}.cover-emblem{border:4px solid #173963;display:inline-block;padding:18px;font-size:22pt;font-weight:900;color:#173963;border-radius:20px}
        .cover h1{font-size:27pt;line-height:1.25;margin-top:30mm}.cover-year{background:#173963;color:white;border-radius:9px;padding:12px;margin:16mm auto;width:60%;font-weight:bold}.cover h2{font-size:16pt}.cover p{font-size:9pt;color:#64748b}
        .toc>div{display:flex;justify-content:space-between;border-bottom:1px dotted #94a3b8;padding:10px 0;font-size:11pt}
        .page:last-child{break-after:auto;page-break-after:auto}
        @media print{body{background:white}.toolbar{display:none}.page{margin:0;box-shadow:none} }
        </style></head><body><div class="toolbar"><strong>Pratonton Buku Manual Pengurusan Sesi ${esc(year)}</strong> <button onclick="window.print()">Cetak / Simpan PDF</button></div>${pages.map((p,i)=>`<section class="page"><header><strong>SK SEGAMBUT MAKMUR</strong><span>Manual Pengurusan ${esc(year)}</span></header>${i===0?p.content:`<h2>${esc(p.title)}</h2>${p.content}`}<footer><span>Portal Digital SeMAKMUR · ${esc(p.chapter)}</span><span>Halaman ${i+1} / ${pages.length}</span></footer></section>`).join('')}</body></html>`;
      const w=window.open('','_blank');if(!w){Swal.fire('Popup disekat','Benarkan popup untuk memaparkan buku.','warning');return;}w.document.open();w.document.write(html);w.document.close();
    }

/* ===== LEGACY V5 preserved ===== */

/* SeMAKMUR Manual Pengurusan V5 — pembaikan UI berdasarkan sembilan isu. */
const V5_UNITS=['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'];
const V5_MONTHS=['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];
const V5_WEEKDAYS=['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'];
let ALL_MINGGU=[],ALL_BUKU=[],V5_BOOK_SLUG='muka_depan',V5_CAL_TAB='penuh',V5_DRAG_ID='',V5_SECT_CAT='',V5_SECT_DRAFT=[],V5_SECT_DIRTY=false,V5_ORDER_DIRTY=false;
const v5E=x=>manualV3Escape(x);
const v5Active=x=>String(x.Status||'Aktif').toLowerCase()==='aktif';
const v5Pad=x=>String(x).padStart(2,'0');
function v5ISO(d){return `${d.getFullYear()}-${v5Pad(d.getMonth()+1)}-${v5Pad(d.getDate())}`;}
function v5Date(s){const t=String(s||'').slice(0,10);if(/^\d{4}-\d\d-\d\d$/.test(t))return t;const d=new Date(s);return isNaN(d)?'':v5ISO(d);}
function v5Today(){return v5ISO(new Date());}
function v5SupervisorOrder(unit){const map={'Kurikulum':['GPK Pentadbiran','GPK Hal Ehwal Murid','GPK Ko Kurikulum'],'Hal Ehwal Murid':['GPK Hal Ehwal Murid','GPK Pentadbiran','GPK Ko Kurikulum'],'Kokurikulum':['GPK Ko Kurikulum','GPK Pentadbiran','GPK Hal Ehwal Murid']};return map[unit]||map.Kurikulum;}
function v5AdminByCategory(cat){return ALL_STAF.find(s=>s.Kategori_Staf===cat&&v5Active(s));}
function v5SupervisorNames(unit){return v5SupervisorOrder(unit).map(c=>v5AdminByCategory(c)?.Nama_Penuh||'Belum dilantik');}
function v5SupervisorLabels(unit){return v5SupervisorOrder(unit).map(c=>({id:v5AdminByCategory(c)?.ID_Staf||'',name:v5AdminByCategory(c)?.Nama_Penuh||'Belum dilantik',cat:c}));}
function v5CurrentJk(){return ALL_JAWATANKUASA.find(j=>j.Nama_Jawatankuasa===activeSubJkName);}
function v5RowsForJk(name){return manualV3CurrentRoles().filter(r=>r.Nama_Jawatankuasa===name);}
function v5RoleLabel(r){return String(r.Peranan||'').trim();}
function v5PlainRole(label,name,color='',portfolio=''){
  const portfolioText=String(portfolio||'').trim();
  const extra=portfolioText
    ? ` <span class="inline text-[11px] font-medium text-rose-700">(${v5E(portfolioText)})</span>`
    : '';
  return `<div class="flex flex-wrap items-start gap-2 border-b border-slate-200 py-2 text-xs"><strong class="w-40 shrink-0 ${color}">${v5E(mpTitle(label))}:</strong><span class="flex-1 font-semibold text-slate-800">${v5E(name||'Belum Diisi')}${extra}</span></div>`;
}
// Isu #1 — 'Tahap 1 & 2' bukan Tahap 1 sahaja.
window.v4EligibleYears=function(cat){const raw=String(cat||'').toLowerCase().replace(/\s+/g,' ').trim();if(/tahap\s*1\s*(&|dan|dan\s*juga|\+)\s*(tahap\s*)?2|tahap\s*1\s*\/\s*2/.test(raw))return [1,2,3,4,5,6];const yy=[...raw.matchAll(/tahun\s*([1-6])/g)].map(m=>Number(m[1]));if(yy.length)return [...new Set(yy)];if(raw.includes('tahap 1')&&raw.includes('tahap 2'))return [1,2,3,4,5,6];if(raw.includes('tahap 1'))return [1,2,3];if(raw.includes('tahap 2'))return [4,5,6];return [1,2,3,4,5,6];};
// Isu #2 — guru besar dan semua GPK bukan ahli bertugas mingguan.
const v5OldRenderGroups=window.renderKumpulanBertugasUI;
window.renderKumpulanBertugasUI=function(){v5OldRenderGroups();document.querySelectorAll('#v4GroupGrid select[id^="selK"]').forEach(sel=>{[...sel.options].forEach(o=>{const s=ALL_STAF.find(x=>x.ID_Staf===o.value);if(s&&(/guru besar|^gpk\b/i.test(String(s.Kategori_Staf||''))||!v5Active(s)))o.remove();});});};
// Isu #3 — status tidak aktif, tarikh keluar dipilih; tarikh masuk kekal.
function v5ToggleStaffDate(){const inactive=document.getElementById('inp_Status')?.value==='Tidak Aktif';const start=document.getElementById('v5EnterDateWrap'),exit=document.getElementById('v5ExitDateWrap');if(start)start.classList.toggle('hidden',inactive);if(exit)exit.classList.toggle('hidden',!inactive);const el=document.getElementById('inp_Tarikh_Keluar');if(el&&inactive&&!el.value)el.value=v5Today();}
const v5OldOpenEditStaff=window.openEditGuruModal;
window.openEditGuruModal=function(id){v5OldOpenEditStaff(id);document.getElementById('inp_ID_Staf').dataset.isNew='false';const s=ALL_STAF.find(x=>x.ID_Staf===id);const el=document.getElementById('inp_Tarikh_Keluar');if(el)el.value=v5Date(s?.Tarikh_Keluar||'');const x=document.getElementById('inp_Tarikh_Masuk');if(x)x.value=v5Date(s?.Tarikh_Masuk||'');v5ToggleStaffDate();};
const v5OldOpenNewStaff=window.openTambahGuruModal;
window.openTambahGuruModal=function(){v5OldOpenNewStaff();const e=document.getElementById('inp_Tarikh_Keluar');if(e)e.value='';v5ToggleStaffDate();};
// Isu #4 — hanya seksyen berdaftar, tambah terus dari popup.
window.v4FillSeksyen=function(selected=''){const cat=document.getElementById('jk_Kategori_Pengurusan')?.value||'Pentadbiran',sel=document.getElementById('jk_Seksyen');if(!sel)return;const arr=ALL_SEKSYEN.filter(s=>s.Kategori_Pengurusan===cat&&v5Active(s)).sort((a,b)=>Number(a.Susunan||999)-Number(b.Susunan||999));sel.innerHTML='<option value="">-- Pilih Seksyen (wajib) --</option>'+arr.map(s=>`<option value="${v5E(s.Nama_Seksyen)}">${v5E(mpTitle(s.Nama_Seksyen))}</option>`).join('');sel.value=arr.some(s=>s.Nama_Seksyen===selected)?selected:'';};
window.v5AddSectionInline=async function(){const inp=document.getElementById('jk_Seksyen_Baharu'),cat=document.getElementById('jk_Kategori_Pengurusan')?.value;const name=inp?.value.trim();if(!name){Swal.fire('Nama seksyen diperlukan','Taip nama seksyen sebelum klik + Seksyen.','warning');return;}if(ALL_SEKSYEN.some(s=>s.Kategori_Pengurusan===cat&&s.Nama_Seksyen.toLowerCase()===name.toLowerCase()&&v5Active(s))){v4FillSeksyen(name);inp.value='';return;}showLoader('Mendaftarkan seksyen…');try{const r=await postToBackend({action:'saveManualV4Section',data:{Kategori_Pengurusan:cat,Nama_Seksyen:name,Status:'Aktif',Susunan:ALL_SEKSYEN.filter(s=>s.Kategori_Pengurusan===cat).length+1}});if(!r.success)throw Error(r.error||'Gagal');ALL_SEKSYEN.push({Kategori_Pengurusan:cat,Nama_Seksyen:name,Status:'Aktif',Susunan:ALL_SEKSYEN.length+1});v4FillSeksyen(name);inp.value='';}catch(e){Swal.fire('Seksyen tidak disimpan',e.message,'error');}finally{hideLoader();}};
const v5OldSaveJk=window.simpanMasterJawatankuasa;
window.simpanMasterJawatankuasa=async function(e){const sec=document.getElementById('jk_Seksyen')?.value,inp=document.getElementById('jk_Seksyen_Baharu');if(inp?.value.trim()){e.preventDefault();await Swal.fire('Tambah Seksyen dahulu','Klik butang + Seksyen untuk mendaftar dan memilih seksyen baharu sebelum menyimpan JK.','info');return;}if(!sec){e.preventDefault();Swal.fire('Seksyen wajib','Sila pilih seksyen yang telah berdaftar.','warning');return;}return v5OldSaveJk(e);};
const v5OldEditJk=window.editMasterJawatankuasa;
window.editMasterJawatankuasa=function(id){v5OldEditJk(id);const j=ALL_JAWATANKUASA.find(x=>String(x.ID_Tugasan)===String(id));v4FillSeksyen(j?.Seksyen||'');const u=document.getElementById('jk_Unit_Penyelia');if(u)u.value=['Kurikulum','Hal Ehwal Murid','Kokurikulum'].includes(j?.Unit_Penyelia)?j.Unit_Penyelia:'Kurikulum';};
const v5OldNewJk=window.openModalJawatankuasa;
window.openModalJawatankuasa=function(){v5OldNewJk();const u=document.getElementById('jk_Unit_Penyelia');if(u)u.value='Kurikulum';};
// Isu #4: pengurusan seksyen dipisahkan mengikut JK Induk, pemegang seret 6 titik.
const v5OldRenderCatalog=window.v4RenderCatalog;
window.v4RenderCatalog=function(){v5OldRenderCatalog();if(V4_CATALOG_KIND!=='seksyen')return;const box=document.getElementById('v4CatalogItems');if(!box)return;box.innerHTML=V5_UNITS.map(cat=>{const list=ALL_SEKSYEN.filter(s=>s.Kategori_Pengurusan===cat).sort((a,b)=>Number(a.Susunan||999)-Number(b.Susunan||999));return `<div class="bg-white border rounded-2xl p-4 mb-4"><div class="flex justify-between items-center border-b pb-3 mb-3 gap-3"><h3 class="font-extrabold text-sm">JK Induk ${v5E(cat)}</h3><button onclick="v5SaveSectionOrder('${cat}')" data-v5-secsave="${cat}" disabled class="px-3 py-2 bg-emerald-700 text-white disabled:bg-slate-200 disabled:text-slate-500 rounded-lg text-xs font-bold">Simpan Susunan</button></div><div id="v5-sec-${V5_UNITS.indexOf(cat)}" class="space-y-2">${list.map((s,i)=>`<div draggable="true" data-sec-id="${v5E(s.ID_Seksyen)}" ondragstart="v5SectionDrag(event)" ondragover="event.preventDefault()" ondrop="v5SectionDrop(event,'${v5E(cat)}')" class="flex items-center gap-3 border rounded-xl p-3 ${v5Active(s)?'':'opacity-50'}"><span class="cursor-grab text-slate-500 text-lg" title="Seret untuk susun"><i class="fa-solid fa-grip-vertical"></i></span><span class="flex-1 font-bold text-xs">${v5E(mpTitle(s.Nama_Seksyen))}</span><button data-id="${v5E(s.ID_Seksyen)}" onclick="v4OpenCatalogEditor(this.dataset.id)" class="border rounded-lg px-3 py-2 text-xs">Edit</button><button type="button" data-id="${v5E(s.ID_Seksyen)}" onclick="mpDeleteSection(this.dataset.id)" class="border rounded-lg px-3 py-2 text-xs text-rose-700">Padam</button></div>`).join('')||'<p class="text-xs text-slate-400 italic">Belum ada seksyen. Klik Tambah Rekod.</p>'}</div></div>`;}).join('');box.insertAdjacentHTML('afterbegin',mpPrepPanel());};
const v5OldCatalogEditor=window.v4OpenCatalogEditor;
window.v4OpenCatalogEditor=async function(id=''){if(V4_CATALOG_KIND!=='seksyen')return v5OldCatalogEditor(id);const old=ALL_SEKSYEN.find(s=>String(s.ID_Seksyen)===String(id))||{};const cats=V5_UNITS.map(c=>`<option ${c===(old.Kategori_Pengurusan||'Pentadbiran')?'selected':''}>${v5E(c)}</option>`).join('');const ans=await Swal.fire({title:id?'Edit Seksyen':'Tambah Seksyen',html:`<div class="text-left"><label class="text-xs font-bold">JK Induk</label><select id="v5-cat" class="w-full border rounded-xl p-3 mt-1 mb-4">${cats}</select><label class="text-xs font-bold">Nama Seksyen</label><input id="v5-secname" value="${v5E(old.Nama_Seksyen||'')}" class="w-full border rounded-xl p-3 mt-1 mb-4"/><label class="text-xs font-bold">Status</label><select id="v5-secstatus" class="w-full border rounded-xl p-3 mt-1"><option ${old.Status==='Aktif'?'selected':''}>Aktif</option><option ${old.Status==='Tidak Aktif'?'selected':''}>Tidak Aktif</option></select><p class="text-xs text-slate-500 mt-3">Susunan dikawal menggunakan ikon enam titik dalam senarai, bukan nombor manual.</p></div>`,showCancelButton:true,confirmButtonText:'Simpan',preConfirm:()=>{const n=document.getElementById('v5-secname')?.value.trim();if(!n){Swal.showValidationMessage('Nama Seksyen wajib.');return false;}return {ID_Seksyen:id,Kategori_Pengurusan:document.getElementById('v5-cat').value,Nama_Seksyen:n,Status:document.getElementById('v5-secstatus').value,Susunan:old.Susunan||ALL_SEKSYEN.length+1};}});if(!ans.isConfirmed||!ans.value)return;showLoader('Menyimpan seksyen…');try{const r=await postToBackend({action:'saveManualV4Section',data:ans.value});if(!r.success)throw Error(r.error||'Gagal');await fetchMasterStafData();v4OpenCatalog('seksyen');}catch(e){Swal.fire('Ralat',e.message,'error');}finally{hideLoader();}};
window.v5SectionDrag=function(ev){V5_DRAG_ID=ev.currentTarget.dataset.secId;ev.dataTransfer.effectAllowed='move';};
window.v5SectionDrop=function(ev,cat){ev.preventDefault();const container=ev.currentTarget.parentElement,source=container.querySelector(`[data-sec-id="${V5_DRAG_ID}"]`);if(!source||source===ev.currentTarget)return;const nodes=[...container.children],before=nodes.indexOf(source)>nodes.indexOf(ev.currentTarget);container.insertBefore(source,before?ev.currentTarget:ev.currentTarget.nextSibling);const button=document.querySelector(`[data-v5-secsave="${cat}"]`);if(button)button.disabled=false;};
window.v5SaveSectionOrder=async function(cat){const container=document.getElementById('v5-sec-'+V5_UNITS.indexOf(cat));const ids=[...container.querySelectorAll('[data-sec-id]')].map(x=>x.dataset.secId);if(!ids.length)return;showLoader('Menyimpan susunan seksyen…');try{const r=await postToBackend({action:'saveManualV5SectionOrder',data:{kategori:cat,ids}});if(!r.success)throw Error(r.error||'Gagal');ALL_SEKSYEN.filter(x=>x.Kategori_Pengurusan===cat).forEach(s=>{s.Susunan=ids.indexOf(String(s.ID_Seksyen))+1;});v4RenderCatalog();}catch(e){Swal.fire('Gagal Simpan',e.message,'error');}finally{hideLoader();}};
// Isu #5 — JK induk: setiausaha dan pegawai tambahan di dalam kotak pimpinan.
const v5OldOpenInduk=window.openIndukOverview;
window.openIndukOverview=function(cat){v5OldOpenInduk(cat);window.v4SetIndukEditMode(false);};
window.v4SetIndukEditMode=function(edit){const ids=['selSetiausahaInduk','containerIndukCustomOfficers','v4AddIndukOfficer','v4SaveIndukBtn','v5CancelIndukBtn'];ids.forEach(id=>document.getElementById(id)?.classList.toggle('hidden',!edit));document.getElementById('v4EditIndukBtn')?.classList.toggle('hidden',edit);const su=document.getElementById('v5IndukSuRead'),off=document.getElementById('v5IndukOfficersRead');if(su)su.classList.toggle('hidden',edit);if(off)off.classList.toggle('hidden',edit);document.getElementById('v4IndukReadOnly')?.classList.add('hidden');if(!edit){const records=v5RowsForJk('JK Induk '+activeCategoryInduk);const suRow=records.find(r=>v5RoleLabel(r)==='Setiausaha');if(su)su.textContent=suRow?manualV3StaffName(suRow.ID_Staf):'Belum Diisi';const extra=records.filter(r=>r.Peranan!=='Setiausaha');if(off)off.innerHTML=extra.map(r=>v5PlainRole(r.Peranan,manualV3StaffName(r.ID_Staf))).join('');}};
window.v5CancelInduk=function(){openIndukOverview(activeCategoryInduk);};
// Isu #6 — naib JK kecil diambil secara automatik dan mod view bersih.
window.v5SetSubEditMode=function(edit){
 const root=document.querySelector('#viewSubJkDetail > div');if(!root)return;
 [...root.children].slice(1).forEach(el=>{if(el.id!=='v5SubSummary')el.classList.toggle('hidden',!edit);});
 let summary=document.getElementById('v5SubSummary');if(!summary){summary=document.createElement('div');summary.id='v5SubSummary';root.insertBefore(summary,root.children[1]);}
 summary.classList.toggle('hidden',edit);
 root.querySelector('button[onclick="simpanDetailSubJk()"]')?.classList.toggle('hidden',!edit);
 document.getElementById('v5SubEditBtn')?.classList.toggle('hidden',edit);
 document.getElementById('v5SubCancelBtn')?.classList.toggle('hidden',!edit);
 if(!edit){
  const lead=v5AdminByCategory('Guru Besar'),unit=manual731SubUnit(v5CurrentJk(),activeCategoryInduk);
  let html=v5PlainRole('Pengerusi',lead?.Nama_Penuh||'Belum Diisi');
  v5SupervisorNames(unit).forEach((name,i)=>html+=v5PlainRole('Naib Pengerusi '+(i+1),name));
  const rows=v5RowsForJk(activeSubJkName).filter(r=>!manual731AutoRole(r.Peranan));
  if(!rows.length)html+='<p class="text-slate-400 italic pt-2">Belum ada jawatan tambahan bagi sesi '+manualV3Escape(manualV3Year())+'.</p>';
  [...rows.filter(r=>v7313IsManualOfficer_(r.Peranan)),...rows.filter(r=>!v7313IsManualOfficer_(r.Peranan))].forEach(r=>html+=v5PlainRole(r.Peranan,manualV3StaffName(r.ID_Staf),'',String(r.Skop_Tugas_Kelas||'')===activeSubJkName?'':r.Skop_Tugas_Kelas));
  summary.innerHTML='<div class="bg-slate-50 rounded-xl border p-4">'+html+'</div>';
 }
};
window.v5CancelSub=function(){clearManualV3Dirty();openSubJkDetail(activeCategoryInduk,activeSubJkName);};
// V6.6 — Pengurusan paparan silang: satu JK rasmi, banyak paparan induk, tiada pelantikan baharu.
let V66_LINKS=[];
let V66_FORM_LINKS=[];
const V66_UNITS=['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'];
function v66Sections(unit){return ALL_SEKSYEN.filter(s=>String(s.Kategori_Pengurusan)===unit&&v5Active(s)).sort((a,b)=>(Number(a.Susunan)||999)-(Number(b.Susunan)||999));}
function v66CrossFormInit(jkId){
 V66_FORM_LINKS=jkId?V66_LINKS.filter(r=>String(r.ID_Tugasan)===String(jkId)&&String(r.Sesi)===manualV3Year()).map(r=>({...r})):[];
 v66RenderFormCross();
}
function v66CrossAdd(){
 const home=document.getElementById('jk_Kategori_Pengurusan')?.value;
 const used=new Set(V66_FORM_LINKS.map(x=>x.Induk_Sasaran));
 const possible=V66_UNITS.filter(unit=>unit!==home&&!used.has(unit)&&v66Sections(unit).length);
 if(!possible.length){Swal.fire('Tiada induk sasaran tersedia','Induk sasaran memerlukan sekurang-kurangnya satu seksyen aktif. Daftar seksyen dahulu melalui Tetapan Data Induk.','info');return;}
 const target=possible[0];V66_FORM_LINKS.push({Induk_Sasaran:target,Seksyen_Sasaran:v66Sections(target)[0].Nama_Seksyen,Label_Paparan:''});
 v66RenderFormCross();
}
function v66CrossRemove(i){V66_FORM_LINKS.splice(i,1);v66RenderFormCross();}
function v66CrossSelectTarget(i,val){
 const unit=String(val||'');V66_FORM_LINKS[i].Induk_Sasaran=unit;
 V66_FORM_LINKS[i].Seksyen_Sasaran=v66Sections(unit)[0]?.Nama_Seksyen||'';
 v66RenderFormCross();
}
function v66CrossSelectSection(i,val){V66_FORM_LINKS[i].Seksyen_Sasaran=String(val||'');}
function v66CrossEditLabel(i,val){V66_FORM_LINKS[i].Label_Paparan=String(val||'');}
function v66RenderFormCross(){
 const box=document.getElementById('v66CrossRows');if(!box)return;
 const home=document.getElementById('jk_Kategori_Pengurusan')?.value;
 const note=document.getElementById('v66CrossNotice');
 if(note)note.textContent='Rujukan silang untuk sesi '+manualV3Year()+'. Tidak mewujudkan pelantikan atau mata merit kedua.';
 box.innerHTML=V66_FORM_LINKS.map((row,i)=>{
  const options=V66_UNITS.filter(unit=>unit!==home).map(unit=>`<option value="${v5E(unit)}" ${unit===row.Induk_Sasaran?'selected':''}>JK Induk ${v5E(unit)}</option>`).join('');
  const sections=v66Sections(row.Induk_Sasaran);
  const secs=sections.map(s=>`<option value="${v5E(s.Nama_Seksyen)}" ${s.Nama_Seksyen===row.Seksyen_Sasaran?'selected':''}>${v5E(mpTitle(s.Nama_Seksyen))}</option>`).join('');
  return `<div class="border rounded-xl bg-white p-3 space-y-2"><div class="flex gap-2 items-center justify-between"><b class="text-xs text-slate-700">Paparan tambahan ${i+1}</b><button type="button" onclick="v66CrossRemove(${i})" class="text-rose-700 text-[11px] font-bold border border-rose-200 px-2 py-1 rounded-lg">Buang</button></div><label class="block text-[11px] font-bold text-slate-600">JK Induk sasaran</label><select class="w-full border rounded-lg p-2" onchange="v66CrossSelectTarget(${i},this.value)">${options}</select><label class="block text-[11px] font-bold text-slate-600">Seksyen paparan</label><select class="w-full border rounded-lg p-2" onchange="v66CrossSelectSection(${i},this.value)">${secs||'<option value="">Tiada seksyen aktif; daftar seksyen dahulu</option>'}</select><label class="block text-[11px] font-bold text-slate-600">Label khusus dalam induk sasaran (pilihan)</label><input class="w-full border rounded-lg p-2" maxlength="140" value="${v5E(row.Label_Paparan||'')}" oninput="v66CrossEditLabel(${i},this.value)" placeholder="Contoh: Penyelaras NILAM"/></div>`;
 }).join('')||'<p class="text-[11px] text-slate-500 italic">Tiada paparan tambahan. JK akan muncul hanya di induk asal.</p>';
 const add=document.getElementById('v66CrossAddBtn');if(add)add.disabled=V66_FORM_LINKS.length>=3;
}
function v66CrossPayload(){
 const home=document.getElementById('jk_Kategori_Pengurusan').value;
 const used=new Set();
 return V66_FORM_LINKS.map(row=>{
  const target=String(row.Induk_Sasaran||'').trim(),section=String(row.Seksyen_Sasaran||'').trim(),label=String(row.Label_Paparan||'').trim();
  if(!V66_UNITS.includes(target)||target===home)throw Error('Induk paparan tambahan mesti berbeza daripada induk asal.');
  if(used.has(target))throw Error('Induk '+target+' dipilih lebih daripada sekali.');used.add(target);
  if(!v66Sections(target).some(s=>s.Nama_Seksyen===section))throw Error('Sila pilih seksyen aktif bagi induk '+target+'.');
  if(label.length>140||/[<>\x00-\x1f]/.test(label)||/^[=+\-@]/.test(label))throw Error('Label mengandungi aksara tidak dibenarkan.');
  return {Induk_Sasaran:target,Seksyen_Sasaran:section,Label_Paparan:label};
 });
}
window.v66EditCrossLabel=async function(id,target){
 const year=manualV3Year(),current=V66_LINKS.find(x=>String(x.ID_Tugasan)===String(id)&&String(x.Sesi)===year&&x.Induk_Sasaran===target);
 if(!current)return;
 const j=ALL_JAWATANKUASA.find(x=>String(x.ID_Tugasan)===String(id));if(!j)return;
 const ans=await Swal.fire({title:'Edit Label Rujukan Silang',html:`<p class="text-left text-xs text-slate-500 mb-2">Paparan JK Induk ${v5E(target)} sahaja. Nama rasmi dan pelantikan tidak berubah.</p>`,input:'text',inputValue:current.Label_Paparan||v65Label_(j),inputAttributes:{maxlength:'140'},showCancelButton:true,showDenyButton:true,confirmButtonText:'Simpan',denyButtonText:'Gunakan Label Asal',preConfirm:v=>String(v||'').trim()});
 if(!ans.isConfirmed&&!ans.isDenied)return;
 const label=ans.isDenied?'':String(ans.value||'').trim();
 const links=V66_LINKS.filter(x=>String(x.ID_Tugasan)===String(id)&&String(x.Sesi)===year).map(x=>({Induk_Sasaran:x.Induk_Sasaran,Seksyen_Sasaran:x.Seksyen_Sasaran,Label_Paparan:x.Induk_Sasaran===target?label:x.Label_Paparan}));
 try{
  showLoader('Menyimpan label rujukan silang…');
  const res=await postToBackend({action:'manualV66CrossSave',data:{ID_Tugasan:id,Sesi:year,Paparan:links}});
  if(!res?.success)throw Error(res?.error||'Simpan label tidak berjaya.');
  V66_LINKS=V66_LINKS.filter(x=>!(String(x.ID_Tugasan)===String(id)&&String(x.Sesi)===year)).concat(links.map(x=>({...x,ID_Tugasan:id,Sesi:year})));
  renderMappingSubJkList(activeCategoryInduk);hideLoader();Swal.fire('Berjaya','Label paparan tambahan telah dikemas kini.','success');
 }catch(ex){hideLoader();Swal.fire('Gagal Simpan Label',String(ex.message||ex),'error');}
};
function v66EditCrossSource(id){
 editMasterJawatankuasa(id);
 document.getElementById('v66CrossPanel')?.scrollIntoView({behavior:'smooth',block:'center'});
}
function v66IndukEntries(cat){
 const native=v4SortedJK(cat).map(j=>({j,section:j.Seksyen||'Belum Dikelaskan',cross:null}));
 const cross=V66_LINKS.filter(l=>String(l.Sesi)===manualV3Year()&&String(l.Induk_Sasaran)===cat).map(l=>{
  const j=ALL_JAWATANKUASA.find(x=>String(x.ID_Tugasan)===String(l.ID_Tugasan));
  if(!j||String(j.Kategori_Pengurusan)===cat||!v66Sections(cat).some(s=>s.Nama_Seksyen===l.Seksyen_Sasaran))return null;
  return {j,section:l.Seksyen_Sasaran,cross:l};
 }).filter(Boolean);
 return [...native,...cross].sort((a,b)=>v4SectionOrder(cat,a.section)-v4SectionOrder(cat,b.section)||Number(a.j.Susunan||999)-Number(b.j.Susunan||999)||String(a.j.Nama_Jawatankuasa).localeCompare(String(b.j.Nama_Jawatankuasa),'ms'));
}

// Isu #6.5 #6.6 — senarai penyelaras grouped by sections, tanpa skop kurungan.
// V6.5: Induk boleh mengedit label paparan tanpa mengubah nama rasmi jawatankuasa.
let V65_LABELS=[];
// BB-0051: hanya pegawai manual PERTAMA dalam susunan detail JK menjadi wakil di induk.
// Ikut susunan rekod aktif yang sama seperti editor; tiada ranking gelaran/master.
function v7313IsManualOfficer_(title){
 const t=String(title||'').trim();
 return !!t&&!manual731AutoRole(t)&&!/^(ajk|ahli jawatankuasa)/i.test(t);
}
function v7313FirstOfficer_(j,rows=manualV3CurrentRoles()){
 const r=rows.find(r=>r.Nama_Jawatankuasa===j.Nama_Jawatankuasa&&String(r.Tahun||'')===manualV3Year()&&String(r.Status||'Aktif').trim().toLowerCase()==='aktif'&&v7313IsManualOfficer_(r.Peranan)&&String(r.ID_Staf||'').trim());
 return r?{role:String(r.Peranan).trim(),id:String(r.ID_Staf).trim()}:null;
}
function v65AutoLabel_(j,officer=v7313FirstOfficer_(j)){
 const name=String(j.Nama_Jawatankuasa||'').trim().replace(/^(Jawatankuasa|JK)\s+/i,'').replace(/\s+/g,' ').trim();
 if(!officer)return name;
 const role=officer.role.trim().replace(/\s+/g,' ');
 // Elak Ketua Panitia Panitia BM / Ketua Rumah Sukan Rumah Sukan Kuning.
 const a=role.split(' '),b=name?name.split(' '):[];
 let overlap=0;
 for(let n=Math.min(a.length,b.length);n>0;n--){
  if(a.slice(-n).join(' ').toLowerCase()===b.slice(0,n).join(' ').toLowerCase()){overlap=n;break;}
 }
 return [role,...b.slice(overlap)].join(' ').trim();
}
function v65Label_(j,officer=v7313FirstOfficer_(j)){
 const row=V65_LABELS.find(r=>String(r.ID_Tugasan)===String(j.ID_Tugasan)&&String(r.Sesi)===manualV3Year());
 return String(row?.Label_Paparan||'').trim()||v65AutoLabel_(j,officer);
}
function v7313IndukEntry_(entry,rows=manualV3CurrentRoles(),nameFn=manualV3StaffName){
 const j=entry.j,officer=v7313FirstOfficer_(j,rows);
 const label=String(entry.cross?.Label_Paparan||'').trim()||v65Label_(j,officer);
 return {label,holder:officer?String(nameFn(officer.id)||officer.id):'',officer};
}
window.v65EditJkLabel=async function(id){
 const j=ALL_JAWATANKUASA.find(x=>String(x.ID_Tugasan)===String(id));if(!j)return;
 const initial=V65_LABELS.find(x=>String(x.ID_Tugasan)===String(id)&&String(x.Sesi)===manualV3Year());
 const ans=await Swal.fire({title:'Edit Label Paparan JK Induk',html:`<div class="text-left text-xs text-slate-600 mb-2"><strong>Nama rasmi:</strong> ${manualV3Escape(j.Nama_Jawatankuasa)}<br>Label hanya digunakan untuk paparan JK Induk dan cetakan. Pelantikan tidak berubah.</div>`,input:'text',inputValue:initial?.Label_Paparan||v65AutoLabel_(j),inputAttributes:{maxlength:'140'},showCancelButton:true,confirmButtonText:'Simpan Label',cancelButtonText:'Batal',showDenyButton:true,denyButtonText:'Pulihkan Automatik',preConfirm:v=>String(v||'').trim()});
 if(!ans.isConfirmed&&!ans.isDenied)return;
 const label=ans.isDenied?'':String(ans.value||'').trim();
 try{
   showLoader('Menyimpan label JK Induk…');
   const res=await postToBackend({action:'manualV65LabelSave',data:{ID_Tugasan:id,Sesi:manualV3Year(),Label_Paparan:label}});
   if(!res||!res.success)throw Error(res?.error||'Gagal menyimpan label.');
   V65_LABELS=V65_LABELS.filter(x=>!(String(x.ID_Tugasan)===String(id)&&String(x.Sesi)===manualV3Year()));
   V65_LABELS.push({ID_Tugasan:id,Sesi:manualV3Year(),Label_Paparan:label});
   renderMappingSubJkList(activeCategoryInduk);
   hideLoader();
   Swal.fire('Berjaya',label?'Label paparan dikemas kini.':'Label automatik dipulihkan.','success');
 }catch(ex){hideLoader();Swal.fire('Ralat',String(ex.message||ex),'error');}
};
window.v7312OpenIndukJk=async function(id){
 const year=manualV3Year();
 if(MANUAL73_LOADED_YEAR!==year)return;
 const matches=ALL_JAWATANKUASA.filter(x=>String(x.ID_Tugasan)===String(id));
 if(matches.length!==1)return;
 const j=matches[0];
 renderSidebarMenu('category',j.Kategori_Pengurusan);
 openSubJkDetail(j.Kategori_Pengurusan,j.Nama_Jawatankuasa);
};
function v7312RenderIndukSubJk_(cat){
 const box=document.getElementById('boxMappingSubJk');if(!box)return;
 const sections=v66Sections(cat),entries=v66IndukEntries(cat),assignments=manualV3CurrentRoles();
 const names=[...new Set([...sections.map(s=>s.Nama_Seksyen),...entries.map(e=>e.section)])];
 box.innerHTML=names.map(sec=>{
  const rows=entries.filter(e=>e.section===sec);if(!rows.length)return '';
  return `<div class="rounded-xl border overflow-hidden"><h4 class="bg-slate-200 text-slate-700 font-extrabold text-xs px-4 py-3">${v5E(mpTitle(sec))}</h4>${rows.map(entry=>{
   const j=entry.j,{label,holder}=v7313IndukEntry_(entry,assignments);
   const tag=entry.cross?`<span class="text-[10px] text-slate-500">Rujukan daripada JK Induk ${v5E(j.Kategori_Pengurusan)} · Tiada pelantikan tambahan</span>`:'';
   const edit=entry.cross?`<button type="button" data-id="${v5E(j.ID_Tugasan)}" data-target="${v5E(cat)}" onclick="v66EditCrossLabel(this.dataset.id,this.dataset.target)" class="text-[10px] font-bold text-rose-700 border border-rose-200 rounded-lg px-2 py-1"><i class="fa-solid fa-pen"></i> Edit Label</button><button type="button" data-id="${v5E(j.ID_Tugasan)}" onclick="v66EditCrossSource(this.dataset.id)" title="Ubah paparan tambahan pada jawatankuasa asal" class="text-[10px] font-bold text-cyan-800 border border-cyan-200 hover:bg-cyan-50 rounded-lg px-2 py-1">Ubah Rujukan</button>`:`<button type="button" data-id="${v5E(j.ID_Tugasan)}" onclick="v65EditJkLabel(this.dataset.id)" title="Edit label paparan" class="text-[10px] font-bold text-rose-700 border border-rose-200 hover:bg-rose-50 rounded-lg px-2 py-1"><i class="fa-solid fa-pen"></i> Edit Label</button>`;
   return `<div class="px-4 py-3 flex flex-wrap items-center gap-3 border-t bg-white hover:bg-slate-50"><button type="button" data-id="${v5E(j.ID_Tugasan)}" onclick="v7312OpenIndukJk(this.dataset.id)" title="Buka jawatankuasa" class="min-w-0 flex-1 flex flex-wrap items-center justify-between gap-3 rounded-lg text-left hover:text-cyan-800 focus-visible:ring-2 focus-visible:ring-cyan-500"><span class="min-w-0 flex-1"><span class="font-bold block">${v5E(mpTitle(label))} <i aria-hidden="true" class="fa-solid fa-chevron-right text-[10px] text-slate-400 ml-1"></i></span>${tag}</span><span class="font-semibold text-right break-words ${holder?'':'italic text-slate-400'}">${holder?v5E(holder):'Belum Diisi'}</span></button><div class="flex flex-wrap items-center gap-2">${edit}</div></div>`;
  }).join('')}</div>`;
 }).join('')||'<p class="text-slate-400 italic">Tiada jawatankuasa didaftarkan.</p>';
}

// Isu #7 — susun JK di bawah seksyen yang jelas, drag/drop, dirty state.
window.v4DrawOrder=function(){const cat=document.getElementById('v4OrderCategory')?.value||'Pentadbiran';if(cat!==V4_ORDER_CATEGORY){V4_ORDER_CATEGORY=cat;V4_ORDER_DRAFT=v4SortedJK(cat).map(x=>({...x}));V5_ORDER_DIRTY=false;}const box=document.getElementById('v4OrderList');if(!box)return;const secs=ALL_SEKSYEN.filter(s=>s.Kategori_Pengurusan===cat&&v5Active(s)).sort((a,b)=>Number(a.Susunan||999)-Number(b.Susunan||999));const names=[...new Set([...secs.map(s=>s.Nama_Seksyen),...V4_ORDER_DRAFT.map(j=>j.Seksyen||'Belum Dikelaskan')])];box.innerHTML=names.map(sec=>{const rows=V4_ORDER_DRAFT.filter(j=>(j.Seksyen||'Belum Dikelaskan')===sec);return `<div class="bg-white border rounded-xl mb-4 overflow-hidden"><div class="bg-slate-100 p-3 font-extrabold text-xs">${v5E(mpTitle(sec))} <span class="text-slate-400 font-normal">(${rows.length})</span></div><div class="p-2 space-y-2" data-v5-group="${v5E(sec)}">${rows.map(j=>`<div draggable="true" data-v5-jkid="${v5E(j.ID_Tugasan)}" ondragstart="v5JkDrag(event)" ondragover="event.preventDefault()" ondrop="v5JkDrop(event)" class="flex flex-wrap items-center gap-3 p-3 border rounded-lg"><span class="cursor-grab text-slate-500" title="Seret untuk ubah kedudukan"><i class="fa-solid fa-grip-vertical"></i></span><span class="font-bold text-xs flex-1 min-w-32">${v5E(mpTitle(j.Nama_Jawatankuasa))}</span><select onchange="v5MoveJkToSection(this.dataset.id,this.value)" data-id="${v5E(j.ID_Tugasan)}" class="text-xs border rounded-lg p-2"><option value="">-- Pilih seksyen --</option>${secs.map(s=>`<option value="${v5E(s.Nama_Seksyen)}" ${s.Nama_Seksyen===sec?'selected':''}>${v5E(mpTitle(s.Nama_Seksyen))}</option>`).join('')}</select></div>`).join('')}</div></div>`;}).join('');v5OrderState();};
window.v5OrderState=function(){const status=document.getElementById('v5OrderStatus'),btn=document.getElementById('v5OrderSaveBtn');if(status){status.innerText=V5_ORDER_DIRTY?'● Belum disimpan':'✓ Tiada perubahan';status.className='text-xs '+(V5_ORDER_DIRTY?'text-amber-700 font-bold':'text-slate-400');}if(btn)btn.disabled=!V5_ORDER_DIRTY;};
window.v5JkDrag=ev=>{V5_DRAG_ID=ev.currentTarget.dataset.v5Jkid;ev.dataTransfer.effectAllowed='move';};
window.v5JkDrop=function(ev){ev.preventDefault();const dest=ev.currentTarget,source=document.querySelector(`[data-v5-jkid="${V5_DRAG_ID}"]`);if(!source||source===dest)return;const parent=dest.parentElement,sec=parent.dataset.v5Group;const idx=V4_ORDER_DRAFT.findIndex(j=>String(j.ID_Tugasan)===V5_DRAG_ID);if(idx<0)return;const item=V4_ORDER_DRAFT.splice(idx,1)[0];item.Seksyen=sec;const target=V4_ORDER_DRAFT.findIndex(j=>String(j.ID_Tugasan)===dest.dataset.v5Jkid);V4_ORDER_DRAFT.splice(Math.max(target,0),0,item);V5_ORDER_DIRTY=true;v4DrawOrder();};
window.v5MoveJkToSection=function(id,sec){const i=V4_ORDER_DRAFT.findIndex(j=>String(j.ID_Tugasan)===String(id));if(i<0||!sec)return;const j=V4_ORDER_DRAFT.splice(i,1)[0];j.Seksyen=sec;let insert=V4_ORDER_DRAFT.map(x=>x.Seksyen).lastIndexOf(sec);V4_ORDER_DRAFT.splice(insert+1,0,j);V5_ORDER_DIRTY=true;v4DrawOrder();};
const v5OldSaveOrder=window.v4SaveOrder;
window.v4SaveOrder=async function(){if(!V5_ORDER_DIRTY)return;await v5OldSaveOrder();};
// Isu #9 — Takwim penuh: satu acara boleh merentasi tarikh serta unit; minggu berasingan daripada acara.
function v5WeekForDate(date){return ALL_MINGGU.find(w=>String(w.Sesi)===manualV3Year()&&v5Active(w)&&String(w.Tarikh_Mula)<=date&&String(w.Tarikh_Tamat)>=date)||null;}
function v5WeekCaption(w){if(!w)return 'Minggu belum ditetapkan';if(w.Jenis_Minggu==='KESEDIAAN')return 'Minggu Kesediaan';if(String(w.Jenis_Minggu).startsWith('CUTI'))return 'Cuti: '+String(w.Nama_Cuti||'');return 'Minggu '+String(w.Label_Minggu||'')+(w.Kumpulan_Bertugas?' · Kumpulan '+String(w.Kumpulan_Bertugas).replace(/\D/g,''):'');}
function v5EventUnits(e){const x=String(e.Unit||'').toLowerCase();if(!x||/semua/.test(x))return V5_UNITS;return V5_UNITS.filter(u=>x.includes(u.toLowerCase())||(u==='Hal Ehwal Murid'&&/\bhem\b/.test(x))||(u==='Kokurikulum'&&/ko\s*kurikulum/.test(x)));}
function v5EventsAt(date,unit){return ALL_TAKWIM.filter(e=>v5Active(e)&&e.Tarikh_Mula<=date&&e.Tarikh_Tamat>=date&&v5EventUnits(e).includes(unit));}
function v5DatesInMonth(year,month){const result=[];for(let i=1;i<=new Date(year,month+1,0).getDate();i++)result.push(v5ISO(new Date(year,month,i)));return result;}
function v5ReadinessMonths(){const y=Number(manualV3Year());const prev=ALL_MINGGU.filter(w=>String(w.Sesi)===String(y)&&w.Jenis_Minggu==='KESEDIAAN'&&String(w.Tarikh_Mula).startsWith(String(y-1)));return prev.length?[{year:y-1,month:11,readiness:true}]:[];}
window.v4OpenCalendar=function(){showView('viewV4Calendar');v5RenderCalendar();};
window.v4RenderCalendar=function(){if(!document.getElementById('viewV4Calendar')?.classList.contains('hidden'))v5RenderCalendar();};
window.v5SwitchCalendarTab=function(tab){V5_CAL_TAB=tab;v5RenderCalendar();};
function v5RenderCalendar(){const box=document.getElementById('v4CalendarItems');if(!box)return;const types=document.getElementById('v5CalendarTabs');if(types)types.querySelectorAll('button').forEach(b=>b.classList.toggle('bg-rose-600',b.dataset.tab===V5_CAL_TAB));if(V5_CAL_TAB==='ringkasan'){v5RenderCalendarSummary();return;}const year=Number(manualV3Year()),months=[...v5ReadinessMonths(),...Array.from({length:12},(_,month)=>({year,month}))],q=String(document.getElementById('v4CalendarSearch')?.value||'').trim().toLowerCase(),filter=document.getElementById('v4CalendarTypeFilter')?.value||'';let count=0;
box.innerHTML=months.map(({year:y,month,readiness})=>{const dates=readiness?v5DatesInMonth(y,month).filter(d=>ALL_MINGGU.some(w=>String(w.Sesi)===String(year)&&w.Jenis_Minggu==='KESEDIAAN'&&d>=w.Tarikh_Mula&&d<=w.Tarikh_Tamat)):v5DatesInMonth(y,month);if(!dates.length)return '';const reserved=new Set();const rows=dates.map((date,di)=>{const w=v5WeekForDate(date),prev=di? v5WeekForDate(dates[di-1]):null;const key=w?.ID_Minggu||'',prevKey=prev?.ID_Minggu||'';let out='<tr class="border-b align-top">';if(di===0||key!==prevKey){let span=1;while(di+span<dates.length&&(v5WeekForDate(dates[di+span])?.ID_Minggu||'')===key)span++;out+=`<td rowspan="${span}" class="bg-slate-100 border p-2 text-[11px] w-36"><button onclick="v5EditWeek('${date}')" class="font-extrabold text-left text-rose-700 hover:underline">${v5E(v5WeekCaption(w))} <i class="fa-solid fa-pen text-[9px]"></i></button><div class="text-slate-500 text-[10px] mt-1">${w? v5E(w.Tarikh_Mula+' – '+w.Tarikh_Tamat):'Klik untuk tetapkan minggu'}</div></td>`;}const day=new Date(date+'T12:00:00').getDay();out+=`<td class="border p-2 w-28 text-xs whitespace-nowrap"><b>${v5E(V5_WEEKDAYS[day])}</b><br/><span class="text-slate-500">${date.slice(8)}</span></td>`;
for(let ui=0;ui<4;ui++){const pos=date+'_'+ui;if(reserved.has(pos))continue;const unit=V5_UNITS[ui];let evs=v5EventsAt(date,unit).filter(e=>(!q||[e.Tajuk,e.Maklumat,e.Unit].some(t=>String(t||'').toLowerCase().includes(q)))&&(!filter||e.Jenis===filter));if(!evs.length){out+=`<td onclick="v5OpenCalendarCell('${date}','${unit}')" class="border p-2 text-xs cursor-pointer hover:bg-sky-50 min-w-36" title="Klik tambah aktiviti"><span class="text-slate-300">+</span></td>`;continue;}
const ev=evs[0];let colspan=1;while(ui+colspan<4&&!reserved.has(date+'_'+(ui+colspan))&&v5EventsAt(date,V5_UNITS[ui+colspan]).length===1&&v5EventsAt(date,V5_UNITS[ui+colspan])[0].ID_Acara===ev.ID_Acara)colspan++;
let rowspan=1;const curWeek=w?.ID_Minggu||'';while(di+rowspan<dates.length&&dates[di+rowspan]<=ev.Tarikh_Tamat&&(v5WeekForDate(dates[di+rowspan])?.ID_Minggu||'')===curWeek){const next=dates[di+rowspan];if(V5_UNITS.slice(ui,ui+colspan).some(u=>v5EventsAt(next,u).length!==1||v5EventsAt(next,u)[0].ID_Acara!==ev.ID_Acara))break;rowspan++;}for(let rr=0;rr<rowspan;rr++)for(let cc=0;cc<colspan;cc++)reserved.add(dates[di+rr]+'_'+(ui+cc));
const others=evs.slice(1).map(e=>`<div class="mt-1 border-t pt-1">${v5E(e.Tajuk)} <button data-id="${v5E(e.ID_Acara)}" onclick="v4OpenCalendarEditor(this.dataset.id);event.stopPropagation()" class="text-rose-600">✎</button></div>`).join('');out+=`<td rowspan="${rowspan}" colspan="${colspan}" class="border p-2 bg-rose-50/60 text-xs text-center min-w-36"><strong class="block">${v5E(ev.Tajuk)}</strong><span class="text-[10px] text-slate-500">${v5E(ev.Jenis)}</span><button data-id="${v5E(ev.ID_Acara)}" onclick="v4OpenCalendarEditor(this.dataset.id)" class="ml-2 text-rose-600" title="Edit aktiviti"><i class="fa-solid fa-pen"></i></button>${others}</td>`;ui+=colspan-1;}
return out+'</tr>';}).join('');count++;return `<div class="bg-white rounded-2xl border mb-5 overflow-x-auto"><div class="sticky left-0 bg-slate-900 text-white px-4 py-3 font-extrabold text-sm">${V5_MONTHS[month]} ${y}${readiness?' · Minggu Kesediaan':''}</div><table class="w-full border-collapse min-w-[1000px]"><thead><tr class="bg-slate-100 text-[11px]"><th class="border p-2">Minggu / Cuti</th><th class="border p-2">Tarikh & Hari</th>${V5_UNITS.map(u=>`<th class="border p-2">${v5E(u)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;}).join('')||'<p>Tiada bulan untuk dipaparkan.</p>';}
function v5RenderCalendarSummary(){const box=document.getElementById('v4CalendarItems');if(!box)return;const year=manualV3Year(),q=String(document.getElementById('v4CalendarSearch')?.value||'').toLowerCase();box.innerHTML=V5_UNITS.map(unit=>{const events=ALL_TAKWIM.filter(e=>!['MINGGU_RPH','MINGGU_BERTUGAS'].includes(String(e.Jenis||'').trim().toUpperCase())&&!String(e.Jenis||'').trim().toUpperCase().startsWith('CUTI')&&v5Active(e)&&v5EventUnits(e).includes(unit)&&String(e.Tarikh_Mula||'').slice(0,4)===year&&String(e.Tajuk||'').toLowerCase().includes(q)).sort((a,b)=>a.Tarikh_Mula.localeCompare(b.Tarikh_Mula));return `<div class="bg-white border rounded-2xl p-4 mb-4"><h3 class="font-extrabold text-base mb-3">${v5E(unit)}</h3><div class="overflow-x-auto"><table class="w-full min-w-[480px] text-xs"><thead class="bg-slate-100"><tr><th class="p-3">Bil.</th><th class="p-3 text-left">Perkara</th><th class="p-3">Tarikh</th><th class="p-3">Pindaan</th></tr></thead><tbody>${events.map((e,i)=>`<tr class="border-b"><td class="p-3 text-center">${i+1}</td><td class="p-3 font-semibold">${v5E(e.Tajuk)}</td><td class="p-3 text-center">${v5E(e.Tarikh_Mula)}${e.Tarikh_Tamat!==e.Tarikh_Mula?' – '+v5E(e.Tarikh_Tamat):''}</td><td class="p-3 text-center"><button data-id="${v5E(e.ID_Acara)}" onclick="v5ReviseEventDate(this.dataset.id)" class="bg-slate-100 px-3 py-2 rounded-lg">Pinda Tarikh</button></td></tr>`).join('')||'<tr><td colspan="4" class="p-4 text-center text-slate-400">Tiada aktiviti</td></tr>'}</tbody></table></div></div>`;}).join('');}
window.v5OpenCalendarCell=async function(date,unit){await v4OpenCalendarEditor('',{date,unit});};
const v5OldCalendarEditor=window.v4OpenCalendarEditor;
window.v4OpenCalendarEditor=async function(id='',preset={}){const wanted=ALL_TAKWIM.find(e=>String(e.ID_Acara)===String(id));if(!id&&preset?.date){const defaults={Tarikh_Mula:preset.date,Tarikh_Tamat:preset.date,Unit:preset.unit};const sentinel='V5_TMP_'+Date.now();ALL_TAKWIM.push({ID_Acara:sentinel,...defaults,Status:'Aktif',Jenis:'PROGRAM',Tajuk:''});try{await v5CalendarEditorExtended(sentinel,true);}finally{ALL_TAKWIM=ALL_TAKWIM.filter(e=>e.ID_Acara!==sentinel);}return;}return v5CalendarEditorExtended(id,false);};
async function v5CalendarEditorExtended(id='',isTemp=false){const o=ALL_TAKWIM.find(e=>String(e.ID_Acara)===String(id))||{},selUnits=v5EventUnits(o),inp=(k,label,type='text',value=o[k]||'')=>`<label class="block text-left text-xs font-bold mt-3 mb-1">${label}</label><input id="v5evt-${k}" type="${type}" value="${v5E(value)}" class="w-full p-2 border rounded-lg text-xs"/>`;const checks=V5_UNITS.map(u=>`<label class="flex gap-2 items-center text-xs"><input type="checkbox" data-v5evtunit="${v5E(u)}" ${selUnits.includes(u)?'checked':''}/> ${v5E(u)}</label>`).join('');const ans=await Swal.fire({title:isTemp||!id?'Tambah Aktiviti':'Edit Aktiviti',width:680,html:`<div class="text-left max-h-[65vh] overflow-y-auto">${inp('Tajuk','Tajuk aktiviti')}${inp('Tarikh_Mula','Tarikh mula','date',o.Tarikh_Mula||v5Today())}${inp('Tarikh_Tamat','Tarikh tamat','date',o.Tarikh_Tamat||o.Tarikh_Mula||v5Today())}<label class="block text-xs font-bold mt-3 mb-1">Unit terlibat (boleh pilih beberapa)</label><div class="grid grid-cols-2 gap-2 border rounded-lg p-3">${checks}</div><label class="block text-xs font-bold mt-3 mb-1">Jenis</label><select id="v5evt-Jenis" class="w-full border rounded-lg p-2 text-xs">${['PROGRAM','MESYUARAT','SEKOLAH','CUTI','MINGGU_RPH','MINGGU_BERTUGAS'].map(s=>`<option ${s===(o.Jenis||'PROGRAM')?'selected':''}>${s}</option>`).join('')}</select>${inp('Lokasi','Lokasi')}${inp('Maklumat','Catatan / agenda')}<label class="block text-xs font-bold mt-3 mb-1">Status</label><select id="v5evt-Status" class="w-full border rounded-lg p-2 text-xs"><option ${o.Status!=='Tidak Aktif'?'selected':''}>Aktif</option><option ${o.Status==='Tidak Aktif'?'selected':''}>Tidak Aktif</option></select></div>`,showCancelButton:true,confirmButtonText:'Simpan Aktiviti',preConfirm:()=>{const g=k=>document.getElementById('v5evt-'+k)?.value||'',units=[...document.querySelectorAll('[data-v5evtunit]:checked')].map(x=>x.dataset.v5evtunit);if(!g('Tajuk').trim()||!g('Tarikh_Mula')||g('Tarikh_Tamat')<g('Tarikh_Mula')||!units.length){Swal.showValidationMessage('Tajuk, tarikh yang betul dan sekurang-kurangnya satu unit diperlukan.');return false;}return {ID_Acara:isTemp?'':id,Tajuk:g('Tajuk'),Jenis:g('Jenis'),Tarikh_Mula:g('Tarikh_Mula'),Tarikh_Tamat:g('Tarikh_Tamat'),Unit:units.join(' | '),Lokasi:g('Lokasi'),Maklumat:g('Maklumat'),Status:g('Status'),Minggu:'',Kumpulan_Bertugas:'',Notifikasi_Hari:7};}});if(!ans.isConfirmed||!ans.value)return;showLoader('Menyimpan aktiviti…');try{const r=await postToBackend({action:'saveManualV4Calendar',data:ans.value});if(!r.success)throw Error(r.error||'Gagal simpan aktiviti');await fetchMasterStafData();v5RenderCalendar();}catch(e){Swal.fire('Gagal menyimpan aktiviti',e.message,'error');}finally{hideLoader();}}
window.v5ReviseEventDate=async function(id){const e=ALL_TAKWIM.find(x=>String(x.ID_Acara)===String(id));if(!e)return;const ans=await Swal.fire({title:'Pindaan Tarikh Aktiviti',html:`<p class="text-xs text-left font-bold">${v5E(e.Tajuk)}</p><label class="block text-xs text-left mt-3">Tarikh Mula</label><input id="v5-revise-start" type="date" value="${v5E(e.Tarikh_Mula)}" class="w-full border rounded-lg p-3"/><label class="block text-xs text-left mt-3">Tarikh Tamat</label><input id="v5-revise-end" type="date" value="${v5E(e.Tarikh_Tamat||e.Tarikh_Mula)}" class="w-full border rounded-lg p-3"/>`,showCancelButton:true,confirmButtonText:'Simpan Pindaan',preConfirm:()=>{const a=document.getElementById('v5-revise-start').value,b=document.getElementById('v5-revise-end').value;if(!a||b<a){Swal.showValidationMessage('Tarikh tidak sah');return false;}return {...e,Tarikh_Mula:a,Tarikh_Tamat:b};}});if(!ans.isConfirmed||!ans.value)return;showLoader('Menyimpan pindaan…');try{const r=await postToBackend({action:'saveManualV4Calendar',data:ans.value});if(!r.success)throw Error(r.error||'Gagal');await fetchMasterStafData();v5RenderCalendar();}catch(err){Swal.fire('Pindaan gagal',err.message,'error');}finally{hideLoader();}};
window.v5EditWeek=async function(date){const old=v5WeekForDate(date),startDate=new Date(date+'T12:00:00');const day=startDate.getDay();startDate.setDate(startDate.getDate()-((day+6)%7));const start=v5ISO(startDate),endDate=new Date(startDate);endDate.setDate(endDate.getDate()+6);const end=v5ISO(endDate),used=new Set(ALL_MINGGU.filter(w=>String(w.Sesi)===manualV3Year()&&w.Jenis_Minggu==='PERSEKOLAHAN'&&v5Active(w)&&w.ID_Minggu!==old?.ID_Minggu).map(w=>Number(w.Label_Minggu)));const weekOpts=['<option value="">—</option>',...Array.from({length:53},(_,i)=>i+1).filter(n=>!used.has(n)).map(n=>`<option value="${n}" ${String(old?.Label_Minggu)===String(n)?'selected':''}>Minggu ${n}</option>`)].join('');const groupOpts=['<option value="">-- Belum ditetapkan --</option>',...v4ActiveGroups().map(g=>`<option value="${v5E(g.Nombor_Kumpulan)}" ${String(old?.Kumpulan_Bertugas)===String(g.Nombor_Kumpulan)?'selected':''}>${v5E(mpTitle(g.Nama_Kumpulan))}</option>`)].join('');const types=['PERSEKOLAHAN','KESEDIAAN','CUTI_PENGGAL','CUTI_PERAYAAN','CUTI_UMUM','CUTI_LAIN'];const ans=await Swal.fire({title:'Tetapan Minggu Rasmi',width:610,html:`<div class="text-left text-xs"><label class="block font-bold mb-1">Jenis Minggu</label><select id="v5wk-type" class="w-full p-2 border rounded-lg">${types.map(x=>`<option ${x===(old?.Jenis_Minggu||'PERSEKOLAHAN')?'selected':''}>${x}</option>`).join('')}</select><div class="grid grid-cols-2 gap-3"><div><label class="block font-bold mt-3 mb-1">Tarikh Mula</label><input id="v5wk-start" type="date" value="${old?.Tarikh_Mula||start}" class="w-full border p-2 rounded-lg"/></div><div><label class="block font-bold mt-3 mb-1">Tarikh Tamat</label><input id="v5wk-end" type="date" value="${old?.Tarikh_Tamat||end}" class="w-full border p-2 rounded-lg"/></div></div><label class="block font-bold mt-3 mb-1">Minggu Persekolahan</label><select id="v5wk-num" class="w-full p-2 border rounded-lg">${weekOpts}</select><label class="block font-bold mt-3 mb-1">Nama Cuti (jika bercuti)</label><input id="v5wk-holiday" class="w-full p-2 border rounded-lg" value="${v5E(old?.Nama_Cuti||'')}"/><label class="block font-bold mt-3 mb-1">Kumpulan Bertugas</label><select id="v5wk-group" class="w-full p-2 border rounded-lg">${groupOpts}</select><p class="text-slate-500 mt-3">Nombor minggu tidak bergerak semasa cuti penggal. Minggu Kesediaan boleh ditetapkan pada Disember tahun sebelumnya.</p></div>`,showCancelButton:true,confirmButtonText:'Simpan Minggu',preConfirm:()=>{const get=k=>document.getElementById('v5wk-'+k)?.value||'';let type=get('type'),week=type==='KESEDIAAN'?'Kesediaan':type==='PERSEKOLAHAN'?get('num'):'';if(type==='PERSEKOLAHAN'&&!week||type.startsWith('CUTI')&&!get('holiday')||get('end')<get('start')){Swal.showValidationMessage('Lengkapkan nombor minggu atau nama cuti serta tarikh.');return false;}return {ID_Minggu:old?.ID_Minggu||'',Sesi:manualV3Year(),Tarikh_Mula:get('start'),Tarikh_Tamat:get('end'),Label_Minggu:week,Jenis_Minggu:type,Nama_Cuti:get('holiday'),Kumpulan_Bertugas:type==='PERSEKOLAHAN'?get('group'):'',Status:'Aktif'};}});if(!ans.isConfirmed||!ans.value)return;showLoader('Menyimpan minggu…');try{const r=await postToBackend({action:'saveManualV5Week',data:ans.value});if(!r.success)throw Error(r.error||'Gagal');await fetchMasterStafData();v5RenderCalendar();}catch(e){Swal.fire('Minggu tidak disimpan',e.message,'error');}finally{hideLoader();}};
// Isu #8 — Dashboard bukan lagi salinan analitik: pusat penyediaan kandungan Buku Manual.
const V5_BOOK_SECTIONS=[
 ['muka_depan','Muka Depan','fa-book-open',1],
 ['kata_aluan','Kata Aluan','fa-quote-left',2],
 ['profil_sekolah','Profil Sekolah','fa-school',3],
 ['pelan_lokasi','Pelan Lokasi Sekolah','fa-map-location-dot',4],
 ['falsafah_program','Falsafah & Hala Tuju','fa-lightbulb',5],
 ['lencana_sekolah','Lencana & Identiti','fa-image',6],
 ['enrolmen_murid','Enrolmen Murid','fa-users',7],
 ['pekeliling','Pekeliling & Dokumen','fa-file-lines',8],
 ['visi_misi','Visi, Misi & Moto','fa-bullseye',9],
 ['lain_lain','Maklumat Tambahan','fa-folder-plus',10]
];
function v5BookRecord(slug){return ALL_BUKU.find(x=>String(x.Tahun)===manualV3Year()&&x.Slug===slug);}
function v5RenderDashboard(){const box=document.getElementById('v5BookCards');if(!box)return;box.innerHTML=V5_BOOK_SECTIONS.map(([slug,title,ico])=>{const r=v5BookRecord(slug),status=r?.Status||'Belum Diisi';return `<button onclick="v5OpenBookSection('${slug}')" class="text-left bg-white hover:border-rose-400 hover:shadow-md transition border rounded-2xl p-5 flex flex-col gap-3 min-h-36"><span class="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 grid place-items-center text-lg"><i class="fa-solid ${ico}"></i></span><strong class="text-sm text-slate-900">${v5E(title)}</strong><span class="text-xs ${status==='Lengkap'?'text-emerald-700':status==='Draf'?'text-amber-700':'text-slate-400'}"><i class="fa-solid fa-circle text-[7px] mr-1"></i> ${v5E(status)}</span></button>`;}).join('');if(typeof window.v83RenderBookOrder==='function')window.v83RenderBookOrder();}
window.v5OpenBookSection=function(slug){V5_BOOK_SLUG=slug;const spec=V5_BOOK_SECTIONS.find(x=>x[0]===slug)||[slug,slug],record=v5BookRecord(slug)||{};showView('viewV5BookEditor');document.getElementById('v5BookTitle').innerText=spec[1];document.getElementById('v5BookText').value=record.Kandungan||'';document.getElementById('v5BookStatus').value=record.Status||'Draf';document.getElementById('v5BookYear').innerText=manualV3Year();};
window.v5SaveBookSection=async function(){const spec=V5_BOOK_SECTIONS.find(x=>x[0]===V5_BOOK_SLUG);if(!spec)return;const payload={Tahun:manualV3Year(),Slug:spec[0],Tajuk:spec[1],Kandungan:document.getElementById('v5BookText').value,Status:document.getElementById('v5BookStatus').value,Susunan:spec[3]};showLoader('Menyimpan kandungan buku…');try{const r=await postToBackend({action:'saveManualV5Book',data:payload});if(!r.success)throw Error(r.error||'Gagal');const idx=ALL_BUKU.findIndex(x=>String(x.Tahun)===payload.Tahun&&x.Slug===payload.Slug);if(idx>=0)ALL_BUKU[idx]={...ALL_BUKU[idx],...payload};else ALL_BUKU.push(payload);v5RenderDashboard();showView('viewDashboard');Swal.fire('Berjaya','Kandungan ini digunakan terus untuk cetakan buku Manual Pengurusan.','success');}catch(e){Swal.fire('Gagal',e.message,'error');}finally{hideLoader();}};
const v5OldYearChange=window.onChangeTahunAktif;
window.onChangeTahunAktif=async function(){await v5OldYearChange();v5RenderDashboard();v4RenderCalendar();dgSyncDropdownGroups();dgRender();dgNew();};
// Sync frontend globals from consolidated API response without a separate network call.
const v5OldFetch=window.fetchMasterStafData;
window.fetchMasterStafData=async function(options){const ok=await v5OldFetch(options);if(ok){v5RenderDashboard();v4RenderCalendar();v7314RefreshSidebarCounts_();}return ok;};
// Refresh JK after save and ensure read-only mode reloads the latest roles.
const v5OldSaveInduk=window.simpanSetiausahaInduk;
window.simpanSetiausahaInduk=async function(){if(!document.getElementById('selSetiausahaInduk')?.value){Swal.fire('Setiausaha wajib','Pilih Setiausaha sebelum simpan.','warning');return;}await v5OldSaveInduk();};
window.v5RefreshSubAfterSave=async function(cat,name){await fetchMasterStafData();openSubJkDetail(cat,name);};
window.v5RefreshIndukAfterSave=async function(cat){await fetchMasterStafData();openIndukOverview(cat);};
// BB-0052: dropdown semua jawatan manual dan AJK berkongsi satu set penyandang.
// Rekod pendua sedia ada dikekalkan sebagai pilihan semasa supaya pengguna boleh membetulkan secara sedar.
function v7314StaffKey_(id){return String(id||'').trim().toUpperCase();}
function v7314SubSelects_(){
 return [...document.querySelectorAll('#containerCustomOfficers select[data-officer-select], #containerAjkRows select[data-ajk-select]')];
}
function v7314UsedIds_(exclude){
 return new Set(v7314SubSelects_().filter(sel=>sel!==exclude).map(sel=>v7314StaffKey_(sel.value)).filter(Boolean));
}
function v7314RefreshOfficerOptions_(sel){
 const row=sel.closest('#containerCustomOfficers > div'),choices=row?._manual7314Choices;
 if(!choices)return;
 const current=String(sel.value||''),used=v7314UsedIds_(sel);
 const available=choices.filter(o=>o.id===current||!used.has(v7314StaffKey_(o.id)));
 sel.innerHTML='<option value="">-- Pilih Staf / Kumpulan --</option>'+available.map(o=>`<option value="${manualV3Escape(o.id)}">${manualV3Escape(o.name)}</option>`).join('');
 // An unsupported old value remains visible, never silently cleared.
 if(current&&!available.some(o=>o.id===current)){
  const opt=document.createElement('option');opt.value=current;opt.textContent=manualV3StaffName(current)+' (rekod sedia ada)';sel.appendChild(opt);
 }
 sel.value=current;
}
window.v5FilterAjkChoices=function(){
 const selects=v7314SubSelects_();
 for(const sel of selects){
  if(sel.matches('[data-officer-select]'))v7314RefreshOfficerOptions_(sel);
  else v62AjkRefreshOptions(sel.closest('[data-ajk-row]'));
 }
 const counts=new Map();
 for(const sel of selects){const key=v7314StaffKey_(sel.value);if(key){const entry=counts.get(key)||{id:sel.value,count:0};entry.count++;counts.set(key,entry);}}
 for(const sel of selects){
  const duplicate=(counts.get(v7314StaffKey_(sel.value))?.count||0)>1;
  sel.setAttribute('aria-invalid',String(duplicate));
  sel.classList.toggle('border-rose-500',duplicate);
 }
 const note=document.getElementById('v7314DuplicateNotice');
 if(note){
  const duplicates=[...counts.values()].filter(x=>x.count>1);
  note.classList.toggle('hidden',!duplicates.length);
  note.textContent=duplicates.length?'Nama berulang dalam rekod sedia ada: '+duplicates.map(x=>manualV3StaffName(x.id)+' ('+x.count+' kali)').join(', ')+'. Sila kosongkan, tukar atau buang baris pendua sebelum menyimpan.':'';
 }
};


/* ===== V5.2: Kemasan Takwim (berasaskan V5.1, semua modul lain kekal) ===== */
// V5.1: Takwim bulan berbentuk accordion (satu bulan terbuka pada setiap masa).
let V51_MONTH_OPEN = '';
function v51MonthKey(y,m,readiness=false){ return `${y}-${m}${readiness?'-kesediaan':''}`; }
window.v51OpenMonth = function(key){
  const y=Number(manualV3Year());
  const months=[...v5ReadinessMonths(),...Array.from({length:12},(_,m)=>({year:y,month:m}))];
  const keys=months.map(m=>v51MonthKey(m.year,m.month,!!m.readiness));
  if(V51_MONTH_OPEN===key){
    // Menutup bulan semasa membuka bulan seterusnya (berpusing ke awal pada Disember).
    const i=keys.indexOf(key);
    V51_MONTH_OPEN=keys[(i+1)%keys.length]||key;
  }else{
    V51_MONTH_OPEN=key;
  }
  v5RenderCalendar();
};
function v52FormatWeekDate(value){
  const str=String(value||'').slice(0,10);
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  return m?`${m[3]}-${m[2]}-${m[1]}`:str;
}
// Font aktiviti: biasa = 14px (satu tahap lebih besar daripada V5 asal),
// aktiviti bergabung = 16px/18px (maksimum saiz V5.1 sekarang).
function v52EventFontClass(rowspan,colspan){
  return rowspan>1||colspan>1?'text-base md:text-lg':'text-sm';
}
function v51WeekGroupKey(date,w){
  if(w) return 'w:'+String(w.ID_Minggu||w.Tarikh_Mula);
  const d=new Date(date+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));
  return 'kosong:'+v5ISO(d);
}
function v51WeekIsHoliday(w){return !!w && String(w.Jenis_Minggu||'').startsWith('CUTI');}
function v51WeekTitle(w){
  if(!w)return 'Minggu Belum Ditetapkan';
  if(v51WeekIsHoliday(w))return 'CUTI';
  if(w.Jenis_Minggu==='KESEDIAAN')return 'Minggu Kesediaan';
  return 'Minggu '+String(w.Label_Minggu||'');
}
function v51WeekGroupName(w){
  if(!w || v51WeekIsHoliday(w) || !w.Kumpulan_Bertugas)return '';
  const number=String(w.Kumpulan_Bertugas).replace(/\D/g,'');
  const group=v4ActiveGroups().find(g=>String(g.Nombor_Kumpulan)===number);
  return group?.Nama_Kumpulan || (number?'Kumpulan '+number:String(w.Kumpulan_Bertugas));
}
function v51EventTheme(type){
  const t=String(type||'').trim().toUpperCase();
  if(t==='CUTI')return 'bg-rose-100 text-rose-900 border-rose-300';
  if(t==='MESYUARAT')return 'bg-sky-100 text-sky-950 border-sky-300';
  if(['BENGKEL','AKTIVITI','LADAP','PROGRAM','SEKOLAH'].includes(t))return 'bg-emerald-100 text-emerald-950 border-emerald-300';
  return 'bg-slate-100 text-slate-800 border-slate-300';
}
function v51CalendarMatch(e, search, kind){
  if(['MINGGU_RPH','MINGGU_BERTUGAS'].includes(String(e.Jenis||'')))return false; // rekod warisan kekal dalam DB, tidak muncul sebagai aktiviti
  return (!search || [e.Tajuk,e.Maklumat,e.Unit].some(x=>String(x||'').toLowerCase().includes(search))) &&
    (!kind || String(e.Jenis||'')===kind || (kind==='AKTIVITI'&&String(e.Jenis)==='SEKOLAH'));
}
function v51CellEventList(date,unit,search,kind){
  return v5EventsAt(date,unit).filter(e=>v51CalendarMatch(e,search,kind));
}
function v51EventInline(e){
  return `<div data-id="${v5E(e.ID_Acara)}" role="button" tabindex="0" onclick="event.stopPropagation();v4OpenCalendarEditor(this.dataset.id)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();v4OpenCalendarEditor(this.dataset.id)}" class="text-xs mt-1 border-t border-current/20 pt-1 whitespace-normal break-words cursor-pointer" title="Klik untuk edit aktiviti tambahan">${v5E(e.Tajuk)} <i class="fa-solid fa-pen ml-1 text-[9px] opacity-60" aria-hidden="true"></i></div>`;
}
// Fungsi asal V5 masih wujud untuk keserasian API; paparan sahaja dinaik taraf.
window.v5RenderCalendar=function(){
  const box=document.getElementById('v4CalendarItems');if(!box)return;
  const tabs=document.getElementById('v5CalendarTabs');
  if(tabs)tabs.querySelectorAll('[data-tab]').forEach(b=>{
    const selected=b.dataset.tab===V5_CAL_TAB;
    b.classList.toggle('bg-rose-600',selected);
    b.classList.toggle('text-white',selected);
    b.classList.toggle('bg-slate-100',!selected);
    b.classList.toggle('text-slate-700',!selected);
  });
  if(V5_CAL_TAB==='ringkasan'){v5RenderCalendarSummary();return;}
  const year=Number(manualV3Year());
  const months=[...v5ReadinessMonths(),...Array.from({length:12},(_,m)=>({year,month:m}))];
  const monthKeys=months.map(x=>v51MonthKey(x.year,x.month,!!x.readiness));
  if(!monthKeys.includes(V51_MONTH_OPEN)){
    const today=new Date();
    const currentKey=v51MonthKey(year,today.getMonth());
    V51_MONTH_OPEN=monthKeys.includes(currentKey)&&today.getFullYear()===year?currentKey:v51MonthKey(year,0);
  }
  const search=String(document.getElementById('v4CalendarSearch')?.value||'').trim().toLowerCase();
  const kind=String(document.getElementById('v4CalendarTypeFilter')?.value||'');
  box.innerHTML=months.map(({year:y,month,readiness})=>{
    const key=v51MonthKey(y,month,!!readiness),open=key===V51_MONTH_OPEN;
    const heading=`${V5_MONTHS[month]} ${y}${readiness?' · Minggu Kesediaan':''}`;
    let calendar='';
    if(open){
      const dates=readiness?v5DatesInMonth(y,month).filter(date=>ALL_MINGGU.some(w=>
        String(w.Sesi)===String(year)&&w.Jenis_Minggu==='KESEDIAAN'&&v5Active(w)&&date>=w.Tarikh_Mula&&date<=w.Tarikh_Tamat
      )):v5DatesInMonth(y,month);
      const booked=new Set();
      const rows=dates.map((date,i)=>{
        const week=v5WeekForDate(date),weekKey=v51WeekGroupKey(date,week);
        const prevKey=i?v51WeekGroupKey(dates[i-1],v5WeekForDate(dates[i-1])):'';
        let row='<tr class="border-b border-slate-200 align-top">';
        if(i===0||weekKey!==prevKey){
          let span=1;
          while(i+span<dates.length&&v51WeekGroupKey(dates[i+span],v5WeekForDate(dates[i+span]))===weekKey)span++;
          const holiday=v51WeekIsHoliday(week);
          const weekBackground=holiday?'bg-rose-100 border-rose-300':week?.Jenis_Minggu==='KESEDIAAN'?'bg-amber-50 border-amber-200':week?'bg-blue-50 border-blue-200':'bg-slate-50 border-slate-200';
          const title=v51WeekTitle(week),groupName=v51WeekGroupName(week);
          row+=`<td rowspan="${span}" class="border-2 ${weekBackground} px-1.5 py-2 align-middle text-center">
             <button onclick="v5EditWeek('${date}')" class="block mx-auto text-center w-full group" title="Tetapkan minggu/cuti">
               <span class="block text-base font-extrabold leading-snug ${holiday?'text-rose-900':'text-slate-900'}">${v5E(title)}</span>
               ${holiday?`<span class="block text-sm font-bold text-rose-800 mt-2">${v5E(week.Nama_Cuti||'')}</span>`:''}
               ${groupName?`<span class="block text-[12px] font-bold text-indigo-800 mt-2">${v5E(groupName)}</span>`:''}
               <i class="fa-solid fa-pen text-[11px] mt-3 text-rose-600 group-hover:text-rose-900"></i>
             </button>
           </td>`;
        }
        const weekday=V5_WEEKDAYS[new Date(date+'T12:00:00').getDay()];
        row+=`<td class="v53-date-cell border border-slate-200 bg-white px-1 py-1.5 h-[40px] align-middle text-center text-xs"><span class="font-extrabold">${v5E(weekday)} - ${date.slice(8)}</span></td>`;
        if(v51WeekIsHoliday(week)){
          const pos=date+'_0';
          if(!booked.has(pos)){
            let rowspan=1;
            while(i+rowspan<dates.length && v51WeekGroupKey(dates[i+rowspan],v5WeekForDate(dates[i+rowspan]))===weekKey)rowspan++;
            for(let n=0;n<rowspan;n++)for(let c=0;c<4;c++)booked.add(dates[i+n]+'_'+c);
            const otherEvents=new Map();
            for(let n=0;n<rowspan;n++)for(const unit of V5_UNITS)
              for(const ev of v51CellEventList(dates[i+n],unit,search,kind))otherEvents.set(String(ev.ID_Acara),ev);
            const extras=[...otherEvents.values()].filter(ev=>String(ev.Jenis)!=='CUTI').map(v51EventInline).join('');
            row+=`<td rowspan="${rowspan}" colspan="4" onclick="v5EditWeek('${date}')" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();v5EditWeek('${date}')}" title="Klik untuk mengubah tetapan cuti" class="v53-event-cell relative group cursor-pointer border-2 border-rose-400 bg-rose-100 px-3 py-2 text-center align-middle">
               <div class="text-rose-900 text-base md:text-lg font-extrabold leading-snug whitespace-normal break-words [overflow-wrap:anywhere]">${v5E(week.Nama_Cuti||'Cuti Persekolahan')}</div>${extras}
               <span class="v53-edit-icon pointer-events-none" aria-hidden="true"><i class="fa-solid fa-pen"></i></span>
             </td>`;
          }
          return row+'</tr>';
        }
        for(let col=0;col<V5_UNITS.length;col++){
          const pos=date+'_'+col;if(booked.has(pos))continue;
          const unit=V5_UNITS[col],events=v51CellEventList(date,unit,search,kind);
          if(!events.length){
            row+=`<td onclick="v5OpenCalendarCell('${date}','${unit}')" class="border border-slate-200 px-1 py-1 text-center cursor-pointer hover:bg-blue-50" title="Klik untuk menambah aktiviti"><span class="text-slate-300">+</span></td>`;
            continue;
          }
          const ev=events[0];let colspan=1;
          // Gabung mendatar jika acara tunggal yang sama merentasi unit bersebelahan.
          if(events.length===1){
            while(col+colspan<4&&!booked.has(date+'_'+(col+colspan))){
              const match=v51CellEventList(date,V5_UNITS[col+colspan],search,kind);
              if(match.length!==1||String(match[0].ID_Acara)!==String(ev.ID_Acara))break;
              colspan++;
            }
          }
          let rowspan=1;
          if(events.length===1){
            while(i+rowspan<dates.length && dates[i+rowspan]<=ev.Tarikh_Tamat){
              const future=dates[i+rowspan];
              if(v51WeekIsHoliday(v5WeekForDate(future)))break;
              if(V5_UNITS.slice(col,col+colspan).some(u=>{
                const a=v51CellEventList(future,u,search,kind);
                return a.length!==1||String(a[0].ID_Acara)!==String(ev.ID_Acara);
              }))break;
              rowspan++;
            }
          }
          for(let r=0;r<rowspan;r++)for(let c=0;c<colspan;c++)booked.add(dates[i+r]+'_'+(col+c));
          const theme=v51EventTheme(ev.Jenis);
          const extras=events.slice(1).map(v51EventInline).join('');
          row+=`<td rowspan="${rowspan}" colspan="${colspan}" data-id="${v5E(ev.ID_Acara)}" onclick="v4OpenCalendarEditor(this.dataset.id)" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();v4OpenCalendarEditor(this.dataset.id)}" title="Klik untuk mengubah aktiviti" class="v53-event-cell relative group cursor-pointer border-2 ${theme} px-1.5 py-1.5 text-center align-middle">
            <div class="${v52EventFontClass(rowspan,colspan)} font-extrabold leading-snug whitespace-normal break-words [overflow-wrap:anywhere]">${v5E(ev.Tajuk)}</div>
            ${extras}
            <span class="v53-edit-icon pointer-events-none" aria-hidden="true"><i class="fa-solid fa-pen"></i></span>
          </td>`;
          col+=colspan-1;
        }
        return row+'</tr>';
      }).join('');
      calendar=`<div class="v53-calendar-viewport" aria-label="Takwim bulanan dipaparkan penuh tanpa tatal mendatar"><table class="v53-calendar-table w-full border-collapse table-fixed"><colgroup><col style="width:16.5%"><col style="width:12.5%">${V5_UNITS.map(()=>'<col style="width:17.75%">').join('')}</colgroup><thead><tr class="bg-slate-100 text-xs"><th class="border px-1.5 py-2">Minggu / Cuti</th><th class="border px-1.5 py-2">Tarikh & Hari</th>${V5_UNITS.map(unit=>`<th class="border px-1.5 py-2 text-center">${v5E(unit)}</th>`).join('')}</tr></thead><tbody>${rows||'<tr><td colspan="6" class="p-4 text-center">Tiada tarikh.</td></tr>'}</tbody></table></div>`;
    }
    return `<section class="bg-white border border-slate-200 rounded-2xl mb-4 overflow-hidden shadow-sm">
      <button type="button" onclick="v51OpenMonth('${key}')" aria-expanded="${open?'true':'false'}" class="w-full flex justify-between items-center gap-3 text-left bg-slate-900 text-white px-5 py-4 font-extrabold text-sm hover:bg-slate-800">
        <span><i class="fa-regular fa-calendar-days mr-2 text-rose-300"></i>${v5E(heading)}</span>
        <span class="text-xs text-slate-300">${open?'Sedang Dipaparkan':'Buka Bulan'} <i class="fa-solid ${open?'fa-chevron-up':'fa-chevron-down'} ml-2"></i></span>
      </button>${calendar}</section>`;
  }).join('') || '<p class="text-center p-5">Tiada bulan untuk dipaparkan.</p>';
};

// Borang aktiviti V5.1: setiap jenis mempunyai warna automatik semasa paparan.
window.v53EventWeekPreview=function(){
  const start=document.getElementById('v51evt-Tarikh_Mula')?.value||'';
  const end=document.getElementById('v51evt-Tarikh_Tamat')?.value||start;
  const holder=document.getElementById('v53evt-week-preview');if(!holder)return;
  const valid=ALL_MINGGU.filter(w=>String(w.Jenis_Minggu)==='PERSEKOLAHAN'&&v5Active(w)&&String(w.Tarikh_Mula)<=end&&String(w.Tarikh_Tamat)>=start&&start&&end>=start);
  const weeks=[...new Set(valid.map(w=>String(w.Label_Minggu||'')).filter(Boolean))];
  const groups=[...new Set(valid.map(w=>String(w.Kumpulan_Bertugas||'')).filter(Boolean))];
  holder.textContent=weeks.length?'Minggu '+weeks.join(', ')+' · Kumpulan '+(groups.join(', ')||'belum ditetapkan'):'Tiada minggu persekolahan bagi tarikh dipilih';
};
window.v5CalendarEditorExtended=async function(id='',isTemp=false){
  const old=ALL_TAKWIM.find(e=>String(e.ID_Acara)===String(id))||{};
  const units=v5EventUnits(old);
  const opts=['CUTI','MESYUARAT','BENGKEL','AKTIVITI','LADAP','PROGRAM'];
  const legacy=['SEKOLAH','MINGGU_RPH','MINGGU_BERTUGAS'].includes(String(old.Jenis||''));
  const selected=legacy?'AKTIVITI':String(old.Jenis||'PROGRAM');
  const field=(id,label,type='text',v=old[id]||'')=>`<label class="block text-left text-xs font-bold mt-3 mb-1">${label}</label><input id="v51evt-${id}" type="${type}" value="${v5E(v)}" class="w-full p-2 border rounded-lg text-sm"/>`;
  const checks=V5_UNITS.map(u=>`<label class="flex items-center gap-2 text-xs"><input type="checkbox" data-v51-unit="${v5E(u)}" ${units.includes(u)?'checked':''}/> ${v5E(u)}</label>`).join('');
  const ans=await Swal.fire({
    title:(isTemp||!id?'Tambah':'Edit')+' Aktiviti',width:670,
    html:`<div class="text-left max-h-[65vh] overflow-y-auto">
       ${field('Tajuk','Nama Aktiviti')}${field('Tarikh_Mula','Tarikh Mula','date',old.Tarikh_Mula||v5Today())}
       ${field('Tarikh_Tamat','Tarikh Tamat','date',old.Tarikh_Tamat||old.Tarikh_Mula||v5Today())}
       <div id="v53evt-week-preview" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 mt-3 text-xs font-bold text-slate-600">Mengesan minggu dan kumpulan…</div>
       <label class="block font-bold text-xs mt-3 mb-1">Unit terlibat</label><div class="grid grid-cols-2 gap-2 border rounded-lg p-3">${checks}</div>
       <label class="block font-bold text-xs mt-3 mb-1">Jenis Aktiviti</label>
       <select id="v51evt-Jenis" class="w-full border rounded-lg p-2 text-sm">${opts.map(t=>`<option value="${t}" ${t===selected?'selected':''}>${t}</option>`).join('')}</select>
       <p class="text-[11px] text-slate-500 mt-1">Untuk cuti penggal/perayaan seminggu, gunakan Tetapan Minggu/Cuti di lajur kiri.</p>
       ${field('Lokasi','Lokasi')}${field('Maklumat','Catatan / Agenda')}
       <label class="block font-bold text-xs mt-3 mb-1">Status</label>
       <select id="v51evt-Status" class="w-full border rounded-lg p-2 text-sm"><option value="Aktif" ${old.Status!=='Tidak Aktif'?'selected':''}>Aktif</option><option value="Tidak Aktif" ${old.Status==='Tidak Aktif'?'selected':''}>Tidak Aktif</option></select>
     </div>`,
    showCancelButton:true,confirmButtonText:'Simpan Aktiviti',cancelButtonText:'Batal',
    didOpen:()=>{['v51evt-Tarikh_Mula','v51evt-Tarikh_Tamat'].forEach(id=>document.getElementById(id)?.addEventListener('change',v53EventWeekPreview));v53EventWeekPreview();},
    preConfirm:()=>{
      const get=k=>document.getElementById('v51evt-'+k)?.value||'';
      const selectedUnits=[...document.querySelectorAll('[data-v51-unit]:checked')].map(el=>el.dataset.v51Unit);
      if(!get('Tajuk').trim()||!get('Tarikh_Mula')||get('Tarikh_Tamat')<get('Tarikh_Mula')||!selectedUnits.length){
        Swal.showValidationMessage('Isi tajuk, tarikh yang sah dan pilih sekurang-kurangnya satu unit.');return false;
      }
      return {ID_Acara:isTemp?'':id,Tajuk:get('Tajuk').trim(),Tarikh_Mula:get('Tarikh_Mula'),Tarikh_Tamat:get('Tarikh_Tamat'),
        Jenis:get('Jenis'),Unit:selectedUnits.join(' | '),Lokasi:get('Lokasi'),Maklumat:get('Maklumat'),Status:get('Status'),
        Minggu:'',Kumpulan_Bertugas:'',Notifikasi_Hari:7};
    }
  });
  if(!ans.isConfirmed||!ans.value)return;
  showLoader('Menyimpan aktiviti…');
  try{
    const r=await postToBackend({action:'saveManualV4Calendar',data:ans.value});
    if(!r?.success)throw Error(r?.error||'Gagal menyimpan aktiviti.');
    await fetchMasterStafData();v5RenderCalendar();
  }catch(err){await Swal.fire('Gagal menyimpan aktiviti',err.message,'error');}
  finally{hideLoader();}
};

// Borang minggu V5.1: minggu/cuti saling mengecualikan, tidak minta nombor ketika cuti.
window.v51ToggleWeekFields=function(){
  const type=document.getElementById('v51wk-type')?.value||'PERSEKOLAHAN';
  const cuti=type.startsWith('CUTI');
  const teaching=document.getElementById('v51wk-teaching');
  const holiday=document.getElementById('v51wk-holiday-wrap');
  const num=document.getElementById('v51wk-num-wrap');
  const ready=document.getElementById('v51wk-readiness-label');
  if(teaching)teaching.classList.toggle('hidden',cuti);
  if(holiday)holiday.classList.toggle('hidden',!cuti);
  if(num)num.classList.toggle('hidden',type!=='PERSEKOLAHAN');
  if(ready)ready.classList.toggle('hidden',type!=='KESEDIAAN');
};
window.v5EditWeek=async function(date){
  const current=v5WeekForDate(date);
  const dateObj=new Date(date+'T12:00:00');
  dateObj.setDate(dateObj.getDate()-((dateObj.getDay()+6)%7));
  const monday=v5ISO(dateObj);dateObj.setDate(dateObj.getDate()+6);
  const sunday=v5ISO(dateObj);
  const used=new Set(ALL_MINGGU.filter(w=>String(w.Sesi)===manualV3Year()&&v5Active(w)&&
      String(w.Jenis_Minggu)==='PERSEKOLAHAN'&&w.ID_Minggu!==current?.ID_Minggu).map(w=>Number(w.Label_Minggu)));
  const options=['<option value="">-- Pilih Minggu Persekolahan --</option>',
    ...Array.from({length:53},(_,i)=>i+1).filter(n=>!used.has(n)).map(n=>
      `<option value="${n}" ${String(current?.Label_Minggu||'')===String(n)?'selected':''}>Minggu ${n}</option>`)].join('');
  const groupOptions=['<option value="">-- Belum ditetapkan --</option>',...
    v4ActiveGroups().map(g=>`<option value="${v5E(g.Nombor_Kumpulan)}" ${String(current?.Kumpulan_Bertugas||'')===String(g.Nombor_Kumpulan)?'selected':''}>${v5E(mpTitle(g.Nama_Kumpulan))}</option>`)].join('');
  const weekTypes=[['PERSEKOLAHAN','Minggu Persekolahan'],['KESEDIAAN','Minggu Kesediaan'],
    ['CUTI_PENGGAL','Cuti Penggal'],['CUTI_PERAYAAN','Cuti Perayaan'],['CUTI_UMUM','Cuti Umum'],['CUTI_LAIN','Cuti Lain']];
  const oldType=current?.Jenis_Minggu||'PERSEKOLAHAN';
  const ans=await Swal.fire({
    title:'Tetapan Minggu Rasmi',width:610,
    html:`<div class="text-left text-xs">
      <label class="block font-bold mb-1">Jenis Minggu</label>
      <select id="v51wk-type" onchange="v51ToggleWeekFields()" class="w-full p-2 border rounded-lg">${weekTypes.map(([v,l])=>`<option value="${v}" ${oldType===v?'selected':''}>${l}</option>`).join('')}</select>
      <div class="grid grid-cols-2 gap-3"><label class="block font-bold mt-3">Tarikh Mula<input id="v51wk-start" type="date" value="${v5E(current?.Tarikh_Mula||monday)}" class="w-full p-2 border rounded-lg mt-1 font-normal"/></label>
      <label class="block font-bold mt-3">Tarikh Tamat<input id="v51wk-end" type="date" value="${v5E(current?.Tarikh_Tamat||sunday)}" class="w-full p-2 border rounded-lg mt-1 font-normal"/></label></div>
      <div id="v51wk-teaching" class="mt-3 space-y-3">
        <div id="v51wk-num-wrap"><label class="block font-bold mb-1">Minggu Persekolahan *</label><select id="v51wk-num" class="w-full p-2 border rounded-lg">${options}</select></div>
        <div id="v51wk-readiness-label" class="hidden rounded-lg bg-amber-50 border border-amber-200 p-3 text-amber-900 font-bold">Minggu Kesediaan (sebelum Minggu 1)</div>
        <div><label class="block font-bold mb-1">Kumpulan Bertugas</label><select id="v51wk-group" class="w-full p-2 border rounded-lg">${groupOptions}</select></div>
      </div>
      <div id="v51wk-holiday-wrap" class="hidden mt-3"><label class="block font-bold mb-1">Nama Cuti *</label><input id="v51wk-holiday" value="${v5E(current?.Nama_Cuti||'')}" placeholder="Contoh: Cuti Penggal 1" class="w-full p-2 border rounded-lg"/></div>
      <p class="text-slate-500 mt-4">Cuti tidak menggunakan nombor minggu atau kumpulan. Minggu sekolah seterusnya dipilih apabila persekolahan bersambung.</p>
    </div>`,showCancelButton:true,confirmButtonText:'Simpan Minggu',cancelButtonText:'Batal',
    didOpen:()=>v51ToggleWeekFields(),
    preConfirm:()=>{
      const get=k=>document.getElementById('v51wk-'+k)?.value||'';
      const type=get('type'),holiday=type.startsWith('CUTI');
      if(!get('start')||!get('end')||get('end')<get('start')){
        Swal.showValidationMessage('Tarikh mula dan tamat mesti sah.');return false;
      }
      if(type==='PERSEKOLAHAN'&&!get('num')){
        Swal.showValidationMessage('Pilih nombor minggu persekolahan.');return false;
      }
      if(holiday&&!get('holiday').trim()){
        Swal.showValidationMessage('Nama cuti wajib diisi.');return false;
      }
      return {ID_Minggu:current?.ID_Minggu||'',Sesi:manualV3Year(),Jenis_Minggu:type,
        Tarikh_Mula:get('start'),Tarikh_Tamat:get('end'),Label_Minggu:holiday?'':type==='KESEDIAAN'?'Kesediaan':get('num'),
        Nama_Cuti:holiday?get('holiday').trim():'',Kumpulan_Bertugas:holiday?'':get('group'),Status:'Aktif'};
    }
  });
  if(!ans.isConfirmed||!ans.value)return;
  showLoader('Menyimpan minggu/cuti…');
  try{
    const r=await postToBackend({action:'saveManualV5Week',data:ans.value});
    if(!r?.success)throw Error(r?.error||'Gagal menyimpan minggu.');
    await fetchMasterStafData();v5RenderCalendar();
  }catch(err){await Swal.fire('Minggu/cuti tidak disimpan',err.message,'error');}
  finally{hideLoader();}
};


/* ==========================================================================
   V6 — Merit pelantikan + Editor Blok Buku Manual + Cetakan A4 selamat.
   Tiada perubahan pada Smart Kehadiran, e-Relief, login dan penghala Fi.
   Semua tulisan pangkalan data melalui fiManualHandle_ yang sudah berautoriti.
   ========================================================================== */
let V6_MERIT_RULES=[],V6_MERIT_SETUP=false,V6_MERIT_PREVIEW=null;
let V6_BOOK_BLOCKS=[],V6_IMAGE_CACHE={};
const v6Esc=x=>manualV3Escape(String(x??''));
function v6BookLegacy(text){
  const value=String(text||'');if(!value.trim())return [{jenis:'teks',teks:'',url:'',assetId:'',kapsyen:''}];
  return value.split(/\n(?=https:\/\/\S+\.(?:png|jpg|jpeg|webp)(?:\?\S*)?$)/i).map(part=>{
    const s=part.trim();return /^https:\/\/\S+\.(?:png|jpg|jpeg|webp)(?:\?\S*)?$/i.test(s)?
    {jenis:'gambar',teks:'',url:s,assetId:'',kapsyen:''}:
    {jenis:'teks',teks:part,url:'',assetId:'',kapsyen:''};
  });
}
function v6BookBlocks(record){
  try{const parsed=JSON.parse(String(record?.Blok_JSON||''));if(Array.isArray(parsed)&&parsed.every(b=>['teks','tajuk','senarai','gambar','pemisah'].includes(b?.jenis)))return parsed;}
  catch(_e){}return v6BookLegacy(record?.Kandungan||'');
}
function v6SafeImage(src){
  const u=String(src||'');return /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(u)||/^https:\/\/[^\s<>"']+$/i.test(u)?u:'';
}
function v6EditorImages(){
  const target=new Set(V6_BOOK_BLOCKS.filter(b=>b.jenis==='gambar'&&b.assetId&&!V6_IMAGE_CACHE[b.assetId]).map(b=>b.assetId));
  if(!target.size)return Promise.resolve();return v6FetchImages([...target]).then(()=>v6RenderBlocks());
}
async function v6FetchImages(ids){
  const unique=[...new Set(ids.filter(x=>x&&!V6_IMAGE_CACHE[x]))];
  for(let i=0;i<unique.length;i+=8){
    const res=await postToBackend({action:'manualV6ImagesBatch',data:{Tahun:manualV3Year(),ID_Aset:unique.slice(i,i+8)}});
    if(!res.success)throw Error(res.error||'Imej tidak dapat dibaca.');
    Object.assign(V6_IMAGE_CACHE,res.images||{});
  }
}
function v6RenderBlocks(){
  const box=document.getElementById('v6BookBlocks');if(!box)return;
  const types={teks:'Perenggan Teks',tajuk:'Tajuk / Subtajuk',senarai:'Senarai (satu item setiap baris)',gambar:'Gambar / Logo',pemisah:'Garis Pemisah'};
  box.innerHTML=V6_BOOK_BLOCKS.map((b,i)=>{
    const shared=`<div class="v6-block-top"><strong>${i+1}. ${types[b.jenis]||'Kandungan'}</strong><div class="v6-block-actions"><button type="button" onclick="v6MoveBlock(${i},-1)" title="Naik" ${i?'':'disabled'}>↑</button><button type="button" onclick="v6MoveBlock(${i},1)" title="Turun" ${i===V6_BOOK_BLOCKS.length-1?'disabled':''}>↓</button><button type="button" onclick="v6DeleteBlock(${i})" title="Padam blok">×</button></div></div>`;
    let body='';
    if(['teks','senarai','tajuk'].includes(b.jenis))body=`<textarea class="v6-input ${b.jenis==='tajuk'?'v6-heading':''}" rows="${b.jenis==='tajuk'?2:5}" maxlength="8000" placeholder="${b.jenis==='senarai'?'Satu item setiap baris':'Masukkan kandungan...'}" oninput="v6BlockField(${i},'teks',this.value)">${v6Esc(b.teks||'')}</textarea>`;
    if(b.jenis==='gambar'){
      const src=v6SafeImage(V6_IMAGE_CACHE[b.assetId]||b.url);body=`
        <div class="v6-image-tools"><button type="button" onclick="document.getElementById('v6ImgFile${i}').click()" class="v6-button-alt">Pilih Gambar (JPG / PNG)</button><input id="v6ImgFile${i}" type="file" accept="image/png,image/jpeg" hidden onchange="v6FileSelected(event,${i})"/><span class="v6-file-note">Gambar dikurangkan ke maksimum 1MB dan disimpan dalam Drive rasmi secara peribadi.</span></div>
        <label class="v6-label">Atau URL HTTPS gambar</label><input class="v6-input" placeholder="https://.../imej.jpg" value="${v6Esc(b.url||'')}" oninput="v6BlockField(${i},'url',this.value)" />
        <label class="v6-label">Kapsyen gambar</label><input class="v6-input" maxlength="300" placeholder="Keterangan ringkas" value="${v6Esc(b.kapsyen||'')}" oninput="v6BlockField(${i},'kapsyen',this.value)" />
        ${b.assetId?`<p class="v6-small-ok">Fail tersimpan: ${v6Esc(b.assetId)}</p>`:''}
        ${src?`<img class="v6-image-preview" src="${v6Esc(src)}" alt="Pratonton imej" />`:'<p class="v6-file-note">Pilih fail atau masukkan URL untuk pratonton.</p>'}`;
    }
    if(b.jenis==='pemisah')body='<hr class="v6-rule"/>';
    return `<section class="v6-block">${shared}${body}</section>`;
  }).join('');
}
window.v6BlockField=function(i,k,value){if(V6_BOOK_BLOCKS[i])V6_BOOK_BLOCKS[i][k]=value;};
window.v6AddBlock=function(kind){
  if(V6_BOOK_BLOCKS.length>=40)return Swal.fire('Had blok','Maksimum 40 blok bagi satu bahagian.','warning');
  if(!['teks','tajuk','senarai','gambar','pemisah'].includes(kind))return;
  V6_BOOK_BLOCKS.push({jenis:kind,teks:'',url:'',assetId:'',kapsyen:''});v6RenderBlocks();
};
window.v6DeleteBlock=async function(i){
  const ans=await Swal.fire({title:'Padam blok ini?',text:'Perubahan hanya berlaku selepas cikgu menekan Simpan Kandungan.',icon:'warning',showCancelButton:true,confirmButtonText:'Padam',cancelButtonText:'Batal'});
  if(!ans.isConfirmed)return;V6_BOOK_BLOCKS.splice(i,1);v6RenderBlocks();
};
window.v6MoveBlock=function(i,d){const j=i+d;if(j<0||j>=V6_BOOK_BLOCKS.length)return;
  [V6_BOOK_BLOCKS[i],V6_BOOK_BLOCKS[j]]=[V6_BOOK_BLOCKS[j],V6_BOOK_BLOCKS[i]];v6RenderBlocks();
};
function v6CanvasBase64(file){return new Promise((resolve,reject)=>{
  const img=new Image(),src=URL.createObjectURL(file);img.onload=()=>{
    try{
      const scale=Math.min(1,1400/Math.max(img.width,img.height));let w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));
      const can=document.createElement('canvas');can.width=w;can.height=h;const ctx=can.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
      let quality=.85,data=can.toDataURL('image/jpeg',quality);
      while(data.length>1250000&&quality>.42){quality-=.1;data=can.toDataURL('image/jpeg',quality);}
      if(data.length>1250000)throw Error('Imej masih terlalu besar. Sila kecilkan imej atau pilih fail lain.');
      resolve(data);
    }catch(ex){reject(ex);}finally{URL.revokeObjectURL(src);}
  };img.onerror=()=>{URL.revokeObjectURL(src);reject(new Error('Fail gambar tidak dapat dibuka.'));};img.src=src;
});}
window.v6FileSelected=async function(event,i){
  const file=event.target?.files?.[0];if(!file||!V6_BOOK_BLOCKS[i])return;
  if(!['image/png','image/jpeg'].includes(file.type))return Swal.fire('Jenis fail salah','Hanya JPG dan PNG dibenarkan.','warning');
  if(file.size>12*1024*1024)return Swal.fire('Terlalu besar','Sila pilih imej asal bawah 12MB.','warning');
  showLoader('Memproses dan menyimpan gambar…');
  try{
    // Kekalkan fail PNG/JPG asal tanpa re-encode jika <=1MB (terutama logo rasmi).
    // Foto lebih besar dikompres, tetapi PNG rasmi melebihi had perlu dikecilkan secara lossless di luar sistem.
    if(file.type==='image/png'&&file.size>1048576)throw Error('PNG melebihi 1MB. Untuk menjaga ketulenan logo rasmi, gunakan fail PNG asal yang lebih kecil secara lossless.');
    const dataURL=file.size<=1048576?await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Fail tidak dapat dibaca.'));reader.readAsDataURL(file);}):await v6CanvasBase64(file);
    const mime=file.size<=1048576?file.type:'image/jpeg';
    const filename=file.size<=1048576?file.name:file.name.replace(/\.[^.]+$/,'')+'.jpg';
    const result=await postToBackend({action:'manualV6ImageUpload',data:{Tahun:manualV3Year(),Slug:V5_BOOK_SLUG,Nama_Fail:filename,MimeType:mime,Base64:dataURL.split(',')[1]}});
    if(!result.success)throw Error(result.error||'Gambar gagal disimpan.');
    V6_BOOK_BLOCKS[i].assetId=result.id;V6_BOOK_BLOCKS[i].url='';V6_IMAGE_CACHE[result.id]=dataURL;
    v6RenderBlocks();Swal.fire('Gambar disimpan','Tekan Simpan Kandungan untuk memasukkan gambar dalam bahagian Buku Manual.','success');
  }catch(ex){Swal.fire('Gagal muat naik',String(ex.message||ex),'error');}finally{hideLoader();}
};
window.v5OpenBookSection=function(slug){
  V5_BOOK_SLUG=slug;const spec=V5_BOOK_SECTIONS.find(x=>x[0]===slug)||[slug,slug],rec=v5BookRecord(slug)||{};
  showView('viewV5BookEditor');document.getElementById('v5BookTitle').innerText=spec[1];
  document.getElementById('v5BookYear').innerText=manualV3Year();document.getElementById('v5BookStatus').value=rec.Status||'Draf';
  V6_BOOK_BLOCKS=v6BookBlocks(rec);v6RenderBlocks();v6EditorImages().catch(e=>Swal.fire('Amaran Imej',e.message,'warning'));
};
window.v5SaveBookSection=async function(){
  const spec=V5_BOOK_SECTIONS.find(x=>x[0]===V5_BOOK_SLUG);if(!spec)return;
  const data={Tahun:manualV3Year(),Slug:spec[0],Tajuk:spec[1],Blok:V6_BOOK_BLOCKS,Status:document.getElementById('v5BookStatus').value,Susunan:spec[3]};
  showLoader('Menyimpan kandungan…');
  try{
    const r=await postToBackend({action:'manualV6BookSave',data});if(!r.success)throw Error(r.error||'Gagal menyimpan.');
    const obj={...data,Blok_JSON:JSON.stringify(V6_BOOK_BLOCKS),Kandungan:V6_BOOK_BLOCKS.map(b=>b.teks).filter(Boolean).join('\n\n')};
    const idx=ALL_BUKU.findIndex(x=>String(x.Tahun)===obj.Tahun&&x.Slug===obj.Slug);
    if(idx<0)ALL_BUKU.push(obj);else ALL_BUKU[idx]={...ALL_BUKU[idx],...obj};
    v5RenderDashboard();showView('viewDashboard');Swal.fire('Berjaya','Kandungan Buku Manual berjaya dikemas kini.','success');
  }catch(ex){Swal.fire('Gagal Simpan',String(ex.message||ex),'error');}finally{hideLoader();}
};

// BB-0045 — read-only counts, separate from merit rules.
function manual7310ReportAlias_(g){return mpName(String(g?.Nama_Samaran??'').trim()||String(g?.ID_Staf??'').trim()||'—');}
let V737_STATS=null,V737_STATS_REQ=0;
function v737StatsEl(id){return document.getElementById(id);}
function v737StatsDate(year){
 const now=manualV3LocalToday_();
 return now<year+'-01-01'?year+'-01-01':now>year+'-12-31'?year+'-12-31':now;
}
window.v737OpenStats=function(evt=null){
 showView('viewStatistikJawatan',evt);
 const year=manualV3Year(),date=v737StatsEl('v737StatsDate');
 date.min=year+'-01-01';date.max=year+'-12-31';date.value=v737StatsDate(year);
 v737StatsEl('v737StatsSearch').value='';v737StatsEl('v737StatsUnit').value='';V7311_SECTION_ID='';V7311_SECTION_FILTER='all';
 for(const [id,val] of [['v739StatsView','hierarchy'],['v739StatsSort','JK_TOTAL'],['v739StatsFilter','all']]){const el=v737StatsEl(id);if(el)el.value=val;}
 return v737StatsLoad();
};
window.v737StatsInvalidate=function(){
 V737_STATS_REQ++;V737_STATS=null;
 v737StatsEl('v737StatsResult').textContent='Tarikh rujukan berubah. Klik Kira Statistik untuk mengemas kini keputusan.';
 v737StatsEl('v737StatsCsv').disabled=true;v737StatsEl('v737StatsRefresh').disabled=false;
};
window.v737StatsLoad=async function(){
 const year=manualV3Year(),date=v737StatsEl('v737StatsDate').value,box=v737StatsEl('v737StatsResult'),refresh=v737StatsEl('v737StatsRefresh'),csv=v737StatsEl('v737StatsCsv');
 const request=++V737_STATS_REQ;
 V737_STATS=null;csv.disabled=true;
 if(!date||date.slice(0,4)!==year){box.textContent='Pilih tarikh rujukan dalam sesi '+year+'.';refresh.disabled=false;return;}
 refresh.disabled=true;box.textContent='Mengira pengisian semua guru dan menyemak keahlian kumpulan dinamik…';
 try{
   const r=await postToBackend({action:'manualV6MeritPreview',data:{mode:'STATISTIK_JAWATAN',sesi:year,tarikh:date,includeSections:true}});
   if(request!==V737_STATS_REQ||manualV3Year()!==year||v737StatsEl('v737StatsDate').value!==date)return;
   if(!r?.success)throw Error(r?.error||'Statistik gagal dikira.');
   if(r.statsSchema!==1||r.hierarchySchema!==1||r.aliasSchema!==1||r.compactSchema!==1||!Array.isArray(r.compactClasses)||!r.sectionAudit||!Array.isArray(r.hierarchyClasses)||r.sesi!==year||r.tarikh!==date||!Array.isArray(r.ranking))throw Error('Backend BB-0049 belum diterbitkan atau keputusan tidak sepadan. Deploy versi baharu dan muat semula.');
   V737_STATS=r;
   const selector=v737StatsEl('v737StatsUnit'),selected=selector.value;
   selector.innerHTML='<option value="">Keseluruhan sekolah</option>'+r.units.map(u=>'<option value="'+v6Esc(u)+'">'+v6Esc(u)+'</option>').join('');
   selector.value=r.units.includes(selected)?selected:'';
   v739SyncStatsControls_(r);v737StatsRender();
 }catch(e){if(request===V737_STATS_REQ&&manualV3Year()===year)box.textContent='Gagal mengira statistik: '+String(e.message||e);}
 finally{if(request===V737_STATS_REQ)refresh.disabled=false;}
};
function v737StatsRank(r,unit){
 const cnt=g=>unit?g.units[unit]||0:g.jumlah;
 const sorted=[...r.ranking].sort((a,b)=>cnt(b)-cnt(a)||manual7310ReportAlias_(a).localeCompare(manual7310ReportAlias_(b),'ms')||a.ID_Staf.localeCompare(b.ID_Staf));
 let prev=null,rank=0;
 return sorted.map((g,i)=>{const n=cnt(g);if(prev!==n)rank=i+1;prev=n;return {...g,rank,n};});
}

// BB-0047 — count the equivalent committee levels separately from special duties.
function v739HierarchyRows_(r,unit,sort='total'){
 const normalize=v=>String(v??'').trim().replace(/\s+/g,' ').toLowerCase();
 const rows=r.ranking.map(g=>{
   const duties=g.peranan.filter(d=>!unit||d.unit===unit);
   const counts=Object.fromEntries(r.hierarchyClasses.map(c=>[c.id,0]));
   const committees=new Map();
   for(const d of duties){
     const category=Object.prototype.hasOwnProperty.call(counts,d.kelasJawatan)?d.kelasJawatan:'LAIN';
     counts[category]++;
     if(category!=='KETUA'&&category!=='SU')continue;
     const key=JSON.stringify([normalize(d.unit),normalize(d.jawatankuasa)]);
     const jk=committees.get(key)||{unit:d.unit,nama:d.jawatankuasa,ketua:false,su:false};
     if(category==='KETUA')jk.ketua=true;else jk.su=true;committees.set(key,jk);
   }
   const overlap=[...committees.values()].filter(j=>j.ketua&&j.su);
   const both=counts.KETUA>0&&counts.SU>0;
   const jkTotal=duties.length-counts.KHAS;
   const n=sort==='PIMPINAN'?counts.KETUA+counts.SU:sort==='JK_TOTAL'?jkTotal:sort==='total'?duties.length:(counts[sort]||0);
   return {...g,duties,counts,overlap,both,n,jkTotal,total:duties.length};
 }).sort((a,b)=>b.n-a.n||manual7310ReportAlias_(a).localeCompare(manual7310ReportAlias_(b),'ms')||a.ID_Staf.localeCompare(b.ID_Staf));
 let prev=null,rank=0;
 return rows.map((g,i)=>{if(g.n!==prev)rank=i+1;prev=g.n;return {...g,rank};});
}
function v739StatsHierarchyView_(){return v737StatsEl('v739StatsView')?.value==='hierarchy';}
function v739StatsSort_(){return v737StatsEl('v739StatsSort')?.value||'total';}
function v739SyncStatsControls_(r){
 const sort=v737StatsEl('v739StatsSort');
 if(!sort)return;
 const prev=sort.value;
 sort.innerHTML='<option value="JK_TOTAL">Jumlah JK (tanpa tugas khas)</option><option value="total">Jumlah semua jawatan</option><option value="PIMPINAN">Penyelaras + SU JK kecil</option>'+
   r.compactClasses.map(c=>'<option value="'+v6Esc(c.id)+'">'+v6Esc(c.label)+'</option>').join('');
 sort.value=['JK_TOTAL','total','PIMPINAN',...r.compactClasses.map(c=>c.id)].includes(prev)?prev:'JK_TOTAL';
}
// BB-0049: compact counts and section coverage, using the same resolved allocation snapshot.
let V7311_SECTION_ID='',V7311_SECTION_FILTER='all';
const V7311_SECTION_PREFS=new Map();
function v7311CompactRows_(r,unit,sort){
 return v739HierarchyRows_({...r,hierarchyClasses:r.compactClasses,
   ranking:r.ranking.map(g=>({...g,peranan:g.peranan.map(d=>({...d,kelasJawatan:d.kelasRingkas}))}))},unit,sort);
}
function v7311SortDuties_(duties,classes){
 const order=new Map(classes.map((c,i)=>[c.id,i]));
 return [...duties].sort((a,b)=>(order.get(a.kelasRingkas||a.kelasJawatan)??99)-(order.get(b.kelasRingkas||b.kelasJawatan)??99)||
   a.unit.localeCompare(b.unit,'ms')||a.jawatankuasa.localeCompare(b.jawatankuasa,'ms')||a.jawatan.localeCompare(b.jawatan,'ms')||a.portfolio.localeCompare(b.portfolio,'ms'));
}
function v7311DutiesMarkup_(g,classes){
 const E=v6Esc,rows=v7311SortDuties_(g.duties,classes);
 if(!rows.length)return '<p>Tiada jawatan disahkan dalam skop ini.</p>';
 return '<div style="text-align:left">'+(g.overlap?.length?'<p class="text-rose-700 text-sm font-bold">Ketua &amp; SU dalam JK sama: '+g.overlap.map(j=>E(j.nama+' ('+j.unit+')')).join('; ')+'</p>':g.both?'<p class="text-amber-700 text-sm font-bold">Memegang kedua-dua peranan Ketua dan SU.</p>':'')+classes.map(c=>{
   const list=rows.filter(d=>(d.kelasRingkas||d.kelasJawatan)===c.id);
   return list.length?'<div class="mb-3"><div class="bg-slate-100 rounded-lg p-2 font-bold">'+E(c.label)+' · '+list.length+'</div><ul class="divide-y">'+list.map(d=>'<li class="py-2"><b>'+E(d.jawatan)+'</b> · '+E(d.jawatankuasa)+'<br><small>'+E(d.unit)+(d.portfolio?' · '+E(d.portfolio):'')+(d.kumpulan?.length?' · '+E(d.kumpulan.join(', ')):'')+'</small></li>').join('')+'</ul></div>':'';
 }).join('')+'</div>';
}
window.v7311OpenDuties=function(id){
 const r=V737_STATS;if(!r||r.sesi!==manualV3Year()||r.tarikh!==v737StatsEl('v737StatsDate').value)return;
 const unit=v737StatsEl('v737StatsUnit').value,g=v7311CompactRows_(r,unit,'total').find(g=>g.ID_Staf===id);
 if(g)Swal.fire({titleText:manual7310ReportAlias_(g)+' · '+g.ID_Staf,html:v7311DutiesMarkup_(g,r.compactClasses),width:680,confirmButtonText:'Tutup'});
};
function v7311NameCell_(g,all){
 const E=v6Esc,alias=manual7310ReportAlias_(g),repeat=all.some(x=>x.ID_Staf!==g.ID_Staf&&manual7310ReportAlias_(x).toLowerCase()===alias.toLowerCase());
 return '<b title="'+E(g.ID_Staf+' · '+g.Kategori_Staf)+'">'+E(alias)+'</b>'+(repeat?'<small class="block text-slate-500">'+E(g.ID_Staf)+'</small>':'');
}
function v7311MeritAdvice_(classes){
 return '<details class="text-xs text-slate-600"><summary class="cursor-pointer font-bold">Cadangan mata merit (belum diterapkan)</summary><div class="flex flex-wrap gap-2 mt-2">'+classes.map(c=>'<span class="border rounded-lg px-2 py-1">'+v6Esc(c.label)+': <b>'+c.suggested+'</b></span>').join('')+'</div><p class="mt-2">Tugas khas dicadangkan 5 mata kerana tanggungjawab khusus; jawatan biasa / lain-lain 3. Tetapan mata merit rasmi tidak diubah.</p></details>';
}
function v739HierarchyRender_(r,unit,complete,query){
 const E=v6Esc,sort=v739StatsSort_(),filter=v737StatsEl('v739StatsFilter')?.value||'all',all=v7311CompactRows_(r,unit,sort),classes=r.compactClasses;
 const rows=all.filter(g=>(!query||[manual7310ReportAlias_(g),g.ID_Staf,g.Kategori_Staf].some(x=>String(x||'').toLowerCase().includes(query)))&&
   (filter==='all'||(filter==='zero'&&g.total===0)||(filter==='both'&&g.both)||(filter==='same'&&g.overlap.length)));
 const n=x=>(complete?'':'≥ ')+x,max=all[0]?.n||0,top=max?all.filter(g=>g.n===max).map(g=>manual7310ReportAlias_(g)):[];
 const sortName=sort==='PIMPINAN'?'Ketua + SU':sort==='JK_TOTAL'?'Jumlah JK':sort==='total'?'Jumlah semua':classes.find(c=>c.id===sort)?.label||'Jumlah';
 const both=all.filter(g=>g.both).length,same=all.filter(g=>g.overlap.length).length,zero=all.filter(g=>g.total===0).length;
 const cells=g=>classes.map(c=>'<td style="text-align:center;padding:8px 6px" class="text-center '+(sort===c.id?'bg-teal-50 ':'')+(g.counts[c.id]?'font-bold':'text-slate-400')+'">'+n(g.counts[c.id])+'</td>').join('');
 const tableRows=rows.map(g=>'<tr><td>'+v7311NameCell_(g,all)+'<button type="button" data-id="'+E(g.ID_Staf)+'" onclick="v7311OpenDuties(this.dataset.id)" class="block text-xs text-teal-700 font-bold mt-1">Lihat jawatan ('+g.total+')</button></td>'+cells(g)+'</tr>').join('');
 const head='<tr><th rowspan="2" style="width:23%">Nama</th><th rowspan="2" style="text-align:center;white-space:normal;padding:8px 6px" class="text-center">Induk</th><th colspan="3" style="text-align:center;white-space:normal;padding:8px 6px" class="text-center">JK Kecil</th><th rowspan="2" style="text-align:center;white-space:normal;padding:8px 6px" class="text-center">Tugas Khas</th><th rowspan="2" style="text-align:center;white-space:normal;padding:8px 6px" class="text-center">Lain-lain</th></tr><tr><th style="text-align:center;white-space:normal;padding:8px 6px" class="text-center">Ketua</th><th style="text-align:center;white-space:normal;padding:8px 6px" class="text-center">SU</th><th style="text-align:center;white-space:normal;padding:8px 6px" class="text-center">AJK</th></tr>';
 const total='<tr class="bg-slate-100 font-extrabold"><td>Jumlah (semua guru)</td>'+classes.map(c=>'<td style="text-align:center;padding:8px 6px" class="text-center">'+n(all.reduce((s,g)=>s+g.counts[c.id],0))+'</td>').join('')+'</tr>';
 return '<section class="border-t pt-3 space-y-3"><div class="flex flex-wrap items-baseline justify-between gap-2"><h3 class="font-extrabold">Ringkasan jawatan — '+E(unit||'Semua unit')+'</h3><small>'+rows.length+' daripada '+all.length+' guru</small></div>'+
 '<div class="flex flex-wrap gap-2 text-xs"><span class="px-3 py-2 bg-teal-50 rounded-lg"><b>'+E(sortName)+'</b> · '+(complete?'tertinggi':'minimum tertinggi')+': '+n(max)+' · '+E(top.join(', ')||'—')+'</span><span class="px-3 py-2 bg-rose-50 rounded-lg">Tiada pengisian'+(complete?'':' disahkan')+': <b>'+zero+'</b></span><span class="px-3 py-2 bg-amber-50 rounded-lg">Ketua &amp; SU: <b>'+both+'</b> · JK sama: <b>'+same+'</b></span></div>'+
 '<div class="overflow-x-auto"><table class="v6-table" style="width:100%;min-width:620px;table-layout:fixed"><thead>'+head+'</thead><tbody>'+(tableRows||'<tr><td colspan="7">Tiada guru sepadan.</td></tr>')+'</tbody><tfoot>'+total+'</tfoot></table></div>'+
 '<p class="v6-note">Induk menghimpunkan semua jawatan induk yang mempunyai rekod sebenar; setiap pelantikan unik bernilai 1 pengisian, bukan 1 mata. Ketua termasuk Penyelaras/Ketua Panitia/Jurulatih/Rumah Sukan; SU termasuk Penolong. Klik Lihat jawatan untuk butiran mengikut hierarki.</p>'+v7311MeritAdvice_(classes)+'</section>';
}
function v7311IsAdmin_(g){return /^(guru besar|gpk|penolong kanan)\b/i.test(String(g.Kategori_Staf||'').trim());}
function v7311SectionOptions_(r,unit){return (r.sectionAudit?.sections||[]).filter(s=>!unit||String(s.unit).replace(/\s+/g,'').toLowerCase()===unit.replace(/\s+/g,'').toLowerCase()||(unit==='Hal Ehwal Murid'&&/^hem$/i.test(s.unit)));}
function v7311SectionSelection_(r,unit){
 const opts=v7311SectionOptions_(r,unit);
 let sec=opts.find(s=>s.id===V7311_SECTION_ID);
 if(!sec){sec=opts[0];V7311_SECTION_ID=sec?.id||'';}
 return {opts,sec};
}
function v7311SectionPrefs_(r,sec){
 const key=JSON.stringify([r.sesi,sec.id]);
 if(!V7311_SECTION_PREFS.has(key))V7311_SECTION_PREFS.set(key,{includeAdmins:false,excluded:new Set()});
 return V7311_SECTION_PREFS.get(key);
}
function v7311SectionRows_(r,sec,prefs){
 const names=new Map(sec.committees.map(j=>[j.id,j.nama]));
 return r.ranking.map(g=>{
   const jks=[...new Set(sec.members?.[g.ID_Staf]||[])].filter(id=>names.has(id)).map(id=>names.get(id)).sort((a,b)=>a.localeCompare(b,'ms'));
   const reason=prefs.excluded.has(g.ID_Staf)?'Pengecualian dipilih':!prefs.includeAdmins&&v7311IsAdmin_(g)?'GB / GPK (lalai)':'';
   const complete=sec.lengkap&&sec.committees.length>0;
   const status=reason?'excluded':jks.length>1?'duplicate':!complete?'pending':jks.length===0?'missing':'ok';
   return {...g,jks,reason,status};
 }).sort((a,b)=>manual7310ReportAlias_(a).localeCompare(manual7310ReportAlias_(b),'ms')||a.ID_Staf.localeCompare(b.ID_Staf));
}
function v7311SectionStatus_(g){return ({excluded:'Dikecualikan',duplicate:'Bertindih',pending:'Belum dapat disahkan',missing:'Tiada JK',ok:'Tepat 1 JK'})[g.status];}
window.v7311SectionSelect=function(id){V7311_SECTION_ID=id;V7311_SECTION_FILTER='all';v737StatsRender();};
window.v7311SectionFilter=function(value){V7311_SECTION_FILTER=value;v737StatsRender();};
window.v7311SectionIncludeAdmin=function(on){
 const r=V737_STATS;if(!r)return;
 const {sec}=v7311SectionSelection_(r,v737StatsEl('v737StatsUnit').value);if(!sec)return;
 v7311SectionPrefs_(r,sec).includeAdmins=!!on;v737StatsRender();
};
window.v7311SectionToggle=function(id){
 const r=V737_STATS;if(!r||!r.ranking.some(g=>g.ID_Staf===id))return;
 const {sec}=v7311SectionSelection_(r,v737StatsEl('v737StatsUnit').value);if(!sec)return;
 const set=v7311SectionPrefs_(r,sec).excluded;if(set.has(id))set.delete(id);else set.add(id);
 v737StatsRender();
};
function v7311SectionRender_(r,unit,query){
 const E=v6Esc,audit=r.sectionAudit;
 if(!audit?.success||audit.sesi!==r.sesi)return '<div class="v6-alert">Katalog seksyen sesi ini belum dapat disahkan. '+E(audit?.error||'Sila kira statistik semula.')+'</div>';
 const {opts,sec}=v7311SectionSelection_(r,unit);
 if(!sec)return '<p class="v6-note">Tiada seksyen aktif dalam unit dipilih; semak Susunan JK &amp; Seksyen.</p>';
 const prefs=v7311SectionPrefs_(r,sec),all=v7311SectionRows_(r,sec,prefs),statusCount=s=>all.filter(g=>g.status===s).length,eligible=all.length-statusCount('excluded');
 const rows=all.filter(g=>(V7311_SECTION_FILTER==='all'||g.status===V7311_SECTION_FILTER||(V7311_SECTION_FILTER==='zero'&&g.jks.length===0&&!g.reason))&&
   (!query||[manual7310ReportAlias_(g),g.ID_Staf,...g.jks].some(v=>String(v||'').toLowerCase().includes(query))));
 const tile=(label,val,tone)=>'<div class="rounded-xl border p-3 '+tone+'"><small>'+label+'</small><p class="text-xl font-extrabold">'+val+'</p></div>';
 const options=opts.map(s=>'<option value="'+E(s.id)+'" '+(s.id===sec.id?'selected':'')+'>'+E(s.unit+' · '+s.nama)+'</option>').join('');
 const filters=[['all','Semua guru'],['missing','Tiada JK (disahkan)'],['zero','0 JK dikesan'],['duplicate','Bertindih'],['ok','Tepat 1 JK'],['pending','Belum disahkan'],['excluded','Dikecualikan']].map(([id,name])=>'<option value="'+id+'" '+(V7311_SECTION_FILTER===id?'selected':'')+'>'+name+'</option>').join('');
 const complete=sec.lengkap&&sec.committees.length>0;
 const rowMarkup=rows.map(g=>'<tr><td>'+v7311NameCell_(g,all)+'</td><td>'+E(g.jks.join(' · ')||'—')+'</td><td class="text-center font-bold">'+g.jks.length+'</td><td class="'+({duplicate:'text-rose-700 font-bold',missing:'text-rose-700 font-bold',pending:'text-amber-700',ok:'text-emerald-700',excluded:'text-slate-500'})[g.status]+'">'+E(v7311SectionStatus_(g))+(g.reason?'<small class="block">'+E(g.reason)+'</small>':'')+'</td><td>'+(prefs.excluded.has(g.ID_Staf)||prefs.includeAdmins||!v7311IsAdmin_(g)?'<button type="button" data-id="'+E(g.ID_Staf)+'" onclick="v7311SectionToggle(this.dataset.id)" class="text-xs font-bold text-teal-700">'+(prefs.excluded.has(g.ID_Staf)?'Sertakan semula':'Kecualikan')+'</button>':'—')+'</td></tr>').join('');
 return '<section class="space-y-3"><div class="flex flex-wrap gap-3 items-end"><label class="font-bold text-xs flex-1">Seksyen<select class="v6-input block w-full mt-1" onchange="v7311SectionSelect(this.value)">'+options+'</select></label><label class="font-bold text-xs">Tapis status<select class="v6-input block mt-1" onchange="v7311SectionFilter(this.value)">'+filters+'</select></label><label class="text-xs font-bold pb-2"><input type="checkbox" '+(prefs.includeAdmins?'checked':'')+' onchange="v7311SectionIncludeAdmin(this.checked)"> Sertakan GB/GPK</label></div>'+
 '<p class="text-xs"><b>'+sec.committees.length+' JK kecil:</b> '+E(sec.committees.map(j=>j.nama).join(' · ')||'Tiada JK aktif')+'</p>'+
 '<div class="grid grid-cols-2 md:grid-cols-5 gap-2">'+tile('Guru disemak',eligible,'bg-slate-50')+tile('Tepat 1 JK',complete?statusCount('ok'):'—','bg-emerald-50')+tile('Tiada JK',complete?statusCount('missing'):'—','bg-rose-50')+tile('Bertindih'+(complete?'':' (dikesan)'),statusCount('duplicate'),'bg-rose-50')+tile('Dikecualikan',statusCount('excluded'),'bg-slate-50')+'</div>'+
 (!complete?'<div class="v6-alert"><b>Semakan belum lengkap.</b> Tiada JK atau satu JK yang dikesan bukan keputusan muktamad. Pertindihan yang sudah dikesan tetap ditunjukkan.'+(!sec.committees.length?'<p>Tiada JK aktif untuk semakan seksyen.</p>':'')+(sec.issues.length?'<details><summary>Lihat sebab</summary><ul class="list-disc pl-4">'+sec.issues.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul></details>':'')+'</div>':'')+
 '<div class="flex justify-between gap-2"><b>Senarai keahlian — '+E(sec.nama)+'</b><small>'+rows.length+' daripada '+all.length+' guru</small></div><div class="overflow-x-auto"><table class="v6-table" style="width:100%;min-width:590px"><thead><tr><th>Nama</th><th>JK disertai</th><th>Bil. JK</th><th>Semakan</th><th>Tindakan</th></tr></thead><tbody>'+(rowMarkup||'<tr><td colspan="5">Tiada padanan.</td></tr>')+'</tbody></table></div>'+
 '<p class="v6-note">Sasaran semakan ini: tepat satu JK dalam seksyen dipilih. Guru aktif kecuali GB/GPK secara lalai; AKP tidak termasuk. Jawatan berbeza dalam JK sama dikira satu. Keahlian kumpulan dinamik dikembangkan; seksyen lain dan paparan silang tidak dikira. Gunakan Kecualikan untuk kes khas; pilihan sementara, tidak mengubah data rasmi. Tidak semua seksyen semestinya mewajibkan tepat satu JK.</p></section>';
}

window.v737StatsRender=function(){
 const r=V737_STATS,box=v737StatsEl('v737StatsResult');if(!r||r.sesi!==manualV3Year()||r.tarikh!==v737StatsEl('v737StatsDate').value)return;
 const unit=v737StatsEl('v737StatsUnit').value,query=v737StatsEl('v737StatsSearch').value.trim().toLowerCase(),E=v6Esc;
 const summary=r.unitSummary.find(x=>x.unit===unit),complete=summary?summary.lengkap:r.lengkap,all=v737StatsRank(r,unit),hierarchyView=v739StatsHierarchyView_();
 for(const id of ['v739StatsSortWrap','v739StatsFilterWrap']){const el=v737StatsEl(id);if(el)el.classList.toggle('hidden',!hierarchyView);}
 const sectionView=v737StatsEl('v739StatsView')?.value==='section',csvBtn=v737StatsEl('v737StatsCsv');
 csvBtn.textContent=sectionView?'Muat turun CSV seksyen':'Muat turun CSV semua guru';
 if(sectionView){
   const {sec}=v7311SectionSelection_(r,unit);
   box.innerHTML=v7311SectionRender_(r,unit,query);
   csvBtn.disabled=!r.sectionAudit?.success||!sec;return;
 }
 const filtered=all.filter(g=>!query||[manual7310ReportAlias_(g),g.ID_Staf,g.Kategori_Staf].some(x=>String(x||'').toLowerCase().includes(query)));
 const total=all.reduce((n,g)=>n+g.n,0),max=all[0]?.n||0,zero=all.filter(g=>g.n===0).length,top=max?all.filter(g=>g.n===max):[];
 const tile=(name,value,detail='')=>'<div class="rounded-xl border border-slate-200 bg-slate-50 p-4"><p class="text-xs font-bold text-slate-600">'+E(name)+'</p><p class="text-2xl font-extrabold text-slate-900 mt-1">'+E(value)+'</p>'+(detail?'<p class="text-xs text-slate-600 mt-2">'+E(detail)+'</p>':'')+'</div>';
 const count=(n,partial)=>E((partial?'≥ ':'')+String(n));
 const units=r.units.map(u=>{
   const s=r.unitSummary.find(x=>x.unit===u);
   return '<div class="rounded-xl border border-slate-200 p-3"><div class="text-xs font-extrabold">'+E(u)+'</div><div class="font-extrabold text-xl mt-1">'+count(s.jumlah,!s.lengkap)+'</div><small>'+count(s.guru,!s.lengkap)+' guru mempunyai jawatan</small></div>';
 }).join('');
 const pending=(r.pending||[]).map(x=>'<li class="mb-1"><b>'+E(x.unit)+' · '+E(x.id)+' · '+E(x.jawatankuasa)+'</b> — '+E(x.peranan)+' ('+E(x.tarikh)+'): '+E(x.sebab)+'</li>').join('');
 const notes=(r.catatan||[]).map(x=>'<li>'+E(x)+'</li>').join('');
 const detail=g=>g.peranan.length?'<details class="text-xs"><summary class="cursor-pointer font-bold text-teal-700">Lihat '+g.jumlah+' jawatan</summary><ul class="space-y-1 mt-2">'+v7311SortDuties_(g.peranan,r.compactClasses).map(x=>'<li class="border-b border-slate-100 pb-1"><b>'+E(x.jawatan)+'</b> · '+E(x.jawatankuasa)+'<br><span class="text-slate-500">'+E(x.unit)+(x.portfolio?' · '+E(x.portfolio):'')+(x.kumpulan.length?' · '+E(x.kumpulan.join(', ')):'')+'</span></li>').join('')+'</ul></details>':'<span class="text-xs text-slate-500">Tiada jawatan dikira</span>';
 const rows=filtered.map(g=>'<tr><td><b>'+(complete?g.rank:'—')+'</b></td><td><b>'+E(manual7310ReportAlias_(g))+'</b><br><span class="text-xs text-slate-500">'+E(g.Kategori_Staf)+' · '+E(g.ID_Staf)+'</span></td>'+r.units.map(u=>'<td class="text-center '+(u===unit?'bg-teal-50 font-extrabold':'')+'">'+count(g.units[u],!r.unitSummary.find(s=>s.unit===u).lengkap)+'</td>').join('')+'<td class="text-center font-extrabold '+(!unit?'bg-teal-50':'')+'">'+count(g.jumlah,!r.lengkap)+'</td><td>'+detail(g)+'</td></tr>').join('');
 const roleRows=r.roleSummary.filter(x=>!unit||x.unit===unit).map(x=>'<tr><td>'+E(x.unit)+'</td><td><b>'+E(x.jawatan)+'</b></td><td class="text-center">'+count(x.guru,!r.unitSummary.find(s=>s.unit===x.unit).lengkap)+'</td><td class="text-center">'+count(x.jumlah,!r.unitSummary.find(s=>s.unit===x.unit).lengkap)+'</td></tr>').join('');
 box.innerHTML='<div class="space-y-4"><div class="flex items-center flex-wrap gap-2"><b>Pengisian sesi '+E(r.sesi)+' · '+E(unit||'Semua unit')+'</b><span class="px-2.5 py-1 rounded-lg text-xs font-bold '+(complete?'bg-emerald-100 text-emerald-800':'bg-amber-100 text-amber-900')+'">'+(complete?'Kiraan lengkap':'Kiraan sementara · kedudukan ditahan')+'</span></div>'+
 (hierarchyView?'':'<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">'+tile('Jumlah guru aktif',all.length)+tile('Jumlah pengisian',count(total,!complete))+tile(complete?'Bilangan tertinggi':'Tertinggi disahkan setakat ini',count(max,!complete),top.map(g=>manual7310ReportAlias_(g)).join(', '))+tile(complete?'Guru tanpa jawatan':'Guru dengan 0 jawatan disahkan',zero)+'</div>'+
 '<div class="grid grid-cols-2 lg:grid-cols-4 gap-2">'+units+'</div>')+
 (pending?'<div class="v6-alert"><b>Pengisian belum dapat disahkan ('+r.pending.length+')</b><p class="text-xs mt-1">Angka ≥ ialah bilangan minimum yang telah disahkan. Kedudukan bagi unit terjejas dan keseluruhan belum muktamad. Semak sumber kumpulan atau tarikh rujukan.</p><details class="mt-2"><summary class="cursor-pointer font-bold">Lihat sebab dan jawatan terjejas</summary><ul class="mt-2 list-disc pl-5">'+pending+'</ul></details></div>':'')+
 (hierarchyView?v739HierarchyRender_(r,unit,complete,query):'<section><div class="flex items-center justify-between gap-2 flex-wrap mb-2"><h3 class="font-extrabold">Senarai guru — '+E(unit||'keseluruhan')+'</h3><span class="text-xs text-slate-500">'+filtered.length+' daripada '+all.length+' guru · tertinggi ke terendah'+(query?' · carian hanya menapis senarai':'')+'</span></div><div class="overflow-x-auto"><table class="v6-table"><thead><tr><th>Kedudukan</th><th>Nama samaran</th>'+r.units.map(u=>'<th class="text-center">'+E(u)+'</th>').join('')+'<th class="text-center">Jumlah</th><th>Butiran pengisian</th></tr></thead><tbody>'+(rows||'<tr><td colspan="'+(r.units.length+4)+'">Tiada guru sepadan.</td></tr>')+'</tbody></table></div></section>')+
 '<details class="border-t pt-4"><summary class="font-extrabold mb-2 cursor-pointer">Pecahan mengikut nama jawatan dalam unit</summary><div class="overflow-x-auto"><table class="v6-table"><thead><tr><th>Unit</th><th>Jawatan</th><th>Bil. guru unik</th><th>Bil. pengisian</th></tr></thead><tbody>'+(roleRows||'<tr><td colspan="4">Tiada pengisian yang disahkan.</td></tr>')+'</tbody></table></div></details>'+ 
 '<details class="text-xs text-slate-600"><summary class="font-bold cursor-pointer">Kaedah kiraan dan catatan</summary><p class="mt-2">Satu guru + satu unit, JK, jawatan dan portfolio = satu pengisian. Pertindihan individu/kumpulan dikira sekali. Termasuk pelantikan aktif masa hadapan dalam sesi; tidak termasuk pelantikan tamat atau batal, AKP dan baris hierarki automatik tanpa rekod. Angka bukan merit.</p><p>Rujukan ahli kumpulan: '+E(r.tarikh)+' (dilaras ke tempoh pelantikan jika perlu). '+r.duplicate+' pertindihan digabung; '+r.nonTeacher+' pengisian bukan guru dan '+r.inactive+' pengisian staf tidak aktif dikecualikan; '+r.emptyGroups+' rekod kumpulan tanpa ahli.</p>'+(notes?'<ul class="list-disc pl-5 mt-2">'+notes+'</ul>':'')+'</details></div>';
 v737StatsEl('v737StatsCsv').disabled=false;
};
window.v737StatsCsv=function(){
 const r=V737_STATS;if(!r||r.sesi!==manualV3Year()||r.tarikh!==v737StatsEl('v737StatsDate').value)return;
 const unit=v737StatsEl('v737StatsUnit').value,complete=unit?r.unitSummary.find(s=>s.unit===unit).lengkap:r.lengkap;
 const cell=x=>{let s=String(x??'');if(/^[=+@\-\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 let data,filename;
 if(v737StatsEl('v739StatsView')?.value==='section'){
   const {sec}=v7311SectionSelection_(r,unit);if(!sec||!r.sectionAudit?.success)return;
   const rows=v7311SectionRows_(r,sec,v7311SectionPrefs_(r,sec));
   data=[['Sesi','Tarikh rujukan','Unit','Seksyen','ID Staf','Nama Samaran','JK disertai','Bilangan JK','Status','Pengecualian','Kelengkapan'],
     ...rows.map(g=>[r.sesi,r.tarikh,sec.unit,sec.nama,g.ID_Staf,manual7310ReportAlias_(g),g.jks.join(' | '),g.jks.length,v7311SectionStatus_(g),g.reason,sec.lengkap&&sec.committees.length?'Lengkap':'Sementara'])];
   filename='SeMAKMUR_Semakan_Seksyen_'+r.sesi+'.csv';
 }else{
   const sort=v739StatsHierarchyView_()?v739StatsSort_():'total',ranked=v7311CompactRows_(r,unit,sort);
   const header=['Sesi','Tarikh rujukan kumpulan','Skop unit','Susunan','Status kiraan','Kedudukan','ID Staf','Nama Samaran','Kategori',...r.compactClasses.map(c=>c.label),'Jumlah JK (tanpa tugas khas)','Jumlah skop','Ketua dan SU dalam JK yang sama','Butiran skop'];
   data=[header,...ranked.map(g=>[r.sesi,r.tarikh,unit||'Keseluruhan',sort,complete?'Lengkap':'Sementara - kiraan minimum',complete?g.rank:'',g.ID_Staf,manual7310ReportAlias_(g),g.Kategori_Staf,...r.compactClasses.map(c=>g.counts[c.id]),g.jkTotal,g.total,g.overlap.map(j=>j.unit+' / '+j.nama).join(' | '),v7311SortDuties_(g.duties,r.compactClasses).map(x=>[x.unit,x.jawatankuasa,x.jawatan,x.portfolio].filter(Boolean).join(' / ')).join(' | ')])];
   filename='SeMAKMUR_Statistik_Jawatan_'+r.sesi+'.csv';
 }
 const csv=data.map(row=>row.map(cell).join(',')).join('\r\n'),url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

function v6MeritFormData(){return {
 ID_Tetapan:document.getElementById('v6MeritId')?.value||'',
 Sesi:document.getElementById('v6MeritYear')?.value||'SEMUA',
 Nama_Jawatankuasa:document.getElementById('v6MeritJk')?.value?.trim()||'*',
 Peranan:document.getElementById('v6MeritRole')?.value?.trim()||'',
 Kaedah_Padanan:document.getElementById('v6MeritMode')?.value||'TEPAT',
 Mata_Merit:document.getElementById('v6MeritPoints')?.value,
 Status:document.getElementById('v6MeritStatus')?.value||'Aktif'
};}
// BB-0046: pick exact labels from official loaded allocations/catalog; no free typing.
const v6MeritText_=v=>String(v??'').trim(),v6MeritNorm_=v=>v6MeritText_(v).replace(/\s+/g,' ').toLowerCase();
function v6MeritChoiceData_(year,jk){
  const scope=v6MeritNorm_(jk),committees=new Map(),titles=new Map();
  const add=(map,v)=>{const text=v6MeritText_(v),k=v6MeritNorm_(v);if(k&&!map.has(k))map.set(k,text);};
  const include=(name,role)=>{
    const n=v6MeritText_(name);
    if(!n)return;
    add(committees,n);
    if(scope==='*'||scope===v6MeritNorm_(n))add(titles,role);
  };
  for(const row of ALL_PERANAN){
    if((year==='SEMUA'||String(row.Tahun)===year)&&v6MeritNorm_(row.Status||'Aktif')==='aktif')
      include(row.Nama_Jawatankuasa,row.Peranan);
  }
  // Catalog is session-specific. Do not borrow unfilled JK/role names from another year.
  if(MANUAL73_LOADED_YEAR&&(year==='SEMUA'||year===MANUAL73_LOADED_YEAR)){
    for(const row of ALL_JAWATANKUASA){
      if(!row.Status||v6MeritNorm_(row.Status)==='aktif')include(row.Nama_Jawatankuasa,'');
    }
  }
  return {committees,titles};
}
function v6MeritSelect_(el,choices,preferred,fallback){
  const options=choices.map(([v,label])=>{
    const option=document.createElement('option');option.value=v;option.textContent=label;return option;
  });
  el.replaceChildren(...options);
  el.value=choices.some(([v])=>v===preferred)?preferred:fallback;
}
function v6MeritYears_(preferred){
  const years=new Set([manualV3Year(),MANUAL73_LOADED_YEAR,...ALL_PERANAN.map(r=>String(r.Tahun)),...V6_MERIT_RULES.map(r=>String(r.Sesi)),preferred]);
  const global=document.getElementById('selTahunAktif');
  for(const opt of global?.options||[])years.add(opt.value);
  const choices=[['SEMUA','Semua sesi'],...[...years].filter(y=>/^20\d{2}$/.test(y)).sort().map(y=>[y,y])];
  v6MeritSelect_(document.getElementById('v6MeritYear'),choices,preferred,manualV3Year());
}
function v6MeritOldRule_(){
 const id=document.getElementById('v6MeritId')?.value;
 return id?V6_MERIT_RULES.find(r=>String(r.ID_Tetapan)===id):null;
}
window.v6MeritRefreshChoices=function(requestedJk,requestedRole){
  const session=document.getElementById('v6MeritYear').value;
  const jk=document.getElementById('v6MeritJk'),role=document.getElementById('v6MeritRole'),note=document.getElementById('v6MeritChoiceNote');
  const old=v6MeritOldRule_(),sameYear=!!old&&String(old.Sesi)===session;
  const prevJk=requestedJk??jk.value??'*',prevRole=requestedRole??role.value??'';
  const oldJk=v6MeritText_(old?.Nama_Jawatankuasa)||'*',oldRole=v6MeritText_(old?.Peranan);
  const c=v6MeritChoiceData_(session,'*').committees;
  const jc=[['*','Semua jawatankuasa'],...[...c.values()].filter(v=>v!=='*').sort((a,b)=>a.localeCompare(b,'ms')).map(v=>[v,v])];
  const legacyJk=sameYear&&oldJk!=='*'&&!c.has(v6MeritNorm_(oldJk));
  // Preserve the exact stored label for the rule being edited, even if now obsolete.
  if(sameYear&&oldJk!=='*'){
    const idx=jc.findIndex(([v])=>v6MeritNorm_(v)===v6MeritNorm_(oldJk));
    if(idx>=0)jc[idx]=[oldJk,oldJk];else jc.push([oldJk,oldJk+' (tetapan lama)']);
  }
  const resolvedJk=jc.find(([v])=>v6MeritNorm_(v)===v6MeritNorm_(prevJk))?.[0]||'*';
  v6MeritSelect_(jk,jc,resolvedJk,'*');
  const t=v6MeritChoiceData_(session,jk.value).titles;
  const rc=[['','-- Pilih jawatan --'],...[...t.values()].sort((a,b)=>a.localeCompare(b,'ms')).map(v=>[v,v])];
  const sameScope=sameYear&&v6MeritNorm_(oldJk)===v6MeritNorm_(jk.value);
  const legacyRole=sameScope&&oldRole&&!t.has(v6MeritNorm_(oldRole));
  if(sameScope&&oldRole){
    const idx=rc.findIndex(([v])=>v6MeritNorm_(v)===v6MeritNorm_(oldRole));
    if(idx>=0)rc[idx]=[oldRole,oldRole];else rc.push([oldRole,oldRole+' (tetapan lama)']);
  }
  const resolvedRole=rc.find(([v])=>v6MeritNorm_(v)===v6MeritNorm_(prevRole))?.[0]||'';
  v6MeritSelect_(role,rc,resolvedRole,'');
  role.disabled=rc.length===1;
  if(note){
    const other=session!=='SEMUA'&&session!==MANUAL73_LOADED_YEAR;
    note.textContent=t.size+' jawatan dalam senarai rasmi. '+(t.size?'Pilih jawatan daripada senarai; tidak perlu menaip. ':'Tiada jawatan yang tersedia untuk skop ini; isi pelantikan dalam JK terlebih dahulu. ')+
      (other?'Tukar Sesi Sekolah kepada '+session+' untuk memuatkan katalog jawatankuasa sesi itu. ':'')+
      ((legacyJk&&v6MeritNorm_(jk.value)===v6MeritNorm_(oldJk))||legacyRole?'Pilihan tetapan lama dikekalkan untuk suntingan rekod asal sahaja.':'');
  }
};
function v6MeritChoiceValid_(p){
  const old=v6MeritOldRule_(),sameScope=old&&String(old.Sesi)===p.Sesi&&v6MeritNorm_(old.Nama_Jawatankuasa||'*')===v6MeritNorm_(p.Nama_Jawatankuasa);
  const choices=v6MeritChoiceData_(p.Sesi,p.Nama_Jawatankuasa);
  if(p.Nama_Jawatankuasa!=='*'&&!choices.committees.has(v6MeritNorm_(p.Nama_Jawatankuasa))&&!sameScope)return false;
  return choices.titles.has(v6MeritNorm_(p.Peranan))||!!(sameScope&&v6MeritNorm_(old.Peranan)===v6MeritNorm_(p.Peranan));
}
function v6MeritFormScroll(){
 const field=document.getElementById('v6MeritRole');
 field?.closest('section')?.scrollIntoView({behavior:'smooth',block:'start'});
 field?.focus({preventScroll:true});
}
window.v6MeritNew=function(scroll=false){
  const values={v6MeritId:'',v6MeritMode:'TEPAT',v6MeritPoints:'3',v6MeritStatus:'Aktif'};
  for(const [id,v] of Object.entries(values)){const el=document.getElementById(id);if(el)el.value=v;}
  v6MeritYears_(manualV3Year());v6MeritRefreshChoices('*','');
  const heading=document.getElementById('v6MeritFormHeading');if(heading)heading.textContent='Tambah Tetapan Mata Merit Baharu';
  if(scroll)v6MeritFormScroll();
};
window.v6MeritEdit=function(id){
  const r=V6_MERIT_RULES.find(z=>String(z.ID_Tetapan)===String(id));if(!r)return;
  const pairs={v6MeritId:r.ID_Tetapan,v6MeritMode:r.Kaedah_Padanan,v6MeritPoints:r.Mata_Merit,v6MeritStatus:r.Status};
  Object.entries(pairs).forEach(([k,v])=>{const el=document.getElementById(k);if(el)el.value=v;});
  v6MeritYears_(String(r.Sesi));v6MeritRefreshChoices(r.Nama_Jawatankuasa||'*',r.Peranan);
  const heading=document.getElementById('v6MeritFormHeading');if(heading)heading.textContent='Edit Tetapan: '+r.Peranan;
  v6MeritFormScroll();
};
window.v6MeritLoad=async function(){
  const box=document.getElementById('v6MeritRules');if(box)box.innerHTML='<p class="v6-note">Memuatkan tetapan merit…</p>';
  try{
    const res=await postToBackend({action:'manualV6MeritRead',data:{}});
    if(!res.success)throw Error(res.error||'Tetapan merit tidak dapat dibaca.');
    V6_MERIT_RULES=res.data||[];V6_MERIT_SETUP=!!res.setup;v6MeritRenderRules();v6MeritNew();
    V6_MERIT_PREVIEW=null;
    const report=document.getElementById('v6MeritReport');if(report)report.innerHTML='<p class="v6-note">Klik Kira & Semak Mata untuk mendapatkan pengiraan terkini selepas perubahan tetapan.</p>';
  }catch(ex){if(box)box.textContent=String(ex.message||ex);}
};
function v6MeritRenderRules(){
  const box=document.getElementById('v6MeritRules');if(!box)return;
  const hint=document.getElementById('v6MeritDraftWarning');
  if(hint){hint.classList.toggle('hidden',V6_MERIT_SETUP);}
  const setupBtn=document.getElementById('v6MeritInitBtn');if(setupBtn)setupBtn.classList.toggle('hidden',V6_MERIT_SETUP);
  const rows=V6_MERIT_RULES.map(r=>{
   const id=String(r.ID_Tetapan||''),safeId=/^MERIT[A-Z0-9]{3,32}$/.test(id)?id:'';
   const action=safeId?`<div class="v6-merit-actions">
    <button type="button" onclick="v6MeritEdit('${safeId}')" class="v6-button-link" title="Ubah mata atau skop">Edit</button>
    <button type="button" onclick="v6MeritToggle('${safeId}')" class="v6-button-link v6-merit-toggle" title="Tukar status">${String(r.Status)==='Aktif'?'Nyahaktif':'Aktifkan'}</button>
    <button type="button" onclick="v6MeritDelete('${safeId}')" class="v6-button-link v6-merit-delete" title="Padam tetapan">Padam</button>
   </div>`:'<span class="v6-note">ID tidak sah — semak data</span>';
   return `<tr><td>${v6Esc(mpTitle(r.Peranan))}</td><td>${v6Esc(mpTitle(r.Nama_Jawatankuasa))}</td><td>${v6Esc(r.Sesi)}</td><td>${v6Esc(r.Kaedah_Padanan)}</td><td><strong>${v6Esc(r.Mata_Merit)}</strong></td><td>${v6Esc(r.Status)}</td><td>${action}</td></tr>`;
  }).join('');
  box.innerHTML=`<div class="overflow-x-auto"><table class="v6-table"><thead><tr><th>Peranan</th><th>Jawatankuasa</th><th>Sesi</th><th>Padanan</th><th>Mata</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>${rows||'<tr><td colspan="7" class="v6-merit-empty">Belum ada tetapan mata merit. Klik Tetapan Baharu dan pilih jawatan yang cikgu mahu.</td></tr>'}</tbody></table></div>`;
}
window.v6MeritInit=async function(){
  const a=await Swal.fire({title:'Sediakan helaian merit kosong?',text:'Tiada markah contoh akan ditambah. Cikgu boleh bina semua tetapan sendiri. Data sedia ada tidak akan dipadam.',icon:'question',showCancelButton:true,confirmButtonText:'Sediakan Kosong',cancelButtonText:'Batal'});
  if(!a.isConfirmed)return;
  showLoader('Menyediakan helaian merit…');
  try{const r=await postToBackend({action:'manualV6MeritInit',data:{}});if(!r.success)throw Error(r.error||'Gagal');await v6MeritLoad();Swal.fire('Berjaya',r.message,'success');}
  catch(ex){Swal.fire('Gagal',String(ex.message||ex),'error');}finally{hideLoader();}
};
window.v6MeritSave=async function(){
  const payload=v6MeritFormData();
  if(!payload.Peranan)return Swal.fire('Maklumat belum lengkap','Pilih jawatan daripada senarai.','warning');
  if(!v6MeritChoiceValid_(payload))return Swal.fire('Pilihan tidak sah','Pilih semula jawatankuasa dan jawatan daripada senarai rasmi bagi sesi tersebut.','warning');
  if(String(payload.Mata_Merit).trim()===''||!Number.isFinite(Number(payload.Mata_Merit)))return Swal.fire('Mata tidak sah','Masukkan nombor mata merit, contohnya 3 atau 4.5.','warning');
  showLoader('Menyimpan peraturan merit…');
  try{const r=await postToBackend({action:'manualV6MeritSave',data:payload});if(!r.success)throw Error(r.error||'Gagal');await v6MeritLoad();Swal.fire('Berjaya',r.message,'success');}
  catch(ex){Swal.fire('Gagal Simpan',String(ex.message||ex),'error');}finally{hideLoader();}
};
window.v6MeritToggle=async function(id){
  const r=V6_MERIT_RULES.find(z=>String(z.ID_Tetapan)===String(id));if(!r)return;
  const next=String(r.Status)==='Aktif'?'Tidak Aktif':'Aktif';
  const a=await Swal.fire({title:next==='Aktif'?'Aktifkan merit ini?':'Nyahaktifkan merit ini?',text:r.Peranan+' — '+r.Nama_Jawatankuasa+'. Pelantikan guru tidak berubah.',icon:'question',showCancelButton:true,confirmButtonText:next==='Aktif'?'Aktifkan':'Nyahaktifkan',cancelButtonText:'Batal'});
  if(!a.isConfirmed)return;
  showLoader('Mengemaskini status merit…');
  try{const payload={ID_Tetapan:r.ID_Tetapan,Sesi:r.Sesi,Nama_Jawatankuasa:r.Nama_Jawatankuasa,Peranan:r.Peranan,Kaedah_Padanan:r.Kaedah_Padanan,Mata_Merit:r.Mata_Merit,Status:next};
    const out=await postToBackend({action:'manualV6MeritSave',data:payload});if(!out.success)throw Error(out.error||'Tidak berjaya');await v6MeritLoad();Swal.fire('Berjaya','Status merit dikemas kini.','success');}
  catch(ex){Swal.fire('Gagal',String(ex.message||ex),'error');}finally{hideLoader();}
};
window.v6MeritDelete=async function(id){
  const r=V6_MERIT_RULES.find(z=>String(z.ID_Tetapan)===String(id));if(!r)return;
  const a=await Swal.fire({title:'Padam tetapan mata merit?',text:r.Peranan+' ('+r.Nama_Jawatankuasa+') akan dibuang daripada tetapan merit. Pelantikan guru dan jawatankuasa tidak dipadam. Rekod audit akan disimpan.',icon:'warning',showCancelButton:true,confirmButtonText:'Ya, Padam',cancelButtonText:'Batal',focusCancel:true});
  if(!a.isConfirmed)return;
  showLoader('Memadam tetapan merit…');
  try{const out=await postToBackend({action:'manualV6MeritDelete',data:{ID_Tetapan:id}});if(!out.success)throw Error(out.error||'Tidak berjaya');await v6MeritLoad();Swal.fire('Berjaya',out.message,'success');}
  catch(ex){Swal.fire('Gagal Padam',String(ex.message||ex),'error');}finally{hideLoader();}
};
window.v6MeritPreview=async function(){
 const year=manualV3Year(),date=document.getElementById('v6MeritDate')?.value||year+'-12-31';
 const out=document.getElementById('v6MeritReport');if(out)out.innerHTML='<p class="v6-note">Mengira beban pelantikan…</p>';
 try{
  const r=await postToBackend({action:'manualV6MeritPreview',data:{sesi:year,tarikh:date}});if(!r.success)throw Error(r.error||'Gagal mengira.');
  if(r.aliasSchema!==1)throw Error('Backend BB-0048 belum diterbitkan. Deploy versi baharu dan muat semula.');
  V6_MERIT_PREVIEW=r;v6MeritRenderReport();
 }catch(ex){if(out)out.textContent=String(ex.message||ex);}
};
function v6MeritRenderReport(){
 const out=document.getElementById('v6MeritReport'),r=V6_MERIT_PREVIEW;if(!out||!r)return;
 const ranking=r.ranking||[];
 const banners=[...(r.berasaskanCadangan?['Mata di bawah ialah CONTOH dan belum disimpan sebagai polisi sekolah.']:[]),...(r.belumAdaMata?.length?['Peranan belum ditetapkan mata: '+r.belumAdaMata.join(', ')]:[]),...(r.catatan||[])];
 out.innerHTML=`<div class="v6-metrics"><div><b>${v6Esc(r.jumlahGuru)}</b><span>Guru layak</span></div><div><b>${v6Esc(r.jumlahPelantikan)}</b><span>Pelantikan semasa</span></div><div><b>${ranking.filter(x=>x.jumlahPelantikan===0).length}</b><span>Belum ada pelantikan</span></div><div><b>${ranking.reduce((a,x)=>a+x.belumBermata,0)}</b><span>Peranan tanpa mata</span></div></div>
  ${banners.map(x=>`<p class="v6-alert">${v6Esc(x)}</p>`).join('')}
  <div class="overflow-x-auto"><table class="v6-table"><thead><tr><th>Bil</th><th>Nama Samaran</th><th>Bil. Pelantikan</th><th>Jumlah Mata</th><th>Butiran / Peranan</th></tr></thead><tbody>${ranking.map((g,i)=>`<tr><td>${i+1}</td><td><b>${v6Esc(manual7310ReportAlias_(g))}</b><br/><small>${v6Esc(g.Kategori_Staf)} · ${v6Esc(g.ID_Staf)}</small></td><td>${g.jumlahPelantikan}</td><td><b>${g.mataMerit}</b></td><td><details><summary>Lihat ${g.peranan.length} pelantikan</summary><div class="v6-detail">${g.peranan.map(x=>`${v6Esc(x.Peranan)} · ${v6Esc(x.Nama_Jawatankuasa)} · ${x.mata===null?'Belum diberi mata':x.mata+' mata'}${x.viaKumpulan?' · '+v6Esc(x.viaKumpulan):''}`).join('<hr/>')||'Tiada pelantikan'}</div></details></td></tr>`).join('')}</tbody></table></div>
 <p class="v6-note">Jumlah merit ialah petunjuk agihan tugas, bukan ukuran prestasi guru dan bukan arahan pelantikan automatik.</p>`;
}
function v6MeritDateDefault(){const y=manualV3Year();return (new Date().getFullYear().toString()===y?new Date().toLocaleDateString('sv-SE'):y+'-12-31');}
window.v6OpenMerit=function(){showView('viewMeritPelantikan');
  const input=document.getElementById('v6MeritDate');if(input)input.value=v6MeritDateDefault();v6MeritLoad();
};
// Cetakan V6: halaman fleksibel, kandungan panjang tidak dipotong,
// tiada nombor halaman palsu bagi halaman yang mengalir ke halaman seterusnya.
function v6HtmlBlocks(rec){
 return v6BookBlocks(rec).map(b=>{
  if(b.jenis==='pemisah')return '<hr class="rule"/>';
  if(b.jenis==='tajuk')return `<h3>${v6Esc(b.teks)}</h3>`;
  if(b.jenis==='senarai')return `<ul>${String(b.teks||'').split('\n').filter(x=>x.trim()).map(x=>`<li>${v6Esc(x.replace(/^[-•\d.)\s]+/,''))}</li>`).join('')}</ul>`;
  if(b.jenis==='gambar'){
   const src=v6SafeImage(V6_IMAGE_CACHE[b.assetId]||b.url);
   return src?`<figure><img src="${v6Esc(src)}" alt="Gambar Buku Manual"/><figcaption>${v6Esc(b.kapsyen||'')}</figcaption></figure>`:
    '<p class="warn">Gambar belum tersedia untuk cetakan.</p>';
  }
  return `<p class="para">${v6Esc(b.teks||'').replace(/\n/g,'<br/>')}</p>`;
 }).join('');
}
// BB-0054: satu ukuran untuk semua jadual wakil JK Induk dalam buku.
function v7316PrintIndukColumns_(labels,doc){
 let ctx=null;
 try{ctx=doc?.createElement('canvas')?.getContext('2d')||null;}catch(_){}
 const measure=(value,bold=false)=>{
   const label=String(value??'');
   if(ctx){
     ctx.font=(bold?'bold ':'')+'8.5pt Arial';
     const width=ctx.measureText(label).width;
     if(Number.isFinite(width))return width;
   }
   // Anggaran konservatif jika Canvas tidak tersedia.
   return Array.from(label).length*(bold?6.8:6.2);
 };
 // Ruang terkecil: lebar A4 210mm - padding pratinjau 2 x 16mm.
 // Tambah padding/border sel dan sedikit toleransi metrik fon.
 const available=(210-32)*96/25.4;
 let widest=measure('Jawatan / Label Paparan',true);
 for(const label of labels)widest=Math.max(widest,measure(label));
 // Lindungi ruang nama penyandang. Label panjang tetap boleh membalut.
 const left=Math.max(60,Math.min(72,Math.ceil((widest+22)/available*100)));
 return [left,100-left];
}
// BB-0055 — sort only within equivalent role and portfolio, without changing stored order.
function v8PrintRoleRows_(rows,nameOf){
 const groups=new Map(),norm=v=>String(v??'').trim().replace(/\s+/g,' ').toLowerCase();
 for(const row of rows){
   const key=JSON.stringify([norm(row.Peranan),norm(row.Skop_Tugas_Kelas)]);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
 }
 const cmp=new Intl.Collator('ms',{sensitivity:'base',numeric:true});
 return [...groups.values()].flatMap(group=>group.slice().sort((a,b)=>cmp.compare(nameOf(a.ID_Staf),nameOf(b.ID_Staf))||cmp.compare(a.ID_Staf,b.ID_Staf)));
}
window.v4PrintManualBook=async function(){
 if(mpPending()){Swal.fire('Draf belum disimpan','Simpan atau batalkan draf JK sebelum mencetak buku rasmi.','warning');return;}
 const year=manualV3Year();const w=window.open('','_blank');
 if(!w){Swal.fire('Popup disekat','Benarkan popup bagi laman ini untuk mencetak buku.','warning');return;}
 w.document.write('<!doctype html><html lang="ms"><meta charset="utf-8"><title>Menyediakan cetakan...</title><body style="font-family:Arial;padding:30px">Menyediakan Buku Manual Pengurusan…</body></html>');w.document.close();
 try{
  const records=(ALL_BUKU||[]).filter(r=>String(r.Tahun)===year&&r.Status==='Lengkap'&&r.Slug!=='tetapan_susunan_cetakan_v83').sort((a,b)=>Number(a.Susunan||99)-Number(b.Susunan||99));
  const assetIds=[...new Set(records.flatMap(rec=>v6BookBlocks(rec).filter(b=>b.assetId).map(b=>b.assetId)))];
  const [snapshot]=await Promise.all([v8Read('stats',year,v8Dates(year).stats,true),v6FetchImages(assetIds)]);
  if(!snapshot.value?.lengkap)throw Error(snapshot.error||'Statistik pelantikan belum lengkap; semak sebelum cetak buku.');
  const bookReport=snapshot.value;
  if(manualV3Year()!==year)throw Error('Sesi sekolah telah berubah. Sila cetak semula.');
  const rows=manualV3CurrentRoles(),staff=sortStafList(ALL_STAF.filter(s=>String(s.Status||'Aktif').toLowerCase()==='aktif'));
  if(rows.some(r=>/^GRP\d{3,}$/.test(String(r.ID_Staf))&&mpAjk(r.Peranan)&&(!bookReport.effectiveGroupMembers?.[String(r.ID_Peranan)]?.complete||bookReport.effectiveGroupMembers[String(r.ID_Peranan)].id!==String(r.ID_Staf))))throw Error('Keahlian AJK dalam data buku tidak sepadan. Klik Data untuk muat semula rekod rasmi.');
  const sections=[];const add=(title,chapter,content,klass='',orderKey='')=>sections.push({title,chapter,content,klass,orderKey});
  const text=(s)=>v6Esc(s);const table=(headers,data,columns=null)=>`<table${columns?' class="induk-wakil-table"':''}>${columns?`<colgroup>${columns.map(width=>`<col style="width:${width}%">`).join('')}</colgroup>`:''}<thead><tr>${headers.map(x=>'<th>'+text(x)+'</th>').join('')}</tr></thead><tbody>${data.map(row=>'<tr>'+row.map(x=>'<td>'+text(x)+'</td>').join('')+'</tr>').join('')}</tbody></table>`;
  const cover=records.find(r=>r.Slug==='muka_depan'),logo=records.find(r=>r.Slug==='lencana_sekolah');
  const logoImg=(logo?v6BookBlocks(logo):[]).find(b=>b.jenis==='gambar'&&v6SafeImage(V6_IMAGE_CACHE[b.assetId]||b.url));
  add('Muka Depan','Muka Depan',`<div class="cover">${logoImg?`<img class="logo" src="${text(v6SafeImage(V6_IMAGE_CACHE[logoImg.assetId]||logoImg.url))}" alt="Lencana rasmi sekolah"/>`:''}<div class="eyebrow">SEKOLAH KEBANGSAAN SEGAMBUT MAKMUR</div><h1>BUKU MANUAL<br/>PENGURUSAN SEKOLAH</h1><div class="year">SESI ${text(year)}</div>${cover?v6HtmlBlocks(cover):''}</div>`,'coverpage','cover');
  add('Isi Kandungan','Isi Kandungan','','tocpage','toc');
  records.filter(r=>r.Slug!=='muka_depan').forEach(r=>add(r.Tajuk,r.Tajuk,v6HtmlBlocks(r),'','book:'+r.Slug));
  add('Direktori Staf','Direktori Staf',table(['Bil.','Nama Staf','Kategori'],staff.map((s,i)=>[i+1,mpName(s.Nama_Penuh),mpTitle(s.Kategori_Staf)])),'','staf');
  const v6PrintName=id=>manualV3StaffName(id);
  const units=['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'];
  // Ukur label cetakan sebenar (termasuk label tersuai dan rujukan silang),
  // bukan panjang nama master JK atau kandungan jadual seksyen secara individu.
  const entriesByUnit=new Map(units.map(cat=>[cat,v66IndukEntries(cat).map(entry=>{
    const {label,holder}=v7313IndukEntry_(entry,rows,v6PrintName);
    return {...entry,printRow:[mpTitle(label)+(entry.cross?' [Rujukan: '+entry.j.Kategori_Pengurusan+']':''),holder||'Belum Diisi']};
  })]));
  const indukColumns=v7316PrintIndukColumns_([...entriesByUnit.values()].flat().map(e=>e.printRow[0]),w.document);
  units.forEach(cat=>{
    const jks=v4SortedJK(cat),entries=entriesByUnit.get(cat);
    const induk='JK Induk '+cat;
    // Hierarki automatik sama seperti paparan JK; jangan guna rekod auto lama.
    // Jawatan manual ditarik hanya daripada pelantikan rasmi sesi yang dipilih.
    const leadership=[
      ['Pengerusi',mpName(v5AdminByCategory('Guru Besar')?.Nama_Penuh||'Belum Diisi'),''],
      ...v5SupervisorNames(cat).map((name,i)=>['Naib Pengerusi '+(i+1),mpName(name),'']),
      ...v8PrintRoleRows_(rows.filter(r=>r.Nama_Jawatankuasa===induk&&!manual731AutoRole(r.Peranan)),v6PrintName)
        .sort((a,b)=>(String(a.Peranan).toLowerCase()==='setiausaha'?-1:0)-(String(b.Peranan).toLowerCase()==='setiausaha'?-1:0))
        .map(r=>[mpTitle(r.Peranan),mpOfficialGroupLabel(r,bookReport),r.Skop_Tugas_Kelas])
    ];
    // Nama dan susunan seksyen mengikut paparan induk sedia ada, termasuk rujukan silang.
    const names=[...new Set([...v66Sections(cat).map(s=>s.Nama_Seksyen),...entries.map(e=>e.section)])];
    const grouped=names.map(sec=>{
      const members=entries.filter(e=>e.section===sec);
      if(!members.length)return '';
      const ringkasan=members.map(entry=>entry.printRow);
      return `<div class="keep-block"><h3 class="induk-section-title">${text(mpTitle(sec))}</h3>${table(['Jawatan / Label Paparan','Nama Penyandang'],ringkasan,indukColumns)}</div>`;
    }).join('');
    add(induk,'Jawatankuasa & Pelantikan',
      `<div class="keep-block">${table(['Jawatan / Peranan','Nama Penyandang','Skop Tugas'],leadership)}</div>${grouped}`,'indukpage','jk:'+cat);
    jks.forEach(j=>{
      const assigned=v8PrintRoleRows_(rows.filter(x=>x.Nama_Jawatankuasa===j.Nama_Jawatankuasa),v6PrintName);
      const content=`<div class="meta">${text(mpName(cat))} · ${text(mpTitle(j.Seksyen||cat))}</div>`+
        (assigned.length?table(['Bil.','Jawatan / Peranan','Nama / Kumpulan','Skop Tugas'],assigned.map((r,i)=>[i+1,mpTitle(r.Peranan),mpOfficialGroupLabel(r,bookReport),r.Skop_Tugas_Kelas])):'<p class="hint">Belum ada pelantikan bagi sesi ini.</p>');
      add(mpTitle(j.Nama_Jawatankuasa),'Jawatankuasa & Pelantikan',content,'jk-block','jk:'+cat);
    });
  });
  const kelas=ALL_LOKASI.filter(l=>String(l.Kategori||'').toLowerCase()==='kelas'&&String(l.Status||'Aktif').toLowerCase()==='aktif');
  add('Pengurusan Kelas','Pengurusan Kelas',table(['Kelas','Guru Kelas','Guru Pembantu'],kelas.map(x=>{const z=statePengurusanKelas[x.Nama_Lokasi]||{};return [x.Nama_Lokasi,z.gk?manualV3StaffName(z.gk):'BELUM DIISI',z.gpk?manualV3StaffName(z.gpk):'—'];})),'','kelas');
  add('Penyelaras Aliran','Pengurusan Kelas',table(['Aliran','Penyelaras Aliran'],bb102StreamPrintRows(kelas)),'','kelas');
  const events=ALL_TAKWIM.filter(x=>String(x.Status||'Aktif').toLowerCase()==='aktif'&&String(x.Tarikh_Mula||'').slice(0,4)===year).sort((a,b)=>String(a.Tarikh_Mula).localeCompare(String(b.Tarikh_Mula)));
  add('Takwim Persekolahan','Takwim Persekolahan',table(['Tarikh','Jenis','Aktiviti','Unit'],events.map(x=>[x.Tarikh_Mula,x.Jenis,x.Tajuk,x.Unit])),'','takwim');
  const order=v83BookOrder(year),rank=new Map(['cover','toc',...order].map((k,i)=>[k,i]));
  sections.sort((a,b)=>(rank.get(a.orderKey)??9999)-(rank.get(b.orderKey)??9999));
  const labels=new Map(v83OrderItems(year)),seen=new Set(),chapters=[];
  for(const p of sections){if(!['cover','toc'].includes(p.orderKey)&&!seen.has(p.orderKey)){seen.add(p.orderKey);chapters.push(labels.get(p.orderKey)||p.chapter);}}
  sections.find(p=>p.orderKey==='toc').content=`<div class="toc">${chapters.map((c,i)=>`<div><b>${i+1}.</b> ${text(c)}</div>`).join('')}</div><p class="hint">Isi kandungan mengikut susunan cetakan yang disimpan.</p>`;
  const html=`<!doctype html><html lang="ms"><head><meta charset="utf-8"><title>Buku Manual Pengurusan ${text(year)}</title><style>
   *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#1f2937;margin:0;background:#e5e7eb;font-size:10pt}
   .tools{background:#212a36;color:#fff;padding:12px 24px;position:sticky;top:0;z-index:50;display:flex;align-items:center;justify-content:space-between;gap:10px}
   button{border:0;border-radius:9px;padding:10px 17px;background:#be123c;color:white;font-weight:700;cursor:pointer}
   .section{background:white;width:210mm;padding:12mm 16mm;margin:10px auto;box-shadow:0 4px 24px #0002}
   .coverpage{min-height:230mm;padding:18mm 16mm}.section-head{border-bottom:2px solid #334155;padding-bottom:6mm;margin-bottom:7mm}
   .section-head .school{font-size:8pt;color:#64748b;letter-spacing:.08em}.section-head h2{font-size:16pt;margin:6px 0 0;color:#24384b}
   .induk-section-title{background:#e8edf2;color:#24384b;border-left:3px solid #334155;padding:6px 8px;margin:8px 0 0;font-size:10pt}.meta{font-size:9pt;color:#64748b;margin-bottom:10px}.para{line-height:1.6;white-space:normal;margin:0 0 11px}h3{font-size:12pt;color:#1d3555;margin:18px 0 8px}
   figure{margin:16px auto 20px;text-align:center;break-inside:avoid;page-break-inside:avoid}figure img{max-width:100%;max-height:220mm;width:auto;height:auto;object-fit:contain}figcaption{font-size:9pt;color:#64748b;margin-top:5px}
   table{width:100%;border-collapse:collapse;font-size:8.5pt;line-height:1.4;margin:10px 0 16px}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}th,td{border:1px solid #d6dbe1;padding:6px;vertical-align:top;overflow-wrap:anywhere}th{background:#e8edf2;color:#24384b;text-align:left}p,li{overflow-wrap:anywhere}ul{padding-left:20px}li{margin:4px 0}
   .induk-wakil-table{table-layout:fixed;width:100%}.induk-wakil-table th,.induk-wakil-table td{white-space:normal;overflow-wrap:anywhere;word-wrap:break-word}
   .cover{text-align:center;padding-top:23mm}.cover .logo{max-height:42mm;max-width:42mm;object-fit:contain}.cover h1{font-size:27pt;line-height:1.25;margin:22mm 0 14mm;color:#24384b}.cover .year{padding:12px;background:#24384b;color:white;font-size:15pt;border-radius:10px;max-width:110mm;margin:0 auto 15mm}.cover .eyebrow{font-size:13pt;font-weight:bold;margin-top:8mm}
   .toc div{border-bottom:1px dotted #94a3b8;padding:8px 0}.toc b{display:inline-block;width:26px}.hint,.warn{font-size:9pt;color:#64748b}.warn{color:#9a3412}.rule{border:0;border-top:1px solid #cbd5e1;margin:16px 0}
   @page{size:A4 portrait;margin:15mm 14mm}
   @media print{
    html,body{background:white;margin:0}.tools{display:none!important}
    .section{width:auto;min-height:0;padding:0;margin:0 0 5mm;box-shadow:none;break-before:auto;page-break-before:auto}
    .section:last-child{margin-bottom:0}
    .coverpage{break-after:page;page-break-after:always;break-inside:avoid;page-break-inside:avoid}
    .section.jk-block,.keep-block{break-inside:avoid;page-break-inside:avoid}
    .section-head{margin-top:0;padding-bottom:2.5mm;margin-bottom:3mm;break-after:avoid;page-break-after:avoid}
    .induk-section-title,h3,.meta{break-after:avoid;page-break-after:avoid}
    .meta{margin-bottom:4px}
    table{margin:5px 0 8px}thead{display:table-header-group;break-after:avoid;page-break-after:avoid}
    tr,figure{break-inside:avoid;page-break-inside:avoid}
    p,li{orphans:2;widows:2}
    a{color:inherit;text-decoration:none}
   }
   </style></head><body><div class="tools"><div><b>Pratonton Buku Manual ${text(year)}</b> <small>· Susunan padat · Blok JK dikekalkan jika muat satu halaman</small></div><button onclick="window.print()">Cetak / Simpan PDF</button></div>${sections.map(p=>`<section class="section ${p.klass}"><div class="section-head"><div class="school">SK SEGAMBUT MAKMUR · BUKU MANUAL ${text(year)}</div>${p.klass==='coverpage'?'':`<h2>${text(p.title)}</h2>`}</div>${p.content}</section>`).join('')}</body></html>`;
  w.document.open();w.document.write(html);w.document.close();
 }catch(ex){w.document.open();w.document.write('<!doctype html><html lang="ms"><meta charset="utf-8"><body style="font-family:Arial;padding:30px"><h2>Cetakan gagal disediakan</h2><p>'+v6Esc(ex.message||ex)+'</p></body></html>');w.document.close();Swal.fire('Ralat Cetakan',String(ex.message||ex),'error');}
};

/* V6.8 — Borang Pengurusan Sekolah kosong: enam tab, tanpa mengambil penyandang sedia ada.
   Kelas, bilik, nama guru, kumpulan dan subjek ialah data rujukan; ruang agihan dibiarkan kosong.
   Tiada simpanan, tiada pelantikan baharu, tiada panggilan backend. */
function v68SchoolBlankDocs_(){
  const active=x=>String(x.Status||'Aktif').trim().toLowerCase()==='aktif';
  const lokasi=Array.isArray(ALL_LOKASI)?ALL_LOKASI.filter(active):[];
  const classes=lokasi.filter(x=>String(x.Kategori||'').trim().toLowerCase()==='kelas')
    .map(x=>String(x.Nama_Lokasi||'').trim()).filter(Boolean).sort((a,b)=>a.localeCompare(b,'ms',{numeric:true}));
  const rooms=lokasi.filter(x=>String(x.Kategori||'').trim().toLowerCase()==='bilik khas')
    .map(x=>String(x.Nama_Lokasi||'').trim()).filter(Boolean).sort((a,b)=>a.localeCompare(b,'ms',{numeric:true}));
  const streams=[...new Set(classes.map(getStreamKey))].sort((a,b)=>a.localeCompare(b,'ms',{numeric:true}));
  const teachers=getGuruTanpaPraktikalAKP().filter(active);
  const groups=v4ActiveGroups();
  const subjects=new Map();
  (Array.isArray(ALL_SUBJEK)?ALL_SUBJEK:[]).filter(active).forEach(sub=>{
    const name=String(sub.Subjek_Induk||sub['Nama_Subjek / Komponen']||'').trim();
    if(!name)return;
    const code=String(sub.Kod_Subjek||'').trim();
    if(!subjects.has(name))subjects.set(name,{name,years:new Set(),code});
    const entry=subjects.get(name);
    v4EligibleYears(sub.Kategori_Tahap||'').forEach(y=>entry.years.add(y));
    if(entry.code.includes('-')&&!code.includes('-'))entry.code=code;
  });
  const fallback=(count,cols)=>Array.from({length:count},()=>Array(cols).fill(''));
  const entries=[];
  entries.push({tab:'01 / 06',name:'Guru Kelas & Aliran',sub:'A. Agihan Guru Kelas dan Guru Pembantu',
    heads:['Bil.','Kelas','Guru Kelas','Guru Pembantu'],
    rows:classes.length?classes.map((k,i)=>[i+1,k,'','']):fallback(12,4),perPage:23});
  entries.push({tab:'01 / 06',name:'Guru Kelas & Aliran',sub:'B. Penyelaras Aliran',
    heads:['Bil.','Aliran','Penyelaras Aliran','Catatan'],
    rows:streams.length?streams.map((k,i)=>[i+1,'Aliran '+k,'','']):fallback(8,4),perPage:23});
  entries.push({tab:'02 / 06',name:'Penyelaras Bilik Khas',sub:'Agihan guru penyelaras bagi setiap bilik khas',
    heads:['Bil.','Bilik Khas','Guru Penyelaras','Catatan'],
    rows:rooms.length?rooms.map((k,i)=>[i+1,k,'','']):fallback(12,4),perPage:23});
  // V6.9 — setiap kumpulan bertugas mempunyai borang/jadual SENDIRI.
  // 12 ruang nama guru bagi setiap kumpulan (contohnya 4 kumpulan = 48 ruang).
  // Hanya membaca tetapan kumpulan, tidak menyalin pelantikan sedia ada.
  const sortedGroups=groups.slice().sort((a,b)=>
    (Number(a.Nombor_Kumpulan)||0)-(Number(b.Nombor_Kumpulan)||0));
  sortedGroups.forEach(g=>{
    const number=String(g.Nombor_Kumpulan||'').trim();
    const groupName=String(g.Nama_Kumpulan||('Kumpulan '+number)).trim();
    entries.push({
      tab:'03 / 06',
      name:'Kumpulan Bertugas Mingguan — '+groupName,
      sub:'12 ruang pengisian khusus untuk '+groupName+' · Semua nama guru dikosongkan',
      heads:['Bil.','Jawatan / Ahli','Nama Guru','Catatan'],
      rows:Array.from({length:12},(_,i)=>[i+1,'Ahli '+(i+1),'','']),
      perPage:12,
      groupDuty:true
    });
  });
  if(!sortedGroups.length){
    entries.push({tab:'03 / 06',name:'Kumpulan Bertugas Mingguan',
      sub:'Belum ada kumpulan aktif didaftarkan. Sila sediakan kumpulan dalam Pengurusan Sekolah.',
      heads:['Bil.','Jawatan / Ahli','Nama Guru','Catatan'],
      rows:Array.from({length:12},(_,i)=>[i+1,'Ahli '+(i+1),'','']),
      perPage:12,groupDuty:true});
  }
  entries.push({tab:'04 / 06',name:'Penghantaran e-RPH',sub:'Nama guru daripada Master_Staf; ruang pegawai penyemak kosong',
    heads:['Bil.','Nama Guru','Pegawai Penyemak e-RPH'],
    rows:teachers.length?teachers.map((g,i)=>[i+1,String(g.Nama_Penuh||''),'']):fallback(12,3),perPage:23});
  entries.push({tab:'05 / 06',name:'Pencerapan PdP',sub:'Nama guru daripada Master_Staf; kedua-dua ruang pencerap kosong',
    heads:['Bil.','Nama Guru','Pencerap 1','Pencerap 2'],
    rows:teachers.length?teachers.map((g,i)=>[i+1,String(g.Nama_Penuh||''),'','']):fallback(12,4),perPage:23});
  const bookRows=[];
  [...subjects.values()].sort((a,b)=>a.name.localeCompare(b.name,'ms')).forEach(sub=>{
    [...sub.years].sort((a,b)=>a-b).forEach(y=>bookRows.push([bookRows.length+1,sub.name+(sub.code?' ('+sub.code+')':''),'Tahun '+y,'']));
  });
  entries.push({tab:'06 / 06',name:'Semakan Hasil Kerja Murid',sub:'Setiap baris ialah kombinasi mata pelajaran dan tahun yang layak',
    heads:['Bil.','Mata Pelajaran','Tahun','Pegawai Penyemak'],
    rows:bookRows.length?bookRows:fallback(12,4),perPage:23});
  return entries;
}
function v68BlankPrintCount_(){
  const el=document.getElementById('v65BlankCount');if(!el)return;
  const mode=document.getElementById('v65BlankCategory')?.value||'';
  const wantSchool=mode==='__SCHOOL__'||!!document.getElementById('v68IncludeSchool')?.checked;
  const unit=mode==='__SCHOOL__'?'':mode;
  const jks=mode==='__SCHOOL__'?0:(unit?v4SortedJK(unit).length:ALL_JAWATANKUASA.length);
  el.textContent=(mode==='__SCHOOL__'?'Pengurusan Sekolah sahaja':jks+' JK kecil + '+(unit?1:4)+' JK Induk')+(wantSchool?' · 6 tab Pengurusan Sekolah':'');
}

/* V6.5: Borang pelantikan kosong — cetakan berasingan daripada Buku Manual rasmi. */
window.v65OpenBlankPrint=function(){
 const main=document.getElementById('v65BlankCategory');
 if(main)main.innerHTML='<option value="">Semua JK Induk + Pengurusan Sekolah</option>'+['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'].map(x=>`<option value="${manualV3Escape(x)}">${manualV3Escape(x)}</option>`).join('')+'<option value="__SCHOOL__">Pengurusan Sekolah sahaja (6 tab)</option>';
 const ck=document.getElementById('v68IncludeSchool');if(ck)ck.checked=true;
 showView('viewV65Blank');v68BlankPrintCount_();
};
window.v65PrintBlankJk=function(){
  const selectedUnit=document.getElementById('v65BlankCategory')?.value||'';
  const year=manualV3Year();
  const includeSchool=selectedUnit==='__SCHOOL__'||!!document.getElementById('v68IncludeSchool')?.checked;
  const units=selectedUnit==='__SCHOOL__'?[]:(selectedUnit?[selectedUnit]:['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum']);
  const esc=manualV3Escape;
  const administrator=(category)=>{
    const staff=ALL_STAF.find(x=>String(x.Kategori_Staf||'').trim()===category&&v5Active(x));
    return staff?String(staff.Nama_Penuh||'').trim():'';
  };
  // Baca pangkalan staf, BUKAN nama pentadbir hardcoded dalam frontend.
  const supervisors={
    'Pentadbiran':['GPK Pentadbiran','GPK Hal Ehwal Murid','GPK Ko Kurikulum'],
    'Kurikulum':['GPK Pentadbiran','GPK Hal Ehwal Murid','GPK Ko Kurikulum'],
    'Hal Ehwal Murid':['GPK Hal Ehwal Murid','GPK Pentadbiran','GPK Ko Kurikulum'],
    'Kokurikulum':['GPK Ko Kurikulum','GPK Pentadbiran','GPK Hal Ehwal Murid']
  };
  const cards=[];
  units.forEach(unit=>{
    const section=[];
    section.push({type:'induk',unit,year,name:'JK Induk '+unit});
    v4SortedJK(unit)
      .filter(j=>String(j.ID_Tugasan||'').trim()&&String(j.Nama_Jawatankuasa||'').trim()&&!/^JK Induk\s+/i.test(String(j.Nama_Jawatankuasa||'')))
      .forEach(j=>section.push({type:'sub',unit,year,j,name:j.Nama_Jawatankuasa}));
    // Setiap JK Induk memulakan kumpulan halaman, bukan diselit hujung induk terdahulu.
    for(let i=0;i<section.length;i+=2)cards.push(section.slice(i,i+2));
  });
  if(!cards.length&&!includeSchool){Swal.fire('Tiada jawatankuasa','Sila semak senarai jawatankuasa.','info');return;}
  const w=window.open('','_blank');
  if(!w){Swal.fire('Popup disekat','Benarkan popup untuk mencetak borang.','warning');return;}
  const makeCard=(item)=>{
    let rows=[];
    if(item.type==='induk'){
      const order=supervisors[item.unit]||supervisors.Pentadbiran;
      rows=[{label:'Pengerusi (Guru Besar)',name:administrator('Guru Besar')},
        ...order.map((cat,i)=>({label:'Naib Pengerusi '+(i+1),name:administrator(cat)})),
        {label:'Setiausaha',name:''},
        {label:'Naib Setiausaha',name:''}];
      if(item.unit==='Kokurikulum'){
        rows.push({label:'Jawatan Tambahan 1',name:''},{label:'Jawatan Tambahan 2',name:''});
      }
      // Penuhkan ruang borang induk juga, tanpa mencipta pelantikan sebenar.
      for(let i=1;rows.length<10;i++)rows.push({label:'AJK '+i,name:''});
    }else{
      rows=Array.from({length:3},(_,i)=>({label:'Jawatan '+(i+1)+' (isi sendiri)',name:''}));
      for(let i=1;rows.length<10;i++)rows.push({label:'AJK '+i,name:''});
    }
    const title=item.type==='induk'?'BORANG JK INDUK — PENTADBIRAN AUTOMATIK':'BORANG CADANGAN PELANTIKAN — KOSONG';
    const info=item.type==='induk'?'JK Induk '+item.unit:String(item.j.Seksyen||'Belum dikelaskan')+' · '+String(item.j.ID_Tugasan||'');
    const body=rows.map((row,index)=>`<tr><td class="num">${index+1}</td><td class="role">${esc(row.label)}</td><td class="teacher">${row.name?`<strong>${esc(row.name)}</strong>`:'&nbsp;'}</td></tr>`).join('');
    return `<section class="jk"><div class="jkhead"><div class="over">${title} • SESI ${esc(year)}</div><div class="jkname">${esc(item.name)}</div><div class="meta">${esc(info)}</div></div><table><thead><tr><th class="num">Bil.</th><th class="role">Jawatan</th><th>Nama Guru / Staf</th></tr></thead><tbody>${body}</tbody></table><div class="signature">Disemak oleh: ____________________________ <span>Tarikh: ______________</span></div></section>`;
  };
  // Cetakan Pengurusan Sekolah: helaian penuh dengan tugasan kosong, berasingan daripada JK.
  const schoolPages=[];
  if(includeSchool){
    v68SchoolBlankDocs_().forEach(doc=>{
      for(let off=0;off<doc.rows.length;off+=doc.perPage){
        const part=doc.rows.slice(off,off+doc.perPage);
        schoolPages.push({doc,part,index:Math.floor(off/doc.perPage)+1,total:Math.ceil(doc.rows.length/doc.perPage)});
      }
    });
  }
  const totalPages=cards.length+schoolPages.length;
  const pages=[
    ...cards.map((group,index)=>`<main class="page"><header>SK SEGAMBUT MAKMUR <span>BORANG AGIHAN JK • BUKAN SURAT PELANTIKAN</span></header>${group.map(makeCard).join('')}<footer>Rujukan Master_Jawatankuasa &amp; Master_Staf • ${esc(year)} <span>Halaman ${index+1} / ${totalPages}</span></footer></main>`),
    ...schoolPages.map((p,index)=>{
      const {doc,part}=p;
      const head=`${doc.name}${p.total>1?' (sambungan '+p.index+'/'+p.total+')':''}`;
      const rows=part.map(r=>'<tr>'+r.map((cell,i)=>`<td class="${i===0?'school-num':''}">${esc(cell)}</td>`).join('')+'</tr>').join('');
      return `<main class="page school-page${doc.groupDuty?' school-group-duty':''}"><header>SK SEGAMBUT MAKMUR <span>BORANG PENGURUSAN SEKOLAH • BUKAN PELANTIKAN RASMI</span></header><div class="school-title"><div class="over">PENGURUSAN SEKOLAH · TAB ${esc(doc.tab)} · SESI ${esc(year)}</div><h2>${esc(head)}</h2><p>${esc(doc.sub)}</p><small>Data rujukan diambil daripada sistem. Semua ruang penugasan sengaja dikosongkan untuk diisi secara tulisan tangan.</small></div><table class="school-table"><thead><tr>${doc.heads.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><div class="school-sign">Disediakan oleh: _________________________ &nbsp;&nbsp; Disemak oleh: _________________________ &nbsp;&nbsp; Tarikh: __________</div><footer>Rujukan Data Induk SeMAKMUR • ${esc(year)} <span>Halaman ${cards.length+index+1} / ${totalPages}</span></footer></main>`;
    })
  ].join('');
  const pageHtml=`<!doctype html><html lang="ms"><head><meta charset="utf-8"><title>Borang Agihan JK ${esc(year)}</title><style>
  @page{size:A4 portrait;margin:12mm 14mm}
  *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#23303a;background:#edf1f3;margin:0}
  .toolbar{background:#243b35;color:#fff;padding:11px;text-align:center;position:sticky;top:0;z-index:5}
  .toolbar button{background:#a12e4d;border:0;color:white;border-radius:7px;padding:9px 17px;margin-left:12px;font-weight:700;cursor:pointer}
  .page{width:182mm;height:273mm;background:#fff;margin:12px auto;padding:0;display:flex;flex-direction:column;break-after:page;page-break-after:always;box-shadow:0 4px 12px #0001}
  .page header{font-size:8pt;border-bottom:2px solid #24453c;padding:5px 0;display:flex;justify-content:space-between;font-weight:bold}
  .page header span{font-size:7pt;color:#69717a;font-weight:normal}
  .jk{height:120mm;flex:0 0 120mm;border:1px solid #b7c9c3;border-radius:5px;margin-top:7mm;display:flex;flex-direction:column;break-inside:avoid;page-break-inside:avoid;overflow:hidden}
  .jkhead{background:#eef3ef;padding:7px 9px;min-height:17mm}
  .over{font-size:7pt;font-weight:bold;color:#405e50;letter-spacing:.25px}
  .jkname{font-size:11pt;line-height:1.1;font-weight:800;margin:3px 0}.meta{font-size:7pt;color:#566675}
  table{width:100%;border-collapse:collapse;font-size:8pt;table-layout:fixed}
  th,td{border:1px solid #cbd5d1;padding:3px 6px;vertical-align:middle}
  th{background:#f1f4f2;text-align:left;height:7mm}
  td{height:7.8mm}.num{width:10mm;text-align:center}.role{width:54mm}.teacher strong{font-size:7.7pt;line-height:1.1}
  .signature{margin-top:auto;padding:6px 8px;font-size:7.3pt;color:#4e595d;display:flex;justify-content:space-between}
  .page footer{margin-top:auto;padding:5px 0;border-top:1px solid #d6e1dc;font-size:7.3pt;color:#65746d;display:flex;justify-content:space-between}
  .school-page{padding:0}
  .school-title{padding:10mm 0 5mm;border-bottom:2px solid #24453c;margin-bottom:4mm}
  .school-title h2{font-size:15pt;margin:4mm 0 2mm;color:#243b35}
  .school-title p{font-size:10pt;font-weight:bold;margin:0 0 2mm}
  .school-title small{font-size:7.5pt;color:#64748b;display:block}
  .school-table{font-size:8pt;margin:0;width:100%;table-layout:auto}
  .school-table thead{display:table-header-group}
  .school-table th{height:9mm;background:#e8efeb}
  .school-table td{height:8.6mm;min-height:8.6mm;overflow-wrap:break-word}
  /* Ruang tulisan tangan lebih besar pada setiap helaian kumpulan bertugas. */
  .school-group-duty .school-table td{height:14mm;min-height:14mm}
  .school-table th:first-child,.school-num{width:9mm;text-align:center}
  .school-table tr{break-inside:avoid;page-break-inside:avoid}
  .school-sign{margin-top:auto;padding:5mm 0 3mm;font-size:8pt}
  @media print{html,body{background:white}.toolbar{display:none!important}.page{width:100%;height:273mm;margin:0;box-shadow:none}.page:last-child{break-after:auto}}
  </style></head><body><div class="toolbar">Borang Agihan JK ${esc(year)} • ${totalPages} halaman <button onclick="window.print()">Cetak / Simpan PDF</button></div>${pages}</body></html>`;
  w.document.open();w.document.write(pageHtml);w.document.close();
};


/* V6.7 — JK Induk: seragam semua jawatan melalui Tambah Jawatan.
   Jangan buat Setiausaha berasingan; jangan tambah pelantikan pentadbir automatik ke Peranan_Staf. */
const v67PreviousOpenInduk=window.openIndukOverview;
window.openIndukOverview=function(unit){
  v67PreviousOpenInduk(unit);
  const root=document.getElementById('containerIndukCustomOfficers');if(!root)return;
  root.replaceChildren();
  v5RowsForJk('JK Induk '+unit).filter(r=>!manual731AutoRole(r.Peranan)).forEach(r=>{
    tambahBarisPegawaiInduk(r.Peranan,String(r.ID_Staf||''));
    const row=root.lastElementChild;if(row){row._manual731Original=r;const select=row.querySelector('[data-induk-officer-select]');if(select&&r.ID_Staf&&select.value!==String(r.ID_Staf)){select.add(new Option(manualV3StaffName(r.ID_Staf)+' (rekod sedia ada)',String(r.ID_Staf)));select.value=String(r.ID_Staf);}}
  });
  window.v4SetIndukEditMode(false);
};
window.v4SetIndukEditMode=function(edit){
  ['containerIndukCustomOfficers','v4AddIndukOfficer','v4SaveIndukBtn','v5CancelIndukBtn'].forEach(id=>document.getElementById(id)?.classList.toggle('hidden',!edit));
  document.getElementById('v4EditIndukBtn')?.classList.toggle('hidden',edit);
  document.getElementById('v5IndukOfficersRead')?.classList.toggle('hidden',edit);
  document.getElementById('v4IndukReadOnly')?.classList.add('hidden');
  // Medan lama disembunyikan secara kekal (keserasian kod V6.6 sahaja).
  document.getElementById('selSetiausahaInduk')?.classList.add('hidden');
  document.getElementById('v5IndukSuRead')?.classList.add('hidden');
  if(!edit){
    const out=document.getElementById('v5IndukOfficersRead');
    const rows=v5RowsForJk('JK Induk '+activeCategoryInduk)
      .filter(r=>!manual731AutoRole(r.Peranan))
      .sort((a,b)=>(String(a.Peranan).toLowerCase()==='setiausaha'?-1:0)-(String(b.Peranan).toLowerCase()==='setiausaha'?-1:0));
    if(out)out.innerHTML=rows.length?rows.map(r=>v5PlainRole(r.Peranan,manualV3StaffName(r.ID_Staf))).join(''):
      '<p class="text-xs text-slate-400 italic">Belum ada pelantikan jawatan induk. Klik Edit Jawatan → Tambah Jawatan.</p>';
  }
};
window.simpanSetiausahaInduk=function(){return mpStageCurrent();};

/* ============================================================================
   TAKWIM V7.0 — dedicated calendar workspace, drafts isolated from official data.
   All other Manual Pengurusan features remain unchanged.
   ============================================================================ */
(()=>{
'use strict';
const $=id=>document.getElementById(id),E=manualV3Escape,
 SCHOOL_UNITS=['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'],U=[...SCHOOL_UNITS,'PIBG'],
 IMPORT_FIELDS=['ID_Acara','Tajuk','Jenis','Tarikh_Mula','Tarikh_Tamat','ID_Jawatankuasa','Unit','Lokasi','Maklumat','Status','Notifikasi_Hari','Masa_Mula','Masa_Tamat','Sesi_Acara','Komponen_Koko','Bil_Perjumpaan','ID_Jawatankuasa_Tambahan'],
 TYPES=[['PROGRAM','Program'],['MESYUARAT','Mesyuarat'],['BENGKEL','Bengkel'],['AKTIVITI','Aktiviti'],['LADAP','LADAP'],['CUTI','Cuti sekolah']],
 WT=[['PERSEKOLAHAN','Minggu persekolahan'],['KESEDIAAN','Minggu kesediaan'],['CUTI_PENGGAL','Cuti penggal'],['CUTI_PERAYAAN','Cuti perayaan'],['CUTI_UMUM','Cuti umum'],['CUTI_LAIN','Cuti lain']],
 MONTH=['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'],
 DAYS=['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'];
const y=()=>String(manualV3Year()),dateISO=d=>d.toISOString().slice(0,10),dt=x=>new Date(x+'T12:00:00Z'),add=(x,n)=>{const d=dt(x);d.setUTCDate(d.getUTCDate()+n);return dateISO(d);};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const nice=d=>String(d||'').replace(/^(\d{4})-(\d\d)-(\d\d)$/,'$3/$2/$1'),dateOK=d=>/^20\d{2}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(dt(d).getTime())&&dateISO(dt(d))===d;
const active=r=>String(r?.Status||'Aktif').trim().toLowerCase()==='aktif';
const overlap=(a,b)=>a.Tarikh_Mula<=b.Tarikh_Tamat&&b.Tarikh_Mula<=a.Tarikh_Tamat;
const S={ready:false,attempted:false,loading:false,saving:false,established:false,base:{event:[],week:[]},groups:[],draft:new Map(),tab:'penuh',month:null,year:'',audit:null,auditBusy:false,batch:'',notice:'',tone:'',filterUnit:'',query:'',kind:'',status:'all'};
const key=(kind,id)=>kind+'|'+id,idFor=(kind,r)=>String(r[kind==='week'?'ID_Minggu':'ID_Acara']||'');
const random=()=>{if(window.crypto?.randomUUID)return window.crypto.randomUUID();if(window.crypto?.getRandomValues)return Array.from(window.crypto.getRandomValues(new Uint8Array(16))).map(n=>n.toString(16).padStart(2,'0')).join('');throw Error('Pelayar tidak menyokong penjanaan ID selamat.');};
const newID=kind=>(kind==='week'?'MGG':'EVT')+random().replace(/-/g,'').toUpperCase();
const newBatch=()=> 'CAL-'+random();
function units(value){
 const p=String(value||'').split(/[|,;\n]+/).map(s=>s.trim().toLowerCase().replace(/\s+/g,' ')).filter(Boolean);
 if(!p.length||p.some(v=>['semua','semua unit','semua induk','semua unit terlibat'].includes(v)))return SCHOOL_UNITS.slice();
 const aliases={'pentadbiran':'Pentadbiran','admin':'Pentadbiran','kurikulum':'Kurikulum','kuri':'Kurikulum','hal ehwal murid':'Hal Ehwal Murid','hem':'Hal Ehwal Murid','kokurikulum':'Kokurikulum','ko kurikulum':'Kokurikulum','ko':'Kokurikulum','koku':'Kokurikulum','pibg':'PIBG'};
 return U.filter(u=>p.some(v=>aliases[v]===u));
}
// Fix legacy reader too (e.g. print and summary used elsewhere).
window.v5EventUnits=e=>units(e.Unit);
function storageKey(){const uid=fiManualAuthContext?.uid;return uid?'semakmur-takwim-v7:'+uid:'';}
function persist(){
 const k=storageKey();if(!k)return;
 try{if(S.draft.size)sessionStorage.setItem(k,JSON.stringify({draft:[...S.draft.entries()],batch:S.batch}));else sessionStorage.removeItem(k);}
 catch(_){if(S.draft.size){S.notice='Draf kekal dalam tab ini; pelayar tidak dapat memulihkannya selepas tab ditutup.';S.tone='warn';}}
}
function restore(){
 if(S.established)return;S.established=true;const k=storageKey();if(!k)return;
 try{const data=JSON.parse(sessionStorage.getItem(k)||'null');if(data?.draft?.length){S.draft=new Map(data.draft.filter(x=>Array.isArray(x)&&['event','week'].includes(x[1]?.kind)&&x[1]?.next));S.batch=data.batch||newBatch();S.notice='Draf belum disimpan daripada sesi tab ini telah dipulihkan.';S.tone='warn';}}catch(_){}
}
function notice(t,tone='info'){S.notice=t;S.tone=tone;bar();}
function bar(){
 if(!$('mk7-status'))return;
 $('mk7-status').textContent=S.saving?'Menyimpan perubahan di belakang…':!S.ready?'Menunggu data rasmi':S.draft.size?S.draft.size+' perubahan belum disimpan':'Semua perubahan disahkan';
 $('mk7-status').className='mk7-pill '+(S.saving||S.draft.size?'mk7-warn':'mk7-success');
 $('mk7-save').disabled=!S.ready||!S.draft.size||S.saving||S.loading;
 $('mk7-discard').disabled=!S.draft.size||S.saving;
 $('mk7-refresh').disabled=S.loading||S.saving;
 $('mk7-add').disabled=!S.ready||S.saving;
 $('mk7-addweek').disabled=!S.ready||S.saving||S.draft.size>250;
 $('mk7-import').disabled=!S.ready||S.saving||S.loading; $('mk7-export').disabled=!S.ready||S.saving||S.loading;
 const n=$('mk7-notice');n.hidden=!S.notice;n.textContent=S.notice;n.className='mk7-notice '+(S.tone==='error'?'mk7-error':S.tone==='warn'?'mk7-warn':'');
}
function staged(kind){
 const m=new Map(S.base[kind].map(r=>[idFor(kind,r),r]));
 for(const c of S.draft.values())if(c.kind===kind){const id=idFor(kind,c.next);if(c.remove)m.delete(id);else m.set(id,c.next);}
 return [...m.values()];
}
function isDraft(kind,r){return S.draft.has(key(kind,idFor(kind,r)));}
function eventRows(){return staged('event');}
function weekRows(){return staged('week');}
function same(a,b){if(!a||!b)return a===b;const ks=new Set([...Object.keys(a),...Object.keys(b)]);ks.delete('Minggu');ks.delete('Kumpulan_Bertugas'); // event derived field only; compare week separately below
 return [...ks].every(k=>String(a[k]??'')===String(b[k]??''));}
function equal(kind,a,b){return same(a,b)&&(kind!=='week'||String(a?.Kumpulan_Bertugas||'')===String(b?.Kumpulan_Bertugas||''));}
function stage(kind,next){
 if(kind==='event')next={...next,Tajuk:String(next.Tajuk||'').toUpperCase()};
 if(S.saving||!S.ready)throw Error('Ruang kerja belum sedia.');
 const id=idFor(kind,next),k=key(kind,id),old=S.draft.get(k),before=old?old.before:S.base[kind].find(r=>idFor(kind,r)===id)||null;
 if(equal(kind,before,next))S.draft.delete(k);else S.draft.set(k,{kind,before,next});
 if(!draftLimit(S.draft)){if(old)S.draft.set(k,old);else S.draft.delete(k);throw Error('Had 250 perubahan biasa atau 600 acara baharu.');}
 S.batch=newBatch();persist();
}
function calSession(r){return String(r.Sesi_Acara||r.Tarikh_Mula.slice(0,4));}
function canDeleteEvent(r){
 const before=S.base.event.find(e=>e.ID_Acara===r.ID_Acara);
 if(!before)return isDraft('event',r);
 return before.Jenis!=='CUTI'&&dateOK(before.Tarikh_Mula)&&dateOK(before.Tarikh_Tamat)&&before.Tarikh_Mula>today()&&calSession(before)+'-01-01'>today();
}
function calStageDelete(r,map=S.draft){
 if(S.saving||!S.ready||!canDeleteEvent(r))throw Error('Aktiviti dilindungi atau sesi telah bermula.');
 const k=key('event',r.ID_Acara),before=S.base.event.find(e=>e.ID_Acara===r.ID_Acara);
 if(!before)map.delete(k);else map.set(k,{kind:'event',before,next:before,remove:true});
}
async function deleteEvent(id){
 const r=eventRows().find(e=>e.ID_Acara===id);if(!r||!canDeleteEvent(r)||S.saving)return;
 const a=await Swal.fire({title:'Padam aktiviti?',text:String(r.Tajuk||'').toUpperCase()+' · Rekod tersimpan hanya dipadam selepas Simpan Perubahan dan semakan rujukan rasmi.',icon:'warning',showCancelButton:true,confirmButtonText:'Padam',cancelButtonText:'Batal',customClass:{popup:'mk7-dialog'}});
 if(!a.isConfirmed||S.saving)return;
 try{const d=new Map(S.draft);calStageDelete(r,d);if(!draftLimit(d))throw Error('Had 250 perubahan bagi rekod tersimpan.');S.draft=d;S.batch=newBatch();persist();notice('Aktiviti dibuang daripada draf. Pemadaman rekod tersimpan menunggu Simpan Perubahan.','warn');render();}catch(e){notice(e.message,'error');}
}
async function cleanInactive(){
 if(S.saving||!S.ready)return;
 const year=y(),all=eventRows().filter(r=>eventRelevant(r)&&!active(r)),eligible=all.filter(canDeleteEvent),protectedCount=all.length-eligible.length;
 if(!eligible.length)return Swal.fire('Tiada aktiviti layak',protectedCount+' rekod dilindungi.','info');
 const a=await Swal.fire({title:'Bersihkan '+eligible.length+' aktiviti tidak aktif?',text:'Sesi '+year+' · '+protectedCount+' rekod dilindungi. Rekod tersimpan akan dipadam hanya selepas Simpan Perubahan dan semakan rujukan. Maksimum 250 perubahan dalam satu simpanan.',icon:'warning',showCancelButton:true,confirmButtonText:'Sediakan draf padam',cancelButtonText:'Batal'});
 if(!a.isConfirmed||S.saving||y()!==year)return;
 try{const d=new Map(S.draft);for(const r of eligible)calStageDelete(r,d);if(!draftLimit(d))throw Error('Had 250 perubahan. Simpan draf terdahulu atau pilih aktiviti secara berperingkat.');S.draft=d;S.batch=newBatch();persist();notice(eligible.length+' aktiviti tidak aktif dibuang/disediakan untuk padam. '+protectedCount+' rekod dilindungi.','warn');render();}catch(e){notice(e.message,'error');}
}
async function normalizeTitles(){
 if(S.saving||!S.ready||S.draft.size)return notice('Simpan atau buang semua draf sebelum seragam tajuk.','warn');
 const year=y();if(year+'-01-01'<=today())return notice('Seragam pukal hanya sebelum sesi bermula. Paparan tetap huruf besar.','warn');
 const n=S.base.event.filter(e=>calSession(e)===year&&e.Tarikh_Mula>today()&&String(e.Tajuk)!==String(e.Tajuk).toUpperCase()).length;
 if(!n)return notice('Tiada tajuk persediaan perlu diseragamkan.');
 const a=await Swal.fire({title:'Seragamkan '+n+' tajuk?',text:'Hanya tajuk aktiviti persediaan sesi '+year+' akan dikemas kini kepada HURUF BESAR. Tarikh, ID, status dan rekod lampau kekal.',icon:'question',showCancelButton:true,confirmButtonText:'Seragamkan',cancelButtonText:'Batal'});
 if(!a.isConfirmed||S.saving||S.draft.size||year!==y())return;
 S.saving=true;render();try{const r=await postToBackend({action:'manualCalendar7Batch',data:{normalizeTitles:true,target_year:year,confirmed:true}});if(!r?.success)throw Error(r?.error||'Seragam tajuk gagal.');apply(r);notice(r.saved+' tajuk diseragamkan.','success');}catch(e){notice(e.message,'error');}finally{S.saving=false;render();}
}
function draftLimit(d){return d.size<=250||d.size<=600&&[...d.values()].every(c=>c.kind==='event'&&!c.before&&!c.remove);}
function calJK(){return (MANUAL73_LOADED_YEAR===y()?ALL_JAWATANKUASA:[]).filter(j=>active(j)&&j.ID_Tugasan&&j.Nama_Jawatankuasa);}
function calJKNorm(v){return String(v||'').toLowerCase().replace(/^mesy(?:uarat|\.)\s*/,'').replace(/^(?:jk\b|ajk\b|jawatankuasa\b|j\s*\/\s*kuasa\b)\s*/,'').replace(/\s+(?:bil\.?\s*)?\d+(?:\/\d{4})?\s*$/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
function calMatch(r,jks){if(r.Jenis!=='MESYUARAT')return '';const q=calJKNorm(r.Tajuk);if(!q)return '';const hits=jks.filter(j=>calJKNorm(j.Nama_Jawatankuasa)===q);return hits.length===1?String(hits[0].ID_Tugasan):'';}
function importKey(r){return [String(r.Tajuk||'').trim().toLowerCase().replace(/\s+/g,' '),r.Jenis,r.Tarikh_Mula,r.Tarikh_Tamat,r.Masa_Mula||'',r.Masa_Tamat||'',units(r.Unit).join('|')].join('\u001f');}
function readImport(doc,year,base,jks){
 if(!doc||doc.schema!=='SEMAKMUR_TAKWIM_JSON_V1'||String(doc.sesi)!==year||!Array.isArray(doc.aktiviti)||doc.aktiviti.length<1||doc.aktiviti.length>600)throw Error('JSON / sesi tidak sah (1–600 acara; pilih sesi yang sepadan).');
 const ids=new Set(),official=new Set(base.map(e=>e.ID_Acara)),keys=new Set(base.map(importKey)),slots=new Set(base.filter(e=>active(e)&&e.Komponen_Koko).map(e=>[e.Sesi_Acara||e.Tarikh_Mula.slice(0,4),e.Komponen_Koko,e.Bil_Perjumpaan].join('|'))),known=new Set(jks.map(j=>String(j.ID_Tugasan))),out=[];let skipped=0,matched=0,unresolved=0;
 for(const row of doc.aktiviti){
  if(!row||typeof row!=='object'||Array.isArray(row)||IMPORT_FIELDS.some(k=>row[k]!=null&&typeof row[k]!=='string'&&!(k==='Bil_Perjumpaan'&&Number.isInteger(row[k]))))throw Error('Struktur rekod JSON tidak sah.');
  const r=Object.fromEntries(IMPORT_FIELDS.map(k=>[k,String(row[k]??'').trim()]));r.Tajuk=r.Tajuk.toUpperCase();r.Sesi_Acara=r.Sesi_Acara||year;r.Status=r.Status||'Aktif';r.Notifikasi_Hari=r.Notifikasi_Hari||'7';
  if(!r.ID_Acara||r.ID_Acara.length>100||ids.has(r.ID_Acara))throw Error('ID JSON tidak sah / berganda.');ids.add(r.ID_Acara);if(official.has(r.ID_Acara)){skipped++;continue;}if(!/^EVT[A-Fa-f0-9]{10,40}$/.test(r.ID_Acara))throw Error('ID acara baharu tidak sah: '+r.ID_Acara);
  if(!r.Tajuk||r.Tajuk.length>240||!['PROGRAM','MESYUARAT','BENGKEL','AKTIVITI','LADAP','CUTI','SEKOLAH'].includes(r.Jenis)||!dateOK(r.Tarikh_Mula)||!dateOK(r.Tarikh_Tamat)||r.Tarikh_Tamat<r.Tarikh_Mula||r.Sesi_Acara!==year||!(r.Tarikh_Mula.startsWith(year+'-')||r.Tarikh_Mula.startsWith(String(Number(year)-1)+'-12'))||r.Tarikh_Tamat>year+'-12-31'||!['Aktif','Tidak Aktif'].includes(r.Status)||!r.Unit||!units(r.Unit).length||r.Unit.split('|').some(u=>!U.includes(u.trim()))||!/^\d{1,2}$/.test(r.Notifikasi_Hari)||Number(r.Notifikasi_Hari)>90||r.Lokasi.length>240||r.Maklumat.length>5000||r.ID_Jawatankuasa.length>120||r.ID_Jawatankuasa_Tambahan.length>1200||['Tajuk','Lokasi','Maklumat','ID_Jawatankuasa','ID_Jawatankuasa_Tambahan'].some(k=>/^=/.test(r[k])))throw Error('Rekod tidak sah: '+r.Tajuk);
  if((r.Masa_Mula||r.Masa_Tamat)&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.Masa_Mula)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.Masa_Tamat)||r.Masa_Mula>=r.Masa_Tamat))throw Error('Masa tidak sah: '+r.Tajuk);
  if(r.Jenis==='CUTI'&&(!SCHOOL_UNITS.every(u=>units(r.Unit).includes(u))||r.Masa_Mula||r.Masa_Tamat))throw Error('Cuti tidak sah: '+r.Tajuk);
  if((r.Komponen_Koko||r.Bil_Perjumpaan)&&(!['BB','KP','SP'].includes(r.Komponen_Koko)||! /^(?:[1-9]|1[0-2])$/.test(r.Bil_Perjumpaan)||!units(r.Unit).includes('Kokurikulum')||r.Jenis==='CUTI'||r.Tarikh_Mula!==r.Tarikh_Tamat))throw Error('Komponen/perjumpaan tidak sah: '+r.Tajuk);
  const k=importKey(r);if(keys.has(k)){skipped++;continue;}if(r.Jenis==='CUTI'&&r.Tarikh_Mula<today())throw Error('Cuti lampau memerlukan semakan rasmi: '+r.Tajuk);
  if(r.Komponen_Koko){const slot=[year,r.Komponen_Koko,r.Bil_Perjumpaan].join('|');if(slots.has(slot))throw Error('Slot perjumpaan sudah wujud: '+r.Tajuk);slots.add(slot);}
  const refs=[r.ID_Jawatankuasa,...r.ID_Jawatankuasa_Tambahan.split('|').map(x=>x.trim()).filter(Boolean)].filter(Boolean);
  if(refs.length&&(!r.ID_Jawatankuasa||refs.length>15||new Set(refs).size!==refs.length||refs.some(id=>!known.has(id))))throw Error('ID jawatankuasa tidak sepadan: '+r.Tajuk);
  if(!r.ID_Jawatankuasa){r.ID_Jawatankuasa=calMatch(r,jks);if(r.ID_Jawatankuasa)matched++;else if(r.Jenis==='MESYUARAT')unresolved++;}
  keys.add(k);out.push(r);
 }
 return {out,skipped,matched,unresolved};
}
async function importFile(file){
 if(!file||!S.ready||S.loading||S.saving)return;
 if(S.draft.size)return notice('Simpan atau buang draf sedia ada sebelum mengimport.','warn');
 const year=y();try{
  if(file.size>2*1024*1024)throw Error('Fail melebihi had 2 MB.');
  const r=readImport(JSON.parse(await file.text()),year,S.base.event,calJK());
  if(!r.out.length)return notice('Tiada acara baharu; '+r.skipped+' rekod sedia ada dilangkau.');
  const cuti=r.out.filter(e=>e.Jenis==='CUTI'),holidays=cuti.length,other=r.out.concat(S.base.event).filter(e=>active(e)&&e.Jenis!=='CUTI'),conflictDates=[...new Set(cuti.filter(c=>other.some(e=>overlap(c,e))).map(c=>c.Tarikh_Mula))],missingTimes=r.out.filter(e=>e.Komponen_Koko&&!e.Masa_Mula).length;
  const a=await Swal.fire({title:'Import '+r.out.length+' acara sebagai draf?',text:r.skipped+' dilangkau; '+r.matched+' padanan JK unik; '+r.unresolved+' mesyuarat perlu semak JK. '+holidays+' cuti mesti disemak sebelum simpan rasmi. '+(conflictDates.length?'Cuti bertindih aktiviti: '+conflictDates.join(', ')+'. ':'')+missingTimes+' perjumpaan belum ada masa. Tiada rekod rasmi ditulis sekarang.',icon:'warning',showCancelButton:true,confirmButtonText:'Papar draf',cancelButtonText:'Batal',customClass:{popup:'mk7-dialog'}});
  if(!a.isConfirmed||S.saving||S.loading||S.draft.size||y()!==year)return;
  // Revalidate against current base after confirmation; no extra server request.
  const fresh=readImport({schema:'SEMAKMUR_TAKWIM_JSON_V1',sesi:year,aktiviti:r.out},year,S.base.event,calJK());
  S.draft=new Map(fresh.out.map(e=>[key('event',e.ID_Acara),{kind:'event',before:null,next:e}]));S.batch=newBatch();persist();S.tab='aktiviti';S.query='';S.kind='';S.filterUnit='';S.status='all';
  $('v4CalendarSearch').value='';$('v4CalendarTypeFilter').value='';$('mk7-filter-unit').value='';notice(fresh.out.length+' acara draf. Edit / undur draf dan semak cuti, JK serta masa perjumpaan sebelum Simpan Perubahan.','warn');render();
 }catch(e){notice('Import ditolak: '+e.message,'error');}
}
function exportFile(){if(!S.ready||S.saving)return;const data={schema:'SEMAKMUR_TAKWIM_JSON_V1',sesi:y(),aktiviti:eventRows().filter(e=>eventRelevant(e)&&(!e.Sesi_Acara||e.Sesi_Acara===y())).map(e=>Object.fromEntries(IMPORT_FIELDS.map(k=>[k,String(e[k]??'')])))};if(data.aktiviti.length>600)return notice('Eksport melebihi had 600 acara JSON.','warn');if(!data.aktiviti.length)return notice('Tiada aktiviti untuk dieksport.','warn');const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='SeMAKMUR_Takwim_'+y()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function eventRelevant(r){
 if(!r.Tarikh_Mula||!r.Tarikh_Tamat)return false;
 if(r.Sesi_Acara===y())return true;
 if(r.Tarikh_Mula<=y()+'-12-31'&&r.Tarikh_Tamat>=y()+'-01-01')return true;
 return weekRows().some(w=>w.Sesi===y()&&w.Jenis_Minggu==='KESEDIAAN'&&overlap(w,r));
}
function visibleWeek(date){
 const list=weekRows().filter(r=>active(r)&&r.Tarikh_Mula<=date&&date<=r.Tarikh_Tamat);
 return list.find(r=>r.Sesi===y())||null;
}
function weekLabel(r){
 if(!r)return 'Belum ditetapkan';
 if(String(r.Jenis_Minggu).startsWith('CUTI'))return r.Nama_Cuti||'Cuti';
 if(r.Jenis_Minggu==='KESEDIAAN')return 'Minggu kesediaan';
 return 'Minggu '+r.Label_Minggu;
}
function groupLabel(r){return S.groups.find(g=>String(g.Nombor_Kumpulan)===String(r?.Kumpulan_Bertugas))?.Nama_Kumpulan||(r?.Kumpulan_Bertugas?'Kumpulan '+r.Kumpulan_Bertugas:'');}
function displayType(t){return TYPES.find(v=>v[0]===t)?.[1]||WT.find(v=>v[0]===t)?.[1]||String(t||'').replace(/_/g,' ');}
function statusLabel(r){return active(r)?(r.ID_Acara&&calSession(r)+'-01-01'>today()?'Aktif · Persediaan':'Aktif'):'Tidak aktif';}
function mark(kind,r){return isDraft(kind,r)?'<span class="mk7-draftmark">Draf</span>':'';}
function matches(e){
 if(!eventRelevant(e))return false;
 const q=S.query.toLowerCase().trim();
 if(S.kind&&e.Jenis!==S.kind&&!(S.kind==='AKTIVITI'&&e.Jenis==='SEKOLAH'))return false;
 if(S.filterUnit&&!units(e.Unit).includes(S.filterUnit))return false;
 if(q&&![e.Tajuk,e.Maklumat,e.Lokasi,e.Unit,e.Minggu,e.Tarikh_Mula,e.Tarikh_Tamat,...weekRows().filter(w=>w.Sesi===y()&&overlap(w,e)).map(w=>'Minggu '+w.Label_Minggu)].some(x=>String(x||'').toLowerCase().includes(q)))return false;
 return true;
}
function apply(data){
 S.base={event:Array.isArray(data.aktiviti)?data.aktiviti:[],week:Array.isArray(data.minggu)?data.minggu:[]};
 S.groups=data.kumpulan||[];
 // Other Manual views only receive committed data.
 ALL_TAKWIM=S.base.event.map(e=>({...e,Tajuk:String(e.Tajuk||'').toUpperCase()}));ALL_MINGGU=S.base.week.slice();ALL_KUMPULAN=S.groups.slice();
 S.ready=true;S.audit=null;
}
async function load(force=false){
 if(S.loading||S.saving||S.attempted&&!force)return S.ready;
 S.attempted=true;S.loading=true;bar();
 try{const r=await postToBackend({action:'manualCalendar7Read'});if(!r?.success)throw Error(r?.error||'Takwim gagal dibaca.');
  apply(r);restore();if(!S.draft.size)notice('Takwim rasmi tersedia. Klik sel untuk merancang aktiviti; simpan semua perubahan apabila selesai.');
 }catch(e){notice('Gagal memuatkan takwim: '+e.message,'error');return false;}
 finally{S.loading=false;render();}
 return S.ready;
}
window.v8CalendarPreload=()=>load(true);
async function save(){
 if(!S.ready||S.saving||!S.draft.size)return;
 const changes=[...S.draft.values()].map(c=>({kind:c.kind,before:c.before,next:c.next,...(c.remove?{remove:true}:{})}));
 const a=await Swal.fire({title:'Simpan '+changes.length+' perubahan?',text:'Simpan perancangan. '+changes.filter(c=>c.remove).length+' aktiviti akan dipadam selepas semakan rujukan; '+changes.filter(c=>c.kind==='event'&&!c.remove&&c.next.Jenis==='CUTI').length+' perubahan cuti; pastikan tarikh telah disahkan. Minggu dan cuti akan dibaca oleh modul yang telah berintegrasi.',icon:'question',showCancelButton:true,confirmButtonText:'Simpan rasmi',cancelButtonText:'Belum lagi',customClass:{popup:'mk7-dialog'}});
 if(!a.isConfirmed||S.saving)return;
 S.saving=true;S.batch=S.batch||newBatch();persist();notice('Simpanan sedang diproses. Anda boleh melihat takwim; perubahan draf dikunci sementara.');render();
 try{
  const res=await postToBackend({action:'manualCalendar7Batch',data:{batchId:S.batch,changes,confirmDelete:changes.some(c=>c.remove)}});
  if(!res?.success)throw Error((res?.error||'Simpanan gagal.')+(res?.uncertain?' Semak sejarah / status simpanan sebelum mengulang.':''));
  apply(res);S.draft.clear();S.batch='';persist();notice('Berjaya. '+changes.length+' perubahan disahkan. Tiada muat semula keseluruhan Manual diperlukan.','success');
 }catch(e){notice('Draf dikekalkan. '+e.message,'error');}
 finally{S.saving=false;render();}
}
async function discard(){
 if(S.saving||!S.draft.size)return;const a=await Swal.fire({title:'Buang draf belum disimpan?',text:'Rekod rasmi tidak diubah.',icon:'warning',showCancelButton:true,confirmButtonText:'Buang draf',cancelButtonText:'Kekalkan',customClass:{popup:'mk7-dialog'}});if(a.isConfirmed){S.draft.clear();S.batch='';persist();notice('Draf dibuang. Paparan kembali kepada rekod rasmi.');render();}
}
function monthList(){
 const list=Array.from({length:12},(_,i)=>y()+'-'+String(i+1).padStart(2,'0'));
 const prev=String(Number(y())-1)+'-12';
 if(weekRows().some(w=>w.Sesi===y()&&w.Jenis_Minggu==='KESEDIAAN'&&w.Tarikh_Mula.startsWith(prev))||eventRows().some(e=>e.Sesi_Acara===y()&&e.Tarikh_Mula.startsWith(prev)))list.unshift(prev);
 return list;
}
function monthDates(m){const [yr,mo]=m.split('-').map(Number);return Array.from({length:new Date(Date.UTC(yr,mo,0)).getUTCDate()},(_,i)=>m+'-'+String(i+1).padStart(2,'0'));}
function monthTitle(m){const [yr,mo]=m.split('-').map(Number);return MONTH[mo-1]+' '+yr;}
function eventCard(r,date){
 const cls=r.Jenis==='CUTI'?'holiday':r.Jenis==='MESYUARAT'?'meeting':'program';
 const time=r.Masa_Mula&&r.Masa_Tamat?r.Masa_Mula+'–'+r.Masa_Tamat:'';
 const span=r.Tarikh_Mula!==r.Tarikh_Tamat?' · '+nice(r.Tarikh_Mula)+' – '+nice(r.Tarikh_Tamat):'';
 return '<button type="button" class="mk7-event '+cls+(isDraft('event',r)?' draft':'')+'" data-mk7-event="'+E(r.ID_Acara)+'"><span class="mk7-event-type">'+E(displayType(r.Jenis))+mark('event',r)+'</span><strong>'+E(String(r.Tajuk||'').toUpperCase())+'</strong>'+(time||span?'<small>'+E(time+span)+'</small>':'')+(r.Lokasi?'<small>'+E(r.Lokasi)+'</small>':'')+'</button>';
}
function calendar(){
 const list=monthList();if(!list.includes(S.month))S.month=list.includes(today().slice(0,7))?today().slice(0,7):y()+'-01';
 const months='<div class="mk7-months">'+list.map(m=>'<button type="button" data-mk7-month="'+m+'" aria-pressed="'+(m===S.month)+'" class="'+(m===S.month?'selected':'')+'">'+E(MONTH[Number(m.slice(5))-1])+(m.slice(0,4)!==y()?' '+E(m.slice(0,4)):'')+'</button>').join('')+'</div>';
 const cols=S.filterUnit?[S.filterUnit]:U,events=eventRows().filter(e=>active(e)&&matches(e)&&!['MINGGU_RPH','MINGGU_BERTUGAS'].includes(e.Jenis)),dates=monthDates(S.month);
 // Search across the selected year; clicking a result opens its editor.
 if(S.query.trim()){return months+'<div class="mk7-sectionhead"><strong>Hasil carian seluruh sesi '+E(y())+'</strong><span>'+events.length+' aktiviti</span></div>'+listEvents(events);}
 const cellRows=dates.map((d,i)=>{
  const w=visibleWeek(d),prev=i?visibleWeek(dates[i-1]):null,weekday=dt(d).getUTCDay(),holiday=String(w?.Jenis_Minggu||'').startsWith('CUTI')||eventRows().some(e=>active(e)&&e.Jenis==='CUTI'&&e.Tarikh_Mula<=d&&d<=e.Tarikh_Tamat);
  const first=i===0||w?.ID_Minggu!==prev?.ID_Minggu||(!w&&weekday===1);
  let weekCell='';
  if(first){let count=1;while(i+count<dates.length){const x=visibleWeek(dates[i+count]);if(w?x?.ID_Minggu!==w.ID_Minggu:x||dt(dates[i+count]).getUTCDay()===1)break;count++;}
   weekCell='<td rowspan="'+count+'" class="mk7-weekcell"><button type="button" data-mk7-weekdate="'+d+'"><strong>'+E(weekLabel(w))+'</strong>'+(groupLabel(w)?'<small>'+E(groupLabel(w))+'</small>':'')+(w?mark('week',w):'')+'<small>Ubah minggu</small></button></td>';
  }
  const cells=cols.map(u=>{const ev=events.filter(e=>e.Tarikh_Mula<=d&&d<=e.Tarikh_Tamat&&units(e.Unit).includes(u));return '<td class="mk7-daycell">'+ev.map(e=>eventCard(e,d)).join('')+'<button type="button" class="mk7-celladd" data-mk7-adddate="'+d+'" data-mk7-unit="'+E(u)+'" aria-label="Tambah aktiviti '+E(u)+' '+d+'">＋</button></td>';}).join('');
  return '<tr data-mk7-anchor="'+E(d)+'" class="'+(holiday?'mk7-holidayrow':weekday===0||weekday===6?'mk7-weekend':'')+'">'+weekCell+'<td class="mk7-datecell"><strong>'+E(DAYS[weekday])+'</strong><span>'+nice(d)+'</span>'+(d===today()?'<span class="mk7-today">Hari ini</span>':'')+(holiday?'<small>Cuti</small>':'')+'</td>'+cells+'</tr>';
 }).join('');
 return months+'<div class="mk7-sectionhead"><strong>'+E(monthTitle(S.month))+'</strong><span>Klik ruang unit untuk tambah aktiviti</span></div><div class="mk7-tablewrap"><table class="mk7-calendar"><thead><tr><th>Minggu / Cuti</th><th>Tarikh</th>'+cols.map(u=>'<th>'+E(u)+'</th>').join('')+'</tr></thead><tbody>'+cellRows+'</tbody></table></div>';
}
function listEvents(rows){
 const names=new Map(calJK().map(j=>[String(j.ID_Tugasan),String(j.Nama_Jawatankuasa)])),meta=r=>{const refs=[r.ID_Jawatankuasa,...String(r.ID_Jawatankuasa_Tambahan||'').split('|')].map(x=>String(x||'').trim()).filter(Boolean),k=r.Komponen_Koko?({'BB':'Badan Beruniform','KP':'Kelab dan Persatuan','SP':'Sukan dan Permainan'}[r.Komponen_Koko]||r.Komponen_Koko)+' '+r.Bil_Perjumpaan+'/12'+(!r.Masa_Mula?' · Masa belum ditetapkan':''):'';return (k?'<small>'+E(k)+'</small>':'')+(refs.length?'<small>'+E('JK: '+refs.map(id=>names.get(id)||id).join(' · '))+'</small>':r.Jenis==='MESYUARAT'?'<small>JK belum dipadankan</small>':'');};
 const rs=rows.slice().sort((a,b)=>a.Tarikh_Mula.localeCompare(b.Tarikh_Mula)||a.Tajuk.localeCompare(b.Tajuk));
 return '<div class="mk7-eventlist">'+(rs.map(r=>'<article data-mk7-anchor="'+E(r.ID_Acara)+'" class="mk7-listitem"><div><span class="mk7-event-type">'+E(displayType(r.Jenis))+' · '+E(statusLabel(r))+mark('event',r)+'</span><strong>'+E(String(r.Tajuk||'').toUpperCase())+'</strong><small>'+E(nice(r.Tarikh_Mula)+(r.Tarikh_Tamat!==r.Tarikh_Mula?' – '+nice(r.Tarikh_Tamat):'')+(r.Masa_Mula?' · '+r.Masa_Mula+'–'+r.Masa_Tamat:''))+'</small><small>'+E(units(r.Unit).join(' · ')||r.Unit)+(r.Lokasi?' · '+E(r.Lokasi):'')+'</small>'+meta(r)+'</div><button class="mk7-button secondary" data-mk7-event="'+E(r.ID_Acara)+'">Edit</button>'+(canDeleteEvent(r)?'<button class="mk7-button" data-mk7-delete="'+E(r.ID_Acara)+'">Padam</button>':'')+(isDraft('event',r)?'<button class="mk7-button" data-mk7-undo="'+E(key('event',r.ID_Acara))+'">Undur draf</button>':'')+'</article>').join('')||'<div class="mk7-empty">Tiada aktiviti sepadan.</div>')+'</div>';
}
function eventList(){
 const rows=eventRows().filter(r=>matches(r)&&(S.status==='all'||(S.status==='active'?active(r):!active(r))));
 const pending=[...S.draft.entries()].filter(([k,c])=>c.remove&&eventRelevant(c.next));
 return '<div class="mk7-sectionhead"><strong>Pengurusan Aktiviti · '+rows.length+' rekod</strong><button class="mk7-button" id="mk7-clean-inactive">Bersihkan Tidak Aktif</button><button class="mk7-button" id="mk7-upper-title">Seragam Tajuk</button><label>Status <select id="mk7-filter-status"><option value="all" '+(S.status==='all'?'selected':'')+'>Semua</option><option value="active" '+(S.status==='active'?'selected':'')+'>Aktif</option><option value="inactive" '+(S.status==='inactive'?'selected':'')+'>Tidak aktif</option></select></label></div>'+(pending.length?'<details data-mk7-detail="pending-delete" class="mk7-notice"><summary>'+pending.length+' aktiviti menunggu padam</summary>'+pending.map(([k,c])=>'<div class="mk7-listitem"><strong>'+E(String(c.next.Tajuk||'').toUpperCase())+'</strong><button class="mk7-button" data-mk7-undo="'+E(k)+'">Undur padam</button></div>').join('')+'</details>':'')+listEvents(rows);
}
function weeks(){
 const rows=weekRows().filter(w=>w.Sesi===y()).sort((a,b)=>a.Tarikh_Mula.localeCompare(b.Tarikh_Mula));
 return '<div class="mk7-sectionhead"><div><strong>Minggu dan cuti rasmi</strong><small>Data lampau atau minggu dengan pelan Tugasan Mingguan dilindungi ketika simpan.</small></div><button class="mk7-button secondary" id="mk7-generate" '+(S.saving?'disabled':'')+'>Jana draf minggu</button></div><div class="mk7-tablewrap"><table class="mk7-calendar mk7-weeks"><thead><tr><th>Minggu / jenis</th><th>Tarikh mula – tamat</th><th>Kumpulan</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>'+ (rows.map(r=>'<tr data-mk7-anchor="'+E(r.ID_Minggu)+'"><td><strong>'+E(weekLabel(r))+'</strong> '+mark('week',r)+'</td><td>'+nice(r.Tarikh_Mula)+' – '+nice(r.Tarikh_Tamat)+'</td><td>'+E(groupLabel(r)||'—')+'</td><td>'+E(statusLabel(r))+'</td><td><button class="mk7-button secondary" data-mk7-weekid="'+E(r.ID_Minggu)+'">Edit</button>'+(isDraft('week',r)?'<button class="mk7-button" data-mk7-undo="'+E(key('week',r.ID_Minggu))+'">Undur draf</button>':'')+'</td></tr>').join('')||'<tr><td colspan="5">Belum ada minggu sesi ini.</td></tr>')+'</tbody></table></div><div class="mk7-notice">Cuti satu atau beberapa hari dalam minggu persekolahan: tambah aktiviti jenis Cuti sekolah. Cuti penggal penuh: gunakan rekod minggu/cuti.</div>';
}
const label=(name,content)=>'<label class="mk7-field"><span>'+name+'</span>'+content+'</label>';
const input=(id,type,val,extra='')=>'<input id="'+id+'" type="'+type+'" value="'+E(val??'')+'" '+extra+'>';
const select=(id,options,value)=>'<select id="'+id+'">'+options.map(([v,l])=>'<option value="'+E(v)+'" '+(String(v)===String(value)?'selected':'')+'>'+E(l)+'</option>').join('')+'</select>';
const val=id=>$(id)?.value||'';
function err(t){Swal.showValidationMessage(t);return false;}
function preview(a,b){return weekRows().filter(w=>w.Sesi===y()&&active(w)&&w.Jenis_Minggu==='PERSEKOLAHAN'&&w.Tarikh_Mula<=b&&w.Tarikh_Tamat>=a).map(w=>weekLabel(w)+' · '+groupLabel(w)).join('; ')||'Tiada minggu ditetapkan';}
function monthShift(date,i){
 const d=dt(date),day=d.getUTCDate(),target=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+i+1,0));return dateISO(new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth(),Math.min(day,target.getUTCDate()),12)));
}
function duplicate(r,list){return list.some(e=>e.ID_Acara!==r.ID_Acara&&active(e)&&active(r)&&[e.Tajuk.trim().toLowerCase().replace(/\s+/g,' '),e.Jenis,e.Tarikh_Mula,e.Tarikh_Tamat,e.Masa_Mula||'',e.Masa_Tamat||'',units(e.Unit).join('|')].join('\u001f')===[r.Tajuk.trim().toLowerCase().replace(/\s+/g,' '),r.Jenis,r.Tarikh_Mula,r.Tarikh_Tamat,r.Masa_Mula||'',r.Masa_Tamat||'',units(r.Unit).join('|')].join('\u001f'));}
function conflictWarnings(r,list){
 if(!r.Lokasi||!r.Masa_Mula||!r.Masa_Tamat||!active(r))return [];
 return list.filter(e=>e.ID_Acara!==r.ID_Acara&&active(e)&&String(e.Lokasi||'').trim().toLowerCase()===r.Lokasi.trim().toLowerCase()&&overlap(e,r)&&e.Masa_Mula&&e.Masa_Tamat&&e.Masa_Mula<r.Masa_Tamat&&r.Masa_Mula<e.Masa_Tamat).map(e=>e.Tajuk);
}
async function editEvent(id='',preset={}){
 if(!S.ready||S.saving)return;
 const existing=eventRows().find(e=>e.ID_Acara===id),old=existing||{},start=old.Tarikh_Mula||preset.date||((S.month||'').slice(0,4)===y()?(S.month===today().slice(0,7)?today():S.month+'-01'):y()+'-01-01');
 // Selecting an empty unit cell creates exactly that unit; not ALL.
 const selected=existing?units(old.Unit):preset.unit?[preset.unit]:S.filterUnit?[S.filterUnit]:[];
 const jks=calJK(),oldRefs=[old.ID_Jawatankuasa,...String(old.ID_Jawatankuasa_Tambahan||'').split('|')].map(x=>String(x||'').trim()).filter(Boolean),jkOptions=new Map(jks.map(j=>[String(j.ID_Tugasan),String(j.Nama_Jawatankuasa)]));for(const id of oldRefs)if(!jkOptions.has(id))jkOptions.set(id,id+' (rujukan lama)');
 const type=old.Jenis||'PROGRAM',types=TYPES.slice();if(!types.some(x=>x[0]===type))types.push([type,displayType(type)]);
 const html='<div class="mk7-form">'+label('Nama aktiviti *',input('mk7-e-title','text',String(old.Tajuk||'').toUpperCase(),'maxlength="240" style="text-transform:uppercase"'))+'<div class="mk7-formgrid">'+label('Tarikh mula *',input('mk7-e-from','date',start))+label('Tarikh tamat *',input('mk7-e-to','date',old.Tarikh_Tamat||start))+'</div><div class="mk7-formnote" id="mk7-e-preview">'+E(preview(start,old.Tarikh_Tamat||start))+'</div>'+label('Jenis aktiviti',select('mk7-e-type',types,type))+'<div class="mk7-formgrid">'+label('Masa mula (pilihan)',input('mk7-e-start','time',old.Masa_Mula))+label('Masa tamat (pilihan)',input('mk7-e-end','time',old.Masa_Tamat))+'</div><fieldset class="mk7-unitselect"><legend>Unit terlibat *</legend>'+U.map(u=>'<label><input type="checkbox" data-mk7-e-unit value="'+E(u)+'" '+(selected.includes(u)?'checked':'')+'> '+E(u)+'</label>').join('')+'</fieldset>'+label('Jawatankuasa berkaitan (Ctrl untuk pilih lebih daripada satu)','<select id="mk7-e-jks" multiple size="6">'+[...jkOptions].map(([id,name])=>'<option value="'+E(id)+'" '+(oldRefs.includes(id)?'selected':'')+'>'+E(name)+'</option>').join('')+'</select>')+'<div class="mk7-formgrid">'+label('Komponen Kokurikulum',select('mk7-e-component',[['','Bukan perjumpaan'],['BB','Badan Beruniform'],['KP','Kelab dan Persatuan'],['SP','Sukan dan Permainan']],old.Komponen_Koko||''))+label('Bilangan perjumpaan',input('mk7-e-number','number',old.Bil_Perjumpaan,'min="1" max="12"'))+'</div>'+label('Lokasi',input('mk7-e-location','text',old.Lokasi,'maxlength="240"'))+label('Catatan / agenda','<textarea id="mk7-e-note" rows="3" maxlength="5000">'+E(old.Maklumat||'')+'</textarea>')+'<div class="mk7-formgrid">'+label('Peringatan (hari sebelum)',input('mk7-e-remind','number',old.Notifikasi_Hari??7,'min="0" max="90"'))+label('Status',select('mk7-e-status',[['Aktif','Aktif'],['Tidak Aktif','Tidak aktif']],old.Status||'Aktif'))+'</div>'+
 (!existing?'<div class="mk7-formgrid">'+label('Ulangan',select('mk7-e-repeat',[['none','Sekali sahaja'],['weekly','Setiap minggu'],['monthly','Setiap bulan']],'none'))+label('Bilangan keseluruhan',input('mk7-e-count','number',1,'min="1" max="12"'))+'</div>':'')+'<p class="mk7-formnote">Borang ini hanya mengemas kini draf setempat. Tekan Simpan Perubahan apabila perancangan selesai.</p></div>';
 const ans=await Swal.fire({title:existing?'Edit Aktiviti':'Tambah Aktiviti',width:670,html,showCancelButton:true,showDenyButton:!!existing&&canDeleteEvent(existing),denyButtonText:'Padam',confirmButtonText:existing?'Kemas kini draf':'Tambah ke draf',cancelButtonText:'Batal',customClass:{popup:'mk7-dialog'},
 didOpen:()=>{
  const p=()=>{$('mk7-e-preview').textContent=preview(val('mk7-e-from'),val('mk7-e-to'));};
  let wasCuti=false,previousUnits=[];const sync=()=>{const cuti=val('mk7-e-type')==='CUTI';const nodes=[...document.querySelectorAll('[data-mk7-e-unit]')];if(cuti&&!wasCuti)previousUnits=nodes.filter(n=>n.checked).map(n=>n.value);nodes.forEach(n=>{if(cuti)n.checked=SCHOOL_UNITS.includes(n.value);else if(wasCuti)n.checked=previousUnits.includes(n.value);n.disabled=cuti;});wasCuti=cuti;for(const i of ['mk7-e-start','mk7-e-end']){if(cuti)$(i).value='';$(i).disabled=cuti;}};
  $('mk7-e-type').addEventListener('change',sync);$('mk7-e-from').addEventListener('change',()=>{if(val('mk7-e-to')<val('mk7-e-from'))$('mk7-e-to').value=val('mk7-e-from');p();});$('mk7-e-to').addEventListener('change',p);sync();
 },preConfirm:()=>{
  const a=val('mk7-e-from'),b=val('mk7-e-to'),name=val('mk7-e-title').trim().toUpperCase(),u=[...document.querySelectorAll('[data-mk7-e-unit]:checked')].map(n=>n.value),t1=val('mk7-e-start'),t2=val('mk7-e-end'),n=Number(val('mk7-e-remind'));
  if(!name||!dateOK(a)||!dateOK(b)||a>b||!u.length)return err('Isi tajuk, tarikh yang sah dan sekurang-kurangnya satu unit.');
  if((t1||t2)&&(!t1||!t2||t1>=t2))return err('Masa mula dan tamat mesti lengkap dan teratur.');
  if(!Number.isInteger(n)||n<0||n>90)return err('Peringatan mesti 0–90 hari.');
  const chosen=[...$('mk7-e-jks').selectedOptions].map(o=>o.value),refs=oldRefs.filter(id=>chosen.includes(id)).concat(chosen.filter(id=>!oldRefs.includes(id))),comp=val('mk7-e-component'),num=val('mk7-e-number');
  if(refs.length>15)return err('Maksimum 15 jawatankuasa.');
  if((comp||num)&&(!['BB','KP','SP'].includes(comp)||! /^(?:[1-9]|1[0-2])$/.test(num)||!u.includes('Kokurikulum')||a!==b||val('mk7-e-type')==='CUTI'))return err('Komponen/bilangan perjumpaan mesti sah dan pada satu hari Kokurikulum.');
  const r={...old,ID_Acara:old.ID_Acara||newID('event'),Tajuk:name,Jenis:val('mk7-e-type'),Tarikh_Mula:a,Tarikh_Tamat:b,Masa_Mula:t1,Masa_Tamat:t2,Unit:u.join(' | '),Lokasi:val('mk7-e-location').trim(),Maklumat:val('mk7-e-note').trim(),Status:val('mk7-e-status'),Notifikasi_Hari:String(n),ID_Jawatankuasa:refs[0]||'',ID_Jawatankuasa_Tambahan:refs.slice(1).join(' | '),Komponen_Koko:comp,Bil_Perjumpaan:num,Sesi_Acara:old.Sesi_Acara||''};
  const mode=val('mk7-e-repeat'),count=!existing&&mode&&mode!=='none'?Number(val('mk7-e-count')):1;
  if(!Number.isInteger(count)||count<1||count>12)return err('Ulangan 1–12 kejadian.');
  const duration=Math.round((dt(b)-dt(a))/86400000),rows=[];
  for(let i=0;i<count;i++){const from=i?(mode==='weekly'?add(a,i*7):monthShift(a,i)):a,rr={...r,ID_Acara:i?newID('event'):r.ID_Acara,Tarikh_Mula:from,Tarikh_Tamat:add(from,duration)};if(duplicate(rr,eventRows().concat(rows)))return err('Aktiviti pendua: '+nice(from));rows.push(rr);}
  if(comp&&count>1)return err('Perjumpaan berstruktur tidak boleh diulang dengan nombor sama.');
  const proposed=new Map(S.draft);for(const rr of rows){const k=key('event',rr.ID_Acara),prior=proposed.get(k);proposed.set(k,{kind:'event',before:prior?prior.before:S.base.event.find(e=>e.ID_Acara===rr.ID_Acara)||null,next:rr});}
  if(!draftLimit(proposed))return err('Had 250 perubahan biasa atau 600 acara baharu. Simpan draf import dahulu sebelum mengubah rekod rasmi.');
  return rows;
 }});
 if(ans.isDenied&&existing&&!S.saving)return deleteEvent(existing.ID_Acara);
 if(!ans.isConfirmed||!ans.value||S.saving)return;
 const warnings=[...new Set(ans.value.flatMap(r=>conflictWarnings(r,eventRows().concat(ans.value))))];
 if(warnings.length){const a=await Swal.fire({title:'Kemungkinan pertindihan lokasi',text:'Aktiviti pada masa sama: '+warnings.join(', ')+'. Kekalkan sebagai draf?',icon:'warning',showCancelButton:true,confirmButtonText:'Kekalkan draf',cancelButtonText:'Batal',customClass:{popup:'mk7-dialog'}});if(!a.isConfirmed)return;}
 for(const r of ans.value)stage('event',r);
 notice(ans.value.length+' aktiviti dikemas kini pada draf. Belum diterbitkan.','warn');render();
}
function weekDefault(date){const d=dt(date);return add(date,-((d.getUTCDay()+6)%7));}
async function editWeek(date='',id=''){
 if(!S.ready||S.saving)return;
 const old=id?weekRows().find(w=>w.ID_Minggu===id):date?visibleWeek(date):null;
 const start=old?.Tarikh_Mula||weekDefault(date||(today().slice(0,4)===y()?today():y()+'-01-04'));
 const groups=S.groups.filter(active).sort((a,b)=>Number(a.Susunan||a.Nombor_Kumpulan)-Number(b.Susunan||b.Nombor_Kumpulan));
 const opts=[['','Pilih kumpulan'],...groups.map(g=>[String(g.Nombor_Kumpulan),g.Nama_Kumpulan])];
 const html='<div class="mk7-form">'+label('Jenis minggu',select('mk7-w-type',WT,old?.Jenis_Minggu||'PERSEKOLAHAN'))+'<div class="mk7-formgrid">'+label('Tarikh mula',input('mk7-w-from','date',start))+label('Tarikh tamat',input('mk7-w-to','date',old?.Tarikh_Tamat||add(start,6)))+'</div><div id="mk7-w-teach" class="mk7-formgrid">'+label('Nombor minggu',input('mk7-w-num','number',old?.Jenis_Minggu==='PERSEKOLAHAN'?old.Label_Minggu:'','min="1" max="53"'))+label('Kumpulan bertugas',select('mk7-w-group',opts,old?.Kumpulan_Bertugas||''))+'</div><div id="mk7-w-holiday">'+label('Nama cuti',input('mk7-w-name','text',old?.Nama_Cuti||''))+'</div>'+label('Status',select('mk7-w-status',[['Aktif','Aktif'],['Tidak Aktif','Tidak aktif']],old?.Status||'Aktif'))+'<p class="mk7-formnote">Minggu sekolah ialah Isnin–Ahad. Cuti harian tidak mengubah nombor minggu. Perubahan minggu yang sudah mempunyai pelan rasmi akan disekat.</p></div>';
 const a=await Swal.fire({title:'Tetapan Minggu / Cuti',width:600,html,showCancelButton:true,confirmButtonText:'Simpan sebagai draf',cancelButtonText:'Batal',customClass:{popup:'mk7-dialog'},didOpen:()=>{const sync=()=>{const t=val('mk7-w-type');$('mk7-w-teach').hidden=t.startsWith('CUTI');$('mk7-w-num').disabled=t!=='PERSEKOLAHAN';$('mk7-w-holiday').hidden=!t.startsWith('CUTI');};$('mk7-w-type').addEventListener('change',sync);sync();},
 preConfirm:()=>{
  const t=val('mk7-w-type'),from=val('mk7-w-from'),to=val('mk7-w-to'),num=Number(val('mk7-w-num')),name=val('mk7-w-name').trim(),group=val('mk7-w-group');
  if(!dateOK(from)||!dateOK(to)||from>to)return err('Tarikh mula/tamat tidak sah.');
  if(t==='PERSEKOLAHAN'&&(!Number.isInteger(num)||num<1||num>53||!group||dt(from).getUTCDay()!==1||add(from,6)!==to))return err('Pilih minggu 1–53, kumpulan aktif dan julat Isnin–Ahad.');
  if(t.startsWith('CUTI')&&!name)return err('Nyatakan nama cuti.');
  const r={ID_Minggu:old?.ID_Minggu||newID('week'),Sesi:old?.Sesi||y(),Jenis_Minggu:t,Tarikh_Mula:from,Tarikh_Tamat:to,Label_Minggu:t==='PERSEKOLAHAN'?String(num):t==='KESEDIAAN'?'Kesediaan':'',Kumpulan_Bertugas:t.startsWith('CUTI')?'':group,Nama_Cuti:t.startsWith('CUTI')?name:'',Status:val('mk7-w-status')};
  if(active(r)&&weekRows().some(w=>w.ID_Minggu!==r.ID_Minggu&&active(w)&&(overlap(w,r)||(w.Sesi===r.Sesi&&w.Jenis_Minggu==='PERSEKOLAHAN'&&r.Jenis_Minggu==='PERSEKOLAHAN'&&Number(w.Label_Minggu)===num))))return err('Tarikh atau nombor minggu bertindih. Semak rekod sedia ada.');
  return r;
 }});
 if(a.isConfirmed&&a.value&&!S.saving){stage('week',a.value);notice('Tetapan minggu dikemas kini dalam draf sahaja.','warn');render();}
}
async function generateWeeks(){
 if(!S.ready||S.saving)return;const groups=S.groups.filter(active).sort((a,b)=>Number(a.Susunan||a.Nombor_Kumpulan)-Number(b.Susunan||b.Nombor_Kumpulan));
 if(!groups.length)return notice('Tetapkan kumpulan bertugas aktif dahulu.','error');
 const existing=weekRows().filter(w=>w.Sesi===y()&&active(w)&&w.Jenis_Minggu==='PERSEKOLAHAN').sort((a,b)=>a.Tarikh_Mula.localeCompare(b.Tarikh_Mula)),last=existing.at(-1),first=last?add(last.Tarikh_Tamat,1):weekDefault(y()+'-01-04');
 const nextGroup=(groups.findIndex(g=>String(g.Nombor_Kumpulan)===last?.Kumpulan_Bertugas)+1)%groups.length,firstNum=last?Number(last.Label_Minggu)+1:1;
 const a=await Swal.fire({title:'Jana draf minggu persekolahan',width:600,html:'<div class="mk7-form"><p class="mk7-formnote">Masukkan cuti penggal penuh dahulu. Penjana hanya menambah minggu kosong, tidak menimpa rekod sedia ada atau menukar minggu yang telah disimpan.</p><div class="mk7-formgrid">'+label('Isnin pertama',input('mk7-g-from','date',first))+label('Ahad terakhir',input('mk7-g-to','date',add(weekDefault(y()+'-12-24'),6)))+'</div><div class="mk7-formgrid">'+label('Nombor minggu mula',input('mk7-g-num','number',firstNum,'min="1" max="53"'))+label('Kumpulan mula',select('mk7-g-group',groups.map(g=>[String(g.Nombor_Kumpulan),g.Nama_Kumpulan]),String(groups[nextGroup]?.Nombor_Kumpulan||groups[0].Nombor_Kumpulan)))+'</div></div>',showCancelButton:true,confirmButtonText:'Jana draf',cancelButtonText:'Batal',customClass:{popup:'mk7-dialog'},preConfirm:()=>{
  const from=val('mk7-g-from'),to=val('mk7-g-to');let n=Number(val('mk7-g-num')),g=groups.findIndex(x=>String(x.Nombor_Kumpulan)===val('mk7-g-group'));
  if(!dateOK(from)||!dateOK(to)||from>to||from.slice(0,4)!==y()||dt(from).getUTCDay()!==1||dt(to).getUTCDay()!==0||to>String(Number(y())+1)+'-01-06'||from<today()||!Number.isInteger(n)||n<1||n>53||g<0)return err('Pilih tarikh akan datang dalam sesi ini yang bermula Isnin, tamat Ahad serta nombor/kumpulan yang sah.');
  const all=weekRows(),out=[];let skipped=0;
  for(let d=from;d<=to;d=add(d,7)){
   const w={ID_Minggu:newID('week'),Sesi:y(),Tarikh_Mula:d,Tarikh_Tamat:add(d,6),Jenis_Minggu:'PERSEKOLAHAN',Label_Minggu:String(n),Kumpulan_Bertugas:String(groups[g].Nombor_Kumpulan),Nama_Cuti:'',Status:'Aktif'};
   const hit=all.filter(r=>active(r)&&overlap(r,w));if(hit.length){
    if(hit.some(r=>r.Jenis_Minggu==='PERSEKOLAHAN'))return err('Julat sudah mempunyai minggu sekolah pada '+nice(d)+'. Jana selepas minggu terakhir atau pilih julat lain.');
    if(!hit.some(r=>r.Tarikh_Mula<=d&&r.Tarikh_Tamat>=w.Tarikh_Tamat))return err('Cuti separa minggu pada '+nice(d)+'. Tetapkan sebagai cuti harian supaya minggu tidak hilang.');
    skipped++;continue;
   }
   if(n>53||all.some(r=>active(r)&&r.Sesi===y()&&r.Jenis_Minggu==='PERSEKOLAHAN'&&Number(r.Label_Minggu)===n))return err('Nombor minggu berulang atau melebihi 53: '+n);
   out.push(w);n++;g=(g+1)%groups.length;
  }
  if(!out.length)return err('Tiada minggu kosong dalam julat ini.');
  if(S.draft.size+out.length>250)return err('Had draf 250 perubahan.');
  return {out,skipped};
 }});
 if(a.isConfirmed&&a.value&&!S.saving){for(const w of a.value.out)stage('week',w);notice(a.value.out.length+' minggu dijana sebagai draf; '+a.value.skipped+' minggu cuti/kesediaan dilangkau. Semak sebelum simpan.','warn');render();}
}
function printPanel(){return '<div class="mk7-printcard"><h3>Cetakan takwim</h3><p>Takwim rasmi sesi atau borang kosong perancangan.</p><div class="mk7-formgrid">'+label('Kandungan',select('mk7-print-content',[['rasmi','Takwim rasmi (aktiviti disimpan)'],['kosong','Borang kosong perancangan']],'rasmi'))+label('Bulan',select('mk7-print-month',[['all','Semua 12 bulan'],...monthList().map(m=>[m,monthTitle(m)])],'all'))+label('Unit',select('mk7-print-kind',[['3','Tiga unit GPK'],['4','Empat unit sekolah'],['5','Semua termasuk PIBG'],...U.map(u=>[u,'Unit '+u])],'4'))+'</div><p class="mk7-formnote">Gabungan: A4 melintang. Satu unit: A4 menegak. Setiap bulan bermula pada halaman baharu; aktiviti rasmi menggunakan data yang telah disimpan.</p><button type="button" class="mk7-button primary" id="mk7-print-now">Pratonton & Cetak</button></div>';}
function printHTML(months,cols,mode='kosong'){
 const landscape=cols.length>1,official=mode==='rasmi';
 const events=official?S.base.event.filter(e=>active(e)&&!['MINGGU_RPH','MINGGU_BERTUGAS'].includes(String(e.Jenis||'').toUpperCase())):[];
 const week=d=>S.base.week.find(w=>active(w)&&String(w.Sesi)===y()&&w.Tarikh_Mula<=d&&w.Tarikh_Tamat>=d);
 const cell=(d,u)=>events.filter(e=>e.Tarikh_Mula<=d&&(e.Tarikh_Tamat||e.Tarikh_Mula)>=d&&units(e.Unit).includes(u)).sort((a,b)=>String(a.Masa_Mula||'').localeCompare(String(b.Masa_Mula||''))||String(a.Tajuk||'').localeCompare(String(b.Tajuk||''),'ms')).map(e=>'<div class="cal-event">'+E(String(e.Tajuk||e.Jenis).toUpperCase())+(e.Masa_Mula?' · '+E(e.Masa_Mula+(e.Masa_Tamat?'–'+e.Masa_Tamat:'')):'')+(e.Lokasi?'<br>'+E(e.Lokasi):'')+'</div>').join('')||'&nbsp;';

 const weekText=d=>{const w=week(d);return w?'<div class="print-week">'+E(weekLabel(w))+(groupLabel(w)?'<br>'+E(groupLabel(w)):'')+'</div>':'';};
 const sheets=months.map(m=>'<section class="page"><header><div><h1>SK SEGAMBUT MAKMUR</h1><h2>'+(official?'TAKWIM PERSEKOLAHAN RASMI':'BORANG PERANCANGAN TAKWIM')+'</h2></div><div class="month">'+E(monthTitle(m))+'<small>'+E(cols.length===1?cols[0]:'Sesi '+y())+'</small></div></header>'+(official?'<div class="meta">Sesi '+E(y())+' · Data rasmi disimpan</div>':'<div class="meta">Tarikh perbincangan: _____________________ &nbsp;&nbsp; Disediakan oleh: _____________________</div>')+'<table><thead><tr><th class="day">Tarikh / Hari</th>'+cols.map(u=>'<th>'+E(u)+'</th>').join('')+'</tr></thead><tbody>'+monthDates(m).map(d=>'<tr class="'+([0,6].includes(dt(d).getUTCDay())?'weekend':'')+'"><td>'+d.slice(8)+' · '+E(DAYS[dt(d).getUTCDay()])+(official?weekText(d):'')+'</td>'+cols.map(u=>'<td>'+(official?cell(d,u):'&nbsp;')+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(official?'':'<footer>Catatan / tindakan susulan: _________________________________________________________________</footer>')+'</section>').join('');
 return '<!doctype html><html lang="ms"><head><meta charset="utf-8"><title>'+(official?'Takwim Persekolahan Rasmi':'Borang Perancangan Takwim')+'</title><style>@page{size:A4 '+(landscape?'landscape':'portrait')+';margin:8mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#172d4a;font-size:10px}.page{break-after:page;page-break-after:always}.page:last-child{break-after:auto;page-break-after:auto}header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #173a65;padding-bottom:3mm;margin-bottom:2mm}h1{font-size:13px;margin:0 0 1mm}h2{font-size:18px;margin:0}.month{font-size:17px;text-align:right;font-weight:bold}.month small{display:block;font-size:10px}.meta{font-size:10px;margin:2mm 0 3mm}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.cal-event{margin:2px 0;line-height:1.35;overflow-wrap:anywhere}.print-week{font-size:8px;color:#526774;line-height:1.2;margin-top:3px}th,td{border:1px solid #687b93;padding:.5mm 2mm;vertical-align:middle}th{height:7mm;background:#e8eff9;font-size:11px}th.day{width:'+(landscape?'35mm':'37mm')+'}td{height:'+(landscape?'4.5mm':'7.1mm')+';font-size:9px;line-height:1.1}.weekend td{background:#f0f2f5}footer{margin-top:3mm;font-size:10px}@media screen{body{background:#e8edf4;padding:15px}.page{margin:0 auto 15px;background:white;padding:8mm;width:'+(landscape?'297mm':'210mm')+';box-shadow:0 2px 12px #9caab8}}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>'+sheets+'</body></html>';
}
function print(){const m=val('mk7-print-month'),k=val('mk7-print-kind'),months=m==='all'?monthList().filter(x=>x.slice(0,4)===y()):[m],cols=k==='3'?SCHOOL_UNITS.slice(1):k==='4'?SCHOOL_UNITS:k==='5'?U:[k];
 if(!months.every(x=>monthList().includes(x))||!cols.every(x=>U.includes(x)))return;
 const p=window.open('','_blank');if(!p)return notice('Pelayar menyekat tetingkap cetakan. Benarkan pop-up cetakan dan cuba semula.','error');
 p.document.open();p.document.write(printHTML(months,cols,val('mk7-print-content')||'rasmi'));p.document.close();p.focus();setTimeout(()=>{if(!p.closed)p.print();},250);
}
async function audit(){
 if(S.audit!==null||S.loading||S.auditBusy)return;S.auditBusy=true;try{const r=await postToBackend({action:'manualCalendar7Audit'});if(!r?.success)throw Error(r?.error||'Sejarah tidak tersedia');S.audit=r.audit||[];}catch(e){notice('Gagal membaca sejarah: '+e.message,'error');S.audit=[];}finally{S.auditBusy=false;}if(S.tab==='sejarah')render();
}
function auditPanel(){
 if(S.audit===null){audit();return '<div class="mk7-empty">Membaca sejarah pindaan…</div>';}
 return '<div class="mk7-sectionhead"><strong>Sejarah pindaan (200 rekod terakhir)</strong><button class="mk7-button secondary" id="mk7-reload-audit">Muat semula sejarah</button></div><div class="mk7-eventlist">'+(S.audit.map(r=>{
  let a={},b={};try{a=JSON.parse(r.Sebelum_JSON||'null')||{};b=JSON.parse(r.Selepas_JSON||'null')||{};}catch(_){}
  const changed=Object.keys(b).filter(k=>String(a[k]??'')!==String(b[k]??''));
  const fields=changed.map(k=>'<div><b>'+E(k.replace(/_/g,' '))+'</b> · '+E(a[k]||'—')+' → '+E(b[k]||'—')+'</div>').join('');
  return '<details class="mk7-listitem"><summary><strong>'+E(b.Tajuk||b.Label_Minggu||b.Nama_Cuti||r.ID_Rekod||r.ID_Acara||'Rekod terdahulu')+'</strong><small>'+E(r.Timestamp||'')+' · '+E(r.Oleh||'')+' · '+E(String(r.Status_Batch||'Rekod lama').replace(/_/g,' '))+'</small></summary><div class="mk7-auditfields">'+(fields||E((r.Tarikh_Mula_Lama||'—')+' → '+(r.Tarikh_Mula_Baharu||'—')))+'</div></details>';
 }).join('')||'<div class="mk7-empty">Tiada rekod audit.</div>')+'</div>';
}
// UI2: retain the visible calendar anchor and actual scroll containers on redraw.
let mk7RenderedView='';
function mk7CaptureView(box){
 const view=$('viewV4Calendar');if(!view||view.classList.contains('hidden')||!box.getClientRects().length)return null;
 const scrollers=[];for(let n=box;n;n=n.parentElement){if(n===document.scrollingElement||/auto|scroll/.test(getComputedStyle(n).overflowY))scrollers.push({n,top:n.scrollTop,left:n.scrollLeft});}
 const wrap=box.querySelector('.mk7-tablewrap');
 const viewport=scrollers.find(x=>x.n!==document.scrollingElement&&x.n.scrollHeight>x.n.clientHeight)?.n;
 const top=viewport?Math.max(0,viewport.getBoundingClientRect().top):0;
 const bottom=viewport?Math.min(window.innerHeight,viewport.getBoundingClientRect().bottom):window.innerHeight;
 const nodes=[...box.querySelectorAll('[data-mk7-anchor]')];
 const visible=nodes.filter(n=>{const r=n.getBoundingClientRect();return r.bottom>top&&r.top<bottom;});
 const anchors=visible.map(n=>({id:n.dataset.mk7Anchor,top:n.getBoundingClientRect().top}));
 return {scrollers,viewport,anchors,wrapLeft:wrap?.scrollLeft||0,wrapTop:wrap?.scrollTop||0,open:[...box.querySelectorAll('details[open]')].map(n=>n.dataset.mk7Detail).filter(Boolean)};
}
function mk7RestoreView(box,state){
 if(!state)return;
 for(const n of box.querySelectorAll('details[data-mk7-detail]'))n.open=state.open.includes(n.dataset.mk7Detail);
 const wrap=box.querySelector('.mk7-tablewrap');if(wrap){wrap.scrollLeft=state.wrapLeft;wrap.scrollTop=state.wrapTop;}
 for(const x of state.scrollers){x.n.scrollTop=x.top;x.n.scrollLeft=x.left;}
 const nodes=[...box.querySelectorAll('[data-mk7-anchor]')];
 for(const a of state.anchors){const n=nodes.find(n=>n.dataset.mk7Anchor===a.id);if(!n)continue;
  const scroller=state.viewport||document.scrollingElement;if(scroller)scroller.scrollTop+=n.getBoundingClientRect().top-a.top;break;
 }
}
function render(){
 const box=$('v4CalendarItems');if(!box)return;bar();
 if(!S.ready){box.innerHTML='<div class="mk7-empty">'+(S.loading?'Menyediakan takwim…':'Takwim belum tersedia. Tekan Muat semula.')+'</div>';return;}
 if(S.year!==y()){S.year=y();S.month=null;}
 const viewKey=[S.year,S.tab,S.month||'',S.query,S.kind,S.filterUnit,S.status].join('|');
 const state=mk7RenderedView===viewKey?mk7CaptureView(box):null;
 $('mk7-year').textContent='Sesi '+y();
 document.querySelectorAll('#v5CalendarTabs [data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===S.tab)));
 $('mk7-filters').hidden=!['penuh','aktiviti'].includes(S.tab);
 box.innerHTML=S.tab==='penuh'?calendar():S.tab==='aktiviti'?eventList():S.tab==='minggu'?weeks():S.tab==='cetakan'?printPanel():auditPanel();
 mk7RenderedView=[S.year,S.tab,S.month||'',S.query,S.kind,S.filterUnit,S.status].join('|');
 bar();mk7RestoreView(box,state);
}
window.v4OpenCalendar=function(){showView('viewV4Calendar');restore();render();load();};
window.v4RenderCalendar=function(){if(!$('viewV4Calendar')?.classList.contains('hidden'))render();};
window.v5RenderCalendar=render;
window.v5SwitchCalendarTab=function(t){S.tab=t==='ringkasan'?'aktiviti':t;render();};
window.v4OpenCalendarEditor=(id='',preset={})=>editEvent(id,preset);
window.v5OpenCalendarCell=(date,unit)=>editEvent('',{date,unit});
window.v5EditWeek=date=>editWeek(date);
window.v5ReviseEventDate=id=>editEvent(id);
function setup(){
 if(!$('viewV4Calendar'))return;
 $('mk7-save').addEventListener('click',save);$('mk7-discard').addEventListener('click',discard);$('mk7-refresh').addEventListener('click',()=>load(true));
 $('mk7-import').addEventListener('click',()=>$('mk7-json-file').click());$('mk7-json-file').addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';importFile(f);});$('mk7-export').addEventListener('click',exportFile);
 $('mk7-add').addEventListener('click',()=>editEvent());$('mk7-addweek').addEventListener('click',()=>editWeek());
 $('v4CalendarSearch').addEventListener('input',e=>{S.query=e.target.value;render();});
 $('v4CalendarTypeFilter').addEventListener('change',e=>{S.kind=e.target.value;render();});
 $('mk7-filter-unit').addEventListener('change',e=>{S.filterUnit=e.target.value;render();});
 $('v5CalendarTabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)window.v5SwitchCalendarTab(b.dataset.tab);});
 const box=$('v4CalendarItems');
 box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.mk7Month){S.month=b.dataset.mk7Month;render();}
  else if(b.dataset.mk7Undo){if(!S.saving){S.draft.delete(b.dataset.mk7Undo);S.batch=newBatch();persist();notice('Draf rekod ini diundur. Data rasmi kekal.');render();}}
  else if(b.dataset.mk7Delete)deleteEvent(b.dataset.mk7Delete);
  else if(b.id==='mk7-clean-inactive')cleanInactive();
  else if(b.id==='mk7-upper-title')normalizeTitles();
  else if(b.dataset.mk7Event)editEvent(b.dataset.mk7Event);
  else if(b.dataset.mk7Adddate)editEvent('',{date:b.dataset.mk7Adddate,unit:b.dataset.mk7Unit});
  else if(b.dataset.mk7Weekdate)editWeek(b.dataset.mk7Weekdate);
  else if(b.dataset.mk7Weekid)editWeek('',b.dataset.mk7Weekid);
  else if(b.id==='mk7-generate')generateWeeks();
  else if(b.id==='mk7-print-now')print();
  else if(b.id==='mk7-reload-audit'){S.audit=null;render();}
 });
 box.addEventListener('change',e=>{if(e.target.id==='mk7-filter-status'){S.status=e.target.value;render();}});
}
setup();
})();

;
/* Consolidated from e-ManualPengurusan-V6-Guard.js */
/* SeMAKMUR Manual V6 — audit baca sahaja & simulasi dummy. Desktop only.
 * Menggunakan fiManualRequest melalui postToBackend sedia ada. Tiada request simpan.
 */
(function(){
  'use strict';
  const TESTS={
    RENAME_STAF:'Tukar nama guru yang masih mempunyai jadual',
    EMAIL_DUP:'Cuba daftar e-mel guru yang sudah digunakan',
    STAFF_LEAVE:'Nyahaktif guru yang masih mempunyai jadual',
    EDIT_UNUSED_LOCATION:'Tukar nama bilik yang belum digunakan',
    RENAME_ACTIVE_LOCATION:'Tukar nama kelas yang mempunyai jadual',
    RECODE_SUB:'Ubah kod subjek yang digunakan oleh Generator',
    DISABLE_JK:'Nyahaktif JK yang mempunyai pelantikan',
    STALE_REVISION:'Dua pentadbir menyimpan rekod versi lama',
    GRID_SAME_VERSION:'Tukar jenis slot tanpa versi grid baharu',
    GRID_NEW_VERSION:'Tukar jenis slot dengan versi grid baharu',
    MISSING_MASTER:'Cubaan simpan apabila master gagal dibaca'
  };
  function el(id){return document.getElementById(id)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function alertBox(text,type){return '<div class="mv6-alert mv6-'+type+'">'+esc(text)+'</div>'}
  function badge(status){const t=String(status||'BELUM DISEMAK');return '<span class="mv6-badge mv6-badge-'+(/LULUS|LAYAK/.test(t)?'ok':/AMARAN|PERLU/.test(t)?'warn':/GAGAL|DITOLAK/.test(t)?'bad':'muted')+'">'+esc(t)+'</span>'}
  function setBusy(flag){['mv6BtnHealth','mv6BtnUat'].forEach(id=>{const b=el(id);if(b)b.disabled=flag;});}
  window.v6GuardOpen=function(){
    if(typeof showView!=='function')return;
    showView('viewV6DataGuard');
    const title=el('txtBreadcrumb');if(title)title.textContent='Kesihatan Data & Mod Ujian V6';
    const select=el('mv6Case');
    if(select&&!select.options.length){select.innerHTML=Object.entries(TESTS).map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');}
  };
  window.v6GuardAudit=async function(){
    const output=el('mv6HealthResult');if(!output)return;
    output.innerHTML='<div class="mv6-loading">Memeriksa data pusat sebenar… (baca sahaja)</div>';setBusy(true);
    try{
      const r=await postToBackend({action:'manualV6HealthAudit',data:{}});
      if(r.success!==true)throw Error(r.error||'Audit gagal.');
      const counts=Object.entries(r.counts||{}).map(([name,n])=>'<tr><td>'+esc(name)+'</td><td class="mv6-numeric">'+esc(n===null?'Gagal baca':n)+'</td></tr>').join('');
      const issues=(r.issues||[]).map(item=>'<tr><td>'+badge(item.level)+'</td><td>'+esc(item.sheet)+'</td><td><strong>'+esc(item.code)+'</strong><div>'+esc(item.message)+'</div></td><td>'+esc(item.row||'—')+'</td></tr>').join('');
      output.innerHTML='<div class="mv6-result-head"><div><strong>Audit Data Pusat</strong><small> '+esc(r.generatedAt||'')+' · '+esc(r.version||'')+'</small></div>'+badge(r.status)+'</div>'+
        '<div class="mv6-metrics"><div><strong>'+esc(r.summary?.gagal??0)+'</strong><span>Ralat kritikal</span></div><div><strong>'+esc(r.summary?.amaran??0)+'</strong><span>Amaran</span></div><div><strong>'+esc(r.summary?.semakan??0)+'</strong><span>Helaian disemak</span></div></div>'+
        '<h3>Inventori helaian</h3><div class="mv6-scroll"><table class="mv6-table"><thead><tr><th>Helaian</th><th>Rekod</th></tr></thead><tbody>'+counts+'</tbody></table></div>'+
        '<h3>Penemuan</h3>'+(issues?'<div class="mv6-scroll"><table class="mv6-table"><thead><tr><th>Tahap</th><th>Sumber</th><th>Perkara</th><th>Baris</th></tr></thead><tbody>'+issues+'</tbody></table></div>':alertBox('Tiada masalah dalam skop audit semasa.','ok'))+
        (r.truncated?alertBox('Senarai penemuan dihadkan kepada 200 item.','warn'):'')+
        '<p class="mv6-note">'+esc(r.note||'')+' Audit ini tidak mengubah sebarang data.</p>';
    }catch(e){output.innerHTML=alertBox(e.message||String(e),'bad');}
    finally{setBusy(false);}
  };
  window.v6GuardSimulate=async function(){
    const output=el('mv6UatResult');if(!output)return;
    const caseId=el('mv6Case')?.value||'RENAME_STAF';
    const value=el('mv6Value')?.value||'';
    output.innerHTML='<div class="mv6-loading">Mengesahkan senario menggunakan data dummy…</div>';setBusy(true);
    try{
      const r=await postToBackend({action:'manualV6UatPreview',data:{caseId,newValue:value}});
      if(r.success!==true)throw Error(r.error||'Simulasi gagal.');
      const z=r.result||{},changed=r.change||{};
      const items=(z.affected||[]).map(x=>'<li><b>'+esc(x.module)+'</b> — '+esc(x.reason)+'</li>').join('');
      const issues=(z.issues||[]).map(x=>'<li>'+esc(x)+'</li>').join('');
      const oldValue=z.before&&z.before[changed.field]!==undefined?z.before[changed.field]:'—';
      output.innerHTML='<div class="mv6-result-head"><div><strong>Keputusan Mod Ujian</strong><small> '+esc(TESTS[caseId]||caseId)+'</small></div>'+badge(z.status)+'</div>'+
        '<div class="mv6-demo-grid"><div><small>ID dummy</small><strong>'+esc(changed.id||'—')+'</strong></div><div><small>Medan</small><strong>'+esc(changed.field||'—')+'</strong></div><div><small>Nilai sebelum</small><strong>'+esc(oldValue)+'</strong></div><div><small>Cadangan selepas</small><strong>'+esc(changed.value||'—')+'</strong></div></div>'+
        '<h3>Semakan validasi</h3>'+(issues?'<ul class="mv6-findings">'+issues+'</ul>':alertBox('Semakan lulus dalam data dummy. Ini bukan kelulusan penerbitan rasmi.','ok'))+
        '<h3>Modul yang terlibat</h3>'+(items?'<ul class="mv6-findings">'+items+'</ul>':'<p class="mv6-note">Tiada rujukan aktif dalam data dummy senario ini.</p>')+
        '<p class="mv6-note">'+esc(z.note||'')+' Enjin ini belum disambung kepada proses simpan rasmi.</p>';
    }catch(e){output.innerHTML=alertBox(e.message||String(e),'bad');}
    finally{setBusy(false);}
  };
  window.v6GuardChangeCase=function(){if(el('mv6Value'))el('mv6Value').value='';if(el('mv6UatResult'))el('mv6UatResult').innerHTML='<p class="mv6-note">Klik Uji Perubahan untuk melihat keputusan.</p>';};
})();


;
/* Consolidated from e-ManualPengurusan-V6-Impact.js */
/* V6.1 Fasa 2 — read-only preview against real master + downstream Sheets.
 * All requests use the existing fiManual authorization path. NO SAVE calls.
 */
(function(){
  'use strict';
  const types=[
    ['staf','Master Staf'],['lokasi','Master Kelas / Bilik'],['subjek','Master Subjek'],
    ['jawatankuasa','Master Jawatankuasa'],['minggu','Takwim Minggu'],['acara','Takwim Portal / Cuti']
  ];
  const $=id=>document.getElementById(id);
  const esc=v=>String(v===null||v===undefined?'':v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const s=v=>String(v===null||v===undefined?'':v).trim();
  const box=(txt,kind)=>'<div class="mv6-alert mv6-'+(kind||'warn')+'">'+esc(txt)+'</div>';
  const loading=t=>'<div class="mv6-loading">'+esc(t)+'</div>';
  const statuses={DISEKAT:'bad',TIDAK_DAPAT_SAHKAN:'warn',PERLU_PENYELARASAN:'warn',SELAMAT_DALAM_SKOP:'ok'};
  let opened=false,options=[];
  function busy(flag){['mv6iLoad','mv6iCheck','mv6iEntity','mv6iRecord','mv6iField'].forEach(k=>{const x=$(k);if(x)x.disabled=flag;});}
  function resetResult(){if($('mv6iResult'))$('mv6iResult').innerHTML='<p class="mv6-note">Belum ada pratonton. Tiada data yang akan disimpan.</p>';}
  window.mv6iInit=function(){
    if(opened)return;opened=true;
    const x=$('mv6iEntity');if(!x)return;
    x.innerHTML=types.map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('');
    window.mv6iEntityChange();
  };
  window.mv6iEntityChange=function(){
    options=[];
    if($('mv6iRecord'))$('mv6iRecord').innerHTML='<option value="">Klik Muat Rekod dahulu</option>';
    if($('mv6iField'))$('mv6iField').innerHTML='<option value="">Pilih rekod dahulu</option>';
    if($('mv6iValue'))$('mv6iValue').value='';
    if($('mv6iSource'))$('mv6iSource').textContent='Rekod sebenar belum dimuatkan';
    resetResult();
  };
  window.mv6iLoad=async function(){
    window.mv6iEntityChange();
    const id=s($('mv6iEntity')?.value),out=$('mv6iResult');
    if(!id)return;
    busy(true);if(out)out.innerHTML=loading('Membaca ID dan nama rekod pusat secara selamat…');
    try{
      const r=await postToBackend({action:'manualV6ImpactOptions',data:{entity:id}});
      if(r.success!==true)throw Error(r.error||'Gagal membaca rekod pusat.');
      options=r.options||[];
      if(!options.length)throw Error('Tiada rekod ditemui bagi kategori ini.');
      if($('mv6iRecord'))$('mv6iRecord').innerHTML='<option value="">— Pilih rekod untuk diuji —</option>'+options.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.label)+' ('+esc(o.id)+')</option>').join('');
      if($('mv6iField'))$('mv6iField').innerHTML='<option value="">— Pilih medan —</option>'+(r.fields||[]).map(f=>'<option value="'+esc(f)+'">'+esc(f)+'</option>').join('');
      if($('mv6iSource'))$('mv6iSource').textContent=options.length+' rekod telah dimuatkan · '+s(r.version);
      if(out)out.innerHTML=box('Pilih satu rekod, pilih medan, masukkan nilai CADANGAN dan klik Semak Kesan. Ini tidak mengubah rekod.','ok');
    }catch(err){if(out)out.innerHTML=box(err.message||String(err),'bad');}
    finally{busy(false);}
  };
  window.mv6iCheck=async function(){
    const id=s($('mv6iRecord')?.value),entity=s($('mv6iEntity')?.value),field=s($('mv6iField')?.value),newValue=s($('mv6iValue')?.value);
    const out=$('mv6iResult');if(!out)return;
    if(!id||!field){out.innerHTML=box('Pilih rekod dan medan yang hendak diuji.','warn');return;}
    if(!newValue){out.innerHTML=box('Masukkan nilai baharu untuk pratonton. Tiada data akan disimpan.','warn');return;}
    busy(true);out.innerHTML=loading('Meneliti rujukan Manual, Generator, Tugasan Mingguan dan e-Relief (jika tersedia)…');
    try{
      const r=await postToBackend({action:'manualV6ImpactPreview',data:{entity,id,field,newValue}});
      if(r.success!==true)throw Error(r.error||'Gagal mengesahkan kesan perubahan.');
      const checked=(r.coverage||[]).map(c=>'<tr><td>'+esc(c.module)+'</td><td>'+esc(c.sheet)+'</td><td><span class="mv6i-state '+(c.status==='DIBACA'?'pass':'unknown')+'">'+esc(c.status)+'</span></td><td>'+esc(c.count??c.note??'—')+'</td></tr>').join('');
      const deps=(r.dependencies||[]).map(d=>'<tr><td>'+esc(d.module)+'</td><td>'+esc(d.sheet)+'</td><td>'+esc(d.field)+'</td><td>'+esc(d.count)+'</td><td>'+(d.samples||[]).map(q=>'<div>Baris '+esc(q.row)+' · '+esc(q.reference)+'</div>').join('')+'</td></tr>').join('');
      const issues=(r.problems||[]).map(t=>'<li>'+esc(t)+'</li>').join('');
      const notes=(r.recommendations||[]).map(t=>'<li>'+esc(t)+'</li>').join('');
      const lbl=options.find(o=>o.id===id)?.label||id;
      out.innerHTML='<div class="mv6-result-head"><div><strong>Semakan Kesan Perubahan — DATA SEBENAR</strong><small>'+esc(r.version)+' · BACA SAHAJA · '+esc(lbl)+'</small></div>'+ 
        '<span class="mv6-badge mv6-badge-'+(statuses[r.status]||'muted')+'">'+esc(r.status)+'</span></div>'+
        '<div class="mv6-demo-grid"><div><small>ID rujukan</small><strong>'+esc(id)+'</strong></div><div><small>Medan</small><strong>'+esc(field)+'</strong></div><div><small>Nilai semasa</small><strong>'+esc(r.before)+'</strong></div><div><small>Cadangan (tidak disimpan)</small><strong>'+esc(r.after)+'</strong></div></div>'+
        '<div class="mv6i-summary"><div><strong>'+esc(r.summary?.sourcesChecked??0)+'</strong><small>Sumber dibaca</small></div><div><strong>'+esc(r.summary?.sourcesFailed??0)+'</strong><small>Gagal baca</small></div><div><strong>'+esc(r.summary?.matchedRecords??0)+'</strong><small>Jumlah padanan rujukan</small></div></div>'+
        (issues?'<h3>Halangan / validasi</h3><ul class="mv6-findings">'+issues+'</ul>':'')+
        '<h3>Rujukan ditemui mengikut modul</h3><div class="mv6-scroll"><table class="mv6-table"><thead><tr><th>Modul</th><th>Helaian</th><th>Jenis padanan</th><th>Bil.</th><th>Contoh</th></tr></thead><tbody>'+deps+'</tbody></table></div>'+
        '<h3>Liputan pembacaan</h3><div class="mv6-scroll"><table class="mv6-table"><thead><tr><th>Modul</th><th>Helaian</th><th>Keputusan</th><th>Rekod / sebab</th></tr></thead><tbody>'+checked+'</tbody></table></div>'+
        '<h3>Cadangan pengendalian</h3><ul class="mv6-findings">'+notes+'</ul>'+
        box('PRATONTON SAHAJA. Semakan ini tidak menyimpan perubahan. Firestore dan integrasi yang tidak mempunyai pautan rujukan lengkap belum diperakui.','warn');
    }catch(err){out.innerHTML=box(err.message||String(err),'bad');}
    finally{busy(false);}
  };
  document.addEventListener('DOMContentLoaded',()=>window.mv6iInit());
})();


;
/* Consolidated from e-ManualPengurusan-V6-Perpindahan.js */
/* SeMAKMUR Manual V6.2 desktop — pratonton perpindahan (no writes) */
(function(){
'use strict';
const byId=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.mv62LoadStaff=function(){
  const e=byId('mv62StaffSelect');if(!e)return;
  const list=typeof ALL_STAF!=='undefined'?ALL_STAF:[];
  e.innerHTML='<option value="">-- Pilih staf --</option>'+list.filter(s=>String(s.Status||'Aktif').toLowerCase()==='aktif').map(s=>'<option value="'+esc(s.ID_Staf)+'">'+esc(s.Nama_Penuh)+' · '+esc(s.ID_Staf)+'</option>').join('');
  const date=byId('mv62ExitDate');if(date&&!date.value)date.value=(typeof v5Today==='function'?v5Today():new Date().toISOString().slice(0,10));
};
window.mv62PreviewExit=async function(){
  const out=byId('mv62ExitResult'),button=byId('mv62BtnPreview');
  const id=byId('mv62StaffSelect')?.value,date=byId('mv62ExitDate')?.value;
  if(!out)return;
  if(!id||!date){out.innerHTML='<p class="mv6-alert mv6-warn">Pilih staf dan tarikh akhir bertugas dahulu.</p>';return;}
  button.disabled=true;out.textContent='Membaca pelantikan untuk simulasi…';
  try{
    const r=await postToBackend({action:'manualV62StaffExitPreview',data:{ID_Staf:id,Tarikh_Keluar:date}});
    if(!r?.success)throw new Error(r?.error||'Simulasi gagal.');
    const rows=(r.pelantikan||[]).map(x=>'<tr><td>'+esc(x.Nama_Jawatankuasa)+'</td><td>'+esc(x.Peranan)+'</td><td>'+esc(x.Skop_Tugas_Kelas)+'</td><td>'+esc(x.Tarikh_Tamat_Cadangan||'—')+'</td></tr>').join('');
    out.innerHTML='<div class="mv6-result-head"><div><strong>'+esc(r.Nama_Penuh)+'</strong><small> '+esc(r.ID_Staf)+'</small></div><span class="mv6-badge mv6-badge-'+(r.status==='DISEKAT'?'bad':'ok')+'">'+esc(r.status)+'</span></div>'+
      (r.ralat?'<p class="mv6-alert mv6-bad">'+esc(r.ralat)+'</p>':'<p class="mv6-note">Tarikh akhir: <b>'+esc(r.Tarikh_Akhir)+'</b> · Jawatan kosong mulai <b>'+esc(r.Kosong_Mulai)+'</b> · '+esc(r.bilPelantikan)+' pelantikan</p>')+
      (rows?'<div class="mv6-scroll"><table class="mv6-table"><thead><tr><th>Jawatankuasa</th><th>Peranan</th><th>Skop</th><th>Tamat (cadangan)</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="mv6-note">Tiada pelantikan Aktif ditemui bagi staf ini.</p>')+
      '<p class="mv6-note">'+esc(r.nota)+'</p>';
  }catch(e){out.innerHTML='<p class="mv6-alert mv6-bad">'+esc(e.message||e)+'</p>';}
  finally{button.disabled=false;}
};
})();



// BB-0039: prevent an unsaved subcommittee edit being mistaken for another session.
document.addEventListener('input',e=>{if(e.target.closest?.('#viewSubJkDetail')&&e.target.matches('input,select')&&!e.target.matches('[data-ajk-search]')&&!e.target.closest('[data-v8-analysis]'))markManualV3Dirty();});
document.addEventListener('change',e=>{if(e.target.closest?.('#viewSubJkDetail')&&e.target.matches('input,select')&&!e.target.closest('[data-v8-analysis]'))markManualV3Dirty();});

// ============================================================================
// V8.0 / BB-0055 — workspace snapshot, live assignment inspector and UI system.
// All reads use the existing authenticated transport. No browser persistence.
// ============================================================================
const V8_CACHE=new Map(),V8_ORIGINAL_POST=window.postToBackend;
let V8_AUX={year:'',calendar:null,images:null},V8_EPOCH=0,V8_LOAD_SEQ=0,V8_FOCUS='',V8_PICKER=null,V8_FRAME=0,V8_DRAWER_RETURN=null,V8_DEFAULT_DATES=null;
let V81_OPEN=false,V81_LOCKED=false,V81_MODE='duties',V81_SCOPE='';
let V82_PRINT_YEAR='',V82_PRINT_ID='';
const V8_CLASSES=['INDUK','KETUA','SU','AJK','KHAS','LAIN'];
const V8_LABELS=['Induk','Ketua','SU','AJK','Tugas khas','Lain-lain'];
const V8_SELECTS='[data-officer-select],[data-ajk-select],[data-induk-officer-select]';
const v8El=id=>document.getElementById(id);
const v8Norm=v=>String(v??'').trim().replace(/\s+/g,' ').toLowerCase();
const v8Key=(kind,year,date='')=>JSON.stringify([kind,year,date]);
function v8Dates(year){
 const now=manualV3LocalToday_();
 return {stats:v737StatsDate(year),merit:now.slice(0,4)===year?now:year+'-12-31'};
}
function v8Defaults(year){
 const dates=v8Dates(year);return V8_DEFAULT_DATES?.year===year&&V8_DEFAULT_DATES.stats===dates.stats&&V8_DEFAULT_DATES.merit===dates.merit?V8_DEFAULT_DATES:dates;
}
function v8CacheEntry(kind,year,date=''){return V8_CACHE.get(v8Key(kind,year,date));}
function v8Value(kind,year,date=''){return v8CacheEntry(kind,year,date)?.value||null;}
function v8Invalidate(){
 V8_EPOCH++;V737_STATS_REQ++;V8_MERIT_REQ++;V8_CACHE.clear();V8_DEFAULT_DATES=null;V737_STATS=null;V6_MERIT_PREVIEW=null;
 mpRenderAuditWorkload();
 if(v8Visible('viewStatistikJawatan')){v8El('v737StatsResult').textContent='Menyediakan semula statistik rasmi…';v8El('v737StatsCsv').disabled=true;}
 if(v8Visible('viewMeritPelantikan'))v8El('v6MeritReport').textContent='Menyediakan semula pengiraan merit…';
 if(v8Visible('viewV82TeacherPrint'))v82RenderTeacherPrint();
}
function v8Read(kind,year,date='',force=false){
 const key=v8Key(kind,year,date),old=V8_CACHE.get(key);
 if(old&&(old.pending||(!force&&(kind==='rules'||Date.now()-(old.loadedAt||0)<90000))))return old.promise;
 const epoch=V8_EPOCH,entry={pending:true,value:null,error:'',promise:null};
 V8_CACHE.set(key,entry);
 const payload=kind==='rules'?{action:'manualV6MeritRead',data:{}}:{action:'manualV6MeritPreview',data:{sesi:year,tarikh:date,...(kind==='stats'?{mode:'STATISTIK_JAWATAN',includeSections:true,includeGroupMembers:true}:{})}};
 entry.promise=(async()=>{
   try{
     const r=await V8_ORIGINAL_POST(payload);
     if(!r?.success)throw Error(r?.error||'Bacaan data gagal.');
     if(kind==='rules'&&!Array.isArray(r.data))throw Error('Tetapan merit tidak lengkap.');
     if(kind!=='rules'&&(r.roleExclusionSchema!==1||r.aliasSchema!==1||r.sesi!==year||r.tarikh!==date||!Array.isArray(r.ranking)))throw Error('Keputusan tidak sepadan dengan sesi atau tarikh.');
     if(kind==='stats'&&(r.statsSchema!==1||r.hierarchySchema!==1||r.compactSchema!==1||!r.sectionAudit||!Array.isArray(r.compactClasses)||!r.groupMembers||!r.effectiveGroupMembers))throw Error('Backend Smart Dynamic Role Exclusion belum diterbitkan. Deploy UAT versi sepadan.');
     if(epoch===V8_EPOCH&&V8_CACHE.get(key)===entry){entry.value=r;entry.loadedAt=Date.now();entry.error='';if(kind==='stats'&&year===manualV3Year()&&date===v8Defaults(year).stats)mpRenderAuditWorkload(r);}
   }catch(e){if(epoch===V8_EPOCH&&V8_CACHE.get(key)===entry)entry.error=String(e.message||e);}
   finally{entry.pending=false;}
   return entry;
 })();
 return entry.promise;
}
function v8Status(){
 const year=manualV3Year(),dates=v8Defaults(year),keys=[['stats',dates.stats],['rules',''],['merit',dates.merit]];
 const entries=keys.map(([k,d])=>v8CacheEntry(k,year,d));
 const el=v8El('v8DataStatus');if(!el)return;
 const ready=entries.filter(x=>x?.value).length,partial=entries.some(x=>x?.value?.lengkap===false||x?.value?.groupMembers?.lengkap===false||x?.value?.sectionAudit?.success===false)||(V8_AUX.year===year&&(V8_AUX.calendar===false||V8_AUX.images===false));
 const pending=entries.some(x=>x?.pending)||(V8_AUX.year===year&&(V8_AUX.calendar==='pending'||V8_AUX.images==='pending'));
 el.dataset.status=pending?'pending':ready===3&&!partial?'ok':'partial';
 el.textContent=pending?'Menyediakan statistik & merit…':ready===3?(partial?'Data sedia · semakan separa':'Data sedia'):'Data sedia '+ready+'/3 · muat semula';
 el.title='Klik untuk muat semula data rasmi sesi. '+[...entries.map((x,i)=>x?.error?keys[i][0]+': '+x.error:''),V8_AUX.year===year&&V8_AUX.calendar===false?'Takwim belum disahkan.':'',V8_AUX.year===year&&V8_AUX.images===false?'Sebahagian aset buku belum dimuatkan.':''].filter(Boolean).join(' | ');
}
window.v8PreloadWorkspace=async function(year,reset=false,master=false){
 if(reset)v8Invalidate();
 const seq=++V8_LOAD_SEQ,dates=v8Dates(year);
 V8_DEFAULT_DATES={year,...dates};
 const waits=[v8Read('stats',year,dates.stats),v8Read('rules',year),v8Read('merit',year,dates.merit)];
 // Keep the currently requested custom date after a settings mutation.
 for(const [kind,id,view] of [['stats','v737StatsDate','viewStatistikJawatan'],['merit','v6MeritDate','viewMeritPelantikan']]){
   const date=v8El(id)?.value;
   if(v8Visible(view)&&date?.slice(0,4)===year&&date!==dates[kind])waits.push(v8Read(kind,year,date));
 }
 if(master){
   const aux=V8_AUX={year,calendar:'pending',images:'pending'};
   waits.push(Promise.resolve().then(()=>window.v8CalendarPreload()).then(ok=>{aux.calendar=ok===true;},()=>{aux.calendar=false;}));
   waits.push(v8PreloadImages(year).then(ok=>{aux.images=ok;},()=>{aux.images=false;}));
 }
 v8Status();
 await Promise.allSettled(waits);
 if(seq!==V8_LOAD_SEQ||manualV3Year()!==year)return;
 v8Status();v8ScheduleUI();
 if(v8Visible('viewStatistikJawatan')&&v8El('v737StatsDate')?.value.slice(0,4)===year)v8DisplayStats();
};
async function v8PreloadImages(year){
 const ids=[...new Set((ALL_BUKU||[]).filter(r=>String(r.Tahun)===year).flatMap(r=>v6BookBlocks(r).map(b=>b.assetId)).filter(Boolean))];
 const missing=ids.filter(id=>!V6_IMAGE_CACHE[id]);
 for(let i=0;i<missing.length;i+=8){
   if(manualV3Year()!==year)return false;
   await Promise.allSettled([missing.slice(i,i+4),missing.slice(i+4,i+8)].filter(a=>a.length).map(a=>v6FetchImages(a)));
 }
 return ids.every(id=>!!V6_IMAGE_CACHE[id]);
}
function v8GroupRead(payload){
 const data=payload.data||{},year=manualV3Year(),r=v8Stats(),gm=r?.groupMembers;
 if(!gm||data.sesi!==year||data.tarikh!==gm.tarikh||MANUAL73_LOADED_YEAR!==year||Date.now()-(v8CacheEntry('stats',year,gm.tarikh)?.loadedAt||0)>90000)return null;
 const group=id=>ALL_DYNAMIC_GROUPS.find(g=>String(g.ID_Kumpulan)===id);
 if(payload.action==='fiDynamicPreview'){
   if(data.draft)return null;
   const id=String(data.id||'');
   if(gm.failed?.[id])return {success:false,error:gm.failed[id]+' Klik status Data di header untuk semak semula sumber rasmi.'};
   if(!Array.isArray(gm.resolved?.[id]))return null;
   const members=gm.resolved[id].map(id=>ALL_STAF.find(x=>x.ID_Staf===id)).filter(Boolean).map(s=>({ID_Staf:s.ID_Staf,Nama_Penuh:s.Nama_Penuh,Kategori_Staf:s.Kategori_Staf})).sort((a,b)=>a.Nama_Penuh.localeCompare(b.Nama_Penuh,'ms'));
   return {success:true,id,sesi:year,tarikh:data.tarikh,jumlah:members.length,members,rasmi:true,catatan:['Prasedia daripada semakan rasmi sesi pada tarikh rujukan.']};
 }
 if(payload.action==='fiDynamicProfile'){
   const rows=manualV3CurrentRoles().filter(p=>{
     if(!/^GRP\d{3,}$/.test(String(p.ID_Staf))||v8Norm(p.Status)!=='aktif')return false;
     const start=p.Tarikh_Mula_Normal||manual72aDate(p.Tarikh_Mula),end=manual72aDate(p.Tarikh_Tamat);
     return (!p.Tarikh_Mula||start)&&(!p.Tarikh_Tamat||end)&&(!start||start<=data.tarikh)&&(!end||end>=data.tarikh);
   });
   const unique=new Map(),pending=new Map();
   for(const p of rows){
     const id=String(p.ID_Staf);
     if(gm.failed?.[id]||!Array.isArray(gm.resolved?.[id]))pending.set(id,gm.failed?.[id]||gm.error||'Keahlian belum dapat disahkan.');
     const effective=r.effectiveGroupMembers?.[String(p.ID_Peranan)];
     if(!effective||effective.id!==id||effective.ref!==data.tarikh||!effective.complete)return null;
     if(!effective.members.includes(data.idStaf))continue;
     const key=[p.Kategori_Pengurusan,p.JK_Induk,p.Nama_Jawatankuasa,p.Peranan,p.Skop_Tugas_Kelas].map(v8Norm).join('|');
     if(!unique.has(key))unique.set(key,{Nama_Jawatankuasa:p.Nama_Jawatankuasa,Kategori_Pengurusan:p.Kategori_Pengurusan,JK_Induk:p.JK_Induk,Peranan:p.Peranan,Skop_Tugas_Kelas:p.Skop_Tugas_Kelas,kumpulan:[]});
     const entry=unique.get(key);if(!entry.kumpulan.some(g=>g.id===id))entry.kumpulan.push({id,nama:group(id)?.Nama_Kumpulan||id,belumRasmi:!!gm.failed?.[id]});
   }
   return {success:true,roleExclusionSchema:1,tarikh:data.tarikh,peranan:[...unique.values()],pending:[...pending].map(([id,error])=>({id,error})),catatan:[]};
 }
 return null;
}
window.postToBackend=async function(payload){
 const year=manualV3Year();
 const cached=['fiDynamicPreview','fiDynamicProfile'].includes(payload.action)?v8GroupRead(payload):null;
 if(cached)return cached;
 const r=await V8_ORIGINAL_POST(payload);
 if(!r?.success||manualV3Year()!==year)return r;
 // All ordinary master saves reload through fetchMasterStafData. The few
 // editors that update locally refresh the analytics snapshot here instead.
 const action=String(payload.action||'');
 const localRefresh=/^(fiDynamic(?:Setup|Save|Delete)|manualV6Merit(?:Init|Save|Delete)|saveManualV4Section|saveManualV5SectionOrder|manualCalendar7Batch)$/;
 if(action==='fiDynamicSave'&&payload.data?.bulkSubjects===true){
   v8Invalidate();v8Status();
 }else if(localRefresh.test(action)){
   try{await window.v8PreloadWorkspace(year,true);}catch(e){console.warn('[Manual V8] Snapshot refresh:',e);}
 }else if(action!=='saveManualV5Book'&&/^(save|delete|update|manualV62StaffExitCommit)/i.test(action)){
   v8Invalidate();v8Status();
   // These existing handlers normally re-fetch master; the asynchronous
   // result is guarded by epoch/session and discarded when that happens.
   if(!['savePerananStafV2','saveMasterStafV2','saveMasterJawatankuasaV2','deleteMasterJawatankuasaV2','saveManualV4Catalog','saveManualV4JkOrder','saveManualV4Group','saveManualV4Calendar','saveManualV5Week'].includes(action)){
     window.v8PreloadWorkspace(year,false).catch(e=>console.warn('[Manual V8]',e));
   }
 }
 return r;
};
window.v8RefreshWorkspace=async function(){
 if(MANUAL_V3_DIRTY){Swal.fire('Draf belum disimpan','Simpan atau batalkan draf dahulu sebelum muat semula data rasmi.','info');return;}
 const status=v8El('v8DataStatus');if(status)status.disabled=true;
 try{if(await fetchMasterStafData()){
   if(v8Visible('viewStatistikJawatan'))v8DisplayStats();
   else if(v8Visible('viewMeritPelantikan'))await v6MeritLoad();
   else if(v8Visible('viewSubJkDetail'))openSubJkDetail(activeCategoryInduk,activeSubJkName);
   else if(v8Visible('viewIndukOverview'))openIndukOverview(activeCategoryInduk);
 }}finally{if(status)status.disabled=false;}
};
function v8Visible(id){const el=v8El(id);return !!el&&!el.classList.contains('hidden');}
function v8EntryText(entry){return entry?.error?'Gagal prasedia: '+entry.error+'. Klik Muat semula / Kira untuk mencuba lagi.':entry?.pending?'Data sedang diprasediakan.':'Tarikh ini belum diprasediakan. Klik Kira untuk mendapatkan data.';}
function v8ApplyStats(entry,year,date,request){
 if(request!==V737_STATS_REQ||manualV3Year()!==year||v737StatsEl('v737StatsDate').value!==date)return;
 V737_STATS=entry?.value||null;
 v737StatsEl('v737StatsCsv').disabled=!V737_STATS;
 v737StatsEl('v737StatsRefresh').disabled=false;
 if(!V737_STATS){v737StatsEl('v737StatsResult').textContent=v8EntryText(entry);return;}
 const selector=v737StatsEl('v737StatsUnit'),selected=selector.value;
 selector.innerHTML='<option value="">Keseluruhan sekolah</option>'+V737_STATS.units.map(u=>'<option value="'+v6Esc(u)+'">'+v6Esc(u)+'</option>').join('');
 selector.value=V737_STATS.units.includes(selected)?selected:'';
 v739SyncStatsControls_(V737_STATS);v737StatsRender();
}
function v8DisplayStats(force=false,allowFetch=false){
 const year=manualV3Year(),date=v737StatsEl('v737StatsDate').value,request=++V737_STATS_REQ;
 if(!date||date.slice(0,4)!==year){
   V737_STATS=null;v737StatsEl('v737StatsRefresh').disabled=false;v737StatsEl('v737StatsCsv').disabled=true;v737StatsEl('v737StatsResult').textContent='Pilih tarikh rujukan dalam sesi '+year+'.';return;
 }
 const entry=v8CacheEntry('stats',year,date);
 if(!force&&entry?.value&&(!allowFetch||Date.now()-(entry.loadedAt||0)<90000)){v8ApplyStats(entry,year,date,request);return;}
 if(!allowFetch&&!entry?.pending){v8ApplyStats(entry,year,date,request);return;}
 V737_STATS=null;v737StatsEl('v737StatsCsv').disabled=true;v737StatsEl('v737StatsRefresh').disabled=true;
 v737StatsEl('v737StatsResult').textContent='Menyemak data rasmi bagi '+date+'…';
 return v8Read('stats',year,date,force).then(result=>{v8ApplyStats(result,year,date,request);v8Status();v8ScheduleUI();});
}
window.v737OpenStats=function(evt=null){
 showView('viewStatistikJawatan',evt);
 const year=manualV3Year(),date=v737StatsEl('v737StatsDate');
 date.min=year+'-01-01';date.max=year+'-12-31';date.value=v8Defaults(year).stats;
 v737StatsEl('v737StatsSearch').value='';v737StatsEl('v737StatsUnit').value='';V7311_SECTION_ID='';V7311_SECTION_FILTER='all';
 for(const [id,val] of [['v739StatsView','hierarchy'],['v739StatsSort','JK_TOTAL'],['v739StatsFilter','all']]){const el=v737StatsEl(id);if(el)el.value=val;}
 return v8DisplayStats(false,true);
};
window.v737StatsInvalidate=()=>v8DisplayStats();
window.v737StatsLoad=()=>v8DisplayStats(true,true);
let V8_MERIT_REQ=0;
function v8RenderMeritRules(entry){
 const box=v8El('v6MeritRules'),save=v8El('v8MeritSave');if(save)save.disabled=!entry?.value;if(!entry?.value){
   V6_MERIT_RULES=[];V6_MERIT_SETUP=false;
   if(box)box.textContent=v8EntryText(entry);
   if(v8El('v6MeritInitBtn'))v8El('v6MeritInitBtn').classList.add('hidden');
   v8El('v6MeritDraftWarning')?.classList.add('hidden');
   return;
 }
 V6_MERIT_RULES=entry.value.data;V6_MERIT_SETUP=!!entry.value.setup;v6MeritRenderRules();v6MeritNew();
}
function v8DisplayMerit(force=false,allowFetch=false){
 const year=manualV3Year(),date=v8El('v6MeritDate').value,req=++V8_MERIT_REQ;
 const out=v8El('v6MeritReport');
 if(!date||date.slice(0,4)!==year){V6_MERIT_PREVIEW=null;out.textContent='Pilih tarikh dalam sesi '+year+'.';return;}
 const apply=entry=>{
   if(req!==V8_MERIT_REQ||year!==manualV3Year()||v8El('v6MeritDate').value!==date)return;
   V6_MERIT_PREVIEW=entry?.value||null;
   if(V6_MERIT_PREVIEW)v6MeritRenderReport();else out.textContent=v8EntryText(entry);
 };
 const entry=v8CacheEntry('merit',year,date);
 if(!force&&entry?.value&&(!allowFetch||Date.now()-(entry.loadedAt||0)<90000)){apply(entry);return;}
 if(!allowFetch&&!entry?.pending){apply(entry);return;}
 V6_MERIT_PREVIEW=null;out.textContent='Menyemak mata rasmi bagi '+date+'…';
 return v8Read('merit',year,date,force).then(r=>{apply(r);v8Status();v8ScheduleUI();});
}
window.v6MeritLoad=async function(){
 const year=manualV3Year(),entry=v8CacheEntry('rules',year);
 if(entry?.pending)await entry.promise;
 if(year!==manualV3Year())return;
 v8RenderMeritRules(v8CacheEntry('rules',year));return v8DisplayMerit(false,true);
};
window.v6OpenMerit=function(){
 showView('viewMeritPelantikan');
 const year=manualV3Year(),input=v8El('v6MeritDate');
 input.min=year+'-01-01';input.max=year+'-12-31';input.value=v8Defaults(year).merit;
 return v6MeritLoad();
};
window.v6MeritPreview=()=>v8DisplayMerit(false,true);
window.v8ReloadMerit=async function(){
 const year=manualV3Year(),date=v8El('v6MeritDate').value;
 await Promise.all([v8Read('rules',year,'',true),v8Read('merit',year,date,true)]);
 if(year===manualV3Year())await v6MeritLoad();
 v8Status();v8ScheduleUI();
};
function v8Stats(){const y=manualV3Year();return v8Value('stats',y,v8Defaults(y).stats);}
function v8Merit(){const y=manualV3Year();return v8Value('merit',y,v8Defaults(y).merit);}
function v8Class(role,jk){
 const v=v8Norm(role).replace(/\b(?:s\.u\.?|s\/u|su\.)(?=\s|$)/g,'su').replace(/\b(?:setia usaha|setiauasaha)\b/g,'setiausaha').replace(/\bpen\.(?=\s|$)/g,'penolong');
 if(/^(?:jk|jawatankuasa) induk(?:\s|$)/.test(v8Norm(jk)))return 'INDUK';
 if(/^(?:ajk|ahli jawatankuasa)(?:\s|$)/.test(v)||/^ajk[0-9]+$/.test(v))return 'AJK';
 if(/^(?:(?:naib|penolong|timbalan)\s+)?(?:setiausaha|su)(?:\s|$)|^(?:penolong (?:ketua )?jurulatih|penolong (?:ketua )?rumah sukan|penolong ketua guru)(?:\s|$)/.test(v))return 'SU';
 if(/^(?:penyelaras|ketua|jurulatih)(?:\s|$)/.test(v))return 'KETUA';
 return 'LAIN';
}
function v8Counts(duties){const counts=Object.fromEntries(V8_CLASSES.map(k=>[k,0]));for(const d of duties)counts[V8_CLASSES.includes(d.kelasRingkas)?d.kelasRingkas:'LAIN']++;return counts;}
function v8Context(){
 const induk=v8Visible('viewIndukOverview'),sub=v8Visible('viewSubJkDetail');
 if(!induk&&!sub)return null;
 const jk=induk?'JK Induk '+activeCategoryInduk:activeSubJkName,unit=activeCategoryInduk;
 const edit=v8Visible(induk?'v5CancelIndukBtn':'v5SubCancelBtn'),draft=[];
 if(edit){
   const add=(row,id,title,portfolio)=>{
     if(!id||!title||manual731AutoRole(title))return;
     draft.push({id,jawatan:title,portfolio,original:row._manual731Original||null});
   };
   if(induk){for(const row of document.querySelectorAll('#containerIndukCustomOfficers > div')){
     add(row,row.querySelector('[data-induk-officer-select]')?.value,row.querySelector('[data-induk-officer-title]')?.value.trim(),row._manual731Original?.Skop_Tugas_Kelas||jk);
   }}else{
     for(const row of document.querySelectorAll('#containerCustomOfficers > div'))add(row,row.querySelector('[data-officer-select]')?.value,row.querySelector('[data-officer-title]')?.value.trim(),row.querySelector('[data-officer-portfolio]')?.value.trim()||'');
     for(const row of document.querySelectorAll('#containerAjkRows > div'))add(row,row.querySelector('[data-ajk-select]')?.value,row._manual731Original?.Peranan||(/^\s*(?:(?:jawatankuasa|jk)\s+)?panitia\b/i.test(jk)?'AJK Panitia':'AJK'),row.querySelector('[data-ajk-tugas-khas]')?.value.trim()||'');
   }
 }
 return {induk,jk,unit,edit,draft};
}
function mpDraftGroupMembers(ctx,gm,row){
 const raw=gm?.resolved?.[row.id];if(!Array.isArray(raw)||gm.failed?.[row.id])return null;
 if(!mpAjk(row.jawatan))return raw;
 const blocked=new Set(['Guru Besar','GPK Pentadbiran','GPK Hal Ehwal Murid','GPK Ko Kurikulum'].map(c=>v5AdminByCategory(c)?.ID_Staf).filter(Boolean));
 for(const other of ctx.draft){
   if(other===row)continue;
   if(!/^GRP\d{3,}$/.test(other.id)){blocked.add(other.id);continue;}
   if(!mpAjk(other.jawatan)||ctx.draft.indexOf(other)<ctx.draft.indexOf(row)){
     if(!Array.isArray(gm?.resolved?.[other.id])||gm.failed?.[other.id])return null;
     gm.resolved[other.id].forEach(id=>blocked.add(id));
   }
 }
 return raw.filter(id=>!blocked.has(id));
}
function v8DutyKey(d){return JSON.stringify([d.unit,d.jawatankuasa,d.jawatan,d.portfolio].map(v8Norm));}
function v8Project(g,r,ctx){
 const base=g.peranan||[];
 if(!ctx?.edit)return {duties:base,partial:!r.lengkap,approx:false,changed:false};
 const same=d=>v8Norm(d.jawatankuasa)===v8Norm(ctx.jk)&&v8Norm(d.unit)===v8Norm(ctx.unit);
 const duties=base.filter(d=>!same(d)||manual731AutoRole(d.jawatan));
 const gm=r.groupMembers,keys=new Set(duties.map(v8DutyKey));
 let partial=!r.lengkap,approx=false,changed=false;
 for(const row of ctx.draft){
   const id=row.id,original=row.original,group=/^GRP\d{3,}$/.test(id);
   const unchanged=original&&String(original.ID_Staf)===id&&original.Peranan===row.jawatan&&String(original.Skop_Tugas_Kelas||'')===row.portfolio;
   let member=id===g.ID_Staf;
   if(group){
      const effective=mpDraftGroupMembers(ctx,gm,row);
      member=effective?.includes(g.ID_Staf)||false;approx=true;
      if(!effective)partial=true;
      if(gm?.failed?.[id]||gm?.error)partial=true;
   }
   if(!member)continue;
   const d={unit:ctx.unit,jawatankuasa:ctx.jk,jawatan:row.jawatan,portfolio:row.portfolio,kelasRingkas:v8Class(row.jawatan,ctx.jk),individu:!group,kumpulan:group?[id]:[]};
   const key=v8DutyKey(d);
   if(!keys.has(key)){keys.add(key);duties.push(d);}
 }
 const originalKeys=new Set(base.map(v8DutyKey));
 changed=keys.size!==originalKeys.size||[...keys].some(k=>!originalKeys.has(k));
 return {duties,partial,approx,changed};
}
function v8Metrics(g,ctx,r=v8Stats()){
 const p=v8Project(g,r,ctx),counts=v8Counts(p.duties),official=v8Counts(g.peranan||[]),unitTotal=p.duties.filter(d=>v8Norm(d.unit)===v8Norm(ctx?.unit)).length;
 return {...p,counts,official,unitTotal,total:p.duties.length,leaders:counts.INDUK+counts.KETUA+counts.SU,merit:v8Merit()?.ranking.find(x=>x.ID_Staf===g.ID_Staf)};
}
function v8Prefix(m){return m.approx?'≈ ':m.partial?'≥ ':'';}
function v8Tiny(m){return v8Prefix(m)+'I'+m.counts.INDUK+' K'+m.counts.KETUA+' S'+m.counts.SU+' A'+m.counts.AJK;}
function v8Warnings(g,m,r,ctx){
 const alerts=[];
 if(m.counts.KETUA&&m.counts.SU)alerts.push('Memegang Ketua dan SU dalam agihan sekolah.');
 const local=m.duties.filter(d=>v8Norm(d.jawatankuasa)===v8Norm(ctx?.jk)&&v8Norm(d.unit)===v8Norm(ctx?.unit));
 if(local.length>1)alerts.push('Lebih daripada satu pengisian dikesan dalam JK semasa.');
 const sec=r.sectionAudit?.sections?.find(s=>v8Norm(s.unit)===v8Norm(ctx?.unit)&&s.committees?.some(j=>v8Norm(j.nama)===v8Norm(ctx?.jk)));
 if(sec){
   const names=new Set(sec.committees.map(j=>v8Norm(j.nama)));
   const jks=[...new Set(m.duties.filter(d=>v8Norm(d.unit)===v8Norm(ctx.unit)&&names.has(v8Norm(d.jawatankuasa))).map(d=>d.jawatankuasa))];
   if(jks.length>1)alerts.push('Semak pertindihan dalam '+sec.nama+': '+jks.join(' · '));
 }
 return alerts;
}
// BB-0056: non-modal, unit-first assignment popup. No new data reads.
function v81Scope(ctx){return JSON.stringify([manualV3Year(),ctx.induk,ctx.unit,ctx.jk]);}
function v81HidePanels(){
 for(const [id,view] of [['v8IndukInspector','viewIndukOverview'],['v8SubInspector','viewSubJkDetail']]){
   const box=v8El(id),root=v8El(view);
   if(box){box.hidden=true;box.innerHTML='';box._v81Markup='';}
   if(root)root.dataset.v81Locked='false';
 }
}
function v81ClosePopup(){
 V81_OPEN=false;V81_LOCKED=false;V81_MODE='duties';V81_SCOPE='';V8_FOCUS='';v81HidePanels();
}
function v81SelectTeacher(id){
 const ctx=v8Context();if(!ctx?.edit)return;
 const r=v8Stats();
 if(!id||!((r?.ranking||[]).some(g=>g.ID_Staf===id)||ALL_STAF.some(g=>g.ID_Staf===id))){
   if(!V81_LOCKED)v81ClosePopup();return;
 }
 if(V81_SCOPE!==v81Scope(ctx))v81ClosePopup();
 V8_FOCUS=id;V81_OPEN=true;V81_SCOPE=v81Scope(ctx);V81_MODE='duties';v8Inspector();
}
window.v81ClosePopup=v81ClosePopup;
window.v81ToggleLock=function(){if(!V81_OPEN)return;V81_LOCKED=!V81_LOCKED;v8Inspector();};
window.v81SetMode=function(mode){if(!V81_OPEN)return;V81_MODE=mode==='stats'?'stats':'duties';v8Inspector();};
function v81Warnings(g,m,r,ctx,mode){
 const E=v6Esc,items=[];
 if(m.partial)items.push(['Kiraan minimum','Sebahagian sumber rasmi belum dapat disahkan.']);
 if(m.approx)items.push(['Anggaran draf','Keahlian kumpulan draf dianggarkan daripada snapshot rasmi.']);
 for(const w of v8Warnings(g,m,r,ctx)){
   if(w.startsWith('Memegang Ketua')){if(mode==='stats')items.push(['Ketua + SU',w]);}
   else if(w.startsWith('Lebih daripada'))items.push(['Pertindihan JK',w]);
   else items.push(['Pertindihan seksyen',w]);
 }
 return items.length?'<div class="v81-warnings">'+items.map(([label,detail])=>'<span title="'+E(detail)+'">'+E(label)+'</span>').join('')+'</div>':'';
}
function v81RoleGroups(duties,officialKeys=null){
 const E=v6Esc;
 return V8_CLASSES.map((k,i)=>{
   const rows=duties.filter(d=>(V8_CLASSES.includes(d.kelasRingkas)?d.kelasRingkas:'LAIN')===k)
     .sort((a,b)=>String(a.jawatankuasa||'').localeCompare(String(b.jawatankuasa||''),'ms')||String(a.jawatan||'').localeCompare(String(b.jawatan||''),'ms')||String(a.portfolio||'').localeCompare(String(b.portfolio||''),'ms'));
   if(!rows.length)return '';
   return '<section class="v81-role-group"><h4>'+E(V8_LABELS[i])+' <span>'+rows.length+'</span></h4><ul>'+rows.map(d=>'<li><div><b>'+E(d.jawatan)+'</b>'+(officialKeys&&!officialKeys.has(v8DutyKey(d))?'<span class="v81-draft">Draf</span>':'')+'</div><span>'+E(d.jawatankuasa)+'</span>'+(d.portfolio?'<small>'+E(d.portfolio)+'</small>':'')+'</li>').join('')+'</ul></section>';
 }).join('');
}
function v81UnitDuties(g,r,ctx,m){
 const E=v6Esc,unit=ctx?.unit||'',duties=m.duties.filter(d=>v8Norm(d.unit)===v8Norm(unit)),prefix=v8Prefix(m);
 const officialKeys=new Set((g.peranan||[]).map(v8DutyKey));
 const groups=v81RoleGroups(duties,officialKeys);
 return '<div class="v81-summary"><span>'+E(unit)+'</span><b>'+E(prefix+duties.length)+' <small>jawatan</small></b></div>'+
   v81Warnings(g,m,r,ctx,'duties')+
   (groups||'<p class="v81-empty">'+(m.partial||m.approx?'Tiada jawatan disahkan':'Tiada jawatan dalam unit ini')+'</p>');
}
function v81Statistics(g,r,ctx,m){
 const E=v6Esc,merit=v8Merit(),official=m.merit,counts=m.counts;
 const units=new Map();for(const u of r.units||[])units.set(u,0);
 for(const d of m.duties)units.set(d.unit,(units.get(d.unit)||0)+1);
 return '<div class="v81-summary"><span>Keseluruhan sekolah</span><b>'+E(v8Prefix(m)+m.total)+' <small>jawatan</small></b></div>'+
   '<div class="v8-metric-grid">'+V8_CLASSES.map((k,i)=>'<div><small>'+E(V8_LABELS[i])+'</small><b>'+E(v8Prefix(m)+counts[k])+'</b>'+(m.changed&&m.official[k]!==counts[k]?'<span>Rasmi '+m.official[k]+'</span>':'')+'</div>').join('')+'</div>'+
   '<div class="v81-unit-totals">'+[...units].map(([unit,count])=>'<div><span>'+E(unit)+'</span><b>'+E(v8Prefix(m)+count)+'</b></div>').join('')+'</div>'+
   '<div class="v8-merit-line"><span>Merit '+(merit?.berasaskanCadangan?'cadangan':'rasmi')+'<small>'+E(merit?.tarikh||'Belum disahkan')+'</small></span><b>'+E(official?((official.belumBermata||merit?.catatan?.length)?'≥ ':'')+official.mataMerit:'—')+'</b></div>'+
   v81Warnings(g,m,r,ctx,'stats');
}
function v81TeacherBody(g,r,ctx,mode){
 const m=v8Metrics(g,ctx,r);
 return '<div class="v81-ref">'+v6Esc(r.sesi+' · '+r.tarikh)+(m.changed?' <span class="v81-draft">Draf</span>':'')+'</div>'+
   (mode==='stats'?v81Statistics(g,r,ctx,m):v81UnitDuties(g,r,ctx,m));
}
function v8Inspector(){
 const ctx=v8Context();
 if(!ctx?.edit||!V81_OPEN||!V8_FOCUS||V81_SCOPE!==v81Scope(ctx)){if(V81_OPEN||V81_LOCKED)v81ClosePopup();return;}
 const box=v8El(ctx.induk?'v8IndukInspector':'v8SubInspector'),root=v8El(ctx.induk?'viewIndukOverview':'viewSubJkDetail'),r=v8Stats(),E=v6Esc;
 if(!box||!root)return;
 const g=r?.ranking.find(g=>g.ID_Staf===V8_FOCUS),st=g||ALL_STAF.find(x=>x.ID_Staf===V8_FOCUS);
 const alias=st?manual7310ReportAlias_(st):V8_FOCUS;
 const markup='<div class="v81-popup-head"><div class="v81-person"><small>JAWATAN GURU</small><strong>'+E(alias)+'</strong></div><div class="v81-controls">'+
   '<button type="button" class="v81-icon" data-v81-control="lock" aria-pressed="'+V81_LOCKED+'" aria-label="'+(V81_LOCKED?'Buka kunci popup':'Kunci popup')+'" title="'+(V81_LOCKED?'Buka kunci popup':'Kunci popup')+'" onclick="v81ToggleLock()"><i class="fa-solid fa-'+(V81_LOCKED?'lock':'lock-open')+'" aria-hidden="true"></i></button>'+
   '<button type="button" class="v81-icon" data-v81-control="close" aria-label="Tutup popup" title="Tutup popup" onclick="v81ClosePopup()">×</button></div></div>'+
   '<div class="v81-popup-body">'+(g?v81TeacherBody(g,r,ctx,V81_MODE):'<div class="v81-summary"><span>'+E(ctx.unit)+'</span></div><p class="v81-empty">'+E(r?'Tiada statistik guru':v8EntryText(v8CacheEntry('stats',manualV3Year(),v8Defaults(manualV3Year()).stats)))+'</p>')+'</div>'+
   (g?'<div class="v81-popup-foot"><button type="button" class="v8-secondary" data-v81-control="mode" onclick="v81SetMode(\''+(V81_MODE==='stats'?'duties':'stats')+'\')"><i class="fa-solid fa-'+(V81_MODE==='stats'?'list':'chart-simple')+'" aria-hidden="true"></i> '+(V81_MODE==='stats'?'Jawatan':'Statistik')+'</button></div>':'');
 const focused=box.contains?.(document.activeElement)?document.activeElement.dataset.v81Control:null;
 if(box._v81Markup!==markup){box.innerHTML=markup;box._v81Markup=markup;if(focused)box.querySelector('[data-v81-control="'+focused+'"]')?.focus({preventScroll:true});}
 root.dataset.v81Locked=String(V81_LOCKED);box.hidden=false;
}
function v8Enhance(){
 const ctx=v8Context(),r=v8Stats();if(!ctx?.edit)return;
 const teacherMap=new Map((r?.ranking||[]).map(g=>[g.ID_Staf,g])),metrics=new Map();
 for(const sel of document.querySelectorAll((ctx.induk?'#containerIndukCustomOfficers ':'#containerCustomOfficers ')+'select')){
   if(!sel.matches(V8_SELECTS))continue;sel.classList.add('v8-assignment-select');
 }
 const root=v8El(ctx.induk?'viewIndukOverview':'viewSubJkDetail');
 for(const sel of root.querySelectorAll(V8_SELECTS)){
   for(const opt of sel.options){
     if(!opt.value)continue;
     if(opt.dataset.v8Label===undefined){const staff=ALL_STAF.find(x=>x.ID_Staf===opt.value);opt.dataset.v8Label=staff&&!opt.textContent.includes(' — ')?mpName(staff.Nama_Penuh)+' ('+mpTitle(staff.Kategori_Staf)+')':staff?opt.textContent:mpTitle(opt.textContent);}
     const g=teacherMap.get(opt.value);
     if(g&&!metrics.has(opt.value))metrics.set(opt.value,v8Metrics(g,ctx,r));
     const m=metrics.get(opt.value),gm=r?.groupMembers,group=/^GRP\d{3,}$/.test(opt.value);
     const draft=ctx.draft.find(row=>row.id===opt.value),effective=draft&&group?mpDraftGroupMembers(ctx,gm,draft):null;
     const suffix=m?' · '+v8Tiny(m):group&&effective?' · '+effective.length+' ahli layak':group&&gm?.resolved?.[opt.value]?' · '+gm.resolved[opt.value].length+' ahli asal':group?' · Ahli belum sah':'';
     const label=opt.dataset.v8Label+suffix;
     if(opt.textContent!==label)opt.textContent=label;
   }
   if(!sel.nextElementSibling?.matches('[data-v8-picker]')){
     const button=document.createElement('button');button.type='button';button.dataset.v8Picker='';button.dataset.v8Analysis='';button.className='v8-picker-trigger';button.textContent='Pilih / Semak';button.title='Cari dan susun guru mengikut bilangan jawatan';
     button.addEventListener('click',()=>v8OpenPicker(sel));sel.after(button);
   }
 }
}
// BB-0057 — official individual staff duty sheet, from the same authorised
// default statistics snapshot as the inspector. No draft, API or data writes.
function v82PrintReport(){
 const r=v8Stats(),year=manualV3Year();
 return r&&r.sesi===year&&r.tarikh===v8Defaults(year).stats?r:null;
}
const V83_ALL_TEACHERS='__SEMUA_GURU__';
function v83SortedTeachers(r){return (r?[...r.ranking,...(r.akpRanking||[])]:[]).sort((a,b)=>manual7310ReportAlias_(a).localeCompare(manual7310ReportAlias_(b),'ms')||String(a.ID_Staf).localeCompare(String(b.ID_Staf)));}
function v83PrintMerit(g,r){
 const m=v8Merit(),valid=m&&m.sesi===r.sesi&&m.tarikh===v8Defaults(r.sesi).merit;
 const row=valid?m.ranking?.find(x=>x.ID_Staf===g.ID_Staf):null;
 return '<div class="v83-print-merit"><span>Mata merit '+(valid&&m.berasaskanCadangan?'cadangan':'rasmi')+' · '+v6Esc(valid?m.tarikh:'Belum disahkan')+'</span><strong>'+v6Esc(row?((row.belumBermata||m.catatan?.length)?'≥ ':'')+row.mataMerit:'—')+'</strong></div>';
}
function v82PrintTeacherMarkup(g,r){
 const E=v6Esc,duties=Array.isArray(g.peranan)?g.peranan:[],units=new Map();
 const order=[...(r.units||[]),...duties.map(d=>d.unit)];
 for(const name of order){const k=v8Norm(name);if(!units.has(k))units.set(k,{name,sections:new Map()});}
 for(const d of duties){
   const u=units.get(v8Norm(d.unit)),j=ALL_JAWATANKUASA.find(x=>v8Norm(x.Nama_Jawatankuasa)===v8Norm(d.jawatankuasa)&&v8Norm(x.Kategori_Pengurusan)===v8Norm(d.unit));
   const label=String(j?.Seksyen||d.jkInduk||'Tugas Khas').trim()||'Tugas Khas',key=v8Norm(label);
   if(!u.sections.has(key))u.sections.set(key,{label,rows:[]});u.sections.get(key).rows.push(d);
 }
 const groups=[...units.values()].filter(u=>u.sections.size).map(u=>{
   const order=ALL_SEKSYEN.filter(x=>v8Norm(x.Kategori_Pengurusan)===v8Norm(u.name));
   const rank=x=>Number(order.find(q=>v8Norm(q.Nama_Seksyen)===v8Norm(x.label))?.Susunan)||999;
   const content=[...u.sections.values()].sort((a,b)=>rank(a)-rank(b)).map(sec=>'<div class="mp-print-section"><h4>'+E(mpTitle(sec.label))+'</h4>'+sec.rows.map(d=>{
     const scope=String(d.portfolio||'').trim(),extra=scope&&v8Norm(scope)!==v8Norm(d.jawatankuasa)?' — '+scope:'';
     return '<div class="mp-print-duty">'+E(mpDutyLabel(d.jawatan,d.jawatankuasa)+extra)+'</div>';
   }).join('')+'</div>').join('');
   return '<section class="v82-print-unit"><h3 class="v81-summary">'+E(mpName(u.name))+'</h3>'+content+'</section>';
 }).join('');
 const name=mpName(g.Nama_Penuh||manual7310ReportAlias_(g));
 return '<article class="v82-duty-sheet"><header class="v82-sheet-heading"><div class="v82-school">SK SEGAMBUT MAKMUR</div><div class="v82-sheet-title">Senarai Pelantikan Individu</div><h2>'+E(name)+'</h2><div class="v82-sheet-meta"><span>Sesi '+E(r.sesi)+' · Rujukan '+E(r.tarikh)+'</span><strong>'+E((r.lengkap?'':'≥ ')+duties.length)+' Jawatan</strong></div>'+(r.lengkap?'':'<p class="v82-partial">Kiraan minimum — data belum lengkap.</p>')+'</header>'+(groups||'<p class="v81-empty">Tiada pelantikan disahkan.</p>')+'</article>';
}
function v82RenderTeacherPrint(){
 const select=v8El('v82PrintTeacher'),preview=v8El('v82PrintPreview'),button=v8El('v82PrintButton');
 if(!select||!preview||!button)return;
 const year=manualV3Year(),r=v82PrintReport(),E=v6Esc;
 if(V82_PRINT_YEAR!==year){V82_PRINT_YEAR=year;V82_PRINT_ID='';}
 const teachers=v83SortedTeachers(r);
 const aliasCounts=new Map();
 for(const g of teachers){const k=v8Norm(manual7310ReportAlias_(g));aliasCounts.set(k,(aliasCounts.get(k)||0)+1);}
 const options='<option value="">— Pilih staf —</option>'+(teachers.length?'<option value="'+V83_ALL_TEACHERS+'">Semua staf ('+teachers.length+')</option>':'')+teachers.map(g=>{
   const alias=manual7310ReportAlias_(g),label=aliasCounts.get(v8Norm(alias))>1?alias+' · '+g.ID_Staf:alias;
   return '<option value="'+E(g.ID_Staf)+'">'+E(label)+'</option>';
 }).join('');
 if(select._v82Options!==options){select.innerHTML=options;select._v82Options=options;}
 select.disabled=!r||!teachers.length;
 const all=V82_PRINT_ID===V83_ALL_TEACHERS&&teachers.length>0,g=teachers.find(x=>x.ID_Staf===V82_PRINT_ID);
 if(r&&!g&&!all)V82_PRINT_ID='';
 select.value=all?V83_ALL_TEACHERS:g?.ID_Staf||'';
 button.disabled=!g&&!all;
 if(!r){preview._v83Stats=null;preview._v83Merit=null;preview._v83Choice='';preview.innerHTML='<p class="v81-empty">'+E(v8EntryText(v8CacheEntry('stats',year,v8Defaults(year).stats)))+'</p>';return;}
 const key=all?V83_ALL_TEACHERS:g?.ID_Staf||'';if(preview._v83Stats===r&&preview._v83Choice===key)return;preview._v83Stats=r;preview._v83Choice=key;
 preview.innerHTML=all?teachers.map(x=>v82PrintTeacherMarkup(x,r)).join(''):g?v82PrintTeacherMarkup(g,r):'<p class="v81-empty">'+(teachers.length?'Pilih staf untuk melihat pratonton.':'Tiada staf dalam snapshot sesi ini.')+'</p>';
}
window.v82OpenTeacherPrint=async function(evt=null){showView('viewV82TeacherPrint',evt);const year=manualV3Year();await v8Read('stats',year,v8Dates(year).stats,true);if(year===manualV3Year())v82RenderTeacherPrint();};
window.v82SelectPrintTeacher=function(){V82_PRINT_ID=v8El('v82PrintTeacher')?.value||'';v82RenderTeacherPrint();};
function v82PrintDocument(g,r){
 const E=v6Esc,teachers=Array.isArray(g)?g:[g],title=Array.isArray(g)?'Semua Guru':manual7310ReportAlias_(g);
 return '<!doctype html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Senarai Jawatan '+E(title)+' · '+E(r.sesi)+'</title><style>'+
 '@page{size:A4;margin:13mm 15mm}*{box-sizing:border-box}body{margin:0;background:#eee;color:#071b2b;font-family:Arial,sans-serif;font-size:10.5pt;line-height:1.35}.v82-toolbar{position:sticky;top:0;display:flex;justify-content:space-between;gap:16px;align-items:center;padding:12px 20px;background:#071b2b;color:white;font-size:12px}.v82-toolbar button{border:0;border-radius:6px;background:#167d8d;color:white;padding:9px 14px;font-weight:bold;cursor:pointer}'+
 '.v82-duty-sheet{max-width:210mm;margin:16px auto;background:#fff;padding:13mm 15mm;overflow-wrap:anywhere;box-shadow:0 4px 20px #0002}.v82-sheet-heading{border-bottom:2px solid #167d8d;padding-bottom:8px;margin-bottom:12px;break-inside:avoid;page-break-inside:avoid;break-after:avoid}.v82-school{font-size:10px;letter-spacing:.08em;color:#167d8d;font-weight:bold}.v82-sheet-title{font-size:14px;font-weight:bold;margin-top:4px}.v82-sheet-heading h2{font-size:22px;margin:4px 0 6px;color:#071b2b}.v82-sheet-id{font-size:10px;color:#546672}.v82-sheet-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px}.v82-sheet-meta strong{color:#167d8d;font-size:14px}.v82-partial{font-size:11px;color:#79520c;border:1px solid #e5cd9c;padding:5px 8px;margin:6px 0 0}'+
 '.mp-print-section{margin:4px 0 7px 5px}.mp-print-section h4{font-size:10pt;margin:3px 0;font-weight:bold;break-after:avoid;page-break-after:avoid}.mp-print-duty{padding:1px 0 1px 10px;break-inside:avoid;page-break-inside:avoid}.v83-print-merit{display:flex;justify-content:space-between;align-items:center;background:#e6f3f4;padding:6px 9px;margin-top:8px;font-size:11px}.v83-print-merit strong{color:#167d8d;font-size:14px}.v82-print-unit{margin-bottom:12px;break-inside:auto}.v81-summary{background:#e6f3f4;border-left:4px solid #167d8d;display:flex;justify-content:space-between;align-items:center;gap:8px;color:#164c56;font-size:12px;margin:0 0 5px;padding:7px 9px;break-after:avoid;page-break-after:avoid}.v81-summary small{font-size:10px}.v81-role-group{margin:7px 0;break-inside:auto}.v81-role-group h4{background:#edf1f3;border-bottom:1px solid #ccd8dc;display:flex;justify-content:space-between;padding:4px 7px;font-size:9pt;margin:0;break-after:avoid;page-break-after:avoid}.v81-role-group ul{padding:0;margin:0;list-style:none}.v81-role-group li{padding:5px 7px;border-bottom:1px solid #e1e7e9;break-inside:avoid;page-break-inside:avoid;display:block}.v81-role-group li div{font-size:10pt}.v81-role-group li>span,.v81-role-group li>small{display:block;color:#334b58;font-size:9pt}.v81-empty{padding:16px 0;text-align:center;color:#546672}'+
 '@media print{html,body{background:#fff}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.v82-toolbar{display:none}.v82-duty-sheet{margin:0;padding:0;max-width:none;box-shadow:none}.v82-batch .v82-duty-sheet+.v82-duty-sheet{break-before:page;page-break-before:always}.v82-print-unit,.v81-role-group{break-inside:auto}}'+
 '</style></head><body class="'+(Array.isArray(g)?'v82-batch':'')+'"><div class="v82-toolbar"><strong>Pratonton Cetakan Jawatan Guru</strong><button type="button" onclick="window.print()">Cetak / Simpan PDF</button></div>'+teachers.map(x=>v82PrintTeacherMarkup(x,r)).join('')+'</body></html>';
}
window.v82PrintTeacher=async function(){
 const year=manualV3Year(),w=window.open('','_blank');if(!w){Swal.fire('Popup disekat','Benarkan popup untuk cetakan.','warning');return;}
 w.document.write('<p>Menyemak pelantikan rasmi…</p>');
 const entry=await v8Read('stats',year,v8Dates(year).stats,true);
 if(!entry.value||year!==manualV3Year()){w.close();Swal.fire('Cetakan belum tersedia',entry.error||'Sesi berubah.','warning');return;}
 const r=v82PrintReport(),selected=v8El('v82PrintTeacher')?.value;
 const g=r&&selected===V82_PRINT_ID?(selected===V83_ALL_TEACHERS?(v83SortedTeachers(r).length?v83SortedTeachers(r):null):v83SortedTeachers(r).find(x=>x.ID_Staf===selected)):null;
 if(!g){w.close();v82RenderTeacherPrint();return;}
 if(!r.lengkap){w.close();Swal.fire('Data belum lengkap','Selesaikan semakan statistik sebelum mencetak dokumen rasmi.','warning');return;}
 try{w.document.open();w.document.write(v82PrintDocument(g,r));w.document.close();w.focus();}
 catch(e){w.close();Swal.fire('Cetakan gagal',String(e.message||e),'error');}
};
function v8ScheduleUI(){
 if(V8_FRAME)return;V8_FRAME=requestAnimationFrame(()=>{V8_FRAME=0;v8Inspector();v8Enhance();if(v8Visible('viewV82TeacherPrint'))v82RenderTeacherPrint();});
}
function v8OpenDrawer(title,html){
 const d=v8El('v8Drawer');v8El('v8DrawerTitle').textContent=title;v8El('v8DrawerBody').innerHTML=html;
 if(!d.open){V8_DRAWER_RETURN=document.activeElement;d.showModal();}
}
window.v8CloseDrawer=function(){const d=v8El('v8Drawer');if(d?.open)d.close();};
function v8RestoreFocus(){if(v8El('v8Drawer')?.open)return;V8_PICKER=null;if(V8_DRAWER_RETURN?.isConnected)V8_DRAWER_RETURN.focus();V8_DRAWER_RETURN=null;}
window.v8OpenTeacher=function(id){v81SelectTeacher(id);};
window.v7311OpenDuties=function(id){
 const r=V737_STATS;if(!r||r.sesi!==manualV3Year()||r.tarikh!==v737StatsEl('v737StatsDate').value)return;
 const unit=v737StatsEl('v737StatsUnit').value,g=v7311CompactRows_(r,unit,'total').find(g=>g.ID_Staf===id);
 if(g)v8OpenDrawer('Butiran jawatan', '<div class="v8-person"><strong>'+v6Esc(manual7310ReportAlias_(g))+'</strong><span>'+v6Esc(g.ID_Staf+' · '+(unit||'Semua unit'))+'</span></div><p class="v8-note">'+v6Esc(r.tarikh)+' · '+(r.lengkap?'Kiraan rasmi':'Kiraan minimum')+'</p><div class="v8-duties">'+v7311DutiesMarkup_(g,r.compactClasses)+'</div>');
};
function v8OpenPicker(sel,forceList=false){
 if(!sel?.isConnected)return;
 V8_PICKER=sel;
 const index=sel.selectedIndex,opt=sel.options[index],r=v8Stats();
 if(!forceList&&/^GRP\d{3,}$/.test(opt?.value||'')){
   const ctx=v8Context(),row=ctx?.draft.find(x=>x.id===opt.value),gm=r?.groupMembers,raw=gm?.resolved?.[opt.value],ids=row?mpDraftGroupMembers(ctx,gm,row):null;
   const E=v6Esc,html=ids?'<p>'+E(raw.length+' ahli asal · '+(raw.length-ids.length)+' dikecualikan · '+ids.length+' ahli layak')+'</p><p>'+ids.map(id=>E(manualV3StaffName(id))).join('<br>')+'</p><p class="v8-note">Dikecualikan: '+raw.filter(id=>!ids.includes(id)).map(id=>E(manualV3StaffName(id))).join(', ')+'</p>':'<p class="v8-note">Keahlian belum disahkan. Muat semula Data.</p>';
   v8OpenDrawer('Semakan Kumpulan Dinamik',html+'<button type="button" class="v8-secondary" onclick="v8PickerBack()">Tukar Kumpulan</button>');return;
 }
 if(!forceList&&opt?.value&&(r?.ranking.some(g=>g.ID_Staf===opt.value)||ALL_STAF.some(g=>g.ID_Staf===opt.value))){
   v8PickerDetail(index);return;
 }
 v8OpenDrawer('Pilih penyandang','<div class="v8-note">Hanya pilihan yang sah dalam dropdown asal ditunjukkan. I Induk · K Ketua · S SU · A AJK.</div><label class="v8-field">Cari nama / ID / jawatankuasa<input id="v8PickerSearch" type="search" placeholder="Cari…" autocomplete="off"></label><label class="v8-field">Susun mengikut<select id="v8PickerSort"><option value="leaders">Pimpinan paling sedikit</option><option value="total">Jumlah jawatan paling sedikit</option><option value="unit">Jawatan unit ini paling sedikit</option><option value="merit">Mata merit rasmi paling sedikit</option><option value="alpha">Nama A–Z</option><option value="high">Jumlah jawatan tertinggi</option></select></label><div id="v8PickerRows"></div>');
 v8El('v8PickerSearch').addEventListener('input',v8RenderPicker);
 v8El('v8PickerSort').addEventListener('change',v8RenderPicker);
 v8RenderPicker();v8El('v8PickerSearch').focus();
}
function v8RenderPicker(){
 const sel=V8_PICKER;if(!sel?.isConnected)return;
 const r=v8Stats(),ctx=v8Context(),q=v8Norm(v8El('v8PickerSearch').value),sort=v8El('v8PickerSort').value,E=v6Esc;
 const list=[...sel.options].map((opt,index)=>{
   const g=r?.ranking.find(x=>x.ID_Staf===opt.value),m=g?v8Metrics(g,ctx,r):null;
   return {opt,index,g,m,label:opt.dataset.v8Label||opt.textContent};
 }).filter(x=>x.opt.value&&!x.opt.disabled&&(!q||v8Norm(x.label+' '+x.opt.value+' '+(x.g?manual7310ReportAlias_(x.g):'')).includes(q)));
 const numeric=x=>x.m?(sort==='leaders'?x.m.leaders:sort==='unit'?x.m.unitTotal:sort==='high'?-x.m.total:sort==='merit'?(x.m.merit?.mataMerit??Infinity):x.m.total):Infinity;
 list.sort((a,b)=>(sort==='alpha'?0:numeric(a)-numeric(b)||0)||a.label.localeCompare(b.label,'ms')||a.index-b.index);
 v8El('v8PickerRows').innerHTML=list.length?list.map(x=>'<div class="v8-pick-row"><button type="button" class="v8-pick-name" data-index="'+x.index+'" onclick="v8ChooseIndex(Number(this.dataset.index))"><b>'+E(x.label)+'</b><small>'+E(x.m?v8Tiny(x.m)+' · Jumlah '+v8Prefix(x.m)+x.m.total+(sort==='merit'?' · Merit '+(x.m.merit?.mataMerit??'—'):''):x.opt.textContent)+'</small></button>'+(x.g?'<button type="button" class="v8-secondary" data-index="'+x.index+'" onclick="v8PickerDetail(Number(this.dataset.index))">Semak</button>':'')+'</div>').join(''):'<p class="v8-note">Tiada nama sepadan.</p>';
}
window.v8ChooseIndex=function(index){
 const sel=V8_PICKER;if(!sel?.isConnected||!sel.options[index]||sel.options[index].disabled)return;
 const value=sel.options[index].value;window.v8CloseDrawer();
 sel.selectedIndex=index;sel.dispatchEvent(new Event('change',{bubbles:true}));v81SelectTeacher(value);v8ScheduleUI();
};
window.v8PickerDetail=function(index,mode='duties'){
 const sel=V8_PICKER,opt=sel?.options[index],r=v8Stats(),g=r?.ranking.find(x=>x.ID_Staf===opt?.value),ctx=v8Context();
 const staff=g||ALL_STAF.find(x=>x.ID_Staf===opt?.value);
 if(!staff||!ctx?.edit||!sel?.isConnected)return;
 const current=sel.selectedIndex===index;
 v8OpenDrawer('Butiran jawatan','<div class="v8-picker-nav"><button type="button" class="v8-secondary" onclick="v8PickerBack()">'+(current?'Tukar guru':'Kembali ke pilihan')+'</button>'+(current?'<span class="v82-current-badge">Dipilih</span>':'<button type="button" class="v8-primary" data-index="'+index+'" onclick="v8ChooseIndex(Number(this.dataset.index))">Pilih guru ini</button>')+'</div><div class="v8-person"><strong>'+v6Esc(manual7310ReportAlias_(staff))+'</strong></div>'+
   (g?v81TeacherBody(g,r,ctx,mode)+'<button type="button" class="v8-secondary v8-full" data-index="'+index+'" onclick="v8PickerDetail(Number(this.dataset.index),\''+(mode==='stats'?'duties':'stats')+'\')">'+(mode==='stats'?'Jawatan':'Statistik')+'</button>':'<p class="v81-empty">'+v6Esc(r?'Tiada statistik guru':v8EntryText(v8CacheEntry('stats',manualV3Year(),v8Defaults(manualV3Year()).stats)))+'</p>'));
};
window.v8PickerBack=function(){if(V8_PICKER?.isConnected)v8OpenPicker(V8_PICKER,true);};
for(const name of ['showView','v5SetSubEditMode','v4SetIndukEditMode','v5FilterAjkChoices','tambahBarisPegawaiInduk','padamBarisAjk','tambahBarisPegawaiKhas','tambahBarisAjk']){
 const original=window[name];if(typeof original!=='function')continue;
 window[name]=function(...args){const result=original.apply(this,args);if(name==='showView'&&v8El('v8Drawer')?.open)v8CloseDrawer();v8ScheduleUI();return result;};
}
document.addEventListener('change',e=>{
 if(e.target.matches('[data-officer-title],[data-induk-officer-title]'))e.target.value=mpTitle(e.target.value);
 if(e.target.matches(V8_SELECTS)){v81SelectTeacher(e.target.value);v8ScheduleUI();}
 else if(e.target.id==='v6MeritDate')v8DisplayMerit();
 else if(e.target.closest('#viewSubJkDetail,#viewIndukOverview'))v8ScheduleUI();
});
document.addEventListener('input',e=>{if(e.target.closest('#viewSubJkDetail,#viewIndukOverview')&&!e.target.closest('[data-v8-analysis]'))v8ScheduleUI();});
document.addEventListener('click',e=>{if(e.target.closest('#containerIndukCustomOfficers,#containerCustomOfficers,#containerAjkRows'))v8ScheduleUI();});
// Capture the outside pointer before a native select can dispatch change.
// The subsequent choice opens a new popup; clicking controls inside never closes it.
document.addEventListener('pointerdown',e=>{if(V81_OPEN&&!V81_LOCKED&&!e.target.closest('.v8-inspector'))v81ClosePopup();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&V81_OPEN&&!V81_LOCKED)v81ClosePopup();});
v8El('v8Drawer')?.addEventListener('close',v8RestoreFocus);
// Toast only simple, informational success calls; confirmations and errors
// retain their original blocking behaviour and result contract.
if(window.Swal?.fire){
 const original=Swal.fire.bind(Swal);
 Swal.fire=(...args)=>args.length===3&&args[2]==='success'?original({titleText:String(args[0]),text:String(args[1]||''),icon:'success',toast:true,position:'top-end',showConfirmButton:false,timer:2300,timerProgressBar:true}):original(...args);
}


// BB-0058: per-session book order, stored as a reserved Draf book record; no schema or API change.
const V83_BOOK_ORDER_SLUG='tetapan_susunan_cetakan_v83';
let V83_ORDER_YEAR='',V83_ORDER_DRAFT=[],V83_ORDER_BUSY=false,V83_ORDER_DIRTY=false;
function v83OrderItems(year){
 const specs=new Map(V5_BOOK_SECTIONS.filter(x=>x[0]!=='muka_depan').map(x=>['book:'+x[0],{label:x[1],order:x[3]}]));
 for(const r of (ALL_BUKU||[]).filter(x=>String(x.Tahun)===year&&x.Slug!=='muka_depan'&&x.Slug!==V83_BOOK_ORDER_SLUG))specs.set('book:'+r.Slug,{label:r.Tajuk||specs.get('book:'+r.Slug)?.label||r.Slug,order:Number(r.Susunan||99)});
 const bookItems=[...specs].sort((a,b)=>a[1].order-b[1].order).map(([k,v])=>[k,v.label]);
 return [...bookItems,['staf','Direktori Staf'],...['Pentadbiran','Kurikulum','Hal Ehwal Murid','Kokurikulum'].map(u=>['jk:'+u,'Jawatankuasa '+u]),['kelas','Pengurusan Kelas'],['takwim','Takwim Persekolahan']];
}
function v83BookOrder(year){
 const items=v83OrderItems(year).map(x=>x[0]),r=(ALL_BUKU||[]).find(x=>String(x.Tahun)===year&&x.Slug===V83_BOOK_ORDER_SLUG);
 let saved=[];try{const obj=JSON.parse(r?.Kandungan||'null');if(obj?.schema===1&&Array.isArray(obj.order))saved=obj.order;}catch(_){}
 return [...new Set([...saved.filter(k=>items.includes(k)),...items])];
}
window.v83RenderBookOrder=function(){
 const box=document.getElementById('v83BookOrder');if(!box)return;
 const year=manualV3Year();if(V83_ORDER_YEAR!==year||!V83_ORDER_DIRTY){V83_ORDER_YEAR=year;V83_ORDER_DRAFT=v83BookOrder(year);V83_ORDER_DIRTY=false;}
 const labels=new Map(v83OrderItems(year));
 box.innerHTML='<div class="v83-order-head"><strong>Susunan Cetakan Buku · '+v6Esc(year)+'</strong><small>Muka depan dan isi kandungan kekal di hadapan.</small></div><ol>'+V83_ORDER_DRAFT.map((k,i)=>'<li><span><b>'+(i+1)+'.</b> '+v6Esc(labels.get(k)||k)+'</span><div><button type="button" aria-label="Naik" onclick="v83MoveBookOrder('+i+',-1)" '+(i===0||V83_ORDER_BUSY?'disabled':'')+'>↑</button><button type="button" aria-label="Turun" onclick="v83MoveBookOrder('+i+',1)" '+(i===V83_ORDER_DRAFT.length-1||V83_ORDER_BUSY?'disabled':'')+'>↓</button></div></li>').join('')+'</ol><div class="v83-order-actions"><button type="button" onclick="v83ResetBookOrder()" '+(V83_ORDER_BUSY?'disabled':'')+'>Susunan asal</button><button type="button" class="v83-save-order" onclick="v83SaveBookOrder()" '+(!V83_ORDER_DIRTY||V83_ORDER_BUSY?'disabled':'')+'>'+(V83_ORDER_BUSY?'Menyimpan…':'Simpan susunan')+'</button></div><small>'+(V83_ORDER_DIRTY?'Perubahan belum disimpan. Cetakan menggunakan susunan terakhir disimpan.':'Susunan disimpan mengikut sesi sekolah.')+'</small>';
};
window.v83MoveBookOrder=function(i,d){if(V83_ORDER_BUSY||i<0||i+d<0||i+d>=V83_ORDER_DRAFT.length)return;[V83_ORDER_DRAFT[i],V83_ORDER_DRAFT[i+d]]=[V83_ORDER_DRAFT[i+d],V83_ORDER_DRAFT[i]];V83_ORDER_DIRTY=true;window.v83RenderBookOrder();};
window.v83ResetBookOrder=function(){if(V83_ORDER_BUSY)return;V83_ORDER_DRAFT=v83OrderItems(manualV3Year()).map(x=>x[0]);V83_ORDER_DIRTY=true;window.v83RenderBookOrder();};
window.v83SaveBookOrder=async function(){
 if(V83_ORDER_BUSY||!V83_ORDER_DIRTY)return;const year=manualV3Year(),order=[...V83_ORDER_DRAFT];
 if(year!==V83_ORDER_YEAR)return;
 const previous=ALL_BUKU.find(x=>String(x.Tahun)===year&&x.Slug===V83_BOOK_ORDER_SLUG);
 if(previous){try{if(JSON.parse(previous.Kandungan||'null')?.schema!==1)throw Error();}catch(_){Swal.fire('Tidak disimpan','Rekod tetapan lama tidak sah. Tiada rekod ditulis.','warning');return;}}
 const value=JSON.stringify({schema:1,order}),data={Tahun:year,Slug:V83_BOOK_ORDER_SLUG,Tajuk:'Tetapan Susunan Cetakan',Blok:[{jenis:'teks',teks:value}],Status:'Draf',Susunan:9999};
 V83_ORDER_BUSY=true;window.v83RenderBookOrder();
 try{const r=await postToBackend({action:'manualV6BookSave',data});if(!r.success)throw Error(r.error||'Gagal menyimpan.');
 if(manualV3Year()===year){const rec={...data,ID_Kandungan:r.id,Kandungan:value,Blok_JSON:JSON.stringify(data.Blok)},i=ALL_BUKU.findIndex(x=>String(x.Tahun)===year&&x.Slug===data.Slug);if(i>=0)ALL_BUKU[i]={...ALL_BUKU[i],...rec};else ALL_BUKU.push(rec);V83_ORDER_DIRTY=false;}
 }catch(e){Swal.fire('Gagal simpan',String(e.message||e),'error');}finally{V83_ORDER_BUSY=false;window.v83RenderBookOrder();}
};

// BB-0084: read-only discussion print, from current resolved statistics snapshot.
function v84PrintDate_(s){return /^\d{4}-\d{2}-\d{2}$/.test(String(s))?String(s).split('-').reverse().join('-'):String(s||'—');}
function v84PrintDocument_(r,opts){
 const E=v6Esc,unit=opts.unit||'',view=opts.view||'hierarchy',query=String(opts.query||'').trim().toLowerCase();
 const title=view==='section'?'Semakan Seksyen':view==='unit'?'Statistik Agihan — Pecahan Unit':'Statistik Agihan Jawatan';
 const name=(g,all)=>E(manual7310ReportAlias_(g))+(all.some(x=>x.ID_Staf!==g.ID_Staf&&manual7310ReportAlias_(x).toLowerCase()===manual7310ReportAlias_(g).toLowerCase())?' <small>('+E(g.ID_Staf)+')</small>':'');
 const tile=(label,v)=>'<div class="tile"><small>'+E(label)+'</small><strong>'+E(v)+'</strong></div>';
 const num=(n,complete)=>E((complete?'':'≥ ')+String(n));
 const matches=(g,extra=[])=>!query||[manual7310ReportAlias_(g),g.ID_Staf,...extra].some(x=>String(x||'').toLowerCase().includes(query));
 const cells=(v)=>v.map(x=>'<td>'+x+'</td>').join('');
 const tab=(head,rows,foot='')=>'<table><thead>'+head+'</thead><tbody>'+rows+'</tbody>'+(foot?'<tbody>'+foot+'</tbody>':'')+'</table>';
 const header=(labels)=>'<tr>'+labels.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr>';
 const note=s=>'<p class="note">'+E(s)+'</p>';
 const warn=s=>'<p class="warn">'+E(s)+'</p>';
 const partial=unit?r.unitSummary.find(s=>s.unit===unit)?.lengkap!==true:r.lengkap!==true;
 let body='',scope=unit||'Keseluruhan sekolah',filterText='',complete=!partial;
 if(view==='section'){
   const sec=opts.section,prefs=opts.prefs;
   if(!r.sectionAudit?.success||r.sectionAudit.sesi!==r.sesi||!sec||!prefs)throw Error('Semakan seksyen belum tersedia. Kira statistik dahulu.');
   scope=sec.unit+' · '+sec.nama;complete=!!sec.lengkap&&sec.committees.length>0;
   const all=v7311SectionRows_(r,sec,prefs),count=s=>all.filter(g=>g.status===s).length,filter=opts.sectionFilter||'all';
   const filtered=all.filter(g=>(filter==='all'||g.status===filter||(filter==='zero'&&g.jks.length===0&&!g.reason))&&matches(g,g.jks));
   const priority={duplicate:0,missing:1,pending:2,ok:3,excluded:4};
   const rows=[...filtered].sort((a,b)=>priority[a.status]-priority[b.status]||manual7310ReportAlias_(a).localeCompare(manual7310ReportAlias_(b),'ms'));
   filterText=({all:'Semua guru',missing:'Tiada JK (disahkan)',zero:'0 JK dikesan',duplicate:'Bertindih',ok:'Tepat 1 JK',pending:'Belum disahkan',excluded:'Dikecualikan'})[filter]||filter;
   body='<div class="tiles">'+tile('Guru disemak',all.length-count('excluded'))+tile('Tepat 1 JK',complete?count('ok'):'—')+tile('Tiada JK',complete?count('missing'):'—')+tile('Bertindih',count('duplicate'))+tile('Dikecualikan',count('excluded'))+'</div>'+
     note('JK kecil ('+sec.committees.length+'): '+(sec.committees.map(j=>j.nama).join(' · ')||'Tiada JK aktif'))+
     (!complete?warn('Semakan belum lengkap. Tiada JK atau satu JK bukan keputusan muktamad. Pertindihan yang dikesan kekal dipaparkan. '+(sec.issues||[]).join(' · ')):'')+
     '<h2>Senarai keahlian <small>'+rows.length+' / '+all.length+' guru</small></h2>'+
     tab(header(['Bil.','Nama samaran','JK disertai','Bil. JK','Semakan','Catatan']),rows.map((g,i)=>'<tr class="'+g.status+'">'+cells([i+1,name(g,all),E(g.jks.join(' · ')||'—'),g.jks.length,E(v7311SectionStatus_(g))+(g.reason?'<small>'+E(g.reason)+'</small>':''),'&nbsp;'])+'</tr>').join('')||'<tr><td colspan="6">Tiada guru sepadan.</td></tr>')+
     note('Sasaran semakan: tepat satu JK bagi seksyen yang dipilih, jika dasar seksyen memerlukannya. '+(prefs.includeAdmins?'GB/GPK disertakan.':'GB/GPK dikecualikan secara lalai.')+' Pengecualian pilihan adalah sementara; tidak mengubah data rasmi. Jawatan berbeza dalam JK sama dikira sekali.');
 }else{
   const sort=view==='hierarchy'?(opts.sort||'JK_TOTAL'):'total',all=v7311CompactRows_(r,unit,sort),classes=r.compactClasses,filter=view==='hierarchy'?(opts.filter||'all'):'all';
   const rows=view==='unit'?v737StatsRank(r,unit).filter(g=>matches(g,[g.Kategori_Staf])):all.filter(g=>matches(g,[g.Kategori_Staf])&&(filter==='all'||(filter==='zero'&&g.total===0)||(filter==='both'&&g.both)||(filter==='same'&&g.overlap.length)));
   filterText=({all:'Semua guru',zero:'Tiada pengisian',both:'Ketua dan SU',same:'Ketua dan SU dalam JK sama'})[filter]||filter;
   const sortName=({JK_TOTAL:'Jumlah JK (tanpa tugas khas)',total:'Jumlah semua jawatan',PIMPINAN:'Ketua + SU'})[sort]||classes.find(c=>c.id===sort)?.label||sort;
   filterText+=' · Susun: '+sortName;
   if(view==='unit'&&unit)filterText+=' dalam '+unit+' (jadual menunjukkan semua unit)';
   body='<div class="tiles">'+tile('Guru dalam skop',all.length)+tile('Jumlah pengisian', (complete?'':'≥ ')+all.reduce((s,g)=>s+g.total,0))+tile(complete?'Tiada pengisian':'0 pengisian disahkan',all.filter(g=>g.total===0).length)+tile('Ketua & SU',all.filter(g=>g.both).length)+tile('JK sama',all.filter(g=>g.overlap.length).length)+'</div>'+
     (!complete?warn('Kiraan sementara: angka ≥ ialah minimum yang disahkan. Kedudukan belum muktamad. '+(r.pending||[]).filter(p=>!unit||p.unit===unit).map(p=>[p.id,p.jawatankuasa,p.sebab].filter(Boolean).join(' — ')).join(' · ')):'')+
     '<h2>Agihan guru <small>'+rows.length+' / '+all.length+' guru</small></h2>';
   if(view==='unit'){
     const units=r.units,unitComplete=u=>r.unitSummary.find(s=>s.unit===u)?.lengkap===true;
     body+=tab(header(['Bil.','Nama samaran',...units,'Jumlah']),rows.map((g,i)=>'<tr>'+cells([i+1,name(g,all),...units.map(u=>num(g.units[u]||0,unitComplete(u))),num(g.jumlah,r.lengkap===true)])+'</tr>').join('')||'<tr><td colspan="'+(units.length+3)+'">Tiada guru sepadan.</td></tr>','<tr class="total">'+cells(['','Jumlah (semua guru)',...units.map(u=>num(all.reduce((s,g)=>s+(g.units[u]||0),0),unitComplete(u))),num(all.reduce((s,g)=>s+g.jumlah,0),r.lengkap===true)])+'</tr>');
   }else{
     // Compact class ordering is the same as the screen; JK total excludes Tugas Khas.
     const head='<tr><th rowspan="2">Bil.</th><th rowspan="2">Nama samaran</th><th rowspan="2">Induk</th><th colspan="3">JK Kecil</th><th rowspan="2">Tugas Khas</th><th rowspan="2">Lain-lain</th><th rowspan="2">Jumlah</th></tr><tr><th>Ketua</th><th>SU</th><th>AJK</th></tr>';
     const ids=['INDUK','KETUA','SU','AJK','KHAS','LAIN'];
     if(ids.some(id=>!classes.some(c=>c.id===id)))throw Error('Struktur statistik tidak sepadan. Kira semula statistik.');
     body+=tab(head,rows.map((g,i)=>'<tr>'+cells([i+1,name(g,all),...ids.map(id=>num(g.counts[id]||0,complete)),num(g.total,complete)])+'</tr>').join('')||'<tr><td colspan="9">Tiada guru sepadan.</td></tr>','<tr class="total">'+cells(['','Jumlah (semua guru)',...ids.map(id=>num(all.reduce((s,g)=>s+(g.counts[id]||0),0),complete)),num(all.reduce((s,g)=>s+g.total,0),complete)])+'</tr>');
   }
   if(view==='unit'&&unit)body+=note('Ringkasan di atas mengikut unit dipilih. Jadual dan baris jumlah menunjukkan pecahan semua unit; susunan mengikut unit dipilih.');
   body+=note('Bilangan ialah pengisian jawatan, bukan mata merit. Pelantikan unik yang aktif dalam sesi termasuk pelantikan masa hadapan; pertindihan individu/kumpulan dikira sekali. Jumlah di bawah jadual merangkumi semua guru, bukan hanya hasil carian atau tapisan.');
 }
 const css='@page{size:A4 landscape;margin:11mm 12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:10pt;line-height:1.35;color:#152c3b;margin:0;background:#e9edf0}.sheet{max-width:297mm;margin:16px auto;padding:11mm 12mm;background:white}header{border-bottom:2px solid #173b50;padding-bottom:8px;margin-bottom:12px}h1{font-size:18pt;margin:3px 0}h2{font-size:12pt;margin:12px 0 5px;break-after:avoid}h2 small{font-weight:normal;float:right}.school{font-size:10pt;font-weight:bold;letter-spacing:.04em}.meta{font-size:9pt;color:#415561}.tiles{display:flex;gap:6px;break-inside:avoid}.tile{flex:1;border:1px solid #ccd6dc;padding:7px 9px}.tile strong{display:block;font-size:17pt;margin-top:3px}.tile small{font-size:9pt}table{border-collapse:collapse;width:100%;table-layout:auto;font-size:10pt}thead{display:table-header-group}th,td{border:1px solid #c8d2d8;padding:5px 7px;vertical-align:top}th{background:#e7edf0;text-align:center;font-size:9pt}td{text-align:center}td:nth-child(2),.section td:nth-child(3),.section td:nth-child(5),.section td:nth-child(6){text-align:left}.section td:nth-child(2){width:17%}.section td:nth-child(3){width:38%}.section td:nth-child(6){width:17%}tr{break-inside:avoid;page-break-inside:avoid}tr:nth-child(even){background:#f7f9fa}.total{font-weight:bold;background:#e7edf0!important}.duplicate td:nth-child(5),.missing td:nth-child(5){color:#9c2525;font-weight:bold}.pending td:nth-child(5){color:#805400}.excluded td:nth-child(5){color:#52636c}td small{display:block;font-size:8pt;color:#52636c}.warn{border-left:3px solid #a66c17;padding:6px 9px;background:#fbf4e4;font-size:9pt}.note{font-size:9pt;color:#415561}.discussion{break-inside:avoid;margin-top:12px}.line{height:21px;border-bottom:1px solid #a9b6bf}.toolbar{display:flex;justify-content:space-between;align-items:center;padding:10px 18px;background:#173b50;color:white}.toolbar button{background:white;color:#173b50;font-weight:bold;border:0;padding:9px 14px;border-radius:4px;cursor:pointer}@media print{body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.toolbar{display:none}.sheet{margin:0;padding:0;max-width:none}}';
 return '<!doctype html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+E(title)+' · '+E(r.sesi)+'</title><style>'+css+'</style></head><body class="'+(view==='section'?'section':'')+'"><div class="toolbar"><strong>Pratonton · Kegunaan dalaman sekolah</strong><button onclick="window.print()">Cetak / Simpan PDF</button></div><main class="sheet"><header><div class="school">SK SEGAMBUT MAKMUR · MANUAL PENGURUSAN</div><h1>'+E(title)+'</h1><div class="meta">Sesi '+E(r.sesi)+' · Rujukan ahli kumpulan: '+E(v84PrintDate_(r.tarikh))+' · '+E(complete?'Semakan lengkap':'Semakan sementara')+'</div><div class="meta">'+E(scope)+' · '+E(filterText)+(query?' · Carian: '+E(query):'')+'</div></header>'+body+'<section class="discussion"><h2>Catatan / tindakan perbincangan</h2><div class="line"></div><div class="line"></div><div class="line"></div></section><p class="note">Kegunaan dalaman sahaja · SeMAKMUR Digital · BB-0084</p></main></body></html>';
}
window.v84PrintStats=function(){
 const r=V737_STATS,date=v737StatsEl('v737StatsDate')?.value;
 if(!r||r.sesi!==manualV3Year()||r.tarikh!==date||!Array.isArray(r.ranking)||!Array.isArray(r.compactClasses)){Swal.fire('Statistik belum tersedia','Klik Kira Statistik dahulu untuk sesi dan tarikh rujukan yang dipilih.','info');return;}
 const unit=v737StatsEl('v737StatsUnit').value,view=v737StatsEl('v739StatsView').value;
 const opts={unit,view,query:v737StatsEl('v737StatsSearch').value,sort:v739StatsSort_(),filter:v737StatsEl('v739StatsFilter').value};
 let html;
 try{if(view==='section'){const {sec}=v7311SectionSelection_(r,unit);opts.section=sec;opts.prefs=sec?v7311SectionPrefs_(r,sec):null;opts.sectionFilter=V7311_SECTION_FILTER;}html=v84PrintDocument_(r,opts);}catch(e){Swal.fire('Cetakan belum tersedia',String(e.message||e),'warning');return;}
 const w=window.open('','_blank');if(!w){Swal.fire('Popup disekat','Benarkan popup untuk pratonton cetakan.','warning');return;}
 try{w.document.open();w.document.write(html);w.document.close();w.focus();}catch(e){w.close();Swal.fire('Cetakan gagal',String(e.message||e),'error');}
};

/* Manual JK batch: in-memory, one verified write, no browser persistence. */
const MP_DRAFTS=new Map(),MP_REMOVALS=new Map();
let MP_EDIT=null,MP_OPENING=false,MP_BUSY=false,MP_NEEDS_REFRESH=false,MP_UNCERTAIN=false,MP_BACKEND_READY=false;
function mpIsRemoved(id){return MP_REMOVALS.has(String(id));}
function mpRows(id){return Array.from(document.getElementById(id)?.children||[]);}
function mpOfficial(name){return ALL_PERANAN.filter(r=>String(r.Tahun)===manualV3Year()&&String(r.Status||'Aktif').trim().toLowerCase()==='aktif'&&r.Nama_Jawatankuasa===name);}
function mpKey(items){return JSON.stringify(items.map(r=>JSON.stringify(['kategori_pengurusan','jk_induk','nama_jawatankuasa','peranan','skop_tugas_kelas','id_staf','tahun'].map(k=>String(r[k]??'').trim()))).sort());}
function mpCollect(draft){
 const year=draft.year,cat=draft.cat,name=draft.name;
 if(year!==manualV3Year()||year!==MANUAL73_LOADED_YEAR)throw Error('Sesi draf tidak sepadan.');
 if(draft.kind==='sub'){
      const old=v5RowsForJk(name),batch=old.filter(r=>manual731AutoRole(r.Peranan)).map(r=>manual731ExistingRolePayload(r,year));
      const scopes=[name],usedStaff=new Set();
      function record(title,staff,portfolio,prev){
        if(prev&&mpTitle(prev.Peranan)===mpTitle(title)&&String(prev.ID_Staf)===staff&&String(prev.Skop_Tugas_Kelas||'')===portfolio)return manual731ExistingRolePayload(prev,year);
        return {kategori_pengurusan:prev?.Kategori_Pengurusan||cat,jk_induk:prev?.JK_Induk||'JK Induk '+cat,nama_jawatankuasa:name,peranan:title,skop_tugas_kelas:portfolio,id_staf:staff,tahun:year,status:'Aktif'};
      }
      for(const row of draft.officers){
        const title=row.querySelector('[data-officer-title]').value.trim(),staff=row.querySelector('[data-officer-select]').value,portfolio=row.querySelector('[data-officer-portfolio]').value.trim();
        if(!title&&!staff&&!portfolio)continue;
        if(!title||!staff){throw Error('Isi gelaran jawatan dan pilih guru, atau buang baris yang tidak digunakan.');}
        if(manual731AutoRole(title)||/^ajk/i.test(title)){throw Error('Pengerusi dan Naib Pengerusi adalah automatik. Gunakan bahagian AJK untuk ahli.');}
        if(title.length>120||portfolio.length>250||/^[=+@-]|[<>\x00-\x1f]/.test(title)||/^[=+@-]|[<>\x00-\x1f]/.test(portfolio)){throw Error('Semak gelaran atau portfolio.');}
        const key=String(staff).trim().toUpperCase();if(usedStaff.has(key)){throw Error('Guru atau kumpulan '+staff+' telah dipilih dalam jawatan lain pada JK ini. Pilih seorang penyandang sekali sahaja.');}usedStaff.add(key);
        batch.push(record(title,staff,portfolio,row._manual731Original));
      }
      for(const row of draft.members){
        const staff=row.querySelector('[data-ajk-select]')?.value||'',portfolio=row.querySelector('[data-ajk-tugas-khas]')?.value.trim()||'';
        if(!staff&&!portfolio)continue;
        if(!staff){throw Error('Pilih guru atau kumpulan yang sah.');}
        const key=String(staff).trim().toUpperCase();if(usedStaff.has(key)){throw Error('Guru atau kumpulan '+staff+' telah dipilih dalam JK ini. Pilih nama sekali sahaja.');}usedStaff.add(key);
        const prev=row._manual731Original,title=prev?.Peranan||(/^\s*(?:(?:jawatankuasa|jk)\s+)?panitia\b/i.test(name)?'AJK Panitia':'AJK');
        batch.push(record(title,staff,portfolio,prev));
      }

 return batch;
 }else{const jk=name;
  const batch=v5RowsForJk(jk).filter(r=>manual731AutoRole(r.Peranan)).map(r=>manual731ExistingRolePayload(r,year));
  const usedTitles=new Set();
  for(const row of draft.officers){
    const title=String(row.querySelector('input[data-induk-officer-title="true"]')?.value||'').trim();
    const id=String(row.querySelector('select[data-induk-officer-select="true"]')?.value||'').trim();
    if(!title&&!id)continue;
    if(!title||!id){throw Error('Isi jawatan dan pilih guru, atau padam baris yang tidak digunakan.');}
    if(/^[=+@-]|[<>\x00-\x1f]/.test(title)||title.length>120){throw Error('Gunakan nama jawatan biasa (maksimum 120 aksara).');}
    if(manual731AutoRole(title)){throw Error('Pengerusi dan Naib Pengerusi tidak perlu dilantik semula.');}
    const key=title.toLowerCase();
    if(usedTitles.has(key)){throw Error('Setiap jenis jawatan induk hanya boleh diwujudkan sekali.');}
    usedTitles.add(key);
    const prior=row._manual731Original;
    if(prior&&mpTitle(prior.Peranan)===mpTitle(title)&&String(prior.ID_Staf)===id)batch.push(manual731ExistingRolePayload(prior,year));
    else batch.push({kategori_pengurusan:draft.cat,jk_induk:jk,nama_jawatankuasa:jk,peranan:title,skop_tugas_kelas:prior?.Skop_Tugas_Kelas||jk,id_staf:id,tahun:year,status:'Aktif'});
  }

 return batch;
 }
}
function mpUpdate(){
 const count=new Set([...MP_DRAFTS.keys(),...Array.from(MP_REMOVALS.values(),j=>j.Nama_Jawatankuasa)]).size;
 const label=document.getElementById('mpDraftStatus'),save=document.getElementById('mpSaveAll'),discard=document.getElementById('mpDiscardAll');
 if(label)label.textContent=MP_UNCERTAIN?'Status simpan belum pasti — jangan ulang':MP_NEEDS_REFRESH?'Simpanan disahkan — muat semula data':!MP_BACKEND_READY?'Backend draf belum aktif':count?count+' JK dalam draf':MP_EDIT?'Sedang mengisi JK':'Tiada draf JK';
 if(save){save.disabled=MP_BUSY||MP_UNCERTAIN||MP_NEEDS_REFRESH||!MP_BACKEND_READY||(!count&&!MP_EDIT);save.title=MP_BACKEND_READY?'Simpan semua draf secara rasmi':'Backend Manual JK Draf R1 belum aktif';}
 if(discard)discard.disabled=MP_BUSY||(!count&&!MP_EDIT);
}
function mpCapture(){
 if(!MP_EDIT)return;
 const d={...MP_EDIT,officers:mpRows(MP_EDIT.kind==='sub'?'containerCustomOfficers':'containerIndukCustomOfficers'),members:MP_EDIT.kind==='sub'?mpRows('containerAjkRows'):[]};
 try{const batch=mpCollect(d),old=mpOfficial(d.name).map(r=>manual731ExistingRolePayload(r,d.year));
  if(mpKey(batch)===mpKey(old))MP_DRAFTS.delete(d.name);else MP_DRAFTS.set(d.name,d);
 }catch(e){MP_DRAFTS.set(d.name,d);}
 mpUpdate();
}
function mpLeave(){if(MP_EDIT){mpCapture();MP_EDIT=null;clearManualV3Dirty();mpUpdate();}}
function mpStageCurrent(){
 if(MP_BUSY||MP_NEEDS_REFRESH||!MP_EDIT)return;
 mpCapture();const d=MP_DRAFTS.get(MP_EDIT.name);
 if(!d){Swal.fire('Tiada perubahan','Pengisian sama seperti rekod rasmi.','info');return;}
 try{mpCollect(d);Swal.fire({title:'Draf dikekalkan',text:'Boleh teruskan JK lain. Tekan Simpan Semua apabila lengkap.',icon:'success',timer:1400,showConfirmButton:false});}
 catch(e){Swal.fire('Draf belum lengkap',String(e.message||e)+'. Draf dikekalkan untuk sambung kemudian.','info');}
}
function mpRestore(name){
 const d=MP_DRAFTS.get(name);if(!d)return;
 const officers=document.getElementById(d.kind==='sub'?'containerCustomOfficers':'containerIndukCustomOfficers');
 officers.replaceChildren(...d.officers);
 if(d.kind==='sub'){document.getElementById('containerAjkRows').replaceChildren(...d.members);v5FilterAjkChoices();v5SetSubEditMode(true);}else v4SetIndukEditMode(true);
}
const MP_SUB_OPEN=window.openSubJkDetail,MP_INDUK_OPEN=window.openIndukOverview,MP_SHOW=window.showView;
const MP_SUB_MODE=window.v5SetSubEditMode,MP_INDUK_MODE=window.v4SetIndukEditMode;
window.v5SetSubEditMode=function(edit){MP_SUB_MODE(edit);if(edit&&!MP_OPENING){MP_EDIT={kind:'sub',name:activeSubJkName,cat:activeCategoryInduk,year:manualV3Year()};mpUpdate();}};
window.v4SetIndukEditMode=function(edit){MP_INDUK_MODE(edit);if(edit&&!MP_OPENING){MP_EDIT={kind:'induk',name:'JK Induk '+activeCategoryInduk,cat:activeCategoryInduk,year:manualV3Year()};mpUpdate();}};
window.showView=function(id,evt){if(!MP_OPENING)mpLeave();return MP_SHOW(id,evt);};
window.openSubJkDetail=function(cat,name){
 if(MP_BUSY||MP_NEEDS_REFRESH)return;
 mpLeave();if([...MP_REMOVALS.values()].some(j=>j.Nama_Jawatankuasa===name)){Swal.fire('Draf gugur','Batalkan gugur di Master Jawatankuasa untuk mengedit JK ini.','info');return;}
 MP_OPENING=true;try{MP_SUB_OPEN(cat,name);}finally{MP_OPENING=false;}mpRestore(name);mpUpdate();
};
window.openIndukOverview=function(cat){if(MP_BUSY||MP_NEEDS_REFRESH)return;mpLeave();MP_OPENING=true;try{MP_INDUK_OPEN(cat);}finally{MP_OPENING=false;}mpRestore('JK Induk '+cat);mpUpdate();};
function mpCancelEditor(kind){
 const name=kind==='sub'?activeSubJkName:'JK Induk '+activeCategoryInduk;
 MP_DRAFTS.delete(name);MP_EDIT=null;clearManualV3Dirty();
 if(kind==='sub')openSubJkDetail(activeCategoryInduk,name);else openIndukOverview(activeCategoryInduk);mpUpdate();
}
window.v5CancelSub=()=>mpCancelEditor('sub');window.v5CancelInduk=()=>mpCancelEditor('induk');
async function mpStageRemoval(id){
 if(MP_BUSY||MP_NEEDS_REFRESH)return;mpLeave();id=String(id);
 const j=ALL_JAWATANKUASA.find(r=>String(r.ID_Tugasan)===id);if(!j)return;
 if(MP_REMOVALS.has(id)){MP_REMOVALS.delete(id);renderMasterJawatankuasaTable();mpUpdate();return;}
 if(MANUAL_V3_ALL_SCHOOL_SCOPES.includes(j.Nama_Jawatankuasa)||V66_UNITS.some(u=>j.Nama_Jawatankuasa==='JK Induk '+u)){Swal.fire('Skop sistem','JK ini digunakan oleh pengurusan operasi sekolah.','warning');return;}
 if(V66_LINKS.some(r=>String(r.Sesi)===manualV3Year()&&String(r.ID_Tugasan)===id)){Swal.fire('Rujukan silang aktif','Buang rujukan silang JK dahulu.','warning');return;}
 const ans=await Swal.fire({title:'Gugurkan '+j.Nama_Jawatankuasa+'?',text:'Draf sahaja. Apabila Simpan Semua, JK dikeluarkan daripada sesi ini; sejarah dikekalkan dan pelantikan aktif ditamatkan atau dibatalkan mengikut tarikh. Draf pengisian JK ini akan diabaikan.',icon:'warning',showCancelButton:true,confirmButtonText:'Draf Gugur',cancelButtonText:'Batal'});
 if(!ans.isConfirmed)return;MP_REMOVALS.set(id,{...j});renderMasterJawatankuasaTable();mpUpdate();
}
function mpDefaults(name,items,remove){
 const today=manualV3LocalToday_(),year=manualV3Year(),old=mpOfficial(name),starts=[...new Set(old.map(r=>r.Tarikh_Mula_Normal||manual72aDate(r.Tarikh_Mula)))];
 const date=Number(year)>Number(today.slice(0,4))?year+'-01-01':Number(year)<Number(today.slice(0,4))?year+'-12-31':today;
 const proposed=items.map(r=>({ID_Staf:r.id_staf,Kategori_Pengurusan:r.kategori_pengurusan,JK_Induk:r.jk_induk,Nama_Jawatankuasa:r.nama_jawatankuasa,Tahun:r.tahun}));
 const correction=!remove&&old.length&&starts.length===1&&starts[0]&&JSON.stringify(old.map(manual72aScope).sort())===JSON.stringify(proposed.map(manual72aScope).sort());
 return {date:correction?starts[0]:!remove&&starts.length===1&&starts[0]>today?starts[0]:date,mode:correction?'PINDAAN_MAKLUMAT':'PENGAGIHAN'};
}
function mpBatchLockBusy(res){return res?.success===false&&res.errorCode==='MP_BATCH_LOCK_BUSY'&&res.writeState==='NOT_STARTED'&&res.retryable===true;}
window.mpSaveAll=async function(){
 if(MP_BUSY||MP_NEEDS_REFRESH||MP_UNCERTAIN)return;if(!MP_BACKEND_READY)return Swal.fire('Backend belum aktif','Simpanan draf memerlukan backend Manual JK Draf R1. Jangan gunakan backend lama.','warning');mpCapture();
 if(MANUAL73_LOADED_YEAR!==manualV3Year())return Swal.fire('Sesi belum dimuatkan','Muat semula dahulu.','warning');
 const year=manualV3Year(),removed=new Map(Array.from(MP_REMOVALS.values(),j=>[j.Nama_Jawatankuasa,j]));
 const names=[...new Set([...MP_DRAFTS.keys(),...removed.keys()])];if(!names.length)return;
 const entries=[];
 for(const name of names){try{const items=removed.has(name)?[]:mpCollect(MP_DRAFTS.get(name));entries.push({name,items,remove:removed.has(name),...mpDefaults(name,items,removed.has(name))});}catch(e){return Swal.fire('Draf belum lengkap',name+': '+String(e.message||e),'warning');}}
 const scopes=entries.map(x=>x.name),items=entries.flatMap(x=>x.items),E=manualV3Escape;
 const kept=manualV3CurrentRoles().filter(r=>!scopes.includes(r.Nama_Jawatankuasa));
 const audit=manualV3Audit(kept.concat(items.map(r=>({ID_Staf:r.id_staf,Nama_Jawatankuasa:r.nama_jawatankuasa,Peranan:r.peranan,Skop_Tugas_Kelas:r.skop_tugas_kelas,Tahun:year,Status:'Aktif'}))));
 MP_BUSY=true;mpUpdate();
 try{
 const result=await Swal.fire({title:'Simpan Semua Jawatankuasa',icon:'question',width:760,html:`<div class="text-left text-xs"><p class="mb-2">Sesi ${E(year)} · ${entries.length} JK · ${removed.size} gugur · ${audit.issues.length} isu audit keseluruhan. Semak tarikh kuat kuasa setiap JK. Rekod yang tidak berubah kekal.</p><div class="max-h-80 overflow-y-auto space-y-2">${entries.map((x,i)=>`<div class="border rounded-lg p-2"><b>${E(x.name)}</b> · ${x.remove?'Gugur JK':x.items.length+' pengisian'}<div class="flex gap-2 mt-1 flex-wrap"><input aria-label="Tarikh kuat kuasa" id="mpDate${i}" type="date" class="border rounded p-1" value="${E(x.date)}" min="${year}-01-01" max="${year}-12-31"><select aria-label="Jenis simpanan" id="mpMode${i}" class="border rounded p-1"><option value="PENGAGIHAN" ${x.mode==='PENGAGIHAN'?'selected':''}>Kemaskini Pengagihan</option>${x.remove?'':`<option value="PINDAAN_MAKLUMAT" ${x.mode==='PINDAAN_MAKLUMAT'?'selected':''}>Pindaan Maklumat / Ejaan</option>`}</select></div></div>`).join('')}</div><label class="block font-bold mt-2">Sebab perubahan</label><input id="mpReason" maxlength="180" value="Kemaskini Manual Pengurusan" class="border rounded p-2 w-full"><p class="mt-2 text-slate-500">Pindaan ejaan menggunakan tarikh mula asal. Penamatan pelantikan yang telah bermula mesti selepas tarikh mula asal. JK yang belum bermula boleh dibatalkan tanpa memadam sejarah.</p></div>`,showCancelButton:true,confirmButtonText:'Sahkan & Simpan Semua',cancelButtonText:'Semak Semula',preConfirm:()=>{const reason=document.getElementById('mpReason').value.trim();if(!reason||/^[=+@-]|[<>\x00-\x1f]/.test(reason)){Swal.showValidationMessage('Sebab perubahan tidak sah.');return false;}const opts=entries.map((x,i)=>({name:x.name,effective_date:document.getElementById('mpDate'+i).value,save_mode:document.getElementById('mpMode'+i).value,change_reason:reason}));if(opts.some(x=>!/^\d{4}-\d{2}-\d{2}$/.test(x.effective_date)||x.effective_date.slice(0,4)!==year)){Swal.showValidationMessage('Semak tarikh setiap JK.');return false;}return opts;}});
 if(!result.isConfirmed)return;
 const payload={action:'savePerananStafV2',target_year:year,manual73_committee:true,manual_jk_batch:true,allow_empty:true,scopes_to_clear:scopes,expected_scope_ids:scopes.flatMap(n=>mpOfficial(n).map(r=>String(r.ID_Peranan||''))).sort(),expected_scope_revisions:scopes.flatMap(n=>mpOfficial(n).map(manual72aRevision)).sort(),jk_options:result.value,jk_remove_ids:[...MP_REMOVALS.keys()],jk_remove_revisions:[...MP_REMOVALS.values()].map(j=>JSON.stringify(['ID_Tugasan','Nama_Jawatankuasa','Kategori_Pengurusan','JK_Induk','Seksyen','Susunan','Unit_Penyelia','Peranan','Jenis_Skop','Ada_Penyelaras'].map(k=>String(j[k]??'')))),data:items};
 showLoader('Menyimpan semua draf jawatankuasa…');
 let res;
 try{
  res=await postToBackend(payload);
  // Exactly one retry, only on the new authenticated server's explicit
  // pre-write lock rejection. No retry on timeout, stale revisions or rollback.
  if(mpBatchLockBusy(res)){
   showLoader('Pelayan sibuk. Mencuba semula sekali…');
   await new Promise(resolve=>setTimeout(resolve,1800+Math.floor(Math.random()*700)));
   res=await postToBackend(payload);
  }
 }catch(e){
  MP_UNCERTAIN=true;hideLoader();mpUpdate();
  await Swal.fire('Status simpan belum pasti','Respons tidak diterima. Semak Executions dan rekod rasmi dahulu; jangan ulang simpan. Draf dikekalkan. '+String(e.message||e),'warning');return;
 }
 if(!res||typeof res.success!=='boolean'){
  MP_UNCERTAIN=true;hideLoader();mpUpdate();
  await Swal.fire('Status simpan belum pasti','Respons simpan tidak lengkap. Draf dikekalkan. Semak rekod rasmi sebelum tindakan lanjut.','warning');return;
 }
 if(!res.success){
  if(String(res.error||'').includes('PEMULIHAN DIPERLUKAN'))MP_UNCERTAIN=true;
  hideLoader();mpUpdate(); // popup must be reachable BEFORE awaiting dismissal
  if(mpBatchLockBusy(res))await Swal.fire('Pelayan sedang sibuk','Kedua-dua percubaan belum mula menulis. Semua draf kekal. Cuba Simpan Semua sekali lagi apabila pelayan lapang.','warning');
  else await manualV3ShowSaveError(Error(res.error||'Gagal simpan draf.'));
  return;
 }
 // Only a confirmed success clears drafts. Do not resend if refresh fails.
 MP_NEEDS_REFRESH=true;
 MP_DRAFTS.clear();MP_REMOVALS.clear();MP_EDIT=null;clearManualV3Dirty();
 let ok=false;try{ok=await fetchMasterStafData({postSave:true});}catch(e){console.error('[Manual JK] Simpan disahkan; muat semula gagal',e);}
 MP_NEEDS_REFRESH=!ok;hideLoader();mpUpdate();
 if(ok){renderSidebarMenu('main');showView('viewPengurusanJawatankuasa');await Swal.fire('Berjaya',res.message||'Semua draf disimpan.','success');}
 else await Swal.fire('Simpanan disahkan','Data baharu belum berjaya dimuatkan. Tekan Muat semula; jangan simpan semula.','warning');
 }catch(e){hideLoader();mpUpdate();if(MP_NEEDS_REFRESH)await Swal.fire('Simpanan disahkan','Data baharu perlu dimuat semula. Jangan simpan semula.','warning');else await manualV3ShowSaveError(e);}
 finally{hideLoader();MP_BUSY=false;mpUpdate();}
};
window.mpDiscardAll=async function(){if(MP_BUSY)return;const ans=await Swal.fire({title:'Buang semua draf JK?',text:MP_UNCERTAIN?'Status simpan belum pasti. Buang draf hanya selepas menyemak rekod rasmi.':'Rekod rasmi tidak berubah.',icon:'warning',showCancelButton:true,confirmButtonText:'Buang Draf',cancelButtonText:'Batal'});if(!ans.isConfirmed)return;const ed=MP_EDIT;MP_DRAFTS.clear();MP_REMOVALS.clear();MP_EDIT=null;if(MP_UNCERTAIN){MP_UNCERTAIN=false;MP_NEEDS_REFRESH=true;}if(ed){clearManualV3Dirty();if(ed.kind==='sub')openSubJkDetail(ed.cat,ed.name);else openIndukOverview(ed.cat);}renderMasterJawatankuasaTable();mpUpdate();};
function mpPending(){return !!(MP_EDIT||MP_DRAFTS.size||MP_REMOVALS.size);}
const MP_YEAR=window.onChangeTahunAktif,MP_REFRESH=window.fetchMasterStafData,MP_POST=window.postToBackend;
window.onChangeTahunAktif=async function(){if(mpPending()||MP_BUSY||MP_NEEDS_REFRESH){document.getElementById('selTahunAktif').value=MANUAL73_LOADED_YEAR;return Swal.fire('Draf JK','Simpan Semua atau buang draf sebelum menukar sesi.','info');}return MP_YEAR();};
window.fetchMasterStafData=async function(options){if(mpPending()&&!MP_BUSY){Swal.fire('Draf JK','Simpan Semua atau buang draf sebelum memuat semula data rasmi.','info');return false;}const ok=await MP_REFRESH(options);if(ok)MP_NEEDS_REFRESH=false;mpUpdate();return ok;};
window.postToBackend=async function(payload){
 const action=String(payload.action||'');
 if((mpPending()||MP_NEEDS_REFRESH||MP_UNCERTAIN)&&!payload.manual_jk_batch&&/^(save|delete|update|manualV\d.*(?:Save|Delete|Commit|Init)|fiDynamic(?:Save|Delete|Setup)|manualCalendar7Batch)/i.test(action))throw Error('Selesaikan draf jawatankuasa melalui Simpan Semua atau Buang Draf terlebih dahulu.');
 return MP_POST(payload);
};
window.addEventListener('beforeunload',e=>{if(mpPending()||MP_BUSY||MP_UNCERTAIN){e.preventDefault();e.returnValue='';}});
mpUpdate();


// Explicit preparation management; existing authenticated Manual actions only.
function mpPrepPanel(){
 const E=manualV3Escape,rows=MP_ARCHIVED_JK.map(j=>'<div class="flex items-center gap-2 border-t py-2"><span class="flex-1 text-xs">'+E(mpTitle(j.Nama_Jawatankuasa))+'</span><button class="border rounded-lg px-3 py-2 text-xs" data-id="'+E(j.ID_Tugasan)+'" onclick="mpRestoreArchivedJk(this.dataset.id)">Pulihkan</button></div>').join('');
 return '<div class="bg-white border rounded-2xl p-4 mb-4"><div class="flex flex-wrap items-center gap-3"><div class="flex-1"><p class="font-extrabold text-sm">Persediaan Sesi '+E(manualV3Year())+'</p><p class="text-xs text-slate-500">Semak sejarah percubaan, pembatalan sebelum kuat kuasa dan JK arkib yang layak. Rekod rasmi kekal.</p></div><button type="button" class="border rounded-lg px-3 py-2 text-xs font-bold" onclick="mpFreshStart()">Semak &amp; Bersihkan Persediaan</button></div>'+(rows?'<details class="mt-3"><summary class="text-xs font-bold cursor-pointer">Arkib JK ('+MP_ARCHIVED_JK.length+')</summary>'+rows+'</details>':'')+'</div>';
}
async function mpFreshStart(){
 if(mpPending()||MP_BUSY||MP_NEEDS_REFRESH)return Swal.fire('Draf JK','Simpan atau buang draf dan muat semula data dahulu.','info');
 const year=manualV3Year();if(year!==MANUAL73_LOADED_YEAR)return Swal.fire('Sesi belum tersedia','Muat semula data dahulu.','warning');
 MP_BUSY=true;showLoader('Menyemak sejarah persediaan…');
 try{
  const r=await postToBackend({action:'savePerananStafV2',target_year:year,freshStart:'PREVIEW'});hideLoader();if(!r?.success)throw Error(r?.error||'Semakan gagal.');
  const c=r.counts||{},n=Number(c.sejarah||0)+Number(c.pembatalan||0)+Number(c.arkibJk||0),text='Sesi '+year+' · '+r.tarikh+'\nSejarah percubaan: '+c.sejarah+'\nPembatalan sebelum mula: '+c.pembatalan+'\nJK arkib tanpa rujukan: '+c.arkibJk+'\nSejarah dilindungi / belum pasti: '+c.terlindung+'\nPelantikan aktif kekal. Sandaran dibuat sebelum pembersihan.';
  if(!n)return await Swal.fire('Tiada rekod layak',text,'info');
  const a=await Swal.fire({title:'Bersihkan persediaan?',text,icon:'warning',showCancelButton:true,confirmButtonText:'Sahkan pembersihan',cancelButtonText:'Batal'});if(!a.isConfirmed||year!==manualV3Year())return;
  showLoader('Membuat sandaran dan membersihkan…');
  const done=await postToBackend({action:'savePerananStafV2',target_year:year,freshStart:'APPLY',confirmed:true,digest:r.digest});if(!done?.success)throw Error(done?.error||'Pembersihan tidak disahkan.');
  if(!await fetchMasterStafData({postSave:true}))MP_NEEDS_REFRESH=true;hideLoader();v4OpenCatalog('seksyen');await Swal.fire('Berjaya',done.message+(done.backup?' ID sandaran: '+done.backup:''),'success');
 }catch(e){hideLoader();await Swal.fire('Semak semula',e.message,'error');}finally{hideLoader();MP_BUSY=false;mpUpdate();}
}
async function mpDeleteSection(id){
 if(mpPending()||MP_BUSY||MP_NEEDS_REFRESH)return Swal.fire('Draf JK','Simpan atau buang draf dahulu.','info');
 const s=ALL_SEKSYEN.find(x=>String(x.ID_Seksyen)===String(id));if(!s)return;
 const year=manualV3Year(),a=await Swal.fire({title:'Padam seksyen persediaan?',text:mpTitle(s.Nama_Seksyen)+' · Sesi '+year+'. Hanya sebelum sesi bermula dan tanpa rujukan. Tiada JK dipadam automatik.',icon:'warning',showCancelButton:true,confirmButtonText:'Padam',cancelButtonText:'Batal'});if(!a.isConfirmed||year!==manualV3Year()||mpPending()||MP_BUSY)return;
 MP_BUSY=true;showLoader('Menyemak seksyen…');try{const r=await postToBackend({action:'saveManualV4Section',data:{ID_Seksyen:id,Nama_Seksyen:s.Nama_Seksyen,Kategori_Pengurusan:s.Kategori_Pengurusan,delete_before_start:true,confirmed:true}});if(!r?.success)throw Error(r?.error||'Padam gagal.');if(!await fetchMasterStafData({postSave:true}))MP_NEEDS_REFRESH=true;hideLoader();v4OpenCatalog('seksyen');}
 catch(e){hideLoader();await Swal.fire('Seksyen dilindungi',e.message,'warning');}finally{hideLoader();MP_BUSY=false;mpUpdate();}
}
async function mpRestoreArchivedJk(id){
 if(mpPending()||MP_BUSY||MP_NEEDS_REFRESH)return Swal.fire('Draf JK','Simpan atau buang draf dahulu.','info');
 const j=MP_ARCHIVED_JK.find(x=>String(x.ID_Tugasan)===String(id));if(!j)return;
 const year=manualV3Year(),a=await Swal.fire({title:'Pulihkan JK?',text:mpTitle(j.Nama_Jawatankuasa)+' · Pelantikan tamat tidak diaktifkan semula.',icon:'question',showCancelButton:true,confirmButtonText:'Pulihkan'});if(!a.isConfirmed||year!==manualV3Year()||mpPending()||MP_BUSY)return;
 MP_BUSY=true;showLoader('Memulihkan jawatankuasa…');try{const r=await postToBackend({action:'saveMasterJawatankuasaV2',data:{ID_Tugasan:id,restore_archived:true,confirmed:true}});if(!r?.success)throw Error(r?.error||'Pulih gagal.');if(!await fetchMasterStafData({postSave:true}))MP_NEEDS_REFRESH=true;hideLoader();v4OpenCatalog('seksyen');}
 catch(e){hideLoader();await Swal.fire('Tidak berjaya',e.message,'error');}finally{hideLoader();MP_BUSY=false;mpUpdate();}
}
