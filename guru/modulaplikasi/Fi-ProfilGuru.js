(function(){'use strict';
const BUILD='EFAIL-V2.0-UAT',$=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('ms-MY',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Kuala_Lumpur'});};
const bytesB64=buf=>{const u=new Uint8Array(buf);let s='';for(let x=0;x<u.length;x+=8192)s+=String.fromCharCode(...u.subarray(x,x+8192));return btoa(s);};
let allowed=false,cacheUid='',epoch=0,profileState=null,profilePhoto='',profileSeq=0,suppBusy=false,lastRoleCheck=0,checkingRole=false,profileDirty=false,editVersion=0,refreshingProfile=false;
function sessionValid(){return allowed&&!!cacheUid&&parent.FiAuthenticatedUser?.uid===cacheUid;}
function msg(id,s,error=false){$(id).textContent=s;$(id).classList.toggle('error',error);}
async function request(operation,body={}){const gen=epoch,uid=cacheUid;if(!sessionValid()||!['efailProfileGet','efailProfileSave','efailProfileRoster'].includes(operation)||typeof parent.FiDashboard?.oprRequest!=='function')throw Error('Akses profil tidak sah.');const r=await parent.FiDashboard.oprRequest({operation,...body},uid,window);if(gen!==epoch||!sessionValid())throw Error('Sesi berubah.');if(r?.build!==BUILD)throw Error('Sambungan Fi-Sync belum tersedia.');return r;}
const P_TABLE={experience:{title:'Pengalaman mengajar',cols:[['subject','Mata pelajaran'],['type','Opsyen / elektif'],['duration','Tempoh']]},resource:{title:'Kakitangan sumber',cols:[['subject','Mata pelajaran'],['duration','Tahun / tempoh']]},exam:{title:'Pemeriksa kertas peperiksaan',cols:[['subject','Mata pelajaran'],['duration','Tempoh']]},courses:{title:'Kursus dan latihan',cols:[['name','Nama kursus'],['date','Tarikh'],['duration','Tempoh'],['place','Tempat']]}};
function pField(key,label,value,type='text'){return '<label class="profile-field">'+esc(label)+'<input data-pfield="'+esc(key)+'" type="'+type+'" maxlength="500" value="'+esc(value||'')+'"></label>';}
function pRows(key,rows,editable){const def=P_TABLE[key];return '<section class="profile-section"><h3>'+esc(def.title)+'</h3><div data-prows="'+key+'">'+rows.map(row=>pRow(key,row,editable)).join('')+'</div>'+(editable?'<button type="button" data-padd="'+key+'">＋ Tambah rekod</button>':'')+'</section>';}
function pRow(key,row,editable){return '<div class="profile-repeat">'+P_TABLE[key].cols.map(([k,l])=>'<label>'+esc(l)+'<input type="'+(k==='date'?'date':'text')+'" data-col="'+k+'" maxlength="160" value="'+esc(row[k]||'')+'"></label>').join('')+(editable?'<button type="button" data-premove aria-label="Buang baris">×</button>':'')+'</div>';}
function pChoices(key,choices,values){return '<div class="profile-choices">'+choices.map(v=>'<label><input type="checkbox" data-choice="'+key+'" value="'+esc(v)+'"'+(values.includes(v)?' checked':'')+'> '+esc(v)+'</label>').join('')+'</div>';}
function renderProfile(r){
 profileState=r;profileDirty=false;profilePhoto=r.form.photo||'';const a=r.auto,f=r.form;
 const autoRows=[['Nama penuh',a.name],['ID Staf',a.id],['No. kad pengenalan',a.ic],['Kategori',a.category],['Gred',a.grade],['Opsyen utama',a.option],['Tarikh masuk sekolah',a.schoolSince]];
 const list=(title,rows,cols)=>'<section class="profile-section"><h3>'+esc(title)+'</h3><div class="profile-table"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c[1])+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(row=>'<tr>'+cols.map(c=>'<td>'+esc(Array.isArray(row[c[0]])?row[c[0]].join(', '):row[c[0]]??'')+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+cols.length+'">Tiada rekod / belum tersedia</td></tr>')+'</tbody></table></div></section>';
 $('profile-body').innerHTML='<section class="profile-section profile-main"><div><h3>Butiran diri · Master Staf</h3><div class="profile-readonly">'+autoRows.map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v||'—')+'</b></div>').join('')+'</div></div><div class="profile-photo"><div id="profile-image"></div>'+(r.editable?'<label>Gambar JPEG / PNG (maks. 160 KiB)<input type="file" id="profile-photo-input" accept="image/jpeg,image/png"></label><button type="button" id="profile-photo-remove">Buang gambar</button>':'')+'</div></section>'+
 '<section class="profile-section"><h3>Maklumat perkhidmatan</h3><div class="profile-fields"><label class="profile-field">Jantina<select data-pfield="gender">'+['','Lelaki','Perempuan'].map(x=>'<option value="'+x+'"'+(f.gender===x?' selected':'')+'>'+ (x||'Pilih')+'</option>').join('')+'</select></label>'+pField('birth','Tarikh lahir',f.birth,'date')+pField('appointed','Tarikh lantikan',f.appointed,'date')+pField('confirmed','Tarikh pengesahan jawatan',f.confirmed,'date')+pField('primary','Pengalaman sekolah rendah',f.primary)+pField('secondary','Pengalaman sekolah menengah',f.secondary)+'</div></section>'+
 '<section class="profile-section"><h3>Kelulusan akademik</h3>'+pChoices('academic',r.academic,f.academic)+'<h3>Kelulusan ikhtisas</h3>'+pChoices('professional',r.professional,f.professional)+pField('qualification','Butiran kelulusan (program / institusi)',f.qualification)+'</section>'+
 Object.keys(P_TABLE).map(k=>pRows(k,f[k]||[],r.editable)).join('')+
 '<p class="subtle">'+esc(a.jwStatus)+'</p>'+list('Pengajaran · automatik',a.teaching,[['subject','Subjek'],['classes','Kelas'],['periods','Waktu']])+
 '<p class="subtle">'+esc(a.manualStatus)+'</p>'+list('Jawatan sekolah · automatik',a.duties,[['unit','Unit'],['role','Jawatan'],['committee','Jawatankuasa'],['portfolio','Portfolio']])+
 (r.editable?'<label class="profile-confirm"><input id="profile-confirm" type="checkbox"> Saya mengaku maklumat yang diberikan adalah benar.</label>':'');
 $('profile-actions').hidden=!r.editable;
 if(!r.editable)$('profile-body').querySelectorAll('input,select,button').forEach(x=>x.disabled=true);
 paintPhoto();
 msg('profile-message',r.submittedAt?'Profil dimuktamadkan: '+fmtDate(r.submittedAt):'Belum dimuktamadkan. Profil lengkap dijana selepas pengesahan guru.');
}
function paintPhoto(){const e=$('profile-image');if(!e)return;e.replaceChildren();if(!profilePhoto){e.textContent='Gambar guru';return;}const img=document.createElement('img');img.alt='Gambar profil';img.src='data:image/'+(profilePhoto.startsWith('iVBOR')?'png':'jpeg')+';base64,'+profilePhoto;e.append(img);}
function markEdited(){profileDirty=true;editVersion++;}
function fillRoster(list){$('profile-person').innerHTML='<option value="">Profil saya</option>'+list.teachers.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('');$('profile-roster').hidden=false;}
async function refreshOwnProfile(){
 if(!sessionValid()||!profileState?.editable||suppBusy||refreshingProfile||profileDirty||$('profile-person').value)return;
 const seq=profileSeq,version=editVersion;refreshingProfile=true;lastRoleCheck=Date.now();
 try{
  const r=await request('efailProfileGet',{forceFresh:true});
  if(seq!==profileSeq||!sessionValid()||suppBusy||profileDirty||version!==editVersion)return;
  // No rebuilding the form when the backend returned identical information.
  const comparable=x=>{const {__profileCache,status,...data}=x;return JSON.stringify(data);};
  if(comparable(r)!==comparable(profileState))renderProfile(r);else profileState=r;
  if(!r.canReview){$('profile-roster').hidden=true;$('profile-person').replaceChildren();}
 }catch(e){/* keep the last verified display; manual refresh remains available */}
 finally{if(seq===profileSeq)refreshingProfile=false;}
}
async function loadProfile(id='',forceFresh=false){
 if(!sessionValid()||suppBusy)return;const seq=++profileSeq;profileState=null;profilePhoto='';profileDirty=false;refreshingProfile=false;checkingRole=false;$('profile-body').textContent='Memuatkan profil…';$('profile-actions').hidden=true;msg('profile-message','');
 try{
  const r=await request('efailProfileGet',{...(id?{staffId:id}:{}),...(forceFresh?{forceFresh:true}:{})});if(seq!==profileSeq||!sessionValid())return;renderProfile(r);lastRoleCheck=Date.now()-Math.min(90000,r.__profileCache?.ageMs||0);
  if(!r.canReview){$('profile-roster').hidden=true;$('profile-person').replaceChildren();}
  if(!id&&r.__profileCache?.refresh)void refreshOwnProfile();
  if(r.canReview&&!id){const list=await request('efailProfileRoster',forceFresh?{forceFresh:true}:{});if(seq!==profileSeq||!sessionValid()||!profileState?.canReview)return;fillRoster(list);}
 }catch(e){if(seq===profileSeq)msg('profile-message',e.message,true);}
}
function collectProfile(){const form={photo:profilePhoto};$('profile-body').querySelectorAll('[data-pfield]').forEach(x=>form[x.dataset.pfield]=x.value);for(const k of ['academic','professional'])form[k]=[...$('profile-body').querySelectorAll('[data-choice="'+k+'"]:checked')].map(x=>x.value);for(const k of Object.keys(P_TABLE))form[k]=[...$('profile-body').querySelectorAll('[data-prows="'+k+'"] .profile-repeat')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-col]')].map(e=>[e.dataset.col,e.value])));return form;}
async function saveProfile(mode){
 if(!sessionValid()||!profileState?.editable||suppBusy)return;const confirm=!!$('profile-confirm')?.checked;if(mode==='submit'&&!confirm){msg('profile-message','Sila tandakan pengakuan maklumat benar.',true);return;}
 suppBusy=true;const seq=profileSeq,version=editVersion,form=collectProfile();$('profile-person').disabled=true;$('profile-submit').disabled=$('profile-draft').disabled=true;
 try{const r=await request('efailProfileSave',{mode,confirm,form,expectedRevision:profileState.revision});
 if(seq!==profileSeq)return;Object.assign(profileState,r,{form});if(version===editVersion)profileDirty=false;msg('profile-message',mode==='submit'?'Profil dimuktamadkan. PDF versi baharu akan dijana oleh pengarkiban automatik.':'Draf disimpan. Dokumen rasmi belum berubah.');
 }catch(e){if(seq===profileSeq)msg('profile-message',e.message,true);}finally{if(seq===profileSeq&&sessionValid()){suppBusy=false;$('profile-person').disabled=false;$('profile-submit').disabled=$('profile-draft').disabled=false;}}
}
$('profile-body').onclick=e=>{if(!profileState?.editable||suppBusy)return;const add=e.target.closest('[data-padd]'),remove=e.target.closest('[data-premove]');if(add){const k=add.dataset.padd,box=$('profile-body').querySelector('[data-prows="'+k+'"]');if(box.children.length<(k==='courses'?80:40)){box.insertAdjacentHTML('beforeend',pRow(k,{},true));markEdited();}}else if(remove){remove.closest('.profile-repeat').remove();markEdited();}else if(e.target.id==='profile-photo-remove'){profilePhoto='';paintPhoto();markEdited();}};
$('profile-body').oninput=()=>{if(profileState?.editable)markEdited();};
$('profile-body').onchange=async e=>{if(e.target.id!=='profile-photo-input'||!profileState?.editable)return;const file=e.target.files?.[0];if(!file)return;const seq=profileSeq;markEdited();if(file.size>163840||!['image/jpeg','image/png'].includes(file.type)){msg('profile-message','Gambar JPEG/PNG maksimum 160 KiB.',true);return;}const b64=bytesB64(await file.arrayBuffer());if(seq!==profileSeq)return;profilePhoto=b64;paintPhoto();markEdited();};
$('profile-draft').onclick=()=>saveProfile('draft');$('profile-submit').onclick=()=>saveProfile('submit');

$('profile-person').onchange=()=>loadProfile($('profile-person').value);
$('profile-retry').onclick=()=>{if(profileDirty&&!window.confirm('Perubahan belum disimpan. Muat semula profil?'))return;loadProfile($('profile-person').value,true);};
function revoke(){epoch++;profileSeq++;allowed=false;cacheUid='';profileState=null;profilePhoto='';suppBusy=false;profileDirty=false;refreshingProfile=false;checkingRole=false;editVersion++;$('profile-body').replaceChildren();$('profile-person').replaceChildren();$('profile-person').disabled=false;$('profile-roster').hidden=true;$('profile-actions').hidden=true;msg('profile-message','');$('profile-app').hidden=true;$('gate').hidden=false;$('gate').textContent='Buka Profil Guru melalui Dashboard Guru.';}
function start(){if(sessionValid())return;revoke();const uid=parent.FiAuthenticatedUser?.uid;if(!uid)return;cacheUid=uid;allowed=true;$('gate').hidden=true;$('profile-app').hidden=false;loadProfile();}
window.addEventListener('message',e=>{if(parent===window||e.origin!==location.origin||e.source!==parent||e.data?.type!=='SEMAKMUR_PROFILE_ACCESS')return;e.data.allowed===true?start():revoke();});
window.addEventListener('pagehide',revoke);
setInterval(async()=>{if(!allowed)return;if(!sessionValid()){revoke();return;}if(profileState?.editable&&Date.now()-lastRoleCheck>=90000)void refreshOwnProfile();if(profileState&&!profileState.editable&&!checkingRole&&Date.now()-lastRoleCheck>=90000){const seq=profileSeq;checkingRole=true;try{await request('efailProfileRoster',{forceFresh:true});if(seq===profileSeq)lastRoleCheck=Date.now();}catch(e){if(seq===profileSeq){revoke();$('gate').textContent='Akses semakan profil tidak dapat disahkan. Buka semula melalui header.';}}finally{if(seq===profileSeq)checkingRole=false;}}},10000);
if(parent!==window)parent.postMessage({type:'SEMAKMUR_PROFILE_REQUEST'},location.origin);else revoke();
})();
