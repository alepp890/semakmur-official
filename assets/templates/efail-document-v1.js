/* SeMAKMUR shared immutable renderer v1. No network or DOM access. */
function ef103RenderDocumentV1(s,brand){
 const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 if(!s||s.schema!==1||!['jadual','pra','biodata','profile'].includes(s.kind))throw Error('Snapshot dokumen tidak disokong.');
 const logo=(url,alt)=>url?'<img src="'+e(url)+'" alt="'+e(alt)+'">':'';
 const grid=s.kind==='jadual'||s.kind==='pra';
 const days=['Isnin','Selasa','Rabu','Khamis','Jumaat'];
 const table=(h,rows)=>'<table><thead><tr>'+h.map(v=>'<th>'+e(v)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(v=>'<td>'+e(v||'—')+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+h.length+'">Tiada rekod</td></tr>')+'</tbody></table>';
 let content='';
 if(grid){
  const rows=s.rows||[];const points=[...new Set(rows.flatMap(r=>[r.start,r.end]))].sort();
  if(points.length>150||points.length===1)throw Error('Grid masa tidak sah.');if(!points.length)content='<p>Tiada PdPc dalam snapshot.</p>';else{
  const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
  const total=mins(points[points.length-1])-mins(points[0]);
  const label=r=>'<b>'+e(r.subject)+'</b>'+(r.className?'<br>'+e(r.className):'')+(r.pair?'<br><small>'+e(r.pair)+'</small>':'');
  content='<table class="week"><colgroup><col style="width:8%">'+points.slice(0,-1).map((p,i)=>'<col style="width:'+((mins(points[i+1])-mins(p))*92/total).toFixed(4)+'%">').join('')+'</colgroup><thead><tr><th>Hari</th>'+points.slice(0,-1).map((p,i)=>'<th><span>'+e(p)+'</span><br><span>'+e(points[i+1])+'</span></th>').join('')+'</tr></thead><tbody>';
  for(let d=1;d<=5;d++){
   const dr=rows.filter(r=>r.day===d),segments=points.slice(0,-1).map((p,i)=>dr.filter(r=>r.start<=p&&r.end>=points[i+1]));
   content+='<tr><th>'+days[d-1]+'</th>';
   for(let i=0;i<segments.length;){let n=1,k=JSON.stringify(segments[i]);while(i+n<segments.length&&JSON.stringify(segments[i+n])===k)n++;const v=segments[i];content+='<td colspan="'+n+'" class="'+(v.length?'occupied':'empty')+'">'+v.map(label).join('<hr>')+'</td>';i+=n;}content+='</tr>';
  }
  content+='</tbody></table><p class="note">'+e(s.note||'')+'</p>';}
 }else{
  if(s.photo&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(s.photo))content+='<img class="photo" alt="Foto guru" src="'+e(s.photo)+'">';
  for(const x of s.sections||[]){content+='<h2>'+e(x.title)+'</h2>';if(x.note)content+='<p>'+e(x.note)+'</p>';content+=table(x.headers,x.rows);}
  if(s.kind==='profile')content+='<p>Maklumat dimuktamadkan oleh guru. Ruang pengesahan Guru Besar untuk tandatangan sebenar.</p><table><tr><td style="height:26mm">Tandatangan guru: __________________</td><td>Tandatangan dan cop GB: __________________</td></tr></table>';
 }
 const style='@page{size:A4 '+(grid?'landscape':'portrait')+';margin:10mm}*{box-sizing:border-box}body{margin:12px;font:12px Arial,sans-serif;color:#071B2B;background:white}header{display:table;width:100%;border-top:4px solid #071B2B;border-bottom:3px solid #167D8D;padding:8px 0;margin-bottom:12px}header>div{display:table-cell;vertical-align:middle;text-align:center}header .logo{width:23%;}header img{max-width:100%;width:42mm;height:21mm;object-fit:contain}h1{font-size:20px;margin:5px 0}h2{font-size:13px;padding:6px 8px;background:#B9E4E8;page-break-after:avoid;border-left:4px solid #167D8D}p{margin:6px 0}.meta{padding:10px;background:#edf4f6;margin-bottom:12px;line-height:1.5}.meta strong{font-size:15px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:10px}td,th{border:1px solid #b8cbd2;padding:6px;text-align:left;overflow-wrap:anywhere;vertical-align:top}th{background:#e2f0f2}thead{display:table-header-group}tr{page-break-inside:avoid}.week th,.week td{text-align:center;vertical-align:middle;padding:3px;font-size:9px}.week thead th{background:#071B2B;color:white;font-size:7px}.week tbody tr{height:24mm}.week .occupied{background:#e5f3f4}.week .empty{background:#fafafa}.week small{font-size:7px}.photo{float:right;width:26mm;max-height:35mm;object-fit:contain;margin:0 0 8px 8px}.foot{clear:both;border-top:1px solid #ccc;margin-top:12px;padding-top:7px;font-size:10px;color:#506270}.note{font-size:10px;color:#506270}';
 return '<!doctype html><html lang="ms"><head><meta charset="utf-8"><style>'+style+'</style></head><body><header><div class="logo">'+logo(brand.school,'Logo sekolah')+'</div><div><small>SK SEGAMBUT MAKMUR</small><h1>'+e(s.title)+'</h1><small>SeMAKMUR I-System</small></div><div class="logo">'+logo(brand.slogan,'Logo slogan')+'</div></header><div class="meta"><strong>'+e(s.name)+'</strong><br>Tahun sumber: '+e(s.sourceYear)+' · Tahun pengurusan: '+e(s.destinationYear)+'<br>'+e(s.description)+'</div>'+content+'<div class="foot">'+e(s.footer||'Snapshot dokumen rasmi SeMAKMUR')+'</div></body></html>';
}
