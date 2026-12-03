/* Local-only PDF import. Two A4 portrait pages: annotated + blank artwork.
 * PDF.js runs entirely in the browser, no Canva API or internet upload.
 */
import * as pdfjs from './vendor/pdfjs/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
export const W=595.5,H=842.25;
export const KEYS={TAJUK:'title',TARIKH:'date',HARI:'day',MASA:'time',LOKASI:'location',SASARAN:'target',PELAWAT:'visitor',KATEGORI_PELAWAT:'visitorCategory',NAMA_PELAWAT:'visitorName',OBJEKTIF:'objective',KEKUATAN:'strength',PENAMBAHBAIKAN:'improve',PELAPOR:'owner',MASA_LAPOR:'reported',GPK:'reviewer',MASA_SEMAK:'reviewed',GB:'approver',MASA_SAH:'approved',STATUS:'status',GAMBAR_1:'photo1',GAMBAR_2:'photo2',GAMBAR_3:'photo3',GAMBAR_4:'photo4'};
export const LABELS={title:'Tajuk',date:'Tarikh',day:'Hari',time:'Masa',location:'Lokasi',target:'Sasaran',visitor:'Pelawat',visitorCategory:'Kategori pelawat',visitorName:'Nama pelawat',objective:'Objektif',strength:'Kekuatan',improve:'Penambahbaikan',owner:'Pelapor',reported:'Masa lapor',reviewer:'GPK',reviewed:'Masa semak',approver:'GB',approved:'Masa sah',status:'Status',photo1:'Gambar 1',photo2:'Gambar 2',photo3:'Gambar 3',photo4:'Gambar 4'};
const round=n=>Math.round(n*10)/10,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function extractMarkers(items,vp){
 const raw=[];
 for(const i of items){if(!i.str?.trim()||!i.transform)continue;
  const tr=pdfjs.Util.transform(vp.transform,i.transform),font=Math.hypot(tr[2],tr[3])*H/vp.height;
  const x=tr[4]*W/vp.width,y=tr[5]*H/vp.height-font;
  const w=i.width*vp.scale*W/vp.width;
  raw.push({str:i.str,x,y,w,h:font});
 }
 // Combine fragments on one line (Canva occasionally splits braces and words).
 const rows=[];for(const t of raw.sort((a,b)=>a.y-b.y||a.x-b.x)){let r=rows.find(r=>Math.abs(r.y-t.y)<2);if(!r){r={y:t.y,parts:[]};rows.push(r);}r.parts.push(t);}
 const markers={},duplicates=new Set(),unknown=[];
 function collect(str,t){for(const m of str.matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g)){
  const key=KEYS[m[1].toUpperCase()];if(!key){unknown.push(m[1]);continue;}
  const box={x:t.x+t.w*m.index/str.length,y:t.y,w:t.w*m[0].length/str.length,h:t.h};
  const prev=markers[key];
  if(prev&&Math.hypot(prev.x-box.x,prev.y-box.y)>4)duplicates.add(key);
  if(!prev)markers[key]=box;
 }}
 for(const t of raw)collect(t.str,t);
 for(const r of rows){
  const ps=r.parts.sort((a,b)=>a.x-b.x),group=[];
  // Duplicated shadow text at same coordinates is handled above.
  for(const t of ps){const last=group[group.length-1];if(last&&Math.abs(last.x-t.x)<2&&last.str===t.str)continue;group.push(t);}
  for(let i=0;i<group.length;i++){
   const a=group[i];if(!a.str.includes('{{')&&a.str!=='{')continue;
   let s=a.str,end=a.x+a.w;
   if(/\}\}/.test(s))continue;
   for(let j=i+1;j<group.length&&j<i+8;j++){const b=group[j];if(b.x-end>8||b.x<a.x)break;s+=b.str;end=b.x+b.w;if(s.includes('}}')){collect(s,{...a,w:end-a.x});break;}}
  }
 }
 if(duplicates.size)throw Error('Kod medan berulang di kedudukan berlainan: '+[...duplicates].map(k=>LABELS[k]).join(', '));
 return {markers,unknown};
}
export function inferMap(markers){
 const all=Object.keys(LABELS).filter(k=>!k.startsWith('photo')&&k!=='status');
 const missing=[...all,'photo1','photo2','photo3','photo4'].filter(k=>!markers[k]);
 if(missing.length)throw Error('Kod tiada / tidak boleh dibaca: '+missing.map(k=>LABELS[k]).join(', ')+'. Muat turun PDF Standard dengan teks boleh dipilih.');
 const fields=all.map(key=>{
  const v=markers[key],row=Object.values(markers).filter(m=>m!==v&&Math.abs(m.y-v.y)<v.h+3&&m.x>v.x+v.w+2).sort((a,b)=>a.x-b.x)[0],
   column=Object.values(markers).filter(m=>m!==v&&m.y>v.y+v.h+4&&m.x<v.x+v.w&&m.x+m.w>v.x).sort((a,b)=>a.y-b.y)[0],
   body=['objective','strength','improve'].includes(key),title=key==='title';
  const max=clamp(round(v.h),8,30),min=Math.min(max,body?8:7.5);
  let x=clamp(v.x,0,W-10),y=clamp(v.y,0,H-10),w=Math.min(row?row.x-x-12:W-x-12,body?330:title?420:190),h=Math.min(column?column.y-y-6:H-y-8,body?90:title?65:34);
  if(title&&w<140){w=Math.min(405,W-24);x=W-w-12;}
  if(key==='visitorCategory'||key==='visitorName'||['owner','reported','reviewer','reviewed','approver','approved'].includes(key)){h=Math.min(h,Math.max(v.h*1.18,12));}
  return {key,x:round(x),y:round(y),w:round(clamp(w,8,W-x)),h:round(clamp(h,8,H-y)),max,min,color:'#26384d',weight:body?400:700,align:title?'right':'left',valign:'top'};
 });
 const s=markers.status;fields.push({key:'status',x:s?round(clamp(s.x,0,W-60)):12,y:s?round(clamp(s.y,0,H-12)):H-13,w:s?round(Math.min(W-s.x,250)):W-24,h:10,max:8,min:7,color:'#9b2732',weight:700,align:'right',valign:'top'});
 const photos=[1,2,3,4].map(i=>{const v=markers['photo'+i],cx=v.x+v.w/2,cy=v.y+v.h/2,w=clamp(v.w*1.35,65,170),h=w*.85;return {x:round(clamp(cx-w/2,0,W-w)),y:round(clamp(cy-h/2,0,H-h)),w:round(w),h:round(h),shape:'rect'};});
 return {fields,photos};
}
export async function readPDF(file,canvasMaker=()=>document.createElement('canvas')){
 if(file.size>20*1024*1024)throw Error('PDF maksimum 20 MB.');
 const data=new Uint8Array(await file.arrayBuffer());
 if(new TextDecoder().decode(data.slice(0,5))!=='%PDF-')throw Error('Fail bukan PDF.');
 const doc=await pdfjs.getDocument({data,cMapUrl:new URL('./vendor/pdfjs/cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./vendor/pdfjs/standard_fonts/',import.meta.url).href,wasmUrl:new URL('./vendor/pdfjs/wasm/',import.meta.url).href,isEvalSupported:false,enableXfa:false,stopAtErrors:true}).promise;
 try{
  if(doc.numPages!==2)throw Error('Gunakan PDF 2 halaman: halaman 1 berkod, halaman 2 kosong.');
  const a=await doc.getPage(1),b=await doc.getPage(2),va=a.getViewport({scale:1}),vb=b.getViewport({scale:1});
  if(Math.abs(va.width-595.5)>4||Math.abs(va.height-842.25)>4||Math.abs(va.width-vb.width)>1||Math.abs(va.height-vb.height)>1||a.rotate!==b.rotate)throw Error('Kedua-dua halaman mesti A4 potret dengan saiz yang sama.');
  const tc=await a.getTextContent(),found=extractMarkers(tc.items,va),blank=await b.getTextContent();
  if(blank.items.map(i=>i.str||'').join('').match(/\{\{\s*[A-Za-z0-9_]+\s*\}\}/))throw Error('Halaman 2 masih mempunyai kod medan. Buang teks kod sahaja, kekalkan reka bentuk.');
  const map=inferMap(found.markers),c=canvasMaker(),viewport=b.getViewport({scale:2.08});c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);
  const ctx=c.getContext('2d');await b.render({canvas:c,canvasContext:ctx,viewport,background:'white'}).promise;
  // Detect light enclosed picture-frame area at each marker centre. If not
  // reliable, retain the approximate box; administrator must review it.
  const suggested=detectPhotos(ctx,c.width,c.height,found.markers);
  suggested.forEach((p,i)=>{if(p)map.photos[i]=p;});
  // Contrast against the blank artwork improves readability, not a substitute
  // for the preview and explicit confirmation.
  for(const f of map.fields){const px=clamp(Math.round((f.x+2)*c.width/W),0,c.width-1),py=clamp(Math.round((f.y+2)*c.height/H),0,c.height-1),d=ctx.getImageData(px,py,1,1).data;f.color=(d[0]*.299+d[1]*.587+d[2]*.114)<115?'#ffffff':'#26384d';}
  let art=c.toDataURL('image/jpeg',.94);if(art.length>2400000)art=c.toDataURL('image/jpeg',.82);if(art.length>2400000)throw Error('Reka bentuk terlalu besar. Ringkaskan latar PDF.');
  return {map,art,markers:Object.keys(found.markers),unknown:found.unknown};
 }finally{await doc.destroy();}
}
export function detectPhotos(ctx,w,h,markers){
 const data=ctx.getImageData(0,0,w,h).data;
 return [1,2,3,4].map(i=>{
  const m=markers['photo'+i];if(!m)return null;
  const x=Math.round((m.x+m.w/2)*w/W),y=Math.round((m.y+m.h/2)*h/H);if(x<0||x>=w||y<0||y>=h)return null;
  const seed=(y*w+x)*4,R=data[seed],G=data[seed+1],B=data[seed+2];
  if(Math.min(R,G,B)<210)return null;
  const seen=new Uint8Array(w*h),queue=new Int32Array(Math.min(w*h,Math.ceil(w*h*.16))),limit=queue.length;
  let front=0,end=1,minX=x,maxX=x,minY=y,maxY=y;queue[0]=y*w+x;seen[queue[0]]=1;
  const add=p=>{if(seen[p])return;seen[p]=1;let j=p*4;if(Math.max(Math.abs(data[j]-R),Math.abs(data[j+1]-G),Math.abs(data[j+2]-B))>26)return;if(end<limit)queue[end++]=p;};
  while(front<end&&end<limit){const p=queue[front++],xx=p%w,yy=Math.floor(p/w);minX=Math.min(minX,xx);maxX=Math.max(maxX,xx);minY=Math.min(minY,yy);maxY=Math.max(maxY,yy);if(xx>0)add(p-1);if(xx<w-1)add(p+1);if(yy>0)add(p-w);if(yy<h-1)add(p+w);}
  if(end===limit||minX===0||minY===0||maxX===w-1||maxY===h-1)return null;
  const bw=maxX-minX+1,bh=maxY-minY+1,density=end/(bw*bh);if(bw<50||bh<50||density<.48)return null;
  const shape=density>.91?'rect':density>.83?'octagon':Math.abs(bw-bh)/Math.max(bw,bh)<.12&&density>.76?'circle':'hexagon';
  return {x:round((minX+2)*W/w),y:round((minY+2)*H/h),w:round((bw-4)*W/w),h:round((bh-4)*H/h),shape};
 });
}
