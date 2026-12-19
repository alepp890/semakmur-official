/* SeMAKMUR Published Design Renderer — BB0114 R2; no editing or publishing. */
(function(root){
'use strict';
const DS=root.FiDesignSystem||(typeof require==='function'?require('./Fi-DesignSystem.js'):null);
const VS=root.FiVisualStudio||(typeof require==='function'?require('./Fi-VisualStudio.js'):null);
const ICONS=root.FiStudioIcons||(typeof require==='function'?require('./Fi-StudioIcons.js'):{});
const SCHEMA=3,DEFAULT_PALETTE=['#071B2B','#167D8D','#B9E4E8','#EEEEEE'],OLIVE=['#587529','#71951E','#EDDA5E','#EDDA5E'];
const WIDGETS=['hero','quicklinks','summary','timetable','announcements','keberadaan','calendar'];
const NAVS=['left','right','top','tabs','dock'];
// Each template has an independent composition, navigation, typography density,
// card treatment and default layout. All use the original seven widgets.
const TEMPLATES=[
 ['executive','Executive','Korporat · menu kiri','left',4,'mix','soft',16,122,'hero,quicklinks,summary,timetable,keberadaan,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['aqua','Aqua Executive','Kad terang & gelap · menu kiri','left',5,'alternate','compact',15,104,'hero,quicklinks,summary,timetable,keberadaan,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['right','Right Navigator','Menu berlabel di kanan','right',4,'tint','wide',18,122,'summary,quicklinks,timetable,keberadaan,calendar,announcements,hero',[12,12,12,6,6,6,6],false,3],
 ['top','Top Navigation','Menu mendatar · kad berwarna','top',5,'dark','compact',12,110,'quicklinks,summary,timetable,keberadaan,announcements,calendar,hero',[12,12,12,6,6,6,6],false,3],
 ['dock','Floating Dock','Navigasi bawah terapung','dock',4,'glass','soft',22,124,'hero,quicklinks,summary,keberadaan,timetable,calendar,announcements',[12,12,12,6,6,6,6],true,3],
 ['bento','Bento Grid','Kad berselang dan panel 8/4','left',3,'bento','soft',20,130,'hero,summary,quicklinks,timetable,keberadaan,calendar,announcements',[12,8,4,8,6,4,6],true,2],
 ['minimal','Minimalist','Putih, rata, ruang lapang','top',4,'white','flat',6,100,'quicklinks,timetable,keberadaan,summary,announcements,calendar,hero',[12,12,12,6,6,6,6],false,3],
 ['glass','Glass Premium','Permukaan kaca & cahaya lembut','right',4,'glass','soft',24,138,'hero,quicklinks,summary,calendar,announcements,timetable,keberadaan',[12,12,12,6,6,6,6],true,3],
 ['command','Command Center','Statistik dan jadual di hadapan','left',6,'dark','dense',8,96,'keberadaan,timetable,summary,quicklinks,calendar,announcements,hero',[12,12,12,8,6,4,6],false,4],
 ['workspace','Workspace','Navigasi tab · modul sebagai fokus','tabs',4,'white','flat',10,112,'quicklinks,summary,announcements,calendar,timetable,keberadaan,hero',[12,12,12,6,6,6,6],false,3],
 ['ribbon','Modern Ribbon','Banner besar dan kad aksen','top',4,'accent','soft',16,125,'hero,quicklinks,summary,calendar,announcements,timetable,keberadaan',[12,12,12,6,6,6,6],true,3],
 ['material','Material','Kad putih berlapis · rail ikon','left',4,'white','elevated',14,124,'quicklinks,summary,hero,timetable,keberadaan,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['split','Split Screen','Modul kiri, ringkasan kanan','right',3,'alternate','compact',12,105,'quicklinks,summary,timetable,keberadaan,announcements,calendar,hero',[12,8,4,6,6,6,6],false,2],
 ['compact','Compact Office','Ruang maksimum dan kad rendah','left',6,'tint','dense',8,85,'quicklinks,summary,timetable,keberadaan,calendar,announcements,hero',[12,12,12,6,6,6,6],false,4],
 ['soft','Soft Modern','Tona pastel dan bucu lembut','right',5,'tint','soft',26,128,'hero,summary,quicklinks,calendar,timetable,keberadaan,announcements',[12,12,12,6,6,6,6],true,3],
 ['mono','Monochrome','Satu tona utama dan aksen halus','tabs',4,'mono','flat',5,110,'quicklinks,timetable,summary,keberadaan,announcements,calendar,hero',[12,12,12,12,6,6,6],false,3],
 ['dynamic','Dynamic Grid','Grid fleksibel, ringkasan di awal','dock',5,'bento','compact',14,105,'summary,quicklinks,keberadaan,timetable,calendar,announcements,hero',[12,12,12,6,6,6,6],false,4],
 ['dark','Dark Premium','Dashboard malam yang elegan','left',4,'dark','soft',18,130,'hero,quicklinks,summary,keberadaan,timetable,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['editorial','Editorial','Portal informasi · fokus pengumuman','top',4,'white','flat',4,110,'hero,announcements,calendar,quicklinks,summary,timetable,keberadaan',[12,12,12,6,8,6,4],true,3],
 ['pro','Dashboard Pro','Menu kiri berlabel · grid 5 kolum','left',5,'accent','wide',12,110,'hero,summary,timetable,keberadaan,quicklinks,announcements,calendar',[12,12,12,8,6,4,6],true,3]
].map(([id,name,description,nav,columns,card,density,radius,height,order,widths,hero,pwaColumns])=>({id,name,description,nav,columns,card,density,radius,height,order:order.split(','),widths:Object.fromEntries(WIDGETS.map((k,i)=>[k,widths[i]])),hero,pwaColumns}));
const TM=Object.fromEntries(TEMPLATES.map(t=>[t.id,t]));
const MODULES=['kehadiran','erph','keberadaan','bertugas','jadual','epbd','eopr','eminit','manual','jejak','relief'];
const ML=['Kehadiran','e-RPH','e-Keberadaan','Tugasan Mingguan','Jadual Waktu','PBD','Smart e-OPR','Surat','Pengurusan','Smart e-Jejak','e-Relief'];
const TARGETS={};
function target(id,label,selector,icon){TARGETS[id]={id,label,selector,icon};}
MODULES.forEach((id,i)=>target('module_'+id,'Modul · '+ML[i], '#home-modules .shortcut-card[data-module="'+id+'"] .shortcut-icon, #fi-v15-mobile-category .shortcut-card[data-module="'+id+'"] .shortcut-icon, #fi-v6-app-grid .fi-v6-app-button[data-module="'+id+'"] > i'+(id==='jadual'?', #fi-v6-app-grid .fi-v6-app-button[onclick="fiV6OpenSchedule()"] > i':''),['users','book-open','files','clipboard-list','calendar-days','chart-no-axes-column','file-text','mail','settings','calendar-check','user-round-check'][i]));
[['laman_utama','Laman Utama','house'],['pentadbiran','Pentadbiran','building'],['kurikulum','Kurikulum','book-open'],['hem','Hal Ehwal Murid','users'],['kokurikulum','Kokurikulum','trophy'],['lain_lain','Lain-lain','grid-2x2']].forEach(([id,label,icon])=>target('nav_'+id,'Menu · '+label,'#desktop-nav .nav-link[data-page="'+id+'"]',icon));
target('section_quick','Panel · Pautan Pantas','#home-quicklinks .quick-head-icon','zap');
target('section_summary','Panel · Ringkasan Harian','#summary-section .right-head-icon','chart-no-axes-column');
target('section_timetable','Panel · Jadual Waktu','#right-timetable .right-head-icon','calendar-days');
target('section_stats','Panel · Statistik','#right-keberadaan-stats .right-head-icon','clipboard-list');
target('section_news','Panel · Pengumuman','#right-announcements .right-head-icon','bell');
target('section_calendar','Panel · Takwim','#right-calendar-panel .right-head-icon','calendar-days');
['Kelas Sekarang','Relief Hari Ini','Tugasan','Tindakan Saya'].forEach((l,i)=>target('summary_'+(i+1),'Ringkasan · '+l,'#home-summary .summary-widget:nth-child('+(i+1)+') .summary-icon',['calendar-check','calendar-clock','users','file-text'][i]));
['Permohonan','Perlu Tindakan','Perlu Dokumen','Relief Direkod'].forEach((l,i)=>target('stat_'+(i+1),'Statistik · '+l,'#right-keberadaan-stats .kb-dashboard-widget-grid>div:nth-child('+(i+1)+') i',['file-text','bell','file-warning','clipboard-check'][i]));
const SIZE_ROLES=VS.ROLES.filter(r=>r.flags.includes('bg')&&!['page','sidebar','header','footer','navActive'].includes(r.id)).map(r=>r.id);
const byIcon=Object.fromEntries(Object.values(ICONS).flatMap(i=>[i.id,...i.aliases].map(k=>[k,i.id])));
const iconId=s=>typeof s==='string'&&has(byIcon,s)?byIcon[s]:null;
const has=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const int=(x,min,max,d)=>Number.isInteger(x)&&x>=min&&x<=max?x:d;
const clone=x=>JSON.parse(JSON.stringify(x));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function palette(values){return Array.from({length:4},(_,i)=>DS.inputHex(values?.[i])||DEFAULT_PALETTE[i]);}
function studio(raw){
 if(!raw||raw.schema!==SCHEMA||!has(TM,raw.template))return null;
 const t=TM[raw.template],icons={},dims={};
 for(const k of Object.keys(TARGETS)){const item=raw.icons?.[k];const id=iconId(item?.id);if(id)icons[k]={id,size:int(item.size,12,40,22),stroke:int(item.stroke,1,4,2),color:DS.inputHex(item.color)||'inherit'};}
 for(const k of SIZE_ROLES){const x=raw.dims?.[k];if(x&&typeof x==='object'){const h=int(x.h,0,420,0),w=int(x.w,0,360,0),p=int(x.p,0,40,0);if(h||w||p)dims[k]={h,w,p};}}
 return {schema:SCHEMA,template:t.id,nav:NAVS.includes(raw.nav)?raw.nav:t.nav,columns:int(raw.columns,2,6,t.columns),pwaColumns:int(raw.pwaColumns,2,4,t.pwaColumns),cardHeight:int(raw.cardHeight,80,240,t.height),icons,dims};
}
const luma=c=>DS.contrast(c,'#000000');
function tokens(colors,t){
 const p=palette(colors),sorted=[...p].sort((a,b)=>luma(a)-luma(b)),d=sorted[0],hi=sorted[3];
 const primary=DS.contrast(d,'#FFFFFF')<4.5?DS.mix(d,'#000000',.62):d;
 const accent=[...p].sort((a,b)=>{const c=x=>{const v=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));return Math.max(...v)-Math.min(...v);};return (c(b)+Math.min(DS.contrast(b,hi),6)*9)-(c(a)+Math.min(DS.contrast(a,hi),6)*9)})[0];
 const button=DS.contrast(accent,'#FFFFFF')>=4.5?accent:DS.mix(accent,'#000000',.34);
 const dark=t?.id==='dark', surface=dark?DS.mix(primary,'#FFFFFF',.12):DS.mix(hi,'#FFFFFF',.90);
 const page=dark?DS.mix(primary,'#000000',.14):DS.mix(hi,'#FFFFFF',.68);
 const ink=dark?'#FFFFFF':DS.contrast(primary,surface)>=4.5?primary:'#17212D';
 const tint=dark?DS.mix(primary,sorted[2],.22):DS.mix(sorted[2],'#FFFFFF',.53);
 const border=dark?DS.mix(primary,'#FFFFFF',.23):DS.mix(sorted[2],'#FFFFFF',.70);
 return {primary,accent,button,surface,page,ink,tint,border,highlight:sorted[2],other:sorted[1],p,dark};
}
function svgMarkup(id,stroke=2){const item=ICONS[iconId(id)];if(!item)return '';const tags=item.nodes.map(([tag,attr])=>'<'+tag+' '+Object.entries(attr).filter(([k])=>/^(d|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|points|transform|stroke-dasharray|fill)$/.test(k)).map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'/>').join('');return '<svg class="fi-v2-custom-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+int(stroke,1,4,2)+'" stroke-linecap="round" stroke-linejoin="round">'+tags+'</svg>';}
let liveIcons={},observer=null,scheduled=false;
function renderIcons(doc,icons){if(!doc?.querySelectorAll)return;
 for(const [id,t] of Object.entries(TARGETS)){const val=icons[id];for(const el of doc.querySelectorAll(t.selector)){
   const prev=el.querySelector(':scope > svg.fi-v2-custom-icon'),key=val?JSON.stringify(val):'';
   if(!val){if(prev)prev.remove();el.removeAttribute('data-fi-v2-icon');el.style.removeProperty('--fi-v2-glyph-size');el.style.removeProperty('--fi-v2-glyph-color');continue;}
   if(prev&&el.dataset.fiV2Icon===key)continue;if(prev)prev.remove();
   const tmp=doc.createElement('template');tmp.innerHTML=svgMarkup(val.id,val.stroke);const svg=tmp.content.firstElementChild;if(!svg)continue;
   el.prepend(svg);el.dataset.fiV2Icon=key;el.style.setProperty('--fi-v2-glyph-size',val.size+'px');if(val.color!=='inherit')el.style.setProperty('--fi-v2-glyph-color',val.color);else el.style.removeProperty('--fi-v2-glyph-color');
 }}
}
function apply(doc,cfg){
 const html=doc.documentElement,st=studio(cfg?.studio),styleId='fi-v2-sizing';let style=doc.getElementById(styleId);
 if(!st){delete html.dataset.fiStudio;delete html.dataset.fiStudioNav;delete html.dataset.fiStudioDensity;delete html.dataset.fiStudioCard;delete html.dataset.fiStudioDark;if(style)style.textContent='';liveIcons={};renderIcons(doc,{});return;}
 const t=TM[st.template],z=tokens(cfg.visual?.palette,t);
 Object.assign(html.dataset,{fiStudio:st.template,fiStudioNav:st.nav,fiStudioDensity:t.density,fiStudioCard:t.card,fiStudioDark:String(z.dark)});
 for(const [k,v] of Object.entries({...z,cols:st.columns,pwaCols:st.pwaColumns,cardH:st.cardHeight+'px',radius:t.radius+'px'})){if(typeof v==='string'||typeof v==='number')html.style.setProperty('--sv-'+k,v);}
 if(!style){style=doc.createElement('style');style.id=styleId;doc.head.appendChild(style);}
 const rules=[];for(const [id,s] of Object.entries(st.dims)){
  const role=VS.BYID[id];if(!role)continue;const sel=role.selector.split('||').map(x=>'html[data-fi-studio][data-fi-studio][data-fi-studio][data-fi-visual]'+(x.includes('#fi-v6-app-grid')?':not([data-fi-pwa-layout])':'')+' body.dashboard-v7.dashboard-v7 '+x.trim()).join(',');let d='';if(s.h)d+='min-height:'+s.h+'px!important;';if(s.w)d+='width:min(100%,'+s.w+'px)!important;';if(s.p)d+='padding:'+s.p+'px!important;';if(d)rules.push(sel+'{'+d+'}');}
 style.textContent=rules.join('\n');
 liveIcons=st.icons;renderIcons(doc,liveIcons);
 if(!observer&&root.MutationObserver&&doc.body){observer=new root.MutationObserver(()=>{if(scheduled)return;scheduled=true;(root.requestAnimationFrame||root.setTimeout)(()=>{scheduled=false;renderIcons(doc,liveIcons);});});observer.observe(doc.body,{childList:true,subtree:true});}
}
const api={TM,studio,tokens,apply};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FiStudioV2=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
