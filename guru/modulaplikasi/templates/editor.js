/* Admin-only PDF import, mapping review and publish. State lives only until
 * publish; the server validates the entire registry entry and all assets. */
(function(){
 const W=595.5,H=842.25,keys={title:'Tajuk',date:'Tarikh',day:'Hari',time:'Masa',location:'Lokasi',target:'Sasaran',visitor:'Pelawat',visitorCategory:'Kategori pelawat',visitorName:'Nama pelawat',objective:'Objektif',strength:'Kekuatan',improve:'Penambahbaikan',owner:'Nama pelapor',reported:'Masa laporan',reviewer:'Nama GPK',reviewed:'Masa semakan',approver:'Nama GB',approved:'Masa sah',status:'Status',photo1:'Gambar 1',photo2:'Gambar 2',photo3:'Gambar 3',photo4:'Gambar 4'};
 let d=null,host=null,api=null,selected='title',generation=0,previewMode=false;
 const el=id=>host?.querySelector('#'+id),toEntries=()=>d?[...d.map.fields,...d.map.photos.map((b,i)=>({...b,key:'photo'+(i+1)}))]:[];
 const lookup=()=>selected.startsWith('photo')?d.map.photos[Number(selected.slice(5))-1]:d.map.fields.find(b=>b.key===selected);
 const sample=()=>({...api.empty(),unit:d.unit,folder:'Contoh',title:'Program Pemerkasaan Pembelajaran',date:'2026-12-03',start:'08:00',end:'11:30',location:'Dewan Sri Makmur',target:'Guru dan murid',visitor:'Ada',visitorCategory:'PPD',visitorName:'Pegawai Pendidikan Daerah',objective:'• Objektif pertama\n• Objektif kedua\n• Objektif ketiga\n• Objektif keempat\n• Objektif kelima',strength:'• Kekuatan pertama\n• Kekuatan kedua\n• Kekuatan ketiga\n• Kekuatan keempat\n• Kekuatan kelima',improve:'• Cadangan pertama\n• Cadangan kedua\n• Cadangan ketiga\n• Cadangan keempat\n• Cadangan kelima',owner:'Nama Penuh Guru Pelapor',reviewer:'GPK Pentadbiran',status:'approved',history:[{action:'Dihantar untuk semakan',by:'Nama Penuh Guru Pelapor',at:'2026-12-03T01:00:00Z'},{action:'Disemak GPK',by:'Nama Penuh Guru Penyemak',at:'2026-12-03T02:00:00Z'},{action:'Disahkan GB',by:'Nama Penuh Guru Besar',at:'2026-12-03T03:00:00Z'}]});
 function fakePhotos(){return ['#3c88ab','#cc8957','#528761','#826ca2'].map((col,i)=>{const c=document.createElement('canvas');c.width=640;c.height=420;const x=c.getContext('2d');x.fillStyle=col;x.fillRect(0,0,c.width,c.height);x.fillStyle='#ffffff';x.font='bold 42px Arial';x.textAlign='center';x.fillText('CONTOH '+(i+1),320,210);return c;});}
 function option(v,label,sel){return '<option '+(v===sel?'selected ':'')+'value="'+api.esc(v)+'">'+api.esc(label)+'</option>';}
 function fail(e){api.notify(e?.message||'Templat tidak dapat diproses.',true);}
 function form(){
  if(!d){return '<section class="panel"><h2>Tambah templat Canva</h2><p>PDF Standard · A4 potret · Halaman 1 berkod, halaman 2 tanpa kod. Fail dibaca pada peranti ini.</p><div class="fields"><label>Unit<select id="tpl-unit">'+api.units.map(u=>option(u,u,'Kurikulum')).join('')+'</select></label><label>Nama templat<input id="tpl-name" maxlength="80" placeholder="Contoh: HEM · Modern"></label></div><label class="upload">Pilih PDF Canva<input id="tpl-file" type="file" accept=".pdf,application/pdf"></label><div id="tpl-message" class="muted"></div><details><summary>Kod medan Canva</summary><p>Letakkan setiap kod pada halaman 1. Salin halaman tersebut dan padam kod sahaja pada halaman 2.</p><pre>TAJUK · TARIKH · HARI · MASA · LOKASI · SASARAN\nPELAWAT · KATEGORI_PELAWAT · NAMA_PELAWAT\nOBJEKTIF · KEKUATAN · PENAMBAHBAIKAN\nPELAPOR · MASA_LAPOR · GPK · MASA_SEMAK · GB · MASA_SAH\nGAMBAR_1 · GAMBAR_2 · GAMBAR_3 · GAMBAR_4\nSTATUS (pilihan)</pre><p>Balut tiap-tiap kod dengan dua kurungan kerinting, contoh: <code>{{TAJUK}}</code>.</p></details></section>';}
  return '<section class="panel"><div class="section-head"><h2>Semak pemetaan · '+api.esc(d.label)+'</h2><button type="button" class="secondary small" id="tpl-cancel">Batal import</button></div><p class="muted">Pilih medan pada halaman untuk mengalih atau ubah saiznya. Pastikan semua ruang teks dan empat bingkai gambar tepat sebelum terbit.</p><div class="tpl-layout"><div><div class="tpl-canvas"><img id="tpl-art" alt="Latar Canva"><div id="tpl-overlays"></div><canvas id="tpl-preview" hidden></canvas></div><button id="tpl-toggle" class="secondary">Tunjuk contoh penuh</button><p id="tpl-preview-msg" class="muted"></p></div><div class="tpl-controls"><label>Medan<select id="tpl-field">'+Object.entries(keys).map(([k,l])=>option(k,l,selected)).join('')+'</select></label><div class="fields" id="tpl-coords"></div><label id="tpl-legal"><input id="tpl-confirm" type="checkbox"> Saya telah menyemak semua medan, 4 gambar dan cap masa menggunakan contoh.</label><button id="tpl-publish">Terbitkan templat rasmi</button><p class="muted">Versi ini dikunci setelah diterbitkan. Untuk reka bentuk baharu, muat naik sebagai templat baharu.</p></div></div></section>';
 }
 function render(c,ctx){
  if(host!==c&&host&&!host.isConnected&&d){/* preserve active import when parent re-renders */}
  host=c;api=ctx;
  c.innerHTML='<section class="panel"><h2>Templat OPR</h2><p class="muted">Templat Canva asal dan 12 pilihan sistem tersedia. Templat yang dimuat naik dipilih mengikut unit. Hanya Admin Sistem boleh menerbitkan.</p>'+ (api.catalog.length?api.catalog.map(t=>'<article class="record"><div><strong>'+api.esc(t.label)+'</strong><div class="muted">'+api.esc(t.unit)+' · '+(t.active?'Aktif':'Tidak aktif')+'</div></div>'+(t.active?'<button class="secondary small" data-action="template-disable" data-id="'+api.esc(t.id)+'">Nyahaktif</button>':'<div class="record-actions"><button class="secondary small" data-action="template-enable" data-id="'+api.esc(t.id)+'">Aktifkan</button>'+(t.everUsed?'<span class="badge">Arkib dilindungi</span>':'<button class="secondary small danger" data-action="template-delete" data-id="'+api.esc(t.id)+'">Padam</button>')+'</div>')+'</article>').join(''):'<p class="muted">Belum ada templat muat naik tambahan.</p>')+'</section>'+form();
  if(!d){el('tpl-file').onchange=importFile;return;}
  el('tpl-art').src=d.art;el('tpl-art').draggable=false;el('tpl-field').onchange=e=>{selected=e.target.value;previewMode=false;drawEditor();};
  el('tpl-cancel').onclick=async()=>{if(api.busy()||!await api.modal('Batal import','Pemetaan belum diterbitkan akan dibuang.','Batal import'))return;d=null;generation++;previewMode=false;render(host,api);};
  el('tpl-toggle').onclick=()=>{previewMode=!previewMode;drawEditor();};
  el('tpl-publish').onclick=publish;drawEditor();
 }
 async function importFile(e){
  const f=e.target.files[0];if(!f||api.busy())return;const label=el('tpl-name').value.trim(),unit=el('tpl-unit').value;if(!label){e.target.value='';api.notify('Masukkan nama templat dahulu.',true);return;}
  const ticket=++generation;api.setBusy(true);el('tpl-message').textContent='Membaca kod dan reka bentuk PDF…';
  try{const importer=await import('./importer.mjs?v=2');const read=await importer.readPDF(f);if(ticket!==generation||!host?.isConnected)return;d={...read,label,unit,id:api.uid('TPL'),image:await api.loadImg(read.art),confirmed:false,previewed:false};selected='title';previewMode=false;render(host,api);api.notify(read.markers.length+' kod medan dikesan. Semak kotak dan bentuk gambar.');}
  catch(err){fail(err);if(el('tpl-message'))el('tpl-message').textContent=err.message;if(e.target)e.target.value='';}finally{api.setBusy(false);}
 }
 function invalidate(){if(d){d.confirmed=false;d.previewed=false;}const c=el('tpl-confirm');if(c){c.checked=false;c.disabled=true;}}
 function clamp(b){for(const k of ['x','y','w','h'])if(!Number.isFinite(b[k]))b[k]=k==='w'||k==='h'?10:0;b.x=Math.max(0,Math.min(W-5,b.x));b.y=Math.max(0,Math.min(H-5,b.y));b.w=Math.max(5,Math.min(W-b.x,b.w));b.h=Math.max(5,Math.min(H-b.y,b.h));}
 function drawEditor(){
  if(!d||!host?.isConnected)return;
  el('tpl-field').value=selected;const b=lookup(),p=selected.startsWith('photo'),f=el('tpl-coords');
  f.innerHTML=['x','y','w','h'].map((k,i)=>'<label>'+['Kiri','Atas','Lebar','Tinggi'][i]+' (pt)<input data-coord="'+k+'" type="number" step=".5" value="'+Math.round(b[k]*10)/10+'"></label>').join('')+
  (p?'<label>Bentuk<select data-coord="shape">'+[['rect','Segi empat'],['circle','Bulat / bujur'],['hexagon','Heksagon'],['octagon','Oktagon']].map(([v,l])=>option(v,l,b.shape)).join('')+'</select></label>':'<label>Saiz maksimum<input data-coord="max" type="number" min="7" max="36" step=".5" value="'+b.max+'"></label><label>Saiz minimum<input data-coord="min" type="number" min="7" max="36" step=".5" value="'+b.min+'"></label><label>Warna<input type="color" data-coord="color" value="'+b.color+'"></label><label>Penjajaran<select data-coord="align">'+[['left','Kiri'],['center','Tengah'],['right','Kanan']].map(([v,l])=>option(v,l,b.align)).join('')+'</select></label><label>Tebal<select data-coord="weight">'+[[400,'Biasa'],[700,'Tebal']].map(([v,l])=>option(String(v),l,String(b.weight))).join('')+'</select></label>');
  f.querySelectorAll('[data-coord]').forEach(x=>x.onchange=()=>{const k=x.dataset.coord,z=lookup();z[k]=['shape','color','align'].includes(k)?x.value:Number(x.value);clamp(z);if(!p){z.max=Math.min(36,Math.max(7,z.max));z.min=Math.min(z.max,Math.max(7,z.min));}invalidate();drawEditor();});
  el('tpl-confirm').checked=d.confirmed;el('tpl-confirm').disabled=!d.previewed;el('tpl-confirm').onchange=e=>{d.confirmed=e.target.checked;};
  const overlay=el('tpl-overlays'),canvas=el('tpl-preview');overlay.hidden=previewMode;el('tpl-art').hidden=previewMode;canvas.hidden=!previewMode;
  el('tpl-toggle').textContent=previewMode?'Kembali ke pemetaan':'Tunjuk contoh penuh';el('tpl-preview-msg').textContent='';
  if(!previewMode){
   overlay.innerHTML=toEntries().map(v=>'<div class="tpl-box '+(v.key===selected?'selected':'')+'" data-box="'+v.key+'" style="left:'+v.x/W*100+'%;top:'+v.y/H*100+'%;width:'+v.w/W*100+'%;height:'+v.h/H*100+'%"><span>'+api.esc(keys[v.key])+'</span><i class="tpl-resize"></i></div>').join('');
   overlay.querySelectorAll('[data-box]').forEach(node=>node.onpointerdown=drag);
  }else{
   canvas.width=api.canvasW;canvas.height=api.canvasH;
   try{api.paintUploaded(canvas.getContext('2d'),sample(),fakePhotos(),d);d.previewed=true;el('tpl-confirm').disabled=false;el('tpl-preview-msg').textContent='Data contoh sahaja. Semak teks dan gambar pada reka bentuk.';}
   catch(e){el('tpl-preview-msg').textContent=e.message;invalidate();}
  }
 }
 function drag(e){
  if(e.button!==0||!d)return;e.preventDefault();const node=e.currentTarget;selected=node.dataset.box;el('tpl-field').value=selected;const b=lookup(),rect=el('tpl-overlays').getBoundingClientRect(),orig={...b},x0=e.clientX,y0=e.clientY,resize=e.target.classList.contains('tpl-resize');
  node.classList.add('selected');node.setPointerCapture(e.pointerId);
  node.onpointermove=ev=>{const dx=(ev.clientX-x0)*W/rect.width,dy=(ev.clientY-y0)*H/rect.height;if(resize){b.w=orig.w+dx;b.h=orig.h+dy;}else{b.x=orig.x+dx;b.y=orig.y+dy;}clamp(b);node.style.left=b.x/W*100+'%';node.style.top=b.y/H*100+'%';node.style.width=b.w/W*100+'%';node.style.height=b.h/H*100+'%';invalidate();};
  const end=()=>{node.onpointermove=null;node.onpointerup=null;node.onpointercancel=null;drawEditor();};node.onpointerup=end;node.onpointercancel=end;
 }
 async function publish(){
  if(api.busy()||!d)return;
  try{
   if(!d.confirmed||!d.previewed)throw Error('Semak contoh penuh dan tandakan pengesahan dahulu.');
   const c=document.createElement('canvas');c.width=api.canvasW;c.height=api.canvasH;api.paintUploaded(c.getContext('2d'),sample(),fakePhotos(),d);
   if(!await api.modal('Terbitkan templat rasmi','Templat akan tersedia kepada semua guru dalam unit '+d.unit+'. Pemetaan dikunci pada versi ini.','Terbitkan'))return;
   api.setBusy(true,el('tpl-publish'));const t=await api.call('templatePublish',{id:d.id,label:d.label,unit:d.unit,map:d.map,art:d.art});
   d=null;generation++;previewMode=false;api.published(t);api.notify('Templat diterbitkan. Guru boleh memilihnya sekarang.');
  }catch(e){fail(e);}finally{api.setBusy(false);if(el('tpl-publish')){el('tpl-publish').disabled=false;el('tpl-publish').textContent='Terbitkan templat rasmi';}}
 }
 window.FiOPRTemplateEditor={render,reset(){d=null;generation++;host=null;previewMode=false;}};
})();
